# 深入前端-前端工程化-CLI 技术栈全景的三级进阶

## 纲要

一个脚手架看起来很小：五条命令、几百行代码、一个 bin 脚本。但它同时踩在四层技术上：Node 的模块系统、TypeScript 的类型与产物、Commander 的命令树、tsup 的打包策略。这四层里任何一层理解偏了，故障都会以「另一个层」的面目出现。

这一篇不做目录索引，而是按三级推进：先搭一个能跑起来的最小闭环，再看真实仓库怎么把这四层组合起来，最后给三条源码级判断标准，用来区分「会用」和「改得动」。

- 入门：四层各一个最小闭环，全部能在容器里跑通，讲清每层的边界在哪。
- 进阶：把这四层放回真实仓库，给一张能力矩阵，每格标出掌握标准、自检问题与实测锚点。
- 精通：三条判断标准，每条都指向具体文件与具体数字，用来检验是不是真的能改。
- 末尾给学习顺序图，标注哪些是前置、哪些可以跳过。

前置声明：本文的数字全部来自同一套容器实测，环境是 Node 20.20.2 的 Alpine 容器。各次测量环境不完全相同（有的在容器本地盘，有的在绑定挂载目录），差异会明确标出。

## 一、入门：四层各一个最小闭环

### 1.1 Node 层：模块、路径、退出码

最小闭环是一段能读到参数、能退出、退出码正确的代码：

```js
// step1/index.js
const argv = process.argv.slice(2)

if (argv.includes('--version')) {
    console.log('0.0.1')
    process.exit(0)
}

if (argv.length === 0) {
    console.error('missing command')
    process.exit(1)
}

console.log('run ' + argv[0])
```

三个概念要在这里定住。

`process.argv` 的前两项是 `node` 的绝对路径与脚本路径，真正的参数从下标 2 开始。这个偏移量写错一位，所有参数解析都会错位，而错位后的表现是「选项被当成命令」，报错信息指向别处。

`process.exitCode` 与 `process.exit()` 不等价。前者设完继续执行，后者立刻终止且可能丢掉未 flush 的输出。退出码的取值范围是 0 到 255，传入负数会被截断成无符号字节。实测过：`process.exit(-2)` 得到 254；而仓库里的 `close()` 会把负值映射成 127（沿用 shell 的 command not found 约定）。这两组数字的差异，是排查「为什么 CI 认为成功」的关键。

`__dirname` 与 `process.cwd()` 是两个不同的东西。前者是脚本所在目录，后者是执行命令时的工作目录。脚手架创建项目要用后者（用户的当前位置），读取模板要用前者（工具自己的位置）。混用会导致「在 A 目录跑正常、在 B 目录跑创建到错误位置」。

### 1.2 TypeScript 层：类型是契约，不是装饰

最小闭环是一个带窄化类型的函数：

```ts
type Framework = 'vue' | 'react' | 'vanilla'

const FRAMEWORKS = ['vue', 'react', 'vanilla'] as const

function isFramework(value: string): value is Framework {
    return (FRAMEWORKS as readonly string[]).includes(value)
}

function create(name: string, framework: string): void {
    if (!isFramework(framework)) {
        throw new Error('unsupported framework: ' + framework)
    }
    const f: Framework = framework
    console.log('create ' + name + ' with ' + f)
}
```

这段代码演示的是 `value is T` 谓词函数，它是把「运行时的字符串检查」变成「编译期的类型窄化」的唯一手段。没有它，`framework` 在 `if` 之后仍然是 `string`，任何需要 `Framework` 的地方都要再断言一次。

这里要建立的一个判断：类型声明不能替代运行时校验。真实仓库里有一处把 `framework` 声明成 `Framework` 类型，但值来自 `commander` 的 `options`，运行时可能是任意字符串。类型检查通过、运行时传入 `angular` 也能走到后面。这个缺口用 90 格矩阵验证过，只有 6 格通过。

### 1.3 Commander 层：命令树是一条链

最小闭环是两条命令加一个选项：

```js
const { Command } = require('commander')

const program = new Command()
program.name('acme').version('0.0.1')

program
    .command('create <name>')
    .option('-t, --template <template>', 'template', 'vue')
    .action((name, options) => {
        console.log('create', name, options.template)
    })

program.parse(process.argv)
```

要理解的三件事。

命令树的构建分两段：`new Command()` 造出一个空命令，`addCommand`（或 `command()` 链式调用）才把它挂到父节点上。这个两段式是惰性装载能成立的原因：不进命令树的模块，启动时根本不必加载。

`--version` 与 `--help` 是内置行为，触发后直接 `process.exit`，不会走到任何 `action`。这意味着「启动耗时」的两条主要路径（`--version` 与 `--help`）都不会执行业务代码，优化它们只需优化到「参数解析器加载完」为止。

`action` 的返回值不会自动 `await`。写 `async` 的 action 而不调用 `parseAsync`，错误会被吞掉，进程以 0 退出。实测过这套语义的边角：`close` 抛 ENOENT 时给 -2，`process.exit(-2)` 得 254，`exit(null)` 得 0。

