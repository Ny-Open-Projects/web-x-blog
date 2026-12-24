---
title: [WCN-746] 笔试：手写 signal 驱动的分层状态机核心（hierarchical FSM）
date: 2026-11-23
categories: [去框架化组件]
tags: [前端面试, 笔试题, WCN]
type: 笔试题
---

## WCN-746：笔试：手写 signal 驱动的分层状态机核心（hierarchical FSM）

**答**：
- 需求：实现 `createMachine(config, signalImpl)`，config 形如 `{ initial, states: { A: { on: { NEXT:'B' }, initial:'a1', states:{ a1:{}, a2:{} } }, B:{} } }`。支持嵌套状态、事件派发 `send(event)`，当前状态用 signal 暴露路径数组 `['A','a1']`。
- 要点：send 时从最深活动状态向上找匹配的 on 转移；进入新状态时若是复合状态则进入其 initial 子状态；边界：无匹配事件忽略，外部自转移。

```javascript
function signal(v) { let val = v; const subs = new Set(); return {
  get value(){return val;}, set value(n){val=n;subs.forEach(f=>f(n));}, subscribe(f){subs.add(f);} }; }
function createMachine(config) {
  const state = signal(resolve(config, config.initial, []));

  // 进入 name（相对 scopeCfg 的 states）：复合状态自动下钻到 initial 子状态，返回完整路径
  function resolve(scopeCfg, name, base) {
    const node = scopeCfg.states[name];
    const path = [...base, name];
    if (!node) throw new Error(`未知状态: ${name}`);
    return node.states ? [...path, ...resolve(node, node.initial, path).slice(path.length)] : path;
  }
  function getNode(path) {                 // path 从 config 根开始逐级下钻，返回节点（含 on/states）
    let n = config;
    for (const p of path) n = n.states[p];
    return n;
  }
  function send(event) {
    const path = state.value;
    for (let i = path.length - 1; i >= 0; i--) {      // 从最深活动状态向上冒泡找 on 转移
      const node = getNode(path.slice(0, i + 1));
      const tr = node.on?.[event];
      if (!tr) continue;
      const target = typeof tr === 'string' ? tr : tr.target;
      const internal = typeof tr === 'object' && !!tr.internal;
      let next = null;
      if (i > 0 && getNode(path.slice(0, i)).states?.[target]) {
        next = resolve(getNode(path.slice(0, i)), target, path.slice(0, i)); // 同层兄弟优先
      } else if (node.states?.[target] && target !== path[i]) {
        next = resolve(node, target, path.slice(0, i + 1));                  // 自己的子状态
      } else if (config.states?.[target]) {
        next = resolve(config, target, []);                                  // 顶层状态
      }
      if (!next) continue;
      if (internal && target === path[i]) return;      // 内部自转移：不重新进入
      state.value = next;                              // 外部自转移 / 普通转移：进入目标（自转移重置到 initial）
      return;
    }
    // 无匹配事件：安全忽略
  }
  return { state, send };
}
const m = createMachine({ initial:'A', states:{
  A:{ initial:'a1', on:{ NEXT:'B' }, states:{ a1:{}, a2:{} } }, B:{} } });
m.send('NEXT');
console.log(m.state.value);   // ['B']
```

**评分点**：
- 事件派发从最深状态向上查找转移（分层语义）。
- 进入复合状态时自动进入其 initial 子状态。
- 当前状态用 signal 暴露路径，响应式可订阅。
- 无匹配事件安全忽略，具备边界防御。
