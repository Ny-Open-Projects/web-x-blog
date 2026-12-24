# 深入前端: 前端工程化-Loader链式调用与pitch阶段

> loader 的本质是一个函数，输入是字符串或 Buffer，输出也是。真正难的不是写单个 loader，是理解一条链上十几个 loader 谁先跑、谁后跑、谁能让后面的人不跑。这篇把 normal 与 pitch 两个阶段画成一条折线，讲清顺序、短路、数据传递和异步释放。

## 纲要

- 一个文件进入构建后发生了什么
- loader 的本质：字符串进，字符串出
- 链式调用的顺序
  - 配置里的书写顺序
  - 实际执行顺序
  - 为什么必须从右到左
- 两个阶段：pitch 与 normal
  - 折线模型
  - pitch 的签名与返回值
  - 短路之后发生什么
- `this.data` 与跨阶段传值
- 异步 loader：`this.async` 与回调释放
- 二进制资源：`raw` 与 Buffer
- 常用 loader 的链式组合
- 缓存与 `cacheable`
- 自定义 loader 的落地方式
- 常见误用与排查
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 一个文件进入构建后发生了什么

webpack 从入口出发，遇到 `import './style.css'`，会把这个路径解析成一个绝对路径，然后去 `module.rules` 里匹配规则。命中规则后拿到一组 loader，交给 `loader-runner` 执行。

`loader-runner` 做的事很朴素：把这一组 loader 串起来，前一个的输出作为后一个的输入，最后一个的输出就是模块的源码。串的方式不是简单的 `reduce`，中间还夹着一个反向的 pitch 阶段。

这条链有两个天然约束。第一，每个 loader 只能看到自己前面那个 loader 的输出，看不到原始文件。第二，链上任何一个环节返回了非字符串，后面的环节就会拿到意料之外的类型，通常表现为 `Cannot read property 'replace' of undefined`。

## loader 的本质：字符串进，字符串出

官方文档的定义是「loader 是一个导出为函数的模块」。这句话要拆成三层看：

```javascript
// loaders/replace-loader.js
module.exports = function (source) {
  const options = this.getOptions ? this.getOptions() : {}
  const target = options.target || 'PLACEHOLDER'
  return source.replaceAll(target, '****')
}
```

第一层，它是一个 CommonJS 模块，导出函数。用 ESM 写也可以，`export default function`，webpack 会处理互操作。

第二层，入参 `source` 默认是字符串。如果这个 loader 声明了 `module.exports.raw = true`，`source` 就是 `Buffer`。

第三层，返回值必须是字符串或 Buffer，否则下一个 loader 拿到 `undefined`。实际项目里最常见的情形就是这个：loader 里打印了 `source`、做了替换，但忘了 `return`，构建直接报错，因为下一个 loader 对 `undefined` 调了方法。

`this` 上挂着一批上下文，常用的有：

| 属性 | 作用 |
|---|---|
| `this.getOptions()` | 取 loader 配置项，webpack 5 推荐写法 |
| `this.query` | 旧的配置取值方式，字符串或对象 |
| `this.resourcePath` | 当前文件的绝对路径 |
| `this.context` | 当前文件所在目录 |
| `this.async()` | 声明异步，返回 callback |
| `this.cacheable(flag)` | 标记是否可缓存 |
| `this.addDependency(file)` | 声明额外依赖，参与 watch |
| `this.emitFile(name, content)` | 额外产出一个文件 |

`addDependency` 这个能力很关键但常被忽略。如果 loader 读取了另一个文件（比如从 `theme.json` 里取配色），不声明依赖，那个文件改动时不会触发重新构建，产物就是旧的。

## 链式调用的顺序

### 配置里的书写顺序

```javascript
module.exports = {
  module: {
    rules: [
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader', 'postcss-loader'],
      },
    ],
  },
}
```

数组里 `style-loader` 在最前，`postcss-loader` 在最后。但执行时正好相反：`postcss-loader` 先跑，`css-loader` 第二，`style-loader` 最后。

### 实际执行顺序

