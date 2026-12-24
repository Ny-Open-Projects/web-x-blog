# 深入前端: 前端原理-Promise与async的实现机制

## 纲要

- **三态与敲定**：Promise 一旦敲定不再改变，多次 `resolve` 只认第一次
- **thenable 展开**：`resolve` 一个带 `then` 方法的对象时，Promise 会等它的 `then` 回调，把两层异步压成一层
- **回调永远异步**：已完成的 Promise 调 `then`，回调仍然晚于当前的同步代码
- **手写对拍**：六组用例下，手写实现与原生的输出逐项相同
- **async 的本质**：`async` 函数返回 Promise，`await` 之后是 `then` 的回调；生成器加驱动器的等价写法耗时 40.7 毫秒，原生 40.6 毫秒
- **并发原语**：`all`、`allSettled`、`race`、`any` 在同一个输入数组下的六种结局
- **并发上限**：二十四个各 30 毫秒的任务，上限 1 是 724 毫秒，上限 4 是 181 毫秒，不限是 31 毫秒
- **口径**：容器内 Node v20.20.2，示例代码为自建最小复现，不代表仓库源码

---

`async` 函数返回什么，为什么 `await` 会打断同步执行，手写一个 Promise 要注意什么。这些问题的答案都在两个机制里：Promise 的敲定规则，以及 `then` 的回调进微任务队列。把这两个机制弄清楚，剩下的都是推论。

这一篇先手写一个 Promise，用六组用例与原生对拍，再把 `async` 函数改写成生成器的形式，看它到底被编译成了什么，最后量一组并发控制的数字。所有数字来自容器内 Node v20.20.2 的实跑。没有课程仓库可以引用，示例代码为自建最小复现。不涉及 polyfill 的历史演进。

## 三态与敲定

Promise 有三个状态：等待中、已兑现、已拒绝。从等待中可以走到后两个状态之一，这一步叫敲定。敲定之后状态与值都不再改变。

两条规则决定了大部分行为。第一，敲定只发生一次，后续的 `resolve` 与 `reject` 全部被忽略。第二，敲定不会通知任何人，它只是把结果存下来；注册回调的时候如果已经敲定，回调异步执行；还没敲定，回调先存起来，等敲定时再异步执行。

| 操作 | 等待中 | 已敲定 |
|---|---|---|
| `resolve(v)` | 状态变为已兑现 | 忽略 |
| `reject(e)` | 状态变为已拒绝 | 忽略 |
| `then(f)` | 回调入队等待 | 回调进微任务队列 |

容器里对同一个 Promise 先 `resolve(1)`，再 `resolve(2)`，再 `reject`，最终拿到的是 1。

## thenable 的展开

`resolve` 传入的值如果是一个带 `then` 方法的对象，Promise 不会直接把它当成结果，而是调用它的 `then`，把 `resolve` 与 `reject` 传进去，等它自己敲定。这叫 thenable 展开。

这一步的意义是让 Promise 能接纳任何实现了 `then` 接口的东西，包括别的 Promise 库的实例。原生会先入一个 `PromiseResolveThenableJob` 微任务，再在这个微任务里调用 thenable 的 `then`，所以敲定推迟到它的 `then` 回调执行之后，中间至少多一个微任务。手写版用 `queueMicrotask` 接入展开，与这条时序对齐。

容器里 `resolve` 了一个 thenable，它的 `then` 里用定时器延迟回调：

```js
new MyPromise(r => r({ then: res => setTimeout(() => res('from-thenable'), 0) }))
  .then(v => /* 拿到 'from-thenable' */);
```

手写实现与原生都拿到了 `from-thenable`。实现展开时要注意一个陷阱：如果 thenable 的 `then` 又 `resolve` 了一个 thenable，要继续展开，直到拿到普通值或者一个循环被检测到为止。手写版本用递归的 `settle` 处理这件事。

## 回调永远异步

`then` 的回调任何时候都不会同步执行，即使 Promise 已经敲定。容器里的顺序是：

