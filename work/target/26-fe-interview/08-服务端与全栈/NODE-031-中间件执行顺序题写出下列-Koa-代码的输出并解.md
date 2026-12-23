---
title: [NODE-031] 中间件执行顺序题：写出下列 Koa 代码的输出并解释？
date: 2026-11-17
categories: [Node.js与BFF]
tags: [前端面试, 面试题, 20]
type: 面试题
---

## NODE-031：中间件执行顺序题：写出下列 Koa 代码的输出并解释？
**答**：
- 规则：`await next()` 前是"进入"（按注册顺序），之后是"退出"（逆序）；注册顺序 = 前半段执行顺序，外层在回溯阶段才能看到内层写入的 `ctx.body`。
- 输出：`A1 B1 C1 C2 B2 A2`，body 为 `'C2'`（C 内后写覆盖前写）。高频变体：去掉 C 的 `await next()` → 本例输出不变（只是不再向更内层传递）；若后面还有 D，则 D 不执行。若 C 写成 `next()` 不 await，则 C2 抢在 B2/A2 之前执行（顺序错乱）。

```javascript
const Koa = require('koa');
const app = new Koa();

app.use(async (ctx, next) => {
  console.log('A1'); await next(); console.log('A2');
});
app.use(async (ctx, next) => {
  console.log('B1'); await next(); console.log('B2');
});
app.use(async (ctx, next) => {
  console.log('C1'); ctx.body = 'C'; await next(); console.log('C2'); ctx.body = 'C2'; // 后写覆盖
});

app.listen(3000);
// 输出：A1 B1 C1 C2 B2 A2，最终 body 是 'C2'

// 变体 1：C 不调用 next() → 输出 A1 B1 C1 C2 B2 A2 仍相同（只是没有更内层），
//         但若 C 之后还有 D 中间件，D 永远不会执行。
// 变体 2：C 中 next() 不加 await → C1 后立即回溯 B2 A2，C2 最后执行（顺序倒挂）。
// 变体 3：B 在 await next() 之前 throw → C 系列不执行，错误沿 A 的 try/catch 冒泡；
//         若 B 在 await next() 之后 throw，则 C 系列已执行完，仅 A 能捕获。
```
