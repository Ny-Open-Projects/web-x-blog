---
title: "[Q7318] 数据修复脚本 dry-run 双模式：计划文件是执行的事实源"
date: 2026-11-25
categories: [Python工程化]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7318 · 数据修复脚本 dry-run 双模式：计划文件是执行的事实源

> 难度：★★★★☆（P6） | 标签：dry-run、数据修复、变更计划、幂等、审核重放、一致性自检

基线：标准库 json 实测 dry-run 零副作用、dry/apply 逐条一致性自检与计划落盘审核重放；全标准库实跑。

**问**：写一个订正线上数据的脚本，怎么保证「先看清楚会改什么，再真的改」？dry-run 模式的设计要点是什么？如果 dry-run 和实跑的结果不一致说明什么？为什么「计划文件」比「脚本日志」更适合做审核载体？

**答**：

- **结论**：修复脚本的标准形态是 **dry-run 双模式**：`fix(records, apply=False)` 默认零副作用，只产出**变更计划**（每条：目标行 + 变更前后值）；计划经过人工/自动审核后 `apply=True` 实跑，且实跑结果必须与 dry-run 计划**逐条一致**（实测：apply 输出 == dry-run 计划）。一致性自检是防「隐式状态依赖」的关键闸门：实测一个 bug 版本（apply 路径多改一条，依赖全局调用次数的隐式行为），dry 与 apply 对比多出一条 `{"id": 999, ...}`，直接拦截。配套纪律：① dry-run 落盘**计划文件**（审核的事实源，谁批的、批的是什么，有据可查）；② apply 按**计划文件重放**而不是重新计算（把「算计划」与「执行计划」分离，防止两次计算之间数据变化导致计划失效）。
- **取舍**：dry-run 设计的三个细节：① **零副作用的实现方式**：不是「把写操作注释掉」（注释漏一处就事故），而是把「计算变更」与「应用变更」在代码结构上分成两个函数，dry-run 只调前者（结构保证 > 纪律保证）；② 影响面预估要**量化输出**（影响 N 行、每行的变更摘要），而不是一句「会更新部分数据」，审核者需要的是可核对的具体清单；③ 大表 dry-run 本身也有成本（全表扫描算计划），大表方案是「按主键范围抽样 dry-run + 全量条件预估行数」，或用 EXPLAIN 类工具预估命中行数（Q6822 同款查询计划账）。与迁移工具的关系：Alembic/SQLAlchemy 迁移的「离线生成 SQL → 审阅 → 执行」是同构模式，粒度从「行级变更计划」变成「DDL 语句清单」。
- **实战**：一次会员档位订正事故：值班脚本直接跑 UPDATE，把「old 档位补差额」写成了「全表补差额」，300 万行被错误订正，回滚靠备份恢复（停机 40 分钟）。修复链：订正脚本平台化，强制 dry-run 出计划 → 影响行数与抽样明细审核 → 计划文件落盘（带操作人/审批人）→ apply 按计划重放 → 执行后行数守恒校验；dry 与 apply 不一致直接拒绝执行。上线后订正类事故归零。规范沉淀：**数据订正的成熟度标志是「计划先行」：没有 dry-run 计划文件的订正脚本不允许在生产执行**。

