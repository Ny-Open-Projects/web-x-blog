# 深入前端: 监控平台-SDK分层门面与集成契约的未闭合处

> 读 `packages/core` 与 `packages/browser` 的全部源码：为什么采集能力放在第三个包而核心包只有一个 `send` 方法、`Integration` 基类的 `transport` 字段为什么救不了子类、`Errors` 的构造函数与 `Monitoring.init` 之间差在哪一步、上报通道缺 `keepalive` 会在什么时刻丢数据，以及一套「教学骨架」的契约该怎么收口。

## 纲要

- 问题背景：采集逻辑写完了，为什么还要分三层
- 三个包的分层与依赖方向
- `Transport` 接口只留一个方法
- `Monitoring` 的职责边界
  - 构造与 `init` 的两段式
  - `integrations` 的遍历注册
- `Integration` 基类和它的空转 `callback`
- `IIntegration` 与 `Errors` 的契约缺口
  - 参数被忽略的那一步
  - `undefined` 上的 `send`
- `Errors` 的三处实现问题
  - `window.onerror` 覆盖式赋值
  - `source` 被当成 `message`
  - `onunhandledrejection` 的 `reason` 类型不定
- `BrowserTransport` 的可靠性缺口
- `captures` 的三个空函数与调用即副作用
- 契约收口的四个动作
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：采集逻辑写完了，为什么还要分三层

监控 SDK 的采集部分看起来已经很完整：六个指标的采集函数都在 `browser-utils` 里，各自独立，互不依赖。如果只考虑浏览器环境，把这些函数直接暴露出去就够了。

问题在于「只考虑浏览器环境」这个前提不成立。同一个数据模型要能跑在 Node 服务端、小程序、React Native 上，而这几类宿主唯一共通的东西只有一件事：把一段 JSON 发出去。

分层的动机来自这个唯一共通点。`core` 定义「怎么发」的契约（`Transport`），`browser` 提供浏览器实现（`fetch`），`browser-utils` 提供采集逻辑（六个指标）。依赖方向是浏览器实现依赖契约，采集逻辑依赖契约，契约本身不依赖任何宿主。

这篇要审的是这套分层的实现质量。结论先说：分层方向是对的，但契约在两个地方没有闭合，其中一处会让错误采集在运行时直接抛错。

## 三个包的分层与依赖方向

```mermaid
flowchart TB
    subgraph browser-utils 采集层
        M1[onTTFB / onLCP / onCLS]
        M2[onFID / onINP / onFCP]
        M3[observe / bindReporter / initMetric]
    end
    subgraph browser 宿主实现层
        B1[init 门面]
        B2[BrowserTransport]
        B3[Errors]
        B4[browserTracingIntegration]
    end
    subgraph core 契约层
        C1[MonitorOptions]
        C2[IIntegration / Integration]
        C3[Transport 接口]
        C4[captures 空实现]
    end
    B1 --> B2
    B1 --> C1
    B2 -.实现.-> C3
    B3 -.实现.-> C3
    B3 --> B2
    B4 --> C4
    B1 --> M1
```

依赖方向只有一条：外层依赖内层，内层不知道外层存在。`core` 里没有任何 `window`、`document`、`fetch` 的引用，这一点在 `transport/index.ts` 里体现得最直接，整个文件只有一个接口声明。

但 `browser` 对 `core` 的依赖有两处是**方向正确、实现错位**的：`Errors` 实现了 `Transport` 的使用方，却没有从 `Monitoring` 拿到 transport；`browserTracingIntegration` 调用了 `core` 里的空函数。

## `Transport` 接口只留一个方法

```typescript
export interface Transport {
    send(data: Record<string, unknown>): void
}
```

只有一个方法，参数是「键为字符串、值未知」的对象，返回 `void`。

三个设计决策值得说明。

第一，返回 `void` 而不是 `Promise`。上报是「尽力而为」，调用方不需要知道结果，也不需要等。如果返回 `Promise`，所有调用点都得处理 rejection，否则产生未处理的拒绝，反而污染错误采集。

第二，参数类型是 `Record<string, unknown>`。这比 `object` 精确（可索引），比具体 schema 宽松（不同事件类型字段不同）。`unknown` 而不是 `any` 是刻意的：实现方要用字段时必须先收窄类型，避免随手取值。

第三，接口里没有 `flush`、`close`、`setDsn` 之类的生命周期方法。这是当前实现最明显的短板，后面「可靠性缺口」一节会展开：没有 `flush`，页面关闭时的批量数据没有机会发出。

## `Monitoring` 的职责边界

