# 深入前端: 监控平台-指标对象的id生命周期与字段契约

> 读 `lib/initMetric.ts`、`lib/generateUniqueID.ts` 与 `types/base.ts`：一个指标对象为什么正好是这七个字段、`value` 的初值为什么是 `-1` 而不是 `0`、`id` 里的 `v4-` 到底指什么、`navigationType` 的判定顺序为什么把 bfcache 放在第一位，以及这套判定在条目被拒时会退化成什么样。

## 纲要

- 问题背景：上报数据没有主键，聚合就无从谈起
- `Metric` 接口的七个字段与各自的职责边界
- `value` 的初值为什么是 `-1`
  - `-1` 同时是「未定值」与「上报闸门」
  - `typeof value === 'undefined'` 不能写成 `value || -1`
- `rating` 上的 `as const`
- `delta` 与首报相等这件事
- `navigationType` 的六种取值与判定顺序
  - bfcache 为什么排第一
  - 预渲染的两个触发条件
  - `wasDiscarded` 与条目缺失的耦合缺陷
  - `replace(/_/g, '-')` 的规范化
- `generateUniqueID` 的三段结构与 30 字符
- `v4-` 前缀不是 UUID 版本号
- 泛型 `initMetric` 如何把返回类型收窄
- `id` 在 bfcache 恢复时的二次生成
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：上报数据没有主键，聚合就无从谈起

监控数据的上报不是「一个页面一条记录」。同一个页面的 LCP 可能上报多次（`reportAllChanges` 打开时），同一个 `onCLS` 会话可能因为 bfcache 恢复重新开始，同一个页面里还可能同时存在六个指标。

后端收到一堆扁平的 JSON，要回答三个问题：哪些记录属于同一次页面加载、哪些记录属于同一个指标实例、多次上报之间是覆盖还是累加。这三个问题都指向同一个字段：`id`。

`Metric` 接口里对 `id` 的注释写得很具体：它可以用来去重同一指标实例的多次上报，可以把多个 `delta` 分组累加成总值，也可以区分同一次页面里因为 bfcache 恢复而产生的新实例。

所以 `initMetric` 看起来只是个对象字面量的工厂，实际承担的是「给每条上报数据分配主键并声明它的语义」。这篇要拆的就是这个工厂里七行返回值的每一行。

## `Metric` 接口的七个字段与各自的职责边界

```typescript
export interface Metric {
    name: 'CLS' | 'FCP' | 'FID' | 'INP' | 'LCP' | 'TTFB'
    value: number
    rating: 'good' | 'needs-improvement' | 'poor'
    delta: number
    id: string
    entries: PerformanceEntry[]
    navigationType: 'navigate' | 'reload' | 'back-forward' | 'back-forward-cache' | 'prerender' | 'restore'
}
```

七个字段可以分成三组。

第一组描述「这是哪个指标」：`name` 是字面量联合，不是 `string`。这一点很关键，`name` 是后续所有泛型分发的判别式，写成 `string` 会让 `initMetric` 的返回类型退化成宽泛的 `Metric`，各指标特有的 `entries` 类型就丢了。

第二组描述「值是多少、怎么变」：`value`、`delta`、`rating`。`value` 是当前值，`delta` 是相对上次上报的增量，`rating` 是按阈值算出的三档评级。

第三组描述「它属于谁」：`id`、`entries`、`navigationType`。`id` 是实例标识，`entries` 是支撑这个值计算的原始性能条目，`navigationType` 说明这次加载的来源。

第三组最容易被当成「附加信息」忽略，实际上它是聚合正确性的地基。少了 `navigationType`，bfcache 恢复产生的 0 值会污染均值；少了 `entries`，一个慢指标无法回溯到具体元素；少了 `id`，多次上报会被当成多条独立记录。

## `value` 的初值为什么是 `-1`

```typescript
value: typeof value === 'undefined' ? -1 : value,
```

`initMetric` 的第二个参数可选。不传时值定为 `-1`，传了就按传入值。`onTTFB` 的 bfcache 分支就是传值调用的：`initMetric('TTFB', 0)`。

### `-1` 同时是「未定值」与「上报闸门」

`bindReporter` 里的第一层判断是：

```typescript
if (metric.value >= 0) {
    // 才考虑上报
}
```

`-1` 在这行里起闸门作用。指标刚创建、还没算出来时，`value` 是 `-1`，任何上报调用都会在这里被挡掉。这避免了一个典型错误：指标创建后立刻因为页面隐藏触发了上报，把 `-1` 当成真实值发出去。

为什么不用 `0` 当「未定值」？因为 `0` 是合法值。一个极快的页面 TTFB 可能就是 0 到几毫秒，CLS 在没有布局偏移的页面上就是 0。如果用 `0` 表示未定值，这两个场景就无法区分：是「还没算」还是「算出来是 0」。

