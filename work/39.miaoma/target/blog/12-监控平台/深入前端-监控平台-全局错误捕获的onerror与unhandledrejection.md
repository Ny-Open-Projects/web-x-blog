# 深入前端: 监控平台-全局错误捕获的 onerror 与 unhandledrejection

> 前端异常监控的第一层网只有两个入口：同步错误的 `error` 事件，异步失败的 `unhandledrejection` 事件。看似两个监听器就能收工，真正上线后才会发现漏报的三个来源：监听器注册太晚、资源错误不冒泡、采集代码自己抛错把业务带崩。这篇把这三件事拆开讲透。

## 纲要

- 一次没有抓到的报错
- 全局错误只有两类：同步抛错与异步未处理
- `window.onerror` 的五个参数与它拿不到的东西
- `addEventListener('error')` 与赋值式监听的四点差异
- 资源加载错误：为什么必须用捕获阶段
- `unhandledrejection` 的 `reason` 与 `promise`
- 把两种事件归一化成同一条数据结构
- 用事件名数组枚举，替代两段复制粘贴
- 跨端：写死 `window` 就没有 Node 版本
- 采集代码的自保护
- 重复上报的三个来源
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 一次没有抓到的报错

先看一段几乎所有人第一次写监控都会写出的代码：

```typescript
async function bootstrap() {
  const monitor = await initMonitor(dsn)
  window.addEventListener('error', event => {
    monitor.reportError(event.error)
  })
}

bootstrap()
```

页面里点一个按钮，抛出一个 `ReferenceError`，控制台红了，监控平台没有数据。

原因不在监听器写错，而在它注册得太晚。`bootstrap` 是一个异步函数，`await initMonitor` 期间页面已经开始执行其他脚本，这期间抛出的错误全部落在监听器注册之前。现场表现是：把 `onError` 写在 `await` 返回之后，点击按钮时报的错没有被捕获到；把注册挪到 `await` 之前，或者在脚本入口同步注册，问题就消失。

这个坑的教训很具体：错误监听必须在 SDK 初始化时同步注册，不能等到任何异步操作完成之后。监控 SDK 的入口不能是 `async` 的，因为 `async` 天然会把后续代码推到微任务里，而错误可能在这之前就发生了。

## 全局错误只有两类：同步抛错与异步未处理

浏览器里能被全局捕获的错误，来源只有两个：

| 类型 | 触发方式 | 监听事件 | 典型场景 |
|---|---|---|---|
| 同步错误 | 代码执行时抛出 | `error` | 变量未定义、调用不存在的方法、`throw new Error` |
| 异步错误 | Promise 进入 rejected 且无人处理 | `unhandledrejection` | 接口失败未 `catch`、`async` 函数内部抛错 |

这两类的分工很直白：代码层面有一个 `onerror` 专门处理异常，另外还有一个 `onunhandledrejection` 用来处理 Promise 的错误；`onerror` 处理的是未处理的 JS 错误，而且不光是 JS，一些资源错误也能被它捕获到。

这里要补一句边界。`try/catch` 能处理的错误不会冒到全局，所以全局监听拿到的一定是“没人管”的错误。这不是缺陷，是设计：监控要抓的是漏网之鱼，已经被业务处理掉的错误不应该再上报一次。

## `window.onerror` 的五个参数与它拿不到的东西

赋值式监听器的签名是固定的五个参数：

```javascript
window.onerror = function (message, source, lineno, colno, error) {
  console.log(message, source, lineno, colno, error)
  return true
}
```

五个参数的含义如下：

| 参数 | 含义 | 可靠性 |
|---|---|---|
| `message` | 错误描述字符串 | 高，但跨域脚本会被抹成 `Script error.` |
| `source` | 出错脚本的 URL | 跨域时为空 |
| `lineno` | 行号 | 压缩后无意义，需要 SourceMap 还原 |
| `colno` | 列号 | 同上 |
| `error` | 错误对象 | 最有价值，含 `stack` |

`error` 是唯一值得完整上报的字段。`message` 只是它的摘要，`lineno` 与 `colno` 在压缩产物里指向的是构建后的位置，对定位没有直接帮助。现场可以这样模拟：写一个不存在的变量让它报 `ReferenceError`，或者主动 `throw new Error`，两种情况下 `error.stack` 都能拿到完整调用栈。

