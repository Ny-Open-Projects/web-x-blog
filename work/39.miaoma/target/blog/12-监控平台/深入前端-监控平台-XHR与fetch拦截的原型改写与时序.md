# 深入前端: 监控平台-XHR 与 fetch 拦截的原型改写与时序

> 接口监控最直接的抓手是在请求发出与响应回来之间插一段代码。XHR 有原型可以改，fetch 只是一个函数，改不了原型只能整体替换。两种手段的差异决定了一堆细节：怎么保住原始行为、怎么读响应体不破坏业务、怎么保证只装一次、怎么和 Resource Timing 对上账。

## 纲要

- 接口监控要拿到的五个字段
- 为什么必须改写，而不是监听
- fetch 没有可改的原型：整体替换 `window.fetch`
- 包装函数的三种入参形态
- 读响应体：`clone()` 是必须的
- XHR 在 `send` 上做文章，在 `open` 里记元数据
- 时序：拦截必须在业务发请求之前装好
- 一次请求的完整埋点结构
- `instrument` 的组合与幂等
- 与 Resource Timing 的口径对齐
- 上报通道的选择：`fetch`、`XHR`、图片打点
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 接口监控要拿到的五个字段

一条接口埋点，最小可用集合是五个字段：

| 字段 | 来源 | 用途 |
|---|---|---|
| `method` | 请求配置 | 区分读写，GET 慢与 POST 慢是两回事 |
| `url` | 请求地址 | 聚合维度，必须去掉查询串里的随机参数 |
| `status` | 响应状态码 | 区分成功、业务失败、网关错误 |
| `duration` | 起止时间差 | 性能分布，算 P50 与 P95 |
| `ok` | 是否成功 | 快速筛出失败率 |

这五个字段没有任何一个能靠“监听”拿到。浏览器没有提供“请求完成”的全局事件，`PerformanceObserver` 的 `resource` 条目能给到 `duration` 与 `name`，但拿不到状态码，也拿不到请求体。所以接口监控只有一条路：在请求方法上做改写。

`click`、`xhr` 这类能力挂在构造函数与实例方法上，改不了它们本身，就要想到原型——原型是唯一能一次性覆盖所有实例的入口。`fetch` 是例外，它没有原型，只能整体替换，这一点下一节单独说。这句话点出了整篇的技术底座。

## 为什么必须改写，而不是监听

先排除三种看起来可行、实际不行的方案。

第一种，用 `PerformanceObserver` 监听 `resource` 条目。它能拿到资源加载的耗时，但条目里没有 `status`，失败与成功无法区分；跨域请求还没有 `responseStart` 等细粒度字段。用它算耗时可以，用它统计成功率不行。

第二种，用 Service Worker 代理。能力最全，能拿到请求与响应的全部信息，但要求页面注册 SW、要求 HTTPS、要求同源范围，接入成本高到大多数业务方不会接受。监控 SDK 不能给接入方增加这种前置条件。

第三种，让业务方在每次请求里手动埋点。最准确，但不可维护。一个中等规模的应用有上百个请求点，靠人工埋必然漏，而且新代码不会遵守约定。

改写是唯一兼顾覆盖率与接入成本的做法。代价是要接管全局 API，一旦写错，影响的是整个页面所有请求，所以每个细节都必须抠。

## fetch 没有可改的原型：整体替换 `window.fetch`

XHR 是一个构造函数，实例方法挂在 `XMLHttpRequest.prototype` 上，改原型就能影响所有实例。`fetch` 不是，它就是一个挂在 `window` 上的函数：

```javascript
typeof fetch                    // "function"
typeof fetch.prototype          // "undefined"
```

没有原型，就没有“改方法”这条路。只能整体替换：

