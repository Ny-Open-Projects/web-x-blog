# 深入前端: 前端工程化-Plugin钩子体系与Tapable

> 插件的本质是类，类的 `apply` 是唯一入口，入口里做的事只有一件：往钩子上挂函数。真正决定插件能力上限的，是 Tapable 那十种钩子的语义差异。这篇从 `apply` 讲到 `HookCodeFactory`，把 tap、stage、bail、waterfall 讲透。

## 纲要

- 插件的最小形态
- `apply` 为什么是唯一入口
- Tapable 在 webpack 里的位置
- 十种钩子的语义
  - Sync 系列
  - Async 系列
  - Bail、Waterfall、Loop 三个修饰符
- 注册方式与调用方式必须匹配
- 排序：`stage` 与 `before`
- 异步释放：callback 与 Promise 两条路
- 拦截器 `intercept`
- Tapable 的实现原理
  - tap 只是把函数存进数组
  - 动态生成调用函数
  - 编译缓存与性能取舍
- 为什么不用 EventEmitter
- 自定义 Hook 与独立使用
- 常见误用与排查
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 插件的最小形态

一个能跑的最小插件只有十几行：

```javascript
class HelloPlugin {
  apply(compiler) {
    compiler.hooks.done.tap('HelloPlugin', (stats) => {
      console.log('build done in', stats.toJson({ all: false }).time, 'ms')
    })
  }
}

module.exports = HelloPlugin
```

用的时候 `plugins: [new HelloPlugin()]`。三个要素：一个类、一个 `apply` 方法、一次 `tap` 注册。

loader 与 plugin 的本质区别在于：loader 是函数、plugin 是类。这个区分不是为了背书，而是为了理解两者的扩展点完全不同：函数只能处理单个模块的字符串，类能持有状态并挂到整个生命周期上。

## apply 为什么是唯一入口

webpack 在处理 `plugins` 数组时，做的事情是遍历每一项，调用它的 `apply(compiler)`。没有别的约定，也不需要继承任何基类。

```javascript
// webpack 内部大致逻辑
for (const plugin of options.plugins) {
  if (typeof plugin === 'function') {
    plugin.call(compiler, compiler)
  } else {
    plugin.apply(compiler)
  }
}
```

注意这个分支：如果 `plugins` 里放的是函数，webpack 会直接以 `compiler` 为 `this` 调用它。所以一个函数也能当插件用：

```javascript
function SimplePlugin(compiler) {
  compiler.hooks.emit.tap('SimplePlugin', (compilation) => {
    // ...
  })
}
```

这种写法能用，但丢了类带来的两样东西：构造函数参数（插件配置）和实例状态。真实插件几乎都写成类，就是为了在 `constructor` 里接收选项、在 `apply` 里闭包持有它。

`apply` 只被调用一次，时机是所有插件按数组顺序依次注册，早于任何编译动作。所以 `apply` 里不应该做耗时操作，也不应该假设文件已经存在。它的职责就是把函数挂到钩子上，仅此而已。

## Tapable 在 webpack 里的位置

webpack 的整个生命周期就是一张钩子表，全部由 Tapable 提供。`Compiler` 与 `Compilation` 各自持有一批钩子，插件通过在钩子上 `tap` 来介入。

```mermaid
graph TD
    A[Plugin 实例] --> B[apply compiler]
    B --> C[compiler.hooks.xxx.tap]
    C --> D[Hook 实例]
    D --> E[Tapable 内部 tap 数组]
    E --> F[webpack 调用 callAsync]
    F --> G[按顺序执行所有 tap]
```

这个结构有一个隐含的好处：插件之间不直接引用。A 插件不知道 B 插件的存在，它们只共享钩子这个通信媒介。新增一个插件不会影响已有插件，只要不改钩子语义。

## 十种钩子的语义

Tapable 的钩子由两个维度组合而成：同步或异步、串行或并行，再叠加三个修饰符（Bail、Waterfall、Loop）。

