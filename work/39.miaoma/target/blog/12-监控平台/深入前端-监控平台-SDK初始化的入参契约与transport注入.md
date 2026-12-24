# 深入前端: 监控平台-SDK 初始化的入参契约与 transport 注入

> 一个监控 SDK 对外只应该有一个入口，调用方必填两个东西：数据往哪里送，要开哪些采集；采样率、环境名、发布版本这类选项走第三个可选参数。剩下的平台差异、上报通道、插件装配，全部在内部消化。这篇拆开的就是这条装配线：`init(dsn, integrations, options?)` 如何把插件逐个唤醒、`transport` 为什么必须由宿主环境注入、参数名写错之后为什么整条链路静默失效。

## 纲要

- 从一个真实调用说起：三行代码接完一个监控 SDK
- 必填入参只有两个：`dsn` 与 `integrations`
  - `dsn` 是地址也是路由键
  - `integrations` 是数组，不是布尔开关
- `transport` 为什么由宿主环境决定
  - 浏览器侧走 `fetch`，Node 侧走 `http`
  - 抽象层只声明 `send`，不关心实现
- `monitor.init` 的真实工作：遍历插件、注入通道
- 配置项的边界：采样率、集成清单、环境标识
- 一个方法加插件化的取舍
- 初始化顺序与失败面
- 参数名写错之后的静默失效
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 从一个真实调用说起：三行代码接完一个监控 SDK

接入侧看到的代码通常只有这么多：

```typescript
import { init, errorsIntegration, metricsIntegration } from 'monitor-sdk-browser'

const monitor = init('https://monitor.example.com/api/collect/app_7f3c', [
  errorsIntegration(),
  metricsIntegration()
])

monitor.reportEvent({ name: 'checkout_click', payload: { sku: 'A-1024' } })
```

这段代码里没有任何关于“怎么发请求”的信息。没有 `method`、没有 `headers`、没有 `keepalive`、没有失败重试。调用方只声明了两件事：数据送到哪个地址，要开哪些采集能力。

这个极简的接口不是省事，是刻意的约束。监控 SDK 运行在别人的业务页面里，任何一行接入代码都可能被复制到几十个仓库。接口每多一个必填参数，接入成本就翻一倍，接错的概率也翻一倍。所以业界成熟方案都收敛到同一个形态：一个 `init`，其余靠可选参数与插件。

Sentry 的接入就是这个形状：

```javascript
Sentry.init({
  dsn: 'https://public-key@o0.ingest.example.com/42',
  integrations: [Sentry.browserTracingIntegration()],
  tracesSampleRate: 1.0
})
```

`dsn` 必备，`integrations` 决定开哪些能力，`tracesSampleRate` 决定性能数据采多少。自研 SDK 把这套形状抄下来，只是把对象参数改成了位置参数，因为在必填项只有两个时，位置参数的可读性反而更好，第三个可选的 `options` 用对象接采样率这类零散配置。

## 必填入参只有两个：`dsn` 与 `integrations`

### `dsn` 是地址也是路由键

`dsn` 字面意思是数据源名称，在监控语境里它是一个完整的上报地址，形如：

```
https://monitor.example.com/api/collect/app_7f3c
```

最后那段 `app_7f3c` 是应用标识。服务端拿到请求后，第一件事就是从这个路径里取出应用 ID，决定这条数据落到哪个租户、哪张表分区。也就是说 `dsn` 同时承担了两个职责：传输地址与路由键。

成熟方案会把这两件事拆得更细。Sentry 的 DSN 是 `https://<publicKey>@<host>/<projectId>`，其中 `publicKey` 参与鉴权，`projectId` 参与路由。SDK 内部会用一个正则把这三段拆出来，任何一段缺失或格式不对，`init` 就会拒绝启动并打印一条明确的错误。它的 DSN 解析是一组正则规则叠出来的，这件事背后的意思是：地址解析不能靠字符串切分，公钥里可能含有 `@`，路径里可能带端口，只有正则能稳定处理。

自研版把鉴权省掉了，`dsn` 退化成纯地址，但仍然保留了“解析失败就早失败”的原则：

```typescript
function parseDsn(dsn: string) {
  const matched = /^(https?):\/\/([^/]+)\/(.+)$/.exec(dsn)
  if (!matched) {
    throw new Error('[monitor] invalid dsn: ' + dsn)
  }
  const [, protocol, host, path] = matched
  return { protocol, host, path }
}
```

