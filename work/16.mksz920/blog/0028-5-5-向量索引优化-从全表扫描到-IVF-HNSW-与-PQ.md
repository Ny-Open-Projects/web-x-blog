---
disableNunjucks: true
title: "向量索引优化：从全表扫描到 IVF、HNSW 与 PQ"
date: 2026-11-22 09:54:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 向量索引优化：从全表扫描到 IVF、HNSW 与 PQ

5-3 的压测实验留下了一个悬而未决的问题：暴力扫描的延迟随数据量线性增长，千万级知识库靠全表扫描不可行。这篇就来解开这个问题：**索引**。它是向量数据库中最核心、也最能体现「性能为王」的技术：图书馆靠「书架—层—格」的编号让你不用翻遍全书库找一本书，向量索引靠聪明的数据结构让检索不用算完所有向量。下面讲透三类主流索引（IVF 倒排索引、HNSW 分层图索引、PQ 乘积量化），并用两套实测（自写 mini-IVF 程序 + pgvector 十万行数据建索引）让你亲眼看到加速效果与近似性代价。

## 复盘向量检索：Flat 其实是全表扫描

索引，简单说就是**用于快速检索和定位数据的方法**。先复盘一下向量检索的完整过程：给定一个查询向量 query 和一个向量集合 base，检索就是拿 query 依次和 base 里的每个向量计算相似度，得到相似度 1、相似度 2……直到相似度 n，然后排序，提取前 K 个向量，完成一次 Top-K 检索。

这个过程在向量数据库里被称为 **Flat 索引**：但它实际上是全表扫描，严格说不算索引。它的耗时集中在相似度计算和排序上。如果向量集合数量比较小，或者可以用 GPU 这类并行设备计算相似度，全表扫描也能满足大部分需求，这正是 5-2 里 pgvector 无索引时干的事。

## 近似最近邻：用一点点精度换巨大速度

数据量上来之后，就要换思路了。**近似近邻搜索算法（ANN，Approximate Nearest Neighbor）**通过启发式方法或特殊的数据结构减少计算量、加快搜索速度，但**不能保证百分之百的搜索精确性**。ANN 在大规模数据集和高维空间搜索问题上应用广泛。下面三种技术都是 ANN 家族成员。

## IVF：先找书架，再找书

**IVF（倒排文件索引，Inverted File Index）**是基于划分的方法：把数据集划分成若干小块，用这些块作为索引来加快搜索效率。

构建过程分两步。第一步用 **K-means 聚类算法**把向量集合划分成 K 块，并计算每块内数据的均值作为**块中心**：就像图书馆里「哪本书在哪个书架」的书架编号，块中心就是整个索引的骨架。顺便展开一下 K-means：它通过迭代不断调整分块，目标是**块内差异尽可能小、块与块之间差异尽可能大**，是 IVF 构建过程中非常关键的一步。

有了索引，检索变成两段式：

```mermaid
flowchart TD
    A[查询向量 query] --> B[粗筛 与 K 个块中心算相似度]
    B --> C[选出最近的 nprobe 个块]
    C --> D[细筛 在块内做小范围全表扫描]
    D --> E[块内排序取 Top-K]
    E --> F[检索完成]
```

先粗筛：query 只和几百到几千个块中心算相似度，快速定位最近的块；再细筛：只在这个块内做小范围全表扫描。计算量的量级变化非常直观：**一千万条向量分成一千块，每块约一万条，全表扫描要算一千万次，IVF 只要算一千次（找块）加一万次（块内）共一万一千次**，少了三个数量级。

粗筛也可能出错：如果块的划分不够精确，真正最接近的向量恰好在「次近」的块里，就会被漏掉，这就是为什么 IVF 是「近似」算法。补救办法也直接：**粗筛时不只选一个块中心，而是选多个块**，扩大检索范围来提高精确度。

这不是空话，直接动手验证。下面这段纯标准库程序手工实现了一个 mini-IVF（自写 K-means 聚类 + 倒排检索），在 600 条 8 维合成向量（固定种子生成，模拟数据）上对比 Flat 与 IVF 的计算量和召回率（召回率以 Flat 的精确 Top-5 为基准）：

