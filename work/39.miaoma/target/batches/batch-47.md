# Batch 47 第一遍检查报告
> 审核范围：13-飞书文档，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-飞书文档-三语包的组织与键收敛.md | 2 | 1 | 1 | 需修 |
| 深入前端-飞书文档-代码块的分语言懒加载高亮与退出语义.md | 5 | 1 | 2 | 需修 |
| 深入前端-飞书文档-侧边菜单的命中检测与多节点拖拽.md | 2 | 0 | 2 | 需修 |
| 深入前端-飞书文档-剪贴板三格式协商与粘贴改写.md | 1 | 2 | 1 | 小修 |
| 深入前端-飞书文档-协同数据的增量持久化与适配器注入.md | 4 | 2 | 2 | 需修 |

## 逐篇明细

### 1. 深入前端-飞书文档-三语包的组织与键收敛.md
#### [硬错] en 自标注 Dictionary 在 TS 5.9.3 下必然循环报错
- 位置：L22-L27
- 原文：> `import type { en } from './locales'` / `export type Dictionary = typeof en` / “英文文件自己也标注了 Dictionary 类型……仓库里这套配置是可编译的”
- 问题：`locales/index.ts` 再导出 `en`，而 `en` 又标注成由自身反推的 `Dictionary`，构成循环类型别名；TS 5.9.3 直接报 TS2456/TS2502，不能声称可编译。
- 证据/复现：`cd /tmp/b47 && ./node_modules/.bin/tsc -p tsconfig.json`（fixture 完全照抄 L13-L27）输出：`TS2456: Type alias 'Dictionary' circularly references itself.` / `TS2502: 'en' is referenced directly or indirectly in its own type annotation.`
- 建议：英文包去掉 `: Dictionary` 标注，或改成 `satisfies`；若必须标注，应另建独立 schema 类型，不从同一个 `en` 反推。

#### [硬错] Demo 的 walk 第三个参数被忽略，跑不出文中结论
- 位置：L174-L196
- 原文：> `function walk(obj, prefix = '') {` …… `walk(dict, '', target)` …… “三语跑完得到三组一百五十二，差集数组均为空”
- 问题：`walk` 只声明两个形参，传入的 `target` 是死参数；zh/ja 都写进全局 `flat`，`target` 始终为空，missing 是全部 en 键。
- 证据/复现：`node` 直接跑 L174-L193 的代码片段：`zh { en: 2, target: 0, missing: ['a', 'b.c'], extra: [] }` / `ja { en: 2, target: 0, missing: ['a', 'b.c'], extra: [] }`
- 建议：把签名改成 `walk(obj, flat, prefix = '')`，每语显式传独立累加器，并在示例里给出真实输出。

#### [存疑] 152 键、287/289 行、7 处断言、8 处同值缺原始素材复核
- 位置：L7、L31-L39、L81-L89、L91-L102
- 原文：> “三语各一百五十二个叶子键、十二个顶层分组……各有一处空值”“共八处”同值键
- 问题：工作区只有 blog 文章，无 `i18n/locales/*.ts` 与对账脚本输出，无法实际展平复算；这些数字目前只能算自述。
- 证据/复现：`ls -d work/source/.../i18n packages` → `No such file or directory`；`find ... -name en.ts` → 空输出。
- 建议：补上 locale 源码快照或脚本 stdout，再逐项复算差集、行数与同值列表。

#### [严谨性] 三语篇未覆盖 i18n 方案语义与缺失键回退链
- 位置：L5、L216-L220
- 原文：> “运行时就会出现 undefined 或者回退到英文”“什么语言包当结构基准”
- 问题：全文只做键集合对账；`i18next`/`vue-i18n`/自研方案版本语义、插值、复数、嵌套键、缺失键回退链、`t` 的泛型键类型均 0 次出现，无法判断“回退到英文”是库行为还是自研。
- 证据/复现：`for k in i18next vue-i18n 插值 复数 泛型; do ...` → `i18next=0 vue-i18n=0 插值=0 复数=0 泛型=0`
- 建议：补一小节说明实际 i18n 运行时、回退顺序与键类型生成方式，或明确本文只讨论键结构。

