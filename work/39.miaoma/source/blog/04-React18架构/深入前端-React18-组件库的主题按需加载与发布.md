# 组件库的主题、按需加载与发布校验

## 纲要

组件库最难的部分不是把组件写出来，而是交给别人用之后还能改。主题要能换色而不改组件代码，按需引入要真的把没用的代码挡在产物之外，版本升级要能让人看出哪里不能兼容，发布之前要有一套机器能执行的检查。这四件事凑在一起，才叫交付。

这一篇直接引用一个真实的多包组件库仓库：三个工作区包，两个应用，根上用任务编排串起构建与发布。仓库里的按钮组件、主题提供者、全局样式表、构建配置、发布脚本都被逐一读过，版权头在引用时删除，包名与命令名做脱敏处理，正文里的名字用 acme 系列替代。产物数据来自仓库现成的构建输出：UI 包 48 个文件合计 162802 字节，hooks 包 2 个文件合计 1753 字节，文档站 294 个文件合计 12311646 字节；样式表里出现 724 次变量引用、346 个不同变量名。

主题部分讲三层结构：CSS 变量层、组件变体映射层、React Context 层，并指出真实代码里 `Object.assign` 就地修改父对象这一处缺陷。按需部分讲三种实现路径与这个仓库实际选的那一种，用 ESM 与 `sideEffects` 的配合解释为什么「导出很多」不等于「产物很大」。发布部分讲版本策略、破坏性变更与发布前的四类校验。与工程化章「组件库技术栈全景」那篇的分工是：那篇讲选型与分级，本篇讲交付链路上的具体机制；与「peerDependencies 与宿主 React 单例约束」那篇的分工是：那篇讲依赖约束原理，本篇只把 peer 声明当作发布配置的一环。

## 三层主题结构

仓库里的主题不是一份大对象，而是三层各管一段。

第一层是 CSS 变量。`global.css` 有 28595 字节，里面定义了整套设计变量，变量名以 `--acme-` 开头，覆盖断点、颜色、字号、间距。实测有 724 处变量引用、346 个不同变量名，其中颜色按色阶展开，从 0 到 9 各有一档。组件样式不写死颜色，而是引用变量，例如按钮的填充变体用 `var(--acme-primary-color-6)`。换主题时只要换变量值，组件代码一行不动。

第二层是组件变体映射。`button` 的样式文件里有一张 `variantMap`，键是变体名：default、filled、light、outline、transparent、white、subtle 等，每个键对应一组解析结果，含背景、悬停背景、文字色与边框。解析函数用 `darken` 与 `lighten` 从基础色推导悬停色，推导在模块加载时完成一次。这一层把「同一个组件的不同外观」收敛成一张表，新增变体只改表，不改组件结构。

第三层是 React Context。`AcmeThemeProvider` 读取父主题，用 `useMemo` 合并覆盖项，把结果放进 Context；`useAcmeTheme` 读取 Context，没有 Provider 时抛错；`useSafeAcmeTheme` 则返回空对象兜底。`AcmeProvider` 在最外层套一个空 Context，再套主题提供者，把全局样式表一并引入。

| 层 | 载体 | 职责 | 变更成本 |
|---|---|---|---|
| 变量层 | CSS 自定义属性 | 色板、断点、间距的取值 | 改变量值，组件不动 |
| 映射层 | 组件内的 variantMap | 变体到颜色的解析 | 改一张表，结构不动 |
| 上下文层 | Context 与 Provider | 运行时覆盖与继承 | 改 Provider 的 value |

实测数据说明这个分层的价值：346 个变量集中在一份样式表里，如果每个组件都写死颜色，改一次主色要动几十个文件。变体表把七种外观的差异压在一个文件里，按钮组件本身只有十几行有效代码。

```mermaid
flowchart TD
    A[CSS 变量层<br/>346 个变量] --> B[变体映射层<br/>variantMap]
    C[Context 层<br/>Provider value] --> B
    B --> D[styled-components 生成类]
    D --> E[DOM]
    F[运行时切换变量] --> A
    G[传入 theme 覆盖项] --> C
```

## 一处真实的合并缺陷

主题提供者的合并语句是 `Object.assign(inherit ? parentTheme : DEFAULT_THEME, theme)`。这里有两个问题。

