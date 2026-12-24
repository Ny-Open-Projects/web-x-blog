# Batch 26 第一遍检查报告
> 审核范围：07-性能优化，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总

| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-性能优化-Vue应用性能分析工具链与代码分割策略.md | 1 | 0 | 5 | 需修改（Sentry 示例与正文结论不符） |
| 深入前端-性能优化-Vue组件的重渲染归因与响应式粒度控制.md | 2 | 0 | 3 | 需修改（computed 缓存结论错、Dep 内部语义错） |
| 深入前端-性能优化-sideEffects与tree-shaking的CSS导入取舍.md | 2 | 0 | 2 | 需修改（表格与面试答案口径矛盾、计数错） |
| 深入前端-性能优化-上报通道的sendBeacon与fetch-keepalive时序配额.md | 2 | 1 | 2 | 需修改（魔数 46536、浏览器代码用 Buffer） |
| 深入前端-性能优化-代码分割与路由级懒加载.md | 2 | 0 | 3 | 需修改（Vite 里 webpack 魔法注释无效） |

共性命中：文末评分模板行（第 1 篇）、课堂用语残留（第 1、2 篇）、素材残留（第 5 篇）、跨篇引用（第 1、3、4 篇）、魔数偏差（第 4 篇 46536 应为 65536）。

## 逐篇明细

### 1. 深入前端-性能优化-Vue应用性能分析工具链与代码分割策略.md

#### [硬错] Sentry 代码块未使用导入的插件，且包名/用法与官方不一致
- 位置：L110-L121（另见 L344 自证句）
- 原文：> 课时的 Sentry 配置开启了 sourcemap：`import sentryPlugin from 'sentry-vite-plugin'` … `export default defineConfig({ build: { sourcemap: true } })`
- 问题：`sentryPlugin` 导入后从未出现在 `plugins` 中，代码实际只开了 `build.sourcemap`，与"Sentry 配置"的表述不符；官方 Sentry Vite 插件是 `@sentry/vite-plugin`，用法为 `import { sentryVitePlugin } from '@sentry/vite-plugin'` + `sentryVitePlugin({ org, project, authToken })`（本文 L357 参考文档即该官方文档）。照抄此块无法上传 sourcemap，release 关联链路缺失，而 L299 又要求"CI 用 Sentry 插件把 .map 上传"。
- 证据/复现：`npm view @sentry/vite-plugin version` → 11.25.0（官方，具名导出）；`npm view sentry-vite-plugin version` → 1.0.4（另一个包，默认导出）。两者不可互换；未安装则构建直接报错。
- 建议：改为官方插件写法并补 `sentryVitePlugin({ org, project, authToken, sourcemaps: { filesToUpload } })`；若只想讲 sourcemap，则删掉该 import，别称其为 Sentry 配置。
- 等级：硬错

#### [严谨性] 课堂用语"课时"残留 9 处
- 位置：L3、L27、L43、L65、L90、L110、L217、L344、L346
- 原文：> 基于性能分析优化课时 … 课时的核心方法论 … 课时的 `vite.config.ts` 配置
- 问题：机构课堂用语残留（"课时/课时演示/课时提及"），读者不知道"课时"指什么。
- 建议：改为"本节/实践中/常见做法"，或在首段自然说明来源。
- 等级：严谨性

#### [严谨性] 跨篇章节引用（CH08 编码）
- 位置：L346
- 原文：> 课时还涉及 SSR 优势列表，本文聚焦性能分析与构建优化，SSR 在 CH08 展开。
- 问题：出现内部章节编码"CH08"，属跨篇引用，读者侧不可解析。
- 建议：删除该行，或改为"SSR 相关优化另文讨论"这类不带编码的表述。
- 等级：严谨性

