# Batch 55 第一遍检查报告
> 审核范围：14-低代码，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-低代码-属性面板的分层装配与按类型分发.md | 0 | 1 | 2 | 小修 |
| 深入前端-低代码-布局引擎两版演进与节点模型重构.md | 3 | 1 | 2 | 需修 |
| 深入前端-低代码-应用发布的三种形态与域名映射.md | 0 | 3 | 3 | 需修 |
| 深入前端-低代码-引擎层与监听层的职责切分.md | 5 | 1 | 1 | 需修 |
| 深入前端-低代码-扩展装配顺序与优先级仲裁.md | 1 | 2 | 2 | 需修 |

## 逐篇明细

### 1. 深入前端-低代码-属性面板的分层装配与按类型分发.md
#### [存疑] Demo 在渲染体里注册 watch，且无退订
- 位置：L366-L371
- 原文：> `export function BlockSettings({ block, onUpdate }) { const methods = useForm({ values: block }); methods.watch(values => { onUpdate(values) }) }`
- 问题：`watch(callback)` 注册的是订阅，写在渲染体中每次重渲染都会再注册一次，示例没有保存返回值也没有退订。是否真的造成重复写回需 React 运行时确认；本会话 Bash 沙箱不可用，未能跑组件级复现。
- 证据/复现：静态逐行核对 L366-L371 无 `unsubscribe`/`useEffect`；官方 Controller 文档同时提醒 `undefined` 值会让输入 uncontrolled→controlled（WebFetch `https://react-hook-form.com/docs/usecontroller/controller` → "If `field.value` is `undefined` on first render, the input starts out uncontrolled"）。
- 建议：改用 `useWatch` + `useEffect`，或在 `useEffect` 内 `const sub = methods.watch(...); return () => sub.unsubscribe()`。

#### [严谨性] 未区分 `undefined` 与默认值，协议可选字段直接进表单
- 位置：L157-L161、L288-L290
- 原文：> `const methods = useForm({ values: { ...activeBlock } })` / `padding?: [number, number, number, number]`
- 问题：只给 `values`，没有 `defaultValues`；`padding?` 是可选字段，L296 用 `|| [0,0,0,0]` 兜底属于读取侧补救，写入侧 `undefined` 与默认 `0` 的语义没有交代。
- 证据/复现：官方文档明确 "Cannot apply `undefined` to `defaultValue` or `defaultValues`"、"Calling `onChange` with `undefined` is not valid"（同上 WebFetch 输出）。
- 建议：在 `useForm` 里显式 `defaultValues`，把可选字段的缺省值写成协议的一部分。

#### [严谨性] 注册表 Demo 缺组件与回调定义，自定义组件替换契约未写明
- 位置：L354-L381
- 原文：> `const registry: Record<BlockType, ComponentType> = { container: ContainerSetting, text: TextSetting, button: ButtonSetting }` / `export function BlockSettings({ block, onUpdate })`
- 问题：`ContainerSetting`/`TextSetting`/`ButtonSetting`/`onUpdate` 在本片段均未定义或标注类型；`ComponentType` 不带 props 泛型，读者看不出自定义设置组件靠 `FormProvider`/`useFormContext` 取数据这一替换契约。
- 证据/复现：静态核对 L354-L381 无 import 这些组件、无 `onUpdate` 类型声明；全文仅 L183-L188 出现 `FormProvider`。
- 建议：补 `type Props`、`ComponentType<Props>` 并注明"组件不得自行接收 props，一律从 context 读表单实例"。

### 2. 深入前端-低代码-布局引擎两版演进与节点模型重构.md
#### [硬错] "218 行切成六块"实为七行，分项合计 114 而非 218
- 位置：L183-L193
- 原文：> "新增的 218 行按功能切成六块，行号可以直接在第二版文件里对上。"（表内七行：38 / 约15 / 26 / 5 / 4 / 5 / 21）
- 问题：表有 7 行不是 6 块；各行列数独立相加为 114，与声称的 218 差 104。虽然 `218-155=63` 本身正确，但分块表无法支撑该结论。
- 证据/复现：`GET https://api.mathjs.org/v4/?expr=38%2B15%2B26%2B5%2B4%2B5%2B21` → `114`；`...?expr=218%2D155` → `63`。
- 建议：补齐缺失的分项或删掉"按功能切成六块"，改为"下表列出可定位的主要改动段（非穷举）"。

