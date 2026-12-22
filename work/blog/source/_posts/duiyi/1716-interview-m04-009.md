---
disableNunjucks: true
title: "手写 Promise（四）：执行队列与链式调用的实现"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写 Promise（四）：执行队列与链式调用的实现

> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 24 分钟

上一篇把 then 的架子搭起来了：两个参数、返回新 Promise、回调进微队列。但留了个大坑没填，就是当 then 注册时 Promise 还处于 pending，回调既没执行也没地方存，就这么丢了。这一篇解决这个 hardest 的一环：执行队列。核心是三件事，then 的回调不立即执行而是存进队列、队列项要对象化才能区分成功失败、以及最关键的，把 then 返回的新 Promise 的 resolve 和 reject 也一起存进队列，为链式调用做好准备。

## 你将学到

- then 的回调为什么必须等状态确定才执行，本质是「先存起来」
- 队列项为什么不能只存函数，而要存成包含 state 的对象
- 把 resolve 和 reject 也存进队列项，是链式调用的关键设计
- pushHandler 怎么把入队逻辑抽成独立方法
- 为什么这段代码必须写在 return new MyPromise 内部
- 用两次 then 验证队列内容，确认存的结构对不对
- 完整执行队列怎么写，以及值穿透与异常传递怎么处理

## 一、then 的回调不立即执行

先看一个现象，理解为什么需要队列。

```javascript
const p = new MyPromise((resolve) => {
  setTimeout(() => {
    resolve("result");
  }, 1000);
});

p.then((value) => {
  console.log("成功", value);
});
```

Promise 一秒后才 resolve。`p.then(...)` 注册的那个函数不能在这一行就执行，因为一秒后才有结果。它要等状态从 pending 变成 fulfilled，才能拿到 `value` 执行。所以 then 的正确行为是：**把函数先存起来，等状态确定了再从头到尾执行**。

存起来的地方就是队列，通常叫 `handlers`。每个 then 往队列里塞一项，状态确定时遍历队列，把里面的函数一个个取出来执行。

这里要理清一个层次：上一篇讲的是「回调执行时要进微队列」，这一篇讲的是「回调在什么时机才该执行」。两者不冲突，是先后关系。状态确定后，把队列里的回调取出来，每个都通过 `runMicroTask` 丢进微队列执行。先有队列解决「何时执行」，再有微队列解决「以什么优先级执行」。

## 二、队列项为什么要对象化

最直觉的想法：队列里直接放函数，状态确定时挨个调用。但这样行不通。

```javascript
// 朴素想法：队列只放函数
this.handlers.push(onFulfilled);
this.handlers.push(onRejected);
```

问题在于，将来执行时怎么知道某个函数是成功后调、还是失败后调？光看函数本身看不出来。状态变成 fulfilled 时，应该只执行成功的回调；变成 rejected 时，只执行失败的回调。如果队列里只有函数，没法区分。

所以队列每一项要存成对象，把「函数」和「它该在哪个状态执行」绑在一起：

```text
{ executor: fn1, state: FULFILLED }
{ executor: fn2, state: REJECTED }
```

`executor` 是回调本身，`state` 标记它属于哪种状态。将来 Promise 变成 fulfilled，就遍历队列挑 `state === FULFILLED` 的项执行；变成 rejected，就挑 `state === REJECTED` 的。

常量 `FULFILLED` 和 `REJECTED` 一般在文件顶部定义：

```javascript
const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";
```

用字符串常量而不是硬编码字面量，是为了避免拼写错误。写 `state === FULFILLED` 拼错了常量名会直接报 ReferenceError，一目了然；写 `state === "fulfiled"` 拼错一个字母，代码不报错但判断永远不成立，回调永远不执行，极难排查。

## 三、pushHandler：把入队抽成方法

then 里要往队列塞两项：成功的回调和失败的回调。这个动作抽成一个方法更清楚。

```text
pushHandler(executor, state) {
  this.handlers.push({ executor, state });
}
```

then 里调用两次：

