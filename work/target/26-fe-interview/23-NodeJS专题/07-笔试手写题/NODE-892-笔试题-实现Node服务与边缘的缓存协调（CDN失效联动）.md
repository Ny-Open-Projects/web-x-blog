---
title: [NODE-892] 笔试题——实现 CDN 缓存失效联动（数据更新→边缘刷新）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-892：手写 CDN 联动

**需求与边界**：
- 需求：CDN 失效联动（OPS-256/ENG-256）——① 数据更新触发 CDN purge（边缘刷新——OPS-256 只刷 HTML 语义的服务端版）；② 分域分级失效（API 缓存/静态缓存——不同策略）；③ 失效的确认（purge 后验证——OPS-246 校验）；④ 失效风暴防御（合并——OPS-320）。
- 边界：① 边缘缓存的键（URL+Vary——NODE-692）；② purge 的成本（全站 vs 精准——OPS-256）；③ 失效的灰度联动（OPS-216）。

**答**：
```javascript
// 边缘缓存的键 = URL + Vary（NODE-692）：同一份数据的每个 Vary 变体都是一条边缘缓存
const VARY_DIMS = ['gzip', 'br', 'identity'];
// 分域分级失效（OPS-256）：API 缓存按路径逐条 purge；静态资源文件名带内容哈希，只需要刷清单
const domainOf = k => (k.startsWith('static:') ? 'static' : 'api');
function edgeKeys(k) {
  const path = cachePath(k);
  return [path, ...VARY_DIMS.map(v => `${path}|vary=${v}`)];
}
async function onCacheableUpdate(keys) {
  const api = keys.filter(k => domainOf(k) === 'api'), stat = keys.filter(k => domainOf(k) === 'static');
  const paths = [...new Set(api.flatMap(edgeKeys))];   // 数据 → 缓存路径（含 Vary 变体）
  if (paths.length) await cdn.purge({ paths, precise: true });              // 精准 purge（OPS-256 不全站）
  if (stat.length) await cdn.purge({ manifest: 'index', precise: true });   // 静态缓存：另一种策略
  const verified = await verifyEdgePurge(paths);       // purge 后验证（OPS-246）
  if (!verified) alert({ type: 'CDN_PURGE_FAIL', paths });
  return { verified };
}
// 批量合并（OPS-320）：100ms 内的多次更新合并成一次 purge
const pending = new Set(); let timer;
function onCacheableUpdateMerged(keys) {
  keys.forEach(k => pending.add(k));
  clearTimeout(timer);
  timer = setTimeout(() => {
    const batch = [...pending]; pending.clear();      // 先取走再清空：不清的话每次都会把历史键重新 purge 一遍
    onCacheableUpdate(batch).catch(e => alert({ type: 'CDN_PURGE_ERROR', error: String(e) }));   // 合并后的失败不能变成未处理的 rejection
  }, 100);
}
```

**评分点**:
- 精准 purge（不全站——OPS-256）。
- purge 后验证（OPS-246）。
- 批量合并（OPS-320）。
- Vary 联动（NODE-692）。
