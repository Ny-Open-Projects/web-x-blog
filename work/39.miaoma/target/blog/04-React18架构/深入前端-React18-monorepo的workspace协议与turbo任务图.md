# 深入前端: React18-monorepo 的 workspace 协议与 turbo 任务图

> 组件库一旦拆成多个包，第一件要解决的事不是写组件，而是让这些包互相找得到、一起构建得动。workspace 协议负责「找得到」，turbo 任务图负责「构建得动」。前者决定依赖是软链接还是线上包，后者决定 hooks → ui → website/demos 三段链路里一次改动最多脏三个下游、第二次能不能直接命中缓存。

## 纲要

- 从多仓到单仓：拆分动机与代价
  - 包的边界怎么划
  - 单仓带来的三个新问题
- workspace 协议：让本地包互相可见
  - `pnpm-workspace.yaml` 的 `packages` 通配
  - `workspace:*` 与它的三个变体
  - 软链接结构：为什么改一行代码另一个包立刻生效
  - `peerDependencies` 里写 workspace 协议的真实后果
- turbo 任务图：把脚本排成有向无环图
  - `tasks` 与 `dependsOn` 的 `^` 前缀
  - `outputs` 决定缓存存什么
  - `persistent` 与 `cache: false` 的分工
  - 任务哈希：缓存命中的判定依据
- 常用过滤命令与发布链路
  - `--filter` 的上游与下游
  - `pnpm publish` 如何替换 `workspace:*`
- 真实仓库里的四处易错点（第四处为正确示范的对照）
- 项目难点与解决方案
- 面试考点精讲
- API 速览 / Demo 简单示例 / 参考文档 / 总结

## 从多仓到单仓

一个 React 组件库最自然的物理结构是三个包：`ui` 放组件，`hooks` 放与组件配套的 Hook，`apps` 下放调试站点与示例。这三个包的关系不是并列的，`ui` 依赖 `hooks`，调试站点依赖 `ui`。如果每层都开一个 Git 仓库，改一个 Hook 的签名，要经历这样一条链路：在 `hooks` 仓库改代码、提交、发版、回到 `ui` 仓库升版本号、改调用、提交、发版、再到站点仓库升版本。一次改动三次发版，中间任何一步版本号写错，本地都跑不起来。

单仓把这条链路压成一次提交。代价是三个新问题同时出现。第一，包之间怎么引用，写版本号就只能用已发布的包，写相对路径又会把打包器的解析规则搞乱。第二，构建顺序怎么保证，`hooks` 没编译完 `ui` 去构建，拿到的是上一次的产物或者干脆报错。第三，检查怎么只跑改动部分，全仓 lint 在包数量上来之后会从几秒变成几分钟。

workspace 协议解决第一个，任务图解决第二个，`lint-staged` 与 turbo 的缓存一起解决第三个。

| 维度 | 多仓 | 单仓加 workspace |
|---|---|---|
| 跨包改动 | 每个包各发一次版 | 一次提交，所有包同版本演进 |
| 依赖来源 |  registry 上的已发布版本 | 本地目录软链接，改完立刻生效 |
| 构建顺序 | 人肉按 README 里的顺序执行 | 由 `dependsOn` 声明，工具拓扑排序 |
| 版本对齐 | 每个包各自升级，容易错位 | 统一版本号或统一变更集 |
| 权限边界 | 仓库级权限，天然隔离 | 需要 CODEOWNERS 兜底 |
| CI 成本 | 每个仓各跑一份 | 需要缓存与过滤，否则全量重跑 |

## workspace 协议：让本地包互相可见

声明一个仓库是 monorepo，不需要任何工具，只需要在根目录放一个 `pnpm-workspace.yaml`。文件存在本身就是一个信号：从这一层往下，`packages` 字段匹配到的目录都算工作区成员。

```yaml
# pnpm-workspace.yaml
packages:
  - 'apps/*'
  - 'packages/*'
```