```javascript
this.pushHandler(onFulfilled, FULFILLED);
this.pushHandler(onRejected, REJECTED);
```

不管传进来的是不是函数，都照样入队。比如 `then(fn1, undefined)`，会存两项：一项是 fn1 配 FULFILLED，一项是 undefined 配 REJECTED。这是有意为之：把「参数是什么」和「将来怎么处理」分开，入队时只管存，执行时再判断参数是不是函数、该怎么处理。这就给值穿透留了口子，下一篇或完整实现里处理。

为什么要抽成方法而不是直接 `this.handlers.push(...)`？两个原因。一是 then 里要写两次，抽成方法少一次重复；二是这个方法将来要扩展，加入 resolve 和 reject 两个参数，改动集中在一处。

## 四、链式调用的关键：把 resolve 和 reject 也存进去

前面说过 then 永远返回一个新 Promise。这个新 Promise 什么时候成功、什么时候失败，取决于队列里那个回调的执行结果。问题来了：**回调是将来才执行的，那时候上哪儿找这个新 Promise 的 resolve 和 reject？**

答案是：现在就把它们存进队列。

```text
pushHandler(executor, state, resolve, reject) {
  this.handlers.push({ executor, state, resolve, reject });
}
```

回想 then 的架子：

```text
then(onFulfilled, onRejected) {
  return new MyPromise((resolve, reject) => {
    // resolve、reject 是新 Promise 的控制权
    this.pushHandler(onFulfilled, FULFILLED, resolve, reject);
    this.pushHandler(onRejected, REJECTED, resolve, reject);
  });
}
```

构造函数执行时，executor 立刻被调用，`resolve` 和 `reject` 这时候是拿得到的。趁现在把它们存进队列项，将来执行回调时就能用：回调成功就用存下的 `resolve` 让新 Promise 成功，回调抛错就用存下的 `reject` 让它失败。这就是「先存后用」，也是链式调用得以成立的枢纽。

一句话记住：**队列项 = `{ executor, state, resolve, reject }`**。四个字段缺一不可。executor 是将来要跑的函数，state 决定什么状态跑，resolve 和 reject 决定跑完之后新 Promise 去哪。

## 五、为什么代码必须写在 new MyPromise 内部

这一节解释一个位置问题，很多人写错就卡在这里。

`resolve` 和 `reject` 只在 `new MyPromise((resolve, reject) => {...})` 的回调参数里存在。出了这个回调，就拿不到了。而存队列需要用到它们，所以存队列的代码必须写在这个回调内部。

```text
then(onFulfilled, onRejected) {
  // 错误：这里拿不到新 Promise 的 resolve / reject
  // this.pushHandler(onFulfilled, FULFILLED, resolve, reject);

  return new MyPromise((resolve, reject) => {
    // 正确：resolve / reject 在这个作用域里
    this.pushHandler(onFulfilled, FULFILLED, resolve, reject);
    this.pushHandler(onRejected, REJECTED, resolve, reject);
  });
}
```

如果写在 `return new MyPromise(...)` 外面，`resolve` 和 `reject` 是未定义变量，直接 ReferenceError。这不是风格问题，是作用域的硬性约束。

还有个细节：这里的 `this` 指向当前 Promise 实例（then 是实例方法），而回调是箭头函数，箭头函数不绑定自己的 `this`，所以里面写的 `this.pushHandler` 能正确访问到当前实例。如果这里用普通函数 `function(resolve, reject) {...}`，`this` 就漂移了，`this.pushHandler` 会找不到。又一个箭头函数救场的例子。

## 六、用两次 then 验证队列

写完存队列的逻辑，最好验证一下存进去的结构对不对。用两次 then：

```javascript
const p = new MyPromise((resolve) => {
  setTimeout(() => resolve("ok"), 1000);
});

p.then(fn1);
p.then(fn2);

// 一秒后 handlers 里应该有 4 项：
// { executor: fn1,     state: FULFILLED, resolve: r1, reject: j1 }
// { executor: undefined, state: REJECTED,  resolve: r1, reject: j1 }
// { executor: fn2,     state: FULFILLED, resolve: r2, reject: j2 }
// { executor: undefined, state: REJECTED,  resolve: r2, reject: j2 }
```

