---
title: "[Q6826] sqlite3 executescript 的隐式提交：回滚失效与 DDL 隔离"
date: 2026-11-25
categories: [Python数据库与缓存]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6826 · sqlite3 executescript 的隐式提交：回滚失效与 DDL 隔离

> 难度：★★★★☆（P6） | 标签：executescript、隐式提交、事务边界、回滚失效、DDL 隔离、sqlite3

基线：SQLite 3.45(Python 3.12 sqlite3)实测 executescript 的隐式 commit 行为与回滚失效；全标准库实跑。

**问**：业务事务里跑了一段 `executescript` 初始化脚本，之后 rollback 发现前面的业务变更没回掉，为什么？executescript 执行前到底做了什么？为什么说「业务事务与 DDL 脚本必须物理隔离」，正确姿势是什么？

**答**：

- **结论**：`executescript()` 的文档契约是：**执行脚本前先提交（COMMIT）当前连接上所有挂起的事务**。事故链（实测复现）：UPDATE 业务数据（事务挂起，未提交）→ executescript 跑建表脚本 → 脚本执行前隐式 COMMIT，把你的 UPDATE 一起提交了 → 业务层再 rollback，回了个寂寞（bal 已落盘为 70）。附带两个边界：① `execute()` 一次只能跑一条语句，多语句直接 ProgrammingError(实测)，所以「顺手把初始化 SQL 塞进 execute」根本走不通，只能走 executescript，这正是事故入口；② executescript 脚本内部可以自带 BEGIN/COMMIT 块（实测事务块正常收尾），但「脚本内自管事务」与「外部业务事务」混用仍然是高危区。
- **取舍**：executescript 的适用面要收窄到三类：**建表/初始化脚本、迁移 DDL、种子数据装载**：共同特征是「独立的 schema 生命周期，与业务事务无关」。工程纪律三条：① **物理隔离**：业务事务里绝不出现 executescript；要跑 DDL 就先显式 commit 业务事务（或用独立连接），跑完再开新事务（实测 safe_migrate 模式：commit → executescript → commit）；② **时序分离**：DDL 在启动期/部署期跑（Q6823 user_version 闸门），请求处理期只有 DML，「请求路径里跑 DDL」本身就是反模式；③ **连接复用警惕**：连接池归还复用的连接若带挂起事务（Q6592 状态复位），下一位租户 executescript 时挂起事务被隐式提交，那是前一位租户的半截事务被偷跑，比本卡主事故更隐蔽。
- **实战**：一次数据订正事故：值班同学写了个订正脚本，先开事务更新金额，再 executescript 补建审计表，末尾 rollback「以防万一」，结果订正已提交，无法回退。修复链：订正脚本模板强制「业务 DML 与 DDL 分两个阶段」，DDL 阶段独立连接执行；脚本统一接入 dry-run(Q7318 同款先试跑后实跑)；sqlite3 的 autocommit 行为写进值班手册（3.12 起 `sqlite3.Connection.autocommit` 属性可显式控制隔离级别，但混用 executescript 仍需规避）。规范沉淀：**executescript 在代码评审里等同 DDL 触发器，看到它就要问「当前连接上有没有挂起的业务事务」**。

