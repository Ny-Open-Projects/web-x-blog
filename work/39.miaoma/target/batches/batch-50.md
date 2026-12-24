# Batch 50 第一遍检查报告
> 审核范围：13-飞书文档，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-飞书文档-文档技术栈全景的三级进阶.md | 2 | 1 | 2 | 需修 |
| 深入前端-飞书文档-文档树的三层节点体系与 schema 约束.md | 3 | 1 | 2 | 需修 |
| 深入前端-飞书文档-斜杠菜单的触发状态机与装饰定位.md | 2 | 1 | 2 | 需修 |
| 深入前端-飞书文档-有序列表编号的增量归一化.md | 4 | 3 | 0 | 需修 |
| 深入前端-飞书文档-格式工具栏的三层拆分与浮层定位.md | 2 | 1 | 3 | 需修 |

## 逐篇明细

### 1. 深入前端-飞书文档-文档技术栈全景的三级进阶.md
#### [硬错] 「十八个技术点」表里一级是 11 个，正文写「十个点」
- 位置：L137-L158
- 原文：> L158「学习时按级别推进，先把一级的十个点吃透，再进二级」
- 问题：表内一级 11 行、二级 5、三级 1、横切 1，合计 18；一级不是 10。
- 证据/复现：`awk 'NR>=137&&NR<=157&&/^\| (一级|二级|三级|横切) \|/{c[$2]++;n++} END{print "rows="n;for(k in c)print k"="c[k]}' *三级进阶.md`
  `rows=18  一级=11  二级=5  三级=1  横切=1`
- 建议：L158 改成「一级的十一个点」。

#### [硬错] API 表把 applyTransaction 的返回值写成「追加事务」
- 位置：L195-L202
- 原文：> L201「| State | `state.applyTransaction(tr)` | 应用事务并返回追加事务 |」
- 问题：实测返回 `{ state, transactions }`，`transactions` 是已应用事务数组（含根事务），不是「追加事务」。
- 证据/复现：`cd /tmp/b50 && node -e "...st.applyTransaction(st.tr.insertText('a',0))..."`
  `keys=state,transactions transactions=1`
- 建议：改为「应用事务，返回 `{ state, transactions }`」。

#### [存疑] 「一千次插入＝首轮八次写入」的场景无法核对
- 位置：L160-L166
- 原文：> L166「| 一千次插入的编号归一化 | 首轮八次写入，二轮零次 | 有序列表插件 |」
- 问题：本批第 4 篇的 8 次写入对应 8 项乱序文档，1000 项首次归一化是 1000 次写入、85.59 ms；「一千次插入」是哪种场景未给脚本，缺证据定性。
- 证据/复现：`grep -n "写入: 8\|写入次数: 1000" *有序列表编号的增量归一化.md`
  `190:setNodeMarkup 写入: 8` / `231:扫描块数: 1000 写入次数: 1000`
- 建议：补该行数字的实测输出与脚本，或改写成已给证据的 8 项用例。

#### [严谨性] 五阶段分项合计 11 周，结论写「十周左右」
- 位置：L183-L193
- 原文：> L183「第一阶段，两周」…L193「十周左右能走完一遍」
- 问题：独立相加 2+2+3+2+2 = 11，与「十周左右」口径不一致；其余数字均精确到小数，建议统一。
- 证据/复现：`sed -n '183,193p' *三级进阶.md | grep -n '阶段\|十周'` → 2/2/3/2/2 周；算式 `2+2+3+2+2=11`。
- 建议：改为「约 11 周」。

#### [严谨性] 「一次输入 1 ms」与同篇 5000 块 19.34 ms 未交代规模前提
- 位置：L59；L169-L175
- 原文：> L59「给一次输入，能在 1 ms 内完成事务应用」；L171「五千块每键事务成本 19.34 ms」
- 问题：同一「一次输入」给出 1 ms 与 19.34 ms 两个数，没写文档规模区别。
- 证据/复现：`grep -n "1 ms 内完成事务应用\|19.34 ms" *三级进阶.md` → `59:` 与 `171:` 两行。
- 建议：L59 改成「小文档 1 ms 内；5000 块时见量化锚点 19.34 ms」。

### 2. 深入前端-飞书文档-文档树的三层节点体系与 schema 约束.md
#### [硬错] Demo 自称位置推进与 ProseMirror 一致，实测每层差一个开标签偏移
- 位置：L249-L266；L578-L647；L666
- 原文：> L578「// 渲染 + 记录位置，pos 的推进方式和 ProseMirror 一致」
- 问题：Demo 首个 blockContainer `before=0`，真实 PM 是 1；Demo 末块 `after=42`，而本文 L264 的规则 `doc.nodeSize-3=43`。`nodeSize` 对，位置基准错。
- 证据/复现：`cd /tmp/b50 && node t3.cjs` → `bc A 0 5 / bc B 5 10`
  `cd /tmp/b50 && node t1.cjs` → `T1 bc pos=1 after=13 / T1 bc pos=6 after=11 / doc.nodeSize-3=13`
