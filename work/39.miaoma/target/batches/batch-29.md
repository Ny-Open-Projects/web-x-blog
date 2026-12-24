# Batch 29 第一遍检查报告
> 审核范围：08-微内核微前端SSR，5 篇（SSR渲染链路与同构约束 / Vue服务端渲染原理与水合激活机制 / 双端构建产物与Hydration一致性契约 / 微内核与插件化设计 / 微前端的沙箱路由与样式隔离）
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-微内核微前端SSR-SSR渲染链路与同构约束.md | 3 | 0 | 4 | 需修改（示例不可运行 + 残留） |
| 深入前端-微内核微前端SSR-Vue服务端渲染原理与水合激活机制.md | 2 | 0 | 4 | 需修改（Vue3 无 cache 选项 + Demo 残缺 + 模板评分行） |
| 深入前端-微内核微前端SSR-双端构建产物与Hydration一致性契约.md | 3 | 1 | 3 | 需修改（客户端 createApp 说法与实测相反） |
| 深入前端-微内核微前端SSR-微内核与插件化设计.md | 1 | 2 | 2 | 需修改（同优先级顺序结论错误 + 跨篇引用） |
| 深入前端-微内核微前端SSR-微前端的沙箱路由与样式隔离.md | 1 | 1 | 1 | 需修改（let 落点结论错误） |

复现环境：/tmp/b29，vue 3.5.47 + @vue/server-renderer 3.5.47 + express 5.3.0 + jsdom，Node v22.23.4。

## 逐篇明细

### 1. 深入前端-微内核微前端SSR-SSR渲染链路与同构约束.md

#### [硬错] 服务入口片段引用了未定义的 template / rawTemplate
- 位置：L203、L313
- 原文：> `const template = await vite.transformIndexHtml(url, rawTemplate)`（L203）；`const raw = await vite.transformIndexHtml(url, template)`（L313）
- 问题：两处都用了从未声明的模板变量，片段自带 ReferenceError；L250 又说这套骨架「覆盖工厂、路由分流、服务端渲染与客户端挂载四段」，读者按顺序拼接仍跑不起来。
- 证据/复现：`node -e "const template=undefined"` 级别即可判定；片段内既无 `fs.readFileSync` 也无 `rawTemplate` 定义（对比 L212 生产片段才有 readFileSync）。
- 建议：在 L300 片段首行补 `const template = fs.readFileSync('index.html','utf-8')`，L203 片段改为先读 `rawTemplate` 并标注来源文件。
- 等级：硬错

#### [硬错] `app.use('*', ...)` 在当前 express 5 下直接抛错
- 位置：L311
- 原文：> `app.use('*', async (req, res) => {`
- 问题：`npm i express` 现装 5.x，通配符 `'*'` 已不被 path-to-regexp v8 接受，服务启动即崩，示例无法「运行后访问任意路径」。
- 证据/复现：/tmp/b29（express 5.3.0）实测 —— `app.use('*') 抛错: Missing parameter name at index 1: *; visit https://git.new/pathToRegexpError`；`app.get('*')` 同样抛错。express@4 下才正常。
- 建议：改为 `app.use(async (req, res) => {...})`（无需路径），或在文中注明固定 `express@^4`。
- 等级：硬错

#### [硬错] 生产环境 dynamic import 少了 './'，按包名解析必然失败
- 位置：L213
- 原文：> `const { render } = await import('dist/server/entry-server.js')`
- 问题：裸说明符会被当作 npm 包 `dist` 解析，不是相对路径。
- 证据/复现：/tmp/b29 实测 `await import('dist/server/entry-server.js')` → `ERR_MODULE_NOT_FOUND | Cannot find package 'dist' imported from ...`。
- 建议：改为 `await import('./dist/server/entry-server.js')`（与 L233 同篇另一处写法对齐）。
- 等级：硬错

#### [严谨性] 「素材里」残留 9 处
- 位置：L69、L112、L134、L142、L193、L197、L340、L366、L392
- 原文：> 「素材里用的是 Vite 的 `import.meta.env.SSR`」（L69）等
- 问题：课堂/素材口播残留，正文不应出现来源指代。
- 证据/复现：`grep -n "素材" ` 命中 9 行。
- 建议：统一改为「工程实践中」「常见实现中」，或直接陈述做法。
- 等级：严谨性

