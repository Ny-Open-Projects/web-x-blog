---
title: [NODE-856] 笔试题——实现灰度数据双写开关（expand 阶段控制）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-856：手写双写开关

**需求与边界**：
- 需求：双写开关（OPS-331 expand）——① 双写开关（配置中心热更——NODE-663）；② 双写失败语义（旧列成功新列失败——容错策略：新列失败不阻断旧列——主从优先级）；③ 一致性监测（NODE-793 漂移检测联动）；④ 收敛后关闭双写（contract 阶段——OPS-331）。
- 边界：① 双写的性能开销（双写延迟——异步双写，NODE-653 outbox）；② 双写失败的重试队列（NODE-733）；③ 开关的状态机（off→dual→new-only——三阶段）。

**答**：
```javascript
const MODES = ['off', 'dual', 'new-only'];               // 三阶段（OPS-331）：off → dual → new-only
class DualWriteSwitch {
  constructor({ asyncDual = false } = {}) { this.asyncDual = asyncDual; this.deadLetters = []; }   // 异步双写：主写入不等新列（NODE-653 outbox 思路）
  async write(entity, data) {
    const mode = config.get(`dualwrite:${entity}`) ?? 'off';   // 热更开关（NODE-663）
    if (mode === 'new-only') return db.new.write(entity, data);   // contract 后只写新
    const main = await db.old.write(entity, data);       // 旧列是主数据：它失败整笔就失败（主从优先级）
    if (mode === 'dual') await this.writeSecondary(entity, data, this.asyncDual);   // 新列（OPS-331 expand）
    return main;
  }
  async writeSecondary(entity, data, background) {
    const run = (async () => {
      try { await db.new.write(entity, data); }
      catch (e) { await this.enqueueRetry(entity, data, e); }   // 新列失败：进重试队列，不阻断主写入
    })();
    if (!background) return run;
    run.catch(() => {});                                 // 异步双写：不等；失败已经进了重试队列
    return undefined;
  }
  async enqueueRetry(entity, data, e) {
    try { await retryQueue.add(entity, data); }
    catch (qe) { this.deadLetters.push({ entity, data, error: String(e), queueError: String(qe) }); }   // 队列也挂了：先留在本地，别把主写入带崩
  }
  // 推进开关：只能一档一档走；漂移期间锁在 dual（NODE-793 联动）
  async promote(entity, next) {
    const cur = config.get(`dualwrite:${entity}`) ?? 'off';
    if (!MODES.includes(next) || MODES.indexOf(next) !== MODES.indexOf(cur) + 1) throw new Error(`BAD_TRANSITION:${cur}→${next}`);
    if (config.get(`dualwrite:${entity}:lock`)) throw new Error(`LOCKED_BY_DRIFT:${entity}`);
    await config.set(`dualwrite:${entity}`, next);
    await audit({ type: 'DUAL_WRITE_PROMOTE', entity, from: cur, to: next });
  }
}
// 一致性监测联动（NODE-793）：漂移超阈值 → 锁在 dual 并告警。不改写模式：停掉新列写入只会让缺口更大
function installDriftGuard(driftMonitor, { threshold = 0.001 } = {}) {
  driftMonitor.on('drift', async ({ table, rate }) => {
    if (!(rate > threshold)) return;
    await config.set(`dualwrite:${table}:lock`, true);
    await alert({ type: 'DUAL_WRITE_DRIFT', table, rate });
  });
}
```

**评分点**:
- 三阶段开关（off/dual/new-only——OPS-331）。
- 主从优先级（旧列失败阻断、新列失败重试——OPS-331 主数据语义）。
- 一致性监测联动（漂移暂停切换——NODE-793）。
- 热更开关（NODE-663）。
