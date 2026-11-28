# 实战 Chroma：部署、入库与四种检索姿势

概念和原理铺垫了三篇，本篇进入动手环节：把 Chroma 向量数据库从零部署起来，走完"连接 → 建集合 → 入库 → 检索"的完整流程，重点掌握它的四种检索姿势——按 ID 取、向量检索、元数据过滤、文档内容过滤，以及它们之间的组合（混合检索）。最后给 Milvus 的部署方式做个速览，为下一节做铺垫。前面几篇的知识在这里会全部落地：5-4 的余弦度量会出现在建集合参数里，5-5 的 HNSW 索引会发现是 Chroma 自动建的。

## 五步操作地图

Chroma 的一套完整操作流程是五步：

```mermaid
flowchart LR
    A[安装 pip install] --> B[部署 chroma run]
    B --> C[连接 HttpClient]
    C --> D[创建集合 指定 embedding 函数与度量]
    D --> E[入库 add 与检索 query]
```

本节演示代码来自课程实操环节（Jupyter 环境，需 Python 3.8 以上加 `chromadb`；本机为 3.7.4 且外网受限，Chroma/Milvus 代码段未在本机运行验证，其中过滤语义部分将在第四节用标准库实测复现）。

## 第一步：安装与启动服务端

安装非常简单，一条 pip 命令：

```bash
pip install chromadb
```

服务端部署用 `chroma run` 命令，关键参数如下：

| 参数 | 含义 |
|---|---|
| `--path` | 持久化路径，本地存储数据库文件的目录 |
| `--host` | 对外提供服务的 IP，默认 localhost |
| `--port` | 服务端口，默认 8000 |
| `--log-path` | 日志文件路径 |

```bash
chroma run --path ./data
```

执行后服务启动：本地持久化路径在 `./data`，服务监听 `localhost:8000`。之后所有客户端都通过这个 IP 加端口访问这个向量数据库——这就是"服务端部署"：数据和索引集中在服务进程，应用端通过网络访问，多个应用可以共享同一个知识库（课程配套项目的 `README.md` 里就是这么启动的：`chroma run --host localhost --port 8000 --path <数据目录>`）。

## 第二步：连接客户端，创建向量集合

客户端有两种打开方式：连服务端用 `HttpClient`，不启服务直接读写本地目录用 `PersistentClient`：

```python
import chromadb

chroma_client = chromadb.HttpClient(host='localhost', port=8000)   # 连服务端
client = chromadb.PersistentClient(path="./data")                  # 或：直连本地目录
```

创建集合前要先准备 embedding 函数——回忆一下，这是 Chroma"AI 原生"设计：集合自己知道怎么把文本变成向量。chromadb 官方工具包对 embedding 模型做了封装，底层通过 SentenceTransformer 加载模型文件，这里用第 4 章介绍过的 GTE 模型：

```python
from chromadb.utils import embedding_functions

model_path = './data/llm_app/embedding_models/gte-large-zh'
em_fn = embedding_functions.SentenceTransformerEmbeddingFunction(model_name=model_path)
```

然后创建集合，取名 `rag_db`，并传入两样东西：embedding 函数，以及集合级的元数据——其中 `hnsw:space` 指定相似度计算方法：

```python
collection = chroma_client.create_collection(
    name="rag_db",
    embedding_function=em_fn,
    metadata={"hnsw:space": "cosine"}   # 余弦相似度；不指定则默认欧氏距离
)
```

两个知识点在这里落地：其一，5-4 讲的度量方式在这里配置，`cosine` 换成 `l2` 就是欧氏距离，不写默认欧氏；其二，Chroma 只有一种索引就是 5-5 讲的 HNSW，创建集合时**自动创建**，所以你不需要（也无法）手动建索引——易用性的代价是少了一点调优自由度，这正是它和 Milvus 的分野。

## 第三步：入库 add

往集合里添加文档用 `add`，三个参数：`documents` 是文本列表，`ids` 是与文档一一对应的唯一 ID（课程示例手工设为 id1/id2/id3，实际项目建议用 UUID），`metadatas` 是每条文档的元数据，供后续过滤使用：