用一个不可能出现的值当哨兵，是这类采集代码的通用手法。`-1` 对时间类指标不可能合法（时间差非负），对 CLS（非负累积值）也不可能合法，选它比选 `null` 更好，因为 `number` 类型不用放宽成 `number | null`，下游的减法、比较都不用加空值判断。

### `typeof value === 'undefined'` 不能写成 `value || -1`

这行代码的写法值得单独强调。如果写成 `value || -1`，传 `0` 的时候会被当成假值，结果还是 `-1`。而 `initMetric('TTFB', 0)` 这个调用是真实存在的：TTFB 的 bfcache 分支就是要显式传 0。

一旦这个 `||` 写错，bfcache 恢复后的 TTFB 会是 `-1`，然后 `report(true)` 被 `metric.value >= 0` 挡掉，整个过程静默失败。

`typeof` 判断还有一个隐含优势：它区分了「参数没传」和「传了 undefined」。虽然两者在这里结果一样（都归到 `-1`），但语义上更明确，读代码的人不会误以为这是在处理「显式传入 undefined」的业务场景。

## `rating` 上的 `as const`

```typescript
rating: 'good' as const, // If needed, will be updated when reported. `const` to keep the type from widening to `string`.
```

注释把原因写清楚了：不加 `as const`，TypeScript 会把对象字面量里的 `'good'` 推断成 `string`，返回类型就不再满足 `Metric['rating']` 的三值联合。

这类问题在工厂函数里很常见。当返回值没有被显式标注类型时，TS 走的是「字面量放宽」规则：对象属性里的字符串字面量默认放宽为 `string`。加了 `as const` 之后它保持字面量类型，赋值给 `rating: 'good' | 'needs-improvement' | 'poor'` 才成立。

这里还有一个设计上的取舍：`rating` 在创建时就被赋值，虽然这一刻还没有真实值。这意味着**刚创建的指标对象一定显示为 good**，如果有人在 `report` 之前把对象序列化上报，会得到一个假的 good 评级。闸门（`value >= 0`）挡住了这条路，但前提是所有上报都走 `bindReporter`。

## `delta` 与首报相等这件事

`Metric` 接口的注释说：首次上报时 `delta` 与 `value` 相同。但 `initMetric` 里 `delta` 的初值是 `0`，不是 `value`。

这两个说法不矛盾，因为首报时 `delta` 会被重算：

```typescript
delta = metric.value - (prevValue || 0)
```

`prevValue` 在首次上报前是 `undefined`，`prevValue || 0` 得 `0`，所以 `delta = value - 0 = value`。注释描述的是**上报时刻**的语义，`initMetric` 里给的是**创建时刻**的占位值。

理解这一点能避免一类误读：看到 `delta: 0` 就以为「初始增量为 0」，然后在上报前读 `metric.delta` 拿到 0，误判为「没有变化」。

## `navigationType` 的六种取值与判定顺序

六种取值里三三开：`navigate`、`reload`、`back-forward` 来自规范（`back_forward` 改写），`back-forward-cache`、`prerender`、`restore` 是本层扩展。

```typescript
let navigationType: MetricType['navigationType'] = 'navigate'

if (getBFCacheRestoreTime() >= 0) {
    navigationType = 'back-forward-cache'
} else if (navEntry) {
    if (document.prerendering || getActivationStart() > 0) {
        navigationType = 'prerender'
    } else if (document.wasDiscarded) {
        navigationType = 'restore'
    } else if (navEntry.type) {
        navigationType = navEntry.type.replace(/_/g, '-') as MetricType['navigationType']
    }
}
```

```mermaid
flowchart TD
    A[initMetric] --> B{"getBFCacheRestoreTime >= 0"}
    B -- 是 --> C[back-forward-cache]
    B -- 否 --> D{"navEntry 存在"}
    D -- 否 --> E["navigate 默认值"]
    D -- 是 --> F{"prerendering 或 activationStart > 0"}
    F -- 是 --> G[prerender]
    F -- 否 --> H{"document.wasDiscarded"}
    H -- 是 --> I[restore]
    H -- 否 --> J{"navEntry.type 存在"}
    J -- 是 --> K["type 下划线换连字符"]
    J -- 否 --> E
```

### bfcache 为什么排第一

`getBFCacheRestoreTime()` 的初值是 `-1`，只在 `pageshow` 且 `event.persisted` 为真时被赋值。它是一个全局单例，意味着**只要这个页面曾经从 bfcache 恢复过一次，之后创建的所有指标都会标记为 bfcache**。

这个优先级是必要的。bfcache 恢复的页面，`navEntry.type` 仍然是原始导航的类型（比如 `navigate`），如果不先判 bfcache，恢复后的指标会被错标成普通导航，聚合时就无法把它们和首次加载分开。

用 `>= 0` 而不是 `> 0` 也有讲究：`pageshow` 的 `timeStamp` 在 time origin 附近时可能正好是 0，用 `> 0` 会漏掉这一种。