```typescript
const originalFetch = window.fetch

window.fetch = async function patchedFetch(input, init) {
  const startedAt = performance.now()
  const request = describeRequest(input, init)

  try {
    const response = await originalFetch.call(window, input, init)
    report({
      ...request,
      status: response.status,
      ok: response.ok,
      duration: performance.now() - startedAt
    })
    return response
  } catch (error) {
    report({
      ...request,
      status: 0,
      ok: false,
      duration: performance.now() - startedAt,
      error: String(error)
    })
    throw error
  }
}
```

三个细节决定这段代码能不能用。

第一，`originalFetch.call(window, ...)` 里的 `this` 必须是 `window`。某些浏览器（尤其是早期实现）对 `fetch` 的 `this` 有要求，脱离 `window` 调用会抛 `Illegal invocation`。

第二，`throw error` 必须保留。网络失败时 `fetch` 是 reject，如果包装函数把错误吞掉，业务侧的 `catch` 永远不触发，行为被改变。

第三，返回值必须是原始的 `response` 对象，不能返回一个包装过的对象。业务代码可能用它调 `response.body.getReader()`、可能检查 `response.type`，任何包装都会破坏这些用法。

## 包装函数的三种入参形态

`fetch` 的第一个参数有三种可能，处理不全会直接抛错：

```typescript
function describeRequest(input: RequestInfo | URL, init?: RequestInit) {
  if (typeof input === 'string') {
    return { url: input, method: (init && init.method) || 'GET' }
  }
  if (input instanceof URL) {
    return { url: input.toString(), method: (init && init.method) || 'GET' }
  }
  // input 是 Request 实例
  return { url: input.url, method: init && init.method ? init.method : input.method }
}
```

第三种最容易被漏掉。当业务传的是一个 `Request` 对象时，`method` 可能写在 `Request` 里而不是 `init` 里。如果只看 `init.method`，所有用 `new Request()` 构造的 POST 请求都会被记成 GET。

还有一个更隐蔽的点：同一个 `Request` 实例的 body 只能读一次，第二次读会抛 `TypeError: Body is unusable: Body has already been read`，而抛错的那一方通常是业务代码。所以监控要读 body，必须先克隆一份副本，克隆不会消耗原件：

```typescript
const cloned = input instanceof Request ? input.clone() : null
if (cloned) {
  const body = await cloned.text()
}
```

克隆之后，副本与原件各自可以读一次，业务拿到的仍是没被碰过的原件。

但读 body 本身有代价：大文件上传时把整个 body 读成字符串，内存会飙。所以生产上的做法是设阈值，只对小于 1KB 的 body 采样，超过就直接放弃，只记 `content-length`。

## 读响应体：`clone()` 是必须的

这是拦截 `fetch` 最容易踩的坑。`Response.body` 是一个流，只能被消费一次。如果监控代码调了 `response.text()`，业务代码再调就会抛 `TypeError: body stream already read`。

这一层不写在拦截规范里，但它是“拦截不能改变行为”这条原则的直接推论。正确写法是先克隆：

```typescript
const response = await originalFetch.call(window, input, init)

if (shouldSampleBody(response)) {
  const cloned = response.clone()
  cloned.text().then(body => {
    report({ ...request, status: response.status, bodySize: body.length })
  }).catch(() => {})
}

return response
```

`response.clone()` 会复制一份流，两份互不影响。代价是内存翻倍，所以必须配 `shouldSampleBody` 判断：只看 `content-type` 是 `application/json` 且 `content-length` 小于阈值的响应。

同样的坑在 XHR 上不存在，因为 XHR 的 `responseText` 可以重复读。这是两种实现的一个真实差异，也是“不能只写一套通用逻辑”的原因。

## XHR 在 `send` 上做文章，在 `open` 里记元数据

XHR 的改写点有两个，缺一不可。

`open` 是唯一能拿到 `method` 与 `url` 的时机：

