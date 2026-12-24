# 深入前端: 前端工程化-Webpack5编译主流程Compiler与Compilation

> 写插件的人多，说得清 `compiler` 和 `compilation` 分工的人少。前者是整台构建机器的调度中心，后者是一次编译的账本。把这两个对象分开看，`emit` 里为什么能改产物、`make` 里为什么能加模块、`watch` 下为什么配置只读一次，全都能对上。

## 纲要

- 从一次 `webpack` 调用说起
- Compiler：贯穿进程的调度中心
  - 创建时机与持有物
  - `hooks` 是它唯一的对外接口
  - `run` 与 `watch` 两种驱动方式
- Compilation：一次编译的账本
  - 它到底装了什么
  - 与 Compiler 的创建关系
  - 为什么每次编译都要新建
- 主流程的九个节点
  - `beforeRun` 与 `run`
  - `thisCompilation` 与 `compilation`
  - `make` 与模块构建
  - `finishMake` 与 `seal`
  - `emit`、`afterEmit` 与写盘
  - `done` 与 `stats`
- 两个对象的职责边界
- 插件里拿到的是什么
- `stats` 对象的结构与用法
- 常见误用与排查
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 从一次 webpack 调用说起

命令行敲下 `webpack --config webpack.config.js`，实际发生的事比配置文件看起来多得多。

`webpack` 包的入口会先做两件事：校验配置、补齐默认值，然后调用 `createCompiler` 生成一个 `Compiler` 实例。这个实例把归一化后的配置、插件列表、以及一整套钩子都挂在自己身上。接着调用 `compiler.run(callback)`，构建才真正开始。

演示插件时打印一下 `apply` 方法的入参，控制台会输出一大坨对象，很多人第一眼认不出这是什么。答案就是 `Compiler` 实例。这个细节值得记住：**插件拿到的第一个参数永远是 `Compiler`，不是配置、不是编译结果。**

理解这条主线，后面所有钩子的位置才有意义：

```mermaid
graph TD
    A[webpack 函数] --> B[createCompiler]
    B --> C[Compiler 实例]
    C --> D[apply 所有插件]
    D --> E[compiler.run]
    E --> F[beforeRun / run]
    F --> G[newCompilation]
    G --> H[Compilation 实例]
    H --> I[thisCompilation / compilation]
    I --> J[make 构建模块]
    J --> K[finishMake 收尾、模块图封口]
    K --> L[compilation.hooks.seal 生成 chunk 与 assets]
    L --> M[afterCompile]
    M --> N[emit 写盘]
    N --> O[afterEmit]
    O --> P[done]
```

## Compiler：贯穿进程的调度中心

### 创建时机与持有物

`Compiler` 在 `webpack(config)` 阶段创建，早于任何文件被读取。它持有四样东西：

| 持有物 | 内容 | 生命周期 |
|---|---|---|
| `options` | 归一化后的完整配置 | 与进程同寿 |
| `hooks` | 全生命周期钩子集合 | 与进程同寿 |
| `webpack` | 对自身 API 的引用 | 与进程同寿 |
| `running` / `watchMode` | 运行状态标记 | 随构建状态变化 |

注意 `options` 的位置。它在 `Compiler` 上而不是在 `Compilation` 上，意味着配置在整条链路里是只读的、共享的。插件在 `apply` 里读 `compiler.options` 拿配置，不需要也不应该去改它。真要改行为，改的是后续阶段的产物，不是配置对象。

一句话总结：`Compiler` 代表的是「这台构建机器」，机器只有一台，配置只有一份。

### hooks 是它唯一的对外接口

`Compiler` 上挂着一整套钩子，数量多到第一次看源码会觉得吓人。它们全部由 `tapable` 提供，同步钩子、异步钩子、串行钩子、并行钩子各有各的语义。

```javascript
class AssetsMapPlugin {
  apply(compiler) {
    compiler.hooks.initialize.tap('AssetsMapPlugin', () => {
      console.log('initialize')
    })

    compiler.hooks.run.tapAsync('AssetsMapPlugin', (_compiler, callback) => {
      console.log('run')
      callback()
    })

    compiler.hooks.emit.tapAsync('AssetsMapPlugin', (compilation, callback) => {
      console.log('emit')
      callback()
    })

    compiler.hooks.done.tap('AssetsMapPlugin', (stats) => {
      console.log('done')
    })
  }
}
```

