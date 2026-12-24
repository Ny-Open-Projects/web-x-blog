---
title: [VIZ-274] 手写树图（TreeMap）布局：squarified 算法
date: 2026-11-21
categories: [数据可视化]
tags: [前端面试, 笔试题, 25]
type: 笔试题
---

## VIZ-274：手写树图（TreeMap）布局：squarified 算法

**答**：
- 题目：TreeMap——层级矩形填充（面积=值），squarified 算法让矩形接近正方形（可读性）。
- 思路：按值降序，逐行装填（行内矩形并排），选择「使行内矩形长宽比最优」的行断点——squarify 核心是比较两种断点方案的worst aspect ratio。
- 评分点：面积→面积映射；worst ratio 比较；递归子级布局。

```javascript
function squarify(items, rect) {                           // items 按值降序
  const total = items.reduce((s, i) => s + i.value, 0);
  const areaOf = v => v / total * rect.w * rect.h;         // 面积按整块矩形一次算定（不随剩余区域缩水）
  const out = [];
  let rest = [...items], rx = rect.x, ry = rect.y, rw = rect.w, rh = rect.h;
  while (rest.length) {
    const row = [];
    let bestRatio = Infinity, bestRow = 1;    // 至少放一个
    for (let i = 0; i < rest.length; i++) {                 // 尝试行断点
      row.push(rest[i]);
      const rowArea = row.reduce((s, x) => s + areaOf(x.value), 0);
      const thick = rowArea / Math.min(rw, rh);            // 行沿短边铺：厚度 = 行面积 / 短边
      const worst = Math.max(...row.map(x => {
        const len = areaOf(x.value) / thick;         // 沿行方向的边长
        return Math.max(len / thick, thick / len);          // 长宽比 = 长边 / 短边
      }));
      if (worst >= bestRatio) { row.pop(); break; }        // 再加一个反而变差：退回上一个断点
      bestRatio = worst; bestRow = row.length;
    }
    const chosen = rest.slice(0, bestRow);
    const rowArea = chosen.reduce((s, x) => s + areaOf(x.value), 0);
    let off = 0;
    if (rw >= rh) {                                         // 竖列：列宽 = rowArea/rh，行内竖排
      const colW = rowArea / rh;
      for (const item of chosen) {
        const h = areaOf(item.value) / colW;
        out.push({ item, rect: { x: rx, y: ry + off, w: colW, h } });
        off += h;
      }
      rx += colW; rw -= colW;                               // 缩剩余区域（与放置同轴）
    } else {                                                // 横行：行厚 = rowArea/rw，行内横排
      const rowH = rowArea / rw;
      for (const item of chosen) {
        const w = areaOf(item.value) / rowH;
        out.push({ item, rect: { x: rx + off, y: ry, w, h: rowH } });
        off += w;
      }
      ry += rowH; rh -= rowH;
    }
    rest = rest.slice(bestRow);
  }
  return out;
}
```
