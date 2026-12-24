# 深入前端: 编译与JS超集-Vite插件钩子与配置解析的实现

> 从一个最小 Vite 项目出发：从 `vite.config.js` 基础配置到自定义 `assetsStatePlugin`，讲清 Vite 的插件钩子、产物处理与常用配置项。结论可用 Vite 官方文档核对。

## 纲要

- 问题背景：Vite 为什么快，插件体系扮演什么角色
- 核心概念：开发期与构建期的双阶段插件模型
- 配置文件解析：`defineConfig`、`server`、`resolve`、`css`、`define`
- 自定义插件：`assetsStatePlugin` 与 `generateBundle` 钩子
- 构建产物分析：为什么开发期不打包、构建期才打包
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：Vite 的两阶段模型

示例项目从创建 Vite 项目开始，展示 `vite.config.js` 里的 `server.port`、`build.outDir`，再深入自定义插件 `assetsStatePlugin`，用 `generateBundle` 处理构建产物并写出一份构建统计文件。

理解 Vite 的关键是它有两套截然不同的工作阶段：

- **开发期**：不打包，浏览器原生加载 ESM 模块，Vite 做按需转换和依赖预构建。启动快、热更新快。
- **构建期**：用 Rollup 打包，产出优化后的静态资源。此时才走完整的插件打包钩子。

插件因此也有两类钩子：开发期钩子（如 `configureServer`、`transform`）和构建期钩子（如 `generateBundle`、`renderChunk`）。示例项目里的 `assetsStatePlugin` 用 `generateBundle`，是构建期钩子。

## 插件钩子模型

Vite 插件是一个对象，核心字段是 `name` 和各种钩子函数：

```javascript
export default function testPlugin() {
  return {
    name: 'test-plugin',
    transform(code, id) {
      // 开发期和构建期都会调用，转换单个模块
      return code
    },
    generateBundle(options, bundle) {
      // 仅构建期，处理最终产物
    },
  }
}
```

常用钩子的职责：

| 钩子 | 阶段 | 用途 |
|---|---|---|
| `options` | 构建启动 | 修改 Rollup 输入选项 |
| `transform` | 开发+构建 | 转换单个模块源码 |
| `configureServer` | 开发期 | 注入开发服务器中间件 |
| `generateBundle` | 构建期 | 读写最终产物集合 |
| `closeBundle` | 构建期 | 构建结束后的清理 |

```mermaid
flowchart TD
    A[Vite 启动] --> B{运行模式}
    B -->|dev 开发期| C[依赖预构建 esbuild]
    C --> D[按需 transform 模块]
    D --> E[configureServer 注入中间件]
    B -->|build 构建期| F[Rollup 打包]
    F --> G[transform 每模块]
    G --> H[generateBundle 处理产物]
    H --> I[输出 dist]
```

## 配置文件解析

下面这份 `vite.config.js` 展示了完整配置项：

```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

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
        target: 'http://localhost:8080',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/api/, ''),
      },
    },
  },
  css: {
    preprocessorOptions: {
      less: { additionalData: '@import "@/styles/vars.less";' },
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify('1.0.0'),
  },
  build: {
    outDir: 'dist',
  },
})
```

逐项说明：

- **`defineConfig`**：带类型提示的配置包装函数，本质是原样返回配置对象。
- **`resolve.alias`**：路径别名，`@` 指向 `/src`，避免深层相对路径。
- **`server.proxy`**：开发期代理，把 `/api` 请求转发到后端，`changeOrigin` 改请求头 origin，`rewrite` 去掉前缀。
- **`css.preprocessorOptions`**：给 Less 注入全局变量文件，每个 Less 文件自动带上变量定义。
- **`define`**：编译期常量替换，`__APP_VERSION__` 在构建时被替换成字面量。
- **`build.outDir`**：构建输出目录。

## 自定义插件：assetsStatePlugin

示例项目里的 `assetsStatePlugin` 在 `generateBundle` 里处理产物，用 `fs.writeFile` 生成构建统计文件记录构建信息：

