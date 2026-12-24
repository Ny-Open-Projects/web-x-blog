# 深入前端: 编译与JS超集-Webpack5插件与Loader的钩子机制与自定义实现

> 从基础配置到自定义 `AssetsMapPlugin` 与 `hideHeyi` loader，讲清 Webpack 5 的插件与 loader 到底挂在哪里、怎么协同。全部结论可用官方文档与源码核对。

## 纲要

- 问题背景：为什么需要插件与 loader 两套扩展机制
- 核心概念：插件与 loader 的职责边界
  - loader 处理模块内容（转换）
  - 插件处理构建生命周期（编排）
- 构建生命周期与 Tapable 钩子
  - `compiler` 与 `compilation` 两级对象
  - 常用钩子：`emit`、`processAssets`、`done`
- 自定义插件：`AssetsMapPlugin` 逐钩子实现
- 自定义 loader：`hideHeyi` 与 `loaderUtils` 参数解析
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：两套扩展机制的分工

Webpack 的核心能力是把各种资源打包成 bundle，但它不可能内置所有文件类型的处理和所有构建编排需求。因此它开放了两套扩展点。

示例项目清晰区分了两者：一边是自定义插件 `AssetsMapPlugin`，通过 `compiler.hooks` 在初始化、运行、完成等生命周期插入逻辑；另一边是自定义 loader `hideHeyi`，把代码中的特定字符串替换成星号。

loader 和插件解决的是不同维度的问题：

| 维度 | loader | 插件 |
|---|---|---|
| 作用对象 | 单个模块的源码内容 | 整个构建生命周期 |
| 典型用途 | 转译（TS、Less）、字符串改写 | 资源优化、产物生成、注入 |
| 执行时机 | 模块解析阶段 | 编译各阶段钩子 |
| 扩展形式 | 导出函数的转换器 | 实现 `apply` 方法的类 |

把两者混为一谈是常见误区。loader 是「内容转换器」，插件是「生命周期观察者」。

## 构建生命周期与 Tapable 钩子

Webpack 的插件系统基于 Tapable。理解两个核心对象就够了：

- **`compiler`**：代表整个编译环境，一次构建只有一个。它的钩子覆盖从启动到完成的全过程，如 `run`、`emit`、`afterEmit`、`done`。
- **`compilation`**：代表一次具体的编译过程，每次文件变化重新编译时都会新建。它的钩子覆盖模块构建、优化、产物生成，如 `buildModule`、`processAssets`；`optimizeAssets` 是指向 `processAssets` 的兼容别名，在 Webpack 5 中已弃用。

示例中的 `AssetsMapPlugin` 用 `compiler.hooks` 在初始化、运行、完成阶段执行逻辑，对应的是 `compiler` 级钩子。

钩子的注册方式是 `hooks.<name>.tap(name, callback)`。不同钩子类型（同步 `SyncHook`、异步串行 `AsyncSeriesHook`、异步并行 `AsyncParallelHook`）决定用 `tap`、`tapAsync` 还是 `tapPromise`。

```mermaid
flowchart LR
    A[webpack 启动] --> B[compiler.hooks.run]
    B --> C[创建 compilation]
    C --> D[compilation.hooks.buildModule]
    D --> E[loader 转换模块]
    E --> F[compilation.hooks.optimizeAssets]
    F --> G[compiler.hooks.emit]
    G --> H[compiler.hooks.done]
```

关键顺序：`loader` 在 `buildModule` 阶段被调用，也就是说 loader 的执行是 compilation 生命周期中的一环。这解释了为什么 loader 做内容转换、插件做编排，两者天然分层。

## 自定义插件：AssetsMapPlugin

自定义插件在各生命周期阶段插入逻辑。一个最小但完整的插件骨架如下：

```javascript
class AssetsMapPlugin {
  constructor(options = {}) {
    this.options = options
  }

  apply(compiler) {
    compiler.hooks.emit.tap('AssetsMapPlugin', compilation => {
      const assets = Object.keys(compilation.assets)
      const content = JSON.stringify(assets, null, 2)
      compilation.assets['assets-map.json'] = {
        source: () => content,
        size: () => content.length,
      }
    })
  }
}

module.exports = AssetsMapPlugin
```

三个要点：

1. **插件是一个类**，必须有 `apply(compiler)` 方法。Webpack 初始化时调用 `apply`，把 `compiler` 传进来。
2. **通过 `tap` 注册回调**。`emit` 钩子在产物输出前触发，此时 `compilation.assets` 里已经有全部产物，可以读取或新增。
3. **新增产物要符合 asset 接口**：提供 `source()` 和 `size()` 两个方法。上面的例子把产物文件名列表写进 `assets-map.json`。

