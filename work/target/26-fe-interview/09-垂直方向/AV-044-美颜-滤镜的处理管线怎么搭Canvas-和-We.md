---
title: [AV-044] 美颜/滤镜的处理管线怎么搭？Canvas 和 WebGL 各自怎么做？
date: 2026-11-17
categories: [音视频RTC]
tags: [前端面试, 面试题, 26]
type: 面试题
---

## AV-044：美颜/滤镜的处理管线怎么搭？Canvas 和 WebGL 各自怎么做？
**答**：
- 通用管线：video（源）→ 处理器（Canvas2D 或 WebGL）→ canvas.captureStream() 生成新 MediaStream → replaceTrack 推出去。
- Canvas2D 简单滤镜：`ctx.filter = 'blur(2px) brightness(1.1) saturate(1.2)'` 一行搞定；美颜思路 = 轻微高斯模糊 + 提亮 + 饱和度。
- WebGL 方案：YUV/RGB 上传纹理，fragment shader 做磨皮（双边滤波）、锐化、LUT 调色，性能可跑 1080p30；人像分割用 MediaPipe/TFLite 模型输出 mask 再合成。
- 帧率控制：requestAnimationFrame 驱动绘制，注意处理 video 的 readyState 与视频宽高同步。
- 代价提示：处理链增加 20~100ms 延迟与 GPU 占用；移动端 Canvas2D 会掉帧，美颜尽量 WebGL。

```javascript
// Canvas2D 滤镜 + captureStream 管线（手动推帧，rAF 节流与输出帧率合一）
class BeautyPipeline {
  constructor(videoEl, { fps = 30 } = {}) {
    this.video = videoEl;
    this.interval = 1000 / fps;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1280; this.canvas.height = 720;
    this.ctx = this.canvas.getContext('2d');
    // captureStream(0)：不按固定帧率自动抓帧，由 rAF 按 fps 节流后 requestFrame() 推帧；
    // 否则 captureStream(fps) 与 rAF(60Hz) 双轨并行，实际帧率取较小者且节奏错位
    this.stream = this.canvas.captureStream(0);
    this.track = this.stream.getVideoTracks()[0];
    this.running = true;
    let last = 0;
    const loop = (ts = performance.now()) => {
      if (!this.running) return;
      if (this.video.readyState >= 2 && ts - last >= this.interval) {
        last = ts;
        this.ctx.filter = 'blur(1.5px) brightness(1.08) saturate(1.15)'; // 轻美颜
        this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);
        this.ctx.filter = 'none';
        this.track.requestFrame?.(); // 画完这一帧立即推出，帧率严格等于 fps
      }
      this.raf = requestAnimationFrame(loop);
    };
    loop();
  }
  destroy() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.track.stop();
  }
}
// 推流时替换
const beauty = new BeautyPipeline(localVideoEl);
await videoSender.replaceTrack(beauty.track);
```
