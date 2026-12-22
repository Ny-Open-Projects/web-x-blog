# fA003 精读报告（多 Agent 迁移 / 协议 / 评审 / 知识库分层 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA003.txt`（45 张）
- 实跑初态：ERR 12、EXT 2、OK 25、SYNTAX 2

## 修复（4 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-1127 | 顶层 `await evalBoth(...)` + 顶层 `return rollbackToBranchMode()` → `ts` 块 SYNTAX | 包进 `async function splitAgent(intent, before, after)`，拆分/验收/回滚逻辑不变 |
| AGT-1155 | `seq: ++seqOf(ev.taskId)` 把函数调用当赋值目标 → `Invalid assignment target` | 用 `Map` 维护每 taskId 计数：`seqs.get(ev.taskId) ?? 0` + 1 后写回，`seq` 入 payload |
| AGT-1128 | `withReview` 递归无轮次上限，评审持续不通过会无限重做（正文明确「来回超过 2 轮 → 人工终审」） | 增加 `round = 0` 形参，重做条件加 `round < 2` 并传 `round + 1`，超限落 `humanUph` |
| AGT-1141 | `if (hot) return { source: 'curated', hits: [hot], stale: expired(hot) }` 把过期热层答案照常返回，正文要求「热层过期自动降级回温层」 | 改为 `if (hot && !expired(hot)) return curated`，过期即回落温层检索 |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA003a.js`（4 段 / 23 条）：修前 **通过 3、失败 12**（AGT-1128 加递归守卫，避免修前无限递归 OOM）；回写后 **23/23 通过**。
- 行为验证：splitAgent 分支与回滚、seq 按 taskId 分别递增且拦截未知事件、评审 2 轮后升人工（check 3 次 / redo 2 次 / humanUph 1 次）、热层过期降级/未命中/冷层挂载四条路径。
- 修后实跑：`OK 4`（`fA003-verify`）。

## 其余 41 张未改

- 示意性 ERR（12）：`review`(AGT-1108)、`loadRecording`(AGT-1116)、`fixedEnv`(AGT-1118)、`load`(AGT-1119)、`orchestrator`(AGT-1121)、`trace`(AGT-1126)、`z`(AGT-1131)、`task`(AGT-1137)、`runEval/slope`(AGT-1157)、`signals`(AGT-1169)、`mcpClient`(AGT-1180)、`Pool`(AGT-1196)，均为外部上下文占位，不改卡。
- EXT（2）：zod、vitest 外部依赖离线不可用。
- 其余 OK；4 张无代码块。
