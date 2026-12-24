# 深入前端: 编译与JS超集-模块化规范演进与Rollup、ESBuild、Rspack选型

> 从 function/namespace/AMD/CommonJS/ESM 的演进讲起，对比 Rollup、ESBuild、Rspack 的原理与适用边界。选型结论落在可核对的机制差异上。

## 纲要

- 问题背景：为什么构建工具这么多，选型要看什么
- 模块化规范演进
  - `function` 与 `namespace`：原始封装
  - `AMD` 与 `CommonJS`：浏览器端与服务端分流
  - `ESM`：语言级标准统一
- 规范对比与构建工具的关系
- Rollup：库打包与 Tree Shaking
- ESBuild：Go 实现的性能路线
- Rspack：Rust 重写的 Webpack 兼容路线
- 选型决策树
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：选型看什么

本节的目标是「掌握 Rollup、ESBuild、Rspack 的原理与使用，理解其构建模式与封包思路」。关键词是原理和封包思路，不是操作命令。

构建工具看似五花八门，差异集中在三个维度：

1. **模块化标准**：工具围绕 ESM 还是 CommonJS 设计，决定了 Tree Shaking 的效果和产物形态。
2. **实现语言**：JS、Go、Rust 实现带来数量级的性能差异。
3. **兼容目标**：是做库打包、应用打包，还是兼容现有 Webpack 生态。

理解这三点，选型就从「哪个火用哪个」变成「按项目约束匹配」。

## 模块化规范演进

从模块化历史讲起，这条线是理解所有构建工具的基础。

### function 与 namespace：原始封装

最先用函数做作用域隔离：

```javascript
function moduleA() {
  const privateVar = 'internal'
  return { publicMethod: () => privateVar }
}
```

后来用对象命名空间组织：

```javascript
var MyApp = {
  util: { /* ... */ },
  core: { /* ... */ },
}
```

问题：全局污染、依赖顺序靠人工维护、无法表达模块间依赖。

### AMD 与 CommonJS：环境分流

- **AMD**（异步模块定义，RequireJS 为代表）：浏览器端，异步加载，适合网络环境。
  ```javascript
  define(['dep'], function(dep) {
    return { doSomething: () => dep.x }
  })
  ```
- **CommonJS**（Node.js 采用）：服务端，同步加载，文件即模块。
  ```javascript
  const dep = require('./dep')
  module.exports = { doSomething() {} }
  ```

两者解决了依赖声明和作用域问题，但标准不统一：浏览器一套、服务端一套，同一份代码难跨环境。

### ESM：语言级统一

ESM（ECMAScript Modules）是语言标准：

```javascript
import dep from './dep.js'
export function doSomething() {}
```

关键特性：

- **静态结构**：`import`/`export` 在编译期就能确定依赖关系，与运行时无关。这是 Tree Shaking 的前提。
- **统一标准**：浏览器和 Node.js 都支持，抹平环境差异。
- **值引用**：`import` 导入的是只读引用，不是值拷贝。

```mermaid
flowchart LR
    A[function/namespace] --> B[AMD 浏览器<br/>CommonJS 服务端]
    B --> C[ESM 语言标准]
    C --> D[Rollup 库打包]
    C --> E[Vite 应用构建]
    C --> F[现代 Node.js]
```

## 规范对比

| 规范 | 加载方式 | 依赖分析时机 | 静态可分析 | 主要环境 |
|---|---|---|---|---|
| `function` | 手动调用 | 无 | 否 | 任意 |
| `namespace` | 全局对象 | 无 | 否 | 浏览器 |
| `AMD` | 异步 | 运行时 | 否 | 浏览器 |
| `CommonJS` | 同步 | 运行时 | 弱 | Node.js |
| `ESM` | 静态声明 | 编译期 | 强 | 浏览器+Node |

**静态可分析**是分水岭。ESM 的依赖关系不依赖运行时执行就能确定，构建工具据此做 Tree Shaking、作用域提升、循环依赖检测。CommonJS 的 `require` 可以出现在任意表达式里，静态分析受限，Tree Shaking 效果差。

这解释了为什么现代构建工具都以 ESM 为一等公民：不是跟风，是静态分析能力带来优化空间。

## Rollup：库打包与 Tree Shaking

