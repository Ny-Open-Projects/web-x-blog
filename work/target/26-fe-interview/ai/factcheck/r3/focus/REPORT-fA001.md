# fA001 精读报告（Agent 基础 · RAG · 安全 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA001.txt`（45 张）
- 实跑初态：ERR 6、EXT 4、OK(shim) 1、OK 32、SYNTAX 1

## 修复（1 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-1007 | ① 模块顶层直接 `await` + `return`，`ts` 块 SYNTAX（Top-level await not supported cjs）；② 出口审查 `if (AK_PATTERN.test(...)) return block('credential leak')` **写在 `return gateway.exec(...)` 之后**，是永远执行不到的死代码——实际效果是「先执行工具、再审查」，与答案「出口审查：请求体出现 AK/SK 模式直接拦截」相反 | 包进 `async function runIntent(ctx)`；把 AK/SK 出口审查移到 `issueToken`/`gateway.exec` 之前 |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA001a.js`（1 段 / 5 条）：修前 **通过 1、失败 3**（含 esbuild 4 处 TLA 报错）；回写后 **5/5 通过**。
- 修后实跑：`OK 1`（`fA001-verify`）。
- 其余 44 张未改：
  - ERR 6 张为示意性外部依赖/未声明上下文：`chat`(AGT-003)、`renderEvent`(AGT-021)、`app`(AGT-042)、`source`(AGT-1002)、`signJWT`(AGT-1011)、`wormStore`(AGT-1012)；均为代码片段引用外部运行时，不是语法/逻辑自相矛盾。
  - EXT 4 张：`express`(AGT-040)、`zod`(AGT-061/066/076)。
  - 其余 OK 代码段逐张读过，未发现必崩或确定性逻辑错。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-1026 | `rrfFuse([search(query), search(rw)], [1, 1], 10)` 未 `await`/`Promise.all`，而同组 AGT-1031 对 `rrfFuse` 入参显式 `await Promise.all(...)`；若 `search` 为异步则此处传入 Promise 数组。`search` 实现未给，暂按示意未改 |
| AGT-087 | `[...e.results]` 依赖 `SpeechRecognitionResultList` 可迭代；规范只保证 `length`/`item()`，更稳妥是 `Array.from(e.results)`。未实际在浏览器验证，暂不改 |
| AGT-1002 | `sanitizeExternal(text, source)` 的 `source` 参数未用，顶层 `const tools = source.trust ...` 引用外部 `source` 且自引用 `tools`（TDZ）；属片段式示意，未改 |
