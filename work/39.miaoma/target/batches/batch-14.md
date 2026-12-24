# Batch 14 第一遍检查报告
> 审核范围：05-Vue3架构，5 篇
> 铁律：work/source/ 只读，未修改任何原文

> 复现环境：Node v22.23.4；vue / @vue/reactivity / @vue/compiler-dom 3.5.47（npm 上版本存在，已核）；vuex 4、@vue/server-renderer 3.5.47、jsdom；脚本与临时工程均在 /tmp/vuecheck 下，未触碰 work/source。计时类数字只用于「量级/倍数」核对，不作绝对性能结论。

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-Vue3-Teleport的目标解析与SSR限制.md | 3 | 2 | 2 | `disabled` 切换「卸载重挂」与 SSR「原地渲染」两处机制错，题目3整题前提不成立 |
| 深入前端-Vue3-Vue3编译器的四段流水线.md | 3 | 1 | 2 | 插件 API（plugins/transformElement 钩子）不存在，跨包常量的「实验结论」为虚构 |
| 深入前端-Vue3-Vue3运行时的响应式与渲染器协作.md | 2 | 1 | 3 | 主链正确、多数数字可复现；Demo 微任务计数注释写错，16µs 归因错 |
| 深入前端-Vue3-Vuex的mutation与action分层及严格模式.md | 2 | 2 | 3 | 严格模式 watcher 挂载阶段、TS 模块增强两处机制错 |
| 深入前端-Vue3-computed的脏标记与惰性求值.md | 2 | 1 | 2 | 「连改两次只算一次」的演示与结论在普通 effect 下不成立 |

代码围栏：5 篇均为偶数且全部带语言标注（30/12/8/28/20 个围栏，即 15/6/4/14/10 个代码块），无未闭合、无缺失标注；H1 均为 1 个；5 篇均无「相关度 xx%／是否需要继续」模板评分行，也未出现 1048560 魔数。

已核对为「正确、可复现」的关键数字（列出以免重复质疑）：编译篇模板长度 104 → loc 1:1–1:105 成立；混合模板产物 680 字节／关掉提升与事件缓存 592 字节、缓存引用 4 与 0 均精确复现；`<div>hello</div>` 197 字节、`:id + 静态 class + 插值` 351 字节且标记 `9 /* TEXT, PROPS */` 均复现；响应式篇「1 万次写入平均 2.37µs」实测 2.33µs；嵌套 effect 序列、watch/effect 次数表（0/1、1/1、1/2）、computed 惰性 0→1→1→1→2 均复现。

## 逐篇明细

### 1. 深入前端-Vue3-Teleport的目标解析与SSR限制.md

#### [硬错] `disabled` 切换是「移动」而非「卸载重挂载」，题目3的整条论证建立在错误前提上
- 位置：L171（另见 L460、L466、L468、L472、L484、L499；与 L169 自相矛盾）
- 原文：> 切换过程的成本不低：需要卸载再挂载子树，子组件的生命周期会重新走一遍。频繁切换会导致状态丢失，能用 CSS 解决就不要用 `disabled`。
  > ③ **disabled 切换走两条路径**：……切换时旧位置的内容被移除，新位置重新挂载，子组件的 `onMounted`、`onUnmounted` 会再次执行。
  > ④ **状态会丢**：重新挂载意味着组件实例重建，内部 `ref`、表单输入、滚动位置全部重置。
- 问题：Vue 的 update 分支对 `disabled` 变化调用的是 `moveTeleport`（把 targetStart…targetAnchor 之间的节点整体插到新容器），组件实例与内部状态全部保留，挂载/卸载钩子不会重跑。同文 L169 自己写的是「运行时会把子节点从一处移到另一处」（对），到 L171 变成「卸载再挂载」（错），L460/L466/L468/L472/L484/L499 全部沿用了错的版本，属于文档自证型矛盾。题目3（「disabled 切换时发生了什么」）的标准答案、机制串联、场景延伸、易错四处都据此展开，需整段重写。
- 证据/复现：/tmp/vuecheck/t1.js（jsdom + vue 3.5.47，`<Teleport :disabled>` 在 false/true 之间切换一次再切回，子组件内 `onMounted/onUnmounted` 打点）：
  ```
  初始 target 内: <div class="child">c0</div>
  初始 app 内: <div><!--teleport start--><!--teleport end--></div>
  切到 inline 后 logs = ["child mounted"] | target: "" | app: "<div><!--teleport start--><div class=\"child\">c0</div><!--teleport end--></div>"
  再切回后 logs = ["child mounted"]
  ```
  只有一次 mounted、零次 unmounted，DOM 文本 `c0` 原样保留。源码对应 `runtime-core` 的 `moveTeleport(n2, container, mainAnchor, internals, 1)`。
- 建议：统一改成「切换只移动 DOM 节点，实例、`ref`、输入值、滚动位置都保留；代价是一次跨容器的移动 + 锚点重定位，没有生命周期开销」，删掉「状态会丢、要提状态到父组件」这类结论。
- 等级：硬错

