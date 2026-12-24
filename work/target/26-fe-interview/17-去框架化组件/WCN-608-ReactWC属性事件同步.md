---
title: [WCN-608] 笔试：手写 React → Web Component 双向同步适配器（属性 + 事件 + 布尔特判）
date: 2026-11-23
categories: [去框架化组件]
tags: [前端面试, 笔试题, WCN]
type: 笔试题
---

## WCN-608：笔试：手写 React → Web Component 双向同步适配器（属性 + 事件 + 布尔特判）

**答**：
- 需求：实现 useWC(tag, props, handlers)，对象/数组写 property、基础类型写 attribute、布尔 false 要移除属性、事件用 addEventListener 并正确清理。
- 思路：用 useRef 拿 DOM；useEffect 里 diff 新旧 props；事件名从 handlers 映射；返回 ref 挂到元素。
- 边界：null/undefined 移除属性；函数不写进 DOM；卸载时移除所有监听器避免泄漏。

```javascript
import { useRef, useEffect } from 'react';
export function toEventName(evt) {              // onDsChange → ds-change；onDSCustom → ds-custom（保原分段）
  const raw = evt.startsWith('on') && evt.length > 2 ? evt.slice(2) : evt;
  return raw.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2').toLowerCase();
}
export function useWC(tag, props, handlers = {}) {
  const ref = useRef(null);
  const propsRef = useRef(props), handlersRef = useRef(handlers);
  propsRef.current = props; handlersRef.current = handlers;
  // 只在「真正影响 DOM 的属性集合 / 事件名集合」变化时重挂，避免每渲染重跑
  const propKey = Object.keys(props).sort().map(k => `${k}=${typeof props[k] === 'object' ? 'obj' : String(props[k])}`).join('|');
  const evtKey = Object.keys(handlers).sort().join('|');
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    for (const [k, v] of Object.entries(propsRef.current)) {
      if (typeof v === 'function') continue;                   // 函数不写进 DOM
      if (typeof v === 'object' && v !== null) el[k] = v;
      else if (v === false || v == null) el.removeAttribute(k);
      else el.setAttribute(k, String(v));
    }
  }, [propKey]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const offs = Object.entries(handlersRef.current).map(([evt, fn]) => {
      const name = toEventName(evt);
      const h = e => fn(e.detail ?? e);
      el.addEventListener(name, h);
      return () => el.removeEventListener(name, h);
    });
    return () => offs.forEach(off => off());
  }, [evtKey]);
  return ref;
}
// 用法：const ref = useWC('ds-input', { value, disabled }, { onDsChange: setV });
```

**评分点**：
- 对象/数组写 property、基础类型写 attribute（区分处理）。
- 布尔 false 与 null/undefined 正确移除属性。
- 事件名 onDsChange→ds-change 映射正确，且清理监听器。
- useEffect 依赖与返回清理函数完整（无泄漏）。
