---
disableNunjucks: true
title: "手写 Promise（六）：处理器三段判定与 A+ 规范收官"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写 Promise（六）：处理器三段判定与 A+ 规范收官

> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 22 分钟

状态机有了，then 的架子搭好了，微队列和执行队列也齐了，只差最后一块：时机成熟后，怎么运行一个 handler。这篇实现 runOneHandler，把它的三段判定讲清楚，再回答两个高频追问：怎么判断一个值是不是 Promise，以及 A+ 规范写完之后怎么验证。写完这段，Promise A+ 就全部落地了。

## 你将学到

- handler 处理为什么要整个放进微队列执行
- 第一段判定：状态不匹配时为什么直接忽略
- 第二段判定：executor 不是函数时的状态穿透规则
- 第三段判定：正常函数用 try catch 执行的三条分支
- 返回值是 Promise 时怎么跟随它的状态数据
- 判断 Promise 为什么用规范法而不是 instanceof
- 写完 A+ 后用互操作和 await 两组验证

## 一、handler 长什么样

写 runOneHandler 之前，先明确它的输入。它接收一个 handler，也就是 then 注册进队列的那个对象，里面通常有四个成员：executor 是用户传进 then 的回调，state 是这个 handler 期望的状态，resolve 和 reject 是 then 返回的新 Promise 的一对方法。

```text
handler = {
  executor: onFulfilled,   // 或 onRejected
  state: FULFILLED,        // 期望状态
  resolve: p2Resolve,
  reject: p2Reject,
}
```

为什么一个 handler 只存一个 executor？因为 then 注册时会往队列里塞两个 handler，一个装成功回调、期望状态是 fulfilled，一个装失败回调、期望状态是 rejected。执行时按当前状态挑匹配的那个处理。所以在 runOneHandler 眼里，每个 handler 只有单一职责。

这个参数结构记得住，后面的三段判定就都围绕这几个成员展开：拿 state 和当前状态比，拿 executor 判断是不是函数，拿 resolve 和 reject 传递结果。

## 二、整个处理放进微队列

runOneHandler 的第一件事，是把整个处理逻辑放进 runMicroTask：

```text
runOneHandler(handler) {
  runMicroTask(() => {
    // 三段判定都在这里
  });
}
```

为什么要包这一层？因为 then 的回调必须在微队列里异步执行，这是 Promise 语义的硬要求。把整个处理放进微队列，状态判断、值穿透、回调执行这些动作就都在异步阶段发生，符合规范。

这个位置和前面一篇讲 runHandlers 时的选择有关。有两种放法：一种在 runHandlers 里把 runOneHandler 的调用包进微队列，一种像现在这样在 runOneHandler 内部包。本篇按内部包，这样 runHandlers 保持纯粹「取出来、交出去」的职责，微任务调度属于单个 handler 的处理细节，放在 runOneHandler 里更内聚。两种写法行为基本一致，选一种保持一致即可。

runMicroTask 是前面篇章写好的辅助函数，它屏蔽了 Node 和浏览器两套环境的差异：Node 用 process.nextTick，浏览器用 MutationObserver 监听子节点变化，兜底用 setTimeout。这里直接复用，不用关心内部实现。

## 三、第一段判定：状态不匹配就忽略

微队列里的第一道判断：当前 Promise 的状态，和这个 handler 期望的状态是否一致。

```js
if (this.state !== handler.state) return;
```

handler 自带一个期望状态。成功回调的 handler 期望 fulfilled，失败回调的 handler 期望 rejected。如果当前 Promise 是 rejected，却拿来一个期望 fulfilled 的 handler，这个回调传了也白传，什么都不做，直接 return。

举个例子：`promise.then(fn1, fn2)` 里，fn1 期望成功、fn2 期望失败。假设 promise 最后 reject 了，那么队列里 fn1 那个 handler 状态不匹配，被忽略；fn2 那个匹配，被处理。这正是 then 两个参数各司其职的实现方式。

