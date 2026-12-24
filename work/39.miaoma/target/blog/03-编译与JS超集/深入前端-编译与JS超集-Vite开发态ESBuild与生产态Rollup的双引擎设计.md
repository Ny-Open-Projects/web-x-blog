# 深入前端: 编译与JS超集-Vite开发态ESBuild与生产态Rollup的双引擎设计

> 构建工具的面试里常见三个问题：Vite 的核心概念、为什么开发用 ESBuild 而生产用 Rollup、怎么理解 bundleless。这篇把三个问题拆开，讲清 Vite 的两段式架构到底解决了什么。

## 纲要

- 问题背景：Webpack 的开发态在等什么
- bundleless 的前提：原生 ESM 与浏览器能力边界
- 开发态：按需编译与依赖预构建
  - 请求驱动的模块转换
  - 预构建解决的两个具体问题
- 生产态：为什么必须换成 Rollup
  - ESBuild 的能力缺口
  - Rollup 的产物优化与 treeshaking
- 两套插件体系与钩子的差异
- 配置解析：`vite.config.js` 的关键项
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：Webpack 的开发态在等什么

Webpack 的开发服务器启动时要先把整个依赖图走一遍：从 entry 出发，递归解析所有 import，对每个模块跑 loader，生成 chunk，最后把产物放进内存。模块越多，这一步越慢。中大型项目冷启动几十秒是常态，原因不是机器慢，而是**它必须先知道全貌才能提供服务**。

Vite 换了一个前提：浏览器已经原生支持 ESM，那就不需要先打包。开发服务器只做两件事：把源码按请求转成浏览器能跑的 ESM，以及把 `node_modules` 里的 CommonJS 依赖预先处理成 ESM。首屏只编译当前路由用到的模块，剩下的等你点进去再说。

常见资料把 Vite 的特点概括为「快速启动、及时热更新、原生 ESM 支持、插件体系按需编译」，四句话对应四个设计决策。

```mermaid
flowchart TB
    subgraph 开发态
        A[浏览器请求 /src/main.js] --> B[Vite 静态服务]
        B --> C[按需 transform 单文件]
        C --> D[返回 ESM 源码]
        D --> E[浏览器自行解析 import]
    end
    subgraph 生产态
        F[rollup 全量构建] --> G[treeshaking + 压缩 + 分包]
        G --> H[静态产物]
    end
```

## bundleless 的前提：原生 ESM 与浏览器能力边界

bundleless 不是「不打包」，而是「开发阶段不打包」。它成立需要三个前提：

- 浏览器支持 `<script type="module">`，能自己解析 `import` 并发出后续请求。
- 服务器能对每个模块请求单独返回转换后的 ESM 代码。
- 裸模块名（`import React from 'react'`）能被解析成可访问的 URL。

第三条是最麻烦的。浏览器不认识 `react` 这个裸标识符，它只认相对路径和绝对 URL。所以 Vite 必须做一层重写，把 `import React from 'react'` 改写成 `import React from '/node_modules/.vite/deps/react.js'`。这一步就是依赖预构建。

## 开发态：按需编译与依赖预构建

### 请求驱动的模块转换

开发态下 Vite 不遍历依赖图，它等浏览器来要。请求 `/src/App.vue` 时，服务端读这个文件，用 `@vitejs/plugin-vue` 把它编译成 JS，重写其中的 import 路径，返回。请求 `/src/utils/format.ts` 时同理，用 esbuild 做 TS 到 JS 的转换。

这样做的直接后果是业务源码的编译推迟到请求到来时，启动耗时主要与依赖预构建、文件监听和插件初始化相关；项目规模增长与之弱相关，依赖庞大的项目甚至会退回秒级。

代价也很明确：**首屏的请求数变多**。一个模块一个请求，深层依赖会触发瀑布式加载。HTTP/1.1 下这是灾难，HTTP/2 的多路复用能缓解，但仍然不如打包后的单文件。这也是为什么生产环境必须回到打包模式。

