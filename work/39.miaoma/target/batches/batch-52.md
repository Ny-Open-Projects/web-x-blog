# Batch 52 第一遍检查报告
> 审核范围：13-飞书文档 + 14-低代码，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-飞书文档-表格手柄的定位与滚动坐标换算.md | 2 | 2 | 1 | 需修 |
| 深入前端-低代码-CodeMirror6的StateField与ViewPlugin时序.md | 4 | 0 | 1 | 需修 |
| 深入前端-低代码-CodeMirror6的history与keymap装配.md | 3 | 0 | 1 | 需修 |
| 深入前端-低代码-Flex对齐的九宫格编码与轴映射.md | 2 | 1 | 1 | 需修 |
| 深入前端-低代码-NestJS模块装配与数据源CRUD.md | 3 | 2 | 1 | 需修 |

## 逐篇明细

### 1. 深入前端-飞书文档-表格手柄的定位与滚动坐标换算.md
#### [硬错] 三行四列网格的文本节点索引举例算错，第四列不可能是 6
- 位置：L34-L37
- 原文：> 带文本节点的网格十二组全部错位，第一行第一列的预期列索引是 0，实际取到 2；第一行第二列预期 1，实际取到 4；第一行第四列预期 3，实际取到 6。
- 问题：4 列 td 若夹入文本节点，childNodes 中 td 的下标只能是 1,3,5,7（一个前导文本）或 2,4,6,8（两个前导文本）；预期 3 对应第 4 列，不可能是 6。三组给定映射也无法由同一个线性式生成。
- 证据/复现：`cd /tmp/b52 && node arith.js` →
  ```
  A1 claimed index pairs: [[0,2],[1,4],[3,6]]
  A1 if actual=2*expected+2: [[0,2],[1,4],[3,8]] => e=3 gives 8
  A1 if actual=2*expected  : [[0,0],[1,2],[3,6]] => e=0 gives 0
  A1 4-col DOM 1-leading td indices: 1,3,5,7
  A1 4-col DOM 2-leading td indices: 2,4,6,8
  ```
- 建议：重跑容器模型并给出 12 组完整对照；明确前导文本节点数，把第 4 列下标改为 7 或 8，或把示例改成 3 列。

#### [硬错] MDN 参考链接 404
- 位置：L290
- 原文：> - https://developer.mozilla.org/en-US/docs/Web/API/DragEvent/clientX
- 问题：该 MDN 路径不存在，DragEvent 没有独立的 clientX 页面。
- 证据/复现：`curl -sIL -o /dev/null -w '%{http_code}' --max-time 15 <url>` → `404 https://developer.mozilla.org/en-US/docs/Web/API/DragEvent/clientX`；替代路径 `MouseEvent/clientX` → `200`。
- 建议：改为 `https://developer.mozilla.org/en-US/docs/Web/API/MouseEvent/clientX`。

#### [存疑] 视口坐标写入 position:absolute 的包含块换算缺少证据
- 位置：L54-L61（另见 L88）
- 原文：> React 侧用 floating-ui 定位手柄。它没有把真实的单元格元素交给 useFloating，而是传了一个只有 getBoundingClientRect 的虚拟对象。
- 问题：L20 断言"全程视口坐标、不需要换算"，但没给 `useFloating` 的 `strategy` 与手柄容器的 position 上下文。若读者照 L20 自己写 `position: absolute`，视口 y 直接当文档 y 会偏移 scrollTop。缺证据：源码里的 strategy 配置或手柄实际 offsetParent。
- 证据/复现：`grep -nE 'strategy|useFloating' <file>` → 仅 L54、L158、L283 三处，无 strategy 配置。
- 建议：补明"定位交给 floating-ui，默认 absolute 策略下由它换算包含块；若手写 absolute 需加 scrollTop/scrollLeft"，或给出 `strategy:'fixed'` 的证据。

#### [存疑] 拖拽期 mousemove/mouseup 的绑定与解绑未覆盖
- 位置：L92-L109
- 原文：> 夹取之后，插件用 elementsFromPoint 取命中的单元格，再用同一个 getChildIndex 算行列。
- 问题：只讲夹取与状态更新，没有 mousemove/mouseup 在何处的绑定与解绑，也无法核对 L109"减少事务数量"是否伴随监听器泄漏风险。缺证据：TableHandlesPlugin 的事件绑定/解绑代码，以及 ProseMirror 表格 colwidth 更新事务。
- 证据/复现：`grep -nE 'mouseup|addEventListener|removeEventListener|解绑|colwidth' <file>` → 无匹配；仅 L50/L76/L128/L274 提到 mousemove 语义。
- 建议：补 mouseup 解绑与 colwidth 事务说明，或明确声明本文不覆盖该链路。

