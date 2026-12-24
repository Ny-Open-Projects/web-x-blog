# Batch 49 第一遍检查报告
> 审核范围：13-飞书文档，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 尾部节点兜底与属性变更过渡插件 | 2 | 0 | 1 | 需修 |
| 嵌套列表的两次 DOM 归一化与倒序插入 | 3 | 0 | 1 | 需修 |
| 快捷键责任链与全局属性扩展 | 3 | 0 | 0 | 需修 |
| 文件面板的元事务触发与上传回填 | 2 | 0 | 3 | 需修 |
| 文档图谱的力导向布局算法 | 4 | 1 | 1 | 需修 |

## 逐篇明细

### 1. 深入前端-飞书文档-尾部节点兜底与属性变更过渡插件.md
#### [硬错] apply 示例引用未定义变量，代码无法运行
- 位置：L244
- 原文：> `currentTransactionOriginalOldBlockAttrs[node.node.attrs.id] = oldAttrs`
- 问题：插件状态里声明的是 `prev.currentTransactionOldBlockAttrs`（L195、L246），此处却写了一个不存在的 `currentTransactionOriginalOldBlockAttrs`，既无声明也无 `prev.` 前缀；TS 严格模式与运行时都会直接失败，且与文末「代码是否可运行：是」冲突。
- 证据/复现：`./node_modules/.bin/tsc --strict --noEmit a1_undef.ts` → `TS2304: Cannot find name 'currentTransactionOriginalOldBlockAttrs'.`；`node -e "currentTransactionOriginalOldBlockAttrs['x']=1"` → `ReferenceError: currentTransactionOriginalOldBlockAttrs is not defined`。
- 建议：改成 `prev.currentTransactionOldBlockAttrs[node.node.attrs.id] = oldAttrs`，并删除 L244 这一行重复的无效赋值；同时在「验证与边界」补记该缺陷来源。

#### [硬错] Tiptap Extension 参考链接 404
- 位置：L679
- 原文：> `[Tiptap · Extension](https://tiptap.dev/docs/editor/api/extension)`
- 问题：该官方文档地址已失效，`curl -L` 返回 404；正确路径是 `/docs/editor/api/extensions`（200）。
- 证据/复现：`curl -s -o /dev/null -w '%{http_code}' -L URL` → 404；同法测 `https://tiptap.dev/docs/editor/api/extensions` → 200。
- 建议：更新为 `https://tiptap.dev/docs/editor/api/extensions`。

#### [严谨性] 文末残留模板评分行，且与代码可运行性结论冲突
- 位置：L704
- 原文：> `相关度：100%。是否需要继续：否。代码是否可运行：是。`
- 问题：这是生成流程的模板评分行，不应出现在博客正文；其中「代码是否可运行：是」还与 L244 的运行时错误直接矛盾。
- 证据/复现：`grep -n '相关度\|是否需要继续\|代码是否可运行' 原文` → 仅 L704 一行；L244 复现见上条。
- 建议：删除该行；若要保留可运行性标注，先修好 L244 再据实改写。

### 2. 深入前端-飞书文档-嵌套列表的两次 DOM 归一化与倒序插入.md
#### [硬错] 退化输入自相矛盾：父列表项既「被删」又「被包进块组」
- 位置：L197-L201
- 原文：> `父列表项被删，但块组仍建立` / `第一次归一化后，父 li 只剩零个子节点，被 remove() 删掉。第二次仍能靠 li + ul 认领关系并建组，但被包进去的是 li:X`
- 问题：同一段先宣称父 `li` 被删除，后又说被包进块组的是 `li:X`，自相矛盾。实际 `<li>X<ul><li>Y</li></ul></li>` 中 `X` 是文本节点，`childNodes.length === 1`，不会走到 `remove()`；父项保留，`li + ul` 仍能建组。
- 证据/复现：`node repro.mjs`（happy-dom 15.11.7）→ `after lift: <ul><li>X</li><ul><li>Y</li></ul></ul>`；`after groups: <ul><div><li>X</li><div data-node-type="blockGroup"><ul><li>Y</li></ul></div></div></ul>`。
- 建议：把 L197 的说明改为「父项保留为 `li:X`，因 `X` 是文本节点；随后由 `li + ul` 建组」，并删掉 L201 首句的「被 remove() 删掉」。

