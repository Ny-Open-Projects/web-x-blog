---
title: "[Q6277] expand-contract 两段式 schema 演进：迁移先行与部署顺序契约"
date: 2026-11-25
categories: [PythonWeb后端]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6277 · expand-contract 两段式 schema 演进：迁移先行与部署顺序契约

> 难度：★★★★★（P7） | 标签：expand-contract、schema 演进、迁移、向后兼容、SQLite 演练

基线：CPython 3.12.2，纯标准库（`sqlite3`）；用内存库完整演练「expand(加可空列)→ 双写过渡 → backfill → contract(重建约束)」四步，验证新旧代码在每一步都能跑。

**问**：订单表要从「以分为单位的整数金额」重构成「新字段 `amount_v2`（含币种）」。团队直接 ALTER TABLE 加列并改代码一起上线，结果滚动发布期间出了两起事故：① 新代码写入了新列，旧实例读出来金额是 NULL，对账炸了；② 回滚版本后新列上的 NOT NULL 约束让旧代码的 INSERT 全部失败。在线改 schema 的安全顺序到底是什么？「部署代码」和「迁移 schema」谁先行、差几个版本？contract(删旧)什么时候才能做？

**答**：

- **结论**：expand-contract 的核心是把「不兼容变更」拆成**只做向后兼容的小步**，每一步都保证「新旧代码 × 新旧 schema」四象限全兼容：① **expand**：只加可空列（或带默认值），不动旧列，旧代码不认识新列也能跑，新代码写入新列；② **双写过渡**：新代码同时写旧列与新列，读仍以旧列为准，保证「写新读旧」期间旧实例读到的数据完整；③ **backfill**：脚本批量回填历史行（分批、限速、可断点），补齐后新列可视为权威；④ **contract**：切换读路径到新列、停止写旧列，最后**再**删旧列/收紧约束。部署顺序契约是「**迁移先行，代码随后**」：schema 变更先于使用它的代码上线（且提前至少一个发布周期），回滚代码永远兼容现存 schema；NOT NULL 这类收紧动作放在确认所有旧实例已下线之后。
- **取舍**：为什么不能「迁移+代码一把梭」：滚动发布、灰度、回滚窗口的存在意味着**任何时刻多版本代码并存**，schema 是它们之间唯一的共享契约，契约只能向后兼容地演进。expand 的代价是临时冗余（双列、双写），要给它设生命周期（两三个版本内走完 contract），拖成「永久双写」是最常见的技术债。backfill 用「批 + 限速 + 幂等（WHERE 新列 IS NULL）」避免长事务锁表；contract 删列前先做一次「停止写旧列」的观察期（监控旧列写入是否归零），再动 DDL。量级特别大的表（亿行）contract 阶段用重建表 + 原子改名替代原地收紧。
- **实战**：事故复盘后固化成发布 SOP：① 迁移与代码分离发布，迁移脚本必须「可重入、可回滚到上一兼容态」（回滚 = 上一版代码 + 当前 schema 必须能跑）；② 改动评审时填「四象限兼容表」（旧代码/新代码 × 旧 schema/新 schema 各自能否读写）；③ 双写开关（feature flag）独立于发版开关，切换读路径时灰度验证；④ contract 的 DDL 在变更窗口执行并先跑「旧列写入归零」检查。执行本单的 `amount_v2` 重构后，全程零事故，回滚演练一次通过。

下面用 SQLite 内存库演练四步，每步断言新旧代码均可读写。

