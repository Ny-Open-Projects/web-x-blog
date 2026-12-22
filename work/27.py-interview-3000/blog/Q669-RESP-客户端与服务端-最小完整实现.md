---
title: "[Q669] RESP 客户端与服务端：最小完整实现"
date: 2026-11-17
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q669 · RESP 客户端与服务端：最小完整实现

> 难度：★★★☆☆ | 标签：RESP, Redis，协议实现

**问**：不引 redis 库，用标准库实现一个能跑 SET/GET/DEL/PING 的 Redis 风格服务端和客户端，核心代码路径是什么？

**答**：服务端：accept→读字节流→RespParser 喂数据→每解析出一个命令数组就 dispatch(内存 dict 执行)→把结果用 RESP 编码写回。客户端：命令编码为 bulk 数组发送，同步读一个回复解析。整个协议层就是 Q667 编码 + Q668 解析的组合，加上一个 dispatch 表。注意服务端要处理「一次 recv 带来多条命令」（管道预备）和连接关闭的清理。这个实现正是理解 redis-py 底层的捷径。

```python
# file: code/02_并发与网络工程/q669_resp_client.py
import socket
import threading

# —— 前置代码：RESP 解析器（与 Q668 相同；内嵌进来保证本卡可独立运行）——

class RespParser:
    """流式 RESP2 解析器: feed 任意切片, 输出完整值列表。"""

    def __init__(self) -> None:
        self.buf = b""

    def feed(self, data: bytes) -> list:
        self.buf += data
        out = []
        while True:
            value, consumed = self._parse(self.buf)
            if value is _INCOMPLETE:
                break
            out.append(value)
            self.buf = self.buf[consumed:]
        return out

    def _parse(self, buf: bytes) -> tuple:
        if not buf:
            return _INCOMPLETE, 0
        tag, body = buf[0:1], buf[1:]
        if tag in b"+-:":
            idx = body.find(b"\r\n")
            if idx < 0:
                return _INCOMPLETE, 0
            text = body[:idx].decode()
            n = idx + 2 + 1
            if tag == b"+":
                return text, n
            if tag == b"-":
                return RespError(text), n
            return int(text), n
        if tag == b"$":
            idx = body.find(b"\r\n")
            if idx < 0:
                return _INCOMPLETE, 0
            length = int(body[:idx])
            if length == -1:
                return None, idx + 2 + 1
            start = idx + 2                    # 载荷在 body 内的起点
            end = start + length + 2           # 载荷 + 尾部 CRLF (body 内)
            if len(body) < end:
                return _INCOMPLETE, 0          # 载荷未到齐
            return body[start: start + length], end + 1  # +1: 消耗含首字节标记
        if tag == b"*":
            idx = body.find(b"\r\n")
            if idx < 0:
                return _INCOMPLETE, 0
            count = int(body[:idx])
            if count == -1:
                return None, idx + 2 + 1
            pos = idx + 2 + 1
            items = []
            for _ in range(count):
                item, used = self._parse(buf[pos:])
                if item is _INCOMPLETE:
                    return _INCOMPLETE, 0
                items.append(item)
                pos += used
            return items, pos
        raise ValueError(f"未知 RESP 标记: {tag!r}")


class RespError(Exception):
    pass


_INCOMPLETE = object()


def encode_bulk(data: bytes) -> bytes:
    if data is None:
        return b"$-1\r\n"
    return b"$" + str(len(data)).encode() + b"\r\n" + data + b"\r\n"


def encode_command(*args: str) -> bytes:
    out = b"*" + str(len(args)).encode() + b"\r\n"
    for a in args:
        out += encode_bulk(a.encode())
    return out


store: dict = {}


def dispatch(cmd: list) -> bytes:
    """语义层: 命令 → RESP 回复。"""
    name = cmd[0].decode().upper()
    if name == "PING":
        return b"+PONG\r\n"
    if name == "SET" and len(cmd) >= 3:
        store[cmd[1]] = cmd[2]
        return b"+OK\r\n"
    if name == "GET" and len(cmd) >= 2:
        return encode_bulk(store.get(cmd[1]))
    if name == "DEL" and len(cmd) >= 2:
        return b":1\r\n" if store.pop(cmd[1], None) is not None else b":0\r\n"
    return f"-ERR unknown command {name}\r\n".encode()


def server(stop: threading.Event, port_box: list) -> None:
    srv = socket.socket()
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("127.0.0.1", 0))
    srv.listen(8)
    port_box.append(srv.getsockname()[1])
    srv.settimeout(0.2)
    while not stop.is_set():
        try:
            conn, _ = srv.accept()
        except socket.timeout:
            continue
        threading.Thread(target=serve_conn, args=(conn,), daemon=True).start()
    srv.close()


def serve_conn(conn: socket.socket) -> None:
    parser = RespParser()
    conn.settimeout(2)
    try:
        while True:
            data = conn.recv(4096)
            if not data:
                break
            for cmd in parser.feed(data):  # 一次可能解析出多条命令 (管道)
                if isinstance(cmd, list):
                    conn.sendall(dispatch(cmd))
    except (OSError, ValueError):
        pass
    finally:
        conn.close()


class RespClient:
    def __init__(self, host: str, port: int) -> None:
        self.sock = socket.create_connection((host, port), timeout=2)
        self.sock.settimeout(2)
        self.parser = RespParser()
        self.pending: list = []  # 未消费的回复队列

    def command(self, *args: str):
        self.sock.sendall(encode_command(*args))
        return self._read_reply()

    def _read_reply(self):
        while not self.pending:
            data = self.sock.recv(4096)
            if not data:
                raise ConnectionError("closed")
            self.pending.extend(self.parser.feed(data))
        reply = self.pending.pop(0)
        if isinstance(reply, RespError):
            raise reply
        return reply


if __name__ == "__main__":
    stop = threading.Event()
    box: list = []
    threading.Thread(target=server, args=(stop, box), daemon=True).start()
    while not box:
        import time
        time.sleep(0.01)

    c = RespClient("127.0.0.1", box[0])
    print("PING:", c.command("PING"))
    print("SET:", c.command("SET", "name", "redis-mini"))
    print("GET:", c.command("GET", "name"))
    print("GET missing:", c.command("GET", "nope"))
    print("DEL:", c.command("DEL", "name"))
    print("DEL again:", c.command("DEL", "name"))
    try:
        c.command("BOGUS")
    except RespError as e:
        print("错误传播:", e)
    c.sock.close()
    stop.set()
```