| 钩子 | 执行方式 | 返回值处理 | 典型用途 |
|---|---|---|---|
| `SyncHook` | 串行同步 | 忽略 | 通知类，`done` 的同步版本 |
| `SyncBailHook` | 串行同步 | 非 `undefined` 则中断 | 决策类，`shouldEmit` |
| `SyncWaterfallHook` | 串行同步 | 结果传给下一个 | 加工类，配置合并 |
| `SyncLoopHook` | 串行同步 | 非 `undefined` 则重跑 | 极少用 |
| `AsyncSeriesHook` | 串行异步 | 忽略 | `emit`、`afterEmit` |
| `AsyncSeriesBailHook` | 串行异步 | 非 `undefined` 则中断 | 异步决策 |
| `AsyncSeriesWaterfallHook` | 串行异步 | 结果传给下一个 | 异步加工 |
| `AsyncParallelHook` | 并行异步 | 忽略 | `make`，多个入口同时构建 |
| `AsyncParallelBailHook` | 并行异步 | 任一非 `undefined` 则中断 | 并行决策 |
| `AsyncSeriesLoopHook` | 串行异步 | 非 `undefined` 则重跑 | 极少用 |

三个修饰符的语义值得展开。

**Bail**：任何一个 tap 返回非 `undefined`，后续 tap 不再执行，返回值作为整个 `call` 的结果。它适合「谁先给出结论就听谁的」场景，webpack 的 `shouldEmit` 就是 `SyncBailHook`，任何一个插件说不要产出，构建就停在写盘前。

**Waterfall**：每个 tap 的返回值作为下一个 tap 的第一个参数。它适合链式加工，比如配置归一化，每个插件都可以在上一个结果上继续改。

**Loop**：tap 返回非 `undefined` 就重新从头执行，直到所有 tap 都返回 `undefined`。webpack 内部几乎不用，写业务插件更不该用，很容易写出死循环。

## 注册方式与调用方式必须匹配

这是初学者最常踩的坑，报错信息还很隐晦。

| 钩子类型 | 注册方法 | webpack 调用方法 |
|---|---|---|
| `Sync*` | `tap` | `call` |
| `AsyncSeries*` / `AsyncParallel*` | `tapAsync` 或 `tapPromise` | `callAsync` 或 `promise` |

用 `tap` 注册异步钩子，回调函数拿不到最后一个 `callback` 参数，函数体里调 `callback()` 直接报 `callback is not a function`。反过来用 `tapAsync` 注册同步钩子，函数永远不会被释放，构建挂住。

判断方法只有一条：去源码里看钩子的构造语句。

```javascript
// Compiler.js 里节选
this.hooks = {
  initialize: new SyncHook(['compiler']),
  shouldEmit: new SyncBailHook(['compilation']),
  emit: new AsyncSeriesHook(['compilation']),
  afterEmit: new AsyncSeriesHook(['compilation']),
  done: new AsyncSeriesHook(['stats']),
  make: new AsyncParallelHook(['compilation']),
}
```

看到 `new SyncHook` 就用 `tap`，看到 `Async` 就用 `tapAsync` 或 `tapPromise`。

## 排序：stage 与 before

同一个钩子上挂了多个 tap，执行顺序默认按注册顺序。但插件是独立安装的，注册顺序由 `plugins` 数组决定，靠数组顺序控制执行先后太脆弱。Tapable 提供了两种显式排序：

```javascript
compiler.hooks.emit.tap({ name: 'A', stage: -10 }, fnA)
compiler.hooks.emit.tap({ name: 'B', stage: 10 }, fnB)
compiler.hooks.emit.tap({ name: 'C', before: ['B'] }, fnC)
```

`stage` 是数字，越小越先执行，默认 0。`before` 是名字数组，表示排在这些 tap 之前。两者可以混用，`stage` 决定大顺序，`before` 处理局部依赖。

`processAssets` 把 `stage` 用到了极致，官方定义了一组常量：