### 1.4 构建层：产物的三个约束

最小闭环是一条 tsup 配置：

```ts
import { defineConfig } from 'tsup'

export default defineConfig({
    entry: ['src/index.ts'],
    format: ['cjs'],
    dts: true,
    clean: true,
    minify: true,
    outDir: 'dist'
})
```

三个约束必须同时满足，缺一个就会在发布后炸。

第一，`format` 决定产物能否被 `bin` 脚本 `require`。`bin` 是 CJS 上下文，产物是 ESM 时会报 `ERR_REQUIRE_ESM`。

第二，`dts` 决定 `types` 字段指向的文件是否存在。关掉 `dts` 但保留 `types`，TypeScript 用户会得到 TS7016（找不到声明文件），而且这个错误只在消费者项目里出现。

第三，`external` 或依赖分组决定产物里有什么。依赖写在 `devDependencies` 里会被内联，写在 `dependencies` 里会被外置。这一条直接决定产物体积，实测过 175 倍的差距（981 KB 到 5.6 KB）。

四层的最小闭环各自能跑，但它们不是并列关系。Node 层是地基，TypeScript 层决定源码怎么写，Commander 层决定运行时结构，构建层决定发布出去是什么。上一层的问题会以下一层的症状出现，这是后面「精通」一节判断标准的由来。

## 二、进阶：四层在真实仓库里怎么组合

真实仓库的目录结构是这样的：

```
packages/cli/
  bin/            一个三行的启动脚本
  src/
    cli.ts        导出 runCLI，注册命令
    commands/
      index.ts    聚合入口，导入五条子命令
      registerCommand.ts  注册包装
      base/       create、serve、build、preview、info
    constants/templates.ts  框架与模板枚举
    types/template.ts       类型定义
    utils/         env、logger、loadTemplate、两个校验函数
  templates/      六个模板
  tsup.config.ts
```

两百多行源码撑起一个完整脚手架。这个体量意味着四层之间没有缓冲：任何一层的理解偏差，都会直接体现在行为上。

### 2.1 能力矩阵

| 能力 | 掌握标准 | 自检问题 | 实测锚点 |
|---|---|---|---|
| 命令上下文 | 能说出 ctx 里有几个字段、哪几个是函数 | 不看代码能否说出 ctx 的字段构成 | 6 个字段，只有 2 个是函数 |
| 惰性装载 | 能预测 `--help` 与业务命令的模块数差异 | `--help` 与业务命令差多少个模块 | 8 个模块对 159 个 |
| 骨架复用 | 能指出四条结构相近的子命令的公共流程在哪一层 | 新命令该对齐哪一类既有命令 | 8 例对拍 4 例 trace 一致 |
| 参数校验 | 能列出所有非法输入的分类 | 非法输入有多少种组合、覆盖了几种 | 90 格矩阵仅 6 格通过 |
| 模糊匹配 | 能说明打分函数的四个层级 | 四个层级分别淘汰什么 | Top-1 96.5%，补噪声后 98.5% |
| 版本区间 | 能写出 caret 与 tilde 的上界规则 | caret 与 tilde 的上界各是什么 | 644 格对拍全对 |
| 包边界 | 能判断一段逻辑该进 core 还是 cli | 这段逻辑该进 core 还是 cli | tarball 缺资产少 299 字节即不可用 |
| 产物契约 | 能预测 `npm pack` 后装了哪些文件 | `npm pack` 之后装到哪些文件 | 981 KB 到 5.6 KB |
| 基座治理 | 能说出五仓有哪几处会漂移 | 五个仓哪几个字段已经漂移 | 15 字段中 11 个有 2 种以上取值 |
| 启动预算 | 能把 200ms 拆到依赖级 | 200ms 花在哪几个依赖上 | 237.3ms，`giget` 占 120.8ms |
| 模块解析 | 能预测 `require` 与 `import` 落到哪个文件 | 两个格式各落到哪个物理文件 | 两个格式，两个物理文件 |

十一行里，前六行是「读得懂」，后五行是「改得动」。这个分界不是随意的：前六行考察的是「这段代码在做什么」，后五行考察的是「改完之后会发生什么」。

### 2.2 组合点一：命令树与惰性装载

真实仓库的注册链路是三段：

```ts
// commands/index.ts 只做聚合
import { create } from './base/create'
import { serve } from './base/serve'
// ...
export const commands = [create, serve, build, preview, info]
```

```ts
// registerCommand.ts 做包装
export const registerCommand = (program: Command, command: (p: Command) => Command) => {
    command(program)
}
```

```ts
// cli.ts 串起来
import './commands'
export const runCLI = () => program.parse(process.argv)
```

这个结构里，`import './commands'` 是同步的，意味着所有子命令模块在启动时全部加载。改成惰性只需一处：把聚合入口改成「只注册名字与描述，action 里再 `require` 具体实现」。