#### [严谨性] "验证与边界"尾部悬空【追问】，无答案
- 位置：L342-L348
- 原文：> 【追问】Visualizer 看到某个 chunk 异常大，下一步怎么区分是依赖体积问题还是业务代码问题
- 问题：只有问句，没有答案，且直接嵌在"验证与边界"的列表之后、"参考文档"之前，结构错乱（孤立段落）。
- 建议：补完整问答（要点：看 treemap 里该 chunk 的子模块占比、用 metafile 比对输入模块、若为 node_modules 归依赖体积），或删除该行。
- 等级：严谨性

#### [严谨性] 文末模板评分行
- 位置：L363
- 原文：> 相关度：94%。是否需要继续：否。代码是否可运行：是。
- 问题：流水线模板行残留，不属于文章内容。
- 建议：删除整行。
- 等级：严谨性

#### [严谨性] Vue 语境误用 React 术语 "memo"
- 位置：L27、L58、L239
- 原文：> 看到页面慢就去压缩图片、加 memo … 却去给列表加 `memo`
- 问题：本文全篇是 Vue 场景，Vue 没有 `memo`，对应能力是 `v-memo`（或 `React.memo` 需标注）。术语混用会误导读者。
- 建议：统一改为"`v-memo`/收窄响应式粒度"，或注明是 React 的 `memo`。
- 等级：严谨性

### 2. 深入前端-性能优化-Vue组件的重渲染归因与响应式粒度控制.md

#### [硬错] computed 的"过滤结果不变则 `.value` 引用不变"结论错误，且与本文 L149 自相矛盾
- 位置：L135-L150（关键句 L145、L149）
- 原文：> 对渲染函数来说，`visibleBlocks` 是一个稳定的依赖：`blocks` 变了但过滤结果不变时，`computed` 的 `.value` 引用不变，渲染函数不会因为这一项而重跑。… 但要注意两个失效边界：`computed` 返回新对象时（比如返回 `{...}`），引用每次都变，缓存等于没有。
- 问题：`computed(() => blocks.value.filter(...))` 每次都返回**新数组**（本身就是新对象），Vue 的 computed 不做值比较，dirty 即重算并返回新引用，因此渲染 effect 必然重跑。"过滤结果不变"不成立；L149 自己的失效边界正好覆盖了 L140 的写法，两处结论互斥。
- 证据/复现（/tmp/vue-test，@vue/reactivity 3.4.38）：
  ```
  const blocks = ref([{id:'a',hidden:false},{id:'b',hidden:true}])
  const visible = computed(() => blocks.value.filter(b=>!b.hidden))
  effect(() => { r++; visible.value })
  blocks.value = blocks.value.map(b => b.id==='b' ? {...b,title:'x'} : b)  // 可见项集合未变
  输出：same ref? false  compute runs: 2  effect runs: 2  len 1
  ```
  即"过滤结果不变"时引用仍变化、effect 仍重跑。
- 建议：改为"computed 只保证依赖未变时不重算；一旦依赖变了，返回新数组/新对象就是新引用，渲染 effect 照样重跑。要挡住这类更新，得让派生值保持稳定引用（如返回同一个数组、用 `shallowRef` + 手动更新），或把该项渲染下沉到子组件"。
- 等级：硬错

#### [硬错] `Dep` 的 Map value 语义与"按位置删除/保证顺序"的理由均与源码不符
- 位置：L84-L86、L280、L297
- 原文：> `Dep` 是一个 `Map`，key 是 effect，value 是收集顺序的索引。用 `Map` 而不是 `Set` 的原因：需要保证 effect 的执行顺序稳定，且要能在清理时按位置删除。… L280：> value 是收集序号 … L297：> `cleanup` 按位置删 effect 时能保住先进先出的触发顺序
- 问题：Vue 3.4 中 `dep.set(effect, effect._trackId)`，value 是 effect 自己的 trackId，用于判断"这个 dep 是否仍属于该 effect 当前的依赖列表"（`cleanupDepEffect` 里比较 `effect._trackId !== trackId`），不是"收集顺序索引"，也不存在"按位置删除"（删除是按 effect key）。触发顺序由 `effect.deps` 数组保证，`Set` 同样按插入序迭代，故"用 Map 是为了顺序稳定"的理由不成立。
- 证据/复现（@vue/reactivity 3.4.38 esm-bundler）：
  ```
  210: const trackId = dep.get(effect2);
  214:     dep.cleanup();
  267: if (dep.get(effect2) !== effect2._trackId) {
  268:   dep.set(effect2, effect2._trackId);
  ```
