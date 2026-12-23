---
title: "[Q7928] ProcessPool序列化门槛与main保护"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7928 · ProcessPool序列化门槛与main保护

> 难度：★★★☆☆（P5） | 标签：ProcessPoolExecutor、pickle、spawn、主模块保护

**问**：`ProcessPoolExecutor` 里哪些东西会直接报 `PicklingError` 或 `AttributeError`？为什么必须写 `if __name__ == '__main__'` 保护？

**答**：结论：提交的函数对象与参数、返回值都要能 pickle；lambda、定义在函数里的嵌套函数、模块顶层找不到的函数、不可 pickle 的对象（无 `__reduce__` 的本地类、生成器、锁）都会失败。`__main__` 保护防止 spawn 子进程导入主模块时重复执行顶层代码—— macOS/Windows 默认 spawn，不保护会无限创建子进程直接刷屏报错；fork 平台也建议写，3.14 起 Linux 默认也转 forkserver。
- **取舍**：小任务用进程池有序列化与分析成本；大数据（numpy 数组）走 pickle 慢且双倍内存，共享内存或分块更好；fork 虽便宜但多线程进程 fork 不安全，3.12+ 有 DeprecationWarning。
- **实战**：入口函数放模块顶层；提交前对参数 `pickle.dumps` 试一次早暴露不可序列化；捕获 `BrokenProcessPool`，子进程崩溃或 OOM 后剩余任务全失败且需重建池。

```python
import pickle
from concurrent.futures import ProcessPoolExecutor


def square(x):
    return x * x


def main():
    # lambda / 嵌套函数不可 pickle
    for bad in (lambda x: x + 1, (lambda: [lambda y: y for y in range(1)][0])()):
        try:
            pickle.dumps(bad)
            raise AssertionError("应不可 pickle")
        except (AttributeError, pickle.PicklingError) as e:
            print("不可 pickle:", type(e).__name__)

    with ProcessPoolExecutor(max_workers=2) as ex:
        out = list(ex.map(square, range(6)))
        print("进程池结果:", out)
        assert out == [0, 1, 4, 9, 16, 25]

        # 生成器不可 pickle, 提交前用 dumps 自检最稳
        try:
            pickle.dumps((i for i in range(3)))
            raise AssertionError("生成器不可 pickle")
        except (pickle.PicklingError, TypeError, AttributeError) as e:
            print("生成器不可 pickle:", type(e).__name__)


if __name__ == "__main__":
    main()
```

**追问**：1) 为什么 `max_workers` 设成 64 在 8 核机器上跑 CPU 密集会更慢？（答：多于核数只增加上下文切换与内存，不增吞吐；还有每次任务 pickle 与 IPC 成本） 2) 子进程 OOM 被 kill 后，主进程会看到什么？（答：`BrokenProcessPool`，之后该池不能再提交任务；要重建池并把未完成任务重试，注意任务幂等）

## 背诵要点

- 进程池要求函数/参数/返回值可 pickle；lambda、嵌套函数、本地类、生成器都会失败。
- 入口在模块顶层 + `if __name__ == '__main__'` 保护，spawn 平台必须；fork 也在收紧。
- 大数组别直接传，走共享内存/分块；子进程挂了是 `BrokenProcessPool`，要重建池。

## 复盘追问

- Windows 上把提交进程池的代码写在模块顶层，一运行就不断新开窗口，为什么？（提示：spawn 重新导入主模块再次执行顶层提交代码）
- 为什么 `ex.map(lambda x: x*2, data)` 报 `PicklingError` 换成顶层 `def` 就好了？（提示：lambda 无模块限定名，pickle 无法按名定位）