```typescript
export class Monitoring {
    private transport: Transport | null = null

    constructor(private options: MonitoringOptions) {}

    init(transport: Transport) {
        this.transport = transport
        this.options.integrations.forEach(integration => {
            integration.init(transport)
        })
    }

    reportMessage(message: string) {
        this.transport?.send({ type: 'message', message })
    }

    reportEvent(event: unknown) {
        this.transport?.send({ type: 'event', event })
    }
}
```

### 构造与 `init` 的两段式

`constructor` 只存配置，`init` 才装配 transport。两段式的好处是可以在 `init` 之前做环境判断（服务端不传 transport 就等于关闭上报），坏处是「已构造未初始化」是一个合法但不可用的状态。

`reportMessage` 与 `reportEvent` 用可选链 `this.transport?.send` 处理未初始化状态。这意味着未初始化时调用上报方法不会报错，只是什么也不发生。这是一个静默失败，与它配套的应该有「是否已初始化」的查询接口，但类里没有。

### `integrations` 的遍历注册

`init` 里对每个 integration 调用 `init(transport)`，把 transport 注入进去。这是典型的依赖注入，`Monitoring` 不知道任何具体 integration 的存在。

这里有个细节：`forEach` 没有 `try/catch`。任何一个 integration 的 `init` 抛错，后面的 integration 全部不会被初始化，`this.transport` 虽然已经赋值，但整体处于半初始化状态。

对监控 SDK 来说，单个插件初始化失败不应该影响其它插件。正确写法是逐个包 `try/catch`，把失败的那一个记下来但不中断循环。当前代码没有这层保护。

## `Integration` 基类和它的空转 `callback`

```typescript
export interface IIntegration {
    init(transport: Transport): void
}

export class Integration implements IIntegration {
    constructor(private callback: () => void) {}

    transport: Transport | null = null

    init(transport: Transport) {
        this.transport = transport
    }
}
```

`Integration` 类做了三件事：接收一个 `callback`，声明一个 `transport` 字段，实现 `init` 把 transport 存下来。

问题在第一个：`callback` 是 `private` 的，而且从未被读取。构造时传进来的函数没有任何地方调用它。这是一个纯粹的无效参数，`new Integration(() => {})` 与 `new Integration(() => console.log('x'))` 行为完全一样。

`transport` 字段的设计意图是「基类帮子类存好 transport，子类直接用」。但子类如果不 `extends Integration`（`Errors` 就没有），这个字段完全用不上。

这是一个典型的「基类做了一半」：它假设子类会继承，而实际子类没有继承；它假设 callback 会被调用，而实际没有任何调用点。

## `IIntegration` 与 `Errors` 的契约缺口

```typescript
export class Errors {
    constructor(private transport: Transport) {}

    init() {
        window.onerror = (message, source) => {
            this.transport.send({
                type: message,
                message: source,
                path: window.location.pathname,
            })
        }
        // ...
    }
}
```

```mermaid
sequenceDiagram
    participant U as 业务代码
    participant I as init 门面
    participant Mo as Monitoring
    participant E as Errors
    U->>I: init({ dsn, integrations: [new Errors()] })
    I->>I: new BrowserTransport(dsn)
    I->>Mo: new Monitoring({ dsn, integrations })
    I->>Mo: monitoring.init(transport)
    Mo->>E: integration.init(transport)
    Note over E: init 无形参<br/>transport 被丢弃
    E->>E: this.transport 仍是 undefined
    U->>E: 触发 window.onerror
    E->>E: undefined.send(...) 抛 TypeError
```

### 参数被忽略的那一步

`IIntegration.init` 要求接收 `transport`，`Errors.init` 声明为空参数。TypeScript 允许这种赋值：函数参数少可以赋给参数多的签名（参数逆变在 `strictFunctionTypes` 下对方法仍然宽松）。这条缺口是真的，但它的后果要分两步看，不能一步推到「照着示例接入就必然崩溃」。

第一步，`Errors` 的构造签名是 `constructor(private transport: Transport)`，参数必填。在 `.ts` 文件里写 `new Errors()`，编译期就会被拦下：`TS2554: Expected 1 arguments, but got 0`。所以「编译能过、运行才炸」这条链子断在构造函数这里。真正会踩到运行期的是两类调用方：用 JS 直接消费这套包、或者关掉类型检查的接入方；以及把构造参数改成可选（`transport?: Transport`）之后的版本——那才会出现「参数静默丢弃」。

第二步，才是 `init` 签名宽窄的问题：`Monitoring.init` 把 transport 传进去，`Errors.init` 忽略它，继续用构造函数里存的 `this.transport`。构造时给了 transport 就一切正常，没给就是 `undefined`。

`browser/src/index.ts` 的用法示例写的是：

```
integrations: [new Errors(), new Metrics()],
```

