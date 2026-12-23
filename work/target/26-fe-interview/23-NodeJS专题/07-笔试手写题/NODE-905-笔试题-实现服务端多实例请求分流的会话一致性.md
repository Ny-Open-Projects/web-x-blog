---
title: [NODE-905] 笔试题——实现多实例请求分流的会话一致性（sticky + 回退）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-905：手写会话一致

**需求与边界**：
- 需求：sticky 分流（OPS-244）——① 会话版本戳（cookie——OPS-244）；② sticky 失效回退（实例下线——重新分流，NODE-703 服务发现联动）；③ 灰度横跳防御（OPS-244 核心语义）；④ sticky 与弹性伸缩的冲突（缩容实例的会话迁移——NODE-834）。
- 边界：① sticky 的 TTL（24h——OPS-244）；② 回退后的数据一致性（新实例拿不到旧实例内存状态——状态外置，NODE-637）；③ sticky 的覆盖（紧急回滚——OPS-244）。

**答**：
```javascript
const STICKY_TTL = 24 * 3600_000;                      // sticky 的 TTL：24h（OPS-244）
function resolveInstance(session, user, instances, { emergencyRollback = false, now = Date.now } = {}) {
  // 紧急回滚覆盖 sticky（OPS-244）：先于命中判断，否则实例还健康时永远覆盖不了
  if (emergencyRollback) { delete session.instanceId; delete session.stickyUntil; return stableInstance(); }
  // sticky 命中：实例还在、健康、且没过期
  const sticky = instances.find(i => i.id === session.instanceId);
  if (sticky?.healthy && now() < (session.stickyUntil ?? Infinity)) return sticky.id;
  const inst = lb.pick(user);
  session.instanceId = inst.id;                        // 首次分配固化
  session.stickyUntil = now() + STICKY_TTL;
  return inst.id;
}
// 实例下线：sticky 夻效 → 重新分流（NODE-703 discovery watch）。
// 重新分流是安全的，前提是会话状态外置（Redis 等）而不在实例内存里（NODE-637 集群原则）
function watchDiscovery(discovery, sessionsOn) {
  const onRemoved = id => sessionsOn(id).forEach(s => { delete s.instanceId; delete s.stickyUntil; });
  discovery.on('removed', onRemoved);
  return () => discovery.off('removed', onRemoved);    // 可解绑
}
```

**评分点**:
- sticky 命中/失效/覆盖三语义（OPS-244）。
- 实例下线的 sticky 失效（NODE-703 联动）。
- 状态外置声明（NODE-637 集群原则）。
- 紧急回滚覆盖（OPS-244）。