`then(fn1)` 只传了一个参数，`onRejected` 是 undefined，但照样入队，所以每次 then 贡献两项。两次 then 就是四项。

观察两个 resolve：第一次 then 的两个队列项共用 `r1`、`j1`（第一个新 Promise 的控制权），第二次 then 共用 `r2`、`j2`。这说明**同一个 then 存的两项指向同一个新 Promise**，只是分别对应成功和失败两条路。将来不管走哪条，都会 resolve 同一个新 Promise。

在构造函数执行完、状态还没变的那一秒里，打个日志看 `p.handlers.length`，应该是 4。如果是 0，说明入队代码没执行或位置写错了；如果是 2，说明只 then 了一次。这是验证队列最直接的手段。

## 七、完整执行队列的实现

把前面的部分拼起来，加上状态确定时遍历队列并调度执行：

```javascript
class MyPromise {
  constructor(executor) {
    this.status = PENDING;
    this.value = undefined;
    this.reason = undefined;
    this.handlers = [];

    const resolve = (value) => {
      if (this.status !== PENDING) {
        return;
      }
      this.status = FULFILLED;
      this.value = value;
      this.handlers.forEach((item) => {
        this.runHandler(item);
      });
    };

    const reject = (reason) => {
      if (this.status !== PENDING) {
        return;
      }
      this.status = REJECTED;
      this.reason = reason;
      this.handlers.forEach((item) => {
        this.runHandler(item);
      });
    };

    try {
      executor(resolve, reject);
    } catch (e) {
      reject(e);
    }
  }

  runHandler({ executor, state, resolve, reject }) {
    runMicroTask(() => {
      if (state === FULFILLED && typeof executor === "function") {
        try {
          const result = executor(this.value);
          resolve(result);
        } catch (e) {
          reject(e);
        }
      }
      if (state === REJECTED && typeof executor === "function") {
        try {
          const result = executor(this.reason);
          resolve(result);
        } catch (e) {
          reject(e);
        }
      }
    });
  }

  pushHandler(executor, state, resolve, reject) {
    this.handlers.push({ executor, state, resolve, reject });
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      if (this.status === FULFILLED) {
        this.pushHandler(onFulfilled, FULFILLED, resolve, reject);
      } else if (this.status === REJECTED) {
        this.pushHandler(onRejected, REJECTED, resolve, reject);
      } else {
        this.pushHandler(onFulfilled, FULFILLED, resolve, reject);
        this.pushHandler(onRejected, REJECTED, resolve, reject);
      }
      this.handlers.forEach((item) => this.runHandler(item));
    });
  }
}
```

这段代码的几个关键点要吃透。

`resolve` 和 `reject` 里，状态变了之后遍历 `handlers`，对每个队列项调 `runHandler`。这是「状态确定后统一执行队列」的实现。状态不可逆的判断 `if (this.status !== PENDING) return` 保证只执行一遍。

`runHandler` 是真正执行回调的地方。它先 `runMicroTask` 包一层，把执行放进微队列（衔接上一篇）。执行时按 state 判断该不该跑这个回调，不是对应状态就跳过。回调返回值通过 `resolve(result)` 传给新 Promise，这就是链式调用的「结果往下传」。回调抛错用 `reject(e)`，错误往下传。

`then` 里分三种状态处理：已经 fulfilled 或 rejected 时，只存对应的那一个回调；pending 时两个都存。最后统一 `forEach(runHandler)`。对已确定状态，runHandler 会立刻把回调排进微队列；对 pending，此刻 forEach 时队列项啥也做不了（因为 state 不匹配当前状态），等将来 resolve/reject 时再触发。

