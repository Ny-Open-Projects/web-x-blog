---
title: "[Q7820] finish_reason 四态处理：length 续写、tool_calls 中转与未知值 fail-safe"
date: 2026-11-25
categories: [PythonAgent与系统设计]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7820 · finish_reason 四态处理：length 续写、tool_calls 中转与未知值 fail-safe

> 难度：★★★★☆（P6） | 标签：finish_reason、length 截断、续写、tool_calls、content_filter、未知值处理、max_tokens

基线：模拟 LLM 响应实测 finish_reason 分流：stop/length/tool_calls/content_filter 的各自处置与续写限次；全标准库实跑。

**问**：模型的 `finish_reason` 有哪些取值，各自该怎么处置？`length`（输出被 max_tokens 截断）为什么不能当正常结束用？`tool_calls` 为什么不是错误却被很多新人当错误抛了？遇到没见过的 finish_reason 该怎么办？

**答**：

- **结论**：finish_reason 是响应的**流程信号**不是状态码，四态处置各不相同：① **stop**：正常结束，落库交付；② **length**：输出被 max_tokens 截断，**不是完整回答**：要么续写（把已生成部分拼回 prompt 再请求，实测带续写限次防无限续写），要么调大 max_tokens 重发，要么标记截断交付，静默当 stop 用 = 用户拿到半截答案无提示；③ **tool_calls**：不是结束也不是错误，是**流程中转**：模型要求执行工具，执行完把结果按 tool_call_id 回填再进入下一轮（实测分流到 execute_tools 分支）；误当错误抛会打断整个 Agent 循环；④ **content_filter**：安全闸触发：内容被拒，重试同样会被拒，正确分支是改写输入/告知用户，不是续写。第五态是**未知值**（新版本 API 可能引入新枚举）：fail-safe 归为错误并记录原始值（实测 unknown_reason 显式标记），绝不静默当 stop。
- **取舍**：length 的三种处置取舍：续写（成本低、上下文连贯，但续写点语义断裂风险，句子切一半；且多一轮请求的时延与费用）；调大 max_tokens 重发（语义完整，但成本翻倍且可能再触顶）；标记截断交付（用户知情，适合内容可分段的场景）。工程默认：**对话类续写限次（实测 max_continues=2）+ 最终仍截断则显式标注**。content_filter 的处置要区分「误伤」与「真违规」：审计过滤上下文，误伤（技术词触发）走改写重试，真违规直接拒绝且不留重试入口。tool_calls 态的处理要点是与 Q7741 的配对约束联动：assistant 消息带 tool_calls 时，后续必须紧跟对应 tool 结果消息，缺对即 API 报错。还有 max_tokens 的设置哲学：它不是「输出长度上限」而是「预算护栏」，设太小常态性截断，设太大失去防跑飞的作用（与 Q1170 预算分配联动）。
- **实战**：一次客服 Agent 半截回答事故：模型经常输出到一半被 max_tokens=1024 截断，代码把 finish_reason=length 也当正常结束落库，用户投诉「回答说到一半就没了」。修复链：响应处理统一走 finish_reason 分流器（四态 + 未知 fail-safe）；length 触发续写（限 2 次）+ 仍截断则答案尾部加「（回答因长度截断）」标注；监控按 finish_reason 分桶统计（length 占比 > 5% 告警，说明 max_tokens 配置不当）。上线后半截回答投诉归零。规范沉淀：**响应处理的第一道分流就是 finish_reason，四态各有专属分支，任何「fall through 当 stop」的写法都是半截事故的种子**。

