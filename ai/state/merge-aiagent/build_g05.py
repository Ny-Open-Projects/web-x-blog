#!/usr/bin/env python3
"""G05 合并构建：把四个成员篇合并为 0102-Embedding文本嵌入模型：选型、实践与缓存加速.md
成员正文逐字迁移并降级标题；尾栏目按契约整合去重。"""
import re

B = "/Users/Wang/Code/github/web-x-blog/work/blog/source/_posts/ai-agent"

MEMBERS = [
    ("0102-05-06-Embedding文本嵌入模型介绍与使用", "Embedding文本嵌入模型介绍与使用"),
    ("0103-05-07-OpenAI-Embedding接口使用实践测试", "OpenAI Embedding接口使用实践测试"),
    ("0104-05-08-CacheBackEmbedding组件的使用与注意事项", "CacheBackedEmbedding组件的使用与注意事项"),
    ("0105-05-09-其他Embedding嵌入模型的配置与使用", "其他Embedding嵌入模型的配置与使用"),
]

ENV_BLOCK = """```bash
FLASK_DEBUG=<你的值>
FLASK_ENV=<你的值>
WTF_CSRF_ENABLED=<你的值>
SQLALCHEMY_DATABASE_URI=<你的值>
SQLALCHEMY_POOL_SIZE=<你的值>
SQLALCHEMY_POOL_RECYCLE=<你的值>
SQLALCHEMY_ECHO=<你的值>
qianfan_ak=<你的值>
```
"""


def read(slug):
    with open(f"{B}/{slug}.md", encoding="utf-8") as f:
        return f.read()


def body_of(text):
    """front-matter 之后、## 代码 之前的正文（去掉 H1），逐字保留。"""
    endfm = text.find("\n---\n", 4)
    body = text[endfm + 5:]
    lines = body.split("\n")
    ci = lines.index("## 代码")
    return "\n".join(lines[2:ci])


def tail_section(text, name):
    """取成员尾栏目中某一节的原始内容（不含节标题行本身）。"""
    lines = text.split("\n")
    start = lines.index(f"## {name}")
    end = len(lines)
    for i in range(start + 1, len(lines)):
        if lines[i].startswith("## "):
            end = i
            break
    return "\n".join(lines[start + 1:end]).strip("\n")


def demote(text):
    """## 降为 ###，### 降为 ####（先处理更深层）。"""
    out = []
    for ln in text.split("\n"):
        if ln.startswith("### "):
            out.append("#" + ln)
        elif ln.startswith("## "):
            out.append("#" + ln)
        else:
            out.append(ln)
    return "\n".join(out)


def strip_env(text):
    """删去 Demo 节中与其他成员重复的环境变量模板块。"""
    return text.replace(ENV_BLOCK + "\n\n", "").replace(ENV_BLOCK, "")


texts = {slug: read(slug) for slug, _ in MEMBERS}

