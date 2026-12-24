# Batch 04 第一遍检查报告
> 审核范围：02-前端原理 / 03-编译与JS超集，5 篇
> 铁律：work/source/ 只读，未修改任何原文
> 复现环境：Node v22.23.4（原文口径 Node v20.20.2）；工具链按原文版本实装到 `/tmp/batch04-check`：typescript 5.6.3、@babel/core 7.29.17、@babel/preset-env 7.29.17、@babel/traverse 7.29.17、core-js 3.51.0

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 1. 深入前端-前端原理-闭包与内存的断开时机.md | 2 | 1 | 2 | 需修订（换算魔数、Demo 不可运行） |
| 2. 深入前端-编译与JS超集-Babel的AST与遍历.md | 3 | 0 | 2 | 需修订（rename、重复插件、Demo `t` 未定义） |
| 3. 深入前端-编译与JS超集-Babel的预设与polyfill.md | 1 | 2 | 1 | 需修订（BigInt 识别错误） |
| 4. 深入前端-编译与JS超集-ECMAScript特性的演进与成本.md | 1 | 1 | 5 | 需修订（对象求值顺序概念错误） |
| 5. 深入前端-编译与JS超集-TypeScript的工程化落地.md | 4 | 1 | 1 | 需修订（多处数字自相矛盾） |
| **合计** | **11** | **5** | **11** | 5 篇均需修订 |

结构项空状态如实记录：5 篇均 **1 个 H1、无标题跳级、无追问无答案、围栏均闭合且开启行均有语言标注、未发现机构/课堂用语残留（妙码/博学谷/黑马/尚硅谷/讲师/同学们/本课程/本节课程）**。

## 逐篇明细

### 1. 深入前端-前端原理-闭包与内存的断开时机.md

#### [硬错] `residual()` 用 1048560 作 MB 除数，不是任何标准换算
- 位置：L335（口径见 L335-339、L342）
- 原文：> `return (process.memoryUsage().heapUsed - before) / 1048560;`
- 问题：输出单位是 `MB`，但 1 MiB = 1048576 字节、1 MB(十进制) = 1000000 字节。1048560 既不是前者也不是后者，是无出处的魔数，正是此前批次出现过的同类问题。
- 证据/复现：`node -e "console.log(1048576, 1048560, 1048576-1048560, 1048576/1048560)"` → `1048576 1048560 16 1.0000152590218967`。实测 `new Array(1<<17).fill(1.5)` 的元素存储是 `(1<<17)*8 = 1048576` 字节。影响幅度小（1.01 MB 只差约 0.000015），但常数口径明确错误。
- 建议：按口径二选一，改用 `1048576`（MiB）或 `1_000_000`（MB），并在文中写明采用哪种；不要保留魔数。

#### [硬错] `verify.js` 未引入 `navigate`，示例直接运行必失败
- 位置：L328-340（配套 `router.js` 在 L297-326）
- 原文：> `// verify.js：验证断干净了，运行时加 --expose-gc` … `console.log('50 navigations keep', residual(() => { for (let i = 0; i < 50; i++) navigate('/page-' + (i % 3)); }).toFixed(2), 'MB');`
- 问题：两段代码分别标为 `router.js` 与 `verify.js`，后者调用 `navigate` 却没有 `require`，前者也没有 `module.exports`。按 `node --expose-gc verify.js` 运行会抛 `ReferenceError: navigate is not defined`。
- 证据/复现：静态核对两个代码围栏：`router.js` 内无 `exports`/`module.exports`，`verify.js` 内无 `require`/`import`。
- 建议：在 `router.js` 末尾导出 `navigate`，在 `verify.js` 顶部 `const { navigate } = require('./router');`，或合并为单文件后删除文件注释。

#### [存疑] FinalizationRegistry 回调「再过一个宏任务」必然收到参数
- 位置：L198
- 原文：> `| 再过一个宏任务 | 回调收到登记的参数 | 回收回调是异步执行的 |`
- 问题：规范只保证清理回调在某个未来时点以 job 形式异步执行，不保证「恰好再过一个宏任务」就必然触发；表 L196-198 与 L200 把时序写死了。原文未给触发条件或轮询方式，无法确认容器实测是否依赖额外等待。
- 证据/复现：容器内未复现该精确时序（Node 小堆下 GC 时机不可控）；文中也未附实验脚本。
- 建议：改成「后续某次任务中（不保证具体时点）收到登记参数」，并补一句「不要以宏任务计数判断回调是否到达」。

