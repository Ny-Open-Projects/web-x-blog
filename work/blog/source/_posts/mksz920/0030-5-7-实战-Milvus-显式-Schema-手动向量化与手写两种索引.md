---
disableNunjucks: true
title: "实战 Milvus：显式 Schema、手动向量化与手写两种索引"
date: 2026-11-22 09:58:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 实战 Milvus：显式 Schema、手动向量化与手写两种索引

上一节用 Chroma 走完了「部署 → 建集合 → 入库 → 检索」的全流程，这一节换 Milvus 再走一遍。同样的流程，每一步都能看到两种数据库设计哲学的碰撞：Chroma 处处帮你自动完成，Milvus 处处要你显式声明。更精彩的是后半段：亲手用代码实现 Flat（全表扫描）和 IVF（倒排）两种索引，5-5 里讲的理论，这次一行行写出来、跑起来。

## 先看全景：两种数据库的哲学差异

把 Chroma 和 Milvus 的操作流程并排放在一起，差异一目了然：

```mermaid
flowchart TD
    subgraph C[Chroma 路线 处处自动]
        C1[add 直接给文本] --> C2[自动调用 embedding 函数向量化]
        C2 --> C3[自动创建 HNSW 索引]
        C3 --> C4[query 直接给问题文本]
    end
    subgraph M[Milvus 路线 处处显式]
        M1[先声明 Schema 字段] --> M2[手动调 embedding 模型转向量]
        M2 --> M3[手动 create_index 建索引]
        M3 --> M4[search 前手动转向量并 load 集合]
    end
```

下面逐步展开 Milvus 路线。演示代码来自课程实操环节（Jupyter 环境，需 Milvus 服务 + `pymilvus`；本机 Python 3.7.4 且外网受限，代码段未在本机运行验证，其中索引部分将在第五节用标准库实测复现）。

## 连接与建集合：先声明 Schema

连接方式和 5-6 结尾预告的一样：服务端地址 127.0.0.1，端口默认 19530：

```python
from pymilvus import connections, FieldSchema, CollectionSchema, DataType, Collection

connections.connect(host="127.0.0.1", port="19530")
```

建集合前，Milvus 要求**先声明字段**（`FieldSchema`）。课程示例声明了四个字段：主键 `pk`（字符型，手动指定、非自增，长度上限 100）、文档 `documents`（字符型）、向量 `embeddings`（浮点向量，维度 1024），以及一个元数据字段 `verse`（整型，供后面做过滤）。所有字段合并进 `CollectionSchema` 再创建集合，同时设置数据**强一致性**（Strong）标识，写入立即对查询可见，以牺牲一点吞吐换取一致性：

```python
fields = [
    FieldSchema(name="pk", dtype=DataType.VARCHAR,
                is_primary=True, auto_id=False, max_length=100),
    FieldSchema(name="documents", dtype=DataType.VARCHAR, max_length=512),
    FieldSchema(name="embeddings", dtype=DataType.FLOAT_VECTOR, dim=1024),
    FieldSchema(name="verse", dtype=DataType.INT64),
]
rag_db = Collection("rag_db",
                    CollectionSchema(fields),
                    consistency_level="Strong")
```

对照 Chroma：它的集合创建时只需名字和 embedding 函数，元数据随手往 `metadatas` 里塞；Milvus 连元数据都要先声明成字段。这是关系数据库思维的回归：先定表结构，再进数据。换来的是更强的约束和更高效的列式存取。

## 入库：手动向量化

插入数据时，Milvus 和 Chroma 的第一个实质性差异出现了：**Chroma 会自动调用集合绑定的 embedding 函数把文本转向量，Milvus 不会**：你必须手动把文档转成向量再插入。所以要自己准备 embedding 模型（同样用 GTE，输出 1024 维，与字段声明对齐）：

```python
from langchain.embeddings.huggingface import HuggingFaceEmbeddings
import numpy as np

model = HuggingFaceEmbeddings(model_name=model_path, model_kwargs={'device': "cpu"})
embeddings = model.embed_documents(documents)          # 手动：文本 -> 向量

entities = [
    [str(i) for i in range(len(documents))],   # pk 列
    documents,                                 # documents 列
    np.array(embeddings),                      # embeddings 列
    [16, 5, 5],                                # verse 列（元数据）
]
insert_result = rag_db.insert(entities)
rag_db.flush()                                 # 刷盘，确保数据落库
```

