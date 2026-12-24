# 深入前端: 监控平台-TTFB采集与导航时序的关联

> 读 `browser-utils` 里 `onTTFB.ts`、`lib/getNavigationEntry.ts`、`lib/whenActivated.ts` 的真实实现：为什么 TTFB 要等到 load 之后才敢取值、`responseStart` 为什么要做两次合法性判断、预渲染场景下 `activationStart` 如何把起算点挪走，以及这条链路上两处会静默丢失数据的缺口和一处只存在于假想改造里的抛错风险。

## 纲要

- 问题背景：TTFB 是唯一一个「页面还没渲染就已经定值」的指标
- 架构位置：TTFB 在六个指标里的特殊坐标
- `whenReady`：为什么不能在脚本执行时立刻取值
  - 预渲染分支的递归调用
  - `readyState` 判断与 `load` 监听
  - 兜底的 `setTimeout(callback, 0)`
- `getNavigationEntry`：两次拒绝的判据
  - 隐私抹零与浏览器缺陷的三种表现
  - 返回 `void` 意味着什么
- `getActivationStart` 与 `Math.max(..., 0)`
- `whenActivated` 与 `whenReady` 的分工
- `onTTFB` 的完整执行序列
- bfcache 恢复后的二次上报
- 两处静默丢失与一处假设性风险
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：TTFB 是唯一一个「页面还没渲染就已经定值」的指标

LCP、CLS、INP 都是随时间演化的指标，采集端必须等到某个「定稿时刻」才敢上报。TTFB 不一样：首字节到达的那一刻，这个值就已经确定了，后面页面怎么渲染都不会改变它。

看起来这会让 TTFB 成为六个指标里最容易采集的一个。实际相反，它是唯一一个「值早就有了，但不能马上取」的指标。

原因在 Navigation Timing 的填充时序。`performance.getEntriesByType('navigation')[0]` 返回的 `PerformanceNavigationTiming` 对象在导航开始时就已经创建，但它的字段是分阶段写入的：`responseStart` 在首字节到达时写入，`loadEventEnd` 在页面 load 完成后写入，`activationStart` 在预渲染页面被激活时写入。如果在脚本执行的那一刻去读，读到的可能是一个字段残缺的对象。

`onTTFB.ts` 的第 28 行把这件事写在了注释里：这个函数要等到页面加载完成之后才调用回调，目的是确保 `navigation` 条目的所有属性都已填充。所以整篇文章的主线可以提前给定：TTFB 的难点不在算差值，而在确定「什么时候读才不算早」和「读到脏数据怎么拒」。

## 架构位置：TTFB 在六个指标里的特殊坐标

```mermaid
flowchart TB
    subgraph browser-utils/metrics
        A[onTTFB] --> B[whenReady 等待时机]
        B --> C[getNavigationEntry 取条目]
        C --> D[getActivationStart 取激活点]
        D --> E["Math.max(responseStart - activationStart, 0)"]
        E --> F[bindReporter 上报]
        B --> G[whenActivated 处理预渲染]
    end
    subgraph 上游依赖
        H[PerformanceNavigationTiming]
        I[Document.prerendering]
    end
    C --> H
    G --> I
```

差异点一眼可见：其余五个指标都依赖 `observe` 创建 `PerformanceObserver` 去订阅增量条目，TTFB 一个 observer 都不需要。它读的是一次性的导航条目，这个条目在导航结束时就已经存在，之后不会再有新的进来。

这条差异带来两个连锁后果。第一，TTFB 没有「持续更新」的过程，所以 `reportAllChanges` 在它身上基本失效，值只会被写一次。第二，它没有 `observe` 那层 `try/catch` 和 `supportedEntryTypes` 探测，降级逻辑必须自己写在取值这一步，这也是 `getNavigationEntry` 存在的原因。

## `whenReady`：为什么不能在脚本执行时立刻取值

`onTTFB.ts` 第 32 到 41 行是这段逻辑的全部：

```typescript
const whenReady = (callback: () => void) => {
    if (document.prerendering) {
        whenActivated(() => whenReady(callback))
    } else if (document.readyState !== 'complete') {
        addEventListener('load', () => whenReady(callback), true)
    } else {
        // Queue a task so the callback runs after `loadEventEnd`.
        setTimeout(callback, 0)
    }
}
```

三个分支按优先级排列，顺序不能调换。

### 预渲染分支的递归调用

第一个分支判断 `document.prerendering`。预渲染页面处于 `prerendering` 状态时，`visibilityState` 一直是 `hidden`，而且页面可能永远不被激活。如果在这时取 `responseStart`，拿到的是一个属于「预渲染时刻」的值，不是用户真正看到页面时刻的值。

