# 深入前端: 监控平台-INP归因的LoAF乱序拼接

> INP 的归因要同时用到两类性能条目：event timing 给出交互的输入延迟与处理耗时，long-animation-frame 给出这一帧里主线程到底在忙什么。两者的产生时机、缓冲队列、派发顺序都不同，到达顺序经常与时间顺序相反。这篇讲清楚三块缓冲怎么把乱序的帧拼回一条时间线，以及拼不回来时会丢什么。

## 纲要

本文只讲归因链路的拼接：LoAF 与 event timing 的乱序来源、三块缓冲各自保存什么、同帧判定与钳位规则、交集扫描的边界、迟到条目为什么补不回来。INP 候选集的维护、P98 估算与交互计数 polyfill 不在这里重述，这篇只在交界处引用一行。

- 乱序从哪来
- 三个缓冲与一张映射
- 50 帧这个数字的依据
- 8ms 同帧判定
- 一次归因的四段拆分
- nextPaintTime 的钳位
- 交集扫描与提前退出
- 迟到条目为什么补不回来
- 清理时机与保留规则
- 目标元素丢失的兜底
- 实测：五个场景
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 乱序从哪来

归因需要两类数据，它们来自两个不同的观察者。

event timing 的条目由 `PerformanceObserver` 观察 `event` 类型得到，字段包括 `startTime`、`processingStart`、`processingEnd`、`duration`、`interactionId`、`target`。它描述一次交互在渲染管线里的三个时刻：用户操作发生、事件处理器开始执行、事件处理器执行完毕。

long-animation-frame 的条目由另一个观察者观察 `long-animation-frame` 类型得到，字段包括 `startTime`、`duration`、`renderStart`、`styleAndLayoutStart`、`scripts`。它描述一帧的起止，以及帧内的脚本、样式、布局分别占了多少。

乱序来自三个层面。

第一，来源不同。两个条目由浏览器在不同阶段生成，event timing 在事件处理完成并呈现后生成，LoAF 在帧结束时生成。一次交互可能跨越多帧，事件条目与帧条目的边界不对齐。

第二，派发机制不同。`PerformanceObserver` 的回调是分批投递的，批的大小与时机由浏览器决定。两个观察者的回调互不感知，谁先到不确定。源码注释写得很直接：多数情况下乱序只差一两帧，所以保留最近 50 帧就足够。

第三，缓冲不同。`observe` 里默认带 `buffered: true`，脚本加载前的条目会被补发。补发的条目与实时条目混在一起到达，时间上可能远早于当前处理位置。

三件事叠加，结果就是：处理 event 条目时，对应的 LoAF 可能还没到；处理 LoAF 时，对应的 event 可能已经归因完毕并上报了。

## 三个缓冲与一张映射

模块级有四个容器，各存一类东西。

| 名称 | 类型 | 存什么 | 生命周期 |
|---|---|---|---|
| `pendingLoAFs` | 数组 | 已派发但尚未匹配的 LoAF 条目 | 清理时按交集与顺序裁剪 |
| `pendingEntriesGroups` | 数组 | 按 renderTime 分组的 event 条目组 | 保留最近 50 组或被候选引用 |
| `entryToEntriesGroupMap` | WeakMap | event 条目到所属组的映射 | 跟随条目回收 |
| `interactionTargetMap` | Map | interactionId 到目标节点的映射 | 最多 10 条，超出裁剪 |

四个容器分工很明确：`pendingLoAFs` 缓存帧，`pendingEntriesGroups` 缓存交互，WeakMap 负责从单条 event 反查它所在的组，Map 负责在节点被移除后仍能取到选择器。

关键在于分组发生在 event 条目到达时，而匹配 LoAF 发生在归因时。两者之间存在一个时间窗，窗口内的数据都留在缓冲里，窗口外的被清理掉。

```mermaid
sequenceDiagram
    participant P as 浏览器
    participant O1 as event 观察者
    participant O2 as LoAF 观察者
    participant G as 分组缓冲
    participant L as 帧缓冲
    participant A as 归因
    P->>O2: 帧 N 结束，派发 LoAF
    O2->>L: pendingLoAFs.push
    P->>O1: 交互处理完，派发 event
    O1->>G: groupEntriesByRenderTime
    Note over G: renderTime = startTime + duration
    G->>G: 与已有组比较，差 8ms 内合并
    P->>P: 页面隐藏
    A->>G: 取候选交互的组
    A->>L: getIntersectingLoAFs 扫描
    L-->>A: 返回相交帧
    A->>A: 计算四段耗时
```

