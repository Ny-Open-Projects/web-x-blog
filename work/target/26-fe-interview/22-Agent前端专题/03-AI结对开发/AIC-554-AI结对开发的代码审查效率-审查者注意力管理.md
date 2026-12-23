---
title: [AIC-554] AI 代码审查的注意力管理
date: 2026-11-22
categories: [AI结对开发工程化]
tags: [前端面试, 面试题, AIC]
type: 面试题
---

## AIC-554：AI 代码审查的注意力管理

**答**：
- AI 代码审查的注意力管理（RBL-532 检查点的效率优化）：1) **审查注意力衰减**（人在审查 100 行后注意力下降 50%（审查质量递减——前 50 行审查仔细、后 50 行扫过）；2) **注意力的分配策略**：高优先级段先审（T0 security > T1 logic > T2 boilerplate——RBL-505 分级）；3) **审查的 chunking**（100 行 chunk 审查 + 休息——防注意力衰减（每次审查 chunk ≤ 100 行——超量分次审）；4) **注意力标记**：AI 自动标注"高优先级区域"（安全相关/复杂逻辑/边界条件——人先审标注区）。
- 注意力管理的度量：审查发现率（审出的 bug 数 / 总 bug 数——衰减后审查发现率下降：早期 90% → 后期 40%）；「发现率曲线」= 注意力的量化度量。
- 追问钩子：为什么「审查的 chunking」比「一次性审查全部 diff」发现更多 bug？——一次性审 500 行：前 100 行发现率 90%、后 400 行发现率 40%（注意力衰减——细节被跳过）；分 5 次 100 行审：每次发现率 90%（注意力刷新——休息恢复注意力）；「chunking 的发现率提升 = 50%→90% 的后半段提升」——总发现率从 60% → 85%（同一审查时间发现更多 bug）。

```typescript
// 审查注意力管理
type FileDiff = { path: string; lines: number; riskLevel: number };   // riskLevel：风险分，越大越先审（注意与 T0/T1/T2 的编号方向相反）
function planReview(diff: FileDiff[], { maxChunk = 100 } = {}) {
  if (!(maxChunk > 0)) throw new RangeError('maxChunk must be positive');
  // 1) 按 riskLevel 降序（高优先先审 RBL-505）；风险相同的保持输入顺序
  const sorted = [...diff].sort((a, b) => b.riskLevel - a.riskLevel);
  // 2) 先把每个文件切成不超过 maxChunk 行的区间：单个文件超长时也要分次审（否则一个 chunk 就超过 100 行）
  const slices: { path: string; from: number; to: number; lines: number }[] = [];
  for (const f of sorted)
    for (let from = 1; from <= f.lines; from += maxChunk) {
      const to = Math.min(f.lines, from + maxChunk - 1);
      slices.push({ path: f.path, from, to, lines: to - from + 1 });
    }
  // 3) chunking：贪心装箱，每块不超过 maxChunk 行
  const chunks: typeof slices[] = [];
  let current: typeof slices = []; let lineCount = 0;
  for (const s of slices) {
    if (lineCount + s.lines > maxChunk && current.length) {
      chunks.push(current); current = []; lineCount = 0;
    }
    current.push(s); lineCount += s.lines;
  }
  if (current.length) chunks.push(current);
  return {
    chunks: chunks.map((c, i) => ({
      order: i + 1,
      files: [...new Set(c.map(s => s.path))],
      ranges: c.map(s => `${s.path}:${s.from}-${s.to}`),
      lines: c.reduce((s, f) => s + f.lines, 0),
      note: i > 0 ? '休息后审查——注意力已恢复' : '最高优先级——注意力最佳',
    })),
    totalChunks: chunks.length,
  };
}
```
