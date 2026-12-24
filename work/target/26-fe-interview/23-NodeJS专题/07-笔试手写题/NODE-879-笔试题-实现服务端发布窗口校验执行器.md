---
title: [NODE-879] 笔试题——实现发布窗口校验执行器（窗口+封网+豁免）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-879：手写窗口校验

**需求与边界**：
- 需求：发布窗口校验（OPS-258/OPS-322）——① 窗口规则（周一至周四 14-17 时，周五下午禁发——OPS-258/OPS-322）；② 封网期（大促封网）；③ hotfix 豁免（升级审批——OPS-322）；④ 并发发布上限（OPS-322）。
- 边界：① 时区（目标地域本地——SCN-831）；② 节假日日历（OPS-322 节前）；③ 校验记录审计（OPS-220）。

**答**：
```javascript
async function releaseWindowCheck(plan) {
  if (plan.hotfix) {                                     // hotfix：有审批过的豁免才放行（OPS-322）
    if (!plan.waiver) return { allowed: false, blocked: 'HOTFIX_WAIVER_MISSING' };
    await audit({ bypass: 'HOTFIX', plan: plan.id, waiver: plan.waiver });   // 豁免审计（OPS-229/OPS-220）
    return { allowed: true, bypass: 'HOTFIX' };
  }
  const local = toLocalTime(plan.window, plan.region); // 时区（SCN-831）
  const wd = local.getDay(), hr = local.getHours();
  let result;
  if (freezeCalendar.isFrozen(local)) result = { blocked: 'FREEZE' };   // 封网
  else if (holidayCalendar.daysTo(local) <= 2) result = { blocked: 'PRE_HOLIDAY' };   // 节前（OPS-322）
  else if (wd === 0 || wd === 6 || wd === 5 && hr >= 12 || hr < 14 || hr >= 17)
    result = { blocked: 'OUT_OF_WINDOW', note: '周五下午/节假日禁发（OPS-258）' };   // 窗口规则：工作日 14-17 时
  else {
    const concurrent = await concurrentReleases(plan.region);   // 并发上限（OPS-322）
    result = concurrent >= 2 ? { blocked: 'CONCURRENT', note: `已有 ${concurrent} 个发布` } : { allowed: true };
  }
  await audit({ plan: plan.id, ...result });             // 校验记录审计（OPS-220）：拦下的也记
  return { allowed: !result.blocked, ...result };
}
```

**评分点**:
- 窗口规则 + 封网 + 节前（OPS-258/OPS-322）。
- hotfix 豁免审计（OPS-229/OPS-220）。
- 并发上限（OPS-322）。
- 时区感知（SCN-831）。