图里顺序是先帧后事件，这只是其中一种到达顺序。另一种是事件先到、帧后到，此时归因发生在帧到达之前，帧就赶不上这次上报。

## 50 帧这个数字的依据

`MAX_PREVIOUS_FRAMES` 被设成 50，源码注释给的理由是：乱序通常只差一两帧，保留最近 50 帧绰绰有余。

50 帧在 60Hz 下约 830 毫秒，在 120Hz 下约 416 毫秒。这个窗口覆盖的不只是派发乱序，还覆盖了归因延迟：归因发生在 `whenIdle` 里，空闲回调可能被排到几百毫秒之后，期间新帧不断产生，旧帧必须还在缓冲里才能被匹配上。

窗口不能无限大，原因有两个。内存上，每条 LoAF 带 `scripts` 数组，里面是脚本的归因信息，条目一多并不便宜；好在 `pendingLoAFs` 有 `MAX_PREVIOUS_FRAMES` 封顶，清理时按 51 条裁剪，常驻量级在几十到几百 KB，不会随页面停留时长累积。语义上，太久以前的帧与当前候选交互已经不可能相交，留着只会拖慢 `getIntersectingLoAFs` 的线性扫描。

50 这个数字是经验值，不是推导出来的。它对应的是「最多容忍多少帧的乱序」，而不是「多少毫秒」。如果页面长期跑在 30Hz，50 帧就是 1.6 秒；跑在 120Hz 就是 0.4 秒。窗口的物理时长随刷新率变化，这是按帧计数的一个隐含假设。

清理时对 `pendingEntriesGroups` 的处理是：保留索引大于等于 `length - 50` 的组，外加被最长交互列表引用的组。对 `pendingLoAFs` 的处理更细：保留与保留下来的组相交的帧，以及 `startTime` 大于 `latestProcessingEnd` 且在最近 50 条内的帧。

`latestProcessingEnd` 是一个单独维护的游标，每次分组时取 `max(当前值, entry.processingEnd)`。它标记「已经处理到哪个时刻」，用来判断哪些帧是「未来帧」，必须保留。

## 8ms 同帧判定

分组用 `renderTime` 做键：

```ts
const renderTime = entry.startTime + entry.duration

for (let i = pendingEntriesGroups.length - 1; i >= 0; i--) {
    const potentialGroup = pendingEntriesGroups[i]
    if (Math.abs(renderTime - potentialGroup.renderTime) <= 8) {
        group = potentialGroup
        group.startTime = Math.min(entry.startTime, group.startTime)
        group.processingStart = Math.min(entry.processingStart, group.processingStart)
        group.processingEnd = Math.max(entry.processingEnd, group.processingEnd)
        group.entries.push(entry)
        break
    }
}
```

三个细节决定了这个判定的行为。

第一，容差是 8 毫秒，不是 0。原因在 `duration` 的精度：Event Timing 的 `duration` 按 8 毫秒取整，两条实际同帧的条目，取整后可能差 8 毫秒。容差取 8 正好覆盖一个取整单位。

第二，倒序扫描。最近的组最可能匹配，倒序能在多数情况下第一次比较就命中，平均复杂度接近常数。

第三，合并时取极值。`startTime` 与 `processingStart` 取最小，`processingEnd` 取最大。一组代表一帧，帧的起点应该是组内最早的交互起点，终点应该是组内最晚的处理结束。

实测里两条事件 `startTime` 分别是 100 与 104，`duration` 分别是 200 与 196，renderTime 都是 300，差 0，合并成一组，`processedEventEntries` 长度 2。第三条 `startTime` 300、`duration` 200，renderTime 500，差 200，超出容差，另起一组。

这个 8 毫秒的容差有一个副作用：两条实际相隔 10 毫秒、但因取整落到 8 毫秒内的交互，会被误判成同帧。误判的后果是 `processedEventEntries` 多一条，`processingEnd` 取到更晚的值，`presentationDelay` 相应变小。它是精度与准确性之间的取舍，不是 bug。

