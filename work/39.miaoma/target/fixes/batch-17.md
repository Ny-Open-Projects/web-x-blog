# Batch 17 修复记录
> 输入报告：batches/batch-17.md
> 修订稿：blog/05-Vue3架构/（5 篇）
> 说明：以报告点名的 5 篇为准；任务描述中列出的第 2–5 条文件名与报告不一致，未据其改动任何文件。原文路径全部在 `work/source/`，只读未改。

## 汇总

| 文件 | 报告硬错 | 已修硬错 | 报告存疑 | 已修存疑 | 保留存疑 | 报告严谨性 | 已修严谨性 |
|---|---|---|---|---|---|---|---|
| 1. 深入前端-Vue3-预览器与编辑器的双实例隔离.md | 2 | 2 | 0 | 0 | 0 | 2 | 2 |
| 2. 深入前端-Vue3架构-ref与reactive的响应式原理及watch刷新时机.md | 1 | 1 | 0 | 0 | 0 | 3 | 3 |
| 3. 深入前端-Vue3架构-从provide-inject到Pinia的状态管理演进与源码结构.md | 0 | 0 | 1 | 1 | 0 | 4 | 4 |
| 4. 深入前端-Vue3架构-虚拟DOM-Diff的最长递增子序列与PatchFlags编译优化.md | 3 | 3 | 1 | 1 | 0 | 2 | 2 |
| 5. 深入前端-Vue3架构-路由守卫链与History队列的状态管理.md | 4 | 4 | 0 | 0 | 0 | 3 | 3 |
| 合计 | 10 | 10 | 2 | 2 | 0 | 14 | 14 |

说明：报告条目合计 26 条（硬错 10、存疑 2、严谨性 14），全部处理完毕；已修 26、保留 0。2 条存疑均按报告给出的实跑输出或安装包 dist 定位补齐证据后修正，无「补不了证」项。同一错误结论在报告未点名处复现的（第 1 篇难点三、第 2 篇 `once` 追问、第 3 篇机制串联与流程图、第 5 篇三处 `triggerListeners` 串联与验证行），随对应条目一并对齐口径并在条目内注明。报告共性提到的两处评分模板行已计入第 2、3 篇的严谨性条目，未重复计数。

## 逐篇处理

### 1. 深入前端-Vue3-预览器与编辑器的双实例隔离.md

#### 报告 [硬错] `keep-alive` 达到 `max` 淘汰时是真正卸载，不是 `deactivated`
- 处理：已修
- 原文位置：L276
- 新稿位置：L278
- 改动：改为「淘汰走的是真正卸载：先重置 shapeFlag 再 `unmount`，会触发 `beforeUnmount`/`unmounted`，而 `deactivated` 不触发」；`dispose` 改为同时覆盖 `deactivated`（正常缓存切走）与 `beforeUnmount`（被淘汰/卸载）两条路径，或用 `onScopeDispose` 统一收口，并点明只写 `deactivated` 会让被淘汰的画布泄漏。
- 保留原因：不适用。
- 同源复现一并修正：原文 L401–403（难点三）只写 `deactivated` 里 `dispose` 加 `max`，与淘汰语义冲突；新稿 L403、L405 补「`max` 淘汰走的真实卸载路径也不会触发 `deactivated`」及「在 `beforeUnmount` 里也 `dispose`（或用 `onScopeDispose` 收口），覆盖被 `max` 淘汰的实例」。

#### 报告 [硬错] `v-memo` 的理由（父组件重渲染会让 `component :is` 重建内部实例）不成立
- 处理：已修
- 原文位置：L173
- 新稿位置：L175
- 改动：删去「`component :is` 都可能重新解析组件，导致内部实例被重建」，改为「父组件重渲染仍会进入子树的 patch/diff；`v-memo` 让依赖未变时直接复用上次的 vnode、跳过这段 patch」，并补一句「`<component :is>` 绑定的是稳定组件引用，重渲染只走 patch、不会重建实例，`v-memo` 也不是用来防止 remount 的」，与新稿 L177、L466 的「跳过整个子树的 diff」口径一致。该行原有的「课上的」随课堂用语条目一并清理。
- 保留原因：不适用。

