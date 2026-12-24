# Batch 19 第一遍检查报告
> 审核范围：06-前端工程化，5 篇
> 铁律：work/source/ 只读，未修改任何原文

复现环境：`/tmp/b19`（Node v22.23.4、npm 10.9.9、`commander@12.1.0`、`tapable@2.3.6`、`loader-runner`（webpack 5.113.0 依赖）、`webpack@5.113.0`、`rollup@4.20.0`、`esbuild`）。下文「证据」均为实跑输出；凡无法实跑的判断均标注。

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| CLI脚手架的命令注册与模板加载架构.md | 2 | 0 | 3 | 需修（Demo 直接抛错；`templates` 与 `templateChoices` 两种数据结构并存） |
| Loader链式调用与pitch阶段.md | 1 | 0 | 3 | 需修（callback 的 `meta` 去向说错，重复两次） |
| Node的ESM与CJS双载与require.resolve顺序.md | 1 | 0 | 5 | 需修（`require.resolve.paths` 示例只有 3 条，与「走到文件系统根」自相矛盾） |
| Plugin钩子体系与Tapable.md | 1 | 0 | 2 | 需修（`PROCESS_ASSETS_STAGE_ADDITIONS` 值错） |
| Rollup的treeshaking与副作用标注.md | 0 | 0 | 5 | 小修（「只在 ES 有效」「与源码原封不动」过度概括；`课时` 残留 15 处） |

共性：5 篇均只有 1 个 H1、无标题跳级，代码围栏数 24/32/40/24/16 全为偶数、全部闭合；`1048560` 类魔数 0 处；机构名（妙码/博学谷/黑马/尚硅谷）0 处。课堂用语残留：第 1 篇 `课时`×1、第 2 篇 `课上`×2、第 4 篇 `课上`×2、第 5 篇 `课时`×15（另有整段口播引语）；第 3 篇无课堂词但有 3 处跨篇引用。文末评分模板行仅第 1 篇 1 处。跨篇引用：第 3 篇「本系列另一篇」+「本系列的 CLI」，第 5 篇「另一篇」+「本章预构建一篇」。

已复核成立（不计问题）：esbuild 双格式实测 `1611 B / 487 B`（文中 1 605 / 487，差 6 B，esbuild 版本差异，三倍量级成立）；`order-kit` 条件顺序实验表（`cjs`/`undefined`、`cjs`/`esm`）与文中完全一致；`cjs-module-lexer` 对 `module.exports = { kind: 'cjs' }` 确实只识别出 `default`；Tapable 钩子确为 10 种；`PROCESS_ASSETS_STAGE_*` 其余 5 行值正确；pitch 短路（跳过剩余 pitch、不读文件、左侧 normal 倒序执行、本 loader normal 跳过）与 `this.data` 跨阶段传递实测成立；第 4 篇 Demo 输出与文中描述一致；`sideEffects: ["*.css"]` 在 webpack 下确实覆盖子目录（用 `["*.fx.js"]` 对照实测）。

## 逐篇明细

### 1. 深入前端-前端工程化-CLI脚手架的命令注册与模板加载架构.md

#### [硬错] Demo 的 `program.addCommand(createCommand(program))` 必然抛错，示例不可运行
- 位置：L293（配合 L269-291、L299）
- 原文：> `program.addCommand(createCommand(program))`
- 问题：Demo 里 `createCommand` 用的是 `p.command('create <project-name>')`，而 commander 的 `.command()` 会**立即**把子命令注册到父级 `program.commands`，再 `addCommand` 同名子命令就会被判重。源码片段（L124-126）用的是 `.createCommand('create')`（不自动注册），Demo 换成了 `.command()` 却保留了 `addCommand`，两者不能混用。L299 还专门解释「由 `program.addCommand` 注册」，等于把错误写法当成设计讲了一遍。
- 证据/复现：`/tmp/b19/cmdtest/cli.js` 原样照抄 L256-294，`node cli.js create my-app -f vue -t vue-ts` 输出：`Error: cannot add command 'create' as already have command 'create'`（`commander/lib/command.js:628`），`--help` 同样直接崩。另测 `program.createCommand('create')` 后 `program.commands` 为 `[]`，证明源码写法与 Demo 写法语义不同。
- 建议：Demo 改成 `createCommand(program)`（不接 `addCommand`），或把 `p.command(...)` 换成 `p.createCommand(...)` 再 `program.addCommand(...)`；同时把 L299 的说明与所选写法对齐。
- 等级：硬错