## 一次归因的四段拆分

归因函数把一次交互拆成四段：

```ts
const processingStart = firstEntry.processingStart
const processingEnd = group.processingEnd

const attribution = {
    inputDelay: processingStart - firstEntry.startTime,
    processingDuration: processingEnd - processingStart,
    presentationDelay: Math.max(nextPaintTime - processingEnd, 0),
    loadState: getLoadState(firstEntry.startTime),
}
```

四段的含义分别是：用户操作到事件处理器开始执行之间的等待、事件处理器执行的总时长、处理完成到下一帧呈现之间的延迟、以及交互发生时所处的加载阶段。

注意两处取值来源不同。`processingStart` 取的是 `firstEntry` 的，`processingEnd` 取的是整组的最大值。这是合理的：交互的起点是第一事件的开始处理时刻，终点是这一帧内最后一个事件处理完的时刻。如果用 `firstEntry.processingEnd`，多事件同帧时会低估处理时长。

实测场景里 `startTime` 120、`processingStart` 170、`processingEnd` 260，算得 inputDelay 50、processingDuration 90。LoAF 的区间是 100 到 400，`nextPaintTime` 取 400，presentationDelay 是 140。三段相加 50 加 90 加 140 等于 280，正好是 `nextPaintTime` 减 `startTime`，也就是这一次交互从发生到呈现的总时长。

这个等式是归因能自洽的原因：三段把总延迟拆完，不重不漏。如果某一段算错，三段之和就对不上总时长，接入方一看就能发现。

## nextPaintTime 的钳位

`nextPaintTime` 的算法是取三个候选的最大值：

```ts
const nextPaintTimeCandidates = [firstEntry.startTime + firstEntry.duration, processingEnd].concat(
    longAnimationFrameEntries.map(loaf => loaf.startTime + loaf.duration)
)
const nextPaintTime = Math.max.apply(Math, nextPaintTimeCandidates)
```

三个候选分别是：事件条目自己的结束时刻、组内最晚的处理结束时刻、所有相交帧的结束时刻。

为什么要取最大，而不是直接用 `startTime + duration`？因为 `duration` 按 8 毫秒取整，可能把结束时刻算到 `processingEnd` 之前。这在物理上不可能：事件处理都还没结束，怎么可能已经呈现。取最大是一种钳位，保证呈现时刻不早于处理结束。

实测场景 C 就是这种情况：`startTime` 100、`duration` 152、`processingStart` 200、`processingEnd` 260。`startTime + duration` 是 252，早于 `processingEnd` 260。钳位后 `nextPaintTime` 取 260，presentationDelay 变成 0。

presentationDelay 为 0 不代表没有呈现延迟，而是说这一帧的呈现时刻被取整吃掉了一部分。真实的呈现可能发生在 260 之后的几毫秒，但 event timing 给不出更精确的数字，LoAF 如果存在会用帧结束时刻补上。

这也解释了为什么有 LoAF 时归因更准：帧结束时刻是真实测量值，不受 8 毫秒取整影响。没有 LoAF 时，只能靠钳位兜底，`presentationDelay` 会系统性偏小。

## 交集扫描与提前退出

`getIntersectingLoAFs(start, end)` 在 `pendingLoAFs` 上做线性扫描：

```ts
for (let i = 0, loaf; (loaf = pendingLoAFs[i]); i++) {
    if (loaf.startTime + loaf.duration < start) continue
    if (loaf.startTime > end) break
    intersectingLoAFs.push(loaf)
}
```

两条判断，一条 `continue` 一条 `break`，依赖的是 `pendingLoAFs` 按时间有序。

第一条判断：帧的结束时刻早于交互起点，说明这帧发生在交互之前，跳过，继续看后面的。

第二条判断：帧的起点晚于交互终点，说明这帧发生在交互之后，由于数组有序，后面的帧只会更晚，直接 `break`。

有序性由 `handleLoAFEntries` 保证：新条目 `concat` 到数组尾部，浏览器派发顺序本身按时间递增。清理时用 `filter`，`filter` 保持原顺序，不会打乱。

