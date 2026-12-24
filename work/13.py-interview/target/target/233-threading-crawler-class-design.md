# 233. 基于 threading 的并发抓取类设计：模板方法 + 线程数上限

> 分类：并发 | 难度：L2 | 题型：设计题 | 频率：高 | 关键词：**ThreadPoolExecutor** / **模板方法** / **继承多态** / **max_workers**
> 原文锚点：第 5~14 段「用 threading 模块写一个多线程爬虫类：传入最大线程数与待抓的 URL 列表，通过继承提供一个处理 response 的方法，两个子类分别把网页存文件、把 JSON 存进数据库」

## 一句话总述

把「怎么并发抓」固定在基类，把「拿到 response 之后怎么处理」做成子类重写的钩子方法——这题考的不是 threading API，而是**模板方法 + 继承多态**在并发场景里的组合用法。

## 面试官视角

- **考察意图**：能否把「线程池并发 IO」与「面向对象设计」组合成一个可复用、可扩展的类；重点看线程数上限怎么传进来、扩展点怎么留。
- **P5** 能写出 `ThreadPoolExecutor(max_workers=N)` 提交任务并等待全部结束；知道 `threading` 起的是操作系统级线程。
- **P6** 能说清「抓取并行、落地串行」的分工——网络等待放线程池，共享资源（文件句柄、DB 连接）不跨线程并发写；能解释为什么用继承重写钩子而不是在基类里写 `if-else` 分支。
- **P7** 能指出线程池比手写 `Thread` 列表的优势（复用、异常收敛、超时、优雅退出），并说明 `max_workers` 为何不宜直接取 CPU 核数（IO 密集按并发连接数定，不是按核数）。
- **红旗**：把 `max_workers` 默认设成 `os.cpu_count()`；每个子线程各开一个 DB 连接不复用；多个线程共享一个 `sqlite3` / `requests.Session` 直接并发写还不加锁。
- **惊艳点**：把「抓取」与「处理」拆成两段流水线后，若 `handle` 成为瓶颈（解析/写库变慢），可以让处理段也并发、两段之间用队列解耦；再彻底一点，整套迁到 `asyncio` 也不动基类对外契约——`fetch`/`handle` 的接口不变，只换内部实现 `[经验]`。

## 主问答

**Q（面试官原话）：** 用 threading 写一个多线程爬虫类，要求能传入最大线程数与待抓取的 URL 列表，而且不同爬虫对抓到的 response 要做不同处理——一个存成文件，一个把 JSON 存进数据库。你怎么设计？

**A · 标准答案骨架：**
1. **先定契约**：基类 `BaseCrawler.__init__(max_workers, urls)` 固定两个入参并原样存下，对外只暴露一个 `run()`；调用方不关心内部怎么并发。
2. **并发只放在基类**：`run()` 里用 `ThreadPoolExecutor(max_workers=self.max_workers)` 提交 `fetch(url)` 任务，线程里只干「网络等待」这一段——IO 密集才值得开线程。
3. **扩展点做成钩子**：基类声明 `handle(url, body)` 抛 `NotImplementedError`，由子类重写决定落地方式；这就是模板方法，子类只填「拿到数据之后干什么」这一段，主流程一行不用改。
4. **两个子类落地**：`FileCrawler.handle` 把字节写文件；`JsonDBCrawler.handle` 解析 JSON 后入库。差异被收进一个方法，新增第三种落地方式只要再加一个子类。
5. **补边界**：单个 URL 抓取失败必须在 `run()` 里捕获并跳过，不能让一个异常把整个线程池带崩；`handle` 若要写共享 DB 连接，要么放回主线程串行执行，要么每个线程自建连接，不要跨线程共用一个连接对象。

**加分层**：如果 `handle` 成了瓶颈（解析或写库很慢），把「抓取」和「处理」拆成两段流水线——抓取并发、处理也并发，两段之间用队列解耦，而不是把线程数盲目翻倍 `[经验]`。

