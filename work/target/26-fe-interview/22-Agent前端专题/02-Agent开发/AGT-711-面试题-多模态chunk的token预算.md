---
title: [AGT-711] 图文混合上下文里，图片 token 远贵于文本，预算怎么分配？
date: 2026-11-21
categories: [AI与Agent]
tags: [前端面试, 面试题, Agent]
type: 面试题
---

## AGT-711：图文混合上下文里，图片 token 远贵于文本，预算怎么分配

**答**：
- 图片按「信息密度预算」：一张图 ≈ 1000~2000 tokens，检索命中 10 张图就爆预算；策略是图片分档——关键图（答案引用的）全量传、相关图降为缩略图+描述文本、弱相关只留标题引用。
- 动态降级：预算不够时优先保「答案必需模态」（问图表数据就保图表原图，把无关文本块压缩），按 query 意图分配预算权重。
- 计量与缓存：vision 调用结果（描述/提取）缓存复用，同一图片在同会话内不重复计费。

```javascript
function allocateBudget(candidates, budget, query) {
  const intentWeights = detectModality(query);     // { image: 0.6, text: 0.4 }：按 query 意图分配预算权重
  const cap = { image: budget * intentWeights.image, text: budget * intentWeights.text };
  const used = { image: 0, text: 0 };
  const costOf = c => c.kind === 'image' ? IMG_TOKENS : c.kind === 'thumb' ? 200 : tokenCount(c.text);
  const kept = [];
  for (const c of [...candidates].sort(byRelevance)) {      // 相关度高的先占预算
    const modality = c.kind === 'text' ? 'text' : 'image';  // 缩略图仍算图片预算
    if (used[modality] + costOf(c) <= cap[modality]) {
      used[modality] += costOf(c);
      kept.push(c);
    } else if (c.kind === 'image' && used.image + 200 <= cap.image) {
      used.image += 200;
      kept.push(thumbnailize(c));                          // 图片降档：缩略图 + 描述文本
    } else if (c.kind === 'image') {
      kept.push({ ...c, kind: 'title', title: c.title });   // 弱相关只留标题引用，不占预算
    }                                                      // 文本超预算的直接丢
  }
  return kept;
}
```