#### [硬错] SSR 下 Teleport 的内容不在声明位置输出，只在 `teleports` 缓冲区里
- 位置：L234、L236、L238-L246、L430-L432、L442、L499
- 原文：> 服务端渲染时，Teleport 的内容仍然出现在它声明的位置，同时被收集进一个 `teleports` 对象，键是 `to` 的值：
  > ```javascript
  > { html: '<!--teleport start--><div class="modal">内容</div><!--teleport end-->', teleports: { '#modal-root': '<div class="modal">内容</div>' } }
  > ```
- 问题：实际 SSR 输出在声明位置只有一对空注释 `<!--teleport start--><!--teleport end-->`，内容整体搬进 `context.teleports[to]`，且缓冲区里的值自带 `<!--teleport start anchor-->` / `<!--teleport anchor-->` 两端注释。文中「原地渲染 + 单独收集」「内容照常输出在声明位置」「HTML 里能看到 start/end 包裹的内容」等说法均不成立；L499 总结同样错误。
- 证据/复现：/tmp/vuecheck/g.js（@vue/server-renderer 3.5.47）：
  ```
  html = <div class="page"><!--teleport start--><!--teleport end--></div>
  ctx.teleports = {"#modal-root":"<!--teleport start anchor--><div class=\"modal\">内容</div><!--teleport anchor-->"}
  ```
  源码 `ssrRenderTeleport`：`parentPush("<!--teleport start-->")` → 内容写进 `teleportBuffers[target]` → `parentPush("<!--teleport end-->")`。
- 建议：改为「服务端不渲染到目标位置，只输出 start/end 占位注释并把内容压进 `teleports` 缓冲区，客户端水合时按 `to` 找容器搬过去」，并把 L238-L246 的示意对象改成上面的真实结构。
- 等级：硬错

#### [硬错] 编译产物示例的 import 与使用不一致，照抄必然 ReferenceError
- 位置：L107（关联 L110-L111）
- 原文：> ```javascript
  > import { Teleport as _Teleport, createVNode as _createVNode, openBlock as _openBlock, createBlock as _createBlock } from "vue"
  > export function render(_ctx, _cache) {
  >   return (_openBlock(), _createBlock(_Teleport, { to: "#modal-root" }, [
  >     _createElementVNode("div", { class: "modal" }, "内容")
  >   ]))
  > }
  > ```
- 问题：引入了 `createVNode as _createVNode` 却从未使用，函数体里用的是未定义的 `_createElementVNode`；这段代码直接运行会抛 `ReferenceError: _createElementVNode is not defined`。同篇 L267 API 表也写 `编译为 createBlock(Teleport, { to }, children)`，与真实产物不一致。
- 证据/复现：/tmp/vuecheck/e.js：
  ```
  import { createElementVNode as _createElementVNode, Teleport as _Teleport, openBlock as _openBlock, createBlock as _createBlock } from "vue"
  export function render(_ctx, _cache) {
    return (_openBlock(), _createBlock(_Teleport, { to: "#modal-root" }, [
      _cache[0] || (_cache[0] = _createElementVNode("div", { class: "modal" }, "内容", -1 /* CACHED */))
    ]))
  }
  ```
- 建议：把 import 换成 `createElementVNode as _createElementVNode`（并去掉 `createVNode`），如需与真实产物一致再补 `_cache[0] ||` 包装。
- 等级：硬错

#### [存疑] `MoveType.REORDER` 在 3.5.47 里不存在，目标变化的移动标记也对不上
- 位置：L200（另见 L270 API 表、L412 机制串联）
- 原文：> 这也是为什么源码里要给 Teleport 单独的 `MoveType.REORDER`，它和普通节点的移动语义不同。
- 问题：3.5.47 的 runtime-core 里 grep 不到 `MoveType` / `REORDER`；`moveTeleport(vnode, container, parentAnchor, {o, m}, moveType = 2)` 用数字标号，`to` 变化时传的是 `0`，`disabled` 翻转传 `1`。所以「目标变化 → REORDER」不成立，动词化的枚举名也不存在。缺的是作者依据的具体版本（3.4 的 `TeleportMoveTypes` 命名也不同）。
- 证据/复现：`grep -c "REORDER" @vue/runtime-core/dist/runtime-core.cjs.js` → 0；L1206-L1231 的三处 `moveTeleport(..., 0/1/2)`。
- 建议：改为「更新阶段用 `moveTeleport` 处理，移动类型是数字（目标变化 / disabled 翻转 / 重排各一种）」，或直接去掉枚举名。
- 等级：存疑

#### [存疑] `<ClientOnly>` 不是 Vue 内置组件，未加限定会误导读者
- 位置：L392
- 原文：> 确实无法保证时，用 `<ClientOnly>` 包一层，让弹窗只在客户端渲染。
- 问题：Vue 3 内置组件只有 `Teleport`/`Suspense`/`KeepAlive`/`Transition`/`TransitionGroup`，`ClientOnly` 是 Nuxt 等框架提供的。在普通 Vue 项目里照做会得到「Failed to resolve component: ClientOnly」。缺的是对来源的限定或自实现说明。
- 建议：写成「`<ClientOnly>`（Nuxt 等元框架提供；纯 Vue 项目需自行用 `onMounted` + `v-if` 或 `<Suspense>` 实现）」。
- 等级：存疑