这个 `break` 是性能关键。没有它，每次归因都要扫完整个 50 条缓冲；有了它，扫描在第一个未来帧处停止，实际扫描量通常只有几条。

但它也有前提：数组必须真有序。如果哪天有人把补发的 `buffered` 条目插到中间，或者用了 `unshift`，`break` 会提前退出，漏掉后面的相交帧。这类 bug 不会报错，只会让归因结果偶尔缺少帧，很难复现。

## 迟到条目为什么补不回来

归因发生在 `attributeINP(metric)` 被调用时，也就是上报函数执行的那一刻。它是一次快照：把当时的缓冲读一遍，算出结果，交给回调。之后到达的 LoAF 不会重新触发归因。

实测场景 B 验证了这一点。先派发 event 条目，等空闲回调跑完、页面隐藏触发上报，第一次归因的 `longAnimationFrameEntries` 是空数组。之后才派发 LoAF，帧数据进入 `pendingLoAFs`，但没有任何机制回头补算上一次归因。

即使之后来了一个更长的交互、触发第二次上报，第二次归因也只扫描与第二个交互相交的帧。第一个交互与它的帧已经错过，永久缺失。

这个设计的取舍是明确的：补算需要保留历史归因结果、需要重新计算、需要重发已上报的数据，成本远高于收益。归因是尽力而为的增强信息，不是指标本身的必需字段。

对使用方的影响是：如果看到某条 INP 记录缺少帧信息，不要立刻断定「这一帧没有长任务」，也可能是帧来晚了。判断依据可以看 `longAnimationFrameEntries` 是否为空数组，空数组既可能是没有相交帧，也可能是帧还没到。

一个缓解办法是在上报前多等一个空闲周期。默认实现已经在 `whenIdle` 里等了一次，目的是让同一交互的后续事件条目到齐；但 LoAF 的派发可能更晚，等待时间不够仍然会漏。把等待拉长能提高命中率，代价是上报延迟增加，页面卸载时可能来不及。

## 清理时机与保留规则

清理由 `queueCleanup` 触发，用 `whenIdle` 排一个空闲任务，`idleHandle` 记录句柄，避免重复排队。

清理做三件事。

第一，裁剪目标映射。`interactionTargetMap` 超过 10 条时，删掉不在最长交互列表里的条目。这一步保证节点引用不会无限增长，因为 Map 持有 DOM 节点引用，不释放会导致整棵子树无法回收。

第二，裁剪分组。保留最近 50 组，外加被最长交互列表引用的组。后者是为了不让候选交互的分组被清掉，哪怕它已经很旧。

第三，裁剪帧。保留与保留下来的分组相交的帧，加上 `startTime` 大于 `latestProcessingEnd` 且在最近 50 条内的帧。

第三条的两个条件分别对应两种需求：相交帧是历史归因要用的，未来帧是还没匹配上的。中间的「历史但不相交」的帧被丢弃，因为它们已经不可能被任何候选交互用到。

清理的时机是空闲，不是定时。这意味着清理发生在主线程不忙的时候，不会与交互处理抢时间。代价是清理可能被推迟很久，如果页面一直忙，缓冲会一直涨，直到下一次空闲。

`idleHandle` 的重置放在清理函数末尾。如果清理函数抛错，句柄不会重置，后续的 `queueCleanup` 会认为已有任务在排队，清理从此停摆。这是一个没有 try/finally 保护的风险点，实际运行中很少触发，因为清理逻辑本身不太会抛错。

## 目标元素丢失的兜底

归因需要一个选择器来标识交互目标。`firstEntry.target` 不一定有值，Chromium 有一个已知 bug，某些交互条目的 target 为空。源码里的处理是：

```ts
const firstEntryWithTarget = metric.entries.find(entry => entry.target)
const interactionTargetElement =
    (firstEntryWithTarget && firstEntryWithTarget.target) || interactionTargetMap.get(firstEntry.interactionId)
```

两条兜底路径：先从同组的其他条目里找 target，再从 `interactionTargetMap` 里按 interactionId 取。

`interactionTargetMap` 的写入发生在条目预处理阶段：只要条目有 `interactionId` 与 `target`，且映射里还没有这个 id，就把节点存进去。这样即便节点之后从 DOM 移除，映射里仍有引用，`getSelector` 还能算出选择器。

