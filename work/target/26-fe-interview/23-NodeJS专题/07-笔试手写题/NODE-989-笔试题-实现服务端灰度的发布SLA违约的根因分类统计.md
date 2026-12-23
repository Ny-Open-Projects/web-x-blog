---
title: [NODE-989] 笔试题——实现 SLA 违约根因分类统计（违约归因看板）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-989：手写违约归因

**需求与边界**：
- 需求：违约归因——① 违约根因分类（发布引发/容量不足/外部依赖——候选）；② 归因统计（趋势看板）；③ 归因的消费（改进项——OPS-227）；④ 归因的人工确认。
- 边界：① 候选的置信度；② 归因的排除项；③ 归因报告。

**答**：
```javascript
async function breachAttribution(breach) {
  const all = await correlate(breach, { changesets: true, capacity: true, deps: true });   // 候选
  const candidates = all                                // 归因的排除项：去掉被排除的，再按置信度排
    .filter(c => !c.excluded).sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0));
  const classified = groupBy(candidates, c => c.category);   // 分类（发布/容量/外部）
  const top = candidates[0] ?? null;
  return {
    breach: breach.id, classified, top, candidates,
    humanConfirmed: false,                             // 人工确认前
    improvements: top ? improvementItem(top) : [],      // 改进项（OPS-227）
    report: forReviewBoard(classified),                // 看板
  };
}
// 人工确认：确认过的候选才拿它当违约根因去消费
async function confirmAttribution(attribution, candidateId, by) {
  const picked = attribution.candidates.find(c => c.id === candidateId);
  if (!picked) throw new Error('NOT_A_CANDIDATE');
  attribution.top = picked;
  attribution.humanConfirmed = true;
  attribution.improvements = improvementItem(picked);
  await audit({ breach: attribution.breach, by, rootCause: picked });
  return attribution;
}
```

**评分点**:
- 根因分类（发布/容量/外部）。
- 人工确认前 + 排除项。
- 改进项（OPS-227）。
