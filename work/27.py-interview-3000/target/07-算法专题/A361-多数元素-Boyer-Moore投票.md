---
title: "[A361] 多数元素-Boyer-Moore投票"
date: 2026-12-22
categories: [Python算法笔试]
tags: [Python面试, 笔试题, 27]
type: 笔试题
---

### A361 · 多数元素-Boyer-Moore投票

> 难度：★★☆☆☆ | 标签：数组，贪心，摩尔投票

**问**（笔试·编程题）：给定大小为 n 的数组 `nums`，返回其中的多数元素（出现次数大于 `n/2` 的元素）。假设数组非空且多数元素一定存在。要求 O(n) 时间、O(1) 空间。

**答**：Boyer-Moore 投票算法：维护候选值 `candidate` 和计数器 `count`。遍历每个元素 x：若 `count == 0`，把 `candidate` 换成 x 并令 `count = 1`；否则若 x 等于 `candidate` 则 `count += 1`，否则 `count -= 1`。不同元素两两抵消后，多数元素出现次数超过一半，一定不会被抵消完，最后留下的一定是多数元素。时间 O(n)、空间 O(1)。若题目不保证多数元素存在，需再遍历一次计数校验。

```python
def majority_element(nums: list[int]) -> int:
    candidate = nums[0]
    count = 0
    for x in nums:
        if count == 0:
            candidate = x
            count = 1
        elif x == candidate:
            count += 1
        else:
            count -= 1
    return candidate


if __name__ == "__main__":
    assert majority_element([3, 2, 3]) == 3
    assert majority_element([2, 2, 1, 1, 1, 2, 2]) == 2
    assert majority_element([1]) == 1
    assert majority_element([6, 5, 5]) == 5
    assert majority_element([1, 1, 2]) == 1
    print("A361 ok")
```

**追问**：1) 为什么多数元素一定留到最后？多数元素数量严格大于其他元素总数，每遇到一个不同元素消耗一个多数元素，最多被消耗 `n-m` 个，还剩至少 `m-(n-m)>0` 个。2) 如果不保证多数元素存在怎么办？最后得到的候选人需要再遍历一次统计出现次数，确认是否大于 n/2。3) 和哈希表计数比优缺点？哈希 O(n) 时间但 O(n) 空间；投票法 O(1) 空间且一趟，优势是常数小。4) 如果要求所有出现超过 n/3 的元素？用扩展的投票法维护两个候选与计数，再校验。

## 背诵要点
- 候选与计数器：`count==0` 换候选；相同加一、不同减一，最后候选即多数元素。
- 原理：不同元素两两抵消，超过半数的元素不会耗尽；时间 O(n)、空间 O(1)。
- 不保证存在时需二次遍历校验。

## 复盘追问
- 为什么「不同就抵消」不会把真正的多数元素消掉？（提示：设多数元素 m 个，其他共 n-m 个且 m>n/2，其他每个最多抵消一个多数元素，m-(n-m)=2m-n>0，因此一定剩余）
- 如果输入是 `[1,2,3]` 没有多数元素，算法会返回什么，怎么发现？（提示：候选可能停在 2 或 3，count 未必为 0；必须二次遍历统计 2 的次数，不满足 >n/2 即判定不存在）