代价是实测出来的：惰性 `--help` 在容器本地盘上 45.1ms，全量加载 237.3ms。另一轮在绑定挂载目录上的测量给出 127.0ms 与 1515.0ms，倍率从 5.3 倍变成 11.9 倍。

倍率不一致这件事本身值得记住：**同一个优化，在不同环境里的收益不一样**。绑定挂载放大了「文件数」这个变量，所以对模块数敏感的优化在那种环境下收益更大。报数字时必须写环境，否则两组数字无法比较。

### 2.3 组合点二：参数校验与类型谎言

真实仓库的校验链有两层：

```ts
// validateGivenFramework.ts 9 行
export const validateGivenFramework = (framework: string) =>
    frameworks.includes(framework as Framework)

// validateGivenTemplate.ts 12 行
export const validateGivenTemplate = (framework: string, template: string) => {
    switch (framework) {
        case 'vue':
            return vueTemplateChoices.map(({ value }) => value).includes(template)
        case 'react':
            return reactTemplateChoices.map(({ value }) => value).includes(template)
        case 'vanilla':
            return vanillaTemplateChoices.map(({ value }) => value).includes(template)
        default:
            return false
    }
}
```

框架校验用 `as` 断言把 `string` 转成联合类型，这是类型层面的谎言：它不检查运行时值，只让编译器闭嘴。真正的检查是 `includes`。模板校验更进一步，按框架分派到各自的模板清单，`react-ts` 在 react 下合法、在 vue 下非法，未知框架直接返回 false。两个函数都是无副作用的纯函数，可以单独测。

这条链的漏洞在 `remote` 分支：

```ts
if (remote) {
    await loadTemplate({ projectName, remote, template })
    return
}
```

`--remote` 时直接跳过两层校验，`template` 原样传下去。而远程分支的 `loadTemplate` 根本不使用 `template` 参数（它从固定 URL 下载）。所以 `--remote` 分支的两个问题同时存在：校验被跳过、参数被忽略。

90 格矩阵的数字是：只有 6 格通过。这不是「校验写错了」，是「校验的边界没定义」。输入空间里有合法框架、非法框架、合法模板、非法模板、跨框架模板、空值、大小写变体等组合，代码只覆盖了其中一小片。

### 2.4 组合点三：产物的三层契约

发布出去的东西由三个字段共同决定：

| 字段 | 决定 | 出错表现 |
|---|---|---|
| `bin` | 命令名与入口脚本 | 装了但命令不存在 |
| `files` | tarball 里有什么 | 运行时报 ENOENT |
| `dependencies` | 安装时拉什么 | 报 Cannot find module |

三者独立，但错误互相掩盖。`files` 漏了 `templates` 时，`bin` 能跑、`--help` 正常，只有执行 `create` 才报错，而报错信息是 `template not found` 加一个路径，看起来像路径算错了。

这里做过两组对照。第一组改依赖分组：981 KB 降到 5.6 KB，启动 170.5ms 降到 32.9ms，但同时出现 TS7016，因为关掉了 `dts` 却保留了 `types`。第二组改 `files`（这一组在精简过的对照包上做，体积基数与后文 CLI 包的 309 008 字节不是同一个对象）：tarball 从 12 092 字节降到 11 793 字节，只少 299 字节，`create` 直接不可用。

这两组数字说明同一个道理：**发布物的体积与可用性不是同一条曲线**。少了 299 字节，工具废了；少了 975 KB，工具更快了。判断依据只能是「哪些文件是运行时必需的」。

### 2.5 组合点四：五个仓的基座

CLI 只是五仓之一。五个仓共用一套工程基座，但它是复制出来的，不是继承来的。

十五个字段里有十一个出现两种以上取值。最能说明问题的三个：

`packageManager` 四个取值（9.0.4、9.7.0、9.11.0、9.12.3）。开了 corepack 的机器上，`pnpm` 命令是个转发器，读当前目录的字段值切到对应版本。四个值意味着一台机器缓存四份 pnpm。

`commit-msg` 钩子只有两个仓有。另外三个仓配了动态 `scope-enum` 规则，但没有任何一次提交会触发 commitlint。规则写了，从来没跑过。

`build.outputs` 两种取值：两个仓写了 `dist` 通配，三个仓写了空数组。空数组意味着缓存命中后不还原任何产物，干净 clone 的 CI 上表现为「构建成功但 dist 不存在」。

这三处的共同点是「失败静默」。它们不会让流水线变红，只会让某一步被跳过。这也是为什么治理这类问题必须靠断言脚本，不能靠人看。

## 三、精通：三条源码级判断标准

「会用」是能跑起来，「改得动」是能预测改完之后发生什么。三条标准，每条都能当场验证。

### 标准一：能不能在不读源码的情况下预判 `--help` 的耗时构成

`--help` 是最短路径：只有参数解析器被加载，业务代码一行不执行。如果能说出这条路径上大概有几个模块、耗时落在哪个区间，说明对启动预算有结构性的理解。