所以这里不是简单地等待，而是先挂到 `whenActivated` 上，等 `prerenderingchange` 事件触发后，再**递归调用自己**。递归的意义在于：激活之后页面往往还没 load 完，需要重新走一遍判定，落到第二个或第三个分支。如果这里写成一次性回调，激活后直接取值，就会在 `readyState` 还是 `interactive` 时读到未填充完整的条目。

### `readyState` 判断与 `load` 监听

第二个分支处理「页面还在加载」的常见情况。监听 `load`，并且回调里再次调用 `whenReady`，而不是直接执行 `callback`。这一点容易被忽略：`load` 事件触发时，`loadEventEnd` 这个字段可能还没写入，必须再排一个任务出去。递归在这里承担了「再确认一次状态」的职责。

第三个参数 `true` 是捕获阶段。`load` 事件不冒泡，虽然可以直接在 `window` 上监听，但用捕获阶段可以保证比其它同样监听 `load` 的代码更早拿到控制权。

### 兜底的 `setTimeout(callback, 0)`

第三个分支只在 `readyState === 'complete'` 时进入，说明调用时页面已经加载完了。注释写得很明确：排一个任务，让回调在 `loadEventEnd` 之后执行。

为什么 `readyState === 'complete'` 还要再让出一个任务？因为 `readyState` 变成 `complete` 与 `loadEventEnd` 写入 `navigation` 条目不在同一个同步步骤里。`readyState` 是文档状态的标志位，`loadEventEnd` 是时间线字段，后者在 load 事件处理完成后才补写。同步取值可能拿到 `loadEventEnd` 为 0 的条目。

这里能看出一个设计取向：`whenReady` 宁可多让一个宏任务，也不做「应该已经填充好了」的假设。监控 SDK 里这种保守写法是有代价的（上报被推迟一个任务），但比上报脏数据便宜。

## `getNavigationEntry`：两次拒绝的判据

拿到时机之后，下一步是取条目。`lib/getNavigationEntry.ts` 只有 13 行有效代码：

```typescript
export const getNavigationEntry = (): PerformanceNavigationTiming | void => {
    const navigationEntry = self.performance && performance.getEntriesByType && performance.getEntriesByType('navigation')[0]

    if (navigationEntry && navigationEntry.responseStart > 0 && navigationEntry.responseStart < performance.now()) {
        return navigationEntry
    }
}
```

第一行做了三重存在性检查。`self.performance` 防的是极老的运行环境，`performance.getEntriesByType` 防的是只实现了部分 User Timing 的宿主，最后的 `[0]` 取数组首项。`navigation` 类型的条目在规范里最多只有一条，所以不需要遍历。

### 隐私抹零与浏览器缺陷的三种表现

真正的判据在第二个 `if`，两个条件一起构成白名单：

- `responseStart > 0`：拒绝「首字节时间为 0」的条目。
- `responseStart < performance.now()`：拒绝「首字节时间在未来」的条目。

注释里列了三个上游 issue 编号（137、162、275），对应三类问题：某些浏览器出于隐私或安全策略不报告真实值而填 0；某些实现返回负数；某些实现返回一个比当前页面时间还大的值。三类问题的共同点是**数值看起来是合法的数字，但语义上不可能成立**。

这里值得停一下。如果只判 `responseStart > 0`，只能挡住 0 与负数，「未来时间」会漏过去——TTFB 变成几千毫秒的假慢页面，直接触发告警；反过来只判 `responseStart < performance.now()`，0 与负数都会通过，被抹零的样本以 0 毫秒进池，直方图里凭空多出一批极快样本，P75 被系统性拉低。两个条件一个管下限、一个管上限，缺一不可。

`responseStart < performance.now()` 这个写法也不是随手写的。`performance.now()` 是相对 time origin 的单调时钟，`responseStart` 是同一时间基准上的时间戳，两者可以直接比较。如果改成 `Date.now()`，量纲完全不同，判断恒为真，等于没判。

### 返回 `void` 意味着什么

函数签名写的是 `PerformanceNavigationTiming | void`，没有 `return undefined`。这在 TypeScript 里等价，但类型表达上更准确：它声明的是「可能什么都不返回」，而不是「返回了一个可能是 undefined 的值」。

对调用方来说，这个 `void` 就是一个静默信号。`onTTFB` 拿到假值后走的路径是：

```typescript
whenReady(() => {
    const navigationEntry = getNavigationEntry()

    if (navigationEntry) {
        // ... 上报
        onBFCacheRestore(() => { /* ... */ })
    }
})
```

