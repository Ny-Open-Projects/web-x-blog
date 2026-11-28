---
disableNunjucks: true
title: "从零件到产品：搭建制度问答 Baseline RAG"
date: 2026-11-22 10:16:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 从零件到产品：搭建制度问答 Baseline RAG

前面几章我们分别完成了大语言模型、Embedding 模型、向量数据库的选型，以及企业复杂数据的处理方法，这些零件都是构建 RAG 系统的必备模块。零件备齐，本章开始**总装**：搭建一个基于制度问答的 RAG 系统，包含知识库构建与查询、检索、生成的完整 RAG pipeline。更重要的是，本章按正规的软件开发过程来走：需求分析、技术选型、架构设计、开发实战，让你完整经历一次 RAG 应用从零到一的软件工程全过程。

## 本章的起点：零件已经全部就位

回顾一下我们手上已有的零件，它们恰好对应 RAG 系统的每个环节：

```mermaid
mindmap
  root((已就位的零件))
    大语言模型
      回答的大脑
      第3章选型
    Embedding 模型
      语义向量化
      第4章选型
    向量数据库
      知识库载体
      第5章选型与实战
    企业数据处理
      读取 清洗 分块
      第6章流水线
```

这些模块在前面各自独立出现，本章要把它们咬合成一台完整的机器：企业制度文档经第 6 章的流水线变成语义块，入库成为知识库；用户提问后检索相关知识块，拼进提示词，交给大模型生成有据可依的回答。

## 总装流水线：按软件工程过程走

本章刻意按照标准的软件开发过程组织，这也是任何企业级 AI 项目该有的节奏：

```mermaid
flowchart LR
    A[需求分析 功能与数据源] --> B[技术选型]
    B --> C[架构设计]
    C --> D[开发实战 开发与测试]
    D --> E[完整 RAG pipeline 上线]
```

先把需求说清楚（功能分析、依赖数据源分析），再根据需求和数据做各组件的技术选型，接着设计项目整体架构，最后进入开发实战完成系统开发与测试，这样便完成了 RAG 系统的一次完整软件开发。本章最后还有一个特别的环节：对比 AI 应用开发与传统软件开发的思维差异，给从传统开发转向 AI 应用开发的读者一张「换脑地图」。

另外要注意本章标题里的关键词 **baseline（基线）**：我们这一版的目标不是一步到位的完美系统，而是一个**能跑通全流程的最小可用版本**，做到知识库能建、检索能中、答案能出。基线的价值在于它是一切后续优化的参照物：先有一个可量化评估的起点，后面每一项改进（第 9 章会系统性地做十余种检索增强优化）才有对照，才知道「改了之后到底有没有变好」。这是工程上非常重要的一步棋：先让系统丑陋地工作，再让它漂亮地工作。

## 本章的五站

- **第一站，需求分析**（7-2）：企业员工制度问答助手要解决什么问题、依赖哪些数据。
- **第二站，技术选型**（7-3）：大模型、Embedding、向量库在本项目中的具体选型与理由。
- **第三站，架构设计**（7-4）：数据入库链路与查询链路的整体设计。
- **第四站，实战**（7-5）：动手实现制度问答的 baseline RAG。
- **第五站，总结展望**（7-6）：AI 应用开发与传统软件开发的区别。

## 骨架先行：40 行代码看清 RAG pipeline

在进入正式需求分析之前，先用纯标准库把整个 pipeline 的骨架搭出来，让「知识库构建 → 查询检索 → 增强 → 生成」四个阶段看得见摸得着（向量为手工构造的模拟 embedding；LLM 端以组装好的提示词表示）：

```python
# -*- coding: utf-8 -*-
"""MiniRAG：用纯标准库呈现 RAG pipeline 骨架。
知识库构建 -> 检索（余弦 Top-K）-> 增强上下文组装 ->（LLM 生成）。
向量是手工构造的模拟 embedding；LLM 端以组装好的提示词表示。
"""
import math

DOCS = [
    {"id": "d1", "text": u"入职满一年可享5天带薪年假。", "vec": [0.9, 0.1, 0.2, 0.0]},
    {"id": "d2", "text": u"报销需提供发票与主管审批。", "vec": [0.1, 0.9, 0.3, 0.0]},
    {"id": "d3", "text": u"机房进出需安全权限。", "vec": [0.0, 0.2, 0.1, 0.9]},
]
QUERY_VEC = [0.9, 0.0, 0.1, 0.0]   # 问题"年假有几天"的模拟向量
QUERY_TEXT = u"年假有几天？"


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb)


class MiniRAG(object):
    def __init__(self):
        self.knowledge = []                       # 知识库构建阶段

    def add_knowledge(self, doc):
        self.knowledge.append(doc)

    def retrieve(self, query_vec, top_k=1):       # 查询检索阶段
        scored = [(cosine(query_vec, d["vec"]), d) for d in self.knowledge]
        scored.sort(key=lambda t: -t[0])
        return scored[:top_k]

    def build_prompt(self, query, hits):          # 增强上下文阶段
        ctx = u"\n".join("[{}] sim={:.4f} {}".format(d["id"], s, d["text"]) for s, d in hits)
        return u"请仅根据以下上下文回答问题。\n上下文：\n{}\n问题：{}".format(ctx, query)

    def ask(self, query_vec, query, top_k=1):
        hits = self.retrieve(query_vec, top_k)
        return self.build_prompt(query, hits)     # 生成阶段：prompt 交给 LLM


if __name__ == "__main__":
    rag = MiniRAG()
    for d in DOCS:
        rag.add_knowledge(d)
    print("knowledge base size:", len(rag.knowledge))
    print("---- assembled prompt sent to LLM ----")
    print(rag.ask(QUERY_VEC, QUERY_TEXT))
```

本机 Python 3.7.4 实测输出：

```text
knowledge base size: 3
---- assembled prompt sent to LLM ----
请仅根据以下上下文回答问题。
上下文：
[d1] sim=0.9884 入职满一年可享5天带薪年假。
问题：年假有几天？
```

三个阶段在这个骨架里一目了然：`add_knowledge` 是知识库构建（对应第 6 章整条数据流水线的终点）；`retrieve` 用余弦相似度命中了年假制度块（0.9884，语义检索又准了一次）；`build_prompt` 把检索结果组装成带约束的提示词，「请仅根据以下上下文回答」这句约束正是 RAG 抑制幻觉的关键手法之一：把模型圈定在检索到的证据范围内作答，答不出就说不知道，而不是编造。真正的系统里，这个提示词会被发往第 3 章选型的大模型端点。

还有一个细节值得品味：`retrieve` 里的 Top-K 参数（这里取 1）是整条链路上最需要调优的旋钮之一——取得太少可能漏掉关键制度条款，取得太多又会把无关内容塞进上下文。骨架阶段我们先用最朴素的实现，把每个阶段的能力边界摸清楚，正式开发时再逐个精修。骨架虽小，五脏俱全；接下来就按软件工程的过程，把它升级成正式的项目。

## 小结

- 前几章的四大模块（大模型、Embedding、向量数据库、数据处理）在本章总装为完整的制度问答 RAG 系统。
- 本章按软件工程过程推进：需求分析（功能 + 数据源）→ 技术选型 → 架构设计 → 开发实战（开发与测试），完整走一遍 RAG 应用的开发流程。
- MiniRAG 骨架实测：知识入库、余弦检索命中目标制度块、增强提示词组装，RAG pipeline 的每个阶段都有了可运行的对应物。
- 章末思维篇预告：AI 应用开发与传统软件开发的差异，是转型者必须完成的思维升级。
