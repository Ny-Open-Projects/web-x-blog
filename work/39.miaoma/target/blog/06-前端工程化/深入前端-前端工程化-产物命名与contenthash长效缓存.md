# 深入前端: 前端工程化-产物命名与contenthash长效缓存

> 长效缓存不是配一个 `[contenthash]` 就完事。哈希的粒度决定缓存命中率，runtime 的位置决定 vendor 会不会被连带刷新，module id 的稳定性决定改一个文件会波及多少产物。这篇把三者串起来讲。

## 纲要

- 一个真实的现象：改一行代码，全站缓存失效
- 缓存的三方约定
- 三种哈希的粒度
  - `[hash]` 与整次编译绑定
  - `[chunkhash]` 与 chunk 绑定
  - `[contenthash]` 与文件内容绑定
- 命名占位符与常用配置
- 让哈希稳定的三个开关
  - `moduleIds: deterministic`
  - `chunkIds: deterministic`
  - `runtimeChunk`
- 为什么 runtime 必须单独抽出来
- CSS 与静态资源的哈希
- 服务端缓存头怎么配
- 发布顺序与回滚
- 常见误用与排查
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 一个真实的现象：改一行代码，全站缓存失效

项目上线后，产品改了一句文案。构建完成，运维把 `dist` 整个传上去，用户再打开页面，浏览器把几百 KB 的 vendor 全部重新下载了一遍。

排查时的第一反应是缓存头没配对，检查后发现 `Cache-Control: max-age=31536000, immutable` 写得很标准。问题出在文件名：`vendor.8f3a1c.js` 变成了 `vendor.7b2e9d.js`，哈希变了，浏览器自然当成新文件。

哈希为什么变？因为配置里写的是 `[hash]`，这个值来自整次编译，任何一个字节变化都会让它重算。这就是粒度问题。

## 缓存的三方约定

长效缓存能成立，靠三方各做一件事。

**构建侧**保证「内容不变则文件名不变，内容变则文件名必变」。这靠哈希。

**服务端**保证「带哈希的文件长缓存，不带哈希的文件不缓存」。这靠响应头。

**发布侧**保证「先传资源，再传入口」。这靠发布顺序。

三者缺一不可。构建侧哈希算得再准，服务端给 `index.html` 也设一年缓存，用户永远看不到新版本；发布顺序反了，用户会拿到一个引用了还不存在的 JS 的 HTML，白屏。

## 三种哈希的粒度

webpack 提供三种哈希占位符，粒度从小到大。

| 占位符 | 计算范围 | 变化条件 | 适用位置 |
|---|---|---|---|
| `[fullhash]`（旧写法 `[hash]`） | 整次编译 | 任何模块变化 | 几乎不用 |
| `[chunkhash]` | 单个 chunk 及其依赖 | 该 chunk 或其依赖变化 | 少见 |
| `[contenthash]` | 单个文件最终内容 | 该文件内容变化 | JS、CSS、图片 |

### `[hash]` 与整次编译绑定

实测做过这个对比。配两个入口 `index` 与 `window`，`filename` 写成 `[name].[hash].js`，构建结果是：

```
index.a3f9c1.js
window.a3f9c1.js
```

两个文件的哈希完全一样。原因很直接：`[hash]` 是整个 compilation 的哈希，所有产物共享同一个值。

后果是灾难性的。改 `index` 里一行代码，`window` 的文件名也跟着变，用户把两个文件都重新下载。多入口项目里，这意味着每次发布都是全量失效。

### `[chunkhash]` 与 chunk 绑定

把占位符换成 `[chunkhash]`，两个入口的哈希就分开了。但它仍然不是最优解。

`chunkhash` 的计算包含 chunk 的模块列表和模块的 id。只要模块 id 变了，即使代码一个字没改，哈希也会变。而模块 id 在默认配置下是按解析顺序分配的，插入一个新模块会让后面所有模块的 id 顺延。

### `[contenthash]` 与文件内容绑定

`[contenthash]` 只认最终产出的内容。同样的内容，无论模块 id 怎么排，哈希都不变。