这里有个细微的重复执行问题需要注意：pending 时 then 里 forEach 了一次，将来 resolve 时又 forEach 一次。第一次因为状态是 pending、队列项的 state 是 FULFILLED 或 REJECTED，不匹配，runHandler 里啥也不做；第二次才真正执行。所以不会重复，但逻辑上确实遍历了两次。更精致的实现会在 runHandler 里判断当前状态是否匹配再决定是否微调度，读者可以自行优化。

## 八、值穿透与异常传递

完整的 Promise 还要处理两种边界：值穿透和异常传递。

值穿透是指 `then` 的参数不是函数时，值原样往下传。

```javascript
Promise.resolve("hello")
  .then(null)
  .then((value) => console.log(value));
// 输出 hello
```

手写的 `runHandler` 里写了 `typeof executor === "function"` 判断。参数不是函数时，现在的实现是直接什么都不做，新 Promise 永远 pending。要做到真正的值穿透，得在非函数时把值直接往下传：

```text
runHandler({ executor, state, resolve, reject }) {
  runMicroTask(() => {
    const callback = typeof executor === "function" ? executor : null;
    if (state === FULFILLED) {
      if (callback) {
        try {
          resolve(callback(this.value));
        } catch (e) {
          reject(e);
        }
      } else {
        resolve(this.value);
      }
    }
    // REJECTED 分支同理
    if (state === REJECTED) {
      if (callback) {
        try {
          resolve(callback(this.reason));
        } catch (e) {
          reject(e);
        }
      } else {
        reject(this.reason);
      }
    }
  });
}
```

fulfilled 且没有有效回调时 `resolve(this.value)`，值往下传；rejected 且没有回调时 `reject(this.reason)`，错误往下传。这样 `then(null)` 就能把值透传到下一个 then。

异常传递是指回调里抛错要让下一个 then 走失败分支。`try...catch` 包住回调调用，捕获到错误就 `reject(e)`，下一个 then 的 onRejected 就能收到。这也是为什么前面反复强调要用 try...catch，它是异常能沿链传递的保障。

还有个 Promise 特有的规则：如果回调返回的是另一个 Promise，要等它完成再决定新 Promise 的状态，也就是所谓的「Promise 会吸收 thenable」。这个逻辑叫 resolvePromise，是手写 Promise 最后的难点，属于完整规范要求，面试能说清楚原理就够，实现细节可以留在最后一步。

## 九、把整条链串起来理解

链式调用的完整图景现在可以拼出来了。

```javascript
Promise.resolve(1)
  .then((v) => v + 1)
  .then((v) => v * 2)
  .then((v) => console.log(v));
// 输出 4
```

第一个 then 注册时，原 Promise 已 fulfilled，`then` 里存一个 FULFILLED 项（带这个 then 新 Promise 的 resolve），forEach 立刻把它排进微队列。微队列执行：`executor(1)` 得到 2，调 `resolve(2)` 让第一个新 Promise fulfilled，它又遍历自己的 handlers。

第二个 then 是在第一个 then 返回的新 Promise 上调用的。它注册时那个新 Promise 还是 pending，所以存两项（FULFILLED 和 REJECTED 各一，带第二个新 Promise 的 resolve）。等第一个新 Promise 的 `resolve(2)` 触发，遍历队列，匹配 FULFILLED 项，把它的回调排进微队列：`executor(2)` 得到 4，resolve(4)。

第三个 then 同理，最后打印 4。每一步的 resolve 结果成为下一步的输入，靠的就是队列项里存的那对 resolve 和 reject。把这个流程在纸上画一遍，箭头从每个回调指向它 resolve 的新 Promise，再指向下一个 then 的队列，链式调用的机制就彻底清楚了。

## 十、队列遍历的两个时机要分清

第七节的实现里，`runHandler` 在两处被调用：一次是 resolve 或 reject 里，一次是 then 里。这两个时机看起来重复，其实各有各的职责，初学者很容易在这里绕晕。

第一个时机是**状态确定时**。resolve 把状态改成 FULFILLED 后遍历队列，这时队列里那些 pending 阶段存的回调终于等到了结果，该执行了。这是队列的主要消费点。

