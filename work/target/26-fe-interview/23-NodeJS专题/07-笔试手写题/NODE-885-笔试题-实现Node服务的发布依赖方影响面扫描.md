---
title: [NODE-885] 笔试题——实现发布依赖方影响面扫描（服务端版）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-885：手写影响面扫描

**需求与边界**：
- 需求：发布影响面（OPS-291 服务端版）——① 接口依赖扫描（本服务的接口被谁调用——反向依赖，NODE-768 契约）；② 消息依赖扫描（本服务发的 topic 被谁消费——NODE-651）；③ 影响面报告（OPS-291）；④ 评审材料联动。
- 边界：① 依赖数据源（注册表/调用统计——OPS-291）；② 影响面的风险分级（消费方 SLA 等级）；③ 扫描进 CI（OPS-261 材料前置）。

**答**：
```javascript
const RISK = { P0: 'HIGH', P1: 'MID' };                // 风险分级：P0 高、P1 中、其余低
const RISK_RANK = { HIGH: 0, MID: 1, LOW: 2 };
async function releaseImpactScan(plan) {
  const apiConsumers = await contractBroker.consumers(plan.app);   // 接口消费方（NODE-768）
  const topicConsumers = await mq.topicsConsumers(plan.topics ?? []);   // 消息消费方（NODE-651）
  const seen = new Set();
  const impacted = [...apiConsumers, ...topicConsumers].filter((c) => {   // 同一个消费方两边都在：只列一次
    const id = c.id ?? c.name;
    if (seen.has(id)) return false;
    seen.add(id); return true;
  }).map(c => ({
    consumer: c, sla: c.slaLevel, risk: RISK[c.slaLevel] ?? 'LOW',
    ack: requireAck(c, plan),                          // ack 联动
  })).sort((a, b) => RISK_RANK[a.risk] - RISK_RANK[b.risk]);   // 风险排序
  return { impacted, material: releaseReviewMaterial({ plan, impacted }) };   // 评审材料
}
```

**评分点**:
- 接口 + 消息双向扫描（NODE-768/NODE-651）。
- 风险分级（消费方 SLA）。
- ack 联动。
- 评审材料生成。
