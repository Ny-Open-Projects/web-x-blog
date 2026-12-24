# 深入前端: 前端工程化-exports与types契约及publint校验

一个包装完之后能不能用，取决于三条线是否对齐：产物文件真实落在哪里，`package.json` 的入口字段指向哪里，条件导出把哪种消费者送到哪个文件。声明文件再正确，只要没进 tarball，用户拿到的就是没有类型的黑盒。本文用一个坏包和一个修好的包做对拍，看 publint 怎么把「本地能跑、发布后坏掉」的问题逐条报出来。双格式构建不在本文范围，这里只谈入口契约与校验。

## 纲要

本文只讲 `main`、`module`、`types`、`files`、`exports` 五个字段的契约关系，以及 publint 的报错与修复，不重复 tsup 的格式配置、peerDependencies 单例约束与组件目录结构。实测在容器本地盘完成：用两个最小包分别跑 publint、`npm pack --dry-run` 与严格模式类型检查，记录退出码、报错原文与 tarball 清单。包名已脱敏，环境为容器内 Node 20.20.2、publint 0.2.12、TypeScript 5.4.5。

- 真实仓库里 hooks 包的 `files` 与入口目录不一致，问题有多大
- 坏包在 publint 下的错误与建议分别是什么
- 修好的包仍被提示类型条件不够细，这条警告意味着什么
- 本地类型检查通过为什么不能代替 tarball 验证
- 发布前应该跑哪几条检查，顺序如何排

## 一、真实仓库里的两个包

UI 包的入口字段自洽：

```json
{
  "type": "module",
  "main": "es/index.js",
  "module": "es/index.js",
  "types": "es/index.d.ts",
  "files": ["es"]
}
```

hooks 包则有明显错位：

```json
{
  "type": "module",
  "main": "es/index.js",
  "module": "es/index.js",
  "files": ["build"]
}
```

hooks 包既没有 `types` 字段，`files` 又指向 `build`，而入口指向 `es`。构建配置里 `outDir: 'es'`，所以 `build` 并不是产物目录。这个组合正是发布事故的高发形态：本地工作区有完整文件，相对路径与工作区解析都能跑；一旦按 `files` 打包，tarball 里就没有入口文件。

容器实验按这个字段组合造了一个坏包，并把产物真的放在 `es/` 下，只为观察 publint 与 pack 的行为。结果显示 tarball 只有两个文件：`package.json` 与 `es/index.js`，体积 278 字节，解压后 257 字节。`types` 字段指向的 `es/index.d.ts` 根本不在清单里。

| 字段 | UI 包 | hooks 包 | 实验坏包 |
|---|---|---|---|
| `main` | `es/index.js` | `es/index.js` | `es/index.js` |
| `module` | `es/index.js` | `es/index.js` | `es/index.js` |
| `types` | `es/index.d.ts` | 无 | `es/index.d.ts` |
| `files` | `es` | `build` | `build` |
| `exports` | 无 | 无 | 无 |

实验坏包在 hooks 包的错位之上又加了 `types` 字段，目的正是让 publint 报出类型未发布这条错误，便于对照修复效果。

## 二、publint 对坏包说了什么

坏包的 publint 退出码是 1，输出分成两组。错误组只有一条，但足够致命：

```text
Errors:
1. pkg.types is es/index.d.ts but the file is not published. Is it specified in pkg.files?
```

建议组有两条：

```text
Suggestions:
1. pkg.module is used to output ESM, but pkg.exports is not defined. As NodeJS doesn't read pkg.module, the ESM output may be skipped. Consider adding pkg.exports to export the ESM output.
2. pkg.main is an ESM file, but it is usually better to use pkg.exports instead. If you don't support NodeJS 12.6 and below, you can also remove pkg.main.
```

三句话拆开看，正好对应三种不同性质的问题。

① 错误是硬失败。`types` 指向的文件没进 tarball，消费者安装后拿不到声明。现代 TypeScript 在严格模式下会报 TS7016，提示找不到声明文件。这类问题必须修，publint 也用退出码 1 明确表达。

② `module` 字段是打包器约定，不是 Node 标准。Node 读的是 `main` 与 `exports`，不看 `module`。只写 `module` 而不写 `exports`，Node 侧的 ESM 消费者可能直接被跳过，落到 `main` 指向的文件上。因为这里的 `main` 也是 ESM，Node 版本不同会出现不同的行为。

③ `main` 指向 ESM 文件在 Node 生态里属于历史遗留写法。publint 建议改用 `exports`，因为条件导出能明确区分 `import` 与 `require`，避免单个字段承担两种语义。这属于建议而非错误，因为大量现存包仍然这么写，改造是破坏性变更。

