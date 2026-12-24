# 深入前端: 监控平台-observe的能力探测与降级边界

> 读 `lib/observe.ts`、`lib/whenIdle.ts`、`lib/runOnce.ts`、`lib/polyfills/interactionCountPolyfill.ts`：为什么每个指标都要经过同一个观察器工厂、`supportedEntryTypes` 探不到时发生什么、`Promise.resolve()` 那一行在绕开哪个浏览器的 bug、`whenIdle` 为什么要把空闲回调与页面隐藏事件放在一起竞速，以及这套降级体系最终在生产上表现成什么样。

## 纲要

- 问题背景：六个指标、六个浏览器、六套支持矩阵
- `observe` 的四层保护与三层返回值
- `supportedEntryTypes` 的判定边界
  - 为什么用 `includes` 而不是 `in`
  - 探不到时的静默降级
- `buffered: true` 与「脚本加载前的条目」
- `Object.assign` 的参数合并顺序
- `Promise.resolve().then()` 在绕开什么
- `try/catch` 的捕错范围
- 降级链上的三层：能力探测、polyfill、静默放弃
- `whenIdle` 的四个设计决策
  - `requestIdleCallback` 的降级到 `setTimeout`
  - `runOnce` 与两条触发路径的竞速
  - 隐藏时立即执行
  - 返回的 `handle` 为什么没人用
- `interactionCountPolyfill` 的 7 倍估算
- 各指标的降级矩阵
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：六个指标、六个浏览器、六套支持矩阵

这套 SDK 要采集六个指标，每个指标依赖不同的浏览器能力：TTFB 依赖 Navigation Timing，FID 依赖 `first-input` 条目（有 polyfill），INP 依赖 `interactionId`（无 polyfill），CLS 依赖 `layout-shift`，LCP 依赖 `largest-contentful-paint`，FCP 依赖 `paint`。

这些能力的落地时间相差好几年。如果每个指标各写一套探测代码，六处实现会出现六种判断风格，出错概率成倍上升。

`observe.ts` 的作用就是把这件事收口：所有需要 `PerformanceObserver` 的指标都必须经过它，探测逻辑只写一遍。它的签名看起来只是一个工厂：

```typescript
export const observe = <K extends keyof PerformanceEntryMap>(
    type: K,
    callback: (entries: PerformanceEntryMap[K]) => void,
    opts?: PerformanceObserverInit
): PerformanceObserver | undefined
```

返回值是 `PerformanceObserver | undefined`。这个 `undefined` 就是降级的信号，调用方拿到它之后能做的事实上只有一件事：这个指标在当前浏览器上采不了。

## `observe` 的四层保护与三层返回值

```typescript
try {
    if (PerformanceObserver.supportedEntryTypes.includes(type)) {
        const po = new PerformanceObserver(list => {
            Promise.resolve().then(() => {
                callback(list.getEntries() as PerformanceEntryMap[K])
            })
        })
        po.observe(Object.assign({ type, buffered: true }, opts || {}) as PerformanceObserverInit)
        return po
    }
} catch (e) {
    // Do nothing.
}
return
```

四层保护依次是：`try/catch` 包住整体、`supportedEntryTypes.includes` 做能力探测、`Promise.resolve().then` 做回调时序修正、`po.observe` 的参数兜底。

返回值有三条路径，全部收敛到 `undefined` 或 `PerformanceObserver`：

| 路径 | 触发条件 | 返回 |
|---|---|---|
| 正常 | 类型在 `supportedEntryTypes` 中且 `observe` 未抛错 | 观察器实例 |
| 能力不足 | `supportedEntryTypes` 不含该类型 | `undefined`（跳过 if） |
| 运行时异常 | `new PerformanceObserver` 或 `observe` 抛错 | `undefined`（被 catch 吞掉） |

三条路径对外完全不可区分。这是一个刻意的取舍：监控 SDK 不能因为采集失败而打断业务，代价是排查降级原因时没有日志可看。

## `supportedEntryTypes` 的判定边界

### 为什么用 `includes` 而不是 `in`

`PerformanceObserver.supportedEntryTypes` 是一个字符串数组，列出当前宿主支持的条目类型。判断某类型是否支持，直觉写法是 `type in PerformanceObserver.supportedEntryTypes`，但 `in` 对数组判断的是索引是否存在，`'first-input' in [...]` 恒为 `false`。

用 `includes` 才是按值匹配。这个细节在真实项目里出过错，属于「看起来对、跑起来全错」的类型。

`supportedEntryTypes` 本身也可能不存在。极老的宿主上 `PerformanceObserver` 是 `undefined`，访问 `.supportedEntryTypes` 直接抛 `TypeError`，被外层 `try/catch` 吞掉，返回 `undefined`。所以这个函数不需要额外的存在性判断，`try/catch` 已经覆盖了。

### 探不到时的静默降级