#### [硬错] MDN HTMLListElement 链接 404
- 位置：L369
- 原文：> `- https://developer.mozilla.org/en-US/docs/Web/API/HTMLListElement`
- 问题：MDN 无 `HTMLListElement` 接口（只有 `HTMLUListElement` / `HTMLOListElement` 等），链接失效且名实不符。
- 证据/复现：`curl -s -o /dev/null -w '%{http_code}' -L URL` → 404。
- 建议：换成 `https://developer.mozilla.org/en-US/docs/Web/API/HTMLUListElement`（或删除）。

#### [硬错] happy-dom 仓库链接 404
- 位置：L371
- 原文：> `- https://github.com/happy-dom/happy-dom`
- 问题：仓库实际位于 `capricorn86/happy-dom`，当前地址返回 404。
- 证据/复现：`curl -s -o /dev/null -w '%{http_code}' -L URL` → 404；`https://github.com/capricorn86/happy-dom` → 200。
- 建议：改成 `https://github.com/capricorn86/happy-dom`。

#### [严谨性] 总结句英文术语多打一个空格
- 位置：L375
- 原文：> `再用反转抵消 afterend  insertion 的逆序`
- 问题：`afterend` 与 `insertion` 之间出现双空格，排版残留。
- 证据/复现：`grep -n 'afterend  insertion' 原文` → L375 命中。
- 建议：改为 `afterend insertion`。

### 3. 深入前端-飞书文档-快捷键责任链与全局属性扩展.md
#### [硬错] Enter 第二支的 state.tr 用法错误，实际抛 RangeError 且不派发
- 位置：L283-L287
- 原文：> `state.tr.insert(newBlockInsertionPos, newBlock)...` / `state.tr.setSelection(new TextSelection(state.doc.resolve(newBlockContentPos)))`
- 问题：`EditorState.tr` 是 getter，每次读取都生成新 Transaction，两次调用互不关联且从未 dispatch；且插入后新位置应基于 `tr.doc`，用旧 `state.doc.resolve(newBlockContentPos)` 会越界。
- 证据/复现：真实 PM 复现 → `A3 insert call: no throw`；`A3 setSelection call ERROR: RangeError: Position 11 out of range`；`A3 after: doc.nodes= 1 sel.from= 3 | trs are distinct: true`；`state.tr` getter 源码/行为 `a !== b → true`。
- 建议：用 `const tr = state.tr; tr.insert(...); tr.setSelection(TextSelection.create(tr.doc, newBlockContentPos)); dispatch(tr)`，并补 `TextSelection` 的 import。

#### [硬错] priority 50「高于默认 keymap 兜底」与 Tiptap 源码相反
- 位置：L57、L904
- 原文：> `块级逻辑压到 50 是为了让内置的通用键位（比如 Mod-z）先处理，但又要高于默认的 keymap 兜底` / `让块级键位在内置扩展之后、默认 keymap 之前拿到事件`
- 问题：Tiptap 默认优先级为 100，核心 `Keymap` 扩展未声明 priority（即 100），且 `sortExtensions` 按数值降序、高优先级先注册、先处理 `handleKeyDown`。50 低于 100，不可能「高于默认 keymap」。
- 证据/复现：`@tiptap/core/dist/index.js:1757 const defaultPriority = 100;`；`:6154-6155 Keymap = Extension.create({ name: "keymap", addKeyboardShortcuts(){...} })`（无 priority）；`:6872 allExtensions = [Editable, ..., Keymap, ...]`。
- 建议：改为「50 低于内置 Keymap 的 100，因此默认键位先处理；块级快捷键靠扩展顺序与命令内部守卫接管剩余按键」，并同步改 L904。

#### [硬错] Tiptap Extension 参考链接 404
- 位置：L889
- 原文：> `[Tiptap · 扩展 API](https://tiptap.dev/docs/editor/api/extension)`
- 问题：官方文档路径已失效（404），可用路径为 `/docs/editor/api/extensions`（200）。
- 证据/复现：`curl -s -o /dev/null -w '%{http_code}' -L URL` → 404；`https://tiptap.dev/docs/editor/api/extensions` → 200。
- 建议：更新链接。