#### [严谨性] 课堂用语残留「课时里的演示」
- 位置：L40
- 原文：> 课时里的演示很直接：一段 `hello` 写在普通布局里……
- 问题：成稿中残留课堂/课时口吻，读者无对应课堂语境；同段还依赖「刷新后打开开发者工具」这种现场演示动作。
- 建议：改为「最小验证：把 `hello` 包进 `<Teleport to="body">`，检查它会出现在 `body` 的直接子节点里」。
- 等级：严谨性

#### [严谨性] 「传元素引用时 SSR 直接失败」口径含混
- 位置：L252（另见 L434）
- 原文：> | `to` 必须是可序列化的选择器 | 传元素引用时 SSR 直接失败 | 服务端拿不到客户端元素 |
- 问题：实测不抛错，只打一条 `Teleport is missing target prop` 警告并把内容整段丢弃（html 里连注释都没有）。写成「直接失败」会让读者以为会抛异常，排查方向会跑偏。
- 证据/复现：/tmp/vuecheck/t2.js：`html = <div></div> | teleports = undefined`，另有 `[Vue warn] Teleport is missing target prop`。
- 建议：改为「SSR 下元素引用为 null，Teleport 只告警并丢弃内容，页面静默缺块」。
- 等级：严谨性

### 2. 深入前端-Vue3-Vue3编译器的四段流水线.md

#### [硬错] 编译器的「plugins + transformElement/postTransformElement 钩子」不是真实 API，空数组的真实原因是选项被忽略
- 位置：L44、L46、L48-L53（表格）、L139、L158（API 表）、L186、L239-L240、L254
- 原文：> 实验里注册了一个只记录标签名的插件，用 `baseParse` 加 `transform` 手动跑一遍。记录结果为空数组，原因是 `transform` 用的是 compiler-core 的节点类型常量，而 `parse` 来自 compiler-dom，两者在这个版本下的节点常量并不通用；换成对应的节点类型判断后再跑，插件按元素访问顺序触发。
- 问题：三层错误叠在一起。① `TransformOptions` 根本没有 `plugins` 字段（只有 `nodeTransforms` / `directiveTransforms` / `expressionPlugins`，后者是 Babel 解析插件），传进去会被静默忽略，`transformElement` 钩子一次都不会被调用——这才是记录为空的原因；② 两包的 `NodeTypes.ELEMENT` 都是 1，跨包 `compiler-dom.parse` + `compiler-core.transform` 完全正常，「节点常量不通用」是虚构结论；③ `postTransformElement` 不是钩子，而是内置 `transformElement` 这个 NodeTransform 返回的 onExit 函数。整篇的「插件观察点」「题目3：写一个跨包自定义编译插件」「难点二」都建立在这条虚构实验上。正确的扩展点是 `nodeTransforms: [(node, ctx) => onExit]`。
- 证据/复现：/tmp/vuecheck/c.js、d.js:
  ```
  core.parse undefined
  hook calls = []                                  // plugins 里的 transformElement 从未被调用
  visited with preset = []
  baseCompile plugin tags = undefined
  nodeTransforms 记录 = ["div","span"]              // 正确写法
  dom.parse + core.transform(nodeTransforms) = ["div","span"]
  dom.NodeTypes.ELEMENT = 1 core.NodeTypes.ELEMENT = 1
  ```
  `compiler-core.d.ts` 的 `TransformOptions` 无 `plugins`；`transformElement` 仅是 `export declare const transformElement: NodeTransform`。
- 建议：把「插件」统一改为「自定义 nodeTransform」：`nodeTransforms: [(node) => { if (node.type === 1) tags.push(node.tag) }]`；删除「跨包常量不通用」的因果，改成「`plugins` 选项不存在，传了会被忽略，所以钩子不触发」；`postTransformElement` 描述改为「NodeTransform 返回的退出函数」。题目3 应重写为「写自定义 nodeTransform 要注意什么」（同包导入、退出函数时机、不要在生成的字符串上改）。
- 等级：硬错

#### [硬错] 示例脚本从 `@vue/compiler-core` 取 `parse`，运行时必崩
- 位置：L124-L137
- 原文：> ```js
  > // 只跑 parse + transform 观察插件访问，注意节点常量要与 transform 同源
  > const { parse, transform } = require('@vue/compiler-core');
  > ```
- 问题：`compiler-core` 只导出 `baseParse`，没有 `parse`（`parse` 是 `compiler-dom` 的别名）。这段「注意节点常量要与 transform 同源」的脚本第一步就 `parse is not a function`。同段又把 `plugins: [{ name, transformElement }]` 当合法选项，前面已证其不存在。
- 证据/复现：`console.log(typeof require('@vue/compiler-core').parse)` → `undefined`（/tmp/vuecheck/b.js）。
- 建议：改为 `const { baseParse, transform } = require('@vue/compiler-core')` + `nodeTransforms`；或统一从 `compiler-dom` 导入。
- 等级：硬错

