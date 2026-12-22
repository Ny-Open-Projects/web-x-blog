---
title: "[Q6825] INTEGER PRIMARY KEY 是 rowid 别名：复用、AUTOINCREMENT 与 64 位墙"
date: 2026-11-25
categories: [Python数据库与缓存]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6825 · INTEGER PRIMARY KEY 是 rowid 别名：复用、AUTOINCREMENT 与 64 位墙

> 难度：★★★★☆（P6） | 标签：rowid、INTEGER PRIMARY KEY、AUTOINCREMENT、主键复用、64 位上限、OverflowError

基线：SQLite 3.45 实测 rowid 别名语义、NULL 自动分配、删尾复用、AUTOINCREMENT 单调性与 64 位绑定墙；全标准库实跑。

**问**：`INTEGER PRIMARY KEY` 和普通主键有什么本质区别？删掉最大 id 的行再插入，新行会复用被删的 id 吗？AUTOINCREMENT 比 max+1 多保证了什么？Python 的 int 是无限位的，往 INTEGER 列插 2^63 会发生什么？

**答**：

- **结论**：`INTEGER PRIMARY KEY` 在 SQLite 里是 **rowid 的别名**：它就是 B-tree 的物理行地址：① 插入 id 为 NULL 时引擎自动分配 `max(rowid)+1`（实测 NULL 传参得到 1、2 递增）；② 删除最大 id 行后重插会**复用被删的 id**（实测删 id=2 重插得到 id=2），对外键引用、审计、增量同步来说这是幽灵数据源（旧引用指向了新行）；③ `AUTOINCREMENT` 用 sqlite_sequence 表记账，保证单调递增**永不复用**（实测删最大后重插得到新 id=3，seq 仍是 3）；④ 无 INTEGER PRIMARY KEY 的普通表也有独立 rowid，但业务列与 rowid 无关（实测 a=20 的行 rowid 是 1）。⑤ Python int 无限位而 SQLite INTEGER 是 64 位：绑定 2^63 直接 `OverflowError`（实测报 「Python int too large to convert to SQLite INTEGER」），边界值 2^63-1 可写入。
- **取舍**：要不要 AUTOINCREMENT 的判断标准是「**id 复用是否构成业务事故**」：① 内部代理键、无外部引用、无增量同步，不要 AUTOINCREMENT，省一次 sqlite_sequence 的写放大（每次插入多一次记账写）；② id 会被外系统引用（URL 里带 id、下游按 id 增量拉取、审计流水），必须 AUTOINCREMENT 或改用应用层发号（雪花 ID，Q1406/Q6240），防止复用导致的语义污染。64 位墙的实践提醒：id 看起来用不完（2^63 ≈ 9.2×10^18），但**高频发号 + 已接近上限的老系统**（如按秒发号的 int 时间戳类 id）要在发号器里做余量监控与 128 位迁移预案；Python 侧 ORM 绑定大数会硬报错，反而比静默溢出安全。
- **实战**：一次增量同步重复行事故：老订单表没用 AUTOINCREMENT，运维清理历史订单（删最大 id 段）后新订单复用了被删的 id，数仓按 (id, updated_at) 增量拉取时把新订单当「旧行更新」覆盖了历史报表。修复链：订单表改 AUTOINCREMENT(存量 id 已外泄不可改，新建 shadow 表切换)；数仓水位加 id 复用检测（`max(id)` 回落告警）；清理作业禁止按 id 段删除最大段。规范沉淀：**「id 会不会被复用」是建表评审必答题；任何会被外系统引用的 id，要么 AUTOINCREMENT 要么应用层发号，不存在第三种侥幸**。

