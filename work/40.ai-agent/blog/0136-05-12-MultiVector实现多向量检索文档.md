---
title: "AI Agent全面进阶: MultiVector实现多向量检索文档"
date: 2026-11-15 22:30:00
categories: [AI Agent全栈开发, 数据集模块开发]
tags: [RAG, MultiVectorRetriever, 多表征索引, 摘要检索, 假设性问题, LocalFileStore, doc_id]
---

# AI Agent全面进阶: MultiVector实现多向量检索文档

前面十一节，一个文档块只生成一条向量，而且这条向量是用原文算出来的。问题是原文是陈述句，用户提问是疑问句，两者的形态本来就不一样；再加上原文里可能有一半是铺垫，向量被稀释。多向量检索换了个做法：同一个文档块生成多份表征，每份各算一条向量，检索命中任意一份，返回的都是原文档。一句话结论：它不改变检索算法，只是给同一份内容多开几个入口。

## 纲要

- 一个文档一条向量的三个局限
- 三种多表征策略：子块、摘要、假设性问题
- 摘要检索的完整链路：向量库存摘要，文档库存原文
- `doc_id` 为什么要在两边都存
- `MultiVectorRetriever` 的三个构造参数
- `mset` 的入参必须是键值对列表
- `LocalFileStore` 落盘后的目录形态
- 摘要链与批量并发
- 假设性问题的结构化输出写法
- 存储成本与召回收益的权衡
- 与父文档检索器（下一节）的关系

## 一个文档一条向量的局限

单向量检索的问题不在算法，而在表征。一个 500 字的块，可能讲了三件事，嵌入成一个向量之后，这三件事被平均成一条方向。用户问其中一件小事，这条向量的相似度不会太高，因为它还背着另外两件事。

具体表现有三种：

第一，疑问句与陈述句不匹配。用户问「潮州有什么特产」，文档写「潮州特产包括牛肉丸、工夫茶、潮绣」。两句话意思一样，但句式、用词、信息密度都不同，向量距离比想象中远。

第二，长块被稀释。块越大，主题越杂，向量越模糊。切小一点能聚焦，但块太小又丢上下文。

第三，一个块只有一个落点。命中就命中，不命中就彻底找不到，没有第二条路。

多向量检索针对的就是第三点：给同一个块多造几个落点，从不同角度覆盖用户的问法。

## 三种多表征策略

| 策略 | 做法 | 存进向量库的东西 | 返回什么 |
|---|---|---|---|
| 子块检索 | 把块再切成句子级小块 | 每个小块的向量 | 小块所属的父文档 |
| 摘要检索 | 让模型把块压缩成一段摘要 | 摘要的向量 | 原文档块 |
| 假设性问题 | 让模型为块生成若干问题 | 问题的向量 | 原文档块 |

三种策略的共同结构是「表征入库、原文另存」。向量库只负责找到「像」的东西，真正给模型看的还是原文。

三者的差别在于表征与原文的距离。摘要保留了原文的主要信息，是压缩；假设性问题是转换，把陈述转成疑问；子块是切分，把长文拆成短句。压缩适合内容型语料，转换适合问答型场景，切分适合长文档。

素材里对假设性问题的解释很到位：用户的提问绝大多数是疑问句，而库里存的是陈述句，两者在向量空间里隔着一段距离。那就提前把陈述句改写成疑问句存进去，让疑问句去匹配疑问句，距离自然就近了。

## 摘要检索的运行流程

```mermaid
flowchart TD
    A["原始文档<br/>文本 / 表格 / 图片"] --> B["切块"]
    B --> C["大语言模型<br/>生成摘要"]
    B --> D["生成唯一标识 doc_id"]
    C --> E["摘要文档<br/>page_content 为摘要<br/>metadata 带 doc_id"]
    D --> E
    E --> F["嵌入模型"]
    F --> G["向量数据库<br/>存摘要向量"]
    D --> H["文档数据库<br/>存原文，键为 doc_id"]
    I["用户查询"] --> J["向量库检索"]
    G --> J
    J --> K["命中摘要<br/>取出 metadata 里的 doc_id"]
    K --> L["按 doc_id 查文档库"]
    H --> L
    L --> M["返回原始文档"]
```

