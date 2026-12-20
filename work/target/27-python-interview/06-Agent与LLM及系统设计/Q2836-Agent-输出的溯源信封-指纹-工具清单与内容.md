---
title: [Q2836] Agent 输出的溯源信封：指纹 工具清单与内容哈希
date: 2026-11-17
categories: [PythonAgent与系统设计]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q2836 · Agent 输出的溯源信封：指纹 工具清单与内容哈希

> 难度：★★★☆ | 标签：Agent, 可溯源， 输出

**问**：答案发出去之后被截图转发甚至改了数字，你怎么自证「原文是什么、依据是什么」？

**答**：给每个回答附一个溯源信封，四件事说清楚：run_id 串起全链路日志；输入指纹锁定用户到底问了什么，归一化后哈希，同一个问题换个措辞空白也能对上；工具调用清单回答「结论动用了哪些数据」；内容哈希让下游一步验真，任何篡改都对不上。信封的价值在争议时刻：客诉、审计、合规调查时，你能在几分钟内还原这答案是哪次运行、读了哪些文档、原文哈希是否匹配。注意输入指纹要先做空白折叠等归一化，否则指纹库全是假阴性。哈希用整段答案原文计算，信封跟着答案一起存储而不是分开存。

```python
# file: code/06_Agent与LLM及系统设计/q2836_provenance_envelope.py
"""Q2836 Agent 输出的溯源信封:指纹 工具清单与内容哈希。

答案离开 Agent 边界后就可能被转发 截图 改写。给每个回答附一个溯源
信封:run_id 串起全链路日志,输入指纹锁定用户到底问了什么,工具
调用清单回答「结论靠什么得出」,内容哈希让下游能验证答案没被篡改。
"""

import hashlib


def norm_text(s):
    return " ".join(s.split()).strip()


def make_envelope(run_id, user_input, answer, tool_calls, model_version):
    return {
        "run_id": run_id,
        "model_version": model_version,
        "input_fp": hashlib.sha256(
            norm_text(user_input).encode("utf-8")).hexdigest()[:16],
        "tool_calls": list(tool_calls),
        "content_hash": hashlib.sha256(
            answer.encode("utf-8")).hexdigest(),
    }


def verify(envelope, answer):
    """下游验真:重算内容哈希比对,任何改动都会暴露。"""
    expect = hashlib.sha256(answer.encode("utf-8")).hexdigest()
    return expect == envelope["content_hash"]


def main():
    answer = "本季度退款平均 3 个工作日到账。"
    env = make_envelope(
        run_id="run_20261105_001",
        user_input="  退款   多久到账? ",
        answer=answer,
        tool_calls=["search(policy_v3)", "read_doc(d1)"],
        model_version="glm-x-2026Q4",
    )
    assert env["input_fp"] == hashlib.sha256(
        u"退款 多久到账?".encode("utf-8")).hexdigest()[:16], env   # 归一化后指纹稳定
    assert verify(env, answer) is True
    # 篡改检测:有人改了一个数字
    forged = "本季度退款平均 30 个工作日到账。"
    assert verify(env, forged) is False
    # 溯源:这结论动用了哪些工具,一眼可见
    assert env["tool_calls"] == ["search(policy_v3)", "read_doc(d1)"], env
    print("信封:", {k: env[k] for k in ("run_id", "input_fp", "model_version")})
    print("原文验真:", verify(env, answer), "篡改检出:", verify(env, forged) is False)
    print("工具清单:", env["tool_calls"])


if __name__ == "__main__":
    main()
```

**追问**：
- 追问一：信封会被一起伪造吗？ 答：所以信封要进 append-only 的哈希链存储，信封自身也可签名，防的是事后改库而不是转发截图。
- 追问二：流式输出怎么算哈希？ 答：按最终聚合后的完整文本算，流式过程中只透出信封骨架，最后一块带 content_hash。

## 背诵要点

- 溯源信封四件事：run_id 串全链路日志、输入指纹锁定问了什么、工具清单回答动用了哪些数据、内容哈希供验真。
- 输入指纹要先做空白折叠等归一化，否则指纹库全是假阴性；内容哈希用整段答案原文计算。
- 信封跟着答案一起存储，争议时刻能在几分钟内还原是哪次运行、读了哪些文档、原文是否被篡改。

## 复盘追问

- 输入指纹如果不先归一化，为什么会产生大量假阴性？
- 为什么信封要与答案一起存储，而不是分开存？
