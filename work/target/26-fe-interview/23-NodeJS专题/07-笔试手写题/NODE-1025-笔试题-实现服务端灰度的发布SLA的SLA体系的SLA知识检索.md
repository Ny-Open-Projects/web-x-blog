---
title: [NODE-1025] 笔试题——实现 SLA 知识检索（SLA 版 fe how）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-1025：手写 SLA 检索

**需求与边界**：
- 需求：SLA 检索——① SLA 案例/runbook 检索；② superseded 降权（ENG-332）；③ 零命中沉淀（OPS-248）；④ 检索的集成（ENG-332）。
- 边界：① 标题加权（ENG-332）；② 零命中（ENG-332）；③ 集成（ENG-332）。

**答**：
```javascript
function slaHow(query) {                               // 复用
  const terms = query.toLowerCase().split(/\s+/);
  const results = [...slaCases(), ...slaRunbooks()]
    .map(doc => {
      const title = doc.title.toLowerCase(), body = doc.body.toLowerCase();   // 查询词转了小写，文档也要转，否则大小写对不上
      let score = terms.reduce((s, t) => s + (title.includes(t) ? 3 : 0) + (body.includes(t) ? 1 : 0), 0);
      // superseded 降权（ENG-332）：被新版本取代的文档仍可召回，但排名要往下压，
      // 避免过期 runbook 被当成最新结论
      if (doc.superseded) score *= 0.3;
      return { doc, score, superseded: !!doc.superseded };
    })
    .filter(r => r.score > 0).sort((a, b) => b.score - a.score).slice(0, 5);
  return results.length ? results : { hint: '零命中——沉淀案例（OPS-248）' };
}
```

**评分点**:
- SLA 检索复用。
- 加权 + 零命中沉淀（ENG-332/OPS-248）。
