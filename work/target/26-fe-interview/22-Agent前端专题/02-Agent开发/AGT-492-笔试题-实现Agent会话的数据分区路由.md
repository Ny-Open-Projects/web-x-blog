---
title: [AGT-492] 笔试题——实现会话数据分区路由（一致性哈希+会话粘性+迁移）？
date: 2026-11-20
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-492：手写分区路由：一致性哈希、会话粘性、节点增减最小迁移

**需求与边界**：
- 输入：节点列表（增减动态）、会话 id；输出：路由节点。
- 边界要求：① 一致性哈希（虚拟节点均匀分布）；② 节点增减仅迁移相邻区段（最小迁移原则）；③ 会话粘性（同会话始终同节点——状态本地缓存场景）；④ 节点摘除时粘性会话迁移（状态外置兜底）。

**答**：
```javascript
// 字符串 → 32 位非负整数的稳定散列：FNV-1a，末尾再做一次雪崩混合（murmur3 fmix32）
// 相邻输入（如 "n1:17" 与 "n1:18"）只差最后一个字符，不做雪崩时哈希值挤在一起，虚拟节点在环上分布不均
function hash(s) {
  let h = 0x811c9dc5;
  for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);   // 雪崩：让每个输出位都吃到全部输入位
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
class HashRing {
  constructor({ vnodes = 150 }) {
    this.vnodes = vnodes; this.ring = new Map();  // hash → node
    this.sorted = [];
  }
  addNode(node) {
    for (let i = 0; i < this.vnodes; i++) {
      const h = hash(`${node.id}:${i}`);
      this.ring.set(h, node.id);
    }
    this.rebuild();
  }
  removeNode(node) {
    const id = typeof node === 'string' ? node : node.id;
    const migrations = this.migrationsFor(id);     // 先算迁移清单（此时被摘除的环节点还在）
    for (let i = 0; i < this.vnodes; i++)
      this.ring.delete(hash(`${id}:${i}`));
    this.rebuild();
    return migrations;                            // 原属该节点的 key 改由谁接管
  }
  rebuild() {
    this.sorted = [...this.ring.keys()].sort((a, b) => a - b);
  }
  route(convId) {                                 // 顺时针找第一个节点
    if (!this.sorted.length) throw new Error('哈希环为空：没有可用节点');
    const h = hash(convId);
    const idx = this.sorted.findIndex(k => k >= h);
    const ringKey = this.sorted[idx === -1 ? 0 : idx];
    return { node: this.ring.get(ringKey), sticky: true };
  }
  migrationsFor(removed) {                        // 最小迁移计算
    const moved = [];
    this.sorted.forEach((h, i) => {
      if (this.ring.get(h) !== removed) return;
      // 该 key 原本路由到 removed → 顺时针找第一个不属于 removed 的虚拟节点接管
      let j = (i + 1) % this.sorted.length, guard = 0;
      while (this.ring.get(this.sorted[j]) === removed && guard++ < this.sorted.length)
        j = (j + 1) % this.sorted.length;
      moved.push({ vnode: h, from: removed, to: this.ring.get(this.sorted[j]) });
      // （由状态外置存储执行 copy，粘性缓存重建）
    });
    return moved;
  }
}
// 状态外置（AGT-456）时粘性仅为缓存优化，
// 节点切换不丢数据；本地状态节点必须先迁移再摘除。
```

**评分点**:
- 一致性哈希+虚拟节点实现（均匀分布）。
- 路由顺时针查找含环绕处理（idx=-1 回到首个）。
- 最小迁移原则（仅相邻区段迁移）与摘除迁移清单意识。
- 会话粘性与状态外置的关系（粘性是优化不是正确性依赖）。
