---
title: [NODE-835] 笔试题——实现接口防爬限流（维度组合 + 行为信号）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-835：手写防爬限流

**需求与边界**：
- 需求：防爬限流（NODE-641/联想-569）——① 维度组合限流（IP/用户/UA/端点——NODE-641）；② 行为信号辅助（无 dwell/连续均匀间隔——SCN-590 特征）；③ 分级处置（限速→验证→封禁——SCN-586 轮换）；④ 白名单（搜索引擎爬虫——合法 UA 白名单）。
- 边界：① 特征信号的权重量化（多特征弱证据加权——SCN-597）；② 封禁的申诉通道（SCN-563）；③ 动态阈值（攻击期收紧——SCN-573 开关矩阵）。

**答**：
```javascript
const SEARCH_BOTS = [/Googlebot/i, /bingbot/i, /Baiduspider/i, /DuckDuckBot/i];   // 合法爬虫白名单（UA 可伪造，严格些要反查 IP）
const APPEAL_URL = '/appeal/ban';                       // 申诉通道（SCN-563）
function antiCrawler(req, res, next) {
  const dims = { ip: req.ip, user: req.user?.id, ua: req.headers['user-agent'] };
  if (SEARCH_BOTS.some(re => re.test(dims.ua ?? ''))) return next();   // 合法爬虫白名单
  const scale = underAttack() ? 0.5 : 1;                // 动态阈值：攻击期收紧（SCN-573 开关矩阵）
  for (const [dim, val] of Object.entries(dims)) {
    if (val === undefined) continue;                    // 没登录就没有 user 维度
    const r = limiter.check(`${dim}:${val}:${req.route?.path ?? req.path}`, { scale });   // 维度组合（NODE-641）
    if (!r.allowed) return escalate(req, res, dim, r);
  }
  const behavior = behaviorScore(req);                 // 行为特征（SCN-597 加权）
  if (behavior.machineHint && Math.random() < 0.5)
    return res.status(403).json(captchaChallenge(req));   // 疑似：验证升级（SCN-565 分级）
  next();
}
// 分级处置：限速 → 验证 → 封禁（SCN-586）
async function escalate(req, res, dim, r) {
  const strikes = strikeCount(dim, r);
  if (strikes < 2) return res.status(429).set('Retry-After', Math.ceil(r.waitMs / 1000)).end();   // 限速
  if (strikes < 3) return res.status(403).json(captchaChallenge(req));   // 验证
  await banTemporarily(dim, r, { duration: 30 * 60_000 });   // 封禁（指数惩罚由 strikeCount 决定时长——SCN-590）
  return res.status(429).json({ code: 'BANNED', appeal: APPEAL_URL });   // 封禁也要给申诉通道
}
```

**评分点**:
- 维度组合限流（NODE-641）+ 合法爬虫白名单。
- 行为特征加权（弱证据——SCN-597）+ 分级处置（限速→验证→封禁——SCN-586）。
- 动态阈值（攻击期收紧——SCN-573）。
- 申诉通道意识（SCN-563）。
