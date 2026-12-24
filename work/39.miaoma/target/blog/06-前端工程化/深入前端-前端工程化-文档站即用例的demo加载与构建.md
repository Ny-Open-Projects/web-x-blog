# 深入前端: 前端工程化-文档站即用例的demo加载与构建

文档站常被当成发布前的装饰，其实它是组件库里最容易被忽视的一层验证：示例文件既是用户复制的代码，也是类型检查的输入，还是 API 表格的数据来源。本文只看一个很小的问题：一篇 Markdown 里的三行 `<code src>` 是怎么把独立的 tsx 文件变成可运行示例的，构建出来的站点又凭什么证明这些示例真的被装进产物。包结构、产物格式与主题变量都不在这里重复讲。

## 纲要

本文只讲文档站的示例加载链路、配置项与 demo 目录的关系，以及既有构建产物能证明什么、不能证明什么。包结构与产物契约不在本篇范围。数字来自容器内对源码只读副本的静态解析和对已生成 `docs-dist` 目录的清点，没有重新执行完整文档站构建，这一限制在第四节列出。

- `<code src>` 的相对路径从哪里起算，三个示例是否都能解析
- demo 目录的 barrel 与文档引用之间是两条独立链路
- 配置里的入口文件、别名、API 解析与多语言如何影响示例
- 已有产物里能否找到示例代码字符串，能证明到哪一步
- 文档站验证与发包验证的边界：源码别名不等于包入口

## 一、示例文件是怎么被加载的

文档站的组件说明文件里，核心只有三行。路径已按仓库结构原样给出，包名已脱敏。

```md
<code src="../../../demos/Button/Basic.tsx" description="按钮基础用法">基础使用</code>
<code src="../../../demos/Button/Variant.tsx" description="通常为了在不同场景下方便使用不同按钮形态，于是我们抽象按钮变体，满足对应需求" cols="1">按钮变体</code>
<code src="../../../demos/Button/Disabled.tsx" description="按钮禁用后，无法进行交互操作">禁用</code>
```

这三行不是普通的图片或链接语法，而是文档站框架识别的组件标签。`src` 属性给出示例文件路径，标签内部的文字是示例标题，`description` 是说明，`cols` 控制示例区宽度。容器解析时，以 Markdown 文件所在目录 `apps/website/docs/components` 为基准，逐级上溯三层，落到 `apps/demos/Button/`，三个路径全部存在。

| 引用 | 解析后的文件 | 行数 | 是否存在 |
|---|---|---|---|
| `../../../demos/Button/Basic.tsx` | `apps/demos/Button/Basic.tsx` | 15 | 是 |
| `../../../demos/Button/Variant.tsx` | `apps/demos/Button/Variant.tsx` | 26 | 是 |
| `../../../demos/Button/Disabled.tsx` | `apps/demos/Button/Disabled.tsx` | 15 | 是 |

路径基准这一点很容易踩坑。示例文件位于 `apps/demos`，文档文件位于 `apps/website/docs/components`，两者不在同一棵子树下，必须靠三个 `..` 跨过去。若把组件说明文件移动到别的层级，`src` 必须同步改写；框架不会按别名去猜。

示例文件本身是普通的 React 组件，默认导出即可：

```tsx
import React from 'react'
import { Button } from '@acme/ui'

const Basic = () => {
  return <Button variant="default">Click</Button>
}

export default Basic
```

文件头部的版权注释在引用时已删除，包名也已脱敏。这里真正值得注意的是 import 写的是包名而不是相对路径。文档站之所以能解析它，靠的是配置里的别名，把包名直接指向组件库源码目录：

```ts
alias: {
    '@acme/ui': path.join(__dirname, '../../packages/ui/src')
}
```

这条别名决定了文档站跑的是源码，不是 `es/` 或 `dist/` 下的产物。好处是改一行源码立即在文档里生效，不需要先构建包；代价是文档站无法验证消费者真正拿到的入口字段、声明文件与产物格式是否可用。换句话说，文档站绿了，只说明源码层面可用，不能替代干净环境安装后的验证。

## 二、demo 目录的 barrel 与文档引用是两条链路

`apps/demos/Button` 目录里实际有四个文件：`Basic.tsx`、`Variant.tsx`、`Disabled.tsx` 与 `index.ts`。目录里的 barrel 只导出两个示例，而且必须写成具名转出：

```ts
export { default as Basic } from './Basic'
export { default as Disabled } from './Disabled'
```

