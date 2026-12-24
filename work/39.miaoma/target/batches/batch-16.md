# Batch 16 第一遍检查报告
> 审核范围：05-Vue3架构，5 篇
> 铁律：work/source/ 只读，未修改任何原文

复现环境：`/tmp/vuecheck`（`vue@3.5.47`、`@vue/compiler-dom`/`@vue/compiler-core`/`@vue/compiler-sfc` 同版本、`vue-router@4.6.5`、`echarts@6.1.0`、`jsdom`）；对照环境 `/tmp/vue32`（`@vue/compiler-dom@3.2.47`）、`/tmp/vr400`（`vue-router@4.0.0`）。下文「证据」均为实跑输出或 dist 源码定位（`@vue/runtime-core/dist/runtime-core.cjs.js`、`@vue/reactivity/dist/reactivity.cjs.js`）。

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-Vue3-模板编译三段-tokenizer-transform-generate.md | 3 | 1 | 2 | 需修（demo 的 PatchFlags 结论、baseCompile 默认值、cacheHandlers 条件均错） |
| 深入前端-Vue3-画布渲染与图表物料接入.md | 1 | 1 | 2 | 需修（ZRender「未建 svg 根节点」因果自相矛盾） |
| 深入前端-Vue3-组件更新触发链从响应式到patch.md | 4 | 1 | 1 | 需修（patchElement 代码结构错、stop 语义错、v-html 结论错、示例日志产不出） |
| 深入前端-Vue3-自定义指令的生命周期与绑定时机.md | 1 | 1 | 2 | 需修（mountElement 顺序与自家表格矛盾） |
| 深入前端-Vue3-路由匹配与动态参数解析.md | 4 | 0 | 1 | 需修（可选参数空串、`matched[i].params`、通配星号三处事实错） |

共性：第 2、4、5 篇有「课上/课时」课堂用语残留（分别 11/6/3 处），第 1、3 篇干净；5 篇均无 `1048560` 类魔数、无文末评分模板行、无跨篇引用（上一篇/下一篇/本章等）、无机构名；代码围栏全部闭合且均有语言标注（22/30/28/30/34，均为偶数），每篇仅 1 个 H1，无标题跳级。

## 逐篇明细

### 1. 深入前端-Vue3-模板编译三段-tokenizer-transform-generate.md

#### [硬错] Demo 声称的产出标记与真实产物不符（`8 /* PROPS */` 根本不会出现）
- 位置：L306-311
- 原文：> 输出里可以看到 `_ctx.cls`、`_ctx.msg`、`1 /* TEXT */` 与 `8 /* PROPS */` 两个标记，分别对应文本动态与属性动态。把 `:class` 换成 `class="fixed"`，`8` 这个标记就消失
- 问题：`<div :class="cls">{{ msg }}</div>` 中 `:class` 走的是 class 专用通道，产出 `PatchFlags.CLASS`（2），不是 `PROPS`（8）；且同一节点只有一个 flag，不会出现「两个标记」。读者照着 demo 跑会得不到文中结论。
- 证据/复现：`compile('<div :class="cls">{{ msg }}</div>', { mode:'module', prefixIdentifiers:true })` →
  `return (_openBlock(), _createElementBlock("div", { class: _normalizeClass(_ctx.cls) }, _toDisplayString(_ctx.msg), 3 /* TEXT, CLASS */))`
  换成静态 class 后 → `1 /* TEXT */`。只有 `:id="x"` 这类普通属性才出 `8 /* PROPS */`（`<div v-html="html">` 实测为 `8 /* PROPS */, ["innerHTML"]`）。
- 建议：改为「产物为 `3 /* TEXT, CLASS */`；把 `:class` 换成 `:id` 才能看到 `8 /* PROPS */`」。
- 等级：硬错