#### [严谨性] 「目标只有一个」却列了两个目标，且「中级首屏加载」不成词
- 位置：L26
- 原文：> 目标只有一个，更好的 SEO 与更快的中级首屏加载。
- 问题：一是数量自相矛盾（一个 vs 两个）；二是「中级」疑为「中级/中段」笔误，语义不通，后面 L28 又写「四个地方」，口径混乱。
- 证据/复现：纯文本核查，同段 L26 前后均为「两项收益」表述。
- 建议：改为「目标只有两个：更好的 SEO 与更快的首屏可见」。
- 等级：严谨性

#### [严谨性] 运行时判断的后果说反了
- 位置：L88
- 原文：> 一是它把两端都需要的判断逻辑都打进产物，浏览器包里残留服务端分支
- 问题：真正的问题是「两端分支都被保留、无法消除死代码」，而不是「两端都需要」。后半句自己写了「浏览器包里残留服务端分支」，前后打架。
- 建议：改为「它会把两端的实现都保留在产物里，浏览器包里残留服务端分支」。
- 等级：严谨性

#### [严谨性] 检查表里生命周期项用了简写「preload」
- 位置：L228
- 原文：> `| 生命周期 | setup 与 preload | 完整生命周期 | DOM 操作放 mounted |`
- 问题：Vue 3 无 `preload` 钩子，实指 `onServerPrefetch`；表中其它项都用真实 API 名，此处口径不一。
- 建议：改为 `setup 与 onServerPrefetch`。
- 等级：严谨性

### 2. 深入前端-微内核微前端SSR-Vue服务端渲染原理与水合激活机制.md

#### [硬错] 「Vue SSR 的 cache 选项」在 Vue 3 不存在
- 位置：L144
- 原文：> **组件缓存**：用 `renderToString` 时对不变组件做缓存（Vue SSR 的 `cache` 选项）。
- 问题：组件级 `cache` 是 Vue 2 SSR（createRenderer / bundleRenderer 的 lru-cache）的能力；Vue 3 的 `renderToString(input, context?)` 无该选项，也没有对应的应用级开关。
- 证据/复现：/tmp/b29 中 `@vue/server-renderer@3.5.47` 的 `server-renderer.d.ts`：`renderToString(input: App | VNode, context?: SSRContext): Promise<string>`，全文件 `grep -n "cache"` 零命中；导出清单里也只有 renderToString / renderToNodeStream / renderToStream / renderToSimpleStream / renderToWebStream / pipeToNodeWritable / pipeToWebWritable。
- 建议：改为「Vue 3 的 SSR 组件缓存靠编译期静态提升与 `v-once`（或 SSR 层自建 LRU 缓存组件渲染结果）；Vue 2 时代的 `cache` 选项已不存在」。
- 等级：硬错

#### [硬错] Demo 客户端半侧缺失，与文末「代码是否可运行：是」冲突
- 位置：L187、L219-221、L409
- 原文：> `npm i vue @vue/server-renderer express`，按下面文件建，`node server.js`（L187）；`<script type="module"> import { createApp } from '/client.js'; createApp().mount('#app')</script>`（L219-221）；`代码是否可运行：是。`（L409）
- 问题：全文只给了 app.js 与 server.js，`/client.js` 不存在，也未挂 `express.static`，浏览器取 404；即便补上，浏览器原生 ESM 无法解析裸说明符 `vue`，缺打包/import map，激活环节跑不通。首屏能出，水合不能。
- 证据/复现：服务端侧我单独验证是通的 —— `renderToString(createSSRApp({template:...}))` 输出 `<div>SSR 首屏内容</div>`（CJS 全量构建带编译器，OK）；客户端侧按原样无文件可用。
- 建议：补 `client.js`（`export { createApp } from './app.js'`）并用 `server.use(express.static('.'))` 提供，同时在文中说明浏览器侧需要 Vite/esbuild 打包；或收窄结论为「仅演示服务端直出」。
- 等级：硬错

