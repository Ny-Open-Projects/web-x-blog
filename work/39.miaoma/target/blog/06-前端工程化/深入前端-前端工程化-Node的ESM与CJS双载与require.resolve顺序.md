# 深入前端-前端工程化-Node 的 ESM 与 CJS 双载与 require.resolve 顺序

## 纲要

一个包同时提供两种模块格式，看起来是「兼容所有人」的好事。实际跑起来会撞上四件事：`__dirname` 突然不存在、`require.resolve` 指向了另一个文件、`exports` 把内部文件全封死、同一个包在同一进程里被加载了两份。

本文把这四件事逐条在容器里跑出来，给实测数据和报错原文。

- 先看一个包被 `require` 和 `import` 时，解析路径是怎么分叉的。
- 双格式产物各打一次，看在 ESM 源码下产物大小差三倍的原因。
- 四种取路径的方式（`__dirname`、`import.meta.url`、`require.resolve`、`import.meta.resolve`）在两种宿主下的取值。
- `exports` 的封锁效应：为什么 `require.resolve` 一个包内文件会报 `ERR_PACKAGE_PATH_NOT_EXPORTED`。
- 条件对象的键顺序实验：`default` 放在 `import` 前面会发生什么。
- 双份实例的证明：同一个进程里两个计数器各自计数。
- 回到脚手架场景：为什么这个 CLI 只能产出 CJS。

发布链路里的 `files` 白名单决定「发布什么」、`bin` 脚本决定命令入口指向哪个文件、依赖分组决定安装时拉多少东西，这三件事与本文的双格式解析是两条独立的线，本文不展开，只在需要时引用结论。

## 一、同一个包，两条解析路线

先看一个标准的双格式包声明：

```json
{
  "name": "dual-kit",
  "version": "1.0.0",
  "main": "dist/index.cjs",
  "module": "dist/index.js",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    },
    "./package.json": "./package.json"
  },
  "files": ["dist", "data"]
}
```

三种字段各管一段：`main` 是 CJS 的老入口，`module` 是打包器认的提示字段（Node 不认），`exports` 是 Node 从 12.7 起启用的正式入口表。

看到这里容易以为「两个格式各一份，谁用什么就拿什么」，皆大欢喜。实际解析时，Node 走的是两条完全不同的算法：

```mermaid
flowchart TD
    A[代码里出现 dual-kit] --> B{调用方是 require 还是 import}
    B -->|require| C[按 CJS 解析]
    B -->|import| D[按 ESM 解析]
    C --> E{有 exports 字段}
    D --> E
    E -->|有| F[按条件对象逐个匹配]
    E -->|无| G[回退 main 或默认 index]
    F --> H{键顺序中第一个命中的条件}
    H -->|require 路径命中 require| I[dist/index.cjs]
    H -->|import 路径命中 import| J[dist/index.js]
    H -->|先命中 default| K[default 指向谁就用谁]
    I --> L[模块类型按 cjs 处理]
    J --> M[模块类型按 package.json 的 type 判定]
```

关键在倒数第二个分支：条件对象是**按书写顺序**匹配的，第一个命中的条件决定结果，跟「哪个条件更精确」无关。这一点后面单独一节验证。

## 二、双格式产物怎么生成

源码用 ESM 写一份：

```js
// pkg/src/index.js
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

let count = 0

export function bump() {
    count += 1
    return count
}

export function current() {
    return count
}

export function readConfig() {
    const file = join(__dirname, '../data/config.json')
    return JSON.parse(readFileSync(file, 'utf8'))
}

export function whereAmI() {
    if (typeof __dirname === 'undefined') return 'no __dirname'
    return __dirname
}
```

用两条命令产出两个格式：

```bash
npx esbuild src/index.js --bundle --platform=node --format=cjs --outfile=dist/index.cjs
npx esbuild src/index.js --bundle --platform=node --format=esm --outfile=dist/index.js
```

产物大小：

| 格式 | 字节数 | 原因 |
|---|---|---|
| CJS | 1 605 | 需要 `exports` 包装、`__esModule` 标记、命名导出转属性 |
| ESM | 487 | 直接用 `export` 语句，无需互操作垫片 |

CJS 产物大约是 ESM 的三倍。这不是个例，任何从 ESM 源码编译到 CJS 的产物都会带这层胶水。tsup、esbuild、rollup 的实现细节不同，量级一致。

两个产物里都保留了 `__dirname` 这个自由变量。在 CJS 里它是内置的，在 ESM 里它不存在。这个差异后面会直接炸出来。

## 三、四种取路径的方式，两张取值表

把包打进 tarball，分别安装到一个 CJS 消费者（`type` 未设）和一个 ESM 消费者（`"type": "module"`）。

