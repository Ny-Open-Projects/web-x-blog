---
title: "[Q5774] MSG_PEEK 预窥缓冲：不消费的协议分派与 MSG_DONTWAIT 的空缓冲语义"
date: 2026-11-25
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q5774 · MSG_PEEK 预窥缓冲：不消费的协议分派与 MSG_DONTWAIT 的空缓冲语义

> 难度：★★★★☆（P6） | 标签：socket、MSG_PEEK、MSG_DONTWAIT、协议分派、接收缓冲

基线：CPython 3.12.2，纯标准库；用 socketpair 实测预窥不消费、正式读取消费、单次非阻塞探测的空缓冲行为，并搭一个「窥前缀路由解析器」的最小分派器。

**问**：网关要在同一条端口上同时接 HTTP 和 RESP(Redis 协议)两种流量，靠首字节判断走哪个解析器。第一版实现是 `recv(1)` 读出首字节再「塞回去」，socket 没有 unrecv，只能把整段缓冲自己暂存转发，代码越写越乱；第二版改成 `recv(1, MSG_PEEK)`，但没人说清楚：预窥之后数据到底还在不在？再 recv 会不会拿到同一段？某个连接探测时对端还没发数据，预窥会不会把整个事件循环挂死？

**答**：

- **结论**：`recv(n, socket.MSG_PEEK)` 从接收缓冲**复制**前 n 字节返回，但**不从缓冲移除**：随后的 `recv` 仍从同一段数据开始，预窥多少次都一样。所以「窥前缀 → 分派 → 正式 recv」是一条合法链路：分派阶段零消费，缓冲原样留给解析器。空缓冲时 MSG_PEEK 与普通 recv 行为一致：阻塞 socket 挂死等待，非阻塞 socket 抛 `BlockingIOError`（EAGAIN）。解决「探测时不能挂」有两个开关：socket 设为非阻塞后 recv 直接抛 EAGAIN；或在**阻塞 socket 上单次**传 `MSG_DONTWAIT` 标志，这一次调用按非阻塞语义执行，socket 的整体阻塞属性不变。注意 MSG_DONTWAIT 是 Linux/BSD 的 socket 级标志（macOS 也支持），Windows 上不可用，跨平台要用 `setblocking(False)` + `select`。
- **取舍**：预窥适合「多协议复用端口、按首包路由」这类只读探测；代价是每次 peek 一次复制，热路径上**反复窥视大段缓冲**是浪费，窥的字节数只要够判断协议（1~8 字节），不要整段 peek。另一个坑：peek 只窥**接收缓冲里已有的数据**，TCP 分段意味着「窥 8 字节」可能只拿到 2 字节（首段未到齐），协议判定必须容忍「样本不足再等一次」，不能把「窥到的字节不足」当成未知协议。若判定依据是完整首行/首帧，用 `BufferedProtocol`（既有卡 Q5763）或先 peek 判协议、再交给带状态机的读取器。
- **实战**：网关分派的修复三件套：① `dispatch(sock)` 只 `peek(4)`，按前缀返回解析器名，返回 `"need-more"` 时交回事件循环等下一次就绪；② 分派结果缓存在连接对象上（`key.data.parser`），只判一次，后续数据直达解析器；③ 探测统一走「非阻塞 + EAGAIN 容忍」路径，杜绝任何阻塞点。上线后双协议端口稳定，分派逻辑 30 行内收口，且解析器可以单测（peek 链路与解析完全解耦）。

下面用 socketpair 实测预窥语义、正式消费、MSG_DONTWAIT 空缓冲行为与前缀分派。