第二个时机是**then 调用时**。如果调用 then 的时候 Promise 已经 fulfilled 或 rejected 了，那状态早就定了，不会再有 resolve 来触发遍历。这时候必须在 then 里主动调一次 `runHandler`，否则这个后注册的回调没人管。

```text
then(onFulfilled, onRejected) {
  return new MyPromise((resolve, reject) => {
    // 按当前状态决定存哪些项
    if (this.status === PENDING) {
      this.pushHandler(onFulfilled, FULFILLED, resolve, reject);
      this.pushHandler(onRejected, REJECTED, resolve, reject);
    } else if (this.status === FULFILLED) {
      this.pushHandler(onFulfilled, FULFILLED, resolve, reject);
    } else {
      this.pushHandler(onRejected, REJECTED, resolve, reject);
    }
    // 主动触发一次：已确定状态的回调在这里被调度
    this.handlers.forEach((item) => this.runHandler(item));
  });
}
```

那 pending 阶段 then 里的这次 forEach 会不会误执行？不会。因为此时 `this.status` 还是 PENDING，而 `runHandler` 里检查的是队列项的 state 和当前状态是否匹配。FULFILLED 和 REJECTED 的项都不等于 PENDING，所以什么都不做。等真正 resolve 时再遍历一次，才匹配执行。

这种「状态确定时遍历 + then 注册时遍历」的双触发模式，是全状态覆盖的关键。漏掉任何一个，都会有一类 then 收不到执行：只写状态遍历，已完成后再 then 的回调丢失；只写 then 遍历，pending 时注册的回调丢失。

更讲究的实现会给队列项加一个「是否已执行」的标记，或者让 runHandler 检查当前状态再决定是否微调度，避免重复遍历整个队列。但功能上，双触发已经正确，性能开销在手写场景里可以忽略。

## 十一、runMicroTask 从哪里来

第七节的 `runHandler` 里用了 `runMicroTask`，这是上一篇的核心成果。两篇的代码要连起来看，这一篇才跑得通。

```javascript
function runMicroTask(callback) {
  if (typeof process !== "undefined" && process.nextTick) {
    process.nextTick(callback);
    return;
  }
  if (typeof MutationObserver !== "undefined") {
    const observer = new MutationObserver(callback);
    const node = document.createElement("p");
    observer.observe(node, { childList: true });
    node.innerHTML = "1";
    return;
  }
  setTimeout(callback, 0);
}
```

两篇的分工是这样：上一篇解决「回调以什么优先级执行」，产出了 `runMicroTask`；这一篇解决「回调在什么时机该执行」，产出了执行队列。执行队列把回调取出来后，交给 `runMicroTask` 排进微队列。两者是接力关系，不是替代关系。

写完整版时，`runMicroTask`、状态常量 `PENDING/FULFILLED/REJECTED` 和 `MyPromise` 类要放在同一个文件里，常量在最前面，`runMicroTask` 其次，类在最后。分散在两个文件里就要处理导入导出，手写 Promise 的练习场景用一个文件更省事。

面试时如果只被要求写执行队列这一部分，可以假定 `runMicroTask` 已经存在，直接用，不必重新展开它的实现。但被问到「它内部怎么写的」时，要能答出 Node 用 nextTick、浏览器用 MutationObserver、兜底 setTimeout 那一套。

## 十二、静态 resolve 与 then 的起点

链式调用的例子常以 `Promise.resolve(1)` 开头，手写版也要有对应的静态方法，否则没法复现原生写法。

```javascript
class MyPromise {
  static resolve(value) {
    if (value instanceof MyPromise) {
      return value;
    }
    return new MyPromise((resolve) => {
      resolve(value);
    });
  }

  static reject(reason) {
    return new MyPromise((resolve, reject) => {
      reject(reason);
    });
  }
}
```

`static resolve` 直接造一个已经 fulfilled 的实例：构造函数里的 resolve 立刻被调用，状态当场确定。这样后面接 then 时，走的就是「已确定状态」那条分支，then 里主动触发 runHandler，回调进微队列。

