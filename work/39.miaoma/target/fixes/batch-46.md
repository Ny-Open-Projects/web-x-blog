# Batch 46 修复记录
> 输入报告：batches/batch-46.md
> 修订稿：blog/13-飞书文档/（5 篇）

## 汇总

| 文件 | 报告硬错 | 已修硬错 | 报告存疑 | 已修存疑 | 保留存疑 | 报告严谨性 | 已修严谨性 |
|---|---|---|---|---|---|---|---|
| 1. Yjs的XmlFragment合并与相对位置 | 2 | 2 | 2 | 2 | 0 | 1 | 1 |
| 2. awareness协议与光标头像同步 | 9 | 9 | 0 | 0 | 0 | 1 | 1 |
| 3. core 包不许依赖 React 的约束落地 | 0 | 0 | 3 | 1 | 2 | 1 | 1 |
| 4. mention行内节点的设计与插入链路 | 4 | 4 | 2 | 1 | 1 | 1 | 1 |
| 5. 三类 Spec 的注册与解析 | 2 | 2 | 2 | 2 | 0 | 1 | 1 |
| 合计 | 17 | 17 | 9 | 5 | 3 | 5 | 5 |

说明：报告条目合计 31 条（硬错 17、存疑 9、严谨性 5），全部处理完毕；已修 28、保留 3。3 条保留均为「补不了证据」的存疑项，原文口径未动，缺什么证据在逐条记录里写明。两处存疑按「补证后核实原文口径成立」处理（文件 1 的九字节改为变长口径属改写已计入已修；文件 3 的 ESLint 9.17.0 与文件 5 的收敛结果经本机复现后保留原文）。

## 逐篇处理

### 1. 深入前端-飞书文档-Yjs的XmlFragment合并与相对位置.md

#### 报告 [硬错] Demo 声称取到字符 `a`，实际取到 `f`，示例输出与自身代码不符
- 处理：已修
- 原文位置：L215-L239
- 新稿位置：Demo 代码块与预期输出说明（原 L223、L239）
- 改动：按报告建议把 Demo 初始文本改为 `b-20:abcdefghij`，与正文实验（原始文本 `b-20:abcdefghij`、第 5 位为 `a`）口径统一；预期输出「`abs.index` 是 11、取到 `a`」按原文保留，前后自洽。

#### 报告 [硬错] 「相对位置只在同一个文档内有效、文档重建后旧对象无法解析」与 Yjs 语义相反
- 处理：已修
- 原文位置：L181-L189、L314-L317
- 新稿位置：「相对位置也会失效」一节、题目 2 追问两条
- 改动：「第二种」改写为实例被替换（旧对象持有实例引用不可靠，应存编码字节在新文档解码）；「第三种」改写为「编码字节可迁移，目标文档已同步相同 struct 即可解析，缺 struct 或类型被删才返回 null」；表格「跨文档 | 无法解析」行同步改为「目标文档缺对应 struct」；两条追问答案同步改写。

#### 报告 [存疑] 「编码只有九字节」是固定值，实测为变长 4~8 字节
- 处理：已修
- 原文位置：L9、L135-L139、L305、L343、L365
- 新稿位置：纲要、正文、表格、追问、总结共五处
- 改动：全部改为「变长字节，长度随 clientID 与偏移的 varint 位数变化，实测只有几个字节」；表格行「相对位置编码字节 | 9」改为「变长，实测数个字节」。

#### 报告 [存疑] 「文档总更新字节 6655」缺原始夹具无法复核
- 处理：已修
- 原文位置：L143
- 新稿位置：已删除该表格行
- 改动：按报告建议删除「文档总更新字节 | 6655」行；其余四行指标保留。
- 缺什么证据：文章未给出 50 块文档的元素名、属性、文本长度与插入块结构，无原始脚本与块结构，无法复算 6655。