这是本篇最需要盯住的行为。`observe` 探不到类型时**不抛错、不警告、不降级到替代 API**，只返回 `undefined`。

调用方怎么处理这个 `undefined`，决定了数据缺失的表现形式：

```typescript
// onFID
const po = observe('first-input', handleEntries)
report = bindReporter(onReport, metric, FIDThresholds, opts!.reportAllChanges)
if (po) {
    onHidden(runOnce(() => {
        handleEntries(po.takeRecords() as FIDMetric['entries'])
        po.disconnect()
    }))
    // ...
}
```

`onFID` 的写法是「先建 reporter，再判 `po`」。观察器拿不到时，`report` 已经创建好了，但永远不会被调用，指标对象存在、`value` 保持 `-1`、不上报。

```typescript
// onINP
const po = observe('event', handleEntries, { durationThreshold: ... })
report = bindReporter(onReport, metric, INPThresholds, opts!.reportAllChanges)
if (po) {
    po.observe({ type: 'first-input', buffered: true })
    onHidden(() => { ... })
    onBFCacheRestore(() => { ... })
}
```

`onINP` 更彻底：`if (po)` 里面不只是收尾逻辑，连 bfcache 恢复的重建都包在里面。观察器拿不到时，整个 INP 生命周期不存在。

两种写法都没有向上层报告「这个指标在当前环境不可用」。数据平台看到的现象是「某浏览器的 INP 样本占比明显偏低」，而不是「某浏览器不支持 INP」。

## `buffered: true` 与「脚本加载前的条目」

`po.observe` 的参数里 `buffered: true` 是硬编码的：

```typescript
Object.assign({ type, buffered: true }, opts || {})
```

这个选项的作用是：订阅时把**观察器创建之前已经产生的条目**也一并派发过来。

监控 SDK 通常不是页面的第一个脚本。业务代码、框架运行时、第三方库都在它前面执行。这段时间里已经发生的 `paint`、`layout-shift`、`largest-contentful-paint` 条目，如果没有 `buffered: true`，就永远拿不到。

对 FCP 来说这是致命的：FCP 条目在首次绘制时就产生了，SDK 加载时早就过去了。没有 buffer，FCP 采集率会接近零。

LCP 同理，`largest-contentful-paint` 条目从页面开始渲染就在产生，SDK 拿到的第一批必须是缓冲区里的历史条目。

`buffered` 也有边界。缓冲区大小由浏览器决定，条目太多时早期的会被丢弃。这个上限没有标准规定，不同浏览器行为不同，所以「SDK 加载得越晚，指标越可能缺失」是一条无法通过代码消除的规律，只能通过把 SDK 尽量前置来缓解。

## `Object.assign` 的参数合并顺序

```typescript
Object.assign({ type, buffered: true }, opts || {})
```

第一个参数是默认值，第二个参数是调用方传入的选项，后者覆盖前者。

这个顺序有两个后果。

第一，调用方可以覆盖 `buffered`。`onINP` 里那行 `po.observe({ type: 'first-input', buffered: true })` 是直接调用实例方法，不走 `observe` 工厂，所以不受这个合并影响。

第二，调用方可以重复传 `type`。`interactionCountPolyfill` 就是这么写的：

```typescript
po = observe('event', updateEstimate, {
    type: 'event',
    buffered: true,
    durationThreshold: 0,
} as PerformanceObserverInit)
```

`type` 在第一个参数里已经有了，这里又传一遍，合并后值相同，属于冗余但无害。冗余的原因是这个调用点需要把 `durationThreshold` 设为 0（收集所有事件条目，用于估算交互总数），而 `PerformanceObserverInit` 的类型里没有 `durationThreshold`，只能整体断言。

这里还藏着 `Object.assign` 的一个真实风险：`opts` 是原样合并的，如果调用方传的是 `entryTypes` 而不是 `type`，最终 init 里就同时含 `type` 与 `entryTypes`，而 `observe()` 不允许这两个参数同时出现，会直接抛 `TypeError: An observe() call must not include both entryTypes and type arguments.`。这个异常被外层 `catch` 吞掉，函数返回 `undefined`，表现为该指标静默不可用，和「类型不支持」在外部看起来一模一样。所以 `opts` 只适合传 `buffered`、`durationThreshold` 这类补充项，不能传 `entryTypes`；真要按数组订阅，得绕过这个工厂直接 `new PerformanceObserver`。

这个断言是必须在的：`durationThreshold` 属于 Event Timing 对 `PerformanceObserverInit` 的扩展，TS 的标准 lib 里没有它。项目的 `types.ts` 里用 `declare global` 补过这个字段，但 polyfill 这里仍然写了断言，两处并存。

## `Promise.resolve().then()` 在绕开什么

```typescript
const po = new PerformanceObserver(list => {
    Promise.resolve().then(() => {
        callback(list.getEntries() as PerformanceEntryMap[K])
    })
})
```

