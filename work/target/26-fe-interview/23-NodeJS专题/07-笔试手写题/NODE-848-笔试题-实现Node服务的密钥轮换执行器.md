---
title: [NODE-848] 笔试题——实现密钥轮换执行器（kid 双密钥窗口）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-848：手写密钥轮换

**需求与边界**：
- 需求：密钥轮换——① 双密钥窗口（新密钥签名 + 新旧双验证——过渡期，NODE-649）；② kid 路由（验证按 kid 选密钥）；③ 轮换审计与紧急轮换（泄露应急——ENG-229）；④ 轮换计划（定期自动——30 天）。
- 边界：① 过渡期窗口（旧密钥 TTL——签发的旧 token 自然过期）；② 轮换的零停机（双验证窗口——无中断）；③ 紧急轮换的连接清理（NODE-649 撤销链）。

**答**：
```javascript
const keys = new Map();                                // kid → 密钥（双窗口：new + old）
let currentKid = null, prevKid = null, rotating = null;
const GRACE_MS = 30 * 60_000;                          // 过渡期：要 ≥ 旧 token 的 TTL，旧 token 自然过期后才删旧密钥
function sign(payload) {
  return jwt.sign({ ...payload, kid: currentKid }, keys.get(currentKid), { algorithm: 'RS256' });   // 新密钥签
}
function verify(token) {
  const { kid } = jwt.decode(token) ?? {};            // kid 路由：只认 token 自己声明的 kid，不回落到别的密钥
  const key = keys.get(kid);
  if (!key) throw new Error('UNKNOWN_KID');
  return jwt.verify(token, key, { algorithms: ['RS256'] });
}
// 轮换执行：同一时刻只跑一个（定时轮换撞上紧急轮换时排队）
function rotate(opts = {}) {
  rotating = (rotating ?? Promise.resolve()).then(() => doRotate(opts), () => doRotate(opts));
  return rotating;
}
async function doRotate({ emergency = false, graceMs = GRACE_MS } = {}) {
  const newKid = crypto.randomUUID();
  keys.set(newKid, await generateKey());               // 1. 生成新密钥
  prevKid = currentKid; currentKid = newKid;           // 2. 双窗口（旧验证保留）
  if (emergency) {                                     // 紧急：旧密钥已泄露，不等过渡期，立刻停用并清掉所有会话（NODE-649 撤销链）
    for (const kid of [...keys.keys()]) if (kid !== newKid) keys.delete(kid);
  } else {
    setTimeout(() => keys.delete(prevKid), graceMs);   // 3. 过渡期后删旧（旧 token 自然过期）
  }
  await audit({ action: emergency ? 'EMERGENCY_ROTATE' : 'ROTATE', kid: newKid, prevKid });   // 审计（ENG-229）
  if (emergency) await revokeAllSessions();            // 紧急：全量撤销
  return { kid: newKid, prevKid };
}
// 定期自动轮换（30 天）
function scheduleRotation(cron) { cron('0 0 */30 * *', () => rotate()); }
```

**评分点**:
- 双密钥窗口（零停机轮换——过渡期旧验证保留）。
- kid 路由验证。
- 紧急轮换 + 全量撤销（ENG-229 应急）。
- 定期自动轮换 + 审计。
