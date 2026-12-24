---
disableNunjucks: true
title: "一图看懂 RAG 进化之路：从朴素 RAG 到模块化 RAG"
date: 2026-11-22 10:42:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 一图看懂 RAG 进化之路：从朴素 RAG 到模块化 RAG

动手优化之前，先看地图。RAG 的架构演进有一条清晰的主线：**朴素 RAG（Naive RAG）→ 高级 RAG（Advanced RAG）→ 模块化 RAG（Modular RAG）**。下面剖析这条进化之路，看清每一代架构解决什么问题、留下了什么问题。后面 14 种检索增强技能，全部都能在这张地图上找到自己的位置。

## 朴素 RAG：输在检索质量

朴素 RAG 就是我们第 7 章实现的 baseline 的抽象：用户提问 → 文档索引与检索 → 相关上下文合并进提示词 → 大语言模型生成答案：

```mermaid
flowchart LR
    U["User Query 用户提问"] --> R["Retrieval 检索"]
    D["Documents 文档"] --> I["Indexing 索引"]
    I --> R
    R --> P["Prompt 组装"]
    P --> L["Frozen LLM 冻结的大模型"]
    L --> O["Output 输出"]
```

这套流程胜在简单直接，适合快速验证可行性，但面对复杂问题精度有限，短板很快就会暴露。它的软肋在检索模块，根源有两个。**其一，用户的问题是不可控的**：同一个诉求有一百种写法，口语化的、含糊的、带错别字的、用同义词的，问题写得什么样，完全不由系统决定。**其二，基于相似度匹配的上下文不一定高质量**：检索回来的上下文可能掺杂噪声，甚至答非所问，而这些不好的上下文会直接污染答案质量。第 7-6 篇实测过的那个场景就是标本：用户问「出差补贴怎么补」，文档写的是「补助」，相似度匹配直接落空。此外检索过程还有更多隐性坑（排序、分块、索引粒度），后面各节会逐一展开。

## 第一代升级：高级 RAG 在检索前后加插件

改进方法出现了，而且非常有工程味：**以检索模块为界，把优化拆成检索前增强和检索后增强两个「插件位」**：

```mermaid
flowchart LR
    A["Pre-Retrieval 检索前"] --> B["Retrieval 检索"]
    B --> C["Post-Retrieval 检索后"]
    C --> D["LLM 生成"]
    A1["问题改写 Query Rewriting"] -.-> A
    A2["问题扩充 Query Expansion"] -.-> A
    C1["重排 Rank"] -.-> C
    C2["融合 Fusion"] -.-> C
```

- **检索前增强（Pre-Retrieval）**：从问题角度出发，对问题进行改写、扩充，增加额外信息，让改写后的问题与知识库中的文档有更高的匹配程度。本质是「既然用户的问题不可控，那就在检索前把它加工成可控的样子」。
- **检索后增强（Post-Retrieval）**：对检索回来的上下文做处理，一是**融合**多种不同的检索策略的结果，以及更普遍的做法：对上下文按相关性**重排**，只选与问题最相关的上下文送入大语言模型。本质是「既然检索结果有噪声，那就在喂给模型前先过滤和排序」。

这两个插件位直接对应本章的两类实战技术（9-4 查询增强、9-6 融合检索、9-7 重排序），它们与朴素 RAG 的区别只是「多了预处理和后处理」，主流程不变——这就是高级 RAG。

## 第二代升级：模块化 RAG 把流程变成积木

高级 RAG 修好了「检索前后」，但它的形状仍是固定流水线。模块化 RAG（Modular RAG）走得更远：**把 RAG 拆成可插拔的模块，再按模式（patterns）组合成不同的系统形态**。架构图上有两层：

- **modules（模块层）**：Routing（路由）、Retrieve（检索）、Rerank（重排）、Read（读取生成）、Fusion（融合）、Demonstrate（示例）、Memory（记忆）等；
- **patterns（模式层）**：Retrieval、Read、Predict 等模式被组合成不同的实现，朴素 RAG、高级 RAG 都成了模块化体系下的特例，还有 DSP 这类更复杂的模式。

与高级 RAG「在固定流程上打补丁」不同，模块化体系能按每一步的结果动态选择走向：同一个系统里，这一轮检索结果好就直接生成，不好就先重写问题再检索，让 Self-RAG 自动决定要不要继续增强、要不要换个问法。适应性正是它高于前两代的地方。

两个从「总体角度优化整个 RAG 流程」的系统性方法尤其出名：

1. **验证判别模块**：在 RAG 流程中加入判断环节，让系统自己评估检索到的内容该不该用、生成的答案可不可靠，代表方法就是 **Self-RAG**（对应 9-9）；
2. **迭代式 RAG**：不把检索当一次性动作，而是**通过多次迭代的方式做检索增强**：每一轮检索从上一轮的生成结果里收获新信息，再发起下一轮检索（对应 9-8）。

从朴素到高级再到模块化，RAG 的进化方向一言以蔽之：**从一条固定流水线，变成一个可编排、可自检、可迭代的系统**。

## 把优化点钉到评估指标上

进化地图还缺最后一根钉子：每个优化点应该改善**哪个评估指标**？把这章要讲的十个技术登记造册，每个标注所处阶段与目标指标（技术清单来自本章课程内容；「目标指标」列是工程经验判断，已声明——每一条都必须在实际项目中用第 8 章的评估循环验证）。纯标准库程序输出登记表与「阶段 × 指标」矩阵：

