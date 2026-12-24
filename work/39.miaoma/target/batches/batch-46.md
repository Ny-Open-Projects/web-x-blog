# Batch 46 第一遍检查报告
> 审核范围：13-飞书文档，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-飞书文档-Yjs的XmlFragment合并与相对位置.md | 2 | 2 | 1 | 需修 |
| 深入前端-飞书文档-awareness协议与光标头像同步.md | 9 | 0 | 1 | 需修 |
| 深入前端-飞书文档-core 包不许依赖 React 的约束落地.md | 0 | 3 | 1 | 小修 |
| 深入前端-飞书文档-mention行内节点的设计与插入链路.md | 4 | 2 | 1 | 需修 |
| 深入前端-飞书文档-三类 Spec 的注册与解析.md | 2 | 2 | 1 | 小修 |

## 逐篇明细

### 1. 深入前端-飞书文档-Yjs的XmlFragment合并与相对位置.md

#### [硬错] Demo 声称取到字符 `a`，实际取到 `f`，示例输出与自身代码不符
- 位置：L215-L239
- 原文：> `fa.insert(0, [new Y.XmlText('abcdefghij')])` … `console.log(text, abs.index, text[abs.index])`；「预期输出里，`abs.index` 是 11，取到的字符是原来的 `a`。」
- 问题：正文实验（L107-L111）的原始文本是带块 ID 前缀的 `b-20:abcdefghij`，其第 5 位是 `a`，合并后推到 11；Demo 的初始文本去掉了前缀，写成 `abcdefghij`，第 5 位是 `f`，合并后 11 位仍是 `f`。Demo 无法产出正文声称的字符，前后自相矛盾。
- 证据/复现：`cd /tmp/b46 && node final-tests.cjs` → `DEMO text= XYZ123abcdefghij abs.index= 11 text[abs.index]= "f" encBytes= 8`
- 建议：把 Demo 初始文本改为 `b-20:abcdefghij`，或把结论改成「index=11 且仍指向原锚点字符 `f`」，两处口径统一。

#### [硬错] 「相对位置只在同一个文档内有效、文档重建后旧对象无法解析」与 Yjs 语义相反
- 位置：L181-L189、L314-L317
- 原文：> 「相对位置只在同一个文档内有效，不能从一个文档搬到另一个文档」；「问：文档从快照重建后旧位置还能用吗？答：不能，实例换了」；表格「跨文档 | 无法解析 | 存业务坐标，进文档再转」
- 问题：相对位置以 clientID + clock 标识类型与 item，`createAbsolutePositionFromRelativePosition(rel, doc)` 可在**另一个** Doc 上按 ID 解析；官方文档专设「Send relative position to a remote client」示例。把相对位置说成「绑定 JS 实例、跨文档失效」是错的，还派生出错误的追问答案与表格行。类型被删返回 null 那条（L185）实测正确，不在此列。
- 证据/复现：`cd /tmp/b46 && node y-crossdoc.cjs` → `cross-doc resolved: { index: 5, assoc: 0, isOtherType: true }`；WebFetch `https://docs.yjs.dev/api/relative-positions` → 含 “Send relative position to a remote client (Uint8Array)”
- 建议：改为「相对位置编码字节可迁移，在已同步相同 struct ID 的 Doc 上均可解析；仅当目标 Doc 缺对应 struct 或类型被删时返回 null」；同步修订 L187-L189 表格与 L316-L317。

#### [存疑] 「编码只有九字节」是固定值，实测为变长 4~8 字节
- 位置：L9、L135-L139、L305、L343、L365
- 原文：> 「编码后的相对位置只有 9 字节」；表格「相对位置编码字节 | 9」；「长度基本固定，实测九字节」
- 问题：`writeRelativePosition` = 1 字节 tag + writeID(client varuint + clock varuint) + assoc varint，长度随 clientID/clock 变化。同一 Demo 实测 8 字节，不同 clientID 得到 4~8 字节。缺容器当时 doc 的 clientID/clock 才能定性其 9 字节是否成立；作为「固定九字节」的普遍结论不成立。
- 证据/复现：`cd /tmp/b46 && node y-encode.cjs` → `clientID 1 enc bytes 4` … `clientID 4294967295 enc bytes 8`；`node final-tests.cjs` → `encBytes= 8`
- 建议：改成「编码为变长，随 clientID/clock 的 varint 长度变化，本例 N 字节」，并给出可复现前提。

