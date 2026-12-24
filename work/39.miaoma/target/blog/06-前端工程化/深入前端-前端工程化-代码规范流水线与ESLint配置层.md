# 深入前端: 前端工程化-代码规范流水线与ESLint配置层

## 纲要

工程化里最容易被低估的一块，不是打包器，也不是脚手架，而是代码规范的配置层。一个 monorepo 里几十个子包，如果每个包各自维护一份 lint 配置，规则会像细胞分裂一样失控：A 包禁了 `any`，B 包没禁；C 包用分号，D 包不用；新加一个包时，开发者往往直接复制最近一份配置，连版本号都一起复制过来。提交钩子的执行时机不在这里讨论，本文只讲配置层本身：为什么 ESLint 9 的 flat config 能把多包规则收敛成一份，typescript-eslint 的 parser 与 `project` 为什么缺一不可，globals 为什么必须显式声明，以及 Stylelint 与 cspell 这两条辅助线怎么定位。读完你应该能独立从零搭出一份可维护的配置，并解释每一个字段为何存在。

## 问题背景：规则为什么会失控

规范落地的难点从来不是「写一条规则」，而是「让同一条规则在所有地方以同一种方式生效」。在传统的 `.eslintrc` 体系里，配置靠目录层级向上查找并合并，这一过程对开发者几乎不可见：某个文件到底命中了哪几条规则，需要一层层往上翻 `.eslintrc`，还要注意 `root: true` 在哪里截断。多包仓库里，每个包都可能带一份配置，合并顺序依赖文件系统的目录结构，一旦把包挪到另一个位置，行为就变了。

flat config 把这件事反过来：配置文件是显式的数组，数组顺序就是合并顺序，哪里生效、被谁覆盖，看文件就能读懂。代价是迁移期要处理旧配置到新对象的映射，以及一批插件还没有适配 `configs.recommended` 的数组形态。

| 维度 | 传统 eslintrc | flat config |
|---|---|---|
| 配置载体 | 分散的 `.eslintrc.*` 文件 | 单一 `eslint.config.mjs` 数组 |
| 合并顺序 | 目录层级隐式向上查找 | 数组顺序显式决定 |
| 生效范围 | 由配置文件所在目录决定 | 由每项的 `files` 与 `ignores` 决定 |
| 多包复用 | 靠 `extends` 加 npm 包间接引用 | 直接展开共享配置对象 |
| 调试成本 | 需要追溯继承链 | 打开一个文件即可通读 |

## 依赖版本：为什么先钉版本再写配置

实际项目里踩过一次很典型的坑：ESLint 按印象装了一个版本，结果 VS Code 里看不到任何提示。最后发现是版本没有对齐。写在配置层的第一件事，是把四个核心依赖钉到一组相互兼容的版本：

- `eslint` 用 9.9.0；
- `typescript-eslint` 用 8.1.0，它同时提供 parser 与插件；
- `@eslint/js` 跟随主版本用 9.9.0，提供 JS 的推荐规则集；
- `globals` 用当时最新版本，负责提供运行环境的全局标识符清单。

除此之外还有一个排序插件，用来约束 import 的顺序。把这些写进 `devDependencies` 再安装，避免先写配置后装包导致编辑器报错与规则不生效交错出现，排查时很难分清是语法错误还是版本问题。

```json
{
  "devDependencies": {
    "eslint": "9.9.0",
    "typescript-eslint": "8.1.0",
    "@eslint/js": "9.9.0",
    "globals": "^15.0.0",
    "eslint-plugin-import": "^2.29.1"
  }
}
```

版本钉住之后还有一个坑：项目根 `package.json` 没有声明 `type: "module"`，那么配置文件写成 `eslint.config.js` 会被当成 CommonJS 解析，里面的 `import` 直接报错。实际的处理是直接创建 `eslint.config.mjs`，用扩展名显式声明这是 ESM 文件，绕开对根配置的依赖。这是一个很典型的「配置的配置」问题，规范工具本身的模块格式往往比业务代码更早暴露工程约定缺失。

## 配置骨架：每一段都在解决一个具体问题

配置文件的顶层导出是一个数组，数组里每一项都是一个配置块。下面是一份整理过的骨架，注释说明了每一段的意图：

```javascript
import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import importPlugin from 'eslint-plugin-import'

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/*.js'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tseslint.parser,
      globals: {
        ...globals.node,
      },
      parserOptions: {
        project: ['packages/*/tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      import: importPlugin,
    },
    rules: {
      'no-console': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
      'import/order': ['warn', { groups: ['builtin', 'external', 'internal'] }],
    },
  },
)
```

