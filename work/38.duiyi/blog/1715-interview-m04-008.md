---
disableNunjucks: true
title: "手写 Promise（三）：then 的参数、返回值与微队列调度"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写 Promise（三）：then 的参数、返回值与微队列调度

> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 22 分钟

手写 Promise 写到 then，才算真正摸到 Promise 的门道。前面已经把状态机的三态、executor、resolve 和 reject 搭起来了，这一篇要给实例加上 then 方法。then 看起来只是「成功后调一个函数、失败后调一个函数」，但真正写起来会碰到两个绕不开的问题：一是这个函数不能马上执行，得等状态确定；二是就算要执行，也必须放到微队列里，而不是同步调用。这篇先把 then 的架子和「怎么把回调放进微队列」这件事解决掉，执行队列和链式调用留到下一篇。

## 你将学到

- 写 then 之前先想清楚参数和返回值，这是所有方法设计的起点
- then 接收两个函数参数，无论如何都返回一个新的 Promise
- 为什么回调既不能立即执行、也不能直接调用，而要进微队列
- runMicroTask 辅助函数要屏蔽 Node 和浏览器两套环境的差异
- Node 环境用 process.nextTick，浏览器环境用 MutationObserver 监听子节点变化
- 兜底方案 setTimeout 的写法，以及为什么它只是粗糙模拟
- 封装意识：把微队列实现隔离到一个函数里，将来换实现只改一处

## 一、写方法先想参数和返回值

很多人写 then 一上来就往里塞逻辑，写着写着就乱了。有个很管用的习惯：**动手前先把参数和返回值定下来**。参数决定别人怎么调用你，返回值决定别人能怎么接着用你。这两个定清楚了，中间的实现再复杂也有个框。

then 的参数是两个函数：

```text
then(onFulfilled, onRejected)

onFulfilled  成功时调用的函数
onRejected   失败时调用的函数
```

调用方可以只传一个。比如 `p.then(fn)`，这时候 `onRejected` 就是 `undefined`。也可以两个都不传，`p.then()` 也是合法的。所以写 then 的时候不能假设参数一定是函数，得允许它们是空值，具体怎么处理留给后面执行队列那一层。

then 的返回值只有一种情况：**永远返回一个新的 Promise**。不管原来的 Promise 是成功还是失败，then 本身返回的是一个全新的实例。这一点特别重要，因为它是链式调用的基础。正因为 then 返回 Promise，才能 `p.then(f).then(g).then(h)` 一直链下去。

```text
then(onFulfilled, onRejected) {
  return new MyPromise((resolve, reject) => {
    // 架子先搭在这里，具体逻辑下一篇填
  });
}
```

这段代码就是 then 的骨架。注意构造函数里的 `resolve` 和 `reject`，它们是新 Promise 的控制权，将来要用它们决定 then 返回的这个 Promise 什么时候成功、什么时候失败。现在先搭架子，把这两个参数接住，下一篇讲执行队列时就会发现它们正是链式调用的关键。

为什么这里要用 `new MyPromise` 而不是直接返回 `this`？因为链式调用要求每一步都是独立的一环。如果返回 `this`，那 `p.then(f).then(g)` 里两次 then 操作的都是同一个对象，状态会互相干扰，而且第一步的返回值没法作为第二步的输入。返回新实例才能让每一步的加工结果往下传。

## 二、回调不能直接执行，也不能同步调用

架子搭好，接下来要想 then 里注册的函数什么时候执行。这里有两个层层递进的约束。

第一层约束：then 注册的回调不是马上执行的。看下面这个例子就明白了。

```javascript
const p = new MyPromise((resolve) => {
  setTimeout(() => resolve("result"), 1000);
});

p.then((value) => {
  console.log(value);
});

console.log("sync");
```

这里 Promise 一秒后才 resolve。`p.then(...)` 注册的那个函数要等一秒、等状态变成 fulfilled 之后才能执行，不能在 `p.then(...)` 这一行就调用。如果 then 里直接 `onFulfilled()`，那打印的就不是 `result` 而是一堆空值，因为这时候异步还没完成。所以 then 的本质是「**先把函数存起来，等状态确定了再执行**」。存到哪、怎么执行，是执行队列那一篇的内容。

第二层约束：就算状态已经确定、可以执行了，也不能同步调用，必须放进微队列。这一点很多人不理解，觉得「都确定了直接调不就行了」。看个例子。

