# R9 修复记录

## g023（17 条）

### 已修

| # | 卡片 | 改动要点 |
|---|---|---|
| 1 | MFW-110 | 用例 entries 由完整路径 `['/products/p1','/products/p2']` 改为参数值 `['p1','p2']`，与 `expandStatic` 的段级替换一致，展开结果为 `/products/p1`、`/products/p2`。 |
| 2 | MFW-123 | 静态分支不再直接写 `outDir/index.html`，改为 `fillPath(page.path ?? '/', {})` 计算 url 后按 `/`→`index.html`、其他→`<path>/index.html` 输出，并补 `mkdir`（与动态分支一致），`/about` 不再覆盖首页。 |
| 3 | MFW-140 | 断言用例改为 `base({ nextUrl: 'https://x.com/products?page=2' })`：原用例无 formData 且 currentUrl===nextUrl，会先被「无效导航」拦成 false；改成跨 URL 导航后走默认分支得到 true，断言成立。 |
| 4 | MFW-128 | `useLoaderData<typeof import('./product').loader>()` → `useLoaderData<typeof loader>()`（同文件内直接引用 loader，避免拿到函数类型导致解构报错）。 |
| 5 | MFW-147 | 端点改为 `fn.validator((body as { input: unknown }).input)`，与客户端 `JSON.stringify({ input })` 的信封格式对齐，validator 校验的是入参而非信封。 |
| 6 | MFW-153 | `passthrough` 不再返回空 200，改为复制请求头、追加 `x-served-region` 后 `fetch(new Request(req, { headers }))` 转发到源站（真正「继续」），函数返回类型改为 `Promise<Response>`。 |
| 7 | MFW-153 | 决策缓存 key 由 `country|pathname.startsWith('/products')` 改为 `country|完整 pathname`，避免 `/products/b` 命中 `/products/a` 的完整重定向目标；country 提到缓存查询前计算。 |
| 8 | MFW-158 | 运行阶段补 `RUN apk add --no-cache tini`（node:20-alpine 不自带 tini），注释同步说明。 |
| 9 | MFW-158 | 启动补丁 `require('./server.js')`（自引用）改为独立自定义入口 `start.js`：`next({dev:false,dir})` + `app.prepare()` + `http.createServer(handle)`，SIGTERM 内 `server.close()` 排空；Dockerfile 相应 `COPY start.js`、`CMD ["node","start.js"]`。 |
| 10 | MFW-166 | `finally` 改为无条件 `this.probing = false`（原来以 `state === 'HALF_OPEN'` 为条件，成功已 CLOSED / 失败已 OPEN，该条件永不成立导致探测门禁永久卡死、再也无法恢复）。 |
| 11 | MFW-191 | 校验前先取 `expected = process.env.REVALIDATE_SECRET`，为空直接 403，消除「未配置 secret 时 `'' === ''` 通过、端点对公网敞开」的绕过。 |
| 12 | MFW-197 | 正则改为同时匹配开/闭标签 `/<astro-island\b([^>]*)>\|<\/astro-island>/g`，遇 `</astro-island>` 深度递减；`nested` 改为「入栈前 depth > 0」判定（自闭合内层也正确），且深度计数移到 url 校验之前，缺 component-url 的岛不会破坏配对。 |
| 13 | MFW-198 | `v instanceof Node` → `typeof Node !== 'undefined' && v instanceof Node`，SSR 环境无 `Node` 全局时不再 ReferenceError。 |
| 14 | MFW-417 | `await m.load?.().catch(...)` → `m.route.load ? await m.route.load().catch(() => errComp) : undefined`（`match()` 返回 `{route,params}`，load 在 route 上；无 load 时给出 undefined 而不炸）。 |
| 15 | MFW-499 | 统一 `render(pathname)` 契约为 `Promise<{ html, segments? }>`（块首注释写明）：static/isr 取 `.html`；stream 改为 `ReadableStream` 逐段 `enqueue`（壳先 flush，段 promise 已并发启动、按序 await 保序），不再攒整串后一次性返回。 |
| 16 | MFW-509 | 队列 worker 不再进程内直调 `revalidatePath/revalidateTag`（无请求作用域会抛 static generation store missing），改为 POST 受保护的 `/api/revalidate` Route Handler 执行失效。 |
| 17 | MFW-519 | `res.headers.set` 改响应头 → 构造 `new Headers(req.headers)` 设 `x-tenant` 后 `NextResponse.next({ request: { headers } })`；同时去掉「rewrite 到同一 URL」的空操作。 |

### 驳回

| # | 卡片 | 理由 |
|---|---|---|
| — | — | 无（17 条全部核实成立） |