```python
# -*- coding: utf-8 -*-
"""Mini-IVF：手写 K-means 构建 IVF 索引，对比 Flat 与 IVF 的
计算代价与召回率（以 Flat 精确结果为基准）。
数据为固定种子生成的 8 维合成向量（模拟数据，可复现）。
"""
import math
import random

DIM = 8
N = 600          # 向量条数
K = 6            # IVF 分块数
TOP_K = 5
N_QUERIES = 20
SEED = 42


def make_vectors(n, dim, seed):
    rng = random.Random(seed)
    vecs = []
    for _ in range(n):
        v = [rng.uniform(-1.0, 1.0) for _ in range(dim)]
        norm = math.sqrt(sum(x * x for x in v))
        vecs.append([x / norm for x in v])
    return vecs


def sq_l2(a, b):
    return sum((x - y) ** 2 for x, y in zip(a, b))


def kmeans(vecs, k, iters, seed):
    """极简 K-means：迭代分配 + 更新中心，返回 (centers, assignment, sizes)。"""
    rng = random.Random(seed)
    centers = [list(vecs[i]) for i in rng.sample(range(len(vecs)), k)]
    assign = [0] * len(vecs)
    for _ in range(iters):
        changed = False
        for i, v in enumerate(vecs):
            best, best_d = 0, float("inf")
            for c, ctr in enumerate(centers):
                d = sq_l2(v, ctr)
                if d < best_d:
                    best, best_d = c, d
            if assign[i] != best:
                assign[i] = best
                changed = True
        for c in range(k):
            members = [vecs[i] for i in range(len(vecs)) if assign[i] == c]
            if members:
                dim = len(members[0])
                centers[c] = [sum(m[j] for m in members) / len(members) for j in range(dim)]
        if not changed:
            break
    sizes = [assign.count(c) for c in range(k)]
    return centers, assign, sizes


def search_flat(query, vecs, top_k):
    """全表扫描：返回 (top-k 下标, 距离计算次数)。"""
    scored = []
    ops = 0
    for i, v in enumerate(vecs):
        scored.append((sq_l2(query, v), i))
        ops += 1
    scored.sort()
    return [i for _, i in scored[:top_k]], ops


def search_ivf(query, centers, vecs, assign, nprobe, top_k):
    """IVF 检索：先比 nprobe 个块中心，再只扫命中块内的向量。"""
    ops = 0
    block_scores = []
    for c, ctr in enumerate(centers):
        block_scores.append((sq_l2(query, ctr), c))
        ops += 1
    block_scores.sort()
    probed = [c for _, c in block_scores[:nprobe]]
    scored = []
    for i, v in enumerate(vecs):
        if assign[i] in probed:
            scored.append((sq_l2(query, v), i))
            ops += 1
    scored.sort()
    return [i for _, i in scored[:top_k]], ops


if __name__ == "__main__":
    vecs = make_vectors(N, DIM, SEED)
    centers, assign, sizes = kmeans(vecs, K, iters=20, seed=SEED + 1)
    print("collection={} dim={} blocks={} block sizes={} (sum={})".format(
        N, DIM, K, sizes, sum(sizes)))
    rng = random.Random(SEED + 2)
    queries = []
    for _ in range(N_QUERIES):
        q = [rng.uniform(-1.0, 1.0) for _ in range(DIM)]
        norm = math.sqrt(sum(x * x for x in q))
        queries.append([x / norm for x in q])

    print("top-{} comparison over {} queries:".format(TOP_K, N_QUERIES))
    total_flat_ops = 0
    flat_topk_sets = []
    for q in queries:
        ids, ops = search_flat(q, vecs, TOP_K)
        total_flat_ops += ops
        flat_topk_sets.append(set(ids))
    print("flat      avg ops={:.1f}  recall=100.0%".format(total_flat_ops / N_QUERIES))
    for nprobe in (1, 2, 3):
        total_ops = 0
        recall_sum = 0.0
        for qi, q in enumerate(queries):
            ids, ops = search_ivf(q, centers, vecs, assign, nprobe, TOP_K)
            total_ops += ops
            recall_sum += len(set(ids) & flat_topk_sets[qi]) / float(TOP_K)
        print("ivf(n={})  avg ops={:.1f}  recall={:.1f}%".format(
            nprobe, total_ops / N_QUERIES, recall_sum / N_QUERIES * 100.0))
```

本机 Python 3.7.4 实测输出：

```text
collection=600 dim=8 blocks=6 block sizes=[99, 107, 100, 108, 99, 87] (sum=600)
top-5 comparison over 20 queries:
flat      avg ops=600.0  recall=100.0%
ivf(n=1)  avg ops=106.0  recall=73.0%
ivf(n=2)  avg ops=205.3  recall=88.0%
ivf(n=3)  avg ops=304.4  recall=97.0%
```

