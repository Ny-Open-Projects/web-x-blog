---
disableNunjucks: true
title: "Promise 面试九题：微任务队列分析、async 语法糖与逐行输出解析"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# Promise 面试九题：微任务队列分析、async 语法糖与逐行输出解析

> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 34 分钟

Promise 是 ES6 里面试题最密集的一块，题目花样多但核心原理就那几条：状态一旦确定不再变化、链式调用的状态传递规则、async 与 await 的语法糖本质、执行栈清空后先微队列再宏队列。这篇把九个经典题目逐题过一遍，不只给答案，还要把每一步的执行栈、微队列、宏队列摆在桌面上看清楚，最后归纳出一套拿到题就能用的分析步骤。

## 你将学到

- 做题前要准备的三张表：执行栈、微队列、宏队列，以及哪些回调分别进入哪个队列
- Promise 执行器同步执行、resolve 不打断后续代码的规则
- 定时器里 resolve 时，then 回调何时才进入微队列
- 链式调用中 catch 如何把失败状态转成成功状态
- await 后面的代码为什么都等价于放进了 then 回调
- async 函数返回的 Promise 在什么时刻才完成，嵌套调用如何排队
- then 传非函数、赋值表达式先算右边、await 自己等自己的经典陷阱
- 综合大题的完整输出顺序与稳定的草稿纸解题流程

## 一、五个考点与进队列总表

在解题之前先明确 Promise 相关的五个考点，面试官出题基本跑不出这个范围。第一是基本概念，可能考填空、选择、问答，问阶段和状态变化，代码题里常考状态能否从一个状态转成另一个，比如先 resolve(1) 再 resolve(2) 再 reject()，状态和数据都不会变。第二是链式调用规则，前面挂起后面必挂起，前面完成后看后面有没有相应的处理回调，这一块单独一节课讲过。第三是静态方法，all、race、any、allSettled 这几个会考。第四是 async 与 await，本质是语法糖，考的仍然是 Promise。第五是 Promise 与事件循环结合，这类题量最大，本篇的九道题基本都落在这个考点上。

要做事件循环题，必须先把哪些回调进入哪个队列记清楚：

| 回调来源 | 进入的队列 | 说明 |
| --- | --- | --- |
| setTimeout、setInterval 的回调 | 宏队列 | 计时结束通知事件循环时入队，按普通用户处理 |
| requestAnimationFrame 回调 | 宏队列 | 渲染时机相关，题目里较少混用 |
| 事件处理函数，如 click、mouseover | 宏队列 | 事件发生时才入队 |
| Promise 的 then、catch、finally 回调 | 微队列 | 相当于 VIP，优先级高于宏队列 |
| async 函数中 await 之后的代码 | 微队列 | 等价于放进了 then 回调 |
| process.nextTick（Node 环境） | 微队列，且在 Promise 微任务之前 | 浏览器题不涉及，Node 题要注意 |

执行顺序的规则是三句话：同步代码先执行完，执行栈清空；执行栈清空后检查微队列，把微队列里的任务全部执行完，执行过程中新产生的微任务也一并执行；微队列清空后再从宏队列取一个任务，执行完这个任务后重新检查微队列。所以永远不会有“执行栈执行到一半跳去执行微队列”的情况，微任务是 VIP，但正在办业务的前一个客户不能被中途打断，只能等他办完这一笔。

源稿还强调了一个做题方法：不要靠在脑子里想。拿一张草稿纸或者一个记事本，左边画执行栈，右边画微队列和宏队列，把函数一个个往格子里摆，每一步输出什么写下来，全部摆完再对答案。很多人本来会做的题，因为凭直觉心算，漏了一个微任务就做错了，会的题做错最划不来。下面每道题都按这个方法拆解。

## 二、题一：执行器同步执行，resolve 不打断代码

第一题很基础，用于建立手感：

```js
new Promise((resolve) => {
  console.log(1);
  resolve();
  console.log(2);
}).then(() => console.log(3));

console.log(4);
// 输出：1 2 4 3
```