判断方法：给出四组数字并解释差异。

| 实现 | 模块数 | 耗时 |
|---|---|---|
| 空进程 | 0 | 31.0 ms |
| 零依赖手写解析 | 1 | 34.5 ms |
| 只加载参数解析器 | 8 | 45.1 ms |
| 全量加载 | 159 | 237.3 ms |

能说出「31ms 是 Node 的地板，剩下 14ms 是 7 个模块的成本，其中 `commander` 占 10.4ms」的人，才算真的算过账。能进一步指出「`giget` 一个包 120.8ms 占全量耗时一半，而它只在 `--remote` 分支用」的人，才知道优化该从哪里下手。

这条标准指向的文件是 `commands/index.ts` 的 `import` 列表与 `tsup.config.ts` 的 `external`。前者决定启动时加载什么，后者决定产物里有什么。

### 标准二：能不能预测一次失败的用户可见表现

失败路径比成功路径更能检验理解深度，因为失败路径要同时考虑：异常在哪一层抛、被谁捕获、退出码是多少、终端看到什么。

一条完整的链路：

```ts
try {
    await copy(templatePath, target)
} catch (error) {
    spinner.fail()
    close(error)          // 传 -2
}
```

用户看到的是 spinner 变成失败符号加一行红字。CI 看到的是退出码。这两个不是一回事：`close` 传 -2，实现把它映射成 127（沿用 command not found 的约定值），而 `process.exit(-2)` 给 254（-2 的无符号字节）。如果中间有人写了 `process.exit(null)`，得到 0，CI 认为成功。

能说出这三个数字的人，才排查得了「本地报错、CI 通过」这类问题。这条标准指向 `commands/base/create.ts` 的 catch 块与 `utils/logger.ts` 的输出方式。

### 标准三：能不能预测一次发布后用户装到的是什么

发布是最容易翻车的一步，因为本地永远复现不了。判断方法是给出三个字段的值，让人说出安装后的目录内容。

```json
{
  "bin": { "acme": "bin/acme" },
  "files": ["dist", "bin", "templates"],
  "dependencies": {}
}
```

预期答案：装完之后 `node_modules/@acme/cli` 下有 `dist`、`bin`、`templates`、`package.json`，没有 `src`、没有 `tsconfig.json`、没有任何第三方依赖（因为都在 `devDependencies` 里且被内联进 `dist`）。`bin` 那个符号链接指向 `bin/acme`，执行它时 Node 解析 `require('../dist/index')` 成功。

再问一层：如果把 `dependencies` 改成 `{ "commander": "12.1.0" }`，会发生什么？答案是产物会变小（`commander` 不再内联），但安装时会多拉一个包；同时要确认 `files` 仍包含 `dist`，否则外置后的入口在安装目录里找不到。

这条标准指向 `package.json` 的四个字段与 `tsup.config.ts` 的 `external`。能把这四个字段和产物形态对应起来的人，才算真的理解发布。

三条标准的共同点：都不问「这段代码是什么意思」，只问「改完之后会怎样」。代码读得懂是及格线，能预测后果才是能改。

## 四、学习顺序

四层之间有明确的依赖关系，但不必严格线性，有些分支可以跳过。

```mermaid
flowchart TD
    A[Node 层: argv 与退出码] --> B[TypeScript 层: 类型窄化]
    B --> C[Commander 层: 命令树]
    C --> D[构建层: 产物与依赖分组]

    A --> E[模块解析: require 与 import]
    E --> F[双格式与 exports]
    F -.可选.-> D

    C --> G[惰性装载]
    G --> H[启动预算]

    D --> I[发布契约: bin/files/deps]
    I --> J[包边界: core 与 cli]

    H --> K[性能断言]
    J --> L[多仓基座治理]

    subgraph 可以跳过
        M[模糊匹配打分]
        N[semver 求解]
    end

    C -.-> M
    C -.-> N
```

四个节点的解释：

第一段（Node 到构建）是主干，必须按顺序。不理解 `argv` 的偏移量，命令树的行为就无法预测；不理解类型窄化，就看不出校验链的漏洞；不理解产物形态，发布必然翻车。

第二段（模块解析）是旁支，可以在任何时候插入。它和构建层有关联但不互为前置：先学解析再看打包，会更容易理解「为什么 `format` 只能是 cjs」。

第三段（惰性装载到启动预算）建议在命令树之后立刻学。这两个点共享同一份数据，隔太久会忘记。

第四段（包边界与基座治理）是收尾，需要前面全部理解完。判断「一段逻辑该进 core 还是 cli」需要同时懂依赖方向、产物契约和资产归属。

两个可以跳过的节点：模糊匹配打分与 semver 求解。这两块是「仓库没有实现、需要从零补」的部分，价值在于训练算法思维，与日常改 CLI 的关联度低。除非要做的正是这类功能，否则可以先跳过。

## API 速览