#### [硬错] "core 与 listeners 共 275 行"与逐文件表相加 393 冲突
- 位置：L66、L86、L88（对照本批第 4 篇 L91-L102）
- 原文：> "正式版 65 加 275 行" / "入口 65 行，core 与 listeners 共 275 行" / "virtual-area 121 行、indicator 34 行、scroll 20 行、drag-item 22 行、overlay 13 行"
- 问题：本文自列 core 五文件合计 210；第 4 篇逐文件表列出 listeners 六文件（53/59/30/10/11/20）合计 183，core+listeners=393，不是 275。
- 证据/复现：`...?expr=121%2B34%2B20%2B22%2B13` → `210`；`...?expr=53%2B59%2B30%2B10%2B11%2B20` → `183`；`...?expr=210%2B183` → `393`；`...?expr=65%2B275` → `340`。
- 建议：以逐文件表为准改成"入口 65 行，core 210 行，listeners 183 行"，并同步 L631 总结。

#### [硬错] "课时目录"课堂素材残留
- 位置：L477
- 原文：> "这三份代码所在的课时目录只包含演示与讲解，没有对应的单元测试文件"
- 问题：出现"课时"字样，属课堂/素材残留，应改为仓库目录的客观描述。
- 证据/复现：静态定位 L477 含"课时目录"；全文仅此一处。
- 建议：改成"这三份代码所在目录只包含演示与讲解代码"。

#### [存疑] "delta 改为 0 后指示线偏上"缺少滚动方向前提
- 位置：L430
- 原文：> "把 `const delta = scroller.scrollTop - baseScrollTop` 改成 `const delta = 0`，同样的操作会让指示线随滚动逐渐偏上"
- 问题：`delta=0` 时指示线停在快照时的视口坐标不动；向下滚动内容上移，指示线相对缝隙应是偏下，向上滚动才偏上。方向取决于滚动方向，本文未限定。本会话无法启动浏览器实跑。
- 证据/复现：静态读 L391-L410，`paint` 用 `area.top - delta`，`hit` 用同一差值；缺少指定滚动方向的实测截图或坐标表。
- 建议：明确"向下滚动时偏下、向上滚动时偏上"，或补一组滚动前后的坐标输出。

#### [严谨性] 未交代 `absolute` 与 `fixed` 的定位差异
- 位置：L313-L316、L385-L389
- 原文：> `[data-indicator] { position: absolute; ... }` / `indicator.style.top = (area.top - delta) + 'px'`
- 问题：区域与命中值来自 `getBoundingClientRect`（视口坐标），却用 `position:absolute` 挂到 `document.body`；只有窗口本身不滚动时两者才重合，`fixed` 才与视口坐标严格同源。
- 证据/复现：静态对照 L313-L316 的 `absolute` 与 L350 的 `getBoundingClientRect()` 调用。
- 建议：Demo 改用 `position: fixed`，或说明"窗口不滚动"这一前提并补 `window.scrollY`。

#### [严谨性] "同一個"繁简混用
- 位置：L88
- 原文：> "第二版里那些挤在同一個函数体里的段落"
- 问题："個"为繁体字，与全文简体不一致。
- 证据/复现：静态定位 L88。
- 建议：改为"同一个"。

### 3. 深入前端-低代码-应用发布的三种形态与域名映射.md
#### [存疑] Compose 片段引用了未定义的 `db` 服务
- 位置：L171-L187
- 原文：> `runner` 下 `depends_on: - db`，但 `services` 内只有 `runner` 与 `gateway`
- 问题：按 Compose 规则这会解析失败。本会话 Bash 沙箱不可用，未能跑 `docker compose config`，故按纪律列为存疑而非硬错。
- 证据/复现：静态核对 L171-L187 的 `services:` 键仅 `runner:` 与 `gateway:`；缺证据为 `docker compose -f <file> config` 的报错输出。
- 建议：补一个 `db:` 服务（含 image/volumes）或删掉 `depends_on`。