```python
# MSG_PEEK: 预窥不消费; MSG_DONTWAIT: 单次非阻塞探测
import socket

a, b = socket.socketpair()
b.send(b"GET /a HTTP/1.1\r\n")
b.send(b"POST /b HTTP/1.1\r\n")

# 1) 预窥 1 字节: 判断协议, 缓冲不消费
first = a.recv(1, socket.MSG_PEEK)
print("[1] 预窥首字节:", first)
assert first == b"G"

# 2) 再窥更长的样本, 数据原样仍在缓冲
again = a.recv(16, socket.MSG_PEEK)
print("[2] 二次预窥:", again)
assert again.startswith(b"GET /a HTTP/1.1")

# 3) 正式 recv 才消费
line = a.recv(17)                       # 首行恰为 17 字节, recv 按可用量返回
print("[3] 正式读取:", line)
assert line == b"GET /a HTTP/1.1\r\n"
rest = a.recv(64)
print("[4] 缓冲剩余:", rest)
assert rest == b"POST /b HTTP/1.1\r\n"

# 4) 阻塞 socket + MSG_DONTWAIT: 缓冲空时单次非阻塞, 立即 EAGAIN
a.setblocking(True)
try:
    a.recv(16, socket.MSG_DONTWAIT | socket.MSG_PEEK)
    raise AssertionError("空缓冲应立即失败")
except BlockingIOError:
    print("[5] MSG_DONTWAIT 空缓冲 -> BlockingIOError(EAGAIN)")

# 5) 前缀分派: 只窥 4 字节, 判定后缓冲原样交给解析器
def dispatch(sock):
    try:
        head = sock.recv(4, socket.MSG_PEEK | socket.MSG_DONTWAIT)
    except BlockingIOError:
        return "need-more"
    if head[:1] in (b"G", b"P", b"H", b"O"):     # HTTP 方法族
        return "http"
    if head[:1] in (b"*", b"+", b"-", b":", b"$"):  # RESP 类型前缀
        return "resp"
    return "unknown"

c, d = socket.socketpair()
d.send(b"+OK\r\n")
verdict = dispatch(c)
print("[6] 前缀分派:", verdict)
assert verdict == "resp"
assert c.recv(5) == b"+OK\r\n"                    # 分派阶段零消费, 解析器拿到完整数据
print("[7] 分派后解析器拿到原样缓冲")

e, f = socket.socketpair()                        # 未发数据: need-more 分支
print("[8] 空缓冲分派:", dispatch(e))
assert dispatch(e) == "need-more"

a.close(); b.close(); c.close(); d.close(); e.close(); f.close()
print("[9] 结论: peek 只读不消费; 样本不足返回 need-more; 分派结果缓存到连接对象")
```

**追问**：1) 为什么「recv 后塞回去」的方案注定烂掉？ socket 没有撤销读取的 API，「塞回去」只能应用层自建暂存缓冲，于是读取路径出现两个事实源（内核缓冲 + 应用暂存），所有后续读取都要先合并两者；TCP 分段、半包、乱序到达会让暂存逻辑复杂度指数上升。MSG_PEEK 把「只读探测」留在内核缓冲这一份事实里，链路干净。

2) `MSG_DONTWAIT` 和 `setblocking(False)` 有什么区别？什么时候选哪个？前者是单次调用生效的标志，socket 整体阻塞属性不变，适合「大多数调用想阻塞、个别探测不阻塞」的路径；后者是 socket 级状态，之后所有调用都非阻塞，适合事件循环场景（配合 select）。注意 Windows 的 winsock 没有 MSG_DONTWAIT，跨平台服务统一用非阻塞 + 多路复用，不要依赖该标志。

## 背诵要点

- `recv(n, MSG_PEEK)` 复制缓冲前 n 字节且不移除，多次 peek 结果一致；正式 `recv` 才消费。
- 空缓冲时 peek 行为同普通 recv；阻塞 socket 单次探测用 `MSG_DONTWAIT`（Linux/BSD/macOS，Windows 无），抛 `BlockingIOError`(EAGAIN)。
- TCP 分段下 peek 可能拿不足判定字节，分派必须支持 need-more 再等；分派结果缓存到连接对象，只判一次。

## 复盘追问

- 「recv 后塞回去」为什么维护不下去？（应用暂存与内核缓冲成为两份事实源，半包/分段让合并逻辑失控）
- peek 判定协议时把「样本不足」当 unknown 会出什么问题？（慢客户端首包未到齐即被误判，应返回 need-more 交回事件循环等待）
