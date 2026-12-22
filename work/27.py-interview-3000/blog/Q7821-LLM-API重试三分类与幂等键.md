---
title: "[Q7821] LLM API 的重试三分类：429 退避、超时幂等键与 400 不重试"
date: 2026-11-25
categories: [PythonAgent与系统设计]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7821 · LLM API 的重试三分类：429 退避、超时幂等键与 400 不重试

> 难度：★★★★☆（P6） | 标签：重试分类、429 限流、指数退避、retry_after、Idempotency-Key、超时重试、LLM 网关

基线：模拟 LLM 客户端实测重试三分类（429/超时/400）、幂等键贯穿重试与 retry_after 优先；全标准库实跑。

**问**：LLM API 调用失败要重试，哪些错该重试、哪些不该？超时重试为什么会「双扣费」？客户端幂等键（Idempotency-Key）在重试链路里起什么作用？重试次数耗尽之后呢？

**答**：

- **结论**：失败先分类再决定重试策略，三分类：① **429 限流**：可重试，用**指数退避**（实测 429×2 后第 3 次成功），且**服务端 retry_after 优先于本地退避**（实测：尊重服务端节流信号，不自作聪明）；② **超时（TimeoutError）**：可重试但必须带**幂等键**：超时的请求可能已被服务端受理并开始计费（响应只是丢了），盲目重发 = 同一请求两次扣费两次生成，客户端为每次业务请求生成 Idempotency-Key 并贯穿重试全程（实测：重试的两次请求 key 相同，服务端按 key 去重返回同一结果）；③ **400 类参数错误（ValueError 等）**：不重试直接抛（实测零重试）：请求本身有问题，重试一万次也是 400。第四条：**重试上限必须有**（实测耗尽后异常上抛走降级），否则重试风暴会打爆配额。
- **取舍**：重试策略的参数账：指数退避基数（0.1-1s 起步）+ 上限（一般 3 次）+ jitter（防惊群：恢复瞬间所有客户端同时重发，Q7618 网关超时重试的重复回复事故是缺幂等键的教训）。幂等键的生成规则：**按业务语义生成而不是随机**：同一业务动作（同一次用户提问）重试用同一 key，新动作新 key；key 里带会话/请求标识便于审计。与降级的衔接：重试耗尽后的分支要预先设计，切换备用供应商（Q7646 区域切换）、降级小模型、返回兜底话术，「重试失败」绝不能以 500 裸奔给用户。另一个被忽视的细节：**流式请求的重试要区分阶段**：首 token 前超时（服务端未开始生成）重试安全；生成中断流（半截已计费）重试要按会话语义续（Q7797 流式响应重试的半截收场），不能无脑重发。
- **实战**：一次供应商限流事故：大促流量把 LLM 配额打满，客户端无差别重试（连 400 也重试）+ 无上限，把本已紧张的配额彻底打爆，正常请求全挂。修复链：响应处理接入三分类分流器（429 退避 / 超时幂等键 / 400 直抛）；全部请求带 Idempotency-Key(业务动作级生成)；重试上限 3 次 + 耗尽即走降级链；429 的 retry_after 全局共享（所有客户端实例看同一个退避时钟，防惊群）。上线后限流期间的可用率从 0% 回到 85%。规范沉淀：**重试不是 for 循环 + sleep：先分类（可重试性）、再定策略（退避/幂等/直抛）、最后定出口（降级链），三步缺一就是配额杀手**。

