# 深入前端: 前端工程化-CLI脚手架的命令注册与模板加载架构

> 以一个真实脚手架项目 `dev-cli` 的源码为线索：从 `cli.ts` 入口到 `registerCommand` 命令注册，再到 `create` 命令的交互式选择与 `loadTemplate` 的本地/远程双路径。

## 纲要

- 问题背景：脚手架要解决什么问题
- 架构说明：分层与模块关系
  - 入口层：`cli.ts` 与 `commands/index.ts`
  - 命令层：`create`/`build`/`serve`
  - 工具层：`loadTemplate`、校验器、logger
  - 数据层：模板常量与类型
- 核心源码走读
  - `registerCommand`：命令注册的集中化
  - `create`：交互式参数补全
  - `loadTemplate`：本地复制与远程下载
  - 类型推导：`Framework`/`Template`
- API 速览
- Demo 简单示例
- 设计思路与权衡
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：脚手架要解决什么

脚手架（CLI）把「创建一个新项目」的重复劳动自动化。它的核心职责是：接收用户意图（选框架、选模板、命名项目），拉取对应模板，落地成可运行的项目目录。

`dev-cli` 项目用 `packages/cli` 单包实现这套流程，依赖 `commander`（命令解析）、`prompts`（交互式提问）、`fs-extra`（文件操作）、`giget`（远程模板下载）、`ora`（进度提示）、`picocolors`（终端颜色）。

## 架构说明：分层与模块关系

源码的组织体现清晰的分层：

```
packages/cli/src
├── cli.ts                       # 入口：program.parse
├── commands
│   ├── index.ts                 # 命令汇总注册
│   ├── registerCommand.ts       # 注册工具函数
│   └── base
│       ├── create.ts            # create 命令
│       ├── serve.ts             # serve 命令
│       └── info.ts              # info 命令
├── utils
│   ├── loadTemplate.ts          # 模板加载（本地/远程）
│   ├── validateGivenFramework.ts
│   ├── validateGivenTemplate.ts
│   ├── logger.ts
│   └── env.ts
├── constants/templates.ts       # 模板与框架常量
└── types/template.ts            # 类型定义
```

四层职责：

| 层 | 模块 | 职责 |
|---|---|---|
| 入口层 | `cli.ts`、`commands/index.ts` | 解析 argv、集中注册命令 |
| 命令层 | `base/create.ts` 等 | 定义命令参数、交互、调用工具层 |
| 工具层 | `loadTemplate`、校验器、logger | 可复用的能力单元 |
| 数据层 | `constants/templates.ts`、`types/template.ts` | 模板清单与类型约束 |

```mermaid
flowchart TD
    A[cli.ts runCLI] --> B[program.parse]
    B --> C[commands/index.ts 汇总]
    C --> D[registerCommand create]
    D --> E[create 命令 action]
    E --> F{参数齐全?}
    F -->|否| G[prompts 交互补全]
    F -->|是| H[校验器 validate]
    G --> H
    H --> I[loadTemplate]
    I --> J[本地 copy 模板]
    I --> K[远程 giget 下载]
```

数据流：用户输入 → commander 解析成 options → 校验/交互补全 → loadTemplate 落地。控制流单向向下，工具层不反向依赖命令层。

## 核心源码走读

### 入口：cli.ts

```typescript
import { program } from 'commander'
import './commands'

export const defineConfig = () => {
  //
}

export const runCLI = () => {
  program.parse(process.argv)
}
```

入口极薄：引入 `./commands` 触发命令注册的副作用，`runCLI` 调用 `program.parse(process.argv)` 开始解析。`defineConfig` 目前是空实现，是预留的扩展点。

关键在 `import './commands'` 这条副作用导入：模块被加载时，命令注册代码就执行了。这是 CLI 常见的「自注册」模式。

### 注册工具：registerCommand.ts

```typescript
import type { Command } from 'commander'
import { program } from 'commander'

type Fn = (p: Command) => Command

export const registerCommand = (fn: Fn) => {
  program.addCommand(fn(program))
}
```

