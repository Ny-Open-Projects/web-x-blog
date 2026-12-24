# REPORT-P4-DOUBTS-62：P4 存疑逐条裁决 第五十三批（g139）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g139 共 **11 条**存疑（AGT-1162、1182、1183、1187、1188、1190、1198、1204、1208、1211、1218），均位于 `22-Agent前端专题/02-Agent开发/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 11 张**（全部），其中代码修复 6 张（AGT-1162、1182、1188、1198、1204、1218），文本对齐 5 张（AGT-1183、1187、1190、1208、1211）。无台账滞后。
- 本批只做局部语法校验与实抽冒烟，全库复扫由主会话统一执行。

## 2. 修复清单（11 张）

| 卡片 | 修复点 |
|---|---|
| AGT-1162 | 每轮消融后只 `on(k)`，被 `cascadeOff()` 联关的下游组件未恢复，组件多于两个时后续轮次基线被污染 → `cascadeOff()` 返回被联关下游清单，轮末 `cascaded.forEach(c => on(c))` 一并恢复 |
| AGT-1182 | `pool` 初值 total 且 ok 路径不扣 pool（全局上限实为 2×total）；release 只加 pool 不减 alloc（未用预算重复计入）→ pool 语义改为「回流池」：初值 0，只存提前完成回流的未用预算；borrowed 按缺口（tokens − 本步剩余）从池借、本步剩余清零；release 从本步 alloc 转入池。守恒式 Σalloc + pool = 总预算 − 已花，冒烟验证 |
| AGT-1183 | 评分点池公式「total − 已分配剩余之和」与题面/实现「未分配 + 其他步骤剩余的 50%」不一致 → 评分点改为与题面一致表述（借池 1.5×total 上限为题面 50% 借用设计的固有属性，非缺陷，不改代码） |
| AGT-1187 | 题面写「z > 3」，实现与评分点用 `Math.abs`（偏离任一侧都算）→ 题面改为「z 超过 3（取绝对值，偏离任一侧都算）」 |
| AGT-1188 | key 为三要素整体 hash，无法按版本前缀清理，与答文「模型升级按版本前缀批量清理」相抵 → key 改为 `模型版本:预处理版本:hash(规范化文本)` 结构（版本作前缀），清理改 `deleteByPrefix(OLD_VER + ':')`；答文 key 公式同步更新 |
| AGT-1190 | 题面签名写 `health(edges)`，代码为 `health(nodes, edges)` → 题面改 `health(nodes, edges)` 并注明 nodes 为注册表传入的节点全集 |
| AGT-1198 | 告警函数名 `alert` 与浏览器全局 `alert` 同名（第二参 `{q, sim}` 被忽略）→ 改名 `driftAlert`，并注明为监测 SDK、勿用 alert |
| AGT-1204 | 三处：① 示例 15 条短消息达不到 compactAt=1500，两行输出完全相同 → 示例改 30 轮长文本（'明细'/'闲聊'.repeat(100)）并补 rolling 输出，压缩真实触发；② 非订单轮含序号数字，entity 把全部轮次当关键轮 → 非订单轮改为不含数字/ID 的文案；③ keptOriginal 每次压缩按行数累加（同一轮重复计数）→ 改 `keptSet`（按行文本去重，且排除 `[摘要]` 行） |
| AGT-1208 | 题面写 closed「reject + fallback 到 rule 检测」，代码 closed 直接 reject（fail-closed 语义，卡内示例一致）→ 题面改为「closed -> reject（记 failClosed，不做 rule 回退——fail-closed 语义）」 |
| AGT-1211 | 题面写 `apply(patch)`，代码为 `apply(id, patch)` → 题面签名对齐 `apply(id, patch)` |
| AGT-1218 | 题面要求的「胜者每 3s 发心跳」「9s 无心跳重新 claim」完全未实现（无定时器，领导者退出后无人接管）→ 补齐：`_startHeartbeat()`（胜者 3s 心跳）、`_startWatch()`（输者监听心跳，9s 超时自动重新 claim；退位时停止自己的心跳）；claim/仲裁路径接入两条定时器生命周期 |

## 3. 不改 / 台账滞后

- 无。本批 11 条全部修复。

## 4. 验证

- 局部语法校验：`scoped_check.js /tmp/touched_g139.txt` → `touched 11 blocks 11 fails 0`。
- 实抽代码冒烟（`/tmp/tg139.mjs`，TS 块经 esbuild transformSync 后执行，覆盖 11 张改动卡）：`g139 ALL OK`。要点：AGT-1162 每轮消融后 rerank/compress 全部恢复 on；AGT-1182 ok/borrowed/stop 三态 + 回流借池 + 守恒（Σalloc+pool=42=100−58）；AGT-1183 借池触发与负债记录；AGT-1187 向上/向下偏离均 soft、FORBIDDEN 硬拒、分位数插值 2.5；AGT-1188 规范化同 key 合一、版本前缀 key、升级后按前缀清空；AGT-1190 孤立/环检测（D 孤立、A→B→C→A 环）；AGT-1198 driftAlert 收到完整 `{q, sim}` 第二参；AGT-1204 none 不压缩（keptOriginal=0）、rolling 只留尾部、entity 只留 10 个订单轮且去重；AGT-1208 closed reject / open degraded / 命中规则 block；AGT-1211 apply(id,patch) 单条回滚不污染、重复回滚幂等；AGT-1218 双 tab 选主（a 胜）、心跳触发、B 超时重竞选后仲裁仍归 a、更小的 0 号页签加入后全体退位认主。
- 全库复扫由主会话统一执行（本报告不含）。
