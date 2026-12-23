---
title: [NODE-825] 笔试题——实现 BFF 防重放（nonce + 时间窗 + 签名）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-825：手写防重放

**需求与边界**：
- 需求：服务端防重放（NODE-752 服务端版）——① nonce 去重（Redis SETNX——NODE-752）；② 时间窗（±5min——nonce TTL 闭合）；③ 签名覆盖（method+path+body 摘要——SCN-752 规范化）；④ 窗口时钟漂移（多实例——容忍声明）。
- 边界：① nonce 存储的 TTL 与窗口一致（SCN-752 闭合语义）；② 高并发 nonce 写入的性能（批量 SETNX/pipeline——NODE-674）；③ 防重放与幂等的分工（防重放挡网络层重放；幂等挡业务重试——两层语义不同，NODE-709）。

**答**：
```javascript
function antiReplay({ windowMs = 5 * 60_000 } = {}) {
  return async (req, res, next) => {
    const { ts, nonce, sign } = req.headers;
    if (!ts || !nonce || !sign) return res.status(401).json({ code: 'SIGN_MISSING' });   // 缺头：别让 NaN 混过时间窗
    if (Math.abs(Date.now() - +ts) > windowMs)
      return res.status(401).json({ code: 'TS_EXPIRED' });   // 时间窗（SCN-752）
    const digest = sha256(canonicalBody(req));           // 规范化摘要
    const expected = hmac(SECRET, `${req.method}|${req.path}|${ts}|${nonce}|${digest}`);
    // 恒时比较：两边先做成定长摘要，长度不等也不抛 RangeError（SCN-752）
    if (!timingSafeEqual(Buffer.from(sha256(expected)), Buffer.from(sha256(sign))))
      return res.status(401).json({ code: 'SIGN_INVALID' });
    let results;
    try {
      results = await redis.pipeline()                 // pipeline 批量 nonce（NODE-674）；PX 毫秒——nonce TTL 与窗口一致
        .set(`nonce:${nonce}`, 1, 'PX', windowMs, 'NX').exec();
    } catch (e) { return next(e); }
    const [err, set] = results[0];                      // pipeline 每项结果是 [err, reply]；NX 遇到已存在时 reply 是 null
    if (err) return next(err);
    if (!set) return res.status(401).json({ code: 'REPLAY' });   // nonce 去重
    next();                                              // 注意：防重放 ≠ 幂等（NODE-709 分工）
  };
}
```

**评分点**:
- 时间窗 + nonce TTL 闭合（SCN-752 窗口语义）。
- timingSafeEqual + 规范化摘要（SCN-752）。
- pipeline 批量 nonce（性能——NODE-674）。
- 防重放与幂等分工声明（NODE-709 两层语义）。