`return true` 这个返回值有一个副作用：它会阻止浏览器在控制台打印默认错误信息。监控 SDK 不应该返回 `true`，因为那会让开发者调试时看不到红字。这个细节经常被忽略，代价是接入方抱怨“装了监控之后报错都不打印了”。

赋值式监听有三个硬伤。第一，它是独占的，后赋值的会覆盖先赋值的，业务方自己写了一个 `window.onerror` 就会把 SDK 的顶掉。第二，它拿不到事件对象，无法判断错误的来源是脚本还是资源。第三，它无法在捕获阶段监听，资源错误根本收不到。

## `addEventListener('error')` 与赋值式监听的四点差异

生产环境应该用事件监听而不是赋值：

```typescript
window.addEventListener('error', event => {
  const target = event.target as HTMLElement | null
  if (target && target !== (window as unknown as HTMLElement)) {
    // 资源加载失败：img、script、link
    reportResourceError(target)
    return
  }
  reportScriptError(event as ErrorEvent)
})
```

四点差异决定了这个选择：

第一，监听器是叠加的，不会互相覆盖。SDK 与业务方可以同时监听，顺序按注册顺序执行。

第二，能拿到事件对象。`ErrorEvent` 上有 `message`、`filename`、`lineno`、`colno`、`error`，字段与赋值式一致，但多了一个 `target`，可以用来区分脚本错误与资源错误。

第三，可以在捕获阶段监听。`addEventListener('error', handler, true)` 的第三个参数设为 `true`，资源错误这种不冒泡的事件才会被收到。

第四，可以移除。`addEventListener` 本身返回 `undefined`，没有句柄可拿；做法是在注册时把回调引用保存下来，卸载时把同一个函数引用传给 `removeEventListener`。这对微前端场景很重要：子应用卸载时必须把监听器摘掉，否则会重复上报。

| 维度 | `window.onerror = fn` | `addEventListener('error', fn)` |
|---|---|---|
| 多监听器 | 后者覆盖前者 | 支持叠加 |
| 事件对象 | 拿不到 | 拿得到 |
| 捕获阶段 | 不支持 | 支持 |
| 可移除 | 只能置 `null` | `removeEventListener` |
| 资源错误 | 收不到 | 捕获阶段可收到 |

## 资源加载错误：为什么必须用捕获阶段

`<img src>` 加载失败、`<script src>` 404、`<link rel="stylesheet">` 超时，这些都会在对应元素上触发 `error` 事件。但这个事件不冒泡，只在元素自身触发。

`window.addEventListener('error', fn)` 默认在冒泡阶段监听，所以收不到元素上的错误。必须显式指定捕获阶段：

```typescript
window.addEventListener('error', handler, true)
```

打开捕获之后，事件会从 `window` 一路向下传递到目标元素，监听器在传递过程中就能拿到。此时 `event.target` 指向真正失败的元素，可以据此判断资源类型：

```typescript
function reportResourceError(el: HTMLElement) {
  const tag = el.tagName.toLowerCase()
  const url = (el as HTMLImageElement).src || (el as HTMLLinkElement).href || ''
  transport.send({
    type: 'resource_error',
    tag,
    url,
    // 资源错误没有 error 对象，只能靠元素信息还原
    message: tag + ' failed to load'
  })
}
```

资源错误拿不到 `Error` 对象，这是它与脚本错误的本质差别。所以上报结构里必须允许 `stack` 为空，服务端聚合时也不能按堆栈去重，要按 `url` 加 `tag` 去重。

资源加载异常在多数团队里的态度是「一般不怎么会统计，看情况」，这符合实际：资源失败的噪音很大，CDN 抖动、用户网络中断都会产生大量记录，很多团队只统计不告警。但完全不采也是损失，因为脚本加载失败会直接导致后续功能不可用，这类问题必须能查到。

## `unhandledrejection` 的 `reason` 与 `promise`

Promise 的错误不会触发 `error` 事件。它走的是另一条通道：

```typescript
window.addEventListener('unhandledrejection', event => {
  const reason = event.reason
  transport.send({
    type: 'promise_error',
    message: reason instanceof Error ? reason.message : String(reason),
    stack: reason instanceof Error ? reason.stack : '',
    // 只上报可序列化的摘要，不上报 promise 本身
    handled: false
  })
})
```

