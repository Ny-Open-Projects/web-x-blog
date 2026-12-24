# 深入前端: 监控平台-指标报告的状态机与report条件

> 指标上报看起来只有十几行：一个 `initMetric` 造对象，一个 `bindReporter` 造函数，指标变化时调一下。真正决定「什么时候真的发出去」的是三道布尔条件，以及两个不在同一个对象里的状态变量。这篇把状态迁移逐条跑出来，看默认模式下为什么五次调用一次都不发。

## 纲要

本文只讲 report 的触发条件与状态迁移：三道闸门各自挡掉什么、`prevValue` 与 `metric.value` 为什么必须分开看、强制上报与全量上报两条路径的差别、以及回调对象被复用带来的快照问题。指标字段的完整含义、id 的生成规则、`navigationType` 的取值顺序，不在本文范围内，这里只在需要时提一句。

- 三行代码背后的三道闸门
- 状态变量藏在两个地方
- 状态迁移表
- 默认模式：五次调用零次回调
- 首报的 delta 为什么等于 value
- 负 delta 也会上报
- 阈值边界：200 与 501
- reportAllChanges 打开之后
- 同一个对象被复用两次
- 各指标的调用点对照
- bfcache 之后重新绑定
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 三行代码背后的三道闸门

上报函数的全部逻辑可以压成三层判断：

```ts
return (forceReport?: boolean) => {
    if (metric.value >= 0) {
        if (forceReport || reportAllChanges) {
            delta = metric.value - (prevValue || 0)
            if (delta || prevValue === undefined) {
                prevValue = metric.value
                metric.delta = delta
                metric.rating = getRating(metric.value, thresholds)
                callback(metric)
            }
        }
    }
}
```

外层是值闸门：`metric.value >= 0`。指标还没有有效值时，无论怎么调都不发。

中层是意图闸门：`forceReport || reportAllChanges`。调用方要么显式要求强制上报，要么在绑定时打开了「每次变化都报」。两者都没有，这一层直接挡掉。

内层是变化闸门：`delta || prevValue === undefined`。值没变就不重复发；但如果是第一次上报，`prevValue` 还是 undefined，即使 delta 是 0 也要发一次。

这三层是串联的，任何一层为假都不会走到 `callback`。三道闸门的存在让 `report()` 这个调用在不同上下文里含义完全不同：在页面隐藏时是「把最终值发出去」，在指标变化时是「如果开了全量上报就发一次」，在初始化阶段是「什么都不做」。

## 状态变量藏在两个地方

判断状态机之前，先要看清状态存在哪。

`metric` 对象上有 `name`、`value`、`delta`、`rating`、`entries`、`id`、`navigationType` 七个字段。它们会被回调读取，也会被后续更新改写——严格说 `name` 是创建时定死的判别式，不会被改写，真正会被改写的只有另外六个。`prevValue` 不在对象上，它是 `bindReporter` 闭包里的一个局部变量，初值 undefined。

这个分离带来两个后果。

第一，`metric.value >= 0` 里的 0 是一个业务约定，不是「有值」的通用判断。`initMetric` 把默认值设成 -1，就是为了让「未定值」与「值为 0」区分开。LCP 为 0 是合法的，CLS 为 0 是最常见的，如果默认值也是 0，第一道闸门永远为真，状态机就少了一个状态。

第二，`prevValue` 与 `metric.value` 会在「值变了但没上报」时分开。`prevValue` 只在 `callback` 被调用的那一行才赋值，没有上报它就一直是上次上报的值；而 `metric.value` 随指标计算不断更新。`metric.delta` 也是上一次上报时写进去的快照，同样不跟。所以真正的分叉是「当前值」与「上次上报值」的分叉，不是 `prevValue` 与 `metric.delta` 的分叉——后者在没有上报的时间里始终同步。等下一个上报被放行，delta 会一次性补上这中间的差值。