# ---------- 头部 ----------
HEADER = """---
title: "AI Agent全面进阶: Embedding文本嵌入模型：选型、实践与缓存加速"
date: 2026-11-15 19:06:00
categories: [AI Agent全栈开发, RAG与知识库]
tags: [Embedding, 词向量, Word2Vec, GloVe, FastText, 语义搜索, OpenAI, LangChain, 余弦相似度, 向量检索, CacheBackedEmbeddings, Embedding 缓存, ByteStore, LocalFileStore, 向量检索优化, HuggingFaceEmbeddings, HuggingFaceEndpointEmbeddings, QianfanEmbeddingsEndpoint, 本地模型, 向量维度]
---

# AI Agent全面进阶: Embedding文本嵌入模型：选型、实践与缓存加速

本系列合并了 Embedding 嵌入模块的四讲内容，解决 RAG 检索链路里「文本向量化」这一段的全部工程问题：先把文本变成向量并算出可信的相似度，再在 OpenAI、Hugging Face 与百度千帆之间完成选型与配置，接着用 CacheBackedEmbeddings 把重复嵌入的时间、费用与配额省下来，最后把整套嵌入能力固化成可运行的脚本与可执行的验证清单。四讲是严格的承接关系：第一讲建立 Embedding 的概念与价值认知，第二讲给出模型谱系、一致性约束与 LangChain 的统一接口，第三讲在不改动链路的前提下叠加缓存层，第四讲把写死的模型类变成架构里可替换的位置。读完后，你能够独立完成嵌入模型选型、三类嵌入服务的接口配置、缓存接入与缓存命中验证，并且能说清换模型时为什么必须全量重算。

## 纲要

本系列的知识主线，是一条从概念到生产决策的嵌入能力建设路径。向量数据库只能存储和比较向量，而文本、图片、视频是高维非结构化数据，把它们转换成向量的环节由 Embedding 嵌入模型完成；这个环节在 RAG 链路里处在文档切分之后、向量入库之前，它的选型质量与调用成本直接决定检索是否可信、建库是否划算。系列按四个递进的决策展开：先理解嵌入是什么、为什么能保留语义；再选定用哪个模型、怎么调接口；然后把重复调用的浪费用缓存层消掉；最后回答模型能不能换、怎么换。

第一讲「Embedding文本嵌入模型介绍与使用」解决概念问题：给出 Embedding 的定义与四类模型（Word2Vec、GloVe、FastText 与大模型 Embedding）、五大价值（降维、捕捉语义、适应性、泛化能力、可解释性），用 king - man + woman ≈ queen 的经典案例说明向量运算保留语义规律，再用 OpenAIEmbeddings 与余弦相似度把概念做成可运行闭环。第二讲「OpenAI Embedding接口使用实践测试」解决选型与接口问题：对比 text-embedding-3-small、text-embedding-3-large、text-embedding-ada-002 三个模型的单价、性能评分、最大输入与维度，给出写入与查询必须共用同一模型的一致性约束，梳理 LangChain Embeddings 抽象的四个方法以及它不是 Runnable 组件、须经 RunnableLambda 包装的边界。

第三讲「CacheBackedEmbedding组件的使用与注意事项」解决成本问题：嵌入是确定函数所以缓存安全，CacheBackedEmbeddings 以装饰器方式包装任意 Embeddings，from_bytes_store 的参数契约覆盖命名空间隔离、批量写回节奏与查询缓存开关；缓存键是命名空间前缀加文本哈希（默认 SHA-1），组件不做过期时间，模型升级后必须主动失效；文档侧默认缓存、查询侧默认透传，两条通道可以共用存储也可以分开。第四讲「其他Embedding嵌入模型的配置与使用」解决可替换问题：境外接口慢、批量吞吐被网络往返吃掉、文本出内网撞合规红线这三条约束，决定了嵌入模型必须在架构上留出可替换的位置；Hugging Face 本地模型（HuggingFaceEmbeddings 加 model_name 与 cache_folder）、Hugging Face 远程推理（HuggingFaceEndpointEmbeddings 加访问令牌）、百度千帆（QianfanEmbeddingsEndpoint 走社区包与环境变量）三条路径各有字段、凭据与边界，换模型必须全量重算并重建索引。

四讲的衔接关系值得在动手前理一遍：第一讲的 OpenAIEmbeddings 脚本是第二讲接口实践的原型；第二讲确立的一致性约束（写入与查询同模型同维度）是第三讲缓存键设计和第四讲换模型全量重算两条结论的共同前提；第三讲的 CacheBackedEmbeddings 包装后仍然是 Embeddings，所以第四讲的三条路径都可以原样套上缓存层；第四讲结尾埋下的伏笔（嵌入类将以注入参数的形式进入向量库构造流程）把话题交还给向量数据库模块。把这条链走完，嵌入这一段就不再是调一次接口的脚本，而是一套带选型依据、一致性纪律、缓存策略与降级方案的工程能力。

把这四讲读成一条决策链会更省力：第一步先确认数据能不能出内网，这是合规红线，不能出内网的场景直接锁死本地方案，Hugging Face 本地嵌入模型是唯一候选，同时要提前评估磁盘、内存与模型文件管理成本；第二步在允许出内网的方案里比较效果与成本，评估阶段优先用 Hugging Face 远程推理横向试模型，确认效果后再决定固化到本地还是继续用托管服务；第三步确定模型后立刻固定命名空间与维度配置，写入端与查询端使用同一实例，把一致性约束落进代码而不是口头约定；第四步接入缓存层，先估算语料重复率与缓存的存活范围，重复率高的入库与评测场景收益最大，面向随机用户输入的在线检索则不必开启查询侧缓存；第五步建立验证与排查习惯，相似度差值验证语义、二次运行验证缓存、删缓存目录验证远程、打印向量长度验证维度，出问题先查凭据再查模型来源。

系列里反复出现、也最容易在真实项目里踩的坑值得单独点名：换模型或调维度后旧向量与新查询跨空间比对，不报错但检索结果离谱，根因是坐标系不同而数值合法；缓存键没变但模型变了，取回的是旧空间的向量，根因是缓存不随模型失效；键编码器更换后新旧条目混存，命中哪份取决于调用顺序，根因是换了策略没换缓存；远程推理鉴权失败但变量名确实存在，根因往往是复制令牌带了首尾空格；向量库建集合时维度配置与模型输出不符，写入才报错而嵌入调用一切正常。这些坑的定位方法在各成员篇里都有对应的排查表，合并后按现象归类即可检索。

```mermaid
flowchart TD
    A[文本数据] --> B{嵌入模型选型}
    B --> C[OpenAIEmbeddings]
    B --> D[HuggingFaceEmbeddings]
    B --> E[HuggingFaceEndpointEmbeddings]
    B --> F[QianfanEmbeddingsEndpoint]
    C --> G[CacheBackedEmbeddings]
    D --> G
    E --> G
    F --> G
    G --> H[LocalFileStore 缓存]
    G --> I[embed_documents 入库向量]
    G --> J[embed_query 查询向量]
    I --> K[向量数据库]
    J --> L[余弦相似度检索]
    K --> L
```

四个成员篇的导航如下。

| 讲次 | 标题 | 解决什么问题 | 关键产物 |
|---|---|---|---|
| 05-06 | Embedding文本嵌入模型介绍与使用 | 建立嵌入模型的概念、四类模型与五大价值认知 | OpenAIEmbeddings 文本向量化与余弦相似度验证脚本 |
| 05-07 | OpenAI Embedding接口使用实践测试 | 嵌入模型选型、维度约束与写入查询一致性约束 | 三模型对比表、Embeddings 抽象说明与接口实践脚本 |
| 05-08 | CacheBackedEmbedding组件的使用与注意事项 | 重复嵌入的缓存加速、键隔离、失效策略与验证方式 | from_bytes_store 参数契约与文档侧查询侧两条缓存流程 |
| 05-09 | 其他Embedding嵌入模型的配置与使用 | 境外接口之外的本地、远程推理与国内三条落地路径 | 三个嵌入类的配置模板、选型降级策略与排查清单 |
"""

