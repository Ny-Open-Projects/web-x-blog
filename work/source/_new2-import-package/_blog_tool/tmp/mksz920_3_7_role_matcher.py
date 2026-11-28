# -*- coding: utf-8 -*-
"""AI 项目角色技能匹配自测（纯标准库）。

四种角色的技能要求来自课程内容盘点；把 MY_SKILLS 换成你自己的技能清单，
即可算出与各角色的匹配度和差距清单。
"""

import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

ROLE_SKILLS = {
    "产品经理": ["大模型基础概念", "能力边界分析", "提示词使用", "业务数据评估"],
    "应用开发工程师": ["Transformer基础", "调用大模型", "提示词技术", "Python",
                   "LangChain", "向量数据库", "技术选型", "容错设计"],
    "推理部署工程师": ["vLLM", "TensorRT-LLM", "模型量化", "CUDA编程", "性能测试"],
    "算法工程师": ["预训练", "指令微调", "LoRA", "Megatron", "DeepSpeed", "模型评测"],
}

# 换成你自己的技能清单
MY_SKILLS = ["Python", "提示词技术", "向量数据库", "LangChain", "技术选型", "Transformer基础"]


def match(role_skills, my_skills):
    hit = [s for s in role_skills if s in my_skills]
    missing = [s for s in role_skills if s not in my_skills]
    return len(hit) / len(role_skills), hit, missing


results = []
for role, skills in ROLE_SKILLS.items():
    ratio, hit, missing = match(skills, MY_SKILLS)
    results.append((ratio, role, hit, missing))

results.sort(reverse=True)
print("我的技能清单：%s" % "、".join(MY_SKILLS))
print()
for ratio, role, hit, missing in results:
    print("%s  匹配度 %.0f%%（命中 %d/%d）" % (role, ratio * 100, len(hit), len(hit) + len(missing)))
    if missing:
        print("    缺口：%s" % "、".join(missing))