没有 `else`。取不到条目时，不做任何事，不上报，不打日志，也不退回到 `performance.timing` 这套旧 API。这意味着在那些 `responseStart` 被判为脏数据的浏览器上，TTFB 指标会**整段缺失**，而监控平台看到的只是「这个应用没上报 TTFB」，不是「这个浏览器不支持」。

这是本文记录的第一处静默丢失。它的严重程度取决于你的数据完整性要求：如果 TTFB 只用来做趋势观察，缺失一部分样本可以接受；如果用来做 SLA 承诺，就必须在上报侧补一个 `ttfbUnavailable` 计数，否则永远不知道分母少了一块。

## `getActivationStart` 与 `Math.max(..., 0)`

取到条目之后，值的计算只有一行：

```typescript
metric.value = Math.max(navigationEntry.responseStart - getActivationStart(), 0)
```

`getActivationStart` 的实现是：

```typescript
export const getActivationStart = (): number => {
    const navEntry = getNavigationEntry()
    return (navEntry && navEntry.activationStart) || 0
}
```

先看 `activationStart` 是什么。它是预渲染扩展里的字段，表示预渲染页面被激活的时刻，同样以 time origin 为基准。一个页面如果在后台预渲染了 20 秒才被用户点开，`responseStart` 记录的仍然是预渲染开始时收到首字节的时刻。直接上报这个值，会得到一条「TTFB 只有 80 毫秒」的漂亮数据，完全掩盖了用户真实的等待——这就是必须把起算点从后台渲染时刻挪到激活时刻的原因。

但减法的结果要说准：预渲染页在激活之前就已经收到了首字节，`responseStart - activationStart` 必为负值，按上游口径被钳成 0。这个 0 表示「首字节早于激活」，既不是真实的等待时间，也不是「相对激活时刻的首字节耗时」。

再看那个 `Math.max(..., 0)`。注释给了理由：预渲染页面先拿到了 HTML，用户点开时页面才开始真正加载资源，激活时刻晚于首字节时刻，差值必为负数，需要钳到 0。语义上这个页面的 TTFB 算 0（首字节在激活前就到了），不能是负数。

`|| 0` 这个写法值得单独说一句。它把 `undefined`、`0`、`NaN` 全都归到 0。在 `activationStart` 这个字段上没问题，因为它的合法值就是「不存在」或「一个正数」，不存在「合法但为 0 且语义不同」的情况。但如果照抄到别的字段上，`||` 会把合法的 0 也当缺失处理，那类问题在统计类代码里很常见。

## `whenActivated` 与 `whenReady` 的分工

两个函数名字很像，职责完全不同：

```typescript
export const whenActivated = (callback: () => void) => {
    if (document.prerendering) {
        addEventListener('prerenderingchange', () => callback(), true)
    } else {
        callback()
    }
}
```

`whenActivated` 只做一件事：等到页面不再处于预渲染状态。它不管加载进度，也不管条目是否填充完整。`whenReady` 才管完整时机，它内部调用 `whenActivated` 处理预渲染这一种特殊情况，其余情况自己判定。

这个分层让 `whenActivated` 可以被 FID、INP 这些不需要等 load 的指标直接复用。它们的需求是「页面被激活后开始观察」，不涉及导航条目完整性。

顺带记一处细节：`whenActivated` 用 `addEventListener` 注册，每次调用都新增一个监听器，没有 `{ once: true }`，也没有在触发后移除。多订阅一个指标就多一个监听器，`prerenderingchange` 是一次性事件，触发后这些监听器永久留在内存里。数量级很小（指标数量级），不构成实际问题，但这是一个可以对照的写法差异：同目录的 `lib/getVisibilityWatcher.ts` 就在 `prerenderingchange` 触发后调 `removeEventListener` 把自己的监听器移掉。

## `onTTFB` 的完整执行序列

```mermaid
sequenceDiagram
    participant S as 业务脚本
    participant T as onTTFB
    participant W as whenReady
    participant N as getNavigationEntry
    participant R as bindReporter
    S->>T: 调用 onTTFB(callback, opts)
    T->>T: initMetric('TTFB') 生成 id 与空 entries
    T->>R: bindReporter 闭包持有 metric
    T->>W: whenReady(...)
    alt document.prerendering
        W->>W: whenActivated 后递归
    else readyState !== complete
        W->>W: 监听 load 后递归
    else 已 complete
        W->>W: setTimeout(cb, 0)
    end
    W->>N: 取 navigation 条目
    N-->>W: 条目或 void
    alt 拿到合法条目
        W->>T: value = max(responseStart - activationStart, 0)
        T->>R: report(true)
        R-->>S: callback(metric)
        T->>T: onBFCacheRestore 注册
    else void
        W->>W: 静默结束
    end
```

