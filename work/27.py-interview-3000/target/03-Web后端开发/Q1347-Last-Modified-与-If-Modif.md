---
title: "[Q1347] Last-Modified 与 If-Modified-Since 的秒级陷阱"
date: 2026-11-17
categories: [PythonWeb后端]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q1347 · Last-Modified 与 If-Modified-Since 的秒级陷阱

> 难度：★★★☆☆ | 标签：HTTP 缓存，接口设计

**问**：用 Last-Modified 做协商缓存，为什么会出现「内容没变却总回 200」？怎么修？

**答**：HTTP 日期只有**秒级精度**,而数据库时间戳常带微秒；服务端拿完整精度的时间戳去和秒级精度的请求头比较，几乎永远判「已修改」。正确做法是双方都截断到秒再比，并且服务端生成 Last-Modified 时就用 `format_datetime(usegmt=True)` 输出 GMT 格式。另一个坑：如果一秒内资源被改了多次，Last-Modified 感知不到，这类资源应改用 ETag 或在写入时保证秒级单调。它和 If-None-Match 并存时后者优先。

```python
# file: code/03_Web后端开发/q1347_last_modified.py
"""Last-Modified 协商:秒级精度对齐后再比较(纯标准库)。"""
from datetime import datetime, timezone
from email.utils import format_datetime, parsedate_to_datetime


def not_modified_since(last_modified, if_modified_since):
    """last_modified 为 aware datetime;头缺失返回 False 表示要发全量。"""
    if not if_modified_since:
        return False
    client_seen = parsedate_to_datetime(if_modified_since)
    lm = last_modified.replace(microsecond=0)  # 截断到秒,与 HTTP 日期同精度
    return lm <= client_seen


last_modified = datetime(2026, 10, 31, 12, 0, 0, 500000, tzinfo=timezone.utc)
header = format_datetime(last_modified.replace(microsecond=0), usegmt=True)
print("Last-Modified 头:", header)
print("客户端缓存与当前一致 ->", not_modified_since(last_modified, header))
print("资源在客户端缓存之后更新过 ->", not_modified_since(last_modified, "Sat, 01 Oct 2026 00:00:00 GMT"))
print("缺头 ->", not_modified_since(last_modified, None))
```

**追问**：
- 静态文件该用哪个？两者都给：Last-Modified 免费、ETag 精确，Nginx 对静态文件默认就是这套组合。
- 为什么必须用 GMT?HTTP 日期规范只接受 GMT，本地时区会被解析失败或判错。

```mermaid
graph LR
    A[客户端首次请求] --> B[200 带 ETag 与 Last-Modified]
    B --> C[再次请求带条件头]
    C -->|If-None-Match 命中| D[304 空体]
    C -->|仅日期头且未过期| D
    C -->|都不命中| E[200 全量响应]
    D --> F[客户端沿用本地副本]
    E --> F
```

## 背诵要点

- HTTP 日期只有秒级精度，服务端必须 `replace(microsecond=0)` 截断后再与 `If-Modified-Since` 比较，否则微秒差会让它永远判「已修改」回 200。
- 生成头用 `email.utils.format_datetime(dt, usegmt=True)` 输出 GMT，解析用 `parsedate_to_datetime`；非 GMT 时区会解析失败或判错。
- 一秒内多次修改 Last-Modified 感知不到，这类资源改用 ETag 或在写入时保证秒级单调；两者并存时 `If-None-Match` 优先。

## 复盘追问

- CDN 或反向代理改写 Date 会产生什么连锁反应？(提示：客户端回传的 `If-Modified-Since` 可能比源站时间还新，表现成「缓存永不更新」或一直 304 拿到旧内容。)
- 分布式存储的 mtime 精度不一致怎么办？（提示：NFS 秒级、ext4 纳秒，同一文件在两台机器算出的 Last-Modified 不同，304 判定就会飘。）
