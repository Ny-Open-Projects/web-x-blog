---
title: [VIZ-314] 手写图表数据轮询与 WS 混合源（笔试）
date: 2026-11-21
categories: [数据可视化]
tags: [前端面试, 笔试题, 25]
type: 笔试题
---

## VIZ-314：手写图表数据轮询与 WS 混合源（笔试）

**答**：
- 题目：图表数据源双通道——WS 实时推送 + 轮询兜底（WS 断连自动切轮询，恢复切回）；数据版本号防旧覆盖新。
- 思路：WS 状态监听（断连 → 启动轮询定时器；恢复 → 停轮询）；版本号（数据单调递增）校验；双通道数据合并（WS 增量 + 轮询全量）。
- 评分点：通道切换；版本防旧；增量合并。

```javascript
class HybridDataSource {
  constructor(metric, { pollMs = 30000, reconnectBaseMs = 1000 } = {}) {
    this.metric = metric; this.pollMs = pollMs; this.reconnectBaseMs = reconnectBaseMs;
    this.version = 0; this.wsReady = false; this.stopped = false; this.retries = 0;
  }
  start() {
    clearTimeout(this.reconnect); this.stopped = false;
    // WebSocket 构造器只接受绝对地址：把页面 origin 的 http(s) 换成 ws(s)
    const sock = this.ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/stream/${this.metric}`);
    sock.onopen = () => { this.wsReady = true; this.retries = 0; this.stopPolling(); };
    sock.onclose = () => {                               // 断连：切轮询兜底，并指数退避重连 WebSocket
      if (this.stopped || sock !== this.ws) return;      // 主动停掉了、或这是已被替换的旧连接
      this.wsReady = false; this.startPolling();
      this.retries = Math.min(this.retries + 1, 6);      // 封顶约 1 分钟
      this.reconnect = setTimeout(() => this.start(), this.reconnectBaseMs * 2 ** this.retries);
    };
    sock.onmessage = (e) => this.apply(JSON.parse(e.data), 'ws');
    this.startPolling();                                 // 先轮询兜底
  }
  startPolling() { this.poll ??= setInterval(async () => {
    const data = await fetchLatest(this.metric);
    this.apply(data, 'poll');
  }, this.pollMs); }
  stopPolling() { clearInterval(this.poll); this.poll = null; }
  stop() {                                               // 页面卸载：停轮询、取消重连、关连接
    this.stopped = true; clearTimeout(this.reconnect); this.stopPolling();
    this.ws?.close();
  }
  apply(data, source) {
    if (data.version <= this.version) return;              // 防旧覆盖新
    this.version = data.version;
    this.onData(data.points, source);
  }
}
```
