# Batch 56 第一遍检查报告
> 审核范围：14-低代码，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-低代码-扩展配置的分层与校验拦截.md | 2 | 2 | 0 | 需修 |
| 深入前端-低代码-技术栈全景的三级进阶.md | 1 | 2 | 0 | 小修 |
| 深入前端-低代码-拖拽坐标的滚动补偿与多容器偏移.md | 3 | 1 | 1 | 需修 |
| 深入前端-低代码-渲染器的物料分发与容器递归.md | 2 | 1 | 2 | 需修 |
| 深入前端-低代码-物料协议的三层数据结构.md | 1 | 1 | 2 | 小修 |

## 逐篇明细

### 1. 深入前端-低代码-扩展配置的分层与校验拦截.md

#### [硬错] 把 `EditorState.readOnly` 写成「拒绝一切事务，包括程序化提交」
- 位置：L109、L270、L444
- 原文：> 只读控制的是文档修改。设成真之后，任何试图修改文档的事务都会被拒绝，但输入行为本身仍然是允许的。／设成真时拒绝一切修改文档的事务，包括程序化提交。／设成真之后任何试图修改文档的事务都被拒绝，包括程序化提交。
- 问题：CodeMirror 的 `readOnly` 是一个由命令和扩展自行查询的 facet，不是状态层的事务拦截器。直接 `view.dispatch({changes: …})` 在 `readOnly:true` 下仍会改文档。文中据此推出的「分层防守」结论过强。
- 证据/复现：WebFetch `https://codemirror.net/docs/ref/#state.EditorState^readOnly` 原文：「This facet controls the value of the `readOnly` getter, which is consulted by commands and extensions that implement editing functionality to determine whether they should apply.」同页 `EditorView.editable` 文档把「不影响 API 改内容」归于 editable，而 readOnly 文档明确是「commands and extensions … determine whether they should apply」。
- 建议：改为「readOnly 让遵守该标志的输入命令/扩展停用；要真正拒绝程序化变更必须用 `transactionFilter` 或提交侧校验」。

#### [硬错] 容器替换代码片段缺少 `json` 与 `EditorView` 的导入，无法运行
- 位置：L207-L223（L208-L209 导入、L219 使用 `EditorView`、L221 使用 `json()`）
- 原文：> import { Compartment, EditorState } from '@codemirror/state'
  > import { javascript } from '@codemirror/lang-javascript'
  > function switchToJson(view: EditorView) { view.dispatch({ effects: languageConf.reconfigure(json()) }) }
- 问题：块内只导入了 `Compartment`、`EditorState`、`javascript`；`EditorView` 与 `json` 均未定义，TS 编译即报找不到标识符。
- 证据/复现：逐行读取 L208-L223 的导入清单与使用点；全文未出现 `@codemirror/lang-json` 或 `EditorView` 的 import。
- 建议：补 `import { EditorView } from '@codemirror/view'` 与 `import { json } from '@codemirror/lang-json'`，或改成不依赖未导入符号的示意代码。

#### [存疑] 「空值会被内核当作一个元素但通常会忽略」缺乏依据
- 位置：L87-L91
- 原文：> 空值在数组字面量里会被当作一个元素，虽然内核通常会忽略，但类型上不干净……
- 问题：官方文档的 `Extension` 类型只有 `{extension: Extension} | readonly Extension[]`，不含 `null`/`undefined`。原文既声称类型不干净，又声称运行时会忽略，两处都未在文档中找到支撑；本次工作区无 CodeMirror 源码可实跑确认运行时行为。
- 证据/复现：WebFetch `https://codemirror.net/docs/ref/#state.Extension` 得到「`type Extension = {extension: Extension} | readonly Extension[]`」，无 null 分支；`Glob **/drag-start.ts`（课程目录）无结果，原仓库代码不在工作区。
- 建议：改成「Extension 类型不接受空值，返回空数组是类型正确的表达」，或补运行时复现再保留「内核忽略」的说法。