这道判定是「忽略」而不是「报错」。回调不匹配是正常情况，不是错误，不能抛异常，也不能往后传递什么，就是静静地什么都不做。前面讲过，即使 handler 被忽略，它也已经从队列里 shift 掉了，不会残留。

## 四、第二段判定：非函数的状态穿透

状态匹配了，接着看 executor 是不是函数。

```js
if (typeof executor !== "function") {
  this.state === FULFILLED
    ? handler.resolve(this.value)
    : handler.reject(this.value);
  return;
}
```

如果 executor 不是函数，也就是用户没传这个回调、或者传了 undefined、数字、字符串，就触发 then 的状态穿透规则：新 Promise 与原 Promise 完全同状态、同数据。我成功它就成功、值是我的值；我失败它就失败、原因也是我的原因。

用三目表达式直接透传。成功状态下用 `handler.resolve(this.value)` 把当前值传给新 Promise 的 resolve；失败状态下用 `handler.reject(this.value)` 把当前原因传过去。注意失败时传的也是 this.value，因为 reject 的原因就存在 value 字段里，状态机和 resolve、reject 共用同一个 value 存储。

验证一下：`promise1` 一秒后 `reject(1)`，调 `promise1.then()` 但没传失败回调。按穿透规则，promise2 应该也是 rejected、值也是 1。上面的代码在状态匹配 rejected、executor 非函数时走 reject(this.value)，正好得到这个结果。成功侧同理。

这条规则听起来陌生，其实天天在用。`promise.then().then(fn)` 中间那个空 then 就是靠状态穿透把值往后传的，否则链式调用 intermediate 一环断开，后面的 then 什么都拿不到。穿透是链式调用的基石之一。

## 五、第三段判定：正常函数用 try catch 执行

状态匹配、executor 又是函数，就到了真正执行的分支。这里要用 try catch 包住，因为回调可能抛异常：

```js
try {
  const result = executor(this.value);
  if (isPromiseObject(result)) {
    result.then(handler.resolve, handler.reject);
  } else {
    handler.resolve(result);
  }
} catch (err) {
  handler.reject(err);
}
```

三条分支，逐条说清。

第一条，正常执行成功、返回值不是 Promise。用 `handler.resolve(result)` 把返回值作为新 Promise 的成功值。比如 then 回调里 `return 123`，新 Promise 就是 fulfilled、值 123。

第二条，返回值是 Promise。这时不能把 Promise 本身当值传下去，而要跟随它的状态：等它成功，新 Promise 才成功、值是它的值；等它失败，新 Promise 才失败、原因是它的原因。写法是 `result.then(handler.resolve, handler.reject)`，把自己的 resolve 和 reject 交给对方的 then，对方状态一确定就自动透传过来。这就是 Promise 吸收 thenable 的实现。

第三条，执行过程抛异常。catch 住后用 `handler.reject(err)` 让新 Promise 失败、原因是错误对象。比如 then 回调里 `throw "abc"`，新 Promise 就是 rejected、原因 "abc"。

还有个细节：调用 executor 时传的是 this.value，也就是当前 Promise 的结果。成功回调拿到成功值，失败回调拿到失败原因，都是这个字段。

## 六、为什么要解构 handler

调用 executor 之前，稳妥的写法是先把 handler 解构开：

```js
const { executor, resolve, reject } = handler;
runMicroTask(() => {
  // 后面直接用 executor、resolve、reject
});
```

为什么要这么做？因为如果直接写 `handler.executor(...)`，函数内部的 this 会指向 handler 对象。用户传进来的回调如果是个普通函数、内部用了 this，就会意外拿到 handler 而不是预期的上下文，产生诡异行为。解构出来之后直接调用 `executor(...)`，它的 this 是 undefined（严格模式），和原生 Promise 回调的行为一致。

这是个容易被忽略但真实存在的坑。多数时候用户的回调是箭头函数、不依赖 this，看不出差别；但一旦有人传普通函数，没有解构就会出问题。面试时主动提这一点，说明你对 this 绑定有足够敏感。