### 2. 深入前端-飞书文档-代码块的分语言懒加载高亮与退出语义.md
#### [硬错] bundledLanguagesInfo 没有 match 字段，输入规则必抛 TypeError
- 位置：L318-L323、L356
- 原文：> `...bundledLanguagesInfo,` / `supportedLanguages.find(({ match }) => match.includes(languageName))?.id`
- 问题：Shiki 1.22.0 的语言项只有 `id/name/aliases`， spreading 后 `match` 全为 `undefined`；首次敲反引号即 `Cannot read properties of undefined (reading 'includes')`。
- 证据/复现：`node` 导入 `shiki/bundle/web`：`has match? false has aliases? true`；`find(({match})=>match.includes('js'))` → `TypeError: Cannot read properties of undefined (reading 'includes')`
- 建议：改用 `aliases`（并把手写 `text` 项也统一成 `aliases`），或为展开项补 `match: aliases`。

#### [硬错] web bundle 语言数量写错：实测 52，不是“一百多种”
- 位置：L328、L761、L769
- 原文：> “`shiki/bundle/web` 覆盖了浏览器端常用的一百多种语言”
- 问题：与文章锁定的 `shiki ^1.22.0` 实测不符；一百多种是全量 bundle 的量级，web bundle 只有 52。
- 证据/复现：`node` 导入两包：`web bundledLanguagesInfo 52` / `full bundledLanguagesInfo 213`
- 建议：改成“web bundle 52 种、全量 213 种（1.22.0）”，或删掉具体量级。

#### [硬错] createHighlightPlugin 的签名里没有 themeName
- 位置：L546
- 原文：> `签名：createHighlightPlugin(config: { parser, languageExtractor, nodeTypes, themeName? }) => Plugin`
- 问题：0.9.0 的类型只接受 `parser`、`nodeTypes?`、`languageExtractor?`；`themeName` 是按 Shader 主题配置猜测的多余字段，严格模式下是对象字面量多余属性错误。
- 证据/复现：`grep -A 8 "declare function createHighlightPlugin" node_modules/prosemirror-highlight/dist/index.d.ts` → `{ parser: Parser; nodeTypes?: string[]; languageExtractor?: LanguageExtractor; }`
- 建议：删掉 `themeName?`，主题只在 `createHighlighter({ themes: [...] })` 处配置。

#### [硬错] Delete 的 -2 落在 blockContainer 起点，不是 codeBlock 起点
- 位置：L474-L479
- 原文：> “`$from.pos - $from.parentOffset` 落在 `codeBlock` 内容的第 0 位……再往前 1 位进到 `blockContent` 里，再往前 1 位才是 `blockContent` 的起点”
- 问题：按文中结构 `blockContainer > blockContent(codeBlock) > 文本`，减 1 才是 codeBlock 节点起点，减 2 是 blockContainer 起点；`setNodeSelection(from)` 选中的是容器而不是代码块。
- 证据/复现：用 `prosemirror-model` 建同构 doc，光标 pos=3：`minus1 1 nodeAt codeBlock` / `minus2 0 nodeAt blockContainer`
- 建议：若要删整个容器，-2 可以保留但文案必须改；若只删 codeBlock，应改为减 1。

#### [硬错] 4 个参考链接 404
- 位置：L898、L899、L900、L907
- 原文：> `github.com/remirror/prosemirror-highlight`、`.../tree/main/src/shiki`、`tiptap.dev/.../keyboard-shortcuts`、`typescriptlang.org/docs/handbook/2/everything-about-unions.html`
- 问题：全部返回 404，名实不符；npm 元数据给出的真实仓库是 `ocavue/prosemirror-highlight`。
- 证据/复现：`curl -sIL -o /dev/null -w '%{http_code}'` → `404 github.com/remirror/prosemirror-highlight` / `404 .../tree/main/src/shiki` / `404 tiptap.dev/.../keyboard-shortcuts` / `404 ...everything-about-unions.html`
- 建议：换成 `https://github.com/ocavue/prosemirror-highlight`、Tiptap 现行 extensions 文档、TS `everyday-types.html#union-types`。