状态机的状态应该定义在 `prevValue` 上，而不是 `metric.delta` 上：

| 状态 | 判据 | 含义 |
|---|---|---|
| 未定值 | `metric.value < 0` | 指标还没有有效值，任何上报都无效 |
| 待首报 | `metric.value >= 0` 且 `prevValue === undefined` | 有值但从未发出，首报允许 delta 为 0 |
| 已报 | `prevValue` 为数字 | 之后只在值变化时再发 |

三个状态加两个事件（普通上报、强制上报），再加一个配置（全量上报），就是这台状态机的全部。

## 状态迁移表

容器里把真实的 `initMetric` 与 `bindReporter` 编译出来，注入最小的 `document` 与 `performance` 桩，指标名取 INP，阈值取 200 与 500，按不同序列调 `report`，记录每次是否触发回调。

先看默认模式（`reportAllChanges` 为 false），连续五次普通调用，值依次设为 -1、0、100、100、80：

| 次数 | 调用 | value | 是否触发 | 触发后 delta |
|---|---|---|---|---|
| 1 | `report()` | -1 | 否 | 无 |
| 2 | `report()` | 0 | 否 | 无 |
| 3 | `report()` | 100 | 否 | 无 |
| 4 | `report()` | 100 | 否 | 无 |
| 5 | `report()` | 80 | 否 | 无 |

五次调用，零次回调。这不是实现错误，是三层闸门的必然结果：默认模式下中层永远为假，值怎么变都发不出去。

再看同一批取值改走强制上报：

| 次数 | 调用 | value | 是否触发 | delta | rating |
|---|---|---|---|---|---|
| 1 | `report(true)` | -1 | 否 | 无 | 无 |
| 2 | `report(true)` | 0 | 是 | 0 | good |
| 3 | `report(true)` | 0 | 否 | 无 | 无 |
| 4 | `report(true)` | 100 | 是 | 100 | good |
| 5 | `report(true)` | 100 | 否 | 无 | 无 |
| 6 | `report(true)` | 80 | 是 | -20 | good |
| 7 | `report(true)` | 200 | 是 | 120 | good |
| 8 | `report(true)` | 201 | 是 | 1 | needs-improvement |
| 9 | `report(true)` | 500 | 是 | 299 | needs-improvement |
| 10 | `report(true)` | 501 | 是 | 1 | poor |

这张表把三道闸门的边界暴露得很清楚：第一行卡在值闸门，第三与第五行卡在变化闸门，其余全部通过。

## 默认模式：五次调用零次回调

默认模式零回调这件事，值得单独解释，因为它直接影响接入方的预期。

`bindReporter` 的第四个参数 `reportAllChanges` 在调用点通常不传，默认就是 false。此时 `report()` 无参调用永远不触发，只有 `report(true)` 才会走到内层。而 `report(true)` 在这套指标实现里只出现在一个地方：页面隐藏时的收尾上报。

所以在默认配置下，指标的真实行为是：

第一，指标值随交互不断更新，`metric.value` 一直在变，但回调一次都不发生。

第二，用户在页面上停留期间，SDK 侧看不到任何数据。

第三，页面隐藏或卸载时，收尾逻辑调一次 `report(true)`，把当时的最终值发出去。

第四，如果用户一直不离开页面，数据一直不发。

这个设计与「指标是会话级终值」的语义一致：INP 取整个会话的最差值，中途上报没有意义。但它与很多接入方的直觉相反，接入方往往以为回调会随交互实时触发。

要改成实时，只能显式传 `reportAllChanges: true`。这时中层恒为真，剩下两道闸门决定是否发。代价是上报量随交互次数线性增长，一条长会话可能产生几十条同 id 的指标，服务端要按 id 与 delta 聚合。

## 首报的 delta 为什么等于 value

第二行 `report(true)` 在 value 为 0 时触发，delta 是 0，恰好等于 value。第四行 value 为 100，delta 是 100，也等于 value。