演示项目用 `rollup.config.js` 配合 `@rollup/plugin-node-resolve`、`@rollup/plugin-commonjs`：

```javascript
import resolve from '@rollup/plugin-node-resolve'
import commonjs from '@rollup/plugin-commonjs'

export default {
  input: 'src/index.js',
  output: {
    file: 'dist/bundle.js',
    format: 'esm',
  },
  plugins: [resolve(), commonjs()],
}
```

Rollup 的定位：

- **ESM 原生**：围绕 ESM 设计，Tree Shaking 效果最好，产物干净。
- **库打包首选**：输出扁平、无运行时开销的代码，适合发布 npm 库。Vite 的构建期也用 Rollup。
- **插件补齐**：`@rollup/plugin-node-resolve` 解析 node_modules 依赖，`@rollup/plugin-commonjs` 把 CommonJS 转成 ESM。

Tree Shaking 的机制：从入口出发做静态分析，标记被使用的导出，移除未引用的代码。前提是模块边界静态可分析，这正是 ESM 的优势。

## ESBuild：Go 实现的性能路线

核心命令：

```bash
esbuild app.js --bundle --minify --sourcemap \
  --target=chrome97,firefox113,safari11,edge18
```

ESBuild 的特点：

- **Go 编写，编译成原生二进制**，并行处理，在转译环节通常有数倍差距，具体倍数随项目与机器而异。
- **内置常用能力**：打包、压缩、sourcemap、目标浏览器语法降级，一个命令搞定。
- **`--target` 按浏览器版本降级**，精确控制输出语法。

ESBuild 的边界：插件生态不如 Webpack/Rollup 丰富，适合作为性能敏感的构建环节或 Vite 的依赖预构建工具，而非全功能的复杂应用构建方案。

顺带对比：SWC（Speedy Web Compiler）是 Rust 实现的另一条高性能编译路线，常作为 Babel 的替代；它和 esbuild 是并列的两个工具，不是 esbuild 的插件。

## Rspack：Rust 重写的兼容路线

再看 Rspack 基于 Rust 的高性能特性，并对比它与 Webpack 的差异。

Rspack 的定位是「Webpack 兼容 + Rust 性能」：

- **配置兼容 Webpack**：大量 Webpack 配置和 loader/plugin 可直接迁移，降低迁移成本。
- **Rust 实现**：并行编译，构建速度显著优于 Webpack。
- **适用场景**：已有大型 Webpack 项目想提速，又不想重写配置。

与 ESBuild 的区别：ESBuild 追求小而快，能力集有限；Rspack 追求兼容 Webpack 生态的同时提速，能力集更全。

## 选型决策树

```mermaid
flowchart TD
    A[构建需求] --> B{发布 npm 库?}
    B -->|是| C[Rollup<br/>Tree Shaking 干净]
    B -->|否| D{大型 Webpack 项目提速?}
    D -->|是| E[Rspack<br/>配置兼容]
    D -->|否| F{追求开发启动速度?}
    F -->|是| G[Vite<br/>开发期 esbuild + 构建期 Rollup]
    F -->|否| H{极致构建性能?}
    H -->|是| I[ESBuild<br/>Go 原生]
    H -->|否| J[Webpack<br/>生态最全]
```

核心判断：没有最好的工具，只有匹配项目约束的选择。库看产物质量，老项目看迁移成本，新项目看开发体验，性能敏感看实现语言。

## API 速览（API Overview）

### `rollup.config.js` 的 `input` / `output`

- **所属库**：`rollup`
- **说明**：入口与输出配置

```javascript
export default {
  input: 'src/index.js',
  output: { file: 'dist/bundle.js', format: 'esm' },
}
```

### `@rollup/plugin-node-resolve`

- **所属库**：`@rollup/plugin-node-resolve`
- **说明**：解析 node_modules 中的模块

```javascript
import resolve from '@rollup/plugin-node-resolve'
plugins: [resolve()]
```

### `@rollup/plugin-commonjs`

- **所属库**：`@rollup/plugin-commonjs`
- **说明**：把 CommonJS 模块转成 ESM

```javascript
import commonjs from '@rollup/plugin-commonjs'
plugins: [commonjs()]
```

### `esbuild --target`

