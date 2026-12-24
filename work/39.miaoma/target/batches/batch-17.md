# Batch 17 第一遍检查报告
> 审核范围：05-Vue3架构，5 篇
> 铁律：work/source/ 只读，未修改任何原文

复现环境：`/tmp/vuecheck`（`vue@3.5.47`、`vue-router@4.6.5`、`pinia@2.3.1`、`@vue/compiler-dom` 同版本、`jsdom`）；对照环境 `/tmp/v33`（`vue@3.3.13`）、`/tmp/v34`（`vue@3.4.38`）、`/tmp/vr3`（`vue-router@3.6.5`）。下文「证据」均为实跑输出或安装包 dist 源码定位。

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-Vue3-预览器与编辑器的双实例隔离.md | 2 | 0 | 2 | 需修（keep-alive 淘汰行为写反、v-memo 理由不成立） |
| 深入前端-Vue3架构-ref与reactive的响应式原理及watch刷新时机.md | 1 | 0 | 3 | 需修（watchEffect 选项列错 + 评分模板行 + 孤立追问） |
| 深入前端-Vue3架构-从provide-inject到Pinia的状态管理演进与源码结构.md | 0 | 1 | 4 | 需修（defineStore「源码」为伪代码、拖拽示例不可跑、评分模板行） |
| 深入前端-Vue3架构-虚拟DOM-Diff的最长递增子序列与PatchFlags编译优化.md | 3 | 1 | 2 | 需修（getSequence demo 输出错、v-if 与 KEYED_FRAGMENT 认错） |
| 深入前端-Vue3架构-路由守卫链与History队列的状态管理.md | 4 | 0 | 3 | 需修（setLocation 缺 `position++`、源码归属错、triggerListeners 时机错、beforeRouteEnter 时点错） |

共性：5 篇均有课堂用语残留（依次 5/7/5/4/7 处）；第 2、3 篇文末有评分模板行（`相关度：96%/95%……`），其余 3 篇无；5 篇均无 `1048560` 类魔数、无机构名、无跨篇引用（上一篇/本章等）；代码围栏全部闭合（24/30/28/16/22，均为偶数）、均只有 1 个 H1、未发现标题跳级。

## 逐篇明细

### 1. 深入前端-Vue3-预览器与编辑器的双实例隔离.md

#### [硬错] `keep-alive` 达到 `max` 淘汰时是真正卸载，不是 `deactivated`
- 位置：L276
- 原文：> `max` 设成 3 意味着最多缓存三个页面实例，超出的按 LRU 淘汰。淘汰时 `deactivated` 会触发，但不会 `unmounted`，所以画布的 `dispose` 必须写在 `deactivated` 里，不能只写在 `beforeUnmount`。
- 问题：与真实行为相反。淘汰走的路径是先 `resetShapeFlag` 再 `unmount`，实例被真正销毁，`beforeUnmount`/`unmounted` 触发、`deactivated` 不触发。照文中做法把 `dispose` 只写在 `deactivated` 里，淘汰时画布反而泄漏——这恰好是后文「难点三」要解决的故障。
- 证据/复现（3.5.47，jsdom 实跑，`KeepAlive max=1`，A→B→C）：日志为 `A:mounted / A:activated / A:UNMOUNTED / B:mounted / B:activated / … / B:UNMOUNTED / C:mounted / C:activated`，全程没有 `B:deactivated`。同一实验 `max=3` 切页才是 `A:activated | A:deactivated | B:activated`。
- 建议：改为「淘汰时触发 `unmounted`（`deactivated` 不触发）；`dispose` 要同时覆盖 `deactivated`（正常缓存切走）与 `beforeUnmount`（被淘汰/卸载）两条路径，或用 `onScopeDispose` 统一收口」。
- 等级：硬错

