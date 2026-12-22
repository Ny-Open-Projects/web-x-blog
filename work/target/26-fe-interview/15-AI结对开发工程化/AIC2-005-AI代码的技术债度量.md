---
title: [AIC2-005] AI 结对开发会带来哪类技术债？怎么度量与控制？
date: 2026-11-28
categories: [AI结对开发工程化]
tags: [前端面试, 面试题, AIC]
type: 面试题
---

## AIC2-005：AI 结对开发会带来哪类技术债？怎么度量与控制？

**答**：
- AI 技术债的特殊形态：不是"代码烂"（AI 代码风格往往很好），而是**结构债与一致性债**，每个模块单看合格，但相似问题用五种不同解法（因为每次生成上下文不同）、重复实现、过度防御、无人真正理解的代码。
- 债务清单：① 重复抽象（AI 不记得仓库里已有实现，新造轮子）；② 依赖膨胀（随手引入新库解决小问题）；③ 过度工程（生成不属于需求的抽象层）；④ 测试债（假测试/快照滥用）；⑤ "解释债"，没人review透的代码长期留存。
- 度量手段（自动化优先）：重复代码检测（相似度阈值报警）、依赖 diff 审计（新增依赖必须 PR 说明）、圈复杂度趋势、变异测试存活率、"最近无人工 commit 触碰"的文件占比（解释债代理指标）。
- 控制机制：抽象复用靠规则文件（见 AIC2-002）+ code review 强制问"仓库里有没有现成的"；依赖审计走 CI 白名单；过度工程靠 PR 范围约束（AI 生成 diff 超出 issue 范围要打回）。
- 清偿节奏：把 AI 债检查放进季度技术债盘点，用"生成量最大的目录"优先排序，债与产出成正比，先还高产出的。
- 一个反直觉观点：AI 结对可能**降低**局部复杂度（生成代码更规范）同时**提高**系统复杂度（模块间一致性下降），度量必须看系统级指标，不能只看文件级 lint 分。

```javascript
// 系统级一致性度量：同目录相似问题解法散度（简化示意）
function measureDivergence(files) {
  const groups = groupByIntent(files);       // 按业务意图聚类（人工标注或规则）
  return Object.entries(groups).map(([intent, fs]) => {
    const styles = fs.map(f => signatureOf(f));   // 抽取实现签名：用了哪些API/模式
    const distinct = new Set(styles).size;
    return {
      intent,
      files: fs.length,
      divergence: distinct / fs.length,      // 越接近 1 越散
      suggestion: distinct > 2 ? `收敛 ${intent} 的实现方式，指派统一封装` : null,
    };
  });
}
```

**追问**：
- 为什么 lint 高分不等于没债？简单说，lint 管局部规范，债多是跨文件的重复与不一致。
- 解释债怎么清？简单说，强制 AI 生成代码的 PR 附"为什么这么做"摘要，评审通过后摘要即文档。