#### [存疑] 「文档总更新字节 6655」缺原始夹具无法复核
- 位置：L143
- 原文：> 「文档总更新字节 | 6655」
- 问题：文章未给出 50 块文档的元素名、属性、文本长度与插入块结构。按 L53-L68 描述做最小复刻（50 段、每段 15 字、头部各插 10 块）得到 2684~3650 字节，与 6655 不符。缺容器原始脚本与块结构才能定性。
- 证据/复现：`cd /tmp/b46 && node y-encode.cjs` → `50 blocks update bytes 2684`；`node y-merge50.cjs` → `a(after)= 3650`
- 建议：补上测字节数的完整夹具（元素/属性/文本/插入内容），或删除该数字。

#### [严谨性] 把 `Y.XmlHook` 列为 XmlFragment 的常规子节点，与公开 API 不符
- 位置：L25-L27
- 原文：> 「每个节点有三种可能：`Y.XmlElement`、`Y.XmlText`、`Y.XmlHook`」
- 问题：官方 `yxmlFragment.insert` 签名只接受 `Array<Y.XmlElement | Y.XmlText>`；`Y.XmlHook` 虽被导出且可插入，但序列化为 `[object Object]`，属内部类型，不是面向业务的第三种块形态。
- 证据/复现：WebFetch `https://docs.yjs.dev/api/shared-types/y.xmlfragment` → `insert(index, content: Array<Y.XmlElement | Y.XmlText>)`；`node -e "...f.insert(0,[new Y.XmlHook('h')]);f.toString()"` → `[object Object]`
- 建议：改成「常规子节点是 XmlElement 与 XmlText；XmlHook 属内部实现，业务不使用」。

### 2. 深入前端-飞书文档-awareness协议与光标头像同步.md

#### [硬错] `renderCursor` 不是 Tiptap CollaborationCursor 的配置项
- 位置：L141-L148、L157、L201、L324、L540
- 原文：> `CollaborationCursor.configure({ provider, user: {…}, renderCursor: renderAvatarCursor })`；「`renderCursor` 决定光标长什么样」
- 问题：v2 `@tiptap/extension-collaboration-cursor` 的 `addOptions()` 返回 `provider / user / render / selectionRender / onUpdate`，没有 `renderCursor`；现行 `@tiptap/extension-collaboration-caret` 同样用 `render`。照抄示例该配置被忽略，自定义光标不生效。纲要、正文、API 表、总结四处均错。
- 证据/复现：WebFetch `https://raw.githubusercontent.com/ueberdosis/tiptap/v2.26.2/packages/extension-collaboration-cursor/src/collaboration-cursor.ts` → `addOptions() { return { provider: null, user: {...}, render: user => {...}, selectionRender: ..., onUpdate: ... } }`
- 建议：全部改为 `render: renderAvatarCursor`，并同步更新链接与包名。

#### [硬错] API 表中的 `modify` 是伪 API
- 位置：L251-L255、L318
- 原文：> 「这类状态用修改接口写入，不能直接改内部表」；表格「`modify` | y-protocols | 修改自身状态 | 不直接改内部表」
- 问题：`y-protocols/awareness` 没有名为 `modify` 的导出或实例方法。修改自身状态用 `setLocalState` / `setLocalStateField`；`modifyAwarenessUpdate` 是改写 update 的独立函数，语义完全不同。
- 证据/复现：`cd /tmp/b46 && node -e "const a=require('y-protocols/awareness');console.log(Object.keys(a));console.log(Object.getOwnPropertyNames(a.Awareness.prototype))"` → `Awareness,applyAwarenessUpdate,encodeAwarenessUpdate,modifyAwarenessUpdate,outdatedTimeout,removeAwarenessStates` / `constructor,destroy,getLocalState,setLocalState,setLocalStateField,getStates`
- 建议：把 API 行改为 `setLocalStateField / setLocalState`，另说明 `modifyAwarenessUpdate` 用于服务端改写 update。

