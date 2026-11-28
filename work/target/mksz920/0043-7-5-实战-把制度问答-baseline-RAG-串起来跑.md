---
disableNunjucks: true
title: "实战：把制度问答 baseline RAG 串起来跑"
date: 2026-11-22 10:24:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 实战：把制度问答 baseline RAG 串起来跑

选型定了工具，架构画好了两条流水线，下面动手把纸面设计变成能跑的 baseline RAG：三份真实企业文档进、流式答案出。整条链路是：DeepDoc 解析 PDF、openpyxl 处理 Excel（拆合并单元格）、递归分块精修长文本、BGE-M3 向量化、Chroma 入库、相似性检索、提示词组装、Qwen2-72B 流式生成。读完你会看到每个架构箭头对应的真实代码。

## 实战素材：三份真实企业文档

知识库的原料就是第 7-2 篇数据源分析里登记的那三类：

- **考勤管理制度 PDF**：考勤、休假、加班等规定，含表格（例如违规处理条款：旷工以 0.5 天为单位按三倍扣发工资，连续旷工超 3 天或全年累计超 7 天无条件辞退）；
- **差旅费标准 PDF**：城市间交通费、住宿费、伙食补助费、市内交通费的规定，同样含表格；
- **差旅文档附件 Excel**：不同职级在不同地区的住宿费标准，还要区分**旺季与非旺季**：同一地区两个时段标准不同。

三份文档覆盖了第 6 章讲过的两大解析难点：PDF 表格提取与 Excel 合并单元格读取。实战代码按架构设计拆成两个模块：**model 模块**（大语言模型 + embedding 模型）与 **doc_parse 模块**（文档解析 + 分块），主流程在 JupyterLab 笔记本里编排串联。

## model 模块：一套接口，两种模型

模型模块把整条流水线用到的两类模型都封装好。大语言模型通过 OpenAI 兼容接口调用 Ollama 部署的 Qwen2-72B（课程视频演示代码）：

```python
# 来源：课程 baseline 演示（model.py，视频演示版）
class RagLLM(object):
    def __init__(self):
        super().__init__()
        self.client = OpenAI(base_url="http://localhost:11434/v1",
                            api_key="qwen2:72b")

    def __call__(self, prompt: str, **kwargs: Any):
        completion = self.client.completions.create(
            model="qwen2:72b",
            prompt=prompt,
            temperature=kwargs.get('temperature', 0.1),
            top_p=kwargs.get('top_p', 0.9),
            max_tokens=kwargs.get('max_tokens', 4096),
            stream=kwargs.get('stream', False)
        )
        return completion
```

关键设计是 `base_url="http://localhost:11434/v1"`：11434 是 Ollama 的默认端口，`/v1` 让它说 OpenAI 的「方言」。提示词、模型名、温度（temperature）、top_p、max_tokens（最大输出 token 数）、是否流式输出（stream），全部走与 OpenAI 一致的数据格式。这样做的好处直接呼应第 7-3 篇的选型：**本地 Ollama 模型与云端闭源 API 可以互换，业务代码一行不改**：7-3 说「先用最强模型验证有效性」，这里给出了落地形态。

embedding 模型则通过 LangChain 的 `HuggingFaceEmbeddings` 加载 **BGE-M3**：1024 维、8K token 输入上限，和 7-3 选型清单上的数字一一对应。

## doc_parse 模块：合并单元格拆开再填充

PDF 侧交给 RAGFlow 的 DeepDoc：它内部有 OCR 模块、布局分析模块、表格解析模块和后续的合并模块，负责把版面还原成「文本块 + 表格」。Excel 侧用 openpyxl 加载，但直接读会踩坑：**合并单元格只有左上角有值，其余格子都是空的**，程序读出来可读性很差：住宿标准「500 元/晚」到底覆盖哪几列？课程的处理是：遍历所有合并单元格，记住起始位置（左上角）和结束位置（右下角），然后把区域内每个格子都填充成同一个值。

这个逻辑不依赖任何第三方库，可以用纯标准库完整重现。下面程序模拟一张住宿标准表的 openpyxl 视图（数字为模拟值），实现拆分填充，并把结果转成 markdown 表格（即后续入库的 chunk 内容）：