#### [硬错] `baseCompile` 片段把 `hoistStatic`/`cacheHandlers` 的默认值写反
- 位置：L67-69
- 原文：> `hoistStatic: options.hoistStatic !== false,` / `cacheHandlers: options.cacheHandlers !== false,`
- 问题：`compiler-core` 里两项默认都是「关」，不是「开」。默认开启的是 `@vue/compiler-sfc` 的 `compileTemplate`（以及 `vue-loader`/`@vitejs/plugin-vue`），`baseCompile`/`compiler-dom.compile` 不负责这件事。文中的写法等于宣称 `compile()` 默认做静态提升与事件缓存，与实测不符，也会让后文「`_hoisted_n` 一定出现」的预期落空（L302 的 demo 用的正是 `compile`）。
- 证据/复现：`baseCompile(tpl, { prefixIdentifiers:true, mode:'module' })` → 无 `_hoisted_*`、无 `_cache[0]`；
  `compileTemplate({ source: tpl.content, ... })`（同一模板）→ `const _hoisted_1 = { id: "app" }` + `_cache[0] || (_cache[0] = _createElementVNode(...))`。
- 建议：改成 `...options` 透传，并在正文注明「默认关，SFC 编译链路才默认打开」。
- 等级：硬错

#### [硬错] `cacheHandlers` 的生效条件不是「没加 .once / .capture」
- 位置：L201
- 原文：> `v-on` 且没加 `.once` 或 `.capture` 修饰符时，`cacheHandlers` 会把内联函数缓存进 `_cache`
- 问题：带 `.once`/`.capture`（乃至 `.stop`）的内联处理函数同样被缓存，只是产物键名变成 `onClickOnce`/`onClickCapture`。这条限定条件在 3.2 与 3.5 上都不成立，读者按此排查会误判「.once 不缓存」。
- 证据/复现（`cacheHandlers: true`，3.5.47）：
  `<button @click="() => n++">` → `onClick: _cache[0] || (_cache[0] = () => _ctx.n++)`；
  `<button @click.once="() => n++">` → `onClickOnce: _cache[0] || (...)`；
  `@click.capture` → `onClickCapture: _cache[0] || (...)`；`@click.stop` 同样命中 `_cache[0]`。3.2.47 下 `.once` 也命中 `_cache[0]`。
- 建议：删掉该限定，或改为「内联函数默认会被缓存，是否缓存与修饰符无关（真正受影响的是 patchFlag 从 `9 /* TEXT, PROPS */` 降为 `1 /* TEXT */`）」。
- 等级：硬错

#### [存疑] 产物示例与「`_hoisted_2` 模块级复用」仅为 ≤3.4 口径，3.5 已改
- 位置：L266-280（示例产物）、L453（追问「共享是安全的」）
- 原文：> 第三，静态的 `<p class="static">` 被提到了模块作用域，变成 `_hoisted_2`，每次渲染复用同一个 VNode。
- 问题：3.5 起静态 VNode 不再放模块作用域，改为按组件实例写进 `_cache`，提升的 props 对象也换成了根节点的。文中「多实例共享同一 VNode 是安全的」的追问回答，恰好是 3.5 改动要规避的点。全文未标注所依据的 Vue 版本，与同文件出现的 `runIfDirty` 等 3.5 语义混用。
- 证据/复现（3.5.47，`hoistStatic: true`）：
  `const _hoisted_1 = { id: "app" }` + `_cache[0] || (_cache[0] = _createElementVNode("p", { class: "static" }, "hello", -1 /* CACHED */))`，无 `_hoisted_2`。
- 建议：要么改成 3.5 产物（`_cache` + `-1 /* CACHED */`），要么明确写「≤3.4 口径」，并把追问答案改为「3.5 起编译器按实例缓存静态 VNode，正是为了避共享」。
- 等级：存疑