注释给了原因：Safari 的某个版本会在同一个任务里同步调用回调，而不是在独立任务里。这违反了 `PerformanceObserver` 的规范语义。

为什么同步调用是问题？因为性能条目是分批生成的。一次布局可能产生多个 `layout-shift` 条目，一次交互可能产生多个 `event` 条目。如果回调同步执行，`list.getEntries()` 只能拿到当前这一批里已经就绪的部分，同一帧里后续生成的条目还看不到。

用微任务延后一个 tick，让同步阶段的所有条目都进队列，`getEntries()` 一次拿全。

这里用 `Promise.resolve().then()` 而不是 `setTimeout(cb, 0)`，是因为微任务在当前任务结束后立即执行，延迟最小。用宏任务会引入额外的调度间隙，对 INP 这种「交互后就等下一次绘制」的指标来说，延迟会直接影响数值准确性。

微任务也不是万能的。`onINP` 的 `handleEntries` 内部还套了一层 `whenIdle`，注释说明理由：需要等「交互到下一次绘制之间」的所有事件条目都派发完。微任务只解决同步调用的问题，解决不了「条目还没生成」的问题，后者只能靠等空闲。

## `try/catch` 的捕错范围

`try` 块包住了从 `supportedEntryTypes` 到 `po.observe` 的全部同步代码。能捕到的异常有三类：

- `PerformanceObserver` 未定义，访问 `.supportedEntryTypes` 抛 `TypeError`。
- `supportedEntryTypes` 是 `undefined`，`.includes` 抛 `TypeError`。
- `po.observe` 的参数非法，抛 `TypeError` 或 `DOMException`。

捕不到的是异步异常：`callback` 内部抛的错发生在微任务或后续任务里，与这个 `try/catch` 无关。`callback` 里如果有 bug，错误会冒泡到 `window.onerror`，被错误采集模块捕获，表现为「采集代码自己报错」。

这个边界值得记住：`try/catch` 保护的是「订阅动作」，不保护「回调逻辑」。所以 `handleEntries` 这类函数内部应该自己做好防御，不能指望外层兜底。

## 降级链上的三层：能力探测、polyfill、静默放弃

```mermaid
flowchart TD
    A[指标初始化] --> B{"原生 API 是否存在"}
    B -- 是 --> C[observe 订阅]
    B -- 否 --> D{"是否有 polyfill"}
    D -- 有 --> E[挂事件监听自行构造条目]
    D -- 无 --> F["返回 undefined 静默放弃"]
    C --> G{"supportedEntryTypes 含该类型"}
    G -- 是 --> H[正常采集]
    G -- 否 --> F
    E --> I[归一成 PerformanceEntry 形状]
    I --> H
    F --> J["metric.value 保持 -1<br/>不上报、无日志"]
```

三个层次对应三种不同的代码位置：

第一层是能力探测，在 `observe` 内部，判断标准是 `supportedEntryTypes`。
第二层是 polyfill，在指标文件内部显式调用，判断标准各指标自己定。FID 有 `firstInputPolyfill`，INP 的 `interactionCount` 有 `interactionCountPolyfill`，其余指标没有。
第三层是静默放弃，表现为 `if (po)` 判断失败后什么都不做。

这三层不是统一抽象的，每个指标的降级路径都不一样。INP 在入口处还有一道独立门控：

```typescript
if (!('PerformanceEventTiming' in self && 'interactionId' in PerformanceEventTiming.prototype)) {
    return
}
```

这道门控在 `observe` 之前，连 `initMetric` 都不执行。它判断的是 `interactionId` 这个属性，而不是 `supportedEntryTypes`。因为 `supportedEntryTypes` 含 `event` 不等于支持 INP，`interactionId` 是另一个维度。

这说明「能力探测」不是一件事，是若干件事。`observe` 只探条目类型，探不了条目上的字段。

## `whenIdle` 的四个设计决策

```typescript
export const whenIdle = (cb: () => void): number => {
    const rIC = self.requestIdleCallback || self.setTimeout

    let handle = -1
    cb = runOnce(cb)
    if (document.visibilityState === 'hidden') {
        cb()
    } else {
        handle = rIC(cb)
        onHidden(cb)
    }
    return handle
}
```

### `requestIdleCallback` 降级到 `setTimeout`

`self.requestIdleCallback || self.setTimeout` 这一行处理 Safari 长期不支持 `requestIdleCallback` 的问题。

两个 API 的语义差异很大：`requestIdleCallback` 会等到浏览器空闲才执行，可能延迟几百毫秒；`setTimeout(cb)` 不带延迟参数时是「尽快执行」，实际上是一个宏任务。

降级之后 `whenIdle` 的语义从「空闲时执行」变成「下一轮任务执行」。对 INP 来说这会让处理提前，可能拿不到完整的事件条目；对 CLS 来说影响不大。所以这个降级不是等价的，是一致性上的妥协。