```javascript
output: {
  filename: '[name].[contenthash:8].js',
  chunkFilename: '[name].[contenthash:8].chunk.js',
  assetModuleFilename: 'assets/[name].[contenthash:8][ext]',
}
```

`[contenthash:8]` 里的 `8` 是截取长度，默认 20 位。8 位十六进制有 40 多亿种组合，对一个项目足够，且文件名更短。位数太少会有碰撞风险，4 位在大项目上已经开始出现重名。

## 命名占位符与常用配置

除了哈希，还有几个占位符值得记住。

| 占位符 | 含义 | 示例输出 |
|---|---|---|
| `[name]` | 入口名或 chunk 名 | `index`、`vendors` |
| `[id]` | chunk id | `483` |
| `[ext]` | 原扩展名，含点 | `.png` |
| `[query]` | 请求里的查询串 | `?v=1` |
| `[path]` | 相对 `context` 的路径 | `pages/home/` |

一个生产配置的产物命名大致长这样：

```javascript
module.exports = {
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'js/[name].[contenthash:8].js',
    chunkFilename: 'js/[name].[contenthash:8].chunk.js',
    assetModuleFilename: 'assets/[name].[contenthash:8][ext]',
    clean: true,
  },
}
```

`clean: true` 是 webpack 5 新增的，构建前清空 `output.path`。老项目用 `clean-webpack-plugin`，作用是同一个。不清理的后果是旧哈希文件越积越多，磁盘占用上涨，误回滚时还可能拿到过期文件。

按类型分目录也是必要的。JS、CSS、图片分开放，服务端可以按目录设不同的缓存策略，运维排查时也清楚。

## 让哈希稳定的三个开关

只配 `[contenthash]` 还不够。webpack 有三个开关直接决定哈希稳不稳。

### moduleIds deterministic

模块 id 的生成策略。默认在生产模式下是 `deterministic`，开发模式是 `named`。

```javascript
optimization: {
  moduleIds: 'deterministic',
  chunkIds: 'deterministic',
}
```

`deterministic` 的规则是：按模块的相对路径算一个稳定的短哈希作为 id，与模块在依赖图里的位置无关。这样在中间插入一个新模块，其他模块的 id 不变。

如果用了 `natural`（按顺序递增），插入一个模块会让后面所有 id 顺延，所有 chunk 的 `chunkhash` 全变。这是老项目升级时最容易忽略的一条。

### chunkIds deterministic

同理，chunk id 也要稳定。`deterministic` 之后，chunk 的命名不再依赖构建顺序，增量构建的产物才能复用。

### runtimeChunk

把 webpack 的运行时代码单独抽成一个文件：

```javascript
optimization: {
  runtimeChunk: 'single',
}
```

这一条是长效缓存的关键，下一节展开。

## 为什么 runtime 必须单独抽出来

webpack 的运行时代码包含一张映射表：chunk id 到文件名的对应关系。这段代码会被内联进入口 chunk。

不抽离时，链路是这样的：

```mermaid
graph TD
    A[修改业务代码] --> B[业务 chunk 内容变]
    B --> C[chunk id 映射变]
    C --> D[runtime 内联在入口 chunk]
    D --> E[入口 chunk 的 contenthash 变]
    E --> F[入口 chunk 里包含 vendor 引用]
    F --> G[vendor 被迫重新下载]
```

抽离之后：

```mermaid
graph TD
    A[修改业务代码] --> B[业务 chunk 内容变]
    B --> C[runtime 单独成文件]
    C --> D[只有 runtime 与业务 chunk 的 hash 变]
    D --> E[vendor 的 contenthash 保持不变]
    E --> F[命中浏览器缓存]
```

`runtimeChunk: 'single'` 把所有入口的 runtime 合成一个文件。多入口项目也可以用函数形式，每个入口一份，代价是重复。

抽离之后，浏览器每次要重新下载的是 runtime 和改动的业务 chunk，vendor 稳如泰山。一个典型的中型项目，vendor 占总体积的六到七成，这一步能省掉的流量非常可观。

配套还要做 vendor 拆分，否则业务代码和第三方库在同一个 chunk 里，改业务代码照样会带上 vendor：

