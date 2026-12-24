# 深入前端: React18-三层包结构与出口收敛

一个组件库长什么样，通常不是由组件决定的，而是由它的包结构决定的。组件写得好不好，用户最多觉得不好用；包结构定错了，用户连装都装不进去，或者装进去了却摇不掉、类型对不上。这篇文章只看一件事：一个只有 1477 行的组件库，为什么要把自己拆成 ui、core、hooks 三个包，这三个包之间的依赖方向是怎么定死的，出口又是怎么一层层收敛的。

## 纲要

本文只讲包的分层、依赖方向、出口收敛与发布字段的一致性，不展开组件内部实现（包括 Button 的样式合成），也不展开 `exports` 字段的完整契约（本文只在发布字段一节用到它）。凡是涉及具体数字的地方，都来自容器内的静态扫描与 npm pack 实测，环境写在第六节。

- 三个包各自回答什么问题，以及为什么不能合并成一个
- 26 个文件、43 条内部边里，为什么只允许一条跨包依赖
- 9 个 barrel 文件如何把目录树收敛成 2 个包名入口
- 依赖声明与真实依赖边不一致时，包会怎么坏
- 出口收敛带来的摇树代价，以及怎么用静态扫描证明没有环

## 三个包各自回答一个问题

先把结构摆出来。仓库是 pnpm workspace，两个包在 `packages/` 下，另有一个 docs 应用和若干 demo 应用。

| 包 | 目录 | 回答的问题 | 对外符号 | 运行期依赖 |
|---|---|---|---|---|
| UI 包 | `packages/ui` | 长什么样 | Button、AcmeProvider、AcmeThemeProvider、四个主题工具 | react、styled-components、hooks 包 |
| 核心包 | `packages/ui/src/core` | 装配与主题规则 | Provider 与主题上下文、主题类型、颜色工具 | react |
| Hooks 包 | `packages/hooks` | 交互行为怎么复用 | useDisclosure、useClickOutside、useDocumentTitle、useIsomorphicEffect | react |

注意第二行：core 不是一个独立的 npm 包，它是 UI 包内部的一个目录。所以严格说来，这里只有两个可发布包，第三个层次是 UI 包内部的分层。把它叫做三层包结构，指的是**发布边界**（ui、hooks）与**逻辑边界**（core）叠在一起的形态。

这个细节很关键。很多团队会把 core 也拆成独立包，理由是主题类型要给多个产品线共用。拆出去以后，core 必须自己发版、自己维护 peerDependencies、自己承担一次额外的安装与版本协商。而这个仓库的 core 只有 8 个源文件，主题类型是一个空接口，拆出去的收益远小于成本。于是它留在 UI 包里，只在 `src/index.ts` 里以一条 re-export 暴露出来。

判断标准可以浓缩成一句话：**一个目录要不要升格成包，看它有没有独立的演进节奏**。core 的演进节奏跟 UI 完全同步，主题类型变了 UI 必须跟着变，所以它不该有独立的版本号。

## 依赖方向：只允许一条跨包边

把 26 个源文件的 import 全部抽出来，按相对路径与包别名解析，得到 43 条内部边。跨包边只有一条：`ui` 指向 `hooks`。

```
文件数：26
内部边数：43
外部依赖：react, styled-components
跨包依赖：ui -> hooks x1
环数：0
```

这条唯一的跨包边出现在 Button 上：

```tsx
// packages/ui/src/components/Button/Button.tsx
import { useDisclosure } from '@acme/hooks'

export const Button: React.FC<PropsWithChildren<ButtonProps>> = ({ variant, disabled, children }) => {
    useDisclosure()

    return (
        <SC.Button disabled={disabled} data-disable={disabled} variant={variant}>
            {children}
        </SC.Button>
    )
}
```

先不管这个 `useDisclosure()` 调用本身有没有意义（它没有，返回值被丢掉了），只看方向：UI 依赖 Hooks，Hooks 不依赖 UI，Core 谁也不依赖，只被 UI 内部的组件依赖。

三条规则各有代价，值得逐条说清：