#### [严谨性] 最大偏差 540 的缓存基准未显式声明
- 位置：L22（另见 L239）
- 原文：> 缓存矩形与实时矩形的最大偏差达到 540 像素，恰好是滚动 500 与缩放 1.25 叠加后的结果。
- 问题：540 只在"缓存的是滚动 0、缩放 1 的 340"时成立；若缓存矩形也按同一缩放系数换算，最大偏差是 625。文中给了结论但没给这层口径。
- 证据/复现：`node arith.js` → `max deviation (cached=340): {"s":500,"k":1.25,"cached":340,"real":-200,"dev":540}` / `max deviation (cached=340*k): ... "dev":625`
- 建议：写明缓存基准是未缩放的滚动前矩形，并补一行 625 的对照说明为什么选 540。

### 2. 深入前端-低代码-CodeMirror6的StateField与ViewPlugin时序.md
#### [硬错] Demo 声称输出过滤器，但 extensions 里没有 transactionFilter
- 位置：L257-L314
- 原文：> 期望的输出顺序是：构造阶段三条，派发阶段依次为过滤器、字段、装饰、插件、监听器。
- 问题：L289-L305 的 extensions 只有 field、plugin、decorations、updateListener，没有 `EditorState.transactionFilter`；trace 里也不 push 过滤器标记，实际运行不可能出现过滤器一条。
- 证据/复现：`cd /tmp/b52 && node cm_order.mjs` →
  ```
  DEMO-AS-WRITTEN (no transactionFilter in extensions):
  field.create / decor.compute len=5 / plugin.constructor
  --- dispatch ---
  field.update / decor.compute len=6 / plugin.update dom=false / listener dom=true
  ```
- 建议：在 extensions 里加 `EditorState.transactionFilter.of(tr => { trace.push('transactionFilter'); return [tr] })`，或在 L314 删掉过滤器一条并说明完整序列见正文表。

#### [硬错] docSizePlugin 片段编译不过：缺属性声明且 number 赋给 textContent
- 位置：L231-L247
- 原文：> constructor(view: EditorView) { this.dom = view.dom.appendChild(document.createElement('div')); this.dom.textContent = view.state.doc.length }
- 问题：匿名类未声明 `dom` 属性；即使补上 `dom: HTMLDivElement`，`textContent = number` 仍违反 DOM 类型。
- 证据/复现：`tsc --noEmit --strict ... docsize.ts` →
  ```
  docsize.ts(5,18): error TS2339: Property 'dom' does not exist on type '(Anonymous class)'.
  docsize_fixed.ts(7,13): error TS2322: Type 'number' is not assignable to type 'string'.
  ```
- 建议：改为 `dom: HTMLDivElement` + `String(view.state.doc.length)` / `String(update.state.doc.length)`。

#### [硬错] "两种类型不同所以没法直接放进 Compartment"不成立
- 位置：L206-L214
- 原文：> 两者类型不同，所以它没法直接放进 `Compartment`（`Compartment.of` 接受任意扩展，但切换时换的是整个扩展实例）。
- 问题：`Compartment.of` 接受任意 `Extension`，过滤器和 `EditorView.lineWrapping` 都可以直接放进同一个 Compartment 并互相 reconfigure；类型不同不构成障碍。
- 证据/复现：`tsc --noEmit --strict ... demo_tsc.ts`（含 `c.of(f); c.of(EditorView.lineWrapping); c.reconfigure(f); c.reconfigure(EditorView.lineWrapping)`）→ 这 4 行无报错，唯一报错是另测的 addToHistory 行。
- 建议：改成"可以直接放；实践里建议把两种配置都包进 Compartment，切换时 reconfigure 成另一个"。

#### [硬错] "替换比提交贵、一到三倍"被同篇表格否定
- 位置：L168-L175（另见 L18、L360）
- 原文：> 普通提交稳定在 0.26 到 0.45 毫秒之间...整份替换在 0.28 到 1.18 毫秒之间，量级是普通提交的一到三倍
- 问题：按表内数字独立计算，20 字符与 209 字符两档的替换/提交比为 0.707 与 0.925 倍，替换反而更快；"一到三倍"只对后两档成立。
- 证据/复现：`node arith.js` →
  ```
  A2 replace/commit ratios: 20: 0.707x | 209: 0.925x | 1129: 2.647x | 4779: 2.506x
  A2 commit min/max: 0.257 0.445
  A2 replace min/max: 0.282 1.178
  ```
