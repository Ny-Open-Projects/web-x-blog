---
title: [NODE-259] Koa/Fastify 流式响应的实现差异？
date: 2026-11-19
categories: [Node.js与BFF]
tags: [前端面试, 面试题, 20]
type: 面试题
---

## NODE-259：Koa/Fastify 流式响应的实现差异？
**答**：
- Koa：ctx.body = stream 框架接管 pipe（内部处理错误与 destroy）——注意 Koa 默认会把流错误上抛，需自行监听（NODE-214 背压语义保留）。
- Fastify：reply.send(stream) 同样接管；onSend hook 里修改流 payload 不适用（流无法缓存改写）——流响应要绕过 payload 改写钩子。
- 共同注意：客户端断开时框架 destroy 上游流（确认框架版本行为）；SSE 场景禁用框架的压缩/序列化（直接写 raw）。
- AI 场景（NODE-45x SSE）：框架层直接拿到 res 写 chunk + flush headers——Koa ctx.res / Fastify reply.raw。

```javascript
// Koa：SSE 直写（绕过 body 机制）
function registerSseRoute(app) {
  app.use(async (ctx) => {
    ctx.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    ctx.respond = false;                              // 关闭 Koa 响应接管
    const res = ctx.res;
    res.writeHead(200);
    for await (const token of aiStream(ctx.query.prompt)) {
      res.write(`data: ${JSON.stringify({ token })}\n\n`);   // 手动 SSE 帧
    }
    res.end('data: [DONE]\n\n');
  });
}
// Fastify：
function registerChatRoute(fastify) {
  fastify.get('/chat', async (req, reply) => {
    reply.hijack();                                   // 接管原始响应：之后 reply.header 不会再生效，响应头必须自己写全
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    for await (const token of aiStream(req.query.prompt)) {   // aiStream 是异步可迭代对象：用 for await
      reply.raw.write(`data: ${JSON.stringify({ token })}\n\n`);  // raw 直写
    }
    reply.raw.end('data: [DONE]\n\n');
  });
}
```