```mermaid
graph LR
    A[style.css 源码] --> B[postcss-loader]
    B --> C[css-loader]
    C --> D[style-loader]
    D --> E[JS 模块]
```

原因很直观：`postcss-loader` 处理的是 CSS 文本，它需要原始 CSS；`css-loader` 把 CSS 转成 JS 模块，输出已经是一段 JS 字符串；`style-loader` 要把这段 JS 变成「运行时插入 style 标签」的代码，它必须拿到 JS。顺序反了，`style-loader` 拿到的就是原始 CSS，它没法处理。

### 为什么必须从右到左

这不是 webpack 的怪癖，是管道模型的必然。数据从右往左流，配置从右往左读，和人写代码的习惯相反，所以特别容易配错。

一个记忆办法：**把 `use` 数组想成一个栈，最右边的先执行，最先出结果。** 另一个办法是看输出：越靠左的 loader，处理的东西越接近最终产物；越靠右的，越接近原始文件。

`enforce` 字段会打乱这个顺序。`enforce: 'pre'` 的 loader 排在最前执行（在 normal 链的最右侧之外），`enforce: 'post'` 排在最后。所以完整顺序是：pre loader → 普通 loader（从右到左）→ post loader。`eslint-loader` 这类只读不改的检查器通常放在 `pre`，保证检查的是原始源码。

## 两个阶段：pitch 与 normal

### 折线模型

每个 loader 除了导出的主函数，还可以挂一个 `pitch` 属性。整个执行过程是一条折线：先从左到右走 pitch，再从右到左走 normal。

```mermaid
graph TD
    subgraph pitch 阶段 从左到右
        P1[a.pitch] --> P2[b.pitch] --> P3[c.pitch]
    end
    P3 --> R[读取资源文件]
    subgraph normal 阶段 从右到左
        R --> N3[c] --> N2[b] --> N1[a]
    end
```

假设 `use: ['a', 'b', 'c']`，执行顺序是：

1. `a.pitch`
2. `b.pitch`
3. `c.pitch`
4. 读取文件内容
5. `c`（normal）
6. `b`（normal）
7. `a`（normal）

pitch 从左到右，normal 从右到左，中间的折返点就是「读文件」。这个模型解释了一个常见困惑：为什么 `style-loader` 明明在最左边，却要写 `pitch`。

### pitch 的签名与返回值

```javascript
// loaders/inject-style-loader.js
module.exports = function (source) {
  // normal 阶段：source 是 css-loader 输出的 JS 代码
  return source
}

module.exports.pitch = function (remainingRequest, precedingRequest, data) {
  // remainingRequest：当前 loader 右侧所有 loader 加资源的行内请求串
  // precedingRequest：当前 loader 左侧所有 loader 的请求串
  // data：同一个 loader 的 pitch 与 normal 之间共享的对象
}
```

三个参数各有用途。`remainingRequest` 是最常用的，它让你能在 pitch 里生成一句 `require`，把「剩下的 loader 链」原样交给运行时：

```javascript
module.exports.pitch = function (remainingRequest) {
  const request = JSON.stringify(
    this.utils.contextify(this.context, `!!${remainingRequest}`)
  )
  return `
    const style = document.createElement('style')
    style.textContent = require(${request}).default
    document.head.appendChild(style)
  `
}
```

注意 `!!` 前缀。它的作用是禁用配置里的所有 loader，只走行内请求里指定的那条链，避免递归命中自己。

### 短路之后发生什么

pitch 返回非 `undefined` 值，`loader-runner` 就认为这个 loader 提前给出了结果，于是做三件事：

1. 跳过剩余 loader 的 pitch。
2. 跳过读取资源文件。
3. 从当前 loader 左侧开始，倒序执行 normal。

也就是说，返回值的 loader 自己的 normal 不会执行，左侧 loader 的 normal 照常执行。

这个机制正是 `style-loader` 的实现基础。它在 pitch 里返回一段 JS，这段 JS 在浏览器运行时才去 `require` css-loader 的结果，把 CSS 变成 DOM 操作。构建阶段根本不需要读取 CSS 内容，所以能短路。