实测场景 E 把第一条事件的 target 设为 null，第二条保留 target。归因结果的选择器是 `button.btn`，`interactionTargetElement` 有值，说明兜底生效。选择器只有这一段，是因为样例里的目标节点 `classList.value` 只有 `btn` 一个类，父节点是 `nodeType` 9 的 document，`getSelector` 走到文档节点就收尾，不会再拼上层标签。

如果两条路径都取不到，`getSelector` 收到 undefined，返回空字符串。归因结果里 `interactionTarget` 是空串，文档注释对这个情况的解释是「元素在交互后被移除了」。接入方看到空串应该理解为「目标不可知」，而不是「没有目标」。

选择器本身也有长度上限，`getSelector` 的 `maxLen` 默认 100，超长会截断并返回已拼好的部分。这个上限是为了避免深层嵌套的 DOM 产生几百字符的选择器，在上报体积与可读性之间取平衡。

## 实测：五个场景

容器里把归因模块的源码复制出来，注入最小浏览器桩：`PerformanceObserver` 记录回调、`document` 提供可见性与事件监听、`performance.getEntriesByType` 返回导航条目、`requestIdleCallback` 用 `setTimeout` 代替。然后按不同顺序喂条目，页面隐藏时触发上报，读回归因结果。

| 场景 | 喂入顺序 | 关键结果 |
|---|---|---|
| A | 先 LoAF 后 event | nextPaintTime 400，帧 1 条，三段 50/90/140 |
| B | 先 event 后 LoAF | 首次归因帧为空；迟到帧不补算 |
| C | 单 event，duration 偏小 | nextPaintTime 钳到 260，presentationDelay 0 |
| D | 同帧两 event 加隔帧一条 | 组内 2 条，第三条不入组 |
| E | 首条 target 为空 | 选择器从兜底取到，元素有值 |

场景 A 的三段相加 280，等于 400 减 120，自洽。场景 C 的钳位说明取整误差会被 `Math.max` 吃掉，`presentationDelay` 变成 0 不代表没有呈现延迟。场景 D 的第三条事件 `duration` 也是 200，与第一条相同，但因为 `startTime` 不同，没有进入同一交互的 entries，说明同 latency 的条目不会互相追加。

五个场景的共同前提是同一进程内单次运行，模块级状态不复位。这也印证了缓冲是会话级的，不会因为一次上报而清空。

## API 速览

| 名称 | 位置 | 签名 | 作用 | 关键细节 |
|---|---|---|---|---|
| `onINP` | `attribution/onINP.ts` | `(cb, opts?) => void` | 带归因的 INP | 复用基础 onINP，外包一层 |
| `observe` | `lib/observe.ts` | `(type, cb, opts?) => PerformanceObserver` | 观察条目 | 不支持时返回 undefined |
| `MAX_PREVIOUS_FRAMES` | 同文件常量 | `50` | 帧缓冲深度 | 按帧计数，不按时间 |
| `groupEntriesByRenderTime` | 内部函数 | `(entry) => void` | 同帧分组 | 容差 8ms |
| `getIntersectingLoAFs` | 内部函数 | `(start, end) => LoAF[]` | 交集扫描 | 有序数组提前 break |
| `attributeINP` | 内部函数 | `(metric) => MetricWithAttribution` | 组装归因 | 一次快照，不补算 |
| `interactionTargetMap` | 导出 Map | `Map<number, Node>` | 目标兜底 | 最多 10 条 |
| `getSelector` | `lib/getSelector.ts` | `(node, maxLen?) => string` | 生成选择器 | 默认上限 100 字符 |
| `getLoadState` | `lib/getLoadState.ts` | `(ts) => LoadState` | 判定加载阶段 | 四档 |

## Demo 简单示例

下面这段用一个假观察者复刻乱序场景，验证「先帧后事件」与「先事件后帧」的差别。它不需要浏览器，跑在 Node 里就能看到归因结果。

