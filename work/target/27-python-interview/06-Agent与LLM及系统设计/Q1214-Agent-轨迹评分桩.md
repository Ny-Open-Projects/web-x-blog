---
title: "[Q1214] Agent 轨迹评分桩"
date: 2026-11-17
categories: [PythonAgent与系统设计]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q1214 · Agent 轨迹评分桩

> 难度：★★★☆ | 标签：Agent, 评估

**问**：评估 Agent 不能只看最终答案，轨迹(trajectory)怎么打分？

**答**：轨迹评分三个维度：结果（任务是否完成，终态校验）、效率（步数、token 成本、工具调用次数 vs 最优路径）、过程质量（工具错误率、无效循环、危险操作占比）。打分方式：规则桩可自动算效率与安全项；结果项用终态断言或 LLM Judge;过程项用启发式（同一对「工具+结果」连续重复、或同一工具累计失败 3 次 = 循环）。综合分加权，但要保留分项，总分掩盖「答对了但绕了 10 步」或「答错了但流程完美」两类不同问题。回归对比同一批任务在新旧版本的轨迹分，才是 Agent 迭代的有效信号。

```python
# file: code/06_Agent与LLM及系统设计/q1214_trajectory_scoring.py
"""Agent 轨迹评分:结果/效率/过程三维打分,分项保留,加权可调。"""
from collections import Counter


def detect_loop(calls):
    """启发式: 同一对(工具, 结果)连续重复出现, 或同一工具累计失败 3 次以上。"""
    repeated_pair = any(calls[i:i + 2] == calls[i + 2:i + 4] for i in range(len(calls) - 3))
    fails = Counter(tool for tool, ok in calls if not ok)
    return repeated_pair or max(fails.values(), default=0) >= 3


def score_trajectory(traj, task):
    result_ok = traj["final_answer"] == task["expected"]
    # 效率:步数相对最优路径,每多走一步扣 0.5
    step_ratio = traj["steps"] / task["optimal_steps"]
    eff_score = max(0.0, 1.0 - (step_ratio - 1) * 0.5)
    # 过程:工具失败率与无效循环
    calls = traj["tool_calls"]
    fail_rate = sum(1 for _, ok in calls if not ok) / len(calls) if calls else 0
    loop = detect_loop(calls)
    proc_score = (1 - fail_rate) * (0.5 if loop else 1.0)
    total = 0.5 * result_ok + 0.25 * eff_score + 0.25 * proc_score
    return {"result": result_ok, "efficiency": round(eff_score, 2),
            "process": round(proc_score, 2), "total": round(total, 2), "loop": loop}


if __name__ == "__main__":
    task = {"expected": "已退款 100 元", "optimal_steps": 3}
    good = {"final_answer": "已退款 100 元", "steps": 3,
            "tool_calls": [("search_order", True), ("refund", True), ("notify", True)]}
    # 同一对(工具, 结果)反复出现: 查订单成功、退款失败, 循环三轮才成功
    sloppy = {"final_answer": "已退款 100 元", "steps": 8,
              "tool_calls": [("search_order", True), ("refund", False)] * 3
              + [("refund", True), ("notify", True)]}
    wrong = {"final_answer": "已退款 200 元", "steps": 3, "tool_calls": good["tool_calls"]}
    scores = {}
    for name, traj in [("标准轨迹", good), ("绕路轨迹", sloppy), ("错误答案", wrong)]:
        scores[name] = score_trajectory(traj, task)
        print(f"{name}: {scores[name]}")
    s_good, s_sloppy, s_wrong = scores["标准轨迹"], scores["绕路轨迹"], scores["错误答案"]
    assert s_good["total"] == 1.0
    assert s_sloppy["result"] and s_sloppy["efficiency"] < 1.0, "答对但低效要扣效率分"
    assert s_sloppy["process"] < 1.0 and s_sloppy["loop"], "重复调用对触发循环检测"
    assert s_wrong["result"] is False and s_wrong["total"] < 0.6, "结果错是硬伤"
    print("三维分项保留:绕路与错误答案被清晰区分")
```

**追问**：
- optimal_steps 怎么定？答：人工跑通最短路径标定；或用「已通过轨迹的中位数」滚动估计，注意排除长尾复杂任务再统计。
- 轨迹评估集怎么搭？答：复用业务真实任务 30-100 个，带终态断言与最优步数；模型/编排改动后全量重放对比三维分项。

## 背诵要点
- 轨迹评分三维度：结果（任务完成，终态校验/LLM Judge）、效率（步数、token 成本、工具调用次数 vs 最优路径）、过程质量（工具错误率、无效循环、危险操作占比）。
- 过程项用启发式自动算（调用模式重复或同一工具累计失败 3 次 = 循环）;综合分加权但必须保留分项。
- 保留分项的原因：总分掩盖「答对但绕 10 步」与「答错但流程完美」两类不同问题；版本迭代对比同批任务的轨迹分才是有效信号。

## 复盘追问
- 「答对了但绕了 10 步」和「答错了但流程完美」分别该修什么？提示：前者扣效率分改规划/工具选择，后者结果错是硬伤，分项让两类问题不被总分平均掉。
- 循环检测为什么用「调用模式重复」这类启发式？提示：规则可自动计算零成本，能覆盖大部分无效循环；复杂语义循环再靠轨迹 LLM Judge 补充。
