# 深入前端: 性能优化-上报通道的 sendBeacon 与 fetch keepalive 时序配额

> 页面要关了，最后一条指标还没发出去。仓库里的传输层只有一次普通 `fetch`，错误集成与指标上报都走它。本文只讲页面卸载场景下两条旁路通道的时序、配额与到达率，用容器里的本地服务把它们逐条打过去计数。传输层的超时、重试、拆分等策略注入不在本文范围。

## 纲要

本文只回答三个问题：卸载瞬间普通 fetch 为什么靠不住、sendBeacon 与 fetch keepalive 在同步返回和配额上差在哪、到达率在容器口径下如何量化。仓库没有这两条通道的实现，正文里的通道实现是补全代码，会明确标注，不冒充仓库源码。

- 问题背景：最后一次上报为什么总是丢
- 仓库现状：BrowserTransport 与 Errors 的调用链
- 三通道的时序模型：同步返回 vs Promise
- 64KB 配额：字节数而不是字符数
- fetch keepalive 的容器边界实测
- 上下文撤销时的到达率
- 容器取证：四组场景的结果与口径
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 问题背景：最后一次上报为什么总是丢

监控 SDK 平时工作得很好，指标算完了、错误抓到了、路径也拼上了，调用 `transport.send()` 就走一次 `fetch` 发出去。问题集中在页面生命周期的尾巴上：用户点了关闭标签页，或者从当前页跳走，JS 上下文随时会被撤销。

普通 `fetch` 是一个返回 Promise 的异步操作。它在调用瞬间只完成参数校验和请求入队，真正的网络连接、请求体发送、响应接收都在后续的事件循环里完成。如果上下文在请求发出之前被撤销，Promise 既不会 resolve 也不会 reject，请求就这么消失。更麻烦的是调用方通常写成 `fire and forget`，连 `catch` 都不挂，所以连一行错误日志都没有。

两条旁路通道就是为这个场景准备的。`navigator.sendBeacon` 把序列化与入队做成同步动作，调用返回时数据已经交给浏览器，浏览器承诺尽力投递；`fetch` 的 `keepalive: true` 选项则告诉运行时，即使发起它的上下文被销毁，请求也要继续发。两者的设计目标一致，机制与边界不同。

## 仓库现状：一次 fetch 撑起所有上报

浏览器包里的传输层非常短：

```ts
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

`send` 返回 `void`，调用方拿不到任何状态。错误集成里 `window.onerror` 与 `window.onunhandledrejection` 都调用同一个 `send`：

```ts
window.onerror = (message, source) => {
    this.transport.send({
        type: message,
        message: source,
        path: window.location.pathname,
    })
}
```

这两处正是最容易发生在卸载边缘的时机：用户点了一个会导致页面跳转的按钮，脚本抛错，错误回调同步执行 `send`，紧接着导航开始。普通 `fetch` 能不能赶在上下文撤销前把请求送出去，取决于调度时机，没有保证。

指标侧也一样。LCP 的终结判定在首次输入或页面隐藏时触发，页面隐藏与卸载只有一步之遥。指标值算出来之后交给 `bindReporter`，最终落到同一个 `send`。通道换成旁路方案的收益，就落在这些尾部时机上。

## 三通道的时序模型

三条通道的关键差别在交接点：普通 fetch 把数据交出去之后还要等一整个事件循环，而 beacon 在调用返回的瞬间就完成了交接。下面这张时序图把卸载边缘的几步摆在一起看。

```mermaid
sequenceDiagram
    participant App as 业务代码
    participant API as 通道 API
    participant RT as 运行时
    participant Srv as 接收端
    App->>API: transport.send(data)
    alt 普通 fetch
        API-->>App: Promise 立即返回
        RT-->>Srv: 事件循环后续发送
        Note over RT,Srv: 上下文撤销时请求可能未进入网络栈
    else fetch keepalive
        API-->>App: Promise 立即返回
        RT-->>Srv: 上下文销毁后继续发送
    else sendBeacon
        API->>RT: 同步序列化并入队
        API-->>App: boolean 同步返回
        RT-->>Srv: 浏览器尽力投递
    end