原因是 `delta = metric.value - (prevValue || 0)`，首报时 `prevValue` 是 undefined，`undefined || 0` 得 0，于是 delta 等于当前值。这不是巧合，是设计：首报的 delta 定义成「从 0 到当前值的变化量」。

这个设计让服务端可以用统一的方式累加：把所有上报的 delta 相加，得到的就是最终值。首报 delta 等于值，后续 delta 是增量，累加结果与终值一致。

内层判断里的 `prevValue === undefined` 是配套的。如果没有这个条件，首报 value 为 0 时 delta 也是 0，`delta || ...` 为假，首报会被变化闸门挡掉，服务端永远收不到「这个页面 CLS 为 0」这条重要信息。加了这个条件，首报无论 delta 是否为 0 都放行。

这两处配合，构成了「首报必发、后续只发增量」的语义。任何改动其中一处，都会破坏累加一致性：只改 delta 公式，首报会变成 0 减 0；只改判断条件，后续的零变化会被重复上报。

## 负 delta 也会上报

第六行把值从 100 改成 80，delta 是 -20，`delta || ...` 里 -20 是真值，于是上报，rating 按 80 重新算成 good。

这条容易被忽略，因为直觉上「指标变好」不该上报。但状态机只管「值变了没有」，不管变好还是变坏。INP 的候选交互是会话内最差的那次，正常情况下只会变大；一旦出现变小，说明候选集发生了变化，比如 bfcache 恢复后重置，或者候选被更长的交互替换掉了。

负 delta 对服务端聚合是个坑。如果服务端简单累加 delta，负值会把之前统计的水位拉低，得到的结果小于真实值。正确做法是按 id 分组后取最大，或者只接受最后一次的 value。

实测里 80 这次上报的 rating 是 good，而 100 那次也是 good，说明 rating 是每次重算的，不是累计的。这一点在跨阈值回退时会很明显：值从 260 降到 180，rating 会从 needs-improvement 变回 good，服务端如果只看 rating 会以为指标改善了，实际只是候选变了。

## 阈值边界：200 与 501

`getRating` 的实现是两次比较：

```ts
if (value > thresholds[1]) return 'poor'
if (value > thresholds[0]) return 'needs-improvement'
return 'good'
```

严格大于，不是大于等于。INP 的阈值是 200 与 500，于是边界行为是：

| value | rating |
|---|---|
| 200 | good |
| 201 | needs-improvement |
| 500 | needs-improvement |
| 501 | poor |

实测四行与此一致。这个细节在对接看板时很关键：如果看板用 `>= 200` 判定「需要改进」，会把 200 这一档算错，而 200 恰好是官方文档里 good 的上界。

四档边界里 500 这一档最容易出错。500 是 needs-improvement 的上界，501 才进 poor。很多实现写成三段区间 `value < 200`、`value < 500`、其余，看起来等价，实际在 200 与 500 两个点上都会偏一档。

阈值不是常量表，它随指标不同而不同。INP 是 200 与 500，LCP 是 2500 与 4000，CLS 是 0.1 与 0.25，TTFB 是 800 与 1800。`bindReporter` 把阈值作为参数传入，就是为了让同一套状态机服务所有指标。

## reportAllChanges 打开之后

把第四个参数设成 true，中层恒为真，行为变成「值有变化就发」。

实测序列：值设为 0 调一次，再设 0 调一次，再设 260 调一次。结果是两次回调，第一次 value 0 delta 0，第二次 value 260 delta 260。中间那次 0 被变化闸门挡掉了。

两次回调的 delta 相加是 260，等于终值。这说明全量模式仍然保持了累加一致性：首报发全量，中间零变化不发，后续发增量。

全量模式的真实成本要看交互频率。一次长会话有 200 次交互，每次交互更新 INP 候选，如果每次都触发上报，就是 200 条同 id 的记录。服务端要去重、要按 id 聚合，存储与查询成本都会上升。

