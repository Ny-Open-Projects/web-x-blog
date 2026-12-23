---
title: [AV-037] 屏幕共享怎么实现？getDisplayMedia 有哪些实用选项？
date: 2026-11-17
categories: [音视频RTC]
tags: [前端面试, 面试题, 26]
type: 面试题
---

## AV-037：屏幕共享怎么实现？getDisplayMedia 有哪些实用选项？
**答**：
- 采集：`getDisplayMedia({ video, audio })`，用户在浏览器选择器中决定共享整屏/窗口/标签页；Chrome 还支持 `preferCurrentTab`、`selfBrowserSurface: 'exclude'` 防止共享自己。
- 推送：`sender.replaceTrack(screenTrack)` 无缝切换不重协商；停止共享触发 track 的 `ended` 事件要恢复摄像头。
- 音频：Chrome 支持标签页音频采集（system audio 仅 Windows），`audio: true` 可把演示视频声音一起共享。
- 帧率与清晰度权衡：PPT 场景 `frameRate: 5` 省带宽，视频播放场景 30fps；`contentHint: 'detail'/'motion'` 告诉编码器优化方向。
- 隐私提示：必须显著提示"正在共享屏幕"，并提供一键停止。

```javascript
// 屏幕共享完整管理器
class ScreenShare {
  constructor(pc) {
    this.pc = pc;
    this.videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
    this.camTrack = this.videoSender?.track ?? null;    // 记住摄像头轨道，stop 时优先复用不重复申请
    this.audioSenders = [];                             // 屏幕音频 sender，stop 时移除
    this.stopping = false;
  }
  async start() {
    this.screenStream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 15 }, width: { ideal: 1920 }, contentHint: 'detail' },
      audio: true, // Chrome 标签页音频
      preferCurrentTab: false,
      selfBrowserSurface: 'exclude', // 不让自己出现在选择列表
      surfaceSwitching: 'include',   // 允许用户中途切换共享目标
    });
    const [track] = this.screenStream.getVideoTracks();
    track.contentHint = 'detail'; // 文档型内容
    await this.videoSender.replaceTrack(track);
    for (const a of this.screenStream.getAudioTracks()) {   // 记录屏幕音频 sender 以便停止时移除
      this.audioSenders.push(this.pc.addTrack(a, this.screenStream));
    }
    track.addEventListener('ended', () => this.stop(), { once: true }); // 用户点浏览器停止按钮
    return this.screenStream;
  }
  async stop() {
    if (this.stopping) return;
    this.stopping = true;
    try {
      this.screenStream?.getTracks().forEach((t) => t.stop());
      for (const sender of this.audioSenders.splice(0)) {   // 移除屏幕共享音频轨道
        try { this.pc.removeTrack(sender); } catch (e) { console.warn('removeTrack failed', e); }
      }
      let cam = this.camTrack?.readyState === 'live' ? this.camTrack : null;
      if (!cam) {                                       // 摄像头被占/无权限：不抛错，降级为关闭视频轨
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true });
          cam = stream.getVideoTracks()[0];
          this.camTrack = cam;
        } catch (e) { console.warn('恢复摄像头失败', e); }
      }
      try { await this.videoSender?.replaceTrack(cam ?? null); }   // 切回摄像头；失败不中断 stop
      catch (e) { console.warn('replaceTrack 失败', e); }
    } finally { this.stopping = false; }
  }
}
```