#### 报告 [严谨性] 示例把 `device` 放进 `key`，与「难点一」的结论冲突
- 处理：已修
- 原文位置：L113–116、L315–316，及紧邻的 L120、L122
- 新稿位置：L113、L317，及 L120、L122、L124
- 改动：两处示例 key 由 `:key="`${device}-${pageId}`"` 改为 `:key="pageId"`；L120 由「`pageId` 切换、设备类型切换」收窄为「`pageId` 切换时」；另起一段（新 L122）以「反例：把 `device` 也拼进 `key`（`${device}-${pageId}`），切设备就会整棵子树重建、图表闪白」明确标出反例；L124（原 L122）的「切换设备时整棵子树重建」改为「`key` 变化时整棵子树重建」，保留「设备切换更适合用 `v-show` 或条件渲染加实例缓存」。
- 保留原因：不适用。

#### 报告 [严谨性] 课堂用语残留 5 处
- 处理：已修
- 原文位置：L48、L62、L102、L173、L196
- 新稿位置：L48、L62、L102、L175、L198
- 改动：「课上的处理顺序很值得注意」→「实践中更稳的顺序是」；「课上反复强调」→「一个反复被强调的点是」；「课上的方案是」→「本文采用的方案是」；L173 随硬错条目改写为中性叙述；「课上一句话总结得很准」→「一句话总结」。技术结论、表格、mermaid 与代码围栏数量均未变。
- 保留原因：不适用。

### 2. 深入前端-Vue3架构-ref与reactive的响应式原理及watch刷新时机.md

#### 报告 [硬错] 把 `immediate`/`deep`/`once` 当成 `watchEffect` 的选项
- 处理：已修（按报告建议 a）
- 原文位置：L127–136、L215
- 新稿位置：L127–138、L217
- 改动：选项块改标为 `watch` 的 `WatchOptions`（`immediate`、`deep`、`once?: boolean // 3.4+`、`flush`），块首补一句「`watchEffect` 只接受 `flush`（外加调试用的 `onTrack`/`onTrigger`），传 `immediate`/`deep`/`once` 在 TS 下会直接报错」；API 表 L215 改为「只接受 `flush`（`immediate`、`deep`、`once` 属于 `watch` 的 `WatchOptions`…）」。原 L127 的「课时重点讲了」随课堂用语条目清理。补证依据：报告给出的 `@vue/runtime-core@3.5.47` 与 `@3.4.38` d.ts 中 `WatchEffectOptions extends DebuggerOptions` 只有 `flush`、`WatchOptions extends WatchEffectOptions` 才有 `immediate`/`deep`/`once`。
- 保留原因：不适用。
- 同源复现一并修正：原文 L384 追问把 `once` 当作 `watchEffect` 可叠用选项，新稿 L386 改为「`once` 是 3.4+ `watch` 的选项…`watchEffect` 没有 `once`」。

#### 报告 [严谨性] 文末保留模板评分行
- 处理：已修
- 原文位置：L437
- 新稿位置：已删除（新稿 L436 为总结段，L437 为空行）
- 改动：整行删除「相关度：96%。是否需要继续：否。代码是否可运行：是。」。
- 保留原因：不适用。

#### 报告 [严谨性] `验证与边界` 之后插入一条无答案的孤立【追问】
- 处理：已修
- 原文位置：L421
- 新稿位置：已删除（原 L420 后直接接 `## 参考文档`）
- 改动：删除「【追问】组件卸载时 `onCleanup` 还会被调用吗，它和 `onUnmounted` 的时机差别在哪」。该问题在原 L411 已有完整答案，删除后不丢技术点；题目四原有的【追问】小节完整保留。
- 保留原因：不适用。

