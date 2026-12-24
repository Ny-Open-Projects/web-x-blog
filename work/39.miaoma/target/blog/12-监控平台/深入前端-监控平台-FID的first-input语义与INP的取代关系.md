# 深入前端: 监控平台-FID的first-input语义与INP的取代关系

> 读 `onFID.ts`、`lib/polyfills/firstInputPolyfill.ts`、`onINP.ts` 与 `deprecated.ts`：FID 到底在测什么、为什么只测第一次输入、polyfill 为什么要把 `pointerdown` 单独拎出来、页面隐藏时为什么要 `takeRecords` 再 `disconnect`，以及 INP 在同一个 SDK 里如何用两个订阅替代掉这套逻辑。

## 纲要

- 问题背景：两个指标都在测「响应慢」，测的却不是同一件事
- 架构位置：FID 与 INP 在同一层里的两种采集范式
- FID 的定义边界：只含输入延迟
- `onFID` 的执行序列
  - `whenActivated` 包裹的必要性
  - `entry.startTime < firstHiddenTime` 的有效性过滤
  - `onHidden` 里的 `runOnce` 收尾
- polyfill 的五个设计决策
  - 四个事件类型与捕获阶段的 `passive`
  - `pointerdown` 为什么要等 `pointerup` 或 `pointercancel`
  - `cancelable` 过滤
  - epoch 时间戳的兼容分支
  - 两条数值合理性判据
- `deprecated.ts`：只在导出层标注弃用
- INP 的替代逻辑
  - 入口处的能力门控
  - `durationThreshold` 与 40 毫秒
  - 双订阅：`event` 与 `first-input`
  - `whenIdle` 与 `onHidden` 的两种收尾
- 两者的窗口差异对照
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：两个指标都在测「响应慢」，测的却不是同一件事

用户点了一个按钮，界面 300 毫秒后才变色。这 300 毫秒可以拆成三段：事件从操作系统到达浏览器、浏览器把事件派发给 JS 监听器、监听器跑完到下一次绘制完成。

FID 只测第一段到第二段之间的等待，也就是从事件产生到监听器开始执行的时间。它不看监听器跑了多久，也不看绘制花了多久。这不是简化，而是 FID 诞生时的定位：它要衡量的是「主线程是否被长任务堵住了」，堵住的直接表现就是事件排队。

INP 换了口径，把三段全算进来，取整个页面生命周期里交互延迟的高分位。一个页面可能有几十次交互，每次都有一个完整耗时，最后用分位数代表这个页面的交互体验。

时间线上要交代清楚：INP 在 2024 年 3 月成为 Core Web Vital，取代 FID 的位置；FID 本身的支持在 2024 年 9 月 9 日结束。FID 的计算口径从头到尾没改过，变的是它还算不算核心指标。

所以 FID 与 INP 的关系不是「新旧两版同一个指标」，而是「一个局部观测被一个全局观测取代」。理解这一点，才能解释为什么 SDK 里 `onFID` 还留着、`deprecated.ts` 只做了一层导出、而 `onINP` 里又要把 `first-input` 也订阅上。

## 架构位置：FID 与 INP 在同一层里的两种采集范式

```mermaid
flowchart LR
    subgraph 一次性观测
        A[observe first-input] --> B[取首条 entry]
        B --> C["value = processingStart - startTime"]
        C --> D[bindReporter]
    end
    subgraph 持续观测
        E["observe event + durationThreshold 40"] --> F[条目按交互分组]
        F --> G[每次交互算 latency]
        G --> H[取高分位]
        H --> I[bindReporter]
        J[observe first-input 补漏] --> F
    end
    K[onHidden] --> D
    K --> I
    L[onBFCacheRestore] --> D
    L --> I
```

左边是一次性观测：只认第一条 `first-input` 条目，拿到就结束，后面再有交互也不管。右边是持续观测：每来一批 `event` 条目就重算一次候选值，值会随页面使用不断变化。

两条链路共用 `bindReporter`、`onHidden`、`onBFCacheRestore`，差异全在「什么时候算完」这一层。这也解释了为什么 FID 的代码只有 44 行有效行，而 INP 要拉上 `interactions.ts`（130 行）做分组。

## FID 的定义边界：只含输入延迟

`types/fid.ts` 里 `FIDMetric` 只有两个字段是特有的：`name` 固定为字面量 `'FID'`，`entries` 是 `PerformanceEventTiming[]`。值的计算在 `onFID.ts` 第 52 行：

```typescript
metric.value = entry.processingStart - entry.startTime
```

`startTime` 是事件产生的时间，`processingStart` 是浏览器开始执行第一个监听器的时间。两者相减就是纯等待时间。

这行代码同时说明 FID 的三个盲区：

