---
title: "[A339] 最长公共子序列-LCS"
date: 2026-12-22
categories: [Python算法笔试]
tags: [Python面试, 笔试题, 27]
type: 笔试题
---

### A339 · 最长公共子序列-LCS

> 难度：★★★☆☆ | 标签：动态规划，二维DP，字符串

**问**（笔试·编程题）：给定两个字符串 `text1` 和 `text2`，返回它们的最长公共子序列长度。子序列指不改变相对顺序但可不连续的字符序列；不存在公共子序列返回 0。

**答**：设 `dp[i][j]` 为 `text1` 前 i 个字符与 `text2` 前 j 个字符的 LCS 长度。若 `text1[i-1] == text2[j-1]`，则 `dp[i][j] = dp[i-1][j-1] + 1`；否则 `dp[i][j] = max(dp[i-1][j], dp[i][j-1])`。用两行滚动数组可把空间从 O(mn) 降到 O(min(m,n))，时间 O(mn)。若要求输出具体子序列，用完整二维表反向回溯。

```python
def longest_common_subsequence(text1: str, text2: str) -> int:
    if len(text1) < len(text2):           # 让滚动数组取较短串长度
        text1, text2 = text2, text1
    m, n = len(text1), len(text2)
    prev = [0] * (n + 1)
    for i in range(1, m + 1):
        cur = [0] * (n + 1)
        ch = text1[i - 1]
        for j in range(1, n + 1):
            if ch == text2[j - 1]:
                cur[j] = prev[j - 1] + 1
            else:
                cur[j] = max(prev[j], cur[j - 1])
        prev = cur
    return prev[n]


if __name__ == "__main__":
    assert longest_common_subsequence("abcde", "ace") == 3
    assert longest_common_subsequence("abc", "abc") == 3
    assert longest_common_subsequence("abc", "def") == 0
    assert longest_common_subsequence("", "abc") == 0
    assert longest_common_subsequence("abcba", "abcbc") == 4
    print("A339 ok")
```

**追问**：1) 字符相等时为什么直接取左上角加一，不需要再比较上方和左侧？若末尾字符相等，必存在一个最优 LCS 包含这对末尾字符，长度至少等于左上最优加一，且不会比上、左方案更差。2) 字符不等时为什么取上、左最大？末尾字符不能同时匹配，最优解要么不用 `text1` 末尾，要么不用 `text2` 末尾。3) 滚动数组为什么能降到两行？`cur[j]` 只依赖上一行 `prev[j]`、`prev[j-1]` 与当前行左边 `cur[j-1]`。4) LCS 与最长公共子串的区别？子串要求连续，子序列不要求；子串转移在不等时直接归零。

## 背诵要点
- 状态 `dp[i][j]` 为两前缀的 LCS；相等取左上加一，不等取上、左较大者。
- 滚动两行空间 O(min(m,n))，时间 O(mn)。
- 易错点：子序列不要求连续；字符串长度不同时换短串省空间。

## 复盘追问
- 为什么字符相等时不用再和 `dp[i-1][j]`、`dp[i][j-1]` 取最大？（提示：相等时 `dp[i-1][j-1]+1` 至少不小于这两个值，因为后缀多一个匹配字符不会让最优变短）
- 如果题目要求最长公共子串（连续）而不是子序列，转移怎么改？（提示：相等时 `dp[i][j] = dp[i-1][j-1] + 1` 并更新全局最大值，不等时 `dp[i][j]=0`）