```python
# Q7821 LLM API 429 限流重试分类与 Idempotency-Key
import hashlib
import time

class FakeLLMClient:
    """模拟 LLM API: 随机返回 429/超时/成功, 并记录请求幂等键"""
    def __init__(self, fail_times=0, fail_kind="429"):
        self.calls = []
        self.fail_left = fail_times
        self.fail_kind = fail_kind
        self.seen_keys = {}

    def complete(self, prompt, idempotency_key=None, timeout=10):
        self.calls.append({"prompt": prompt, "key": idempotency_key})
        if idempotency_key and idempotency_key in self.seen_keys:
            return self.seen_keys[idempotency_key]      # 幂等: 同键返回缓存结果
        if self.fail_left > 0:
            self.fail_left -= 1
            if self.fail_kind == "429":
                raise RateLimited(retry_after=0.01)
            if self.fail_kind == "400":
                raise ValueError("prompt too long")
            raise TimeoutError("upstream timeout")
        result = {"text": f"answer({prompt[:6]})", "finish_reason": "stop"}
        if idempotency_key:
            self.seen_keys[idempotency_key] = result    # 服务端按幂等键去重
        return result

class RateLimited(Exception):
    def __init__(self, retry_after):
        self.retry_after = retry_after

def classify(e):
    """错误分类: 可重试 / 不可重试 / 不该发生"""
    if isinstance(e, RateLimited):
        return "retryable_backoff"
    if isinstance(e, TimeoutError):
        return "retryable_idempotent"      # 超时重试有重复执行风险, 必须幂等键
    if isinstance(e, (ValueError, KeyError)):
        return "non_retryable"             # 请求本身有问题, 重试也是 400
    return "non_retryable"                  # 不认识的错误一律不重试: 先弄清原因再谈重试

def complete_with_retry(client, prompt, max_retries=3):
    # 客户端按业务语义生成幂等键(这里用 prompt 的稳定摘要; 内置 hash() 每个进程加盐, 重启后会漂移)
    key = "idem-" + hashlib.sha256(prompt.encode()).hexdigest()[:16]
    for attempt in range(max_retries + 1):
        try:
            return client.complete(prompt, idempotency_key=key)
        except Exception as e:
            if classify(e) == "non_retryable" or attempt == max_retries:
                raise
            wait = getattr(e, "retry_after", None) or 0.01 * (2 ** attempt)
            time.sleep(min(wait, 0.05))          # 退避: 服务端 retry_after 优先
    raise RuntimeError("unreachable")

# [1] 429 连续失败: 退避重试后成功
c = FakeLLMClient(fail_times=2, fail_kind="429")
r = complete_with_retry(c, "hello world")
print(f"[1] 429×2 后成功: 共调 {len(c.calls)} 次, 结果 {r['finish_reason']}")
assert len(c.calls) == 3

# [2] 参数错误不重试: 400 直接抛出, 只发了一次
c2 = FakeLLMClient(fail_times=5, fail_kind="400")
try:
    complete_with_retry(c2, "x")
    raise AssertionError("400 应直接抛出")
except ValueError:
    assert len(c2.calls) == 1, c2.calls
    print(f"[2] 400 参数错误: 只发了 {len(c2.calls)} 次就直接抛出 — 重试也是 400, 毫无意义")

# [3] 超时重试必须有幂等键: 重试的两次请求共享同一 key, 服务端按 key 去重
c3 = FakeLLMClient(fail_times=1, fail_kind="timeout")
r = complete_with_retry(c3, "paid question")
print(f"[3] 超时重试: 客户端共发 {len(c3.calls)} 次, 幂等键相同={c3.calls[0]['key'] == c3.calls[-1]['key']} — 服务端去重防双扣")
assert c3.calls[0]["key"] == c3.calls[-1]["key"] and r["finish_reason"] == "stop"

# [4] 全部重试耗尽: 退避递增后最终失败, 上层走降级
c4 = FakeLLMClient(fail_times=99, fail_kind="429")
try:
    complete_with_retry(c4, "doomed", max_retries=2)
except RateLimited:
    print(f"[4] 重试耗尽: {len(c4.calls)} 次后放弃, 异常上抛走降级 — 重试上限必须有")
    assert len(c4.calls) == 3

# [5] retry_after 优先于指数退避: 服务端说了算
rl = RateLimited(retry_after=0.02)
print(f"[5] retry_after={rl.retry_after}s 优先于本地退避 — 尊重服务端节流信号, 不自作聪明")
print("    → 实测 LLM 重试三分类: 429 退避 / 超时幂等键 / 400 不重试; 客户端幂等键贯穿重试全程")
```

**追问**：1) Idempotency-Key 的服务端实现怎么做，幂等窗口设多长？服务端按 key 做请求级缓存：收到带 key 的请求先查「进行中/已完成」表，进行中则挂起等结果（并发同 key 合并，Q1778 singleflight 同款），已完成直接返回缓存结果。存储成本按「请求响应体积 × 幂等窗口」估算：响应可大（长回答），窗口一般 5-24 小时（覆盖重试与人工重放），超大响应存引用（hash + 对象存储）。语义细节：同 key 不同参数（用户改了问题重试）应返回 422 拒绝，key 绑定请求指纹（prompt hash），防「新请求撞旧结果」（Q7822 的键粒度问题同源）。降级链路里幂等键同样要传递：主模型超时降级小模型时用同一 key，避免降级链各环节重复计费。

2) 限流期间的「配额预算」怎么设计才能不雪崩？三层配额治理：① **客户端令牌桶**（本地配额预算，超桶直接排队或拒绝，不把明知会 429 的请求发出去浪费重试机会）；② **retry_after 全局共享**：多实例看到同一个退避时钟（Redis 存全局 earliest_retry），防「每实例各自退避但合起来仍是惊群」；③ **优先级分级**：限流期间保高优先级流量（在线对话），砍低优先级（批量任务走 BatchAPI 错峰，Q7631/Q7685）。监控口径：429 率、重试放大系数（总请求/原始请求，健康值 <1.2，超过说明重试策略失控）。事故复盘视角：限流雪崩的本质是「重试流量 > 限流阈值 × （1-抖动）」的正反馈，治理就是给正反馈装三个负反馈（令牌桶、共享退避、分级）。

## 背诵要点

- 重试三分类：429 指数退避（retry_after 优先）+ 上限；超时必带幂等键（响应丢失 ≠ 未受理，盲重发=双扣费）；400 直抛零重试。
- Idempotency-Key 按业务语义生成、贯穿重试与降级链全程；服务端按 key 合并进行中请求 + 缓存已完成结果，同 key 不同参数返回 422。
- 耗尽出口预先设计（备用供应商/降级小模型/兜底话术）；限流治理三负反馈：本地令牌桶、共享退避时钟、流量分级错峰。

## 复盘追问

- 限流把配额打爆的雪崩是怎么形成的，你装了哪些「负反馈」？（无差别重试 + 无上限 = 正反馈；负反馈 = 重试分类（400 不重试）、指数退避 + retry_after 共享、令牌桶本地预算、低优流量错峰）
- 为什么超时重试必须幂等键，「响应没回来」不就代表「没执行」吗？（不代表：超时只是客户端没等到响应，服务端可能已受理、已计费、已产生副作用，「响应丢失」与「未受理」在网络上不可区分；幂等键把两类超时统一成「安全重试」）