#### [硬错] `baseCompile` 返回值写错（不存在 `hoists` / `cached`）
- 位置：L145
- 原文：> | baseCompile | @vue/compiler-dom | 完整四段入口，返回 code 与 hoists、cached |
- 问题：3.5.47 的 `baseCompile` 返回 `{ ast, code, preamble, map }`，没有 `hoists`、`cached`（这是 3.0 前后的旧形态）。按文中描述去取 `r.hoists` 会拿到 `undefined`。
- 证据/复现：`Object.keys(baseCompile(...))` → `[ 'ast', 'code', 'preamble', 'map' ]`（/tmp/vuecheck/a.js）。
- 建议：改为「返回 `{ ast, code, preamble, map }`，提升与缓存信息只能从 `code` 文本或 `ast` 上读」。
- 等级：硬错

#### [存疑] 列表模板 572 字节、v-if 模板 588 字节无法复现（模板原文被省略）
- 位置：L99-L103（表格）、L109-L112（提升对照表）、L219、L270
- 原文：> | `<ul><li v-for ...>` | 572 | 0 | `TEXT`、`KEYED_FRAGMENT` |
  > | `v-if / v-else` 分支 | 588 | 0 | `TEXT`、`TEXT` |
- 问题：这两格是整篇「提升边界」论证的核心数据，但模板正文用 `...` 省略，无法复现。按最接近的写法实测都落在 520–558 区间，与 572/588 相差 15–30 字节；其余三格（197/351/680/592）则精确对上，说明作者确有实跑，只是这两处模板未给出。缺的是列表与 v-if 两个模板的完整源码。
- 证据/复现：/tmp/vuecheck/b.js，`hoistStatic+cacheHandlers` 同开同关：
  ```
  vforA '<ul><li v-for="item in items" :key="item.id">{{ item.name }}</li></ul>' 542 / 542
  vforB '<ul><li v-for="(item, i) in items" :key="i">{{ item }}</li></ul>'        520 / 520
  vifB  '<div><span v-if="ok">{{ a }}</span><span v-else>{{ b }}</span></div>'    497 / 558
  ```
  「两种设置下字节相同、缓存引用 0」这一性质在列表模板上成立（542/542、520/520），可保留结论。
- 建议：把两个模板原文补进正文（或脚注），再核对 572/588；若补模板后仍对不上，按实测值改数。
- 等级：存疑

#### [严谨性] 跨篇引用残留（「同章……那篇」两处）
- 位置：L7（两句）
- 原文：> 与同章「模板编译三段」那篇的分工是：那篇讲 tokenizer、transform、generate 的基础流程…… 与「虚拟 DOM Diff 的最长递增子序列与 PatchFlags 编译优化」那篇的分工是：那篇讲 Diff 算法怎么用标记，本篇只讲标记怎么被写进产物。
- 问题：成稿依赖「那篇/同章/本篇」这类系列内相对定位，单篇阅读时读者拿不到指代对象，且属检查项明令禁止的跨篇引用。
- 建议：删掉分工说明，改为一句自洽的边界声明：「本文只讲四段之间的数据契约与标记如何进产物，分词与 Diff 算法不展开」。
- 等级：严谨性

#### [严谨性] 纲要体例与全系列不一致，且 L7 有破损句
- 位置：L2-L5、L7
- 原文：> ## 纲要
  > Vue 的模板编译常被概括成三步……（整段散文）
  > 本篇用 Vue 3.5.47 的 `@vue/compiler-dom` 在容器内实跑：……对照开关静态提升前后的字节数，**量记录插件的访问顺序**，测二百次编译的平均耗时。
- 问题：同批其余 4 篇的「纲要」都是项目符号列表，此篇是两段连续散文，体例不统一；「量记录插件的访问顺序」多出一个「量」字，句子不成句（原意应是「记录插件访问顺序、测量编译耗时」）。
- 建议：纲要改回项目符号；修顺该句为「记录插件访问顺序、测二百次编译平均耗时」。
- 等级：严谨性

### 3. 深入前端-Vue3-Vue3运行时的响应式与渲染器协作.md

#### [硬错] Demo 里两次同步写入会产生 2 个微任务，注释写 1，且与正文自述矛盾
- 位置：L168-L174（注释在 L174）
- 原文：> ```js
  > effect(() => { void state.a; }, {
  >   scheduler() { queueMicrotask(() => { scheduled++; void state.a; }); },
  > });
  > state.a = 3; state.a = 4;
  > console.log('sync', scheduled); // 0
  > queueMicrotask(() => console.log('microtask', scheduled)); // 1
  > ```