#### [严谨性] 「课时」残留 5 处
- 位置：L3、L47、L131、L141、L392
- 原文：> 基于服务端渲染课时：…（L3）；课时的原理图展示了…（L47）；课时展示了 Nuxt 的项目结构…（L131）
- 问题：课堂用语残留，且 L392 的「课时还提到 `renderList` 等渲染 API 和性能优化公式」把无法核对的二手信息带进正文。
- 建议：改为陈述句，删掉「课时」主语与「公式不展开」这类课堂交代。
- 等级：严谨性

#### [严谨性] 文末模板评分行
- 位置：L409
- 原文：> 相关度：95%。是否需要继续：否。代码是否可运行：是。
- 问题：模板评分行，且「代码是否可运行：是」与上面 Demo 的实情不符（见硬错 2）。
- 建议：整行删除。
- 等级：严谨性

#### [严谨性] 孤儿追问：无答案且位置错乱
- 位置：L393
- 原文：> 【追问】把 `createSSRApp` 换成 `createApp` 挂在已有 DOM 上，用户会看到什么
- 问题：夹在「验证与边界」与「参考文档」之间，既不属于上一节结构，也没有答案；正解在题目四（L368、L386）已给过。
- 建议：删除，或移入题目四的【追问】并补答（答案：容器被清空重建，首屏闪一下，无失配警告）。
- 等级：严谨性

#### [严谨性] 错字：water / 水合Must一致
- 位置：L233、L245
- 原文：> 客户端 `mount('#app')` 触发 water，Vue 复用服务端 DOM 并激活事件。（L233）；水合Must一致（L245）
- 问题：前者把 hydration 写成 water，术语错误；后者中英混排、句子不成句。
- 建议：L233 改「触发 hydration（水合）」；L245 改「水合一致性」。
- 等级：严谨性

### 3. 深入前端-微内核微前端SSR-双端构建产物与Hydration一致性契约.md

#### [硬错] 「entry-client 用 createApp 就能接管 DOM」与实测相反，且与本篇自述矛盾
- 位置：L62、L307、L309、L323
- 原文：> `entry-client.ts` 用 `createApp` 创建应用，挂载到容器，接管已有 DOM。（L62）；① **入口分工**：`entry-server.ts` 用 `createSSRApp`…；`entry-client.ts` 用 `createApp` 建实例后 `mount` 到容器，走接管路径。（L309）；客户端入口误写成 `createSSRApp`、服务端写成 `createApp`…水合大面积失配（L323）
- 问题：客户端必须用 `createSSRApp` 才会水合；`createApp` 会清空容器重建，恰恰是 L307 自己说的「总是清空容器重新创建」。L323 的场景也反了：客户端用 `createSSRApp`、服务端用 `createApp` 实际完全正常（首帧 HTML 相同、能复用节点）。
- 证据/复现：/tmp/b29 + jsdom，同一段 SSR HTML 分别挂载：`createApp: 旧节点复用=false`、`createSSRApp: 旧节点复用=true`；组合矩阵 `client createSSRApp + server createApp: 复用=true 警告=0`，`client createApp + server createSSRApp: 复用=false 警告=0`（内容相同时连警告都没有，只有节点被整体重建）。
- 建议：L62/L309 改为「`entry-client.ts` 同样用 `createSSRApp` 建实例后 mount，走水合」；L323 的错配场景改为「客户端误用 `createApp`：不报错、无警告，但服务端 DOM 被整体丢弃重画」。
- 等级：硬错

#### [硬错] Demo 的 `app.get('*')` 在 express 5 下抛错
- 位置：L229
- 原文：> `app.get('*', async (req, res) => {`
- 问题：与第 1 篇同源问题；本文明确称「一个最小可跑的 SSR 服务」，装最新 express 即启动失败。
- 证据/复现：express 5.3.0 实测 `app.get('*') 抛错: Missing parameter name at index 1: *`；改为 `app.use(...)` 或 `/{*splat}` 才通过。
- 建议：改 `app.use(async (req,res)=>{...})`，或固定 `express@^4`。
- 等级：硬错