两个字段值得说清楚。

`event.reason` 是 reject 的原因，类型不确定。常见的是 `Error` 实例，但也可能是字符串、数字、甚至 `undefined`。典型现场是 `Promise.reject(...)` 之后没有任何 `catch`，控制台打印出 `Uncaught (in promise)`，监听器拿到的就是这条记录。所以上报前必须做类型判断，不能直接读 `reason.message`，否则采集代码自己会抛 `TypeError`。

`event.promise` 是那个被拒绝的 Promise 对象。它不能序列化，也不应该上报。想阻止控制台打印，调的是事件上的 `event.preventDefault()`，不需要去操作 `promise`；`promise` 只在你想手动补一个 `catch`、把这条拒绝标记成已处理时才有用。

这里有一个高频误解：`Promise.reject().catch(() => {})` 不会触发 `unhandledrejection`。因为错误已经被处理，浏览器不再认为它是「未处理」。这个对照值得记住：加了 `catch` 就没有问题，异常被业务捕获了；不加 `catch` 才会被全局监听收到。监控拿到的永远是漏网的那部分。

## 把两种事件归一化成同一条数据结构

两类事件的字段完全不同，但服务端希望收到同一种结构。归一化层要做的就是把差异抹平：

```typescript
interface ErrorPayload {
  type: 'script_error' | 'promise_error' | 'resource_error'
  message: string
  stack: string
  source: string
  lineno: number
  colno: number
  url: string
  timestamp: number
}

function normalizeErrorEvent(event: ErrorEvent): ErrorPayload {
  return {
    type: 'script_error',
    message: event.message || 'unknown',
    stack: event.error && event.error.stack ? event.error.stack : '',
    source: event.filename || '',
    lineno: event.lineno || 0,
    colno: event.colno || 0,
    url: location.href,
    timestamp: Date.now()
  }
}

function normalizeRejection(event: PromiseRejectionEvent): ErrorPayload {
  const reason = event.reason
  const isError = reason instanceof Error
  return {
    type: 'promise_error',
    message: isError ? reason.message : String(reason),
    stack: isError && reason.stack ? reason.stack : '',
    source: '',
    lineno: 0,
    colno: 0,
    url: location.href,
    timestamp: Date.now()
  }
}
```

归一化的价值在服务端体现得最明显。如果两种事件各自一套字段，聚合时要写两套 SQL，看板要做两套图表。统一成 `ErrorPayload` 之后，去重、分组、告警全部只写一遍。

一条错误从发生到入库的完整路径如下：

```mermaid
flowchart TD
    A["业务代码抛错"] --> B{"同步还是异步"}
    B -->|同步 throw| C["ErrorEvent"]
    B -->|Promise reject 无 catch| D["PromiseRejectionEvent"]
    B -->|资源 src 失败| E["元素上的 error 事件"]
    C --> F["捕获阶段监听 error"]
    E --> F
    D --> G["监听 unhandledrejection"]
    F -->|"target 是元素，资源错误"| R["reportResourceError 用 tag 与 url 组装"]
    F -->|"target 是 window，脚本错误"| H["normalizeErrorEvent"]
    R --> J["统一 ErrorPayload"]
    G --> I["normalizeRejection"]
    H --> J["统一 ErrorPayload"]
    I --> J
    J --> K["堆栈指纹去重"]
    K --> L["入队并限流"]
    L --> M["transport.send 上报"]
    M --> N["服务端聚合为 issue"]
```

图里资源错误在 `reportResourceError` 就分流走了，不进 `normalizeErrorEvent`。原因是资源错误虽然也走 `error` 事件，但拿到的不是 `ErrorEvent`：`message` 往往是 `undefined`，`instanceof ErrorEvent` 为 `false`，能用的只有 `target` 上的 `tagName` 与 `src`/`href`。按 `ErrorEvent` 的字段去读它，只会得到一堆 undefined。

`type` 字段必须保留，不能为了统一而丢掉来源。脚本错误与 Promise 错误的排查路径完全不同：前者要看哪一行代码，后者要看哪个接口或哪个异步调用没有 `catch`。

## 用事件名数组枚举，替代两段复制粘贴

这里有一个很实用的重构动作。最初是两段独立代码：

```typescript
window.addEventListener('error', report)
window.addEventListener('unhandledrejection', report)
```