这里有个一写就错的细节。示例文件是 `export default`，而 `export * from './Basic'` 只转发具名导出，不转发默认导出：照 `export *` 写，barrel 上根本取不到 `Basic`，`import { Basic } from './demos'` 会直接报「没有导出该名称」。所以示例目录用默认导出时，barrel 就得付这一行具名转出的代价；反过来，如果示例文件改成 `export const Basic = …` 这样的具名导出，`export *` 才成立。

容器对比发现，`Variant.tsx` 没有被 barrel 导出，但文档的 `<code src>` 直接指向它，所以文档站仍然能加载这个示例。上层 `apps/demos/index.ts` 也只有一条 `export * from './Button'`。

| 视角 | Basic | Variant | Disabled |
|---|---|---|---|
| 文档 `<code src>` 引用 | 是 | 是 | 是 |
| demo 目录 barrel 导出 | 是 | 否 | 是 |
| 顶层 demo barrel 导出 | 间接 | 否 | 间接 |

这张表揭示了一个常被混淆的事实：**文档站的示例加载不走 demo barrel**。`<code src>` 是文件级引用，解析器按路径读文件；barrel 是模块级汇总，服务于 `import { Basic } from './demos'`。因此 barrel 少一条导出，不会让文档里的示例消失。

那么这个 barrel 有什么用？它让示例可以被当成模块聚合引用，比如写一个批量渲染所有示例的页面，或者给示例做统一的类型检查入口。但如果它长期少一个文件，说明这份聚合清单已经与实际目录漂移，正是手维护清单的典型问题：清单与目录靠人同步，迟早对不上。文档站不会替你发现它，只有差集断言会。

`Variant.tsx` 26 行，是三个示例里最长的，因为要铺开八种变体：

```tsx
import React from 'react'
import { Button } from '@acme/ui'

const Variant = () => {
  return (
    <div>
      <Button variant="default">default</Button>
      <Button variant="filled">filled</Button>
      <Button variant="light">light</Button>
      <Button variant="outline">outline</Button>
      <Button variant="transparent">transparent</Button>
      <Button variant="white">white</Button>
      <Button variant="subtle">subtle</Button>
      <Button variant="gradient">gradient</Button>
    </div>
  )
}

export default Variant
```

八个变体正好对上 `types.ts` 里 `buttonVariants` 数组的八个取值。这类示例的价值不在好看，而在于它把类型契约变成了可执行的枚举检查：哪天数组少了一个值，类型检查会先报错；哪天数组加了一个值而示例没跟上，文档就落后于 API。

```mermaid
graph TD
    MD["docs/components/button.md"] -->|code src 相对路径| DEMO["apps/demos/Button/*.tsx"]
    CFG[".dumirc.ts"] -->|alias 指向源码| SRC["packages/ui/src"]
    DEMO -->|import 包名| SRC
    CFG -->|entryFile 入口| SRC
    CFG -->|apiParser 解析| API["&lt;API id=Button&gt; 表格"]
    SRC --> BUILD["docs-dist 静态产物"]
    DEMO --> BUILD
    API --> BUILD
```

图里两条进入源码的边要分开看。示例通过别名进入源码，是运行时解析；API 表格通过入口文件进入源码，是构建期静态分析。前者关心代码能不能跑，后者关心能不能从导出符号抽取出属性说明。配置里 `apiParser` 被写成 `isProduction ? {} : false`，而 `isProduction` 那一行把环境判断注释掉后硬编码为 `true`，也就是本地开发也会启用 API 解析。这会让本地构建比纯开发模式慢一些，但保证了开发态看到的 API 表格与生产态一致。

## 三、配置里的几个关键选择

`.dumirc.ts` 一共 52 行，挑出与示例加载和产物直接相关的字段：

| 字段 | 取值 | 影响 |
|---|---|---|
| `outputPath` | `docs-dist` | 静态产物目录名 |
| `resolve.entryFile` | 指向 `packages/ui/src/index.ts` | API 解析的起点 |
| `alias` | 包名指向 `packages/ui/src` | 示例 import 解析到源码 |
| `apiParser` | `isProduction ? {} : false` | 控制是否生成 API 表格 |
| `locales` | 单一 `zh-CN` | 站点只有一种语言 |
| `mfsu` | Windows 下 `undefined`，其余为 `{}` | 规避 Windows 上模块联邦预打包的问题 |
| `styles` | 内联 CSS 片段 | 直接出现在产物 HTML 的 style 标签里 |

