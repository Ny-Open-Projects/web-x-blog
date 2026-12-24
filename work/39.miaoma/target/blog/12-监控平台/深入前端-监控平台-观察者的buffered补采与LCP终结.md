# 深入前端: 监控平台-观察者的 buffered 补采与 LCP 终结

> 脚本晚于用户操作加载，是监控 SDK 的常态。指标条目在订阅之前就已经进了性能时间线，晚注册的观察者能不能把它们捞回来；LCP 的值在首次输入、页面隐藏、bfcache 恢复这几个时刻怎么收尾。本文只讲 buffered 补采、takeRecords 收尾与终结判定，用真实源码编译后注入假 PerformanceObserver 逐场景跑一遍。observe 的能力探测与降级边界另有专篇，这里不展开。

## 纲要

本文只谈观察者的补采与 LCP 的终结：buffered 默认打开时晚到订阅能拿到什么、opts 如何覆盖默认、takeRecords 在终结瞬间取回哪些条目、firstHiddenTime 怎么过滤、bfcache 恢复为什么会二次上报。指标语义、bindReporter 的 delta 计算、能力探测的矩阵都不重复。

- 问题背景：订阅总是晚于条目产生
- 三份源码的协作关系：observe、onLCP、getVisibilityWatcher
- buffered 默认开启与 opts 覆盖顺序
- 微任务回放：回调为什么不在 observe 当帧执行
- takeRecords 收尾：终结瞬间的最后一取
- firstHiddenTime 过滤：四类可见性输入
- bfcache 恢复：二次上报的触发条件
- 容器取证：七个隔离场景的结果
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 问题背景：订阅总是晚于条目产生

监控 SDK 通常是异步加载的。页面 HTML 先到，首屏图片开始下载，脚本再延迟几百毫秒才执行到 `init()`。等 `observe` 真正注册时，LCP 候选条目已经进了性能时间线，甚至可能已经更新过两三次。

`PerformanceObserver` 默认只推送订阅之后产生的条目。如果按默认行为走，SDK 拿到的第一条 LCP 可能已经是页面加载后期的值，首屏的真实体验被漏掉。规范提供了 `buffered: true` 来补这个缺口：注册时把时间线里已经存在的该类型条目一并回放给回调。

这个开关有两个边界要记住。第一，只有 `PerformanceObserver.supportedEntryTypes` 里包含该 type 时才会真正注册，不支持的类型在老浏览器里会被静默忽略，`buffered` 也就无从生效（`observe` 的能力探测与降级边界另有专篇，这里只点到为止）。第二，`buffered` 只补当前这次 navigation 的时间线，跨页谈不上，从 bfcache 恢复后的历史条目也不在其内，那条路径要靠 `pageshow` 重新初始化。

但补采只解决了「条目在订阅前产生」这一种迟到。另一种迟到发生在终结瞬间：条目已经产生，回调还没来得及被调度，页面就隐藏了或者用户按了键。这时需要在收尾时主动问观察器要一次未派发的条目，也就是 `takeRecords`。三份源码正是围绕这两种迟到加上终结判定组织起来的。

## 三份源码的协作关系

`browser-utils` 的 metrics 目录里，这三段各管一层：

| 文件 | 行数 | 职责 |
|---|---|---|
| lib/observe.ts | 66 | 统一的观察器工厂，决定 buffered 与回调调度 |
| onLCP.ts | 118 | 指标生命周期，决定何时终结、何时上报 |
| lib/getVisibilityWatcher.ts | 87 | 维护首次隐藏时间，作为有效性基准 |

调用链是单向的：`onLCP` 调 `observe` 注册观察器，同时调 `getVisibilityWatcher` 拿可见性基准；条目到达时回到 `onLCP` 的 `handleEntries` 写值；终结时 `onLCP` 直接调观察器的 `takeRecords` 与 `disconnect`。`observe` 不认识 LCP，它只认条目类型字符串和回调。

这种分层的直接收益是六类指标共用同一个工厂，buffered 与微任务调度只写一遍。代价是终结逻辑散落在各指标文件里，LCP 有自己的一套，CLS 有自己的一套，不能假设通用。

## buffered 默认开启与 opts 覆盖顺序