#### [硬错] `templates` 扁平数组与 `templateChoices[framework]` 分组索引两种口径互斥
- 位置：L199（对照 L301、L409、L415、L420、L438）
- 原文：> `export const templates = ['vue-ts', 'vue', 'react-ts', 'react', 'vanilla-ts', 'vanilla'] as const`（L199）／> 新增框架 `svelte` 时只需要在 `frameworks` 与 `templateChoices` 里各加一项（L420）／> 新增框架只改 `frameworks` 与 `templates` 两个数组（L438）
- 问题：类型推导节把模板常量定义成**扁平字面量元组**，扁平数组无法按框架取值；但正文（L301、L409、L415）与面试考点（L420）全部按 `templateChoices[framework]` 分组映射取值，而 `templateChoices` 全文从未定义。L420 说「改 `frameworks` 与 `templateChoices`」，L438 说「只改 `frameworks` 与 `templates` 两个数组」，同一扩展动作给出两套互斥的数据结构，读者无法判断源码里到底有几个常量。
- 证据/复现：文档自证——L199 的 `templates` 是 `readonly ['vue-ts','vue',…]`，`templateChoices[framework]` 在 TS 里对元组按字符串索引取不到分组子集；L464 的追问也建立在 `templateChoices[framework]` 上。若真实源码两者都有，则 L438 的「只改两个数组」为误述，需降级为严谨性。
- 建议：二选一并全篇统一。若源码是扁平 `templates`，把 L301/L409/L415/L420/L464 改为按 `templates.filter(t => t === framework || t.startsWith(framework + '-'))` 之类的分组推导，或直接给出 `templateChoices` 的真实常量定义替换 L199 的代码块；若源码确有 `templateChoices`，则 L199 补上该定义并把 L438 改为「改 `frameworks`、`templates`、`templateChoices` 三处」。
- 等级：硬错

#### [严谨性] 开头保留课堂来源表述「脚手架实战课时」
- 位置：L3
- 原文：> 基于脚手架实战课时与 `dev-cli` 项目真实源码…
- 问题：`课时` 是课程用语残留，正式文章不应暴露授课场景；同段「三要素齐全」也是模板腔。
- 证据/复现：全文 `课时` 命中 1 处（grep）。
- 建议：改为「基于一个真实脚手架项目 `dev-cli` 的源码」。
- 等级：严谨性

#### [严谨性] 「验证与边界」末尾挂着一条没有答案的孤立追问
- 位置：L464（位于 L458-463 的「验证与边界」小节内，L466 紧接「参考文档」）
- 原文：> 【追问】去掉 `as const` 之后，`templateChoices[framework]` 的类型会退化成什么，会丢哪一层校验
- 问题：该问句不属于本节主题（验证与边界讲的是源码出处与远程 URL），也没有任何答案，下一行直接进入「参考文档」，是明显的结构断口；且该问句依赖的 `templateChoices` 与 L199 的 `templates` 冲突（见上条）。
- 证据/复现：结构自证——L463 是最后一条边界说明，L466 是 `## 参考文档`，中间的追问既无小节标题也无答案。
- 建议：删除；若要保留这个考点，把它并入题目四的【追问】并补答案（`typeof templates[number]` 退化为 `string`，丢失「模板是否属于某框架」的组合校验能力）。
- 等级：严谨性

