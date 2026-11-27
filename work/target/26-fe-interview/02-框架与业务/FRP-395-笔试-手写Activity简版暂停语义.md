---
title: [FRP-395] 笔试：手写 Activity 简版（隐藏渲染 + 效果暂停）
date: 2026-11-21
categories: [框架原理]
tags: [前端面试, 笔试题, 架构]
type: 笔试题
---

## FRP-395：笔试：手写 Activity 简版

**答**：实现 `<Activity mode>` 语义的 mini 版：① mode='hidden'：children「状态保留」（vnode 树与 fiber/实例缓存）——React 官方 Activity hidden 实际是 **display:none 隐藏、DOM 保留在树中**，同时**销毁 Effects**（清订阅，可见时重建），隐藏期间子组件仍以低优先级响应更新；本 mini 实现用离屏容器 + effect 暂停模拟；② effect 暂停协议：hidden 时 pause 所有 effects（FRP-380 协议），visible 时 resume；③ 与手写 display:none 的真正差异在 **Effect 生命周期与更新优先级**（display:none 时 effect 照跑），而非 DOM 是否移除；④ visible 切换即显（预渲染保留——无重渲染成本）；⑤ 多 Activity 嵌套（子 hidden 独立）。写出实现。

```javascript
const activityRegistry = new Map();   // key -> { vnode, container, effects }

function renderActivity(key, vnode, effects) {
  const container = document.createElement('div');   // 离屏容器(状态保留)
  mount(vnode, container);
  activityRegistry.set(key, { vnode, container, effects });
  effects.forEach((e) => e.run());
  return {
    setMode(mode) {
      const a = activityRegistry.get(key);
      if (mode === 'hidden') {
        a.container.remove();                        // 离屏（React 实际是 display:none 保留 DOM）
        a.effects.forEach((e) => e.pause());         // 效果挂起（对应 Activity hidden 的 Effect 销毁）
      } else {
        document.body.appendChild(a.container);      // 即显(无重渲染)
        a.effects.forEach((e) => e.resume());        // 重跑重收集
      }
    },
    destroy() {
      const a = activityRegistry.get(key);
      a?.effects.forEach((e) => e.stop());
      activityRegistry.delete(key);
    },
  };
}
// 用法: tab 切换
const tab1 = renderActivity('tab1', <LogsPanel />, [tickerEffect, wsEffect]);
tab1.setMode('hidden');   // 状态保留 + 轮询/订阅暂停 (省资源)
tab1.setMode('visible');  // 即显 + 效果恢复
// 对照: 手写 display:none — DOM 留但 effect 照跑(浪费); unmount — 状态丢失
// React Activity hidden = display:none 保留 DOM + Effect 销毁/重建 + 低优先级更新
```

**评分点**：
- hidden = 视觉隐藏 + 效果 pause（DOM 保留；与 display:none 的真正差异在 Effect 生命周期与更新优先级）
- resume 重跑重收集（暂停期间依赖变化能连上）
- 即显语义（预渲染保留，无重渲染）
- destroy 的完整清理
