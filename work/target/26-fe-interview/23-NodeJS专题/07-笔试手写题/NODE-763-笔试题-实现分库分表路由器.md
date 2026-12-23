---
title: [NODE-763] 笔试题——实现分库分表路由器（基因法 + 一致性 hash）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-763：手写分片路由

**需求与边界**：
- 需求：分片路由（NODE-705）——① 基因法 ID（order_id 嵌 user_gene——双维度路由）；② 一致性 hash 分片（虚拟节点——扩容平滑）；③ 跨片查询检测（无分片键查询 → 拒绝或走异构索引——NODE-705 约束）；④ 扩容迁移双写（OPS-331）。
- 边界：① 一致性 hash 虚拟节点数（150/物理节点——均匀性）；② 跨片聚合的代价声明（聚合查询走数仓——NODE-714）；③ 路由不可用 fail-closed（路由服务挂拒绝写——防错片写）。

**答**：
```javascript
class ShardRouter {
  constructor({ nodes = 64, vnodes = 150 } = {}) {
    this.ring = buildConsistentHashRing(nodes, vnodes);   // 虚拟节点环
  }
  route(gene) { return this.ring.lookup(gene); }        // 基因 → 分片
  static geneOf(userId) { return String(userId).slice(-8); }   // 基因：user_id 后 8 位
  makeOrderId(userId, seq) { return `${seq}${ShardRouter.geneOf(userId)}`; }   // 订单号尾部嵌基因：按订单号也路由得回同一片
  async insert(order) {
    const gene = ShardRouter.geneOf(order.userId);      // user 基因（NODE-705）
    const shard = this.route(gene);
    if (!shard) throw new Error('ROUTE_UNAVAILABLE');   // fail-closed（防错片写）
    order.id = this.makeOrderId(order.userId, nextId());   // 订单号嵌基因
    return shard.db.insert(order);
  }
  async queryByUser(userId) {                           // 同基因同片（双维度）
    const shard = this.route(ShardRouter.geneOf(userId));
    if (!shard) throw new Error('ROUTE_UNAVAILABLE');
    return shard.db.queryByUser(userId);
  }
  async queryByOrder(orderId) {                         // 订单维度：订单号尾部带着基因，与 user 落同一片
    const shard = this.route(String(orderId).slice(-8));
    if (!shard) throw new Error('ROUTE_UNAVAILABLE');
    return shard.db.queryByOrder(orderId);
  }
  async queryBySomethingElse(q) {                       // 无分片键
    throw new NoShardKey();                             // 拒绝（走 ES 异构索引）
  }
}
```

**评分点**:
- 基因法双维度路由（order/user 同片——NODE-705）。
- 一致性 hash 虚拟节点（扩容平滑）。
- 跨片查询 fail-closed（拒绝 → 异构索引——约束显式）。
- 路由不可用 fail-closed（防错片写——数据正确性优先）。
