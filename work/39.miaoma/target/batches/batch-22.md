# Batch 22 第一遍检查报告
> 审核范围：06-前端工程化，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-前端工程化-单包到多包的拆分与模板资产归属.md | 1 | 1 | 1 | 需修正 |
| 深入前端-前端工程化-双tsconfig拆分与turbo任务图.md | 2 | 0 | 3 | 需修正 |
| 深入前端-前端工程化-双包构建与声明跨包解析.md | 1 | 1 | 2 | 需修正 |
| 深入前端-前端工程化-双格式产物与声明文件生成.md | 1 | 1 | 2 | 需修正 |
| 深入前端-前端工程化-命令树的惰性装载与子命令注册顺序.md | 0 | 0 | 2 | 基本通过 |

## 逐篇明细

### 1. 深入前端-前端工程化-单包到多包的拆分与模板资产归属.md

#### [硬错] 同一节内模板文件数 7/4/5 三处互相矛盾
- 位置：L215、L223、L226、L247–L248
- 原文：
  > L215 `cli` 资产 | `templates` 7 个文件，`du` 口径 48 KB（实际内容字节约 300）
  > L223 created demo-a template=vue renamed=["demo-a/_gitignore","demo-a/index.html","demo-a/package.json","demo-a/src/main.js"]
  > L226 .  ..  _gitignore  index.html  package.json  src
  > L248 条目数 | 10 | 5
- 问题：第六节是"两包骨架"单模板（`-t vue`）实验。`renamed` 被 L241 明确解释为"复制出来的文件路径"（即全部复制文件），端到端只产出 4 个文件，故 template-vue 实为 4 个文件；但 L215 记 `templates` 7 个文件。若 7 是全部模板总数，则删模板后 tarball 条目应从 10 降到约 3（7 个文件被删），而 L248 只降到 5（差 5）。7、4、5 三个数字无法同时成立。
- 证据/复现：renamed 数组逐项计数=4；L226 `ls -a` 顶层亦为 4 文件 + 1 个 `src` 目录。条目差 10−5=5，既不等于 7 也不等于 4。
- 建议：统一为实际值（若单模板则改 L215 为"4 个文件"，并核对 L248 条目差应为 4；若确有多个模板，则需重算条目差并说明 create 只复制 vue 子集）。
- 等级：硬错

#### [存疑] 纲要"964 KB"与正文"989 921 字节"对不上
- 位置：L9 vs L22
- 原文：> L9 产出 964 KB 的产物和 74 个模板文件。 / > L22 `dist` | 单文件产物，minify 后 | 989 921
- 问题：989 921 字节 = 966.7 KiB，也等于 989.9 KB（按 1000）。两种口径都不等于 964 KB，差值约 2.7 KB。
- 证据/复现：`989921/1024=966.7`，`989921/1000=989.9`，均非 964。
- 建议：将 L9 改为 966 KB（或 990 KB 并标注口径），与 L22 对齐。
- 等级：存疑

#### [严谨性] 跨篇引用残留
- 位置：L7
- 原文：> 发布环节的 `files` 白名单、`__dirname` 在两种模块格式下的行为……本系列另一篇已经从发布链路的角度推演过，这里只引用它的结论当作约束，不再重复推导。
- 问题：出现"本系列另一篇"，属跨篇引用残留；发布后读者无法定位"另一篇"。
- 建议：改为自足的边界说明（如"这三项不在本文展开，结论按 `files` 白名单需显式列入资产处理"），删除"本系列/另一篇"。
- 等级：严谨性

### 2. 深入前端-前端工程化-双tsconfig拆分与turbo任务图.md

#### [硬错] Demo 的 lib tsconfig 继承 client 基座后无法构建（TS5096）
- 位置：L330–L337（Demo），根因在 L26–L39（client 基座含 `allowImportingTsExtensions: true`）
- 原文：
  > L33 `"allowImportingTsExtensions": true,`（client 基座）
  > L330 `"extends": "../../tsconfig.client.json",` … L333 `"noEmit": false,`