publint 的价值就在这里：它把「能跑」与「符合发布契约」分开。错误必须清零，建议可以按兼容性取舍。

## 三、修好之后还剩一条警告

修好的包做了四件事：`files` 改成 `dist`；`main` 指向 `dist/index.cjs`；`module` 指向 `dist/index.js`；补上条件导出。

```json
{
  "type": "module",
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "files": ["dist"],
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    }
  }
}
```

tarball 变成 378 字节，包含四个文件：`package.json`、`dist/index.js`、`dist/index.cjs`、`dist/index.d.ts`。publint 退出码变成 0，但仍给出一条警告：

```text
Warnings:
1. pkg.exports["."].types types is interpreted as ESM when resolving with the "require" condition. This causes the types to only work when dynamically importing the package, even though the package exports CJS. Consider splitting out two "types" conditions for "import" and "require", and use the .cts extension, e.g. pkg.exports["."].require.types: "./dist/index.d.cts"
```

这条警告很值得细看。条件导出里的键是有顺序的，解析器从上往下找第一个匹配项。这里 `types` 放在最前面且只有一份，指向 `.d.ts`。在 `require` 条件下，TypeScript 会把这份声明当成 ESM 类型描述，静态 `require` 的场景可能解析不到。修法是把 `types` 拆进两个子条件：

```json
"exports": {
  ".": {
    "import": { "types": "./dist/index.d.ts", "default": "./dist/index.js" },
    "require": { "types": "./dist/index.d.cts", "default": "./dist/index.cjs" }
  }
}
```

构建器在双格式场景下会同时产出 `.d.cts`，这里只要把它接进条件导出即可。边界也就清楚了：构建器负责让文件存在，`exports` 负责让消费者拿到正确文件，publint 负责在发布前把不一致喊出来。

```mermaid
graph TD
    A["构建产物 dist"] --> B["files 字段决定打包内容"]
    B --> C["tarball 清单"]
    C --> D{"types 指向的文件在不在"}
    D -->|不在| E["publint Error 退出码 1"]
    D -->|在| F{"exports 条件是否细分"}
    F -->|共用一份 types| G["publint Warning"]
    F -->|import 与 require 各自 types| H["publint 通过"]
```

## 四、为什么本地类型检查会骗人

实验还跑了一个严格模式消费者，写 `import { Button } from '@acme/ui'` 并断言 `Button` 的类型可解析（不给 `any`）。坏包与修好包的 `tsc` 都返回 0，看起来都通过。

原因在验证方式：消费者目录里的 `@acme/ui` 是指向源码目录的符号链接，而不是从 tarball 安装。符号链接让 TypeScript 能看到目录里真实存在的 `es/index.d.ts`，尽管这个文件被 `files` 排除在 tarball 之外。也就是说，**类型检查通过证明的是目录状态正确，不是发布状态正确**。

| 验证方式 | 坏包结果 | 能否发现发布问题 |
|---|---|---|
| 目录符号链接加 `tsc` | 通过 | 不能 |
| `npm pack --dry-run` 看清单 | 缺失声明文件 | 能 |
| publint 检查字段与文件 | 退出码 1 | 能 |
| 从 tarball 安装后再 `tsc` | 应报 TS7016 | 能 |

第四行是推演：本次没有真的把 tarball 装进干净目录再跑 `tsc`，所以不把它写成实测结论。但前两行已经足以说明问题：清单里没有声明文件，安装后自然拿不到。发布前验证必须以 tarball 为输入，不能拿工作区目录代替。

## 五、发布前的检查顺序

把实验里几条检查排成流水线，顺序很重要。

第一步构建。没有产物就谈入口字段没有意义。构建后先列目录，确认 `.js`、`.cjs`、`.d.ts` 都在预期路径；走双格式、需要 `.d.cts` 的场景（第四节末尾的最终形态）再加一条。

第二步跑 `npm pack --dry-run --json`。看 `files` 清单是否包含所有入口文件，是否混入旧目录、测试文件或源码。实验里坏包清单只有两个文件，一眼就能看出缺声明。

第三步跑 publint。错误清零是硬门槛；建议与警告按项目兼容性取舍。本次修好包退出码 0，但那条类型条件警告值得在双格式场景里一并修掉。

第四步从 tarball 安装到干净目录，分别用 `require` 与 `import` 拿组件，再跑严格模式 `tsc`。这一步验证的是消费者实际路径，能发现符号链接验证发现不了的问题。