四行注册，覆盖了四个不同阶段。跑一次就能看到，控制台按 `initialize`、`run`、`emit`、`done` 的顺序打印，顺序和注册顺序无关，只和阶段先后有关。

这里有两个必须记住的细节。

第一，`run` 是 `AsyncSeriesHook`，必须用 `tapAsync` 注册，并在回调里调 `callback()` 释放。不调 `callback`，构建会停在这里不动，控制台既没有报错也没有进展。这类问题在本地调试时往往要卡上几分钟才反应过来，经验说法是「不要占着茅坑」。

第二，`initialize`、`emit` 这类钩子在不同版本里类型不同，注册方式要跟类型匹配。`tap` 注册异步钩子会拿到 `undefined` 的 callback，钩子照样往下走，等于该等的异步逻辑没被等；`tapAsync` 注册同步钩子则在注册阶段就直接抛错：`tapAsync is not supported on a SyncHook`。判断方法很直接：去 `Compiler` 源码里看钩子的构造语句，`new SyncHook` 用 `tap`，`new AsyncSeriesHook` 用 `tapAsync` 或 `tapPromise`。

### run 与 watch 两种驱动方式

开发态用 `watch`，生产态用 `run`，两者的差别直接决定了 `Compiler` 和 `Compilation` 的关系。

`run` 是一次性的：执行完 `done` 就结束，进程退出。

`watch` 是常驻的：文件变化触发 `invalid`，然后重新走一遍 `beforeCompile` 到 `done`。整个过程中 `Compiler` 始终是同一个实例，`Compilation` 每次都新建。

这就是为什么 `Compiler` 上的状态要谨慎写。在 `apply` 里挂一个 `let count = 0`，`watch` 模式下它会在多次编译之间累加；如果逻辑依赖「每次编译从零开始」，就必须把状态放到 `Compilation` 上，或者挂在 `compilation` 钩子里每次重建。

## Compilation：一次编译的账本

### 它到底装了什么

`Compilation` 是一次编译的全部中间结果，核心是四个集合：

| 字段 | 类型 | 内容 |
|---|---|---|
| `modules` | Set | 本次参与构建的所有模块对象 |
| `chunks` | Set | 本次生成的 chunk |
| `assets` | Object | 待写盘的产物，键是文件名，值是 source 对象 |
| `errors` / `warnings` | Array | 本次编译收集的问题 |

除此之外还有 `moduleGraph`，记录模块之间的依赖关系；`chunkGraph`，记录 chunk 与模块的映射。webpack 5 把这两张图独立出来，替代了 webpack 4 里模块对象上直接挂 `dependencies` 的做法，查询效率高很多。

`assets` 这个字段是插件最常碰的。前面那个 `AssetsMapPlugin` 的最后一步，就是在 `emit` 阶段读 `compilation.assets`，把本次构建产出的文件名整理成一份清单写出去：