序列里有两处位置需要注意。`initMetric` 和 `bindReporter` 在 `whenReady` 之外执行，也就是**调用即初始化**，与页面是否加载完无关。这样做的结果是 `metric.id` 在「调用 onTTFB 的时刻」生成，不是在上报时刻生成。如果业务代码在路由切换时重复调用 `onTTFB`，每次都会生成新的 id，这是设计意图（一次页面加载一个 id），但如果重复调用发生在同一次加载里，就会产生多个 id 指向同一个页面。

`report(true)` 的 `true` 是 `forceReport`。对 TTFB 来说这个参数不是可选的优化，是必需的：`metric.value` 可能合法地等于 0（预渲染激活晚于首字节的情形），而 `bindReporter` 内部的判断里有 `if (delta || prevValue === undefined)`，首次上报时 `prevValue` 是 `undefined`，能过；但如果不传 `forceReport`，外层 `if (forceReport || reportAllChanges)` 就直接挡掉了。

## bfcache 恢复后的二次上报

```typescript
onBFCacheRestore(() => {
    metric = initMetric('TTFB', 0)
    report = bindReporter(onReport, metric, TTFBThresholds, opts!.reportAllChanges)

    report(true)
})
```

这段代码在 `if (navigationEntry)` 内部，注释写明了原因：只有在初次加载成功上报过 `navigation` 条目之后，才处理 bfcache 恢复。如果首屏就没取到条目，bfcache 恢复时上报一个 0 反而制造了假数据。

`initMetric('TTFB', 0)` 的第二个参数把值直接定为 0。语义上是对的：从 bfcache 恢复的页面没有网络请求，首字节耗时按定义为 0。但这会带来一个统计口径问题：这些 0 会进入 TTFB 的样本池，把均值和中位数往下拉。

正确的处理方式不在采集端，在查询端：`initMetric` 里已经把 `navigationType` 写成了 `back-forward-cache`，聚合时应该按 `navigationType` 分组，或者把这类样本单独剔除。如果后端只看 `name = 'TTFB'` 就做 P75，bfcache 命中率高的应用会得到明显偏乐观的数字。

这是第二处值得记录的边界：采集端上报的 0 不是「错误数据」，是「需要按类型区分的数据」。

## 两处静默丢失与一处假设性风险

这一节集中列出这条链路上会导致数据消失、但不会报错的地方，另外记一处只存在于假想改造里的抛错风险。

第一处是 `getNavigationEntry` 返回 `void`。前面已经展开，`onTTFB` 没有 `else` 分支，脏数据直接导致指标缺失。

第二处是 `whenReady` 的 `load` 监听。如果页面永远不触发 `load`（长连接页面、被阻塞的第三方脚本、被 `beforeunload` 拦下的导航），`whenReady` 的回调永远不执行，TTFB 永远不上报。`onTTFB` 没有注册 `onHidden` 兜底，这一点与 `onFID` 不同，后者在页面隐藏时会 `takeRecords` 再 `disconnect`。

另有一处要单独说明，它不属于静默丢失。`onTTFB` 开头做了 `opts = opts || {}`，所以当前代码里 `opts` 不可能为空；但 bfcache 回调里用的是 `opts!.reportAllChanges`，这个非空断言经编译擦除后就是一次普通取值。只有把这份代码改造成延迟执行、又允许 `opts` 被重新赋值成 `undefined` 时，这里才会抛 `TypeError: Cannot read properties of undefined`，而且异常发生在事件回调里，不会被业务代码的 `try/catch` 捕获。这是设计上的余量不足，不是本篇实测的静默丢失。

两处静默丢失的共同特征是：不抛异常，不打日志，只在数据层面表现为「样本变少」。这类问题在监控系统里最难排查，因为监控本身没有监控自己。

## API 速览

| 函数 / 常量 | 文件 | 签名 | 作用 | 关键细节 |
|---|---|---|---|---|
| `onTTFB` | `onTTFB.ts` | `(onReport: (m: TTFBMetric) => void, opts?: ReportOpts) => void` | 采集 TTFB | 只在 load 之后取值，每次加载报一次 |
| `TTFBThresholds` | `onTTFB.ts` | `[number, number]` | 评级阈值 | `[800, 1800]`，严格大于判定 |
| `whenReady` | `onTTFB.ts` | `(cb: () => void) => void` | 模块内私有，等待可取值时机 | 三分支递归，预渲染优先 |
| `getNavigationEntry` | `lib/getNavigationEntry.ts` | `() => PerformanceNavigationTiming \| void` | 取导航条目并做合法性校验 | 两个条件同时成立才返回 |
| `getActivationStart` | `lib/getActivationStart.ts` | `() => number` | 取预渲染激活时刻 | `\|\| 0` 吞掉 undefined 与 0 |
| `whenActivated` | `lib/whenActivated.ts` | `(cb: () => void) => void` | 等预渲染结束 | 每次调用新增一个监听器，不移除 |
| `initMetric` | `lib/initMetric.ts` | `(name, value?) => Metric` | 构造指标对象 | 第二个参数可预置值 |
| `bindReporter` | `lib/bindReporter.ts` | `(cb, metric, thresholds, reportAllChanges?) => (force?) => void` | 生成上报器 | 闭包持有 `prevValue` |
| `onBFCacheRestore` | `lib/bfcache.ts` | `(cb: (e: PageTransitionEvent) => void) => void` | bfcache 恢复回调 | 判据是 `event.persisted` |