① **Hooks 不许依赖 UI**。一旦 Hooks 反过来 import 组件，Hooks 包就变成了 UI 包的下游，两个包装任何一方都要连带升级另一方，peerDependencies 会形成环。npm 对这种环不做拒绝，只在安装时给出重复实例，最后表现成 hooks 报 Invalid hook call，排查成本极高。

② **Core 不许依赖 components**。主题上下文如果反过来引用 Button 的类型，Provider 就再也没法在只有主题需求的场景下单独引入，装配层的复用性直接归零。

③ **组件可以同时依赖 Core 与 Hooks**。这条是允许的，因为组件是叶子，叶子依赖谁都不会把依赖传出去。

可以用一张图把方向固定下来：

```mermaid
graph TD
    subgraph 发布边界
        UI["UI 包 @acme/ui"]
        HK["Hooks 包 @acme/hooks"]
    end
    subgraph UI 包内部
        CMP["components/Button"]
        CORE["core 装配与主题"]
        TYPES["core/types 主题类型"]
        UTIL["core/utils/theme 颜色工具"]
    end
    CMP --> CORE
    CMP --> HK
    CORE --> TYPES
    CORE --> UTIL
    HK --> REACT["react"]
    CMP --> SC["styled-components"]
    UI -. "re-export" .-> CMP
    UI -. "re-export" .-> CORE
```

图里能看出一个容易忽略的事实：`core` 自己也是一棵树，`Provider` 依赖 `types`，`utils/theme` 只依赖自己。漏掉 `core` 内部的分层，就会写出主题上下文反向引用 Provider 这种环，而这种环在小仓库里不会立刻报错，只会在打包体积上体现成一次循环求值。

## 出口收敛：9 个 barrel 变成 2 个包名入口

26 个源文件里有 9 个是 `index.ts` 或 `index.tsx`，也就是 barrel 文件。它们的作用是把目录树压平成符号表。

| barrel 文件 | 行数 | export 次数 | 收敛了什么 |
|---|---|---|---|
| `ui/src/index.ts` | 8 | 2 | components 与 core 两个子树 |
| `ui/src/core/index.ts` | 9 | 3 | Provider、ThemeProvider、主题类型 |
| `ui/src/core/utils/index.ts` | 7 | 1 | theme 子目录 |
| `ui/src/core/utils/theme/index.ts` | 9 | 3 | darken、lighten、to-rgba |
| `ui/src/core/Provider/index.ts` | 10 | 4 | 上下文对象与组件各两个 |
| `ui/src/core/ThemeProvider/index.ts` | 10 | 4 | 上下文、Provider、两个 hook |
| `ui/src/components/index.ts` | 7 | 1 | Button 子树 |
| `ui/src/components/Button/index.tsx` | 8 | 2 | 组件与类型 |
| `hooks/src/index.ts` | 10 | 4 | 四个 hook |

顶层只有两行有效代码：

```ts
// packages/ui/src/index.ts
export * from './components'
export * from './core'
```

而 Hooks 包用的是具名导出，不是星号：

```ts
// packages/hooks/src/index.ts
export { useClickOutside } from './use-click-outside/use-click-outside'
export { useDisclosure } from './use-disclosure/use-disclosure'
export { useDocumentTitle } from './use-document-title/use-document-title'
export { useIsomorphicEffect } from './use-isomorphic-effect/use-isomorphic-effect'
```

两种写法不是风格差异，是策略差异。星号导出意味着**新增一个文件就等于新增一个公开 API**，作者不再有最后一次拦截机会；具名导出把公开面写成了一份清单，加符号必须改清单，代码评审时能看见。

Hooks 包选具名导出还有一层原因：它的目录名与符号名不同（`use-disclosure/use-disclosure.ts` 导出 `useDisclosure`），星号导出会把 `default` 与内部辅助函数一起漏出去，而具名导出天然只暴露点名的四个。

UI 包选星号导出，是因为它的公开面本来就等于组件清单，多写一层清单只是重复。但这里埋了一个隐患：`core/index.ts` 里除了组件与上下文，还导出了 `DEFAULT_THEME` 与两个主题工具函数。主题工具是给组件作者用的，不是给使用者用的，一旦有了星号导出，它们就永久进入了公开 API，将来想改签名就得走 breaking change。

