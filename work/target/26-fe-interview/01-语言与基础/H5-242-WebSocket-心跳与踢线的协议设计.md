---
title: [H5-242] WebSocket 心跳与踢线的协议设计
date: 2026-11-19
categories: [HTML5]
tags: [前端面试, 面试题, WebSocket]
type: 面试题
---

## H5-242：WebSocket 心跳与踢线的协议设计

**答**：
- 双向心跳：客户端 30s 发 PING，服务端回 PONG；服务端也要检测「客户端 PING 停止」超时（如 90s）主动断开，回收死连接
- 协议层 vs 应用层：WS 自带 ping/pong 帧（浏览器 JS 无法发送，由实现层触发），应用层通常自定义 JSON 心跳消息
- 超时判定：连续 2 次心跳无响应即视为半开连接，客户端主动 close 触发重连，别傻等 TCP 层错误
- 踢线设计：服务端单播 KICK 消息（带原因码），客户端收到后停止重连（置 stopped 标志）并跳登录——与普通断线的重连逻辑必须区分
- 频率权衡：太密浪费流量、太疏受制于中间设备 idle 超时（常见 60~300s），30~50s 是安全区

```javascript
// 心跳：客户端每 30s 发一次 PING；连续 2 次没等到 PONG 视为半开连接，主动 close 触发重连
function startHeartbeat(ws, { intervalMs = 30000, timeoutMs = 10000, maxMissed = 2, onKicked = () => {} } = {}) {
  let missed = 0, ponged = true, stopped = false;
  ws.addEventListener('message', (e) => {
    let m;
    try { m = JSON.parse(e.data); } catch { return; }   // 非 JSON 的帧（比如二进制业务数据）不处理
    if (m.type === 'PONG') ponged = true;
    if (m.type === 'KICK') { stopped = true; onKicked(m.reason); } // 被踢线：不再重连，跳登录
  });
  const timer = setInterval(() => {
    if (stopped) return clearInterval(timer);
    ws.send(JSON.stringify({ type: 'PING', t: Date.now() }));
    setTimeout(() => {                     // 超时后才判定：这段时间收到过 PONG 就不算失约
      missed = ponged ? 0 : missed + 1;
      ponged = false;
      if (missed >= maxMissed) ws.close();  // 连续两次没回：主动 close，走重连
    }, timeoutMs);
  }, intervalMs);
  return () => clearInterval(timer);
}
```
