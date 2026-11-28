# -*- coding: utf-8 -*-
"""开源大模型目录筛选器：按选型条件过滤模型清单（纯标准库）。

目录数据来自课程盘点的 2023-2024 国内外主流开源模型；
闭源模型不提供模型文件下载，不进入"可本地部署"筛选范围。
"""

import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

# (模型, 公司, 参数规模标注, 参数规模数值B(未知为None), 架构, 是否开源)
CATALOG = [
    ("Llama 3.1",   "Meta",     "405B",   405,  "稠密", True),
    ("Llama 3.1",   "Meta",     "70B",    70,   "稠密", True),
    ("Qwen2",       "阿里巴巴", "72B",    72,   "稠密", True),
    ("GLM-4",       "智谱AI",   "9B",     9,    "稠密", True),
    ("DeepSeek-V2", "深度求索", "MoE",    None, "MoE",  True),
    ("Baichuan2",   "百川智能", "13B",    13,   "稠密", True),
    ("CPM 系列",    "面壁智能", "小钢炮", None, "稠密", True),
    ("Mixtral",     "Mistral AI", "8x7B", None, "MoE", True),
]


def select(models, max_params_b=None, arch=None):
    """按条件筛选：参数规模上限、架构；未标注规模的模型不参与规模过滤。"""
    out = []
    for m in models:
        name, vendor, label, params, architecture, open_source = m
        if not open_source:
            continue
        if arch is not None and architecture != arch:
            continue
        if max_params_b is not None and params is not None and params > max_params_b:
            continue
        out.append(m)
    return out


def show(title, rows):
    print(title)
    if not rows:
        print("  （无匹配）")
    for name, vendor, label, params, arch, _ in rows:
        print("  %-12s %-6s 规模=%-7s 架构=%s" % (name, vendor, label, arch))
    print()


show("全部开源模型目录：", CATALOG)
show("筛选1：要私有化部署，参数不超过 100B：", select(CATALOG, max_params_b=100))
show("筛选2：要 MoE 架构（推理时只激活部分专家，省算力）：", select(CATALOG, arch="MoE"))
