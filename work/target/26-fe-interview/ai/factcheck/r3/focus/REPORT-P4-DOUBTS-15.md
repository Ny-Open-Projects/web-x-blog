# REPORT-P4-DOUBTS-15：P4 存疑逐条裁决 第十四批（g092）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g092 的 `P4-未标注需人工读` 共 **27 条**，全部为 `06-算法与手写` 目录下的 HW 手写代码卡（富文本/协作/OT/CRDT/表单与树）。
- 逐条读卡裁决：**确定缺陷修复：27 张卡**，无维持通过项。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式，覆盖 17 张核心卡，全部通过；过程中发现并修正了 4 个新引入/既存缺陷：HW-231 `focus` 初值误取数字导致 NaN、HW-234 删除区间右端判定错误（`pos + delta` 应为 `pos - delta`）、HW-247 `key` 定义被 span 替换吞掉、HW-269 `hello` 分支心跳续期被替换遗漏。

## 2. 修复清单（27 张）

| 卡片 | 修复点 |
|---|---|
| HW-230 | `roundtripTest` 引用的 `fromHTML` 跨卡未定义 → 卡片内实现白名单 `fromHTML`（过滤 script/style/事件属性、重建 marks），roundtrip 仅比 type/text/marks；补注 `esc` 覆盖双引号属性四字符即安全 |
| HW-231 | `norm` 先改 `r1` 再算 `r2` 时序隐晦、`extend` 以 `r2/c2` 为锚方向含糊 → 先取原值再排序归一化；引入 `anchor/focus` 固定端与活动端 |
| HW-232 | `onEdit` 一刀切清空整 block 装饰、单引号转义疑虑 → 按 diff 平移装饰区间（删空丢弃），补自包含 `esc` 并注明双引号属性无需转义单引号 |
| HW-234 | 删除分支多步赋值顺序耦合、码点声明与 UTF-16 实现不一致 → `a.start = min(a.start, pos)` + `a.end = max(a.start, end - overlap)` 简化；修正 `editEnd = delta<0 ? pos-delta : pos` 判定；边界对齐为 UTF-16 偏移 |
| HW-236 | `pointerdown` 未 `setPointerCapture`、`lastIdx=-1` 哨兵 → 捕获指针并在 `start` 即计算 `calcIndex`，`drop` 释放捕获 |
| HW-237 | 普通字符 `backspace.slice(0,-1)` 拆 emoji 代理对、`entities.size` 作 key 删除后碰撞、实体值含占位符 → `Array.from` 按码点回退；单调 `seq` 生成 key；序列化清实体值内 `\uFFFC` |
| HW-238 | `toggle` 依赖 `selBlockId` 与 `range.head` 一致性、`genId` 跨卡 → 默认 `selBlockId = range.head.blockId`，补自包含 `genId` 与宿主 doc 接口说明 |
| HW-242 | 同位插入 tie 两侧用同一方向违背 TP1、delete 被 insert 切分仅注释 → `shift` 加 `prio` 参数且 `a1/b1` 传相反优先级；删除区间被插入切分时拆成两段 delete ops |
| HW-243 | `serverOp` 在 `sync` 态无处理 → 本地无 pending 时直接 `applyLocal(op)` |
| HW-244 | 服务端变换方向依赖含糊 tie → `receive(clientRev, op, tie = -1)` 显式迟到 op 让位于已提交 op |
| HW-247 | 只检查 left 依赖、`flushWaiting` 在 `filter` 期间递归改 waiting → 新增 `#depsReady` 检查 left/right 双依赖；`#applyReady` 与 `apply` 分离，`flushWaiting` 迭代重扫不重入 |
| HW-250 | `resume` 无接收 handler、ack 单发未合并 → `receive` 处理 `resume` 补发与 `ack` 累积确认，发送侧统一发 `{ ack: peerNext-1 }` |
| HW-254 | `snapshotEvery` 上限裁剪可能删掉 `rev=0` 基础快照 → 淘汰时排除 `r !== 0`，保证基础快照常驻 |
| HW-255 | 插值 `0.2` 未按帧率归一 → `tick(dtMs=16.7)` 用 `1-(1-0.2)^(dtMs/16.7)` 归一 |
| HW-257 | `serverTs` 与 `Date.now` 混用、`deleteCell` 用 `null` 与空串混淆 → 维护平滑 `clockOffset` 统一主时钟；删除改 `deleted` tombstone 标记，`read` 区分 |
| HW-261 | 需求声明 `set(key,value,ts)` 但实现无外部 ts 注入 → 支持第三参 `ts` 并做 `max(ts, lastTs+1)` 单调钳制 |
| HW-266 | 未知 `action` 按 WRITE 判（fail-open）、`grant` 无 bits 校验 → 未知 action 返回 `false`，`grant` 限 `0..3` 否则 `RangeError` |
| HW-268 | `hashes` 随 record 无界增长、rev 语义混用 → 删除独立 hashes（log 自带 docHash 同步裁剪），注释明确 `stateDiff` 参数为 log 下标而非文档 rev |
| HW-269 | `leaderSeen` 只在 hello 续期、handover 无接收处理 → leader 的 hello/op/handover 均续期；`handover` 接收侧合并 `pendingOps` |
| HW-270 | 首轮全量交换已投递导致重传重复、`sort(()=>rng()-0.5)` 非均匀 → Fisher-Yates 均匀洗牌，按 op 唯一标识记录真实丢包，首轮跳过再由可靠层补投 |
| HW-272 | `move` do-while 越界后未回退/光标不 clamp → 越界即 `return`，循环仅跳过只读 |
| HW-277 | 左缘缩放公式绕、FS 只查前置未查后置 → `min(days, diffDays(end,orig.start)-1)` 保留至少 1 天；`checkConflicts` 补后继任务 FS 检查 |
| HW-281 | `buildDAG` 只取 `when` 第一个键、`setValueRaw` 断传播链 → 多条件 `when` 全部建边；`setValue` 递归触发下游并加 `_seen` 防环 |
| HW-282 | `restore` 在 `Math.min` 表达式内赋值 `maxReached`、只在 `next` 存草稿 → 拆开赋值并钳制步数上界；`prev` 同样持久化草稿 |
| HW-283 | 搜索命中节点的子级未展开 → `searchExpanded.add(n.id)` 同时展开命中节点自身子级 |
| HW-284 | 撤销 `inverse` 的 `idx:-1` 丢原位置、`validate` 未判源节点锁 → 记录 `origParent/origIdx` 供撤销；新增 `isLocked(dragId)` 校验 |
| HW-286 | 排序比较相等返回 -1 致不稳定、搜索大小写敏感 → 相等返回 0 保持原相对序；`filtered` 大小写不敏感 |

## 3. 不改/维持通过

- 本批 27 条均有可落地改动，无维持通过项。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟：`ALL OK`。
- 精确提交本批 27 张卡 + 本报告，未带入工作区其他未提交改动。