```javascript
import fs from 'node:fs'
import path from 'node:path'

export default function assetsStatePlugin() {
  return {
    name: 'assets-state-plugin',
    generateBundle(options, bundle) {
      const bytes = value => typeof value === 'string'
        ? Buffer.byteLength(value, 'utf8')
        : Buffer.byteLength(value)
      const rows = Object.keys(bundle).map(fileName => {
        const asset = bundle[fileName]
        const size = bytes(asset.type === 'chunk' ? asset.code : asset.source)
        return `| ${fileName} | ${asset.type} | ${size} |`
      })
      const md = ['| 文件 | 类型 | 字节 |', '|---|---|---|', ...rows].join('\n')
      fs.writeFileSync(path.resolve('build-stats.md'), md)
    },
  }
}
```

三个要点：

1. **`generateBundle(options, bundle)` 的 `bundle` 是产物字典**，键是文件名，值分 `chunk`（JS 代码块，有 `code` 字段）和 `asset`（其他资源，有 `source` 字段）。
2. **区分 chunk 和 asset 取字节数**。JS 代码取 `code`，图片等资源取 `source`，再用 `Buffer.byteLength` 按 UTF-8 计算字节；`string.length` 数的是 UTF-16 code unit，中文产物会低估，用它标「字节」并不准确。
3. **在钩子里写文件是副作用操作**。构建期允许这样做，开发期要避免，因为开发服务器长驻。

构建时可能遇到 `Expected "from" but found "import"`：这是 esbuild/Rollup 解析 JavaScript 源码时的语法错误，典型来源是插件 `transform` 返回了非法代码，或源码本身的 import 语法写错。先看报错处的源码与 `transform` 返回值是不是合法 ESM；插件对象或钩子签名错误通常表现为 `name` 缺失、钩子非函数或配置校验错误。

## 构建产物分析

在浏览器 Network 面板看构建后的资源（如 `react.development.js`、`index.js`）的大小和加载时间，背后是 Vite 的核心设计：

- **开发期不打包**：浏览器按 ESM 规范逐个请求模块，Vite 只在请求到达时转换单个文件。好处是启动时间与项目规模无关，改动只影响当前模块。
- **依赖预构建**：node_modules 里的依赖（如 React）先用 esbuild 预打包成 ESM，减少请求数量，避免 CJS 依赖在浏览器里无法直接加载。
- **构建期才打包**：上线前用 Rollup 做死代码消除、代码分割、压缩，产出优化后的静态文件。

这也是为什么 Vite 比 Webpack 开发启动快：Webpack 开发期也要先构建整个依赖图，Vite 把这一步推迟到构建期。

## API 速览（API Overview）

### `defineConfig`

- **所属库**：`vite`
- **签名**：`defineConfig(config: UserConfig): UserConfig`
- **说明**：提供类型推导的配置包装函数

```javascript
export default defineConfig({ server: { port: 3000 } })
```

### `generateBundle` 钩子

- **所属库**：`vite` / `rollup` 插件契约
- **签名**：`generateBundle(options, bundle): void`
- **时机**：构建期，产物生成后、写入磁盘前

```javascript
generateBundle(options, bundle) {
  Object.keys(bundle).forEach(name => console.log(name, bundle[name].type))
}
```

### `server.proxy`

- **所属库**：`vite`
- **说明**：开发服务器代理配置，基于 http-proxy

```javascript
proxy: {
  '/api': { target: 'http://localhost:8080', changeOrigin: true }
}
```

### `css.preprocessorOptions`

- **所属库**：`vite`
- **说明**：预处理器选项，可注入全局变量

```javascript
preprocessorOptions: {
  less: { additionalData: '@import "@/vars.less";' }
}
```

## Demo 简单示例

提供一个完整可运行的 Vite 插件：构建时生成产物清单文件。

### 运行说明

`npm create vite@latest` 建 React 项目，安装依赖后把下面插件放进 `plugins/` 并在配置里引入，运行 `npm run build`。

### 完整代码

```javascript
// vite.config.js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import assetsStatePlugin from './plugins/assets-state-plugin'

export default defineConfig({
  plugins: [react(), assetsStatePlugin()],
  resolve: { alias: { '@': '/src' } },
  server: {
    port: 3000,
    proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true } },
  },
  define: { __APP_VERSION__: JSON.stringify('1.0.0') },
})
```

