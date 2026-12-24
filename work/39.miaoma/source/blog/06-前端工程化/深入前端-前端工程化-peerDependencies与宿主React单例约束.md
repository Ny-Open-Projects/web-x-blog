# 深入前端: 前端工程化-peerDependencies与宿主React单例约束

组件库发包时最容易出事的地方不是组件写错，而是依赖放错位置。把 React 写进 `dependencies`，用户装完会得到两份 React；把它写进 `peerDependencies`，用户装的版本又可能跟库里假设的不一样，hooks 在运行时拿不到 dispatcher。本文只讲这一层：两个包各自声明了什么，为什么必须让宿主提供单例，以及双份实例在容器里到底怎么炸。组件目录四文件、包结构分层与产物格式已经在前面讲过，这里不重复。

## 纲要

本文只讨论 peerDependencies 的声明口径、宿主 React 单例约束与双份实例故障，B3 的三层包结构与装配契约、U-07 的单组件目录、U-09 的双格式产物都不在这里展开。实测在容器本地盘完成：两份独立的 React 18.2.0 安装，库侧组件用自己那份 hook，宿主用自己那份服务端渲染器；另测严格相等 peer 声明下安装 React 17 的实际行为。

- `dependencies` 空对象与 peerDependencies 三行分别意味着什么
- UI 包与 hooks 包的 peer 声明差异，以及 `workspace:*` 的发布风险
- 双份 React 下 hooks 的真实报错与注入同一份 React 后的对照
- 严格版本约束 18.2.0 换来的确定性与升级成本
- 怎么用安装树和运行时探针提前发现单例被破坏

## 一、两份 package.json 里真正重要的字段

先看 UI 包。去掉脚本与开发依赖后，关键字段如下，包名与描述已脱敏。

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

hooks 包更短：

```json
{
  "name": "@acme/hooks",
  "type": "module",
  "main": "es/index.js",
  "module": "es/index.js",
  "files": ["build"],
  "dependencies": {},
  "peerDependencies": {
    "react": "18.2.0"
  }
}
```

| 字段 | UI 包 | hooks 包 | 含义 |
|---|---|---|---|
| `dependencies` | 空对象 | 空对象 | 不把 React 等重依赖塞进自己的安装树 |
| `react` | 18.2.0 | 18.2.0 | 要求宿主提供这个精确版本 |
| `styled-components` | 6.1.11 | 未声明 | 只有 UI 包直接依赖它 |
| 内部包 | `workspace:*` | 无 | UI 包要求宿主提供 hooks 包 |
| `files` | `es` | `build` | hooks 包的清单与入口目录不一致，另文讨论 |

`dependencies: {}` 是整份配置里最值得先看的一行。它不是忘了写，而是明确的架构决定：React、样式库和内部 hooks 都不由组件库自己安装。理由不是省几个字节，而是 React 的 hook 机制依赖模块级单例。React 的 dispatcher 存在它自己的模块变量里，渲染器在调用组件前把 dispatcher 写进去，组件里的 `useState` 从同一个模块变量里读。库里若有一份独立的 React，`useState` 读的就是另一块内存，永远拿不到宿主渲染器写入的值。

`peerDependencies` 表达的正是这件事：我不自带，你准备好。它不是建议，现代包管理器在安装时会解析并尽量满足它，只是「满足」的方式在不同工具里不一样，后面会看到根项目上的严格版本并不总是被硬性拒绝。

## 二、为什么 UI 包还声明了 hooks 包

容器扫描显示，UI 包到 hooks 包的跨包依赖只有一条边，出现在 Button 的实现文件里：

```tsx
import { useDisclosure } from '@acme/hooks'
```

源码里 `useDisclosure()` 的返回值被丢掉了，具体行为问题属于复合组件篇，这里只看依赖方向：UI 包在运行时真正需要 hooks 包的模块。既然需要，为什么它不写进 `dependencies`，让包管理器自动装一份？

