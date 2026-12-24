# REPORT-P4-DOUBTS-54：P4 存疑逐条裁决 第五十四批（g131）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g131 共 **36 条**存疑（WCN-613～662，去框架化组件目录），组文件共 45 张卡（含未列入存疑的 WCN-624/627/633/638/639/642/652/654/655 等）。
- 逐条读卡裁决：**修复 19 张**（WCN-613、614、615、617、619、621、623、625、630、634、636、637、640、641、644、647、648、656、658）；**不改 17 张**（见第 3 节）。
- 台账把多条标为「示意」，实读后多数属**确定缺陷/答文与代码口径不一致/缺实现**，故逐条修复并按需补答文口径。
- 口径原则：仅在「可观察行为与答文承诺不符」或「代码存在确定 bug（ReferenceError / 竞态 / 边界错误）」时改动；纯风格差异、宿主环境限制、答文已显式声明的简化（如 WCN-622 声明生产用解析器）一律不改。

## 2. 修复清单（19 张）

| 卡片 | 修复点 |
|---|---|
| WCN-613 | `getSheet` 里 `const s = new CSSStyleSheet()` 后 `return s`，但 `sheetCache.set(id, s)` 之前引用了未定义变量 `sheet`（`return sheet;`）→ 直接抛 ReferenceError，样式注入整体不可用；且 `new CSSStyleSheet()` 在非 constructable 环境会抛错但未捕获、`replaceSync` 失败后仍把**空表写进缓存**导致后续实例全部无样式；`root.adoptedStyleSheets = [sheet]` 是整表覆盖，同一 shadowRoot 注入第二个三方库会互踩；每次调用都 `appendChild` 新建挂载点导致重复挂载 → `getSheet` 改为整段 try/catch、失败返回 `null` 且不写缓存；`adoptedStyleSheets` 改为追加去重；挂载点用 `mountRegistry`（WeakMap<root, Map<id, mount>>）按 id 复用 |
| WCN-614 | 降级分支 `this.classList.add('ds-card--fallback')` 与答文「降级模式用 **data-fallback 标记**，样式用属性选择器约束」口径不一致 → 改为 `this.setAttribute('data-fallback', '')`；答文声明的「降级模式只加 class 未给 light-DOM 渲染实现」经核对为**不必实现**：无 Shadow 时 light DOM 天然可见，已补注释说明 |
| WCN-615 | `const sharedSheet = new CSSStyleSheet();` 声明在 `render` **之后**，函数体引用它形成 TDZ（`render` 先被调用即 ReferenceError）；`new CSSStyleSheet()` 在非 constructable 环境抛错未捕获，与本卡「能力探测驱动渐进增强」主旨矛盾 → `sharedSheet` 上移为 IIFE + try/catch 降级为 `null`，`adoptedStyleSheets` 赋值加 `&& sharedSheet` 守卫 |
| WCN-617 | 答文声明「`trackClick(el, expId)` 上报交互」并要求「用户无 id 时用会话 id」，实现却是 `trackClick(expId, version, userId)`（**缺 el 参数**）且 `assign` 未处理无 id → `trackClick` 补 `el` 首参并把 `el.tagName` 写入 payload 作归因；`assign` 用 `userId ?? this.sessionId` 兜底会话 id |
| WCN-619 | `this.pending` 单飞标志使**双 rAF 窗口内的后续交互事件被整段丢弃**（首帧后才恢复），且 `pending` 在回调里被置空后若 `performance.now()` 与 `e.timeStamp` 时基不一致会算出负延迟；答文承诺「取 P75 作为 INP」但实现**根本没有 P75 计算** → 去掉单飞丢弃、改为 `seen` WeakSet 按事件对象去重（同一事件不重复计时、不同事件不再被丢）；补 `p75()`；页面不可见时 rAF 不触发，用定时器兜底避免样本永久悬挂 |
| WCN-621 | `root.querySelector(\`[data-aria-clone="${id}"]\`)` 把**外部 id 直接拼进 CSS 选择器**，含引号/方括号即抛 SyntaxError；`clone.id = \`ds-aria-${id}\`` 未处理 id 含空格，会破坏 `aria-labelledby` 的空格分隔列表（引用指向不存在的元素）；「多 id 中一个悬空就 removeAttribute 后又可能 setAttribute（顺序纠缠）」实为真缺陷——悬空 id 会连带删掉整个属性 → 新增 `findRefTarget` 逐层向外查找（shadow root → host 链 → document）；克隆节点改用 `Map` 按 id 索引（不再拼选择器）；id 做 `replace(/[^\w-]/g,'_')` 归一；悬空引用逐个跳过，部分有效时只保留有效引用、全悬空才移除属性 |
| WCN-623 | `javascript\s*:` 只匹配「javascript 紧跟冒号」，**`java\tscript:`（制表符混淆）绕过**；未过滤 `@import`（外链样式表同样可外传数据）；过滤后残留空声明仍会写入 `style` 属性 → 归一化正则改为逐字符容忍空白/反斜杠（`j[\s\\]*a[\s\\]*v...`）、补 `@import` 过滤、`cleaned.trim()` 非空才写属性 |
| WCN-625 | `normalize` 把 `data-*` 客户端注入属性计入比对，造成**假阳性不一致**（WCN-621 的克隆节点就会引入 `data-aria-clone`）；`repair` 用 `innerHTML` 重建会丢失已挂载监听/已升级状态但原实现无任何说明 → `normalize` 过滤 `data-*`；`repair` 补注释明确重建语义并保留「修复后重验一次」闭环 |
| WCN-630 | `obs.observe(el.parentNode || document.body, ...)`：元素挂载前 `parentNode` 为 null 时观察 body，**挂载后实际父节点不是 body 则断开检测失效**；且父节点整体被移除时（子树未变）不触发回调 → 改为同时观察 `document.body` 与 `el.getRootNode()`（去重后各自 observe）；清理逻辑改为「先取快照再删除、逐个 try/catch」，保证**幂等**（重复触发不重复执行也不抛错）；`useSignalIn` 返回清理函数 |
| WCN-634 | 服务端把 `JSON.stringify(initial)` **原样嵌入 `<script type=application/json>`**，数据中含 `</script>` 会提前闭合标签造成 XSS → 新增 `serializeState`：转义 `<`/`>`/`&` 为 `\uXXXX` 并处理 U+2028/U+2029（JSON 语义不变，`JSON.parse` 仍可还原原值） |
| WCN-636 | `edges` 每次 `get()` 都 push，**原始边含重复**，`deg` 计数按重复边统计会把「有依赖」判错；输出 `edges` 用 `join('->')` 字符串（`a->b` 与 `a` + `->b` 不可区分）→ 采集端用 `edgeKeys` 去重并保留 `[effect, signal]` 二元组形式；`deg` 基于去重后边统计；`effectOf` 用 prev/currentEffect 栈式恢复，**嵌套 effect 不再丢失外层边归属**；orphan 判定去掉 `n.sets === 0` 条件（写过多但无人读的 signal 同样是死 signal）；补 `subscribe`/`notify` 使 `notify(name)` 有实现（原码调用了未定义函数） |
| WCN-637 | `row.textContent = data[i].name` 在 `i` 超出数据长度时**抛 TypeError**（滚动到末尾即崩）；scroll **无节流**，高频滚动重复排版；`pool[i - start]` 索引随 `start` 漂移导致池复用错位 → 文本赋值加越界保护；scroll 加 rAF 节流（同一帧只排一次）；注释明确「行内 signal 绑定应绑到行槽位而非数据项」 |
| WCN-640 | `obs.observe(el.parentNode || document.body, { childList: true })` 同样存在「元素未挂载时/父节点被整体移除时检测失效」；返回值 `() => { dispose(); obs.disconnect(); }` 与 MutationObserver 回调**可能重复调用 dispose** → 观察目标改为 `document.body` + `el.getRootNode()`（childList + subtree）；抽出 `stop()` 并用 `stopped` 标志保证**幂等** |
| WCN-641 | `storage` 监听**永不移除**（每次 persist 调用泄漏一个监听）；写入未判断值是否变化 → 跨标签页 storage 事件会触发「写 → 事件 → 回写 → 事件」的**回环** → 写前比对 `localStorage.getItem(key) !== text` 才写；storage 回调中仅在值真正变化时 `sig.set`；`persist` 返回清理函数（clearTimeout + removeEventListener） |
| WCN-644 | `effect(() => scheduler.schedule(() => console.log(double.get())))`：`double.get()` 在**调度回调内**读取，依赖收集期拿不到 `count`，`count.set(2)` 后 effect 不会重新入队，与答文「断言每次 flush 后的值 / sys.count.set(2) 仅入队」的承诺矛盾 → 改为在 effect 同步执行期读取 `const v = double.get()` 再入队调度；注释与示例输出同步更新 |
| WCN-647 | `signal` 内 `get()` 引用了**从未声明的 `active`** → 首次 `get()` 即 ReferenceError；深比较用 `JSON.stringify` **对键序敏感**（`{a:1,b:2}` 与 `{b:2,a:1}` 被判不等，触发无谓更新）→ 补 `let active = null;`（宿主框架约定）并注释；新增 `stableStringify`（键排序后序列化）替代裸 `JSON.stringify` |
| WCN-648 | 「批量修改多个 signal 期间暂停通知」未实现：`pending` 是 `Set` 且每次 `set` 都**新增一个闭包**，同一 signal 多次 set 会**重复通知**；快照存的是**引用而非快照**（对象被原地修改则回滚失效）；答文承诺的 `transaction(fn)` / `rollback()` **完全缺失** → `pending` 改 `Map<signal, fn>` 按 signal 去重（同一 signal 只通知一次）；快照用 `structuredClone` 并对不可克隆值回退为引用；补 `transaction(fn)`（抛错自动回滚、成功一次性提交）与 `rollback()`；嵌套事务仍只在外层提交 |
| WCN-656 | `openBlock` 写 `blockStack.push(currentBlock = [])` 把**新块压栈**，`closeBlock` 又 `currentBlock = blockStack.pop()` 弹出新块赋回 currentBlock——**栈语义颠倒**，嵌套 Block 时关闭内层会得到错误的 currentBlock，外层块丢失 → 改为 `openBlock` 压入**父块**、`closeBlock` 弹出父块并返回被关闭的块（栈空置 null），嵌套语义正确 |
| WCN-658 | 答文与评分点明确要求「静态节点收集并**从父节点替换引用**」，实现只打标 + 收集，**树结构未变** → 在 `walk` 中把已提升的静态子节点替换为 `{ type:'hoisted-ref', index, tag }` 引用，动态节点保留在原树（后序遍历顺序不变，根节点不提升策略不变） |