这段配置里有五个关键点，逐个拆开看：

第一，`ignores` 是全局排除项。只含 `ignores` 一个键的配置对象就是「全局 ignores」，作用和它排在第几项无关，写进数组末尾也一样全局生效；习惯上放在最前面，纯粹是为了阅读时先看到排除范围。它把 `node_modules`、`dist` 与所有 JS 文件排除掉。排除 JS 文件并不是说 JS 不需要规范，而是当前阶段只让 TypeScript 文件走这套配置，避免两种语言规则混在一起。

第二，`js.configs.recommended` 是 `@eslint/js` 提供的推荐规则集，覆盖 `no-undef`、`no-unused-vars` 这类语言层面的基础问题。它是普通对象，直接放进数组即可。

第三，`...tseslint.configs.recommended` 要展开。typescript-eslint 的推荐配置本身是一个数组，包含 apply 到 TS 文件的基础项与规则项。如果忘了展开，数组里会多出一个嵌套数组，ESLint 在加载阶段就会报错。这是从旧 `extends: ['plugin:@typescript-eslint/recommended']` 迁移过来时最常见的形态错误。

第四，`files: ['**/*.ts', '**/*.tsx']` 限定了后面这块配置的作用范围。flat config 里每一项都有自己的 `files`，同一文件命中多项时按顺序合并，后面的覆盖前面的。这比目录继承更可控，因为作用域写在配置里，不随文件位置变化。

第五，`languageOptions` 里的三件套才是类型感知 lint 的核心。`parser` 用 typescript-eslint 提供的解析器，让 ESLint 能读懂 TS 语法；`globals` 用 `globals.node` 补足 Node 环境的 `process`、`Buffer`、`__dirname` 等标识符；`parserOptions.project` 告诉解析器哪些 tsconfig 属于当前项目，否则类型信息拿不到，依赖类型的规则会全部失效。

```mermaid
flowchart TD
    A[eslint.config.mjs 导出数组] --> B[ignores 全局排除]
    A --> C[js.configs.recommended 基础规则]
    A --> D[展开 tseslint.configs.recommended]
    A --> E[files 命中 TS/TSX 的配置块]
    E --> F[parser 解析 TS 语法]
    E --> G[globals.node 注入环境标识符]
    E --> H[project 与 tsconfigRootDir 提供类型信息]
    F --> I[规则求值]
    G --> I
    H --> I
    I --> J[告警或报错]
```

## 类型感知 lint：project 与 tsconfigRootDir 的关系

`parserOptions.project` 告诉 ESLint 去哪里找 tsconfig，它需要一份文件路径的清单，通常是 `packages/*/tsconfig.json` 这样的 glob。`tsconfigRootDir` 则告诉 ESLint 这个 glob 以哪里为基准展开。这两个字段缺一个，类型信息就取不到；表现不是 lint 直接崩掉，而是依赖类型的规则静默失效，开发者以为自己写对了配置，实际上什么都没检查。

这里还牵出一个 monorepo 的真实结构问题：子包各自的 tsconfig 里 `include` 与 `references` 可能互相引用，如果 `project` 只写根 tsconfig，子包源码会被判为「不属于任何项目」，报出解析错误。按 `packages/*/tsconfig.json` 逐个纳入，是让每个子包都被覆盖的最小写法。

规则层面值得留意 `no-explicit-any`。实际配置里把它设为 `warn` 而不是 `error`，因为真实项目里存在大量第三方类型不完整的边界，`any` 一时无法全清。用 `warn` 可以先把口子收住，再逐步收敛。这与「一上来全开 error」的理想主义配置不同，后者往往导致开发者用 `eslint-disable` 大面积绕过，反而失去规范意义。

| 字段 | 缺失后的表现 | 排查方式 |
|---|---|---|
| `parser` | TS 语法解析失败 | 看报错是否出现在类型注解处 |
| `globals.node` | `process` 等标识符报未定义 | 检查报错标识符是否来自运行环境 |
| `project` | 类型感知规则不生效 | 打开一条需要类型的规则做反向验证 |
| `tsconfigRootDir` | glob 展开基准错误 | 检查文件路径是否被正确纳入项目 |
| `ignores` 与其它键同处一块 | 排除项只在块内生效 | 看这个块里是否还有 `rules`/`files` |

## Stylelint 与 cspell：两条辅助线怎么定位

