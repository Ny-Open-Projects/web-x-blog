# Batch 16 修复记录
> 输入报告：batches/batch-16.md
> 修订稿：blog/05-Vue3架构/（5 篇）
> 说明：清单 5 篇与报告点名篇目一致，无出入。

## 汇总

| 文件 | 报告硬错 | 已修硬错 | 报告存疑 | 已修存疑 | 保留存疑 | 报告严谨性 | 已修严谨性 |
|---|---|---|---|---|---|---|---|
| 1. 深入前端-Vue3-模板编译三段-tokenizer-transform-generate.md | 3 | 3 | 1 | 1 | 0 | 2 | 2 |
| 2. 深入前端-Vue3-画布渲染与图表物料接入.md | 1 | 1 | 1 | 1 | 0 | 2 | 2 |
| 3. 深入前端-Vue3-组件更新触发链从响应式到patch.md | 4 | 4 | 1 | 1 | 0 | 1 | 1 |
| 4. 深入前端-Vue3-自定义指令的生命周期与绑定时机.md | 1 | 1 | 1 | 1 | 0 | 2 | 2 |
| 5. 深入前端-Vue3-路由匹配与动态参数解析.md | 4 | 4 | 0 | 0 | 0 | 1 | 1 |
| 合计 | 13 | 13 | 4 | 4 | 0 | 8 | 8 |

说明：报告条目合计 25 条（硬错 13、存疑 4、严谨性 8），全部处理完毕；已修 25、保留 0。4 条存疑均按报告给出的实跑输出或 dist 源码定位补齐证据后修正，无「补不了证」项。同一错误结论在报告未点名处复现的（第 3 篇 `stop`/`patchElement` 邻近段落、第 5 篇可选参数与通配复现处），随对应条目一并对齐口径并在条目内注明。

## 逐篇处理

### 1. 深入前端-Vue3-模板编译三段-tokenizer-transform-generate.md

#### 报告 [硬错] Demo 声称的产出标记与真实产物不符（`8 /* PROPS */` 不会出现）
- 处理：已修
- 原文位置：L306–311
- 新稿位置：L306–313
- 改动：L311 改为按报告证据的真实产物口径——`:class` 走 class 专用通道产出 `PatchFlags.CLASS`（2），与文本的 1 按位或得 `3 /* TEXT, CLASS */`，同一节点只有一个 flag；换成 `:id` 这类普通属性才出 `8 /* PROPS */`（`v-html` 亦为 `8 /* PROPS */, ["innerHTML"]`），换成 `class="fixed"` 只剩 `1 /* TEXT */`。demo 代码未动。
- 保留原因：不适用。

#### 报告 [硬错] `baseCompile` 片段把 `hoistStatic`/`cacheHandlers` 默认值写反
- 处理：已修
- 原文位置：L62–73（片段 L67–69）
- 新稿位置：L62–75
- 改动：两行 `!== false` 删除，改为 `...options` 透传；紧跟代码块补一段说明：`baseCompile` 与 `compiler-dom.compile` 对两项默认关，默认开的是 `@vue/compiler-sfc` 的 `compileTemplate`（含 `vue-loader`、`@vitejs/plugin-vue` 链路），直接 `compile()` 不会自动出现 `_hoisted_n` 或 `_cache[0]`。
- 保留原因：不适用。

#### 报告 [硬错] `cacheHandlers` 生效条件不是「没加 .once / .capture」
- 处理：已修
- 原文位置：L201
- 新稿位置：L203
- 改动：删去 `.once`/`.capture` 限定，改为「内联函数默认就会被缓存，与 `.once`/`.capture`/`.stop` 无关，带修饰符只是键名变成 `onClickOnce`、`onClickCapture`」。
- 保留原因：不适用。

