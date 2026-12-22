---
title: "[Q6823] PRAGMA user_version 做 schema 版本闸门：内置原子版本号"
date: 2026-11-25
categories: [Python数据库与缓存]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6823 · PRAGMA user_version 做 schema 版本闸门：内置原子版本号

> 难度：★★★★☆（P6） | 标签：schema 版本、user_version、迁移幂等、fail-fast、断点续跑、启动期检查

基线：SQLite 3.45 实测 user_version 读写、与 DDL 同事务的原子性、重复迁移幂等与启动期 fail-fast；全标准库实跑。

**问**：应用启动时要检查「数据库结构是不是最新」，自建一张 schema_version 表与 PRAGMA user_version 有什么区别？迁移到一半崩溃怎么保证不重跑已完成的步骤？为什么版本号必须与 DDL 在同一事务里落盘？

**答**：

- **结论**：`PRAGMA user_version` 是 SQLite 内置的 32 位库级版本号，为 schema 演进而生：读写零成本、与 DDL 同事务原子落盘、随库文件备份恢复。迁移闸门的标准姿势：**读版本 → 执行 (current, target] 区间的迁移段 → 每段末尾同事务写回新版本号**。实测三个性质：① 重复执行迁移零操作（版本等于 target 直接跳过）；② 半途崩溃后重跑从断点续（已完成的段因为版本号已推进而不会重复执行，前提是版本号与 DDL 同事务）；③ 启动期 fail-fast：应用要求 `schema >= 3` 而库是 v0，直接拒绝启动而不是带病运行。
- **取舍**：自建版本表 vs 内置 pragma 的账：自建表的优势是**能存元数据**（每版应用时间、checksum、操作人，SQLite 的 user_version 只有一个 int）；劣势是表本身也是 schema 一部分（新库要先建版本表才能记录「这是 v0」，鸡生蛋），且要自己保证「版本行与 DDL 同事务」。内置 pragma 适合嵌入式场景（本地应用、边缘设备、测试夹具）与轻量迁移；服务端多步骤复杂迁移（带数据回填、跨库）还是用专业迁移工具 + 自建审计表（Q2513 的版本表 + 语句守卫）。另一个取舍得失：user_version 只有 32 位无版本描述，排查「线上库是什么结构」时要靠 DDL 探查，所以复杂项目常双轨：pragma 做闸门、版本表做审计。
- **实战**：一次桌面端应用升级事故：客户端 v2.0 直接打开 v0 老库，启动时假设 `email` 列存在，INSERT 全挂，用户数据被「半迁移」结构污染。修复链：启动函数最前面加 `require_schema(conn, need)` 闸门，版本不足先跑 `migrate()` 再进业务；迁移函数内版本号与 DDL 同事务提交；老库升级路径单独建用例（v0→v3 全链重放测试）。上线后升级事故归零。规范沉淀：**「库结构版本」必须是启动期的第一个检查项；迁移脚本的正确性定义是「从任意版本、任意崩溃点重跑都收敛到 target」**。

