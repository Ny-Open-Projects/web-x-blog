---
disableNunjucks: true
title: "什么是 Embedding：语义空间、向量关系与 RAG 的相关性判断"
date: 2026-11-22 09:34:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 什么是 Embedding：语义空间、向量关系与 RAG 的相关性判断

上一章埋了个伏笔：Embedding 模型决定 RAG 检索的上限。这一章从概念讲起：什么是 Embedding？为什么向量空间能「装下」语义？RAG 又是怎么用两个向量的相似度来判断「相关」的？理解了这三件事，你才能真正看懂 Embedding 模型的评测榜单和选型方法。

## 什么是 Embedding

Embedding 是把数据对象映射到固定大小的连续一维数字数组（向量）的技术。输入的数据对象不限于文本，音频、图像同样可以嵌入；输出是一个通常具有**几百到几千个维度**的向量，每个维度代表某种语义特征或属性。

关键在于：这些数值绝不是随机的。它们必须表示数据对象的语义信息。更确切地说，在 embedding 向量空间中，语义相似的对象映射距离更近，不相似的对象距离更远。这也正是向量模型的学习目标：模型从海量语料中学会「把语义摆对位置」。

```mermaid
flowchart LR
    T[文本] --> M[Embedding 模型]
    A[音频] --> M
    I[图像] --> M
    M --> V[固定大小的连续向量<br/>几百到几千维<br/>每个维度承载语义特征]
```

## 从 one-hot 到稠密向量：为什么需要「学出来」的表示

一个自然的疑问：表示一个词，直接用词表编号不就行了？这就是早期的 **one-hot 编码**：词表里第 i 个词记为第 i 位是 1、其余全 0。它有两个致命问题：一是**维度等于词表大小**（几万到十几万维），稀疏且巨大；二是**任意两个词的向量都正交**，「国王」和「女王」之间看不出任何关联，语义信息为零。

Embedding 的思路是把巨大的稀疏表示**压缩成几百到几千维的稠密向量**，并让训练过程把语义「挤」进这些维度里：相关的词靠近，无关的词远离，甚至把「性别」「时态」这类语义规律编码成稳定的方向。维度从十几万降到几千，不只是省空间，更是让**每一维都承载可复用的语义信息**。这个「学出来的稠密表示」，正是向量空间能支撑语义检索的根本原因。

## 向量空间里的语义关系

「语义被编码进空间」最经典的证据，是几组著名的向量关系（视觉化后就是课程里的三张散点图）：

- **性别 × 皇室**：king 与 queen 距离近，man 与 woman 距离近，而且两组点的「偏移方向」一致；
- **动词时态**：walked 与 swam（都是过去式）距离近，walking 与 swimming（都是进行时）距离近；
- **国家 × 首都**：France 与 Paris 的距离关系，和 Italy 与 Rome 的距离关系一样。

更有意思的是，这些关系可以通过**向量算术**显式表达：king − man + woman 会落在 queen 附近。用一段纯标准库代码验证这三个经典类比（以下向量是手工构造的示意值；真实 embedding 由模型从语料中学出此类关系，这里用最简维度直观展示机制）：