| 常量 | 值 | 用途 |
|---|---|---|
| `PROCESS_ASSETS_STAGE_ADDITIONAL` | -2000 | 追加额外产物 |
| `PROCESS_ASSETS_STAGE_PRE_PROCESS` | -1000 | 预处理 |
| `PROCESS_ASSETS_STAGE_DERIVED` | -200 | 由产物派生的文件 |
| `PROCESS_ASSETS_STAGE_ADDITIONS` | -100 | 加 banner、加版权 |
| `PROCESS_ASSETS_STAGE_OPTIMIZE` | 100 | 通用优化 |
| `PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE` | 400 | 压缩 |
| `PROCESS_ASSETS_STAGE_REPORT` | 5000 | 生成报告 |

用常量而不是魔法数字，是为了语义化：不必记住数值，也不会把某个阶段的数值记串。裸数字既不报错也读不出意图，事后排查时很难对上是哪个阶段。

## 异步释放：callback 与 Promise 两条路

同一个异步钩子，`tapAsync` 和 `tapPromise` 可以混用，Tapable 内部统一处理。

```javascript
// callback 风格
compiler.hooks.emit.tapAsync('A', (compilation, callback) => {
  uploadToCdn(compilation.assets)
    .then(() => callback())
    .catch((err) => callback(err))
})

// Promise 风格
compiler.hooks.emit.tapPromise('B', async (compilation) => {
  await uploadToCdn(compilation.assets)
})
```

两种写法等价，但 `tapPromise` 更安全，因为 `async` 函数抛出的异常会自动转成 rejection，不会漏掉分支。`tapAsync` 必须手动在每个分支调 callback，包括 `catch`。

串行钩子最怕的就是「占着位置不释放」：`AsyncSeriesHook` 是串行的，前一个 tap 不调 callback，后面所有 tap 永远在等。这个特性让漏调 callback 的后果特别严重，不是报错，是整个构建静默停住。

## 拦截器 intercept

Tapable 支持注册拦截器，能在不修改 tap 的前提下插入逻辑：

```javascript
compiler.hooks.emit.intercept({
  call: (compilation) => console.log('emit called'),
  tap: (tapInfo) => console.log('tap registered:', tapInfo.name),
  register: (tapInfo) => tapInfo,
  loop: () => {},
})
```

四个钩子分别对应：`call` 在钩子被调用时触发，`tap` 在每次 tap 执行前触发，`register` 可以改写 tap 信息，`loop` 在 Loop 钩子每轮开始时触发。

拦截器的实战价值有两个。一是做插件性能分析，统计每个 tap 的耗时，比在业务插件里埋点干净得多。二是做临时开关，按环境跳过某些 tap。webpack 自己的 `ProgressPlugin` 就用了 `intercept` 来统计编译进度。

## Tapable 的实现原理

### tap 只是把函数存进数组

```javascript
// 简化后的 SyncHook
class SyncHook {
  constructor(args) {
    this._args = args
    this.taps = []
  }

  tap(options, fn) {
    if (typeof options === 'string') options = { name: options }
    this._insert(options, fn)
  }

  call(...args) {
    for (const tap of this.taps) {
      tap.fn(...args)
    }
  }
}
```

真实实现比这复杂，但主干就这两步：注册时按 `stage` 插入有序位置，调用时依次执行。`_insert` 里做的是二分或线性插入，保证 `before` 和 `stage` 的语义。

### 动态生成调用函数

Tapable 的关键优化在调用阶段。它不是用 `for` 循环加 `apply`，而是用 `new Function` 拼出一段扁平的调用代码：

```javascript
// 概念演示：三个 tap 时生成的函数大致长这样
const compiled = new Function('compilation', `
  var _fn0 = _taps[0].fn;
  _fn0(compilation);
  var _fn1 = _taps[1].fn;
  _fn1(compilation);
  var _fn2 = _taps[2].fn;
  _fn2(compilation);
`)
```

这样做的收益是把循环开销、参数数组的展开开销都省掉。webpack 一次构建要触发成百上千次钩子，每次省几十纳秒，累计起来是可观的。这段生成逻辑由 `HookCodeFactory` 负责，不同钩子类型对应不同的模板。

代价是首次调用要做一次字符串拼接与编译。Tapable 用缓存解决：`_call` 函数按 tap 数量生成一次，之后 tap 不变就一直复用。所以插件的 `apply` 阶段完成后，钩子调用的开销基本稳定。

### 编译缓存与性能取舍