解构还有个附带好处：代码更短，三段判定里反复写的 handler.resolve、handler.reject 都能简写成 resolve、reject。

## 七、高频追问一：怎么判断一个值是不是 Promise

第三段判定里用到了 `isPromiseObject(result)`。怎么判断一个值是 Promise？很多人的第一反应是 `result instanceof Promise`，这是错的。

错在哪？Promise 的定义是「满足 Promise A+ 规范的对象」，不是「由 ES6 Promise 构造函数 new 出来的实例」。别人手写的 Promise、第三方库的 thenable、自己写的对象，只要实现了符合规范的 then 方法，就是 Promise，但 `instanceof Promise` 对它们全部返回 false。用 instanceof 会把合法的 thenable 当成普通值，跟随逻辑失效。

规范给的判定法看特征：

```js
function isPromiseObject(obj) {
  return !!(obj
    && (typeof obj === "object" || typeof obj === "function")
    && typeof obj.then === "function");
}
```

三条：第一，必须有值，排除 null 和 undefined；第二，必须是对象或函数，因为只有这两类能有 then 属性；第三，必须有一个叫 then 的函数。三条都满足就视为 Promise，其余一律不管。

开头的双取反 `!!` 是为了把结果归一成布尔值。obj 是 null 时，`obj && ...` 得到的是 null 而不是 false，直接返回会让返回值类型不稳定。加 `!!` 之后，任何假值都变成干净的 false。

为什么允许「函数」也算 Promise？因为函数也是对象，可以有 then 属性，规范没有排除它。写 `typeof obj === "object"` 会漏掉那些把 then 挂在函数上的 thenable，虽然少见，但规范上要覆盖。

这个判定法有个已知的小瑕疵：如果一个普通对象恰好有个 then 方法但不是 Promise，会被误判。这是规范本身的取舍，A+ 就是这样定义的，接受它即可。真要区分，得做更严格的 thenable 检测，但那就超出 A+ 范围了。

## 八、高频追问二：A+ 规范到底规范了什么

写完之后，面试官常问：A+ 规范规定了哪些东西？

答案是：A+ 规范只规范 then 方法。then 的参数、返回值、回调执行时机、状态转换规则、值穿透、异常传递、thenable 吸收，全在 then 这一套里。所以手写 Promise 的核心工作几乎全在 then 及其依赖的状态机上。

而 all、race、any、allSettled、finally、catch 这些静态方法或实例方法，都不在 A+ 规范范围内。它们是后来 ECMAScript 标准补充的实用方法，属于「附加题」。面试里要能分清：A+ 是最小契约，保证不同实现能互操作；静态方法是在契约之上建的便利工具。

这个区分很重要。有人把 all 的实现也当成 A+ 的一部分去背，回答时就显得概念不清。正确的说法是：A+ 只保证 then 的行为一致，所以不同库写的 Promise 能互相 then 在一起；all 这些是各家自己按 ECMAScript 标准实现的，跟 A+ 无关。

catch 其实是 then 的语法糖，等价于 `then(null, onRejected)`，它依赖的还是 then。finally 也是基于 then 封装的。理解了 then，这些方法都好办。

## 九、收官验证一：互操作

A+ 规范写完了，怎么验证写对了？第一组杀手级验证是互操作：手写 Promise 和官方 Promise 互相放进对方的 then 里，看能不能正常跟随。

```js
const myP = new MyPromise((resolve) => resolve(1));

myP.then((v) => {
  return Promise.resolve(2);
}).then((v) => {
  console.log("手写里返回官方", v);
});

Promise.resolve(1).then((v) => {
  return new MyPromise((resolve) => resolve(2));
}).then((v) => {
  console.log("官方里返回手写", v);
});
```

两段都应该打印出 2。第一段是手写 Promise 的 then 里返回官方 Promise，靠 isPromiseObject 识别成 thenable 再跟随；第二段是官方 Promise 的 then 里返回手写 Promise，官方实现也会把它当 thenable 处理。两边都能对，正是因为双方都符合 A+ 的 then 契约。

