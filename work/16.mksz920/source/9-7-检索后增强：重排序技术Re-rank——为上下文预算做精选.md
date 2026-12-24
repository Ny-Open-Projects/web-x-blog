# 检索后增强：重排序技术 Re-rank——为上下文预算做精选

前几篇的优化手段（查询增强、多索引、融合检索）有一个共同产物：**一大堆基于相似度计算得来的相似文档**。相似不等于相关，全送进大语言模型既浪费又添乱。这一篇讲检索后增强的第二项核心技术——**重排序（Re-rank）**：对检索结果做一次再筛选、再排序，让真正相关的文档排到最前面。课程给出的定位很明确：**重排序模块是当前 RAG 流程中必备的模块**。

## 为什么需要 Re-rank：两个理由

**理由一：相似 ≠ 相关。**检索到的文档来自相似度查询，而 embedding 模型的内在机制会导致一种典型病症——**embedding 相似度很高、但与问题并不那么相关**的文档。这些"很相似但不相关"的文档是上下文噪声的主要来源，我们希望重排序把它们筛掉。

**理由二：上下文是稀缺预算。**检索到的文档如果太多，直接塞给大语言模型会带来三连击：长上下文**增加生成准确答案的难度**，上下文变长**拖慢生成速度**，还可能**引入不相关的干扰信息**。所以必须对众多检索文档做精简——精简的过程就是重排序。

两者的目的合起来是一句话：**使与用户输入问题更相关、更准确的文档分块，在所有文档中排名更靠前**，从而更容易被筛选出来作为上下文加入大语言模型。重排序发生在检索之后，属于检索后增强。

## Cross-encoder：不打分相似度，打分相关性

主流的重排序算法基于深度学习模型，架构一般是 **cross-encoder reranker（交叉编码器重排序）**。它同样是 Transformer 的 encoder 模型——embedding 模型也是 encoder——但两者的工作方式有一个本质区别：

```mermaid
flowchart LR
    subgraph BI["bi-encoder 检索阶段"]
        A1["query"] --> A2["各自编码成向量"]
        A3["候选文档"] --> A2
        A2 --> A4["向量相似度 快 but 粗"]
    end
    subgraph CROSS["cross-encoder 重排阶段"]
        B1["query"] --> B2["拼成一对送入模型"]
        B3["候选文档"] --> B2
        B2 --> B4["分类层输出相关性分数 慢 but 准"]
    end
    A4 --> B4
```

**embedding 模型（bi-encoder）先把查询和文档各自编码成向量，再用向量距离近似相关性**——快，但两段文本没有见过彼此。**cross-encoder 则把查询和候选文档作为一对直接送进模型**，让它们在编码时充分"见面"，最后由一个分类层（在原始 encoder 部分加的分类层）输出一个**相关性分数**——慢（每个候选都要单独过一遍模型），但准。用粗筛换精排，正是"召回靠向量、排序靠交叉"的行业共识。

常用的重排序模型有两个：**Cohere 的 rerank 模型**（在线 API 调用，收费）与**开源本地的 BGE rerank 模型**（BGE 架构的重排序模型，可从 HuggingFace 或 ModelScope 下载）。课程演示用的是本地的 BGE ReRanker。

## 推理过程：问题-文档对进去，分数出来

BGE-Reranker 的推理流程与大语言模型、embedding 模型的推理套路一致：分词算法 + 模型。具体三步：准备"问题-文档"匹配对（pairs）；对每个 pair 分词得到 token 送入模型；取模型输出的 logits 作为相关性分数。课程演示代码（来源：课程视频演示，需 transformers + BGE-Reranker 模型环境，本机未验证）：

```python
from transformers import AutoModelForSequenceClassification, AutoTokenizer

model = AutoModelForSequenceClassification.from_pretrained('BAAI/bge-reranker-large')
pairs = [['what is panda?', 'hi'],
         ['what is panda?', 'The giant panda (Ailuropoda melanoleuca), sometimes called a panda bear or simply panda, is a bear species endemic to China.']]
scores = model(**inputs, return_dict=True).logits.view(-1).float()
print(scores)
```

这个 pairs 示例选得极妙：第一个 pair 的问题配了一句毫无关系的"hi"，第二个 pair 配了一段熊猫的百科描述——模型会给第二个 pair 高分、第一个 pair 低分，两个分数直接决定重排后的顺序。"相似但不相关"的文本在这里现出原形。

## 实测：re-rank 修复"相似但不相关"的筛选

cross-encoder 打分需要模型环境，本机不具备——但"按什么分数选上下文"的算术是纯逻辑，可以完整验证。下面的程序模拟一次检索结果（embedding 相似度分 + 模拟的 cross-encoder 相关性分，后者已声明为模拟），对比两种 top-3 选择策略的命中质量与上下文浪费：

