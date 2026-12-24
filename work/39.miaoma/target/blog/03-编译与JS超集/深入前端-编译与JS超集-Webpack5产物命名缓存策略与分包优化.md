# 深入前端: 编译与JS超集-Webpack5产物命名缓存策略与分包优化

> 从一次发布后的缓存事故出发：为什么用户还拿到旧代码、`[contenthash]` 到底该放在哪、`splitChunks` 的默认值为什么让 vendor 一直不生效、`webpack-dev-server` 在整条链路里补的是什么能力。

## 纲要

- 问题背景：一次发布，三种缓存事故
- 产物命名与三种哈希的语义差异
  - `hash` / `chunkhash` / `contenthash` 的计算范围
  - 多入口场景下 `entry` 的两种写法与输出映射
- 分包：`splitChunks` 的默认行为与 `cacheGroups`
  - 为什么默认只切异步 chunk
  - `runtimeChunk` 与长效缓存的配合
- 样式产物：`MiniCssExtractPlugin` 的独立抽取
- 开发态补全：`webpack-dev-server` 与热更新
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：一次发布，三种缓存事故

先看一个常见问题：应用发布之后，怎么让浏览器第一次请求就拿到新代码。

这个问题背后是三类真实事故：

- **文件名不变，浏览器一直用旧缓存**。产物叫 `main.js`，CDN 和浏览器都按 URL 缓存，用户刷新也拿不到新逻辑。
- **文件名变了，但所有文件一起变**。只改了一行业务代码，vendor 的哈希也跟着变，全量缓存失效，CDN 命中率直接掉到零。
- **vendor 被切出来了，但每次构建都重新生成**。`splitChunks` 配了却没生效，第三方库仍然跟着业务代码走。

这三个问题的解法分别落在三处配置：`output.filename` 的哈希占位符、`splitChunks.cacheGroups` 的切分粒度、以及构建产物中的 runtime 抽离。整体顺序也是这么走的：先做基础配置，再改 `output`，再引插件，最后补 dev server。

## 产物命名与三种哈希的语义差异

### `hash` / `chunkhash` / `contenthash` 的计算范围

Webpack 提供三个哈希占位符，名字相似但计算范围完全不同：

| 占位符 | 计算范围 | 变化条件 | 适用位置 |
|---|---|---|---|
| `[hash]` | 整个 compilation | 任意模块变化 | 几乎不用，缓存命中率最差 |
| `[chunkhash]` | 单个 chunk 的内容 | 该 chunk 内模块变化 | JS chunk 文件名 |
| `[contenthash]` | 单个产物文件的内容 | 该文件字节变化 | JS/CSS 产物文件名（推荐） |

下面的示例用的是 `[contenthash]`：

```javascript
module.exports = {
  mode: 'development',
  entry: './src/index.js',
  output: {
    filename: '[name].[contenthash].js',
  },
};
```

为什么推荐 `contenthash` 而不是 `chunkhash`：一个 chunk 抽出 CSS 之后会对应两个产物文件，`chunkhash` 无法区分这两个文件的内容变化，改 JS 也会让 CSS 文件名变。`contenthash` 是按最终文件内容算的，粒度和缓存单元严格对齐。

这里有个容易被忽略的细节：`[contenthash]` 在开发模式下不代表生产缓存策略。development 默认不压缩，也常配合 eval 类 devtool，但源码与配置不变时产物字节是稳定的，哈希同样稳定；devtool、HMR 与内存文件系统让它缺少观察缓存价值。它的价值在生产构建里。

### 多入口的两种写法与输出映射

下面演示 `entry` 的数组与对象两种形态：

```javascript
// 数组：多个入口合并成一个 chunk
entry: ['./src/index.js', './src/index2.js'],

// 对象：多入口各自产出独立 chunk
entry: {
  index: './src/index.js',
  vendor: './src/vendor.js',
},
```

数组写法是把多个文件按顺序合并进同一个 entry chunk，适合 polyfill 前置。对象写法才是真正的多页应用入口，此时 `output.filename` 里的 `[name]` 会取对象的 key，产出 `index.[contenthash].js` 和 `vendor.[contenthash].js`。

如果多入口还想按目录分输出，可以用 `output.filename` 的函数形式或 `[name]` 拼路径：