`registerCommand` 接收一个函数 `fn`，这个函数接收 program 返回一个 Command，再用 `program.addCommand` 注册。这样每个命令文件只需要导出一个「构造命令」的函数，注册逻辑集中在一处。

设计价值：命令定义与注册解耦。命令文件不直接调用 `program.addCommand`，而是导出纯构造函数，便于测试与复用。

### create 命令：create.ts

```typescript
export const create = (program: Command) =>
  program
    .createCommand('create')
    .arguments('<project-name>')
    .option('-f, --framework <framework>', 'framework')
    .option('-t, --template <template>', 'template')
    .option('-r, --remote', 'remote template')
    .description('create project')
    .action(async (projectName: string, options: CreateCommandOptions) => {
      let { framework, template } = options
      const { remote } = options

      if (remote) {
        await loadTemplate({ projectName, remote, template })
        return
      }

      if (!framework || !validateGivenFramework(framework)) {
        const response = await prompts({
          type: 'select',
          choices: [
            { title: 'Vue', value: 'vue' },
            { title: 'React', value: 'react' },
            { title: 'Vanilla', value: 'vanilla' },
          ],
          name: 'framework',
          message: 'What is your framework?',
        })
        framework = response.framework
      }
      // template 同理：validateGivenTemplate 校验后 prompts 补全
    })
```

`create` 命令的流程体现「参数优先、交互兜底」的设计：

1. 命令行参数（`-f`/`-t`）优先使用。
2. 参数缺失或非法时，用 `prompts` 交互式询问。
3. `--remote` 标志切换远程模板路径，直接 `loadTemplate` 后返回。

`validateGivenFramework` 和 `validateGivenTemplate` 是守卫：前者校验框架合法，后者校验「模板是否属于该框架」（因为 `vue-ts` 只对 vue 有效）。这一步防止用户传错组合。

### 模板加载：loadTemplate.ts

`loadTemplate` 有两条路径：

**本地模板**：从 `templates/` 目录复制对应模板到项目目录，再改写 `package.json` 的 `name` 和 `version`。

```typescript
const generatePackageJson = async (projectName: string) => {
  const projectPath = `${process.cwd()}/${projectName}`
  const originalPkg = await readJson(`${projectPath}/package.json`)
  await writeJson(
    `${projectPath}/package.json`,
    { ...originalPkg, name: projectName, version: '0.1.0' },
    { spaces: 4 }
  )
}
```

**远程模板**：用 `giget` 从 URL 下载，配合 `ora` 显示进度：

```typescript
const { dir } = await downloadTemplate(
  'https://codeload.github.com/.../tar.gz/refs/heads/main',
  { dir: `${process.cwd()}/.temp` }
)
```

源码注释里保留了四种远程方案的演进（GitHub API → shorthand → custom provider → codeload 直链），并注明 GitHub API 有限制。这是真实的设计取舍记录：最终选了 codeload 直链，因为稳定且无 API 限流。

### 类型推导：template.ts

```typescript
export const frameworks = ['vue', 'react', 'vanilla'] as const
export const templates = ['vue-ts', 'vue', 'react-ts', 'react', 'vanilla-ts', 'vanilla'] as const

export type Framework = (typeof frameworks)[number]
export type Template = (typeof templates)[number]

// 按框架分组只是 templates 的一个视图，不另存一份清单
export type TemplateChoices = Record<Framework, readonly Template[]>
export const templateChoices = Object.fromEntries(
  frameworks.map(framework => [
    framework,
    templates.filter(t => t === framework || t.startsWith(`${framework}-`)),
  ])
) as TemplateChoices
```

用 `as const` 把数组变成字面量元组，再用 `typeof arr[number]` 提取联合类型。这样 `Framework` 就是 `'vue' | 'react' | 'vanilla'`，编译期就能检查非法值。

设计价值：常量是单一数据源，类型从常量推导。新增框架只要改 `frameworks` 数组，类型自动更新，不用手动同步类型定义。

