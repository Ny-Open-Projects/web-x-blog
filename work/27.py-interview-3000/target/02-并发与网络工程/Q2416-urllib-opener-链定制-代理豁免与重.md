---
title: "[Q2416] urllib opener 链定制：代理豁免与重定向闸门"
date: 2026-11-17
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q2416 · urllib opener 链定制：代理豁免与重定向闸门

> 难度：★★★☆☆ | 标签：urllib, opener，重定向

**问**：build_opener 的 Handler 链怎么定制出「不走环境代理、重定向受限」的客户端？

**答**：build_opener 把一串 Handler 拧成链条，每类 HTTP 事件由对应 Handler 接手；ProxyHandler({}) 顶掉环境里的 http_proxy 实现直连，自定义 HTTPRedirectHandler 则把跟随重定向的权力收回来。

- 实测代理豁免：把 http_proxy 指到没人监听的死端口，默认 urlopen 报 URLError，带 ProxyHandler({}) 的 opener 照常 200；

- 实测限跳数：自定义 Handler 维护 hop_count，超过两跳抛 TooManyRedirects，自环重定向在第三次被斩断，服务端实测恰好收到三次 /loop;

- 实测跨站防线：比较新旧 URL 的 scheme 与 netloc，跨站重定向直接拒绝，防 open redirect 滥用；

- 计数长在 Request 对象上随重定向旅行，这是 urllib 的惯用挂载点。

```python
# file: code/02_并发与网络工程/q2416_urllib_opener_chain.py
# -*- coding: utf-8 -*-
"""urllib opener 链定制: 代理豁免与重定向闸门都长在 Handler 上。

- build_opener 把一串 Handler 拧成链条, 每种 HTTP 事件找对应的 Handler 处理;
- ProxyHandler({}) 顶掉环境里的 http_proxy, 内网联调必备;
- 自定义 HTTPRedirectHandler 可以限跳数、禁跨站, 把跟随重定向的权力收回来。
"""
import http.server
import os
import socket
import socketserver
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

CALLS = []


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        CALLS.append(self.path)
        routes = {
            "/target": (200, "final-page"),
            "/redirect": (302, "/target"),
            "/chain": (302, "/redirect"),
            "/loop": (302, "/loop"),
        }
        if self.path == "/away":                 # 跨站: 主机名从 127.0.0.1 换成 localhost
            code, target = 302, "http://localhost:%d/target" % self.server.server_address[1]
        else:
            code, target = routes[self.path]
        if code == 302:
            self.send_response(302)
            self.send_header("Location", target)
            self.send_header("Content-Length", "0")
            self.end_headers()
        else:
            body = target.encode()
            self.send_response(200)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    def log_message(self, *args):
        pass


class CountingServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


class TooManyRedirects(Exception):
    pass


class LimitedRedirectHandler(urllib.request.HTTPRedirectHandler):
    """限两跳、禁跨站的重定向处理器。"""

    max_redirects = 2

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        count = getattr(req, "hop_count", 0) + 1
        if count > self.max_redirects:
            raise TooManyRedirects("超过 %d 跳: %s" % (self.max_redirects, newurl))
        here = urllib.parse.urlsplit(req.full_url)
        dest = urllib.parse.urlsplit(newurl)
        if (here.scheme, here.netloc) != (dest.scheme, dest.netloc):
            raise TooManyRedirects("拒绝跨站重定向: %s://%s -> %s://%s" %
                                   (here.scheme, here.netloc,
                                    dest.scheme, dest.netloc))
        newreq = super().redirect_request(req, fp, code, msg, headers, newurl)
        newreq.hop_count = count                 # 计数随新请求继续旅行
        return newreq


def build_opener():
    return urllib.request.build_opener(
        urllib.request.ProxyHandler({}),         # 豁免环境代理, 直连回环
        LimitedRedirectHandler())


def main():
    srv = CountingServer(("127.0.0.1", 0), Handler)
    port = srv.server_address[1]
    base = "http://127.0.0.1:%d" % port
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    time.sleep(0.1)
    opener = build_opener()

    r = opener.open(base + "/target", timeout=3)
    print("直达:", r.status, r.read().decode())

    # 代理豁免: http_proxy 指到死端口, 默认 urlopen 被代理截走, opener 直连不受影响
    dead = socket.socket()
    dead.bind(("127.0.0.1", 0))
    dead_port = dead.getsockname()[1]
    dead.close()                                # 端口没人监听
    saved = {k: os.environ.get(k) for k in ("http_proxy", "no_proxy")}
    try:
        os.environ["http_proxy"] = "http://127.0.0.1:%d" % dead_port
        os.environ["no_proxy"] = ""             # 清掉豁免名单, 保证回环地址也会走代理
        try:
            urllib.request.urlopen(base + "/target", timeout=3)
            raise AssertionError("默认 urlopen 应该被死代理拦下")
        except urllib.error.URLError as e:
            print("默认 urlopen 走代理:", type(e.reason).__name__)
        r = opener.open(base + "/target", timeout=3)
        print("opener 直连:", r.status, r.read().decode())
    finally:
        for k, v in saved.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v

    r = opener.open(base + "/redirect", timeout=3)
    print("一跳重定向:", r.status, r.read().decode())

    r = opener.open(base + "/chain", timeout=3)
    print("两跳重定向:", r.status, r.read().decode())
    assert r.url == base + "/target"

    try:
        opener.open(base + "/loop", timeout=3)
        raise AssertionError("自环重定向必须被闸门拦下")
    except TooManyRedirects as e:
        print("闸门拦截:", e)

    hits = CALLS.count("/target")
    try:
        opener.open(base + "/away", timeout=3)
        raise AssertionError("跨站重定向必须被闸门拦下")
    except TooManyRedirects as e:
        print("跨站拦截:", e)

    print("服务端共收到:", CALLS)
    assert CALLS.count("/loop") == 3, "两跳闸门让自环在第三次被斩断"
    assert CALLS.count("/target") == hits, "跨站目标不该被 opener 请求"
    srv.shutdown()


if __name__ == "__main__":
    main()
```

