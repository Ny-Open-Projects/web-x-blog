---
title: [SCN-1319] 笔试题：手写文档版本段落级 diff 与变更摘要（相似度判定修改/新增/删除）？
date: 2026-12-22
categories: [场景实战]
tags: [前端面试, 笔试题, 场景实战, 文档工程]
type: 笔试题
---

## SCN-1319：手写文档版本段落级 diff

**需求与边界**：
- 输入：新旧两版文档文本，按空行切成段落（trim 后去空段）。
- 输出：`{ added, removed, modified, summary: { added, removed, modified } }`；`modified` 元素为 `{ from, to, similarity }`。
- 判定：新段落与某个未匹配旧段落的字符二元组 Dice 相似度 ≥ 0.6 视为“修改”，否则为“新增”；没被匹配上的旧段落为“删除”。
- 边界：完全相同段落相似度 1；极短文本（空/单字）做保护；阈值与段落顺序无关（容忍段落移动）。

**答**：
```javascript
function normalize(text) {
  return text.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
}

function bigrams(s) {
  const m = new Map();
  for (let i = 0; i + 1 < s.length; i++) {
    const g = s.slice(i, i + 2);
    m.set(g, (m.get(g) ?? 0) + 1);
  }
  return m;
}

function similarity(a, b) {
  if (a === b) return 1;
  const ba = bigrams(a);
  const bb = bigrams(b);
  let na = 0, nb = 0, inter = 0;
  for (const [g, c] of ba) {
    na += c;
    inter += Math.min(c, bb.get(g) ?? 0);
  }
  for (const c of bb.values()) nb += c;
  return na + nb === 0 ? 0 : (2 * inter) / (na + nb);
}

function diffParagraphs(oldText, newText, threshold = 0.6) {
  const oldParas = normalize(oldText);
  const newParas = normalize(newText);
  const used = new Set();
  const modified = [];
  const added = [];

  for (const np of newParas) {
    let best = -1;
    let bestScore = 0;
    for (let i = 0; i < oldParas.length; i++) {
      if (used.has(i)) continue;
      const s = similarity(oldParas[i], np);
      if (s >= threshold && s > bestScore) {
        bestScore = s;
        best = i;
      }
    }
    if (best >= 0) {
      used.add(best);
      modified.push({ from: oldParas[best], to: np, similarity: Number(bestScore.toFixed(2)) });
    } else {
      added.push(np);
    }
  }
  const removed = oldParas.filter((_, i) => !used.has(i));
  return {
    added,
    removed,
    modified,
    summary: { added: added.length, removed: removed.length, modified: modified.length },
  };
}

const oldDoc = [
  '文档站采用增量构建，只重建受影响的页面。',
  '旧版本使用全量构建，每次耗时二十分钟。',
  '搜索索引在构建结束后统一更新。',
].join('\n\n');

const newDoc = [
  '文档站采用增量构建，只重建受影响的页面，并通过远端缓存加速。',
  '搜索索引在构建结束后统一更新。',
  '缓存 key 由内容哈希与插件版本共同决定，保证跨机器命中。',
].join('\n\n');

console.log(JSON.stringify(diffParagraphs(oldDoc, newDoc), null, 2));
```

**评分点**：
- 段落切分去空段，避免末尾换行/多空行造成噪音 diff；
- 字符 bigram Dice 对中文改写（增删词、语序小改）敏感度合适，且实现简单无需分词；
- 匹配时要求 `s >= threshold`，记录最高分旧段落并标记 `used`，防止一个旧段被多个新段重复认领；
- 区分“修改/新增/删除”，摘要数量与数组长度一致；
- 短文本/空文本不除零，返回 0。

**追问**：
- 大文档段落两两比较 O(N×M) 怎么优化？——先用长度差/首尾 n-gram 做候选过滤或 simhash 分桶，再对候选做精确相似度；数千段落规模内 O(N×M) 也可接受。
- 段落整体重排算不算变更？——集合式匹配不看顺序，所以重排不会产生 modified，只会因为上下文不同被归为相同；若需要感知顺序，可在段落后加 LCS 或位置惩罚项。
- 如何展示给作者？——修改项 highlight 字符级差异（如 diff-match-patch），新增/删除块按原顺序展示；摘要用于 PR 描述或发布说明。
