# 深入前端: React18-提交前质量闸门 husky 与 lint-staged 与 cspell

> 规范靠口头约定一定失效。能被机器拦住的错误，就不该留到 code review。这条闸门由三层组成：husky 把 Git 的钩子接管过来，lint-staged 让检查只跑暂存区，cspell 把拼写错误也纳入可拦截范围。三层缺一层，闸门就有缝。

## 纲要

- 三道防线与它们的成本曲线
  - 编辑器内提示、提交前拦截、CI 兜底
  - 为什么提交前是性价比最高的一层
- Git 钩子的原生机制与它的两个硬伤
  - `.git/hooks` 目录与 `pre-commit`、`commit-msg`
  - 钩子不能入库、不能随 clone 分发
- husky 做的事：只改一个 Git 配置
  - `core.hooksPath` 的指向
  - `npx husky init` 生成什么
  - `prepare` 脚本为什么必须存在
- lint-staged：把检查范围从全仓压到暂存区
  - 文件列表怎么传给命令
  - `--fix` 回写与二次入暂存
  - 未暂存改动的 stash 与恢复
  - 按扩展名分组的意义
- cspell：把拼写错误变成可拦截项
  - `cspell.json` 的五个关键字段
  - 自定义词典与 `addWords`
  - `ignorePaths` 与 `--gitignore` 的分工
  - 缓存文件的两面性
- commit-msg 与提交信息规范
  - commitlint 的 `--edit` 参数
  - 交互式提交工具的分工
- 闸门的真实耗时与优化
- 项目难点与解决方案
- 面试考点精讲
- API 速览 / Demo 简单示例 / 参考文档 / 总结

## 三道防线与它们的成本曲线

同一个问题，在不同阶段被发现，修复成本差一个数量级。变量名拼错在编辑器里会有一条波浪线，改一下三秒；到了 code review，评审者要指出、作者要改、要重新推一次，十分钟；到了线上，日志里出现一个 `undefined is not a function`，排查要半小时起。

| 防线 | 触发时机 | 覆盖范围 | 单次成本 | 修复成本 |
|---|---|---|---|---|
| 编辑器插件 | 输入时 | 当前文件 | 零 | 秒级 |
| 提交前钩子 | `git commit` | 暂存区 | 秒到十秒 | 分钟级 |
| CI 流水线 | push 之后 | 全仓或变更集 | 分钟级 | 十分钟级 |
| 线上监控 | 用户触发 | 真实流量 | 无 | 小时级 |

编辑器插件的问题是「不可强制」。团队里十个人，八个装了 ESLint 插件，两个没装，那两个人提交的代码就是脏的。插件也无法覆盖所有规则，比如提交信息格式、拼写、跨文件的重名检测。

所以真正能作为团队底线的是提交前钩子这一层。它有两个特点：执行环境是开发者本机，反馈在几秒内；执行时机在代码进入历史之前，拦下来的东西不会污染主干。

## Git 钩子的原生机制与它的两个硬伤

Git 本身就提供钩子。每个仓库的 `.git/hooks` 目录下有一批 `.sample` 结尾的示例文件，把后缀去掉、加上可执行权限，它就会在对应时机被调用。

与提交相关的两个最常用。`pre-commit` 在 `git commit` 生成提交对象之前执行，退出码非零则提交中止。`commit-msg` 在提交信息写入之后、提交完成之前执行，参数是存放提交信息的临时文件路径，退出码非零同样中止。

```bash
# 手工启用一个钩子的原始做法
cp .git/hooks/pre-commit.sample .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit
```

这套机制有两个硬伤。第一，`.git` 目录不进版本控制，钩子脚本无法随仓库分发。新同事 clone 下来，`.git/hooks` 里只有 `.sample` 文件，他本地没有任何检查，提交照样能过。第二，不同人可能各自改本地的钩子，行为不一致，出问题时无法对齐。

husky 解决的就是这两点：把钩子脚本放到版本控制里，再让 Git 去那个目录找。

## husky 做的事：只改一个 Git 配置

husky 的核心动作只有一个：执行 `git config core.hooksPath .husky/_`（v9 的 `npx husky init` 配的就是这个路径）。Git 原本固定去 `.git/hooks` 找钩子，改了 `core.hooksPath` 之后就改去 `.husky/_` 找入口，入口再转发到仓库里的 `.husky/pre-commit` 等用户脚本。这个目录在仓库里，可以被提交、被 clone、被 review。