CJS 宿主的实测：

```
A require.resolve(dual-kit)               = .../node_modules/dual-kit/dist/index.cjs
B require.resolve(dual-kit/package.json)  = .../node_modules/dual-kit/package.json
C require.resolve(dual-kit/data/config.json)
  -> ERR_PACKAGE_PATH_NOT_EXPORTED
D require.resolve.paths(dual-kit) = 从 .../cjs/node_modules 一路上溯到 /node_modules 的目录链
E whereAmI() = .../node_modules/dual-kit/dist
F readConfig() = {"name":"dual-kit","assets":{...}}
G bump x3 = 1 2 3  current = 3
```

ESM 宿主的实测：

```
A import.meta.resolve(dual-kit) = file:///.../node_modules/dual-kit/dist/index.js
B require.resolve(dual-kit) via createRequire = .../node_modules/dual-kit/dist/index.cjs
C typeof __dirname = undefined
D whereAmI() = no __dirname
E readConfig() -> ReferenceError | __dirname is not defined
F bump x3 = 1 2 3  current = 3
```

四条结论。

第一，`require.resolve` 和 `import.meta.resolve` 指向**不同的文件**。前者给 `.cjs`，后者给 `.js`。同一个包，同一个版本，两个路径。

第二，在 ESM 宿主里，用 `createRequire` 拿到的 `require.resolve` 依然返回 CJS 分支。这说明 `createRequire` 不只是「造一个 require 函数」，它创建的是一个 CJS 解析上下文，条件集里带的是 `require` 而不是 `import`。

第三，`__dirname` 在 ESM 里确实不存在。`typeof __dirname` 返回 `'undefined'`，直接用则抛 `ReferenceError`。注意这两种写法的区别：`typeof` 检查是安全的，直接引用会抛错。

第四，`readConfig` 在 CJS 下正常，在 ESM 下抛 `ReferenceError: __dirname is not defined`。这个错误信息很有欺骗性，它不说文件路径有问题，只说变量不存在，排查时容易往依赖方向想。

在 ESM 里要拿到等价物，用 `import.meta.url`：

```js
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const config = join(here, '../data/config.json')
```

三行替代一个变量。这也是为什么 tsup 这类工具在 CJS 输出里会保留 `__dirname`，在 ESM 输出里通常注入一段 shim。

## 四、`exports` 的封锁效应

上面 C 行那个报错值得单独展开：

```
ERR_PACKAGE_PATH_NOT_EXPORTED
Package subpath './data/config.json' is not defined by "exports" in
.../node_modules/dual-kit/package.json
```

`exports` 一旦存在，就成了**允许清单**，不再是「补充说明」。包内任何没被列出的路径，外部都不能通过包名访问。这个包把 `data/config.json` 打进了 tarball（`files` 里有 `data`），但没在 `exports` 里列出它，于是外部拿不到。

`./package.json` 那一行就是为此存在的。不写它，连读 `package.json` 都会失败，而很多工具（比如依赖版本探测、`publint`、`arethetypeswrong`）都要读它。

三种绕过方式，各有代价：

| 方式 | 写法 | 代价 |
|---|---|---|
| 显式导出子路径 | `"./data/config.json": "./data/config.json"` | 导出表变长，每加一个文件就要改一次 |
| 通配导出 | `"./data/*": "./data/*"` | 等于放弃封锁，内部文件全部暴露 |
| 运行时自己算路径 | 用 `import.meta.resolve` 或 `createRequire` 定位包根 | 打包器可能把路径静态化，安装到别处失效 |

第三条在上一节已经演示过：`require.resolve.paths` 返回的是一串 `node_modules` 目录（从当前目录逐级向上直到文件系统根），不是包根。要拿包根得 `require.resolve('dual-kit/package.json')` 再往上退一层，而这一步依赖 `./package.json` 被显式导出。

这里有个反直觉的地方：`exports` 是为「限制」设计的，不是为「方便」设计的。它的默认行为是封闭，任何没写进去的东西都不可访问。从没有 `exports` 的包迁移过来时，`require('pkg/lib/foo')` 这类深路径引用会全部失效，这是升级时最常见的破坏性变更。

## 五、条件顺序决定结果

`exports` 的条件对象是普通对象，Node 按 `Object.keys` 的顺序逐个匹配，第一个命中的条件胜出。写错顺序，结果就错。

做一个对照包，故意把 `default` 放在最前面：

```json
{
  "name": "order-kit",
  "exports": {
    ".": {
      "default": "./index.js",
      "import": "./index.mjs",
      "require": "./index.js"
    }
  }
}
```

`index.js` 是 CJS（`module.exports = { kind: 'cjs' }`），`index.mjs` 是 ESM（`export const kind = 'esm'`）。