#### 报告 [严谨性] 课堂用语残留 7 处
- 处理：已修
- 原文位置：L3、L29、L114、L127、L160、L418、L420
- 新稿位置：L3、L29、L114、L127、L162、L420、L422
- 改动：「基于 Vue 3 进阶课时」→「Vue 3 的响应式实现」，「全部机制可用…核对」→「可按…核对」；「课时把…作为…讲解」→「Vue 3 把…作为…」；「课时演示了」→「以…为例」；L127 随硬错条目改写；「课时的 `watch` 类型定义」→「`watch` 的类型定义（简化）」；「文中代码基于课时演示的…用法还原」→「文中代码按…的用法还原」；「课时还涉及 `Teleport` 和自定义指令」→「相关主题还有 `Teleport` 和自定义指令」。
- 保留原因：不适用。

### 3. 深入前端-Vue3架构-从provide-inject到Pinia的状态管理演进与源码结构.md

#### 报告 [存疑] `defineStore` 的「源码形状」与真实定义不符，却被断言「核心逻辑一致」
- 处理：已修（补证充分）
- 原文位置：L146–152、L367、L419
- 新稿位置：L167–176、L191–196（mermaid）、L397、L404（机制串联）、L449
- 改动：代码块明确标为「Pinia 官方源码（`defineStore` 的简化伪代码）」并加行内注「伪代码：按 Pinia 2.x 的真实结构简化，非逐行源码」；删除不存在的 `createStore` 与错误文案 `'id' must be a string`，改为「解析 id → 返回 `useStore` 闭包 → 首次调用查 `pinia._s`，未命中才 `createSetupStore`/`createOptionsStore`」。随条同步改写三点核心说明、题目三「源码形状」、验证行（把「核心逻辑一致」具体化为解析 id、返回闭包、分流创建三点）；同一 `createStore` 误称在流程图（原 L161–169）与题目三机制串联（原 L374）复现，改为「解析 id」「`pinia._s` 命中?」「`createSetupStore/createOptionsStore` 创建并注册」与「`useStore` 读当前 pinia 实例的 `_s` 映射」。
- 补证依据：`pinia@2.3.1` dist 实测 `function defineStore(idOrOptions, setup, setupOptions) { … function useStore(pinia, hot) { … if (!pinia._s.has(id)) { createSetupStore(...) / createOptionsStore(...) } … } … }`；id 校验只在 `NODE_ENV !== 'production'` 且以对象形式传入时触发，文案为 `[🍍]: "defineStore()" must be passed a store id as its first argument.`。
- 保留原因：不适用。

#### 报告 [严谨性] 开篇拖拽示例不可运行，且与文字描述不一致
- 处理：已修（按报告「补全」方案）
- 原文位置：L26–38
- 新稿位置：L26–61
- 改动：补 `import { ref, onMounted, onBeforeUnmount } from 'vue'`、`dragDom` 模板引用、`startX`/`startY` 声明与赋值，`mousedown`/`mousemove`/`mouseup` 三个监听的注册与移除，以及 `onBeforeUnmount` 清理；`startLeft`/`startTop` 移入 `move` 内按拖动时偏移计算。代码块后补一句「模板里把要拖动的元素绑上 `ref="dragDom"`，这段脚本即可直接运行」。代码围栏数量不变。
- 保留原因：不适用。

#### 报告 [严谨性] 「provide 不带响应式追踪」与后文自相矛盾
- 处理：已修
- 原文位置：L61（对 L328）
- 新稿位置：L83（对原 L328，未改动）
- 改动：L61 改为「缺点是没有约定式的响应式/调试契约（不强制用 `ref`、无 DevTools 面板、无持久化能力）…；提供 `ref` 或 `reactive` 时，响应性本身是完整保留的」，与后文「提供 `ref` 或 `reactive` 对象本身，不要提供 `.value` 解包后的值」口径一致。L328 本身按通过项未动。
- 保留原因：不适用。

#### 报告 [严谨性] 文末保留模板评分行
- 处理：已修
- 原文位置：L437
- 新稿位置：已删除（新稿 L465 为总结段，L466 为空行）
- 改动：整行删除「相关度：95%。是否需要继续：否。代码是否可运行：是。」。
- 保留原因：不适用。

