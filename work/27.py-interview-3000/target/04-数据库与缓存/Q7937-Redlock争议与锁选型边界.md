---
title: "[Q7937] Redlock争议与锁选型边界"
date: 2026-12-23
categories: [Python数据库与缓存]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7937 · Redlock争议与锁选型边界

> 难度：★★★★☆（P6） | 标签：Redlock、分布式锁、共识、etcd、ZooKeeper

**问**：Redlock 为什么被质疑不安全？它依赖哪些假设？什么时候 Redis 锁够用，什么时候必须上 ZooKeeper/etcd 或数据库？

**答**：结论：Redlock 在 N 个独立 Redis 节点上向多数派（N/2+1）加锁，试图摆脱单点与主从异步复制丢锁；但它仍依赖「各节点时钟相对准确」：锁有效性按本地 TTL 判断，客户端 GC 停顿/进程挂起后恢复时锁可能早已过期，自己却不知，继续写入就破坏互斥；且缺少 fencing token 时存储层无法拒绝旧持有者。
- **取舍**：把用途分两类：**efficiency**（防止重复计算、重复刷缓存/避免惊群）单实例 `SET NX PX` 就够，偶尔失锁只是多算一次；**correctness**（扣款、库存、唯一约束）必须依赖共识或数据库：etcd（Raft+租约+revision）、ZooKeeper（ZAB+临时有序节点）、或数据库的条件更新/乐观锁/唯一索引。
- **实战**：答题先说需求分类，再说单实例主从切换丢锁窗口，最后给 fencing/强一致选型；别背「Redlock 是错的」，而是「它解决不了正确性问题的原因在时钟与进程暂停假设」。

```python
# 1) Redlock 有效时间窗口估算: 需满足 TTL > 网络/漂移损耗 + 业务耗时
def lock_valid(ttl, acquire_elapsed, drift, clock_skew=0.0):
    return ttl - acquire_elapsed - drift - clock_skew


# 5 节点, 3 节点成功, 耗时 20ms, 漂移 30ms, TTL=3s -> 有效约 2.95s
valid = lock_valid(3.0, 0.02, 0.03)
print("Redlock 有效窗口:", round(valid, 3), "s")
assert abs(valid - 2.95) < 1e-9
# 时钟偏斜/暂停超过 TTL 后窗口为负 -> 锁已不可信
assert lock_valid(3.0, 3.2, 0.03) < 0

# 2) 无 fencing 的重复写入 vs 有 fencing 的拒绝
def write_without_fence(state, who, val):
    state["value"] = val

def write_with_fence(state, token, val):
    if token <= state["fence"]:
        return False
    state["fence"] = token
    state["value"] = val
    return True

s1 = {"value": "init", "fence": 0}
write_without_fence(s1, "old-holder", "stale")   # 锁过期后旧持有者仍写成功
print("无 fencing 结果:", s1["value"])
assert s1["value"] == "stale"

s2 = {"value": "init", "fence": 0}
assert write_with_fence(s2, token=1, val="old-holder") is True
assert write_with_fence(s2, token=2, val="new-holder") is True
assert write_with_fence(s2, token=1, val="stale") is False
assert s2["value"] == "new-holder"
print("有 fencing 结果:", s2["value"])
# 3) 多数派判定
N = 5
need = N // 2 + 1
assert need == 3
print(f"{N} 节点需 {need} 个成功; 但正确性仍靠 fencing/强一致存储")
```

**追问**：1) 为什么「Redis 主从 + Redlock 之外再配哨兵」也解决不了强一致？（答：哨兵与主从是异步复制，主节点确认加锁后没同步给从节点就故障，新主没有锁记录；仲裁节点没有共识算法保证） 2) etcd/ZooKeeper 锁为什么更可靠？（答：写操作经 Raft/ZAB 多数派提交，租约/临时节点随会话失效，版本号天然可做 fencing；代价是吞吐低、运维重）

## 背诵要点

- Redlock 靠 N 个独立 Redis 多数派，但仍依赖时钟准确、假设进程不长时间暂停；无 fencing 无法防旧持有者。
- efficiency 场景单实例 SET NX PX 够；correctness 场景要 etcd/ZooKeeper/数据库条件更新。
- 锁失效窗口=TTL-加锁耗时-漂移；正确性不靠锁自证，要靠存储拒绝旧 token。

## 复盘追问

- 为什么 Redlock 论文里设想的「时钟漂移有界」在虚拟化环境常被打破？（提示：VM 迁移、NTP 回拨、长时间 GC 使本地时间判断与真实经过时间不一致）
- 什么业务可以接受「偶尔两节点同时处理」，什么绝对不能？（提示：幂等缓存回填/重复计算可接受；扣款、库存、优惠券核销不可接受）