**追问**：1) 这套同步客户端改造成异步要动哪里？只换传输层（recv 换成 await reader.read，发送不变）,协议编解码层零改动，这也是协议与传输解耦的价值。2) 服务端 dispatch 要注意什么？单命令异常要回 -ERR 而不是崩掉处理循环；dispatch 用 dict 查表，未注册命令回 unknown command；写回要循环 send 补齐半写。3) 协议层与传输层的解耦怎么体现？RespParser/编码器不 import socket，输入输出都是 bytes 与结构；换 asyncio/WS 传输零改动，demo 的分层就是 redis-py 的分层方式，也是「协议可测性」的来源。4) 生产陷阱？一次 recv 带来多条命令只处理第一条；连接关闭没清理会话状态（泄漏）；回复类型与语义不匹配（SET 成功应回简单字符串 OK 而不是 bulk）。

---

## 背诵要点

- 服务端路径：accept → 读字节流 → RespParser 喂数据 → 每解析出命令数组就 dispatch(内存 dict 执行)→ RESP 编码写回；客户端把命令编码为 bulk 数组发送、同步读回复解析；协议层 = 编码（Q667）+ 解析（Q668）+ dispatch 表。
- 服务端要处理「一次 recv 带来多条命令」（管道预备）与连接关闭的会话清理；单命令异常回 -ERR 而不是崩掉处理循环。
- 协议层与传输层解耦：RespParser/编码器不 import socket，输入输出都是 bytes 与结构；换 asyncio/WS 传输零改动，这是协议可测性的来源，也是 redis-py 的分层方式。

## 复盘追问

- 同步客户端改造成异步要动哪里？（只换传输层 recv→await reader.read，协议编解码层零改动，体现分层价值）
- 回复类型与语义不匹配会怎样？（SET 成功应回简单字符串 OK 而不是 bulk；类型用错会让客户端按错的方式解析）
