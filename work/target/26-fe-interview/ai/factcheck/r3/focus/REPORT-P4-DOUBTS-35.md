# REPORT-P4-DOUBTS-35：P4 存疑逐条裁决 第三十四批（g112）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g112 共 **14 条**存疑（覆盖 16 张卡，全部为 ZSM 系列；组文件 45 张卡）。
- 逐条读卡裁决：**确定缺陷/口径修复：13 张卡**（ZSM-310、ZSM-401、ZSM-405、ZSM-407、ZSM-414、ZSM-415、ZSM-417、ZSM-418、ZSM-420、ZSM-425、ZSM-426、ZSM-437、ZSM-438）；**不改/维持通过：3 张卡**（ZSM-305、ZSM-404、ZSM-419）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg112.mjs`，读卡片 md 抽围栏代码后 `new Function` 注入 stub），覆盖 13 张改动卡，`ALL OK`。

## 2. 修复清单（13 张）

| 卡片 | 修复点 |
|---|---|
| ZSM-310 | `patch` 广播 state 全量而非增量；且远端 `patch`/`sync-snapshot` 应用后未刷新 diff 基线，导致下一次本地写入把远端改过的字段也当增量再广播 → 抽 `prevState` 基线（初始 `store.getState()`，远端 apply 后同步刷新），本地订阅仅按浅比较出变化字段（消失字段置 `undefined`），无变化不广播 |
| ZSM-401 | `add` 去重命中时 `return dup.promise ?? dup.resolve`，兜底分支会把 resolve 函数当 Promise 返回；`promise` 靠回调内 push 后再回填，存在中间态 → 先 `new Promise` 再 `pending.push({ item, resolve, reject, promise: p })`，去重直接 `return dup.promise` |
| ZSM-405 | `running`/`stopped` 双标志冗余；`stop()` 后旧 loop 在 `start()` 重启后会与旧批次并存；同步 resolve 的 `fetchDelta` 会微任务热循环 → 改单标志 `running` + 批次令牌 `runId`（`start` 取号、`stop` 作废；快照期间被 stop 则不启 loop；`await fetchDelta` 后校验令牌），成功路径加 `setTimeout 0` 节拍让出宏任务 |
| ZSM-407 | `record` 订阅回调 `(s, _p, patch)` 与常规 `(state, prev)` 签名不匹配，`patch` 实际为 `undefined`，回放全是空写入 → 记录回调改单参 `(s)`，与 `prev` 比较去重后记录触发后的完整状态（浅合并可直接回放）；补 `isReplaying()` 回放态标记 |
| ZSM-414 | `countListeners()` 恒 0 占位、扇出恒 0 → 包装 `subscribe` 维护 `active` 计数并包裹退订递减，`setState` 直接记录 `stats.active` 为扇出；删除 `countListeners`；`reset` 改为清零各 listener 次数与 fanout/minGap（不丢弃活跃订阅记录） |
| ZSM-415 | `deepEqual` 定义未使用、深相等引用稳定未落地 → 新增 `stableRef`：与上次输出深相等时复用旧引用，不同才替换；primary/fallback 两分支均走该函数 |
| ZSM-417 | 模块级 `window.addEventListener('online', () => engine.flush())` 引用未定义 `engine` 会抛 ReferenceError；`dead` 入队两种形态不一致（`{ op }` vs `{ id, op, tries }`）→ 监听迁入 `createOfflineQueue` 内绑定并返回 `destroy()` 卸载；`nextId()` 兼容无 `crypto.randomUUID` 环境；在线失败与离线重放失败统一入 dead 为 `{ id, op, tries: retries + 1 }` |
| ZSM-418 | `report` 未定义（不一致分支调用会抛 ReferenceError，采样上报失效）；2% 阈值硬编码 → 提供 `defaultReport`（`console.warn`）并支持选项注入 `report`；`mismatchLimit` 选项化（默认 `0.02`） |
| ZSM-420 | 异常隔离 `catch` 内调用未定义 `report`，handler 抛错会变成 ReferenceError 炸掉总线 → 改为 `console.warn?.('bus_handler_error', e)`，隔离真正生效 |
| ZSM-425 | cleanup 隔离 `catch` 内调用未定义 `report`，一个清理抛错会中断后续清理 → 改为 `console.warn?.('cleanup_error', e)` |
| ZSM-426 | `seen` 超 1000 整体 `clear()` 会放行全部已处理事件（重复消费）；`report` 未定义 → 改有界 FIFO：超 `maxSeen` 只淘汰最旧 id；提供 `defaultReport` 并支持注入 `report`、`maxSeen` |
| ZSM-437 | `useFlag` 的 `useRef(gate.snapshot()).current` 永不刷新（首渲染后 flag 变化永远读旧值）→ 每次渲染取 `gate.snapshot()`（同批次一致），并用 `useReducer` 强刷 + `useEffect` 订阅 `gate.onChange`（strict flag 抛错时捕获不订阅），返回值 `snap[key] ?? gate.get(key)` |
| ZSM-438 | 橙线「强制淘汰无论订阅」仍 `filter(subs === 0)`，实际未强制；`report` 未定义（红/橙线抛 ReferenceError）→ `evictLRU(limit, force)`，橙线 `force = true` 淘汰已订阅条目并在上报中带 `evicted` 计数；红线/橙线上报改走 `defaultReport`（`console.warn`） |

## 3. 不改/维持通过（3 张）

- `ZSM-305`：`_id` 过滤在 BroadcastChannel 主路径为冗余防护、storage 降级路径不触发同页 storage 事件；评分点已说明其用于防重复消费场景，且收发 JSON 校验/退订/消息结构一致，口径可辩，维持。
- `ZSM-404`：存疑描述滞后——当前卡已实现「写后回读二次确认」（`if (read()?.holder !== id) return false`），过期判定、心跳续约、只删自己的锁、pagehide 释放齐全，维持。
- `ZSM-419`：`invert(patch)` 在注释中已声明为「由 patch 类型生成逆操作」的示意 helper（`// invert(patch)：...`），undo 分组逻辑（逆序逆放、patch 栈）完整，按示意口径维持。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（ZSM-401 去重共享 Promise/整批 reject/并发批次；ZSM-405 基线+增量+stop 静默+重启+快照期间 stop；ZSM-407 录制完整状态/快照回放/倍速完成/isReplaying；ZSM-414 扇出计数/退订/重置/循环告警；ZSM-415 三策略与引用稳定；ZSM-417 离线入队/flush/dead 形态/online 触发/destroy；ZSM-418 一致与不一致/回退/自定义阈值；ZSM-420 通配符/冻结/异常隔离/退订；ZSM-425 LIFO 与异常隔离；ZSM-426 幂等/排序/删除/未知域/有界 seen/异常隔离；ZSM-437 快照拷贝/strict/useFlag 热切重渲染；ZSM-438 三级水位/橙线强制/上报计数/touch；ZSM-310 启动 sync-request/增量 patch/远端不回环/断档/快照版本比较/基线刷新）：`ALL OK`。
- 精确提交本批 13 张卡 + 本报告，未带入工作区其他未提交改动。