#### [存疑] 验证段的三处源码计数无法复核
- 位置：L387、L399、L401
- 原文：> 行数分别为十、十二、十、六。／两个容器变量的全量检索，除创建与装配赋值外没有其他引用。／依赖十一个条目含三个回调。
- 问题：这些是「逐行读取/全量检索」得出的硬数字，但课程工作区只有转写稿与音视频，没有对应编辑器源码，无法复跑计数。
- 证据/复现：`ls work/source/39.妙码学院-大前端架构师训练营/source/` 仅见 `audio/`、`video/`；`Glob work/source/39.…/**/*.ts` → No files found。
- 建议：补源码路径与检索命令，或把数字改成「据稿件记载」并降级为描述。

### 2. 深入前端-低代码-技术栈全景的三级进阶.md

#### [硬错] 「二十八篇归成十二组」与实际 26 行能力矩阵矛盾
- 位置：L204（表格 L208-L233）
- 原文：> 二十八篇按关注点归成十二组，每组给出所属级别与可复核的锚点。
- 问题：表格从 L208 到 L233 共 26 个数据行，即 26 组，不是 12 组。纲要 L11 的「二十八篇分别落在哪一级」本身成立（目录 29 篇减本篇综述 = 28），错在组数。
- 证据/复现：`python3` 统计 L207-L233：`matrixRows 26 first 208 last 233`，分组依次为 协议、渲染、状态、订阅、引擎、编排、区域、命中、坐标、画布、面板、表格、编辑器、装配、时序、求值、隔离、作用域、补全、高亮、边界、分仓、发布、数据、一致性、布局；`blogMdFiles 29 topicFilesExcludingOverview 28`。
- 建议：把「十二组」改成「二十六组」，或合并表格到真正的 12 组后再改数字。

#### [存疑] 「区域数量等于节点数加一」与同篇 Demo 的实际输出不符
- 位置：L84、L214、L318
- 原文：> 一千个节点生成一千零一个区域／区域数等于节点数加一／区域数量等于节点数加一，末节点必须补一个尾部区域
- 问题：L295-L310 的 `buildAreas` 按「每个子节点一个区域 + 每个有子节点的容器一个尾部区域」计数；Demo 的 `nodes` 含 root/a/b 共 3 个节点，只生成 3 个区域（2 个子区域 + 1 个尾部），不是 4 个。若「节点数」特指非根物料，则口径未声明。
- 证据/复现：`node -e` 复刻 `buildAreas` 并遍历 Demo 树：`{"demoNodes":3,"demoAreas":3,"claimNodesPlusOne":4}`。
- 建议：明确「节点数是否含根容器」；若含根，改为「区域数 = 非根节点数 + 尾部区域数」并同步改 L84/L214。

#### [存疑] 多处量化锚点缺仓库证据
- 位置：L64、L156、L200、L253-L254、L263-L264
- 原文：> 产物是一个八十七字节的数组加两个空导出／pnpm 9.12.3 的工作区加 turbo 2.2.3／interactjs 1.10.27／Zustand 5.0.2
- 问题：字节数、依赖版本、包/应用数量都是可证伪数字，但课程工作区没有该项目的 `package.json`、lockfile 或构建产物，无法实跑或查文件确认。
- 证据/复现：`Glob **/package.json`（path=`work/source/39.妙码学院-大前端架构师训练营`）→ No files found；`ls work/source/39.…/` 只有 `_merged/`、`_validate/`、`blog/`、`graph/`、`source/`。
- 建议：补 `package.json`/lockfile 行号或构建输出，否则在「验证与边界」中标注为稿件记载值。

### 3. 深入前端-低代码-拖拽坐标的滚动补偿与多容器偏移.md

