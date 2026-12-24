---
title: "AI Agent全面进阶: 基于知识库的LangChain检索器实现"
date: 2026-11-16 08:12:00
categories: [AI Agent全栈开发, Prompt引擎模块开发]
tags: [LangChain, 检索器, 向量检索, 关键词检索, RRF融合, 元数据过滤]
---

# AI Agent全面进阶: 基于知识库的LangChain检索器实现

前面几讲把数据写进了两个地方：片段和向量在向量库里，片段原文和倒排在关系库里。现在要让它们能被查出来。

知识库检索在这个项目里支持三种方式：纯向量、纯关键词、混合。实现上没有写三套，而是写了两个检索器，再用 LangChain 的集成检索器把两路结果融合。这样做的好处是每一路都能单独测试、单独调参，融合策略可以换而不动底层。

一句话结论：自定义检索器的全部工作，是把业务过滤条件塞进检索、把两路结果的元数据对齐，剩下的排序交给倒数排序融合。

## 纲要

- 三种检索与两个检索器的关系
- 为什么继承 `BaseRetriever` 而不是用现成的向量检索器
- `_get_relevant_documents` 的唯一职责
- 向量检索器里 `pop` 带来的隐蔽副作用
- 空结果为什么会让 `zip` 直接抛错
- 元数据过滤的三个条件
- 关键词检索的十步流程
- 用命中次数当分数的代价
- 数据库 `IN` 查询为什么不保证顺序
- 两路检索器的元数据必须对齐
- 倒数排序融合的公式与直觉
- 权重配置与召回数量

## 三分支与两个检索器

三种检索模式，两个检索器，一个融合器。

```mermaid
flowchart LR
    Q[用户查询] --> S[SemanticRetriever<br/>向量检索]
    Q --> F[FullTextRetriever<br/>关键词检索]
    S -->|文档 加 相似度| E[EnsembleRetriever<br/>RRF 融合]
    F -->|文档 加 零分| E
    E --> R[Top-K 文档]
    Q -.->|纯关键词模式| F
    Q -.->|纯向量模式| S
```

图上虚线是两种单选模式，实线是混合模式。同一个查询打进三个模式的路径不同，但最后吐出的结构必须一致，否则下游的提示词拼装就要写三个分支。

## 为什么要自己写检索器

LangChain 提供了现成的向量检索器，一行就能从向量库造一个出来。课程没有用，自己继承了基类。

原因是过滤条件。现成的检索器只能表达「在这个向量集合里按相似度取前 k 条」，而业务要的是「在指定的若干个知识库里，只要文档和片段都处于启用状态的那些」。前一半是集合范围，后一半是元数据谓词，而且知识库是动态的列表，可能是一个也可能是五个。

现成检索器的构造参数里能塞过滤条件，但那是一个固定值，在构造时就定死了。一次请求要查三个知识库，构造时就得知三个 ID，意味着每个请求都要新建一个检索器实例。与其这样，不如自己写一个，把 `dataset_ids` 当实例属性，过滤条件在每次检索时现拼。

自定义检索器的门槛很低，继承基类后只需要实现一个方法：给它一个查询字符串，还它一组文档。基类负责其余所有事，包括异步包装、回调、配置合并。这也意味着不要覆写基类的方法，只填这个空。

## 向量检索器的三个动作

方法的职责很单一：取 k、检索、还给调用方。

第一步取 k。从搜索参数字典里取，取不到用四。

第二步调向量库的相似度检索，带得分。这个接口返回的是一个列表，每个元素是「文档加得分」的元组。要传三个东西：查询语句、条数、过滤条件。

第三步把结果整理成文档列表返回。

这里有三处坑，账本里的骨架版全都踩了，值得一条条说。

第一处是取 k 用的是 `pop` 而不是 `get`。`pop` 会把这个键从字典里删掉。这个字典是实例属性，第一次检索之后 `k` 就没了，第二次检索拿到的是默认值四。表现是「第一次调传 k 等于十，返回十条；第二次调同样传 k 等于十，只返回四条」。这种 bug 极难复现，因为它依赖调用次数。取配置永远用 `get`，不要用 `pop`，除非你确实想消费掉这个键。