缓存有一个前提：tap 列表不变。如果运行时动态增删 tap，Tapable 会把缓存置空，下次调用重新生成。这就是为什么插件应该在 `apply` 里一次性注册完，不要在编译过程中动态 `tap`。

动态 tap 还有一种隐性风险：`watch` 模式下每次编译都 `tap` 一次，第二次编译时同一个函数被注册两遍，逻辑执行两次。这个问题不报错，表现为上传了两遍、日志打了两遍。

## 为什么不用 EventEmitter

Node 的 `EventEmitter` 也能做「注册与触发」，但它缺三样东西。

第一，缺同步返回值语义。`EventEmitter` 的 `emit` 返回布尔值表示有没有监听器，监听器的返回值直接被丢弃。Tapable 的 Bail 和 Waterfall 都依赖返回值，这在 `EventEmitter` 上做不到。

第二，缺异步编排。`EventEmitter` 触发监听器是同步的，异步监听器的完成无法被等待。Tapable 的 `AsyncSeriesHook` 保证串行等待，`AsyncParallelHook` 保证全部完成后再继续。

第三，缺顺序控制。`EventEmitter` 只有注册顺序，没有 `stage` 和 `before`。

一句话概括：`EventEmitter` 是广播，Tapable 是可编排的流水线。webpack 需要后者。

## 自定义 Hook 与独立使用

Tapable 是独立包，可以脱离 webpack 用在自己的框架里：

```javascript
const { SyncHook, AsyncSeriesHook } = require('tapable')

class Uploader {
  constructor() {
    this.hooks = {
      beforeUpload: new AsyncSeriesHook(['file']),
      transform: new SyncWaterfallHook(['file']),
      done: new SyncHook(['file', 'result']),
    }
  }

  async upload(file) {
    await this.hooks.beforeUpload.promise(file)
    const transformed = this.hooks.transform.call(file)
    const result = await doUpload(transformed)
    this.hooks.done.call(transformed, result)
    return result
  }
}
```

这段代码里有个细节：`AsyncSeriesHook` 的调用方法是 `promise(...)` 或 `callAsync(...)`。写成 `promiseAsync` 会得到 `TypeError: this.hooks.beforeUpload.promiseAsync is not a function`——报错点落在调用行、错误信息里没有 hook 名，所以排查时容易怀疑到别处。同理，`SyncWaterfallHook` 必须用 `call`，用 `promise` 也拿不到返回值。

自定义 Hook 的价值在于把「扩展点」从代码里抽出来。业务代码里那些越来越多、越来越乱的 `if (typeof options.onXxx === 'function')`，本质上就是在手写一个功能残缺的 Tapable。

## 常见误用与排查

| 现象 | 根因 | 处理 |
|---|---|---|
| `callback is not a function` | 用 `tap` 注册了异步钩子 | 改 `tapAsync` 或 `tapPromise` |
| 构建停在某个阶段 | 异步 tap 某分支没释放 | 检查 catch 分支 |
| 插件逻辑执行两次 | 编译期动态 tap，watch 下重复注册 | 注册全部放到 `apply` |
| 顺序不受控 | 依赖 `plugins` 数组顺序 | 用 `stage` 与 `before` |
| Bail 钩子被意外中断 | 某个 tap 返回了非 `undefined` | 不需要中断就显式 `return undefined` |
| 生成函数报错难读 | 动态编译的代码行号对不上 | 用 `intercept` 定位具体 tap |

## API 速览

| API | 所属 | 作用 | 注意点 |
|---|---|---|---|
| `hook.tap(opts, fn)` | Tapable | 注册同步 tap | 仅 `Sync*` |
| `hook.tapAsync(opts, fn)` | Tapable | 注册回调式异步 tap | 必须调 callback |
| `hook.tapPromise(opts, fn)` | Tapable | 注册 Promise 式异步 tap | 返回 Promise |
| `hook.call(...args)` | Tapable | 同步调用 | 仅 `Sync*` |
| `hook.callAsync(...args, cb)` | Tapable | 异步调用 | 全部完成才回调 |
| `hook.promise(...args)` | Tapable | 返回 Promise | 推荐用法 |
| `hook.intercept(opts)` | Tapable | 注册拦截器 | `call`、`tap`、`register` |
| `tap({ stage: n })` | Tapable | 按数字排序 | 越小越先 |
| `tap({ before: [] })` | Tapable | 排到指定 tap 前 | 按名字匹配 |
| `compiler.hooks` | webpack | 生命周期钩子集合 | 类型看源码构造 |
| `compilation.hooks` | webpack | 编译过程钩子集合 | 细粒度优化在这里 |