#### [硬错] 把 interact 的 `x0/y0` 误判为视口坐标，拖影偏差推导整体反向
- 位置：L178-L183、L209、L444
- 原文：> `event.x0` 与 `event.y0` 是 interact 事件对象里的起始客户端坐标，也就是视口坐标……两者混用，结果是拖影的初始位置比鼠标低了一个 `scrollTop`。／拖影｜`absolute` 挂 body｜起始客户端坐标｜差一个起始滚动量。
- 问题：interact.js 官方定义 `x0,y0` 是**页面坐标**，客户端起始坐标是 `clientX0,clientY0`。`position:absolute` 挂 body 参照的正是文档坐标，所以用 `x0/y0` 写 `left/top` 恰好对齐，偏差为零；原文的「低了一个起始滚动量」及面试题中的同一结论均不成立。
- 证据/复现：WebFetch `https://interactjs.io/docs/events/` 表格原文：「x0,y0 — Page x and y coordinates of the starting event」「clientX0,clientY0 — Client x and y coordinates of the starting event」；WebFetch `https://interactjs.io/docs/api/classes/core_InteractEvent.InteractEvent.html` 同样列出 `x0/y0` 与 `clientX0/clientY0` 为不同字段。
- 建议：把拖影偏差改为「代码用页面坐标是对的，无偏差」；若要演示错误，需改成 `clientX0/clientY0` 挂 `absolute`，并把 L209、L444 一并改掉。

#### [硬错] 修复代码排除 `overflow:hidden`，面试答案却要求把它算进来
- 位置：L303、L434
- 原文：> if (/(auto|scroll)/.test(style.overflowY) && cur.scrollHeight > cur.clientHeight) ……／问：如果某个祖先没有滚动条但设置了 `overflow: hidden`，要不要算进来？答：要，`scrollTop` 可以非零……
- 问题：给出的「通用式」只收集 `auto|scroll`，明确排除 `hidden`；面试考点却给出必须收集 `hidden` 的答案。两者不能同时成立，读者照答案改会与代码冲突。
- 证据/复现：逐行对照 L298-L309 的 `collectAncestors` 正则与 L434 的问答原文。
- 建议：统一口径——要么把正则改成 `/(auto|scroll|hidden)/` 并保留答案，要么把答案改为「hidden 祖先通常不能由用户滚动，先不收集，程序化滚动时再补」。

#### [硬错] 参考链接 `https://interactjs.io/docs/auto-scroll/` 返回 404
- 位置：L462
- 原文：> interact.js 官方文档：draggable 的 autoScroll 配置，https://interactjs.io/docs/auto-scroll/
- 问题：该地址已不存在，autoScroll 文档现在 `https://interactjs.io/docs/action-options/` 内。
- 证据/复现：`curl -sIL -o /dev/null -w '%{http_code}' https://interactjs.io/docs/auto-scroll/` → `404`；同批 `https://interactjs.io/docs/events/` → `200`。
- 建议：换成 `https://interactjs.io/docs/action-options/#autoscroll`。

#### [存疑] 源码行为类断言无法复核
- 位置：L105、L151、L160
- 原文：> `startScrollOffset` 有 `x` 但从未被写入／`pageContent.onscroll = () => { … }`／赋值而不是监听，`onscroll = fn` 会覆盖已有处理器
- 问题：这些是对原仓库文件的具体陈述，课程工作区未提供对应源码，只能确认文章内部自洽，不能确认真伪。
- 证据/复现：`Glob **/drag-start.ts`、`Glob work/source/39.…/**/*.ts` 均无结果；工作区仅有转写稿目录。
- 建议：补 `packages/layout-engine/src/...` 源码路径或片段行号后再转为事实。

#### [严谨性] 多处「本系列的生成篇/边界矩阵篇/DOM 查询代价篇」为跨篇跳转残留
- 位置：L34、L138、L327
- 原文：> 已经由本系列的生成篇讲透……由边界矩阵篇负责／本系列的 DOM 查询代价篇给过数字／本系列的生成篇已经指出……
- 问题：以「另一篇」代替自足说明，脱离原课程系列后指向不明；属于跨篇引用残留（本篇未出现 B3/C-0x/CH0x 类编号）。
- 证据/复现：Grep `本系列|另一篇|生成篇|边界矩阵篇` 命中上述三行。
- 建议：改成一句自足的边界说明，例如「区域数组的生成规则不在本文展开，本文只使用其输出」。