后来改成数组枚举：

```typescript
const ERROR_EVENTS = ['error', 'unhandledrejection'] as const

ERROR_EVENTS.forEach(name => {
  window.addEventListener(name, report)
})
```

这个改动的收益不只是少写一行。它把“要监听哪些错误类型”变成了一个可以被检视的常量。以后要加 `securitypolicyviolation` 或者 `unhandledrejection` 的替代事件，只需要往数组里加一项。

更重要的收益是顺序可控。数组的遍历顺序就是注册顺序，两条监听器之间的相对位置变成显式的，不会被后来的人随手插一行打乱。

另一个值得再往前推一步的说法是：枚举的不只是事件名，还应该是处理策略。真实项目里 `error` 与 `unhandledrejection` 的归一化逻辑不同，所以数组里存的应该是 `{ name, normalize }` 这样的配置：

```typescript
const HANDLERS = [
  { name: 'error', normalize: normalizeErrorEvent },
  { name: 'unhandledrejection', normalize: normalizeRejection }
] as const
```

这样新增一种错误类型时，注册与归一化一起完成，不会出现“注册了但忘了转换字段”的半成品。

## 跨端：写死 `window` 就没有 Node 版本

监控 SDK 通常要同时支持浏览器与 Node。如果错误捕获模块里直接写 `window.addEventListener`，这个包在 Node 里一 `import` 就会抛 `ReferenceError`。

一个尖锐的追问是：如果默认就把 `window` 写死了，还谈什么跨平台。解法是抽一个全局对象：

```typescript
export const globalObject: typeof globalThis =
  typeof window !== 'undefined' ? window : globalThis
```

但只抽全局对象还不够。Node 的 `globalThis` 不是事件目标，上面没有 `addEventListener`（Node 只提供 `EventTarget` 与 `Event` 类，`globalThis` 本身不继承 `EventTarget`），所以在 Node 里直接 `globalObject.addEventListener(...)` 会抛 `TypeError: globalObject.addEventListener is not a function`。必须在运行时判空并降级到进程级事件：

```typescript
const hasDOMEvents = typeof globalObject.addEventListener === 'function'

if (hasDOMEvents) {
  globalObject.addEventListener('error', handler)
  globalObject.addEventListener('unhandledrejection', handler)
} else {
  // Node 没有事件目标，只能挂进程级事件，再包成浏览器事件的最小形状
  process.on('uncaughtException', err => handler(toErrorEventLike(err)))
  process.on('unhandledRejection', reason => handler(toRejectionEventLike(reason)))
}
```

这里的 `toErrorEventLike` 与 `toRejectionEventLike` 是极薄的适配器，只补归一化函数真正会读的字段：前者返回 `{ message, filename: '', lineno: 0, colno: 0, error }`，后者返回 `{ reason }`。这样两个 `normalize` 函数不用感知宿主差异。

由此有三个细节。第一，判断条件要用 `typeof window !== 'undefined'`，不能写 `window !== undefined`，后者在 `window` 未声明时会直接抛 `ReferenceError`。第二，Node 的全局对象是 `globalThis`，Node 12 起提供；更老的版本只有 `global`，直接引用 `globalThis` 会 `ReferenceError`，确实要兼容就得写成 `typeof global !== 'undefined' ? global : globalThis`。第三，能不能调 `addEventListener` 是另一个维度，必须单独探测，不能从「全局对象存在」推出来。

`globalThis` 是 ES2020 引入的标准，Node 12 及以上与所有现代浏览器都支持，所以在这些环境里不需要再写 `self || global || window` 那一串兜底。在 Node 里直接 `node -p "globalThis === global"` 就能确认它指向全局对象。

## 采集代码的自保护

这是最容易被忽略的一节。监控 SDK 的代码跑在业务页面里，它自己抛出的错误会变成业务错误，被自己的监听器捕获，然后再次上报，形成循环。

三层保护是必须的。

第一层，监听器内部整体包 `try/catch`：

```typescript
function safeReport(fn: () => void) {
  try {
    fn()
  } catch (e) {
    // 采集失败一律吞掉，绝不冒泡到业务
  }
}
```

第二层，归一化时对不确定类型做防御。`event.error` 可能是 `null`，`event.reason` 可能是任意值，读属性前必须判断。