`templateChoices` 不是第二份手写清单，而是从 `templates` 按 `framework` 前缀过滤出来的分组视图：`vue` 命中 `vue` 与 `vue-ts`，`react` 命中 `react` 与 `react-ts`。加一个模板只动 `templates` 一处，分组、类型、校验器跟着一起变，不会出现「模板加了但某个分组忘了加」的漂移。

## API 速览（API Overview）

### `registerCommand`

- **所属模块**：`commands/registerCommand.ts`
- **签名**：`registerCommand(fn: (p: Command) => Command): void`
- **说明**：把命令构造函数注册到全局 program

```typescript
registerCommand(create)
```

### `create`

- **所属模块**：`commands/base/create.ts`
- **签名**：`create(program: Command): Command`
- **参数**：`<project-name>` 位置参数；`-f/--framework`、`-t/--template`、`-r/--remote` 选项

```bash
my-cli create my-app -f vue -t vue-ts
```

### `loadTemplate`

- **所属模块**：`utils/loadTemplate.ts`
- **签名**：`loadTemplate(options: LoadTemplateOptions): Promise<void>`
- **选项**：`projectName`、`template`、`remote?`

```typescript
await loadTemplate({ projectName: 'my-app', template: 'vue-ts' })
```

### `defineConfig`

- **所属模块**：`cli.ts`
- **说明**：预留的配置扩展点，当前为空实现

## Demo 简单示例

提供一个可运行的最小 CLI，演示命令注册与参数补全模式。

### 运行说明

新建目录，`npm init -y && npm i commander prompts`，按下面文件建，`node cli.js create my-app -f vue` 运行。

### 完整代码

```javascript
#!/usr/bin/env node
// cli.js
const { program } = require('commander')
const prompts = require('prompts')

const frameworks = ['vue', 'react', 'vanilla']
const templateChoices = {
  vue: ['vue-ts', 'vue'],
  react: ['react-ts', 'react'],
  vanilla: ['vanilla-ts', 'vanilla'],
}

const createCommand = p =>
  p
    .createCommand('create')
    .arguments('<project-name>')
    .option('-f, --framework <framework>')
    .option('-t, --template <template>')
    .action(async (projectName, options) => {
      let { framework, template } = options
      if (!framework || !frameworks.includes(framework)) {
        ;({ framework } = await prompts({
          type: 'select', name: 'framework',
          message: '选择框架',
          choices: frameworks.map(value => ({ title: value, value })),
        }))
      }
      if (!template || !templateChoices[framework].includes(template)) {
        ;({ template } = await prompts({
          type: 'select', name: 'template',
          message: '选择模板',
          choices: templateChoices[framework].map(value => ({ title: value, value })),
        }))
      }
      console.log(`创建 ${projectName}: ${framework}/${template}`)
    })

program.addCommand(createCommand(program))
program.parse(process.argv)
```

### 代码说明

- `createCommand` 是纯构造函数，返回一个已建好但尚未挂到父级上的 `Command`，由 `program.addCommand` 注册，对应源码的 `registerCommand` 模式。这里必须用 `.createCommand('create')` 而不是 `.command('create')`：后者创建的同时就把子命令注册进父级，再 `addCommand` 一次会因同名而抛 `cannot add command 'create' as already have command 'create'`，`--help` 也一并崩掉。两种写法只能取其一，示例取的是与源码一致的「先创建、再挂载」。
- 参数优先、交互兜底：`-f` 传了就不问，没传就 `prompts`。
- 模板选项根据框架动态生成，对应源码的 `templateChoices[framework]`。

### 技术点总结

- commander 命令定义与 addCommand 注册
- prompts 交互式选择与条件触发
- 常量驱动的动态选项

## 设计思路与权衡

**为什么用副作用导入注册命令**：`import './commands'` 让命令注册在模块加载时自动完成，新增命令只要在 `commands/index.ts` 加一行 import，不用改入口。代价是注册行为隐式，调试时要知道这条副作用链。

