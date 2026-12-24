---
title: [NODE-753] 笔试题——实现配置热更新管理器（分类目 + fail-safe）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-753：手写配置热更

**需求与边界**：
- 需求：配置热更管理器（NODE-663）——① schema 校验（坏配置拒绝——保留旧值）；② 分类目路由（hotReload 回调 / needsRestart 标记）；③ 变更审计（diff 记录——OPS-219）；④ 灰度生效（按实例百分比——OPS-228）。
- 边界：① 回调异常隔离（某组件 reload 失败不影响其他——逐个 try）；② 旧值快照（回滚通道——OPS-228 快照回滚）；③ 配置拉取失败的兜底（保留旧值 + 告警）。

**答**：
```javascript
class HotConfig {
  constructor(schema, components, { instanceId = 'instance-0' } = {}) {
    this.schema = schema; this.components = components; this.current = null;
    this.instanceId = instanceId;
    this.snapshots = [];                                // 旧值快照栈（回滚通道）
  }
  onPush(newRaw, { rolloutPct = 100, instanceId = this.instanceId } = {}) {  // 配置中心推送
    const parsed = this.schema.safeParse(newRaw);
    if (!parsed.success) {                             // fail-safe：坏配置保留旧值
      alert({ type: 'BAD_CONFIG', issues: parsed.error });
      return;
    }
    // ④ 灰度生效：按实例稳定分桶，仅 rolloutPct% 的实例应用本次推送
    const bucket = [...String(instanceId)].reduce((h, c) =>
      (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) % 100;
    if (bucket >= rolloutPct) {
      audit({ diff: null, rollout: 'skipped', bucket });
      return;
    }
    const old = this.current;
    const diff = diffConfig(old, parsed.data);
    for (const c of this.components.hotReload) {       // 分类目路由（NODE-663）
      try { c.reload(diff, parsed.data); }             // 逐组件回调
      catch (e) { alert({ type: 'RELOAD_FAIL', comp: c.name, err: e.message }); }   // 隔离
    }
    for (const c of this.components.needsRestart)
      markNeedsRestart(c);                             // 重启类目标记（诚实分类）
    audit({ diff });                                   // 变更审计
    this.snapshotOld(old);                             // 旧值快照（回滚通道）
    this.current = parsed.data;
  }
  snapshotOld(old) { if (old) this.snapshots.push(old); }   // 旧值快照（回滚通道——OPS-228）
  rollback() {                                          // 回到上一版：热更组件按 diff 重载
    const prev = this.snapshots.pop();
    if (!prev) return false;
    const diff = diffConfig(this.current, prev);
    this.current = prev;
    for (const c of this.components.hotReload)
      try { c.reload(diff, prev); } catch (e) { alert({ type: 'RELOAD_FAIL', comp: c.name, err: e.message }); }
    audit({ diff, rollback: true });
    return true;
  }
}
```

**评分点**:
- fail-safe（坏配置保留旧值——NODE-663 容错）。
- 分类目路由（hotReload/needsRestart 诚实分类——NODE-663 假热更防御）。
- 回调异常隔离（逐组件 try——单个失败不影响）。
- 审计 + 旧值快照（OPS-228 回滚通道）。
