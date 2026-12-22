---
title: "[Q7315] unittest.mock 打桩：隔离外部依赖的三招与调用契约断言"
date: 2026-11-25
categories: [Python工程化]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7315 · unittest.mock 打桩：隔离外部依赖的三招与调用契约断言

> 难度：★★★★☆（P6） | 标签：unittest.mock、Mock、patch、side_effect、调用契约、测试替身、副作用隔离

基线：标准库 unittest.mock 实测 Mock 替换、call_args 契约断言、side_effect 异常/序列注入与 patch 还原；全标准库实跑。

**问**：单测要测「退款逻辑」，但退款依赖外部支付网关，不可能真的打款。mock 打桩的标准三招是什么？「只断言返回值」和「断言调用契约」差在哪？side_effect 的两种用法（异常注入 / 序列返回）分别测什么？

**答**：

- **结论**：打桩三招：① **Mock 替换依赖**：被测对象构造时注入 Mock 网关，外部副作用（真实打款）零发生，返回值路径照测（实测：refund 流程完整跑通，网关只是被「记账」）；② **call_args 契约断言**：`assert_called_once_with("A001", 50)` 逐字核对「怎么调的」：调用次数、参数顺序、参数值全匹配。这是 mock 的核心价值：**测「行为」不只是测「返回值」**：退款金额传错 50→5，返回值还是 「refunded」，只有契约断言能抓住；③ **side_effect 注入**：两种形态：抛异常（`side_effect=TimeoutError(...)` 强制被测代码真实走异常路径，而异常路径恰是生产事故高发区）；序列返回（`side_effect=[False, True]` 测重试逻辑的第二次成功）。
- **取舍**：mock 的边界要守：**mock 只该挡在外部边界**（网络、DB、文件系统、时钟），不 mock 被测单元内部逻辑，mock 内部 = 测试在验证 mock 自己，一行真实代码都没跑到（过度 mock 的经典形态：`patch` 掉被测函数自己调用的内部方法，测试通过但功能已坏）。patch 的纪律：`patch("os.getenv")` 按 patch 上下文管理器/装饰器使用，退出自动还原（实测还原后 os.getenv 是原函数），手工 `setattr` 不还原会污染同进程后续测试（Q7276 测试顺序耦合的 mock 版）。什么不该 mock：纯函数、数据变换、确定性逻辑，直接真跑，mock 它们只会让测试变脆（重构重命名就断）。判定一句话：**mock 的对象 = 「你不想在测试里真实发生的事」，不是「你懒得构造的数据」**。
- **实战**：一次退款回归事故：重构退款函数时把 `charge_back(order_id, amount)` 的参数顺序传反（amount, order_id），单测全绿上线，3 笔退款按「金额 1001 元」打给了订单号字段。根因：测试只断言了返回值 `status == "refunded"`，没断言网关调用契约。修复链：网关类测试全部补 `assert_called_once_with` 契约断言；CI 加 mock 使用规范（禁止 patch 被测单元内部）；把「金额参数」改为关键字传参让传反在编译层不可能。规范沉淀：**外部依赖的测试必须断言「调用契约」（次数 + 参数），只断言返回值的 mock 测试等于没测传输层**。

