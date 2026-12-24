---
title: [VIZ-337] 为什么图形学用齐次坐标（w 分量）
date: 2026-11-22
categories: [垂直方向]
tags: [前端面试, 面试题, 09]
type: 面试题
---

## VIZ-337：为什么图形学用齐次坐标（w 分量）

**答**：
- 统一表示：平移（仿射）无法用 3×3 矩阵表达，升维到 4×4 后平移/旋转/缩放/投影全是矩阵乘法，管线可级联。
- w 的作用：透视除法 (x/w, y/w, z/w) 实现近大远小；w=0 表示方向向量（不受平移影响），w=1 表示点。
- 数值边界：w 接近 0 时除法爆炸——裁剪阶段（WebGL/OpenGL：-w ≤ x,y,z ≤ w；WebGPU/D3D/Metal 的 z 范围是 0~w）在除法前剔除越界图元。

```javascript
// 齐次坐标：点 vs 向量
function mat4mul(m, v) {          // v: [x,y,z,w]
  return [
    m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12]*v[3],
    m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13]*v[3],
    m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]*v[3],
    m[3]*v[0]+m[7]*v[1]+m[11]*v[2]+m[15]*v[3],
  ];
}
const translate = (x, y, z) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1];
const point = [1, 2, 3, 1];      // w=1 受平移
const dir = [1, 2, 3, 0];        // w=0 只旋转
console.log(mat4mul(translate(5,0,0), point)); // [6,2,3,1]
console.log(mat4mul(translate(5,0,0), dir));   // [1,2,3,0] 不动
```