类型检查生效时这一行编译不过；在 JS 消费者手里它能跑起来，但 `this.transport` 是 `undefined`。第一次错误发生时，`this.transport.send(...)` 抛 `TypeError: Cannot read properties of undefined`。

这个 `TypeError` 抛在 `window.onerror` 的处理函数里，后果有三层：这条错误数据本身没发出去，控制台多一条未捕获异常，页面原有的错误处理链路被打断。它并不必然引发递归——Chrome 实测里，处理函数内抛错只跑一次，不会额外分发 `error` 事件；是否再分发取决于引擎，不能当成「递归到栈溢出、控制台被刷满」的确定结论。

结论仍然成立，只是范围要说准：这是一处**契约未闭合**。`implements IIntegration` 能把它变成编译期错误，构造参数保持必填能让 TS 消费者免于踩坑；留给 JS 消费者与关掉类型检查的接入方的，是运行期的一次静默丢弃加一条 `TypeError`。

### `undefined` 上的 `send`

即使把 `new Errors()` 改成 `new Errors(transport)`，还有第二个问题：业务代码拿不到 transport。`init` 门面里 `new BrowserTransport(options.dsn)` 是局部变量，只传给了 `monitoring.init(transport)`，没有暴露出来。

也就是说，接入方要构造 `Errors`，必须在门面之外自己再 `new BrowserTransport(dsn)` 一次，产生两个 transport 实例。两个实例指向同一个 DSN，功能上能用，但批量、重试、离线缓存这类有状态的实现会各自维护一份队列，统计口径就乱了。

正确做法是把 `Transport` 从 `Monitoring` 暴露出来（`getTransport()`），或者在 `init` 门面里先创建 transport、再创建 integrations、最后统一注入。

## `Errors` 的三处实现问题

### `window.onerror` 覆盖式赋值

```typescript
window.onerror = (message, source /* , lineno, colno, error */) => { ... }
```

直接给 `window.onerror` 赋值有三个后果。

第一，覆盖了业务代码已经设置的 `onerror`。业务方如果用它做自己的错误兜底或埋点，接入 SDK 后就失效了，且没有任何提示。

第二，只保留一个处理函数。后续接入的第二个 SDK 会把这里覆盖掉，谁的代码后执行谁生效。

第三，拿不到 `error` 对象。注释里把 `lineno`、`colno`、`error` 三个参数注释掉了，说明作者知道有它们但没用。`error` 对象是 `Error` 实例，带 `stack` 与非标准字段，是错误分析最有价值的部分。丢掉它，上报出去的数据只有 `message` 与 `source`。

正确写法是 `addEventListener('error', handler)`：不覆盖既有处理函数，能拿到完整的事件对象，也能同时挂多个。

顺带一个语义差异：`addEventListener('error')` 能捕获资源加载失败（`<img>`、`<script>` 的 error 不冒泡，但在捕获阶段能拦到），`window.onerror` 拿不到资源错误。如果目标是「所有前端错误」，必须用事件监听。

### `source` 被当成 `message`

```typescript
this.transport.send({
    type: message,
    message: source,
    path: window.location.pathname,
})
```

`window.onerror` 的第一个参数是错误消息，第二个是出错脚本的 URL。这里把 `type` 设为错误消息，把 `message` 设为脚本 URL，两个字段的语义都错位了。

后端建表语句里 `base_monitor_storage` 的注释写的是「`event_type` 事件类型」与「`message` 消息内容」，按这个 schema 存储后，`event_type` 里是长句子，`message` 里是 `https://...` 开头的 URL。任何基于 `event_type` 做分组的查询都会得到一堆不同的字符串，无法聚合。

这类字段错位在监控系统里代价很高：数据存进去了，看起来也「有数据」，但所有聚合口径都要按新语义重写。

### `onunhandledrejection` 的 `reason` 类型不定

```typescript
window.onunhandledrejection = event => {
    this.transport.send({
        type: 'unhandledrejection',
        message: event.reason,
        path: window.location.pathname,
    })
}
```

`event.reason` 的类型是 `any`，规范上可以是任何被 reject 的值：`Error` 实例、字符串、数字、`undefined`、一个普通对象，甚至有循环引用的对象。

直接放进 `message` 字段再 `JSON.stringify`，会遇到三种情况：

- `reason` 是 `Error`：`JSON.stringify` 只序列化可枚举自有属性，`message` 与 `stack` 都不在，结果是 `{}`。
- `reason` 是循环引用对象：`JSON.stringify` 抛 `TypeError`，整个上报失败。
- `reason` 是 `undefined`：字段被序列化成 `undefined` 后从对象里消失，后端收到的 JSON 里没有 `message` 键。