第一，`Object.assign` 就地修改第一个参数。`inherit` 为真时第一个参数是父主题对象，合并会直接改写它，父组件提供的主题被污染。子树的覆盖值会反向影响兄弟节点，而且因为 `useMemo` 依赖的是 `parentTheme` 引用而非内容，引用不变时不会重算，污染后很难发现。

第二，`DEFAULT_THEME` 在仓库里是空对象。就地合并意味着第一次覆盖会永久写进这个模块级单例，后续所有没有显式主题的 Provider 都会带上第一次的覆盖值。测试里先跑有覆盖的用例再跑无覆盖的用例，结果会互相影响，这是典型的测试顺序依赖。

正确的写法是复制后再合并：`Object.assign({}, inherit ? parentTheme : DEFAULT_THEME, theme)`。更彻底的做法是改成深合并，主题的嵌套结构需要逐层复制。仓库的类型定义里已经留了注释说要用 `deepPartial` 替换 `Partial`，说明作者知道浅层的限制，只是还没做。

这一处缺陷值得写进文章，因为它演示了主题系统最容易踩的坑：不是变量没生效，而是合并方式污染了上游状态。排查时的现象是「刷新后第一次渲染正常，切换主题后再切回来就带上了不该有的值」。

```ts
// 仓库里的写法（引用时已脱敏）
const mergedTheme = useMemo(
  () => Object.assign(inherit ? parentTheme : DEFAULT_THEME, theme),
  [theme, parentTheme, inherit]
);

// 修正：复制后再合并，避免污染父对象与默认单例
const mergedTheme = useMemo(
  () => Object.assign({}, inherit ? parentTheme : DEFAULT_THEME, theme),
  [theme, parentTheme, inherit]
);
```

`useMemo` 的依赖数组里 `theme` 是对象引用。调用方如果每次渲染都传一个新对象字面量，合并会每次重做，Context 值每次都是新引用，所有消费者跟着重渲染。这与 React 性能篇里讲的 memo 失效是同一个问题，只是发生在组件库内部。

## 按需加载的三种路径

按需加载有三条常见路径，成本从低到高。

第一条是包级导出拆分。仓库的 `ui` 包用 tsup 构建，配置是 `entry: ['src']`、`format: ['esm']`、`splitting: false`、`minify: true`、`dts: true`、`outDir: 'es'`，产物 48 个文件合计 162802 字节。`hooks` 包用同样的配置但 `entry: ['src/*']`，每个 hook 单独一个入口，产物只有 2 个文件、1753 字节。两种入口策略的差别很直观：组件包把所有组件打成一个入口，hooks 包按文件拆入口。前者在按需加载上依赖打包器的摇树，后者天然按文件粒度引入。

第二条是路径级引入。消费者直接写 `import { useDisclosure } from '@acme/hooks/es/use-disclosure/use-disclosure'`，跳过桶文件。这种方式不依赖摇树，但把包内部路径暴露给使用者，重构目录时会造成破坏性变更。仓库的 exports 字段没有为子路径做声明，直接深引属于 unofficial 用法。

第三条是编译期转换。插件识别 `import { Button } from '@acme/ui'`，改写成组件文件的直接路径。收益是确定性的，代价是要维护插件并且跟紧包结构变化。仓库没有这类插件，选择的是第一条路径。

| 路径 | 仓库是否采用 | 收益来源 | 代价 |
|---|---|---|---|
| 包级导出加摇树 | 是，ui 包 | ESM 静态结构加 sideEffects 标记 | 依赖消费者配置正确 |
| 路径级引入 | hooks 包变相采用 | 每个文件独立入口 | 暴露内部路径 |
| 编译期转换 | 否 | 显式改写导入 | 插件维护成本 |

摇树有两个前提。一是产物保持 ESM，仓库的 `format: ['esm']` 满足了这一条；二是包要在 `package.json` 里声明副作用边界，让打包器知道哪些文件可以安全删除。缺少 `sideEffects` 声明时，打包器会保守地保留所有导入文件，按需引入就退化成全量引入。仓库的根 `package.json` 里配置了 lint-staged、eslint、stylelint 与 spellcheck，但没有看到 `sideEffects` 字段，这是按需路径上可以补的一处。