第二处是结果为空时的解包。把结果列表用星号解包再拉链，本质是把「文档列表」与「得分列表」分开。这个写法对空列表会直接抛 `ValueError`，因为拉链需要至少一个元素才能推断形状。用户搜一个知识库里根本没有的词，走的就是这条路径。必须先在前面判空，空就返回空列表。

第三处是返回值类型。解包之后拿到的是元组，方法声明要求返回列表。元组和列表在多数场景能混用，但下游做拼接或者排序时会出问题。最后转一次列表，成本可以忽略。

还有一处账本骨架没有、但课程设计的：得分要写进文档的元数据。因为下游融合需要比较两路的可信度，只给文档不给分，融合器只能按名次算。

## 过滤器怎么写

元数据过滤是这一讲的业务核心，条件有三个。

第一个是知识库范围。向量库里每条向量的元数据都带知识库 ID，检索时要求这个 ID 属于传入的列表。这里用包含任意一个的语义，因为一次可以查多个知识库。

第二个是文档启用状态等于真。第三个是片段启用状态等于真。

三个条件用「全部满足」组合，传一个列表进去。

| 条件 | 作用 | 漏掉的后果 |
|---|---|---|
| 知识库 ID 属于传入列表 | 限定检索范围 | 跨租户串数据 |
| 文档启用为真 | 跳过被用户禁用的文档 | 禁用文档仍被召回 |
| 片段启用为真 | 跳过处理失败的片段 | 命中没有向量的碎片 |

为什么两个启用状态都要判？因为它们不同步。文档可以被整体禁用而片段状态不变，片段也可能因为写入失败被单独置为禁用而文档仍是启用。只判一层，另一层的脏数据就会漏出来。

传入前要把 UUID 逐一转成字符串。向量库里的元数据是写入时序列化的，存的是文本，不转换的话类型对不上，过滤条件永远不命中，表现为「检索结果为空但数据明明存在」。

## 关键词检索的十步

向量检索靠的是语义相似，关键词检索靠的是字面命中。后者的实现要走完十步，每一步都在处理数据形态的转换。

| 步骤 | 动作 | 关键点 |
|---|---|---|
| 一 | 查询转关键词 | 分词后取前十个 |
| 二 | 取指定知识库的关键词表 | 只查一个字段，用实体裁剪 |
| 三 | 遍历词表 | 一个知识库一行 |
| 四 | 遍历每个词的映射 | 键是词，值是片段 ID 列表 |
| 五 | 命中则收集 ID | 命中查询关键词的整条列表 |
| 六 | 统计 ID 出现次数 | 次数即粗略相关度 |
| 七 | 取前 k 条 | 按次数降序 |
| 八 | 按 ID 查片段 | 一次 `IN` 查询 |
| 九 | 按次数重排 | 因为 `IN` 不保证顺序 |
| 十 | 组装文档 | 元数据与向量检索对齐 |

第二步有一个细节：查关键词表时不需要整行，只要那个 `JSONB` 字段。用实体裁剪只取一列，返回的是单元素元组，循环时用「变量加逗号」直接解包。省下的是一行里另外几个字段的传输与反序列化，词表字段可能有几 MB，这个节省不小。

第五步的收集方式是整条列表追加，而不是逐条判断。因为倒排表里一个词对应的是「包含这个词的所有片段」，查询命中这个词，这些片段就都是候选，没有更细的筛选依据。这也暴露了这套关键词检索的粒度：它只能回答「哪些片段含有这个词」，不能回答「这个词在片段里出现几次、权重多少」。

第六步用计数器统计每个片段被多少个查询关键词命中。命中三个关键词的片段排第一，命中一个的排后面。这是一个极简的相关度。

## 用命中次数当分数的代价

真正的关键词检索算法会给每个词算逆文档频率，也就是「越少见的词越重要」，还会按文档长度归一化，避免长文档靠体量取胜。课程这套只数命中个数，三样都没有。

| 维度 | 标准做法 | 课程实现 |
|---|---|---|
| 词权重 | 逆文档频率，罕见词权重高 | 每个词同权 |
| 文档长度 | 长度归一化，抑制长文档优势 | 不归一化 |
| 词频 | 词在文档内出现的次数 | 只算是否出现 |
| 排序 | 分值排序 | 命中个数排序 |