#### [严谨性] 「每次切换正好涨 1.00 MB」与自身表格不符
- 位置：L75（表 L66-73）
- 原文：> `不解绑的那一组每次切换正好涨 1.00 MB，就是视图里那个数组的大小。`
- 问题：同表 20/40/60/80/100 次分别为 20.01 / 40.02 / 60.08 / 80.03 / 100.03 MB；40→60 的实际增量是 20.06 MB，不是 20.00 MB。「正好」属绝对化表述，与表中 60.08 的离群值冲突。
- 证据/复现：`(60.08-40.02)/20 = 1.003 MB/次`，与「正好 1.00」不一致。
- 建议：改为「每次约涨 1.00 MB，20 次采样点有小幅波动（60 次点为 60.08 MB）」。

#### [严谨性] 「断在环境记录上」易被误读为运行时可操作
- 位置：L47（图 L42-44、L156）
- 原文：> `断在环境记录上，回调还在，但它不再保住视图。`
- 问题：环境记录由编译期捕获关系决定，运行时没有公开的「断开环境记录」操作。正文 L133-148 给出的正确做法其实是重构（把注册拆到独立函数），不是运行时切断。与标题「断在哪」的 runtime 语气冲突。
- 建议：改为「让回调不再捕获视图（需通过拆分函数改写代码，而非运行时断开）」。

---

### 2. 深入前端-编译与JS超集-Babel的AST与遍历.md

#### [硬错] Demo 插件中 `t` 未定义，代码不能运行
- 位置：L168-186（关键行 L177、L181）
- 原文：> `function stripConsole(api, opts) { api.assertVersion(7); const keep = new Set(opts.keep || []); ... if (!t.isMemberExpression(c) || !t.isIdentifier(c.object, { name: 'console' })) return; ... else p.replaceWith(t.identifier('undefined')); }`
- 问题：全文未定义或导入 `t`；Babel 插件需 `const { types: t } = api` 或 `require('@babel/types')`。另外 `opts` 无默认值，调用时若未传第二参数会在 `opts.keep` 抛错。
- 证据/复现：在 `/tmp/batch04-check` 用 @babel/core 7.29.17 原样注册该插件 → `ERROR: ReferenceError: unknown file: t is not defined`。
- 建议：函数首行加 `const { types: t } = api;`，并把签名改为 `function stripConsole(api, opts = {})`。

#### [硬错] `scope.rename` 结论错误：不会改子作用域里同名的独立绑定
- 位置：L96、L319、L331（纲要 L8、总结 L353 同口径）
- 原文：> `容器里改完之后，内外两个声明与各自引用一共 4 处都叫 renamed，旧名字 label 在输出里一处不剩。` / `答：会按绑定区分…容器里内层函数自己声明的同名变量最后也成了新名字，输出里旧名字一处不剩。`
- 问题：L331 自相矛盾：前半句说「按绑定区分，只改当前作用域那个绑定」，后半句却说内层独立同名声明也被改。`rename` 只改目标绑定的声明与指向它的引用，内层遮蔽的同名声明属于另一个绑定，不会被改，旧名字必然仍存在。
- 证据/复现：用 @babel/parser + @babel/traverse 7.29.17 构造外层 `const label`/内层 `const label`，在外层 `FunctionDeclaration` 上调 `p.scope.rename('label','renamed')`，输出：
  `function run(items) { const renamed = 'outer'; const a = () => renamed; function inner() { const label = 'inner'; return label; } ... }`，`label remains? true`。
- 建议：改为「外层绑定及其引用（2 处）改名；内层自己的同名绑定保留，输出中旧名仍在，但因作用域遮蔽语义不变」，并同步修正纲要、总结与题目 3 的「4 处全改、旧名归零」。

