---
title: "[Q6821] USING 与 NATURAL JOIN 的隐式合并列：键集失控与列序陷阱"
date: 2026-11-25
categories: [Python数据库与缓存]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6821 · USING 与 NATURAL JOIN 的隐式合并列：键集失控与列序陷阱

> 难度：★★★★☆（P6） | 标签：JOIN、USING、NATURAL JOIN、合并列、列序、隐式 join 键、SQL 可读性

基线：SQLite 3.45 实测 USING/NATURAL JOIN 的合并列语义与列序；全标准库实跑。

**问**：`SELECT *` 两表 JOIN 后 id 出现两次，下游字段映射对不上；同事写的 NATURAL JOIN 今天突然查不出数据了；USING 的合并列到底出现在哪一列？USING 和 NATURAL JOIN 的「隐式合并」边界是什么，为什么生产 SQL 评审要禁 NATURAL？

**答**：

- **结论**：三种写法合并列的语义不同。① **ON JOIN**：两个同名列都保留（`SELECT *` 每行 6 列，users.id 和 depts.id 并存），显式但冗余；② **USING(col)**：合并列只出现一次，且**留在左表原位置**，右表同名列消失（实测列序 `[id, name, dept_id, id, dept_name]`，右表 dept_id 被吞），列数少一，按位置取值的下游代码会错位；③ **NATURAL JOIN**：把**所有同名列**隐式当 join 键，users 和 depts 都有 id、name 时，两种 id、两种 name 语义全被吞进键集，实测直接查出 0 行。核心纪律：**NATURAL JOIN 的键集是「列名的交集」不是「语义的交集」，列名漂移即语义漂移**，生产 SQL 禁用；USING 是显式键集白名单，比 ON 简洁且可读。
- **取舍**：ON 与 USING 的选择是「冗余 vs 可读」：ON 全保留适合需要区分两表列的场景（审计、对账），USING 合并列适合纯等值合并的报表场景。三个工程细节：① USING 后**不能再用表前缀引用合并列**（`d.dept_id` 报错），要引用就别 USING；② USING 与 JOIN 条件组合时，其余过滤条件放 WHERE；③ ORM 生成的 SQL 天然是 ON 显式写法，NATURAL JOIN 事故几乎都来自手写 SQL，评审规则「手写 NATURAL 按事故代码处理」成本最低。跨方言还要注意：USING 列序行为各引擎一致（合并列保留一次），但 MySQL 对 USING 的 ONLY_FULL_GROUP_BY 交互有额外约束，迁移时要重测。
- **实战**：一次报表 0 行事故：数仓同学把维表加了 `name` 列（部门名），事实表早有 `name`（客户名），同义不同义的列名让 NATURAL JOIN 的键集悄悄从 1 个键变 3 个键，报表从「有数据」变「0 行」。修复链：全库 grep NATURAL JOIN 收编为显式 USING/ON；评审规则加「禁 NATURAL」；下游字段映射从位置取值改为按列名取值（位置映射在 USING 场景必然脆弱）。规范沉淀：**JOIN 键集必须显式声明，USING 只用于真正的同义键，任何「列名撞了就 NATURAL」的写法在评审中直接打回**。