```python
# analogy_vectors.py —— 向量空间中的语义关系：三个经典类比演示（纯标准库）
import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")


def sub(a, b):
    return [x - y for x, y in zip(a, b)]


def add(a, b):
    return [x + y for x, y in zip(a, b)]


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = sum(x * x for x in a) ** 0.5
    nb = sum(x * x for x in b) ** 0.5
    return dot / (na * nb) if na and nb else 0.0


def nearest(vocab, target, exclude):
    scored = sorted(((cosine(target, v), k) for k, v in vocab.items()
                     if k not in exclude), reverse=True)
    return scored


# 维度1：[皇室程度, 性别(+男/-女)]
SPACE_GENDER = {
    "man": [0.0, 1.0], "woman": [0.0, -1.0],
    "king": [0.9, 1.0], "queen": [0.9, -1.0],
    "prince": [0.6, 1.0], "princess": [0.6, -1.0],
}
# 维度2：[步行语义, 游泳语义, 时态(+过去/-进行)]
SPACE_TENSE = {
    "walked": [1.0, 0.0, 1.0], "walking": [1.0, 0.0, -1.0],
    "swam": [0.0, 1.0, 1.0], "swimming": [0.0, 1.0, -1.0],
}
# 维度3：[首都, 国家]
SPACE_CAPITAL = {
    "France": [0.0, 1.0], "Paris": [1.0, 0.0],
    "Italy": [0.0, 1.0], "Rome": [1.0, 0.0],
}


def show(title, vocab, result, exclude):
    top2 = nearest(vocab, result, exclude)[:2]
    print(title)
    for score, name in top2:
        print("  %.3f  %s" % (score, name))
    print()


if __name__ == "__main__":
    r = add(sub(SPACE_GENDER["king"], SPACE_GENDER["man"]), SPACE_GENDER["woman"])
    show("类比1 king - man + woman ≈ ?", SPACE_GENDER, r, {"king", "man", "woman"})

    r = add(sub(SPACE_TENSE["walking"], SPACE_TENSE["walked"]), SPACE_TENSE["swam"])
    show("类比2 walking - walked + swam ≈ ?", SPACE_TENSE, r, {"walking", "walked", "swam"})

    r = add(sub(SPACE_CAPITAL["Paris"], SPACE_CAPITAL["France"]), SPACE_CAPITAL["Italy"])
    show("类比3 Paris - France + Italy ≈ ?", SPACE_CAPITAL, r, {"Paris", "France", "Italy"})
```

本机 `python -I analogy_vectors.py` 的真实运行结果：

```text
类比1 king - man + woman ≈ ?
  1.000  queen
  0.982  princess

类比2 walking - walked + swam ≈ ?
  1.000  swimming

类比3 Paris - France + Italy ≈ ?
  1.000  Rome
```

三组类比全部命中：向量算术的结果落在 queen / swimming / Rome 的位置。类比 1 还能看到次优候选 princess 以 0.982 紧随其后，它和 queen 共享「皇室+女性」的方向，只是皇室程度略低，这说明相似度排序是连续且合理的。真实 embedding 的维度更多、关系更丰富，但机制相同：**语义关系被编码为向量空间中的方向和距离**。

## Embedding 在 RAG 中怎么用

RAG 需要在外部知识库中检索与问题相关的文档，用来增加问题的上下文信息。那「相关」是怎么判断的？**通过计算问题的 embedding 与文档 embedding 的相似性**：与问题向量越相似的文档，越容易被选为上下文。

```mermaid
flowchart LR
    U[User Input 用户输入] --> Q[Query]
    Q --> QE[问题 Embedding]
    D[Documents 文档库] --> IX[Indexing 建索引<br/>文档 Embedding]
    QE --> RT[Retrieval 检索<br/>计算向量相似度]
    IX --> RT
    RT --> RD[Relevant Documents 相关文档]
    RD --> LG[LLM Generation<br/>结合上下文生成]
    LG --> ANS[Answer]
```

这条链路揭示了 Embedding 在 RAG 中的杠杆位置：**Embedding 的好坏直接关系到能否选到相关上下文**。选对了，大模型拿到精准的参考资料；选错了，不相关的上下文混进 prompt，不仅帮不上忙，还会对大语言模型的回答造成干扰（这也是第 2 章「垃圾进垃圾出」原则的向量层版本）。所以给 RAG 挑 Embedding 模型，本质上是在挑「相关性判断的裁判」。

## 小结与关键结论

- Embedding：把数据对象（文本/音频/图像）映射到固定大小、几百到几千维的连续向量，每个维度承载某种语义特征或属性；
- 向量数值不随机：语义相似的对象在空间中更近，不相似的更远，这是向量模型的学习目标；
- 语义关系可被向量算术验证：king−man+woman≈queen、walking−walked+swam≈swimming、Paris−France+Italy≈Rome；
- RAG 的相关性判断 = 问题 embedding 与文档 embedding 的相似度计算，Embedding 质量直接决定上下文选取质量；
- 引入不相关上下文会干扰大模型回答，Embedding 选型因此成为 RAG 工程的关键环节；
- 下一课深入「embedding 是怎么炼成的」：训练原理。