#### [严谨性] `Tokenizier` 拼写错，且「只暴露 parse()」与 3.5 实现不符
- 位置：L87、L90-116
- 原文：> `baseParse` 内部维护一个 `Tokenizier` 实例（源码里类名是 `Tokenizer`），它对外只暴露一个 `parse()` 方法。
- 问题：同一句先写错名再自我更正，读起来像笔误残留；且 3.5 的 `Tokenizer` 是模块级单例（`baseParse` 只做 `reset()` 复用），`parse(input)` 接收入参、缓冲字段是 `buffer` 而不是片段里的 `this.source`，`reset/getPos/peek/fastForwardTo` 等方法也对外可见。
- 证据/复现：`compiler-core.cjs.js`：`const tokenizer = new Tokenizer(stack, {...})`（模块级）、`function baseParse(input, options) { reset(); ... tokenizer.parse(currentInput) }`、`parse(input) { this.buffer = input; while (this.index < this.buffer.length) ... }`。
- 建议：删掉 `Tokenizier`；把片段标注为「按 3.4 及以前实现的示意」，或改成 `parse(input)`/`this.buffer` 口径。
- 等级：严谨性

#### [严谨性] `transformElement` 片段不可直接运行（未声明的 `patchFlag`/`dynamicProps`/`children`）
- 位置：L189-196
- 原文：> `patchFlag = propsBuildResult.patchFlag` … `node.codegenNode = createVNodeCall(context, vnodeTag, vnodeProps, children, patchFlag, dynamicProps, isComponent)`
- 问题：三个变量从未声明，严格模式/ESM 下直接 `ReferenceError`；虽标了「简化后的核心逻辑」，但作为可粘贴示例仍不成立。
- 建议：加 `let patchFlag, dynamicProps;` 与 `const children = node.children`，或把片段改成纯伪代码并去代码块。
- 等级：严谨性

### 2. 深入前端-Vue3-画布渲染与图表物料接入.md

#### [硬错] ZRender「文字不显示」的归因错误，且与紧邻的一句话自相矛盾
- 位置：L299（正文）、L440（常见报错表同一条）
- 原文：> 原因是只 `append` 了 `text`，没有先往容器里 `append` 一个 `svg` 根节点。这个坑的根源是 D3 和 ZRender 的职责混用，ZRender 自己会建根节点，但如果同一块容器里先用 D3 建过结构，两者的根节点会打架。
- 问题：`zrender.init(dom, { renderer:'svg' })` 会自带根节点，图元只用 `zr.add()` 追加，本来就不该手工 `append` svg 根；前半句把「没手建根节点」当原因，后半句又说「ZRender 自己会建根节点」，同一段两个相反结论。真实原因只有后者：同一容器被 D3 与 ZRender 先后占用。表格行「文字图元不显示｜容器内先建了别的根节点」沿用了错的那半句。
- 证据/复现：ZRender 使用路径为 `init → add → refresh`（本文 L232-238 示例亦如此），无手建 svg 步骤；同段下一句已给出正确结论。
- 建议：删掉「没有先 append 一个 svg 根节点」这半句，只保留「同一容器被两个渲染库接管，根节点冲突」；表格原因改为「容器被 D3 与 ZRender 共用」。
- 等级：硬错

#### [存疑] 「Canvas 绘制成本与面积相关、与图元数弱相关」缺基准且口径可疑
- 位置：L188、L349（表格「内存占用」行）、L623
- 原文：> Canvas 的绘制成本与画布面积相关，与图元数量弱相关，一万个点和十万个点的耗时差距不大
- 问题：这是被当成结论的量化断言，但未给任何基准。Canvas2D 上每个图元至少一次 `fill/stroke` 调用，绘制耗时随图元数近似线性增长（常数小）；「与图元数弱相关」更接近内存占用特征（表格 L349 已单列），两处说法被混用。ECharts 官方 4.0 双引擎测评同样是按数据量分档给出推荐，而不是「差距不大」。
- 建议：改成「Canvas 单图元绘制开销小、总耗时随图元数近似线性但斜率低；SVG 在节点数上万后受 DOM 与样式计算限制更陡」，并把「与面积相关」限定在整块清屏/逐像素填充场景。若保留数量级结论，请附基准（数据量、帧率、设备）。
- 等级：存疑