#### [严谨性] 文末残留评分模板行，且「代码是否可运行：是」与事实相反
- 位置：L482
- 原文：> 相关度：97%。是否需要继续：否。代码是否可运行：是。
- 问题：机器评分行不应出现在正文；且本文 Demo 实测直接抛 `cannot add command 'create'`（见第 1 条硬错），「可运行：是」是错误结论。
- 证据/复现：`/tmp/b19/cmdtest` 实跑抛错；同批其余 4 篇均无此评分行（grep 0 处）。
- 建议：整行删除。
- 等级：严谨性

### 2. 深入前端-前端工程化-Loader链式调用与pitch阶段.md

#### [硬错] callback 的第 4 个参数 `meta` 不会进下一个 loader 的 `this.data`，而是作为 normal 的第 3 个入参
- 位置：L231（同一错误在 L508 复述）
- 原文：> 第三，第四个参数 `meta` 会传给下一个 loader 的 `this.data`，可以用来传递 AST 之类的结构化信息，比序列化进字符串高效。／> 通过 callback 的 `meta` 参数传，下一个 loader 从 `this.data` 里取，避免序列化开销。
- 问题：`loader-runner` 里 callback 的参数被原样作为**参数数组**传给左侧 loader 的 normal 函数（`iterateNormalLoaders` 的 `nextArgs`），即下一个 loader 收到 `(source, map, meta)`；`this.data` 是 LoaderRunner 第 512 行 `this.data` getter 返回的 `loaders[loaderIndex].data`，只由 **pitch 阶段为同一个 loader 创建的 `{}`** 填充，与上游 callback 的 meta 无关。按本文写法去找 `this.data.ast` 会拿到 `undefined`。此外 L205 说「只有 `data` 是按 loader 隔离的」是对的，但据此推出「meta 进 `this.data`」恰好违背了隔离语义。
- 证据/复现：`/tmp/b19/lr/lr-test.js`（两个 loader，右侧 `cb(null, src, null, { ast:'TOKEN' })`）输出：`[left normal] args: { source: 'const a = 1/*right*/', typeofMap: 'object', meta: { ast: 'TOKEN' } }`、`[left normal] this.data = null`。另测同 loader pitch 写 `data.startedAt`、normal 读到 `{"startedAt":123}`，证明 `data` 只在本 loader 的 pitch↔normal 之间共享。
- 建议：改为「callback 的第 4 个参数 `meta` 会作为下一个（左侧）loader normal 函数的第三个入参传下去，签名是 `(source, map, meta)`；`this.data` 只承载**同一个 loader** 的 pitch 与 normal 之间的共享对象，两者不要混」；L508 同步改。
- 等级：硬错

#### [严谨性] 「课上」场景残留两处
- 位置：L56、L207
- 原文：> 课上现场踩过这个坑：loader 里打印了 `source`…／> 课上有个实践细节：在 pitch 里读配置用 `this.getOptions()`…
- 问题：授课场景用语，正式文章应改为普适表述。
- 证据/复现：全文 `课上` 命中 2 处（grep）。
- 建议：L56 改「实际项目里常见的情形是…」，L207 改「一个容易踩的细节是…」。
- 等级：严谨性

#### [严谨性] 第 4 点「为什么不设计成从左到右」自相矛盾，且与 L108/L531 的口径相反
- 位置：L449（对照 L108、L531）
- 原文：> 而现在的方式，数组顺序与「从原始到产物」的加工层次一致，越靠左越接近产物，反而更符合直觉。
- 问题：前半句说数组顺序对应「原始→产物」，后半句又说「越靠左越接近产物」，两句互斥；而 L108「越靠左的 loader，处理的东西越接近最终产物」与 L531「越靠右越贴近原始文件」确立的口径是「数组左端＝产物端」。同一段内先给错方向再给对方向，读者只会更糊涂。
- 证据/复现：文档自证——L108、L531 与 L449 前半句冲突；执行顺序实测（pitch：数组左→右，normal：右→左）也支持「左端接近产物」。
- 建议：删掉「数组顺序与『从原始到产物』的加工层次一致」，改为「数组顺序与『产物→原始』的加工层次一致：越靠左越接近产物，写配置时相当于在倒着写数据流，这正是顺序容易配错的原因」。
- 等级：严谨性