```python
# Q7315 unittest.mock 打桩: 隔离外部依赖与副作用
import unittest
from unittest.mock import Mock, patch, call

# 被测代码: 依赖外部支付网关
class Refunder:
    def __init__(self, gateway):
        self.gateway = gateway

    def refund(self, order_id, amount):
        if amount <= 0:
            raise ValueError("amount must be positive")
        result = self.gateway.charge_back(order_id, amount)   # 外部副作用
        return {"order_id": order_id, "status": "refunded" if result else "failed"}

# [1] 真 gateway 不需要存在: Mock 桩替换外部依赖
mock_gw = Mock()
mock_gw.charge_back.return_value = True
r = Refunder(mock_gw).refund("A001", 50)
print(f"[1] 桩替换外部网关: {r}, 网关被调 {mock_gw.charge_back.call_count} 次")
assert r["status"] == "refunded" and mock_gw.charge_back.call_count == 1

# [2] 断言"怎么调的": 参数逐字核对 (不止调了, 还要调对)
mock_gw.charge_back.assert_called_once_with("A001", 50)
print(f"[2] 参数断言: {mock_gw.charge_back.call_args} — order_id/amount 逐字匹配")
assert mock_gw.charge_back.call_args == call("A001", 50)

# [3] 副作用模拟: 网关超时抛异常, 被测代码的异常路径被真实触达
mock_gw2 = Mock()
mock_gw2.charge_back.side_effect = TimeoutError("gateway timeout")
try:
    Refunder(mock_gw2).refund("A002", 30)
except TimeoutError as e:
    print(f"[3] side_effect 注入超时: 被测代码真实走异常路径 ({e})")
assert mock_gw2.charge_back.call_count == 1

# [4] 重试逻辑的序列行为: 第一次失败第二次成功 (return_value 序列)
mock_gw3 = Mock()
mock_gw3.charge_back.side_effect = [False, True]     # 依次返回
def refund_with_retry(gw, oid, amount, tries=3):
    for i in range(tries):
        if gw.charge_back(oid, amount):
            return f"ok after {i+1} tries"
    return "failed"
result = refund_with_retry(mock_gw3, "A003", 10)
print(f"[4] 序列桩: 第一次 False 第二次 True → '{result}', 共调 {mock_gw3.charge_back.call_count} 次")
assert result == "ok after 2 tries" and mock_gw3.charge_back.call_count == 2

# [5] patch 替换模块级依赖: 测试期间生效, 退出自动还原
import os
real_getenv = os.getenv
with patch("os.getenv", return_value="staging"):
    print(f"[5] patch os.getenv: env={os.getenv('APP_ENV')} — 测试期间可控")
assert os.getenv is real_getenv            # 退出 with 后还原
print(f"    还原后 os.getenv 是原函数: {os.getenv is real_getenv}")
print("    → 实测 打桩三招: Mock 换依赖 + call_args 断言调用契约 + side_effect 注入异常/序列; patch 自动还原")
```

**追问**：1) Mock 与 stub/fake/spy 的分类学差异，为什么工程上要分清？ Meszaros 分类：stub 只管「输入侧」（返回预置答案，不关心被怎么调）、spy 是「输出侧记录器」（记录调用供断言）、mock 是「输入+输出」（预置行为 + 期望调用，期望不满足即失败）、fake 是「轻量可用实现」（内存版 DB/网关）。工程含义：**state-based 测试用 fake/stub(断言最终状态)，interaction-based 测试用 mock/spy(断言交互过程)**。混用的代价：把所有东西都 mock 成「断言调用细节」会让测试与实现强耦合（重构内部调用顺序就断，测的是实现不是行为）；反之只断言状态会让「外部调用参数错误」漏网（退款事故）。健康配比：业务逻辑测试以状态断言为主，只有跨边界调用用契约断言。

2) patch 的 target 解析陷阱（patch 字符串路径写错为什么静默失败）？ `patch("mymodule.func")` 的工作方式是 import mymodule 后 setattr，如果被测代码是 `from mymodule import func` 拿到了本地引用，patch 的是 mymodule.func 而被测代码用的是本地绑定，**patch 不生效且不报错**（测试跑了真实函数）。解法三选一：① patch 使用点：`patch("mymodule.consumer.func")`（patch 被消费模块的名字绑定）；② 避免星号/直接导入可变依赖，改为依赖注入（构造器传入，mock 在构造层替换，本卡主例）；③ 用 `patch` 的 `create=False` 默认值校验属性存在（路径打错会 AttributeError 而不是静默）。这条是 mock 的第一坑，也是「依赖注入优于 patch」的主要论据：注入让替换点显式化。

## 背诵要点

- 打桩三招：Mock 替换外部依赖（副作用零发生）+ call_args 契约断言（次数与参数逐字核对，退款事故抓手）+ side_effect(异常注入走异常路径 / 序列返回测重试)。
- mock 只挡外部边界（网络/DB/时钟），mock 内部逻辑 = 测试验证 mock 自己；patch 用上下文管理器自动还原，手工 setattr 污染顺序耦合。
- patch 第一坑：被测代码 from-import 拿本地引用，patch 源模块静默失效，解法是 patch 使用点或依赖注入。

## 复盘追问

- 退款参数传反的单测为什么全绿？（测试只断言返回值不断言调用契约，mock 网关对参数不敏感；修复 = assert_called_once_with 逐字断言 + 关键参数关键字传参）
- 一个测试 mock 了十几个对象还能测出什么？（过度 mock：被测单元的真实代码路径几乎没跑，测试验证的是 mock 脚本本身；判定标准 = mock 只在外部边界，内部逻辑真跑，状态断言为主交互断言为辅）