#### [硬错] `v-memo` 的理由（父组件重渲染会让 `component :is` 重建内部实例）不成立
- 位置：L173
- 原文：> 原因是每次父组件重渲染，`component :is` 都可能重新解析组件，导致内部实例被重建。
- 问题：`<component :is>` 绑定的是稳定组件引用（本文 demo 正是 `device === 'mobile' ? MobilePreviewer : LaptopPreviewer`），父组件重渲染只走 patch，不会重建实例；`v-memo` 本身也不会阻止「vnode 类型变了」的重建，它做的是依赖未变时跳过整棵子树的 patch。这个因果与本文 L175、L464（「跳过整个子树的 diff」）自相矛盾，会让读者误以为 `v-memo` 能防 remount。
- 证据/复现（3.5.47，模板 `<component :is="Child" />`，父组件重渲染 2 次）：`初次渲染 Child.setup = 1`，两次重渲染后仍为 `1`。
- 建议：把原因改成「父组件重渲染仍会进入子树的 patch/diff；`v-memo` 让依赖未变时直接复用上次 vnode、跳过这段 patch」，删掉「实例被重建」。
- 等级：硬错

#### [严谨性] 示例把 `device` 放进 `key`，与「难点一」的结论冲突
- 位置：L113-116、L315-316 对 L387
- 原文：> `:key="`${device}-${pageId}`"`（示例）；「解法：把 `key` 收窄到只带 `pageId`，设备切换只改容器尺寸」（L387）
- 问题：正文 L122 与难点一都主张设备切换不要用 `key` 重建，但两处可运行示例仍写 `device-pageId`，读者直接抄示例就会得到「切设备闪白」的原始故障，且没有任何注释说明这是「反例」。
- 证据/复现：文本互证（L113/L315 与 L122/L387），无需运行。
- 建议：示例 key 改为 `:key="pageId"`，另起一段用注释标出「反例：把 device 写进 key 会整树重建」。
- 等级：严谨性

#### [严谨性] 课堂用语残留 5 处
- 位置：L48、L62、L102、L173、L196
- 原文：> 「课上的处理顺序很值得注意」「课上反复强调」「课上的方案是」「课上的运行端渲染器里有这么一段」「课上一句话总结得很准」
- 问题：以课堂口吻叙述，脱离课程语境后主体缺失（谁的「处理顺序」？）。
- 建议：改为「实践中更稳的顺序是」「一个反复被强调的点是」「本文采用的方案是」等中性表述；L173 随上一条一并改写。
- 等级：严谨性

### 2. 深入前端-Vue3架构-ref与reactive的响应式原理及watch刷新时机.md

#### [硬错] 把 `immediate`/`deep`/`once` 当成 `watchEffect` 的选项
- 位置：L127-136、L215
- 原文：> 「课时重点讲了 `watchEffect` 的选项……`{ immediate?, deep?, once?, flush? }`」；API 表「`watchEffect` … 选项：`flush`、`immediate`、`deep`、`once`」
- 问题：`watchEffect` 的选项只有 `flush`（外加调试用的 `onTrack`/`onTrigger`）；`immediate`、`deep`、`once` 属于 `watch` 的 `WatchOptions`。`watchEffect` 本身就立即执行一次，也不做深比较，传这些键在 TS 下直接报错，示例属不可运行写法。
- 证据/复现（`@vue/runtime-core@3.5.47` 与 `@3.4.38` 的 d.ts 一致）：
  `export interface WatchEffectOptions extends DebuggerOptions { flush?: 'pre' | 'post' | 'sync'; }`
  `export declare function watchEffect(effect, options?: WatchEffectOptions)`
  `export interface WatchOptions<Immediate> extends WatchEffectOptions { immediate?; deep?; once?; }`
- 建议：两种改法——(a) 选项块改成 `watch` 的 `WatchOptions` 并注明「`watchEffect` 只接受 `flush`」；(b) 删掉 `immediate`/`deep`，`once` 标注「3.4+ 的 `watch` 选项」。L215 同步修正。
- 等级：硬错

#### [严谨性] 文末保留模板评分行
- 位置：L437
- 原文：> 相关度：96%。是否需要继续：否。代码是否可运行：是。
- 问题：自动化产线残留，与正文无关；且「代码是否可运行：是」与 demo 之外的机制描述口径无关，属于无信息量断言。
- 建议：整行删除。
- 等级：严谨性