#### [存疑] CodeMirror 零依赖与版本声明无法在工作区复核
- 位置：L19、L25-L30
- 原文：> “翻遍 `packages/core` 与 `packages/react`，CodeMirror 相关的依赖和引用是零”“shiki ^1.22.0”
- 问题：工作区无对应 package.json；只能核对第三方 API，不能确认仓库真实依赖清单。
- 证据/复现：`ls -d work/source/.../packages` → `No such file or directory`。
- 建议：补 `packages/core/package.json` 片段或 `npm ls` 输出后再定性。

#### [严谨性] Demo 并发两次建 highlighter，日志顺序与“单例”声明不符
- 位置：L603、L648-L659、L733
- 原文：> “控制台会依次打印 `态一：建 highlighter`、`态二：加载语言`、`态三：同步解析`”
- 问题：两个代码块同步进入 `highlight`，`highlighter` 要等 120ms 才赋值，态一打印两次；且这与正文“createHighlighter 必须单例”的结论自相矛盾。
- 证据/复现：按 L651-L711 逻辑跑 `Promise.all`：`态一` / `态一` / `态二：加载语言 javascript` / `态二：加载语言 python` / `态三` ×2。
- 建议：Demo 里加共享 Promise（`highlighterPromise ??= createHighlighter(...)`），只打印一次态一。

#### [严谨性] NodeView 生命周期与 lowlight/refractor 对照缺失
- 位置：L152-L224、L881-L901
- 原文：> 只展示 `update`/`destroy`，参考文档只列 shiki 与 prosemirror-highlight
- 问题：检查重点要求的 `selectNode`/`deselectNode`/`stopEvent` 与 `lowlight`/`refractor` API 名全文 0 次出现，读者无法判断实现是否漏掉选区/事件生命周期。
- 证据/复现：`grep -o "selectNode\|deselectNode\|stopEvent\|lowlight\|refractor" <file> | sort | uniq -c` → 无输出。
- 建议：补一段 NodeView 事件生命周期说明，或明确本文只实现简单 select + destroy。

### 3. 深入前端-飞书文档-侧边菜单的命中检测与多节点拖拽.md
#### [硬错] “爬到第一个 blockContainer 就停＝最外层块”与代码相反
- 位置：L129-L142、L155-L157、L974
- 原文：> L974 “菜单只贴最外层那一块，因为爬到第一个 `blockContainer` 就停，不继续上溯”
- 问题：从子项内部上爬，第一个命中的是最内层 `blockContainer`（如 b2-1），不是最外层 b2；这与 L155-L157 “必须精确到 container 才能操作含子项的整块”也互相冲突。
- 证据/复现：jsdom 跑 L751-L762 的 `climb`，从 `b2-1` 的内容节点出发 → `from child text hit -> b2-1`。
- 建议：明确“停在最靠近光标的 blockContainer”；若要操作最外层，循环不能提前 break，需记录最后一个命中。

#### [硬错] 文章两处误述 Selection 基类的 eq 行为
- 位置：L387、L612-L623
- 原文：> “基类的实现只比较 `from` 和 `to`” / “不实现 `eq` 的后果是每次比较都返回假，导致无谓的重渲染”
- 问题：prosemirror-state 的 `Selection` 基类根本没有 `eq` 默认实现；漏写不是返回 false，而是调用时 `TypeError: ...eq is not a function`。
- 证据/复现：`node -e "const {Selection}=require('prosemirror-state');console.log(typeof Selection.prototype.eq)"` → `undefined`
- 建议：改成“基类无 eq/map/toJSON 默认实现，漏写会在比较/映射/序列化时抛错”。

#### [严谨性] 面试答案给上爬循环加了源码里没有的 nodeType === 1
- 位置：L966 对比 L129-L135
- 原文：> “终止条件必须写全：`nodeType === 1` 且还没到 `blockContainer` 就继续 `parentElement`”
- 问题：正文循环只有 `element && element.parentElement`、`parentElement !== view.dom`、`getAttribute?.(...) !== 'blockContainer'` 三个条件，没有 `nodeType === 1` 判断；面试答案与源码不一致。
- 证据/复现：对照 L130-L135 的 `while (...)` 与 L966 的“四个条件”表述即可确认。
- 建议：删掉 `nodeType === 1`，或在源码摘录中真正加上该判断。