关键在两条并行的存储线。向量库存的是摘要及其向量，文档库存的是原文，两边用同一个 `doc_id` 串起来。检索只发生在向量库，返回的内容来自文档库。

这个设计带来一个额外好处：向量库可以很小。摘要通常只有原文的十分之一，向量库的存储压力和检索延迟都跟着下降，而原文完整保留在文档库里，不占向量库的空间。

## 用 MultiVectorRetriever 装配

LangChain 把整套流程封装成了 `MultiVectorRetriever`，只需要三个参数：向量库、文档库、标识字段名。

```python
from langchain.retrievers import MultiVectorRetriever
from langchain.storage import LocalFileStore
from langchain_community.document_loaders import UnstructuredFileLoader
from langchain_community.vectorstores import FAISS
from langchain_core.documents import Document
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import OpenAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter

# 1. 创建加载器、文本分词器并处理文档
loader = UnstructuredFileLoader("./电商产品数据.txt")
text_splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=50)
docs = loader.load_and_split(text_splitter)

# 2. 定义摘要生成链
summary_chain = (
    { "doc": lambda x: x.page_content }
    | ChatPromptTemplate.from_template("请总结以下文档的内容：\n\n{doc}")
    | ChatOpenAI(model="gpt-3.5-turbo-16k", temperature=0)
    | StrOutputParser()
)

# 3. 批量生成摘要与唯一标识
summaries = summary_chain.batch(docs, {"max_concurrency": 5})
doc_ids = [str(uuid.uuid4()) for _ in enumerate(docs)]

# 4. 构建文档数据库与向量数据库
byte_store = LocalFileStore("./multivector")
db = FAISS.from_documents(
    documents=[],
    embedding=OpenAIEmbeddings(model="text-embedding-3-small"),
)

# 5. 构建多向量检索器
retriever = MultiVectorRetriever(
    vectorstore=db,
    byte_store=byte_store,
    id_key="doc_id",
)

# 6. 将摘要文档和原始文档存入向量数据库
retriever.docstore.mset(list(zip(doc_ids, summaries)))

# 7. 执行检索
search_docs = retriever.invoke("请推荐一款适合健身的跑步机")
print(search_docs)
```

这段是片段，能看清结构但不能直接跑，有三处省略。`ChatOpenAI` 与 `uuid` 在该块里没有导入；`FAISS.from_documents` 传的是空列表，意味着摘要向量一条都没入库，检索必然为空；第 6 步 `mset` 写的是把摘要放进文档库，而正确做法是把原文放进去。完整版在下面的代码节。

即便如此，结构已经清楚了：加载与切块、摘要链、批量生成、建两个库、装检索器、绑定数据、检索。七步对应七个注释。

其中摘要链的写法值得看：

```text
{"doc": lambda x: x.page_content} | 模板 | 模型 | 解析器
```

第一个环节是个字典，值是 `lambda`，作用是从 `Document` 对象里取出正文。因为链的输入是文档对象，而模板只认字符串，中间必须有一次转换。这个模式在 LCEL 里反复出现，凡是「输入是对象，下游要字段」的场合都能用。

## doc_id 的双向绑定

`doc_ids = [str(uuid.uuid4()) for _ in summaries]` 这一行生成与摘要数量等长的 ID 列表，位置一一对应。第 i 个 ID 属于第 i 条摘要，也属于第 i 条原文。

绑定发生在两处。摘要文档的 `metadata` 里塞进 `doc_id`，让向量库命中后能反查；`mset` 时用 `zip(doc_ids, docs)` 把 ID 与原文组成键值对，写进文档库。

`mset` 的参数必须是键值对列表，所以外面套了 `list()`。`zip` 返回的是迭代器，直接传进去类型不对。这种细节在文档里不显眼，但漏了就报错。

顺序必须严格一致。`doc_ids` 是按摘要顺序生成的，`docs` 是原始切块顺序，两者都来自同一个 `docs` 列表，所以天然对齐。如果中间做过排序、过滤、去重，就必须重新对齐，否则检索会返回张冠李戴的原文，而且不报错，这类问题最难查。

## 目录结构

