---
title: [WEB-631] 笔试：手写 WASM 加载器（流式 + 完整性校验 + 缓存）
date: 2026-11-21
categories: [WEB与网络]
tags: [前端面试, 笔试题, WebAssembly]
type: 笔试题
---

## WEB-631：笔试：手写 WASM 加载器（流式 + 完整性校验 + 缓存）

**答**：实现 `loadWasm(url, expectHash)`：① fetch 后先校验 SHA-256 与期望哈希（不匹配抛错拒载）；② 校验通过直接 `WebAssembly.compile`（哈希校验需要完整字节，此处已是全量下载，无需伪流式）；③ 编译产物 Module 存 IndexedDB（key 带 url+hash），命中缓存免编译免下载；④ 实例化时注入白名单 imports；⑤ 加载各阶段（download/compile/instantiate）耗时打点返回。写出核心实现。

```javascript
const enc = new TextEncoder();

async function sha256Hex(bytes) {
  const d = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function loadWasm(url, expectHash, imports = {}) {
  const cacheKey = `wasm:${url}:${expectHash.slice(0, 12)}`;
  const cached = await idbGet(cacheKey);
  if (cached) return { module: cached, timings: { download: 0, compile: 0 } };

  const t0 = performance.now();
  const res = await fetch(url);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const download = performance.now() - t0;

  const hash = await sha256Hex(bytes);
  if (hash !== expectHash) throw new Error(`wasm integrity fail: ${hash}`);

  const t1 = performance.now();
  const module = await WebAssembly.compile(bytes); // compileStreaming 仅接受 Response，且已全量下载，直接编译
  const compile = performance.now() - t1;

  await idbSet(cacheKey, module);              // 结构化克隆支持 Module
  const instance = await WebAssembly.instantiate(module, imports);
  return { module, instance, timings: { download, compile } };
}
```

**评分点**：
- 校验在前、实例化在后（防篡改二进制进运行时）
- 编译方式与下载模式匹配（全量下载后直接 compile，不伪装流式）
- Module 存 IndexedDB 且 key 绑定版本 hash
- 阶段耗时打点支撑冷启动归因
