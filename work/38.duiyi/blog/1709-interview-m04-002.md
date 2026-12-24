---
disableNunjucks: true
title: "Promise 链式调用：三条状态规则与面试题逐行解析"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# Promise 链式调用：三条状态规则与面试题逐行解析

> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 30 分钟

Promise 的链式调用是面试里考得最深的一块，难点不在 API 名字，而在每次调用 `then` 之后新任务的状态到底由谁决定。这篇先补齐 `catch` 的等价写法，再讲清楚 `then` 返回新 Promise 的本质，把三条状态传递规则逐条配上可运行代码，最后用五道高频面试题走一遍完整推演过程。

## 你将学到

- `then(null, onRejected)` 与 `catch(onRejected)` 为什么完全等价
- `then` 返回的新 Promise 如何构成一条任务链
- 新任务状态的三种决定规则：状态透传、尚未执行、看处理过程
- 处理函数无返回值、返回值、抛异常、返回 Promise 时的结果差异
- 微任务队列如何影响同步打印时的 pending 状态
- 链式写法与错误恢复链的逐段推演方法
- 如何用链式调用替代回调地狱，并区分开发写法与面试分析

## 一、先补齐 catch：只关心失败时的简写

平时给 Promise 注册后续处理，用的是 `then(onFulfilled, onRejected)`，它接收两个参数：第一个参数处理成功，第二个参数处理失败。有时候业务只关心失败，成功时什么都不用做，这时第一个参数传 `null` 就行：

```js
new Promise((resolve, reject) => {
  reject(new Error("任务失败"));
})
  .then(null, (err) => {
    console.log("失败了", err.message);
  });
```

这种写法等价于单独调用 `catch`：

```js
new Promise((resolve, reject) => {
  reject(new Error("任务失败"));
}).catch((err) => {
  console.log("失败了", err.message);
});
```

`catch(onRejected)` 的内部实现就是 `return this.then(null, onRejected)`，所以两者的行为和返回值完全一致。区别只在可读性：连续注册多个后续处理时，`catch` 一眼就能看出这是错误分支，而 `then(null, fn)` 容易看漏第一个参数是 `null`。

如果失败了却没有任何处理函数接手，浏览器控制台会出现 `Unhandled promise rejection` 警告。例如创建一个直接失败的 Promise，既不写第二个参数也不写 `catch`，就会触发未处理拒绝的提示。一旦后续链上有任意一个 `catch` 或 `onRejected` 处理了这个失败，警告就不会出现。这一点和后面的状态传递直接相关：没人处理的失败不会凭空消失，它会沿着链一直传下去。

```js
new Promise((resolve, reject) => {
  reject(new Error("无人处理的失败"));
});

new Promise((resolve, reject) => {
  reject(new Error("被处理的失败"));
}).catch((err) => {
  console.log("已经处理", err.message);
});
```

第一段代码会在控制台打印未处理警告，第二段不会。面试题里经常故意写一个没有 `catch` 的 rejected 链，问“最后状态是什么”，本质上考的就是状态沿链透传的规则。

## 二、then 返回新 Promise：后续处理本身也是任务

现实中的任务常常是串行的：先学习，学习结束后考试，考试结束后出成绩，成绩出来后填志愿。前一个任务没完成，后一个任务开始不了。把这种过程翻译成 Promise，每个“然后”的动作都应该是一个新的任务。

`then` 方法的返回值正是这样一个新任务：

```js
const pro1 = new Promise((resolve) => {
  console.log("学习");
  resolve("学习完成");
});

const pro2 = pro1.then((data) => {
  console.log("考试", data);
  return "考试完成";
});

console.log("pro2 是 Promise 吗", pro2 instanceof Promise);
```

同步代码运行时，先输出“学习”，然后调用 `pro1.then(...)` 生成 `pro2`，紧接着打印“pro2 是 Promise 吗 true”。而“考试”这行输出要到同步代码结束后才会出现。`then` 返回的 `pro2` 是一个全新的 Promise，它代表“考试”这个新任务。

新任务没有自己的执行器，也没有地方调用 `resolve` 或 `reject`，那它的状态怎么确定？这就是链式调用的核心问题。规则可以归成三条：

1. 前一个任务的状态没有对应的后续处理时，新任务的状态和数据跟前一个任务保持一致。
2. 有对应的后续处理，但该处理还没有执行，新任务保持 pending。
3. 前一个任务已有结果，并且有对应的后续处理，此时看处理函数的执行过程。

这三条适用于任何长度的链，后面每一节分别展开，并且配上能直接运行的验证代码。

## 三、规则一：没有对应处理时，状态与数据原样透传

先看失败透传的情况。前一个任务失败，但 `then` 只传了成功回调，没有传失败回调：

```js
const failTask = new Promise((resolve, reject) => {
  reject(new Error("家庭原因取消考试"));
});

const nextTask = failTask.then((data) => {
  console.log("不会执行", data);
});

setTimeout(() => {
  console.log("nextTask 状态", nextTask);
}, 100);
```