- 建议：子节点起点改传 `pos+1`，并同步 `afterPos`。

#### [硬错] 把 `blockGroup*` 的后果说成「空壳组」，实际空组仍被拒
- 位置：L740-L749
- 原文：> L749「④ 换成 `*` 的后果：允许零个子块组，等于允许容器下面出现空壳组…错误从 schema 校验退化成渲染期崩溃」
- 问题：`?` 已允许零个；`*` 与 `?` 的差别是允许多个 group，空 `blockGroup` 仍被 `blockContainer+` 在建模阶段拒绝。
- 证据/复现：`cd /tmp/b50 && node t1.cjs`
  `T1 emptyGroup REJECTED: Invalid content for node blockGroup: <>`
  `T1 starEmptyGroup REJECTED: Invalid content for node blockGroup: <>`
- 建议：改为「`*` 允许同一容器出现多个 blockGroup，破坏一层一组约束」。

#### [硬错] `priority: 50` 被说成「抬高优先级」，实际低于 Tiptap 默认 100
- 位置：L173-L181
- 原文：> L181「`priority: 50` …值越大越先处理…如果不抬高优先级，块级快捷键会抢在内容节点前面」
- 问题：默认值 100，50 是降低容器优先级，让默认 100 的内容节点处理器先跑；「抬高」与排序方向相反。
- 证据/复现：`cd /tmp/b50 && grep -n "defaultPriority\|priorityA > priorityB" node_modules/@tiptap/core/dist/index.js`
  `1759: const defaultPriority = 100;`
  `1761: const priorityA = getExtensionField(a, "priority") || defaultPriority;`
  `1763: if (priorityA > priorityB) return -1;`
- 建议：改为「把容器优先级压到 50（低于默认 100）」。

#### [存疑] 「`{}` 会让默认值覆盖解析结果」未复现
- 位置：L148-L152
- 原文：> L152「返回 `{}` …Tiptap 内部会把 `{}` 当作「有属性返回」继续走合并流程，某些情况下会让默认值覆盖掉解析结果」
- 问题：本地 Tiptap 注入函数只对 `false` 短路，`null` 与 `{}` 都进入同一个对象展开；未见「默认值覆盖」分支。缺具体版本/配置与失败用例，无法定性。
- 证据/复现：`cd /tmp/b50 && sed -n '1609,1621p' node_modules/@tiptap/core/dist/index.js | grep -nE "oldAttributes|return \{"`
  `2: const oldAttributes = parseRule.getAttrs ? parseRule.getAttrs(node) : parseRule.attrs;`
  `3: if (oldAttributes === false) return false;`
  `13: ...oldAttributes,`
- 建议：补最小复现；否则只保留 PM 官方语义「null 表示匹配但不加属性」。

#### [严谨性] `nodeSize = content.size + 2` 被写成通用规则
- 位置：L249-L255（对照 L551）
- 原文：> L254「nodeSize = content.size + 2」
- 问题：文本节点不适用，同篇 Demo L551 已写「叶子节点按文本长度算」，正文与 Demo 口径不一。
- 证据/复现：`cd /tmp/b50 && node -e "...s.text('abc')..."`
  `text nodeSize=3 len=3` / `paragraph nodeSize=5 content.size=3`
- 建议：改为「容器节点 = content.size + 2；文本节点 = 文本长度」。

#### [严谨性] Demo 里 `isGroup ? block : block` 是无意义三元
- 位置：L618-L630
- 原文：> L621「const target = isGroup ? block : block」
- 问题：两分支相同，`target` 变量无作用，像编辑残留。
- 证据/复现：`grep -n "const target" *文档树的三层节点体系与\ schema\ 约束.md` → `621: const target = isGroup ? block : block`
- 建议：删掉 `target`，直接使用 `block`。

