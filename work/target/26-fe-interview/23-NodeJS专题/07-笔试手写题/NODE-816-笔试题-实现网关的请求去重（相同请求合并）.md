---
title: [NODE-816] 笔试题——实现网关请求去重（相同请求合并转发）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-816：手写请求去重

**需求与边界**：
- 需求：网关请求去重（NODE-691 网关版）——① 相同请求合并（URL+方法+用户 hash——幂等 GET 的并发合并）；② 响应分发（首个响应分发给所有等待者）；③ 范围控制（只合并幂等 GET——非幂等不合并）；④ 命中率监控（合并收益可见）。
- 边界：① 请求 fingerprint 的键完整性（headers 影响响应的——Vary 联动，NODE-718）；② 响应缓存的隐私（用户级——不跨用户合并，NODE-692 授权红线）；③ 等待者超时（首响应慢——全部超时，退避重试）。

**答**：
```javascript
const inflight = new Map();
function dedupeMiddleware({ maxWait = 3000, maxBody = 1 << 20, vary = [] } = {}) {
  return (req, res, next) => {
    if (req.method !== 'GET') return next();           // 只合并幂等 GET（NODE-691）
    // 边界①：fingerprint 键含影响响应的请求头（路由声明的 Vary 维度，如 accept-language）
    const varyDims = req.vary ?? req.route?.vary ?? vary;
    const varyKey = varyDims.map(h => `${h}=${req.headers?.[String(h).toLowerCase()] ?? ''}`).join('&');
    const key = sha256([req.url, req.grayBucket, req.user?.id ?? 'anon', varyKey].join('|'));   // 用户级（不跨用户——NODE-692）
    const pending = inflight.get(key);
    if (pending) {                                     // 等待者：共享响应
      pending.waiters.push(res);
      telemetry.count('dedupe-hit');                   // 命中率监控（合并收益可见）
      return;
    }
    // 首请求：截获 write / end 攒下正文——finish 时正文已经发完了，不先攒着就没法分发给等待者
    const entry = { chunks: [], bytes: 0, overflow: false, waiters: [] };
    inflight.set(key, entry);
    const failWaiters = (status, code) => {            // 等待者超时：首响应慢——全部超时，退避重试
      clearTimeout(timer);
      for (const w of entry.waiters.splice(0))
        if (!w.headersSent) w.status(status).json({ code, retryAfter: 100 });
    };
    const timer = setTimeout(() => failWaiters(504, 'DEDUPE_TIMEOUT'), maxWait);
    const toBuf = (chunk) => (chunk == null ? null : typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    const take = (chunk) => {
      const b = toBuf(chunk); if (!b) return;
      entry.bytes += b.length;
      if (entry.bytes > maxBody) entry.overflow = true; else entry.chunks.push(b);   // 太大就不存了：等待者自己重试
    };
    const { write, end } = res;
    res.write = (chunk, enc, cb) => { take(chunk); return write.call(res, chunk, enc, cb); };
    res.end = (chunk, enc, cb) => { take(chunk); return end.call(res, chunk, enc, cb); };
    res.on('finish', () => {                           // 首响应分发
      clearTimeout(timer);
      inflight.delete(key);
      const body = Buffer.concat(entry.chunks);
      const headers = { ...res.getHeaders() };         // 逐跳头不带过去，其余原样（含 Content-Length——正文字节相同）
      for (const h of ['connection', 'keep-alive', 'transfer-encoding']) delete headers[h];
      for (const w of entry.waiters.splice(0)) {
        if (w.destroyed || w.headersSent) continue;
        if (entry.overflow) { w.status(503).json({ code: 'DEDUPE_RETRY' }); continue; }   // 正文超出上限：让等待者自己重试
        w.writeHead(res.statusCode, headers);
        w.end(body);                                    // 响应克隆分发
      }
    });
    res.on('close', () => {                             // 首请求半路断了：等待者别干等
      if (res.writableFinished) return;
      inflight.delete(key);
      failWaiters(503, 'DEDUPE_RETRY');
    });
    next();
  };
}
```

**评分点**:
- 只合并幂等 GET（非幂等不合并——NODE-691 边界）。
- 用户级键不跨用户（隐私——NODE-692 红线）。
- 首响应克隆分发 + 等待者超时。
- 命中率监控（收益可见）。