**追问**：1) 为什么每个网络演示都要 ProxyHandler({})?CI 与开发者机器常配 http_proxy，不豁免的话回环请求会被代理截走，测试结果由代理决定。2) 重定向时 POST 会怎样？urllib 对 301/302 改写为 GET，业务上依赖方法保持的跳转要单独处理 307/308。3) ProxyHandler({}) 与环境代理的完整交互？urllib 默认 getproxies() 读环境(HTTP_PROXY/NO_PROXY,Q697);ProxyHandler({}) 显式空代理顶掉环境；CI 与开发者机器常配代理，回环请求被截走=「测试结果由代理决定」，「每个网络演示都豁免代理」是测试卫生。4) 重定向闸门的定制点？HTTPRedirectHandler 子类：redirect_request 里检查跳数/跨站（比较 scheme+netloc）,拒绝时返回 None(urllib 抛 HTTPError)；计数挂在 Request 对象随跳转旅行，「把跟随权收回来」是 SSRF 防线的客户端侧。5) 生产陷阱？不豁免代理（CI 挂在代理上）；跨站重定向跟随（凭据泄露 Q1598）;POST 被 301/302 改 GET(丢 body，要 307/308)；跳数无上限（自环吊死）;open redirect 只在服务端防（客户端也要闸门）。

```mermaid
flowchart TD
    A[请求发起] --> B[ProxyHandler 豁免环境代理]
    B --> C[直达目标]
    C --> D{响应是 302 吗}
    D -->|否| E[返回最终响应]
    D -->|是| F[LimitedRedirectHandler]
    F --> G{超两跳或跨站吗}
    G -->|是| H[抛 TooManyRedirects]
    G -->|否| I[带着跳数请求新地址]
    I --> D
```

---

## 背诵要点

- build_opener 把一串 Handler 拧成链条，每类 HTTP 事件由对应 Handler 接手；ProxyHandler({}) 顶掉环境里的 http_proxy 实现直连，CI 与开发者机器常配代理，不豁免则回环请求被截走、测试结果由代理决定。
- 自定义 HTTPRedirectHandler 把跟随重定向的权力收回来：限跳数（hop_count 挂在 Request 对象上随重定向旅行）、禁跨站（比较 scheme+netloc），防 open redirect 滥用与自环吊死。
- 重定向时 urllib 对 301/302 把 POST 改写为 GET，依赖方法保持的跳转要单独处理 307/308。

## 复盘追问

- 重定向闸门是哪条安全防线的客户端侧？（SSRF/open redirect 防线；跨站重定向跟随会泄露凭据）
- 跳数无上限会怎样？（自环重定向吊死客户端；实测两跳闸门让自环在第三次被斩断）
