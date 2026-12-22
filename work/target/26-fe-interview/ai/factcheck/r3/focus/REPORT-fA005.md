# fA005 精读报告（工具/协议/评测/检索工程 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA005.txt`（45 张，42 个代码块，3 张无代码 yaml/text）
- 实跑初态：ERR 1、EXT 14、OK 27

## 修复（5 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-137 | 恢复起点用 `done.length`，而 `done` 包含 `failed` 记录 → 上次失败的步骤被直接跳过（`results` 也按全部 done 过滤拼装） | 用 `Map<stepIndex, record>` 取「从 0 开始的连续 done 前缀」作为 `start` 与 `results`，失败步会被重跑并覆盖旧 failed 记录 |
| AGT-142 | 入库 `metadata.level` 存字符串（public/internal/confidential），检索过滤却用数值 `$lte: levelOrder[...]` 比较 → 类型不一致 | 顶层 `LEVEL_ORDER`，入库同时写 `levelRank: LEVEL_ORDER[doc.level]`，过滤改为 `levelRank: { $lte: LEVEL_ORDER[acl.clearances] }` |
| AGT-193 | `render` 递归 includes 时固定传 `{}`，带变量的子资产必抛「缺少变量」，组合复用不可用 | includes 递归改为透传外层 `vars`，外层统一替换占位符与缺变量校验 |
| AGT-1273 | 看门狗未实现超时回收：`report` 在正常执行期间就调用 `onTimeout`，超时分支 `partial = onTimeout ? null : null` 恒为 null；晚到结果只丢弃不记 `late` | `report` 只更新 `lastPartial`；超时统一调一次 `onTimeout(lastPartial)` 并把回收值写入 `result`；晚到 resolve 时把已返回对象的 `late` 置 `true` |
| AGT-1278 | `same/aOnly/bOnly` 用 `la.filter/lb.filter` 按原数组计数，重复行会被重复计入；相似度分母也用原始行数 → 行集合语义被破坏 | 改为基于 `Set` 的交/差集（`same/aOnly/bOnly`）并以 `max(|A|,|B|)` 算相似度 |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA005a.js`（5 段 / 23 条）：修前 **通过 6、失败 17**；回写后 **23/23 通过**（zod 用通用 Proxy 桩加载 TS 卡：AGT-137/142/193）。
- 行为验证：checkpoint 从失败步骤续跑并覆盖 failed 记录、密级 rank 入库/过滤、includes 父模板变量替换、超时回收 p-2 + 晚到 late:true + 未超时不触发 onTimeout、重复行集合去重与相似度 0.5。
- 修后实跑：`OK 2、EXT 3`（`fA005-verify`，AGT-137/142/193 因 zod 仍为 EXT）。

## 其余 40 张未改

- ERR 1 张：AGT-210 `runAgent` 外部运行时 + 顶层 await，属示意调用。
- EXT 14 张中的其余 11 张：zod（AGT-141/163/165/168/170/171/192）、pinia（AGT-151）、typescript（AGT-166）、ai（AGT-180）、openai（AGT-189）；3 张无代码卡（AGT-187 yaml、AGT-218/220 text）。
- 余下 OK。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-1280 | system 前缀校验 `kinds.slice(0, firstNonSystem)` 恒只含 system，属死条件；实际靠 ORDER 单调兜底，完整性只查 system/user 与正文「四类齐备」措辞不一致 |
| AGT-1281 | 键格式为 `model=...;t=...;h...` 与正文 `model:p1=v1:...` 略有差异；tools 仅按 name 纳入，同名不同 schema 仍碰撞 |
| AGT-139 | `withTimeout` 未处理 parent 已 aborted 的同步中止；`agentRun` 的 `task` 参数未使用（示意） |
| AGT-141 | `rollout` 未覆盖 100% 时 `active.at(-1)` 可能为 undefined（缺兜底变体） |
| AGT-151 | `streamChat` 直接按 chunk `split('\n')`，SSE 行跨 chunk 被切断时会 `JSON.parse` 失败（缺行缓冲） |
| AGT-153 | `uploadWithProgress`/`pollImage` 失败未 catch 到 `failed` 状态，重试按钮分支实际不可达（示意组件） |
| AGT-155 | conflict 区只增不清，`runBlackboard` 的「无冲突才终止」一旦出现冲突只能跑到 maxRounds |
| AGT-168 | 上游 skip 仅沿软边传播，硬边下游仍执行且拿不到上游输出（deps 为 undefined） |
| AGT-170 | `desensitize` 的 `seed` 未使用、`fakePhone` 随机不可复现；`validateToolPairs` 只允许 tool 紧跟 assistant，并行多 tool 结果会被误判 |
| AGT-171 | `sanitizePair` 只对 `promptCtx` 脱敏，`chosen/rejected` 未脱敏；`levenshte` 为桩 |
| AGT-192 | 护栏劣化方向假设「越大越好」，未按指标方向（错误率 vs 成功率）取反 |
| AGT-219 | `evalEmbedding` 空数据集返回 NaN（缺除零保护） |
| AGT-221 | 分段上限之和 4000+20000+60000+8000+30000=122000 大于 `win*0.8=102400`，且 `fit` 只按单段上限不看总预算 |
| AGT-1279 | 分词用贪心 2-4 字切片，连续中文会被切成固定 4 字块（示意性简化） |
