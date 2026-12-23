---
title: [NODE-906] 笔试题——实现熔断降级数据的新鲜度标注（缓存 age）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-906：手写新鲜度

**需求与边界**：
- 需求：降级数据新鲜度（NODE-690/联想-675）——① 降级数据的 age 标注（缓存写入时间——SCN-675 陈旧标注）；② 前端展示（「数据截至 xx:xx」——SCN-675）；③ 新鲜度的分级（<5min 轻微/5~30min 显著/超 30min 警示——SCN-675 分级）；④ 降级数据的禁用场景（实时性敏感 UI——SCN-675）。
- 边界：① age 的传播（缓存值带 ts——NODE-690）；② 分级阈值配置（NODE-663）；③ 降级 UI 的差异化（SCN-830 语义映射）。

**答**：
```javascript
// 新鲜度分级（SCN-675）：<5min 轻微 / 5~30min 显著 / 超 30min 警示；阈值配置化（NODE-663）
const LEVELS = [{ maxMs: 5 * 60_000, level: 'fresh-ish' }, { maxMs: 30 * 60_000, level: 'stale' }];
async function degradeWithFreshness(key, strategies, { levels = LEVELS, now = Date.now } = {}) {
  for (const s of strategies) {
    let out;
    try { out = await tryStrategy(s, key); }
    catch (e) { continue; }                             // 这一档不可用：换下一档，不让单档故障打断降级链
    if (!out) continue;
    const age = Math.max(0, now() - out.ts);            // age 计算（SCN-675）；时钟回拨不出现负数
    const hit = levels.find(l => age < l.maxMs);
    const level = hit ? hit.level : 'very-stale';
    return { data: out.data, age, level,
      marker: `X-Degraded: ${s.name};age=${Math.round(age / 60000)}min`,   // 分级标记（age 随响应传播，NODE-690）
      realtimeOk: level !== 'very-stale' };             // 实时性敏感 UI：very-stale 时禁用降级数据
  }
  return { data: null, level: 'unavailable' };          // 所有降级档都不可用：明确说没有数据，不返回 undefined
}
// 前端：very-stale → 隐藏实时性 UI（SCN-830 语义映射）
```

**评分点**:
- age 计算 + 三级标注（SCN-675）。
- 降级标记携带 age（NODE-690 双通道）。
- 分级阈值配置化（NODE-663）。
- 前端语义映射（SCN-830）。