## Demo 简单示例

下面这段代码可以直接贴进浏览器控制台，复现 `onTTFB` 的核心逻辑：等待时机、校验条目、钳零、上报。

```javascript
function createTTFB(onReport, opts = {}) {
  const metric = {
    name: 'TTFB',
    value: -1,
    delta: 0,
    rating: 'good',
    id: 'v4-' + Date.now() + '-' + Math.floor(Math.random() * 9e12 + 1e12),
    navigationType: 'navigate',
    entries: [],
  };

  let prevValue;

  const rating = v => (v > 1800 ? 'poor' : v > 800 ? 'needs-improvement' : 'good');

  const report = force => {
    if (metric.value < 0) return;
    if (!force && !opts.reportAllChanges) return;
    const delta = metric.value - (prevValue || 0);
    if (delta || prevValue === undefined) {
      prevValue = metric.value;
      metric.delta = delta;
      metric.rating = rating(metric.value);
      onReport({ ...metric });
    }
  };

  const getEntry = () => {
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (nav && nav.responseStart > 0 && nav.responseStart < performance.now()) return nav;
  };

  const activationStart = () => {
    const nav = getEntry();
    return (nav && nav.activationStart) || 0;
  };

  const whenReady = cb => {
    if (document.prerendering) {
      addEventListener('prerenderingchange', () => whenReady(cb), true);
    } else if (document.readyState !== 'complete') {
      addEventListener('load', () => whenReady(cb), true);
    } else {
      setTimeout(cb, 0);
    }
  };

  whenReady(() => {
    const nav = getEntry();
    if (!nav) {
      console.warn('[ttfb] navigation entry rejected, nothing reported');
      return;
    }
    metric.value = Math.max(nav.responseStart - activationStart(), 0);
    metric.entries = [nav];
    report(true);

    addEventListener('pageshow', e => {
      if (!e.persisted) return;
      metric.value = 0;
      metric.navigationType = 'back-forward-cache';
      prevValue = undefined;
      report(true);
    }, true);
  });

  return metric;
}

createTTFB(m => console.table(m));
```

三个可以立刻验证的点。把 `getEntry` 里的 `responseStart < performance.now()` 删掉，构造一个 `performance.getEntriesByType` 被劫持、`responseStart` 填了未来时刻的页面，就能看到未来时间被当成真值上报（负数仍会被 `> 0` 挡住）。把 `whenReady` 的第三个分支改成直接 `cb()`，在 `loadEventEnd` 为 0 的环境里就能看到条目字段残缺。把 `report(true)` 改成 `report()` 且不开 `reportAllChanges`，在 TTFB 恰好为 0 的预渲染页面上就能看到不上报。

## 项目难点与解决方案

**难点一：取值时机与数据完整性耦合，无法用「轮询」解决。**

`whenReady` 的三分支递归本质是状态机：预渲染中、加载中、已加载。缺少任一分支都会导致某类页面永远不上报。解决方案不是加重试，而是把这三种状态显式列出，并且每次进入分支后重新判定状态（递归），而不是相信调用时刻的判断结果。

**难点二：脏数据的判据必须保守，且缺失要可见。**

`getNavigationEntry` 用两个条件筛掉了三类脏数据，代价是这部分浏览器没有 TTFB 样本。工程上的解法是把「缺失」也上报：在 `if (navigationEntry)` 的 `else` 分支里发一条极小的计数事件，字段只有 `{ name: 'TTFB', reason: 'entry-rejected' }`。这样数据平台能算出缺失率，而不是把缺失当成「浏览器不支持」。

**难点三：bfcache 的 0 值污染聚合口径。**

采集端按定义上报 0，查询端必须按 `navigationType` 切分。如果数据表只有 `(event_type, message)` 两列（本项目的建表脚本正是这种结构），`navigationType` 只能塞进 `message` 的 JSON 里，聚合时用 JSON 抽取函数过滤。这个约束会反过来影响建表决策，属于跨层设计问题。

**难点四：预渲染的时钟基准不一致。**

