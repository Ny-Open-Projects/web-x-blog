# Batch 15 第一遍检查报告
> 审核范围：05-Vue3架构，5 篇
> 铁律：work/source/ 只读，未修改任何原文

复现环境：`/tmp/b15`，`vue@3.5.47` / `vue@3.4.38`、`@vue/compiler-sfc` 同版本、`@vue/compiler-dom`、`sortablejs@1.15.7`、`jsdom`。下文「证据」均来自该环境实跑输出。

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-Vue3-defineProps与defineEmits的宏展开.md | 2 | 2 | 1 | 需修（编译产物骨架与解构默认值口径错） |
| 深入前端-Vue3-nextTick与微任务队列.md | 1 | 2 | 3 | 需修（includes 起始索引方向说反） |
| 深入前端-Vue3-slot的作用域与编译产物.md | 3 | 0 | 2 | 需修（示例缺 index、空插槽回退结论相反、withCtx 标记不符） |
| 深入前端-Vue3-拖拽落点计算与嵌套容器命中判定.md | 2 | 0 | 2 | 需修（横向分支失效、三套/四套自相矛盾） |
| 深入前端-Vue3-无代码平台的块模型与JSON驱动渲染.md | 0 | 0 | 4 | 可用（均为表述与口径问题） |

共性：5 篇均有「课上/课时/课程」课堂用语残留（第 4、5 篇尤重）；无跨篇引用、无文末评分模板行、无 `1048560` 类魔数；代码围栏全部闭合（30/18/30/22/28，均为偶数），每篇仅 1 个 H1。

## 逐篇明细

### 1. 深入前端-Vue3-defineProps与defineEmits的宏展开.md
#### [硬错] props 解构默认值并非「改写成三元表达式」
- 位置：L178
- 原文：> 编译器不会真的生成一个解构语句……默认值改写成 `__props.count === undefined ? 0 : __props.count` 的三元表达式。
- 问题：与两代编译器的真实产物都不符。当前 3.5 把解构默认值直接提升为 props 选项的 `default`；3.4 则保留 JS 解构默认值。均无三元表达式。
- 证据/复现：
  - 3.5.47 `const { title, count = 0 } = defineProps<Props>()` →
    `props: { count: { type: Number, required: false, default: 0 } }` + `console.log(__props.title, __props.count)`
  - 非字面量默认 `const { count = Math.random() }` → `count: { type: Number, required: false, default: () => (Math.random()) }`
  - 3.4.38 → `const { title, count = 0 } = __props`（原样保留解构语句）
- 建议：按 3.5 口径改写为「引用改写为 `__props.x`，解构默认值被提升进 props 选项的 `default`」，并注明版本。
- 等级：硬错

#### [硬错] 编译产物骨架把 `__isScriptSetup` 当组件选项、并让 setup 返回渲染函数
- 位置：L54-72，表格 L83
- 原文：> `export default { __isScriptSetup: true, props: {...}, setup(__props, { expose, emit }) { ... return (_ctx, _cache) => {...} } }`
- 问题：真实产物里 `__isScriptSetup` 是挂在 setup 返回值上的不可枚举属性，不是组件选项；非 inline 模式下 setup 返回的是绑定对象，渲染函数由模板编译单独产出（inline 模式下 setup 返回渲染函数，但此时没有 `__isScriptSetup` 选项）。骨架还把 `__name` 漏掉了。
- 证据/复现：3.5.47 实编译输出 —— `setup(__props, { expose: __expose, emit: __emit }) { __expose(); const props = __props; const emit = __emit; const __returned__ = { props, emit } Object.defineProperty(__returned__, '__isScriptSetup', { enumerable: false, value: true }) return __returned__ }`；`inlineTemplate: true` 时为 `setup(__props) { ... return (_ctx, _cache) => ... }`，无 `__isScriptSetup`。
- 建议：或改成真实非 inline 骨架（含 `__name`、`__returned__`），或明确写「inline 模式骨架（略去 `__isScriptSetup` 的实际挂载方式）」。
- 等级：硬错

