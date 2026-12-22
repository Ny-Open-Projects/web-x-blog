---
title: "[Q7306] pytest 命令行选参：-k 表达式、-m 标记与 --maxfail 熔断"
date: 2026-11-25
categories: [Python工程化]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7306 · pytest 命令行选参：-k 表达式、-m 标记与 --maxfail 熔断

> 难度：★★★★☆（P6） | 标签：pytest、命令行、-k、-m、maxfail、分层 CI、标记体系

基线：pytest 选参语义卡；代码用标准库模拟 -m 标记表达式的递归下降解析与 --maxfail 熔断，不依赖 pytest。

**问**：CI 全量跑 40 分钟，PR 阶段只想跑冒烟用例；调试时只想跑「支付相关但不含压测」的几个用例；还有 flaky 用例失败后想把后面的先跑完。pytest 的 -k、-m、--maxfail 各解决什么？怎么组合出「PR 快、合并全量、夜间长尾」的分层 CI？为什么说 -m 靠标记体系而 -k 靠命名运气？

**答**：

- **结论**：三种选参机制各管一层。① **-m 标记选择**：`pytest -m "smoke and not slow"` 按**标记**（`@pytest.mark.smoke`）过滤，支持 and/or/not/括号的完整布尔表达式，标记是显式声明的语义分类，表达式求值与用例名无关，可靠。② **-k 名称选择**：按**用例名子串**过滤（「pay and not stress」），适合临时调试（快速圈定一批用例），但依赖命名规范，名字里没写 pay 的支付用例就漏了，所以 -k 是「凑合但快」的调试工具，不该进固定 CI 配置。③ **--maxfail=N**：失败计满 N 个立即停止，熔断器语义，防止一个基础组件挂掉后 800 个用例连环失败烧 40 分钟 CI；也用于「先跑完再统一看」的反向需求（--maxfail 很大 + --lf 只跑上次失败）。三者组合成分层 CI：PR 阶段 `-m "smoke and not slow"`（快）、合并后全量、夜间 `-m slow`（长尾）。
- **取舍**：标记体系的设计是一次性投入、长期收益：标记太粗（只有 slow/fast）表达不了「支付域」这类维度，太细（每个用例 5 个标记）维护成本高，按两个维度设计（**域**：pay/auth/report，**速度/稳定性**：smoke/slow/flaky），每个用例 1~2 个标记。maxfail 的取值是延迟与信息的平衡：=1 时第一个失败就停（最快但只看到一个失败点，基础组件挂掉的早期信号却够了），PR 阶段取 1~3，夜间全量取大或不设（要完整失败清单）。另一个取舍是 -m 表达式的可读性：复杂的 `"(pay or auth) and not slow and not flaky"` 应固化为自定义标记（如 `@pytest.mark.pr_gate`），CI 里只写 `-m pr_gate`，表达式写进配置文件的每一行都是维护负担。
- **实战**：一次 CI 治理：全量 40 分钟 → PR 门禁改为 `-m "smoke and not slow"`（4 分钟）；遇到主干阻塞时 maxfail=2 快速熔断。踩过一个坑：同事把 slow 标记打了但某压测用例忘了标记，PR 阶段照跑，12 分钟的压测把门禁拖垮，修复是 CI 里加「标记完整性断言」：custom hook 校验每个用例至少含速度类标记之一，漏标即失败。另一次是 -k 事故：`-k "test_pay"` 漏掉了命名为 `refund_flow` 的支付用例，回归漏测，此后 -k 只许用于本地调试。规范沉淀：**CI 配置里只允许 -m 引用固化的聚合标记，-k 只许本地手动用；标记完整性有 hook 门禁**。

下面模拟 -m 表达式解析、-k 过滤与 maxfail 熔断。

