---
title: [NODE-821] 笔试题——实现 BFF 流式合并（多下游 SSE → 单响应流）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-821：手写流式合并

**需求与边界**：
- 需求：多下游流式合并（NODE-821）——① 多 SSE 下游合并为单响应流（分段标记——客户端区分来源）；② 顺序语义（按完成顺序流——慢下游不阻塞快下游，NODE-821 并发）；③ 背压（客户端慢——NODE-636）；④ 断开传播（客户端断开 abort 所有下游——NODE-744）。
- 边界：① 下游失败的分段处理（某流失败——该段标记失败不中断其他——部分成功流式版，NODE-729）；② 段间分隔协议（NDJSON——每行 JSON 带来源）；③ 内存守恒（流式不缓存全量——NODE-681）。

**答**：
```javascript
function registerStreamRoute(app) {
  app.get('/stream/combine', async (req, res) => {
    res.setHeader('Content-Type', 'application/x-ndjson');
    res.flushHeaders();                                // 头先发出去，别等第一个下游
    const abort = new AbortController();
    req.on('close', () => abort.abort());              // 断开传播（NODE-744）
    const write = async (line) => {                    // 背压（NODE-636）：缓冲满了等 drain，客户端断开就停
      if (res.destroyed || res.writableEnded) return false;
      if (res.write(line)) return true;
      return new Promise((resolve) => {
        const done = (ok) => { res.off('drain', onDrain); res.off('close', onClose); resolve(ok); };
        const onDrain = () => done(!res.destroyed);
        const onClose = () => done(false);
        res.once('drain', onDrain); res.once('close', onClose);
      });
    };
    const streams = ['news', 'alerts', 'chat'].map(async (src) => {
      try {
        const upstream = await downstreamSSE(src, { signal: abort.signal });
        for await (const chunk of upstream) {
          if (!await write(JSON.stringify({ src, data: chunk }) + '\n')) break;   // NDJSON 分段（来源标记）
        }
      } catch (e) {
        // 该流失败：写一行失败标记，不中断其他流（部分成功流式版——NODE-729）
        if (!abort.signal.aborted) await write(JSON.stringify({ src, error: 'STREAM_FAILED' }) + '\n');
      }
    });
    await Promise.all(streams);                        // 各流自己兜错，不会 reject
    res.end();
  });
}
```

**评分点**:
- NDJSON 分段协议（来源标记——客户端区分）。
- 并发流互不阻塞（完成顺序流式——NODE-821）。
- 部分成功流式版（某流失败标记不中断——NODE-729）。
- 断开传播 + 背压（NODE-744/NODE-636）。
