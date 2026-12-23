---
title: [MFW-462] 笔试：手写跨标签 SWR 后台刷新协调器
date: 2026-11-20
categories: [全栈元框架]
tags: [前端面试, 笔试题, MFW]
type: 笔试题
---

## MFW-462：跨标签 SWR 后台刷新协调器
**答**：基于 BroadcastChannel 实现跨标签页单飞刷新：1) `swr(key, fetcher, { ttl })`：本地缓存新鲜直接返回；过期则先回旧值（stale），并选举一个标签发请求——`tryLock(key)` 用 channel 抢锁（id 小者胜，模拟确定性选举）；2) 中标标签 fetch 后 `broadcast({ key, data, version })`，所有标签写回缓存；3) 抢锁 300ms 未定则自己上（选举失败的兜底，防 channel 丢消息集体等死）；4) 同 key 请求进行中直接复用 in-flight promise（本标签单飞）。

```javascript
const ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('swr') : null
export const TAB = Math.random().toString(36).slice(2)
const mem = new Map()      // key -> { data, at, ver }
const inflight = new Map() // key -> Promise（本标签单飞：同 key 并发复用同一 promise）
const waiters = new Map()  // key -> { resolve: fn[], reject: fn[] }

function settleWaiters(key, ok, value) {
  const w = waiters.get(key); waiters.delete(key)
  for (const fn of w?.[ok ? 'resolve' : 'reject'] ?? []) fn(value)
}
function applyResult(key, data, ver) {   // 本地写回：BC 不回投发送方，中标标签必须自己落缓存并唤醒本标签等待者
  mem.set(key, { data, at: Date.now(), ver })
  inflight.delete(key)
  settleWaiters(key, true, data)
}
function applyError(key, err) {
  inflight.delete(key)
  settleWaiters(key, false, err)
}

export function swr(key, fetcher, { ttl = 30000 } = {}) {
  const hit = mem.get(key)
  if (hit && Date.now() - hit.at < ttl) return Promise.resolve(hit.data)
  if (inflight.has(key)) return inflight.get(key)
  const p = refresh(key, fetcher)
  if (hit) return Promise.resolve(hit.data)   // SWR：过期先回旧值（stale），刷新在后台进行
  return p
}

function refresh(key, fetcher) {
  if (inflight.has(key)) return inflight.get(key)
  const p = new Promise((resolve, reject) => {
    waiters.set(key, { resolve: [resolve], reject: [reject] })
    let yielded = false                       // 收到更小 TAB 的 claim / 他人 run → 让位等结果（后到的更小 id 同样生效）
    let started = false
    const stop = () => ch?.removeEventListener('message', onMsg)
    const onMsg = ({ data: m }) => {
      if (!m || m.key !== key) return
      if (m.type === 'claim') {
        if (m.tab < TAB) yielded = true       // 更小 id 胜出（确定性选举）
      } else if (m.type === 'run') {
        yielded = true                        // 已有标签发起真实请求 → 等它的 result
      } else if (m.type === 'result') {
        stop(); clearTimeout(timer)
        applyResult(key, m.data, m.ver)       // result 广播：全标签写回缓存
      } else if (m.type === 'error') {
        stop(); clearTimeout(timer)
        applyError(key, new Error(m.message || 'swr refresh failed'))
      }
    }
    const timer = setTimeout(() => {          // 兜底：300ms 无人中标/发起 → 自己刷（防丢消息集体饿死）
      if (yielded || started) return
      started = true
      stop()
      ch?.postMessage({ type: 'run', key, tab: TAB })
      Promise.resolve().then(() => fetcher()).then(
        (data) => {
          const ver = Date.now()
          applyResult(key, data, ver)         // 本地写回（发送方收不到自己的 broadcast）
          ch?.postMessage({ type: 'result', key, data, ver })
        },
        (err) => {
          applyError(key, err)
          ch?.postMessage({ type: 'error', key, message: String(err?.message ?? err) })
        })
    }, 300)
    timer.unref?.()
    ch?.addEventListener('message', onMsg)
    ch?.postMessage({ type: 'claim', key, tab: TAB })
  })
  inflight.set(key, p)
  return p
}
```

**评分点**：
- 先回 stale 再后台刷新（SWR 语义：不等网络）
- claim 消息确定性选举 + 300ms 兜底自刷（防丢消息集体饿死）
- result 广播全标签写回（一次请求全站受益）
- 本标签 in-flight 复用（同标签并发也不重复打）