- **所属库**：`esbuild`
- **说明**：按浏览器版本降级输出语法

```bash
esbuild app.js --bundle --target=chrome97,firefox113
```

## Demo 简单示例

提供一个最小 Rollup 库打包示例，演示 Tree Shaking 效果。

### 运行说明

新建目录，`npm init -y && npm i -D rollup @rollup/plugin-node-resolve @rollup/plugin-commonjs`，建文件后运行 `npx rollup -c`。

### 完整代码

```javascript
// src/math.js
export function add(a, b) {
  return a + b
}

export function unusedFunction() {
  return '这段代码会被 Tree Shaking 移除'
}
```

```javascript
// src/index.js
import { add } from './math.js'
console.log(add(1, 2))
```

```javascript
// rollup.config.js
import resolve from '@rollup/plugin-node-resolve'
import commonjs from '@rollup/plugin-commonjs'

export default {
  input: 'src/index.js',
  output: { file: 'dist/bundle.js', format: 'esm' },
  plugins: [resolve(), commonjs()],
}
```

### 代码说明

- `index.js` 只 import 了 `add`，未使用的 `unusedFunction` 不会出现在产物里。
- Tree Shaking 生效的前提是 ESM 静态导入导出，换成 CommonJS 的 `require` 就做不到。

### 技术点总结

- ESM 静态结构支持 Tree Shaking
- Rollup 库打包配置与插件补齐
- 构建产物可验证优化效果

## 项目难点与解决方案

### 核心难点

多种构建工具能力重叠，如何按项目实际约束做选型，而不是凭流行度？

### 解决方案

- **按目标分类**：库打包看产物质量选 Rollup；老项目提速看迁移成本选 Rspack；新项目开发体验选 Vite；极致性能选 ESBuild。
- **理解规范基础**：ESM 的静态可分析性是 Tree Shaking 的根基，选型时优先看工具对 ESM 的原生支持。
- **组合使用**：Vite 开发期用 esbuild 预构建、构建期用 Rollup，说明工具可以组合而非互斥。

### 广度

覆盖模块化规范演进、Rollup/ESBuild/Rspack/Vite 四工具的定位、Tree Shaking 机制、插件补齐 CommonJS。

### 深度

深入到 ESM 静态分析与 CommonJS 动态加载的本质差异、Tree Shaking 的标记原理、各工具实现语言带来的性能差异。

### 复杂度

- **时间复杂度**：Tree Shaking 是 O(模块图规模)，Go/Rust 实现的并行化进一步降低常数因子。
- **工程复杂度**：多工具组合时的配置一致性、CommonJS 依赖兼容是主要坑位。

## 面试考点精讲

### 题目一：ESM 和 CommonJS 的核心区别是什么？为什么 Tree Shaking 依赖 ESM

**【标准答案】**

> ESM 是静态声明、编译期就能建出依赖图；CommonJS 的 `require` 是运行时调用，可以出现在任意表达式里。

① **语法位置固定**：`import` 与 `export` 只能在模块顶层，形态固定。构建工具不执行代码就能读出依赖关系，这是静态可分析的定义。

② **依赖在运行时才确定**：`require` 可以写在 `if` 分支里、可以用字符串拼接路径，只有真正执行到那一行才知道依赖谁。静态分析到这里就断了。

③ **值语义不同**：ESM 导入的是只读引用，被导入模块内部改了值，导入方读到新值；CommonJS 拿到的是 `module.exports` 当时的引用快照，给导出对象的属性赋值，导入方看得到，但模块整体重新赋值 `module.exports`、或导出的是原始值时，导入方仍握着旧引用，不再同步。

④ **取舍**：静态性有代价，`import` 必须在顶层、路径必须是静态字符串，动态加载只能退到 `import()`。换回来的是 Tree Shaking、作用域提升、循环依赖检测这几项优化，它们全都建立在编译期依赖图上，不能既要完全动态又要完全可分析。

**【机制串联】**

解析阶段读顶层 `import` 与 `export` → 建出模块图 → 标记被引用的导出 → 打包时移除未被引用的导出 → 产物里只剩真正用到的代码。

**【场景延伸】**