```typescript
const originalOpen = XMLHttpRequest.prototype.open
const originalSend = XMLHttpRequest.prototype.send

XMLHttpRequest.prototype.open = function (method, url, ...rest) {
  // 挂在实例上，send 时再取
  this.__monitor = { method: String(method), url: String(url), startedAt: 0 }
  return originalOpen.call(this, method, url, ...rest)
}

XMLHttpRequest.prototype.send = function (body) {
  const meta = this.__monitor || { method: 'GET', url: '', startedAt: 0 }
  meta.startedAt = performance.now()

  const onLoadEnd = () => {
    report({
      method: meta.method,
      url: meta.url,
      status: this.status,
      ok: this.status >= 200 && this.status < 300,
      duration: performance.now() - meta.startedAt
    })
  }

  // once：同一实例复用时不会把上一轮的监听留在实例上
  this.addEventListener('loadend', onLoadEnd, { once: true })

  return originalSend.call(this, body)
}
```

五个要点。

第一，元数据必须挂在实例上。`open` 与 `send` 是两个独立调用，中间可能隔了很久，只能靠实例属性传递。

第二，用 `loadend` 而不是 `load`。`load` 只在成功时触发，网络失败、超时、主动 `abort` 都不会触发。`loadend` 无论成功失败都会触发，是唯一能覆盖全部结局的钩子。

第三，`status` 在 `loadend` 里读的是最终状态。网络失败时它是 `0`，超时也是 `0`，要靠 `this.statusText` 或事件类型区分，必要时再挂 `error`、`timeout`、`abort` 三个监听补充原因。

第四，必须 `return originalSend.call(this, body)`。少了 `return` 不影响发送——`send` 规范上返回 `undefined`，并不存在可依赖的返回值语义；坚持 `return` 是为了让包装函数与原函数的签名、返回值保持一致，`uninstall` 与单元测试对齐时不会出现意外的差异。

第五，`loadend` 监听必须带 `{ once: true }`。每次 `send` 都新增一个监听且从不移除，实例一旦复用（轮询、把 XHR 包成可重发的客户端、同一个实例连续 `open` 两次再 `send`），上一次的监听仍在，第一次请求会被重复上报一次，用的还是旧的 `method`/`url` 与旧的 `startedAt`。同一实例复用时必须 `{ once: true }`，或者在 `open` 里先移除上次的监听。

`send` 挂在 `XMLHttpRequest.prototype` 上，在 `send` 上面做文章是常见做法，但只说了一半：只改 `send` 拿不到 `url`，必须连 `open` 一起改。

## 时序：拦截必须在业务发请求之前装好

改写是“装上去才生效”，不是“一直有效”。如果 SDK 在业务代码之后才初始化，之前发出的请求全部漏掉。

这就回到初始化顺序的问题。监控 SDK 的脚本必须尽量靠前，且初始化要同步完成。Sentry 一类 SDK 的接入示例都是先在入口文件里 `init`、再渲染应用，这个顺序是对的：

```typescript
init(dsn, [xhrIntegration(), fetchIntegration()])
renderApp()
```

反例是先渲染再初始化：

```typescript
renderApp()
init(dsn, [xhrIntegration(), fetchIntegration()])
```

首屏渲染时发出的接口请求会全部漏采。更糟的是，如果渲染过程本身触发了请求，这些请求的耗时往往是最需要关注的。

还有一个时序细节：拦截器内部调 `report` 时用的通道，不能再走被拦截的 `fetch`，否则会自我递归。要么用原始 `fetch` 的引用，要么用 `sendBeacon` 或图片打点。

## 一次请求的完整埋点结构

把字段拼起来，一条记录长这样：

```typescript
interface RequestRecord {
  method: string
  url: string
  status: number
  ok: boolean
  duration: number
  type: 'fetch' | 'xhr'
  error: string
  timestamp: number
}
```

`type` 字段有必要保留。同一个接口可能被两种方式调用，混在一起统计会失真；排查时也需要知道是哪种实现出的问题。

一条请求从进入到上报的完整链路如下：

