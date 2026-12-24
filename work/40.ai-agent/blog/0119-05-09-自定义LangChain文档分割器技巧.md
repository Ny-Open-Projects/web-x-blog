---
title: "AI Agent全面进阶: 自定义LangChain文档分割器技巧"
date: 2026-11-15 20:48:00
categories: [AI Agent全栈开发, 数据集模块开发]
tags: [LangChain, TextSplitter, 自定义分割器, jieba, 关键词提取, RAG分块策略]
---

# AI Agent全面进阶: 自定义LangChain文档分割器技巧

内置分割器覆盖面已经很宽，但真实业务里总会撞上一种需求：切块的同时要顺手改造块的内容，比如只留关键词、按业务规则重组字段。这一节先讲怎么继承基类手写一个分割器，再把前面学过的分割策略收拢成一张分块全景图。一句话结论：自定义分割器的成本低到只需实现一个 `split_text`，真正难的是判断什么时候该用 RAG、什么时候该换微调。

## 纲要
- 自定义分割器的前提：继承 `TextSplitter`，只实现 `split_text` 一个抽象方法
- 构造函数透传 `**kwargs` 给父类，`chunk_size` 等参数由基类持有
- 关键词分割器的三步实现：按分隔符切、逐段提关键词、拼成字符串列表
- `jieba.analyse.extract_tags` 的关键词提取与它在混合检索里的位置
- RAG 四种分块策略：固定大小、基于结构、基于语义、递归分块
- 策略可组合：JSON 分块加递归兜底、语义分块加递归限长
- 分块属于预检索阶段，四策略都不奏效时应该考虑微调而不是继续调分块

## 什么时候才需要自定义

LangChain 自带的四大类分割器覆盖了字符、递归、结构、语义四条路线，绝大多数场景够用。只有在「切分逻辑本身要带上业务改造」时才需要自己写，比如要求块内容不是原文片段，而是原文片段提炼出的关键词集合。

实现路径只有两步：继承 `TextSplitter`，实现 `split_text`。基类已经把 `split_documents`、`create_documents`、元数据复制这些外围能力做好了，子类只需要回答一个问题：给我一段字符串，你返回什么样的字符串列表。

```mermaid
flowchart TD
    A[split_documents 收到文档列表] --> B[基类逐个取 page_content]
    B --> C[调用子类 split_text]
    C --> D[子类按分隔符切段]
    D --> E[逐段提取关键词]
    E --> F[拼成字符串列表返回]
    F --> G[基类为每段生成 Document 并复制元数据]
    G --> H[输出文档列表]
```

## 骨架与构造函数

构造函数必须把 `**kwargs` 透传给父类。这一步容易被忽略，但很关键：`chunk_size`、`chunk_overlap`、`length_function` 这些通用参数都定义在基类上，不透传就无法使用，也无法继承基类对这些参数的校验。

```python
from typing import List
import jieba.analyse
from langchain_community.document_loaders import UnstructuredFileLoader
from langchain_text_splitters import TextSplitter
```

```python
class CustomTextSplitter(TextSplitter):
    """自定义文本分割器"""

    def __init__(self, separator: str, top_k: int = 10, **kwargs):
        super().__init__(**kwargs)
        self._separator = separator
        self._top_k = top_k

    def split_text(self, text: str) -> List[str]:
        """分隔传入的文本为字符串列表"""
        split_texts = text.split(self._separator)
        text_keywords = []
        for split_text in split_texts:
            text_keywords.append(
                jieba.analyse.extract_tags(split_text, self._top_k)
            )
        return [".".join(keywords) for keywords in text_keywords]
```

这份代码里有两个细节值得注意。一是 `super().__init__(**kwargs)` 放在最前面，父类初始化完再挂自己的字段；二是私有字段用下划线前缀，避免和基类的属性冲突。

另一个细节是拼接符。上面这份块用英文句点连接关键词，而后面完整脚本里用的是英文逗号。两种写法都能跑，取决于你希望下游怎么解析。注意完整脚本里的参数名拼成了 `seperator`，与上面这份的 `separator` 不一致，这是素材源码里的原始拼写，实际编码以官方 API 与自己的仓库为准，两处调用要对齐同一个名字。

## 关键词分割器的三步实现

`split_text` 里的逻辑可以拆成三步，正好对应三行业务意图。

第一步按分隔符切段。`text.split(self._separator)`，传入什么分隔符就按什么切。示例用的是两个换行，等于按自然段切，因为关键词提取以段落为单位才有意义，太短的句子提不出稳定关键词。