```javascript
const p = MyPromise.resolve("done");

p.then(() => {
  console.log("then callback");
});

console.log("sync log");
```

原生 Promise 里，这里先打印 `sync log`，再打印 `then callback`。也就是说 then 的回调总是**在当前同步代码执行完之后**才跑。哪怕 Promise 已经 resolve 了，回调也要排到微队列里，等同步代码清空了再执行。这是 Promise 规范定的语义，手写的时候必须照着来，否则和原生行为对不上。

所以 then 里要做的事分成两步，这一步先完成第二步的基础设施：一个能把函数丢进微队列的工具。

## 三、runMicroTask：把函数丢进微队列

需要一个辅助函数，作用是把传进来的回调放到微队列里执行。给它起个名字叫 `runMicroTask`。

```javascript
function runMicroTask(callback) {
  // 具体实现按运行环境切换，下面几节展开
}
```

面试的时候，这个函数可以写得很粗糙，用 `setTimeout` 模拟一下就行：

```javascript
function runMicroTask(callback) {
  setTimeout(callback, 0);
}
```

这个写法不算错，面试里写出来不扣分，但也不会加分，因为它并不是真的微队列。`setTimeout` 排的是宏任务队列，微队列和宏队列的执行时机不同。在正常回答里明确说出「这是用宏任务模拟、不是真微队列」，反而能体现你懂两者区别。真正要写对，得按环境分别处理。

为什么 `setTimeout(callback, 0)` 不是微队列？因为浏览器和 Node 的事件循环里，微队列的优先级比宏队列高。一轮同步代码执行完，会先把微队列清空，再取一个宏任务执行。`setTimeout` 排进的是宏队列，要等微队列全部跑完才轮到它。所以用它模拟，顺序在简单场景下看着一样，一旦和真正的微任务混排就会露出差别。

## 四、Node 环境：process.nextTick

在 Node 里，有个现成的微队列入口叫 `process.nextTick`。它能把一个函数排进微队列，优先级甚至比 Promise 的微任务还高。

```javascript
function runMicroTask(callback) {
  if (typeof process !== "undefined" && process.nextTick) {
    process.nextTick(callback);
    return;
  }
  // 其他环境的实现后面补
}
```

`typeof process !== "undefined"` 这个判断不能省。同一份代码可能跑在浏览器里，浏览器根本没有 `process` 这个全局对象，直接写 `process.nextTick` 会抛 `ReferenceError`。先用 `typeof` 探一下存不存在，再决定走哪条分支，这是跨环境代码的标准写法。

`process.nextTick` 的实测顺序很有代表性。看这个例子：

```javascript
console.log("1 sync");

process.nextTick(() => {
  console.log("2 nextTick");
});

setTimeout(() => {
  console.log("3 setTimeout");
}, 0);

console.log("4 sync");
```

实际输出是：1 sync、4 sync、2 nextTick、3 setTimeout。同步的两个先打印，然后 nextTick 的回调，最后才是 setTimeout。这就印证了微队列先于宏队列：`nextTick` 排的微队列，在同步代码结束后立刻清空；`setTimeout` 排的宏队列，要等微队列空了才轮到。

写 then 的时候，把回调通过 `process.nextTick` 排进去，就能保证它在同步代码之后执行，符合 Promise 的语义。

## 五、浏览器环境：MutationObserver

浏览器里没有 `process`，得另找微队列入口。`MutationObserver` 是最常用的一个。它的回调会在 DOM 发生变化时触发，而且触发的时机正是微队列。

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
  // 兜底方案后面补
}
```

这段代码的思路是：造一个游离的 `p` 元素，让 observer 观察它的 `childList`（子节点变化），然后改一下它的内容。一改内容就触发了子节点变化，observer 的回调被排进微队列，于是传进来的 `callback` 就有机会在微队列里执行了。

为什么 `new MutationObserver(callback)` 直接把 callback 传进去？因为 MutationObserver 构造函数接收的第一个参数就是「DOM 变化时调用的回调」。这里并不真的关心 DOM 变了什么，只是借它的回调机制把我们的函数塞进微队列。改 `node.innerHTML` 只是制造一次变化来触发它，内容写成什么无所谓。

`observer.observe(node, { childList: true })` 的第二个参数是观察配置。`childList: true` 表示只观察子节点的增删。这里每次都新建一个节点、观察它、改一次内容，节点用完就扔。游离节点不会插入页面，用户在界面上看不到任何变化，纯粹是拿它当微队列的触发器。

实测的顺序也能说明问题。看这个例子：

```javascript
console.log("2");