```javascript
compiler.hooks.emit.tapAsync('AssetsMapPlugin', (compilation, callback) => {
  const list = Object.keys(compilation.assets)
    .map((name) => `- ${name} ${compilation.assets[name].size()} bytes`)
    .join('\n')

  compilation.assets['assets-map.md'] = {
    source: () => `# Assets in this build\n\n${list}\n`,
    size: () => list.length,
  }

  callback()
})
```

这里有个容易忽略的点：往 `compilation.assets` 里塞的对象必须实现 `source()` 和 `size()` 两个方法，webpack 5 还会要求 `buffer()` 用于二进制场景。只塞一个字符串，写盘阶段会直接抛错。

### 与 Compiler 的创建关系

`Compilation` 由 `Compiler` 创建，创建动作发生在 `newCompilation` 里，创建完立刻触发两个钩子：

- `thisCompilation`：拿到的 `compilation` 是本次编译的实例，此时还没有任何模块。
- `compilation`：语义相同，触发时机稍晚，主要给需要读取已初始化状态的插件用。

两个钩子都传 `(compilation, params)`。区别在官方文档里写得很清楚：`thisCompilation` 更早，适合注册只在本次编译生效的子钩子；`compilation` 兼容旧插件。新插件优先用 `thisCompilation`。

### 为什么每次编译都要新建

这是理解两个对象分工的关键。

`Compilation` 里装的是「本次」的模块、chunk、产物。如果复用，上一次的模块会留在 `modules` 里，增量构建时无法区分哪些是本次新增、哪些是残留，tree shaking 和 chunk 拆分都会算错。

新建的代价是要重新走一遍模块解析。webpack 5 用文件系统缓存和模块缓存把这块成本压了下来，但语义上仍然是「一次编译一本账」。

一句话记法：`Compiler` 是机器，`Compilation` 是本子。机器一直开着，本子每次换新的。

## 主流程的九个节点

下面按执行顺序把关键节点串一遍，每个节点标注钩子类型和典型用途。

| 顺序 | 钩子 | 类型 | 此时能做什么 |
|---|---|---|---|
| 1 | `beforeRun` | AsyncSeriesHook | 构建前准备，清缓存、校验环境 |
| 2 | `run` | AsyncSeriesHook | 同上，语义更偏「已开始」 |
| 3 | `thisCompilation` | SyncHook | 注册本次编译专属的子钩子 |
| 4 | `make` | AsyncParallelHook | 往模块图里加自定义模块 |
| 5 | `finishMake` | AsyncSeriesHook | `make` 收尾，模块图封口前最后一次加模块的机会 |
| 6 | `compilation.hooks.seal` | SyncHook | 生成 chunk、优化、产出 assets |
| 7 | `emit` | AsyncSeriesHook | 产物已生成，写盘前最后修改机会 |
| 8 | `afterEmit` | AsyncSeriesHook | 写盘完成，上传 CDN、发通知 |
| 9 | `done` | AsyncSeriesHook | 拿到 `stats`，输出报告 |

### beforeRun 与 run

这两个钩子都是 `AsyncSeriesHook`，回调参数只有一个 `Compiler` 实例，没有 `compilation`——表里第 1、2 行专门标出来，就是因为这里最容易写错形参名。`beforeRun` 在 `compiler.run()` 进入构建前触发，适合清缓存、校验环境、记开始时间戳；`run` 紧随其后，语义更偏「已经跑起来了」。

要注意 `watch` 走的是 `compiler.hooks.watchRun`，`beforeRun` 和 `run` 都不触发。跨编译的起始时间戳如果只挂在 `beforeRun` 上，watch 模式下它永远是初始值，`done` 里减出来的就是一串无效数字。后面 Demo 会专门处理这个坑。

### thisCompilation 与 compilation

这两个钩子在 `newCompilation` 之后依次触发，参数同为 `(compilation, params)`，都不属于「构建启停」链条，而是「新账本已经建好」的通知。`thisCompilation` 更早，此时还没有任何模块，适合注册只在本轮生效的子钩子——Demo 里的 `processAssets` 就挂在这里；`compilation` 稍晚，主要给仍按旧语义取 `compilation` 的插件留兼容。`params` 里带着 `normalModuleFactory` 与 `contextModuleFactory`，需要替换模块工厂的插件从这两个钩子的第二参取。

### make 与模块构建

`make` 是模块图的入口。默认实现里，webpack 会从 `entry` 出发，用 `EntryPlugin` 注册的工厂创建入口模块，然后递归处理依赖。

自定义模块就挂在这里：

```javascript
const RawModule = require('webpack/lib/RawModule')