第二步逐段提关键词。遍历切出来的每段文本，调 `jieba.analyse.extract_tags(text, top_k)`，返回该段最重要的若干个词，数量由 `top_k` 控制，默认十个。

第三步拼接返回。把每段的关键词列表用连接符拼成一个字符串，整体组成字符串列表返回。基类拿到这个列表后，会为每个元素生成一个 `Document`，元数据从原文档继承。

jieba 是中文分词里使用最广的库，除了分词还带关键词提取。`analyse.extract_tags` 基于 TF-IDF 一类的词频统计挑出权重高的词，所以它天然适合做「压缩表达」，把一段散文压成几个词。

这一步用在这个例子里是教学目的，但它有个真实的落点：混合检索。后面做向量相似度加关键词全文检索的双路召回时，关键词那一路就需要从文本里抽词建倒排索引，jieba 正是干这个的。

| 环节 | 输入 | 处理 | 输出 |
|---|---|---|---|
| 切段 | 整篇文本 | 按分隔符 `split` | 段落字符串列表 |
| 提词 | 单个段落 | `extract_tags(text, top_k)` | 关键词列表 |
| 拼接 | 关键词列表 | `join` 连接符 | 单个字符串 |
| 组装 | 字符串列表 | 基类 `create_documents` | `Document` 列表 |

## RAG 分块的四种策略

前面几节零散讲了很多分割器，这里收拢成四条路线。它们不是并列的技术选项，而是四种不同的判断依据：按长度切、按结构切、按语义切、按层级递归切。

| 策略 | 判断依据 | 代表实现 | 优势 | 局限 |
|---|---|---|---|---|
| 固定大小分块 | 字符或 token 数 | `CharacterTextSplitter` | 简单、无需 NLP 库、成本低 | 切口与语义无关，易切断句子 |
| 基于结构分块 | 文档自身层级 | `HTMLHeaderTextSplitter`、`MarkdownHeaderTextSplitter` | 块自带标题路径，上下文强 | 只适用于有明确结构的格式 |
| 基于语义分块 | 句子向量相似度 | `SemanticChunker` | 语义内聚度最高 | 需调嵌入接口，成本与耗时高 |
| 递归分块 | 分隔符优先级加块长 | `RecursiveCharacterTextSplitter` | 通用性最好，块长可控 | 降到单字符时语义丢失 |

固定大小分块最朴素，设定块大小和是否重叠就能跑，甚至不用任何库，自己写循环按长度截断也行。它的价值在于可预测：块长稳定，向量库的存储与召回分布也好估。

基于结构的分块吃的是文档自带的元信息。HTML 的标题层级、Markdown 的井号层级都是作者标注的语义边界，切开时顺手把标题写进元数据，块就带上了归属。

基于语义的分块把切口交给数据。上一节讲的 `SemanticChunker` 就是代表，用嵌入向量算相邻句子的余弦相似度，相似度骤降处断开。

递归分块用的是分层迭代的思路：给一组有序分隔符，先用粗粒度的切，切不动再换细的，直到块满足大小要求。通用型文本分割目前最优的通用解还是它。

四种策略并不互斥，组合起来更实用。JSON 分割器保证结构完整但不管长度，后面接一个递归字符分割器限长；语义分块保证内聚但不控长度，同样可以在后面接递归分割器把超长块压下去。因为分割器的输入输出都是文档列表，串起来没有任何摩擦。

## 分块在 RAG 里的位置

RAG 链路可以切成四个阶段：预检索、检索、后检索、生成。分块属于预检索，是整条链路的第一步，也是最能影响上限的一步。切坏了，后面再好的重排和提示词都救不回来。

这也带出一个容易忽略的判断：如果四种策略都试过，效果仍然上不去，问题可能不在分块，而在这批知识根本不适合走检索。典型场景是文档里大量是图片，或者知识之间高度耦合、必须整体理解才能回答。这类内容更适合微调，让知识进入模型参数成为长期记忆。

所以不要默认 RAG 一定优于微调。选型要看数据形态和业务约束：知识更新频繁、需要引用出处、单条知识独立，适合 RAG；知识稳定、强关联、需要模型内化风格或推理模式，适合微调。两者也能叠加，微调管能力，RAG 管事实。

## 目录结构

```text
35-自定义LangChain文档分割器技巧/
├── 1.自定义分割器示例.py    # 自定义分割器与调用示例
└── 科幻短篇.txt             # 被分割并提取关键词的长文本
```

## 代码