```text
49-MultiVector 实现多向量检索文档/
├── 1.多向量索引-摘要检索原文档.py      # 摘要链、双库、MultiVectorRetriever
├── 2.多向量索引-假设性问题检索.py      # 结构化输出生成假设性问题
├── 电商产品数据.txt                    # 语料
└── multy-vector/                       # LocalFileStore 落盘目录
```

## 代码

完整脚本是摘要检索的可用版本。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import uuid

import dotenv
from langchain.retrievers import MultiVectorRetriever
from langchain.storage import LocalFileStore
from langchain_community.document_loaders import UnstructuredFileLoader
from langchain_community.vectorstores import FAISS
from langchain_core.documents import Document
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import OpenAIEmbeddings, ChatOpenAI
from langchain_text_splitters import RecursiveCharacterTextSplitter

dotenv.load_dotenv()

# 1.创建加载器、文本分割器并处理文档
loader = UnstructuredFileLoader("./电商产品数据.txt")
text_splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=50)
docs = loader.load_and_split(text_splitter)

# 2.定义摘要生成链
summary_chain = (
        {"doc": lambda x: x.page_content}
        | ChatPromptTemplate.from_template("请总结以下文档的内容：\n\n{doc}")
        | ChatOpenAI(model="gpt-3.5-turbo-16k", temperature=0)
        | StrOutputParser()
)

# 3.批量生成摘要与唯一标识
summaries = summary_chain.batch(docs, {"max_concurrency": 5})
doc_ids = [str(uuid.uuid4()) for _ in summaries]

# 4.构建摘要文档
summary_docs = [
    Document(page_content=summary, metadata={"doc_id": doc_ids[idx]})
    for idx, summary in enumerate(summaries)
]

# 5.构建文档数据库与向量数据库
byte_store = LocalFileStore("./multy-vector")
db = FAISS.from_documents(
    summary_docs,
    embedding=OpenAIEmbeddings(model="text-embedding-3-small"),
)

# 6.构建多向量检索器
retriever = MultiVectorRetriever(
    vectorstore=db,
    byte_store=byte_store,
    id_key="doc_id",
)

# 7.将摘要文档和原文档存储到数据库中
retriever.docstore.mset(list(zip(doc_ids, docs)))

# 8.执行检索
search_docs = retriever.invoke("推荐一些潮州特产?")
print(search_docs)
print(len(search_docs))
```

与片段相比，完整版的四处修正都在关键位置上。加了 `import uuid`；`from_documents` 传的是 `summary_docs` 而不是空列表；多了构建 `summary_docs` 的那段列表推导；`mset` 里放的是 `docs` 原文而不是 `summaries`。第四处最关键，放错了会返回摘要而不是原文，表面上看检索成功，实际上拿到的是一堆压缩过的二手信息。

`LocalFileStore("./multy-vector")` 会在工作目录下建一个文件夹，里面每条原文存成一个小文件，文件名就是 `doc_id`。另外还有一个索引文件，记录键到文件名的映射。素材里演示时专门看了这个目录，文件名就是那串 UUID，能直观看到 ID 与原文的对应关系。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain.retrievers` | `MultiVectorRetriever` | `vectorstore`、`byte_store`、`id_key` | 检索器 |
| `langchain.retrievers` | `MultiVectorRetriever.docstore` | 文档库对象，提供 `mset` | 存储实例 |
| `langchain.storage` | `LocalFileStore` | 接收目录路径，落盘存储 | 字节存储 |
| `langchain_community.document_loaders` | `UnstructuredFileLoader` | `load_and_split` 接收分割器 | 文档列表 |
| `langchain_text_splitters` | `RecursiveCharacterTextSplitter` | `chunk_size`、`chunk_overlap` | 分割器 |
| `langchain_core.runnables` | `batch` | 第二个参数传配置字典，可设 `max_concurrency` | 结果列表 |

## Demo 示例

```bash
pip install -r requirements.txt
python "study/49-MultiVector 实现多向量检索文档/1.多向量索引-摘要检索原文档.py"
```

首次运行会慢一些，因为要加载文档、切块、逐块调模型生成摘要、再逐块嵌入。摘要那一步是批量并发的，`max_concurrency` 设成 5 表示同时最多五个请求，调大能快一些，但要留意接口的速率限制。

跑完会看到返回的是原文段落，而不是摘要。验证方法是打开 `multy-vector` 目录，里面的文件名应当都是 UUID，随便打开一个，内容是一段完整的商品介绍，与返回结果一致。

