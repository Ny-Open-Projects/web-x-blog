---
title: "[Q7823] 写类工具的 dry-run 三段式：预览变更集、审查后再实跑"
date: 2026-11-25
categories: [PythonAgent与系统设计]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7823 · 写类工具的 dry-run 三段式：预览变更集、审查后再实跑

> 难度：★★★★☆（P6） | 标签：dry-run、变更预览、写类工具、影响面评估、批量拦截、同代码路径、Agent 安全

基线：模拟邮件工具实测 dry-run 零副作用预览、规则拦截、批量影响面审查与预览/实跑同路径；全标准库实跑。

**问**：Agent 的「发邮件」「删数据」这类写工具，怎么在真正执行前让风险可见？dry-run 预览应该返回什么？批量操作（一次发 500 封）怎么设门槛？为什么说「预览与实跑必须是同一条代码路径，只是一个开关」？

**答**：

- **结论**：写类工具的标准执行协议是**三段式**：① **dry-run 预览**：同一函数带 `dry_run=True` 开关，返回变更集（would 做什么、执行后状态如何），零副作用（实测预览后邮箱 0 封）；② **审查**：规则引擎或人工确认：预览结果过白名单/阈值校验（实测外部域名被拦截 blocked=True，实跑根本没发生；批量 500 封超阈值转人工 needs_human）；③ **实跑**：审查通过后以 `dry_run=False` 真正执行。核心纪律：**预览与实跑同代码路径**：dry-run 只是函数内的一个分支开关（校验、格式化、影响面计算全共享），不是两套独立实现；两套实现的预览必然与实跑漂移（预览说能跑、实跑报错，或预览没看见的副作用实跑发生了）。Q2991 人工确认工作流解决「谁批、批多久、拒绝回路」；本卡解决「批什么」，批的载体就是变更集。
- **取舍**：预览内容的设计粒度：粗预览（「将发送 1 封邮件」）够对话场景确认，细预览（收件人/主题/执行后状态快照）够审计与批量审查，按工具风险级别定粒度（删库级工具必须细到「将删除哪 37 行」，通知级工具粗预览即可）。批量门槛的设定逻辑：阈值不是拍脑袋而是「人工复核吞吐量」（审批人每分钟能看几条变更）与「爆炸半径」（500 封发错 = 500 人收到错误信息）的乘积；超阈值不是拒绝而是**降级为人工**（needs_human=True 转审批队列），把「不可自动执行」与「不可执行」区分开。还有逆向问题：dry-run 本身的成本（写类工具的 dry-run 要模拟执行，复杂工具的「模拟」可能有bug，预览出错的变更集比没有预览更危险），对策：模拟逻辑与实跑逻辑共享计算核心（只有最后的「落副作用」一步不同），并定期抽样对账「预览 vs 实跑结果一致率」。
- **实战**：一次 Agent 误发事故：客服 Agent 的「群发通知」工具被模型在错误会话状态下调用，向 2000 名用户发出内容错误的营销短信（发送前无预览无门槛）。修复链：写类工具框架统一三段式（dry-run → 规则/人工审查 → 实跑）；批量工具自动计算影响面，超 100 人转人工；预览变更集进审计日志（谁批的、批的什么，Q7819 审计三元组联动）；上线前抽样对账「预览 vs 实跑一致率」100%。规范沉淀：**Agent 框架层面强制写类工具走三段式，工具注册时声明副作用等级，写类无 dry-run 不予注册**。