observe 的核心是这一段：

```ts
const po = new PerformanceObserver(list => {
    Promise.resolve().then(() => {
        callback(list.getEntries() as PerformanceEntryMap[K])
    })
})
po.observe(
    Object.assign(
        {
            type,
            buffered: true,
        },
        opts || {}
    ) as PerformanceObserverInit
)
```

`buffered: true` 写在默认对象里，但 `Object.assign` 把 `opts` 放在后面。这个顺序决定了调用方可以传 `{ buffered: false }` 把默认覆盖掉。参数合并方向一旦写反，调用方的选项就永远无效。

容器实验用假观察器记录了 `observe(init)` 收到的 `init.buffered`。两个场景的结果：

| 场景 | 传入 opts | 记录的 buffered 值 |
|---|---|---|
| 不传 opts | 无 | 1（即 true） |
| 传 `{ buffered: false }` | 显式关闭 | 0（即 false） |

第一种情况下，注册前放进时间线的两条 LCP 条目被回放，订阅方的回调收到两次，值分别是 120 与 340。第二种情况下，同样两条条目一条都没有回放，回调未触发。这说明补采完全由 `buffered` 开关决定，和条目本身无关。

回放的条目在回调里按数组给出，`onLCP` 的 `handleEntries` 在非 `reportAllChanges` 模式下只取最后一条：

```ts
if (!opts!.reportAllChanges) {
    entries = entries.slice(-1)
}
```

两条回放进来，默认模式下只有 340 会写进 metric；打开 `reportAllChanges` 才会两条都写、两条都报。容器实验用后者拿到了 `[120, 340]` 两个值，正好印证这个分叉。

## 微任务回放：回调为什么不在 observe 当帧执行

观察器回调里套了一层 `Promise.resolve().then()`。这不是多余的包装，而是绕开一个特定浏览器的行为：该浏览器会在某些情况下同步调用回调，而不是放到独立任务里。同步回调会让调用方在 `observe` 还没返回时就进入指标处理逻辑，造成重入和状态错乱。

微任务把回调推迟到当前同步代码执行完之后、`observe` 返回之后。容器实验里，条目回放正是通过这一层进入回调的：假观察器在 `observe` 中排一个微任务调用 `cb`，真实源码的回调里又排一个微任务才调 `callback`。两层微任务意味着订阅方看到条目至少要到两个微任务之后。

这个细节影响测试的写法。如果注册完立刻断言回调次数，一定是零；需要至少排两次微任务再断言。容器实验里用 `setImmediate` 循环等待，才拿到了稳定的回调计数。写成同步断言会误判成补采失效。

对业务的影响较小，因为指标上报本来就允许延迟到空闲期。但如果你在排查「为什么上报比预期晚一点」，这一层就是答案的一部分。

## takeRecords 收尾：终结瞬间的最后一取

终结不是单点触发，而是三条路径汇到同一个函数。下图把入口、终结动作与上报闸串成一条链。

```mermaid
flowchart TD
    A[keydown 或 click] --> B[whenIdle 排到空闲期]
    C[页面隐藏] --> D[立即执行]
    B --> E{runOnce 首次进入?}
    D --> E
    E -- 是 --> F[takeRecords 取回未派发条目]
    F --> G[disconnect 停止观察]
    G --> H[reportedMetricIDs 打标]
    H --> I[report true 强制上报]
    E -- 否 --> J[直接返回 不重复]
```

LCP 的终结逻辑集中在一个用 `runOnce` 包过的函数里：

```ts
const stopListening = runOnce(() => {
    if (!reportedMetricIDs[metric.id]) {
        handleEntries(po!.takeRecords() as LCPMetric['entries'])
        po!.disconnect()
        reportedMetricIDs[metric.id] = true
        report(true)
    }
})
```

四行有严格顺序。先 `takeRecords` 把还没派发给回调的条目取回来交给 `handleEntries`，再 `disconnect` 停止观察，再给 metric 的 id 打标防止重复，最后 `report(true)` 强制上报。顺序颠倒会丢数据：先 `disconnect` 再 `takeRecords`，待派发条目可能已经被清掉。