三个原因。第一，hooks 包自己声明了 React 为 peer，如果 UI 包把 hooks 放进 dependencies，安装树里可能出现两份 hooks，而它们各自面对同一份宿主 React，状态逻辑虽然能跑，但版本升级会出现两个节奏。第二，内部包通常和 UI 包同批发版，锁死在一个版本里能避免「UI 是新版、hooks 是旧版」这种组合爆炸。第三，把内部包交给宿主，宿主可以在 monorepo 里用别名统一指向工作区源码，开发体验一致。

代价是 `workspace:*` 这个写法。它在工作区里表示「引用本工作区同版本包」，pnpm 发布时会把它改写成具体版本号；如果绕过这一步直接用其他工具发布，某些消费者会拿到一个字面量版本范围，解析直接失败。稳妥做法是在发布流水线里先跑一次 pack 并检查 tarball 里的 `package.json`，确认 `workspace:` 已经被替换。这不是猜测出来的风险，而是协议本身的语义：工作区协议只在仓库内有意义，出了仓库必须有具体版本。

## 三、双份 React 的实测

容器里建了两棵完全独立的安装树，都装 React 18.2.0 与 React 18.2.0 的服务端渲染器。库侧组件用自己那棵树里的 `useState`，宿主用自己那棵树里的 `renderToString`。两侧版本号完全相同，唯一差别是模块实例不是同一个。

```js
// 库侧：从自己的 node_modules 拿 React
const React = require('react')
exports.Widget = function Widget() {
  const [n] = React.useState(7)
  return React.createElement('span', null, 'value=' + n)
}
```

```js
// 宿主：从自己的 node_modules 拿渲染器
const React = require('react')
const { renderToString } = require('react-dom/server')
const { Widget } = require('/tmp/u08/lib/widget.cjs')
try {
  console.log(renderToString(React.createElement(Widget)))
} catch (e) {
  console.log(e.message.split('\n')[0])
}
```

实测输出：

```text
host-react=18.2.0
lib-react=18.2.0
error=Cannot read properties of null (reading 'useState')
```

版本号一模一样，仍然失败。原因就是 dispatcher 为 null：宿主的渲染器写入了自己那份 React 的模块变量，库组件读的是另一份，那里从没被写入过。在客户端渲染路径上，同一类问题常表现为 Invalid hook call，提示里会附上 React 副本数的诊断信息；服务端这条路径直接以空引用失败，报错更短，也更难一眼看出根因。

对照实验把 React 从宿主注入库组件：

```js
exports.makeWidget = function makeWidget(React) {
  return function Widget() {
    const [n] = React.useState(7)
    return React.createElement('span', null, 'value=' + n)
  }
}
```

宿主传入自己的 React 后，输出变成：

```text
injected-html=<span>value=7</span>
```

两相对比说明得很清楚：问题不在 hook 写法，而在 hook 来自哪个模块实例。只要两侧共享同一个 React 对象，同一份组件代码就能正常渲染。

```mermaid
graph TD
    H["宿主 React 实例 A"] -->|写入 dispatcher| D["模块变量 A"]
    L["库自带 React 实例 B"] -->|读取 useState| E["模块变量 B"]
    D -. 不共享 .-> E
    R["宿主 renderToString"] --> H
    C["库组件"] --> L
    X["报错 dispatcher 为 null"] --> E
    H2["宿主 React 实例 A"] -->|注入| C2["库组件"] --> H2
```

图下半部分是修复形态：库组件不自己 import React 实例，而是从宿主拿到同一个引用。真实组件库通常不做显式注入，而是靠 peerDependencies 保证解析结果只有一份，两者的目标完全相同。

## 四、严格版本声明的实际约束力

两个包都把 React 写成 `18.2.0`，而不是 `^18.2.0` 或 `>=17`。这带来确定性：库里用到的 hook 行为、服务端渲染行为、类型定义都能对准一个版本，不会因为宿主升到 18.3 而出现行为差异。升级必须由库作者显式改声明并发版，节奏可控。

代价也明显。宿主想升 React 19，必须先等组件库发新版；多个内部库都写死同一个版本时，升级要协调一批包。对内部组件库这是可接受的，因为版本节奏本来就该统一；对要发布给外部的产品，通常会放宽到主版本区间，并用 CI 矩阵覆盖区间两端。