#### [存疑] 三形态口径与审核要点不一致，缺 SSR 形态
- 位置：L35、L52、L91、L395
- 原文：> "这三个问题对应三种发布形态"（约定路由式 / 自定义域名式 / 容器化独立部署）
- 问题：全文没有静态托管与 SSR 的差异对比，也没有 SSR 形态；需课程原始口径才能定性是不是漏写。
- 证据/复现：静态全文检索无 "SSR"、"静态托管" 字样；缺证据为课程/仓库中三形态的原始定义。
- 建议：若课程原意是静态托管/SSR/独立部署，重写形态二；若原意即本文三分法，在开头声明口径。

#### [存疑] `window.__APP_ID__` 是项目自定义全局，注入来源未交代
- 位置：L144、L258
- 原文：> 前端拦截器拼 `appId: window.__APP_ID__`
- 问题：这是虚构/项目私有全局，不是标准 API；由谁在何时写入（构建宏、HTML 注入、运行时脚本）未说明。
- 证据/复现：静态定位 L137-L146 与 L258；缺证据为仓库中对 `__APP_ID__` 的赋值点。
- 建议：注明是项目约定并给出注入示例，或改成从登录态/配置接口读取。

#### [严谨性] 运行端 TS 片段缺 import 与依赖函数定义
- 位置：L122-L132
- 原文：> `@Get('snapshot') read(@Headers('x-app-id') appId?: string) { ... throw new ForbiddenException(...) }`
- 问题：`Get`/`Headers`/`ForbiddenException` 未 import，`isPublished`/`readSnapshot` 未定义，作为"最小服务"片段不可直接运行。
- 证据/复现：静态核对 L120-L134 无 import 语句与函数实现。
- 建议：补 `import { Get, Headers, ForbiddenException } from '@nestjs/common'` 并标注其余为业务桩。

#### [严谨性] DNS 与证书细节覆盖不足
- 位置：L93-L118、L211-L215、L385-L393
- 原文：> "平台给应用分配一个二级域名 ... 证书通过网关自动签发"
- 问题：审核要点中的 CNAME/A 记录、泛域名解析、HTTPS 证书 SAN 覆盖范围、路径重写均未展开；"证书可以复用"未限定同域名/同 SAN。
- 证据/复现：静态全文检索无 "CNAME"、"A 记录"、"泛域名"、"SAN"、"rewrite" 的实质段落。
- 建议：补一小节说明 DNS 指向网关、泛域名 `*.example.site` 与证书 SAN 的对应关系及 SPA `try_files` 回退。

#### [严谨性] React Router 参考链接名实不符
- 位置：L253、L392
- 原文：> "React Router 路由配置：https://reactrouter.com/start/declarative/routing"
- 问题：正文用的是 `createBrowserRouter([...])`（data router API），链接文档只讲 `<Routes>/<Route>` 声明式配置，未覆盖该 API。
- 证据/复现：WebFetch 该 URL → 标题 "Routing | React Router"，正文示例全为 `<Routes>`，无 `createBrowserRouter`。
- 建议：换成 data-router 路由配置文档，或把示例改成 `<Routes>`。

### 4. 深入前端-低代码-引擎层与监听层的职责切分.md
#### [硬错] "全部十一个文件"与自列表格 12 行不符
- 位置：L87、L91-L102
- 原文：> "扫描覆盖 ... 全部十一个文件"
- 问题：表内 engine 1 + core 5 + listeners 6 = 12 个文件。
- 证据/复现：`GET https://api.mathjs.org/v4/?expr=1%2B5%2B6` → `12`。
- 建议：改为"十二个文件"，并同步 L479 的口径。