```javascript
output: {
  filename: 'js/[name].[contenthash].js',
  chunkFilename: 'js/[name].[contenthash].chunk.js',
},
```

`chunkFilename` 管的是非入口 chunk（异步 import 和 splitChunks 切出来的部分）。只配 `filename` 不配 `chunkFilename` 是另一个高频疏漏，结果是异步 chunk 全部堆在根目录且命名失控。

## 分包：`splitChunks` 的默认行为与 `cacheGroups`

Webpack 5 里 `splitChunks` 有默认行为，`clean` 插件也值得单独说。这两点都是「以为没配其实配了」和「以为配了其实没生效」的典型。

### 为什么默认只切异步 chunk

Webpack 5 的 `optimization.splitChunks` 默认值里有这么一条：

```javascript
chunks: 'async',
```

意思是默认只对**异步**引入的模块做切分（`import()` 出来的部分），同步入口里引用的 `node_modules` 不会被自动拆出来。这就解释了一个普遍现象：项目里配了 `splitChunks` 却看不到 vendor 文件，因为业务代码是同步 import 的。

要让第三方库独立成块，必须把 `chunks` 改成 `'all'` 或 `'initial'`：

```javascript
optimization: {
  splitChunks: {
    chunks: 'all',
    cacheGroups: {
      vendor: {
        test: /[\\/]node_modules[\\/]/,
        name: 'vendors',
        priority: 10,
      },
      common: {
        minChunks: 2,
        name: 'common',
        priority: -10,
        reuseExistingChunk: true,
      },
    },
  },
},
```

默认 `cacheGroups` 里已经有一个 `defaultVendors`（`test` 匹配 `node_modules`，`priority: -10`）和一个 `default`（`minChunks: 2`，`priority: -20`）。自己加 `vendor` 组时把 `priority` 提到 10，是为了让自定义规则先命中，避免被默认组截胡。

其他默认阈值：`minSize: 20000`（20KB 以下不切）、`minChunks: 1`、`maxAsyncRequests: 30`、`maxInitialRequests: 30`。这意味着小模块即使匹配了规则也不会被切出来，调试时看到「规则写了但没产物」多数是撞在 `minSize` 上。

### `runtimeChunk` 与长效缓存的配合

分包之后还有一个隐形的耦合：Webpack 生成的 runtime 里保存着 chunk id 到已生成文件名的映射表。runtime 自身是否变化，取决于它引用的 chunk 文件名是否变化；抽离 runtime 的作用是让高频变化的业务入口不污染 vendor，而入口脚本本身由 HTML 引用，不进入这张映射表。如果 runtime 混在业务 chunk 里，业务 chunk 每次发布都会失效。

```javascript
optimization: {
  runtimeChunk: 'single',
  moduleIds: 'deterministic',
},
```

`runtimeChunk: 'single'` 把 runtime 抽成独立文件，`moduleIds: 'deterministic'` 保证模块 id 不因新增模块而整体重排。两条一起用，才能做到「改业务代码只让业务 chunk 失效，vendor 与 runtime 都不动」。

`clean: true` 在 `output` 里控制构建前清空 `output.path`。Webpack 4 时代靠 `clean-webpack-plugin`，Webpack 5 内置了。它的作用不只是干净：开启 contenthash 之后旧文件会累积，不清会越滚越多。

## 样式产物：`MiniCssExtractPlugin` 的独立抽取

下面的示例用 `MiniCssExtractPlugin` 把 CSS 从 JS bundle 里抽出来：

```javascript
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

module.exports = {
  module: {
    rules: [
      {
        test: /\.css$/,
        use: [MiniCssExtractPlugin.loader, 'css-loader'],
      },
    ],
  },
  plugins: [new MiniCssExtractPlugin()],
};
```

注意它要换掉的是 `style-loader`，不是追加。`style-loader` 的职责是把 CSS 注入 `<style>` 标签，`MiniCssExtractPlugin.loader` 的职责是把 CSS 输出成独立文件，两者同时挂在 `use` 里会冲突。

抽取的实际收益是首屏并行下载和 CSS 缓存独立：CSS 与 JS 同源不同文件，改样式不会让 JS 哈希变。代价是开发态少了 HMR 的即时注入，所以常见做法是按 `mode` 分支：