**为什么参数优先、交互兜底**：CI 环境无人值守，必须靠参数；本地开发图快，交互更省事。两者结合覆盖全场景。

**为什么保留远程/本地双路径**：本地模板开箱即用、离线可用；远程模板能跟随上游更新、模板更丰富。用 `--remote` 让用户按网络与时效需求选择。

**为什么常量推导类型**：`as const` + `typeof arr[number]` 让常量成为单一数据源，避免「加了模板值但忘了改类型」的不一致。

## 项目难点与解决方案

### 核心难点

命令定义分散在多个文件，如何集中注册且保持每个命令可独立测试；参数组合非法（如 `vue` 配 `vanilla-ts`）如何拦截。

### 解决方案

- **集中注册**：命令文件导出纯构造函数，`registerCommand` 统一 `addCommand`，入口只做副作用导入。
- **组合校验**：`validateGivenTemplate(framework, template)` 校验模板是否属于框架，非法则触发交互重选。
- **远程稳健性**：用 codeload 直链替代 GitHub API，避开限流；`ora` 进度提示改善等待体验。

### 广度

覆盖 CLI 入口、命令注册、commander 参数、prompts 交互、本地复制、远程下载、常量推导类型，延伸到构建（tsup）与发布（npm 仓库）。

### 深度

深入到副作用导入的注册机制、registerCommand 的解耦设计、giget 远程方案的取舍、as const 类型推导原理。

### 复杂度

- **时间复杂度**：本地复制 O(模板文件数)，远程下载取决于网络。
- **工程复杂度**：参数与交互的兜底逻辑、远程模板稳定性、模板与框架的一致性校验是主要坑位。

## 面试考点精讲

### 题目一：CLI 项目里 `import './commands'` 没有任何导出，这条导入有什么用

**【标准答案】**

> 它要的不是值而是执行效果：模块被加载时，`commands/index.ts` 顶层的注册代码就跑一遍，把各个子命令挂到全局 `program` 上，这是 CLI 常用的自注册模式。

① **副作用导入的语义**：ES 模块与 CommonJS 在被首次 import 时都会执行模块顶层代码，`import './commands'` 不绑定任何标识符，作用是触发这一执行，而不是取导出。
② **拿到的效果**：`commands/index.ts` 里逐条 `registerCommand(create)`、`registerCommand(serve)`，每条都会构造一个 `Command` 并 `program.addCommand`，入口 `runCLI` 里只留 `program.parse(process.argv)` 一句话。
③ **扩展点在哪**：新增命令只需要写一个命令文件，再在 `commands/index.ts` 里加一行 import，入口文件一个字不改，注册链是显式的一处汇总而不是散落各处。
④ **取舍**：代价是注册行为隐式，读 `cli.ts` 看不出到底有哪些命令，调试时得跟着这条副作用链走；换成显式 `registerCommand(create)` 写在入口里，可读性更好但入口会随命令数膨胀，这里选了「入口极薄」这一侧。

**【机制串联】**

Node 执行 `cli.ts` → 首行 `import './commands'` 触发模块加载 → `commands/index.ts` 逐条调 `registerCommand` → 每个 `fn(program)` 返回 `Command` 并 `addCommand` → 回到入口执行 `program.parse(process.argv)` → commander 按 argv 找到对应子命令并调它的 `action`。

**【场景延伸】**

- 删掉这条导入，`program.parse` 依然能跑，但没有任何子命令被注册，用户敲 `create` 只会看到帮助信息，这是最容易被误删的一行。
- 做按需加载的 CLI（命令很多、启动慢）时会反过来做：不提前注册，先用 `program.command('build')` 占位，`action` 里再 `await import('./commands/build')`，把加载推迟到真正调用时。
- 单元测试里不想拉起整个 CLI，就不要 import 入口文件，直接 import 单个命令的构造函数并传一个假的 `program`，这也是下面那条设计存在的理由。

**【追问】**

