# -*- coding: utf-8 -*-
"""MTEB 榜单初步筛选示例（数据为模拟数据，仅用于演示筛选逻辑）。
筛选条件：
  1. Retrieval 检索得分 >= 60（示意阈值）
  2. 语言支持包含 zh（中文）
  3. 参数量 <= 500M（部署资源友好）
  4. 维度在 512~1024 之间（语义能力与性能折中）
  5. 最大 token 数 >= 512（给文档分块留空间）
"""
import csv

ROWS = [
    # name, params_m, dim, max_tokens, langs, retrieval_score
    ["modelA-embed-large", 7000, 4096, 8192, "zh,en", 68.5],
    ["modelB-embed-base", 325, 1024, 8192, "zh,en", 65.2],
    ["modelC-embed-small", 110, 512, 512, "zh,en", 61.8],
    ["modelD-en-only", 220, 768, 512, "en", 63.0],
    ["modelE-llm-tuned", 7000, 4096, 4096, "zh,en", 67.1],
]

CONDITIONS = [
    ("retrieval>=60", lambda r: r[5] >= 60),
    ("lang包含zh", lambda r: "zh" in r[4].split(",")),
    ("params<=500M", lambda r: r[1] <= 500),
    ("dim in 512..1024", lambda r: 512 <= r[2] <= 1024),
    ("max_tokens>=512", lambda r: r[3] >= 512),
]

reader = csv.reader(["|".join(str(x) for x in r) for r in ROWS], delimiter="|")
passed = []
for name, params, dim, tokens, langs, score in reader:
    row = [name, int(params), int(dim), int(tokens), langs, float(score)]
    failed = [label for label, ok in CONDITIONS if not ok(row)]
    if failed:
        print("PASS-FAIL %-20s -> %s" % (name, ",".join(failed)))
    else:
        passed.append(row)

print("\n=== 通过初筛的候选（按检索得分降序） ===")
for name, params, dim, tokens, langs, score in sorted(passed, key=lambda r: -r[5]):
    print("%-20s params=%dM dim=%d max_tokens=%d retrieval=%.1f"
          % (name, params, dim, tokens, score))