#### 报告 [存疑] 产物示例与「`_hoisted_2` 模块级复用」仅为 ≤3.4 口径
- 处理：已修（补证充分）
- 原文位置：L264–280、L453
- 新稿位置：L266、L282、L455
- 改动：代码块前标注「Vue 3.4 及以前口径」；L280 说明 3.5 起改为按组件实例缓存进 `_cache`（`_cache[0] || (_cache[0] = _createElementVNode("p", _hoisted_1, "hello", -1 /* CACHED */))`），不再生成模块级 `_hoisted_2`；L453 追问答案同步改为「3.4 及以前共享安全，3.5 按实例缓存从根上避开共享」。产物代码块本身未改，代码围栏数守恒。
- 补证依据：报告给出的 3.5.47 实跑输出（`hoistStatic: true` 下为 `_hoisted_1 = { id: "app" }` 加 `_cache[0]`/`-1 /* CACHED */`，无 `_hoisted_2`）。
- 保留原因：不适用。

#### 报告 [严谨性] `Tokenizier` 拼写错，且「只暴露 parse()」与 3.5 实现不符
- 处理：已修
- 原文位置：L87、L90–116
- 新稿位置：L87、L90–116
- 改动：删去 `Tokenizier` 与「只暴露一个 `parse()`」；改为「下面这段按 3.4 及以前接口示意；3.5 起 `Tokenizer` 是模块级单例（`baseParse` 只调 `reset()` 复用），`parse(input)` 接收入参、缓冲字段是 `buffer`，`reset/getPos/peek/fastForwardTo` 也对外可见」。代码块保留 `parse()`/`this.source` 口径以与后文 L465 同口径一致，未动。
- 保留原因：不适用。

#### 报告 [严谨性] `transformElement` 片段不可直接运行
- 处理：已修
- 原文位置：L183–198
- 新稿位置：L185–200
- 改动：在 `postTransformElement` 内补 `let patchFlag, dynamicProps` 与 `const children = node.children`，消除严格模式/ESM 下的 `ReferenceError`；其余逻辑与代码块数量不变。
- 保留原因：不适用。

### 2. 深入前端-Vue3-画布渲染与图表物料接入.md

#### 报告 [硬错] ZRender「文字不显示」归因错误且与紧邻一句自相矛盾
- 处理：已修
- 原文位置：L299（正文）、L440（常见报错表）
- 新稿位置：L299、L440
- 改动：删除「没有先 `append` 一个 `svg` 根节点」这半句，只保留「同一容器被 D3 与 ZRender 先后接管、根节点打架」，并说明 `zrender.init` 自带 svg 根节点、图元只需 `zr.add()`；表格原因改为「容器被 D3 与 ZRender 共用」。同时清掉该句「课上演示了…现场」口播残留。
- 保留原因：不适用。

#### 报告 [存疑] 「Canvas 绘制成本与面积相关、与图元数弱相关」缺基准且口径可疑
- 处理：已修（补证充分）
- 原文位置：L188、L349、L623
- 新稿位置：L188、L349、L623
- 改动：L188 与 L623 统一改为「单图元绘制开销小、总耗时随图元数近似线性但斜率低，只有整块清屏或逐像素填充时成本才与画布面积强相关；SVG 节点上万后曲线更陡」，删去无基准的「一万个点和十万个点耗时差距不大」；L349 内存行补「图元本身几乎不额外占内存」，把「弱相关」明确限定为内存特征，避免与绘制耗时混用。未附数量级基准，故不保留原量化结论。
- 补证依据：报告指出的 Canvas2D 每图元至少一次 `fill`/`stroke`、耗时随图元数近似线性；ECharts 4.0 双引擎测评按数据量分档而非「差距不大」。
- 保留原因：不适用。

#### 报告 [严谨性] 「课上」课堂用语残留 11 处
- 处理：已修
- 原文位置：L50、L64、L112、L146、L186、L249、L299、L330、L360、L366、L398
- 新稿位置：同行号（L299 与硬错条目合并处理）
- 改动：分别改为「实践中第一件事」「这三段落到」「策略模式落到代码上」「还有一个容易忽略的细节」「切换之后…这个差异能破除」「可以理解成一支笔刷」「根因是…」「画地图的流程也是」「还有一条实践口径」「常见做法是把转换函数」「这层关系压成一句话就是」；删除「课上现场切了一次」这类无法复现的演示叙述，只留结论。技术点、数字、链接、表格、mermaid 与代码围栏数量均未变。
- 保留原因：不适用。