`failTask` 是 rejected，`nextTask` 没有注册对应的失败处理，于是 `nextTask` 也变成 rejected，失败原因和 `failTask` 完全一样。控制台打印的 Promise 对象里会看到 `rejected` 和同一个错误对象。

再看成功透传。前一个任务成功，但 `then` 只传了失败回调：

```js
const okTask = Promise.resolve(1);

const passedTask = okTask.then(null, (err) => {
  console.log("成功时这里不执行", err);
});

setTimeout(() => {
  console.log("passedTask 状态", passedTask);
}, 100);
```

`okTask` 已经 fulfilled，数据是 1；`passedTask` 只处理失败，不处理成功，于是 `passedTask` 也是 fulfilled，数据同样是 1。用一个包装函数把状态转换成易读的字符串，可以更直观地确认：

```js
function snapshot(promise) {
  return Promise.race([
    promise.then(
      (value) => ({ state: "fulfilled", value }),
      (reason) => ({ state: "rejected", reason })
    ),
    new Promise((resolve) => {
      setTimeout(() => resolve({ state: "pending" }), 50);
    })
  ]);
}

const source = Promise.reject(new Error("原因 123"));
const target = source.then((data) => data + 1);

snapshot(target).then((info) => {
  console.log(info.state, info.reason && info.reason.message);
});
```

这里 `snapshot` 用 `Promise.race` 抢在 50 毫秒前拿到状态，如果目标 Promise 已经 settled 就得到 fulfilled 或 rejected 的结果；如果还没结果就返回 pending。输出会是 `rejected 原因 123`。这个工具函数后面几个小节还会反复用到。

规则一的本质可以理解为：没有处理函数时，Promise 链相当于直接跳过这一步，把上一个任务的结果原封不动地交给下一个任务。这也是为什么在一长串 `then` 中间不写 `catch`，错误会一路传到最后的 `catch` 里。

## 四、规则二：有处理但还没执行，新任务保持 pending

前一个任务还没结束，处于 pending 状态，即使已经为它注册了后续处理，新任务也只能是 pending。因为后续处理的参数来自上一个任务的结果，结果还没出来，函数根本不可能执行。

```js
const slowTask = new Promise((resolve) => {
  setTimeout(() => {
    resolve("两秒后的结果");
  }, 2000);
});

const followingTask = slowTask.then((data) => {
  console.log("收到结果", data);
  return data + "，已处理";
});

setTimeout(() => {
  console.log("100 毫秒时 followingTask", followingTask);
}, 100);
```

此时打印 `followingTask` 会看到 `pending`。需要强调的是，这跟前一个任务是什么状态无关：前一个任务 pending，新任务就一定 pending；前一个任务 fulfilled 或 rejected 时，才可能进入规则一或规则三。

用 `snapshot` 验证：

```js
function checkPending() {
  const pendingSource = new Promise((resolve) => {
    setTimeout(() => resolve("完成"), 300);
  });

  const pendingTarget = pendingSource.then((value) => value + "！");

  return Promise.race([
    pendingTarget.then((value) => ({ state: "fulfilled", value })),
    new Promise((resolve) => {
      setTimeout(() => resolve({ state: "pending" }), 50);
    })
  ]);
}

checkPending().then((result) => {
  console.log(result.state);
});
```

50 毫秒时 `pendingSource` 还没完成，`pendingTarget` 自然是 pending，输出 `pending`。如果把源任务的延迟改成 0，`pendingTarget` 就会在 50 毫秒内完成，输出变成 `fulfilled`。

## 五、规则三：前任务已决且处理函数存在，看执行过程

这是最复杂也最常考的一条。前一个任务已经有结果，并且链上注册了对应的处理函数，此时新任务的状态完全由处理函数的执行过程决定：

- 执行没有抛错，新任务 fulfilled，数据是函数的返回值；没有写 `return` 时返回值是 `undefined`。
- 执行过程中抛出错误，新任务 rejected，失败原因是抛出的值；代码本身运行时报错也属于抛错。
- 处理函数返回一个新的 Promise，新任务的状态和数据跟随这个返回的 Promise。

先看正常返回与抛错：

```js
const base = Promise.resolve(100);

const returnTask = base.then((value) => {
  console.log("收到", value);
  return value + 1;
});

const throwTask = base.then((value) => {
  throw new Error("处理过程出错：" + value);
});

setTimeout(() => {
  console.log("returnTask", returnTask);
  console.log("throwTask", throwTask);
}, 100);
```

`returnTask` 返回 101，因此 fulfilled 且数据为 101；`throwTask` 抛出错误对象，因此 rejected 且原因是该错误对象。注意 `throwTask` 不会变成 rejected 的原 `base` 状态，它的结果只取决于回调里有没有抛错。

处理失败的函数也遵循同样逻辑。前一个任务 rejected，`catch` 里的函数正常返回，新任务会变成 fulfilled，这叫错误恢复：

```js
const recovered = Promise.reject(new Error("原始失败")).catch((err) => {
  console.log("处理失败", err.message);
  return "恢复正常";
});

setTimeout(() => {
  console.log("recovered", recovered);
}, 100);
```

