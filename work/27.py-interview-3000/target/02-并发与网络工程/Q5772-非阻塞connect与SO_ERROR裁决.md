---
title: "[Q5772] 非阻塞 connect：EINPROGRESS、select 可写与 SO_ERROR 的成败裁决"
date: 2026-11-25
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q5772 · 非阻塞 connect：EINPROGRESS、select 可写与 SO_ERROR 的成败裁决

> 难度：★★★★☆（P6） | 标签：socket、非阻塞、connect、SO_ERROR、并发连接

基线：CPython 3.12.2，纯标准库；对一个确定关闭的本地端口分别做阻塞与非阻塞 connect，验证 EINPROGRESS → 可写 → SO_ERROR 的裁决链路。

**问**：实现「对多个下游同时发起连接、谁先成功用谁」的竞速逻辑，把 socket 设成非阻塞后 `connect()` 立刻返回了，但返回值怎么读？有人以为抛 `BlockingIOError` 就是失败，直接放弃；有人在 fd 变为「可写」后就当连接成功开始 `send`，偶发第一包就 `BrokenPipeError`。非阻塞 `connect` 的完整裁决流程是什么？「可写」到底意味着什么？为什么必须读 `SO_ERROR`？

**答**：

- **结论**：非阻塞 `connect` 启动三次握手后**立即返回**：无法立刻完成时抛 `BlockingIOError`（errno `EINPROGRESS`，某些平台对本地拒绝会直接抛 `ConnectionRefusedError`，两条路径都要接）。握手是内核异步做的，Python 侧用 `select/poll` 等 fd **变为可写**：但可写只表示「连接结束」（成功或失败都可能使 fd 可写+可读），**不是成功标志**；真正的结果用 `getsockopt(SOL_SOCKET, SO_ERROR)` 读取：0 成功，`ECONNREFUSED` 被拒，`ETIMEDOUT` 超时等。读 SO_ERROR 还有一个副作用是**清空 pending 错误**，之后的 `send/recv` 才会走正常路径。若不读就 send，错误会在第一次 send 时以 `ConnectionRefusedError`/`BrokenPipeError` 的形式冒出来，这就是「可写即发送」偶发炸包的根源。
- **取舍**：这套「connect → 可写 → SO_ERROR」是非阻塞连接的标准骨架，`asyncio` 的 `loop.create_connection` 内部就是它。竞速多地址时对每个候选 socket 各跑一遍，第一个 SO_ERROR==0 的赢，输家立即 close，注意输了也别忘关，否则 fd 泄漏（参见既有卡 Q5553 的 fd 上限账）。超时裁决用 `select` 的 timeout 参数控制，而不是靠 TCP 自身的重传超时（那要几分钟）。另一取舍：单地址、可接受阻塞时直接同步 `connect` + `settimeout` 更简单，别为炫技把简单连接复杂化。
- **实战**：竞速连接器上线后的两个修正：① 对「立即抛 ConnectionRefusedError」的平台路径补了 except 分支，macOS 对本地拒绝常同步返回，Linux 则走 EINPROGRESS，两条路径都要归到同一个「失败」出口；② 所有失败分支统一读 SO_ERROR 后再 close，日志里记录 errno 而不是笼统的 「connect failed」，排障时能区分 refused/timeout/network-unreachable。修复后多活探测的误判归零。

下面构造一个确定关闭的本地端口，实测阻塞与非阻塞两条路径的完整裁决。

```python
# 非阻塞 connect: EINPROGRESS -> 可写 -> SO_ERROR 裁决
import errno
import select
import socket

# 拿一个确定没有被监听的本地端口: bind 后立刻 close
probe = socket.socket()
probe.bind(("127.0.0.1", 0))
port = probe.getsockname()[1]
probe.close()
print("[1] 使用已关闭端口:", port)

# 1) 阻塞模式: 直接抛 ConnectionRefusedError
bs = socket.socket()
bs.settimeout(1.0)
try:
    bs.connect(("127.0.0.1", port))
    raise AssertionError("应当失败")
except ConnectionRefusedError as exc:
    print("[2] 阻塞 connect ->", type(exc).__name__)
bs.close()

# 2) 非阻塞模式: 立即返回 EINPROGRESS, 本地拒绝时也可能同步抛错
s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
s.setblocking(False)
outcome = None
try:
    s.connect(("127.0.0.1", port))
    outcome = "in-progress"          # 没抛错也认为在握手中
except BlockingIOError as exc:
    print("[3] 非阻塞 connect -> BlockingIOError, errno:", exc.errno)
    assert exc.errno in (errno.EINPROGRESS, errno.EWOULDBLOCK, errno.EAGAIN)
    outcome = "in-progress"
except ConnectionRefusedError:
    print("[4] 部分平台本地拒绝会同步抛 ConnectionRefusedError")

if outcome == "in-progress":
    # fd 变为可写只代表"连接结束", 成败未知
    _, writable, _ = select.select([], [s], [], 1.0)
    assert writable, "连接结束应当变为可写"
    print("[5] fd 可写 = 连接结束(成败未知)")

    err = s.getsockopt(socket.SOL_SOCKET, socket.SO_ERROR)
    print("[6] SO_ERROR:", err, "->", errno.errorcode.get(err))
    assert err == errno.ECONNREFUSED
    # 读 SO_ERROR 后错误被清空, 后续 send 才会走正常报错路径
    try:
        s.send(b"x")
        raise AssertionError("应当失败")
    except OSError as exc:
        print("[7] 未连接的 send ->", type(exc).__name__)

s.close()
print("[8] 结论: 可写不等于成功; 成败必须 SO_ERROR 裁决, 竞速输家记得 close")
```

**追问**：1) `getsockopt(SO_ERROR)` 为什么只能读到一次错误？ pending 错误是内核挂在 socket 上的一次性状态：`SO_ERROR` 读取后内核把它清零，后续操作要么正常、要么产生新的错误。所以裁决代码必须把 `SO_ERROR` 的返回值立即绑定到变量并走分支，不要读两次（第二次恒为 0，会把失败误判成成功）。

2) 竞速连接（Happy Eyeballs 思路）里，输家 socket 的清理有什么坑？三个：① 必须显式 close（连 GC 依赖 ResourceWarning，见既有卡 Q5718）；② 若输家已进入 EINPROGRESS，close 会让内核继续把握手/取消做完，日志可能收到 RST，正常现象；③ 每个候选的 timeout 要单独计时，「总预算」与「单地址预算」分开，避免 IPv6 黑洞类场景拖满总预算（参见既有卡 Q5770 的串行账）。

## 背诵要点

- 非阻塞 connect 立即抛 `BlockingIOError(EINPROGRESS)`（本地拒绝也可能同步抛 `ConnectionRefusedError`），握手由内核异步完成。
- fd 可写只表示「连接结束」，成败必须 `getsockopt(SOL_SOCKET, SO_ERROR)` 裁决：0 成功、ECONNREFUSED 拒绝；SO_ERROR 读一次即清零。
- 竞速连接的输家必须 close 防泄漏；单地址预算与总预算分开计时。

## 复盘追问

- 为什么「可写就 send」偶发第一包就 BrokenPipeError？（可写也可能来自连接失败，未读 SO_ERROR 时错误在首次 send 才冒出）
- `SO_ERROR` 为什么不能读两次做双重确认？（pending 错误读后即清零，第二次恒为 0，会把失败读成成功）
