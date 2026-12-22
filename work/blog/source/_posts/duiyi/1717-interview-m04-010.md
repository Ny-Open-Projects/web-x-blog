---
disableNunjucks: true
title: "手写 Promise（五）：遍历执行队列与边处理边删除"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写 Promise（五）：遍历执行队列与边处理边删除

> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 26 分钟

then 把回调存进队列之后，还剩最后一个关键环节：状态确定时怎么把队列里的回调一个个取出来执行。这篇实现 runHandlers，讲清楚它的两个调用时机、为什么要拆出 runOneHandler、为什么处理完必须删，以及一道由「边遍历边删除」引出的经典数组面试题。这几件事看起来细碎，却是手写 Promise 里最容易写错、也最容易在面试里被追问的一段。

## 你将学到

- runHandlers 为什么要先做挂起短路，pending 时为什么不看队列
- 执行队列的两个调用时机，resolve 改状态和 then 注册时
- 为什么要把回调处理拆成 runOneHandler 独立函数
- 队列项处理完必须删除，否则会导致回调重复执行
- for 加 shift 遍历数组会跳过元素的经典陷阱
- while 加取首项的标准解法为什么正确
- 处理一个删一个在 Promise 队列里的完整落地

## 一、挂起状态先短路

队列有了，先看执行队列的入口函数 runHandlers。它第一件事是判断当前状态：

```js
function runHandlers() {
  if (this.state === PENDING) return;
  const handlers = this.handlers;
  // 后面再写遍历逻辑
}
```

为什么 pending 就直接 return？因为 pending 意味着结果还没出来，回调不该执行。这时队列里可能已经存了一堆 then 注册的 handler，但它们都得等。状态没确定就往下遍历，拿不到 value 或 reason，执行也没意义。

这一句短路看着简单，实际是整段逻辑的护栏。没有它，后面遍历时会用 undefined 的 value 去调回调，用户以为拿到了结果，其实是个空值，极难排查。加上短路之后，语义很清楚：只有状态不是 pending，也就是 fulfilled 或 rejected，队列才有被处理的资格。

空数组也不需要处理。如果队列是空的，for 循环一次都不进，函数自然什么都不做，不用额外写 `if (handlers.length === 0) return`。这种「靠数据结构本身让逻辑自然正确」的写法，比到处加判断清爽。

## 二、两个调用时机

runHandlers 写好了，什么时候调它？有两个时机，缺一不可。

第一个时机是 resolve 或 reject 改变状态之后。设想一个场景：Promise 一秒后才 resolve，但 then 在这一秒之前就注册了。这时 then 发现状态还是 pending，把回调存进队列就返回了。等到一秒后 resolve 把状态改成 fulfilled，这时必须回头把队列里的回调执行掉。所以 resolve 和 reject 里改完状态，要紧接着调一次 runHandlers。

```js
const resolve = (value) => {
  if (this.state !== PENDING) return;
  this.state = FULFILLED;
  this.value = value;
  runHandlers.call(this);
};
```

第二个时机是 then 里面。因为 then 被调用时，状态可能已经确定了。比如 Promise 已经 resolve 了，这时再 then，回调不该进队列等着，而应该马上安排执行。所以 then 里把 handler 入队之后，也要立刻调一次 runHandlers。

两个时机对应两种入口：状态从 pending 变过来是一种，用户在新状态上再注册是一种。只写第一个，后注册的回调永远不会执行；只写第二个，先注册等结果的回调永远不会执行。必须两个都写。

把 runHandlers 抽成独立函数的好处在这里显现：两个地方都要用同一段逻辑，如果不抽出来，就得在 resolve、reject、then 三处各写一遍遍历，重复且容易改漏。抽出来之后每处只调一句，逻辑集中在一处维护。

## 三、把处理逻辑拆成 runOneHandler