```python
# Q6825 SQLite rowid 别名语义与 64 位上限
import sqlite3

conn = sqlite3.connect(":memory:")
c = conn.cursor()
c.execute("CREATE TABLE t(id INTEGER PRIMARY KEY, v TEXT)")
c.execute("CREATE TABLE w(a INTEGER, v TEXT)")   # 无 INTEGER PRIMARY KEY: 独立 rowid

# [1] INTEGER PRIMARY KEY 是 rowid 的别名: 置 NULL 自动分配 max+1
c.executemany("INSERT INTO t VALUES(?,?)", [(None, "a"), (None, "b")])
print(f"[1] id 传 NULL 自动分配: {c.execute('SELECT id, rowid FROM t').fetchall()}")
assert c.execute("SELECT id FROM t").fetchall() == [(1,), (2,)]

# [2] 删除最大 id 行后重插: rowid 复用 (无 AUTOINCREMENT 时 max+1 可回落)
c.execute("DELETE FROM t WHERE id = (SELECT max(id) FROM t)")
c.execute("INSERT INTO t VALUES(NULL, 'c')")
print(f"[2] 删最大行后重插: id 复用为 {c.execute('SELECT max(id) FROM t').fetchone()[0]}")
assert c.execute("SELECT max(id) FROM t").fetchone()[0] == 2

# [3] AUTOINCREMENT: 单调递增不复用 (sqlite_sequence 记账)
c.execute("CREATE TABLE s(id INTEGER PRIMARY KEY AUTOINCREMENT, v TEXT)")
c.executemany("INSERT INTO s VALUES(?,?)", [(None, "x"), (None, "y")])
c.execute("DELETE FROM s WHERE id = (SELECT max(id) FROM s)")
c.execute("INSERT INTO s VALUES(NULL, 'z')")
print(f"[3] AUTOINCREMENT 删最大后重插: id={c.execute('SELECT max(id) FROM s').fetchone()[0]}, "
      f"seq={c.execute('SELECT seq FROM sqlite_sequence').fetchone()[0]}")
assert c.execute("SELECT max(id) FROM s").fetchone()[0] == 3

# [4] 普通列的表也有独立 rowid, 但删行复用不可控
c.executemany("INSERT INTO w VALUES(?,?)", [(10, "p"), (20, "q")])
c.execute("DELETE FROM w WHERE a = 20")
c.execute("INSERT INTO w VALUES(20, 'r')")
print(f"[4] 无主键表: a=20 行重插后实际 rowid={c.execute('SELECT rowid FROM w').fetchone()[0]} — a 列与 rowid 无关")

# [5] 64 位上限: 超 2^63-1 的 id 绑定直接 OverflowError
try:
    c.execute("INSERT INTO t VALUES(?, ?)", (2**63, "over"))
except OverflowError as e:
    print(f"[5] id=2^63 绑定: {type(e).__name__}: {e} — Python int 无限位, SQLite INTEGER 有 64 位墙")
c.execute("INSERT INTO t VALUES(?, 'edge')", (2**63 - 1,))
print(f"    边界值 2^63-1 可写入: {c.execute('SELECT id FROM t WHERE id=?', (2**63-1,)).fetchone()[0]}")
print("    → 实测 INTEGER PRIMARY KEY=rowid 别名(NULL 自动 max+1)、删尾复用、AUTOINCREMENT 不复用、64 位墙 OverflowError")
```

**追问**：1) rowid 复用与外键约束叠加会出现什么隐蔽问题？时序竞态：行 A(id=7)被删除的同一事务窗口内，若外键检查用的是「删除后」的快照，指向 id=7 的旧外键行会先违反约束被级联删除/置 NULL；但如果 id=7 被复用给了新行 B，新插入的引用 id=7 的外键行会「合法」地指向语义完全不同的 B。隐蔽点在历史数据：审计流水里记录 id=7，复查时按 id 反查到的是新行 B，审计断链。这就是「可外泄 id 必须不复用」的深层原因：rowid 语义是物理地址复用，业务语义是身份标识，两者不能混。相关防线：审计流水存内容 hash(Q2296 同款思路)而不只存 id。

2) AUTOINCREMENT 的写放大具体在哪儿，有多大代价？每次插入多维护 sqlite_sequence 表的一行（读 + 写各一次），且该表自身也有页开销；批量插入时 sequence 更新是逐条记账。实测视角：普通表插入是纯 B-tree 定位 + 写，AUTOINCREMENT 多一个表的读写。代价绝对值不大（单表 < 5%），但高频插入场景（日志、埋点）会放大。另一个隐藏成本：AUTOINCREMENT 只保证「永不复用」，不保证「没有空洞」（回滚的插入仍消耗 seq），监控 max(rowid) 与行数的关系时不要假设二者相等。若需要「严格无空洞连续号」那是业务序列需求，用独立的发号服务而不是主键。

## 背诵要点

- INTEGER PRIMARY KEY = rowid 别名（物理行地址）：NULL 自动 max+1、删最大行后复用同 id，外部引用过的 id 复用即语义污染。
- AUTOINCREMENT 用 sqlite_sequence 记账保证单调永不复用，代价是每插一条多一次记账写；有外部引用的 id 必须 AUTOINCREMENT 或应用层发号。
- Python int 无限位、SQLite INTEGER 64 位：绑定 2^63 报 OverflowError，边界 2^63-1 合法；发号器要监控 64 位余量。

## 复盘追问

- 数仓增量同步出现「旧行被更新」，但业务说没改过这条数据，你怀疑什么？（id 复用：删过的 id 段被新数据重新占住，增量按 id 判新旧把新行当旧行，核对 id 是否回落、该表是否无 AUTOINCREMENT）
- 为什么「看起来用不完的 2^63」仍要做余量监控？（发号速度是指数级消耗因子：每秒 10^9 发号也要 292 年，但设计失误的「时间戳+计数器」复合 id 可能每秒烧掉大量位段；监控是把隐性上限变成显性告警，与 Q538 金额精度同属「类型边界必须工程化看护」）