#### [严谨性] 「课上」课堂用语残留 11 处
- 位置：L50、L64、L112、L146、L186、L249、L299、L330、L360、L366、L398
- 原文：> 所以课上做的第一件事不是画图，是分层／课上现场切了一次／课上把 ZRender 形容成一支笔刷／课上一句话点透了这层关系
- 问题：面向读者发布的文章里保留课堂口播视角，且「课上现场切了一次」这类描述读者无从复现。
- 建议：统一改为「实践中／更直接的做法是」，删除「现场演示了什么」的叙述，只保留结论。
- 等级：严谨性

#### [严谨性] 包体积只有形容词、无可核数字
- 位置：L154
- 原文：> 完整引入 `echarts` 会把所有图表类型和所有坐标系都打进产物，压缩后也是一个很可观的数字。
- 问题：「很可观」不可证伪，读者无法据此判断按需引入的收益量级。
- 建议：补一个可核的量级（如 ECharts 5/6 全量 min 约 1 MB、gzip 约 300 KB 级，按需引入后同页面可降到百 KB 级），并注明版本与是否含 GL。
- 等级：严谨性

### 3. 深入前端-Vue3-组件更新触发链从响应式到patch.md

#### [硬错] `patchElement` 片段把 `dynamicChildren` 分支错嵌进 `if (patchFlag > 0)`
- 位置：L262-276
- 原文：> ```typescript
> if (patchFlag > 0) {
>   if (patchFlag & PatchFlags.CLASS) { … }
>   if (dynamicChildren) {
>     patchBlockChildren(n1.dynamicChildren!, dynamicChildren, el, …)
>   }
> }
> ```
- 问题：真实实现里 `dynamicChildren → patchBlockChildren` 在 `patchFlag` 判断之外、并位于 props 更新之前。按文中结构，任何 `patchFlag === 0` 的 block（最常见的根元素包一层子节点）都不会去 patch `dynamicChildren`，子节点更新直接丢失——正好推翻本文「靶向 patch」的主线。
- 证据/复现：
  - 源码（`runtime-core.cjs.js` patchElement）：`if (dynamicChildren) { patchBlockChildren(...) } else if (!optimized) { patchChildren(...) }` 出现在 `if (patchFlag > 0) { … }` 之前、且与之平级。
  - 编译产物：`baseCompile('<div id="app"><p class="static">hello</p><p>{{msg}}</p></div>', …)` → `(_openBlock(), _createElementBlock("div", { id: "app" }, [...]))`，该 block 无 patchFlag 参数（=0），但 `dynamicChildren` 含动态 `<p>`。
- 建议：把 `if (dynamicChildren)` 段移出 `patchFlag > 0`，并补上 `else if (!optimized) patchChildren(...)`。
- 等级：硬错

#### [硬错] 「`effect.stop()` 后 dep 仍留有引用、trigger 跳过已停止 effect」与实现相反
- 位置：L290
- 原文：> 第二，effect 被停了。`effect.stop()` 之后 `dep` 里仍留着引用，但 `trigger` 时会跳过已停止的 effect。
- 问题：`stop()` 会把自己从所有 dep 上摘除并清空 `deps`，`trigger` 也从不对订阅者做「是否 active」的判断——停止后不再触发是因为它已不在 dep 里，而不是被跳过。这条错误归因会把读者引向错误的排查路径（去 `trigger` 里找 active 判断）。
- 证据/复现（`@vue/reactivity@3.5.47`，`stop()`）：`for (let link = this.deps; link; link = link.nextDep) removeSub(link); this.deps = this.depsTail = void 0; cleanupEffect(this); ... this.flags &= -2`；`trigger()` 分支只有 `pausedQueueEffects`/`scheduler`/`runIfDirty`，无 active 校验。
- 建议：改为「`stop()` 会从所有 dep 上摘除订阅者，之后赋值不再通知；组件卸载即走这条路径」。
- 等级：硬错

