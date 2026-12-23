---
title: [NODE-817] 笔试题——实现 BFF 响应压缩协商（Accept-Encoding 分级）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-817：手写压缩协商

**需求与边界**：
- 需求：响应压缩协商（BLD-213）——① Accept-Encoding 解析（brotli > gzip > identity——按质量值 q 协商）；② 压缩阈值（<1KB 不压缩——CPU 收益低于开销）；③ 压缩级别分级（静态资源高压缩/CPU 动态响应中压缩——CPU 权衡）；④ Vary 头（NODE-692）。
- 边界：① 大响应的流式压缩（不 whole-buffer——内存守恒，NODE-725）；② brotli 的 CPU 成本（q11 慢——动态响应用 q4~5，静态预压缩 q11）；③ 压缩与 ETag 共存（ETag 强 ETag 在压缩后变化——弱 ETag + Vary，NODE-807）。

**答**：
```javascript
import zlib from 'node:zlib';

function compressionMiddleware({ threshold = 1024, dynamicLevel = 5, staticLevel = 11 } = {}) {
  return (req, res, next) => {
    if (req.method === 'HEAD') return next();
    const accepted = parseAcceptEncoding(req.headers['accept-encoding']);   // { br: 1, gzip: 0.9 }——按 q 协商
    const algo = pickBest(accepted);                   // brotli 优先（体积最优）
    res.setHeader('Vary', 'Accept-Encoding');          // NODE-692
    if (!algo) return next();                          // 客户端不接受压缩
    const isStatic = /\.(js|css|svg|png|jpg|woff2?|map)$/.test((req.url ?? '').split('?')[0]);
    const level = isStatic ? staticLevel : dynamicLevel;   // 静态高压缩 / 动态中压缩（CPU 权衡：brotli q11 慢，动态响应用不到）
    const { write, end } = res;
    const pending = [];                                 // 阈值判定前先攒着（不到阈值的小响应原样发）
    let size = 0, zipper = null, ended = false;
    const toBuf = (chunk, enc) => (chunk == null ? null
      : typeof chunk === 'string' ? Buffer.from(chunk, enc) : Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    const start = () => {                               // 到了阈值才开始：流式压缩，不 whole-buffer（内存守恒——NODE-725）
      zipper = algo === 'br'
        ? zlib.createBrotliCompress({ params: { [zlib.constants.BROTLI_PARAM_QUALITY]: level } })
        : zlib.createGzip({ level: Math.min(level, 9) });   // gzip 的 level 上限是 9（11 是 brotli 的）
      res.removeHeader('Content-Length');               // 压完长度变了
      res.setHeader('Content-Encoding', algo);
      const etag = res.getHeader('ETag');               // 压缩后的字节跟原文不同：强 ETag 转弱（NODE-807）
      if (etag && !String(etag).startsWith('W/')) res.setHeader('ETag', `W/${etag}`);
      zipper.on('error', () => res.destroy());
      res.on('close', () => zipper?.destroy());        // 客户端断开：停压缩，别白压
      // 压缩产物用改写前的 write / end 直接写响应——走改写后的 res.write 会把压缩产物再灌回压缩器
      zipper.on('data', (chunk) => { if (!write.call(res, chunk)) zipper.pause(); });
      res.on('drain', () => zipper.resume());
      zipper.on('end', () => end.call(res));
      for (const c of pending.splice(0)) zipper.write(c);
    };
    res.write = (chunk, enc, cb) => {
      const callback = typeof enc === 'function' ? enc : cb;
      const b = toBuf(chunk, typeof enc === 'string' ? enc : undefined);
      if (b) { pending.push(b); size += b.length; }
      if (!zipper) {
        if (size < threshold) return true;              // 还没到阈值：先攒着
        start();                                        // 到了：开始压缩，把攒的（含这一块）灌进去
      } else if (b) return zipper.write(b, callback);
      return true;
    };
    res.end = (chunk, enc, cb) => {
      const callback = typeof enc === 'function' ? enc : cb;
      const b = toBuf(chunk, typeof enc === 'string' ? enc : undefined);
      if (!zipper) {
        if (b) { pending.push(b); size += b.length; }
        if (size >= threshold) start();
      }
      if (zipper) {
        for (const c of pending.splice(0)) zipper.write(c);
        if (!ended) { ended = true; zipper.end(); return res; }   // 压缩流结束时由上面的 end 事件结束响应
      } else {
        for (const c of pending.splice(0)) write.call(res, c);   // 不到阈值：原样发出，不压
      }
      return end.call(res, callback);
    };
    next();
  };
}
```

**评分点**:
- Accept-Encoding 按 q 协商（brotli 优先）。
- 阈值 + 分级压缩（CPU 权衡——静态 11/动态 5）。
- 流式压缩（内存守恒——NODE-725 背压）。
- Vary + 弱 ETag（NODE-692/NODE-807 联动）。