- 建议：改为"value 存 effect 的 `_trackId`，用于依赖列表清理时判断该订阅是否仍然有效（避免把同一 effect 的旧订阅当成新订阅重复入队）"，并删掉"按位置删除/为顺序而用 Map"的推断。
- 等级：硬错

#### [严谨性] 源码片段未标版本，Vue 3.5 已重构该实现
- 位置：L67-L82（片段）、L394-L397
- 原文：> `export type Dep = Map<ReactiveEffect, number> & { cleanup … computed … }`
- 问题：片段与 3.4.x 的 `reactivity.d.ts` 完全对应（已比对），但 Vue 3.5 起 `Dep` 已改为 class（含 `activeLink/subs/map/sc` 与 `Link` 双向链表），正文却写成不分版本的"Vue 3 就是这样"，读者在 3.5 项目里对照源码会找不到。另片段把 `computed` 写成必填，源码为可选。
- 建议：正文标注"Vue 3.4.x"，并加一句"3.5 起 reactivity 重构为 Link/Dep 链表，结论仍是触发在组件级"。
- 等级：严谨性

#### [严谨性] 课堂用语"课时"残留 + 参考文档混入无关条目
- 位置：L3、L29、L397；L410-L412
- 原文：> 课时里有一段很短的代码 … 课时演示的块编辑器 … 参考文档/第三方库：`vite-plugin-chunk-split`、`rollup-plugin-visualizer`
- 问题：①"课时"课堂用语残留 3 处；②参考文档里两个构建插件与本文主题（响应式粒度/v-memo）无关，是相邻篇目复制残留。
- 建议：把"课时"改为"实践中/一次真实改动"；删除两个无关插件的参考条目。
- 等级：严谨性

#### [严谨性] Demo 不能直接运行（未定义组件、声明未使用变量）
- 位置：L213-L247
- 原文：> `<ExpensiveRow :item="item" />`；`const blocksDeep = ref<BlockInfo[]>([])`
- 问题：`ExpensiveRow` 未定义/未导入，`blocksDeep` 声明后未使用，属于"写了 A/B 对比但 B 没接进模板"，示例无法直接跑，也看不出对比效果。
- 建议：补最小 `ExpensiveRow` 定义（`defineComponent` 内联即可），或用两段模板演示 A/B 渲染次数差异。
- 等级：严谨性

### 3. 深入前端-性能优化-sideEffects与tree-shaking的CSS导入取舍.md

（说明：本文主体数据经本地复现，方向与结论基本成立，见下方复现记录；问题集中在表格与正文口径。）

#### [硬错] webpack 表 no-field 行"顶层数组=删除"与正文/面试答案矛盾，实测应为"保留"
- 位置：L141（表格行）、L156、L277（题目1 标准答案）
- 原文：> 表格：`| no-field | 不写 | 4464 | 保留 | 删除 | 保留 | 1676.3 |`；正文 L156：> 4464 字节里真正被删掉的是两万行数组的构造与全局注册；L277：> 沙箱里有两个这样的语句：DataGrid 模块顶层的两万行数组构造，以及 registry 模块对 `globalThis` 的写入。… 都留在了 4464 字节的产物里
- 问题：同一文件内对同一数据给出相反口径——表格说 no-field 下"顶层数组"已被删，正文与题目1 说它留在 4464 字节里。4464−4348=116 字节的差值也只够装 registry（约 60 字节），与"数组+注册都留下"也对不上。
- 证据/复现（/tmp/wp，webpack 5.94.0 + css-loader 7.1.2 + style-loader 4.0.0，复刻同形状 fixture）：
  ```
  no-field   => bytes=4320 registry=1 array=1(Array.from({length:2e4})) css=1
  false      => bytes=58   css=0
  glob-css   => bytes=58   css=0
  glob-provider(./src/core/Provider.js) => bytes=58 css=0
  glob-css-direct => bytes=4204 css=1 registry=0
  false-css(explicit import + false) => bytes=58 css=0
  ```
  即无字段时顶层数组确实保留（表格这一列应为"保留"），"false/glob-css 丢样式、显式导入+glob 才能保住、false 连显式导入也删"四个结论均复现。
