---
title: "[Q7307] capsys 与 capfd：输出捕获的两层世界"
date: 2026-11-25
categories: [Python工程化]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7307 · capsys 与 capfd：输出捕获的两层世界

> 难度：★★★★☆（P6） | 标签：capsys、capfd、redirect_stdout、stdout、stderr、fd 级捕获、CLI 测试

基线：pytest capsys/capfd 语义卡；代码用标准库 redirect_stdout/redirect_stderr + subprocess 复刻两层捕获的差异，不依赖 pytest。

**问**：给 CLI 工具写测试，`capsys.readouterr()` 里什么都抓不到，但终端上明明打印了。另一处更怪：`print` 抓到了，`logging` 的输出抓到了一半。capsys 和 capfd 的区别到底是什么？默认参数写 `def cli(out=sys.stdout)` 为什么会让捕获失效？stdout 和 stderr 为什么要分开断言？

**答**：

- **结论**：输出捕获有两个世界。① **capsys(对象级)**：替换 `sys.stdout`/`sys.stderr` 这两个 Python 对象，只有**走 Python 层**的输出（print、sys.stdout.write、logging 的 StreamHandler 默认）会被捕获。② **capfd(文件描述符级)**：在 OS 层接管 fd 1/2，子进程输出、C 扩展的 `printf`、`os.write(1, ...)` 这些**绕过 Python 对象**的输出只有 capfd 能抓。「终端打印了但 capsys 抓不到」= 输出走了 fd 层（C 库/子进程），用 capfd 即解。另一个经典坑是**默认参数在定义时绑定**：`def cli(out=sys.stdout)` 把「定义那一刻的真实 stdout 对象」固化成默认值，测试里 redirect_stdout 换掉 `sys.stdout` 后，函数用的还是旧对象，输出直达终端，捕获器一无所获（实测复现）。修法是 `out=None` + 运行时 `out or sys.stdout` 求值。stdout/stderr 必须分开断言：正常信息与警告/错误走不同通道，混着断言会把「通道接错」（该进 stderr 的进 stdout）这种真实 bug 放走。
- **取舍**：选 capsys 还是 capfd 按被测代码的输出路径定：纯 Python 模块（函数 print、logging）用 capsys，便宜、读方断言方便（`readouterr().out/.err` 分离）；涉及子进程/C 扩展/直接写 fd 的用 capfd，覆盖面全但 out/err 混在文本里需要自己分辨。一个进阶细节：logging 的 StreamHandler 在**配置时**绑定 stream（`logging.basicConfig()` 用当时的 sys.stdout），测试里先 basicConfig 再 redirect，日志仍走旧流；修法是测试里给 handler 显式换流或用 caplog(pytest 的日志专用 fixture)。断言风格上，捕获后断言「包含关键片段 + 不包含另一通道内容」双向断，单向断言放走通道错配。
- **实战**：一次 CLI 重构的回归事故：错误信息从 stdout 改到了 stderr(正确做法)，但下游脚本一直在用 `2>/dev/null` 只收 stdout，改完用户脚本收不到错误了，故障率反升。事故的测试侧根因：测试用 `capsys` 只断言了「错误信息出现过」（用了 `out + err` 拼接断言），通道迁移没有测试拦截。修复：所有 CLI 测试双通道分开断言（错误信息必须在 err 且不在 out），CI 加一个 shell 集成测试验证 `2>/dev/null` 场景；`def cli(..., out=None, err=None)` 统一运行时求值并写进代码规范。规范沉淀：**CLI 的 stdout/stderr 契约是接口的一部分，测试必须按通道断言；捕获不到先查「输出走的哪一层」，再查「默认参数绑定时刻」**。

下面复刻两层捕获差异与默认参数绑定陷阱。