再做一个顺序正确的：

```json
{
  "name": "order-kit-fixed",
  "exports": {
    ".": {
      "import": "./index.mjs",
      "require": "./index.js",
      "default": "./index.js"
    }
  }
}
```

两个包在两种宿主下的结果：

| 包 | CJS 宿主 `require` | ESM 宿主 `import` |
|---|---|---|
| `order-kit` | `cjs` | `undefined` |
| `order-kit-fixed` | `cjs` | `esm` |

第一行第二格是问题的核心：ESM 宿主 `import` 一个把 `default` 写在最前面的包，拿到的是 **CJS 文件**，而不是 `.mjs`。原因是 `default` 匹配所有条件，且它在第一位，于是 `import` 条件根本没被看到。

拿到 CJS 文件之后，`import` 依然能成功（Node 支持 import 一个 CJS 模块），但命名导出取决于 `cjs-module-lexer` 能否静态识别。这个包的写法是 `module.exports = { kind: 'cjs' }`，lexer 识别不出具名导出，于是 `import` 得到的模块只有一个 `default`，`kind` 是 `undefined`。

这就是「静默错误」的典型形态：没有报错、没有警告，`kind` 是 `undefined`，而代码里如果写成 `if (mod.kind === 'esm')`，就会走进 else 分支，行为与预期相反。

正确顺序的规则只有一条：**越具体的条件越靠前，`default` 永远放最后**。常见的完整顺序是 `types`、`node`、`import`、`require`、`default`。`types` 必须最前，因为 TypeScript 的解析器也按同样规则匹配。

## 六、双份实例：同一个包被加载两次

`id` 相同的包，在同一个进程里可以存在两份模块实例。验证方式是一个进程里既 `require` 又 `import`：

```js
// hazard.mjs
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

const cjs = require('dual-kit')
cjs.bump()
cjs.bump()

const esm = await import('dual-kit')
esm.bump()

console.log('cjs.current =', cjs.current())
console.log('esm.current =', esm.current())
console.log('cjs === esm ?', cjs === esm)
```

输出：

```
cjs.current = 2
esm.current = 1
cjs === esm ? false
```

代码只打印这三行。如果在同一个进程里再把 `require.resolve('dual-kit')` 与 `import.meta.resolve('dual-kit')` 的结果也打出来，会看到 `.../dist/index.cjs` 与 `file:///.../dist/index.js` 两个不同的目标——两份实例的物理来源就在这里。

两个计数器各自计数，说明内存里有两份模块作用域，两份 `let count = 0`。

这件事的后果分三种程度。

第一种，状态不同步。配置缓存、连接池、事件总线这类单例，在两个实例之间不共享。A 侧改了配置，B 侧读到的还是旧值。React 的 Context 读不到，本质也是这个：两份 React 实例，`createContext` 创建了两个不同的对象。

第二种，`instanceof` 失效。`a instanceof B` 在跨实例时返回 false，因为两个 `B` 是不同的构造函数对象。错误处理里 `err instanceof MyError` 因此漏判。

第三种，内存与体积翻倍。两份代码、两份闭包、两份模块图。

这个现象在 Node 文档里有个专有名词，叫 dual package hazard。官方的推荐是「优先只提供一种格式」，其次才是「双格式 + 状态隔离」。

对本文讨论的这个脚手架 CLI 来说，这个问题不存在，因为它只产出 CJS（`format: ['cjs']`），`bin` 脚本用 `require('../dist/index')`。一个格式，一份实例，`__dirname` 照常可用。这不是保守，这是权衡后的正确选择，后面一节展开。

## 七、`require.resolve` 的查找顺序

`require.resolve` 不是「找一个文件」，它跑的是完整的 CJS 解析算法。顺序大致是：

| 步骤 | 规则 | 例子 |
|---|---|---|
| 1 | 若为内置模块，直接返回 | `require.resolve('node:fs')` 得 `'node:fs'` |
| 2 | 若以 `./`、`../`、`/` 开头，按相对或绝对路径找 | `require.resolve('./x')` |
| 3 | 若是包名，从当前目录逐级向上找 `node_modules` | 见下一行 |
| 4 | 找到包目录后，先看 `exports` | 有则按条件匹配，命中即返回 |
| 5 | 无 `exports` 时看 `main` | 回退到 `index.js` |
| 6 | 都不行则抛 `MODULE_NOT_FOUND` | 报错里带 require stack |

第 4 步优先于第 5 步，这条规则解释了一个常见困惑：包改了 `exports` 之后，`require.resolve` 的结果变了，即使 `main` 没动。因为 `exports` 存在时 `main` 被完全忽略。

