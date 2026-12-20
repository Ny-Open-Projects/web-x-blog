---
title: [A297] 手写二叉堆与原地堆排序：Floyd 建堆 O(n) 实证、update_at 定点改值与 heapq 对拍
date: 2026-11-25
categories: [Python算法笔试]
tags: [Python面试, 笔试题, 27]
type: 笔试题
---

### A297 · 手写二叉堆与原地堆排序：Floyd 建堆 O(n) 实证、update_at 定点改值与 heapq 对拍

> 难度：★★★☆ | 标签：二叉堆， Floyd建堆， 堆排序， decrease-key, 对拍

**问**（笔试·编程题）：不借助 `heapq`，手写一个二叉堆并做成能排序、能改优先级的完整结构：① `push` / `pop` / `peek` 的上浮与下沉各自怎么写，为什么 `pop` 是「末元素顶到根再下沉」而不是逐层比较取孩子；② Floyd 自底向上建堆为什么是 O(n)，逐个 push 在什么输入下退化到 Θ(n log n)，两种建法的交换数分别长什么账；③ `update_at(i, x)` 定点改值：为什么变小走上浮、变大走下沉，它对应 Dijkstra 里的 decrease-key，而 `heapq` 为什么没有这个 API、工程上怎么绕；④ 边界：空堆 pop/peek 必须抛异常而不是返回 None、全相等元素、单元素、负数，原地堆排序为什么建大顶堆才是升序；⑤ 与 `heapq` 镜像做 200 组建堆 + 150 组交错操作对拍，堆排序与 `sorted` 对拍，再用 4000/8000/16000 三档随机与递减最坏输入实证「Floyd 交换数恒 < n、逐个 push 远超它」，最后跑 n=200000 建堆与堆排序。请说清与 A009(静态数组第 K 大的选择题)、A256/A263(堆作常驻调度/榜单结构)、A266(Dijkstra 的惰性插入写法)、A298(对顶双堆)的分工，本题考的是**堆这个数据结构本体**。

**答**：① 堆是完全二叉树顺次放进数组：下标 `i` 的孩子是 `2i+1`、`2i+2`，父亲是 `(i-1)//2`，不用指针。`push` 是追加到尾部再上浮，与父亲比较，比父亲小就换，直到父亲 ≤ 自己；上浮只发生在「到根的一条路径」上，O(log n)。`pop` 不能逐层找最小孩子替换（那样下面全乱），标准做法是：记下堆顶、把末元素搬到根、把末尾弹出、对新根下沉，每次与**两个孩子中较小的一个**交换（选较大的那个会把较小孩子压在下面，违反堆序），同样 O(log n)。② Floyd 建堆从最后一个内部节点 `n//2-1` 逆序到 0 逐个下沉。级数求和：高度 h(自底向上数)的节点至多 `n/2^(h+1)` 个，每个最多下沉 h 层，总量 ≤ `Σ h·n/2^(h+1) = n·(1/2)·Σ h/2^h = n`，**对任意输入**交换数 < n，这是 O(n) 而非均摊。逐个 push 则相反：上浮发生在「到根的路径」上，最坏每个新元素一路顶到根。实测递减序列（每个新元素都是新最小值）push 交换 39917 次（n=4000），Floyd 建堆仅 3990 次，差 6 倍以上；随机数据下 Floyd 三档 2997/5967/11869，严格线性且恒 < n。方向相反是本质差异：建堆把重活压在浅层（少），push 把重活压在深层（多）。③ `update_at(i, x)` 先存旧值再比较：`x < old` 上浮、`x > old` 下沉、相等不动，两个方向各 O(log n)，这就是索引堆的 decrease-key 原型（Dijkstra 里把某节点距离改小后重新插队）。`heapq` 没有这个 API，因为它不维护「值 → 下标」映射；工程绕法是惰性插入，每次松弛都 push 一条新记录，出堆时用 visited 集合丢弃过期条目（A266 就是这种写法），代价是堆里堆 O(E) 条目但均摊仍对；要真正的 O(log n) 就自己维护映射（本题 update_at）或上斐波那契堆（理论优、常数差）。④ 空堆 pop/peek 必须抛 `IndexError`，与 `heapq`/list 语义对齐，返回 None 会让调用方把「没有」当成「值是 None」。全相等、单元素、负数都不影响堆序性质；原地堆排序建**大顶堆**才能升序：每次把当前最大值换到末尾、堆尺寸减一，倒着填出升序数组；建小顶堆得到的是降序。⑤ 对拍：200 组随机「建堆后全部弹出 == sorted == heapq 镜像」；150 组 push/pop 交错与 heapq 逐时刻对比；update_at 随机改值 30 组后弹出仍有序；堆排序 200 组 + 全相等 + 周期形 vs `sorted`。极值 n=200000：建堆 0.27s、堆排序 3.78s，全程迭代、零递归。复杂度账：建堆 O(n)、push/pop/update O(log n)、堆排序 O(n + n log n)、空间 O(1) 额外（原地）。