容器实验构造了一个精确的竞态：注册观察器后，手动往它的待派发队列里塞一条 startTime 为 500 的 LCP 条目，但不触发回调；然后触发 `keydown`。日志显示先 `takeRecords` 取回 1 条，再 `disconnect`，最终上报值是 500。没有这一取，500 就会随观察器断开一起消失。

`runOnce` 保证终结只执行一次。终结有三个入口：

```ts
;['keydown', 'click'].forEach(type => {
    addEventListener(type, () => whenIdle(stopListening), true)
})
onHidden(stopListening)
```

键盘与点击走 `whenIdle`，把终结排到空闲期，避免延长输入处理时间、影响 INP；页面隐藏走 `onHidden`，立即终结。三条路都可能被触发，`runOnce` 让先到者生效。

`reportedMetricIDs[metric.id]` 是最后一道闸。同一个 metric 已经被报过就不再重复，即使 bfcache 恢复后又走了一遍初始化流程。容器实验里 bfcache 恢复会生成新的 metric 与新的 id，所以这道闸不会挡住恢复后的二次上报。

## firstHiddenTime 过滤：四类可见性输入

`handleEntries` 里有一行有效性判定：

```ts
if (entry.startTime < visibilityWatcher.firstHiddenTime) {
    metric.value = Math.max(entry.startTime - getActivationStart(), 0)
    metric.entries = [entry]
    report()
}
```

条目发生在首次隐藏之前才算有效。原因很直接：页面切到后台之后，浏览器会降低渲染频率，LCP 此时不再反映用户看到的首屏体验，把后台发生的大值算进来会污染指标。

`getVisibilityWatcher` 维护这个时间，四类输入对应四种结果：

| 输入 | firstHiddenTime | 效果 |
|---|---|---|
| 前台正常加载，未隐藏 | Infinity | 所有条目都小于它，全部有效 |
| 前台加载到某时刻隐藏 | 隐藏事件的 timeStamp | 之前的条目有效，之后的被过滤 |
| 加载时文档已隐藏 | 0 | 所有 startTime 都不小于 0，全部过滤 |
| 预渲染期间 visibilityState 为 hidden | Infinity（视为未隐藏），prerenderingchange 后若仍隐藏才置 0 | 避免把预渲染态误判成后台加载 |

容器实验覆盖了其中三类。第一类是基线，两条条目都进。第二类用手动 emit 控制到达时机：先把首次隐藏时间设为 300，再送入 startTime 为 120 与 900 的两条，结果只保留 120，900 被过滤。第三类把文档初始状态设为 hidden，两条条目全部被过滤，回调数为零。

第四类预渲染没有实测，因为容器里没有真实 document 状态机，本文只按源码记录行为，不冒充验证结果。取值也要看清：`-1` 只是模块加载时的哨兵值，`getVisibilityWatcher()` 首次调用就执行 `firstHiddenTime = initHiddenTime()`；`initHiddenTime()` 只在 `visibilityState === 'hidden' && !document.prerendering` 时返回 0，其余一律返回 Infinity。预渲染期间 `prerendering` 为真，所以初始值是 Infinity，视为还没隐藏；`prerenderingchange` 之后如果文档仍为 hidden，才把它置 0，表示标签页在后台被激活。

## bfcache 恢复：二次上报的触发条件

`onLCP` 末尾挂了 `onBFCacheRestore`：

```ts
onBFCacheRestore(event => {
    metric = initMetric('LCP')
    report = bindReporter(onReport, metric, LCPThresholds, opts!.reportAllChanges)
    doubleRAF(() => {
        metric.value = performance.now() - event.timeStamp
        reportedMetricIDs[metric.id] = true
        report(true)
    })
})
```

恢复时重建 metric 与 report，用两次 `requestAnimationFrame` 把上报推到页面真正恢复绘制之后，值取当前时间与 pageshow 时间戳之差。这里有个前提：整个分支只在 `po` 成功注册时才挂上。观察器都没建起来，恢复时也就没有可复用的上报通道。

`onBFCacheRestore` 自己还有一道判定：只有 `event.persisted` 为真才触发。容器实验跑了两组对照：

| pageshow 的 persisted | 上报值序列 | 说明 |
|---|---|---|
| true | [340, 900] | 恢复分支触发，新增一条 900 |
| false | [340] | 不触发，原值保持 |