- 监听器跑了 500 毫秒，FID 仍是十几毫秒，因为 `processingStart` 之后的时间不计入。
- 交互触发的重渲染慢，FID 看不出来，那是 `presentationDelay` 的事。
- 页面加载完成后用户从不交互，FID 就没有值。

第三个盲区最要命。一个纯展示页面，用户滑两下就走了，`onFID` 一次都不会回调。很多团队的 FID 报表里样本数远小于 PV，原因就在这里，不是采集坏了。

## `onFID` 的执行序列

```typescript
export const onFID = (onReport: (metric: FIDMetric) => void, opts?: ReportOpts) => {
    opts = opts || {}

    whenActivated(() => {
        const visibilityWatcher = getVisibilityWatcher()
        let metric = initMetric('FID')
        let report: ReturnType<typeof bindReporter>

        const handleEntry = (entry: PerformanceEventTiming) => {
            if (entry.startTime < visibilityWatcher.firstHiddenTime) {
                metric.value = entry.processingStart - entry.startTime
                metric.entries.push(entry)
                report(true)
            }
        }
        // ...
    })
}
```

### `whenActivated` 包裹的必要性

对比 `onTTFB` 用的是 `whenReady`，`onFID` 用的是 `whenActivated`。区别在于 FID 不需要等 `load`：预渲染页面被激活的那一刻，就可能已经有用户输入，越早开始观察越好。用 `whenReady` 会漏掉激活初期的输入。

而 `whenActivated` 对非预渲染页面是同步执行的，所以常规页面的 `onFID` 调用会在当前任务内完成订阅，时序上没有损失。

### `entry.startTime < firstHiddenTime` 的有效性过滤

`visibilityWatcher.firstHiddenTime` 是页面第一次进入隐藏状态的时刻。这个判断的含义是：只接受首次进入隐藏状态之前产生的输入。它并不是「可见期间」的过滤——`firstHiddenTime` 只在第一次 hidden 时赋值，之后不再刷新，所以隐藏、回到前台、再点击的这一下同样会被拒。

如果不过滤，会出现一种失真：用户打开了标签页，切到别的窗口做了十分钟别的事，回来点了一下，这一下的 `startTime` 落在「隐藏期间」，而浏览器可能因为后台节流让事件延迟得很长，导致 FID 出现几千毫秒的假慢值。这类值在真实用户监控里非常常见，且完全无法从数值本身识别。

过滤之后仍有边界：页面从头到尾没隐藏过，`firstHiddenTime` 是 `Infinity`，所有输入都通过。页面加载时就是后台标签页，`firstHiddenTime` 为 0，所有输入都被拒，FID 静默缺失。这是有意的选择，因为后台标签页的交互数据不具备参考价值。

### `onHidden` 里的 `runOnce` 收尾

```typescript
if (po) {
    onHidden(
        runOnce(() => {
            handleEntries(po.takeRecords() as FIDMetric['entries'])
            po.disconnect()
        })
    )
}
```

`takeRecords` 取出还在队列里没派发给回调的条目，交给 `handleEntries` 处理一遍，然后断开观察器。

为什么隐藏时要补这一手？`PerformanceObserver` 的回调是异步派发的。用户点了一下，事件条目进了队列，然后立刻切走标签页，回调可能还没执行，页面就进入隐藏。不 `takeRecords` 的话，这条 FID 数据就丢了，而这个页面的 FID 可能就此永远缺失。

顺序也不能反。先 `disconnect` 再 `takeRecords`，`takeRecords` 返回空数组（观察器已经断开，队列被清掉），等于白做。

`runOnce` 保证这段收尾只执行一次。`visibilitychange` 可以触发多次（隐藏、可见、再隐藏），第二次进来时观察器已经断了，再 `takeRecords` 没有意义，`disconnect` 也是空操作。包一层 `runOnce` 让语义明确：收尾是一次性动作。

## polyfill 的五个设计决策

`first-input` 这个条目类型在 Safari 上支持得晚，所以 SDK 保留了 `firstInputPolyfill.ts`。这个文件比 `onFID.ts` 长一倍多，值得逐条看它解决的问题。

### 四个事件类型与捕获阶段的 `passive`

```typescript
const listenerOpts: AddEventListenerOptions = { passive: true, capture: true }
const eventTypes = ['mousedown', 'keydown', 'touchstart', 'pointerdown']
```

四个类型覆盖鼠标、键盘、触摸、指针。`capture: true` 是为了抢在业务监听器之前拿到事件，否则业务代码里一个 `stopPropagation` 就能让采集失效。`passive: true` 是承诺「不会 `preventDefault`」，让浏览器不必等待监听器返回就可以继续滚动，避免采集本身拖慢页面。

