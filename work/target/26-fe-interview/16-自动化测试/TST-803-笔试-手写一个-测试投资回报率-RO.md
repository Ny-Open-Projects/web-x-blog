---
title: [TST-803] 笔试：手写一个「测试投资回报率(ROI)」计算模型，量化测试投入的价值
date: 2026-11-23
categories: [自动化测试]
tags: [前端面试, 笔试题, TST]
type: 笔试题
---

## TST-803：笔试：手写一个「测试投资回报率(ROI)」计算模型，量化测试投入的价值
**答**：
- 需求：实现 calcTestROI(input) —— 输入测试成本、各等级缺陷逃逸数量与修复成本、测试拦截缺陷数量，输出 ROI 与结论。
- 公式：ROI = (saved - 测试投入成本) / 测试投入成本，其中 saved = 拦截缺陷避免的线上修复成本（intercepted × 固定成本表 P2 均价） − 逃逸缺陷造成的线上修复成本 Σ(escapedByLevel[级] × FIX_COST[级])。
- 边界：成本为 0 时避免除零返回 null；负数输入抛错；结果保留两位小数；ROI>0 才值得投入。

```javascript
function calcTestROI({ testCost, intercepted = 0, escapedByLevel = {} } = {}) {
  const FIX_COST = { P0: 50000, P1: 10000, P2: 2000, P3: 500 };
  if (testCost < 0 || intercepted < 0) throw new RangeError('成本不可为负');
  if (testCost === 0) return null; // 避免除零
  // 逃逸缺陷造成的线上修复成本（漏网成本，按等级精确扣减）
  const escapedCost = Object.entries(escapedByLevel).reduce((sum, [lv, n]) => {
    if (!(lv in FIX_COST)) throw new Error(`未知缺陷等级 ${lv}`);
    if (n < 0) throw new RangeError('缺陷数不可为负');
    return sum + n * FIX_COST[lv];
  }, 0);
  // 拦截收益：拦截缺陷避免了线上修复成本（无等级明细时用 P2 均价估算）
  const interceptedSaved = intercepted * FIX_COST.P2;
  const saved = interceptedSaved - escapedCost;
  const roi = Number(((saved - testCost) / testCost).toFixed(2));
  return { saved, interceptedSaved, escapedCost, roi, worthwhile: roi > 0,
    verdict: roi > 0 ? '值得投入' : '投入产出失衡，需优化' };
}
console.log(calcTestROI({
  testCost: 50000, intercepted: 80,
  escapedByLevel: { P1: 1 }
})); // interceptedSaved=160000, escapedCost=10000, saved=150000 → roi=2，值得投入

// 对照：一处 P0 漏网 + 高投入即可吃掉收益
console.log(calcTestROI({ testCost: 500000, intercepted: 80,
  escapedByLevel: { P0: 1 } })); // saved=110000 → roi=-0.78，投入产出失衡
```
**评分点**：
- 正确实现 ROI 公式：拦截节省（intercepted × 均价）减去逃逸缺陷造成的线上修复成本，再减测试投入。
- 边界处理：除零返回 null、负数输入抛错、未知缺陷等级报错。
- 能指出「线上缺陷修复成本远高于测试阶段」这一数量级差异是核心加分项。
- 结果保留两位小数并给出可执行的 worthwhile/verdict 结论。