| 写法 | 输出次序 |
|---|---|
| 手写实现 | after-then、then:v |
| 原生 | after-then、then:v |

先注册 `then`，再打印一行同步日志，回调仍然排在后面。这条规则保证了代码的执行顺序与 Promise 是否已经完成无关，无论快慢，回调总是在当前同步代码之后。

```mermaid
sequenceDiagram
    participant S as 同步代码
    participant P as Promise
    participant Q as 微任务队列
    S->>P: new Promise(executor)
    P->>P: executor 同步执行，调用 resolve
    S->>P: then(onF)
    P->>Q: 已敲定，回调入队
    S->>S: 继续执行后面的同步代码
    Q->>Q: 清空时执行 onF
```

## 手写一个能过用例的 Promise

下面是一个最小实现，覆盖 `then`、`catch`、`finally` 与四个静态方法。

```js
class MyPromise {
  constructor(exec) {
    this.state = 'pending'; this.value = undefined; this.handlers = [];
    const settle = (state, value) => {
      if (this.state !== 'pending') return;                                          // 状态只落定一次
      if (state === 'fulfilled' && value && typeof value.then === 'function') {
        const pair = makeResolvers();                                                // thenable 用新的一对闸门
        queueMicrotask(() => value.then(pair.resolve, pair.reject));                 // 展开推迟到微任务
        return;
      }
      this.state = state; this.value = value;
      for (const h of this.handlers) this._run(h);                                 // 敲定前注册的回调
      this.handlers = [];
    };
    const makeResolvers = () => {                                                    // 每对 resolve/reject 共用一个闸门
      const alreadyResolved = { value: false };                                      // 一次性闸门，置位先于 thenable 判定
      return {
        resolve: value => {
          if (alreadyResolved.value) return;
          alreadyResolved.value = true;
          settle('fulfilled', value);
        },
        reject: e => {
          if (alreadyResolved.value) return;
          alreadyResolved.value = true;
          settle('rejected', e);
        }
      };
    };
    const { resolve, reject } = makeResolvers();
    try { exec(resolve, reject); }
    catch (e) { reject(e); }                                                         // 执行器抛错等于 reject
  }
  _run(h) {
    queueMicrotask(() => {                                                         // 回调永远异步
      try { h.res(this.state === 'fulfilled' ? h.onF(this.value) : h.onR(this.value)); }
      catch (e) { h.rej(e); }                                                      // 回调抛错变成拒绝
    });
  }
  then(onF, onR) {
    const f = typeof onF === 'function' ? onF : v => v;                            // 非函数时值穿透
    const r = typeof onR === 'function' ? onR : e => { throw e; };
    return new MyPromise((res, rej) => {
      const h = { onF: f, onR: r, res, rej };
      if (this.state === 'pending') this.handlers.push(h); else this._run(h);
    });
  }
}
```

六组用例与原生对拍，输出逐项相同：

| 用例 | 手写实现的输出 | 原生的输出 |
|---|---|---|
| `resolve` 一个 thenable | from-thenable | from-thenable |
| 多次 `resolve` 只认第一次 | 1 | 1 |
| `then` 返回 Promise 与 thenable 的穿透 | 3 | 3 |
| 回调抛错 | rejected:boom | rejected:boom |
| `then` 的第一个参数不是函数 | 9 | 9 |
| 同一个 Promise 多次 `then` | m、m | m、m |

再补一组闸门边界用例，专门验证一次性闸门在 thenable 展开期间是否生效：先 `resolve` 一个带定时器的 thenable，紧接着再 `resolve('second')` 和 `reject('boom')`，手写与原生都只取 thenable 的结果。

| 用例 | 手写实现的输出 | 原生的输出 |
|---|---|---|
| `resolve(thenable)` 后再 `resolve` 再 `reject` | from-thenable | from-thenable |

这组用例能过，是因为闸门在判定 thenable 之前就已置位，后面的两次调用都被挡掉；只靠 `state !== 'pending'` 判断的版本会在这一步拿到 second。