```javascript
optimization: {
  runtimeChunk: 'single',
  splitChunks: {
    cacheGroups: {
      vendor: {
        test: /[\\/]node_modules[\\/]/,
        name: 'vendors',
        chunks: 'all',
        priority: -10,
      },
    },
  },
}
```

`priority: -10` 与内置的 `defaultVendors` 持平、高于 `default` 组（-20），保证 vendor 组优先于通用的共享组；想让它压过别的自定义组，把数值调大即可。

## CSS 与静态资源的哈希

CSS 走 `MiniCssExtractPlugin` 时，文件名要单独配：

```javascript
new MiniCssExtractPlugin({
  filename: 'css/[name].[contenthash:8].css',
  chunkFilename: 'css/[name].[contenthash:8].chunk.css',
})
```

注意这里用的是 plugin 的 `filename`，不是 `output.filename`。写成 `output.filename` 对 CSS 不生效，产物会落到根目录且不带哈希。

图片、字体这类资源由 `assetModuleFilename` 控制。`asset` 类型还有一个 `parser.dataUrlCondition.maxSize`，小于阈值的会被转成 base64 内联进 JS。内联的副作用是 JS 体积变大且哈希会随图片变化，所以阈值不要设太大，通常 4KB 到 8KB。

## 服务端缓存头怎么配

构建侧的哈希只解决「文件名会变」，服务端要配合给出正确的缓存指令。

| 资源 | 缓存头 | 理由 |
|---|---|---|
| 带哈希的 JS、CSS、图片 | `Cache-Control: public, max-age=31536000, immutable` | 内容变则文件名变，可以永久缓存 |
| `index.html` | `Cache-Control: no-cache` | 必须每次校验，否则用户拿不到新版本 |
| `service-worker.js` | `Cache-Control: no-cache` | 同理，否则更新不生效 |
| 未带哈希的资源 | `max-age=0, must-revalidate` | 无法保证内容与文件名一致 |

`immutable` 的作用是告诉浏览器「这个 URL 的内容永不变化」，连用户按刷新都不重新请求。只有确定文件名带内容哈希时才敢加，加错了会导致更新永远不生效。

`index.html` 用 `no-cache` 而不是 `no-store`。`no-cache` 仍然会缓存，只是每次使用前要校验，配合 ETag 能拿到 304，比完全禁缓存省一次传输。

## 发布顺序与回滚

哈希方案要求发布有顺序：

1. 先上传所有带新哈希的静态资源。
2. 再上传 `index.html`。
3. 最后清理旧资源，或者保留 N 个版本。

顺序反了会有一个时间窗口：用户拿到新 HTML，引用的 JS 还没传上去，直接 404 白屏。这个窗口在 CDN 上可能持续几十秒，足够让一部分用户撞上。

原子发布的做法是目录级切换：每次发布生成一个带版本号的目录，`index.html` 通过服务端路由指向当前版本，回滚只是改一下指针。这种方式不依赖「先传哪个」，因为新版本目录传完之前不会被引用。

回滚时要注意哈希的反向问题：回滚到旧版本，用户浏览器里可能还缓存着新版本的资源。因为文件名不同，不会冲突，属于安全回滚。

## 常见误用与排查

| 现象 | 根因 | 处理 |
|---|---|---|
| 所有产物哈希一起变 | 用了 `[hash]` 或 `[fullhash]` | 改 `[contenthash]` |
| 改一个入口，另一个也变 | 同上，或 `moduleIds` 非 deterministic | 两者一起改 |
| vendor 每次都变 | runtime 内联在入口里 | `runtimeChunk: 'single'` |
| CSS 没有哈希 | 配了 `output.filename` 而非 plugin 的 `filename` | 改 plugin 配置 |
| 更新后用户仍看旧版 | `index.html` 被长缓存 | 改 `no-cache` |
| 发布后短暂白屏 | 先传了 HTML 后传资源 | 调整发布顺序或做原子发布 |
| 构建后旧文件残留 | 没开 `clean` | `output.clean: true` |

## API 速览

