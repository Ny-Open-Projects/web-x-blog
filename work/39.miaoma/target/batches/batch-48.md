# Batch 48 第一遍检查报告
> 审核范围：13-飞书文档，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-飞书文档-双编辑器共存的适配层与原生实例.md | 1 | 1 | 0 | 小修 |
| 深入前端-飞书文档-块与ProseMirror节点的双向映射.md | 2 | 0 | 1 | 需修 |
| 深入前端-飞书文档-块命令的原子性与撤销边界.md | 1 | 0 | 0 | 小修 |
| 深入前端-飞书文档-块操作命令与撤销栈的边界.md | 3 | 1 | 1 | 需修 |
| 深入前端-飞书文档-对外 HTML 序列化的类名剥离与属性白名单.md | 2 | 1 | 1 | 需修 |

## 逐篇明细

### 1. 深入前端-飞书文档-双编辑器共存的适配层与原生实例.md
#### [硬错] 参考文档里的 Tiptap Editor API 链接已 404
- 位置：L423
- 原文：> `- https://www.tiptap.dev/api/core/editor`
- 问题：该 URL 返回 404，Tiptap 官网内容页标题为 “Oops! Lost in Text | Tiptap / Page Not Found”，链接名实不符。
- 证据/复现：
```
$ curl -sIL -o /dev/null -w '%{http_code}' --max-time 12 https://www.tiptap.dev/api/core/editor
404
$ WebFetch 同 URL → 标题: Oops! Lost in Text | Tiptap ; Page Not Found
$ curl -sIL ... https://tiptap.dev/docs/editor/api/editor → 200
```
- 建议：替换为 `https://tiptap.dev/docs/editor/api/editor`。

#### [存疑] 容器取证的 `state.doc.nodeSize = 6` 与文中 doc 形状不符
- 位置：L114-L122、L234
- 原文：> `| state.doc.nodeSize | 6 | 由 view.state 接管 |`
- 问题：正文构造的是 `doc > blockGroup > blockContainer > blockContent`，按该结构最小 nodeSize 为 8；文中表格写 6。缺证据：复刻脚本所用 schema 定义与 `createAndFill()` 后的 `doc.toString()` / `nodeSize` 输出。有了这两项才能定性是复刻简化还是数字错误。
- 证据/复现（`/tmp/b48/node nodesize.cjs`，prosemirror-model 1.25.13）：
```
doc doc(blockGroup(blockContainer(blockContent))) nodeSize 8
constructed via article-1 shape: doc(blockGroup(blockContainer(blockContent))) nodeSize 8
```
- 建议：补上取证脚本或把表中数字改为复刻实际值，并注明简化 schema。

### 2. 深入前端-飞书文档-块与ProseMirror节点的双向映射.md
#### [硬错] 同一段先断言 `descendants` 的 false 会终止整棵树，后文又自我推翻
- 位置：L293-L301、L315
- 原文：> `返回 false：停止遍历整棵树（不是「不遍历子节点」）`；L301 `遇到第一个 blockContainer 就返回 false，确实会漏掉后续块`；L315 `返回 false 只是跳过子节点递归，兄弟继续。所以注释的理解是对的，没有隐患。`
- 问题：同一篇里给出两个互斥结论，并把一个不存在的 bug 写成「真实隐患」，与面试考点题目四（L719、L740）的正确口径也冲突。实测兄弟节点继续访问。
- 证据/复现：`/tmp/b48/node desc.cjs`（三个兄弟 block，首个返回 false）：
```
doc doc(block("a"), block("b"), block("c"))
return false on first block -> a@0,b@3,c@6
return false at root child  -> a@0,b@3,c@6
```
- 建议：删除 L293-L301 的错误推断与「隐患」段落，只保留 L303-L315 的正确结论。

