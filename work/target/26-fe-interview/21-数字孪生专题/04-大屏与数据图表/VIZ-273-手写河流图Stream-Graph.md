---
title: [VIZ-273] 手写河流图（Stream Graph）：堆叠流布局
date: 2026-11-21
categories: [数据可视化]
tags: [前端面试, 笔试题, 25]
type: 笔试题
---

## VIZ-273：手写河流图（Stream Graph）：堆叠流布局

**答**：
- 题目：河流图（ThemeRiver）——时间轴上多个系列堆叠流，中心对称展开（baseline = wiggle 最小波动）。
- 思路：堆叠：每时间点各系列值堆叠；baseline 策略：zero（底部对齐）/ expand（归一）/ wiggle（最小波动——整列上下平移，使各层中心线位移的厚度加权平均为 0）。
- 评分点：三种 baseline；wiggle 最小波动公式；平滑插值（时间轴）。

```javascript
function streamGraph(series, { baseline = 'wiggle' } = {}) {
  const T = series[0].data.length;
  const value = (s, t) => {
    const total = series.reduce((a, x) => a + x.data[t], 0);
    return baseline === 'expand' && total ? s.data[t] / total : s.data[t];   // expand：归一化
  };
  const layers = [];
  let shift = 0, prevVals = null;                           // shift：整列的垂直偏移（wiggle 逐时间点更新）
  for (let t = 0; t < T; t++) {
    const vals = series.map(s => value(s, t));
    const total = vals.reduce((a, b) => a + b, 0);
    if (baseline === 'wiggle' && t > 0 && total) {
      // 最小波动：整列上下平移，使各层「中心线位移」的厚度加权平均为 0（同 d3 的 stackOffsetWiggle）
      let below = 0, prevBelow = 0, weighted = 0;
      vals.forEach((v, i) => {
        weighted += v * ((below - prevBelow) + (v - prevVals[i]) / 2);   // Δ中心 = 下层厚度变化 + 自身厚度变化的一半
        below += vals[i]; prevBelow += prevVals[i];
      });
      shift -= weighted / total;
    }
    prevVals = vals;
    let y = shift;                                         // zero/expand：shift 恒为 0，底部对齐逐层往上堆
    layers.push(vals.map(v => { const layer = { y0: y, y1: y + v }; y += v; return layer; }));
  }
  if (baseline === 'wiggle') {                             // 整体垂直居中（整体平移不改变各层斜率）
    const mid = layers.reduce((a, col) => a + (col[0].y0 + col[col.length - 1].y1) / 2, 0) / T;
    for (const col of layers) for (const l of col) { l.y0 -= mid; l.y1 -= mid; }
  }
  return layers;                                           // 每个时间点各层的上下边界（平滑后渲染）
}
```
