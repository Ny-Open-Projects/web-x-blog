---
title: "[Q7936] 锁看门狗续期与fencing-token"
date: 2026-12-23
categories: [Python数据库与缓存]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7936 · 锁看门狗续期与fencing-token

> 难度：★★★★☆（P6） | 标签：分布式锁、看门狗、续期、fencing token、单调递增

**问**：分布式锁的看门狗续期解决了什么，又引入什么风险？fencing token 为什么能防住「锁过期后旧持有者仍写入」？

**答**：结论：看门狗在租约到期前周期性地把 TTL 续回，解决长任务执行中被过期的问题；风险是进程假死、GC 长暂停、网络分区导致续期没成功但业务仍在跑，或续期请求和业务写请求乱序到达。fencing token 是每次成功加锁时分配的一个单调递增序号（Redis `INCR`、ZooKeeper 版本号、数据库自增），被保护的资源在写入时要求 `token > 已见最大 token`，旧持有者拿着过期锁的旧 token 会被存储层拒绝，从而在结果上保证安全。
- **取舍**：fencing 需要下游存储支持条件比较（成本、侵入性高），但这是唯一不依赖时钟的解法；只靠 TTL 就仍依赖时钟同步。
- **实战**：加锁返回 token，写库用条件更新（`UPDATE ... WHERE fence < :token` 或 CAS），把「锁过期」从正确性问题降为可检测的拒绝；看门狗续期间隔取 TTL 的 1/3，续期失败要停止业务动作并退出。

```python
# 确定性模拟: 租约 + 看门狗续期 + fencing token 保护资源

class Resource:
    def __init__(self):
        self.fence = 0
        self.value = 0

    def write(self, value, token):
        if token < self.fence:
            return False, "stale token rejected"
        self.fence = token
        self.value = value
        return True, "ok"


class Lease:
    def __init__(self):
        self.token = 0
        self.deadline = -1.0

    def acquire(self, now, ttl):
        self.token += 1
        self.deadline = now + ttl
        return self.token

    def alive(self, now):
        return now < self.deadline

    def reinforce(self, now, ttl):
        if now < self.deadline:
            self.deadline = now + ttl


lease, res = Lease(), Resource()
tok1 = lease.acquire(now=0.0, ttl=3.0)
ok, msg = res.write("slow-old", tok1)
assert ok and msg == "ok"

# 看门狗在 1.0s / 2.0s 续期, 长任务存活到 4.0s
lease.reinforce(now=1.0, ttl=3.0)
lease.reinforce(now=2.0, ttl=3.0)
assert lease.alive(now=4.0)
ok2, _ = res.write("still-owner", tok1)
assert ok2, "未过期的持有者仍可写"

# 模拟 GC 长暂停 4 秒 -> 过期, 新持有者拿 tok2
assert not lease.alive(now=8.0)
tok2 = lease.acquire(now=8.0, ttl=3.0)
ok3, _ = res.write("new-owner", tok2)
assert ok3

# 旧持有者醒来继续写: 无 fencing 会覆盖; 有 fencing 被拒
ok4, msg4 = res.write("stale-write", tok1)
print("旧持有者写结果:", ok4, msg4)
assert not ok4 and msg4 == "stale token rejected"
assert res.value == "new-owner"
print("fencing: 资源拒绝 token 不递增的写; 看门狗只延租约不保正确性")
```

**追问**：1) 看门狗在什么情况下反而有害？（答：持锁进程已经失去响应却仍被其他线程续期，或续期成功但业务已判定超时释放，导致两个持有者都以为自己有锁） 2) 没有原生的 fencing token 时怎么办？（答：用 `INCR` 或数据库 sequence 生成，或直接用数据库行锁/条件更新替代锁；下游表加 `last_fence` 列条件更新）

## 背诵要点

- 看门狗续 TTL 防长任务过期；但 GC/网络分区可能已失锁，TTL 安全依赖时钟。
- fencing token 为每次加锁分配单调递增序号，资源只接受更大的 token，拒绝旧持有者写入。
- 续期间隔 TTL/3；续期失败停止业务；正确性必须靠 fencing 或强一致存储。

## 复盘追问

- 为什么一个「锁还没过期却写到别人数据」的事故，根因可能是 GC 停顿而不是锁的问题？（提示：GC 暂停时租约过期，别人拿锁写入，恢复后旧线程继续写到同一资源；需 fencing 校验）
- 设计一个数据库侧的 fencing 写法，表结构加什么、SQL 怎么写？（提示：加 `fence BIGINT` 列；`UPDATE t SET v=?, fence=? WHERE id=? AND fence < ?`，rowcount=0 说明被拒）