出口收敛的价值不在少写几行，在于**变更的影响半径可计算**。一个符号有几个入口能到达它，决定了改它要通知多少人。多层 barrel 叠下来，`darken` 从 `core/utils/theme/darken.ts` 到使用者手里要穿过 4 个 barrel（`theme/index.ts`、`utils/index.ts`、`core/index.ts`、`ui/src/index.ts`；不计顶层入口则是 3 个），这条路径上的任何一层都可以用来做裁剪。

## 声明与实现不一致时，包会以三种方式坏掉

依赖方向在代码里是对的，但 `package.json` 里写的是另一套。这是本仓库最值得抄的一段反面材料。

```json
{
    "name": "@acme/ui",
    "type": "module",
    "main": "es/index.js",
    "module": "es/index.js",
    "types": "es/index.d.ts",
    "files": ["es"],
    "dependencies": {},
    "peerDependencies": {
        "react": "18.2.0",
        "styled-components": "6.1.11",
        "@acme/hooks": "workspace:*"
    }
}
```

三个问题依次看：

**第一，`@acme/hooks` 被写进了 peerDependencies，值还是 `workspace:*`。** peerDependencies 的语义是「由宿主提供，我不负责装」，而 `workspace:*` 的语义是「从工作区解析，发布时替换成具体版本」。这两个语义叠在一起，发布后的 tarball 里会留下一个指向工作区的版本号，宿主根本装不到。正确的做法是放进 dependencies，让 pnpm 在发布时把 `workspace:*` 改写成 `0.0.1`。

**第二，Hooks 包的 `files` 写的是 `build`，实际产物目录是 `es`。** 直觉上这个包会发空，实测却不是：

```
== hooks ==
name=@acme/hooks files=2 size=1003 unpacked=1546
es/index.js | package.json
```

只有 2 个文件，1003 字节。原因是 npm 会把 `main` 字段指向的文件强制打进 tarball，`es/index.js` 因此逃过一劫。而 tsup 默认把本地模块打进同一个入口，所以这一个文件里已经包含了四个 hook 的全部代码，`import` 起来是能跑的：

```
OK [ 'useClickOutside', 'useDisclosure', 'useDocumentTitle', 'useIsomorphicEffect' ]
```

**第三，能跑不等于能用**。这个包里没有 `.d.ts`，`package.json` 里也没有 `types` 字段。TypeScript 使用者一 import 就撞墙：

```
a.ts(1,31): error TS7016: Could not find a declaration file for module '@acme/hooks'.
'/tmp/cons/node_modules/@acme/hooks/es/index.js' implicitly has an 'any' type.
```

对比 UI 包，同样的命令给出完全不同的结果：

```
== ui ==
name=@acme/ui files=49 size=12637 unpacked=163428
css=5 es/core/index.css,es/core/Provider/index.css,es/core/Provider/AcmeProvider.css,es/core/ThemeProvider/global.css,es/index.css
dts=22
```

49 个文件、22 份声明、5 份 CSS。差别不在构建配置（两个包的 `tsup.config.ts` 几乎一样，都开了 `dts: true`），只在 `files` 字段写错了一个目录名，就把声明文件与分模块产物全部挡在了发布之外。

三种坏法可以对上三类症状：

| 写法 | 表面症状 | 真实原因 |
|---|---|---|
| peerDependencies 里放 workspace 协议 | 宿主安装时找不到版本 | 协议值被原样写进了 tarball |
| files 目录名与 outDir 不一致 | 包能装能跑，但瘦得可疑 | 只有 main 指向的文件被强制保留 |
| 缺 types 字段与 d.ts | TS 报 TS7016，运行时正常 | 声明文件没进发布清单 |

这三种都不会在开发时报错，全部要等到发布之后才暴露。所以工程上有一条硬规则：**发布前必须在一个干净目录里装一次自己打的包，并跑一次类型检查**。

## 出口收敛的代价：摇不掉的引用

barrel 文件的副作用是让引用关系变粗。使用者写 `import { Button } from '@acme/ui'`，静态分析看到的是整个 `index.ts`，而 `index.ts` 上面挂着 components 与 core 两个子树。tree-shaking 能不能把没用到的部分剪掉，取决于打包器能否证明这些模块无副作用。