第五步检查 peer 单例。装完后再跑 `npm ls react`，确认只有一份解析结果。宿主 React 单例的约束不在本文范围，这里只把它列进校验顺序，别在发布前漏掉。

顺序不能颠倒。先跑 publint 再构建，会把旧产物当输入；先看清单再跑 tsc，可以在最便宜的阶段发现最严重的问题。

## 六、五个常见卡点

难点一：`files` 与 `outDir` 分离维护。仓库里 hooks 包的 `files` 写 `build`、`outDir` 写 `es`，两处分别手改，改一处忘一处。解法是把 `files` 直接指向构建器配置的 outDir，或者在 `files` 里写显式文件清单并在流水线里用 pack 清单断言。

难点二：`main` 是 ESM 但没有 `exports`。Node 不读 `module` 字段，只靠 `main` 会落到 ESM 文件上，行为随 Node 版本变化。解法是补 `exports` 并按 `import` 与 `require` 分条件，同时保留 `main` 作为老工具链兜底。

难点三：类型条件共用一份声明。双格式包里只写一条 `types` 指向 `.d.ts`，`require` 侧可能被当成 ESM 类型。解法是在条件导出里给 `import` 与 `require` 各自配 `types`，分别指向 `.d.ts` 与 `.d.cts`。

难点四：本地验证与发布状态不一致。工作区符号链接让缺失声明不可见。解法是消费者验证必须从 tarball 安装，或者至少用 `npm pack --dry-run` 的清单做前置断言。

难点五：校验工具本身也可能失败。实验中 arethetypeswrong 的 CLI 在容器里返回了解包错误，没有产出有效结论。解法是不把工具失败当成通过，也不拿它当结论来源；本文的类型契约结论全部基于 publint 输出与 pack 清单。

## API 速览

| 字段或命令 | 作用 | 实验中的表现 |
|---|---|---|
| `files` | 决定 tarball 包含哪些文件 | 写错导致入口文件缺失 |
| `main` | 老工具链与 Node 的兜底入口 | 指向 ESM 时被 publint 建议改造 |
| `module` | 打包器识别 ESM 的约定字段 | Node 不读它 |
| `types` | 声明文件入口 | 不在 tarball 中触发 publint 错误 |
| `exports` | 条件导出，按模块系统分流 | 未定义触发两条建议 |
| `exports[].types` | 各条件下的类型入口 | 共用一份触发警告 |
| `npm pack --dry-run --json` | 查看 tarball 清单 | 坏包仅两个文件 |
| `publint` | 校验发布契约 | 坏包退出码 1，修好包退出码 0 |

## Demo 简单示例

实验里的坏包与修好包配置如下，包名已脱敏。

```json
{
  "name": "@acme/ui",
  "version": "0.0.1",
  "type": "module",
  "main": "es/index.js",
  "module": "es/index.js",
  "types": "es/index.d.ts",
  "files": ["build"]
}
```

```json
{
  "name": "@acme/ui",
  "version": "0.0.1",
  "type": "module",
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "files": ["dist"],
  "exports": {
    ".": {
      "import": { "types": "./dist/index.d.ts", "default": "./dist/index.js" },
      "require": { "types": "./dist/index.d.cts", "default": "./dist/index.cjs" }
    }
  }
}
```

第一段是失败样本，第二段是进一步收敛类型条件后的形态。数据可复现：跑 `npm pack --dry-run --json` 与 `npx publint` 就能对照，前者给 tarball 清单，后者给报错原文与退出码。

## 项目难点与解决方案

（本节给出一次真实修复的操作顺序。）

先把 `files` 改成实际产物目录，跑一次 `npm pack --dry-run`，确认入口文件出现在清单里。这一步能把最严重的错误从退出码 1 拉回 0。

再补条件导出，按 `import` 与 `require` 分流。若产物是双格式，把 `.d.ts` 与 `.d.cts` 分别挂在两个条件下，跑 publint 看警告是否消失。

最后从 tarball 装进干净目录，跑两条消费者用例。ESM 侧用 `import` 与 `import.meta.resolve`，CJS 侧用 `require` 与 `require.resolve`。两条路径都拿到组件且类型检查通过，才算修完。

## 面试考点精讲

### 题目1：pkg.files 写错会造成什么后果，为什么本地开发完全发现不了

【标准答案】

`files` 决定发布 tarball 的内容，写错等于把入口文件留在本地。分三点说。

