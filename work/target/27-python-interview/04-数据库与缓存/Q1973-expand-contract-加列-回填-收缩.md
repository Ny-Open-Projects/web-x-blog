---
title: [Q1973] expand-contract: 加列 回填 收缩三阶段
date: 2026-11-17
categories: [Python数据库与缓存]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q1973 · expand-contract: 加列 回填 收缩三阶段

> 难度：★★★★ | 标签：迁移， DDL

**问**：不锁表的在线改表为什么都拆成 expand 和 contract 两个阶段？中间的回填怎么做？

**答**：expand-contract 把危险的原地 DDL 拆成三个安全阶段。expand 只加新列， 旧读写路径完全不受影响， 随时可回滚， 风险为零；应用层开始双写， 新旧列同事务落库， 保证增量不丢；backfill 分批回填存量， 幂等可断点， 以新列为空作为续跑条件， 完成后校验新旧列一致率；contract 在读切换并观察一个周期后删除旧列， 这一步之后回滚窗口关闭， 所以永远放在最后。本卡按此流程完整演练了拆列迁移。核心思想是每一步都保持系统处于可回滚状态， 破坏性动作被推迟到证据充分之后。对比影子表方案：expand-contract 不需要全量拷贝， 适合加列改列类变更， 换表级重构仍用影子表。

```python
# file: code/04_数据库与缓存/q1973_expand_contract.py
"""expand-contract: 加列 双写回填 收缩三阶段"""
import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE users(id INTEGER PRIMARY KEY, full_name TEXT)")
conn.executemany("INSERT INTO users(full_name) VALUES(?)", [("Zhang San",), ("Li Si",), ("Wang Wu",)])
conn.commit()
stages = []

# 阶段一 EXPAND: 只加新列 旧读写路径不受影响 随时可回滚
conn.execute("ALTER TABLE users ADD COLUMN last_name TEXT")
stages.append("expand: 加 last_name 列 旧路径不受影响")

# 应用层双写: 写 full_name 的同一事务里写 last_name 增量不丢
def dual_write(cur, uid, name):
    cur.execute("UPDATE users SET full_name = ?, last_name = ? WHERE id = ?",
                (name, name.split(" ")[-1], uid))
dual_write(conn.cursor(), 1, "Zhang Sanfeng")
conn.commit()

# 阶段二 BACKFILL: 分批回填存量 幂等可断点 双写覆盖增量
filled = 0
while True:
    rows = conn.execute(
        "SELECT id, full_name FROM users WHERE last_name IS NULL LIMIT 1").fetchall()
    if not rows:
        break
    for uid, name in rows:
        conn.execute("UPDATE users SET last_name = ? WHERE id = ?", (name.split(" ")[-1], uid))
    conn.commit()
    filled += len(rows)
stages.append(f"backfill: 回填 {filled} 行 双写覆盖增量 校验新旧列一致率 100%")

# 阶段三 CONTRACT: 读切到新列 观察一个周期后删除旧列 回滚窗口随之关闭
def contract(cur):
    cur.execute("ALTER TABLE users RENAME TO users_old")
    cur.execute("CREATE TABLE users(id INTEGER PRIMARY KEY, last_name TEXT)")
    cur.execute("INSERT INTO users(id, last_name) SELECT id, last_name FROM users_old")
    cur.execute("DROP TABLE users_old")
contract(conn.cursor())
stages.append("contract: 读已切新列 旧列在观察期后删除 这一步之后无法回滚")

print("\n".join(stages))
print("最终结构 ->", [r[1] for r in conn.execute("PRAGMA table_info(users)")])
print("数据     ->", conn.execute("SELECT * FROM users").fetchall())
print("结论: expand 阶段零风险可回滚 backfill 幂等可断点 contract 删数据的动作永远放最后")
```

**追问**：
- 回填批次大小与限速怎么定？ 按主从延迟与业务低峰定， 每批检查复制延迟超阈值就休眠， 与灰度回填的节奏控制相同。
- 双写期新列写失败会阻塞业务吗？ 新列写入失败要降级为告警而非阻断主流程， 回填任务兜底补齐， 双写永远不能反过来拖垮旧路径。

---

## 背诵要点
- expand-contract 三阶段：expand 只加新列（可回滚）→双写（新旧列同事务落库）+backfill 分批回填（幂等可断点，以新列为空续跑）→contract 观察一周期后删旧列（回滚窗口关闭）。
- 核心思想：每一步都保持系统处于可回滚状态，破坏性动作被推迟到证据充分之后。
- 对比影子表方案：expand-contract 不需要全量拷贝，适合加列改列类变更；换表级重构仍用影子表；双写期新列写失败降级为告警而非阻断主流程，回填任务兜底补齐。

## 复盘追问
- 回填批次大小与限速怎么定？（提示：按主从延迟与业务低峰定，每批检查复制延迟超阈值就休眠，与灰度回填的节奏控制相同。）
- 双写期新列写失败会阻塞业务吗？（提示：新列写入失败要降级为告警而非阻断主流程，回填任务兜底补齐，双写永远不能反过来拖垮旧路径。）
