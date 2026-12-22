---
title: "[A328] 腐烂的橘子-多源BFS"
date: 2026-12-22
categories: [Python算法笔试]
tags: [Python面试, 笔试题, 27]
type: 笔试题
---

### A328 · 腐烂的橘子-多源BFS

> 难度：★★★☆☆ | 标签：图，BFS，多源广度优先，网格

**问**（笔试·编程题）：在 `m×n` 网格中，0 表示空格、1 表示新鲜橘子、2 表示腐烂橘子。每分钟，腐烂橘子会使其上下左右相邻的新鲜橘子腐烂。求所有橘子腐烂所需最少分钟数；若无法使所有橘子腐烂返回 -1。

**答**：把初始所有腐烂橘子同时入队作为多源 BFS 的第 0 层，并统计新鲜橘子数 `fresh`。每轮处理当前队列一整层，把四邻域中新鲜橘子变成腐烂、`fresh` 减一并入队。若 `fresh` 最终为 0，轮数就是最少分钟数；若队列空了仍有新鲜橘子，说明被空格或边界隔离，返回 -1。每个格子至多入队一次，时间 O(mn)、空间 O(mn)。

```python
from collections import deque


def oranges_rotting(grid: list[list[int]]) -> int:
    rows = len(grid)
    cols = len(grid[0]) if rows else 0
    queue: deque[tuple[int, int]] = deque()
    fresh = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == 2:
                queue.append((r, c))
            elif grid[r][c] == 1:
                fresh += 1
    minutes = 0
    directions = ((1, 0), (-1, 0), (0, 1), (0, -1))
    while queue and fresh > 0:
        for _ in range(len(queue)):      # 当前这一层所有腐烂源同时扩散
            r, c = queue.popleft()
            for dr, dc in directions:
                nr, nc = r + dr, c + dc
                if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 1:
                    grid[nr][nc] = 2
                    fresh -= 1
                    queue.append((nr, nc))
        minutes += 1
    return -1 if fresh > 0 else minutes


if __name__ == "__main__":
    assert oranges_rotting([[2, 1, 1], [1, 1, 0], [0, 1, 1]]) == 4
    assert oranges_rotting([[2, 1, 1], [0, 1, 1], [1, 0, 1]]) == -1
    assert oranges_rotting([[0, 2]]) == 0
    assert oranges_rotting([[1]]) == -1
    assert oranges_rotting([[1, 2]]) == 1
    assert oranges_rotting([[2, 2, 1]]) == 1
    print("A328 ok")
```

**追问**：1) 为什么多源 BFS 能求最短时间？所有腐烂源同时扩散，按层遍历等价于从每个新鲜橘子到最近初始腐烂源的最短距离，取最大值。2) 为什么每轮用 `range(len(queue))`？固定本轮层边界，新入队的下一层节点不在本轮处理，保证分钟数准确。3) `grid` 被修改可以吗？若题目不允许修改原数组，需要额外维护访问状态或复制一份网格。4) 全是新鲜橘子没有腐烂源会怎样？队列为空且 `fresh>0`，循环不执行，返回 -1，正确。

## 背诵要点
- 多源 BFS：先把所有 2 入队并统计 `fresh`，逐层扩散，1 变 2 时 `fresh--`。
- 每层结束 `minutes += 1`；最后 `fresh==0` 返回 `minutes`，否则 -1。
- 时间 O(mn)、空间 O(mn)；关键是同时入队与按层循环。

## 复盘追问
- 为什么不能只从某一个腐烂橘子开始单源 BFS？（提示：多个腐烂源是并行扩散的，单源会算出较远源的距离，比真实全腐烂时间偏大；多源同时入队等价于加了一个超级源点）
- 如果新鲜橘子被 0 或边界完全围住，算法在哪一步发现？（提示：BFS 队列最终清空，但 `fresh` 仍大于 0，外层循环退出后检查 `fresh > 0` 返回 -1）