这两个选项一起用有个隐含前提：采集逻辑必须真的不调用 `preventDefault`。一旦有人在这条链路里加了 `preventDefault`，浏览器会忽略它并打印警告，同时滚动性能也会退化。

### `pointerdown` 为什么要等 `pointerup` 或 `pointercancel`

`onPointerDown` 的实现里，收到 `pointerdown` 后并不立刻记录延迟，而是挂两个一次性监听：

```typescript
const onPointerUp = () => {
    recordFirstInputDelay(delay, event)
    removePointerEventListeners()
}

const onPointerCancel = () => {
    removePointerEventListeners()
}
```

注释解释了原因：`pointerdown` 可能触发主线程行为（点击），也可能只触发合成器线程行为（滚动、双指缩放）。区分方式是看后续事件：紧接着来 `pointerup` 说明这是一次点击，来 `pointercancel` 说明浏览器把手势判定为滚动或缩放。

FID 的定义明确排除滚动与缩放，所以 `pointercancel` 分支直接丢弃，不记录。这个判断在触屏设备上是必需的，否则用户每次滑动页面都会产生一个 FID 候选，而这些候选的延迟通常很大（滚动期间主线程忙于合成），会把 FID 整体拉高。

### `cancelable` 过滤

```typescript
const onInput = (event: Event) => {
    if (event.cancelable) {
        // ...
    }
}
```

只统计可取消的事件。可取消意味着这个事件会触发页面行为，用户期待页面有反馈。不可取消的事件（比如某些 `scroll`）不产生交互语义。

这条过滤也顺带排除了 `pointercancel` 之外的干扰事件。

### epoch 时间戳的兼容分支

```typescript
const isEpochTime = event.timeStamp > 1e12
const now = isEpochTime ? new Date() : performance.now()
const delay = (now as number) - event.timeStamp
```

某些浏览器（历史版本）的 `event.timeStamp` 返回的是 Unix 纪元毫秒数，而不是相对 time origin 的高精度时间。用 1e12 做分界是个经验值：纪元时间戳在 2001 年就超过 1e12，而高精度时间戳在正常页面里不可能达到这个量级。

分支两边分别用 `Date` 和 `performance.now()` 取当前时间，保证减法的两个操作数量纲一致。如果这行写成固定用 `performance.now()`，在返回纪元时间的浏览器上 `delay` 会是一个巨大的负数，直接被后面的合理性判据拒掉，polyfill 整体失效。

`(now as number)` 这个断言是必要的，因为 `Date` 对象和数字类型不兼容。这种断言在生产代码里通常意味着「类型系统在这里帮不上忙」，需要靠注释和测试兜底。

### 两条数值合理性判据

```typescript
if (
    firstInputDelay >= 0 &&
    firstInputDelay < firstInputTimeStamp - startTimeStamp
) {
```

第一条排除负数（时钟回拨、量纲不一致）。第二条排除「延迟大于从脚本初始化到事件发生的时间间隔」的值，因为延迟不可能超过这段时间跨度。

这两条判据合起来的效果是：**只接受时间上自洽的延迟**。不自洽的值不是被修正，而是被整体丢弃，`callbacks` 数组保持不变，等下一个输入。

`startTimeStamp` 是在模块加载时用 `new Date()` 记录的，`firstInputTimeStamp` 是记录首个输入时记录的时间。用 `Date` 而不是 `performance.now()` 是为了让这两个值在 epoch 时间戳那套分支下也能比较（两个 `Date` 相减得到毫秒数）。

## `deprecated.ts`：只在导出层标注弃用

```typescript
export {
    /**
     * @deprecated Use `onINP()` instead.
     */
    onFID,
    FIDThresholds,
} from './onFID.js'
```

这个文件只有 7 行有效代码，做了一件事：把 `onFID` 从主入口 `index.ts` 里「过一道」，带上弃用标注。

值得注意的是它没有删除 `onFID`。`index.ts` 里六个指标全部导出，`deprecated.ts` 再导出一次，两者并存。这意味着：

- 编辑器的删除线提示来自 `@deprecated` 标注，不影响运行。
- 旧代码继续 `import { onFID }` 不会报错，构建也不会警告（除非开了 `deprecation` 相关的 lint 规则）。
- 真正的迁移压力来自数据侧：新版本的 Chrome 已经不再把 FID 作为 Core Web Vital（INP 于 2024 年 3 月接替，FID 的支持在 2024-09-09 结束）。

这种「保留实现、标注弃用、不删导出」的做法在 SDK 里很常见，原因是监控 SDK 的升级周期由业务方决定，删导出等于逼所有接入方同时改代码。

## INP 的替代逻辑

`onINP` 的第 40 行有一道入口门控：

