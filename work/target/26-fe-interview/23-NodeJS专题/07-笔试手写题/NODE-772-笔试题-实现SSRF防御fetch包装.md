---
title: [NODE-772] 笔试题——实现 SSRF 防御 fetch 包装（白名单 + DNS 校验）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-772：手写 SSRF 防御

**需求与边界**：
- 需求：SSRF 防御（NODE-719）——① 域名白名单（预检）；② DNS 解析后校验 IP（防 rebinding——解析与请求 IP 一致）；③ 内网 IP 段拒绝（10/172/169.254/127——metadata 防御）；④ 禁重定向（redirect: 'error'——重定向绕过）。
- 边界：① DNS rebinding 的 TOCTOU（解析与连接的 IP 不一致——自定义 lookup 保障一致）；② IPv6 内网段（::1/fc00——双栈覆盖）；③ URL 解析的异常处理（畸形 URL 拒绝）。

**答**：
```javascript
import dns from 'dns';
import https from 'https';

function isPrivate(ip) {                               // 内网 IP 段（IPv4+IPv6）
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);   // IPv4-mapped IPv6（::ffff:127.0.0.1）：还原成 IPv4 再判
  if (mapped) ip = mapped[1];
  return /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|127\.|169\.254\.|0\.)/.test(ip)
    || /^(::1|f[cd][0-9a-f]{2}:|fe80:)/i.test(ip);
}
async function safeFetch(userUrl, { allowedHosts } = {}) {
  let url;
  try { url = new URL(userUrl); } catch { throw new Error('BAD_URL'); }   // 畸形 URL 拒绝
  if (url.protocol !== 'https:') throw new Error('HTTPS_ONLY');
  if (!allowedHosts?.includes(url.hostname)) throw new Error('HOST_BLOCKED');   // 白名单预检（没给白名单一律拒）
  const lookup = (hostname, opts, cb) => dns.lookup(hostname, { all: true }, (err, addrs) => {
    if (err) return cb(err);
    if (!addrs.length || addrs.some(a => isPrivate(a.address))) return cb(new Error('PRIVATE_IP'));   // 内网拒绝
    const picked = addrs[0];                           // 用刚校验过的地址去连（解析与连接同一跳——无 TOCTOU）
    if (opts?.all) cb(null, [picked]); else cb(null, picked.address, picked.family);
  });
  const agent = new https.Agent({ lookup });
  // 内置 fetch（undici）不认 agent：得用 https 模块才会走上面的 lookup；https 模块本身不跟随重定向
  return new Promise((resolve, reject) => {
    https.get(url, { agent }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}
```

**评分点**:
- 白名单预检 + HTTPS 强制（NODE-719）。
- 自定义 lookup 解析后校验（DNS rebinding TOCTOU 防御——核心难点）。
- 内网段全覆盖（IPv4 + IPv6 + metadata 169.254）。
- 禁重定向（重定向绕过白名单——redirect: 'error'）。
