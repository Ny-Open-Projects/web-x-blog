---
title: [ALG-424] 手写 AC 自动机统计多模式出现次数：内容安全扫描
date: 2026-11-21
categories: [场景算法]
tags: [前端面试, 笔试题, 15]
type: 笔试题
---

## ALG-424：手写 AC 自动机统计多模式出现次数：内容安全扫描

**答**：
- 题目：在 ALG-423 基础上统计每个敏感词出现总次数（含重叠），输出审计报告。
- 思路：扫描时沿 fail 链逐节点累加计数——直接沿链走会 O(n×depth)，优化：构建时记录 fail 树父子关系，扫描只累加当前节点计数，最后按 fail 树后序（BFS 逆序）聚合。
- 评分点：沿链计数的复杂度问题；逆 BFS 序聚合优化；重叠匹配语义。

```javascript
function acCount(text, patterns) {
  const root = buildAC(patterns);                          // 复用 ALG-423
  const nodes = [];
  (function collectBFS(rootNode) {                         // 必须按 BFS 序收集（fail 树父节点层浅）——DFS 前序无法保证 fail 父在后代之后，逆序聚合会漏加
    const queue = [rootNode];
    for (let qi = 0; qi < queue.length; qi++) {
      const u = queue[qi]; nodes.push(u);
      for (const c of Object.values(u.children)) queue.push(c);
    }
  })(root);
  const counter = new Map(patterns.map(p => [p, 0]));
  let node = root;
  for (let i = 0; i < text.length; i++) {
    while (node !== root && !node.children[text[i]]) node = node.fail;
    node = node.children[text[i]] ?? root;
    node.hitCount = (node.hitCount ?? 0) + 1;              // 当前节点命中计数
  }
  for (const u of [...nodes].reverse()) {                  // 逆 BFS 序聚合 fail 树（子→父累加）
    if (u.fail && u.hitCount) u.fail.hitCount = (u.fail.hitCount ?? 0) + u.hitCount;
  }
  // 聚合后 hitCount(u) = 以 u 串为后缀的扫描终点数；模式只在自己的词尾节点计数
  // （out 已合并 fail 链——若再按 out 汇总会与树上传播重复计数）
  for (const p of patterns) {
    let u = root;
    for (const c of p) u = u.children[c];
    counter.set(p, u.hitCount ?? 0);
  }
  return counter;                                          // 每个敏感词总次数
}
```