#### 报告 [严谨性] 把 `Y.XmlHook` 列为 XmlFragment 的常规子节点，与公开 API 不符
- 处理：已修
- 原文位置：L25-L27
- 新稿位置：L27
- 改动：改为「常规子节点有两种：XmlElement 与 XmlText；XmlHook 属内部实现类型，序列化结果不面向业务，业务不使用」。

### 2. 深入前端-飞书文档-awareness协议与光标头像同步.md

#### 报告 [硬错] `renderCursor` 不是 Tiptap CollaborationCursor 的配置项
- 处理：已修
- 原文位置：L10（纲要）、L141-L148、L157、L201、L324、L540
- 新稿位置：纲要「前端接线」、前端接线代码块与四条说明、正文两处、API 表行、总结「三件套」
- 改动：全部改为 `render: renderAvatarCursor` / `render`；代码块内 `CollaborationCursor.configure` 一并更名为 `CollaborationCaret.configure`，与下方参考表更名后的 caret 包一致。

#### 报告 [硬错] API 表中的 `modify` 是伪 API
- 处理：已修
- 原文位置：L251-L255、L318
- 新稿位置：「修改自身状态」条目与 API 表行
- 改动：改为「用 `setLocalState` 或 `setLocalStateField` 写入」；API 表行 `modify` 改为 `setLocalStateField` / `setLocalState`。

#### 报告 [硬错] 「user 只支持两个字段：name 与 color」与官方 API 冲突
- 处理：已修
- 原文位置：L109-L116、L538
- 新稿位置：「状态里存什么」正文与总结「状态字段」
- 改动：改为「默认渲染只读取 `name` 与 `color`；`user` 本身可携带任意字段（例如 `avatar`），自定义渲染可用」。

#### 报告 [硬错] 「连接断开协议自带清理，不需要业务代码」是错的，且与本篇服务端代码自相矛盾
- 处理：已修
- 原文位置：L87-L92
- 新稿位置：「协议解决了什么」第二条
- 改动：改为「协议定义两种清理语义：离开前主动广播 `null` 状态；状态超过 30 秒（`outdatedTimeout`）未刷新被移除；WebSocket 断开协议感知不到，需在断开处显式调用 `removeAwarenessStates` 并广播」，并补上 30 秒这个数字。

#### 报告 [硬错] clientID 被说成「每个连接建立时随机生成」，实际来自 Y.Doc
- 处理：已修
- 原文位置：L89、L120-L126、L325、L539
- 新稿位置：「状态的归属」一条、`clientID 的语义` 小节、API 表行、总结「clientID」
- 改动：改为「clientID 来自 Y.Doc，Doc 创建时随机生成、生命周期内稳定，awareness 复用 `doc.clientID`」；刷新变号解释为「重建了 Y.Doc」；纲要与 API 表同步修正。

#### 报告 [硬错] 「冲突处理：后写覆盖」漏掉 clock 判据
- 处理：已修
- 原文位置：L69-L75
- 新稿位置：两条通道对比表「冲突处理」行
- 改动：改为「按 clientID 归属、按递增 clock 覆盖，旧 clock 被忽略」。

#### 报告 [硬错] 参考链接 `github.com/yjs/y-protocols/blob/master/awareness.js` 为 404
- 处理：已修
- 原文位置：L508
- 新稿位置：「标准 API」表
- 改动：链接更新为 `https://github.com/yjs/y-protocols/blob/master/src/awareness.js`。

#### 报告 [硬错] 参考链接 `https://docs.yjs.dev/tools/devtools` 为 404
- 处理：已修
- 原文位置：L528
- 新稿位置：「验证工具链」表
- 改动：按报告建议删除该行；未能确认当前有效的 Yjs DevTools 官方地址，故不替换只删除。

#### 报告 [硬错] 「最小可跑」服务端 Demo 含未定义符号
- 处理：已修
- 原文位置：L379-L388
- 新稿位置：Demo 第三段代码块
- 改动：补 `import { Awareness, encodeAwarenessUpdate, removeAwarenessStates } from 'y-protocols/awareness'`；给出 `sendFullAwarenessState` 实现（`encodeAwarenessUpdate(awareness, [...awareness.getStates().keys()])` 后 `conn.send`）；`Connection` 换成自带的 `CollabConnection` 最小接口，代码块数不变。