#### [硬错] 「user 只支持两个字段：name 与 color」与官方 API 冲突
- 位置：L109-L116、L538
- 原文：> 「`user` 只支持两个字段：`name` 与 `color`」；总结「user 只有名字与颜色」
- 问题：官方文档明确 user “assumes to have a name and a color, but can be used with any attribute”，`updateUser` 示例还带 `avatar`。自定义字段是受支持能力，不是上限。
- 证据/复现：WebFetch `https://tiptap.dev/docs/editor/extensions/functionality/collaboration-caret` → `updateUser({ name, color, avatar })`；同上 raw 源码注释 → “feel free to add properties to this object as needed”
- 建议：改为「默认渲染只读取 name 与 color，user 可携带任意字段，例如 avatar」。

#### [硬错] 「连接断开协议自带清理，不需要业务代码」是错的，且与本篇服务端代码自相矛盾
- 位置：L87-L92（对照 L247-L255、L383-L387）
- 原文：> 「连接断开时，协议会把该 clientID 的状态移除并广播。不需要业务代码写「用户离开时清理」，协议自带。」
- 问题：`Awareness` 按 30s `outdatedTimeout` 心跳超时清理陈旧 client，不感知 WebSocket 断开；断开前需主动广播 `state:null`，断线即时移除要由服务端/客户端显式调用 `removeAwarenessStates`（本篇 L386 自己就这么写）。L91 与 L255「移除离开者…漏了就会残留」直接冲突。
- 证据/复现：`Grep outdatedTimeout /tmp/b46/node_modules/y-protocols/awareness.js` → `13:export const outdatedTimeout = 30000` / `75:removeAwarenessStates(this, remove, 'timeout')`；WebFetch 仓库 README → “Before a client disconnects, it should propagate a `null` state … a client whose state has not been refreshed for 30 seconds is dropped locally”
- 建议：删掉「不需要业务代码、协议自带」，改为「协议定义 null 状态与 30s 超时语义；WebSocket 断开需显式 removeAwarenessStates 才能秒级消失」，并补上 30s 这个数字。

#### [硬错] clientID 被说成「每个连接建立时随机生成」，实际来自 Y.Doc
- 位置：L120-L126
- 原文：> 「每个连接在建立时拿到一个随机生成的 clientID……刷新页面后 clientID 会变。」
- 问题：`Awareness.clientID = doc.clientID`；同一 Y.Doc 重连不会换 clientID。刷新页面变号是因为新建了 Doc，不是「连接建立时生成」。这条错误直接支撑头像列表 key 的设计说明。
- 证据/复现：`Read /tmp/b46/node_modules/y-protocols/awareness.js` → `49: this.clientID = doc.clientID`；WebFetch 仓库 README → `clientID: number Unique identifier of this client (mirrors doc.clientID)`
- 建议：改成「clientID 来自 Y.Doc，随机且在 Doc 生命周期内稳定；同一用户多窗口通常因多个 Doc 而不同」。

#### [硬错] 「冲突处理：后写覆盖」漏掉 clock 判据
- 位置：L69-L75
- 原文：> `messageAwareness` … 冲突处理 | 后写覆盖，按 clientID 归属
- 问题：协议按每个 clientID 的递增 `clock` 判定，只有更新时钟的状态才覆盖，旧 clock 的消息被忽略。「后写覆盖」只在本地 clock 递增且同一 clientID 内近似成立，按到达顺序的「后写」并不成立。
- 证据/复现：`Read /tmp/b46/node_modules/y-protocols/awareness.js:26-31` → “applied if the known state of that client is older than the new state (`clock < newClock`)”
- 建议：表格改为「按 clientID 归属、按 clock 覆盖；旧 clock 被忽略」。

#### [硬错] 参考链接 `github.com/yjs/y-protocols/blob/master/awareness.js` 为 404
- 位置：L508
- 原文：> `[y-protocols · API](https://github.com/yjs/y-protocols/blob/master/awareness.js)`
- 问题：该文件已不在仓库根目录（现为 `src/awareness.js`，导入路径 `@y/protocols/awareness`），链接返回 404。
- 证据/复现：WebFetch 该 URL → `404: Not Found`；WebFetch `https://github.com/yjs/y-protocols` → 顶层仅 `src`，模块为 `@y/protocols/awareness`
- 建议：更新为 `https://github.com/yjs/y-protocols/blob/master/src/awareness.js`。