### 4. 深入前端-飞书文档-文件面板的元事务触发与上传回填.md
#### [硬错]「插入与打开同一事务」的论断与自身示例代码冲突
- 位置：L37-L59、L74、L1091-L1098、L1228；对照 L130-L139
- 原文：> `把两件事塞进同一个事务，编辑器的视图更新是一次性的` / `M->>E: dispatch(tr.setMeta(filePanel.plugin, { block }))  Note over E: 插入与元数据在同一个事务里` / `const insertedBlock = insertOrUpdateBlock(editor, {type:'image'}); editor.dispatch(editor._tiptapEditor.state.tr.setMeta(...))`
- 问题：斜杠菜单路径是先 `insertOrUpdateBlock`（自身 L53 同类写法即 `editor.insertBlocks`，会派发），再对编辑器的当前 state 新建 `state.tr` 派发一次纯 meta 事务。`state.tr` 每次读取都是新对象，不可能携带前一次插入；纯 `setMeta` 事务 `docChanged=false`，并非同一事务。
- 证据/复现：PM 复现 → `setMeta tr.docChanged = false | tr.getMeta = {"block":{"id":"x"}}`；`st.tr is fresh each read = true`。
- 建议：把论断改为「插入与打开由同一用户动作连续派发两次事务」，或把 `insertBlocks` 的 step 与 `setMeta` 显式合并进同一个 `tr` 后一次 dispatch；时序图 Note 同步修正。

#### [硬错] 撤销场景的关闭机制描述与 update 实现相反
- 位置：L1107；对照 L242-L244、L269
- 原文：> `实现上在 update 里查不到 DOM 就关，不需要额外监听撤销事件。` / 实现：`if (!blockElement) { return }`
- 问题：正文已明确写出 `querySelector` 返回 `null` 时直接 `return`，既不关面板也不缓存空矩形；撤销后面板实际是靠「meta 未携带 → block 变 undefined + doc 变化」的关闭分支关掉的，不是「查不到 DOM 就关」。
- 证据/复现：`grep -n 'if (!blockElement)' 原文` → L242，紧随 L243 `return`；L269 原文 `什么都不做`。
- 建议：改为「撤销产生无 meta 的新事务，block 被清空后走关闭分支；查不到 DOM 的分支本身不负责关闭」。

#### [严谨性] 参考表列出未使用的 FormData / DataTransfer
- 位置：L1199、L1205
- 原文：> `| DataTransfer | 文件选择与拖入 | ... |` / `| FormData | 上传请求体构造 | ... |`
- 问题：全文与 Demo 只用了 `<input type=file>`、`URL.createObjectURL` 和回调，没有 DataTransfer，也没有任何 FormData 构造或 `fetch` 上传；属于名实不符的「参考」条目。
- 证据/复现：`grep -n 'FormData\|DataTransfer' 原文` → 仅命中 L1199、L1205 两处参考表行，正文无使用。
- 建议：删除两行，或补一段真实的 `new FormData()` + `fetch` 上传代码与拖入文件处理。

#### [严谨性] createObjectURL 无 revoke，生命周期未交代
- 位置：L959-L974；对照 L1202
- 原文：> `return URL.createObjectURL(file)` / `url: URL.createObjectURL(file)`
- 问题：每次上传都创建 blob URL，Demo 与正文都没有 `revokeObjectURL`，参考表虽列了 createObjectURL 却未说明释放时机；长会话会积累未释放的 blob。
- 证据/复现：`grep -n 'revokeObjectURL' 原文` → 0 命中；L966、L969 两处创建。
- 建议：在回填成功后（或组件卸载时）调用 `URL.revokeObjectURL(oldUrl)`，并在正文补一句生命周期说明。

#### [严谨性]「两次 setState 之间必然插入一次渲染」在 React 18 不成立
- 位置：L1093
- 原文：> `React 的两次 setState 之间必然插入一次渲染，拿不到事务级的原子语义`
- 问题：React 18 默认自动批处理（事件处理器、Promise、setTimeout、原生事件中的多次更新都会合并为一次重渲染），「必然插入一次渲染」是错误断言。
- 证据/复现：React v18 官方博客：*Batching is when React groups multiple state updates into a single re-render*；*With automatic batching, these updates will be batched automatically*（https://react.dev/blog/2022/03/29/react-v18#new-feature-automatic-batching）。
- 建议：改为「React 更新不提供与 PM 事务等价的原子提交语义；同一事件内通常被批处理，但跨异步边界仍可能出现中间态」。