全量引入与按需引入的产物差，在这组产物结构下主要由样式表决定。全局样式 28595 字节会被整份引入，因为 `AcmeProvider` 直接 `import '../ThemeProvider/global.css'`。任何用到 Provider 的消费者都会带上这份样式，按需引入组件并不能省掉它。真正要做的是把 global.css 拆成基础变量与组件样式两块，前者必带，后者随组件加载。

```json
{
  "name": "@acme/ui",
  "type": "module",
  "sideEffects": ["**/*.css"],
  "exports": {
    ".": { "types": "./es/index.d.ts", "import": "./es/index.js" }
  }
}
```

这段配置是示例改写，不是仓库原文。它表达了意图：JS 文件无副作用可摇，CSS 文件有副作用必须保留。声明之后打包器才能放心删除没有用到的组件代码。

## 版本策略与破坏性变更

仓库里三个包的版本都是 `0.0.1`，根包也是 `0.0.1`。`0.x` 阶段按语义化版本约定允许小版本携带破坏性变更，这对内部组件库是常见选择，但对已经有多方接入的库需要更明确的规则。

发布脚本用任务编排串起来。根上的 `release` 任务依赖上游包先构建，`ui` 包有独立的 `release` 脚本，`hooks` 包没有。任务编排配置里 `build` 声明了 `dependsOn: ["^build"]` 且 `outputs: ["dist/**"]`，这与另一个仓库里 `outputs` 为空的情况不同：这里的缓存命中后能真正恢复产物。

版本策略要考虑三类变更。新增组件和新增变体是兼容变更，小版本即可；改变量名、删除导出、改组件 props 语义是破坏性变更，需要主版本或显式迁移公告；修样式细节是补丁版本。真正难的是 CSS 变量，消费者可能在自己的样式里引用了 `--acme-primary-color-6`，改名就等于破坏性变更，即使组件本身没动。

破坏性变更的公告要写清三件事：旧写法是什么、新写法是什么、迁移要改哪几类文件。只写「重构主题系统」对接入方没有帮助。组件库维护者能做的是把变更按影响面分级，并在发布说明里给出可复制的替换规则。

## 发布前的产物校验

仓库的校验分四条线，都能在根脚本里找到入口。

第一条是 ESLint。配置用 flat config，extends 了推荐集与 TypeScript 集，忽略产物目录与临时目录，开启了导入排序等规则。第二条是 Stylelint，配合 postcss-styled-syntax 检查写在 TypeScript 里的 styled-components 样式。第三条是 cspell，词库放在自定义字典里，忽略产物与锁文件。第四条是 TypeScript 的 `tsc --noEmit`，做全仓类型检查。

这四条之外，还有一层由 lint-staged 与提交钩子组成的提交前闸门：改 Markdown 与 JSON 走 prettier，改 CSS 走 stylelint 加 prettier，改 TypeScript 走 eslint 加 prettier。提交信息由 commitlint 约束，配置里带 emoji 类型表，走的是约定式提交。

| 校验层 | 触发时机 | 覆盖内容 |
|---|---|---|
| ESLint | 提交前与 CI | TypeScript 与 JS 的代码规则 |
| Stylelint | 提交前与 CI | CSS 与样式模板 |
| cspell | CI | 拼写与自定义词库 |
| tsc 全量检查 | CI | 跨包类型一致性 |
| lint-staged | 提交前 | 只检查暂存文件 |
| commitlint | 提交时 | 提交信息格式 |

产物校验还要补一层机器检查，仓库现成配置里没有：构建完成后核对产物文件数与总大小是否有异常波动。这次实测的基线是 UI 包 48 文件 162802 字节、hooks 包 2 文件 1753 字节。把这两个数字写进流水线，任何一次发布让文件数翻倍或者体积突变，就自动失败并人工复核。这类检查不判断正确性，但能挡住构建配置写错导致的整体异常。

```js
// 发布前产物基线校验示例，不是仓库源码
const fs = require('fs');
const path = require('path');
function stat(dir) {
  let files = 0, bytes = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) { const r = stat(p); files += r.files; bytes += r.bytes; }
    else { files++; bytes += fs.statSync(p).size; }
  }
  return { files, bytes };
}
const r = stat('packages/ui/es');
if (r.files < 40 || r.bytes > 300000) throw new Error('产物异常: ' + JSON.stringify(r));
```