#### [硬错] `v-html` 并非「给不出精确标记、退化成全量比对」
- 位置：L280
- 原文：> 用 `v-html`、动态组件、手写 `h()` 创建的节点，编译器给不出精确标记，只能退化成全量比对。
- 问题：`v-html` 编译成 `8 /* PROPS */` + `dynamicProps: ["innerHTML"]`，运行时只比对 `innerHTML` 一个键，属于最典型的定向更新；把它列进「只能全量」里，会让人误判长列表/富文本块的更新成本。（动态组件、手写 `h()` 确实无精确 flag，这部分成立。）
- 证据/复现：`compile('<div v-html="html"></div>', { mode:'module', prefixIdentifiers:true })` → `_createElementBlock("div", { innerHTML: _ctx.html }, null, 8 /* PROPS */, ["innerHTML"])`。
- 建议：把 `v-html` 换成 `v-bind="obj"`（`FULL_PROPS`）或 `h()`/动态组件，`v-html` 移出该句。
- 等级：硬错

#### [硬错] Demo2 的日志无法产出文中所述结论
- 位置：L366-368、L376
- 原文：> `renders++` / `console.log('child render', renders, props.msg)` … 点第二个按钮，子组件跟着重渲染，日志里能看到父组件先渲染、子组件后渲染。
- 问题：`<script setup>` 的函数体等价于 `setup()`，每个实例只执行一次，更新阶段不会重跑，所以第二次点击不会有任何 `child render` 日志。按文中代码观察不到「父子渲染先后」。
- 证据/复现（jsdom + vue 3.5.47 复刻该组件）：两次点击后输出只有 `child setup/render-log 1 a` 与 `parent updated`，无第二行 `child render`。
- 建议：改用 `onBeforeUpdate`/`onUpdated`（或渲染函数里打点）打印，例如 `onUpdated(() => console.log('child updated'))`；父组件同理。
- 等级：硬错

#### [存疑] `instance.update` 挂 `id`、`scheduler` 入队 `update` 的口径属于 3.4，3.5 已拆分 update/job
- 位置：L35、L63-73、L81
- 原文：> 组件 effect 的 scheduler 就是 `() => queueJob(instance.update)` … `instance.update` 上挂了一个 `id`，值等于 `instance.uid`
- 问题：3.5 里 `instance.update = effect.run.bind(effect)`，入队的是 `instance.job = effect.runIfDirty.bind(effect)`，`id` 挂在 `job` 上；`instance.update.id` 为 `undefined`。文中片段又同时用了 3.5 才有的 `effect.runIfDirty`，两代 API 混写，无法对应任一版本的真实源码。
- 证据/复现（`runtime-core.cjs.js`，3.5.47）：`const update = instance.update = effect.run.bind(effect); const job = instance.job = effect.runIfDirty.bind(effect); job.i = instance; job.id = instance.uid; effect.scheduler = () => queueJob(job)`。
- 建议：要么整体按 3.5 写（`job`/`job.id`/`scheduler = () => queueJob(job)`），要么注明「≤3.4 口径（那时 `update` 上确实挂了 `id`）」，不要混。
- 等级：存疑

#### [严谨性] `shouldUpdateComponent` 片段删去了优化分支与指令短路，却标成完整源码
- 位置：L210-224、L237
- 原文：> `export function shouldUpdateComponent(prevVNode, nextVNode, optimized) { … }` … 优化模式下还有一条快捷路径：`patchFlag` 只标了动态 props 时，只比对应键
- 问题：真实函数在开头有 `if (nextVNode.dirs || nextVNode.transition) return true`，并整体分成 `if (optimized && patchFlag >= 0) { … } else { 文中展示的四个判断 }`。文中把 else 分支当成全函数，导致「四个判断按顺序短路」「`prevProps === nextProps` 直接返回 false」在优化路径下并不成立，L237 的「快捷路径」在展示的代码里也无对应。缺了 `dirs` 短路还会与第 4 篇「组件上的指令」互相矛盾。
- 证据/复现：`runtime-core.cjs.js` 中该函数含 `if (nextVNode.dirs || nextVNode.transition) return true`、`if (optimized && patchFlag >= 0) { if (patchFlag & 1024) … if (patchFlag & 16) … else if (patchFlag & 8) { 遍历 dynamicProps } }`。
- 建议：补上 `dirs/transition` 与优化分支，或明确标注「节选：仅非优化路径」。
- 等级：严谨性