setTimeout(() => {
  console.log("1");
}, 0);

const observer = new MutationObserver(() => {
  console.log("3");
});
const node = document.createElement("p");
observer.observe(node, { childList: true });
node.innerHTML = "changed";
```

输出是 2、3、1。同步的 2 先打印，然后 MutationObserver 的回调 3，最后才是 setTimeout 的 1。虽然代码里 setTimeout 写在前面、MutationObserver 写在后面，但微队列的 3 抢在宏队列的 1 前面执行了。这就证明用 MutationObserver 排的确是微队列。

## 六、兜底方案与封装意识

如果既不是 Node（没有 `process`），又没有 `MutationObserver`（很老的浏览器或特殊运行时），就得有个兜底。用 `setTimeout` 顶上。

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

判断顺序有讲究：先探 `process.nextTick`，再探 `MutationObserver`，最后兜底 `setTimeout`。每一条命中后都 `return`，避免往下穿透执行多次。这个顺序把最接近真微队列的实现排在前面，兜底放最后。

每次调用 `runMicroTask` 都新建一个 MutationObserver，效率上确实有浪费。理论上可以做单例：全局造一个 observer 和节点，把传进来的回调排进一个队列，触发时统一执行。但那样要自己维护一个回调队列，还要处理「一次 DOM 变化对应多个回调」的映射，代码一下复杂起来。手写 Promise 的面试场景里，这点开销可以忽略，没必要为了微优化把逻辑搞复杂。

真正值得养成的是**封装意识**。不管内部用哪种实现，对外只暴露 `runMicroTask(callback)` 这一个函数。将来想换成单例版本、或者要适配新的运行时，只改这一个函数体就够了，调用它的 then 一行都不用动。这就是把「会变的东西」隔离到一个点的价值。

## 七、把 runMicroTask 接进 then 的架子

现在有了微队列工具，回头看 then 的骨架应该怎么把它用上。上一篇说过，回调要等状态确定才执行，这部分留给执行队列。但「确定之后要放进微队列」这件事，可以用 runMicroTask 表达出来。

把两件事分开写清楚：

```javascript
class MyPromise {
  constructor(executor) {
    this.status = "pending";
    this.value = undefined;
    this.reason = undefined;

    const resolve = (value) => {
      if (this.status === "pending") {
        this.status = "fulfilled";
        this.value = value;
      }
    };
    const reject = (reason) => {
      if (this.status === "pending") {
        this.status = "rejected";
        this.reason = reason;
      }
    };
    executor(resolve, reject);
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      // 状态确定后，把对应回调丢进微队列
      // 具体何时算「状态确定」由执行队列负责，这里先展示微队列的调用方式
      if (this.status === "fulfilled") {
        runMicroTask(() => {
          onFulfilled(this.value);
        });
      }
      if (this.status === "rejected") {
        runMicroTask(() => {
          onRejected(this.reason);
        });
      }
    });
  }
}
```

这段代码把状态机、executor 和 then 连起来，是一个能跑通「同步 resolve 场景」的完整类。`resolve` 和 `reject` 用箭头函数定义，是为了在里面能拿到 `this`；如果写成普通函数，`this` 会指向调用者而不是实例。状态一旦不是 `pending`，`resolve` 和 `reject` 就不再改值，这就是状态不可逆。

then 里对已经确定的状态做了处理：fulfilled 就把 `onFulfilled` 包一层丢进微队列，rejected 就把 `onRejected` 丢进微队列。这里先用 `runMicroTask(() => { ... })` 包一层箭头函数，而不是直接把 `onFulfilled` 传进去，因为执行时还要把 `this.value` 作为参数传给它。

要有心理准备：这个版本还处理不了「then 注册时状态还是 pending」的情况。因为那时候两个 if 都不成立，回调就丢了。这正是下一篇执行队列要解决的问题：pending 时先把回调存起来，状态确定后再统一从队列里取出来执行。

## 八、验证微队列顺序

写完最好亲手验证一下顺序对不对。用一个能观察到的例子，把同步、微队列、宏队列三种时机放在一起。

```javascript
console.log("A 同步");

const p = new MyPromise((resolve) => {
  resolve("B");
});

p.then((value) => {
  console.log(value + " then 微队列");
});

