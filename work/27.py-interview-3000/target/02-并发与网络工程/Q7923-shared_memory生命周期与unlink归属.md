---
title: "[Q7923] shared_memory生命周期与unlink归属"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7923 · shared_memory生命周期与unlink归属

> 难度：★★★☆☆（P5） | 标签：shared_memory、multiprocessing、资源追踪、IPC

**问**：`multiprocessing.shared_memory` 的生命周期怎么管？为什么创建方和使用方都 `unlink` 或都不 `unlink` 都会出问题？

**答**：结论：`SharedMemory` 是一段带名字的共享内存，Unix 上是 `/dev/shm` 文件，Windows 是命名映射。`create=True` 的创建方负责 `unlink()` 释放名字；使用方 `SharedMemory(name=...)` attach，只负责 `close()`。双方都 unlink：后 unlink 的一方抛 `FileNotFoundError`；都不 unlink：段泄漏，`/dev/shm` 越积越大。
- **取舍**：Unix 上 unlink 只是移除名字，已 attach 的进程仍能访问直到全部 close；所以创建方可以建完立刻 unlink（靠继承或先 attach 再用），这是常见的防泄漏模式。`track` 参数（3.13+ 新增）控制资源追踪器是否自动注册，False 时由创建方自己负责 unlink，避免多进程下使用方退出被 tracker 误删/警告。
- **实战**：创建方 `try/finally` 里 unlink，使用方只 close；共享缓冲的布局用 `struct` 约定固定偏移，复杂结构用 `mmap`/临时文件别硬塞对象；Windows 上所有句柄关闭前无法删名字。

```python
from multiprocessing import shared_memory
import struct

# 创建方: create 后写入
shm = shared_memory.SharedMemory(create=True, size=4096, name=None)
name = shm.name
try:
    struct.pack_into(">I", shm.buf, 0, 42)
    shm.buf[4:10] = b"hello!"

    # 使用方: 按名字 attach
    reader = shared_memory.SharedMemory(name=name)
    try:
        num = struct.unpack_from(">I", reader.buf, 0)[0]
        text = bytes(reader.buf[4:10]).decode()
        print("attach 读到:", num, text)
        assert num == 42 and text == "hello!"
        # 使用方修改, 创建方可见
        reader.buf[4:10] = b"world!"
        assert bytes(shm.buf[4:10]) == b"world!"
    finally:
        reader.close()  # 使用方只 close, 不 unlink

    shm.close()          # 创建方先 close 再 unlink
    shm.unlink()         # 释放名字
    print("创建方 unlink 完成")
finally:
    # 确保异常路径也释放名字
    try:
        shm.unlink()
    except FileNotFoundError:
        pass

try:
    shared_memory.SharedMemory(name=name)
    raise AssertionError("unlink 后不应还能 attach")
except FileNotFoundError as e:
    print("unlink 后 attach 失败:", type(e).__name__)
print("unlink 归属: 创建方; 使用方只 close")
```

**追问**：1) 为什么父进程 create、子进程 attach 后父进程立刻 unlink 也能工作？(答：Unix 上已映射的段引用计数不为 0，unlink 只删名字；子进程已 attach 的映射继续有效，且新进程不能再按名字打开) 2) `shared_memory` 传结构化对象怎么办？(答：约定固定布局配 `struct`/`ctypes.Structure` 从 `buf` 读写；复杂可变长数据用偏移表或改传文件/mmap，且注意多进程同步用锁/信号)

## 背诵要点

- unlink 归创建方，使用方只 close；都 unlink 后者报 FileNotFoundError，都不 unlink 泄漏。
- Unix unlink 后已 attach 的映射仍可用；3.13 track=False 由创建方自管资源追踪。
- 共享内存用固定布局结构体/struct 读写，跨进程同步要另配锁。

## 复盘追问

- 服务运行久了 `/dev/shm` 满，`SharedMemory` 相关代码哪里漏了？（提示：异常路径未 unlink，或双方都不负责 unlink）
- 为什么子进程先退出时，带自动追踪的 SharedMemory 偶发被提前清理的告警？（提示：使用方退出时 resource_tracker 报泄漏或误删，3.13 track=False 让创建方管理）
