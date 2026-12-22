# fA008 精读报告（团队协作/AI 效能/数据管线/badcase/prompt 与上下文工程 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA008.txt`（45 张，9 个代码块，36 张无代码 text 总结卡）
- 实跑初态：ERR 2、OK 7

## 修复（1 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-363 | `const mustKeep = extractByRule(...)` 得到数组，下一行却调 `mustKeep.has(m)`（数组无 `has`，调用必 `TypeError: mustKeep.has is not a function`）；`'关键约束（原文）：' + mustKeep` 会把数组拼成对象串 | 改为 `new Set(extractByRule(...))`（`.has` 可用）；保留区拼接改为 `[...mustKeep].map(m => typeof m === 'string' ? m : m.content).join('\n')` |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA008a.js`（1 段 / 8 条）：修前 **通过 1、失败 4**（含 `mustKeep.has is not a function` 异常）；回写后 **8/8 通过**。
- 行为验证：`extractByRule` 返回的约束消息不进摘要输入 `rest`；输出三段结构为「关键约束原文（取出 content 按行拼接）」「AI 摘要」「近期原文尾部保留」。
- 修后实跑：`OK 1`（`fA008-verify`）。

## 其余 44 张未改

- ERR 2 张均为示意性占位：AGT-356（`loadTemplate` 模板加载器示意）、AGT-357（JSX 中 `AgentFlow` 等组件占位）。
- 其余 OK 或为无代码 text 总结卡（AGT-346~355、358~361、364~396 中绝大多数）。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-362 | `examples.map(fmtExample)` 直接插入模板字符串会按逗号串联，示意上应显式 `.join('\n')`，不影响语义未改 |
| AGT-364 | `book.apply(e, {...})` 假定任务簿有 `apply` 方法，属示意 |
| AGT-365 | `retryWith/tryAlternativeTools/flagReview` 未定义，属处置阶梯示意 |
| AGT-369 | `goldBlock/positionOf/STALE` 为示意上下文 |
| AGT-396 | `confirmUnderstanding` 的返回值赋给 `ok` 后未被使用：确认失败仍继续执行；同时 `clarify` 未定义，未擅自改行为 |
| AGT-386 | `hash(req.user.id, req.user.acl, ...)` 多参哈希示意 |