第 3 步的逐级向上，就是 `require.resolve.paths` 返回的那个数组：

```
[ '/tmp/app/consume/cjs/node_modules',
  '/tmp/app/consume/node_modules',
  '/tmp/app/node_modules',
  '/tmp/node_modules',
  '/node_modules',
  … ]
```

上面只截了前 5 条，实际输出会一直列到 `/node_modules` 为止，之后还追加 `$HOME/.node_modules`、`$HOME/.node_libraries` 与 Node 自带的 lib 目录。它只往上走到文件系统根，不往下走。所以包里嵌套的 `node_modules` 只有在「解析起点在那个包里」时才会被看到。这一点在诊断「为什么装了两个版本」时很有用：从不同目录调 `require.resolve`，可能得到不同结果。

还有一个容易混的点：`require.resolve` 返回的是**文件路径**，而 `import.meta.resolve` 返回的是 **URL**（`file://` 开头）。两者不能直接比较字符串，要统一格式才能判断是否指向同一个文件。这也是双格式排查时最烦的一步。

## 八、回到 CLI：为什么只能选一个格式

脚手架的 `bin` 脚本是这样的：

```js
#!/usr/bin/env node

const runCLI = require('../dist/index').runCLI
runCLI()
```

三行，纯 CJS。它依赖两件事：`require` 可用，`../dist/index` 能解析到产物。

如果产物改成 ESM，这两件事同时断：

第一，`bin` 脚本本身没有 `.mjs` 后缀，也没有 `type: module` 的上下文，Node 按 CJS 解析它，里面的 `require` 没问题，但 `require` 一个 ESM 文件会抛 `ERR_REQUIRE_ESM`（从 Node 22.12 / 20.19 起 `require(esm)` 默认可用，22.0–22.11 需加 `--experimental-require-module`；限制是不能有顶层 await）。

第二，产物里的 `__dirname` 会失效。模板路径是这样算的：

```ts
const templatePath = join(__dirname, `../templates/template-${template}`)
```

CJS 下 `__dirname` 是 `dist`，拼出 `包根/templates/...`，正确。ESM 下这个变量不存在，`create` 命令直接抛 `ReferenceError`。

所以「CLI 只产出 CJS」不是技术落后，是三条约束的交集：

| 约束 | 要求 | 后果 |
|---|---|---|
| `bin` 脚本用 `require` | 产物必须是 CJS 或可被 require | 选 CJS 最省事 |
| 模板路径依赖 `__dirname` | 运行时要能拿到当前目录 | CJS 直接可用 |
| 只发一个包 | 避免双份实例 | 单格式 |

三条都指向 CJS。代价是放弃 ESM 的静态分析优势与顶层 await，对一个脚手架来说完全可接受。

如果将来要上 ESM，需要同时改三处：`bin` 脚本改成 `import()` 动态加载、产物换成 `.mjs` 后缀或加 `type: module`、模板路径改用 `fileURLToPath(import.meta.url)`。三处缺一处就会在运行时炸，而且炸的位置各不相同。

## 九、避坑清单

把上面的结论压缩成五条可执行的规则。

第一条，`exports` 的条件顺序固定为 `types`、`node`、`import`、`require`、`default`。`default` 永远最后，`types` 永远最前。

第二条，`exports` 里显式列出 `./package.json`。不列，工具链读不到包元信息。

第三条，内部文件要么显式导出，要么不被外部引用。不要指望 `exports` 存在时还能深路径 require。

第四条，`__dirname` 只出现在确定是 CJS 的代码里。ESM 里用 `fileURLToPath(import.meta.url)`，两套代码不要混。

第五条，双格式只在「必须同时被 CJS 与 ESM 消费」时才做。做了就要接受双份实例，并把状态隔离（不要用模块级变量存跨调用状态）。

第 1 条的顺序问题可以用工具自动检查。`publint` 会报 `default` 条件位置错误，`arethetypeswrong` 会报类型解析在 `node16` 模式下失败。这两个工具应该挂到发布前的检查里，比人肉看 `package.json` 可靠。

## API 速览