遍历队列时，循环体里要做的事其实挺多：判断这个 handler 的状态和当前 Promise 状态是否匹配，处理值穿透，try catch 执行回调，处理返回值。全堆在 for 循环里，函数会变得很长很乱。

通用的降复杂度思路是：循环只负责「拿出来」，具体处理交给一个独立函数。

```js
function runHandlers() {
  if (this.state === PENDING) return;
  const handlers = this.handlers;
  for (const handler of handlers) {
    this.runOneHandler(handler);
  }
}
```

for 循环里只剩一行 `this.runOneHandler(handler)`，职责单一。每个 handler 怎么被处理，全在 runOneHandler 里，那一篇再展开。这样拆开之后，runHandlers 只操心「什么时候遍历、遍历哪些项」，runOneHandler 只操心「一项具体怎么处理」，两层各管一件事。

这种拆法带来两个好处。一是每个函数都很短，一眼能看完，脑子里不用同时装太多逻辑。二是天然可复用，将来别的地方要单独处理一个 handler，直接调 runOneHandler 即可。全堆一起的代码，写的人自己过两天都看不下去，拆开是迟早的事，不如一开始就拆。

有读者会问，这里用 for of 遍历会不会有性能问题？队列一般不会很长，几个到几十个 handler，for of 的开销可以忽略。Promise 实现里真正的性能瓶颈在微任务调度，不在这层遍历，没必要为了微优化牺牲可读性。

## 四、处理完必须删除

这是整篇最关键的一条：队列里的 handler 处理完必须删掉。

先看不删会发生什么。假设 resolve 时队列里有两个 handler，runHandlers 遍历执行了这两个。之后用户又调了一次 then，往队列里新增第三个 handler，入队后 then 里又触发一次 runHandlers。这时遍历的是整个队列，前面两个已经执行过的 handler 会被再次执行，加上新加的第三个，一共执行了三次，其中两次是重复的。

```text
不删除的后果：
resolve 时      → 处理 2 个
再 then 一个后  → 处理 4 个（前 2 个重复执行）
```

回调重复执行的后果很严重。如果 then 里做的是扣款、发请求、累加计数这类有副作用的操作，重复执行就是实实在在的逻辑错误。所以处理一个就要删一个，保证每个 handler 只被执行一次。

删的方式有讲究，下一节展开。这里先明确原则：队列是「待办清单」，处理完的项目必须划掉，不能留在清单里等下次又被翻出来。这个心智模型对着任何任务队列都成立，不只是 Promise。

## 五、for 加 shift 的经典陷阱

既然要边处理边删，最直觉的写法是 for 循环加 shift：

```js
const arr = [1, 2, 3, 4, 5];
for (let i = 0; i < arr.length; i++) {
  console.log(arr[i]);
  arr.shift();
}
```

猜一下输出。很多人以为是 1 2 3 4 5，实际是 1 3 5，最后数组里还剩一个 5。

原因是 shift 会删除第一项，后面的元素全部前移一位，而循环变量 i 照常加一，于是正好跳过了一个元素。走一遍过程：

- i 等于 0，打印 arr[0] 也就是 1，shift 删掉 1，数组变成 `[2,3,4,5]`；
- i 等于 1，打印 arr[1]，注意此时 arr[1] 是 3 不是 2，因为 2 前移到了下标 0，2 被跳过了；
- i 等于 2，打印 arr[2]，此时是 5，4 又被跳过；

循环条件 `i < arr.length` 也在变，数组长度一路缩短，所以只跑了三轮就停，最后数组里剩一个 5。

这是一道很经典的面试题，考的就是「遍历时修改集合」这个坑。同理，用 forEach 时 delete、用 for in 时 splice，都会遇到类似问题。记住一条：不要在正向遍历的同时用会改变索引的方法删元素。

## 六、while 加取首项的标准解

正确的写法是换个思路：不按索引遍历，而是永远只处理队列的第一项，处理完就把它 shift 掉。