所以这个开关的使用场景很窄：调试、灰度验证、以及确实需要实时曲线的场景。生产环境默认关闭是合理的。

还有一种中间方案：不开全量，但在关键节点主动 `report(true)`，比如路由切换、表单提交。这样既不打爆上报量，又能在用户离开前多拿几个采样点。代价是调用方要知道哪些节点是关键，属于业务知识，SDK 无法自动判断。

## 同一个对象被复用两次

`callback(metric)` 传的是同一个对象引用，不是拷贝。每次上报都会就地改写 `metric.value`、`metric.delta`、`metric.rating`。

实测里连续两次强制上报，值先 120 后 340，回调里把对象塞进数组，最后打印数组里两个元素的 value，都是 340。

这意味着任何「先收集、后上报」的实现都必须先拷贝。常见写法是把 metric 放进队列，等空闲时批量发送。如果队列里存的是引用，发送时读到的全是最后一次的值，前面的采样点全部丢失。

这个问题在默认模式下不容易暴露，因为上报次数少、间隔长。一旦打开全量上报，或者加了本地队列，就会变成系统性错误：服务端收到的所有指标值都相同。

正确的做法是在回调里立刻做一次浅拷贝，至少把 `value`、`delta`、`rating`、`id`、`name` 五个字段摘出来，`entries` 数组按需拷贝。深拷贝没有必要，因为上报只读这几个标量。

```ts
const queue: Array<Pick<Metric, 'name' | 'value' | 'delta' | 'rating' | 'id'>> = []
bindReporter(m => {
    queue.push({ name: m.name, value: m.value, delta: m.delta, rating: m.rating, id: m.id })
}, metric, thresholds)
```

这段代码看起来多了一步，实际是把「引用语义」转成「值语义」，是队列化上报的前提。

## 各指标的调用点对照

同一台状态机，五个指标的调用方式不同，导致上报时机不同。

| 指标 | 普通 report | 强制 report | 典型时机 |
|---|---|---|---|
| CLS | 会话值变化时 | 页面隐藏时 | 每次布局偏移后更新，隐藏时收尾 |
| INP | 候选交互变化时 | 页面隐藏时 | 交互后空闲时更新，隐藏时收尾 |
| LCP | 候选元素变化时 | 页面隐藏时 | 最大元素确定后更新，隐藏时收尾 |
| FCP | 首次绘制后 | 页面隐藏时 | 只报一次，隐藏时补发 |
| TTFB | 导航完成后 | 页面隐藏时 | 只报一次，隐藏时补发 |

五个指标的共同点是「隐藏时必发一次强制上报」，区别在于中间是否更新。FCP 与 TTFB 只算一次，中间不更新；CLS、INP、LCP 会随会话变化更新候选值。

这解释了一个现象：只打开一个页面不操作，FCP 与 TTFB 也要等到页面隐藏才有数据。如果接入方希望首屏指标尽快可见，必须在导航完成后主动触发一次强制上报，而不是等收尾。

还有一个例外是 bfcache 恢复。页面从缓存恢复时，指标对象与上报函数都会被重新创建，`prevValue` 回到 undefined，状态机回到「待首报」。这样恢复后的第一次上报会带全量 delta，而不是接着上次的增量。

```mermaid
stateDiagram-v2
    [*] --> 未定值: initMetric value=-1
    未定值 --> 未定值: report 任意参数（值闸门拦截）
    未定值 --> 待首报: 指标写入非负值
    待首报 --> 已报: report(true) 或全量模式<br/>delta=value
    已报 --> 已报: 值变化 且 允许上报<br/>delta=新值-旧值
    已报 --> 已报: 值不变（变化闸门拦截）
    已报 --> 待首报: bfcache 恢复 重建 metric
    待首报 --> 待首报: 普通 report（意图闸门拦截）
```