#### [严谨性] 拖拽选区与 dropCursor 的配合未展开
- 位置：L332-L426、L905-L911
- 原文：> “ProseMirror 原生的拖拽语义在这里不够用”“自定义 MultipleNodeSelection”
- 问题：检查重点要求的 `dropCursor` 配置、拖拽中 selection 与插入标记的交互全文 0 次出现，无法复核“落下时是否对齐块边界”的实现依据。
- 证据/复现：`grep -o "dropCursor" <file> | wc -l` → `0`。
- 建议：补一段 `dropCursor` 是否启用/如何与块外边界共同决定插入点的说明。

### 4. 深入前端-飞书文档-剪贴板三格式协商与粘贴改写.md
#### [硬错] Tiptap Extension 参考链接 404
- 位置：L717
- 原文：> `[Tiptap · Extension](https://tiptap.dev/docs/editor/api/extension)`
- 问题：链接已失效；现行文档路径是 `/docs/editor/api/extensions`。
- 证据/复现：`curl -sIL -o /dev/null -w '%{http_code}' https://tiptap.dev/docs/editor/api/extension` → `404`；`/api/extensions` → `200`。
- 建议：替换为 `https://tiptap.dev/docs/editor/api/extensions`。

#### [存疑] __serializeForClipboard 的版本归属缺 lockfile 证据
- 位置：L113、L261、L610、L715
- 原文：> “`prosemirror-view` 的内部 API（双下划线前缀，没写进公开文档）”
- 问题：该导出在 1.33.0 存在，在 1.44.2 已移除并改成公开 `view.serializeForClipboard(slice)`；文章没给锁定的 prosemirror-view 版本，无法定性为可用或已失效。
- 证据/复现：`grep "__serializeForClipboard" pmv133/package/dist/index.js` → `export { ..., __serializeForClipboard }`；同命令对 1.44.2 → 无输出。
- 建议：补 `package-lock.json` 中的 prosemirror-view 版本；若用新版应改调公开方法。

#### [存疑] Chrome DevTools 链接不可达，仅网络层失败
- 位置：L724
- 原文：> `[Chrome DevTools](https://developer.chrome.com/docs/devtools/console)`
- 问题：当前网络 HEAD 返回 000，无法判断是否 404 还是被网络策略拦截，需人工浏览器确认。
- 证据/复现：`curl -sIL --max-time 15 -o /dev/null -w '%{http_code}'` → `000`。
- 建议：换网络复核；若仍失败改用 `https://developer.chrome.com/docs/devtools/console/overview`。

#### [严谨性] 未覆盖 ProseMirror 自带剪贴板钩子与调用顺序
- 位置：L90-L104、L131-L164
- 原文：> “用 `handleDOMEvents` 而不是 `handlePaste`……直接读 `clipboardData`”
- 问题：检查重点要求的 `clipboardParser`/`clipboardSerializer`、`transformPasted`/`transformPastedHTML`/`transformPastedText` 调用顺序、改写后 slice 结构全文 0 次出现，无法确认自定义分支与 PM 默认管线的边界。
- 证据/复现：`grep -o "clipboardParser\|clipboardSerializer\|transformPasted" <file> | wc -l` → `0`。
- 建议：补一节说明这些钩子是否配置，以及 pasteHTML 内部会走哪条 transform 链。

### 5. 深入前端-飞书文档-协同数据的增量持久化与适配器注入.md
#### [硬错] “顺序错了合并结果就不对”与 Yjs CRDT 语义相反
- 位置：L135、L421
- 原文：> “恢复时必须按 `id` 升序重放，顺序错了合并结果就不对”
- 问题：Yjs 更新满足交换律/幂等；实测正序、逆序重放结果一致，`Y.mergeUpdates` 连字节都相同。按 id 排序只是便利，不是正确性前提。
- 证据/复现：`node` 对同一 doc 的 3 条 update 正序/逆序 apply → `forward ABC reverse ABC equal true`；`merge equal bytes true`。
- 建议：改成“按 id 升序便于审计与去重；乱序重建也能收敛”。