- 建议：把 webpack 表 no-field 行的"顶层数组"改为"保留"；并把 L156 的归因改成"4464 里被删掉的主要是样式注入（约 4.3KB）与 registry（约百余字节），数组在 no-field 下同样存在，但 false 之后一并消失，所以 4464→58 的差值主要来自样式注入"。
- 等级：硬错

#### [硬错] "webpack 的五组写法丢失样式"与表格行数不符（实为 6 组）
- 位置：L267
- 原文：> 难点三，跨打包器结论不一致。esbuild 的七组变体都有 CSS 输出，webpack 的五组写法丢失样式。
- 问题：webpack 表（L139-L148）共 8 行，"样式变量=丢失"的有 false、glob-css、glob-deep、false-css、glob-provider、false-entry 共 6 行，不是 5 组。
- 证据/复现：脚本按表行统计，输出 `webpack 变体总数: 8 丢失样式行数: 6`。
- 建议：改为"webpack 的六组写法丢失样式"，或明确"除 no-field、glob-css-direct 外的六组"。
- 等级：硬错

#### [严谨性] 跨篇引用与"既有篇目"表述 2 处
- 位置：L5、L317
- 原文：> 那些角度分别属于前端工程化章节的既有篇目。… 这类问题在前面产物契约篇里已有结论
- 问题："既有篇目/前面…篇"属跨篇引用，读者无法定位，且暴露了批量改写痕迹。
- 建议：删除指引，必要时用一句话把结论自带（如"exports 路径与 files 清单不匹配会让安装后 import 失败"）。
- 等级：严谨性

#### [严谨性] "两万行数组"表述不准确（应为两万元素）
- 位置：L102、L156、L277
- 原文：> 产物里留下两万行数组的构造
- 问题：代码是 `Array.from({ length: 2e4 })`，产物里只有一行调用、生成 2 万个元素，"两万行"会被读成两万行代码（几十 KB），与 366/4464 字节的量级冲突。
- 建议：统一改为"两万元素数组的构造"。
- 等级：严谨性

### 4. 深入前端-性能优化-上报通道的sendBeacon与fetch-keepalive时序配额.md

#### [硬错] API 速览写"46536 字节内返回 true"，与全文 65536 口径矛盾
- 位置：L198
- 原文：> `navigator.sendBeacon(url, data)` | Web API | 同步入队，返回 boolean | 46536 字节内返回 true，超限返回 false
- 问题：魔数写错（65536 误作 46536），与 L114"64 KiB，也就是 65536 字节"、L120-L122 边界表、L125 结论全部冲突；且 46536 不是 2 的幂，明显是笔误，但表格口径会被读者当结论引用。
- 证据/复现：`grep -n 46536` 全仓库仅此一处；64 KiB = 65536（`64*1024`）。规范/Chromium 的 payload 上限即 64 KiB。
- 建议：改为"65536 字节（64 KiB）内返回 true，超 1 字节即 false"。
- 等级：硬错