900 来自 `performance.now()` 为 1000、`event.timeStamp` 为 100 的差值。这个数字是桩里设定的，不是浏览器真实耗时，正文按合成输入标注。

## 容器取证：七个隔离场景

统一口径：`docker.1ms.run/library/node:20-alpine`，命令前加 `MSYS_NO_PATHCONV=1`，必须用 `--entrypoint sh`，先把沙箱 `cp -r` 到 `/tmp` 再跑，性能数字取容器本地盘。44 个 ts 源文件脱敏复制到本地盘后，用 esbuild 0.24.0 打成 CJS，注入假的 `PerformanceObserver`、`document`、`performance`、`addEventListener` 桩。

每个场景都重新加载 bundle，隔离 `firstHiddenTime` 与 `reportedMetricIDs` 两个模块级单例。不隔离时，前一个场景写下的状态会污染后一个，得到看似随机的结果。

| 场景 | 关键结果 |
|---|---|
| 晚注册 buffered 补采 | buffered=1，回放两条，reportAllChanges 下报出 120 与 340 |
| opts.buffered=false 覆盖 | 记录值 0，回放未触发 |
| 输入终结 takeRecords | 日志顺序为 takeRecords(1) 再 disconnect，上报值 500 |
| firstHiddenTime=300 过滤 | 送入 120 与 900，只保留 120 |
| 后台加载 firstHiddenTime=0 | 两条全部过滤，回调零次 |
| bfcache persisted=true | 值序列从 [340] 变为 [340, 900] |
| pageshow persisted=false | 值序列保持 [340] |

需要说明口径限制：容器里没有真实浏览器时间线，条目是手工构造的；没有布局与绘制，`doubleRAF` 用直接调度替代；`performance.getEntriesByType` 返回的是桩数据。这些实验验证的是源码的控制流与状态迁移，不产出浏览器里的 LCP 毫秒数。

## API 速览

| 符号 | 出处 | 作用 | 本文结论 |
|---|---|---|---|
| `observe(type, cb, opts)` | lib/observe.ts | 统一观察器工厂 | 默认 buffered 为 true，opts 后置覆盖 |
| `PerformanceObserver.takeRecords()` | Web API | 取回未派发条目 | 终结时先取再断，取回 1 条并上报 500 |
| `PerformanceObserver.disconnect()` | Web API | 停止观察 | 在 takeRecords 之后调用 |
| `Object.assign` | JS 内置 | 合并默认与 opts | 合并顺序决定覆盖方向 |
| `getVisibilityWatcher()` | lib/getVisibilityWatcher.ts | 维护首次隐藏时间 | 四类输入四种取值 |
| `runOnce` | lib/runOnce.ts | 保证终结只执行一次 | 三个入口只生效第一个 |
| `whenIdle` | lib/whenIdle.ts | 空闲期执行 | 输入终结走它，隐藏直接执行 |
| `onBFCacheRestore` | lib/bfcache.ts | 页面恢复回调 | persisted 为真才触发 |
| `doubleRAF` | lib/doubleRAF.ts | 两帧后执行 | 恢复上报推迟到恢复绘制后 |

## Demo 简单示例

下面这段复刻了观察器工厂的合并与回放逻辑，用最小桩展示两条迟到路径。源码本体已脱敏，桩是补全实现。

```js
class FakePO {
  constructor(cb) { this.cb = cb }
  observe(init) {
    const buffered = init.buffered ? entries.slice() : []
    if (buffered.length) {
      Promise.resolve().then(() => this.cb({ getEntries: () => buffered }))
    }
  }
  takeRecords() { const out = pending.slice(); pending.length = 0; return out }
  disconnect() { this.closed = true }
}

function observe(type, callback, opts) {
  const po = new FakePO(list => {
    Promise.resolve().then(() => callback(list.getEntries()))
  })
  po.observe(Object.assign({ type, buffered: true }, opts || {}))
  return po
}
```

把 `entries` 预置成两条 LCP 条目，不传 opts 时回调收到两条，传 `{ buffered: false }` 时一条都没有。把 `pending` 塞一条 500，再触发终结，日志会先出现 takeRecords 再出现 disconnect，与容器实验一致。