| 名称 | 作用 | 关键点 |
|---|---|---|
| `exports` | 包入口白名单 | 存在即封闭，未列出的子路径不可访问 |
| `main` | CJS 老入口 | 有 `exports` 时被忽略 |
| `module` | 打包器提示字段 | Node 不认，只给 bundler 看 |
| `type` | 声明 `.js` 的模块类型 | `module` 则 `.js` 按 ESM 解析 |
| `require.resolve` | CJS 解析，返回文件路径 | 走完整 CJS 算法，受 `exports` 约束 |
| `import.meta.resolve` | ESM 解析，返回 URL | 返回 `file://` 开头，不能直接与路径比较 |
| `require.resolve.paths` | 返回查找目录链 | 只向上，不向下 |
| `createRequire` | 在 ESM 里造 CJS 上下文 | 解析条件集是 `require`，不是 `import` |
| `__dirname` | CJS 当前目录 | ESM 中不存在，直接引用抛 `ReferenceError` |
| `import.meta.url` | ESM 当前文件 URL | 需 `fileURLToPath` 转换后才能拼路径 |
| `ERR_PACKAGE_PATH_NOT_EXPORTED` | 子路径未导出 | 报错信息会带上 `exports` 所在文件 |

## Demo 简单示例

四步复现双份实例。

第一步，建一个双格式包：

```json
{
  "name": "dual-kit",
  "version": "1.0.0",
  "main": "dist/index.cjs",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    },
    "./package.json": "./package.json"
  },
  "files": ["dist"]
}
```

第二步，写一份带状态和 `__dirname` 的源码：

```js
// src/index.js
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

let count = 0
export const bump = () => (count += 1)
export const current = () => count
export const readConfig = () => JSON.parse(readFileSync(join(__dirname, '../data/config.json'), 'utf8'))
```

第三步，打两个格式并安装：

```bash
npx esbuild src/index.js --bundle --platform=node --format=cjs --outfile=dist/index.cjs
npx esbuild src/index.js --bundle --platform=node --format=esm --outfile=dist/index.js
npm pack
```

```bash
cd consumer-esm && npm i ../dual-kit-1.0.0.tgz
```

第四步，一个进程里同时用两种方式加载：

```js
// hazard.mjs
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const cjs = require('dual-kit')
cjs.bump()
cjs.bump()

const esm = await import('dual-kit')
esm.bump()

console.log('cjs', cjs.current(), 'esm', esm.current(), 'same', cjs === esm)
try {
    esm.readConfig()
} catch (e) {
    console.log(e.constructor.name, e.message)
}
```

预期输出 `cjs 2 esm 1 same false`，随后是 `ReferenceError __dirname is not defined`。三行输出分别证明了三件事：两份状态、两个对象、`__dirname` 在 ESM 里不存在。

## 项目难点与解决方案

**难点一：`ERR_PACKAGE_PATH_NOT_EXPORTED` 的报错指向不明确。**

报错说某个子路径未在 `exports` 里定义，但不告诉你「这个文件其实在 tarball 里」。第一反应是打包漏了文件，去查 `files`，查完发现文件在，于是困惑。正确理解是：`files` 决定「发布什么」，`exports` 决定「外部能访问什么」，两者独立。文件在包里不等于能访问。

**难点二：`default` 条件的位置错误没有报错。**

`order-kit` 那个实验里，ESM 宿主 `import` 到的其实是 CJS 文件，`kind` 变成 `undefined`。整个过程 Node 一声不响。如果没有对照实验，这个 bug 会以「某个配置读不到」的形式出现，排查方向完全错。修法是发布前跑 `publint`，它会检查条件顺序。

**难点三：`createRequire` 的条件集容易被误解。**

直觉上「在 ESM 里造的 require 应该按 ESM 解析」，实测正好相反：它按 `require` 条件解析，拿到 `.cjs`。理解这一点才能解释为什么同一个包里，`import.meta.resolve` 与 `require.resolve` 给出两个不同文件。设计意图是让 ESM 代码能消费只提供 CJS 的包，所以它必须模拟 CJS 的视角。

**难点四：打包后 `__dirname` 的语义漂移。**

源码里 `join(__dirname, '../templates')` 在 CJS 产物里正确，因为产物在 `dist`、模板在包根。但如果产物被内联进另一个包（比如 `core` 被打进 `cli`），`__dirname` 变成宿主包的 `dist`，相对层级少了一层，路径失效。修法是把资产根改成参数注入，让「知道自己在哪」的包负责算路径。这个改动在单包时看不出必要，拆包后才暴露。

## 面试考点精讲

### 题目1：一个包同时提供 ESM 和 CJS 两个格式，同一个进程里会不会加载两份？会带来什么后果？

【标准答案】

会。同一个包名、同一个版本，在同一个进程里可以存在两份模块实例，这是 Node 文档里明确命名的 dual package hazard。

① 成因是解析路径不同。`require('pkg')` 走 CJS 条件，命中 `dist/index.cjs`；`import('pkg')` 走 ESM 条件，命中 `dist/index.js`。两个不同的物理文件，Node 的模块缓存按「解析后的绝对路径」做键，所以它们是两个独立的缓存条目，各自有一份模块作用域。我在容器里验证过：一个进程里先 `require` 再 `import`，分别调 `bump()` 两次和一次，两个计数器分别读出 2 和 1，且 `cjs === esm` 为 `false`。