如果 `catch` 里又抛出新错误，新任务才会失败：

```js
const stillFailed = Promise.reject(new Error("原始失败")).catch((err) => {
  throw new Error("二次失败：" + err.message);
});

setTimeout(() => {
  console.log("stillFailed", stillFailed);
}, 100);
```

最后是返回新 Promise 的情况。处理函数里 `return` 一个 Promise 时，新任务不会直接把那个 Promise 对象当作普通数据，而是会等待它 settled，并继承它的状态和数据：

```js
const innerPending = new Promise((resolve) => {
  setTimeout(() => resolve("内层完成"), 200);
});

const outer = Promise.resolve("外层开始").then((value) => {
  console.log(value);
  return innerPending;
});

setTimeout(() => {
  console.log("100 毫秒时 outer", outer);
}, 100);

setTimeout(() => {
  console.log("300 毫秒时 outer", outer);
}, 300);
```

100 毫秒时内层还没 resolve，`outer` 是 pending；200 毫秒时内层完成，`outer` 也跟着 fulfilled，数据为“内层完成”。如果内层一直不调用 resolve 也不调用 reject，外层就会永远 pending。返回一个拒绝的 Promise，外层也会变成 rejected，原因相同。

```js
const outerRejected = Promise.resolve(1).then(() => {
  return Promise.reject(new Error("内层拒绝"));
});

snapshot(outerRejected).then((info) => {
  console.log(info.state, info.reason && info.reason.message);
});
```

输出 `rejected 内层拒绝`。用一句话概括规则三：有对应处理函数时，新任务不继承旧结果，而是看处理函数交回什么，交回普通值就成功，抛错就失败，交回 Promise 就跟着那个 Promise 走。

## 六、返回值细节：没有 return、普通值与 throw 的区别

面试题里经常把“返回值”写得不起眼，一不小心就判断错。处理函数的返回值有三种常见形态，结果完全不同：

```js
const start = Promise.resolve("起点");

const noReturn = start.then((value) => {
  console.log("只打印不返回", value);
});

const returnValue = start.then((value) => {
  return value + "，返回新值";
});

const throwError = start.then(() => {
  throw "抛出的字符串";
});

setTimeout(() => {
  console.log("noReturn", noReturn);
  console.log("returnValue", returnValue);
  console.log("throwError", throwError);
}, 100);
```

`noReturn` 的回调没有写 `return`，函数默认返回 `undefined`，所以 `noReturn` 是 fulfilled，数据为 `undefined`。`returnValue` 返回字符串，状态 fulfilled，数据是该字符串。`throwError` 抛出的是字符串而不是 Error 对象，Promise 不会强制包装，失败原因就是字符串 `"抛出的字符串"`。这说明 `reject` 和 `throw` 的值可以是任何类型，不一定非要 Error 实例。

需要区分“返回错误对象”和“抛出错误对象”。`return new Error("xxx")` 只是返回一个普通对象，整个处理过程没有异常，新任务依然是 fulfilled，数据是这个 Error 对象：

```js
const returnedError = Promise.resolve(1).then(() => {
  return new Error("被返回的错误");
});

returnedError.then((value) => {
  console.log("成功拿到", value instanceof Error, value.message);
});
```

输出 `成功拿到 true 被返回的错误`。很多变形题把 `throw err` 改成 `return err`，状态就从 rejected 变成 fulfilled，后续 `catch` 不会执行，而 `then` 的成功回调会执行并拿到这个错误对象。

## 七、返回新 Promise 的状态跟随与嵌套链

规则三的第三种情况值得再拆细一点。处理函数返回 Promise 时，外层 Promise 会“接管”这个内层 Promise 的最终状态，这个过程称为解析或 adopt。内层成功，外层就成功，数据是内层的成功值；内层失败，外层就失败，原因相同；内层 pending，外层就一直等。

```js
function delayValue(value, time) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(value), time);
  });
}

const chainResult = Promise.resolve(0)
  .then(() => delayValue(1, 50))
  .then((value) => {
    console.log("第一步拿到", value);
    return delayValue(value + 1, 100);
  })
  .then((value) => {
    console.log("第二步拿到", value);
    return value + 1;
  });

chainResult.then((value) => {
  console.log("最终结果", value);
});
```

执行顺序是：微任务里执行第一个 `then` 的回调，返回一个 50 毫秒后成功的 Promise；外层等待 50 毫秒后拿到 1；接着执行第二个 `then` 回调，打印“第一步拿到 1”，再返回一个 100 毫秒后成功的 Promise；100 毫秒后拿到 2，执行第三个回调，打印“第二步拿到 2”，返回 3；最后打印“最终结果 3”。

如果一个 Promise 在回调里返回了它自身，会形成循环等待，导致永远 pending。代码里要避免这种写法：

```js
let selfPromise;
selfPromise = Promise.resolve(1).then(() => selfPromise);

setTimeout(() => {
  console.log("自引用", selfPromise);
}, 100);
```