图里有两个自环值得注意：未定值状态下的任何调用都是空转；已报状态下值不变也是空转。真正产生上报的边只有三条：首报、增量、以及 bfcache 之后的重建首报。

## bfcache 之后重新绑定

页面进入 bfcache 再恢复时，`pageshow` 事件的 `persisted` 为 true。指标模块的处理是重置候选集、重新 `initMetric`、重新 `bindReporter`。

重置之后，闭包里的 `prevValue` 是一个全新的 undefined，`metric.value` 回到 -1。状态机回到初始态，下一次上报会走首报分支，delta 等于当时的 value。

这个行为对服务端聚合有直接影响。同一个页面在 bfcache 恢复前后会产生两个不同的 id，两条记录各自带全量 delta。如果服务端按会话累加而不按 id 分组，会得到双倍的值。

正确做法是按 id 去重：同一个 id 的多条记录按 delta 累加，不同 id 视为不同的指标实例，分别统计。id 的生成规则不在本文范围，这里只需要知道它是按实例生成的，不是按页面生成的。

还有一处细节：`bindReporter` 重新绑定时，旧的上报函数仍然持有旧的 metric 引用。如果有异步任务在恢复之后调用了旧函数，会上报一个已经废弃的对象。这类问题在测试里很难复现，只能靠「重建时把旧引用置空」的约定来防。

## API 速览

| 名称 | 位置 | 签名 | 作用 | 关键细节 |
|---|---|---|---|---|
| `initMetric` | `lib/initMetric.ts` | `(name, value?) => Metric` | 造指标对象 | 默认 value 为 -1 |
| `bindReporter` | `lib/bindReporter.ts` | `(cb, metric, thresholds, reportAllChanges?) => (force?) => void` | 造上报函数 | 闭包持有 prevValue |
| `getRating` | 同文件内部 | `(value, thresholds) => Rating` | 算评级 | 严格大于，200 为 good |
| `onHidden` | `lib/onHidden.ts` | `(cb) => void` | 监听隐藏 | 只在 hidden 时触发 |
| `whenIdle` | `lib/whenIdle.ts` | `(cb) => number` | 空闲执行 | 隐藏时立即执行 |
| `Metric.value` | `types/base.ts` | `number` | 当前值 | -1 表示未定值 |
| `Metric.delta` | 同上 | `number` | 增量 | 首报等于 value |
| `Metric.rating` | 同上 | 三档枚举 | 评级 | 每次上报重算 |
| `reportAllChanges` | `types/base.ts` | `boolean` | 全量上报开关 | 默认关闭 |

## Demo 简单示例

下面这段脚本是自包含的：`initMetric` 与 `bindReporter` 用最小实现内联在脚本里，逻辑与前文的源码一致，不需要任何导入路径，存成 `demo.ts` 用 `tsx demo.ts` 或 `npx tsx demo.ts` 就能直接跑。三组序列分别对应强制上报、默认模式、全量模式。