严格声明是否会被包管理器强制执行，我做了第四组实验：建一个根项目，`peerDependencies` 声明 React 18.2.0，然后安装 React 17.0.2。结果是安装成功，输出只有一行 `added 4 packages in 4s`。也就是说，npm 10.8.2 在根项目这个位置上并没有因为 peer 不满足而中止。这个结果不是说 peer 没有意义，而是提醒：**声明只是给包管理器的输入，真正的判据是安装树里最终有几份 React、版本是否一致**。发布前应该用 `npm ls react` 或等价工具看实际树，而不是只看声明写对了没有。

需要区分两种场景：把库安装到宿主项目时，npm 会尝试自动安装缺失 peer 并对冲突给出 ERESOLVE；而直接在根项目上写 peer 再装依赖，解析器对待它的严格程度并不一样。实验覆盖的是后者，结论也只在这个范围内成立。

## 五、用安装树和运行时探针提前发现

可以把单例约束变成两条自动检查。

第一条是安装树检查。打包后的包装进干净目录，跑 `npm ls react styled-components`，要求每个包只有一条版本解析结果。如果树里出现两份 React，无论版本是否相同都要当作失败处理，因为模块实例已经分开。对 pnpm 工作区还要注意 `node-linker` 与提升策略，硬链接不等于同一实例，解析路径才是判据。

第二条是运行时探针。在库的入口临时导出一个函数，返回 `React.version` 与一个模块级标识；宿主渲染时打印两侧标识，断言相等。更贴近真实故障的探针是让库组件调用一个 hook 并渲染，宿主用 `renderToString` 捕获异常。实验里这条路径给出了明确的空引用报错，把它做成流水线用例，任何双份实例都会立刻失败。

| 检查 | 输入 | 通过条件 | 能发现的问题 |
|---|---|---|---|
| `npm ls react` | 打包后安装树 | 单一版本、单条路径 | 重复安装、版本漂移 |
| 版本探针 | 库导出的 `React.version` | 两侧相等 | 跨大版本混装 |
| hook 渲染探针 | 宿主 `renderToString` | 无异常且输出一致 | 双实例 dispatcher 丢失 |
| pack 清单检查 | tarball 里的 `package.json` | `workspace:` 已改写 | 发布协议残留 |

四种检查互补。树检查看静态结构，版本探针看解析结果，渲染探针看真实路径，清单检查看发布链路。只做其中一种，都会在某种组合下漏掉问题。

## 六、四个常见卡点

难点一：peer 写对了仍然装出两份。原因是 monorepo 里的提升、别名与不同包管理器策略，会让解析路径分叉。解法是把判据从「声明是否正确」改成「解析路径是否唯一」，在干净消费者里打印 `require.resolve('react')` 与库的解析结果做对比。

难点二：版本号相同仍报 hook 错。实验已经证明，18.2.0 对 18.2.0 只要实例不同就会失败。解法是在故障排查时先数实例再查版本，不要被相同的版本号误导。客户端环境可以使用 React 自带的诊断提示，服务端环境则要靠渲染探针。

难点三：内部包用 `workspace:*` 发布。工作区协议只在仓库内有效，发布时要改写。解法是在发布前跑 pack 并读取 tarball 里的 `package.json`，确认字段已被替换成具体版本；这一步应放在流水线里，不能依赖发起人记得。

难点四：严格版本拖慢升级。18.2.0 的精确声明保证确定性，但宿主升级要等库发版。折中做法是对外发布时用主版本区间并在 CI 跑两端矩阵，内部库保持精确版本。选择前先确认使用者范围，别把内部约定直接套到外部包上。

## API 速览

| 字段 | 位置 | 当前值 | 作用 |
|---|---|---|---|
| `dependencies` | 两包 `package.json` | 空对象 | 不让库自带 React 与样式库 |
| `peerDependencies.react` | 两包 | `18.2.0` | 要求宿主提供精确版本 |
| `peerDependencies.styled-components` | UI 包 | `6.1.11` | 样式库也由宿主提供 |
| `peerDependencies.@acme/hooks` | UI 包 | `workspace:*` | 内部包同版本协作 |
| `main` / `module` | 两包 | `es/index.js` | 入口文件，与 peer 无关但影响解析 |
| `npm ls react` | 消费者侧 | 命令 | 检查实际安装树 |
| `renderToString` | 探针 | React 服务端 API | 触发 dispatcher 缺失的真实报错 |