互操作是 A+ 规范最重要的价值：它不是规定「长什么样」，而是规定「怎么协作」。只要都守 then 的规矩，不同来源的 Promise 就能无缝混用。这组验证过了，说明你的实现真正融入了生态，而不是只有自己能用的玩具。

## 十、收官验证二：await 识别

第二组验证是 await 能不能等手写的 Promise：

```js
function delay(ms) {
  return new MyPromise((resolve) => {
    setTimeout(() => resolve("done"), ms);
  });
}

async function run() {
  const result = await delay(2000);
  console.log("await 等到", result);
}
```

期望两秒后打印「await 等到 done」。这验证了 await 认的是 A+ 的 thenable 特征，而不是 Promise 构造函数。await 遇到一个值，会检查它有没有 then 方法，有就按 thenable 等待，和 isPromiseObject 的判断逻辑如出一辙。所以手写的 Promise 只要 then 合规，await 就能等。

这个验证很有说服力，因为它绕过了所有「自己调自己的 then」的自证循环，用 JS 引擎的原生 await 来检验。引擎不会管你是什么类、是不是 new 出来的，只看 then 的行为。能被 await 正确等待，是对 A+ 合规性的独立佐证。

两组验证都过，就可以有把握地说：这个手写实现达标了。面试时把这两组验证讲出来，比说「我用了一堆测试用例」更有分量，因为它们直接命中 A+ 的两个核心：互操作和 thenable 识别。

## 十一、把六篇的实现拼成完整代码

到这一篇，整个手写 Promise 的拼图齐了。把六篇涉及的代码拼成一份完整实现，能看清每段判定在整体里的位置。

```js
const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";

function runMicroTask(fn) {
  if (typeof process !== "undefined" && process.nextTick) {
    process.nextTick(fn);
  } else if (typeof MutationObserver !== "undefined") {
    const node = document.createElement("div");
    const observer = new MutationObserver(() => {
      observer.disconnect();
      fn();
    });
    observer.observe(node, { childList: true });
    node.appendChild(document.createTextNode(""));
  } else {
    setTimeout(fn, 0);
  }
}

function isPromiseObject(obj) {
  return !!(obj
    && (typeof obj === "object" || typeof obj === "function")
    && typeof obj.then === "function");
}

class MyPromise {
  constructor(executor) {
    this.state = PENDING;
    this.value = undefined;
    this.handlers = [];
    const resolve = (value) => {
      if (this.state !== PENDING) return;
      this.state = FULFILLED;
      this.value = value;
      this.runHandlers();
    };
    const reject = (reason) => {
      if (this.state !== PENDING) return;
      this.state = REJECTED;
      this.value = reason;
      this.runHandlers();
    };
    try {
      executor(resolve, reject);
    } catch (err) {
      reject(err);
    }
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      this.handlers.push({ state: FULFILLED, executor: onFulfilled, resolve, reject });
      this.handlers.push({ state: REJECTED, executor: onRejected, resolve, reject });
      this.runHandlers();
    });
  }

  runHandlers() {
    if (this.state === PENDING) return;
    while (this.handlers[0]) {
      const handler = this.handlers.shift();
      this.runOneHandler(handler);
    }
  }

  runOneHandler(handler) {
    runMicroTask(() => {
      const { executor, resolve, reject } = handler;
      if (this.state !== handler.state) return;
      if (typeof executor !== "function") {
        this.state === FULFILLED ? resolve(this.value) : reject(this.value);
        return;
      }
      try {
        const result = executor(this.value);
        if (isPromiseObject(result)) {
          result.then(resolve, reject);
        } else {
          resolve(result);
        }
      } catch (err) {
        reject(err);
      }
    });
  }
}
```

