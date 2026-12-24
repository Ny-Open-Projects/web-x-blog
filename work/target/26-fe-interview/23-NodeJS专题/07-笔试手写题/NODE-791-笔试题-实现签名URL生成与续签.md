---
title: [NODE-791] 笔试题——实现签名 URL 生成与续签（短时效 + 绑定）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-791：手写签名 URL

**需求与边界**：
- 需求：签名 URL——① 短时效签名（HMAC——到期失效）；② 参数绑定（userId/key/操作类型——换用户不可用）；③ 续签（下载中断续签——同参数新签名）；④ 防泄露（URL 不进日志/不进前端缓存）。
- 边界：① 签名参数完整（操作类型限定 GET/PUT——签名即授权范围）；② 续签的权限校验（续签也要鉴权——不能拿旧 URL 无限续）；③ 一次性 URL（下载链接单次——重放拒绝）。

**答**：
```javascript
import crypto from 'node:crypto';

const OPS = ['GET', 'PUT'];                              // 操作类型限定——签名即授权范围
function signUrl({ key, userId, op, ttl = 300_000, once = false }) {
  if (!OPS.includes(op)) throw new Error('BAD_OP');      // 别的操作类型：换签名也不给
  const exp = Date.now() + ttl;
  const n = once ? crypto.randomUUID() : undefined;      // 一次性：随机数进签名（也在 URL 里），重放时查它
  const sig = hmac(SECRET, `${key}|${userId}|${op}|${exp}${n ? '|' + n : ''}`);
  return { url: `/files/${encodeURIComponent(key)}?u=${userId}&op=${op}&e=${exp}&s=${sig}${n ? '&n=' + n : ''}`, exp, once };
}
function verifySignedUrl(req) {
  const { u, op, e, s, n } = req.query;
  const key = req.params.key;                            // key 在路径里，不在查询串
  if (!key || !u || !op || !e || !s) throw new Error('URL_INVALID');
  if (Date.now() > +e) throw new Error('URL_EXPIRED');      // 过期
  const expect = hmac(SECRET, `${key}|${u}|${op}|${e}${n ? '|' + n : ''}`);
  if (!safeEqual(expect, s)) throw new Error('URL_FORGED');   // 防伪造
  if (n && usedSet.has(s)) throw new Error('URL_REPLAYED');   // 一次性：重放拒绝
  if (String(u) !== String(req.user?.id)) throw new Error('USER_MISMATCH');   // 用户绑定
  markUsed(s, !!n);                                      // 单次标记
  return { key, userId: u, op };
}
// 恒时比较：两边先做成定长摘要，长度不等也不抛 RangeError
const safeEqual = (a, b) => crypto.timingSafeEqual(
  crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());
// 续签限频：同一 key 5 分钟内最多续签 5 次，防拿旧 URL 无限续签
const renewHits = new Map();
function allowRenew(key) {
  const now = Date.now(), w = renewHits.get(key) ?? { start: now, n: 0 };
  if (now - w.start > 5 * 60_000) { w.start = now; w.n = 0; }
  w.n++; renewHits.set(key, w);
  return w.n <= 5;
}
// 续签：鉴权后新签名——不能拿旧 URL 无限续
function mountRenewRoute(app) {
  app.post('/files/renew', auth(), async (req, res) => {
    await assertCanRenew(req.user, req.body.key, req.body.op);   // 续签也要鉴权：对这个 key 有权限才续
    if (!allowRenew(req.body.key)) return res.status(429).json({ code: 'RENEW_TOO_FREQUENT' });   // 限频：不能无限续
    const out = signUrl({ ...req.body, userId: req.user.id, ttl: 300_000 });
    res.setHeader('Cache-Control', 'no-store');         // 签名 URL 不进前端缓存
    logger.info({ key: out.url.split('?')[0], op: req.body.op }, 'signed-url-renew');   // 日志只记路径：查询串里的 s / e 是授权凭证
    res.json(out);
  });
}
```

**评分点**:
- 短时效 HMAC + 参数绑定（用户/操作——签名即授权）。
- timingSafeEqual + 一次性重放拒绝。
- 续签鉴权（不能拿旧 URL 无限续）。
- URL 不进日志（脱敏联动）。