阈值不是绝对值，应该跟着每次合理增长更新。关键是把「没人注意的产物变化」变成「必须有人确认的流水线失败」。

## API 速览

| API / 配置 | 位置 | 作用 |
|---|---|---|
| AcmeProvider | packages/ui/src/core | 根提供者，套 Context 并引入全局样式 |
| AcmeThemeProvider | packages/ui/src/core/ThemeProvider | 合并父主题与覆盖项并放进 Context |
| useAcmeTheme | ThemeProvider | 读取主题，缺失时抛错 |
| useSafeAcmeTheme | ThemeProvider | 读取主题，缺失时返回空对象 |
| variantMap | components/Button/styles.ts | 变体到颜色解析结果的表 |
| entry | tsup.config.ts | 构建入口，ui 为 src，hooks 为 src 星号 |
| sideEffects | package.json | 声明副作用边界，摇树的前提 |
| release | turbo.json | 发布任务，依赖上游先构建 |

| 实测基线 | 数值 |
|---|---|
| ui 包产物 | 48 文件，162802 字节 |
| hooks 包产物 | 2 文件，1753 字节 |
| 文档站产物 | 294 文件，12311646 字节 |
| 全局样式表 | 28595 字节，724 处变量引用，346 个不同变量 |

## Demo 简单示例

下面这段复现主题合并缺陷，用普通 JavaScript 模拟 Provider 的合并逻辑。示例里的对象是自建最小模型，不代表仓库源码。

```js
const DEFAULT_THEME = {};
const parent = { primary: '#4a90d9', radius: 4 };

// 仓库现有写法：就地改第一个参数
const polluted = Object.assign(parent, { radius: 8 });
console.log('parent.radius after merge', parent.radius); // 8，父对象被改写

// 修正写法：先复制再合并
const clean = Object.assign({}, parent, { radius: 8 });
console.log('parent.radius after clean', parent.radius, 'clean', clean.radius); // 4 8

// 默认单例的污染更隐蔽：第一次覆盖后，没有主题的消费者也会带上它
Object.assign(DEFAULT_THEME, { primary: '#f00' });
console.log('DEFAULT_THEME without any override', DEFAULT_THEME); // 带上了 f00
```

把这段逻辑搬进 React，就能看到 `useMemo` 依赖的是 `parentTheme` 的引用：父对象被就地改写后引用没变，依赖比较认为不需要重算，污染结果会一直留在 Context 里。先复制再合并，父对象不被触碰，兄弟节点拿到的仍是原始主题。另一半示例是把 `sideEffects` 加进包配置，再用两个不同的入口分别导入一个组件，对比产物里是否还留着未使用的组件代码。

## 项目难点与解决方案

难点一：主题覆盖影响兄弟节点。根因是 `Object.assign` 就地改父对象。解决方法是复制后再合并，并把合并结果用深复制处理嵌套结构；类型定义里的 `deepPartial` 注释说明这一步已在计划中。

难点二：按需引入后产物没变小。原因是全局样式被 Provider 整份引入，且包可能没有 `sideEffects` 声明。解决方法是补声明、拆样式、把 Provider 的样式引入收敛到根组件。

难点三：改了变量名，接入方样式失效。CSS 变量是公开契约的一部分，不能随意改名。解决方法是在发布说明里把变量变更列为破坏性变更，并提供旧名到新名的映射表。

难点四：版本都是 0.0.1，接入方不知道兼容性。解决方法是至少约定 `0.minor` 的 minor 为功能位、patch 为修复位，并把破坏性变更固定在 minor 位递增时发布。

难点五：校验全绿但产物坏了。eslint、stylelint、cspell、tsc 都不检查产物规模。解决方法是加产物基线的流水线检查，用文件数与字节数作为异常信号。

## 面试考点精讲

### 题目1：一个组件库怎么做到真正的按需加载