- 建议：改为"千字符以上约 2.5 倍；小文档两档与提交相近甚至更快，噪声占主导"。

#### [严谨性] 纯状态路径装饰求值的成因表述不准
- 位置：L130
- 原文：> 实测在纯状态路径里它确实被求值了一次，尽管没有任何东西要绘制。这说明它的求值时机是惰性的：有人读 facet 就求值，而 `state.update` 之后读字段会触发装饰的依赖计算。
- 问题：实测不读取 facet 时 `state.update` 也触发了 `decor.compute`，"有人读才求值"的解释与观测不符（"状态层会求值"的结论仍成立）。
- 证据/复现：`node cm_order.mjs` → `PURE state.update WITHOUT reading facet: ["decor.compute","transactionFilter","decor.compute"]`
- 建议：改成"装饰 facet 的动态依赖在状态更新时即被求值；读取 facet 只是触发点之一"，或说明首次 compute 来自 create。

### 3. 深入前端-低代码-CodeMirror6的history与keymap装配.md
#### [硬错] keymap 合并顺序自相矛盾且与官方源码相反
- 位置：L116-L140（另见 L325-L330）
- 原文：> L120：普通扩展按顺序合并，后加入的排在前面；L84：同一个按键如果在多组里都有绑定，前面的先命中。
- 问题：同篇两处规则相反。官方源码注释明确"specified early or with high priority get checked first"，实测先注册的处理器先命中；L120/L330 的"后加入的排在前面"是错的。
- 证据/复现：`grep -n 'specified early' node_modules/@codemirror/view/dist/index.js && node keydown.mjs` →
  ```
  9291:determine their precedence (the ones specified early or with high
  9292:priority get checked first). When a handler has returned `true`
  [first, second] => FIRST defaultPrevented= true
  [second, first] => SECOND defaultPrevented= true
  [first, Prec.highest(second)] => SECOND defaultPrevented= true
  ```
- 建议：把 L120/L330 改为"先加入的同级绑定先检查；要提前命中用 Prec.highest/high"，并统一 L84 与 L294 的表述。

#### [硬错] Demo 里补全键位排在默认键位之后，却声称"已优先"
- 位置：L272-L294
- 原文：> `completionKeys` 没有包 `Prec.highest`，因为它排在默认键位之前，按顺序已经优先
- 问题：L276 是 `keymap.of([...defaultKeymap, ...historyKeymap])`，L277 才是 `completionKeys`，即补全排在默认键位之后；按正确规则，Enter/Tab 先被默认键位处理，`acceptCompletion` 接不到。
- 证据/复现：`node keydown_article3.mjs` → `extensions: [defaultKeymap, completionKeys] -> Enter hits: (none)` / `doc after Enter: "\nx"`；`grep -n 'key: "Enter"' @codemirror/commands/dist/index.js` → `1762: { key: "Enter", run: insertNewlineAndIndent ... }`
- 建议：把 `completionKeys` 移到默认键位之前，或按 L123-L133 用 `Prec.highest` 包住，并同步改 L294。

#### [硬错] addToHistory: false 不是 CM6 的 dispatch 字段
- 位置：L194-L208（另见 L316、L361、L375）
- 原文：> 如果外部赋值不应该被撤销，可以在事务上标注 `addToHistory: false`
- 问题：CM6 的 `TransactionSpec` 没有 `addToHistory` 字段；正确写法是 `annotations: Transaction.addToHistory.of(false)`。按文章写法编译不过。
- 证据/复现：`tsc --noEmit --strict ... demo_tsc.ts` → `demo_tsc.ts(5,6): error TS2769: ... 'addToHistory' does not exist in type 'TransactionSpec'.`；`grep -n 'Transaction.addToHistory' node_modules/@codemirror/state/dist/index.js` → `2354:Transaction.addToHistory = Annotation.define();`
- 建议：全部改为 `annotations: Transaction.addToHistory.of(false)`，并补 `import { Transaction } from '@codemirror/state'`。

#### [严谨性] 概念版 historyKeymap 与真实导出字面量不一致
- 位置：L92-L102
- 原文：> { key: 'Mod-y', mac: 'Shift-Mod-z', run: redo, preventDefault: true },
- 问题：真实导出是 `mac: "Mod-Shift-z"`，且还含 `Mod-u`、`Alt-u`（mac 为 `Mod-Shift-u`）、`linux: "Ctrl-Shift-z"`。修饰词解析逐段识别，两种 mac 写法归一化后等价，不算运行错误，但"实际导出"的说明不够准确。
- 证据/复现：`grep -n 'const historyKeymap' node_modules/@codemirror/commands/dist/index.js` →
  ```
  569:const historyKeymap = [
  570:    { key: "Mod-z", run: undo, preventDefault: true },
  571:    { key: "Mod-y", mac: "Mod-Shift-z", run: redo, preventDefault: true },
  572:    { linux: "Ctrl-Shift-z", run: redo, preventDefault: true },
  573:    { key: "Mod-u", run: undoSelection, preventDefault: true },
  574:    { key: "Alt-u", mac: "Mod-Shift-u", run: redoSelection, preventDefault: true }
  ```