```bash
pnpm add -D husky
npx husky init
```

`init` 做三件事：创建 `.husky/pre-commit` 文件、往 `package.json` 的 `scripts` 里加一条 `"prepare": "husky"`、把 `core.hooksPath` 指向 `.husky/_`。第三件事是隐式的，前两件是显式的。

`prepare` 这条脚本是整个机制能自动生效的关键。它的触发时机是 `npm install` 与 `pnpm install` 完成之后。也就是说，任何人 clone 下来跑一次安装，钩子就自动装好了，不需要额外看文档。这就是 husky 相对原生钩子的全部价值所在：把「记得手动装」变成「安装即生效」。

仓库里的 `pre-commit` 长这样：

```sh
#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

# pnpm lint
pnpm spellcheck && npx lint-staged
```

前两行是 husky 5-8 的固定头部，第二行加载 `_/husky.sh` 里的环境变量与错误处理函数；那一版的安装命令是 `husky install`，不是 `init`。husky 9 已经把 `.husky/_/husky.sh` 换成只打印 DEPRECATED 提示的占位脚本（v10 会直接失败），新生成的钩子只有业务命令。仓库里保留着旧形态，v9 下仍能执行，但每次提交会多打一行弃用警告，属于应当清掉的历史写法。

业务命令是 `pnpm spellcheck && npx lint-staged`。`&&` 决定短路语义：拼写检查不过，`lint-staged` 直接不跑。这个顺序有意为之，拼写检查最便宜也最容易误报，先跑它能让开发者最早看到问题。

`commit-msg` 只有一行实质内容：

```sh
#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

npx commitlint --edit "${1}"
```

`--edit` 后面跟的是 Git 传进来的提交信息文件路径。commitlint 读这个文件、按 `commitlint.config.cjs` 里的规则校验，不通过就退出非零，提交中止。

```js
// commitlint.config.cjs
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [2, 'always', ['feat', 'fix', 'docs', 'style', 'refactor', 'test', 'chore', 'build', 'ci', 'perf', 'revert']],
    'subject-case': [0],
    'header-max-length': [2, 'always', 100]
  }
};
```

`type-enum` 定义了允许的类型前缀，`subject-case` 关掉大小写限制，因为中文标题没法判大小写。这两条是最常见的最小配置。

## lint-staged：把检查范围从全仓压到暂存区

钩子能拦住问题了，但成本还没解决。一个两百个文件的项目，全仓 `eslint` 要十几秒，全仓 `stylelint` 再加几秒，开发者每次提交都要等二十秒，很快他就会开始用 `--no-verify`。

lint-staged 的思路是把范围从「全仓」压到「这次要提交的文件」。它从 Git 读取暂存区文件列表，用配置里的 glob 分组，对每组执行对应命令，并把匹配到的文件路径追加到命令末尾。

仓库里的配置写在 `package.json`：

```json
{
  "lint-staged": {
    "*.{md,json}": [
      "prettier --cache --write --no-error-on-unmatched-pattern"
    ],
    "*.{css,less}": [
      "stylelint --fix",
      "prettier --cache --write"
    ],
    "*.{js,jsx}": [
      "eslint --fix",
      "prettier --cache --write"
    ],
    "*.{ts,tsx}": [
      "eslint --fix",
      "prettier --cache --parser=typescript --write"
    ]
  }
}
```

四个分组对应四类文件，每组是命令数组，按顺序串行执行。注意这里没有 `pnpm` 前缀，lint-staged 会直接在 `node_modules/.bin` 里找可执行文件，少一层进程启动。

第一条命令通常带 `--fix`，这是「修复」而不是「检查」。`eslint --fix` 能自动改掉缩进、引号、可省略的括号，改完的文件由 lint-staged 重新 `git add` 进暂存区。这就是「提交的代码永远是修好的版本」的实现方式。修不了的规则（比如未使用变量）仍然报错，提交中止。

第二条 `prettier --write` 负责格式化。ESLint 与 Prettier 的职责在这里是分开的：ESLint 管语义与潜在错误，Prettier 管排版。仓库把两者串行，先让 ESLint 修语义，再让 Prettier 统一格式，避免两者互相覆盖。