```ts
const initMetric = (name: string, value?: number) => {
    const metric = {
        name,
        value: typeof value === 'undefined' ? -1 : value,
        delta: 0,
        rating: 'good',
        id: `v4-${Date.now()}`,
        entries: [] as PerformanceEntry[],
        navigationType: 'navigate',
    }
    return metric
}

const thresholds: [number, number] = [200, 500]

const getRating = (value: number, t: [number, number]) =>
    value > t[1] ? 'poor' : value > t[0] ? 'needs-improvement' : 'good'

const bindReporter = (
    cb: (m: { value: number; delta: number; rating: string }) => void,
    metric: ReturnType<typeof initMetric>,
    t: [number, number],
    reportAllChanges = false
) => {
    let prevValue: number | undefined
    return (forceReport?: boolean) => {
        if (metric.value >= 0) {
            if (forceReport || reportAllChanges) {
                const delta = metric.value - (prevValue || 0)
                if (delta || prevValue === undefined) {
                    prevValue = metric.value
                    metric.delta = delta
                    metric.rating = getRating(metric.value, t)
                    cb(metric)
                }
            }
        }
    }
}

const run = (label: string, force: boolean, all: boolean, values: number[]) => {
    const metric = initMetric('INP')
    const log: Array<{ value: number; delta: number; rating: string }> = []
    const report = bindReporter(
        m => log.push({ value: m.value, delta: m.delta, rating: m.rating }),
        metric,
        thresholds,
        all
    )
    const rows = values.map(value => {
        metric.value = value
        const before = log.length
        report(force)
        return { value, force, all, fired: log.length > before }
    })
    console.log(`${label}：触发 ${rows.filter(r => r.fired).length} / ${rows.length}`)
    console.table(rows)
    console.log(`${label} 回调：`, log)
    return log
}

// 强制上报一组，对应前文「状态迁移表」的十行
run('强制上报', true, false, [-1, 0, 0, 100, 100, 80, 200, 201, 500, 501])
// 默认模式一组，五次普通调用，零次回调
run('默认模式', false, false, [-1, 0, 100, 100, 80])
// 全量模式一组，值 0、0、260，只触发两次
const allLog = run('全量模式', false, true, [0, 0, 260])
console.log('全量模式 delta 累加：', allLog.reduce((s, r) => s + r.delta, 0))
```

三组输出可以直接对照前文：第一组十行里有七行 `fired` 为 `true`，第二组零行触发，第三组只有第 1 与第 3 行触发，`delta` 累加正好等于 260。这也是「增量可累加」的直接验证——三种模式各自打印自己的触发数，不需要再手工改参数重跑。


## 项目难点与解决方案

第一个难点是让指标函数脱离浏览器跑起来。`initMetric` 会读 `document.prerendering`、`document.wasDiscarded`、`performance.getEntriesByType('navigation')`，`bindReporter` 本身不依赖 DOM。做法是在导入前给 `globalThis` 注入最小桩：`document` 上四个布尔与状态字段，`performance.getEntriesByType` 返回一条带 `responseStart`、`type`、`activationStart` 的导航条目。桩不需要完整，只覆盖被读到的字段。

第二个难点是区分「没触发」与「触发了但值相同」。只看回调次数无法区分是意图闸门挡掉还是变化闸门挡掉。做法是每一步记录 `fired` 与当时的 `delta`：意图闸门挡掉时 delta 不变，变化闸门挡掉时 delta 为 0。两者结合才能定位是哪一层。

第三个难点是状态变量不可见。`prevValue` 在闭包里，外部读不到。做法是构造对照序列反推：先强制上报一次把 prevValue 置为某个值，再改值调普通上报，看是否触发。触发说明 prevValue 存在且 delta 非零，不触发说明被意图闸门挡住。整个过程不依赖内部变量。

第四个难点是证明对象复用。直觉上每次回调应该拿到新的对象，实际是同一个引用。做法是把回调参数收集到数组，最后统一打印；如果两个元素的 value 相同且都等于最后一次设置的值，就证明是引用复用。更严格的判断是 `refs[0] === refs[1]`，实测为 true。

第五个难点是边界值的判定。200 与 500 两个点，用 `>` 还是 `>=` 会导致评级差一档。做法是把四个边界值 200、201、500、501 各跑一次，与官方阈值表逐行对照。只测中间值看不出问题，必须测边界。

## 面试考点精讲

### 题目1：默认配置下指标回调为什么一直不触发

【标准答案】

因为上报函数有三道串联闸门，默认配置让中间那道永远为假。

① 值闸门。`metric.value >= 0` 才继续。指标未定值时 value 是 -1，这一层直接挡掉，与调用方式无关。

② 意图闸门。`forceReport || reportAllChanges`。默认 `reportAllChanges` 是 false，普通 `report()` 的 `forceReport` 是 undefined，两者都为假，这一层挡掉。