#### [硬错] 参考链接 `https://docs.yjs.dev/tools/devtools` 为 404
- 位置：L528
- 原文：> `[Yjs · DevTools](https://docs.yjs.dev/tools/devtools)`
- 问题：页面不存在，返回 “Page not found | Yjs Docs”。
- 证据/复现：WebFetch 该 URL → `标题: Page not found | Yjs Docs`，正文 “The page you're looking for doesn't exist.”
- 建议：删除该链接或换成当前有效的 DevTools 地址。

#### [硬错] 「最小可跑」服务端 Demo 含未定义符号
- 位置：L379-L388
- 原文：> `const onConnection = (conn: Connection, awareness: Awareness) => { … sendFullAwarenessState(conn, awareness); … removeAwarenessStates(awareness, [conn.clientId], 'disconnect'); }`
- 问题：`Connection`、`Awareness`、`sendFullAwarenessState`、`removeAwarenessStates` 均无 import 或定义；`sendFullAwarenessState` 全文仅两处调用，没有实现。
- 证据/复现：Grep `sendFullAwarenessState` → 仅 L265、L383 两处调用，无定义；`removeAwarenessStates` 仅 L386、L510 出现，无 import
- 建议：补 `import { Awareness, removeAwarenessStates } from 'y-protocols/awareness'`、给出 `sendFullAwarenessState` 实现（可用 `encodeAwarenessUpdate(awareness, [...awareness.getStates().keys()])`），或去掉「最小可跑」措辞。

#### [严谨性] `@tiptap/extension-collaboration-cursor` 文档链接跳转到改名后的 CollaborationCaret 页
- 位置：L519
- 原文：> `[Tiptap · Collaboration Cursor](https://tiptap.dev/docs/editor/extensions/functionality/collaboration-cursor)`
- 问题：URL 能打开但重定向到 `/collaboration-caret`，标题为 “CollaborationCaret extension”，安装名变为 `@tiptap/extension-collaboration-caret`。链接名实不符，且与正文沿用的旧包名/旧配置项一起放大上面的错误。
- 证据/复现：WebFetch 该 URL → `标题: CollaborationCaret extension`，`npm install @tiptap/extension-collaboration-caret`
- 建议：更新链接与包名为 caret 版，并同步把 `renderCursor` 改为 `render`。

### 3. 深入前端-飞书文档-core 包不许依赖 React 的约束落地.md
#### [存疑] 全部扫描数字（119/632/75/70/39 等）缺仓库快照无法复核
- 位置：L7、L29-L34、L117、L192、L210
- 原文：> 「core | 119 | 632 | 0 | 39」「react | 99 | 537 | 75 | 14」「shadcn | 38 | 181 | 36 | 24」「在仓库快照上跑，输出是一百一十九个文件、零条违规」
- 问题：数字用 acme 脱敏且来自「容器本地盘」，工作区没有对应源码，无法独立验证文件数、说明符数、React 运行时导入数与跨包边数（react→core 70、shadcn→core 24 等）。缺证据：脱敏仓库快照或扫描脚本 + 原始输出。注：篇内数字互相自洽（L36/L210 与表格一致），未发现合计矛盾。
- 证据/复现：Glob `work/source/39.妙码学院-大前端架构师训练营/**` → 仅 audio/video 转写稿与 blog，无 packages/core 源码
- 建议：附扫描脚本与原始 stdout，或标注数字来源可复现的命令。

#### [存疑] ESLint 版本 9.17.0 无法在本环境确认，规则行为已复现
- 位置：L7、L117、L119-L123
- 原文：> 「用 ESLint 9.17.0 各跑一次，退出码与报错如下」；bad=1 / pattern=1 / good=0
- 问题：本机可安装到的是 9.39.4，三条夹具的退出码与报错文案与文中表格一致，规则本身可用；但 9.17.0 这个具体版本无法在此环境验证。缺证据：9.17.0 的安装/执行记录。
- 证据/复现：`cd /tmp/b46 && node_modules/.bin/eslint --version` → `v9.39.4`；`eslint fixtures/core/bad.mjs` → `EXIT=1` 且 `core must stay framework free`；`pattern.mjs` → `PATTERN_EXIT=1`；`good.mjs` → `GOOD_EXIT=0`
- 建议：写成「ESLint 9（实测 9.39.4）」或补 9.17.0 的运行记录。