#### [存疑] `defineRender` 不是 Vue 的编译期宏
- 位置：L245
- 原文：> 宏不止两个，还有 `defineModel`、`defineOptions`、`defineSlots`、`defineRender` 等。
- 问题：`@vue/compiler-sfc@3.5.47` 内 `defineRender` 出现次数为 0（`grep -rl defineRender node_modules/@vue/` 结果 0 文件）；本篇下方「分工表」与「API 速览」也未收录它，正文与表格口径不一致。它更像是 `vue-macros` 生态的宏。
- 证据/复现：`grep -c` 统计 + 官方宏集合只有 defineProps/defineEmits/defineExpose/defineOptions/defineSlots/defineModel。
- 建议：删除 `defineRender`，或改为「社区宏（如 vue-macros）另有 `defineRender`」，缺的那一项在表格补齐。
- 等级：存疑

#### [存疑] 「不能用 await 后的变量」一行无依据，实测未复现
- 位置：L239
- 原文：> 不能用 `await` 后的变量 | 提升后的代码顺序错乱 | 宏会被提升到 setup 顶部
- 问题：3.5 编译器对顶层 `await` 生成 `async setup`，宏照常提升并正常生成 `props`；「代码顺序错乱」不是可观察的报错表现，且与上一行「不能引用本地变量」重复。
- 证据/复现：`const a = await Promise.resolve(1); const p = defineProps({ title: String })` 编译通过，产物为 `props: { title: String }` + `async setup`（含 `_withAsyncContext`）。
- 建议：删除该行，或换成实测存在的限制（如「宏参数不能再引用 `await` 得到的本地值」，报错同 L237）。
- 等级：存疑

#### [严谨性] 课堂用语残留
- 位置：L39、L245
- 原文：> 课时里对这一点说得很直接…… / 课时里提到，宏不止两个……
- 问题：讲义口播口径残留，成品文不应出现。
- 建议：改为「规范上」「编译器文档中」等无主语表述。
- 等级：严谨性

### 2. 深入前端-Vue3-nextTick与微任务队列.md
#### [硬错] `includes` 的起始索引方向说反
- 位置：L55
- 原文：> 所以 `queueJob` 里判断 `includes` 时会带一个起始索引，跳过正在执行的当前 job 之后的元素。
- 问题：`Array.prototype.includes(x, fromIndex)` 从 `fromIndex` 向后查找，被跳过的恰是**已执行过的前缀**（索引 < `flushIndex + 1`），因此允许把已运行/正在运行的 job 重新入队，而不是「跳过当前 job 之后的元素」。方向相反，与同段「允许递归的场景需要放行」自相矛盾。
- 证据/复现：`node -e "console.log([1,2,3].includes(2, 2))"` → `false`（fromIndex=2 跳过了索引 1 的元素）；3.4.38 源码 `!queue.includes(job, isFlushing && job.allowRecurse ? flushIndex + 1 : flushIndex)`。
- 建议：改为「跳过队列中已经执行过的部分，从而允许正在执行的 job 重新入队」。
- 等级：硬错

#### [存疑] 示例与「四个关键变量」按 3.4 口径写，与 3.5 当前源码不符且未标版本
- 位置：L85-90、L92、L121-126、L136-160
- 原文：> `let isFlushPending = false` / `queueFlush() { if (!isFlushing && !isFlushPending) ... }`
- 问题：3.4.38 完全一致（`let isFlushPending = false`、`flushIndex = 0`、`finally { flushIndex = 0 }`），但 3.5.47 已重构：去重改用 `job.flags & 1` 位标记、`isFlushPending` 变量被删除（`queueFlush` 只判 `!currentFlushPromise`）、`flushIndex` 初值 -1、守卫由 `job.active !== false` 改为 `job.flags & 8`。参考文档却指向 `main` 分支。
- 证据/复现：对比两版 `runtime-core.cjs.js` —— 3.4: `281: let isFlushPending = false`；3.5.47: 无该变量，`queueJob` 只有 `if (!(job.flags & 1))`。
- 建议：全篇标注「以 Vue 3.4.x 调度器为准」，或改写成 3.5 版本；参考文档改指 tag 而非 main。
- 等级：存疑