```typescript
if (!('PerformanceEventTiming' in self && 'interactionId' in PerformanceEventTiming.prototype)) {
    return
}
```

两个条件都要求：宿主有 `PerformanceEventTiming` 构造函数，且它的原型上有 `interactionId`。第二个条件是 INP 的地基，没有 `interactionId` 就无法把同一帧里的多个事件归到一次交互上，只能退化成逐个事件算延迟，那不是 INP。

门控不通过时直接 `return`，连 `initMetric` 都不执行。与 `onFID` 不同，FID 至少还有 polyfill 兜底；INP 没有 polyfill，因为 `interactionId` 是浏览器内部生成的标识，JS 层造不出来。

### `durationThreshold` 与 40 毫秒

```typescript
const po = observe('event', handleEntries, {
    durationThreshold: opts!.durationThreshold ?? DEFAULT_DURATION_THRESHOLD,
})
```

`durationThreshold` 的作用是让浏览器只上报「持续时间超过阈值」的事件条目，减少回调次数。注释里给了取 40 的理由：Event Timing 的 `duration` 会取整到最近的 8 毫秒，40 毫秒相当于 60Hz 下 2.5 帧以上。

阈值带来一个副作用：低于 40 毫秒的交互不会出现在 `event` 条目里。如果一个页面的所有交互都很快，`onINP` 收到的条目为空，`metric.value` 保持 `-1`，不上报。

### 双订阅：`event` 与 `first-input`

```typescript
if (po) {
    po.observe({ type: 'first-input', buffered: true })
    // ...
}
```

同一个 `PerformanceObserver` 实例再订阅一次 `first-input` 类型。原因写在注释里：第一次交互可能短于 `durationThreshold`，不会产生 `event` 条目，但它仍然是这个页面的一次交互，不能被漏掉。

这一点和 FID 的逻辑正好相反。FID 只认 `first-input`，INP 用 `event` 为主、`first-input` 补第一次。同一个观察器上挂两个类型，回调都进 `handleEntries`，由 `processInteractionEntry` 统一处理，所以不用担心重复计数：同一帧的条目会按 `interactionId` 合并。

### `whenIdle` 与 `onHidden` 的两种收尾

`handleEntries` 整体包在 `whenIdle` 里：

```typescript
const handleEntries = (entries: INPMetric['entries']) => {
    whenIdle(() => {
        entries.forEach(processInteractionEntry)
        const inp = estimateP98LongestInteraction()
        if (inp && inp.latency !== metric.value) {
            metric.value = inp.latency
            metric.entries = inp.entries
            report()
        }
    })
}
```

注释说明理由：等到下一个空闲任务再处理，能给「交互到下一次绘制之间产生的其它事件条目」更多时间派发出来。如果立刻处理，可能只看到交互的第一个事件，算出的延迟偏小。

`onHidden` 分支则是不带 `whenIdle` 的：

```typescript
onHidden(() => {
    handleEntries(po.takeRecords() as INPMetric['entries'])
    report(true)
})
```

页面要隐藏了，没有「下一个空闲任务」可等，必须立刻把队列里的条目算进去，然后强制上报一次。这里 `report(true)` 的 `forceReport` 是必需的，因为 `metric.value` 可能没变（`inp.latency === metric.value`），普通上报路径会被 `bindReporter` 的 delta 判断挡掉。

分位数聚合的细节不在本篇展开，这里只记它与 FID 的结构差异：FID 是「取一条」，INP 是「留一批再估」。

## 两者的窗口差异对照

| 维度 | FID | INP |
|---|---|---|
| 观察类型 | `first-input` | `event` 加 `first-input` |
| 时间窗口 | 整页只取第一次输入 | 整页生命周期，随交互不断更新 |
| 计算口径 | `processingStart - startTime` | 一次交互从输入到下次绘制的总耗时 |
| 是否含渲染 | 不含 | 含 |
| 页面隐藏时 | `takeRecords` 后 `disconnect` | `takeRecords` 后强制上报，不 `disconnect` |
| 能力依赖 | 无，有 polyfill | 必须有 `interactionId` |
| 阈值 | 100 / 300 | 200 / 500 |
| 无交互页面 | 无数据 | 无数据 |

最后一行值得单独看：两个指标在「用户不交互」时都没有数据。所以无论用哪个，都不能把「响应性」当成 100% 覆盖的指标，它天然只覆盖有交互的会话。

## API 速览