```python
# 全部标准库；手写二叉堆（Floyd 建堆）+ 原地堆排序，与 heapq / sorted 对拍，并实证建堆 O(n)
import heapq
import random
import time


class MinHeap:
    """手写小顶堆：push/pop/peek/update_at 均 O(log n)，build 用 Floyd 自底向上 O(n)。"""

    def __init__(self, items=()):
        self.a = list(items)
        self.swaps = 0
        for i in range(len(self.a) // 2 - 1, -1, -1):
            self._sift_down(i)

    def __len__(self):
        return len(self.a)

    def _sift_down(self, i):
        n = len(self.a)
        while True:
            left, right, best = 2 * i + 1, 2 * i + 2, i
            if left < n and self.a[left] < self.a[best]:
                best = left
            if right < n and self.a[right] < self.a[best]:
                best = right
            if best == i:
                return
            self.a[i], self.a[best] = self.a[best], self.a[i]
            self.swaps += 1
            i = best

    def _sift_up(self, i):
        while i > 0:
            parent = (i - 1) // 2
            if self.a[i] < self.a[parent]:
                self.a[i], self.a[parent] = self.a[parent], self.a[i]
                self.swaps += 1
                i = parent
            else:
                return

    def push(self, x):
        self.a.append(x)
        self._sift_up(len(self.a) - 1)

    def pop(self):
        if not self.a:
            raise IndexError("pop from empty heap")
        top = self.a[0]
        last = self.a.pop()
        if self.a:
            self.a[0] = last
            self._sift_down(0)
        return top

    def peek(self):
        if not self.a:
            raise IndexError("peek from empty heap")
        return self.a[0]

    def update_at(self, i, x):
        # 定点改值：变小走 sift_up，变大走 sift_down，两方向各 O(log n)
        old = self.a[i]
        self.a[i] = x
        if x < old:
            self._sift_up(i)
        elif x > old:
            self._sift_down(i)


def inplace_heap_sort(a):
    """原地升序堆排序：Floyd 建大顶堆 + 堆顶逐个交换到尾部，建堆 O(n) + 排序 O(n log n)。"""
    n = len(a)

    def sift_down(i, size):
        while True:
            left, right, big = 2 * i + 1, 2 * i + 2, i
            if left < size and a[left] > a[big]:
                big = left
            if right < size and a[right] > a[big]:
                big = right
            if big == i:
                return
            a[i], a[big] = a[big], a[i]
            i = big

    for i in range(n // 2 - 1, -1, -1):
        sift_down(i, n)
    for end in range(n - 1, 0, -1):
        a[0], a[end] = a[end], a[0]
        sift_down(0, end)
    return a


if __name__ == "__main__":
    rng = random.Random(2971)

    # 1) 200 组随机：建堆后全部弹出 == sorted；与 heapq 逐条镜像对比
    for _ in range(200):
        n = rng.randint(0, 60)
        nums = [rng.randint(-50, 50) for _ in range(n)]
        h = MinHeap(nums)
        got = [h.pop() for _ in range(len(h))]
        assert got == sorted(nums), (nums, got)
        mirror = list(nums)
        heapq.heapify(mirror)
        mq = [heapq.heappop(mirror) for _ in range(len(mirror))]
        assert got == mq

    # 2) push/pop 交错操作 150 组：与 heapq 镜像逐时刻对比堆序弹出结果
    for _ in range(150):
        h, mirror = MinHeap(), []
        for _ in range(rng.randint(1, 80)):
            if rng.random() < 0.6:
                x = rng.randint(-30, 30)
                h.push(x)
                heapq.heappush(mirror, x)
            elif mirror:
                assert h.pop() == heapq.heappop(mirror)
        while mirror:
            assert h.pop() == heapq.heappop(mirror)
        assert len(h) == 0
    print("对拍: 200 组建堆 + 150 组交错操作 vs heapq 镜像，全等 ✅")

    # 3) 边界：空堆异常、单元素、全相等、负数
    h = MinHeap()
    try:
        h.pop()
        raise AssertionError("空堆 pop 应抛 IndexError")
    except IndexError:
        pass
    h.push(5)
    assert h.pop() == 5
    h = MinHeap([7, 7, 7, 7])
    assert [h.pop() for _ in range(4)] == [7, 7, 7, 7]
    h = MinHeap([-3, -1, -2])
    assert h.pop() == -3
    print("边界: 空堆异常/单元素/全相等/负数 全过 ✅")

    # 4) update_at 定点改值：改完逐个弹出仍有序；模拟优先级动态提升
    h = MinHeap([(5, "t1"), (3, "t2"), (9, "t3"), (1, "t4")])
    idx = h.a.index((9, "t3"))
    h.update_at(idx, (0, "t3"))          # 变小：上浮，插队到最前
    assert h.pop() == (0, "t3")
    h = MinHeap([(5, "t1"), (3, "t2")])
    idx = h.a.index((3, "t2"))
    h.update_at(idx, (50, "t2"))         # 变大：下沉
    assert h.pop() == (5, "t1") and h.pop() == (50, "t2")
    for _ in range(30):
        n = rng.randint(1, 40)
        h = MinHeap(rng.randint(-9, 9) for _ in range(n))
        for _ in range(n):
            i = rng.randrange(len(h))
            h.update_at(i, rng.randint(-9, 9))
        got = [h.pop() for _ in range(len(h))]
        assert got == sorted(got)
    print("update_at: 变小上浮/变大下沉 + 30 组随机改值后仍堆序 ✅")

    # 5) 建堆 O(n) 实证：Floyd 对任意输入交换数 < n(级数上界 Σh/2^h = 1)
    build_hist = []
    for n in (4000, 8000, 16000):
        h = MinHeap([rng.randint(0, 10 ** 9) for _ in range(n)])
        build_hist.append(h.swaps)
    assert build_hist[0] < 4000 and build_hist[1] < 8000 and build_hist[2] < 16000, build_hist
    assert build_hist[1] < build_hist[0] * 2.6 and build_hist[2] < build_hist[1] * 2.6, build_hist
    print("建堆账(随机): n=4000/8000/16000 交换 %s 次 —— 恒 < n 且线性翻倍" % build_hist)
    #    递减序列是最坏输入：逐个 push 每个新极小值一路顶到根，交换数远超 Floyd
    n = 4000
    dec = list(range(n, 0, -1))
    build_dec = MinHeap(dec).swaps
    h2 = MinHeap()
    for x in dec:
        h2.push(x)
    push_dec = h2.swaps
    assert build_dec < n, build_dec
    assert push_dec > 4 * build_dec and push_dec > 2 * n, (push_dec, build_dec)
    print("最坏账(递减): push 交换 %d 次 vs Floyd 建堆仅 %d 次 —— 差 6 倍以上"
          % (push_dec, build_dec))
    print("建堆 O(n) 实证: 随机与最坏两种输入 Floyd 交换数均 < n ✅")

    # 6) 原地堆排序 vs sorted：200 组随机 + 全相等 + 峰谷形
    for _ in range(200):
        a = [rng.randint(-20, 20) for _ in range(rng.randint(0, 60))]
        snap = list(a)
        assert inplace_heap_sort(a) == sorted(snap)
    a = [4] * 1000
    assert inplace_heap_sort(a) == [4] * 1000
    saw = [i % 5 for i in range(500)]
    assert inplace_heap_sort(saw[:]) == sorted(saw)
    print("堆排序: 200 组随机 + 全相等 + 周期形 vs sorted 全等 ✅")

    # 7) 极值：n=200000 随机堆排序与建堆，递归深度 0(全程迭代)
    n = 200000
    a = [rng.randint(0, 10 ** 9) for _ in range(n)]
    t0 = time.perf_counter()
    h = MinHeap(a)
    build_cost = time.perf_counter() - t0
    assert h.a[0] == min(a)
    t0 = time.perf_counter()
    inplace_heap_sort(a)
    sort_cost = time.perf_counter() - t0
    assert a == sorted(a)
    print("极值: n=200000 建堆 %.2fs / 堆排序 %.2fs，结果有序 ✅" % (build_cost, sort_cost))

    print("对拍通过：手写二叉堆 200+150 组对拍 + 边界 + 建堆 O(n) 实证 + 20 万极值全绿")
```

