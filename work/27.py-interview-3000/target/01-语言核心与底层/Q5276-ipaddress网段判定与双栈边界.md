---
title: "[Q5276] ipaddress 网段判定：strict=False、v4/v6 双栈与 is_private 的版本坑"
date: 2026-11-25
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q5276 · ipaddress 网段判定：strict=False、v4/v6 双栈与 is_private 的版本坑

> 难度：★★★★☆（P6） | 标签：ipaddress、CIDR、双栈、SSRF、地址分类

基线：CPython 3.12.2，纯标准库；用网段归属、双栈解析与私网判定三个场景实测 `ipaddress` 的边界行为。

**问**：SSRF 防线里需要「目标 IP 不落在内网网段」的判定，第一版代码是 `ipaddress.ip_address(host)` 加一张 `IPv4Network` 白名单。上线后三个问题：① 用户的 Host 头带端口号 `10.0.0.5:8080`，解析直接炸；② 网段写成 `10.0.0.1/8`（主机位非零），`IPv4Network` 构造就抛异常；③ IPv6 时代来了，`::ffff:10.0.0.5` 这种 v4 映射地址绕过了 v4 网段检查。用 `ipaddress` 做地址治理，这几个坑的标准解法是什么？

**答**：

- **结论**：① 先把 Host 拆出端口号（`urllib.parse` 或手动 `rsplit(":", 1)`，注意 IPv6 字面量带方括号）再交给 `ipaddress.ip_address()`；② 构造网络时用 `ipaddress.ip_network(s, strict=False)`，它会把主机位清零归整为合法网络地址（`10.0.0.1/8` → `10.0.0.0/8`），而 `strict=True`（默认）直接抛 `ValueError`；③ 判定用 `addr in network`，跨族（v4 地址 in v6 网络）会返回 False 但**不会报错**，所以双栈防线必须 v4/v6 两张网都查，或先把 `::ffff:x.x.x.x` 映射地址用 `.ipv4_mapped` 还原成 v4 再判。
- **取舍**：私网判定有两条路：自己维护网段列表（可控但要跟上 RFC 与业务特例），或用属性判定 `is_private`/`is_loopback`/`is_link_local`，属性是标准库内置口径，但**口径随版本演进**（例如不同 3.x 版本对部分保留段的归类有过调整），把安全防线完全押在「隐式版本行为」上不可取；生产做法是属性判定做第一道，网段清单做第二道并写明版本基线。性能上 `ip_address` 解析不算贵，但热路径上对同一 Host 反复解析应该加一层以字符串为键的缓存。
- **实战**：事故复盘三件套的修复：① Host 解析函数统一走 `extract_ip(host)`，先剥端口/方括号再解析，解析失败按「不可信」处理；② 网段清单从配置读取时全部 `ip_network(s, strict=False)` 归整，并在加载时打印归整结果留痕（运营写错主机位不再炸配置加载）；③ 判定函数 `is_internal(addr)` 对 `IPv6Address.ipv4_mapped` 非空的情况先还原再判 v4 网，其余 v6 用 v6 网段清单。补一条 `is_loopback`/`is_link_local` 属性兜底。上线后 SSRF 扫描器的三类绕过用例全部拦截。

下面验证：带端口的 Host 解析、strict=False 的网段归整、跨族 in 的行为、v4-mapped 还原与 is_private 口径。

