---
title: [NODE-928] 笔试题——实现多服务发布拓扑校验（发布计划→拓扑→校验）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-928：手写拓扑校验

**需求与边界**：
- 需求：发布拓扑校验（OPS-251/OPS-291）——① 发布计划拓扑解析（OPS-291 计划）；② 拓扑合法性校验（SDK 先行/依赖序——OPS-251）；③ 拓扑与运行时依赖比对；④ 拓扑变更审计（OPS-273）。
- 边界：① 拓扑的环检测（BLD-324）；② 拓扑与运行时 diff；③ 校验的门禁（OPS-229）。

**答**：
```javascript
async function topologyVerify(plan) {
  await assertNoCycle(plan.steps);                      // 环检测（BLD-324）
  // SDK 先行（OPS-251）：消费方依赖的 SDK 步骤必须存在，且在计划里排在消费方前面
  const sdkFirst = plan.steps.every((s, i) => {
    if (s.role !== 'consumer') return true;
    const sdkIdx = plan.steps.findIndex(p => p.app === s.dependsSdk && p.role === 'first');
    return sdkIdx !== -1 && sdkIdx < i;
  });
  const runtime = await runtimeDependencyVerify(plan); // 拓扑与运行时依赖比对
  const pass = sdkFirst && runtime.gate === 'PASS';    // 校验的门禁（OPS-229）
  await auditTopologyChange(plan, { pass });           // 拓扑变更审计（OPS-273）
  return { sdkFirst, runtime, pass,
    fix: !sdkFirst ? 'SDK 先行——OPS-251' : runtime.gate !== 'PASS' ? runtime.action : null };   // 修复建议
}
```

**评分点**:
- 环检测 + SDK 先行校验（BLD-324/OPS-251）。
- 运行时比对。
- 门禁 + 审计（OPS-229/OPS-273）。
