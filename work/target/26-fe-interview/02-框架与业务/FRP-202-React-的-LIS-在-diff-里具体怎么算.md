---
title: [FRP-202] React diff 里的最长递增子序列（LIS）具体怎么算？
date: 2026-11-19
categories: [框架原理]
tags: [前端面试, 面试题, 13]
type: 面试题
---

## FRP-202：diff 里 LIS 具体怎么算？React 用吗？
**答**：
- 注意归属：LIS 最少移动策略是 **Vue3** 的（unkeyed/patchKeyedChildren）；**React 的 children diff 不用 LIS**，key 匹配后用 lastPlacedIndex 贪心（oldIndex < lastPlacedIndex 即移动），移动次数可能多于 LIS。
- 数据：newChildren 中「可复用」的节点按新顺序排列，取它们在旧列表中的 index 序列 oldIndices。
- 目标：找出 oldIndices 的最长递增子序列——这些节点位置关系不变，无需移动。
- 算法：贪心 + 二分（patience sorting）：结果数组 seq 保持递增，每元素二分替换；前驱数组 prev 记录路径，回溯得到完整序列。
- 移动判定：newOrder 中不在 LIS 里的节点需要 insertBefore 移动。
- 复杂度 O(n log n)；Vue3 与本例同算法，输入都是「新顺序中复用节点的旧索引」序列。
```javascript
// oldIndices = [2, 0, 3, 1] → LIS = [0, 1] (对应 index 0 与 1 的节点不动)
function lis(arr) {
  const res = [], prev = new Array(arr.length).fill(-1)
  arr.forEach((x, i) => {
    if (!res.length || arr[res[res.length - 1]] < x) { prev[i] = res[res.length - 1] ?? -1; res.push(i) }
    else {
      let lo = 0, hi = res.length - 1
      while (lo < hi) { const mid = (lo + hi) >> 1; arr[res[mid]] < x ? lo = mid + 1 : hi = mid }
      prev[i] = res[lo - 1] ?? -1
      res[lo] = i
    }
  })
  let cur = res[res.length - 1], out = []
  while (cur > -1) { out.unshift(arr[cur]); cur = prev[cur] }
  return out
}
```