- 建议：把概念片段 mac 值改为 `Mod-Shift-z`，并列出完整 5 条绑定或明确标注"节选"。

### 4. 深入前端-低代码-Flex对齐的九宫格编码与轴映射.md
#### [硬错] 九宫格段序自相矛盾：正文规则/处理函数与核心映射表相反
- 位置：L36、L63-L76、L89-L112
- 原文：> L101：行方向下，字符串第一段直接进 justifyContent，第二段直接进 alignItems。列方向下，第一段进 alignItems，第二段进 justifyContent。
- 问题：按这条规则重算 L89-L99 表格，9 行里 6 行不符（行、列两个方向都 6/9 不符）；而表格标签与 L76"数组的行对应垂直位置"又对应"第一段=垂直"的相反约定。L109 的 `const [justifyContent, alignItems] = value.split(':')` 同样采用第一段=水平，与表格冲突。这是核心映射，直接影响文章结论。
- 证据/复现：`cd /tmp/b52 && node flexmap.js` →
  ```
  flex-start:center | center,flex-start | flex-start,center BAD | flex-start,center | center,flex-start BAD
  center:flex-start | flex-start,center | center,flex-start BAD | center,flex-start | flex-start,center BAD
  flex-end:center | center,flex-end | flex-end,center BAD | flex-end,center | center,flex-end BAD
  mismatches: row 6 /9, column 6 /9
  ```
- 建议：二选一并全篇统一：若第一段=水平，则重排 L74-L76 与 L89-L99 的 6 行及标签；若第一段=垂直（与表格/L76 一致），则改 L36、L101、L109、L147、L166、L191-L199、L307-L315 的段序。

#### [硬错] Demo 声称四组断言，实际只有三组
- 位置：L299-L325
- 原文：> 下面把轴映射抽成纯函数，并给出四组断言。
- 问题：代码块里只有 L318、L321、L324 三处 `console.log`，没有第四组。
- 证据/复现：`node arith.js` → `A4 demo console.log count = 3 (claim 四组断言)`
- 建议：改成"三组断言"，或补第四组（如 `column + distributed`）并给出期望输出。

#### [存疑] row-reverse / column-reverse 的轴翻转未覆盖
- 位置：L184-L211（另见 L34、L290、L380）
- 原文：> 列方向下，`alignX` 变成 alignItems，`alignY` 变成 justifyContent。
- 问题：只映射 `row`/`column`；`row-reverse`/`column-reverse` 下主轴/交叉轴的视觉正负方向会翻转，"视觉位置保持不变"的结论是否仍成立没有例子也没有测试。缺证据：reverse 方向的映射规则与断言。
- 证据/复现：`grep -n 'reverse' <file>` → 无匹配（API 表 L290 甚至写"只允许 row 与 column"）。
- 建议：补 reverse 两档的映射表与断言，或明确声明只支持 row/column。

#### [严谨性] "分布对齐开关的四种组合"口径不清
- 位置：L262-L269
- 原文：> 覆盖行与列两个方向、九种位置、分布对齐开关的四种组合。
- 问题："四种组合"若指方向×开关是 2×2=4；若按字面与前两个维度并列相乘是 2×9×2=36。读起来像三个维度并列，容易误读。
- 证据/复现：`node -e "console.log(2*9*2, 2*2)"` → `36 4`
- 建议：改成"覆盖 2 个方向 × 9 个位置 × 2 个开关状态，共 36 组（方向与开关的交叉为 4 种）"。

### 5. 深入前端-低代码-NestJS模块装配与数据源CRUD.md
#### [硬错] "多语句查询里连着四条语句"与枚举对不上
- 位置：L130-L140
- 原文：> 多语句查询里连着四条语句，一条建表，一条插入表元数据，一条插入四条列元数据。
- 问题：按"一条插入四条列元数据"是一条多行 INSERT 理解，共 1+1+1=3 条；按四条独立 INSERT 理解，共 1+1+4=6 条。两种读法都不是 4。
- 证据/复现：`node -e "console.log(1+1+1, 1+1+4)"` → `3 6`
- 建议：改为"三条语句：建表、写表元数据、一条多行 INSERT 写四条列元数据"，并同步 L593 的措辞。