`--parser=typescript` 这个参数值得单独说。它显式指定解析器，不依赖 Prettier 按扩展名推断。好处是行为确定，`.d.ts`、`.tsx` 都能按 TS 语法解析；代价是这一组里的所有文件都按 TS 解析，如果分组写松了混进 `.md`，会因为语法不合法直接失败。所以分组必须按扩展名严格切开，不能图省事写 `*.{ts,tsx,md}`。

`--cache` 是另一个性能开关。Prettier 会把「文件内容哈希到格式化结果」的映射写到 `node_modules/.cache/prettier`，内容没变的文件直接跳过。ESLint 九也支持 `--cache`，仓库里没开，因为 ESLint 的缓存文件在跨分支切换时容易失效不准。

未暂存改动的处理是 lint-staged 最容易被误解的部分。场景是这样的：一个文件你改了十行，只 `git add` 了其中三行，剩下七行还在工作区。这时候如果直接对工作区的文件跑 `eslint --fix`，修复结果会带上那七行未提交的改动，等于把不该提交的内容一起提交了。

lint-staged 的做法是先把未暂存的改动 stash 起来，让工作区回到「只有暂存内容」的状态，跑完检查与修复，把结果写回暂存区，再恢复 stash。整个过程对开发者透明，只会在极端情况下留下冲突。

| 阶段 | 工作区状态 | 暂存区内容 |
|---|---|---|
| 提交前 | 十行改动 | 三行 |
| stash 后 | 三行 | 三行 |
| 检查修复后 | 三行（可能被格式化） | 三行（修复版） |
| 恢复 stash | 十行（三行修复版加七行原样） | 三行（修复版） |

这套机制有个副作用：如果 stash 恢复时冲突，Git 会留下 `.git/lint-staged_*` 备份目录，需要手工处理。发生概率很低，但一旦发生，开发者会以为代码丢了而惊慌。

```mermaid
sequenceDiagram
    participant D as 开发者
    participant G as Git
    participant H as husky pre-commit
    participant L as lint-staged
    participant C as cspell
    D->>G: git commit
    G->>H: 触发 pre-commit
    H->>C: pnpm spellcheck
    C-->>H: 退出码 0 或 1
    alt 拼写检查失败
        H-->>G: 非零退出
        G-->>D: 提交中止
    else 拼写检查通过
        H->>L: npx lint-staged
        L->>G: 读取暂存区文件列表
        L->>L: stash 未暂存改动
        L->>L: eslint --fix 与 prettier --write
        L->>G: 修复结果写回暂存区
        L->>L: 恢复 stash
        L-->>H: 退出码
        H-->>G: 退出码
        G->>G: 触发 commit-msg
        G->>G: commitlint 校验信息
        G-->>D: 提交完成或中止
    end
```

## cspell：把拼写错误变成可拦截项

拼写检查是三条规范里最容易被抵触的一条。变量名写成拼音、注释里出现自造缩写、组件名叫 `Buttom`，这些都不影响编译，但会长期污染代码库的可读性。要拦它，需要一个能区分「合法英文单词」与「乱写」的工具。

`cspell` 就是干这个的。它内置一份词典，对每个标识符按驼峰与下划线切词，逐个查词典，查不到就报错。

```json
{
  "import": ["@cspell/dict-lorem-ipsum/cspell-ext.json"],
  "caseSensitive": false,
  "dictionaries": ["custom-words"],
  "dictionaryDefinitions": [
    {
      "name": "custom-words",
      "path": "./.cspell/custom-words.txt",
      "addWords": true
    }
  ],
  "ignorePaths": [
    "**/node_modules/**",
    "**/dist/**",
    "**/lib/**",
    "**/docs/**",
    "**/stats.html",
    "**/language/**",
    "**/language.ts",
    "**/package.json",
    "eslint.config.js"
  ]
}
```

五个字段各有明确分工。

`dictionaries` 声明本配置启用哪些词典，`custom-words` 是自定义的那个。`dictionaryDefinitions` 定义这个词典的名字、文件路径、是否允许自动追加词条。`path` 指向 `./.cspell/custom-words.txt`，文件内容是一行一个词。