#### [严谨性] 「行内 loader 优先」只对 pitch 成立，与「配置被拼在行内之后」并列易误读
- 位置：L460
- 原文：> 行内请求优先，配置里的 loader 会被拼在行内之后，用 `!!` 可以完全禁用配置 loader。
- 问题：实测 pitch 顺序是「行内 → 配置」，但 normal 顺序恰好相反（配置 normal 先跑、行内 normal 最后跑），所以「行内优先」只在 pitch 阶段成立；把它和「配置拼在行内之后」并成一句，会被读成「行内先执行完再交给配置」，与实际 normal 链方向相反。
- 证据/复现：`/tmp/b19/wptest`（配置 `cfg-loader` + 行内 `inl-loader!./a.txt`）输出：`[pitch] inline`、`[pitch] cfg`、`[normal] cfg`、`[normal] inline`。
- 建议：改为「pitch 阶段行内 loader 先跑，normal 阶段反过来由配置 loader 先跑、行内 loader 最后跑；`!!` 只禁用配置 loader」。
- 等级：严谨性

### 3. 深入前端-前端工程化-Node的ESM与CJS双载与require.resolve顺序.md

#### [硬错] `require.resolve.paths` 示例只列 3 条，与本节「只往上走到文件系统根」的算法描述矛盾
- 位置：L301-305（对照 L307；同一截断出现在 L123）
- 原文：> `[ '/tmp/app/consume/cjs/node_modules', '/tmp/app/consume/node_modules', '/tmp/app/node_modules' ]`（L302-304）／> 它只往上走到文件系统根，不往下走。（L307）
- 问题：`require.resolve.paths` 会把当前目录的**每一级祖先**都列出来直到根，并从 `/tmp/app/node_modules` 继续上溯 `/tmp/node_modules`、`/node_modules`（还会追加 `$HOME/.node_modules`、`$HOME/.node_libraries` 与 Node 自带 lib 目录）。示例数组在第 3 条就以 `]` 收尾，把「到根」写成了「到 `/tmp/app`」，读者按示例核对会以为只剩 3 条，与紧接一句的算法描述直接冲突。
- 证据/复现：在 `/tmp/b19/app/consume/cjs` 下执行 `node -e "console.log(require.resolve.paths('dual-kit'))"`，输出 10 条：`["…/app/consume/cjs/node_modules","…/app/consume/node_modules","…/app/node_modules","/tmp/b19/node_modules","/tmp/node_modules","/node_modules","/Users/Wang/.node_modules","/Users/Wang/.node_libraries","…/lib/node"]`。
- 建议：示例写成「前三条 + `…` 直到 `/node_modules`」并明确省略了几条；或改为「数组只包含向上查找的目录链（到根为止，另加 `$HOME/.node_modules`、`$HOME/.node_libraries` 与 Node 自带 lib）」，同时修正 L123 的同一处截断。
- 等级：硬错

#### [严谨性] 跨篇引用「本系列另一篇」「本系列的 CLI」
- 位置：L17、L282
- 原文：> 发布链路里 `files` 白名单、`bin` 脚本的写法、依赖分组的取舍，本系列另一篇已经讲过…／> 对本系列的 CLI 来说，这个问题不存在…
- 问题：系列内互指，单篇成文后读者无处跳转。
- 证据/复现：全文 `另一篇`×1、`本系列`×2（grep）。
- 建议：改为自足表述（「`files`、`bin` 相关细节不在本文范围」），把具体结论就地补一句。
- 等级：严谨性

#### [严谨性] 「装了 zsh 的开发者看到这里会以为…」语义不成立
- 位置：L42
- 原文：> 装了 zsh 的开发者看到这里会以为「两个格式各一份，谁用什么就拿什么」，圆满。
- 问题：shell 与「双格式包怎么解析」毫无关系，疑为串稿/误替换；「圆满」也是口播残留。这句会让读者卡住。
- 证据/复现：上下文（L40-42）讲的是 `main`/`module`/`exports` 三个字段，与前一句无任何 shell 相关话题。
- 建议：删掉「装了 zsh 的开发者」，改为「看到这里容易以为『两个格式各一份，谁用什么就拿什么』」。
- 等级：严谨性

