---
title: "[Q615] 并发代码评审清单：AST 写一个并发 linter"
date: 2026-11-17
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q615 · 并发代码评审清单：AST 写一个并发 linter

> 难度：★★★★ | 标签：code review, AST, 静态检查

**问**：review 并发代码时你按什么清单看？能不能把部分检查自动化？

**答**：人工清单：锁的粒度与临界区是否完整（check-then-act 有没有被切开）、锁顺序是否全局一致、await/sleep 是否混入错误位置、异常路径上锁是否释放、共享可变状态的归属是否清晰。可自动化部分用 AST 检查：async 函数里出现 time.sleep、acquire 与 release 不配对、裸 except 吞掉 CancelledError 等，做成 CI linter 拦截在合并前。自动检查的价值不是替代审查，而是把「低级但高危」的模式挡在人工审查之前，让审查聚焦协议设计。

```python
# file: code/02_并发与网络工程/q615_concurrency_lint.py
import ast

SAMPLE = '''
import asyncio
import threading
import time

lock = threading.Lock()

async def bad_sleep():
    time.sleep(1)          # L1: async 内阻塞
    async with lock:       # L2: asyncio.Lock 与 threading.Lock 混用 (示例简化)
        pass

def unbalanced():
    lock.acquire()
    if True:
        return             # L3: acquire 后无 release
    lock.release()

def lock_pair():
    lock.acquire()
    try:
        pass
    finally:
        lock.release()
'''


def is_call(node, attr: str) -> bool:
    return (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute)
            and node.func.attr == attr)


def inside_try(func, stmt) -> bool:
    """stmt 是否落在某个 try 块的行号范围内(近似「有 finally 保护」)."""
    return any(isinstance(n, ast.Try) and n.lineno <= stmt.lineno <= n.end_lineno
               for n in ast.walk(func))


def thread_lock_names(tree) -> set:
    """从 threading.Lock()/RLock() 的赋值里认出线程锁变量名(启发式)."""
    names = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Assign) and isinstance(node.value, ast.Call):
            callee = ast.unparse(node.value.func)
            if callee in ("threading.Lock", "threading.RLock", "Lock", "RLock"):
                names.update(t.id for t in node.targets if isinstance(t, ast.Name))
    return names


def lint(source: str) -> list[str]:
    issues: list[str] = []
    tree = ast.parse(source)
    locks = thread_lock_names(tree)
    for node in ast.walk(tree):
        if isinstance(node, ast.AsyncFunctionDef):
            for sub in ast.walk(node):
                if isinstance(sub, ast.Call) and ast.unparse(sub.func) == "time.sleep":
                    issues.append(
                        f"第 {sub.lineno} 行: async 函数 {node.name} 内调用 time.sleep 会阻塞事件循环, 应改用 await asyncio.sleep")
                if isinstance(sub, ast.AsyncWith):
                    for item in sub.items:
                        if isinstance(item.context_expr, ast.Name) and item.context_expr.id in locks:
                            issues.append(
                                f"第 {sub.lineno} 行: async 函数 {node.name} 对线程锁 {item.context_expr.id} 用 async with, 线程锁不支持异步上下文管理器协议")
        if isinstance(node, ast.FunctionDef):
            releases = [n.lineno for n in ast.walk(node) if is_call(n, "release")]
            exits = [n for n in ast.walk(node) if isinstance(n, (ast.Return, ast.Raise))]
            for acq in (n for n in ast.walk(node) if is_call(n, "acquire")):
                next_release = min((r for r in releases if r > acq.lineno), default=None)
                for exit_at in exits:
                    if (acq.lineno < exit_at.lineno
                            and (next_release is None or exit_at.lineno < next_release)
                            and not inside_try(node, exit_at)):
                        issues.append(
                            f"第 {exit_at.lineno} 行: 函数 {node.name} 在 acquire 之后、release 之前直接退出, 这条路径不会释放锁")
                        break
    return issues


if __name__ == "__main__":
    issues = lint(SAMPLE)
    for msg in issues:
        print("[lint]", msg)
    assert len(issues) == 3, "示例里的 L1/L2/L3 三处问题都应被查出来"
    print("人工清单补充项: 锁顺序 / 临界区完整性 / CancelledError 不得吞掉")
```

**追问**：1) 为什么「裸 except 吞 CancelledError」值得进 linter?async 任务里 `except Exception` 捕不到 CancelledError(它继承 BaseException)是对的，但 `except BaseException` 或裸 except 会吞取消，任务杀不死，这类模式静态可查，危害极大。2) 并发 linter 的检查面？裸 except、time.sleep in async def、create_task 不持引用（启发式）、锁内 await、阻塞调用进循环；AST 检查的边界：跨文件调用链查不到，靠约定+评审。3) 规则的落地？ruff 自定义规则或项目 lint(Q511);每条规则给修复建议；误报高的降为 warning。4) 生产陷阱？linter 只匹配 time.sleep 这一种写法，会漏 from-import 别名与间接引用；规则太严被绕过；静态检查替代不了压测(Q608)。

## 背诵要点

- 人工清单五项：锁的粒度与临界区完整性（check-then-act 有没有被切开）、锁顺序全局一致、await/sleep 是否混入错误位置、异常路径上锁是否释放（try/finally）、共享可变状态归属清晰。
- AST 高危：time.sleep、acquire/release 无 try/finally、裸 except 吞 CancelledError、锁内 await、create_task 无引用。
- 自动检查的价值不是替代审查而是挡在人工之前，让审查聚焦协议设计；AST 边界：跨文件调用链查不到。

## 复盘追问

- linter 为什么查不到 from-import 别名的 time.sleep？（AST 层看到的名字可能是别名或间接引用；工程上结合 ruff 规则与导入分析，误报高的降为 warning）
- 静态检查能不能替代压测？（不能：竞态是运行时时序问题，linter 只挡静态模式，二者互补）