```javascript
// plugins/assets-state-plugin.js
import fs from 'node:fs'

export default function assetsStatePlugin() {
  return {
    name: 'assets-state-plugin',
    generateBundle(_options, bundle) {
      const bytes = value => typeof value === 'string'
        ? Buffer.byteLength(value, 'utf8')
        : Buffer.byteLength(value)
      const lines = Object.entries(bundle).map(([name, item]) => {
        const size = bytes(item.type === 'chunk' ? item.code : item.source)
        return `- ${name} (${item.type}, ${size} bytes)`
      })
      fs.writeFileSync('build-stats.md', ['# 构建产物', '', ...lines].join('\n'))
    },
  }
}
```

### 代码说明

- 插件对象用 `name` 标识，`generateBundle` 在构建期触发。
- `bundle` 里区分 `chunk` 与 `asset`，分别取 `code` 和 `source` 后用 `Buffer.byteLength` 计算字节数。
- 构建结束后根目录生成构建统计文件，列出 `generateBundle` 收到的 bundle 产物；`index.html` 等由 Vite 单独处理的资源不在其中，需要另行统计或调整钩子顺序。

### 技术点总结

- Vite 插件对象结构与 `generateBundle` 钩子
- 开发期与构建期钩子的分工
- `defineConfig` 常用配置项（alias、proxy、define、preprocessorOptions）

## 项目难点与解决方案

### 核心难点

同一个插件对象的钩子在开发期和构建期都可能被调用，如何保证钩子只在正确阶段产生副作用？

### 解决方案

- **阶段隔离**：产物处理类逻辑放 `generateBundle` 等构建期钩子，开发期钩子只做内存转换、不写文件。
- **产物类型判断**：`generateBundle` 里先判断 `item.type` 再取大小，避免对 asset 读 `code` 得到 undefined。
- **配置错误排查**：先看报错处的源码与插件 `transform` 返回值是否是合法 ESM；插件对象或钩子签名错误多表现为 `name` 缺失、钩子非函数或配置校验错误，用最小插件复现定位。

### 广度

覆盖 Vite 双阶段模型、Rollup 插件契约、dev server 代理、CSS 预处理器注入、编译期常量替换，延伸到依赖预构建与 esbuild。

### 深度

深入到 `generateBundle` 的 `bundle` 结构、chunk 与 asset 的字段差异、Vite 与 Rollup 插件的兼容关系。

### 复杂度

- **时间复杂度**：`transform` 是 O(模块数 × 单模块长度)，`generateBundle` 是 O(产物数)。
- **工程复杂度**：开发期与构建期行为不一致、插件钩子时序、代理配置是主要坑位。

## 面试考点精讲

### 题目一：Vite 为什么比 Webpack 开发启动快？代价是什么

**【标准答案】**

> 快在把「先建完整依赖图」推迟到请求到来时；代价是首屏请求数上升，插件能力受 Rollup 契约约束。

① **时机差异**：Webpack 开发期也要从 entry 出发走完整依赖图，对每个模块跑 loader、生成 chunk 才对外服务；Vite 的 dev server 启动时只做依赖预构建，业务源码等请求到达才转换。

② **机制**：浏览器原生 ESM 承担模块解析，Vite 对每个到达的请求做单文件 `transform` 并重写 import 路径，`node_modules` 里的依赖先用 esbuild 预构建合并，避免逐个模块请求。

③ **代价之一是请求数**：一个模块一个请求，深层依赖形成瀑布式加载，HTTP/1.1 下体感明显更差。这条代价正是生产环境必须回到 Rollup 打包的直接原因。

④ **代价之二是插件生态**：Vite 插件接口基于 Rollup 契约，原来写 Webpack 插件的能力不能直接迁，必须按 `resolveId`、`load`、`transform` 这套语义重写。取舍是不迁就旧插件，换一套更薄但更一致的接口。

**【机制串联】**

执行 dev 命令 → 扫 `node_modules` 做预构建并写入 `.vite` → 起 dev server → 浏览器请求 `/src/main.js` → 单个模块 `transform` 后返回并重写 import → 浏览器继续请求下一层，直到首屏就绪。

**【场景延伸】**

- 如果项目依赖一批 Webpack 专属插件。答：先确认 Vite 生态有没有等价物，没有就写自定义插件补，不要指望兼容层能兜住。
- 如果首屏冒出上千个请求。答：这是开发体验问题不是启动问题，靠预构建合并加路由懒加载把首屏模块数压下去。

