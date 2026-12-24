# 深入前端：飞书文档 core 包不许依赖 React 的约束如何落地

## 纲要

这套编辑器分了哪些包、每层负责什么，本文不重述那些职责表，只追问一个更窄的问题：core 不许依赖 react，这句话靠什么成立？是口头约定、清单声明，还是机器可执行的规则？三者缺哪一层，边界会在什么时候破？

容器里做了两件事。一是静态扫四个包的源码与 package.json，把 import 边与依赖声明逐条数出来；二是用 ESLint 9.17.0 的 flat config 写一条 no-restricted-imports 规则，拿三个夹具验证它能挡住直接导入、能挡住子路径导入、也能放行正常的第三方依赖。所有数字都来自容器本地盘，包名脱敏为 acme 前缀。

## 约束分三层，只有一层是硬的

包边界通常由三层共同承载，它们失败的方式完全不同。

| 层 | 承载物 | 检查时机 | 失败形态 |
|---|---|---|---|
| 源码层 | import 语句 | 写代码时 | 编译期或运行期才暴露 |
| 清单层 | package.json 的 dependencies 与 peerDependencies | 安装与打包时 | 依赖树里多出一份 React |
| 规则层 | lint 规则与 CI 门禁 | 提交前 | 没有任何自动反馈，靠人 review |

仓库当前的真实状态是：源码层干净，清单层干净，规则层缺席。全仓的 eslint.config.js 配了 prettier、import 排序、react-hooks 等规则，但没有针对 core 的 no-restricted-imports。也就是说，这条约束今天靠的是习惯与代码评审，不是机器。

这不等于它无效。源码里一百一十九个 core 文件没有一个从 react 或 react-dom 导入，package.json 里三组依赖字段都没有 React 运行时。只是如果有人明天加了一行 import，本地开发可能照常通过，直到打包体积或运行期报错才被发现。规则层的意义就是把发现时间提前到提交前。

## 源码层的证据

扫描脚本遍历四个包的 src 目录，用正则抓 from、动态 import 与副作用 import 的模块说明符，再对 react、react-dom 及其子路径做前缀匹配。注意不能只搜包含 react 字样的名字，因为 react-icons、@floating-ui/react、@tiptap/react 都是正常依赖，名字里有 react 并不等于依赖 React 运行时。

| 包 | 源文件数 | 模块说明符数 | React 运行时导入 | 自身包导入数 |
|---|---|---|---|---|
| core | 119 | 632 | 0 | 39 |
| react | 99 | 537 | 75 | 14 |
| shadcn | 38 | 181 | 36 | 24 |
| shadcn-shared-ui | 20 | 68 | 15 | 25 |

跨包 import 的计数更能说明方向。core 没有任何指向 react、shadcn 或 shared-ui 的边；react 指向 core 的边有七十条，指向自身包有十四条；shadcn 指向 core 二十四条、指向 react 二十四条；shared-ui 只有二十五条自身包引用。依赖方向是从外向内收敛的，core 处在被依赖的位置。

这里有个细节容易被误读：core 的三十九条自身包导入说明它内部也用包名引用自己，这在 monorepo 里很常见。它不算跨包边，也不破坏边界。真正要盯的是 core 到上层包的边，数量是零。

## 清单层的证据

四个包的 package.json 各有一套声明策略，正好对应它们在依赖图里的位置。

```json
{
  "name": "@acme/core",
  "type": "module",
  "source": "src/index.ts",
  "main": "build/cjs/index.js",
  "module": "build/esm/index.js",
  "exports": {
    ".": { "import": "./build/esm/index.js" },
    "./style.css": { "import": "./build/esm/index.css" }
  },
  "scripts": { "build": "tsup" },
  "dependencies": { "@tiptap/core": "^2.7.1", "prosemirror-model": "^1.21.0" }
}
```

core 的 dependencies 里是 ProseMirror、Tiptap、解析与高亮相关工具，没有 react、react-dom，也没有任何 react 前缀的运行时包。devDependencies 与 peerDependencies 里同样没有。它的 exports 只有主入口与样式入口，没有为 React 消费者另开一条路径。

```json
{
  "name": "@acme/react",
  "dependencies": {
    "@acme/core": "workspace:*",
    "@floating-ui/react": "^0.26.4",
    "@tiptap/react": "^2.7.1",
    "react-icons": "^5.2.1"
  },
  "peerDependencies": {
    "react": "^18.0 || ^19.0 || >= 19.0.0-rc",
    "react-dom": "^18.0 || ^19.0 || >= 19.0.0-rc"
  },
  "devDependencies": {
    "@types/react": "^18.0.25",
    "@types/react-dom": "^18.0.9"
  }
}
```

