---
title: "[Q6271] Webhook 签名验证：HMAC 头、时间戳防重放与容错窗口"
date: 2026-11-25
categories: [PythonWeb后端]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6271 · Webhook 签名验证：HMAC 头、时间戳防重放与容错窗口

> 难度：★★★★★（P7） | 标签：Webhook、HMAC、防重放、时间戳、compare_digest

基线：CPython 3.12.2，纯标准库；用 `hmac`/`hashlib` 实现签名头（时间戳+body 一起签名），覆盖重放、时间窗过期、篡改与密钥轮换。

**问**：接入第三方支付的回调通知，对方文档要求验证签名。团队第一版只在处理器里校验「签名是否匹配 body」，安全评审提了三个问题：① 捕获一个合法请求原样重放，服务会怎么处理，能识别吗？② 签名到底应该覆盖哪些字节：body？URL？时间戳？③ 回调方服务器和我们的时钟有偏差，窗口收多紧会误杀正常回调？「重放」在 Webhook 场景下到底防的是什么攻击？

**答**：

- **结论**：标准做法是「**时间戳参与签名**」的签名头：`signature = HMAC(key, timestamp + "." + body)`，请求头带 `t=<timestamp>, v1=<sig>`。签名覆盖**最终收到的原始字节**（body 原文 + 时间戳），验证流程四步：① 解析头，超窗（如 |now - t| > 300s）直接拒绝，这是防重放的主闸，重放的老请求必然带着老时间戳；② 用收到的时间戳和原始 body 重算 HMAC；③ `hmac.compare_digest` 常量时间比较；④ 通过后还要查**已消费事件 ID**（幂等表/Redis SETNX），时间窗只能防「窗口外」重放，窗口内的重放靠业务幂等挡。只签 body 不签时间戳的方案，重放永远有效，等于没有防重放。
- **取舍**：窗口大小是「误杀 vs 重放风险」的权衡：窗口越大，时钟偏差容忍越好，但重放有效窗口也越长；300s 是常见起点，双方 NTP 正常时可收紧到 120s。验证要**用原始 body 字节**重算，框架解析成 dict 再重新序列化会因键顺序/空格漂移导致签名不匹配（与既有卡 Q6270 的教训同源），FastAPI 里要在依赖里读原始 `body`，Django 里用 `request.body`。另一个取舍是「拒绝 vs 拒签」：时间戳过期应回 4xx 让对端重发（它们会带新时间戳重新签），而签名不符说明密钥对不上或被篡改，重发也没用，应告警而不是让对端重试风暴。
- **实战**：事故复盘：某接入方偶发「签名验证失败」，排查发现网关**改写了 body**（透传时重新压缩/转码），签名对不上；修复是网关侧关闭对回调路径的 body 改写、服务侧在 ingress 层保存原始字节。第二起：重放攻击演练，攻击者重放 5 分钟内的扣款成功回调，时间窗挡住了窗口外的，窗口内的靠「事件 ID 去重表」挡住；两道闸缺一不可，评审结论写进接入文档。密钥轮换沿用 `kid` 双密钥并行期（参见既有卡 Q6270）。

下面实现签名头签发/验证，覆盖时间窗过期、重放、篡改与事件幂等。