#### [硬错] 四分支穷尽检查被写成「第七种 content.type」
- 位置：L66-L82、L89
- 原文：> `如果四种分支之外还有第七种 content.type，编译期就会报错。`
- 问题：代码只有四个分支（无 content / string / 数组 / tableContent），第五种之外的类型不可能被称为「第七种」，与同段「四种分支」自相矛盾。
- 建议：改成「第五种」或「四种之外的新类型」。

#### [严谨性] 标注为 `descendants` 实现的代码与真实源码不符
- 位置：L303-L313
- 原文：> `descendants 的实现是：` 后接一段手写 for 循环
- 问题：prosemirror-model 1.25.13 的 `Node.descendants` 并不含该循环，而是委托 `nodesBetween`；回调签名也不同（真实为 4 个参数）。结论虽对，引用源码不准确。
- 证据/复现：
```
$ grep -n -A3 'key: "descendants"' node_modules/prosemirror-model/dist/index.cjs
933: value: function descendants(f) {
934:   this.nodesBetween(0, this.content.size, f);
935: }
```
- 建议：按真实源码改写，或注明这是「等价简化伪代码」。

### 3. 深入前端-飞书文档-块命令的原子性与撤销边界.md
#### [硬错] 参考文档里的 Tiptap Editor API 链接已 404
- 位置：L303
- 原文：> `- https://www.tiptap.dev/api/core/editor`
- 问题：与篇 1 同一坏链，curl 与 WebFetch 均确认 404。
- 证据/复现：
```
$ curl -sIL -o /dev/null -w '%{http_code}' --max-time 12 https://www.tiptap.dev/api/core/editor
404
$ WebFetch → Page Not Found
```
- 建议：替换为 `https://tiptap.dev/docs/editor/api/editor`。

### 4. 深入前端-飞书文档-块操作命令与撤销栈的边界.md
#### [硬错] 声称查询模式会留下「脏 tr」，与 `state.tr` 每次新建的语义及本篇后文冲突
- 位置：L53（对照 L148、篇 3 的 L53/L235）
- 原文：> `如果命令里先 tr.insert(...) 再判断条件，查询模式下也会改 tr（虽然没 dispatch，但 state.tr 是一个可变的草稿），第二次查询就会拿到脏状态。`
- 问题：`state.tr` 是 getter，每次访问生成基于当前 doc 的新 Transform；未 dispatch 的草稿不进入 state，下一次查询不会「变脏」。本篇 L148 自己也写了「没有 dispatch 就不会影响 EditorState」，篇 3 的 L53/L235 更明确说每次新建。这里把「副作用」错归给查询模式。
- 证据/复现：`/tmp/b48/node pmcheck.cjs`：
```
tr identity equal? false
t1 text XABCD | t2 text YABCD | state text ABCD
```
- 建议：改为「查询模式不应建事务，以免构造无效 Transform、浪费计算并掩盖判据遗漏」，删掉「脏状态」。

#### [硬错] 「实际删掉宽度 = nodeSize + 2」与实测 doc.nodeSize 差值不符
- 位置：L133、L599、L601
- 原文：> `实际宽度比 node.nodeSize 多 2（两个边界位）`；L601 `所以一段 tr.delete 实际删掉的宽度是 node.nodeSize + 2`。
- 问题：按文中给出的范围 `tr.delete(pos-1, pos+node.nodeSize+1)` 实测，ProseMirror 会修复相邻边界 token，`doc.nodeSize` 实际减少量等于 `node.nodeSize`，不是 `nodeSize + 2`。而 `removedSize` 累加的正是这个实测差值，所以「差值法免疫结构变化」的理由不能靠「多 2」成立。
- 证据/复现：`/tmp/b48/node delcheck.cjs`（与文中同样的 doc>blockGroup>blockContainer 结构）：
```
b pos 6 nodeSize 5
nodeSize 5 before 19 after 14 diff 5 claim diff nodeSize+2? false
```
- 建议：改为「删除区间宽度为 nodeSize+2，但 PM 重建相邻边界，文档净减少 nodeSize；实测差值法仍成立」。