```js
while (this.handlers[0]) {
  const handler = this.handlers[0];
  this.runOneHandler(handler);
  this.handlers.shift();
}
```

为什么这样对？因为每次都取下标 0，而 shift 删的也是下标 0，删完之后下一个元素自动顶到下标 0，下次循环接着取它。不存在索引前移导致跳过的问题，因为根本没用到会变化的索引。

循环条件 `this.handlers[0]` 也巧妙：队列空了之后，`handlers[0]` 是 undefined，条件为假，循环自然结束。不需要单独判断 length。

把实测结果摆出来验证一下。用 while 加取首项的写法处理 `[1,2,3,4,5]`，会依次打印 1 2 3 4 5，一个不漏，最后数组清空。这正是队列该有的行为：先进先出，处理干净。

这个模式有个名字，叫「消费型遍历」，适合一切「处理完就丢弃」的场景。消息队列、任务队列、事件队列都是这个套路。记住它，比每次现场推导省事得多。

## 七、完整 runHandlers 的实现

把前面几节拼起来，完整的 runHandlers 长这样：

```js
class MyPromise {
  runHandlers() {
    if (this.state === PENDING) return;
    while (this.handlers[0]) {
      const handler = this.handlers[0];
      this.runOneHandler(handler);
      this.handlers.shift();
    }
  }
}
```

四行核心逻辑：挂起短路、取首项、处理、删除。看起来极简，但每一行都对应前面踩过的一个坑。少了短路，pending 时误执行；少了取首项改用索引，会跳元素；少了 shift，回调重复执行。

这里 runOneHandler 还没实现，留在下一篇。本篇把它当黑盒，只要知道「它会正确处理一个 handler」即可。这种分层写法很适合分步实现复杂功能：先把调度框架搭好，再填具体处理逻辑。

runHandlers 要用 `this`，所以调用时注意绑定。前面 resolve 里写的是 `runHandlers.call(this)`，如果直接当普通函数调用，函数里的 this 会丢失。更干净的做法是把它写成类方法，用 `this.runHandlers()` 调，this 天然指向实例。项目里两种写法都常见，保持一种风格即可。

## 八、为什么这段代码要放进类里

队列和处理方法都依赖实例状态：state、value、handlers。这些是每个 Promise 实例独有的，不能放在类外面当全局变量。放外面会怎样？两个 Promise 实例共用一个队列，A 的回调跑到 B 的状态上，彻底乱套。

所以 handlers 要在构造函数里初始化：

```js
class MyPromise {
  constructor(executor) {
    this.state = PENDING;
    this.value = undefined;
    this.handlers = [];
    executor(this.resolve.bind(this), this.reject.bind(this));
  }
}
```

每个实例有自己的 state、value 和 handlers。resolve 和 reject 要 bind this，否则 executor 里直接调 resolve 时 this 会丢失。这些都是手写 Promise 的基础设施，前面几篇已经讲过，这里只是把它们和队列串起来。

runHandlers 作为实例方法，直接读写 this.handlers 和 this.state，不需要参数，也不需要 call。调用处写 `this.runHandlers()` 即可，比独立函数加 bind 简洁。

## 九、执行时机与微任务的配合

要分清两个层次：runHandlers 决定「什么时候执行回调」，runOneHandler 内部再把回调丢进微队列决定「以什么优先级执行」。两者是先后关系，不是二选一。

完整链路是这样的：resolve 改状态触发 runHandlers，runHandlers 从队列取出一个 handler，交给 runOneHandler，runOneHandler 判断状态匹配后，把这个 handler 的回调通过 runMicroTask 丢进微队列，微队列在当前同步代码执行完后运行回调。

```text
resolve 改状态
  → runHandlers 取 handler
    → runOneHandler 判断状态
      → runMicroTask 排进微队列
        → 微任务阶段真正执行回调
```