react 包把 React 放在 peerDependencies，把类型放在 devDependencies，这是库包的标准做法：不把宿主框架打进自己的依赖树，同时开发期能拿到类型。shadcn 包沿用同样策略，并额外声明对 core 与 react 的工作区依赖。shared-ui 包是私有包，只有一个 react 的 peer 声明。

从清单看，边界是清晰的：只有上层包声明 React，core 不声明。构建配置没有显式写 external 列表，能否把 React 打进产物取决于打包器对 dependencies 的默认处理；所以第一道防线始终是源码零 import 加清单零声明，而不是指望打包器兜底。

```mermaid
flowchart TD
    A[core 119 文件] -->|零 React import| B[清单零声明]
    B --> C[仅导出主入口与样式]
    D[react 99 文件] -->|75 处 React import| E[peer 声明]
    F[shadcn 38 文件] -->|36 处 React import| E
    E --> G[宿主提供单例]
    C --> H[框架无关的编辑器内核]
    I[lint 规则] -->|提交前拦截| A
    J[静态扫描] -->|CI 校验| A
```

## 规则层的补的实现

仓库缺少这条规则，所以补了一段 lint 配置做验证。它属于新增实现，不冒充仓库已有代码。用 ESLint 9 的 flat config 把规则限定在 fixtures/core 路径下：

```javascript
export default [
  {
    files: ['fixtures/core/**/*.mjs'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [
          { name: 'react', message: 'core must stay framework free' },
          { name: 'react-dom', message: 'core must stay framework free' },
        ],
        patterns: ['react/*', 'react-dom/*'],
      }],
    },
  },
]
```

三个夹具分别是一条直接导入、一条子路径导入、一条正常第三方导入。容器里用 ESLint 9.17.0 各跑一次，退出码与报错如下：

| 夹具 | 导入内容 | 退出码 | 结果 |
|---|---|---|---|
| bad | from react | 1 | 一条 error，提示 core must stay framework free |
| pattern | from react/jsx-runtime | 1 | 一条 error，提示被 pattern 命中 |
| good | from prosemirror-model | 0 | 无输出，放行 |

这条规则能挡住最常见的两种破界方式：显式 import React，以及只为了 JSX runtime 而导入子路径。后者尤其重要，因为自动 JSX 转换会让开发者以为自己没有写 import，实际上产物里仍然需要 React 相关模块。

规则也有盲区。它按模块说明符匹配，不识别间接依赖：若 core 新增一个第三方包，而那个包内部依赖 React，lint 不会报错。这类问题要靠依赖树审计与打包产物扫描补上。另一个盲区是类型导入，`import type { ReactNode } from react` 同样会被 paths 拦住，但团队如果允许类型层借用，就得单独开例外并说明原因。

## 依赖方向的代价

core 不依赖 React 不是洁癖，它直接影响三件事。

第一，内核可以在非 React 宿主里复用。服务端生成文档、命令行批处理、其他框架的适配层都能直接调用 core，不必拖一个 UI 运行时。第二，React 单例由宿主提供。上层包把 react 写在 peerDependencies，安装树里只有宿主那一份，避免两份 React 造成 hooks 报错。第三，包体积与升级节奏解耦。内核发布不需要跟随 React 的大版本变动。

代价也很实在。core 里所有需要视图层的东西都得做成注入点或上层扩展：节点视图、手柄、浮层、主题组件都在 react 与 shadcn 包。内核只暴露纯逻辑与协议，写自定义块时要在两个包之间分工。这里只强调一点：注入点的存在正是为了维持零依赖，不是为了让结构看起来更漂亮。

容器脚本还确认了一件事：名字里带 react 的依赖不等于 React 运行时。react 包的 dependencies 里有 floating-ui 的 react 绑定、Tiptap 的 react 绑定和图标包，它们本身是上层 UI 生态的一部分，放在 react 包里合理；若把它们误判成 core 破界，静态扫描就会满屏误报。所以扫描要按模块说明符精确匹配，再辅以依赖树审计。

## 落地检查清单

把这条边界接进日常工程，需要四个可勾选的动作。第一，静态扫描 core 的 src 目录，确认来自 react 与 react-dom 的模块说明符为零，同时记录文件数与说明符总数，防止有人用减少文件的方式掩盖问题。第二，解析 core 的 package.json，检查 dependencies、devDependencies 与 peerDependencies 三组字段都不含 React 运行时，exports 仍只有主入口与样式入口。

第三，把 no-restricted-imports 规则写进 flat config 并限定到 packages/core，在本地提交钩子与 CI 各跑一次。夹具要覆盖主入口与子路径两种破界方式，同时留一条正常第三方导入做放行对照，避免规则范围过宽把上层包也拦住。第四，做一次依赖树审计与产物扫描，专门对付间接依赖；源码层看不到第三方包内部的 React 引用，只能靠安装树和打包结果兜底。