| 名称 | 作用 | 关键点 |
|---|---|---|
| `process.argv` | 原始参数数组 | 前两项是 node 路径与脚本路径 |
| `process.exitCode` | 设定退出码后继续执行 | 比 `exit()` 安全，输出不会丢 |
| `process.exit(n)` | 立即终止 | n 超出 0 到 255 会被截断 |
| `process.cwd()` | 工作目录 | 创建项目用这个，不用 `__dirname` |
| `__dirname` | 脚本所在目录 | 只存在于 CJS |
| `value is T` | 类型谓词 | 把运行时检查转成编译期窄化 |
| `Command` | 命令树节点 | 构造与挂载分两段 |
| `parse` 与 `parseAsync` | 解析入口 | 异步 action 必须用后者 |
| `defineConfig` | tsup 配置 | `format`、`dts`、`external` 三项最关键 |
| `files` | tarball 白名单 | 资产必须显式列入 |
| `exports` | 包入口白名单 | 存在即封闭，条件按键顺序匹配 |

## Demo 简单示例

一个四层贯通的最小 CLI，能在容器里一次跑通。

第一步，源码：

```ts
// src/index.ts
import { Command } from 'commander'
import { join } from 'node:path'

type Framework = 'vue' | 'react'
const FRAMEWORKS: readonly string[] = ['vue', 'react']

function isFramework(v: string): v is Framework {
    return FRAMEWORKS.includes(v)
}

export function runCLI(argv: string[] = process.argv): void {
    const program = new Command()
    program.name('acme').version('0.0.1')

    program
        .command('create <name>')
        .option('-f, --framework <framework>', 'framework', 'vue')
        .action((name: string, options: { framework: string }) => {
            if (!isFramework(options.framework)) {
                console.error('unsupported framework: ' + options.framework)
                process.exitCode = 1
                return
            }
            const assets = join(__dirname, '../templates')
            console.log('create ' + name + ' ' + options.framework + ' from ' + assets)
        })

    program.parse(argv)
}
```

第二步，构建配置：

```ts
// tsup.config.ts
import { defineConfig } from 'tsup'

export default defineConfig({
    entry: ['src/index.ts'],
    format: ['cjs'],
    dts: true,
    clean: true,
    minify: true
})
```

第三步，包声明：

```json
{
  "name": "@acme/cli",
  "version": "0.0.1",
  "bin": { "acme": "bin/acme" },
  "files": ["dist", "bin", "templates"],
  "types": "dist/index.d.ts",
  "scripts": { "build": "tsup" }
}
```

第四步，验收四条路径：

```bash
pnpm build
node bin/acme --version          # 期望 0.0.1
node bin/acme create demo        # 期望打印 create demo vue from .../templates
node bin/acme create demo -f angular; echo $?   # 期望退出码 1
node bin/acme --help             # 期望命令列表
```

第三行是关键：非法框架走 `process.exitCode = 1` 而不是 `process.exit(1)`，退出码正确且输出不丢。把这一行改成 `process.exit(-2)` 再跑，`echo $?` 会变成 254，这就是 1.3 节说的截断。

## 项目难点与解决方案

**难点一：四层的问题会互相伪装。**

启动慢看起来是 Node 层的问题，实际是模块数；模块多看起来是构建层的问题，实际是 `import` 的位置；`import` 位置看起来是代码风格问题，实际是命令树的注册方式。第一版排查时按「层层往下」的顺序看，看了两小时没结论。有效的做法是反着来：先量出总耗时，再按依赖归因，最后才回到代码结构。数据先行，结构在后。

**难点二：同一组实验在不同环境得到相反结论。**

惰性装载在本地盘的收益是 5.3 倍（237.3 到 45.1），在绑定挂载上是 11.9 倍（1515.0 到 127.0）。如果只看后者，会得出「不优化就没法用」的结论；只看前者，会得出「优化收益一般」。两个结论都对，但适用的环境不同。修法是在所有数字后面写环境，并且在同一篇文章里只用同一环境的数字做比较。

**难点三：校验链的覆盖度无法靠读代码判断。**

两层 `includes` 看起来覆盖了所有情况，实际上 90 格矩阵只有 6 格通过。原因是输入空间比代码里的分支多：大小写、空值、跨框架组合、`--remote` 绕过。修法是先枚举输入维度再写用例，而不是写完代码再补测试。维度一旦列出来，缺哪一格一目了然。

**难点四：发布后的行为无法在本地复现。**

本地跑的是源码目录，`templates` 就在旁边，`__dirname` 算出来的路径总是对的。打包安装后层级变了，少一个文件就报 ENOENT。修法是把「装到干净目录跑一次」变成固定动作，而不是等用户报障。这一步的成本只有几十秒，能挡掉发布环节的大部分问题。

## 面试考点精讲

### 题目1：给你一个两百行的脚手架，怎么在半小时内判断它的启动性能有没有问题、问题在哪？

【标准答案】

按「量总量、拆结构、归因到依赖」三步走，半小时够用。