| 函数 / 常量 | 文件 | 签名 | 作用 | 关键细节 |
|---|---|---|---|---|
| `onFID` | `onFID.ts` | `(onReport: (m: FIDMetric) => void, opts?: ReportOpts) => void` | 采集首次输入延迟 | 只在可见期间的输入有效 |
| `FIDThresholds` | `onFID.ts` | `[number, number]` | 评级阈值 | `[100, 300]` |
| `onINP` | `onINP.ts` | `(onReport: (m: INPMetric) => void, opts?: ReportOpts) => void` | 采集交互延迟 | 入口判 `interactionId` |
| `INPThresholds` | `onINP.ts` | `[number, number]` | 评级阈值 | `[200, 500]` |
| `firstInputPolyfill` | `lib/polyfills/firstInputPolyfill.ts` | `(cb: FirstInputPolyfillCallback) => void` | 无原生条目时兜底 | 回调进数组，凑满条件才一起执行 |
| `resetFirstInputPolyfill` | `lib/polyfills/firstInputPolyfill.ts` | `() => void` | 重置并重新挂监听 | bfcache 恢复时调用 |
| `getVisibilityWatcher` | `lib/getVisibilityWatcher.ts` | `() => { firstHiddenTime }` | 提供首次隐藏时刻 | 单例，getter 取值 |
| `runOnce` | `lib/runOnce.ts` | `(cb: () => void) => () => void` | 只执行一次 | 用于隐藏收尾 |
| `onHidden` | `lib/onHidden.ts` | `(cb: () => void) => void` | 可见性变化的回调 | 只处理 `hidden` |
| `observe` | `lib/observe.ts` | `(type, cb, opts?) => PerformanceObserver \| undefined` | 创建观察器 | 支持性探测后返回 |

## Demo 简单示例

下面这段代码把 FID 的「只取第一条、只认可见期、隐藏时补收」复现出来，可以直接在控制台运行。

```javascript
function createFID(onReport) {
  const metric = {
    name: 'FID',
    value: -1,
    delta: 0,
    rating: 'good',
    id: 'v4-' + Date.now(),
    navigationType: 'navigate',
    entries: [],
  };

  let firstHiddenTime = document.visibilityState === 'hidden' ? 0 : Infinity;
  addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && firstHiddenTime === Infinity) {
      firstHiddenTime = performance.now();
    }
  }, true);

  let prevValue;
  // 对应 bindReporter 的 reportAllChanges：为 true 时每次变化都上报
  const reportAllChanges = false;
  const report = force => {
    if (metric.value < 0) return;
    if (!(force || reportAllChanges)) return;
    const delta = metric.value - (prevValue || 0);
    if (delta || prevValue === undefined) {
      prevValue = metric.value;
      metric.delta = delta;
      metric.rating = metric.value > 300 ? 'poor' : metric.value > 100 ? 'needs-improvement' : 'good';
      onReport({ ...metric, entries: metric.entries.slice() });
    }
  };

  const handle = entry => {
    if (entry.startTime >= firstHiddenTime) return;
    metric.value = entry.processingStart - entry.startTime;
    metric.entries.push(entry);
    report(true);
  };

  const po = new PerformanceObserver(list => {
    list.getEntries().forEach(handle);
  });
  po.observe({ type: 'first-input', buffered: true });

  let closed = false;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden' || closed) return;
    closed = true;
    po.takeRecords().forEach(handle);
    po.disconnect();
  });

  return metric;
}

createFID(m => console.log('FID', m.value, m.rating, m.entries[0] && m.entries[0].name));
```

三个可以动手验证的点。把 `entry.startTime >= firstHiddenTime` 这行注释掉，然后切走标签页再回来点击，就能看到被过滤前的大延迟。把 `takeRecords` 那行删掉，在点击后立刻切走，能看到 FID 缺失。把 `handle` 里的 `report(true)` 改成 `report()`，再点一次，什么都不会上报——`bindReporter` 只有 `forceReport` 为真或 `reportAllChanges` 打开时才进上报分支，这正是隐藏收尾必须传 `true` 的原因。想看 0 值也能被送出的边界，把 `reportAllChanges` 改成 `true` 后再点一次：首次上报会因为 `prevValue === undefined` 通过 `delta` 判断，值恰好为 0 也照样送出，之后的重复值才被挡掉。

## 项目难点与解决方案

**难点一：FID 的样本天然稀疏，报表容易被误读。**

`onFID` 只上报首次输入，且要求输入发生在页面可见期间。结果是无交互页面完全没有 FID 数据，后台打开的页面也完全没有。解决方案是在上报侧补一条 `hasInteraction` 标记，让聚合端能算出「有交互会话数」这个分母，而不是拿 FID 样本数当分母。

**难点二：polyfill 与原生条目可能同时存在，需要去重。**

`onFID` 只在原生 `first-input` 不可用时才走 polyfill 路径，但 bfcache 恢复分支里是「重置 polyfill 再挂一次」。如果浏览器在恢复后又能派发原生条目，两条路径可能各产生一条数据，`metric.entries.push(entry)` 就会累积两条。目前的代码没有对 `entries` 做去重，靠的是「原生支持时 polyfill 不启动」这个前提。改动这块时要先确认前提是否还成立。