四项都通过，才能说这条边界是可执行的约束，而不是一句写在文档里的约定。容器脚本把每一项的判据都压缩成一句话，目的就是让它们在 CI 里跑得足够快，快到没人会想跳过。

## API 速览

| 符号 | 位置 | 作用 |
|---|---|---|
| package.json dependencies | 各包根 | 声明运行时依赖 |
| package.json peerDependencies | react、shadcn、shared-ui | 要求宿主提供 React |
| package.json exports | 各包根 | 对外入口与样式入口 |
| tsup.config.ts | 各包根 | 构建入口、格式、声明文件 |
| eslint.config.js | 仓库根 | 当前全局 lint 配置 |
| no-restricted-imports | ESLint 核心规则 | 按模块说明符禁止导入 |
| flat config files 字段 | ESLint 9 | 把规则限定到指定目录 |
| workspace:* | pnpm 工作区协议 | 包间引用本地工作区版本 |

## Demo 简单示例

下面是一段最小可运行的检查脚本，逻辑与容器扫描一致：只看源码里的模块说明符，不按包名子串猜测。

```javascript
import fs from 'node:fs'
import path from 'node:path'

const specRe = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g
const isForbidden = (s) =>
  s === 'react' || s.startsWith('react/') ||
  s === 'react-dom' || s.startsWith('react-dom/')

function walk(dir) {
  const out = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...walk(p))
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p)
  }
  return out
}

const violations = []
for (const file of walk('packages/core/src')) {
  const text = fs.readFileSync(file, 'utf8')
  let m
  while ((m = specRe.exec(text))) {
    if (isForbidden(m[1])) violations.push({ file, specifier: m[1] })
  }
}
console.log({ files: walk('packages/core/src').length, violations })
```

在仓库快照上跑，输出是一百一十九个文件、零条违规。forbidden 用前缀判断，react 与 react-dom 的全部子路径都被覆盖，副作用式 `import 'react'` 也会被正则抓到；再对 package.json 的三组依赖字段做同样检查，就得到清单层的判据。这两段脚本放进 CI，成本远低于一次全量构建。

## 项目难点与解决方案

难点一，边界没有自动守卫。解决方式是补 lint 规则，并把规则限定在 core 目录，避免误伤上层包。规则用 paths 加 patterns，同时覆盖主入口与子路径。

难点二，静态扫描容易误报。解决方式是按模块说明符精确匹配，不搜 react 子串；像 react-icons、floating-ui 的 react 绑定这类正常依赖单独归类。容器里的分组表就是按这个口径产出的。

难点三，间接依赖不在源码里。解决方式是补一层依赖树审计，确认 core 的直接依赖没有把 React 带进来；打包产物里若出现 React 相关代码，也要回头查来源。lint 只能挡直接 import。

难点四，类型借用是否允许。解决方式是明确写进规则：当前补的规则会连 import type 一起拦，如果团队决定允许类型层引用，需要显式加例外并在评审说明里写清理由，避免悄悄放宽。

## 面试考点精讲

### 题目1：core 不许依赖 react，这句话在仓库里到底靠什么保证？

【标准答案】

① 源码层。扫描 core 的一百一十九个源文件、六百三十二个模块说明符，来自 react 或 react-dom 的导入数为零；core 指向上层包的边也是零，只有三十九条自身包引用。这是当前最强的事实依据。

② 清单层。core 的 package.json 在 dependencies、devDependencies 与 peerDependencies 里都没有 React 运行时，exports 只暴露主入口与样式。上层包把 React 写进 peerDependencies，把类型写进 devDependencies，由宿主提供单例。

③ 规则层暂时缺席。全仓 eslint.config.js 里没有针对 core 的 no-restricted-imports，因此边界今天靠习惯与评审。补上的规则用 paths 加 patterns，能拦住直接导入和子路径导入；三个夹具里两个报错、一个放行，说明规则本身可用。

【场景延伸】

- 团队规模小、提交频率低时，靠评审也许够用；一旦多人并行开发自定义块，就应该把规则接进提交钩子与 CI。
- 如果 core 要在服务端渲染链路里直接调用，零 React 依赖能让服务端只装必要的 ProseMirror 与 Tiptap 包。

【追问】

- 只写 package.json 不写 import 检查够吗？答：不够，打包器把依赖声明当外部依赖处理时不会报错，源码里多一行 import 仍可能进入产物或造成运行期解析失败。
- 只写 lint 不写清单检查够吗？答：也不够，间接依赖与构建配置可能把 React 带进来，lint 只看源码文本。

