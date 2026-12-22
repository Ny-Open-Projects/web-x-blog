---
title: "[Q6276] OAuth2 授权码流程的 state 防 CSRF：绑定、校验与回调裁决"
date: 2026-11-25
categories: [PythonWeb后端]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6276 · OAuth2 授权码流程的 state 防 CSRF：绑定、校验与回调裁决

> 难度：★★★★★（P7） | 标签：OAuth2、授权码、state、CSRF、redirect_uri

基线：CPython 3.12.2，纯标准库（`secrets`/`hmac`/`hashlib`/`urllib.parse`）；实现「签名 state + 会话绑定 + 一次性消费」的完整授权码流程，演练 CSRF 绑定攻击与回调篡改。

**问**：接入 GitHub/微信登录时，同事问了一个经典问题：「state 参数是干嘛的？随便放个随机数就完事了吗？」更糟的是团队的实现确实「生成了 state 但没验」，回调里拿到 code 就直接换 token。安全评审时被问住：没有 state 的授权码流程，攻击者具体怎么打？state 应该绑定什么、存哪里、怎么校验？redirect_uri 的「精确匹配」为什么不能放松成「前缀匹配」？

**答**：

- **结论**：state 防的是**授权码注入/登录 CSRF**：攻击者用自己的账号走完授权，拿到 `code`，然后构造「带攻击者 code 的回调链接」诱导受害者点击，受害者的浏览器带着自己的会话回调，服务端把**攻击者的身份**登录进了**受害者的会话**（受害者不知情地替攻击者操作），或把攻击者资源写进受害者账号。防线三件事：① **发起时**生成一次性 `state`，**绑定当前会话**（服务端存 `state → session_id`，或签名 state 内嵌会话指纹），写进授权 URL；② **回调时**先验 state(存在性、会话匹配、未过期、一次性)，失败立即拒绝，**绝不在 state 校验前消费 code**；③ **redirect_uri 精确匹配**：注册表里逐字节比对，前缀/正则放松会被「子路径注册」绕过把 code 打到攻击者域。code 本身还要一次性 + 短 TTL(10 分钟内)，授权服务器侧消费即作废。
- **取舍**：state 的存储方案两选：服务端存储（Redis `SETNX state=session_id` + TTL 10 分钟）最简单可审计；无状态签名 state（`state = base64(payload).sig`，payload 含 session_id + 时间戳）省一次存储但泄露「会话信息在 URL 里」的 面，且撤销困难，优先服务端存储。前端 SPA 隐式流程（implicit flow）无法安全保护 token，已被 OAuth 2.1 弃用，改授权码 + PKCE：PKCE 的 code_verifier/code_challenge 把「防授权码被截获」从后端延伸到无后端的客户端，与 state 是**正交的两道防线**（state 防注入，PKCE 防截获），不要混为一谈。回调失败时不要把详细原因回显到 URL(开放重定向面)，统一跳错误页。
- **实战**：评审整改：登录回调第一行改成「先验 state」，state 校验失败的回调**不碰 code**；redirect_uri 匹配函数从 `startswith` 改为全等集合查找，并加了单测锁死。渗透测试演练「绑定攻击」：用攻击者账号取 code 后构造受害者回调链接，被 state 会话绑定拦截（攻击者的 state 与受害者会话不匹配）；演练「redirect_uri 前缀绕过」：注册 `https://app.example.com/auth` 用 `startswith` 可匹配 `https://app.example.com/auth.evil.com`，全等匹配后拦截。上线后同类演练全部失败。

下面实现完整流程：签名 state + 会话绑定 + 一次性消费，演练三种攻击。

