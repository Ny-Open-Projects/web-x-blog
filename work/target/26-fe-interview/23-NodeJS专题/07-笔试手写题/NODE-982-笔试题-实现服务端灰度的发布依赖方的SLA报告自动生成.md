---
title: [NODE-982] 笔试题——实现 SLA 报告自动生成（月度报告）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-982：手写 SLA 报告

**需求与边界**：
- 需求：SLA 报告——① 报告生成（月度/周度）；② 数据快照；③ 报告的分发；④ 报告的归档（OPS-248）。
- 边界：① 快照的固化（可复核）；② 报告的权限；③ 报告的摘要。

**答**：
```javascript
// 生成一轮 SLA 报告：快照固化 → 渲染（按受众权限）→ 分发 → 归档（248）
async function generateSlaReports(range) {
  const sent = [];
  for (const consumer of slaConsumers()) {
    try {
      const snap = await snapshotData(consumer, { range });   // 快照固化
      const pdf = await renderReport(snap, { template: 'sla-monthly',
        audience: boardACL(consumer) });               // 权限
      await send({ to: consumer.ownerRole, attach: pdf, summary: summaryOf(snap),   // 分发 + 摘要
        meta: { dataRev: snap.id, calVer: snap.calVer } });   // 可复核（OPS-284）
      await archiveReport(pdf, snap);                  // 归档（OPS-248）
      sent.push({ consumer: consumer.id, dataRev: snap.id });
    } catch (e) {                                      // 一个依赖方出错不拖累后面的
      await alert({ type: 'SLA_REPORT_FAILED', consumer: consumer.id, error: String(e) });
    }
  }
  return sent;
}
// 定时：每月 1 号出月报、每周一出周报
function scheduleSlaReports(schedule) {
  schedule('0 9 1 * *', () => generateSlaReports(lastMonth()));
  schedule('0 9 * * 1', () => generateSlaReports(lastWeek()));
}
```

**评分点**:
- 快照固化 + 可复核（OPS-284）。
- 权限。
- 归档（OPS-248）。