```python
# -*- coding: utf-8 -*-
"""Optimization registry: RAG enhancement techniques mapped to the four
Ragas metrics they aim to improve (stdlib, 3.7).

Techniques named here are the ones this course chapter teaches (factual);
the "target metric" column is an ENGINEERING INTERPRETATION declared as such,
not a theorem - each mapping must be verified with the chapter-8 evaluation
loop in practice.
"""
# (technique, stage, family, target metrics, lesson)
REGISTRY = [
    (u"Query2doc", u"检索前", u"查询增强", [u"上下文召回"], u"9-4"),
    (u"HyDE", u"检索前", u"查询增强", [u"上下文召回"], u"9-4"),
    (u"子问题查询", u"检索前", u"查询增强", [u"上下文召回"], u"9-4"),
    (u"问题改写", u"检索前", u"查询增强", [u"上下文召回"], u"9-4"),
    (u"Task Step Back", u"检索前", u"查询增强", [u"上下文召回"], u"9-4"),
    (u"多索引增强", u"索引侧", u"多索引", [u"上下文召回"], u"9-5"),
    (u"融合检索", u"检索后", u"融合", [u"上下文召回", u"上下文精度"], u"9-6"),
    (u"重排序 Re-rank", u"检索后", u"重排", [u"上下文精度"], u"9-7"),
    (u"迭代检索增强", u"系统性", u"迭代", [u"上下文召回", u"答案相关性"], u"9-8"),
    (u"Self-RAG 验证判别", u"系统性", u"自评估", [u"忠实性", u"答案相关性"], u"9-9"),
]

STAGES = [u"检索前", u"索引侧", u"检索后", u"系统性"]
METRICS = [u"上下文召回", u"上下文精度", u"忠实性", u"答案相关性"]


if __name__ == u"__main__":
    print("=== optimization registry: technique -> target metric ===")
    for tech, stage, family, metrics, lesson in REGISTRY:
        print("  {:<14} [{:<4}|{:<6}] -> {} (lesson {})".format(
            tech, stage, family, "+".join(metrics), lesson))
    print()
    print("=== stage x metric matrix (which stage can move which metric) ===")
    header = "  {:<8} {}".format("stage", "  ".join(m for m in METRICS))
    print(header)
    for stage in STAGES:
        marks = []
        for m in METRICS:
            hit = any(stage == s and m in ms for _, s, _, ms, _ in REGISTRY)
            marks.append("  +  " if hit else "  .  ")
        print("  {:<8}{}".format(stage, "".join(marks)))
```

本机 Python 3.7.4 实测输出：

```text
=== optimization registry: technique -> target metric ===
  Query2doc      [检索前 |查询增强  ] -> 上下文召回 (lesson 9-4)
  HyDE      [检索前 |查询增强  ] -> 上下文召回 (lesson 9-4)
  子问题查询          [检索前 |查询增强  ] -> 上下文召回 (lesson 9-4)
  问题改写           [检索前 |查询增强  ] -> 上下文召回 (lesson 9-4)
  Task Step Back      [检索前 |查询增强  ] -> 上下文召回 (lesson 9-4)
  多索引增强          [索引侧 |多索引   ] -> 上下文召回 (lesson 9-5)
  融合检索      [检索后 |融合    ] -> 上下文召回+上下文精度 (lesson 9-6)
  重排序 Re-rank    [检索后 |重排    ] -> 上下文精度 (lesson 9-7)
  迭代检索增强      [系统性 |迭代    ] -> 上下文召回+答案相关性 (lesson 9-8)
  Self-RAG 验证判别      [系统性 |自评估   ] -> 忠实性+答案相关性 (lesson 9-9)

=== stage x metric matrix (which stage can move which metric) ===
  stage    上下文召回  上下文精度  忠实性  答案相关性
  检索前       +    .    .    .  
  索引侧       +    .    .    .  
  检索后       +    +    .    .  
  系统性       +    .    +    +  
```

矩阵的读法就是本章的作战地图：**如果你的 baseline 上下文召回差（同义词缺口、问法不匹配），四个阶段都有招**：检索前改问题、索引侧多维度建索引、检索后融合多路结果；**如果上下文精度差（相关内容排不进前列），主攻检索后的重排序**；**如果忠实性、答案相关性差（生成端问题），系统性方法（迭代检索、Self-RAG）才是对症的药**。下一节开始，这些优化点逐个变成代码。

## 小结

- RAG 架构三代演进：朴素 RAG（固定流水线）→ 高级 RAG（检索前后加插件）→ 模块化 RAG（modules + patterns 的可编排系统）。
- 朴素 RAG 的软肋是检索质量低：用户问题不可控 + 相似度匹配带回噪声上下文，两者都会污染答案。
- 高级 RAG 的两个插件位：检索前增强（问题改写、扩充，提高与文档的匹配度）与检索后增强（融合多路检索、按相关性重排后精选上下文）。
- 模块化 RAG 引入 Routing/Rerank/Fusion/Memory 等模块与验证判别（Self-RAG）、迭代检索等系统性范式，从整体角度优化流程。
- 实测的「优化点登记表」把每个技术钉到阶段与目标指标上：召回差四处有招、精度差主打重排、忠实性差走系统性方法，优化要对着评估指标选工具。
