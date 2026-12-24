---
title: [H5-218] MediaRecorder 是什么，录屏录音怎么做
date: 2026-11-19
categories: [HTML5]
tags: [前端面试, 面试题, 音视频]
type: 面试题
---

## H5-218：MediaRecorder 是什么，录屏录音怎么做

**答**：
- MediaRecorder：把 MediaStream（摄像头/麦克风/屏幕）实时编码为视频/音频文件，不需要服务端转码
- 录屏组合拳：`getDisplayMedia`（屏幕流）+ MediaRecorder → webm 文件；录麦克风则用 `getUserMedia`
- 关键参数：mimeType（video/webm;codecs=vp9 优先，降级 vp8）、videoBitsPerSecond 控制码率
- 事件流：start → dataavailable（分片）→ stop；分片收集后拼 Blob 下载
- 兼容与坑：Safari 不支持 vp9（降到 mp4）、录屏必须用户主动触发选择屏幕；stop() 本身会再触发一次 dataavailable 交付最后一帧，在 onstop 里统一拼 Blob 即可，无需额外 flush 或 requestData

```javascript
// 录屏：必须由用户点击触发（会弹出选择屏幕的授权框）
// const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
// const rec = startRecording(stream, downloadBlob);
function startRecording(stream, download) {
  const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']
    .find((t) => MediaRecorder.isTypeSupported(t));  // vp9 优先，按浏览器支持降级（Safari 不支持 vp9，落到 mp4）
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5e6 });
  const chunks = [];
  rec.ondataavailable = e => chunks.push(e.data);
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';   // 扩展名跟随实际容器，避免 mp4 内容存成 .webm
  rec.onstop = () => download(new Blob(chunks, { type: mimeType }), `rec.${ext}`);
  rec.start(1000); // 每秒出一个分片，便于断流恢复
  const videoTrack = stream.getVideoTracks()[0];
  if (videoTrack) videoTrack.onended = () => rec.stop(); // 用户点"停止共享"（纯音频流没有 videoTrack，先判空）
  return rec;
}
```