- 问题：这里的 scheduler 是玩具实现（每次触发都排一个微任务），两次写入 → 两个微任务 → `scheduled` 为 2。文中注释写 1，与 L78 自己的说明「实验里的 scheduler 每次触发都排一个微任务，并刻意让每个微任务执行一次 effect」直接冲突；读者按注释验证会对不上。
- 证据/复现：/tmp/vuecheck/r1.js（原样抄 Demo）：
  ```
  after b 1
  after a 2
  sync 0
  microtask(文章注释写 1) 实测 = 2
  computed reads 8 8
  ```
- 建议：注释改为 `// 2`，并补一句「真实渲染队列会去重，这里为了展示契约刻意不去重」；或者把 scheduler 改成带 `pending` 标记的去重版本再写 `// 1`。
- 等级：硬错

#### [硬错] 「一次写入约 16µs 来自依赖遍历与触发通知」归因错误，同篇 2.37µs 是反证
- 位置：L80（关联 L70、L129）
- 原文：> 一次写入约 16 微秒的开销来自依赖遍历与触发通知，量级说明响应式本身不是性能瓶颈。
- 问题：16.4µs（1641.1/100）与 2.37µs（23664/10000）被同一句话描述成「依赖遍历与触发通知」，相差 7 倍却无解释。实测同进程对照：同一次写入，带 `queueMicrotask` 的调度 path ≈22µs/次，无调度器 path ≈2.3µs/次——多出来的十几微秒是排微任务（建闭包 + 入队），不是依赖遍历。结论「响应式不是瓶颈」仍成立，但归因需改。
- 证据/复现：/tmp/vuecheck/r2.js：
  ```
  同步后 exec = 1 queued = 100 100 次写入耗时(us) = 2256.682      // 带微任务调度，≈22.6µs/次
  1 万次写入(带 effect 依赖, 无调度器的 effect) 平均 = 2.3250966   // ≈2.3µs/次，与文中 2.37µs 吻合
  微任务跑完 exec = 101 最终值 = 100
  ```
- 建议：改为「16µs 里主要是每次触发排一个微任务的成本；纯 trigger 路径约 2.3µs，与实验八一致」，并把两条数字的观测条件（是否带 scheduler）写清。
- 等级：硬错

#### [存疑] 「effect 栈」模型与 3.5.47 源码不符（行为结论仍成立）
- 位置：L13（另见 L37 标题、L49）
- 原文：> 执行时，框架把这个 effect 压入全局的栈，函数内部对响应式属性的每一次读取都会触发 getter，getter 把当前栈顶的 effect 记进该属性的依赖集合。执行结束后 effect 出栈。这套结构叫 effect 栈。
- 问题：3.5.47 的 `@vue/reactivity` 里 `effectStack` 已不存在（3.5 改为 `activeSub` + `prevEffect/shouldTrack` 保存恢复，依赖用链表而非 Set）。文中把「栈」当作现行内部结构讲，与自述的 3.5.47 版本不符；嵌套归属的行为现象（实验三记录）本身可复现。缺的是作者对版本口径的确认：若描述 3.4 及以前应显式标注。
- 证据/复现：`grep -c "effectStack" reactivity.cjs.js` → 0；`ReactiveEffect.run()` 内是 `const prevEffect = activeSub; activeSub = this; … finally { activeSub = prevEffect }`。嵌套记录实测 `["outer:0","inner:0","outer:1","inner:0","inner:1","inner:1"]`，顺序与文中一致。
- 建议：把「压栈/出栈」改为「切换全局 `activeSub` 并在 `finally` 恢复」，或加一句「3.4 及以前是 effectStack，3.5 改为 activeSub」。
- 等级：存疑

#### [严谨性] 跨章跨篇引用三处
- 位置：L9
- 原文：> 与同章「ref 与 reactive 的响应式原理及 watch 刷新时机」那篇的分工是……与「虚拟 DOM Diff 的最长递增子序列与 PatchFlags 编译优化」那篇的分工是……与 React18 章的两篇源码篇是平行关系，框架不同，不互相引用。
- 问题：同一段塞了三处系列内相对定位（含跨章），单篇成稿后无法解析，属明令禁止的跨篇引用。最后一句「不互相引用」本身也在引用。
- 建议：整段删除，保留一句边界声明即可（「本文只讲依赖收集、调度器与 diff 入口的接缝，不展开 Diff 算法与响应式 API 用法」）。
- 等级：严谨性

#### [严谨性] 用 React 的 `flushSync` 解释 Vue 的强制同步刷新
- 位置：L222
- 原文：> 如果 effect 没有调度器，每次写入都会同步重跑。用 `flushSync` 一类的强制同步接口就是主动绕过调度，适合需要立刻读到 DOM 结果的场景，代价是性能。
- 问题：Vue 没有 `flushSync`（那是 React DOM 的 API）。Vue 侧对应物是 `watch(..., { flush: 'sync' })` 或绕过调度自己调 effect，公开 API 里没有「强制同步刷新队列」的入口。在 Vue 篇章里点名 React API 属误导性类比。
- 建议：改为「Vue 里对应的是给 watcher 配 `flush: 'sync'`，或者不用渲染 effect 而手动执行；没有 React 那种 `flushSync` 公共 API」。
- 等级：严谨性

