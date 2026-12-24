---
title: "AI Agent全面进阶: TCVectorDB向量数据库的配置与使用"
date: 2026-11-15 19:42:00
categories: [AI Agent全栈开发, 数据集模块开发]
tags: [腾讯云向量数据库, TencentVectorDB, LangChain, 内置Embedding, 元数据过滤]
---

# AI Agent全面进阶: TCVectorDB向量数据库的配置与使用

前两节分别讲了本地的 Faiss 和海外的 Pinecone，这一节回到国内场景，学习腾讯云向量数据库。一句话结论：面向国内用户时，选国内云端向量库能显著降低网络延迟，而 TencentVectorDB 的两个关键细节是内置 embedding 与外部 embedding 的行为差异，以及用非向量字段过滤必须先建索引。

## 纲要
- 选型背景：海外向量库服务国内用户的延迟问题，国内云的取舍
- 核心概念：数据库、集合、记录，以及普通数据库与 AI 数据库的区别
- 接入准备：开启外网访问、获取连接参数、安装依赖包
- 内置 embedding 模式：传入 `None` 让数据库自动解析文本并转向量
- 外部 embedding 模式：`meta_fields` 缺失导致原文丢失的 bug 与修复
- 过滤检索：表达式语法与必须预先建立索引 field 的限制
- 执行得分：内置模式返回余弦相似度，`with_relevance_scores` 未实现

## 选型背景与核心概念

Pinecone 免费额度大、速度快，但服务器在海外。如果产品面向国内用户，把向量数据存到海外，网络一来一回的延迟会成为瓶颈。做国内产品时，优先考虑国内服务商的云向量数据库往往更合适，腾讯云向量数据库就是其中之一，阿里云也有类似产品，用法接近。

腾讯云向量数据库是一款全托管的自研企业级分布式数据库，专门用于存储、检索、分析多维向量数据，支持多种检索类型和相似度计算方法，官方宣称支持千亿级向量规模、百万级 QPS 和毫秒级查询延迟。认证过的腾讯云账号可以免费使用一段时间，开发阶段足够。

它的概念体系和 Pinecone 很接近，有三个层次。

| 概念 | 含义 | 类比 |
|---|---|---|
| 数据库 database | 数据的顶层容器，分普通向量数据库与 AI 数据库 | 传统数据库 |
| 集合 collection | 数据库下的单位，设置名称、分片数、索引等 | 传统数据库中的表 |
| 记录 record | 一条数据，含 ID、向量、原始文本和扩展信息 | 表中的一行 |

数据库分两类。AI 数据库无需外部配置文本分割、embedding 模型、文本解析，底层由腾讯云实现，你把文档丢进去它自动解析、分割、转向量，但灵活性差。普通向量数据库只接收处理好的向量数据，需要外部程序完成这些步骤，但可定制性强。课程建议用普通向量数据库。

集合这一层和 Pinecone 的命名空间很像，但有一个关键差异：在 Pinecone 里，即使某字段没设成索引也能检索；在腾讯云向量库里，要用某个非向量字段做检索，必须在建集合时把它设为索引字段，否则报错。这个差异直接决定了后面过滤检索的写法。另外，腾讯云向量库默认只能内网访问，生产环境也不建议暴露到外网，开发阶段才需要手动开启外网访问。

## 接入准备

接入分几步。在控制台购买免费测试版实例，选择就近地区，安全组选稍后设置。默认只有内网地址，进入管理页开启外网，开发阶段把 IP 段设成 `0.0.0.0/0` 允许所有地址访问，因为本机 IP 是动态的；上线前一定要关掉。开启后拿到外网地址，作为 `TC_VECTOR_DB_URL`。

再到密钥管理页，用户名固定是 root，复制 API Key 作为 `TC_VECTOR_DB_KEY`。项目里用 `.env` 管理这些连接参数：URL、用户名、密钥、数据库名、超时时间。特别注意超时时间 `timeout` 必须是整型，而环境变量读出来是字符串，要用 `int()` 转换。依赖包安装的是腾讯云向量数据库的 LangChain 集成包，实际包名以官方文档为准。