一个容易忽略的点：`Object.assign` 的目标是新对象，默认对象不会被永久改写。如果直接写成 `opts.buffered = true` 再交给 `observe`，调用方传进来的对象会被就地修改，第二次调用同一个 opts 就再也关不掉 buffered。

## 项目难点与解决方案

**难点一：回调调度层数影响测试与时序判断。** 观察器回调里套了一层微任务，回放又经一层，订阅方看到条目至少在两个微任务之后。同步断言会误判成失效。解决办法是在测试里显式等待微任务队列清空，并把等待次数写成常量，不要靠猜。

**难点二：模块级单例让场景互相污染。** `firstHiddenTime` 与 `reportedMetricIDs` 都是模块顶层状态，同一进程里连续跑多个场景时后一个会继承前一个的值。容器实验采用每个场景重新加载 bundle 的方式隔离。生产代码里这类单例是合理的，跨场景测试时必须显式重置或隔离。

**难点三：终结顺序错一步就丢数据。** takeRecords 必须在 disconnect 之前，强制上报必须在取回条目之后。把 `report(true)` 提前，上报的还是旧值；把 disconnect 提前，待派发条目可能已经清空。把这四行当一个不可分割的事务看待，不要为了代码整齐调整顺序。

**难点四：可见性判定有四种输入，不是两种。** 除了前台与后台，还有预渲染期间的隐藏态和后台激活两种边界。只按 `visibilityState === 'hidden'` 判定会把预渲染误判成后台加载，导致所有 LCP 被过滤。源码用 `prerendering` 标志和 `prerenderingchange` 事件把这两种拆开。

**难点五：bfcache 恢复容易出现假阳性。** pageshow 事件在普通导航里也会触发，只有 `persisted` 为真才是 bfcache。漏掉这道判定会在每次页面显示时多报一条无意义的 LCP。容器实验的对照组专门验证了这一点。

## 面试考点精讲

### 题目1：SDK 异步加载，订阅之前 LCP 条目已经产生。怎么把这段历史数据捞回来？为什么回调里还要套一层微任务？

【标准答案】

① 用 `buffered: true` 注册观察器。规范允许在订阅时回放时间线里已经存在的同类型条目，SDK 把这层做成默认行为，写在默认对象里，让六类指标都不用自己关心。

② 默认对象要用 `Object.assign` 与 `opts` 合并，且 `opts` 放在后面。这样调用方传 `{ buffered: false }` 能把默认值覆盖掉。容器实验记录了两种入参下 `init.buffered` 的值，分别是 1 和 0，证明覆盖方向正确。

③ 回放条目在回调里以数组给出。`onLCP` 默认只取最后一条，因为 LCP 的语义是最大的那次绘制，前面较小的候选没有保留价值；打开 `reportAllChanges` 时逐条处理，容器实验因此拿到了 120 与 340 两个值。

④ 回调里套 `Promise.resolve().then()` 是为了绕开某浏览器同步调用回调的行为。同步回调会让处理逻辑在 `observe` 返回前就执行，可能引发重入。微任务把它推迟到当前同步代码之后，稳定了执行顺序。

⑤ 两层微任务带来一个测试上的要求：注册后立刻断言回调次数一定是零，必须等微任务队列清空。容器实验用 `setImmediate` 循环等待才拿到稳定计数，这不是补采失效，而是调度设计的必然结果。

【场景延伸】

- 如果 SDK 以同步脚本方式内联在 head 里，条目还没产生，`buffered` 打开也没有历史可回放，回调只会在新条目到达时触发。
- 如果同一页面有多个 observers 订阅同一类型，各自都会拿到 buffered 回放，回调里的去重要靠 metric id 而不是条目本身。
- 如果调用方传了 `opts` 对象又在其他地方复用它，要注意 `Object.assign` 不会改写 `opts`，否则第二次传同一个对象时默认行为就被永久关掉了。

【追问】