## Demo 简单示例

下面这个插件演示了四种钩子语义的实际差别，可以直接跑起来看输出顺序。

```javascript
const {
  SyncHook,
  SyncBailHook,
  SyncWaterfallHook,
  AsyncSeriesHook,
} = require('tapable')

// 1. 普通同步：全部执行，返回值丢弃
const notify = new SyncHook(['msg'])
notify.tap('a', (msg) => console.log('notify a:', msg))
notify.tap('b', (msg) => console.log('notify b:', msg))
notify.call('hello')

// 2. Bail：第一个非 undefined 的返回值终止后续
const decide = new SyncBailHook(['ctx'])
decide.tap('allow', (ctx) => (ctx.ok ? undefined : 'blocked'))
decide.tap('fallback', (ctx) => (ctx.ok ? 'fallback' : undefined))
console.log('bail result:', decide.call({ ok: false }))

// 3. Waterfall：上一个的返回值成为下一个的入参
const transform = new SyncWaterfallHook(['code'])
transform.tap('add-banner', (code) => `/* banner */\n${code}`)
transform.tap('minify', (code) => code.replace(/\s+/g, ' '))
console.log('waterfall result:', transform.call('const a = 1;'))

// 4. 异步串行：必须逐个释放
const pipeline = new AsyncSeriesHook(['file'])
pipeline.tapPromise('step1', async (file) => {
  console.log('step1', file)
})
pipeline.tapPromise('step2', async (file) => {
  console.log('step2', file)
})

pipeline.promise('index.js').then(() => console.log('pipeline done'))
```

输出会清楚显示：`notify` 两个都执行；`decide` 在第一个 tap 返回 `blocked` 后停下，`fallback` 没跑；`transform` 的结果带上了 banner 又被压成一行；`pipeline` 严格按 step1、step2 的顺序。

把 `SyncBailHook` 换成 `SyncHook`，`decide` 的返回值就变成 `undefined`，因为 `SyncHook` 丢弃返回值。这个对比能一次性讲清 Bail 的意义。

## 项目难点与解决方案

### 难点一：插件顺序在不同机器上不一致

现状：本地构建产物正常，CI 上某个产物少了 banner。两个环境装的插件版本相同，`plugins` 数组也相同。

原因：两个插件都挂在 `processAssets` 上，却都没写 `stage`，执行顺序取决于注册顺序。某个插件在 `apply` 里根据条件动态注册，条件在两个环境不同，顺序就变了。

解法：所有会修改同一份产物的插件都显式声明 `stage`，用官方的 `PROCESS_ASSETS_STAGE_*` 常量。规则上要求「改同一份 assets 的插件不能依赖默认顺序」，这条写进团队的插件接入规范。

### 难点二：异步插件让构建随机超时

现状：构建偶发卡在 `emit` 阶段，十分钟后进程被 CI 杀掉。

原因：插件里用 `tapAsync` 注册，CDN 上传失败时走了 `catch`，`catch` 里只上报了监控没调 `callback`。`AsyncSeriesHook` 串行等待，一个不释放就全线阻塞。

解法：统一改用 `tapPromise` 加 `async` 函数，异常自动转 rejection，Tapable 会中断并报错，不会静默挂住。存量代码加一层包装，把 `tapAsync` 的回调收敛到 `finally`。

### 难点三：动态注册导致 watch 模式逻辑重复

现状：开发态保存两次，产物里的资源被上传了两次，CDN 上出现重复文件。

原因：插件在 `compilation` 钩子里调 `tap` 注册子钩子，每次编译都注册一次。`Compilation` 是新建的，但 `Compiler` 上的钩子列表没有清空，累积了两份。

