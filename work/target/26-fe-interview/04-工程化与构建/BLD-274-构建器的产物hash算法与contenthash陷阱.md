---
title: [BLD-274] contenthash 的陷阱有哪些？
date: 2026-11-21
categories: [工程化]
tags: [前端面试, 面试题, 工程化]
type: 面试题
---

## BLD-274：contenthash 陷阱？
**答**：
- 陷阱一：chunk 内模块 ID 不稳定（自增 ID 平移——BLD-219）→ hash 全变。
- 陷阱二：提取出的 CSS 的 contenthash 只由 CSS 内容决定，JS 侧改样式（类名约定、内联 style、CSS-in-JS）不会改变 CSS hash；同时 CSS 文件名若跟随 JS chunk 名（name 变化）也会让旧 CSS 缓存整体失效——缓存键必须与实际影响渲染的输入对齐。
- 陷阱三：hash 不含「影响运行时的外部因素」（Define 值变化但源码没变 → hash 不变 → 缓存脏）——Define 值必须进 hash 输入。
- 陷阱四：长缓存与「引用传染」——一个高频变更模块被多个 chunk 引用导致全部 chunk hash 变化（BLD-219 deterministic 缓解）。
- 追问钩子：为什么「Define 值必须进 hash 输入」是隐蔽的脏缓存源——`define: { __API__: '"v1"' }` 改成 v2 后，源码字节没变（代码里只有 __API__ 标识符）——contenthash 不变 → 用户 CDN 缓存的旧 chunk 仍带 v1——hash 输入必须覆盖「所有影响最终字节的输入」，Define 值是最容易被遗忘的一个。

```javascript
// hash 输入完整性
const output = { hashFunction: 'sha256' };
const cache = { buildDependencies: [configFile] };      // 配置变更失效
// Define 值进键
const configHash = hash(JSON.stringify(defines));       // 手动并入缓存键
```