### 5. 深入前端-飞书文档-文档图谱的力导向布局算法.md
#### [硬错] Demo 导入具名导出却调用 d3.forceSimulation，直接 ReferenceError
- 位置：L146、L154
- 原文：> `import { forceSimulation, forceManyBody, ... } from 'd3-force'` / `const sim = d3.forceSimulation(nodes)`
- 问题：没有 `d3` 命名空间导入，`d3.forceSimulation` 未定义；Demo 声称「容器本地盘跑通」，实际首行即崩。
- 证据/复现：抽出 L145-L174 存为 `a5_demo.mjs` 后 `node a5_demo.mjs` → `ReferenceError: d3 is not defined`（at line 9）。
- 建议：把 `d3.forceSimulation` 改为已导入的 `forceSimulation`。

#### [硬错] 修正 d3 前缀后仍崩：link 端点类型与 forceLink 默认 id 访问器不符
- 位置：L148-L152、L157；对照 L37
- 原文：> `id: String(i)` / `links.push({ source: String(i - 1), target: String(i) })` / `forceLink(links)`
- 问题：d3-force 3 的 `forceLink` 默认 `id` 访问器是节点 `index`（源码 `function index(d){return d.index}`），不是 `node.id`；正文 L37 明确说源码用「数组下标数字」。Demo 传字符串端点，初始化时找不到节点。
- 证据/复现：只把 `d3.forceSimulation` 改成 `forceSimulation` 后 `node a5_demo_fixed.mjs` → `Error: node not found: 0`（d3-force.mjs:160）；再把端点改成数字后成功跑出 `{ elapsed: '4783.59', overlaps: 8 }`。
- 建议：把 `links.push({source: i - 1, target: i})`，或显式 `.force('link', forceLink(links).id(d => d.id))`。

#### [硬错] Demo 只造 499 条链边，与声称的 624 条样本不符
- 位置：L43、L80、L152
- 原文：> `五百条链状边保证图连通，另外一百二十四条随机边制造局部稠密` / `边的数量是六百二十四` / `for (let i = 1; i < nodes.length; i++) links.push(...)`
- 问题：L152 的循环从 1 到 499，产出 499 条边；没有随机边、没有种子代码。正文所有 624 边下的耗时/重叠数字都不是这段代码能产生的。
- 证据/复现：`node repro.mjs` → `A5 demo link count: 499`；L152 源码无随机数/种子调用。
- 建议：补齐 124 条随机边及固定种子代码，使 Demo 与 624 边样本一致；否则把正文数字改标为另一份脚本。

#### [硬错] d3-force radial 参考链接 404
- 位置：L270
- 原文：> `- https://d3js.org/d3-force/radial`
- 问题：d3-force 文档没有 `/radial` 独立页面，链接 404；forceRadial 是主页锚点。
- 证据/复现：`curl -s -o /dev/null -w '%{http_code}' -L URL` → 404；`https://d3js.org/d3-force#forceRadial` → 200。
- 建议：改为 `https://d3js.org/d3-force#forceRadial`。

#### [存疑] 表格中的耗时与重叠数字无法用文中代码复现
- 位置：L80-L100、L143-L176
- 原文：> `基准场景跑三百轮，总耗时 1336.33 毫秒...` / `下面这段在容器本地盘跑通，用固定种子生成图并输出重叠对数`
- 问题：正文称「固定种子 + 624 边」，给出的 Demo 既没有种子代码也没有 124 条随机边，且代码本身不可运行；修正后跑出的重叠对数（8）与 158/1555 完全不同。缺少完整沙箱脚本（含种子、随机边生成、计时与重叠统计）才能定性这些数字是造假、环境差异还是口径不同。
- 证据/复现：`node repro.mjs` → `A5 demo link count: 499`；`node a5_demo_fixed2.mjs` → `{ elapsed: '4783.59', overlaps: 8 }`；文中 Demo 无 seed 字样。
- 建议：把完整可复现脚本（含固定种子与随机边）随文附上，或明确标注数字来自另一份未展示的脚本并给出其路径。

#### [严谨性] 过程性内部标记残留
- 位置：L5、L43
- 原文：> `本文按 B 类素材处理` / `因此这部分是补全代码，放在 _deep/B13/d09，不是仓库源码`
- 问题：「B 类素材」「_deep/B13/d09」是内部素材分级与沙箱路径，属于编辑流程残留，不应出现在面向读者的博客正文。
- 证据/复现：`grep -n 'B 类素材\|_deep/B13' 原文` → L5、L43 命中。
- 建议：改为「本文区分仓库源码与补充实验两部分」，删除 `_deep/B13/d09` 具体路径或改写为「另附沙箱脚本」。