```ts
const reports: unknown[] = []
const frames: unknown[] = []

// 用一个极简的观察者替身，记录回调后手工触发
class FakeObserver {
    static supportedEntryTypes = ['event', 'long-animation-frame', 'first-input']
    cb: (list: { getEntries: () => unknown[] }) => void
    constructor(cb: (list: { getEntries: () => unknown[] }) => void) {
        this.cb = cb
    }
    observe() {}
    takeRecords() {
        return []
    }
}

const emit = (entries: unknown[]) => ({ getEntries: () => entries })

// 场景：先派发帧，再派发事件
const loaf = { startTime: 100, duration: 300, renderStart: 380, styleAndLayoutStart: 390 }
const event = {
    entryType: 'event',
    name: 'pointerdown',
    startTime: 120,
    duration: 240,
    processingStart: 170,
    processingEnd: 260,
    interactionId: 1,
    target: { nodeType: 1, nodeName: 'BUTTON', classList: { value: 'btn' }, parentNode: { nodeType: 9 } },
}

frames.push(loaf)
const observed = [...frames, event]
console.log('buffered frames', frames.length, 'observed entries', observed.length)

const nextPaint = Math.max(event.startTime + event.duration, event.processingEnd, loaf.startTime + loaf.duration)
console.log({
    inputDelay: event.processingStart - event.startTime,
    processingDuration: event.processingEnd - event.processingStart,
    presentationDelay: Math.max(nextPaint - event.processingEnd, 0),
    nextPaint,
})
```

输出会是 inputDelay 50、processingDuration 90、presentationDelay 140、nextPaint 400，与场景 A 一致。注意这段代码的 `nextPaint` 直接引用的是 `loaf` 常量，`frames` 只在那行日志里被读了一次长度，把它清空不会影响任何数字；要看没有 LoAF 时的兜底，得把 `loaf` 这一项从 `Math.max` 里去掉，此时 `nextPaint` 取 `max(120 + 240, 260)` 等于 360，`presentationDelay` 是 100 而不是 0——没有帧结束时刻可用时，呈现延迟只能用取整后的 `duration` 兜底，数值偏小，只有像场景 C 那样 `startTime + duration` 早于 `processingEnd`，才会被钳成 0。这段代码只演示算术，不涉及真实观察者，适合用来验证自己对四段拆分的理解。

## 项目难点与解决方案

第一个难点是造出可控的乱序。真实浏览器里无法指定派发顺序，做法是自己实现一个观察者替身，把 `observe` 注册的回调存起来，测试代码手工按任意顺序调用。这样能精确复现「帧先到」「事件先到」「帧永不到」三种情况。

第二个难点是让模块级状态跑起来。归因模块在导入时就往 `entryPreProcessingCallbacks` 里注册了两个回调，还有若干模块级变量。导入前必须把 `PerformanceObserver`、`document`、`performance.getEntriesByType`、`requestIdleCallback` 全部注入，否则导入即报错。顺序不能反，因为 `onINP` 在导入阶段就会尝试创建观察者。

第三个难点是触发上报。默认配置下 `report()` 不触发，只有页面隐藏时的 `report(true)` 才会。测试里必须模拟 `visibilitychange`，把 `document.visibilityState` 改成 hidden 再调用注册的监听器。不模拟这一步，会误以为归因没跑。

第四个难点是区分「空数组」的两种含义。`longAnimationFrameEntries` 为空，可能是没有相交帧，也可能是帧还没到。测试里要用两组对照：一组先喂帧，一组后喂帧，其余条件相同，才能确定空数组的原因。

第五个难点是断言四段之和。单独看 `inputDelay`、`processingDuration`、`presentationDelay` 很难判断对错，但三者之和必须等于 `nextPaintTime - startTime`。把这个等式做成断言，任何一段算错都会被抓住。场景 A 的 50 加 90 加 140 等于 280，与 400 减 120 一致，就是这条断言在起作用。

## 面试考点精讲

### 题目1：LoAF 与 event timing 为什么会乱序，靠什么兜住

【标准答案】

乱序来自三个不同层面的差异，靠一个有界缓冲兜住。

① 生成时机不同。event timing 的条目在事件处理完成并呈现后生成，LoAF 的条目在帧结束时生成。一次交互跨越的帧与事件条目的时间边界不对齐。

② 派发机制不同。两个条目由两个独立的 `PerformanceObserver` 投递，批次大小与投递时机由浏览器决定，互不感知。谁先到没有保证。

③ 补发机制。观察时带 `buffered: true`，脚本加载前的历史条目会被补发，与实时条目混在一起到达，时间上可能远早于当前处理位置。