后果很具体。查询「退货政策」，一个片段恰好包含「退货」和「政策」两个词，排第一；另一个片段包含「退货政策」这个完整的四字词，只算一次命中，排第二。而后者显然更相关。

为什么还这么写？因为它足够快，且结果可解释。倒排表在内存里走一遍，几万个片段也是毫秒级，不需要额外依赖，不需要维护索引结构。对一个演示项目，这个精度够用；对生产环境，要么换 BM25 库，要么在关键词表里存词频与文档频率，把打分逻辑补上。

这套实现还有一个隐藏的稳定性问题：命中个数相同的片段，谁排前面取决于计数器的内部顺序，而计数器顺序取决于遍历顺序，遍历顺序又取决于字典的插入顺序。也就是说，同一份数据在不同时间的检索结果可能不同。想做稳定排序，得再给一个兜底键，比如创建时间或片段位置。

## IN 查询不保证顺序

第八步按 ID 批量查片段，第九步又按次数重排了一次。很多人会觉得第九步是多余的，因为 ID 列表本来就是按次数排好的，查出来应该就是这个顺序。

不是。SQL 的 `IN` 查询不承诺返回顺序。数据库可能按主键索引顺序返回，可能按物理存储顺序返回，可能因为执行计划变化而换一种顺序。想要顺序，只有两条路：在 SQL 里写 `ORDER BY` 加自定义排序，或者在应用层重排。

课程选的是应用层重排：先把查回来的片段按 ID 建成字典，再按排好序的 ID 列表逐个取。这样顺序完全由自己控制。

```mermaid
flowchart LR
    A[top_k_ids<br/>按次数排序] --> B[IN 查询片段]
    B --> C[片段列表<br/>顺序未知]
    C --> D[按 ID 建字典]
    A --> D
    D --> E[按 top_k_ids 顺序取]
    E --> F[有序结果]
```

建字典时键统一转成字符串，这是防御性写法：倒排表里存的 ID 可能是序列化后的文本，也可能是原生 UUID，取决于写入时怎么序列化。统一转字符串之后，两种形态都能对上。

这里有一个必须提醒的不一致：账本里判断的是 `if id in segment_dict`，而字典的键是字符串。如果 `top_k_ids` 里的 ID 是 UUID 对象，这个判断恒为假，结果永远是空列表。如果倒排表里存的就是字符串，判断成立。所以这段代码的正确性依赖写入侧的序列化方式，不是自洽的。稳妥写法是把判断也改成 `str(id) in segment_dict`。以仓库实际数据形态为准。

## 元数据必须对齐

两个检索器返回的文档，元数据字段必须一致。这是融合能工作的前提。

| 字段 | 向量检索 | 关键词检索 | 用途 |
|---|---|---|---|
| `account_id` | 有 | 有 | 多租户隔离 |
| `dataset_id` | 有 | 有 | 知识库归属 |
| `document_id` | 有 | 有 | 文档归属 |
| `segment_id` | 有 | 有 | 回查片段 |
| `node_id` | 有 | 有 | 对应向量主键 |
| `document_enabled` | 有 | 恒真 | 统一下游判断 |
| `segment_enabled` | 有 | 恒真 | 统一下游判断 |
| `score` | 相似度 | 零 | 融合打分 |

关键词检索侧的两个启用状态是硬编码的真，原因在倒排表：只有启用的片段才会被写进关键词表，所以查出来的必然都是启用的。硬编码不是偷懒，是把「倒排表的写入约束」当成不变量显式写出来。

`score` 字段是关键词检索硬塞的零。为什么不用命中次数当分数？因为两路的分数尺度完全不同，相似度是零到一的小数，命中次数是一到十的整数，直接比较没有意义。融合器如果按分数加权，尺度不一会让其中一路完全压过另一路。写零表示「这一路不提供分数」，让融合按名次来算。

## 融合用倒数排序

LangChain 的集成检索器把多路结果合起来，用的是倒数排序融合。它的思想是只看名次，不看分数。

$$\mathrm{RRF}(d)=\sum_{i=1}^{n}\frac{w_i}{k+\mathrm{rank}_i(d)}$$