三种情况不是一回事：前两种是数据悄悄失真，循环引用那一种会在 `JSON.stringify` 处抛 `TypeError`，异常从 `onunhandledrejection` 处理函数里逸出，变成一条未捕获异常（走 `error` 事件），不是「又一次未处理拒绝」。这是一条需要独立成篇的问题，本篇只记录结论：`reason` 必须经过一层归一化，不能直接进 JSON。

## `BrowserTransport` 的可靠性缺口

```typescript
export class BrowserTransport implements Transport {
    constructor(private dsn: string) {}

    send(data: Record<string, unknown>) {
        fetch(this.dsn, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        }).catch(err => console.error('Failed to send data', err))
    }
}
```

11 行，一个 `fetch`。作为教学骨架足够，作为生产实现缺四件事。

**缺 `keepalive`。** 页面卸载时（用户关标签、跳转外链），进行中的 `fetch` 会被浏览器取消。监控数据最需要发出的时刻恰恰是页面关闭前，而这里没有任何保障。`fetch(url, { keepalive: true })` 能让请求在页面销毁后继续完成，代价是请求体上限 64KB。

**缺批量。** 每次 `send` 一个请求。一个页面六个指标加若干错误，就是十几个请求。真实场景里错误可能几十上百条，请求数会压垮客户端与服务端。

**缺重试。** `.catch` 只打印日志，数据丢了就丢了。网络抖动、服务端 502 都会导致永久丢失。

**缺离线缓存。** 离线状态下 `fetch` 直接失败，用户恢复网络后这批数据不会补发。

这四点不是「代码写得不够好」，是教学骨架的定位：把重点放在「分层是否成立」上。但要清楚从骨架到生产需要补什么，否则会误以为接上就能用。

另外还有一处：`Content-Type: application/json` 会触发 CORS 预检（`OPTIONS`）。监控上报地址如果是跨域，每个请求都多一次往返。生产实现通常用 `text/plain` 或 `application/x-www-form-urlencoded` 规避预检，服务端按文本解析后自行 `JSON.parse`。

## `captures` 的三个空函数与调用即副作用

```typescript
export function captureException() {}

export function captureMessage(message: string) {}

export function captureEvent() {}
```

三个函数体全空，`captureMessage` 的参数连使用都没有，所以上面挂了一行 `eslint-disable-next-line @typescript-eslint/no-unused-vars`。

它们被 `browserTracingIntegration` 调用：

```typescript
export const browserTracingIntegration = () => {
    captureMessage('browserTracingIntegration')
    return {
        name: 'browserTracingIntegration',
        setupOnce() {
            captureConsoleIntegration()
        },
    }
}
```

这里有两个值得注意的点。

第一，`captureMessage` 在**调用 `browserTracingIntegration()` 的那一刻**执行，不在 `setupOnce` 里。也就是说，只要有人构造这个集成（还没注册到 `Monitoring`），就会产生一次副作用调用。虽然当前是空函数，无害，但这个时序是错误的：集成的副作用应该在 `init` 或 `setupOnce` 阶段发生。

第二，返回的对象有 `name` 和 `setupOnce` 两个字段，但 `IIntegration` 只要求 `init(transport)`。`setupOnce` 是上游 SDK 的约定，本项目的 `Monitoring.init` 不会调用它。所以 `captureConsoleIntegration()` 永远不会执行。

这两点合起来说明：这套骨架里存在两套互不兼容的集成协议，一套是本项目的 `init(transport)`，一套是上游风格的 `setupOnce()`。代码同时写了两套，实际只跑一套。

## 契约收口的四个动作

如果要把这套骨架往生产推进，四件事按优先级排列。

**第一，统一集成协议。** 让 `Errors` 实现 `IIntegration`，或者让 `Monitoring.init` 同时支持 `init` 与 `setupOnce`。前者更简单：把 `Errors` 的构造函数改成无参，`init(transport)` 接收并存储 transport。

```typescript
export class Errors implements IIntegration {
    private transport: Transport | null = null
    private installed = false

    init(transport: Transport) {
        this.transport = transport
        if (this.installed) return
        this.installed = true
        addEventListener('error', this.handleError, true)
        addEventListener('unhandledrejection', this.handleRejection)
    }
}
```

`installed` 标记是必需的：`Monitoring.init` 如果被调用两次，监听器会被挂两遍，同一个错误上报两份。

**第二，把 transport 暴露出去。** `Monitoring` 加一个 `getTransport()`，或者在门面里先建 transport 再注入 integrations，避免出现两个实例。

**第三，`init` 循环加隔离。** 单个集成初始化失败不影响其它集成，失败信息自己上报（用已成功的 transport）。

**第四，`send` 补 `keepalive` 与批量的最小版本。** 即使不做完整队列，至少加 `keepalive: true` 与一个「页面隐藏时立即发送」的 `flush`，这两条能挽回绝大部分页面关闭时的数据。

