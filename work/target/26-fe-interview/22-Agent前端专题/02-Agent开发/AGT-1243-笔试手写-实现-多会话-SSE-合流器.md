---
title: [1243] 笔试手写：实现 多会话 SSE 合流器
date: 2026-11-22
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## 1243：笔试手写：实现 多会话 SSE 合流器

**答**：实现 mergeStreams(streams)：streams 为 { id, seq, text }[] 的多路流事件数组（同一 id 内 seq 单调递增、跨路交错到达）。要求输出按「全局到达序」但同一会话内按 seq 排序的合并文本序列；某一路连续 5 个事件未到（seq 缺口）时将该路降级挂起不阻塞其他路，返回 { merged, suspended }。

```js
function mergeStreams(streams) {
  const byId = new Map();
  streams.forEach((ev, at) => {                          // at = 全局到达序
    if (!byId.has(ev.id)) byId.set(ev.id, { buf: [], next: 0, suspended: false });
    const s = byId.get(ev.id);
    if (ev.seq >= s.next) s.buf[ev.seq] = { text: ev.text, at }; // 丢弃重放旧 seq
  });
  const merged = [], suspended = [];
  let progress = true;
  while (progress) { // 轮询各路，可推进才继续
    progress = false;
    let pick = null; // 各路队头里到达最早的那条先出：全局到达序 + 会话内按 seq
    for (const [id, s] of byId) {
      if (s.suspended) continue;
      const head = s.buf[s.next];
      if (head) { if (!pick || head.at < pick.head.at) pick = { id, s, head }; }
      else {
        // 连续未到的 seq 数 = 从 next 起第一个「已到达」seq 与 next 的差（不是「已缓存 ≥5 个」）
        let gap = s.buf.length - s.next;             // 已缓存范围末尾的连续缺失
        for (let q = s.next; q < s.buf.length; q++)
          if (s.buf[q]) { gap = q - s.next; break; }
        if (gap >= 5) {                              // 连续 5 个事件未到才挂起该路
          s.suspended = true; suspended.push(id);
        }
      }
    }
    if (pick) {
      merged.push({ id: pick.id, text: pick.head.text }); pick.s.next++; progress = true;
    }
  }
  return { merged, suspended };
}
```

**评分点**：
- 每路独立维护 next 期望 seq，乱序缓存不乱序输出
- 重放旧事件直接丢弃（幂等）
- 缺口阈值挂起单路、不阻塞全局（公平性）
- 轮询循环用 progress 标记防死循环
