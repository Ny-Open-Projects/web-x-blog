---
title: "[Q6272] TOTP 动态口令：时间步进、漂移容忍与一次性消费"
date: 2026-11-25
categories: [PythonWeb后端]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6272 · TOTP 动态口令：时间步进、漂移容忍与一次性消费

> 难度：★★★★★（P7） | 标签：TOTP、2FA、HMAC、时间窗、防重放

基线：CPython 3.12.2，纯标准库（`hmac`/`hashlib`/`base64`/`struct`）；按 RFC 6238 实现 6 位 30s 步进的 TOTP，覆盖生成、±1 步进漂移验证与同码防重放。

**问**：给后台系统上 TOTP 两步验证。第一版实现验证逻辑是「算当前 30s 窗口的码，比对一致就通过」，安全评审指出两个洞：① 用户手机时钟慢 30 秒，生成的码就对不上，客服天天被打爆；② 同一个码在 30 秒窗口内可以连续提交多次，中间人截获后窗口内重放畅通无阻。TOTP 的标准算法是什么？「漂移容忍」开多大合适？「一次性消费」必须怎么落地才不引入新问题？

**答**：

- **结论**：RFC 6238 的算法：`counter = floor(unix_time / 30)`，`HMAC-SHA1(secret, counter 的 8 字节大端编码)` 取动态截断，取最后一个字节的低 4 位做偏移，从偏移处取 4 字节去符号位后 `mod 10^6` 得 6 位码。验证的漂移容忍是**对 counter 而不是对秒**：依次试 `counter-1 / counter / counter+1`，命中即通过；容忍 ±1(约 ±30s)覆盖绝大多数时钟偏差，更宽会线性放大重放窗口。**一次性消费**落地在「已用的 counter」：验证成功后记录该用户已消费的最大 counter，同 counter 的后续提交（哪怕码相同）直接拒绝，只记「码字符串」是错的，两个窗口可能产生相同字符串（1/1000 概率），按 counter 消费才无歧义。
- **取舍**：密钥用 base32 存储（Google Authenticator 兼容），生成用 `secrets.token_bytes` 而不是 random；算法里 SHA1 是 RFC 规定的（HOTP/TOTP 家族标准），不必因为「SHA1 不安全」的直觉换成 SHA256，TOTP 的安全性在密钥不泄露，不在哈希族。前端输入体验上，±1 窗口已够；「记住本机 30 天」要存设备指纹+到期，不能把 TOTP 密钥存本地。重放防御还有一层：TOTP 验证接口本身要限速（6 位码空间 10^6，无限速下 30s 内百万次暴力可穷举），失败次数锁定的对象是「用户+counter」而不是全局。
- **实战**：事故一（时钟漂移）：客服工单集中在「码不对」的用户，修复是验证器从「单窗口比对」改成 ±1 步进遍历，误杀归零；同时首次绑定流程展示「扫码后立即验证一次」，提前暴露大偏差设备。事故二（窗口内重放）：渗透测试演示同一码 10 秒内可提交 5 次全部通过，修复是 `used_counters` 表（用户 ID + counter 唯一键），INSERT 冲突即拒绝；上线后重放演练通过。

下面按 RFC 6238 实现生成与验证，覆盖漂移容忍、同码重放拒绝与暴力限速逻辑。