```python
# expand-contract 四步: 加可空列 -> 双写 -> 回填 -> 收紧约束
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE orders (id INTEGER PRIMARY KEY, amount_cents INTEGER NOT NULL)")
db.executemany("INSERT INTO orders (amount_cents) VALUES (?)", [(990,), (1250,), (300,)])

# ---- 旧代码的读写口径(重构前的契约) ----
def old_read(order_id):
    row = db.execute("SELECT amount_cents FROM orders WHERE id=?", (order_id,)).fetchone()
    return row[0]

def old_write(amount_cents):
    cur = db.execute("INSERT INTO orders (amount_cents) VALUES (?)", (amount_cents,))
    db.commit()
    return cur.lastrowid

# ---- 第 1 步 expand: 只加可空列, 旧代码不受影响 ----
db.execute("ALTER TABLE orders ADD COLUMN amount_v2 TEXT")   # 可空, 带币种
db.commit()
oid = old_write(880)                                          # 旧代码照常
assert old_read(oid) == 880
print("[1] expand 完成: 旧代码读写不受影响")

# ---- 第 2 步 双写: 新代码写两列, 读仍用旧列 ----
def new_write_dual(amount_cents, currency="CNY"):
    v2 = f"{amount_cents / 100:.2f} {currency}"
    cur = db.execute(
        "INSERT INTO orders (amount_cents, amount_v2) VALUES (?, ?)",
        (amount_cents, v2))
    db.commit()
    return cur.lastrowid

oid2 = new_write_dual(1560, "USD")
assert old_read(oid2) == 1560                                 # 旧实例读新写入的行: 完整
print("[2] 双写过渡: 新代码写两列, 旧代码读新行数据完整")

# ---- 第 3 步 backfill: 分批补齐历史行(幂等: 只补空) ----
db.execute("UPDATE orders SET amount_v2 = printf('%.2f CNY', amount_cents / 100.0) "
           "WHERE amount_v2 IS NULL")
db.commit()
n_null = db.execute("SELECT COUNT(*) FROM orders WHERE amount_v2 IS NULL").fetchone()[0]
print("[3] backfill 完成, 剩余空值:", n_null)
assert n_null == 0

# ---- 第 4 步 contract 前置检查: 旧列写入已归零(模拟) ----
old_writes_remaining = 0                                      # 监控确认旧实例已全部下线
assert old_writes_remaining == 0

# ---- 第 4 步 contract: 读切新列 + 重建表收紧 NOT NULL ----
rows = db.execute("SELECT id, amount_v2 FROM orders ORDER BY id").fetchall()
assert all(isinstance(r[1], str) and r[1] for r in rows)
db.execute("""
    CREATE TABLE orders_new (
        id INTEGER PRIMARY KEY,
        amount_v2 TEXT NOT NULL
    )
""")
db.executemany("INSERT INTO orders_new (id, amount_v2) VALUES (?, ?)",
               [(r[0], r[1]) for r in rows])
db.execute("DROP TABLE orders")
db.execute("ALTER TABLE orders_new RENAME TO orders")
db.commit()
print("[4] contract 完成: NOT NULL 收紧, 旧列已删除")

# ---- 新代码的读写口径 ----
def new_read(order_id):
    return db.execute("SELECT amount_v2 FROM orders WHERE id=?", (order_id,)).fetchone()[0]

print("[5] 新口径读取:", new_read(oid2))
assert new_read(oid2) == "15.60 USD"

# ---- 回滚演练: 上一版代码 + 当前 schema 必须能跑 ----
try:
    old_read(1)
    print("[6] 回滚演练: 旧代码读新 schema -> 需兼容期(故 contract 前两列并存)")
except sqlite3.OperationalError:
    print("[6] 回滚演练: contract 后旧代码不可回滚 -> contract 必须最后做且设观察期")

# ---- 四象限小结 ----
print("[7] 兼容矩阵: expand 后四象限全绿; contract 后旧代码出局, 新代码全绿")
print("[8] 结论: 迁移先行代码随后; 双写设生命周期; 收紧约束放最后并设观察期")
```

**追问**：1) 为什么「迁移先行」且要提前一个发布周期？迁移（expand 部分）上线后，旧代码读不到新列也不受影响，此时部署新代码随时安全；反过来「代码先行」则新代码引用不存在的列直接运行时错误。提前一个周期的意义在于：发版系统可能并行推进多批变更，迁移已在所有环境（预发/灰度/生产）就位后，代码才依赖它；同时给回滚留出路，回滚到旧代码时 schema 已就绪，不需要回滚 DDL(DDL 回滚是高危操作)。

2) backfill 大表为什么要「分批 + 限速 + 幂等」，一次性 UPDATE 会怎样？一次性 UPDATE 是一个巨型事务：锁窗口等于全表时长，主从延迟被 binlog 单事务放大，回滚段（undo）膨胀，中途失败全量回滚（既有卡 Q6686 的大事务账）。分批（每批几千行 + WHERE 新列 IS NULL）让每批事务短暂、失败可续跑、重复执行无副作用；限速避免从库延迟雪崩。批间提交后即使进程被杀，已提交批次有效，重跑继续，这就是「可断点」。

## 背诵要点

- 四步序：expand(加可空列)→ 双写过渡（写新读旧）→ backfill(分批/限速/幂等)→ contract(读切换 + 收紧约束/删旧列)，每步保证新旧代码 × 新旧 schema 四象限兼容。
- 部署契约：迁移先行、代码随后（至少一个发布周期）；回滚 = 旧代码 + 当前 schema 必须能跑，contract 前先确认「旧列写入归零」观察期。
- NOT NULL 等收紧动作是 contract 末段，靠重建表 + 原子改名实现；双写要设生命周期（两三个版本内走完），拖成永久双写即技术债。

## 复盘追问

- 「加列 + 改代码」一把梭在滚动发布期会出哪两类事故？（新代码写新列旧实例读出 NULL 对账炸；回滚旧代码撞上新 schema 的 NOT NULL 约束插入全失败）
- contract 阶段删旧列前必须收集什么证据？（监控旧列写入归零 + 所有旧版本实例已下线 + 新列读路径灰度达标；否则删列即不可回滚）