**【追问】**

- 为什么说启动与项目规模「弱相关」而不是无关？答：预构建要扫 `node_modules`，依赖越多这一步越久，源码规模不影响启动。
- 生产为什么不沿用同一套按需加载？答：请求数与瀑布加载在生产是硬伤，还要 treeshaking 与分包，只有打包能做到。

**【易错】** 把 Vite 当成「配置更少的 Webpack」，忽略开发期是否打包这个根本差异，而这是本题唯一的评分点。

### 题目二：`generateBundle` 和 `transform` 钩子分别什么时候触发？为什么产物统计要写在前者的回调里

**【标准答案】**

> `transform` 两态都按模块调用，`generateBundle` 只在构建期产物生成后调用一次，全局视图只在这里存在。

① **触发粒度**：`transform(code, id)` 是单模块级、可重复执行；`generateBundle(options, bundle)` 是产物级、构建期只跑一次。

② **数据形状**：`bundle` 是产物字典，键是文件名，值分两类，`chunk` 有 `code` 字段，`asset` 有 `source` 字段。统计体积必须先判 `item.type` 再取值。

③ **不能放 `transform` 的原因**：那里只能看到单个模块源码，看不到最终文件名、分包结果与压缩后体积，而且会随模块数重复执行，统计口径根本对不上。

④ **取舍**：放 `generateBundle` 拿到的是最终产物口径，代价是开发期拿不到。若开发期也要看趋势，只能另加一支 `transform` 做近似累加，两套口径必须分开存，混用会自相矛盾。

**【机制串联】**

构建启动 → Rollup 建模块图并逐模块调 `transform` → 生成 chunk 与 asset → 调 `generateBundle` 把完整 `bundle` 交出来 → 遍历写 `build-stats.md` → 产物落 `dist`。

**【场景延伸】**

- 如果要在每个产物头部注入 banner。答：用 `renderChunk` 改单块代码更贴切，`generateBundle` 里改 `code` 也可以，但要同步维护 sourcemap。
- 如果只想在开发期统计模块体积。答：用 `transform` 累加到内存即可，不要在 dev 写文件，dev server 长驻会反复覆写。

**【追问】**

- 对 `asset` 读 `code` 会怎样？答：得到 undefined，随后取 `.length` 直接抛错，所以必须先判类型。
- `closeBundle` 和 `generateBundle` 差在哪？答：后者手上握着 `bundle`，可读可改；前者只用于清理，拿不到产物集合。

**【易错】** 把构建期逻辑写进 `transform`，开发态热更新时副作用反复触发，还把每次模块转换都拖慢。

### 题目三：`server.proxy` 的 `changeOrigin` 和 `rewrite` 分别解决什么问题

**【标准答案】**

> `changeOrigin` 改 Host 头让后端认这个请求，`rewrite` 改路径把本地前缀去掉，两者解决不同层面的事。

① **问题分层**：浏览器把 `/api/users` 发给 dev server，dev server 再转发给 target。这一跳里既有 Host 头要不要改的问题，也有路径要不要截的问题。

② **`changeOrigin` 的作用**：置 `true` 后转发请求的 Host 变成 target 的域名。后端按 Host 做校验、或按域名做多租户路由时，不改就会被拒。

③ **`rewrite` 的作用**：用 `path.replace` 去掉 `/api` 前缀，因为后端真实路径没有这一层。改写函数拿到的是含 query 的完整路径，正则要写 `^/api` 才不会误伤路径中段的同名片段。

④ **边界**：`server.proxy` 只作用于开发服务器，生产环境必须由网关或 Nginx 做同样的转发。两边规则不同步是上线后最常见的 404 来源，代价是必须维护两份配置。

**【机制串联】**

前端请求 `/api/users` → dev server 命中 proxy 规则 → `rewrite` 截掉 `/api` → `changeOrigin` 把 Host 换成 target → 转发到 `localhost:8080/users` → 响应原路返回浏览器。

**【场景延伸】**

- 如果后端接口本身就以 `/api` 开头。答：别配 `rewrite`，只换 target，否则会拼成两层前缀。
- 如果代理要带 cookie 打到另一个域。答：还要处理 cookie 的 domain 与 sameSite，代理只改请求，改不了浏览器对 cookie 的归属判定。

**【追问】**