#### [存疑] 「react 类型引用是否泄漏到产物」缺产物扫描证据
- 位置：L82、L143-L145、L238
- 原文：> 「能否把 React 打进产物取决于打包器对 dependencies 的默认处理」「做一次依赖树审计与产物扫描，专门对付间接依赖」
- 问题：文章把产物扫描列为「检查清单」的建议动作，没有给出实际扫描结果或 `.d.ts` 抽样，因此在该检查点上无法定性。缺证据：tsup 构建产物、`build/**/*.d.ts` 中是否出现 react import 的检索输出。
- 证据/复现：全文 Grep `d.ts|产物扫描` → 仅 L143/L238 的建议文字，无结果数据
- 建议：补 `npm ls react` 与 `grep -R "from 'react'" packages/core/build` 的实际输出再下结论。

#### [严谨性] 扫描正则与 forbidden 集合漏掉副作用式 `import 'react'`
- 位置：L25、L164-L192
- 原文：> `const specRe = /(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g`；`const forbidden = new Set(['react', 'react-dom', 'react/jsx-runtime', 'react-dom/client'])`
- 问题：正则只覆盖 `from` 和动态 `import()`，不匹配 `import 'react'` 这类副作用导入；`forbidden` 是四个精确值，也不覆盖 `react-dom/test-utils` 等子路径（L192 自认需改 prefix）。据此得出「源码零 React import」存在盲区。
- 证据/复现：`node -e "const r=/(?:from\s+|import\s*\(\s*)['\"]([^'\"]+)['\"]/g;console.log(r.test(\"import 'react';\"))"` → `false`
- 建议：正则加入 `import\s+['"]…`，forbidden 改 `s==='react' || s.startsWith('react/') || s==='react-dom' || s.startsWith('react-dom/')` 的前缀判断。

### 4. 深入前端-飞书文档-mention行内节点的设计与插入链路.md

#### [硬错] 「控制器单例、候选列表共享」与官方用法和本篇 L73 自相矛盾
- 位置：L73、L79-L83、L100、L288、L410-L420
- 原文：> 「多个触发字符共用一个控制器实例，实例内部的候选列表是共享的」「filterItems 的第一个参数负责按触发字符切分候选」；表格「`suggestionMenuController` | 全局单例」
- 问题：L73 说「同时注册了多个，各自的候选源不同」，L81 又说「共用一个实例、候选共享」，两者互斥。BlockNote 官方用法是多次渲染 `<SuggestionMenuController triggerCharacter="@" getItems={…}/>`，各控制器自带 getItems，并非共享候选列表；`filterItems` 第一参数是候选数组、第二是 query，不负责「按触发字符切分」。整套「必须自己按触发字符过滤」的论证基础不成立。
- 证据/复现：WebFetch `https://www.blocknotejs.org/docs/custom-schemas/custom-inline-content` → `<SuggestionMenuController triggerCharacter={"@"} getItems={async (query) => filterSuggestionItems(getMentionMenuItems(editor), query)} />`
- 建议：删除「单例共享候选」论断，改为「每个触发字符各渲染一个 controller、各自提供 getItems，内部再按 query 过滤」；同步修订 L100、L288、L420。

#### [硬错] 参考链接 `https://tiptap.dev/docs/editor/extensions/functionality/suggestion` 为 404
- 位置：L488
- 原文：> `[Tiptap · Suggestion](https://tiptap.dev/docs/editor/extensions/functionality/suggestion)`
- 问题：Tiptap 文档站返回 404 页（“Phew, you found it”）。
- 证据/复现：WebFetch 该 URL → `标题: Not found | Tiptap Documentation`，正文 “all you get is our 404 page”
- 建议：换成当前有效的 `@tiptap/suggestion` 文档地址。

