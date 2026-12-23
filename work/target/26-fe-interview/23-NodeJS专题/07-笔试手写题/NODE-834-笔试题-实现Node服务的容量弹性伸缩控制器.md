---
title: [NODE-834] 笔试题——实现容量弹性伸缩控制器（HPA 增强版）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-834：手写弹性伸缩

**需求与边界**：
- 需求：弹性伸缩控制器（NODE-699/NODE-665）——① 多指标伸缩（QPS/事件循环延迟/CPU——Node 特有指标，NODE-721 ELD）；② 预扩容（定时/事件驱动——大促 warm-up，NODE-699）；③ 伸缩与下游联动（扩容后下游容量校验——NODE-699 全局）；④ 伸缩风暴防御（缩容冷却期——抖动防御）。
- 边界：① ELD 作为伸缩指标（事件循环延迟——CPU 之外的 Node 真实信号，NODE-721）；② 缩容的冷却期（5 分钟——OPS-237 抖动防御同源）；③ 扩容上限与下游对齐（NODE-699）。

**答**：
```javascript
class ElasticController {
  constructor({ cooldownMs = 5 * 60_000 } = {}) { this.cooldownMs = cooldownMs; this.cooldownUntil = 0; }
  async tick() {
    const { qps, eldP99, cpu } = await currentLoad();
    const pressure = Math.max(qps / targetQps, eldP99 / 100, cpu / 0.7);   // 多指标取最大（NODE-721）
    const desired = Math.max(1, Math.ceil(instances * pressure));   // 至少留一个实例
    const capped = Math.min(desired, downstreamSafeMax());   // 下游对齐（NODE-699）
    if (capped < desired)                               // 扩容上限与下游对齐：不够就喊，别默默卡住
      alert({ type: 'SCALE_CAPPED', desired, capped, note: '下游容量不足——扩容受限（NODE-699）' });
    if (capped > instances) {
      await scaleUp(capped);                           // 扩容（含 warm-up——NODE-699 预扩容）
      this.setCooldown();                              // 刚扩完也别马上缩（抖动防御）
    } else if (capped < instances && !this.coolingDown()) {
      await scaleDown(capped);                         // 缩容冷却期（OPS-237 抖动防御）
      this.setCooldown();
    }
  }
  coolingDown() { return Date.now() < this.cooldownUntil; }
  setCooldown() { this.cooldownUntil = Date.now() + this.cooldownMs; }
}
// 预扩容（定时/事件）：大促前先扩到预估值（NODE-699）
function schedulePrewarm(cron, { at = '0 18 * * *', to = preSaleInstances } = {}) {
  cron(at, () => scaleUp({ to }));
}
```

**评分点**:
- 多指标伸缩（QPS/ELD/CPU 取最大——NODE-721 ELD Node 特有）。
- 下游对齐上限（NODE-699 全局校验）。
- 缩容冷却期（抖动防御——OPS-237）。
- 预扩容事件驱动（warm-up——NODE-699）。