这段代码的价值不在正则本身，在于它把“地址写错”这件事从运行期推迟到了初始化期。如果 SDK 容忍一个坏地址，错误会以“请求 404”的形式出现在服务端日志里，排查成本高一个量级。

### `integrations` 是数组，不是布尔开关

第二个参数是一个插件实例数组：

```typescript
init(dsn, [errorsIntegration(), metricsIntegration(), clickIntegration()])
```

注意这里是调用之后的结果，不是构造函数本身。`errorsIntegration()` 返回一个带 `name` 与 `setup` 的对象，`init` 只认这个形状。这个细节决定了插件的装配时机：插件在 `init` 之前就已经把自己的配置固化好了，`init` 阶段只负责把 `transport` 塞进去并调用 `setup`。

对比另一种常见设计，用布尔值控制功能：

```typescript
init(dsn, { errors: true, metrics: true, click: false })
```

这种写法在功能少的时候更好读，但它有三个硬伤。第一，新增一个采集能力就要改核心的类型定义，核心包被迫跟着业务扩张。第二，每个功能自己需要的参数没有地方放，最后只能堆在顶层配置对象里，变成一个越来越大的字典。第三，关闭某个功能只能靠布尔值，做不到“同一类采集装两份、配置不同”。

插件数组把这三个问题一起解决了：新增能力只需要新增一个包，核心包的代码一行不改；配置跟着插件实例走；同一个插件可以按不同参数实例化多次。

| 设计 | 新增能力的改动面 | 单插件配置 | 同类多实例 | 类型安全 |
|---|---|---|---|---|
| 布尔开关 | 改核心配置类型 | 堆在顶层字典 | 不支持 | 弱 |
| 字符串枚举 | 改核心与注册表 | 无处安放 | 不支持 | 中 |
| 插件实例数组 | 只新增一个包 | 随实例携带 | 支持 | 强 |

## `transport` 为什么由宿主环境决定

`transport` 这个词在 SDK 里专指“把一条已经组装好的数据送到服务端”的那一层。它不负责采集，不负责序列化业务字段，只负责发出去。

之所以要单独抽一层，是因为发送方式在两个宿主里完全不同：

| 环境 | 发送手段 | 关键差异 |
|---|---|---|
| 浏览器 | `fetch`、`sendBeacon`、图片打点 | 页面可能随时关闭，需要 `keepalive` 或信标 |
| Node | `http.request`、`axios` | 没有 `fetch` 的历史版本要兼容，连接需要复用 |
| 小程序 | `wx.request` | 域名白名单，无 `fetch` |

浏览器端有 `fetch`，可以直接用；Node 端在 18 版之前没有全局 `fetch`，正常要用 `http` 或者 `axios` 去实现请求。这句差异就是抽象层的全部理由。

抽象层只声明接口，不写实现：

```typescript
export interface Transport {
  send(payload: Record<string, unknown>): Promise<void>
}

export abstract class BaseTransport implements Transport {
  constructor(protected readonly dsn: string) {}
  abstract send(payload: Record<string, unknown>): Promise<void>
}
```

浏览器实现把 `payload` 序列化后塞进请求体：

```typescript
export class BrowserTransport extends BaseTransport {
  async send(payload: Record<string, unknown>) {
    const body = JSON.stringify(payload)
    await fetch(this.dsn, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body,
      keepalive: body.length < 60 * 1024
    })
  }
}
```

`Content-Type` 用 `text/plain` 而不是 `application/json`，是为了绕开跨域预检。监控上报是跨域请求，一旦带上 `application/json`，浏览器就会先发 `OPTIONS`，多一次往返，在页面卸载时这个往返经常来不及完成，数据直接丢。这是一个看起来不优雅但生产上必须的取舍。

`keepalive` 也有边界：规范限制请求体总大小在 64KB 量级，所以代码里要按长度判断。超过阈值的请求走普通 `fetch`，接受它在页面关闭时可能失败的事实。

Node 侧的实现换一套 API，接口不变：

```typescript
import http from 'node:http'
import https from 'node:https'

export class NodeTransport extends BaseTransport {
  send(payload: Record<string, unknown>) {
    return new Promise<void>((resolve, reject) => {
      const url = new URL(this.dsn)
      const mod = url.protocol === 'https:' ? https : http
      const req = mod.request(
        { hostname: url.hostname, port: url.port, path: url.pathname + url.search, method: 'POST' },
        res => (res.statusCode && res.statusCode < 300 ? resolve() : reject(new Error(String(res.statusCode))))
      )
      req.on('error', reject)
      req.write(JSON.stringify(payload))
      req.end()
    })
  }
}
```