#### [硬错] 浏览器侧示例与 SDK 实现直接调用 Node 的 `Buffer.byteLength`，在浏览器必抛错，且与 L306 自述矛盾
- 位置：L151-L161（`sendKeepalive`）、L211-L232（`pickChannel`）、对比 L306
- 原文：> `if (Buffer.byteLength(body, 'utf8') > KEEPALIVE_QUOTA) return false`；L216：> `const bytes = Buffer.byteLength(body, 'utf8')`
- 问题：这两段是"浏览器包传输层"的补全实现，浏览器没有 `Buffer`。`pickChannel` 在进入 `navigator.sendBeacon` 分支**之前**就执行了 `Buffer.byteLength`，因此在真实浏览器里第一行就抛 `ReferenceError`，beacon 分支永远走不到——恰恰是本文的目标环境。L306 自己说"浏览器里用 `Blob.size`，Node 里用 `Buffer.byteLength`"，与代码相反。
- 证据/复现（/tmp/pick.mjs，删掉全局 Buffer 模拟浏览器）：`THROWS: TypeError Cannot read properties of undefined (reading 'byteLength')`；另在 Node 22 实测 `typeof Buffer` 仅为 Node 全局。
- 建议：统一改为 `new Blob([body]).size`（浏览器）/`Buffer.byteLength`（Node）二选一按环境封装，例如 `const bytes = typeof Blob !== 'undefined' ? new Blob([body]).size : Buffer.byteLength(body,'utf8')`；`pickChannel` 里把 `bytes` 计算挪到 beacon 判定之后。
- 等级：硬错

#### [存疑] 容器口径无法原生执行 sendBeacon，"第二组可直接外推到浏览器"缺依据
- 位置：L116-L125、L183-L188、L318
- 原文：> 容器实验用四个边界输入测同步返回值 … 统一口径：`node:20-alpine` … L318：> 这组结论可以直接外推到浏览器，因为它是 API 规范层面的约束。
- 问题：Node 20 没有 `navigator`（Node 21 才引入 navigator，且不含 `sendBeacon`；Node 22 实测 `typeof navigator.sendBeacon === 'undefined'`），所以"在容器里测 sendBeacon 的布尔返回值 + 40 条到达 + `text/plain;charset=UTF-8`"必然来自浏览器或自写 shim，而全文未交代这一点。若为 shim，则"规范层约束、可直接外推"的判断就失去依据（shim 的上限判定正是自己实现的）。
- 证据/复现：`node -e "console.log(typeof navigator, typeof navigator?.sendBeacon)"` → `object undefined`（Node 22）；Node 20 无 navigator 全局。
- 缺什么：实验的运行时说明（浏览器版本/chromium headless，或 shim 源码），以及"闭区间 65536 接受"在真实 Chromium 上的实测记录。
- 建议：在"沙箱与口径"处补明 beacon 组的执行环境（如 headless Chrome + 版本号），或把结论降级为"在本次补全实现下"。
- 等级：存疑

#### [严谨性] Demo 判定顺序与题目2 的答案口径矛盾
- 位置：L220、L234、L288
- 原文：> `return navigator.sendBeacon(url, blob) ? 'beacon' : 'rejected'`（L220）；L234：> beacon 不接受时不再尝试 keepalive 以外的大载荷，而是直接判失败；L288：> beacon 不存在或拒绝时，再算出序列化字节数，按自己的 64 KiB 常量判定，超了直接失败，没超才发 keepalive fetch
- 问题：代码在 beacon 返回 false 时直接 `rejected`，题目2 却要求"beacon 拒绝 → 按配额判定 → 未超限则发 keepalive"；L234 的句子本身也读不通（"不再尝试 keepalive 以外的大载荷"）。
- 建议：二者取一。推荐按题目2 改代码：beacon 返回 false 时继续走 keepalive 分支（这才是"降级"），并把 L234 改写为"beacon 拒绝后退回 keepalive，仅在超过自建配额时判失败"。
- 等级：严谨性

#### [严谨性] 跨篇引用"另有专篇/那一篇"2 处
- 位置：L3、L236
- 原文：> 传输层的超时、重试、拆分等策略注入不在本文范围，另有专篇。… 属于传输策略注入那一篇的范围，本文只点到为止。
- 问题：指向未具名的其他篇目，读者无法跟进。
- 建议：删掉指引，或改为不带指代的"这部分不在本文展开"。
- 等级：严谨性

### 5. 深入前端-性能优化-代码分割与路由级懒加载.md