```mermaid
flowchart TD
    A["业务调用 fetch 或 xhr"] --> B{"入口类型"}
    B -->|fetch| C["patchedFetch"]
    B -->|xhr| D["prototype.send 重写"]
    C --> E["记录 method 与 url"]
    D --> F["open 阶段已记录 meta"]
    E --> G["调用原始实现"]
    F --> G
    G --> H{"成功"}
    H -->|是| I["读 status 与耗时"]
    H -->|否| J["status 记 0 并保留异常"]
    I --> K["clone 响应体按需采样"]
    J --> L["归一化 RequestRecord"]
    K --> L
    L --> M["入队限流"]
    M --> N["原始通道上报"]
    N --> O["服务端聚合"]
```

`url` 上报前要清洗。查询串里常带时间戳、随机数、签名，原样上报会让聚合维度爆炸：

```typescript
function normalizeUrl(raw: string) {
  try {
    const url = new URL(raw, location.origin)
    return url.origin + url.pathname
  } catch (e) {
    return raw.split('?')[0]
  }
}
```

只保留 `origin` 加 `pathname`，丢掉全部查询参数。如果业务需要区分参数，应该由业务方在请求头里显式传一个业务标识，而不是让监控去猜。

## `instrument` 的组合与幂等

两个改写函数写完之后，需要一个统一入口把它们装上：

```typescript
export function instrument() {
  instrumentFetch()
  instrumentXHR()
}
```

这一步本质是函数的组合：把几个改写动作收进一个 `instrument` 方法统一对外暴露。好处是接入方只需要调一次，不需要知道内部装了几个。

但这里有一个必须解决的问题：重复调用。微前端场景下，主应用与子应用可能各自 `init` 一次，`instrument` 被调两次，`window.fetch` 就被包了两层，每次请求上报两条。

解法是加标记：

```typescript
const INSTALLED = Symbol.for('monitor.instrument.fetch')

function instrumentFetch() {
  const current = window.fetch as typeof fetch & { [INSTALLED]?: boolean }
  if (current[INSTALLED]) return

  const originalFetch = current
  const patched = async function (input, init) { /* ... */ }
  patched[INSTALLED] = true
  window.fetch = patched
}
```

用 `Symbol.for` 而不是字符串键，是为了避免与业务代码的属性名冲突。`Symbol.for` 走全局注册表，不同包实例也能拿到同一个 symbol，这在 monorepo 里多个包各自打包一份 SDK 的场景下很重要。

同样的思路适用于 XHR，标记挂在 `XMLHttpRequest.prototype` 上。

## 与 Resource Timing 的口径对齐

改写拿到的耗时是 `performance.now()` 的差值，从包装函数进入到响应回来。Resource Timing 的 `duration` 是从请求开始到响应结束，包含 DNS、TCP、TLS。

两者数值会有差异，差异来自三处：

| 差异来源 | 表现 | 处理 |
|---|---|---|
| 起点不同 | 包装函数取时早于条目 `startTime`，覆盖区间更宽 | 改写值略大（多出 JS 调用开销） |
| 排队时间 | 连接池排队发生在包装函数等待期间，同样计入改写值 | 条目能用 `requestStart - startTime` 拆出排队，改写层拆不出 |
| 重定向 | 条目把重定向并入 `duration`，改写值也含重定向 | 差异只在 `redirectStart` 等字段是否可读，长尾请求对不上 |

处理方式是明确口径，不要混用。看板上标注“接口耗时”用的是改写值，“资源加载”用的是条目值，两张图不放在一起比较。

如果确实需要细分阶段（DNS、TLS、TTFB），只能从 `PerformanceResourceTiming` 里取，改写层拿不到这些。所以成熟的监控 SDK 会同时装两套：改写层负责状态码与业务字段，`PerformanceObserver` 负责阶段拆解，两套数据靠 `url` 与时间戳关联。

## 上报通道的选择：`fetch`、`XHR`、图片打点

拦截器自己上报时，通道要单独考虑，不能再走被改写的方法。