```python
# -*- coding: utf-8 -*-
"""Re-rank selection budget demo (stdlib, Python 3.7).

Shows WHY re-rank matters: picking top-N by embedding similarity can include
"similar but not relevant" chunks (the lesson's core pathology), while
picking top-N by cross-encoder relevance scores fixes the selection.
- sim scores: embedding retrieval similarity (given, bi-encoder view)
- rerank scores: SIMULATED cross-encoder outputs (declared) - a real run
  needs BGE-Reranker / Cohere rerank model (not runnable on this machine).
The selection arithmetic and token accounting are REAL.
"""
# (chunk, embedding similarity, cross-encoder score SIMULATED, relevant?)
CHUNKS = [
    (u"c1 年假五天，病假需医院证明", 0.82, 0.97, True),
    (u"c2 公司福利：生日发放礼品卡", 0.80, 0.12, False),
    (u"c3 旷工以0.5天为单位按三倍扣工资", 0.78, 0.95, True),
    (u"c4 考勤打卡，每日两次", 0.75, 0.90, True),
    (u"c5 工会活动：秋游报名通知", 0.60, 0.10, False),
    (u"c6 年假使用需提前三天申请", 0.55, 0.94, True),
]

QUERY = u"年假和旷工有什么规定？"
TOP_N = 3
CHARS_PER_TOKEN = 1.5  # rough accounting for demo (declared)


def pick_by(score_idx):
    ranked = sorted(CHUNKS, key=lambda c: c[score_idx], reverse=True)
    return ranked[:TOP_N]


def report(name, picked, score_idx, score_name):
    n_rel = sum(1 for c in picked if c[3])
    chars = sum(len(c[0]) for c in picked)
    wasted = sum(len(c[0]) for c in picked if not c[3])
    print("  {} top-{} -> {} relevant / {}".format(name, TOP_N, n_rel, TOP_N))
    for c in picked:
        print("    {} ({}={:.2f}, relevant={})".format(c[0], score_name, c[score_idx], c[3]))
    print("  context chars = {} (~{} tokens), wasted chars = {}".format(
        chars, int(chars / CHARS_PER_TOKEN), wasted))


if __name__ == u"__main__":
    print("query: '{}' | retrieved {} chunks, budget top-{}".format(QUERY, len(CHUNKS), TOP_N))
    print("=== selection A: by embedding similarity (bi-encoder view) ===")
    report("similarity", pick_by(1), 1, "sim")
    print("=== selection B: by re-rank score (cross-encoder, SIMULATED) ===")
    report("re-rank", pick_by(2), 2, "rerank")
    print()
    print("note: 'similar but not relevant' chunks (c2) slip into the")
    print("similarity-based selection; the cross-encoder scores them low.")
    print("Real re-rank scoring needs BGE-Reranker / Cohere rerank (not run here).")
```

本机 Python 3.7.4 实测输出：

```text
query: '年假和旷工有什么规定？' | retrieved 6 chunks, budget top-3
=== selection A: by embedding similarity (bi-encoder view) ===
  similarity top-3 -> 2 relevant / 3
    c1 年假五天，病假需医院证明 (sim=0.82, relevant=True)
    c2 公司福利：生日发放礼品卡 (sim=0.80, relevant=False)
    c3 旷工以0.5天为单位按三倍扣工资 (sim=0.78, relevant=True)
  context chars = 49 (~32 tokens), wasted chars = 15
=== selection B: by re-rank score (cross-encoder, SIMULATED) ===
  re-rank top-3 -> 3 relevant / 3
    c1 年假五天，病假需医院证明 (rerank=0.97, relevant=True)
    c3 旷工以0.5天为单位按三倍扣工资 (rerank=0.95, relevant=True)
    c6 年假使用需提前三天申请 (rerank=0.94, relevant=True)
  context chars = 48 (~32 tokens), wasted chars = 0
```

对比两种选择策略：**按相似度选**，c2"生日发放礼品卡"凭借 0.80 的相似度挤进前三——它和"福利待遇"语义近，但与"年假和旷工"的问题毫不相关，2/3 命中、浪费 15 字符；**按重排分选**，cross-encoder 给 c2 打了 0.12 的低分把它踢出局，同时把相似度只有 0.55、被埋在检索结果底部的 c6"年假使用需提前三天申请"捞了回来——3/3 命中、零浪费。同样的预算，re-rank 让每一寸上下文都在干活。这正是它作为"必备模块"的价值：**召回层保证相关内容在场，重排层保证预算花在相关内容上**。第 8 章评估体系里的"上下文精度"指标，衡量的正是这一层做得好不好。

## 小结

- Re-rank 是对检索结果的再筛选再排序，属于检索后增强；定位是 RAG 流程的必备模块。
- 两个动机：embedding 检索会带回"很相似但不相关"的文档；文档过多直接进 LLM 会增加生成难度、拖慢速度、引入干扰。
- 主流方案是 cross-encoder reranker：查询与候选文档拼对送入模型，分类层直接输出相关性分数——与 bi-encoder 的区别是"两段文本编码时见过面"，慢而准。
- 常用模型：Cohere rerank（在线 API、收费）与 BGE rerank（开源本地，HuggingFace/ModelScope 可下载）；推理流程 = 问题-文档对 → 分词 → 模型 → logits 分数。
- 实测筛选预算实验：按相似度选 top-3 为 2/3 命中且混入噪声，按重排分选为 3/3 命中零浪费，还捞回了相似度低但相关的深排文档。
- 一句话记住分工：召回靠向量（快而广），排序靠交叉（慢而准），预算花在刀刃上。