### 预构建解决的两个具体问题

`node_modules` 里的依赖不能直接按需转换，原因有两个：

- **模块格式不统一**。大量 npm 包仍是 CommonJS，浏览器不认识 `require` 和 `module.exports`，必须先转成 ESM。
- **请求数量爆炸**。一个 `lodash-es` 有几百个内部模块，逐个请求会产生几百次往返。预构建把它们合并成单个文件，几百个请求变成一次。

预构建用 esbuild 完成，产物落在 `node_modules/.vite/deps/`，带缓存。缓存失效的判定依据是 `package.json` 的 `dependencies`、lockfile 内容、以及 `vite.config.js` 里的相关配置。三者任一变化才重新构建。

相关配置入口：

```javascript
export default defineConfig({
  optimizeDeps: {
    include: ['lodash-es'],
    exclude: ['your-local-linked-pkg'],
    esbuildOptions: { target: 'es2020' },
  },
});
```

`include` 用于强制预构建那些 Vite 静态分析不出、但运行时才 import 的包（典型的动态 `require`）。`exclude` 用于排除本地 link 的包。

## 生产态：为什么必须换成 Rollup

### ESBuild 的能力缺口

把两者的差异整理成对照表，核心是三点：

| 维度 | ESBuild | Rollup |
|---|---|---|
| 语言 | Go 编写，多线程 | JavaScript，单线程 |
| 速度 | 单文件转译通常显著快于 JS 实现，生产构建总耗时不能直接用数量级概括 | 慢，但可接受 |
| 代码分割与 CSS 处理 | 支持但成熟度不足 | 成熟，插件生态完整 |
| treeshaking 精度 | 较粗 | 精细，副作用分析完善 |
| 插件生态 | 相对薄弱 | 丰富，Vite 插件体系基于它 |

ESBuild 的定位是「快」，Rollup 的定位是「产物质量」。开发态要的是快，因为每次改文件都要重编译；生产态要的是产物小、分包合理、treeshaking 彻底，慢一点可以接受。

### Rollup 的产物优化与 treeshaking

生产构建时 Vite 调用 Rollup，同时仍然用 esbuild 做两件辅助工作：TS/JSX 转译、以及默认的代码压缩（`build.minify` 默认就是 `'esbuild'`）。

```javascript
export default defineConfig({
  build: {
    outDir: 'dist',
    minify: 'esbuild',
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
        },
      },
    },
  },
});
```

这段配置有个细节值得注意：如果要用 terser 压缩，必须先单独安装 `terser`，否则构建会报错。因为 Vite 只把 esbuild 作为内置依赖，terser 是可选方案。

## 两套插件体系与钩子的差异

对比 Webpack 插件与 Vite 插件时，核心区分是：**Webpack 插件用来强化构建过程或输出，通过暴露的钩子在不同时机做处理；loader 负责模块编译与解析，两者不能混用**。

Vite 插件则是 Rollup 插件接口的超集，多出一批 Vite 专属钩子：

```mermaid
flowchart LR
    subgraph 通用钩子
        A1[resolveId] --> A2[load] --> A3[transform] --> A4[generateBundle]
    end
    subgraph Vite 专属
        B1[config] --> B2[configResolved] --> B3[configureServer] --> B4[transformIndexHtml]
    end
```

关键差异在时机语义：

- `resolveId` / `load` / `transform` 在开发态和生产态都走，因为它们描述的是模块解析，与是否打包无关。
- `generateBundle` 只在生产构建时触发，开发态没有 bundle 概念。
- `configureServer` 只在开发态触发，用于挂中间件。
- `transformIndexHtml` 两态都走，用于改写 HTML 入口。

示例项目里的自定义插件 `assetsStatePlugin` 用的是 `generateBundle`，它在构建结束时遍历 bundle、统计每个产物体积、写出一份统计文件。这个钩子只在 `vite build` 时执行，`vite dev` 下不会触发，原因就是上面这条。