这里 `selfPromise` 返回自己，外层要等自己完成才能完成，逻辑上无解，控制台显示 pending，并且多数运行时会给出循环引用警告。面试里提到“返回 Promise”时，可以顺带补一句循环引用会永久挂起，显示理解深度。

## 八、微任务队列：为什么同步打印时还是 pending

前面的题目经常在最后用 `setTimeout` 打印 Promise 状态，原因是 `then` 和 `catch` 注册的回调不会同步执行，而是进入微任务队列，等当前同步代码跑完后才开始执行：

```js
console.log("脚本开始");

const microTask = Promise.resolve("完成").then((value) => {
  console.log("then 回调执行", value);
});

console.log("同步代码打印 microTask", microTask);

setTimeout(() => {
  console.log("定时器打印 microTask", microTask);
}, 0);

console.log("脚本结束");
```

输出顺序是：脚本开始、同步代码打印 microTask（Pending）、脚本结束、then 回调执行 完成、定时器打印 microTask（fulfilled 完成）。同步代码执行时，`then` 回调还排在微任务队列里没轮到，所以那时打印 `microTask` 只能是 pending。

这个机制解释了第二个任务为什么初始一定是 pending：`Promise.resolve("完成")` 本身已经 fulfilled，但新任务的完成要等微任务执行完处理函数，同步时刻它还没机会完成。同理，即便源任务在创建时就 `resolve`，后续 `then` 的状态也要等到微任务阶段才确定。

把执行拆成“同步阶段”和“微任务阶段”来标注，能给面试题答题提供稳定框架：

```js
const log = [];
const immediate = new Promise((resolve) => {
  log.push("执行器同步运行");
  resolve("ok");
});

const afterThen = immediate.then((value) => {
  log.push("微任务处理 " + value);
  return value + "!";
});

log.push("同步阶段读取 afterThen 状态尚未完成");

setTimeout(() => {
  log.push("宏任务查看结果");
  console.log(log);
}, 0);

afterThen.then((value) => {
  log.push("新任务结果 " + value);
});
```

数组顺序是：执行器同步运行、同步阶段读取 afterThen 状态尚未完成、微任务处理 ok、新任务结果 ok!、宏任务查看结果。记住“先同步、再微任务、最后宏任务”的排序，题目里同时出现 `Promise.then`、`setTimeout`、`console.log` 时就不会乱。

## 九、面试题一：三连 pending 与延时查看状态

题目代码如下：

```js
const pro1 = new Promise((resolve) => {
  setTimeout(() => resolve(1), 1000);
});

const pro2 = pro1.then((data) => {
  console.log(data);
  return data + 1;
});

const pro3 = pro2.then((data) => {
  console.log(data);
});

setTimeout(() => {
  console.log(pro1, pro2, pro3);
}, 2000);
```

先看立即打印的部分，题目里没有立即打印，但理解时必须先确定同步阶段三个任务的状态。`pro1` 的执行器里设置了 1000 毫秒定时器，同步阶段既没 resolve 也没 reject，所以 `pro1` 是 pending。`pro2` 是 `pro1.then(...)` 返回的新任务，按规则二，前任务 pending，后任务也 pending。`pro3` 又是 `pro2.then(...)` 的返回，同样 pending。因此如果在同步阶段打印，结果一定是三个 pending。

一秒后定时器触发，`pro1` 变成 fulfilled，数据为 1。这时 `pro2` 注册的成功处理函数进入微任务执行：它收到 1，打印 1，返回 `data + 1` 即 2，于是 `pro2` 变成 fulfilled，数据为 2。接着 `pro3` 的处理函数执行，收到 2，打印 2，函数没有写 `return`，返回 `undefined`，所以 `pro3` 变成 fulfilled，数据为 `undefined`。

两秒后 `setTimeout` 打印三个 Promise，此时输出顺序是：先来自两秒定时器前的两次 console，即 1、2，然后打印三个对象，状态依次为 fulfilled 值 1、fulfilled 值 2、fulfilled 值 undefined。

如果把 `pro2` 改成只写 `catch` 不写成功回调：

```js
const p1 = new Promise((resolve) => {
  setTimeout(() => resolve(1), 300);
});

const p2 = p1.catch(() => {
  console.log("不会执行");
});

setTimeout(() => {
  console.log("p2", p2);
}, 600);
```

`p1` 成功后，`p2` 没有成功处理函数，按规则一，`p2` 与 `p1` 状态一致，fulfilled 数据为 1。所以 `catch` 返回的新任务并不总是失败，它前面成功而自己没处理成功时，结果仍然是成功。

## 十、面试题二：链式写法逐段推演

第二类题目把多个 `then`、`catch` 直接串成一条表达式：

```js
function analyzeChain() {
  const p1 = Promise.resolve(1);
  const p2 = p1.then((data) => {
    console.log(data);
    return 2;
  });
  const p3 = p2.catch((err) => {
    console.log(err);
    return 3;
  });
  const p4 = p3.then((data) => {
    console.log(data);
  });
  return p4;
}

const chainResult = analyzeChain();
setTimeout(() => {
  console.log("最终", chainResult);
}, 200);
```