#### [硬错] 在 Vite 项目里使用 webpack 魔法注释，并声称预取生效
- 位置：L131-L139、L203-L207、L235
- 原文：> `const action = () => import(/* webpackPrefetch: true */ './views/Action.vue')`；L235：> 预取标记会让 Action 的 chunk 在浏览器空闲时被提前拉取，切换到 Action 时几乎无等待。
- 问题：`webpackPrefetch`/`webpackPreload` 是 webpack 专有魔法注释，Rollup/Vite 不识别，会被当成普通注释丢弃；而 Demo 明确写着"工程基于 Vite 加 Vue Router 4"（L188），却在路由里加 `/* webpackPrefetch: true */` 并断言"会被提前拉取"。全文的预取方案因此落空（Vite 里应改用 `modulepreload` 注入或自带 prefetch 插件/`<link rel=prefetch>`）。
- 证据/复现（/tmp/vite-t，vite 5）：`src/main.js` 中 `import(/* webpackPrefetch: true */ './Action.js')`，`npx vite build` 产物仅 `index-*.js` 与 `Action-*.js`，`grep -ril prefetch dist/` **无任何命中**，`dist/index.html` 也没有 prefetch link。
- 建议：把 demo 换成 Vite 生态的做法（如 `vite-plugin-prefetch-chunk`/自定义 `modulepreload` 注入，或在导航 hover 时手动 `import()`），并明确"`webpackPrefetch` 只在 webpack 构建下生效"；API 速览里给这两个注释加"webpack only"标注。
- 等级：硬错

#### [硬错] 参考文档 modulepreload 一栏链接指向错误文档
- 位置：L335
- 原文：> `| modulepreload | web.dev 预加载指南 | https://web.dev/articles/preload-responsive-images |`
- 问题：`preload-responsive-images` 讲的是响应式图片 `imagesrcset/sizes`，与 `modulepreload`（模块预加载）无关；而正文 L129 正在讲 modulepreload 语义，读者点进去得到的是错误依据。
- 建议：换成 modulepreload 相关文档（如 MDN `<link rel="modulepreload">` 或 web.dev 的 modulepreload/preload modules 文章），并核对其余链接可访问。
- 等级：硬错

#### [严谨性] "素材里"课堂/素材残留 4 处
- 位置：L89、L252、L278、L304
- 原文：> 素材里对按需加载给过一个很实用的判据 … 素材里强调的按需加载就是这个语义 … 素材里的说法是 … 素材里按需加载解决了首屏体积
- 问题：暴露讲义来源，读者无从对照；且同一句观点被反复以"素材里说"背书。
- 建议：删掉"素材里"，直接给出判据本身（"按当下渲染真正需要的依赖去加载"）。
- 等级：严谨性

#### [严谨性] API 速览混入无关条目、modulepreload 语义描述不准
- 位置：L184、L129
- 原文：> `| shallowRef | Vue | 浅层响应式 | 大对象不做深度响应以减少开销 |`；L129：> 它的语义是「当前页面一定会用到，优先级最高，尽早下载并执行」
- 问题：①`shallowRef` 与本文（代码分割/懒加载）无关，属相邻篇目复制残留；②`modulepreload` 只负责抓取并预解析（编译），不会"执行"，执行仍需 `import()`；且它针对的是当前页**静态依赖**，不是"动态 import 的依赖"。
- 建议：删除 `shallowRef` 行；把 L129 改为"当前页面确定会用到、优先级较高，尽早抓取并编译，命中后可省下载与解析时间，但真正执行仍发生在模块加载时"。
- 等级：严谨性

#### [严谨性] 文字残留与错字 2 处
- 位置：L141、L264
- 原文：> 大型模块的执行Main Thread 占用依然存在。；> 如果某个路由 inside 嵌着富文本编辑器且默认不展示。
- 问题：中英混杂与多余实词（"执行Main Thread 占用"读不通；"路由 inside 嵌着"应为"路由里嵌着"），是改写过程中的机械替换痕迹。
- 建议：分别改为"大型模块在主线程上的执行耗时依然存在"和"如果某个路由里嵌着富文本编辑器"。
- 等级：严谨性
