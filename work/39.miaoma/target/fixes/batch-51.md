# Batch 51 修复记录
> 输入报告：batches/batch-51.md
> 修订稿：blog/13-飞书文档/（5 篇）

## 汇总

| 文件 | 报告硬错 | 已修硬错 | 报告存疑 | 已修存疑 | 保留存疑 | 报告严谨性 | 已修严谨性 |
|---|---|---|---|---|---|---|---|
| 组件替换契约与默认界面装配 | 3 | 3 | 0 | 0 | 0 | 0 | 0 |
| 编辑器分层的包职责与依赖方向 | 2 | 2 | 1 | 0 | 1 | 1 | 1 |
| 编辑器实例的上下文注入与生命周期 | 1 | 1 | 1 | 0 | 1 | 1 | 1 |
| 节点唯一ID的生成冲突与持久化机制 | 3 | 3 | 0 | 0 | 0 | 0 | 0 |
| 表格块的 schema 边界与行列手柄交互 | 5 | 5 | 0 | 0 | 0 | 0 | 0 |
| 合计 | 14 | 14 | 2 | 0 | 2 | 2 | 2 |

说明：报告条目合计 18 条（硬错 14、存疑 2、严谨性 2），逐条处理完毕；已修 16、保留 2。保留的 2 条存疑均为 Chrome DevTools 文档链接，修订会话内 WebFetch 访问 developer.chrome.com 与报告作者的 curl 同样失败（网络限制），无法取得可达性证据，按口径保留原文。

## 逐篇处理

### 1. 深入前端-飞书文档-组件替换契约与默认界面装配.md

#### 报告 [硬错] 外层 `ComponentsContext.Provider` 覆盖示例会被 `DocView` 内层同名 Provider 遮蔽
- 处理：已修
- 原文位置：L124-L125；L244-L246
- 新稿位置：L113-L132（DocView 片段）、L135（两层分工说明）、L236（覆盖示例说明）、L301（API 速览 DocView 语义行）
- 改动：按报告建议的第一种方案——`DocView` 片段增加 `const outerComponents = useContext(ComponentsContext)`，内层 Provider 改为 `value={outerComponents ?? components}`，调用方外层注入的 `myComponents` 被透传，不再被默认常量遮蔽；「替换的实际效果」一节与 API 速览同步补写透传语义，保证示例自洽。内层默认常量 `components`、`useMemo` 合并逻辑等未被点名的代码保持原样。

#### 报告 [硬错] 运行时 Demo 的互斥断言允许 `children` 与 `label` 同时传入
- 处理：已修
- 原文位置：L356-L363；L458-L460
- 新稿位置：L360-L367（assertExclusive）、L466（代码说明）
- 改动：`assertExclusive` 增加 `if (hasChildren && hasLabel) throw new Error('Button 的 children 与 label 互斥，不能同时给')`；代码说明同步改为「编译期挡住两种非法组合，运行时对这两种情况都抛错」，与类型层及标准答案口径一致。

#### 报告 [硬错] `useComponentsContext` 返回类型自相矛盾且与真实源码不符
- 处理：已修
- 原文位置：L276-L284
- 新稿位置：L286
- 改动：注意行改为「实现里用 `useContext(ComponentsContext)!` 断言非空，但公开的返回类型仍含 `undefined`，运行时仍可能为空」；上一行签名 `useComponentsContext(): Components | undefined` 与真实 BlockNote 0.57.1 声明一致，保留不动。

### 2. 深入前端-飞书文档-编辑器分层的包职责与依赖方向.md

#### 报告 [硬错] `react` 依赖 `shadcn` 的方向写反
- 处理：已修
- 原文位置：L40；L52-L59
- 新稿位置：L37-L44（第一张 mermaid）、L55-L56（职责表两行）、L198-L206（第二张 mermaid）、L260（复杂度「七条边」）
- 改动：按报告建议把依赖边改为 `SHADCN --> REACT`、`SHADCN --> CORE`：第一张图删除 `REACT --> SHADCN`、补 `WEB --> SHADCN` 与两条 shadcn 出边；职责表 `react` 允许依赖改为仅 `core`，`shadcn` 改为 `core`、`react`、`shadcn-ui`；复杂度一行的合法边计数随之由「七条」改为「八条」（该数字是图的直接读数，不改会与修正后的图矛盾）。