- 问题：`allowImportingTsExtensions` 仅允许在 `noEmit` 或 `emitDeclarationOnly` 为真时使用；Demo 的 lib 继承该基座却把 `noEmit` 改成 `false` 且只开 `declaration`（非 `emitDeclarationOnly`），直接报错，示例无法构建、跑不出文中"第二次 FULL TURBO"的对照。
- 证据/复现（tsc 5.4.5，/tmp）：
  ```
  error TS5096: Option 'allowImportingTsExtensions' can only be used when either 'noEmit' or 'emitDeclarationOnly' is set.
  lib exit=2
  ```
- 建议：Demo 的 lib 配置显式 `"allowImportingTsExtensions": false`，或改用 `"emitDeclarationOnly": true` + 单独产物，或在 client 基座去掉该选项。
- 等级：硬错

#### [硬错] 纲要"六项"与正文表格"六项"口径不一致（declaration vs lib）
- 位置：L8 vs L85–L92
- 原文：
  > L8 `module`、`target`、`moduleResolution`、`jsx`、`strictNullChecks`、`declaration` 六项决定了两边不能共用
  > L85–92 表格六行依次为：`module`、`target`、`moduleResolution`、`lib`、`jsx`、`strictNullChecks`
- 问题：纲要列的是 `declaration`，正文表格第六/第四项是 `lib`，缺 `declaration`、多 `lib`。同一文件对"六项"的清单自相矛盾。
- 证据/复现：逐行比对两份清单，交集 5 项，差异项 = 纲要{declaration} vs 正文{lib}。
- 建议：统一口径——若正文为准，纲要改为"…`lib`、`jsx`、`strictNullChecks` 六项"；若要保留 `declaration`，正文表格需增/改行并调整 L94"前四项/第五项/第六项"的指代。
- 等级：硬错

#### [严谨性] target ES2020→ES2021 的"影响"描述与事实不符
- 位置：L88
- 原文：> `target` | `ES2020` | `ES2021` | 语法降级程度，影响可选链与顶层 await
- 问题：可选链（`?.`）在 ES2020 已是标准，ES2020 与 ES2021 对可选链无降级差异；顶层 await 由 `module`（esnext/system）决定、需 target≥ES2017，与此二值之差无关。两者真实差异是 ES2021 新增的逻辑赋值运算符、数字分隔符、`String.replaceAll` 等。
- 证据/复现：tsc 5.4.5 下 `?.` 在 `--target ES2020` 与 `ES2021` 均编译通过；顶层 await 在 `--module ESNext --target ES2020` 亦通过（受 module 控制而非该 target 差）。
- 建议：改为"影响语法降级（ES2021 的逻辑赋值、数字分隔符、replaceAll 等）"，删去可选链与顶层 await。
- 等级：严谨性

#### [严谨性] 课堂/课程用语残留
- 位置：L79、L462
- 原文：> L79 这在课程仓库里可以接受，在生产仓库里应该修。 / > L462 这三处不影响学习，影响生产。
- 问题："课程仓库""影响学习"属课堂语境残留。
- 建议：L79 改为"在示例/练习仓库里可接受"；L462 改为"不影响正确性，影响生产"。
- 等级：严谨性

#### [严谨性] 若干细节口径不严
- 位置：L67、L90
- 原文：> L67 包自己的 `tsconfig.json` 只写三行（紧随其后的代码块为 4 行：`{`、`extends`、`include`、`}`） / > L90 `lib` | 含 `DOM` | 默认含 `DOM` | 是否认识 `document`、`window`
- 问题：L67 称"三行"实为四行；L90 的 `lib` 行两侧都含 DOM（默认 lib 随 target 含 DOM），本身不构成"差异"，却列在"六项关键差异"里，与标题"差异"矛盾。
- 建议：L67 改"四行"；L90 要么移出差异表，要么标注为"非差异项：server 误带 DOM 的隐患"。
- 等级：严谨性

### 3. 深入前端-前端工程化-双包构建与声明跨包解析.md

#### [硬错] Demo 验证命令缺少 `--module`，无法运行（TS5095）
- 位置：L395
- 原文：> npx tsc --noEmit --strict --moduleResolution bundler src/main.ts
- 问题：`--moduleResolution bundler` 要求 `module` 为 `preserve` 或 `es2015+`；未指定 `--module` 时默认 commonjs，命令直接报配置错误，根本走不到文中期望的 TS2307，示例不可直接运行。
- 证据/复现（tsc 5.4.5，/tmp）：
  ```
  error TS5095: Option 'bundler' can only be used when 'module' is set to 'preserve' or to 'es2015' or later.
  exit=2
  ```