#### [硬错] 非生产分支在原生 node 下无法执行，模板路径也只在生产存在
- 位置：L230、L232-234
- 原文：> `const template = fs.readFileSync(path.resolve('dist/client/index.html'), 'utf-8');`（L230）；`: await import('./src/entry-server.ts');`（L232-234）
- 问题：两处结构性问题。一是 dev 分支直接 import `.ts`，原生 node 无法加载（还需处理 `.vue`）；二是模板无条件从 `dist/client` 读，dev 环境没有该产物，所谓 dev 路径实际也不成立。
- 证据/复现：/tmp/b29 实测 `import('./src/entry-server.ts')`（内部 `import App from './App.vue'`）→ `ERR_MODULE_NOT_FOUND`；模板读取未做环境分支（L230 不在 `isProd ? :` 里）。
- 建议：dev 侧改走 `vite.ssrLoadModule` 或 `tsx`，模板读取放进条件分支并注明 dev 用根目录 `index.html`。
- 等级：硬错

#### [存疑] `state` 取自 `app.config.globalProperties.__STATE__`，全文无赋值来源
- 位置：L87
- 原文：> `return { html, state: app.config.globalProperties.__STATE__ };`
- 问题：没有任一插件/组件写入 `__STATE__`，按片段跑出来 `state` 恒为 `undefined`，L242 注入的就是 `window.__INITIAL_STATE__=undefined`。
- 证据/复现：静态核对；缺的证据是「真实项目里这个属性由谁写」，文中未交代。若为 `pinia.state.value` 应显式说明。
- 建议：改为 `state: pinia.state.value`（并与 L176-184 的注水段对齐），或补一句「`__STATE__` 由 root 组件的 setup 写入」。
- 等级：存疑

#### [严谨性] 「课时」「讲师」「本节」残留
- 位置：L3、L29、L43、L103、L129、L193、L398
- 原文：> 课时里讲师先抛了两个目标…（L3）；课时开头讲得很直接…（L29）；本节的渲染 API 与构建产物结构来自课时演示…（L398）
- 问题：课堂口播与指代残留，正文读起来像课后笔记；L398 的「本节」在发布语境下也无对应章节。
- 建议：全部改为陈述句，删除来源指代；L398 改为「文中 API 名称随 Vue 版本演进，3.x 为 `vue/server-renderer`」。
- 等级：严谨性

#### [严谨性] `process.client` 是 Nuxt 2 专有变量
- 位置：L269、L354
- 原文：> 或者用 `process.client` 判断后延迟引入（L269）；或用 `process.client` 判断后延迟引入（L354）
- 问题：`process.client` 只在 Nuxt 2 注入；在 Vite/Vue 项目里浏览器端 `process` 未定义，这行判断本身会抛 ReferenceError。作为通用建议给出会误导。
- 建议：改为 `import.meta.client`（Nuxt 3）/`import.meta.env.SSR`（Vite），或只保留「动态 import」这一条。
- 等级：严谨性

#### [严谨性] 「模块顶层执行是这类报错的唯一来源」过度绝对，且与第 1 篇冲突
- 位置：L354
- 原文：> 动态 `import()` 只在客户端加载，或用 `process.client` 判断后延迟引入，模块顶层执行是这类报错的唯一来源。
- 问题：组件 setup 顶层（渲染期）访问 `window` 同样抛「window is not defined」，第 1 篇 L142 正是这么写的（「把 `window.addEventListener` 写在 setup 顶层，服务端执行到这一行就会抛错」）。两篇口径互斥。
- 建议：改为「最常见的来源是模块顶层求值」。
- 等级：严谨性

### 4. 深入前端-微内核微前端SSR-微内核与插件化设计.md

