---
title: "[Q5773] fcntl 文件锁：flock 与 lockf 的属主语义、LOCK_NB 冲突与释放边界"
date: 2026-11-25
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q5773 · fcntl 文件锁：flock 与 lockf 的属主语义、LOCK_NB 冲突与释放边界

> 难度：★★★★☆（P6） | 标签：fcntl、flock、lockf、文件锁、单实例

基线：CPython 3.12.2，纯标准库（macOS/Linux）；对同一文件的两个 fd 实测 flock 的冲突/共享语义与 lockf 的区段锁，验证 close 即释放。

**问**：一个常驻脚本用文件锁防「定时任务并发双实例」：`open(lockfile)` 后 `fcntl.flock(LOCK_EX)`，超时没等到就退出。线上出现两个问题：① 有人在第二个地方又开了一个 fd 想读文件，加了 `LOCK_SH`，结果被阻塞卡死整条流水线，「我只想读，为什么被锁挡了？」；② 改用 `fcntl.lockf` 后，同进程内两个线程先后对同一区段加锁，居然**不冲突**：原来 POSIX 记录锁是进程级的。flock 和 lockf 到底谁跟谁冲突？「try-lock 非阻塞」怎么写？锁什么时候释放？

**答**：

- **结论**：两套锁的属主模型完全不同。**flock**（BSD 风格）的属主是**打开的文件描述（open file description）**：每个 `open()` 得到的 fd 是独立属主，同进程两个 fd 也会互相冲突（`LOCK_EX` 对 `LOCK_EX`/`LOCK_SH` 都冲突），锁跟随 fd 的生命周期，`close(fd)` 即释放该 fd 的全部 flock，哪怕程序还没退出。**lockf/fcntl 记录锁**（POSIX 风格）的属主是**进程**：同进程对同一区段的重复加锁是「更新」而非冲突，只跨进程生效；锁挂在（inode，进程，区段）上，进程退出或 close **任意一个**指向该文件的 fd 都会释放该进程的所有记录锁，这个「close 任意 fd 全释放」的语义是最常见的坑。非阻塞探测用 `LOCK_NB`：冲突时不挂死，抛 `BlockingIOError`（errno EWOULDBLOCK）。另有一个平台差异值得背下来：**macOS 上两套锁同源**（flock 底层与 fcntl 记录锁共用同一把 vnode 锁，互相互斥），**Linux 上互相独立**（flock 拿着锁，记录锁照样能加），跨平台代码不能假设其中任何一种行为。
- **取舍**：单实例互斥、整文件级的「我有/没有」语义，用 flock(简单、fd 生命周期清晰)；需要对文件的不同区段并发读写（类数据库场景），用 lockf 记录锁（区段粒度、进程属主）。无论平台行为如何，工程纪律都是**一个文件只选一套锁体系**：混用时 Linux 上「flock 拿着锁、记录锁照样进」出现假互斥，macOS 上则是意外的相互阻塞。多线程下 flock 会「看起来在锁」实则不区分线程（fd 是共享的，第二个线程用同一个 fd 加 LOCK_EX 会**成功**，因为属主相同），线程互斥请用 `threading.Lock`，文件锁只解决进程间互斥。
- **实战**：双实例事故的修复：锁文件流程改为「open → flock(LOCK_EX|LOCK_NB) → BlockingIOError 即带提示退出（打印当前持锁者 PID，约定把 PID 写进锁文件）」；第二个只是读数据的地方不再加任何锁，读共享数据不需要 flock，加锁只会把自己卷进互斥语义。另一起 lockf 事故（同进程两线程「都拿到锁」）的结论写进规范：**文件锁防的是进程，不是线程**；需要线程安全时在文件锁内部再套 `threading.Lock`。

下面实测 flock 的跨 fd 冲突、共享锁边界、LOCK_NB 非阻塞探测、lockf 区段锁与 close 释放。