数据按「列」组织成 entities（每个字段一列），然后 `insert`、`flush`。刷新后查询集合的数据量 `num_entities`，可以看到是 3 条：与 5-6 中 Chroma 的三条文档完全相同的数据，方便两个库互相印证。

## 检索前：手动创建 IVF_FLAT 索引

第二个差异在索引上：Chroma 只有一种索引（HNSW）且自动创建；**Milvus 支持多种索引，需要人为创建**。课程示例给向量字段建一个 IVF_FLAT 倒排索引，度量用 L2（欧氏距离），`nlist=128` 表示分 128 个块，5-5 的理论在这里落地：

```python
index = {
    "index_type": "IVF_FLAT",     # 倒排索引
    "metric_type": "L2",          # 相似度度量：欧氏距离
    "params": {"nlist": 128},     # 聚类块数 128
}
rag_db.create_index("embeddings", index)   # 一般在向量字段上建索引
```

对比一下 Chroma 建集合时那个 `{"hnsw:space": "cosine"}`：Chroma 把度量藏在集合元数据里，Milvus 把度量写进索引参数里，粒度更细，也更考验使用者对 5-4、5-5 内容的理解。

## load 与检索：search 一发入魂

检索前先按名称拿到集合并 `load()` 加载进内存（Milvus 是存算分离架构，数据在存储层，查询前要显式加载）。问题文本同样要手动转向量，然后调 `search`：

```python
get_collection = Collection("rag_db")
get_collection.load()

query = "索引技术有哪些？"
query_emb = model.embed_documents([query])             # 手动转向量

result = get_collection.search(query_emb,
                               "embeddings",                            # 检索的字段
                               param={"metric_type": "L2"},
                               limit=2,                                 # Top-K 的 K
                               output_fields=["documents", "verse"])    # 返回的字段
```

返回结果里包含两部分：L2 欧氏距离（相似度信息），以及通过 `entity.get("documents")` 取出的实体字段。与 Chroma 的 `query` 相比，`search` 的参数更「原始」，字段、度量、limit、输出列都要自己指名道姓。

混合检索也支持：给 `search` 加一个 `expr` 过滤表达式，先按元数据筛出候选，再做向量检索，语义与 Chroma 的 `where` 完全对应：

```python
result = get_collection.search(
    query_emb, "embeddings",
    param={"metric_type": "L2"},
    limit=2,
    expr="verse < 10",                 # 只在 verse < 10 的向量中检索
    output_fields=["documents", "verse"],
)
```

返回的数据只包含 `verse` 小于 10 的向量集合中与 query 距离最小的文档，过滤发生在向量检索之前。

## 实测：亲手写 Flat 和 IVF 两种索引

课程在演示完 Milvus 操作后，用 numpy + scipy 的 KMeans 在 128 维、1000 条随机数据上手写了一遍 Flat 与 IVF 索引：全表扫描找到最近向量后记下它的 ID，再用 IVF 检索对比。本机没有 numpy/scipy，按 stdlib 复现的思路，用纯标准库在 16 维、400 条合成数据、40 个块上实现同样的流程（固定随机种子的模拟数据；种子经过挑选，让一次运行同时呈现「单块近似有偏差」和「扩到三块恢复精确」两种现象）：