#### [严谨性] `验证与边界` 之后插入一条无答案的孤立【追问】
- 位置：L421
- 原文：> 【追问】组件卸载时 `onCleanup` 还会被调用吗，它和 `onUnmounted` 的时机差别在哪
- 问题：结构错乱：该行夹在 `## 验证与边界`（L416-420）与 `## 参考文档`（L423）之间，既不是小节标题也不是完整问答；同一问题在 L411 已有答案，形成重复且位置错误的悬空句。
- 证据/复现：文本结构核对（L420 后直接接 L421，再接 `## 参考文档`）。
- 建议：删除 L421；若要保留该问，应并入「题目四」的【追问】列表。
- 等级：严谨性

#### [严谨性] 课堂用语残留 7 处
- 位置：L3、L29、L114、L127、L160、L418、L420
- 原文：> 「基于 Vue 3 进阶课时」「课时把…作为核心 API 讲解」「课时演示了」「课时重点讲了」「课时的 `watch` 类型定义」「文中代码基于课时演示…还原」「课时还涉及…」
- 问题：课程口播痕迹，且 L3/L418 用「课时」给全文做事实担保，读者无从核对。
- 建议：改为「Vue 3 的响应式实现」「按官方文档与源码核对」等；L160 改为「`watch` 的类型定义（简化）」。
- 等级：严谨性

### 3. 深入前端-Vue3架构-从provide-inject到Pinia的状态管理演进与源码结构.md

#### [存疑] `defineStore` 的「源码形状」与真实定义不符，却被断言「核心逻辑一致」
- 位置：L146-152、L367、L419
- 原文：> `if (typeof id !== 'string') { throw new Error(`'id' must be a string`) } return createStore(id, options)`
- 问题：Pinia 里没有 `createStore` 这个函数，`defineStore` 直接在函数体内定义并 `return useStore`（闭包），实例化在 `useStore` 内分发到 `createSetupStore` / `createOptionsStore`；错误文案也不是 `'id' must be a string`。文中结论（返回创建函数、延迟实例化）正确，但把伪代码当「源码形状」讲、又声明「核心的 id 校验与返回创建函数逻辑一致」，读者去读源码会对不上号。
- 证据/复现（`pinia@2.3.1` dist）：`function defineStore(idOrOptions, setup, setupOptions) { … function useStore(pinia, hot) { … if (!pinia._s.has(id)) { if (isSetupStore) createSetupStore(id, setup, options, pinia) … } } … }`；id 校验文案为 `[🍍]: "defineStore()" must be passed a store id as its first argument.`，且仅在 dev 且传入对象形式时触发。
- 建议：把代码块标注为「伪代码」，删掉 `createStore` 与那句错误文案，改为「校验 id → 返回 `useStore` 闭包 → 首次调用时查 `pinia._s`，未命中则 `createSetupStore`/`createOptionsStore`」；L367、L419 同步。
- 等级：存疑（结论对、源码细节错，需按真实源码二次核对后改写）

#### [严谨性] 开篇拖拽示例不可运行，且与文字描述不一致
- 位置：L26-38
- 原文：> 「mousedown 时记录起点，mousemove 时更新坐标，mouseup 时清理监听」；代码 `x.value = startLeft + e.clientX - startX`
- 问题：片段里 `startX`、`startY`、`dragDom` 均未定义，`onMounted` 中也没有注册 `mousedown`/`mousemove`/`mouseup`，与文字描述的「记录起点、清理监听」不匹配，无法直接运行。
- 证据/复现：静态核对（`startX`/`startY` 在文件内无声明）。
- 建议：补全 `startX/startY` 的赋值与三个监听、`onBeforeUnmount` 清理，或明确标注「省略了事件绑定」。
- 等级：严谨性