#### [硬错] 「同优先级下顺序仍然不确定」——稳定排序下顺序是确定的
- 位置：L184（另见 L420）
- 原文：> 仲裁设计里还有一条经验规则：优先级相同的钩子按挂上去的先后执行，所以同优先级下顺序仍然不确定，等于把问题又推回注册顺序。
- 问题：同句前半已承认「按挂上去的先后执行」，后半又说「不确定」，自相矛盾；按 L160 的 `[...list].sort((a,b)=>b.prio-a.prio)` 与 ES2019 起「sort 必须稳定」的规范，同优先级顺序恒为挂载顺序，是可复现的确定行为，不是「不确定」。L420 复用同一说法。
- 证据/复现：/tmp/b29 复刻 addHook+call：两个 prio=0 的钩子 200 次调用结果集合 `['AB']`；把挂载顺序改成 B 先则得 `BA` —— 即稳定排序按插入序，确定。
- 建议：改为「同优先级时顺序退化为挂载顺序（稳定排序保证），优先级无法表达意图，所以要用区间约定消除歧义」。
- 等级：硬错

#### [存疑] 表内「原版 203 至 228 纳秒」与正文「原版是 196.1 纳秒」对不上
- 位置：L192 与 L198
- 原文：> `| 经内核，扩展点上 2 个钩子 | 203 至 228 |`（L192）；同一个进程里原版是 196.1 纳秒，相差六倍多（L198）
- 问题：同一被测量（原版内核、2 个钩子）在同一篇里给了两个不相容的数：196.1 落在 203–228 区间外。文中又反复强调「不能拿两次运行的数字互相对照」，读者无法判断哪一个是本轮的。
- 证据/复现：无法在本地复刻其基准（缺原始脚本）；作者自述单轮波动大，故列为存疑而非硬错。缺的证据：196.1 那一次测量是否与 29.4 同轮。
- 建议：把 196.1 一并写进表格（标注同轮），或正文改「约 200 纳秒（同轮 196.1）」并说明与表中区间的取舍。
- 等级：存疑

#### [存疑] 按给出的 resolve() 原样复刻，rejected 会重复计数且理由被误标为 cycle
- 位置：L62-79（对照 L99-109 表、L94-95 流程图）
- 原文：> `if (st === 'visiting') { rej(name, 'cycle'); return false; }` … `if (!this.defs.has(d)) { rej(name, 'missing dependency: ' + d); return false; }`
- 问题：依赖缺失/失败返回时没有把 `state` 复位，该插件仍停在 `visiting`；后续任何再次访问（被别的插件依赖、或外层 for 再遍历到）都会走「成环」分支。结果：同一插件在 `rejected` 里出现两次、理由从 `missing dependency` 变成 `cycle`。「三种情况各有明确理由」的口径因此不成立。另外片段里没有流程图 L94-95 的能力校验分支，代码与图不一致。
- 证据/复现：/tmp/b29 复刻：`a` 依赖 `ghost`、`b` 依赖 `a` → `[{"name":"a","reason":"missing dependency: ghost"},{"name":"a","reason":"cycle"},{"name":"b","reason":"dependency unavailable: a"}]`；三插件成环 → 6 条 rejected（`甲 cycle`、`丙 unavailable 甲`、`乙 unavailable 丙`、`甲 unavailable 乙`、`乙 cycle`、`丙 cycle`），`order: []`（不半启动这一点是对的）。
- 建议：失败分支补 `state.delete(name)`（或标 `failed` 并复用之），并在片段里补上能力校验；否则注明「代码为节选，成环/缺依赖的去重逻辑略」。
- 等级：存疑

#### [严谨性] CH06 跨篇引用（含一整节 CLI 对照）
- 位置：L16、L244-257
- 原文：> 与 CH06 里 CLI 插件化那篇的分工写在后面一节：那篇讲命令怎么注册进一棵命令树，这一篇讲通用内核的契约与仲裁。（L16）；CH06 里有一篇讲 CLI 插件化协议与命令注册生命周期…（L246）
- 问题：跨篇 + 编号引用（CH06），单篇发布后读者无从查找，且这一节的价值完全建立在另一篇之上。
- 建议：删掉编号，改为「另见 CLI 插件体系的一般做法」，或把对照表压成一段自足说明。
- 等级：严谨性