### 4. 深入前端-低代码-渲染器的物料分发与容器递归.md

#### [硬错] 「裸数字宽高被浏览器忽略」与 React 内联样式的自动补 px 行为冲突
- 位置：L120、L146、L259、L267
- 原文：> 浏览器对无单位宽高会忽略，等于没设。／100｜无｜应为 100 像素｜裸数字｜不一致，被浏览器忽略／`undefinedpx`……／数字形态是裸值，作为内联样式会被浏览器忽略。
- 问题：渲染器是 React 组件，`getWithUnit` 返回值进入 `style` 对象。React 对数字值自动追加 `px`（除非无单位属性），所以 `width: 100` 实际得到 `100px`，与「期望 100 像素」一致而非不一致。同系列物料协议篇 L316 也写「当前实现按像素处理」，两篇互相打架。
- 证据/复现：WebFetch `https://react.dev/reference/react-dom/components/common#style` 原文：「You can pass strings or numbers as values. If you pass a number, like `width: 100`, React will automatically append `px` (“pixels”) to the value unless it’s a unitless property.」
- 建议：把 L146 的「不一致」改为「一致（React 补 px）」，L120/L259/L267 改为「在 React 内联样式下按像素生效」；`undefinedpx` 非法被忽略这一条仍成立，可保留。

#### [硬错] 参考链接 `https://developer.mozilla.org/docs/Web/HTML/Global_attributes/data-asterisk` 返回 404
- 位置：L578
- 原文：> | `data-*` 自定义属性 | 自定义数据属性的规范与读取方式 | https://developer.mozilla.org/docs/Web/HTML/Global_attributes/data-asterisk |
- 问题：MDN 没有 `data-asterisk` 这个路径，链接落到 404 页。
- 证据/复现：`curl -sIL -o /dev/null -w '%{http_code}' 'https://developer.mozilla.org/docs/Web/HTML/Global_attributes/data-asterisk'` → `404`；WebFetch 返回标题「Page not found | MDN」。
- 建议：换成 `https://developer.mozilla.org/docs/Web/HTML/Global_attributes/data-*` 或 React 文档中的 data-* 链接。

#### [存疑] 根层 `data-container="root"` 导致根层不生成区域的推导缺引擎源码
- 位置：L200、L426
- 原文：> 页面上没有任何元素的 `data-node` 等于 `root`，所以根层节点找不到父容器，直接被跳过，不生成任何区域。
- 问题：这是由渲染层写法推导出的引擎行为，文章自己在 L426 承认「代码里没有注释说明是有意设计」；工作区无引擎源码，无法确认引擎是否对根层做了回退。
- 证据/复现：`Glob **/drag-start.ts` 与 `Glob work/source/39.…/**/*.ts` 均无结果；L426 原文自述为推导结论。
- 建议：补引擎区域生成函数片段或实测「根层两节点之间拖不进去」的复现步骤。

#### [严谨性] Demo 运行说明的观察对象写错，且示例组件不渲染节点标识
- 位置：L406（组件定义在 L309-L321）
- 原文：> 点把 B 移到最前……再切到用索引做 key 的模式，重开页面重新点三次，再重排，计数会留在原位而节点内容换成了 A。
- 问题：按钮执行的是 `setOrder(['b','a','c'])`，首位新节点是 B 不是 A；而 `CounterBlock` 只渲染「点击计数 {n}」，不输出节点名，所谓「节点内容换成了 A/B」在 Demo 里根本观察不到。
- 证据/复现：L379 初始 `['a','b','c']`、L396 `setOrder(['b','a','c'])`、L309-L315 `CounterBlock` 返回值仅含计数。
- 建议：改为「索引 key 下首位仍是常驻的实例（计数 3），但它现在对应节点 B」；或给 CounterBlock 加 `props.node.id` 文案。

