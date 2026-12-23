---
title: [NODE-962] 笔试题——实现依赖方沟通记录管理（通知/确认/反馈闭环）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-962：手写沟通记录

**需求与边界**：
- 需求：沟通记录（OPS-245/962）：① 沟通记录模型，通知/确认/反馈三态（OPS-245）；② 记录的检索，按消费方/发布两个维度（OPS-248）；③ 记录的完整性（OPS-289）；④ 记录的消费，用于复盘（OPS-248）。
- 边界：① 记录的 append-only（NODE-775）；② 记录的脱敏（NODE-698）；③ 记录的保留期。

**答**：
```javascript
async function communicationLog(releaseId) {
  const entries = await commLog(releaseId);            // 三态（OPS-245）
  const consumers = [...new Set(entries.map(e => e.consumer))];
  const stages = ['notified', 'acked', 'feedback'];
  const complete = consumers.every(c => stages.every(s =>
    entries.some(x => x.consumer === c && x.stage === s)));   // 每个消费方三态齐全
  return { entries, complete,
    gaps: !complete ? missingConsumers(entries) : [],   // 缺口（OPS-289）
    retention: '90d' };                                 // 保留期
}
```

**评分点**:
- 三态沟通模型（OPS-245）。
- 完整性校验（OPS-289）。
- append-only + 保留期（到期归档/冷存）。