```python
# Q6821 USING/NATURAL JOIN 的隐式合并列语义与列序
import sqlite3

conn = sqlite3.connect(":memory:")
c = conn.cursor()
c.execute("CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT, dept_id INTEGER)")
c.execute("CREATE TABLE depts(id INTEGER PRIMARY KEY, dept_name TEXT, dept_id INTEGER)")
c.executemany("INSERT INTO users VALUES(?,?,?)",
              [(1, "alice", 10), (2, "bob", 20), (3, "carol", None)])
c.executemany("INSERT INTO depts VALUES(?,?,?)",
              [(100, "eng", 10), (200, "sales", 20)])
conn.commit()

# [1] ON JOIN: SELECT * 两个 id 都出现, 列重复
rows = c.execute("""SELECT * FROM users u JOIN depts d
                    ON u.dept_id = d.dept_id ORDER BY u.id""").fetchall()
print(f"[1] ON JOIN SELECT*: {rows} — id 出现两次(用户的 id 和部门的 id)")
assert len(rows[0]) == 6 and rows[0][0] == 1 and rows[0][3] == 100

# [2] USING(dept_id): 合并列只出现一次, 列数少一个
rows = c.execute("""SELECT * FROM users JOIN depts USING(dept_id)
                    ORDER BY users.id""").fetchall()
print(f"[2] USING SELECT*: {rows} — dept_id 合并, 每行 {len(rows[0])} 列")
assert len(rows[0]) == 5

# [3] USING 的 SELECT * 列序: 合并列按左表原位置出现一次, 右表同名列消失
cols = [d[0] for d in c.execute("""SELECT * FROM users JOIN depts
                                   USING(dept_id) LIMIT 1""").description]
print(f"[3] USING 列序: {cols} — 右表 dept_id 消失, 合并列留在左表位置")
assert cols.count("dept_id") == 1 and cols[-1] == "dept_name" and cols[0] == "id"

# [4] NATURAL JOIN 隐式吞掉所有同名列 — id/name/dept_id 全被当 join 键
rows = c.execute("SELECT * FROM users NATURAL JOIN depts ORDER BY id").fetchall()
print(f"[4] NATURAL JOIN: {rows} — users.id 与 depts.id 是两种 id, name 也是两种语义, 全被隐式当 join 键, 结果 0 行")
assert len(rows) == 0

# [5] 反例: 用 USING 只锁定真正想 join 的键, 显式优于隐式
rows = c.execute("""SELECT u.id, u.name, d.dept_name FROM users u
                    JOIN depts d USING(dept_id) ORDER BY u.id""").fetchall()
print(f"[5] 显式 USING(dept_id) 只合并一个键: {rows} — 键集白名单化, 列语义漂移与我无关")
assert len(rows) == 2 and rows[0][2] == "eng"
print("    → 实测 USING 合并列只出现一次且留在左表位置; NATURAL JOIN 隐式吞全部同名列, 列名漂移即语义漂移")
```

**追问**：1) USING 之后为什么不能写 `d.dept_id`，内部发生了什么？ USING 在语义上定义了一个「合并列」，它在输出里只实例化一次，类型取左表；SQL 引擎层面该列不再归属任何单表的作用域，所以 `d.dept_id` 是未定义引用。等价改写是 `JOIN depts d ON u.dept_id = d.dept_id` 再 `SELECT u.dept_id`。另一个细节：USING 列上做 WHERE 过滤（`WHERE dept_id = 10`）是合法的，因为合并列在输出作用域可见，但 ORDER BY 里引用合并列时部分引擎按输出列解析、部分按原表列解析，跨方言迁移要重测。

2) NATURAL JOIN 有正确使用场景吗，为何 PostgreSQL 文档还保留它？理论场景是「两侧列名严格同义同名的规范 schema」（如统一的 id/user_id 命名规约下快速 join），PG 保留它是 SQL 标准完整性。但工程现实是 schema 演进不受 JOIN 语句控制：任何人加一列同名的列就改变所有 NATURAL JOIN 的键集，且这种改变**静默**（多数场景不报错只改变结果）。这与 Q2746 位标志列查询、Q2201 排序规则不匹配同属「隐式规则让位于显式声明」的家族：可以读懂，但不该写进生产。

## 背诵要点

- ON 全保留（同名列双份）、USING 合并列出现一次且留在左表位置（右表同名列消失，位置取值必错位）。
- NATURAL JOIN 键集 = 列名交集而非语义交集，列名漂移即结果漂移且静默，生产 SQL 禁用，键集必须显式。
- USING 后合并列不归属单表作用域（表前缀引用报错）；ORM 生成的都是 ON，NATURAL 事故几乎来自手写。

## 复盘追问

- 报表从「有数据」变「0 行」，你没改任何代码，最可能是什么变了？（维表/事实表加了同名列，NATURAL JOIN 键集隐式扩大，排查方向：对比 join 结果的列交集是否变化；根治是禁 NATURAL 改显式键）
- USING 和 ON 你在什么场景选哪个，为什么不统一用 ON？（对账/审计要区分两表列用 ON；纯等值合并报表用 USING 省冗余，选择依据是「下游是否需要区分同名列」，统一用 ON 会牺牲可读性，统一用 USING 会在需要区分时翻车）
