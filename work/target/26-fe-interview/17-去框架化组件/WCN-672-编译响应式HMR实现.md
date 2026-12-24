---
title: [WCN-672] 编译型框架里 HMR（热更新）如何实现？为什么有时必须刷新整页？
date: 2026-11-23
categories: [去框架化组件]
tags: [前端面试, 面试题, WCN]
type: 面试题
---

## WCN-672：编译型框架里 HMR（热更新）如何实现？为什么有时必须刷新整页？

**答**：
- 结论：HMR 按「模块边界」替换编译产物，保留组件状态（用代理缓存状态）；若修改影响模块拓扑/副作用（如顶层样式注入、循环依赖），需回退整页刷新。
- 做法：编译时给模块注入 accept/hot 接口；运行时用状态代理保存旧实例的 state；替换后重新 mount 并恢复状态。
- 追问钩子：为什么改 props 定义常需刷新？因为类型/运行时 schema 变化影响调用方契约——考察对「HMR 边界」的理解。

```javascript
// 编译注入的 HMR 接口（示意）
const hot = {
  _accept: [], _dispose: [],
  accept(deps, cb) { this._accept.push({ deps, cb }); },
  dispose(cb) { this._dispose.push(cb); },
  data: {}, // 跨替换保留的状态
};
function applyHotUpdate(newModule, oldState) {
  // 状态代理：读时回退 oldState，写时回写 hot.data，避免更新丢失
  Object.assign(hot.data, oldState || {});
  const state = new Proxy(hot.data, {
    get(t, k) { return k in t ? t[k] : oldState?.[k]; },
    set(t, k, v) { t[k] = v; return true; },
    deleteProperty(t, k) { return delete t[k]; },
  });
  hot._dispose.splice(0).forEach(cb => cb());
  if (newModule.hot?.accept || newModule.accept) {
    newModule.mount?.(state);
    hot._accept.splice(0).forEach(({ cb }) => cb?.(state));
    return true;
  }
  return false; // 无 accept 边界 → 触发 full reload
}
// 若 newModule 改变了顶层副作用或模块图 → 返回 false，触发 full reload
```