`apps/*` 与 `packages/*` 都是单层通配，只匹配一层目录。这一点常被误解成递归，实际上 `packages/ui/components` 不会被匹配到。要匹配多层必须写 `packages/**`，但组件库通常不需要，因为每一层子目录都应该有自己的 `package.json` 才算一个包。

被匹配到只是候选，真正被认成包还需要目录里有 `package.json`。仓库里曾经出现过 `packages/core` 目录存在、里面却是空的，结果 `pnpm --filter ./packages/core build` 直接报找不到项目。目录在、文件不在，通配符不会替你补。

包被认出来之后，包之间的依赖怎么写才是关键。写 `"@ui-kit/hooks": "1.0.0"`，pnpm 去 registry 找这个版本；写 `"@ui-kit/hooks": "workspace:*"`，pnpm 在本仓库里找同名包，找到就建软链接，找不到就报错。

| 写法 | 解析结果 | 适用场景 |
|---|---|---|
| `workspace:*` | 链接到本地包，发布时替换成精确版本 | 内部包互相依赖的默认选择 |
| `workspace:^` | 链接到本地包，发布时替换成插入符范围 | 希望下游自动接受补丁与小版本 |
| `workspace:~` | 链接到本地包，发布时替换成波浪号范围 | 只接受补丁级更新 |
| `1.2.3` | 从 registry 安装已发布版本 | 引用外部包，或刻意锁定旧版本 |
| `link:../hooks` | 指向相对路径的符号链接，绕过包名解析 | 临时联调，不推荐入库 |

软链接带来的直接体验是「改完立刻生效」。`packages/ui/node_modules/@ui-kit/hooks` 是一个指向 `packages/hooks` 的符号链接，`hooks` 的 `main` 字段指向 `es/index.js`，所以 `ui` 里 `import { useDisclosure } from '@ui-kit/hooks'` 读到的就是 `hooks` 上一次构建出来的 `es` 目录。注意这里有个隐含前提：`hooks` 必须先构建过。软链接只解决路径，不解决产物。这也是为什么纯 `tsc` 项目在 monorepo 里经常出现「类型能跳转、运行时报模块不存在」，类型走的是 `types` 字段指向的 `.d.ts`，运行时走的是 `main`，两者可以不同步。

`peerDependencies` 里写 workspace 协议是最容易踩的一处。真实仓库里 `packages/ui` 就这么写：

```json
{
  "name": "@ui-kit/ui",
  "peerDependencies": {
    "react": "18.2.0",
    "styled-components": "6.1.11",
    "@ui-kit/hooks": "workspace:*"
  }
}
```

`peerDependencies` 的语义是「我不安装，由使用方提供」。把它写成 `workspace:*` 之后，pnpm 会尝试在安装阶段解析这个 peer，本地有同名包就链接，发布时替换成版本号。问题出在使用方：`apps/website` 的 `dependencies` 里确实写了 `"@ui-kit/ui": "workspace:*"`，但没有显式声明 `@ui-kit/hooks`，于是 peer 只能由 pnpm 自动安装一份满足条件的版本。自动安装的版本与 workspace 里的版本一旦不一致，就会出现两个 Hook 实例，`useContext` 拿到的值互相看不见，表现为「Provider 明明包了，子组件读到 null」。

治本办法是把 `@ui-kit/hooks` 从 `peerDependencies` 挪到 `dependencies`，因为它不是使用方必须提供的外部运行时，而是组件库自己的内部依赖。真正该放 peer 的只有 `react` 与 `styled-components` 这类必须与宿主共用同一份实例的库。

## turbo 任务图：把脚本排成有向无环图

