---
title: [NODE-894] 笔试题——实现接口契约漂移监控（运行时响应 vs 契约）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-894：手写契约监控

**需求与边界**：
- 需求：运行时契约监控（NODE-677/OPS-289）——① 响应采样比对契约（运行时响应 vs schema/pact）；② 漂移告警（契约外字段/缺失字段——OPS-293 分类）；③ 漂移归因（provider 版本——OPS-231）；④ 门禁联动（漂移率超阈值阻断发布）。
- 边界：① 采样率（1%——成本）；② 宽松匹配（类型匹配 vs 精确——NODE-768）；③ 契约版本（NODE-694）；④ 门禁的最小样本量（采样太少时漂移率不可信，需累积到足够样本再判——否则第一条漂移就是 100% 漂移率）。

**答**：
```javascript
// 漂移率 = 漂移数 / 采样数：分母是「采了多少条」，每次采样都要计数（只在漂移时计数的话，第一次漂移后就是 100%）
function contractMonitor(pact, { sampleRate = 0.01, driftLimit = 0.05, minSamples = 20, random = Math.random } = {}) {
  const samples = new Map(), drifts = new Map();
  const bump = m => m.set(pact.consumer, (m.get(pact.consumer) ?? 0) + 1);
  return async (req, respBody, respMeta = {}) => {     // 响应拦截采样
    if (random() > sampleRate) return;                 // 1% 采样
    bump(samples);
    const mismatch = await matchResponse(respBody, pact.response, { rules: pact.matchingRules });   // 宽松（NODE-768）；同步 / 异步实现都兼容
    if (!mismatch) return;
    bump(drifts);
    // 归因用 provider 的版本（响应头 / pact 里带的），不是本服务的构建号（OPS-231）
    const providerVersion = respMeta.providerVersion ?? pact.provider?.version ?? 'unknown';
    alert({ type: 'CONTRACT_DRIFT', fields: classifyMismatch(mismatch),   // ENG-290 分类
      providerVersion });
    // 门禁要等样本量够大才判：刚采到第 1 条漂移时漂移率恒为 100%，
    // 那样阈值形同虚设、第一条漂移就会阻断发布（1/20 = 5% 恰好是阈值下限，样本太少时比率不可信）
    const sampleCount = samples.get(pact.consumer) ?? 0;
    const driftCount = drifts.get(pact.consumer) ?? 0;
    if (sampleCount >= minSamples && driftCount / sampleCount > driftLimit) blockDeploy(pact.provider);   // 门禁
  };
}
```

**评分点**:
- 运行时采样比对（1%）。
- 漂移分类 + 归因（ENG-290/OPS-231）。
- 漂移率门禁（且要求样本量达到下限再判）。
- 宽松匹配（NODE-768）。