```javascript
const isProd = process.env.NODE_ENV === 'production';
use: [isProd ? MiniCssExtractPlugin.loader : 'style-loader', 'css-loader'],
```

## 开发态补全：`webpack-dev-server` 与热更新

配置收尾时还有一句关键的话：现在产物的内容还没有附带热更新，还差一个 `webpack-dev-server`。

```javascript
// package.json 里装的版本：webpack-dev-server 5.0.4
module.exports = {
  devServer: {
    port: 8080,
    hot: true,
    open: true,
    static: { directory: path.join(__dirname, 'dist') },
  },
};
```

`devServer` 作用的对象不是构建产物，而是**内存中的虚拟文件系统**。它把 compilation 的输出挂在内存里，通过 HTTP 服务暴露，浏览器请求的资源直接来自内存，不落盘。这也是为什么开发态 `dist` 目录里看不到最新文件却能在浏览器访问。

热更新的完整链路：

```mermaid
flowchart LR
    A[文件变更] --> B[watch 触发增量编译]
    B --> C[生成 hot-update chunk]
    C --> D[通过 WebSocket 推送 hash]
    D --> E[runtime 发起 hot-update.json 请求]
    E --> F[替换模块并调用 accept 回调]
```

第三方的 `webpack-dev-server` 只负责「编译 + 推送」，模块替换本身靠运行时的 `module.hot` API。没有写 `module.hot.accept` 的模块，HMR 会退化成整页刷新。这解释了为什么改某些文件是热替换、改另一些是刷新。

## API 速览

| 配置项 / API | 类型 | 作用 | 默认值与注意事项 |
|---|---|---|---|
| `output.filename` | `string \| function` | 入口 chunk 产物名 | 支持 `[name]` `[contenthash]` `[chunkhash]` |
| `output.chunkFilename` | `string` | 非入口 chunk 产物名 | 不配则跟随默认命名 |
| `output.clean` | `boolean` | 构建前清空输出目录 | 5.x 新增，替代 `clean-webpack-plugin` |
| `optimization.splitChunks.chunks` | `'async' \| 'initial' \| 'all'` | 参与切分的 chunk 类型 | 默认 `'async'` |
| `splitChunks.minSize` | `number` | 切分最小体积（字节） | 默认 `20000` |
| `splitChunks.cacheGroups` | `Record<string, object>` | 分组规则 | 内置 `defaultVendors` / `default` |
| `cacheGroups[x].priority` | `number` | 匹配优先级 | 越大越先命中，默认组为负 |
| `optimization.runtimeChunk` | `'single' \| object` | 抽离 runtime | 长效缓存必备 |
| `optimization.moduleIds` | `'deterministic'` | 模块 id 生成策略 | 避免 id 漂移 |
| `MiniCssExtractPlugin.loader` | loader | 抽取 CSS 为文件 | 与 `style-loader` 互斥 |
| `devServer.port` | `number` | 开发服务器端口 | 示例用 8080 |
| `devServer.hot` | `boolean` | 启用 HMR | 需配合 `module.hot.accept` |

## Demo 简单示例

一个最小可复现的长效缓存配置，两个入口加一个第三方依赖：

```javascript
// webpack.config.js
const path = require('path');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

module.exports = {
  mode: 'production',
  entry: {
    app: './src/index.js',
    admin: './src/admin.js',
  },
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'js/[name].[contenthash:8].js',
    chunkFilename: 'js/[name].[contenthash:8].chunk.js',
    clean: true,
  },
  module: {
    rules: [
      { test: /\.css$/, use: [MiniCssExtractPlugin.loader, 'css-loader'] },
    ],
  },
  plugins: [new MiniCssExtractPlugin({ filename: 'css/[name].[contenthash:8].css' })],
  optimization: {
    moduleIds: 'deterministic',
    runtimeChunk: 'single',
    splitChunks: {
      chunks: 'all',
      cacheGroups: {
        vendor: {
          test: /[\\/]node_modules[\\/]/,
          name: 'vendors',
          priority: 10,
        },
      },
    },
  },
  devServer: { port: 8080, hot: true },
};
```