```python
# ipaddress: strict=False 归整网段, 双栈判定与 v4-mapped 还原
import ipaddress

# 1) Host 头带端口: 先剥离再解析
def extract_ip(host: str):
    host = host.strip()
    if host.startswith("["):                 # IPv6 字面量: [::1]:8080
        host = host[1:].split("]")[0]
    elif ":" in host and host.count(":") == 1:  # IPv4:port
        host = host.rsplit(":", 1)[0]
    return ipaddress.ip_address(host)

print("[1] 10.0.0.5:8080 ->", extract_ip("10.0.0.5:8080"))
print("[2] [::1]:8080 ->", extract_ip("[::1]:8080"))
assert extract_ip("10.0.0.5:8080") == ipaddress.ip_address("10.0.0.5")

# 2) strict=False 归整主机位; strict=True 抛错
net_loose = ipaddress.ip_network("10.0.0.1/8", strict=False)
print("[3] 归整:", net_loose)
assert net_loose == ipaddress.ip_network("10.0.0.0/8")
try:
    ipaddress.ip_network("10.0.0.1/8", strict=True)
    raise AssertionError("应当抛错")
except ValueError as exc:
    print("[4] strict=True ->", exc)

# 3) 网段归属判定; 跨族返回 False 不报错
internal_v4 = ipaddress.ip_network("10.0.0.0/8")
internal_v6 = ipaddress.ip_network("fc00::/7")
addr = extract_ip("10.0.0.5:8080")
print("[5] v4 归属:", addr in internal_v4)
assert addr in internal_v4
assert (addr in internal_v6) is False        # 跨族 in 只是 False
assert (ipaddress.ip_address("8.8.8.8") in internal_v4) is False

# 4) v4-mapped IPv6 还原成 v4 再判
mapped = ipaddress.ip_address("::ffff:10.0.0.5")
print("[6] mapped:", mapped, "| ipv4_mapped:", mapped.ipv4_mapped)
assert mapped.ipv4_mapped is not None
assert mapped.ipv4_mapped in internal_v4     # 还原后能命中 v4 网段
assert (mapped in internal_v6) is False      # 直接判 v6 网段反而漏过

# 5) 内置属性口径: 第一道防线(口径随版本演进, 网段清单做第二道)
probe = [ipaddress.ip_address(x) for x in ("127.0.0.1", "169.254.1.1", "8.8.8.8")]
print("[7] 属性判定:", [(str(a), a.is_loopback, a.is_link_local, a.is_private) for a in probe])
assert probe[0].is_loopback and probe[2] not in internal_v4
assert probe[2].is_private is False

# 6) 子网迭代与 contains 的性能边界: /8 有 2^24 个地址, 只在需要时遍历
net_small = ipaddress.ip_network("10.0.0.0/30")
print("[8] /30 网段地址:", [str(x) for x in net_small])
assert len(list(net_small)) == 4

print("[9] 结论: 剥端口 -> strict=False -> 双栈+mapped 还原 -> 属性+清单双防线")
```

**追问**：1) `addr in network` 对 IPv4 地址和 IPv6 网段返回 False，为什么标准库不抛错？这会带来什么风险？ `__contains__` 的实现把跨族视为「不属于」，保持容器语义的单调性（in/[] 语义不抛错）。风险是「以为查了、实际查的是另一族」：只配了 v4 网段时 v6-mapped 地址静默通过。所以判定函数必须显式处理两个族，而不是依赖单网段的 in。`ipv4_mapped` 是标准库提供的还原口，还原后一切 v4 规则适用。

2) `is_private` 的判定为什么不能当唯一防线？它是标准库内置的口径集合，涵盖 RFC1918/回环/链路本地等，但 Python 各版本对个别保留段的归类有过调整，跨版本升级可能让同一地址的判定翻转；而且业务侧还有「公司内部自定义网段」这种标准库不知道的特例。正确姿势：`is_private` 做快速兜底，自定义网段清单（strict=False 归整）做主防线，两道都过才放行。

## 背诵要点

- Host 先剥端口/方括号再 `ip_address()`；网段用 `ip_network(s, strict=False)` 归整主机位，默认 strict 会抛 `ValueError`。
- 跨族 `in` 返回 False 不报错，双栈防线必须 v4/v6 都查，`::ffff:x.x.x.x` 用 `ipv4_mapped` 还原后再判。
- `is_private`/`is_loopback` 口径随版本演进，做第一道兜底；业务网段清单做第二道主防线。

## 复盘追问

- `10.0.0.1/8` 为什么 strict=True 直接抛错？工程上怎么选？（网络地址必须主机位为零；配置入口用 strict=False 归整并留痕，数据面用 strict=True 严进）
- 只配 IPv4 网段的 SSRF 防线会被什么地址绕过？（`::ffff:10.0.0.5` 这类 v4-mapped 地址，跨族 in 静默返回 False）