① 量总量。先在外层测一次完整启动，用 `spawnSync` 加 `performance.now()`，跑 100 次取中位数和 p95。不要用进程内的 `console.time`，那样会漏掉 Node 引导的三十多毫秒和退出清理。三个数字要同时看：中位数代表典型体验，p95 代表尾部，最大值用来发现偶发长尾。我在容器里测同一份代码，中位数 237.3ms、p95 258.2ms、最大 350.7ms，尾部比中位数高出近五成。

② 拆结构。读入口文件的 `import` 列表，数一下启动路径上有多少个模块。方法是在入口加一行 `console.log(Object.keys(require.cache).length)`，或者用环境变量控制。实测全量加载 159 个模块，惰性加载 8 个模块，两者耗时差 192ms，平均每个模块 1.2ms。这个平均值就是判断「模块数是否是瓶颈」的依据：如果 159 个模块只花 20ms，说明瓶颈不在加载。

③ 归因到依赖。逐个依赖单独起子进程测 `require` 耗时，取 5 次中位数。这一步能找出那个「一个顶一半」的包。本文环境里 `giget` 单独 120.8ms，占全量耗时的一半以上，而它只在 `--remote` 分支被用到。找出这类包，优化方案就自然出现了：把它挪进分支。

三步之后要给出结论，而不是数据。结论的形式是「启动 237ms，超预算 37ms，其中 120.8ms 来自一个只在远程分支使用的依赖，把它惰性化后预计降到 50ms 以内」。有结论、有数字、有可执行的动作，这才叫诊断完。

还要补一句环境说明。同样是 159 个模块，容器本地盘上 237.3ms，绑定挂载目录上 2586.6ms（这是另一轮测量，与 2.2 节的 1515.0ms 不是同一批数据），差 10.9 倍。报数字不带环境，等于没报。实战里遇到「别人说启动要 2 秒」，先问依赖目录是不是挂载进来的。

【场景延伸】

- 场景一：CI 机器性能波动大。这时用相对基线，以 `node -e ""` 的中位数为 1 个单位报告倍率。倍率对环境不敏感，绝对值很敏感。
- 场景二：需要定位到函数级。外层拿到总量后用 `node --cpu-prof` 生成火焰图，看哪个函数自执行耗时高。V8 采样精度足够区分解析与执行。
- 场景三：Windows 与 Unix 差异。Windows 的进程创建成本明显更高，同一个工具可能多 20 到 40ms。跨平台工具要分开报两边的数字，不能混在一起取平均。

【追问】

- 问：为什么不直接用打包来解决？ 答：打包只减少模块数，不减少代码总量。实测打包把 237.3ms 降到 195.9ms，降幅 17.5%，仍然贴着 200ms 预算线。惰性加载降到 45.1ms，因为它同时减少了模块数与代码量。
- 问：`--version` 和业务命令要分开测吗？ 答：要。`--version` 是最高频路径，只需要参数解析器；业务命令会加载全部依赖。两条路径的耗时可能差五倍，混在一起测会误导优化方向。
- 问：p95 比中位数高很多说明什么？ 答：说明有偶发长尾，常见原因是磁盘同步、CPU 降频、容器调度。如果 p95 超过中位数的两倍，先查存储层。
- 问：怎么确认优化没退化？ 答：把中位数写成 CI 断言，阈值留 10% 容差，同时把逐依赖归因打进日志。只看总量修不了问题，看归因才能定位。

【易错】

- 在进程内计时，得出「启动只要 10ms」的结论。
- 只测一次就下判断，把磁盘抖动的 1.8 秒当成真实性能。
- 报数字不带环境，把绑定挂载的数字和本地盘的数字放在一张表里比较。
- 只给数据不给结论，测完之后不知道该改哪里。

### 题目2：一个脚手架要加一条新子命令，你会改哪几个文件？怎么保证不影响已有的五条？

【标准答案】

按现有结构，加一条命令要动三个地方，动完之后要验证两件事。

① 三个文件。第一是 `commands/base/` 下新建一个文件，导出一个接收 `Command` 并返回 `Command` 的函数，内部用 `.command().arguments().option().action()` 定义名字、参数、选项与行为。第二是 `commands/index.ts`，把新命令加进聚合列表或 import 列表。第三是 `constants/templates.ts` 一类常量文件，如果新命令引入了新的枚举值（比如新的框架或新的模板），枚举要同步扩展，否则校验函数会拒绝合法输入。

三个文件里最容易漏的是第三个。前两个漏了会立刻报错（命令不存在或没注册），第三个漏了不会报错，只会在运行时报「unsupported framework」，而错误信息指向用户输入，不指向常量表。

② 两件要验证的事。第一件是骨架一致性：四条结构相近的命令（`serve`、`build`、`preview`、`create`）里，`serve`、`build`、`preview` 几乎相同（只差脚本名），`create` 多了交互与模板逻辑，`info` 只读 `program`、自成一类。新命令应该对齐其中一类，而不是发明第三种结构。这里做过 8 例骨架对拍，只有 4 例 trace 一致，说明「看起来一样」和「执行路径一样」是两件事。