这段代码有两处容易写错。一是必须按 `url.protocol` 分派模块：文中所有 dsn 都是 `https://`，拿 `http.request` 去连 443 会在 TLS 握手前就被服务端掐掉，报 `ECONNRESET`，而且错误信息完全不提协议。二是 `path` 要拼上 `url.search`，只传 `url.pathname` 会把查询串丢掉，服务端拿到的是另一条路由。`port` 对 https 的默认端口是空串，`https.request` 会自动落到 443，不需要手填。

## `monitor.init` 的真实工作：遍历插件、注入通道

核心包的 `monitor` 对象只做三件事，按顺序：

```typescript
class Monitor {
  private integrations: Integration[] = []
  constructor(private transport: Transport) {}

  init(integrations: Integration[]) {
    this.integrations = integrations
    for (const item of integrations) {
      item.setup({ transport: this.transport })
    }
    return this
  }

  reportEvent(event: Record<string, unknown>) {
    return this.transport.send({ type: 'event', ...event })
  }
}
```

第一步保存插件清单，第二步逐个调用 `setup` 并注入 `transport`，第三步返回自身，让外部拿到一个带 `reportEvent`、`reportMessage` 的句柄。

这段代码里最关键的一行是 `item.setup({ transport: this.transport })`。插件不知道自己跑在浏览器还是 Node，也不需要知道。它只要求“给我一个能 `send` 的东西”。注入发生在初始化阶段：把传输对象传给插件，集成内部就不必关注 `transport` 的细节，你传什么它就调什么。

这就是依赖注入在 SDK 里的最小形态。收益不是解耦这两个字，而是插件可以脱离环境被单测：测试时传一个假的 `transport`，断言 `send` 被调用了几次、参数长什么样，不需要起浏览器也不需要起 Node 服务。

插件侧的实现因此变得很短：

```typescript
export function errorsIntegration(): Integration {
  return {
    name: 'errors',
    setup({ transport }) {
      const report = (payload: Record<string, unknown>) =>
        transport.send({ type: 'error', ...payload })
      window.addEventListener('error', event => report(normalize(event)))
      window.addEventListener('unhandledrejection', event => report(normalizeRejection(event)))
    }
  }
}
```

`metricsIntegration` 的结构一样，只是内部换成 `PerformanceObserver` 的订阅，回调里调同一个 `transport.send`。两个插件之间没有任何引用关系，删掉其中一个，另一个照常工作。

整个装配顺序可以画成一条线：

```mermaid
flowchart TD
    A["业务代码 init(dsn, integrations)"] --> B["解析 dsn, 失败即抛错"]
    B --> C{"宿主环境判定"}
    C -->|浏览器| D["new BrowserTransport(dsn)"]
    C -->|Node| E["new NodeTransport(dsn)"]
    D --> F["new Monitor(transport)"]
    E --> F
    F --> G["遍历 integrations"]
    G --> H["integration.setup 注入 transport"]
    H --> I["返回 monitor 句柄"]
    I --> J["业务侧 reportEvent / reportMessage"]
    J --> K["transport.send 统一出口"]
```

## 配置项的边界：采样率、集成清单、环境标识

监控 SDK 的配置项可以分成三类，边界很清楚。

第一类是路由与鉴权，只有 `dsn`，必填，不可有默认值。没有它 SDK 不知道该往哪发，给一个默认地址是最坏的设计，数据会静默流向别人的服务。

第二类是采集开关，就是 `integrations`，默认空数组。空数组意味着“什么都不采”，这是一个安全的默认值：接入方忘了传，SDK 不工作但也不产生噪音。反过来如果默认把所有采集都打开，接入方会在不知情的情况下上报大量数据，性能和合规上都说不过去。

第三类是采样与标识，包括采样率、环境名、发布版本。这类参数有合理默认值：

```typescript
interface InitOptions {
  sampleRate?: number      // 默认 1.0
  environment?: string     // 默认 production
  release?: string         // 默认 unknown
}
```

采样率取 `1.0` 作为默认，理由是这个 SDK 的目标场景是中小规模应用，量级还没到需要抽样的地步。真正上量的团队一定会显式配置，默认值只影响“没想过这件事”的接入方，给他们全量比给他们 10% 更容易发现问题。

