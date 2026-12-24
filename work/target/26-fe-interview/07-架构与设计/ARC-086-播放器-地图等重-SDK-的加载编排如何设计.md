---
title: [ARC-086] 播放器/地图等重 SDK 的加载编排如何设计？
date: 2026-11-17
categories: [前端架构]
tags: [前端面试, 面试题, 17]
type: 面试题
---

## ARC-086：播放器/地图等重 SDK 的加载编排如何设计？
**答**：
- 问题：重 SDK（>1MB）+ 单例约束 + 竞态（多组件同时触发加载）。解法：Loader 编排器——单飞加载、全局单例、加载队列、超时与失败重试。
- 编排策略：路由预取（进入相关页面前 prefetch）、idle 预加载、交互触发即加载 + 骨架占位。
- 卸载纪律：页面级组件销毁不销毁全局单例（重建成本高），但要在 idle 时回收未使用的实例（LRU）。

```typescript
// 补桩：重 SDK 加载编排
const router = { beforeEach(fn) { this.guard = fn; } };
class HeavySdkLoader {
  constructor(load, opts = { timeout: 15000 }) { this.load = load; this.opts = opts; this.loading = null; this.instance = null; }
  get() {
    if (this.instance) return Promise.resolve(this.instance);
    this.loading ??= Promise.race([
      this.load().then(i => { this.opts.init?.(i); this.instance = i; this.loading = null; return i; }),
      new Promise((_, rej) => setTimeout(() => { this.loading = null; rej(new Error('SDK 加载超时')); }, this.opts.timeout)),
    ]);
    return this.loading;
  }
  preload() { this.get().catch(() => {}); }
}
const mapLoader = new HeavySdkLoader(() => Promise.resolve({ map: true }));
router.beforeEach(to => { if (to.meta.usesMap) mapLoader.preload(); });
```