**符号基础**：`d` 是某个候选文档，`rank_i(d)` 是它在第 `i` 路检索结果里的名次，从一数起，没出现在该路结果里就不计这一项；`w_i` 是第 `i` 路的权重；`k` 是一个平滑常数，通常取六十；求和遍历所有参与融合的检索器。

**为什么这样算**：名次越靠前，分母越小，分值越大，符合「越相关越靠前」的直觉。加常数 `k` 的作用是压平头部，如果不加，第一名是 1，第二名是 0.5，差距一倍；加上六十之后变成 1/61 与 1/62，差距只有百分之一点几。这样两路结果融合时，某一路的绝对第一名不会仅凭名次就压过另一路多数的中游结果，而是要两路都有不错的名次才能排到最前。这就是共识思想：被多个检索器同时认可的文档，比被一个检索器极端认可的更可信。

权重的作用是调节两路的发言权。课程给的例子是两路各零点五，等权，因为向量与关键词的召回特性互补，没有明显谁更可靠。如果发现某个领域的关键词命中特别准，可以把对应的权重调高。

融合还有一个实际约束：每一路都要多取一些候选。如果每一路只取四篇，融合后的候选池只有八篇，去掉重复可能只剩五篇，最终的 top 四质量不会比单路好。合理做法是每一路取二到三倍的 k，融合后再截断。

## 代码

新增一个检索器包，两个文件，各自导出一个类。账本里另有一块集成检索器的用法示例，放在这一节末尾。

```text
internal/
└── core/
    └── langchain/
        └── retrievers/
            ├── semantic_retriever.py   本篇新增 向量检索器
            ├── full_text_retriever.py  本篇新增 关键词检索器
            └── __init__.py             本篇修改 导出两个类
```

向量检索器的骨架。账本这一块是课堂上的初版，只有取 k、检索、解包三步，缺了过滤器、得分注入与空结果判断，按前文的三处缺陷补齐后才可用。

```python
from langchain_core.retrievers import BaseRetriever
from langchain_weaviate import WeaviateVectorStore
from langchain_core.pydantic_v1 import Field

class SemanticRetriever(BaseRetriever):
    dataset_ids: list[UUID]
    vector_store: WeaviateVectorStore
    search_kwargs: dict = Field(default_factory=dict)

    def _get_relevant_documents(
        self, query: str, *, run_manager: CallbackManagerForRetrieverRun,
    ) -> List[LCDocument]:
        # 1. 提取最大搜索条件k，默认值为4
        k = self.search_kwargs.pop("k", 4)
        # 2. 执行相似性检索并获得得分信息
        search_result = self.vector_store.similarity_search_with_relevance_scores(
            query=query,
            k=k,
            **self.search_kwargs,
        )
        # 3. 执行循环将得分添加到文档元数据中
        lc_documents, scores = zip(*search_result)
        # 4. 返回文档列表
        return lc_documents
```

关键词检索器的完整版，十步都在里面。核心是把「词的倒排」翻成「片段的计数」，再翻成「文档列表」。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from collections import Counter
from typing import List
from uuid import UUID

from langchain_core.callbacks import CallbackManagerForRetrieverRun
from langchain_core.documents import Document as LCDocument
from langchain_core.pydantic_v1 import Field
from langchain_core.retrievers import BaseRetriever

from internal.model import KeywordTable, Segment
from internal.service import JiebaService
from pkg.sqlalchemy import SQLAlchemy