### 4. 深入前端-Vue3-自定义指令的生命周期与绑定时机.md

#### [硬错] `mountElement` 的顺序写成「先应用 props 再 created」，与同文件表格、与源码均相反
- 位置：L85（正文）、L87-95（mermaid）
- 原文：> 挂载一个元素时，`mountElement` 依次做这些事：创建 DOM、递归挂载子节点、应用 `props` 与事件、调用 `created`、插入父容器、把 `mounted` 推进 post 队列。
- 问题：真实顺序是「创建 DOM → 挂载子节点 → `created` → 应用 props/事件 → `beforeMount` → hostInsert → post 队列的 `mounted`」。文中安排反了，且与同篇 L77 表格「`created`：元素的 attribute 与事件监听器应用之前」直接矛盾；mermaid 的 `C[应用 props 与事件] → D[created]` 同样错。这条顺序被后文反复引用（L142「只改属性…可以放 created」、L419「`created` 在元素创建、props 应用之前调用」），一处错就会带偏整节。
- 证据/复现：
  - 源码（`runtime-core.cjs.js` mountElement）：`hostCreateElement` → 子节点 → `invokeDirectiveHook(..., "created")` → `for (const key in props) hostPatchProp(...)` → `invokeDirectiveHook(..., "beforeMount")` → `hostInsert` → `queuePostRenderEffect(... "mounted")`。
  - 实跑（jsdom + vue 3.5.47，`<input class="field" id="i1" v-probe>`）：`created, outerHTML= <input>`（属性尚未应用）→ `beforeMount, outerHTML= <input class="field" id="i1">` → `mounted, outerHTML= <input class="field" id="i1">`。
- 建议：正文与 mermaid 改为「创建 DOM → 子节点 → `created` → props/事件 → `beforeMount` → 插入父容器 → post 队列 `mounted`」，与 L77 表格对齐。
- 等级：硬错

#### [存疑] 「指令改的样式一定会被下一次 patch 覆盖」缺前提条件
- 位置：L168、L406-408
- 原文：> 下一次父组件渲染，渲染器发现 `style` 没变，但仍然会执行 `patchStyle` 或 `patchProp` 的赋值路径，把指令写进去的值覆盖回 VNode 记录的值。
- 问题：只有当该元素自身带动态 `style`（或 `FULL_PROPS`、或 `style` 字符串走 `cssText`）时才会重放 `patchStyle`；元素没有动态 style/props 时，`patchElement` 根本不会碰 style，指令写入的值会保留。做成绝对结论会让「样式闪回」的排查方向出错。
- 证据/复现（jsdom，指令 `mounted` 里 `el.style.color='red'`）：
  - 元素仅静态 `class`、父组件改自己的 `class` 后重渲染 → 颜色仍是 `red`（未被覆盖）；
  - 元素带 `:style="{ color: c2 }"` 且 `c2` 变化 → 颜色从 `red` 变为 `green`（被覆盖）。
- 建议：补前提「当元素带有动态 `style`/动态 props 时」，并把「无动态 style 时不会重放」写明，结论仍落在 CSS 变量方案上。
- 等级：存疑