### 预渲染的两个触发条件

`document.prerendering || getActivationStart() > 0` 是两个条件取或。

第一个条件处理「正在预渲染」的瞬间，第二个条件处理「预渲染已经结束但留下激活记录」的情况。只看第一个会漏掉激活后创建的指标，只看第二个会漏掉预渲染期间创建的指标。

`getActivationStart()` 内部又调用了一次 `getNavigationEntry()`，而 `initMetric` 开头已经调过一次 `getNavigationEntry()`。同一个函数在一次 `initMetric` 里被调用两次，每次都做一遍 `getEntriesByType('navigation')`。这是可以优化的小冗余，但 `getEntriesByType` 本身是常数时间的小数组读取，实际影响可以忽略。

### `wasDiscarded` 与条目缺失的耦合缺陷

这是本篇要记的核心缺陷。`document.wasDiscarded` 的判断被嵌在 `else if (navEntry)` 里面，只有拿到合法导航条目时才会执行。

而 `getNavigationEntry()` 的合法性判据是 `responseStart > 0 && responseStart < performance.now()`。在被浏览器丢弃后恢复（discarded restore）的场景里，`responseStart` 很容易是 0 或者异常值，因为这个页面根本没有发生新的网络请求。

两者叠加的结果是：**最需要被标记为 `restore` 的那类页面，恰恰最容易拿不到 `navEntry`，从而退化成默认的 `navigate`。**

这不是理论推演。`getNavigationEntry` 的注释列了三个上游 issue，都是真实浏览器行为。所以这套判定在边界场景下的实际分布是：

| 场景 | 期望 navigationType | 实际可能值 |
|---|---|---|
| 普通首次导航 | navigate | navigate |
| 刷新 | reload | reload |
| 前进后退 | back-forward | back-forward |
| bfcache 恢复 | back-forward-cache | back-forward-cache |
| 预渲染后激活 | prerender | prerender |
| 丢弃后恢复，条目合法 | restore | restore |
| 丢弃后恢复，条目被拒 | restore | navigate |

最后一行是缺陷。修复方式是把 `wasDiscarded` 判断提到 `navEntry` 之外，因为 `document.wasDiscarded` 不依赖导航条目：

```typescript
} else if (document.wasDiscarded) {
    navigationType = 'restore'
} else if (navEntry) {
    // ...
}
```

改这一行会影响所有指标的类型分布，属于口径变更，必须和数据平台同步。

### `replace(/_/g, '-')` 的规范化

`navEntry.type` 的规范取值是三种：`navigate`、`reload`、`back_forward`。`prerender` 不在规范里，是本层扩展（文末「验证与边界」一节也做了标注）。其中 `back_forward` 带下划线，而 `Metric['navigationType']` 里定义的是 `back-forward`。

`replace(/_/g, '-')` 把下划线统一换成连字符。这里用了 `g` 标志，虽然目前的取值里只有一个下划线，但加上 `g` 让规则对未来的取值也成立。

类型断言 `as MetricType['navigationType']` 是必要的，因为 `replace` 的返回类型是 `string`，TS 无法证明它落在联合类型里。这是一个「运行时保证、编译期放弃」的写法，代价是如果规范新增了取值（比如 `soft_navigate`），转换后会得到一个不在联合类型里的字符串，但运行时不会报错。

## `generateUniqueID` 的三段结构与 30 字符

```typescript
export const generateUniqueID = () => {
    return `v4-${Date.now()}-${Math.floor(Math.random() * (9e12 - 1)) + 1e12}`
}
```

三段：固定前缀 `v4-`、13 位毫秒时间戳、13 位随机整数。

13 位随机数的构造方式是 `Math.floor(Math.random() * (9e12 - 1)) + 1e12`。`Math.random()` 返回 `[0, 1)`，乘 `9e12 - 1` 得到 `[0, 9e12)`，加 `1e12` 后落在 `[1e12, 1e13)`，正好是 13 位整数，且首位不会是 0。

这个细节让 id 的长度稳定。如果写成 `Math.floor(Math.random() * 1e13)`，结果可能只有 1 位，id 长度在 18 到 30 之间浮动（前缀 3 + 时间戳 13 + 连字符 1 + 随机段 1~13），固定长度的假设就破产了。极短随机段的概率极低，但只要出现一次，按 30 长度设计的列就会截断或报错。

长度算一下：`v4-` 是 3 个字符，时间戳 13 个，连字符 1 个，随机数 13 个，合计 30。函数上方的注释写的就是 30-char string，两者吻合。

注释里还有一个词值得注意：`Performantly`。函数头注释说这个方法要「高效地生成」，这解释了为什么不用 `crypto.randomUUID()`。`crypto.randomUUID()` 需要加密级随机源，在部分环境下有性能开销，而且要求安全上下文（HTTPS 或 localhost）。监控 SDK 要在任意页面上跑，包括 HTTP 页面，不能依赖安全上下文。