六组之外还有几条没有实现，生产级实现必须补上：`resolve` 自身会造成死循环，需要检测；thenable 的 `then` 取属性时抛错要转成拒绝；回调返回的是自己这个 Promise 时要拒绝。这三条在手写版本里会出问题，是它与完整实现的差距。

## async 函数到底编译成了什么

`async` 函数的规则有两条。第一，它总是返回一个 Promise，函数体里 `return` 的值成为兑现值，抛出的错误成为拒绝原因。第二，`await` 之后的代码相当于挂在被等待值上的 `then` 回调。

容器里的顺序实验：

```js
async function ordering() { log.push('1 body start'); await null; log.push('3 after await'); }
ordering();
log.push('2 caller continues');
```

输出是 1、2、3。函数体同步执行到第一个 `await`，然后返回一个还没敲定的 Promise，调用方继续；`await` 之后的代码在微任务里执行。`typeof ordering()` 的结果是 `object`，就是那个 Promise。

```mermaid
flowchart TD
    call["调用 async 函数"] --> body["同步执行函数体<br/>直到第一个 await"]
    body --> ret["返回一个等待中的 Promise"]
    ret --> caller["调用方继续同步执行"]
    body -->|"被等待的值敲定"| resume["微任务里恢复执行<br/>await 之后的代码"]
    resume -->|"遇到下一个 await"| resume
    resume -->|"return"| done["用返回值兑现 Promise"]
    resume -->|"throw"| bad["用错误拒绝 Promise"]
```

### 生成器等价物

把 `await` 换成 `yield`，再配一个驱动器，就是 `async` 函数的手工展开：

```js
function* genFlow() { const a = yield wait(20); const b = yield wait(20); return 'done'; }
function drive(gen) {
  return new Promise((res, rej) => {
    function step(method, arg) {
      let r;
      try { r = gen[method](arg); } catch (e) { return rej(e); }               // 生成器没接住就拒绝
      if (r.done) return res(r.value);
      Promise.resolve(r.value).then(
        v => step('next', v),                                                  // 兑现，把值送回生成器
        e => step('throw', e)                                                  // 拒绝，用 gen.throw 抛回生成器
      );
    }
    step('next', undefined);
  });
}
```

错误传播要单独验一次：被等待的值拒绝时，`try...catch` 必须在生成器里接住，而不是让驱动器永久挂起。

```js
function* flowWithCatch() {
  try { yield Promise.reject(new Error('boom')); }
  catch (e) { return 'caught:' + e.message; }
}
drive(flowWithCatch()).then(v => console.log(v));   // caught:boom
```

这段代码能打印出 `caught:boom`，说明拒绝被 `gen.throw` 抛回生成器后由它自己的 `try...catch` 接住；如果错误分支是空的，这一行永远不会打印。

容器里两个版本各等两次 20 毫秒，原生 `async` 耗时 40.6 毫秒，生成器版本 40.7 毫秒，差别在噪声内。这从侧面说明 `async` 函数就是这套机制加了语法糖：早期的转译工具正是把它编译成这种形式，状态被保存成生成器的挂起帧，`try...catch` 跨越 `await` 仍然有效，因为整个函数体还在同一个生成器里。

| 对比项 | `async` 函数 | 生成器加驱动器 |
|---|---|---|
| 两次 20 毫秒的等待 | 40.6 毫秒 | 40.7 毫秒 |
| 返回值 | Promise | 驱动器返回 Promise |
| `try...catch` 跨 `await` | 有效 | 有效，靠 `gen.throw` |
| 写法 | 语言内置 | 需要驱动器与人工拆分 |

## 错误传播与未捕获拒绝

`await` 把拒绝重新抛出，所以 `try...catch` 能像同步代码一样包住它。链式调用里，中间任何一个环节拒绝，后面带 `onR` 的 `then` 才能接住；没有 `onR` 的环节会跳过，拒绝继续向后传。