#### [存疑] 「嵌套组件可能需要 `await nextTick()` 两次」缺乏依据
- 位置：L329
- 原文：> 涉及多个组件嵌套时可能需要 `await nextTick()` 两次，因为父组件更新后子组件才排队。
- 问题：`flushJobs` 的循环每次重读 `queue.length`，父组件 patch 期间入队的子组件 job 在同一轮 flush 内就被执行，一次 `nextTick` 已能看到子组件终态。反复两次会让读者写出冗余代码。
- 证据/复现：jsdom 挂载父→子传 prop，改值后 `await nextTick()` 一次即得 `<div><span>new</span></div>`（3.4.38）；3.5.47 同样一次生效。
- 建议：改为「一次 `nextTick` 覆盖整轮 flush；只有当新更新排在 flush 之后（如 post 回调里再改数据）才需要再等一次」。
- 等级：存疑

#### [严谨性] 「四个关键变量」实列六个
- 位置：L81-94
- 原文：> 源码里与本节相关的状态只有四个 …… 另有两个状态用于区分阶段：`isFlushing`……
- 问题：同节先限定「四个」，随后又补两个，口径前后不一致；且 `flushIndex` 在 L104/L143 作为关键变量出现却未计入。
- 建议：统一为「四个核心变量 + 三个阶段标志」并一次列全。
- 等级：严谨性

#### [严谨性] 「60 行迷你调度器」体量不符
- 位置：L251
- 原文：> 手写一个 60 行的迷你调度器
- 问题：该代码块共 49 行（非空 42 行），与实际不符。
- 建议：改为「四十行左右」，或删掉行数。
- 等级：严谨性

#### [严谨性] 课堂用语残留
- 位置：L79
- 原文：> 课时里提到，Vue 的调度队列「只是简单的队列实现，没有 React 那样的优先级处理」。
- 建议：去掉「课时里提到」，直接陈述并给源码/文档出处。
- 等级：严谨性

### 3. 深入前端-Vue3-slot的作用域与编译产物.md
#### [硬错] 作用域插槽示例 `:index="index"`，但 `v-for` 没声明 index
- 位置：L94-95
- 原文：> `<li v-for="item in items" :key="item.id">` … `<slot name="row" :item="item" :index="index">`
- 问题：`v-for="item in items"` 未取索引，`index` 在编译后被解析成 `_ctx.index`（undefined），父组件 `#row="{ item, index }"` 拿到 `undefined`，示例渲染出「undefined - 名称」。与 L104-105 的父组件用法直接冲突。
- 证据/复现：`@vue/compiler-dom` 编译该模板得 `_renderSlot(_ctx.$slots, "row", { item: item, index: _ctx.index }, ...)`。
- 建议：改为 `v-for="(item, index) in items"`。
- 等级：硬错

#### [硬错] 「空白 `<template #default>` 不显示默认内容」结论与运行时相反
- 位置：L269（坑四）、L383（难点三）
- 原文：> 如果父组件传了空白的 `<template #default></template>`，`slots.default` 存在但返回空数组，默认内容不会出现。
- 问题：`renderSlot` 用 `ensureValidVNode(slot(props))` 判空，空数组/仅注释节点都返回 null，随后回退到 `fallback()`，默认内容**照常渲染**。因此坑四、难点三的「现状/原因」均不成立，且据此给出的解法（自行判长度）会与框架行为重复。
- 证据/复现：jsdom 挂载真实编译模板 `<div class="c"><slot>默认内容</slot></div>`：`default: () => []` → `<div class="c">默认内容</div>`；`default: () => [createCommentVNode('v-if')]` → 同样输出「默认内容」；3.4.38 与 3.5.47 结果一致。源码 3.4.38 L1698-1712 `const validSlotContent = slot && ensureValidVNode(slot(props)); ... validSlotContent || (fallback ? fallback() : [])`。
- 建议：把结论改为「空内容会回退到默认内容；只有返回真实 vnode 时才算自定义」，并改写难点三。
- 等级：硬错

