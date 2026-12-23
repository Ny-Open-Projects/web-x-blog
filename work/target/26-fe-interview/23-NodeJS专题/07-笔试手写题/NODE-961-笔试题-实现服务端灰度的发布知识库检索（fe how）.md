---
title: [NODE-961] 笔试题——实现发布知识库检索（fe how 发布版）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-961：手写发布检索

**需求与边界**：
- 需求：发布知识检索（ENG-332）——① 发布案例检索（标签+模块——OPS-329）；② runbook 检索；③ 结果的摘要行（ENG-332）；④ 零命中建议（ENG-332）。
- 边界：① 标签权重（OPS-329）；② superseded 降权（ENG-332）；③ 检索的集成（CLI/IM——ENG-332）。

**答**：
```javascript
function feHowRelease(query) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const results = [...releaseCases(), ...runbooks()]
    .map(doc => {
      const title = doc.title.toLowerCase(), body = doc.body.toLowerCase();   // 大小写不敏感
      const score = terms.reduce((s, t) =>
        s + (title.includes(t) ? 3 : 0) + (doc.tags?.includes(t) ? 2 : 0) + (body.includes(t) ? 1 : 0), 0);   // 标题加权 + 标签权重（ENG-332 / OPS-329）
      return {
        doc, score: doc.supersededBy ? score * 0.5 : score,   // superseded 降权（ENG-332）
        summary: doc.body.split('\n')[0].slice(0, 80),         // 摘要行
        note: doc.supersededBy ? `已被 ${doc.supersededBy} 取代` : null,
      };
    })
    .filter(r => r.score > 0).sort((a, b) => b.score - a.score).slice(0, 5);
  return { results, hint: results.length ? null : '零命中——发布后建议沉淀案例（OPS-248）' };   // 零命中建议
}
```

**评分点**:
- 发布案例 + runbook 检索（OPS-329）。
- 标题加权 + superseded 降权（ENG-332）。
- 零命中沉淀建议（OPS-248）。