有了包之间的链接，还需要知道「先构建谁」。`turbo run build` 读根目录 `turbo.json`，把每个包的 `build` 脚本当成图上的一个节点，按 `dependsOn` 连边，然后拓扑排序并行执行。

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "test": {
      "outputs": ["coverage/**"],
      "dependsOn": ["build"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "release": {
      "dependsOn": ["^build"]
    }
  }
}
```

`dependsOn` 里的 `^` 是整份配置里最重要的一个字符。`"^build"` 表示「我依赖的那些包的 build 先跑完」，不带 `^` 的 `"build"` 表示「同一个包自己的 build 先跑完」。前者是跨包依赖，后者是同包内的脚本顺序。两者搞混会得到两种不同的报错：① 在 `build` 配置里写不带 `^` 的 `"build"` 等于让 `build` 依赖自己，turbo 报的是这个自环；② 如果看到「`hooks` 的构建被 `ui` 触发」这种反向依赖，那是 `package.json` 里依赖方向写反造成的反向边，跟 `^` 无关，要修的是 `dependencies` 声明。

`test` 写的是 `"dependsOn": ["build"]`，没有 `^`，意思是同一个包的 `test` 必须等同一个包的 `build` 完成。这在组件库里是对的：测试跑的是构建产物，产物没出来测试没意义。如果写成 `^build`，就变成「依赖包的 build 完成即可」，自己的 build 反而可能没跑，测试读到旧产物。

`outputs` 决定缓存里存什么。`build` 写 `dist/**`，turbo 在任务成功后把这些文件打进缓存条目，下次哈希命中时直接解包，不执行脚本。这里有两个高频事故。

第一个是 `outputs` 与实际产物目录不一致。`packages/ui` 的 `package.json` 里 `main` 写的是 `es/index.js`，`files` 写的是 `["es"]`，而 `turbo.json` 只声明了 `dist/**`。结果是缓存条目里没有 `es` 目录，命中缓存后构建被跳过，产物却不存在，`ui` 的引用方在 CI 上直接报模块找不到，本地因为上次的产物还在而完全复现不出来。正确写法是把 `outputs` 改成 `["es/**"]`，或者把构建配置统一到 `dist`。

第二个是 `outputs` 漏了类型声明。`tsup` 默认同时产出 `.js` 与 `.d.ts`，如果只写 `["es/**/*.js"]`，缓存里就没有 `.d.ts`，命中缓存后类型检查必挂。用目录级通配 `es/**` 最稳。

`dev` 的两个字段是一对。`persistent: true` 告诉 turbo 这个任务不会自己结束，是长期运行的进程，调度时不能等它返回，也不能并行开第二份。`cache: false` 告诉它不要进缓存，因为开发服务器的输出是随源码实时变化的，缓存一份没有意义，解包反而会覆盖正在写入的文件。两个字段缺一个都会出问题：只写 `persistent` 不写 `cache: false`，turbo 会尝试给一个永不退出的任务做缓存，日志里会看到任务一直挂着；只写 `cache: false` 不写 `persistent`，turbo 会以为它很快结束，后面的任务提前启动，端口冲突。

任务哈希是缓存的判定依据，由四部分组成：包的源文件内容、任务配置本身、环境变量白名单、依赖包的任务哈希。这意味着改一行 `hooks` 的代码，`hooks` 的 `build` 哈希变了，`ui` 的 `build` 因为依赖哈希变了也跟着失效，而 `website` 如果只依赖 `ui` 的产物，它的哈希同样会变。这条链叫作哈希传播，它保证「该重跑的绝不跳过」，代价是「链条越长，一处改动失效的面越大」。

```mermaid
flowchart LR
    subgraph 源包
        H["hooks: build"]
        U["ui: build"]
    end
    subgraph 应用
        W["website: build"]
        D["demos: build"]
    end
    H -->|"^build"| U
    U -->|"^build"| W
    U -->|"^build"| D
    U -->|"dependsOn build"| T["ui: test"]
    T -->|"coverage/**"| C1["缓存条目"]
    U -->|"es/**"| C2["缓存条目"]
    H -->|"es/**"| C3["缓存条目"]
```

图里 `U` 是唯一的汇聚点。`hooks` 只影响 `ui`，`ui` 影响两个应用。这也是为什么组件库要把稳定逻辑尽量往下压：放在 `hooks` 里的改动只让 `ui` 与两个应用失效，放在 `ui` 里则一样，但放在应用里就只影响自己，看似更省，实际上把可复用逻辑留在了不可复用的位置。

## 常用过滤命令与发布链路