#### [硬错] Demo 的「误删」检查把正确实现判为误删、错误实现判为正常
- 位置：L455-L456、L472-L485、L524
- 原文：> `useOffset = false 时直接用初始位置，日志会打印出两个不同的数字，hit 检查会发现实际命中数与期望不符。`
- 问题：按 Demo 原样复现，`useOffset=true` 时 `hit=[b2,b3,b4]` 触发「误删」，而 `useOffset=false` 时 `hit=[b2,b4]` 反而不报警；且 `doc` 始终按 ids 过滤，两种模式结果完全相同，根本没有演示出「删错块」。结论与代码相反。
- 证据/复现：`/tmp/b48/node b4demo.cjs`（选 b2、b4）：
```
useOffset=true targets [ 'b2', 'b4' ] hit [ 'b2', 'b3', 'b4' ] mismatch? true doc [ 'b1', 'b3', 'b5', 'b6' ]
useOffset=false targets [ 'b2', 'b4' ] hit [ 'b2', 'b4' ] mismatch? false doc [ 'b1', 'b3', 'b5', 'b6' ]
```
- 建议：让 `doc` 按 `actualPos` 真正删除命中块，并修正 `hit` 的区间判定；或删掉「误删」结论，只保留日志对比。

#### [存疑] 「setMeta('addToHistory', false) 与 appendTransaction 等价」缺少被审仓库源码支撑
- 位置：L299、L670
- 原文：> `两种做法等价：前者在事务产生之后拦一道，后者在事务产生时标记。`
- 问题：`addToHistory=false` 只影响 prosemirror-history 的入栈判断（该键真实存在，见 `prosemirror-history/dist/index.cjs:249`），而 `appendTransaction`/`filterTransaction` 会增删或拦截事务，二者作用面不同。发布版 `@blocknote/core@0.57.1` 的删除实现用的是 `e.delete(d.pos, d.pos + t.nodeSize)` ＋ mapping，而非文中手算偏移，说明版本口径可能不同。缺证据：被审仓库 `UniqueID.ts` 的新旧两版实现，才能判定这里的「等价」是否成立。
- 证据/复现：
```
$ grep -n 'addToHistory' node_modules/prosemirror-history/dist/index.cjs
249: } else if (tr.getMeta("addToHistory") !== false && ...
$ grep -o 'e.delete(d.pos, d.pos + t.nodeSize)' bn/package/dist/src-DksfoQmN.js | head -1
e.delete(d.pos, d.pos + t.nodeSize)
```
- 建议：补源码摘录；无证据时把「两种做法等价」降格为「都用于把程序化变更挡在本地历史之外，但机制不同」。

#### [严谨性] 对 `pos - 1` / `+ node.nodeSize + 1` 落在哪里的描述不准
- 位置：L76、L601
- 原文：> `pos - 1 往前进一位是容器开启标记，+ node.nodeSize + 1 往后再一位是闭合标记。`
- 问题：实测 `descendants` 给出的 `pos`（示例中 b@6）已是该容器自身的起点；`pos-1` 是前一个兄弟的闭合位，`pos+nodeSize+1` 是后一个兄弟的开启位，ProseMirror 在切片的边界修复中重建了 token。公式可用，但「删的是本容器开闭标记」的解释不严谨。
- 证据/复现：`/tmp/b48/node delcheck.cjs`：
```
a pos 1 nodeSize 5 / b pos 6 nodeSize 5 / c pos 11 nodeSize 5
source formula range 5 12 => doc(blockGroup(blockContainer("A"), blockContainer("C")))
```
- 建议：改述为「多删相邻边界位，由 PM 的边界归一化修复」。