`addWords: true` 决定了编辑器的快速修复能不能写回。装了 Code Spell Checker 插件的人在报错处右键，选「添加到词典」，插件会把这个词追加到 `custom-words.txt`。没有这个开关就只能改配置，体验差很多。

`ignorePaths` 是排除清单。这里排除的东西很有讲究：`node_modules` 与 `dist` 是构建产物，`docs` 是生成文档，`package.json` 里全是包名与作者名，`stats.html` 是打包分析报告。这些位置的「拼写错误」都不是人写的，检查它们只会制造噪音。

`caseSensitive: false` 让大小写不敏感，`button` 与 `Button` 视为同一个词，少一半误报。

`import` 引入额外词典。这里引的是占位文本词典，因为文档里有 `lorem ipsum` 这类示例文字。

实际执行的命令比配置文件更能说明设计意图：

```json
{
  "scripts": {
    "spellcheck": "cspell lint --dot --gitignore --color --cache --show-suggestions \"(packages|apps)/**/*.@(html|js|cjs|mjs|ts|tsx|css|scss|md)\""
  }
}
```

`--dot` 让扫描包含点开头的文件，`.eslintrc` 这类配置也会被检查。`--gitignore` 读 `.gitignore` 再排除一遍，与 `ignorePaths` 形成双重保险。`--cache` 把结果写到 `.cspellcache`，只重扫改动过的文件。`--show-suggestions` 在报错时给出最接近的候选词，这是提升体验的关键，没有它开发者要自己去猜正确拼写。

路径参数里用 `@(...)` 做扩展名分组，外面加双引号是为了让 shell 把整串原样交给 cspell。这里的 `@()` 由 cspell 内部的 glob 引擎解析，不是 shell 的扩展通配；把整串当字面量传给 cspell 恰恰是正确路径，实测带引号时 cspell 正常匹配文件并以退出码 1 报错。

`--cache` 有两面性。它让日常提交从三秒降到半秒，但配置文件改动后缓存不会自动失效。改了 `ignorePaths` 却发现报错没消失，八成是缓存还拿着旧结果，删掉 `.cspellcache` 重跑即可。CI 上通常关掉缓存，或者把缓存目录纳入 CI 的缓存策略，避免脏缓存导致漏检。

## 闸门的真实耗时与优化

三层叠起来，一次提交的实际耗时大致是这样。

| 步骤 | 典型耗时 | 主要成本 |
|---|---|---|
| `pnpm spellcheck`（首次） | 3 到 8 秒 | 全仓扫描加词典加载 |
| `pnpm spellcheck`（命中缓存） | 0.3 到 1 秒 | 只扫改动文件 |
| `eslint --fix`（暂存区） | 1 到 2 秒 | 启动 Node 进程比检查本身更贵 |
| `prettier --write` | 0.5 到 1 秒 | 同上 |
| `commitlint` | 0.3 秒 | 纯文本校验 |

耗时的大头不是检查逻辑，而是 Node 进程的启动与依赖加载。ESLint 九启动一次约一秒，Prettier 半秒，cspell 首次加载词典两秒起。这也解释了为什么 lint-staged 不写 `pnpm eslint`：多一层包管理器转发就多一次进程创建。

真正需要优化的是 `spellcheck` 那一步。它是唯一还在做全仓扫描的环节，与 lint-staged 的增量理念冲突。两种改法：把它也加进 lint-staged 分组，只扫暂存文件；或者保留全仓但在 CI 上跑，本地只跑暂存部分。前者更快，后者更严，取决于团队更怕慢还是更怕漏。

## 项目难点与解决方案

### 难点一：新同事 clone 下来提交直接过，检查完全没生效

**现状**：本地一切正常，新同事提交了一个缩进全乱的组件，CI 也没拦住，因为 CI 只跑构建不跑 lint。

**原因**：他 clone 之后直接在 IDE 里打开项目，没有跑 `pnpm install`，`prepare` 脚本自然没执行，`core.hooksPath` 还指向默认的 `.git/hooks`。husky 的自动生效依赖安装这一步，安装没跑，钩子就是空的。