分析过程。开始执行全局代码，创建一个 Promise，传入的执行器函数被同步调用，注意执行器不会进入事件队列，它是立即执行的。执行器里首先输出 1，此时 Promise 状态是 pending。接着调用 resolve()，状态变成 fulfilled，数据是 undefined。关键在下一行：resolve 只是改变了状态，并不会中断执行器，后面的 `console.log(2)` 照样执行，输出 2。状态一旦确定，后续再调用 resolve 或 reject 也不会让它变成别的状态，但普通代码该执行多少行还是执行多少行。

执行器执行结束后，Promise 已经是 fulfilled，于是调用 then 注册回调。then 注册的回调不会立刻同步执行，它是进入微队列排队。此时全局上下文还没执行完，执行栈里还有 `console.log(4)`，所以接着输出 4。全局代码执行完，执行栈清空，检查微队列，取出输出 3 的回调执行，打印 3。

所以结果是 1、2、4、3。这道题里两个易错点是：以为 resolve 之后函数就 return 了，漏掉 2；以为 then 的回调会马上执行，答成 1、2、3、4。记住 then 的回调永远至少延后到当前同步代码执行完。

## 三、题二：setTimeout 里 resolve 的时序

第二题把 resolve 放进定时器，考察 then 回调什么时候才进入微队列：

```js
const promise = new Promise((resolve) => {
  console.log(1);
  setTimeout(() => {
    console.log(2);
    resolve(10000);
    console.log(3);
  }, 0);
});
promise.then(() => console.log(4));
console.log(5);
// 输出：1 5 2 3 4
```

逐步走一遍。创建 Promise，执行器同步执行，先输出 1；遇到 setTimeout，把回调交给计时线程，延时 0 毫秒，延时结束后回调进入宏队列；执行器结束，此时 Promise 仍然是 pending，因为 resolve 还没被调用。接着给 promise 注册 then，因为 Promise 现在还是 pending，这个 then 回调还进不了微队列，它只是挂在 promise 上等待，源稿的类比是“等 Promise 哪一天完成了，才把它移到微队列”，和现在无关。然后全局代码输出 5。

全局执行栈清空，先看微队列，微队列现在什么都没有。再看宏队列，取到定时器的回调执行：先输出 2；调用 resolve(10000)，Promise 状态变成 fulfilled，数据是 10000，就在状态改变的这一刻，之前挂上的 then 回调进入了微队列；继续执行下一行，输出 3，因为执行栈还没清空，微队列里的任务不能插队。定时器回调执行完毕，这一轮宏任务结束，重新检查微队列，取出 then 回调输出 4。

所以输出是 1、5、2、3、4。易错点是以为 resolve 之后 then 立刻执行，把 4 排到 3 前面。记住“状态改变时回调进微队列，执行栈清空后才执行微队列”。

把题目变一变，把 resolve 写在执行器里同步调用，把 setTimeout 放到外面，得到另一个常见形式：

```js
const promise = new Promise((resolve) => {
  console.log(1);
  resolve(10000);
  console.log(2);
});
setTimeout(() => console.log(3), 0);
promise.then(() => console.log(4));
console.log(5);
// 输出：1 2 5 4 3
```

同步执行器输出 1、2，resolve 让 then 回调在同步代码结束时排队；输出 5；执行栈清空，微队列先执行输出 4；最后宏队列执行输出 3。对比这两道变体，能更清楚地区分“resolve 发生在同步阶段”和“resolve 发生在宏任务里”对顺序的影响。

## 四、题三：链式调用的状态传递与 catch

第三题考链式规则里的特殊情形：catch 处理了失败之后返回的 Promise 是什么状态。

```js
const pro1 = new Promise((resolve, reject) => setTimeout(resolve, 1000));
const pro2 = pro1.catch(() => console.log("fn2"));
console.log(pro1, pro2);
setTimeout(() => console.log(pro1, pro2), 2000);
```

分析。先创建 pro1，执行器里安排一秒后调用 resolve，目前 pro1 是 pending。接着执行 `pro1.catch(...)`，根据链式规则，前面挂起，后面对应的处理函数不执行，catch 返回的新 Promise 也是 pending，所以 pro2 是 pending。打印 pro1 和 pro2，此时两者都是 pending。