`responseStart`、`activationStart`、`performance.now()` 三个值必须在同一时间基准（time origin）上才能做减法。任何一处改用 `Date.now()` 都会让差值失去意义。项目里没有显式断言这件事，只能靠代码评审保证。

## 面试考点精讲

### 题目1：TTFB 为什么不能像 LCP 那样「观察到就上报」

**【标准答案】**
> 因为 TTFB 读的不是推送过来的条目快照，而是一个分阶段写入的既有对象。`PerformanceNavigationTiming` 在导航开始时就创建，字段随加载进程逐步补齐，脚本执行的那一刻读到的是残缺数据。

① **字段填充时序**：`responseStart` 在首字节到达时写入，`loadEventEnd` 要等 load 事件处理完才补写。`onTTFB.ts` 第 28 行的注释写明这个函数要等页面加载完成才调回调，目的就是让 navigation 条目的所有属性都已填充。

② **读取方式差异**：LCP 由 `PerformanceObserver` 推送，每个 `entry` 是已经定格的快照，读出来就是最终形态。TTFB 是 `performance.getEntriesByType('navigation')[0]` 直接取对象，对象还在被浏览器写，早读一步就拿到字段为 0 的残缺版本。`navigation` 类型的条目在规范里最多一条，所以不需要遍历。

③ **时机函数的三分支**：`whenReady` 先判 `document.prerendering`，再判 `document.readyState !== 'complete'`，最后才 `setTimeout(callback, 0)`。第三分支明明已经 `complete` 还要多让一个宏任务，是因为 `readyState` 是文档状态标志位，`loadEventEnd` 是时间线字段，两者不在同一个同步步骤落盘。

④ **代价**：等待必然推迟上报，页面永不触发 `load` 时（长连接页面、被阻塞的第三方脚本、被 `beforeunload` 拦下的导航）TTFB 永远不上报，`onTTFB` 也没有像 `onFID` 那样注册 `onHidden` 兜底。之所以仍选等待而不选轮询，是因为轮询拿到残缺条目的概率更高，脏数据比晚到更难在聚合端处理。

**【机制串联】**
脚本调用 `onTTFB` → `initMetric('TTFB')` 造对象并生成 `id` → `bindReporter` 闭包持有 `prevValue` → `whenReady` 三分支递归等到 `loadEventEnd` 之后 → `getNavigationEntry` 取条目 → 算值 → `report(true)` 强制上报。

**【场景延伸】**
- SDK 在 `load` 之后才异步加载。答：此时 `readyState` 已是 `complete`，直接命中第三分支，再让一个宏任务就能取值，不会多等一轮。
- 页面是预渲染页。答：命中第一分支，先挂到 `whenActivated`，`prerenderingchange` 触发后递归调自己重新判定，因为激活时页面往往还没 load 完。

**【追问】**
- `load` 监听为什么用捕获阶段。答：`load` 不冒泡，捕获阶段能保证比其它同样监听 `load` 的代码更早拿到控制权。
- 第三分支直接执行回调会怎样。答：可能拿到 `loadEventEnd` 为 0 的条目，上报出字段残缺的数据。

**【易错】** 以为 TTFB 好采是因为值早就有。值是早就定了，但承载它的对象没定稿，难点从算差值变成了什么时候读才不算早。

### 题目2：`getNavigationEntry` 里为什么两个条件都要判

**【标准答案】**
> 这两个条件构成一个白名单，各自挡一类脏数据：`responseStart > 0` 挡掉被抹零的条目，`responseStart < performance.now()` 挡掉时间戳落在未来的条目。少任何一条，就有一类数值合法但语义不成立的样本进来。

① **第一行的三重存在性检查**：`self.performance` 防的是极老的运行环境，`performance.getEntriesByType` 防的是只实现了部分 User Timing 的宿主，末尾 `[0]` 取数组首项。任何一环缺失，整条表达式就是假值，函数直接走到没有 `return` 的尾部。

② **第一条判据挡抹零**：部分浏览器出于隐私或安全策略不报真实值，直接填 0。不挡的话 TTFB 变成 0 毫秒，直方图里凭空多出一批极快样本，P75 被系统性拉低。

③ **第二条判据挡未来时间**：上游 issue 137、162、275 记了三类表现，填 0、返回负数、返回比当前页面时间还大的值。前两类（0 与负数）被 `> 0` 挡住，后一类只有和当前时钟比较才能识别，一旦漏过去就是几千毫秒的假慢页面，直接触发告警。

④ **时钟必须同基准**：`performance.now()` 是相对 time origin 的单调时钟，与 `responseStart` 同基准，可以直接比大小。之所以不能换成 `Date.now()`，是因为后者的量纲是绝对纪元毫秒，与 `responseStart` 差着几十年，判断恒为真，等于没判。