① 发布层面。实验坏包把 `files` 写成 `build`，入口字段却指向 `es/index.js`，产物实际也在 `es/`。`npm pack --dry-run` 的清单只有 `package.json` 与 `es/index.js` 两个文件，声明文件 `es/index.d.ts` 没被收进去。更极端的错位是入口文件本身也不在清单里，用户安装后 `require` 直接报模块缺失。

② 本地为何正常。工作区里所有文件都在磁盘上，模块解析按相对路径或符号链接找文件，根本不读 `files`。实验中的符号链接消费者甚至能通过严格模式 `tsc`，因为 TypeScript 看到了目录里真实存在的声明文件。也就是说，本地验证的是目录状态，用户验证的是 tarball 状态，两者不是一回事。

③ 怎么防。构建后先跑 `npm pack --dry-run --json`，断言清单包含 `main`、`module`、`types` 指向的所有文件；再跑 publint，把错误当硬门槛。最后的消费者验证必须从 tarball 安装，不能用工作区链接代替。

【场景延伸】

- 团队从 `dist` 改成 `es` 目录，只改了构建配置，忘了改 `files`。发布后 tarball 里还是旧目录名，用户拿到空包。
- 包里需要附带模板资产，但 `files` 只写了产物目录。用户在运行时报模板找不到，清单检查能提前发现。
- 用 pnpm 工作区发布，内部包通过工作区协议引用。若 `files` 漏掉声明文件，工作区内一切正常，外部消费者类型全丢。

【追问】

- 问：`files` 不写会怎样？答：npm 会按默认规则收集文件，可能把源码、测试和配置都带进去，包体变大且暴露内部实现。显式白名单更可控。
- 问：`npm pack --dry-run` 和真的 `npm pack` 有什么区别？答：前者只列清单不生成 tarball，适合做流水线断言；后者生成文件，用于最终消费者验证。两者都要跑。
- 问：为什么符号链接消费者能骗过类型检查？答：因为 TypeScript 按链接指向的目录读文件，能看见被 `files` 排除的文件。只有从 tarball 安装才能复现用户的文件集合。

【易错】

最常见的错是拿工作区验证代替发布验证，符号链接让缺失文件不可见。第二个错是只改构建配置的 outDir 不改 `files`，两处配置分散维护。第三个错是看到 publint 退出码 0 就跳过 tarball 安装验证，校验器不能覆盖所有运行时路径。

### 题目2：exports 字段为什么比 main 和 module 更可靠，条件顺序有什么坑

【标准答案】

`exports` 是 Node 官方定义的入口契约，`main` 与 `module` 各有历史局限。

① 标准性。`module` 是打包器约定，Node 根本不读。实验里 publint 明确提示：只写 `module` 而不写 `exports`，Node 的 ESM 输出可能被跳过。`main` 虽然是官方字段，但只能指向一个文件，无法区分 `import` 与 `require`。`exports` 能按条件给不同文件，还能用子路径白名单限制对外可见范围。

② 顺序敏感。条件导出从上往下匹配，第一个命中就生效。把 `types` 放在最前面且只有一份时，`require` 消费者也会命中它；publint 在修好包里仍然警告这份声明会被当成 ESM，建议拆成两个子条件，分别指向 `.d.ts` 与 `.d.cts`。这说明条件顺序不是排版问题，而是解析语义。

③ 兜底策略。`exports` 会影响老工具链，所以通常保留 `main` 作为兜底，并把 `exports` 中每个条件写全。实验里 publint 的建议也提到，只有在不需要支持很老的 Node 时才能删掉 `main`，删除属于破坏性变更。

一个标准形态是：`import` 条件下给 `types` 与 ESM 文件，`require` 条件下给 `types` 与 CJS 文件，包根用 `main` 兜底。这样现代解析器走精确路径，老工具链仍有退路。

【场景延伸】

- 包想同时暴露子路径，例如 `@acme/ui/button`。`exports` 里要显式列出这个子路径，否则 Node 报 ERR_PACKAGE_PATH_NOT_EXPORTED。
- 组件库只发 ESM，`exports` 仍然值得写，因为它可以声明 `types` 条件并限制深层路径访问。
- 消费者用 TypeScript 的 node16 解析模式。此时 `import` 与 `require` 走不同声明文件，条件顺序写错会直接导致类型失效。

【追问】