一秒后，定时器回调执行 resolve，pro1 变成 fulfilled，数据是 undefined。pro1 成功后要检查后续处理：pro1 后面挂的是 catch，也就是失败回调，它只处理 rejected，没有成功回调。按照链式规则，如果前一个 Promise 完成后，后面没有对应的处理回调，那么后一个 Promise 的状态和数据与前一个保持一致。所以 pro2 变成 fulfilled，数据同样是 undefined，catch 里的函数并不会执行。两秒后打印，pro1 和 pro2 都是 fulfilled undefined。

如果初始化时用的是 reject 而不是 resolve，结果就不同了：

```js
const pro1 = new Promise((resolve, reject) => setTimeout(reject, 1000));
const pro2 = pro1.catch(() => {
  console.log("fn2");
  return 2;
});
console.log(pro1, pro2);
setTimeout(() => console.log(pro1, pro2), 2000);
// 1 秒后打印 fn2；2 秒后 pro1 为 rejected undefined，pro2 为 fulfilled 2
```

一秒后 pro1 变成 rejected，原因是 undefined。这时它后面挂的 catch 恰好是失败回调，于是回调进入微队列执行，输出 fn2。回调里 return 2，这个返回值决定了 pro2：pro2 变成 fulfilled，数据是 2。所以两秒后看到 pro1 rejected undefined，pro2 fulfilled 2。

这两组对照把链式调用的三条规则用完了：前一个挂起后一个必挂起；前一个完成后有对应的处理回调，后续状态和返回值决定；没有对应处理回调，后续状态与前一个保持一致。源稿总结的规则集合就是这些，记住规则比记题目可靠，因为题目每年都会变形。

## 五、题四：await 后面的代码进微队列

第四题提示你题目里出现了 async 和 await，但本质还是 Promise：

```js
async function m() {
  const n = await 1;
  console.log(n);
}
console.log(0);
m();
console.log(2);
// 输出：0 2 1
```

关键是把 await 换算成 Promise 的写法。`await 1` 等价于 `await Promise.resolve(1)`，也等价于原始的 then 形式：`Promise.resolve(1).then((n) => { console.log(n); })`。所以函数里 await 这一行之后的所有代码，包括给 n 赋值和输出 n，都处在 then 的回调里，也就是要进入微队列，而不是在调用时同步执行。

分析执行过程。声明 async 函数不会执行任何东西。输出 0。调用 m()，进入函数体，执行到 `await 1`：由于 1 被包装成已完成的 Promise，等待已经没有悬念，于是后续代码作为一个微任务入队，同时 m 函数立刻返回一个 pending 的 Promise，调用处继续往下走。输出 2。同步代码执行完，微队列执行，给 n 赋值 1 并输出 1。

结果是 0、2、1。这里必须纠正一个常见误解：调用 async 函数时，函数体并不是完全异步的，它从调用那一刻同步执行，直到遇到第一个 await 才暂停。如果 async 函数里 await 之前有 console.log，那句日志会在调用处同步打印。题四里 m 函数在输出 0 之前没有其他输出，所以看起来 0 是 m 里的还是外面的要分清，实际上 0 是外部先打印的，m 里没有任何 await 之前的日志。

再强调一次“卡住”的错觉。`await Promise.resolve(1)` 看起来像在等，很多人以为调用 m() 的线程会停在那里等 1，但 JavaScript 运行在主线程，等待会卡住整个页面，连滚动条都动不了，这是不可能的。真实发生的是：m 函数把后续代码登记为回调就返回了，阻塞的假象只存在于代码的书写顺序上，执行上完全是非阻塞的。

## 六、题五：async 函数自身的 Promise 何时完成

第五题在题四的基础上多发了一次 await，考察 async 函数返回的 Promise 什么时候才变成完成：

```js
async function m() {
  console.log(0);
  const n = await 1;
  console.log(n);
}

(async function () {
  await m();
  console.log(2);
})();

console.log(3);
// 输出：0 3 1 2
```