这里有一个真实的坑值得单独说。成熟方案里性能采样的字段叫 `tracesSampleRate`，而错误上报的采样叫 `sampleRate`。两个名字只差一个前缀，含义完全不同：前者控制性能事务，后者控制错误事件。实践中最常见的拼写事故是把 `tracesSampleRate` 写成 `transitSampleRate` 这类近似形，结果表现是：错误照常上报，性能数据也照常上报，只是该按 10% 抽的，实际全量送了——采样率配置被默认值悄悄接管，量与预期差一个量级。

这个现象说明了一件重要的事：初始化参数是弱类型的开放字典，拼错一个键不会报错，只会让某个配置项等于 `undefined`，然后被默认值兜住。SDK 没有任何机制能发现“你写了一个我不认识的键”。

要补这个洞只有两条路。一条是在开发环境校验键名，把不认识的键打印成警告；另一条是把配置声明成严格类型，配合 TypeScript 的 `excess property checks` 在编译期拦住。前者的成本是一条 `Object.keys` 对比白名单，收益是把“静默不生效”变成“控制台有提示”，性价比很高。

## 一个方法加插件化的取舍

“一个方法解决所有问题”这句话在架构上有明确的代价，必须写清楚。

好处是接入成本恒定。业务方不需要理解采集原理，复制三行代码就能跑。坏处是 `init` 变成了整个 SDK 的唯一门面，所有能力的开关都压在它身上，参数一多，这个方法的签名就会膨胀。

插件化缓解了这个矛盾，但没有消灭它。插件解决的是“能力可扩展”，不解决“配置项可发现”。一个接入方想知道“我能配什么”，仍然要去翻文档。

另一个代价是初始化顺序不再由核心控制。插件在 `setup` 里各自注册监听器，谁先谁后取决于数组顺序。绝大多数情况下顺序无关，但有两处会被影响：

一是 `clickIntegration` 与 `errorsIntegration` 同时监听 `document` 上的事件时，如果点击处理里抛错，错误会被同一次事件派发里的 `error` 监听捕获，两条数据都会上报。这不算 bug，但会让“一次点击产生两条记录”看起来像重复上报。

二是 `metricsIntegration` 如果在 `errorsIntegration` 之前 `setup`，性能采集的 `PerformanceObserver` 会先建立，随后错误监听注册时如果同步抛错（比如某个浏览器不支持某个选项），`init` 会中断，后面的插件全部装不上。所以核心应该对每个 `setup` 单独包 `try/catch`：

```typescript
for (const item of integrations) {
  try {
    item.setup({ transport: this.transport })
  } catch (e) {
    // 单个插件装配失败不能拖垮整个 SDK
  }
}
```

这个 `try/catch` 是必须的。监控 SDK 的第一原则是不影响业务，第二原则是不因为一个采集能力坏掉而让其他能力也坏掉。

## 初始化顺序与失败面

把失败面列全，才能判断哪些错误该抛、哪些该吞。

| 阶段 | 可能的失败 | 处理策略 | 理由 |
|---|---|---|---|
| `dsn` 解析 | 格式非法、协议不是 http(s) | 抛错，中断初始化 | 地址错了后面全错，早失败 |
| 环境判定 | 既没有 `window` 也没有 `process` | 抛错 | 不支持的宿主，装上也发不出去 |
| `transport` 构造 | 依赖的原生方法缺失 | 抛错 | 无法降级，必须让接入方知道 |
| 插件 `setup` | 某个 API 不存在 | 吞掉，继续下一个 | 单个能力缺失不影响整体 |
| `send` 调用 | 网络失败、跨域被拦 | 吞掉，可选入队重试 | 上报失败不能影响业务 |

这张表的核心判断标准只有一条：错误发生在“装配期”还是“运行期”。装配期的错误应该尽早暴露，因为此时还在开发者手里，改一行代码就能修好；运行期的错误必须吞掉，因为此时在用户浏览器里，任何异常都可能变成业务故障。

这条分界可以概括成一句设计口号：对外只给一个方法，特殊的逻辑通过参数传递、通过插件化机制实现。简单留给接入方，复杂留在装配期。

## 参数名写错之后的静默失效

这是这一篇最值得记住的现场。

接入方写了：

```javascript
init(dsn, [browserTracingIntegration()], { transitSampleRate: 1.0 })
```