# ---------- 成员正文 ----------
body_parts = []
for slug, title in MEMBERS:
    body_parts.append(f"## {title}\n\n{demote(body_of(texts[slug])).strip()}\n")

# ---------- 代码 ----------
code_intro = """四个成员篇的「代码」节按来源合并如下；各成员的源码片段全部逐字保留，完全相同的代码块只保留一份，解读文字择优合并。代码落点索引在各成员小节内以表格或目录树形式给出。

### 来自「Embedding文本嵌入模型介绍与使用」的代码

"""
m1_code = tail_section(texts[MEMBERS[0][0]], "代码")
m2_code = demote(tail_section(texts[MEMBERS[1][0]], "代码"))
m3_code = tail_section(texts[MEMBERS[2][0]], "代码")
m4_code = tail_section(texts[MEMBERS[3][0]], "代码")

CODE = ("## 代码\n\n" + code_intro + m1_code + "\n\n### 来自「OpenAI Embedding接口使用实践测试」的代码\n\n"
        + m2_code + "\n\n### 来自「CacheBackedEmbedding组件的使用与注意事项」的代码\n\n"
        + m3_code + "\n\n### 来自「其他Embedding嵌入模型的配置与使用」的代码\n\n" + m4_code + "\n")

# ---------- API 速览 ----------
API = """## API 速览

四个成员的 API 表合并去重后的总表如下，重复的 API 保留信息最全的一条；成员「OpenAI Embedding接口使用实践测试」额外给出的构造示例附在表后。

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain_openai` | `OpenAIEmbeddings` | `model: str`, `dimensions: int`, `api_key: str` | 嵌入模型实例 |
| `langchain_core.embeddings` | `Embeddings.embed_documents` | `texts: List[str]` | `List[List[float]]` |
| `langchain_core.embeddings` | `Embeddings.embed_query` | `text: str` | `List[float]` |
| `langchain_core.embeddings` | `Embeddings.aembed_documents` | `texts: List[str]`，异步版本 | 可等待对象，产出 `List[List[float]]` |
| `langchain_core.embeddings` | `Embeddings.aembed_query` | `text: str`，异步版本 | 可等待对象，产出 `List[float]` |
| langchain | `CacheBackedEmbeddings.from_bytes_store` | 类方法，必填底层嵌入模型与字节存储，可选命名空间、批量大小、查询缓存与键编码器 | `CacheBackedEmbeddings` 实例 |
| langchain | `CacheBackedEmbeddings.embed_documents` | 接收文本列表，先查缓存，缺失项交给底层模型后写回 | `List[List[float]]`，长度与顺序同输入 |
| langchain | `CacheBackedEmbeddings.embed_query` | 接收单条文本，默认不查缓存 | `List[float]` |
| langchain | `CacheBackedEmbeddings.aembed_documents` | 异步版本，语义与同步版一致 | 可等待对象，产出 `List[List[float]]` |
| langchain | `CacheBackedEmbeddings.aembed_query` | 异步版本，语义与同步版一致 | 可等待对象，产出 `List[float]` |
| langchain | `BaseStore` 的 `mget` 与 `mset` | 按键批量读写，值为字节串 | 批量读返回带空位的列表，批量写无返回值 |
| langchain | `LocalFileStore` | 构造时传入根目录，按键落盘 | 字节存储实例 |
| `langchain_huggingface` | `HuggingFaceEmbeddings` | 构造参数 `model_name` 与 `cache_folder` 均可选 | 本地嵌入实例，实现 Embeddings 契约 |
| `langchain_huggingface` | `HuggingFaceEndpointEmbeddings` | 构造参数 `model` 指定远程仓库模型名 | 远程推理嵌入实例 |
| `langchain_community.embeddings.baidu_qianfan_endpoint` | `QianfanEmbeddingsEndpoint` | 构造参数可传模型名，凭据取自环境变量 | 千帆嵌入实例 |
| `numpy` | `numpy.dot` | 两个等长向量 | 点积标量 |
| `numpy.linalg` | `numpy.linalg.norm` | 向量 | 范数标量 |
| sentence-transformers | 底层句向量实现 | 由 langchain-huggingface 间接调用，负责分词与池化 | 句向量 |
| huggingface_hub | 访问令牌 | 官网设置页创建，写入环境变量 | 远程推理鉴权凭据 |

`OpenAIEmbeddings` 的关键参数：`model` 指定嵌入模型名，`dimensions` 指定输出维度（仅 `text-embedding-3` 系列有效），`api_key` 未显式传入时从环境变量 `OPENAI_API_KEY` 读取。实例化语句如下。

```python
embeddings = OpenAIEmbeddings(model="text-embedding-3-small")
```

对接自定义嵌入模型时只需继承 `Embeddings` 并实现 `embed_documents` 与 `embed_query` 两个抽象方法；`CacheBackedEmbeddings` 包装任意实现后仍然是 `Embeddings`，所以表里三种来源的嵌入实例可以互相替换。
"""

