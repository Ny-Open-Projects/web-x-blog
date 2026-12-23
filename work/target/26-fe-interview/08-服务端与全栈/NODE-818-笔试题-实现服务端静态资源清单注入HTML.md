---
title: [NODE-818] 笔试题——实现 HTML 静态资源注入（manifest 驱动 + preload 编排）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-818：手写资源注入

**需求与边界**：
- 需求：SSR HTML 资源注入（BLD-325/240）——① manifest 驱动（entry/chunks/assets——BLD-240 schema）；② preload 编排（modulepreload 依赖链 + 字体 crossorigin——ENG-325）；③ 资源位置（CSS head/script deferred——FOUC 防御，BLD-236）；④ 注入一致性校验（manifest 引用的资源全存在——BLD-306）。
- 边界：① chunk 依赖链 preload（ENG-325 深度限制）；② buildinfo meta 注入（ENG-309 三通道）；③ CSP nonce 注入（BLD-246）。

**答**：
```javascript
function injectAssets(html, manifest, { nonce }) {
  const tags = [];
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;');   // 属性转义（防 manifest 注入）
  const entry = typeof manifest.entry === 'string'
    ? manifest.chunks[manifest.entry] ?? { file: manifest.entry } : manifest.entry;   // 统一 entry 结构
  const nonceAttr = nonce ? ` nonce="${esc(nonce)}"` : '';   // CSP nonce（BLD-246）
  for (const c of entry.imports ?? [])   // 依赖链 modulepreload（ENG-325）
    tags.push(`<link rel="modulepreload" href="/${esc(c.file)}">`);
  for (const css of entry.css ?? [])
    tags.push(`<link rel="stylesheet" href="/${esc(css)}">`);
  for (const font of manifest.assets.fonts ?? [])
    tags.push(`<link rel="preload" href="/${esc(font.file)}" as="font" crossorigin>`);   // crossorigin！（ENG-241）
  tags.push(`<script defer src="/${esc(entry.file)}"${nonceAttr}></script>`);   // deferred + CSP nonce（BLD-236/246）
  tags.push(`<meta name="build:commit" content="${esc(manifest.build.commit)}">`);   // buildinfo（ENG-309）
  return html.replace('</head>', `${tags.join('\n')}</head>`);
}
// 注入一致性（BLD-306）
verifyAssetsExist(manifest);                           // 悬空引用防御
```

**评分点**:
- manifest 驱动注入（BLD-240 schema 契约）。
- preload 编排（modulepreload 链 + 字体 crossorigin——ENG-325/241）。
- 位置语义（CSS head/script defer——FOUC 防御）。
- buildinfo meta + 悬空校验（ENG-309/BLD-306）。