全量构建在包数量少时还能忍，包一多就必须只跑一部分。turbo 的 `--filter` 支持前后缀语法，含义与「依赖方向」严格对应。

```bash
# 只构建 ui 以及它依赖的包（上游）
turbo run build --filter=@ui-kit/ui...

# 只构建 ui 以及依赖它的包（下游）
turbo run build --filter=...@ui-kit/ui

# 按目录过滤
turbo run build --filter=./packages/*

# 只跑自上次提交以来受影响的包
turbo run build --filter="...[HEAD^1]"
```

`@ui-kit/ui...` 后面的三个点表示「及其依赖」，`...@ui-kit/ui` 前面的三个点表示「及其依赖者」。记法可以这样理解：点靠近谁，就往谁的方向展开。CI 上常用的是第三种与第四种组合，先按变更集筛出受影响的包，再让 turbo 补齐依赖，这样既不会漏构建，也不会全量重跑。

发布链路上有一个容易被忽略的替换动作。`release` 脚本写的是 `pnpm build && npm publish`，而 `package.json` 里依赖写的是 `workspace:*`。直接 `npm publish` 会把 `workspace:*` 原样发到 registry，安装方解析不了这个协议，装包直接失败。`pnpm publish` 会在打包前把 `workspace:*` 替换成当前版本号，`workspace:^` 替换成 `^1.2.3`。这就是为什么用 pnpm 的工作区，发布必须走 `pnpm publish` 而不是 `npm publish`。

`turbo run release` 里 `release` 的 `dependsOn` 是 `["^build"]`，确保依赖包都构建完成再发。但这里有个真实的坑：`^build` 只保证依赖包的 `build` 跑完，不保证依赖包已经发布。如果 `hooks` 是 0.0.1 而 `ui` 是 0.0.2，先发 `ui` 会因为 registry 上没有 `hooks@0.0.1` 而失败。组件库统一版本号是最省事的解法，所有包共用同一个版本，发布时按拓扑顺序一次性发完。

## 真实仓库里的四处易错点（第四处为正确示范的对照）

第一处是 `packages/core` 空目录。结构文档里写着 core 放核心代码，实际仓库里这个目录建了但没有 `package.json`，也不是任何可编译源码的所在地。它既不会被 workspace 认成包，也不会被 turbo 当成节点，团队新人照着文档去 `packages/core` 找东西会一无所获。要么补齐，要么删掉，不要让一个空目录长期挂在结构图里。

第二处是 `outputs` 与产物目录不一致，前面已经展开。这类问题的隐蔽性在于本地永远不复现，只有干净 clone 的 CI 才会暴露。

第三处是 `peerDependencies` 里放了内部包，导致重复实例。表现是 Context 读不到、Hook 状态不同步，排查时容易往组件逻辑上找，实际是依赖解析问题。

第四处是 `dev` 任务的 `cache` 与 `persistent` 只配了一个的常见抄写错误。仓库里 `dev` 两个都配了，属于正确示范；对照来看，很多项目抄配置时只抄了 `persistent: true`，turbo 会尝试给一个永不退出的任务做缓存，日志里会看到任务一直挂着。

## 项目难点与解决方案

### 难点一：CI 上构建产物缺失，本地却完全正常

**现状**：本地 `pnpm build` 后一切正常，推到 CI 后 `website` 构建报找不到 `@ui-kit/ui` 的入口文件，重跑一次有时又能过。

**原因**：`turbo.json` 的 `build.outputs` 只写了 `dist/**`，而 `ui` 的真实产物在 `es/`。第一次 CI 跑成功是因为缓存为空、真的执行了构建；第二次命中了「成功但没存产物」的缓存条目，任务被跳过，`es` 目录不存在。本地之所以正常，是因为开发者机器上残留着上一次的产物。

**解法**：把 `outputs` 改成与 `main`、`module`、`types` 三者一致的目录通配，`ui` 与 `hooks` 都是 `es/**`。改完必须清一次缓存 `turbo run build --force` 或删 `.turbo` 目录，否则旧的错误缓存条目仍然会被命中。同时给 CI 加一步「构建后校验入口文件存在」，让这类问题在下一次就炸出来，而不是等到发布。

