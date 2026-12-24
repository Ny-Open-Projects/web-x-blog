---
title: [H5-285] 音视频 autoplay 被拒后的用户引导策略
date: 2026-11-19
categories: [HTML5]
tags: [前端面试, 面试题, 音视频]
type: 面试题
---

## H5-285：音视频 autoplay 被拒后的用户引导策略

**答**：
- 被拒后的三档体验：静音自动播（保持画面动）→ 封面+播放按钮（明确可点）→ 自动尝试后失败才显示引导
- 引导文案设计：不写「点击播放」而写「点击开启声音」——画面已经在动（静音播），引导用户恢复声音是二次转化
- 解锁时机：全站任意首次有效手势交互都算解锁（click/keydown/pointerdown/touchend 等，注意 scroll 不产生 user activation、不算），在 document 级监听 once，解锁后自动恢复声音
- 记忆状态：localStorage 记住用户选择（允许声音/始终静音），下次直接执行不再打扰
- 直播场景特例：拉流类直播静音自动播 + 大角标「点击进入直播间」是行业通用解

```javascript
function setupAutoplayGuide(video) {
  if (localStorage.getItem('sound') === 'off') return;   // 记住用户选择：选过「始终静音」就不再恢复声音
  let unlocked = false;
  const unmute = () => { if (unlocked && !video.paused) video.muted = false; };
  document.addEventListener('pointerdown', () => { unlocked = true; unmute(); }, { once: true }); // 手势一到，已经在静音播放的就恢复声音
  video.addEventListener('playing', unmute);              // 手势之后才开始播的：开播时恢复
}
```
