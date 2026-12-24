---
title: [WCN-071] 笔试：手写 computed（惰性求值 + 脏标记 + 相等短路）
date: 2026-11-19
categories: [去框架化组件]
tags: [前端面试, 笔试题, Signals]
type: 笔试题
---

## WCN-071：笔试：手写 computed

**题目**：基于上题的 signal 原语实现 `computed(fn)`：① 返回只读 getter；② 依赖变化只标脏不立即重算（push-pull）；③ 读取时重算一次；④ 重算结果与旧值 Object.is 相等时不通知订阅者（下游 effect 不触发）；⑤ 支持 computed 依赖 computed 的链式场景；⑥ 循环依赖检测。

**答**：

```javascript
let activeSub = null;

export function computed(fn) {
  let value, dirty = true, computing = false;
  const deps = new Set();        // 我依赖的上游节点（signal / computed）
  const subs = new Set();        // 依赖我的下游节点（computed / effect）
  const self = {
    deps, subs,
    invalidate: () => { dirty = true; recompute(); }, // 上游变更：标脏并重算（pull）
  };
  function recompute() {
    if (!dirty || computing) return; // 正在重算时只标脏，由本轮结束后读取方再拉取
    computing = true;
    for (const d of deps) d.subs.delete(self); deps.clear(); // 重算前清空并重建依赖（动态分支）
    const prev = activeSub; activeSub = self;
    try {
      const nv = fn();
      dirty = false;
      if (!Object.is(nv, value)) {         // 相等短路：值没变就不向下游传播 invalidate
        value = nv;
        for (const s of [...subs]) s.invalidate(); // 快照遍历：下游重算会重建依赖 Set
      }
    } finally { activeSub = prev; computing = false; }
  }
  const read = () => {
    if (activeSub === self) throw new Error('循环依赖: computed 读取了自身'); // 重入 = 成环
    if (activeSub) {                       // 被别人读取：双向登记（下游 subs ← 我，我的 deps ← 下游）
      subs.add(activeSub);
      activeSub.deps.add(self);
    }
    if (dirty) recompute();
    return value;
  };
  read.invalidate = () => { dirty = true; recompute(); }; // pull 时立即重算
  return read;
}

// 链式口径：c = computed(() => b() + a())；改 a → b/c 都只标脏 → 读 c 时一条链重算一次
// 循环：computed(() => c() + 1) 依赖自身 → read 时 activeSub === self 抛错（重入检测）
```

**评分点**：
- push-pull 双阶段：写入只标脏（invalidate 传播），读取才重算。
- 相等短路：computed 新旧值 Object.is 相等时不向下游传播（下游 effect 不跑）。
- 重算前清空并重建依赖（动态分支依赖）。
- 循环依赖检测（重入 self 抛错）与链式 computed 的拓扑顺序正确性。
