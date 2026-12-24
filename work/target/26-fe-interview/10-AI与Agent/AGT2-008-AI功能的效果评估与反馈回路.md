---
title: [AGT2-008] AI 功能上线后，怎么设计效果评估与反馈回路？
date: 2026-11-28
categories: [AI与Agent]
tags: [前端面试, 面试题, Agent]
type: 面试题
---

## AGT2-008：AI 功能上线后，怎么设计效果评估与反馈回路？

**答**：
- 评估分三层：**在线指标**（真实用户行为）、**离线评测集**（固定题集跑分）、**人工抽检**。只看在线会漂移（用户构成变化），只看离线会失真（评测集过拟合），三层互相校准。
- 在线指标要挑「行为代理」而不是满意度问卷：采纳率（AI 建议被点击/使用）、编辑距离（用户改了多少）、重试率、放弃率、点踩率。这些比"评分弹窗"信号真实且无打扰。
- 反馈采集的关键设计：**定位到片段**的反馈（对某段答案点赞/点踩），而不是只对整条消息——否则无法定位是检索错了还是生成错了。
- 前端埋点要带全上下文：模型版本、prompt 模板版本、检索命中的文档 ID、耗时、是否降级——没有这些维度，负反馈无法归因到「换了模型」还是「换了两版提示词」。
- 回路闭环：负反馈样本自动进评测集 → 离线跑分确认问题 → 修 prompt/换模型 → 灰度验证 → 全量。评测集要防泄漏（不要把线上原文原样进评测集后又当 prompt few-shot）。
- 成本与效果要一起看：采纳率提升 2% 但 token 成本涨 50% 的方案不成立，评估面板要并排展示。

```javascript
// 片段级反馈埋点（带归因上下文）
function feedback(anchor, verdict, ctx) {
  report('ai_feedback', {
    verdict,                                // 'up' | 'down'
    span: [anchor.start, anchor.end],       // 定位到答案片段
    sessionId: ctx.sessionId,
    messageId: ctx.msgId,
    modelVersion: ctx.modelVersion,         // 归因四件套
    promptTemplate: ctx.templateVersion,
    retrievalDocs: ctx.hitDocIds,
    degraded: ctx.degraded,
  });
  if (verdict === 'down') queueForEvalSample(ctx); // 进离线评测池
}
```

**追问**：
- 采纳率怎么定义才不失真？——按「AI 输出未被修改地被使用」计，自动加分母去重，防止用户重复触发刷高。
- 离线评测集怎么构建？——线上真实负反馈抽样 + 人工构造边界用例，每类能力独立子集，见 18-经典算法题库之外的 `_prep/09` 冲刺思路类似：分层抽样。