## API 速览

| 名称 | 包 / 文件 | 签名 | 作用 | 关键细节 |
|---|---|---|---|---|
| `Transport` | `core/src/transport` | `interface { send(data: Record<string, unknown>): void }` | 上报契约 | 单方法、返回 void |
| `IIntegration` | `core/src/types.ts` | `interface { init(transport: Transport): void }` | 集成契约 | 唯一要求的成员是 init |
| `Integration` | `core/src/types.ts` | `class` | 基类 | `callback` 从未被调用 |
| `MonitoringOptions` | `core/src/types.ts` | `{ dsn: string; integrations: Integration[] }` | 初始化配置 | `integrations` 是具体类数组 |
| `Monitoring` | `core/src/baseClient.ts` | `class` | 门面 | `init` 遍历注入 transport |
| `captureException` | `core/src/captures.ts` | `() => void` | 空实现 | 无参数、无返回 |
| `captureMessage` | `core/src/captures.ts` | `(message: string) => void` | 空实现 | 参数未使用 |
| `captureEvent` | `core/src/captures.ts` | `() => void` | 空实现 | 无参数 |
| `BrowserTransport` | `browser/src/transport` | `class` | fetch 实现 | 无 keepalive、无批量 |
| `Errors` | `browser/src/tracing/errorsIntegration.ts` | `class` | 错误采集 | `init` 无形参 |
| `init` | `browser/src/index.ts` | `(options: { dsn, integrations }) => Monitoring` | 门面 | 返回 Monitoring，不返回 transport |
| `browserTracingIntegration` | `browser/src/tracing/browserTracingIntegration.ts` | `() => { name, setupOnce }` | 集成工厂 | `setupOnce` 无人调用 |

## Demo 简单示例

下面这段代码复现分层结构，并把「参数被忽略」这个缺陷做出来，可以直接在浏览器里跑，观察两种写法的差异。

```javascript
class MemoryTransport {
  constructor() { this.queue = []; }
  send(data) { this.queue.push(data); }
}

class Monitoring {
  constructor(options) {
    this.options = options;
    this.transport = null;
  }
  init(transport) {
    this.transport = transport;
    this.options.integrations.forEach(i => {
      try {
        i.init(transport);
      } catch (e) {
        console.error('integration init failed:', e);
      }
    });
  }
  reportMessage(message) { this.transport && this.transport.send({ type: 'message', message }); }
}

class BrokenErrors {
  constructor(transport) { this.transport = transport; }
  init() {
    addEventListener('error', ev => {
      this.transport.send({ type: 'error', message: ev.message });
    }, true);
  }
}

class FixedErrors {
  constructor() { this.transport = null; this.installed = false; }
  init(transport) {
    this.transport = transport;
    if (this.installed) return;
    this.installed = true;
    addEventListener('error', ev => {
      this.transport.send({ type: 'error', message: ev.message, source: ev.filename });
    }, true);
  }
}

const t1 = new MemoryTransport();
const m1 = new Monitoring({ dsn: 'x', integrations: [new BrokenErrors()] });
m1.init(t1);
setTimeout(() => { throw new Error('boom'); }, 0);

const t2 = new MemoryTransport();
const m2 = new Monitoring({ dsn: 'x', integrations: [new FixedErrors()] });
m2.init(t2);
setTimeout(() => console.log('fixed transport queue:', t2.queue), 500);
```

运行后控制台会出现一条 `Cannot read properties of undefined (reading send)`，来自 `BrokenErrors`。把 `new BrokenErrors()` 换成 `new FixedErrors()`，队列里会出现一条 `{ type: 'error', message: 'Uncaught Error: boom' }`。

## 项目难点与解决方案

**难点一：契约在编译期宽松，在运行期严格。**

`Errors.init()` 无形参可以赋值给 `init(transport: Transport): void`，TypeScript 不报错。这类「类型通过、运行报错」的缺口只能靠两种方式防：把 `init` 的第一个参数设为必需并且在实现里显式使用它，或者用 `implements IIntegration` 强制检查。后者更可靠：`implements` 会检查成员签名，可惜 `Errors` 没写。

**难点二：基类字段的设计与子类实际继承行为不一致。**

`Integration` 提供了 `transport` 字段，前提是子类 `extends`。当前唯一的子类用法（`Errors`）没有继承，基类的字段与 `callback` 全部落空。两个选择：要么强制继承，要么删掉基类只留接口。留一个没人用的基类，比不留更糟，因为它让读者以为有现成的注入机制。

**难点三：上报通道的可靠性要在架构层解决。**

`Transport` 接口只有 `send`，没有 `flush`。这意味着「把队列里的数据立刻发出去」这个动作在契约层就不存在，实现方想加也加不了（调用方没法触发）。补 `flush` 是接口变更，会影响所有实现，所以要在接入方还少的时候做。

