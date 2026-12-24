# REPORT-P4-DOUBTS-74：P4 存疑逐条裁决 第七十四批（g151）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g151 共 **12 条**存疑行，对应 **11 张**卡片（NODE-1014 与 NODE-1026 合并为一行）；组文件 `groups/g151.txt` 共 45 张卡，全部在 `23-NodeJS专题/07-笔试手写题/`。
- 逐条读卡裁决：**修复 10 张**（NODE-1012、NODE-1006、NODE-1014、NODE-1026、NODE-1025、NODE-726、NODE-727、NODE-730、NODE-733、NODE-738）；**不改 1 张**（NODE-1017）；**题面级 1 条不改**（跨卡引用悬空）。
- 存疑焦点有三类：① 实现与需求/边界承诺不一致（缺 await、字段名错、审计缺失、审批未校验）；② 需求里点名但代码未实现的功能点；③ 跨卡引用编号问题。

## 2. 修复清单（10 张）

| 卡片 | 修复点 |
|---|---|
| NODE-1012 | 压测不通过时 `return proposeSlaChange(...)` **早退，跳过了 audit** —— 失败恰恰是最需要留痕的场景，这条最关键的审计记录凭空消失；且边界③明确要求审计。改为审计前移到分支之前，失败路径同样落审计（并把 `segments`/`measured` 一并记入） |
| NODE-1006 | `requireApprovals` 的返回值**从未被检查**：`approved=false` 时照样 `recordExemption`、照样 `audit({exempt:true})`、照样 `exemptionRate.track` —— 等于没审批就把应急降级的责任豁免掉，豁免率统计也失真。改为审批不通过即返回 `{exempt:false}`，不记录豁免、不计入豁免率，但**拒绝也留审计痕** |
| NODE-1014 | `improvements: improvementLoop(failures)` **没 await**，拿到的是 Promise 而非改进项数组；且 `improvementLoop`（NODE-1002 的 `slaImprovementLoop`）返回 `{ improvements, trend }`，字段名也对不上。改为 `const { improvements } = await improvementLoop(failures)` |
| NODE-1026 | 同 NODE-1014：`improvements` 缺 await + 字段名不匹配，改为 `await` 后取 `{ improvements }` |
| NODE-1025 | 需求②「superseded 降权（ENG-332）」在代码里**完全没有对应实现** —— 被新版本取代的旧 runbook 仍与最新版同权重竞争，过期结论可能被当成最新答案。补：`doc.superseded` 时分数乘 0.3 降权，并在结果里带出 `superseded` 标记 |
| NODE-726 | 需求①「水位遥测（using / waiting / acquired）」代码里只有 `leased` / `waiting` 两个内部计数，**没有任何上报语句**，遥测根本出不去。补 `report()` 方法与 `acquired` 累计计数，用 `telemetry.gauge` 上报 `pool.using` / `pool.waiting` / `pool.acquired`，在 acquire / release 两处调用 |
| NODE-727 | 边界②「序列化版本（L2 值 schema 变化——版本头）」代码未体现：`serialize` 只写值本身，L2 里存的是旧 schema 的值时会被当正常值反序列化使用。补 `SCHEMA_VERSION` 与带版本头的 `serialize`/`deserialize`（`{ v, data }`），读取时版本不匹配即视为未命中回源；无版本头的旧值仍可兼容读取 |
| NODE-730 | 评分点明写「测试意识（async 链传播用例）」，题卡代码里**没有测试**。补 `testContextPropagation`：验证请求域内深层取到 traceId、`await` 之后仍在同一域、两个并发请求互不串号、域外取不到（丢失哨兵覆盖） |
| NODE-733 | `cron('*/2s', …)` 不是标准 cron 表达式（标准为 5 段，或含秒的 6 段 `*/2 * * * * *`），取决于所用库的私有扩展，换库即失效。改为 6 段标准写法并注明末位为秒 |
| NODE-738 | 消费失败回补 Redis 后抛错 → MQ 重投若成功，Redis 已被回补 +1、DB 又真扣 -1，**Redis 比 DB 多 1**，只能靠对账兜底。补「作废标记」机制：落库失败回补时把订单标记为已作废，重投时识别为作废订单直接 ack、不再落库，从根上消除偏差（不凭空依赖对账） |

## 3. 不改清单（2 条）

| 卡片 | 裁决 |
|---|---|
| NODE-1017 | 存疑点为「`createTicket({ ...imp, due: imp.due, verify: imp.verify })` 里后两个字段与展开重复」。实读确认：`{ ...imp }` 已含 `due` / `verify`，后两个显式赋值是**同值重复**，不改变语义、也不产生边界错误，属冗余写法而非缺陷（工单字段名需与 `imp` 对齐，显式写出反而更利于阅读工单契约）→ 不改 |
| 题面（跨卡引用） | 存疑点为「跨卡引用 504 处、悬空 324 处（`SCN-联想-751`、`SCN-SLA-1005` 这类编号）；含破折号 45 张」。核查：`SCN-*` 卡片共 1323 张、位于 `_archive-20261123/03-场景实战/` 归档目录，故「悬空」是**跨目录引用未随归档同步**；`SCN-联想-751`、`SCN-SLA-1005` 经全库检索确认从未存在（属题面引用编号本身写错，非卡片缺失）。这是**全库级引用治理问题**，牵涉 45+ 张卡的正文重写，远超本批 11 张卡的范围，且改编号需与主会话的全库编号台账统一裁决 → 本批不改，列入主会话待议 |

## 4. 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g151.txt` → `touched 10 blocks 10 fails 0`。
- 实抽代码冒烟（`/tmp/tg151.mjs`，从卡片实际代码块抽取执行）：覆盖 11 张卡片，`ALL OK (11 cards)`。
  - 断言摘要：NODE-1012 通过路径返回 `pass=true` 且审计落 1 条、失败路径返回 SLA 变更提案且**审计同样落 1 条**；NODE-1006 声明豁免自动生效、审批不通过时**不记录豁免 / 不计入豁免率 / 仍留拒绝审计**、审批通过时正常记录并计数；NODE-1014 / NODE-1026 `failures` 过滤正确且 `improvements` 为**已解析数组**（`['f2','f3']` / `['x']`）；NODE-1017 工单带 `item`/`due`/`verify` 且字段值一致；NODE-1025 superseded 文档被降权排到末位、零命中返回 hint；NODE-726 三个水位指标均上报且 `using` 随 release 归零；NODE-727 序列化带版本头、版本不匹配视为未命中回源、无版本头旧值可兼容读；NODE-730 静态断言测试用例齐备 + 用 node `async_hooks` 实测并发隔离与 await 后不丢域；NODE-733 cron 为 6 段标准式且执行期 SKIP LOCKED 查询/同聚合分区 key/投递成功标记均正常；NODE-738 正常落库不回补、落库失败回补且标记作废、**作废订单重投不再二次落库**。
- 未做全库复扫（由主会话统一执行）。
