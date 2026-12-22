---
title: "[Q6278] 防盗链：Referer 校验的边界与签名 URL 兜底"
date: 2026-11-25
categories: [PythonWeb后端]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6278 · 防盗链：Referer 校验的边界与签名 URL 兜底

> 难度：★★★★☆（P6） | 标签：Referer、防盗链、签名 URL、HMAC、资源保护

基线：CPython 3.12.2，纯标准库（`urllib.parse`/`hmac`/`hashlib`）；实现「Referer 白名单精确匹配 + 签名 URL(HMAC + 过期)」双防线，演练伪造 Referer 与盗链绕过。

**问**：站点的图片/音频资源被第三方站直接 `<img src>` 盗链，CDN 流量账单翻倍。第一版方案「Referer 不是本站就 403」，上线后三个问题：① Referer 为空（用户直接在地址栏打开、隐私模式、某些浏览器策略）被误杀，客诉；② 白名单匹配写的是 `"referer.startswith(domain)"`，`attacker.com/.example.com` 之类的字符串绕过；③ 有人指出「Referer 是客户端发的，随便伪造，这防线有什么用？」。Referer 校验的真实作用边界在哪？为什么必须有签名 URL 兜底？

**答**：

- **结论**：先厘清边界：Referer 校验防的是**「普通第三方站点白嫖嵌入」**：因为浏览器会自动带上真实 Referer，第三方站嵌入时改不了它（服务端渲染场景），所以对「减轻无门槛盗链」有效；但它**不防任何有心攻击者**（客户端可伪造任意 Referer，直接 curl 即可），也不该对空 Referer 一刀切，直开地址栏、隐私模式、`Referrer-Policy: no-referrer` 都会产生空值，策略上「空 Referer 放行（宽松）」或「拒绝（严格）」要按资源敏感度选。**真正的资源控制是签名 URL**：`https://cdn.example.com/a.jpg?exp=<过期>&sig=<HMAC(key, path+exp)>`，签名由服务端计算、嵌在 URL 里，「能不能访问」由签名裁决，与请求方头字段无关；Referer 校验降级为「第一道便宜的过滤」。白名单匹配必须做**域名精确/子域白名单**：解析 host 后比对 `host == d or host.endswith("." + d)`，绝不能用 startswith 匹配整串。
- **取舍**：签名 URL 的参数设计：覆盖 `path + exp`（过期时间戳）+ 必要时 `ip`（绑源 IP）与 `uid`；过期时长按资源类型定，图片 10 分钟、视频点播按播放时长、下载按预期完成时间；失效立即 403 而不是静默截断。验证用 `hmac.compare_digest`（防时序）。CDN 场景把签名验证下沉到边缘（CDN 支持远程鉴权或本地算 HMAC），回源压力最小。另一层取舍是「用户体验 vs 强控」：签名 URL 过期后页面里的旧链接 403，要配合「服务端页面渲染时实时签发短签名」的模板层；对登录后的私有资源用会话绑定（uid 进签名）而不是全局密钥，密钥泄露的影响面最小化。
- **实战**：盗链治理的落地顺序：① CDN 层先开 Referer 白名单（含空 Referer 放行策略 + 域名精确匹配修正），当天流量降 70%，挡住了「无脑嵌入」的大头；② 对热点大文件补签名 URL(10 分钟过期，边缘鉴权)，盗链脚本彻底失效；③ 监控「403 + 有效签名但 Referer 异常」的组合信号识别定向攻击。客诉修复：直开图片页的用户走「资源详情页 + 页内实时签发」，不再依赖 Referer。复盘结论写进规范：**Referer 是过滤不是鉴权；鉴权一律签名 URL**。

下面实现双防线：精确域名匹配、Referer 过滤、签名 URL 签发与验证（含过期与篡改）。