#### [硬错] 「同一插件列两次会去重」事实相反：直接报错
- 位置：L131
- 原文：> `同一个插件在数组里列两次不会访问两遍，Babel 会去重。但同一个插件带不同选项列两次会直接报错，提示「检测到重复的插件或预设」…`
- 问题：Babel 对同一个插件函数（即使选项完全相同）列两次就抛 `Duplicate plugin/preset detected`，不是静默去重。后半句「带不同选项才报错」的条件写错。
- 证据/复现：`babel.transformSync('const a=1;',{configFile:false,babelrc:false,plugins:[p1,p1]})` → `ERROR: Duplicate plugin/preset detected.`（@babel/core 7.29.17）。
- 建议：改为「同一插件在数组里列两次（无论选项是否相同）都会报 `Duplicate plugin/preset detected`；需要两个实例时用元组第三项给各自唯一名字」。

#### [严谨性] L303 的推论与 L293 的重访结论互相打架
- 位置：L293、L303
- 原文：> L293 `改写节点之后遍历器会重新访问替换出来的节点…可能无限循环`；L303 `答：会，替换出来的新节点会被重新访问。实验里的插件顺序测试中，两个插件各自访问了每个函数声明一次，说明正常的替换不会让同一个插件重复访问。`
- 问题：L293 说替换会重访，L303 末尾又说「正常的替换不会让同一个插件重复访问」。实测两个插件各自访问一次是因为它们**原地改 `node.id.name`**，并未调用 `replaceWith`，不能推出「替换不重访」。
- 证据/复现：对 `foo()` 的 `Identifier` 调 `p.replaceWith(t.identifier('foo'))`，同一 visitor 命中 4 次（脚本上限设为 4），证明替换会立即重访。
- 建议：把 L303 末句改为「顺序测试里的插件是原地改字段，没有替换节点，因此各访问一次；一旦调用 `replaceWith` 就会重访」。

#### [严谨性] 访问者未处理计算成员访问
- 位置：L177-178
- 原文：> `if (keep.has(c.property.name)) return;`
- 问题：`console['log']` 的 `c.property` 是 `StringLiteral`，只有 `.value` 没有 `.name`，`keep.has(undefined)` 为 false，会把应保留的方法误删。文中定位是「最小可用插件」，但未提该边界。
- 建议：补 `const key = c.computed ? c.property.value : c.property.name;`，或注明仅覆盖点号写法。

---

### 3. 深入前端-编译与JS超集-Babel的预设与polyfill.md

#### [硬错] 「`BigInt` 能被 usage 识别并补全局」事实错误
- 位置：L91（场景延伸 L294 同口径）
- 原文：> `新增的全局对象，比如 BigInt、globalThis。它们不是某个实例上的方法，core-js 的做法是在模块里定义全局变量，usage 模式对它们也能识别，但前提是源码里是直接引用这个名字。`
- 问题：`globalThis` 确实会注入 `esnext.global-this.js`；`BigInt` 构造函数 core-js 3 根本不提供 polyfill（无法完整模拟），core-js 3.51.0 只有 `esnext.bigint.range.js`（BigInt.prototype 方法）。把两者并列称「usage 都能识别」是技术错误。
- 证据/复现：`targets:{ie:'11'}, useBuiltIns:'usage', corejs:3` 实测：
  - `const g = globalThis;` → `import "core-js/modules/esnext.global-this.js"; var g = globalThis;`
  - `const b = BigInt(1);` → `var b = BigInt(1);`（0 个注入）
  - `ls node_modules/core-js/modules | grep bigint` → 仅 `esnext.bigint.range.js`。
- 建议：把 `BigInt` 换成能正确注入的例子（`globalThis`、`Promise`、`Symbol`），或明确写「`BigInt` 构造函数无法 polyfill，core-js 只补 `BigInt.prototype` 的部分方法」。

#### [存疑] API 产物长度两套口径未对齐（335/335/351 vs 390→1170）
- 位置：L25、L233 与 L258、L260（另见 L54、L62）
- 原文：> L25 `| IE 11 | 9273 字符 | 351 字符 |`；L233 `API 源码在三个目标下的产物分别是 335、335、351 字符`；L258 `产物从 390 字符到 1170 字符`；L260 `产物 8974 字符`。
- 问题：同一篇里 API 源码的产物既写 335/335/351，又写 390→1170。合理推测前者是 `useBuiltIns: false`、后者是 `usage`，但表格与正文都没有标明模式，读者无法自证；L258 的「390」恰好等于「0 注入时应为 335」的情形，指向口径混用。
- 证据/复现：用一段 217 字符的 API 源码在 @babel/preset-env 7.29.17 实测：Chrome 120 usage/false 均为 390 字符 0 模块；Chrome 80 usage 为 447 字符 1 模块；说明「字符数随注入模式跳变」成立，但原文未给原始源码，无法判定 335 与 390 哪组对应哪种模式。
- 建议：在 L20 表格标题或表下加一行「本表 API 列为 `useBuiltIns: false`」，并把 L258 改成「开启 usage 后，Chrome 80 为 390、IE 11 为 1170；Chrome 120 仍是 335」，使两套数字可对齐。