【标准答案】
① 产物必须是 ESM。ESM 的导入导出是静态结构，打包器能在构建期确定哪些导出被用到；CommonJS 的导出在运行期才能确定，摇树下不去手。仓库的构建配置明确写了 `format: ['esm']`，这是按需的前提。
② 包要声明副作用边界。没有 `sideEffects` 字段时，打包器必须保守地保留所有被导入的文件，即使导出没被用到。示例配置把 CSS 列为有副作用、JS 列为无副作用，让打包器能删掉未使用的组件代码但保留样式。
③ 桶文件要能被打散。仓库的 `ui` 包只有一个 `entry: ['src']`，所有组件从同一个入口导出，依赖消费者那侧的摇树；`hooks` 包用 `entry: ['src/*']`，每个 hook 独立入口，天然按文件粒度引入。后者对消费者配置要求更低，代价是包内结构变更更容易造成破坏。
④ 全局样式是例外。仓库的 `AcmeProvider` 直接引入 `global.css`，这份 28595 字节的样式只要用了 Provider 就会整份进入产物，按需引入组件省不掉它。要解决就得把样式拆成基础变量与组件样式两部分。

【场景延伸】
- 一个后台系统接入组件库后发现产物多了 150 KB，排查发现消费者用了 CommonJS 引入方式，改成 ESM 后摇树生效，未使用的组件被删除。
- 一个组件库把 hooks 从单入口改成多入口后，消费者不再依赖摇树也能按需引入，但一次目录重构让所有深路径引用失效，最后用 exports 子路径声明固定了公开路径。

【追问】
- 问：`sideEffects: false` 是不是万能的？答：不是。它声明的是整个包无副作用，一旦包里有必要的全局样式或 polyfill 就会被误删。正确做法是列出有副作用的文件模式。
- 问：为什么按钮组件只导出一个入口还能按需？答：因为 ESM 加摇树能删掉未引用的导出。但前提是消费者也用 ESM，并且打包器配置没有关闭摇树。
- 问：深路径引入有什么风险？答：包内部文件结构变成了公开契约。目录一改，所有深路径引用都断。用 exports 子路径声明把少数路径固定下来更稳妥。

【易错】
以为写了 `export * from './components'` 就自动按需。桶文件只是导出汇总，能不能删掉未使用部分取决于产物格式、副作用声明与消费者的打包配置。另一个错误是只测导入一个组件的产物，没测实际应用中带 Provider 的完整产物。

### 题目2：主题系统分三层，每层解决什么问题

【标准答案】
① CSS 变量层负责取值。仓库的 `global.css` 有 28595 字节、346 个不同变量，覆盖断点、颜色、字号与间距。组件样式引用变量而不是写死色值，换主题时只换变量，组件代码不动。
② 变体映射层负责语义。按钮样式文件里有一张 `variantMap`，把 default、filled、outline 等变体解析成背景、悬停色、文字色与边框，推导函数用 `darken` 与 `lighten` 从基础色算出悬停色。新增外观只改这张表。
③ 上下文层负责运行时覆盖。`AcmeThemeProvider` 合并父主题与覆盖项后放进 Context，`useAcmeTheme` 读取并在缺失时抛错，`useSafeAcmeTheme` 用空对象兜底。这一层让局部区域能用不同主题。
④ 三层之间靠引用连接：Context 的变化最终落到 CSS 变量的值上，变体表读取的变量随值变化重算样式。改动哪一层，影响范围完全不同。

【场景延伸】
- 一个运营后台要支持品牌换色，只改根元素的几个 CSS 变量就完成切换，按钮变体表里引用的变量跟着变，不需要重新渲染整棵组件树。
- 一个页面里要嵌入合作方的品牌区域，用局部 ThemeProvider 传覆盖项实现，其他区域保持原主题。

【追问】
- 问：CSS 变量切换会不会触发组件重渲染？答：不会。变量值写在 DOM 样式里，浏览器直接重绘，React 树不参与。这正是变量层比 Context 层适合高频切换的原因。
- 问：变体映射在什么时候计算？答：模块加载时。`variantMap` 是模块级常量，悬停色在导入时算好，不在每次渲染里重复计算。
- 问：Context 里的主题对象每次都新建会怎样？答：所有消费者都会重渲染。仓库用 `useMemo` 固定引用，但如果调用方传对象字面量作为 theme，依赖仍会每次变化。