三个结论直接从数据里跳出来：**其一**，600 条全表扫描要算 600 次，IVF 只探 1 个块时平均只需 106 次（找 6 个块中心 + 扫块内约 100 条），计算量降了约 5.7 倍，而且数据量越大这个差距越夸张；**其二**，代价是召回率从 100% 掉到 73%，这就是「近似」二字的含义；**其三**，粗筛从 1 个块扩大到 3 个块（nprobe=3），召回率回升到 97%，而计算量仍只有全表的一半，课文里「多选几个块中心提高精确度」的说法被完整复现。

## HNSW：分层小世界图

**HNSW（分层可导航小世界图，Hierarchical Navigable Small World）**是基于图的近似近邻算法，也是 Chroma 这类向量数据库的默认索引。它的思路同样是从粗到细，但载体从「块」换成了「分层图」。

构建分四步：

1. **分层**：把整个图索引分成若干层（例如三层）。
2. **确定每层数量**：从低往高符合**指数衰减**分布：假设集合有一万个向量，第 0 层（最底层）包含全部一万个数据，往上逐级递减，比如第一层只有两百八十个、第二层只有七个。这样设计的原因是检索从最上层开始，上层点越少，越快定位到一个粗的范围。
3. **划分数据**：第 0 层放全部数据，再从中随机抽取一部分放到第一层，以此类推逐层抽样。
4. **建图**：在每一层中，为每个数据点找到它最近的 K 个邻居，构建 K 近邻图。

检索则是从上往下逐层贪心搜索：

```mermaid
flowchart TD
    L2[L2 顶层 约 7 个点] --> |随机切入点 在 K 邻居中找最近点 直到切入点不再变化| L1[L1 中层 约 280 个点]
    L1 --> |以上一层最近点为起点 继续贪心搜索| L0[L0 底层 全部 1 万个点]
    L0 --> R[在第 0 层找到最近邻 检索完成]
```

在最高层随机选一个切入点，在它的 K 个邻居里找与 query 最接近的点并移动切入点，重复到切入点不再变化，就得到这一层的局部最近点；然后以此为起点进入下一层重复同样的过程，直到在第 0 层找到最近邻。HNSW 非常高效，能支持千万级检索；缺点是**比较吃内存**：这就引出了第三种技术。

## PQ：用 int8 代替 float 的量化压缩

**PQ（乘积量化，Product Quantization）**针对的是内存问题。向量维度高且每个元素都是浮点数（32 位或 64 位），一个大的向量数据库光数据和索引就要占大量内存。PQ 的思路是：**用 8 位整型代替浮点型来构建索引**，实现高达 **97% 的内存节省**，最近邻搜索速度提高 **5.5 倍**。

构建分三步：

1. **切块**：把每个向量切分成 m 个子向量，原来 n 条向量就变成 n×m 个子向量。
2. **聚类**：对所有子向量做 K-means，聚成 **256 块**：这个数字有讲究：256 个块中心的序号是 0 到 255，恰好是一个 uint8 的取值范围。
3. **替换**：每个子向量用它所属块的序号 ID 表示，于是原始向量从「512 维浮点型」变成「m 维 0-255 的整型」（例如 m=8 就是 8 维 uint8），内存大幅压缩。

检索时对称操作：把 query 也切成 m 个子向量，分别找到最近的块中心，用块 ID 重新表示 query，再在这个整型索引里检索最近的数据。整型不仅省内存，计算速度也更快。

## 实测：给 pgvector 建一个 IVFFLAT 索引

在 PostgreSQL 16.16 + pgvector 0.8.7 的一次性容器里，我们插入 10 万条随机生成的 4 维模拟向量（`random()` 生成，模拟数据），然后对比建索引前后同一查询的执行计划与耗时（每行一个模拟向量，无真实语义，仅用于性能对比）：

