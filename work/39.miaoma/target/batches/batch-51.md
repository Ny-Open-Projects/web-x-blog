# Batch 51 第一遍检查报告
> 审核范围：13-飞书文档，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---:|---:|---:|---|
| 深入前端-飞书文档-组件替换契约与默认界面装配.md | 3 | 0 | 0 | 需修 |
| 深入前端-飞书文档-编辑器分层的包职责与依赖方向.md | 2 | 1 | 1 | 需修 |
| 深入前端-飞书文档-编辑器实例的上下文注入与生命周期.md | 1 | 1 | 1 | 需修 |
| 深入前端-飞书文档-节点唯一ID的生成冲突与持久化机制.md | 3 | 0 | 0 | 需修 |
| 深入前端-飞书文档-表格块的 schema 边界与行列手柄交互.md | 5 | 0 | 0 | 需修 |

## 逐篇明细

### 1. 深入前端-飞书文档-组件替换契约与默认界面装配.md
#### [硬错] 外层 `ComponentsContext.Provider` 覆盖示例会被 `DocView` 内层同名 Provider 遮蔽
- 位置：L124-L125；L244-L246
- 原文：> `<ComponentsContext.Provider value={components}>`；后文示例 `<ComponentsContext.Provider value={myComponents}><DocView editor={editor} /></ComponentsContext.Provider>`
- 问题：`DocView` 自己注入了 `ComponentsContext`，其内层 `value={components}` 会把调用方外层传入的 `myComponents` 覆盖掉，示例中“整个工具栏换实现”不会生效。
- 证据/复现：
  ```text
  $ node -e "React.createElement(C.Provider,{value:'myComponents'},React.createElement(DocView))"
  <span>default</span>
  ```
- 建议：让 `DocView` 读取并透传外层 `ComponentsContext`，或提供 `components` prop；否则应删除该覆盖示例。

#### [硬错] 运行时 Demo 的互斥断言允许 `children` 与 `label` 同时传入
- 位置：L356-L363；L458-L460
- 原文：> `assertExclusive` 只检查 `!hasChildren && !hasLabel`；代码说明称“两者语义一致”。
- 问题：类型层声称挡住“两个都给”，但 Demo 的运行时版本对双传返回 `true`，语义并不一致；也和 L533-L537 的标准答案冲突。
- 证据/复现：
  ```text
  $ node assertExclusive.js
  both: true
  neither: Button 需要 children 或 label 之一
  ```
- 建议：在 `assertExclusive` 中增加 `if (hasChildren && hasLabel) throw ...`，并同步修改说明。

#### [硬错] `useComponentsContext` 返回类型自相矛盾且与真实源码不符
- 位置：L276-L284
- 原文：> 签名为 `useComponentsContext(): Components | undefined`；下一行又称“返回值类型不带 `undefined`”。
- 问题：同一段同时给出两种返回类型；真实 BlockNote 声明为 `Components | undefined`，内部非空断言不改变返回类型。
- 证据/复现：
  ```text
  $ grep -n "useComponentsContext" blocknote-react-0.57.1/package/types/src/editor/ComponentsContext.d.ts
  439:export declare function useComponentsContext(): Components | undefined;
  ```
- 建议：将 L280 改为“内部使用 `!` 断言，但公开返回类型仍含 `undefined`”。

### 2. 深入前端-飞书文档-编辑器分层的包职责与依赖方向.md
#### [硬错] `react` 依赖 `shadcn` 的方向写反
- 位置：L40；L52-L59
- 原文：> 表格写 `react` 允许依赖 `core`、`shadcn`；图中 `REACT --> SHADCN`。
- 问题：真实依赖方向是 `shadcn` 依赖 `react`；`react` 不应依赖 UI 包，否则破坏“上层依赖下层”的结论，并可能形成循环。
- 证据/复现：
  ```text
  $ npm view @blocknote/react@0.24.0 dependencies --json
  {"@blocknote/core":"^0.24.0"}
  $ npm view @blocknote/shadcn@0.24.0 dependencies --json
  {"@blocknote/core":"^0.24.0","@blocknote/react":"^0.24.0"}
  ```
- 建议：把依赖边改为 `SHADCN --> REACT`、`SHADCN --> CORE`，并更新表格与总结。

#### [硬错] `pnpm ls` 参考链接 404
- 位置：L473
- 原文：> `[pnpm · ls](https://pnpm.io/cli/ls)`
- 问题：链接失效。
- 证据/复现：
  ```text
  $ curl -sSL -o /dev/null -w '%{http_code}' https://pnpm.io/cli/ls
  404
  $ curl -sSL -o /dev/null -w '%{http_code}' https://pnpm.io/cli/list
  200
  ```