#### [严谨性] 「课上/课时」课堂用语残留 6 处
- 位置：L28、L42、L69、L140、L189、L335
- 原文：> 课时里给的两个例子很典型／这就是课上说的切面／课上的例子里把 `el` 标成 `HTMLElement`／课上那个自动聚焦的例子／课上那个拖放例子／对应课上的 `v-draggable` 与 `v-droppable` 组合
- 问题：面向读者发布时保留课堂视角，「课上那个例子」读者无从对应。
- 建议：改为「典型例子是」「常见写法是」，并把「课上把 el 标成 HTMLElement」改成「常见错误写法是」。
- 等级：严谨性

#### [严谨性] 「带指令的节点不会被静态提升，因为需要绑定组件实例」——原因不对，且 props 对象仍会被提升
- 位置：L183
- 原文：> 带指令的节点不会被静态提升，因为指令需要绑定组件实例，这一点由编译器保证
- 问题：指令与组件实例绑定无关（`binding.instance` 是使用处的渲染上下文，不是被提升的障碍）；编译器不提升的是 VNode 本身（要走 `withDirectives` + `NEED_PATCH`），但元素的 props 对象照样被提升。
- 证据/复现：`compile('<div><p v-focus class="x">hi</p></div>', { hoistStatic:true, mode:'module', prefixIdentifiers:true })` → 仍生成 `const _hoisted_1 = { class: "x" }`，节点用 `_withDirectives((_openBlock(), _createElementBlock("p", _hoisted_1, ...)))`。
- 建议：改为「带指令的 VNode 不会被提升（需要 `withDirectives` 包裹并标 `NEED_PATCH`），但静态 props 对象仍会提升」，去掉「绑定组件实例」这一错误归因。
- 等级：严谨性

### 5. 深入前端-Vue3-路由匹配与动态参数解析.md

#### [硬错] 可选参数缺失时是空字符串，不是「键不存在 / undefined」
- 位置：L121
- 原文：> 可选参数缺失时，键不存在而不是空字符串。`/post/vue` 匹配 `:category/:slug?` 时 `params` 是 `{ category: 'vue' }`，`slug` 是 `undefined`。判断有没有传，用 `'slug' in params` 或者直接判 `undefined`，不要用 `params.slug === ''`。
- 问题：结论与实测完全相反：键存在且值为 `''`，所以文中「不要用 `params.slug === ''`」恰好是唯一可用的判断。这条会被读者直接抄进业务代码。
- 证据/复现（路由 `{ path:'/post/:category/:slug?' }`）：
  - 4.6.5 `router.resolve('/post/vue').params` → `{"category":"vue","slug":""}`，`'slug' in params` → `true`；
  - 4.6.5 `await router.push('/post/vue')` 后 `router.currentRoute.value.params` → 同上；
  - 4.0.0 同样为 `{"category":"vue","slug":""}`（非版本差异）。
- 建议：改为「可选参数缺失时键存在、值为空字符串，判空用 `params.slug === ''` 或 `!params.slug`」，并顺带改掉「不要用 `=== ''`」。
- 等级：硬错

#### [硬错] `matched[i].params` 不存在，拿不到「某一层自己的参数」
- 位置：L147-148
- 原文：> 要区分某一层自己的参数，去 `matched[i].params` 里取……租户 id 只能从 `matched[0].params.id` 拿。
- 问题：`route.matched` 里是 `RouteRecordNormalized`（`path`/`name`/`components`/`meta`/`props`/`parent`/`aliasOf` …），不带 `params`；`matched[0].params` 恒为 `undefined`，文中给出的取值链会直接抛错。
- 证据/复现：`/tenant/:id` 父 + `user/:id` 子，`resolve('/tenant/1/user/2')` → `params = {"id":"2"}`（子覆盖父，这部分正确），`matched[0].params` → `undefined`。
- 建议：改为「同名参数只保留最后命中的一层，需要在路由表里改成不同参数名，或用 `props` 函数按层注入；`matched` 只给记录信息，不含 params」。
- 等级：硬错

