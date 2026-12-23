---
title: "[Q7921] TCP长度前缀帧与pickle安全"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7921 · TCP长度前缀帧与pickle安全

> 难度：★★★☆☆（P5） | 标签：TCP、粘包、分帧、pickle、安全

**问**：TCP 上连续发多条 JSON 消息为什么会粘包？长度前缀帧怎么设计？为什么 `pickle` 不适合跨网络或跨版本传输？

**答**：结论：TCP 是字节流没有消息边界，一次 `sendall` 写两条消息、接收端一次 `recv` 可能读到一条半或两条粘连，必须自定分帧：常见是 4 字节大端长度 + 负载（TLV），接收端循环 `recv` 直到凑满长度再解析；加类型号与版本号便于扩展。
- **取舍**：`pickle` 能还原任意对象，但依赖类定义与模块路径，类改名/版本变化就反序列化失败；更致命的是反序列化会执行对象里的 `__reduce__`，不可信来源等于任意代码执行。可信且版本锁死的进程内部可用它省事，跨服务一律 JSON/protobuf 等无代码执行风险的格式。
- **实战**：写 `send_frame`/`recv_frame` 处理半包粘包，读取前校验长度上限（防单帧 4GB 大包打爆内存），payload 可加 CRC；`recv` 返回空表示对端关闭，要区分 EOF 与异常。

```python
import json
import socket
import struct

MAX_FRAME = 1 << 20  # 1MB 上限, 防恶意长度


def send_frame(sock, obj):
    payload = json.dumps(obj, ensure_ascii=False).encode("utf-8")
    header = struct.pack(">I", len(payload))
    sock.sendall(header + payload)


def recv_exact(sock, n):
    buf = bytearray()
    while len(buf) < n:
        chunk = sock.recv(n - len(buf))
        if not chunk:
            raise ConnectionError("对端关闭")
        buf += chunk
    return bytes(buf)


def recv_frame(sock):
    (size,) = struct.unpack(">I", recv_exact(sock, 4))
    if size > MAX_FRAME:
        raise ValueError(f"帧过大: {size}")
    return json.loads(recv_exact(sock, size).decode("utf-8"))


a, b = socket.socketpair()
try:
    # 两条消息一次 sendall 发出, 制造粘包
    p1 = json.dumps({"n": 1}, ensure_ascii=False).encode()
    p2 = json.dumps({"n": 2}, ensure_ascii=False).encode()
    a.sendall(struct.pack(">I", len(p1)) + p1 + struct.pack(">I", len(p2)) + p2)
    assert recv_frame(b) == {"n": 1}
    assert recv_frame(b) == {"n": 2}
    send_frame(a, {"ok": True, "msg": "中文"})
    assert recv_frame(b) == {"ok": True, "msg": "中文"}
finally:
    a.close()
    b.close()

# pickle 的安全反例: 反序列化会执行 __reduce__
import pickle


class Payload:
    def __reduce__(self):
        return (print, ("pickle 反序列化时执行了任意函数",))


raw = pickle.dumps(Payload())
_ = pickle.loads(raw)
print("结论: pickle 适用于可信数据; 网络传输用长度前缀 + JSON/protobuf")
```

**追问**：1) 为什么长度前缀读出的长度要限制上限？(答：恶意或错误的长度会令循环等待巨大内存分配，直接 OOM；上限要按业务协议定并超限即断连) 2) 大消息不适合用单帧怎么办？(答：分片协议：每片带消息 ID 与序号，接收端重组并限制总大小与并发重组的消息数，超时清理半成品)

## 背诵要点

- TCP 是字节流，必须分帧（长度前缀）；半包、粘包靠 `recv_exact` 循环解决。
- 帧头带长度上限、版本/类型号；payload 可加校验；EOF 与错误要区分。
- pickle 依赖模块与类，且反序列化可执行代码，不可信来源禁用；跨服务用 JSON/protobuf。

## 复盘追问

- 服务端偶发 `JSONDecodeError: Extra data`，为什么加长度前缀后消失？（提示：粘包导致一次读到两条 JSON 拼接）
- 为什么对外接口收到 pickle 数据即使签名通过也不安全？（提示：签名只保证来源，反序列化本身即代码执行风险，密钥泄露就接管）