#### [严谨性] 「provide 不带响应式追踪」与后文自相矛盾
- 位置：L61 对 L328
- 原文：> 「缺点是不带响应式追踪的约定」（L61）；「提供 `ref` 或 `reactive` 对象本身，不要提供 `.value` 解包后的值」（L328）
- 问题：provide/inject 本身对 ref/reactive 完全保留响应性，L61 的表述容易被读成「inject 拿不到响应式更新」；后文又要求「提供 ref 保持响应」，同一篇内口径不一。
- 建议：改为「没有约定式的响应式/调试契约（不强制用 ref、无 DevTools 面板、无持久化）」。
- 等级：严谨性

#### [严谨性] 文末保留模板评分行
- 位置：L437
- 原文：> 相关度：95%。是否需要继续：否。代码是否可运行：是。
- 问题：产线残留；且本篇 demo 中拖拽片段本身不可运行，这句断言与事实相抵。
- 建议：整行删除。
- 等级：严谨性

#### [严谨性] 课堂用语残留 5 处
- 位置：L3、L26、L143、L419、L421
- 原文：> 「基于 Vue 3 状态管理课时」「课时用一个拖拽组件引出」「课时展示了 `defineStore` 的简化源码」「课时展示的简化版本」「课时还涉及 Composition API 基础…」
- 问题：课堂口播痕迹。
- 建议：改为「本篇从…切入」「Pinia 官方源码（简化后）」「本篇聚焦状态管理主线」等。
- 等级：严谨性

### 4. 深入前端-Vue3架构-虚拟DOM-Diff的最长递增子序列与PatchFlags编译优化.md

#### [硬错] `getSequence` demo 的期望输出写错，两处重复同一错误
- 位置：L274、L277、L372
- 原文：> `console.log(getSequence([0, 3, 1, 4, 2]));  // 期望 [2, 4]，对应值 1, 2`；「值为 0 的位置跳过，剩下 `3, 1, 4, 2` 的最长递增子序列是 `1, 2`，对应下标 `2` 和 `4`」
- 问题：照抄的这份实现（与 Vue 内置实现逐行一致）`result` 初值是 `[0]`，数组首项为 0 时循环跳过它，但种子下标 0 仍留在结果里，因此实际返回 `[0, 2, 4]`。另外对子数组 `[3,1,4,2]`，该算法返回的是 `[1,3]`（值 3、4），也不是「下标 2 和 4」。读者跑 demo 得到的输出与注释不符。
- 证据/复现（node 实跑，先跑文中代码，再抽取 `@vue/runtime-core` dist 里的 `getSequence`）：
  `input [0,3,1,4,2] => [0,2,4]`；`Vue 内置 getSequence([0,3,1,4,2]) = [0,2,4]`；`input [3,1,4,2] => [1,3]`；`Vue 内置 = [1,3]`。
- 建议：注释改为 `// 返回 [0, 2, 4]`，并说明「下标 0 是种子位（Vue 调用时首位恒为已存在节点），所以结果里会出现 0；0 值只表示该项不参与比较」；L277/L372 的「1,2 / 下标 2 和 4」同步改为「3,4 / 下标 1 和 3」或换一个首位非 0 的示例。
- 等级：硬错

#### [硬错] 把 `v-if` 分支说成 fragment、需要 `KEYED_FRAGMENT`
- 位置：L292、L392、L402
- 原文：> 「`v-if` 的多个分支会形成 fragment，需要 `KEYED_FRAGMENT` 标记」；「`v-if` 分支形成的 fragment 需要 `KEYED_FRAGMENT`/`STABLE_FRAGMENT` 才可优化」；「`v-if`/`v-else` 切换…必须给 fragment 打 `KEYED_FRAGMENT` 才会走优化路径」
- 问题：`v-if`/`v-else` 编译成三元表达式 + 两个独立 element block，不产生 fragment，也不会打 `KEYED_FRAGMENT`；`KEYED_FRAGMENT`(128) 专属于带 `:key` 的 `v-for`。按文中「检查点」排查会得出错误结论（以为 v-if 场景必然退化）。
- 证据/复现（`@vue/compiler-dom@3.5.47`）：
  `<div><p v-if="a">1</p><p v-else>2</p></div>` → `a ? (_openBlock(), _createElementBlock("p",{key:0},"1")) : (_openBlock(), _createElementBlock("p",{key:1},"2"))`；
  `<p v-for="i in list" :key="i">` → `_createElementBlock(_Fragment, null, _renderList(...), 128 /* KEYED_FRAGMENT */)`。