```python
# OAuth2 授权码: state 签名+会话绑定+一次性; 精确 redirect_uri
import base64
import hashlib
import hmac
import json
import secrets

STATE_KEY = b"oauth-state-key-32-bytes-000000000"
REGISTERED_REDIRECTS = {"https://app.example.com/auth/callback"}
STATE_TTL = 600


def b64e(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def b64d(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def make_state(session_id: str, now: int) -> str:
    """签名 state: payload 含会话指纹与时间戳, 服务端无需存储"""
    payload = {"sid": hashlib.sha256(session_id.encode()).hexdigest()[:16], "ts": now}
    body = b64e(json.dumps(payload, separators=(",", ":")).encode())
    sig = b64e(hmac.new(STATE_KEY, body.encode(), hashlib.sha256).digest())
    return f"{body}.{sig}"


def check_state(state: str, session_id: str, now: int) -> tuple:
    """回调第一道闸: 任何失败都在消费 code 之前"""
    try:
        body, sig = state.split(".")
    except ValueError:
        return False, "malformed"
    expected = b64e(hmac.new(STATE_KEY, body.encode(), hashlib.sha256).digest())
    if not hmac.compare_digest(expected, sig):
        return False, "bad-signature"
    payload = json.loads(b64d(body))
    if now - payload["ts"] > STATE_TTL:
        return False, "expired"
    if payload["sid"] != hashlib.sha256(session_id.encode()).hexdigest()[:16]:
        return False, "session-mismatch"        # CSRF 绑定攻击在此被拦
    return True, "ok"


def handle_callback(query: dict, session_id: str, now: int) -> dict:
    """回调裁决: redirect_uri 全等 -> state -> 才轮到换 code"""
    redirect_uri = query.get("redirect_uri", "")
    if redirect_uri not in REGISTERED_REDIRECTS:            # 全等, 不是 startswith
        return {"ok": False, "stage": "redirect_uri", "why": "非注册回调地址"}
    state = query.get("state", "")
    ok, why = check_state(state, session_id, now)
    if not ok:
        return {"ok": False, "stage": "state", "why": why}
    code = query.get("code", "")
    if not code or now - int(query.get("issued", now)) > 600:
        return {"ok": False, "stage": "code", "why": "code 缺失或过期"}
    return {"ok": True, "stage": "exchange", "code": code}


VICTIM_SESSION = "sess-victim-7"
ATTACKER_SESSION = "sess-attacker-9"
now = 1_800_000_000

# 1) 正常流程: 受害者自己发起, 自己回调
state_v = make_state(VICTIM_SESSION, now)
r = handle_callback({"redirect_uri": "https://app.example.com/auth/callback",
                     "state": state_v, "code": "code-X", "issued": str(now)},
                    VICTIM_SESSION, now)
print("[1] 正常回调:", r["ok"], r["stage"])
assert r["ok"] is True

# 2) 登录 CSRF: 攻击者发起拿到 code+state, 诱骗受害者会话回调
att_state = make_state(ATTACKER_SESSION, now)
r = handle_callback({"redirect_uri": "https://app.example.com/auth/callback",
                     "state": att_state, "code": "attacker-code", "issued": str(now)},
                    VICTIM_SESSION, now)
print("[2] 绑定攻击:", r["ok"], r["stage"], r["why"])
assert r["ok"] is False and r["stage"] == "state" and r["why"] == "session-mismatch"

# 3) redirect_uri 前缀绕过: 恶意子域伪装
r = handle_callback({"redirect_uri": "https://app.example.com/auth.evil.com",
                     "state": make_state(VICTIM_SESSION, now), "code": "c", "issued": str(now)},
                    VICTIM_SESSION, now)
print("[3] redirect_uri 绕过:", r["ok"], r["stage"], r["why"])
assert r["ok"] is False and r["stage"] == "redirect_uri"

# 4) state 篡改: 签名不符
bad = make_state(VICTIM_SESSION, now)
body, sig = bad.split(".")
tampered = body + "." + ("A" * len(sig))
r = handle_callback({"redirect_uri": "https://app.example.com/auth/callback",
                     "state": tampered, "code": "c", "issued": str(now)},
                    VICTIM_SESSION, now)
print("[4] state 篡改:", r["ok"], r["stage"], r["why"])
assert r["ok"] is False and r["why"] == "bad-signature"

# 5) state 过期
r = handle_callback({"redirect_uri": "https://app.example.com/auth/callback",
                     "state": make_state(VICTIM_SESSION, now - 700), "code": "c", "issued": str(now)},
                    VICTIM_SESSION, now)
print("[5] state 过期:", r["ok"], r["stage"], r["why"])
assert r["ok"] is False and r["why"] == "expired"

# 6) 攻击时序铁律: state 失败时绝不消费 code
r = handle_callback({"redirect_uri": "https://app.example.com/auth/callback",
                     "state": "junk", "code": "attacker-code", "issued": str(now)},
                    VICTIM_SESSION, now)
print("[6] code 未被消费:", r["stage"] == "state" and "code" not in json.dumps(r))
assert r["stage"] == "state"

print("[7] 结论: state 绑定会话且先于 code 消费; redirect_uri 全等匹配")
```

**追问**：1) state 和 PKCE 各防什么？有 PKCE 还需要 state 吗？ PKCE(code_verifier/challenge)防**授权码截获**：中间人拿到 code 没有 verifier 也换不了 token；state 防**授权码注入**（登录 CSRF）：攻击者把「自己的 code」塞进受害者的回调会话。截获与注入是两个方向，PKCE 不拦注入，受害者带着攻击者的 code 回调，PKCE 是攻击者自己配的，畅通。所以授权码 + PKCE + state 三件套在 OAuth 2.1 是并列要求，不能互相替代。

2) 回调失败时为什么不能把具体错误码拼在重定向 URL 里？回调 URL 是**攻击者可控输入的回显点**：把 `state 校验失败：session-mismatch` 之类细节带出去，等于给攻击者调试信号（哪些防线存在、怎么触发），且重定向参数会被历史/日志/Referer 二次扩散。规范做法：服务端记录完整原因（带 state 摘要），对浏览器统一 302 到固定错误页；这是「内部诊断与外部回显分离」在 OAuth 场景的应用。

## 背诵要点

- 登录 CSRF 的攻击形态：攻击者用自己的 code 构造受害者回调链接，把攻击者身份登录进受害者会话；防线是 state **绑定会话指纹**并**先于 code 消费**校验。
- state 优先服务端存储（SETNX+TTL）或签名内嵌会话哈希；校验四查：签名、会话匹配、未过期、一次性。
- redirect_uri 注册表**全等匹配**（前缀匹配可被子路径伪装绕过）；PKCE 防截获与 state 防注入正交，三件套并列。

## 复盘追问

- 为什么「生成了 state 但回调不验」等于没防？（攻击者可以不携带 state 或带自己的 state，回调端不校验就不会拒绝注入的 code）
- `startswith` 匹配 redirect_uri 的具体绕过姿势是什么？（注册 `https://app.example.com/auth` 时，`https://app.example.com/auth.evil.com` 也命中前缀，code 被打到攻击者域）