#### [严谨性] 「`bin` 脚本在 Node 里永远是 CJS 上下文」过度绝对
- 位置：L553（另见 L326 的同类前提）
- 原文：> `bin` 脚本在 Node 里永远是 CJS 上下文（没有 `.mjs` 后缀、没有 `type: module` 祖先），用它 require 最自然
- 问题：`.js` 后缀的 bin 脚本按最近 `package.json` 的 `type` 字段判定模块类型，本项目恰好没写 `type: module` 才成立；发布成 ESM 包（`"type": "module"`）的 CLI 的 bin 脚本里 `require` 会直接报错。把项目特定条件写成「永远」，后续迁 ESM 的读者会踩坑。
- 证据/复现：`/tmp/b19/bintest`：包内 `"type":"module"` + `bin/cli.js` 用 `require`，`node bin/cli.js` 报 `ReferenceError: require is not defined in ES module scope…`；去掉 `type` 字段后同一脚本正常输出 `ran as CJS`；无后缀的 bin 文件测试为 CJS（`typeof require = function`）。
- 建议：改为「本项目 `package.json` 没有 `type: module`，所以 `.js` 的 bin 脚本按 CJS 解析；一旦包声明 `type: module`，bin 里的 `require` 会立刻失效，这也是迁 ESM 要一起改 bin 的原因」。
- 等级：严谨性

#### [严谨性] 「Node 22 起支持 require ESM」不准确
- 位置：L326
- 原文：> `require` 一个 ESM 文件会抛 `ERR_REQUIRE_ESM`（Node 22 起支持 require ESM，但有条件限制：不能有顶层 await）。
- 问题：`require(esm)` 于 v22.0.0/v20.17.0 引入但**需 `--experimental-require-module`**，默认开启是 v23.0.0/v22.12.0/v20.19.0，到 v25.4.0 才转正。写成「Node 22 起支持」会让 22.0–22.11 上的读者以为可以直接 require。
- 证据/复现：Node 官方 `modules.html` 版本历史：「Added in: v22.0.0, v20.17.0」→「v23.0.0, v22.12.0, v20.19.0 — This feature is no longer behind the `--experimental-require-module` CLI flag」→「v25.4.0 — This feature is no longer experimental」。
- 建议：改为「从 Node 22.12 / 20.19 起 `require(esm)` 默认可用（22.0–22.11 需 `--experimental-require-module`），限制是不能有顶层 await」。
- 等级：严谨性

#### [严谨性] 双份实例的输出块里多出一行没有对应代码
- 位置：L263-268（代码见 L243-259）
- 原文：> 两个文件 = .../dist/index.cjs | file:///.../dist/index.js
- 问题：`hazard.mjs` 只打印三行（两个 `current()` 与 `cjs === esm`），输出块却有第四行「两个文件 = …」，读者会以为漏了代码；且该行用 `|` 连接两条路径，与 L309 强调的「路径与 URL 不能直接比较字符串」形成噪音。
- 证据/复现：按 L243-259 原样执行只产生 3 行（见本轮 `order-kit`/双份实例测试）。
- 建议：把第四行移入正文注解（「若同时打印 `require.resolve` 与 `import.meta.resolve`，会看到两个不同的目标」），或补上对应的两行打印代码。
- 等级：严谨性

### 4. 深入前端-前端工程化-Plugin钩子体系与Tapable.md

