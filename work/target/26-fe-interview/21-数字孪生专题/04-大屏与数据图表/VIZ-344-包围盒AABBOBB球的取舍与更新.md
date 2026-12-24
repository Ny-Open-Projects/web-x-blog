---
title: [VIZ-344] 包围盒（AABB/OBB/球）的取舍与更新
date: 2026-11-22
categories: [垂直方向]
tags: [前端面试, 面试题, 09]
type: 面试题
---

## VIZ-344：包围盒（AABB/OBB/球）的取舍与更新

**答**：
- AABB 计算最快、剔除便宜，但旋转物体需要重算（体积膨胀）；OBB 贴合但相交测试贵 3~5 倍；球对旋转不变，最廉价但稀疏物体包裹差。
- 更新策略：静止物体预计算；动画物体每帧从顶点重算太贵——用层级 AABB（父级包裹子级并集）+ 脏标记。
- 射线相交：AABB 用 slab 法（3 对平面的进出 t 区间求交），球用二次方程判别式。

```javascript
// AABB slab 射线相交
function rayAABB(ro, rd, min, max) {
  // 退化射线：方向向量全为 0，没有行进方向，无法求交
  if (rd[0] === 0 && rd[1] === 0 && rd[2] === 0) return null;
  let tmin = -Infinity, tmax = Infinity;
  for (let i = 0; i < 3; i++) {
    if (rd[i] === 0) {
      // 射线与该轴平行：不会穿越 slab。
      // 起点必须已经在 slab 区间内，否则根本不可能命中。
      // （早前用 1e-9 近似会让该轴约束形同虚设，平行且起点在盒外时会误判命中）
      if (ro[i] < min[i] || ro[i] > max[i]) return null;
      continue;
    }
    const inv = 1 / rd[i];
    let t1 = (min[i] - ro[i]) * inv, t2 = (max[i] - ro[i]) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;            // 无交
  }
  if (tmax <= 0) return null;                // 整个盒子在射线反方向上（或只在起点处擦到）：不算命中
  return { t: tmin >= 0 ? tmin : tmax };
}
function aabbUnion(boxes) {
  return boxes.reduce((u, b) => ({
    min: u.min.map((v, i) => Math.min(v, b.min[i])),
    max: u.max.map((v, i) => Math.max(v, b.max[i])) }));
}
```