- 副作用导入会不会被执行两次？答：不会，模块系统按路径缓存，同一路径多次 import 只执行一次顶层代码，所以注册不会重复。
- 换成 `require('./commands')` 有区别吗？答：效果一样，都是加载即执行；差别在打包工具对 ESM 的 tree shaking，副作用导入需要显式标记为有副作用才不会被摇掉。

**【易错】** 把这条导入当无用代码删掉。它没有导出不代表没用，删掉的后果是命令全部消失，这题的评分点就在「副作用」三个字上。

### 题目二：`registerCommand` 为什么要接收一个函数，而不是直接接收 Command 对象

**【标准答案】**

> 因为它把「构造命令」和「注册命令」拆成两步：命令文件只导出一个 `(program) => Command` 的纯函数，什么时候把哪个 program 传进去由注册方决定，测试时可以传假实例。

① **类型约定**：`type Fn = (p: Command) => Command`，`registerCommand` 内部执行 `program.addCommand(fn(program))`，命令文件里完全看不到全局 `program`，也就不受导入时机影响。
② **可测试性**：单测直接 `const cmd = create(fakeProgram)` 拿到一个 `Command` 断言它的 `name()`、`options`，不需要真的跑 `parse`，也不需要清理全局状态。
③ **解耦收益**：命令模块之间零耦合，新增命令加一个文件加一行注册，谁都不必知道别人存在；同时避免了「导入即构造」导致的多份实例问题。
④ **取舍**：多一层函数包装，读代码时要在两个文件之间跳一次才能看清命令长什么样；换来的是注册时机可控，如果直接传 `Command` 对象，导入那一刻就构造完了，注册顺序与实例归属都会变得难以约束。

**【机制串联】**

`commands/index.ts` 调 `registerCommand(create)` → `registerCommand` 把 `create` 存成 `fn` → 立即执行 `fn(program)` → `create` 里 `program.createCommand('create')` 建出子命令并链式 `.arguments`、`.option`、`.action` → 返回的 `Command` 交给 `program.addCommand` 挂到根命令上。

**【场景延伸】**

- 同一个命令要挂到两个不同的根命令下（比如主 CLI 和内部 CLI 共用 `info`），函数形式可以直接 `registerCommand` 两次换不同的 `program`，对象形式做不到。
- 想在测试里断言「参数声明是否正确」，函数形式最省事，`create(p).options.map(o => o.flags)` 就能拿到 `-f, --framework <framework>` 这类声明。
- 命令数量增长后可以改成自动扫描目录批量注册，仍然是这个函数签名，只是把手写 import 换成运行时遍历，接口不用变。

**【追问】**

- 为什么不直接在每个命令文件里 `program.addCommand(...)`？答：命令文件会强依赖全局 `program` 的存在与初始化时机，测试时无法隔离，也无法复用同一个命令到另一个 program。
- `create(program)` 里的 `program` 和全局 `program` 是同一个吗？答：实际运行时是同一个，但类型上它只是一个 `Command` 参数，这正是可替换性的来源。

**【易错】** 说这层包装是「多此一举的柯里化」。它不是柯里化，作用是延迟构造加依赖注入，讲不出「测试时能传假 program」就没答到点上。

### 题目三：`validateGivenTemplate(framework, template)` 为什么要两个参数？只校验 template 合法不够吗

**【标准答案】**

> 因为合法性有两个维度：`vue-ts` 是合法模板，也是合法值，但它只属于 vue，配 `react` 就生成一个跑不起来的项目，所以必须校验「这个模板是否属于这个框架」这个组合关系。

