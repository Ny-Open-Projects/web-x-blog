---
title: [AGT2-001] 前端接入 AI 能力后，怎么做降级与灰度发布？
date: 2026-11-28
categories: [AI与Agent]
tags: [前端面试, 面试题, Agent]
type: 面试题
---

## AGT2-001：前端接入 AI 能力后，怎么做降级与灰度发布？

**答**：
- AI 功能与普通功能最大的区别是**依赖不可控**：模型服务会超时、限流、返回质量不稳定，所以降级设计要按"失败形态"分三类——超时降级、质量降级（低质回复）、配额降级（无可用模型）。
- 降级链路要提前声明：AI 答案 → 缓存的历史答案/预置话术 → 传统非 AI 交互（搜索、表单）。UI 上用「AI 生成，仅供参考」标识 + 降级原因埋点，避免用户把降级结果当成模型能力差。
- 灰度按三个维度切：按流量（功能开关）、按人群（内部员工→白名单→5%→全量）、按场景（先低风险场景如摘要，再高风险场景如自动回复）。
- 每个灰度阶段都要有**回滚开关**（秒级生效的 feature flag）和质量哨兵指标：首 token 延迟 P95、无效回答率、用户点踩率。
- 前端要做的具体事：请求带超时熔断、失败重试上限、流式中断恢复、以及把「模型侧错误码」翻译成用户能懂的文案。

```javascript
// AI 功能带降级的调用封装
async function askAI(prompt, { timeout = 8000, retries = 1 } = {}) {
  for (let i = 0; i <= retries; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
        signal: ctrl.signal,
      });
      if (res.status === 429 || res.status >= 500) throw new Error('upstream');
      return await res.json();
    } catch (e) {
      report('ai_degrade', { reason: e.name, attempt: i });
    } finally {
      clearTimeout(timer);
    }
  }
  return fallbackAnswer(prompt); // 缓存/预置话术/传统交互
}
```

**追问**：
- 质量降级怎么自动发现？——抽检 + 用户点踩信号回流，点踩率超阈值自动收窄灰度。
- 灰度中如何对比效果？——同一 prompt 双版本分流，比较采纳率与延迟，见 AGT2-008。