这个仓库在这一格上有两个减分项：UI 包的 `tsup.config.ts` 里 `splitting: false`，产物是单入口；`core/Provider/AcmeProvider.tsx` 顶部直接 `import '../ThemeProvider/global.css'`，CSS 导入天然带副作用，打包器必须保留整条链。结果就是只要引了 Provider，595 行 CSS 就会跟进产物，不管你有没有用到主题。

这里只留判据：**barrel 收敛的是 API 面，不是依赖面**。它让使用者少记路径，但不会让打包器少打字节；想让后者发生，得靠 `sideEffects` 声明与多入口产物。

## 怎么证明没有环

环检测不需要装依赖，一段 60 行的脚本就够：遍历源文件，用正则抽出 `from '...'` 的模块说明符，把相对路径补全成 `.ts`、`.tsx` 或 `index.ts`，包别名手动映射到工作区路径，然后做三色标记的深度优先遍历。

核心逻辑只有三步：

```js
// 节选自动态扫描脚本，完整版见沙箱 graph.mjs
const specs = [...text.matchAll(/(?:import|export)[^'\n]*from\s+'([^']+)'/g)].map(m => m[1])
const edges = specs.map(s => resolveSpec(file, s)).filter(Boolean)

function dfs(node) {
    state.set(node, 1)                 // 1 = 在栈上
    stack.push(node)
    for (const next of graph.get(node) || []) {
        if (state.get(next) === 1) cycles.push(stack.slice(stack.indexOf(next)).concat(next))
        else if (!state.get(next)) dfs(next)
    }
    state.set(node, 2)                 // 2 = 已完成
    stack.pop()
}
```

扫描结果：26 个文件、43 条内部边、0 个环。这个 0 是有意义的信息，不是「没查出来」。因为 43 条边分布在 26 个节点上，平均出度 1.65，出度最高的三个文件是 `hooks/src/index.ts`（4 条）、`core/Provider/index.ts`（4 条）、`ThemeProvider/AcmeThemeProvider.tsx`（4 条），全部是 barrel 或装配层。真正的叶子（如 `utils/theme/darken.ts`）不再 import 内部模块，出度为 0。

这套扫描可以接进 CI：一边跑环检测，一边跑「跨包边白名单」校验。白名单里只有一条 `ui -> hooks`，出现第二条就报错。比起靠人记住架构约定，这条规则可执行得多。

## API 速览

| 符号 | 来源路径 | 类型 | 说明 |
|---|---|---|---|
| `Button` | `components/Button` | 组件 | 唯一的基础组件，接受 variant 与 disabled |
| `AcmeProvider` | `core/Provider` | 组件 | 应用级装配入口，内部包一层主题 Provider |
| `AcmeThemeProvider` | `core/ThemeProvider` | 组件 | 主题级装配，支持 inherit 开关 |
| `AcmeContext` | `core/Provider/Acme.context` | Context | 应用级上下文，当前 value 是空对象 |
| `AcmeThemeContext` | `core/ThemeProvider` | Context | 主题上下文，未提供时为 null |
| `useAcmeTheme` | `core/ThemeProvider` | Hook | 缺失 Provider 时抛错，用于强约束场景 |
| `useSafeAcmeTheme` | `core/ThemeProvider` | Hook | 缺失时回落默认主题，用于可选场景 |
| `AcmeThemeOverrides` | `core/types/theme.types` | 类型 | 主题覆盖对象，当前等于 Partial 空接口 |
| `darken` / `lighten` / `toRgba` | `core/utils/theme` | 函数 | 颜色工具，经多层 barrel 暴露 |
| `useDisclosure` | 独立 hooks 包 | Hook | 开关状态与回调 |
| `useClickOutside` | 独立 hooks 包 | Hook | 点击外部触发，支持多节点判定 |

## Demo 简单示例

从三个层次分别引入，验证入口是否收敛正确：