#### [存疑] 「注入时必须给 `corejs`」表述过强
- 位置：L139、L271（L195 的建议写法本身正确）
- 原文：> `| corejs | 3 | 与 core-js 的大版本对应，注入时必须给 |` / `答：注入模式下必须给，预设需要知道按哪个版本的 core-js 生成模块路径。`
- 问题：实测不给 `corejs` 时 preset-env 只打印 warning 并「assume version 2.x」，不会报错、不会拒绝注入，因此「必须」不严谨；真正的问题是会注入 core-js 2 风格的路径导致运行时找不到模块。
- 证据/复现：`useBuiltIns:'usage'` 不带 `corejs` 实测输出 warning：`We noticed you're using the useBuiltIns option without declaring a core-js version. Currently, we assume version 2.x...`，编译正常结束。
- 建议：改为「强烈建议显式给 `corejs: 3`；不给时 Babel 假定 2.x 并告警，生成的模块路径会与 core-js 3 不匹配」。

#### [严谨性] 纲要「API 源码一个字符没改」与正文 335→351 冲突
- 位置：L5（对照 L25、L31、L233）
- 原文：> `而 API 源码一个字符没改，只是多了导入`
- 问题：正文自己给出 IE 11 的 API 产物是 351 字符、Chrome 120 是 335 字符，相差 16 字符；「一个字符没改」若指「调用点没改」是对的，若指产物则与表格矛盾。L31 已用「长度几乎不变」作了更稳妥的表述，纲要应与之统一。
- 建议：纲要改为「API 源码的调用点一个字符没改，变的是顶部导入与各目标的少量语法改写」。

---

### 4. 深入前端-编译与JS超集-ECMAScript特性的演进与成本.md

#### [硬错] 「对象字面量按键、值、展开的顺序求值」概念错误
- 位置：L94、L102、L319（L98 的选项对象举例本身正确）
- 原文：> `对象字面量按键、值、展开的顺序求值。容器里在键名、属性值、展开对象里各放一个记录调用，输出是键、值、展开。所以 { ...base, key: computed() } 里，computed 一定晚于 base 的展开；反过来写则先算值再展开…` / 表 L102 `| 对象字面量 | 键、值、展开 | 三者按此顺序各记录一次 |`
- 问题：JS 规范是按**属性定义在数据/源码中的先后顺序**求值（计算键在其属性值之前），「展开」不是固定的第三阶段。原文紧接着说「反过来写则先算值再展开」，已经否定了自己前一句的「规则」。L94、L102、L319 三处重复同一错误口径。
- 证据/复现：Node 实测（用 `log.push` 记录）：
  - `{ [(log.push('key'),'k')]: (log.push('value'),2), ...(log.push('spread'), base) }` → `key,value,spread`
  - `{ ...(log2.push('spread'), base), [(log2.push('key'),'k')]: (log2.push('value'),2) }` → `spread,key,value`
  顺序随源码位置改变，不存在「键→值→展开」的固定次序。
- 建议：改为「对象字面量按属性在源码中的顺序求值；同一属性里计算键先于属性值；展开表达式在被写到的位置求值，因此 `{ ...base, key: computed() }` 中先展开后算 `computed`，反过来写则相反」，并同步修正 L102 表格与 L319 的总结。

#### [存疑] 两份转译产物的耗时排序未解释，可能是噪声
- 位置：L122-128、L317
- 原文：> `转 Chrome 79 | 7.6 纳秒 | 6.4 纳秒`；`转 IE 11 | 6.8 纳秒 | 6.1 纳秒`；`原生快三倍左右`
- 问题：可选链转译插件一旦启用，Chrome 79 与 IE 11 的产物形态应基本相同（同样是条件判断展开），但表中 IE 11 反而比 Chrome 79 快约 10%；原文只说「各调用两百万次」，未说明重复轮次、预热、置信区间。这个排序无法从机制推出，更像测量抖动。
- 证据/复现：原文未附基准脚本，容器内未复现该精确数值；无法判定是真差异还是噪声。
- 建议：补充基准脚本与多轮中位数/误差范围；若无法解释，改为「两种转译产物都在 6–8 纳秒量级，差异不具显著性」，不要给出隐含排序。