#### [严谨性] 数字口径与措辞：四步/五行、实验编号缺一缺七、「依赖 Array」
- 位置：L95、L15/L129、L107
- 原文：> 实验五对一个 `state.n * 2` 的 computed 做四步观测：建立后计算次数 0，第一次读取后 1，再次读取仍是 1，依赖变化后仍是 1，再读取变成 2。（紧随的表格是 5 行）
  > 实验二验证粒度。…… 实验八测了一万次写入的耗时
  > computed 的缓存边界是依赖 Array。
- 问题：①「四步」与列出的 5 个状态、表格 5 行不一致；② 全篇实验编号从「实验二」直接跳到「实验八」，没有实验一和七，读者会以为漏读；③「缓存边界是依赖 Array」不成句（原意应是「缓存以依赖集合为边界」）。
- 建议：改「五步」并统一表格；实验编号改成连续编号或改成不带编号的「实验 A/B」；措辞改为「缓存的有效范围由依赖集合决定」。
- 等级：严谨性

### 4. 深入前端-Vue3-Vuex的mutation与action分层及严格模式.md

#### [硬错] 严格模式的 watcher 不在 `install` 阶段挂载，而在构造函数里随 state 初始化挂载
- 位置：L159（对照 L71、L437 的正确描述）
- 原文：> 实现机制不复杂：Vuex 4 在 `install` 阶段对内部状态对象挂一个深度、同步的 watcher，回调里断言 `_committing` 为真。
- 问题：`enableStrictMode` 由 `resetStoreState` 调用，而 `resetStoreState` 在 `Store` 构造函数里执行；`install(app)` 只负责把 store 注入组件（`app.config.globalProperties.$store`、provide）并挂 devtools。写成 `install` 阶段会误导读者去「先 app.use 才有严格模式」。
- 证据/复现：vuex 4 `dist/vuex.cjs.js`：构造函数内 `resetStoreState(this, state)`（L953-L957），`resetStoreState` 末尾 `if (store.strict) { enableStrictMode(store) }`（L159-L161），`enableStrictMode` 用 `watch(() => store._state.data, cb, { deep: true, flush: 'sync' })`（L363-L369）；`Store.prototype.install` 在 L965 是独立方法。另：直接改 state 实测抛出 `[vuex] do not mutate vuex store state outside mutation handlers.`，且值已被改（与文中 L306 描述一致）。
- 建议：改为「在 store 构造时、`resetStoreState` 里给 `_state.data` 挂深度同步 watcher（`strict: true` 才挂），`install` 只做注入」。
- 等级：硬错

#### [硬错] 「Vuex 4 类型靠模块增强补 `interface State`」不成立
- 位置：L234-L243（关联 L245、L257 表格「类型 | 需要模块增强」）
- 原文：> 原因是 Vuex 4 的类型设计依赖模块增强，需要在项目里补一段声明：
  > ```typescript
  > declare module 'vuex' { interface State { count: number; loading: boolean } }
  > ```
- 问题：vuex 4 的 `types/index.d.ts` 里没有 `State` 接口，也没有任何地方读它；`createStore<S>(options)` / `useStore<S = any>()` 是泛型入口，`readonly state: S` 的 `S` 默认为 `any`。也就是说增强出来的 `State` 与 `store.state.count` 的推导完全无关，补了这段声明仍然拿不到类型（因为本来就是 `any`，不是报错）。正确做法是 `createStore<RootState>(...)` + `useStore()`，或在组件里注入 `InjectionKey<Store<RootState>>`。文中的「即使补了声明，commit 的类型仍然是字符串字面量加 any 载荷」这句本身是对的，但结论方向反了：真正的痛点是「泛型参数没传」，不是「少了一段模块声明」。
- 证据/复现：`grep -n "interface State" node_modules/vuex/types/*.d.ts` 无命中；`types/index.d.ts:48` `export function createStore<S>(options: StoreOptions<S>): Store<S>`、`:50` `export function useStore<S = any>(...)`、`:15` `readonly state: S`。
- 建议：整段换成「Vuex 4 的类型是泛型驱动：`createStore<RootState>` 决定 `state` 的类型，`useStore()` 不传泛型就是 `any`；没有全局 `State` 增强这回事。mutation 名仍是字符串，写错编译期不报错——这才是它相对 Pinia 的真实短板」。
- 等级：硬错

#### [存疑] 「模块的 state 必须写成函数」过强
- 位置：L462（另见 L476）
- 原文：> 模块的 state 必须写成函数，否则多个 store 实例会共享同一份对象。
- 问题：Vuex 4 里模块 `state` 写对象不会报错也不会告警，实测可用；「共享同一份对象」只在「同一份 options 被多次 `createStore`」时才发生，单实例项目无影响。文档的建议（函数）与「必须」不是一回事，SSR 场景才有硬性理由。
- 证据/复现：/tmp/vuecheck/v2.js：`state: { x: 1 }` 的模块正常 commit/getter，输出 `{"x":2}`，无警告。
- 建议：改为「模块 state 建议写成函数（工厂）；同一份 options 复用于多个 store 或 SSR 时必须写函数，否则会共享引用」。
- 等级：存疑