④ 兜底方式。源码维护 `pendingLoAFs` 与 `pendingEntriesGroups` 两块缓冲，保留最近 50 帧与最多 10 个交互组。归因时在缓冲里做交集扫描，只要帧还在窗口内就能匹配上。窗口之外的数据被清理，代价是迟到的帧彻底丢失。

这套兜底不保证 100% 命中，只保证「常见的一两帧乱序」能覆盖。理解这一点，才能解释为什么有些 INP 记录没有帧信息。

【场景延伸】

- 如果页面的长任务极多，50 帧窗口可能不够，因为清理会把老帧删掉，此时需要按业务调整常量，但要同步评估内存。
- 如果做离线分析而不是实时上报，可以把原始条目全量落盘，事后按时间戳重排，不受窗口限制。
- 如果 SPA 长期不刷新，缓冲的清理频率取决于空闲回调，主线程长期繁忙时缓冲会持续增长。

【追问】

- 问：为什么窗口按帧数而不是按毫秒？答：因为 LoAF 以帧为单位产出，按帧计数能保证「最近 N 次绘制」一定在缓冲里；按毫秒会因刷新率不同导致覆盖的帧数差异很大。
- 问：两个观察者能合并成一个吗？答：不能，条目类型不同，`PerformanceObserver` 一次只能观察一类条目，必须分别注册。
- 问：`buffered: true` 会不会加剧乱序？答：会。补发条目与实时条目混流，时间上不单调，所以缓冲必须按时间有序维护，交集扫描的 `break` 才成立。

【易错】

- 认为两个观察者的回调按时间顺序到达，直接按到达顺序配对。
- 把 50 帧当成 50 毫秒，估算窗口覆盖范围时算错一个数量级。
- 看到空数组就断定没有长任务，忽略帧可能迟到。

### 题目2：nextPaintTime 为什么要取三个候选的最大值

【标准答案】

因为三个来源各有误差，取最大是一种保守的钳位。

① 事件条目的结束时刻。`startTime + duration` 是最直观的呈现时刻，但 `duration` 按 8 毫秒取整，可能把结束时刻算到处理结束之前，物理上不可能。

② 处理结束时刻。`processingEnd` 是组内最晚的处理完成时刻，呈现必然发生在它之后。把它作为候选，保证呈现不早于处理完成。

③ 帧结束时刻。如果 LoAF 存在，`loaf.startTime + loaf.duration` 是真实测量的帧边界，比取整后的 duration 更准。

④ 取最大。三者取最大，等于同时满足三个下界：不早于事件结束、不早于处理结束、不早于帧结束。实测场景 C 里 `startTime + duration` 是 252，`processingEnd` 是 260，取最大得 260，`presentationDelay` 被钳成 0。

这个设计牺牲了一点精度换取单调性：呈现时刻永远不会早于处理结束，四段拆分之和永远等于总时长。没有这个钳位，会出现负的 `presentationDelay`，下游算占比时会得到荒谬的结果。

【场景延伸】

- 如果没有 LoAF，`presentationDelay` 会系统性偏小，因为只能靠取整后的 duration 兜底，做趋势分析时要标注这个偏差。
- 如果 LoAF 的 `renderStart` 可用，可以进一步细化呈现阶段，但当前实现只用了帧的起止。
- 如果事件跨越多帧，`processingEnd` 可能落在后面的帧里，取最大仍成立，因为帧结束时刻更晚。

【追问】

- 问：`presentationDelay` 为 0 是不是说明没有呈现延迟？答：不是。它说明这一帧的呈现时刻被钳到了处理结束时刻，真实呈现可能在其后几毫秒，event timing 给不出更细的粒度。
- 问：为什么不用 `renderStart` 代替帧结束？答：`renderStart` 是渲染开始的时刻，呈现完成在它之后，用帧结束更接近用户看到画面的时刻。
- 问：三段之和一定等于总时长吗？答：在钳位成立的前提下一定成立，因为三段分别对应 start 到 processingStart、processingStart 到 processingEnd、processingEnd 到 nextPaint，首尾相接。

【易错】