#### 报告 [严谨性] `@tiptap/extension-collaboration-cursor` 文档链接跳转到改名后的 CollaborationCaret 页
- 处理：已修
- 原文位置：L519
- 新稿位置：「第三方库」表
- 改动：包名与链接改为 `@tiptap/extension-collaboration-caret` / `https://tiptap.dev/docs/editor/extensions/functionality/collaboration-caret`。

### 3. 深入前端-飞书文档-core 包不许依赖 React 的约束落地.md

#### 报告 [存疑] 全部扫描数字（119/632/75/70/39 等）缺仓库快照无法复核
- 处理：保留
- 原文位置：L7、L29-L34、L117、L192、L210
- 新稿位置：同位置（未改）
- 改动：无。篇内数字互相自洽，报告亦未发现合计矛盾；按「补不了证据保留原文」处理。
- 缺什么证据：脱敏仓库快照（packages/core 等源码）或扫描脚本加原始 stdout；工作区只有转写稿与 blog，无对应源码。

#### 报告 [存疑] ESLint 版本 9.17.0 无法在本环境确认，规则行为已复现
- 处理：已修（补证核实，原文口径成立，正文未改）
- 原文位置：L7、L117、L119-L123
- 新稿位置：同位置
- 改动：本机安装 `eslint@9.17.0`（`npm install eslint@9.17.0`，`eslint --version` → `v9.17.0`），按文中规则与三夹具复跑：bad → exit 1 且报错含「core must stay framework free」；pattern（`import 'react/jsx-runtime'`）→ exit 1 且被 pattern 命中；good → exit 0。三条结果与文中表格完全一致，9.17.0 版本声明保留。
- 补证依据：上述本机复现记录（/tmp/b46fix）。

#### 报告 [存疑] 「react 类型引用是否泄漏到产物」缺产物扫描证据
- 处理：保留
- 原文位置：L82、L143-L145、L238
- 新稿位置：同位置（未改）
- 改动：无。文章在这三个检查点上只给出建议动作，未断言扫描结果，无结论可改；按「补不了证据保留原文」处理。
- 缺什么证据：tsup 构建产物与 `build/**/*.d.ts` 中 react import 的检索输出（`npm ls react`、`grep -R "from 'react'" packages/core/build`）。

#### 报告 [严谨性] 扫描正则与 forbidden 集合漏掉副作用式 `import 'react'`
- 处理：已修
- 原文位置：L25、L164-L192
- 新稿位置：「源码层的证据」首段、Demo 脚本、Demo 之后的说明段
- 改动：正则改为 `/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g`（新增副作用 `import 'x'` 分支）；`forbidden` 集合改为 `isForbidden` 前缀判断（`react`/`react/`、`react-dom`/`react-dom/`）；说明段「做精确匹配」改为「做前缀匹配」并补「副作用式 import 也会被抓到」。新正则与前缀判断经 Node 实测：`import 'react'`、`from 'react/jsx-runtime'`、`import('react-dom/client')` 均命中，`react-icons`、`@floating-ui/react`、`prosemirror-model` 均放行。

#### 残留清理（额外优化，报告未点名）
- 处理：已修
- 原文位置：L5、L135
- 新稿位置：纲要首段、「依赖方向的代价」一节
- 改动：删除「已经有文章讲过…」「存量分层篇讲过这些职责，这里只强调一点」两处跨篇指引语，改写为就地陈述；技术点与数字未变。

### 4. 深入前端-飞书文档-mention行内节点的设计与插入链路.md