## Demo 简单示例

下面是一段最小渲染探针，代码来自容器实验，包名与文案已脱敏，版权头已删除。

```js
const React = require('react')
const { renderToString } = require('react-dom/server')
const { Widget, reactVersion } = require('/tmp/u08/lib/widget.cjs')

console.log('host=' + require('react/package.json').version)
console.log('lib=' + reactVersion)
try {
  console.log(renderToString(React.createElement(Widget)))
} catch (e) {
  console.log('fail=' + e.message.split('\n')[0])
}
```

双实例输出 `fail=Cannot read properties of null (reading 'useState')`；把库组件改成从宿主注入 React 后，输出 `injected-html=<span>value=7</span>`。这段探针可以直接复制到流水线的消费者验证步骤里，不需要浏览器。

## 项目难点与解决方案

（本节按排查顺序补充一次完整定位过程。）

先确认报错路径。服务端出现空引用，客户端出现 Invalid hook call，都先怀疑实例数，不要先改组件代码。再打印 `require.resolve` 结果，看库侧与宿主侧是否指向同一个文件。若路径不同，回到安装树查是谁引入了第二份，常见来源是某个依赖把 React 写进了 `dependencies`。

路径相同但版本不同，说明 peer 范围太宽或锁文件里残留旧版本，需要清锁重装。路径与版本都相同仍报错，检查是否在库里做了 React 的深层导入，比如从 `react/cjs/react.development` 直接引用，绕过了主入口的实例。

修复后要重新跑渲染探针，而不是只看安装树。安装树正确但运行时仍失败的情况虽然少见，却正好说明静态检查不能代替真实调用。

## 面试考点精讲

### 题目1：React 为什么要放在 peerDependencies 而不是 dependencies，放错了会怎样

【标准答案】

核心原因是 React 的 hook 依赖模块级单例，不是普通的函数调用。分三点回答。

① 机制层面。React 在渲染前把当前 dispatcher 写进自己模块的变量，组件里的 `useState`、`useEffect` 从同一个变量读取。如果库自带一份 React，库组件读到的是另一块内存，dispatcher 永远是空的。实验里两份 18.2.0 的 React 和服务端渲染器组合，报错是 `Cannot read properties of null (reading 'useState')`；把宿主 React 注入库组件后，同一段代码立刻渲染出正常结果。这证明问题在实例，不在版本。

② 依赖治理层面。React 与应用状态、渲染器、第三方库共享同一份运行时。若每个库都自带一份，安装树里会出现多份副本，体积增加只是其次，主要后果是 hook 失效、Context 不共享、事件系统分裂。把它声明为 peer，等于是把「谁提供 React」的决定权交给宿主，所有库围绕同一个实例工作。

③ 版本协商层面。peerDependencies 让包管理器有机会在安装时检查宿主版本是否满足要求，范围不匹配时给出 ERESOLVE 或警告。虽然根项目上的严格 peer 并不总被硬性拒绝，但声明仍然是工具与人工排查的依据。真正可靠的判据是安装树里解析路径唯一。

反过来说，什么依赖适合放 dependencies？那些可以被安全复制、不要求跨包共享单例的纯工具库，比如颜色计算、小型工具函数。判断标准就是：这份代码内部有没有状态或模块级变量必须全场唯一。

【场景延伸】

- 一个微前端主应用加载多个子应用，每个子应用都自带 React。页面能打开但弹窗组件的 Context 状态在不同子应用间不共享，切主题只对一部分生效。统一改为外部化 React 后问题消失。
- 组件库里有个颜色工具包，被十几个组件引用。这类包适合放 dependencies，因为复制到多份也不会破坏单例语义，还能避免版本协商成本。
- 服务端渲染应用把 React 放进 dependencies，构建工具又打进一份到服务端 bundle，运行时出现两份。处理方式是把 React 声明为 external 并统一由运行环境提供。

【追问】

