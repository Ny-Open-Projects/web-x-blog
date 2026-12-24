---
title: [VIZ-381] 热力图的核密度估计（KDE）实现
date: 2026-11-22
categories: [垂直方向]
tags: [前端面试, 面试题, 09]
type: 面试题
---

## VIZ-381：热力图的核密度估计（KDE）实现

**答**：
- KDE：每个点贡献一个高斯核，叠加后归一化——带宽 h 决定平滑度（h 大更糊）。
- 性能：预计算核查找表（1D 高斯）+ 网格累加（而非逐点全图卷积）。
- 渲染：密度值 -> 色带映射（viridis 等感知均匀色带），支持 alpha 渐变叠加底图。

```javascript
// KDE 网格累加
function kde(points, { w = 512, h = 512, bandwidth = 8 } = {}) {
  const grid = new Float32Array(w * h);
  const R = Math.ceil(bandwidth * 3);
  const kernel = new Float32Array(2 * R + 1);
  for (let i = -R; i <= R; i++)
    kernel[i + R] = Math.exp(-(i * i) / (2 * bandwidth * bandwidth));
  for (const { x, y, w: wt = 1 } of points) {
    const cx = Math.floor(x), cy = Math.floor(y);
    // 以取整后的中心为准收边界：核下标 = i - cx + R 才始终落在 [0, 2R]（用 ceil 收上界会越界读到 undefined，写出 NaN）
    const x0 = Math.max(0, cx - R), x1 = Math.min(w - 1, cx + R);
    const y0 = Math.max(0, cy - R), y1 = Math.min(h - 1, cy + R);
    for (let i = x0; i <= x1; i++) {
      const kx = kernel[i - cx + R];
      for (let j = y0; j <= y1; j++)
        grid[j * w + i] += wt * kx * kernel[j - cy + R];
    }
  }
  // 归一化：按最大密度拉到 [0, 1]，色带映射才能取满
  let max = 0;
  for (let i = 0; i < grid.length; i++) if (grid[i] > max) max = grid[i];
  if (max > 0) for (let i = 0; i < grid.length; i++) grid[i] /= max;
  return { grid, w, h };
}
```
