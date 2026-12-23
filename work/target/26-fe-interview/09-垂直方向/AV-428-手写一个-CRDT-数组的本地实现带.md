---
title: [AV-428] 手写一个 CRDT 数组的本地实现（带 siteId 的 LWW 列表）
date: 2026-11-22
categories: [垂直方向]
tags: [前端面试, 笔试题, 09]
type: 笔试题
---

## AV-428：手写一个 CRDT 数组的本地实现（带 siteId 的 LWW 列表）

**答**：
- 需求：implement LWWList(siteId)。insert(index, value) 产生带 (ts, siteId) 的元素；remoteInsert(element) 合并（同 index 冲突 ts 新者胜，ts 相同 siteId 大者胜）；toArray() 输出排序结果；保证两端合并结果一致。
- 边界：ts 用逻辑时钟（递增）；并发同 index 插入两侧各保留自己的再按规则排序；删除走墓碑。
- 评分点：LWW 规则；逻辑时钟；墓碑；排序一致

```javascript
class LWWList {
  constructor(siteId) {
    this.siteId = siteId; this.clock = 0;
    this.items = [];                                  // { id, value, ts, site, index, deleted }
  }
  _cmp(a, b) {                                        // 双端统一全序：ts → site（并发同 index 也确定收敛）
    return a.ts - b.ts || (a.site < b.site ? -1 : a.site > b.site ? 1 : 0);
  }
  _sort() { this.items.sort((a, b) => this._cmp(a, b)); }
  insert(index, value) {
    this.clock++;
    const item = { id: `${this.siteId}-${this.clock}`, value,
      ts: this.clock, site: this.siteId, index, deleted: false };
    this.items.push(item);
    this._sort();                                    // 本地与远端走同一排序，合并结果一致
    return item;
  }
  remove(id) {                                       // 墓碑删除：不物理删，ts 提升到最新
    const item = this.items.find(i => i.id === id);
    if (!item) return null;
    this.clock++;
    const tomb = { ...item, ts: this.clock, site: this.siteId, deleted: true };
    Object.assign(item, tomb);
    this._sort();
    return tomb;
  }
  remoteUpsert(item) {
    this.clock = Math.max(this.clock, item.ts);
    const existing = this.items.find(i => i.id === item.id);
    if (existing) {
      if (this._cmp(item, existing) > 0) Object.assign(existing, item);   // LWW：ts 大者胜，同 ts site 大者胜
    } else {
      this.items.push({ ...item });                  // 未知位置也先收下，再按统一全序归位
    }
    this._sort();
  }
  toArray() { return this.items.filter(i => !i.deleted).map(i => i.value); }
}
```