验证方式很直接：连续构建两次，中间只改 `src/index.js`。只有 `app` 相关产物哈希变化，`vendors` 与 `runtime` 保持不变（runtime 引用的 chunk 文件名没变）。如果 vendors 也跟着变，说明 `runtimeChunk` 没抽或者 `moduleIds` 没设成 deterministic。

## 项目难点与解决方案

**难点：产物哈希每次都变，长效缓存完全失效。**

排查顺序是固定的三步：

- 先看 `runtime` 有没有抽出来。没抽的话，chunk 映射表混在业务 chunk 里，任何模块增加都会让哈希变。
- 再看 `moduleIds` 是不是 `deterministic`。默认的自增 id 在模块增删时会重排，导致内容没变 id 变了。
- 最后看有没有 `[hash]` 残留。全局 `hash` 是最常见的隐形污染源，一个地方用了它，整个缓存策略都白做。

**难点：`splitChunks` 配了但没产出 vendor 文件。**

按默认值逐条对照：`chunks` 是不是还停在 `'async'`、依赖体积是不是小于 `minSize`、`cacheGroups` 的 `test` 正则有没有写错（Windows 路径分隔符要匹配 `[\\/]`）。三条里任何一条不满足都不产出。

**难点：CI 上构建产物与本地不一致。**

`contenthash` 依赖模块内容的字节级稳定。两个常见污染源：不同 Node 版本导致的依赖编译差异、以及文件里混入了构建时间戳。后者很隐蔽，常见于在代码里注入 `new Date()` 做版本号。

## 面试考点精讲

### 题目一：`[hash]`、`[chunkhash]`、`[contenthash]` 有什么区别

**【标准答案】**

> 三者计算范围依次收窄：`hash` 覆盖整次编译，`chunkhash` 是单个 chunk，`contenthash` 是单个产物文件。

① **`[hash]`**：按整个 compilation 计算，任意一个模块变化都会重置全部文件名，缓存命中率最差，生产环境几乎不该出现。

② **`[chunkhash]`**：按单个 chunk 的内容计算，比 `hash` 精确，但一个 chunk 抽出 CSS 后会对应两个产物文件，它无法区分这两个文件，改 JS 会让 CSS 文件名一起变。

③ **`[contenthash]`**：按最终产物文件的字节计算，粒度和缓存单元严格对齐，JS 与 CSS 各自独立失效，是生产环境的正确选择。

④ **边界**：开发模式下 `contenthash` 不代表生产缓存策略，development 默认不压缩、常配合 eval 类 devtool，但源码与配置不变时产物字节稳定、哈希也稳定；devtool、HMR 与内存文件系统让它在 dev 下缺少观察价值。缓存策略要在生产构建里验证。

**【机制串联】**

模块图变化 → compilation 重算 → 按产物字节生成 `contenthash` → 文件名变化导致 URL 变化 → 浏览器与 CDN 视作新资源重新拉取。

**【场景延伸】**

- 如果 CI 上哈希每次都变、本地却稳定。答：查两处污染源，文件里注入的时间戳，以及不同 Node 版本导致的依赖编译差异，字节不稳 `contenthash` 就失去意义。
- 如果只配了 `output.filename` 没配 `chunkFilename`。答：异步 chunk 全部堆在根目录且命名失控，补上 `chunkFilename` 并同样带 `[contenthash]`。

**【追问】**

- 为什么抽了 CSS 之后 `chunkhash` 就不能用了？答：两个产物共享同一份 chunk 哈希，改 JS 会连带让 CSS 失效，缓存单元被绑死。
- `[hash]` 还有合理场景吗？答：几乎没有，唯一勉强成立的是需要整体强制刷新，而那种需求用版本目录更直接。

**【易错】** 只背三个名字不背计算范围，一被问「为什么改了 JS 会带上 CSS」就答不出来。

### 题目二：为什么 `splitChunks` 默认不切同步依赖

**【标准答案】**

> 因为 Webpack 5 默认 `chunks: 'async'`，只处理动态 `import()` 出来的模块，同步入口引用的 `node_modules` 不参与切分。

① **默认值**：`optimization.splitChunks.chunks` 默认是 `'async'`，另有 `minSize: 20000`、`minChunks: 1`、`maxAsyncRequests: 30`、`maxInitialRequests: 30`。