| 配置项 | 所属 | 作用 | 推荐值 |
|---|---|---|---|
| `output.filename` | 配置 | 入口产物命名 | `js/[name].[contenthash:8].js` |
| `output.chunkFilename` | 配置 | 异步 chunk 命名 | `js/[name].[contenthash:8].chunk.js` |
| `output.assetModuleFilename` | 配置 | 资源文件命名 | `assets/[name].[contenthash:8][ext]` |
| `output.clean` | 配置 | 构建前清理 | `true` |
| `optimization.moduleIds` | 配置 | 模块 id 策略 | `deterministic` |
| `optimization.chunkIds` | 配置 | chunk id 策略 | `deterministic` |
| `optimization.runtimeChunk` | 配置 | runtime 抽离 | `single` |
| `optimization.realContentHash` | 配置 | 按压缩后内容重算哈希 | `true`（默认） |
| `[contenthash:8]` | 占位符 | 内容哈希取 8 位 | 按项目规模调 |
| `[ext]` | 占位符 | 原扩展名 | 资源命名常用 |

## Demo 简单示例

一份可直接用于生产的长效缓存配置，重点是四个位置。

```javascript
const path = require('path')
const MiniCssExtractPlugin = require('mini-css-extract-plugin')

module.exports = {
  mode: 'production',
  entry: {
    index: './src/index.js',
    admin: './src/admin.js',
  },
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'js/[name].[contenthash:8].js',
    chunkFilename: 'js/[name].[contenthash:8].chunk.js',
    assetModuleFilename: 'assets/[name].[contenthash:8][ext]',
    clean: true,
    publicPath: '/',
  },
  module: {
    rules: [
      {
        test: /\.css$/,
        use: [MiniCssExtractPlugin.loader, 'css-loader'],
      },
      {
        test: /\.(png|jpe?g|svg|woff2?)$/,
        type: 'asset',
        parser: { dataUrlCondition: { maxSize: 8 * 1024 } },
      },
    ],
  },
  plugins: [
    new MiniCssExtractPlugin({
      filename: 'css/[name].[contenthash:8].css',
      chunkFilename: 'css/[name].[contenthash:8].chunk.css',
    }),
  ],
  optimization: {
    moduleIds: 'deterministic',
    chunkIds: 'deterministic',
    runtimeChunk: 'single',
    splitChunks: {
      cacheGroups: {
        vendor: {
          test: /[\\/]node_modules[\\/]/,
          name: 'vendors',
          chunks: 'all',
          priority: -10,
        },
      },
    },
  },
}
```

验证方法：连续构建两次，不改任何代码，两次产物的文件名应完全一致；只改 `src/index.js` 里一行，`vendors` 的哈希应保持不变，只有 `index` 与 `runtime` 变化。

如果 `vendors` 也变了，按顺序检查三处：`moduleIds` 是否为 `deterministic`、`runtimeChunk` 是否开启、有没有把 `vendors` 和业务代码放进同一个 cacheGroup。

## 项目难点与解决方案

### 难点一：升级 webpack 后 vendor 哈希每次都变

现状：从 webpack 4 升到 5，构建两次产物文件名不同，缓存完全失效。

原因：`optimization.moduleIds` 的默认值变了。webpack 4 生产环境在没显式设置时走的是 `size`（`occurrenceOrder` 打开后按引用顺序分配 id），要拿哈希版还得手动开 `hashedModuleIds`；webpack 5 改成默认 `deterministic`。而这个项目配置里显式写了 `moduleIds: 'natural'`，覆盖了默认值。`natural` 按模块解析顺序分配 id，依赖图的任何波动都会让 id 顺延。

解法：删掉显式的 `moduleIds` 配置，或者改成 `deterministic`。同时检查 `chunkIds`，两个必须一起改，只改一个仍然会漂移。

### 难点二：多入口项目，改一个入口另一个也失效

现状：`index` 和 `admin` 两个入口，改 `index` 的代码，`admin` 的文件名也变了。

原因：两个入口共用了一个 runtime，runtime 里的 chunk 映射表变化，导致所有引用它的 chunk 内容都变。另外 `filename` 可能还在用 `[hash]`。

解法：先确认占位符是 `[contenthash]`，再把 `runtimeChunk` 设为 `'single'`，让 runtime 独立成一个文件。如果两个入口完全独立，可以用函数形式给每个入口单独的 runtime，代价是多一个请求。