ESLint 只管 JavaScript 与 TypeScript。样式层的规则由 Stylelint 负责，拼写层的规则由 cspell 负责。这两条线不需要和 ESLint 合并成一个工具，它们回答的问题不同：

- ESLint 回答代码结构有没有问题，例如未使用变量、`any` 逃逸、import 顺序混乱；
- Stylelint 回答样式书写是否符合约定，例如颜色格式、属性顺序、重复选择器；
- cspell 回答标识符与注释里有没有拼错的单词，专治 `recieve` 这类肉眼难查的低级错误。

它们共同的特征是都依赖一份显式的配置清单，并且都应该作为独立命令暴露在包管理脚本里，例如 `lint:js`、`lint:css`、`spellcheck`。配置层把它们分开，是为了让每条线可以独立演进：Stylelint 的规则升级不影响 ESLint，cspell 的自定义词表也不需要塞进 JS 规则里。真正需要统一的，是它们在流水线里的调用顺序与失败语义，这一层属于提交闸门的职责，不在这里展开。

```json
{
  "scripts": {
    "lint:js": "eslint .",
    "lint:css": "stylelint \"**/*.{css,scss}\"",
    "spellcheck": "cspell ."
  }
}
```

## 项目难点与解决方案

### 难点一：升级到 ESLint 9 后编辑器完全不报错

现状是命令行偶尔能跑出结果，VS Code 里却一片安静，开发者以为规则生效了，实际上没有。原因是编辑器插件读取配置文件的能力与命令行版本不同步，且根 `package.json` 没声明 ESM，`.js` 配置文件被当成 CommonJS 解析。解法是用 `.mjs` 扩展名明确模块格式，把 ESLint 与插件版本钉到相互兼容的一组，再在编辑器里指定使用工作区版本的 ESLint，而不是全局版本。验证手段是故意写一条必然违规的代码，看编辑器是否出现波浪线。

### 难点二：类型感知规则静默失效

现状是配置看起来完整，规则也没有拼写错误，但 `no-explicit-any` 之类的规则从不报警。原因是 `parserOptions.project` 缺失或 glob 没覆盖到目标文件，解析器拿不到类型信息，依赖类型的规则自动跳过。解法是把 `project` 写成覆盖所有子包的 glob，同时设置 `tsconfigRootDir` 为配置文件所在目录，并用一条故意违规的代码做反向验证：先确认它报警，再提交配置。

### 难点三：多包之间规则不一致

现状是几个子包规则各不相同，开发者复制配置时把旧版本号一起带过去。解法是把配置抽到仓库根的共享包，导出一个数组或工厂函数，各子包的 `eslint.config.mjs` 只做一行引用再追加少量本地覆盖。数组顺序决定优先级，本地覆盖写在展开的共享配置之后即可。这样规则只有一个真实来源，版本号也只需在一处升级。

## API 速览

| API 或字段 | 来源 | 作用 |
|---|---|---|
| `eslint.config.mjs` | ESLint 9 | flat config 支持的配置文件名之一，`mjs` 显式声明 ESM |
| `tseslint.config()` | typescript-eslint | 构造配置数组，允许直接放配置对象 |
| `js.configs.recommended` | @eslint/js | JS 语言层推荐规则集 |
| `tseslint.configs.recommended` | typescript-eslint | TS 推荐规则数组，需用展开运算符 |
| `ignores` | ESLint | 全局排除 glob，独占一块时全局生效 |
| `files` | ESLint | 配置块的作用文件范围 |
| `languageOptions.parser` | ESLint | 指定 TS 解析器 |
| `languageOptions.globals` | ESLint | 注入环境全局标识符 |
| `parserOptions.project` | typescript-eslint | 类型感知 lint 的 tsconfig 清单 |
| `parserOptions.tsconfigRootDir` | typescript-eslint | project glob 的基准目录 |
| `import.meta.dirname` | Node.js | 当前模块所在目录，作为基准目录 |
| `globals.node` | globals | Node 环境全局标识符表 |

## Demo 简单示例

下面是一份最小可运行的验证流程，用来确认配置确实生效：

```bash
pnpm add -D eslint@9.9.0 typescript-eslint@8.1.0 @eslint/js@9.9.0 globals eslint-plugin-import
```

创建 `eslint.config.mjs` 后，写一个故意违规的文件：

```typescript
const value: any = 'demo';
console.log(value);
```

执行检查：

```bash
pnpm exec eslint src/demo.ts
```

