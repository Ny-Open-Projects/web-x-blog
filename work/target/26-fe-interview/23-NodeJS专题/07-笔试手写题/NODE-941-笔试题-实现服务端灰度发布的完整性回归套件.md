---
title: [NODE-941] 笔试题——实现灰度发布完整性回归套件（E2E 自动验证）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-941：手写回归套件

**需求与边界**：
- 需求：发布回归套件（NODE-900/OPS-229）——① E2E 关键旅程（下单/支付——TST-091 联动）；② 分环境执行（staging→canary——OPS-238 晋升）；③ 失败阻断（OPS-229）；④ 套件的维护（TST-218 flaky 治理联动）。
- 边界：① 套件的覆盖（关键旅程——SCN-941）；② flaky 隔离（TST-218 隔离不阻塞）；③ 套件的版本化（OPS-248）。

**答**：
```javascript
const SUITE_VERSION = '2026.06';                       // 套件的版本化（OPS-248）
async function releaseRegressionSuite(release, { envs = ['staging', 'canary'], e2eRun = e2e } = {}) {
  const journeys = ['browse→order→pay', 'login→profile→settings'];   // 关键旅程（下单 / 支付，TST-091 联动）
  const results = [];
  for (const env of envs) {                            // 分环境执行：staging 全过才晋升到 canary（OPS-238）
    for (const j of journeys) {
      // 环境错误（超时、起不来）算失败，不算 flaky：只有用例自己标了 flaky 才隔离（TST-218）
      const r = await e2eRun(j, { env, baseUrl: previewUrl(release) })   // preview 环境（OPS-287）
        .catch(e => ({ pass: false, flaky: false, error: String(e) }));
      results.push({ journey: j, env, pass: !!r.pass, flaky: !!r.flaky });
    }
    const blocking = results.filter(x => x.env === env && !x.pass && !x.flaky);
    if (blocking.length) {                             // 失败阻断（OPS-229）：不再晋升到下一个环境
      await archiveSuite(release, { version: SUITE_VERSION, results });
      return { blocked: true, env, blocking, results };
    }
  }
  await archiveSuite(release, { version: SUITE_VERSION, results });   // 套件档案（OPS-248）
  return { pass: true, results, quarantined: results.filter(r => !r.pass && r.flaky) };   // 隔离的 flaky 用例单独列出
}
```

**评分点**:
- E2E 关键旅程（TST-091 联动）。
- preview 环境执行（OPS-287）。
- flaky 隔离（TST-218）。
- 档案（OPS-248）。
