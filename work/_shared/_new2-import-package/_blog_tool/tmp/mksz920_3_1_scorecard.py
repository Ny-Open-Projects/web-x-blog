# -*- coding: utf-8 -*-
"""大模型选型打分卡：多维度加权评估（纯标准库）。

说明：候选模型的各项分数是演示用示例值（0-10 分，企业按自身需求实测评估
后填入），评估维度与加权方法本身是通用的，可直接复用。
"""

import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

# 评估维度与权重：权重之和为 1，按企业自身业务需求调整
CRITERIA = [
    ("任务能力", 0.35),    # 在企业目标任务上的效果
    ("推理成本", 0.25),    # 越省钱分越高
    ("响应速度", 0.15),    # 越快分越高
    ("私有化部署", 0.15),  # 数据安全诉求
    ("上下文长度", 0.10),  # 能装下多少检索内容
]

# 候选模型：各项分数为示例值（0-10）
MODELS = {
    "模型A（闭源旗舰）": [9, 4, 6, 1, 9],
    "模型B（闭源轻量）": [7, 8, 9, 1, 7],
    "模型C（开源可部署）": [8, 9, 7, 10, 8],
}

assert abs(sum(w for _, w in CRITERIA) - 1.0) < 1e-9, "权重之和必须为 1"

results = []
for name, scores in MODELS.items():
    total = sum(s * w for s, (_, w) in zip(scores, CRITERIA))
    results.append((total, name, dict(zip((c for c, _ in CRITERIA), scores))))

results.sort(reverse=True)
print("评估维度与权重：")
for c, w in CRITERIA:
    print("  %-8s %.0f%%" % (c, w * 100))
print()
print("候选模型加权总分（满分 10）：")
for rank, (total, name, detail) in enumerate(results, 1):
    print("  第%d名 %-16s 总分 %.2f" % (rank, name, total))
    print("      " + "  ".join("%s=%d" % (c, s) for c, s in detail.items()))