更严谨的降级是 `setTimeout(cb, 0)` 或 `setTimeout(cb, 100)`，但项目里直接用了 `self.setTimeout`，调用时没有第二个参数。这是一个可以改进的点，代价是 Safari 上的 INP 数值可能略偏小。

### `runOnce` 与两条触发路径的竞速

`cb = runOnce(cb)` 之后，同一个回调被两条路径引用：空闲回调，和页面隐藏事件。谁先触发谁执行，另一条路径进来时 `called` 已经是 `true`，直接返回。

`runOnce` 的实现只有 8 行，用闭包变量做标记：

```typescript
export const runOnce = (cb: () => void) => {
    let called = false
    return () => {
        if (!called) {
            cb()
            called = true
        }
    }
}
```

注意 `called = true` 在 `cb()` 之后。如果 `cb` 抛错，`called` 不会被置位，下次调用还会再执行一遍。代码本身无法确定作者意图，但客观效果是回调抛错会重试；按「只执行一次」的字面语义，写在 `cb()` 之前更稳。

### 隐藏时立即执行

`document.visibilityState === 'hidden'` 时直接同步调用 `cb()`，不排空闲回调。

原因是页面隐藏后浏览器会大幅节流定时器和空闲回调，排进去的任务可能几秒甚至几分钟后才执行，而这时数据早就该发了。同步执行是唯一能保证「隐藏前把话说完」的方式。

### 返回的 `handle` 为什么没人用

函数返回 `handle`，语义上应该可以用 `cancelIdleCallback(handle)` 取消。项目里三处调用 `whenIdle` 的地方都没有接收返回值，也没有取消逻辑。

不取消的后果是：如果调用方在 `whenIdle` 之后立刻想放弃这次处理，没有手段。实际上所有调用点都是「排进去就一定要执行」，所以没有取消需求。返回 `handle` 更像是照抄上游 API 的形状，不是当前设计的必需品。

## `interactionCountPolyfill` 的 7 倍估算

```typescript
interactionCountEstimate = maxKnownInteractionId ? (maxKnownInteractionId - minKnownInteractionId) / 7 + 1 : 0
```

`interactionId` 是浏览器分配的单调递增整数，但**不连续**：Chrome 里相邻两次交互的 `interactionId` 差值是 7 的倍数。所以「已知最大 id 与最小 id 之间有多少次交互」可以按 `(max - min) / 7 + 1` 估算。

这个 7 是浏览器实现细节，不是规范。规范只说 `interactionId` 非零且唯一，没说连续或等差。所以这个 polyfill 在 Chrome 上准，在别的实现上可能不准。

`initInteractionCountPolyfill` 的入口判断：

```typescript
if ('interactionCount' in performance || po) return
po = observe('event', updateEstimate, { type: 'event', buffered: true, durationThreshold: 0 } as PerformanceObserverInit)
```

三个条件：原生支持则不启动、已经启动过则不重复、否则启动。第三个参数 `durationThreshold: 0` 是关键：默认阈值 40 会漏掉大量短交互，估算交互总数必须收全。

`getInteractionCount` 的返回也做了切换：

```typescript
return po ? interactionCountEstimate : performance.interactionCount || 0
```

用 `po` 是否存在来判断走哪条路，而不是再判一次原生能力。这依赖「`po` 只在 polyfill 启动时被赋值」这个前提，一旦有人手动给 `po` 赋值就会错。这类「用一个变量的存在性表达三种状态」的写法在小型模块里常见，代价是可读性。

## 各指标的降级矩阵

| 指标 | 依赖的能力 | 探测位置 | 无能力时 |
|---|---|---|---|
| TTFB | `navigation` 条目 | `getNavigationEntry` 自校验 | 静默缺失 |
| FCP | `paint` 条目 | `observe` | 静默缺失 |
| LCP | `largest-contentful-paint` | `observe` | 静默缺失 |
| CLS | `layout-shift` | `observe` | 静默缺失 |
| FID | `first-input` | `observe` 加 polyfill | 走 polyfill，无条目则缺失 |
| INP | `event` 加 `interactionId` | 入口门控加 `observe` | 直接 `return`，不创建指标 |

TTFB 那一行值得单独看：它不走 `observe`，能力探测写在 `getNavigationEntry` 里，判据是「`responseStart` 是否合法」而不是「条目类型是否支持」。所以 TTFB 的降级原因和其余五个指标完全不同：其余是「浏览器不支持」，TTFB 是「浏览器支持但这一条数据不可信」。

这个差异对排查很关键。看到 TTFB 缺失，第一反应应该是查 `responseStart` 的分布，不是查浏览器版本。

## API 速览

