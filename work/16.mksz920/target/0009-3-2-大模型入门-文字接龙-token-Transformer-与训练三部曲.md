---
disableNunjucks: true
title: "大模型入门：文字接龙、token、Transformer 与训练三部曲"
date: 2026-11-22 09:16:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 大模型入门：文字接龙、token、Transformer 与训练三部曲

在给 RAG 挑选大语言模型之前，必须先建立对它的正确认知：它怎么生成文字？为什么按 token 计费？Transformer 和自注意力到底在做什么？GPT 系列是怎么一步步变成 ChatGPT 的？这些问题决定了你能不能看懂模型参数表、能不能算清成本、能不能判断一个模型适合你的业务。下面用两个可运行的玩具程序和一张训练流程图，把大模型的底层逻辑一次讲透。

## 三个直觉：接龙、概率、流式

用大模型时你一定注意过：回答不是一次性蹦出来的，而是一段一段流式输出。原因很简单：**大语言模型本质上是生成式模型，它的工作是「文字接龙」**，一个 token 一个 token 串行生成。输入「什么是大语言模型」，模型先生成「大」，然后把原始输入加上刚生成的「大」一起再送进模型，生成「语」……如此循环直到结束符。

算一笔账：这个例子总共生成 13 个字加 1 个结束符，模型**串行执行了 14 次推理**。生成内容一多就相当耗时，所以产品上都是边生成边展示，等全部生成完再显示，延迟感会非常差。

第二个直觉：**大模型是概率模型**。生成下一个字时，它先算出所有候选字的概率，概率越高被选中的机会越大，但不总是选最高，也会给次优字一些机会。所以同一个问题问两次，答案可能不一样，这就是大模型输出随机性的来源。做模型评测时也要记住这一点：同一问题多跑几次，再下稳定结论。

这个「接龙 + 概率」的机制可以用一个玩具程序完整复现：用 3 句企业制度语料训练一个字符级二元模型（bigram，只统计每个字后面接什么字），再按概率抽样生成：

```python
# toy_bigram.py —— 字符级二元模型：模拟大模型的"文字接龙"（纯标准库，玩具模拟）
import collections
import io
import random
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

CORPUS = ("公司实行朝九晚六的考勤制度，迟到要扣分。"
          "年假需要提前三天申请，年假期间工资照发。"
          "报销单要在十五天内提交，报销流程走线上审批。")


def build_bigram(text):
    counts = collections.defaultdict(collections.Counter)
    for a, b in zip(text, text[1:]):
        counts[a][b] += 1  # 统计每个字后面接什么字、各多少次
    return counts


def generate(model, start, length=14, seed=1):
    rng = random.Random(seed)
    cur, out = start, [start]
    for _ in range(length):
        cands = model.get(cur)
        if not cands:
            out.append("。")
            break
        chars = list(cands)
        weights = [cands[c] for c in chars]
        cur = rng.choices(chars, weights=weights)[0]  # 按概率抽样
        out.append(cur)
    return "".join(out)


model = build_bigram(CORPUS)

dist = model["假"]
total = sum(dist.values())
print("「假」的下一个字概率分布：",
      {c: "%d/%d" % (n, total) for c, n in dist.items()})
print("以「年」开头接龙（seed=1）：", generate(model, "年", seed=1))
print("以「年」开头接龙（seed=7）：", generate(model, "年", seed=7))
```

本机 `python -I toy_bigram.py` 的真实运行结果：

```text
「假」的下一个字概率分布： {'需': '1/2', '期': '1/2'}
以「年」开头接龙（seed=1）： 年假期间工资照发。年假期间工资
以「年」开头接龙（seed=7）： 年假需要扣分。年假需要扣分。报
```

看 seed=7 的输出：「**年假需要扣分**」，语料里根本没有这句话（原文是「需要提前三天申请」和「迟到要扣分」）。这就是概率模型的本质：它接出的是**统计上合理的序列**，不是经过事实核查的知识。真实大模型靠数千亿参数捕捉长程依赖，生成的句子远比这个玩具通顺，但机制相同：**幻觉不是 bug，而是概率模型的天性**，这也是 RAG 存在的理由。

## token：大模型的通用货币

大模型预测的每一个「字」，术语叫 **token**（词元）。现在几乎所有大模型都按 token 计费：GPT-4o 输入 5 美元/百万 token、输出 15 美元/百万 token；国内产品便宜不少，DeepSeek 输入 1 元/百万 token、输出 2 元/百万 token。

所有 token 组成词表（vocab）。几个参考数字：GPT-3 词表约 5 万，阿里千问 2（Qwen2）约 15 万，Llama 3.1 约 12 万。不过要注意：**token 并不等于一个单词或一个汉字**，它通常是介于单词和字母之间的「子词」（subword）。

