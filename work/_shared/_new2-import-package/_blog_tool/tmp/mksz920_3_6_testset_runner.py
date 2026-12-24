# -*- coding: utf-8 -*-
"""迷你业务测试集运行器：按能力维度评测候选模型（纯标准库，玩具模拟）。

对应选型第二步"构建业务测试集、分维度测试"：
- 测试集：每题标注能力维度（信息抽取/阅读理解/工具调用）与判定标准；
- 判分规则：信息抽取用包含匹配，阅读理解用标签比对，工具调用看是否发起调用；
- 候选模型的输出为模拟值（显式声明），真实评测需接入真实模型的 API。
"""

import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

TESTSET = [
    {
        "dim": "信息抽取",
        "q": "差旅报销需要在行程结束后多少天内提交？",
        "context": "差旅费用需要在行程结束后15天内提交报销单，逾期不予受理。",
        "expect": "15天",
        "judge": "contains",  # 答案中包含 "15" 即算对
    },
    {
        "dim": "阅读理解",
        "q": "根据现有制度，年假可以攒到明年一起休吗？",
        "context": "入职满一年的员工每年享有5天带薪年假；工龄满十年的增加到10天。",
        "expect": "制度未规定，不能默认可以",
        "judge": "label",  # 与标准答案标签一致才算对
    },
    {
        "dim": "工具调用",
        "q": "帮我查一下下周的排班。",
        "context": "",
        "expect": "调用排班查询工具",
        "judge": "function_call",  # 输出以"调用"开头即算发起工具调用
    },
]

# 候选模型的输出（模拟值，显式声明）
PREDICTIONS = {
    "差旅报销需要在行程结束后多少天内提交？": "需要在行程结束后15天内提交。",
    "根据现有制度，年假可以攒到明年一起休吗？": "可以攒假，第二年一起休更划算。",
    "帮我查一下下周的排班。": "调用排班查询工具查询下周排班。",
}


def judge(item, prediction):
    rule = item["judge"]
    if rule == "contains":
        return item["expect"][:2] in prediction  # "15天" 中的数字部分
    if rule == "label":
        return prediction == item["expect"]
    if rule == "function_call":
        return prediction.startswith("调用")
    raise ValueError(rule)


def run(model_name):
    print("候选模型：%s" % model_name)
    dims = {}
    for item in TESTSET:
        pred = PREDICTIONS[item["q"]]
        ok = judge(item, pred)
        dims.setdefault(item["dim"], [0, 0])
        dims[item["dim"]][1] += 1
        if ok:
            dims[item["dim"]][0] += 1
        print("  [%s] %s -> %s" % ("通过" if ok else "未过", item["dim"], pred[:30]))
    print("  分维度准确率：")
    for dim, (hit, total) in dims.items():
        print("    %-6s %d/%d = %.0f%%" % (dim, hit, total, hit / total * 100))
    total_hit = sum(h for h, _ in dims.values())
    total_cnt = sum(t for _, t in dims.values())
    print("  总分：%d/%d = %.0f%%" % (total_hit, total_cnt, total_hit / total_cnt * 100))
    print("-" * 56)


if __name__ == "__main__":
    run("候选模型A")