③ 变化闸门。`delta || prevValue === undefined`。前两层通过后才看这一层，用于避免重复上报相同值。

④ 触发路径。默认配置下唯一能通过意图闸门的是 `report(true)`，而代码里只有页面隐藏时的收尾逻辑会传 true。所以回调只在页面隐藏时发生一次，页面停留期间零上报。

这不是 bug，是「指标取会话终值」的设计：INP、CLS、LCP 都是会话级指标，中途上报没有意义，反而增加服务端去重成本。要实时上报必须显式打开全量模式，并承担上报量线性增长。

【场景延伸】

- 如果业务需要首屏指标尽快可见，可以在导航完成后主动调一次强制上报，不必等页面隐藏。
- 如果做实时曲线，打开全量模式后必须按 id 与 delta 聚合，不能简单累加 value。
- 如果做 A/B 实验，建议在实验分支显式传参，避免默认值随版本变化导致口径漂移。

【追问】

- 问：`report()` 与 `report(true)` 的差别只有一层判断吗？答：差别在意图闸门，但影响很大。没有 true 时，即使值从 0 变到 100 也不会触发；有 true 时，同样的变化会立即触发。
- 问：为什么不在指标变化时自动传 true？答：因为那等价于默认全量上报，上报量会随交互次数增长，服务端要承担去重与聚合成本。
- 问：页面一直不隐藏就永远没有数据吗？答：默认配置下是的。单页应用尤其明显，用户可能停留很久不触发隐藏。

【易错】

- 以为回调会随指标变化实时触发，接入后看不到数据就怀疑采集成效。
- 把默认模式当成 bug 去改源码，改完导致上报量暴涨。
- 只看回调次数判断是否工作，不看触发时机，误判成「偶尔能收到」。

### 题目2：首报的 delta 为什么等于 value，这个设计有什么约束

【标准答案】

因为首报时 `prevValue` 是 undefined，delta 公式退化成 `value - 0`。

① 公式层。`delta = metric.value - (prevValue || 0)`。首报 prevValue 为 undefined，`undefined || 0` 得 0，delta 等于 value。后续 prevValue 是数字，delta 是真正的增量。

② 判断层。内层条件是 `delta || prevValue === undefined`。首报即使 delta 为 0 也要放行，否则「CLS 为 0」这种最常见的好结果会被吞掉。

③ 聚合层。服务端把所有 delta 相加得到终值。首报贡献全量，后续贡献增量，累加结果与最后一次的 value 相等。这个等式是整套设计的目的。

④ 约束层。任何一条上报丢失都会破坏累加一致性。首报丢了，后续增量加起来只是部分值；中间某条丢了，累加结果偏小。所以传输层必须能保证送达或者能重传，否则这套 delta 语义在服务端就是错的。

这条约束把指标层与传输层绑在了一起：delta 可累加的前提是不丢数据，而传输层默认会丢。要么服务端以最后一次的 value 为准，要么客户端保证送达，两者必须选一个。

【场景延伸】

- 如果服务端按 id 取最大值而不是累加 delta，首报语义就不重要了，丢一条也不会让结果偏小。
- 如果做离线补发，补发的记录必须带原始 id 与 delta，不能补发当前 value，否则累加会重复。
- 如果做多端合并，不同端的 id 不同，累加要在端内完成，跨端只能取分位或最大。

【追问】

- 问：首报 delta 为 0 时为什么还要发？答：因为「值为 0」本身是有效信息，尤其对 CLS。`prevValue === undefined` 这个条件就是为了放行这一条。
- 问：如果首报丢了，服务端能发现吗？答：只有按 id 分组后看是否有首报标记才能发现。单纯累加无法区分「首报丢了」与「值本来就小」。
- 问：能不能把 delta 改成永远等于 value？答：可以，但那样服务端必须按 id 去重取最后一次，不能累加。两种语义只能选一种，混用会得到错误结果。

【易错】