逐段分析。`p1` 一开始就是 fulfilled，数据 1。`p2` 注册了成功回调，回调收到 1，打印 1，返回 2，所以 `p2` fulfilled 数据 2。`p3` 是针对 `p2` 的 `catch`，`p2` 是成功状态，失败处理函数不会执行，规则一决定 `p3` 与 `p2` 状态一致，fulfilled 数据 2。`p4` 注册了成功回调，收到 2，打印 2，没有返回值，所以 `p4` fulfilled 数据 `undefined`。最终输出顺序是 1、2，最后 `chainResult` 打印状态为 fulfilled，值为 undefined。

题目的变形是 `catch` 换成 `then`，或者在 `catch` 里再次抛出错误，推演步骤不变，仍然从第一个任务开始，逐个写出“输入状态和数据、处理函数是否存在、回调执行结果、输出状态和数据”。

```js
const chainA = Promise.resolve(1)
  .then((data) => {
    console.log("第一段", data);
    return 2;
  })
  .catch((err) => {
    console.log("错误段", err);
    return 3;
  })
  .then((data) => {
    console.log("第二段", data);
  });
```

输出只有两行：第一段 1、第二段 2，错误段永远不执行，因为前面没有失败。很多初学者看到链上有 `catch` 就以为一定会执行，实际上 `catch` 只是给前面的失败兜底，前面全成功时它被跳过，状态原样传给后续。

## 十一、面试题三：catch 里重新抛出错误的传递

错误传递链是高频题：

```js
function errorFlow() {
  const task1 = new Promise(() => {
    throw new Error("执行器报错");
  });

  const task2 = task1.then(() => {
    console.log("task2 成功回调不执行");
  });

  const task3 = task2.catch((err) => {
    console.log("task3 捕获", err.message);
    throw err;
  });

  const task4 = task3.then(() => {
    console.log("task4 不执行");
  });

  return task4;
}

const flowResult = errorFlow();
setTimeout(() => {
  console.log("flowResult", flowResult);
}, 200);
```

第一段 `task1` 的执行器里直接 `throw new Error("执行器报错")`。执行器内部的同步异常会被 Promise 捕获并转成 reject，所以 `task1` 是 rejected，原因是这个错误对象，而不是代码直接崩掉。

`task2` 只注册了成功回调，没有失败回调，按规则一，`task2` 也是 rejected，原因不变。`task3` 的 `catch` 接手了这个失败，打印 `task3 捕获 执行器报错`，然后 `throw err` 把错误重新抛出，因此 `task3` 变成 rejected，原因还是同一个错误对象。`task4` 只注册了成功回调，`task2` 一路传下来的失败让它继续 rejected。整个过程中 `task2 成功回调不执行` 和 `task4 不执行` 都不会打印，控制台只出现 `task3 捕获 执行器报错`。

再把它改成 `catch` 里不抛错：

```js
const recoveredFlow = new Promise(() => {
  throw new Error("执行器报错");
})
  .then(() => {
    console.log("跳过");
  })
  .catch((err) => {
    console.log("捕获并恢复", err.message);
    return "兜底值";
  })
  .then((value) => {
    console.log("恢复后继续", value);
  });

setTimeout(() => {
  console.log("recoveredFlow", recoveredFlow);
}, 200);
```

这次 `catch` 返回 `"兜底值"`，`catch` 返回的新任务 fulfilled，后面的 `then` 成功回调收到 `"兜底值"` 并打印，链条从失败状态恢复成成功状态。最终 `recoveredFlow` 是 fulfilled，数据为 `undefined`。

## 十二、变形题：返回错误对象与抛出错误对象

回到规则三的返回值细节，出题人喜欢把 `throw error` 改成 `return error` 来考察是否区分“异常”和“普通值”：

```js
const originalError = new Error("原始错误");

const variantA = Promise.reject(originalError).catch((err) => {
  console.log("rejected 进入失败处理", err.message);
  return err;
});

const variantB = Promise.reject(originalError).catch((err) => {
  console.log("rejected 进入失败处理", err.message);
  throw err;
});

setTimeout(() => {
  console.log("variantA", variantA);
  console.log("variantB", variantB);
}, 200);
```

`variantA` 的 `catch` 返回错误对象，属于正常返回，所以 `variantA` fulfilled，数据是这个错误对象。`variantB` 的 `catch` 抛出错误对象，属于异常，所以 `variantB` rejected，原因也是这个错误对象。两者看起来都拿着同一个 Error，状态却一个成功一个失败。

这会影响后续的 `then` 走哪个分支。若后面接一个 `then(onFulfilled, onRejected)`，`variantA` 会进第一个回调，参数是一个 Error 实例；`variantB` 会进第二个回调，参数同样是 Error 实例。判断状态时不能看“有没有 Error”，只能看是 return 还是 throw。

一个常见的错误写法是在成功回调里 `return new Error(...)` 却期待后面的 `catch` 捕获它：