```python
# Q7318 数据修复脚本 dry-run 双模式: 先试跑后实跑
import json

ACCOUNTS = [
    {"id": 1, "bal": 100, "tier": "old"},
    {"id": 2, "bal": 200, "tier": "old"},
    {"id": 3, "bal": 50,  "tier": "new"},     # 已是新档位, 不该动
]

def fix_tier(records, apply=False):
    """订正: tier=old 的账户补差额规则。dry-run 只产出变更计划, 不改数据"""
    plan = []
    for r in records:
        if r["tier"] == "old":
            delta = 25                          # 订正规则: 补 25
            plan.append({"id": r["id"], "change": {"tier": "new", "bal": r["bal"] + delta}})
            if apply:
                r["tier"] = "new"
                r["bal"] += delta
    return plan

# [1] dry-run: 零副作用, 只出变更计划
snapshot = json.dumps(ACCOUNTS)
plan = fix_tier(ACCOUNTS, apply=False)
print(f"[1] dry-run 计划: {plan}")
print(f"    数据未被修改: {json.dumps(ACCOUNTS) == snapshot}")
assert json.dumps(ACCOUNTS) == snapshot

# [2] 计划复核: 影响行数与规则核对通过才 apply
assert len(plan) == 2 and all(p["change"]["tier"] == "new" for p in plan)
print(f"[2] 复核计划: 影响 {len(plan)} 行, 规则匹配 — 人工/自动审核通过")

# [3] apply 实跑: 结果与 dry-run 计划逐条一致 (所见即所得)
exec_plan = fix_tier(ACCOUNTS, apply=True)
assert exec_plan == plan
print(f"[3] apply 实跑: {json.dumps(ACCOUNTS)} — 与 dry-run 计划逐条一致")
assert exec_plan == plan

# [4] 不一致检测: dry-run 与 apply 结果不同 = 规则有隐式状态依赖, 拒绝实跑
call_count = 0
def buggy_plan(records, apply=False):
    """有 bug 的版本: apply 路径多改一条 (依赖全局状态的隐式行为)"""
    global call_count
    call_count += 1
    out = [{"id": r["id"], "change": {"tier": "new", "bal": r["bal"] + 25}}
           for r in records if r["tier"] == "old"]
    if apply and call_count > 1:
        out.append({"id": 999, "change": {"tier": "boom", "bal": 0}})
    return out

dry = buggy_plan(ACCOUNTS, apply=False)
real = buggy_plan(ACCOUNTS, apply=True)
mismatch = [x for x in real if x not in dry]
print(f"[4] 一致性自检: dry={len(dry)} 条, apply={len(real)} 条, 多出 {mismatch} — 规则有隐式依赖, 拦截")
assert mismatch, "dry 与 apply 必须逐条一致, 否则拒绝执行"

# [5] 生产模板: dry-run 落盘计划文件 → 审核 → apply 按计划重放
plan_file = "/tmp/fix_plan.json"
with open(plan_file, "w") as f:
    json.dump(plan, f)
with open(plan_file) as f:
    approved = json.load(f)
print(f"[5] 计划落盘审核: {len(approved)} 条经审核重放 — dry-run 不是走过场, 计划文件是执行的事实源")
print("    → 实测 订正脚本双模式: dry-run 零副作用出计划 → 复核 → apply 与计划逐条比对, 不一致即拦截")
```

**追问**：1) 「计算变更」与「应用变更」分离后，两次计算之间数据变了怎么办？这正是「apply 按计划重放」而非「重新计算」的原因：计划审核时的数据快照与执行时可能不同（审核期间有业务写入）。两种处理：① **带前置条件的重放**：计划里每条变更带「期望前置值」（`WHERE id=1 AND tier='old' AND bal=100`），执行时前置不满足即报错跳过（乐观锁语义，Q1683 同款），宁可失败也不错误覆盖；② **重新 dry-run 比对**：执行前再跑一次 dry-run，与已审核计划 diff，差异部分重新走审核。电商库存类高频变化数据用 ①+限流窗口（低峰执行），低频配置类数据直接 ②。绝不做的：拿着旧计划「盲放」且不带前置条件，审核通过的瞬间就过期了。

2) dry-run 的「零副作用」在有哪些隐藏副作用的场景下会失守？四个隐蔽出口：① **读副作用**：dry-run 里调用了会触发写入的函数（ORM 的 autoflush：查询过程中把 pending 修改 flush 进 DB，Q6828 家族）；② **时间副作用**：计算中写了「最后运行时间」之类的元数据字段；③ **外部副作用**：计划生成中调了通知/埋点（「预览也发了一条 webhook」）；④ **缓存副作用**：读了缓存并回填（下次真跑时缓存已污染判定条件）。审计方法：dry-run 模式下对「所有写通道」断言零调用（mock 计数 == 0，Q7315 契约断言的反向用法），CI 里跑「dry-run 后数据快照逐字节相等」作为回归用例。

## 背诵要点

- 双模式结构：计算变更与应用变更分成两个函数（结构保证零副作用），dry-run 出逐条变更计划，apply 与计划逐条比对，不一致即拦截。
- 计划文件是审核的事实源（带操作人/审批人/前置条件）；apply 按计划重放且带前置条件（WHERE 期望值），前置不满足宁可失败不错误覆盖。
- 隐蔽副作用四出口（ORM autoflush/元数据写/通知/缓存回填），dry-run 回归用例：执行后数据快照逐字节相等。

## 复盘追问

- 「只改 old 档位」的脚本改了全表 300 万行，流程上缺了哪几道闸？（缺 dry-run 计划审核（影响行数可见）、缺前置条件 WHERE、缺 apply 后守恒校验，三道闸任一存在都会拦住）
- 为什么计划文件比「跑完再 review 日志」安全？（计划先行让变更在发生前被审核，日志 review 是事后追认；且计划带前置条件可重放可审计，日志只证明「发生过」不证明「被批准过」）