#### 报告 [硬错] 「控制器单例、候选列表共享」与官方用法和本篇 L73 自相矛盾
- 处理：已修
- 原文位置：L8（纲要）、L30（mermaid）、L77-L83、L100、L251、L261、L275、L288、L410-L438（题目二整节）、L508
- 新稿位置：同名各处
- 改动：删除「单例共享候选」论断，改为「每个触发字符各渲染一个 SuggestionMenuController、各自提供 getItems，候选隔离靠控制器与候选源配对，列表收敛靠 filterItems 按 query 过滤」；`filterItems` 表述改为「第一参数是候选数组、第二参数是 query，负责按已输入内容收敛」，不再说它负责「按触发字符切分」；核心难点、解决方案、深度、API 表（「全局单例」→「每个触发字符一个实例」）、题目二整节（标题、答案、机制串联、追问、易错）与总结条目同步改写；mermaid 节点「suggestionMenuController 单例」改为「SuggestionMenuController 命中触发字符」。正文 L73「项目里同时注册了多个，各自的候选源不同」与官方用法一致，保留。

#### 报告 [硬错] 参考链接 `https://tiptap.dev/docs/editor/extensions/functionality/suggestion` 为 404
- 处理：已修
- 原文位置：L488
- 新稿位置：「第三方库」表
- 改动：换为当前有效地址 `https://tiptap.dev/docs/editor/api/utilities/suggestion`（Suggestion utility，经 WebFetch 确认存在且标注源码 packages/suggestion/）。

#### 报告 [硬错] `https://prosemirror.net/docs/ref/#devtools` 锚点名实不符
- 处理：已修
- 原文位置：L496
- 新稿位置：「验证工具链」表
- 改动：换为真实存在的 DevTools 项目地址 `https://github.com/d4rkr00t/prosemirror-dev-tools`（npm 包 `prosemirror-dev-tools` v4.3.0 的 repository 地址，经 npm registry 确认）。

#### 报告 [硬错] 「最小可跑」Demo 含未定义变量与伪包名，无法运行
- 处理：已修
- 原文位置：L304-L308、L360-L365
- 新稿位置：Demo 引言、第一段 import、「运行说明」小节（改名「阅读说明」）
- 改动：引言改为显式标注「类型 `DocEditor`、`MentionPage`、`DocJson` 与辅助 `createEditor`、`defaultBlocks`、`collectNodes` 均为项目内定义，此处省略实现，整段按伪代码节选阅读」；裸包名 `'core'` 改为 `'@acme/core'`（与本批篇 3 口径一致）；「运行说明」改名「阅读说明」，删除不可兑现的「确认 toEdges 输出非空」等运行承诺。代码块数不变。

#### 报告 [存疑] 服务端从 `attrs.id` 取 mention id 的 JSON 结构缺 `xmlToJson` 定义
- 处理：保留
- 原文位置：L224-L243、L354-L357
- 新稿位置：同位置（未改）
- 改动：无。`xmlToJson` 与 `collectNodes` 是项目内函数，文章未给实现与真实输出样例，无法确定字段名是 `attrs` 还是 `props`；按「补不了证据保留原文」处理。
- 缺什么证据：两个函数的实现或一次真实解析输出样例（BlockNote 公开 JSON 的 inline content 形状为 `{ type, props }`，与文中 `attrs` 存在出入）。

#### 报告 [存疑] 「type 未注册会抛『节点类型不存在』」缺实证
- 处理：已修
- 原文位置：L179、L362
- 新稿位置：插入链路第三步、「阅读说明」第 1 条
- 改动：去掉无法实证的具体报错文案「节点类型不存在」，改为「这一步会直接抛错，因为 schema 里找不到 `mention` 这个节点类型」/「插入会因类型未注册而失败」。「失败是抛错、不是静默降级」的断言保留（ProseMirror 对 schema 外类型插入必然抛错）。
- 缺什么证据：未注册 type 时 `insertInlineContent` 的真实报错栈或测试输出；如有，可再补回精确文案。

