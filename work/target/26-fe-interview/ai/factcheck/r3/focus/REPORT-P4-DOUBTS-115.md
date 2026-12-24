# REPORT-P4-DOUBTS-115：P4 存疑逐条裁决 并行批 g192（前端1）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g192 共 **2 条**存疑行：1 条单卡（DP-234，EXT 垫片不可用 + 题面多处表述待核）、1 条全局题面备注；组内 45 张卡。
- 逐条读卡裁决：**修复 1 张**（DP-234），**不改维持 1 条**（全局题面备注）。
- 局部语法校验（仅本批 touched 文件）由主会话提交前执行；冒烟采用从卡片实抽代码块的构建检查。

## 2. 修复清单（1 张）

| 卡片 | 修复点 |
|---|---|
| DP-234 | 答文「`signal.readyState` 语义（open → aborted）、abort 后 errno 转 DOMException」表述有误：`AbortSignal` 没有 `readyState`，标准字段是 `aborted` 布尔与 `reason`（默认 `DOMException('AbortError')`）→ 改为按标准字段描述（`aborted` / `reason` / `abort(reason)`），并说明订阅方收到 abort 事件后以致因 reject。代码里 `userAbortSignal` 未定义（示意悬空变量）→ 函数签名参数化为 `userSignal = new AbortController().signal`，注释写明「超时 + 调用方取消」组合源 |

## 3. 不改维持（1 条）

| 条目 | 裁决理由 |
|---|---|
| 本组题面 | 破折号与跨卡引用属原文/全局索引，归收尾链接终验。记录备查 |

## 4. 验证与提交

- 局部语法校验：`touched 1 blocks 1 fails 0`（`scoped_check.js`）。
- 实抽冒烟（`/tmp/tg182.mjs` 的 DP-234 段）：该代码块含顶层 `document.addEventListener` 与 `useEffect`，不做整块求值，改为文本断言——`fetchWithTimeout(url, ms = 5000, userSignal = new AbortController().signal)` 且不再出现悬空的 `userAbortSignal`；答文已无 `signal.readyState`、含 `signal.aborted` 与 `signal.reason`。`ALL OK`。
- 本批由前端1作为主会话统一复扫并提交。
