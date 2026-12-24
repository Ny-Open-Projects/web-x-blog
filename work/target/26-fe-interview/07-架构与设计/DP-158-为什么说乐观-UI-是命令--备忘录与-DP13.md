---
title: [DP-158] 为什么说乐观 UI 是"命令 + 备忘录"？与 DP-135 的差异点在哪？（高频）
date: 2026-11-17
categories: [设计模式]
tags: [前端面试, 面试题, 21]
type: 面试题
---

## DP-158：为什么说乐观 UI 是"命令 + 备忘录"？与 DP-135 的差异点在哪？（高频）
**答**：
- 备忘录：操作前对"受影响的局部状态"拍快照（不是全量 store），回滚 = 恢复快照，O(1) 且精确。
- 命令：每个操作是 `{ do, undo }` 闭包/对象，发起即执行 do 并入栈；服务器确认成功则丢弃（或转正式记录），失败执行 undo。
- 与 DP-135（回滚队列）的分工：135 关注"多条乐观操作的排队与一致性"，本题关注"单条操作的快照与撤销原语"，二者可叠加（队列的每条 entry 用本条的快照回滚）。

```javascript
// 补桩：乐观 UI
const store = { arr: [], slice() { return [...this.arr]; }, replace(s) { this.arr = s; } };
const toastError = (e) => e;
const api = { like: (id) => async () => ({ id, liked: true }) };
const id = 'p1';
function withOptimistic(store) {
  const apply = (cmd) => {
    const snapshot = structuredClone(store.slice());
    cmd.do(store);
    return {
      async confirm(request) {
        try { const server = await request(); cmd.merge?.(store, server); return server; }
        catch (e) { store.replace(snapshot); toastError(e); throw e; }
      },
    };
  };
  return { apply };
}
const opt = withOptimistic(store);
const ticket1 = opt.apply({ do: (s) => { s.arr.push('liked'); } });
ticket1.confirm(api.like(id));
```