第三层，发送环节隔离。`transport.send` 返回 Promise，如果调用方 `await` 了它并且它 reject，就会产生一个新的未处理 Promise 错误，又被自己捕获。所以发送必须显式接住：

```typescript
transport.send(payload).catch(() => {})
```

SDK 的核心目标之一是稳定性，包括弱网和异常处理，这句话落到代码上就是这三层：不抛、不崩、不循环。

## 重复上报的三个来源

错误采集上线后最常见的抱怨是“同一条错误报了三次”。来源有三个，都能定位。

第一个来源是同一条错误被两条通道各报一次。先要排除一个常见误解：`async` 函数内部 `throw` 只产出 rejected Promise，浏览器派发的只有 `unhandledrejection` 一条事件，不会再额外触发 `error` 事件，所以它本身不会造成双份记录。真正的双份来自别处：业务方自己也挂了一份监听并上报、同一个 Promise 链上多个源同时失败（`Promise.all` 里几个请求一起 reject 就是典型）、或者测试与工具里手动 `dispatchEvent` 造了一次。解法的判据是时间窗口加堆栈指纹：同一 `stack` 在 100ms 内只上报一次。

第二个来源是资源错误被重复监听。`window` 上挂了捕获监听，业务方又在元素上挂了 `onerror`，两边都上报。解法是只保留一处上报点，业务侧的 `onerror` 只做降级展示，不上报。

第三个来源是监听器被重复注册。微前端场景下子应用反复挂载卸载，如果卸载时没有 `removeEventListener`，监听器会越积越多。解法是注册时保存回调引用，卸载时把同一个引用传回去；或者用 `WeakMap` 按命名空间记录。

成熟平台会把同一个错误合并成一个 issue，并统计出现次数。这是服务端的能力，客户端要做的是不要制造假的「次数」。同一条错误报三次，服务端的趋势图就会被污染。

## API 速览

| 名称 | 作用 | 关键点 |
|---|---|---|
| `window.addEventListener('error', fn)` | 监听脚本错误 | 拿 `ErrorEvent`，含 `error.stack` |
| `window.addEventListener('error', fn, true)` | 监听资源错误 | 必须捕获阶段，靠 `target` 判断元素 |
| `window.onerror = fn` | 赋值式监听 | 独占，会被覆盖，不推荐 |
| `window.addEventListener('unhandledrejection', fn)` | 监听未处理的 Promise 拒绝 | 读 `event.reason`，类型不确定 |
| `PromiseRejectionEvent.preventDefault()` | 阻止控制台打印 | 不阻止上报，只影响默认行为 |
| `event.target` | 出错目标 | 资源错误时指向元素，脚本错误时是 `window` |
| `ErrorEvent.error` | 错误对象 | 唯一含完整堆栈的字段 |
| `globalThis` | 跨端全局对象 | 浏览器与 Node 都指向全局 |
| `removeEventListener` | 卸载监听 | 微前端场景必须调用 |

## Demo 简单示例

下面这段代码可以粘到任意页面的控制台里跑，观察两类错误的捕获差异：

```javascript
const payloads = []

function normalizeScript(event) {
  return {
    type: 'script_error',
    message: event.message,
    stack: event.error ? event.error.stack : '',
    source: event.filename,
    lineno: event.lineno,
    colno: event.colno
  }
}

function normalizeRejection(event) {
  const reason = event.reason
  return {
    type: 'promise_error',
    message: reason instanceof Error ? reason.message : String(reason),
    stack: reason instanceof Error ? reason.stack : ''
  }
}

const HANDLERS = [
  { name: 'error', normalize: normalizeScript },
  { name: 'unhandledrejection', normalize: normalizeRejection }
]

HANDLERS.forEach(({ name, normalize }) => {
  window.addEventListener(
    name,
    event => {
      try {
        payloads.push(normalize(event))
        console.log('captured:', JSON.stringify(payloads[payloads.length - 1]))
      } catch (e) {
        console.warn('report failed', e)
      }
    },
    true
  )
})

// 触发脚本错误
setTimeout(() => {
  notDefinedFunction()
}, 100)

// 触发 Promise 错误
setTimeout(() => {
  Promise.reject(new Error('async boom'))
}, 200)

// 验证 catch 之后不再触发
setTimeout(() => {
  Promise.reject(new Error('handled')).catch(() => {})
}, 300)
```

