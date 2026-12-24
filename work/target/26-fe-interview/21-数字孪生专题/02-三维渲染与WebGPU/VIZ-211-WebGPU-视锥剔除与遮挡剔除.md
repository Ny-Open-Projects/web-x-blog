---
title: [VIZ-211] WebGPU 视锥剔除与遮挡剔除：大数据场景裁剪
date: 2026-11-21
categories: [数据可视化]
tags: [前端面试, 面试题, 25]
type: 面试题
---

## VIZ-211：WebGPU 视锥剔除与遮挡剔除：大数据场景裁剪

**答**：
- 视锥剔除：CPU 侧按相机视锥体（6 平面）剔除包围盒外对象——drawCount 决定帧耗时，剔除 80% 即省 80%。
- 遮挡剔除：深度 pre-pass（先渲染深度）或 Hi-Z（Mip 链深度查询）——被挡住的跳过。WebGPU 有 occlusion query（`GPUQueryType.occlusion`，需 `occlusion-query` 特性），但结果异步读回、赶不上同一帧的剔除决策，常规做法仍是 pre-pass/Hi-Z 或 CPU 近似。
- 工程落地：空间网格/八叉树加速「查询视锥内对象」。

```javascript
// AABB = { min: { x, y, z }, max: { x, y, z } }
function frustumCull(objects, camera) {
  const planes = extractFrustumPlanes(camera.matrixVP);   // 6 平面方程
  return objects.filter(obj => {
    const box = obj.boundingBoxWorld();
    return planes.every(p => boxIntersectsPlaneSide(box, p));   // 任一平面外即剔除
  });
}
// m 为列主序 VP 矩阵（m[col * 4 + row]）。Gribb-Hartmann 方法：6 个平面 = 第 3 行 ± 第 0/1/2 行
function extractFrustumPlanes(m, { zRange01 = true } = {}) {
  const row = (r) => [m[r], m[r + 4], m[r + 8], m[r + 12]];
  const [r0, r1, r2, r3] = [row(0), row(1), row(2), row(3)];
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  return [
    normalizePlane(add(r3, r0)),   // left
    normalizePlane(sub(r3, r0)),   // right
    normalizePlane(add(r3, r1)),   // bottom
    normalizePlane(sub(r3, r1)),   // top
    // WebGPU 裁剪空间 z ∈ [0, 1]，near 平面就是第 2 行；OpenGL 式 [-1, 1] 才是 row3 + row2
    normalizePlane(zRange01 ? [...r2] : add(r3, r2)),   // near
    normalizePlane(sub(r3, r2)),   // far
  ];
}
function normalizePlane([a, b, c, d]) {
  const len = Math.hypot(a, b, c) || 1;
  return [a / len, b / len, c / len, d / len];
}
// AABB 与平面：取沿法线方向最远的那个顶点（positive vertex），它在平面正侧 => 盒子没有被这个平面整体切掉
function boxIntersectsPlaneSide(box, [a, b, c, d]) {
  const px = a >= 0 ? box.max.x : box.min.x;
  const py = b >= 0 ? box.max.y : box.min.y;
  const pz = c >= 0 ? box.max.z : box.min.z;
  return a * px + b * py + c * pz + d >= 0;
}
// 遮挡剔除近似：把视锥剔除后的对象按深度排序，前景先画 → 深度测试自动丢弃被挡片元（GPU 级）
```