```tsx
// 使用者视角：一个入口拿全部
import { AcmeProvider, Button } from '@acme/ui'

// 装配者视角：只要主题层，不要组件
import { AcmeThemeProvider } from '@acme/ui'

// 行为复用视角：只要 hook，不要 React 组件
import { useClickOutside } from '@acme/hooks'

export function Panel() {
    const ref = useClickOutside<HTMLDivElement>(() => console.log('outside'))

    return (
        <AcmeProvider>
            <AcmeThemeProvider inherit={false}>
                <div ref={ref}>
                    <Button variant="filled">确认</Button>
                </div>
            </AcmeThemeProvider>
        </AcmeProvider>
    )
}
```

判断入口是否收敛好的办法：使用者能不能只记住一个包名。这个仓库做到了，UI 包把 core 全部转发出去，使用者不需要知道 `core` 这个目录存在。Hooks 单独成包是另一回事，它服务的是「只想复用行为、不想要这套样式」的场景，这类使用者本来就不该装 UI 包。

## 项目难点与解决方案

**难点一：分层看起来是三包，实际是两包加一层。** 初读代码的人会以为 `core` 是独立包，因为它有完整的 barrel、有自己的 types 目录，甚至有自己的 utils。用 `pnpm-workspace.yaml` 一对就清楚了：`packages/*` 下面只有 `ui` 与 `hooks` 两个目录。

解决方案是别用目录数代替包数，用「有没有自己的 package.json」来数。这条判据同时解释了为什么 `core` 可以随便 import `components` 之外的一切：它不需要为跨包版本协商负责。

**难点二：依赖方向对了，依赖声明还是错的。** 代码里 `ui` 只 import `@acme/hooks` 一处，方向干净；`package.json` 里却把 `@acme/hooks` 塞进了 peerDependencies，且值是 `workspace:*`。这一格在开发期完全无感，`pnpm i` 一切正常，因为工作区符号链接把问题盖住了。

解决方案是发布前做一次真实安装。把 `npm pack` 的产物装进空目录，跑一次 `--help` 或一次 import，再跑一次 `tsc --noEmit`。本次实测中，这一步直接暴露了 hooks 包缺声明导致的 TS7016。

**难点三：`files` 字段与 `outDir` 不一致，但包还能跑。** Hooks 包的 `files: ["build"]`，产物在 `es`，直觉判断是发空包。实测 2 个文件 1003 字节，且能正常 import，因为 npm 强制保留 main 指向的文件，而 tsup 默认把本地模块打进单入口。

这个反直觉的结果带来一条更实用的判据：**不要用文件数判断发布是否完整，用「消费者需要的每一类文件是否都在」判断**。运行时文件在、类型文件不在，照样是残缺的包。解决方案是给两个包配同一份发布检查清单：main 可达、types 可达、d.ts 数量大于 0、CSS 数量符合预期。

**难点四：出口收敛让公开面失控。** `export *` 把 `darken`、`lighten`、`toRgba` 一起推到了顶层。它们本来是内部工具，现在成了公开 API。将来若想把整数混色改成浮点混色（这会改变输出字符串），就得考虑兼容性。

解决方案是分层导出：顶层只 `export type` 与组件，工具函数走子路径。这需要 `exports` 字段配合。在当前只有 `main/module/types` 三字段的配置下，做不到子路径隔离，这是结构上的天花板。

## 面试考点精讲

### 题目1：一个组件库要不要把主题层拆成独立包，你的判断依据是什么

【标准答案】

拆不拆的核心判据是**演进节奏是否独立**，不是代码量大小。具体可以拆成三步判断。

① 看版本耦合度。如果主题类型每改一次，UI 包必须同步发版，两者版本号永远一起动，那么独立发包只会增加协调成本。本仓库的主题类型是一个空接口 `AcmeTheme`，覆盖类型是它的 Partial，改动的可能性与组件完全同步，因此留在 UI 包内部、用一条 re-export 暴露是合理选择。

② 看消费场景是否真的分离。独立包的价值在于「有人只要 A 不要 B」。如果确实存在只想要主题、不想要组件的使用者（比如另一个产品线要复用设计令牌），拆包能让他们少装几百 KB；如果所有使用者都整套安装，拆包只是把一次安装变成两次。判断方法很朴素：数一下 `import` 语句里单独引主题的次数。

