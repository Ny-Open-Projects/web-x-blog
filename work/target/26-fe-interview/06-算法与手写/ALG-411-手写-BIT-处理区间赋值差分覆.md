---
title: [ALG-411] 手写 BIT 处理区间赋值（差分+覆盖标记）：批量开关
date: 2026-11-21
categories: [场景算法]
tags: [前端面试, 笔试题, 15]
type: 笔试题
---

## ALG-411：手写 BIT 处理区间赋值（差分+覆盖标记）：批量开关

**答**：
- 题目：配置开关序列，操作「区间 [l,r] 全部设为 on/off」与「单点查」。BIT 不直接支持赋值（不可减），本实现改用有序染色段表 + 二分定位（珂朵莉树思想）；若查询远多于赋值且段长可控，才逐点更新 BIT。
- 思路：工程务实解，如果赋值操作远多于查询：维护有序段（珂朵莉树思想，ALG-374）；如果查询多：每段赋值改写 BIT 逐点（区间长度可控时 O(len log n)）。讲清 BIT 不适合赋值的本质（不可减）。
- 评分点：BIT 不支持赋值的本质（max/assign 不可减）；改写逐点的适用条件；果断换珂朵莉/线段树。

```javascript
class AssignSegments {                                     // 赋值场景的正确选型：有序段表 + 二分
  constructor(n) { this.n = n; this.segments = new Map([[1, { end: n, on: false }]]); this.starts = [1]; }
  #lowerBound(pos) {                                       // 第一个 >= pos 的段起点下标
    let l = 0, r = this.starts.length;
    while (l < r) { const m = (l + r) >> 1; if (this.starts[m] < pos) l = m + 1; else r = m; }
    return l;
  }
  split(pos) {                                             // 在 pos 处切段
    if (pos < 1 || pos > this.n + 1) return null;
    const idx = this.#lowerBound(pos);
    if (this.starts[idx] === pos) return pos;
    const prev = idx - 1;
    if (prev < 0) return null;
    const s = this.starts[prev], seg = this.segments.get(s);
    if (seg.end < pos) return null;
    this.segments.set(pos, { end: seg.end, on: seg.on });
    seg.end = pos - 1;
    this.starts.splice(idx, 0, pos);
    return pos;
  }
  assign(l, r, on) {                                       // 区间赋值：二分定位被覆盖段，不再全表扫描
    if (l > r) return;
    l = Math.max(1, l); r = Math.min(this.n, r);
    if (l > r) return;
    this.split(l); this.split(r + 1);
    const from = this.#lowerBound(l), to = this.#lowerBound(r + 1);
    for (let i = from; i < to; i++) this.segments.delete(this.starts[i]);
    this.starts.splice(from, to - from, l);
    this.segments.set(l, { end: r, on });
  }
  get(i) {
    const lb = this.#lowerBound(i);
    const idx = this.starts[lb] === i ? lb : lb - 1;
    const seg = idx >= 0 ? this.segments.get(this.starts[idx]) : null;
    return seg && i <= seg.end ? seg.on : false;
  }
}
```
