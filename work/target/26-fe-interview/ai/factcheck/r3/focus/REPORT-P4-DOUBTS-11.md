# REPORT-P4-DOUBTS-11：P4 存疑逐条裁决 第十批（g085~g086）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g085~g086 的 `P4-未标注需人工读` 共 **23 条**（g085 13 条 + g086 10 条），全部为 `06-算法与手写` 卡片。
- 逐条读卡裁决：**确定缺陷修复：23 张卡**；其中 ALG-300 属于「原型合理 + 可增强」，通过注入确定性 `rng` 与未知档位兜底一并收敛。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式（非复刻逻辑），覆盖 ALG-282/294/296/302/304/330/346/357/360/362/368/374/377/317 共 14 张核心卡，全部通过。过程中发现并修正了 3 个新引入/既存缺陷：ALG-362 `deduct` 起始天误用 `firstAtLeast(x)` 且跳天、ALG-368 选型表注释被替换误吞、ALG-374 闭合代码围栏与 `color` 命中段起点的边界。

## 2. 修复清单（23 张）

| 卡片 | 修复点 |
|---|---|
| ALG-282 | `#bloom` 声明后无赋值入口 → 构造器注入 `bloom`（含 `has`）并补 `l1Ttl/l1Cap`；`#l1` 与 `#negative` 加容量上限 + LRU 近似淘汰，防长会话内存无界 |
| ALG-288 | `signal` 参数全程未用 → 透传至 `#loadLevel`，进入前/取缓存前/加载完成后均检查 `signal.aborted`，与 `seq` 共同判 `AbortError` |
| ALG-291 | `#recomputeHalf` 定义后从未调用 → 新增 `toggleChecked` 与 `refresh` 内 `#recomputeHalfTree` 自底向上重算，维护 `#parentOf/#nodes` 索引，半选传递真正接线 |
| ALG-293 | 显式 `delay` 在 `base + node.delay` 与 `offset += duration + delay` 双计 → 改为 `delay = base + (node.delay ?? 0)`、`offset += span(node)`（并行组取最长分支） |
| ALG-294 | `canRetry` 每次重置 `periodStart` 丢弃碎片分钟 → 仅消费已计入的整点 `periodStart += (add / refillPerMin) * 60000`，高频调用下预算也能滚动回填 |
| ALG-295 | 默认 `countChildren` 把内部节点结构数计入聚合 → 改为只计叶子 `(n.children?.length ? 0 : 1)`；递归透传 `countChildren` 并补 `!node` 防御与首读建缓存开销说明 |
| ALG-296 | `closed` 态也 `#probes++`、半开首个成功即闭合 → 仅半开期计探测名额，新增 `#passes`，`probeCount` 个探测全成功才 `closed`，冷却结束重置两个计数 |
| ALG-300 | `Math.random` 非确定性、`TIER[tier]` 未知档位 → 注入 `rng = Math.random`（测试可固定种子复现），未知档位回退 `1x` |
| ALG-302 | 文案称首字符索引但只有 `byLength` 且无构建代码 → 补 `buildSuggestIndex` 同时构建长度桶与 `byFirst` 倒排，`suggest` 取两者并集（不漏首字母输错），文案与实现对齐 |
| ALG-304 | 缺口补发依赖新乱序消息重启 timer → `#gapTimeout` 请求补发后按 `gapTimeout` 自武装重试（`maxGapRetries`），耗尽才跳过缺口并 flush 缓存段 |
| ALG-305 | `queueMicrotask(end())` 近似不严谨、栈未配对会错位 → `end()` 空栈守卫；新增 `record(name, ms)` 接 React Profiler `actualDuration`（commit 后实测），手写 `start/end` 才做 `childrenMs` 扣除 |
| ALG-308 | 降级回顶部与锚点>比例>裸值链仅注释 → `saveScroll` 记录 `anchorId/anchorTop/count`，`restoreScroll` 实现 volume>10x 或 ratio>0.9 回顶部，再按锚点/比例/裸值依次恢复，含 `CSS.escape` 防护 |
| ALG-317 | `.replace(/–|-/, '- ')` 依赖 locale 连接符、`daysAgo` 按 end 算 → 去掉手写替换直接用 `Intl.formatRange` 本地化连接符；相对天数按 `start` 计算（"3 天前至昨天"） |
| ALG-327 | `name.includes(keyword)` 与小写 `kw` 口径不一致 → 原文统一转小写；补 `pinyinIndex` 构建期样例结构 `{ full, abbr }` |
| ALG-330 | 按位对比顺序漂移整段错报、缺元素永不触发 → 补 `lcsLength`，按共同元素相对顺序判漂移，基线全出现或目标全部回调即对比并输出 `missing/drift` |
| ALG-336 | 耦合 `allSettled` 无超时、独立块失败 unhandled rejection → 增 `withTimeout` 并清理定时器，独立块 `.catch(onError)` 隔离，耦合块输出 `error` 字段 |
| ALG-346 | `chunks.sort` 原地改调用方数组、空 chunks 建议拼 `undefined` → `[...chunks].sort` 拷贝排序，空明细给兜底文案，大小格式化补 `?? 0` |
| ALG-357 | `merge` 漏返回 `len` 导致上层 `pre === len` 判断失效、查询无钳制/空区间 → `merge` 上卷 `len`，`query` 钳制到 `[0,n-1]` 并对 `ql>qr` 返回零值节点 |
| ALG-360 | `vals.indexOf(v)` O(n)、离散化域外值静默插入 → 二分 `lowerBound` 求 rank、域外值抛错、`kth` 越界返回 `null` |
| ALG-362 | 部分节点用整段 `t[node]` 参与剪枝偏保守、扣减分配仅定位无实现 → `#descend` 只取 `[ql,qr]` 与左半段交集的和；新增 `setDay` 与 `deduct` 逐天扣减并返回 `spent/remaining/stopDay` |
| ALG-368 | DoubleBIT 0-based 与 1-based 混用、差分终点越界靠巧合 → 显式 0-based 推导（`b2` 记 `Σ d[j]*j`，`prefix = b1*(i+1)-b2`），BIT 容量 `n+2` 且 `add/sum/range` 钳制下标 |
| ALG-374 | `split` 线性扫段、`pos > 1e9` 硬编码 → 维护有序 `starts` 表 + 二分 `#lowerBound` 定位，上限随构造参数 `n`；`assign/color` 同步维护起点表，修正 `color` 命中段起点边界 |
| ALG-377 | 双字段版无懒标记、未演示双树取舍 → 补 `DualLazyTree` 区间加版：共用一份 `lazy`，`apply` 中 `sum` 乘 `(r-l+1)`、`max` 只加 `add`，落点说明「sum 需 len、max 不需」 |

## 3. 不改/维持通过

- 本批 23 条均有可落地改动，无维持通过项。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟：`ALL OK`（含布尔逻辑、异步/定时注入、段树与 BIT 数值验证）。
- 精确提交本批 23 张卡 + 本报告，未带入工作区其他未提交改动。
