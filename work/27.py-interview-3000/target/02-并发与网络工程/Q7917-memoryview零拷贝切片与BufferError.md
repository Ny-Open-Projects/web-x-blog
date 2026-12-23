---
title: "[Q7917] memoryview零拷贝切片与BufferError"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7917 · memoryview零拷贝切片与BufferError

> 难度：★★★☆☆（P5） | 标签：memoryview、buffer协议、struct、零拷贝

**问**：`memoryview` 的「零拷贝」到底零在哪？`bytes`、`bytearray`、`memoryview` 在切片、修改和释放上有哪些边界？

**答**：结论：memoryview 是已有缓冲区的视图，切片、cast 不复制数据；`bytes` 不可变，切片会复制（除非整片），`bytearray` 切片也复制，而 `memoryview(data)[a:b]` 仍指向原缓冲区。
- **取舍**：解析二进制协议用 `memoryview` 切片加 `struct.unpack_from(fmt, mv, offset)` 避免每层复制；写回必须用可写缓冲（bytearray/mmap/array），bytes 上创建只读视图。缓冲区被 memoryview 导出期间，bytearray 不能扩缩容，会抛 `BufferError: Existing exports of data: object cannot be re-sized`，必须先 `release()`。
- **实战**：大报文按字段切 view 时别长期持有 view（阻止原 bytearray 释放/扩容）；并发发送前先 `tobytes()` 固化或确认 buffer 不再被改。

```python
import struct

data = bytearray(b"HEAD" + struct.pack(">IH", 7, 258) + b"tail")
mv = memoryview(data)
print("原始:", bytes(mv))

# 零拷贝切片: 改切片等于改原 bytearray
tag = mv[:4]
print("tag:", tag.tobytes())
assert tag.tobytes() == b"HEAD"
num, val = struct.unpack_from(">IH", mv, 4)
print("字段:", num, val)
assert (num, val) == (7, 258)
mv[0:4] = b"MMMM"
assert data[:4] == b"MMMM"

# 视图导出期间 bytearray 不能改大小
try:
    data.append(0)
except BufferError as e:
    print("扩容被 BufferError 拦下:", e)
else:
    raise AssertionError("应阻止扩容")

tag.release()
mv.release()
data.append(0)
print("release 后可扩容, 长度:", len(data))
assert len(data) == 15
```

**追问**：1) `bytes` 的切片到底复不复制？(答：`b[:]` 整切片返回自身，其余切片复制；所以热路径反复切 bytes 会产生分配，改用 memoryview) 2) memoryview 只能用于字节吗？(答：任何实现 buffer 协议的对象都行：array、numpy、mmap、ctypes；`cast('I')` 还能按 4 字节整数视图解释)

## 背诵要点

- memoryview 是缓冲区视图：切片/cast 零拷贝，改 view 就是改原 buffer。
- 导出期间 bytearray 不能扩缩容，抛 BufferError；用完 release()。
- 协议解析用 `unpack_from(fmt, mv, offset)` 省掉多层切片复制。

## 复盘追问

- 为什么解析一个 10MB 的报文时循环 `buf[off:off+4]` 会慢且内存涨？（提示：bytes 切片每层都复制，改 memoryview 切片零拷贝）
- 往 bytearray 追加数据时偶发 BufferError，可能是什么留下的？（提示：某处持有 memoryview 视图未 release）