① **值合法性不等于组合合法性**：`templates` 里有 `vue-ts`、`react-ts`、`vanilla-ts`，单看 `template` 全都是白名单里的值，单参数校验永远通过，问题只会推迟到用户 `npm install` 之后才暴露。
② **数据来源**：源码按框架把模板分组，`validateGivenTemplate(framework, template)` 检查 `template` 是否落在 `templateChoices[framework]` 这个子集里，本质是一次集合归属判断。这个分组不是另一份手写清单，而是从扁平的 `templates` 按框架前缀过滤出来的视图，所以只有一份数据源要维护。
③ **失败后的动作**：校验不通过不是抛错退出，而是触发 `prompts` 的 `select` 让用户重选，同时把 `choices` 换成当前框架下的模板列表，交互上顺手，也避免用户被一个报错卡死。
④ **取舍**：联合校验让命令层多一次调用、校验器多一个参数，但把「框架与模板不匹配」这类错误挡在生成之前；反过来只在生成后检查目录结构，等于让用户先吃掉一次下载与安装的时间成本。

**【机制串联】**

`create` 的 `action` 拿到 `options.framework` 与 `options.template` → `validateGivenFramework(framework)` 先判框架在白名单内 → `validateGivenTemplate(framework, template)` 再判模板属于该框架 → 任一失败就走 `prompts({ type: 'select', choices: templateChoices[framework] })` 补全 → 两者都通过才调 `loadTemplate({ projectName, remote, template })`。

**【场景延伸】**

- 用户在 CI 里用 `-f vue -t react-ts` 传了一组矛盾参数，联合校验会立刻失败；如果校验器只判值合法，流程会继续走到复制模板，最后得到一个 `package.json` 写着 react 但目录里是 vue 模板的项目。
- 新增框架 `svelte` 时只需要在 `frameworks` 与 `templates` 里各加一项，`templateChoices` 会自动多出 `svelte` 与 `svelte-ts` 这个分组，校验器不用改，因为它是按分组数据判定的。
- 远程模板路径（`--remote`）跳过这层校验，因为它不来自本地模板清单，所以要单独校验 `template` 是否为一个合法的下载目标，不能把两套校验混在一起。

**【追问】**

- 校验失败该返回 `false` 还是抛错？答：返回布尔值，让命令层决定是重选还是终止；抛错会把「用户输错参数」这种常规情况变成异常路径，调用方还得逐个 catch。
- 为什么不用 TypeScript 类型来保证组合合法？答：类型只能在编译期约束字面量，用户运行时敲进来的字符串是 `string`，运行期必须再校验一次。

**【易错】** 只答「做白名单校验」。单参数白名单拦不住框架与模板的矛盾组合，这题的考点正是「组合关系」而不是「值的合法性」。

### 题目四：`as const` 加 `typeof arr[number]` 是怎么把数组变成联合类型的？为什么不直接手写类型

**【标准答案】**

> `as const` 把数组字面量变成只读元组，元素保留字面量类型；`typeof arr[number]` 取这个元组所有元素类型的联合，于是常量成了唯一数据源，类型从它推导出来。

① **不加 `as const` 的结果**：`const frameworks = ['vue', 'react', 'vanilla']` 推导成 `string[]`，`typeof frameworks[number]` 只能得到 `string`，赋值 `'angular'` 也不报错，类型完全没约束力。
② **加了之后**：数组变成 `readonly ['vue', 'react', 'vanilla']`，索引访问得到 `'vue' | 'react' | 'vanilla'`，`export type Framework = (typeof frameworks)[number]` 就是把这份联合提出来，`frameworks.includes(x)` 也能把 `x` 收窄。
③ **单一数据源的好处**：新增框架只改 `frameworks` 与 `templates` 两个数组，`Framework`、`Template` 自动更新，不存在「加了值忘了改类型」这种不同步；反过来手写 `type Framework = 'vue' | 'react'` 再加一份数组，两处迟早漂移。
④ **取舍**：`as const` 让数组变成只读元组，运行时想 `push` 新值会直接编译报错，这是有意的：这份清单本来就该在编译期固定；真的需要运行时追加，就得显式声明成 `string[]` 并放弃字面量推导，两者不能同时要。

**【机制串联】**

`constants/templates.ts` 里 `as const` 声明数组 → TypeScript 推出只读元组与字面量元素类型 → `typeof frameworks[number]` 提取联合 → `Framework` / `Template` 类型被命令层与校验器引用 → `validateGivenFramework` 的参数类型收窄到三个字面量 → 传 `'angular'` 在 IDE 里直接标红。

