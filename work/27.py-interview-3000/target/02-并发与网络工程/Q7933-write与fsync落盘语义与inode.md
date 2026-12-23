---
title: "[Q7933] write与fsync落盘语义与inode"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7933 · write与fsync落盘语义与inode

> 难度：★★★★☆（P6） | 标签：操作系统、文件系统、page cache、fsync、inode

**问**：文件 `write` 返回成功数据就一定落盘了吗？`write`、`fsync`、`fdatasync`、`O_SYNC` 各自保证什么？inode 与 page cache 是什么关系？

**答**：结论：`write()` 成功只说明数据进了内核 page cache（变 dirty），默认由 writeback 异步刷盘，机器掉电可能丢。`fsync` 等数据与元数据（大小、mtime、inode）都落盘；`fdatasync` 只保证数据与必要元数据（大小），更快一点；`O_SYNC` 每次 write 都同步落盘，性能代价大。inode 存文件元数据与数据块索引，page cache 缓存文件内容页，二者一起构成 VFS 层缓存。
- **取舍**：频繁 fsync 会慢很多，正确做法是批量写后一次 fsync；单机 fsync 不保证跨副本持久（主从异步复制仍可能丢），分布式要靠多数派确认。
- **实战**：崩溃安全写配置/文件用「写临时文件 → `flush` + `os.fsync(fd)` → `os.replace(tmp, target)` → fsync 父目录」；这是原子替换与落盘的双保险。

```python
import os
import tempfile

d = tempfile.mkdtemp()
target = os.path.join(d, "config.json")
tmp = target + ".tmp"

data = b'{"version": 2}' * 100
fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
try:
    os.write(fd, data)
    os.fsync(fd)             # 1. 数据 + 元数据落盘
finally:
    os.close(fd)

os.replace(tmp, target)      # 2. 原子替换目录项
dir_fd = os.open(d, os.O_RDONLY)
try:
    os.fsync(dir_fd)         # 3. 目录项变更也落盘
finally:
    os.close(dir_fd)

assert not os.path.exists(tmp)
with open(target, "rb") as f:
    assert f.read() == data
st = os.stat(target)
print("文件大小:", st.st_size, "inode:", st.st_ino)

# O_SYNC 直接同步写演示
sync_path = os.path.join(d, "sync.bin")
fd = os.open(sync_path, os.O_WRONLY | os.O_CREAT | os.O_SYNC)
try:
    n = os.write(fd, b"durable")
finally:
    os.close(fd)
assert n == 7
print("O_SYNC 写入并落盘, size =", os.path.getsize(sync_path))
print("write 只进 page cache; fsync 才同步数据与元数据; replace+fsync(dir) 才原子持久")
os.unlink(target); os.unlink(sync_path); os.rmdir(d)
```

**追问**：1) 为什么只 `fsync(file)` 不够、还要 `fsync(dir)`？（答：文件数据落了但目录项（新文件名）可能只在缓存里，掉电后目录项丢失，文件虽在磁盘但不可见） 2) page cache 里的 dirty 页和 `mmap` 写是什么关系？（答：mmap 写也进同一页缓存，`flush`/`msync` 或 `fsync` 才保证写回；不 flush 掉电同样丢） 3) 数据库为什么需要 WAL？fsync 不保证吗？（答：fsync 单机落盘，WAL 解决崩溃一致性与并发写性能：先顺序写日志再改页，恢复时重放）

## 背诵要点

- `write` 只进 page cache；`fsync` 同步数据+元数据，`fdatasync` 只必要元数据，`O_SYNC` 每次写同步。
- inode 存元数据与块索引，page cache 缓内容；dirty 页异步回写，掉电会丢。
- 原子持久写：temp → fsync(file) → os.replace → fsync(dir)。

## 复盘追问

- 服务断电重启后配置文件变成 0 字节或半截 JSON，为什么写了 `write` 并 `close` 还会这样？（提示：close 不保证落盘，写一半掉电；应 fsync + replace 原子写）
- 为什么只 `fsync(file)` 不 `fsync(dir)` 在掉电后仍可能丢文件？（提示：目录项更新没落盘，文件名不存在）