## 3. 不改清单（17 张）

| 卡片 | 裁决 |
|---|---|
| WCN-616 | AB 分桶用 `h*31+charCode` 稳定哈希 + `>>>0`，同一用户同 salt 结果一致，与答文「用稳定哈希而非随机数」一致；`dataset.expVersion` 为全局单值属答文显式设计（单实验场景），非缺陷 |
| WCN-618 | TCO/性能预算卡：`checkBudget` 遍历预算项输出 `{metric,limit,actual,pass}`，逻辑与答文「按 gzip 设预算并门禁」自洽；采集方式属答文未展开的口径说明 |
| WCN-620 | ARIA 陷阱卡：`attachInternals()` + `role`/`ariaLabel` + `delegatesFocus` + `focus()` 均为标准用法；`titleId` 固定值在**同一 shadow 树内**复用不构成跨实例 id 冲突（每个实例有独立 shadowRoot，id 作用域互不干扰），属示意简化 |
| WCN-622 | 答文已显式声明「CSS sanitize（禁用 url()/attr()）……生产用解析器」，`sanitizeCss` 为演示级正则，符合声明口径，不改 |
| WCN-628 | Signal/VDOM 取舍对比卡：`signalList` 为最小示意（`effect`/`signal` 为外部约定），无具体缺陷；答文明确「Signal 在依赖收集阶段就绑定 DOM 节点」，与代码自洽 |
| WCN-629 | Scoped Signal 上下文卡：`stores` 用 WeakMap、`inject` 沿 `parentNode || host` 逐层上溯（含 shadow host 链），与答文「providers 用 WeakMap<Host, SignalStore>」一致 |
| WCN-631 | 表单联动卡：`computed` 派生校验 + `effect` 消费，字段级 signal 与答文一致；`#err`/`#submit` 选择器为示意 |
| WCN-632 | 异步 Signal 卡：epoch 丢弃过期响应已实现，答文追问钩子明确「epoch 与 AbortController 两者常配合、面试官想听组合方案」，缺 Abort 不算缺陷；`state.set` 在 effect 内不产生自依赖（state 非 effect 依赖源） |
| WCN-635 | 调试工具链卡：`debugSignal` 记录 sets 次数与调用栈，`graph.nodes` 为 Map 统计源；`get: s.get` 解绑 this 依赖 signal 实现形态（闭包式 signal 无碍），属外部约定 |
| WCN-643 | 多租户卡：`TenantScope` 持 effects 集合与 store，`dispose()` 批量清理，registry 用 WeakMap 隔离租户；答文已说明「signal 本体仍被闭包持有」属预期 |
| WCN-645 | 测试时钟卡：`schedule`/`tick`/`flush`/`flushAsync`/`cancel` 与答文一致，相同时间按 seq 稳定排序、tick 内新增任务可被同轮处理；`flushAsync` 仅等一个微任务是实现取舍，答文未承诺覆盖宏任务 |
| WCN-646 | 泄漏排查卡：正例用 WeakMap + 显式 `unbind`，反例注释说明 Map 强引用问题；`trackedEffect` 统计存活数与答文「给 effect 打标统计存活数」一致 |
| WCN-649 | 选型卡：`OPTIONS` 表 + `pick` 打分，`stack==='vue'` 分支用 `reactIntegration==='none'` 判定 vue-ref 虽命名随意但结果正确（vue-ref 得分 10），与答文结论一致 |
| WCN-650 | 规范卡：`signal`/`computed`/`effect`/`provideScope`/`createResource` 均为外部约定的规范示例代码，答文本身声明「规范示意代码不自包含」，不构成缺陷 |
| WCN-659 | 编译器错误定位卡：`CompileError` 携带 offset 并按 `\n` 换算行列（`col = offset - lastIndexOf('\n')`），白名单 `['fn','call']` 为演示口径，答文已声明；VLQ 编码只在答文层面描述 |
| WCN-661 | 副作用分析卡：`analyzePurity` 不动点迭代传播 purity，`writesGlobal`/`throws` 为预标注元数据（真实实现走 AST，答文已说明）；环依赖由不动点迭代自然收敛，不改 |
| WCN-662 | slot 编译卡：`h` 最小工厂 + `slots.row({ item })` 作用域传递，与答文「slot 编译为函数 (props) => VNode」一致 |