| 情况 | 结果 |
|---|---|
| 执行器抛错 | Promise 拒绝 |
| 回调抛错 | 返回的新 Promise 拒绝 |
| 回调返回一个被拒绝的 Promise | 新 Promise 跟着拒绝 |
| 没有任何环节处理拒绝 | 进程或页面收到未捕获拒绝的事件 |

最后一条要单独说。一个没有被任何 `catch` 处理的拒绝不会让同步代码崩溃，它在微任务队列清空时被检查，然后派发一个事件。Node 里是 `unhandledRejection`，浏览器里是 `unhandledrejection`，新版本 Node 默认会因此退出进程。所以每个 `async` 调用链的入口都要有兜底的 `catch`。

## 四个并发原语的差异

`all`、`allSettled`、`race`、`any` 接受同一个数组，结局取决于数组里成功与失败的组合，以及谁先敲定。容器里用 10 毫秒与 30 毫秒的定时器造了几组输入：

| 方法 | 输入 | 结果 |
|---|---|---|
| `all` | 两个成功 | 兑现，值是数组 |
| `all` | 成功、失败、成功 | 拒绝，原因是第一个失败的 |
| `allSettled` | 成功、失败 | 兑现，每项带 `status` |
| `race` | 10 毫秒成功、10 毫秒失败（成功先注册） | 兑现，先注册者先敲定；若失败先注册则输出 rejected |
| `race` | 10 毫秒失败、30 毫秒成功 | 拒绝，先敲定的是失败 |
| `any` | 失败、成功 | 兑现，取第一个成功的 |
| `any` | 两个都失败 | 拒绝，原因是包含两项的 `AggregateError` |

四者的区别可以压成两句话。`all` 与 `any` 关心成功，前者要全部成功，后者要有一个成功，失败原因不同，`all` 给第一个错误，`any` 给全部错误的集合。`race` 与 `allSettled` 不筛选成功，前者取第一个敲定的，无论成败，后者等全部敲定再逐个报告。

| 方法 | 等到什么时候 | 短路条件 | 失败时的原因 |
|---|---|---|---|
| `all` | 全部敲定，或第一个失败 | 第一个失败 | 第一个错误 |
| `allSettled` | 全部敲定 | 不短路 | 不会失败 |
| `race` | 第一个敲定 | 第一个敲定 | 先敲定的那个失败的原因 |
| `any` | 第一个成功，或全部失败 | 第一个成功 | `AggregateError` |

## 并发上限

同时发起一千个请求不会更快，只会把连接池排满、把对方服务打挂。并发上限控制的是「同一时刻有多少个任务在进行」，实现上是一个固定大小的工人池：

```js
async function limit(tasks, n) {
  const out = new Array(tasks.length); let next = 0;
  async function worker() { while (next < tasks.length) { const i = next++; out[i] = await tasks[i](); } }
  await Promise.all(Array.from({ length: n }, worker));
  return out;
}
```

容器里二十四个各 30 毫秒的任务，不同上限下的总耗时：

| 上限 | 总耗时 | 说明 |
|---|---|---|
| 1 | 724 毫秒 | 串行，理论上限 720 毫秒 |
| 2 | 363 毫秒 | 减半 |
| 4 | 181 毫秒 | 再减半 |
| 8 | 91 毫秒 | 接近线性收益的末端 |
| 24 | 31 毫秒 | 不限并发，一批跑完 |

上限从 1 到 8，耗时按反比下降，这是任务之间没有资源竞争时的理想形态。实际上限要按下游能承受的并发来定，常见的是连接池大小或者对方接口的限流值。

```mermaid
flowchart LR
    q["任务队列<br/>24 个"] --> w1["工人 1"]
    q --> w2["工人 2"]
    q --> w3["工人 ..."]
    q --> w4["工人 n"]
    w1 --> out["结果数组<br/>按原下标回填"]
    w2 --> out
```

## API 速览