## 配置解析：`vite.config.js` 的关键项

下面这份完整配置里，有几项值得逐条解释：

```javascript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': '/src' },
  },
  server: {
    port: 3000,
    open: true,
    proxy: {
      '/api': {
        target: 'http://jsonplaceholder.typicode.com',
        changeOrigin: true,
        rewrite: (path) => path.replace('/api', ''),
      },
    },
  },
  css: {
    preprocessorOptions: {
      less: { javascriptEnabled: true },
    },
  },
  define: {
    VERSION: process.env.VERSION || 'vite',
  },
});
```

- `resolve.alias` 的 `'@': '/src'` 是绝对路径写法，Vite 会按项目根解析。别名必须在 Vite 里配，因为浏览器解析 import 时不做路径推断。
- `server.proxy` 的 `changeOrigin: true` 改写请求的 Host 头，避免后端按 Host 做校验时被拒。`rewrite` 负责去掉 `/api` 前缀，因为后端真实路径没有这个前缀。
- `css.preprocessorOptions.less.javascriptEnabled` 是 Less 3.x 之后的安全限制，不开启则 `.less` 文件里不能写 JS 表达式。
- `define` 做编译期文本替换，`VERSION` 会被直接替换成字面量。它不是运行时变量，不能用它读动态值。

## API 速览

| 配置项 / 钩子 | 类型 | 作用 | 默认值与注意事项 |
|---|---|---|---|
| `optimizeDeps.include` | `string[]` | 强制预构建的依赖 | 动态 import 的包需显式列出 |
| `optimizeDeps.exclude` | `string[]` | 排除预构建 | 本地 link 包常用 |
| `server.port` | `number` | 开发端口 | 被占用时自动顺延 |
| `server.proxy[x].changeOrigin` | `boolean` | 改写 Host 头 | 跨域调试常开 |
| `server.proxy[x].rewrite` | `(path) => string` | 路径重写 | 前端前缀与后端路径解耦 |
| `build.minify` | `'esbuild' \| 'terser' \| false` | 压缩方式 | 默认 `'esbuild'`，terser 需另装 |
| `build.rollupOptions` | `object` | 透传给 Rollup | 分包策略写这里 |
| `define` | `Record<string,string>` | 编译期常量替换 | 值必须是字符串字面量 |
| `transform` 钩子 | `async (code, id)` | 单模块转换 | 两态都执行 |
| `generateBundle` 钩子 | `async (options, bundle)` | 产物处理 | 仅生产构建触发 |
| `configureServer` 钩子 | `(server) => void` | 挂开发中间件 | 仅开发态触发 |

## Demo 简单示例

一个能直接对比两态差异的插件，用来观察钩子的触发时机：

```javascript
// vite-plugin-phase-log.js
export default function phaseLogPlugin() {
  return {
    name: 'phase-log',
    configResolved(config) {
      console.log('[phase] resolved, command =', config.command);
    },
    configureServer(server) {
      console.log('[phase] dev server created');
    },
    transform(code, id) {
      if (id.endsWith('.ts')) {
        console.log('[phase] transform', id);
      }
      return null;
    },
    generateBundle(_, bundle) {
      const files = Object.keys(bundle);
      console.log('[phase] bundle files =', files.length);
    },
  };
}
```

跑 `vite dev` 会看到 `configResolved`、`configureServer`、以及若干次 `transform`，没有 `generateBundle`。跑 `vite build` 会看到 `configResolved`、若干次 `transform`、以及一次 `generateBundle`，没有 `configureServer`。这条观察就是理解 Vite 双引擎最省力的入口。

## 项目难点与解决方案

**难点：预构建缓存导致依赖更新不生效。**

排查顺序：先确认 `node_modules/.vite/deps` 目录的修改时间，再看 `package.json` 与 lockfile 是否真的变了。如果依赖是通过本地路径 link 进来的，Vite 的缓存失效逻辑可能感知不到，需要显式 `optimizeDeps.exclude` 或删掉 `.vite` 目录。