唯一性来自两段组合：时间戳保证跨毫秒唯一，随机段保证同毫秒内碰撞概率极低。同毫秒内两次调用的碰撞概率是 `1 / (9e12 - 1)`，约 1.1e-13，也就是千亿分之一量级，而一次页面加载里 `initMetric` 的调用次数是个位数，风险可以忽略。

这个设计有个前提：同一页面内的调用是串行的。如果多个 worker 或者多个 iframe 各自跑一份 SDK，它们的时间戳和随机数互不相关，碰撞概率仍在这个量级，不需要额外的机器标识。

## `v4-` 前缀不是 UUID 版本号

这是本篇最容易被误读的一处。看到 `v4-` 加一串数字，很多人第一反应是 UUID v4。实际上：

- UUID v4 的格式是 `xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx`，32 个十六进制字符加 4 个连字符，共 36 字符。
- 这里生成的是 30 字符，形如 `v4-1733000000000-1234567890123`，全部是十进制数字。
- `v4` 指的是这套实现的上游库第 4 版，不是 UUID 的版本号。

后果是：如果后端把 `id` 当 UUID 存进 `UUID` 类型的列，或者用 UUID 的解析函数处理它，会直接失败。建表时这个字段必须是 `String`，长度至少 30。

本项目 `sql/base_monitor.sql` 里的表只有 `event_type` 与 `message` 两列，`id` 只能塞进 `message` 的 JSON 里，没有独立列。这一条来自审计时的记录，SQL 文件没有随本文交付，列定义未能在交付物内复核。这意味着按 id 去重的查询要在 JSON 抽取的基础上做，性能不如独立列。这是一个可以改进的点：给 `id` 单独建列并加入排序键，去重和分组的代价会显著降低。

## 泛型 `initMetric` 如何把返回类型收窄

```typescript
export const initMetric = <MetricName extends MetricType['name']>(name: MetricName, value?: number) => {
    // ...
    const entries: Extract<MetricType, { name: MetricName }>['entries'] = []

    return {
        name,
        // ...
        entries,
    }
}
```

关键在于 `Extract<MetricType, { name: MetricName }>`。`MetricType` 是六个指标类型的联合，`Extract` 按 `name` 把这个联合过滤成单一类型，再取它的 `entries`。

调用 `initMetric('INP')` 时，`MetricName` 被推断为字面量 `'INP'`，`Extract` 得到 `INPMetric`，`entries` 的类型是 `PerformanceEventTiming[]`。调用 `initMetric('CLS')` 时，`entries` 是 `LayoutShift[]`。

这样做的收益是调用方不需要做类型断言：

```typescript
let metric = initMetric('FID')
// metric.entries 已经是 PerformanceEventTiming[]
const entry = {} as PerformanceEventTiming // 真实场景里来自 PerformanceObserver 回调
metric.entries.push(entry)
```

如果 `initMetric` 的返回类型写成宽泛的 `Metric`，`entries` 就是 `PerformanceEntry[]`，`onFID` 里的 `metric.entries.push(entry)` 虽然能过（子类型赋值），但 `entries[0].processingStart` 就读不到了。

`entries` 用空数组字面量初始化，每次调用都是新数组。这一点看起来平淡，但它是「不要用模块级默认可变值」的正面例子：如果写成模块级的 `const EMPTY = []` 然后返回引用，所有指标实例会共享同一个数组，`push` 会互相污染。

## `id` 在 bfcache 恢复时的二次生成

`onCLS`、`onFID`、`onINP`、`onTTFB` 都有一段 bfcache 恢复逻辑：

```typescript
onBFCacheRestore(() => {
    metric = initMetric('FID')
    report = bindReporter(onReport, metric, FIDThresholds, opts!.reportAllChanges)
})
```

`initMetric` 再调用一次，`id` 换新，`value` 回到 `-1`，`entries` 清空。于是同一次页面加载里会有两个 id：恢复前的一个，恢复后的一个。

这正是接口注释里说的「可以区分同一次页面里因 bfcache 恢复而产生的新实例」。后端聚合时必须按 `id` 分组，再把同一 `id` 的多个 `delta` 累加，才能得到每个实例的最终值；把两个 id 的值相加，得到的是「恢复前后的两次观测之和」，没有业务含义。

```mermaid
sequenceDiagram
    participant P as 页面
    participant M as metric 实例
    participant B as 后端
    P->>M: initMetric 生成 id=A
    M->>B: 上报 value=1200 delta=1200 id=A
    M->>B: 上报 value=1500 delta=300 id=A
    P->>P: 进入 bfcache
    P->>P: pageshow persisted=true
    P->>M: initMetric 生成 id=B
    M->>B: 上报 value=800 delta=800 id=B
    Note over B: 按 id 分组后<br/>A=1500 B=800
```

