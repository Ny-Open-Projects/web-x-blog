---
title: "[A329] 单词搜索-网格DFS回溯"
date: 2026-12-22
categories: [Python算法笔试]
tags: [Python面试, 笔试题, 27]
type: 笔试题
---

### A329 · 单词搜索-网格DFS回溯

> 难度：★★★☆☆ | 标签：网格，DFS，回溯，字符串

**问**（笔试·编程题）：给定 `m×n` 字符网格 `board` 和字符串 `word`，判断 `word` 是否存在于网格中，单词必须按上下左右相邻格拼接，同一格不能重复使用。

**答**：遍历每个格子作为起点，DFS 匹配 `word[k]`：当前格字符等于 `word[k]` 时，先把它暂改为哨兵（如 `#`）表示本轮已使用，再向四个方向尝试匹配 `k+1`，返回前恢复原字符。若 `k == len(word)` 返回真。回溯的「标记与恢复」保证同一个格子不重复用，也不影响其他路径尝试。时间 O(mn·4^L)，L 为单词长度，空间 O(L)。

```python
def exist(board: list[list[str]], word: str) -> bool:
    rows = len(board)
    cols = len(board[0]) if rows else 0
    if not word:
        return True

    def dfs(r: int, c: int, k: int) -> bool:
        if k == len(word):
            return True
        if not (0 <= r < rows and 0 <= c < cols) or board[r][c] != word[k]:
            return False
        saved = board[r][c]
        board[r][c] = "#"                # 本轮已访问标记
        found = (
            dfs(r + 1, c, k + 1) or dfs(r - 1, c, k + 1)
            or dfs(r, c + 1, k + 1) or dfs(r, c - 1, k + 1)
        )
        board[r][c] = saved              # 回溯恢复，供其他路径复用
        return found

    for r in range(rows):
        for c in range(cols):
            if dfs(r, c, 0):
                return True
    return False


if __name__ == "__main__":
    board = [
        ["A", "B", "C", "E"],
        ["S", "F", "C", "S"],
        ["A", "D", "E", "E"],
    ]
    assert exist(board, "ABCCED") is True
    assert exist(board, "SEE") is True
    assert exist(board, "ABCB") is False
    assert exist([["A"]], "A") is True
    assert exist([["A"]], "AA") is False
    assert exist([], "A") is False
    assert exist(board, "") is True
    print("A329 ok")
```

**追问**：1) 为什么用 `#` 原地标记而不是额外 visited 数组？省空间且回溯恢复简单；但要求网格字符不可能是 `#`，或用额外集合更通用。2) 为什么返回前必须恢复原字符？同一格子可能被后续其他起点的搜索复用，不恢复会污染全局状态导致漏解。3) 时间复杂度为什么是指数级？每个位置有最多 4 个方向，最坏路径搜索树分支 4^L；网格不大或 L 不大时可行，可用词频或首字符剪枝。4) 如果要求返回所有路径或坐标？把 `found` 改成路径收集，找到时不提前 return，并在叶子处记录路径。

## 背诵要点
- 枚举起点，DFS 逐字符匹配四邻域；进入前原地标记、返回前恢复。
- 匹配完最后一个字符即成功；越界或字符不等立即返回假。
- 时间 O(mn·4^L)、空间 O(L)；空串约定返回真。

## 复盘追问
- 为什么同一个格子不能重复使用，算法靠什么保证？（提示：进入当前格后把它改成不会匹配任何字母的哨兵，递归期间邻居尝试回到这里会直接因字符不等而失败，回溯后再恢复）
- 如果忘记回溯恢复 `board[r][c]`，会出现什么错误？（提示：第一次搜索失败后格子仍为哨兵，后续其他起点/路径再也不能经过该格，可能把存在的答案误判为不存在）