**难点三：`pointerdown` 的判定有窗口期。**

`onPointerDown` 收到 `pointerdown` 后挂上 `pointerup` 与 `pointercancel` 监听，等待判定。如果用户在按下后手指不动、也不抬起（长按），判定会一直悬着，`pointerup` 或 `pointercancel` 都不来。此时延迟不会被记录，但监听器也不会被移除，属于潜在泄漏点。数量级上不会有实际影响（每次交互最多两个监听器，且都带 `passive` 与 `capture`），但如果有人在 `pointerdown` 里做复杂逻辑，要意识到这个悬空状态。

**难点四：INP 的 `whenIdle` 与 `onHidden` 时序冲突。**

`handleEntries` 内部用 `whenIdle` 延迟处理，而 `onHidden` 直接同步调用 `handleEntries` 再 `report(true)`。页面隐藏瞬间，可能有一个 `whenIdle` 回调还在队列里，隐藏后又执行一次，导致同一批条目被处理两遍。`processInteractionEntry` 内部对交互是按 `interactionId` 覆盖的，重复处理同一批条目不会翻倍计数，但会在 `metric.entries` 里出现重复引用。这是「幂等靠数据结构而不是靠去重」的典型例子。

## 面试考点精讲

### 题目一：FID 和 INP 都在测响应速度，为什么 FID 被弃用了

**【标准答案】**
> FID 是局部观测，只测第一次输入从产生到监听器开始执行的等待；INP 是全局观测，把整页生命周期的每次交互都算上，取高分位。局部观测无法代表持续体验，所以被取代。

① **口径边界**：`metric.value = entry.processingStart - entry.startTime`，`processingStart` 之后的所有工作都不计入。监听器自己跑 500 毫秒，FID 仍然是十几毫秒，因为它量的是排队等待，不是处理成本。

② **盲区结构**：FID 有三个盲区，不含渲染（那是 `presentationDelay` 的部分）、不含处理耗时、只认第一次输入。一个首页点击很快、后续每次交互都卡的页面，FID 依然能拿到绿色评级。

③ **INP 的替代**：`onINP` 用 `observe('event', ..., { durationThreshold })` 持续收集，用 `interactionId` 把同一帧的多个事件并成一次交互，算出从输入到下次绘制的总耗时，再用 `estimateP98LongestInteraction` 取高分位。分数随使用不断更新，反映的是整段会话。

④ **取舍**：FID 的成本极低，只订阅 `first-input`，四十几行有效代码；INP 要拉上 `interactions.ts` 做交互分组，还要 `whenIdle` 等到空闲再算。之所以宁可付这个成本，是因为响应性问题的真实形态是「越用越卡」，一次性采样看不出来。

**【机制串联】**
事件产生 → `startTime` 记录 → 浏览器派发给第一个监听器 → `processingStart` 记录 → FID 到这里就结束；INP 继续跟到下一次绘制，用 `interactionId` 归组后取 P98 作为页面代表值。

**【场景延伸】**
- 用户只交互一次就离开。答：两个指标数值接近，但 INP 还包含这次交互的处理与渲染，通常比 FID 大，不能互相替代。
- 想把历史 FID 与新的 INP 放一张图看趋势。答：不行，口径不同，只能各自分时间段看，混画会得出错误结论。

**【追问】**
- `deprecated.ts` 为什么不直接删掉 `onFID`。答：删导出等于逼所有接入方同时改代码，监控 SDK 的升级节奏由接入方决定，标注弃用即可。
- 弃用标注是怎么生效的。答：`@deprecated Use onINP() instead` 让编辑器显示删除线，运行与构建不受影响。

**【易错】** 说 FID 测的是「点击响应总耗时」。它只测 `processingStart - startTime`，处理与渲染一概不算。

### 题目二：`onFID` 为什么要在 `onHidden` 里 `takeRecords`

**【标准答案】**
> 因为 `PerformanceObserver` 的回调是异步派发的。用户点完立刻切走标签页，条目还在队列里没派发，页面就隐藏了，不主动取一次这条 FID 就永久丢失。

① **队列语义**：`po.takeRecords()` 把已入队但尚未派发给回调的条目一次性取出并清空队列，交给 `handleEntries` 补处理。它取的是缓冲，不是重新观察。

② **顺序约束**：必须先 `takeRecords` 再 `disconnect`。反过来先断开，队列被清掉，`takeRecords` 返回空数组，补收等于白做，这是最容易被写反的一处。