#### [硬错] "区域坐标是文档坐标"与同批布局篇的视口坐标结论冲突
- 位置：L520
- 原文：> "命中判定用的坐标是视口坐标，区域坐标是文档坐标，两者的差就是滚动量"
- 问题：本批第 2 篇 L124 明确 `getBoundingClientRect` 返回视口坐标、快照坐标系就是视口坐标系；两处对同一坐标的定义互斥。
- 证据/复现：对照第 2 篇 L124："快照的坐标系是视口坐标系"；第 2 篇 L131：`scrollTop = pageContent.scrollTop - startScrollOffset.y`（增量修正，非文档/视口互减）。
- 建议：改为"快照与命中都用视口坐标，差值只是快照后的滚动增量"。

#### [硬错] "重复调用会覆盖 interactjs 已有行为"与同批布局篇冲突
- 位置：L342
- 原文：> "调用一次即可，重复调用会覆盖 interactjs 上已有行为。"
- 问题：本批第 2 篇 L243 称"每次都会往选择器上重复注册拖拽行为 ... 回调被执行多次"，并明确"没有去重逻辑"。两者不能同时成立。
- 证据/复现：静态对照第 2 篇 L243 原文；缺证据为 interactjs 重复 `draggable()` 的实跑（本会话 Bash 不可用），但文本互斥本身已可定性。
- 建议：统一为其中一种，并补一条重复 `init` 后回调次数的实测。

#### [硬错] 两条 interactjs 参考链接 404
- 位置：L553-L554
- 原文：> `https://interactjs.io/docs/draggable/options` / `https://interactjs.io/docs/dropzone/options`
- 问题：两个 URL 均返回资源不存在；同批第 2 篇 L626 的 `https://interactjs.io/docs/draggable` 才有效。
- 证据/复现：WebFetch 两 URL → `{"type":"NotFoundError","details":["Resource not found."]}`（两次）；WebFetch `/docs/draggable` → 标题 "interact.js - JavaScript drag and drop..."。
- 建议：换成 `https://interactjs.io/docs/draggable` 与 `https://interactjs.io/docs/dropzone`。

#### [硬错] "容器实跑输出"没有对应的执行代码
- 位置：L376-L450
- 原文：> `// 容器实跑输出 // Set A calls: A:start,A:move,A:end,A:drop ... // engine wiring source byte-identical after swap: true`
- 问题：片段只定义 `engineInit`、`slots`、`setA`、`setB`，没有任何一处调用 `engineInit`、触发 `slots.*` 或打印 `core.calls`/`inserts`/`drops`，也没有 `toString()` 比较；输出块是无来源的注释。
- 证据/复现：静态逐行核对 L376-L450：`engineInit` 仅出现在 L396 定义处，`slots` 仅 L394/L397/L402，无调用点。
- 建议：补上驱动代码与真实 `console.log` 输出，或把输出块删掉并改为"预期结果"。

#### [存疑] "容器静态扫描"缺原始输出
- 位置：L42、L87
- 原文：> "我在容器里把三层文件的 import 全部抽出来，结论很干净"
- 问题：文中没有扫描脚本、命令或依赖矩阵原始输出；源码目录也不在审核工作区，无法复核 `core→listeners`、`listeners→engine` 零引用。
- 证据/复现：静态核对 L42/L87 只有结论句；缺证据为 import 扫描命令与输出文件。
- 建议：附一段可复跑脚本与矩阵输出，或改述为"按文中表格统计"。

#### [严谨性] 未覆盖事件模型与监听器清理的审核要点
- 位置：L214-L286、L551-L559
- 原文：> "listeners：六个事件槽位的实现" / 参考文档列有 `EventTarget/addEventListener`
- 问题：全文没有讲事件冒泡/捕获、`EventTarget`+`addEventListener` 与 RxJS `Subject` 的差异，也没有讨论重复 `init` 的内存泄漏与清理路径；参考链接与正文内容不匹配。
- 证据/复现：静态全文检索无 "冒泡"、"捕获"、"Subject"、"内存泄漏" 段落；L342 反而声称会自动覆盖。
- 建议：补一小节说明 interactjs 槽位不是 DOM 监听器、无冒泡链、需显式销毁，并与 `Subject` 多订阅语义对比。