上报通道的主流做法有三种：`fetch`、`AJAX`、图片 `src`。图片打点用得很多，它把数据序列化后包装进一个 GIF 的请求里，服务端只回一个 1x1 的像素。

这三种经典方式各有适用面，再补一个专为卸载设计的 `sendBeacon`：

| 通道 | 优点 | 缺点 | 适用 |
|---|---|---|---|
| 原始 `fetch` | 支持 POST、支持大 body | 页面卸载时可能被取消 | 常规上报 |
| 原始 `XHR` | 兼容性好 | 同样怕卸载 | 老浏览器 |
| 图片 `src` | 不受跨域限制、卸载也能发 | 只能 GET、长度有限 | 卸载兜底、小数据 |
| `sendBeacon` | 专为卸载设计、不阻塞 | 有大小上限、无响应 | 卸载兜底首选 |

实现上要保持原始引用：

```typescript
const rawFetch = window.fetch.bind(window)
```

这个引用必须在 `instrument` 之前保存，否则拿到的就是被包装过的版本，形成递归。图片打点的写法是把数据序列化后拼到查询串，创建一个 `Image` 对象并设 `src`，浏览器会发一个 GET，服务端返回 1x1 的 GIF。

## API 速览

| 名称 | 作用 | 关键点 |
|---|---|---|
| `window.fetch` | 全局请求函数 | 无原型，只能整体替换 |
| `XMLHttpRequest.prototype.open` | 记录方法与地址 | 唯一能拿到 `url` 的时机 |
| `XMLHttpRequest.prototype.send` | 挂载完成监听 | 监听用 `{ once: true }`，必须 `return` 原方法结果 |
| `loadend` 事件 | 请求结束（含失败） | 比 `load` 覆盖更全 |
| `Response.clone()` | 复制响应流 | 不克隆就读会让业务拿不到 body |
| `Request.clone()` | 复制请求 | 读请求体前必须克隆 |
| `performance.now()` | 高精度计时 | 差值即耗时，单位毫秒 |
| `Symbol.for` | 全局符号注册 | 做幂等标记，跨包实例共享 |
| `navigator.sendBeacon` | 卸载时上报 | 有大小上限，无响应回调 |

## Demo 简单示例

下面这段代码可以直接在页面控制台运行，观察拦截效果：

```javascript
const record = []

// 1. 先保存原始引用
const rawFetch = window.fetch.bind(window)

// 2. 替换 fetch
window.fetch = async function (input, init) {
  const startedAt = performance.now()
  const url = typeof input === 'string' ? input : input.url
  const method = (init && init.method) || (input && input.method) || 'GET'

  try {
    const response = await rawFetch(input, init)
    record.push({
      method,
      url: url.split('?')[0],
      status: response.status,
      ok: response.ok,
      duration: Math.round(performance.now() - startedAt)
    })
    return response
  } catch (e) {
    record.push({ method, url, status: 0, ok: false, duration: Math.round(performance.now() - startedAt) })
    throw e
  }
}

// 3. 改写 XHR
const rawOpen = XMLHttpRequest.prototype.open
const rawSend = XMLHttpRequest.prototype.send

XMLHttpRequest.prototype.open = function (method, url, ...rest) {
  this.__meta = { method, url }
  return rawOpen.call(this, method, url, ...rest)
}

XMLHttpRequest.prototype.send = function (body) {
  const meta = this.__meta || { method: 'GET', url: '' }
  const startedAt = performance.now()
  this.addEventListener('loadend', () => {
    record.push({
      method: meta.method,
      url: String(meta.url).split('?')[0],
      status: this.status,
      ok: this.status >= 200 && this.status < 300,
      duration: Math.round(performance.now() - startedAt)
    })
  }, { once: true })
  return rawSend.call(this, body)
}

// 4. 验证
fetch('/api/user?id=' + Math.random()).then(r => r.text()).then(() => {
  const xhr = new XMLHttpRequest()
  xhr.open('GET', '/api/list?page=1')
  xhr.send()
})

setTimeout(() => console.table(record), 1000)
```

