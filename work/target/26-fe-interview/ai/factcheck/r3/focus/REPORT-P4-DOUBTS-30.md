# REPORT-P4-DOUBTS-30：P4 存疑逐条裁决 第二十九批（g107）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g107 共 **43 条**存疑（XP 系列 16 条 + SOFT 系列 27 条；组文件 43 张卡，全部可读）。
- 逐条读卡裁决：**确定缺陷/口径修复：7 张卡**（XP-399、XP-402、XP-410、XP-419、XP-421、XP-425、XP-426）；**不改/维持通过：36 条**（XP-396、XP-397、XP-398、XP-414、XP-422、XP-427、XP-428、XP-430、XP-431 + SOFT 27 条）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/t7.mjs`，读卡片 md 抽 `javascript` 围栏后 `new Function` 注入 stub 环境/假定时器/假 Date），覆盖 7 张改动卡，`ALL OK`。
- 冒烟额外暴露并顺带修复 1 处存疑未点名的缺陷：XP-399 先自增间隔再调度导致首次等待为 3s（题面「每 2s 调 pollFn、递增 2s→3s→5s」），改为先按当前间隔调度再递增（2→3→5 封顶 5s）。

## 2. 修复清单（7 张）

| 卡片 | 修复点 |
|---|---|
| XP-399 | `stop()` 只清 timer，in-flight 的 `pollFn` 返回后仍会继续排下一次定时（停止失效）；restart 残留 `errors`/`t0`；首次等待非 2s → 增 `_stopped` 标记：`start` 重置 `_stopped/errors/t0`，`tick` 入口与 await 返回后、catch 分支均检查 `_stopped` 直接返回；`stop()` 置 `_stopped=true` 再清 timer；调度改为「先按当前 `_interval` 排定时，再按 2s→3s→5s 递增」 |
| XP-402 | 淘汰为 FIFO（`delete keys().next()`）与评分点 LRU 不符；题面 `shift(direction)` 未实现 → `monthData` 命中改为 `delete+set` 刷新 LRU 位置，淘汰最久未用；`window` 记录 `center`，新增 `shift(direction = 1)` 平移中心月并复用缓存返回新月数组 |
| XP-410 | `destroy()` 在 `bind` 前调用会 `removeEventListener(undefined)`；卸载后已排队的 rAF 仍触发 `maybeLoad` → 增 `_destroyed` 标记：`bind` 复位、rAF 回调与 `maybeLoad` 入口检查；`destroy` 先置旗标，仅当 `_handler` 存在时才移除并置 `null` |
| XP-419 | 回填消息绕过队列上限；重复 seq 直接覆盖而非丢弃；补拉失败无缺口标记；只补第一个缺口、回填后不续补 → `add` 重复 seq 早退丢弃；抽 `trim()` 在 add 与回填两处统一守 `maxQueue`；抽 `checkGap()` 以 `${from}-${to}` 去重，回填后若出现新缺口继续补（同缺口不再递归，防死循环），失败时 `gaps.push(gap)` 留标记；`flush` 注释修正并在清队后复位 `gaps` |
| XP-421 | `catch` 里的整包兜底若下载/校验/写入再抛错会外泄异常（`apply` reject）而非返回 rollback → 整包分支包 `try/catch`，失败记 `full-fail` 后统一返回 `{ ok: false, rollback: true }` 保留原版本 |
| XP-425 | `drawText` 末行直接 `line.slice(0, -1) + '…'` 会多删字符且省略号更宽时仍溢出；`convertToBlob` 仅 OffscreenCanvas 有，DOM canvas 报错 → 逐字符回退直到 `out + '…'` 不超 `maxW`；导出优先 `convertToBlob`，否则回退 `toBlob(cb, 'image/jpeg', 0.9)` 并以 Promise 包装（空 blob 则 reject） |
| XP-426 | 连败 3 次后 `if (f >= 3) return` 永久暂停（题面 10 分钟自动恢复未落地）；`sleep` 未定义导致每次采样必抛错；`sleep(3000)` 竞速在探针正常完成时仍挂 3s 定时器 → 新增 `withTimeout(promise, ms)` 用可清除定时器并在 `finally` 清理；`pausedUntil` Map 记录暂停截止，满 10 分钟清零失败数恢复采样，连败 3 次再设新的暂停窗口 |

## 3. 不改/维持通过（36 条）

- `XP-396`：`ready` 按 `startsWith(route + '@')` 配对最早未结算 start 为 FIFO 语义（并发同路由按序结算），p75 取 `floor(len*0.75)` 为口径示意，维持。
- `XP-397`：`threshold * 3` 为三通道差值和的等价阈值，`pct` 相对抽样像素且题面已声明抽样可配，alpha 忽略，维持。
- `XP-398`：`refresh(api)` 单飞共享首个 Promise 为口径，`multiDevice=false` 踢旧只记录返回值（旧设备由服务端 kick 事件 `onKick` 清空）为客户端语义示意，维持。
- `XP-414`：未命中采样的错误不记指纹（下轮重掷）为口径可辩，指纹截断 60 字符为示意，维持。
- `XP-422`：实现正确（对象身份过滤 OOM 会话、P95 基线、样本门槛 ≤5 判 insufficient、无 perf 跳过），维持。
- `XP-427`：存疑描述滞后——当前卡已实现 `replace`（旧页按 pop 结算一次 + 新页入栈，带 `stayMs`），report 按 pop 结算、`depth` 取栈深，维持。
- `XP-428`：`DEFAULT_CITY` 为常量示意；缓存命中不计失败、连败 3 次延长降级、来源标注齐全，维持。
- `XP-430`：存疑描述滞后——当前卡已按 `Number.isFinite` 处理缺失指标（按 0/达标参与）、已用 `RANK {差,良,优}` 稳定排序；`crash` 取最差样本为保守口径可辩，维持。
- `XP-431`：存疑描述滞后——当前卡已实现同日多条取均值（`byDay` 聚合）并按聚合后日期数再判样本门槛，`denom === 0` 返回 insufficient，维持。
- `SOFT-002/003/011/015/023/034/039`：text 块，方法论话术无代码可执行项、无事实性技术断言，维持。
- `SOFT-050`：mermaid 为本域决策流程图（非异章残留），总包核算公式为经验口径，维持。
- `SOFT-078`：其余内容合理，残留导航行已清，维持。
- `SOFT-090/099/101/102/103/107`：text 块，话术模板无技术断言，维持。
- `SOFT-1002/1005/1011/1017/1026/1030/1032/1039/1046/1051/1053/1066`：两套编号体系为既有格式，内容为晋升/跳槽方法论，无事实核验项，维持。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（7 张改动卡：XP-399 递增轮询/stop 丢弃 in-flight/连错/超时/restart；XP-402 闰年与周一为 0/firstWeekday/shift 复用/LRU 淘汰；XP-410 首屏自动加载/rAF 节流/destroy 前后；XP-419 补缺口/重复丢弃/并发去重/失败标记/上限/防死循环；XP-421 diff 与整包兜底及兜底失败收口；XP-425 省略号不溢出/Offscreen 与 DOM canvas 导出/cover 裁剪；XP-426 错峰/清超时定时器/连败暂停与 10 分钟恢复/超时判失败/stop）：`ALL OK`。
- 精确提交本批 7 张卡 + 本报告，未带入工作区其他未提交改动。
