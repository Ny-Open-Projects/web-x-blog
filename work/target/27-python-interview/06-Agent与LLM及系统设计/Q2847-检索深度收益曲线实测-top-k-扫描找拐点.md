---
title: [Q2847] 检索深度收益曲线实测：top_k 扫描找拐点
date: 2026-11-17
categories: [PythonAgent与系统设计]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q2847 · 检索深度收益曲线实测：top_k 扫描找拐点

> 难度：★★☆☆ | 标签：RAG, 检索， 评估

**问**：top_k 该定多少？拍脑袋和实测各怎么做，实测要看哪两个指标？

**答**：top_k 是最容易被拍脑袋定的参数：k 太小漏证据，k 太大灌噪音还烧 token。实测方法是拿评估集扫 k:每个 k 算平均召回率和对应的上下文字符成本，画出收益曲线；召回率随 k 单调不减，但边际收益递减，取「再加深几乎不再提升」的拐点。曲线还顺手回答了另一个问题：从拐点再加深一档，要多付多少上下文成本换来不到百分之一的召回，这笔账在容量评审时最有说服力。注意评估集要覆盖不同难度，简单题可能在 k=1 就饱和、难题要很深，整体拐点是加权结果；换 embedding 模型或换语料后曲线要重扫，拐点不是永久常数。

```python
# file: code/06_Agent与LLM及系统设计/q2847_depth_curve.py
"""Q2847 检索深度收益曲线实测:top_k 扫描 找拐点。

top_k 不是拍脑袋定的:k 太小漏证据,k 太大灌噪音烧 token。拿评估集
扫一遍 k,画召回率随 k 的收益曲线,找「再加深几乎不再提升」的拐点,
用数据定检索深度,还能顺带算出每加一档要付多少上下文成本。
"""

VOCAB = ["退款", "发票", "物流", "合同", "条款", "库存"]
DOCS = {
    "d1": "退款 政策 退款 时限",
    "d2": "退款 流程 审核",
    "d3": "退款 发票 冲红",
    "d4": "发票 开具 抬头",
    "d5": "物流 发货 签收",
    "d6": "合同 条款 签署",
    "d7": "库存 盘点 补货",
    "d8": "退款 物流 运费",
}
EVAL = [
    ("退款", {"d1", "d2", "d3", "d8"}),
    ("发票", {"d3", "d4"}),
    ("物流", {"d5", "d8"}),
]


def embed(text):
    return [text.split(" ").count(w) for w in VOCAB]


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = sum(x * x for x in a) ** 0.5
    nb = sum(x * x for x in b) ** 0.5
    return dot / (na * nb) if na and nb else 0.0


def search(q, k):
    qv = embed(q)
    scored = [(cosine(qv, embed(t)), d) for d, t in DOCS.items()]
    scored.sort(key=lambda x: (-x[0], x[1]))
    return [d for _, d in scored[:k]]


def main():
    doc_chars = sum(len(t) for t in DOCS.values()) / float(len(DOCS))
    ks = [1, 2, 4, 6, 8]
    curve = []
    for k in ks:
        recalls = []
        for q, rel in EVAL:
            top = search(q, k)
            recalls.append(len(set(top) & rel) / float(len(rel)))
        curve.append((k, sum(recalls) / len(recalls), k * doc_chars))
    for k, r, cost in curve:
        print("k=%d recall=%.3f 上下文字符=%.0f" % (k, r, cost))
    recalls_only = [r for _, r, _ in curve]
    assert recalls_only == sorted(recalls_only), curve  # 召回单调不减
    peak = max(recalls_only)
    knee = next(k for k, r, _ in curve if r >= 0.9 * peak)
    assert knee <= 4, knee  # 拐点之前已拿到绝大部分收益
    print("拐点:k=%d,此后召回几乎不再提升,多灌的只有噪音" % knee)


if __name__ == "__main__":
    main()
```

**追问**：
- 追问一：召回率的真值哪来？ 答：评估集里每题人工标注相关文档集合，离线真值贵但一次投入长期复用，线上可以用点击行为近似。
- 追问二：rerank 之后拐点会变吗？ 答：会，重排把对的结果顶到前面，同样的召回率需要的 k 更小，曲线要按管线整体扫。

## 背诵要点

- top_k 靠扫评估集来定：每个 k 算平均召回率与上下文字符成本，画收益曲线找「再加深几乎不提升」的拐点。
- 召回率随 k 单调不减但边际收益递减；从拐点再加深一档，往往用不到百分之一的召回换更多成本。
- 评估集要覆盖不同难度；换 embedding 模型或语料后曲线要重扫，拐点不是永久常数。

## 复盘追问

- 为什么召回率随 k 单调不减，仍要找拐点而不是直接取最大 k？
- 从拐点再加深一档的成本账，为什么在容量评审里最有说服力？
