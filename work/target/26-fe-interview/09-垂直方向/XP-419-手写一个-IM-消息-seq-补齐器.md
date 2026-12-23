---
title: [XP-419] 手写一个 IM 消息 seq 补齐器
date: 2026-11-22
categories: [垂直方向]
tags: [前端面试, 笔试题, 09]
type: 笔试题
---

## XP-419：手写一个 IM 消息 seq 补齐器

**答**：
- 需求：implement SeqGapFiller(fetchGap)。add(msg) 按 seq 插入有序队列；检测缺口（seq 不连续）时调 fetchGap(from, to) 补拉（去重并发）；flush() 输出连续段；输出 { ordered, gaps }。
- 边界：重复 seq 丢弃；gap 补拉失败保留缺口标记；队列上限 5000 溢出丢弃最旧。
- 评分点：缺口检测；并发去重；补拉回填；有序输出

```javascript
class SeqGapFiller {
  constructor(fetchGap, { maxQueue = 5000 } = {}) {
    this.fetchGap = fetchGap; this.queue = new Map();
    this.gapFetching = new Set(); this.gaps = [];
    this.maxQueue = maxQueue;
  }
  add(msg) {
    if (this.queue.has(msg.seq)) return;                   // 重复 seq 丢弃
    this.queue.set(msg.seq, msg);
    this.trim();
    this.checkGap();
  }
  trim() {                                                 // 溢出：丢弃最旧的一条，直至不超上限
    while (this.queue.size > this.maxQueue) {
      const oldest = Math.min(...this.queue.keys());
      this.queue.delete(oldest);
    }
  }
  checkGap() {
    const gap = this.findGap();
    if (!gap) return;
    const key = `${gap.from}-${gap.to}`;
    if (this.gapFetching.has(key)) return;                 // 并发去重
    this.gapFetching.add(key);
    this.fetchGap(gap.from, gap.to).then(msgs => {
      msgs.forEach(m => this.queue.set(m.seq, m));
      this.trim();                                         // 回填同样守上限
      this.gapFetching.delete(key);
      const next = this.findGap();                         // 回填后继续补下一个缺口
      if (next && (next.from !== gap.from || next.to !== gap.to)) this.checkGap();
    }).catch(() => {
      this.gapFetching.delete(key);
      this.gaps.push(gap);                                 // 补拉失败保留缺口标记
    });
  }
  findGap() {
    const seqs = [...this.queue.keys()].sort((a, b) => a - b);
    for (let i = 1; i < seqs.length; i++)
      if (seqs[i] - seqs[i-1] > 1)
        return { from: seqs[i-1] + 1, to: seqs[i] - 1 };
    return null;
  }
  flush() {
    const seqs = [...this.queue.keys()].sort((a, b) => a - b);
    const ordered = seqs.map(s => this.queue.get(s));
    const gaps = [];                               // 当前仍未补齐的缺口（含补拉失败留存）
    for (let i = 1; i < seqs.length; i++)
      if (seqs[i] - seqs[i-1] > 1)
        gaps.push({ from: seqs[i-1] + 1, to: seqs[i] - 1 });
    this.queue.clear();
    this.gaps = [];
    return { ordered, gaps };
  }
}
```