### 难点二：两个包各有一份 Hook 实例，Context 读不到

**现状**：`ui` 里的组件用 `useContext` 读主题，`website` 里明明包了 `ThemeProvider`，组件里拿到的却是默认值。

**原因**：`@ui-kit/hooks` 被写在 `peerDependencies` 里，`website` 没有显式声明，pnpm 自动装了一份满足范围的版本。于是 `ui` 内部引用的是软链接到工作区的那份，宿主环境里跑的是 registry 那份，两份模块各自的模块级变量互不相通，`createContext` 创建的是两个不同的 Context 对象。

**解法**：把内部包从 `peerDependencies` 移到 `dependencies`，让 pnpm 保证整个依赖图里只有一份。只把必须与宿主共享实例的库留在 peer 里，例如 `react`、`react-dom`、`styled-components`。改完用 `pnpm why @ui-kit/hooks` 确认只有一个来源，再用 `pnpm dedupe` 清理残留。

### 难点三：改了底层包，全仓六个包一起重构建

**现状**：只改了 `hooks` 里一个工具函数的注释，CI 上 `ui`、`website`、`demos` 全部重新构建，流水线从三分钟涨到九分钟。

**原因**：哈希传播把依赖链上所有节点都标脏了，而 `website` 的构建本身很贵，`dumi` 要编译整个文档站。注释改动不影响产物，但哈希只看文件内容，无法区分「改了注释」与「改了逻辑」。

**解法**：分层处理。其一，把纯文档与示例的构建从 `build` 里拆出去，`website` 单独一个 `docs` 任务，只在需要部署时跑。其二，给 turbo 开远程缓存，同一份哈希在本地与 CI 之间共享，开发者本地跑过一次，CI 直接命中。其三，用 `--filter` 在 PR 阶段只跑受影响的包，主干合并时再全量。三者叠加，注释级改动的耗时可以压回一分钟量级。

## 面试考点精讲

### 题目1：monorepo 里 workspace 协议解决了什么问题，它和软链接是什么关系？

**【标准答案】**
> 它解决的是「本地包按什么规则互相解析」的问题，本质是把依赖解析从 registry 切到工作区目录，落地形式就是软链接。

① **解析规则的切换**：普通依赖写版本号，包管理器去 registry 下载 tarball 解包；写 `workspace:*`，包管理器在本仓库的 `packages` 通配结果里找同名 `name` 字段，找到就把该目录链接进 `node_modules`，找不到直接报错。这一步发生在安装阶段，不是运行阶段。

② **链接的具体形态**：pnpm 在 `packages/ui/node_modules/@ui-kit/hooks` 建一个符号链接指向 `packages/hooks`，解析模块时顺着链接读到 `package.json` 的 `main` 或 `exports`。所以它解决的是「路径从哪来」，不解决「产物从哪来」，产物仍然要靠构建。

③ **发布时的替换**：`workspace:*` 不能原样进 registry，`pnpm publish` 会在打包前把它替换成当前版本号，`workspace:^` 替换成插入符范围。用 `npm publish` 会把这个协议原样发出去，安装方直接解析失败。

④ **为什么不是相对路径**：相对路径 `../hooks` 能跑，但绕过了包名解析，打包器的 `exports` 条件、类型声明、子路径导入全部失效，而且一旦目录层级调整，所有引用都要改。workspace 协议保留了包名的全部语义，只把「去哪找」换成了本地。

**【机制串联】**
`pnpm-workspace.yaml` 声明成员 → 安装阶段扫描每个 `package.json` 的 `name` → 遇到 `workspace:*` 建软链接 → 运行时按包名解析到本地目录 → 发布时替换为版本号。