- 认为首报 delta 等于 value 是巧合，改动公式后服务端聚合全错。
- 丢掉 delta 为 0 的首报，导致 CLS 为 0 的页面在报表里缺失。
- 客户端累加、服务端也累加，同一份数据被算两遍。

### 题目3：回调里拿到的指标对象能直接放进队列吗

【标准答案】

不能，必须先在回调里做一次值拷贝。

① 引用语义。`callback(metric)` 传的是同一个对象，每次上报会就地改写 `value`、`delta`、`rating`。队列里存引用，等于存了一个会被后续覆盖的变量。

② 实测证据。连续两次强制上报，值先 120 后 340，把对象放进数组后打印，两个元素的 value 都是 340，且 `refs[0] === refs[1]` 为 true。

③ 影响面。默认模式下上报少，问题不明显；打开全量上报或加本地队列后，服务端收到的所有记录值都相同，等于丢掉了全部中间采样。

④ 正确做法。回调里摘出需要的标量字段组成新对象，`entries` 数组按需浅拷贝。上报只需要 name、value、delta、rating、id 五个字段，拷贝成本可以忽略。

只要涉及异步发送、批量攒批、离线队列中的任意一种，就必须做这层拷贝。同步直发可以不做，因为发送发生在回调栈内，对象还没被改写。

【场景延伸】

- 批量上报时还要注意 `entries` 数组的引用，指标更新时数组会被替换或 push，队列里的副本要单独拷贝。
- 如果要做采样，在拷贝之后再决定丢不丢，不要在回调里做耗时判断，会拖慢指标计算。
- 如果队列要持久化，拷贝后立刻序列化，不要存对象等空闲时再序列化。

【追问】

- 问：浅拷贝够吗？答：对上报够用，因为只读五个标量。如果下游要用 entries 做归因，需要单独拷贝数组，否则数组内容会被后续更新改写。
- 问：为什么默认模式下不容易发现？答：因为默认模式只在隐藏时上报一次，队列里通常只有一条，引用复用没有机会暴露。
- 问：有没有办法让回调拿到不可变对象？答：可以在回调前 `Object.freeze`，但会影响内部更新，代价大。工程上更常见的是约定「回调内立刻拷贝」。

【易错】

- 直接把 metric 推进队列，发送时读到的是最后一次的值。
- 只拷贝 value 不拷贝 delta，服务端累加时增量对不上。
- 在回调里做异步操作（比如 await 上传），await 之后读到的对象已经被改写。

## 参考文档

- web.dev 对 INP 阈值与评级的说明：https://web.dev/articles/inp
- web.dev 对 CLS 阈值与会话窗口的说明：https://web.dev/articles/cls
- web-vitals 库的 bindReporter 实现与注释：https://github.com/GoogleChrome/web-vitals/blob/main/src/lib/bindReporter.ts
- web-vitals 库的 initMetric 实现：https://github.com/GoogleChrome/web-vitals/blob/main/src/lib/initMetric.ts
- MDN 对 Page Visibility API 的说明：https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API
- web.dev 对 bfcache 与 pageshow 事件的说明：https://web.dev/articles/bfcache
- Chrome 对 Event Timing 与 durationThreshold 的说明：https://developer.chrome.com/docs/web-platform/event-timing

## 总结

一台只有三个状态的状态机，被三道布尔条件驱动：值必须非负、调用方必须明确要求上报、值必须变化或者是首报。三个条件串起来，默认配置下的行为是「页面隐藏时发一次」，与很多人的直觉相反。

两个状态变量分居两处，一个在对象上，一个在闭包里。首报 delta 等于 value、负 delta 也会上报、阈值用严格大于、回调对象是引用复用，这四个细节各自都能让服务端聚合算错。

把这台状态机看清楚，指标层的很多现象就不用猜了：为什么接入后没数据、为什么同一页面有两条记录、为什么队列里的值全都一样。

本文只讨论上报状态机，INP 的归因链路不在范围内。