**难点：开发态正常，生产构建报错。**

最常见的原因是某个模块在开发态走了 `transform` 的单文件路径，生产态却要经过 Rollup 的完整解析。两态的模块图不一致时，动态 import 的路径拼接、`require` 的运行时判定都容易出问题。定位方法是固定用 `vite build && vite preview` 复现，而不是只看 dev。

**难点：别名在 TS 里报红但运行正常。**

`resolve.alias` 只解决构建期解析，TS 的类型解析需要 `tsconfig.json` 里的 `paths` 单独配一份。两份配置不一致时，编辑器报错但代码能跑，或者反过来。

**难点：`define` 的值不是字符串。**

`define` 做的是文本替换，`define: { DEBUG: true }` 会生成 `if (true)`，但 `define: { DEBUG: 'true' }` 才是标准写法。传对象进去会被序列化成字符串，容易踩空。

## 面试考点精讲

### 题目一：Vite 为什么比 Webpack 启动快

**【标准答案】**

> 因为 Webpack 必须先遍历完整依赖图才能提供服务，Vite 把编译推迟到请求到来时，启动耗时与项目规模解耦。

① **范式差异**：Webpack 从 entry 出发递归解析 import、对每个模块跑 loader、生成 chunk 再放进内存，模块越多这一步越慢；Vite 的 dev server 启动只做两件事，按请求转单文件、预构建 `node_modules`。

② **机制**：浏览器原生支持 `<script type="module">`，能自己解析 import 并发出后续请求，服务端只需把单模块的转换结果返回，并把裸模块名重写成可访问的 URL。

③ **解耦的准确含义**：业务源码不做全量预编译，启动耗时主要与依赖预构建、文件监听和插件初始化相关，与业务模块数弱相关；快的原因是省掉了「先知道全貌」这一步，不是单次转换更快，依赖规模大时仍可能退回秒级。

④ **取舍**：省掉全量编译换来首屏请求数上升，深层依赖出现瀑布式加载，HTTP/1.1 下体感可能更差；另外预构建仍要扫一遍 `node_modules`，这部分冷启动成本没有消失。

**【机制串联】**

浏览器请求 `/src/main.js` → dev server 读该文件 → `@vitejs/plugin-vue` 或 esbuild 转成单模块 JS → 重写其中的 import 路径 → 返回 ESM 交给浏览器 → 浏览器再请求下一层依赖，循环到首屏渲染完成。

**【场景延伸】**

- 如果是 monorepo，几十个包互相 import 源码。答：启动仍快，但预构建要扫全部 workspace 依赖，冷启动会退回秒级，用 `optimizeDeps.exclude` 把源码包排除掉。
- 如果首屏冒出几百个模块请求。答：这是首屏慢不是启动慢，判断依据看 network 瀑布图，不能看 server ready 的时间点。

**【追问】**

- 为什么不干脆把快归因于 esbuild？答：esbuild 只解释单文件转换快，真正省掉的是先建全图这一步；同样用 Rollup 做单文件转换，启动一样快。
- 热更新为什么也跟着快？答：只需让浏览器重新请求变更模块及其边界，不必重建 chunk 图，影响面被限制在模块粒度。

**【易错】** 只答「esbuild 用 Go 写所以快」，把架构差异答成语言差异，面试官接着问「那用 Go 重写 Webpack 行不行」就答不上来。

### 题目二：为什么开发态用 ESBuild，生产态用 Rollup

**【标准答案】**

> 开发态优化重编译延迟，ESBuild 用 Go 多线程换速度；生产态优化产物质量，Rollup 的 treeshaking 与分包更成熟。

① **目标不同**：dev 每次改文件都要重编译，速度是唯一指标；build 一次构建，产物要小、分包合理、死代码清干净，慢一点可以接受。两个场景的优化目标本来就相反。

