---
title: [FRP-283] 笔试：手写双端 diff（Vue 风格四指针）
date: 2026-11-19
categories: [框架原理]
tags: [前端面试, 笔试题, 13]
type: 笔试题
---

## FRP-283：笔试：手写双端 diff
**答**：实现 `twoWayDiff(oldChildren, newChildren)`：返回 { unmount: [], mount: [], moves: [{ el, anchor: 'before', ref }] }（ref 为空表示 append 到末尾）；四指针（头头/尾尾/旧头新尾/旧尾新头）匹配 + key Map 兜底；用最小用例验证反转场景（节点全部复用、unmount/mount 为空）。

```javascript
function twoWayDiff(oldC, newC) {
  const result = { unmount: [], mount: [], moves: [] }
  let i = 0, j = 0, oldEnd = oldC.length - 1, newEnd = newC.length - 1
  while (i <= oldEnd && j <= newEnd && oldC[i].key === newC[j].key) { i++; j++ }          // 头头
  while (i <= oldEnd && j <= newEnd && oldC[oldEnd].key === newC[newEnd].key) { oldEnd--; newEnd-- } // 尾尾
  while (i <= oldEnd && j <= newEnd && oldC[i].key === newC[newEnd].key) {                  // 旧头→新尾
    result.moves.push({ el: oldC[i], ref: newC[newEnd + 1], anchor: 'before' }); i++; newEnd-- }
  while (i <= oldEnd && j <= newEnd && oldC[oldEnd].key === newC[j].key) {                  // 旧尾→新头
    result.moves.push({ el: oldC[oldEnd], ref: newC[j], anchor: 'before' }); oldEnd--; j++ }
  const map = new Map(oldC.slice(i, oldEnd + 1).map((c, k) => [c.key, i + k]))
  for (; j <= newEnd; j++) {
    const idx = map.get(newC[j].key)
    if (idx === undefined) result.mount.push(newC[j])
    else { result.moves.push({ el: oldC[idx], ref: newC[j + 1], anchor: 'before' }); map.delete(newC[j].key) }
  }
  map.forEach(idx => result.unmount.push(oldC[idx]))
  return result
}
// 反转 [a,b,c] → [c,b,a]：头头不中、尾尾不中，进入「旧头→新尾」循环连续匹配 3 次
// → moves 3（旧节点全部复用，unmount/mount 均为空；注意 3 元素反转最少也需 2 次移动，零移动不可能）
```
**评分点**：
- 四组指针匹配顺序正确（头头/尾尾/旧头新尾/旧尾新头）。
- 中间乱序 Map 兜底。
- 未匹配新节点 mount、未匹配旧节点 unmount。
- 反转场景断言：unmount/mount 为空（旧节点全部复用），moves 为 3 次前插记录。
