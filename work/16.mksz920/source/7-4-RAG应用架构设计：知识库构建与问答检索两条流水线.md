# RAG 应用架构设计：知识库构建与问答检索两条流水线

选型清单有了，接下来回答"系统长什么样"。RAG 应用有一张经典的脸孔：**一静一动两条流水线**。静的那条离线构建知识库，动的那条在线回答问题，两者只在向量数据库这一个点上相交。这一篇把这张架构图画清楚，讲透每个模块的职责边界和设计动机，最后用一个纯标准库的微缩实现，把两条流水线在几十行代码里跑通。

## 一张架构图，两个模块

用模块图把系统拆开看（课程里用 Draw.io 画出，标题是"制度问答助手模块化设计"），整个 RAG 系统分为两个大的部分：

```mermaid
flowchart TB
    subgraph OFFLINE["知识库构建模块 离线"]
        A["文档 员工手册/差旅标准"] --> B["解析"]
        B --> C["分块 chunk"]
        C --> D["embedding 向量化"]
        D --> E[("向量数据库")]
    end
    subgraph ONLINE["问答 pipeline 模块 在线"]
        F["员工 输入问题"] --> G["检索"]
        G -->|相似性查询| E
        G --> H["上下文信息"]
        H --> I["问题+上下文 组装提示词"]
        I --> J["LLM 生成答案"]
        J --> K["答案 + 参考信息"]
    end
```

上图的关键结论是：**两条流水线几乎不共享逻辑，唯一的交汇点是向量数据库**——离线线往里写，在线线从里读。这个"读写分离"的形状决定了后面所有工程决策，值得先画出来再动手。

## 离线流水线：一次构建，反复服务

上半部分是内部知识库的构建过程，步骤固定为五步：读取项目文档 → 解析 → 文本分块 → 用 embedding 模型向量化 → 存入向量数据库。

它为什么值得单独成一条"线"？因为**构建是重活，查询是轻活**。构建阶段每篇文档都要过解析器和 embedding 模型，耗时以分钟计；而在线检索只是算几个向量的相似度，毫秒级返回。把重活放到离线，员工提问时就不会感知到模型计算的存在。更重要的是更新语义：**知识库只在文档变更时重建，员工问一万次，构建都只跑那一次**——这就是"一次构建、反复服务"。

## 在线流水线：一次问答的完整旅程

下半部分是外部员工的检索过程。当员工在界面上输入一个问题，系统内部发生的事可以按时序展开：

```mermaid
sequenceDiagram
    participant U as 员工
    participant UI as 前端界面
    participant R as 检索模块
    participant DB as 向量数据库
    participant L as 大语言模型
    U->>UI: 输入问题
    UI->>R: 触发向量检索
    R->>DB: 问题向量化后做相似性检索
    DB-->>R: 返回相关文档信息
    R->>L: 问题+相关文档 合并进提示词
    L-->>UI: 生成答案
    UI-->>U: 展示答案+参考信息
```

两个细节值得停留。第一，问题本身也要过 embedding 模型变成向量，才能和库里的文档向量比相似度——问题和文档必须用**同一个** embedding 模型，否则两个向量空间根本不可比。第二，检索回来的相关文档不是直接丢给模型，而是**和员工的问题一起合并组装成一个提示词**再送入大语言模型：问题告诉模型"要答什么"，上下文告诉模型"依据什么"。

这套流程在课程真实代码里就是对着的：`utils.py` 中 `chroma_client = chromadb.HttpClient(host="localhost", port=8000)` 建立与 Chroma 的连接，`zhidu_db = Chroma("zhidu_db", embedding_model.get_embedding_fun(), client=chroma_client)` 实例化制度库集合；`run_chat` 函数把多轮历史与当前问题组装后送入大语言模型。架构图上的每个箭头，最终都对应代码里的一行调用。

## 可解释性：答案必须带着参考信息

架构图里有一个容易被认为是装饰的输出：**答案参考信息**。检索到的上下文除了喂给大语言模型，还要作为参考信息和答案一起展示在前端界面。这一步不是锦上添花，它解决的是员工信任问题——

答案后面挂着"依据员工手册第 X 节"的原文片段，员工能自己核对，生成有依据，结果才是可解释的；没有参考信息的答案，无论模型多强，都只是一段来路不明的文字，员工第一次遇到答错就会失去信任。对企业内部系统来说，**可解释性不是功能，是上线资格**。

## 模块化：为迭代而设计

为什么要把系统画成两个模块，而不是一个大函数？因为**一个良好的应用设计可以促进快速的迭代开发**。两个模块各自独立演进：制度文档月度更新，只重跑离线线；提示词效果不佳，只改在线线的组装逻辑；换 embedding 模型，也只影响构建线和检索线共同的那个接口。互不牵连，改一处不会崩全身。

这套设计在最终代码仓库里有清晰的文件映射：

| 架构模块 | 代码文件 | 职责 |
|---|---|---|
| 模型封装（LLM + embedding） | `model.py`（95 行） | DashScope 调用、LangChain 风格封装 |
| 知识库构建 + 检索胶水 | `utils.py`（228 行） | Chroma 连接、检索、提示词组装 |
| 提示词模板 | `prompt_cfg.py`（53 行） | 各业务场景的提示词集中管理 |
| 前端界面 | `ui/ui.py`（242 行） | Gradio 问答界面 |
| 应用入口 | `erag.py`（34 行） | 挂载前端、启动服务 |

架构图上的两个大模块，落到代码里就是"文件级职责分离"：每个文件对应架构的一个格子，评审代码时对照架构图就能看出放没放对位置。

## 微缩实现：两条流水线在几十行里跑通