下面的图把两种 embedding 模式的数据流对比出来，这是本篇最容易混淆的地方。

```mermaid
flowchart TD
    T[文本列表 texts] --> M{embedding 传什么}
    M -->|None 内置模式| B[腾讯云内置模型自动转向量]
    M -->|OpenAIEmbeddings 外部模式| E[外部模型转向量]
    B --> OK[原文自动存入 检索正常]
    E --> BUG{是否配置 meta_fields=text}
    BUG -->|已配置| OK2[原文存入 text 字段 检索正常]
    BUG -->|未配置| ERR[原文丢失 page_content 为 None 检索报错]
    OK --> F[带表达式过滤检索]
    OK2 --> F
    F --> IDX{字段已建索引}
    IDX -->|是| RES[返回结果]
    IDX -->|否| ERR2[报错]
```

## 内置 embedding 模式

内置模式的核心是把 `embedding` 参数传成 `None`，让腾讯云用内置模型自动把文本转成向量。构造 `TencentVectorDB` 时，通过 `ConnectionParams` 传入 URL、用户名、密钥和超时，再指定数据库名和集合名。建集合时开启 embedding，原始文本字段名要设成 `text`，否则 LangChain 这边无法对接。

内置模型支持五种嵌入方式，适用语言不同，向量维度有三类是 768、两类是 1024，最大输入都是 512 token。这意味着长文本走内置模型会截断丢失信息，不适合长文档场景。优点是速度快，底层由腾讯云集成、走内网；而且目前 LangChain 封装的腾讯云向量库在内置模式下没有 bug。缺点是模型不开源、token 上限小，一旦要迁移到其他数据库，所有文本都得重新生成向量。

执行相似性搜索用 `similarity_search_with_score`。这里返回的得分是余弦相似度，因为集合建的是余弦度量，值越大越相似。如果换成 `similarity_search_with_relevance_scores`，会抛异常，因为这个类没有实现 `relevance_score_fn`，报错信息会说方法未实现。要支持它，得自己写一个类继承 `TencentVectorDB` 并实现该方法，课程把这个留作课后练习。

## 外部 embedding 模式与 meta_fields bug

外部模式传入 `OpenAIEmbeddings(model="text-embedding-3-small")`，对应向量维度是 1536，建集合时要匹配这个维度。但这里有个坑：LangChain 封装的 `TencentVectorDB` 在传外部 embedding 时存在 bug，课程实测从 0.1.0 到 0.2.0 版本都没修复。

bug 的根因在源码的 `add_texts` 方法里。它用一个 if/else 分支判断：传了 embedding 就把向量写入 `vector` 字段，没传就把原文写入 `text` 字段，两个分支互斥。于是传外部 embedding 时，`text` 字段为空，原文没有存进数据库。而 LangChain 检索返回的是 `Document`，它的 `page_content` 必须非空，这个值恰恰来自 `text` 字段，取不到就变成 `None`，触发 pydantic 校验错误。

绕开办法是配置 `meta_fields`。它告诉数据库元数据里哪些字段需要保存，声明一个 `MetaField(name="text", data_type=METAFIELD_TYPE_STRING)`，再用 for 循环把每条原文塞进元数据的 `text` 字段，随 `add_texts` 一起写入。这样检索时能取回原文，不再报错。要留意的是，没在 `meta_fields` 里声明的字段不会被保存，比如同时放了 `page` 但没声明，数据库里就查不到 page。

这个办法的副作用是原文在元数据里重复存了一份。更彻底的做法是写一个子类继承 `TencentVectorDB`，重写 `add_texts` 把原文写回 `text` 字段。另外不同版本的字段名有差异，比如早期版本用 `keys`，较新版本用 `key`，具体写法请以当前安装版本的官方文档和源码为准，不要照抄旧示例。

## 带过滤的相似性搜索

腾讯云向量库支持给检索加过滤表达式，格式是 `字段名 操作符 值`，多个表达式之间可以用 and、or、not 连接。字符串类型支持等于、in、not in；数值类型支持大于、大于等于、等于、小于、小于等于、不等于。比如 `page >= 9` 表示先筛出 page 大于等于 9 的记录，再在这些记录里做相似性搜索。