② 后果按严重程度分三层。第一层是状态不同步：配置缓存、连接池、事件总线这类模块级单例，在两个实例之间不共享，一侧改了另一侧读不到。React 的 Context 读不到、Hook 状态不同步，本质就是这个。第二层是 `instanceof` 失效：两个 `Error` 子类是不同的构造函数对象，跨实例判断返回 false，错误处理漏判。第三层是体积与内存翻倍，两份代码、两份闭包都要留在内存里。

③ 应对方式有四种，按推荐度排。最省事的是只提供一种格式，CLI 这类工具通常选 CJS。其次是双格式但把状态外置（不写模块级变量，状态由调用方传入）。再次是用 `exports` 里的 `node` 条件做单例约束，让两种格式在 Node 环境都指向同一个文件。最后才是接受双份并做隔离，代价最高。

值得说清的是「为什么不能两边都指向同一个 CJS 文件」。可以，这就是第三种方案：`import` 和 `require` 都指向 `dist/index.cjs`。ESM 宿主 import 一个 CJS 文件在 Node 里是合法的，模块实例只有一份，hazard 消失。代价是失去 ESM 的静态分析优势，且命名导出要靠 `cjs-module-lexer` 静态识别，识别不出来时只有 `default`。

【场景延伸】

- 场景一：组件库被应用和另一个库同时消费。应用用 ESM 构建，另一个库是 CJS，两边各拿一份 React，出现「Invalid hook call」。解法是把 React 放进 `peerDependencies`，并让组件库自身只提供一种格式。
- 场景二：CLI 工具被 `npx` 调用。`npx` 的入口是 `bin` 脚本，一定是 CJS 上下文，所以 CLI 内部即使有 ESM 代码，最终也是被 require 进来的。这种情况天然只有一份实例，不需要额外处理。
- 场景三：monorepo 内部包。`workspace:*` 链接到源码目录，`main` 指向 `src/index.ts` 时，Node 无法直接解析 TS，必须先构建。构建产物是单格式还是双格式，决定了内部包之间会不会出现双份实例。

【追问】

- 问：双份实例能不能靠 `resolve.alias` 强制指向同一份？ 答：打包器层面可以，Node 运行时不行。Node 没有全局 alias 机制，只能靠 `exports` 条件或 `imports` 字段做映射。
- 问：`require` 一个 ESM 文件在 Node 22 上能成功吗？ 答：可以，前提是这个 ESM 没有顶层 await。有这个限制是因为 CJS 的 require 是同步的，无法等待异步求值。
- 问：怎么检测项目里有没有双份实例？ 答：在运行时打印 `require.cache` 里同包名的条目数，或者用 `import.meta.resolve` 与 `require.resolve` 分别取值后比较文件路径。也可以在打包产物里搜索两份相同的模块标识。
- 问：`peerDependencies` 能避免双份吗？ 答：能减少概率，不能根除。它要求宿主只装一个版本，但如果宿主同时有 ESM 与 CJS 两条路径，仍然可能拿到两份物理文件。

【易错】

- 以为「同时提供两种格式」就是兼容性最好，忽略了双份实例。
- 用模块级变量存配置缓存，双格式下两侧读到不同的值。
- 只在测试里跑一种加载方式，双格式的分支从没被执行过。
- 把 `peerDependencies` 当成银弹，实际只约束版本不约束加载路径。

### 题目2：`exports` 写了之后，为什么 `require.resolve` 一个包内文件会失败？条件对象的键顺序为什么会改变解析结果？

【标准答案】

两个问题分别对应 `exports` 的「封闭性」和「有序匹配」两个特性。

① 封闭性。`exports` 一旦存在，就成为外部可访问路径的白名单，不再是「补充说明」。包内任何没被列出的子路径，外部通过包名访问都会得到 `ERR_PACKAGE_PATH_NOT_EXPORTED`。我在容器里实测：包把 `data/config.json` 打进了 tarball，但 `exports` 只列了 `.` 和 `./package.json`，于是 `require.resolve('dual-kit/data/config.json')` 直接报错。注意报错信息里明确写了 `is not defined by exports`，它指的不是文件不存在，而是文件没被授权。这也解释了为什么 `./package.json` 必须显式列出：不列，连包元信息都读不到。

② 有序匹配。条件对象是普通对象，Node 按书写顺序逐个判断「这个键是否在当前条件集里」，第一个命中的键决定结果。条件集对 `require` 是 `node`、`require`、`default`，对 `import` 是 `node`、`import`、`default`。`default` 匹配任何条件，所以它一旦排在前面，后面的 `import`、`require` 永远不会被看到。