#### [硬错] `https://prosemirror.net/docs/ref/#devtools` 锚点名实不符
- 位置：L496
- 原文：> `[ProseMirror · DevTools](https://prosemirror.net/docs/ref/#devtools)`
- 问题：链接落在 ProseMirror Reference manual 上，页面既无 `#devtools` 章节也无 “DevTools” 字样，用作 DevTools 参考不成立。
- 证据/复现：WebFetch `https://prosemirror.net/docs/ref/#devtools` → `标题: ProseMirror Reference manual`；核查结论「是否有 DevTools 内容：否」
- 建议：改为真实存在的 DevTools 项目地址，或删除该行。

#### [硬错] 「最小可跑」Demo 含未定义变量与伪包名，无法运行
- 位置：L304-L358
- 原文：> `import { createInlineContentSpec } from 'core';` / `createEditor({ schema: { mention: Mention }, blocks: defaultBlocks })` / `(editor: DocEditor, page: MentionPage)` / `collectNodes(json, 'mention')`
- 问题：`createEditor`、`defaultBlocks`、`DocEditor`、`MentionPage`、`DocJson`、`insertMention`、`collectNodes` 均未定义或未 import；裸包名 `'core'` 也不是可安装的包（本篇上方的路径是 `packages/core/src/...`，本批篇 3 用 `@acme/core`）。与「最小可跑的 mention 闭环」的承诺冲突。
- 证据/复现：Grep 全文 → `createEditor` 仅 L335、`defaultBlocks` 仅 L337、`MentionPage` 仅 L158/L343、`collectNodes` 仅 L229/L355，均无定义；`import … from 'core'` 仅 L308
- 建议：补 import（`@acme/core` / `@tiptap/core` 等）与类型、辅助函数定义，或改成显式标注的「伪代码节选」。

#### [存疑] 服务端从 `attrs.id` 取 mention id 的 JSON 结构缺 `xmlToJson` 定义
- 位置：L224-L243、L354-L357
- 原文：> `const mentions = collectNodes(json, 'mention'); … .map((node) => ({ to: node.attrs.id }))`；「id 落在 `attrs` 上」
- 问题：BlockNote 公开 JSON 的 inline content 形状是 `{ type: 'mention', props: { … } }`；XML 序列化把 props 写成 `data-*` 属性。文中 `xmlToJson` 与 `collectNodes` 都没有定义，无法确定其输出是 ProseMirror 风格 `attrs` 还是 `props`。缺证据：这两个函数的实现或一次真实输出样例。
- 证据/复现：Grep `xmlToJson|collectNodes` → L228-L229、L355 仅有调用；WebFetch BlockNote inline content 文档 → `{ type: "mention", props: { user: "Steve" } }`
- 建议：补 `xmlToJson` / `collectNodes` 实现与样例 JSON，明确 id 字段名。

#### [存疑] 「type 未注册会抛『节点类型不存在』」缺实证
- 位置：L179、L252、L262、L362
- 原文：> 「如果 `type: 'mention'` 没有注册到编辑器实例的 `schema` 配置里，这一步会抛『节点类型不存在』」
- 问题：该结论贯穿「整条链路唯一的硬失败点」，但文中既无仓库源码也无运行输出。缺证据：未注册 type 时 `insertInlineContent` 的真实报错栈或测试输出。
- 证据/复现：Grep「节点类型不存在」→ 仅结论性文字，无输出
- 建议：补一次实测报错，或改为「需实测确认的行为」。

#### [严谨性] 「`group: 'inline'` 让节点只能出现在段落这类块的内容里」表述不准确
- 位置：L386
- 原文：> 「**行内定位**：`group: 'inline'` 让节点只能出现在段落这类块的内容里」
- 问题：`group` 只是可被引用的分组名，能否出现取决于父节点的 `content` 表达式（如 `inline*`）；把 group 说成「限制只能出现在某处」与 ProseMirror 规则不符。
- 证据/复现：`cd /tmp/b46 && node pm-test.cjs` → atom inline 节点 `nodeSize = 1`、`selectable = false`、`isAtom = true`；落点由父 content 决定而非 group
- 建议：改为「`inline: true` + `group:'inline'` 使其归入行内分组，父节点 `content` 表达式决定它能否落入」。

### 5. 深入前端-飞书文档-三类 Spec 的注册与解析.md