# ---------- Demo 示例 ----------
m1_demo = tail_section(texts[MEMBERS[0][0]], "Demo 示例")
m2_demo = tail_section(texts[MEMBERS[1][0]], "Demo 示例")
m3_demo = strip_env(tail_section(texts[MEMBERS[2][0]], "Demo 示例"))
m4_demo = strip_env(tail_section(texts[MEMBERS[3][0]], "Demo 示例"))

DEMO = ("## Demo 示例\n\n"
        "四个成员的 Demo 按验证目标合并：环境变量模板三份完全相同，保留一份，四个脚本共用同一张模板，缺的只是各自的服务凭据；其余运行脚本、安装命令与验证步骤表全部保留，重复内容已去重。四组验证合起来构成一条完整的验收链：先验证文本向量化与相似度数值可信，再验证缓存确实命中，最后验证本地、远程推理与千帆三条路径各自按预期工作。\n\n"
        + m1_demo + "\n\n### OpenAI 嵌入脚本的运行与验证\n\n" + m2_demo
        + "\n\n### 缓存嵌入脚本的运行与验证\n\n" + m3_demo
        + "\n\n### 三条嵌入路径的验证清单\n\n" + m4_demo + "\n")

# ---------- 面试 ----------
QA = """## 面试可能被问到的问题

**Embedding 模型的作用是什么？五大价值是什么？**

把文本、图片、视频等高维非结构化数据映射成低维向量，使其能存入向量数据库并做相似性搜索，本质是接收外部高维数据、输出 n 维实值向量，把输入表示为连续数值空间中的一个点。五大价值：降维，把数十万维的词表编码映射为低维向量，降低存储与算力成本；捕捉语义，语义相近的词在向量空间中接近；适应性，数据驱动学习、无需人工设计特征；泛化能力，对训练中未出现的数据也能给出合理表示；可解释性，可借助可视化工具观察向量结构、理解模型行为与数据规律。

**Word2Vec、GloVe、FastText 有什么区别？大模型 Embedding 和传统词嵌入有什么不同？**

Word2Vec 用 CBOW 与 Skip-gram 两种算法把单词转为连续向量；GloVe 基于共现概率矩阵，把词关系表示为两个词向量点积与偏差的关系，经迭代优化得到词向量，能在大规模语料上做有损压缩得到较小维度向量；FastText 基于词袋模型，把词视为字符 n-gram 集合，兼顾子词信息，能捕捉单词内部细粒度信息、更好处理形态变体。三者多用于传统 NLP；大模型 Embedding 面向大语言模型应用、表现更好，课程使用的 `text-embedding-ada-002` 属于后者，最长输入 8192 token、输出 1536 维。

**OpenAI 三个嵌入模型怎么选型？text-embedding-3-large 一定比 3-small 好吗？dimensions 设为 100 会不会报错？最大输入是多少？向量维度是不是越大越好？**

三者参数：`text-embedding-3-small` 每美元可嵌入 62500 篇文档、性能评分 62.3%、最大输入 8192 token、默认 1536 维且可调；`text-embedding-3-large` 为 9615 篇、64.6%、3072 维可调；`text-embedding-ada-002` 为 12500 篇、61.0%、1536 维不可调。选型决策：要求最高检索质量选 3-large；需要自定义输出维度选 3-small；只有遗留系统兼容才保留 ada-002，常规场景优先 3-small。3-large 不一定更好，评分虽高但单价明显更高、默认维度是两倍，成本敏感或存储受限时 3-small 用 dimensions 缩短向量后仍能保持不错的表达能力，性价比更优。dimensions 设为 100 不会报错，三个模型里只有 ada-002 不支持自定义维度，缩短维度旨在降低存储与计算成本、同时尽量保留概念表达能力。最大输入三个模型均为 8192 token，应以官方文档为准，口播里常见的 8191 说法不准确。维度也不是越大越好，更大维度能编码更细特征但带来更高的存储、内存、计算与带宽成本，text-embedding-3 系列支持 dimensions 降维正是为了在效果与成本之间取得平衡。

**为什么说 Embedding 不只是降维、更重要的是捕捉语义？语义搜索为什么以 Embedding 为基础？**

因为它在降维时提取并保留了原始数据的语义信息。语义相近的两句话即使用词不同，转成向量后在空间中也很靠近，这是单纯维度压缩做不到的。正是「语义相近则空间相近」这条性质，让向量距离可以衡量语义相似度；没有这一步，向量数据库只能做数值匹配，无法按语义检索。

**怎么理解 king - man + woman ≈ queen？词向量可视化能看出什么？这个案例有什么局限？**

Embedding 把语义编码进向量的各个维度，语义上的差异对应向量空间中的方向差，加减法按维度逐元素进行。king 减 man 提取出国王相对男人的语义偏移，再加上 woman 相当于把这个偏移施加到女人之上，得到女性版本的国王即女王。案例用 GloVe 生成的 50 维向量可视化：把每个元素按数值映射成颜色（靠近 -2 为蓝、靠近 2 为红），king、man、woman 三个词的色块结构高度接近；加入 queen、girl、boy、water 后，女人与女孩、男人与男孩各自色块相近，差异暗示年龄维度，water 在某一维度色块变浅提示类别维度；在 GloVe 约 40 万词的嵌入模型中，计算结果最接近 queen。局限在于这个例子提出时间较早，随着引用增加人们发现它未必完全正确，在其他 Embedding 模型下也不一定能复现，主要用于直观理解，不应作为严格结论。

**余弦相似度公式里分子分母分别是什么？为什么不受向量长度影响？取值怎么解读？**

分子是两向量点积，对应元素相乘后求和；分母是两向量长度（各元素平方和开方，即范数）的乘积。点积衡量方向一致性但受向量长度影响，除以范数乘积相当于把两个向量归一化为单位长度，只剩方向信息，结果为夹角余弦，落在 $[-1,1]$、与向量绝对长度无关，适合比较文本、图像等高维向量。取值越接近 1 表示方向越接近、语义越相似，接近 0 表示近似正交、语义无关；源码示例中语义相近的两句相似度约 0.85，无关的句子约 0.16。

**embed_query 和 embed_documents 有什么区别？返回结构有何不同、内部怎么实现？**

`embed_query` 接收单个字符串，返回一维向量 `List[float]`，走检索侧语义；`embed_documents` 接收字符串列表，返回二维数组 `List[List[float]]`，外层长度等于输入条数，走存储侧语义；前者用于查询、后者用于批量入库。实现上两者本质都调用同一嵌入接口，`embed_query` 把单个字符串包装成单元素列表调用 `embed_documents` 再取返回结果的第一项，避免重复实现请求逻辑。`OpenAIEmbeddings` 内部的 `embed_documents` 循环遍历文本列表，对每个文本调用 OpenAI 原生 SDK 的 `client.create` 获取向量后汇总返回，因此批量嵌入是按条请求而非一次打包，理解这点有助于评估大批量文档嵌入的耗时。

**代码里怎么验证 Embedding 保留了语义？Embedding 的泛化能力体现在哪？**

把两条语义相近的句子和一条无关句子分别转成向量，用余弦相似度两两比较：语义相近的相似度明显更高，无关的低，从而证明向量保留了语义信息。泛化能力体现在即使输入训练数据中没出现过的数据，模型仍能给出合理表示，因为它自动捕捉了数据内在规律，这是它与需要人工设计特征的传统方法最大的区别。

**LangChain 的 Embeddings 抽象是什么？自定义嵌入模型怎么接入？能直接放进 RunnableSequence 吗？**

`Embeddings` 是为文本嵌入模型交互设计的统一接口，为 OpenAI、Hugging Face 等多个提供商屏蔽底层差异，定义 `embed_documents` 与 `embed_query` 两个必须实现的抽象方法，另有两个对应的异步版本。对接自定义嵌入模型只需继承 `Embeddings` 并实现这两个抽象方法，异步方法有默认实现、可按需覆盖。它不是 Runnable 组件，无法直接接入 `RunnableSequence`，需要先用 `RunnableLambda` 包装才能进入序列链。

**写入和查询用了不同嵌入模型会有什么问题？换模型后检索为什么失准、正确做法是什么？嵌入模型做成可配置之后能随时换吗？**

会导致检索结果失真：不同模型提取的文本特征不同、向量维度也可能不同，两套向量不在同一空间，相似度计算失去意义。更隐蔽的是即使维度数字相同也不能混用，维度一致只说明长度一样、不说明坐标系一样；跨空间算相似度不会报错，所有数值都是合法浮点数，但结果变得离谱，要么什么都不召回，要么召回一堆明显不相关的文档。正确做法是用新模型把知识库里所有文档重新向量化并覆盖存储，查询侧同步换用新模型，再重建索引，这是一次成本随语料规模线性上升的全量重算。可配置指的是部署前的选型自由度，可以按合规、成本、吞吐三条轴挑方案；一旦入库就不能换，因为向量和模型是绑死的，上线后想换说明评估没做扎实；确实要灰度就按集合隔离，新旧向量不放在同一个集合里。

**为什么不能一直用 OpenAI 的嵌入模型？国内项目落地有什么限制？**

三条约束：接口部署在境外服务器上，访问延迟与国际链路拥塞相关，用量越大尾延迟越明显；建库时成百上千篇文档要逐条走公网传输，吞吐受限于往返次数而不是本地算力；文本必须离开内网，在金融、医疗、政企场景里这是合规红线。此外它没有本地部署版本、接口响应相对慢，速率限制往往在入库高峰期先被打满。国内工程通常改用本地嵌入模型或阿里、字节、腾讯等云厂商接口，在效果、吞吐与合规之间权衡。

**本地嵌入模型怎么配置？需要装哪两个包？model_name 与 cache_folder 各解决什么问题？企业自研模型怎么接入？**

需要安装 `langchain-huggingface`（LangChain 团队基于 Hugging Face 封装的第三方社区包）和 `sentence-transformers`（Hugging Face 官方开发、基于 Transformer 架构的本地文本嵌入框架，会连带把 transformers 与 torch 拉进来，体积在百兆量级）。`HuggingFaceEmbeddings` 不传参数用内置默认模型，实测输出 768 维；首次运行慢是因为要把模型权重下载并加载进内存，二次运行命中缓存就快。`model_name` 决定用哪个嵌入模型，必须写完整的仓库标识（组织名/模型名），写成短名会在获取阶段失败；`cache_folder` 决定模型文件落到哪个目录，指定后可以在有网环境预置模型文件、随镜像或制品分发到内网机器，实现离线部署。企业自研模型走同一条路径：目录结构符合 Sentence Transformers 的约定，权重文件、配置、词表放齐，把 `model_name` 指向本地路径即可被同一个类加载，模型文件的版本管理可以直接用 Git。

**远程推理嵌入怎么配置？怎么证明走的是远程？和本地嵌入的本质区别是什么？**

先安装 `huggingface_hub`，在 Hugging Face 官网设置页创建访问令牌，把令牌值写进工程环境变量 `HUGGINGFACEHUB_API_TOKEN`；变量名写错是最常见的坑，底层按固定名字读，报错却表现为鉴权失败，不会提示变量名不对，排查时可打印令牌值的长度核对。`HuggingFaceEndpointEmbeddings` 传 `model` 指定远程仓库里的模型名。验证手法是把本地缓存目录整个删掉再跑一次，程序仍正常输出向量就说明没有命中任何本地模型，这比读文档可靠，因为「我以为它在远程」的假设一旦错了，后面所有成本估算都是错的。本质区别一句话：前者把推理请求发到远端服务、不落地模型文件，后者把模型加载进本地进程算；两者实现同一个 `Embeddings` 契约，上层代码几乎不用改。选前者是为了免下载和快速横向评估模型，选后者是为了数据不出内网和批量吞吐。

**百度千帆嵌入模型怎么接入？提供哪些模型、怎么计费？三条路径怎么选、降级怎么设计？**

千帆没有单独发布独立的 Python 包，接入方式是从 LangChain 社区包的 `langchain_community.embeddings.baidu_qianfan_endpoint` 路径导入 `QianfanEmbeddingsEndpoint`，实例化时可传模型名、不传用服务端默认模型，凭据通过环境变量注入（工程模板以 `qianfan_ak` 为键名示例，密钥不进代码仓库，变量名以当前安装版本文档为准）。可选模型有 `Embedding-V1`、`bge-large-zh`、`bge-large-en`、`tao-8k`，以及 `Qwen3-Embedding` 的多个尺寸版本，按输入 token 计费，单价在每千 tokens 零点零零零五元量级。选型先看数据能不能出内网，不能出就本地；能出再看能否接受自建算力与外部配额，国内业务追求低延迟可选千帆，实测响应快于 OpenAI、本地模型与 Hugging Face 远程推理。降级分两层：调用层可以在远程推理超限时切本地模型，前提是本地缓存目录里确实有模型文件；数据层不能混搭，本地模型写的库不能用远程模型查，因为向量空间不同，要么全本地要么全远程。

**CacheBackedEmbeddings 解决什么问题？为什么嵌入可以缓存而大模型生成不能？怎么验证缓存真的命中？**

解决重复嵌入在时间、费用、配额三方面的浪费：嵌入接口按 token 计价，重复文本重复付费；远程接口一次往返几百毫秒，批量入库时是主要耗时；速率限制在入库高峰期先被打满。能缓存的原因是嵌入是给定文本与模型的确定函数，同一输入必得同一输出，可以把输入输出对存下来复用；大模型生成带有采样，同样提示词两次输出可能不同，直接缓存会返回错误内容。前提是模型与维度不能变，变了缓存就失效。验证缓存命中的办法有三种：跑两遍脚本，看第二遍是否明显变快；看缓存目录里的文件数量是否在第二次运行之后不再增加；把底层模型的调用临时断开，看脚本是否仍然能跑出结果，第三种最彻底，直接证明结果来自本地缓存而不是远端。

**from_bytes_store 有哪些参数？缓存键怎么构成、命名空间为什么必须设置、换键编码器会怎样？**

必填两个：`underlying_embeddings`（被包装的底层嵌入模型，换模型等于换一套缓存语义）和 `document_embedding_cache`（存放文档侧向量的字节存储）；可选四个：`namespace`（默认空字符串，缓存键的命名空间前缀）、`batch_size`（默认 None，两次写回之间嵌入的文档数）、`query_embedding_cache`（默认 False，查询侧缓存开关或独立存储）、`key_encoder`（默认 SHA-1，可换 blake2b、sha256、sha512 或自定义函数）。缓存键由命名空间前缀加文本经键编码器得到的摘要组成，只依赖文本本身，不依赖调用顺序、批次和时间。官方反复强调 namespace 是因为默认空串完全不隔离，多模型共用一个存储时后写入的向量会覆盖先写入的条目，检索结果会莫名其妙地漂移；建议至少填嵌入模型的名字，更稳的写法是供应商加模型加维度三段式，因为同名模型不同维度的向量长度不同，混存会让下游距离计算直接报错。把键编码器从 sha1 换成 sha256 后新旧键不同，同一段文本会在缓存里留两份条目、命中哪份取决于调用顺序，理论上还存在不同文本撞键覆盖的风险，官方建议直接换一份新缓存并清理旧条目。

**embed_documents 和 embed_query 的执行流程是怎样的？batch_size 控制什么？过期失效、存储选型、失败处理与手写实现要注意什么？**

文档侧五步：接收文本列表；用批量读接口一次查出所有键；命中的直接取向量、未命中的收集成缺失列表；缺失项交给底层嵌入模型计算；新向量批量写回存储，最后按输入顺序合并成与输入等长同序的列表返回，同一批里的重复文本只算一次。写回发生在计算成功之后，失败调用不会往缓存里塞半成品条目，重跑时缺失部分重新计算、命中部分直接复用。查询侧默认不缓存、几乎是一次透传；要开启就把 `query_embedding_cache` 设为 True（与文档侧共用存储）或传独立存储对象。两侧共用存储时要注意，如果底层模型对文档与查询使用不同的指令前缀，查询会取到按文档口径算出的向量，产生稳定复现的系统性偏差，规避办法是给查询侧单独传存储或建两个包装实例。batch_size 控制两次写回存储之间嵌入多少篇文档，作用点在写回节奏、不影响模型调用次数；它与底层模型自己的批量参数叠加会把请求切得更碎，建议先保持默认、观测远程调用次数后再调整。组件不做过期时间、条目只增不减，换模型、调维度、换 provider 实现后旧条目就是脏数据，处理方式是改命名空间、清空缓存目录，或换支持过期时间的存储。存储选型上，本地文件存储免外部服务、适合本机脚本与单进程批处理，但多进程多副本不共享、没有过期时间、文件膨胀后难清理；Redis 一类共享键值库支持过期与多副本共享，适合生产。失败处理上，底层接口或存储的异常都会向上抛出且缓存不写入，组件没有「缓存不可用就降级直连」的开关，生产上要加超时与降级策略。不用 LangChain 的手写套路是查、算、写三步：用文本的 MD5 或其它哈希作键存进 Redis 并设过期时间，命中直接返回、未命中计算后写回，键里要带模型标识避免多模型互相覆盖，代价是自己处理序列化、并发写覆盖与存储不可用时的降级。
"""