```python
documents = [
    "向量数据库的索引技术详解",
    "员工年假制度说明",
    "索引优化的常用方法",
]
collection.add(
    documents=documents,
    ids=["id1", "id2", "id3"],
    metadatas=[
        {"chapter": 3,  "verse": 16},
        {"chapter": 4,  "verse": 5},
        {"chapter": 12, "verse": 5},
    ]
)
```

执行后文本由集合绑定的 GTE 模型自动向量化入库。可以用 `collection.count()` 验证数量（返回 3），也可以用 `peek` / `get` 查看元素细节：每条记录包含 ID、文档原文、元数据，以及一个 **1024 维**的 embedding 向量（转成 numpy 后 shape 为 (1024,)）——维度由 embedding 模型决定，GTE-large-zh 输出 1024 维。

## 第四步：检索的四种姿势

检索前先拿到集合对象。一个 Chroma 实例里可以有多个集合，按名称获取，同样要指定 embedding 函数：

```python
get_collection = chroma_client.get_collection(name="rag_db", embedding_function=em_fn)
```

**姿势一：按 ID 直取。** 知道主键时用 `get`，`include` 指定返回哪些字段：

```python
result = get_collection.get(
    ids=["id2"],
    include=["documents", "metadatas", "embeddings"],  # 可选：原文、元数据、向量
)
```

返回 id2 的文档原文、元数据和 1024 维向量。这是精确查找，不涉及相似度。

**姿势二：向量检索。** 最常用的方式：给一个问题文本，集合内的 embedding 函数把它向量化，找出语义最相似的文档：

```python
result = get_collection.query(
    query_texts=["索引技术有哪些？"],
    n_results=2,                                # 返回最相似的 2 条
    include=["documents", "metadatas"],
)
```

对上面三条文档，这次提问会返回 id1 和 id3——两篇都讲"索引"，而年假制度被排除了。语义检索第一次展现出它和关键词检索的差别。

**姿势三：元数据过滤（混合检索）。** 在向量检索外叠加 `where` 条件，先过滤再检索：

```python
result = get_collection.query(
    query_texts=["索引技术有哪些？"],
    n_results=2,
    where={"chapter": {"$lt": 10}},            # 只在 chapter < 10 的文档里做向量检索
)
```

支持的操作符相当完整：`$eq` 等于、`$ne` 不等于、`$gt` 大于、`$gte` 大于等于、`$lt` 小于、`$lte` 小于等于，还能用 `$and` / `$or` 组合多个条件，例如"chapter 小于 10 且 verse 等于 5"写成 `{"$and": [{"chapter": {"$lt": 10}}, {"verse": {"$eq": 5}}]}`。

**姿势四：文档内容过滤。** 还可以按文档原文做模糊过滤，用 `where_document` 参数：

```python
result = get_collection.query(
    query_texts=["索引技术有哪些？"],
    n_results=2,
    where_document={"$contains": "索引"},       # 先筛出原文含"索引"二字的文档，再做向量检索
)
```

`where`（结构化过滤）、`where_document`（文本过滤）和向量检索三者可以自由组合，这就是混合检索的完整武器库。

## 实测：用标准库复现 where 过滤语义

上面代码无法在本机环境运行，但 `where` 的**过滤语义**本身是纯逻辑，可以用标准库精确复现并实测。下面程序用与课程示例完全相同的三条文档（chapter/verse 元数据 + 文本），实现同一套操作符语义（`$and`/`$or` 组合器 + 六个比较操作符 + `$contains`）：