这里能看出 `delta` 的设计意图：同一 id 的多次上报，后端累加 `delta` 得到总值；不同 id 分开存，各自代表一次独立的观测生命周期。

## API 速览

| 函数 / 类型 | 文件 | 签名 | 作用 | 关键细节 |
|---|---|---|---|---|
| `initMetric` | `lib/initMetric.ts` | `<N extends MetricType['name']>(name: N, value?: number) => { name: N; entries: Extract<MetricType,{name:N}>['entries']; ... }` | 构造指标对象 | `value` 缺省为 `-1`；返回类型按 `name` 收窄 |
| `generateUniqueID` | `lib/generateUniqueID.ts` | `() => string` | 生成实例 id | 固定 30 字符，三段结构 |
| `Metric` | `types/base.ts` | `interface` | 指标契约 | 七个字段，`name` 是字面量联合 |
| `MetricType` | `types/base.ts` | 联合类型 | 六个指标的联合 | 泛型分发的判别依据 |
| `MetricRatingThresholds` | `types/base.ts` | `[number, number]` | 阈值元组 | 文档规定 `≦[0]` 为 good |
| `ReportOpts` | `types/base.ts` | `{ reportAllChanges?, durationThreshold? }` | 报告选项 | 只这两个字段 |
| `LoadState` | `types/base.ts` | 四值联合 | 文档加载阶段 | 把 interactive 拆成两段 |
| `getBFCacheRestoreTime` | `lib/bfcache.ts` | `() => number` | 恢复时刻 | 初值 `-1` |
| `getNavigationEntry` | `lib/getNavigationEntry.ts` | `() => PerformanceNavigationTiming \| void` | 导航条目 | 校验失败返回 void |
| `bindReporter` | `lib/bindReporter.ts` | `(cb, metric, thresholds, all?) => (force?) => void` | 上报器 | 依赖 `value >= 0` 闸门 |

## Demo 简单示例

下面这段代码复现 `initMetric` 的全部判定，包括那条有缺陷的 `navigationType` 分支，可以直接在控制台对比两种写法的差异。

```javascript
function generateUniqueID() {
  return 'v4-' + Date.now() + '-' + (Math.floor(Math.random() * (9e12 - 1)) + 1e12);
}

function getBFCacheRestoreTime() {
  return window.__bfcacheTime === undefined ? -1 : window.__bfcacheTime;
}

function getNavigationEntry() {
  const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  if (nav && nav.responseStart > 0 && nav.responseStart < performance.now()) return nav;
}

function getActivationStart() {
  const nav = getNavigationEntry();
  return (nav && nav.activationStart) || 0;
}

function initMetric(name, value, fixed) {
  const navEntry = getNavigationEntry();
  let navigationType = 'navigate';

  if (getBFCacheRestoreTime() >= 0) {
    navigationType = 'back-forward-cache';
  } else if (fixed && document.wasDiscarded) {
    navigationType = 'restore';
  } else if (navEntry) {
    if (document.prerendering || getActivationStart() > 0) {
      navigationType = 'prerender';
    } else if (!fixed && document.wasDiscarded) {
      navigationType = 'restore';
    } else if (navEntry.type) {
      navigationType = navEntry.type.replace(/_/g, '-');
    }
  }

  return {
    name,
    value: typeof value === 'undefined' ? -1 : value,
    rating: 'good',
    delta: 0,
    id: generateUniqueID(),
    entries: [],
    navigationType,
  };
}

console.log('默认值', initMetric('TTFB'));
console.log('显式 0', initMetric('TTFB', 0));
console.log('修复后丢弃恢复', initMetric('TTFB', undefined, true));
```

三个验证点。打印 `initMetric('TTFB')` 与 `initMetric('TTFB', 0)` 对比，确认 `0` 不会被当成缺省。把 `fixed` 改成 `false` 再看第三个输出，在 `document.wasDiscarded` 为真但 `responseStart` 被判脏的环境里，类型会退化成 `navigate`。连续调用 `generateUniqueID` 一千次，统计长度分布，确认恒为 30。

## 项目难点与解决方案

**难点一：主键设计要与聚合方式一起定。**

`id` 决定分组，`delta` 决定累加。两者必须配套：按 id 分组后累加 delta，才是每个实例的最终值。如果后端按 id 覆盖（后到的覆盖先到的），`reportAllChanges` 打开时中间值全部丢失；如果按 id 累加 `value` 而不是 `delta`，值会被重复计算。这个约定写在接口注释里，但注释不是强约束，需要一张表把「字段组合到聚合语义」的映射固定下来。

**难点二：`navigationType` 的判定依赖另一个易失败的函数。**

`initMetric` 里两次调用 `getNavigationEntry`，而这个函数有明确的拒绝条件。条目被拒时，`restore` 与 `prerender` 两个分支同时失效，退化成 `navigate`。修复不难（把 `wasDiscarded` 提前），难的是评估影响面：所有历史数据的类型分布会变，环比报表会出现台阶。