为什么要绕微队列这一层？因为 Promise 的回调必须是异步的。如果 resolve 里同步执行 then 回调，那 `console.log("同步"); promise.then(() => console.log("回调"))` 里回调会抢在下一行同步代码之前执行，违背 Promise 的语义。微队列保证回调排在同步代码之后。

这里容易混淆的是「队列」这个词。handlers 是回调的等待队列，解决的是「结果没出来先存着」；微队列是 JS 运行时的任务队列，解决的是「回调异步执行」。两个队列作用不同，别当成一回事。

## 十、值穿透场景下的队列

值穿透是指 then 没传对应状态的回调时，值要原样往后传。这个逻辑虽然写在 runOneHandler 里，但会影响队列的消费方式，所以这里提前交代。

假设有 `promise.then().then(value => console.log(value))`，第一个 then 没传任何回调。它注册的 handler 里 executor 不是函数，runOneHandler 识别到这一点，不做处理，但要让值继续往后传。做法是把下一个 then 的 resolve 用当前 value 调一下。

这块细节下一篇展开，本篇只要知道：即使 handler 的回调不是函数，它也必须被从队列里取出来处理掉并 shift，不能因为「没有回调」就跳过删除。否则这个空 handler 会永远留在队列里，每次 runHandlers 都被翻出来，虽然不报错，但队列永远清不空，还会拖慢遍历。

「处理」和「执行回调」是两回事。一个 handler 即使不执行任何用户回调，也要走完它该走的处理流程，包括状态判断、值穿透和最终的 shift。这是消费型遍历的纪律。

## 十一、用测试验证队列行为

写完 runHandlers，用几组测试验证行为是否符合预期。

第一组，先 then 后 resolve：

```js
const p = new MyPromise((resolve) => {
  setTimeout(() => resolve("done"), 100);
});
p.then((v) => console.log("拿到", v));
```

期望一百毫秒后打印「拿到 done」。这验证了第一个调用时机，resolve 改状态后会消费队列。

第二组，先 resolve 后 then：

```js
const p = new MyPromise((resolve) => resolve("now"));
p.then((v) => console.log("立即", v));
```

期望同步代码之后打印「立即 now」。这验证了第二个调用时机，then 发现状态已定时会主动触发消费。

第三组，多个 then：

```js
const p = new MyPromise((resolve) => setTimeout(() => resolve(1), 100));
p.then((v) => console.log("A", v));
p.then((v) => console.log("B", v));
p.then((v) => console.log("C", v));
```

期望 A、B、C 各打印一次且不重复。这一组专门验证 shift 是否生效，如果有重复打印，说明没删队列项，回到第四节检查。

第四组，链式调用：

```js
const p = new MyPromise((resolve) => resolve(1));
p.then((v) => v + 1).then((v) => console.log("链式", v));
```

期望打印「链式 2」。这一组验证队列项里存的 resolve 和 reject 是否被正确调用，是下一篇 runOneHandler 的重点，这里先跑通看结果。

四组测试覆盖了两个调用时机、删除逻辑和链式传递，跑通了 runHandlers 这层就算稳了。

## 十二、队列项里到底存了什么

runHandlers 把 handler 取出来交给 runOneHandler，那这个 handler 究竟是个什么东西？搞清楚它的结构，才能理解后面一篇为什么要那样写。

每个 then 调用会往队列里存一个对象，包含四样东西：期望状态、成功回调、失败回调、以及 then 返回的新 Promise 的 resolve 和 reject。期望状态决定这个 handler 在 fulfilled 还是 rejected 时被处理；两个回调是用户传进 then 的函数；resolve 和 reject 属于链式调用，用来把当前 then 的结果传给下一个 then。

```text
handler = {
  state: FULFILLED,     // 期望状态
  onFulfilled: fn1,     // 成功回调
  onRejected: fn2,      // 失败回调
  resolve: nextResolve, // 新 Promise 的 resolve
  reject: nextReject,   // 新 Promise 的 reject
}
```