② **为什么保守**：切分直接增加请求数，默认策略优先保证首屏请求数不失控，异步边界是切分最安全的位置，因为异步块本来就不在首屏关键路径上。

③ **怎么改**：把 `chunks` 改成 `'all'` 或 `'initial'`，再在 `cacheGroups` 里写 `test` 匹配 `node_modules`。自定义组的 `priority` 必须高于内置的 `defaultVendors`（负值），否则规则会被默认组截胡。

④ **代价**：首屏请求数上升，受 `maxInitialRequests` 约束；HTTP/1.1 下并发连接数会成瓶颈，HTTP/2 的多路复用能缓解。切得太碎同样有代价，几十字节的碎片 chunk 只会增加往返次数。

**【机制串联】**

解析入口的同步依赖 → `chunks` 为 `'async'` 时直接跳过 → 只有 `import()` 边界进入切分 → 改成 `'all'` 后 `node_modules` 匹配到 `cacheGroups` → 体积超过 `minSize` 才真正产出 `vendors`。

**【场景延伸】**

- 如果规则写了却没有 vendor 产物。答：先看 `minSize` 的 20000 字节，小包即使匹配也不切；再看 `test` 正则。
- 如果在 Windows 上 `test` 不命中。答：路径分隔符要写成 `[\\/]`，只写斜杠在 Windows 下匹配不到。

**【追问】**

- 切太细会有什么问题？答：请求数暴涨，首屏往返变多，还会生成大量碎片 chunk，压缩率也跟着下降。
- `priority` 到底决定什么？答：多个组同时匹配同一个模块时谁先命中，自定义组必须高于默认组的负值才抢得到。

**【易错】** 只答「配成 all 就行」，说不出默认值和 `minSize`，这题的区分点恰恰是「知道为什么没生效」。

### 题目三：怎么做到「改业务代码，vendor 哈希不变」

**【标准答案】**

> 三件事同时成立才行：`runtimeChunk: 'single'` 抽离 runtime、`moduleIds: 'deterministic'` 稳定 id、产物命名统一用 `[contenthash]`。

① **runtime 必须抽离**：runtime 里存着 chunk id 到已生成文件名的映射表，它自身是否变化取决于引用的 chunk 文件名是否变化；入口脚本由 HTML 引用，不进入这张表。抽离的价值是让高频变化的业务入口不污染 vendor，避免 runtime 混在业务 chunk 里让那个 chunk 每次发布都失效。

② **模块 id 必须稳定**：默认的自增 id 在模块增删时会整体重排，内容没变 id 变了，哈希照样变。`deterministic` 按模块路径生成稳定 id，不受增删影响。

③ **命名不能有残留**：全部产物走 `[contenthash]`，只要还有一个地方用 `[hash]`，整盘缓存策略立刻作废，这是最隐蔽的污染源。

④ **边界**：`deterministic` 只保证同一份源码稳定，跨 Node 版本、依赖重装、代码里注入 `new Date()` 做版本号都会破坏前提。代价是要锁构建环境，收益是 vendor 与 runtime 长期命中 CDN。

**【机制串联】**

只改业务入口模块 → 该 chunk 内容变化 → runtime 引用的 chunk 文件名未变、id 也未重排 → runtime 字节不变 → `vendors` 字节不变 → 只有 app 的 `contenthash` 变 → 浏览器只重新拉取 app。

**【场景延伸】**

- 如果 vendor 里只有一个库升级。答：那个库单独成组就只它失效，全塞进一个 `vendors` 组就整块失效，粒度是取舍不是优劣。
- 如果首屏必须只发一个请求。答：那就要放弃长效缓存换单请求，两者在工程上不可兼得，先明确优先级再选。

**【追问】**

- runtime 不抽会怎样？答：业务 chunk 每次发布都换名，等于没做缓存，CDN 命中率直接掉到底。
- `moduleIds` 还有哪些取值？答：`natural`、`named`、`hashed`、`size`、`deterministic`，生产只该用 `deterministic`。

**【易错】** 只答 `runtimeChunk` 漏掉 `moduleIds`，这两条缺一条哈希就稳不住，面试官通常会追问第二遍。

