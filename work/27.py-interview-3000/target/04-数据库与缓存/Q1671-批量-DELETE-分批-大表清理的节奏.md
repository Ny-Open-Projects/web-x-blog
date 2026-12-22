---
title: "[Q1671] 批量 DELETE 分批：大表清理的节奏"
date: 2026-11-17
categories: [Python数据库与缓存]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q1671 · 批量 DELETE 分批：大表清理的节奏

> 难度：★★★☆☆ | 标签：SQL 运维，删除

**问**：要从几亿行的大表里删掉一半数据，一条 DELETE 为什么危险？怎么删？

**答**：一条巨型 DELETE 的危险在 undo/回滚量与锁持有时间不可控：主从延迟飙高、行锁或间隙锁长时间持有阻塞业务、失败后回滚同样要花几十分钟。正确做法是按主键分批：每批用 DELETE ... WHERE id IN (SELECT id ... LIMIT n) 删几千行立即提交，循环到删完；生产上再加批间 sleep 限速、按业务低峰执行、每批之间观察主从延迟。过滤列必须有索引，否则每一批的 SELECT 都退化成全表扫；SQLite 不支持 DELETE LIMIT 语法，用子查询间接实现；MySQL 的子查询不能直接引用要删的同一张表（报 1093），要再包一层派生表，所以通常直接写 DELETE ... WHERE ... ORDER BY id LIMIT n。

```python
# file: code/04_数据库与缓存/q1671_batch_delete.py
"""批量 DELETE 分批: 大表清理的分批提交与节奏控制"""
import sqlite3
import time

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE logs(id INTEGER PRIMARY KEY, created INTEGER, expired INTEGER)")
conn.execute("CREATE INDEX idx_exp ON logs(expired)")
conn.executemany("INSERT INTO logs VALUES(?,?,?)",
                 [(i, i, 1 if i % 2 == 0 else 0) for i in range(120000)])
conn.commit()

BATCH = 5000
total = conn.execute("SELECT COUNT(*) FROM logs WHERE expired=1").fetchone()[0]
print(f"待删除 {total} 行, 每批 {BATCH} 行")

batch_no, total_ms = 0, 0.0
while True:
    t0 = time.perf_counter()
    cur = conn.execute(
        "DELETE FROM logs WHERE id IN "
        "(SELECT id FROM logs WHERE expired = 1 LIMIT ?)", (BATCH,))
    conn.commit()                      # 每批提交, 释放空间与锁
    ms = (time.perf_counter() - t0) * 1000
    total_ms += ms
    batch_no += 1
    if batch_no <= 3 or cur.rowcount == 0:
        print(f"  第 {batch_no} 批删 {cur.rowcount} 行, 耗时 {ms:.1f} ms")
    if cur.rowcount < BATCH:
        break

print(f"共 {batch_no} 批, 总耗时 {total_ms:.0f} ms")
print("剩余未过期行:", conn.execute("SELECT COUNT(*) FROM logs WHERE expired=0").fetchone()[0])
print("要点: 一条巨型 DELETE 的 undo 与锁持有时间不可控, 分批提交把影响切片;")
print("      生产再加批间 sleep 限速, 过滤列必须有索引否则每批都是全表扫")
```

**追问**：
- 删完的空间会还给操作系统吗？InnoDB 表空间通常不收缩，大删除后要么 OPTIMIZE TABLE 重建要么在低峰 pt-osc；删出来的只是页内空间，供后续写入复用。
- 分批时主键断档会有影响吗？没有。按过滤条件重查的写法每批都重新扫一遍候选集，越到后面越慢；更稳的是游标式 WHERE id > last_id ORDER BY id LIMIT n，断档天然不受影响，只要过滤列与主键能一起走索引（如 (expired, id)）。

---

## 背诵要点
- 一条巨型 DELETE 的危险：undo/回滚量与锁持有时间不可控，主从延迟飙高、行锁或间隙锁长时间持有阻塞业务、失败后回滚同样要花几十分钟。
- 正确做法按主键分批：每批 DELETE ... WHERE id IN (SELECT id ... LIMIT n) 删几千行立即提交，循环到删完；生产再加批间 sleep 限速、按业务低峰执行、每批之间观察主从延迟。
- 过滤列必须有索引否则每批 SELECT 退化为全表扫；SQLite 不支持 DELETE LIMIT 用子查询间接实现，MySQL 直接 DELETE ... ORDER BY id LIMIT（同表子查询会报 1093）；大删除后 InnoDB 表空间不收缩，要 OPTIMIZE TABLE 或低峰 pt-osc。

## 复盘追问
- 删完的空间会还给操作系统吗？（提示：InnoDB 表空间通常不收缩，大删除后要么 OPTIMIZE TABLE 重建要么低峰 pt-osc；回收的是页内复用。）
- 分批时主键断档会有影响吗？（提示：没有；按条件重查每批重扫候选集，游标式 WHERE id > last_id ORDER BY id LIMIT n 不受断档影响，过滤列与主键要能一起走索引。）