如果配置生效，`no-explicit-any` 与 `no-console` 会分别产生一条告警。若没有任何输出，依次检查文件是否被 `ignores` 排除、`files` 是否匹配到 `.ts`、`project` 是否包含了该文件所在的子包。把 `no-console` 临时改成 `error` 再跑一次，可以进一步确认规则级别是否按预期生效。

验证完成后把告警级别调回项目约定值，再把同样的配置复制到另一个子包，确认两个包得到完全一致的检查结果。这一步能同时验证配置共享与数组顺序覆盖是否按预期工作。

## 面试考点精讲

### 题目1：ESLint 9 的 flat config 相比 eslintrc 解决了什么问题？

**【标准答案】**
> flat config 用显式配置数组替代隐式目录继承，让规则来源与合并顺序都可从上到下直接读出，多包复用也变成普通的对象展开。

① **配置可见性**：传统 eslintrc 靠目录层级向上查找并合并，`root: true` 在哪里截断要逐年翻文件。flat config 把作用域写进每一项的 `files` 与 `ignores`，打开一个 `eslint.config.mjs` 就能通读全貌。

② **顺序即优先级**：数组后面的配置覆盖前面的，共享配置在前、本地覆盖在后，这就是全部合并规则。相比之下，`extends` 字符串背后是插件内部的合并逻辑，开发者很难预判结果。

③ **多包复用形态**：推荐规则如 `js.configs.recommended` 与 `tseslint.configs.recommended` 都是可直接展开的对象或数组，共享配置抽成仓库级模块后，子包只需一行引用。迁移时最常见的错误是忘了展开数组，导致配置块嵌套而加载失败。

④ **代价与边界**：迁移期要处理未适配插件的格式差异，且模块格式必须显式声明，根 `package.json` 没写 `type: module` 时要用 `.mjs` 扩展名。这不是语法洁癖，而是配置文件自身能否被解析的前提。

**【机制串联】**
配置文件导出数组 → ESLint 按顺序读取每一项 → `ignores` 先排除无关文件 → `files` 决定每项作用范围 → `languageOptions` 提供 parser 与 globals → 规则求值产出告警 → 编辑器与命令行读取同一份配置得到一致结果。

**【场景延伸】**
- 如果仓库里还留着一份旧 `.eslintrc`，答：先确认 ESLint 9 只读取 flat config 文件，旧文件不再生效，应删除或迁移，避免团队误以为它还在起作用。
- 如果某个子包需要一条例外规则，答：在展开共享配置之后追加一个只匹配该子包 `files` 的配置块，写本地覆盖，不要去改共享配置。

**【追问】**
- 为什么 `tseslint.configs.recommended` 要用展开运算符？答：它本身是一个配置数组，不展开就会作为单个嵌套项传入，ESLint 无法按配置块解析。
- `.mjs` 扩展名解决了什么？答：它显式声明模块为 ESM，不依赖根 `package.json` 的 `type` 字段，避免 `import` 语句在 CommonJS 解析下报错。

**【易错】** 把 `ignores` 和 `rules` 塞进同一个配置块，以为它在那里也能全局排除。`ignores` 只有独占一个配置对象时才全局生效；和 `rules`、`files` 同处一块时，它只是这一块内部的前置过滤，`node_modules` 与产物目录仍会被正常扫描。

### 题目2：类型感知 lint 为什么必须同时配 parser、globals 和 project？

**【标准答案】**
> 三者分别解决语法解析、环境标识符和类型信息，缺任何一项都会让规则要么报错要么静默失效，而不是给出明确提示。

① **parser 负责语法层**：ESLint 自带的 espree 只认标准 JavaScript， TypeScript 的类型注解与泛型语法需要 `tseslint.parser` 才能解析成 ESTree 兼容的 AST。

② **globals 负责环境层**：`no-undef` 判断标识符是否声明过，而 `process`、`Buffer` 这类标识符来自运行环境而非源码。用 `globals.node` 把它们注入，才不会把合法代码误报为未定义。

③ **project 负责类型层**：像 `no-explicit-any` 这类规则需要拿到类型信息，而类型信息来自 tsconfig。`parserOptions.project` 写明 `packages/*/tsconfig.json`，`tsconfigRootDir` 给出 glob 的基准目录，两者缺一不可。

④ **验证方式**：配置写完必须反向验证，故意写一条 `any` 或一个 `console.log`，确认规则确实报警。类型感知规则失效时不会产生错误日志，只看配置文本无法判断它是否真的在工作。