#### 报告 [严谨性] 包体积只有形容词、无可核数字
- 处理：已修
- 原文位置：L154
- 新稿位置：L154
- 改动：补入可核量级并注明口径——「以 ECharts 5/6 为例、不含 GL，全量 min 约 1 MB、gzip 后约 300 KB 量级；按需引入后同页面通常降到百 KB 量级，具体随注册模块数变化」。
- 保留原因：不适用。

### 3. 深入前端-Vue3-组件更新触发链从响应式到patch.md

#### 报告 [硬错] `patchElement` 片段把 `dynamicChildren` 错嵌进 `if (patchFlag > 0)`
- 处理：已修
- 原文位置：L262–276
- 新稿位置：L280–299
- 改动：`if (dynamicChildren) { patchBlockChildren(...) } else if (!optimized) { patchChildren(...) }` 移出 `patchFlag` 判断并放到 props 更新之前；补一段说明点明 `patchFlag === 0` 的 block 仍能 patch 动态子节点、`!optimized` 兜底手写 render。主线「靶向 patch」不再被反例推翻。
- 保留原因：不适用。

#### 报告 [硬错] 「`effect.stop()` 后 dep 仍留引用、trigger 跳过已停止 effect」与实现相反
- 处理：已修
- 原文位置：L290
- 新稿位置：L311
- 改动：改为「`stop()` 会把订阅者从所有 dep 上摘除并清空 `deps`，之后赋值不再通知；`trigger` 没有 active 校验，不再触发是因为已不在 dep 里」。排查方向由「去 trigger 找 active 判断」纠正为「看订阅是否已被摘除」。
- 保留原因：不适用。

#### 报告 [硬错] `v-html` 并非「给不出精确标记、退化成全量比对」
- 处理：已修
- 原文位置：L280
- 新稿位置：L301
- 改动：把 `v-html` 移出全量比对清单，换成 `v-bind="obj"`（FULL_PROPS）；补一句 `v-html` 编译成 `8 /* PROPS */` 加 `dynamicProps: ["innerHTML"]`，只比对一个键，仍属定向更新。动态组件、手写 `h()` 两条原结论保留。
- 保留原因：不适用。

#### 报告 [硬错] Demo2 日志无法产出文中结论
- 处理：已修
- 原文位置：L345–376（父 L347–353、子 L363–369、结论 L376）
- 新稿位置：L373–401
- 改动：父子组件均改用 `onBeforeUpdate` 打点（父 `parent beforeUpdate`、子 `child beforeUpdate`），删去顶层 `renders++`/`console.log('child render', ...)`；结论同步改为「`parent beforeUpdate` 在 `child beforeUpdate` 之前，对应父先渲染子后渲染」，并点明 `<script setup>` 顶层只执行一次、打点必须进更新钩子。选 `onBeforeUpdate` 而非 `onUpdated` 是为了保留「父先子后」的渲染顺序（`onUpdated` 是子先父后的 post 回调）。
- 保留原因：不适用。

#### 报告 [存疑] `instance.update` 挂 id、scheduler 入队 update 属 3.4，3.5 已拆分
- 处理：已修（补证充分）
- 原文位置：L35、L63–73、L81
- 新稿位置：L35、L63–81
- 改动：整体按 3.5 口径重写——`new ReactiveEffect(componentUpdateFn, NOOP)`，`instance.update = effect.run.bind(effect)`，`instance.job = effect.runIfDirty.bind(effect)`，`job.i = instance`、`job.id = instance.uid`、`effect.scheduler = () => queueJob(job)`；正文 L75 同步说明 `update` 与 `job` 的分工，L81 改为 `job.id` 并注明 3.4 及以前挂在 `instance.update`、本文按 3.5。不再混用两代 API。
- 补证依据：报告给出的 3.5.47 `runtime-core.cjs.js` 原文（`const update = effect.run.bind(effect); const job = effect.runIfDirty.bind(effect); job.i = instance; job.id = instance.uid; effect.scheduler = () => queueJob(job)`）。
- 保留原因：不适用。