③ 看边界能不能守住。拆成包意味着要维护自己的 peerDependencies、自己的 tsup 配置、自己的发布流程。本仓库的 core 只有 8 个源文件，拆出去要新增一份构建配置与一份声明产物，收益小于成本。反过来，如果 core 里有大量纯函数（颜色计算、主题解析、响应式断点），它们对 React 没有依赖，拆出去还能被 Vue 或原生项目复用，那就值得拆。

落到操作上：先按目录分层，用 lint 规则禁止反向依赖，跑一段时间看有没有人真的只引其中一层；有真实需求再升格成包，此时迁移成本只有一次 `package.json` 拆分。反过来先拆包再发现没人单独用，回退成本高得多，因为外部使用者已经写下了两个包名。

【场景延伸】

- 设计系统团队同时维护 Web 与小程序两套实现，主题令牌完全一致。这时应把令牌与颜色算法拆成零依赖的 tokens 包，Web 与小程序各自依赖它，而不是把整个 core 拆出去。
- 某产品线只想用主题 Provider 包住自己的组件，不引入这套 Button。若 core 不独立，它必须装整个 UI 包并接受 595 行全局 CSS 的副作用；这时拆包或用子路径导出都能解决，后者成本更低。
- 团队只有三个人，组件库月发版一次。任何拆包都会把一次发版变成两到三次，此时应该压住拆包冲动，用目录分层加 lint 约束替代。

【追问】

- 问：拆包之后 peerDependencies 该怎么写，React 要不要在每个包里都声明？答：要，每个对外暴露 React 组件的包都必须声明 react 为 peerDependency，且版本范围一致。声明成 dependency 会导致宿主出现两份 React，触发 Invalid hook call；范围不一致会导致解析出两个副本。
- 问：core 不拆包，怎么防止它被组件反向污染？答：用 lint 的 import 规则做层级约束，比如禁止 `core/**` import `components/**`，并在 CI 里跑依赖图扫描，跨层边超出白名单就失败。约定写进文档没人看，写进流水线才会生效。
- 问：如果发现主题层确实需要独立发版，迁移步骤是什么？答：先建空包并从 UI 包 re-export 过去，保持双入口并存一个版本；再把 UI 包内部引用改到新包；最后删掉旧入口。整个过程对外只暴露一次新增，不产生 breaking change。

【易错】

最常见的错是把「目录分层」和「包分层」混为一谈，看到三个目录就以为有三个包，于是按三个包的方式去配 peerDependencies，结果多声明了一个不存在的依赖。第二个错是只按代码量判断，觉得 core 只有 8 个文件就不值得拆，忽略了「零 React 依赖可被其他框架复用」这个价值点。第三个错是拆包后忘记把 UI 包里的相对引用改成包名引用，导致同一份代码被复制进两个包，体积翻倍且状态不共享。

### 题目2：barrel 文件会不会影响 tree-shaking，怎么在不放弃入口收敛的前提下减小体积

【标准答案】

会，而且影响方式比多数人想的更隐蔽。要分三层看。

① 静态层。`export *` 本身不产生运行时代码，但它把模块图的入边变粗。打包器从使用者的一行 import 出发，看到的是整个 barrel，再沿着 barrel 看到它下面所有模块。能不能剪掉，取决于每个被牵连的模块能否被证明无副作用。纯函数模块通常可以，带顶层执行的模块不行。

② 副作用层。本仓库有两个典型副作用点：`AcmeProvider.tsx` 顶部 `import '../ThemeProvider/global.css'`，以及 styled-components 在模块求值时创建组件。CSS 导入在任何打包器眼里都是副作用，只要这一条 import 链被保留，595 行样式就会进产物，哪怕使用者只想要一个类型。

③ 产物层。`splitting: false` 加单入口，意味着所有组件最终落在一个文件里。使用者只 import 一个 Button，产物里仍然带着 Provider 与主题工具。这一层靠 barrel 优化解决不了，只能改产物形态。

对应的解法有三条，按成本从低到高：

第一，在 `package.json` 里声明 `sideEffects`，把纯模块标成无副作用，只保留 `*.css` 与入口文件为有副作用。这是性价比最高的一步，通常能立刻让未被引用的组件被摇掉。