**【机制串联】**
`self.performance` 存在 → `getEntriesByType('navigation')` 存在 → 取 `[0]` → 判 `responseStart > 0` → 判 `responseStart < performance.now()` → 两条都过才返回条目，否则函数尾部自然返回 `void`。

**【场景延伸】**
- 只判 `responseStart > 0`。答：负数被挡了，但未来时间会通过，TTFB 出现几千毫秒的假慢样本。
- 只判 `responseStart < performance.now()`。答：0 值会通过，那批被抹零的浏览器上报 TTFB 为 0，看起来反而最快。

**【追问】**
- 返回类型为什么写 `PerformanceNavigationTiming | void` 而不是 `| undefined`。答：它声明的是可能什么都不返回，比返回一个可能为 `undefined` 的值更贴合实际行为。
- 判脏之后能不能回退到 `performance.timing`。答：代码里没做，回退会引入另一套已废弃字段的口径，宁可让样本缺失也不混两套时钟。

**【易错】** 把这两个条件当成重复保险。它们筛的是不同来源的脏数据，`> 0` 管下限，`< now()` 管上限，缺一条就漏一类。

### 题目3：`activationStart` 修正解决的是什么问题

**【标准答案】**
> 它把预渲染页面的起算点从后台渲染时刻挪到用户真正看到页面的时刻。不修正的话，后台预渲染 20 秒的页面会报出一条 80 毫秒的漂亮 TTFB，把用户真实等待完全掩盖。

① **字段的来源**：`activationStart` 是预渲染扩展里的字段，表示预渲染页面被激活的时刻，同样以 time origin 为基准。未做预渲染的页面拿不到这个值，`getActivationStart` 里 `(navEntry && navEntry.activationStart) || 0` 统一回退成 0，减法等于没做。

② **计算只有一行**：`metric.value = Math.max(navigationEntry.responseStart - getActivationStart(), 0)`。`responseStart` 记的是首字节到达时刻，减去激活时刻才是相对用户可见那一刻的首字节耗时。

③ **钳零的必要性**：如果预渲染页面先拿到 HTML，用户点开时才开始加载资源，激活时刻会晚于首字节时刻，差值是负数。`Math.max(..., 0)` 把它钳到 0，语义上这个页面的首字节在激活前就到了，耗时为 0 而不是负值。

④ **`|| 0` 的边界**：这个写法把 `undefined`、`0`、`NaN` 全归到 0，在 `activationStart` 上没问题，因为它的合法值只有不存在和一个正数。之所以不能照抄到业务时间戳字段，是因为那些字段的合法 0 与缺失 0 语义不同，`||` 会把合法的 0 当缺失处理。

**【机制串联】**
`whenReady` 放行 → `getNavigationEntry` 返回条目 → `getActivationStart` 内部再调一次 `getNavigationEntry` 取 `activationStart` → 相减 → `Math.max(..., 0)` 钳零 → 写入 `metric.value`。

**【场景延伸】**
- 页面没做预渲染。答：`activationStart` 为 `undefined`，`|| 0` 兜成 0，减法不改变原值。
- 跨浏览器对比 TTFB 数值。答：要先确认对方是否做了同样的修正，`activationStart` 是扩展字段，Navigation Timing 规范里没有 TTFB 必须非负这条规定。

**【追问】**
- 为什么 `getActivationStart` 要重新取一次条目，不复用调用方的。答：它是独立导出的工具函数，被多个指标复用，自己取才能脱离调用上下文自洽。
- 三个时间值能否有一个换成 `Date.now()`。答：不能，`responseStart`、`activationStart`、`performance.now()` 必须在 time origin 同一基准上才能做减法。

**【易错】** 把 `activationStart` 当成一个可选的优化项。预渲染站点上它是口径修正的必需品，漏掉就是把后台渲染时间当成用户等待时间。

### 题目4：`onTTFB` 里没有 `else` 分支，这是缺陷还是设计

**【标准答案】**
> 两边都成立：从「不制造脏数据」看是设计，从「数据完整性可观测」看是缺陷。它保证上报出去的每个 TTFB 都可信，代价是缺失部分完全不可见。

① **代码事实**：调用处只有 `if (navigationEntry)`，没有 `else`，取不到条目时不打日志、不计数、也不回退旧 API。于是这批浏览器上的 TTFB 指标整段缺失，平台侧看到的只是这个应用没上报，而不是这个浏览器不支持。

② **多数人答错的点**：认为没上报就说明浏览器不支持 TTFB。实际上 `getNavigationEntry` 返回 `void` 更常见的原因是 `responseStart` 被判为脏，浏览器是支持的，只是这一条数据不可信。