```python
# -*- coding: utf-8 -*-
"""Merged-cell handling for Excel ingestion (stdlib only, Python 3.7).

Lesson approach (doc_parse.read_and_process_excel): for every merged range,
remember its start (top-left) and end (bottom-right), then fill every cell
inside the range with the top-left value. Coordinates are 1-based (row, col)
like openpyxl. The grid below SIMULATES what openpyxl returns for a lodging
allowance sheet with two horizontally merged ranges.
"""
GRID = [
    [u"职级", u"一线城市", u"二线城市"],
    [u"部门经理", None, None],
    [u"普通员工", None, None],
]
# ((top-left row, col), (bottom-right row, col), merged content)
MERGED = [
    ((2, 2), (2, 3), u"500 元/晚"),
    ((3, 2), (3, 3), u"350 元/晚"),
]


def fill_merged(grid, merged):
    """Return a copy of grid with every merged range filled uniformly."""
    grid = [row[:] for row in grid]
    for (r1, c1), (r2, c2), value in merged:
        for r in range(r1, r2 + 1):
            for c in range(c1, c2 + 1):
                grid[r - 1][c - 1] = value
    return grid


def to_markdown(grid):
    """Render the filled grid as a markdown table chunk."""
    lines = []
    for row in grid:
        cells = [u"" if v is None else v for v in row]
        lines.append(u"| " + u" | ".join(cells) + u" |")
        if len(lines) == 1:
            lines.append(u"|" + u" --- |" * len(grid[0]))
    return u"\n".join(lines)


if __name__ == u"__main__":
    print("=== before fill: openpyxl view of merged cells ===")
    for row in GRID:
        print("  {}".format(row))
    filled = fill_merged(GRID, MERGED)
    print("=== after fill: every cell in range holds the value ===")
    for row in filled:
        print("  {}".format(row))
    print("=== markdown chunk fed into the vector store ===")
    print(to_markdown(filled))
```

本机 Python 3.7.4 实测输出：

```text
=== before fill: openpyxl view of merged cells ===
  ['职级', '一线城市', '二线城市']
  ['部门经理', None, None]
  ['普通员工', None, None]
=== after fill: every cell in range holds the value ===
  ['职级', '一线城市', '二线城市']
  ['部门经理', '500 元/晚', '500 元/晚']
  ['普通员工', '350 元/晚', '350 元/晚']
=== markdown chunk fed into the vector store ===
| 职级 | 一线城市 | 二线城市 |
| --- | --- | --- |
| 部门经理 | 500 元/晚 | 500 元/晚 |
| 普通员工 | 350 元/晚 | 350 元/晚 |
```

填充前，「部门经理」行的住宿标准是两个 `None`，语义丢了；填充后每个格子都有值，转成 markdown 后整张表是自包含的文本，任何一行单独被检索到都能读懂「谁、在哪、多少钱」。课程后续还要把空列删掉再转 markdown，道理相同：**入库的每个 chunk 都必须自己说得清自己**。

## 分块：DeepDoc 打底，递归分块精修

解析出的内容分两类处理，分块策略直接写成分支逻辑：

```mermaid
flowchart LR
    A["DeepDoc 解析结果"] --> B{"文本还是表格"}
    B -- 文本 > 200 字符 --> C["RecursiveCharacterTextSplitter 再分块"]
    B -- 文本 <= 200 字符 --> D["直接加入分块列表"]
    B -- 表格 --> E["整表直接加入分块列表"]
    C --> F["分块列表"]
    D --> F
    E --> F
```

对超过 **200 字符**的长文本，用 LangChain 的 `RecursiveCharacterTextSplitter` 再切一次（DeepDoc 吐出的文本块可能过长，有超出 embedding 输入上限的风险，也会稀释单个分块的语义），参数是**块大小 128、块间重叠 30 字符**，分隔符里专门加入了中文语境的标点（句号、逗号、顿号），让切分尽量落在句子边界上而不是把词撕开。重叠 30 字符是为了让相邻 chunk 共享一小段上下文，避免关键句刚好被切断后两边都读不懂。表格则**不分块直接入库**：把一张报销标准表切成两半等于把规定撕掉，第 7-3 篇埋的这个伏笔在这里兑现。

分块完成后还要做一次格式包装：LangChain 的下游组件只认 `Document` 对象，所以遍历分块列表，把内容放进 `page_content`，加一个 `metadata={"source": "test"}` 元数据，装成 Document 列表。

