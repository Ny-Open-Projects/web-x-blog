---
title: [SOFT-540] 手写 preAlignPlan：干系人分级、定制沟通包、意见台账结构、会前截止？
date: 2026-11-21
categories: [软技能]
tags: [前端面试, 笔试题, 22]
type: 笔试题
---

## SOFT-540：手写 preAlignPlan：干系人分级、定制沟通包、意见台账结构、会前截止

**需求与边界**：
- 实现 preAlignPlan(doc, stakeholders)。
- 边界要求：① 干系人分级（决策人/受影响方/专家）按角色生成定制沟通包（决策人：摘要+决策点；受影响方：影响+缓解；专家：技术决策点）；② 每人分配时隙与截止（评审前 48h 完成全部预沟通）；③ 意见台账结构生成（采纳/不采纳双栏）；④ 决策人最后沟通（吸收完意见再定稿）；⑤ 输出执行清单。

**答**：
```javascript
function preAlignPlan(doc, stakeholders, { reviewAt }) {
  const cutoff = new Date(reviewAt - 48 * 3600e3);  // 前48h
  const order = { influencer: 0, expert: 1, decision: 2 }; // 决策人最后
  const pack = {
    decision: (s) => ({ summary: doc.oneline,
      ask: doc.decisionPoints, schedule: doc.milestones }),
    influencer: (s) => ({ impact: doc.impactOf(s.team),
      mitigation: doc.mitigations?.[s.team] ?? '待补' }),
    expert: (s) => ({ decisions: doc.decisions,
      ask: '帮看技术决策点有没有坑' }),
  };
  const windowStart = reviewAt - 72 * 3600e3;        // 预沟通窗口：评审前 72h ~ 48h
  const sorted = [...stakeholders].sort((a, b) => order[a.role] - order[b.role]);
  const n = sorted.length;
  const plan = sorted.map((s, i) => {
    // 以 1h 为刻度从 cutoff 向前排（决策人排最后=时隙最贴近 cutoff）
    const slotAt = new Date(cutoff.getTime() - (n - 1 - i) * 3600e3);
    const daysBefore = Math.max(1, Math.ceil((reviewAt - slotAt.getTime()) / 86400e3));
    return {
      who: s.name, role: s.role,
      pack: pack[s.role](s),
      slot: `评审前第${daysBefore}天`,               // 时隙分配（恒 ≥1 天）
      slotAt: slotAt.toISOString(),
      due: slotAt.toISOString().slice(0, 10),
    };
  });
  const inWindow = plan.every(p => {                // 真实比对时隙时间而非恒真日期串
    const t = new Date(p.slotAt).getTime();
    return t >= windowStart && t <= cutoff.getTime();
  });
  return { plan,
    ledger: { columns: ['意见', '来自', '采纳/不采纳', '理由'],
      rule: '每条意见24h内回应' },
    gate: inWindow ? '可进评审' : '预沟通未完成，评审应延期' };
}
```

**评分点**:
- 三角色定制沟通包内容差异化；决策人排序最后（先吸收意见）。
- 48h 截止 gate（预沟通未完成评审延期——流程有牙齿）。
- 意见台账双栏结构（含不采纳理由）。