错误上报正常，性能数据也在上报，但量明显偏大：本该按 10% 采样，实际一条不落。排查顺序通常是：先怀疑采样率没传进去，再怀疑服务端自己按比例抽样，最后才想到是键名拼错。真实原因只是键名少了一个字母。

为什么会静默？因为配置对象在内部是这样被消费的：

```typescript
const sampleRate = options.tracesSampleRate ?? 1.0
```

`options.transitSampleRate` 是一个真实存在的键，但它永远不会被读取。读取的是 `tracesSampleRate`，取不到就落到默认值 `1.0`。于是采样率其实是 100%，配置里写的那个 10% 根本没生效，性能数据全量发出。这里要分清两件事：决定“性能数据有没有”的是 `integrations` 数组里有没有那个插件实例；决定“上报多少”的才是采样率。拼错键名动不了前者，只能让后者静默失效——如果案例里漏掉的是数组里那个插件实例，症状才是“性能数据一条没有”。

这个案例说明两个设计原则。

第一，默认值要慎用。默认值让缺省可用，但也让错误隐形。如果一个配置项的缺失会导致功能完全不工作，它就不该有默认值，应该直接报错。

第二，配置消费要集中。如果 `tracesSampleRate` 在五个文件里被读取，改名字要改五处；如果只在一个 `resolveOptions` 函数里读取一次，就只需要在一处加校验：

```typescript
const KNOWN_KEYS = new Set(['tracesSampleRate', 'sampleRate', 'environment', 'release'])

function resolveOptions(raw: Record<string, unknown>) {
  if (process.env.NODE_ENV !== 'production') {
    for (const key of Object.keys(raw)) {
      if (!KNOWN_KEYS.has(key)) console.warn('[monitor] unknown option: ' + key)
    }
  }
  return {
    tracesSampleRate: Number(raw.tracesSampleRate ?? 1),
    sampleRate: Number(raw.sampleRate ?? 1),
    environment: String(raw.environment ?? 'production'),
    release: String(raw.release ?? 'unknown')
  }
}
```

这段代码的成本是十几行，收益是把一类“查一天”的问题变成“看一眼控制台”。

## API 速览

| 名称 | 所属层 | 作用 | 关键点 |
|---|---|---|---|
| `init(dsn, integrations, options?)` | browser / node 入口 | 初始化 SDK 并返回句柄 | 唯一对外入口，dsn 必填 |
| `dsn` | 配置 | 上报地址与应用标识 | 用正则解析，失败即抛错 |
| `integrations` | 配置 | 采集插件数组 | 元素必须是实例，不是构造函数 |
| `Integration.setup(ctx)` | core 契约 | 插件装配入口 | 只依赖 `ctx.transport` |
| `Transport.send(payload)` | core 契约 | 统一发送出口 | 返回 Promise，失败可观测 |
| `BrowserTransport` | browser | 用 `fetch` 发送 | `keepalive` 受 64KB 限制 |
| `NodeTransport` | node | 用 `http.request` 发送 | 需要处理非 2xx 与 error 事件 |
| `monitor.reportEvent` | core | 手动上报自定义事件 | 内部直接调 `transport.send` |
| `monitor.reportMessage` | core | 手动上报文本消息 | 与 event 共用通道，靠 `type` 区分 |

## Demo 简单示例

下面这段代码用一个假的 `transport` 观察装配过程。它用了构造函数的参数属性（`constructor(private readonly transport: Transport)`），Node 的类型擦除模式不支持这种语法，所以跑的时候要么加 `--experimental-transform-types`（`node --experimental-transform-types demo.ts`），要么先 `tsc` 编译一轮：

```typescript
type Payload = Record<string, unknown>

interface Transport {
  send(payload: Payload): Promise<void>
}

interface Integration {
  name: string
  setup(ctx: { transport: Transport }): void
}

class Monitor {
  private integrations: Integration[] = []
  constructor(private readonly transport: Transport) {}

  init(integrations: Integration[]) {
    this.integrations = integrations
    for (const item of integrations) {
      try {
        item.setup({ transport: this.transport })
      } catch (e) {
        console.warn('[monitor] integration failed: ' + item.name)
      }
    }
    return this
  }

  reportEvent(payload: Payload) {
    return this.transport.send({ type: 'event', ...payload })
  }
}

const memoryTransport: Transport = {
  async send(payload) {
    console.log('send ->', JSON.stringify(payload))
  }
}

const clickIntegration: Integration = {
  name: 'click',
  setup({ transport }) {
    transport.send({ type: 'boot', integration: 'click' })
  }
}

const brokenIntegration: Integration = {
  name: 'broken',
  setup() {
    throw new Error('api missing')
  }
}

const monitor = new Monitor(memoryTransport).init([clickIntegration, brokenIntegration])
monitor.reportEvent({ name: 'open_page', page: '/detail' })
```