③ **一次性语义**：外层包 `runOnce`。`visibilitychange` 可以反复触发（隐藏、可见、再隐藏），第二次进来时观察器已断，再取再断都是空操作，包一层让语义明确。

④ **为什么不用轮询兜底**：定时读 `metric` 解决不了问题，因为值本身要靠条目算出来，条目没进回调就还没算。之所以只在这一处补收，是因为隐藏是唯一「之后不会再有回调」的时刻，其它时机都可以等。

**【机制串联】**
输入产生 → 条目入观察器队列 → 回调尚未执行 → 页面转入 hidden → `onHidden` 触发 `runOnce` 包裹的收尾 → `takeRecords()` 取出条目交给 `handleEntries` → 算出 `metric.value` 并 `report(true)` → `disconnect()`。

**【场景延伸】**
- 点击后立刻切走，FID 报表里该次会话缺失。答：正是没补收的表现，补上 `takeRecords` 才能拿到这条数据。
- 页面从未隐藏就关闭了标签页。答：`pagehide` 与 `hidden` 通常都会到，若进程被强杀则无解，这类丢失只能靠样本量摊平。

**【追问】**
- `takeRecords` 之后不 `disconnect` 会怎样。答：观察器继续挂着，后续条目仍会派发回调，但页面已隐藏，这些输入本不该计入。
- 为什么这里用 `report(true)`。答：`forceReport` 跳过 `bindReporter` 的变化判断，保证最终值一定被送出。

**【易错】** 先 `disconnect` 再 `takeRecords`。顺序反了补收就是空操作，而且不会报错，只能靠数据缺失才发现。

### 题目三：polyfill 里 `pointerdown` 为什么不能立刻记录延迟

**【标准答案】**
> 因为 `pointerdown` 可能开启滚动或缩放，而 FID 的定义明确排除这两类操作。判定方式是看后续事件，来 `pointerup` 说明是点击，来 `pointercancel` 说明浏览器把手势判成了滚动。

① **手势歧义**：手指按下的瞬间无法区分「点击」和「准备滑动」，浏览器要等到移动距离或时间越过阈值才定性。`pointerdown` 本身不携带这个结论，所以不能凭它下判断。

② **判定实现**：`onPointerDown` 里先算出 `delay`，再挂两个一次性监听，`onPointerUp` 调 `recordFirstInputDelay(delay, event)` 记录并把监听移除，`onPointerCancel` 只调 `removePointerEventListeners()`，不记录。

③ **不排除的后果**：触屏上每次滑动都会产生一个 FID 候选，滚动期间主线程忙于合成，这些候选的延迟普遍很大，会把整页 FID 拉高到失真。这是移动端报表虚差的常见来源。

④ **遗留代价**：长按场景下两个后续事件都不来，判定悬空，监听器不会被及时移除。之所以接受它，是因为每次交互最多两个监听器且都带 `passive` 与 `capture`，泄漏量级可以忽略。

**【机制串联】**
`pointerdown` 进入 `onPointerDown` → 记录起点并算 `delay` → 挂 `pointerup` 与 `pointercancel` → 点击走 `recordFirstInputDelay` 写入 `callbacks` → 滚动缩放走 `removePointerEventListeners` 丢弃 → 凑满条件后统一执行回调。

**【场景延伸】**
- 用户按下后拖动再抬起。答：过程会先触发 `pointercancel`，这次按下被判为手势，不计入 FID，符合定义。
- 桌面端的鼠标点击。答：走 `mousedown` 那条分支，不涉及指针歧义，`pointerdown` 只是补充覆盖。

**【追问】**
- 为什么监听要用 `capture: true`。答：抢在业务监听器之前拿到事件，否则业务里一个 `stopPropagation` 就能让采集收不到。
- `passive: true` 有什么约束。答：承诺不调用 `preventDefault`，一旦有人在链路里加了它，浏览器会忽略并告警，同时拖动性能退化。

**【易错】** 以为 `pointerdown` 就是一次点击。它只是按下的开始，手势归属要等后续事件才能确定。

### 题目四：`isEpochTime = event.timeStamp > 1e12` 这个判据为什么必须存在

**【标准答案】**
> 不同浏览器对 `event.timeStamp` 的时间基准不一致，有的给相对 time origin 的高精度值，有的给 Unix 纪元毫秒数。判据错了，减法会算出巨大负数，被合理性检查整体丢弃，polyfill 静默失效。

① **基准分裂**：规范建议用相对 time origin 的高精度时间，历史实现里有浏览器直接返回 `Date.now()` 那套纪元毫秒。两种量纲混用，减出来的数没有物理意义。

② **分支实现**：`const now = isEpochTime ? new Date() : performance.now()`，再 `const delay = (now as number) - event.timeStamp`。两边分别取当前时间，保证减法两侧同一量纲。`(now as number)` 这个断言是因为 `Date` 与数字类型不兼容。