三条输出里只有两条记录。第三条被 `catch` 处理掉，不会触发全局事件，这正是“监控只抓漏网之鱼”的证明。

接着把 `true` 去掉，再插一个必然 404 的图片，观察资源错误是否还被捕获。再故意在 `normalizeScript` 里读 `event.error.stack`（不判空），观察采集代码自己抛错时，外层 `try/catch` 是否兜住了它。

## 项目难点与解决方案

**难点一：监听时机与初始化顺序冲突。**

现状是 SDK 往往需要先拉配置、再初始化，错误监听被排到了异步之后，页面早期的错误全部漏掉。原因是初始化流程被写成了 `async`，而错误监听必须同步。解法是把监听注册拆成两步：进入页面立即同步注册一个极简的收集器，只把事件堆进数组；配置就绪后再把数组里的记录补发出去。这样既不阻塞初始化，也不漏早期错误。

**难点二：资源错误与脚本错误的判定不稳。**

现状是靠 `event.target` 判断，但有些浏览器在脚本错误时 `target` 也是 `window`，在资源错误时 `target` 可能是 `document`。原因是规范对 `target` 的约束不够严格。解法是双重判定：先看 `event instanceof ErrorEvent` 且 `error` 存在，判为脚本错误；否则看 `target.tagName` 是否在 `img`、`script`、`link`、`video` 白名单里，判为资源错误；两者都不满足就丢弃，宁可少报也不误报。

**难点三：错误风暴把上报通道打满。**

现状是一个循环里报错，一秒钟产生上千条记录，上报请求把带宽占满，页面更卡，错误更多。原因是客户端没有限流。解法是三层限流：同一堆栈指纹在时间窗口内只报一次；每分钟总条数设上限，超出的只计数不报详情；页面隐藏时把队列压缩成一条汇总。上报要有队列，队列的意义就在这里。

**难点四：跨域脚本的错误信息被抹平。**

现状是 CDN 上的脚本报错，`message` 只有 `Script error.`，`stack` 为空，等于什么都拿不到。原因是浏览器的跨域错误保护，需要脚本响应头带 `Access-Control-Allow-Origin` 且 `<script>` 标签带 `crossorigin` 属性。解法是两件事一起做：静态资源服务加 CORS 头，HTML 里的脚本标签加 `crossorigin="anonymous"`。缺一件都不生效，这也是最常见的排查误区。

## 面试考点精讲

### 题目1：`window.onerror` 与 `addEventListener('error')` 该怎么选

**【标准答案】**
> 生产环境用 `addEventListener`。赋值式监听会被覆盖、拿不到事件对象、不支持捕获阶段，资源错误根本收不到。

① **覆盖问题**：`window.onerror` 是独占属性，后赋值的会覆盖先赋值的。业务方自己写了一个，SDK 的就失效了。`addEventListener` 是叠加的，多个监听器按注册顺序执行，互不影响。

② **事件对象差异**：赋值式只能拿到 `message`、`source`、`lineno`、`colno`、`error` 五个参数，拿不到 `event.target`，因此无法区分脚本错误与资源错误。`addEventListener` 拿到完整的 `ErrorEvent`，可以判断错误来源。

③ **捕获阶段**：资源加载失败的 `error` 事件不冒泡，只在元素自身触发。`addEventListener('error', fn, true)` 的第三个参数开启捕获，事件从 `window` 向下传递时才能被收到。赋值式监听没有捕获阶段的概念，收不到这类错误。

④ **代价与取舍**：`addEventListener` 需要自己管理卸载，注册时把回调引用存下来，微前端子应用卸载时把同一个引用传给 `removeEventListener`，否则会重复上报。赋值式只需要置 `null`，看起来简单，但代价是上面三个能力全部丢失。之所以仍然推荐前者，是因为监控 SDK 必须在别人的页面里与业务代码共存，独占式监听天然不适合。

**【机制串联】**
页面执行抛错 → 浏览器生成 `ErrorEvent` → 捕获阶段从 `window` 向下传递 → `addEventListener` 的捕获监听收到 → 判断 `target` 是元素还是 `window` → 分别走资源错误或脚本错误的归一化 → 进入上报队列。

