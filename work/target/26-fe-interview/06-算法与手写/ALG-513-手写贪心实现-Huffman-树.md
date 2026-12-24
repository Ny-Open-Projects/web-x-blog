---
title: [ALG-513] 手写贪心实现 Huffman 树：编码压缩
date: 2026-11-21
categories: [场景算法]
tags: [前端面试, 笔试题, 15]
type: 笔试题
---

## ALG-513：手写贪心实现 Huffman 树：编码压缩

**答**：
- 题目：字符频次表，构造 Huffman 编码（高频短码），输出编码表与压缩率估算。贪心：小顶堆每次合并最小两个。
- 思路：与 ALG-499 同构——堆合并，合并节点为内部节点；编码 = 根到叶路径（左 0 右 1）。
- 评分点：堆合并构造；编码路径生成；压缩率计算（Σ频次×码长 / 原始 8bit×n）。

```javascript
function huffman(freqs) {                                  // freqs: {char: freq}
  class MinHeapF {                                         // 按 f 比较的小顶堆（通用数值 MinHeap 存对象会按引用比较）
    constructor(arr) { this.a = [...arr];
      for (let i = this.a.length >> 1; i >= 0; i--) this.down(i); }
    get size() { return this.a.length; }
    pop() { const t = this.a[0], l = this.a.pop();
      if (this.a.length) { this.a[0] = l; this.down(0); } return t; }
    push(v) { this.a.push(v); let i = this.a.length - 1;
      while (i > 0) { const p = (i - 1) >> 1;
        if (this.a[p].f <= this.a[i].f) break;
        [this.a[p], this.a[i]] = [this.a[i], this.a[p]]; i = p; } }
    down(i) { while (true) { let m = i;
      for (const c of [2 * i + 1, 2 * i + 2])
        if (c < this.a.length && this.a[c].f < this.a[m].f) m = c;
      if (m === i) break;
      [this.a[m], this.a[i]] = [this.a[i], this.a[m]]; i = m; } }
  }
  const heap = new MinHeapF(Object.entries(freqs)
    .map(([c, f]) => ({ f, chars: [c] })));                 // {f, chars}
  while (heap.size > 1) {
    const a = heap.pop(), b = heap.pop();
    heap.push({ f: a.f + b.f, chars: [...a.chars, ...b.chars], children: [a, b] });
  }
  const codes = {};
  const walk = (node, path) => {
    if (!node.children) { codes[node.chars[0]] = path || '0'; return; }   // 叶子：无 children（不能判 node.c——字符在 chars[0] 上）
    node.children.forEach((ch, i) => walk(ch, path + i));
  };
  const root = heap.pop();
  walk(root, '');
  const totalBits = Object.entries(freqs)
    .reduce((s, [c, f]) => s + f * codes[c].length, 0);
  const rawBits = Object.values(freqs).reduce((s, f) => s + f, 0) * 8;
  return { codes, compression: +(totalBits / rawBits).toFixed(3) };   // 压缩率
}
// 例：a:45 b:13 c:12 d:16 e:9 f:5 → 总位数 224bit / 原始 800bit → 压缩率约 0.28（码长 a=1,b/c/d=3,e/f=4）
```
