---
title: "[Q7308] tmp_path 与测试文件隔离：独立目录、相对路径与清理策略"
date: 2026-11-25
categories: [Python工程化]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7308 · tmp_path 与测试文件隔离：独立目录、相对路径与清理策略

> 难度：★★★★☆（P6） | 标签：tmp_path、tmp_path_factory、文件型测试、测试隔离、清理策略、fixture 作用域

基线：pytest tmp_path 语义卡；代码用标准库 tempfile 复刻独立目录隔离、清理策略与 factory 作用域，不依赖 pytest。

**问**：文件型测试（解析器写文件、报表生成、上传下载）经常互相污染，本地跑全绿，CI 并行跑就挂：两个测试都写死 `/tmp/test_output.csv`，xdist 两个 worker 同时写一个文件。tmp_path 的隔离语义是什么？tmp_path 和 tmp_path_factory 的作用域差别？测试留下的垃圾文件谁负责清？

**答**：

- **结论**：文件型测试的隔离纪律三条：① **每用例独立目录**：tmp_path 给每个测试一个唯一的新目录（基于测试名 + 编号），用例内所有文件读写都锚定这个目录，并行 worker 互不可见（实测：两个独立目录写同名文件互不干扰）；写死固定路径（/tmp/xxx）= 并行必挂 + 平台差异（Windows 无 /tmp）+ 残留互相污染。② **相对路径读写**：测试代码只写 `tmp_path / "out.txt"` 的相对形态，不出现绝对路径硬编码，目录即沙箱。③ **清理分层**：pytest 默认保留最近 3 次运行的 tmp 根目录、自动清理更旧的（tmp_path_factory 有保留策略），所以「垃圾清理」默认有人管；但**失败现场要主动保留**：用例失败时把目录路径打印出来（或 hook 里把失败用例的目录改名留存），通过用例立即清理，是「通过即删、失败留现场」的工程化清理策略。
- **取舍**：tmp_path(function 作用域，每用例一个)与 tmp_path_factory(session 作用域，全套件共享基目录)的分工：单用例独立文件用 tmp_path；需要跨用例共享的昂贵构建产物（下载的语料、编译的 fixture 数据）用 tmp_path_factory 做一次构建、子目录分发给各用例（`tmp_path_factory.mktemp("corpus")`），省的是重复构建时间，代价是共享状态可能互相污染，共享产物必须只读（构建后 chmod 或约定只读）。另一个取舍：文件型测试 vs mock 掉文件层，mock 掉 I/O 快但测不到真实读写路径（编码、换行符、BOM 这些恰恰是文件 bug 高发区），tmp_path 用真实文件系统成本可忽略，所以文件型逻辑**优先真实 tmp 目录而不是 mock**。还有平台账：路径拼接必须用 pathlib 的 `/` 运算符（字符串里硬编码分隔符才是 Windows CI 的经典坑）。
- **实战**：一次 CI 并行化改造：测试套件接 pytest-xdist 后 30 个文件型测试里 7 个开始随机失败，全是写死 `/tmp/report.csv` 类固定路径，两个 worker 同时写互相截断。修复：全部改 tmp_path 锚定 + 相对路径；共享语料改为 session 级 factory 构建一次（原本每 worker 重复下载 40MB，改后单次）；失败用例加 hook 留现场（`pytest_runtest_makereport` 里失败时把 tmp_path 记进测试报告）。改造后并行 4 worker 稳定，套件时长从 22 分钟降到 7 分钟。规范沉淀：**文件型测试三件套：tmp_path 锚定、pathlib 相对拼接、失败留现场清理策略，写死路径在代码评审直接打回**。

下面用 tempfile 复刻独立目录隔离、清理策略与 factory 作用域。