**【场景延伸】**
- 业务方已经写了 `window.onerror`，SDK 还能工作吗。答：能，两者互不干扰，但要注意顺序，业务的监听如果返回 `true` 会阻止默认打印，不影响事件派发。
- 微前端子应用反复挂载。答：子应用卸载时必须 `removeEventListener`，否则每挂载一次就多一个监听器，错误会被上报多次。

**【追问】**
- 为什么赋值式监听返回 `true` 会阻止控制台打印。答：返回 `true` 表示错误已处理，浏览器不再执行默认的打印行为，监控 SDK 不应该返回 `true`。
- 捕获阶段的监听会影响性能吗。答：几乎没有影响，它只多一次从根到目标的传递，真正影响性能的是监听器内部的处理逻辑，所以回调里要尽量轻。

**【易错】** 以为 `window.onerror` 能收到所有错误。它收不到资源错误，也会被后续赋值覆盖，更不能在捕获阶段工作，三个限制任意一个都足以让它不适合生产。

### 题目2：`unhandledrejection` 能捕获什么，为什么 `catch` 过的 Promise 不触发

**【标准答案】**
> 它只捕获 rejected 且没有任何处理器的 Promise。一旦调用 `catch` 或传入第二个回调，错误就被认为已处理，全局事件不再派发。

① **触发条件**：Promise 进入 rejected 状态后，如果在当前微任务队列清空时仍然没有挂上拒绝处理器，浏览器就派发 `unhandledrejection`。判定的时机是微任务末尾，不是 reject 的那一刻，所以同步链上补 `catch` 还来得及。

② **`reason` 的类型不确定**：`event.reason` 可能是 `Error`、字符串、数字甚至 `undefined`。上报前必须用 `reason instanceof Error` 判断，否则读 `reason.message` 会让采集代码自己抛 `TypeError`，形成二次错误。

③ **`promise` 字段不能上报**：它指向被拒绝的 Promise 对象，无法序列化，也没有排查价值。阻止控制台打印 `Uncaught (in promise)` 是直接调事件上的 `event.preventDefault()`，与 `promise` 字段无关；`promise` 只在需要时用来手动补一个 `catch`，把这条拒绝标记成已处理。

④ **代价与取舍**：全局监听只能拿到漏网的错误，已经被业务 `catch` 的错误不会上报。这看起来是漏报，实际是正确行为：业务已经处理过的错误再上报一次，会让错误率虚高。之所以不改成在 `Promise.prototype.then` 上做拦截来捕获全部，是因为那会侵入全局原型，影响所有 Promise 的性能与行为，风险远大于收益。

**【机制串联】**
`Promise.reject(err)` → 进入 rejected 状态 → 微任务队列清空时检查是否有拒绝处理器 → 没有则派发 `unhandledrejection` → 监听器读 `event.reason` → 判断是否 `Error` 实例 → 归一化成 `promise_error` → 入队上报。

**【场景延伸】**
- 接口请求失败但没有 `catch`。答：这正是最常见的来源，上报里要带上 `url` 与请求参数摘要，否则只有一句 `Request failed` 无法定位。
- 使用了 `Promise.all`，其中一个失败。答：`Promise.all` 会立即 reject，如果外层没有 `catch`，同样触发全局事件，堆栈指向的是 `all` 而不是具体的失败项，需要在业务侧补 `catch` 记录明细。

**【追问】**
- 调了 `preventDefault` 还会上报吗。答：会，`preventDefault` 只阻止控制台默认打印，不影响监听器继续执行。
- `async` 函数内部 `throw` 会触发哪个事件。答：只触发 `unhandledrejection`。`async` 函数里的 `throw` 只是把返回的 Promise 置为 rejected，并不产生同步的 `error` 事件；只有当这个 Promise 无人处理时才派发 `unhandledrejection`，所以一条 `async` 抛错只对应一条记录，不需要为它专门准备去重。

**【易错】** 以为 `unhandledrejection` 能捕获所有 Promise 错误。它只抓没人管的那些，`catch` 过的错误永远不会出现在这里，这不是漏报而是语义。

### 题目3：监控 SDK 自己的采集代码抛错会怎样，如何避免

**【标准答案】**
> 会被自己的监听器捕获，再上报一次，形成循环；极端情况下还会打断业务代码。三层防护是必须的：回调内 `try/catch`、发送 Promise 显式 `catch`、字段读取前判空。