架构不能只停留在图上。下面的纯标准库程序是这套架构的微缩版：离线线真的做了分块和入库，在线线真的做了向量检索和提示词组装。为了让它零依赖可跑，embedding 用字符二元组哈希向量代替（真实的 BGE-M3 需要模型环境），LLM 生成用桩函数占位——**检索和组装是真实代码路径，embedding 和生成是显式声明的桩**：

```python
# -*- coding: utf-8 -*-
"""Miniature two-pipeline RAG (stdlib only, Python 3.7).

Part 1 offline KB pipeline: parse -> chunk -> embed -> store.
Part 2 online QA pipeline : retrieve -> assemble prompt -> generate.

Embedding is a deterministic char-bigram hash vector (STUB - a real run
needs the BGE-M3 model). LLM generation is also a STUB that only marks
where the answer would be produced (needs a real LLM environment).
Retrieval (cosine similarity) and prompt assembly are REAL code paths.
"""
import hashlib
import math

DIM = 32


def embed(text):
    """STUB embedding: char-bigram counts hashed into a DIM vector."""
    vec = [0.0] * DIM
    text = text.replace(u" ", u"").replace(u"\n", u"")
    for i in range(len(text) - 1):
        bg = text[i:i + 2]
        h = int(hashlib.md5(bg.encode(u"utf-8")).hexdigest(), 16)
        vec[h % DIM] += 1.0
    return vec


def cosine(a, b):
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(x * x for x in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return sum(x * y for x, y in zip(a, b)) / (na * nb)


def chunk(text, size=20):
    """Demo fixed-size chunking (the lesson uses DeepDoc + recursive chunking)."""
    return [text[i:i + size] for i in range(0, len(text), size)]


# ---------- Part 1: offline knowledge-base pipeline ----------
DOCS = [
    u"员工手册：年假五天，病假需要医院证明。",
    u"差旅标准：高铁二等座实报实销，住宿限额三百元。",
]


def build_kb(docs):
    store = []
    for doc in docs:
        for c in chunk(doc):
            store.append({u"text": c, u"vec": embed(c)})
    return store


# ---------- Part 2: online QA pipeline ----------
PROMPT_TPL = u"你是企业制度问答助手，请仅依据以下资料回答问题。\n资料：{context}\n问题：{question}\n答案："


def retrieve(question, store, top_k=1):
    qv = embed(question)
    scored = sorted(((cosine(qv, item[u"vec"]), item) for item in store),
                    key=lambda p: p[0], reverse=True)
    return scored[:top_k]


def generate(prompt):
    """STUB generation: needs a real LLM environment (Qwen2-72B / API)."""
    return u"[simulated answer] based on retrieved context (stub)"


def ask(question, store):
    score, hit = retrieve(question, store)[0]
    prompt = PROMPT_TPL.format(context=hit[u"text"], question=question)
    return generate(prompt), hit[u"text"], score, prompt


if __name__ == u"__main__":
    kb = build_kb(DOCS)
    print("=== offline pipeline ===")
    print("kb built: {} chunks stored".format(len(kb)))
    for item in kb:
        print("  chunk: {}".format(item[u"text"]))
    print("=== online pipeline ===")
    ans, ref, score, prompt = ask(u"年假有几天", kb)
    print("retrieved: score={:.3f} chunk={}".format(score, ref))
    print("--- assembled prompt ---")
    print(prompt)
    print("--- LLM output ---")
    print("answer: {}".format(ans))
    print("references shown with answer: {}".format(ref))
```

本机 Python 3.7.4 实测输出：

```text
=== offline pipeline ===
kb built: 3 chunks stored
  chunk: 员工手册：年假五天，病假需要医院证明。
  chunk: 差旅标准：高铁二等座实报实销，住宿限额三
  chunk: 百元。
=== online pipeline ===
retrieved: score=0.224 chunk=员工手册：年假五天，病假需要医院证明。
--- assembled prompt ---
你是企业制度问答助手，请仅依据以下资料回答问题。
资料：员工手册：年假五天，病假需要医院证明。
问题：年假有几天
答案：
--- LLM output ---
answer: [simulated answer] based on retrieved context (stub)
references shown with answer: 员工手册：年假五天，病假需要医院证明。
```

逐段对照架构读输出：离线线把两篇文档切成了 **3 个 chunk** 入库（第二篇 20 字符切一刀，正好演示了"分块把长文档拆开"）；在线线对问题"年假有几天"做余弦检索，**正确命中员工手册那个 chunk**（相似度 0.224，其余 chunk 更低），随后问题与资料被组装进同一个提示词——这就是架构图里"合并到一个提示词"的实体。最后的答案行是桩：真实的生成需要 Qwen2-72B 或 API 环境，本机未验证，输出明确标注了 simulated。微缩归微缩，两条流水线的形状与真实系统一一对应：把 `embed` 换成 BGE-M3、把 `generate` 换成 LLM 调用，剩下的代码一行不用改。

## 小结

- RAG 应用的总体架构是两条流水线：离线的知识库构建（读文档→解析→分块→embedding→入库）与在线的问答 pipeline（检索→组装提示词→LLM 生成），两者只在向量数据库处相交。
- 构建是重活、查询是轻活：知识库只在文档变更时重建，一次构建、反复服务。
- 问题和文档必须用同一个 embedding 模型向量化；检索结果与问题合并组装成提示词，"问题"与"依据"各司其职。
- 答案必须附带参考信息一起展示——可解释性是企业内部系统上线的资格，而不是附加功能。
- 模块化为迭代服务：架构图的每个格子对应一个代码文件，实测微缩实现证明这套骨架可以零依赖跑通，桩替换成真模型即可升级为真实系统。