第二，把 CSS 导入从组件模块里挪出来，交给使用者在应用入口显式引入。组件库不该在模块求值时偷偷注入全局样式，这既是摇树问题，也是样式优先级问题的根源。

第三，改多入口产物，配合 `exports` 字段的子路径导出，让使用者能 `import { Button } from '@acme/ui/button'`。这一步会牺牲一部分入口收敛的便利，换来精确的依赖面。

判断做到哪一步，用真实产物对比而不是猜。方法是固定一个只引 Button 的消费者，分别用三种配置打包，比较产物字节数。如果三种配置的差值小于 5 KB，说明这个库的体量还没大到需要精细治理，优先把类型与发布链路修对。

【场景延伸】

- 一个内部中台项目引了组件库的 Button 与 Table，产物从 180 KB 涨到 640 KB。查下来是 barrel 把整个图表模块带进来了，而图表模块顶部执行了 echarts 的注册。加 `sideEffects: ["*.css"]` 并把注册挪进组件内部后，产物回到 210 KB。
- 组件库同时给 SSR 应用使用，CSS 在模块求值时注入会导致服务端渲染阶段拿不到样式。此时必须改成显式引入 CSS 或用 CSS-in-JS 的服务端收集方案，这与摇树是同一个根因的两个症状。
- 团队用 Vite 开发，`optimizeDeps` 预构建把整个 barrel 打成一个 chunk，改一个组件会整块失效。改成子路径导出后，预构建粒度变细，热更新范围随之缩小。

【追问】

- 问：`export *` 和具名 `export {}` 在摇树上有没有区别？答：对现代打包器几乎没有区别，两者都能被静态分析。真正的差别在 API 治理：具名导出是一份显式清单，新增符号必须改文件；星号导出会让任意新增文件自动成为公开 API。所以选择依据是可维护性，不是体积。
- 问：只在 `package.json` 里写 `sideEffects: false` 会有什么风险？答：如果包里真的有顶层副作用（注册全局样式、patch 原型、初始化单例），标成 false 会让打包器在只引类型时把整个模块删掉，运行时功能丢失且不报错。安全做法是数组形式，只把确定无副作用的路径列进去。
- 问：怎么快速判断某个模块是不是被打进了产物？答：在产物里搜该模块独有的字符串常量（比如特定的错误文案或类名前缀），或者用打包器的 stats 输出看模块列表。比看体积差值更准，因为压缩会让体积差值失真。

【易错】

把 barrel 当成纯粹的组织手段，忽略它对依赖面的影响，是第一个错。第二个错是看到包体积大就直接上 `sideEffects: false`，把带副作用的模块一起摇掉，症状是样式丢失或功能静默失效，而且只在生产构建出现。第三个错是只优化 barrel 不改产物形态，反复调整导出顺序，实际对体积毫无影响，因为瓶颈在单入口与 CSS 副作用上。

### 题目3：如何用工程手段保证三层包结构的依赖方向不被破坏

【标准答案】

靠文档和口头约定一定会退化，必须让违规在提交时就失败。可分四道闸。

① 静态扫描闸。写一个几十行的脚本，抽取所有 `import ... from` 与 `export ... from` 的模块说明符，解析成文件路径，构建有向图，做三色标记找环。本次对 26 个文件、43 条边的扫描结果为 0 环，这个结果可以固化成基线：以后环数大于 0 就失败。脚本不需要任何依赖，node 内置模块足够。

② 层级白名单闸。在同一个脚本里统计跨包边，只允许 `ui -> hooks` 一条。白名单写成配置，出现第二条就报错，并在报错信息里打印违规文件与行号。这一条比环检测更早生效，因为环往往要积累几个版本才形成。

③ lint 规则闸。用 eslint 的 `no-restricted-imports` 按目录配置，比如在 `core/**` 下禁止 `../components/**`。lint 的好处是编辑器里就能看见红线，反馈比 CI 快一个数量级。缺点是只能约束显式路径，对包别名需要额外配置。

④ 发布闸。每次发版前在空目录安装自己打的包，跑一次 `tsc --noEmit` 与一次最小运行时用例。本次实测正是靠这一步发现了 hooks 包缺声明导致的 TS7016：运行时 import 成功，类型检查失败。两个检查缺一不可。