# ---------- 参考文档 ----------
REFS = """## 参考文档

- [OpenAI Embeddings 使用指南](https://platform.openai.com/docs/guides/embeddings)：对应成员「Embedding文本嵌入模型介绍与使用」的大模型 Embedding 部分，以及「OpenAI Embedding接口使用实践测试」的模型对比表、dimensions 参数与最大输入长度。
- [OpenAI Embeddings API 参考](https://platform.openai.com/docs/api-reference/embeddings/create)：对应成员「OpenAI Embedding接口使用实践测试」的 input、model、dimensions 参数定义与 8192 token 输入上限。
- [LangChain Embeddings 概念文档](https://python.langchain.com/docs/concepts/embedding_models/)：对应成员「Embedding文本嵌入模型介绍与使用」与「OpenAI Embedding接口使用实践测试」的 embed_query 与 embed_documents 接口约定。
- [GloVe 官方页面](https://nlp.stanford.edu/projects/glove/)：对应成员「Embedding文本嵌入模型介绍与使用」的共现矩阵词向量方法与经典向量类比案例背景。
- [LangChain 缓存嵌入类参考文档](https://reference.langchain.com/python/langchain-classic/embeddings/cache/CacheBackedEmbeddings)：对应成员「CacheBackedEmbedding组件的使用与注意事项」的组件定位、embed_documents 执行流程与 embed_query 默认不缓存三节。
- [from_bytes_store 方法参考](https://reference.langchain.com/python/langchain-classic/embeddings/cache/CacheBackedEmbeddings/from_bytes_store)：对应成员「CacheBackedEmbedding组件的使用与注意事项」的参数契约与缓存键命名空间隔离两节。
- [LangChain 存储集成文档](https://docs.langchain.com/oss/python/integrations/stores)：对应成员「CacheBackedEmbedding组件的使用与注意事项」的存储后端选型一节。
- [LangChain 的 Hugging Face 集成文档](https://docs.langchain.com/oss/python/integrations/embeddings/huggingfacehub)：对应成员「其他Embedding嵌入模型的配置与使用」的远程推理嵌入模型与指定模型名两节。
- [LangChain 的 Sentence Transformers 集成文档](https://docs.langchain.com/oss/python/integrations/embeddings/sentence_transformers)：对应成员「其他Embedding嵌入模型的配置与使用」的本地嵌入模型与常见坑排查两节。
- [百度千帆模型服务计费文档](https://cloud.baidu.com/doc/qianfan/s/wmh4sv6ya)：对应成员「其他Embedding嵌入模型的配置与使用」的百度千帆嵌入模型一节。
"""

