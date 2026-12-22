---
title: "[A333] 网络延迟时间-Dijkstra堆优化"
date: 2026-12-22
categories: [Python算法笔试]
tags: [Python面试, 笔试题, 27]
type: 笔试题
---

### A333 · 网络延迟时间-Dijkstra堆优化

> 难度：★★★☆☆ | 标签：图，最短路径，Dijkstra，堆

**问**（笔试·编程题）：有 n 个网络节点，边 `times[i] = (u, v, w)` 表示信号从 u 到 v 耗时 w 的有向边。从节点 k 发出信号，求使所有 n 个节点都收到信号的最少时间；无法到达全部节点返回 -1。例如 `times=[[2,1,1],[2,3,1],[3,4,1]]`、n=4、k=2 返回 2。

**答**：单源最短路径，边权非负，用 Dijkstra。邻接表存有向边，距离数组初始化为无穷，`dist[k]=0`。小根堆存 `(距离, 节点)`，每次弹出当前未确定的最小距离，若与 `dist[u]` 不符说明是过期堆项跳过；对出边做松弛，找到更短就更新并入堆。堆优化时间 O((V+E) log V)、空间 O(V+E)。当图含负权边时 Dijkstra 失效，需 Bellman-Ford 或 SPFA（最坏可能超时）。

```python
import heapq


def network_delay_time(times: list[list[int]], n: int, k: int) -> int:
    graph: list[list[tuple[int, int]]] = [[] for _ in range(n + 1)]
    for u, v, w in times:
        graph[u].append((v, w))
    inf = float("inf")
    dist = [inf] * (n + 1)
    dist[k] = 0
    heap: list[tuple[int, int]] = [(0, k)]
    while heap:
        d, u = heapq.heappop(heap)
        if d != dist[u]:                 # 过期堆项直接丢弃
            continue
        for v, w in graph[u]:
            nd = d + w
            if nd < dist[v]:
                dist[v] = nd
                heapq.heappush(heap, (nd, v))
    answer = max(dist[1:])
    return -1 if answer == inf else int(answer)


if __name__ == "__main__":
    assert network_delay_time([[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2) == 2
    assert network_delay_time([[1, 2, 1]], 2, 1) == 1
    assert network_delay_time([[1, 2, 1]], 2, 2) == -1
    assert network_delay_time([], 1, 1) == 0
    assert network_delay_time([[1, 2, 1], [2, 3, 1]], 4, 1) == -1
    assert network_delay_time([[1, 2, 1], [2, 3, 1], [3, 1, 1]], 3, 1) == 2
    print("A333 ok")
```

**追问**：1) 为什么用堆而不是每轮线性找最小值？线性找 O(V²)，堆优化适合稀疏图，降到 O((V+E) log V)。2) 为什么判断 `d != dist[u]`？一个节点可能多次被更新距离后重复入堆，弹出旧值时以最新距离为准，否则会用过期值做无意义松弛。3) Dijkstra 为什么不能处理负权边？它贪心假设已经弹出的节点距离不能再被缩短，负权边可能让后来的路径更短，导致结果错误。4) 如果要求返回具体路径？维护 `prev[v] = u` 松弛时更新，最后从目标回溯。

## 背诵要点
- 非负权单源最短路用 Dijkstra：邻接表 + 小根堆，`dist[k]=0`。
- 弹出 `(d,u)` 后若 `d != dist[u]` 跳过；松弛 `nd = d + w` 更短则更新入堆。
- 答案 `max(dist[1:])`，有不可达节点返回 -1；时间 O((V+E) log V)。

## 复盘追问
- 堆中为什么会出现一个节点的多个不同距离？跳过过期项为什么是安全的？（提示：每次松弛到更短路径都会把新距离压堆，旧距离仍在堆里；堆按距离小到大弹出，弹出到某节点时它的当前 `dist` 已小于旧值，旧项不能再影响结果）
- 如果硬用 Dijkstra 跑含负权边的图会出什么错？（提示：弹出的节点可能被后续负边路径进一步缩短，但算法已经把它当最终值去松弛别人，最终距离偏大；需要 Bellman-Ford 多轮松弛）