两个可以动手验证的点。把 `response.clone()` 那一步省略，在业务侧再读一次 `response.text()`，会看到 `body stream already read`。把 `loadend` 换成 `load`，然后请求一个不存在的域名，会看到失败请求完全没有记录。

## 项目难点与解决方案

**难点一：改写后必须保证行为完全一致。**

现状是任何细微差异都会让业务出问题，比如返回值变了、`this` 绑定变了、错误被吞了。原因是包装函数处在业务与浏览器之间，是行为契约的中转站。解法是三条硬规则：`this` 必须显式绑定到原对象、必须 `return` 原方法的返回值、必须原样抛出错误。写完用一组回归用例验证：GET、POST、带 `Request` 对象、网络失败、`abort`，五种场景全部对比改写前后的行为。

**难点二：响应体读取与业务消费冲突。**

现状是监控读了 body 之后业务拿不到，报 `body stream already read`。原因是 `Response.body` 是流，只能消费一次。解法是克隆后读副本，并且加采样阈值，只对小体积的 JSON 响应采样。代价是内存翻倍，所以必须设上限，不能让监控读取大文件下载的响应。

**难点三：重复安装导致重复上报。**

现状是微前端或多次 `init` 场景下，`fetch` 被包了多层，一个请求报三条。原因是改写没有幂等保护，每次 `instrument` 都新包一层。解法是用 `Symbol.for` 在函数上打标记，第二次进来直接返回。更彻底的做法是把标记同时打在 `window` 上，记录当前安装者，切主应用时先卸载再安装。

**难点四：上报通道自我递归。**

现状是拦截器用 `fetch` 上报，上报请求又被拦截器捕获，再上报，形成指数级增长。原因是没有区分“业务请求”与“监控请求”。解法是两个：保存原始 `fetch` 引用专供上报使用，或者在请求上加一个内部标记头，拦截器看到这个头就直接放行不记录。

## 面试考点精讲

### 题目1：为什么 `fetch` 不能像 XHR 一样改原型

**【标准答案】**
> 因为 `fetch` 是挂在 `window` 上的普通函数，没有 `prototype`；XHR 是构造函数，方法在 `XMLHttpRequest.prototype` 上，改原型就能影响所有实例。

① **两者的形态差异**：`typeof fetch` 返回 `function`，`typeof fetch.prototype` 返回 `undefined`。没有原型对象，就没有可以挂方法的载体。`XMLHttpRequest` 是构造函数，`open`、`send` 都定义在它的 `prototype` 上，改写原型方法即可覆盖所有实例。

② **只能整体替换**：`window.fetch = patchedFetch`，在替换前把原函数存进一个变量，包装函数内部调原函数，这样既插入了逻辑又保留了原始行为。替换的时机必须在业务代码发请求之前。

③ **替换必须保住三个行为**：`this` 绑定到 `window`（否则可能抛 `Illegal invocation`）、返回值必须是原始 `Response`（业务可能用 `body.getReader()`）、异常必须原样抛出（否则业务的 `catch` 不再触发）。

④ **代价与取舍**：整体替换是全局性的，一旦包装函数写错，页面所有请求都受影响，而 XHR 改原型至少还能通过 `delete` 恢复。之所以仍然接受这个风险，是因为没有其他手段能在不侵入业务代码的前提下拿到状态码与耗时。降低风险的办法是把包装函数写得足够薄，只做记录不做干预，并且提供 `uninstall` 把原函数放回去。

**【机制串联】**
`init` 时保存 `const raw = window.fetch` → 用包装函数替换 `window.fetch` → 业务调用 `fetch` 进入包装 → 包装内调 `raw.call(window, input, init)` → 拿到 `Response` 后记录状态与耗时 → 原样返回 `Response` → 异常路径记录后 `throw`。