token 是怎么造出来的？这个过程叫**分词**（tokenization）：输入文本先切成 token 再进模型；模型输出的也是 token，再通过逆分词变回人类可读的文本。主流算法（如 BPE，Byte Pair Encoding）的思路一致：把语料拆成最小粒度（字母/汉字）作为初始词表，然后反复统计**相邻组合的词频**，把最高频的组合合并成新 token 加入词表，循环直到词表达到预设规模。

下面用一个迷你 BPE 程序把全过程跑出来：

```python
# mini_bpe.py —— 手搓一个迷你 BPE 分词器（纯标准库）
import io
import sys
from collections import Counter

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

CORPUS = ["best", "test", "rest", "vest", "fastest",
          "best", "test", "best"]  # 语料：词可重复出现


def to_symbols(word):
    return tuple(word)  # 初始：拆成最小粒度（字母）


def merge(word, pair):
    out, i = [], 0
    while i < len(word):
        if i < len(word) - 1 and (word[i], word[i + 1]) == pair:
            out.append(word[i] + word[i + 1])  # 相邻两符号合并为新 token
            i += 2
        else:
            out.append(word[i])
            i += 1
    return tuple(out)


words = [to_symbols(w) for w in CORPUS]
vocab = set(c for w in words for c in w)
print("初始词表（最小粒度字符）：", sorted(vocab))

merges = []
for step in (1, 2):
    pairs = Counter()
    for w in words:
        for a, b in zip(w, w[1:]):
            pairs[(a, b)] += 1  # 统计相邻组合的词频
    best_pair, freq = pairs.most_common(1)[0]
    new_token = best_pair[0] + best_pair[1]
    words = [merge(w, best_pair) for w in words]
    vocab.add(new_token)
    merges.append(best_pair)
    print("第%d轮：最高频相邻组合 %s 出现 %d 次 -> 合并为 %r 加入词表"
          % (step, best_pair, freq, new_token))

print("最终词表：", sorted(vocab))
print("用学到的子词切分新词：")
for word in ("fastest", "text"):
    sym = to_symbols(word)
    for pair in merges:
        sym = merge(sym, pair)
    print("  %s -> %s" % (word, " ".join(sym)))
```

本机 `python -I mini_bpe.py` 的真实运行结果：

```text
初始词表（最小粒度字符）： ['a', 'b', 'e', 'f', 'r', 's', 't', 'v']
第1轮：最高频相邻组合 ('s', 't') 出现 9 次 -> 合并为 'st' 加入词表
第2轮：最高频相邻组合 ('e', 'st') 出现 8 次 -> 合并为 'est' 加入词表
最终词表： ['a', 'b', 'e', 'est', 'f', 'r', 's', 'st', 't', 'v']
用学到的子词切分新词：
  fastest -> f a st est
  text -> t e x t
```

先合并谁完全由语料统计决定（这份语料里 `st` 出现 9 次排第一，随后 `est` 水到渠成），但思想与课程中 `es`→`est` 的例子一致。注意切分 `text` 时 `x` 不在学到的子词里，只能按单字符切：**高频片段成为 token，生僻组合退回字符**，这正是子词的精髓： unhappy = `un` + `happy`，`un` 还能拼出 unlike、unlock，既保留语义，又控制了词表规模。

为什么不用整词或单字符做 token？两个方向的缺陷都很明确：

- **整词**：时态变化（like/likes/liked）让词表爆炸，训练难度加大；出现新词就超出词表，只能标记为 unknown；语义重复的词各占一个 token 也浪费模型容量；
- **单字符**：词表虽小，但单个字母几乎没有语义信息，同样增加训练难度。

子词是两者之间的黄金平衡点。

## Transformer：一切成果的地基

现在几乎所有大模型产品都基于 **Transformer** 架构，它由 Google 在 2017 年的论文《Attention is all you need》中提出，最初用于机器翻译。架构分三部分：

```mermaid
flowchart TB
    IN[输入 token 序列] --> ENC[编码器 Encoder<br/>生成全局语义特征]
    ENC --> DEC[解码器 Decoder<br/>根据语义信息逐个生成文本]
    DEC --> CLS[分类层<br/>预测下一个 token 的概率]
    OUT[输出概率分布] --> CLS
    ENC -.演化出 BERT 类语义模型<br/>常用于 Embedding.-> E[Embedding 模型]
    DEC -.当前主流大模型采用.-> M[Decoder-only 大模型]
```

编码器负责理解，演化出了 BERT 这类语义模型，后面选型 Embedding 模型时你会再遇到它；解码器负责生成，是当前主流大模型（GPT 系列）采用的部分；分类层把解码结果变成「下一个 token 的概率」，正好接上前面讲的文字接龙。