### 难点三：CDN 上旧文件堆积，存储成本上涨

现状：每次发布产生一批新哈希文件，旧文件没人清理，半年后 CDN 存储翻了几倍。

原因：哈希命名的代价就是文件名只增不减。构建侧的 `clean` 只清本地 `dist`，管不到 CDN。

解法：发布后保留最近 N 个版本的资源，按清单对比删除。更稳的做法是记录每次发布产生的文件清单，删除时只删「不在最近 N 份清单里」的文件，避免误删仍被引用的资源。回滚窗口内的版本必须保留。

## 面试考点精讲

### 题目1：hash、chunkhash、contenthash 有什么区别？

**【标准答案】**
> 三者的计算范围不同：hash 是整次编译，chunkhash 是单个 chunk，contenthash 是单个文件的最终内容。

① **hash 粒度最粗**：整个 compilation 一个值，所有产物共享。实测验证过，两个入口的产物哈希完全相同。改任何一处，全部文件名都变，缓存命中率归零。

② **chunkhash 按 chunk**：每个 chunk 独立计算，粒度细了一层。但它包含模块 id，模块 id 变动会让哈希变化，即使代码没改。

③ **contenthash 按内容**：只认文件最终字节，同样的内容永远得到同样的哈希。它是最适合长效缓存的粒度，JS、CSS、图片都应该用它。

④ **为什么不统一用 hash**：粒度越粗，无关变更造成的缓存失效越多。多入口项目里用 hash，等于每次发布都全量失效，长效缓存形同虚设。

**【机制串联】**
构建产出 assets → 按占位符计算哈希 → `hash` 取 compilation 全局值 → `chunkhash` 取 chunk 图 → `contenthash` 取 asset 内容 → 替换文件名占位符 → 写盘。

**【场景延伸】**
- webpack 5 里 `[hash]` 还能用吗？答：能，但官方推荐写 `[fullhash]`，语义更清楚，`[hash]` 保留是为了兼容。
- 哈希位数取多少合适？答：默认 20 位，实际 8 位足够，4 位在大项目上有碰撞风险。

**【追问】**
- 为什么改了代码但 contenthash 没变？答：可能改动被压缩或 tree shaking 消除了，最终字节没变，哈希自然不变。
- `[contenthash]` 在 CSS 里为什么有时和 JS 联动？答：CSS 里如果内联了图片的 base64 或引用了 JS 常量，内容会跟着变。

**【易错】** 以为 `[chunkhash]` 就是「按文件内容」，实际上它还受模块 id 影响，改 `moduleIds` 策略能直接改变结果。

### 题目2：为什么要把 runtime 单独抽出来，不抽会怎样？

**【标准答案】**
> runtime 里存着 chunk id 到文件名的映射，内联在入口 chunk 里会让业务改动连带刷新整个入口及其依赖。

① **runtime 的职责**：它是 webpack 的运行时引导代码，负责按 id 加载 chunk、维护模块缓存、处理 `import()` 的 promise。chunk 的文件名映射表就在里面。

② **不抽离的后果**：改业务代码 → 业务 chunk 内容变 → 映射表变 → runtime 变 → 入口 chunk 的 contenthash 变 → 浏览器重新下载入口 chunk，而入口 chunk 通常包含或引用 vendor。

③ **抽离的收益**：runtime 独立成小文件，业务改动只影响业务 chunk 与 runtime，vendor 的 contenthash 保持不变，长期命中缓存。中型项目里 vendor 占总体积六到七成，这一步省下的流量最大。

④ **为什么不用 `[chunkhash]` 绕过**：`chunkhash` 解决不了「映射表变化导致入口 chunk 变」的问题，因为映射表本身就在入口 chunk 的内容里。只有把 runtime 移出去，才能切断这条传导链。

**【机制串联】**
业务代码变更 → chunk 内容变 → runtime 映射表更新 → runtime 独立文件 → vendor 内容未变 → vendor 哈希不变 → 命中缓存。

**【场景延伸】**
- 单入口项目也需要抽 runtime 吗？答：需要，单入口同样有 vendor 与业务的区分，抽离后 vendor 才能稳定。
- 多入口用 `single` 还是函数形式？答：优先 `single`，减少重复；入口之间完全独立且体积敏感时用函数形式各抽一份。