#### [严谨性] 表格列头与表达式不匹配
- 位置：L40-45
- 原文：> `| 表达式 | ?? 的结果 | || 的结果 |` … `| '' || 'x' | 空字符串 | x |`
- 问题：「`??` 的结果」列下写的表达式却是 `'' || 'x'`。数值本身对（`'' ?? 'x'` = 空字符串），但表格让人误以为在比较同一个表达式的结果。第 4 行 `null ?? 1` 同理。
- 建议：每行写成两句或在单元格内写对应表达式：`'' ?? 'x'` → 空字符串；`'' || 'x'` → `x`。

#### [严谨性] L34 语句残缺
- 位置：L34
- 原文：> `第三阶段的提案可以在业务里用，但要接受它还有变得可能，而且必须经过转译。`
- 问题：「还有变得可能」不成句，疑为「还有变化的可能」漏字。
- 建议：改为「要接受它还可能发生变更」。

#### [严谨性] 流程图把报错说成「调用 undefined」与实测文案不符
- 位置：L84（图 L78-86）
- 原文：> `chk2 -->|"是"| err["调用 undefined，抛 TypeError"]`
- 问题：`a?.b.c()` 在 `a` 非空但 `a.b` 为 null 时，报错发生在**读取 null 的 `c` 属性**，早于调用。
- 证据/复现：`let a={b:null}; a?.b.c()` → `Cannot read properties of null (reading 'c')`。
- 建议：节点文案改为「读 `null.c`，抛 TypeError」。

#### [严谨性] `??=` 与 `||=` 差异列表漏掉 `false`
- 位置：L307
- 原文：> `两者只在左侧为 0、空字符串、NaN 时结果不同，测试用例覆盖不到这些值时不会发现`
- 问题：`false` 同样是假值但非 nullish：`false ?? 5` = `false`，`false || 5` = `5`。「只在…时」是穷举式表述，漏项会误导测试用例设计。
- 证据/复现：`node -e "console.log(false ?? 5, false || 5)"` → `false 5`。
- 建议：补上 `false`（以及 `-0` 可视作 `0` 的同类）。

#### [严谨性] Demo 第二段缺少 `babel` 与 `src` 定义
- 位置：L209-215
- 原文：> `const out = babel.transformSync(src, { presets: [[require.resolve('@babel/preset-env'), { targets: { chrome: '120' }, modules: false }]], });`
- 问题：片段既没有 `require('@babel/core')`，也没有 `src`，无法直接运行；文中称其为「最小程序」。
- 建议：补 `const babel = require('@babel/core'); const src = readConfig.toString()`（或给出 `src` 字符串），再声称可直接运行。

---

### 5. 深入前端-编译与JS超集-TypeScript的工程化落地.md

#### [硬错] 「六种诊断各一条」实为 5 种诊断码、6 条诊断
- 位置：L56（表 L58-64；题目 1 L279 的表述才是对的）
- 原文：> `一个单独写出来更有观感的探针文件，六种诊断各一条：`
- 问题：表内只有 TS7006、TS2564、TS18046、TS18047、TS2454 五种码；TS7006 因两个参数出现两次，总诊断数是 6。L279 已正确写「共六条诊断」，前后口径冲突。
- 证据/复现：typescript 5.6.3 实测探针文件输出 6 行错误：
  `TS7006(a) / TS7006(b) / TS2564 / TS18046 / TS18047 / TS2454`，count=6，distinct codes=5。
- 建议：改为「五种诊断码、共六条诊断（TS7006 两条）」。

#### [硬错] 「每个文件多出两条」与 40→60 矛盾
- 位置：L38（对照 L26、L283）
- 原文：> `TS2339 从 40 涨到 60，每个文件多出两条，原因是这种模式下类的属性必须显式声明…`
- 问题：样例固定 20 个文件，40→60 只增加 20 条，即**每文件 +1 条**；「每个文件多出两条」会使总数为 80。基线是 20 文件 × 2 = 40，两关模式是 20 × 3 = 60。
- 证据/复现：`(60-40)/20 = 1`；文中自己的「每个文件一条，共 40 条」（L34）也说明每文件计数单位是 1。
- 建议：改为「每个文件多出一条（从 2 条涨到 3 条）」。

