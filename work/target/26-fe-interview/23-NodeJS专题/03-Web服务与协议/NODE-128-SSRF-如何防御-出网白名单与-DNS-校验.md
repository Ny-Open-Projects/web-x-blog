---
title: [NODE-128] SSRF 如何防御（出网白名单与 DNS 校验）？
date: 2026-11-17
categories: [Node.js与BFF]
tags: [前端面试, 面试题, 20]
type: 面试题
---

## NODE-128：SSRF 如何防御（出网白名单与 DNS 校验）？
**答**：
- 高发场景：webhook 回调、URL 预览、在线文件拉取——凡"服务端替用户发请求"的地方都可能被指到内网。
- 三层防御：协议白名单（禁 file/gopher/dict）、域名白名单、**解析后校验 IP**——只查域名不够，DNS rebinding 可以让域名解析到 127.0.0.1。
- 必封内网段：10/8、172.16/12、192.168/16、127/8、169.254/16（云元数据 169.254.169.254 偷凭证的头号目标）。
- 附加：禁跟随重定向（302 跳内网绕过校验）、限制响应大小与超时、出网走统一代理便于审计。

```javascript
const dns = require('node:dns');
const net = require('node:net');
const http = require('node:http');
const https = require('node:https');
const ALLOW_HOSTS = new Set(['api.github.com', 'notify.internal.com']);

function isPrivate(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
      || a === 127 || (a === 169 && b === 254) || a === 0
      || (a === 100 && b >= 64 && b <= 127);               // 100.64.0.0/10 CGNAT
  }
  const low = ip.toLowerCase();
  if (low.startsWith('::ffff:')) return isPrivate(low.slice(7));   // IPv4-mapped IPv6：::ffff:127.0.0.1
  return low === '::1' || low === '::' || low.startsWith('fc') || low.startsWith('fd') || low.startsWith('fe80');
}

function safeFetch(raw) {
  const u = new URL(raw);
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('bad protocol');
  if (!ALLOW_HOSTS.has(u.hostname)) throw new Error('host not allowed'); // 出网白名单
  // 用建连时的 lookup 校验并直接采用该解析结果：校验与连接是同一次解析，没有 rebinding 窗口
  const mod = u.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const req = mod.request(u, {
      timeout: 5000,
      lookup: (hostname, opts, cb) => dns.lookup(hostname, opts, (err, address, family) => {
        if (err) return cb(err);
        if (isPrivate(address)) return cb(new Error('intranet blocked'));
        cb(null, address, family);
      }),
    }, resolve);                          // http 模块默认不跟随 3xx，防 302 跳内网
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end();
  });
}
// 响应体建议流式限长读取，防超大响应打爆内存
```
