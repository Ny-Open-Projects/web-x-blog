# 语法候选分诊 D（cand-3）

> 扫描输入：`ai/factcheck/r3/cand-3`（83 条）。逐条打开卡片定位失败代码块，`node --check` 复验通过后才计入「已修」。
> 结论：真错已修 54 / 豁免 29。

## 已修

| # | 文件 | 原问题 | 改法 |
|---|---|---|---|
| 276 | 14-全栈元框架/MFW-419 | `preempts Lowest(priority < level)` 标识符断词 | `preemptLowest(priority < level)` |
| 277 | 14-全栈元框架/MFW-420 | 参数表多嵌一层 `{ store, renderOne, { conc… } }`；`thisModule.(key)` 非法成员访问 | 平铺为 `conc = 3, failCap = 3`；`thisModule.(key)` → `invalidate(key)` |
| 278 | 14-全栈元框架/MFW-421 | `encryptAE SG(` 断词 | `encryptAES(payload, unwrap(dk))` |
| 279 | 14-全栈元框架/MFW-422 | `pausedUntil.get(domain) ?? 0))` 括号错位 | `Date.now() < (pausedUntil.get(domain) ?? 0)` |
| 280 | 14-全栈元框架/MFW-424 | 参数表 `{,`；模板串少闭合反引号；`varyed` 拼错；`addVary(...)))` 多右括号 | 依次修为 `{ salt = 's1' } = {}`、补反引号、`varied`、去掉多余 `)` |
| 281 | 14-全栈元框架/MFW-426 | `deny (401Challenge())` 标识符以数字开头 | `deny (401)` |
| 282 | 14-全栈元框架/MFW-427 | `export function pr ueMatrix/combo = (matrix, blue)` 函数名被破坏 | `export function pruneMatrix (matrix, blue)` |
| 283 | 14-全栈元框架/MFW-428 | `line.startsWith('[{"")` 字符串缺闭合引号 | `line.startsWith('[{"')` |
| 284 | 14-全栈元框架/MFW-430 | `for (const [route, bp1) of Object.entries(blueprint))`；`Math.round(...)))` | `[route, bp1]`、`Object.entries(bp)`、去掉多余 `)` |
| 285 | 14-全栈元框架/MFW-432 | `await store.setC AS(` 断词 + 未定义 `store` | `await kv.setCAS(` |
| 287 | 14-全栈元框架/MFW-436 | `fialAll (/\\b\\w+\\.…/`：函数名错、正则被写成双反斜杠、结尾用 `)` 收对象 | 改为 `[...fn.body.matchAll(/\b\w+\.…\(/g)]`（单反斜杠），收尾改 `…test(fn.head) })` |
| 288 | 14-全栈元框架/MFW-437 | 实参里裸写 `by:`、`groupBy (target)  → multiSource warn` 散文箭头、`map (verify → {…})`、return 对象缺 `}` | 改为选项对象 `{ by: (a,b) => … }`、`groupBy(out, e => e.to)`、`map((e) => verify(e)) }` |
| 289 | 14-全栈元框架/MFW-438 | 对象字面量里写 `function checkIn(inst, ctx)`；`discardCount++` 未声明 | 改为方法简写 `checkIn(inst, ctx) {`；`discarded++` |
| 290 | 14-全栈元框架/MFW-439 | `> 1MB`（非法数值标识符）、`enter LimpMode(` | `> 1024 * 1024`、`enterLimpMode(key)` |
| 291 | 14-全栈元框架/MFW-441 | `metrics.inc('req.budget_hit', { route }));` 多一个 `)` | 去掉多余 `)` |
| 292 | 14-全栈元框架/MFW-442 | `seoKeys(a.html) deepEq? SEO_KEYS (b.html)` 语序错、`exjsonLd`、`tableOf (rows))` | `deepEq(seoKeys(a.html), SEO_KEYS (b.html))`、`extractJsonLd(b)`、去掉多余 `)` |
| 293 | 14-全栈元框架/MFW-443 | `.then(r => r?.json()))` 多一个 `)` | 去掉多余 `)` |
| 294 | 14-全栈元框架/MFW-444 | `resType: t, op: d.op }})`；`now2`/`now` 不一致；`users Affected` 键含空格 | `resType: d.resType … })`、统一 `now`/`next2`、`usersAffected` |
| 295 | 14-全栈元框架/MFW-445 | `.each(x => errs.push({…})))` 多一个 `)` | 去掉多余 `)` |
| 296 | 14-全栈元框架/MFW-446 | `scope.has(c))))`（数组无 has、多右括号）、`['remove routes', ...]` 占位元素、`grepZero(…))` | `scope.includes(c))`、删占位 `...`、去掉多余 `)` |
| 297 | 14-全栈元框架/MFW-448 | `mapsAt: privateLoc )` 用 `)` 收对象 | `}` |
| 298 | 14-全栈元框架/MFW-450 | `push(a ?? b), e)` 括号错位；`sort(out, by: n)`、`tableOf(out))` | `(a ?? b).push(e)`；`sort(out, { by: n })`、去掉多余 `)` |
| 299 | 14-全栈元框架/MFW-451 | 参数表 `sitemap) {` 未闭合 `}`；`[...declited]` 拼错 | `sitemap }) {`、`[...declared]` |
| 300 | 14-全栈元框架/MFW-452 | `oldAccept = true) } = {}` 括号错位；`verifyOld (o) (dual read)` 散文括号 | 修为 `{ pct, oldAccept = true } = {}`、尾巴改注释 |
| 301 | 14-全栈元框架/MFW-454 | `perfSnap vs (table)`；`...// 每问 …` 把展开符当注释 | `perfSnapVs (table)`；删除行首 `...` |
| 302 | 14-全栈元框架/MFW-455 | `map(([v, h) => [`、模板串 `` `/api/${v}${p}' `` 引号反了、`}]))))` 多一个 `)` | `([v, h]) => [`、补反引号、`}])))` |
| 303 | 14-全栈元框架/MFW-456 | `issues.push({…}))`、`.map((c) => derive(…))) }` 各多一个 `)` | 各去掉一个 `)` |
| 305 | 14-全栈元框架/MFW-519 | 非 async 的 `middleware` 里 `await KV.get` | `export async function middleware(req)` |
| 307 | 14-全栈元框架/MFW-534 | 同一围栏里三段不同文件都 `export const loader`（重复声明） | 按文件拆成 3 个围栏（内容未改） |
| 310 | 14-全栈元框架/MFW-550 | 同一围栏里两处 `export async function GET` | 按「聚合 / 协议适配 / 安全边界」拆成 3 个围栏 |
| 314 | 14-全栈元框架/MFW-595 | `pages.map(p => ({ … await … }))` 非 async 回调里 await | `await Promise.all(pages.map(async p => …))` |
| 317 | 16-自动化测试/TST-050 | 同围栏先定义 `createStubClock` 后又 `import` 同名（重复声明） | 模块与测试拆成 2 个围栏 |
| 321 | 16-自动化测试/TST-104 | `(window as any)` TS 断言 | 围栏 `javascript` → `typescript` |
| 323 | 16-自动化测试/TST-113 | `(window as any)` TS 断言 | 围栏 `javascript` → `typescript` |
| 333 | 21-数字孪生专题/VIZ-328 | 非 async 的 `setTimeout(() => { … await this.acquire() })` | 回调改 `async () =>` |
| 335 | 22-Agent前端专题/AGT-044 | `parseSSE(res.body!)` TS 非空断言 | 去掉 `!` |
| 336 | 22-Agent前端专题/AGT-432 | `pool(added, 5, c => upsert({ … await embed … }))` 非 async 回调 | 回调改 `async c =>` |
| 337 | 22-Agent前端专题/AGT-450 | 非 async 的 `costReport` 里 `await prevDay` | `async function costReport` |
| 338 | 22-Agent前端专题/AGT-470 | 解构键 `x-timestamp: ts`、`x-nonce: nonce` 非法 | 键加引号 `'x-timestamp': ts`、`'x-nonce': nonce` |
| 339 | 22-Agent前端专题/AGT-489 | 嵌套三元缺最后一支（`? {…} : gaps.length ? {…}` 无 `: e`） | 补 `: null` |
| 342 | 22-Agent前端专题/AIC-246 | TS 参数/返回类型 `(task: Task): Model`，尾部孤立 `r` | 围栏改 `typescript`，删掉游离 `r` |
| 343 | 22-Agent前端专题/AIC-563 | `new Map<string, number>()` TS 泛型 | 围栏改 `typescript` |
| 345 | 23-NodeJS专题/NODE-202 | 同一围栏 ESM/CJS 两文件，`version` 重复声明 | 拆成 2 个围栏 |
| 346 | 23-NodeJS专题/NODE-213 | `lines.pop()!` TS 非空断言 | 去掉 `!` |
| 347 | 23-NodeJS专题/NODE-215 | `constructor(private insertBatch)` TS 参数属性 | 围栏改 `typescript` |
| 349 | 23-NodeJS专题/NODE-219 | `lines.pop()!` TS 非空断言 | 去掉 `!` |
| 352 | 23-NodeJS专题/NODE-296 | 装饰器 `@traced(...)` | 围栏改 `typescript` |
| 353 | 23-NodeJS专题/NODE-550 | `db.tx(t => { await t.query … })` 非 async 回调 | 回调改 `async t =>` |
| 354 | 23-NodeJS专题/NODE-671 | JS 块里裸写 shell 命令 `kubectl exec …` | 改为注释行 |
| 357 | 23-NodeJS专题/NODE-183 | `limiter.schedule(() => … await oss.getStream …)` | 回调改 `async () =>` |
| 359 | 23-NodeJS专题/NODE-294 | `app.use((ctx, next) => { await next() })` 非 async 回调 | 回调改 `async (ctx, next) =>` |
| 363 | 23-NodeJS专题/NODE-752 | 非 async 的 `verifySignature` 里 `await redis.set` | `async function verifySignature` |
| 365 | 23-NodeJS专题/NODE-862 | `constructor({ fast: { max: 20 } })` 解构目标非法 | `{ fast: { max: fastMax = 20 }, slow: { max: slowMax = 5 } }` |
| 366 | 23-NodeJS专题/NODE-882 | 散文箭头 `traceWatermark(fileWatermarkText) → operator;` | 改为注释行 |

## 豁免

| # | 文件 | 理由 |
|---|---|---|
| 304 | 14-全栈元框架/MFW-505 | JSX 片段（`renderToPipeableStream(<App />)`），代码本身正确 |
| 306 | 14-全栈元框架/MFW-523 | JSX 片段（`<Image … />` 组件返回值） |
| 308 | 14-全栈元框架/MFW-543 | JSX 片段（`<Link … />` 策略矩阵） |
| 309 | 14-全栈元框架/MFW-548 | 尾部为 `<link rel="alternate" …>` JSX/HTML 片段 |
| 311 | 14-全栈元框架/MFW-552 | `invalidate({ changed: '…', ... })` 用 `...` 表示省略字段，属占位 |
| 312 | 14-全栈元框架/MFW-556 | JSX 片段（`<Link href="/products">`）与 JS 混排 |
| 313 | 14-全栈元框架/MFW-583 | JSX 片段（`return variant === 'b' ? <NewCheckout /> : …`） |
| 315 | 14-全栈元框架/MFW-813 | JSX 片段（`return <List … />`） |
| 316 | 16-自动化测试/TST-011 | JSX 片段（`render(<OrderCard … />)`） |
| 318 | 16-自动化测试/TST-053 | JSX 片段（`render(<OrderButton … />)`） |
| 319 | 16-自动化测试/TST-056 | JSX 片段（`render(<ProductPage … />)`） |
| 320 | 16-自动化测试/TST-057 | JSX 片段（`render(<LoginPage />)`） |
| 322 | 16-自动化测试/TST-111 | JSX 片段（`render(<AddToCart … />)`） |
| 324 | 16-自动化测试/TST-120 | JSX 片段（`render(<Cart />)`） |
| 326 | 16-自动化测试/TST-168 | JSX 片段（`render(<GoodsList />)`） |
| 327 | 16-自动化测试/TST-177 | JSX 片段（`render(<TrendChart data={[…]} />)`） |
| 328 | 16-自动化测试/TST-178 | JSX 片段（`renderWithProviders(<Price … />)`） |
| 329 | 16-自动化测试/TST-189 | JSX 片段（`renderWithProviders(<CartPage />)`） |
| 330 | 16-自动化测试/TST-192 | JSX 片段（`render(<OrderCard … />)`） |
| 331 | 17-去框架化组件/WCN-433 | Web Component 方法体片段（`connectedCallback() { … }` 单独摘出，缺 class 外壳） |
| 332 | 17-去框架化组件/WCN-707 | `package.json`（JSON）与 JS 说明混排，无单一围栏语言可用 |
| 340 | 22-Agent前端专题/AIC-096 | 类片段：`#waitAndRetry` 方法体在省略部分（`#locks` 已声明） |
| 341 | 22-Agent前端专题/AIC-114 | 类片段：`#run` 方法体在省略部分 |
| 351 | 23-NodeJS专题/NODE-230 | 类片段：`#busy`/`#idle`/`#respawn` 等成员在省略部分 |
| 355 | 23-NodeJS专题/NODE-053 | JSX 片段（`renderToPipeableStream(<App … />)`） |
| 356 | 23-NodeJS专题/NODE-259 | `reply.raw.writeHead(200, { ... })` 用 `...` 表示省略响应头，属占位 |
| 358 | 23-NodeJS专题/NODE-054 | JSX 片段（`renderToPipeableStream(<App url={url} />)`） |
| 360 | 23-NodeJS专题/NODE-1003 | `SLA_DIMS` 各维 `{ check: '…', ... }` 用 `...` 省略 `level` 实现，属占位 |
| 364 | 23-NodeJS专题/NODE-756 | JSX 片段（`renderToPipeableStream(<App data={req.data} />)`） |
