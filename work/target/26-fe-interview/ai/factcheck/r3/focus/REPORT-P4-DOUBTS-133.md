# REPORT-P4-DOUBTS-133（g210）

## 范围与口径

- 批次：g210，45 张卡，全部位于 `23-NodeJS专题/`（`02-运行时与核心机制/` 19 张 + `03-Web服务与协议/` 26 张）。
- 台账条目：11 条（NODE-030 / NODE-325 / NODE-331 / NODE-203 / NODE-170 / NODE-128 / NODE-117 / NODE-313 / NODE-268 / NODE-570 + 题面两类 2 条）。
- 处置口径同前批：真缺陷（答文与代码不一致 / 缺实现 / 事实错误 / 安全缺口）→ 修复；示意简化且答文自洽 → 不改；台账结论被实测推翻 → 修并记录。
- 判定方式：45 张全读 + 批量实抽执行探测（`/tmp/probe210.mjs`：45 张全部可解析，32 张顶层可执行、13 张仅因外部依赖 `require`/`Injectable`/`AsyncLocalStorage` 未注入）；5 张 TS 块额外跑 `tsc --strict`（v4.2.4）；15 张改动卡写实抽冒烟 `/tmp/tg210.mjs`。

## 修复清单（15 张）

| 卡片 | 缺陷 | 修复 |
|---|---|---|
| NODE-056 | 流式 SSR 未处理 `onShellError`：shell 阶段出错时 `onShellReady` 永不调用，请求挂死 | 补 `onShellError` 返回 500 兜底页 |
| NODE-117 | `h2get` 不看 `:status`，404/503 的响应体也当成功 resolve | 监听 `response` 取 `:status`，非 2xx reject |
| NODE-128 | ① `isPrivate` 漏 `100.64.0.0/10`、`::ffff:127.0.0.1`（IPv4-mapped）、`::`；② 先 `dns.lookup` 再 `fetch` 是两次解析，存在 DNS rebinding 窗口（答文却宣称「解析后校验防 rebinding」） | 补齐网段；改用 `http/https.request` 的 `lookup` 钩子在建连这次解析上校验并直接采用同一 IP，消除 rebinding 窗口 |
| NODE-203 | ① `this.handle` 全类未定义（首条消息即 TypeError）；② 答文承诺「心跳判死」但代码无心跳；③ 连续失败 10 次后永久停连 | 补默认 `handle(msg)` 钩子；补 15s ping/pong 心跳（未回 pong 下一轮 close 判死，走 onclose 重连，onclose/onopen 正确清理定时器）；改为持续重连、退避上限 30s |
| NODE-258 | TS 块里 `User` / `OrderRepo` / `OrderDto` 三个类型从未定义（tsc 报 TS2304×3）；内联 `post(...)` 方法签名缺返回类型（TS7010） | 补最简领域类型声明；`post(...): void`。tsc 复验 0 错 |
| NODE-259 | Fastify SSE 直写 `reply.raw` 前未 `reply.hijack()`（Fastify 仍会尝试写回响应）；`reply.header('Content-Type')` 在 raw 直写路径不生效 → SSE 丢 `Content-Type` | 先 `reply.hijack()`，把 `Content-Type: text/event-stream` 写进 `raw.writeHead` |
| NODE-267 | TS 块 `getSession` / `tokenMgr` / `buildPermSnapshot` 未声明（tsc 报 TS2304×3） | 补 `declare` 外部依赖声明 + `interface User`，tsc 复验 0 错 |
| NODE-268 | 答文「超时后已到手的部分返回（部分成功语义）」与代码口径不符：代码是核心 slot 失败（含超时取消）就整体 throw，只有次要 slot 超时才降级占位 | 答文改为：已完成核心 slot 保留结果、未完成核心 slot 仍整体失败、未完成次要 slot 落 DEGRADED 占位 |
| NODE-271 | `req.abortSignal` 不是 Node API（实测 Node 22 `IncomingMessage` 无该属性，取到 `undefined`）→ `AbortSignal.any([... , undefined])` 每次请求直接 TypeError | 用 `AbortController` + `res.on('close')`（仅 `!res.writableEnded` 时 abort）构造取消信号 |
| NODE-307 | 批处理只把任务攒进数组：没有请求 id、没有 pending 表、`byId` 未定义，回传的 `{ id, result }[]` 无法分发（答文承诺「按 id 关联分发」）；空批也会 postMessage | 补 `seq` + `pending` Map + `id` 随任务 postMessage + `worker.onmessage` 按 id resolve；空批直接 return |
| NODE-325 | 答文「BullMQ repeatable（jobId 幂等）」与 BullMQ 文档不符：repeatable 去重靠 repeat 配置，`jobId` 不承担该职责（g209 的 NODE-287 已按此修正） | 答文改为「repeat 配置相同不会叠加，多实例安全；去重靠 repeat 配置、不靠 jobId」，并指向 NODE-287 |
| NODE-331 | ① `mq` 步骤未注册 `timeout` → `sleep(undefined)` 立即到点，race 直接放过（grace 期未等 gracefulStop 就去关 db）；② `close()` 卡死时 race 由 sleep 正常 resolve，超时被当成功不记失败；③ `sleep` 定时器在 `close()` 正常返回后不清 | 每步用独立 reject 超时（未注册 timeout 时默认 5000ms 兜底）、`finally` 清定时器；给 `mq` 注册 `timeout: 10_000` |
| NODE-398 | `endpoint.failCount` 从未自增/清零 → 退避档位永远第一档，连续失败熔断永不触发 | 失败 `failCount = (failCount ?? 0) + 1`；成功清零 |
| NODE-581 | BullMQ `queue.add` 用了 `idempotencyKey` 选项（BullMQ 不识别，静默忽略）→ 重复提交不去重，与答文「提交键防重复提交」矛盾 | 改为 `{ jobId: ctx.idem }` |
| NODE-313 | ① `isSubscribe`/`isUnsubscribe` 两个谓词从未定义（除非外部注入，直接 ReferenceError）；② 以 `ws.id` 为 Map 键，但 ws 连接对象没有 `id` → 所有连接共用 `undefined` 键，计数串线、`close` 时把全体计数一起删 | 用 tRPC WS 消息的 `method` 字段（`subscription` / `subscription.stop`）自解析；计数改为 `WeakMap<socket, number>` 按连接独立；wss 参数补类型（tsc 复验 0 错） |