第二件是退出码。新命令的失败路径要给出正确的退出码，方式是用 `process.exitCode = 1` 而不是 `process.exit(1)`，避免输出丢失。如果走 `close(error)`，要知道它把负值映射成 127（沿用 command not found 的约定），而 `process.exit(-2)` 得到 254、`process.exit(null)` 得到 0。CI 只看退出码，这三个数字搞错就会「本地报错、CI 通过」。

③ 一个容易被忽略的连带影响。新命令如果引入了新的依赖，要判断它该放 `dependencies` 还是 `devDependencies`。放前者，产物外置、包变小、安装时要多拉；放后者，产物内联、包变大、安装时零依赖。这个选择会改变启动耗时与 tarball 体积，不是纯风格问题。实测两种分组的产物差 175 倍。

如果新命令只在少数场景用到（比如远程模板下载），还应该把它的重依赖做成惰性 require，否则每条命令都要为它付启动成本。实测一个只在远程分支使用的依赖单独占 120.8ms，占全量启动耗时的一半。

【场景延伸】

- 场景一：新命令需要交互式提问。要复用现有的 prompts 封装，而不是各处直接调 `prompts`。否则「非 TTY 环境如何降级」这个逻辑会出现两份实现。
- 场景二：新命令需要读写用户工程文件。要走 `process.cwd()` 而不是 `__dirname`，前者是用户的当前位置，后者是工具自己的位置。这个区别在「在子目录里执行命令」时立刻暴露。
- 场景三：新命令要跨平台。路径拼接用 `node:path` 的 `join`，不要手写斜杠；文件名大小写敏感问题在 macOS 上测不出来，要在 Linux 上验证。

【追问】

- 问：为什么不在 `cli.ts` 里直接加一条命令？ 答：现有命令已经形成了 `base/` 目录的约定，直接在 `cli.ts` 里加会破坏一致性，也让骨架对拍失效。一致性本身就是可维护性。
- 问：新命令的选项怎么和已有命令保持一致？ 答：复用同一套选项名与默认值，尤其是 `-t/--template`、`-f/--framework` 这类。选项名不一致会让用户在两套命令之间反复查帮助。
- 问：加命令需要改测试吗？ 答：至少加一条端到端：跑一次新命令，断言输出与退出码。骨架对拍的用例可以复用，把新命令纳进对拍矩阵，验证它的 trace 与同类命令一致。
- 问：怎么确认没影响已有命令？ 答：跑一遍 90 格输入矩阵与 8 例骨架对拍，两次结果与改动前一致。数值对齐比「看起来没问题」可靠。

【易错】

- 只改命令文件与聚合入口，忘了同步常量枚举，运行时报「不支持」。
- 用 `process.exit(1)` 处理失败，满屏输出被截断，只看到一行错误。
- 新依赖放进 `devDependencies` 导致产物膨胀，或放进 `dependencies` 却忘了声明，安装后缺模块。
- 新命令的选项名与已有命令不一致，用户在两套语法之间来回切。

### 题目3：这个脚手架的发布物是什么？如果有人把它改成同时产出 ESM 和 CJS，会在哪些地方出问题？

【标准答案】

发布物由四个字段共同定义，改成双格式会在四处断，而且断的位置各不相同。

① 发布物的构成。`bin` 声明命令名与入口脚本，`files` 决定 tarball 里有什么，`dependencies` 决定安装时拉什么，`main` 与 `types` 决定被引用时的入口与类型。当前配置下，tarball 里只有 `dist`、`bin`、`templates` 三个目录加 `package.json`，运行时依赖全部内联在 `dist` 里，所以 `dependencies` 是空的也自洽。实测 tarball 309 008 字节，其中产物解包后 989 921 字节（约 967 KiB；前文 981 KB 是另一轮构建的取整值，两者差约 1.5%），模板 52 790 字节，入口脚本 77 字节。

② 第一处断：`bin` 脚本。它是 CJS 上下文（没有 `.mjs` 后缀、没有 `type: module` 祖先），里面写的是 `require('../dist/index')`。产物改成 ESM 后，这个 require 会报 `ERR_REQUIRE_ESM`。要改只能改成动态 `import()`，而动态 import 返回 Promise，会把同步的启动流程改成异步。

③ 第二处断：模板路径。`loadTemplate` 用 `join(__dirname, '../templates/template-xxx')` 定位模板。`__dirname` 是 CJS 注入的变量，ESM 里不存在，直接引用抛 `ReferenceError: __dirname is not defined`。替代物是 `fileURLToPath(import.meta.url)`，需要改三行，并且要注意 Windows 盘符与含空格路径。