**解法**：三道补丁。其一，README 第一行写清必须 `pnpm install`，并把 `dev` 脚本前置一次 `husky` 检查。其二，在 CI 里加一步 `pnpm lint` 与 `pnpm spellcheck`，本地可以绕过，服务端绕不过。其三，用 `git config core.hooksPath` 的检查脚本放进 `postinstall`，检测到未配置就打印醒目提示。三条里第二条最有效，因为它是唯一无法被本地环境绕过的。

### 难点二：Windows 上 cspell 报「没有需要检查的文件」并返回成功

**现状**：同一份配置，macOS 同事的机器上能报出十几个拼写错误，Windows 同事跑同一条命令显示通过，CI 上又报错。

**原因**：漏检与 `@()` 无关——cspell 自己的 glob 引擎能正确解析这段字面量。真正会让 Windows 上「无文件可检查」的，是路径分隔符写法（`**` 与反斜杠在 Windows 下的匹配差异）、`.gitignore` 规则命中后把目标文件排除、`.cspellcache` 里留着上一次的脏结果，以及 npm 脚本的执行 shell 与预期不一致。这些都会让 cspell 收到一个看起来合法、实际匹配不到文件的输入，按「无文件可检查」返回零。

**解法**：按顺序排查。先看 cspell 输出的 `Files checked` 计数，为零就查 glob 与路径分隔符，统一用正斜杠；再删掉 `.cspellcache` 重跑，排除脏缓存；然后核对 `--gitignore` 有没有把目标目录排除；最后在 `.npmrc` 里设 `script-shell` 或在 CI 里显式用同一个 shell。改完在三个平台上各跑一次，对比 `Files checked` 与退出码是否一致。

### 难点三：预提交从三秒变成二十秒，团队开始集体加 --no-verify

**现状**：包数量从两个涨到六个之后，每次提交要等二十秒，两周内出现了十几次 `git commit --no-verify`。

**原因**：`spellcheck` 是全仓扫描，文件数从三百涨到三千，即使有缓存，首次与切分支后仍然全量。`&&` 又是短路结构，拼写检查慢会拖住后面所有步骤。开发者感受不到「检查在保护我」，只感受到「提交被卡住」。

**解法**：把 `spellcheck` 从全仓改成暂存区，命令换成 `cspell lint --no-progress --cache --show-suggestions` 并把文件列表交给 lint-staged 追加。全仓检查挪到 CI 的每日定时任务。改完之后单次提交回到两秒内，`--no-verify` 的使用记录归零。这里的原则是：本地闸门要快到没人想绕，严格性交给服务端。

## 面试考点精讲

### 题目1：husky 是怎么让 Git 钩子跟着仓库分发的？

**【标准答案】**
> 它把钩子脚本从 `.git/hooks` 挪到版本控制内的 `.husky` 目录，再用 `core.hooksPath` 让 Git 去 `.husky/_` 找入口，配合 `prepare` 脚本在安装后自动配置。

① **原生机制的局限**：Git 只认 `.git/hooks`，而这个目录属于本地仓库元数据，不进版本控制，也无法随 clone 分发。所以原生钩子只能靠每个人手工 `cp` 示例文件，团队里必然有人漏装。

② **配置重定向**：husky 执行 `git config core.hooksPath .husky/_`，这个配置写在 `.git/config` 里，是仓库级的。配置一旦生效，Git 在执行 `pre-commit`、`commit-msg` 等时就去 `.husky/_` 找入口，由它转发到 `.husky` 目录下的同名用户脚本，完全绕过 `.git/hooks`。

③ **自动生效的钩子**：`npx husky init` 会往 `package.json` 写 `"prepare": "husky"`。`prepare` 是 npm 生命周期的标准钩子，在 `install` 之后自动执行。于是任何人 clone 后跑一次安装，`core.hooksPath` 就被配好，不需要额外文档。

④ **边界**：它只在有 `.git` 目录的环境里生效。CI 上通常是 `git clone` 出来的，钩子会装上但流水线不会触发 `git commit`，所以 CI 必须单独跑 lint。husky 9 下，Docker 构建里如果没有 `.git`，`prepare` 里的 `husky` 只打印 `.git can't be found` 并以零退出，安装照常成功，不需要 `|| true`；用的是 husky 8 时才会非零退出，这时才需要 `|| true` 或 `HUSKY=0` 跳过。