**【场景延伸】**

- `prompts` 的 `choices` 可以直接由常量 `map` 生成，`{ title: 'Vue', value: 'vue' }` 里的 `value` 天然是 `Framework` 类型，交互选项与类型定义不会各自维护一份。
- 需要从常量反查文案时用 `Record<Framework, string>` 声明映射表，少一个 key 编译器就报错，比在运行时判空可靠。
- 与后端约定枚举值时同样适用，`as const` 数组加推导出的联合类型可以直接复用到请求参数类型上，避免两套枚举对不上。

**【追问】**

- 为什么是 `typeof arr[number]` 而不是 `keyof typeof arr`？答：`keyof` 得到的是数组的键，包括 `length`、`push` 等方法名，不是元素类型；`[number]` 是索引访问，才拿到元素。
- 去掉 `as const` 之后，`templateChoices[framework]` 的类型会退化成什么，会丢哪一层校验？答：`templates` 退化成 `string[]`，`Template` 变成 `string`，`TemplateChoices` 的 value 也从模板字面量联合退化成 `readonly string[]`，索引访问拿到的就是 `readonly string[]` 而不是具体的模板联合；丢的是「这个模板是否属于这个框架」的编译期组合校验，像 `-f vue -t react-ts` 这样的矛盾参数要等到运行期校验器才会被拦下。
- 枚举能替代这个写法吗？答：能表达相近语义，但枚举会生成运行时代码且不能从现有数组推导，`as const` 更贴合「常量数组本来就是数据」的场景。

**【易错】** 把 `as const` 说成「让数组不可变所以更安全」。它的关键是保留字面量类型，只答不可变就解释不了为什么类型能从 `string` 收窄成三个字面量的联合。

## 验证与边界

- 本文引用的 `cli.ts`、`registerCommand.ts`、`create.ts`、`loadTemplate.ts`、`templates.ts`、`template.ts` 均来自 `dev-cli` 项目真实源码（`packages/cli/src/`），路径可在 graph 中查到。
- 源码文件头部的版权与作者注释为模板头，引用代码时已去除，不影响技术内容。
- `defineConfig` 当前为空实现，是预留扩展点，本文如实标注，不声称其有实际功能。
- 远程模板 URL、模板清单为源码当时的状态，实际项目按需求调整。

## 参考文档

| 技术点 | 说明 | 链接 |
|---|---|---|
| `commander` | Node CLI 框架 | [commander npm](https://www.npmjs.com/package/commander) |
| `prompts` | 交互式提问 | [prompts npm](https://www.npmjs.com/package/prompts) |
| `fs-extra` | 文件操作增强 | [fs-extra npm](https://www.npmjs.com/package/fs-extra) |
| `giget` | 远程模板下载 | [giget GitHub](https://github.com/unjs/giget) |
| `ora` | 终端进度提示 | [ora npm](https://www.npmjs.com/package/ora) |
| `picocolors` | 终端颜色 | [picocolors npm](https://www.npmjs.com/package/picocolors) |
| `TypeScript` | as const 与类型推导 | [TypeScript 官网](https://www.typescriptlang.org/) |

## 总结

CLI 脚手架的架构分四层：入口层（`cli.ts` 副作用导入命令）、命令层（`create` 等定义参数与交互）、工具层（`loadTemplate`、校验器、logger）、数据层（模板常量与类型）。`registerCommand` 接收命令构造函数统一注册，实现命令定义与注册解耦。`create` 命令参数优先、交互兜底，用校验器拦截框架与模板的组合非法。`loadTemplate` 支持本地复制与远程 giget 下载双路径，源码记录了从 GitHub API 到 codeload 直链的取舍。类型用 `as const` 加 `typeof arr[number]` 从常量推导，常量成为单一数据源。核心设计思想是：集中注册、参数优先、常量驱动类型、本地远程双路径覆盖不同场景。