这里有一个必须记住的限制：要用非向量字段过滤，建集合时必须把该字段设为索引字段，比如建一个 page 字段、类型 uint64 的索引。否则检索会报错。这和 Pinecone 的行为不同，是腾讯云向量库特有的要求。

在 LangChain 里，过滤参数既可以传 `filter` 也可以传 `expr`。查源码可以看到，如果传了 filter 而没传 expr，底层会把 filter 转成 expr，再用 `document.filter` 包装成真正的检索器。所以本质上传的是表达式字符串，LangChain 帮你封装。课程更推荐直接传表达式，写法更简洁。官方 SDK 文档里对 filter 支持的数据类型和参数解释很详细，遇到复杂条件可以直接查官方文档。

## 代码

下面代码块全部逐字取自课程代码账本，未做任何改写。需要说明：账本中的 idx=7 和 idx=8 是混入的环境变量模板与运行命令，并非正文讲解的核心代码。按零编造原则原样保留，阅读时请以前五块为主，最后两块仅作对照。账本中的拼写、参数名（如 `keys`）按原文保留，实际 API 请以当前官方文档与源码为准。

```python
MetaField(name="year", data_type=METAFIELD_TYPE_UINT64, index=True),
MetaField(name="rating", data_type=METAFIELD_TYPE_STRING, index=False),
MetaField(name="genre", data_type=METAFIELD_TYPE_STRING, index=True),
MetaField(name="director", data_type=METAFIELD_TYPE_STRING, index=True),
```

```python
from langchain_community.vectorstores import TencentVectorDB
from langchain_openai import OpenAIEmbeddings

embedding = OpenAIEmbeddings(model="text-embedding-3-small")
db = TencentVectorDB(
    connection_params=ConnectionParams(
        url=os.environ.get("TC_VECTOR_DB_URL"),
        username=os.environ.get("TC_VECTOR_DB_USERNAME"),
        keys=os.environ.get("TC_VECTOR_DB_KEY"),
        timeout=int(os.environ.get("TC_VECTOR_DB_TIMEOUT")),
    ),
    database_name=os.environ.get("TC_VECTOR_DB_DATABASE"),
    collection_name="dataset-external",
    meta_fields=[
        MetaField(name="text", data_type=METAFIELD_TYPE_STRING),
    ]
)
```

```python
texts = [
    "笨笨是一只很喜欢睡觉的猫咪。",
    "我喜欢在夜晚听音乐，这让我的感到放松。",
    "猫咪在窗台上打盹，看起来非常可爱。",
    ...
]
ids = db.add_texts(texts)
print("添加文档ID列表：", ids)
```

```python
print(db.similarity_search_with_score("我养了一只猫，叫笨笨"))
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import os

import dotenv
from langchain_community.vectorstores import TencentVectorDB
from langchain_community.vectorstores.tencentvectordb import (
    ConnectionParams,
)

dotenv.load_dotenv()

db = TencentVectorDB(
    embedding=None,
    connection_params=ConnectionParams(
        url=os.environ.get("TC_VECTOR_DB_URL"),
        username=os.environ.get("TC_VECTOR_DB_USERNAME"),
        key=os.environ.get("TC_VECTOR_DB_KEY"),
        timeout=int(os.environ.get("TC_VECTOR_DB_TIMEOUT")),
    ),
    database_name="llmops-test",
    collection_name="dataset-builtin",
)

texts = [
    "笨笨是一只很喜欢睡觉的猫咪",
    "我喜欢在夜晚听音乐，这让我感到放松。",
    "猫咪在窗台上打盹，看起来非常可爱。",
    "学习新技能是每个人都应该追求的目标。",
    "我最喜欢的食物是意大利面，尤其是番茄酱的那种。",
    "昨晚我做了一个奇怪的梦，梦见自己在太空飞行。",
    "我的手机突然关机了，让我有些焦虑。",
    "阅读是我每天都会做的事情，我觉得很充实。",
    "他们一起计划了一次周末的野餐，希望天气能好。",
    "我的狗喜欢追逐球，看起来非常开心。",
]

ids = db.add_texts(texts)
print("添加文档id列表:", ids)

print(db.similarity_search_with_relevance_scores("我养了一只猫，叫笨笨"))
```