```python
# Q6826 sqlite3 executescript 的隐式提交陷阱
import sqlite3

conn = sqlite3.connect(":memory:")
c = conn.cursor()
c.execute("CREATE TABLE acct(id INTEGER PRIMARY KEY, bal INTEGER)")
c.execute("INSERT INTO acct VALUES(1, 100)")
conn.commit()

# [1] execute 一次只能跑一条语句, 多语句必须 executescript
try:
    c.execute("CREATE TABLE log2(x); INSERT INTO log2 VALUES(1);")
except sqlite3.ProgrammingError as e:
    print(f"[1] execute 跑多语句被拒: {e}")

# [2] 事务中 INSERT 未提交, executescript 会先隐式 COMMIT 掉它
c.execute("UPDATE acct SET bal = bal - 30 WHERE id=1")          # 事务开启, 未提交
c.executescript("""CREATE TABLE log(msg TEXT);
                   INSERT INTO log VALUES('script');""")
print(f"[2] executescript 后未提交的 bal: {c.execute('SELECT bal FROM acct WHERE id=1').fetchone()[0]} "
      f"(隐式提交使其落盘)")
print(f"    连接事务状态 in_transaction={conn.in_transaction} (executescript 已把事务收掉)")

# [3] rollback 回了个寂寞: UPDATE 已被 executescript 隐式提交
conn.rollback()                            # 试图回滚 UPDATE — 已被隐式提交
bal = c.execute("SELECT bal FROM acct WHERE id=1").fetchone()[0]
print(f"[3] rollback 后 bal 仍为 {bal} — UPDATE 已被 executescript 隐式提交, 回滚失效")
assert bal == 70

# [4] 正确姿势: 业务事务与 DDL 物理隔离 — 先显式收尾业务事务再跑脚本
def safe_migrate(conn, ddl_script):
    conn.commit()                              # 显式收尾业务事务
    conn.executescript(ddl_script)             # DDL 脚本独立执行
    conn.commit()

conn.execute("UPDATE acct SET bal = bal + 5 WHERE id=1")
safe_migrate(conn, "CREATE TABLE IF NOT EXISTS audit(ts TEXT, note TEXT);")
r = conn.rollback()
bal = c.execute("SELECT bal FROM acct WHERE id=1").fetchone()[0]
print(f"[4] 显式 commit 后再 executescript, 业务变更(+5)已落盘: rollback 后 bal={bal} — DDL 与业务事务分离后语义可控")
assert bal == 75

# [5] 3.12 补充: executescript 也支持事务块内的显式 BEGIN, 但混用仍属高危
c.executescript("BEGIN; INSERT INTO acct VALUES(2, 50); COMMIT;")
print(f"[5] executescript 内自带事务块: 行数={c.execute('SELECT count(*) FROM acct').fetchone()[0]}")
assert c.execute("SELECT count(*) FROM acct").fetchone()[0] == 2
print("    → 实测 executescript 执行前隐式 commit 当前事务, 业务事务里混用=回滚失效; DDL 与业务事务必须分离")
```

**追问**：1) 为什么 sqlite3 模块要这么设计，隐式提交的边界在哪？ executescript 的输入是「一段脚本」而非「一条语句」：脚本可能包含自己的 BEGIN/COMMIT/ROLLBACK，引擎无法预知脚本的事务意图，也无法把外层事务状态与脚本内语句安全合并（脚本中途 ROLLBACK 会把外层业务变更一起卷走）。所以 sqlite3 选择最安全的边界：**脚本开始前把外层事务收干净，脚本的事务语义完全由脚本自身决定**。边界可以精确表述：隐式提交发生在「脚本第一条语句执行前」，若连接无挂起事务则无副作用。3.12 的 `Connection.autocommit = LEGACY_TRANSACTION_CONTROL`（默认）保持此行为，设为 False 后语义更接近 PEP 249 标准自动提交，但 executescript 的「先收尾」边界仍在，不要指望开关能救混用。

2) 连接池场景下怎么系统性防这类事故？四道闸：① 借出前 reset：归还连接时检查 `in_transaction`，为 True 就 rollback 并告警（Q6592 的状态复位，防半截事务流到下一位）；② 业务层封装：统一数据访问层的 execute 通道，executescript 只允许出现在 schema 管理模块（代码扫描按模块白名单放行）；③ 生命周期分离：DDL 走启动期迁移通道（Q6823），请求路径根本没有 executescript 的调用点；④ 观测兜底：监控 `in_transaction` 时长与 executescript 调用频次，请求路径出现即告警。这四道的共同哲学是把「隐式行为」变成「显式生命周期」，与 Q6645 autocommit 隐式事务事故同一家族。

## 背诵要点

- executescript 执行前隐式 COMMIT 全部挂起事务：业务事务里混用 = 未提交变更被偷跑，rollback 失效（实测 bal 70 回不掉）。
- execute() 只收一条语句（多语句 ProgrammingError），多语句必走 executescript，这正是事故入口；脚本内可自带 BEGIN/COMMIT 但不可与外层混用。
- 纪律：DDL 与业务事务物理隔离（独立连接/显式 commit 分界）、DDL 走启动期迁移通道、连接池归还 reset 防半截事务被下一位偷跑。

## 复盘追问

- 「rollback 了但数据还是改了」，你的排查顺序？（先查 rollback 与变更之间有没有 executescript/DDL 调用点，隐式提交是最常见偷跑；再看 autocommit 模式与 isolation_level 配置；最后看连接是否被池归还复用）
- 为什么不能让 executescript 「继承」外层事务？（脚本是任意语句流，可能自带事务控制语句，外层状态与脚本意图无法安全合并；引擎选择「脚本前收干净外层」是保守但可预期的边界，可预期的保守优于不可预期的聪明）