- 建议：把「v-if 分支」从 `KEYED_FRAGMENT` 的例子里删掉；`v-if` 场景的退化原因是「分支内动态结构多变、`dynamicChildren` 不稳定」，与 fragment 标记无关。
- 等级：硬错

#### [硬错] `patchFlag` 是 `_createElementVNode` 的第 4 个参数，不是第 3 个
- 位置：L415
- 原文：> 判断优化是否生效，看编译产物里的 `_createElementVNode` 第三个参数。
- 问题：第 3 个参数是 `children`，`patchFlag` 排在第 4 位。按「第三个参数」去看到的是文本子节点，判断必然出错。
- 证据/复现：编译 `<div><span>{{ msg }}</span></div>` → `_createElementVNode("span", null, _toDisplayString(msg), 1 /* TEXT */)`；`createBaseVNode(type, props, children, patchFlag, dynamicProps, …)`。
- 建议：改为「第 4 个参数（`1 /* TEXT */`、`2 /* CLASS */` 这类注释）」。
- 等级：硬错

#### [存疑] `PatchFlags` 枚举与文中自称的「3.4 之后的实现」不符
- 位置：L178-192、L226-227、L406、L416
- 原文：> `HOISTED = -1, BAIL = -2`；「字段名以 3.4 之后的实现为准」
- 问题：该枚举缺 `DEV_ROOT_FRAGMENT = 1 << 11`（3.3/3.4 均已存在），也不含 3.5 的 `CACHED = -1`。3.5 已删除 `HOISTED`，`CACHED` 占了 `-1`。因此这份表既不是 3.4 的完整快照，更不符合「3.4 之后」的口径；L406「`HOISTED` 为什么是 `-1`」在 3.5 下无对应常量。
- 证据/复现：`@vue/shared@3.4.38` → `…"DEV_ROOT_FRAGMENT": 2048, "HOISTED": -1, "BAIL": -2`；`@vue/shared@3.5.47` → `…"DEV_ROOT_FRAGMENT": 2048, "CACHED": -1, "BAIL": -2`（无 `HOISTED`）。
- 建议：改写为「以 3.4 为准」并补 `DEV_ROOT_FRAGMENT`；或升级到 3.5 口径（`CACHED = -1`、`BAIL = -2`、无 `HOISTED`），两处 API 表与追问同步。
- 等级：存疑

#### [严谨性] 「setup 返回大对象 → 父级 PROPS 全量比对」归因不准
- 位置：L291、L401
- 原文：> 「是否在 `setup` 里返回了整个大对象导致父级 `PROPS` 全量比对」；「把整个大对象从 `setup` 返回给模板，父级对子组件会退化成 `FULL_PROPS` 比对」
- 问题：触发 `FULL_PROPS`(16) 的是模板里的 `v-bind="obj"` 对象展开，而不是「setup 返回大对象」；显式 `:a="big.a" :b="big.b"` 不会退化成 `FULL_PROPS`。这样的因果容易让读者去优化错误的点。
- 证据/复现：`<Child v-bind="big" />` → `_createBlock(_component_Child, _normalizeProps(_guardReactiveProps(big)), null, 16 /* FULL_PROPS */)`；`<Child :a="big.a" :b="big.b" />` → 无 `FULL_PROPS`。
- 建议：改为「模板里用 `v-bind="大对象"` 传参会退化为 `FULL_PROPS`，需要在运行时逐键比对；拆成显式 prop 才能回到 `PROPS`/无标记」。
- 等级：严谨性