#### [硬错] "有一处需要标注"实际列了两处
- 位置：L468-L472
- 原文：> 有一处需要标注。单连接与事务串扰的后果是从数据库连接的串行特性推导的，未做并发实测。另外「元数据标识写死是调试残留」是成因推断，代码里没有提交历史可查。
- 问题：紧接着列出两项不确定证据（事务串扰未实测、成因推断无提交历史），数量词与内容不符。
- 证据/复现：`node -e "console.log(1+1)"` → `2`（两处标注）
- 建议：改为"有两处需要标注"。

#### [硬错] Demo 的 create() 抛普通 Error，绕过了文章自己指定的过滤器
- 位置：L366-L369（另见 L204-L208、L490）
- 原文：> // 抛出而不是返回，让异常层接管 / throw new Error('建表失败: ' + (error as Error).message)
- 问题：L206-L208 明确说过滤器 `@Catch(HttpException)` 只捕框架异常基类，其他异常绕过过滤器、响应结构不同；但"正确写法"的 Demo 在 catch 里抛的是原生 `Error`，正好落入"绕过过滤器"那一类，无法得到 L490 承诺的"响应结构恒定"。
- 证据/复现：`grep -n 'throw new Error\|@Catch(HttpException)\|响应结构恒定' <file>` → `369:throw new Error(...)` / `309:@Catch(HttpException)` / `490:...过滤器捕获全部异常再按类型分流，响应结构恒定`
- 建议：改为 `throw new InternalServerErrorException('建表失败: ' + ...)`，或把过滤器改成捕获全部异常并在内部按 `HttpException` 分流。

#### [存疑] 多处"源码事实"在博客内无法复核
- 位置：L44-L120（另见 L289、L448）
- 原文：> 连接段里五个字段全是字面量，包括账号与密码。 / 五条路由。 / 十个源文件的构成与行数，依据是逐文件读取
- 问题：文章给出字段数、路由数、文件数与行数依据，但未提供对应后端源码路径或片段；本次范围内只能核对内部算术，无法独立复现这些事实。缺证据：后端 10 个源文件及其配置/控制器代码。
- 证据/复现：`grep -nE '五个字段|五条路由|十个源文件' <file>` → `120:...` / `289:...` / `448:...`（均为结论句，无源码引用）
- 建议：补最小必要源码摘录或仓库路径/行号，让"五个字段""五条路由"可复核。

#### [存疑] Demo 只声明注入 Pool，未给出 provider/token 绑定
- 位置：L319-L327
- 原文：> constructor(private readonly pool: Pool) {}
- 问题：Nest 的 DI 需要模块里把 `Pool` 注册为 provider 或用 `@Inject('PG_POOL')` 之类令牌；示例自称"独立实现"却没有模块装配片段，无法确认运行时能拿到连接。缺证据：提供 Pool 的 `@Module({ providers: [...] })` 或 `@Inject` 令牌。
- 证据/复现：`grep -nE '@Module|providers|@Inject|Pool' /tmp/b52/nest_demo.ts` → `3:import { Pool } from 'pg'` / `7:@Injectable()` / `9:constructor(private readonly pool: Pool) {}`
- 建议：补一段模块装配示例，或显式写 `@Inject('PG_POOL')` 并给出 provider 工厂。

#### [严谨性] 未说明 Nest 11 下的 TS 装饰器与模块格式前提
- 位置：L319-L430（全文无相关说明）
- 原文：> 下面这段代码演示正确的写法，参数化查询、显式事务、抛异常、连接池、标识白名单。
- 问题：示例使用 legacy 装饰器与构造函数参数注入，但没提示需要的 `experimentalDecorators`/`emitDecoratorMetadata` 与 CommonJS/ESM 选择。实测 TS 5.9 标准装饰器模式虽能编译，却不产出 `design:paramtypes`，Nest 无法据此注入依赖。
- 证据/复现：`tsc --emitDecoratorMetadata` 与标准装饰器模式分别编译后，`__metadata` 计数 →
  ```
  legacy emit __metadata count: 2
  standard-decorator emit __metadata count: 0
  legacy ctor metadata line: 107: __metadata("design:paramtypes", [pg_1.Pool])
  ```
- 建议：在 Demo 前补运行前提：`experimentalDecorators: true`、`emitDecoratorMetadata: true`，并说明 ESM/NodeNext 下需要显式 `@Inject` 令牌。