**【机制串联】**
读取源码 → parser 产出带类型节点的 AST → globals 补齐环境标识符避免误报 → project 定位 tsconfig 建立类型程序 → 规则访问类型信息 → 没有类型时规则自动跳过且不报错。

**【场景延伸】**
- 如果某个子包的文件始终不被 lint，答：先看它是否被 `ignores` 排除，再看 `files` 的 glob 是否匹配，最后确认 `project` 覆盖了该子包的 tsconfig。
- 如果把规则从 `warn` 改成 `error` 后 CI 全红，答：说明此前告警一直存在只是没卡住流程，应分批修复或用共享配置的局部覆盖逐步收紧，而不是一次性全开。

**【追问】**
- `tsconfigRootDir` 通常用哪个值？答：用 `import.meta.dirname` 指向配置文件所在目录，保证 project glob 的展开基准稳定，不随执行时的工作目录变化。
- 为什么 `no-explicit-any` 常设为 warn？答：真实项目里第三方类型不完整的边界短期清不干净，设 error 会逼出大量 disable 注释，反而削弱规范。

**【易错】** 以为规则不报警就是代码没问题。类型感知规则在拿不到 tsconfig 时会静默跳过，必须用故意违规的样例做一次反向验证。

### 题目3：ESLint、Stylelint 和 cspell 应该如何分工？

**【标准答案】**
> 三者按检查对象分工，ESLint 管 JS 与 TS 的结构，Stylelint 管样式约定，cspell 管拼写，配置各自独立，调用统一收口到包管理脚本。

① **检查对象不同**：ESLint 面向 JavaScript 与 TypeScript，处理未使用变量、import 顺序、`any` 逃逸；Stylelint 面向 CSS 与预处理器语法，处理颜色格式、属性顺序与重复选择器；cspell 面向所有文本中的单词，专抓拼写错误。

② **配置独立演进**：三者各有自己的配置文件与插件生态，强行合并会让升级互相牵制。把 `lint:js`、`lint:css`、`spellcheck` 写成独立脚本，每条线可以单独调整规则与版本。

③ **统一在调用层**：它们在流水线里的调用顺序与失败语义要一致，通常由提交闸门统一触发。配置层只负责定义每条线的规则，不负责决定什么时候运行。

④ **边界要清楚**：cspell 需要自定义词表来收编项目专有名词，词表应随仓库版本管理；Stylelint 的规则不要塞进 ESLint 的 overrides，因为文件类型完全不同，交叉配置只会增加排查成本。

**【机制串联】**
源码变更 → 按文件类型分发到三条检查线 → 各自读取自己的配置 → 产出告警或错误 → 包管理脚本汇总退出码 → 流水线据此决定是否放行。

**【场景延伸】**
- 如果想让三条线在 CI 里并行跑，答：拆成三个独立 job 或并行命令，各自产出报告，最后汇总结果，不要串成一条链导致前一条失败后后面的检查不执行。
- 如果团队抱怨 cspell 误报太多，答：维护一份随仓库版本管理的自定义词表，把项目专有名词加进去，而不是整体关闭拼写检查。

**【追问】**
- 为什么不建议把样式规则写进 ESLint 配置？答：ESLint 的 parser 面向 JS 与 TS，不解析 CSS 语法，跨语言配置无法生效且会误导后来者。
- 三条线的检查结果如何统一？答：用包管理脚本分别暴露命令，由上层流水线并行调用并汇总退出码，配置层保持独立。

**【易错】** 把 cspell 当成 lint 规则插件装进 ESLint。它是独立的文本拼写检查器，检查范围包括注释与文档，与 AST 规则不是一层。

## 参考文档

- https://eslint.org/docs/latest/use/configure/configuration-files
- https://eslint.org/docs/latest/use/configure/migration-guide
- https://typescript-eslint.io/getting-started
- https://typescript-eslint.io/packages/parser
- https://github.com/import-js/eslint-plugin-import
- https://stylelint.io/user-guide/configure
- https://github.com/streetsidesoftware/cspell
- https://nodejs.org/api/modules.html#modules_package_json_and_file_extensions

## 总结

规范配置层的价值不在于规则数量，而在于可推导性。flat config 用显式数组替代隐式继承，让规则来源与覆盖顺序都能一眼读出；typescript-eslint 的 parser、globals 与 project 分别守住语法、环境与类型三层，缺一就会静默失效；Stylelint 与 cspell 作为独立辅助线，通过独立脚本纳入统一流水线。落地时先钉版本、再定模块格式、最后用故意违规的样例反向验证配置确实生效，比抄一份看似完整的配置可靠得多。
