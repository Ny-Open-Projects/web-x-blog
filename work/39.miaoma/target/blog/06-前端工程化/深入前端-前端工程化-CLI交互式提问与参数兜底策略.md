# 深入前端: 前端工程化-CLI交互式提问与参数兜底策略

> 基于 `dev-cli` 真实源码：`create` 命令里参数怎么声明、校验怎么挡住非法值、`prompts` 交互兜底怎么写、choices 按框架联动怎么实现。本篇只拆交互策略这一层。

## 纲要

- CLI 输入的三条来源路径：参数、交互、环境
- 参数优先：commander 的声明与解析
- 校验层：两个 validate 函数的守门逻辑
- 交互兜底：prompts 的提问模型
- choices 按框架联动的实现
- 默认值与非交互环境的降级
- 失败收尾：报错输出与退出码

## 问题背景：CLI 的输入来自三条路径

脚手架的每个命令都要回答同一个问题：运行所需的输入从哪里来。以 `create` 命令为例，它需要知道项目名、框架、模板三个输入。这三个输入可能来自命令行参数（`my-cli create demo -f vue`）、可能来自运行中的交互式提问（终端里出现选择题让用户挑）、也可能在自动化环境里由脚本环境提供。

三条来源的优先级设计决定了 CLI 的可用性。交互式提问对人类友好，但在持续集成脚本里会永久挂起；命令行参数对脚本友好，但要求使用者记住每个参数。源码里的顺序是：**参数优先、校验把关、交互兜底**。参数给足且合法就直接往下走；参数缺失或非法，才发起交互式提问；交互也拿不到输入，就报错退出。

这个顺序在源码里体现为一段清晰的条件链：先取 `options` 里的 `framework` 与 `template`，用校验函数判断合法性，不合法则 `await prompts` 提问补全，最后再兜底校验一次。理解这条链，比记住任何一个提问 API 都重要。

```mermaid
flowchart TB
    A[命令执行] --> B{参数已给?}
    B -- 已给 --> C{校验通过?}
    C -- 通过 --> D[快路径: 直接执行]
    C -- 不通过 --> E[慢路径: prompts 提问]
    B -- 缺失 --> E
    E --> F{拿到输入?}
    F -- 是 --> D
    F -- 用户取消或为空 --> G[报错 + 退出码 1]
    D --> H[加载模板]
    G --> I[结束]
```

## 参数优先：commander 的声明与解析

`create` 命令的参数声明用的是 commander 的链式 API，真实源码结构如下：

```javascript
export const create = (program) =>
    program
        .createCommand('create')
        .arguments('<project-name>')
        .option('-f, --framework <framework>', 'framework')
        .option('-t, --template <template>', 'template')
        .option('-r, --remote', 'remote template')
        .action(async (projectName, options) => {
            // 参数优先：从 options 里取，不合法再交互
        })
```

这段声明里有三个值得注意的细节。第一，`arguments('<project-name>')` 用尖括号声明了必选的位置参数，项目名不给就会触发 commander 的缺参提示。第二，`-f` 与 `-t` 两个选项用尖括号接值，表示它们必须有值；`-r` 不接值，是布尔开关，决定走远程模板还是本地模板。第三，`action` 回调按声明顺序拿到 `projectName` 与 `options`，后续所有逻辑都基于这两个输入。

参数声明本身就是交互策略的一部分：**每一个用参数声明的输入，都必须在交互兜底里有对应的提问**，否则不传参数的普通用户就无法使用命令。源码里 `-f` 对应框架选择题、`-t` 对应模板选择题，两条兜底路径与参数一一对应，这是设计完整性的直接体现。

## 校验层：validateGivenFramework 与 validateGivenTemplate

参数给了值不等于值合法。用户可能拼错框架名、给出该框架下不存在的模板。源码用两个纯函数守门：

```javascript
export const validateGivenFramework = (framework) =>
    frameworks.includes(framework)
```

框架校验直接查白名单，`frameworks` 是常量表里声明的 `vue`、`react`、`vanilla` 三项。用 `includes` 判断意味着未知框架一律拒绝，哪怕拼写只差一个字母。

模板校验更进一步，它依赖框架与模板的对应关系：