我用两个包做了对照。把 `default` 放第一位的包，ESM 宿主 `import` 它拿到的是 CJS 文件，导出对象上只有 `default`，具名导出是 `undefined`。把 `import`、`require` 放前面、`default` 放最后的包，ESM 宿主正确拿到 `.mjs`，`kind` 是 `esm`。整个过程没有报错、没有警告，错的那一边只是「值不对」。

③ 正确顺序是 `types`、`node`、`import`、`require`、`default`。`types` 必须最前，因为 TypeScript 的解析器也按同样规则匹配，放后面会导致类型解析到实现文件。`default` 必须最后，它是兜底而不是首选。

这条规则可以用工具自动检查。`publint` 会报条件顺序问题，`arethetypeswrong` 会在 `node16` 模式下报类型解析失败。人肉看 `package.json` 很难发现顺序错了，因为写出来「看起来都列了」。

【场景延伸】

- 场景一：从没有 `exports` 的老包升级。所有深路径引用（`pkg/lib/foo`）会一起失效，这是破坏性变更，要发大版本。过渡期可以用通配导出 `"./*": "./*"` 保持兼容，之后再逐步收紧。
- 场景二：需要同时导出子路径和类型。子路径的类型也要显式写：`"./utils": { "types": "./dist/utils.d.ts", "default": "./dist/utils.js" }`。只写 `default` 时，`node16` 解析模式下类型会找不到。
- 场景三：条件里用 `node` 分支做环境区分。`node` 条件在 Node 环境总是命中，放在 `import` 前面会让所有 Node 环境走 `node` 分支，浏览器打包器才有机会走到 `import`。这个用法要配合 `browser` 字段或 `development` 条件。

【追问】

- 问：`exports` 里能不能写数组？ 答：可以，数组表示「按顺序尝试，第一个能解析的胜出」，用于回退场景。但数组不会做存在性检查之外的验证，容易掩盖配置错误。
- 问：`main` 和 `exports` 同时存在时谁生效？ 答：`exports` 生效，`main` 被完全忽略。这是很多人改完 `main` 发现没效果的原因。
- 问：为什么 `exports` 的键必须以 `./` 开头？ 答：规范要求。`"utils"` 这种写法会被当作无效键而报错，必须是 `"./utils"`。
- 问：`imports` 字段和 `exports` 有什么区别？ 答：`imports` 用于包内部的 `#` 前缀别名，只能被包自己的代码使用；`exports` 定义外部可见的入口。

【易错】

- 以为 `files` 里有文件就能被 require，忽略 `exports` 的封锁。
- 把 `default` 写在条件对象第一位，ESM 宿主静默拿到 CJS 文件。
- 子路径导出只写 `default`，`node16` 模式下类型解析失败。
- 改 `main` 期待生效，实际被 `exports` 覆盖。

### 题目3：`__dirname` 在 ESM 里为什么不存在？CLI 的 bin 脚本要怎么写才能在两种场合都跑得起来？

【标准答案】

`__dirname` 是 CommonJS 的模块包装函数注入的参数，ESM 没有这层包装，所以它不存在。

① 机制层面。CJS 的每个模块在编译时会被包进一个函数，形如 `function (exports, require, module, __filename, __dirname) {...}`，这五个是注入的局部变量。ESM 的求值模型不同，模块作用域里只有语言层面的绑定，没有注入变量，所以 `__dirname`、`__filename`、`require` 都不存在。替代物是 `import.meta.url`，它是一个 `file://` 开头的 URL，需要 `fileURLToPath` 转成路径再取目录。实测在 ESM 宿主里 `typeof __dirname` 返回 `'undefined'`，直接使用抛 `ReferenceError: __dirname is not defined`。

② 报错的欺骗性。这个错误只说变量不存在，不说文件路径有问题。代码里 `join(__dirname, '../data/config.json')` 报错时，报错栈指向这一行，人的第一反应会是「路径算错了」，实际是「变量根本不存在」。排查时先看 `typeof __dirname`，能省很多时间。

③ `bin` 脚本的写法。三种可行方案。第一，全 CJS：`bin` 脚本用 `require`，产物 `format: ['cjs']`，这是最省事的，也是这个 CLI 的选择。第二，全 ESM：`bin` 脚本用 `import()` 动态加载 `.mjs` 产物，路径用 `fileURLToPath(import.meta.url)` 算。第三，`bin` 脚本只做转发，用 `import()` 加载，产物同时提供两种格式，但这样会引入双份实例风险。

