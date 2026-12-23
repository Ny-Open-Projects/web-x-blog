---
title: [MFW-292] Session 轮换与并发登录策略
date: 2026-11-20
categories: [全栈元框架]
tags: [前端面试, 面试题, MFW]
type: 笔试题
---

## MFW-292：Session 轮换与并发登录

**答**：
- Access/Refresh 分离：access 短命（5-15min，无状态验）+ refresh 长命（有状态可吊销）——refresh 使用即轮换（rotating refresh token：旧 token 立即失效，重放检测 = 被盗信号）
- 并发登录策略三选：允许多设备（每设备独立 refresh 链）、单设备挤下线（新登录踢旧——版本号+1）、可配（金融类单设备/社交类多设备）——产品决策写进策略表
- 重放窗口处理：refresh 被重复使用（网络重试 vs 真被盗）→ 宽限 3s 内同 token 放行同结果（幂等），超窗吊销全家（tokenVersion+1 强制全端重登）
- 前端配合：401 单飞刷新（并发请求共享一次 refresh——ZSM-219 同款）——刷新风暴防护

```javascript
const GRACE_MS = 3000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function rotateRefresh(oldToken, ua) {
  const h = hash(oldToken)
  const rec = await store.get(`rt:${h}`)
  if (!rec) return forceReloginAll()                        // 未知 token

  // 「使用即失效」用原子标记抢占：并发重放只有一个请求算首次使用，其余都按重放处理
  const isFirstUse = await store.set(`rt-used:${h}`, Date.now(), 'NX')   // 不设 TTL：旧 token 永久作废
  if (!isFirstUse) {
    // 重放：宽限窗内多半是网络重试，回放上次那一对（幂等）；超窗视为被盗，全家吊销
    const usedAt = Number(await store.get(`rt-used:${h}`))
    if (Date.now() - usedAt <= GRACE_MS) return (await replayPair(h)) ?? forceReloginAll()
    return revokeFamily(rec.userId)                      // 重放超窗 → 全家吊销
  }

  const pair = issueNewPair(rec.userId, ua)                // 轮换新对
  await store.set(`rt-replay:${h}`, pair, 'PX', GRACE_MS)  // 窗口内可回放
  return pair
}

// 回放上次那一对：首次轮换还没写完就稍等再看
async function replayPair(h, waitMs = 1000) {
  const deadline = Date.now() + waitMs
  while (Date.now() < deadline) {
    const pair = await store.get(`rt-replay:${h}`)
    if (pair) return pair
    await sleep(50)
  }
  return null
}
```