runHandlers 不关心这些字段具体怎么用，它只负责把整个对象原样交给 runOneHandler。这种「我不管你怎么用，我只管把该给的给你」的分层，是框架设计里常见的思路。上一层保持简单，复杂度下沉到专门的函数里。

popHandler 这个入队动作一般在 then 里完成。then 收到两个回调参数，把它们连同新 Promise 的 resolve、reject 打包成一个 handler 塞进队列，再调 runHandlers 试试看能不能消费。

```text
then(onFulfilled, onRejected) {
  const p2 = new MyPromise((resolve, reject) => {
    this.pushHandler({
      state: FULFILLED,
      executor: onFulfilled,
      resolve,
      reject,
    });
    this.pushHandler({
      state: REJECTED,
      executor: onRejected,
      resolve,
      reject,
    });
  });
  this.runHandlers();
  return p2;
}
```

注意这里一次 push 两个 handler，一个对应成功状态，一个对应失败状态。runHandlers 遍历时会再根据当前状态筛掉不匹配的那个。这也解释了为什么队列里 handler 的数量往往是 then 调用次数的两倍。

## 十三、状态不可逆对队列的影响

前面几篇讲过，Promise 的状态一旦从 pending 变成 fulfilled 或 rejected，就不能再变。这个不可逆性对队列处理有什么影响？

设想 resolve 和 reject 都被调用了的情况。因为状态不可逆，先调用的生效，后调用的被忽略。实现上是在 resolve 和 reject 开头都判断 `if (this.state !== PENDING) return`。

```js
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
```

假设 executor 里先 `resolve(1)` 再 `reject(2)`。resolve 先把状态改成 fulfilled 并触发一次 runHandlers，把队列里的成功 handler 全处理掉并 shift 干净。接着 reject 被调用，发现状态不是 pending，直接 return，不会二次触发 runHandlers。

这里的关键是：因为不可逆，runHandlers 只会被「生效的那一次」状态改动触发一次。不会出现状态来回切导致队列被处理两遍的情况。如果状态可以来回变，队列被反复消费，回调执行次数就乱了。所以状态不可逆不仅是规范要求，也是队列能正确消费的前提。

还有个细节：runHandlers 里取 handler 时用 `this.handlers[0]`，处理完 shift。假如处理某个 handler 时，它的回调里又同步调了 then 往同一个队列里 push 新 handler，会怎样？新 handler 被 push 到队尾，while 循环会继续取到它并处理，这是符合预期的，链式调用正是靠这个机制往后传。但如果回调里 push 的速度快过消费，理论上会一直有新项进来，循环不会停。这在正常链式调用里不会发生，因为链的长度是有限的。

## 十四、同步与异步场景的对照

runHandlers 在同步和异步两种场景下表现不同，值得对照着看。

同步场景，Promise 构造时的 executor 立即执行 resolve：

```js
const p = new MyPromise((resolve) => resolve(1));
p.then((v) => console.log("同步 resolve 后", v));
```

构造时状态立刻变 fulfilled，这时队列还是空的，runHandlers 遍历空队列什么都不做。接着 then 入队两个 handler，再调 runHandlers，队列里有内容了，消费掉匹配 fulfilled 的那个，把回调丢进微队列。整个过程在同步代码里跑完，回调在微任务阶段打印。

异步场景，resolve 延迟触发：

```js
const p = new MyPromise((resolve) => {
  setTimeout(() => resolve(1), 1000);
});
p.then((v) => console.log("异步 resolve 后", v));
```

then 先执行，状态还是 pending，入队后调 runHandlers 被短路，什么都不做。一秒后 resolve 改状态再调 runHandlers，这时才消费队列。两个场景的差别只在触发时机，消费逻辑是同一套 runHandlers，这正是把逻辑抽成独立函数的好处。

对照两种情况能看出，runHandlers 本身不关心状态是「一开始就定了」还是「后来才确定」，它只看当前状态是不是 pending。是就跳过，不是就消费。这种「只看当前状态、不问来路」的写法，让同一个函数能同时服务两个调用时机，逻辑统一。