**【场景延伸】**
- 页面里有第三方库缓存了 `window.fetch` 的引用。答：它拿到的是替换前的函数，不会经过拦截，这部分请求会漏采，属于改写的固有盲区。
- 需要在拦截器里读请求体。答：`Request` 实例先 `clone()` 再读，字符串入参直接读 `init.body`，大 body 只记 `content-length`。

**【追问】**
- 为什么不能给 `fetch` 加一个 `prototype` 再改。答：`Function.prototype` 是所有函数共享的，改它会影响整个页面所有函数调用，风险不可控。
- 替换后如何恢复。答：保存原函数引用，提供 `uninstall` 方法把它赋回 `window.fetch`，同时清掉幂等标记。

**【易错】** 以为改了 `window.fetch` 就万事大吉。模块内部通过闭包缓存的 `fetch` 引用、Service Worker 里的请求、`sendBeacon` 都不会经过这个包装。

### 题目2：拦截 `fetch` 读响应体，为什么会破坏业务

**【标准答案】**
> 因为 `Response.body` 是只能消费一次的流。监控读了 `text()` 或 `json()`，业务再读就会抛 `body stream already read`。

① **流的单次消费语义**：`Response.body` 是 `ReadableStream`，一旦被读取并读完，流就关闭了。`text()`、`json()`、`arrayBuffer()` 都是消费操作，第二次调用必然失败。这不是浏览器的限制，是流模型的设计。

② **正确做法是克隆**：`response.clone()` 复制一份独立的流，监控读副本，业务读原件。克隆的代价是内存翻倍，因为两份流各自持有缓冲区。

③ **必须配采样阈值**：只对 `content-type` 是 JSON 且 `content-length` 小于阈值的响应克隆读取。大文件下载、视频流的响应绝不能克隆，否则内存瞬间打满，页面直接崩。

④ **代价与取舍**：不读 body 就拿不到业务错误码，很多接口 HTTP 200 但 body 里是 `{ code: 500 }`，只看状态码会把失败当成功。所以读是必要的，但要限定在可控范围内。之所以不做“读完再把流塞回去”，是因为流的内部状态无法重建，`clone` 是唯一安全的手段。

**【机制串联】**
业务调 `fetch` → 包装函数拿到 `Response` → 判断是否需要采样 → `response.clone()` 得到独立流 → 读副本的 `text()` → 解析业务错误码 → 上报 → 把原始 `Response` 返回给业务 → 业务正常消费自己的那份流。

**【场景延伸】**
- 接口返回 200 但 body 里 `code` 不为 0。答：这正是必须读 body 的理由，只看 `response.ok` 会把业务失败统计成成功。
- 大文件下载接口。答：按 `content-type` 或 `content-length` 排除，只记录状态与耗时，不克隆响应。

**【追问】**
- `clone()` 之后还需要 `await` 吗。答：不需要，`clone` 是同步的，返回一个新的 `Response`，读它的 body 才是异步操作。
- 为什么不在拦截器里把 body 缓存下来再重建一个 `Response`。答：重建需要把整个 body 读进内存，对二进制与大响应不可接受，且会丢失原始流的背压特性。

**【易错】** 用 `response.json()` 直接读原始响应。这在业务只读一次的场景下不报错，但只要业务之后还要读，就一定崩，而且崩的位置在业务代码里，排查方向会被误导。

### 题目3：拦截器如何做到幂等，避免重复上报

**【标准答案】**
> 在改写后的函数上打一个全局符号标记，安装前先检查，已安装就直接返回。同时保存原始引用，上报走原始通道，避免自我递归。

① **重复安装的来源**：微前端主子应用各自 `init`、同一个页面引入两份 SDK、热更新重复执行入口脚本，三种情况都会让 `instrument` 被调多次，`window.fetch` 被包多层。

② **标记的选择**：用 `Symbol.for('monitor.instrument.fetch')` 而不是字符串键。`Symbol.for` 走全局注册表，即使 monorepo 里两个包各自打包了一份 SDK，拿到的也是同一个符号，标记能互相看见。字符串键则可能被业务代码的同名属性撞上。