#### 报告 [严谨性] `shouldUpdateComponent` 片段删去优化分支与指令短路却标成完整源码
- 处理：已修
- 原文位置：L210–224、L227–237
- 新稿位置：L210–256
- 改动：补 `if (nextVNode.dirs || nextVNode.transition) return true`；补 `if (optimized && patchFlag >= 0) { DYNAMIC_SLOTS / FULL_PROPS / PROPS 分支 } else { 原四个判断 }`，末尾 `return false`。配套正文把「四个判断按顺序短路」「props 引用相同」限定为非优化路径，插槽与快捷路径分别对应 `DYNAMIC_SLOTS` 与 `dynamicProps` 遍历。补齐 `dirs` 短路也消除了与第 4 篇「组件上的指令」的矛盾。
- 保留原因：不适用。

### 4. 深入前端-Vue3-自定义指令的生命周期与绑定时机.md

#### 报告 [硬错] `mountElement` 顺序写成「先应用 props 再 created」，与表格及源码相反
- 处理：已修
- 原文位置：L85（正文）、L87–95（mermaid）
- 新稿位置：L85、L87–104
- 改动：正文与 mermaid 统一为「创建 DOM → 子节点 → `created` → props/事件 → `beforeMount` → 插入父容器 → post 队列 `mounted`」，与 L77 表格对齐。连带把 L142「只改属性可放 created」补上前提：要避开 VNode props 已声明的键（否则被后续 `patchProp` 覆盖），避免一处错带偏整节。
- 保留原因：不适用。

#### 报告 [存疑] 「指令改的样式一定会被下一次 patch 覆盖」缺前提条件
- 处理：已修（补证充分）
- 原文位置：L168、L406–408
- 新稿位置：L168、L406–408
- 改动：两处均补前提「仅当元素自身带动态 `style`（或 `FULL_PROPS`、或 `style` 走 `cssText`）时才重放 `patchStyle`/`patchProp`」，并写明「无动态 style/props 时 `patchElement` 不碰 style，指令写入值保留」；结论仍落在 CSS 变量方案与 `mounted`/`updated` 双写加短路。
- 补证依据：报告给出的 jsdom 实跑（仅静态 class 时颜色仍为 red；带 `:style` 且值变化时变 green）。
- 保留原因：不适用。

#### 报告 [严谨性] 「课上/课时」课堂用语残留 6 处
- 处理：已修
- 原文位置：L28、L42、L69、L140、L189、L335
- 新稿位置：同行号
- 改动：改为「有两个典型例子」「这就是指令作为切面的意义」「常见错误写法是把…」「前面那个自动聚焦的例子」「拖放例子如果用」「用 `v-draggable` 与 `v-droppable` 组合」。技术点、代码、表格、mermaid 与代码围栏数量均未变。
- 保留原因：不适用。

#### 报告 [严谨性] 「带指令节点因需绑定组件实例而不被静态提升」原因不对
- 处理：已修
- 原文位置：L183
- 新稿位置：L183
- 改动：改为「带指令的 VNode 不被提升（要经 `withDirectives` 包裹并标 `NEED_PATCH`），但静态 props 对象照样提升（仍有 `const _hoisted_1 = { class: "x" }`），与组件实例绑定无关；`binding.instance` 只是使用处的渲染上下文」。删去错误归因，未删技术点。
- 保留原因：不适用。

### 5. 深入前端-Vue3-路由匹配与动态参数解析.md