① **循环的形成**：错误监听器内部抛错 → 触发新的 `error` 事件 → 监听器再次执行 → 再次抛错。浏览器不会无限循环，但会产生多条重复记录，把错误率与告警打爆。

② **发送环节的隐患**：`transport.send` 返回 Promise，如果内部实现是 `async` 且网络失败时 reject，而调用方没有 `catch`，就会产生一个未处理的 Promise 拒绝，被 `unhandledrejection` 捕获，又回到循环的起点。

③ **字段读取的防御**：`event.error` 可能是 `null`，`event.reason` 可能是任意类型，`event.target` 可能没有 `tagName`。任何一处直接读属性都可能抛 `TypeError`。归一化函数必须对每个字段做兜底。

④ **代价与取舍**：全包裹 `try/catch` 会让采集失败的现场消失，排查时看不到原因。所以取舍是：生产环境吞掉，开发环境打印一条精简的警告，并且这条警告本身也要包在 `try` 里。之所以不把错误抛给业务，是因为监控的第一原则是不影响业务，第二原则是不因为监控自己坏掉而让业务跟着坏。

**【机制串联】**
监听器触发 → `safeReport` 包住整个处理逻辑 → 归一化时逐字段判空 → `transport.send` 返回 Promise 并 `.catch(() => {})` → 任何一环失败都在本地终止 → 不产生新的事件 → 循环被打断。

**【场景延伸】**
- 采集代码里用了一个新 API，老浏览器不支持。答：调用前做能力探测，探测不到直接 `return`，让这层采集静默失效，不影响其他采集。
- 上报接口返回 500，SDK 不断重试。答：重试要有上限与退避，且失败的 Promise 必须接住，否则重试本身会制造错误风暴。

**【追问】**
- 为什么不能在监听器里直接 `throw` 让上层处理。答：监听器是事件的最后一环，没有上层可以接，抛出去只会变成新的全局错误。
- 开发环境怎么打印又不干扰业务。答：用 `console.warn` 而不是 `console.error`，且只在非生产环境输出，避免被业务的错误收集再次捕获。

**【易错】** 只在最外层包一个 `try/catch` 就以为安全。异步回调、Promise 链、事件监听里的错误都不在同步 `try` 的作用域内，必须逐段处理。

## 参考文档

**标准与规范**

- MDN `Window: error event`：https://developer.mozilla.org/zh-CN/docs/Web/API/Window/error_event
- MDN `ErrorEvent`：https://developer.mozilla.org/zh-CN/docs/Web/API/ErrorEvent
- MDN `Window: unhandledrejection event`：https://developer.mozilla.org/zh-CN/docs/Web/API/Window/unhandledrejection_event
- MDN `PromiseRejectionEvent`：https://developer.mozilla.org/zh-CN/docs/Web/API/PromiseRejectionEvent
- HTML 规范中事件捕获与冒泡：https://dom.spec.whatwg.org/#dom-event-eventphase

**跨域与安全**

- MDN `crossorigin` 属性：https://developer.mozilla.org/zh-CN/docs/Web/HTML/Attributes/crossorigin
- 跨域脚本错误信息的规范说明：https://html.spec.whatwg.org/multipage/webappapis.html#runtime-script-errors

**工程实践**

- Sentry 全局错误处理说明：https://docs.sentry.io/platforms/javascript/configuration/integrations/globalhandlers/
- `globalThis` 提案与兼容性：https://caniuse.com/globalthis
- web-vitals 源码（错误与指标的边界参考）：https://github.com/GoogleChrome/web-vitals

## 总结

全局错误捕获看起来只有两个监听器，真正决定质量的是四件事。

监听必须在初始化时同步注册，任何 `await` 之后的注册都会漏掉早期错误。脚本错误用 `addEventListener('error')` 而不是赋值式监听，因为后者会被覆盖且拿不到事件对象。资源错误必须开捕获阶段，因为它的 `error` 事件不冒泡。Promise 错误走 `unhandledrejection`，只抓没有 `catch` 的那部分，`reason` 的类型必须先判断再读。

最后是一条容易被忽视的红线：采集代码自己不能抛错。回调内 `try/catch`、发送 Promise 显式接住、字段读取前判空，三层缺一层就可能把监控变成新的故障源。
