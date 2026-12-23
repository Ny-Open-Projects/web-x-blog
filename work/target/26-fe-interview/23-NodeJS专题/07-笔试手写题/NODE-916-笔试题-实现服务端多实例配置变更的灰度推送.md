---
title: [NODE-916] 笔试题——实现配置变更灰度推送（按实例百分比）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-916：手写配置灰度推送

**需求与边界**：
- 需求：配置灰度推送（OPS-228/NODE-663）——① 按实例百分比推送（实例 hash——OPS-228）；② 推送的生效验证（实例上报——NODE-902 心跳）；③ 灰度暂停/回退（OPS-228 快照）；④ 全量推送的门槛（灰度验证通过——OPS-242）。
- 边界：① 实例级推送的幂等（NODE-655）；② 推送失败的实例重试（NODE-663）；③ 灰度期的配置一致性（NODE-902）。

**答**：
```javascript
async function grayPushConfig(cfg, { stages = [10, 50, 100], observeMs = 5 * 60_000 } = {}) {
  const snapshot = snapshotOld(cfg);                   // 旧值快照（OPS-228）
  let reached = 0, rolledBack = false, failedInstances = [];
  for (const pct of stages) {
    const targets = pickInstancesByHash(pct);          // 实例 hash 分组（OPS-228）
    await pushTo(targets, cfg);                        // 推送（实例级幂等，NODE-655）
    let verified = await waitForHeartbeat(targets);    // 生效验证（NODE-902）
    if (!verified.allOk) {                             // 没上报的实例重推一次（NODE-663）
      await pushTo(verified.lagging ?? [], cfg);
      verified = await waitForHeartbeat(targets);
    }
    if (!verified.allOk) {                             // 还不行：回退（OPS-228）
      await rollbackTo(snapshot, targets);
      rolledBack = true; failedInstances = verified.lagging ?? [];
      break;
    }
    reached = pct;
    const obs = await observe(observeMs);              // 观察窗（OPS-242）
    if (obs && obs.ok === false) {                     // 观察窗里指标变差：同样回退
      await rollbackTo(snapshot, targets);
      rolledBack = true;
      break;
    }
  }
  audit({ cfg: cfg.version, stages, reached, rolledBack, failedInstances });   // 审计记的是实际走到哪一档
  return { reached, complete: reached === stages.at(-1), rolledBack, failedInstances };
}
```

**评分点**:
- 实例 hash 分组灰度（OPS-228）。
- 心跳验证 + 失败回退（NODE-902/NODE-663）。
- 观察窗（OPS-242）。
- 快照回滚（OPS-228）。