#### 报告 [硬错] 可选参数缺失时空字符串被写成「键不存在 / undefined」
- 处理：已修
- 原文位置：L121
- 新稿位置：L121（同一结论复现处 L210、L453、L455 一并对齐）
- 改动：L121 改为「键存在且值为空字符串，`/post/vue` 的 `params` 是 `{ category: 'vue', slug: '' }`，判空用 `params.slug === ''` 或 `!params.slug`，`'slug' in params` 恒为 true」；L210 `/list` 的 `page` 改为 `''`；L453 标准答案与 L455 类型形态同步改为「空字符串且键仍在」。判断写法由「不要用 `=== ''`」纠正为「`=== ''` 才是可用判断」。
- 补证依据：报告给出的 4.6.5 与 4.0.0 实跑（均为 `{"category":"vue","slug":""}`、`'slug' in params === true`，非版本差异）。
- 保留原因：不适用。

#### 报告 [硬错] `matched[i].params` 不存在
- 处理：已修
- 原文位置：L147–148
- 新稿位置：L146–148
- 改动：改为「`matched` 里取不到，`RouteRecordNormalized` 不带 `params`，`matched[0].params` 恒为 `undefined`；同名参数只保留最后命中的一层，需改成不同参数名或 `props` 函数按层注入」。举例改为父 `:tenantId`、子 `:id`，不再给出会抛错的取值链。L146 的「课上演示」同步改为「一个直观的验证」。
- 保留原因：不适用。

#### 报告 [硬错] 「通配少写 `*` 只能匹配一段」不成立（L200、L390–392 两处）
- 处理：已修
- 原文位置：L200、L390–392
- 新稿位置：L200、L390–392（同一结论复现的 L425 易错行一并对齐）
- 改动：L200 改为「`(.*)` 已含斜杠，少写 `*` 仍能匹配 `/a/b/c`，只是 `params.pathMatch` 从数组变字符串；少写 `(.*)` 才会因 `[^/]+` 匹配不到斜杠」；难点二原因改为「真正让正常页掉进 404 的是子路由绝对路径导致前缀未继承，少 `*` 不是原因」；L425 易错行同步改为「`*` 只决定数组还是字符串，不影响命中」。
- 补证依据：报告给出的 4.6.5 与 4.0.0 实跑（`/:pathMatch(.*)` 命中 `/a/b/c` 得字符串 `"a/b/c"`，`/:pathMatch(.*)*` 得数组 `["a","b","c"]`）。
- 保留原因：不适用。

#### 报告 [硬错] 「子路由绝对路径会让 matched 少一层、父级 RouterView 渲染不出来」
- 处理：已修
- 原文位置：L59
- 新稿位置：L59
- 改动：改为「绝对路径子路由仍挂在父记录下，`matched` 依旧两层、父级 layout 照常渲染；变的是 URL 去掉父前缀，导致面包屑/高亮失配」。
- 保留原因：不适用。

#### 报告 [严谨性] 「课上」课堂用语残留 3 处
- 处理：已修
- 原文位置：L28、L146、L202
- 新稿位置：L28、L146、L202
- 改动：改为「这三块可以概括成」「一个直观的验证」「在 Vue Router 4 里写星号没用是版本差异，不是写法错误」；删除无法复现的「课上演示」。技术点、代码、表格、mermaid 与代码围栏数量均未变。
- 保留原因：不适用。

## 质检核对

- 条目数：报告 25 条 ↔ 本记录 25 条，一致；已修 25、保留 0。
- 代码块守恒（围栏行 原→新）：22→22、30→30、28→28、30→30、34→34，均未减少；报告要求补的代码内容在原围栏内补齐，未新增围栏。
- H1：5 篇各 1 个，与原文一致且与文件名同题；无标题跳级。
- 残留扫描：5 篇均无 `课时/课上/素材里/转写稿/稿中/同学`、无跨篇引用（上一篇/下一篇/本章）、无文末模板评分行。第 4 篇 L13/L164 的「被 diff 覆盖的现场」是技术语境的「现场」，非课堂口播残留，按未点名原文保留。
- 正文体量（字符数 原→新）：20519→21394、20795→20923、16955→18848、19101→19442、16295→16545，均增加，无缩水。
- 未点名的术语、API、数字、结论、表格、mermaid 与参考文档链接均按原文保留。