- 建议：补 `--module esnext`（或 `preserve`），如 `npx tsc --noEmit --strict --module esnext --moduleResolution bundler src/main.ts`。
- 等级：硬错

#### [存疑] 对 dts 是否执行类型检查的表述前后张力
- 位置：L328 vs L348
- 原文：> L328 `dts` … 常见误用：以为它等于类型检查通过 / > L348 它生成声明，但生成过程本身要求类型能编译通过……最终整个构建失败
- 问题：L328 把"dts 等于类型检查通过"列为误用（暗示 dts 不做类型检查），L348 又说类型有错会在声明阶段失败、整个构建失败（暗示 dts 等价于拦截类型错误）。两处结论方向相反。tsup 不同版本/配置下 dts 通道对类型错误的拦截行为确有差异（rollup-plugin-dts 历史上不严格 fail）。
- 证据/复现：无法在本环境稳定复现 tsup 8 的 dts 行为；缺 tsup 版本与 `dts` 配置细节。
- 建议：明确 tsup 版本与 `dts` 配置，并统一表述（"dts 会触发一次声明编译，但对类型错误的拦截取决于版本，不能当作完整类型检查"）。
- 等级：存疑

#### [严谨性] "三个包"与"双包/两个包"表述矛盾
- 位置：L173（对照 L26、L235、L318）
- 原文：> L173 三个包都没有写 `types` 字段，这一点很关键。
- 问题：全文定位为"双包/两个包"（L26"两个包"、L235"仓库里两个包彼此独立"、L318"包只有两个"），此处"三个包"突兀，疑为旧稿残留。
- 建议：改为"两个包都没有写 `types` 字段"。
- 等级：严谨性

#### [严谨性] 跨篇引用密集
- 位置：L34、L74
- 原文：> L34 ……已经由本系列的产物篇讲过……由契约篇负责……由依赖约束篇覆盖。 / > L74 本系列的产品篇提过这个坑
- 问题：单段内多次出现"本系列/产物篇/契约篇/依赖约束篇/产品篇"，属跨篇引用残留，读者无法定位。
- 建议：改为自足描述（直接点明约束本身），删除"本系列/××篇"。
- 等级：严谨性

### 4. 深入前端-前端工程化-双格式产物与声明文件生成.md

#### [硬错] 合计体积与倍率自相矛盾（558/2885 与文件字节和不符；"接近翻倍"与"五倍左右"冲突）
- 位置：L115、L236（文件字节见 L52–L59、L94–L106）
- 原文：
  > L115 合计体积 | 约 558 B | 约 2885 B | 五倍左右
  > L236 容器里单格式 6 个文件约 558 字节，双格式 12 个文件约 2885 字节……（并称"接近翻倍"）
- 问题：按文中逐文件字节相加，单格式=678 B（226+120+99+120+113+0），双格式=3034 B，与 L115/L236 的 558/2885 均不符；且 L236 说"接近翻倍"（约 2×），而实际约 4.5×、L115 自己写"五倍左右"，同文件两处倍率口径矛盾。
- 证据/复现（node 求和）：
  ```
  single sum= 678  (article 558)
  dual sum= 3034  (article 2885)
  ratio actual= 4.47   ratio 2885/558= 5.17
  ```
- 建议：以逐文件字节重算合计（678/3034），并把 L236"接近翻倍"统一改为"约四到五倍"。
- 等级：硬错

#### [存疑] "hooks 包没有声明文件"与配置 `dts: true` 矛盾
- 位置：L266（对照 L17–L34）
- 原文：> L266 本仓库的 hooks 包没有声明文件，这个用例会报 TS7016
- 问题：L17"两个包的 tsup 配置几乎一样"、L24 `dts: true`、L34"hooks 包唯一的区别是 `entry: ['src/*']`"，按此 hooks 应产出声明；L266 却称其无声明文件。二者矛盾，需确认 hooks 是否另有构建配置或 dts 关闭。
- 证据/复现：无本地仓库，无法核实 hooks 实际产物；缺 hooks 的真实 tsup/package 配置。
- 建议：核实 hooks 配置；若确无声明，需在第一节说明 hooks 与 UI 包配置的真实差异（而非"唯一区别是 entry"）。
- 等级：存疑