先把两处 await 都标出来。内部函数 m 里有第一处 await，外层的立即执行函数里有第二处 `await m()`。

开始执行全局代码，调用立即执行的异步函数。立即执行函数同步运行到 `await m()`，于是同步调用 m()。m() 先输出 0；执行到 `await 1`，安排一个微任务 A 负责后半段（赋值 n 并输出 1），然后 m 立刻返回一个 Promise。注意这个 Promise 此时是什么状态：m 还没执行完，它的后半段还在微队列里，所以 m 返回的 Promise 现在是 pending。外层函数在等待这个 pending 的 Promise，于是它的后半段（输出 2）此时还不能入队，只能挂起。外层函数返回自己的 Promise，调用处继续，输出 3。

同步代码执行完，执行栈清空，进入微队列。微任务 A 执行：给 n 赋值 1，输出 1，m 函数体全部执行完，于是 m 返回的 Promise 变成 fulfilled。这个 Promise 完成的一刻，外层函数的 await 解除等待，把输出 2 的代码放进微队列。微任务 A 结束后检查微队列，取出输出 2 的任务执行，输出 2。

结果就是 0、3、1、2。这个题的核心就一句话：async 函数返回的 Promise 在这条函数体彻底执行完、包括它内部的 await 后续代码都执行完之后，才会完成。外层 await 它，外层就得等它完成才能往下走，于是 2 只能排在 1 后面。很多人在心里把两处 await 合并成一次等待，就答成了 0、3、1、2 之外的错误顺序，比如把 2 排到 1 前面。

还可以进一步体会“JS 永远不会卡住”。外层函数执行到 `await m()` 时，m 返回 pending，外层并没有停在那里死等，它只是把输出 2 登记为 m 完成后的回调，自己立刻结束返回，全局代码才能继续输出 3。如果外层真的等下去，页面上的其他脚本、事件、渲染全部停摆，不可能是语言的设计。

## 七、题六：有无 await 的嵌套差别

第六题把嵌套链加长，对比 m3 里加不加 await 的差别，并且调用了两次，会产生两组互不干扰的执行：

```js
async function m1() {
  return 1;
}

async function m2() {
  const n = await m1();
  console.log(n);
}

async function m3() {
  const n = m2();
  console.log(n);
  return 3;
}

m3().then((n) => console.log(n));
console.log(4);
m3().then((n) => console.log(n));
```

先看首次调用 m3()。m3 里调用 m2()，m2 里调用 m1()。m1 返回 1，因为是 async 函数，返回的是已经 fulfilled、数据为 1 的 Promise。m2 执行 `await m1()`，这个 Promise 已完成，于是把后续代码（给 n 赋值并输出 n）放到微队列，记为微任务 A，同时 m2 返回一个 pending 的 Promise。回到 m3，注意 m3 里写的是 `const n = m2();`，没有 await，所以 n 就是 m2 返回的 pending Promise 对象。`console.log(n)` 打印的是 Promise，状态 pending。接着 `return 3`，m3 函数体没有等待就执行完了，它返回的 Promise 立即 fulfilled，数据是 3。挂上 `.then((n) => console.log(n))`，由于这个 Promise 已完成，回调进入微队列，记为微任务 B，它将来输出 3。

接着输出 4，再调用一次 m3()。第二次调用是一份全新的执行上下文，重新走一遍：m2() 再次调用 m1()，得到全新的 fulfilled Promise；m2 把输出 1 的后续代码放进微队列，记为微任务 C；m3 打印 pending 的 Promise；m3 返回 fulfilled 3，`.then` 回调进入微队列，记为微任务 D。同步代码全部结束。

微队列按顺序执行：A 输出 1，B 输出 3，C 输出 1，D 输出 3。所以完整输出是：

```text
Promise { <pending> }
4
1
3
1
3
```

注意两次调用打印出的 pending Promise 分别是不同的对象，它们最终都会完成，但打印时都是 pending。这个题的考点是：m3 里没有 await，所以它不会等 m2 完成就立即返回 3；m2 里的 await 依然把输出 1 推迟到了微队列，所以 1 会出现在 pending 和 4 之后。很多人看到 m3 里有调用 m2，就以为 m3 也会等待，实际上等待与否只取决于有没有写 await。