#### [严谨性] 「内核比三个插件加起来还大五倍」口径与算术不合
- 位置：L29
- 原文：> 内核比三个插件加起来还大五倍
- 问题：4231 / 826 ≈ 5.12，是「约为 5 倍」；「比…大五倍」严格读是 6 倍（4956 字节），与数据对不上。
- 证据/复现：4231 ÷ 826 = 5.12；95+498+233 = 826，1+12+4 = 17，字节与行数其它口径自洽。
- 建议：改为「约为三个插件之和的 5 倍」。
- 等级：严谨性

### 5. 深入前端-微内核微前端SSR-微前端的沙箱路由与样式隔离.md

#### [硬错] `let` 声明的变量不会落在代理沙箱上
- 位置：L100（与 L298 自相矛盾）
- 原文：> 在 `with (proxy)` 里用 `var` 与 `let` 声明的变量都落在沙箱里，容器里两者类型都是 `number`，宿主的自有属性数量仍然是 4 个，没有被触碰。
- 问题：`let` 是块级绑定，不经过 `with` 对象的 `set` 陷阱，块结束后绑定即消失，沙箱上不会多出该键；只有 `var`（函数/全局作用域，经 with 对象赋值）会落到代理上。L298 自己的回答「`let` 声明的变量只在该块内可见」才是对的，两处互斥。
- 证据/复现：/tmp/b29 复刻该沙箱后执行 `with (window) { var v = 1; let l = 2; }` → `沙箱自有键: ['window','v'] | v = 1 | l = undefined`。
- 建议：改为「`var` 会被 `set` 陷阱写进沙箱；`let`/`const` 是块级绑定，既不进沙箱也不污染宿主」，并删去「两者类型都是 number」这条测点或说明它只证明了可见性。
- 等级：硬错

#### [存疑] 「4 个属性被恢复」与正文描述的改动清单对不上
- 位置：L33（对照 L19）
- 原文：> 容器里的数字是：新增属性 1 个被删，4 个属性被恢复。（L33）
- 问题：L19 说子应用只做四件事（挂标记、改标题、改路径、声明变量），其中改标题/改路径是嵌套对象内部修改，快照按设计「恢复不了」；按此清单，顶层属性值一个都没被改写，那「4 个属性被恢复」是哪 4 个、因何被改，正文没有交代，与「1 个新增被删」也不成比例。
- 证据/复现：无法复刻其脚本（未给出子应用代码）；缺的证据是快照实验的完整改动清单。
- 建议：列出被恢复的 4 个属性名（应为 `document`/`location`/`cache`/`timers` 被整体重新赋值），或改为「遍历 4 个自有属性，值均未变（其中 2 个内部被改）」。
- 等级：存疑

#### [严谨性] 三条「逃逸抛 TypeError」是 mock 宿主的产物，归因不严谨
- 位置：L8（摘要）、L81-86（表格）、L287
- 原文：> 通过 `Function` 构造器、`globalThis`、原型链三条路逃逸在容器里都抛了 `TypeError`（L8）；前三条抛错是因为 `has` 永远为真，`Function`、`globalThis`、`Object` 这些标识符全被代理遮蔽（L88）
- 问题：在真实浏览器里 `window.Function`、`window.Object`、`globalThis` 都存在，`get` 陷阱会转发到宿主真值，这三条路照样通；抛错只因为实验宿主的 `makeHost()` 里没有这些键。把它当成「has 陷阱挡住了逃逸」的机制结论，会把实现者引向错误的安全感（文中「不算坚固的墙」这句是对的，但摘要与表格把它写成了机制效果）。
- 证据/复现：/tmp/b29 —— mock 宿主：`Function escape: TypeError: Function is not a function`；把宿主换成含 `Function/Object/globalThis` 的真实 window 形对象后：`Function escape: string`、`globalThis.process: v20`、`Object.getPrototypeOf(window.document) === Object.prototype: true`。
- 建议：摘要与表格改为「在 mock 宿主（不含 Function/Object/globalThis）下三条路都抛 TypeError；换成真实 window 后前三条全部可通，唯一稳定的漏洞是拿到真对象引用」，并把 `has` 的作用限定为「遮蔽沙箱未提供的标识符」。
- 等级：严谨性