**难点三：`id` 的长度与格式必须写进建表规范。**

`v4-` 不是 UUID，id 是 30 字符的十进制字符串。建表时若用 UUID 类型或固定长度小于 30 的 `CHAR`，写入会失败或截断。截断后的 id 会碰撞，分组直接错乱。这类问题在上线后才暴露，代价很高。

**难点四：`entries` 的引用语义没有约定。**

`bindReporter` 回调里传的是 `metric` 本身，`entries` 是同一个数组引用。如果业务回调把 `metric` 存进队列延迟上报，后续对这个数组的 `push` 会改变已入队对象的内容。目前所有指标都是「上报即决定」，没有延迟消费，所以问题不显现；一旦加上批量上报与重试队列，就会变成一个隐蔽的共享可变状态问题。

## 面试考点精讲

### 题目1：`value` 的初值为什么是 `-1` 而不是 `0`

**【标准答案】**
> 因为 `0` 是合法指标值。极快页面的 TTFB、没有布局偏移的 CLS 都可能是 0，用它表示未定值就再也分不清还没算和算出来是 0，所以选一个不可能出现的负数当哨兵。

① **哨兵的必要性**：`initMetric(name, value?)` 的第二个参数可选，不传时 `value` 定为 `-1`。指标对象在调用时就被创建，而真实值要等条目到达才有，中间这段时间必须有一个明确的未定值。

② **`-1` 同时是上报闸门**：`bindReporter` 的第一层判断是 `if (metric.value >= 0)`，`-1` 天然被挡在外面。这挡住了一个典型错误，指标刚创建就因为页面隐藏触发上报，把 `-1` 当真实值发出去。

③ **写法必须是 `typeof` 不能是 `||`**：赋值写的是 `value: typeof value === 'undefined' ? -1 : value`。如果写成 `value || -1`，显式传 `0` 会被当成假值吞掉。而 `initMetric('TTFB', 0)` 是真实调用，TTFB 的 bfcache 分支就是这么写的。

④ **为什么不用 `null`**：`null` 会把类型放宽成 `number | null`，下游所有的减法、比较、阈值判断都要加空值分支。之所以选 `-1`，是因为它对时间类指标不可能合法（时间差非负），对 CLS 也不可能合法（累积值非负），既当哨兵又不污染类型。

**【机制串联】**
调 `initMetric('TTFB')` → 第二个参数为 `undefined` → 三元判断走 `-1` → 指标进入未定值状态 → `bindReporter` 的 `value >= 0` 挡住任何上报 → 条目到达后算值 → 闸门放行 → 上报成功。

**【场景延伸】**
- 指标合法值可能为负，比如带符号的偏差值。答：这套哨兵不能直接用，要换成 `-Infinity` 或改用 `null` 并接受类型放宽。
- bfcache 恢复时上报 0。答：靠 `initMetric('TTFB', 0)` 显式传值，`report(true)` 的 `forceReport` 保证 0 也能送出去，两个机制必须配套。

**【追问】**
- 不传值却调了 `report()` 会怎样。答：被 `value >= 0` 挡掉，什么都不会发生，也不会报错，属于静默跳过。
- `typeof` 判断和 `value === undefined` 有区别吗。答：这里结果一样，`typeof` 更明确地表达参数没传，不会被误读成在处理显式的 `undefined`。

**【易错】** 以为 `-1` 只是个占位符。它同时承担未定值标记与上报闸门两个职责，改掉初值等于同时改了口径与上报时机。

### 题目2：`id` 里的 `v4-` 是什么

**【标准答案】**
> 它指这套实现的上游库第 4 版，不是 UUID 的版本号。整个 id 是 30 字符的十进制字符串，和 UUID v4 的 36 字符十六进制格式毫无关系。

① **生成规则**：`generateUniqueID` 返回 `v4-${Date.now()}-${Math.floor(Math.random() * (9e12 - 1)) + 1e12}`，三段分别是固定前缀、13 位毫秒时间戳、13 位随机整数，总长 3 加 1 加 13 加 1 加 13 等于 30。

② **随机段的构造意图**：乘 `9e12 - 1` 得到 `[0, 9e12)`，再加 `1e12` 落在 `[1e12, 1e13)`，保证恒为 13 位且首位不为 0。如果写成乘 `1e13`，结果可能只有 1 位，id 长度在 18 到 30 之间浮动，固定长度的假设立刻破产。

③ **唯一性的来源**：时间戳保证跨毫秒唯一，随机段保证同毫秒内碰撞概率约 1.1e-13。一次页面加载里 `initMetric` 的调用是个位数，这个概率可以忽略，不需要机器标识也不需要加密随机源。

④ **对建表的约束**：后端若把这个字段当 UUID 存进 UUID 类型列，或用 UUID 解析函数处理，会直接失败。字段必须是字符串类型、长度不小于 30。之所以不用 `crypto.randomUUID()`，是因为它要求安全上下文（HTTPS 或 localhost），而监控 SDK 要在任意页面包括 HTTP 页面上跑。

