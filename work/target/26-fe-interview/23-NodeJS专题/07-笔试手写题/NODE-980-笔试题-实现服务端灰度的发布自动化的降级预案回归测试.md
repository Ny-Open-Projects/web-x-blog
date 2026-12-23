---
title: [NODE-980] 笔试题——实现降级预案回归测试（预案生效的自动验证）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-980：手写预案回归

**需求与边界**：
- 需求：预案回归（SCN-890/SCN-980）——① 预案的自动验证（SCN-890 探活）；② 预案的回归套件（CI——OPS-269）；③ 预案的失效告警（SCN-890 P0）；④ 套件的覆盖度（OPS-279）。
- 边界：① 注入器联动（OPS-281）；② 合成标记（NODE-717）；③ 套件的 flaky 隔离（TST-218）。

**答**：
```javascript
async function degradeRegressionSuite() {
  const results = [];
  for (const card of playbookCards()) {                // 预案卡片
    let r;
    try { r = await executeCardWithInjection(card, { synthetic: true, pct: 10 }); }   // 注入 + 合成（OPS-281）
    catch (e) { r = { verified: false, error: String(e) }; }   // 一张卡片炸了不拖垮整套
    results.push({ card: card.id, pass: r.verified === true, flaky: r.flaky === true, error: r.error });
  }
  const broken = results.filter(r => !r.pass && !r.flaky);   // flaky 隔离（TST-218）：稳定失败的才阻断
  const flaky = results.filter(r => r.flaky);
  if (broken.length) await alert({ type: 'PLAYBOOK_BROKEN', cards: broken, level: 'block' });   // P0（SCN-890）
  if (flaky.length) await alert({ type: 'PLAYBOOK_FLAKY', cards: flaky.map(r => r.card), level: 'warn' });   // 不稳定的只提醒，但要看得见
  return { results, broken, flaky, coverage: coverageCalc(results) };   // OPS-279
}
```

**评分点**:
- 预案卡片回归（联想-890）。
- 注入 + 合成标记（OPS-281）。
- flaky 隔离（TST-218）。
- 覆盖度（OPS-279）。