#### [硬错] withCtx 简化版的标记赋值与源码不符
- 位置：L186-211
- 原文：> `if ((fn as ContextualRenderFn)._n) { fn._d = ctx; return fn }` …… `renderFnWithContext._c = undefined` …… `renderFnWithContext._d = ctx`
- 问题：真实实现里 `_n` 分支直接 `return fn`（不写 `_d`）；`_d` 是布尔标记 `true`，`_c` 也是 `true`（`renderSlot` 据 `slot._c` 开关 `slot._d`）。示例把 `_d` 赋成实例、把 `_c` 赋成 `undefined`，会导致读者误判 block tracking 的开关逻辑。
- 证据/复现：3.5.47 `runtime-core.cjs.js` L738-768：`renderFnWithContext._n = true; renderFnWithContext._c = true; renderFnWithContext._d = true;`；3.4.38 `renderSlot` 内 `if (slot && slot._c) { slot._d = false }`。
- 建议：按源码改为三个布尔 `true`，并在 `finally` 里恢复 block tracking。
- 等级：硬错

#### [严谨性] 「编译产物」片段是手改版，import 不全
- 位置：L117-129（父组件）、L145-153（子组件）、L156
- 原文：> `import { resolveComponent as _resolveComponent, createVNode as _createVNode, withCtx as _withCtx, openBlock as _openBlock, createElementBlock as _createElementBlock } from "vue"`
- 问题：片段里用了 `_createElementVNode`、`_toDisplayString` 却没导入；真实输出用 `_createBlock` + patchFlag `8 /* PROPS */, ["items"]` 渲染 `List`，而非 `_createVNode`。`renderSlot` 第五参在 3.4/3.5 源码中名为 `noSlotted`（3.5.47 还多了 `branchKey`），文章写作 `noSlotsKey`。
- 证据/复现：同一模板编译输出（见上）与 3.4.38 L1681 签名 `renderSlot(slots, name, props = {}, fallback, noSlotted)`。
- 建议：标「示意，已省略 import 与 patchFlag」，或贴真实输出；签名改为 `noSlotted`。
- 等级：严谨性

#### [严谨性] 课堂用语残留
- 位置：L45、L65
- 原文：> 课时里用一句话概括了这个机制…… / 课时里演示过一个问题……
- 建议：去掉课堂口径，直接陈述结论。
- 等级：严谨性

### 4. 深入前端-Vue3-拖拽落点计算与嵌套容器命中判定.md
#### [硬错] 小节标题「三套坐标系」与正文「四套坐标」自相矛盾
- 位置：L90 与 L92（表格 L94-99 列了四行）
- 原文：> ## 三套坐标系与换算关系 …… 浏览器里同时存在四套坐标：…… `clientX/Y`／`pageX/Y`／`offsetX/Y`／`getBoundingClientRect()`
- 问题：同一小节标题计数与正文、表格计数三个口径不一致（3 vs 4），属文档自证型错误；且 `getBoundingClientRect()` 是方法不是坐标系，混列进一步模糊。
- 建议：标题统一改为「四组坐标参照」，或把 `getBoundingClientRect` 单列为「参照系」而非坐标。
- 等级：硬错

#### [硬错] `getInsertIndex` 横向分支永远返回 0
- 位置：L137-149（与 L152、L472 的说法冲突）
- 原文：> `const pointer = axis === 'y' ? clientY : 0` ；正文 L152：「横向排列时比 `clientX`」
- 问题：函数形参只有 `clientY`，横向分支把指针写死为 `0`，`0 < middle` 恒成立 → 永远返回索引 0，横向拖拽完全失效；L472「把判定轴从 clientY 换成 clientX」也无从实现。
- 证据/复现：复刻该函数 + 假 rect（三列 left 0/100/200，宽 100），`axis='x'`、指针 250 期望 3 → 实际 `0`；`axis='y'` 同数据得 3（正常）。
- 建议：签名改为 `getInsertIndex(container, pos, axis)`，`const pointer = axis === 'y' ? pos.y : pos.x`。
- 等级：硬错