④ 第三处断：双份实例。产物同时提供两个格式后，`require('pkg')` 命中 `.cjs`，`import('pkg')` 命中 `.js`，两个物理文件、两份模块作用域。实测同一个进程里先 require 再 import，两个计数器分别读出 2 和 1，且 `cjs === esm` 为 false。脚手架的模块级状态（logger 单例、包管理器探测结果的缓存）会出现两份，行为不一致。

⑤ 第四处断：`exports` 的封锁。加了 `exports` 字段之后，包内所有未列出的子路径外部都不可访问。实测 `require.resolve('pkg/data/config.json')` 报 `ERR_PACKAGE_PATH_NOT_EXPORTED`，而文件其实在 tarball 里。要访问必须显式导出，或者把 `./package.json` 这类必要入口列全。

四处断的共同点是「症状与原因不在同一层」：`ERR_REQUIRE_ESM` 看起来是构建配置问题，实际是 `bin` 的执行上下文；`ReferenceError` 看起来是路径问题，实际是模块格式。所以改格式这件事不能只改构建配置，要按「入口、路径、实例、导出表」四处一起过。

结论：这个脚手架不该改双格式。它只需要服务一个消费者（终端用户），没有「被 ESM 与 CJS 项目同时 import」的需求。单格式省掉了四处风险，代价只是放弃 ESM 的静态分析与顶层 await，对命令行工具可以接受。

【场景延伸】

- 场景一：脚手架的核心逻辑要被别的 Node 服务复用。这时应该把可复用的部分拆成独立包（单格式即可），而不是让 CLI 同时提供两种格式。复用的消费者通常只认一种格式。
- 场景二：要给浏览器提供一部分代码（比如模板预览的运行时）。这部分单独发包，天然是 ESM，与 CLI 分开，不要混在一个包里靠条件导出区分。
- 场景三：被 `npx` 调用。`npx` 走 `bin`，一定是 CJS 上下文，所以双格式对这条路径没有任何收益，只会引入风险。

【追问】

- 问：能不能让 `import` 和 `require` 都指向同一个 CJS 文件？ 答：可以，这是避免双份实例最省事的办法。代价是 ESM 侧的命名导出要靠静态识别，识别不出来时只有 default。
- 问：`files` 里没有 `templates` 会怎样？ 答：`--help` 正常、`bin` 正常，只有执行 `create` 时报 `template not found` 并打印实际查找路径。实测 tarball 只少 299 字节，肉眼完全看不出缺了什么。
- 问：`dependencies` 为空但产物能跑，为什么？ 答：因为所有运行时依赖都在 `devDependencies` 里，打包器把它们内联进了产物。这个默认规则是很多脚手架产物接近 1MB 的原因。
- 问：`types` 指向的文件不存在会怎样？ 答：TypeScript 消费者报 TS7016（找不到声明文件），错误只在消费者项目里出现，发布方本地一切正常。

【易错】

- 只改 `format` 不改 `bin`，`require` 时报 `ERR_REQUIRE_ESM`。
- 只改 `bin` 不改路径计算，模板目录报 `ReferenceError: __dirname is not defined`。
- 双格式上线后状态出现两份，配置改了不生效，排查方向全错。
- 加了 `exports` 却忘了列 `./package.json`，工具链读不到包元信息。

## 参考文档

- Node 的 `process` 与退出码：https://nodejs.org/api/process.html
- TypeScript 的类型谓词与窄化：https://www.typescriptlang.org/docs/handbook/2/narrowing.html
- Commander 的命令与选项定义：https://github.com/tj/commander.js
- tsup 的配置项与产物形态：https://tsup.egoist.dev/
- npm 的 `bin`/`files`/`exports` 字段：https://docs.npmjs.com/cli/v10/configuring-npm/package-json
- Node 的包入口与条件导出：https://nodejs.org/api/packages.html
- pnpm 的工作区与过滤：https://pnpm.io/workspaces

## 总结

这个脚手架的技术栈只有四层，但四层之间没有缓冲，任何一层的偏差都会以别层的症状出现。

入门阶段要定住四个最小闭环：`argv` 的偏移与退出码语义、类型谓词把运行时检查变成编译期窄化、命令树的构造与挂载分两段、构建产物的三个约束（格式、声明、依赖分组）。四个闭环各自能跑，但它们的意义在于后面的组合。

进阶阶段是组合：惰性装载让 `--help` 从 237.3ms 降到 45.1ms，参数校验的 90 格矩阵只有 6 格通过，发布契约由三个字段独立决定却互相掩盖错误，五仓基座在十五个字段里有十一处漂移。这些数字都不是「看一眼代码」能得到的，必须跑。

精通阶段的三条标准，问的都是同一件事：改完之后会怎样。能不能预判 `--help` 的耗时构成，能不能预测一次失败的退出码，能不能说出发布后用户装到的是什么。三条都能答上来，才算真的能改。

最后一句留给那个 299 字节。它是模板资产在 tarball 里的全部重量，也是「发布物完整性」这件事的最小单位。理解了它为什么不能少，也就理解了这套技术栈里最容易被忽略的一层。