```js
const wrongExpectation = Promise.resolve("正常结果")
  .then((value) => {
    return new Error("这里没有抛错");
  })
  .catch((err) => {
    console.log("不会进入这里", err);
  })
  .then((value) => {
    console.log("实际拿到", value instanceof Error, value.message);
  });

setTimeout(() => {
  console.log("wrongExpectation", wrongExpectation);
}, 200);
```

输出只有“实际拿到 true 这里没有抛错”，`catch` 不会执行。要让链条进入失败分支，必须写成 `throw new Error(...)` 或 `Promise.reject(...)`。这个区分在写业务代码时同样重要，接口返回 `{ code, msg }` 并不会自动进 `catch`，需要在业务里判断 code 再决定是否 reject。

## 十三、练习题：catch 返回 2 的延时输出

最后一道练习题把定时器和链式规则结合起来：

```js
const delayed1 = new Promise((resolve, reject) => {
  setTimeout(() => {
    reject();
  }, 1000);
});

const delayed2 = delayed1.catch(() => {
  return 2;
});

console.log("promise1", delayed1);
console.log("promise2", delayed2);

setTimeout(() => {
  console.log("promise1", delayed1);
  console.log("promise2", delayed2);
}, 2000);
```

先分析同步阶段。`delayed1` 的执行器设置了 1 秒后 `reject()`，没有传失败原因，所以一开始 `delayed1` 是 pending。`delayed2` 由 `delayed1.catch(...)` 返回，按规则二，前任务 pending 时后任务一定 pending。因此开头两次打印都是 pending 状态的两个 Promise。

一秒后定时器触发，`delayed1` 变成 rejected，失败原因 `undefined`。这个失败通知到 `delayed2` 的 `catch` 回调，回调不接收参数，直接 `return 2`，正常返回，所以 `delayed2` 变成 fulfilled，数据为 2。

两秒时再打印，`delayed1` 显示 rejected、原因 undefined，`delayed2` 显示 fulfilled、数据为 2。控制台先输出两个 pending，再输出 rejected 和 fulfilled 2。

把题目稍微改一下，让 `catch` 不发 `return`，只调用 `console.log`：

```js
const delayed3 = new Promise((resolve, reject) => {
  setTimeout(() => reject("超时"), 500);
});

const delayed4 = delayed3.catch((reason) => {
  console.log("处理原因", reason);
});

setTimeout(() => {
  console.log("delayed4", delayed4);
}, 1000);
```

`delayed4` 最终是 fulfilled，数据为 undefined，因为 `catch` 回调没有返回值。这说明“处理了错误”不等于“继续失败”，只要处理函数自己没抛错，新任务就恢复成功。面试时回答这类题，把时间线按 0 毫秒、定时器触发时刻、最终查看时刻三段写出来，基本不会漏。

## 十四、用链式调用替代回调地狱

再看链式调用的实际用途。假设有一个 `sendMessage` 函数，返回一个 Promise，模拟向某人发送消息并等待回复，回复需要一秒：

```js
function sendMessage(name) {
  return new Promise((resolve, reject) => {
    console.log("向" + name + "发送消息");
    setTimeout(() => {
      if (Math.random() < 0.3) {
        resolve(name + " 同意了");
      } else {
        reject(name + " 拒绝了");
      }
    }, 1000);
  });
}
```

如果按回调写法，要连续尝试四个人，失败就换下一个，全部失败输出最后结果，只能一层层嵌套回调，形成回调地狱。用 Promise 链式写：

```js
function tryAllPeople() {
  return sendMessage("李建国")
    .catch((reply) => {
      console.log(reply);
      return sendMessage("王富贵");
    })
    .catch((reply) => {
      console.log(reply);
      return sendMessage("周聚财");
    })
    .catch((reply) => {
      console.log(reply);
      return sendMessage("刘仁勇");
    })
    .then(
      (reply) => {
        console.log(reply);
        console.log("有人同意了");
      },
      (reply) => {
        console.log(reply);
        console.log("全部失败");
      }
    );
}
```

这段代码的读法要顺着链看。`sendMessage("李建国")` 若成功，后面的 `catch` 全部跳过，直接走到最后的 `then` 成功回调，打印同意的回复。若李建国失败，进入第一个 `catch`，打印失败原因，然后 `return sendMessage("王富贵")`，这个返回值是一个新 Promise，链条进入等待；王富贵若成功，后面两个 `catch` 跳过，直接进最后的成功回调；若也失败，进入第二个 `catch`，以此类推。

注意最后一个 `then` 有两个参数，第一个处理最后的成功，第二个处理最后的失败。前三个 `catch` 里每一个都返回了新的 Promise，所以新任务的状态跟随新发送的消息，链条才能继续。若某个 `catch` 忘记 `return`，任务就会立即 fulfilled 为 undefined，直接跳到最后的成功回调，造成误判。

整个改进的核心在于：没有回调套回调，每一步都是平铺在同一条链上；每个失败处理可以返回下一步的任务，Promise 会自动等待它完成后再决定后续状态；错误可以集中到链尾统一处理。

## 十五、日常写法与面试分析的差别

面试题里我们逐条分析三条规则，但日常写业务代码时并不会这样思考。真实开发中常见的写法有三种。

