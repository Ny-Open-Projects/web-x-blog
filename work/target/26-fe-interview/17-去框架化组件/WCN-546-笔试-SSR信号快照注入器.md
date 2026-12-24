---
title: [WCN-546] 「SSR 信号快照注入器」如何实现 computed 值的序列化与直读恢复？
date: 2026-11-23
categories: [去框架化组件]
tags: [前端面试, 面试题, WCN]
type: 面试题
---

## WCN-546：「SSR 信号快照注入器」如何实现 computed 值的序列化与直读恢复？

**答**：
- 结论：注入器在服务端遍历 computed，输出 {name, value, deps签名}；客户端直读模块据此恢复缓存。
- 只注入被标记为 ssr:true 的 computed，控制体积。
- 客户端恢复时校验 deps 签名，一致则用注入值，否则重算并覆盖。
- 追问：如何防止注入脚本被 XSS 篡改？（答：转义 < 字符 + CSP hash 校验）

```javascript
function stableHash(s) {                 // 稳定散列：避免不同依赖序列 join 出同一串
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}
function depSignature(deps) {             // 依赖签名：标识 + 值散列，区分「同名不同序」
  return (deps || []).map(d => `${d.key ?? d.name ?? d.id ?? ''}#${stableHash(String(d.peek()))}`).join('|');
}
function collectSnapshot(computeds) {
  const out = {};
  for (const [name, c] of computeds) {
    if (!c.ssr) continue;
    out[name] = { value: c.peek(), deps: depSignature(c.deps) };
  }
  return `<script id="__SIG__" type="application/json">${JSON.stringify(out).replace(/</g,'\\u003c')}</script>`;
}
function restoreSnapshot(computeds, json) {
  const data = JSON.parse(json || document.getElementById('__SIG__').textContent);
  for (const [name, c] of computeds) {
    const hit = data[name];
    if (hit && hit.deps === depSignature(c.deps)) c.setCache(hit.value);   // 签名一致：直读注入值
    else if (typeof c.get === 'function') c.setCache(c.get());             // 不一致：重算并覆盖
  }
}
```