### 5. 深入前端-飞书文档-对外 HTML 序列化的类名剥离与属性白名单.md
#### [硬错] 「七个排除项一个都没进结果」与紧邻的输出自相矛盾
- 位置：L132-L135（对照 L177-L180 的 DENY 集合）
- 原文：> `七个排除项一个都没进结果`；示例代码输出 `<h2 class="featured" data-editable="true" data-style="s0" ...>`
- 问题：`data-editable` 正是七项排除之一（L179），却出现在示例输出里。本篇 L78 与 L265 已正确解释「内层预置的 data-editable 不在候选集中所以保留」，因此这里的总结句与输出和自己的解释都冲突。
- 证据/复现：
```
$ sed -n '132,136p' <篇5> → 七个排除项一个都没进结果 + data-editable="true"
$ sed -n '179p' <篇5> → 'data-id', 'data-index', 'data-editable',
```
- 建议：改为「来自块容器与包裹元素的排除项均未落地，内层原有的 data-editable 按设计保留」。

#### [硬错] Demo 输出声称「class 只剩 featured」，实际运行后没有任何 class
- 位置：L203-L210、L221
- 原文：> `输出是一行干净的段落：class 只剩 featured，data-id 与 data-index 被挡住……`
- 问题：Demo 中 `featured` 挂在外层 `wrapper.className = 'bn-block-content featured'` 上，包裹层被 `append(...childNodes)` 丢弃；内层 `p` 只有 `bn-inline-content`，清理后 class 属性被删除。实测输出无 class。
- 证据/复现：`/tmp/b48/node b5demo.mjs`（原文脚本，happy-dom 15.11.7）：
```
ACTUAL:  <p data-align="center" data-custom="keep-7">hello</p>
CLAIMED: <p class="featured" data-align="center" data-custom="keep-7">hello</p>
```
- 建议：把 L221 改成「外层 featured 随包裹层丢弃，内层 class 被清空」，或把 featured 放到内层以匹配原描述。

#### [存疑] 「七项排除含 data-index」「非包裹分支不清理」与发布版源码不一致
- 位置：L20、L76-L78、L263-L265
- 原文：> `过滤七种编辑器属性`；`data-index` 被列为排除项；`非包裹分支……既不剥类名也不筛属性，连 data-id 都会原样留在结果里`。
- 问题：`@blocknote/core@0.57.1` 的对外序列化 filter 只排除 6 项（无 `data-index`），且 else 分支会 `removeAttribute("data-node-type")` 与 `removeAttribute("data-id")`。可能是课程仓库版本不同，缺证据：被审仓库 `serializeBlocksExternalHTML.ts` 原文及版本号，定性前必须提供。
- 证据/复现：
```
$ grep -o 'let e = \[[^]]*\].filter((e) => e.name.startsWith("data")[^;]*' bn/package/dist/extensions-CEgexSyF.js
... data-node-type ... data-id ... data-editable)   # 6 项，无 data-index
$ grep -o 'else b.append(v.dom).*' bn/package/dist/extensions-CEgexSyF.js
else b.append(v.dom), _ && (x?.removeAttribute("data-node-type"), x?.removeAttribute("data-id"), ...
```
- 建议：补被审仓库的源码行号与版本；若版本不同，在文中显式标注口径。

#### [严谨性] 参考文档里的 DOMRect 与本篇内容无关
- 位置：L315
- 原文：> `- https://developer.mozilla.org/en-US/docs/Web/API/DOMRect`
- 问题：全文没有矩形/坐标/布局读取逻辑，链接 200 但名实不符，属参考清单残留。
- 证据/复现：
```
$ grep -n 'DOMRect' <篇5>
315:- https://developer.mozilla.org/en-US/docs/Web/API/DOMRect
$ curl -sIL -o /dev/null -w '%{http_code}' https://developer.mozilla.org/en-US/docs/Web/API/DOMRect → 200
```
- 建议：删除该条，或换成 `Element.attributes` / `NamedNodeMap` 等真正用到的 API。
