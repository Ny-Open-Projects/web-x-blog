---
title: [DP-289] 笔试题：手写 AOP 切面库（before/after/around）？
date: 2026-11-19
categories: [设计模式]
tags: [前端面试, 笔试题, 21]
type: 笔试题
---

## DP-289：笔试题：手写 AOP 切面库（before/after/around）？
**答**：实现 aspect 库：1) `before(obj, method, hook)`（hook 返回 false 阻断原方法）；2) `after`（拿到返回值可改写）；3) `around`（完全接管，可调用 target 转发）；4) 支持异步方法；5) 移除切面（返回 unweave）。
**评分点**：
- 三类切面语义正确（before 短路/after 改写/around 转发）。
- 异步兼容（await 原方法与 hook）。
- this 绑定保持（Reflect.apply）。
- unweave 恢复原方法。
```javascript
function before(obj, method, hook) {
  const orig = obj[method];
  const wrapped = function (...args) {
    const gate = hook.apply(this, args);
    if (gate && typeof gate.then === 'function')            // 异步 hook 返回 Promise<false> 也阻断
      return gate.then((ok) => ok === false ? undefined : orig.apply(this, args));
    if (gate === false) return;                             // 1) 同步阻断
    return orig.apply(this, args);
  };
  obj[method] = wrapped;
  return () => { if (obj[method] === wrapped) obj[method] = orig; };  // 5) 仅在顶层时解绑，避免打乱叠加顺序
}
function after(obj, method, hook) {
  const orig = obj[method];
  const wrapped = function (...args) {                      // 保持同步方法的同步返回，不强转为 Promise
    const result = orig.apply(this, args);
    return result && typeof result.then === 'function'      // 原方法异步时才异步链
      ? result.then((r) => hook.call(this, r, args) ?? r)
      : hook.call(this, result, args) ?? result;            // 2) hook 可改写返回值
  };
  obj[method] = wrapped;
  return () => { if (obj[method] === wrapped) obj[method] = orig; };
}
function around(obj, method, hook) {
  const orig = obj[method];
  obj[method] = function (...args) {
    return hook.call(this, () => orig.apply(this, args), ...args);   // 3) target 转发
  };
  return () => { obj[method] = orig; };
}
// 用：around(tracker, 'send', async (target, payload) => {
//   if (sampled()) return target();      // 采样后才真正上报
// }); 
```