**【场景延伸】**
- 面试官问如果团队用 npm 而不是 pnpm，workspace 怎么写。答：npm 7 以上支持 `workspaces` 字段写在根 `package.json` 里，用 `"*"` 或 `"^1.0.0"` 引用，语义接近但没有独立的协议前缀，替换行为也不同。
- 面试官问 workspace 里的包能不能单独发布。答：能，`pnpm --filter @ui-kit/hooks publish` 单独发，但要注意依赖它的包在 registry 上是否已有可用版本。
- 面试官问软链接在 Docker 构建里会不会出问题。答：会，多阶段构建时如果只拷贝 `packages/ui` 而不拷贝 `packages/hooks`，链接会指向不存在的目录，必须在安装阶段保留完整工作区结构。

**【追问】**
- 两个包互相依赖会怎样？答：pnpm 会报循环依赖并拒绝安装，必须抽出一个更底层的包打破环。
- `workspace:*` 和 `workspace:^` 发布后差别在哪？答：前者写死精确版本，后者写成 `^x.y.z`，下游能自动接受小版本升级。
- 为什么类型能跳转但运行时报模块不存在？答：类型走 `types` 字段指向的 `.d.ts`，运行时走 `main` 指向的产物，软链接只保证路径存在，产物要靠构建生成。

**【易错】** 以为 `workspace:*` 会自动触发依赖包的构建，实际上它只建链接，产物要等 `turbo run build` 按图跑完才有。

### 题目2：turbo 的 dependsOn 里带 ^ 和不带 ^ 有什么区别？

**【标准答案】**
> 带 `^` 是跨包依赖，指「我依赖的那些包的同名任务先跑」；不带 `^` 是同包依赖，指「我自己这个包的另一个任务先跑」。

① **符号含义**：`"build": { "dependsOn": ["^build"] }` 里的 `^` 在 turbo 的语义中表示上游包，即当前包 `dependencies` 与 `devDependencies` 里声明的那些工作区包。所以 `ui` 的 `build` 会等 `hooks` 的 `build` 完成。

② **同包顺序**：`"test": { "dependsOn": ["build"] }` 没有 `^`，表示同一个包内 `test` 依赖 `build`。组件库里测试跑的是构建产物，必须等自己的产物出来，写成 `^build` 就只等依赖包，自己的产物可能还是旧的。

③ **成环风险**：如果 `hooks` 的某个任务反过来写 `^build` 而 `ui` 又在 `hooks` 的依赖里，图里就出现环，turbo 会直接报循环依赖并终止。跨包依赖只能沿着 `dependencies` 的方向单向流动。

④ **取舍**：全用 `^build` 最省事，但会让「同包内必须先构建再测试」这条约束丢失；全用 `build` 则跨包顺序丢失，出现读到旧产物。正确做法是按任务性质分开声明，构建类任务用 `^`，校验类任务用同包依赖，必要时两者叠加。

**【机制串联】**
读 `turbo.json` → 为每个包的每个脚本建节点 → 按 `dependsOn` 连边 → 拓扑排序 → 无依赖的节点并行执行 → 每个节点完成后唤醒下游。

**【场景延伸】**
- 面试官问 `turbo run build test` 一次跑两个任务会怎样。答：两个任务各自建图，`test` 会因为 `dependsOn: ["build"]` 复用已经跑完的 `build` 结果，不会重复执行。
- 面试官问如果某个包没有 `build` 脚本会报错吗。答：不会，turbo 跳过该节点，但依赖它的包如果声明了 `^build` 会拿到空结果，需要在 CI 里单独校验产物。
- 面试官问怎么只跑某一条链路。答：用 `--filter=@ui-kit/ui...` 取该包及其上游，配合 `--dry=json` 先看执行计划。

**【追问】**
- 循环依赖 turbo 会怎么处理？答：直接报错退出，不会尝试打破环，必须人工调整依赖方向或抽公共包。
- `dependsOn` 能不能写通配？答：不能写任意通配，只能写具体任务名或带 `^` 前缀的任务名。
- 拓扑排序后并行度由什么决定？答：由图的入度决定，入度为零的节点同时开跑，上限受 `--concurrency` 限制。