## 4. 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g131.txt` → `touched 19 blocks 19 fails 0`。
- 实抽代码冒烟（`/tmp/tg131.mjs`，从卡片实际代码块抽取执行，JS 块以 AsyncFunction 注入 stub）：覆盖 19 张改动卡，`ALL OK (19 cards)`。
  - 断言摘要：WCN-613 共享缓存同 id 同 sheet / 多库共存 adoptedStyleSheets 追加为 2 / 同 id 重复调用挂载点数不变 / 非 constructable 走 `<style>` / replaceSync 失败返回 null 且不缓存；WCN-614 能力探测 full 档；WCN-615 probe 逐项 / full·lite·bare 三档 / 渲染抛错自动降 bare；WCN-617 同用户稳定 / 无 id 用会话 id 且稳定 / 曝光去重只报一次 / click 带 el 归因 `button`；WCN-619 双 rAF 后采样 1 条且 d=10 / 同事件不重复计时 / 异事件可再计 / p75=10；WCN-621 有效引用改写到 `ds-aria-ext` / 克隆 1 个 / 悬空引用被清理 / 幂等不新增克隆；WCN-623 文本转义 / javascript: 与大小写混淆被移除 / 相对路径与 mailto 允许 / style 过滤 url() 与含反斜杠混淆；WCN-625 一致返回 null / 属性顺序无关 / data-* 忽略 / 真实差异可检出；WCN-630 scope 缺失抛错 / 找到 scope / 断开后清理执行 1 次且重复触发不再执行；WCN-634 `</script>` 不再出现在序列化结果 / 反序列化还原原值；WCN-636 边去重为 `[['e1','a'],['e1','b']]` / set 超阈值进 hotNodes / 写过多但无人读进 orphans / 有读取方不进 orphans / subscribe 通知与退订；WCN-637 初始渲染 2 行 / 滚动后复用行文本更新为 row10 / 同帧多次滚动只排 1 次 rAF；WCN-640 apply 生效 / 断开自动 dispose / stop 幂等；WCN-641 监听注册与 dispose 后移除 / 值未变化不重复写；WCN-644 初始入队输出 0、set(2) 后重新入队输出 4（依赖收集正确）/ double.get()=4；WCN-647 get() 不再 ReferenceError / 键序不同视为相等保留原引用 / 内容变化才更新 / stableStringify 键序无关；WCN-648 批量期间不通知 / 提交通知 1 次 / 同 signal 多次 set 只通知 1 次 / 回滚恢复 / transaction 抛错自动回滚 / 正常提交生效；WCN-656 单层顺序 `['span','b']` / 嵌套 Block 关闭内层回到外层；WCN-658 提升 `['p']` / 静态子节点替换为 `hoisted-ref` 且 index 正确 / 动态节点保留原树。
- 未做全库复扫（由主会话统一执行）。