setTimeout(() => {
  console.log("C 宏队列");
}, 0);

console.log("D 同步");
```

期望的输出顺序是：A 同步、D 同步、B then 微队列、C 宏队列。两个同步日志先出，然后微队列里的 then 回调，最后才是 setTimeout 的宏队列。如果实测是这个顺序，说明 `runMicroTask` 起作用了，回调确实进了微队列。

如果顺序不对，比如 then 回调跑到 D 后面但跑到 C 后面了，那多半是 `runMicroTask` 走了 `setTimeout` 兜底分支，说明当前环境既没探到 `process.nextTick` 也没探到 `MutationObserver`。在 Node 里跑这段，`process.nextTick` 分支一定会命中；在浏览器里跑，`MutationObserver` 分支会命中。

这个验证手法值得记住：把同步、微队列、宏队列各放一个日志，看它们的相对顺序，就能判断微队列实现有没有生效。比起盯着代码推演，跑一遍来得直接。

## 九、微队列与宏队列到底差在哪

前面反复说微队列先于宏队列，这里把这件事讲透，因为它直接决定了 then 的回调为什么不切不行。

JavaScript 的事件循环大致是这么转的：先执行当前的同步代码，同步代码构成的是调用栈；调用栈清空后，把微队列里的任务一个接一个执行完，直到微队列也空了；然后从宏队列里取一个任务执行；执行完再看微队列，如此往复。关键在于**每执行完一个宏任务，都要把微队列清空**。

```text
一轮事件循环：
1. 执行同步代码（调用栈）
2. 清空微队列（process.nextTick / Promise.then / MutationObserver）
3. 取一个宏任务执行（setTimeout / setInterval / I/O）
4. 回到第 2 步，再清空微队列
5. 取下一个宏任务……
```

常见的微队列入口有：`process.nextTick`（Node 专有，优先级最高）、Promise 的 then 回调、MutationObserver 的回调、`queueMicrotask` 这个标准 API。宏队列入口有：`setTimeout`、`setInterval`、I/O 操作、script 整体代码。

有了这张对照表，再看 then 为什么必须进微队列就清楚了。Promise 的语义要求回调在当前同步代码结束后、下一个宏任务开始前执行，这个位置恰好就是微队列。用 `setTimeout` 会把它推到宏队列，要等一个宏任务的时间，中间可能已经插入了别的任务，顺序就乱了。

`queueMicrotask` 其实是浏览器和 Node 都支持的标准 API，写起来比 MutationObserver 干净得多：

```javascript
function runMicroTask(callback) {
  if (typeof queueMicrotask === "function") {
    queueMicrotask(callback);
    return;
  }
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

既然有 `queueMicrotask` 这个标准方法，为什么课程里还要讲 `process.nextTick` 和 `MutationObserver`？两个原因。一是这道题考的就是「你知不知道微队列在不同环境里怎么落地」，能说出 Node 和浏览器各自的方案，说明理解够深；二是 `queueMicrotask` 出现得比较晚，很多手写 Promise 的经典实现早于它，代码里到处是 nextTick 和 MutationObserver，得看得懂。面试时把标准写法和兼容写法都说一遍，是最稳的答法。

## 十、参数不是函数时怎么办

前面说过 then 的两个参数可能不是函数，甚至可能不传。执行队列那一篇会专门处理「值穿透」，但架子里有个决定的地方值得先定下来：非函数参数不能被当成函数调用。

看原生 Promise 的表现：

```javascript
Promise.resolve("hello")
  .then(null)
  .then((value) => {
    console.log(value);
  });
```

这里第一个 then 传了 `null`，但它没有报错，值 `hello` 原样穿到了第二个 then。这叫**值穿透**：当 then 的对应参数不是函数时，Promise 把上一个的值直接往后传，不做加工。

手写的时候，then 的架子里先不要急着对参数做类型判断。因为参数「该不该执行」和「值要不要穿透」是执行队列那一层的职责，那一层会决定：如果 `onFulfilled` 不是函数，就把 value 直接传给下一个 Promise 的 resolve。现在把架子搭对，把 resolve 和 reject 接住，执行队列里再加判断即可。

但要记住一个原则：**传给 runMicroTask 的必须是函数**。

```javascript
// 错误写法：onFulfilled 可能不是函数，直接传进去会出问题
runMicroTask(onFulfilled);

// 正确写法：包一层箭头函数，里面先判断类型
runMicroTask(() => {
  if (typeof onFulfilled === "function") {
    onFulfilled(this.value);
  }
});
```

直接把 `onFulfilled` 传给 `runMicroTask`，万一它是 `null`，微队列执行时就会 `null is not a function` 报错。包一层箭头函数，把类型判断放进执行体里，才安全。这个防御在执行队列里会做得更完整，这里先建立「不能假设参数是函数」的意识。

## 十一、this 在手写 Promise 里的两处坑

手写 Promise 时，`this` 是最容易悄悄出错的地方，有两处必须留意。

第一处在 executor 调用。构造函数里定义 `resolve` 和 `reject` 时用箭头函数：

```javascript
const resolve = (value) => {
  if (this.status === "pending") {
    this.status = "fulfilled";
    this.value = value;
  }
};
```

箭头函数没有自己的 `this`，它捕获定义时所在作用域的 `this`，也就是构造函数的实例。写成普通函数 `function resolve(value) { this.status = ... }`，`this` 就指向调用 resolve 时的对象，而不是 Promise 实例。虽然这里 resolve 是作为普通函数被调用（`resolve(value)`），非严格模式下 `this` 会指向全局，改的就是全局上的 `status` 了，实例的 `status` 纹丝不动。状态机直接失灵。

第二处在 then 的微队列回调。看这段：

```javascript
if (this.status === "fulfilled") {
  runMicroTask(() => {
    onFulfilled(this.value);
  });
}
```

这里用的是箭头函数，所以里面的 `this` 是 then 方法调用时的实例，能正确取到 `this.value`。如果换成普通函数：

```javascript
if (this.status === "fulfilled") {
  runMicroTask(function () {
    // 这里的 this 不是 Promise 实例
    onFulfilled(this.value);
  });
}
```

这个 `this` 在微队列执行时不再指向实例，`this.value` 就是 `undefined`。所以凡是要在回调里访问实例状态的，一律用箭头函数，把 `this` 牢牢绑在定义时。

这两处坑的共同根源是：回调被延迟执行了，执行时的调用上下文和定义时不一样。箭头函数捕获定义时的 `this`，正好解决这个问题。理解了「延迟执行会改变调用上下文」这一点，以后碰到类似问题就知道往哪个方向想。

## 十二、从原生行为反推实现

写手版本有个很好用的方法：拿原生 Promise 当参照，先观察它的表现，再反推实现该怎么写。有几个关键表现值得亲手跑一遍。

表现一，then 的回调总是异步：

```javascript
const p = Promise.resolve(1);
p.then(() => console.log("then"));
console.log("sync");
// 输出：sync、then
```

表现二，多个 then 按注册顺序执行：

```javascript
const p = Promise.resolve(1);
p.then(() => console.log("first"));
p.then(() => console.log("second"));
// 输出：first、second
```

表现三，微队列里插入的任务按顺序清空：

```javascript
Promise.resolve()
  .then(() => console.log("a"))
  .then(() => console.log("b"));
Promise.resolve()
  .then(() => console.log("c"))
  .then(() => console.log("d"));
// 输出：a、c、b、d
```

表现三最值得琢磨。为什么不是 a、b、c、d，而是 a、c、b、d？因为第一次 then 把 a 排进微队列，第二次 then 把 c 排进微队列，它们先注册先入队；a 和 c 执行时，才分别把 b 和 d 排进微队列，所以 b、d 排在后面。这个交叉顺序正是链式调用和微队列配合的结果，也是面试高频题。

表现三的 a、c、b、d 值得逐行推演一遍，因为它把微队列的先进先出体现得最清楚。第一条链 `Promise.resolve().then(a).then(b)`：`then(a)` 把 a 排进微队列，返回新 Promise；紧接着的 `then(b)` 挂在返回的新 Promise 上，此时那个新 Promise 还没 resolve，所以 b 暂时不进队列。第二条链同理，`then(c)` 把 c 排进微队列，b、d 都等着。这时微队列里是 a、c。同步代码结束，开始清空微队列：先执行 a，a 让第一条链的第一个新 Promise resolve，于是 b 被排进微队列尾部；再执行 c，c 让第二条链 resolve，d 排进尾部。这时微队列是 b、d。接着执行 b、d。最终顺序就是 a、c、b、d。把这个推演过程在脑子里走一遍，链式调用加微队列的调度机制就通了。

把手写版本拿来跑这几组例子，输出和原生一致，说明实现走对了。表现三尤其是个照妖镜：如果 then 里是同步调用，或者微队列实现错了，这个顺序立刻就对不上。把原生当标尺，是调试手写 Promise 最可靠的手法。

表现四，值穿透：

```javascript
Promise.resolve("x")
  .then(123)
  .then((v) => console.log(v));
// 输出：x
```

第一个 then 传了数字 123，不是函数，值 x 原样穿到下一个 then。这提醒执行队列那一层：判断参数是不是函数，不是就穿透，别硬调。

## 十三、executor 同步执行和异常捕获

then 的架子要能正常工作，构造函数这一侧有两个细节必须配套，否则 then 里读到的状态就不是预期的值。

第一个细节：executor 是同步执行的。看构造函数最后那行 `executor(resolve, reject)`，它直接在构造函数体里调用，没有包任何异步。所以 `new MyPromise(...)` 一执行，executor 里的代码立刻就跑完了。这也是为什么前面例子里 `new MyPromise((resolve) => resolve("B"))` 的 then 回调能在同步阶段之后马上进微队列：状态在构造时就定好了。

如果 executor 里写了异步，比如 `setTimeout(() => resolve(...), 1000)`，那构造完成时状态还是 `pending`，then 里那两个 if 都不成立，回调就丢了。这个坑上一篇应该已经处理过（pending 时把回调存队列），这里再强调一次：**构造完成那一刻的状态，决定了 then 架子能不能接住回调**。

第二个细节：executor 抛异常要转成 reject。看这段代码：

```text
constructor(executor) {
  this.status = "pending";
  this.value = undefined;
  this.reason = undefined;

  const resolve = (value) => {
    if (this.status === "pending") {
      this.status = "fulfilled";
      this.value = value;
    }
  };
  const reject = (reason) => {
    if (this.status === "pending") {
      this.status = "rejected";
      this.reason = reason;
    }
  };

  try {
    executor(resolve, reject);
  } catch (e) {
    reject(e);
  }
}
```

为什么要把 `executor(resolve, reject)` 包进 `try...catch`？因为如果 executor 里抛了错没人管，异常会直接冒泡到外面， Promise 实例就永远停在 `pending`，then 的两个回调都不会执行。原生 Promise 的行为是：executor 抛错等同于调用了 reject，实例变成 rejected，走 `onRejected` 那条路。手写版本要用 `try...catch` 把这个行为补上，捕获到的异常 `e` 作为 reason 传给 reject。

这个细节和 then 直接相关。因为 then 会读 `this.status` 和 `this.reason` 来决定把哪个回调丢进微队列，构造函数如果没把异常转成 rejected 状态，then 就无从判断，回调就丢了。构造函数和 then 是通过状态这个纽带连起来的，任何一处没写对，另一处就跟着失效。

把这两点连同前面的微队列实现合起来，手写 Promise 的前半部分（状态机、executor、异常捕获、then 架子、跨环境微队列）才算真正完整。剩下的执行队列负责 pending 时存回调、状态确定时统一调度、以及链式调用的 resolve 传递，那是下一篇的主题。把这一篇的架子写扎实，下一篇只要在队列里补上回调存储和 resolve 转发，一个能链式调用的手写 Promise 就成型了。回头看，then 这个方法看着只是注册两个回调，实际上牵出了 Promise 最核心的三个机制：链式调用靠返回新实例、异步语义靠微队列、状态未定时靠队列暂存。这三个点吃透了，手写 Promise 的主干就立住了，剩下的都是在这个骨架上填细节。

## 十四、本篇要点回顾

把这一篇的结论收一收。

then 的两个参数是 `onFulfilled` 和 `onRejected`，可以只传一个甚至不传。返回值永远是新的 Promise，这是链式调用的基础。回调不能立即执行，要等状态确定；确定了也不能同步调用，要进微队列，这是 Promise 的语义要求。

`runMicroTask` 是屏蔽环境差异的辅助函数：Node 用 `process.nextTick`，浏览器用 `MutationObserver` 观察子节点变化再改内容触发，都不支持时兜底 `setTimeout`。面试里写 `setTimeout` 不扣分，但要说清它不是真微队列。把它封装成一个函数，将来换实现只改一处。

这一篇只是搭了 then 的架子和微队列的基础设施。回调在 pending 状态下怎么存、链式调用里 then 返回的 Promise 何时 resolve，这些 hardest 的部分留给执行队列那一篇。

## 常见坑

**坑一：把 `process` 当全局直接用。** 浏览器里没有 `process`，直接 `process.nextTick` 会抛 `ReferenceError`。必须先用 `typeof process !== "undefined"` 探一下。

**坑二：判断分支忘了 return。** Node 分支命中后如果不 `return`，会继续往下走浏览器分支和兜底分支，同一个回调被执行多次。每个命中分支末尾都要 `return`。

**坑三：以为 `setTimeout(callback, 0)` 是微队列。** 它排的是宏队列，优先级比微队列低。面试里可以这么简化，但要明确说清区别，不能真当微队列讲。

**坑四：then 里直接 `onFulfilled()` 同步调用。** 这样回调会在同步代码里就执行，顺序和原生 Promise 对不上。要用 `runMicroTask` 包一层。

**坑五：then 返回 `this`。** 返回同一个实例会让链式调用的每一步互相干扰，而且拿不到上一步的加工结果。必须 `return new MyPromise(...)`。

**坑六：构造函数里的 resolve 用普通函数。** 普通函数的 `this` 指向调用者，拿不到 Promise 实例。用箭头函数定义，才能捕获外层的 `this`。

**坑七：executor 抛异常没捕获。** executor 里抛的错如果不 `try...catch` 转成 reject，实例会永远停在 pending，then 的两个回调都不执行。原生行为是抛错等同 reject，手写要用 catch 补上。

这七个坑里有四个都指向同一个根源：回调被延迟执行后，执行时的上下文和定义时不一样。参数可能是空值、`this` 可能漂移、状态可能还没定、环境可能不支持某个 API。写手写 Promise 时，凡是「延迟到以后才跑」的代码，都要多问一句「跑到那时候，我依赖的东西还在吗」，养成这个习惯，一大半的 bug 都能提前避开。

## 面试官会问什么

**问：then 为什么一定要返回新的 Promise，而不是返回 this？**

因为链式调用要求每一步都是独立的一环，上一步的结果能传给下一步。返回 `this` 的话，多次 then 操作的是同一个对象，状态互相干扰，而且第一步的返回值没法作为第二步的输入。返回新实例才能让加工结果一环环往下传。

**问：then 的回调为什么要放进微队列，直接同步调用不行吗？**

不行，这是 Promise 规范定的语义。原生 Promise 里，即使实例已经 resolve，then 的回调也要等当前同步代码执行完才跑。直接同步调用会让顺序和原生对不上，比如 `p.then(...)` 后面的同步日志会跑到回调后面，和真实行为相反。

**问：Node 和浏览器里怎么把函数放进微队列？**

Node 用 `process.nextTick`；浏览器用 `MutationObserver`，观察一个游离节点的 `childList`，改一下内容触发回调。两者都不支持时兜底用 `setTimeout`，但要知道那是宏任务，只是粗糙模拟。

**问：`typeof process !== "undefined"` 这个判断为什么不能省？**

因为同一份代码可能跑在浏览器里，浏览器没有 `process` 全局对象。直接访问不存在的全局变量会抛 `ReferenceError`，用 `typeof` 探测返回的是字符串 `"undefined"`，不会抛错，是跨环境判断的安全写法。

**问：MutationObserver 明明是观察 DOM 变化的，怎么用来排微队列？**

借它的回调时机。MutationObserver 的回调在微队列里执行，所以造一个节点、观察它、改一下内容触发回调，我们的函数就被排进微队列了。这里并不关心 DOM 具体变了什么，节点也不插入页面，纯粹拿它当触发器。

## 总结

这一篇把 then 方法的架子搭起来了：参数是两个回调，返回值永远是新 Promise；回调要等状态确定再执行，而且必须进微队列。跨环境的微队列实现统一封装进 `runMicroTask`，Node 走 `process.nextTick`，浏览器走 `MutationObserver`，最后兜底 `setTimeout`。用一个同步、微队列、宏队列混排的例子验证了顺序。剩下的硬骨头，也就是 pending 状态怎么存回调、链式调用怎么让 then 返回的 Promise 按时 resolve，交给执行队列那一篇解决。

⬅️ 上一篇：[手写Promise-实现状态的变化](/2026/12/05/duiyi/1714-interview-m04-007/) ｜ 下一篇：[手写Promise-执行队列](/2026/12/05/duiyi/1716-interview-m04-009/) ➡️ ｜ 返回模块 ｜ 所属合集