#### [严谨性] 跨篇引用 + 内部工作路径残留
- 位置：L3、L146、L282、L7、L200
- 原文：> L3 入口字段与 exports 契约属于下一篇…… / > L146 `exports` 与 `types` 的完整契约下一篇再讲 / > L282 ……下一篇展开 / > L7 脚本与输出留在 `_deep/B4` / > L200 完整配置与源码在 `_deep/B4/u09.js`，产物数据在同目录的 `u09.json`
- 问题："下一篇"×3 属跨篇引用残留；`_deep/B4`、`u09.js`、`u09.json` 是内部工作目录/脚本路径，不应出现在成稿。
- 建议：删除"下一篇"表述，改为自足的边界说明；移除 `_deep/B4`、`u09.*` 等内部路径，或改为可公开的示例说明。
- 等级：严谨性

#### [严谨性] `.d.cts` 选择机制在 bundler 下的表述不准确
- 位置：L117
- 原文：> TypeScript 在 `moduleResolution: node16` 或 `bundler` 下会根据消费者使用的模块系统选择不同的声明文件：走 `require` 的消费者读 `.d.cts`，走 `import` 的消费者读 `.d.ts`。
- 问题：`.d.cts`/`.d.ts` 的选取本质是"解析到的运行文件扩展名"（`.cjs`→`.d.cts`、`.js`→`.d.ts`）；而 `require`/`import` 的区分与条件导出是 node16/nodenext 的能力，`bundler` 固定走 `import` 条件、并不按消费者 require/import 分派。把 bundler 说成"按模块系统选择"不准确。
- 建议：改为"node16/nodenext 下按解析到的 `.cjs`/`.js` 取 `.d.cts`/`.d.ts`；bundler 模式恒走 import 条件，只会命中 `.d.ts`"。
- 等级：严谨性

### 5. 深入前端-前端工程化-命令树的惰性装载与子命令注册顺序.md

（未发现硬错；以下为严谨性问题。）

#### [严谨性] "-v 前者是 version" 与本文 help 输出（`-V, --version`）矛盾
- 位置：L266（对照 L96）
- 原文：> L266 两条命令都注册了 `-v`，前者是 version，后者是 verbose。 / > L96 `-V, --version` output the version number
- 问题：commander 默认 version 选项是 `-V`（大写），本文 L96 的 help 也是 `-V`；L266 却写成 `-v` 是 version，自相矛盾。
- 证据/复现：`new Command().version("1.0.0").options` 的 flags 为 `-V, --version`（commander 12.1.0 实测）。
- 建议：改为"前者是 `-V`(version)，后者是 `-v`(verbose)"或说明为自定义版本旗标。
- 等级：严谨性

#### [严谨性] `defaultCommand`、`hideHelp` 并非 commander 12.1.0 的 API 名称
- 位置：L268、L455
- 原文：> L268 父命令设了 `defaultCommand`，同时又有同名子命令。 / > L455 commander 支持 `hideHelp`，隐藏的命令仍在 `commands` 数组里……
- 问题：commander 12.1.0 无 `Command.defaultCommand` 方法，默认子命令用 `addCommand(cmd, { isDefault: true })`；也无 `hideHelp` 方法，隐藏子命令用 `addCommand(cmd, { hidden: true })`（`hideHelp` 不存在，`helpOption` 才是隐藏帮助选项）。所述语义（隐藏命令仍在 `commands` 数组）本身成立，但 API 名称错误。
- 证据/复现（commander 12.1.0）：`typeof c.defaultCommand === "undefined"`、`typeof c.hideHelp === "undefined"`；`addCommand(new Command('secret'), { hidden: true })` 后 `commands=[ 'secret' ]` 且不出现在 help。
- 建议：L268 改为 `{ isDefault: true }`；L455 改为 `addCommand(cmd, { hidden: true })`。
- 等级：严谨性
