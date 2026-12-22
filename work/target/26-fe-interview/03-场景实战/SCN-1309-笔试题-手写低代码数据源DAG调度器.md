---
title: [SCN-1309] 笔试题：手写低代码数据源 DAG 调度器（拓扑排序 + 环检测 + 依赖结果注入）？
date: 2026-12-22
categories: [场景实战]
tags: [前端面试, 笔试题, 场景实战, 低代码]
type: 笔试题
---

## SCN-1309：手写低代码数据源 DAG 调度器

**需求与边界**：
- 输入：数据源列表 `[{ id, deps: string[] }]` 与解析函数 `resolve(source, doneResults)`。
- 输出：`{ ok: true, order, results }`；有环或引用了不存在依赖时返回 `{ ok: false, error, order? }`。
- 边界：① 被依赖的数据源先执行，结果注入 `doneResults`；② 无依赖的源可并行，本实现按队列串行演示顺序；③ 未知依赖明确报出 `source -> dep`；④ 存在环时不能返回部分可用的假成功，必须报出环中节点。

**答**：
```javascript
function schedule(sources, resolve) {
  const byId = new Map();
  for (const s of sources) {
    if (byId.has(s.id)) return { ok: false, error: `重复数据源: ${s.id}` };
    byId.set(s.id, s);
  }

  const indeg = new Map();
  const children = new Map();     // dep -> [依赖它的源]
  for (const s of sources) {
    indeg.set(s.id, 0);
    for (const d of s.deps ?? []) {
      if (!byId.has(d)) return { ok: false, error: `未知依赖: ${s.id} -> ${d}` };
      if (!children.has(d)) children.set(d, []);
      children.get(d).push(s.id);
      indeg.set(s.id, indeg.get(s.id) + 1);
    }
  }

  const queue = sources.filter(s => indeg.get(s.id) === 0).map(s => s.id);
  const order = [];
  const results = {};
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    order.push(id);
    results[id] = resolve(byId.get(id), results);
    for (const nxt of children.get(id) ?? []) {
      indeg.set(nxt, indeg.get(nxt) - 1);
      if (indeg.get(nxt) === 0) queue.push(nxt);
    }
  }

  if (order.length !== sources.length) {
    const cyclic = sources.filter(s => indeg.get(s.id) > 0).map(s => s.id);
    return { ok: false, error: `循环依赖: ${cyclic.join(', ')}`, order };
  }
  return { ok: true, order, results };
}

const sources = [
  { id: 'users', deps: [] },
  { id: 'orders', deps: ['users'] },
  { id: 'coupons', deps: ['users'] },
  { id: 'dashboard', deps: ['orders', 'coupons'] },
];
const res = schedule(sources, (s, done) => {
  if (s.id === 'dashboard') return { rows: done.orders.rows + done.coupons.rows };
  return { rows: s.id === 'users' ? 10 : 5 };
});
console.log(res.ok, res.order.join(' > '), JSON.stringify(res.results));
console.log(JSON.stringify(schedule([{ id: 'a', deps: ['b'] }, { id: 'b', deps: ['a'] }], () => 1)));
console.log(JSON.stringify(schedule([{ id: 'a', deps: ['ghost'] }], () => 1)));
```

**评分点**：
- Kahn 算法：入度表 + 反向邻接表，无依赖节点先入队；
- 未知依赖与重复 id 在构图阶段就提前失败，避免运行到一半才报错；
- 结果按执行顺序累积进 `results`，`dashboard` 能拿到 `orders` 与 `coupons`；
- 输出节点数小于输入数即判环，并列出剩余入度大于 0 的环节点；
- 顺序确定性：同层按输入顺序入队，便于快照测试复现。

**追问**：
- 真实平台里同层数据源要并行请求，怎么改？——按层 BFS：每轮收集入度 0 的当前层，`Promise.all` 执行完再统一降后继入度，记录 `layers` 即并行调度计划。
- 某数据源失败怎么办？——把结果区分为 `{ ok, data, error }`，下游可声明 `required: true` 则跳过并标 skipped，或声明兜底值继续；环检测外还要防“失败重试风暴”（重试上限 + 退避）。
- 缓存如何接入？——以 `source.id + 参数哈希 + 上游结果版本` 为 key 命中则直接复用，且只跳过该节点不阻塞兄弟分支。
