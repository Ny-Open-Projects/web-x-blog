---
title: "[Q365] 重试与退避策略：为什么不推荐裸 for 循环重试"
date: 2026-11-17
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q365 · 重试与退避策略：为什么不推荐裸 for 循环重试

> 难度：★★★☆☆ | 标签：可靠性，指数退避

**问**：写一个通用的重试装饰器，要求支持指数退避、抖动和可重试异常白名单。

**答**：为什么不推荐裸 for 循环重试？手写循环往往只写了「失败就再试一次」，缺的正是下面这四件事：异常白名单、退避加抖动、次数与总时限上限、统一日志，而且每个调用点各写一遍、口径不一；装饰器把它们收口到一处。核心要点：①只重试指定异常，避免把逻辑 bug 也重试一遍；②指数退避 `2**n` 加随机抖动 jitter，防止服务恢复瞬间被重试风暴打死（惊群）;③设最大重试次数与总时限（`attempts` 管次数、`total_timeout` 管总耗时，预算不够再睡一次就直接放弃）；④每次重试记日志；⑤重试要求操作幂等，否则要配幂等键。生产中可直接用 `tenacity` 库，思路相同。

```python
# file: code/02_并发与网络工程/q365_retry.py
"""通用重试装饰器:指数退避 + 抖动 + 异常白名单 + 总时限。"""
import functools
import logging
import random
import time

log = logging.getLogger(__name__)


def retry(exceptions=(Exception,), attempts=3, base_delay=0.1, max_delay=2.0,
          total_timeout=None):
    """total_timeout: 整个重试过程(含睡眠)的预算, 预算不够再睡一次就直接抛."""
    def deco(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            deadline = None if total_timeout is None else time.monotonic() + total_timeout
            for attempt in range(1, attempts + 1):
                try:
                    return func(*args, **kwargs)
                except exceptions as e:
                    if attempt == attempts:
                        raise
                    delay = min(base_delay * 2 ** (attempt - 1), max_delay)
                    delay += random.uniform(0, delay * 0.3)  # jitter 防惊群
                    if deadline is not None and time.monotonic() + delay > deadline:
                        log.warning("%s 预算不够再等 %.2fs, 放弃重试", func.__name__, delay)
                        raise
                    log.warning("%s 第 %s 次失败 %s,%.2fs 后重试",
                                func.__name__, attempt, e, delay)
                    time.sleep(delay)
        return wrapper
    return deco


class TransientError(Exception):
    pass


_calls = {"n": 0}


@retry(exceptions=(TransientError,), attempts=4, base_delay=0.05)
def flaky_api():
    """前两次失败,第三次成功,模拟抖动的下游。"""
    _calls["n"] += 1
    if _calls["n"] < 3:
        raise TransientError("upstream 503")
    return {"ok": True, "call": _calls["n"]}


_calls2 = {"n": 0}


@retry(exceptions=(TransientError,), attempts=5, base_delay=0.2, total_timeout=0.3)
def always_down():
    """一直失败: 次数上限是 5 次, 但第二跳退避就超过总时限, 会先被时限拦下."""
    _calls2["n"] += 1
    raise TransientError("upstream down")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    print(flaky_api())
    try:
        always_down()
    except TransientError:
        print(f"总时限先到: 实际只调用 {_calls2['n']} 次(次数上限是 5)")
```

**追问**：
- 什么是重试风暴？下游抖动时所有调用方同时重试，流量放大数倍把下游彻底打死；用 jitter、熔断器、配额限制来缓解。
- 重试和熔断什么关系？重试解决偶发失败，熔断(`circuit breaker`)在持续失败时快速失败并停止重试，给下游恢复时间。

## 背诵要点

- 通用重试装饰器三要素：异常白名单（避免把逻辑 bug 也重试）、指数退避（base_delay * 2**(attempt-1) 封顶 max_delay）+ 随机抖动 jitter 防惊群。
- 只重试指定异常并设最大重试次数与总时限，每次重试记日志；前提是操作幂等，非幂等操作要配幂等键。
- 生产可直接用 tenacity(思路相同)；重试解决偶发失败，熔断器在持续失败时快速失败并停止重试，给下游恢复时间。

## 复盘追问

- 退避公式为什么对 delay 设 max_delay 封顶？（不封顶则第 n 次等待按指数增长把总时限拉爆，封顶后重试节奏可控）
- 最后一次重试失败时装饰器为什么直接 raise 而不是吞掉？（异常是调用方判断失败并触发降级/告警的唯一信号，吞掉会掩盖故障）