这段完整代码里，有几处是前面各篇分散讲过、这里集中体现的细节。构造函数里用 try catch 包住 executor，是因为 executor 同步抛异常时要转成 reject，这是第一篇就定的规则。then 里一次 push 两个 handler，对应成功和失败两条状态。runHandlers 用 shift 先删再处理，避开跳元素和异常残留。runOneHandler 里先解构、再三段判定，本篇的核心全在这十几行。

把这份代码对着六篇的讲解逐段读懂，比单独记某一篇更有价值。因为它展示了各段之间怎么衔接：状态机提供 state 和 value，then 负责入队和建新 Promise，runHandlers 负责调度，runOneHandler 负责执行并回写新 Promise。四个部分通过 handler 这个数据结构串起来，接口清楚，各司其职。

## 十二、resolve 里吸收 thenable 的位置

完整代码里有个细节值得单独说：resolve 直接把 value 存进 this.value，没有做 thenable 吸收。而 A+ 规范其实要求 resolve 一个 thenable 时要先展开它。这个职责在完整实现里往往放在 resolve 函数内部，本系列为了分步讲解，把「返回值是 thenable 的跟随」放在了 runOneHandler 里处理。

两种放法的区别在哪？如果 resolve 里做吸收，那么任何入口传进来的 thenable 都会被展开，包括构造函数里直接 `resolve(anotherPromise)` 的情况。如果只在 runOneHandler 里处理，那么 then 回调返回 thenable 的场景覆盖了，但构造函数里直接 resolve 一个 Promise 的场景就没覆盖。

```js
new MyPromise((resolve) => {
  resolve(Promise.resolve(1));
}).then((v) => console.log(v));
```

期望打印 1，而不是 Promise 对象。要让这个用例过，resolve 里必须吸收 thenable：

```js
const resolve = (value) => {
  if (this.state !== PENDING) return;
  if (isPromiseObject(value)) {
    value.then(resolve, reject);
    return;
  }
  this.state = FULFILLED;
  this.value = value;
  this.runHandlers();
};
```

加了这段，resolve 收到 thenable 时先跟随它，等它定了再递归调 resolve、reject。注意递归时状态还没定（因为提前 return 了），所以内能正常走下去。

面试时如果被问到「构造函数里 resolve 一个 Promise 会怎样」，要能答出这条：resolve 需要吸收 thenable，否则会把 Promise 对象本身当成功值。这是 A+ 规范 2.3 条的核心内容，也是很多手写实现的疏漏点。本篇的代码为了聚焦 then 的三段判定，把吸收逻辑简化放在返回值场景，真实工程实现要在 resolve 里做完整。

## 十三、为什么不推荐用 setTimeout 模拟微队列

runMicroTask 的兜底分支用了 setTimeout，前面说过它只是粗糙模拟。为什么粗糙？因为 setTimeout 是宏任务，优先级比微任务低一档。

看个对比例子：

```js
Promise.resolve().then(() => console.log("原生微任务"));
setTimeout(() => console.log("宏任务"), 0);
```

原生 Promise 的 then 是微任务，先于 setTimeout 的宏任务执行，所以打印顺序是「原生微任务」在前。如果手写实现在浏览器和 Node 都不可用时退到 setTimeout，它的回调就变成宏任务，会被其他微任务抢先，时序和原生 Promise 不一致。

在浏览器有 MutationObserver、Node 有 process.nextTick 的环境里，这条兜底走不到，不影响正确性。但在一些受限环境，比如老版本 WebView 或者特殊沙箱，退到 setTimeout 后就会出现时序偏差。面试里如果被追问兜底方案的局限，能说出「setTimeout 是宏任务、优先级不同、只能粗糙模拟」就到位了。

Node 的 process.nextTick 还有个特点：它的优先级比 Promise 的微队列还高。严格来说用它调度和原生 Promise.then 的时机有细微差别，但在绝大多数场景下观察不到，作为手写实现的可接受近似。要完全贴合，Node 环境该用 queueMicrotask，这是更标准的微任务 API。

