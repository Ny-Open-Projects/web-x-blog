---
title: "[Q5511] TLS 1.3 0-RTT 重放风险与 ssl.SSLContext 配置"
date: 2026-11-19
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q5511 · TLS 1.3 0-RTT 重放风险与 ssl.SSLContext 配置

> 难度：★★★☆☆ | 标签：TLS，安全，心跳

**问**：TLS 1.3 的 0-RTT(early data)是什么？为什么说「0-RTT 数据天然可重放」，这对支付/下单类接口意味着什么？Python `ssl.SSLContext` 怎么控制它，服务端应该怎么防？

**答**：0-RTT 是 TLS 1.3 的恢复优化：会话恢复（PSK）时客户端可在握手完成前就带数据发送（early data），省一个 RTT。代价：**这批数据没有服务器随机数参与加密，协议层不防重放**：攻击者抓包后原样重发，服务器会当成合法请求再处理一次。对幂等接口无害，对「下单/转账」是灾难（重复扣款）。Python 侧控制：`ssl` 模块**没有任何 early-data 开关**（`dir(ssl)` 里连 early 字样都没有，客户端默认不发、服务端默认不收，想开也开不了），所以**服务端真正要防的是上游 LB/网关**把 0-RTT 终止后转发进来。防线：① 服务端（Nginx/Envoy）`ssl_early_data off`（Nginx 默认关，显式确认）；② 应用层幂等兜底（Idempotency-Key + 唯一约束，见 A102），**因为 0-RTT 重放无法在 TLS 层区分，幂等是最后真相**；③ 对敏感接口干脆禁用 TLS 1.3 会话恢复或不用会话票据。

```python
# 全部标准库（ssl/socket/subprocess），回环握手需要本机有 openssl 命令行
import socket
import ssl
import subprocess
import tempfile
import threading

# ---------- 客户端侧：配置面 ----------
ctx = ssl.create_default_context()          # 默认 PROTOCOL_TLS_CLIENT，TLS 1.3 已启用
try:
    import certifi                          # python.org 安装包不自带系统 CA，证书校验会报
    ctx.load_verify_locations(certifi.where())   # CERTIFICATE_VERIFY_FAILED，手工挂一份 CA 解决
except ImportError:
    pass
print("min/max:", ctx.minimum_version.name, ctx.maximum_version.name)
print("verify_mode:", ctx.verify_mode)      # CERT_REQUIRED(默认校验服务端证书)
# Python ssl 层没有任何 early-data 开关：客户端发不发、服务端收不收都暴露不出来
names = [n for n in dir(ssl) + dir(ssl.SSLSocket) + dir(ssl.SSLContext) if "early" in n.lower()]
print("ssl 层 early-data 相关属性:", names or "无 -> 默认不发也不收")


def probe_public(host="www.python.org"):
    """连公网看真实协商结果；离线或缺 CA 链时如实报告而不是崩。"""
    try:
        with socket.create_connection((host, 443), timeout=5) as sock:
            with ctx.wrap_socket(sock, server_hostname=host) as tls:
                return f"{tls.version()}，证书校验通过"
    except ssl.SSLCertVerificationError as e:
        return f"证书校验失败({e.verify_message})：本机 CA 链不全"
    except (OSError, ssl.SSLError) as e:
        return f"{type(e).__name__}：连不上，跳过公网探测"


print("公网探测:", probe_public())

# ---------- 服务端侧：配置审计 ----------
server_ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
print("默认已设 OP_NO_RENEGOTIATION:", bool(server_ctx.options & ssl.OP_NO_RENEGOTIATION))   # False，要自己加
server_ctx.options |= ssl.OP_NO_RENEGOTIATION       # 禁 TLS 1.2 及以下的重协商；TLS 1.3 本身已无重协商
print("显式设置后:", bool(server_ctx.options & ssl.OP_NO_RENEGOTIATION))

# ---------- 本机回环：自签证书走一遍 TLS 1.3 握手 ----------
work = tempfile.mkdtemp(prefix="tls_")
subprocess.run(
    ["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
     "-subj", "/CN=localhost", "-keyout", f"{work}/key.pem", "-out", f"{work}/cert.pem"],
    check=True, capture_output=True,
)
server_ctx.minimum_version = ssl.TLSVersion.TLSv1_3
server_ctx.load_cert_chain(f"{work}/cert.pem", f"{work}/key.pem")
client_ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
client_ctx.load_verify_locations(f"{work}/cert.pem")      # 信任这张自签证书


def serve(sock):
    conn, _ = sock.accept()
    with server_ctx.wrap_socket(conn, server_side=True) as tls:
        tls.send(f"server saw {tls.version()}".encode())


listener = socket.socket()
listener.bind(("127.0.0.1", 0))
listener.listen(1)
threading.Thread(target=serve, args=(listener,), daemon=True).start()
with socket.create_connection(listener.getsockname(), timeout=5) as sock:
    with client_ctx.wrap_socket(sock, server_hostname="localhost") as tls:
        print("回环握手:", tls.version(), "|", tls.recv(64).decode(), "| 会话恢复:", tls.session_reused)
```

**追问**：1) 为什么 0-RTT 不能像握手一样防重放？0-RTT 数据只用 PSK 派生密钥加密，没有服务器新鲜随机数参与，服务器无法区分「新请求」与「重放流」；协议设计者把防重放责任移交给应用语义。2) 什么业务可以放心开 0-RTT？纯读、幂等 GET(静态资源、搜索)；任何带副作用的 POST 都不该依赖 TLS 层防重放。3) 会话票据（ticket）和 0-RTT 什么关系？ticket 是 PSK 恢复的载体，0-RTT 建立在 PSK 恢复上；禁 ticket 即禁 0-RTT，但也失去一 RTT 恢复收益。

## 背诵要点
- 0-RTT = 会话恢复时握手前发数据，省 1 RTT；**协议层不防重放**，防重放责任移交应用。
- 副作用接口必须幂等兜底（Idempotency-Key + 唯一约束）；TLS 终止点默认关 early data 并显式审计。
- Python ssl 层不暴露 0-RTT 开关（默认不发也不收）：假设上游可能开了，应用按「可能重放」设计；整段请求重放任何 TLS 版本都防不了，幂等兜底与版本无关。

## 复盘追问
- 你的网关开了 0-RTT 提速，上线前 checklist 有哪些？（提示：接口幂等性全量审计、重放监控（同请求指纹计数）、灰度只开读路径）
- TLS 1.2 没有 0-RTT，是不是就没有重放问题？（提示：没有 0-RTT 只保证「数据必等握手完成才发」；攻击者把抓到的完整请求原样再发一遍，任何 TLS 版本都防不了，所以幂等兜底与版本无关。TLS 1.2 自己的坑是重协商漏洞 CVE-2009-3555，对应 `OP_NO_RENEGOTIATION`，TLS 1.3 已彻底移除重协商）