`mfsu` 那一行是典型的平台差异处理：非 Windows 使用默认预打包，Windows 关闭。容器里跑的是 Linux，所以会走 `{}` 分支；本机开发在 Windows 上会走关闭分支。两边产物内容可能一致，但构建耗时与缓存行为不同，比较性能数据时必须说明平台。

`styles` 字段的内联样式在既有产物的 `index.html` 里能逐字找到，包括 `background: transparent` 和深色模式下的黑色背景。这是一个很好的证据：说明配置里的样式确实进入了最终 HTML，而不是被某个插件过滤掉。

`apiHeader` 配置里写着 `pkg` 指向脱敏后的包名，`sourceUrl` 与 `docUrl` 用 `{github}` 占位。占位符本身不会被文档站替换成真实仓库地址，除非在外部配置里提供变量；文档里的 API 区块能生成，但链接很可能指向占位内容。这类配置属于「结构正确但内容未收尾」，排查时不要误判为 API 解析失败。

## 四、既有产物能证明什么

容器清点了仓库中已经存在的 `docs-dist` 目录：287 个文件，其中 271 个 JavaScript 资源文件，HTML 只有 `index.html` 与 `404.html` 两个。`index.html` 里有 `<div id="root"></div>` 和入口脚本引用，说明这是标准的客户端渲染静态站。

在 271 个 JS 资源里，有 12 个文件命中了示例里出现过的字符串，例如 Basic 示例的按钮文案 `Click`，以及 Variant 示例里独有的变体名 `transparent`、`gradient`。字符串命中的意义有限，但足以说明示例文案被打进了某些异步 chunk，而不是完全丢失。若能重新构建，更强的证据是找到每个 `<code src>` 对应的独立 demo chunk，并确认三个示例分别有独立模块标识。

| 证据 | 结论强度 | 说明 |
|---|---|---|
| `<code src>` 三个路径全部存在 | 强 | 静态解析确定 |
| `index.html` 含配置内联样式 | 强 | 配置到产物的链路成立 |
| 12 个 JS 资源含示例字符串 | 中 | 说明文案进产物，不能定位到具体 chunk |
| 未重新执行完整构建 | 限制 | 本文不宣称构建耗时与构建成功率 |

把这条限制写清楚很重要。文档站的完整构建涉及依赖安装、路由生成、API 解析与静态资源打包，在容器本地盘重新跑一遍需要装整套工具链。本次验证选择的是更稳的静态链路核对：解析引用、读配置、清点已有产物。它足以支撑本文关于加载机制与边界的结论，但不足以支撑构建性能数字。

## 五、文档站作为用例的真实价值

把示例放在独立文件里，最大的收益不是文档好看，而是同一份代码获得了三重身份。

第一重是用户可复制的代码。`<code src>` 会在页面上同时展示源码与渲染结果，用户不需要在文字和运行结果之间脑补。

第二重是类型检查输入。示例文件在 `apps/demos` 的 tsconfig 覆盖范围内，import 包名经别名解析到源码。只要 props 改名或变体删减，示例会先报错。这比在文档正文里写一段不可执行的代码可靠得多。

第三重是回归用例。示例覆盖了基础、变体与禁用三种状态，正好对应组件 props 的主要分支。虽然它不是测试框架意义上的断言，但构建（含类型检查）这一关能发现导入失败与类型不匹配；至于渲染期的异常，构建期看不出来，要等文档站在浏览器里实际加载才暴露。

不过三重身份都落在源码层，缺了发包层。文档站不会发现 `package.json` 的 `files` 写错，也不会发现声明文件路径与实际产物不一致，更不会发现深层路径被 `exports` 挡住。这些都要靠打包后的干净环境验证。文档站与发包验证是互补关系，不能互相替代。

## 六、落地时的五个卡点

难点一：示例路径跨目录，移动文件容易断。`docs/components` 到 `apps/demos` 要上溯三层，任何一边移动都会让 `src` 失效。解法是把引用路径集中检查，扫描所有 Markdown 里的 `<code src>`，逐个按当前文件目录解析并断言存在。容器里的解析脚本就是这一步的最小实现，可以直接搬进 CI。

难点二：demo barrel 与文档引用漂移。`Variant.tsx` 已经不在 barrel 里，但文档照常引用它。这种漂移短期无害，长期会让想通过 barrel 批量加载示例的页面漏掉一个。解法是做目录集合与 barrel 路径的差集断言，与组件目录的检查复用同一套脚本。

