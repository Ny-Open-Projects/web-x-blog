---
title: [AGT-646] 手写 srmCheck：分流比偏离检测、卡方检验近似、污染检测？
date: 2026-11-21
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-646：手写 srmCheck：分流比偏离检测、卡方检验近似、污染检测

**需求与边界**：
- 实现 srmCheck(exp, window)：检测实验组/对照组分流比是否偏离配置。
- 边界要求：① 偏离度 = |实际占比 - 配置占比|，>2% 告警；② 用卡方统计量判定显著性（样本大时 2% 也显著）；③ 污染检测：同一用户出现在两组（会话粘性被破坏）数量 >0 即告警；④ 样本不足（<1000）返回 pending。

**答**：
```javascript
function srmCheck(exp, window) {
  const { treat = 0, ctrl = 0 } = window.groups ?? {};
  const n = treat + ctrl;
  const crossUsers = window.crossUsers ?? 0;
  const polluted = crossUsers > 0;              // 同一用户出现在两组：和样本量无关，> 0 即告警
  if (n < 1000) return polluted
    ? { status: 'alarm', n, polluted, reasons: ['polluted'], action: 'fix_sticky_bucket' }
    : { status: 'pending', n };                // 样本不足不误报分流偏离
  const ratio = exp.ratio;
  if (!(ratio > 0 && ratio < 1)) throw new RangeError('exp.ratio 必须在 (0, 1)');
  const expected = n * ratio;                  // 期望实验组数
  const chi = (treat - expected) ** 2 / expected
    + (ctrl - (n - expected)) ** 2 / (n - expected); // 卡方统计量
  const sig = chi > 3.84;                      // df=1, p=0.05
  const dev = Math.abs(treat / n - ratio);     // 偏离度
  const overDev = dev > 0.02 + 1e-9;           // 留一点浮点容差：恰好 2% 不算超
  const reasons = [
    overDev && 'deviation', sig && 'significant', polluted && 'polluted',
  ].filter(Boolean);
  return {
    status: reasons.length ? 'alarm' : 'ok',   // 偏离度 > 2% 或统计显著或被污染，任一成立即告警
    reasons, dev, chi,
    polluted: crossUsers,                      // 跨组用户数
    action: polluted ? 'fix_sticky_bucket'
      : sig ? 'check_hash_salt' : null,        // 污染比分流偏离更严重，优先处理
  };
}
```

**评分点**:
- 卡方 + 偏离度双判据（样本大时微小偏离也显著）。
- 污染检测独立（粘性破坏比分流偏离更严重），给出对应修复动作。
- 样本不足 pending 不误报。