### 3. 深入前端-飞书文档-斜杠菜单的触发状态机与装饰定位.md
#### [硬错] 隐藏条件「五个」与表格 6 行、后文四处「六个」冲突
- 位置：L8；L123；L176-L185；L642；L651；L666；L829
- 原文：> L123「## 隐藏的五个条件」；L178-L185 表格列出 6 行；L829「六个条件覆盖选区、meta、焦点、指针、光标前移」
- 问题：表格把 focus 与 blur 拆成两行，共 6 条；纲要与小节标题说 5 条。
- 证据/复现：`grep -nE "五个条件|六个" *斜杠菜单的触发状态机与装饰定位.md`
  `8: 隐藏的五个条件 / 123:## 隐藏的五个条件 / 176:隐藏的五个条件…`
  `642:六个隐藏条件 / 651:六个隐藏条件全部写在 apply 里 / 829:六个条件覆盖…`
  表格 L180-L185 共 6 行。
- 建议：统一为六个，L8 的「焦点事件」拆成 focus/blur。

#### [硬错] Demo 多出「触发符前必须是行首或空白」条件，源码片段没有
- 位置：L48-L57；L558-L571；L631；L780
- 原文：> L54「if (triggerCharacters.includes(text) && suggestionPluginState === undefined)」；L565-L568「text.endsWith('/')…before === '' || /\s$/.test(before)」；L780「在 `/` 前输入字母（如 `a/`）不应弹出」
- 问题：插件只判断「字符已注册 + 当前未开」，`a/` 在真实插件里同样会触发；Demo 的技术点总结把额外条件当成源码行为。
- 证据/复现：`grep -n "triggerCharacters.includes(text)\|endsWith('/')" *斜杠菜单的触发状态机与装饰定位.md`
  `54: if (triggerCharacters.includes(text) && suggestionPluginState === undefined) {`
  `565: if (text.endsWith('/') && state === undefined) {`
- 建议：Demo 去掉空白判断并改 L780，或在源码段落补出该判断并给出出处。

#### [存疑] 有序列表 meta 键名与第 4 篇冲突
- 位置：L129-L131、L173；第 4 篇 L59、L62
- 原文：> 本篇 L129「transaction.getMeta('orderedListIndexing')」；第 4 篇 L59「tr.setMeta('numberedListIndexing', true)」
- 问题：若指同一插件，键名不能同时成立；本篇说该 meta 被读、第 4 篇说「没有被任何地方读取」。缺 `SuggestionPlugin.ts` 与 `NumberedListIndexingPlugin` 源码，无法定性哪一处错。
- 证据/复现：`grep -rn "orderedListIndexing\|numberedListIndexing" work/source/39.妙码学院-大前端架构师训练营/`
  `斜杠菜单…md:129: getMeta('orderedListIndexing')`
  `有序列表编号的增量归一化.md:59: tr.setMeta('numberedListIndexing', true)`
- 建议：拿到源码后统一键名。

#### [严谨性] `view.root` 在普通 DOM 下就是 `document`，「不是 document」会误导
- 位置：L284-L289
- 原文：> L284「`rootEl` 取的是 `editor._tiptapEditor.view.root`，不是 `document`。这支持 Shadow DOM」
- 问题：源码在普通 DOM 下返回 `document`，只在 Shadow DOM 里返回 shadow root；应说「不写死 document」。
- 证据/复现：`cd /tmp/b50 && grep -n "return cached || document\|nodeType == 9" node_modules/prosemirror-view/dist/index.js`
  `5909: if (search.nodeType == 9 || (search.nodeType == 11 && search.host)) {`
  `5915: return cached || document;`
- 建议：改成「取 `view.root`（通常是 document，Shadow DOM 时为 shadow root）」。

#### [严谨性] `Math.floor(Math.random() * 0xffffffff)` 不覆盖完整 32 位整数
- 位置：L111-L117；L746
- 原文：> L117「`0xffffffff` 是 32 位全一，`Math.random()` 乘以它再取整，得到 32 位随机整数。」
- 问题：`Math.random() < 1`，上界是 `4294967294`，取值空间 2^32-1 个整数，不是完整 32 位。
- 证据/复现：`cd /tmp/b50 && node -e "let m=0;for(let i=0;i<1e6;i++)m=Math.max(m,Math.floor(Math.random()*0xffffffff));console.log(m,0xffffffff-1)"`
  `4294959816 4294967294`
- 建议：改为「0 到 2^32-2 的随机整数」。

### 4. 深入前端-飞书文档-有序列表编号的增量归一化.md
#### [硬错] appendTransaction「再次触发所有插件 / 否则无限循环」不符合实测
- 位置：L45-L53；L408-L410
- 原文：> L51「ProseMirror 会把它追加进去，并且再次触发所有插件的 appendTransaction，直到某一轮所有插件都返回 null」；L53「否则会无限循环」
- 问题：prosemirror-state 的循环会把插件自己的 `seen[i].n` 前移，单插件场景每次外层 `state.apply` 只调用一次；即使始终返回 docChanged 事务也不会自激死循环。
- 证据/复现：`cd /tmp/b50 && node t4.cjs` → `T4 calls=1 writes=3 / T4 second: calls+1 writes+0`
  `cd /tmp/b50 && node t5.cjs` → `T5 calls=1 doc=Xa`（始终返回事务也只调用 1 次）
  源码注释：`This loop repeatedly gives plugins a chance to respond to transactions as new transactions are added`