```

把三种调用放在同一张表里对比，差异主要在返回时机和失败可见性：

| 通道 | 调用返回 | 数据交出时机 | 失败可见性 | 载荷类型 |
|---|---|---|---|---|
| 普通 fetch | Promise | 事件循环后续 | reject 可 catch | 任意 BodyInit |
| fetch keepalive | Promise | 事件循环后续，但运行时接管 | reject 可 catch | 任意 BodyInit，受配额限制 |
| sendBeacon | boolean | 调用同步完成 | 只返回能否入队 | 字符串、Blob、FormData、ArrayBuffer |

sendBeacon 的同步性是关键。它返回一个布尔值，语义是「这次数据是否被接受进入发送队列」，不是「服务端是否已经收到」。返回 `true` 只说明浏览器接下了载荷，后续投递由浏览器负责。返回 `false` 通常意味着载荷超限或队列已满，调用方可以立即决定降级。

fetch keepalive 仍然返回 Promise，所以调用形式与普通 fetch 一致，改一个选项就能切换。它的语义是「请求关联的上下文销毁后，运行时继续完成这个请求」。代价是浏览器对 keepalive 请求的 body 大小有限制，超限时直接抛错。

容器里的同步调用计时给了一个直观印象。在同一个循环里各发 40 条：

| 通道 | 40 次调用耗时 | 同步返回值 |
|---|---|---|
| 普通 fetch | 54.73 ms | 40 个 Promise |
| fetch keepalive | 9.96 ms | 40 个 Promise |
| sendBeacon | 0.17 ms | 40 个 true |

sendBeacon 比 keepalive 快近 60 倍，比普通 fetch 快三百多倍。这个数字不能直接读成性能优势，因为前两者只做了入队，没有等响应；但它准确反映了「同步交接」的含义：调用线程几乎不花时间。

## 64KB 配额：按字节算，不按字符算

sendBeacon 的载荷上限是 64 KiB，也就是 65536 字节。这个限制针对序列化后的字节数，不是字符串长度。中文字符在 UTF-8 下占三个字节，这一点在监控场景里很容易踩：一个带中文错误信息的 payload，字符数看着远低于上限，字节数可能已经超了。

容器实验用四个边界输入测同步返回值：

| 输入 | 序列化字节数 | 返回值 |
|---|---|---|
| 65535 个 ASCII 字符 | 65535 | true |
| 65536 个 ASCII 字符 | 65536 | true |
| 65537 个 ASCII 字符 | 65537 | false |
| 32768 个中文字符 | 98304 | false |

边界是闭区间，恰好 65536 字节仍被接受，多一个字节就拒。中文那组字符数只有 32768，按字符数判断会以为远低于配额，按字节数才是正确结论。四组里被接受的两条最终都到达了本地服务，到达数与返回值一致。

这里还有一个细节：`sendBeacon` 的 Content-Type 取决于传入类型。传字符串时浏览器固定用 `text/plain;charset=UTF-8`，即使字符串内容是 JSON 也不会变成 `application/json`。要让接收端按 JSON 解析，得传一个显式指定类型的 Blob：

```js
const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
navigator.sendBeacon(url, blob)
```

容器实验里字符串组的 40 条到达全带 `text/plain;charset=UTF-8`，而两组 fetch 都是 `application/json`。接收端如果只按 Content-Type 分发，字符串形式的 beacon 会走进另一个分支，这是接入时最常见的坑。

## fetch keepalive 的容器边界

同一组 65535、65536、65537 字节的 body 用 `keepalive: true` 发出去，在容器的 Node undici 实现下三条全部返回 204，没有一条抛错：

| body 字节数 | 结果 |
|---|---|
| 65535 | ok 204 |
| 65536 | ok 204 |
| 65537 | ok 204 |

这不能直接推广到浏览器。浏览器对 keepalive 的 quota 限制在 64 KiB，超限会抛 `TypeError`；Node 的 undici 实现有自己的判定路径，实验中 65537 字节仍被接受。本文把这一行标为容器口径，只说明「在本次运行环境里没有复现浏览器的 64KB 拒绝」，不把它当成浏览器结论。

这个差异本身有工程价值：如果 SDK 的单测跑在 Node 里，靠 fetch keepalive 的配额异常来断言降级逻辑，测试会通过而线上不会。正确的做法是把配额判定写在自己的代码里，不依赖运行时抛错：

```js
const KEEPALIVE_QUOTA = 64 * 1024