#### [存疑] 「对 `Object.freeze` 之外的任何写入都只是断言」语句含混
- 位置：L455
- 原文：> 以为严格模式能拦住所有直接赋值，实际上它只在开发环境生效，且对 `Object.freeze` 之外的任何写入都只是断言，不是阻止。
- 问题：这句把两件事揉在一起且逻辑反了：被冻结的对象写入根本不会触发深度 watcher（无法代理、也无变更），严格模式管不到；未被冻结的写入才会被断言发现，「断言」指的是抛错但不是回滚（值已改）。按现写法读者会理解成「冻结对象能绕过检测」。缺的是作者本意的明确表述。
- 建议：改为「它只在非生产构建里生效；发现越界写入时抛错但不会回滚（值已改）；被 `Object.freeze` 的对象本来就不会触发 watcher，检测不到」。
- 等级：存疑

#### [严谨性] 课堂/口播残留 8 处，含「纠正讲师口误」与指向文中不存在的流程图
- 位置：L28、L30、L43、L75、L133、L234、L247、L263
- 原文：> 课上有句话需要纠正一下：口播里把 mutation 说成「计算值」，这是口误。…… 课上的说法是 Vuex 早期借鉴了 Flux，看那张流程图会发现和 Redux 几乎一致 …… 课程口播里的判断是「新项目直接上 Pinia，Vuex 只需要了解」。
- 问题：成稿里保留了大量课堂现场语（「课上给的最小例子」「课上的写法」「课上演的是计数器」「课上演示时反复出现类型报错」「课程推荐 Pinia」），其中 L43 是对讲师口误的现场纠正，L30 的「那张流程图」在文中并不存在。这些内容对读者无信息量，且暴露了转录痕迹。
- 建议：全部改为陈述句（「Vuex 早期借鉴 Flux，单向数据流与 Redux 一致，差别在 reducer 返回新对象 / Vuex 直接改响应式对象」）；删除「纠正口误」整段，把 getter 与 mutation 的区分并入「四件套的职责边界」正文；删除指向不存在图的表述。
- 等级：严谨性

#### [严谨性] 示例与结论对不上：模块里没有 getter 却给 `counter/double` 路径，模块 action dispatch 了未定义的 `sync`
- 位置：L198（对照 L177-L191）、L341-L344
- 原文：> 第三，getter 的访问路径变成 `store.getters['counter/double']`。
  > async toggle({ commit, dispatch }, id: number) { commit('TOGGLE', id); await dispatch('sync', id, { root: true }) }
- 问题：`counter` 模块只定义了 state/mutations/actions，没有任何 getter，`counter/double` 是无源之水；`todo` 模块里 `dispatch('sync', ...)` 在本篇没有定义对应的根级 action，照抄会打出 `[vuex] unknown action type: sync`（实测该警告文案确实如此）。示例是读者最先复制的地方。
- 建议：给 `counter` 补 `getters: { double: (s) => s.count * 2 }`；给 `todo` 示例补上根级 `sync` action，或把跨模块调用改成一个真实存在的 `user/sync` 并注明另一模块的存在。
- 等级：严谨性

#### [严谨性] 「越过任何一条，严格模式就会报警」过度概括
- 位置：L45
- 原文：> 四个层的边界可以用一句话概括：读走 state 与 getters，写只走 mutations，异步只走 actions。越过任何一条，严格模式就会报警，devtools 也记不到这次变更。
- 问题：只有「绕过 mutation 写 state」会被严格模式的 watcher 抓到；「异步写在 action 之外」「在 getter 里发请求」都不会触发严格模式（getter 里 `commit` 才会因写入时机越界而报错）。把三条约束都说成「严格模式报警」不准确。
- 建议：改为「唯一会被运行时强制的是写入必须发生在 mutation 里；其余两条靠约定与评审」。
- 等级：严谨性

### 5. 深入前端-Vue3-computed的脏标记与惰性求值.md

#### [硬错] 「接受两种入参」与自身表格三行、纲要「三种写法」自相矛盾
- 位置：L54（对照 L8、L56-L60 表格）
- 原文：> `computed` 接受两种入参，返回的都是 `ComputedRefImpl` 实例，也就是一个 ref：
  > | 只读 | `computed(() => expr)` | … |
  > | 可写 | `computed({ get, set })` | … |
  > | 带调试 | `computed(fn, { onTrack, onTrigger })` | … |
- 问题：纲要（L8）写「computed 的三种写法」，紧接着的表格也是 3 行，正文却写「两种入参」。而且第三种（`computed(fn, { onTrack, onTrigger })`）在 3.5.47 里确实可用（实测 onTrack 能拿到 `value` 的 track 记录），并非虚构，问题只在计数口径。
- 证据/复现：/tmp/vuecheck/r5.js：`computed(() => a.value * 2, { onTrack })` 正常，`tracks = ["value","value"]`；写只读 computed → `[Vue warn] Write operation failed: computed value is readonly`，值不变。
- 建议：把「两种入参」改为「三种写法（只读 getter、可写 get/set、getter + 调试选项）」，与纲要和表格一致。
- 等级：硬错