- 如果依赖是 CommonJS 包。答：先转成 ESM 再分析，转换不完美的部分静态结构已经丢了，Tree Shaking 效果会打折。
- 如果代码里用了 `import()` 动态导入。答：仍能做代码分割，但那一块要到运行时才确定，分析粒度比静态导入粗。

**【追问】**

- 什么叫只读引用？答：导入方拿到的是活的绑定，不是快照，模块内改值导入方立刻可见，但不能在导入方重新赋值；CommonJS 则拿到 `module.exports` 当时的引用，属性改动可见，整体重新赋值才不再同步，两者要分开说。
- 为什么 ESM 更容易发现循环依赖？答：建图阶段就能标出环，CommonJS 要等 `require` 执行到那一步才暴露。

**【易错】** 把 Tree Shaking 当成打包工具的一个高级配置。它是 ESM 静态结构的自然结果，换成 CommonJS 配置写得再对也做不到同等效果。

### 题目二：Rollup、ESBuild、Rspack 分别适合什么场景？为什么 Vite 构建期选 Rollup 而不是 ESBuild

**【标准答案】**

> 库看产物质量选 Rollup，性能敏感看实现语言选 ESBuild，存量 Webpack 项目看迁移成本选 Rspack。

① **Rollup**：围绕 ESM 设计，Tree Shaking 效果最好，产物扁平且无运行时开销，适合发布 npm 库。Vite 构建期也用它，理由是同一个。

② **ESBuild**：Go 编写并编译成原生二进制，并行处理，一条命令就完成打包、压缩、sourcemap 与按 `--target` 的语法降级。短板是插件生态薄，产物控制不如 Rollup 细。

③ **Rspack**：Rust 重写编译核心，配置与 loader、plugin 接口对齐 Webpack，速度上来但心智模型不变，适合大型存量项目。

④ **取舍**：Vite 构建期不选 ESBuild，不是嫌它慢，而是产物控制与插件能力不够。Vite 的解法是分工，开发期用 esbuild 预构建求速度，构建期用 Rollup 求产物质量，把两个目标拆给两个工具。

**【机制串联】**

需求先分类，是库、是应用、还是存量项目 → 对上实现语言与兼容目标 → 选出主工具 → 必要时组合使用，dev 与 build 各走一套。

**【场景延伸】**

- 如果让 ESBuild 独立扛生产构建。答：缺精细的 Tree Shaking 与成熟的代码分割，产物里会留下未引用代码，现有 Rollup 插件也接不上。
- 如果是 monorepo，既发库又发应用。答：库走 Rollup 出 ESM，应用走 Vite，两套产物各自最优，不要一套配置通吃。

**【追问】**

- Rspack 迁移最贵的地方在哪？答：小众 loader 与 plugin 的兼容性，要逐个验证替换，配置本身大多能直接复用。
- 为什么说这些工具是组合而非互斥？答：Vite 自己就是 esbuild 加 Rollup 的组合，阶段不同目标不同。

**【易错】** 认为 ESBuild 快就能替代一切。速度和能力集是两回事，全功能应用构建仍要看产物控制。

### 题目三：Rspack 凭什么能给 Webpack 项目提速？迁移成本高在哪

**【标准答案】**

> 提速来自 Rust 重写编译核心与并行处理，成本来自小众 loader 与 plugin 的兼容性，不是配置语法本身。

① **性能来源**：Rust 的并发能力与内存模型适合编译器这类计算密集场景，对比 JS 单线程执行有天然优势，不是靠砍功能换速度。

② **兼容目标**：配置结构、loader 与 plugin 接口对齐 Webpack，迁移的主要动作是换包和少量字段调整。

③ **成本在第一层生态**：小众 loader 与 plugin 未必有等价实现，要逐个验证；产物细节如命名规则、分包默认值也可能与 Webpack 有差异，上线前要对比产物清单。

④ **取舍**：走兼容路线意味着要跟随 Webpack 的语义演进，新特性支持存在滞后。换来的是存量项目不重写配置就能提速，这个交换对大型项目划算，对从零开始的新项目未必值得。

**【机制串联】**

换掉构建依赖 → 复用原有 `webpack.config` → 编译核心换成 Rust 并行执行 → 产出结构相近的产物 → 逐个验证 loader 行为与产物差异。

**【场景延伸】**