**【机制串联】**
`pnpm install` → 触发 `prepare` → 执行 `husky` → 写 `core.hooksPath=.husky/_` → `git commit` 时 Git 调用 `.husky/_` 入口并转发到 `.husky/pre-commit` → 脚本退出码决定是否放行。

**【场景延伸】**
- 面试官问团队里有人不想装钩子怎么办。答：本地无法强制，只能在 CI 上补一道 `pnpm lint`，让绕过的人在流水线上付出代价。
- 面试官问 husky 和 lint-staged 是不是必须一起用。答：不是，husky 只负责触发时机，lint-staged 负责缩小范围，只装 husky 也能跑全仓 lint，只是慢。
- 面试官问 monorepo 里钩子装在哪一层。答：装在仓库根，`core.hooksPath` 是仓库级配置，子包目录里再装会互相覆盖。

**【追问】**
- `git commit --no-verify` 为什么能跳过。答：这个参数让 Git 直接不执行 `pre-commit` 与 `commit-msg`，是 Git 内建行为，husky 无法拦截。
- `HUSKY=0` 是做什么的。答：husky 提供的环境变量开关，设为 0 时钩子脚本直接退出零，常用于 CI 或脚本化提交。
- Docker 里 `prepare` 会不会失败。答：husky 9 下不会，镜像构建上下文即使排除了 `.git`，它也只打印 `.git can't be found` 后以零退出，安装照常完成；husky 8 的 `husky install` 才会非零退出，需要 `|| true`、`HUSKY=0` 或 `--ignore-scripts` 跳过。

**【易错】** 以为装了 husky 就全团队生效，实际上没跑 `install` 的人本地根本没有 `core.hooksPath` 这条配置。

### 题目2：lint-staged 为什么比直接跑 eslint 快，它怎么处理只提交了部分改动的情况？

**【标准答案】**
> 快是因为它只对暂存区文件执行，且省掉包管理器转发；处理部分暂存靠 stash 未提交改动，检查完再恢复。

① **范围压缩**：`eslint "src/**/*.ts"` 会扫全仓，文件数与耗时线性相关。lint-staged 从 `git diff --cached --name-only` 拿到的只是这次要提交的文件，通常十几个，检查耗时与仓库规模解耦。

② **进程开销**：配置里写 `eslint --fix` 而不是 `pnpm eslint --fix`，lint-staged 直接在 `node_modules/.bin` 里解析可执行文件，省掉一次包管理器启动。在 Node 生态里，启动开销经常大于检查本身。

③ **部分暂存的处理**：一个文件改了十行只暂存三行时，直接跑 `--fix` 会把未暂存的七行一起格式化并写回，导致不该提交的内容进入提交。lint-staged 会先 stash 未暂存改动，让工作区只剩暂存内容，跑完检查把修复结果写回暂存区，再恢复 stash。

④ **代价与边界**：stash 与恢复在多文件、大改动时有开销，极端情况下恢复冲突会留下 `.git/lint-staged_*` 备份。它也只覆盖扩展名匹配到的文件，二进制文件、生成产物需要显式排除，否则会在提交时报解析失败。

**【机制串联】**
读暂存区列表 → 按 glob 分组 → stash 未暂存改动 → 对每组串行执行命令并追加文件路径 → `--fix` 结果写回暂存区 → 恢复 stash → 退出码决定提交是否继续。

**【场景延伸】**
- 面试官问 `--fix` 改了文件但没重新 add 会怎样。答：lint-staged 会自己把修复结果写回暂存区，不需要手工再 `git add`，这是它与裸跑 eslint 的关键差异。
- 面试官问为什么每组是数组而不是字符串。答：数组表示串行执行多条命令，字符串只跑一条；ESLint 修语义、Prettier 修排版需要固定顺序，必须用数组。
- 面试官问大文件或二进制文件怎么排除。答：在 glob 里显式列出扩展名，不要用 `*` 通配，同时用 `--no-error-on-unmatched-pattern` 兜住空匹配。

**【追问】**
- 检查期间改了文件会怎样。答：lint-staged 会检测到工作区变化并警告，改动可能被 stash 覆盖，提交前应避免同时编辑。
- 能不能只跑检查不修复。答：能，把 `--fix` 去掉即可，但这样开发者要手工改，团队通常会失去耐心。
- 和 `pretty-quick` 有什么区别。答：后者只做格式化且已停止维护，lint-staged 支持任意命令组合并能回写暂存区。