运行结果会是三条输出：插件装配时的一条 `boot`，一条关于 `broken` 的警告，以及手动上报的那条 `event`。把 `brokenIntegration` 放到数组第一位，后面的插件依然会被装上，这就是前面说的“单个插件失败不拖垮整体”。

两个可以动手验证的点。把 `setup` 外层的 `try/catch` 去掉，`brokenIntegration` 的异常会中断 `init` 循环，日志里那条 `event` 直接消失——整条链路一起失效，这就是为什么这个 `try/catch` 是必须的。再把 `brokenIntegration` 挪到数组第一位重跑，`boot` 与 `event` 两条输出依然都在，说明装配顺序不影响成败，坏插件只坏它自己。

## 项目难点与解决方案

**难点一：极简入口与可配置性互相拉扯。**

现状是接入方希望三行代码接完，架构师希望每个采集能力都能独立配置。原因是这两个诉求指向不同的使用者：前者是业务开发，后者是 SDK 维护者。解法是把配置下沉到插件实例，`init` 只认 `dsn`、数组与一个可选的 `options`，插件的参数在实例化时给。这样必填参数永远是两个，可选配置挂第三个对象，配置能力却随插件数量线性增长。

**难点二：`transport` 的抽象粒度不好拿捏。**

现状是有的团队把序列化、重试、鉴权都塞进 `transport`，导致这个类越来越重；有的团队只留一个 `send`，结果每个环境都要重写重试逻辑。原因是抽象层没有明确“什么是通道、什么是策略”。解法是让 `transport` 只负责“把一段字符串送到一个地址”，重试、批量、采样全部放在它上面的一层。这样浏览器与 Node 的差异被压到最小，公共策略只写一遍。

**难点三：初始化失败的可见性不足。**

现状是参数写错、插件装失败都只表现为“某类数据没有”，排查要从服务端倒推回客户端。原因是 SDK 的设计目标是“绝不打扰业务”，任何错误都被吞掉。解法是区分装配期与运行期：装配期在非生产环境打印明确的警告，运行期一律静默。同时提供一个 `monitor.debug()` 开关，打开后在控制台输出插件清单与当前生效的配置，把不可见变成可查。

**难点四：DSN 变更引发的历史数据割裂。**

现状是应用迁移域名后，新旧两套 `dsn` 同时存在于不同版本的页面里，服务端要同时兼容两条路径。原因是 `dsn` 被硬编码在业务代码里，没有走配置中心。解法是把 `dsn` 从代码里挪到构建期注入的环境变量，配合服务端的路径别名，让旧地址在过渡期内继续可用。这不是 SDK 能独立解决的问题，但 SDK 可以通过“解析失败即抛错”把问题提前暴露在构建阶段。

## 面试考点精讲

### 题目1：为什么监控 SDK 只暴露一个 `init` 方法，采集能力却要做成插件

**【标准答案】**
> 因为入口的复杂度要恒定，能力的复杂度要可扩展。`init` 承担接入成本，插件承担功能增长，两者分开才能让接入方永远只写三行代码。

① **入口收敛的必要性**：SDK 的接入代码会被复制到几十个仓库，每多一个必填参数，接错概率就翻一倍。所以对外只留 `init(dsn, integrations, options?)`，`dsn` 是唯一必填项，其余全部可选。这样接入方不需要理解采集原理，复制即可用。

② **插件承担扩展**：新增一种采集能力，只需要新增一个包并实现 `setup(ctx)`，核心包的代码一行不改。Sentry 一类 SDK 的做法是每个采集能力都实现成 `integration`，`setup` 时拿到 `transport` 并注册自己的监听器，彼此之间没有引用关系。

③ **装配期与运行期分离**：插件在 `setup` 阶段完成全部装配，运行期只做数据上报。装配期的错误可以抛给开发者，因为此时还在开发机上；运行期的错误必须吞掉，因为此时在用户浏览器里。这条分界决定了哪些代码包 `try/catch`、哪些不包。