**【机制串联】**
`initMetric` 调 `generateUniqueID` → 拼出 `v4-` 前缀 → 拼 13 位毫秒时间戳 → 拼 13 位随机整数 → 得到 30 字符字符串 → 写入 `metric.id` → 上报后作为聚合分组的键。

**【场景延伸】**
- 建表时用了 `CHAR(20)`。答：写入会截断，截断后的 id 互相碰撞，按 id 分组直接错乱，这类问题上线后才暴露。
- 多个 iframe 各自跑一份 SDK。答：时间戳与随机数互不相关，碰撞概率仍是约 1.1e-13，不需要额外加实例标识。

**【追问】**
- 为什么注释里特意写了 Performantly。答：说明选型时考虑过性能，加密级随机源在部分环境有开销，这是放弃 `crypto.randomUUID` 的第二条理由。
- 同一毫秒内连调两次会重复吗。答：不会，随机段独立取值，碰撞概率约 1.1e-13，比磁盘位翻转还低。

**【易错】** 把 `v4` 当 UUID 版本号去校验格式。它是上游库版本，按 UUID 规则解析必然失败。

### 题目3：`navigationType` 为什么把 bfcache 判断放在最前面

**【标准答案】**
> 因为 bfcache 恢复的页面，导航条目里的 `type` 仍然是原始导航的类型，通常就是 `navigate`。不先判 bfcache，恢复后的指标会被错标成普通首次加载，聚合时再也分不开。

① **判定链的结构**：`initMetric` 里先给默认值 `navigate`，然后 `if (getBFCacheRestoreTime() >= 0)` 判 bfcache，`else if (navEntry)` 里再依次判预渲染、丢弃恢复、条目类型。顺序是四级串联，前一级命中就不看后面。

② **`getBFCacheRestoreTime` 的语义**：初值 `-1`，只在 `pageshow` 且 `event.persisted` 为真时被赋值。它是模块级单例，所以只要这个页面曾经恢复过一次，之后创建的所有指标都会标成 bfcache。

③ **为什么用 `>= 0` 不是 `> 0`**：`pageshow` 的 `timeStamp` 在 time origin 附近时可能正好等于 0，用严格大于会漏掉这一种边界。

④ **副作用与取舍**：单例状态带来语义扩散，恢复过一次之后新指标全标 bfcache，哪怕它是恢复后重新触发的另一段观测。之所以接受它，是因为宁可多标也不能漏标，漏标的代价是 bfcache 的 0 值混进普通导航样本，把整体均值拉低且无法事后拆分。

**【机制串联】**
页面进入 bfcache → 前进后退触发 `pageshow` 且 `persisted` 为真 → `getBFCacheRestoreTime` 写入时间戳 → 之后调 `initMetric` → `>= 0` 命中 → `navigationType` 定为 `back-forward-cache` → 上报后聚合端按此字段分桶。

**【场景延伸】**
- 一次加载里恢复了两次。答：`getBFCacheRestoreTime` 会被覆盖成最后一次的时间戳，但 `navigationType` 始终是同一个值，只能靠 `id` 区分两段观测。
- 后端按 `name` 聚合做 P75。答：bfcache 的 0 值会混进来，必须加 `navigationType` 过滤，否则命中率高的应用数字明显偏乐观。

**【追问】**
- 为什么不直接用 `navEntry.type`。答：那是原始导航的类型，bfcache 恢复时它没变，直接用会全部错标成 `navigate`。
- 这个单例状态会污染同页面的后续指标吗。答：会，恢复之后创建的所有指标都带 bfcache 标记，这是已知的语义扩散，靠 `id` 分组兜底。

**【易错】** 以为先判 bfcache 只是习惯。它是数据正确性的前提，顺序一换，整类样本的归类就错了。

### 题目4：`initMetric` 的 `navigationType` 判定有什么缺陷

**【标准答案】**
> `document.wasDiscarded` 的判断被关在 `else if (navEntry)` 分支里面，只有拿到合法导航条目才会执行。而最需要标 `restore` 的丢弃恢复页面，恰恰最容易拿不到条目，于是退化成默认的 `navigate`。

① **代码结构上的问题**：`if (document.prerendering || getActivationStart() > 0)`、`else if (document.wasDiscarded)`、`else if (navEntry.type)` 三个分支全在 `navEntry` 为真的门内。`navEntry` 为假时，整段判定被跳过，只剩开头的默认值 `navigate`。

② **最容易失败的场景正好命中**：`getNavigationEntry` 的判据是 `responseStart > 0 && responseStart < performance.now()`。被浏览器丢弃后恢复的页面没有发生新的网络请求，`responseStart` 很容易是 0，正好被第一条判据拒掉。