难点三：别名掩盖发包问题。示例用包名 import，别名指向源码，所以永远命中正确文件；消费者安装后的解析结果可能完全不同。解法是在文档构建之外再跑一次消费者验证：装打包后的包，写同样的 import，跑严格模式类型检查与运行时渲染。两份验证都绿，才能说示例对作者和用户都成立。

难点四：生产标记被硬编码。`isProduction` 由一行被注释掉的环境判断加上 `true` 组成，本地也会走生产解析。好处是一致，坏处是本地构建变慢且无法观察开发态行为。解法是恢复环境判断，并让本地构建与生产构建各跑一次，比较 API 表格是否一致。

难点五：文档站验证与发包验证的先后顺序。先在文档站里跑通源码，确认示例渲染、类型检查与 API 表格都正常；再打包组件库并装进干净目录，用同样的 import 语句跑一次；最后比较两边可见的符号集合，源码侧看包根 barrel，产物侧看声明文件导出。两边一致，说明文档没有使用源码里独有的私有路径。

如果第二步失败，优先看入口字段与声明文件路径；如果第三步出现差集，优先看 `exports` 白名单是否漏了子路径。文档站里的别名会掩盖这两类问题，所以不要指望在本地文档站里复现它们。顺序不能倒过来：先在文档站里改示例再验证发包，等于用一个永远为真的解析环境去排查一个只在消费者侧才出现的错误。

## API 速览

| 配置项 | 值或形态 | 作用 |
|---|---|---|
| `<code src>` | 相对 Markdown 文件的路径 | 加载示例文件并同时展示源码与预览 |
| `<API id>` | 组件标识 | 由 API 解析器生成属性表格 |
| `outputPath` | `docs-dist` | 静态产物目录 |
| `resolve.entryFile` | 包根源码文件 | API 解析起点 |
| `alias` | 包名指向源码目录 | 示例 import 解析 |
| `apiParser` | 对象或 `false` | 是否启用 API 解析 |
| `mfsu` | 对象或 `undefined` | 按平台开启预打包 |
| `locales` | `zh-CN` | 站点语言 |

## Demo 简单示例

下面是一段在容器里跑过的路径解析脚本，只依赖 Node 标准库，用来防止 `<code src>` 指向不存在的文件。扫描的 Markdown 文件从命令行参数取，不在脚本里写死路径：

```js
const fs = require('fs')
const path = require('path')

const doc = process.argv[2]
if (!doc) {
  console.error('usage: node check-code-src.js <markdown-file>')
  process.exit(1)
}
const md = fs.readFileSync(doc, 'utf8')
const refs = [...md.matchAll(/<code src="([^"]+)"/g)].map(m => m[1])
const rows = refs.map(ref => {
  const target = path.resolve(path.dirname(doc), ref)
  return { ref, exists: fs.existsSync(target) }
})
if (rows.some(r => !r.exists)) {
  console.error(rows)
  process.exitCode = 1
} else {
  console.log('resolved ' + rows.length + ' demos')
}
```

在仓库根目录下这样调用：

```bash
node check-code-src.js apps/website/docs/components/button.md
```

运行结果是三条路径全部解析成功。把其中一条改成多一层 `../`，脚本立刻给出 `exists: false`，失败信息直接指向写法错误的引用。

## 面试考点精讲

### 题目1：文档站里的示例为什么要拆成独立 tsx 文件，而不是写在 Markdown 代码块里

【标准答案】

独立文件的价值可以从三个角度讲清楚。

① 可运行性。写在 Markdown 代码块里的代码只是文本，框架不会执行，也不会对它做类型检查。独立 tsx 文件由构建器当作模块处理；只要构建带类型检查，import 失败、props 与类型不符、变体取值不存在都会在构建时报错。文档因此从说明书变成了最低成本的回归用例。渲染期的异常是另一回事，那要等页面真的跑起来才知道。

② 复用性。同一个示例文件既能被 `<code src>` 渲染，也能被其他页面按模块 import，还能被测试脚本引用。代码块里的文本要复用只能复制，复制一次就多一份漂移源。仓库里 `Variant.tsx` 虽然没进 demo barrel，文档仍然能直接加载，正说明文件级引用与模块级引用是两条可以并存的链路。

