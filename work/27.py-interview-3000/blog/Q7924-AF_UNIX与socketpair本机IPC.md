---
title: "[Q7924] AF_UNIX与socketpair本机IPC"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7924 · AF_UNIX与socketpair本机IPC

> 难度：★★★☆☆（P5） | 标签：AF_UNIX、socketpair、IPC、本机通信

**问**：同一台机器上进程间通信，`AF_UNIX` 域套接字比 TCP 回环快在哪？`socketpair` 和普通 `AF_UNIX` 监听怎么选？

**答**：结论：AF_UNIX 不走网络协议栈，没有 IP/TCP 头、路由、校验和与端口管理，数据在彼此的内核缓冲区间直接传递，吞吐更高、延迟更低，还能用文件系统权限控制谁能连（也支持 `SO_PEERCRED` 查对端身份，Linux）。限制是只能本机，抓包调试也不如 TCP 方便。
- **取舍**：`socketpair()` 直接返回一对已连接套接字，适合父子进程或线程对，不用路径与 accept；需要按名字让多个客户端发现连接时，用 `AF_UNIX` 监听 + accept。传文件描述符要用 Unix 的 `SCM_RIGHTS`；Windows 没有 AF_UNIX（旧版本）时退回命名管道或 TCP 回环。
- **实战**：侧车（sidecar）与本地管理面用 `/run/xxx.sock` 配 0600 权限；大并发用非阻塞 + selectors，连接关闭要处理 `recv` 返空。

```python
import os
import socket
import tempfile

# 1) socketpair: 一对已连接端点, 无需路径与 accept
a, b = socket.socketpair(socket.AF_UNIX, socket.SOCK_STREAM)
try:
    a.sendall(b"hello unix")
    assert b.recv(64) == b"hello unix"
    # 流式: 多条消息靠 recv 读取, 注意 TCP 式粘包需自行分帧
    a.sendall(b"one")
    a.sendall(b"two")
    got = b.recv(64)
    print("socketpair 收到:", got)
    assert got in (b"onetwo", b"one", b"two")
finally:
    a.close()
    b.close()

# 2) 命名 AF_UNIX 监听: 多客户端按路径连接
with tempfile.TemporaryDirectory() as td:
    path = os.path.join(td, "demo.sock")
    srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    cli = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    try:
        srv.bind(path)
        os.chmod(path, 0o600)
        srv.listen(1)
        cli.connect(path)
        conn, _ = srv.accept()
        conn.sendall(b"pong")
        assert cli.recv(16) == b"pong"
        conn.close()
        print("AF_UNIX 监听通信通过, 权限:", oct(os.stat(path).st_mode & 0o777))
    finally:
        srv.close()
        cli.close()
print("本机 IPC: socketpair 用于点对点, 命名 socket 用于服务发现")
```

**追问**：1) 为什么用 AF_UNIX 传 fd 需要 `SCM_RIGHTS` 而不是普通 send？(答：文件描述符是进程内表索引，必须由内核在发送进程取句柄、在接收进程新建表项，这是 ancillary data 的特殊能力) 2) `AF_UNIX` 的 `SOCK_STREAM` 和 `SOCK_DGRAM` 有什么差别？(答：STREAM 面向连接字节流（要分帧），DGRAM 保留消息边界但可能丢、需处理队列满，按协议特性选)

## 背诵要点

- AF_UNIX 跳过 TCP/IP 栈、不占端口、可配文件权限，只能本机。
- socketpair 点对点免路径；命名监听用于按路径发现；传 fd 用 SCM_RIGHTS。
- 流式同样有粘包要分帧；权限 0600 防同机越权。

## 复盘追问

- 为什么本地 sidecar 用 Unix socket 比 127.0.0.1 更安全？（提示：不走网络栈、不能被远端访问，文件权限控制连接，能查对端身份）
- 为什么把一段长消息直接 `sendall` 到 AF_UNIX stream，对端一次 recv 读不全？（提示：stream 是字节流无边界，需整长度循环读或分帧）