④ **代价与取舍**：代价是配置项的可发现性变差，接入方想知道能配什么必须翻文档；同时插件顺序会影响监听器注册顺序，需要核心对每个 `setup` 单独兜错。之所以不改成“每个能力一个独立方法”，是因为那会让入口随能力数量膨胀，接入方要记住十个函数名，违背了 SDK 的第一原则。

**【机制串联】**
业务调 `init(dsn, integrations)` → 解析 `dsn` 失败即抛错 → 按宿主环境创建 `BrowserTransport` 或 `NodeTransport` → 构造 `Monitor` 并注入通道 → 遍历数组逐个 `setup` → 插件用 `transport.send` 上报 → 返回句柄给业务侧手动上报。

**【场景延伸】**
- 同一个页面要同时上报到两个不同的监控服务。答：把 `integrations` 里的插件各实例化两份，分别绑定两个 `transport`，核心不需要改，因为插件只依赖注入进来的通道。
- 某个插件依赖的浏览器 API 不存在。答：在 `setup` 内部先做能力探测，探测不到直接 `return`，让核心的 `try/catch` 保持干净，也让日志里不出现无意义的异常。

**【追问】**
- 为什么 `integrations` 要求传实例而不是构造函数。答：实例化发生在 `init` 之前，插件可以把自己的配置固化在闭包里，`init` 只负责注入通道，职责更单一。
- 插件之间需要通信怎么办。答：不要在插件之间直接引用，改成在 core 里放一个极简的事件总线，插件只发布与订阅事件，避免形成网状依赖。

**【易错】** 把插件化理解成“功能开关”。开关只能控制开与关，插件还能携带各自的配置并支持同类多实例，这两点才是拆分插件的真实收益。

### 题目2：`transport` 为什么要按环境拆成浏览器与 Node 两份实现

**【标准答案】**
> 因为发送手段在两个宿主里完全不同，浏览器有 `fetch`，Node 只能用 `http` 或第三方库。把差异收进 `transport`，上层采集与组装逻辑就能只写一遍。

① **发送 API 不通用**：浏览器侧可以直接用 `fetch`，还能用 `sendBeacon` 在页面卸载时兜底；Node 侧要用 `http.request`，老版本没有全局 `fetch`，很多团队用 `axios` 封装。同一段发送代码不可能同时适配两边。

② **生命周期语义不同**：浏览器页面随时可能关闭，请求要带 `keepalive` 或者走信标，且请求体有 64KB 量级的上限；Node 进程长期驻留，重点是连接复用与超时控制，不需要考虑“页面卸载”。这两套约束没有交集。

③ **抽象层只声明契约**：`BaseTransport` 只定义 `send(payload): Promise<void>`，具体实现放在各自的包里。核心包与插件只依赖这个接口，因此插件可以在浏览器与 Node 之间复用，测试时也可以注入一个内存实现。

④ **代价与取舍**：代价是多了一个包、多了一份构建配置，且两套实现的行为可能有细微差异（比如超时时间、重试次数），需要靠契约测试保证一致。之所以不做一个“万能 transport”在运行时分支判断，是因为那会让每个环境都带上另一套用不到的代码，包体积和心智负担都变差。

**【机制串联】**
`init` 判定宿主 → 浏览器则 `new BrowserTransport(dsn)`、Node 则 `new NodeTransport(dsn)` → 实例作为 `ctx.transport` 注入每个插件 → 插件只调 `send` → 具体实现负责序列化、请求头、`keepalive` 或连接复用 → 返回 Promise 供上层决定是否重试。

**【场景延伸】**
- 需要在页面卸载时保证数据送达。答：在浏览器实现里按请求体大小切换，小于阈值走 `fetch` 加 `keepalive`，超过阈值降级为普通请求并接受失败。
- Node 侧要复用连接池。答：把 `http.Agent` 的实例挂在 `NodeTransport` 上，`send` 时传入 `agent`，不要在每次请求里新建连接。

**【追问】**
- 为什么 `send` 返回 Promise 而不是直接返回布尔值。答：发送是异步的，上层需要根据结果决定是否重试或入队，布尔值拿不到失败原因。
- 两份实现如何保证行为一致。答：写一套契约测试，对两个实现跑同样的用例，断言成功路径返回 resolve、非 2xx 返回 reject。

**【易错】** 以为 `transport` 只是换了个名字的请求封装。它的边界是“把一段数据送到地址”，序列化业务字段、采样、批量都不属于它，混进去之后抽象就失效了。

### 题目3：初始化参数名写错，为什么整条链路没有任何报错