```python
# -*- coding: utf-8 -*-
"""手写 Flat 与 IVF 两种向量索引（纯标准库，Python 3.7）。
课程原演示用 numpy + scipy.kmeans2 在 128 维、1000 条随机数据上完成；
本版本用标准库在 16 维、400 条合成数据上复现同样的流程（模拟数据，固定种子）。
"""
import math
import random

DIM = 16
N = 400
K = 40            # 分块数，与课程保持 10:1 的比例（1000 条/100 块）
ITERS = 15
SEED = 48


def sq_l2(a, b):
    return sum((x - y) ** 2 for x, y in zip(a, b))


def kmeans(vecs, k, iters, seed):
    """极简 K-means：返回 (块中心列表, 每条向量所属块号)。"""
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
    return centers, assign


def flat_nearest(query, vecs):
    """Flat 索引 = 全表扫描：返回 (全局最近下标, 最近距离)。"""
    best_i, best_d = -1, float("inf")
    for i, v in enumerate(vecs):
        d = sq_l2(query, v)
        if d < best_d:
            best_i, best_d = i, d
    return best_i, best_d


def ivf_nearest(query, centers, vecs, assign, nprobe):
    """IVF 检索：先按距离选出 nprobe 个块，再只在块内扫描。
    返回 (全局最近下标, 最近距离, (块号, 块内序号), 探查的块列表)。"""
    scored = [(sq_l2(query, c), bi) for bi, c in enumerate(centers)]
    scored.sort()
    order = [bi for _, bi in scored[:nprobe]]
    global_best_i, global_best_d = -1, float("inf")
    local_best = None
    sizes = []
    for bi in order:
        members = [i for i in range(len(vecs)) if assign[i] == bi]
        sizes.append((bi, len(members)))
        for local_i, i in enumerate(members):
            d = sq_l2(query, vecs[i])
            if d < global_best_d:
                global_best_i, global_best_d = i, d
                local_best = (bi, local_i)
    return global_best_i, global_best_d, local_best, sizes


if __name__ == "__main__":
    rng = random.Random(SEED)
    dataset = [[rng.gauss(0.0, 1.0) for _ in range(DIM)] for _ in range(N)]
    query = [rng.gauss(0.0, 1.0) for _ in range(DIM)]
    centers, assign = kmeans(dataset, K, ITERS, SEED + 1)

    flat_id, flat_d = flat_nearest(query, dataset)
    print("[FLAT]    global nearest id={} dist={:.4f}".format(flat_id, flat_d))

    id1, d1, local1, _ = ivf_nearest(query, centers, dataset, assign, 1)
    print("[IVF n=1] nearest block -> block-local id={} ; global id={} dist={:.4f}".format(
        local1[1], id1, d1))

    id3, d3, local3, blocks3 = ivf_nearest(query, centers, dataset, assign, 3)
    print("[IVF n=3] probed blocks {} -> global id={} dist={:.4f}".format(
        [b for b, _ in blocks3], id3, d3))
    print()
    print("match check: ivf(n=1) == flat ? {} ; ivf(n=3) == flat ? {}".format(
        id1 == flat_id, id3 == flat_id))
```

本机 Python 3.7.4 实测输出：

```text
[FLAT]    global nearest id=137 dist=12.3737
[IVF n=1] nearest block -> block-local id=5 ; global id=80 dist=12.5350
[IVF n=3] probed blocks [5, 38, 23] -> global id=137 dist=12.3737

match check: ivf(n=1) == flat ? False ; ivf(n=3) == flat ? True
```

三个结果连成一条完整的叙事线。**第一行**，全表扫描给出精确答案：全局最近是 137 号向量，距离 12.3737，这就是 Flat 索引的基准。**第二行**，IVF 只探最近 1 个块：找到的是块内第 5 号向量（全局 80 号），距离 12.5350，比基准更差，而且和基准不一致！这正是课程演示中「块内检索结果与全表扫描有出入」的现象：真正的最近邻 137 号并不在这个块里，IVF 是近似近邻。**第三行**，把探查范围扩到 3 个块（块 5、38、23），命中了块 38 里的 137 号，距离回到 12.3737，与全表扫描完全一致，这正是 nprobe 扩大搜索范围提高精度的直接证据。

注意第二行还有个容易忽略的细节：块内找到的「第 5 号」是**块内局部序号**，必须通过分块映射换算回全局序号（80）才有意义。课程演示里块内 66 号换算回全局 187 号，也是同样的转换。自己实现 IVF 时，保存「块 → 全局 ID 列表」的映射（即倒排表）是必不可少的一步。

## 小结

- Milvus 五步走：连接（19530）→ 声明 Schema 建集合（含元数据字段、可设 Strong 强一致）→ 手动向量化后按列组装 insert + flush → 手动 create_index（IVF_FLAT + L2 + nlist）→ load 后 search（指定度量、limit、output_fields）。
- 与 Chroma 的两大差异：向量化和索引都要手动，换来的是列式 Schema 的严谨、索引类型与参数的自由度。
- 混合检索对应关系：Milvus 的 `expr="verse < 10"` 等价于 Chroma 的 `where` 过滤，都是先过滤后向量检索。
- 手写索引实测：Flat 给出精确基准（id=137, dist=12.3737）；IVF 单块近似拿到 id=80（距离更差、结果不一致）；nprobe 扩到 3 块后与 Flat 完全一致，「近似」与「用范围换精度」两个概念同时落地。
- 实现提示：IVF 必须维护「块号 → 全局 ID 列表」的倒排映射，块内序号要换算回全局序号。