class FullTextRetriever(BaseRetriever):
    """全文检索器"""
    db: SQLAlchemy
    dataset_ids: list[UUID]
    jieba_service: JiebaService
    search_kwargs: dict = Field(default_factory=dict)

    def _get_relevant_documents(
            self, query: str, *, run_manager: CallbackManagerForRetrieverRun,
    ) -> List[LCDocument]:
        """根据传递的query执行关键词检索获取LangChain文档列表"""
        # 1.将查询query转换成关键词列表
        keywords = self.jieba_service.extract_keywords(query, 10)

        # 2.查找指定知识库的关键词表
        keyword_tables = [
            keyword_table for keyword_table, in
            self.db.session.query(KeywordTable).with_entities(KeywordTable.keyword_table).filter(
                KeywordTable.dataset_id.in_(self.dataset_ids)
            ).all()
        ]

        # 3.遍历所有的知识库关键词表，找到匹配query关键词的id列表
        all_ids = []
        for keyword_table in keyword_tables:
            # 4.遍历每一个关键词表的每一项
            for keyword, segment_ids in keyword_table.items():
                # 5.如果数据存在则提取关键词对应的片段id列表
                if keyword in keywords:
                    all_ids.extend(segment_ids)

        # 6.统计segment_id出现的频率，这里可以使用Counter进行快速统计
        id_counter = Counter(all_ids)

        # 7.获取频率最高的前k条数据，格式为[(segment_id, freq), (segment_id, freq), ...]
        k = self.search_kwargs.get("k", 4)
        top_k_ids = id_counter.most_common(k)

        # 8.根据得到的id列表检索数据库得到片段列表信息
        segments = self.db.session.query(Segment).filter(
            Segment.id.in_([id for id, _ in top_k_ids])
        ).all()
        segment_dict = {
            str(segment.id): segment for segment in segments
        }

        # 9.根据频率进行排序
        sorted_segments = [segment_dict[str(id)] for id, freq in top_k_ids if id in segment_dict]

        # 10.构建LangChain文档列表
        lc_documents = [LCDocument(
            page_content=segment.content,
            metadata={
                "account_id": str(segment.account_id),
                "dataset_id": str(segment.dataset_id),
                "document_id": str(segment.document_id),
                "segment_id": str(segment.id),
                "node_id": str(segment.node_id),
                "document_enabled": True,
                "segment_enabled": True,
                "score": 0,
            }
        ) for segment in sorted_segments]

        return lc_documents
```

集成检索器的用法来自官方文档示例。这段代码不能直接运行，它演示的是装配方式：两路检索器、一组权重、一次调用。注意示例里向量库变量名与传入的检索器名不一致，且依赖的三个类没有导入，照抄会报未定义。

```python
from langchain_openai import OpenAIEmbeddings

doc_list_1 = [
    "我正在学习",
    "我正在吃饭",
    "我正在跑步",
]
# 初始化BM25检索器
bm25_retriever = BM25Retriever.from_texts(
    doc_list_1, metadata=[{"source": "1"}] * len(doc_list_1)
)
doc_list_2 = [
    "你正在学习",
    "你正在吃饭",
    "你正在跑步",
]
# 初始化FAISS向量库
embedding = OpenAIEmbeddings()
faiss_vectorstore = FAISS.from_texts(
    doc_list_2, embedding, metadata=[{"source": "2"}] * len(doc_list_2)
)
# 初始化EnsembleRetriever
ensemble_retriever = EnsembleRetriever(
    retrievers=[bm25_retriever, faiss_retriever], weights=[0.5, 0.5]
)
# 调用检索器
docs = ensemble_retriever.invoke("苹果")
```

账本里另有关键词检索器的早期版本，只有六步，`self.keyword_tables` 这个属性根本没有定义，属于写一半的中间态，被完整版取代，不再搬运。同样跳过的还有模型与服务的包导出文件、以及含密钥的环境变量模板，都与本篇主题无关。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain_core` | `BaseRetriever` | 自定义检索器基类，实现 `_get_relevant_documents` | 实例 |
| `langchain_core` | `BaseRetriever.invoke(query)` | 对外统一入口，内部调用被覆写的方法 | 文档列表 |
| `langchain_core` | `Document(page_content, metadata)` | 文档载体 | 实例 |
| `langchain_core` | `Field(default_factory=dict)` | 可变默认值必须用工厂 | 字段 |
| 向量库 | `similarity_search_with_relevance_scores(query, k, filter)` | 带得分的相似检索 | 文档与得分的元组列表 |
| 向量库 | `Filter.all_of([...])` | 所有条件同时满足 | 过滤器 |
| 向量库 | `Filter.by_property(name).contains_any(values)` | 属性值属于集合 | 过滤器 |
| 向量库 | `Filter.by_property(name).equal(value)` | 属性等于某值 | 过滤器 |
| `sqlalchemy` | `Query.with_entities(col)` | 只取指定列 | 单元素元组列表 |
| `sqlalchemy` | `Column.in_(values)` | 集合包含 | 表达式 |
| `collections` | `Counter(iterable)` | 频次统计 | 计数字典 |
| `collections` | `Counter.most_common(n)` | 取前 n 个高频项 | 元组列表 |
| 内置 | `zip(*rows)` | 行列转置，空列表会抛错 | 迭代器 |
| LangChain | `EnsembleRetriever(retrievers, weights)` | 多路融合，按倒数排序 | 检索器 |
| LangChain | `EnsembleRetriever.invoke(query)` | 执行融合检索 | 文档列表 |