#### [严谨性] 「跨章/另一篇」为跨篇跳转残留
- 位置：L74
- 原文：> 文本块那 24 行里有一处跨章的能力……这个求值链路的细节属于另一篇的范围
- 问题：未给出自足说明，读者无法从本篇判断该边界的来源。
- 证据/复现：Grep `另一篇|跨章` 命中 L74。
- 建议：保留一句自足边界「文本渲染结果可能不是原文，需经求值层」，删掉「属于另一篇」。

### 5. 深入前端-低代码-物料协议的三层数据结构.md

#### [硬错] 「基类 type 收窄会造成文件内循环依赖」的论证不成立
- 位置：L88-L90、L586
- 原文：> 如果基类就把 `type` 收窄成六种之一……基类会因此依赖子类型所在的同一份常量，形成文件内的循环依赖，因为 `blockTypes` 的定义需要知道有哪六种物料，而每一种物料的具体类型又都要引用基类。
- 问题：`blockTypes` 在文中是纯字符串 `as const` 元组，`BlockType` 由元组派生；六个子类型写的是字面量 `'text'`/`'image'` 等，并未引用 `BlockType`（L106 明说「类型声明里没有强制这个对应关系」）。因此基类写 `type: BlockType` 只会依赖同文件的常量，不会依赖子类型，所谓循环依赖不存在；把 `type` 放宽到 `string` 的真实代价只是失去判别能力。
- 证据/复现：文中 L280-L281：`const blockTypes = ['button',…,'text'] as const; type BlockType = (typeof blockTypes)[number]`；L104-L106 说明子类型与常量一一对应但类型声明未强制。两处即反例。
- 建议：改成「基类保留 `string` 是为了让基类保持宽泛、把收窄留给末端子类型；`BlockType` 已可无环派生，原实现未在基类使用属于选择而非必需」。

#### [存疑] 文件规模与函数行数为稿件记载，缺源码复核
- 位置：L74、L208、L504
- 原文：> 三个文件分别 92 行、46 行、18 行。／`generateDefaultBlockData` 是一个 109 行的函数／`StyleProtocol` 只有 `background`
- 问题：均为可逐行核对的事实陈述，但课程工作区无对应协议源码与默认数据文件。
- 证据/复现：`Glob work/source/39.…/**/*.ts` → No files found；`Glob **/blockTypes*` → No files found。
- 建议：补协议文件路径与行号，或改写成「据稿件」。

#### [严谨性] 「课程口播里」为课堂/口播残留
- 位置：L47
- 原文：> 课程口播里对这个结构的说法很朴素，大意是先想清楚一个物料由哪几部分构成……
- 问题：以「课程口播」代替论证来源，属于课堂残留（同族于「课时/课上/素材里/稿中」），脱离课程后语义空转。
- 证据/复现：Grep `课程口播|课时|课上|素材里|稿中` 命中 L47。
- 建议：删去该句，直接写「三层切分的依据是节点身份、外观参数与文档边界」。

#### [严谨性] Demo 的 `LayoutProtocol` 可空性与 API 速览不一致
- 位置：L323-L324 与 L362-L363
- 原文：> API 速览：`justifyContent: React.CSSProperties['justifyContent']`、`alignItems: React.CSSProperties['alignItems']`（均必填）／Demo：`justifyContent?: string`、`alignItems?: string`（均可选）
- 问题：同一字段在「API 速览」必填、在「Demo 简单示例」可选，且 Demo 的 `demo` 数据 L459 只给了 `flexDirection` 与 `gap`。文章称 Demo 是「压到最小可运行形态」，但未声明放宽了可空性，读者按 Demo 写会与速览冲突。
- 证据/复现：逐行对照 L321-L328、L361-L367、L459。
- 建议：给 Demo 字段加同样的必填约束并补示例值，或明确标注「演示版放宽了两个对齐字段的可空性」。