③ **多数人答错的点**：以为丢弃恢复的页面一定带着完整的导航条目。实际上它的导航条目是上一次导航留下的，字段填充状态取决于浏览器实现，不是每种实现都把 `responseStart` 补成非零。

④ **修正与影响面**：把 `document.wasDiscarded` 判断提到 `navEntry` 之外，因为 `document.wasDiscarded` 本身不依赖导航条目。代价是所有历史数据的 `navigationType` 分布会变，环比报表出现台阶，必须和数据平台同步口径之后再改。

**【机制串联】**
页面被浏览器丢弃 → 用户重新打开 → `document.wasDiscarded` 为真 → `initMetric` 先调 `getNavigationEntry` → 无新网络请求导致 `responseStart` 为 0 → 条目被判脏返回 `void` → `else if (navEntry)` 不成立 → `restore` 分支永不进入 → 落到 `navigate` 默认值。

**【场景延伸】**
- 只统计各类型的样本占比。答：这个缺陷会让 `restore` 看起来几乎不存在，看到这种分布先怀疑判定结构，不要先怀疑浏览器不支持。
- 想在不改口径的前提下观测影响面。答：先加一个只上报 `wasDiscarded` 与 `navEntry` 是否为真两个布尔值的诊断事件，拿到数据再决定是否改判定顺序。

**【追问】**
- 预渲染判断也受同一个缺陷影响吗。答：是，`getActivationStart` 内部也依赖 `getNavigationEntry`，条目被拒时预渲染分支同样失效。
- 为什么不在 `getNavigationEntry` 里放宽判据。答：放宽会让三类脏数据一起进来，代价比标错类型更大，修在这一层更划算。

**【易错】** 以为这类缺陷会抛错。它完全静默，只在数据分布上表现为某类样本几乎为零。

## 验证与边界

- `id` 长度与格式可以批量验证：连续生成一万次，统计长度集合与正则匹配率，确认恒为 30 且匹配 `^v4-\d{13}-\d{13}$`。注意 `v4-` 里的 `v` 是字母，若按「只含数字与连字符」校验，会把全部 id 判为非法。
- `value` 缺省逻辑可以用 `initMetric('TTFB')` 与 `initMetric('TTFB', 0)` 两次调用对比，`0` 与 `-1` 必须区分开。
- `navigationType` 的 bfcache 分支可以用 DevTools 的 Application 面板确认页面进入 bfcache，前进后退后打印 `getBFCacheRestoreTime()`，值应从 `-1` 变成事件时间戳。
- 与规范的差异要标注：`navigationType` 里的 `back-forward-cache`、`prerender`、`restore` 三个值不在 Navigation Timing 规范里，是本层的扩展取值；`back-forward` 是对规范里 `back_forward` 的改写，跨工具对比时要先统一命名。
- `LoadState` 类型定义了四个阶段，但 `initMetric` 不使用它，只有 attribution 相关代码用到。本篇不展开。

## 参考文档

**标准 API**

- Navigation Timing Level 2：https://www.w3.org/TR/navigation-timing-2/
- `PerformanceNavigationTiming.type`：https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceNavigationTiming/type
- Page Lifecycle API：https://developer.chrome.com/docs/web-platform/page-lifecycle-api
- `Document.wasDiscarded` 出自 Page Lifecycle 草案，MDN 没有为该属性单列页面：https://wicg.github.io/page-lifecycle/
- `Window.pageshow` 事件：https://developer.mozilla.org/zh-CN/docs/Web/API/Window/pageshow_event

**第三方库**

- `web-vitals` 的 Metric 类型定义：https://github.com/GoogleChrome/web-vitals
- TypeScript 的 `Extract` 工具类型：https://www.typescriptlang.org/docs/handbook/utility-types.html

**验证工具链**

- Chrome DevTools Application 面板的 Back-forward cache 检查：https://developer.chrome.com/docs/devtools/application/
- TypeScript Playground：https://www.typescriptlang.org/play

## 总结

`initMetric` 是这套采集里唯一一处「所有指标都要经过」的代码。七个字段各自承担明确职责：`name` 是类型分发的判别式，`value` 用 `-1` 兼作未定值与上报闸门，`rating` 靠 `as const` 保住字面量类型，`delta` 在上报时刻才被算成与 `value` 相等，`id` 由三段拼出固定 30 字符，`entries` 每次新建避免共享，`navigationType` 按四级顺序判定。

判定顺序里有一处真实缺陷：`wasDiscarded` 被关在 `navEntry` 分支内，而最需要 `restore` 标记的场景恰恰最容易拿不到条目。这个缺陷不会抛错，只会在数据分布上表现为「丢弃恢复的样本几乎不存在」。

`id` 的语义要按「实例」理解，不是按「页面」。bfcache 恢复会生成新 id，聚合必须按 id 分组累加 `delta`。把 `v4-` 当 UUID 存进 UUID 列，是这套设计最容易踩的坑。