**【易错】** 在 lint-staged 配置里写 `pnpm eslint --fix`，看着能跑，实际每次多一次进程启动，在大仓里累积成可感知的等待。

### 题目3：cspell 怎么做到只报真正需要报的错，配置里哪些字段在起作用？

**【标准答案】**
> 靠词典分层加路径排除：内置词典判对错，自定义词典收项目专有词，`ignorePaths` 与 `--gitignore` 把非人手写的文件挡在外面。

① **分词与判定**：cspell 把标识符按驼峰、下划线、连字符切开，逐词查词典。`useDisclosure` 切成 `use`、`Disclosure`，两个都在词典里就通过；`Buttom` 查不到就报错并给出 `Button` 作为建议。

② **自定义词典**：`dictionaryDefinitions` 声明一个名为 `custom-words` 的词典，`path` 指向 `./.cspell/custom-words.txt`，一行一个词。项目里的专有名词、内部缩写全放这里，避免把业务词汇误判成拼写错误。

③ **自动追加**：`addWords: true` 允许编辑器的快速修复直接往词典文件里写词。没有这个开关，开发者每次遇到误报都要手工编辑文件，用不了两周就会把整个检查关掉。

④ **排除策略**：`ignorePaths` 排除构建产物、生成文档、包名清单；命令行的 `--gitignore` 再按 `.gitignore` 排一遍；`--dot` 反向包含点文件。三者组合的取舍是「宁可漏检生成物，不可误报人手写的代码」，因为误报会直接摧毁团队对这项检查的信任。

**【机制串联】**
读 `cspell.json` → 加载内置与自定义词典 → 按 glob 与 `ignorePaths` 筛文件 → 逐文件切词查词典 → 未命中的词聚合成报告 → 非零退出阻断提交。

**【场景延伸】**
- 面试官问中文注释会不会被误报。答：不会，cspell 只校验拉丁字母词，中文直接跳过，混合写法里的拼音才会被报。
- 面试官问改了配置但报错没变。答：`--cache` 的缓存文件还在，删掉 `.cspellcache` 重跑，或者 CI 上关闭缓存。
- 面试官问词典文件要不要入库。答：要，`custom-words.txt` 是团队共识的一部分，入库后所有人共享同一份词表，这也是 `addWords` 有意义的前提。

**【追问】**
- 怎么只检查某几个目录。答：把 glob 收窄到目标目录，或用 `--file-list` 传入文件清单。
- 词典冲突怎么处理。答：在 `ignoreWords` 里显式忽略，或调整 `dictionaries` 的启用顺序，后者更少见。
- 报错里出现 node_modules 的词怎么办。答：说明 `ignorePaths` 或 `--gitignore` 没生效，检查路径写法是否与实际目录层级匹配。

**【易错】** 为了让提交通过，把报错的词一个个塞进 `ignoreWords`，几个月后这份清单变成了乱写的许可证，检查形同虚设。

## API 速览

| 名称 | 位置 | 作用 |
|---|---|---|
| `core.hooksPath` | `.git/config` | 指定 Git 去哪找钩子脚本 |
| `npx husky init` | 命令行 | 生成 `.husky/pre-commit` 并写入 `prepare` |
| `prepare` | `package.json` 脚本 | 安装完成后自动执行，负责配置钩子路径 |
| `.husky/pre-commit` | 仓库内 | 提交前执行的脚本，退出码非零则中止 |
| `.husky/commit-msg` | 仓库内 | 校验提交信息，参数为信息文件路径 |
| `lint-staged` | `package.json` 字段 | 按 glob 分组，对暂存文件执行命令 |
| `--fix` | ESLint 命令行 | 自动修复可修复的规则问题并回写文件 |
| `--cache` | Prettier、ESLint、cspell | 用内容哈希跳过未变化文件 |
| `commitlint --edit` | 命令行 | 读取提交信息文件并按规则校验 |
| `dictionaryDefinitions` | `cspell.json` | 声明自定义词典的名字与路径 |
| `addWords` | 词典定义内 | 允许编辑器把新词追加进词典文件 |
| `ignorePaths` | `cspell.json` | 排除不参与拼写检查的路径 |
| `--gitignore` | cspell 命令行 | 按 `.gitignore` 再排除一次 |