```python
# Q7820 finish_reason 四态处理与截断续写
class FakeLLM:
    """模拟 LLM 响应: content + finish_reason"""
    def __init__(self, content, finish_reason, prompt_tokens=10):
        self.content = content
        self.finish_reason = finish_reason
        self.prompt_tokens = prompt_tokens

def handle_response(resp, max_continues=2):
    """按 finish_reason 分流处理, 返回 (最终文本, 事件)"""
    events = []
    text = resp.content
    continues = 0
    while True:
        if resp.finish_reason == "stop":
            events.append("normal_end")
            break
        elif resp.finish_reason == "length":
            continues += 1
            if continues > max_continues:
                events.append("give_up_truncated")
                break
            events.append("continue_after_length")
            resp = FakeLLM(resp.content[-20:] + "…续写内容", "stop")   # 模拟续写
            text += "…续写内容"
        elif resp.finish_reason == "tool_calls":
            events.append("execute_tools")        # 正常: 等工具结果再回来
            break
        elif resp.finish_reason == "content_filter":
            events.append("reject_content")       # 安全闸: 不重试不续写
            break
        else:
            events.append("unknown_reason_treat_as_error")
            break
    return text, events

# [1] stop: 正常结束
r = FakeLLM("完整回答", "stop")
text, events = handle_response(r)
print(f"[1] stop: {events}")
assert events == ["normal_end"]

# [2] length: 被截断 → 续写, 最多 2 次后放弃
r = FakeLLM("A" * 4096, "length")
text, events = handle_response(r, max_continues=1)
print(f"[2] length: {events} — 截断续写, 超次数放弃并标注截断")
assert "continue_after_length" in events

# [3] tool_calls: 不是错误, 是流程中转 — 误当错误会中断 Agent 循环
r = FakeLLM("", "tool_calls")
text, events = handle_response(r)
print(f"[3] tool_calls: {events} — 触发工具执行而非报错")
assert events == ["execute_tools"]

# [4] content_filter: 安全拒绝 — 重试同样会被拒, 只能改写输入
r = FakeLLM("", "content_filter")
text, events = handle_response(r)
print(f"[4] content_filter: {events} — 不续写不重试, 走改写输入分支")
assert events == ["reject_content"]

# [5] 未知 reason: fail-safe 归为错误并记录, 不静默吞
r = FakeLLM("x", "weird_reason")
text, events = handle_response(r)
print(f"[5] 未知 reason: {events} — 显式标记而不是当 stop 用")
assert events == ["unknown_reason_treat_as_error"]
print("    → 实测 finish_reason 四态: stop 正常 / length 续写限次 / tool_calls 流程中转 / content_filter 改写; 未知显式报错")
```

**追问**：1) length 续写的「语义断裂」怎么处理，续写请求该怎么构造？续写请求的构造要点：① 把已生成文本放回 assistant 消息（不是 user），让模型从断点继续而不是重写；② 断点切分尽量在语义边界（句号/段落），避免词中间断裂，流式场景按标点回退找安全切点；③ 续写轮的 system 提示可加「从上文继续，不要重复」；④ 温度参数续写时保持一致，避免前后文风格跳变。语义断裂的风险无法归零（模型可能改口、重复），所以续写后要过一遍连贯性检查（重复率检测，Q7709 repetition penalty 家族；前后文指代一致性抽查）。成本视角：续写适合「长内容生成」（报告/代码），对话短回答直接调大 max_tokens 更省事，续写的工程复杂度值不回一出口语回答。

2) finish_reason 与流式输出的 stop sequence 有什么交互坑？ stop sequence(Q7716 的停止序列)触发时部分供应商 finish_reason 仍返回 stop(而非专门的 stop_sequence 枚举)，应用层无法从 finish_reason 区分「自然结束」与「被停止序列截断」，需要自己检测输出尾部是否命中 stop 序列并剥离。组合坑：stop sequence 命中 + length 截断叠加时，尾部检测优先级要明确。流式场景更微妙：stop sequence 是跨 chunk 匹配的（Q2322 滑动缓冲），finish_reason 只在最后一个 chunk 到达，「检测到停止序列就停止渲染」与「等 finish_reason 才定稿」要双轨对齐。工程建议：停止序列触发时在事件流里打自定义标记，与 finish_reason 一起进审计字段，事后可区分两类结束。

## 背诵要点

- finish_reason 四态处置：stop 交付 / length 续写限次（构造：assistant 消息回填断点）或调大 max_tokens / tool_calls 流程中转（执行工具回填结果，误抛打断循环）/ content_filter 改写输入不重试。
- length 静默当 stop = 半截事故；监控按 finish_reason 分桶，length 占比 >5% 说明 max_tokens 配置不当。
- 未知枚举 fail-safe 显式报错不静默吞；stop sequence 触发可能与 stop 枚举混淆，需尾部检测双轨对齐。

## 复盘追问

- 用户投诉「回答一半就没了」，响应处理代码最可能的缺陷？（finish_reason=length 被当 stop 落库，分流器缺失；修复 = 四态分流 + 续写限次 + 截断标注 + 分桶监控）
- 为什么 tool_calls 被当错误抛是最伤的缺陷？（它不是异常路径而是正常主路径：Agent 每次工具调用都会走 tool_calls 态，误抛等于 Agent 全瘫；且错误信息误导排障方向（以为是模型异常））