compiler.hooks.make.tapAsync('InjectPlugin', (compilation, callback) => {
  const module = new RawModule('export default 42', 'virtual-module.js')
  compilation.addModule(module)
  callback()
})
```

`addModule` 之后还要处理依赖，否则这个模块不会进入任何 chunk。更规范的做法是用 `compilation.addModule` 配合 `moduleGraph` 手动连边，或者直接用 loader 在源码层注入，避免碰模块图。

### finishMake 与 seal

`finishMake` 是 `make` 的收尾钩子，`AsyncSeriesHook`，挂在 `Compiler` 上。模块图在这里封口，之后再加模块就得走更底层的接口，所以「最后一次补模块」的机会落在这个钩子上。与它对应的 `compilation.hooks.finishModules` 更偏「模块都建完了」的通知，只读不写。

`seal` 不在 `Compiler` 上，它在 `Compilation` 上，是整条链路里最重的一段。它做四件事：按入口和动态导入切 chunk、执行各种优化（tree shaking、代码分割、压缩）、为每个 chunk 生成代码、把代码包装成 asset 放进 `compilation.assets`。

`seal` 内部还有一串子钩子：`optimizeDependencies`、`optimizeModules`、`optimizeChunks`、`optimizeTree`、`afterOptimizeTree`、`optimizeChunkAssets`、`afterSeal`。这些钩子和 `seal` 本身一样，都在 `Compilation` 上，不是 `Compiler` 上的。

这也是初学者最容易混的一点：`compilation.hooks.seal` 只在封包开始时触发一次，细粒度优化钩子同在 `compilation.hooks` 上。`Compiler` 那一套只管构建启停，想在 chunk 拆分阶段介入，得用 `compilation.hooks.optimizeChunks`。

### emit 与写盘

`emit` 触发时，`compilation.assets` 已经完整，但磁盘上还什么都没写。这是修改产物的最后机会，也是大多数产物处理插件的落脚点。

写盘由 `Compiler` 的 `emitAssets` 完成，它遍历 `assets`，对每一项调用 `source()` 拿到内容，写入 `output.path`。`emit` 里把某个 asset 删掉，文件就不会生成；替换 `source` 方法，写出去的就是新内容。

### done 与 stats

`done` 传的是 `stats` 对象，不是 `compilation`。`stats` 是从 `compilation` 汇总出来的只读视图，提供 `toJson()`、`hasErrors()`、`toString()` 等方法。

打印 `stats` 看到的那些字段，本质是 `compilation` 的投影：

```javascript
compiler.hooks.done.tap('ReportPlugin', (stats) => {
  const info = stats.toJson({ assets: true, modules: false, chunks: false })
  console.log(info.assets.map((a) => `${a.name} ${a.size}`))
  if (stats.hasErrors()) {
    console.error(stats.toString({ colors: true }))
  }
})
```

注意 `toJson` 的参数。默认会序列化全部信息，大项目上这个对象能有几十 MB，打印一次能让终端卡住。只取需要的字段，是写构建报告的基本功。

## 两个对象的职责边界

| 维度 | Compiler | Compilation |
|---|---|---|
| 创建次数 | 每个 `webpack()` 调用一次 | 每次编译一次 |
| 生命周期 | 进程级，watch 下长期存活 | 单次编译，结束后可回收 |
| 持有配置 | 是，`options` | 否，通过构造参数拿到引用 |
| 持有产物 | 否 | 是，`assets` |
| 持有模块图 | 否 | 是，`moduleGraph` 与 `chunkGraph` |
| 对外接口 | 全局生命周期钩子 | 编译过程钩子 |
| 典型用途 | 注册插件、控制构建启停 | 改模块、改 chunk、改产物 |

有个判断口诀：**跨编译要记住的东西放 `Compiler`，单次编译的东西放 `Compilation`。** 构建计时器、上一次的产物清单，这类需要跨编译对比的状态属于前者；本次的模块列表、临时产物属于后者。

## 插件里拿到的是什么

同一个插件，在不同钩子里拿到的参数完全不同，这是读源码时最需要盯住的地方。

| 钩子 | 第一个参数 | 第二个参数 |
|---|---|---|
| `compiler.hooks.run` | `compiler` | 无 |
| `compiler.hooks.thisCompilation` | `compilation` | `params` |
| `compiler.hooks.make` | `compilation` | 无 |
| `compiler.hooks.emit` | `compilation` | 无 |
| `compiler.hooks.done` | `stats` | 无 |
| `compilation.hooks.optimizeChunks` | `chunks` | `chunkGroups` |

一句话点得很到位：loader 里拿到的是源文件内容，插件里拿到的才是编译产物。这句话的准确版本是：loader 处理单个模块的源码字符串，插件处理整个 `compilation`，能摸到模块、chunk 和最终产物，但摸不到「未经处理的源码」。

这个区别决定了很多需求该用哪个扩展点。要给所有 JS 文件加一行 banner，用 loader 或者 `banner-plugin` 更合适；要按产物大小生成一份报告，只能在 `emit` 或 `done` 里做。

## 常见误用与排查

| 现象 | 根因 | 处理 |
|---|---|---|
| 构建卡住无输出 | 异步钩子里没调 `callback` | 检查 `tapAsync` 的每个分支 |
| `callback is not a function` | 用 `tap` 注册了异步钩子 | 改成 `tapAsync` 或 `tapPromise` |
| 插件在 watch 下只生效一次 | 状态挂在 `apply` 的闭包里 | 状态挪到 `compilation` 钩子内重建 |
| `emit` 里改的产物没生效 | 改的是副本或没实现 `source` | 直接改 `compilation.assets` 对应项 |
| 打印 `stats` 导致卡顿 | `toJson()` 全量序列化 | 传字段白名单 |
| 自定义模块没进包 | 只 `addModule` 没连依赖 | 用 loader 注入或手动连边 |

## API 速览

| API | 所属 | 作用 | 注意点 |
|---|---|---|---|
| `webpack(config)` | webpack | 创建 `Compiler` | 返回实例，不自动运行 |
| `compiler.run(cb)` | Compiler | 单次构建 | 回调参数是 `stats` |
| `compiler.watch(opts, cb)` | Compiler | 监听构建 | 返回 `watching`，需手动 `close` |
| `compiler.hooks.<name>.tap` | Compiler | 注册同步钩子 | 仅用于 `Sync*` |
| `compiler.hooks.<name>.tapAsync` | Compiler | 注册异步钩子 | 必须调 `callback` |
| `compiler.hooks.<name>.tapPromise` | Compiler | 注册 Promise 钩子 | 返回 Promise 即可 |
| `compilation.addModule` | Compilation | 加入模块 | 还要处理依赖 |
| `compilation.assets` | Compilation | 待写盘产物 | 值需实现 `source` 与 `size` |
| `compilation.errors.push` | Compilation | 收集错误 | 会让构建失败 |
| `stats.toJson(opts)` | Stats | 结构化输出 | 传字段白名单 |
| `stats.hasErrors()` | Stats | 是否有错 | 比字符串匹配可靠 |

## Demo 简单示例

下面这个插件同时用了 `Compiler` 与 `Compilation` 两层钩子，功能是给每次构建产出一份清单，并统计构建耗时。

```javascript
const webpack = require('webpack')
const fs = require('fs')
const path = require('path')