如果把 m3 改成 `const n = await m2(); console.log(n); return 3;`，结果会完全不同：m3 返回的 Promise 会变成 pending，挂在它上面的 then 也要等 m2 完成、m3 继续执行完才触发。这个对比建议自己动手改一下跑一跑，通过输出顺序的变化体会 await 的作用。

## 八、题七：then 收到非函数参数

第七题看起来简单，但涉及 then 方法的一个规范细节：传给 then 的参数不是函数时会怎样。

```js
Promise.resolve(1)
  .then(2)
  .then(3)
  .then((value) => console.log("数字参数", value));

Promise.resolve(1)
  .then(Promise.resolve(2))
  .then((value) => console.log("Promise 参数", value));

Promise.resolve(2).then(console.log);
```

规则是：then 方法接收两个参数，分别是成功回调和失败回调，如果传入的不是函数，就当作没有传，等价于传了 null，当前这一步相当于被删掉。于是 `Promise.resolve(1).then(2)` 返回的 Promise 与原来状态数据一致，仍是 fulfilled 1；接 .then(3) 同理；最后 .then((value) => ...) 收到 1，输出“数字参数 1”。

第二段里传的是 `Promise.resolve(2)` 这个 Promise 对象，它不是函数，也是无效参数，被忽略。所以链上最终的 value 还是 1，而不是内层 Promise 里的 2。要特别清醒：then 的参数必须是函数，传 Promise 对象并不表示链式等待它，只有 returns 一个 Promise 才会发生展开。第二段输出“Promise 参数 1”。

第三段里 `console.log` 本身是一个函数，它接收一个参数并输出，所以 `.then(console.log)` 是合法的回调，Promise 完成时把数据 2 传给 console.log，输出 2。确认 console.log 是函数的办法是给它写成箭头函数形式对照：`(value) => console.log(value)`，本质相同。

这个细节在实战中也有用。做条件转换时可以写 `.then(needTransform ? transform : null)`，传 null 时整步自动透传，后面接的逻辑依然能拿到原来的值，不用额外加 if 分支。当然可读性上要加注释，不然别人看不出这是故意跳过。

## 九、题八：赋值表达式与 await 自己

第八题是网上的经典题，代码不长但包含三个容易忽略的规则：

```js
let a;

const b = new Promise((resolve) => {
  console.log("promise1");
  setTimeout(() => resolve(), 1000);
})
  .then(() => console.log("promise2"))
  .then(() => console.log("promise3"))
  .then(() => console.log("promise4"));

a = (async () => {
  console.log(a);
  await b;
  console.log(a);
  console.log("after");
  await a;
  console.log("永远不会执行");
})();

console.log("end");
```

先理解两处语言细节。第一，变量的声明和赋值是两步，赋值表达式先计算右边，再把结果赋给左边。所以在右侧的异步函数体里读 a，此时赋值尚未发生，a 的值是 undefined。第二，链式调用返回的是最后一个 then 返回的 Promise，所以 b 是整条链最末端的 Promise，它要等前面每个 then 都执行完才会完成。

开始执行全局代码。声明 a，此时是 undefined。计算 b 的赋值表达式：new Promise 同步执行执行器，输出 promise1，挂一个一秒后的定时器；p1 处于 pending。随后连续调用三次 then，生成三个新的 pending Promise，因为 p1 还没完成，三个回调都不会执行，此时整条链最末端的 Promise b 也是 pending。

接着计算 a 的赋值表达式，调用异步立即执行函数。函数体同步执行到第一行 `console.log(a)`，因为右侧还没算完，a 还是 undefined，输出 undefined。执行 `await b`，b 是 pending，async 函数挂起，把 await 之后的所有代码登记为 b 完成后的回调，函数返回自己的 Promise，记为 p5，它是 pending；于是赋值表达式把 p5 赋给 a。最后全局输出 end。