解法：子钩子要注册在本次 `compilation` 实例的 `hooks` 上，而不是 `compiler.hooks` 上，这样随 `Compilation` 一起销毁。如果确实要注册到 `compiler`，先 `tap` 一个带唯一 `name` 的 tap，并在注册前判断是否已存在。

## 面试考点精讲

### 题目1：webpack 插件的本质是什么，apply 里应该做什么？

**【标准答案】**
> 插件是一个带 apply 方法的类，apply 的唯一职责是把函数挂到 compiler 的钩子上，不做任何耗时或依赖文件状态的操作。

① **本质是类**：webpack 遍历 `plugins` 数组，对每一项调用 `apply(compiler)`。如果项是函数，会直接以 `compiler` 为 `this` 调用。类的好处是能在 `constructor` 接收配置、在闭包里持有状态。

② **apply 只执行一次**：在所有插件注册阶段调用，早于任何文件读取。所以它不能做 IO，也不能假设某个文件已存在。

③ **能力来自钩子**：插件能做什么，完全取决于它挂了哪个钩子。挂 `emit` 只能改产物，挂 `make` 才能加模块，挂 `done` 只能读 `stats`。

④ **为什么不提供基类**：webpack 不要求继承，是为了降低接入成本，任何类加一个 `apply` 就能用。代价是没有统一的生命周期管理，插件必须自己保证注册的对称性。

**【机制串联】**
`plugins` 数组 → 逐个 `apply(compiler)` → `compiler.hooks.xxx.tap` → Tapable 存入 tap 数组 → 构建到对应阶段 `call` → 依次执行。

**【场景延伸】**
- 插件需要读取自身配置怎么办？答：在 `constructor` 存到实例上，`apply` 里闭包引用，不要挂在 `compiler` 上污染全局。
- 想让插件只在开发态生效怎么做？答：在 `apply` 里判断 `compiler.options.mode`，不满足就直接 `return`，不注册任何钩子。

**【追问】**
- `apply` 里能改 `compiler.options` 吗？答：能改但不建议，配置在整条链路共享，改了会影响其他插件，属于隐式耦合。
- 插件能注册自己的钩子吗？答：能，但要注意挂在 `compiler` 上的会跨编译存活，挂在 `compilation` 上的随编译销毁。

**【易错】** 在 `apply` 里做文件读写或网络请求，导致构建在还没开始时就被拖慢甚至失败。

### 题目2：Tapable 的钩子分几类，Bail、Waterfall、Loop 分别解决什么问题？

**【标准答案】**
> 两个维度组合出十种钩子：同步与异步、串行与并行，再叠加 Bail、Waterfall、Loop 三个返回值修饰符。

① **基础维度**：`Sync` 与 `Async` 决定是否等待，`Series` 与 `Parallel` 决定是否串行。`AsyncSeriesHook` 串行等待，一个不释放全线阻塞；`AsyncParallelHook` 同时启动，全部完成才继续。

② **Bail 是短路**：任一 tap 返回非 `undefined` 就中断，返回值作为整个调用的结果。webpack 的 `shouldEmit` 用它做「谁说不发就不发」的决策。

③ **Waterfall 是接力**：每个 tap 的返回值作为下一个 tap 的入参，适合链式加工，比如配置归一化、源码转换。

④ **Loop 是重跑**：tap 返回非 `undefined` 就从头再来，直到全部返回 `undefined`。webpack 内部几乎不用，业务插件更不该用，容易写出死循环。

**【机制串联】**
`tap` 注册时按 `stage` 与 `before` 插入有序数组 → 首次调用生成扁平化函数并缓存 → 按类型决定串行或并行、是否检查返回值。

**【场景延伸】**
- 要在产物生成前判断「该不该继续」，选哪种钩子？答：`SyncBailHook` 或 `AsyncSeriesBailHook`，返回非 `undefined` 即中断。
- 多个插件依次给同一段代码加东西，选哪种？答：`SyncWaterfallHook`，每个 tap 拿到上一个的输出继续加工。

