---
title: [AV-415] 手写一个 HLS 播放器加载器（hls.js 简化版）
date: 2026-11-22
categories: [垂直方向]
tags: [前端面试, 笔试题, 09]
type: 笔试题
---

## AV-415：手写一个 HLS 播放器加载器（hls.js 简化版）

**答**：
- 需求：实现 HlsLite.load(url)。解析 master（多码率选最高不超过带宽估计）-> 拉 media playlist -> 循环 appendBuffer 播放；buffer 低于 10s 时加载下一分片；输出 state 事件（loading/ready/stalled）。
- 边界：playlist 无分片时报错；fetch 失败重试 2 次后 emit error；video.currentTime 接近已缓冲末尾触发追帧。
- 评分点：清单解析；MSE 初始化；缓冲水位；追帧循环

```javascript
class HlsLite {
  constructor(video) { this.video = video; this.state = 'idle'; this.segIdx = 0; this.stopped = false; }
  setState(s) {                                               // 状态事件：loading/ready/stalled/error
    if (this.state === s) return;
    this.state = s;
    this.onstate?.(s);
  }
  async fetchWithRetry(url) {                                 // fetch 失败重试 2 次后 emit error
    let err;
    for (let i = 0; i < 3; i++) {
      try { return await fetchText(url); }
      catch (e) { err = e; if (i < 2) await sleep(500 * 2 ** i); }
    }
    this.setState('error');
    this.onerror?.(err);
    throw err;
  }
  async load(url) {
    this.setState('loading');
    const master = parseHLS(await this.fetchWithRetry(url));  // 统一返回 { levels?, segments? }
    let levelUrl = url;
    if (master.levels?.length) {                              // master：选不超过带宽估计的最高码率
      const bw = navigator.connection?.downlink ? navigator.connection.downlink * 1e6 : Infinity;
      const fit = master.levels.filter((l) => l.bandwidth <= bw);
      const pick = (fit.length ? fit : master.levels).reduce((a, b) => (b.bandwidth > a.bandwidth ? b : a));
      levelUrl = pick.url;
    }
    this.levelUrl = levelUrl;
    await this.initMSE();
    this.setState('ready');
    this.loop().catch(() => {});                              // 错误已在 fetchWithRetry 中上报
  }
  async initMSE() {
    this.ms = new MediaSource();
    this.video.src = URL.createObjectURL(this.ms);
    await new Promise((r) => this.ms.addEventListener('sourceopen', r, { once: true }));
    this.sb = this.ms.addSourceBuffer('video/mp2t');
  }
  async loop() {
    const pl = await this.fetchWithRetry(this.levelUrl);
    const { segments } = parseHLS(pl);
    if (!segments?.length) {                                  // 空清单直接报错，不静默空转
      this.setState('error');
      this.onerror?.(new Error('empty playlist'));
      return;
    }
    while (!this.stopped && this.segIdx < segments.length) {
      const b = this.sb.buffered;
      const end = b.length ? b.end(b.length - 1) : 0;
      if (end - this.video.currentTime > 10) {                // 缓冲充足（Ahead > 10s）
        this.setState('ready');
        await sleep(500);
        continue;
      }
      const seg = await this.fetchWithRetry(segments[this.segIdx].url);
      await this.append(seg);
      this.segIdx++;
      // 追帧：播放头贴到已缓冲末尾（卡在边缘）时，向可播区域内对齐
      if (end > 0 && this.video.currentTime >= end - 0.1 && this.video.readyState < 3) {
        this.setState('stalled');
        this.video.currentTime = Math.max(0, end - 0.05);
      }
    }
  }
  append(buf) {
    return new Promise((r) => {
      this.sb.addEventListener('updateend', () => r(), { once: true });
      this.sb.appendBuffer(buf);
    });
  }
  destroy() { this.stopped = true; this.ms?.endOfStream?.(); URL.revokeObjectURL(this.video.src); }
}
```
