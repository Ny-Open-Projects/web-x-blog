# REPORT-P4-DOUBTS-70：P4 存疑逐条裁决 并行批 g147（前端1）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g147 共 **7 条**存疑，展开为 **9 张卡**（AIC-409、411、413、418、423、426、451、461、462）；组内 45 张卡。
- 逐条读卡裁决：**修复 4 张**（AIC-418、423、426、461），**不改维持 5 张**（AIC-409、411、413、451、462）。
- 局部语法校验（仅本批 touched 文件）：`touched 4 blocks 4 fails 0`；全库复扫由主会话统一提交前执行。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg147.mjs`），覆盖 4 张改动卡，`ALL OK`。

## 2. 修复清单（4 张）

| 卡片 | 修复点 |
|---|---|
| AIC-418 | 答句写 `route(task)`，代码为 `route(task, models)`（能力档案注入）→ 答文签名对齐为 `route(task, models)` 并注明参数注入 |
| AIC-423 | 答句写 `rotate(pool, ratio=0.2)`，代码为 `rotate(pool, candidates, ratio=0.2)` → 答文签名对齐并注明候选新题参数注入 |
| AIC-426 | `policy` 显式写 `{ low: undefined }` 时被当作有该项，覆盖默认流程后 `flow` 为 undefined 抛 `unknown risk level` → 仅采纳非 undefined 的策略项，undefined 回退默认并告警；缺项判定改为 `policy[k] === undefined` |
| AIC-461 | 题面输入只有 `{message, times}`，代码用 `m.id` 拼规则名与 keepInKB 的 id，缺省时生成 `no-undefined` → 新增 `idOf(m)`，id 缺省时由 message 计算稳定短哈希，有 id 时保持原值 |

## 3. 不改清单（5 张，简化口径/按题面实现）

| 卡片 | 裁决 |
|---|---|
| AIC-409 | 示例使用顶层 await，实跑器支持、评分点强调 runner 结构，非缺陷。维持 |
| AIC-411 | 主词提取（跳过 1~2 汉字取动词后宾语）为简化口径，题面明示「近似即可」，评分点也要求说明局限。维持 |
| AIC-413 | `not.toThrow()` 按题面列为弱断言，业界分歧不影响遵照题面实现。维持 |
| AIC-451 | 聚类键取前 3 个二字词组 + 英文整词，题面明示「简化」，答文与评分点一致。维持 |
| AIC-462 | 依赖度允许负数（降级后更快落 low 档），按题面公式输出无截断，答文已注明方向含义。维持 |

## 4. 验证与提交

- 局部语法校验：`touched 4 blocks 4 fails 0`（`scoped_check.js`）。
- 从卡片实抽代码执行冒烟（AIC-418/423 答文签名与路由/轮换行为；AIC-426 `{low:undefined}` 回退默认不抛错、未知 level 抛错、unknown key 告警；AIC-461 无 id 稳定生成 `no-msg_*`、有 id 保留 `no-hex`、缺 pattern 降级 keepInKB）：`ALL OK (4 cards)`。
- 本批仅写卡片与本报告，**未执行 git 写操作**，由主会话统一复扫并串行提交。
