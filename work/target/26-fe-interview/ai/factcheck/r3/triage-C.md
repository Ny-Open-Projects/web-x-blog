# 语法候选分诊 C（cand-2）

扫描输入 85 条，全部逐条打开确认。真错 66 条已修（均过 `node --check`），19 条豁免（JSX 片段 / 多文件示例 / 非 JS 伪代码）。

## 已修

| # | 文件 | 原问题 | 改法 |
|---|---|---|---|
| 183 | 23-NodeJS专题/07-笔试手写题/NODE-804-...BFF响应字段裁剪引擎.md | 顶层裸对象字面量 `{ 'app-ios:3.2': ... }` 被解析为块 → Unexpected ':' | 补 `const profiles =` |
| 185 | 23-NodeJS专题/07-笔试手写题/NODE-826-...BFF灰度标记与AB实验联动.md | `bucket × experiments.combos` 用了乘号 `×` | 改为 `*` |
| 186 | 01-语言与基础/H5-257-Background-Sync-是什么-弱网补发请求.md | `e.waitUntil(...)` 少一个右括号 | 补 `)` |
| 190 | 01-语言与基础/JS-405-笔试-手写令牌桶限流器.md | `#waiters` 未在类字段声明 | 字段声明补 `#waiters` |
| 192 | 02-框架与业务/MP-345-小程序的图片上传与直传OSS.md | 顶层 `onUnload() {}` 对象方法语法 | 包进 `Page({ ... })` |
| 193 | 02-框架与业务/MP-353-小程序的路由守卫模式.md | 顶层 `async onLogin() {}` | 改为 `async function onLogin()` |
| 196 | 02-框架与业务/V3-292-组件库按需加载与-tree-shaking-实现.md | package.json 片段作裸对象字面量 | 改为 `const pkg = {` |
| 197 | 02-框架与业务/V3-418-笔试-手写-SSR-限流与降级中间件.md | `buckets.get(path) ||= {...}` 对调用结果赋值；同块两个 `export default` | 改 `let b` + `if (!b) {...set...}`；第二个导出改具名 |
| 198 | 02-框架与业务/V3-493-Pinia在大型应用的状态分层.md | 对象内联 `...` 占位 | 改为 `/* ... */` |
| 199 | 02-框架与业务/V3-500-Vue3测试金字塔-组件测试策略.md | TS 非空断言 `!` | 围栏改 `ts` |
| 200 | 03-场景实战/SCN-321-社交信息流的沉浸式视频流.md | `this.pool = [...]` 内联占位且与 `.get()` 不符 | 改 `new Map()` |
| 201 | 03-场景实战/SCN-494-笔试题-实现导出签名直链续签.md | 模板串 `${...}` 占位 | 抽出 `const exp`，模板改 `${exp}` |
| 202 | 03-场景实战/SCN-625-审批归档与检索怎么做.md | 对象里 `buckets: aggs.byType, aggs.byMonth` 缺键名 | 改 `{ byType, byMonth }` |
| 203 | 03-场景实战/SCN-634-审批IM卡片机器人集成怎么做.md | 顶层裸对象字面量（协议样例） | 补 `const cardUpdate =` |
| 206 | 04-工程化与构建/BLD-207-打包器的AST与Source Map生成原理.md | 顶层裸对象字面量（source map 结构） | 补 `const map =` |
| 209 | 04-工程化与构建/BLD-278-...多目标产物（webnodeedge）怎么组织.md | `targets: {...},` 顶层裸对象 + 逗号续接；`forEach` 内 `await` | 补 `const targets =`、结尾 `};`、回调加 `async` |
| 210 | 04-工程化与构建/BLD-282-构建器对构建产物的压缩比对与压缩器选择.md | 代码块内混入散文 `dev: esbuild minify (快) / ...` | 改为注释行 |
| 211 | 04-工程化与构建/BLD-301-笔试题-实现构建锁与原子emit.md | `import fs from 'fs', path from 'path'` 非法 | 拆成两条 import |
| 212 | 05-性能与安全/OPT-113-小程序-setData-怎么优化...md | 反例 `onScroll(e) {}` 顶层对象方法 | 包进 `Page({ ... })` |
| 215 | 05-性能与安全/PER-299-性能归因-接口瀑布与依赖拓扑.md | 对照示例 `goods` / `seller` 重复声明 | 优化段改 `goodsData` / `sellerData` |
| 216 | 05-性能与安全/PER-318-Storage-配额体系-总览.md | `a ?? false \|\| b` 混用 `??`/`\|\|` 无括号 | 改为 `(await persisted?.()) \|\| (await persist?.())` |
| 218 | 05-性能与安全/PER-712-手写一个跨端日志对齐器-H5-侧.md | 表达式内 `\|\|` 与 `??` 混用无括号 | 末尾 `\|\| (offsets[0] ?? 0)` 加括号 |
| 219 | 06-算法与手写/ALG-288-多级下拉的级联懒加载.md | `#currentSeq` 未声明 | 补字段声明 |
| 220 | 06-算法与手写/HW-122-手写-路由切换的过渡动画协调.md | `#pending` / `#pendingAbort` 未声明 | 补字段声明 |
| 221 | 06-算法与手写/HW-145-...OffscreenCanvas-的-Worker-缩略图生成.md | `#worker` 未声明 | 字段声明补 `#worker` |
| 222 | 07-架构与设计/ARC-796-笔试-手写流量切换路由层.md | 调用未定义的私有方法 `#persist()` | 补 `#persist() {}` 占位方法 |
| 223 | 07-架构与设计/ARC-835-笔试-手写团队协作健康度探针.md | `#collectors` 未声明 | 补字段声明 |
| 224 | 07-架构与设计/DP-135-乐观更新如何与命令模式结合...md | `#draining` 未声明 | 补字段声明 |
| 225 | 07-架构与设计/DP-149-错误处理的模式体系...md | 类方法装饰器 `@guard` 非 JS 语法 | 围栏改 `ts` |
| 226 | 07-架构与设计/DP-151-定时任务-轮询-倒计时-心跳...md | 状态对象在类外调用 `t.#schedule()` / `t.#id` / `t.#switch()` | 私有成员改公有 `schedule()` / `id` / `switchTo()` |
| 227 | 07-架构与设计/DP-175-综合设计用模式组合设计一个图表库-高频.md | `#raf` 未声明 | 补字段声明 |
| 230 | 07-架构与设计/DP-286-笔试题手写-AI-流式请求管道.md | `events.pop()!` TS 非空断言 | 去掉 `!` |
| 231 | 07-架构与设计/DP-302-笔试题手写-i18n-运行时-ICU-子集.md | `constructor(private supported = [...])` TS 参数属性 | 围栏改 `ts` |
| 232 | 07-架构与设计/DP-342-笔试题手写虚拟滚动-滚动锚定.md | 同上（`constructor(private el, private loadHistory)`） | 围栏改 `ts` |
| 233 | 07-架构与设计/DP-349-笔试题手写-配置中心-客户端.md | 同上（`constructor(private url)`） | 围栏改 `ts` |
| 234 | 07-架构与设计/DP-455-前端配置中心的模式.md | 调用未定义的 `#notify()` | 补 `#notify()` 广播方法 |
| 235 | 07-架构与设计/DP-461-前端轮询与推送的策略切换.md | 一个 `try` 挂两个 `catch`；`this.#emit` 未声明 | catch 改嵌套 `try/catch`；改调 `this.onMessage?.(m)` |
| 236 | 07-架构与设计/DP-521-笔试-手写链式重试的熔断集成.md | `#openedAt` 未声明 | 补字段声明 |
| 237 | 09-垂直方向/AV-277-音视频场景专项.md | 非 async 方法内 `await tts(...)` | `onDanmaku` 加 `async` |
| 238 | 09-垂直方向/AV-317-音视频平台专项.md | `.catch(e => ... await ...)` 回调非 async | 回调改 `async (e) =>` |
| 239 | 09-垂直方向/AV-328-音视频平台专项.md | `class LiveAd insertion {` 多了裸标识符 | 改 `class LiveAdInsertion {` |
| 240 | 09-垂直方向/XP-176-跨端容器推送通知.md | 类缺闭合 `}` | 补 `}` |
| 241 | 09-垂直方向/XP-212-Flutter-与原生通信.md | Dart/Kotlin 代码放在 `javascript` 围栏 | 围栏改 `dart` |
| 242 | 09-垂直方向/XP-265-跨端容器专项.md | 协议对象里 `data: {...}` 空展开 | 改 `data: { /* 预取数据 */ }` |
| 250 | 12-状态管理新范式/ZSM-439-...Server-Action-幂等客户端封装.md | `(opIds.get(key) ??= crypto.randomUUID())` 对调用结果赋值 | 改 `if (!opIds.has(key)) opIds.set(...)` |
| 251 | 12-状态管理新范式/ZSM-535-服务端数据与客户端状态的归一化建模.md | `create(() => normalize(await ...))` 回调非 async | 回调加 `async` |
| 252 | 12-状态管理新范式/ZSM-553-笔试手写状态录制回放器.md | `function export()` 用保留字作函数名 | 改 `exportSnapshot`，导出表 `export: exportSnapshot` |
| 253 | 12-状态管理新范式/ZSM-619-笔试手写状态热点交互的自动基准测试器.md | `function case()` 用保留字作函数名 | 改 `addCase`，导出表 `case: addCase` |
| 255 | 12-状态管理新范式/ZSM-635-useInfiniteQuery的pages游标与方向语义.md | 顶层 JSX `<div ... />`；非 async 函数内 `await`；`promise.resolve()` | JSX 行改注释示意；函数加 `async`；改 `Promise.resolve()` |
| 257 | 13-Rust系构建工具/RBL-422-笔试手写-错误码-注册表与查找.md | `function throw()` 用保留字作函数名 | 改 `raise`，导出表 `throw: raise` |
| 258 | 13-Rust系构建工具/RBL-458-...构建系统的-Trends-看板聚合.md | `const weekly` 重复声明（Map 与结果同块） | 结果变量改 `weeklyPoints` |
| 259 | 13-Rust系构建工具/RBL-501-napi-rs的线程边界与JS-Rust通信.md | Rust（napi-rs）代码放在 `javascript` 围栏 | 围栏改 `rust` |
| 260 | 13-Rust系构建工具/RBL-560-构建器的rayon并行模型.md | Rust 伪代码放在 `javascript` 围栏 | 围栏改 `rust` |
| 262 | 13-Rust系构建工具/RBL-799-构建器对构建缓存的分层存储策略.md | `#pending` 未声明 | 补字段声明 |
| 263 | 14-全栈元框架/MFW-361-...结构化并发-与-请求-预算执行.md | 模板串起反引号收单引号 `\`/api/price/${id}'` | 收尾改反引号 |
| 265 | 14-全栈元框架/MFW-401-笔试手写-revalidateTag-批量失效调度器.md | 箭头体 `=> ...` 内联占位 | `x.tag` 实现 + entry 存 `tag` |
| 266 | 14-全栈元框架/MFW-404-笔试手写-SWR-响应头决策器.md | 残留文本 `CL removed`；`case 'api":` 引号不配对 | 删残留行；改 `case 'api':` |
| 267 | 14-全栈元框架/MFW-408-...Server-Action-限流-鉴权-装饰器.md | 参数解构少 `}`；`trace.start(..., { name: spec.name)` 少 `}`；`rate.user(user.id, opts.t0k), { {` 乱码 | 三行逐一补正（`opts.token`、`{ cap, per }`） |
| 268 | 14-全栈元框架/MFW-409-笔试手写-流式渲染-deadline-守护器.md | `Object.entries(segments))` 多 `)`；`AbortSignal.any([... ))))` 少 `]` 多 `)`；`isCore` 与解构名 `core` 不符 | 修括号 + 统一 `core` |
| 269 | 14-全栈元框架/MFW-410-笔试手写-中间件-IP-User-双维限流器.md | `check(\`ip:${...}, {...})` 引号错位；`for (const [wl of ...)` 少 `]`；`function 429(r)` 数字函数名 | 修引号、改 `for (const wl of ...)`、函数改 `res429` |
| 270 | 14-全栈元框架/MFW-411-笔试手写-页面退役-410-中间件.md | `export function retire MW(` 多余标识符 | 改 `retireMW(` |
| 271 | 14-全栈元框架/MFW-412-笔试手写-预览分支-脱敏-执行器.md | 对象内联 `...` 占位 | 改 `/* ... */` |
| 272 | 14-全栈元框架/MFW-413-...实验分桶器（sticky-与-SRM-自检）.md | 模板串引号错位；`if (p * 100 < acc)` 变量名错；`for (each exp)` 伪代码 | 修引号；`p`→`h`；改 `for (const name of Object.keys(reg))` |
| 273 | 14-全栈元框架/MFW-415-笔试手写-SSO-Token-中转站-端点.md | `audit.alert('code-replay', { code: mask(code));` 少 `}` | 补 `}` |
| 274 | 14-全栈元框架/MFW-416-笔试手写-最小-SSR-服务器....md | 参数解构嵌套 `{ routes, ..., pub, { ttlMs } = {}` | 改扁平 `{ routes, renderApp, pub, ttlMs = 3000 } = {}` |
| 275 | 14-全栈元框架/MFW-418-笔试手写-迷你数据层-预取注入复水.md | `ensure(key, {, { force }` 乱码；`.then(f), g))` 逗号错位；`inflint` 拼错 | 修参数、逗号移入 `then(f, g)`、改 `inflight` |

