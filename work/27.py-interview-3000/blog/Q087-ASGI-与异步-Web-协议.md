---
title: "[Q087] ASGI 与异步 Web 协议"
date: 2026-11-17
categories: [PythonWeb后端]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q087 · ASGI 与异步 Web 协议

> 难度：★★☆☆☆ | 标签：ASGI, asyncio

**问**：ASGI 解决了 WSGI 的什么问题？它的接口签名是怎样的？

**答**：ASGI 是 WSGI 的异步扩展（规范由 uvicorn/django 团队维护）,把应用变成一个接收 `scope`、`receive`、`send` 三个参数的协程：`scope` 是连接级元数据，`receive` 异步接收事件（如 http.request、websocket.connect）,`send` 异步发送数据。它原生支持 WebSocket、HTTP/2、Server-Sent Events 和后台长任务，单个事件循环可托管成千上万并发连接。

```python
# file: code/03_Web后端开发/q087_asgi_app.py
import threading
import time

async def app(scope, receive, send):
    if scope['type'] == 'http':
        await receive()  # 读取 request 事件,真实场景可分段读取 body
        await send({'type': 'http.response.start',
                    'status': 200,
                    'headers': [(b'content-type', b'text/plain')]})
        await send({'type': 'http.response.body', 'body': b'hello asgi'})

if __name__ == '__main__':
    try:
        import urllib.request
        import uvicorn
    except ImportError:
        print("该题演示需要第三方库 uvicorn:pip install uvicorn,原理见正文")
        raise SystemExit(0)

    # 后台线程起服务、自测一次、再优雅关闭: 演示能自己退出; 端口填 0 由系统随机分配, 不和别的进程抢
    server = uvicorn.Server(uvicorn.Config(app, host='127.0.0.1', port=0,
                                           log_level='warning', lifespan='off'))
    threading.Thread(target=server.run, daemon=True).start()
    for _ in range(500):                 # 等启动完成, 最多 5 秒
        if server.started:
            break
        time.sleep(0.01)
    port = server.servers[0].sockets[0].getsockname()[1]
    with urllib.request.urlopen(f'http://127.0.0.1:{port}/', timeout=10) as resp:
        print('status:', resp.status, 'body:', resp.read().decode())
    server.should_exit = True            # 触发优雅关闭, 服务不会一直占着进程
    time.sleep(0.3)
```

**追问**：
- ASGI 能兼容 WSGI 应用吗？可以通过 asgiref 提供的 `WSGIToASGI` 适配器包装，但不能享受异步收益。
- ASGI 的 receive/send 事件模型长什么样？receive 收 http.request/websocket.connect 等事件字典，send 发 http.response.body 等事件；协议就是事件循环上的消息协议。
- 一个事件循环能扛多少连接？取决于内存与文件描述符上限，数万长连接可行；瓶颈从线程数变成每个连接的状态大小。
- ASGI 里怎么跑后台任务？lifespan 内启动 asyncio 任务或独立 worker；直接在请求协程里开火不再管会泄漏。

## 背诵要点

- ASGI 应用签名为 `async def app(scope, receive, send)`:`scope` 是连接级元数据，`receive`/`send` 收发事件字典(`http.request`、`websocket.connect`、`http.response.start`)。
- 能力边界：原生支持 WebSocket、HTTP/2、SSE 与后台长任务，单事件循环可托管上万连接；但经 asgiref 的 `WSGIToASGI` 包一层后跑 WSGI 应用，拿不到任何异步收益。
- 坑：请求协程里直接开 asyncio 任务不管会泄漏，后台任务应在 lifespan 内启动并托管；协程内任何同步阻塞调用都会卡住整个事件循环。

## 复盘追问

- 收到 `disconnect` 事件该做什么？
- 同步 `sleep` 会阻塞事件循环吗？
