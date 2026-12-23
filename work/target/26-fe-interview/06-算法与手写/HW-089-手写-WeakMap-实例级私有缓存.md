---
title: [HW-089] 手写 WeakMap 实例级缓存：模块级状态不泄漏的优雅写法
date: 2026-11-19
categories: [手写代码]
tags: [前端面试, 笔试题, 24]
type: 笔试题
---
## HW-089：手写 WeakMap 实例级缓存：模块级状态不泄漏的优雅写法
**答**：模块级 Map 存实例状态会阻止实例被 GC（模块生命周期 = 页面生命周期），这一点展开说。WeakMap 以实例为键，实例无引用时缓存自动释放。适用：给第三方类扩展元数据、DOM 节点附加状态、装饰器实现。边界：WeakMap 键必须是对象且不可枚举遍历，需要遍历/导出统计时不能用。

```javascript
const meta = new WeakMap();          // 模块级私有状态

class EventBus {
  constructor() { meta.set(this, { handlers: new Map(), once: new Set() }); }
  on(type, fn) {
    const s = meta.get(this);
    const arr = s.handlers.get(type) || [];
    s.handlers.set(type, arr);
    arr.push(fn);
  }
  once(type, fn) { this.on(type, fn); meta.get(this).once.add(fn); }
  emit(type, payload) {
    const s = meta.get(this);
    const arr = s.handlers.get(type) || [];
    for (const fn of [...arr]) {                       // 遍历快照：once 内嵌套 on/off/emit 安全
      if (!arr.includes(fn)) continue;                 // 已被移除则跳过
      fn(payload);
      if (s.once.has(fn)) {
        const i = arr.indexOf(fn); if (i >= 0) arr.splice(i, 1);
        s.once.delete(fn);
      }
    }
  }
  off(type, fn) {
    const s = meta.get(this);
    const arr = s.handlers.get(type);
    if (arr) {
      for (let i = arr.length - 1; i >= 0; i--) if (arr[i] === fn) arr.splice(i, 1);  // 移除全部重复注册
      s.once.delete(fn);
    }
  }
}
// 泄漏对照：
// const meta = new Map()  +  meta.set(instance, state)
// => 模块 Map 永久持有 instance，即使业务早已不用（长驻 SPA 泄漏源）
// WeakMap：instance 被 GC 时其 entry 自动消失
```

**评分点**：
- WeakMap vs Map 的生命周期差异说清（模块级状态不阻止实例回收）。
- 键为实例本身，私有状态不能从外部枚举（软私有）。
- once 语义实现正确（执行后移除 + once 集合清理）。
- 能说出 WeakMap 的限制：键必须对象、不可遍历、无 size。