【易错】
把三层混成一层，例如把颜色写死在组件里再用 Context 传字符串。这样每次换色都要重渲染组件树，性能差且难以维护。另一个错误是把 CSS 变量当成运行时 JavaScript 值读取，变量的变化不会通知到 React。

### 题目3：发布组件库前要做哪些校验，产物基线为什么重要

【标准答案】
① 代码规范校验。仓库用 ESLint 的 flat config 管 TypeScript 与 JavaScript，用 Stylelint 配合 styled 语法插件管样式，用 cspell 管拼写，自定义词库放在专门目录。这些检查在提交前与持续集成里各跑一次。
② 类型校验。根脚本 `typecheck` 跑 `tsc --noEmit`，覆盖整个工作区，能发现跨包类型不一致。组件库的类型就是接入方的 API，类型错比实现错更难被发现。
③ 提交约束。lint-staged 只检查暂存文件，按扩展名分发到 prettier、eslint 或 stylelint；提交信息由 commitlint 配合约定式提交模板约束。
④ 产物基线。上述四项都不检查产物规模。实测基线是 UI 包 48 文件 162802 字节、hooks 包 2 文件 1753 字节，把这两个数字写进流水线，文件数或字节数突变就失败并人工复核。它挡的是构建配置写错这类整体性问题。

【场景延伸】
- 一次发布改错了 tsup 的 entry 配置，产物从 48 个文件变成 2 个，所有校验都通过，接入方构建时才报错。加入产物基线后这类错误在发布前就被拦下。
- 一次升级把 styled-components 从依赖挪到了错误位置，产物体积突然增加一倍，基线检查触发复核，发现是打包器把运行时打了进去。

【追问】
- 问：产物基线阈值怎么定？答：用最近一次已知正常的发布作为基线，留一定浮动区间。每次合理增长后更新基线，不要用一个永不调整的绝对值。
- 问：lint-staged 和全量 lint 为什么要同时存在？答：前者保证提交快，只查改动文件；后者保证整体一致，能发现跨文件影响。只留一个都会留缺口。
- 问：为什么类型检查要在根上跑？答：工作区包之间的类型引用跨目录，每个包单独检查看不到全貌，根上的 `tsc --noEmit` 才能覆盖跨包契约。

【易错】
把校验等同于单元测试。规范、类型、拼写、提交信息与产物规模是不同的闸门，缺一层就多一类漏网错误。另一个错误是只在持续集成里跑校验，不在本地提交前跑，导致问题推迟到合并后才暴露。

## 参考文档

- tsup 官方文档关于入口与产物格式：https://tsup.egoist.dev/
- pnpm 官方文档关于工作区配置：https://pnpm.io/workspaces
- Turborepo 官方文档关于任务依赖与输出声明：https://turbo.build/repo/docs/core-concepts/caching
- styled-components 官方文档关于主题提供者：https://styled-components.com/docs/advanced#theming
- MDN 关于 CSS 自定义属性：https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_cascading_variables
- ESLint 官方文档关于 flat config：https://eslint.org/docs/latest/use/configure/configuration-files
- Stylelint 官方文档：https://stylelint.io/
- cspell 官方文档：https://cspell.org/docs/
- semver 官方规范：https://semver.org/

## 总结

组件库交付靠四件事：主题分层、按需路径、版本规则、发布校验。这个真实仓库的实践是：CSS 变量承载取值，变体映射承载语义，Context 承载运行时覆盖；UI 包用单入口加 ESM 摇树，hooks 包用多入口天然按需；三个包都停在 0.0.1，需要补更明确的兼容约定；校验有 eslint、stylelint、cspell、tsc 与提交闸门，但缺产物基线。

主题提供者的 `Object.assign` 就地合并是真实缺陷，会污染父主题和默认单例，改成先复制再合并即可。全局样式被 Provider 整份引入，是按需加载绕不开的固定成本，拆样式是唯一解。产物基线用 48 文件 162802 字节与 2 文件 1753 字节作起点，把配置错误挡在发布之前。

三件事可以直接拿去用：声明 `sideEffects` 并按模式列出 CSS，改掉就地合并，给流水线加一条产物规模检查。它们都不改变组件 API，却能把主题污染、按需失效与构建事故三类问题挡在门外。