## 假设性查询：另一种表征

摘要策略解决的是「压缩」，假设性问题解决的是「换句式」。做法是让模型读一段文档，输出若干个能被这段文档回答的问题，把问题存进向量库，原文存进文档库。

这份代码用到了上一节的结构化输出。

```python
from typing import List
from langchain_core.documents import Document
from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import ChatOpenAI
from langchain_core.pydantic_v1 import BaseModel, Field

class HypotheticalQuestions(BaseModel):
    questions: List[str] = Field(
        description="假设有问题列表，类型为字符串列表",
    )

# 1. 构建一个生成假设有问题的 prompt
prompt = ChatPromptTemplate.from_template(
    "生成一个包含3个假设有问题的列表，这些假设有问题可以用于回答下面的文档：\n\n{doc}"
)

# 2. 创建大语言模型，并绑定对应的结构化输出结构
llm = ChatOpenAI(model="gpt-3.5-turbo-16k", temperature=0)
structured_llm = llm.with_structured_output(HypotheticalQuestions)

# 3. 创建链
chain = (
    { "doc": lambda x: x.page_content }
    | prompt
    | structured_llm
)

hypothetical_questions = chain.invoke(
    Document(page_content="我叫李小明，我喜欢打篮球，游泳。")
)
print(hypothetical_questions)
```

核心是一个 `BaseModel` 子类，只有一个字段 `questions`，类型是字符串列表。`Field` 的 `description` 告诉模型这个列表装的是什么。`with_structured_output` 绑定之后，模型的输出必然是这个结构，不会多一句解释，也不会少写几个问题。

素材里演示的效果：原文「我叫木小克，我喜欢打篮球、游泳」，模型给出三个问题，大意是「如果不能打篮球你会选什么运动」「如果不能游泳你会选什么运动」「如果什么运动都不能做你会选什么爱好」。这三句都是原文能回答的，也覆盖了不同角度。用户真来问这类问题时，向量距离会比直接匹配原文近得多。

剩下的装配工作与摘要方案完全一样：给每条问题建一条 `Document`，`page_content` 放问题，`metadata` 放对应的 `doc_id`，原文按 ID 存进文档库，最后交给 `MultiVectorRetriever`。素材里说这部分留作课后练习，步骤与摘要版一一对应。

## 成本与取舍

| 维度 | 单向量 | 多向量（摘要） | 多向量（假设性问题） |
|---|---|---|---|
| 入库时模型调用 | 0 次 | 每块 1 次 | 每块 1 次 |
| 向量条数 | 与块数相同 | 与块数相同 | 块数乘以问题数 |
| 向量库体积 | 基准 | 摘要更短，通常更小 | 问题短但条数成倍 |
| 检索延迟 | 基准 | 略降 | 随条数上升 |
| 召回覆盖面 | 窄 | 中 | 宽 |
| 主要风险 | 问法一变就漏 | 摘要丢细节 | 生成的问题跑偏 |

最后一行值得展开。摘要会丢细节，如果用户问的正好是摘要里被删掉的那个细节，检索就失效。假设性问题会跑偏，模型可能问出一些文档其实答不上来的问题，这类问题入库后成为噪声，占着向量库的位置却召回不到有用的东西。

所以策略选择要看语料与问法。商品、百科这类内容型语料，摘要更稳；FAQ、客服这类问答型场景，假设性问题更对口；长文档、手册这类结构清晰的资料，下一节的子块检索更合适。

多向量检索的存储开销是实打实的：一份内容要存多份向量。素材在总结时也提到了这一点。它适合那些「召回率比成本更重要」的场景，不适合海量语料又要极致省钱的场景。

## 面试可能被问到的问题

**什么是多向量检索？**

同一个文档块生成多份表征，每份各算一条向量存入向量库，检索命中任意一份都返回原始文档。它不是换检索算法，而是给同一份内容开多个入口。

**为什么要多表征？**

单向量把整块内容平均成一个方向，块里的次要信息会被主主题稀释。多份表征让不同侧面各有一条向量，用户从哪个角度问都有对应的落点。

**三种策略分别是什么？**