```python
# webhook 签名: HMAC(key, ts + "." + body), 时间窗 + 事件幂等 双闸
import hashlib
import hmac
import json

SECRET = b"whsec-32-bytes-long-0000000000000"
WINDOW = 300                                  # 容错窗口 300s
consumed: set = set()                         # 已消费事件 ID(幂等闸), 生产用 Redis SETNX


def sign(payload: dict, ts: int, secret: bytes = SECRET) -> dict:
    body = json.dumps(payload, separators=(",", ":"), sort_keys=True)
    msg = f"{ts}.".encode() + body.encode("utf-8")
    sig = hmac.new(secret, msg, hashlib.sha256).hexdigest()
    return {"t": str(ts), "v1": sig, "body": body}


def verify(headers: dict, body: str, now: int, secret: bytes = SECRET):
    ts = int(headers["t"])
    if abs(now - ts) > WINDOW:
        return "stale", f"时间窗外: now={now} t={ts}"      # 让对端重发(带新时间戳)
    msg = f"{ts}.".encode() + body.encode("utf-8")
    expected = hmac.new(secret, msg, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, headers["v1"]):
        return "bad-signature", "签名不符(篡改或密钥不对)"  # 告警, 不宜让对端重试
    return "ok", "签名与时间窗通过"


def consume(headers: dict, body: str, now: int):
    status, detail = verify(headers, body, now)
    if status != "ok":
        return status, detail
    event_id = json.loads(body)["id"]
    if event_id in consumed:
        return "replayed", f"窗口内重放: {event_id}"        # 幂等闸
    consumed.add(event_id)
    return "ok", f"已消费 {event_id}"


now = 1_700_000_000
evt = {"id": "evt_001", "type": "payment.succeeded", "amount": 9900}

# 1) 正常回调
headers = sign(evt, ts=now)
status, detail = consume(headers, headers["body"], now)
print("[1] 正常回调:", status, detail)
assert status == "ok"

# 2) 窗口外重放: 旧时间戳 -> stale
old = sign(evt, ts=now - 600)
status, detail = consume(old, old["body"], now)
print("[2] 窗口外重放:", status, detail)
assert status == "stale"

# 3) 窗口内重放: 签名合法但事件已消费 -> replayed
headers2 = sign(evt, ts=now + 10)
status, detail = consume(headers2, headers2["body"], now)
print("[3] 窗口内重放:", status, detail)
assert status == "replayed"

# 4) 篡改 body: 签名不符
headers3 = sign(evt, ts=now)
tampered = headers3["body"].replace("9900", "99900")
status, detail = consume(headers3, tampered, now)
print("[4] 篡改 body:", status, detail)
assert status == "bad-signature"

# 5) 篡改时间戳: 旧 ts 配新签名, 一样过不了
headers4 = sign(evt, ts=now)
headers4["t"] = str(now - 3600)
status, detail = consume(headers4, headers4["body"], now)
print("[5] 只换时间戳:", status, detail)
assert status == "stale"

# 6) 新事件在窗口边缘(±窗口内)可用: 容错而非误杀
borderline = sign({"id": "evt_002", "type": "x"}, ts=now - 299)
status, _ = consume(borderline, borderline["body"], now)
print("[6] 窗口边缘事件:", status)
assert status == "ok"

print("[7] 结论: 时间戳必须进签名; 窗口挡旧重放, 事件幂等挡窗口内重放")
```

**追问**：1) 为什么时间戳过期应该让对端「重新签发重试」，而签名不符不该？过期是**正常漂移**（时钟偏差、网络延迟），对端用新时间戳重签即可恢复，回 4xx + 明确错误码让对端走正常重试；签名不符意味着密钥不一致或内容被篡改，重发必然还是失败，让它重试只会制造重试风暴（参见既有卡 Q7541 的重试风暴账），正确动作是拒绝 + 告警人工介入。错误分类驱动重试策略，这是 Webhook 接入设计的关键纪律。

2) 如果回调方无法保证时钟同步，有什么不依赖时钟的防重放方案？用**挑战/序号**模型：给每个接入方分配单调递增的事件 ID 或序号，服务端记录「已见最大序号」，只接受更大的；或者服务端先发一次性 nonce、回调必须携带并签名，nonce 表即幂等表。代价是引入状态存储与对端协作；时间戳方案的优势是**无状态、双方独立实现**，所以默认首选时间窗 + 事件幂等兜底，时钟不可信时才换序号模型。

## 背诵要点

- 签名覆盖 `HMAC(key, timestamp + "." + 原始body字节)`；时间戳不进签名 = 重放永远有效；验证必须对**原始字节**重算（框架重新序列化会漂移）。
- 双闸防重放：时间窗（默认 300s）挡窗口外旧重放，事件 ID 幂等表（SETNX）挡窗口内重放；缺一不可。
- 错误分类驱动处置：stale 回 4xx 让对端重签重试；bad-signature 告警人工介入，不进重试。

## 复盘追问

- 只校验「签名与 body 匹配」的 Webhook 防线漏了什么？（重放：同一签名可无限次重放；需要时间戳进签名 + 事件幂等表两道闸）
- 网关在回调链路上改写 body 会引发什么？（对端签名按原文计算，网关改写后服务端重算必然不匹配，表现为偶发签名失败；回调路径禁止 body 改写）