`value instanceof MyPromise` 的判断是规范要求的：如果传入的已经是 Promise 实例，直接原样返回，不再包一层。这样 `MyPromise.resolve(p) === p` 成立，符合原生行为。

有了静态方法，验证链式调用就方便：

```javascript
MyPromise.resolve(1)
  .then((v) => v + 1)
  .then((v) => v * 2)
  .then((v) => console.log(v));
// 期望输出 4
```

这个例子把前两篇加这一篇的所有机制都用上了：静态 resolve 造起点、then 存队列、状态确定触发遍历、runMicroTask 排微队列、回调返回值通过存下的 resolve 传给下一步。跑通它，说明整个手写 Promise 的主干是正确的。

## 十三、用对照测试验证实现

写完手写版，最可靠的验收方式是拿原生 Promise 做标尺，跑同一组用例对比输出。

```javascript
function testBoth(label, build) {
  console.log("=== " + label + " ===");
  const native = build(Promise);
  const custom = build(MyPromise);
  Promise.all([native]).then(([n]) => {
    custom.then((c) => {
      console.log("原生:", n, "手写:", c, n === c ? "一致" : "不一致");
    });
  });
}
```

`build` 是一个工厂，接收 Promise 构造器（原生的或手写的），返回一条 Promise 链。同一条链分别用两个构造器跑，最后对比结果。

可以设计几组用例：

```javascript
testBoth("链式加法", (P) =>
  P.resolve(1).then((v) => v + 1).then((v) => v * 2)
);

testBoth("值穿透", (P) =>
  P.resolve("hello").then(null).then((v) => v + "!")
);

testBoth("异常传递", (P) =>
  P.resolve(1)
    .then(() => { throw new Error("boom"); })
    .catch((e) => e.message)
);
```

这里用到了 `catch`，它是 `then(null, onRejected)` 的语法糖。手写版要补齐它才能跑这组测试：

```text
catch(onRejected) {
  return this.then(null, onRejected);
}
```

跑对照测试的好处是客观。自己推演容易漏掉边界，原生 Promise 是标准答案，输出一致就说明实现对了，不一致就顺着那条用例去查。特别是值穿透和异常传递这两组，最能暴露队列实现里的疏漏。

需要注意一个差异：原生的微队列调度和手写用 MutationObserver 或 nextTick 的调度，在某些极端混排场景下顺序可能不同。简单链条的结果一定一致，复杂交错场景要具体分析，不必强求每个细节都和原生一模一样。手写 Promise 的目标是把核心机制讲清楚，不是重新实现一个完全合规的引擎。

## 十四、从队列思想延伸：静态 all 怎么写

执行队列的核心思想是「把将来的控制权先存起来，等结果齐了统一处理」。这个思想不只用在 then 上，静态方法 all 也是同一套路，理解了队列再看 all 会很顺。

```text
static all(iterable) {
  return new MyPromise((resolve, reject) => {
    const items = Array.from(iterable);
    const results = new Array(items.length);
    let count = 0;

    if (items.length === 0) {
      resolve(results);
      return;
    }

    items.forEach((item, index) => {
      MyPromise.resolve(item).then((value) => {
        results[index] = value;
        count += 1;
        if (count === items.length) {
          resolve(results);
        }
      }, reject);
    });
  });
}
```

拆解一下它和执行队列的相似处。

`results` 数组按 index 存每个 Promise 的结果，保证输出顺序和输入顺序一致，哪怕有的 Promise 先完成。这就像队列项用 state 标记身份一样，都是「先把位置占住，将来对号入座」。

`count` 计数，每完成一个加一，等它等于总数就 `resolve(results)`。这是「等所有结果齐了统一处理」，和「状态确定后统一遍历队列」是同一种批处理思路。

`MyPromise.resolve(item).then(...)` 把每一项都包装成 Promise，这样传入普通值（非 Promise）也能正常工作。`then` 的第二个参数直接传 `reject`，任何一个 Promise 失败就让整个 all 失败，这就是 all 的「快速失败」语义。

