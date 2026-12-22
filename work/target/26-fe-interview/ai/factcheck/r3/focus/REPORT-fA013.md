# fA013 精读报告（企业 Agent 平台：多租户/工具治理/商务 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA013.txt`（45 张，45 个代码块）
- 实跑初态：ERR 3、EXT 1、OK 41

## 修复（5 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-803 | `TOOL_META.schema` 引用未定义的 `paramsSchema`，加载即 `ReferenceError` | 在顶部补本地 `paramsSchema`（object，`customerId` 必填，`additionalProperties: false`） |
| AGT-806 | ① `redis.hgetall` 返回字符串，`q.month + est.tokens` 变成字符串拼接（`"900" + 50 = "90050"`），未超限也被判超限；② 只自增 `month` 从不动 `burst`，突发上限分支永远不可达 | ① 先 `Number(...)` 转数值再比较；② 扣减时 `month` 与 `burst` 同步 `hincrby` |
| AGT-810 | ① `AGENT_PKG` 的 `manifest` 用裸标识符 `name`/`version`、`prompt: versioned` 均未定义，整块 `ReferenceError`；② `store.publish(..., { minEval: runEval(pkg.tests) })` 未 `await`，随包发布的是 Promise | ① 给出具体包清单（`name: 'crm-assistant'`、`version: '1.4.0'`、`prompt: { version: 'v3', locked: true }`）；② 改为 `minEval: await runEval(pkg.tests)` |
| AGT-827 | `gateway.usage(...).map(...)` 重建行对象时丢掉 `cached` 字段，下一行 `rows.map(r => r.cached ? r.amount * 0.3 : r.amount)` 恒走原价，缓存折扣恒为 0 | 行对象保留 `cached: r.cached`；折扣差额改由行金额求和（`sum(rows.map(r => r.amount)) - sum(billed)`），避免对对象数组调用 `sum` |
| AGT-853 | `aiRefactor` 中 `modules.slice(current, current + 50)` 的 `current` 与 `failures` 均未声明，调用即 `ReferenceError`；且进度指针没有入口 | 签名改为 `aiRefactor(modules, current = 0)` 并声明 `const failures = []`，保持每批 ≤50 文件 |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA013a.js`（5 段 / 25 条）：修前 **通过 2、失败 14**（含 3 个 ReferenceError 与数值/缓存逻辑断言）；回写后 **25/25 通过**。
- 行为验证：`TOOL_META.schema` 可直接校验参数，`canRetire` 区分无引用/全部迁移/仍有未迁移；配额 `"900"+50` 不再误判超限、扣减同时写 `month` 与 `burst`、月超限走 `onExceed`、突发超限走 `throttle`；发布流程 `minEval` 是已解析对象（`passRate: 0.95`）；计费缓存行折扣 140、合计 160、重试行被过滤；批量重构失败批次回滚并记入 `failures`、支持从 `current` 续跑。
- 修后实跑：`OK 5`（`fA013-verify`，5 张卡 5 个代码块）。

## 其余 40 张未改

- ERR 1 张：AGT-813（`app.post` 为 Express 路由壳，`app` 为外部示意；`signWebhook` 签名头逻辑自洽）。
- EXT 1 张：AGT-821（`import ... from '@platform/sdk-core'` 外部包，离线不可用，示意）。
- 其余代码卡（AGT-784/801/804/805/807/808/809/811/812/814/816/818~820/822~825/828~832/834/851/852/854~867 等）示意自洽，未改。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-816 | 整个 `opsDashboard` 是报表结构示意：`newTenants/activeUsers/margin/slaByTenant` 等十余个指标标识符均未定义（含 `cost` 里的 `margin`），属伪代码清单而非可运行函数 |
| AGT-825 | `ONBOARDING` 中 `config`/`scale` 两步没有 `sla` 字段，`stuckDays > s.sla` 对它们恒为 false，卡点升级永远不会触发 |
| AGT-804 | `authorizeTool` 对 destructive 工具先算 `scope` 再返回 `needApproval`，审批通过后没有续接入口；`args: scope` 传过滤后的查询对象语义偏模糊 |
| AGT-822 | 受限数据且有跨境同意时走 `call(op)`，未显式把 `region` 固定为 `op.modelRegion`，与下方 `call({ ...op, region: home })` 口径不一致 |
| AGT-805 | `runInSandbox` 的 `proxyAllowlist(tenant)` 中 `tenant` 为游离变量（函数签名未收 tenant 上下文），示意可接受 |
| AGT-823 | `promote: () => cmp.verdict === 'pass' && runtime.fullRollout(pkg)` 在未通过时返回 `false`、通过时返回 `fullRollout` 的返回值，返回类型不统一 |
| AGT-811 | `auditEvent` 的哈希输入只取了 `evt` 与 `lastHash`，未包含 `ts`/`prev` 字段，同一事件重复写入会得到相同 hash（若需唯一性应把 ts/prev 一起入哈希） |
