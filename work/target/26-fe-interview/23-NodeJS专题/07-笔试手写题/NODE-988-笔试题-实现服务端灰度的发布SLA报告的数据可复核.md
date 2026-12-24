---
title: [NODE-988] 笔试题——实现 SLA 报告可复核（数据快照+分析代码）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-988：手写可复核

**需求与边界**：
- 需求：SLA 报告可复核（OPS-284）——① 报告的可复核包（快照+口径+代码——OPS-284）；② 口径版本；③ 复核的验证（重算比对——OPS-284）；④ 复核的消费（争议仲裁）。
- 边界：① 口径版本化；② 数据快照；③ 重算的一致性。

**答**：
```javascript
// 稳定序列化：键按字典序——重算方和自己算出来的字节才一致
function canonical(x) {
  if (Array.isArray(x)) return `[${x.map(canonical).join(',')}]`;
  if (x && typeof x === 'object') return `{${Object.keys(x).sort().map(k => `${JSON.stringify(k)}:${canonical(x[k])}`).join(',')}}`;
  return JSON.stringify(x) ?? 'undefined';            // JSON.stringify(undefined) 是 undefined，补成字符串
}
// 分析代码本体：可复核包要带「快照 + 口径 + 代码」三样，
// 只给版本号常量的话第三方拿不到能重算的代码，包并不自足
const ANALYSIS_CODE = `
function computeCompliance(metrics) {
  return metrics.length
    ? metrics.reduce((s, m) => s + m.compliance, 0) / metrics.length
    : 1;
}`;                                                    // 分析代码（随包分发）
const ANALYSIS_CODE_VER = 'v3';                       // 代码版本号（与代码本体一起给，便于对版本）
async function slaReplicationPack(report) {
  const expectedHash = sha256(canonical(report.results));   // 期望结果
  const pack = {
    config: report.calVer,                             // 口径版本
    dataSnapshot: report.dataRev,                      // 快照
    analysisCode: ANALYSIS_CODE,                       // 分析代码本体（可复核包三要素之一：快照+口径+代码）
    analysisCodeVer: ANALYSIS_CODE_VER,               // 代码版本号（与代码本体一起给，便于对版本）
    expectedHash,
    verify: async (third) => {                         // 第三方重算（OPS-284）
      const recomputed = await third.recompute(pack.dataSnapshot, pack.config);   // 用包里的快照与口径版本去重算
      const recomputedHash = sha256(canonical(recomputed));
      return { ok: recomputedHash === expectedHash, recomputedHash };   // 重算比对：对不上交争议仲裁
    },
  };
  return pack;
}
```

**评分点**:
- 可复核包四要素（OPS-284）。
- 口径版本化。
- 第三方重算（争议仲裁）。
