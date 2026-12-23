---
title: [NODE-904] 笔试题——实现滚动重启验证（逐实例排空验证）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-904：手写滚动验证

**需求与边界**：
- 需求：滚动重启验证（NODE-665/NODE-722）——① 逐实例重启编排（PDB 约束——NODE-665）；② 每实例的验证（重启后探针通过 + 无请求失败——NODE-743）；③ 失败中止（某实例重启后异常 → 停止滚动——OPS-237 降档）；④ 全量完成的验证（OPS-248）。
- 边界：① 重启的并发控制（maxUnavailable=0——NODE-665）；② 验证的指标（错误率/延迟——窗口内零失败）；③ 重启风暴防御（NODE-648）。

**答**：
```javascript
async function rollingVerify(deployment, { gapMs = 30_000, now = Date.now } = {}) {
  const restarted = []; let failure = null;
  for (const pod of podsOf(deployment)) {              // 逐实例（NODE-665 PDB）
    const errBefore = await windowErrorRate();         // 两个窗口指标都是异步的：都要 await
    const from = now();                               // 重启窗口：从发起重启到就绪
    await restartPod(pod);                             // 触发优雅关闭（NODE-722）
    await waitForReady(pod);                           // readiness 通过（NODE-743）
    const errAfter = await windowErrorRate({ excludePod: pod });
    const failed = await windowRequestFailures({ from, to: now() });   // 窗口内零失败
    if (errAfter > errBefore * 1.2 || failed > 0) {    // 重启引发失败
      failure = { pod, errBefore, errAfter, failed };
      alert({ type: 'ROLLING_FAIL', pod });
      break;                                           // 中止滚动（OPS-237 降档）
    }
    restarted.push(pod);
    await gap(gapMs);                                  // 重启风暴防御（NODE-648）：实例之间留间隔
  }
  const pods = podsOf(deployment);                     // 全量完成验证（OPS-248）
  return { complete: failure === null && restarted.length === pods.length, restarted: restarted.length,
    total: pods.length, allReady: pods.every(podReady), failure };
}
```

**评分点**:
- 逐实例验证（PDB 约束——NODE-665）。
- 重启窗口零失败断言（NODE-743 联动）。
- 失败中止（OPS-237 降档语义）。
- 全量完成验证（OPS-248）。
