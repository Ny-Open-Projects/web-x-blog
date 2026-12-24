---
title: [1241] 笔试手写：实现并发 span 的 self 时间计算（并行感知）
date: 2026-11-17
categories: [AI与Agent]
tags: [前端面试, 笔试题, 多Agent]
type: 笔试题
---

## 1241：笔试手写：实现并发 span 的 self 时间计算（并行感知）

**答**：实现 waterfall(trace)：trace.spans 为 { name, start, end, parent? }[]。对每个 span 计算 self：扣掉「子区间并集覆盖时长」——完全并行重叠时等于最长子时长、串行时等于各子时长之和、部分重叠时等于并集，故统一写 self = total - union(子区间)；判定并行：子区间存在重叠。输出 { rows: [{ name, total, self, mode: 'serial'|'parallel'|'leaf' }] }。

```js
function waterfall(trace) {
  const children = new Map();
  for (const s of trace.spans) {
    if (s.parent) (children.get(s.parent) ?? children.set(s.parent, []).get(s.parent)).push(s);
  }
  return trace.spans.map(s => {
    const subs = children.get(s.name) || [];          // span 没有 id，parent 记的是父 span 的 name
    if (!subs.length) return { name: s.name, total: s.end - s.start,
      self: s.end - s.start, mode: 'leaf' };
    const iv = subs.map(c => [c.start, c.end]).sort((a, b) => a[0] - b[0]);
    let covered = 0, cur = iv[0], parallel = false;
    for (let i = 1; i < iv.length; i++) {
      if (iv[i][0] < cur[1]) { parallel = true; cur[1] = Math.max(cur[1], iv[i][1]); }
      else { covered += cur[1] - cur[0]; cur = iv[i]; }
    }
    covered += cur[1] - cur[0];                      // 子区间「并集覆盖时长」
    const total = s.end - s.start;
    // self = total - 并集覆盖时长：串行时并集 = 各子时长之和；完全并行重叠时并集 = 最长子时长；
    // 部分重叠（A[0,10]、B[5,15]）时并集 = 15，扣最长子时长(10) 会高估 self
    const sub = covered;
    return { name: s.name, total, self: total - sub,
      mode: parallel ? 'parallel' : 'serial' };
  });
}
```

**评分点**：
- 并行/串行的区分语义（统一扣子区间并集覆盖时长：完全并行 ≈ max、串行 = sum——纯串行版会高估 self 消耗，部分重叠时只扣 max 同样会高估 self）
- 重叠检测（区间合并后判定）
- leaf 的 self = total
- 能讨论：真实分布式 trace 的 span 语义（宽度优先聚合）、async 边界的进阶（span 状态机）