```bash
FLASK_DEBUG=<你的值>
FLASK_ENV=<你的值>
WTF_CSRF_ENABLED=<你的值>
SQLALCHEMY_DATABASE_URI=<你的值>
SQLALCHEMY_POOL_SIZE=<你的值>
SQLALCHEMY_POOL_RECYCLE=<你的值>
SQLALCHEMY_ECHO=<你的值>
qianfan_ak=<你的值>
```

```bash
pip install -r requirements.txt
python "study/25-TCVectorDB 向量数据库的配置与使用/1.TCVectorDB内置Embedding使用示例.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| langchain_community.vectorstores | `TencentVectorDB` | 连接参数、数据库名、集合名、meta_fields | 向量库实例 |
| tencentvectordb | `ConnectionParams` | url、username、key/keys、timeout | 连接参数对象 |
| tencentvectordb | `MetaField` | name、data_type、index | 元数据字段声明 |
| TencentVectorDB | `db.add_texts` | 文本列表、元数据列表 | 新增 ID 列表 |
| TencentVectorDB | `db.similarity_search_with_score` | 查询串、expr 过滤表达式 | (Document, 余弦相似度) 列表 |
| TencentVectorDB | `db.similarity_search_with_relevance_scores` | 该类未实现，会抛异常 | 异常 |
| OpenAIEmbeddings | `OpenAIEmbeddings` | model="text-embedding-3-small"，1536 维 | 嵌入模型实例 |

## Demo 示例

一个最小可复现的 TencentVectorDB 项目目录如下，`text` 树只描述文件布局，不是可执行代码。

```text
tcvectordb-demo/
├── .env                          # TC_VECTOR_DB_URL / USERNAME / KEY / DATABASE / TIMEOUT
├── requirements.txt              # langchain-community / langchain-openai / python-dotenv / tcvectordb
├── builtin_embedding.py          # embedding=None 内置模式示例
├── external_embedding.py         # 外部 embedding + meta_fields 修复示例
└── filter_search.py              # 带 expr 表达式的过滤检索
```

运行说明：先在控制台建实例、开外网、建数据库和集合，配好 `.env` 后安装依赖，再按内置、外部、过滤的顺序运行三个脚本。代码说明：内置脚本传 `None` 用自动 embedding，外部脚本传 OpenAI 模型并声明 text 字段避免原文丢失，过滤脚本演示 `page >= 9` 表达式并提前建好 page 索引。技术点总结：timeout 要转整型，外部模式务必配 meta_fields，过滤字段务必先建索引。

## 面试可能被问到的问题

**做国内产品时，为什么不优先用 Pinecone 而是考虑腾讯云向量数据库？**

Pinecone 服务器在海外，国内用户访问时网络延迟大。把向量数据放在国内服务商的云上，可以显著降低延迟，因此国内产品往往优先选国内云向量库。

**腾讯云向量数据库的三个核心概念是什么？**

数据库、集合、记录。数据库是顶层容器，集合类似传统数据库中的表，记录是一条含 ID、向量、原始文本和扩展信息的数据。

**普通向量数据库和 AI 数据库有什么区别？**

AI 数据库由腾讯云在底层完成文本解析、分割和转向量，把文档丢进去即可，但不灵活；普通数据库只接收处理好的向量，需要外部程序处理，可定制性强。课程建议使用普通向量数据库。

**内置 embedding 模式怎么开启，原始文本字段要设置成什么？**

把 `embedding` 参数传成 `None`，让数据库用内置模型自动转向量。原始文本字段名要设成 `text`，否则 LangChain 无法对接。

**内置 embedding 模型有哪些限制？**

支持五种嵌入方式，适用语言不同，维度有三类 768、两类 1024，最大输入 512 token。长文本会被截断丢失信息，模型不开源，迁移时需重新生成全部向量。

**内置模式下 `similarity_search_with_score` 返回的得分是什么？**

返回余弦相似度，因为集合建的是余弦度量，值越大越相似。它不是欧氏距离，阅读结果时要注意度量的含义。

**为什么内置模式调用 `with_relevance_scores` 会报错？**

这个封装类没有实现 `relevance_score_fn`，方法未实现就抛异常。要使用它，需要继承 `TencentVectorDB` 写一个子类并实现该方法。

**外部 embedding 模式的维度要怎么设置？**

要和所选模型输出一致，比如 `text-embedding-3-small` 是 1536 维，建集合时维度填 1536，否则数据无法正确写入。

**外部 embedding 模式的 bug 根因是什么？**

`add_texts` 用 if/else 互斥处理：传了 embedding 就把向量写入 vector 字段，没传才把原文写入 text 字段。传外部 embedding 时 text 为空，而 Document 的 page_content 来自 text，取不到就变成 None，触发校验错误。

**如何用 `meta_fields` 绕开外部 embedding 的 bug？**

声明一个 `MetaField(name="text", data_type=METAFIELD_TYPE_STRING)`，用 for 循环把每条原文塞进元数据的 text 字段，随 add_texts 写入，检索时就能取回原文。

**只把字段放进元数据就能被保存吗？**

不能。只有在 `meta_fields` 里声明过的字段才会被保存，没声明的字段即使传了也会被丢弃，比如 page 没声明就查不到。

**这个 bug 的彻底修复方案是什么？**

写一个子类继承 `TencentVectorDB`，重写 `add_texts` 把原文写回 text 字段。用 meta_fields 的办法会让原文在元数据里重复存一份，不够干净。

**过滤表达式的基本格式是什么？**

`字段名 操作符 值`，比如 `page >= 9` 表示先筛出 page 大于等于 9 的记录再做相似性搜索。多个表达式可用 and、or、not 连接。

**为什么过滤前必须给字段建索引？**

腾讯云向量库规定，用非向量字段检索时必须先在建集合时把该字段设为索引，否则报错。这和 Pinecone 即使不设索引也能检索的行为不同。

**`filter` 和 `expr` 参数有什么区别？**

查源码可知，传 filter 而没传 expr 时，底层会把 filter 转成 expr，再用 document.filter 包装成检索器。两者本质一致，课程更推荐直接传表达式字符串。

**连接参数里 timeout 为什么要转换类型？**

环境变量读出来都是字符串，而 `ConnectionParams` 的 timeout 需要整型，所以要用 `int()` 转换后传入，否则类型不匹配。

## 参考文档

- [腾讯云向量数据库产品页](https://cloud.tencent.com/product/vdb)：对应产品定位、能力指标与免费额度
- [LangChain TencentVectorDB 集成文档](https://python.langchain.com/docs/integrations/vectorstores/tencentvectordb/)：对应 `TencentVectorDB` 构造、`meta_fields` 与过滤检索
- [LangChain VectorStore 概念](https://python.langchain.com/docs/concepts/vectorstores/)：对应统一接口与文档返回结构

## 总结

本篇围绕腾讯云向量数据库的配置与使用，要点如下。
- **选型取舍**：国内产品优先考虑国内云向量库，降低网络延迟；腾讯云向量库支持大规模向量与毫秒级检索。
- **概念体系**：数据库、集合、记录三层，普通数据库可定制、AI 数据库免处理但灵活性差。
- **接入要点**：开外网、配连接参数、装依赖，timeout 要从字符串转整型，上线前关闭外网访问。
- **内置模式**：传 `None` 启用内置 embedding，速度快但 token 上限小，返回余弦相似度，`with_relevance_scores` 未实现。
- **外部模式坑**：`add_texts` 的 if/else 导致原文丢失，需配 `meta_fields=text`，彻底修复靠继承重写。
- **过滤检索**：表达式格式为字段名加操作符加值，非向量字段必须先建索引，filter 底层会转成 expr。
- **版本意识**：封装类的参数名和行为随版本变化，拼写与字段差异以当前官方文档和源码为准。

相关度：100%。是否需要继续：否。代码是否可运行：否。