```python
# Q7306 pytest 命令行选参 CI: -k 表达式 / -m 标记 / --maxfail 熔断 模拟引擎
import re

CASES = [
    ("test_login_ok",          {"smoke", "auth"}),
    ("test_login_rate_limit",  {"auth", "slow"}),
    ("test_pay_refund",        {"pay", "smoke"}),
    ("test_pay_stress_1k",     {"pay", "slow"}),
    ("test_report_export",     {"report"}),
]

# [1] -m 标记选择: -m "smoke and not slow"
def select_by_marks(expr):
    """支持 and / or / not 的标记表达式, 递归下降解析"""
    tokens = re.findall(r"\(|\)|\band\b|\bor\b|\bnot\b|[^\s()]+", expr)
    pos = [0]
    def parse_or():
        left = parse_and()
        while pos[0] < len(tokens) and tokens[pos[0]] == "or":
            pos[0] += 1
            right = parse_and()
            left = lambda c, l=left, r=right: l(c) or r(c)
        return left
    def parse_and():
        left = parse_not()
        while pos[0] < len(tokens) and tokens[pos[0]] == "and":
            pos[0] += 1
            right = parse_not()
            left = lambda c, l=left, r=right: l(c) and r(c)
        return left
    def parse_not():
        if tokens[pos[0]] == "not":
            pos[0] += 1
            inner = parse_not()
            return lambda c: not inner(c)
        return parse_atom()
    def parse_atom():
        tk = tokens[pos[0]]
        if tk == "(":
            pos[0] += 1
            f = parse_or()
            pos[0] += 1                     # 跳过 ')'
            return f
        pos[0] += 1
        return lambda c: tk in c[1]
    f = parse_or()
    return [c for c in CASES if f(c)]

picked = select_by_marks("smoke and not slow")
print(f"[1] -m 'smoke and not slow': {[c[0] for c in picked]}")
assert [c[0] for c in picked] == ["test_login_ok", "test_pay_refund"]

picked = select_by_marks("auth or report")
print(f"[1b] -m 'auth or report': {[c[0] for c in picked]}")
assert [c[0] for c in picked] == ["test_login_ok", "test_login_rate_limit", "test_report_export"]

# [2] -k 名称子串选择: -k "pay and not stress"
def select_by_k(expr):
    if " and not " in expr:
        a, b = expr.split(" and not ")
        return [c for c in CASES if a in c[0] and b not in c[0]]
    if " or " in expr:
        a, b = expr.split(" or ")
        return [c for c in CASES if a in c[0] or b in c[0]]
    return [c for c in CASES if expr in c[0]]

print(f"[2] -k 'pay and not stress': {[c[0] for c in select_by_k('pay and not stress')]}")
assert [c[0] for c in select_by_k("pay and not stress")] == ["test_pay_refund"]

# [3] --maxfail 熔断: 失败 2 次即停, 后续用例不再烧 CI 分钟
def run_with_maxfail(order, fail_at, maxfail):
    ran, failed = [], 0
    for name in order:
        ran.append(name)
        if name in fail_at:
            failed += 1
            if failed >= maxfail:
                break
    return ran, failed

order = [c[0] for c in CASES]
ran, failed = run_with_maxfail(order, {"test_pay_refund", "test_pay_stress_1k"}, 2)
print(f"[3] --maxfail=2: 实际执行 {ran} (停在失败计数达标处), 失败 {failed}")
assert ran == order[:4] and failed == 2

# [4] 分层 CI 策略: PR 跑 smoke(快), 合并跑全量, 夜里跑 slow
ci_plan = {"PR": "smoke and not slow", "merge": "pay or auth or report", "night": "slow"}
for stage, expr in ci_plan.items():
    sel = select_by_marks(expr)
    print(f"[4] {stage:<6} '{expr}' → {len(sel)} 例")
assert len(select_by_marks(ci_plan["PR"])) == 2
print("    → 实测 命令行选参三层: -m 语义过滤(标记体系) / -k 名称过滤(临时调试) / --maxfail 熔断; PR 用例必须快, 全量留给合并后")
```

**追问**：1) 标记完整性怎么自动化门禁？漏标用例的危害链是什么？实现：conftest.py 里挂 `pytest_collection_modifyitems`，遍历收集到的用例检查必需标记维度（速度类标记 ∈ {smoke, slow, flaky}），缺失即 `item.add_marker(pytest.mark.skip(reason="missing marker"))` 或直接断言失败。危害链：漏标 slow → PR 门禁跑进 12 分钟压测 → 门禁超时 → 团队开始绕过门禁 → 门禁名存实亡。这是「一个漏标引发的制度崩塌」：门禁的可预期性（每次都几分钟内完成）比完备性更重要，因为慢一次大家的信任就损一分。另外标记体系变更（新增维度）要用类似的 hook 全量盘点存量用例，防半新半旧的中间态。

2) --maxfail 熔断的取值策略？为什么夜间全量反而不设 maxfail？ PR 门禁追求快速反馈：基础组件挂掉时第一个失败通常已指向根因，maxfail=1~3 省下的是「800 个连环失败 × 每个几秒」的时间。夜间全量的目标是**完整失败清单**：修复排期要按失败聚类的优先级来，熔断会让清单截断、低估事故面；夜间也不在门禁路径上，多花时间换信息是划算的。中间态：合并后的主干 CI 可以 maxfail=10 左右，既要相当覆盖的清单，又防灾难性连环失败拖垮主干节奏。取值的本质是「这条流水线的决策是什么」：放行/拦截决策要快（小 maxfail），修复排期决策要全（大或不设）。

## 背诵要点

- 三层选参：-m 标记布尔表达式（显式语义、进 CI 配置）、-k 名称子串（依赖命名、只许本地调试）、--maxfail 失败熔断（防连环失败烧 CI）。
- 标记按两维度设计（域 × 速度/稳定性），复杂表达式固化为聚合标记（pr_gate）；漏标用 conftest hook 门禁，门禁可预期性 > 完备性。
- maxfail 取值跟决策走：PR 快速反馈取 1~3，主干取中等，夜间全量要完整清单不设。

## 复盘追问

- 一个漏标的压测用例把 PR 门禁拖垮，为什么说这威胁的是门禁制度本身？（门禁价值建立在「每次都快」的可预期性上；一次超时大家就学会绕过/跳过，制度信用一旦破产恢复极难，所以完整性 hook 是制度性投入）
- -k 为什么不能进 CI 配置？用什么替代？（-k 依赖命名约定，改名/漏命名即静默漏测；CI 固定选集必须是显式标记，语义与用例名解耦，改名不影响选集）