## this.data 与跨阶段传值

`pitch` 和 `normal` 是同一个 loader 的两个函数，但它们不在同一个调用栈里，普通闭包变量传不过去。`this.data` 就是为此准备的：

```javascript
module.exports = function (source) {
  // 读 pitch 阶段存下的值
  if (this.data && this.data.skipped) {
    return source
  }
  return source
}

module.exports.pitch = function (remainingRequest, precedingRequest, data) {
  data.startedAt = Date.now()
  data.config = this.getOptions()
}
```

`data` 是每个 loader 独立的一份，不会串到别的 loader 上。这一点和 `this` 不同，`this` 在整条链上是同一个上下文对象（共享 `resourcePath`、`query` 等），只有 `data` 是按 loader 隔离的。

一个容易踩的细节是：在 pitch 里读配置用 `this.getOptions()`，在 normal 里也用同一个方法，不要一个用 `this.query` 一个用 `getOptions`。两者在简单场景下等价，但 `query` 在配置为对象时会做字符串化，类型信息会丢。

## 异步 loader：this.async 与回调释放

同步 loader 直接 `return`，异步 loader 必须显式声明：

```javascript
module.exports = function (source) {
  const callback = this.async()

  someAsyncTask(source)
    .then((result) => callback(null, result))
    .catch((err) => callback(err))
}
```

`this.async()` 返回一个 Node 风格的 callback，签名是 `(err, result, map, meta)`。调用它就等于告诉 `loader-runner`：这个 loader 不会同步返回，等我回调。

三个必须记住的点：

第一，调了 `this.async()` 就不要再 `return` 内容。返回值会被忽略，返回 `undefined` 也不会报错，但结果丢了，排查起来很费劲。

第二，每条分支都必须调 callback。`catch` 里也要调，传 `err`。漏掉任何一条分支，构建会静默挂住，和插件里忘调 callback 是同一种病。

第三，第四个参数 `meta` 不进 `this.data`，它是作为下一个（左侧）loader normal 函数的第三个入参传下去的，签名是 `(source, map, meta)`，可以把 AST 之类的结构化信息直接递给下一环，比序列化进字符串高效。`this.data` 只承载同一个 loader 的 pitch 与 normal 之间的共享对象，两者别混。

## 二进制资源：raw 与 Buffer

处理图片、字体、wasm 这类文件，必须声明 `raw`：

```javascript
module.exports = function (source) {
  // source 是 Buffer
  if (source.length > 10 * 1024) {
    this.emitFile('oversize.bin', source)
  }
  return source
}

module.exports.raw = true
```

不声明 `raw`，webpack 会先把 Buffer 转成 UTF-8 字符串，二进制内容直接损坏，产出的图片打不开。这个错误不会报，只会得到一个坏文件，属于最难排查的一类。

`file-loader` 与 `asset modules` 的区别也在这里。webpack 5 用 `asset/resource`、`asset/inline`、`asset/source`、`asset` 四种类型替代了 `file-loader`、`url-loader`、`raw-loader`，内部就是按 `raw` 和尺寸阈值分流的。

## 常用 loader 的链式组合

| 场景 | 配置（从右到左执行） | 说明 |
|---|---|---|
| CSS 注入 | `style-loader`、`css-loader`、`postcss-loader` | 开发态，样式进 JS |
| CSS 抽离 | `MiniCssExtractPlugin.loader`、`css-loader`、`postcss-loader` | 生产态，样式出独立文件 |
| TS | `babel-loader`、`ts-loader` | 少见，通常二选一 |
| 图片 | `asset/resource` | 内置，替代 `file-loader` |
| SVG 组件 | `svg-inline-loader` 或自定义 loader | 需要拿到 SVG 文本 |

`MiniCssExtractPlugin` 是个特殊案例：它同时提供 loader 和 plugin。loader 负责在 pitch 阶段把 CSS 抽到独立文件并返回一个空模块，plugin 负责在 `emit` 阶段把抽出的内容写成 asset。这就是为什么它要在 `module.rules` 和 `plugins` 两处都配置。

