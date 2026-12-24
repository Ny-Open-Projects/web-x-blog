# REPORT-P4-DOUBTS-131：P4 存疑逐条裁决 第一百三十一批（g208）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g208 共 **9 条**存疑（AIC-246、NODE-006、AGT-684、AGT-817、AGT-802、AGT-680/711/712/623、AGT-881、AGT-678、本组 27 张），分布在 `22-Agent前端专题/` 与 `23-NodeJS专题/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 5 张**（AIC-246、NODE-006、AGT-684、AGT-817、AGT-802）；**不改/已处理 4 条**（AGT-881 保守实现自洽、AGT-678 示例编号非卡号、AGT-680/711/712/623 示意依赖、27 张破折号属全库规范）。
- 修复后局部 esbuild 校验（只跑 `scoped_check.js`）：`touched 5 blocks 5 fails 0`。
- 冒烟验证从卡片实抽代码块执行（`/tmp/tg208.mjs`），覆盖 5 张改动卡 + 不改项复核 + 组内复扫，`ALL OK`。

## 2. 修复清单（5 张）

| 卡片 | 修复点 |
|---|---|
| AIC-246 | 代码围栏实查已是 `ts`（台账所称 javascript 属滞后）；`local-backup` 路由表无定义 → 补注释「local-backup：同一自托管路由表里的备用本地模型」 |
| NODE-006 | ①「Node 18+ 默认编码统一为 utf8」出处不明 → 改为「`Buffer` 默认编码为 utf8」；②「设置 `state.remaining` 拼接」中 `remaining` 不是 Node 公开 API → 改为「需用 `string_decoder` 缓冲不完整字节后再拼接」 |
| AGT-684 | 答句承诺发版/回滚/选型/续投四场景，代码只实现前两个 → `DECISION_RULES` 补 `select`（`main: '>= baseline'`、`cost: '<= baseline*1.2'` → adopt/reject）与 `invest`（`main: '>= baseline-0.02'`、`cost: '<= baseline*1.1'` → continue/stop）；补注释说明 `dislike+50%` 按负反馈率超过基线 1.5 倍判定 |
| AGT-817 | 答句只说「可撤销系统失败可自动补偿」，代码实际整单回滚 → 答句对齐为「可撤销系统失败自动补偿（回滚本任务已成功步骤、整单作废后可安全重试）」 |
| AGT-802 | ①截断注释「质量门在下游把」→「质量门在下游把控」；②`tenant.policy.allowedModels` 补注释「模型对象数组」；③无可用模型抛错处补注释「配置无解直接抛错，不静默降级」 |

## 3. 不改 / 已处理（4 条）

| 卡片 | 裁决理由 |
|---|---|
| AGT-881 | **保守实现自洽，不改**：禁区清单含 `retry-unknown>1`；`classify` 不把未知失败放进 `allowed`，未知失败 0 次重试直接转人工，仍满足「未知失败重试不超过 1 次」的禁区约束 |
| AGT-678 | **示例编号非卡号，不改**：`meta.bug: 'BUG-231'` 是示例缺陷编号，不是跨卡引用（悬空检查误报）；`judgeRoute` 对无 `golden.kind` 走 `llmJudge` 兜底与答句「judge 判据兜底」一致 |
| AGT-680 / 711 / 712 / 623 | **示意依赖可接受，不改**：`archive.search` 查询条件、`failLib.all()` 返回 `.cases`、缩略图 200 token、`deliver`/`meter` 接口、`ROUTES` 的 `level`/`workhours` 形态、兜底级别 P1 均为示意约定，与答句和原卡自洽 |
| 本组 27 张题面 | 破折号属全库排版规范，留待全库统一处理，不改；复扫组内 45 张卡：无真实悬空引用（`BUG-231`、`UTF-8` 为误报）、无尾部章节残留、无编辑残留 |

## 4. 验证

- 局部 esbuild 校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g208.txt` → `touched 5 blocks 5 fails 0`。
- 从卡片实抽代码执行冒烟（`/tmp/tg208.mjs`）：
  - AIC-246：`route` 涉密→`local-private`、补全→`fast-mini`、架构评审→`strong-max`；涉密降级链仅 `['local-private','local-backup']` 不触云端，普通任务降级到 `default-balanced`。
  - NODE-006：旧表述与 `state.remaining` 已清；代码执行输出 `buf.length=11`，`StringDecoder` 跨块还原出「前」。
  - AGT-684：`DECISION_RULES` 含 release/rollback/select/invest 四场景；8 组输入验证发版/回滚/选型/续投的 then/else 分支与审计快照（含 ruleVer）均正确。
  - AGT-817：crm 可撤销失败触发 `compensate` 并整单作废（`needsHuman=false`）；mail 不可撤销失败不补偿、`needsHuman=true` 且其余系统继续成功。
  - AGT-802：能力匹配按成本选 `small`、无解抛错；可重试失败走 `failOver` 到备选并写审计 `failover`。
  - nochange-check：AGT-881 禁区清单与保守分派在位、AGT-678 示例编号在位；组内 45 张卡引用/尾部/编辑残留复扫均为 0。
- 结果：`ALL OK (6 groups: AIC-246, NODE-006, AGT-684, AGT-817, AGT-802, nochange-check)`。
- 本批只改上述 5 张卡与本报告；未执行任何 git 写操作，未跑全库扫描。