② **能力缺口**：ESBuild 的 treeshaking 偏保守、副作用分析较粗，代码分割与 CSS 处理支持但成熟度不足；Rollup 副作用分析完善，而 Vite 的插件接口本身就是 Rollup 插件接口的超集。

③ **分工而非互斥**：生产构建里 esbuild 仍然干活，负责 TS 与 JSX 转译、以及默认压缩（`build.minify` 默认就是 `'esbuild'`）。Rollup 只管模块图与产物，两者是流水线上的两段。

④ **取舍**：想压得更小可以换 terser，但必须先单独安装 `terser`，否则构建直接报错，而且压缩更慢。这点体积收益换一个额外依赖和更长的构建时间，只在产物敏感时才值得。

**【机制串联】**

读取 `build.minify` → Vite 选定压缩器 → Rollup 走模块图，按 `rollupOptions.output.manualChunks` 分包 → esbuild 并行做单文件转译与压缩 → 产物落到 `dist`。

**【场景延伸】**

- 如果团队想用 ESBuild 一把梭做生产。答：会得到更粗的 treeshaking 与更弱的 CSS 分割，产物体积上去，而且依赖 Vite 插件链的那部分能力直接用不了。
- 如果构建太慢想换引擎。答：先量瓶颈在插件链的 `transform` 还是 Rollup 本身，多数项目的慢在插件，不在 Rollup。

**【追问】**

- 为什么 Vite 插件能直接复用 Rollup 插件？答：Vite 插件接口是 Rollup 接口的超集，通用钩子 `resolveId`、`load`、`transform` 的语义完全一致。
- `manualChunks` 配在哪一层？答：`build.rollupOptions.output.manualChunks`，它透传给 Rollup，不属于 Vite 自己的配置命名空间。

**【易错】** 说「生产完全不用 esbuild」，漏掉默认压缩和 TS 转译，这一句就会被追着问到底。

### 题目三：依赖预构建到底在解决什么

**【标准答案】**

> 预构建解决三件硬事：裸模块名解析、CommonJS 转 ESM、深层依赖合并成单请求，速度只是结果不是目的。

① **格式转换**：大量 npm 包仍是 CommonJS，浏览器不认识 `require` 与 `module.exports`，必须先转成 ESM 才能被 `<script type="module">` 加载。

② **请求数收敛**：一个 `lodash-es` 含几百个内部模块，逐个请求就是几百次往返。预构建把它们合成单个文件，几百次请求变成一次。

③ **裸标识符改写**：浏览器不认 `import React from 'react'`，只认相对路径和绝对 URL。Vite 把它重写成 `/node_modules/.vite/deps/react.js`，这一步的落点就是预构建产物。

④ **缓存边界**：失效依据是 `dependencies`、lockfile、`vite.config.js` 相关配置三者任一变化。通过本地 link 引入的包感知不到变更，必须显式 `optimizeDeps.exclude` 或删掉 `node_modules/.vite`。

**【机制串联】**

首次启动扫 `node_modules` → esbuild 把 CJS 合并转成 ESM 单文件 → 写入 `node_modules/.vite/deps` → 浏览器请求裸模块名时被改写到该文件 → 依赖或配置变化才触发重建。

**【场景延伸】**

- 如果某个包是运行时才 import 的，预构建没抓到。答：写进 `optimizeDeps.include`，静态分析看不出动态拼接的路径，只能显式声明。
- 如果本地 link 的包改了不生效。答：先 `exclude` 掉它，再确认 `.vite` 目录的修改时间，别只重启 server 就当解决。

**【追问】**

- 产物为什么放在 `node_modules` 下？答：与依赖同生命周期，装依赖时本来就该重建，删掉这个目录就等于回到干净状态。
- 预构建会不会把业务源码也打包？答：不会，只处理 `node_modules`，源码永远走按需的单文件转换。

**【易错】** 只答「预构建是为了快」，漏掉 CJS 转 ESM 与裸模块名重写这两条硬需求，而这才是 bundleless 能成立的前提。

