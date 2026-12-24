---
title: [AGT-600] 手写 pipe 组装五层管线与分层快照断言（定位卡顿丢字到层）？
date: 2026-11-21
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-600：手写 pipe 组装五层管线与分层快照断言（定位卡顿丢字到层）

**需求与边界**：
- 实现 pipe(...layers) 与 assertLayer(pipeline, layerName, events, snapshot)。
- 边界要求：① 每层输入输出为不可变事件数组（上一输出=下一输入）；② assertLayer 可单独跑某一层（截断管道），与全管道该层输出一致才算通过；③ 层名不存在抛错；④ 重放两遍结果一致（确定性断言）。

**答**：
```javascript
const nameOf = (l) => l.name;                   // 层是具名函数，或 { name, run } 对象
const runOf = (l) => (typeof l === 'function' ? l : l.run);
function pipe(...layers) {
  const run = (events) => layers.reduce((evs, l) => runOf(l)(evs), events);
  run.layers = layers;                          // assertLayer 按层名截断管道时要用到
  return run;
}
// assertLayer(pipeline, 层名, 录制事件, 该层输出的快照)：只跑到目标层，与快照一致才通过
function assertLayer(pipeline, name, events, snapshot) {
  const layers = pipeline.layers ?? pipeline;
  const idx = layers.findIndex(l => nameOf(l) === name);
  if (idx === -1) throw new Error('NO_LAYER: ' + name);
  // 截断管道：只跑到目标层；顺带查层契约——不改入参数组、返回新数组（浅比较）
  const partial = (evs) => {
    let violation = null;
    const out = layers.slice(0, idx + 1).reduce((acc, l) => {
      const before = acc.slice();
      const next = runOf(l)(acc);
      if (!violation && (next === acc || !Array.isArray(next)
        || acc.length !== before.length || acc.some((e, i) => e !== before[i])))
        violation = nameOf(l);
      return next;
    }, evs);
    return { out, violation };
  };
  const r1 = partial(events), r2 = partial(events);   // 重放确定性
  const same = JSON.stringify(r1.out) === JSON.stringify(r2.out);
  const match = same && JSON.stringify(r1.out) === JSON.stringify(snapshot);
  return { pass: !r1.violation && same && match, out: r1.out, layer: name,
    reason: r1.violation ? `MUTATING_LAYER: ${r1.violation}`
      : !same ? 'NON_DETERMINISTIC' : !match ? 'SNAPSHOT_MISMATCH' : null };
}
// 用法：丢字卡顿时逐层断言二分定位
// assertLayer(pipeline, 'buffer', recorded, goldenSnap.buffer)
// assertLayer(pipeline, 'render', recorded, goldenSnap.render)
```

**评分点**:
- 层间契约：数组穿透、不可变（上一输出即下一输入）。
- 截断管道单层断言 + 重放一致性（丢字卡顿可二分定位到层）。
- 层名不存在显式抛错（断言自身可靠）。