| 函数 | 文件 | 签名 | 作用 | 关键细节 |
|---|---|---|---|---|
| `observe` | `lib/observe.ts` | `<K>(type: K, cb: (entries) => void, opts?) => PerformanceObserver \| undefined` | 观察器工厂 | 三层返回值收敛到 undefined |
| `whenIdle` | `lib/whenIdle.ts` | `(cb: () => void) => number` | 空闲或隐藏时执行 | 返回 handle 但无人取消 |
| `runOnce` | `lib/runOnce.ts` | `(cb: () => void) => () => void` | 只执行一次 | 标记在 cb 之后置位 |
| `doubleRAF` | `lib/doubleRAF.ts` | `(cb: () => unknown) => void` | 双帧后执行 | 用于确保渲染完成 |
| `initInteractionCountPolyfill` | `lib/polyfills/interactionCountPolyfill.ts` | `() => void` | 启动交互计数估算 | 原生支持则跳过 |
| `getInteractionCount` | `lib/polyfills/interactionCountPolyfill.ts` | `() => number` | 取交互总数 | 按 `po` 存在与否切换 |
| `onHidden` | `lib/onHidden.ts` | `(cb: () => void) => void` | 隐藏回调 | 只处理 hidden |
| `PerformanceEntryMap` | `lib/observe.ts` | `interface` | 类型到条目数组的映射 | 八个键，缺 `element` 等 |

## Demo 简单示例

下面这段代码复现 `observe` 的探测与降级，以及 `whenIdle` 的竞速逻辑，可以直接在控制台运行。

```javascript
function observe(type, callback, opts) {
  try {
    if (PerformanceObserver.supportedEntryTypes.includes(type)) {
      const po = new PerformanceObserver(list => {
        Promise.resolve().then(() => callback(list.getEntries()));
      });
      po.observe(Object.assign({ type, buffered: true }, opts || {}));
      return po;
    }
  } catch (e) {
    console.warn('[observe] fallback to undefined:', e && e.message);
  }
}

function runOnce(cb) {
  let called = false;
  return () => {
    if (!called) {
      cb();
      called = true;
    }
  };
}

function whenIdle(cb) {
  const rIC = self.requestIdleCallback || (fn => setTimeout(fn, 0));
  cb = runOnce(cb);
  let handle = -1;
  if (document.visibilityState === 'hidden') {
    cb();
  } else {
    handle = rIC(cb);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') cb();
    });
  }
  return handle;
}

const supported = ['paint', 'layout-shift', 'largest-contentful-paint', 'event', 'first-input', 'navigation'];
supported.forEach(t => {
  const po = observe(t, entries => {
    console.log(t, 'entries:', entries.length, 'first:', entries[0] && entries[0].startTime);
  });
  console.log(t, 'supported =', !!po);
});

let count = 0;
whenIdle(() => {
  count += 1;
  console.log('idle 回调执行第', count, '次');
});
```

三个可以动手验证的点。把 `includes` 改成 `in`，所有类型都会输出 `supported = false`。把 `Promise.resolve().then` 去掉，在 Safari 上对比同一帧多个条目的可见数量。把 `runOnce` 去掉，然后点击页面再切走标签页，会看到 `idle 回调` 执行两次。

## 项目难点与解决方案

**难点一：降级不可观测。**

`observe` 的三条返回路径对外都是 `undefined`，`if (po)` 里没有 `else`。要定位「为什么这个浏览器没有 INP 数据」，只能靠外部信息（浏览器版本、`supportedEntryTypes` 打印），SDK 本身不提供线索。解决方案是加一条极轻的诊断事件，只在 `undefined` 分支发一次，字段包含 `type` 与 `supportedEntryTypes` 的哈希。这会增加一点带宽，但把「静默缺失」变成「可查询的缺失」。

**难点二：`buffered` 的容量上限不可控。**

不同浏览器对性能条目缓冲区的容量策略不同，SDK 加载越晚，能拿到的历史条目越少。代码层面无法解决，只能把 SDK 尽量前置，或者接受「晚加载的页面指标覆盖率低」这个事实并在报表里标注。

**难点三：`whenIdle` 的降级不等价。**

`requestIdleCallback` 缺失时降级到 `setTimeout`（无延迟），语义从「空闲」变成「下一任务」。对 INP 会影响取到的条目完整性，对 CLS 影响很小。如果不接受这个偏差，应该降级到 `setTimeout(cb, 100)`，但那会引入额外延迟，需要按指标分别评估。

**难点四：`runOnce` 的置位顺序。**

`cb()` 在 `called = true` 之前执行，回调抛错会导致下次重复执行。在 `whenIdle` 里这不会造成严重后果（最多多处理一次条目），但在 `onFID` 的 `onHidden` 收尾里，重复执行会二次调用 `po.takeRecords()` 与 `po.disconnect()`。观察器断开后 `takeRecords` 返回空数组，不会重复上报，所以当前代码是安全的；如果把这段逻辑复用到别处，要记得这个前提。

## 面试考点精讲

### 题目1：`observe` 为什么返回 `undefined` 而不是抛错