- 问：`exports` 里 `types` 为什么要放在条件内部而不是顶层？答：顶层共用一份会让两种模块系统都命中同一声明。放进各自条件后，`import` 拿 `.d.ts`，`require` 拿 `.d.cts`，与运行时文件保持一致。
- 问：加了 `exports` 还能用深层路径吗？答：只有在 `exports` 里显式列出的子路径才能用，其他路径会被 Node 拒绝。这正是入口收敛的价值。
- 问：怎么验证条件顺序对不对？答：分别在 CJS 与 ESM 消费者里打印 `require.resolve` 与 `import.meta.resolve`，再跑严格模式 `tsc`，看两侧是否都拿到预期文件与类型。

【易错】

第一个错是只写 `module` 以为 Node 也能读，结果 ESM 路径被跳过。第二个错是在 `exports` 顶层只放一份 `types`，忽略 `require` 侧的解析。第三个错是加了 `exports` 却忘了子路径白名单，用户原来能用的深层路径突然全部报错。

### 题目3：publint 报了错误、建议和警告，发布前分别怎么处理

【标准答案】

按严重程度分三类处理，不要一律当成警告忽略。

① 错误必须清零。实验里坏包唯一的错误是 `pkg.types is es/index.d.ts but the file is not published`，退出码 1。它意味着声明文件没进 tarball，消费者拿不到类型。修复方式是把 `types` 指向的文件加入 `files` 白名单，或修正 `files` 目录名。错误不清零就不能发版。

② 建议按兼容性取舍。坏包有两条建议：`module` 存在但没有 `exports`，`main` 指向 ESM 文件。前者应尽早补 `exports`；后者如果要兼容老 Node 可以保留 `main`，新包则建议直接走条件导出。建议不阻塞发布，但应在路线图里有明确处理计划。

③ 警告要看场景。修好包退出码已经是 0，但仍提示顶层 `types` 在 `require` 条件下被当成 ESM，建议拆成两个条件并用 `.d.cts`。如果包只发 ESM，这条警告影响有限；如果发双格式，就应按提示修掉，否则 CJS 消费者类型会出问题。

处理顺序是先错误、再警告、最后建议。每次修完都重跑 publint 与 pack 清单，确认没有引入新的不一致。publint 只校验发布契约，不替代消费者验证，最后仍要从 tarball 安装跑一次真实 `import` 与 `require`。

【场景延伸】

- 一个包被 publint 报十条建议，团队想一次性全改。风险是同时引入破坏性变更，应分两个版本逐步处理，先补 `exports` 再删 `main`。
- 包只发 ESM，publint 仍提示 `main` 指向 ESM。若消费者全是打包器，这条可以接受，只需在文档里写清楚支持范围。
- 双格式包的警告提到 `.d.cts`，但构建配置只生成 `.d.ts`。这时要回到构建层补格式，而不是在 `exports` 里硬写一个不存在的文件。

【追问】

- 问：publint 退出码 0 就代表包没问题吗？答：不代表。它只校验发布字段与文件的契约，不验证运行时行为，也不保证类型语义在所有解析模式下都正确。仍要做 tarball 消费者验证。
- 问：警告和建议哪个更严重？答：警告通常指向可能实际出错的解析场景，建议偏向现代化改造。优先修警告，再排建议。
- 问：arethetypeswrong 失败算不算通过？答：不算。实验中它在容器里返回解包错误，没有产出结论。工具失败时不能把它记为通过，应换命令或标为未验证。

【易错】

第一个错是把错误当建议忽略，带着未发布的声明文件发版。第二个错是看到退出码 0 就认为万事大吉，忽略仍存在的类型条件警告。第三个错是把校验工具的执行失败当成结果，写出工具没给出的结论。

## 参考文档

- https://publint.dev/
- https://github.com/bluwy/publint
- https://nodejs.org/api/packages.html#exports
- https://nodejs.org/api/packages.html#package-entry-points
- https://www.typescriptlang.org/docs/handbook/modules/reference.html#node16-nodenext
- https://docs.npmjs.com/cli/v10/commands/npm-pack
- https://github.com/arethetypeswrong/arethetypeswrong.github.io
- https://www.typescriptlang.org/tsconfig#moduleResolution

## 总结

入口契约的核心是把「文件存在」和「文件被找到」分开。构建器让文件存在，`files` 决定哪些文件进 tarball，`main`、`module`、`types` 与 `exports` 决定消费者拿到哪一个。实验里坏包因 `types` 未发布被 publint 判错误、退出码 1；修好包退出码 0，但仍提示顶层 `types` 在 `require` 条件下会被当成 ESM，需要拆到两个条件里并接上 `.d.cts`。还要记住一个陷阱：工作区符号链接下的严格类型检查会通过，却看不到被 `files` 排除的文件，所以发布验证必须以 tarball 为输入。