```python
# fcntl: flock 属主是打开文件描述, lockf 属主是进程区段
import fcntl
import os
import tempfile

path = tempfile.mktemp()
fd1 = os.open(path, os.O_CREAT | os.O_RDWR, 0o644)
fd2 = os.open(path, os.O_RDWR)

# 1) flock: 同进程不同 fd 的独占锁同样冲突
fcntl.flock(fd1, fcntl.LOCK_EX | fcntl.LOCK_NB)
print("[1] fd1 拿到独占锁(属主=fd1 的打开文件描述)")
try:
    fcntl.flock(fd2, fcntl.LOCK_EX | fcntl.LOCK_NB)
    raise AssertionError("应当冲突")
except BlockingIOError:
    print("[2] fd2 LOCK_EX|LOCK_NB -> BlockingIOError(不挂死)")

# 2) 独占锁持有期间, 共享锁也被拒
try:
    fcntl.flock(fd2, fcntl.LOCK_SH | fcntl.LOCK_NB)
    raise AssertionError("共享锁也应当冲突")
except BlockingIOError:
    print("[3] 独占期间 LOCK_SH 同样被拒")

# 3) 共享锁之间不冲突
fcntl.flock(fd1, fcntl.LOCK_UN)
fcntl.flock(fd1, fcntl.LOCK_SH | fcntl.LOCK_NB)
fcntl.flock(fd2, fcntl.LOCK_SH | fcntl.LOCK_NB)
print("[4] 两把共享锁并存成功")
fcntl.flock(fd1, fcntl.LOCK_UN)
fcntl.flock(fd2, fcntl.LOCK_UN)

# 4) lockf 记录锁: 进程级属主, 区段粒度
fcntl.lockf(fd1, fcntl.LOCK_EX, 10, 0)     # 锁 [0,10)
fcntl.lockf(fd2, fcntl.LOCK_EX, 10, 10)    # 另一区段, 同进程, 无冲突
print("[5] lockf 不同区段互不冲突(同进程)")
try:
    fcntl.lockf(fd2, fcntl.LOCK_EX | fcntl.LOCK_NB, 5, 0)   # [0,5) 已被本进程锁住 -> 覆盖为升级
    print("[6] 同进程同区段 lockf = 更新锁而非冲突(POSIX 进程属主)")
    fcntl.lockf(fd2, fcntl.LOCK_UN, 5, 0)
except BlockingIOError:
    print("[6] (平台实现差异: 同进程记录锁按更新处理)")

# 5) 平台差异: macOS 两套锁同源(记录锁会挡住 flock), Linux 上互不影响
fcntl.lockf(fd1, fcntl.LOCK_EX, 10, 0)             # 进程持有记录锁 [0,10)
try:
    fcntl.flock(fd1, fcntl.LOCK_EX | fcntl.LOCK_NB)
    print("[7] flock 与记录锁互不影响 -> 独立体系(如 Linux)")
except BlockingIOError:
    print("[7] flock 被进程的 lockf 记录锁挡住 -> 两套锁同源(macOS)")
fcntl.lockf(fd1, fcntl.LOCK_UN, 10, 0)
fcntl.lockf(fd2, fcntl.LOCK_UN, 10, 10)            # 释放另一区段, 清干净

# 6) close 释放: flock 跟随 fd, 记录锁随任意 fd 的 close 全释放
fcntl.flock(fd1, fcntl.LOCK_EX | fcntl.LOCK_NB)
os.close(fd1)
print("[8] fd1 close -> fd1 的 flock 自动释放")
fcntl.flock(fd2, fcntl.LOCK_EX | fcntl.LOCK_NB)   # 立即可得
print("[9] fd2 立即拿到独占锁")
fcntl.flock(fd2, fcntl.LOCK_UN)

os.close(fd2)
os.unlink(path)
print("[10] 结论: flock 防进程双实例; lockf 做区段; 线程互斥另用 threading.Lock")
```

**追问**：1) 为什么「单实例守护」必须用 `LOCK_NB` 而不是阻塞 flock？阻塞 `flock(LOCK_EX)` 在锁被长期持有时会把当前实例挂死在锁等待上：既占着 cron 的槽位，也没有日志（崩溃前什么都打不出）。`LOCK_NB` 让冲突变成一次可捕获的 `BlockingIOError`，立即走「已有实例在跑」的退出分支，还能把持锁 PID 写进锁文件做诊断。若确实需要「排队等锁」，用带超时的轮询（`LOCK_NB` + sleep 重试 + 上限次数），把等待过程变成可观测的。

2) 锁文件没删、进程也没退出，锁会泄漏吗？ flock 不会：锁的属主是打开文件描述，进程退出时内核关闭所有 fd，锁自动消失，锁文件本身留在磁盘只是空壳（所以不需要删除锁文件，重启即可重新竞争）。lockf 记录锁随进程退出释放。真正的「泄漏」是人为的：把锁放在长生命周期进程里忘了 `LOCK_UN`，或线程用共享 fd 加 flock 后误以为别人能拿，那是设计问题，不是内核泄漏。

## 背诵要点

- flock 属主是打开文件描述（同进程两个 fd 也冲突，`close(fd)` 即释放）；lockf 记录锁属主是进程（同区段重复加锁是更新，close 任意 fd 会释放该进程全部记录锁）。
- 平台差异：macOS 两套锁同源（flock 与记录锁互斥），Linux 互不影响，一个文件只选一套锁体系，并注明平台基线。
- 非阻塞探测：`fcntl.LOCK_EX | fcntl.LOCK_NB`，冲突抛 `BlockingIOError`；单实例守护必须非阻塞 + 打印持锁 PID。文件锁防进程不防线程，线程互斥用 `threading.Lock`。

## 复盘追问

- 为什么第二个进程「只想读文件」却被 flock 卡死？（它在共享数据上加了 LOCK_SH 排队等独占锁；读共享数据不需要文件锁，加锁把自己卷进互斥）
- lockf 锁住的区段，同进程另一线程再加为什么不冲突？（POSIX 记录锁属主是进程，同进程重复加锁语义为更新；线程互斥必须用线程锁）