#### [严谨性] 课堂用语残留 4 处
- 位置：L3、L40、L175、L416
- 原文：> 「从课时里那张节点映射关系图出发」「课时展示的 `parse` 方法里」「课时里列出的枚举」「本节涉及的源码片段来自课时演示…」
- 问题：课堂口播痕迹；L416 一边说「以 3.4 之后为准」一边沿用课时旧枚举（见上条存疑）。
- 建议：改为「从 Vue 3 的节点映射关系说起」「`tokenizer.ts` 的 `parse` 里」「Vue 3 的枚举如下」「源码片段取自 vuejs/core」。
- 等级：严谨性

### 5. 深入前端-Vue3架构-路由守卫链与History队列的状态管理.md

#### [硬错] `setLocation` 片段漏掉 `position++`，与「游标随之前移」自相矛盾
- 位置：L144-150 对 L160、L345
- 原文：> `function setLocation(location) { if (position !== queue.length) { queue.splice(position) } queue.push(location) }`；「然后把新地址 `push` 进队列，游标随之前移」
- 问题：这份「源码」没有推进游标。按它执行，`position` 永远停在初值，第二次 `push` 时会误判「有未来分支」并 `splice` 掉刚写入的记录，与正文描述、也与真实实现都不一致。真实实现第一步就是 `position++`。
- 证据/复现（`vue-router@4.6.5` dist，`src/history/memory.ts`）：
  `function setLocation(location$1, state = {}) { position++; if (position !== queue.length) queue.splice(position); queue.push([location$1, state]); }`
- 建议：补回 `position++` 与 `state` 参数：`position++; if (position !== queue.length) queue.splice(position); queue.push([location, state])`。
- 等级：硬错

#### [硬错] 这段代码属于 `memory.ts`（SSR 内存 history），不是 html5，也不是「浏览器历史栈」
- 位置：L141、L157、L397
- 原文：> 「课时展示的这段源码是整个路由状态管理的核心」；「用一个数组 `queue` 加一个游标 `position` 来模拟浏览器的历史栈」；「行为在 vue-router 源码 `history/html5.ts` 附近」
- 问题：`setLocation`/`queue`/`position`/`triggerListeners` 全部位于 `createMemoryHistory`（`src/history/memory.ts`），用于 SSR；`html5.ts` 没有这些符号，浏览器模式用原生 `history.state.position` 记录位置。把 SSR 内存实现说成「浏览器前进后退的真实机制」并指到 `html5.ts`，是源码归属硬错，会误导读者去 html5 里找不到代码。
- 证据/复现（dist 定位）：`grep -n "function setLocation"` 只命中 633 行，其上 1 行是 `//#region src/history/memory.ts` 与 `function createMemoryHistory(base = "")`；`triggerListeners` 唯一的调用点在 memory 的 `go()` 内；`html5.ts` 段落中检索 `setLocation` 为 0 命中。
- 建议：改为「vue-router 4 的 `createMemoryHistory`（`history/memory.ts`）用 queue+position 模拟历史栈，可拿它理解浏览器『截断未来』的语义；浏览器实现（`html5.ts`）把位置存在 `history.state.position` 里，按 `popstate` 直接切换，不维护该队列」；L397 的路径同步改。
- 等级：硬错

#### [硬错] `triggerListeners` 的时机与「订阅者」都写错
- 位置：L177-179
- 原文：> 「订阅者包括 `router.afterEach`、`<router-link>` 的激活态计算、以及 `useRoute()` 返回的响应式对象」；「关键在于它只在**导航确认之后**触发，不在地址变化时立即触发」
- 问题：方向完全相反。`triggerListeners` 仅在 memory 的 `go()`（后退/前进）里调用，作用是把「地址要变了」通知给路由，路由在 `history.listen` 回调里紧接着 `navigate()` 跑守卫——它是导航的**入口**，不是确认后的通知；`afterEach`、`router-link` 激活态、`useRoute()` 都不注册在这个监听列表里（它们依赖 `currentRoute`）。
- 证据/复现（`vue-router@4.6.5` dist）：
  `go(delta, shouldTrigger = true) { … position = …; if (shouldTrigger) triggerListeners(this.location, from, { direction, delta }) }`；
  `routerHistory.listen((to, _from, info) => { … pendingLocation = toLocation; … navigate(toLocation, from) … })`（L2594-2608）。守卫尚未执行，监听器已收到新地址。