#### 报告 [严谨性] 课堂用语残留 5 处
- 处理：已修
- 原文位置：L3、L26、L143、L419、L421
- 新稿位置：L3、L26、L165、L449、L451
- 改动：「基于 Vue 3 状态管理课时：从…出发」→「从…切入」；「课时用一个拖拽组件引出」→「用一个拖拽组件引出」；「课时展示了 `defineStore` 的简化源码」→「Pinia 官方源码（`defineStore` 的简化伪代码）」；「文中 `defineStore` 源码为课时展示的简化版本」→「按 Pinia 2.x 真实结构简化后的伪代码，不是逐行源码」；「课时还涉及 Composition API 基础…」→「相关主题还有 Composition API 基础…」。
- 保留原因：不适用。

### 4. 深入前端-Vue3架构-虚拟DOM-Diff的最长递增子序列与PatchFlags编译优化.md

#### 报告 [硬错] `getSequence` demo 的期望输出写错，两处重复同一错误
- 处理：已修
- 原文位置：L274、L277、L372
- 新稿位置：L277、L280、L375
- 改动：Demo 注释由「`// 期望 [2, 4]，对应值 1, 2`」改为「`// 返回 [0, 2, 4]，其中 0 是种子位`」；L277、L372 两处说明改为「照抄实现返回 `[0, 2, 4]`：0 是 `result` 的种子位（Vue 调用时首位恒为已存在节点），首项值为 0 只表示不参与比较；真正的『不动节点』是下标 `2` 和 `4`（值 `1`、`2`）」，与实跑输出对齐。原 demo 代码未改。
- 保留原因：报告建议的「3,4 / 下标 1 和 3」未采用。缺什么证据：实跑复核不支持该改法——本文实现的 `getSequence([0,3,1,4,2])` 返回 `[0,2,4]`（值 0、1、2），`getSequence([3,1,4,2])` 返回 `[1,3]`（值 1、2，不是 3、4）；报告自身给出的两组输出也正是 `[0,2,4]` 与 `[1,3]`。要让「值 3、4 / 下标 1、3」成立，需另有一份返回 `[1,3]` 且对应值确为 3、4 的实跑输出，现有证据不足，故改为补齐种子位口径而非套用该建议。

#### 报告 [硬错] 把 `v-if` 分支说成 fragment、需要 `KEYED_FRAGMENT`
- 处理：已修
- 原文位置：L292、L392、L402
- 新稿位置：L294、L395、L405
- 改动：三处全部删去「`v-if` 分支形成 fragment、需要 `KEYED_FRAGMENT`/`STABLE_FRAGMENT`」的说法，改为「`v-if`/`v-else` 切换时分支内动态结构多变、`dynamicChildren` 不稳定，而 `KEYED_FRAGMENT` 只属于带 `:key` 的 `v-for`」；新稿 L405 进一步写明「编译产物是三元表达式加两个独立 element block，不会产生 fragment…不要按 `KEYED_FRAGMENT` 去排查」。
- 保留原因：不适用。

#### 报告 [硬错] `patchFlag` 是 `_createElementVNode` 的第 4 个参数，不是第 3 个
- 处理：已修
- 原文位置：L415
- 新稿位置：L418
- 改动：「第三个参数」改为「第四个参数（`1 /* TEXT */`、`2 /* CLASS */` 这类注释），第三个参数是 `children`」。
- 保留原因：不适用。

#### 报告 [存疑] `PatchFlags` 枚举与文中自称的「3.4 之后的实现」不符
- 处理：已修（补证充分，按报告「以 3.4 为准」方案）
- 原文位置：L178–192、L226–227、L406、L416
- 新稿位置：L179–193、L190、L409、L419（及 L175）
- 改动：枚举标题改为「Vue 3 的枚举如下（以 3.4 为准）」，枚举内补 `DEV_ROOT_FRAGMENT = 1 << 11`；枚举后补版本说明「这份枚举是 3.4 的快照；3.5 起 `HOISTED` 被移除，`CACHED = -1` 接替了它，`BAIL` 仍是 `-2`，`DEV_ROOT_FRAGMENT` 在两版都存在」；追问与验证行同步为 3.4 口径，并在追问里补 3.5 的 `CACHED = -1` 说明。API 表 L226–227 的 `HOISTED = -1`／`BAIL = -2` 在 3.4 口径下正确，按通过项未动。
- 补证依据：`@vue/shared@3.4.38` dist 含 `DEV_ROOT_FRAGMENT: 2048, HOISTED: -1, BAIL: -2`；`@vue/shared@3.5.47` dist 含 `DEV_ROOT_FRAGMENT: 2048, CACHED: -1, BAIL: -2`，无 `HOISTED`。
- 保留原因：不适用。