**【标准答案】**
> 因为采集失败不能影响业务。能力不足与运行时异常都被吞掉，统一收敛成 `undefined`，调用方拿到这个值只做一件事，就是放弃这个指标。

① **四层保护的结构**：外层 `try/catch` 包住全部同步代码，里面先判 `PerformanceObserver.supportedEntryTypes.includes(type)`，再 `new PerformanceObserver`，再 `po.observe(...)`，最后 `return po`。任何一步失败都走到函数尾部那个没有值的 `return`。

② **三条返回路径对外不可区分**：正常路径返回观察器实例；`supportedEntryTypes` 不含该类型时跳过 `if`，自然返回 `undefined`；构造或 `observe` 抛错时被 `catch` 吞掉，同样返回 `undefined`。注释只有一句 Do nothing，没有日志也没有计数器。

③ **调用方的处理方式**：`onFID` 与 `onINP` 都是先建 `report` 再判 `if (po)`，观察器拿不到时 `metric` 对象已经存在、`value` 保持 `-1`、永远不会被上报。`onINP` 更彻底，连 `onBFCacheRestore` 的重建都写在 `if (po)` 里面，观察器缺失时整个 INP 生命周期不存在。

④ **代价与取舍**：代价是排查降级原因时没有线索，平台侧只能看到某浏览器样本占比偏低，看不到不支持三个字。之所以仍选吞错而不是抛出，是因为 SDK 运行在业务页面里，一个采集异常冒到 `window.onerror` 会被错误采集模块记成业务报错，等于监控自己制造故障。要补可观测性，正确做法是在 `undefined` 分支发一条只含 `type` 的极轻事件，而不是改成抛错。

**【机制串联】**
指标初始化 → 调 `observe(type, cb, opts)` → `try` 内判 `supportedEntryTypes.includes` → 通过则建实例、`observe`、返回 → 任一环失败落到 `catch` → 函数尾部 `return` 空值 → 调用方 `if (po)` 为假 → 整段采集逻辑跳过。

**【场景延伸】**
- 线上发现某浏览器 INP 样本异常少。答：先打 `PerformanceObserver.supportedEntryTypes` 对比，不要先怀疑上报链路，`observe` 静默返回 `undefined` 是首要嫌疑。
- 想在不改约定的前提下让降级可见。答：在 `undefined` 分支加一条 `{ type, reason: 'unsupported' }` 的计数事件，返回值语义保持不变。

**【追问】**
- 为什么 `supportedEntryTypes` 不存在时不用额外判空。答：访问不到会抛 `TypeError`，外层 `try/catch` 已经覆盖，多写一层是冗余。
- 这个 `try/catch` 能捕获回调里的错误吗。答：不能，回调在微任务里执行，与同步的 `try` 无关，`handleEntries` 必须自己防御。

**【易错】** 以为 `undefined` 只有一种原因。它同时代表不支持、构造失败、参数非法三种情况，对外完全等价是刻意的设计而不是疏漏。

### 题目2：`buffered: true` 解决什么问题，边界在哪

**【标准答案】**
> 它让观察器在订阅时把创建之前已经产生的条目一并派发过来。监控 SDK 通常不是页面第一个脚本，没有这个选项，SDK 加载前发生的绘制与偏移条目就永远拿不到。

① **参数的写法**：`po.observe(Object.assign({ type, buffered: true }, opts || {}))`，`buffered` 是硬编码的默认值，`opts` 在后、可以覆盖它。也就是说默认开启，只有调用方显式传 `false` 才会关掉。

② **对 FCP 是必需品**：`paint` 条目在首次绘制那一刻就产生了，SDK 加载时早就过去。关掉 `buffered` 后 FCP 采集率接近零，不是变慢，是几乎采不到。LCP 同理，`largest-contentful-paint` 从页面开始渲染就持续产生，SDK 拿到的第一批必须是缓冲区里的历史条目。

③ **容量边界由浏览器定**：缓冲区大小没有标准规定，条目太多时早期条目会被丢弃，不同浏览器行为不同。所以 SDK 加载得越晚，指标越可能缺失，这条规律无法用代码消除，只能靠把 SDK 尽量前置来缓解。

④ **为什么不改成主动补采**：看起来可以等 SDK 就绪后再 `getEntriesByType` 捞一遍历史，但 `getEntriesByType` 只保留有限条目且不含增量语义，拿不到观察器的派发顺序与 `takeRecords` 收尾能力。之所以仍以 `buffered` 为主路径，是因为它是唯一能同时保留历史条目与实时订阅的机制。

**【机制串联】**
`observe` 通过能力探测 → `new PerformanceObserver` 建实例 → `po.observe` 带 `buffered: true` 订阅 → 浏览器把缓冲区里的历史条目与后续新条目一并派发 → 回调里 `list.getEntries()` 拿到整批 → 微任务延后交给业务回调。