`items.length === 0` 时直接 resolve 空数组。这是个边界，不处理的话 count 永远到不了 0 以上、resolve 永远不触发，all 会永远 pending。前面强调过的「空输入要先处理」，在这里又出现了。

all 的细节还有很多（比如 Promise 吸收 thenable、AggregateError 之类的属于 allSettled 的范畴），这里不是要写完整实现，而是让读者看到：执行队列里练熟的「先存后取、统一调度」是一种可以迁移的思维方式，学会它，写其它静态方法也是同一套路数。

## 十五、面试追问清单

手写 Promise 是面试高频题，队列部分尤其爱追问。把常见的追问点整理成一张清单，每个都能从这一篇找到答案。

```text
追问                              要点
then 回调为什么不能立即执行       状态可能是 pending，没结果
为什么要执行队列                  存回调，状态确定后统一调度
队列项为什么是对象                要带 state 区分成功失败
为什么还要存 resolve 和 reject   回调将来执行时要控制新 Promise
为什么代码在 new MyPromise 内部  那里才拿得到 resolve/reject
pending 时的回调什么时候执行      resolve/reject 触发时遍历队列
已完成再 then 的回调怎么执行      then 里主动遍历一次
回调返回普通值会怎样              resolve(result) 传给下一步
回调抛错会怎样                    try...catch 后 reject，错误往下传
参数不是函数会怎样                值穿透，原样 resolve/reject
回调返回 Promise 会怎样           吸收它的状态，属于 resolvePromise
微队列在这里负责什么              决定回调以什么优先级执行
```

前六问这一篇都详细讲过，可以逐条回忆实现细节。第七问「已完成再 then」是双触发时机的那个点，很多人会漏。最后两问跨到了上一篇的微队列和完整版才有的 resolvePromise，答的时候要点到为止：微队列是上一篇解决的执行优先级问题，resolvePromise 是完整规范里「回调返回 Promise 时吸收状态」的逻辑，属于手写 Promise 最后一步。

面试时不要背代码，要讲清「为什么这么设计」。面试官真正想听的是：你能说出队列项为什么要四个字段、为什么 resolve 和 reject 要提前存、为什么有两个遍历时机。这些「为什么」讲通了，代码自然写得出来。死记硬背的代码一追问就露馅，理解设计的才是真会。

再补一个容易忽略的追问：「手写 Promise 和原生还有哪些差距？」能答出「Promise 吸收 thenable 的完整规则、异步调度细节、allSettled 等静态方法」这几条，就说明你知道自己的实现到哪一步、还差什么，这种边界意识比写出完美代码更难得。

## 常见坑

**坑一：队列只存函数不存 state。** 将来执行时分不清该走成功还是失败分支。队列项必须是 `{ executor, state, resolve, reject }` 对象。

**坑二：忘了存 resolve 和 reject。** 回调执行时拿不到新 Promise 的控制权，链式调用断掉，后面的 then 永远 pending。这是最核心的设计点。

**坑三：存队列的代码写在 new MyPromise 外面。** 那里拿不到 resolve 和 reject，直接 ReferenceError。必须写进 executor 回调内部。

**坑四：executor 用普通函数而非箭头函数。** `this` 会漂移，`this.pushHandler` 找不到实例方法。构造函数里所有要访问实例的地方都用箭头函数。

**坑五：非函数参数直接调用。** `then(null)` 时 executor 是 null，直接调会抛错。执行前先 `typeof executor === "function"` 判断，不是函数就做值穿透。

**坑六：回调抛错不捕获。** 异常会冒泡到微队列外面，链断掉，后续 then 收不到错误。每个回调调用都要包 try...catch，捕获后 reject。

**坑七：状态变了不遍历队列。** pending 时存的回调永远不执行。resolve 和 reject 里状态改完后必须 forEach 队列。

**坑八：漏了「已完成再 then」的遍历。** 只在 resolve 里遍历队列，那些在 Promise 已经完成后才注册的回调没人调度。then 里也要主动遍历一次，形成双触发。