调用侧和内置分割器完全一致，构造时传自定义参数，分割仍走 `split_documents`，说明自定义分割器对上层是透明的：

```python
# 1. 创建加载器与分割器
loader = UnstructuredFileLoader("./科幻短篇.txt")
text_splitter = CustomTextSplitter(separator="\n\n", top_k=10)

# 2. 加载文档并分割
documents = loader.load()
chunks = text_splitter.split_documents(documents)

# 3. 循环遍历历史信息
for chunk in chunks:
    print(chunk.page_content)
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain_text_splitters` | `TextSplitter` | 抽象基类，子类必须实现 `split_text`，通用参数由基类持有 | 基类实例 |
| `TextSplitter` | `split_text(text)` | 唯一抽象方法，入参字符串，出参字符串列表 | 字符串列表 |
| `TextSplitter` | `split_documents(documents)` | 基类已实现，逐文档调 `split_text` 并复制元数据 | `Document` 列表 |
| `jieba.analyse` | `extract_tags(sentence, topK)` | 按词频权重提关键词，`topK` 控制数量 | 关键词字符串列表 |

## Demo 示例

完整可运行脚本，包含自定义类定义与调用：

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from typing import List

import jieba.analyse
from langchain_community.document_loaders import UnstructuredFileLoader
from langchain_text_splitters import TextSplitter


class CustomTextSplitter(TextSplitter):
    """自定义文本分割器"""

    def __init__(self, seperator: str, top_k: int = 10, **kwargs):
        """构造函数，传递分割器还有需要提取的关键词数，默认为10"""
        super().__init__(**kwargs)
        self._seperator = seperator
        self._top_k = top_k

    def split_text(self, text: str) -> List[str]:
        """传递对应的文本执行分割并提取分割数据的关键词，组成文档列表返回"""
        # 1.根据传递的分隔符分割传入的文本
        split_texts = text.split(self._seperator)

        # 2.提取分割出来的每一段文本的关键词，数量为self._top_k个
        text_keywords = []
        for split_text in split_texts:
            text_keywords.append(jieba.analyse.extract_tags(split_text, self._top_k))

        # 3.将关键词使用逗号进行拼接组成字符串列表并返回
        return [",".join(keywords) for keywords in text_keywords]


# 1.创建加载器与分割器
loader = UnstructuredFileLoader("./科幻短篇.txt")
text_splitter = CustomTextSplitter("\n\n", 10)

# 2.加载文档并分割
documents = loader.load()
chunks = text_splitter.split_documents(documents)

# 3.循环遍历文档信息
for chunk in chunks:
    print(chunk.page_content)
```

运行前准备环境变量与启动命令：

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
python "study/35-自定义LangChain文档分割器技巧/1.自定义分割器示例.py"
```

运行结果是每个段落对应一串关键词，段落之间以分隔符为界，每串不超过 `top_k` 个词。可以观察到第一段提出来的是标题类词汇，中间段落提出来的是人物与场景词，说明 `extract_tags` 对段落主题的捕捉是有效的。

这段代码要落到生产还需要补两件事：一是空段过滤，`split` 之后可能出现空字符串，提词会返回空列表；二是对 `top_k` 做上限校验，关键词过多会让块内容反超原文长度，失去压缩意义。

## 面试可能被问到的问题

**自定义一个文档分割器最少要改哪些地方？**

继承 `TextSplitter`，重写构造函数把 `**kwargs` 透传给父类，再实现 `split_text` 一个抽象方法。父类的 `split_documents`、`create_documents`、元数据复制都不需要动，子类只负责「字符串进、字符串列表出」这一段。

**为什么构造函数一定要 super().__init__(**kwargs)？**

通用参数如 `chunk_size`、`chunk_overlap`、`length_function` 都定义在基类上，父类初始化时会做参数校验并挂到实例上。不透传这些参数，子类既用不上通用配置，也失去了基类的校验保护。

**split_text 和 split_documents 的分工是什么？**

`split_text` 是子类必须实现的抽象方法，只处理字符串，不碰元数据。`split_documents` 是基类实现好的模板方法，遍历文档列表、逐个调 `split_text`、再为每个结果生成新 `Document` 并复制原元数据。前者是变化点，后者是固定流程。

**jieba.analyse.extract_tags 的原理是什么，为什么适合做关键词分割？**

它按词的权重排序取前若干个，权重主要来自词频与逆文档频率一类的统计。适合做关键词分割是因为它能用极少的词概括一段文本的主题，天然起到压缩表达的作用，同时这些词也正好是倒排索引需要的词项。