- 为什么用代理而不用 CORS 解决跨域？答：代理让请求变成同源，不依赖后端放开跨域头，也不触发预检请求。
- 生产怎么与开发对齐？答：把 `rewrite` 的等价规则写进网关的 location 匹配，前缀规则只维护一份文档。

**【易错】** 以为 `server.proxy` 在构建期也生效，实际上它只属于 dev server，生产要靠网关。

### 题目四：为什么 Vite 需要对依赖做「预构建」，直接让浏览器加载 node_modules 不行吗

**【标准答案】**

> 因为浏览器只认 ESM 且解析不了裸模块名，而 `node_modules` 里既有大量 CJS 又有深层子路径，直接用会格式不兼容加请求爆炸。

① **格式不兼容**：CommonJS 的 `require` 与 `module.exports` 浏览器不认识，必须先转成 ESM 才能被 `<script type="module">` 加载。

② **裸模块名无法解析**：`import React from 'react'` 里的 `react` 不是路径，浏览器不知道怎么取。Vite 把它重写成 `/node_modules/.vite/deps/` 下的可访问文件，这一步的产物就是预构建结果。

③ **请求数收敛**：单个包内部常有几百个模块，逐个请求就是几百次往返。预构建合并成单个文件，几百次变一次。

④ **边界**：预构建是开发期优化，缓存落在 `node_modules/.vite`，失效依据是依赖声明、lockfile 与配置变更。生产构建走 Rollup，是两个阶段两套工具，不能混为一谈。

**【机制串联】**

dev 启动扫依赖 → esbuild 把 CJS 转 ESM 并合并成单文件 → 写入 `.vite` 缓存 → 浏览器请求裸模块名时被改写到缓存文件 → 依赖或配置变化才重建。

**【场景延伸】**

- 如果只改了 `define` 也触发重建。答：`define` 的常量替换结果会进预构建产物，属于缓存键的一部分。
- 如果本地 link 的包改代码不生效。答：它不在依赖签名里，必须 `optimizeDeps.exclude` 或删掉 `.vite` 目录。

**【追问】**

- 预构建产物能被生产复用吗？答：不能，生产的分包与 treeshaking 由 Rollup 重做，预构建只保证开发期能加载。
- 为什么预构建用 esbuild 而不是 Rollup？答：这一步只求快，不做复杂优化，esbuild 的多线程合并能在毫秒级完成。

**【易错】** 说「预构建就是生产打包」，把开发期优化与生产构建混成一件事，追问一句产物目录就露馅。

## 验证与边界

- 文中插件与配置代码来自最小复现示例，机制与 Vite 5 官方文档一致，可用 `npm run build` 实跑。
- 钩子名称与 `bundle` 结构以 Vite 5 / Rollup 4 为准，版本差异可能导致字段变化。
- `less` 预处理、`define` 常量、proxy 代理等配置，本文给出通行写法，具体项目按实际需求调整。

## 参考文档

| 技术点 | 说明 | 链接 |
|---|---|---|
| `vite` | 官方配置文档 | [Vite 官方文档](https://cn.vitejs.dev/config/) |
| `Vite 插件 API` | 钩子清单 | [插件 API](https://cn.vitejs.dev/guide/api-plugin.html) |
| `Rollup` | 构建期底层 | [Rollup 官方文档](https://rollupjs.org/) |
| `esbuild` | 依赖预构建工具 | [esbuild 官方文档](https://esbuild.github.io/) |
| `@vitejs/plugin-react` | React 插件 | [插件说明](https://www.npmjs.com/package/@vitejs/plugin-react) |

## 总结

Vite 的核心是开发期与构建期的双阶段模型：开发期不打包、按需转换 ESM、依赖预构建，构建期才用 Rollup 打包。插件钩子因此分两类，`transform` 两阶段都跑，`generateBundle` 只在构建期处理最终产物。自定义插件用 `name` 加钩子函数的对象形式，`generateBundle` 的 `bundle` 区分 chunk 与 asset 分别取 `code` 与 `source`，用 `Buffer.byteLength` 计算字节数。配置层面 `defineConfig` 包装 `resolve.alias`、`server.proxy`、`css.preprocessorOptions`、`define` 等常用项。判断钩子该放哪里的标准是：内存转换放通用钩子，写文件等副作用放构建期钩子。