#### [硬错] 参考文档三条 Tiptap 旧版 API 链接全部 404
- 位置：L446-L448
- 原文：> `https://www.tiptap.dev/api/core/editor`、`https://www.tiptap.dev/api/nodes/node`、`https://www.tiptap.dev/api/marks/mark`
- 问题：三条均为 Tiptap 旧 `/api/...` 路径，现全部返回 “Oops! Lost in Text | Tiptap / Page Not Found”。
- 证据/复现：WebFetch 三个 URL → 三次均 `标题: Oops! Lost in Text | Tiptap`、`Page Not Found`
- 建议：换成 `https://tiptap.dev/docs/editor/api/editor`、`…/custom-extensions/create-new/node` 等现行地址（本篇 L487 已给出可用链接）。

#### [硬错] 残留跨节跳转语「下一节要接着讲」「会再碰」
- 位置：L179、L364
- 原文：> 「这一点在讨论块命令原子性时会再碰」；「这也是下一节要接着讲的类型收敛入口」
- 问题：两处都是面向课堂/连载的跨节指路用语；本文后面并没有专讲「类型收敛」的下一节（NamesMatch 只在 L370 难点二里出现），指向落空。属于跨节引用残留。
- 证据/复现：Grep `下一节|会再碰` → 命中 L179、L364；L366 之后各节为「项目难点与解决方案 / 面试考点 / 参考文档 / 总结」，无对应章节
- 建议：删掉跳转语，就地一句说明 NamesMatch 见本篇难点二，或直接写结论。

#### [存疑] 「Node 20.20.2 + Tiptap 2.27.3、nodes/marks 收敛结果」无法复核
- 位置：L138
- 原文：> 「环境为容器内 Node 20.20.2 加 Tiptap 2.27.3…产出 `nodes` 为 doc、text、blockContainer、callout、mention，`marks` 为 highlight，且 callout 的 `content` 保留为 `inline*`、`tone` 默认值仍是 `info`」
- 问题：本机 Node v22.23.4、未安装 Tiptap，且文中代码明确是「精简复刻」，缺少可跑的最小 Spec 脚本与 stdout，无法复核这份 nodes/marks 清单与默认值。
- 证据/复现：`node --version` → `v22.23.4`；`ls /tmp/b46/node_modules` → 无 `tiptap` 与 `@tiptap/*`
- 建议：附最小复刻脚本及其 JSON 输出，或标注为「示意，非实测」。

#### [存疑] 大量「节选自 … Lxx-Lyy」行号与 NamesMatch 报错缺源码/输出
- 位置：L14、L37、L56、L98、L120、L129、L145、L171、L201、L230、L263、L285、L370
- 原文：> 「节选自 schema/blocks/createSpec.ts L128-L145」；「容器里的类型取证对键类型不匹配的样例确实报出 `Type ... is not assignable to type 'never'`」
- 问题：工作区无对应仓库源码，无法核对行号是否指向所述实现；`NamesMatch` 的报错也只给出省略号，缺完整诊断文本。缺证据：脱敏源码片段与 `tsc` 原始输出。
- 证据/复现：Glob 工作区 → 无 `schema/blocks/createSpec.ts` 等文件；Grep `not assignable to type 'never'` → 仅 L370 叙述
- 建议：给出可定位的源码版本/commit 与完整报错行，或把行号改成不带精确行号的「节选」。

#### [严谨性] 纲要称「行内 Spec 产出行内原子节点」，正文却表明存在非原子形态
- 位置：L5（对照 L46-L48、L88、L311）
- 原文：> 纲要「行内 Spec 产出行内原子节点」；正文 `atom: inlineContentConfig.content === 'none'`、`selectable: … === 'styled'`；表格「styled 可展开，none 为原子」
- 问题：`content: 'styled'` 的行内 Spec 可展开、非原子，纲要的一概而论与正文及 API 表冲突。
- 证据/复现：本篇 L47 `atom: inlineContentConfig.content === 'none'`；`cd /tmp/b46 && node pm-test.cjs` → atom 节点 `nodeSize = 1`、`isAtom = true`，两种形态不同
- 建议：纲要改为「行内 Spec 产出行内节点，`none` 形态为原子、`styled` 形态可展开」。