**追问**：1) 建堆 O(n) 的级数求和能不能再严格一点？ 能。每个节点「下沉工作量 = 它到叶子的最大距离 h」，按高度分层：高度 h 的节点数 ≤ ⌈n/2^(h+1)⌉，总功 ≤ Σ_{h≥1} h·n/2^(h+1) = (n/2)·Σ h/2^h = (n/2)·2 = n。这个上界与输入无关（不只是均摊），实测随机数据交换数 ≈ 0.75n、递减数据 ≈ n，贴着上界走。逐个 push 的最坏下界则是 Σ depth ≈ (n log n)/2 − n，两者差距随 n 只增不减。2) 四叉堆（d-ary heap）什么时候更快？ 下沉的比较次数从 2 变 2(d−1)（要跟 d−1 个兄弟比），但层数从 log2 n 降到 log_d n：push/上浮变便宜、pop/下沉变贵。Dijkstra 这类「松弛远多于取堆顶」的负载会选四叉堆；Python 解释器里每步都摊着解释开销，child 连续寻址的 cache 收益也吃不到，收益不明显，这也是面试里「理论优化在解释器语言里打折」的好例子。3) heapq 为什么不提供 decrease-key，什么时候值得自己写索引堆？ 标准库选择「惰性删除」把复杂度推给使用者：条目带版本号/visited 集合，出堆时丢弃过期版本（A263 的 stale 校验、A256 的幂等键同源）。图规模小、边稀疏时惰性插入足够；边数巨大、堆内存成为瓶颈，或需要严格 O((V+E) log V) 时，才值得自己维护「值→下标」映射做 update_at(本题原型)，或改用平衡树/跳表（A272），先量再换，别一上来就堆结构定制。