- 直接用 `startTime + duration` 算呈现时刻，得到负的 `presentationDelay`。
- 认为 `presentationDelay` 为 0 是数据缺失，实际是钳位结果。
- 用 `firstEntry.processingEnd` 而不是组内最大值，多事件同帧时低估处理时长。

### 题目3：为什么迟到的 LoAF 补不回来，这个取舍合理吗

【标准答案】

因为归因是一次快照，不是持续订阅，补算的成本远高于收益。

① 快照语义。`attributeINP` 在上报函数执行时读一遍缓冲，算出结果交给回调。之后到达的条目进入缓冲，但没有任何机制回头重新计算已经上报的指标。

② 数据已发出。上报是一次性的，补算意味着要么重发、要么修改已存储的记录，两者都会破坏「一条指标一次上报」的约定，服务端还要处理重复与覆盖。

③ 状态已清理。清理逻辑会按交集与顺序裁剪缓冲，迟到帧到达时，与之相关的分组可能已经被清掉，补算也缺少上下文。

④ 收益有限。归因是增强信息，缺少帧只影响「这一帧在忙什么」的诊断，不影响 INP 数值本身。为一个可选字段引入重算与重发，工程上不划算。

所以取舍是合理的，但使用方需要知道边界：空数组不等于没有长任务。要降低漏帧率，可以延长上报前的空闲等待，代价是上报延迟增加。

【场景延伸】

- 如果业务强依赖帧级归因，可以在客户端缓存最近若干条归因结果，收到迟到帧后本地补齐再批量上报，但这属于定制实现，不是默认行为。
- 如果做离线分析，采集端可以把原始 event 与 LoAF 条目都落盘，服务端按时间戳重排，完全绕开客户端的窗口限制。
- 如果只在页面隐藏时上报，迟到帧的窗口更大，因为归因发生在会话末尾，大部分帧已经到了。

【追问】

- 问：延长等待能彻底解决吗？答：不能。LoAF 的派发时机没有上界，等待只能提高命中率，不能保证命中，而且等待越久，页面卸载时丢数据的风险越大。
- 问：补算一定要重发吗？答：也可以本地缓存后合并到下一条上报里，但那会让两条指标的归因混在一起，语义不清。
- 问：怎么判断空数组是没帧还是帧迟到？答：看同一时段的 LoAF 缓冲是否有条目，或者对照另一条更晚上报的指标。单条记录无法区分。

【易错】

- 把 `longAnimationFrameEntries` 为空解释成「没有长任务」，得出错误结论。
- 为了补帧无限延长等待，导致页面卸载时数据全部丢失。
- 在归因回调里做异步补算，回调返回后对象已被改写。

## 参考文档

- W3C 的 Long Animation Frames 规范草案：https://w3c.github.io/long-animation-frames/
- web.dev 对 INP 归因字段的解释：https://web.dev/articles/inp#attribution
- web.dev 对 Long Animation Frames API 的介绍：https://developer.chrome.com/docs/web-platform/long-animation-frames
- MDN 对 PerformanceObserver 与 buffered 的说明：https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver
- MDN 对 Event Timing API 的说明：https://developer.mozilla.org/en-US/docs/Web/API/PerformanceEventTiming
- Chrome 关于 event target 缺失的缺陷记录：https://bugs.chromium.org/p/chromium/issues/detail?id=1367329
- web-vitals 库的归因实现源码：https://github.com/GoogleChrome/web-vitals/blob/main/src/attribution/onINP.ts

## 总结

归因做的事情，是把两个不同源的性能条目按时间拼回一条链路。拼接的难点不在算，而在等：帧可能比事件早到，也可能晚到，还可能永远不到。三块缓冲加一张映射，撑起了一个五十帧的窗口，窗口内的乱序能拼回来，窗口外的只能放弃。

四个数字决定了拼接的质量：50 是窗口深度，8 是取整容差，10 是目标映射上限，100 是选择器长度上限。每一个都是经验值，都有明确的代价。四个字段决定了结果的可读性：输入延迟、处理时长、呈现延迟、加载阶段，三段相加必须等于总时长。

最关键的一句是：空数组不等于没有长任务。分不清这一点，归因数据就会被读反。

归因只是监控链路里的一环。监控系统的可信度不来自指标定义，而来自这些边角处的取舍有没有被说清楚。
