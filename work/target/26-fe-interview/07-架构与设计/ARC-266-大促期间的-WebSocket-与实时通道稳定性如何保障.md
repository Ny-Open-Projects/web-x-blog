---
title: [ARC-266] 大促期间的 WebSocket 与实时通道稳定性如何保障？
date: 2026-11-19
categories: [前端架构]
tags: [前端面试, 面试题, 17]
type: 面试题
---

## ARC-266：大促期间的 WebSocket 与实时通道稳定性如何保障？
**答**：
- 实时通道故障模式：连接建不起来（网关过载）、频繁断连（LB 踢连接）、消息延迟堆积、假在线（TCP 半开）。
- 保障手段：心跳+假死检测（30s 心跳，2 次超时判死并重连；心跳要以『收到 pong』为准，每轮先把 pongReceived 置 false，收到才置回 true，否则会被误判假死；判死后统一由 onclose 调度重连，不要在心跳里再调一次）；重连策略指数退避+抖动，防重连风暴；**降级到 HTTP 轮询**（WS 不可用时拉状态接口，轮询间隔随负载自适应）；多通道冗余（WS 为主，SSE/轮询备用）。
- 大促专项：非关键消息（氛围弹幕）可丢弃（客户端直接不消费），关键消息（库存变化/成团状态）带序号做补拉对账；网关侧连接数预热扩容提前完成。
- 监控：连接成功率、重连次数分布、消息端到端延迟（消息带发送时间戳）。

```typescript
const HEARTBEAT_MS = 30000;                                     // 30s 心跳
const MAX_MISS = 2;                                              // 连续 2 次心跳无 pong 才判死
function connect() {
  const ws = new WebSocket(wssUrl);
  let alive = false;                                             // 本次连接是否仍然有效
  let connected = false;                                         // 是否曾建连成功（决定重连还是降级轮询）
  let miss = 0;                                                  // 连续未收到 pong 的次数
  let pongReceived = false;                                      // 最近一轮心跳是否收到 pong
  ws.onopen = () => { alive = true; connected = true; miss = 0; heartbeat(); };
  ws.onmessage = (e) => { if (isPong(e.data)) pongReceived = true; };
  ws.onclose = () => {                                           // 判死后统一从这里调度重连，避免双重调度
    alive = false;
    if (connected) scheduleReconnect(expBackoff(jitter));
    else degradeToPolling();
  };
  setTimeout(() => { if (!alive) degradeToPolling(); }, 5000);   // 5s 建不起 → 轮询兜底
  function heartbeat() {
    pongReceived = false;                                        // 只有收到 pong 才算这一轮活着
    ping();
    setTimeout(() => {
      if (pongReceived) { miss = 0; heartbeat(); return; }       // 本轮正常 → 继续下一轮
      if (++miss >= MAX_MISS) { ws.close(); return; }             // 连续 2 次超时 → 判死 → onclose 统一重连
      heartbeat();
    }, HEARTBEAT_MS);
  }
}
// 消息对账：msg.seq 不连续 → GET /messages?since=lastSeq 补拉
```