同步代码执行完，执行栈清空。微队列为空，宏队列里是一秒后的定时器，等待。一秒后定时器回调执行 resolve()，p1 变成 fulfilled undefined。p1 完成触发 p2 的回调，进入微队列，依次执行：输出 promise2，p2 完成；p2 完成触发 p3 的回调，输出 promise3，p3 完成；p3 完成触发 b 的回调，输出 promise4，b 完成。b 完成后，async 函数中 `await b` 的后续代码进入微队列继续执行：输出 a 当前的值，a 已经是 p5，p5 是什么状态？它自己还没执行完，还在等 await a，所以是 pending 的 Promise，打印出来是 `Promise { <pending> }`。接着输出 after。然后执行 `await a`，也就是 p5 在等 p5 自己完成。

这就进入了自等待。p5 要完成，必须等它内部 await a 之后的代码执行完；但 await a 又要等 p5 完成才能继续，两者互为条件，谁也无法先满足。和没口罩不能出小区、不出小区又买不到口罩的循环一模一样。结果是 `console.log("永远不会执行")` 永远不执行，p5 永远 pending。但这不代表程序卡住，函数只是挂在那里不动，事件循环继续处理其他事情，页面照常响应。

所以完整输出顺序是：

```text
promise1
undefined
end
promise2
promise3
promise4
Promise { <pending> }
after
```

这道题最容易错的地方是把第二个 `console.log(a)` 当成打印 await b 的结果，或者以为 after 也会被卡住不输出。实际上 await b 只等到 b 完成，接下来同步输出 a 和 after，直到执行到 `await a` 才再一次挂起。把代码里每一句都对应到“同步执行”还是“微队列”，顺序就不会乱。

## 十、题九：综合事件循环排序

第九题是综合题，把定时器、async 函数、Promise、同步日志都放在一起：

```js
console.log("script start");

async function async1() {
  console.log("async1 start");
  await async2();
  console.log("async1 end");
}

async function async2() {
  console.log("async2");
}

setTimeout(() => console.log("setTimeout"), 0);

async1();

new Promise((resolve) => {
  console.log("promise1");
  resolve();
}).then(() => console.log("promise2"));

console.log("script end");
```

分析步骤和前面一样。先输出 script start。声明两个函数不执行。调用 setTimeout，安排一个 0 秒定时器，回调进入宏队列，记为宏任务 M1。调用 async1()，函数同步执行：输出 async1 start；调用 async2()，async2 同步输出 async2，函数体没有等待也没有返回值，返回一个 fulfilled undefined 的 Promise；回到 async1，`await async2()` 等待的是一个已完成的 Promise，所以 async1 后面的输出 async1 end 被放进微队列，记为微任务 W1，async1 本身返回，调用处继续。

接着执行 new Promise，执行器同步执行，输出 promise1，调用 resolve 让 Promise 变成 fulfilled，因此注册的 then 回调进入微队列，记为微任务 W2。然后输出 script end。同步代码全部执行完。

此时微队列里有 W1 和 W2，按入队顺序执行：先输出 async1 end，再输出 promise2。微队列清空后，从宏队列取出 M1 执行，输出 setTimeout。

最终顺序：

```text
script start
async1 start
async2
promise1
script end
async1 end
promise2
setTimeout
```

这道题之所以经典，是因为它几乎覆盖了全部规则：async 函数在第一个 await 之前是同步执行的，所以 async1 start 和 async2 都排在 script end 之前；await 一个已经完成的 Promise 不会同步继续，后续代码照样要进微队列，所以 async1 end 在 script end 之后；Promise 执行器同步执行，所以 promise1 也在 script end 之前；then 回调进微队列，排在宏任务 setTimeout 之前。把这几个规则对应到每一行，顺序自然推出来。

## 十一、解题步骤与草稿纸方法

九道题做完，可以把方法归纳成固定流程，拿到新题照做即可。

第一步，扫一遍找异步源。划出所有 setTimeout、setInterval、Promise.then、async 函数调用、await。同步代码直接按顺序抄到草稿纸左边，作为输出序列的开头。

