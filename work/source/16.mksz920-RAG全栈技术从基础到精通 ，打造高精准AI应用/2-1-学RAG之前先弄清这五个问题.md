# 学 RAG 之前先弄清这五个问题

学任何一项新技术，最高效的打开方式都是先回答三个元问题：它的应用场景是什么？由哪些重要部分组成？应用前景怎么样？搞清楚这三点，学习才有动力、才有的放矢。RAG（Retrieval-Augmented Generation，检索增强生成）也不例外。这篇文章把入门 RAG 时必须弄清楚的五个问题一次性摆出来：为什么大模型应用需要 RAG、它的三大核心组件是什么、长上下文大模型出现后 RAG 还香不香、技术栈该怎么学、市场前景与实战项目长什么样。读完你就有了整章的"地图"，后面每一站都走得不迷路。

## 问题一：大模型应用为什么需要 RAG

大语言模型的能力来自训练语料，但企业的知识——制度文件、产品手册、生产数据——大多不在任何公开语料里。直接问模型，它要么承认不知道，要么编一个看似合理的答案（幻觉）。RAG 的做法是在回答之前先检索：从企业知识库里找出相关内容，放进问题的上下文一起交给模型。不改动模型本身，知识却能随时更新，这是大模型利用企业内部数据最高效的方式，也是智能体（Agent）获取知识的重要部件。一句话：**要做 AI 应用开发，绕不开 RAG；要把 RAG 做到企业可用，光会调开源软件远远不够。**

## 问题二：RAG 的三大核心组件是什么

一套 RAG 系统由三个核心组件咬合而成：负责"理解与生成"的**大语言模型（LLM）**、负责"把文本变成可比较的向量"的 **Embedding 模型**（向量化模型）、负责"存向量并快速找出最相似内容"的**向量数据库**。

```mermaid
flowchart LR
    Q[用户问题] --> E2[Embedding 模型<br/>问题向量化]
    E2 --> VDB[(向量数据库<br/>存文档向量)]
    VDB -->|Top-K 相似片段| P[拼接 问题 + 资料]
    P --> LLM[大语言模型 LLM]
    LLM --> A[回答]
    DOC[企业文档] --> EMB[Embedding 模型]
    EMB --> VDB
```

三个组件怎么协同？下面这个纯标准库的玩具骨架把整条链路跑给你看（约 60 行，无需任何第三方库）。注意其中"Embedding"只是哈希计数模拟——真实 Embedding 模型学到的是语义相似度，这里演示的是机制本身；"LLM"也用玩具生成器显式模拟，不伪造真实大模型输出。

```python
# toy_components.py —— RAG 三大组件协同最小骨架（纯标准库，模拟版）
import hashlib
import math

DIM = 48

DOCS = [
    "【年假制度】入职满一年的员工每年享有5天带薪年假；工龄满十年的增加到10天。",
    "【报销制度】差旅费用需要在行程结束后15天内提交报销单，逾期不予受理。",
    "【考勤制度】工作日上班时间为9:00，下班时间为18:00，午休1小时。",
]

PUNCT = u"，。；：【】？?!"


def ngrams(text):
    """去标点后取字符 1-gram 和 2-gram。"""
    t = "".join(ch for ch in text if ch not in PUNCT and not ch.isspace())
    grams = list(t)
    grams.extend(t[i:i + 2] for i in range(len(t) - 1))
    return grams


def bucket(gram):
    """一个 n-gram 稳定地映射到一个向量维度。"""
    h = int(hashlib.md5(gram.encode("utf-8")).hexdigest(), 16)
    return h % DIM


def embed(text):
    """哈希计数嵌入 + L2 归一化：文本越相似，向量夹角越小。"""
    vec = [0.0] * DIM
    for g in ngrams(text):
        vec[bucket(g)] += 1.0
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return [x / norm for x in vec]


def cosine(a, b):
    return sum(x * y for x, y in zip(a, b))


class ToyVectorDB(object):
    """极简向量数据库：插入文档向量，按余弦相似度取 Top-K。"""

    def __init__(self):
        self.rows = []

    def add(self, doc):
        self.rows.append((doc, embed(doc)))

    def search(self, query, top_k=1):
        q = embed(query)
        scored = [(cosine(q, v), doc) for doc, v in self.rows]
        scored.sort(key=lambda x: -x[0])
        return scored[:top_k]


def toy_llm(question, context):
    # 模拟 LLM：有上下文就照上下文回答；真实应用中这一步调用大模型 API
    return "根据检索到的资料：" + context


def rag_answer(question, db):
    print("查询：%s" % question)
    for s, d in db.search(question, top_k=len(db.rows)):
        print("  与%s…的相似度 = %.3f" % (d[:5], s))
    score, doc = db.search(question)[0]
    print("向量库 Top1 -> %s" % doc)
    print("玩具LLM（模拟）回答 -> %s" % toy_llm(question, doc))
    print("-" * 60)


if __name__ == "__main__":
    db = ToyVectorDB()
    for d in DOCS:
        db.add(d)
    rag_answer("年假有几天？", db)
    rag_answer("报销单最晚多久要交？", db)
```