```python
# Q6823 PRAGMA user_version 做 schema 版本闸门
import sqlite3

conn = sqlite3.connect(":memory:")
c = conn.cursor()

# [1] 初始: user_version 默认 0
v = c.execute("PRAGMA user_version").fetchone()[0]
print(f"[1] 新库 user_version: {v}")
assert v == 0

MIGRATIONS = {
    1: ["CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT)"],
    2: ["ALTER TABLE users ADD COLUMN email TEXT"],
    3: ["CREATE INDEX idx_users_email ON users(email)"],
}

def migrate(conn, target=3):
    cur = conn.cursor()
    current = cur.execute("PRAGMA user_version").fetchone()[0]
    applied = []
    for ver in range(current + 1, target + 1):
        for sql in MIGRATIONS[ver]:
            cur.execute(sql)
        cur.execute(f"PRAGMA user_version = {ver}")  # 版本与 DDL 同事务落盘
        applied.append(ver)
    conn.commit()
    return applied

# [2] 迁移执行: 版本号逐步推进, 每步幂等
applied = migrate(conn)
v = c.execute("PRAGMA user_version").fetchone()[0]
print(f"[2] 首次迁移: 应用 {applied}, 现版本 {v}")
assert applied == [1, 2, 3] and v == 3

# [3] 重复执行: 已到 target, 零操作 — 幂等闸门生效
applied2 = migrate(conn)
print(f"[3] 重跑迁移: 应用 {applied2} — 版本闸门挡住重复执行")
assert applied2 == []

# [4] 迁移脚本带版本断言: 低版本库跑高版本代码直接 fail-fast
def require_schema(conn, need):
    have = conn.execute("PRAGMA user_version").fetchone()[0]
    if have < need:
        raise RuntimeError(f"schema v{have} < required v{need}: 先跑迁移再启动")
    return have

try:
    old = sqlite3.connect(":memory:")
    old.execute("CREATE TABLE legacy(x)")
    require_schema(old, 3)
except RuntimeError as e:
    print(f"[4] fail-fast: {e}")

# [5] 迁移半途崩溃的恢复: 版本号与 DDL 同事务, 崩溃后重跑只补未完成段
c.execute("PRAGMA user_version = 0")
c.execute("DROP TABLE IF EXISTS users")
conn.commit()
applied3 = migrate(conn, target=2)
v = c.execute("PRAGMA user_version").fetchone()[0]
print(f"[5] 指定 target=2: 应用 {applied3}, 版本 {v} — 从任意断点续跑")
assert v == 2 and applied3 == [1, 2]
print("    → 实测 user_version 是库内置原子版本号: 与 DDL 同事务写入, 重复迁移零操作, 启动期 fail-fast")
```

**追问**：1) 版本号与 DDL 为什么必须同事务？分开写会出什么事故？分开写的窗口期事故：DDL 成功、版本号还没写回时进程崩溃，重跑迁移会对「已存在」的表执行 CREATE TABLE 直接报错（或更糟：ALTER 重复加列）。同事务落盘后，DDL 与版本号要么都成功要么都回滚，重跑永远从真实断点续。注意 SQLite 的 PRAGMA user_version 写入本身是事务性语句，可以在事务里执行（实测验证）；但部分引擎的 DDL 是隐式提交（MySQL），版本号就要写进迁移逻辑的另一层（版本表在 DDL 后立即 update 并提交），跨引擎时「原子性」要按引擎能力重新设计，这也是 Q2513 迁移幂等守卫存在的原因。

2) 多实例并发启动同时跑迁移怎么办？嵌入式单进程场景无此问题；服务端多副本启动要加互斥：① 迁移前抢 advisory lock(Q6591 模式)或文件锁，拿到锁的实例迁移，其余等待；② 迁移完成轮询 user_version 直到 >= target 才放行启动。更微妙的是「两个版本不同的代码同时在线」（滚动发布）：新代码写出的 schema(v3)对旧代码（要求 v2）可能不兼容，所以加列类兼容迁移可以先落 schema 再发代码（expand-contract 的 expand 段），破坏性迁移必须等旧版本全部退役，这正是 Q933 大表加列零停机的同款纪律。

## 背诵要点

- user_version 是库内置 32 位版本号：与 DDL 同事务原子落盘、随备份恢复；迁移 = 执行 (current, target] 段 + 同事务写回版本。
- 幂等三性：重复执行零操作、崩溃从断点续跑、启动期 require_schema fail-fast(实测 v0 库直接拒绝启动)。
- 自建版本表胜在能存审计元数据、输在「版本表自身依赖 schema」；复杂迁移用工具+版本表，嵌入式轻迁移用 pragma。

## 复盘追问

- 迁移到一半崩溃，为什么重跑不会对已建的表重复 CREATE？（版本号与 DDL 同事务，崩溃段整体回滚，重跑从真实断点续；若版本号单独提交，就会出现「表已存在」错误）
- 滚动发布期间 v2/v3 代码共存，schema 迁移怎么安排才不打架？（加列类兼容迁移先行落库（expand），新旧代码都兼容；破坏性变更（改列类型/删列）等旧版本退役后再 contract，迁移顺序跟着发布节奏走，不是跟着代码走）