`style-loader` 与 `MiniCssExtractPlugin.loader` 不能同时用。两者都在 pitch 阶段短路，谁在前面谁生效，同时配置的结果是样式要么全进 JS 要么全抽离，取决于顺序，非常隐蔽。

## 缓存与 cacheable

webpack 默认认为 loader 是纯函数，相同输入产生相同输出，因此结果可以缓存。如果 loader 依赖外部可变状态（时间戳、环境变量、随机数），必须显式声明：

```javascript
module.exports = function (source) {
  this.cacheable(false)
  return `// built at ${Date.now()}\n${source}`
}
```

`cacheable(false)` 会让这个模块跳过缓存，每次重新执行。滥用它的代价是构建变慢，所以更好的做法是把变化的东西声明成依赖：

```javascript
this.addDependency(path.resolve(__dirname, 'build-info.json'))
```

声明依赖之后，文件不变就命中缓存，变了就自动失效，比关缓存精确得多。

## 自定义 loader 的落地方式

自定义 loader 有两种引入方式。

第一种是路径直引，`use: [path.resolve(__dirname, 'loaders/replace-loader.js')]`。简单，但每次都要写绝对路径。

第二种是 `resolveLoader.modules`，把本地目录加进解析路径：

```javascript
module.exports = {
  resolveLoader: {
    modules: ['node_modules', path.resolve(__dirname, 'loaders')],
  },
  module: {
    rules: [{ test: /\.js$/, use: ['replace-loader'] }],
  },
}
```

这样 `use` 里直接写 loader 名，webpack 会先去 `node_modules` 找，找不到再去 `loaders` 目录找。适合一个项目里维护多个自定义 loader 的场景。

再进一步是发布成独立包，名字约定为 `xxx-loader`，装上就能用。这一步的收益是跨项目复用，代价是要处理版本兼容。

## 常见误用与排查

| 现象 | 根因 | 处理 |
|---|---|---|
| 下一个 loader 报 `undefined` | 当前 loader 忘了 `return` | 检查每个分支都有返回值 |
| 构建静默挂住 | 异步 loader 某条分支没调 callback | `catch` 里也要 `callback(err)` |
| 图片打不开 | 没声明 `raw`，Buffer 被转成字符串 | 加 `module.exports.raw = true` |
| 样式重复插入 | `style-loader` 与抽离 loader 同时配 | 二选一，按环境切换 |
| 改了配置文件不重新构建 | 没 `addDependency` | 声明额外依赖 |
| loader 无限递归 | 行内请求没加 `!!` | 用 `!!` 禁用配置 loader |

## API 速览

| API | 所属 | 作用 | 注意点 |
|---|---|---|---|
| `module.exports = fn` | loader | normal 阶段 | 必须返回字符串或 Buffer |
| `module.exports.pitch` | loader | pitch 阶段 | 返回非 `undefined` 即短路 |
| `module.exports.raw` | loader | 声明二进制入参 | 入参变 Buffer |
| `this.getOptions()` | 上下文 | 取配置 | webpack 5 推荐 |
| `this.async()` | 上下文 | 声明异步 | 返回 callback |
| `this.cacheable(bool)` | 上下文 | 控制缓存 | 默认 true |
| `this.addDependency(path)` | 上下文 | 声明依赖 | 参与 watch |
| `this.emitFile(name, buf)` | 上下文 | 额外产出文件 | 不受 `assets` 影响 |
| `this.resourcePath` | 上下文 | 当前文件路径 | 常用于生成 sourcemap |
| `this.utils.contextify` | 上下文 | 生成相对请求 | 配合 pitch 使用 |
| `resolveLoader.modules` | 配置 | loader 解析路径 | 本地 loader 常用 |

## Demo 简单示例

下面这个 loader 组合演示 pitch 短路与 `this.data` 传值。功能是把 `.md` 文件转成一个导出 HTML 字符串的模块，同时在 pitch 阶段记录耗时。

```javascript
// loaders/markdown-loader.js
const marked = require('marked')