- 建议：改为「追加事务对其他插件可见；其他插件再追加时本插件会被再次调用；单插件不会因自身追加而重入」。

#### [硬错] 正文 8 项/8 次写入与 Demo 6 项/6 次写入不一致
- 位置：L124-L135；L185-L197；L304-L344；L485
- 原文：> L131「这是一份人为打乱的编号，8 项…B3…C」；L344「输出应为 `A 1`、`B 2`、`B1 1`、`B2 2`、`B2a 1`、`B2b 2`」
- 问题：Demo 的 `doc` 只有 A/B/B1/B2/B2a/B2b 六项，没有 B3、C；实测 6 项 6 次写入，与正文 8 项 8 次冲突。
- 证据/复现：`cd /tmp/b50 && node t2.cjs`
  `T2 demo doc blocks: A B B1 B2 B2a B2b`
  `T2 output: A 1 / B 2 / B1 1 / B2 2 / B2a 1 / B2b 2`
- 建议：Demo 补上 B3、C 并把 L344 输出改成 8 行，或把正文数据改成 6 项。

#### [硬错] 「第 50 项前插入」与 `NEW=51`、50+50 的算式冲突
- 位置：L205-L222
- 原文：> L209「在第 50 项前插入一个新项」；L215「N49=50 | NEW=51」；L218「插入点之前的 50 项编号没变，插入点之后的 50 项编号各加一」
- 问题：插在第 50 项前，前面只有 49 项、后面 51 项，新项应是 50；`NEW=51` 对应「插在第 50 项之后」。
- 证据/复现：`cd /tmp/b50 && node t6c.cjs`
  `T6 before NEWat=50 near=N48=48 | N49=49 | NEW=50 | N50=51`
  `T6 after  NEWat=51 near=N49=49 | N50=50 | NEW=51 | N51=52`
  算式：前插＝49 不变 + 51 需改。
- 建议：统一成「在第 50 项后插入」，并把 49/51 算式写对。

#### [硬错] Demo 自称「能跑的最小复现」，但插件实现未给出
- 位置：L70-L98；L279-L342
- 原文：> L281「一个能跑的最小复现，四步。」；L328「import { NumberedListIndexingPlugin } from './NumberedListIndexingPlugin'」
- 问题：`NumberedListIndexingPlugin` 模块全文未给实现；L72 的 `newIndex` 与 L93 的 `modified` 在片段中也没有声明位置，按四步复制无法执行。
- 证据/复现：`grep -n "import { NumberedListIndexingPlugin }\|getBlockInfo({\|modified = true" *有序列表编号的增量归一化.md`
  `75: const blockInfo = getBlockInfo({ ... })`
  `93: modified = true`
  `328: import { NumberedListIndexingPlugin } from './NumberedListIndexingPlugin'`
- 建议：Demo 内联完整插件（含 `getBlockInfo` 与 `modified`），或删掉「能跑」改为「伪代码」。

#### [存疑] 「69 行的插件」行数无法验证
- 位置：L7
- 原文：> L7「本文拆一个 69 行的 ProseMirror 插件」
- 问题：文章未贴完整 69 行，课程源码目录没有 `NumberedListIndexingPlugin` 源文件；缺源码无法核行数。
- 证据/复现：`find work/source/39.妙码学院-大前端架构师训练营 -name '*Numbered*'` → 无匹配。
- 建议：补源码出处，或改成「一个不到百行的插件」。

#### [存疑] 「100 项插入一项：扫描 102、写入 50」缺脚本核对
- 位置：L209-L216
- 原文：> L213「扫描块数: 102」；L214「写入次数: 50」
- 问题：文中 schema 每项一个 `blockContainer`（L288-L301），100+1=101 个容器；102 的来源（是否含额外 group）未给脚本，独立相加 `100+1=101≠102`。
- 证据/复现：`sed -n '209,216p' *有序列表编号的增量归一化.md`；`/tmp/b50/t2.cjs` 只复现了 6 项示例。
- 建议：公布生成脚本与扫描口径。