四道闸的分工是：lint 管人，扫描管结构，发布闸管产物。三者覆盖的时间点不同，lint 在写代码时，扫描在提交时，发布闸在发包前。任何一道缺失，问题都会推迟到更贵的位置暴露。

补充一个实践细节：把扫描脚本的输入定义成「源文件集合」而不是「目录」，这样新增包时只需在配置里加一行，不会因为忘记改脚本而漏扫。输出建议同时给机器与人看：机器读 JSON，人读一张按包聚合的边数表。

【场景延伸】

- 仓库从两个包扩到六个包，环形依赖开始出现，表现为某个包在 CI 里偶发构建失败。加环检测后定位到两个包互相引用类型，改成把共享类型下沉到 types 包后消失。
- 团队用 TypeScript 的 path alias 做跨包引用，lint 的 `no-restricted-imports` 拦不住别名。此时必须让扫描脚本识别 alias 映射，否则白名单形同虚设。
- 组件库被外部团队使用后发现装了两份 React，排查方向是依赖声明而不是代码结构。这类问题扫描脚本查不出来，只能靠发布闸里的「安装后检查 node_modules 里 react 的份数」。

【追问】

- 问：环检测为什么用三色标记而不是简单的深度优先加 visited 集合？答：visited 只能判断可达，无法区分「在栈上」与「已完成」。三色标记里状态 1 表示当前递归栈上的节点，遇到状态 1 的邻居才说明找到了回边，此时从栈里截取才是真实的环路径，便于定位。
- 问：扫描脚本用正则抽 import 可靠吗？答：对本仓库足够，因为代码风格统一、没有动态 import 拼接。若要更稳，用 TypeScript 编译器 API 拿 AST，代价是引入依赖与启动开销。判据是仓库里有没有 `require` 拼接或变量路径，有就必须上 AST。
- 问：白名单里允许 `ui -> hooks`，但 hooks 将来要引 UI 的类型怎么办？答：把共享类型下沉到独立的 types 层，或者用 `import type` 并确保产物里被擦除。后者仍有风险，因为类型依赖也会进构建图，推荐前者。

【易错】

第一个错是把扫描脚本写成一次性任务，跑完就扔，没有进 CI，下一批人立刻把方向改乱。第二个错是只查环不查跨层，环是结果，跨层是原因，等到成环已经积累了很多违规边。第三个错是忽略包别名，脚本把 `@acme/hooks` 当成外部依赖跳过，统计出的跨包边为 0，误以为结构干净。第四个错是把 lint 当成唯一防线，而 lint 对动态路径与别名都无能为力。

## 参考文档

- React 官方文档关于 Context 的用法与陷阱：https://react.dev/reference/react/useContext
- pnpm 工作区协议与 workspace 语义：https://pnpm.io/workspaces
- Node.js 关于 package.json 中 main 与 exports 的解析规则：https://nodejs.org/api/packages.html
- npm 关于 files 字段与打包内容的说明：https://docs.npmjs.com/cli/v10/configuring-npm/package-json
- tsup 配置项与 dts 生成：https://tsup.egoist.dev/
- TypeScript 关于 TS7016 与声明文件的说明：https://www.typescriptlang.org/tsconfig#noImplicitAny
- ESLint 的 no-restricted-imports 规则：https://eslint.org/docs/latest/rules/no-restricted-imports

## 总结

三层包结构的价值不在目录好看，而在把三类变更隔离开：组件变、装配变、行为变，各自的影响半径可计算。这个仓库把方向定对了（ui 依赖 hooks，core 不反向依赖），把出口收敛住了（9 个 barrel 压成 2 个包名入口），但在声明层掉了链子：peerDependencies 里塞了 workspace 协议，files 指向了不存在的目录，结果发布出去的 hooks 包只有 2 个文件、没有一份声明，TypeScript 使用者一律 TS7016。

三个可以直接拿走的东西：第一，用「有没有自己的 package.json」数包，别用目录数；第二，出口收敛管的是 API 面，不是依赖面，想减体积得靠 sideEffects 与多入口；第三，依赖方向必须由脚本守住，26 个文件 43 条边 0 个环这个结果，只有能重复跑出来才算数。