【易错】

把名字里带 react 的依赖全算成破界是典型误报。react-icons、floating-ui 的 react 绑定、Tiptap 的 react 绑定都不是 React 运行时，判断要看模块说明符与依赖性质。

### 题目2：为什么 React 放在 peerDependencies，而不是 core 的 dependencies 或直接打进产物？

【标准答案】

① 单例要求。React hooks 依赖模块级状态，若库包自带一份 React，宿主再带一份，就会出现两份实例并存，常见结果是 hooks 调用报错。把 react 与 react-dom 放进 peerDependencies，等于要求宿主提供唯一一份。

② 版本兼容范围。上层包声明的范围覆盖 18、19 以及候选版本，说明适配层愿意跟随宿主大版本；类型放在 devDependencies，开发期能编译，发布后不强制安装。core 完全不声明，因为它根本不需要这份运行时。

③ 打包策略不是防线。三个包的 tsup 配置都开了 bundle 与 dts，但没有显式 external 列表。能否把 React 留在产物外，取决于打包器对 dependencies 的默认处理与第一道源码约束。把边界押在打包器默认行为上，风险高于在源码与清单里直接声明清楚。

【场景延伸】

- 如果库包要支持无构建环境的直接引入，才会考虑把运行时打进产物，但这与多框架适配的目标冲突。
- 如果宿主锁死 React 18，适配层可以把 peer 范围收窄，减少兼容测试矩阵。

【追问】

- peerDependencies 写了就一定能装对版本吗？答：不一定，安装器的策略会决定是否自动安装 peer，最终判据是安装树，而不是声明文本。
- core 里能不能用 import type 借用 React 类型？答：技术上可以编译，但本批补的规则会拦住；若团队允许，需要显式加例外并写清理由。

【易错】

以为 peerDependencies 会自动去重。它只是表达宿主应提供该依赖，真正唯一性由安装树决定。

### 题目3：补一条 no-restricted-imports 规则就够了吗，还有哪些破界路径？

【标准答案】

① 直接导入与子路径导入能被拦住。规则用 paths 列出 react 与 react-dom，用 patterns 覆盖 react/* 与 react-dom/*；夹具里 from react 和 from react/jsx-runtime 都报 error，from prosemirror-model 正常放行。这覆盖日常开发里绝大多数手误。

② 间接依赖拦不住。若 core 新增一个第三方工具包，而该包内部依赖 React，源码扫描与 lint 都看不到，只能靠依赖树审计与产物扫描发现。包边界不只是源码文本问题，也是安装树问题。

③ 时序与作用域也要设计好。规则限定在 fixtures/core 这类路径模式，实际项目里应指向 packages/core；若不限定 files，上层包里正常的 React 导入也会被误伤。规则要在提交前与 CI 同时跑，否则有人绕过本地钩子仍能合并。

【场景延伸】

- 与 import 排序、prettier 规则放在同一份 flat config 里，可以减少配置碎片，但要注意 files 作用域不要互相覆盖。
- 对 monorepo 来说，按包拆多份配置往往比一份大配置更清晰，尤其是 core 与上层包规则不同的场景。

【追问】

- 为什么不用 TypeScript 的 paths 或 tsconfig 项目引用拦？答：那两套机制主要管类型解析与构建顺序，不负责禁止某个模块说明符；lint 规则更直接。
- 规则报错信息为什么要写具体原因？答：core must stay framework free 这类消息能让开发者立刻明白是边界问题，而不是语法或配置错误。

【易错】

把规则写在全局配置却忘了限定目录，导致整个仓库都禁止 React，这是最常见的配置事故。作用域必须和要保护的包精确对齐。

## 参考文档

- https://eslint.org/docs/latest/use/configure/configuration-files
- https://eslint.org/docs/latest/rules/no-restricted-imports
- https://nodejs.org/api/packages.html#packagejson-and-file-extensions
- https://nodejs.org/api/packages.html#exports
- https://pnpm.io/workspaces
- https://pnpm.io/package_json#peerdependenciesmeta
- https://react.dev/warnings/invalid-hook-call-warning
- https://github.com/egoist/tsup

## 总结

core 不依赖 React 这件事，今天由源码零导入与清单零声明共同支撑，缺少自动规则。容器扫描给出四个包的文件数、说明符数与跨包边数，清楚显示依赖方向是从外向内收敛；lint 夹具则证明一条限定作用域的 no-restricted-imports 能拦住直接导入与子路径导入。

真正稳的边界要三层齐全：源码里不写、清单里不声明、提交前自动拦。任一缺位都会把发现时间推迟到打包或运行期，而那时修复成本已经高得多。