**难点四：两套集成协议的并存。**

`IIntegration.init(transport)` 与上游风格的 `setupOnce()` 同时存在，`Monitoring` 只认前者。`browserTracingIntegration` 返回的对象带 `setupOnce`，注册进去后 `captureConsoleIntegration()` 永远不会执行。清理方式二选一：删掉 `setupOnce`，或让 `init` 在存在 `setupOnce` 时优先调用它。同时保留两套而不说明，是最差的选择。

## 面试考点精讲

### 题目一：监控 SDK 为什么要拆成 core 与宿主实现两层

**【标准答案】**
> 因为跨宿主真正共通的只有一件事：把一段 JSON 发出去。所以传输能力抽象成契约，采集与门面跟着契约走，宿主只提供 send 的实现。

① **共性与差异的切法**：`core` 定义 `Transport` 接口，只有 `send(data: Record<string, unknown>): void` 一个方法；`browser` 用 `fetch` 实现它；`browser-utils` 放六个指标的采集逻辑。`core` 里不出现 `window`、`document`、`fetch`，这是分层是否成立的判据。

② **依赖方向单一**：外层依赖内层，内层不知道外层存在。浏览器实现依赖契约，采集逻辑依赖契约，契约不依赖任何宿主。这样同一套 `Monitoring` 能跑在 Node、小程序、RN 上，换宿主的成本就是写一个新的 `send`。

③ **收益**：采集模块可以脱离宿主单测，因为 `observe`、`bindReporter` 这些只依赖浏览器性能 API；门面可以做环境判断，服务端不传 transport 就等于关闭上报。

④ **代价**：契约越薄，能力越少。`send` 返回 `void` 而不是 `Promise`，是刻意的选择，上报是尽力而为，返回 Promise 会逼所有调用点处理 rejection，未处理的拒绝反而污染错误采集。但也正因为只有 `send`，没有 `flush` 与 `close`，可靠性机制在契约层就没有位置，想补必须改接口。

**【机制串联】**
业务接入调 `init({ dsn, integrations })` → 门面 `new BrowserTransport(dsn)` → `new Monitoring(...)` → `monitoring.init(transport)` → 逐个 integration 注入 transport → 指标采集完成后调 `transport.send(data)` → 宿主实现决定怎么发。

**【场景延伸】**
- 要接 Node 服务端。答：写一个基于 `http` 或 `undici` 的 `Transport` 实现即可，采集与门面代码复用，不用改核心。
- 要在契约里加 `flush`。答：这是破坏性变更，所有实现都要跟着改，必须在接入方还少的时候做。

**【追问】**
- 为什么参数类型不用 `any`。答：`unknown` 逼实现方先收窄类型再取值，`any` 会让字段名写错也不报错。
- `Record<string, unknown>` 为什么比具体 schema 好。答：不同事件字段不同，固定 schema 会让每个新事件都改接口。

**【易错】** 把分层说成「为了代码整洁」。它解决的是多宿主复用与可测试性，整洁只是副产品。

### 题目二：`Errors.init()` 没有参数，为什么编译能过

**【标准答案】**
> TypeScript 允许参数更少的函数赋给参数更多的签名，调用时多出来的实参被直接忽略。所以编译通过，运行时 transport 被静默丢弃。

① **规则本身**：`IIntegration.init(transport: Transport): void` 要求一个参数，`Errors.init()` 零参数。往参数多的签名上赋参数少的函数是合法的，反过来才不合法。这条规则在方法类型上即使开了 `strictFunctionTypes` 也保持宽松。

② **运行后果**：`Monitoring.init` 把 transport 传进去，`Errors.init` 不接收，继续用构造函数里存的 `this.transport`。示例写法 `integrations: [new Errors(), new Metrics()]` 在 `.ts` 里会被 TS2554 拦下（构造参数必填），真正跑起来的是 JS 消费者或把构造参数改成可选之后的版本，此时 `this.transport` 是 `undefined`。

③ **触发路径**：第一次错误发生时，`window.onerror` 的处理函数执行 `this.transport.send(...)`，抛 `TypeError: Cannot read properties of undefined`。后果是这条错误数据丢失、控制台多一条未捕获异常、原有错误处理链路被打断；Chrome 实测处理函数内抛错不会再触发一次 `window.onerror`，所以别把它说成递归到栈溢出。

④ **为什么必须用 `implements` 兜**：`implements IIntegration` 会检查成员签名，参数不匹配直接编译报错；不写 `implements` 只是「结构上碰巧兼容」，类型系统不会替你拦。这个坑值得写进契约，是因为它在类型系统里只表现为一次宽松的结构兼容，而对没有类型检查的接入方，它是运行期才显形的丢弃。