## 追问链

| 层 | 追问 | 在测什么 | 怎么接 | 答不出停在哪档 |
|---|---|---|---|---|
| L1 | 怎么创建并等待多个线程 | 基本认知 | ThreadPoolExecutor + 上下文管理器 | 换题 → 不及格 |
| L2 | 最大线程数这个参数从哪来 | 会不会用构造函数 | 由调用方传入，不用写死 | 判 P5 |
| L3 | 为什么用继承而不是在基类里 if-else | 面向对象设计 | 模板方法，差异收进 handle() | 判 P6 |
| L4 | 线程池里怎么控制共享连接 | 线程安全意识 | 落地串行或每线程独享连接 | 判 P6+ |
| L5 | 处理阶段成为瓶颈怎么办 | 架构判断 | 两段流水线 + 队列解耦 | 答上判 P7 |

## 版本与兼容性

| 结论成立版本 | 翻转点 | 现在怎么答 |
|---|---|---|
| Python 3.2+ | 无 | `concurrent.futures` 自 3.2 进入标准库；3.5+ 起 `ThreadPoolExecutor` 是首选写法，别再手写 `threading.Thread` 列表 |
| Python 3.7+ | 无 | `ThreadPoolExecutor` 作为上下文管理器退出时执行 `shutdown(wait=True)`，等价于先 `shutdown()` 再逐个 `join()` |

## 关键代码

> 验证：`/usr/local/bin/python3`（CPython 3.12.2）实跑，输出 `存文件子类落地: ['p0.html', 'p1.html', 'p2.html', 'p3.html']` 与 `入库子类行数: 4 标题: ['T0', 'T1', 'T2', 'T3']` `[实测]`

```python
import json
import os
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen


class BaseCrawler:
    """并发抓取基类：子类只实现 handle()，决定 response 怎么落地。"""

    def __init__(self, max_workers, urls):
        self.max_workers = max_workers
        self.urls = list(urls)

    def fetch(self, url):
        with urlopen(url, timeout=5) as resp:
            return resp.read()

    def handle(self, url, body):
        raise NotImplementedError

    def run(self):
        with ThreadPoolExecutor(max_workers=self.max_workers) as pool:
            futures = {pool.submit(self.fetch, u): u for u in self.urls}
            for fut, url in futures.items():
                try:
                    body = fut.result()
                except Exception as e:
                    print(f"抓取失败 {url}: {e}")
                    continue
                self.handle(url, body)


class FileCrawler(BaseCrawler):
    """子类一：网页原样存文件。"""

    def __init__(self, max_workers, urls, outdir):
        super().__init__(max_workers, urls)
        self.outdir = outdir

    def handle(self, url, body):
        name = url.rsplit("/", 1)[-1] or "index.html"
        with open(os.path.join(self.outdir, name), "wb") as f:
            f.write(body)


class JsonDBCrawler(BaseCrawler):
    """子类二：JSON 数据入库。"""

    def __init__(self, max_workers, urls, conn):
        super().__init__(max_workers, urls)
        self.conn = conn

    def handle(self, url, body):
        payload = json.loads(body)
        self.conn.execute(
            "INSERT INTO pages(url, title) VALUES (?, ?)",
            (url, payload["title"]),
        )
```

## ⚠️ 原文纠错

第 6 段「使用这个 pythonthirty 完成多线程的爬虫类」与第 14 段「thready 模块」均为机翻误写，正确模块名为 `threading`；第 10 段「提供一个鸡类」应为「基类」；第 12 段「抓取到的 jason 数据」应为 JSON。核对范围：第 5~14 段全部 10 行。

## 总结与追问预判

- 骨架一句话：基类定并发流程与线程数上限，子类只重写 `handle`；抓取并行、落地串行，异常在 `run()` 里收敛而不是掀翻线程池。
- 顺势会问：**多线程基础（见 159 卡）**、**线程安全与 GIL（见 153、154 卡）**、**多进程对照（见 160 卡）**。