#### [硬错] 「连改两次只重算一次」的演示与结论在普通 effect 下不成立（实测 4 次而非 3 次）
- 位置：L300-L308（另见 L409 追问④）
- 原文：> price.value = 300; price.value = 400;
  > console.log('连改两次后', { subtotalRuns, totalRuns }) // { 3, 3 }
  > 连改两次只重算一次，因为两次修改都发生在同一个同步任务里，`effect` 的调度走微任务队列，渲染只跑一次，读取只发生一次。
- 问题：Demo 用的是 `import { effect } from 'vue'` 的裸 effect，没有 scheduler，每次写入都会同步重跑，于是每次重跑都读一次 `total.value` → `subtotal`、`total` 各重算一次。实测初始化 1/1、改一次 2/2、再连改两次 4/4。文中的 {3,3} 只有在「渲染 effect + 队列去重」的前提下才成立，而那段代码不具备这个前提；L308 的解释（「effect 的调度走微任务队列」）也就无的放矢。题目1 的追问④「这是为什么连改两次 price 只重算一次」沿用了同一错误。
- 证据/复现：/tmp/vuecheck/r3.js（Demo 原样）：
  ```
  初始化后 { subtotalRuns: 1, totalRuns: 1 }
  改 price 后 { subtotalRuns: 2, totalRuns: 2 }
  连改两次后(文章注释写 3,3) { subtotalRuns: 4, totalRuns: 4 }
  ```
- 建议：二选一。① 把 effect 换成带批处理的写法（`scheduler` 里做 `pending` 去重，或直接说明「在组件渲染 effect 下等价于下一轮渲染」），再写 {3,3}；② 保留裸 effect，改成 {4,4} 并说明「裸 effect 每次都同步重跑；批次合并是渲染 effect 调度器的事，不在本节验证范围」。
- 等级：硬错

#### [存疑] 「subtotal 只会被置脏三次（去重后实际是一次通知）」自相矛盾
- 位置：L215
- 原文：> 如果一次更新里连续改了 `price` 三次，`subtotal` 只会被置脏三次（去重后实际是一次通知），真正重算只发生在渲染读取时，且只算一次。
- 问题：括号前后互斥。「置脏三次」与「实际是一次通知」不可能同时成立：调度器会被调用 3 次，但 `_dirty` 从 true 起就不再变化，`triggerRefValue` 只发 1 次——正确说法是「调度器被调用 3 次，置脏与下游通知各只生效 1 次」。另「只会被置脏三次」用「只会」也不通。缺的是作者对准确计数的确认。
- 建议：改为「连续改 3 次 price → 调度器被调用 3 次，但 `_dirty` 已是 true，因此置脏与 `triggerRefValue` 只各发生 1 次」。
- 等级：存疑

#### [严谨性] 课堂用语残留「课时里」
- 位置：L37、L258
- 原文：> 课时里的例子很朴素，一个基础响应式数据派生出一个二倍数 …… 课时里演示 `watch` 的 `flush` 三档时，对比的正是「副作用在什么时机执行」。
- 问题：成稿保留课堂语境；后一句还引用了一段文中没有的 `flush` 三档演示，读者无法对应。
- 建议：删掉「课时里」并给出最小复现（`ref(1)` → `computed` → `console.log` 即可，前半句已经有代码），或改写为「`watch` 的 `flush` 三档（pre/post/sync）决定副作用时机；computed 不主动执行，不存在这个问题」。
- 等级：严谨性

#### [严谨性] 「只改内部非追踪属性」一段逻辑破损，与前文列举的三种操作对不上
- 位置：L229
- 原文：> **依赖是响应式对象但只改了内部非追踪属性。** `reactive` 的代理能追踪已有属性的读写，但对新增属性、`delete` 操作、数组下标赋值的追踪在 Vue 3 里是支持的，问题出在 `Object.freeze` 过的对象或者 `markRaw` 标记过的对象上，它们不会被代理，读它们不会建立依赖。
- 问题：三层脱节。① 小标题说「只改内部非追踪属性」，正文却在讲「新增属性/delete/下标在 Vue 3 是支持的」——「但」字后面接的是「支持」，转折关系不成立；② 结论跳到 `Object.freeze` / `markRaw`，那是「整个对象不被代理」，不是「对象内部的非追踪属性」；③ 这里的 `markRaw` 结论与 L240 表格、L465 重复，读者读完仍不知道「只改非追踪属性」到底指什么（如 `Object.defineProperty` 后加的不可枚举属性、Map/Set 内部值等）。
- 建议：拆成两条：①「对象被 `markRaw`/`Object.freeze` 后整体不代理，读它不 track」；②「代理成立但改的是不参与 Proxy 的内建容器（Map/Set 内部、非响应式字段）时同样不触发」。把小标题改成对应名称，去掉不成立的「但」。
- 等级：严谨性