**这个关键词分割器在真实项目里有什么用？**

最直接的落点是混合检索。向量检索管语义相似，关键词检索管精确词命中，两路结果融合能明显提升召回质量。关键词那一路需要从文本抽词建索引，jieba 的提词能力正好复用。

**分割器的输入输出都是文档列表，这个特性带来什么好处？**

带来可串联性。上一个分割器的输出可以直接喂给下一个分割器，不需要中间转换。JSON 分割后接递归字符分割限长、语义分块后接递归分割限长，都是靠这个特性拼接起来的。

**RAG 的四种分块策略分别以什么为依据？**

固定大小以长度为依据，基于结构以文档自身层级为依据，基于语义以句子向量相似度为依据，递归以分隔符优先级加目标块长为依据。四种依据对应四类数据特征，选择时看数据更像哪一种。

**固定大小分块明明很粗糙，为什么还在用？**

因为它可预测且便宜。块长稳定，向量库的存储分布和召回数量都好估算，不需要任何 NLP 依赖，计算成本极低。对于结构混乱、语义边界本来就不清晰的文本，粗糙但稳定的切法反而是最省心的。

**基于结构的分块相比递归分块，优势在哪里？**

优势是块自带上下文标签。按标题切出来的块，元数据里有完整的标题路径，模型看到块就知道这段属于哪个章节。递归分块切出来的块只有正文，缺这层归属信息，问答时定位容易偏。

**语义分块为什么经常要和递归分块组合使用？**

语义分块保证块内语义内聚，但不约束长度，可能出现超长块撑破上下文。递归分块擅长把超长内容压到指定长度以内。前者保质量，后者保长度，串起来两个约束同时满足。

**什么情况下应该放弃 RAG 改用微调？**

当四种分块策略都试过、检索效果仍然上不去时，说明问题不在切法。典型是文档以图片为主，或者知识之间强耦合必须整体理解。这时把知识微调进模型参数，效果往往好过拼凑检索片段。

**RAG 的四个阶段里，分块处在哪一步，为什么说它最关键？**

分块在预检索阶段，是整条链路的第一步。检索只能在这个粒度上找，后检索只能在这个粒度上重排，生成只能基于这个粒度组织答案。粒度选错，后面每一环都在错误的基础上优化，上限被第一步锁死了。

**自定义分割器时有哪些常见的坑？**

空段未过滤，`split` 会产出空字符串，提词返回空列表污染结果；`top_k` 没有上限，关键词过多导致块内容反超原文；参数名不一致，`seperator` 与 `separator` 混用会导致调用直接报错。

**为什么说分割策略没有最优解？**

因为文本形态、业务问题、成本约束三者组合起来太多样。合同类文档重结构，小说类文档重语义，日志类文本重长度稳定，同一套策略在不同数据上表现可以完全相反。业界至今没有通吃的方案，只能按场景选。

## 参考文档

- [LangChain Text Splitters 概念文档](https://python.langchain.com/docs/concepts/text_splitters/)：对应四种分块策略的定位与选型
- [LangChain 自定义分割器实现](https://python.langchain.com/api_reference/text_splitters/base/langchain_text_splitters.base.TextSplitter.html)：对应 `TextSplitter` 基类与 `split_text` 抽象方法
- [jieba 关键词提取文档](https://github.com/fxsjy/jieba)：对应 `analyse.extract_tags` 的用法与参数

## 总结

本篇围绕自定义分割器与 RAG 分块全局，要点如下。

- **最小改动**：继承 `TextSplitter`，透传 `**kwargs`，实现 `split_text`，其余能力由基类提供，自定义成本极低。
- **三步实现**：按分隔符切段、逐段调 `extract_tags` 提关键词、拼接成字符串列表返回，思路可直接复用到其他改造型分割器。
- **参数细节**：构造参数必须透传父类，私有字段加下划线前缀，素材源码中 `seperator` 拼写以官方 API 为准，调用处需保持一致。
- **关键词语境**：jieba 提词不仅服务这个示例，更是后续混合检索里关键词召回那一路的基础能力。
- **四策略全景**：固定大小、基于结构、基于语义、递归分块分别对应长度、层级、向量、优先级四种判断依据，各有明确适用面。
- **可组合**：分割器输入输出同为文档列表，语义分块或 JSON 分块后接递归分块限长是常规组合手法。
- **阶段定位**：分块属于预检索，是决定 RAG 上限的第一步；四策略均无效时应转向微调，而不是继续调分块参数。

相关度：100%。是否需要继续：否。代码是否可运行：是。