module.exports = function (source) {
  const html = marked.parse(source)
  const cost = Date.now() - (this.data.startedAt || Date.now())
  this.emitFile(`md-${Date.now()}.log`, `parse cost: ${cost}ms`)

  return `export default ${JSON.stringify(html)}`
}

module.exports.pitch = function (remainingRequest, precedingRequest, data) {
  data.startedAt = Date.now()
  data.resource = this.resourcePath
}
```

```javascript
// loaders/wrap-loader.js
// 在 pitch 里短路：不读文件，直接产出一个空模块并打印链信息
module.exports = function (source) {
  return source
}

module.exports.pitch = function (remainingRequest, precedingRequest, data) {
  if (process.env.SKIP_MD === '1') {
    console.log('[wrap] short circuit, remain:', remainingRequest)
    return 'export default ""'
  }
}
```

```javascript
// webpack.config.js
const path = require('path')

module.exports = {
  mode: 'development',
  entry: './src/index.js',
  output: { path: path.resolve(__dirname, 'dist'), filename: '[name].js' },
  resolveLoader: {
    modules: ['node_modules', path.resolve(__dirname, 'loaders')],
  },
  module: {
    rules: [
      {
        test: /\.md$/,
        use: ['wrap-loader', 'markdown-loader'],
      },
    ],
  },
}
```

执行顺序是：`wrap-loader.pitch` 先跑，`markdown-loader.pitch` 第二，然后读文件，`markdown-loader` 的 normal 先跑，`wrap-loader` 的 normal 最后跑。

当 `SKIP_MD=1` 时，`wrap-loader.pitch` 返回了字符串，整条链短路，文件不会被读取，`markdown-loader` 一次都不会执行。这就是「构建阶段不需要内容」的场景下最省成本的写法。

## 项目难点与解决方案

### 难点一：loader 顺序配错，产物内容莫名其妙

现状：CSS 里写了 `@import`，产物中这段 `@import` 原样保留，浏览器加载时又发了一次请求。

原因：`postcss-loader` 放在了 `css-loader` 左边。`css-loader` 先把 CSS 转成 JS 模块，`postcss-loader` 拿到的已经是 JS 字符串，`@import` 处理规则自然不生效。

解法：确认顺序为 `style-loader`、`css-loader`、`postcss-loader`，越靠右越接近原始文件。排查方法很直接：在可疑 loader 里 `console.log(this.resourcePath, source.slice(0, 80))`，看它拿到的到底是 CSS 还是 JS。

### 难点二：异步 loader 让构建随机挂死

现状：本地构建正常，CI 上偶尔卡住十分钟后超时，日志停在某个模块。

原因：异步 loader 的 `catch` 分支只打了日志，没有调 `callback(err)`。本地因为请求快，几乎走不到 catch；CI 网络抖动时命中，整条链就挂在那里。

解法：把 callback 的调用收敛到 `finally`，并且用一个 `done` 标志防重复调用：

```javascript
let called = false
const done = (err, result) => {
  if (called) return
  called = true
  callback(err, result)
}
```

规范上要求任何分支都走到 `done`，包括超时分支。

### 难点三：自定义 loader 读外部配置，改了不生效

现状：主题色配在 `theme.config.js` 里，改了颜色重新构建，产物还是旧色。

原因：loader 用 `require` 读了配置文件，但没有声明依赖。webpack 的 watch 只盯着模块图里的文件，loader 顺手读的文件不在图里。

解法：`this.addDependency(path.resolve(__dirname, '../theme.config.js'))`。声明之后，文件变动会触发相关模块重新构建。如果配置很多，用一个循环批量声明，别漏。

## 面试考点精讲

### 题目1：多个 loader 的执行顺序是怎样的，为什么是这个顺序？

**【标准答案】**
> 配置里从右到左执行，因为 loader 是管道，每一环接收上一环的输出，越靠右越贴近原始文件。

① **顺序规则**：`use: ['style-loader', 'css-loader', 'postcss-loader']` 的实际执行是 `postcss-loader`、`css-loader`、`style-loader`。数组最右的先执行，最左的最后执行。

② **原因在数据形态**：`postcss-loader` 需要原始 CSS 文本，`css-loader` 需要 CSS 并输出 JS 模块，`style-loader` 需要 JS 才能生成运行时插入样式的代码。每一环的输入必须是上一环的输出，顺序由数据形态倒推出来。

③ **enforce 会改变全局顺序**：`enforce: 'pre'` 的 loader 在所有普通 loader 之前执行，`enforce: 'post'` 在之后。完整顺序是 pre、普通（从右到左）、post。

④ **为什么不设计成从左到右**：从左到右会让配置的书写顺序与数据流方向相反，配置者要在脑子里反转一次才能写出正确的数组。而现在的方式，数组顺序与「产物→原始」的加工层次一致：越靠左越接近产物，写配置时相当于在倒着写数据流，这正是顺序容易配错的原因。

**【机制串联】**
`module.rules` 匹配 → 取出 loader 数组 → 从左到右跑 pitch → 读文件 → 从右到左跑 normal → 最后输出模块源码。

**【场景延伸】**
- 想在所有 loader 之前做一次源码检查，怎么配？答：用 `enforce: 'pre'` 加检查类 loader，保证它拿到的是原始源码。
- 同一个文件被多条规则命中怎么办？答：loader 会按规则顺序拼接，`oneOf` 可以保证只命中一条，避免意外的链式叠加。

**【追问】**
- `style-loader` 在最左边，为什么它反而最先有机会介入？答：因为它用的是 pitch 阶段，pitch 从左到右执行，位置最左意味着最早执行。
- 行内 loader 和配置 loader 谁先？答：pitch 阶段行内 loader 先跑，因为配置里的 loader 会被拼在行内之后；normal 阶段反过来，配置 loader 先跑、行内 loader 最后跑。`!!` 可以完全禁用配置 loader。

**【易错】** 以为 `use` 数组就是执行顺序，把 `style-loader` 写在最后，结果 CSS 被当成 JS 处理直接报语法错。

### 题目2：pitch 阶段是干什么的，什么场景必须在 pitch 里做？

**【标准答案】**
> pitch 是 normal 之前的正向遍历，它的价值是能在读文件之前介入，甚至让整条链短路。

① **执行方向相反**：pitch 从左到右，normal 从右到左，中间夹着读取资源文件。所以 pitch 的执行时机早于任何 normal，也早于文件被读取。

② **短路能力**：pitch 返回非 `undefined` 值，剩余 loader 的 pitch 被跳过、文件不再读取、从当前 loader 左侧开始倒序跑 normal。返回值的 loader 自身 normal 不执行。

③ **典型场景是运行时注入**：`style-loader` 在 pitch 里返回一段 JS，这段 JS 在浏览器运行时才 `require` css-loader 的结果。构建阶段不需要 CSS 内容，短路能省掉一次文件读取和一整条 normal 链。

④ **为什么不在 normal 里做**：normal 拿到的是上一个 loader 的输出，此时文件已经读过、右侧 loader 已经跑完。要做「阻止右侧 loader 执行」这件事，只有 pitch 有机会，normal 没有。

**【机制串联】**
pitch 从左到右 → 命中短路 → 跳过剩余 pitch → 跳过读文件 → 从当前 loader 左侧倒序跑 normal → 输出模块。

**【场景延伸】**
- 想在编译前拦截某些文件、直接返回空模块怎么做？答：写一个 pitch 返回空导出，按 `resourcePath` 判断命中条件。
- pitch 里能拿到配置吗？答：能，`this.getOptions()` 在 pitch 里同样可用，`this` 上下文与 normal 一致。

**【追问】**
- pitch 返回空字符串会短路吗？答：会，判断条件是「非 undefined」，空字符串也算有效返回值。
- 短路后左侧 loader 的 normal 还会执行吗？答：会，从短路 loader 的左侧开始倒序执行，这正是 `style-loader` 能包住 `css-loader` 结果的原因。

**【易错】** 在 pitch 里 `return` 了值，又在 normal 里期待被执行，实际上该 loader 的 normal 已经被跳过。

### 题目3：loader 里怎么做异步处理和缓存，有哪些坑？

**【标准答案】**
> 异步靠 `this.async()` 拿 callback 并保证每条分支都释放，缓存靠 `cacheable` 与 `addDependency` 精确控制。

① **异步必须显式声明**：调用 `this.async()` 后返回一个 Node 风格 callback，签名是 `(err, result, map, meta)`。声明之后不能再靠 `return` 返回内容，返回值会被忽略。

② **每条分支都要释放**：成功、失败、超时，任何一条路径不调 callback，构建都会静默挂住。工程上用一个带标志位的 `done` 函数收敛，防止重复调用和漏调。

③ **缓存默认开启**：webpack 认为 loader 是纯函数，相同输入可复用输出。依赖时间、随机数、环境变量的 loader 必须 `this.cacheable(false)`，否则会拿到过期结果。

④ **更精确的做法是声明依赖**：`this.addDependency(file)` 把外部文件纳入 watch，文件不变就命中缓存，变了就失效。这比直接关缓存好，因为保留了缓存收益。

**【机制串联】**
loader 执行 → `this.async()` 挂起 → 异步任务完成 → `callback(err, result)` 释放 → 结果进入下一环 → 命中缓存则跳过执行。

**【场景延伸】**
- loader 需要读一个目录下所有文件怎么办？答：用 `this.addContextDependency(dir)` 声明目录依赖，目录内新增文件也会触发重建。
- 想在 loader 之间传 AST 而不是字符串怎么办？答：通过 callback 的第 4 个参数 `meta` 传，它会作为左侧 loader normal 函数的第三个入参 `(source, map, meta)` 被收到，避免序列化开销；`this.data` 是每个 loader 各自私有的一份，只在本 loader 的 pitch 与 normal 之间共享，不能拿来接上游的 `meta`。

**【追问】**
- 异步 loader 返回 Promise 行不行？答：可以，但要配合 `this.async()` 或直接 `return promise`，webpack 5 支持返回 Promise，混用两种写法容易出错。
- `cacheable(false)` 有什么代价？答：该模块每次构建都重新执行，大项目上会明显拖慢增量构建速度。

**【易错】** 在 `catch` 里只 `console.error` 不调 callback，本地难复现，CI 上表现为构建随机超时。

## 参考文档

- webpack 官方文档，loader 概念：https://webpack.js.org/concepts/loaders/
- webpack 官方文档，编写 loader：https://webpack.js.org/contribute/writing-a-loader/
- webpack 官方文档，loader 接口：https://webpack.js.org/api/loaders/
- loader-runner 源码：https://github.com/webpack/loader-runner
- webpack 官方文档，模块规则：https://webpack.js.org/configuration/module/
- webpack 官方文档，资源模块：https://webpack.js.org/guides/asset-modules/
- style-loader 实现说明：https://github.com/webpack-contrib/style-loader
- mini-css-extract-plugin：https://github.com/webpack-contrib/mini-css-extract-plugin

## 总结

loader 这条链，记住三件事就够用。

第一，顺序是反的。`use` 数组从右往左执行，越靠右越贴近原始文件，越靠左越贴近产物。配错顺序的表现通常不是报错，而是某个处理步骤静默失效。

第二，pitch 是正向的。它从左往右跑，跑在 normal 之前、跑在文件读取之前，返回值可以让整条链短路。`style-loader` 能在构建阶段不读 CSS，靠的就是这个能力。

第三，回调必须释放。异步 loader 的每一条分支都要调 callback，漏一条就是一次静默挂死，而且在本地很难复现。

最后补一条实践口径：自定义 loader 优先用 `addDependency` 而不是 `cacheable(false)`，前者保留了缓存收益，后者是把整个模块从缓存体系里摘出去。