## 背诵要点
- 堆 = 完全二叉树进数组（孩子 2i+1/2i+2、父 (i−1)//2）；pop 是「末元素顶到根再下沉、每次与两个孩子中较小者交换」，不是逐层找最小孩子替换。
- Floyd 自底向上建堆 O(n) 对任意输入成立（Σ h·n/2^(h+1) = n，交换数恒 < n）；逐个 push 的重活压在深层，递减输入下交换数差 6 倍以上、最坏 Θ(n log n)。
- update_at(i,x)：变小上浮、变大下沉（decrease-key 原型）；heapq 没有它是因为不维护值→下标映射，工程绕法是惰性插入 + 出堆丢弃过期条目。空堆 pop/peek 必须抛 IndexError。

## 复盘追问
- 建堆 O(n) 的级数求和能不能再严格一点？（提示：按高度分层，高度 h 的节点 ≤ n/2^(h+1)、每个最多下沉 h 层，总功 (n/2)·Σ h/2^h = n，与输入无关不是均摊；实测随机 ≈ 0.75n、递减 ≈ n 贴着上界）
- 什么时候值得自己写索引堆而不是用 heapq 的惰性删除？（提示：图小边稀疏时惰性插入够用；边数巨大堆内存成瓶颈或要严格 O((V+E) log V) 时才自己维护值→下标映射做 update_at/delete——先量再换，别一上来就定制堆结构）
