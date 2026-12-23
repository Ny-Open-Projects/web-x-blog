---
title: [NODE-950] 笔试题——实现发布知识沉淀闭环（发布→案例→检查清单）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-950：手写知识闭环

**需求与边界**：
- 需求：知识沉淀（SCN-886/SCN-950）——① 发布案例沉淀（OPS-248）；② 案例→检查清单项（SCN-886 转化）；③ 检查清单的执行（OPS-229 门禁）；④ 沉淀效果的度量（事故重发率——SCN-886）。
- 边界：① 案例的标签（OPS-248）；② 清单项的可验证（OPS-229）；③ 清单的膨胀防御（SCN-886 季度评审）。

**答**：
```javascript
async function knowledgeLoop(release, incidents) {
  const checklistItems = []; let skipped = 0;
  for (const inc of incidents) {
    const caseEntry = await publishCase(release, inc);   // 发布案例沉淀（OPS-248）
    // 清单项必须可验证（OPS-229）：没有可核验指标的，不进门禁，免得变成走形式的条目
    if (!caseEntry.verifiedMetric) { audit({ case: caseEntry.id, addedToGate: false, reason: 'no-verified-metric' }); skipped++; continue; }
    const checklistItem = { item: caseEntry.prevention, verify: caseEntry.verifiedMetric };   // 案例 → 检查清单项（SCN-886）
    await addToGate(checklistItem);                    // 检查清单的执行：进门禁（OPS-229）
    checklistItems.push(checklistItem);
    audit({ case: caseEntry.id, addedToGate: true });
  }
  await quarterlyReview(checklistItems);               // 清单的膨胀防御（SCN-886 季度评审）
  const recurrence = await sameRootIncidents(incidents);   // 沉淀效果的度量：事故重发率，按这批事故的根因统计（SCN-886）
  if (recurrence.trend !== 'down') alert('沉淀失效——重发率未降');
  return { cases: incidents.length, added: checklistItems.length, skipped, recurrence };
}
```

**评分点**:
- 案例→清单转化（SCN-886）。
- 门禁执行（OPS-229）。
- 膨胀防御（SCN-886 季度评审）。
- 重发率度量（SCN-886）。