- 建议：改为 `https://pnpm.io/cli/list`。

#### [存疑] Chrome DevTools Coverage 链接未能取得可达性证据
- 位置：L474
- 原文：> `[DevTools · Coverage](https://developer.chrome.com/docs/devtools/coverage)`
- 问题：本地 curl 三次均连接超时，无法判定是网络限制还是链接失效；缺可达的 HTTP 状态或 WebFetch 结果才能定性。
- 证据/复现：
  ```text
  $ curl -sSIL --max-time 20 https://developer.chrome.com/docs/devtools/coverage
  curl: (28) Connection timed out after 20131 milliseconds
  ```
- 建议：换网络环境复测；若仍失败，改用可访问的 Chrome DevTools 文档链接。

#### [严谨性] 两张依赖图不一致
- 位置：L37-L43；L194-L200
- 原文：> 第一张图有 `CORE -.不依赖任何上层.-> CORE`；第二张图有 `WEB --> SHADCN`。
- 问题：同一篇文章两张图给出的合法边集合不同；第一张缺 `WEB --> SHADCN` 却多出自环，第二张去掉自环并补上该边。
- 证据/复现：
  ```text
  $ python3 compare_mermaid.py
  D1 [... 'SHADCN->UI', 'SERVER->CORE', 'CORE->CORE']
  D2 [... 'WEB->SHADCN', 'WEB->UI', ...]
  ```
- 建议：保留一张权威依赖图，另一张改为引用；不要同时画自环作为“叶子节点”说明。

### 3. 深入前端-飞书文档-编辑器实例的上下文注入与生命周期.md
#### [硬错] Demo 勾选“原地修改”后第一次点击并不显示“引用相同，React 会跳过”
- 位置：L946；L1117-L1123；L1168
- 原文：> 运行说明称“勾选原地修改后点『切换 show』，界面不刷新”。
- 问题：`rendered` 在切换订阅时被重置为 `null`，第一次 `same=false`，因此页面仍打印“新引用，已刷新”；声称的首次表现无法复现。
- 证据/复现：
  ```text
  $ node demo3.js
  stateOut2: show = true（新引用，已刷新）
  stateOut2: show = false（引用相同，React 会跳过）
  ```
- 建议：切换订阅时不要把 `rendered` 清空，或在说明中写清“从第二次点击起”才出现该提示。

#### [存疑] 两处 Chrome DevTools 链接未能取得可达性证据
- 位置：L1393-L1394
- 原文：> `Chrome DevTools · Performance` / `Chrome DevTools · Memory` 官方文档链接。
- 问题：本地 curl 均连接超时，不能据此判定 404；缺可达响应状态或 WebFetch 结果才能定性。
- 证据/复现：
  ```text
  $ curl -sSIL --max-time 20 https://developer.chrome.com/docs/devtools/performance
  curl: (28) Connection timed out after 20001 milliseconds
  ```
- 建议：换网络环境复测或替换为可访问链接。

#### [严谨性] “挂载调用返回”的日志顺序说法在 Demo 中不可观察
- 位置：L1026-L1040；L1159-L1160
- 原文：> “去掉 `queueMicrotask`，日志顺序会变成『视图已创建』先于『挂载调用返回』”。
- 问题：Demo 没有输出“挂载调用返回”这条日志，无法按文中描述观察该顺序；只能看到 `create` 与“视图已创建”。
- 证据/复现：
  ```text
  $ node demo3-mount-log.js
  create #1
  视图已创建 #1（微任务里）
  ```
- 建议：给 `mount()` 增加“挂载调用返回”日志，或改写为“视图创建被推迟到微任务”。

### 4. 深入前端-飞书文档-节点唯一ID的生成冲突与持久化机制.md
#### [硬错] 文末残留模板评分行
- 位置：L756
- 原文：> `相关度：100%。是否需要继续：否。代码是否可运行：是。`
- 问题：这是审核/生成模板残留，不应出现在正文结尾；且“代码是否可运行：是”没有覆盖前文对源码片段省略导入的限定。
- 证据/复现：
  ```text
  $ grep -nE "相关度|是否需要继续|代码是否可运行" article4.md
  756:相关度：100%。是否需要继续：否。代码是否可运行：是。
  ```
- 建议：删除 L756。