第二步，标记 async 函数调用处。async 函数从调用开始同步执行，直到遇到第一个 await，把 await 之前的同步输出按位置写下，把 await 之后的全部代码括起来，标注“等右边完成后进微队列”。如果 await 的右边是一个已经完成的 Promise，那这部分立刻排队；如果右边还是 pending，先把等待关系记在边上。

第三步，处理链式 then。每个 then 返回一个新 Promise，前一个 pending 时后面的回调都不执行；前一个完成时，看后面挂的是成功回调还是失败回调，有对应回调就把回调放进微队列，没有就状态直接传递。不要漏掉 catch 的特殊性，catch 只处理失败，没有失败时后续状态同样传递。

第四步，列队执行。同步代码走完，清点微队列，按先进先出执行，执行过程中新产生的微任务追加到队尾，微任务全部执行完再取一个宏任务，宏任务执行完后再检查微队列。宏任务之间按入队顺序和延时先后排列。

第五步，检查死结。如果出现 await 自己、await 一个永远不会 resolve 的 Promise、两个 Promise 互相等待，就能判定后续代码永远不执行，但程序不会卡死，输出停在能执行的部分。

可以拿一道小题练习这个流程：

```js
console.log("A");

Promise.resolve()
  .then(() => {
    console.log("B");
    return Promise.resolve("C").then((value) => console.log(value));
  })
  .then(() => console.log("D"));

setTimeout(() => console.log("E"), 0);

console.log("F");
// 输出：A F B C D E
```

按流程走：同步输出 A、F。Promise.resolve 已完成，第一个 then 的回调进微队列；setTimeout 的回调进宏队列。微队列执行输出 B，返回的 Promise 里又注册了一个 then，它要等内部 resolve("C") 完成后执行，于是追加微任务；外层 then 之后的 .then 也要等前一个 then 返回的 Promise 完成。微队列继续输出 C，内部 Promise 完成，前一个 then 完成，触发最后 .then 输出 D。微队列清空，执行宏任务输出 E。结果是 A、F、B、C、D、E。注意 B 里返回的 Promise 会被外层链等待，这正是 then 返回 Promise 会展开的规则，和第八题那种 Promise 作为参数被忽略完全是两回事。

## 常见坑

- 以为 then 的回调会同步执行，把 then 里的输出排在后面的同步代码之前。
- 以为 resolve 调用后函数立刻返回，漏掉 resolve 后面的同步输出。
- Promise 还处于 pending 时就把 then 回调当成已经入微队列，忘记它要等状态改变才入队。
- 以为 resolve 之后只要执行栈里还有同步代码，回调就会插队执行，微任务不能打断当前执行栈。
- 把 catch 当作会打断链式传递的断点，忽略处理成功后返回的 Promise 状态由返回值决定。
- 认为 async 函数整段都是异步执行，忘记 await 之前的代码是同步的。
- 忽略了 async 函数返回的 Promise 要等函数体彻底执行完才完成，导致嵌套 await 的顺序排错。
- 传 Promise 对象给 then 以为能接到它的数据，实际非函数参数被忽略。
- 以为 await 一个 pending Promise 会把整个程序卡住，忽略了后续代码只是登记回调。
- 看到 then 链很长就只盯最后一个 then，忘记前面的 then 依次触发，每个都有微任务。
- 把 Promise.all 的失败行为与 allSettled 混淆，题目里出现时容易算错回调时机。
- 在草稿纸上漏记宏队列，把所有异步都当成微任务，或者反过来把 setTimeout 排到 then 前面。

## 面试官会问什么

**问：做这类事件循环题有什么固定的分析方法？**

答：先找所有异步源并标出来，区分同步代码和会入队的回调。同步代码按顺序直接写在输出序列最前面。然后按“执行栈清空后才处理微队列、微队列清空后才取一个宏任务”的规则，逐层把回调放进队列。遇到 async 和 await，先把 await 之后的代码整体看成 then 回调，再判断右边的 Promise 是否已经完成。遇到链式调用，注意每个 then 都产生新的 Promise，前一个没完成后面的回调不会入队。最后在草稿纸上按队列顺序抄出输出，不要凭记忆在脑中模拟。

**问：Promise 的状态什么时候确定？确定了以后还能变吗？**