class BuildReportPlugin {
  constructor(options = {}) {
    this.filename = options.filename || 'build-report.md'
    this.startedAt = 0
  }

  apply(compiler) {
    // 跨编译状态挂在 Compiler 上：构建开始时间
    // beforeRun 只在 run() 路径触发，watch 走 watchRun，两个都要挂
    const markStart = () => {
      this.startedAt = Date.now()
    }
    compiler.hooks.beforeRun.tap('BuildReportPlugin', markStart)
    compiler.hooks.watchRun.tap('BuildReportPlugin', markStart)

    // 本次编译专属逻辑挂在 thisCompilation 上
    compiler.hooks.thisCompilation.tap('BuildReportPlugin', (compilation) => {
      const startedAt = Date.now()

      compilation.hooks.processAssets.tap(
        { name: 'BuildReportPlugin', stage: 3000 },
        () => {
          const lines = Object.keys(compilation.assets).map((name) => {
            const size = compilation.assets[name].size()
            return `| ${name} | ${size} B |`
          })

          const content = [
            '# Build Report',
            '',
            `modules: ${compilation.modules.size}`,
            `chunks: ${compilation.chunks.size}`,
            `seal cost: ${Date.now() - startedAt} ms`,
            '',
            '| asset | size |',
            '| --- | --- |',
            ...lines,
          ].join('\n')

          // emitAsset 而不是直接写 assets：assets 未来会被冻结
          compilation.emitAsset(this.filename, new webpack.sources.RawSource(content))
        },
      )
    })

    compiler.hooks.done.tap('BuildReportPlugin', (stats) => {
      const info = stats.toJson({ assets: true, modules: false })
      console.log(`[report] ${info.assets.length} assets, ${Date.now() - this.startedAt} ms`)
    })

    compiler.hooks.failed.tap('BuildReportPlugin', (err) => {
      console.error('[report] build failed:', err.message)
    })
  }
}

