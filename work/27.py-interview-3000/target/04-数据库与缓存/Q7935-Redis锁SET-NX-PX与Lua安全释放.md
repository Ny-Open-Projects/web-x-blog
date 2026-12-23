---
title: "[Q7935] Redis锁SET-NX-PX与Lua安全释放"
date: 2026-12-23
categories: [Python数据库与缓存]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7935 · Redis锁SET-NX-PX与Lua安全释放

> 难度：★★★★☆（P6） | 标签：分布式锁、Redis、SET NX PX、Lua、token

**问**：为什么 Redis 分布式锁要用 `SET key token NX PX 30000`，而不是 `SETNX` 再 `EXPIRE`？释放锁为什么要用 Lua 比较 token？

**答**：结论：`SET key token NX PX ttl` 一条命令原子完成「键不存在才写入 + 设置过期」，避免 `SETNX` 成功后进程崩溃或网络超时导致 `EXPIRE` 没执行、锁永不过期。value 存唯一 token（如 `实例ID:线程ID:UUID`），释放时必须用 Lua 原子比对再删除：`if GET==token then DEL`，否则会出现「业务卡顿 → 锁过期 → 别人拿到锁 → 自己恢复后 DEL 把别人的锁删掉」。
- **取舍**：TTL 是租约，设短了业务没跑完就过期，设长了宕机后要等很久别人才能拿；常见折中是手动续期（看门狗）。但续期失败、GC 暂停、主从切换都可能导致失锁，所以「Redis 锁保证互斥」只对效率类场景成立，正确性场景需要 fencing token 或强一致存储。
- **实战**：加锁失败要带随机退避重试，不要忙等；释放放 `finally`，Lua 脚本用 `EVALSHA` 减少网络开销；用数据库行锁/唯一索引兜底关键业务。

```python
import time
import uuid

# 用字典模拟 Redis 的原子命令, 时钟可控
class MiniRedis:
    def __init__(self):
        self.kv = {}
        self.expire_at = {}

    def _purge(self, key, now):
        if key in self.expire_at and now >= self.expire_at[key]:
            del self.kv[key]
            del self.expire_at[key]

    def set(self, key, val, nx=False, px=None, now=0.0):
        self._purge(key, now)
        if nx and key in self.kv:
            return None
        self.kv[key] = val
        if px is not None:
            self.expire_at[key] = now + px / 1000.0
        return "OK"

    def get(self, key, now=0.0):
        self._purge(key, now)
        return self.kv.get(key)

    def compare_and_del(self, key, token, now=0.0):
        # 等价 Lua: if GET(key)==token then DEL(key)
        self._purge(key, now)
        if self.kv.get(key) == token:
            del self.kv[key]
            self.expire_at.pop(key, None)
            return True
        return False


r = MiniRedis()
t1 = "node1:" + uuid.uuid4().hex
assert r.set("lock:order", t1, nx=True, px=3000, now=0.0) == "OK"
assert r.set("lock:order", "other", nx=True, px=3000, now=0.0) is None

# 过期后别人拿到锁
t2 = "node2:" + uuid.uuid4().hex
assert r.set("lock:order", t2, nx=True, px=3000, now=3.5) == "OK"
# 旧持有者 t1 恢复后直接 DEL 会删掉 t2 的锁; 用 Lua 比较 token 则安全拒绝
assert r.compare_and_del("lock:order", t1, now=3.6) is False
assert r.get("lock:order", now=3.6) == t2
assert r.compare_and_del("lock:order", t2, now=3.6) is True
print("SET NX PX 原子加锁; 比较 token 释放; 旧持有者删不掉新锁")
```

**追问**：1) 为什么不能用 `DEL` 代替 Lua 比较删除？（答：校验与删除不是原子的，中间可能恰好过期并被别人拿到，自己这次 DEL 就删了别人的锁；Lua 在 Redis 单线程里把两条命令当一个动作执行） 2) 主从切换会如何破坏锁？（答：主节点写入锁后还没复制到从节点就宕机，从节点升主后锁丢失，两个客户端都可能持锁；Redlock 或 fencing 缓解）

## 背诵要点

- `SET key token NX PX ttl` 原子加锁带过期，避免 SETNX+EXPIRE 两步崩在中间。
- value 必须唯一 token；释放用 Lua 比对 token 再 DEL，防止删掉别人的锁。
- TTL 是租约；主从切换/续期失败会失锁，正确性场景要 fencing 或强一致存储。

## 复盘追问

- 线上出现“同一订单被两个节点同时处理”，排查发现锁用的是 `SETNX` + 单独 `EXPIRE`，怎么导致？（提示：SETNX 后进程崩溃未执行 EXPIRE，锁永不过期或异常退出提前释放，配合无 token 的 DEL 互删）
- 为什么释放锁的 Lua 脚本里只比较 token 不比较 TTL 也够？（提示：token 唯一标识持有者，TTL 只是租约，比对 token 即可判断持有权）