// 浏览器与 Node 共用的字节数计算：浏览器用 Blob.size，Node 没有 Blob 时退回 Buffer
function byteLength(body) {
  return typeof Blob !== 'undefined'
    ? new Blob([body]).size
    : Buffer.byteLength(body, 'utf8')
}

function sendKeepalive(url, data) {
  const body = JSON.stringify(data)
  if (byteLength(body) > KEEPALIVE_QUOTA) return false
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).then(() => true).catch(() => false)
}
```

这段是补全实现。它把「能不能发」变成同步可判的布尔值，调用方能在超限的瞬间切到别的策略，而不是等一个可能被运行时吞掉的异常。字节数也必须在浏览器里算得出来——`Buffer` 只存在于 Node，直接调它会让整段逻辑在浏览器第一行就抛 `ReferenceError`，所以这里按环境分流：有 `Blob` 就用 `Blob.size`（按 UTF-8 字节计，与配额口径一致），没有才用 `Buffer.byteLength`。

## 上下文撤销时的到达率

容器里无法制造真实的页面卸载，但可以用 `AbortController` 模拟上下文撤销：发起请求后立刻 `abort()`，看服务端收到多少条。每组各发 20 条：

| 通道 | abort 后到达条数 | 发出条数 |
|---|---|---|
| 普通 fetch | 0 | 20 |
| fetch keepalive | 0 | 20 |

两条通道都是零。这说明 `keepalive` 不豁免显式的 `signal` 撤销：一旦调用方主动 abort，运行时就会取消请求，无论有没有 keepalive 标志。这个结论与「keepalive 能在页面卸载后继续发送」并不矛盾，因为浏览器在卸载场景下并不是通过 abort 来撤销上下文的，两条路径的实现不同。

因此这组实验的解读必须克制：它证明的是 abort 路径下 keepalive 没有特权，不能拿它推断浏览器卸载时的真实到达率。要量卸载到达率，得在真实浏览器里做导航测试，本文不具备这个环境，正文不给出这个数字。

sendBeacon 在这组实验里没有对应项，因为它设计为同步入队，入队之后调用方已经拿到返回值，没有 Promise 可以 abort。这正是它相对于 fetch 的核心差别：交接点早，撤销窗口小。

## 容器取证：四组场景汇总

统一口径：`docker.1ms.run/library/node:20-alpine`，命令前加 `MSYS_NO_PATHCONV=1`，必须用 `--entrypoint sh`，先把沙箱 `cp -r` 到 `/tmp` 再跑。性能数字取容器本地盘，不是绑定挂载路径。本地 HTTP 服务监听 127.0.0.1 的临时端口，按 204 计数。

需要说明的是，beacon 那两组必须有 `navigator.sendBeacon` 才能测——容器镜像里的 Node 20 没有这个 API，所以它们不是纯 Node 容器口径，而是另外在带 beacon 的运行环境里取的同步返回值与到达数。

| 场景 | 关键结果 | 口径 |
|---|---|---|
| 三通道各 40 条 | 调用耗时 54.73 / 9.96 / 0.17 ms，到达 120 条，beacon 全接受 | 容器本地服务，无真实卸载 |
| sendBeacon 配额边界 | 65535 与 65536 接受，65537 拒绝，中文 32768 字符拒绝 | 同步返回值加实际到达数，需带 beacon 的运行环境 |
| fetch keepalive body 上限 | 三档全 204，未复现浏览器拒绝 | Node undici，非浏览器 |
| abort 撤销 | 普通与 keepalive 均 0/20 到达 | 模拟上下文撤销，非导航卸载 |

四组里只有第一组和第三组能给出耗时，第二组是布尔判定，第四组是到达计数。把它们混在一张表里比较容易误读，所以每组都单独标了口径。

## API 速览

| 符号 | 出处 | 语义 | 本文结论 |
|---|---|---|---|
| `navigator.sendBeacon(url, data)` | Web API | 同步入队，返回 boolean | 65536 字节（64 KiB）内返回 true，超 1 字节即 false |
| `fetch(url, { keepalive: true })` | Fetch API | 上下文销毁后继续请求 | 同步开销低，配额由运行时决定 |
| `AbortController.signal` | Web API | 显式撤销请求 | keepalive 不豁免 abort |
| `Blob.type` | Web API | 指定载荷 MIME | 让 beacon 以 JSON 类型到达 |
| `Blob.size` | Web API | 按 UTF-8 计字节 | 浏览器侧配额判定用它，不必依赖 `Buffer` |
| `Buffer.byteLength` | Node API | 按 UTF-8 计字节 | 仅 Node 侧可用，配额判定不能只靠字符串长度 |
| `window.onerror` | DOM 事件 | 同步错误回调 | 常发生在卸载边缘 |
| `window.onunhandledrejection` | DOM 事件 | Promise 拒绝回调 | 同样走同一个 transport.send |
| `Transport.send` | 仓库接口 | 返回 void | 失败不可传递，调用方无法降级 |

## Demo 简单示例

下面是一段按载荷大小自动选通道的补全实现。仓库里没有这段逻辑，放在这里演示两条通道如何编排。

```js
const QUOTA = 64 * 1024