#### [硬错] `PROCESS_ASSETS_STAGE_ADDITIONS` 的值写成 -500，实际是 -100
- 位置：L167
- 原文：> | `PROCESS_ASSETS_STAGE_ADDITIONS` | -500 | 加 banner、加版权 |
- 问题：webpack 5 该常量为 **-100**；-200 属于 `PROCESS_ASSETS_STAGE_DERIVED`，-500 没有任何对应常量。表格按 -2000/-1000/-500/100/400/5000 排列，等于把 -500 塞进单调序列，读者据此写 `stage: -500` 会落到 PRE_PROCESS(-1000) 与 OPTIMIZE(100) 之间但语义错位（banner 类插件本该在 -100 附近）。同表其余 5 行值均正确，只有这一行错。
- 证据/复现：`node -e "const C=require('webpack').Compilation;…"`（webpack 5.113.0）输出：`PROCESS_ASSETS_STAGE_ADDITIONAL -2000`、`PRE_PROCESS -1000`、`DERIVED -200`、`ADDITIONS -100`、`OPTIMIZE 100`、`OPTIMIZE_SIZE 400`、`REPORT 5000`。
- 建议：改 -500 → -100；并可补一行 `PROCESS_ASSETS_STAGE_DERIVED | -200`，让序列自洽。（顺带：L172「这些值跨版本有调整」的说法没有依据，webpack 5 以来这组常量未变，建议改为「用常量是为了语义化，不必记住数值」。）
- 等级：硬错

#### [严谨性] 「课上」场景残留两处
- 位置：L50、L194
- 原文：> 课上让学员判断 loader 和 plugin 的本质…／> 课上那句「不要占着茅坑」，说的就是 `AsyncSeriesHook` 的语义…
- 问题：授课场景 + 口播原话，正式文章应改为技术表述；「不要占着茅坑」这个比喻脱离课堂语境后无法自解释。
- 证据/复现：全文 `课上` 命中 2 处（grep）。
- 建议：L50 改「loader 与 plugin 的本质区别在于：loader 是函数、plugin 是类」；L194 改为「串行钩子最怕的就是『占着位置不释放』：前一个 tap 不调 callback，后面所有 tap 永远等」。
- 等级：严谨性

#### [严谨性] 「不会报『方法不存在』那种明显错误，只会得到 `undefined is not a function`」自相矛盾
- 位置：L304
- 原文：> 写成 `promiseAsync` 不会报「方法不存在」那种明显错误，只会得到 `undefined is not a function`，排查时容易怀疑到别处。
- 问题：`undefined is not a function` 就是「方法不存在」的报错形态，前后半句互相抵消；真正想说的是「报错点在调用处而不在注册处、错误信息不提 hook 名，所以难定位」。
- 证据/复现：`node -e "const {AsyncSeriesHook}=require('tapable'); new AsyncSeriesHook(['f']).promiseAsync('x')"` → `TypeError: …promiseAsync is not a function`。
- 建议：改为「写成 `promiseAsync` 会得到 `TypeError: this.hooks.beforeUpload.promiseAsync is not a function`——报错点落在调用行、错误信息里没有 hook 名，所以容易怀疑到别处」。
- 等级：严谨性

### 5. 深入前端-前端工程化-Rollup的treeshaking与副作用标注.md

#### [严谨性] 全篇贯穿课堂来源（`课时` 15 处 + 整段口播引语）
- 位置：L3、L16、L20、L26、L28、L43、L110、L117、L121、L125、L206、L250 等（`课时` 共 15 处）
- 原文：> 选型课时在模块化规范的收尾处专门补了一段摇树的判定基础：Tree Shaking 有一个前提条件，就是 ESM，一定要是 ESM 的模块化规范才满足摇树优化，否则不行。（L16）／> 课时的原话讲得很直白：引入一个 CommonJS 规范的库到前端是毁灭性的…（L20）
- 问题：本篇是 5 篇中课堂痕迹最重的一篇：既有「课时」标签，也有照录口播的原话（「否则不行」「是毁灭性的」），还有「课时安装了一个主流组件库（antd 5.x）」「课时现场把 output 配置写成数组」这类叙述。作为独立文章应改为技术陈述，并把引语改写成论据。
- 证据/复现：grep 统计 `课时`×15、`课上/课堂`×0；同批其他 4 篇合计 `课时`×1。
- 建议：全部改为「实践中」「按官方定义」等；L16 改为「摇树的前提是 ESM：只有 ESM 的静态导入导出结构才能在打包期推导出完整依赖图」；L20 改成数据/机制陈述而非引语。
- 等级：严谨性