loader 用 `loaderUtils.getOptions(this)` 读取自己的 options；插件通过 `constructor` 或统一配置对象读取所需参数，两者可以在项目配置层约定同一份元数据，从而协同。

## 自定义 loader：hideHeyi 与参数解析

loader 本质是一个函数，接收源码字符串，返回转换后的字符串。示例中的 `hideHeyi` 把特定字符串替换为星号：

```javascript
const loaderUtils = require('loader-utils')

module.exports = function hideHeyi(source) {
  const options = loaderUtils.getOptions(this) || {}
  const keyword = options.keyword || 'heyi'
  return source.replace(new RegExp(keyword, 'g'), '*'.repeat(keyword.length))
}
```

几个机制点：

- **loader 的 `this` 是 loaderContext**，`loaderUtils.getOptions(this)` 从配置里读取传入的参数。这是 `loaderUtils` 在 loader 里的典型用途。
- **返回值是转换后的源码**，Webpack 把它交给下一个 loader 或进入模块解析。
- **normal 阶段多个 loader 从右到左执行**。配置 `use: ['loaderA', 'loaderB']` 时，`loaderB` 的 normal 先处理，结果传给 `loaderA`。完整的链还有 pitch 阶段：pitch 从左到右调用，任一 pitch 返回值会短路左侧剩余 pitch 与整个 normal 链，此时 normal 一个都不会跑。这个顺序经常记反。

基础配置里的 `mode`、`entry`、`output.filename` 用 `[name].[contenthash].js`，`contenthash` 只在内容变化时改变，是长期缓存的关键。配置里也包含 `splitChunks` 的默认行为和 `clean` 插件（构建前清理输出目录）。

## API 速览（API Overview）

### `compiler.hooks.emit`

- **所属库**：`webpack`（Tapable 钩子）
- **类型**：`AsyncSeriesHook`
- **签名**：`compiler.hooks.emit.tap(name, callback(compilation))`
- **时机**：产物写入磁盘前，可读写 `compilation.assets`

```javascript
compiler.hooks.emit.tap('MyPlugin', compilation => {
  console.log(Object.keys(compilation.assets))
})
```

### `compilation.assets`

- **所属库**：`webpack`
- **类型**：产物字典，键为文件名
- **结构**：每个值实现 `source()` 与 `size()`

```javascript
compilation.assets['manifest.json'] = {
  source: () => JSON.stringify(list),
  size: () => JSON.stringify(list).length,
}
```

### `loaderUtils.getOptions`

- **所属库**：`loader-utils`
- **签名**：`getOptions(loaderContext): object | null`
- **返回**：loader 配置里传入的 options 对象

```javascript
const options = loaderUtils.getOptions(this) || {}
```

### `output.filename` 的 `[contenthash]`

- **所属库**：`webpack`
- **说明**：按文件内容生成哈希，内容不变哈希不变，用于长效缓存

```javascript
output: {
  filename: '[name].[contenthash].js',
  clean: true,
}
```

## Demo 简单示例

提供一个完整可运行的插件加 loader：插件统计产物清单，loader 脱敏指定关键词。

### 运行说明

新建目录，执行 `npm init -y && npm i -D webpack webpack-cli loader-utils`，按下面结构建文件，运行 `npx webpack`。

### 完整代码

```javascript
// webpack.config.js
const path = require('path')
const AssetsMapPlugin = require('./plugins/assets-map-plugin')

module.exports = {
  mode: 'development',
  entry: {
    main: './src/index.js',
  },
  output: {
    filename: '[name].[contenthash].js',
    path: path.resolve(__dirname, 'dist'),
    clean: true,
  },
  module: {
    rules: [
      {
        test: /\.js$/,
        use: [
          {
            loader: path.resolve(__dirname, 'loaders/hide-heyi.js'),
            options: { keyword: 'secret' },
          },
        ],
      },
    ],
  },
  plugins: [new AssetsMapPlugin({ filename: 'assets-map.json' })],
}
```

```javascript
// plugins/assets-map-plugin.js
class AssetsMapPlugin {
  constructor(options = {}) {
    this.filename = options.filename || 'assets-map.json'
  }

  apply(compiler) {
    compiler.hooks.emit.tap('AssetsMapPlugin', compilation => {
      const info = Object.keys(compilation.assets).map(name => ({
        name,
        size: compilation.assets[name].size(),
      }))
      const content = JSON.stringify(info, null, 2)
      compilation.assets[this.filename] = {
        source: () => content,
        size: () => content.length,
      }
    })
  }
}

module.exports = AssetsMapPlugin
```