本机 `python -I toy_components.py` 的真实运行结果：

```text
查询：年假有几天？
  与【年假制度…的相似度 = 0.551
  与【考勤制度…的相似度 = 0.280
  与【报销制度…的相似度 = 0.149
向量库 Top1 -> 【年假制度】入职满一年的员工每年享有5天带薪年假；工龄满十年的增加到10天。
玩具LLM（模拟）回答 -> 根据检索到的资料：【年假制度】入职满一年的员工每年享有5天带薪年假；工龄满十年的增加到10天。
------------------------------------------------------------
查询：报销单最晚多久要交？
  与【报销制度…的相似度 = 0.540
  与【年假制度…的相似度 = 0.303
  与【考勤制度…的相似度 = 0.270
向量库 Top1 -> 【报销制度】差旅费用需要在行程结束后15天内提交报销单，逾期不予受理。
玩具LLM（模拟）回答 -> 根据检索到的资料：【报销制度】差旅费用需要在行程结束后15天内提交报销单，逾期不予受理。
------------------------------------------------------------
```

关键结论：两个问题都由向量检索命中了正确的制度文档（相似度 0.551/0.540，显著高于其他候选），模型只是照着检索结果作答。**检索准，回答才准**——三大组件中，Embedding 模型和向量数据库的质量决定了整个 RAG 系统的上限，这也是后面选型章节反复强调的重点。

## 问题三：长上下文大模型来了，还需要 RAG 吗

这是当前最有代表性的争议：模型的上下文窗口（long context）越来越长，动辄能塞下几十万 token，把整个知识库直接放进上下文不就行了？支持者说"长上下文会取代 RAG"，反对者说"成本、时延和注意力稀释让长上下文不划算"。这个问题没有拍脑袋的答案，值得认真推演——下一课会专门拆解它，先留给你思考。

## 问题四：怎么学 RAG 技术栈

从"能跑通"到"企业可用"，中间隔着一条明确的技术栈升级路线，可以概括为"从【合格】到【优秀】的跨越"：

1. **三大件选型**：挑大语言模型、Embedding 模型、向量数据库，这是地基；
2. **数据工程**：文档读取、清洗、分块——垃圾进，垃圾出；
3. **搭 baseline**：用最朴素的方式跑通"检索 + 生成"全流程；
4. **评估驱动迭代**：用 Ragas 等框架量化效果，让优化有数字依据；
5. **检索增强策略**：查询增强、多索引、融合检索、重排序等十余种手段逐个上车。

## 问题五：市场前景与实战项目长什么样

RAG 正在与千行百业深度融合，人才需求从专门的 RAG 岗位扩散到产品经理、后端工程师、架构师等角色。学 RAG 最好的方式是跟着完整项目走一遍，本书全程围绕两个实战项目展开：

- **企业员工智能问答助手**：V1.0 处理复杂企业数据、搭 baseline、做评估；V2.0 用 14 种检索增强技能提升精度，最后加上接口与界面、RAG 微调；
- **金融智库知识图谱项目**：从 RAG 走向 Graph RAG，再进化到 agentic RAG，让系统自动切换不同信息源。

```mermaid
mindmap
  root((本章知识地图))
    为什么需要 RAG
      企业知识不在训练语料里
      幻觉问题
      知识可随时更新
    三大核心组件
      大语言模型 LLM
      Embedding 向量模型
      向量数据库
    争议
      long context vs RAG
    技术栈
      选型与数据工程
      baseline 与评估
      检索增强策略
    前景与实战
      千行百业落地
      两个贯穿项目
```

## 小结与关键结论

- RAG 的价值定位：不改模型、外挂企业知识、随时更新，是大模型利用企业数据的核心技术；
- 三大核心组件（LLM / Embedding / 向量数据库）各司其职，检索质量决定回答质量；
- long context 与 RAG 之争是真问题，不是伪问题，值得专门推演；
- 学习路径：选型 → 数据工程 → baseline → 评估 → 检索增强，循序渐进；
- 前景：RAG 落地横跨各行各业，两个贯穿项目（员工问答助手、金融智库）覆盖从 baseline 到 agentic RAG 的完整演进。