```sql
-- 生成 10 万条 4 维随机向量
CREATE TABLE big_docs (id serial PRIMARY KEY, content text, embedding vector(4) NOT NULL);
INSERT INTO big_docs (content, embedding)
SELECT 'synthetic doc ' || g,
       ('[' || random()::text || ',' || random()::text || ',' || random()::text || ',' || random()::text || ']')::vector
FROM generate_series(1, 100000) AS g;

-- 未建索引：余弦查询
EXPLAIN ANALYZE
SELECT id, content FROM big_docs
ORDER BY embedding <=> '[0.5, 0.5, 0.5, 0.5]'
LIMIT 5;

-- 建 IVFFLAT 索引（lists = 100，即 100 个块）
CREATE INDEX big_docs_ivfflat
    ON big_docs USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 100);

-- 再跑同一查询
EXPLAIN ANALYZE
SELECT id, content FROM big_docs
ORDER BY embedding <=> '[0.5, 0.5, 0.5, 0.5]'
LIMIT 5;
```

真实运行结果（节选关键行）：

```text
=== cosine query WITHOUT vector index ===
  ->  Sort  (actual time=29.017..29.018 rows=5 loops=1)
        Sort Key: ((embedding <=> '[0.5,0.5,0.5,0.5]'::vector))
        ->  Seq Scan on big_docs  (actual time=0.024..16.441 rows=100000 loops=1)
 Planning Time: 0.167 ms
 Execution Time: 29.061 ms

=== build IVFFLAT index (lists = 100) ===
CREATE INDEX
Time: 277.352 ms

=== cosine query WITH ivfflat index ===
  ->  Index Scan using big_docs_ivfflat on big_docs  (actual time=0.392..0.410 rows=5 loops=1)
        Order By: (embedding <=> '[0.5,0.5,0.5,0.5]'::vector)
 Planning Time: 0.089 ms
 Execution Time: 0.423 ms
```

数字说明一切：无索引时是 `Seq Scan`（顺序扫全表 10 万行）加排序，耗时 **29.061ms**；建一个 lists=100 的 IVFFLAT 索引只花 277ms（一次性成本）；此后同一查询变成 `Index Scan`，耗时 **0.423ms**：**约 69 倍的加速**，而且优化器自动选择了走索引。把数据量放大到千万级，这个差距会从「毫秒对毫秒」变成「秒对毫秒」，这就是索引存在的意义。同时别忘了 IVFFLAT 也是近似索引：取回的 Top-5 可能在个别位置与精确结果不同，压测时要用真实数据核对召回率。

## 索引怎么选：准确率和数据量两条线

最后把选择标准收拢。第一个角度是**准确率**：要求百分之百检索准确，就只能选 Flat 全表扫描，其余索引都是近似近邻。但在 RAG 系统里不必执着于此：我们检索的是语义向量，它本身就是原始数据的压缩表示，信息并不完整，相似度数值上差一点，实际影响往往不大。

第二个角度是**数据量**。以 512 维、每维 FP32（32 位浮点，4 字节）估算，每条向量约 2KB，5000 条约 10MB。据此可以画一张速查表：

| 向量库规模 | 大小估算 | 推荐索引 |
|---|---|---|
| < 10MB（约 5000 条） | 全表扫描毫无压力 | Flat |
| 10MB ~ 2GB（约 100 万条） | 全表开始吃力 | IVF |
| 2GB ~ 20GB（约 1000 万条） | 延迟与内存双重压力 | HNSW，或 PQ + IVF 混合索引（降内存 + 提效率） |
| ~200GB（约 1 亿条） | 内存是主要矛盾 | PQ + HNSW（+ IVF）组合使用 |

## 小结

- Flat 是全表扫描，只适合小数据量或 GPU 并行场景；数据量大就必须上近似近邻（ANN）索引。
- IVF 用 K-means 分块、以块中心为索引，检索 = 粗筛块中心 + 块内细筛；一千万向量算一千万次的工作压缩到一万一千次；nprobe 多探几个块可以换回召回率（实测：600→106 次计算召回 73%，304 次召回 97%）。
- HNSW 用「指数衰减的分层图 + 逐层贪心搜索」实现千万级高效检索，是 Chroma 的默认索引，缺点是吃内存。
- PQ 把向量切成 m 个子向量、K-means 聚成 256 类并用 uint8 块号表示，内存节省高达 97%、检索提速 5.5 倍，常与 IVF/HNSW 组合使用。
- pgvector 十万行实测：IVFFLAT 索引把 29.061ms 的 Seq Scan 查询变成 0.423ms 的 Index Scan，约 69 倍加速，且优化器自动选用。
- 选型两问：要不要 100% 准确（要就 Flat；RAG 语义场景通常不必），数据多大（对照速查表选 Flat / IVF / HNSW / PQ 组合）。