#### [硬错] “客户端版本比服务端新就推全量”不是 Yjs 同步协议
- 位置：L21
- 原文：> “客户端重连时会发现自己手上的版本比服务端新，于是把全部内容重新推一遍”
- 问题：Yjs 用 state vector 求差集，只发对端缺失的更新，不是按单一“版本新旧”判定，也不是全量重推。
- 证据/复现：`y-protocols/dist/sync.cjs` 的 `writeSyncStep1` 发送 `Y.encodeStateVector(doc)`；实测 `fullLen 31 diffLen 21`（按 sv 求差）。
- 建议：改成“双方交换 state vector，各自补发缺失更新；重启丢失的是服务端侧增量”。

#### [硬错] Demo 的 writeState 调用了不存在的 writeFullState
- 位置：L338-L357、L346-L349
- 原文：> `await this.pgdb.writeFullState(docName, doc);`，而 pgdb 只展示 `query()`
- 问题：适配器没有定义也没有注入 `writeFullState`，关闭兜底路径必然抛 TypeError，示例不可运行。
- 证据/复现：`node` 用文中 `pgdb={query(){}}` 调 `writeState` → `TypeError: this.pgdb.writeFullState is not a function`
- 建议：改成用 `Y.encodeStateAsUpdate(doc)` + `INSERT`（或明确 pgdb 契约并给出实现）。

#### [硬错] y-postgresql 参考链接 404
- 位置：L512
- 原文：> `[y-postgresql](https://github.com/yjs/y-postgresql)`
- 问题：仓库不存在（404），名实不符。
- 证据/复现：`curl -sIL -o /dev/null -w '%{http_code}' https://github.com/yjs/y-postgresql` → `404`
- 建议：换成实际使用的适配器仓库，或改写为“自研适配器，无公开链接”。

#### [存疑] y-websocket/bin/utils 导入路径依赖版本，文章未给版本
- 位置：L75
- 原文：> `import { setPersistence } from 'y-websocket/bin/utils';`
- 问题：1.5.4 有该路径并导出 `setPersistence`，3.1.0 已移除整个持久化模块；缺 lockfile 无法定性。
- 证据/复现：`y-websocket@1.5.4` → `package/bin/utils.js` 存在，`exports.setPersistence`；`3.1.0` → `bin/` 不存在。
- 建议：补依赖版本或在文中注明适用于 y-websocket 1.x。

#### [存疑] “重放期间入站消息排队、完成后广播一次”缺实现证据
- 位置：L185-L189、L281
- 原文：> “项目选的是第一种，因为对用户无感”“重放完成后统一处理并广播”
- 问题：y-websocket 1.5.4 的 `getYDoc` 只同步调 `persistence.bindState` 再 `docs.set`，排队/广播属于自定义适配器行为；工作区无该适配器源码或日志。
- 证据/复现：`grep -n "bindState\|writeState" y-websocket@1.5.4/bin/utils.js` → 只有 L149 `persistence.bindState(...)` 与 L205 `writeState(...).then(...)`。
- 建议：补适配器 bindState 源码片段或一条带时间戳的粘包/广播日志。

#### [严谨性] 数量级表述前后不一，GB 结论缺算式
- 位置：L143、L409、L411、L531
- 原文：> L409 “差两到三个数量级” vs L531 “差三个数量级”；L143/L411 “200KB 每次击键、一天按几千次…GB 级”
- 问题：同一口径前后不一致；且 GB 级需要足够多的编辑次数，文中未给算式。独立相加：200 KB × 2000 次 = 400,000 KB ≈ 0.38 GiB，仍不是 GB；200 KB × 5000 次 = 1,000,000 KB ≈ 0.93 GiB，才到 GB 量级。
- 证据/复现：按上式手算即可；`200*2000/1024/1024=0.38`、`200*5000/1024/1024=0.95`。
- 建议：统一成“约三个数量级”，并写明“按每天 ≥5000 次编辑估算”。

#### [严谨性] 合并压缩 API Y.mergeUpdates 全文缺失
- 位置：L139-L145、L284
- 原文：> “代价是恢复要重放……这个代价可以用定期整理来收”
- 问题：检查重点要求的 `Y.mergeUpdates` 0 次出现，整理机制只停在散文层，没有给出压缩成单条 update 的 API 与落库方式。
- 证据/复现：`grep -o "Y.mergeUpdates\|mergeUpdates" <file> | wc -l` → `0`。
- 建议：补一段用 `Y.mergeUpdates(updates)` 生成基线、再删除旧行的实现与频率取舍。