**【易错】** 把同包顺序写成 `^build`，测试跑在旧产物上还以为通过了，发布后才发现行为与源码不一致。

### 题目3：turbo 的缓存命中是怎么判定的，outputs 配错会有什么后果？

**【标准答案】**
> 缓存键由文件内容哈希、任务配置、环境变量白名单、依赖任务哈希四部分算成，outputs 决定缓存里存什么，配错就会出现「命中缓存但产物缺失」。

① **哈希的四路输入**：源文件内容（受 `.gitignore` 与 `inputs` 影响）、任务自身的配置（`outputs`、`env`、`dependsOn`）、声明的环境变量、上游依赖任务的哈希。任何一路变化，本任务的键就变，缓存失效。

② **outputs 的作用**：任务成功后，turbo 按 `outputs` 的通配把这些文件打进缓存条目。命中时解包到原位并跳过脚本执行。所以 `outputs` 是「存什么」与「还什么」的同一个声明，写少了就还少了。

③ **配错的典型症状**：`ui` 真实产物在 `es/`，配置写 `dist/**`，本地因为残留产物能跑，干净环境的 CI 命中缓存后构建被跳过、`es` 不存在，报模块找不到。这类问题只在缓存命中路径上出现，本地清缓存反而正常，极难复现。

④ **取舍**：把所有产物目录都写进 `outputs` 会让缓存条目变大，上传下载变慢；写少了会丢产物。正确做法是按 `package.json` 的 `main`、`module`、`types` 三个字段反推目录，用目录级通配一次覆盖，不要用扩展名过滤。

**【机制串联】**
任务开始 → 计算四路哈希 → 查本地与远程缓存 → 命中则解包 `outputs` 并跳过执行 → 未命中则执行脚本 → 成功后按 `outputs` 打包上传。

**【场景延伸】**
- 面试官问缓存导致构建结果不对怎么排查。答：先 `--force` 绕过缓存复现，再看 `outputs` 与真实产物目录是否一致，最后检查 `env` 白名单是否漏了影响产物的变量。
- 面试官问环境变量为什么必须显式声明。答：turbo 默认不把环境变量算进哈希，未声明的变量变化不会让缓存失效，会出现「改了配置但产物不变」。
- 面试官问远程缓存怎么共享。答：配置 `TURBO_TOKEN` 与 `TURBO_TEAM`，本地与 CI 用同一个团队，哈希一致时直接复用对方的产物包。

**【追问】**
- 强制跳过缓存怎么做？答：`turbo run build --force`，会让所有任务忽略缓存重新执行。
- 只让某个任务不进缓存呢？答：在该任务的配置里写 `cache: false`，常用于 `dev` 这类长期运行的任务。
- 缓存条目太大怎么优化？答：缩小 `outputs` 到真正被消费的目录，排除 sourcemap 与临时文件，必要时拆分任务。

**【易错】** 只改 `outputs` 不清旧缓存，旧的错误条目仍在，问题看起来没修好，实际是命中了两天前那条脏缓存。

## API 速览

| 名称 | 位置 | 作用 |
|---|---|---|
| `pnpm-workspace.yaml` | 仓库根目录 | 声明工作区成员的通配规则 |
| `packages` | 同上 | 成员目录列表，支持 `apps/*` 这类单层通配 |
| `workspace:*` | 依赖字段 | 链接本地包，发布时替换为精确版本 |
| `workspace:^` | 依赖字段 | 链接本地包，发布时替换为插入符范围 |
| `turbo.json` | 仓库根目录 | 任务图与缓存策略的声明文件 |
| `tasks` | `turbo.json` | 以脚本名为键的任务配置集合 |
| `dependsOn` | 任务配置 | `^task` 跨包，`task` 同包 |
| `outputs` | 任务配置 | 缓存要保存与还原的文件通配 |
| `persistent` | 任务配置 | 标记长期运行任务，调度时不等待返回 |
| `cache` | 任务配置 | 设为 `false` 时该任务不进缓存 |
| `--filter` | 命令行 | 按包名或目录筛选执行范围，前后缀表示方向 |
| `--dry=json` | 命令行 | 打印执行计划而不真正执行 |