③ 展示一致性。用户看到的源码就是页面上运行的代码，框架同时展示源码与预览，不需要维护「示例」和「代码」两份内容。对组件库来说，这一点直接决定文档可信度。

代价是路径管理变复杂。`docs/components` 到 `apps/demos` 要上溯三层，文件移动时引用必须同步。缓解办法是把所有 `<code src>` 做集中解析断言，让断链在构建前就失败。

【场景延伸】

- 组件库要支持在线编辑示例，用户改代码后实时预览。独立文件可以作为编辑器初始内容，代码块文本则需要额外转成模块再执行，安全和缓存处理都更复杂。
- 团队要给文档做多语言，中文站和英文站共用同一批示例。独立文件天然可以复用，代码块文本则要维护两份并同步更新。
- 某个示例依赖浏览器 API，服务端渲染阶段会报错。独立文件可以通过约定文件名或配置标记把它标成仅在客户端渲染，代码块文本没有这种元信息载体。

【追问】

- 问：示例文件里的 import 为什么写包名而不是相对路径？答：为了让用户复制到自己项目里也能直接用。文档站通过别名把包名指向源码，既保证本地立即生效，又让示例代码保持对外形态。代价是文档站验证不到发包后的解析结果。
- 问：demo 目录的 barrel 漏导出一个示例，文档会坏吗？答：不会。`<code src>` 按文件路径加载，不经过 barrel。仓库里 `Variant.tsx` 就是这种情况，文档照常显示。但批量 import 示例的页面会漏掉它，所以仍需差集断言。
- 问：怎么证明示例真的进了产物？答：清点构建目录，检查 HTML 入口与异步 chunk，并在 chunk 里搜示例独有的字符串。字符串命中只能证明文案存在，要看精确模块划分还得重新构建并分析 chunk 映射。

【易错】

第一个错是把文档站构建成功等同于包可用，忽略别名掩盖了入口字段问题。第二个错是以为 demo barrel 与 `<code src>` 是同一条链路，看到 barrel 少导出就以为文档会断。第三个错是把 API 表格生成失败当成示例加载失败，两者一个走静态解析入口文件，一个走文件路径加载，调试入口完全不同。

### 题目2：alias 把包名指向源码，这条配置带来哪些便利和哪些验证盲区

【标准答案】

这条配置是文档站能即时预览的前提，也是最容易造成误判的地方。

① 便利层。改一行组件源码，文档热更新立即生效，不用先构建包再安装。示例 import 写包名，用户复制到自己的工程里不需要改路径。API 解析器也能从同一个源码入口抽取符号，文档与实现天然同源。

② 盲区层。别名绕过了 `package.json` 的入口字段、声明文件路径、`files` 白名单与 `exports` 子路径。这些恰恰是发包最容易出错的地方。仓库里 hooks 包的 `files` 字段与产物目录就不一致，文档站永远不会暴露这个问题，因为它根本不读 `files`。

③ 补盲区的方法。保留文档站验证的同时，增加一次消费者验证：打包组件库，在干净目录安装，写与示例相同的 import，跑严格模式类型检查与运行时渲染。如果文档用到了子路径，消费者侧也要逐条试。两份验证都通过，才能说示例对内外都成立。

判断一个配置是不是验证盲区，有个简单办法：问这条链路里有没有哪一步在消费者侧会被替换掉。别名把包名解析替换成源码路径，凡是被替换掉的配置，都得不到验证。

【场景延伸】

- 团队把组件库拆成多包，文档站给每个包都配了源码别名。开发很快，但发布后某个子路径被 `exports` 挡住，用户报错而文档站正常。补一个矩阵用例逐个 import 子路径即可发现。
- 文档站要展示服务端渲染行为，别名指向源码里的浏览器专用模块。此时应给示例加环境标记，并在消费者侧用同样的入口跑一遍服务端渲染，避免只在文档里正常。
- 组件库同时发布测试版本与稳定版本，文档站别名只指向工作区源码。想验证测试版本能否被安装，必须单独起一个干净消费者，不能复用文档站的解析结果。

【追问】

- 问：既然别名有盲区，为什么不干脆让文档站也装打包后的包？答：那会牺牲开发反馈速度，改一行源码要先构建。正确做法不是二选一，而是文档站用源码保证反馈，流水线里另起消费者验证发包链路。
- 问：`resolve.entryFile` 和 `alias` 都指向源码，它们有什么区别？答：`alias` 管运行时模块解析，示例里的 import 走它；`entryFile` 管构建期 API 解析，API 表格从它开始扫描导出。两者可以指向同一目录，但用途不同，改一个不代表另一个同步。
- 问：怎么发现示例用了源码里独有、产物里没有的符号？答：对比包根 barrel 的导出符号集合与声明文件的导出符号集合，做差集。差集非空就说明文档可能引用了不可发布的符号。