第一种是按成功和失败分别注册处理，逻辑直白：

```js
function fetchProfile(isOk) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (isOk) {
        resolve({ name: "张三" });
      } else {
        reject(new Error("请求失败"));
      }
    }, 100);
  });
}

fetchProfile(true).then(
  (profile) => {
    console.log("渲染用户", profile.name);
  },
  (err) => {
    console.log("提示错误", err.message);
  }
);
```

第二种是成功之后连续做多件事：每次 `then` 返回下一步需要的数据，下一步接着处理：

```js
Promise.resolve({ id: 1 })
  .then((user) => {
    console.log("第一步读取用户", user.id);
    return { ...user, level: 2 };
  })
  .then((user) => {
    console.log("第二步升级等级", user.level);
    return { ...user, active: true };
  })
  .then((user) => {
    console.log("第三步激活完成", user.active);
  });
```

第三种的思路是前面任何一步可能失败，统一在文档末尾放一个 `catch`：

```js
Promise.resolve(1)
  .then((value) => value + 1)
  .then((value) => {
    if (value > 1) {
      throw new Error("业务校验失败");
    }
    return value;
  })
  .catch((err) => {
    console.log("统一处理错误", err.message);
  });
```

这三种写法都不需要分析“返回的新 Promise 是什么状态”，因为代码逻辑本身就保证了处理函数不抛错时继续成功。三条规则主要是为了做笔试题：题目给一段静态代码，不运行，问你输出什么、最终状态是什么，这时才需要按规则逐步推导。

## 十六、手写 MyPromise 里 then 的对应实现

理解了三规则，再看手写 Promise 的 `then` 就很容易对应上。下面是一个简化版，只保留状态与微任务切换的关键逻辑：

```js
const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";

function runMicroTask(callback) {
  if (typeof queueMicrotask === "function") {
    queueMicrotask(callback);
  } else {
    setTimeout(callback, 0);
  }
}

class SimplePromise {
  constructor(executor) {
    this.state = PENDING;
    this.value = undefined;
    this.handlers = [];
    const resolve = (data) => this.changeState(FULFILLED, data);
    const reject = (reason) => this.changeState(REJECTED, reason);
    try {
      executor(resolve, reject);
    } catch (error) {
      reject(error);
    }
  }

  changeState(state, value) {
    if (this.state !== PENDING) {
      return;
    }
    this.state = state;
    this.value = value;
    this.flushHandlers();
  }

  flushHandlers() {
    if (this.state === PENDING) {
      return;
    }
    while (this.handlers.length > 0) {
      const handler = this.handlers.shift();
      this.runHandler(handler);
    }
  }

  runHandler(handler) {
    runMicroTask(() => {
      const { onFulfilled, onRejected, resolve, reject, expectedState } = handler;
      if (this.state !== expectedState) {
        return;
      }
      const callback = this.state === FULFILLED ? onFulfilled : onRejected;
      if (typeof callback !== "function") {
        if (this.state === FULFILLED) {
          resolve(this.value);
        } else {
          reject(this.value);
        }
        return;
      }
      try {
        const result = callback(this.value);
        resolve(result);
      } catch (error) {
        reject(error);
      }
    });
  }

  then(onFulfilled, onRejected) {
    return new SimplePromise((resolve, reject) => {
      this.handlers.push({
        onFulfilled,
        onRejected,
        resolve,
        reject,
        expectedState: FULFILLED
      });
      this.handlers.push({
        onFulfilled,
        onRejected,
        resolve,
        reject,
        expectedState: REJECTED
      });
      this.flushHandlers();
    });
  }

  catch(onRejected) {
    return this.then(null, onRejected);
  }
}
```

对照三条规则看：`runHandler` 里如果回调不是函数，成功时调用 `resolve(this.value)`、失败时调用 `reject(this.value)`，对应规则一的状态透传；如果源状态还是 pending，`flushHandlers` 直接返回，新 Promise 就一直挂着，对应规则二；如果回调是函数，用 `try/catch` 执行，正常返回调用 `resolve(result)`，抛错调用 `reject(error)`，对应规则三。真实实现里还要处理回调返回 Promise 时的递归解析，这里为了突出链式规则先省略。

用这个简化版跑一遍前面的题目：

```js
const demo = new SimplePromise((resolve) => {
  resolve(1);
})
  .then((value) => value + 1)
  .then((value) => {
    console.log("简化版结果", value);
    return value + 1;
  });

setTimeout(() => {
  console.log("最终状态", demo.state, demo.value);
}, 50);
```

输出“简化版结果 3”和“最终状态 fulfilled 4”。手写实现能把三条规则从文字变成代码结构，面试现场被要求手写 `then` 时，重点就落在“回调不是函数怎么透传”“状态未决怎么挂起”“执行回调用 try/catch 分别 resolve 和 reject”这三点。

## 十七、答题模板与速查表

遇到 Promise 链式面试题，按固定步骤推演：