module.exports = BuildReportPlugin
```

这段代码有意把两种状态分开放：构建总耗时用实例上的 `startedAt`，每次构建开始时重置；`seal` 耗时用 `thisCompilation` 里的局部变量，每次编译从零算。起点必须同时挂 `beforeRun` 和 `watchRun`——`beforeRun` 只在 `compiler.run()` 路径上触发，`watch` 走的是 `watchRun`，只挂前者的话 watch 下 `startedAt` 一直是初始值，`done` 里减出来的就是天文数字。反过来，如果这段逻辑全写成闭包变量而不重置，watch 下第二次编译的耗时会变成累计值，越跑越大。

`processAssets` 是 webpack 5 推荐替代 `emit` 的写法，带 `stage` 参数控制执行顺序，比直接改 `compilation.assets` 更安全。`emit` 仍然可用，但官方把它标成了兼容层。示例里加产物用的是 `emitAsset`，直接往 `compilation.assets` 上赋值在未来的版本里会被冻结。

## 项目难点与解决方案

### 难点一：构建卡在某个阶段没有输出

现状：命令行停在 `compiling...` 不动，不报错也不结束，Ctrl+C 才退出。

原因：异步钩子里没有调用 `callback`。`AsyncSeriesHook` 的语义是串行等待，任何一个 tap 不释放，后面的 tap 永远不会执行，整个 promise 链挂住。

解法：给每个 `tapAsync` 加超时保护，或者在开发期用 `tapPromise` 加 `Promise.race` 包一层。排查时二分注释插件，定位到具体是哪一个。规范上要求所有异步钩子的分支都必须走到 `callback`，包括 `try/catch` 的 catch 分支。

### 难点二：watch 模式下次编译结果包含上次的残留

现状：改了一个文件，产物里出现了两个同名但内容不同的 asset，或者上一次删掉的模块还在包里。

原因：插件把本次编译的数据挂在了 `Compiler` 上，比如 `apply` 里声明 `const collected = []`，每次 `make` 往里 push，第二次编译时数组里还有上一次的元素。

解法：把收集容器建在 `thisCompilation` 回调里，随 `Compilation` 一起新建。判断标准还是那句口诀：单次编译的数据不能活过这次编译。

### 难点三：产物清单文件名对不上实际输出

现状：插件生成的清单里列出了 `main.js`，磁盘上却是 `main.3f2a1c.js`。

原因：在 `emit` 之前读 `compilation.assets`，此时 `filename` 里的 `[contenthash]` 还没被替换成真实哈希。占位符替换发生在 `seal` 的 `createChunkAssets` 阶段。

解法：把读取时机挪到 `processAssets` 的 `PROCESS_ASSETS_STAGE_REPORT` 阶段，或者直接在 `done` 里用 `stats.toJson({ assets: true })` 拿最终文件名。前者能改产物，后者只能读，按需求选。

## 面试考点精讲

### 题目1：Compiler 和 Compilation 有什么区别？

**【标准答案】**
> Compiler 是贯穿整个构建进程的调度中心，Compilation 是单次编译的账本，前者唯一、后者每次新建。

① **创建次数不同**：`webpack(config)` 调用一次就创建一个 `Compiler`，watch 模式下这个实例长期存活；`Compilation` 在每次编译开始时由 `newCompilation` 创建，一次编译一个。

② **持有内容不同**：`Compiler` 持有归一化后的 `options` 和全套生命周期钩子；`Compilation` 持有本次的 `modules`、`chunks`、`assets`，以及 `moduleGraph` 和 `chunkGraph` 两张依赖图。

③ **钩子粒度不同**：`compiler.hooks` 管的是构建启停，`beforeRun`、`run`、`emit`、`done` 都是进程级节点；`compilation.hooks` 管的是编译过程，`seal`、`optimizeChunks`、`processAssets` 这些细粒度节点都在这里。

④ **为什么不合并成一个对象**：合并后跨编译状态与单次状态会混在一起，watch 模式下无法区分哪些数据该清空。分开之后边界很硬：要跨编译记住的放 `Compiler`，只属于本次的放 `Compilation`。

**【机制串联】**
`webpack()` → 创建 `Compiler` → `apply` 插件 → `run` → `newCompilation` 创建 `Compilation` → `make` 建模块 → `seal` 出产物 → `emit` 写盘 → `done`。

**【场景延伸】**
- 插件里要记录「上次构建耗时」用于对比，状态放哪？答：放 `Compiler` 上，因为要跨编译；配套在 `beforeRun` 重置起始时间，watch 下这个起点要挂 `watchRun`。
- 插件里要收集本次所有模块的路径，状态放哪？答：放 `thisCompilation` 回调内的局部变量，随 `Compilation` 一起销毁。

**【追问】**
- `thisCompilation` 和 `compilation` 两个钩子有什么区别？答：语义相近，`thisCompilation` 触发更早，适合注册本次专属子钩子，`compilation` 主要兼容旧插件。
- watch 模式下 `Compiler` 会重建吗？答：不会，只有 `Compilation` 重建，所以挂在 `Compiler` 上的状态会累积。

**【易错】** 以为 `compiler.hooks.emit` 拿到的是产物内容，实际拿到的是 `compilation`，产物在 `compilation.assets` 里。

### 题目2：一次完整的 webpack 构建经过哪些阶段，插件该挂在哪个钩子上？

**【标准答案】**
> 主链路是 beforeRun、run、thisCompilation、make、finishMake、compilation 上的 seal、emit、afterEmit、done，选钩子的依据是你要改的东西在哪个阶段才存在。

① **准备阶段**：`beforeRun` 与 `run` 都是 `AsyncSeriesHook`，参数是 `Compiler`，适合清缓存、校验环境变量、打印构建开始日志。此时还没有任何模块。

② **建图阶段**：`thisCompilation` 之后进入 `make`，这是往模块图里加自定义模块的唯一入口。加完还要处理依赖，否则模块不会进 chunk。`finishMake` 收尾之后模块图封口。

③ **定稿与产出**：`finishMake` 之后依赖图定稿，`compilation.hooks.seal` 里做 chunk 拆分、tree shaking、代码生成，产物落到 `compilation.assets`。

④ **写盘与收尾**：`emit` 是写盘前最后一次修改机会，`afterEmit` 用于上传 CDN，`done` 拿到 `stats` 做报告。想改产物必须在 `emit` 或 `processAssets`，`done` 里只能读。

**【机制串联】**
配置归一化 → 创建 `Compiler` → 插件 `apply` → `run` 触发 → 新建 `Compilation` → `make` 递归建模块 → `finishMake` 封口 → `seal` 生成 assets → `emit` 写盘 → `done` 输出 stats。

**【场景延伸】**
- 要在产物里注入一行版权注释，挂哪个钩子？答：`processAssets` 的 `PROCESS_ASSETS_STAGE_ADDITIONS` 阶段，或直接用现成的 banner 插件。
- 要在构建成功后自动上传 CDN，挂哪个钩子？答：`afterEmit`，此时文件已落盘，路径确定。

**【追问】**
- `seal` 阶段能改模块吗？答：不建议，模块图已定稿，改模块要回到 `make` 或 `optimizeModules`。
- `processAssets` 和 `emit` 什么关系？答：`processAssets` 是 webpack 5 的新接口，带 stage 控制顺序，`emit` 是兼容层，两者都在写盘前。

**【易错】** 以为 `emit` 里 `assets` 的键还是 `[contenthash]` 占位符、要去找某个 `filename` 字段拿真实哈希。实际上 `emit` 触发时占位符早已替换完，键名就是最终文件名，直接读键即可，asset 值对象上也没有 `filename` 字段。要拿未替换的模板，只能在 `seal` 生成产物之前读配置里的 `output.filename`。

### 题目3：为什么每次编译都要新建 Compilation，复用会有什么问题？

**【标准答案】**
> Compilation 装的是本次编译的全部中间结果，复用会让上一次的模块与产物污染增量判断。

① **模块集合会残留**：`compilation.modules` 是本次参与构建的模块集合。复用实例，上一次已删除文件的模块还在集合里，tree shaking 会把它当成活模块，产物里出现幽灵代码。

② **assets 会覆盖不全**：`assets` 以文件名为键。复用后上一次的产物键还在，`[contenthash]` 变了会新增键而不是替换，最终写出两份内容不同的同名逻辑产物。

③ **依赖图会错乱**：`moduleGraph` 与 `chunkGraph` 记录的是本次的依赖关系，复用后旧边不清除，chunk 拆分算出的分组与实际不符。

④ **为什么不靠手动清空来复用**：清空要覆盖 `modules`、`chunks`、`assets`、两张图、错误与警告数组，漏一个就出隐性 bug。新建的成本只是一次对象分配，webpack 5 的持久化缓存已经把模块重建的成本降下来了，没有复用的必要。

**【机制串联】**
文件变化 → `invalid` → 新建 `Compilation` → 复用 `Compiler` 的缓存 → `make` 重建变化模块 → `seal` 重新生成 assets → `emit` 写盘。

**【场景延伸】**
- 增量构建为什么还能快？答：快在模块级缓存与文件系统缓存，不在复用 `Compilation`，每次仍是新账本。
- 插件想在多次编译间传递数据怎么办？答：挂在 `Compiler` 上，或写进 `compiler.__myPluginCache` 这类自定义字段。

**【追问】**
- `Compilation` 结束后会被回收吗？答：可以被回收，但 webpack 内部可能持有引用到下一次编译，长跑进程要注意别在插件里长期持有。
- 多个 `Compilation` 会同时存在吗？答：子编译场景会，比如 `childCompiler`，此时父子各有自己的实例和钩子。

**【易错】** 把「增量构建」理解成「复用上一次的编译对象」，实际上增量发生在模块层，编译对象每次都是新的。

## 参考文档

- webpack 官方文档，Compiler 钩子：https://webpack.js.org/api/compiler-hooks/
- webpack 官方文档，Compilation 钩子：https://webpack.js.org/api/compilation-hooks/
- webpack 插件编写指南：https://webpack.js.org/contribute/writing-a-plugin/
- webpack 源码 compiler 实现：https://github.com/webpack/webpack/blob/main/lib/Compiler.js
- webpack 源码 Compilation 实现：https://github.com/webpack/webpack/blob/main/lib/Compilation.js
- tapable 仓库与钩子类型：https://github.com/webpack/tapable
- webpack Stats 文档：https://webpack.js.org/api/stats/
- webpack 5 持久化缓存：https://webpack.js.org/configuration/cache/

## 总结

`Compiler` 与 `Compilation` 的关系，一句话能说清：机器只有一台，账本每次换新的。

`Compiler` 持有配置和钩子，代表构建能力本身。它在 `webpack()` 时创建，在 `apply` 时交给插件，在 `run` 或 `watch` 时驱动整条链路。挂在它身上的状态会跨编译存活，所以要慎放。

`Compilation` 持有模块、chunk、产物和两张依赖图，代表这一次编译的全部事实。它由 `newCompilation` 创建，随 `seal` 定稿，随 `emit` 写盘，结束后即可回收。

主流程的顺序值得背下来：`beforeRun`、`run`、`thisCompilation`、`make`、`finishMake`、`compilation.hooks.seal`、`emit`、`afterEmit`、`done`。选钩子的方法不是背表，是问自己一句：我要改的东西，在这个阶段存在了吗？

最后是两个实操习惯。写 `tapAsync` 时确保每条分支都调 `callback`，否则构建会静默挂死；写产物处理时优先用 `processAssets` 加 `stage`，而不是直接改 `assets`，顺序可控才不会有偶发的覆盖问题。