#### [存疑] 10 万项「线性外推 8.5 秒」缺实测与深度前提
- 位置：L434-L440
- 原文：> L440「1000 项 85 ms，按线性外推，10 万项接近 8.5 秒」
- 问题：算术 85×100=8500 ms 正确，但同篇 L239 已说明 `resolve` 成本随嵌套深度变化，线性外推只在「10 万项同为顶层」时成立；缺前提或实测。
- 证据/复现：`sed -n '239,240p;440p' *有序列表编号的增量归一化.md`。
- 建议：补「深度 1 时外推」或给 10 万项实测。

### 5. 深入前端-飞书文档-格式工具栏的三层拆分与浮层定位.md
#### [硬错] `useEffect` 依赖说明与代码不一致
- 位置：L297-L315
- 原文：> L308「}, [referencePos, refs])」；L315「注意 `useEffect` 里的两个依赖，`referencePos` 和 `update`」
- 问题：代码依赖是 `referencePos` 与 `refs`，文中说成 `update`；按错误约定维护引用稳定性会踩坑。
- 证据/复现：`grep -n "}, \[referencePos\|两个依赖" *格式工具栏的三层拆分与浮层定位.md`
  `308:}, [referencePos, refs])`
  `315:注意 useEffect 里的两个依赖，referencePos 和 update。`
- 建议：改成「依赖是 `referencePos` 与 `refs`」，或贴出确有 `update` 的代码。

#### [硬错] 「`onOpenChange` 是 `useDismiss` 的回调」与 floating-ui API 不符
- 位置：L396-L413
- 原文：> L403「onOpenChange: (open /* , _event */) => {…}」；L413「`onOpenChange` 是 `useDismiss` 的回调」
- 问题：`UseDismissProps` 没有 `onOpenChange`；它是 `useFloating` 的 context 选项，`useDismiss` 通过 context 调用它。
- 证据/复现：`https://floating-ui.com/docs/useDismiss` 的 Props 列表：`enabled / escapeKey / referencePress / outsidePress / ancestorScroll / bubbles / capture`； reacting 段示例：`useFloating({ open: isOpen, onOpenChange(nextOpen, event, reason) {...} })`。
- 建议：改成「`onOpenChange` 配在 `useFloating`，`useDismiss` 触发它」。

#### [存疑] 三个浮层的 z-index 数值缺源码依据
- 位置：L344
- 原文：> L344「格式工具栏 3000，侧边菜单 1000，文件面板 5000」
- 问题：Demo L709 只出现 `z-index: 3000`，侧边菜单与文件面板的取值没有配置路径，无法核对是否同一版本。
- 证据/复现：`grep -n "zIndex\|z-index" *格式工具栏的三层拆分与浮层定位.md` → 仅 L333、L344、L709。
- 建议：给出配置路径，或只讲遮挡优先级不写数值。

#### [严谨性] 运行说明要求「选中两个字以上」，Demo 只要求文本长度大于 0
- 位置：L689-L691；L759-L769
- 原文：> L691「选中两个字以上，工具栏会浮在上方」；L767「if (text.length === 0) return { ok: false … }」
- 问题：选 1 个字 Demo 也会显示，说明与实现门槛不一致。
- 证据/复现：`grep -n "两个字以上\|text.length === 0" *格式工具栏的三层拆分与浮层定位.md`
  `691: ... 选中两个字以上，工具栏会浮在上方`
  `767: if (text.length === 0) return { ok: false, ... }`
- 建议：L691 改成「选中任意非空文本」。

#### [严谨性] Demo 判据顺序与源码顺序不同
- 位置：L885（源码 L122-L136，Demo L761-L767）
- 原文：> L885「四个判据的顺序与源码一致：焦点、代码块、空选区、空文本。」
- 问题：源码 L131 先因代码块提前返回，焦点/空选区在 L136 的 `return` 中判断；Demo 先判焦点（L761）再判代码块（L762）。结果相同，顺序声明不成立。
- 证据/复现：`sed -n '128,137p' *格式工具栏的三层拆分与浮层定位.md`（L131 return 在 L136 前）；`sed -n '760,768p'`（L761 在 L762 前）。
- 建议：改成「四个判据一致，Demo 调整了判断顺序」。

#### [严谨性] 复杂度小节列六类事件，正文与流程图只出现五类
- 位置：L939（对照 L43、L51、L156-L178、L244-L261）
- 原文：> L939「六类事件监听（mousedown、mouseup、dragstart、dragover、blur、scroll），每类有自己的清理逻辑」
- 问题：`dragover` 全文只在 L939 出现一次，正文与流程图都未解释其用途和清理逻辑。
- 证据/复现：`grep -nE "dragstart|dragover" *格式工具栏的三层拆分与浮层定位.md`
  `43:dragstart / 51:dragstart / 939:dragstart、dragover`
- 建议：补 `dragover` 处理说明，或从六类中删去。