异步场景里还有个细节：一秒内如果用户对同一个 Promise 调了多次 then，队列里会攒下多个 handler。resolve 那一刻 runHandlers 一次把它们全消费掉，顺序按入队先后，也就是 then 的调用顺序。这符合 Promise 的语义：同一个 Promise 的多个 then 回调按注册顺序执行。

## 十五、从数组面试题延伸到集合遍历

for 加 shift 跳元素这道题，本质是「遍历时修改集合」这一类问题的代表。同类陷阱在别的地方也会遇到，值得一起记牢。

用 forEach 遍历时删除：

```js
const arr = [1, 2, 3, 4];
arr.forEach((item) => {
  if (item === 2) arr.splice(arr.indexOf(item), 1);
});
```

forEach 内部也是按索引推进，删除元素导致后面元素前移，同样会跳过。forEach 的回调里拿不到可修改的索引游标，遇到删除需求时更该想到「别在遍历里改原数组」。

用 for in 遍历对象时删属性：

```js
const obj = { a: 1, b: 2, c: 3 };
for (const key in obj) {
  if (key === "a") delete obj.b;
}
```

不同引擎对遍历中删除的处理不完全一致，被删的属性可能不再被访问，行为不可靠。要删除就先收集要删的键，遍历结束后统一处理。

面对这类需求，通用的稳妥做法有三种。一是倒序遍历，从尾部往前删，前移不影响还没访问的索引；二是先收集要删的项，遍历结束后批量删除；三是像本篇这样，改成消费型遍历，永远取首项处理并删除。Promise 队列选第三种，因为它天然符合先进先出的语义。

面试里如果聊到这个坑，能主动说出「遍历时不要修改集合索引」这条原则，再给出两三种替代方案，比只背一个 for 加 shift 的例子更能体现经验。

## 十六、把四段串成一个最小实现

到这一篇为止，状态机、then 骨架、微队列、执行队列都齐了。把它们拼起来看一眼全貌，能看清 runHandlers 在整套实现里的位置。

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

class MyPromise {
  constructor(executor) {
    this.state = PENDING;
    this.value = undefined;
    this.handlers = [];
    executor(this.resolve.bind(this), this.reject.bind(this));
  }

  resolve(value) {
    if (this.state !== PENDING) return;
    this.state = FULFILLED;
    this.value = value;
    this.runHandlers();
  }

  reject(reason) {
    if (this.state !== PENDING) return;
    this.state = REJECTED;
    this.value = reason;
    this.runHandlers();
  }

  pushHandler(handler) {
    this.handlers.push(handler);
  }