③ **1e12 的来源**：纪元毫秒在 2001 年就超过 1e12，而页面内的相对时间不可能到这个量级，用这个数量级差异做分界既安全又不需要额外探测。

④ **失效方式**：写成固定用 `performance.now()`，在返回纪元的浏览器上 `delay` 是巨大负数，被 `firstInputDelay >= 0` 直接拒掉。之所以强调这点，是因为它不报错、不告警，只是所有数据都不见了。

**【机制串联】**
事件到达 → 读 `event.timeStamp` → 与 1e12 比较判定量纲 → 选 `new Date()` 或 `performance.now()` 取当前时间 → 相减得到 `delay` → 过两条合理性判据 → 通过才写进 `callbacks`。

**【场景延伸】**
- 第二条判据为什么存在。答：`firstInputDelay < firstInputTimeStamp - startTimeStamp`，延迟不可能超过从脚本初始化到事件发生的跨度，超过就是时钟异常。
- 把阈值调到 1e9 会怎样。答：约 1970 年之后三十年的纪元值都会被误判成相对时间，混用量纲，数据整体被丢弃或算出离谱值。

**【追问】**
- 为什么 `startTimeStamp` 用 `Date` 记录。答：这样两条判据在纪元分支下也能直接比较，`Date` 相减得到毫秒数。
- 不合法的延迟会被修正吗。答：不会，直接丢弃，`callbacks` 保持不变，等下一个输入，宁可少一条也不上报脏值。

**【易错】** 把这个判据说成老浏览器兼容的小补丁。它是量纲一致性的开关，判错会让整条 polyfill 静默失效。

## 验证与边界

- FID 的样本稀疏性可以现场验证：打开一个无交互页面停留一分钟，`onFID` 一次都不回调；点击一次后立刻有值。
- 可见性过滤的效果可以用 DevTools 的 Rendering 面板模拟，或直接切标签页再回来点击，观察 `firstHiddenTime` 之后产生的输入是否被拒。
- INP 的能力门控可以在控制台打印 `'interactionId' in PerformanceEventTiming.prototype`，在 Safari 旧版本上为 `false`，此时 `onINP` 直接返回，连指标对象都不创建。
- 与规范的差异要标注：FID 已从 Core Web Vitals 中移除，Chrome 的官方文档把 INP 作为响应性指标。本项目的 `deprecated.ts` 只在导出层加了标注，实现与阈值未改动，所以用这套 SDK 采集出来的 FID 定义与过去一致，可以跨年份纵向比较；但 2024-09-09 之后它不再参与 Core Web Vitals 评级，也不能与 INP 混在同一张图里做趋势。
- `durationThreshold` 的默认值来自 `interactions.ts` 里的 `DEFAULT_DURATION_THRESHOLD`，改它会影响所有低于阈值交互的可见性，验证时要用同一份交互脚本在不同阈值下对比条目数量。

## 参考文档

**标准 API**

- Event Timing API：https://w3c.github.io/event-timing/
- `PerformanceEventTiming`：https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceEventTiming
- `PerformanceObserver.takeRecords`：https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceObserver/takeRecords
- Pointer Events：https://www.w3.org/TR/pointerevents3/
- Page Visibility API：https://developer.mozilla.org/zh-CN/docs/Web/API/Page_Visibility_API

**第三方库**

- `web-vitals` 中的 FID 与 INP 实现：https://github.com/GoogleChrome/web-vitals
- FID 指标说明：https://web.dev/articles/fid
- INP 指标说明：https://web.dev/articles/inp

**验证工具链**

- Chrome DevTools Performance 面板：https://developer.chrome.com/docs/devtools/performance/
- Lighthouse 的交互性审计：https://developer.chrome.com/docs/lighthouse/overview/

## 总结

FID 与 INP 的分野不在实现细节，在观测范围。FID 只取一条 `first-input`，只算 `processingStart - startTime`，只在可见期有效，隐藏时 `takeRecords` 收尾。INP 用 `event` 加 `first-input` 双订阅，把输入、处理、绘制三段都算进去，值随交互不断更新。

polyfill 那五个决策是这套逻辑的历史包袱：四个事件类型加捕获与 `passive`、`pointerdown` 等 `pointerup` 判定、`cancelable` 过滤、epoch 时间戳分支、两条合理性判据。每一条都对应一类真实浏览器行为，删任何一条都会让某类设备的数据失真。

`deprecated.ts` 只有 7 行，却代表了一种工程取向：弃用是标注，不是删除。监控 SDK 的接入方不会同时升级，接口的生命周期要按接入方算，不按 SDK 的版本号算。