```javascript
export const validateGivenTemplate = (framework, template) => {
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

每个框架有自己的模板清单：vue 对应 `vue-ts` 与 `vue`，react 对应 `react-ts` 与 `react`，vanilla 对应 `vanilla-ts` 与 `vanilla`。校验的逻辑是「该框架下是否存在这个模板」，`react-ts` 在 react 下合法、在 vue 下非法。未知框架直接返回 false。

校验层存在的意义是决定流程走向：**校验通过走参数快路径，校验失败或参数缺失走交互慢路径**。两个校验函数都是无副作用的纯函数，可以单独测试，这也是把校验从流程里抽出来当独立函数的收益。

## 交互兜底：prompts 的提问模型

交互能力由 `prompts` 库承担。提问函数接收一个描述对象，`await` 它的返回值，用户的选择落在以 `name` 为键的结果对象上。下面用两个最小示例说明它的基本模型。

两个提问类型覆盖了 CLI 最常用的场景：

```javascript
// 文本提问：收集自由输入
const res = await prompts({
    type: 'text',
    name: 'name',
    message: '你叫什么名字？'
})

// 选择提问：从固定选项里挑一个
const res2 = await prompts({
    type: 'select',
    name: 'hobby',
    message: 'What is your hobby?',
    choices: [
        { title: '游戏', value: 'game' },
        { title: '画画', value: 'draw' },
        { title: '音乐', value: 'music' }
    ]
})
```

`type` 决定交互形态：`text` 是自由输入，`select` 是单选列表。`message` 是提示语，`choices` 里 `title` 给人看、`value` 给程序用，用户选「游戏」，程序拿到 `game`。演示里最后打印「欢迎你某某，你的爱好是某某」，取的正是结果对象上的键。

真实项目里的框架提问就是 select 类型：

```javascript
const response = await prompts({
    type: 'select',
    choices: [
        { title: 'Vue', value: 'vue' },
        { title: 'React', value: 'react' },
        { title: 'Vanilla', value: 'vanilla' }
    ],
    name: 'framework',
    message: 'What is your framework?'
})
framework = response.framework
```

### choices 按框架联动的实现

模板提问不是静态写死的，它依赖前一步选出的框架：

```javascript
const choices = templateChoices[framework]
const response = await prompts({
    type: 'select',
    choices,
    name: 'template',
    message: 'What is your template?'
})
template = response.template
```

`templateChoices` 是常量表里的映射对象，按框架返回对应的模板清单。这个联动设计把两个提问串成了有依赖的序列：先选框架、再按框架过滤模板，用户永远不会选到「vue 框架配 react 模板」的组合。**交互顺序必须遵循数据依赖方向**，模板依赖框架，所以框架必须先问；反过来先问模板，choices 就无从构造。

联动还有校验层的一致性收益：`templateChoices` 既是提问的选项来源，也是 `validateGivenTemplate` 的校验依据，同一份常量表驱动两处逻辑，交互给用户的选项与校验放行的值天然一致，不存在「能选但校验不过」的裂缝。

### 默认值 initial

`prompts` 支持 `initial`：select 指定默认选中项、text 预填文本。若框架清单要默认 Vue，在框架提问里加 `initial: 0`；项目名是位置参数，缺省值要走 `arguments('[project-name]')` 加 `options.name ?? path.basename(cwd)`，与 `initial` 无关。默认值的选择原则是让最高频场景零输入，低频选项才留给用户显式挑选。

## 非交互环境的降级策略

交互式提问依赖终端的 TTY 环境。在持续集成脚本、CI 流水线里执行 CLI 时没有交互终端，`select` 提问会永久挂起，流水线直接卡死。降级策略的设计因此成为交互策略的必答题。

源码体现的分层是：**参数齐全且合法时完全不触发提问**，这是自动化场景的自然通路：CI 里把 `-f`、`-t` 全部写进命令行，流程全程无交互。这一层的保证来自「参数优先」的顺序设计，交互只在参数缺失时作为兜底出现。

自动化场景还有一个隐性约束：报错要可观测。人类用户选错了框架，终端里看到红色错误提示就够了；CI 里则要求错误信息能被脚本捕获，退出码必须非零，流水线才能正确标记失败。

## 失败收尾：报错输出与退出码

交互兜底也不是万能的：某些环境下用户直接取消提问、或校验最终仍然失败，流程必须有明确的收尾。源码的处理是显式报错并退出：

```javascript
if (!framework || !template) {
    logger.error(pc.red('Invalid framework or template'))
    process.exit(1)
}
```

`logger.error` 输出错误信息，`pc.red` 把文本染成红色增强终端可读性，`process.exit(1)` 以非零退出码结束进程。三件套齐了：人类用户看得见、脚本程序判得出、进程状态正确。不过要承认一处局限：这里的文案只到字段组粒度——`Invalid framework or template` 把两个字段并列，看文案判断不出究竟是哪一个非法；要精确到字段，得拆成两条 `if`，分别输出 `Invalid framework: xxx` 与 `Invalid template: xxx`。

## API 速览

| API | 来源 | 说明 |
|---|---|---|
| `.createCommand('create')` | commander | 创建子命令 |
| `.arguments('<project-name>')` | commander | 必选位置参数声明 |
| `.option('-f, --framework <framework>', ...) ` | commander | 接值选项，尖括号表示必填值 |
| `.option('-r, --remote', ...)` | commander | 布尔开关选项，不接值 |
| `.action(async (positional, options) => ...)` | commander | 命令执行回调 |
| `prompts({ type, name, message })` | prompts | 发起提问，await 拿结果对象 |
| `type: 'text'` | prompts | 自由输入型提问 |
| `type: 'select'` | prompts | 单选列表型提问 |
| `choices: [{ title, value }]` | prompts | title 给人看、value 给程序用 |
| `initial` | prompts | 提问的默认值 |
| `validateGivenFramework` | 项目源码 | 框架白名单校验 |
| `validateGivenTemplate` | 项目源码 | 框架与模板的匹配校验 |
| `templateChoices[framework]` | 项目源码 | 按框架联动的模板选项表 |
| `process.exit(1)` | Node | 非零退出码结束进程 |

## Demo 简单示例

```javascript
// commands/base/create.ts：参数优先、校验把关、交互兜底的完整链
export const create = (program) =>
    program
        .createCommand('create')
        .arguments('<project-name>')
        .option('-f, --framework <framework>', 'framework')
        .option('-t, --template <template>', 'template')
        .action(async (projectName, options) => {
            let { framework, template } = options

            // 校验失败或缺失，才发起交互
            if (!framework || !validateGivenFramework(framework)) {
                const response = await prompts({
                    type: 'select',
                    choices: [
                        { title: 'Vue', value: 'vue' },
                        { title: 'React', value: 'react' },
                        { title: 'Vanilla', value: 'vanilla' }
                    ],
                    name: 'framework',
                    message: 'What is your framework?'
                })
                framework = response.framework
            }

            const choices = templateChoices[framework]
            if (!template || !validateGivenTemplate(framework, template)) {
                const response = await prompts({
                    type: 'select',
                    choices,
                    name: 'template',
                    message: 'What is your template?'
                })
                template = response.template
            }

            if (!framework || !template) {
                logger.error(pc.red('Invalid framework or template'))
                process.exit(1)
            }

            logger.info(pc.green(`Create project ${projectName} with ${framework} and ${template}`))
            await loadTemplate({ projectName, template })
        })