#### 报告 [严谨性] 「`group: 'inline'` 让节点只能出现在段落这类块的内容里」表述不准确
- 处理：已修
- 原文位置：L386
- 新稿位置：题目一答案①
- 改动：按报告建议改为「`inline: true` 加 `group: 'inline'` 使 mention 归入行内分组；它能否出现取决于父节点的 `content` 表达式（如段落声明的 `inline*`）」。

### 5. 深入前端-飞书文档-三类 Spec 的注册与解析.md

#### 报告 [硬错] 参考文档三条 Tiptap 旧版 API 链接全部 404
- 处理：已修
- 原文位置：L446-L448
- 新稿位置：「参考文档」前三条
- 改动：换为现行地址 `https://tiptap.dev/docs/editor/api/editor`、`…/extensions/custom-extensions/create-new/node`、`…/extensions/custom-extensions/create-new/mark`，三者均经 WebFetch 确认存在（Editor Class / Node API / Mark API）。

#### 报告 [硬错] 残留跨节跳转语「下一节要接着讲」「会再碰」
- 处理：已修
- 原文位置：L179、L364
- 新稿位置：「装配阶段」末段、Demo 说明段
- 改动：L179 删除「这一点在讨论块命令原子性时会再碰」，句子止于「撤销语义交给 Yjs」；L364 改为「这正是注册表键类型收敛的入口，展开见下面难点二」，指向本篇真实存在的难点二。

#### 报告 [存疑] 「Node 20.20.2 + Tiptap 2.27.3、nodes/marks 收敛结果」无法复核
- 处理：已修（补证核实，原文口径成立，正文未改）
- 原文位置：L138
- 新稿位置：同位置
- 改动：本机安装 `@tiptap/core@2.27.3`，按文中「精简复刻」口径写最小脚本（doc、text、blockContainer、callout、mention 五个 Node 加 highlight Mark，`getSchema` 收敛）复跑，输出 `nodes: doc,text,blockContainer,callout,mention`、`marks: highlight`、`callout content: "inline*"`、`group: blockContent`、`tone default: info`，与文中清单与默认值逐项一致。
- 补证依据：上述本机复现记录（/tmp/b46fix）。

#### 报告 [存疑] 大量「节选自 … Lxx-Lyy」行号与 NamesMatch 报错缺源码/输出
- 处理：已修（行号部分）
- 原文位置：L14、L37、L56、L98、L120、L129、L145、L171、L201、L230、L263、L285 共 12 处「节选自 … Lxx-Lyy」；L370 NamesMatch 报错叙述
- 新稿位置：12 处注释改为「// 节选自 <文件路径>」（不带精确行号）；L370 按原文保留
- 改动：按报告建议摘除无法核对的精确行号，文件路径与节选内容全部保留；L370「容器里的类型取证…确实报出 `Type ... is not assignable to type 'never'`」保留原文，`never` 报错本身是 NamesMatch 条件类型的标准 TS 诊断，但完整诊断文本无法复现。
- 缺什么证据：脱敏源码片段对应的仓库版本/commit 与 `tsc` 对不匹配样例的原始完整输出。

#### 报告 [严谨性] 纲要称「行内 Spec 产出行内原子节点」，正文却表明存在非原子形态
- 处理：已修
- 原文位置：L5
- 新稿位置：纲要首段
- 改动：改为「行内 Spec 产出行内节点（`none` 形态为原子、`styled` 形态可展开）」。

#### 残留清理（额外优化，报告未点名）
- 处理：已修
- 原文位置：L7
- 新稿位置：纲要第二段
- 改动：删除「属性默认值与类型推导留给另一篇，块命令的撤销边界与嵌套列表归一化也各有专篇」的跨篇指路语，改为「不在本文展开」；关注点清单未变。

## 自检

- 5 篇修订稿与原文逐段比对：代码围栏数逐一相等（14/18/10/24/28 对 14/18/10/24/28），报告未点名的技术点、数字、表格、mermaid 未动；两篇无 front-matter，H1 与标题一致。
- 质检：`python3 ai/scripts/miaoma39_verifyfix.py 46`（结果见回报）。