```js
function runMicroTask(fn) {
  if (typeof queueMicrotask === "function") {
    queueMicrotask(fn);
  } else if (typeof process !== "undefined" && process.nextTick) {
    process.nextTick(fn);
  } else {
    setTimeout(fn, 0);
  }
}
```

用 queueMicrotask 优先，是更现代、更贴合规范的写法。面试时提到它，说明你跟进了 API 的演进。

## 十四、executor 同步抛异常的处理

构造函数里有个容易漏的分支：executor 同步执行时抛异常。

```js
new MyPromise(() => {
  throw new Error("boom");
});
```

按规范，这种情况应该把这个 Promise 变成 rejected，原因是抛出的错误，而不是让异常冒出去。实现上就是在构造函数里 try catch 住 executor 的调用：

```js
try {
  executor(resolve, reject);
} catch (err) {
  reject(err);
}
```

为什么必须 catch？因为 executor 是用户传进来的函数，里面干什么不可控。它可能在同步阶段就抛错，如果不接住，异常会一路冒到调用 new 的地方，程序崩掉，Promise 对象也建不完整。接住之后转成 reject，这个 Promise 正常变成 rejected 状态，后续 then 的失败回调能收到原因。

这个分支和 runOneHandler 里的 try catch 是两回事，别混。构造函数 catch 的是「executor 本身同步执行时抛的错」，runOneHandler catch 的是「then 回调执行时抛的错」。前者让当前 Promise 失败，后者让 then 返回的新 Promise 失败。两个位置、两个时机，各自负责不同阶段的异常。

验证方式：`new MyPromise(() => { throw new Error("boom") }).then(null, e => console.log(e.message))`，期望打印出错误信息。如果构造函数没 catch，异常直接抛到控制台，then 的失败回调根本没机会执行。这个用例值得放进测试清单。

## 十五、为什么 value 同时存成功值和失败原因

完整实现里只有一个 value 字段，成功时存成功值，失败时存失败原因。有人会问，为什么不分两个字段，一个存 value 一个存 reason？

因为一个 Promise 最终只会处于成功或失败其中一种状态，两者互斥。成功时没有失败原因，失败时没有成功值，共用一个字段不会冲突，反而省事。状态机保证了「要么成功要么失败、不可逆」，所以一个字段足够存下当前的结果，无论是哪种结果。

resolve 存的是成功值，reject 存的是失败原因，都写进 this.value。runOneHandler 里穿透和传参都用 this.value，因为它知道当前状态：成功时把 this.value 当值传，失败时当原因传。状态字段决定了怎么解读 value 字段，两者配合而不是各存各的。

这个设计有个好处：穿透逻辑特别简单。状态穿透时，`this.state === FULFILLED ? resolve(this.value) : reject(this.value)`，一行就够，不用分别判断该取 value 还是 reason。如果分开存，还得判断当前状态决定取哪个字段，代码更啰嗦。

代价是可读性稍差，读代码时要记住「value 里可能是值也可能是原因」。但配合 state 字段一起看，语义是清楚的：state 说明这是什么，value 说明内容是什么。面试时如果被问到这个设计，能说出「状态和结果互斥、一个字段够用、由 state 决定解读方式」就够了。

## 十六、then 返回自身的陷阱

有个经典边界值得单独讲：then 的回调返回的就是它自己产生的那个 Promise，会发生什么？

```js
const p = new MyPromise((resolve) => resolve(1));
const p2 = p.then((v) => p2);
```

这里 p2 是 then 返回的新 Promise，但回调里又返回了 p2 自己。按「返回值是 Promise 就跟随」的规则，runOneHandler 会执行 `p2.then(resolve, reject)`，也就是让 p2 等待自己。p2 的状态要等 p2 决定，形成循环等待，永远定不下来。

原生 Promise 遇到这种情况会抛 TypeError，报「Chaining cycle detected for promise」。手写实现要不要处理？严格按 A+ 规范，2.3.1 条要求「如果 promise 和 x 是同一个对象，reject 一个 TypeError」。所以完整实现应该在跟随之前判断一下：

