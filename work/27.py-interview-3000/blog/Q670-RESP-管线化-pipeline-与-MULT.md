---
title: "[Q670] RESP 管线化：pipeline 与 MULTI 的区别"
date: 2026-11-17
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q670 · RESP 管线化：pipeline 与 MULTI 的区别

> 难度：★★★☆☆ | 标签：pipeline, Redis, RTT 优化

**问**：Redis 的 pipeline 为什么能把批量写入提速一个数量级？它和 MULTI 事务是一回事吗？

**答**：pipeline 把 N 条命令一次性写出，服务端逐条执行后把 N 个回复连续写回，网络成本从 N 次 RTT 变 1 次，批量导入/查询的标准优化。与 MULTI 的区别：pipeline 只是「攒着发」，不保证原子性，中间可能插入其他客户端的命令；MULTI/EXEC 是服务端事务，命令入队后一起原子执行。还要注意 pipeline 不是越大越好：整包命令与回复都堆在内存，过大会打爆缓冲，一般按几百到几千条分批。下面实测串行与管线化的耗时差。

```python
# file: code/02_并发与网络工程/q670_resp_pipeline.py
import socket
import threading
import time

# —— 前置代码（与 Q668 / Q669 相同；内嵌进来保证本卡可独立运行）——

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


# —— 本卡主题：管线化 ——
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
        parser = RespParser()
        try:
            conn.settimeout(2)
            while True:
                data = conn.recv(65536)
                if not data:
                    break
                replies = b"".join(dispatch(cmd) for cmd in parser.feed(data))
                conn.sendall(replies)
        except OSError:
            pass
        finally:
            conn.close()
    srv.close()


def bench(port: int, n: int = 200) -> tuple:
    c = socket.create_connection(("127.0.0.1", port), timeout=3)
    c.settimeout(3)
    parser = RespParser()
    pending: list = []  # 未消费的回复队列 (feed 的返回值汇入, 消费时弹出)

    # 串行: 一发一收
    t0 = time.perf_counter()
    for i in range(n):
        c.sendall(encode_command("SET", f"k{i}", "v"))
        while not pending:
            pending.extend(parser.feed(c.recv(65536)))
        pending.pop(0)
    t_seq = time.perf_counter() - t0

    # 管线化: 全部命令一次写出, 再统一读回复
    parser2 = RespParser()
    pending2: list = []
    batch = b"".join(encode_command("SET", f"k{i}", "v") for i in range(n))
    t0 = time.perf_counter()
    c.sendall(batch)  # 1 次 RTT
    got = 0
    while got < n:
        if pending2:
            pending2.pop(0)
            got += 1
            continue
        pending2.extend(parser2.feed(c.recv(65536)))
    t_pipe = time.perf_counter() - t0
    c.close()
    return t_seq, t_pipe


if __name__ == "__main__":
    stop = threading.Event()
    box: list = []
    threading.Thread(target=server, args=(stop, box), daemon=True).start()
    while not box:
        import time
        time.sleep(0.01)
    t_seq, t_pipe = bench(box[0])
    print(f"串行 200 条: {t_seq * 1000:.1f}ms ({t_seq / 200 * 1000:.3f}ms/条)")
    print(f"管线 200 条: {t_pipe * 1000:.1f}ms ({t_pipe / 200 * 1000:.3f}ms/条)")
    print(f"提速约 {t_seq / max(t_pipe, 1e-9):.0f}x — 省掉的是 N-1 次 RTT")
    stop.set()
```

**追问**：1) 为什么真实 Redis 上 pipeline 提升比本例更夸张？本机回环 RTT 极小；真实网络 1ms RTT 下，200 条串行仅网络等待就 200ms，管线化仍是 1ms，加上服务端 epoll 唤醒次数减少，差距更大。2) pipeline 与 MULTI 的原子性差异有什么后果？pipeline 中间可插入其他客户端的命令，「读-改-写」序列仍会竞态，扣款类必须 MULTI/EXEC+WATCH(乐观锁)或 Lua 脚本；把 pipeline 当事务是经典事故源。3) 批量上限怎么定？命令与回复都整批驻留内存（客户端攒、服务端输出缓冲也攒）,过大打爆两端；几百到几千条分批，大 value 的 GET 批量要更小，同时盯 client-output-buffer-limit。4) 生产陷阱？fire-and-forget 攒几万条不取回复（内存爆+错误不可见）；异步客户端里多协程共用连接的 pipeline，回复按请求序错位归属；pipeline 里夹管理命令（EXEC 前的观测）导致语义混乱。

---

```mermaid
flowchart LR
    A[客户端攒 N 条命令] --> B[一次 write 全部发出]
    B --> C[服务端逐条执行]
    C --> D[回复连续写回]
    D --> E[客户端一次读全 N 个回复]
    F[串行模式 N 次 RTT] -.对比.-> A
    G[MULTI 事务] -.区别.-> A
    H[pipeline 不保证原子] --> A
```

---

## 背诵要点

- pipeline 把 N 条命令一次性写出、服务端逐条执行后 N 个回复连续写回，网络成本从 N 次 RTT 变 1 次，批量导入/查询标准优化；真实网络 1ms RTT 下 200 条串行仅等待就 200ms。
- 与 MULTI 的区别：pipeline 只是「攒着发」不保证原子性（中间可插入其他客户端命令）；MULTI/EXEC 是服务端事务原子执行，把 pipeline 当事务是经典事故源，扣款类必须 MULTI/EXEC + WATCH 或 Lua。
- pipeline 不是越大越好：整包命令与回复都驻留内存（客户端攒、服务端输出缓冲也攒），按几百到几千条分批，大 value 批量要更小，盯 client-output-buffer-limit。

## 复盘追问

- 异步客户端里多协程共用连接的 pipeline 有什么坑？（回复按请求序错位归属；要么独占连接要么按 opaque/序号配对）
- fire-and-forget 攒几万条不取回复会怎样？（内存爆且错误不可见；回复必须收割）
