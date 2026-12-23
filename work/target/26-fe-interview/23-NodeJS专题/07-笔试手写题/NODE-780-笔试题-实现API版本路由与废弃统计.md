---
title: [NODE-780] 笔试题——实现 API 版本路由与废弃统计（Sunset 流量归零）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-780：手写版本路由

**需求与边界**：
- 需求：API 版本治理（NODE-694）——① 双版本路由（v1 deprecated/v2——并存）；② 废弃统计（旧版本消费方精确识别——按 appKey/IP 聚合）；③ Sunset 头（RFC 标准——客户端可感知）；④ 流量归零才下线（数据驱动——NODE-694）。
- 边界：① 旧版本响应缓存（deprecated 响应 no-store——防止旧响应长期驻留）；② 消费方通知（定向——OPS-245 ack）；③ 强制下线的豁免（个别消费方延期——豁免记录）。

**答**：
```javascript
const v1Stats = new Map();                             // 消费方 → { count, lastSeen }

function mountV1(app, v1Router) {
  app.use('/v1', (req, res, next) => {
    res.setHeader('Deprecation', '@1798761600');       // RFC 9745：值是日期（Unix 时间戳），不是 true
    res.setHeader('Sunset', 'Fri, 01 Jan 2027 00:00:00 GMT');   // RFC 8594：HTTP 日期（2027-01-01 是周五）
    res.setHeader('Link', '</v2/docs>; rel="deprecation"');
    res.setHeader('Cache-Control', 'no-store');        // 废弃版本的响应不进缓存
    const consumer = req.headers['x-app-key'] ?? req.ip;   // 消费方识别
    const s = v1Stats.get(consumer);
    v1Stats.set(consumer, { count: (s?.count ?? 0) + 1, lastSeen: Date.now() });   // 精确统计（NODE-694）
    next();
  }, v1Router);
}
// 下线决策（数据驱动）：最近 windowDays 天还有流量的消费方
function canSunset({ windowDays = 30, now = Date.now() } = {}) {
  const active = [...v1Stats].filter(([, s]) => now - s.lastSeen <= windowDays * 86_400_000);   // 刚满 30 天也算窗口内还有流量（宁晚勿早）
  return { ready: active.length === 0,
    blockers: active.map(([k]) => k),                  // 还有谁在用——定向催升级（OPS-245）
    note: '流量归零才下线——时间制强断会打断未升级方' };
}
```

**评分点**:
- Sunset/Deprecation 标准头（客户端可感知——NODE-694）。
- 消费方精确统计（appKey/IP 聚合——定向催升级）。
- 流量归零才下线（数据驱动——非日历强断）。
- 旧版本 no-store（废弃响应不驻留缓存）。