```js
if (result === p2) {
  reject(new TypeError("Chaining cycle detected"));
  return;
}
```

问题是 runOneHandler 里怎么拿到 p2？handler 里存的 resolve 和 reject 属于 p2，但拿不到 p2 本身。常见做法是把 p2 也放进 handler，或者在 resolve 里做这个判断。这也是为什么很多手写实现把 thenable 吸收和循环检测都放在 resolve 里：那里能同时拿到新 Promise 和要吸收的值。

本篇的实现聚焦三段判定，没有把这个边界展开，属于可接受的简化。面试时如果被问到「then 返回自己会怎样」，能答出「循环引用、原生会抛 TypeError、A+ 2.3.1 要求 reject 一个 TypeError」就说明你连规范的边角都读过了，会很加分。多数候选人答不到这一层，这正是拉开差距的地方。

类似的边界还有：两个不同的 Promise 互相返回对方，形成更长的环。A+ 规范只明确要求检测「同一个对象」的情况，互相引用的环靠实现者的健壮性处理，规范没有强制。坦白说清楚哪条是规范要求、哪条是实现取舍，比含糊带过更专业。

## 常见坑

第一，状态不匹配时抛错。handler 状态和当前状态不一致是正常情况，直接忽略 return，不能抛异常也不能往后传。

第二，非函数回调没做穿透。then 没传对应回调时，值要原样往后传，否则中间空 then 会断开链式调用。

第三，穿透时失败分支传错值。失败要传 this.value 也就是 reject 的原因，别去传 undefined。

第四，返回值是 Promise 却当普通值 resolve。会把 Promise 对象本身当成功值传下去，后续 then 拿到的是 Promise 而不是它的结果。要用 result.then(resolve, reject) 跟随。

第五，executor 抛异常没接住。没用 try catch 会让异常冒出去，新 Promise 状态不落地。catch 住后 reject(err)。

第六，用 instanceof 判断 Promise。漏掉所有手写实现和第三方 thenable，互操作直接失败。要用规范法看 then 是不是函数。

第七，直接 handler.executor 调用导致 this 指向 handler。用户回调里的 this 会是 handler 对象，行为诡异。先解构再调用。

第八，把 all、race 当成 A+ 内容。A+ 只规范 then，静态方法是 ECMAScript 后来补的，概念要分清。

## 面试官会问什么

**问：runOneHandler 的三段判定分别是什么？**

答：第一段，handler 期望状态和当前状态不匹配就忽略；第二段，executor 不是函数就状态穿透，用 resolve 或 reject 直接带上 this.value；第三段，executor 是函数就 try catch 执行，出错 reject(err)，成功取返回值，返回值是 Promise 就跟随它的状态数据。

**问：为什么返回值是 Promise 时要用 then 跟随？**

答：因为新 Promise 的状态应该由返回值决定。直接 resolve 一个 Promise，只会把 Promise 对象本身当成功值，后续 then 拿到的是对象不是结果。用 result.then(我的 resolve, 我的 reject)，等对方状态确定后自动透传，才符合链式调用的语义。

**问：怎么判断一个值是 Promise？为什么不用 instanceof？**

答：用规范法：值非空、是对象或函数、有一个 then 函数，三条满足即视为 Promise。因为 Promise 的定义是满足 A+ 规范的 thenable，不一定是 ES6 构造函数造的，instanceof 会漏掉手写实现和第三方库，破坏互操作。开头的双取反是为了把假值归一成布尔。

**问：A+ 规范规定了哪些方法？**

答：只规范 then。参数、返回值、时序、状态规则、穿透、异常传递、thenable 吸收都在 then 里。all、race、finally、catch 这些不在 A+ 范围内，是 ECMAScript 后来补的便利方法。catch 和 finally 本质也是基于 then 封装的。

**问：写完 A+ 怎么验证？**

答：两组验证。一是互操作，手写和官方 Promise 互相放进对方 then 里，都能正确跟随；二是 await 识别，用 await 等一个手写的 Promise，能正常等到结果。前者证明符合 then 契约能协作，后者用引擎原生的 thenable 检测做独立佐证。

