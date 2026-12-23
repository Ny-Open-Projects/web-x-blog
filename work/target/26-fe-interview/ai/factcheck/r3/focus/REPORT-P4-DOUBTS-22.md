# REPORT-P4-DOUBTS-22：P4 存疑逐条裁决 第二十一批（g099）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g099 的 `P4-未标注需人工读` 共 **17 条**。
- 逐条读卡裁决：**确定缺陷修复：13 张卡**；**不改/维持通过：1 条**（DP-294 瀑布流）；**已处理（重复卡已删，承接卡无对应问题）：3 条**（DP-310→RBL-905、DP-319→DP-507、DP-327→MFW-164，其中 MFW-164 已用 `reported` 去重防双入口重复上报）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式，覆盖 8 张核心卡，全部通过；过程中发现并修正了 2 个既存缺陷：DP-281 `globalPinia` 未定义、DP-298 `sessionId()` 未定义。

## 2. 修复清单（13 张）

| 卡片 | 修复点 |
|---|---|
| DP-281 | `subscribe` 立即回放仅注释、持久化无 try/catch、`globalPinia` 未定义 → `immediate` 参数回放 state，`persist` 容错，补默认 `globalPinia` |
| DP-283 | `sweeper` 永不 clearInterval、TTL 与清扫周期耦合 → 解耦 `sweepInterval`、Node `unref`、新增 `destroy()` |
| DP-289 | `after` 强制 async 化同步方法、异步 `before` 恒放行、多次织入解绑乱序 → 保持同步返回、异步 gate 支持，unweave 仅在顶层恢复 |
| DP-292 | SRM 无连续性校正、31 进制哈希 → Yates 连续性校正 `±0.5`，FNV-1a 均匀分桶 |
| DP-296 | `destroy` 未解绑 ws 监听、`clearTimeout` 清 interval → 保存 `pongHandler` 引用并移除、`onopen/onmessage/onclose` 置空，清定时器同时调 `clearTimeout`/`clearInterval` |
| DP-298 | `#replayLocal` 直接 beacon 绕开队列、beacon 返回 false 无兜底、`sessionId()` 未定义 → 落盘事件并队批量发送、beacon 拒收降级 fetch/落盘，补自包含 `sessionId` |
| DP-300 | `inflight` 缓存永不清理、失败 promise 被缓存 → `.catch` 失败删缓存、60s TTL 清理 |
| DP-301 | `onClick` expression 走 `:onClick` 分支、kebabCase 连续大写、方法名截断撞名 → 事件先判、连续大写 `ABTest→ab-test`、撞名追加序号 |
| DP-304 | `applyDiff` 一次 version +2、`String.fromCharCode(...bits)` 栈风险 → 有变化才升版且一次 diff 只 +1，分块 8192 拼字符串 |
| DP-309 | `sessionStorage` JSON 无 try/catch、`__assigned` 标记进 ctx、`track` 假设 → 损坏数据安全回退，模板只存分组值，`track?.sendNow?.` 安全降级 |
| DP-318 | 双 rAF 慢帧下可能提前解锁 → 双 rAF 后加 100ms 超时兜底 |
| DP-324 | SWR 后台刷新失败 unhandled rejection、install 未预缓存 → `.catch(() => cached)`，install `addAll(PRECACHE)` |
| DP-325 | 视口百分比随滚动漂移且弹窗点击计入、beacon 无大小限制、无清理 → 相对页面容器归一 + 越界过滤、60KB 上限、`stopHeatmap()` 清理 |

## 3. 不改/已处理（4 条）

- `DP-294`（瀑布流）：`item.height` 预测量已注释声明，`Math.max(...heights, 0)` 空列安全，无代码级缺陷。
- `DP-310` / `DP-319` / `DP-327`：`duplicate-marking.md` 已标记重复卡删除，承接卡 `RBL-905`（按实际窗口 `totalBuilds` 计算预算，无固定 7 天假设）、`DP-507`（无 force/#current 互踩）、`MFW-164`（已用 `reported` 门禁防 visibilitychange+pagehide 双入口重复上报）均无对应问题。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟：`ALL OK`。
- 精确提交本批 13 张卡 + 本报告，未带入工作区其他未提交改动。