#### 报告 [严谨性] 「setup 返回大对象 → 父级 PROPS 全量比对」归因不准
- 处理：已修
- 原文位置：L291、L401
- 新稿位置：L294、L404
- 改动：两处改为「模板里用 `v-bind="大对象"` 传参会退化为 `FULL_PROPS`，运行时逐键比对；拆成显式 prop 才能回到 `PROPS`/无标记」，并在 L294 补「显式 `:a="big.a"` 不会」。
- 保留原因：不适用。

#### 报告 [严谨性] 课堂用语残留 4 处
- 处理：已修
- 原文位置：L3、L40、L175、L416
- 新稿位置：L3、L40、L175、L419
- 改动：「从课时里那张节点映射关系图出发」→「从 Vue 3 的节点映射关系说起」；「课时展示的 `parse` 方法里」→「`tokenizer.ts` 的 `parse` 里」；「课时里列出的枚举」→「Vue 3 的枚举如下（以 3.4 为准）」；「本节涉及的源码片段来自课时演示与 Vue 3 官方仓库，字段名以 3.4 之后的实现为准」→「本节涉及的源码片段取自 vuejs/core，PatchFlags 枚举以 3.4 为准（3.5 已把 `HOISTED` 换成 `CACHED = -1`）」。
- 保留原因：不适用。

### 5. 深入前端-Vue3架构-路由守卫链与History队列的状态管理.md

#### 报告 [硬错] `setLocation` 片段漏掉 `position++`，与「游标随之前移」自相矛盾
- 处理：已修
- 原文位置：L144–150（对 L160、L345）
- 新稿位置：L146–152、L163、L350
- 改动：片段补 `state = {}` 参数、首行 `position++`、入队改为 `queue.push([location, state])`，注释改为「截断『未来』分支」；L160 改为「先把游标 `position++`，再把新地址连同源 `state` 一起 `push` 进队列」；L345 补「源码第一步就是 `position++`」。
- 保留原因：不适用。

#### 报告 [硬错] 这段代码属于 `memory.ts`（SSR 内存 history），不是 html5，也不是「浏览器历史栈」
- 处理：已修
- 原文位置：L141、L157、L397
- 新稿位置：L143、L159、L165、L402
- 改动：L141 改为「vue-router 4 的 `createMemoryHistory`（`history/memory.ts`）里有这样一段」；L157 改为「`createMemoryHistory` 用一个数组 `queue` 加一个游标 `position` 模拟历史栈（SSR 内存 history）」，并补一段「浏览器的 `html5.ts` 实现并不维护这个队列：它把位置存在 `history.state.position`，按 `popstate` 直接切换；这里只是借内存实现理解『截断未来』的语义」；L397 改为「`setLocation`/`queue`/`position`/`triggerListeners` 都在 `src/history/memory.ts`（`createMemoryHistory`，SSR 用），`html5.ts` 里没有这些符号」。开篇 L3 的「浏览器前进后退为什么会『截断历史』」同步收窄为「前进后退时『截断历史』的语义」。
- 保留原因：不适用。

#### 报告 [硬错] `triggerListeners` 的时机与「订阅者」都写错
- 处理：已修
- 原文位置：L177–179
- 新稿位置：L182–186
- 改动：改为「`triggerListeners(to, from, info)` 只在 memory history 的 `go()`（前进/后退）里调用…路由在 `history.listen` 回调里紧接着 `navigate()` 启动导航、跑守卫，它是导航的**入口**，不是确认后的通知」；订阅者改为 `routerHistory.listen` 注册的导航回调，并明确 `afterEach`/`router-link`/`useRoute` 依赖 `currentRoute`、与这个监听无关；删除「守卫拦截时地址回滚，监听器收到的仍是旧地址」。代码片段里的 stub 签名同步补 `{ direction, delta }` 并改注释为「通知 go() 的订阅方：地址要变了」。
- 保留原因：不适用。
- 同源复现一并修正：原文 L295 → 新稿 L300（守卫链跑完 `triggerListeners` 更新 `useRoute` 改为 `currentRoute` 更新并注明 `triggerListeners` 属 `go()` 路径）、原 L351 → 新稿 L356、原 L357 → 新稿 L362（「必须在导航确认之后调」改为「在 `go()` 里调用，作用是通知路由启动导航」）、原 L379 → 新稿 L384（改为 `currentRoute` 更新、`useRoute` 反映新地址）。