架构中最核心的机制是**多头注意力（multi-head attention）中的自注意力（self-attention）**。它解决的问题是，好的语义特征必须结合上下文：同一个词在不同语境里含义完全不同（「苹果」可以是水果也可以是公司）。自注意力让每个 token 与序列中的**所有**其他 token 建立关联，关联强度不同：经典例句 「The animal didn't cross the street because it was too tired」 中，`it` 与 `animal` 的关联最强，模型由此判定 `it` 指代 animal 而不是 street。

相比循环神经网络（RNN）和长短时记忆网络（LSTM），自注意力能直接捕捉**全局特征**，一步建立任意两个 token 的联系，这是 Transformer 胜出的关键，也为大模型时代奠定了地基。

## 从 GPT-1 到 ChatGPT：训练三部曲

以 OpenAI 的产品线为例，大模型的演变脉络非常清晰：

```mermaid
flowchart LR
    T[2017 Transformer] --> P[预训练 Pre-training<br/>GPT-1 2018 1.2亿参数<br/>GPT-2 2019 15亿<br/>GPT-3 1750亿]
    P --> S[指令微调 SFT<br/>人工标注任务指令数据]
    S --> R[基于人类反馈的强化学习 RLHF<br/>奖励模型 + PPO 算法]
    R --> M[GPT-4 / GPT-4o<br/>拓展图像语音多模态]
```

- **预训练阶段**：GPT-1（2018，1.2 亿参数）到 GPT-2（2019，15 亿）再到 GPT-3（1750 亿），架构都基于 Transformer 的**解码器**，变化不大。核心发现是「把模型做大、语料堆够，性能就显著提升」。GPT-3 已能通过提示词做摘要、写文章，但会产出不真实、有毒或无帮助的内容；
- **指令微调（SFT）**：让模型学会「听指令办事」：收集情感分析、句法分析、摘要、翻译等各类任务的指令数据（任务描述 + 对应答案），这一步需要大量人工标注。但指令数据有限，覆盖不了复杂多变的现实场景；
- **基于人类反馈的强化学习（RLHF）**：训练一个**奖励模型**充当「导师」，代表人类意志评判生成结果的好坏。人的判断很主观、难以量化，OpenAI 的方案是用**相对等级代替绝对数值**：给定四个结果，只需人工标注哪个最好、哪个最差。有了奖励模型，再用 PPO 强化学习算法不断更新模型权重，让输出与人类价值观对齐，包括安全性与可用性。

这套「预训练 + 指令微调 + RLHF」就是如今几乎所有大模型的标准训练框架。用职场做个类比就很好记：**预训练像从小学到大学**：海量通用知识，获得阅读写作等基本技能；**指令微调像入职培训**：学习岗位所需的特定能力；**RLHF 像导师制**：导师对你的工作结果给出反馈，做得好加强、做得不好改正，一段时间后你就能独当一面。GPT-4/GPT-4o 则在此基础上把能力从文本拓展到图像、语音等多模态。

## 大模型的能力图谱

最后给大模型的能力画个像，分三大类：

```mermaid
mindmap
  root((大模型能力))
    基础能力
      理解能力
      世界知识
      编码能力
      多语言能力
    涌现能力
      推理能力
      指令遵循
      上下文学习
    增强能力
      自我改进
      工具使用
      与用户交互
```

基础能力是预训练直接赋予的；涌现能力（推理、指令遵循、上下文学习）是规模变大后「涌现」出来的，这也是 RAG 能通过提示词注入上下文工作的前提；增强能力（自我批判、使用工具）则是 Agent 的基石，第 11 章 agentic RAG 会回来用到它。

## 小结与关键结论

- 大模型的工作机制是**文字接龙**：串行逐 token 生成，所以有流式输出；本质是**概率模型**，不总选最高概率，因此输出有随机性、也可能有幻觉；
- token 是介于单词和字符之间的子词，按 token 计费（GPT-4o 输入 5 美元/百万；DeepSeek 输入 1 元/百万）；词表由 BPE 等分词算法从语料统计中「合并高频组合」得来；
- Transformer（2017，《Attention is all you need》）= 编码器 + 解码器 + 分类层；自注意力让每个 token 与全部 token 建立关联，捕捉全局语义，胜过 RNN/LSTM；
- 训练三部曲：预训练（GPT-1 1.2 亿 → GPT-3 1750 亿参数）→ 指令微调 → RLHF（奖励模型 + PPO），这是所有主流大模型的标准框架；
- 能力分三层：基础能力、涌现能力、增强能力，后两者分别是 RAG 和 Agent 的技术前提。