```python
# Q7308 tmp_path 文件隔离: tempfile 每测一目录 / 互不污染 / 复用策略
import os, tempfile, json, shutil
from pathlib import Path

# [1] 每个测试独占临时目录: 互不污染, 结束可清理
def make_workspace():
    d = Path(tempfile.mkdtemp(prefix="case-"))
    return d

a, b = make_workspace(), make_workspace()
(a / "state.json").write_text('{"n": 1}')
(b / "state.json").write_text('{"n": 999}')
ra = json.loads((a / "state.json").read_text())
print(f"[1] 隔离目录: a={ra}, b={json.loads((b / 'state.json').read_text())} — 互不干扰")
assert ra["n"] == 1
assert a != b

# [2] 相对路径读写: 目录即沙箱, 测试内不写死绝对路径
(a / "out" / "part-1.txt").parent.mkdir(parents=True, exist_ok=True)
(a / "out" / "part-1.txt").write_text("data")
files = sorted(str(p.relative_to(a)) for p in (a / "out").iterdir())
print(f"[2] 相对路径: {files}")
assert files == ["out/part-1.txt"]

# [3] 结构化清理: 最后缀目录的保留策略(失败留现场, 通过即删)
results = {}
def run_case(name, fail):
    d = make_workspace()
    try:
        if fail:
            raise RuntimeError("case failed")
        results[name] = "pass"
        shutil.rmtree(d)                    # 通过: 立即回收
        return "cleaned"
    except RuntimeError:
        results[name] = f"failed, 现场保留 {d}"
        return str(d)                       # 失败: 目录留给你人肉排查
r1 = run_case("good", fail=False)
r2 = run_case("bad", fail=True)
print(f"[3] 清理策略: good → {r1}; bad → {results['bad']}")
assert r1 == "cleaned" and "failed" in results["bad"]
shutil.rmtree(Path(r2), ignore_errors=True) # 演示完也收掉

# [4] tmp 共享夹具(factory)语义: 一个套件共享基目录, 每用例子目录
base = Path(tempfile.mkdtemp(prefix="suite-"))
def factory(case):
    d = base / case
    d.mkdir(parents=True, exist_ok=True)
    return d
sub1, sub2 = factory("case1"), factory("case2")
(sub1 / "x").write_text("1")
print(f"[4] factory: base={base.name}, 子目录 {[sub1.name, sub2.name]}, 内容互不可见")
assert (sub1 / "x").exists() and not (sub2 / "x").exists()
shutil.rmtree(base)
shutil.rmtree(a, ignore_errors=True)           # 演示目录顺手收掉, 不留在系统临时目录
shutil.rmtree(b, ignore_errors=True)
print("    → 实测 文件型测试三纪律: 每用例独立目录 / 只用相对路径 / 通过即删失败留现场; 写死 /tmp 固定名 = 并发跑互相覆盖")
```

**追问**：1) pytest 对 tmp 目录的保留与清理策略具体是怎样的？为什么「保留最近 3 次」？ pytest 的 tmp 根目录按「运行编号」管理：保留最近 3 次运行的目录、清理更旧的（可通过 `--basetemp` 指定根目录，ini 项 `tmp_path_retention_count` / `tmp_path_retention_policy` 调整保留数量与策略）。保留最近 3 次的价值正是「失败现场」：测试挂了，你去 basetemp 里还能找到这次运行的产物人肉排查；全部自动删 = 失败现场丢失，复现成本陡增。但这不豁免用例自己的大文件责任：GB 级下载产物应该在用例内显式清理（或 session factory 构建一次共享），依赖「3 次后自动删」会让 basetemp 膨胀到磁盘告警，框架兜底是安全网，不是垃圾倾倒许可。

2) 共享的 session 级文件产物怎么防止被用例污染？三层防御：① 构建后设只读（`os.chmod(path, 0o444)`，写操作直接抛 PermissionError，污染在测试内显式失败而不是静默传给下一个用例）；② 分发副本（factory 构建母本，每个用例 `shutil.copytree` 拿自己的副本，磁盘换隔离，母本永不暴露给用例）；③ 校验和哨兵（每用例开始/结束对共享产物算 checksum，不一致即报「共享产物被污染」并定位到并行 worker）。选型按产物大小：小的分发副本（最干净），大的只读 + 校验和。核心原则：**共享只读、写必须私有**：这条纪律同样适用于数据库共享 fixture。

## 背诵要点

- 三纪律：每用例 tmp_path 独立目录、pathlib 相对路径拼接（写死 /tmp = 并行必挂 + 平台差异）、通过即删失败留现场。
- tmp_path 是 function 作用域；tmp_path_factory 是 session 作用域，昂贵产物构建一次、子目录分发，共享产物必须只读。
- pytest 默认保留最近 3 次运行的 tmp 根（失败现场），但不豁免用例自己的大文件清理责任；文件型逻辑优先真实目录而非 mock。

## 复盘追问

- xdist 并行后 7 个测试随机失败，为什么「本地单人跑全绿」会掩盖这个问题？（单人跑时序上写完读、不冲突；并行 worker 同时写同一路径互相截断，固定路径是并发不安全，单跑不暴露）
- mock 掉文件层和真实 tmp 目录怎么选？（文件 bug 高发区恰是编码/换行/BOM 这些真实 I/O 行为，mock 测不到；tmp_path 成本可忽略，文件型逻辑默认真实目录，mock 只留给外部远端存储）
