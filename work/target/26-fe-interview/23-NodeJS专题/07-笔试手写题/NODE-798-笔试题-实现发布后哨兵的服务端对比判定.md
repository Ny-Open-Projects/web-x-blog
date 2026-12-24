---
title: [NODE-798] 笔试题——实现服务端发布哨兵（canary vs stable 对比）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-798：手写发布哨兵

**需求与边界**：
- 需求：服务端金丝雀哨兵（OPS-298）——① canary vs stable 指标对比（错误率/延迟/CPU——版本维度，OPS-231 样本归属）；② 自动判定（hard 指标超阈值——建议回滚/自动，OPS-298）；③ 指标平滑（滑动窗——OPS-298）；④ 恢复检测（回滚后指标恢复——OPS-227 善后）。
- 边界：① 样本量下限（canary 流量小时不判定——OPS-203）；② 基线口径：对照 stable 版本同期滑动均值（不是同时段历史基线；同时段动态基线见 NODE-790 / OPS-304）；③ 判定记录（可审计——OPS-273）。

**答**：
```javascript
function canarySentinel(release, opts = {}) {
  const { windowMs = 10 * 60_000, minSamples = 100,
    ratio = { errorRate: 1.5, latencyP99: 1.3, cpu: 1.4 },          // 倍数阈值
    floor = { errorRate: 0.001, latencyP99: 5, cpu: 0.05 } } = opts;   // 绝对下限：差距太小不算（噪声）
  const canaryWindow = rollingWindow(windowMs);        // 指标平滑（OPS-298）：平滑的是指标，不是判定字符串
  const stableWindow = rollingWindow(windowMs);
  const worse = (name, c, s) => c > s * ratio[name] && c - s > floor[name];   // 倍数 + 绝对下限（OPS-298）
  return {
    async evaluate() {
      const canaryRaw = await metrics.slice({ version: release.version });
      const stableRaw = await metrics.slice({ version: release.stableVersion });
      if (canaryRaw.samples < minSamples)
        return { verdict: 'INSUFFICIENT', note: '样本不足——OPS-203' };   // 小流量不判定
      canaryWindow.push(canaryRaw); stableWindow.push(stableRaw);   // rollingWindow(ms)：push(样本)、average() 回各指标的滑动均值
      const canary = canaryWindow.average(); const stable = stableWindow.average();
      const verdicts = {
        errorRate: worse('errorRate', canary.errorRate, stable.errorRate) ? 'FAIL' : 'OK',
        latencyP99: worse('latencyP99', canary.p99, stable.p99) ? 'FAIL' : 'OK',
        cpu: worse('cpu', canary.cpu, stable.cpu) ? 'FAIL' : 'OK',
      };
      const fails = Object.entries(verdicts).filter(([, v]) => v === 'FAIL');
      await audit({ release: release.id, verdicts, canary, stable });   // 判定记录（OPS-273）
      if (fails.length) return { action: 'ROLLBACK_SUGGESTED', fails };   // 自动回滚可配置（OPS-298）
      return { verdicts };
    },
    async onRollbackDone() {                           // 恢复检测（OPS-227）：回滚后线上只剩 stable，看它的指标回没回来
      return waitForMetricRecovery({ version: release.stableVersion }, 10 * 60_000);
    },
  };
}
```

**评分点**:
- 版本维度对比（样本侧版本——OPS-231）。
- 样本量下限 + 倍数判定（OPS-203/OPS-298）。
- 判定记录审计（OPS-273 计划冻结配套）。
- 回滚后恢复检测（善后闭环——OPS-227）。