## 台账逐条裁定

| 台账条目 | 裁定 |
|---|---|
| NODE-030（未改）装饰器语法 | **维持不改**：`experimentalDecorators` 开启后解析通过；tsc 仅剩 `@nestjs/common` 模块缺失（外部依赖），非卡片缺陷 |
| NODE-325（未改）BullMQ 表述 | **推翻「未改」→ 修**：见修复清单，与 g209 NODE-287 对齐 |
| NODE-331 超时语义 / 定时器 | **修**：见修复清单，另发现 `mq` 漏注册 timeout 导致 race 立刻放过的更严重问题 |
| NODE-203 handle / 心跳 / 10 次上限 | **修**：见修复清单（三项全修） |
| NODE-170 upstream.ok / 背压 / decode 收尾 | **不改（台账滞后）**：三点在当前卡片中均已具备——`if (!upstream.ok)` 分支返 502、`write()` 判返回值并 `await once('drain')`、循环后 `decoder.decode()` 冲尾并计费。复核时不改 |
| NODE-128（未改）rebinding / 网段 | **推翻「未改」→ 修**：见修复清单（补齐网段 + 建连 lookup 校验） |
| NODE-117 不看响应状态 | **修**：见修复清单 |
| NODE-313 isUnsubscribe / ws.id | **修**：见修复清单（改为解析 tRPC method + WeakMap） |
| NODE-268 超时部分成功语义 | **修答文**：见修复清单 |
| NODE-570（未改）`tokens.remove` 返回值传给 trackDelivery | **维持不改**：`tokens.remove` 是示意依赖，返回值口径由实现决定（可返回布尔/删除记录），埋点口径未明确前不改 |
| 题面：跨卡引用悬空 8 处（NODE-343→ARC-496×2、NODE-390→ARC-426、NODE-570→ARC-523、NODE-581→ARC-576/ARC-481、NODE-258→DP-204、NODE-299→ARC-272） | **不改**：逐一核对目标均在 `_archive-20261123/07-架构与设计/` 下（归档卡），按 `closure/DANGLING-RESOLUTION.md` 的 archived 类口径不改写正文引用 |
| 题面：含破折号 36 张 | **不改**：润色项，不在本批裁决范围 |

## 不改清单（30 张）

NODE-296 / NODE-323 / NODE-330 / NODE-332 / NODE-343 / NODE-390 / NODE-394 / NODE-454 / NODE-472 / NODE-537 / NODE-550 / NODE-570 / NODE-021 / NODE-022 / NODE-029 / NODE-030 / NODE-090 / NODE-112 / NODE-130 / NODE-147 / NODE-169 / NODE-170 / NODE-186 / NODE-214 / NODE-251 / NODE-252 / NODE-253 / NODE-254 / NODE-256 / NODE-299

复核备注（均判「示意简化、答文自洽」，不改）：
- NODE-394：`seen(evt.id)` 的「查重 + 标记」合并约定是外部桩的接口语义，未擅改。
- NODE-299：代码演示第①级兜底、②③④在答文与注释中说明，属分级示意。
- NODE-214：实测 `req.on('close')` 在客户端断开时确实触发（Node 22 验证），写法成立。
- 其余为纯口头概念卡或代码仅依赖外部桩（`redis`/`db`/`alarm` 等），逐张读后无口径冲突。

## 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g210.txt` → `touched 15 blocks 15 fails 0`
- TS 类型复验（`tsc --noEmit --strict --target es2020 --lib es2020,dom --experimentalDecorators`）：NODE-258 / NODE-267 / NODE-313 均 **0 错**；NODE-030 仅缺 `@nestjs/common` 模块（外部）；NODE-268 仅 TS 4.2 的 lib 无 `AbortSignal.any/timeout`（Node 22 运行时存在，非卡片缺陷）
- 实抽冒烟：`NODE_OPTIONS= node /tmp/tg210.mjs` → `ALL OK (15 cards)`