**【场景延伸】**
- SDK 放在 `defer` 脚本里而不是内联在 head。答：执行时机推到解析完成后，缓冲区里更早期的条目可能已被挤掉，FCP 采集率会下降，能采到的 LCP 值也会偏大。
- 调用方显式传 `buffered: false`。答：`Object.assign` 里后者的同名键覆盖前者，历史条目全部拿不到，只剩订阅之后新产生的那些。

**【追问】**
- `buffered` 和 `durationThreshold` 为什么要靠类型断言传。答：`durationThreshold` 属于 Event Timing 对 `PerformanceObserverInit` 的扩展，标准 lib 里没有这个字段。
- 长页面里早期条目被挤掉怎么办。答：代码层无法恢复，只能把 SDK 前置，或者在报表里标注覆盖率随加载时机衰减。

**【易错】** 把 `buffered` 理解成性能优化开关。它是数据完整性的前提，关掉之后不是变慢，是这类指标基本采不到。

### 题目3：`Promise.resolve().then()` 那一行在绕开什么

**【标准答案】**
> 绕开某些 Safari 版本在同一任务里同步调用观察器回调的实现偏差。微任务延后一个 tick，让同一帧里陆续生成的条目全部进队列，`getEntries()` 一次拿全。

① **规范语义与实现偏差**：`PerformanceObserver` 的回调应该在独立任务里执行，但 Safari 的某个版本在同一次任务中同步调用。同步执行时 `list.getEntries()` 只能看到已经就绪的那部分条目。

② **为什么同步会丢条目**：性能条目是分批生成的。一次布局可能产生多个 `layout-shift`，一次交互可能产生多个 `event`。同步回调跑在生成过程中，后面的条目还没进队列，自然读不到。

③ **为什么用微任务不用宏任务**：`Promise.resolve().then()` 在当前任务结束后立即执行，延迟最小。换成 `setTimeout(cb, 0)` 会引入额外的调度间隙，对 INP 这种要贴着交互与下一次绘制算的指标，延迟直接影响数值准确性。

④ **微任务解决不了的部分**：`onINP` 的 `handleEntries` 内部还套了一层 `whenIdle`。微任务只解决同步调用，解决不了条目还没生成，后者只能等空闲。之所以要分两层，是因为两个问题的触发时机不同，一个是调度错误，一个是数据未就绪，合成一层会互相拖累。

**【机制串联】**
浏览器派发条目 → 观察器回调触发 → `Promise.resolve().then` 把 `callback` 推入微任务队列 → 当前同步阶段剩余条目全部落队列 → 微任务执行 → `list.getEntries()` 取回整批 → 交给 `handleEntries` → 内部再用 `whenIdle` 等一轮空闲。

**【场景延伸】**
- 去掉这一行在 Chrome 上跑。答：多数情况看不出差异，Chrome 本来就按规范在独立任务里回调，问题只在实现有偏差的宿主上暴露。
- 页面高频交互、同一帧多个 `event` 条目。答：这正是这行代码的靶点，同步回调会少拿条目，INP 的 P98 估算会偏低。

**【追问】**
- 微任务里抛错会被 `observe` 的 `try/catch` 捕获吗。答：不会，`try` 只包同步代码，微任务异常走全局错误通道。
- 为什么不能直接用 `queueMicrotask`。答：可以，效果等价，项目选 `Promise` 是为了兼容更老的宿主，不需要额外探测。

**【易错】** 以为这行是为了性能优化。它修正的是回调时序正确性，去掉之后表现为条目数量偏少，而不是变慢。

### 题目4：`whenIdle` 里 `cb = runOnce(cb)` 之后为什么还要 `onHidden(cb)`

**【标准答案】**
> 因为这是两条独立的主路径在竞速，不是一条主路径加一条兜底。空闲回调可能被浏览器节流到几分钟后，页面隐藏事件必须能把回调提前拉起来，`runOnce` 保证两条路径只生效一次。

① **两条触发源**：`handle = rIC(cb)` 排空闲回调，`onHidden(cb)` 挂隐藏监听。两者共用同一个被 `runOnce` 包过的函数，谁先到谁执行，另一条进来时 `called` 已为真，直接返回。

② **隐藏分支的同步执行**：`document.visibilityState === 'hidden'` 时 `whenIdle` 不排任何回调，直接同步调 `cb()`。这个分支本身就证明作者知道空闲回调在后台不可靠，页面隐藏后浏览器会大幅节流定时器与空闲回调，排进去的任务可能几秒甚至几分钟才执行，那时数据早该发了。

③ **`requestIdleCallback` 的降级**：`self.requestIdleCallback || self.setTimeout` 处理 Safari 长期不支持的问题。降级后语义从空闲时执行变成下一轮任务执行，对 INP 会让处理提前、可能拿不到完整条目，对 CLS 影响很小。项目里直接用了 `self.setTimeout` 没传延迟参数，这是可以改进的点。