- buffered 为 true 时回放的条目是引用还是副本？答：观察者回调拿到的是条目列表，容器实验里按数组交给回调， SDK 只读取 startTime 与 url 等字段，不修改条目本身。
- 为什么默认只取最后一条 LCP？答：LCP 记录的是最大绘制，后面的条目取代前面的，只报最终值；`reportAllChanges` 是给需要过程数据的场景用的。
- 微任务延迟会影响指标准确性吗？答：不改变条目本身的时间戳，只改变 SDK 处理它的时刻，因此对 LCP 数值没有影响，但会影响上报时机和测试断言。

【易错】

一个易错点是把 `opts` 放在 `Object.assign` 的目标位置，导致调用方的选项被默认值覆盖，关闭 buffered 永远不生效。另一个易错点是在注册后同步断言回调次数，看到零就以为补采没工作，实际只是微任务还没跑。

### 题目2：LCP 终结时为什么要先 takeRecords 再 disconnect？终结有哪几个入口？

【标准答案】

① `takeRecords` 取回的是已经产生但还没派发给回调的条目。观察器回调由运行时调度，条目产生与回调执行之间有一段窗口，页面隐藏或首次输入恰好落在这个窗口里时，条目还在待派发队列里。

② 顺序必须是先取、再断、再打标、再强报。先 `disconnect` 会让待派发条目随观察器一起被清掉，500 这条数据就消失了。容器实验把一条 500 塞进待派发队列再触发 keydown，日志显示 takeRecords 取回 1 条，disconnect 紧随其后，最终上报 500。

③ 终结有三个入口：keydown、click、页面隐藏。前两个走 `whenIdle`，把终结排到空闲期，目的是不延长输入处理、避免影响 INP；页面隐藏走 `onHidden`，立刻执行，因为此时没有空闲期可等。

④ `runOnce` 包住终结函数，保证三个入口只生效第一个。没有它，用户先按键再切后台会执行两次取回与上报，虽然 `reportedMetricIDs` 还能挡住重复，但逻辑上已经产生冗余操作。

⑤ `reportedMetricIDs[metric.id]` 是最后一道闸，防止同一个 metric 被重复上报。bfcache 恢复时会生成新 metric 与新 id，因此这道闸不会误挡恢复后的二次上报。

【场景延伸】

- 如果终结发生在页面隐藏，而此时 `takeRecords` 取回的条目 startTime 大于首次隐藏时间，仍会被 `handleEntries` 过滤掉，取回不等于一定上报。
- 如果观察器因为能力探测失败根本没创建，`stopListening` 也不会挂上，takeRecords 这条路径整体不存在。
- 如果业务要求输入后仍继续观察 LCP，可以去掉输入终结只保留隐藏终结，但要在文档里说明这会让 LCP 值包含输入后的新绘制。

【追问】

- `takeRecords` 会清空待派发队列吗？答：会，它返回当前所有未派发条目并清空队列，容器实验里取回后队列长度为零，因此它只能调用一次。
- 为什么键盘和点击要包一层 whenIdle？答：直接在事件处理里做终结会增加输入处理时间，影响 INP；空闲期执行把这块成本挪开。
- 只保留 reportedMetricIDs 去掉 runOnce 行不行？答：能挡住重复上报，但取回与断开会执行多次，产生无谓操作，且后续调用可能在观察器已断开后访问它，不够稳妥。

【易错】

把 disconnect 写在 takeRecords 前面是最典型的顺序错误，代码看着几乎一样，实际会丢掉窗口期里的最后一条数据。另一个易错点是把三个终结入口都写成立即执行，忽略输入路径对 INP 的影响。

### 题目3：firstHiddenTime 在 LCP 有效性判定里起什么作用？bfcache 恢复为什么会出现第二次上报？

【标准答案】

① `firstHiddenTime` 是页面第一次切到后台的时间戳。`handleEntries` 只接受 `entry.startTime < firstHiddenTime` 的条目，因为页面进入后台后渲染频率下降，此后的 LCP 不再代表用户看到的首屏体验，把后台的大值算进来会污染指标。

② 取值有四类。前台正常加载未隐藏时是 Infinity，所有条目有效；前台加载到某时刻隐藏时取隐藏事件的 timeStamp，之前的条目有效；加载时文档已隐藏时取 0，所有条目被过滤；预渲染期间 `visibilityState` 虽为 hidden，但 `prerendering` 标志为真，初始按 Infinity 处理，靠 `prerenderingchange` 事件在预渲染结束后再判定，避免误判成后台加载。

