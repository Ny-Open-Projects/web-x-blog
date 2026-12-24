# REPORT-P4-DOUBTS-75：P4 存疑逐条裁决 并行批 g152（前端1）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g152 共 **14 条**存疑：13 张卡（NODE-740、744、747、751、752、753、761、774、775、778、780、783、787）+ 1 条全局题面备注（跨卡引用 347/悬空 90、破折号 45 张）。组内 45 张卡。
- 逐条读卡裁决：**修复 6 张**（NODE-740、753、761、775、778、783），**不改维持 7 张**（NODE-744、747、751、752、774、780、787）+ 全局题面备注（非单卡缺陷）。
- 局部语法校验（仅本批 touched 文件）：`touched 6 blocks 6 fails 0`；全库复扫由主会话统一提交前执行。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg152.mjs`），覆盖 6 张改动卡，`ALL OK`。

## 2. 修复清单（6 张）

| 卡片 | 修复点 |
|---|---|
| NODE-740 | 需求④「deadline 全局预算」无实现（只建了 AbortController 未设超时）→ 按 `ctx.deadlineMs` 设置超时 abort 并传入下游 signal，`finally clearTimeout` 清理定时器，预算耗尽时抛 `DEADLINE_EXCEEDED` |
| NODE-753 | 需求④「灰度生效（按实例百分比）」无实现 → 构造器接收 `instanceId`，`onPush(newRaw, { rolloutPct, instanceId })` 按实例稳定分桶，仅分桶 < rolloutPct 的实例应用推送并触发重载，其余跳过且审计 |
| NODE-761 | 评分点「APQ」与边界②「introspection 生产禁用」无实现 → 新增 APQ 中间件（hash→query 登记/复用/未登记返回 `PersistedQueryNotFound`，生产禁任意查询）与 `introspection: process.env.NODE_ENV !== 'production'` |
| NODE-775 | `ORDER BY id DESC LIMIT 1 FOR UPDATE` 锁的是上一条，挡不住两事务并发插入导致哈希链分叉 → 写入前加事务级 `pg_advisory_xact_lock(7241)` 串行化，再读上一条 hash |
| NODE-778 | 策略库缺需求①列出的 `trim`、边界②「手动降级生效检查」无代码 → 补 `trim` 策略（数组截断）与 `verifyDegrade(level, routes, probeReq)` 演练检查（实跑中间件并校验 `X-Degraded` 头与 body 标记） |
| NODE-783 | 边界②「导出去重」与③「保留期清理」无代码 → 按 user+type+query 建短窗口（60s）去重表，重复请求返回原 `taskId` 与 `deduped:true`；导出完成后调用 `oss.setRetention(file, 7*86400)` 设置保留期 |

## 3. 不改清单（7 张 + 全局备注）

| 卡片 | 裁决 |
|---|---|
| NODE-744 | pg 8.23.1 QueryConfig 无 `signal`，代码注释已按「驱动支持 signal 时」表述，题面与评分点保持一致。维持 |
| NODE-747 | 拆分建议（`advice`）与写入预防（`assertWritable`）在现卡均已实现，台账描述滞后。维持 |
| NODE-751 | `priority` 升序（小值优先）虽未在题面明说方向，但代码与评分点自洽，不擅自改方向。维持 |
| NODE-752 | nonce 在验签前消耗系按评分点给定的「appKey / 时间窗 / nonce / 签名」四层次序保留。维持 |
| NODE-774 | 本地 in-flight 在抢锁后才登记，同实例并发后者走等待者路径但共享结果仍只回源一次，非正确性缺陷。维持 |
| NODE-780 | 「最近 30 天」取 `<=`（刚满 30 天算窗口内），代码注释注明「宁晚勿早」，属明确边界口径。维持 |
| NODE-787 | 已完成任务重跑再调 `complete()` 按幂等处理，不破坏断点续跑语义。维持 |
| 全局题面备注 | 跨卡引用/悬空编号与破折号文件名属题库全局索引治理，非本组单卡可修范围，记录备查 |

## 4. 验证与提交

- 局部语法校验：`touched 6 blocks 6 fails 0`（`scoped_check.js`）。
- 从卡片实抽代码执行冒烟（NODE-740 deadline 超时 abort + 定时器清理 + 正常返回；NODE-753 灰度跳过与坏配置拒绝；NODE-761 APQ 登记/复用/未登记/生产禁任意查询 + introspection=false；NODE-775 advisory lock 先于 FOR UPDATE + 链完整性；NODE-778 trim 策略 + verifyDegrade 演练；NODE-783 导出去重与保留期设置）：`ALL OK (6 cards)`。
- 本批仅写卡片与本报告，**未执行 git 写操作**，由主会话统一复扫并串行提交。