## 豁免

| # | 文件 | 理由 |
|---|---|---|
| 184 | 23-NodeJS专题/07-笔试手写题/NODE-808-...SSR流式渲染的shell分离.md | JSX（`<App />`）片段 |
| 187 | 01-语言与基础/JS-064-ESM-的-import-export-有哪些语.md | 同一围栏内 utils.js + main.js 两文件示例，`Logger` 重复属必然 |
| 188 | 01-语言与基础/JS-065-CommonJS-与-ESM-的核心区别.md | CJS / ESM 两份对照文件合并，`count` 重复属必然 |
| 191 | 02-框架与业务/MP-018-globalData---mobxminipro.md | store 模块 + 组件两文件示例合并，`store` 重复属必然 |
| 194 | 02-框架与业务/R19-399-并发渲染边界-测试并发行为.md | React 测试片段含 JSX（`render(<Search />)`） |
| 204 | 03-场景实战/SCN-846-笔试题-实现直达卡新鲜度与降级.md | 后半段为 JSX 组件片段 |
| 205 | 04-工程化与构建/BLD-025-treeshaking-的原理是什么为什么必须基.md | utils.js 导出 + index.js 导入两文件合并，`deepClone` 重复属必然 |
| 207 | 04-工程化与构建/BLD-227-图片资源的构建处理（格式响应式sprite）怎么做的.md | JSX + vite 配置混合示意（`${logo@2x.avif}` 为占位伪代码） |
| 213 | 05-性能与安全/OPT-171-移动端长列表--筛选--排序组合场景怎么优化.md | 后半段为 JSX（`<VirtualList ... />`） |
| 217 | 05-性能与安全/PER-520-前端如何做组件级性能测试-页面级.md | JSX（`<Profiler>`）组件片段 |
| 243 | 12-状态管理新范式/ZSM-101-SWR是什么和TanStack-Query.md | JSX 返回（`<Spinner/>`） |
| 244 | 12-状态管理新范式/ZSM-107-SWR的错误处理与重试.md | JSX 返回（`<StaleBanner/>`） |
| 245 | 12-状态管理新范式/ZSM-108-SWR怎么和Zustand配.md | JSX 返回（`<List/>`） |
| 246 | 12-状态管理新范式/ZSM-112-SWR的useSWRSubscription.md | JSX 返回（`<Messages/>`） |
| 247 | 12-状态管理新范式/ZSM-157-Jotai的loadable和a.md | JSX 返回（`<Spinner/>`） |
| 248 | 12-状态管理新范式/ZSM-167-状态层的测试策略.md | JSX 测试渲染（`render(<GoodsList/>)`） |
| 249 | 12-状态管理新范式/ZSM-192-笔试手写useTransient.md | JSX 返回（`<div ref=... />`） |
| 256 | 12-状态管理新范式/ZSM-674-XState与React的接线细节.md | JSX 返回（`<Editor />`） |
| 261 | 13-Rust系构建工具/RBL-677-构建器与Monorepo共享构建基础设施.md | 配置包（`export const presets`）+ 使用方（`import { presets }`）两文件合并 |