**【追问】**
- Bail 钩子里返回 `false` 会中断吗？答：会，判断条件是「非 undefined」，`false`、`0`、空字符串都算有效返回值。
- 并行钩子能保证顺序吗？答：不能，只保证全部完成，完成顺序取决于各自耗时。

**【易错】** 在 Bail 钩子的 tap 里无意返回了值（比如箭头函数直接写 `arr.push(x)` 返回了新长度），导致后续插件被静默跳过。

### 题目3：Tapable 为什么比 EventEmitter 快，它是怎么做到的？

**【标准答案】**
> 它用动态生成的扁平函数替代循环调用，并按 tap 数量缓存生成结果，把每次调用的解释开销压到接近手写代码。

① **注册阶段只存数组**：`tap` 把函数按 `stage` 插入有序数组，没有额外包装，也没有事件名哈希查找。

② **调用阶段动态编译**：首次调用时用 `new Function` 按 tap 数量拼出一段顺序调用的代码，参数直接以形参传递，省掉 `for` 循环和 `apply` 展开数组的开销。

③ **结果缓存**：生成函数按 tap 列表缓存，tap 不变就一直复用。所以插件的 `apply` 一次性注册完之后，调用开销稳定且极低。

④ **为什么不用 EventEmitter**：`EventEmitter` 的 `emit` 丢弃监听器返回值，无法实现 Bail 与 Waterfall；触发是同步的，无法等待异步完成；也没有 `stage` 顺序控制。它擅长广播，不擅长编排。

**【机制串联】**
`tap` 插入有序数组 → 首次 `call` 触发 `HookCodeFactory` 拼字符串 → `new Function` 编译 → 缓存 → 后续调用直接执行扁平函数。

**【场景延伸】**
- 运行时动态增删 tap 会怎样？答：缓存失效，下次调用重新生成，频繁增删会让性能退化到接近解释执行。
- 生成函数报错时行号对不上怎么办？答：用 `intercept` 的 `tap` 钩子定位具体插件，或临时改回同步循环调试。

**【追问】**
- 动态生成代码有安全风险吗？答：输入是框架自己拼的模板，不含用户数据，风险可控；不要把这个模式用在拼接外部字符串的场景。
- 为什么 webpack 一次构建要触发上千次钩子？答：每个模块的构建、每个 chunk 的优化都有钩子，插件生态靠这些细粒度扩展点工作。

**【易错】** 把 Tapable 当成 EventEmitter 用，在 Bail 钩子里写无返回值的逻辑却期待中断，或者在并行钩子里依赖执行顺序。

## 参考文档

- Tapable 仓库与文档：https://github.com/webpack/tapable
- webpack 插件编写指南：https://webpack.js.org/contribute/writing-a-plugin/
- webpack Compiler 钩子列表：https://webpack.js.org/api/compiler-hooks/
- webpack Compilation 钩子列表：https://webpack.js.org/api/compilation-hooks/
- webpack processAssets 阶段常量：https://webpack.js.org/api/compilation-hooks/#processassets
- Node.js EventEmitter 文档：https://nodejs.org/api/events.html
- webpack 插件生态示例：https://webpack.js.org/plugins/

## 总结

插件体系这一块，记住四句话。

第一，插件是类，`apply` 是唯一入口，入口里只挂钩子，不做别的。所有「插件里能不能做 X」的问题，答案都是「看你挂在哪个钩子」。

第二，注册方式必须匹配钩子类型。`Sync` 用 `tap`，`Async` 用 `tapAsync` 或 `tapPromise`。判断依据是源码里的构造语句，不是文档里的描述。

第三，三个修饰符定语义。Bail 短路，Waterfall 接力，Loop 重跑。选错修饰符不会报错，只会让逻辑在不该停的地方停、在该传值的地方丢值。

第四，Tapable 快在动态编译加缓存。这个设计的前提是 tap 列表稳定，所以插件要一次性注册完，不要在编译过程中动态 `tap`，否则既丢性能又容易重复执行。

最后是一条工程习惯：所有会修改同一份产物的插件都显式写 `stage`。默认顺序在单机上永远是对的，在多环境里迟早出问题。