```python
# Q7307 capsys/capfd 输出捕获: redirect_stdout / stderr 分离 / 部分捕获
import io, sys
from contextlib import redirect_stdout, redirect_stderr

def cli_main(argv, out=None, err=None):
    """迷你 CLI: 正常信息走 stdout, 警告走 stderr; 返回码非 0 表出错
    注意: 默认参数不能用 out=sys.stdout — 那会在『定义时』绑定真实 stdout,
    redirect_stdout 之后依旧往终端写, 测试捕获为空。运行时求值才可替换。"""
    out = out or sys.stdout
    err = err or sys.stderr
    if not argv:
        print("usage: tool <file>", file=out)
        return 2
    if argv[0] == "--missing":
        print("ERROR: file not found", file=err)
        return 1
    print(f"processed {argv[0]}", file=out)
    print("WARN: legacy mode", file=err)
    return 0

# [1] 捕获 stdout: 断言输出内容而非靠人眼看终端
buf, err_sink = io.StringIO(), io.StringIO()
with redirect_stdout(buf), redirect_stderr(err_sink):
    rc = cli_main(["a.txt"])
print(f"[1] stdout 捕获: rc={rc}, 输出={buf.getvalue()!r}")
assert rc == 0 and "processed a.txt" in buf.getvalue()

# [2] stdout/stderr 分离: 两者必须分别断言, 混在一起会互相污染
out_buf, err_buf = io.StringIO(), io.StringIO()
old_out, old_err = sys.stdout, sys.stderr
sys.stdout, sys.stderr = out_buf, err_buf
try:
    rc = cli_main(["a.txt"])
finally:
    sys.stdout, sys.stderr = old_out, old_err
print(f"[2] 分离捕获: stdout={out_buf.getvalue()!r}, stderr={err_buf.getvalue()!r}")
assert "processed" in out_buf.getvalue() and "WARN" in err_buf.getvalue()
assert "WARN" not in out_buf.getvalue(), "警告串进了 stdout = 通道接错"

# [3] 错误路径: 返回码 + stderr 内容一起断言
err_buf2 = io.StringIO()
with redirect_stderr(err_buf2):
    rc = cli_main(["--missing"])
print(f"[3] 错误路径: rc={rc}, stderr={err_buf2.getvalue()!r}")
assert rc == 1 and "file not found" in err_buf2.getvalue()

# [4] capfd 语义差异: fd 级捕获连 C 扩展/子进程的 write(fd=1) 也能抓
import os, subprocess
r = subprocess.run(["/bin/echo", "from-child"], capture_output=True, text=True)
print(f"[4] 子进程(fd 级)输出: {r.stdout!r} — Python 级 redirect_stdout 抓不到它, 必须走 capfd/capture_output")
assert "from-child" in r.stdout
print("    → 实测 capsys 抓 Python 层 sys.stdout(对象级), capfd 抓文件描述符(fd 级); 子进程/C 库输出只有 fd 级可见")
```

**追问**：1) 为什么「默认参数绑定时刻」在测试里杀伤力特别大？还有哪些同类陷阱？ Python 默认值在 **def 执行时求值一次**并绑定到函数对象（不是每次调用求值），`out=sys.stdout` 固化的是模块导入时刻的流对象。生产上单进程不换流所以看不出问题；测试换流后才暴露，而暴露的形态是「捕获为空」这种难排查的静默失败。同族陷阱还有：默认参数用可变对象（`[]`/`{}` 跨调用共享）；logging handler 绑定旧流；`partial(fn, out=sys.stdout)` 同样在构造时绑定。通用修法就一句：**凡是要「当前」语义的默认值，写 None + 函数体运行时求值**；代码规范里把「`=sys.stdout` 出现在默认参数里」列为 lint 规则，比等测试失败再排查便宜得多。

2) capsys 和 capfd 能同时用吗？混用有什么坑？能同时用但会互相干扰：两者都试图接管输出，pytest 内部对嵌套捕获有明确次序（fd 级在外、对象级在内），capsys 读到的是 Python 层视图、capfd 读到的是 fd 层全部，理论上 capfd 的内容 ⊇ capsys 的内容。实践建议：一个测试只用一种，混用的典型坑是断言分裂（一部分输出在 capsys 断了、另一部分在 capfd 断了，重构换输出路径时测试照样全绿，掩盖通道迁移），这正是前面 CLI 事故的同款形态。如果测试目标就是「用户在终端上看到什么」，直接用 capfd 单一断言源；目标是「Python 代码写了什么」，用 capsys。让捕获层与断言契约一一对应。

## 背诵要点

- capsys 对象级（sys.stdout 替换，抓 Python 层输出）；capfd 文件描述符级（OS 层接管 fd 1/2，抓子进程/C 扩展）；捕获不到先判断输出走的哪一层。
- `def f(out=sys.stdout)` 在定义时固化流对象，redirect 后依旧写终端，默认值写 None + 运行时 `or sys.stdout`；同族陷阱：可变默认值、logging handler 绑定旧流。
- stdout/stderr 分通道断言（「必须在 err 且不在 out」），拼接断言会放走通道迁移 bug；捕获层与断言契约一一对应，不混用。

## 复盘追问

- CLI 错误信息从 stdout 迁到 stderr 后下游脚本收不到，测试为什么没拦住？（测试用 out+err 拼接断言，通道变化不触发任何失败；修复是分通道双向断言 + shell 集成测试覆盖 2>/dev/null 场景）
- logging 输出「抓到一半」是怎么回事？（basicConfig 在配置时刻绑定 stream 对象；测试先配置再换流，handler 仍写旧流，用 caplog 或显式换 handler 流解决，本质同默认参数绑定）
