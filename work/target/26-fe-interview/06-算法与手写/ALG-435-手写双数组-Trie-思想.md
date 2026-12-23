---
title: [ALG-435] 手写双数组 Trie 思想：海量词库内存压缩
date: 2026-11-21
categories: [场景算法]
tags: [前端面试, 笔试题, 15]
type: 笔试题
---

## ALG-435：手写双数组 Trie 思想：海量词库内存压缩

**答**：
- 题目：敏感词库 10 万词，对象式 Trie 内存爆炸（每节点一个对象 + Map）。双数组 Trie（DAT）：base/check 两个数组表达树结构，内存降一个数量级。
- 思路：state s 经字符 c 到 state t：check[t] = s 且 base[s] + code(c) = t。构建：为每个新状态分配 base 使转移槽无冲突（冲突重定位）。面试给思想与简化构建即可，说明压缩比与查找 O(len)。
- 评分点：base/check 语义；冲突重定位；查找无指针跳转（缓存友好）。

```javascript
class DoubleArrayTrie {
  constructor(words) {
    const code = new Map(), rev = new Map();                // 字符 ↔ 正整数编码（覆盖全部输入字符）
    for (const w of words) for (const c of w)
      if (!code.has(c)) { code.set(c, code.size + 1); rev.set(code.size, c); }
    this.code = code;
    // 先建中间 trie，再 BFS 把每层节点压进 base/check：为每个父节点挑全部子转移都空闲的基址 b，
    // 冲突时递增 b 重定位整组子转移（无需迁移已分配子树，check[t] 恒为父状态）
    const trie = { children: new Map(), term: false };
    for (const w of words) {
      let u = trie;
      for (const c of w) {
        if (!u.children.has(c)) u.children.set(c, { children: new Map(), term: false });
        u = u.children.get(c);
      }
      u.term = true;
    }
    this.base = [1]; this.check = [-1];                     // 状态 0 为根；check=-1 表示空槽，根槽也填 -1
    const queue = [[trie, 0]];
    while (queue.length) {
      const [u, s] = queue.shift();
      const childCodes = [...u.children.keys()].map(c => code.get(c)).sort((a, b) => a - b);
      let b = 1;
      while (childCodes.some(cc => {
        const t = b + cc;
        return this.check[t] !== undefined && this.check[t] !== -1;  // 槽已被其他父状态占用（含根状态 0）→ 冲突
      })) b++;
      this.base[s] = u.term ? -b : b;                      // 负 base 标记词尾，绝对值为子转移基址
      for (const cc of childCodes) {
        const t = b + cc;
        while (this.check.length <= t) { this.check.push(-1); this.base.push(0); }
        this.check[t] = s;                                 // 转移 t 归属父状态 s
        queue.push([u.children.get(rev.get(cc)), t]);
      }
    }
  }
  search(word) {
    let s = 0;
    for (const c of word) {
      const cc = this.code.get(c);
      if (cc === undefined) return false;
      const t = Math.abs(this.base[s] || 0) + cc;
      if (this.check[t] !== s) return false;               // 转移无效
      s = t;
    }
    return this.base[s] < 0;                               // 词尾判断
  }
}
// 内存对比：对象 Trie 10 万词 ~200MB（对象开销）；DAT 两个数组 ~数 MB
```