```python
# -*- coding: utf-8 -*-
"""用纯标准库复现 Chroma where 过滤语义。
三条文档及元数据与课程示例一致，验证各过滤条件的命中结果。
"""
DOCS = [
    {"id": "id1", "text": u"向量数据库的索引技术详解", "chapter": 3, "verse": 16},
    {"id": "id2", "text": u"员工年假制度说明", "chapter": 4, "verse": 5},
    {"id": "id3", "text": u"索引优化的常用方法", "chapter": 12, "verse": 5},
]

OPS = {
    "$eq": lambda a, b: a == b,
    "$ne": lambda a, b: a != b,
    "$gt": lambda a, b: a > b,
    "$gte": lambda a, b: a >= b,
    "$lt": lambda a, b: a < b,
    "$lte": lambda a, b: a <= b,
}


def eval_leaf(meta, cond):
    """形如 {"chapter": {"$lt": 10}} 的条件：其中所有操作符都必须成立。"""
    for key, ops in cond.items():
        val = meta[key]
        for sym, target in ops.items():
            if not OPS[sym](val, target):
                return False
    return True


def eval_where(meta, where):
    """支持 $and / $or 组合器与普通操作符条件。"""
    if "$and" in where:
        return all(eval_where(meta, w) for w in where["$and"])
    if "$or" in where:
        return any(eval_where(meta, w) for w in where["$or"])
    return eval_leaf(meta, where)


def filtered_ids(where=None, contains=None):
    out = []
    for d in DOCS:
        if where is not None and not eval_where(d, where):
            continue
        if contains is not None and contains not in d["text"]:
            continue
        out.append(d["id"])
    return out


print(filtered_ids(where={"chapter": {"$lt": 10}}))
print(filtered_ids(where={"verse": {"$eq": 5}}))
print(filtered_ids(where={"$and": [{"chapter": {"$lt": 10}}, {"verse": {"$eq": 5}}]}))
print(filtered_ids(where={"$or": [{"chapter": {"$gt": 10}}, {"verse": {"$lt": 10}}]}))
print(filtered_ids(contains=u"索引"))
```

本机 Python 3.7.4 实测输出（每行对应程序里的五个过滤条件）：

```text
['id1', 'id2']       # chapter < 10：id3 的 chapter=12 被排除
['id2', 'id3']       # verse 等于 5
['id2']              # 与条件：chapter<10 且 verse=5，只剩 id2
['id2', 'id3']       # 或条件：chapter>10 命中 id3，verse<10 命中 id2、id3
['id1', 'id3']       # 文本包含"索引"：id1、id3 原文含该词
```

五个结果与 Chroma 的 where 语义一致：相等/比较操作符作用于单字段并要求全部成立，`$and` 收紧、`$or` 放宽，`$contains` 是子串匹配。掌握这套语义后，无论在 Chroma 还是其他支持类似过滤语法的向量库里，都能准确预判混合检索会召回什么。

## Milvus 部署速览

Chroma 之外，另一个主角 Milvus 是云原生数据库，**通过 Docker 部署**：官方提供两种方式——`standalone_embed.sh` 一键脚本，或用官方 Docker Compose 配置文件启动服务。Python 侧要装 `pymilvus` 包，然后通过连接方法指定服务地址（本地部署即 `127.0.0.1`，端口默认 **19530**）：

```python
# Milvus 客户端连接示意（课程演示代码）
from pymilvus import connections

connections.connect("default", host="127.0.0.1", port="19530")
```

 Milvus 的镜像拉取与容器编排在本机网络环境下未能完成（已在 5-2 说明该环境的镜像拉取限制），完整流程标注为"需 Docker 与 Milvus 服务环境，未在本机验证"。建集合、入库、手动建索引等操作留待下一节结合代码展开——那里的 IVF_FLAT 索引参数（`nlist=128`、`metric_type=L2`）正好能和 5-5 的索引理论对上号。

## 小结

- Chroma 实战五步：`pip install` → `chroma run --path ./data` 起服务 → `HttpClient` 连接 → `create_collection`（指定 embedding 函数和 `hnsw:space` 度量）→ `add` 入库、`query`/`get` 检索。
- 集合绑定 embedding 模型（示例为 1024 维的 GTE），写入文本自动向量化；HNSW 索引自动创建，度量默认欧氏、可设余弦——5-4 与 5-5 的理论在此落地。
- 四种检索姿势：`get` 按 ID 精确取、`query` 向量检索、`where` 元数据过滤（`$eq`/`$ne`/`$gt`/`$gte`/`$lt`/`$lte` + `$and`/`$or`）、`where_document` 文本包含过滤；过滤与向量检索组合即混合检索——先过滤、再在候选集里做相似度检索。
- 过滤语义实测复现：三条件与组合条件的命中结果与预期完全一致，`$and` 收紧、`$or` 放宽、`$contains` 子串匹配。
- Milvus 走 Docker 部署（一键脚本或 Compose），客户端默认连 `19530` 端口；其显式 Schema 与手动建索引的操作留待下一节。
