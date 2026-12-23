---
title: "[Q7916] mmap惰性映射与SIGBUS风险"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7916 · mmap惰性映射与SIGBUS风险

> 难度：★★★★☆（P6） | 标签：mmap、虚拟内存、页缓存、缺页

**问**：`mmap` 映射大文件时，为什么不会立刻占掉等量内存？随机读文件为什么有时比 `seek` + `read` 快，什么时候反而慢？

**答**：结论：`mmap.mmap(fd, 0)` 只建立进程虚拟地址到文件的映射，物理页按访问惰性加载：读哪页触发缺页中断，内核把页缓存页映射进来，不碰的页不占物理内存。顺序读省了 read 系统调用与内核→用户缓冲拷贝。
- **取舍**：大文件按页随机跳读时，每次首次访问都缺页（中断成本），小文件或顺序大扫用 `read` 配预读更简单；映射很大区间会占地址空间、挤占页缓存；文件被截断时访问已映射页会触发 SIGBUS，进程直接崩，不能靠 try/except 抓。
- **实战**：只读映射用 `ACCESS_READ`，写回映射要 `flush()` 并保证文件大小足够；Windows 上映射的文件不能同时被删；解析超大定长记录文件，按 offset 切片取 view 再用 `struct.unpack_from`。

```python
import mmap
import os
import tempfile

size = 1 << 16
with tempfile.NamedTemporaryFile(delete=False) as tf:
    tf.write(b"\x00" * size)
    path = tf.name

# 写入一段内容再映射
with open(path, "r+b") as f:
    f.write(b"HEADER:42;")
    f.flush()

with open(path, "r+b") as f:
    mm = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_WRITE)
    print("映射长度:", len(mm))
    assert len(mm) == size
    print("前 12 字节:", mm[:12])
    assert mm[:9] == b"HEADER:42"
    # 修改映射内字节, 对文件可见
    mm[0:6] = b"HEADER"
    mm.flush()
    assert mm[0:9] == b"HEADER:42"
    mm.close()

with open(path, "rb") as f:
    assert f.read(9) == b"HEADER:42"
os.unlink(path)
print("mmap 只建立映射, 修改 flush 后落盘; 大小随文件变化")
```

**追问**：1) 映射 10GB 文件后 RSS 为什么没到 10GB？(答：只映射虚拟地址，物理页按访问逐个加载到页缓存并计入 RSS) 2) 为什么访问已 mmap 的文件在另一个进程 truncate 后进程会 SIGBUS？(答：访问超出文件尾的映射页没有有效后备页，内核发 SIGBUS，Python 无法用 except 捕获)

## 背诵要点

- mmap 惰性加载：虚拟映射先建，物理页按缺页加载；大文件不立刻占内存。
- 省 read 系统调用与拷贝，但随机跳读的缺页成本、文件截断 SIGBUS 风险要防。
- 只读 ACCESS_READ，写后 flush，Windows 上注意文件占用。

## 复盘追问

- 线上服务 mmap 一个会动态追加的日志文件，为什么偶发进程突然退出无 traceback？（提示：文件被截断/替换导致访问映射页 SIGBUS，信号杀进程，Python 抓不到）
- 为什么「用小文件读」时 mmap 反而比 read 慢？（提示：缺页中断 + 映射建立成本摊不薄，小数据 read 一次就够）