答：resolve 或 reject 被第一次调用时状态就确定下来，从 pending 变成 fulfilled 或 rejected。确定之后无论再调用多少次 resolve 或 reject，状态和数据都不会改变，后面的调用被直接忽略。注意状态确定不代表函数立刻结束，resolve 后面的同步代码还会继续执行，只是再次改变状态的尝试无效。理解这一点，才能解释为什么执行器里先 resolve(1) 再 resolve(2) 最终数据还是 1，而 resolve 之后的 console.log 仍然会输出。

**问：async 函数里的 await 和 Promise.then 是什么关系？**

答：await 是语法糖。await 后面的表达式会被包装成 Promise，函数在这个点暂停并返回一个 pending 的 Promise 给调用方，await 之后的代码等价于写进了这个 Promise 的 then 回调里，等它完成后作为微任务执行。所以 await 一个已完成的 Promise，后续代码也不会同步执行，而是进微队列。async 函数返回的 Promise 要等函数体全部执行完（包括内部 await 的后续代码）才完成，调用方 await 它时也要等到那一刻。

**问：为什么 await 自己永远不会继续执行，但程序没有卡死？**

答：await 本质上是在等待的对象上注册一个完成回调，如果等待的是一个还没有完成的 Promise，函数就带着挂起的状态返回，后续代码留在回调里永不触发。await 自己意味着这个 Promise 要完成必须等回调执行，回调执行又必须等 Promise 完成，条件互为前提，所以永远不满足，后续代码永远不执行。但对整个运行时来说，没有同步循环，没有阻塞线程，这个函数只是挂在那里，事件循环继续处理其他宏任务和微任务，页面照常响应，所以不会卡死。

**问：then 传入非函数为什么不报错？内部是怎么处理的？**

答：规范把 then 的参数当作可选回调，如果传入的值不是函数，等同于没有传，成功和失败处理都按缺失处理。按链式规则，前一个 Promise 完成时如果没有对应的处理回调，后一个 Promise 的状态和数据直接与前一个保持一致，所以非函数参数表现为透传。这解释了为什么 `.then(2)` 之后链上拿到的还是原来的值，也解释了 `.then(Promise.resolve(2))` 为什么不是等待那个 Promise。而 console.log 本身是函数，传进去就会被当作成功回调调用。

**问：为什么说判断异步顺序要先看执行栈，而不是先看谁先调用？**

答：调用只是把回调注册到队列或给计时线程，真正执行要等执行栈清空。一个已经 resolve 的 Promise，then 回调也要等到当前同步代码执行完才执行；一个 0 秒的 setTimeout 回调，哪怕注册得很早，也要等所有微任务清空才执行。所以顺序由“同步代码、微队列、宏队列”三层决定，而不是按代码书写位置或调用先后。把执行栈画清楚，才能看出哪些输出属于同步阶段，哪些已经在队列里等待。

## 总结

九道题其实围绕四条规则。第一，Promise 执行器同步执行，resolve 只改变状态不打断代码，状态确定后不可逆。第二，then、catch、await 之后的代码都进入微队列，但回调要等 Promise 完成才会入队，微队列永远在执行栈清空后执行，且优先于宏队列。第三，链式调用的后续状态由前一个的状态和是否有对应处理回调决定，没有处理就透传，有处理就看回调的返回值或抛错。第四，async 函数在第一个 await 前同步执行，返回的 Promise 在函数体彻底执行完才完成，await 自己或等待永不完成的 Promise 只会让后续代码永不执行，不会卡住程序。

题目的外壳可以千变万化，把每一行翻译成“同步执行”或者“进微队列”，再按队列顺序排一遍，答案就出来了。下一篇进入手写 Promise 系列，把今天一直在用的 resolve、then、微队列调度自己实现一遍，理解会更牢固。

---

⬅️ 上一篇：[async和await](/2026/12/05/duiyi/1711-interview-m04-004/) ｜ 下一篇：[手写Promise-介绍](/2026/12/05/duiyi/1713-interview-m04-006/) ➡️ ｜ 返回模块 ｜ 所属合集