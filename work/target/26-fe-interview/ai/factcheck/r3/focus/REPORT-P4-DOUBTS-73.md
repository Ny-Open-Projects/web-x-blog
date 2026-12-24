# REPORT-P4-DOUBTS-73：P4 存疑逐条裁决 第六十五批（g150）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g150 共 **8 条**存疑条目：前 7 条各指向 1 张卡（NODE-070、NODE-068、NODE-485、NODE-400、NODE-050、NODE-120+NODE-347、NODE-077），第 8 条为**题面级**条目（文件名含破折号 22 张 + 跨卡引用悬空 13 处），指向本组 45 张卡的集合。
- 卡文件分布：`23-NodeJS专题/`（02-运行时与核心机制、03-Web服务与协议、04-数据存储与缓存、05-消息队列与分布式、06-工程化运维与部署）；组文件 `groups/g150.txt` 共 45 张卡。
- 逐条读卡裁决：**修复 6 张**（NODE-070、NODE-077、NODE-120、NODE-347、NODE-400、NODE-485）；**不改维持 2 张**（NODE-068、NODE-050）；**台账滞后 0 条**（涉及的 8 个卡号全部实读存在）。
- 题面级条目在本批范围内的落地：对 g150 组 45 张卡做了一次全量「跨卡编号引用」扫描（正则 `[A-Z]{2,6}-\d{2,4}` 对现存题库文件名求差集），确认**本批仅 3 处悬空引用**，已随修复一并处理（NODE-400、NODE-694、NODE-717）；台账所说的其余悬空引用（`SCN-OPS-245`、`SCN-FIN-688` 等）不在本批卡片内，不属本 worker 可改范围，留给对应批次。
- 「文件名含破折号 22 张」属**改名类润色**：改文件名必须同步更新 `groups/g150.txt` 等组清单，而组清单是本 worker 明确禁止修改的公共文件 → 本批不做，另在 §3 说明。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg150.mjs`：JS 块用 AsyncFunction 注入 stub，TS 块用 `esbuild.transformSync`），覆盖本批全部 8 张改动卡，`ALL OK`。

## 2. 修复清单（6 张台账相关 + 2 张题面级悬空引用）

| 卡片 | 修复点 |
|---|---|
| NODE-070 | 答句协议明确「客户端切片并发 **PUT** /upload/chunk（**每片带 index 与 hash**）」，代码却是 `router.post` 且**只校验整体 hash**：分片在传输途中损坏/串片要到合并阶段才被发现，重传粒度被迫退化为整文件 → ① 路由改为 `PUT`（与答句协议一致）；② 分片请求头 `x-chunk-hash` 必填（sha256 十六进制校验），落盘时边收边算分片 hash，不匹配则删除该脏分片并 `422` 让客户端**只重传这一片**；③ 整体 hash 校验保留在合并阶段（双层校验：分片级 + 整体级） |
| NODE-120 | SSE 的清理挂在 `req.on('close')` 上：`req` 的 `close` 在部分 Node 版本上**请求体读完即触发**，会把正常的长连接误清（订阅被退订、心跳被清），老版本行为未逐版本验证 → 改挂 `res.on('close')`（客户端断开/响应结束才触发），并在答句里同步写明「用 res 而非 req」及其原因 |
| NODE-347 | 同 NODE-120：`req.on('close')` → `res.on('close')`，答句「生命周期」条目同步改为「监听 res close」并说明原因 |
| NODE-485 | `findPayableByUser(uid, cursor)` 收了 `cursor` 却**没传进 SQL**（只传 `[uid]`，`cursorSql` 是示意常量）：cursor 分页协议形同虚设，翻页永远返回第一页，与答句「分页/排序协议统一（NODE-400 cursor）」矛盾 → 实现真正的游标查询：有 cursor 时 SQL 带 `(created_at, id) < ($2, $3)` 且参数顺序与占位符一一对应，无 cursor 时只带 `uid`；补充 `Cursor` 类型（排序值 + id tiebreaker）与 `PAGE_SIZE` 常量 |
| NODE-400 | `list({ filter, cursor, limit })` 解构出 `filter` 后**完全没用**，过滤协议只写在答句里：调用方传了筛选条件也会返回全量数据（正确性 bug），且答句要求的「白名单可过滤字段防拖库」没有落点 → 新增 `buildFilter`：`FILTERABLE` 白名单（字段 + 运算符）过滤，**白名单外字段与未知运算符直接忽略**（防任意列查询拖库），所有值一律走 `$n` 占位符、`in` 展开为占位符列表；`list` 把过滤条件与游标条件合并进 `where`，并保证 SQL 占位符与 `params` 顺序严格一一对应 |
| NODE-077 | 答句的「处置梯度：限流（429）→ 人机验证 → 临时封禁」在代码里**没有 429 这一档**（中间件只出 401 验证码与 403 封禁），读者按答句找不到对应实现 → 答句改为分层口径：纯限流（429 + Retry-After）由网关/前置限流层承担，应用层风控按「人机验证 → 临时封禁（带 TTL 自动解除）→ 永久封禁 + 审计」逐级升级，与代码实现一致 |
| NODE-400（题面级） | 悬空跨卡引用 `ARC-383`（该卡只存在于 `_archive-20261123`，现行题库已无）→ 去掉死编号、保留技术语义：「前端筛选竞态防护（AbortController 取消上一次请求）」 |
| NODE-694（题面级） | 悬空跨卡引用 `OPS-245`（`SCN-OPS-245` 全文不存在）→ 改为「兼容期双版本——变更通知 ack」 |
| NODE-717（题面级） | 悬空跨卡引用 `SCN-885` ×2（不存在）→ 改为「影子隔离语义」「发布门禁语义」，保留原意 |

## 3. 不改 / 台账滞后 / 超出范围（2 条 + 2 项）

| 卡片 | 裁决 |
|---|---|
| NODE-068 | **不改维持**：台账指出「答句写的顺序是「requestId → 限流 → 日志 → 鉴权 → 路由（聚合）→ 错误兜底」；按 Koa 的洋葱模型，错误兜底要放在最外层才接得住异常，代码已按后者调整」。经读卡确认：**当前答句已是修正后的口径**——「中间件顺序即架构（Koa 洋葱模型）：`traceId → 错误兜底 → 限流 → 访问日志 → 鉴权 → 路由（聚合）`。错误兜底必须最靠外才接得住后面所有中间件的异常」，且代码 `compose([trace(), errorHandler, rateLimit(), accessLog(), auth(), cacheAndAggregate])` 与之一致（`errorHandler` 位于其后所有中间件外层，`catch` 住异常并统一回包）。答文与代码自洽，无缺陷可修，维持。 |
| NODE-050 | **不改维持**：台账指出「第二个块是 ESM 写法的 TS（import 加顶层 await），实跑器报 `createTRPCProxyClient is not defined`；@trpc/client 11.37.2 里它仍是 `createTRPCClient` 的别名，写法成立」。经核对该报错来自**实跑器未注入该导出**，而非卡片写法错误：`createTRPCProxyClient` 在 @trpc/client v11 中仍是 `createTRPCClient` 的别名导出，卡片代码写法成立；卡片的服务端块（`initTRPC.create()` + `.input(zod)` + `export type AppRouter`）与答句「不需要 schema、不需要 codegen、类型即实现」完全一致，无缺陷可修，维持。 |
| 题面级：文件名含破折号 22 张 | **超出本批可改范围**：改名必然要同步更新 `groups/g150.txt` 等组清单（组清单是本 worker 铁律禁止修改的公共文件），且会与其它批次/主会话的收口动作冲突 → 本批不动，另由主会话统一决策。 |
| 题面级：跨卡引用悬空（其余） | 台账所述 13 处中的其余条目（`SCN-OPS-245`、`SCN-FIN-688` 等）不在 g150 的 45 张卡内，属其它批次卡片，本 worker 不可越界修改；本批内 3 处已修复（见 §2）。 |

> 台账滞后：0 条（涉及的 8 个卡号全部实读存在）。

## 4. 验证与提交

- **局部语法校验**：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g150.txt` → `touched 8 blocks 8 fails 0`。
- **实抽代码冒烟**：`NODE_OPTIONS= node /tmp/tg150.mjs` → `ALL OK (8 cards)`。从卡片代码块实抽执行，覆盖本批全部 8 张改动卡，逐卡断言要点：
  - NODE-070 分片路由为 PUT、正确 hash 落盘成功且内容一致、hash 不匹配时 422 并删除脏分片、缺 hash 时 400；
  - NODE-077 低频放行、中频 401 + `NEED_CAPTCHA`、高频 403 + 写入 `block:ip:*` 带 TTL 封禁键、已在黑名单直接 403、验证码通过放行；
  - NODE-120 SSE 响应头（text/event-stream / x-accel-buffering: no）正确、已订阅事件、已注册心跳、res `close` 后退订并清心跳；
  - NODE-347 SSE 续传去重（只下发 id > Last-Event-ID 的事件）、res `close` 后退订并清心跳；
  - NODE-485 无 cursor 时 SQL 不含游标条件且参数仅 uid、带 cursor 时 SQL 含 `(created_at, id) < ($2, $3)` 且参数顺序一致、markPaid 走主库且带状态条件更新；
  - NODE-400 结构化过滤进 WHERE 且值全走占位符（`status = $1` / `price >= $2` / 游标 `$3,$4`）、白名单外字段被忽略、`in` 展开为 `$1, $2`、无过滤无游标时为恒真占位条件且参数为空；
  - NODE-694 `/v1`、`/v2` 双版本挂载、deprecated 中间件带 `Deprecation`/`Sunset` 头并统计旧版本调用；
  - NODE-717 普通请求走主表/主队列、压测标记（`x-loadtest`）请求走影子表/影子队列。
- 本批仅改动 g150 分配批次内的 8 张卡片文件，未触碰台账、组清单、其它批次卡片、其它编号报告与公共脚本。
- 未执行任何 git 写操作（`git add/commit/push/checkout/reset`），提交由主会话「前端1」统一串行完成。
