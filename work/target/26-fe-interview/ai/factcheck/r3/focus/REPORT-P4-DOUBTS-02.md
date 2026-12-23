# REPORT-P4-DOUBTS-02：P4 存疑逐条裁决 第一批（g001~g010）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 `P4-未标注需人工读` 共 1229 行，扣除非卡片汇总备注行后约 1168 条卡片存疑；此前 `REPORT-P4-FIX-01.md` 已修复 42 张硬缺陷。
- 本批取 **g001~g010 共 38 条** P4 存疑，逐条读对应卡片正文/代码/评分点裁决，分为四类：
  1. **确定缺陷**：代码或正文存在可验证的错误（未声明变量、逻辑反了、状态机错乱、算法索引错位、竞态、权限边界缺失、与追问/评分点自相矛盾、伪 API、假幂等、除零、未 await、Hook 规则违反等）→ 修复。
  2. **已处理**：该卡已在 `REPORT-P4-FIX-01.md` 的 42 张修复清单中解决。
  3. **误报**：存疑描述与实际代码不符，或属于可接受的示意写法。
  4. **示意可接受**：教学骨架省略跨卡 helper，不影响主逻辑，不改。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。

## 2. 修复清单（26 张）

| 分区 | 卡片 | 修复点 |
|---|---|---|
| 06-算法与手写 | HW-045 | 卸载 cleanup 中的 `setState` 为 no-op，删除误导性的 `latestRef` 同步 effect 并修正注释 |
| 06-算法与手写 | HW-101 | 缓存命中分支漏了复位 `state.loading[field] = false`，导致 loading 常驻 |
| 06-算法与手写 | HW-163 | 失败探针成功后复用同一 `src` 仍命中失败缓存 → 探针 onload 返回 `probe.src`，成功后改设 `img.src = okSrc` |
| 06-算法与手写 | HW-195 | 熵估算「16 位/60 位」自相矛盾 → 改为「约 70 位（毫秒时间戳约 41 位 + 计数器 + 6 位 36 进制随机约 31 位）」 |
| 06-算法与手写 | HW-211 | 富文本 marks：插入点之后的已有区间未右移、跨点区间未扩张；`normalizeMarks` 改为按端点 split 重叠再合并相邻 |
| 06-算法与手写 | HW-248 | CRDT 版本时钟用单标量无法表达并发 → 改为 `site -> Map(originSite -> maxCounter)` 向量，`observe(site, vector)`、`canCollect` 逐站点向量比较 |
| 07-架构与设计 | ARC-043 | MF shared singleton 协商失败默认应 warn 并挑可用版本继续（仅 `strictVersion` 抛错），正文与追问同步修正 |
| 07-架构与设计 | ARC-337 | img `style` 缺 `transformOrigin: '0 0'`，缩放中心公式不成立 → 补上 |
| 07-架构与设计 | ARC-803 | `versionOk` 字符串比较 `'1.10' < '1.9'` 误判 → 改 semver 分段比较 `cmpVer` |
| 09-垂直方向 | AV-092 | 注释 `wss` 与正文「走 HTTP/3」矛盾 → 改 `https://（走 HTTP/3）`；writer 补 `await writer.ready` 与 `await writer.write(...)` |
| 09-垂直方向 | AV-439 | PlayerStats 补 `resize` 监听、`flush()`、`destroy()`，report 返回 `{ ...this.q }`，监听函数保存引用便于解绑 |
| 09-垂直方向 | XP-079 | RN 侧 storage `get` 返回非 Promise → 改 `Promise.resolve(mmkvStorage.getString(k))` |
| 11-软技能与求职 | SOFT-016 | 红线 3「编一句真话」与语境相反 → 改「编一句假话」 |
| 12-状态管理新范式 | ZSM-001 | store API 中不存在的 `destroy` → 改 `getInitialState` |
| 12-状态管理新范式 | ZSM-522 | 追问钩子误称 redux 中间件即含 DevTools → 改为「只提供 dispatch 协议与 `dispatchFromDevtools` 标记，连 DevTools 仍需 devtools 中间件」 |
| 12-状态管理新范式 | ZSM-524 | transact 内层重复开新日志，回滚丢外层变更 → 仅最外层开日志、内层共享同一数组，回滚按 `logStart` 截断 |
| 12-状态管理新范式 | ZSM-531 | 命令栈撤销重做只维护 past/present/future，label 数组不同步 → 增 `pastLabels`/`futureLabels` 并同步维护，`labels()` 返回副本 |
| 12-状态管理新范式 | ZSM-535 | `create(async () => ...)` 返回 Promise 导致 store 不可用 → 改同步 initializer + `fetchOrders().then(orders => useShop.setState(normalize(orders)))` |
| 12-状态管理新范式 | ZSM-547 | 虚拟滚动 `findStart` 无实测高度时仍逐行累加 O(n) → 全估高时 O(1) 回退 `floor(scrollTop / estimated)`；修正 window 中 overscan 被减两次 |
| 12-状态管理新范式 | ZSM-581 | 镜像器按 `seq` 比较跳号时丢弃中间增量 patch → 改按 `reqId <= lastApplied` 顺序应用 |
| 12-状态管理新范式 | ZSM-572 | 探针去重要求 seq 相同导致重复采样 → 改为时间窗内指纹相同即合并 |
| 12-状态管理新范式 | ZSM-594 | refresh 单飞仅进程内生效，多 tab 仍并发 → 改 `navigator.locks.request('auth-refresh', run)` 跨 tab 互斥 |
| 12-状态管理新范式 | ZSM-579 | zustand subscribe 回调用了不存在的第三参 `meta` → 改 `(s, prev)` 两参，用 `applyingRemote` 与 `diff(prev, s)` 判断来源 |
| 12-状态管理新范式 | ZSM-606 | 探针在渲染副作用里计时，与 Profiler 配对错位 → 改为状态层同步计时 + `window.__pendingState` 与 Profiler `onRender` 异步配对 |
| 12-状态管理新范式 | ZSM-634 | `query.isStaleByTime(query.options.staleTime)` 漏传参数，恒用默认 staleTime → 补传 `staleTime` |
| 12-状态管理新范式 | ZSM-649 | `hashKey`/`sortish` 对 Date/Map 等实例也按对象键排序 → 新增 `isPlainObject`，仅普通对象走排序键，其余交给 `JSON.stringify` |

## 3. 已处理（11 条）

以下存疑对应卡片已包含在 `REPORT-P4-FIX-01.md` 的 42 张修复清单中，本批复核确认无需重复修改：

`ALG-340`、`HW-042`、`HW-108`、`HW-235`、`HW-251`、`HW-318`、`HW-367`、`HW-396`、`ARC-078`、`ZSM-447`、`ZSM-635`。

## 4. 误报 / 示意可接受（1 条）

| 卡片 | 存疑 | 裁决 |
|---|---|---|
| AV-012 | MSE 播放器 `sourceopen` 后 append 时序疑似竞态 | 误报：示例按 `sourceopen` 事件回调内建 SourceBuffer 并 append，时序正确；其余为示意性省略，不改 |

## 5. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 精确提交本批 26 张卡 + 本报告，未带入工作区其他未提交改动。