#### [硬错] 「通配少写 `*` 就只能匹配一段」不成立（同一结论在难点二重复一次）
- 位置：L200、L390-392
- 原文：> 少写 `*` 只能匹配一段，`/a/b/c` 就漏了 … 难点二：通配写法少了一个 `*`，写成了 `/:pathMatch(.*)`，只能匹配一段，`/user/42` 有两段就漏了
- 问题：`(.*)` 本身包含斜杠，`/:pathMatch(.*)` 能匹配 `/a/b/c`，只是 `params.pathMatch` 为字符串而非数组。因此「少星号导致 404」这条排查线索是错的，会把读者带向无解的修改；难点二的两个「原因」只剩「子路由用绝对路径」这一条成立。
- 证据/复现：
  - 4.6.5 `{ path:'/:pathMatch(.*)' }` → `resolve('/a/b/c')` 命中，`params = {"pathMatch":"a/b/c"}`；
  - 4.0.0 同结果；
  - 对照 `{ path:'/:pathMatch(.*)*' }` → `params = {"pathMatch":["a","b","c"]}`。
- 建议：改为「`*` 决定参数是否可重复（数组 vs 字符串），单段/多段都能匹配；少 `*` 的后果是拿不到数组，不会漏匹配」，并改写难点二的原因。
- 等级：硬错

#### [硬错] 「子路由写绝对路径会让 `matched` 少一层、父级 RouterView 渲染不出来」
- 位置：L59
- 原文：> 写 `path: '/detail/:id'`（带前导斜杠）会被当成绝对路径，不再继承父级前缀……写错会导致 `matched` 少一层，父级 `RouterView` 渲染不出来。
- 问题：绝对路径的子路由仍挂在父记录下，`matched` 依旧两层，父级 layout 照常渲染；真正变的是 URL 不再含父前缀（`/detail/42` 而非 `/about/detail/42`）。
- 证据/复现：父 `/about` + 子 `/detail/:id`，`resolve('/detail/42')` → `matched = ['/about','/detail/:id']`（`length = 2`），`fullPath = /detail/42`；相对写法 `resolve('/about/detail/42')` → `['/about','/about/detail/:id']`。
- 建议：改为「不继承前缀导致 URL 与父级路径不符、面包屑/高亮失配，但 `matched` 层级不变」。
- 等级：硬错

#### [严谨性] 「课上」课堂用语残留 3 处
- 位置：L28、L146、L202
- 原文：> 课上把这三块总结成……／课上的演示很直观／课上演示「在 Vue 里写星号没用」正是这个版本差异
- 问题：课堂口播视角，且「课上演示」读者无法复现。
- 建议：改为「实践中常见的问题是」「Vue Router 3 里写 `path:'*'` 就能用，v4 改成了这套语法」。
- 等级：严谨性

## 未发现问题的项（记录用）
- 5 篇 code fence 均闭合、均有语言标注；每篇 1 个 H1；无标题跳级；无孤立段落与「追问无答案」。
- 数字类自洽项已核：`PatchFlags` 枚举值（1/2/4/8/16/512/1024）、`NodeTypes` 0-8、`RECURSION_LIMIT = 100`、「超过 100 次抛错」、ECharts「4.0 起双引擎、Canvas 为默认引擎」（官方 changelog v4.0.0 2018-01-16 明载）、`zrender`/`d3`/`echarts.init` 参数契约、`router.resolve` demo 三行输出（`['/user','/user/new']`、`{id:'42'}`、`['/:pathMatch(.*)*']`）、`a/b → a%2Fb` 自动编码、`getRoutes()` 按分数排序、`addRoute` 后需手动 `replace` 才重新匹配、`Vue Router 4` 已无 `path-to-regexp` 依赖（`vue-router` 依赖仅 `@vue/devtools-api`）、多根组件上指令的警告与「钩子不执行」、`子组件 mounted → 指令 mounted → 父组件 mounted` 顺序、`updated` 先于 `nextTick`。
