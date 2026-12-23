---
title: [NODE-869] 笔试题——实现优惠叠加计算器（服务端权威 + 校验）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-869：手写优惠计算

**需求与边界**：
- 需求：优惠叠加（SCN-854/SCN-804）——① 优惠叠加规则（互斥/可叠加——规则表，SCN-804 裁剪）；② 服务端权威计算（SCN-854）；③ 计算的可解释（每项优惠的金额拆分——用户可见拆分）；④ 精度（整数分）。
- 边界：① 优惠互斥规则（满减与折扣互斥——规则引擎，NODE-686）；② 拆分精度（优惠分摊到行——尾差处理——整数分）；③ 优惠的防刷（发放限流——SCN-854）。

**答**：
```javascript
const STACK_RULES = { fullReduction: { exclusiveWith: ['discount'] }, coupon: { stackable: true } };
function conflictsWith(c, applied, rules) {              // 互斥是对称的：A 声明与 B 互斥，B 也不能叠在 A 后面
  const ex = (t) => rules[t]?.exclusiveWith ?? [];
  return applied.some((a) => ex(c.type).includes(a.type) || ex(a.type).includes(c.type));
}
function calcDiscounts(order, coupons) {
  let remaining = order.totalFen;
  const applied = [], breakdown = [];
  for (const c of [...coupons].sort(byPriority)) {      // 优先级（SCN-854）；边算边判互斥——先全过滤再算，互斥永远查不到已用的券
    if (conflictsWith(c, applied, STACK_RULES)) continue;   // 互斥规则（NODE-686）
    const cut = Math.min(Math.floor(c.calc(remaining)), remaining);   // 服务端权威计算（SCN-854）：整数分、不扣成负数
    if (!(cut > 0)) continue;
    applied.push(c); breakdown.push({ coupon: c.id, cut });
    remaining -= cut;
  }
  return { totalCut: order.totalFen - remaining, breakdown, lines: splitToFen(breakdown, order.items), applied };   // 可解释：每项优惠减了多少、摊到哪一行
}
// 尾差处理：每项优惠按行金额比例摊到各行（向下取整），余数给最后一行——保证 Σ行优惠 = 总优惠（精度）
function splitToFen(breakdown, items) {
  const total = items.reduce((s, it) => s + it.amountFen, 0);
  const byItem = items.map((it) => ({ itemId: it.id, cut: 0 }));
  for (const { cut } of breakdown) {
    let used = 0;
    items.forEach((it, i) => {
      if (i === items.length - 1) return;
      const share = total ? Math.floor(cut * it.amountFen / total) : 0;
      byItem[i].cut += share; used += share;
    });
    byItem[items.length - 1].cut += cut - used;         // 最后一行吸收尾差
  }
  return byItem;
}
```

**评分点**:
- 服务端权威计算（SCN-854）。
- 互斥规则表 + 优先级（NODE-686 规则引擎联动）。
- 行级分摊 + 尾差吸收（整数分精度）。
- 计算可解释（breakdown 用户可见）。