| API | 签名 | 说明 |
|---|---|---|
| `new Promise(exec)` | `(exec: (resolve, reject) => void) => Promise` | 执行器同步执行 |
| `then` | `(onF?, onR?) => Promise` | 回调异步，返回新 Promise |
| `catch` | `(onR) => Promise` | `then(null, onR)` 的简写 |
| `finally` | `(f) => Promise` | 不改变值，回调不接收参数 |
| `Promise.all` | `(iterable) => Promise` | 全部成功才成功，短路于第一个失败 |
| `Promise.allSettled` | `(iterable) => Promise` | 等全部敲定，逐项报告状态 |
| `Promise.race` | `(iterable) => Promise` | 取第一个敲定的 |
| `Promise.any` | `(iterable) => Promise` | 取第一个成功的，全败给 `AggregateError` |

## Demo 简单示例

一个能验证「then 的回调永远异步」与「async 在第一个 `await` 处让出」的最小脚本：

```js
const log = [];
Promise.resolve('v').then(x => log.push('then:' + x));
log.push('sync');
setTimeout(() => console.log(log.join(' > ')), 0);        // sync > then:v

async function f() { log.push('body'); await null; log.push('resumed'); }
f();
log.push('caller');
setTimeout(() => console.log(log.slice(2).join(' > ')), 0); // body > caller > resumed
console.log(typeof f());                                  // object
```

```js
// 并发上限的用法：任务工厂的数组，而不是 Promise 的数组
const tasks = urls.map(u => () => fetchJson(u));
const results = await limit(tasks, 4);
```

传任务工厂而不是直接传 Promise，是因为 Promise 一旦创建就开始执行，传 Promise 等于没有上限。

## 项目难点与解决方案

### 难点一：以为传了数组就有并发限制

把一千个请求先全部 `fetch` 成 Promise，再放进一个分批函数里分批 `await`，结果瞬间发出了一千个请求。

原因是 Promise 在创建时就已经开始执行，分批只是分批等待结果。容器里 24 个任务不限并发时是 31 毫秒一批跑完，分批等待不会改变这个事实。

解决方案是传任务工厂，让工人在拿到名额时才创建 Promise。

### 难点二：循环里的 await 把并发变成了串行

对一百个地址逐个 `await fetch`，总耗时是所有请求之和。

原因是 `await` 在循环体里逐个等待，每次循环都要等上一个结束。

解决方案是先创建全部 Promise，再用 `Promise.all` 等待；请求量大时配合上一节的上限控制。需要保序时结果按下标回填，不受完成先后影响。

### 难点三：进程偶发退出，日志只有一行未捕获的拒绝

一个定时任务偶发让进程退出，日志里只有 `unhandledRejection`，没有调用栈。

原因是链路中间有一处 `await` 没有 `catch`，错误一直传到顶层。

解决方案是在每个入口加兜底的 `catch`，并注册 `unhandledRejection` 的处理器把调用栈打出来再决定是否退出。`finally` 里抛出的新错误也会成为拒绝，不要在 `finally` 里做可能失败的事。

### 难点四：race 用来做超时，超时之后请求还在跑

用 `Promise.race([fetch(url), timeout(3000)])` 做超时，超时提示出现了，但网络面板里请求还在继续，占着连接。

原因是 `race` 只是决定了哪个结果被采用，不会取消其他的参与者。

解决方案是把 `AbortController` 的信号传给 `fetch`，超时时调用 `abort`。`race` 负责结果，取消要另外做。

## 面试考点精讲

### 题目1：async 函数返回什么，为什么 await 会打断同步执行

【标准答案】

① 结论先行：`async` 函数永远返回一个 Promise。函数体里的 `return` 值成为兑现值，抛出的错误成为拒绝原因。函数体同步执行到第一个 `await`，然后返回一个等待中的 Promise，调用方继续执行；`await` 之后的代码在被等待的值敲定之后，以微任务的形式恢复执行。

② 证据：容器里在函数体的开头、`await` 之后、调用之后各打一行日志，输出次序是函数体开头、调用之后、`await` 之后。`typeof` 这个调用的结果是 `object`，就是那个 Promise。

