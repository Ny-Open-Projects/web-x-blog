---
title: [NODE-826] 笔试题——实现 BFF 灰度与 AB 实验联动（分流一致）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-826：手写灰度 AB 联动

**需求与边界**：
- 需求：灰度与 AB 联动（ENG-253）——① 分层正交（灰度桶与实验桶独立盐——ENG-253）；② BFF 侧实验分流（统一分流器——ENG-296）；③ 分流结果透传（下游实验一致——OPS-216 标记）；④ 组合爆炸防御（ENG-253 数量告警）。
- 边界：① 分流键统一（userId + layer salt——ENG-253）；② 分流结果持久（会话 sticky——OPS-244）；③ 实验结束的清理（OPS-224 代码化联动）。

**答**：
```javascript
const GRAY_BUCKETS = 2;                                // 灰度桶数（stable / canary）
const MAX_COMBOS = 16;                                 // 组合数上限
function splitter() {                                  // 挂成网关 / BFF 中间件
  return (req, res, next) => {
    const subject = req.user?.id ?? req.sessionID;     // 分流键统一（userId——会话 sticky，OPS-244）
    const bucket = graySplit(subject, { layer: 'release' });   // 灰度层（ENG-253）
    const experiments = {};
    let combos = GRAY_BUCKETS;                          // 组合数 = 灰度桶数 × 各实验分组数
    for (const exp of activeExperiments()) {             // 实验层独立盐（正交——ENG-253）
      experiments[exp.id] = abSplit(subject, { layer: `exp:${exp.id}` });
      combos *= exp.variants?.length ?? 2;
    }
    if (combos > MAX_COMBOS)                            // 组合爆炸防御：数量告警（ENG-253）
      warn('组合爆炸——归因失效风险（ENG-253）');
    tenantCtx.run({ ...tenantCtx.getStore(), gray: bucket, exp: experiments }, next);   // 透传下游（OPS-216）
  };
}
```

**评分点**:
- 分层正交（灰度层与实验层独立盐——ENG-253）。
- 组合爆炸防御（数量告警——ENG-253）。
- 分流结果透传下游（标记贯穿——OPS-216）。
- 会话 sticky（OPS-244 分组稳定）。