```

```bash
# 快路径：参数齐全且合法，全程无交互
my-cli create demo -f vue -t vue-ts

# 兜底路径：只给项目名，终端里走两轮选择题
my-cli create demo

# 自动化路径：CI 环境下参数必须给全，否则 select 提问挂起
my-cli create demo -f react -t react-ts
```

上面三条命令实际是两条路径加一个环境前提：快路径（`my-cli create demo -f vue -t vue-ts` 与 `my-cli create demo -f react -t react-ts`）验证零提问直通，兜底路径（`my-cli create demo`）验证 choices 按框架联动。非 TTY 环境属于第三种输入来源的降级，本篇只给方案不给实现。

## 项目难点与解决方案

### 难点一：交互提问能选到的值，校验却不通过

- 现状：用户在选择题里选了某模板，后续校验报非法。
- 原因：提问的 choices 与校验的白名单各写一份，内容漂移。
- 解法：同一份常量表（`templateChoices`）同时驱动提问选项与校验逻辑，改模板清单只改一处，两处永远一致。

### 难点二：CI 流水线执行 CLI 时挂起

- 现状：脚本环境里运行 create 命令，流程卡在选择题。
- 原因：参数没给全，触发了交互提问，而 CI 环境没有交互终端。
- 解法：CI 调用一律显式传全 `-f` 与 `-t`；CLI 侧可加环境探测，检测到非 TTY 环境且参数缺失时直接报错退出而不是发起提问。

### 难点三：用户中途取消提问，状态残留

- 现状：提问阶段按取消键，流程带着空值继续往下走或报错信息晦涩。
- 原因：取消时 prompts 返回的对象里对应键为 undefined，流程没有单独处理取消分支。
- 解法：最终兜底校验拦住空值，报错信息点名非法字段并 `process.exit(1)`，保证人类与脚本两种使用者都能正确感知失败。

## 面试考点精讲

### 题目1：脚手架命令的输入为什么要设计成参数优先、交互兜底？两条路径怎么衔接？

**【标准答案】**
> 参数优先保证脚本与自动化场景零交互可跑，交互兜底保证人类用户不记参数也能用，校验函数决定走哪条路。

① **三条输入来源的优先级**：命令行参数、交互式提问、环境输入三者必须定序。真实源码的顺序是先从 `options` 里取 `-f` 与 `-t` 的值，经校验函数判断，合法直接往下走；缺失或非法才发起 `prompts` 提问。这个顺序让两种使用者各得其所。

② **快路径的完整性**：参数声明的每个输入在交互兜底里都有对应提问，`-f` 对应框架选择题、`-t` 对应模板选择题。自动化场景把参数全部写进命令行，全程不触发提问，CI 流水线才不会卡在终端交互上。

③ **衔接的闸门是校验**：`validateGivenFramework` 查框架白名单、`validateGivenTemplate` 查框架与模板的匹配关系，都是无副作用的纯函数。校验通过走快路径、失败走慢路径，校验层的存在让两条路径的切换点明确且可测试。

④ **顺序背后的取舍**：反过来「先问后验」的顺序会把脚本场景逼进交互挂起，把人类场景逼进记参数的负担；参数优先把成本放到了最不敏感的一端（多写两个参数 vs 永久挂起），这是可用性上的明确取舍。

**【场景延伸】**
- 某输入只有极少数用户会改。答：参数声明照常提供，交互提问配 `initial` 默认值，高频场景一路回车，低频用户显式挑选。
- 新增第三个输入维度。答：按同样模式补 option 声明、校验函数、提问三件套，并检查它与其他输入的依赖方向决定提问顺序。

**【追问】**
- 位置参数和选项参数的区别？答：位置参数按声明顺序传入且用尖括号声明必选，选项参数带短横线标志可乱序，布尔开关不接值。
- 非法值为什么也要重新问？答：交互层拿到的 choices 本身就是白名单子集，重问不会产生非法值；参数非法只说明调用方手写有误，用提示语点明后重选成本最低。

**【易错】** 把两条路径说成并列关系。它们是有闸门的串行链，校验函数决定走向，没有校验层就不存在「兜底」的概念。

### 题目2：prompts 的提问模型怎么用？choices 按框架联动的意义是什么？

**【标准答案】**
> prompts 用 type 加 name 加 message 描述一次提问，await 拿结果对象；choices 从常量表按框架取值，保证交互选项与校验白名单同源。

① **提问模型的四要素**：`type` 决定交互形态（`text` 自由输入、`select` 单选列表），`name` 决定结果在返回对象上的键，`message` 是提示语，`select` 额外要 `choices`。`await prompts(...)` 返回以 name 为键的对象，用户选「游戏」程序拿到 `game`，title 与 value 的分离让展示文本与程序取值解耦。

② **联动的实现**：模板提问的 choices 写作 `templateChoices[framework]`，常量表按框架返回 `vue-ts` 与 `vue`、`react-ts` 与 `react`、`vanilla-ts` 与 `vanilla` 各自的清单。框架必须先问，因为模板选项依赖框架的取值，提问顺序遵循数据依赖方向。

③ **联动防住的组合错误**：静态写死的模板列表会让用户选到「vue 框架配 react 模板」这类非法组合，只能靠下游校验报错；联动之后选项集合本身就合法，错误在交互层就被排除，而不是等校验层拦截。

④ **同源驱动的一致性**：`templateChoices` 既是提问选项的来源，也是 `validateGivenTemplate` 校验的依据，一份常量表驱动两处逻辑。交互给用户的选项与校验放行的值天然一致，消灭了「能选但校验不过」这类由两份数据漂移引起的裂缝。

**【场景延伸】**
- 需要用户确认是否覆盖已存在目录。答：加一个 `confirm` 类型的提问，返回布尔值，放在写文件之前，配合取消分支的报错收尾。
- 框架清单要支持插件动态注册。答：把常量表改为注册式结构，提问与校验继续读同一份数据源，同源原则不变。

**【追问】**
- initial 字段做什么？答：声明提问默认值，select 指定默认选中项、text 预填文本，高频场景可以零输入走完流程。
- select 和 autocomplete 的差别？答：select 是固定列表单选，autocomplete 支持输入过滤，选项超过一屏时体验更好。

**【易错】** 提问顺序随意排，把依赖其他答案的提问放在前面。choices 联动依赖前置答案的取值，顺序错了常量表取不到键，提问直接残缺。

### 题目3：CLI 在 CI 环境下怎么保证不挂起？失败收尾要给哪些信息？

**【标准答案】**
> 参数给全则零交互自然通过，非交互环境下参数缺失应直接报错退出；收尾要给可读错误信息加非零退出码。

① **挂起的根因**：交互提问依赖终端 TTY，CI 流水线没有交互终端，`select` 提问会永久等待输入，流水线卡死。触发条件是参数缺失，因为参数优先的设计让提问只在兜底路径出现。

② **自然通路与显式降级**：参数齐全且合法时流程完全不触发提问，这是自动化场景的自然通路，CI 调用把 `-f`、`-t` 全部写进命令行即可。更进一步的显式降级是环境探测：检测到非 TTY 且参数缺失时跳过提问直接报错退出，把「挂起」变成「立刻失败」。

③ **失败收尾三件套**：源码在最终校验处用 `logger.error` 输出错误、`pc.red` 染色增强终端可读性、`process.exit(1)` 以非零退出码结束进程。人类用户看得见、脚本程序判得出、进程状态正确，三者缺一不可。

④ **错误信息的指向性**：报错文案把字段名摆出来（Invalid framework or template），而不是笼统的执行失败，CI 日志里使用者至少知道问题落在 `framework` 与 `template` 这一组参数上。但这句文案是两者并列，定位不到具体哪一个；要精确到字段，需拆成两条 `if` 分别输出 `Invalid framework: xxx` 与 `Invalid template: xxx`。这是可观测性的实际边界，也是退出码之外对人类可读性的补充。

**【场景延伸】**
- CLI 要支持无人值守批量建项目。答：封装一层批量脚本循环调用命令行形式，每次传全参数，断言退出码为零，失败即中断。
- 想在 CI 里保留交互能力调试。答：给 CI 任务分配伪终端运行，仅限调试用途，正式流水线维持无交互约束。

**【追问】**
- 退出码为什么必须非零？答：CI 与脚本按退出码判定成败，交互失败若以零退出，上层流水线会把事故标记为成功。
- 怎么探测交互环境？答：检查进程的标准输入是否为 TTY，非 TTY 视为无交互环境。

**【易错】** 只报错不设退出码，或退出码恒为零。上层自动化无法感知失败，错误在下游环节才暴露，排查成本成倍增加。

## 参考文档

- https://github.com/terkelg/prompts
- https://github.com/tj/commander.js
- https://github.com/pinojs/picocolors
- https://nodejs.org/api/process.html
- https://nodejs.org/en/learn/command-line/how-to-parse-command-line-arguments-in-nodejs
- https://cli.github.com/manual/

## 总结

CLI 交互策略的本质是给三种输入来源定序：参数优先、校验把关、交互兜底。commander 的声明层定义了输入的形态与必选性，validateGivenFramework 与 validateGivenTemplate 两个纯函数充当快慢路径的切换闸门，prompts 的 text 与 select 模型承担人类友好的兜底提问，templateChoices 常量表让提问选项与校验白名单同源、并把提问顺序钉在数据依赖方向上。非交互环境是这套策略的试金石：参数给全自动通过，参数缺失时靠环境探测与最终兜底校验把挂起转化为立刻失败，报错三件套（可读信息、染色、非零退出码）保证人类与脚本都能正确感知结果。交互顺序永远跟着数据依赖走，常量表永远只留一份。