【易错】

第一个错是把别名当成发布配置的一部分，以为文档能跑就说明包名解析没问题。第二个错是只读配置不读产物，看不到 `isProduction` 被硬编码成 `true` 这类细节。第三个错是把示例的类型检查当成发包验证，类型检查走的仍然是别名，解析目标不是消费者拿到的文件。

### 题目3：如果文档站构建成功但用户安装后示例跑不起来，你的排查顺序是什么

【标准答案】

按链路从外到内排，先分清失败发生在文档侧还是消费者侧。

① 先确认用户侧报错的形态。找不到模块，通常是入口字段或 `exports` 白名单问题；类型提示缺失，通常是 `types` 字段或声明文件路径问题；运行时行为不同，可能是双份依赖或构建格式不匹配。报错形态决定后面查哪一层。

② 再核对发布清单。看 `package.json` 的 `files` 是否包含实际产物目录，`main`、`module`、`types` 指向的文件是否真的存在于 tarball 中。仓库里 hooks 包的 `files` 写成 `build`，而入口写的是 `es`，这类不一致在文档站里完全看不到。

③ 然后核对声明与导出。用干净消费者跑严格模式类型检查，看是否能解析包根符号；再用运行时代码逐个试子路径，确认没有被 `exports` 挡住。若示例用了深层路径，优先改成公开入口或补白名单。

④ 最后才回头看示例本身。确认示例文件里的 props 与当前 API 一致，变体取值没有超出类型定义，浏览器 API 的使用有环境标记。文档站构建成功通常说明这一层没问题，所以它的排查优先级最低。

【场景延伸】

- 用户报错 `ERR_PACKAGE_PATH_NOT_EXPORTED`，说明他写了深层路径。此时要么补 `exports` 白名单，要么把文档示例改成公开入口，后者更利于长期维护。
- 用户能 import 但类型提示为空，且严格模式报 TS7016。多半是声明文件没进 tarball 或 `types` 字段指错路径，先看 `npm pack --dry-run` 的文件清单。
- 用户运行时报 Invalid hook call，说明宿主里有两份 React。这与文档站无关，应检查 peerDependencies 与安装树，而不是回头改示例。

【追问】

- 问：为什么文档站能跑的代码，用户安装后会找不到模块？答：因为文档站用别名把包名解析到源码，根本没走入口字段和 `exports`。用户侧走的是发布配置，两个解析路径不同。
- 问：`npm pack --dry-run` 看什么最有价值？答：看 tarball 实际包含的文件清单与体积，对照 `files` 字段和入口字段。清单里没有入口文件，后面的解析一定失败。
- 问：怎么把这类问题拦在发布前？答：在流水线里加一个干净消费者步骤，安装打包后的包，跑与文档示例相同的一组 import 和类型检查。这个步骤比再构建一次文档站更能发现发包问题。

【易错】

最常见的错是从示例文件开始改，绕了很大一圈才发现是 `files` 字段写错。第二个错是把 `main` 和 `module` 当成同一件事，忽略不同消费者走不同字段。第三个错是只在自己的仓库里验证，工作区解析会掩盖发布字段的错误，必须在干净目录里装一次。

## 参考文档

- https://d.umijs.org/guide/getting-started
- https://d.umijs.org/config
- https://d.umijs.org/guide/blog
- https://umijs.org/docs/guides/mfsu
- https://nodejs.org/api/packages.html
- https://www.typescriptlang.org/tsconfig#paths
- https://docs.npmjs.com/cli/v10/commands/npm-pack

## 总结

文档站的核心机制很朴素：Markdown 里的 `<code src>` 按文件路径加载独立示例，配置里的别名把示例 import 解析到源码，入口文件供 API 解析器抽取符号，最后统一打进静态产物。容器内核对了三条引用全部存在、demo barrel 漏掉 `Variant` 却不影响文档、配置内联样式确实落在产物 HTML 里，也核对了既有产物的文件规模。别忘了边界：文档站证明的是源码可用，干净环境安装证明的是包可用，两者必须各跑一次。