```python
# Q7823 工具 dry-run 预览: 执行前返回变更集供确认
import json

class MailTool:
    """有副作用的工具: 支持 dry_run 返回变更集而不真正执行"""
    def __init__(self):
        self.mailbox = {}

    def send_mail(self, to, subject, dry_run=False):
        if dry_run:
            return {"dry_run": True, "would": {"to": to, "subject": subject},
                    "mailbox_size_after": len(self.mailbox) + 1}
        self.mailbox[to] = self.mailbox.get(to, 0) + 1
        return {"dry_run": False, "sent": True, "to": to}

def agent_send_mail(tool, to, subject, require_confirm=True):
    """Agent 执行写类工具的标准三段: dry-run → 确认 → 实跑"""
    preview = tool.send_mail(to, subject, dry_run=True)
    if require_confirm:
        # 模拟确认环节: preview 交给用户/规则引擎审查
        allowed = to.endswith("@corp.com")          # 规则: 只许发企业域
        if not allowed:
            return {"blocked": True, "preview": preview, "reason": "external domain"}
    final = tool.send_mail(to, subject, dry_run=False)
    return {"blocked": False, "preview": preview, "final": final}

tool = MailTool()

# [1] dry-run 零副作用: 预览不真发
preview = tool.send_mail("bob@corp.com", "hi", dry_run=True)
print(f"[1] dry-run: {preview}, 邮箱 {len(tool.mailbox)} 封 — 预览不产生副作用")
assert len(tool.mailbox) == 0

# [2] 三段执行: 预览通过 → 实跑, 副作用恰好一次
r = agent_send_mail(tool, "bob@corp.com", "review doc")
print(f"[2] 三段执行: sent={r['final']['sent']}, 邮箱 {len(tool.mailbox)} 封")
assert len(tool.mailbox) == 1

# [3] 预览拦下危险操作: 外部域名被确认环节拒绝, 实跑根本没发生
r = agent_send_mail(tool, "hacker@evil.com", "leak")
print(f"[3] 预览拦截: blocked={r['blocked']}, reason={r['reason']}, 邮箱 {len(tool.mailbox)} 封")
assert r["blocked"] and len(tool.mailbox) == 1

# [4] 批量危险操作: dry-run 先算影响面 (比如要发 500 封), 超阈值需人工
def bulk_mail(tool, recipients, subject):
    previews = [tool.send_mail(t, subject, dry_run=True) for t in recipients]
    n = len(previews)
    if n > 100:
        return {"needs_human": True, "impact": n}
    for t in recipients:
        tool.send_mail(t, subject, dry_run=False)
    return {"needs_human": False, "sent": n}

r = bulk_mail(tool, [f"u{i}@corp.com" for i in range(500)], "blast")
print(f"[4] 批量预览: impact={r['impact']} → needs_human={r['needs_human']} (真实邮箱 {len(tool.mailbox)} 封未变)")
assert r["needs_human"] and len(tool.mailbox) == 1

# [5] 预览与实跑必须同代码路径: dry-run 只是开关, 不是两套逻辑
preview2 = tool.send_mail("carol@corp.com", "hi", dry_run=True)
real2 = tool.send_mail("carol@corp.com", "hi", dry_run=False)
print(f"[5] 同路径预览/实跑: 预览 mailbox_size_after={preview2['mailbox_size_after']}, 实跑后 {len(tool.mailbox)} — 两套逻辑必漂移")
assert preview2["mailbox_size_after"] == len(tool.mailbox)
print("    → 实测 写类工具三段式: dry-run 出变更集 → 确认/规则审查 → 实跑; 预览与实跑同代码路径防漂移")
```

**追问**：1) 复杂工具的 dry-run「模拟执行」怎么保证预览的真实性？三层手段：① **共享计算核心**：工具实现拆成「validate → compute_changes → apply」，dry-run 走前两段，实跑三段全走，影响面计算是同一份代码，预览失真只剩「并发/环境状态」差异；② **预览快照带版本**：变更集记录计算时的环境状态（如当时的 mailbox 大小），实跑前校验状态未变（乐观锁语义，变了重新预览）；③ **抽样对账**：生产上定期抽样「先预览后实跑」的请求，比对预览变更集与实跑结果的一致率，一致率 < 100% 即告警修模拟逻辑。这三个手段共同把「预览的可信度」从「写工具的人自觉」变成「机制保证」，与 Q7318 数据修复 dry-run 的「逐条一致性自检」同构，两者可以互相借鉴。

2) 三段式与 HITL(人工确认)怎么衔接，确认等待期会话怎么处理？分工：三段式的第②段审查可以是规则引擎（毫秒级，自动过）也可以是人工（分钟-小时级），人工分支即 HITL。衔接细节：① **等待期挂起**：会话状态转为 awaiting_approval，Agent 主循环暂停但不销毁（Q7633 HITL 等待期资源占用成本，别占着 LLM 上下文与连接干等）；② **审批通过续跑**：从挂起点恢复（会话状态里存了 pending 的 dry-run 变更集，恢复后直接实跑该变更集，不重新决策，防止恢复后模型改主意产生新变更）；③ **拒绝/超时分支**：拒绝则回 Agent 循环告知用户原因，超时按 Q2991 升级策略（升级上级/自动放弃）。关键一致性约束：**审批通过时的实跑必须使用审批时的变更集**（计划重放语义，Q7318 同款），绝不允许「恢复后重新调工具」，那会绕过已批准的内容。

## 背诵要点

- 写类工具三段式：dry-run 出变更集（零副作用）→ 规则/人工审查（外部域拦截、批量超阈值转人工）→ 实跑；预览与实跑同代码路径（一个开关），两套实现必漂移。
- 影响面量化进预览（执行后状态快照）；批量门槛 = 复核吞吐 × 爆炸半径，超阈值降级人工而非拒绝；复杂工具预览可信度靠共享计算核心 + 抽样对账。
- 与 HITL 衔接：等待期挂起不占资源、恢复后按已批变更集重放（不重新决策）、拒绝/超时走升级分支。

## 复盘追问

- Agent 向 2000 用户误发短信，框架层面缺了什么？（写类工具无三段式（无预览无门槛）+ 批量无影响面审查；修复 = 框架强制 dry-run 注册 + 阈值转人工 + 变更集进审计）
- 为什么「预览说能跑、实跑报错」比没有预览更危险？（审查者基于预览做了信任决策，实跑结果与预览不符 = 审查机制失效且无感知，比「未审查的裸奔」多了虚假安全感；所以预览可信度必须机制化对账而非自觉保证）