1. 标出每个 Promise 的创建时刻和初始状态，同步执行器里有没有立即 resolve 或 reject。
2. 沿着链逐个写出每个任务：前一个任务的状态、对应回调是否存在。
3. 不存在回调时套规则一，源任务 pending 时套规则二，存在回调且源任务已决套规则三。
4. 回调执行后写返回值或抛错，得到新任务的状态和数据。
5. 注意所有回调都是微任务，同步打印时新任务还没有机会完成。

速查表如下：

| 场景 | 新任务状态 | 新任务数据 |
| --- | --- | --- |
| 前任务 pending | pending | 无 |
| 前任务 fulfilled，无成功回调 | fulfilled | 与前任务相同 |
| 前任务 rejected，无失败回调 | rejected | 与前任务相同 |
| 回调正常返回普通值 | fulfilled | 返回值 |
| 回调无 return | fulfilled | undefined |
| 回调 throw 任意值 | rejected | 抛出的值 |
| 回调 return 新 Promise | 跟随新 Promise | 跟随新 Promise |
| 回调 return 已失败 Promise | rejected | 该 Promise 的原因 |

## 常见坑

- 认为 `then` 返回的是原来的 Promise，实际上每次 `then` 都返回全新的 Promise。
- 认为 `catch` 之后一定变成功，若 `catch` 回调里再次 `throw`，新任务依然失败。
- 把 `return new Error(...)` 当成抛错，实际上只是正常返回一个对象。
- 在回调里 `throw` 一个字符串时以为所有环境都包装成 Error，实际原因就是原字符串。
- 忘记处理函数的隐式返回值是 `undefined`，后续 `then` 收到 `undefined` 后出现空指针。
- 认为 `then` 回调会同步执行，在同步代码里打印新 Promise 却疑惑为什么是 pending。
- 在链式错误恢复中忘记 `return` 下一个 Promise，导致链条提前以 `undefined` 成功结束。
- 在处理函数里返回自身 Promise，形成循环等待，永远 pending。
- 误以为 `Promise.all` 这类方法会取消其他任务，实际上链式调用也没有取消语义，只是忽略后续结果。
- 题目中存在未处理的 rejected 链，忘记浏览器会打印 `Unhandled promise rejection` 警告。

## 面试官会问什么

**问：为什么 `then` 要返回一个新的 Promise，而不是直接返回原对象？**

答：每次 `then` 代表一个独立的后续任务，它有自己的状态和数据。如果返回原对象，多个处理函数会互相覆盖状态，也无法通过链式结构表达“上一步的返回值作为下一步的输入”。返回新 Promise 才能让每一步的结果独立，失败也可以被后续 `catch` 捕获和恢复。

**问：`catch` 和 `then(null, fn)` 有区别吗？**

答：没有功能区别，`catch` 标准实现就是 `this.then(undefined, onRejected)`。区别在语义和可读性，`catch` 明确表达错误处理；另外链式调用中 `then(onFulfilled, onRejected)` 的 `onRejected` 不会捕获同一个 `then` 里 `onFulfilled` 抛出的错误，而后面的 `catch` 可以，这是注册位置不同造成的。

**问：一个 Promise 失败后，后面接一个 `then` 再 `catch`，`catch` 还能拿到最初的失败原因吗？**

答：能。中间的 `then` 如果没有注册失败回调，按规则一状态和原因原样透传，直到遇到第一个失败处理函数。如果中间的 `then` 注册了失败回调并处理成功，后面的 `catch` 就不会执行，因为错误已经被恢复。

**问：回调返回 Promise 时，为什么外层要等待它？**

答：因为处理函数的返回值就是新任务的数据。如果返回的是一个尚未完成的异步任务，直接把 Promise 对象作为数据会让后续 `then` 拿到 Promise 而不是最终值，所以规范要求解析它，外层状态跟随内层 Promise 的最终状态，这也让异步操作可以继续串成链。

**问：微任务和 `setTimeout` 在 Promise 题里怎么排顺序？**

答：Promise 的 `then`、`catch`、`finally` 回调进入微任务队列，当前同步脚本执行完后会先清空所有微任务，然后才执行宏任务，例如 `setTimeout`、事件回调。微任务执行过程中又产生的微任务会继续在本轮清空，因此 Promise 链往往会在同一个检查点内连续推进多步，定时器则排在它们之后。

## 总结

`then` 返回新 Promise 是理解链式调用的起点。新任务的状态只有三种来源：没有对应回调时继承前任务的状态和数据；前任务尚未完成时保持 pending；前任务已决且存在回调时看回调执行过程，正常返回则成功、抛错则失败、返回 Promise 则跟随其状态。`catch` 只是 `then(null, handler)` 的简写，用来集中处理失败。做题时按同步阶段、微任务阶段、定时器阶段拆时间线，逐步写出每个任务的状态和数据，再复杂的链式题也能拆解清楚。

---

⬅️ 上一篇：[Promise基础](/2026/12/05/duiyi/1708-interview-m04-001/) ｜ 下一篇：[Promise的静态方法](/2026/12/05/duiyi/1710-interview-m04-003/) ➡️ ｜ 返回模块 ｜ 所属合集