#### [严谨性] `swapThreshold` 机制描述与库实现不符
- 位置：L160
- 原文：> 默认是 1，表示指针越过中线才换；调到 0.65 表示越过 65% 的位置才换，留出一段缓冲区。
- 问题：默认值 1 正确，但语义说反了。`swapThreshold` 是「中间换位区宽度」：换位区为元素中线两侧各 `(1-t)/2`，t 越小换位区越窄、需要越过中点更远才换位；不存在「越过 65% 位置才换」这种阈值位置。按原文理解会得到「调小更容易换位」的相反结论。
- 证据/复现：`sortablejs@1.15.7` 默认项 `swapThreshold: 1, // percentage; 0 <= x <= 1`；`_getSwapDirection` 判定为 `mouseOnAxis > S1 + L*(1-t)/2 && mouseOnAxis < S2 - L*(1-t)/2`。
- 建议：改为「t 是中间换位区占比，越小越需要越过中点更多距离才换位，缓冲区越大」。
- 等级：严谨性

#### [严谨性] 课堂用语残留（本批最重）
- 位置：L37、L41、L86、L111、L189、L202、L223
- 原文：> 课上演的顺序是先搭容器…… / 课上把拖拽能力拆成两个基础组件…… / 课上演到用 `defineComponent`…… / 课上的场景没有缩放…… / 课上把左侧物料面板配成 `behavior: 'copy'`……
- 问题：7 处课堂口径，成稿需改写（可换成「本例中」「实现上」）。
- 建议：逐处去主语化；顺带检查「课上把……配成」类叙述是否可保留为「示例配置」。
- 等级：严谨性

### 5. 深入前端-Vue3-无代码平台的块模型与JSON驱动渲染.md
#### [严谨性] 两个量化结论过度绝对 / 无依据
- 位置：L106、L449（指数上升）、L205、L497（降一半以上）
- 原文：> 实际超过五层就没有可读性，渲染开销也会指数上升。 / 首屏体积能降一半以上
- 问题：嵌套加深只增加递归层数与调用栈，节点总量不变时渲染成本是线性的，「指数上升」属过度概括（同篇两处重复）；「降一半以上」是无出处的具体百分比，不可证伪。
- 建议：改为「随层数与节点数增长，且深层重渲染会放大成本」；体积结论改为「显著减小（视物料体积而定）」或给度量方式。
- 等级：严谨性

#### [严谨性] 同一性能场景的块数口径不一致
- 位置：L277「五百个 block」、L430 标题「五百个 block」、L432「四百多个块」
- 原文：> 页面有五百个 block 时，改一个标题会卡顿。 / **现状**：活动页做到四百多个块……
- 问题：同一案例在三处给出两个数字（500 / 400+），属同篇口径漂移；面试考点与难点两处读者会以为不是同一场景。
- 建议：统一为「四百多个块」或「五百个块」。
- 等级：严谨性

#### [严谨性] Demo 的 `PageSchema` 与正文协议字段不一致
- 位置：L316-320（对比 L90-99、L443）
- 原文：> `export interface PageSchema { id: string; version: string; blocks: BlockSchema[] }`
- 问题：正文协议为 `id/name/version/layout/blocks`，面试题也强调「页面协议再包一层 `layout` 与 `blocks`」，但 Demo 的 `types.ts` 缺 `name`、`layout`，读者照抄会与 L102 关于 `flow/grid/free` 的说明脱节。
- 建议：Demo 补齐 `name` 与 `layout`，或在 Demo 处注明「省略 `layout`」。
- 等级：严谨性

#### [严谨性] 课堂用语残留（本批最多）
- 位置：L29、L63、L83、L141、L199、L203、L209、L261、L273、L287
- 原文：> 课上的做法是把物料统一称为 block…… / 课上演到物料管理时特别强调了一句…… / 课程的方案是前者加白名单过滤……
- 问题：10 处课堂口径（含「课程的方案」），成稿需全部改写为技术陈述。
- 建议：改为「常见做法」「本文示例」；L273「课程的方案」需去掉，直接说「模板编译加白名单过滤的方案」。
- 等级：严谨性