#### [严谨性] 跨篇引用「另一篇」「本章预构建一篇」
- 位置：L3、L22
- 原文：> 构建工具的整体选型是另一篇的主题，本篇只拆摇树这一条线。／> 这条链路在本章预构建一篇里已有展开。
- 问题：依赖系列内其它篇目，单篇成文后无法跳转；且「本章」暴露了编排结构。
- 证据/复现：全文 `另一篇`×1、`本章`×1（grep）。
- 建议：删掉两句指路，必要时用一句自足表述带过（「Vite 预构建把 CJS 依赖转 ESM，正是为了让下游可摇」）。
- 等级：严谨性

#### [严谨性] 「摇树只在 `es` 格式的产物上有效」把两件事混成一件
- 位置：L41
- 原文：> **摇树只在 `es` 格式的产物上有效，其他格式产出的代码会被包一层模块包装，静态结构被破坏或语义被改变**
- 问题：摇树发生在**产物格式包装之前**，与 format 无关；format 只决定「产物出去以后下游还能不能继续摇」。实测同一份源码输出 es/cjs/system/umd 四种格式，内部未被引用的函数在所有格式里都被删掉了——按文中说法这不可能发生。这句还会让读者误判「库自身构建时切了 cjs 就没做摇树」。
- 证据/复现：`/tmp/b19/uilib`（rollup 4.20.0，`input: src/entry.js` 只引用 `sum`，`main.js` 另导出 `unusedCalc`、`CONSTANT`）输出 `lib/entry.js`（cjs）内容为：`'use strict';` + `function sum(a, b) { return a + b }` + `var entry = sum(1, 2);` + `module.exports = entry;`——`unusedCalc` 已被删除；`es`、`system`、`umd` 同样不含它。
- 建议：改为「摇树本身与 format 无关；但**下游能否继续摇**只取决于产物是否保留 ESM 静态结构——`cjs`/`umd`/`iife` 会把导出改成运行时对象操作，下游失去可分析的导入导出」。
- 等级：严谨性

#### [严谨性] 「`format: 'es'` 产物与源码原封不动」不成立（两处）
- 位置：L114、L250
- 原文：> `format: 'es'` 产物与源码原封不动，基于 `export` 保留静态结构，下游应用打包时可以继续摇树。
- 问题：ES 产物是「打包 + 摇树 + 重命名」之后的合并结果，不是源码副本。实测单模块入口也会被改写成 `var entry = sum(1, 2); export { entry as default };`（新增内部变量、合并模块、重写导出）。「原封不动」这种绝对化描述会被读者拿去验证并立刻反证。
- 证据/复现：同上 `/tmp/b19/uilib`，`cat es/entry.js` → `function sum(a, b) { return a + b }` / `var entry = sum(1, 2);` / `export { entry as default };`。
- 建议：两处都改为「ES 产物把多个模块合并成一份，但保留 `export` 静态结构，因此下游仍可继续摇树」。
- 等级：严谨性

#### [严谨性] `/*@__PURE__*/` 的语义描述成「返回值无副作用」
- 位置：L102
- 原文：> `/*@__PURE__*/` 注释写在函数调用前面，声明这次调用的返回值无副作用、可以随未引用一起删除。
- 问题：PURE 标注的是**这次调用本身没有副作用**（因此调用结果未被使用时整句可删），不是「返回值无副作用」——值本身谈不上副作用。语义错位会导致读者在「有副作用但返回值被使用」的场景里误标。
- 证据/复现：Rollup/webpack/esbuild 文档对 `#__PURE__` 的一致表述是「the call can be dropped if its return value is unused」；本文 L231「标注某个具体调用无副作用可删」的表述反而是对的，两处口径不一致。
- 建议：改为「声明这次**调用**没有副作用：当它的返回值未被使用时，整个调用连同其参数表达式都可以删除」。
- 等级：严谨性