## Demo 简单示例

从零搭一条最小闸门，四步能跑通。

```bash
pnpm init
pnpm add -D husky lint-staged eslint prettier cspell @commitlint/cli @commitlint/config-conventional
npx husky init
```

`init` 之后 `.husky/pre-commit` 里默认是一行 `pnpm test`（内容取自 `npm_config_user_agent`，这里按 pnpm 环境），改成实际要跑的检查；再补一份 `.husky/commit-msg`：

```sh
# .husky/pre-commit
pnpm spellcheck && npx lint-staged
```

```sh
# .husky/commit-msg
npx commitlint --edit "${1}"
```

再补一份拼写配置与词典：

```json
{
  "version": "0.2",
  "language": "en",
  "caseSensitive": false,
  "dictionaries": ["custom-words"],
  "dictionaryDefinitions": [
    {
      "name": "custom-words",
      "path": "./.cspell/custom-words.txt",
      "addWords": true
    }
  ],
  "ignorePaths": ["**/node_modules/**", "**/dist/**", "**/coverage/**", "pnpm-lock.yaml"]
}
```

```text
# .cspell/custom-words.txt
ui-kit
dumi
tsup
unmount
```

钩子里的命令还要有对应的配置，否则第一次提交就会报 `Missing script: "spellcheck"`，`lint-staged` 也拿不到分组。把脚本与分组写进 `package.json`：

```json
{
  "scripts": {
    "prepare": "husky",
    "spellcheck": "cspell lint --dot --gitignore \"src/**/*.{ts,tsx}\""
  },
  "lint-staged": {
    "*.{ts,tsx}": ["eslint --fix", "prettier --write"]
  }
}
```

最小 ESLint flat config 与 commitlint 配置：

```js
// eslint.config.js
module.exports = [
  { ignores: ['dist/**', 'node_modules/**'] },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module' },
  },
];
```

```js
// commitlint.config.cjs
module.exports = { extends: ['@commitlint/config-conventional'] };
```

最后加一个故意写错的变量，验证闸门确实在拦：

```ts
// src/buttom.ts
export const Buttom = () => 'typo';
```

执行 `git add . && git commit -m "feat: add button"`，预期看到 cspell 报 `Buttom` 未知，提交被拒绝。把变量改成 `Button` 再提交，`pre-commit` 通过，接着 `commit-msg` 校验提交信息格式，全绿才算完成。

想验证 lint-staged 的增量效果，可以再加二十个文件然后只改一个，观察日志里只对改动的那个文件执行了 `eslint` 与 `prettier`。

## 参考文档

- [husky 官方文档](https://typicode.github.io/husky/)
- [lint-staged 官方仓库](https://github.com/lint-staged/lint-staged)
- [cspell 官方文档](https://cspell.org/docs/getting-started/)
- [commitlint 官方文档](https://commitlint.js.org/)
- [Git 官方文档：钩子](https://git-scm.com/book/zh/v2/%E8%87%AA%E5%AE%9A%E4%B9%89-Git-Git-%E9%92%A9%E5%AD%90)
- [ESLint 官方文档：命令行选项](https://eslint.org/docs/latest/use/command-line-interface)
- [Prettier 官方文档：CLI](https://prettier.io/docs/en/cli.html)

## 总结

husky 只做一件事：把 Git 的钩子目录从不可入库的 `.git/hooks` 换成可入库的 `.husky`，再用 `prepare` 让它在安装后自动生效。它不负责检查内容，只负责触发时机。

lint-staged 负责范围：从全仓压到暂存区，用 `--fix` 把修复结果写回暂存区，用 stash 保护未提交的改动不被误格式化。它的价值不在「检查得更严」，而在「检查得够快，快到没人想绕过」。

cspell 负责最后一块空白：拼写。它的成败全在配置的松紧度上，`ignorePaths` 排得太少会淹没在误报里，`ignoreWords` 塞得太多则形同虚设。合理的状态是自定义词典几十个词，误报每周个位数。

三层合起来的判据很简单：本地闸门要快到没人抱怨，服务端检查要严到无法绕过。顺序反了，要么没人用，要么天天有人加 `--no-verify`。
