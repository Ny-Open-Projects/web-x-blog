---
title: "[Q5277] EAFP vs LBYL：竞态窗口、异常成本与 hasattr 的协议陷阱"
date: 2026-11-25
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q5277 · EAFP vs LBYL：竞态窗口、异常成本与 hasattr 的协议陷阱

> 难度：★★★★☆（P6） | 标签：EAFP、LBYL、TOCTOU、异常成本、鸭子类型

基线：CPython 3.12.2，纯标准库；用文件存在性探测与 dict 取值两类场景实测两条路线的行为差异与开销。

**问**：代码评审里常有人说「Python 惯用 EAFP，先做再说」。但一个定时任务里 `os.path.exists(path)` 通过后再 `open(path)`，偶发报 `FileNotFoundError`，「检查过了怎么还会不存在？」另一个服务为了优雅，用 `getattr(obj, "attr", None)` 代替 try/except，结果对象实现了动态 `__getattr__`，每次探测都触发了副作用（远程加载、日志刷屏）。EAFP(先做再兜异常)和 LBYL(先看再做)各自的适用边界在哪？「异常很慢」这个说法对吗？

**答**：

- **结论**：EAFP 与 LBYL 的本质差异是**判定与操作的原子性**。LBYL 的「检查」和「使用」之间存在窗口（TOCTOU）：`os.path.exists` 返回 True 后文件可能被删除，探测结果永远只是「当时」。EAFP 把判定和操作合并成一个原子动作（`open` 直接做，失败进 except），是消除竞态窗口的唯一办法。成本上，「异常很慢」在 Python 里要分情况：**try 块本身的进入几乎零成本**（3.11 起零开销异常，不抛异常的 try 是免费的），贵的是**真抛异常时的栈展开**（微秒级），所以「高频路径每次都抛」才是反模式，「偶发失败兜底」完全便宜。但 EAFP 有边界：检查本身有副作用时（动态 `__getattr__`、`__getitem__` 触发加载），LBYL 的 `getattr(obj, name, default)` 反而是**错的**：它一样会走 `__getattr__`；正确做法是 try/except AttributeError，或按需用 `static` 类型的显式协议探测。
- **取舍**：选择标准三条：① 判定与操作之间是否有并发修改者（文件系统、共享 dict、缓存），有则必须 EAFP；② 失败是「常态」还是「异常」，常态（如缓存键通常存在时用 dict.get）选 LBYL/免异常 API，异常（如用户输入偶尔非法）选 EAFP；③ 探测会触发副作用，则用 try/except 或显式接口，绝不用 `hasattr`/`getattr` 当探测器。混合惯用法：容器类用 `.get`/`in`（这是 LBYL 的免异常形态），系统资源类用 try/except，`hasattr` 只在「协议约定」（可调用性、鸭子类型分派）且 `__getattr__` 可信时使用。
- **实战**：事故一修复：删除 `os.path.exists` 预检，直接 `open` 并 except `OSError`，既消灭竞态，又顺带覆盖权限不足等其他错误（原来只判存在性，权限问题照样炸）。事故二修复：该服务的动态对象上，探测改为 `try: val = obj.attr except AttributeError: val = None`，并在 `__getattr__` 内部加了一次性加载缓存，把「每次探测都远程加载」变成「每键一次」；同时评审规则更新：`hasattr`/`getattr` 禁止用于「含 `__getattr__` 的对象」的副作用探测。两处修复后，偶发 FileNotFoundError 归零，日志噪音消失。

下面实测：exists+open 的竞态语义、try 零开销与异常开销、动态 `__getattr__` 下 getattr 探测的副作用。