  runHandlers() {
    if (this.state === PENDING) return;
    while (this.handlers[0]) {
      const handler = this.handlers[0];
      runMicroTask(() => this.runOneHandler(handler));
      this.handlers.shift();
    }
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      this.pushHandler({ state: FULFILLED, executor: onFulfilled, resolve, reject });
      this.pushHandler({ state: REJECTED, executor: onRejected, resolve, reject });
      this.runHandlers();
    });
  }

  runOneHandler(handler) {
    // 下一篇实现三段判定
  }
}
```

这段代码把前面四篇的知识串成了一条线。注意 runHandlers 里有个调整：把 runOneHandler 的调用包进了 runMicroTask，这样每个 handler 的处理都在微队列里跑，符合 Promise 回调异步执行的要求。上一篇讲 runHandlers 时说它只负责取，现在看得更清楚：它取出 handler 后，把「处理这个 handler」这个动作整个丢进微队列，而不只是把用户回调丢进去。

这个放置位置很关键。如果把 runMicroTask 放在 runOneHandler 内部，只包住用户回调，那状态判断、值穿透这些逻辑会在同步阶段执行，只有用户回调异步。两种放法行为上有细微差别。规范的做法是整个 handler 处理都进微队列，本篇按这个来。

runOneHandler 留空，正是下一篇要填的内容。填完之后，把第四组链式测试跑一遍，就能看到完整的 Promise 行为。

## 十七、几个容易写错的边界

跑通主流程之后，还有几个边界值得单独确认，它们不常出现，但一旦出现就是难查的诡异问题。

第一个边界是同一个 Promise 上 then 的注册顺序。因为队列是先进先出，先注册的 handler 先被取出来处理。如果用户在 then 里又注册新的 then，新 handler 进队尾，会排在老 handler 后面。这个顺序保证了链式调用的时序正确，测试时按注册顺序打印就能验证。

第二个边界是多个 then 同时在状态已定时注册。此时每个 then 入队后都会触发一次 runHandlers，第一次就把队列清空了，后面几次 runHandlers 发现队列空，什么都不做。不会有重复执行，因为 shift 已经把项删了。这正是处理一个删一个的价值，多次触发也安全。

第三个边界是队列项执行过程中又往队列里加东西。比如某个 then 的回调里又 `p.then(...)`。因为 while 循环持续检查 `handlers[0]`，新加的项会被本轮循环继续处理掉，不会遗留。这是 while 加取首项比 for 循环更稳的另一个原因：for 循环的结束条件在开始时往往已经定了，动态新增的项可能漏掉。

第四个边界是 resolve 传进来的值是另一个 Promise。按 A+ 规范，Promise 要「吸收」thenable，也就是跟随后者的状态。这个逻辑不在 runHandlers 里，在 resolve 里，本篇不涉及。但只要 resolve 里正确做了吸收，队列拿到的 value 就是最终值，runHandlers 不用关心 value 是不是 Promise。

第五个边界是回调执行中抛异常。runOneHandler 内部用 try catch 兜住异常，把它转成新 Promise 的 reject。即便异常没被兜住、冒到 runHandlers 这里，由于该项已经 shift 掉了，不会卡住整个队列，剩下的 handler 仍能继续处理。删除放在处理之后还是之前，这里有个小讲究：先 shift 再处理更安全，避免处理时抛错导致该项没被删、下次又被翻出来。

```text
runHandlers() {
  if (this.state === PENDING) return;
  while (this.handlers[0]) {
    const handler = this.handlers.shift();
    runMicroTask(() => this.runOneHandler(handler));
  }
}
```

先 shift 还是后 shift，功能上大多时候一样，但在异常场景下先删更稳。上面「while 加取首项」的写法是先取再处理再删，把 shift 提到取的那一步，逻辑等价且更健壮。两种写法都要能认出来，面试时说出这个细节，能体现你对异常路径的考虑。

## 常见坑

第一，pending 时忘了短路。状态没确定就遍历队列，用 undefined 的 value 调回调，用户拿到空值还以为成功了。runHandlers 开头必须有 `if (this.state === PENDING) return`。

第二，只在一个地方调用 runHandlers。只写在 resolve 里，后 then 的回调不执行；只写在 then 里，先注册等结果的回调不执行。resolve、reject、then 三处都要触发。

第三，处理完不删队列项。第二次 runHandlers 时旧 handler 被重复执行，有副作用的回调会重复产生后果。每处理一项就 shift 一项。

第四，for 加 shift 跳元素。下标前移导致 1 3 5 跳过 2 和 4，数组残留。改用 while 加取首项，永远处理下标 0。

第五，用全等判断 handler。handler 是对象，比较两个对象要用同一引用，别用内容比较。判断队列空用 `handlers[0]` 即可。

第六，this 丢失。runHandlers 当普通函数调用时 this 不指向实例，读写 this.handlers 出错。写成类方法用 `this.runHandlers()` 调用最稳妥。

第七，空 handler 不删。回调不是函数时跳过处理却忘了 shift，队列永远清不空。没有回调的 handler 也要走完删除流程。

## 面试官会问什么

**问：runHandlers 为什么要先判断 pending？**

答：pending 说明结果还没出来，回调不能执行，队列里即使有 handler 也得等。不短路的话会用 undefined 的 value 去调回调，产生错误结果。这一句是整段逻辑的护栏，状态确定才有权处理队列。

**问：runHandlers 在哪些地方被调用？**

答：两个时机。一是 resolve、reject 改状态之后，处理之前注册等结果的回调；二是 then 里面入队之后，处理状态已定时新注册的回调。两个时机缺一个都会有一类回调永远不执行。

**问：为什么要把处理逻辑拆成 runOneHandler？**

答：循环只负责取，处理交给独立函数，两层各管一件事。代码更短、更好读，也便于复用。全堆在 for 里函数会很长，改一处容易碰坏另一处。这是降低复杂度的通用思路。

**问：for 加 shift 为什么会跳元素？**

答：shift 删掉首项后后面的元素前移一位，循环变量却照常加一，正好跳过一个。遍历 `[1,2,3,4,5]` 时输出 1 3 5，剩一个 5。解法是永远只取首项处理并 shift，用 while 加 `handlers[0]` 判断，不用会变化的索引。

**问：为什么处理完一定要删除队列项？**

答：否则下次 runHandlers 会把已执行过的 handler 再翻出来执行一遍，有副作用的回调会重复产生后果。队列是待办清单，处理完必须划掉。即使 handler 没有回调，也要走完删除流程，否则队列清不空。

## 总结

这一篇把执行队列的消费逻辑补齐了。runHandlers 开头对 pending 短路，只在状态确定时才处理；两个调用时机分别兜住「先 then 后 resolve」和「先 resolve 后 then」；循环只负责取首项，具体处理拆给 runOneHandler；处理一个删一个，用 while 加取首项避开 for 加 shift 的跳元素陷阱。

这段代码最值钱的地方不在语法，而在两个思维模型。一是「调度与执行分层」：runHandlers 管调度，runOneHandler 管执行，微队列管优先级，三层各司其职。二是「消费型遍历」：处理完就丢弃，永远取首项，这个模式适用于一切任务队列。把这两个模型讲清楚，再带出那道 1 3 5 的面试题，面试里的说服力会强很多。

再补一层视角：runHandlers 这段代码之所以显得「短小但不好写」，是因为它同时踩在好几个设计约束的交点上。它要尊重状态不可逆，所以只在生效的那次状态变更里被触发；它要保证回调异步，所以把处理动作丢进微队列；它要保证每个回调只执行一次，所以处理一个删一个；它要支持链式，所以队列项里连新 Promise 的 resolve 和 reject 一起存着。任何一个约束单独看都简单，四个叠在一起，就要求代码写得既克制又准确。面试时如果能主动点出「这几行代码背后有四个约束在同时生效」，会比单纯把代码背出来更有分量。下一篇填 runOneHandler 的三段判定，整个手写 Promise 就收官了。

补一句关于调试的建议。队列相关的 bug 往往表现为「回调没执行」或「回调执行多了」，这类问题看代码不容易发现，但只要在 runHandlers 和 runOneHandler 的入口各打一行日志，标出当前状态和正在处理的 handler，执行轨迹立刻清楚。先打印、再定位、最后改，比盯着代码推理快得多。手写实现阶段把这几行日志留着，将来排查也能用上。把这道队列消费逻辑吃透还有一个额外好处：它和很多框架里的任务调度、事件循环是同一套思想，处理一个删一个、永远取首项、消费型遍历，这些模式在别处会反复遇到，学一次能用很多次。

---

⬅️ 上一篇：[手写Promise-执行队列](/2026/12/05/duiyi/1716-interview-m04-009/) ｜ 下一篇：[手写Promise-完成核心代码](/2026/12/05/duiyi/1718-interview-m04-011/) ➡️ ｜ 返回模块 ｜ 所属合集