```javascript
// loaders/hide-heyi.js
const loaderUtils = require('loader-utils')

module.exports = function hideHeyi(source) {
  const options = loaderUtils.getOptions(this) || {}
  const keyword = options.keyword || 'heyi'
  return source.replace(new RegExp(keyword, 'g'), '*'.repeat(keyword.length))
}
```

```javascript
// src/index.js
const token = 'secret-value'
console.log(token)
```

### 代码说明

- 插件在 `emit` 阶段读取 `compilation.assets`，生成 `assets-map.json` 记录每个产物名和大小。
- loader 把 `secret` 替换为等长星号，`secret-value` 变成 `******-value`。
- `[contenthash]` 让产物文件名带内容哈希，`clean: true` 在每次构建前清空 `dist`。

### 技术点总结

- 插件类 + `apply` 方法 + 钩子 `tap`
- `compilation.assets` 的读写与 asset 接口
- loader 函数 + `loaderUtils.getOptions` 参数解析
- loader 的 pitch 从左到右、normal 从右到左执行，contenthash 长效缓存

## 项目难点与解决方案

### 核心难点

插件和 loader 各有独立的扩展模型，如何判断一个需求该用哪种机制，以及两者如何共享配置协同工作？

### 解决方案

- **职责切分**：内容转换用 loader，生命周期编排用插件。需要改模块源码就写 loader，需要在产物阶段做汇总就写插件。
- **钩子选型**：读产物用 `emit`（写入前），做清理用 `clean` 配置，读统计用 `compilation` 级钩子。
- **配置共享**：loader 通过 `this.query` 或 `loaderUtils.getOptions` 读参数，插件通过 `constructor` 收参数，两者可在配置对象里统一定义。

### 广度

覆盖 `compiler` 与 `compilation` 两级对象、Tapable 钩子类型、loader 链执行顺序、contenthash 缓存策略，延伸到 `mini-css-extract-plugin`、`splitChunks`、`clean` 等具体插件。

### 深度

深入到插件的 `apply` 注册机制、asset 的 `source`/`size` 接口、`loaderUtils` 参数解析原理，每一处都对应真实源码结构。

### 复杂度

- **时间复杂度**：loader 转换是 O(源码长度)，插件遍历 assets 是 O(产物数)。
- **工程复杂度**：钩子时机选错会导致读到空产物，loader 顺序记反会导致转换链失效，是主要坑位。

## 面试考点精讲

### 题目一：什么时候该写 loader，什么时候该写插件？判断标准是什么

**【标准答案】**

> 改单个模块源码写 loader，介入构建生命周期写插件，两者的输入输出形态根本不是一回事。

① **作用域**：loader 在 `buildModule` 阶段被调用，输入是源码字符串，输出也是源码字符串；插件通过 `apply(compiler)` 注册钩子，能读写 `compilation.assets`、监听构建阶段、追加产物。

② **判断问法**：需求只涉及「这段代码要不要变」，写 loader；需求涉及「产物有哪些、什么时候生成、要不要多出文件」，写插件。一句话就能分流。

③ **协同的典型例子**：提取 CSS 靠插件，把 Less 或 CSS 语法转成 CSS 靠 loader，一个需求被拆成两件事，各自落在该落的层。

④ **取舍**：能用 loader 解决的不要写插件。loader 自带缓存与链式组合，插件要自己处理时机、产物接口和 asset 结构，同一件事用插件的成本高出一个量级。

**【机制串联】**

`module.rules` 命中文件 → `buildModule` 阶段按 loader 链逐个转换 → 输出源码进入模块图 → 到 `emit` 阶段插件拿到 `compilation.assets` → 读写或新增产物 → 写盘。

**【场景延伸】**

- 如果需求是给每个产物头部加一段 banner。答：写插件挂在产物阶段，loader 看不到产物，硬塞进 loader 会按模块重复注入。
- 如果只是把一个关键词替换掉。答：写 loader，一个函数几行代码，不必动用生命周期钩子。

**【追问】**

- 一个需求既要转换源码又要多出一个文件怎么办？答：拆成 loader 加插件，loader 只做单模块转换，附加产物交给插件，别让 loader 去读全局状态。
- 插件的 `apply` 什么时候被调用？答：Webpack 初始化读取 `plugins` 数组时，对每个实例调一次 `apply(compiler)`，只执行一次。