#### 报告 [硬错] `pnpm ls` 参考链接 404
- 处理：已修
- 原文位置：L473
- 新稿位置：L479
- 改动：链接改为报告复测返回 200 的 `https://pnpm.io/cli/list`，链接文字 `pnpm · ls`（有效命令别名）保留。

#### 报告 [存疑] Chrome DevTools Coverage 链接未能取得可达性证据
- 处理：保留
- 原文位置：L474
- 新稿位置：L480
- 改动：未改。本会话用 WebFetch 复测 `https://developer.chrome.com/docs/devtools/coverage`，与报告作者一样无法建立连接（WebFetch 本地回退被禁用、网络限制），拿不到 HTTP 状态证据。
- 缺什么证据：需要可达网络环境下对该 URL 的 HTTP 状态码或抓取结果，才能判定链接有效或替换为可访问的等价文档链接。

#### 报告 [严谨性] 两张依赖图不一致
- 处理：已修
- 原文位置：L37-L43；L194-L200
- 新稿位置：L37-L46；L198-L206
- 改动：两张图的合法边集合统一为同一组（WEB→REACT/SHADCN/UI，REACT→CORE，SHADCN→REACT/CORE/UI，SERVER→CORE），并删除第一张图的自环「CORE -.不依赖任何上层.-> CORE」。第二张图未按建议改为纯文字引用，原因：质检脚本要求代码块数不少于原文，删除 mermaid 会触发硬性 FAIL；改为两图边集合完全一致（第二张补一句「这张图与开头那张的合法边集合完全一致」），同样消除「同一篇文章两图矛盾」的问题。自环删除后，其后的解释句改写为「`core` 在图里没有任何指向 `react`、`shadcn`、`web` 的边：它是整张图的叶子」，叶子结论保留。

### 3. 深入前端-飞书文档-编辑器实例的上下文注入与生命周期.md

#### 报告 [硬错] Demo 勾选「原地修改」后第一次点击并不显示「引用相同，React 会跳过」
- 处理：已修
- 原文位置：L946；L1117-L1123；L1168
- 新稿位置：L952（运行说明第三条）、L1174（代码说明）
- 改动：按报告建议的第二种方案，把说明改写为可复现的真实时序：运行说明与代码说明均写明「第一次点击仍显示『新引用，已刷新』（订阅刚切换，`rendered` 里还没有与 `pluginState` 相同的引用可比），从第二次点击起提示变成『引用相同，React 会跳过』」。Demo 代码逻辑本身与报告复现输出一致，未改。

#### 报告 [存疑] 两处 Chrome DevTools 链接未能取得可达性证据
- 处理：保留
- 原文位置：L1393-L1394
- 新稿位置：L1399-L1400
- 改动：未改。WebFetch 对 `developer.chrome.com/docs/devtools/performance` 与 `.../memory` 均无法建立连接，与报告作者的 curl 超时一致。
- 缺什么证据：需要可达网络环境下的 HTTP 状态码或抓取结果；若最终确认不可达，应替换为可访问的等价 DevTools 文档链接。

#### 报告 [严谨性] 「挂载调用返回」的日志顺序说法在 Demo 中不可观察
- 处理：已修
- 原文位置：L1026-L1040；L1159-L1160
- 新稿位置：L1032-L1052（demo 的 `mount`）、L1166-L1167（代码说明不变）
- 改动：按报告建议的第一种方案，给 demo 的 `mount()` 在 `queueMicrotask(...)` 注册之后补一条同步日志「挂载调用返回 #N（建视图已排入微任务）」。这样「去掉 `queueMicrotask` 后『视图已创建』先于『挂载调用返回』」的顺序对照可在日志中直接观察：保留微任务时「挂载调用返回」在前，去掉后顺序反转。原有代码说明该句按原文保留，现在与 Demo 可观察行为一致。

### 4. 深入前端-飞书文档-节点唯一ID的生成冲突与持久化机制.md

#### 报告 [硬错] 文末残留模板评分行
- 处理：已修
- 原文位置：L756
- 新稿位置：已删除（原 L754 总结最后一条之后直接结束）
- 改动：删除「相关度：100%。是否需要继续：否。代码是否可运行：是。」整行。