③ **原始引用要提前保存**：`const raw = window.fetch` 必须在第一次包装前执行，并且保存在模块作用域里。上报时用 `raw` 而不是 `window.fetch`，否则上报请求会被自己的拦截器捕获，形成递归。

④ **代价与取舍**：打了标记之后，第二个安装者无法覆盖第一个的配置，比如后安装的想开 body 采样就做不到。之所以仍这样做，是因为重复包装的后果（重复上报、性能损耗、异常行为）远大于配置不生效。要支持多实例，正确做法是让第一个安装者暴露一个 `updateConfig` 方法，而不是重新包装。

**【机制串联】**
`instrument()` 被调用 → 读取 `window.fetch[Symbol.for('monitor.instrument.fetch')]` → 已为真则直接返回 → 否则保存原函数引用 → 创建包装函数并打标记 → 赋回 `window.fetch` → 上报走保存的原始引用。

**【场景延伸】**
- 主应用与子应用都用同一个 SDK。答：第二个安装者检测到标记直接跳过，两边的配置以先安装的为准，需要区分配置就让子应用传自定义头。
- 热更新后入口脚本重新执行。答：标记挂在函数对象上，热更新替换模块不会清掉它，因此不会重复包装。

**【追问】**
- 为什么不用 `window.__monitor_installed__` 这种全局布尔值。答：会污染全局命名空间，且多个 SDK 之间会互相干扰，符号标记只对自己可见。
- 卸载时要不要清标记。答：要，`uninstall` 里恢复原函数的同时删掉标记，否则再次安装会误判为已安装。

**【易错】** 只在模块顶层写一个 `let installed = false`。模块被打包进多个 chunk 时会有多份实例，各自持有一份 `installed`，幂等完全失效。

## 参考文档

**标准与规范**

- MDN `WindowOrWorkerGlobalScope.fetch`：https://developer.mozilla.org/zh-CN/docs/Web/API/fetch
- MDN `Response.clone`：https://developer.mozilla.org/zh-CN/docs/Web/API/Response/clone
- MDN `Request.clone`：https://developer.mozilla.org/zh-CN/docs/Web/API/Request/clone
- MDN `XMLHttpRequest`：https://developer.mozilla.org/zh-CN/docs/Web/API/XMLHttpRequest
- MDN `XMLHttpRequest: loadend event`：https://developer.mozilla.org/zh-CN/docs/Web/API/XMLHttpRequest/loadend_event
- Streams 规范：https://streams.spec.whatwg.org/

**性能与观测**

- Resource Timing 规范：https://www.w3.org/TR/resource-timing/
- MDN `PerformanceResourceTiming`：https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceResourceTiming
- `Symbol.for` 与全局符号注册表：https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Symbol/for
- `navigator.sendBeacon`：https://developer.mozilla.org/zh-CN/docs/Web/API/Navigator/sendBeacon

**工程实践**

- Sentry 的 fetch 与 XHR 拦截实现：https://docs.sentry.io/platforms/javascript/configuration/integrations/
- OpenTelemetry 浏览器插桩说明：https://opentelemetry.io/docs/languages/js/instrumentation/

## 总结

接口监控只有改写这一条路，改写的关键不在“插进去”，在“插进去之后行为不变”。

`fetch` 没有原型，只能整体替换，替换时必须保住 `this` 绑定、返回值、异常抛出这三件事。读响应体前必须 `clone()`，并且配采样阈值，否则不是业务崩就是内存崩。XHR 要同时改 `open` 与 `send`，前者拿 `url`，后者挂 `loadend`（记得 `{ once: true }`），少一个字段就缺一半。

时序上，拦截必须早于业务发请求，SDK 的初始化不能是异步的。上报通道必须走原始引用或信标，不能走被改写的方法，否则会自我递归。最后是幂等，用 `Symbol.for` 打标记，别用模块级布尔值，模块被复制一份就失效。
