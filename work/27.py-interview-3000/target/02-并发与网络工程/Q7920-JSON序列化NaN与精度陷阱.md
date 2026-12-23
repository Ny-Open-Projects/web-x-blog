---
title: "[Q7920] JSON序列化NaN与精度陷阱"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7920 · JSON序列化NaN与精度陷阱

> 难度：★★★☆☆（P5） | 标签：JSON、json.dumps、NaN、Decimal、精度

**问**：`json.dumps` 默认有哪些坑？`NaN` 不是合法 JSON 为什么 Python 还输出？跨端时大整数与 `Decimal` 怎么处理？

**答**：结论：`allow_nan=True` 是默认值，`float("nan")`/`inf` 会被输出为 `NaN`/`Infinity`，不属于 RFC 8259，浏览器 `JSON.parse` 直接报错；对外接口应传 `allow_nan=False` 让服务端在序列化时失败。`ensure_ascii=True` 默认把中文转成 `\uXXXX`，传输应配 `ensure_ascii=False` 并用 UTF-8 编码。
- **取舍**：`Decimal`、`datetime`、`set` 不能直接 dumps，需要 `default` 钩子；大整数超过 2^53 发给 JS 会丢精度，金额用字符串传输；`tuple` 键、非字符串键会被强转或报错（int 键转字符串，tuple 键 TypeError）。
- **实战**：封装统一响应：`json.dumps(obj, ensure_ascii=False, allow_nan=False, default=...)`；`default` 里拒掉未知类型并报错，避免悄悄输出 `str(obj)` 的垃圾；日志侧可放宽 debug。

```python
import json
from decimal import Decimal

nan = float("nan")
print("默认:", json.dumps(nan))
assert json.dumps(nan) == "NaN"
try:
    json.dumps({"x": nan}, allow_nan=False)
    raise AssertionError("allow_nan=False 应失败")
except ValueError as e:
    print("allow_nan=False:", e)

text = "中文"
print("ensure_ascii=True:", json.dumps(text), "| False:", json.dumps(text, ensure_ascii=False))
assert json.dumps(text, ensure_ascii=False) == '"中文"'
assert json.dumps({"a": 1, "b": 2}, sort_keys=True) == '{"a": 1, "b": 2}'

# 非字符串键: int 会被转成字符串, tuple key 直接失败
assert json.loads(json.dumps({1: "a"})) == {"1": "a"}
try:
    json.dumps({(1, 2): "x"})
except TypeError as e:
    print("tuple key:", e)

# Decimal 需要 default，并返回字符串避免精度丢失
def enc(o):
    if isinstance(o, Decimal):
        return {"__decimal__": str(o)}
    raise TypeError(type(o).__name__)

raw = json.dumps({"amount": Decimal("19.90")}, ensure_ascii=False, default=enc)
print("Decimal 编码:", raw)
obj = json.loads(raw, object_hook=lambda d: Decimal(d["__decimal__"]) if "__decimal__" in d else d)
assert obj["amount"] == Decimal("19.90")

# 大整数精度提示: JS Number 安全整数 2^53-1
big = 2**53 + 1
print("大整数直接传 JS 会丢精度:", json.dumps(big), "安全上限:", 2**53 - 1)
assert json.dumps({"id": str(big)}) == '{"id": "9007199254740993"}'
```

**追问**：1) 为什么 `json.loads` 遇到重复 key 不报错？(答：默认后出现的覆盖前面的，服务端若依赖它可能被绕过校验，需要严格解析时用 `object_pairs_hook` 检查重复) 2) 大整数 2^53 问题怎么根治？(答：数额/ID 统一用字符串序列化；或者用 `json.dumps(..., default)` 转 str，并让前端明确 bigint 处理，协议层不依赖 JS Number)

## 背诵要点

- `json.dumps` 默认 `allow_nan=True` 输出 NaN/Infinity，非标准，对外接口设 False。
- 中文配 `ensure_ascii=False` + UTF-8；Decimal/datetime 走 `default` 钩子，金额与大整数用字符串。
- int 键转字符串、tuple 键 TypeError；重复 key 默认后者覆盖，需严格校验用 hook。

## 复盘追问

- 前端 `JSON.parse` 偶发 SyntaxError 但接口状态 200，抓包 body 里有 `NaN`，怎么回事？（提示：Python 默认 allow_nan=True 输出了非标准 JSON）
- 订单金额 0.1+0.2 显示 0.30000000000000004 之外，序列化还有哪些坑？（提示：用 Decimal 并以字符串传，float 与 JSON 数字语义漂移）