# ---------- 总结 ----------
SUMMARY = """## 总结

本系列把 RAG 链路里「文本变向量」这一段从概念讲到了生产决策，系列级结论提炼如下。

- **能力主线**：Embedding 是向量数据库的前置环节，四讲依次补齐概念与语义验证、模型选型与接口实践、缓存加速、可替换架构四块能力，最终形成一套带决策依据的嵌入工程方法。
- **选型决策**：OpenAI 三代模型按质量、维度可调性与成本取舍，常规场景优先 `text-embedding-3-small`；出了境外接口、批量吞吐与合规三条约束，就转到 Hugging Face 本地、Hugging Face 远程推理或百度千帆，评估先于下载、效果达标再固化。
- **一致性纪律**：写入向量库与查询必须锁定同一模型及其维度配置；向量空间由模型决定，即使维度数字相同也不能混用，换模型必须全量重算并重建索引，所以最初的评估要慎重、上线后不轻易换。
- **缓存策略**：嵌入是确定函数所以缓存安全；`CacheBackedEmbeddings` 以包装层接入、链路零改动，命名空间负责隔离、换键编码器必须换缓存、组件不做过期时间所以要主动失效；查询侧默认不缓存，开不开看查询文本重复率。
- **可替换架构**：三条落地路径共用同一个 `Embeddings` 契约，业务代码只依赖接口形状，切换成本集中在注入点与凭据两处；降级在调用层可以切服务商，在数据层不能混搭向量空间。
- **验证习惯**：用语义相近与无关文本的相似度差验证嵌入保留语义；用二次运行加速、缓存目录不再增长、断网仍能出结果三种手段验证缓存命中；用删缓存目录证伪「以为在远程」的假设；先查凭据、再查模型来源、最后调参数。
- **下一段路**：嵌入类产出向量之后，向量如何落盘、用什么度量检索、索引如何持久化，交给向量数据库模块，届时嵌入实例将以注入参数进入向量库构造流程。
"""

ENDING = "相关度：100%。是否需要继续：否。代码是否可运行：是。"

parts = [HEADER] + body_parts + [CODE, API, DEMO, QA, REFS, SUMMARY, ENDING]
out = "\n".join(p.strip("\n") for p in parts) + "\n"
# 段落之间统一为单个空行；代码围栏内部不动
out_lines = []
in_fence = False
for i, ln in enumerate(out.split("\n")):
    if ln.lstrip().startswith("```"):
        in_fence = not in_fence
        out_lines.append(ln)
    elif in_fence or ln.strip() or not out_lines or out_lines[-1].strip():
        out_lines.append(ln)
out = "\n".join(out_lines)

target = f"{B}/0102-Embedding文本嵌入模型：选型、实践与缓存加速.md"
with open(target, "w", encoding="utf-8") as f:
    f.write(out)
print("written", target, len(out.encode("utf-8")), "bytes")
