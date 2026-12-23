---
title: "[Q7919] gRPC四种调用模式与deadline传播"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7919 · gRPC四种调用模式与deadline传播

> 难度：★★★★☆（P6） | 标签：gRPC、HTTP/2、流式、deadline

**问**：gRPC 的 unary、server streaming、client streaming、双向 streaming 四种模式在 HTTP/2 上怎么承载？deadline 是怎么沿着调用链传的？

**答**：结论：gRPC 一次 RPC 就是 HTTP/2 的一条 stream（HEADERS + DATA 帧，END_STREAM 标记结束），四种模式只是这条 stream 上 DATA 的发送次数与方向不同：unary 双方各一次、server streaming 服务端多次、client streaming 客户端多次、bidi 双方多次且可交错。`grpc-timeout` 请求头承载 deadline，服务端超时后取消流并回 `DEADLINE_EXCEEDED`。
- **取舍**：流式适合大结果集、实时推送、双向交互，但重试与背压复杂：HTTP/2 流控窗口满时发送方会被阻塞，需要应用层消费；deadline 只让两端及时停，不会回滚已执行的写操作，超时重试要有幂等保护。
- **实战**：调用链每跳扣减剩余预算（timeout budget），服务端读 `context.time_remaining()` 决定还能不能重试下游；客户端超时要让底层取消流，不能只 catch 后继续跑。

```python
import re
from dataclasses import dataclass

# 用帧模型模拟一条 gRPC stream: (方向, end_stream)
# 服务端收到帧后按 DATA 方向数量判定调用模式


def classify(frames):
    c2s = sum(1 for d, _ in frames if d == "C2S")
    s2c = sum(1 for d, _ in frames if d == "S2C")
    if c2s == 1 and s2c == 1:
        return "unary"
    if c2s == 1 and s2c > 1:
        return "server_streaming"
    if c2s > 1 and s2c == 1:
        return "client_streaming"
    if c2s > 1 and s2c > 1:
        return "bidi_streaming"
    return "invalid"


assert classify([("C2S", True), ("S2C", True)]) == "unary"
assert classify([("C2S", True), ("S2C", False), ("S2C", False), ("S2C", True)]) == "server_streaming"
assert classify([("C2S", False), ("C2S", True), ("S2C", True)]) == "client_streaming"
assert classify([("C2S", False), ("S2C", False), ("C2S", True), ("S2C", True)]) == "bidi_streaming"

UNITS = {"n": 1e-9, "u": 1e-6, "m": 1e-3, "S": 1, "M": 60, "H": 3600}


def parse_grpc_timeout(value: str) -> float:
    m = re.fullmatch(r"(\d+)([numSH])", value)
    assert m, f"非法 grpc-timeout: {value}"
    return int(m.group(1)) * UNITS[m.group(2)]


# deadline 传播: 下游预算 = 上游预算 - 已耗时 - 安全余量
def child_budget(parent: float, elapsed: float, reserve: float = 0.05) -> float:
    left = parent - elapsed - reserve
    return max(left, 0.0)


import math
assert math.isclose(parse_grpc_timeout("1500m"), 1.5, rel_tol=1e-12)
assert math.isclose(parse_grpc_timeout("200u"), 0.0002, rel_tol=1e-12)
print("上游 2.0s, 已耗 1.9s -> 下游预算", child_budget(2.0, 1.9))
assert math.isclose(child_budget(2.0, 1.9), 0.05, abs_tol=1e-12)
assert child_budget(0.02, 0.05) == 0.0
print("四种模式按帧方向判定通过; deadline 每跳扣减, 归零即不再发起下游调用")
```

**追问**：1) 为什么流式 RPC 的 `try/except` 重试要非常小心？(答：数据已部分发送/处理，重试可能重复副作用；只能对幂等读或带显式幂等键的写做，且要判断是否已收到首个响应) 2) HTTP/2 流控窗口满了会发生什么？(答：发送方 DATA 被阻塞在窗口上，应用层看似卡住；要消费对端数据、调大初始窗口或在应用层限速) 3) 客户端 socket 超时与服务端 deadline 有什么区别？(答：deadline 即使连接活着也触发取消让服务端停止工作；socket 超时只断连接，服务端可能继续做到完成浪费资源)

## 背诵要点

- gRPC 一次 RPC 一条 HTTP/2 stream；四种模式 = DATA 帧方向/次数组合，`grpc-timeout` 传 deadline。
- deadline 每跳扣减预算，超时只取消不回滚，写操作要幂等；流式重试风险高。
- 流控窗口、背压要消费；客户端超时须取消底层流。

## 复盘追问

- 调用链上服务端收到 `DEADLINE_EXCEEDED` 后还在写库，为什么？（提示：客户端取消不等于回滚；服务端要在检查点看 time_remaining 或幂等）
- 为什么 server streaming 不能直接无脑用客户端默认一元调用缓冲？（提示：需增量消费/背压，客户端不读会撑爆流控与内存）