#### [硬错] Tiptap Extension API 参考链接 404
- 位置：L730
- 原文：> `[Tiptap 文档](https://tiptap.dev/docs/editor/api/extension)`
- 问题：该 URL 返回 404。
- 证据/复现：
  ```text
  $ curl -sSL -o /dev/null -w '%{http_code}' https://tiptap.dev/docs/editor/api/extension
  404
  $ curl -sSL -o /dev/null -w '%{http_code}' https://tiptap.dev/docs/editor/api/extensions
  200
  ```
- 建议：改为有效的 `https://tiptap.dev/docs/editor/api/extensions` 或对应子页。

#### [硬错] `Object.prototype.hasOwnProperty` 的链接指向 `Object.hasOwn`
- 位置：L723
- 原文：> `Object.prototype.hasOwnProperty` | 去重哈希表查询 | `[MDN · Object.hasOwn](...)`
- 问题：正文使用 `Object.prototype.hasOwnProperty.call(...)`，但链接文档讲的是不同的静态方法 `Object.hasOwn()`，名实不符。
- 证据/复现：
  ```text
  $ WebFetch https://developer.mozilla.org/.../Object/hasOwn
  标题: Object.hasOwn() - JavaScript | MDN
  备注: Object.hasOwn() 旨在取代 Object.prototype.hasOwnProperty()
  ```
- 建议：链接改为 MDN `Object/hasOwnProperty`，或把正文与表格统一为 `Object.hasOwn`。

### 5. 深入前端-飞书文档-表格块的 schema 边界与行列手柄交互.md
#### [硬错] `ignoreMutation` 语义解释反了
- 位置：L176-L178；L197
- 原文：> `return !closest('.tableWrapper-inner') || super.ignoreMutation(record)`；解释称“在外壳上的变更直接上报”。
- 问题：ProseMirror 规定 `ignoreMutation` 返回 `true` 表示可安全忽略；外壳上的变更因 `!closest(...) === true` 被忽略，不是上报。
- 证据/复现：
  ```text
  $ WebFetch https://prosemirror.net/docs/ref/#view.NodeView.ignoreMutation
  Return false if the editor should re-read ... true if it can safely be ignored.
  ```
- 建议：改为“内部容器交给父类判断，外壳变更被忽略”。

#### [硬错] Demo 的 `rowIndex` 恒为 -1
- 位置：L531-L533；L568-L572
- 原文：> `const rowIndex = Array.prototype.indexOf.call(cell.parentElement.children, cell.parentElement)`
- 问题：在行节点的子元素里查找行节点本身，结果必然为 -1；应查 `tbody.children`。日志打印的命中坐标因此错误。
- 证据/复现：
  ```text
  $ node demo5-rowindex.js
  cell text: table
  rowIndex/colIndex: -1 0
  correct row index: 1
  ```
- 建议：改成 `Array.prototype.indexOf.call(cell.parentElement.parentElement.children, cell.parentElement)`。

#### [硬错] Demo 声称改 `colgroup`，实际没有任何 `colgroup`
- 位置：L576；L590-L594；L607
- 原文：> “列宽拖拽：只改 `colgroup` 的宽度”；代码 `row.children[index].style.width = next + 'px'`。
- 问题：HTML 中没有 `<colgroup>`，循环实际改的是每行的 `td/th` 宽度，说明与代码不符。
- 证据/复现：
  ```text
  $ node demo5-colgroup.js
  colgroup count: 0
  resize loop target: true
  ```
- 建议：补上 `<colgroup><col>...` 并改其宽度，或把说明改成“只改单元格样式”。

#### [硬错] `TableView` 构造函数签名多写了第三个参数
- 位置：L430-L434
- 原文：> `new TableView(node, cellMinWidth, skipRectCheck?)`
- 问题：1.8.5 与 1.3.4 的类型定义都只有两个参数，不存在文档中的 `skipRectCheck`。
- 证据/复现：
  ```text
  $ grep -n "constructor(node" prosemirror-tables-1.8.5/package/dist/index.d.ts
  662:    constructor(node: Node, defaultCellMinWidth: number);
  ```
- 建议：改为 `new TableView(node, defaultCellMinWidth)`。

#### [硬错] “ProseMirror 表格命令”参考链接锚点不存在
- 位置：L749
- 原文：> `[ProseMirror · 表格命令](https://prosemirror.net/docs/ref/#commands)`
- 问题：官方 ref 页面不存在 `id="commands"`，该锚点不会定位到表格命令文档；`addRowBefore`、`mergeCells` 等也由 `prosemirror-tables` 导出。
- 证据/复现：
  ```text
  $ curl -sSL https://prosemirror.net/docs/ref/ | python3 check_id.py
  commands id: False
  table-related ids: []
  ```
- 建议：删除该行或改为 `prosemirror-tables` 的 GitHub/API 文档链接。