#### 报告 [硬错] `beforeRouteEnter` 在「组件实例创建后」执行，与同文 L113 矛盾
- 处理：已修
- 原文位置：L318、L323
- 新稿位置：L323、L328
- 改动：L318 改为「异步组件解析完成后、导航确认前执行 `beforeRouteEnter`，此时组件实例尚未创建，这正是它拿不到 `this` 的原因」；L323 串联改为「解析异步组件 → `beforeRouteEnter`（此时实例尚未创建）→ `beforeResolve` → 确认导航 → `afterEach` → 实例创建/挂载 → DOM 更新 → `next(vm)` 回调拿到实例」，删去「确认导航并调 `triggerListeners`」。同文 L113、L115 与 mermaid（L96–109）按通过项未动。
- 保留原因：不适用。

#### 报告 [严谨性] 「`addRoute` 之后必须重新导航才生效」过度概括
- 处理：已修
- 原文位置：L203、L218
- 新稿位置：L208、L223、L403（验证行一并修正）
- 改动：改为「`addRoute` 会立即更新 matcher，后续导航即可命中，不必额外导航；只有当当前停留的路径就需要反映新记录（如权限补路由后原地渲染）时，才 `router.replace(currentRoute.fullPath)` 触发一次重解析」；API 表 L218「需重新导航才生效」→「后续导航即命中；原地刷新需 replace 一次」；验证行改为「添加后打印 `router.getRoutes()` 并直接导航到新路径；只有需要让 `currentRoute` 原地刷新时才 `replace` 一次」。
- 保留原因：不适用。

#### 报告 [严谨性] 子路由示例用 `h('div')` 当 `component`，且 `h` 未导入
- 处理：已修
- 原文位置：L58–66
- 新稿位置：L58–68
- 改动：补 `import { h } from 'vue'`，并把 `component: h('div', 'detail 1')` 改为 `component: { render: () => h('div', 'detail 1') }`。代码围栏数量不变。
- 保留原因：不适用。

#### 报告 [严谨性] 课堂用语残留 7 处
- 处理：已修
- 原文位置：L3、L30、L46、L69、L118、L141、L399
- 新稿位置：L3、L30、L46、L71、L120、L143、L404
- 改动：「课时里给了一段很少被讲到的源码」→「vue-router 4 的 memory history 里有这样一段很少被讲到的源码」；「课时演示的 `createRouter`」→「`createRouter` 只做三件事」；「课时里给了两种写法」→「两种写法如下」；「课时演示用的是绝对写法」→「下面的配置用了绝对写法」；「课时里 `beforeEach` 的示例」→「一个简短的 `beforeEach` 示例」；L141 随硬错条目改写；「本节路由配置来自课时演示」→「示例基于 vue-router 4」。
- 保留原因：不适用。

## 交付自检
- 报告条目 26 ↔ 记录条目 26：一致；已修 26、保留 0。
- 逐篇代码围栏（原→新）：24→24、30→30、28→28、16→16、22→22，均未减少。
- 逐篇行数（原→新）：508→510、437→437、437→466、440→443、422→427，无缩水超过 25%。
- 每篇均只有 1 个 H1，标题与源文件逐字一致（报告未要求归一）。
- 残留扫描：5 篇中 `课时`/`课上`/`素材里`/`转写稿`/`稿中`/`同学`/`现场`/`相关度`/`是否需要继续`/`代码是否可运行`/跨篇引用均为 0；无孤立无答案【追问】。