## 总结

这一篇填上了手写 Promise 的最后一块。runOneHandler 整个处理进微队列，然后三段判定：状态不匹配就忽略，executor 非函数就状态穿透，正常函数用 try catch 执行、返回值是 Promise 就跟随。再补上两个高频追问，判断 Promise 用规范法不用 instanceof，A+ 只规范 then、静态方法是附加题，最后用互操作和 await 两组验证收官。

把六篇连起来看，手写 Promise 是一条清晰的线：第一篇立状态机，让实例有三态和不可逆的 resolve、reject；第二篇写 then 的骨架和跨环境的微队列调度；第三篇处理 then 的参数、返回值和微队列细节；第四篇补执行队列和链式调用；第五篇实现队列遍历与边处理边删除；这一篇实现单个 handler 的三段判定，A+ 全部落地。每一步都在解决一个具体的「为什么」，合起来才有说服力。

真正值得带走的不是那几十行代码，而是三个思维：分层把复杂问题拆成状态机、调度、执行各管一段；规范意识让你按 thenable 特征而非构造函数判断；验证意识让你用互操作和 await 做独立检验，而不是自证循环。面试时按这条线讲，从状态机讲到队列再讲到收官验证，逻辑连贯，比背一整段实现更能体现理解深度。

最后把这个系列的难点排个序，方便你抓重点。最容易写错的是执行队列那块：for 加 shift 跳元素，处理完不删导致重复执行，这两个坑几乎人人踩过。最容易被追问的是本篇的状态穿透和 isPromiseObject 判定，因为这两处直接体现对规范的理解深度。最容易被忽略的是 executor 同步抛异常要转 reject、resolve 要吸收 thenable、微队列在不同环境的降级，这三处平时不显山露水，一到边界用例就露馅。面试准备时按这个优先级分配精力：先把队列和三段判定讲得滚瓜烂熟，再补规范和边界，性价比最高。

还有一点值得强调：手写 Promise 的价值不在「造一个能用的轮子」，生产环境没人用它。它的价值在于逼你把异步、状态机、微任务、链式调用这些平时藏在黑盒里的机制亲手走一遍。走过一遍之后，再看 async/await、看 then 的时序、看面试里那些输出顺序题，都是从原理出发的推导，而不是死记硬背。这才是这个练习真正的回报。

举个最直接的受益点：async 函数返回的值会被自动包成 Promise，await 一个非 Promise 值会直接拿到它，await 一个 thenable 会等待它展开。这些规则如果只靠背，遇到嵌套组合就晕；理解了本篇的 isPromiseObject 判定和状态跟随，这些行为全是同一套逻辑的不同表现，一眼就能推出来。手写一遍的投入，会在后续每一次分析异步代码时持续回报，这就是它值得花时间的原因。

如果还想继续深入，可以顺着两个方向走：一是把本篇简化的 resolve 吸收 thenable 和循环检测补齐，对照 A+ 规范逐条实现，做成一份严谨版；二是基于这个骨架补 all、race、finally 这些静态方法，理解它们怎么建立在 then 之上。把这两步走完，对 Promise 的理解就相当扎实了。到那时再回头看本篇的三段判定，会发现它其实只是整个规范里最小的一段，但恰恰是这段定义了 Promise 最核心的行为。抓住了它，其余都是围绕它展开的便利封装。这一篇加上前面五篇，构成一个完整闭环，建议连起来读一遍，再合上资料自己默写一次，卡住的地方就是还没真正理解的地方，回头针对性地补，比通读十遍都有效。

---

⬅️ 上一篇：[手写Promise-遍历执行队列](/2026/12/05/duiyi/1717-interview-m04-010/) ｜ 下一篇：[手写Promise-catch和finally](/2026/12/05/duiyi/1719-interview-m04-012/) ➡️ ｜ 返回模块 ｜ 所属合集
