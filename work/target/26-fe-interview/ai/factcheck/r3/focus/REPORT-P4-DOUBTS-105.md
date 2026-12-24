# REPORT-P4-DOUBTS-105：P4 存疑逐条裁决 并行批 g182（前端1）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g182 共 **2 条**存疑行：1 条单卡（ALG-056）、1 条全局题面备注；组内 45 张卡（`06-算法与手写/`）。
- 逐条读卡裁决：**修复 1 张**（ALG-056），**不改维持 1 条**（全局题面备注）。
- 局部语法校验（仅本批 touched 文件）：`touched 1 blocks 1 fails 0`；全库复扫由主会话提交前统一执行。
- 冒烟验证从卡片实抽代码块执行（`/tmp/tg182.mjs`），覆盖 ALG-056，`ALL OK`。

## 2. 修复清单（1 张）

| 卡片 | 修复点 |
|---|---|
| ALG-056 | 调度器入队时存了 `reject` 但 `pump()` 只解构 `{ task, resolve }`，且 `task().then(resolve).finally(...)` 未接失败分支——图片 `onerror` 时外层 promise 永不落定（`active--` 仍执行但调用方挂死）→ `shift()` 补解构 `reject`，改 `task().then(resolve, reject).finally(...)` 把加载失败透传给调用方（`Promise.allSettled`/`catch` 才能感知） |

## 3. 不改维持（1 条）

| 条目 | 裁决理由 |
|---|---|
| 本组题面 | 题面破折号、跨卡引用均为原文，归收尾链接终验。记录备查 |

## 4. 验证与提交

- 局部语法校验：`touched 1 blocks 1 fails 0`（`scoped_check.js`）。
- 实抽冒烟（`/tmp/tg182.mjs`）：并发 2，任务 `a(prio 10)`、`bad(prio 1)`、`b(prio 5)`，替身 `Image` 对 `bad` 触发 `onerror`、其余 `onload` → `Promise.allSettled` 结果为 `fulfilled / rejected / fulfilled`（修复前第二项会挂死）；确认 `reject` 已透传且并发额度在 `finally` 归还。`ALL OK`。
- 提交：主会话（前端1）全库复扫 `fails 0` 后精确暂存并推送。