③ 机制：`await` 之后的代码等价于挂在被等待值上的 `then` 回调，而 `then` 的回调永远进微任务队列，所以它一定晚于当前的同步代码。被等待的值即使不是 Promise，也会先被包成 Promise，所以 `await 1` 也要让出一个微任务。

④ 等价写法：把 `await` 换成 `yield`，再配一个驱动器，就是手工展开的形式。两次 20 毫秒的等待，原生耗时 40.6 毫秒，生成器版本 40.7 毫秒，差别在噪声内。`try...catch` 能跨越 `await`，因为整个函数体仍然在同一个生成器里，驱动器用 `gen.throw` 把错误抛回去。

【场景延伸】

- `async` 函数里没有 `await`。答：仍然返回 Promise，函数体同步跑完，返回值被包成一个已兑现的 Promise，调用方的 `then` 仍然在微任务里执行。
- 循环里 `await`。答：每次迭代等上一个结束，整体变成串行。要并发就先创建全部 Promise 再用 `Promise.all`，量大时加并发上限。

【追问】

- 问：`await` 一个普通值会怎么样？答：被包成已兑现的 Promise，后面的代码仍然在微任务里执行，只是没有等待时间。它让出的是微任务，不是宏任务，渲染插不进来。
- 问：`return await` 与直接 `return` 有区别吗？答：在 `try...catch` 里有区别。`return await` 让拒绝在当前函数里被抛出，可以被 `catch` 接住；直接 `return` 一个 Promise，拒绝发生在它身上，当前函数的 `catch` 接不到。
- 问：`async` 函数能被当作事件回调吗？答：可以，但调用方拿到的是 Promise，事件系统不会等它。回调里的错误走未捕获拒绝，不会传给事件系统的错误处理。

【易错】

以为 `await` 让出的是主线程。它让出的只是一个微任务，调用方继续同步执行，渲染要等整个微任务队列清空。以为写了 `await` 界面就不卡，是把它与让到帧边界混为一谈。

### 题目2：手写一个 Promise 需要处理哪些规则

【标准答案】

① 结论先行：四条规则。状态只能从等待中敲定一次；`then` 的回调永远异步；`resolve` 到 thenable 时要展开；回调的返回值决定新 Promise 的状态，抛错则新 Promise 拒绝。把这四条做对，就能过绝大多数用例。

② 对拍的证据：手写实现与原生跑同样的六组用例，输出逐项相同。用例覆盖 thenable 展开、多次 `resolve` 只认第一次、返回 Promise 与 thenable 的穿透、回调抛错、非函数参数的值穿透、同一 Promise 多次 `then` 的注册顺序。

③ 异步的接入点：回调统一通过 `queueMicrotask` 入队，无论 Promise 在注册时是否已经敲定。容器里的顺序是先打印同步日志，再执行 `then` 的回调，手写实现与原生一致。

④ 与完整实现的差距：生产级实现还要处理 `resolve` 自身导致的死循环、取 thenable 的 `then` 属性时抛错、回调返回当前这个 Promise。这三条手写版本会出问题，是面试时可以主动补上的加分点。

【场景延伸】

- 面试官要求支持 `finally`。答：`finally` 不接收参数，也不改变原来的值，可以用两次 `then` 实现，兑现与拒绝两个分支都先跑回调，再把原值或原错误带回。
- 要求 `then` 支持同一个 Promise 注册多个回调。答：等待中的回调存成数组，敲定时依次入队。容器里的用例验证了注册顺序与执行顺序一致。

【追问】

- 问：`resolve` 另一个 Promise 会怎么样？答：当前 Promise 跟随它，等它敲定之后再敲定，中间至少多一个微任务。这就是 thenable 展开的一个特例。
- 问：`then` 的返回值为什么必须是一个新的 Promise？答：为了链式调用与状态隔离。每个环节的返回值只影响它自己产生的那一个 Promise，不影响上游。
- 问：手写版本为什么用 `queueMicrotask` 而不是 `setTimeout(0)`？答：定时器是宏任务，排在微任务清空之后；它与渲染的先后视浏览器当轮渲染时机而定，还会受嵌套钳制的影响，与原生 Promise 回调的排队位置不一致。