**【标准答案】**
> 因为配置对象是开放的字典，读取不存在的键只会得到 `undefined`，随后被默认值兜住。SDK 没有任何机制能发现“你写了一个我不认识的键”。

① **读取方式决定了静默**：内部通常是 `options.tracesSampleRate ?? 1.0`，键名不匹配时取到 `undefined`，落到默认值。代码不会抛错，日志不会报警，唯一的表现是某个功能不生效。

② **默认值放大了问题**：默认值的初衷是让缺省可用，但当某个键的缺失会导致功能完全不工作时，默认值反而掩盖了错误。采样率缺失默认成 1.0 看似合理，实际让“没配”和“配错”变得无法区分。

③ **可发现性的补救**：在非生产环境遍历 `Object.keys(options)`，与白名单比对，不认识的键打印警告。成本是十几行代码，收益是把“查一天”的问题变成“看一眼控制台”。更彻底的做法是把配置声明成严格类型，用编译期检查拦住拼写错误。

④ **代价与取舍**：加白名单校验意味着每新增一个配置项都要同步维护白名单，漏维护会产生误报；不加则问题只能在线上暴露。之所以仍建议加，是因为监控 SDK 的故障表现太安静，任何能把“静默失效”变成“显式提示”的手段都值得。

**【机制串联】**
接入方传入配置对象 → `resolveOptions` 逐项读取 → 键名不匹配取到 `undefined` → 落到默认值 → 插件按默认配置装配 → 功能不生效但无异常 → 排查只能靠人工比对文档与代码。

**【场景延伸】**
- 线上已经出现“性能数据为空”，怀疑是参数问题。答：先查 `integrations` 数组里有没有对应的插件实例，“一条没有”多半是插件没装，不是参数写错；参数写错的典型症状是量不对、采样率不生效。
- 团队想彻底避免这类问题。答：把 `init` 的配置参数声明成接口类型，开启严格模式，拼写错误在编译期就报错。

**【追问】**
- 为什么不直接在读取时抛错。答：生产环境抛错会中断初始化，让整个 SDK 失效，代价远大于收益，应该只在开发环境警告。
- 默认值应该怎么定。答：影响“是否采集”的开关不要给默认值，影响“采集多少”的参数可以给，且默认值要写进文档。

**【易错】** 把“没有报错”当成“配置生效”。监控 SDK 的多数配置错误都表现为静默，验证配置是否生效的唯一可靠方式是看服务端有没有对应类型的数据。

## 参考文档

**标准与规范**

- Fetch 标准中 `keepalive` 的定义：https://fetch.spec.whatwg.org/#request-keepalive-flag
- MDN `Request.keepalive`：https://developer.mozilla.org/en-US/docs/Web/API/Request/keepalive
- MDN `Navigator.sendBeacon`：https://developer.mozilla.org/zh-CN/docs/Web/API/Navigator/sendBeacon
- Node.js `http.request`：https://nodejs.org/api/http.html#httprequestoptions-callback
- Node.js `URL` 与 `URLSearchParams`：https://nodejs.org/api/url.html

**工程实践**

- Sentry SDK 初始化参数说明：https://docs.sentry.io/platforms/javascript/configuration/options/
- Sentry DSN 的结构与用途：https://docs.sentry.io/concepts/key-terms/dsn-explainer/
- TypeScript 对象字面量的多余属性检查：https://www.typescriptlang.org/docs/handbook/2/objects.html#excess-property-checks
- pnpm workspace 协议：https://pnpm.io/workspaces

**验证工具**

- Chrome DevTools Network 面板：https://developer.chrome.com/docs/devtools/network/
- web-vitals 库源码：https://github.com/GoogleChrome/web-vitals

## 总结

这套初始化的设计可以压缩成一句话：入口只留两个必填参数，可选配置收进一个 `options`，平台差异收进 `transport`，功能增长交给插件。

三个决定值得记住。`dsn` 必须在初始化期解析并校验，地址错误不能留到运行期才暴露。`integrations` 收实例而不是构造函数，插件在 `init` 之前就把自己的配置固化好。`setup` 必须逐个兜错，一个插件装不上不能拖垮整个 SDK。

最后是那个最容易被忽略的点：配置项的默认值会让错误隐形。影响“是否采集”的开关不要给默认值，影响“采集多少”的参数可以给，但要在开发环境校验键名。监控 SDK 的故障大多不吵不闹，能把静默变成提示的设计，比多写十个采集能力更有价值。