- 建议：改为「`triggerListeners` 在 pop（`go`）时就通知路由，路由在回调里启动导航、跑守卫；`afterEach` / `router-link` / `useRoute` 走的是 `currentRoute`，与这个监听无关」；删掉「守卫拦截时监听器收到旧地址」这句。
- 等级：硬错

#### [硬错] `beforeRouteEnter` 在「组件实例创建后」执行，与同文 L113 矛盾
- 位置：L318、L323
- 原文：> 「组件实例创建后 `beforeRouteEnter` 执行，但它拿不到 `this`」；「解析异步组件 → 创建实例调 `beforeRouteEnter` → `beforeResolve`」
- 问题：`beforeRouteEnter` 执行时实例尚未创建（这正是拿不到 `this` 的原因，L113 写对了）。说成「创建实例后执行」，因果自相矛盾，也与 Vue Router 官方顺序（解析异步组件 → `beforeRouteEnter` → `beforeResolve` → 确认 → `afterEach` → DOM 更新 → `next(vm)`）不符。
- 证据/复现（vue-router 4.6.5 + jsdom，`/ → /b`）：
  `beforeEach / B:beforeRouteEnter(this 非组件实例) / beforeResolve / afterEach / B:setup(实例创建)`；首次进入时 `afterEach` 里读到的仍是旧 DOM（`#page 文本=a`）。
- 建议：改为「异步组件解析完成后、导航确认前执行 `beforeRouteEnter`，此时实例尚未创建，只能通过 `next(vm => …)` 在挂载后取实例」；L323 的串联改为「解析异步组件 → `beforeRouteEnter` → `beforeResolve` → …… → 实例创建/挂载」。
- 等级：硬错

#### [严谨性] 「`addRoute` 之后必须重新导航才生效」过度概括
- 位置：L203、L218
- 原文：> 「`addRoute` 之后必须触发一次导航（`router.replace(router.currentRoute.value.fullPath)`）才能让新路由生效，直接改 `routes` 数组不会触发重新匹配」
- 问题：新路由对**后续导航**立即可匹配，无需再导航；只有「当前停留在该路径、需要让 `currentRoute.matched` 立刻刷新」时才需要 `replace` 一次。文中「必须」会让读者误以为不 replace 就跳不过去，L398 也承认这是「实践结论」。
- 建议：改为「`addRoute` 会立即更新 matcher，后续导航即可命中；若当前路径就需要反映新记录（如权限补路由后原地渲染），再 `router.replace(currentRoute.fullPath)` 触发一次重解析」。
- 等级：严谨性

#### [严谨性] 子路由示例用 `h('div')` 当 `component`，且 `h` 未导入
- 位置：L58-66
- 原文：> `{ path: '/1', component: h('div', 'detail 1') }`
- 问题：`component` 需要组件定义，传 `h()` 返回的 VNode 不是合法组件；片段也没有 `import { h } from 'vue'`，示例无法运行。
- 建议：改成 `component: { render: () => h('div', 'detail 1') }` 并补导入，或直接用真实组件名。
- 等级：严谨性

#### [严谨性] 课堂用语残留 7 处
- 位置：L3、L30、L46、L69、L118、L141、L399
- 原文：> 「课时里给了一段很少被讲到的源码」「课时演示的 `createRouter`」「课时里给了两种写法」「课时演示用的是绝对写法」「课时里 `beforeEach` 的示例」「课时展示的这段源码」「本节路由配置来自课时演示」
- 问题：课堂口播痕迹；L141/L3 的「课时源码」正是被误归属为 html5 的那段（见硬错二），残留还放大了错误。
- 建议：改为「vue-router 4 的 memory history 里有这样一段」「`createRouter` 只做三件事」「两种写法如下」「下面的配置用了绝对路径」等；L399 改为「示例基于 vue-router 4」。
- 等级：严谨性