> 幂等复核（本轮）：随机抽查 MFW-110 / 123 / 140 / 166 / 417 / 499 / 519 七张卡片，改动均已落盘，与上表一致，无回退。

## g024（12 条）

### 新修

| # | 卡片 | 改动要点 |
|---|---|---|
| 1 | MFW-579 | 「答」第 1 条原写「server action 返回 Flight patch——新 items 直接进组件树（无需 client 状态管理）」，与下方示例自己用 `useState(prev => [...prev, ...more.items])` 追加矛盾。改为「action 返回**序列化数据**、不会把新节点补丁进现有树，client 侧仍需 `useState` 追加——示例即此形态；要让新节点直接进树需 route handler 返回 RSC payload 或嵌套 RSC」。同段代码注释 `// LoadMore：server action 返回 Flight patch` 一并改为「返回新一页数据，client 追加」。 |
| 2 | MFW-590 | 三处致命错：① `let listenerCb;` 声明在 `createInvalidationPipeline({...})` 之后，而 `listener.on` 在构造中同步回调赋值 → TDZ `ReferenceError`（已实测），声明前移到自测首行；② `onDeadLetter?.()` 引用的变量从未声明/注入，`?.` 挡不住未声明变量的 ReferenceError，补进函数参数解构；③ 重试循环 `attempt < 3` + `attempt < 2` 实际只退避 1s+2s=3s，与文案「1s/2s/4s」不符，改为 `attempt <= 3` + `attempt < 3`（1 次 + 重试 3 次，共 7s），并补 `sleep` 局部定义（自测引用了函数内局部同名变量，实际未定义）。顺带把「去重」用例移进 1s 窗口内（原写法先等 1500ms 再发第二次，早已出窗口，断言恒 false），并给死信块补断言（原 `deadCbCalled` 声明后未使用、无任何输出）。实跑 `true/true/true`。 |
| 3 | MFW-578 | 报告 #9 已把 `invalidate('user:u1')` 改为 `invalidate('user')`，级联确实触发，但注释期望值仍写 `cart:u1,user:u1`，实测输出 `cart:u1,user`（`'user'` 是集合 tag、自身不带 id 后缀）。补正注释，避免读者对不齐。实跑 `cart:u1,user` + 其余断言 `true/true/true/true`。 |
| 4 | MFW-570 | 报告 #6 指出的 `subs` 未暴露已修，但自测块引用 `sleep` 而 `sleep` 只是函数内部局部常量，示例直接 `ReferenceError: sleep is not defined`（实测）。在自测开头补 `const sleep = (ms) => new Promise(r => setTimeout(r, ms));`。实跑 `true/true/true`。 |

### 已存在

| # | 卡片 | 核实结论 |
|---|---|---|
| 1 | MFW-523 | 三处端点已统一为 `/_next/image?url=...&w=...&q=...`（正文、渲染注释、`fetch` 预热），无 `/next/image` 残留。 |
| 2 | MFW-546 | 跨文档过渡已改为 CSS `@view-transition { navigation: auto }` 声明 + 浏览器接管，并注明「同源场景也不用 JS 包 startViewTransition（跳转会先卸载旧页，捕不到新快照）」，`startViewTransition` 写法规避。 |
| 3 | MFW-549 | 已改 `import { http, HttpResponse } from 'msw'` + `server.use(http.get('/api/products/:id', () => HttpResponse.json(mockProduct)))`，`rest` 无残留。 |
| 4 | MFW-561 | 已改 `const sharedBaselineKB = profile.at(-1).firstLoadKB;`，并加注「`profile[0] - profile.at(-1)` 只是路由专属体积的跨度」。 |
| 5 | MFW-563 | 标题与正文统一为「最后**发起**（导航序号）优先」，并明确「不是『最后到达』」，命名与语义已一致。 |
| 6 | MFW-575 | 国家头已改 `x-vercel-ip-country`、删掉 `req.cf` 取值；`regions: ["iad1"]` 已注明属 `vercel.json`、不是 `next.config` 配置项。 |
| 7 | MFW-576 | 已改为「Next 13 fetch 默认缓存 → **15** 起默认不缓存（14 仍是 force-cache，翻转是 15 的 breaking change）」，14 已删。 |
| 8 | MFW-585 | 末段期望值已改为 `r[0].gainMs === 600`（a/b/c/big 首尾相接并入同一串行段，sum 1400 − max 800）与 `r[1].gainMs === 400`（big 内 x→y），注释同步说明。实跑七个断言全 `true`。 |

### 驳回

| # | 卡片 | 理由 |
|---|---|---|
| — | — | 无（12 条均核实成立，无驳回） |