- 如果项目重度依赖一个 Webpack 私有插件。答：先做最小复现验证，跑不通就留在 Webpack，别为提速去重写插件。
- 如果是从零开始的新项目。答：不必走兼容路线，直接用 Vite，省掉一层历史包袱。

**【追问】**

- 为什么不说 Rspack 完全兼容？答：兼容是目标不是保证，接口对齐但边界行为仍有差异，尤其冷门配置项。
- 提速会影响产物质量吗？答：产物形态接近，但命名与分包细节可能不同，上线前必须比对。

**【易错】** 两个方向都错：以为它是全新工具要从零学，或者以为它百分百兼容、迁移不需要验证。

### 题目四：依赖预构建和 Tree Shaking 都是「优化」，它们发生的阶段和目标一样吗

**【标准答案】**

> 不一样。预构建是开发期优化，目标是减少请求并把 CJS 转成 ESM；Tree Shaking 是构建期优化，目标是移除死代码。

① **发生时机**：预构建在开发服务器启动时跑一次，产物带缓存复用；Tree Shaking 在构建时随模块图分析执行。

② **解决的目标**：预构建解决浏览器不认 CommonJS 与深层依赖请求爆炸；Tree Shaking 解决产物里带着未被引用的导出。

③ **是否影响产物体积**：预构建不影响最终产物，它只改变开发期的加载方式。说预构建让代码变小是错的，真正减小体积的是 Tree Shaking 与压缩。

④ **边界**：预构建把依赖合成 ESM 单文件，理论上让静态结构更规整，但 Tree Shaking 仍受副作用标记与导出形态约束，不能因为预构建过就默认能摇干净。

**【机制串联】**

开发启动 → esbuild 把依赖合并转成 ESM 缓存起来 → 浏览器少发请求 → 构建时 Rollup 从入口建图 → 标记未引用导出并移除 → 产物变小。

**【场景延伸】**

- 如果预构建做完了产物还是很大。答：那是 Tree Shaking 与副作用配置的问题，跟预构建无关，别在预构建上找原因。
- 如果项目只跑开发从不构建。答：预构建一直生效但产物优化从未发生，体积问题要到构建期才暴露。

**【追问】**

- 预构建之后第三方库为什么还能被摇掉？答：预构建产出仍是 ESM，导出关系被保留，静态分析照做不误。
- 两者能互相替代吗？答：不能，一个作用在开发期加载路径上，一个作用在生产产物上，作用域不重叠。

**【易错】** 把两者都笼统说成「让代码变小」。预构建根本不减小产物，这句话一出就被追着问到底。

## 验证与边界

- 文中命令与配置基于演示项目还原，与 Rollup 4、ESBuild、Rspack 官方文档一致。
- 性能对比为定性结论，具体倍数依项目规模与机器而异，不引用未经核对的数字。
- Dart 的 `dart compile` 仅作扩展了解，非前端主流构建路线，不展开为选型结论。

## 参考文档

| 技术点 | 说明 | 链接 |
|---|---|---|
| `Rollup` | 官方配置指南 | [Rollup 官方文档](https://rollupjs.org/) |
| `ESBuild` | 命令与插件 | [esbuild 官方文档](https://esbuild.github.io/) |
| `Rspack` | Webpack 兼容方案 | [Rspack 官方文档](https://www.rspack.dev/) |
| `@rollup/plugins` | Rollup 官方插件集 | [插件仓库](https://github.com/rollup/plugins) |
| `ESM` | MDN 模块系统 | [MDN ESM](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Guide/Modules) |
| `SWC` | 高性能编译器 | [SWC 官方文档](https://swc.rs/) |

## 总结

构建工具选型建立在模块化规范演进之上：function/namespace 靠人工维护依赖，AMD/CommonJS 按环境分流，ESM 用静态声明统一标准并让 Tree Shaking 成为可能。Rollup 以 ESM 原生和干净产物适合库打包，ESBuild 用 Go 实现追求极致性能，Rspack 用 Rust 兼容 Webpack 生态实现提速。选型按项目约束匹配：库看产物、老项目看迁移、新项目看体验、性能敏感看实现语言。Vite 组合 esbuild 预构建与 Rollup 构建，说明工具可协同而非互斥。核心结论是：静态可分析性是理解现代构建优化的钥匙。