**【追问】**
- runtime 抽离会增加请求数吗？答：会多一个请求，但文件很小且可长缓存，收益远大于成本。
- 抽离后 runtime 的哈希频繁变怎么办？答：正常现象，它本来就承载映射信息，体积极小，重新下载成本可以忽略。

**【易错】** 只加 `runtimeChunk` 却不拆 vendor，业务代码和第三方库仍在同一个 chunk 里，哈希照样一起变。

### 题目3：长效缓存怎么做才算完整落地？

**【标准答案】**
> 构建侧稳定哈希、服务端分级缓存、发布侧保证顺序，三件事同时做到才成立。

① **构建侧**：`[contenthash]` 命名、`moduleIds` 与 `chunkIds` 设为 `deterministic`、`runtimeChunk: 'single'`、vendor 单独拆包。四条缺一条，哈希就会漂移。

② **服务端**：带哈希的资源设 `max-age=31536000, immutable`，`index.html` 设 `no-cache`。给 HTML 设长缓存是最常见的致命错误，用户永远看不到新版本。

③ **发布侧**：先传静态资源再传 HTML，或者用版本目录加指针切换做原子发布。顺序反了会出现「新 HTML 引用不存在的 JS」的白屏窗口。

④ **为什么不只靠构建侧**：文件名带哈希只是让浏览器有能力区分新旧，能不能缓存、缓存多久由响应头决定。两端不配合，哈希方案的价值发挥不出来。

**【机制串联】**
内容哈希命名 → 上传静态资源 → 更新 HTML → 浏览器请求 HTML 校验 → 命中新引用 → 静态资源按哈希命中本地缓存。

**【场景延伸】**
- 用 Service Worker 时要注意什么？答：SW 脚本本身必须 `no-cache`，否则更新逻辑永远不生效，缓存策略也要与哈希方案对齐。
- 灰度发布怎么做？答：按版本目录部署，用网关按比例分流到不同目录，两个版本的资源互不干扰。

**【追问】**
- `immutable` 和 `max-age` 有什么区别？答：`immutable` 告诉浏览器即使用户刷新也不必校验，只在确定内容永不变化时使用。
- 回滚时用户缓存的新版本资源会有问题吗？答：不会，文件名不同互不冲突，回滚只是让 HTML 指向旧文件名。

**【易错】** 给 `index.html` 也加了长缓存，本地测试一切正常，线上用户长期停留在旧版本。

## 参考文档

- webpack 官方文档，output 配置：https://webpack.js.org/configuration/output/
- webpack 官方文档，缓存指南：https://webpack.js.org/guides/caching/
- webpack 官方文档，optimization 配置：https://webpack.js.org/configuration/optimization/
- webpack 官方文档，splitChunks：https://webpack.js.org/plugins/split-chunks-plugin/
- MDN Cache-Control：https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Headers/Cache-Control
- mini-css-extract-plugin：https://github.com/webpack-contrib/mini-css-extract-plugin
- webpack 5 发布说明：https://webpack.js.org/blog/2020-10-10-webpack-5-release/

## 总结

长效缓存这件事，本质是把「文件名」当成内容指纹来用。

指纹要准，就得用 `[contenthash]`，而不是 `[hash]` 或 `[chunkhash]`。`[hash]` 一次编译一个值，改一个字全站失效；`[chunkhash]` 细一层但仍受模块 id 影响；只有 `[contenthash]` 只认字节。

指纹要稳，就得固定三个开关：`moduleIds` 与 `chunkIds` 用 `deterministic`，保证插入新模块不会让旧 id 顺延；`runtimeChunk` 抽离，切断「业务改动 → 映射表变 → 入口 chunk 变 → vendor 重下」这条链；vendor 单独拆包，让第三方库真正独立。

指纹要生效，就得服务端配合。带哈希的资源永久缓存加 `immutable`，`index.html` 用 `no-cache`，发布时先资源后入口，或者直接做版本目录的原子切换。

三条都做到，用户第二次访问的流量能降到接近零；缺任何一条，前面两条的努力都会被最后一条抵消。