### 题目四：同一个插件在 dev 和 build 下行为不一致，怎么排查

**【标准答案】**

> 先判钩子属于单态还是双态，再用 `configResolved` 打印 `config.command` 确认当前命令，最后用 `vite build && vite preview` 复现。

① **单态钩子**：`configureServer` 只在 dev 触发，用于挂中间件；`generateBundle` 只在 build 触发，因为 dev 没有 bundle 概念；`transformIndexHtml` 与 `resolveId`、`load`、`transform` 两态都走。

② **定位手段**：在 `configResolved` 里读 `config.command`，serve 还是 build 一眼可见。先确认你观察的是哪一态，避免把 dev 的表现当成 build 的结论。

③ **复现方式**：固定用 `vite build && vite preview` 复现生产问题。两态模块图不一致时，动态 import 的路径拼接、`require` 的运行时判定最容易分叉。

④ **取舍**：`generateBundle` 能拿到完整 bundle 但只有生产有；想在 dev 也统计体积，只能用 `transform` 做近似累加，精度不同。两套逻辑不要共用一份实现，否则统计口径会对不上。

**【机制串联】**

`config` 读用户配置 → `configResolved` 固化 `command` → dev 走 `configureServer` 挂中间件、按请求 `transform` → build 走全量 `transform` 后进 `generateBundle` → 同一插件在两态自然表现不同。

**【场景延伸】**

- 如果插件 dev 正常、build 报错。答：先看它是否依赖 dev 下带 query 的 id，生产态 id 是绝对路径且已被插件链改写过。
- 如果产物统计在 dev 恒为空。答：dev 没有 bundle，`generateBundle` 不触发，这是设计而不是缺陷。

**【追问】**

- `assetsStatePlugin` 为什么选 `generateBundle`？答：它要在构建结束遍历产物统计体积，只有这一态存在完整 bundle 对象。
- `transform` 的 `id` 两态完全一样吗？答：语义一致都是模块标识，但 dev 下可能带 query 串，代码里必须有 `endsWith` 或正则守卫。

**【易错】** 看到 `generateBundle` 不执行就断言插件写错了，其实它在 dev 下本来就不该触发，这是钩子语义问题不是 bug。

## 验证与边界

- 钩子触发时机的结论可以用上面那个 `phaseLogPlugin` 直接验证，分别在 `vite dev` 与 `vite build` 下观察输出，不靠记忆。
- 预构建的缓存目录是 `node_modules/.vite`，删除它会强制重新预构建。怀疑缓存问题时这是最快的排除手段。
- `server.proxy` 只在开发态生效，生产环境需要网关或后端做同样的转发，两者配置不同步是上线后的常见故障。
- 本文的配置示例来自示例项目，`vite.config.js` 的具体选项随大版本变化（如 `build.esbuild` 的字段调整），升级时以官方迁移指南为准。

## 参考文档

**标准 API**

- Vite 配置参考：https://vitejs.dev/config/
- Vite 依赖预构建：https://vitejs.dev/guide/dep-pre-bundling.html
- Vite 插件 API：https://vitejs.dev/guide/api-plugin.html
- Rollup 插件钩子：https://rollupjs.org/plugin-development/

**第三方库**

- `@vitejs/plugin-react`：https://www.npmjs.com/package/@vitejs/plugin-react
- `esbuild`：https://esbuild.github.io/
- `terser`：https://www.npmjs.com/package/terser

**验证工具链**

- `vite preview`：https://vitejs.dev/guide/cli.html#vite-preview

## 总结

Vite 的核心不是「快」，而是把开发与生产拆成两条独立的流水线，各自用最合适的工具。开发态用 esbuild 换速度，生产态用 Rollup 换产物质量，中间靠统一的插件接口把两者粘起来。

理解这套设计的检验标准很简单：能说清一个插件为什么在 dev 下不触发。答不上来，说明还停留在「用 Vite」而不是「懂 Vite」。