推荐第一种。原因有三条：本项目的 `package.json` 没有 `type: module`，`.js` 的 `bin` 脚本按最近一层 `package.json` 的 `type` 字段判定为 CJS，用 `require` 最自然——一旦包声明了 `type: module`，bin 里的 `require` 会立刻失效，这也是迁 ESM 必须一起改 bin 的原因；`__dirname` 直接可用，模板这类资产的路径计算不需要转换；单格式避免双份实例。代价是放弃 ESM 的静态分析与顶层 await，对一个命令行工具来说可以接受。

要迁到 ESM 的话，必须同时改三处：`bin` 脚本、产物后缀或 `type` 字段、所有路径计算。只改一处会在运行时炸，而且炸的位置各不相同：只改产物会在 `bin` 的 require 处报 `ERR_REQUIRE_ESM`；只改 `bin` 会在模板路径处报 `ReferenceError`；只改路径计算而产物仍是 CJS，则 `import.meta.url` 在 CJS 里不可用，报语法错误。

【场景延伸】

- 场景一：包装成单文件可执行（pkg、bun build）。这类工具通常按 CJS 打包，`import.meta.url` 会被替换成假的文件路径，依赖 ESM 路径计算的代码可能拿到错误目录。
- 场景二：同一份源码既产出 CLI 又产出库。库要给浏览器用（ESM），CLI 要给 Node 用（CJS）。这时路径计算要抽成可注入的参数，不要在两个入口各自写一份 `__dirname`。
- 场景三：测试环境。Jest 的 CJS 模式下 `__dirname` 可用，Vitest 的 ESM 模式下不可用。同一份测试代码在两种 runner 里行为不同，容易误判成业务 bug。

【追问】

- 问：ESM 里怎么拿 `__filename`？ 答：`fileURLToPath(import.meta.url)`。注意 Windows 上要处理盘符，`fileURLToPath` 已经处理了，不要自己 `replace('file://', '')`。
- 问：CJS 里能用 `import.meta.url` 吗？ 答：不能，`import.meta` 是 ESM 语法，在 CJS 里是语法错误，不是运行时错误。
- 问：`__dirname` 在打包后还是原来的目录吗？ 答：不是。打包后所有代码在一个文件里，`__dirname` 指向产物所在目录，源码里的相对层级全部失效。
- 问：为什么 tsup 打 ESM 时会注入 `__dirname` 的 shim？ 答：为了让从 CJS 迁过来的代码不立刻炸。但 shim 算出来的值是基于产物位置的，如果源码里的相对路径假设了源码目录结构，仍然会错。

【易错】

- 在 ESM 里直接写 `join(__dirname, ...)`，运行时抛 `ReferenceError`。
- 用 `typeof __dirname` 做兼容判断，却忘了检查分支里的路径语义是否正确。
- 只把产物改成 ESM，`bin` 脚本没改，`require` 时报 `ERR_REQUIRE_ESM`。
- 用 `import.meta.url.replace('file://', '')` 代替 `fileURLToPath`，在含空格或中文的路径上出错。

## 参考文档

- Node 的包入口与 `exports` 解析：https://nodejs.org/api/packages.html
- Node 的 CJS 模块解析算法：https://nodejs.org/api/modules.html
- dual package hazard 的官方说明：https://nodejs.org/api/packages.html#dual-package-hazard
- `import.meta` 与 `import.meta.resolve`：https://nodejs.org/api/esm.html
- `module.createRequire` 的行为说明：https://nodejs.org/api/module.html
- publint 的条件顺序检查：https://publint.dev/
- arethetypeswrong 的解析模式校验：https://arethetypeswrong.github.io/

## 总结

双格式看起来是兼容，实际是四道坎。

`__dirname` 是第一道。它是 CJS 注入的变量，ESM 里不存在，替代物是 `fileURLToPath(import.meta.url)`。报错只说变量不存在，不说路径有问题，容易误导排查方向。

`exports` 是第二道。它存在即封闭，包内文件没列出就不可访问，`ERR_PACKAGE_PATH_NOT_EXPORTED` 指的是「未授权」而不是「不存在」。`./package.json` 必须显式列出。

条件顺序是第三道。对象按键顺序匹配，第一个命中即胜出，`default` 放前面会让 `import` 和 `require` 形同虚设，而错的时候一声不响。

双份实例是第四道。`require` 与 `import` 指向两个物理文件，模块作用域各一份，状态不同步、`instanceof` 失效、体积翻倍。实测两个计数器分别读出 2 和 1，是这件事最直白的证据。

四条合起来，得到一个务实结论：**能只提供一种格式，就别提供两种**。这个 CLI 选择只产出 CJS，让 `bin` 的 `require`、模板路径的 `__dirname`、单实例三者同时成立，代价只是放弃 ESM 的静态分析。对一个启动要压在 200ms 内的命令行工具，这笔交易划算。