③ **聚合端的后果**：分母不可知。不同浏览器、不同版本的脏数据比例不一样，P75 会在不同端之间产生无法解释的偏差，而排查的人手里没有任何字段能区分是采集失败还是浏览器不采样。

④ **可行的修正**：在 `if` 的 `else` 分支发一条极小的计数事件，字段只有 `{ name: 'TTFB', reason: 'entry-rejected' }`，让数据平台能算出缺失率。之所以不直接把脏条目上报再打标记，是因为下游只要有一个地方按 `name` 聚合就会把脏值算进去，标记字段迟早被忽略。

**【机制串联】**
`whenReady` 放行 → `getNavigationEntry` 三重检查 → 判据不过 → 函数尾部返回 `void` → 调用处 `if` 为假 → 整段跳过，含 `onBFCacheRestore` 注册也一并跳过。

**【场景延伸】**
- 要做 SLA 承诺。答：必须补缺失率计数，否则分母少一块，达标与否无从判断。
- 只做趋势观察。答：可以接受缺失，但要在报表上标注样本量，避免把样本波动读成性能变化。

**【追问】**
- bfcache 回调为什么要写在 `if` 里。答：只有初次加载成功上报过条目才处理恢复，首屏就没取到条目时上报 0 反而是制造假数据。
- 缺失计数该走同一个 transport 还是单独通道。答：走同一个即可，但要有独立的事件名，混进 `TTFB` 的 `name` 会污染聚合。

**【易错】** 把「没数据」等同于「不支持」。这条链路上没数据的第一嫌疑是判据拒收，不是浏览器能力缺失。

## 验证与边界

- 三个分支都可以在 DevTools 里构造。`document.readyState` 在 `DOMContentLoaded` 与 `load` 之间的值可以直接打印；把脚本放到 `load` 之后执行可以进入第三个分支。
- 预渲染场景需要 Chrome 的 Speculation Rules API，构造一个 prerender 页面后观察 `document.prerendering` 从 `true` 变 `false`，同时对比 `responseStart` 与 `activationStart` 的差值。
- bfcache 场景用 DevTools 的 Application 面板确认页面进入 bfcache，前进后退后 `pageshow` 事件的 `persisted` 为 `true`，此时第二次上报的 `value` 为 0、`navigationType` 为 `back-forward-cache`。
- 与规范的差异需要明确标注：`activationStart` 属于预渲染扩展里的字段，`Math.max(..., 0)` 的钳零是上游实现的口径约定，Navigation Timing 规范里没有「TTFB 必须非负」这条规定。跨浏览器对比数值时要先确认对方是否做了同样的修正。
- 本篇涉及的源码目录源自 Google 的 web-vitals 实现，文件头保留 Apache-2.0 许可。项目在此基础上接入了自己的指标类型与传输层，`onTTFB` 的 `TTFBThresholds` 与上游一致，未做本地化调整。

## 参考文档

**标准 API**

- Navigation Timing Level 2：https://www.w3.org/TR/navigation-timing-2/
- `PerformanceNavigationTiming`：https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceNavigationTiming
- `PerformanceResourceTiming.responseStart`：https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming/responseStart
- High Resolution Time：https://www.w3.org/TR/hr-time-3/
- `Document.prerendering`：https://developer.mozilla.org/en-US/docs/Web/API/Document/prerendering

**第三方库**

- `web-vitals` 源码与说明：https://github.com/GoogleChrome/web-vitals
- `web-vitals` 指标定义：https://web.dev/articles/vitals

**验证工具链**

- Chrome DevTools Performance 面板：https://developer.chrome.com/docs/devtools/performance/
- Chrome 预渲染调试说明：https://developer.chrome.com/docs/web-platform/prerender-pages

## 总结

TTFB 的采集只有一行计算，剩下的全是时机与校验。`whenReady` 用三分支递归保证「读到的是填充完的条目」，`getNavigationEntry` 用两个条件拒绝「数值合法但语义不成立」的脏数据，`Math.max(..., 0)` 把预渲染场景的时钟基准拉回用户视角。

静默丢失也都在这一层：条目被拒时没有 `else`，页面不触发 `load` 时没有兜底。另有一处不属于静默丢失的风险——`opts!` 的非空断言只在代码被改造成延迟执行时才会抛；而 bfcache 的 0 值需要查询端按 `navigationType` 过滤。它们不影响「指标算得对不对」，只影响「样本全不全」，而后者往往才是数据平台争论的焦点。

改这一层的风险点很集中：任何改动 `whenReady` 分支顺序或者放宽 `getNavigationEntry` 判据的操作，都会同时改变数据口径与样本量，验证时必须两条一起看。
