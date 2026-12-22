# fM002 精读报告（监控可观测 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fM002.txt`（45 张；含 AGT 前缀归属到监控主题的题）
- 实跑初态：ERR 14、EXT 2、OK* 1、OK 25（42 个代码块）

## 修复（2 张真错）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-612 | `cacheHealth` 的 return 对象里 `action: falseHitRate(bad) > 0.05`，把属性名当函数调用；对象字面量内属性不构成作用域变量，直接 `ReferenceError: falseHitRate is not defined` | 先 `const falseHitRate = bad.length / Math.max(hit.length, 1)`，return 用简写 `falseHitRate`，`action` 用 `falseHitRate > 0.05` |
| AGT-420 | `replay` 完整性校验 `hash(s.input) === s.inputHash`：`inputHash` 存的是**脱敏前原文** hash，而 `s.input` 是脱敏后内容，只要输入含敏感字段就恒判 `tampered` | `span()` 额外存 `storedInputHash: hash(input)` / `storedOutputHash: hash(output)`（脱敏后内容哈希），`replay` 用它做完整性校验；原文指纹 `inputHash/outputHash` 保留用于跨系统比对 |

## 校验

- 断言 `ai/scripts/fe26/tests/gfM002a.js`（2 段 / 10 条）：修前跑 **通过 2、失败 6**（AGT-612 行为直接 ReferenceError），splice 回写后 **10/10 通过**。
- 修后实跑 2 张：`OK 2`（`fM002-verify`）。
- 未修改其余 43 张：14 个 ERR 均为 `ReleaseBus/probe/metrics/gateway/alerts/pino/cron/PriorityApproval/loadProbes/weighted/scheduler/trace` 等示意性缺桩；2 个 EXT（zod、@opentelemetry/api）为外部依赖；2 张 text 围栏（AGT-268/AGT-326）无 JS 代码块；其余为示意性代码。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| NODE-987 | `sloSlaAlignment` 报警条件 `slo.target > sla.slo.target \|\| slo.compliance <= sla.compliance` 字段结构与语义（「SLO 需严于 SLA」的目标方向）不够自洽，`sla.slo.target` 的嵌套口径需确认；示意代码，暂不改 |
| NODE-965 | `slaChangeFlow(consumer, newSla)` 体内 `oldSla` 未在函数内声明（外部状态），与成熟示意一致，未改 |