**【易错】** 把「处理 CSS」笼统归给插件。Less 语法编译靠 loader，提取成文件才靠插件，答混就说明没分清层次。

### 题目二：`compiler` 和 `compilation` 有什么区别？为什么有的钩子挂在 compiler 上，有的挂在 compilation 上

**【标准答案】**

> `compiler` 全局只有一个、代表编译环境，`compilation` 每次编译新建、代表当次的模块图与产物。

① **生命周期覆盖**：`compiler` 的钩子从启动管到结束，`run`、`emit`、`afterEmit`、`done`；`compilation` 的钩子管当次编译，`buildModule`、`processAssets`；`optimizeAssets` 是 `processAssets` 的兼容别名且已弃用。

② **重建频率**：watch 模式下文件一变就新建一个 `compilation`，`compiler` 只创建一次。这个差异直接决定状态该放哪一层。

③ **实践选择**：读产物清单用 `compiler.hooks.emit`，此刻 `compilation.assets` 已齐；追踪单个模块怎么被构建，用 `compilation.hooks.buildModule`。

④ **边界**：单轮编译状态放 `compilation`；跨轮状态放 `compiler` 或插件实例时必须显式重置或合并，避免误把单轮统计累积到下一轮。代价是每轮都要重置或重建这份状态，换来的是两轮之间不串味。

**【机制串联】**

Webpack 启动 → 创建 `compiler` 并对每个插件调 `apply` → `run` → 创建 `compilation` → `buildModule` 阶段跑 loader → `optimizeAssets` → `emit` → `done` → watch 下回到创建 `compilation` 这一步。

**【场景延伸】**

- 如果插件在 watch 第二次编译时数据翻倍。答：状态挂在 `compiler` 上了，挪进 `compilation` 或每轮开头显式重置。
- 如果要在产物落盘前改文件内容。答：用 `emit`，此时 `compilation.assets` 可读可写，早一步产物还没齐。

**【追问】**

- 为什么 loader 天然属于 `compilation` 这一层？答：它在 `buildModule` 里被调用，处理的是当次模块，模块图每次重建，loader 也就每次重跑。
- 钩子类型影响写法吗？答：同步钩子用 `tap`，异步串行用 `tapAsync` 或 `tapPromise`，类型选错回调不会按预期被 await。

**【易错】** 在 watch 模式下把状态存进插件的实例字段，多轮编译数据互相污染，这类问题只在热更新后显现，本地一次构建看不出来。

### 题目三：多个 loader 同时配置时执行顺序是怎样的？pitch 与 normal 各按什么方向走

**【标准答案】**

> normal 阶段按 `use` 数组从右到左、从下到上执行，配置里最后写的那个 loader 的 normal 最先拿到原始源码；pitch 阶段反过来从左到右，返回值可短路后续 loader。

① **执行模型**：Webpack 先从左到右调用各 loader 的 `pitch`，再按反向组合 normal 调用，最右 loader 的 normal 拿原始 `source`，返回值作为前一个的输入，逐级向上；任一 pitch 返回值就直接短路，normal 链不再执行。

② **记忆法**：pitch 按写配置的顺序从左到右跑，normal 从下往上跑、等价于复合函数，最里层先算；pitch 一旦返回内容，normal 整段都不跑。

③ **典型例子**：样式链写成两个 loader 时，右边的 CSS 解析器先处理 `@import` 与 `url()`，左边的注入器再把结果塞进页面。顺序反了，注入器拿到的是未解析的 CSS 文本。

④ **边界**：`enforce: 'pre'` 与 `'post'` 会改变位置，`pre` 排在最前（最后执行），`post` 排在最后（最先执行），normal 居中。加了这个属性后，只看数组顺序判断执行次序就会错。

**【机制串联】**

命中 `module.rules` → 按 `enforce` 归入 pre、normal、post 三段 → 先从左到右走 pitch，任一 pitch 返回值即短路 → 没有短路再按段内数组反向组合，最右 loader 接收原始 `source` → 逐级返回字符串 → 最终结果进入模块解析。

**【场景延伸】**

- 如果脱敏 loader 把想保留的内容也替换了。答：调位置，让脱敏排在压缩之前，压缩后字符串被改写，关键词匹配不到。
- 如果同一条规则既要用 TS 编译又要走 babel。答：TS 先编成 JS 再交给 babel，写成把 babel 放左、TS 放右的顺序。

**【追问】**