### 题目四：`MiniCssExtractPlugin.loader` 为什么要换掉 `style-loader`，而不是两个一起加

**【标准答案】**

> 两者是互斥的产物形态：一个在运行时注入 style 标签，一个在编译期输出独立文件，同时挂会冲突。

① **职责冲突**：`style-loader` 把 CSS 内容塞进页面的 style 标签，产物里没有 CSS 文件；`MiniCssExtractPlugin.loader` 在编译期把 CSS 抽成独立文件，JS 里只留引用。同一份 CSS 走两条路，注入和抽取互相覆盖。

② **抽取的收益**：CSS 与 JS 并行下载，改样式不会让 JS 的 `contenthash` 变化，两个产物各自成为独立缓存单元。

③ **抽取的代价**：开发态失去 style 标签的即时注入，HMR 粒度变粗。所以通行做法是按 `mode` 分支，生产用抽取 loader，开发用 `style-loader`。

④ **取舍**：不要为「配置统一」在两态都用抽取。开发态改一行样式会触发整块 CSS 重建，热更新明显变慢；反过来生产用 `style-loader` 会导致首屏闪无样式内容，因为 CSS 要等 JS 执行完才注入。

**【机制串联】**

`module.rules` 命中 CSS → `css-loader` 先解析 `@import` 与 `url()` → 交给抽取 loader 写独立文件并返回引用 → 插件在产物阶段输出带 `[contenthash]` 的 CSS → HTML 注入 link 标签。

**【场景延伸】**

- 如果用了抽取后样式顺序变了。答：CSS 的注入顺序取决于模块图顺序，抽取后按 chunk 输出，需要显式控制 import 次序。
- 如果开发态也想验证生产样式。答：用构建加预览跑一遍，别指望 dev server 的表现等价于生产。

**【追问】**

- 抽出的 CSS 怎么参与缓存？答：同样用 `[contenthash]` 命名，让样式文件独立失效，不牵动 JS。
- 两个 loader 都挂会报错吗？答：不一定报错，但行为不可预期，通常表现为样式重复注入或抽出的文件为空，比直接报错更难查。

**【易错】** 把抽取 loader 当成 `style-loader` 的增强版往上追加，实际是替换关系，追加只会得到两份互相干扰的 CSS 处理路径。

## 验证与边界

- 哈希计算的验证方式是连续两次构建对比产物名，而不是凭配置推断。
- `clean: true` 会删除 `output.path` 下的全部内容，如果 `output.path` 配成了项目根目录，构建会清掉源码。这类事故在真实项目里出现过，配置时务必用 `path.resolve(__dirname, 'dist')` 这种显式路径。
- `devServer.hot` 只对实现了 `module.hot.accept` 的模块生效，框架集成（`react-refresh`、`vue-loader`）才有完整的组件级热替换。
- 本文的配置片段来自示例项目，版本为 `webpack-dev-server 5.0.4`。不同小版本的 `devServer` 选项有迁移（如 `contentBase` 改为 `static.directory`），升级时以官方迁移指南为准。

## 参考文档

**标准 API**

- Webpack `output` 配置：https://webpack.js.org/configuration/output/
- Webpack `optimization.splitChunks`：https://webpack.js.org/plugins/split-chunks-plugin/
- Webpack `optimization.runtimeChunk`：https://webpack.js.org/configuration/optimization/#optimizationruntimechunk
- Webpack `devServer`：https://webpack.js.org/configuration/dev-server/

**第三方库**

- `mini-css-extract-plugin`：https://www.npmjs.com/package/mini-css-extract-plugin
- `webpack-dev-server`：https://www.npmjs.com/package/webpack-dev-server
- `css-loader`：https://www.npmjs.com/package/css-loader
- `style-loader`：https://www.npmjs.com/package/style-loader

**验证工具链**

- `webpack-bundle-analyzer`：https://www.npmjs.com/package/webpack-bundle-analyzer

## 总结

缓存策略不是加一个 `[contenthash]` 就完事，它由三件事共同支撑：产物命名的粒度、分包切分的边界、runtime 与模块 id 的稳定性。缺任何一件，缓存都会在某个环节漏掉。

判断配置是否真的生效，别看配置文件，看两次构建的产物名差异。这是唯一可靠的验收方式。