## Demo 简单示例

下面这份最小可运行结构包含两个包与一个应用，能直接验证「链接、拓扑构建、缓存命中」三件事。

```text
repo/
├── pnpm-workspace.yaml
├── package.json
├── turbo.json
├── packages/
│   ├── hooks/
│   │   ├── package.json
│   │   └── src/index.ts
│   └── ui/
│       ├── package.json
│       └── src/index.tsx
└── apps/
    └── site/
        └── package.json
```

根 `package.json` 只放脚本与 turbo 依赖，不放业务依赖：

```json
{
  "name": "ui-kit-workspace",
  "private": true,
  "packageManager": "pnpm@9.0.4",
  "scripts": {
    "build": "turbo run build",
    "dev": "turbo run dev",
    "clean": "turbo run clean && rm -rf node_modules"
  },
  "devDependencies": {
    "turbo": "2.0.6"
  }
}
```

`hooks` 声明产物与入口，`ui` 通过 workspace 协议引用它：

```json
{
  "name": "@ui-kit/hooks",
  "version": "0.1.0",
  "type": "module",
  "main": "es/index.js",
  "module": "es/index.js",
  "types": "es/index.d.ts",
  "files": ["es"],
  "scripts": {
    "build": "tsup src/index.ts --format esm --dts --out-dir es"
  },
  "peerDependencies": {
    "react": "18.2.0"
  }
}
```

```json
{
  "name": "@ui-kit/ui",
  "version": "0.1.0",
  "type": "module",
  "main": "es/index.js",
  "types": "es/index.d.ts",
  "scripts": {
    "build": "tsup src/index.tsx --format esm --dts --out-dir es"
  },
  "dependencies": {
    "@ui-kit/hooks": "workspace:*"
  },
  "peerDependencies": {
    "react": "18.2.0"
  }
}
```

把 `turbo.json` 的 `outputs` 改成 `es/**`，再执行三步验证：

```bash
pnpm install          # 观察 packages/ui/node_modules/@ui-kit/hooks 是符号链接
pnpm build            # 观察日志顺序：hooks 先，ui 后
pnpm build            # 第二次应全部命中缓存，耗时降到一秒内
```

第三行如果仍然全量执行，说明 `outputs` 与真实产物目录不一致，或者任务里有未声明的环境变量参与产物生成。这时用 `pnpm build --dry=json` 看哈希输入，比盲猜快得多。

## 参考文档

- [pnpm 官方文档：工作区](https://pnpm.io/workspaces)
- [pnpm 官方文档：workspace 协议](https://pnpm.io/package_json#dependenciesmetainjected)
- [Turborepo 官方文档：配置任务](https://turbo.build/repo/docs/reference/configuration)
- [Turborepo 官方文档：缓存](https://turbo.build/repo/docs/core-concepts/caching)
- [Turborepo 官方文档：过滤](https://turbo.build/repo/docs/reference/run#--filter-string)
- [npm 官方文档：peerDependencies](https://docs.npmjs.com/cli/v10/configuring-npm/package-json#peerdependencies)
- [Node.js 官方文档：模块解析算法](https://nodejs.org/api/modules.html#all-together)

## 总结

workspace 协议解决的是「本地包怎么互相找到」，落地形态是 `node_modules` 里的符号链接，配套规则是发布时把 `workspace:*` 替换成版本号。它不负责构建，产物要另外保证。

turbo 任务图解决的是「按什么顺序构建、能不能跳过」。`^` 决定跨包还是同包，`outputs` 决定缓存存什么，`persistent` 与 `cache` 决定长期任务不被当成一次性任务处理。

工程上最值得先立的三条规矩：内部包一律写 `workspace:*` 且放在 `dependencies`，除非它必须与宿主共享实例；`outputs` 必须与 `main`、`types` 指向的目录一致，改完清缓存；CI 上先按变更集过滤，再让 turbo 补依赖。三条立住，组件库的多包结构才不会在第三个月开始塌。