- 顺序记反的典型现象是什么？答：样式注入拿不到解析后的 CSS，或 TS 语法在 babel 阶段直接报语法错误。
- loader 只能返回字符串吗？答：可以返回数组或对象用于传递 source map，但要符合 loader 契约，返回错格式会让下一个 loader 拿到 undefined。

**【易错】** 以为按数组顺序从上到下执行。这个错在样式链上表现为「CSS 原样输出」，在转译链上表现为语法报错，两个现象都被误判成配置写错。

### 题目四：`[contenthash]` 为什么能实现长效缓存？和 `[hash]`、`[chunkhash]` 有什么区别

**【标准答案】**

> `contenthash` 只按最终产物文件的字节计算，内容不变文件名就不变，浏览器才敢长期缓存这个 URL。

① **计算单元**：`hash` 按整次编译算，任改一个模块全部重命名；`chunkhash` 按单个 chunk 算；`contenthash` 按单个文件字节算。粒度依次收窄，缓存单元与文件严格对齐。

② **生效前提**：光有 `contenthash` 不够，还要把 runtime 抽成独立文件、把模块 id 固定下来，否则内容没变名字也会变，哈希全白算。

③ **配套动作**：`clean: true` 在构建前清空输出目录，HTML 引用跟着产物名更新，形成「文件名即版本号」，浏览器与 CDN 都不需要额外配置。

④ **取舍**：`contenthash` 让每个文件独立失效，代价是产物数量与请求数变多；换成 `hash` 请求少了，但改一行业务代码就让全部产物失效，缓存收益归零。

**【机制串联】**

产物字节生成 `contenthash` → 拼进 `filename` → HTML 引用新文件名 → 浏览器按 URL 缓存 → 内容不变则 URL 不变直接命中本地缓存。

**【场景延伸】**

- 如果 CSS 与 JS 都抽成独立文件。答：两者各自带 `contenthash`，改样式不动 JS 哈希，两个缓存单元互不牵连。
- 如果代码里注入了构建时间戳做版本号。答：字节每次不同，哈希每次都变，缓存永久失效。版本号要走编译期常量替换，不能用时间戳。

**【追问】**

- `chunkhash` 什么时候会失效？答：一个 chunk 抽出 CSS 后对应两个产物文件，它区分不了，改 JS 会连带 CSS 一起改名。
- 为什么开发模式看不出 `contenthash` 的效果？答：不压缩且带 eval 包裹，每次内容都不同，哈希自然每次都变。

**【易错】** 只答 `contenthash` 比另外两个好，漏掉 runtime 抽离与模块 id 稳定这两个前提，实际项目里哈希照样每次都变。

## 验证与边界

- 文中插件与 loader 代码为最小复现示例，对应 `AssetsMapPlugin` 与 `hideHeyi`，机制与官方 Tapable 模型一致，可用 Webpack 5 实跑。
- 钩子名称与类型以 Webpack 5 官方文档为准，不同版本钩子可能有增减。
- 此外还涉及 `mini-css-extract-plugin`、`splitChunks` 默认行为、`clean` 插件，本文聚焦自定义扩展机制，这些配置项点到为止，不展开为独立结论。

## 参考文档

| 技术点 | 说明 | 链接 |
|---|---|---|
| `webpack` | 官方概念与 API | [Webpack 官方文档](https://webpack.js.org/concepts/) |
| `Tapable` | 钩子系统源码 | [Tapable GitHub](https://github.com/webpack/tapable) |
| `compiler hooks` | 编译器钩子清单 | [Compiler Hooks](https://webpack.js.org/api/compiler-hooks/) |
| `loader-utils` | loader 参数解析 | [loader-utils npm](https://www.npmjs.com/package/loader-utils) |
| `mini-css-extract-plugin` | CSS 提取插件 | [插件文档](https://webpack.js.org/plugins/mini-css-extract-plugin/) |

## 总结

Webpack 的两套扩展机制职责分明：loader 是内容转换器，在模块构建阶段先按 pitch 从左到右、再按 normal 从右到左执行；插件是生命周期观察者，通过 `compiler` 与 `compilation` 两级 Tapable 钩子介入构建。自定义插件实现 `apply` 方法并用 `tap` 注册回调，在 `emit` 阶段可读写 `compilation.assets` 生成额外产物；自定义 loader 是接收源码返回代码的转换函数，用 `loaderUtils.getOptions` 解析参数。配合 `[contenthash]` 与 `clean` 实现长效缓存。判断需求用哪套机制的标准是：改模块源码用 loader，编排构建流程用插件。