`zip(*rows)` 的返回值是迭代器不是列表，用之前要转。这一点在签名里看不出来，只有踩过一次才知道。

## Demo 示例

没有可独立运行的脚本，两个检索器依赖项目的向量库连接、关系库会话与分词服务。验证靠构造查询观察返回。

```text
验证步骤
1. 造一个只含单一知识库的应用，确认 dataset_ids 只有一个元素时检索正常
2. 再挂第二个知识库，确认一次检索能覆盖两个库的结果
3. 把某篇文档整体禁用，确认它的片段不再被任一路召回
4. 把某个片段单独置为禁用，确认只影响该片段
5. 搜一个知识库里不存在的词，确认返回空列表而不是抛错
6. 连续调两次并传不同的 k，确认第二次的 k 生效，验证 pop 副作用是否已修
7. 搜一个含两个关键词的短语，观察关键词检索的排序是否符合命中个数
8. 用集成检索器跑同一查询，对比单路与融合的 top 结果差异
9. 把两路权重从各零点五改成零点七与零点三，观察排序变化
```

第五步验证的是空结果分支，这是最容易在生产上炸的地方，因为用户在搜索框里什么都会输。第六步验证的是配置取值方式，`pop` 的副作用只在第二次调用时出现，测一次是测不出来的。

## 面试可能被问到的问题

**为什么不用 LangChain 现成的向量检索器，要自己继承基类写一个？**

因为过滤条件需要动态拼装。现成检索器的过滤条件在构造时固定，一次查多个知识库就要每个请求新建实例。自己写可以把知识库列表当实例属性，检索时现拼过滤条件。另外业务要求同时判断文档与片段两级启用状态，这种组合条件写在自定义方法里更清楚。

**自定义检索器只需要实现哪个方法，为什么不要覆写基类其他方法？**

只需要实现 `_get_relevant_documents`，给它查询字符串，还它文档列表。基类负责异步包装、回调传播、配置合并、批量处理这些通用逻辑，覆写会绕过这些能力，导致追踪和异步调用失效。自定义检索器的正确姿势是填空，不是改框架。

**`search_kwargs.pop("k", 4)` 和 `.get("k", 4)` 有什么区别，为什么前者是坑？**

`pop` 会把键从字典里删除，而字典是实例属性，所以第一次调用之后 k 就没了，后续调用拿到默认值。表现是同样的请求参数第二次不生效。`get` 只读不删。取配置永远用 `get`，除非确实要消费这个键。

**检索结果为空时，`zip(*results)` 会发生什么？**

直接抛 `ValueError`。因为星号解包空列表得到零个参数，拉链无法推断形状。用户搜一个不存在的词就会触发。必须在解包前判空，空就返回空列表。这是自定义检索器最常见的线上故障。

**元数据过滤为什么要同时判断文档启用和片段启用？**

两者不同步。文档可以被整体禁用而片段状态不变，片段也可能因写入失败被单独禁用而文档仍启用。只判一层，另一层的脏数据就会漏出来。两个条件都写，检索结果才是真正可用的。

**向量库过滤时为什么要把 UUID 转成字符串？**

向量库里的元数据是写入时序列化的文本，存的是字符串。直接拿 UUID 对象去比，类型不匹配，条件永远不命中，表现为有数据却检索为空。转换要在传参前做，不是写入时做。

**关键词检索器为什么要先取关键词表，而不是直接查片段内容？**

因为倒排表就是为了避免全表扫描。直接对片段内容做模糊匹配，每次查询都要扫所有片段，数据量一大就不可用。倒排表把「词到片段」的映射预计算好，查询变成字典查找，代价是写入时要维护。

**用命中关键词的个数当相关度分数，有什么问题？**

三个问题。没有逆文档频率，罕见词与常见词同权；没有长度归一化，长片段靠体量占优；只算是否出现不算出现次数。具体后果是「退货」加「政策」两个词各命中一次的片段，会排在完整包含「退货政策」的片段前面。