#### [硬错] 「剩下四项一起打开」算术错误，应为五项
- 位置：L166（图 L53 同口径）
- 原文：> `第四步，开 strict，把剩下四项一起打开，按诊断码分类批量处理。` / `F --> G["其余四项贡献小，最后一起打开"]`
- 问题：`strict` 共七项（L174 明列），前三步已处理 `noImplicitAny` 与 `strictNullChecks`，余下 7−2=5 项：`strictFunctionTypes`、`strictPropertyInitialization`、`noImplicitThis`、`useUnknownInCatchVariables`、`alwaysStrict`。「四项」恰好是 L7/L28 中「本样例贡献为零的四项」，被误当成「剩余项」。
- 证据/复现：按 L174-181 的列表逐项清点，未处理项为 5 个；其中 `useUnknownInCatchVariables` 在基线中贡献 20 条 TS18046，不可能已被处理。
- 建议：改为「把剩下五项一起打开；其中四项在本样例上贡献为零」。

#### [硬错] `composite` 并不强制显式设置 `outDir`
- 位置：L320
- 原文：> `答：要求所有源文件都在 include 里列出来，要显式设置输出目录，默认产出声明文件。`
- 问题：`composite` 的强制项是源文件清单、`declaration: true`、`incremental: true`；`outDir` 不是必需的，省略时产物与源码同目录，项目引用照样可用。
- 证据/复现：typescript 5.6.3 实测 `{"compilerOptions":{"composite":true},"include":["*.ts"]}` 无 `outDir` → `exit=0`，产出 `a.js`、`a.d.ts`、`tsconfig.tsbuildinfo`；再建 `app` 用 `references` 指向它并 `tsc -b` → `exit=0`，跨包导入正常。
- 建议：删去「要显式设置输出目录」，改为「建议设置 `outDir` 以便与源码分离、`tsc -b --clean` 清理」，区分强制项与建议项。

#### [存疑] TS5052 的「错误数 1」无法复现，取决于配置写法
- 位置：L25、L36、L249-253
- 原文：> `| 只关 strictNullChecks | 1 | TS5052 配置错误，没有真正编译 |` / `strictPropertyInitialization 的语义…编译器不允许它脱离空值检查单独开启。`
- 问题：结论「显式开启 SPI 而关闭 SNC 会报 TS5052」成立，但条数与原文写法有关，且若 SPI 只是被 `strict` 隐含开启则 TS 会自动禁用它、根本不报 TS5052。原文未给具体 tsconfig，无法确认「1 条」的来源。
- 证据/复现：typescript 5.6.3 实测三种配置：
  1. `strict:true + strictNullChecks:false`（SPI 隐含）→ **0 条 TS5052**，编译继续，报 11 条代码诊断；
  2. `strict:true + strictNullChecks:false + strictPropertyInitialization:true` → **2 条 TS5052**；
  3. 显式列七个开关、仅 SNC=false → **2 条 TS5052**（两条都指向 SPI 选项位置）。
  三种常见写法都不是 1 条。
- 建议：补出实验用的 tsconfig；若按显式七开关，把错误数改为 2；并注明「SPI 仅由 strict 隐含时不报错，而是被自动关闭」。

#### [严谨性] 「记录上一次的诊断结果」只在有错误时才写入
- 位置：L72（L319 同口径）
- 原文：> `记录每个源文件的版本、文件之间的依赖关系以及上一次的诊断结果`
- 问题：实测无错误项目的 `.tsbuildinfo` 顶层键为 `fileNames/fileInfos/root/options/latestChangedDtsFile/version`，没有诊断字段；只有存在语义错误时才出现 `semanticDiagnosticsPerFile`。作为常规描述过强。
- 证据/复现：typescript 5.6.3：无错项目二次编译后 `diag keys: []`；有错项目二次编译后 `semanticDiagnosticsPerFile: [[8,[{"code":2322,...}]]]`。
- 建议：改为「记录文件版本/哈希、依赖关系；有未修复的诊断时也会缓存诊断，避免重复计算」。
