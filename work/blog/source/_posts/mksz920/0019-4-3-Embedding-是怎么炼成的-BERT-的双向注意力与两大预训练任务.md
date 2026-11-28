---
disableNunjucks: true
title: "Embedding 是怎么炼成的：BERT 的双向注意力与两大预训练任务"
date: 2026-11-22 09:36:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# Embedding 是怎么炼成的：BERT 的双向注意力与两大预训练任务

知道了 Embedding 是「语义坐标系」，下一个问题是：这些坐标是谁、怎么学出来的？当前主流的 Embedding 模型大部分基于 **BERT** 架构（Google 2018 年提出，取自 Transformer 的编码器部分）。BERT 靠两个自监督预训练任务炼成：**完形填空**（Masked Language Model，MLM）和**预测下一句**（Next Sentence Prediction，NSP）。理解这两个任务，你就明白为什么 Embedding 模型「天生」擅长语义检索，也明白为什么它的选型要独立于大语言模型来做。

## 主力架构：BERT = Transformer 的编码器

回忆第 3 章的 Transformer 结构图：编码器负责生成全局语义特征，解码器负责逐 token 生成文本。**BERT 就是 Transformer 编码器的典型代表**：它不生成文本，而是「读懂」文本：通过**双向注意力机制**，让每个 token 同时看到它左边和右边的全部上下文，从而更好地提取文本语义。这与 GPT 系列的解码器路线（单向、逐 token 接龙）形成鲜明分工：解码器擅长生成，编码器擅长理解，所以做语义检索的 Embedding 模型几乎都长在编码器这一支上。

## 任务一：完形填空（MLM）——学习词在上下文中的语义

第一个任务是**完形填空**：把文本中的一些 token 挖掉，让模型预测被挖掉的是什么。课程里的例子：输入「机 [MASK] 学 习」，BERT 编码器输出每个位置的向量，在被 mask 位置的向量后接一个分类层（线性层 + softmax），输出候选字符的概率：「器」以 0.7 的概率胜出，「车」「会」各只有 0.1 左右。模型正是通过海量这样的填空练习，学会了「词语在不同上下文中的语义」。

```mermaid
flowchart LR
    IN[输入 机 MASK 学 习] --> BE[BERT 编码器<br/>双向注意力]
    BE --> V4[每个位置输出一个向量]
    V4 --> CLS2[线性层 + softmax<br/>仅取 MASK 位置]
    CLS2 --> P[候选概率 器 0.7 车 0.1 会 0.1]
    P --> L[与真实字符比对 更新参数]
```

这个任务最妙的地方是**自监督**：网络上任何一段文本都可以当训练语料，随机 mask 掉一些 token，被挖掉的词就是现成的「标准答案」。数据越多模型越好，而且全程不需要人工标注。

用一段纯标准库代码把这个机制跑出来（模拟声明：真实 BERT 是数十层 Transformer 编码器加海量参数，这里用字符级上下文统计模拟「挖空 → 依据邻居预测」的机制）：

```python
# mini_mlm.py —— 完形填空（MLM）机制的玩具实现（纯标准库，自监督模拟）
import collections
import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

CORPUS = ("机器学习很有趣。机器学习改变了世界。机器学习是AI的核心。"
          "电动机转得很快。学习动机很重要。")


def build_stats(text):
    nxt = collections.defaultdict(collections.Counter)   # 前字 -> 后字计数
    prv = collections.defaultdict(collections.Counter)   # 后字 -> 前字计数
    for a, b in zip(text, text[1:]):
        nxt[a][b] += 1
        prv[b][a] += 1
    return nxt, prv


def predict_masked(text, nxt, prv, smoothing=0.5):
    """text 中用 '_' 表示被 mask 的字符，返回候选字符的概率分布。"""
    i = text.index("_")
    prev_char, next_char = text[i - 1], text[i + 1]
    candidates = list(nxt[prev_char])          # 能接在"前字"后面的候选
    scores = []
    for c in candidates:
        left = nxt[prev_char][c]               # 语料中"前字->c"出现次数
        right = prv[next_char][c]              # 语料中"c->后字"出现次数
        scores.append(left * right + smoothing)  # 平滑项避免 0 概率
    total = sum(scores)
    return [(c, s / total) for c, s in
            sorted(zip(candidates, scores), key=lambda x: -x[1])]


if __name__ == "__main__":
    nxt, prv = build_stats(CORPUS)
    masked = "机_学习"                          # 原句是"机器学习"，挖掉"器"
    print("语料：%s" % CORPUS)
    print("挖空句子：%s（原句：机器学习）" % masked)
    for char, prob in predict_masked(masked, nxt, prv):
        print("  候选 %r 概率 %.3f" % (char, prob))
```