- 问：peerDependencies 里写 React 18.2.0 和写 `^18.2.0` 有什么区别？答：前者要求精确版本，确定性高但升级要等库发版；后者允许同主版本升级，灵活但行为差异风险由宿主承担。内部库常用精确版本，对外库常用主版本区间加 CI 矩阵。
- 问：版本号完全一样为什么还会出现两份实例？答：因为 npm 的解析结果看的是模块路径，不是版本字符串。两条不同的 node_modules 路径下各有一份 18.2.0，就是两个模块实例，模块变量不共享。实验里这种组合直接报 dispatcher 为空。
- 问：怎么快速判断当前项目里有几份 React？答：跑 `npm ls react` 看树，再在库侧和宿主侧分别打印 `require.resolve('react')` 对比路径。树检查发现重复安装，路径检查发现绕过解析的深层引用。

【易错】

最常见的错是看到版本号一致就排除 React 重复问题，实验直接否定了这个判断。第二个错是把 peerDependencies 当成装不上依赖时的兜底，它不负责安装成功，只负责表达约束与参与协商。第三个错是所有依赖都往 peer 里塞，结果宿主被迫装一堆与自己无关的包，应该只外部化那些要求单例或体积很大的库。

### 题目2：UI 包把 hooks 包写成 peerDependencies 里的 workspace:*，这样做有什么收益和风险

【标准答案】

这个写法在服务内部包时有明确收益，但要配合发布流程才安全。

① 收益层。工作区内 `workspace:*` 表示引用同版本本地包，开发和构建时不需要先发版再安装，改 hooks 立刻能在 UI 包里看到。容器扫描确认两包之间只有一条跨包依赖，出现在 Button 的实现文件里，依赖面很小，用同版本绑定能把组合数量压到最低。UI 包自己不装一份 hooks，也避免内部包出现两个版本。

② 风险层。工作区协议只在仓库内有意义。发布到外部后，消费者并不认识 `workspace:*`；pnpm 发布会把它改写成具体版本，但如果打包流程绕过了这一步，tarball 里的 `package.json` 可能原样留下这个字段，安装时解析失败。另一个风险是内部包单独升级：UI 包声明跟着工作区走，容易在没有显式版本变更的情况下产生不兼容组合。

③ 做法层。发布前跑 `npm pack --dry-run` 或直接解包检查，确认 `package.json` 里的内部依赖已经是具体版本；CI 里加一个干净消费者步骤，只安装发布物，逐个 import UI 包与 hooks 包的公开符号。若两者都要对外发布，建议给它们独立版本号，并在 UI 包里写明确的版本范围而不是工作区协议。

【场景延伸】

- 组件库拆成五个内部包，全部用 `workspace:*` 互联。开发期很顺，发布时如果逐包手工发，很容易出现某个包仍是旧版本引用。用统一发布脚本一次性改写并校验最稳。
- 内部包暂时不打算对外发布，只想随 UI 包一起打进产物。这时应把它改成 dependencies 或直接内联到源码，而不是留在 peer 里让宿主承担解析责任。
- 消费者用的是 npm，仓库用的是 pnpm。即使发布时协议被 pnpm 改写，安装树形状仍可能与工作区不同，所以干净消费者验证必须覆盖 npm。

【追问】

- 问：`workspace:*` 发布后一定会出问题吗？答：不一定。pnpm 会在发布时改写成具体版本，这是正常路径。风险在于流程绕过改写或消费者工具不认识残留协议，所以要用 pack 后检查来兜底。
- 问：内部包放 dependencies 会不会更简单？答：会更简单，代价是多一份安装与多一个版本节奏。若内部包要求与 UI 包共享 React 单例或状态，放 dependencies 还可能产生第二份实例，此时 peer 更合适。
- 问：怎么知道 UI 包到底在运行时用没用 hooks 包？答：扫源码里的 import 边。容器扫描结果为 26 个文件、37 条内部边，跨包边只有 UI 指向 hooks 的一条，位于 Button 实现文件。

【易错】

第一个错是把 `workspace:*` 当成普通版本范围写进对外发布的包，没做 pack 后检查。第二个错是看到 hooks 包只在一条边里被使用，就把它从 peer 改成 dependencies 省事，忽略版本节奏与单例约束。第三个错是只允许 pnpm 消费者，不验证 npm 场景，导致解析器差异被掩盖。