**【机制串联】**
示例 `new Errors()` → 在 `.ts` 里被 TS2554 拦下，在 JS 消费者手里照跑 → `this.transport` 为 `undefined` → `Monitoring.init` 调 `integration.init(transport)` → `Errors.init` 无形参，丢弃实参 → 首次错误 `this.transport.send()` 抛 TypeError → 这条错误数据丢失，控制台留下一条未捕获异常。

**【场景延伸】**
- 改成 `new Errors(transport)` 能解决吗。答：能避免崩溃，但业务代码拿不到门面里那个 transport，只能自己再建一个，两个实例各维护队列，统计口径会乱。
- 怎么彻底修。答：`Errors` 改无参构造，`init(transport)` 接收并存储，同时加 `installed` 标记防重复挂监听。

**【追问】**
- 为什么这个坑在 TS 里编译期就拦住了。答：`Errors` 的构造参数必填，`new Errors()` 直接报 TS2554；被类型系统放过去的是 `init` 少参数那一步，两者要分开说。
- `installed` 标记为什么必需。答：`Monitoring.init` 被调两次会挂两遍监听，同一个错误上报两份。

**【易错】** 以为 TypeScript 会拦住参数不匹配。结构兼容是宽松的，不加 `implements` 就没有这项检查。

### 题目三：`window.onerror = fn` 和 `addEventListener('error', fn)` 差在哪

**【标准答案】**
> 赋值是覆盖式，只能保留一个处理函数，且拿不到 `error` 对象与资源错误；事件监听可以并存多个，能拿到完整事件对象，捕获阶段还能拦到资源加载失败。

① **覆盖问题**：直接写 `window.onerror = handler` 会顶掉业务方已有的处理函数，且没有任何提示。后续再接入第二个 SDK 会把这个覆盖掉，谁后执行谁生效，行为取决于接入顺序。

② **参数差异**：赋值形式拿到五个参数，第五个才是 `error` 对象；而示例代码里把 `lineno`、`colno`、`error` 注释掉了，只用了前两个。`error` 是真正带 `stack` 的实例，丢掉它等于丢掉最有分析价值的部分。

③ **覆盖范围**：`<img>`、`<script>` 加载失败产生的 error 不冒泡，`window.onerror` 拿不到，捕获阶段的 `addEventListener('error', handler, true)` 能拦到。目标是「所有前端错误」就必须用监听。

④ **语义错位**：示例里 `type: message, message: source`，把错误消息当成事件类型，把脚本 URL 当成消息内容。按 `base_monitor_storage` 的 schema 存进去，`event_type` 里是长句子，`message` 里是 URL，任何按类型分组的查询都聚合不出来。之所以强调这点，是因为数据看起来有、实际不可用，比没数据更难发现。

**【机制串联】**
`addEventListener('error', handler, true)` 在捕获阶段拿到 `ErrorEvent` → 从 `event.message` 取消息、`event.filename` 取脚本地址、`event.error` 取实例 → 归一化后交给 `transport.send` → 与业务已有监听互不干扰。

**【场景延伸】**
- 业务方已经设了 `window.onerror`。答：改成监听即可并存，不要读原函数再包一层，那样会把执行顺序耦合起来。
- 需要区分资源错误与脚本错误。答：靠 `event.target` 判断，资源错误的 target 是元素，脚本错误的 target 是 window。

**【追问】**
- 为什么监听要带 `true`。答：资源错误不冒泡，只有捕获阶段能拦到。
- `error` 对象为什么不能直接序列化。答：`stack` 与 `message` 是不可枚举的自有属性，`JSON.stringify` 会得到空对象，必须显式取字段。

**【易错】** 以为赋值形式比监听形式「更兼容」。现代浏览器两者都支持，差别在语义能力，不在兼容性。

### 题目四：`BrowserTransport.send` 少了 `keepalive` 会丢哪一类数据

**【标准答案】**
> 丢的是最接近用户离开时刻的那批数据。页面卸载时进行中的 `fetch` 会被浏览器取消，而这恰恰是错误与最终指标最需要送出去的时刻。

① **丢失机制**：请求的存活周期与文档生命周期绑定。用户关标签、点外链、刷新，文档开始卸载，未完成的 `fetch` 直接被取消，服务端收不到，客户端也拿不到失败回调。

② **为什么这批数据最贵**：LCP、CLS 这类指标正是在页面隐藏时才定稿，错误也常在用户操作最后一步爆发。丢掉的不是随机样本，而是最慢、最接近真实痛点的那部分，统计会系统性偏乐观。

③ **修法**：`fetch(url, { keepalive: true })` 让请求脱离文档生命周期继续完成，请求体上限 64KB。或者用 `navigator.sendBeacon`，同样受 64KB 限制且不提供响应。

