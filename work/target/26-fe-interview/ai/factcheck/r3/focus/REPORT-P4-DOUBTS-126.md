# REPORT-P4-DOUBTS-126：P4 存疑逐条裁决 第一百二十六批（g203）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g203 共 **12 条**存疑（ZSM-141、202、205×2、174、179、164、183、395、387/357、203/381、全组 EXT、328），均位于 `12-状态管理新范式/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 3 张**（ZSM-202 429 重试口径、ZSM-205 题面与 v5 实际行为对齐、ZSM-328 悬空引用）；**不改/已处理 9 条**（ZSM-141 题面已按 v5 修正；ZSM-174/179/164/183/395/387/357/203/381 为实现约定或示意说明；12 张 EXT 属离线依赖限制；题面复扫悬空 0、尾部残留 0、编辑残留 0）。
- 修复后局部 esbuild 校验（只跑 `scoped_check.js`）：`touched 3 blocks 3 fails 0`。
- 冒烟验证从卡片实抽代码块执行（`/tmp/tg203.mjs`，zustand/tanstack 等用替身注入），覆盖 ZSM-202、ZSM-205、ZSM-328、ZSM-141 与组内复扫，`ALL OK`。

## 2. 修复清单（3 张）

| 卡片 | 修复点 |
|---|---|
| ZSM-202 | 题面「4xx 不重试」把 429 也包含，与同组 ZSM-183「429 可重试」口径不一致 → 答文改为「5xx/网络错误/超时/429（限流，可结合 Retry-After）可重试」，代码改为 `status >= 400 && status < 500 && status !== 429` 才不重试 |
| ZSM-205 | 题面两处与 TanStack Query v5 实际行为不符（代码已按实际行为写）→ ① `online`（默认）改为「断网时暂停请求、联网后自动继续」；② 串行重放由「设置 `mutationKey` 相同值」改为「设置相同的 `scope: { id }`，库按 scope 串行执行与重放（按 v5 文档 Scoping mutations，未在真库实跑）」 |
| ZSM-328 | 「store 数据入口有 schema 兜底（见 ZSM-288）」指向仅存在于 `_archive-20261123` 的归档卡 ZSM-288 → 去掉括号引用：「store 数据入口有 schema 兜底——从源头减少异常」 |

## 3. 不改 / 已处理（9 条）

| 卡片 | 裁决理由 |
|---|---|
| ZSM-141 | **已处理/台账滞后**：实查题面已按 v5 修正（明确 `useSuspenseQuery` 无数据错误默认抛给 ErrorBoundary、`throwOnError` 默认 true、401 在 `fallbackRender` 分流），代码注释与之一致；无旧口径残留，不改 |
| ZSM-174 | `useSessionStore.setState({ tenantId })` 假设会话 store 为 zustand 风格；若由路由层按 URL 同步租户该行多余但无害，且卡片已声明「租户身份进 URL 或会话 store」，维持 |
| ZSM-179 | 防抖窗口内合并为一个提交批次、批内每个被移动项各发一个 `{ id, beforeId, afterId }` 增量；失败时后续排队批次一并作废——与题面接口形状和「排队/不覆盖未确认结果」一致，维持 |
| ZSM-164 | `engine.hit(e)` 为补的引擎接口、`engine.move(id, dx, dy)` 为相对按下位置偏移；卡片用 `dragging.dx/dy` 累加位移，自洽，维持 |
| ZSM-183 | `err.retryAfter` 按秒处理、Retry-After 大于 maxDelay 时以服务端为准（代码 `Math.max(wait, retryAfterMs)` 保证）；429 可重试口径已作为 ZSM-202 对齐基准，维持 |
| ZSM-395 | 展开取子级依赖 store 约定接口 `node.lazy/loaded` 与 `addChildren(id, children)`，代码与答文「按需触发子级查询」一致，维持 |
| ZSM-387 / ZSM-357 | 分片 4MB 为默认值；`withRetry`、`slim`、`evictLRU`、`memoryFallback` 为外部依赖保留为可注入自由标识符，维持 |
| ZSM-203 / ZSM-381 | 提示文案（「服务异常，请稍后重试」「标记已读失败，请重试」）为补充文案，逻辑自洽，维持 |
| 全组 12 张 EXT | **外部依赖限制，不改**：ZSM-141、146、150、151、152、158、164、167、201、202、203、205 依赖 zustand / jotai / zundo / lodash / @tanstack/* / vitest / msw / testing-library，实跑器不装包；断言已用替身核对 |
| 本组题面 | 破折号属全库排版规范留待统一处理；复扫组内 45 张卡：悬空引用仅 ZSM-328 → ZSM-288 一处（已清理），尾部章节残留 0、编辑残留 0 |

## 4. 验证

- 局部 esbuild 校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g203.txt` → `touched 3 blocks 3 fails 0`。
- 从卡片实抽代码执行冒烟（`/tmp/tg203.mjs`）：
  - ZSM-202：429 返回 `true`、404/401 返回 `false`、5xx 三次内 `true`、超限 `false`、AbortError `false`；与 ZSM-183 的 `err.status === 429 || err.status >= 500` 口径一致。
  - ZSM-205：旧口径已清、新口径存在；代码以 QueryClient/persister/onlineManager 替身执行，`networkMode: 'offlineFirst'`、`scope: { id: 'op' }` 正确，online 事件触发 `resumePausedMutations()`。
  - ZSM-328：ZSM-288 引用已清；`safeSetState` updater 抛错只上报不落状态、正常提交生效、`setState` 抛错回滚快照，`notifyAll` 单 listener 抛错不影响其余订阅者。
  - ZSM-141：默认值说明、401 分流说明与 `fallbackRender` 均在，无旧口径残留。
  - refs-scan：遍历 active 库（排除 `_archive-20261123` 与 `ai`）核对组内 45 张卡编号引用、尾部章节与编辑残留，均为 0。
- 结果：`ALL OK (5 groups: ZSM-202, ZSM-205, ZSM-328, ZSM-141, refs-scan)`。
- 本批只改上述 3 张卡与本报告；未执行任何 git 写操作，未跑全库扫描。