### 题目3：用户说装了你的组件库后报 Invalid hook call，你的完整排查路径是什么

【标准答案】

按从静态到动态、从结构到行为的顺序排查，可以避免盲目改代码。

① 先看错误发生的路径。服务端报 dispatcher 为空，客户端报 Invalid hook call，本质都是 hook 读到了另一份 React。先记录报错来自哪个库文件，确认调用栈里有没有进入组件库的 hook 封装。如果调用栈全在用户代码里，问题可能在用户自己的调用方式。

② 再数实例。跑 `npm ls react`，看树里是否出现两个版本或两条路径。再分别在宿主和库侧打印 `require.resolve('react')`，路径不同即判定双实例。即使版本字符串相同，也不能排除这个原因，实验里两个 18.2.0 的实例同样失败。

③ 然后查是谁引入了第二份。常见来源有两类：某个依赖把 React 写进了 dependencies，或者构建配置把 React 打进了 bundle 而没有 external。前者改依赖声明或加覆盖规则，后者改打包 external 列表。修复后重新跑安装树检查，确认只剩一条解析路径。

④ 最后跑真实渲染探针。让库组件调用一个 hook，宿主用 `renderToString` 或浏览器渲染，断言输出与注入同一份 React 时一致。只有静态结构检查通过、动态探针也通过，才算修复完成。只改声明不重跑探针，很容易留下构建缓存里的旧副本。

【场景延伸】

- 用户项目用了 monorepo，依赖提升后根 node_modules 有一份 React，某个子包内部还有一份。此时 `npm ls react` 能看到两条路径，修复方式是统一提升策略或把 React 显式声明为根依赖。
- 组件库同时提供 ESM 与 CJS 产物，用户在不同入口下拿到不同文件，而两份文件各自引用了不同的 React。这时要检查产物的外部化配置，确保两种格式都把 React 留在外部。
- 报错只在生产构建出现，开发环境正常。多半是生产配置把 React 内联打包了，检查 external 与 treeshaking 配置，再比较两份产物的模块列表。

【追问】

- 问：`npm ls react` 只有一条路径，能排除双实例吗？答：不能百分百排除。若库里用了深层导入或构建产物内联了 React，树上看不出来。补一个 `require.resolve` 对比或渲染探针更稳。
- 问：修复时该改 peerDependencies 还是改 dependencies？答：React 应该在 peer。若发现某个库把 React 放进了 dependencies，要改的是那个库；若用户项目自己没装 React，应让用户显式安装，而不是让组件库自带。
- 问：为什么注入同一份 React 后实验就成功了？答：因为 hook 读取的 dispatcher 与渲染器写入的是同一个模块变量。实例统一后，机制本身没有变化，组件代码也不需要改。

【易错】

第一个错是被相同版本号迷惑，跳过实例数检查。第二个错是直接改组件，把 hook 换成别的实现，掩盖了依赖问题，后续别的 hook 还会炸。第三个错是只修安装树不跑渲染探针，构建缓存或深层引用仍可能让故障重现。

## 参考文档

- https://legacy.reactjs.org/docs/hooks-rules.html
- https://react.dev/warnings/invalid-hook-call-warning
- https://docs.npmjs.com/cli/v10/configuring-npm/package-json#peerdependencies
- https://docs.npmjs.com/cli/v10/commands/npm-ls
- https://pnpm.io/workspaces
- https://pnpm.io/cli/publish
- https://nodejs.org/api/modules.html#modules-all-together
- https://react.dev/reference/react-dom/server/renderToString

## 总结

peerDependencies 解决的不是体积问题，而是单例问题。两份 package.json 把 React 与样式库交给宿主，UI 包还把内部 hooks 包一并交给宿主，换来一条清晰的依赖方向。容器实验给出了最有力的证据：两边都是 React 18.2.0，只要实例不同，hook 就在渲染时拿到空 dispatcher；把同一份 React 注入库组件，同一段代码立刻正常工作。声明写对只是起点，安装树唯一、解析路径一致、渲染探针通过，三者都满足才算真正守住约束。