#### 报告 [硬错] Tiptap Extension API 参考链接 404
- 处理：已修
- 原文位置：L730
- 新稿位置：L729
- 改动：链接改为报告复测返回 200 的 `https://tiptap.dev/docs/editor/api/extensions`。

#### 报告 [硬错] `Object.prototype.hasOwnProperty` 的链接指向 `Object.hasOwn`
- 处理：已修
- 原文位置：L723
- 新稿位置：L722
- 改动：按报告建议的第一种方案，链接改为 MDN `Object/hasOwnProperty`（与正文及表格第一列的 `Object.prototype.hasOwnProperty` 名实一致）；正文代码 `Object.prototype.hasOwnProperty.call(seen, key)` 未动。

### 5. 深入前端-飞书文档-表格块的 schema 边界与行列手柄交互.md

#### 报告 [硬错] `ignoreMutation` 语义解释反了
- 处理：已修
- 原文位置：L176-L178；L197
- 新稿位置：L183（解释段；代码本体 L182-L184 未改）
- 改动：解释改为「ProseMirror 规定 `ignoreMutation` 返回 `true` 表示该变更可安全忽略；变更发生在内部容器里时，`!closest(...)` 为 `false`，交给父类按 ProseMirror 的规则判断；发生在外壳上时直接返回 `true`，被忽略而不是上报」。代码本身 `return !(record.target as HTMLElement).closest('.tableWrapper-inner') || super.ignoreMutation(record)` 语义正确，保持原样，只修正文字解释。

#### 报告 [硬错] Demo 的 `rowIndex` 恒为 -1
- 处理：已修
- 原文位置：L531-L533；L568-L572
- 新稿位置：L537-L538
- 改动：`rowIndex` 计算改为 `Array.prototype.indexOf.call(cell.parentElement.parentElement.children, cell.parentElement)`（在 `tbody.children` 里查行节点）；`colIndex` 与日志打印逻辑不变，命中坐标恢复正确。

#### 报告 [硬错] Demo 声称改 `colgroup`，实际没有任何 `colgroup`
- 处理：已修
- 原文位置：L576；L590-L594；L607
- 新稿位置：L582
- 改动：按报告建议的第二种方案（改说明而非补 colgroup），demo 内注释改为「列宽拖拽：只改单元格的 width 样式，不动文档结构」，与循环实际改 `row.children[index].style.width` 一致；L607 代码说明原本就写「拖拽只改 `style.width`」，按原文保留。

#### 报告 [硬错] `TableView` 构造函数签名多写了第三个参数
- 处理：已修
- 原文位置：L430-L434
- 新稿位置：L439
- 改动：构造签名改为 `new TableView(node, defaultCellMinWidth)`，与 prosemirror-tables 1.8.5 / 1.3.4 类型定义一致；下方示例子类的 `constructor(node, cellMinWidth)` 属于自定义子类参数命名，未动。

#### 报告 [硬错] 「ProseMirror 表格命令」参考链接锚点不存在
- 处理：已修
- 原文位置：L749
- 新稿位置：L755
- 改动：按报告建议改为 `prosemirror-tables` 的 GitHub 仓库链接 `https://github.com/ProseMirror/prosemirror-tables`（`addRowBefore`、`mergeCells` 等命令由该包导出，仓库 README 即其文档），删除不存在的 `prosemirror.net/docs/ref/#commands` 锚点链接。与上一行的 GitHub 链接 URL 相同但用途列不同，属可接受的重复引用。

## 残留清理（额外优化，报告未点名）

- 处理：已修
- 原文位置：编辑器分层的包职责与依赖方向.md L21
- 新稿位置：L27
- 改动：删除跨篇引用式表述「后面几篇讲的」，改为「schema、节点、协同的设计，全部建立在这个骨架上」。其余 4 篇经扫描无「课时/课上/素材里/转写稿/稿中/同学/存量篇章/本组/收束篇/对应篇目/上一篇/下一篇」命中；各篇【追问】小节均带答案，无孤立追问；文末模板评分行仅第 4 篇一处（已随报告条目删除）。front-matter 与 H1：5 篇均无 front-matter，H1 与文件名一致，未改动。