③ 容器实验覆盖前三类。把首次隐藏时间设为 300，再送入 startTime 为 120 与 900 的两条，只保留 120；把文档初始设为 hidden，两条全部过滤。第四类没有真实 document 状态机，只按源码注释记录，不冒充验证。

④ bfcache 恢复时浏览器把整个页面从内存里还原，JS 状态还在但导航时间线已经不适用，所以源码重建 metric 与 report，用两次 `requestAnimationFrame` 把上报推到页面恢复绘制之后，值取当前时间与 pageshow 时间戳之差。

⑤ 恢复分支有前置条件：只有观察器成功注册才会挂 `onBFCacheRestore`；只有 `event.persisted` 为真才触发。容器对照里 persisted 为 true 时值序列从 [340] 变成 [340, 900]，为 false 时保持 [340]。900 是合成输入，不是浏览器实测耗时。

【场景延伸】

- 如果页面在首屏绘制完成前就切后台再回来，首次隐藏时间会很小，回到前台后产生的 LCP 条目会被判定无效，这是规则本身的取舍。
- 如果恢复后不做二次上报，看板会把这次访问记成没有 LCP，因为原 metric 已经终结并且 id 已打标。
- 如果 `doubleRAF` 在页面恢复后没有绘制发生，回调可能延迟，但不会丢，因为观察器仍在。

【追问】

- 加载时文档已隐藏为什么取 0 而不是当前时间？答：无法查询过去的 visibilityState，最保守的假设是页面一直处于后台，取 0 会让所有条目都不满足条件，避免脏数据。
- bfcache 恢复的值为什么不用条目 startTime？答：旧条目的时间基准属于上一次导航，恢复后重新计时才有意义，因此用 now 减 pageshow 的 timeStamp。
- persisted 为 false 的 pageshow 为什么不上报？答：那是普通页面显示，不是从 bfcache 恢复，原 metric 仍然有效，多报一条会造成重复计数。

【易错】

一个易错点是把 hidden 状态一律当成后台加载，忽略预渲染期间也会显示 hidden，这会让预渲染页面的 LCP 全部被过滤。另一个易错点是给所有 pageshow 都挂恢复逻辑，漏掉 persisted 判定，普通导航也会多出一条上报。

## 参考文档

- PerformanceObserver 的 buffered 选项说明：https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver/observe
- takeRecords 的规范语义：https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver/takeRecords
- LCP 指标定义与阈值：https://web.dev/articles/lcp
- Largest Contentful Paint 条目类型：https://developer.mozilla.org/en-US/docs/Web/API/LargestContentfulPaint
- 页面可见性 API 与 visibilityState：https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilityState
- bfcache 与 pageshow 的 persisted 标志：https://developer.mozilla.org/en-US/docs/Web/API/PageTransitionEvent/persisted
- requestIdleCallback 的调度语义：https://developer.mozilla.org/en-US/docs/Web/API/Window/requestIdleCallback
- web-vitals 仓库的 onLCP 实现：https://github.com/GoogleChrome/web-vitals/blob/main/src/onLCP.ts
- esbuild 的 bundle 用法：https://esbuild.github.io/api/#bundle

## 总结

晚订阅能不能拿到历史数据，取决于 buffered 是否打开。源码把它设为默认，并允许 opts 后置覆盖，容器实验用 1 与 0 两个记录值证实了这一点。回放条目在两层微任务后到达回调，默认模式只取最后一条，`reportAllChanges` 才逐条处理。

终结瞬间靠 takeRecords 兜住最后一批未派发条目。顺序是先取、再断、再打标、再强报，颠倒任何一步都会丢数据或重复上报。三个入口里键盘与点击走空闲期，页面隐藏立即执行，runOnce 让先到者生效。

有效性判定围绕首次隐藏时间展开，四类可见性输入对应四种取值，预渲染态是其中最容易被误判的一类。bfcache 恢复另起一套 metric，靠 persisted 判定区分于普通页面显示，容器对照用 [340, 900] 与 [340] 两组序列把这条差异固定下来。全部实验只验证控制流与状态迁移，不产出浏览器里的真实毫秒数。
