---
title: [NODE-097] 静态资源服务与 CDN 回源如何配合？
date: 2026-11-17
categories: [Node.js与BFF]
tags: [前端面试, 面试题, 20]
type: 面试题
---

## NODE-097：静态资源服务与 CDN 回源如何配合？
**答**：
- 静态资源链路：浏览器 → CDN 边缘 →（未命中）回源 Node/对象存储。Node 侧职责：**正确的缓存头**（`Cache-Control: max-age` 决定 CDN 与浏览器缓存时长、`ETag` 协商）、**回源鉴权**（URL 签名防盗链）、`Vary` 正确设置。
- 缓存头策略：带 contenthash 的资源 `max-age=31536000, immutable`；`index.html` 必须 `no-cache`（每次协商，保证发版即生效）；接口按需 `private`。
- 回源细节：CDN 回源会带 `If-None-Match`，命中 304 省带宽；`stale-while-revalidate` 让发版瞬间用户仍拿旧资源不阻塞；大文件支持 Range（NODE-028）。

```javascript
// Node 作为 CDN 回源站
const fs = require('node:fs');
const path = require('node:path');
const IMMUTABLE = 'public, max-age=31536000, immutable';
const NO_CACHE = 'no-cache';

function registerStaticRoute(router) {
  router.get('/static/*', async (ctx) => {
    const filePath = path.join(PUBLIC_DIR, ctx.path.replace('/static/', ''));

    // 防目录穿越：拼出来的路径必须还在静态目录里（先校验再设置任何响应头）
    if (!filePath.startsWith(PUBLIC_DIR + path.sep)) { ctx.status = 403; return; }

    // 1. 指纹资源判断：含 hash 才允许长缓存，index.html 强协商
    const isFingerprinted = /\.[0-9a-f]{8,}\.[a-z]+$/.test(filePath);
    ctx.set('cache-control', isFingerprinted ? IMMUTABLE : NO_CACHE);

    const stat = await fs.promises.stat(filePath).catch(() => null);
    if (!stat) { ctx.status = 404; return; }

    // 2. 协商缓存：CDN 回源带 If-None-Match / If-Modified-Since
    const etag = `"${stat.size}-${stat.mtimeMs}"`;
    ctx.set('etag', etag);
    const lastMod = stat.mtime.toUTCString();
    ctx.set('last-modified', lastMod);
    // 条件请求要覆盖三种形态：ETag 精确匹配、If-Modified-Since 时间比较、两者并存
    // （只比 ETag 精确值会漏掉「只带 If-Modified-Since」的 CDN 回源）
    const inm = ctx.get('if-none-match');
    const ims = ctx.get('if-modified-since');
    const etagMatch = inm === etag || (inm && inm.split(',').some((t) => t.trim() === etag));
    const imsMatch = !etagMatch && ims && new Date(ims).getTime() >= Math.floor(stat.mtimeMs / 1000) * 1000;
    if (etagMatch || imsMatch) { ctx.status = 304; return; }   // 304：CDN 直接用缓存

    // 3. 防盗链：回源请求带 CDN 签名（URL 签名在 CDN 配置，回源时验证）
    const sign = ctx.get('x-cdn-sign');
    if (PROTECTED_PATHS.some((p) => filePath.startsWith(p)) && !verifyCdnSign(sign, ctx.path)) {
      ctx.status = 403; return;
    }

    const type = mime(path.extname(filePath));
    if (type) ctx.type = type;          // mime 未识别扩展名时返回 null：Koa 的 type setter 传 null 会抛错
    ctx.body = fs.createReadStream(filePath);       // 流式回源
  });
}

// 发版配合：构建产物文件名带 hash + HTML 引用新 hash
// app.3f8a2b91.js（immutable 一年） ← index.html（no-cache 每次协商）
// 发版后：CDN 缓存 index.html 过期回源拿新 HTML → 新 HTML 引用新 hash 资源 → 未命中回源拉取
```
