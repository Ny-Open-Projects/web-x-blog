---
title: "[Q2598] CAS 互斥的容错：崩溃接管 TTL 与 fencing 挡旧主"
date: 2026-11-17
categories: [PythonAgent与系统设计]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q2598 · CAS 互斥的容错：崩溃接管 TTL 与 fencing 挡旧主

> 难度：★★★☆☆ | 标签：分布式，锁，容错

**问**：持有者拿到锁就崩溃了，锁怎么解？它醒来后又写了一条数据怎么办？

**答**：两个机制接力：锁值带过期时刻，接管方的 cas 加上时间条件，过期即可强行接管，崩溃不释放也不会永久死锁；接管时 fencing 号单调递增，资源侧守卫只认不小于已知最大号的写入，旧主拿着过期号迟到提交会被当场拒绝。时序推演是关键：fencing 3 的新主接管并写入后，fencing 2 的旧主才迟到写入，守卫比对号大小直接拒收，这就是 fencing token 的全部意义，把「谁是当前合法持有者」从锁服务推到资源侧各点独立判定。有个前提别漏：守卫只认它见过的最大号，新主接任后要先把新号用到资源上（或让资源侧回查锁服务），否则在它第一次写入之前，旧主带旧号的写仍会过关。TTL 的取值要覆盖持有者的最大合法执行时长加时钟误差，太短误接管、太长故障恢复慢。两个机制缺一不可：只有 TTL，旧主醒来还能写；只有 fencing，没人接管的死锁仍在。

```python
# file: code/06_Agent与LLM及系统设计/q2598_fencing.py
"""Q2598 CAS 互斥的容错:持有者崩溃后 TTL 到期可接管,fencing 挡旧主。

锁值带过期时刻,持有者崩溃不释放也能被接管;接管时 fencing 号
单调递增,资源侧守卫只认不小于它见过的最大号的写入,旧主拿着
过期号迟到写入会被当场拒绝。
"""


class LockStore:
    def __init__(self):
        self.holder = None
        self.expires = 0.0
        self.fencing = 0

    def cas_acquire(self, owner, now, ttl):
        """未过期且已有持有者时拿不到;过期或空闲即可接管,同时签发新 fencing 号。"""
        if self.holder is not None and now < self.expires:
            return None
        self.fencing += 1
        self.holder = owner
        self.expires = now + ttl
        return self.fencing

    def cas_release(self, owner, now):
        if self.holder == owner and now < self.expires:
            self.holder = None
            return True
        return False


class GuardedResource:
    """资源侧守卫:记住见过的最大 fencing 号,比它小的写入一律拒绝。"""

    def __init__(self):
        self.max_seen = 0
        self.log = []

    def write(self, fencing, value):
        if fencing < self.max_seen:
            self.log.append(f"write-rejected-stale:{fencing}:{value}")
            return False
        self.max_seen = fencing
        self.log.append(f"write-ok:{fencing}:{value}")
        return True


def main():
    s, res = LockStore(), GuardedResource()
    f1 = s.cas_acquire("A", now=0.0, ttl=5.0)
    assert f1 == 1
    assert s.cas_acquire("B", now=3.0, ttl=5.0) is None   # 未过期拿不到
    assert s.cas_release("B", now=3.0) is False           # 非持有人不能释放
    assert s.cas_release("A", now=3.0) is True
    f2 = s.cas_acquire("A", now=4.0, ttl=5.0)             # A 拿到锁后崩溃
    assert f2 == 2
    assert res.write(f2, "A-v1")                          # A 持锁期间正常写入
    f3 = s.cas_acquire("B", now=10.0, ttl=5.0)            # TTL 已过,B 接管
    assert f3 == 3
    assert res.write(f3, "B-v1")                          # 新主先把新号用到资源上
    assert res.write(f2, "A-late") is False               # 旧主醒来的迟到写被拒
    assert res.log == ["write-ok:2:A-v1", "write-ok:3:B-v1", "write-rejected-stale:2:A-late"]
    print("接管后 fencing 单调递增:", f2, "->", f3)
    print("资源侧守卫:", res.log[-1], "← 崩溃旧主的迟到写被挡")
    print("守卫只认它见过的最大号: 新主接任后要先落一笔带新号的写, 旧主的旧号才会被挡")


if __name__ == "__main__":
    main()
```

**追问**：
- 追问一：fencing 号谁发？答：锁服务在授予时发，全局单调，资源侧只需比较大小，不需要全局时钟。
- 追问二：资源不支持守卫怎么办？答：典型如某些存储没有条件写，把 fencing 校验做在写入代理层，所有写经代理转发。

## 背诵要点

- 锁值带过期时刻，接管方的 cas 加时间条件，TTL 到期即可强接管，避免崩溃后永久死锁。
- 接管时 fencing 号单调递增，资源侧守卫只认不小于已知最大号的写入，旧主迟到写被当场拒绝。
- 两机制缺一不可：只有 TTL 旧主醒来还能写；只有 fencing 没人接管的死锁仍在。

## 复盘追问

- 为什么只有 TTL 或只有 fencing 都不足以覆盖持有者崩溃场景？
- TTL 取值为什么要覆盖持有者的最大合法执行时长加时钟误差？