```python
# 防盗链双防线: Referer 白名单(过滤) + 签名 URL(鉴权)
import hashlib
import hmac
import time
from urllib.parse import urlsplit, quote

SIGN_KEY = b"cdn-sign-key-32-bytes-00000000000"
ALLOWED_DOMAINS = {"example.com", "cdn.example.com"}


def referer_verdict(referer: str, allow_empty: bool = True) -> str:
    """第一道过滤: 空值策略 + 域名精确/子域匹配"""
    if not referer:
        return "allow" if allow_empty else "deny"
    host = urlsplit(referer).hostname
    if not host:
        return "deny"
    host = host.lower()
    for domain in ALLOWED_DOMAINS:
        if host == domain or host.endswith("." + domain):    # 子域白名单, 非前缀匹配
            return "allow"
    return "deny"


def sign_url(path: str, exp_ts: int, uid: str = "") -> str:
    """签名 URL: HMAC(key, path + exp + uid), 裁决不依赖任何请求头"""
    msg = f"{path}:{exp_ts}:{uid}".encode()
    sig = hmac.new(SIGN_KEY, msg, hashlib.sha256).hexdigest()[:32]
    return f"{path}?exp={exp_ts}&uid={quote(uid)}&sig={sig}"


def verify_url(url: str, now: int, uid: str = "") -> str:
    path, _, query = url.partition("?")
    params = dict(p.split("=", 1) for p in query.split("&"))
    if now > int(params["exp"]):
        return "expired"
    msg = f"{path}:{params['exp']}:{uid}".encode()
    expected = hmac.new(SIGN_KEY, msg, hashlib.sha256).hexdigest()[:32]
    if not hmac.compare_digest(expected, params["sig"]):
        return "bad-signature"
    return "ok"


# 1) Referer 过滤: 正常/子域/盗链/伪造域
cases = [
    ("https://www.example.com/gallery", "allow"),      # 主域子域
    ("https://blog.example.com/post/1", "allow"),      # 合法子域
    ("https://attacker.com/embed", "deny"),            # 明确盗链
    ("https://example.com.attacker.io/x", "deny"),     # 伪装域(后缀拼接, 非 example.com 子域)
    ("https://notexample.com/a", "deny"),              # 前缀伪装(startswith 会误放行)
    ("", "allow"),                                     # 空Referer: 宽松策略放行
]
for ref, want in cases:
    got = referer_verdict(ref)
    print(f"[1] {ref!r:45} -> {got}")
    assert got == want

# 2) Referer 可被任意伪造: 过滤层不承担鉴权
print("[2] 客户端伪造 Referer: curl -H 'Referer: https://www.example.com/' 即可绕过过滤层")
assert urlsplit("https://attacker.com").hostname == "attacker.com"

# 3) 签名 URL: 签发 -> 正常访问
now = 1_800_000_000
url = sign_url("/media/photo/big.jpg", exp_ts=now + 600)
print("[3] 签名 URL:", url)
assert verify_url(url, now) == "ok"

# 4) 过期: 到点即 403
print("[4] 过期访问:", verify_url(url, now + 601))
assert verify_url(url, now + 601) == "expired"

# 5) 篡改 path/exp: 签名不符
tampered = url.replace("big.jpg", "premium.jpg")
print("[5] 篡改 path:", verify_url(tampered, now))
assert verify_url(tampered, now) == "bad-signature"

# 6) uid 绑定: 换用户访问他人签名链接 -> 失败(私有资源隔离)
private = sign_url("/media/secret.zip", exp_ts=now + 600, uid="u-42")
print("[6] 本人访问:", verify_url(private, now, uid="u-42"),
      "| 他人访问:", verify_url(private, now, uid="u-99"))
assert verify_url(private, now, uid="u-42") == "ok"
assert verify_url(private, now, uid="u-99") == "bad-signature"

# 7) 组合裁决: 过滤层挡大头, 鉴权层兜底
def gate(referer: str, url: str, now: int) -> str:
    if referer_verdict(referer) == "deny":
        return "403 (referer)"
    verdict = verify_url(url, now)
    return {"ok": "200", "expired": "403 (expired)", "bad-signature": "403 (signature)"}[verdict]

r1 = gate("https://www.example.com/gallery", url, now + 601)   # 合法Referer + 过期签名
r2 = gate("", url, now)                                        # 空Referer + 有效签名
print("[7] 合法Referer+过期签名:", r1, "| 空Referer+有效签名:", r2)
assert r1 == "403 (expired)"
assert r2 == "200"
assert gate("https://attacker.com/embed", url, now) == "403 (referer)"

print("[8] 结论: Referer 是便宜过滤不是鉴权; 签名 URL(HMAC+过期+uid)才是资源控制")
```

**追问**：1) 为什么「空 Referer 放行」还是「拒绝」要按资源敏感度选？放行的理由：正常用户直开地址栏、隐私模式、`no-referrer` 策略都会产生空值，拒绝误伤真实流量；拒绝的理由：公开资源加签名 URL 后，空 Referer 通常来自脚本化抓取，收紧能减少带宽滥用。原则：有签名 URL 兜底时选宽松（过滤层只挡「明确第三方域」）；无签名兜底（纯静态小图）时可严格，但要给被误杀用户一条「详情页」路径，用产品流程补防线，而不是放任误杀。

2) 签名 URL 的密钥泄露影响面与轮换怎么做？全局密钥泄露 = 任意签发，影响面最大，所以：① 密钥只存在于签发服务（CDN 边缘可下发公钥式验证，HMAC 无非对称方案时用「边缘定时拉取密钥版本」）；② 按「资源类别/渠道」分密钥（图片、视频、下载分开），泄露时只轮换对应类；③ 轮换用「双密钥并行验证窗口」（新签发用 v2，验证同时接受 v1 到过期为止），与既有卡 Q6270 的 kid 轮换同构；④ 签名加 uid 绑定可以让「单用户泄露」只影响该用户的链接。

## 背诵要点

- Referer 校验防「无门槛嵌入盗链」（浏览器自动带真实 Referer，第三方服务端渲染改不了），但不防伪造，它是过滤层不是鉴权层。
- 域名匹配解析 host 后 `host == d or host.endswith("." + d)`，禁止对整串 startswith(伪装域绕过)；空 Referer 策略按资源敏感度选并留产品路径。
- 鉴权一律签名 URL：`HMAC(key, path+exp+uid)` + `compare_digest` + 过期 403；私有资源绑 uid，密钥分类分密钥并双密钥轮换。

## 复盘追问

- 「Referer 校验 + startswith 匹配」的绕过姿势有哪些？（`https://example.com.attacker.io`、`https://notexample.com` 等整串前缀命中；必须解析 host 做精确/子域匹配）
- 为什么签名 URL 才是资源控制而 Referer 不算？（签名由服务端计算且嵌在 URL 中，裁决与请求头无关；Referer 完全由客户端可控，可被任意伪造）
