---
title: [AV-220] WebRTC 音频可视化：音量条与频谱图
date: 2026-11-21
categories: [音视频RTC]
tags: [前端面试, 笔试题, 26]
type: 笔试题
---

## AV-220：WebRTC 音频可视化：音量条与频谱图

**答**：
- 题目：会议音频可视化——音量条（实时音量电平）与频谱图（AnalyserNode FFT）。完整实现。
- 思路：AudioContext + AnalyserNode（fftSize 256）；getByteTimeDomainData 算 RMS 音量；getByteFrequencyData 画频谱条。
- 评分点：AnalyserNode 接线；RMS 音量计算；频谱绘制性能。

```javascript
class AudioVisualizer {
  constructor(stream, canvas) {
    const ctx = (this.ctx = new AudioContext());
    // 自动播放策略：suspended 时 analyser 全 0，需在用户手势内 resume
    const resume = () => { if (ctx.state !== 'running') { const p = ctx.resume?.(); p?.catch?.(() => {}); } };
    resume();
    if (ctx.state !== 'running') document.addEventListener('pointerdown', resume, { capture: true, once: true });
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    ctx.createMediaStreamSource(stream).connect(this.analyser);
    this.canvas = canvas;
    // 预分配复用缓冲，避免每帧 new Uint8Array 造成 GC 抖动
    this.timeData = new Uint8Array(this.analyser.fftSize);
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    this.c2d = canvas.getContext('2d');
    this.running = true;
    this.loop();
  }
  loop() {
    if (!this.running) return;
    const data = this.timeData;
    this.analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const v of data) sum += (v - 128) ** 2;
    const rms = Math.sqrt(sum / data.length) / 128;        // RMS 音量 0~1
    this.onVolume?.(rms);                                   // 音量条
    const freq = this.freqData;
    this.analyser.getByteFrequencyData(freq);               // 频谱
    const c = this.c2d;
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    freq.forEach((v, i) => {
      c.fillStyle = `hsl(${i * 2}, 80%, 50%)`;
      c.fillRect(i * 4, this.canvas.height - v / 255 * this.canvas.height, 3, v / 255 * this.canvas.height);
    });
    this.raf = requestAnimationFrame(() => this.loop());
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    const p = this.ctx.close?.(); p?.catch?.(() => {});
  }
}
```