```python
# EAFP vs LBYL: 竞态窗口、异常成本与 __getattr__ 副作用
import os
import time
import tempfile

# 1) LBYL 的 TOCTOU 语义: exists 只承诺"当时", 不承诺"open 时"
tmp = tempfile.mktemp()
os.write(os.open(tmp, os.O_CREAT | os.O_WRONLY), b"x")
assert os.path.exists(tmp)          # 检查通过
os.remove(tmp)                      # 并发方在窗口内删除
try:
    open(tmp)                       # LBYL 认为安全, 实际已不存在
    raise AssertionError("应当失败")
except FileNotFoundError as exc:
    print("[1] exists 通过后 open 仍失败 ->", type(exc).__name__)

# 2) EAFP: 判定与操作原子化, 一个 except 覆盖所有 OSError
try:
    open(tmp)
except OSError as exc:              # 不存在/权限/目录全是这一族
    print("[2] EAFP 兜住:", type(exc).__name__)
    assert isinstance(exc, FileNotFoundError)

# 3) 成本: try 不抛异常近乎免费, 贵的是真抛
N = 200_000
d = {"k": 1}

t0 = time.perf_counter()
for _ in range(N):
    try:
        v = d["k"]                  # 从不抛
    except KeyError:
        v = None
t_try_ok = time.perf_counter() - t0

t0 = time.perf_counter()
for _ in range(N):
    try:
        v = d["missing"]            # 每次都抛
    except KeyError:
        v = None
t_try_raise = time.perf_counter() - t0

t0 = time.perf_counter()
for _ in range(N):
    v = d.get("missing")            # 免异常 API
t_get = time.perf_counter() - t0

print(f"[3] try不抛 {t_try_ok:.3f}s | try必抛 {t_try_raise:.3f}s | .get {t_get:.3f}s")
assert t_try_ok < t_try_raise
print("[4] 结论: 免异常 API 最快; try 常态抛异常才是反模式")

# 4) hasattr/getattr 都会触发 __getattr__ 的副作用
class Remote:
    def __init__(self):
        self.hits = 0
    def __getattr__(self, name):    # 只在常规属性找不到时调用
        self.hits += 1
        print(f"    (远程加载 {name})")
        raise AttributeError(name)

obj = Remote()
print("[5] hasattr 探测:")
_ = hasattr(obj, "config")          # 副作用: 远程加载
print("[6] getattr 默认值探测:")
_ = getattr(obj, "config", None)    # 同样触发
print("[7] 副作用次数:", obj.hits)
assert obj.hits == 2                # 两条 LBYL 路径都踩了 __getattr__

# EAFP 探测: 同样走 __getattr__, 但至少语义显式; 真正解法是缓存/显式协议
try:
    obj.config
except AttributeError:
    pass
print("[8] EAFP 探测后总次数:", obj.hits)
assert obj.hits == 3

print("[9] 结论: 并发修改用 EAFP; 探测副作用对象须 try/except 或显式协议")
```

**追问**：1) 3.11 的「零开销异常」具体优化了什么？对选择 EAFP/LBYL 有什么影响？ CPython 3.11 重写了异常机制：try 块不再在进入时压栈.setup 块，不抛异常时 try 的运行成本接近普通代码（此前版本 try 进入也有小成本）。这让「用 try/except 兜偶发失败」的默认选择更便宜；但异常**真的抛出**时（建 traceback、栈展开）依旧贵，所以「缓存未命中也抛异常」这类常态失败仍应优先 `.get`/`in` 这类免异常 API。

2) `hasattr(obj, name)` 内部就是 `getattr` 加 try 吗？与 EAFP 探测有何区别？是，CPython 的 `hasattr` 就是调用 `getattr` 捕获 AttributeError 返回布尔值。所以对实现 `__getattr__` 的对象，hasattr 与 EAFP 探测同样会触发副作用，二者没有成本差；区别只在表达：hasattr 得到布尔，EAFP 能拿到值。真正的解法不在探测侧，而是对象侧：提供显式查询接口（`has_config()`、属性预声明 `__slots__`/类属性），把「探测」从副作用协议里摘出来。

## 背诵要点

- LBYL 的检查与使用之间存在 TOCTOU 窗口，并发修改场景必须 EAFP(一个 except OSError 兜住整族错误)。
- 3.11+ 不抛异常的 try 近乎零开销；贵的是真抛（建 traceback）；常态失败用 `.get`/`in` 免异常 API。
- `hasattr`/`getattr(obj, name, default)` 都会触发 `__getattr__` 副作用；探测副作用对象用 try/except 或显式协议接口。

## 复盘追问

- 为什么 `os.path.exists` 通过后 `open` 仍可能失败？（检查与使用之间文件可能被并发删除，探测结果只是瞬时快照）
- 「用 getattr 的 default 参数代替 try/except 更优雅」错在哪？（对动态 `__getattr__` 对象同样触发副作用，且丢失了「探测」与「副作用」的区分，语义反而更隐晦）
