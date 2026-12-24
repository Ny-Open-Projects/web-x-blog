---
title: [AV-208] WebRTC 数据通道 DataChannel：可靠性与有序性配置
date: 2026-11-21
categories: [音视频RTC]
tags: [前端面试, 面试题, 26]
type: 面试题
---

## AV-208：WebRTC 数据通道 DataChannel：可靠性与有序性配置

**答**：
- DataChannel 两种模式：可靠有序（类 TCP，默认）与不可靠无序（maxRetransmits/maxPacketLifeTime，类 UDP）。
- 选型：信令/状态同步 → 可靠有序；游戏状态/实时弹幕 → 不可靠（旧消息丢弃优于堆积）。
- SCTP 分片：大消息（>16KB）自动分片但会阻塞，大文件走分块+流控。

```javascript
// 补桩：pc DataChannel
const pc = {
  createDataChannel: (label, opts) => ({
    label, opts, bufferedAmount: 0,
    send(d) { this.sent = d; },
    onmessage: null,
  }),
};
const handleGameEvent = (e) => e;
const dc = pc.createDataChannel('game', { ordered: false, maxRetransmits: 0 });
dc.onmessage = (e) => handleGameEvent(JSON.parse(e.data));
const signaling = pc.createDataChannel('signaling');
function sendFile(dc, file) {
  const CHUNK = 16 * 1024;
  let offset = 0;
  const pump = () => {
    while (dc.bufferedAmount < (1 << 20) && offset < file.size) {
      dc.send(file.slice(offset, offset + CHUNK));
      offset += CHUNK;
    }
    if (offset < file.size) setTimeout(pump, 10);
  };
  pump();
}
```