### 5. 深入前端-低代码-扩展装配顺序与优先级仲裁.md
#### [硬错] "二十个顶层扩展/二十个顶层项"与清单 18 项冲突
- 位置：L8、L37、L431（对照 L51-L70、L72）
- 原文：> "一口气塞了二十个顶层扩展" / "归并后是十八项" / "扩展装配里有二十个顶层项"
- 问题：表格序号只到 18，正文也承认 18；"二十"和"十八"在同篇内互斥。
- 证据/复现：静态数 L52-L70 序号 1..18；`GET https://api.mathjs.org/v4/?expr=20%2D18` → `2`。
- 建议：统一改为"十八个顶层扩展，展开后超过二十项"，或补齐缺失的两项。

#### [存疑] "合并时去重或者后者覆盖前者"无依据
- 位置：L225
- 原文：> "同一个默认键映射被装了两次，但因为都在普通优先级，合并时去重或者后者覆盖前者，不会造成功能差异。"
- 问题：官方手册只说"先按优先级排序，再按同优先级内的顺序"，没有去重/覆盖语义；`keymap` facet 未自定义 combine。两个同键绑定是否都执行需运行时确认，本会话无法 npm 实跑。
- 证据/复现：WebFetch `https://codemirror.net/docs/ref/#state.Prec` → "The final ordering of extensions is determined by first sorting by precedence and then by order within each precedence."；缺证据为重复 Escape 绑定触发次数的 node 输出。
- 建议：改成"同优先级按数组顺序依次尝试，先返回 true 者消费事件"，并补一次实跑。

#### [存疑] RegExp 节点扫描输出缺对应执行代码
- 位置：L152-L157、L312-L313（对照 Demo L266-L300）
- 原文：> `RegExp nodes detected: 1` / `node values: ["/foo/g"]`
- 问题：Demo 只构造 keymap 与 Compartment 状态，没有创建带 `/foo/g` 的文档、没有 `syntaxTree().cursor().iterate` 扫描代码；该输出无法由所附代码产生。
- 证据/复现：静态核对 L266-L300 无含 `/foo/g` 的文档、无遍历逻辑；unpkg `@codemirror/lint` 源码 `function linter(source, config = {}) { return [lintConfig.of(...), lintPlugin, lintExtensions]; }` 确为 3 项，但与扫描输出无关。
- 建议：补一段含 `/foo/g` 的文档与遍历打印代码，或把该输出移出"容器实跑输出"块。

#### [严谨性] "把 defaultKeymap 关掉"与装配表自相矛盾
- 位置：L43（对照 L60、L225）
- 原文：> "补全扩展自己带一套快捷键，但装配时把 `defaultKeymap` 关掉了，等于把内置键映射卸掉"
- 问题：表格第 8 项明确仍有 `keymap.of(defaultKeymap)`，L225 也说装了两次；实际关闭的是 `autocompletion({ defaultKeymap: false })` 的内置键位，不是全局默认键映射。
- 证据/复现：静态对照 L43 与 L60/L141-L145/L225。
- 建议：改成"关闭的是 autocompletion 自带的默认键位，外部 `keymap.of(defaultKeymap)` 仍在"。

#### [严谨性] 未覆盖审核要求的装配顺序机制
- 位置：L212-L225、L338-L360
- 原文：> "装配顺序真正影响的四类行为"
- 问题：`sort` 稳定性、同优先级先后、`unshift` vs `push`、`reduce` 组合顺序、插件钩子执行顺序均未实跑或说明；文中只有 Prec 与 facet 两类。
- 证据/复现：静态全文检索无 "sort"、"unshift"、"reduce"、"钩子顺序" 的实跑段落。
- 建议：补一节用最小数组/内置扩展实跑展示这些顺序差异，或声明本文口径只讨论 CodeMirror Prec。