## 入库与检索：Chroma.from_documents 一行完成

接下来把 Document 列表向量化并写入 Chroma。LangChain 对这一步做了封装，文档向量化和入库可以一步完成（课程 baseline 编排代码）：

```python
# 来源：课程 baseline 笔记本编排（5_rag_baseline_online.ipynb，视频演示）
from model import RagEmbedding, RagLLM
from doc_parse import chunk, read_and_process_excel, logger
from langchain_chroma import Chroma
import chromadb

embedding_cls = RagEmbedding()
chroma_client = chromadb.HttpClient(host="localhost", port=8000)
embedding_db = Chroma.from_documents(
    documents,                        # 包装好的 Document 列表
    embedding_cls.get_embedding_fun(),  # BGE-M3 向量化函数
    client=chroma_client,
    collection_name="zhidu_db"        # 入库的向量集合名
)
```

`Chroma.from_documents` 会在指定连接上创建名为 `zhidu_db` 的向量集合，把每个 Document 过一遍 BGE-M3 变成向量后连同原文一起存入。HTTP 方式连接（host + 端口）意味着 Chroma 是独立服务进程，向量库的生命周期与 Python 程序解耦，重启程序库还在。

入库成功后先做检索自测：调用集合的相似性搜索函数，输入问题、指定返回条数（课程里 k=2），测试「迟到相关」的问题，检索返回的两条文档**都包含迟到处理信息**，说明向量空间里语义近邻找对了，知识库构建宣告完成。

## 问答 pipeline：提示词模板里有防幻觉兜底

最后拼装在线流水线。先实例化 `RagLLM` 作为文本生成工具，再设计提示词模板（课程原文）：

```python
# 来源：课程 baseline 提示词模板（视频演示）
prompt_template = """
你是企业员工助手，熟悉公司考勤和报销标准等规章制度，需要根据提供的上下文信息context来回答员工的提问。
请直接回答问题，如果上下文信息context没有和问题相关的信息，请直接回答[不知道,请咨询HR]
问题：{question}
回答：
"""
```

模板里有三句话值得圈出来：第一句定义角色与任务（根据上下文回答）；第二句是**防幻觉兜底**：上下文里没有相关信息就明确回答「不知道，请咨询 HR」，宁可承认不知道也不编造制度条款；第三句留出问题槽位。RAG 的回答质量一半靠检索，另一半就靠这条模板约束。

问答 pipeline 的编排逻辑是：遍历问题列表 → 对每个问题做相似性搜索取 top-k 个上下文 → 把 k 条 Document 的 `page_content` 拼接成一个整体上下文 → 问题和上下文替换进模板（这就是给问题「增加相关上下文」的查询增强）→ 送入大语言模型流式生成并逐段打印。课程实测了「加班有哪些规定」和出差类两个问题，生成答案都能在检索到的上下文里找到原文依据，回答准确。

需要说明验证边界：这条在线流水线的 embedding（BGE-M3）和生成（Ollama 部署的 qwen2:72b）都需要 GPU/模型环境，**本机不具备，未实测**；上面实测过的合并单元格填充、markdown 转换是纯标准库代码，输出真实。课程演示中该 pipeline 对「出差可以买意外保险吗？需要自己购买吗？」这类问题给出了与上下文一致的正确答案，作为 baseline 的有效性是有演示依据的。

## 小结

- baseline RAG 的完整链路：DeepDoc 解析 PDF、openpyxl 读 Excel、递归分块精修、BGE-M3 向量化、Chroma 入库、相似性检索、提示词组装、Qwen2-72B 流式生成——架构图上每个箭头都落了地。
- model 模块用 OpenAI 兼容接口封装 Ollama 的 qwen2:72b（temperature 0.1、top_p 0.9、max_tokens 4096、支持流式），本地与云端 API 可互换。
- Excel 合并单元格的处理是「记住左上角、填满整个区域」：实测证明填充后转 markdown 的表格 chunk 自包含、可被独立检索理解。
- 分块策略：超 200 字符的长文本用 RecursiveCharacterTextSplitter（chunk_size=128、overlap=30、中文标点分隔符）再切，表格整块入库不拆。
- 提示词模板的「不知道，请咨询 HR」兜底是 baseline 的防幻觉底线；检索与生成环节需模型环境（未在本机验证），纯标准库部分已实测。