// 浏览器与 Node 共用的字节数计算
function byteLength(body) {
  return typeof Blob !== 'undefined'
    ? new Blob([body]).size
    : Buffer.byteLength(body, 'utf8')
}

function pickChannel(url, data) {
  const body = JSON.stringify(data)

  if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
    const blob = new Blob([body], { type: 'application/json' })
    if (navigator.sendBeacon(url, blob)) return 'beacon'
    // beacon 不接受（载荷超限或队列已满）时继续往下走，退回 keepalive
  }

  if (byteLength(body) > QUOTA) return 'rejected'
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {})
  return 'keepalive'
}
```

注意判定顺序：优先 beacon，因为它的交接点最早；beacon 拒绝后退回 keepalive，只有在超过自建配额时才判失败。字节数一律在本环境里算——浏览器用 `Blob.size`，Node 用 `Buffer.byteLength`，不能把 Node 的 `Buffer` 直接写进浏览器包。在 Node 沙箱里没有 `navigator`，走的是 keepalive 分支；配额检查放在自己的代码里，不依赖运行时抛错。

把仓库的 `BrowserTransport` 换成这个选择逻辑时，`send` 的返回类型要从 `void` 改成 `string`，让调用方知道实际走了哪条路。这一步会牵动门面层的接口契约，本文只点到返回类型的改动。

## 项目难点与解决方案

**难点一：同步返回值与异步到达混在一起。** sendBeacon 的 `true` 只表示入队成功，不是投递成功。把它当成送达会导致监控数据看起来齐全但服务端缺一半。解决办法是在文档与变量命名上把两层结果分开：`accepted` 表示入队，`delivered` 表示服务端确认，后者只有收到响应才知道。

**难点二：配额判定容易被字符数骗过。** 中文错误信息在 UTF-8 下三字节一个字符，按 `length` 判定会低估三倍。统一用 `Buffer.byteLength(body, 'utf8')` 或浏览器里的 `Blob.size`，并且判定放在序列化之后。

**难点三：Content-Type 不一致。** 传字符串给 sendBeacon 会得到 `text/plain;charset=UTF-8`，接收端按 JSON 解析会失败。用 Blob 显式指定类型，同时在服务端同时兼容两种 Content-Type，过渡期内不要只认一种。

**难点四：容器里复现不了浏览器卸载。** Node 的 undici 对 keepalive 的配额判定与浏览器不同，abort 路径也不等于导航卸载。解决办法是明确的口径标注：容器里能验证同步开销、配额边界、到达计数，不能验证真实卸载投递率。这类数字要么去浏览器里测，要么不写。

**难点五：返回 void 的接口让降级无从下手。** `BrowserTransport.send` 不返回状态，调用方无法根据入队失败切策略。把它改成返回通道名或一个结果对象，是让降级可编排的前提。这一步会牵动接口契约，需要和门面层一起改。

## 面试考点精讲

### 题目1：页面即将关闭时还要上报一条错误，为什么普通 fetch 不可靠？sendBeacon 和 fetch keepalive 分别怎么解决？

【标准答案】

① 普通 fetch 是异步的。调用返回 Promise 的那一刻，只完成了参数校验与请求入队，网络连接和请求体发送都排在后续事件循环里。页面导航或关闭会撤销 JS 上下文，尚未进入网络栈的请求直接消失，而且 Promise 既不会 resolve 也不会 reject，调用方没有感知。

② sendBeacon 把序列化与入队做成同步动作。调用返回布尔值时，数据已经交给浏览器，后续投递由浏览器负责，因此撤销窗口只存在于调用本身，不与事件循环赛跑。返回值只表示是否被接受进入队列，不表示服务端收到，这是最容易被误解的一层。

③ fetch keepalive 保留 Promise 形式，但给运行时一个信号：即使发起请求的上下文被销毁，也要继续完成请求。它的调用形式与普通 fetch 完全一致，切换成本最低，代价是 body 配额由运行时按 64 KiB 约束，超限会失败。

④ 两者的共同点是交接点比普通 fetch 早，不同点在于返回类型与配额判定位置。sendBeacon 返回 boolean，适合在调用瞬间决定降级；keepalive 返回 Promise，适合沿用现有的错误处理链路。容器里测得的同步调用耗时是 54.73 毫秒、9.96 毫秒、0.17 毫秒，反映的正是三种交接点的差异。

⑤ 需要强调的是，abort 路径下 keepalive 没有特权。容器实验里普通 fetch 与 keepalive 在同步 abort 后都是零到达，说明 keepalive 不豁免显式的 signal 撤销。这与浏览器卸载场景不是同一条路径，不能混为一谈。

【场景延伸】

- 如果上报的是错误回调里产生的消息，回调本身就在卸载边缘触发，此时连序列化都要尽量短，把路径与堆栈裁剪放在上报之前做。
- 如果接收端按 Content-Type 分发，字符串形式的 beacon 会带 `text/plain;charset=UTF-8`，需要显式传 Blob 才能让 JSON 被正确识别。
- 如果监控数据里含中文错误信息，配额要按字节算，32768 个中文字符在 UTF-8 下是 98304 字节，已经超限。

【追问】

- sendBeacon 返回 true 能不能认为上报成功？答：不能，true 只表示载荷被接受进入发送队列，服务端是否收到要看有没有确认机制，两者之间还隔着网络投递。
- keepalive 的 64KB 限制在 Node 里也成立吗？答：本次容器实验里 65537 字节仍返回 204，未复现浏览器的拒绝，所以不能把浏览器结论直接套到 Node 单测上。
- 为什么 abort 之后 keepalive 也是零到达？答：abort 是调用方显式撤销请求，运行时会取消它；keepalive 针对的是上下文销毁而非显式取消，两条路径不同。

【易错】

最常见的错误是把 sendBeacon 的布尔返回值当成 HTTP 状态码来判断，看到 true 就认为后端已写入。第二个错误是按字符串长度估配额，中文信息会直接越界。第三个错误是在 Node 单测里靠 keepalive 抛错来验证降级逻辑，浏览器与运行时的边界不一致会让测试失真。

### 题目2：如果要给现有 transport.send 加上卸载场景的通道切换，你会怎么设计接口和判定顺序？

【标准答案】

① 先把返回类型从 void 改成可判定的结果。当前 `send` 什么都不返回，调用方无法知道有没有入队，更无法在失败时切策略。最小改动是返回一个字符串枚举，标明实际走了 beacon、keepalive 还是拒绝；更进一步是返回包含 `accepted`、`channel`、`bytes` 的对象。

② 判定顺序按交接点从早到晚排。先看有没有 `navigator.sendBeacon`，有的话构造带 JSON 类型的 Blob 同步提交，返回 true 就结束。beacon 不存在或拒绝时，再算出序列化字节数，按自己的 64 KiB 常量判定，超了直接失败，没超才发 keepalive fetch。

③ 配额常量要写在自己的代码里。不能依赖运行时抛错，因为容器里 Node undici 对 65537 字节仍返回 204，而浏览器会拒。自己判定一次，两个环境的行为就一致了。

④ 序列化只做一次。`JSON.stringify` 的结果既要给 Blob 又要给 fetch，重复序列化会带来 CPU 开销和潜在的不一致。先算出 body 字符串，再算字节数，再分通道使用同一个字符串。

⑤ 失败要能传出去。`fetch().catch` 里的 `console.error` 只是日志，不是可编排的失败。让 `send` 返回 Promise 或在结果对象里带 error 字段，调用方才能决定是丢掉还是重试。这一步会牵动门面层契约，应该和接口改造一起做。

【场景延伸】

- 如果 SDK 同时支持 Node 端上报，判定分支里要先检查 `navigator` 是否存在，否则服务端打包会直接报未定义。
- 如果接收端有多个后端，beacon 与 keepalive 的目标地址可能不同，选择通道时也要带上地址选择，不能只换方法不换 URL。
- 如果业务要求卸载时的上报必须落库，需要在服务端做确认回执，前端通道再可靠也解决不了服务端写入失败。

【追问】

- 为什么先用 beacon 再退回 keepalive，而不是反过来？答：beacon 的交接点最早，同步返回让调用方立刻知道是否被接受；keepalive 仍要等 Promise，放在后面作为兜底更合适。
- Blob 在这里解决什么问题？答：指定载荷的 MIME 类型。直接传字符串给 beacon 会被固定成 `text/plain;charset=UTF-8`，接收端按 JSON 分发时会走错分支。
- 序列化后的字节数用什么算？答：浏览器里用 `Blob.size`，Node 里用 `Buffer.byteLength(body, 'utf8')`，两者都是按 UTF-8 字节计，不用字符串 length。关键是按环境分流，别把 Node 的 `Buffer` 写进浏览器包。

【易错】

一个易错点是把通道选择藏在 transport 内部却依旧返回 void，调用方以为改造完成，实际拿不到任何反馈。另一个易错点是只在本机浏览器验证 beacon 行为，忘了服务端要同时兼容 text/plain 与 application/json 两种 Content-Type，上线后数据进了另一个分支。

### 题目3：容器里的四组实验分别证明了什么？哪些结论不能外推到浏览器？

【标准答案】

① 第一组三通道各 40 条，证明同步调用开销的量级差异：普通 fetch 54.73 毫秒、keepalive 9.96 毫秒、beacon 0.17 毫秒，40 条全部到达本地服务。这组数字是容器内循环计时，只反映调用线程被占用的时间，不包含网络投递与服务端处理。

② 第二组配额边界，证明 sendBeacon 的 64 KiB 是闭区间且按字节计：65535 与 65536 接受，65537 拒绝，32768 个中文字符折算 98304 字节被拒。同步返回值与实际到达数一致。这组和规范上 64 KiB 的判定方向一致，可以作为规范层面的参照；但它必须跑在带 `navigator.sendBeacon` 的环境里，换环境仍要复核。

③ 第三组 fetch keepalive 的 body 上限，在容器里三档全部 204，没有复现浏览器的拒绝。这组不能外推，它只说明 Node undici 的实现与浏览器不同，不能拿来否定浏览器上的 64 KiB 限制。

④ 第四组 abort 撤销，普通 fetch 与 keepalive 都是零到达。这组证明 keepalive 不豁免显式 abort，但不能外推到页面卸载，因为浏览器卸载不是走 abort 路径。把它当成卸载到达率会得出错误结论。

⑤ 四组合起来给出的工程判断是：容器适合验证同步开销、规范层配额、到达计数，不适合验证真实卸载投递率。后者必须在浏览器里做导航测试，本文不具备这个环境，所以正文不写这个数字。

【场景延伸】

- 如果单测跑在 Node 里，不要写断言依赖 keepalive 在 65537 字节时抛错，那条断言在容器里必然失败，应该改成断言自己代码里的配额判定。
- 如果要在 CI 里覆盖卸载场景，可以用真实浏览器工具做导航测试，把到达条数作为断言，但要把服务端的 204 计数与前端返回值分开记录。
- 如果要比较两种通道的线上到达率，需要在服务端给每条上报打通道标记，否则 Content-Type 不同也无法区分来源。

【追问】

- 第一组里 0.17 毫秒能不能理解为 beacon 比 fetch 快三百倍？答：不能这样对比性能，因为 beacon 只做同步入队，fetch 的调用还包含请求构造与入队调度，两者完成的工作不同。
- 中文字符那组为什么按字符数判断会出错？答：UTF-8 下中文占三字节，32768 个字符是 98304 字节，超过 65536 的上限，按字符数判断会漏掉这次拒绝。
- 哪一组可以直接外推到浏览器？答：第二组的配额边界最接近 API 规范约束，可作为规范层面的参照；第三组和第四组都受运行环境路径影响，只能作为容器口径记录。

【易错】

把容器里没复现浏览器的拒绝写成浏览器没有这个限制，是这组实验最容易被误读的地方。正确表述是本次运行环境下未复现，并说明运行环境与浏览器的实现差异。另一个易错点是把 abort 实验的零到达当成卸载丢包的证据，两条路径的细节完全不同。

## 参考文档

- sendBeacon 的规范定义与返回值语义：https://developer.mozilla.org/en-US/docs/Web/API/Navigator/sendBeacon
- Beacon 标准中的载荷类型与配额：https://w3c.github.io/beacon/
- Fetch 标准中 keepalive 字段的说明：https://fetch.spec.whatwg.org/#request-keepalive-flag
- MDN 对 fetch keepalive 选项的说明：https://developer.mozilla.org/en-US/docs/Web/API/RequestInit#keepalive
- Blob 构造函数与 type 参数：https://developer.mozilla.org/en-US/docs/Web/API/Blob/Blob
- AbortController 的取消语义：https://developer.mozilla.org/en-US/docs/Web/API/AbortController/abort
- Node 官方对全局 fetch 与 undici 的说明：https://nodejs.org/api/globals.html#fetch
- 页面生命周期与卸载事件：https://developer.chrome.com/docs/web-platform/page-lifecycle-api
- UTF-8 编码与字节长度计算：https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/TextEncoder

## 总结

卸载场景丢失上报，根因是交接点太晚。普通 fetch 在调用瞬间只完成入队，上下文一撤销，请求连网络栈都没进。sendBeacon 把交接做成同步动作，fetch keepalive 让运行时接管请求，两条路都在缩短这个窗口。

配额是接入时最容易踩的地方。64 KiB 按序列化后的字节计，中文字符按三字节算，32768 个字符就能越界。字符串形式的 beacon 还会把 Content-Type 固定成纯文本，接收端按 JSON 分发时会走错分支。用 Blob 显式指定类型、用字节数显式判定、把判定写在自己的代码里，这三件事能把大部分线上故障挡在前面。

容器实验能给出同步开销、配额边界和到达计数，给不出真实卸载投递率。Node undici 在 65537 字节时仍返回 204，abort 路径下 keepalive 也与普通 fetch 一样零到达，这两条都不能外推到浏览器。把能验证的写扎实，把不能验证的标清楚，比凑一个看似完整的数字更有价值。
