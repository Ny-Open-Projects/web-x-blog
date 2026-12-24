# _validate —— 妙码学院 blog 批量校验

对象：`../blog/` 下 14 个分组、285 篇 md。
目标：批量验证文章结构与代码正确性，尤其是代码块；能自动跑完、报告可回看、误报可控。

## 目录

```
_validate\
├─ config.json        参数（批次大小、并发、镜像、品牌词表、端口）
├─ checker.py         单篇检查器（结构层 + 代码层）
├─ batch_runner.py    批次调度、进度落盘、批次报告、汇总
├─ run_batch.ps1      PowerShell 入口（控制台 UTF-8）
├─ serve.py           监控页服务，只绑 127.0.0.1:45160
├─ dashboard.html     单页监控，2 秒轮询
├─ progress.json      当前进度（原子写，页面唯一数据源）
├─ events.jsonl       事件流（追加）
├─ run.log            最近一次执行的控制台输出
├─ SUMMARY.md         汇总（跑完生成）
└─ reports\           batch_NN.json / batch_NN.md / batch_NN.done
```

## 用法

```powershell
# 监控页（先开，另开窗口跑批次）
python serve.py                 # http://127.0.0.1:45160/

# 全量跑，自动跳过已完成批次
.\run_batch.ps1 -All
python batch_runner.py --all

# 断点续跑 / 单批 / 强制重跑 / 只跑前 2 批试水
python batch_runner.py --from 12
python batch_runner.py --only 7 --force
python batch_runner.py --all --limit 2
```

`--force` 忽略 `reports\batch_NN.done`；不带则已完成的批次直接跳过。

## 分级口径（决定报告可不可信）

- **P0 硬错**：代码围栏未闭合；完整程序真编译失败（Java 语法错、TS/TSX 语法错、JS/PY 语法错）；JSON 解析失败。
- **P1 提醒**：片段类代码语法/括号问题；Java 完整程序缺依赖（cannot find symbol）；Shell 语法错。
- **P2 风格**：机构名/课堂用语残留、跨篇引用、模板句、标题跳级、多 H1、链接或图片指向不存在的文件、整行加粗过多、破折号过多、代码块缺语言标注、JSX 标成 ts/js。

代码块先分三类再决定怎么验：

| 类别 | 判定 | 处理 |
|---|---|---|
| noncode | 语言是 text/output/log/mermaid/diff 等 | 跳过 |
| fragment | 含 `...`、`// 省略`、缺类定义、括号不配对 | 只做语法/括号校验，错记 P1 |
| complete | 其余 | Docker 真编译，语法错记 P0 |

这样片段里缺 import、缺上下文的报错不会变成假 P0。

## Docker 校验用到的镜像

| 语言 | 镜像 | 命令 |
|---|---|---|
| js / mjs | node:20-alpine | `node --check`（含 import/export 的按 .mjs 处理） |
| ts / tsx | vld-ts:5 | `tsc --noEmit --noResolve --skipLibCheck --jsx preserve` |
| py | python:3.12-alpine | `python3 -m py_compile` |
| java | eclipse-temurin:21 | `javac -encoding UTF-8 -d out` |
| sh | node:20-alpine | `sh -n` |
| json | 宿主机 | `json.loads` |

TS 只把 1xxx（语法）诊断当错，2304 / 2503 / 2307 这类"找不到名字/模块"是缺上下文，不计入。
Java 的 cannot find symbol 同样只在完整程序里记 P1。

代码块临时目录放在 `%LOCALAPPDATA%\Temp\vld_work\`，避开中文路径挂载问题；每个文件一个容器，同语言多块一次跑完。

## 单篇上限

`config.json` 的 `max_docker_blocks_per_file`（默认 12）：一篇里超过 12 个可编译块只验前 12 个，报告里会注明。

## 端口

45160，只绑 127.0.0.1，不开防火墙规则，不对外。