④ **配套缺口**：`Transport` 接口只有 `send`，没有 `flush`。即使实现内部攒了队列，调用方也没有办法在卸载前主动触发一次发送。之所以说这是架构问题而不是实现问题，是因为能力在契约层就缺失，实现方想加也加不上去。

**【机制串联】**
页面隐藏触发定稿 → 调 `transport.send` 发最后一次 → 文档开始卸载 → 无 `keepalive` 的请求被取消 → 换成 `keepalive: true` 后请求继续 → 服务端收到 → 若体积超 64KB 则抛 TypeError 需提前裁剪。

**【场景延伸】**
- 一次错误带完整 `stack` 超过 64KB。答：要在发送前裁剪，比如只保留前若干帧，不能指望浏览器帮你截断。
- 想同时保留重试能力。答：`keepalive` 不适合大批量，配合本地队列与下次进入时补发更稳。

**【追问】**
- `sendBeacon` 与 `fetch keepalive` 怎么选。答：只要能发不等结果就用 beacon，需要看状态码就用 `keepalive`，两者上限都是 64KB。
- 为什么不在 `beforeunload` 里同步发。答：同步 XHR 会阻塞卸载且已被弃用，浏览器会警告，不可作为方案。

**【易错】** 以为 `fetch` 发出去了就一定能到。请求的生死跟着文档走，卸载那一刻会被砍掉。

## 验证与边界

- 参数被忽略这个缺陷可以直接复现：按示例 `new Errors()` 接入，在控制台 `throw new Error('x')`，观察是否出现 `Cannot read properties of undefined`。
- `window.onerror` 覆盖行为可以验证：先设置 `window.onerror = () => console.log('A')`，再让 SDK 接管，然后触发错误，控制台只有 SDK 的输出。
- `keepalive` 的效果可以用 DevTools 的 Network 面板加 `Preserve log`，在页面跳转瞬间观察请求是否被标记为 canceled。
- 与规范的差异要标注：`fetch` 的 `keepalive` 请求体上限为 64KB，超过会抛 `TypeError`；`sendBeacon` 的上限是 64KB 且返回布尔值，不提供响应。
- 本节涉及的 `core` 与 `browser` 两个包在本项目里处于骨架状态，`captures` 的三个函数体为空，`browserTracingIntegration` 的 `setupOnce` 不被调用。文中所有「缺陷」都按代码现状记录，未改动任何源文件。

## 参考文档

**标准 API**

- Fetch Standard 中的 keepalive：https://fetch.spec.whatwg.org/#request-keepalive-flag
- `Window.onerror`：https://developer.mozilla.org/zh-CN/docs/Web/API/Window/error_event
- `ErrorEvent`：https://developer.mozilla.org/zh-CN/docs/Web/API/ErrorEvent
- `PromiseRejectionEvent.reason`：https://developer.mozilla.org/en-US/docs/Web/API/PromiseRejectionEvent/reason
- `navigator.sendBeacon`：https://developer.mozilla.org/zh-CN/docs/Web/API/Navigator/sendBeacon

**第三方库**

- TypeScript 的函数类型兼容性：https://www.typescriptlang.org/docs/handbook/type-compatibility.html
- pnpm workspace 的分包结构：https://pnpm.io/workspaces

**验证工具链**

- Chrome DevTools Network 面板：https://developer.chrome.com/docs/devtools/network/
- Chrome DevTools 的 Application 面板：https://developer.chrome.com/docs/devtools/application/

## 总结

三层分层的方向是对的：`core` 只放契约，`browser` 提供宿主实现，`browser-utils` 放采集逻辑。`Transport` 只有一个 `send`，把跨宿主的共性压到最小，这是这套设计最干净的一处。

未闭合的地方集中在集成契约上。`IIntegration.init(transport)` 与 `Errors.init()` 的参数不匹配：`init` 这一层编译期宽松，构造参数那一层则是必填（`new Errors()` 直接 TS2554）；留给 JS 消费者的运行期结果是静默丢弃加一条 `TypeError`。`Integration` 基类提供的 `transport` 字段与空转的 `callback` 都没有被使用；`browserTracingIntegration` 返回的 `setupOnce` 与项目自己的 `init` 协议并存，实际只跑一套。

传输层的缺口是可靠性的：没有 `keepalive`、没有批量、没有重试、没有离线缓存，也没有 `flush` 让调用方主动发送。这四点要按优先级补，其中 `keepalive` 与 `flush` 是必须在接口层解决的。

判断一套监控 SDK 是否可用，不看采集了多少指标，看它在「页面即将关闭」和「单个插件初始化失败」这两个时刻的表现。这套骨架在这两个时刻都还没有答案。
