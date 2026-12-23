# REPORT-P4-DOUBTS-36：P4 存疑逐条裁决 第三十五批（g113）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g113 共 **13 条**存疑（对应 13 张卡，全部为 ZSM 系列；组文件 45 张卡）。
- 逐条读卡裁决：**确定缺陷/口径修复：13 张卡**（ZSM-450、ZSM-462、ZSM-466、ZSM-471、ZSM-472、ZSM-480、ZSM-483、ZSM-490、ZSM-491、ZSM-493、ZSM-495、ZSM-496、ZSM-497）；**不改/维持通过：0 张**。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg113.mjs`，读卡片 md 抽围栏代码后 `new Function` 注入 stub），覆盖 13 张改动卡，`ALL OK`。

## 2. 修复清单（13 张）

| 卡片 | 修复点 |
|---|---|
| ZSM-450 | `m.p95SetMs <= 2` 在指标缺省时为 `undefined <= 2 → false`，`100 - (undefined - 2) * 20 = NaN`，`clamp(NaN)` 仍 NaN，`total` 变 NaN 且 `grade` 落 `danger`；同时 `deductions.sort(...)` 就地排序污染 `deductions` 顺序 → `p95SetMs ?? 0` 兜底；`grade` 提为局部变量，`top3` 改为 `[...deductions].sort(...)` 副本排序 |
| ZSM-462 | `cancel` 句柄空实现（注释自认简化），取消无效；外部 `flushNow` 后已排 rAF 仍触发空帧 → `pending` 存 `{ v, token }`，每次 `schedule` 取 `token`；`cancel` 只删本次 token 写入的 key（被后写覆盖的保留末值），pending 空则 `cancelAnimationFrame` 并清 `frame`；`flushNow` 空帧分支复位 `frame/hasHigh` 并撤销已排 rAF；high 立即提交后返回空 cancel 句柄 |
| ZSM-466 | `edges` Map 从未写入、`topoSort` 比较器恒 -1、循环依赖检测完全缺失，且 `runEffect` 内 `queued.has(e) && batchDepth > 0` 在 flush 时恒为 false 不等于批内去重 → 重写调度：`scheduleRun` 入 `queued` Set（批内去重）+ `flush` 循环拓扑传播 + `topoSort` 按真实依赖边 DFS 后序（检测路径成环）；`signal.set` 在 effect 内写入时 `link(current, e)` 记录下游→上游边并即时做可达性环检测；移除失效的 `queued.has` 守卫 |
| ZSM-471 | 同一动作既逐条 `report(event,{props})` 又计时器合并计数上报，双通道重复；`orig(...args)` 未绑定 store；异步动作未等 settle 就取 `after`；`actions` 未校验 `store[name]` 是否函数 → 单通道：`merged` 记 `{ count, props 末值, timer }`，100ms 窗口内合并后一次 `report(event,{count,props,at})`；`orig.apply(store,args)` 保留 this；Promise 动作 `then` 成功采样、失败走 `_fail` 事件；`disable` 用 `Array.from(merged.keys())`（修 ASI 隐患）逐个 flush 并隔离异常 |
| ZSM-472 | half-open 无单飞控制，冷却结束后并发 call 全部穿透试探（非「试一次」）→ 增 `probing` 标志：进入 half-open 时只放一个试探，其余直接 `throw circuit-open`；成功/失败两路径均复位 `probing` |
| ZSM-480 | `getItem` 内 `this.removeItem` 依赖 this（解构调用即失效）；`setItem` 未实现 >5MB 分片；损坏 JSON 与业务对象无法区分 → 重写：`getItem/setItem/removeItem` 闭包实现不再用 `this`；按点击码点切分做 `shardBytes`（默认 5MB）分片 + `{ __opfsShards }` manifest，小状态回退单文件并清理旧分片；tmp+move 原子写保留；损坏 JSON/分片删除后返回 null；能力检测不可用返回 null |
| ZSM-483 | `entry?.error` 死分支 + 注释自相矛盾；且失败后 `modules` 保留 rejected Promise，重试永远抛旧错 → 拆 `cache`（已 resolve 命名空间）与 `inflight`（在途 Promise），`.finally` 删除 inflight，失败不写 cache，下次调用重新 import；并发共享同一 in-flight，每次调用仍独立执行 action |
| ZSM-490 | `pendingStart` 未使用；三段计时只实现两段；无 P95 分钟聚合、无长任务归因 → 重写：`inputMs`（交互→done）、`renderMs`（下一帧）、`stableMs`（等 `store.pendingCount()` 归零，10s 兜底），`totalMs` 与三段自洽；P95 分钟桶 `flush()` 上报 `interaction_p95`；慢样本（默认 >200ms）单独 `interaction_slow` 带 `pendingQueries` 与 `attribution.longTaskMs`（PerformanceObserver 可用时采集，不可用静默跳过）；`done()` 保持幂等 |
| ZSM-491 | 全局串行锁 `running` 忙时静默跳过该轮（漏检不补跑）；重复 `start()` 叠加定时器 → `chain` Promise 串行队列 + `queuedRun` 同名合并（排队不丢检、同项 tick 合并）；`execute` 单独抽出保持异常隔离；`stop()` 提为函数并在 `start()` 开头调用保证幂等 |
| ZSM-493 | 两阶段提交被破坏：`sandboxApi` 在 fixFn 执行期间就直接 `store[prop](...args)`，校验失败前真状态已被污染；`Promise.race` 定时器未清理；fixFn 异常直接抛出而非返回 `{ok:false}` → 白名单调用只 `calls.push` 记录不执行，校验通过后统一重放；`Promise.resolve().then(() => fixFn(...))` 捕获同步异常返回 `{ ok:false, reason, calls }`；`finally` 清理定时器；proxy 内加协作式 deadline 检查（注明同步死循环仍需 Worker） |
| ZSM-495 | `slow-set` 用同步 `while` 自旋卡死主线程（演练即故障本身）；`import.meta.env.PROD` 在非打包/测试环境不可用；后注入覆盖前注入层 → 异步拖慢（`await setTimeout(ms)`）；生产守卫改选项 `prod`（默认 false，调用方传 `import.meta.env.PROD`）；`wrap` 基于当前 `store[name]` 叠加、`originals` 只记最初值供 `clear()` 完整恢复 |
| ZSM-496 | 回切后 `drainQueue` 需调用方手动调用（排队写滞留）；在 backup 上读取失败仍再次 `backup.read` 形成重复兜底；`drainQueue` 无防重入 → 回切成功时自动 `drainQueue()`；`active !== primary` 读取失败直接抛出；primary 失败时 `failCount++`、`okStreak` 清零后再兜底读 backup；`drainQueue` 加 `draining` 防重入并返回 `{ drained }` |
| ZSM-497 | `eventual` 取 `pool[0]` 而非「最快源」→ 按 `lagMs` 升序取最小者（副本排序不改源顺序） |

## 3. 不改/维持通过（0 张）

- 本组台账 13 条全部落地为可验证修复，无维持项。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（ZSM-450 满分/空指标/扣分明细顺序与 top3 副本；ZSM-462 帧合并/末值/按 token 取消/整帧取消/high 立即；ZSM-466 拓扑序/批内去重/嵌套批/循环检测；ZSM-471 合并上报/末次 props/异步 settle/失败事件/异常隔离/disable flush；ZSM-472 三态/快速失败/半开单飞/成功复位；ZSM-480 原子写/无 tmp 残留/损坏清理/分片写读/缩容清分片/能力检测 null；ZSM-483 在途共享/每次执行/缓存/失败重试；ZSM-490 三段计时/幂等/慢样本/P95 聚合/归因；ZSM-491 串行/不丢检/幂等 start/告警与隔离/stop；ZSM-493 校验后重放/校验失败零污染/白名单拒绝/异常返回/超时；ZSM-495 prod 守卫/异步拖慢/clear 恢复/错误注入/叠加/泄漏；ZSM-496 切换阈值/排队去重/稳定回切自动 drain/二次兜底不重试；ZSM-497 最快源/bounded/健康踢出/strong 缓存/全失败）：`ALL OK`。
- 精确提交本批 13 张卡 + 本报告，未带入工作区其他未提交改动。