**同一组数据两次查询，结果顺序会不会不一样？**

会。命中个数相同的片段，顺序取决于计数器的内部顺序，进而取决于遍历顺序。想做稳定排序，必须给一个兜底键，比如创建时间或片段位置。检索结果不稳定会让用户觉得系统在抽风，也会让效果评估无法复现。

**数据库 `IN` 查询会按传入的 ID 顺序返回吗？**

不会。SQL 不承诺返回顺序，实际顺序取决于执行计划和存储布局。按次数排好序的 ID 列表传进去，回来的可能是主键顺序。要顺序只有两条路：在 SQL 里写排序，或者在应用层按 ID 列表重排。课程选后者。

**既然查回来要重排，为什么还要先建字典？**

为了把线性查找变成常数查找。按 ID 列表逐个去片段列表里找，是两层循环。先建「ID 到片段」的字典，再按列表顺序取，是一次遍历加若干次哈希查找。片段数量上百时差别明显。

**关键词检索的元数据里 `score` 为什么写零？**

因为两路的分数量纲不同，相似度是零到一的小数，命中次数是整数。直接比较会让一路压过另一路。写零表示这一路不提供分数，融合时按名次算。倒数排序融合本来就是只看名次的算法，分数只在同路内部排序时用。

**倒数排序融合里那个常数 k 起什么作用？**

压平头部差异。不加常数时第一名与第二名差一倍，加了六十之后差距只有百分之一点几。这样某一路的绝对第一名不会仅凭名次压过另一路多数的中游结果，必须两路都表现不错才能排最前。这个常数是共识思想的实现手段。

**混合检索时每一路应该取多少候选？**

至少两到三倍的目标条数。两路各取 k，融合后候选池只有 2k，去重后可能不足 k，最终的 top k 质量不会优于单路。取 2k 到 3k，融合后截断，才能真正发挥互补。

**关键词检索里两个启用状态为什么可以硬编码为真？**

因为倒排表只收录启用片段，这是写入侧的约束。查出来的必然都是启用的，硬编码真等于把这个不变量显式写出来。但要注意，这个不变量一旦被破坏，硬编码就成了掩盖问题的补丁，所以写入侧必须严格保证。

**这段关键词检索代码里 `if id in segment_dict` 有什么隐患？**

字典的键是字符串，而 ID 可能来自倒排表的原生类型。如果 ID 是 UUID 对象，判断恒为假，结果永远是空列表。正确写法是判断 `str(id)` 是否在字典里。这类错误不会报错，只会安静地返回空，排查时容易误判成数据问题。

## 参考文档

- [LangChain 检索器概念](https://python.langchain.com/docs/concepts/retrievers/)：对应自定义检索器一节，`BaseRetriever` 的扩展点与调用约定
- [LangChain 向量存储接口](https://python.langchain.com/docs/concepts/vectorstores/)：对应向量检索一节，带得分的相似检索与元数据过滤
- [Weaviate 过滤器文档](https://docs.weaviate.io/weaviate/search/filters)：对应过滤条件一节，组合过滤与属性匹配的写法

## 总结

本篇围绕知识库检索器的实现，要点如下。

- **两个检索器一个融合器**：向量与关键词各写一路，混合模式交给集成检索器，避免写第三套逻辑。
- **自定义检索器只填一个方法**：实现 `_get_relevant_documents`，其余能力由基类提供，覆写会丢掉回调与异步支持。
- **配置取值用 `get` 不用 `pop`**：`pop` 会消费实例上的键，第二次调用静默退回默认值，是最难复现的一类 bug。
- **空结果必须提前判空**：星号解包再拉链对空列表直接抛错，用户搜不到词就走这条路。
- **过滤条件要判两级启用**：文档与片段的启用状态不同步，只判一层会漏出脏数据。
- **`IN` 查询不保证顺序**：按次数排好的 ID 要重排，建字典再按序取是最省事的做法。
- **元数据必须对齐**：两路文档的字段与量纲统一，融合才有意义，量纲不同就只按名次算。
- **融合看名次不看分数**：倒数排序用常数压平头部，让两路都认可的文档排到最前，权重调节发言权。

相关度：100%。是否需要继续：否。代码是否可运行：否。