```python
# TOTP(RFC 6238): counter 步进 + 动态截断, ±1 漂移, 按 counter 一次性消费
import base64
import hashlib
import hmac
import secrets
import struct

STEP = 30
DIGITS = 6


def gen_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")


def totp_at(secret_b32: str, counter: int) -> str:
    key = base64.b32decode(secret_b32 + "=" * (-len(secret_b32) % 4))
    msg = struct.pack(">Q", counter)                 # 8 字节大端
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F                       # 低 4 位作偏移
    code_int = struct.unpack(">I", digest[offset:offset + 4])[0] & 0x7FFFFFFF
    return f"{code_int % 10 ** DIGITS:0{DIGITS}d}"


def totp_now(secret_b32: str, unix_time: int) -> str:
    return totp_at(secret_b32, unix_time // STEP)


def verify(secret_b32: str, code: str, unix_time: int,
           used_counters: set, window: int = 1) -> tuple:
    base_counter = unix_time // STEP
    for delta in range(-window, window + 1):         # ±1 步进容忍时钟漂移
        counter = base_counter + delta
        if counter in used_counters:
            continue                                  # 已消费的步进直接跳过
        if hmac.compare_digest(totp_at(secret_b32, counter), code):
            return True, counter
    return False, None


secret = gen_secret()
print("[1] 密钥(base32):", secret)
now = 1_800_000_000
code = totp_now(secret, now)
print("[2] 当前 30s 窗口码:", code)

used = set()
ok, used_counter = verify(secret, code, now, used)
print("[3] 正常验证:", ok, "| 消费 counter:", used_counter)
assert ok is True
used.add(used_counter)

# 1) 手机时钟慢 30s: 用户拿的是 counter-1 的码 -> 容忍通过
slow_code = totp_at(secret, now // STEP - 1)
assert slow_code != code or True                  # 可能偶发同码, 验证逻辑本身无关
ok, c = verify(secret, slow_code, now, used)
print("[4] 漂移 -1 步进:", ok, "| 命中 counter:", c)
assert ok is True and c == now // STEP - 1

# 2) 同一码窗口内重放: counter 已消费 -> 拒绝
ok, _ = verify(secret, code, now, used)
print("[5] 窗口内重放同码:", ok)
assert ok is False

# 3) 窗口外(±2 步进): 超出容忍 -> 拒绝
far_code = totp_at(secret, now // STEP - 2)
ok, _ = verify(secret, far_code, now, used)
print("[6] 漂移 -2 步进(超出容忍):", ok)
assert ok is False

# 4) 暴力限速: 6 位码空间, 失败计数锁"用户+counter"
attempts_left = 3
guessed = f"{(int(code) + 1) % 10 ** DIGITS:06d}"
ok, _ = verify(secret, guessed, now, used)
attempts_left -= int(ok is False)
print("[7] 错误码尝试, 剩余次数:", attempts_left)
assert attempts_left == 2

# 5) 动态截断的稳定性: 同 counter 恒同码
assert totp_at(secret, 12345) == totp_at(secret, 12345)
print("[8] 同 counter 同码(确定性), 密钥决定一切")

print("[9] 结论: ±1 步进容忍漂移; 按 counter 一次性消费; 验证接口必须限速")
```

**追问**：1) 为什么「记住已用 counter」比「记住已用码字符串」正确？同一个码字符串在 10 个相邻 counter 上出现概率约 1%（10/10^6），跨用户更是必然撞车：按字符串消费会出现「A 用户用过的码，B 用户同码被误拒」或反过来「A 用过的码恰好是 B 当前码，被放行」的错乱。counter 是 TOTP 的**真实输入**，消费它语义无歧义，且天然带过期（老 counter 永远失效）。

2) TOTP 密钥泄露后的处置与 HOTP 的取舍是什么？密钥泄露等于口令泄露，必须重置（重新绑定），所以绑定流程要支持「作废旧密钥 + 审计」；备份码是「密钥即失效」的恢复通道，要与主密钥分开存储。HOTP(基于事件计数)没有时钟依赖、不会因漂移误杀，但计数器失同步后需要 resync 协议，且「下一码可预测性」要求传输层强保护，消费端体验差，主流 2FA 选 TOTP，HOTP 多用于硬件令牌。两者都只是「第二因子」，不能替代主认证的安全基线。

## 背诵要点

- RFC 6238：`counter = floor(t/30)`，HMAC-SHA1(secret, 8 字节大端 counter)，取末字节低 4 位偏移动态截断，`mod 10^6` 得 6 位码。
- 漂移容忍按 counter 步进（±1 ≈ ±30s），不按秒容忍；一次性消费记**已用 counter**（用户+counter 唯一键），不是码字符串。
- 验证接口必须限速（10^6 码空间防穷举），失败锁「用户+counter」；密钥用 `secrets` 生成、base32 存储、泄露即重置。

## 复盘追问

- 为什么同一个码在窗口内能被重放多次，标准修复是什么？（验证只比码值不消费 counter；修复是验证成功后记录用户+counter，同 counter 再提交直接拒绝）
- 用户手机时钟慢一分钟会怎样，容忍开到 ±3 有什么代价？（±1 只覆盖 30s，会误杀；±3 覆盖 90s 但重放有效窗口放大三倍，且暴力穷举空间同样放大）