本机 `python -I mini_mlm.py` 的真实运行结果：

```text
语料：机器学习很有趣。机器学习改变了世界。机器学习是AI的核心。电动机转得很快。学习动机很重要。
挖空句子：机_学习（原句：机器学习）
  候选 '器' 概率 0.905
  候选 '转' 概率 0.048
  候选 '很' 概率 0.048
```

「机_学习」的空位被正确预测为「器」（0.905），依据不是任何人工标注，而是语料自身的统计规律（「机→器→学」反复出现）；「转」「很」虽然也能接在「机」后面，但都不符合右邻「学」的约束，概率被压到接近 0。代码里给每个候选加了 0.5 的平滑项，避免出现绝对 0 概率，这也是真实语言模型训练里的常用技巧（加法平滑）。真实 BERT 做的是同一件事的放大版：上下文不是前后各一个字，而是全句的双向注意力。

## 任务二：预测下一句（NSP）——学习句子间的语义关联

第二个任务是**预测下一句**：给模型两段文本，判断它们在语义上是否连续，是典型的二分类问题。输入有固定格式：开头加分类 token **[CLS]**（它的输出向量用于分类），两个序列之间加分隔 token **[SEP]**。例如「[CLS] 今天天气如何？ [SEP] 很好」，语义连续，预测目标 YES；换成两段不相干的文本，预测目标 NO。

数据构造同样零人工标注：**正例**从网络文本中截取连续的两句话即可；**负例**从不同文档中随机抽取两段拼接（需要一定的预处理保证样本质量）。NSP 让 BERT 不止理解词级语义，还理解句级语义，这对 RAG 至关重要，因为检索的基本单位就是句子和段落。

## 炼成之后：每个 token 都带着上下文语义

经过 MLM 和 NSP 两个任务的训练，BERT 会为**每一个输入 token 生成一个 embedding 向量**：这些向量既体现该 token 在所在上下文中的语义，也体现句子之间的语义信息。同一个字在不同句子里会得到不同的向量（「苹果」在水果语境和公司语境下坐标不同），这正是双向上下文的价值。在检索场景中，再把 token 级向量聚合成句子/段落向量，语义检索的地基就打好了。

## 小结与关键结论

- 主流 Embedding 模型大部分基于 BERT 架构：Transformer 的编码器部分，双向注意力，Google 2018 年提出；与 GPT 的解码器（生成）路线分工不同，编码器擅长理解；
- 任务一 MLM（完形填空）：mask 掉部分 token 让模型预测，学会词在上下文中的语义；任何网络文本皆可做语料，零人工标注，数据越多效果越好；
- 任务二 NSP（预测下一句）：[CLS] + 两序列 + [SEP] 的输入格式，二分类判断语义是否连续，学会句子间关联；正负例同样无需人工标注；
- 炼成后模型为每个 token 输出携带上下文语义的向量——同一 token 在不同语境下向量不同；
- 双向上下文理解 + 句级语义，正是 Embedding 模型适合语义检索的原因；
- 下一课盘点主流中文 Embedding 模型。