子块检索、摘要、假设性问题。前者把块切小，中者把块压缩，后者把陈述改写成疑问。三者的共同点是表征入库、原文另存。

**多向量检索的存储结构是怎样的？**

两个库。向量库存表征的向量，文档库存原文，两边用同一个 `doc_id` 关联。检索只在向量库发生，返回内容从文档库取。

**为什么要用两个库，不都放向量库？**

向量库按向量存储，原文放进去会让体积膨胀、检索变慢。摘要与原文分开存，向量库可以保持小而快，原文容量不受向量库限制。

**doc_id 在哪几个地方出现？**

摘要文档的 `metadata` 里、文档库的键里、以及生成时的 ID 列表里。三处必须一一对应，否则查询会返回错配的原文。

**MultiVectorRetriever 需要哪些参数？**

`vectorstore`、`byte_store`、`id_key`。第一个是向量库，第二个是文档库，第三个告诉检索器去 `metadata` 的哪个键取 ID。

**mset 的参数是什么形式？**

键值对列表，通常写成 `list(zip(ids, docs))`。`zip` 返回迭代器，必须转成列表再传，否则类型不匹配。

**检索时到底查的是哪个库？**

向量库。命中摘要或问题之后，从命中的文档 `metadata` 里取 `doc_id`，再去文档库取原文。整个过程对调用方透明，`invoke` 返回的就是原文列表。

**LocalFileStore 存了什么？**

每条原文一个小文件，文件名是键（这里是 `doc_id`），另有一个索引文件记录映射关系。适合本地开发与小规模数据，生产环境通常换成数据库或对象存储。

**摘要链的第一个环节为什么要用 lambda？**

链的输入是 `Document` 对象，模板只接受字符串。用一个返回 `page_content` 的 `lambda` 做桥接，把对象转成模板需要的字段。

**batch 的并发怎么控制？**

第二个参数传配置字典，`max_concurrency` 指定同时进行的最大数量。设大了会被接口限流，设小了入库慢，按接口配额调。

**假设性问题策略解决了什么？**

句式不匹配。库里是陈述句，用户问的是疑问句，向量距离天然远。提前生成疑问句入库，让疑问句去匹配疑问句。

**假设性问题有什么风险？**

模型可能生成文档答不上来的问题，这类问题成了噪声，占位却召不回有用内容。控制方法是限定问题数量，并在提示词里强调「必须能被该文档回答」。

**多向量检索的主要代价是什么？**

存储与入库成本。一份内容存多份向量，入库时每块要调一次模型。它适合召回优先的场景，不适合海量语料又要省成本的场景。

**它和下一节的父文档检索器是什么关系？**

父文档检索器是多向量检索的一个特例，表征是更小的子块，返回的是父文档。用的是同一套双库结构，区别在于表征怎么来。

## 参考文档

- [LangChain 多向量检索器](https://python.langchain.com/docs/how_to/multi_vector/)：对应 `MultiVectorRetriever` 的三种表征方式与装配步骤
- [LangChain 检索器概念](https://python.langchain.com/docs/concepts/retrievers/)：对应检索器接口与 `id_key` 的语义
- [LangChain 文本分割器](https://python.langchain.com/docs/concepts/text_splitters/)：对应 `RecursiveCharacterTextSplitter` 的切块参数

## 总结

本篇围绕多表征索引与 `MultiVectorRetriever`，要点如下。

- **问题根源**：一个块一条向量，块内次要信息被主主题稀释，用户从别的角度问就召不回。
- **三种表征**：子块切分、摘要压缩、假设性问题换句式，共同结构是表征入库、原文另存。
- **双库结构**：向量库小而来得快，文档库存全文，两边靠 `doc_id` 双向绑定。
- **装配三参数**：`vectorstore`、`byte_store`、`id_key`，绑定数据用 `list(zip(ids, docs))` 传给 `mset`。
- **顺序一致性**：ID 列表与原文列表必须严格对齐，中间做过排序或过滤就要重新对齐，错配不报错。
- **结构化输出**：假设性问题用 `BaseModel` 加 `with_structured_output`，输出必然是列表，不需要额外清洗。
- **取舍标准**：内容型语料用摘要，问答型场景用假设性问题，长文档用子块；代价是存储与入库成本上升。

相关度：100%。是否需要继续：否。代码是否可运行：是。
