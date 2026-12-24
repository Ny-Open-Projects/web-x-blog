---
title: [AGT-047] 流中途网络异常断开，如何用 offset 续传恢复？
date: 2026-11-17
categories: [Agent开发]
tags: [前端面试, 面试题, 14]
type: 面试题
---

## AGT-047：流中途网络异常断开，如何用 offset 续传恢复？
**答**：
- 与 AGT-042 的「用户主动中断」不同，这是异常恢复：客户端记录已收到的事件序号，重连时通过 SSE 原生的 `Last-Event-ID` 头或显式 offset 参数回传。
- 服务端必须缓存正在生成的响应（内存/Redis，TTL 数分钟）：重连先按 offset 幂等回放缓存，再把新产生的事件边写缓存边推。
- 服务端给每个事件编单调递增 id，回放与续推不重不漏，靠 id 对齐。
- 客户端流异常结束后指数退避重连，从 lastId 继续，而不是从头重新生成。

```typescript
// server：按 offset 回放缓存并续推
const streamCache = new Map<string, { events: string[]; done: boolean }>();

app.get('/api/chat/stream', async (req, res) => {
  const { sessionId } = req.query as { sessionId: string };
  const lastId = Number(req.headers['last-event-id'] ?? -1);   // 客户端最后收到的事件 id；首次连接没有
  const cache = streamCache.get(sessionId);
  if (!cache) return res.status(404).end();

  res.setHeader('Content-Type', 'text/event-stream');
  // 1) 先幂等回放 lastId 之后的全部缓存事件
  for (let i = lastId + 1; i < cache.events.length; i++) {   // 从最后收到的那条之后开始回放，不重发
    res.write(`id: ${i}\ndata: ${cache.events[i]}\n\n`);
  }
  if (cache.done) return res.end();

  // 2) 新产生的事件：先写缓存再推送，id 单调递增
  //    缓存是回放的唯一事实源：事件只在这里入缓存一次（上游只负责产出 delta），
  //    否则同一条 delta 会被缓存两遍，回放时 id 与内容对不上
  const live = createResumableUpstream(sessionId);
  live.on('event', (data: string) => {
    const idx = cache.events.push(data) - 1;
    res.write(`id: ${idx}\ndata: ${data}\n\n`);
  });
  live.on('done', () => { cache.done = true; res.write('data: [DONE]\n\n'); res.end(); });
  req.on('close', () => live.detach(res)); // 连接再断也不怕：缓存仍在，客户端带 Last-Event-ID 重连
});

// client：fetch 流手动记录 lastId 并重试（EventSource 则原生携带该头）
async function consume(sessionId: string, lastId = -1, attempt = 0): Promise<void> {
  try {
    // 首次连接不带 Last-Event-ID；重连时带最后收到的事件 id
    const res = await fetch(`/api/chat/stream?sessionId=${sessionId}`,
      { headers: lastId >= 0 ? { 'Last-Event-ID': String(lastId) } : {} });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    for await (const ev of parseSSE(res.body!)) {
      if (ev.id) lastId = Number(ev.id);               // 只记服务端下发的事件 id，不自己数
      if (ev.data === '[DONE]') return;
      renderDelta(ev.data);
    }
  } catch (err) {
    if (attempt >= 5) throw err;                       // 重连次数用尽，交给上层做可见的失败提示
  }
  // 正常结束但没收到 [DONE] 同样要续传，但重连次数必须有上限，否则会无限重连
  if (attempt >= 5) throw new Error('流多次中断仍未收到结束标记');
  await sleep(Math.min(30_000, 1000 * 2 ** attempt));   // 流断开（正常结束或出错）都退避后从断点续传
  return consume(sessionId, lastId, attempt + 1);
}
```