④ **`runOnce` 的置位顺序**：`called = true` 写在 `cb()` 之后，回调抛错时标记不会置位，下次调用会再执行一遍。在 `onFID` 的隐藏收尾里重复执行会二次调 `po.takeRecords()` 与 `po.disconnect()`，因为断开后 `takeRecords` 返回空数组，当前代码安全。代码本身看不出作者是否刻意为之，能确定的只有客观效果：抛错后重试一次；若改成先置位，则抛错后不再重试。

**【机制串联】**
`whenIdle(cb)` 进来 → 取 `rIC` 并 `cb = runOnce(cb)` → 页面已隐藏则同步执行 → 否则 `rIC(cb)` 排队并 `onHidden(cb)` 挂监听 → 任一路径触发 → `runOnce` 判 `called` → 首次执行真正的回调，之后全部空转。

**【场景延伸】**
- 用户点完立刻切走标签页。答：空闲回调还没跑，隐藏事件先把 `cb` 拉起来，数据在隐藏前发出。
- Safari 上 `requestIdleCallback` 缺失。答：降级成 `setTimeout` 无延迟，INP 可能因条目未集齐而偏小，跨端对比要标注这条差异。

**【追问】**
- 返回的 `handle` 为什么三处调用都没人接。答：所有调用点都是排进去就必须执行，没有取消需求，返回它只是照抄上游 API 的形状。
- 要让隐藏时既一定执行又只执行一次，怎么改。答：把 `called = true` 挪到 `cb()` 之前，代价是回调抛错后不再重试，需要业务侧自己补日志。

**【易错】** 把 `onHidden(cb)` 当成兜底。它和空闲回调是并列的主路径，页面隐藏是这类指标最正常的收尾时机，不是异常分支。

## 验证与边界

- `supportedEntryTypes` 的实际内容可以直接打印，在不同浏览器上对比能看出哪些指标天然不可采。
- `includes` 与 `in` 的差异可以在控制台一行验证：`'paint' in PerformanceObserver.supportedEntryTypes` 返回 `false`，而 `includes` 返回 `true`。
- `buffered` 的效果可以这样验证：页面加载后延迟 5 秒再执行 `observe('paint', ...)`，仍能拿到 FCP 条目；把 `buffered` 设为 `false` 就什么都拿不到。
- `whenIdle` 的降级可以用 `delete self.requestIdleCallback` 模拟 Safari，然后对比同一页面在两种环境下的 INP 数值。
- 与规范的差异要标注：`durationThreshold` 是 Event Timing 对 `PerformanceObserverInit` 的扩展，标准 lib 里没有，项目用 `declare global` 补声明；`interactionCount` 的 7 倍估算是浏览器实现细节，不在规范内。
- 本篇涉及的 `observe`、`whenIdle`、`runOnce`、`doubleRAF` 源自上游的 web-vitals 实现（文件头保留 Apache-2.0 许可），项目未改动探测逻辑，`interactionCountPolyfill` 的估算公式与上游一致。

## 参考文档

**标准 API**

- `PerformanceObserver`：https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceObserver
- `PerformanceObserver.supportedEntryTypes`：https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver/supportedEntryTypes
- `PerformanceObserverInit.buffered`：https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceObserver/observe
- `requestIdleCallback`：https://developer.mozilla.org/zh-CN/docs/Web/API/Window/requestIdleCallback
- Event Timing API：https://w3c.github.io/event-timing/

**第三方库**

- `web-vitals` 的 observe 与 whenIdle：https://github.com/GoogleChrome/web-vitals
- `requestIdleCallback` 的兼容性说明：https://caniuse.com/requestidlecallback

**验证工具链**

- Chrome DevTools Performance 面板：https://developer.chrome.com/docs/devtools/performance/
- Web Vitals 扩展：https://chromewebstore.google.com/detail/web-vitals/ahfhijdlegdabablpippeagghigmibma

## 总结

`observe` 是这套采集的统一入口，它做的四件事按重要性排序：能力探测（`supportedEntryTypes.includes`）、历史条目补齐（`buffered: true`）、回调时序修正（微任务延后）、异常隔离（`try/catch`）。

降级不是一套统一机制，是三条互不相同的路径：条目类型不支持、字段不支持（`interactionId`）、数据不可信（TTFB 的 `responseStart`）。三条路径的最终表现都是「指标静默缺失」，只有排查方式不同。

`whenIdle` 的价值在于把「空闲执行」与「隐藏时立即执行」放进同一个 `runOnce` 里竞速，这个结构比单一路径更贴近页面生命周期的真实行为。代价是降级到 `setTimeout` 后语义不等价，以及 `handle` 无人取消。

改这一层最需要小心的是探测判据。`includes` 写成 `in` 会让所有指标一起失效，而这种失效不报错、不打日志，只表现为数据变少。