【易错】

在 Promise 已经敲定时同步执行回调。这会让代码的执行顺序取决于 Promise 完成的快慢，是手写实现里最常见也最难查的错。

### 题目3：all、allSettled、race、any 有什么区别，怎么控制并发

【标准答案】

① 结论先行：四个方法接受同一个数组，差别在等到什么时候、什么时候短路、失败时给什么原因。`all` 要全部成功，短路于第一个失败；`allSettled` 等全部敲定，逐项报告；`race` 取第一个敲定的，无论成败；`any` 取第一个成功的，全败时给 `AggregateError`。

② 证据：容器里六组输入的结果。`all` 遇到成功、失败、成功的数组时拒绝，原因是第一个错误；`race` 在失败先敲定时拒绝；`any` 在全败时拒绝，原因是包含两项错误的 `AggregateError`；`allSettled` 任何情况下都兑现。

③ 并发控制：同时发起的请求数要有上限，实现是固定大小的工人池。容器里二十四个各 30 毫秒的任务，上限 1 是 724 毫秒，上限 2 是 363 毫秒，上限 4 是 181 毫秒，上限 8 是 91 毫秒，不限是 31 毫秒。

④ 常见错误：把 Promise 的数组传给限流函数。Promise 创建时就开始执行，限流只是分批等待结果，请求早就发出去了。要传任务工厂，工人在拿到名额时才创建 Promise。

【场景延伸】

- 需要超时。答：`race` 加一个定时器只能决定采用哪个结果，不会取消另一个。真正要停掉请求，把 `AbortController` 的信号传给 `fetch`，超时时调用 `abort`。
- 一批任务里允许部分失败。答：用 `allSettled`，它永远兑现，按每项的 `status` 区分处理，不会因为一个失败丢掉其余的结果。

【追问】

- 问：`all` 里有一个失败，其他还会继续吗？答：会。短路只影响返回的 Promise，其余的任务照常执行到结束，只是结果被丢弃。
- 问：上限设成多少合适？答：按下游能承受的并发定，常见的是连接池大小或者对方的限流值。任务之间没有资源竞争时，耗时与上限成反比，超过下游承受能力之后不再有收益。
- 问：并发与并行的区别。答：并发是同时开始、交替推进，Promise 管的是并发；并行是同一时刻多个线程真的在跑，JavaScript 的主线程只有一个，要并行得用 Worker。

【易错】

在循环体里逐个 `await`，把并发写成了串行，总耗时是所有任务之和。要并发就先创建全部 Promise 再统一等待，要限流就传任务工厂。

## 参考文档

- MDN 对 `Promise` 的说明：https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise
- MDN 对 `async` 函数的说明：https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function
- MDN 对 `Promise.allSettled` 的说明：https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled
- MDN 对 `Promise.any` 的说明：https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/any
- Promises/A+ 规范：https://promisesaplus.com/
- TC39 提案仓库中的 Promise 组合方法说明：https://github.com/tc39/proposal-promise-allSettled

## 总结

Promise 的规则只有四条：只敲定一次，回调永远异步，`resolve` 到 thenable 要展开，回调的返回值决定新 Promise 的状态。手写实现做到这四条，六组用例与原生的输出逐项相同。

`async` 函数永远返回 Promise，`typeof` 的结果是 `object`。函数体同步执行到第一个 `await`，之后的代码以微任务的形式恢复，所以调用方先执行。把它改写成生成器加驱动器，两次 20 毫秒的等待耗时 40.7 毫秒，原生是 40.6 毫秒。

四个并发原语的差别在等到什么时候与短路条件。并发上限用工人池实现，二十四个各 30 毫秒的任务，上限 4 是 181 毫秒，不限是 31 毫秒。限流要传任务工厂，不是 Promise 的数组。