这八个坑里，坑二和坑三是同一件事的两面，也是最核心的一处：链式调用能不能成，全看有没有把新 Promise 的 resolve 和 reject 正确地存进队列、并且在正确的作用域里存。写完之后先拿第一节那个「两次 then 验证队列」的例子看一遍 handlers 的内容，四个字段是否齐全、两组 resolve 是否各自配对，这一步验证一过，后面基本就顺了。

## 面试官会问什么

**问：then 的回调为什么要存进队列，不能直接执行吗？**

因为回调注册时 Promise 可能是 pending，还没有结果。直接执行拿不到 value，也不符合「等状态确定才执行」的语义。存进队列，等 resolve 或 reject 时再统一调度，才是正确的时机。

**问：队列项为什么要对象化，存函数不行吗？**

因为将来执行时要知道两件事：这个函数是成功回调还是失败回调、执行完后该让哪个新 Promise 成功或失败。光存函数表达不了这些信息，必须存成 `{ executor, state, resolve, reject }` 对象。

**问：为什么说存 resolve 和 reject 是链式调用的关键？**

因为回调是将来才执行的，那时已经不在 then 的作用域里，拿不到新 Promise 的 resolve 和 reject。趁 then 执行、executor 还在跑的时候，把它们一起存进队列项，将来执行回调时就能用 resolve(result) 把结果传给下一个 then。没有这一步，链就断了。

**问：代码为什么必须写在 return new MyPromise 内部？**

因为 resolve 和 reject 是 executor 的回调参数，只在这个回调的作用域内存在。写到外面就是未定义变量，直接 ReferenceError。这是作用域的硬性约束。

**问：值穿透是怎么实现的？**

then 的参数不是函数时，不调用它，而是把上一个 Promise 的值直接 resolve 给新 Promise。在 runHandler 里判断 executor 是不是函数，不是就 `resolve(this.value)`（成功态）或 `reject(this.reason)`（失败态），让值或错误原样往下传。

**问：回调里抛错会怎样？**

要用 try...catch 包住回调调用，捕获到错误就调新 Promise 的 reject，让错误沿链传到下一个 then 的 onRejected。不捕获的话异常会冒出去，链就断了。

## 总结

这一篇填上了手写 Promise 最难的坑。then 的回调不立即执行，而是以 `{ executor, state, resolve, reject }` 对象的形式存进队列；状态确定时遍历队列，按 state 挑出对应回调，通过 runMicroTask 排进微队列执行。其中最关键的设计是把新 Promise 的 resolve 和 reject 一起存进队列项，这是链式调用得以成立的枢纽。再加上值穿透和异常传递，一个能链式调用、能传递错误的手写 Promise 就成型了。剩下「回调返回 Promise 时吸收其状态」这一条规范，属于完整实现的最后一步。回头看，这一篇真正值钱的不是那几段代码，而是「把将来的控制权先存起来，等结果齐了统一处理」这个思路，它在 all、race 这些静态方法里反复出现，吃透了它，手写 Promise 的其余部分都是同一套路的变形。

把四篇手写 Promise 连起来读，会发现它们其实是在同一个骨架上逐层加东西。第一篇立起状态机，让实例有三态和不可逆的 resolve、reject；第二篇加上 then 的架子和跨环境的微队列调度；这一篇补上执行队列和链式调用；再往后是吸收 thenable、补齐静态方法，一个完整实现就齐了。每一篇解决一个具体的「为什么」，合起来才是一套能讲清楚的体系。面试时按这个顺序讲，从状态机讲到队列，逻辑是连贯的，比背一整段代码更有说服力。

⬅️ 上一篇：[手写Promise-创建then函数](/2026/12/05/duiyi/1715-interview-m04-008/) ｜ 下一篇：[手写Promise-遍历执行队列](/2026/12/05/duiyi/1717-interview-m04-010/) ➡️ ｜ 返回模块 ｜ 所属合集
