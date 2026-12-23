---
title: [NODE-833] 笔试题——实现发布后自动回滚执行器（哨兵触发 → 回滚）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-833：手写自动回滚

**需求与边界**：
- 需求：自动回滚执行器（NODE-798/OPS-234）——① 哨兵触发 → 回滚执行（切入口——OPS-251）；② 回滚前检查（回滚通道可达——OPS-243）；③ 回滚后善后链（OPS-227 五步——指标恢复/话术/数据验证/RCA/善后阻塞）；④ 回滚风暴防御（连续回滚次数限制——发布冻结，OPS-234）。
- 边界：① 自动与人工的边界（自动回滚可配置——误回滚代价评估，OPS-298）；② 回滚的审计（OPS-273）；③ 回滚后的发布冻结（同问题修复前的准入——OPS-227）。

**答**：
```javascript
const rollbacksByApp = new Map();                      // 按应用记连续回滚次数（跨发布累计——风暴防御）
class AutoRollbackExecutor {
  constructor(release, { auto = true, maxRollbacks = 2 } = {}) {   // 自动与人工的边界：auto=false 时只给建议（OPS-298）
    this.release = release; this.auto = auto; this.maxRollbacks = maxRollbacks; this.running = false;
  }
  async execute(reason) {
    if (this.running) return { action: 'IN_PROGRESS' };   // 哨兵连发：别并行回滚两次
    this.running = true;
    try {
      if (!this.auto) return { action: 'ROLLBACK_SUGGESTED', reason };   // 只建议，不动手
      const count = rollbacksByApp.get(this.release.app) ?? 0;
      if (count >= this.maxRollbacks) {                 // 回滚风暴防御（OPS-234）
        await freezeReleases(this.release.app);          // 发布冻结
        return { action: 'FROZEN', note: '连续回滚 ≥2——人工介入' };
      }
      const channel = await verifyRollbackChannel(this.release);   // 回滚通道检查（OPS-243）
      if (!channel.ok) return { action: 'MANUAL_REQUIRED', note: '回滚通道异常——值班介入' };
      await switchEntry(this.release.prev);              // 切入口（OPS-251 < 1min）
      rollbacksByApp.set(this.release.app, count + 1);
      await audit({ action: 'AUTO_ROLLBACK', reason, release: this.release.id });   // 审计（OPS-273）
      const recovered = await waitForMetricRecovery(10 * 60_000);   // 指标恢复（OPS-227 第一步）
      if (!recovered) return { action: 'ROOT_CAUSE_NOT_RELEASE', note: '回滚无效——转常规故障' };
      await postRollbackChain(this.release);             // 善后五步（OPS-227）
      return { action: 'ROLLED_BACK', recovered };
    } finally { this.running = false; }
  }
}
```

**评分点**:
- 回滚通道预检（OPS-243 独立验证）。
- 回滚风暴防御（连续 ≥2 → 冻结——人工介入）。
- 善后五步联动（OPS-227 指标恢复/数据验证/善后阻塞）。
- 审计留痕（OPS-273）。
