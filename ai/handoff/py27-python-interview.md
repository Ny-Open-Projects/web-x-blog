# 27 号课「Python 面试」题库 · 交接文档

> **写给**：在同一台电脑上接手的其它 agent。写于 2026-12-20，写的人是做完这轮质量重审的主会话。
> **怎么用**：先完整读这一份，再按第 13 节核对工作区，然后从第 9 节的「下一步」开始干。
> **更细的过程记录**：`/Users/Wang/Code/github/web-x-blog/work/target/27-python-interview/_AUDIT_LOG.md`。
> 这里的数字是快照，接手后一律以实盘为准。

## 0. 三十秒对齐

- **这是什么**：一个 5000 张卡的 Python 面试题库（Q 系面试题 4791 张 + A 系笔试题 209 张），每张卡是一问一答加一段可实跑的 Python 演示。它是博客课程「27 号」，成品会进 hexo 站点。
- **现在到哪了**：扩量、质量与正确性重审、标点排版、入站，全部做完并本地提交，未 push。5000 张卡的代码块逐块编译并实跑，失败 0。
- **唯一剩的大活**：还有 4370 张卡没有逐张做语义核查（已看过的只有 630 张）。按抽样密度外推，里面大约还有 2600 条问题，其中高严重度约 420 条。这活没开工，等用户点头。
- **接手后第一件事**：跑第 13 节的核对命令确认现状，然后问用户要不要开精读。要开就先做一批 70 张的试水批（第 9.1 节），拿到实测数据再定后面怎么推。
- **别做的事**：hexo 构建与发布不归 agent 管（用户原话「hexo 不需要你来做」）；不 push；不改卡片文件名；不动 `work/source/`。

## 1. 路径清单

仓库根：`/Users/Wang/Code/github/web-x-blog`。下表都是绝对路径。

| 用途 | 路径 | 说明 |
|---|---|---|
| **题库（唯一真源）** | `/Users/Wang/Code/github/web-x-blog/work/target/27-python-interview/` | 7 个卡片目录 + 若干工程文件，见下 |
| ├ 01 语言核心与底层 | `…/27-python-interview/01-语言核心与底层/` | 769 张 |
| ├ 02 并发与网络工程 | `…/27-python-interview/02-并发与网络工程/` | 799 张 |
| ├ 03 Web 后端开发 | `…/27-python-interview/03-Web后端开发/` | 774 张 |
| ├ 04 数据库与缓存 | `…/27-python-interview/04-数据库与缓存/` | 817 张 |
| ├ 05 数据分析与工程化 | `…/27-python-interview/05-数据分析与工程化/` | 814 张 |
| ├ 06 Agent 与 LLM 及系统设计 | `…/27-python-interview/06-Agent与LLM及系统设计/` | 818 张 |
| ├ 07 算法专题（A 系笔试题都在这） | `…/27-python-interview/07-算法专题/` | 209 张 |
| **重审台账（先读这个）** | `…/27-python-interview/_AUDIT_LOG.md` | 做了什么、数字、遗留、工具 |
| 终检报告 | `…/27-python-interview/_FINAL_REPORT.md` | 11-28 扩量终检 + 12-20 重审小节 |
| 夜班断点 | `…/27-python-interview/_NIGHT_STATE.md` | 扩量期断点，末尾有重审小节 |
| 索引 | `…/27-python-interview/_INDEX.md` | 源课程 72 个章节的索引 + 完成公告 |
| 扩量缺口方案 | `…/27-python-interview/_GAP_PLAN.md` | 扩量期的出题清单，已全部消费，仅存档 |
| 重复卡隔离区 | `…/27-python-interview/_NIGHT_CONFLICT/` | 扩量时并发写入产生的重号卡，后缀 `.off`，不计数、不入站，别删也别恢复 |
| 旧校验器 | `…/27-python-interview/_tools/verify_cards.py` | 扩量期的机检脚本，已被 `run_audit.py` 取代 |
| 扩量流水线状态 | `…/27-python-interview/pipeline_state.json` | `{"watermark": 9999}`，扩量已结束 |
| **源素材（只读）** | `/Users/Wang/Code/github/web-x-blog/work/source/27.python-interview-3000/` | 外置盘成品题库入库，3086 个文件。红线：只读，外置盘原件已删，这是唯一副本 |
| **博客入站稿件** | `/Users/Wang/Code/github/web-x-blog/work/blog/source/_posts/py-interview-3000/` | 5000 篇，是题库的逐字节拷贝，由 `publish.py` 生成，不许手改 |
| **工具** | `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/` | 见第 7 节 |
| **审核数据与断点** | `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/` | 见第 8 节 |
| 课程登记表 | `/Users/Wang/Code/github/web-x-blog/work/COURSES.md` | 表里 27 号那一行（目前是第 48 行）。**多会话共享的文件**，见第 3.3 节 |
| 项目级交接事实源 | `/Users/Wang/Code/github/web-x-blog/ai/AGENTS.md` | 整个仓库的规矩，接手必读 |
| 用户侧项目记忆 | `/Users/Wang/.zcode/cli/memories/projects/web-x-blog-7568cff81c4a4cc3/memory/course-27-python-interview.md` | 如果你的 agent 有同一套记忆，它会自动加载 |

## 2. 用户定的规矩（别踩）

1. **回复只给结论**。用户明确要求：思考过程不要展示在界面上，放到后台处理，省 token。
2. **`work/source/` 只读**。不改写、不删除、不归集。
3. **agent 相关的东西一律放 `ai/`**：脚本 `ai/scripts/py27/`，数据 `ai/memory/py27-audit/`。仓库根只留 `README.md` / `AGENTS.md` / `.gitignore`。
4. **跨会话还要用的产物不放 `/tmp`**。macOS 会清掉三天没访问的 `/tmp` 文件。
5. **不改卡片文件名，不给卡片重新编号**。入站稿件的路径取决于文件名，改了就是改已发布的 URL。
6. **不要重跑拆题脚本**（`ai/scripts/split_py_interview.py`）。它会拿源题覆盖已经修过的卡片。课程 26 出过这种事故，冲掉了 2016 个文件。会写盘的旧脚本，别顺手带参数试跑。
7. **不重命名、不重建 automation**。27 号的夜班心跳 `automation-f9ce0efe` 已经停了，不要重建。
8. **commit 和 push 由用户决定**。这一轮用户说了「完成所有收尾」「按照你的建议 全部收尾」，所以做了本地 commit；**push 始终没做**。后面开新批次时，批次结束要不要 commit，按用户当时的指示办，没指示就问。
9. **hexo 不归 agent 管**。用户原话「hexo 不需要你来做」。构建、隔离站、渲染页检查、回灌 `public/` 都不要做。
10. **别的会话在同一台机器上并行干活**。它们的进程占 CPU，不是你的，不要杀。因此性能类数字噪声大。
11. **全库精读不要一口气开**。用户没点名要做。先问，要开就按目录分批。

## 3. 环境与工作区

### 3.1 运行环境

- **跑卡片代码必须用 `/usr/local/bin/python3`**（CPython 3.12.2）。PATH 上的 `python3` 是 WorkBuddy 带的 3.13，版本对不上，卡片里的版本相关结论会变。
- 已装：uvicorn 0.52.4、fastapi 0.141.1、pandas 3.0.6、numpy 2.5.2、SQLAlchemy 2.1.1、httpx、matplotlib、markdown-it-py 4.2.0、PyYAML 6.0.3。
- 没装：flask、redis、psycopg、hypothesis。依赖它们的卡片在演示里都有「没装就打印说明跳过」的守卫，所以机检能过。如果你装了或卸了包，全库机检的结论要重新跑。
- node v26.8.2，仓库的 hexo 在 `work/blog/node_modules`（`fm_check.js` 借它的解析器用，这不是构建）。
- macOS 没有 `shuf`，`cat -A` 也不可用；随机抽样用 Python 的 `random`。

### 3.2 git 状态

- 分支 `main`。27 号这一轮共 7 个本地提交，**都未 push**：

| 提交 | 内容 |
|---|---|
| `3aa2b024c` | 还原点：11-25 以来题库目录的全部未提交改动（复盘化 + 重审），加审计台账与工具 |
| `f12a1bd70` | 第一轮标点排版统一 + hexo 加固 |
| `d6af2953b` | 文档、入站脚本、COURSES 登记 |
| `1b5338535` | 第二轮标点（英文词后的半角逗号和分号）+ 裸写标识符补反引号 |
| `1507a7132` | 入站 5000 篇 |
| `53b2bcd1e` | 收尾定稿的文档 |
| （第七个） | 本文档所在的提交：交接文档、记录里的指针与更正、`ledger.py add` 兼管制表符分隔。哈希用 `git log` 看，它是 27 号最新的一个提交 |

- 接手时 27 号范围内应当没有未提交的改动。工作区里还有几千个条目是**其它会话**的未提交改动（课程 26、35、渡一等），不是你的，不要 `git add -A`、不要 `git stash -u`、不要 `git clean`。
- 提交信息惯例：单行，`feat(课程27): …` / `fix(课程27): …` / `docs(课程27): …` / `style(课程27): …`，写清批次与数量，不写正文、不加署名尾注。

### 3.3 共享文件：只提交自己的行

`work/COURSES.md` 和 `ai/AGENTS.md` 被多个会话同时改，工作区里有别人没提交的改动。要提交自己在 27 号那一行的修改，同时不带走别人的，用「HEAD 的内容 + 自己的改动」做一个 blob 暂存：

```bash
cd /Users/Wang/Code/github/web-x-blog
git show HEAD:work/COURSES.md > /tmp/courses_head.md
# 用脚本把 /tmp/courses_head.md 里「| 27 |」那一行换成工作区里的同一行，存成 /tmp/courses_stage.md
blob=$(git hash-object -w /tmp/courses_stage.md)
git update-index --cacheinfo 100644,$blob,work/COURSES.md
git commit -m "docs(课程27): …"        # 这时不要带路径参数，否则会把工作区整份文件提交进去
```

拿不准就别提交 `COURSES.md`，只改工作区，在汇报里说明，让用户或下一个提交它的人带走。

## 4. 卡片长什么样

一张卡一个文件，文件名是 `编号-标题.md`，例如 `Q2225-冷热晋升判定-频次-新近度与体积预算.md`。下面是结构示意（内容有删节）：

````markdown
---
title: "[Q2225] 冷热晋升判定：频次 新近度与体积预算"
date: 2026-11-17
categories: [Python数据库与缓存]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q2225 · 冷热晋升判定：频次 新近度与体积预算

> 难度：★★★☆ | 标签：缓存，热点

**问**：什么条件下才值得把一个键从分布式缓存晋升到进程内本地缓存？

**答**：三个条件同时满足。……

```python
# file: code/04_数据库与缓存/q2225_demo.py
"""……"""
……
if __name__ == "__main__":
    ……
```

**追问**：
- 为什么用滑动窗口而不是累计计数？……

## 背诵要点
- ……

## 复盘追问
- ……（提示：……）
````

要点：

- **编号**：源课带来的题是 Q0001~Q3015；扩量题是 Q5xxx~Q7xxx。笔试题是 A001~A015 和 A100~A302，全在 07 目录。全库编号唯一。
- **front-matter 的 `title` 必须带双引号**。裸的 `title: [Q2225] …` 会让 hexo 的 YAML 解析器直接抛异常。
- **正文 H3 和 front-matter 的 title 文字一致**（允许差反引号）。
- **A 卡里引用的 `Q1xx`~`Q2xx` 多是扩量时的计划编号**，实际内容一般落在同号的 A 卡或 60xx~78xx 的卡上。07 目录的这类引用已经纠过 220 处；在别的目录里看到 A 卡引用低号位 Q 卡，多留个心眼。
- 正文里出现 `{{` 或 `{%` 的卡（26 张）带 `disableNunjucks: true`。
- 代码块第一行是 `# file: …`，末尾有 `if __name__ == "__main__":` 守卫。演示在守卫里断言或打印正文强调的结论。

## 5. 已经完成的（截至 2026-12-20）

| 项 | 结果 |
|---|---|
| 扩量 | 5000 张，2026-11-28 收官 |
| 机检 | 5000 张、4999 个 python 代码块（Q138 是纯文字卡），逐块编译 + 空目录独立实跑，**失败 0**。22 张超过 10 秒（最长 Q6815 约 57 秒、Q7161 约 54 秒、Q6043 约 53 秒），都是真实基准，没瘦身 |
| 语义抽查 | 每第 8 张抽 1 张共 625 张，16 个分片全部看完，记问题 257 条（高 41 / 中 119 / 低 97），**全部修完复验** |
| 早期分片补课 | 最早 7 个分片的逐卡台账放丢了 `/tmp`；12-20 把其中没改动的 72 张重新复核，29 张有问题已修，另 204 张只补登了「审查当天改过」的记录 |
| 跨卡引用 | 07 目录 209 张 A 卡，纠 220 处 / 81 张。01~06 目录只抽样核过（每目录 14 条，全对） |
| 标点排版 | 全角标点后的多余空格删 6906 处；英文词、数字、右括号后的半角逗号 6495 处、紧跟汉字的半角分号 3183 处转全角（3052 张、6729 行） |
| 裸写标识符 | 没加反引号的 `__init__` 这类名字 1583 处、`2**64 … 2**100000` 这类凑成一对的 `**` 6 对、`Item(**x)` 1 处，共 294 张，全部补了反引号 |
| hexo 加固 | 5000 张 title 加引号；26 张加 `disableNunjucks` |
| 入站 | 5000 篇在 `_posts/py-interview-3000/`，与题库逐字节一致，已提交。hexo 隔离构建验证过 5000 页 0 错误（在用户叫停之前做的） |

复验口径（任何时候改完卡都应当全部满足）：

```bash
cd /Users/Wang/Code/github/web-x-blog
/usr/local/bin/python3 ai/scripts/py27/run_audit.py --workers 4 | tail -1   # 机检完成：5000 张，最终失败 0 张
/usr/local/bin/python3 ai/scripts/py27/polish.py stats                      # changed 0、bad 0
/usr/local/bin/python3 ai/scripts/py27/md_emph.py scan                      # 误伤 0 处
node ai/scripts/py27/fm_check.js                                            # 文件 5000，失败 0
/usr/local/bin/python3 ai/scripts/py27/ledger.py open                       # 应当打印「-- 未处理 0 条」
/usr/local/bin/python3 ai/scripts/py27/publish.py --check | head -1         # 缺 0 / 多 0 / 内容不同 0
```

## 6. 没完成的

### 6.1 大头：4370 张没做逐张语义核查

已审 630 个编号，剩 4370 张：

| 目录 | 共有 | 未审 | 每批 70 张约需 |
|---|---|---|---|
| 01 语言核心与底层 | 769 | 672 | 10 批 |
| 02 并发与网络工程 | 799 | 699 | 10 批 |
| 03 Web 后端开发 | 774 | 673 | 10 批 |
| 04 数据库与缓存 | 817 | 715 | 11 批 |
| 05 数据分析与工程化 | 814 | 712 | 11 批 |
| 06 Agent 与 LLM 及系统设计 | 818 | 716 | 11 批 |
| 07 算法专题 | 209 | 183 | 3 批 |
| **合计** | **5000** | **4370** | **66 批** |

- 抽样问题密度是每张 0.60 条（高严重度 0.10 条），各分片之间差一倍（每 40 张 17 到 34 条）。外推到 4370 张是 1800 到 3900 条，中位约 2600 条，高严重度约 420 条。
- **工作量没有实测速率**。参照：这次 625 张、257 条从 12-11 做到 12-20，中间断过几天。剩下的是 7 倍的卡、10 倍的问题，量级是按周计。
- **token 粗估**：每张约 2000 token，只读一遍约 900 万，核实修复还要再翻几倍。
- 所以先做试水批（第 9.1 节），拿到实测的每批耗时、问题数，再决定全量做还是只挑高严重度做。

### 6.2 小项

| 事项 | 现状 | 建议 |
|---|---|---|
| 后面跟空格和汉字的 `**kw`（如「传 **kw 给下层」） | 没法与合法加粗区分，没处理、没统计 | 并入精读，看到再手工加反引号 |
| 01~06 目录的跨卡引用 | 只抽样核过，约 4300 条没逐条看 | 不建议做。真要做，用第 7.4 节的 xref 工具，几个长会话 |
| `work/COURSES.md` | 27 号那一行、「2026-12-20 增量」说明行和变更记录条目都已提交；这个文件在工作区里剩下的未提交改动是别的会话的 | 不用管。以后要改 27 号那一行，按第 3.3 节只提交自己的行 |
| push | 没做 | 用户决定 |

### 6.3 故意不做的（有原因，别当成遗漏）

见第 12 节。

## 7. 工具手册（`ai/scripts/py27/`）

全部从仓库根执行，Python 脚本用 `/usr/local/bin/python3`。除非特别说明，都是只读或只动题库卡片的工具。

### 7.1 看卡与实跑

| 命令 | 作用 |
|---|---|
| `/usr/local/bin/python3 ai/scripts/py27/show.py Q2225` | 打印卡片正文（不含 front-matter）。复盘追问的提示如果和对应追问答法一样，会自动省掉 |
| `/usr/local/bin/python3 ai/scripts/py27/show.py --run Q2225` | 同上，并附上代码块实跑输出的尾部 |
| `/usr/local/bin/python3 ai/scripts/py27/out.py Q2225 A104` | 在空目录里独立实跑卡的 python 块，打印标准输出尾部。环境变量：`PY27_OUT` 尾部行数（默认 40）、`PY27_LIMIT` 超时秒（默认 90）、`PY27_HEAD=1` 另打印输出头部 |

### 7.2 改卡：`patch.py`

不是命令行工具，是在 Python 里导入用的函数。规则是**精确替换，旧串必须恰好出现一次**，否则跳过并打印 SKIP。

```python
import sys
sys.path.insert(0, "ai/scripts/py27")
from patch import apply, apply_all, replace_block, replace_mermaid

G = lambda q: f"0[1-7]-*/{q}-*.md"                  # 通配符相对题库根；拿不准目录就这样写
apply([(G("Q2225"), "旧文本", "新文本")])            # 返回 None，不要写成 r += apply(...)
apply_all(G("Q1888"), "旧文本", "新文本", min_count=2)   # 替换全部出现，少于 min_count 会断言失败
replace_block(G("Q2225"), 新代码)                     # 整块替换 python 代码块，围栏保留
```

- `replace_block` 的新代码**必须自带** `# file: …` 首行和 `if __name__ == "__main__":` 守卫，否则空输出也会通过机检。换完一定用 `out.py` 看一眼输出还在。
- 还有 `replace_mermaid(qid, 新图)`、`replace_span(qid, start, end, 新文本)`、`drop_doubt(qid)`。
- `common.py` 里有 `card_path(qid)`（按编号找卡，必须恰好一张）、`all_cards()`、`qid_of(path)`、`rel(path)`、`python_block(path)`。

### 7.3 机检与门禁

| 命令 | 作用 |
|---|---|
| `/usr/local/bin/python3 ai/scripts/py27/run_audit.py --workers 4` | 增量机检：每张卡的 python 块在空目录里编译并实跑。按代码块哈希记结果，已有通过记录且代码没变的直接跳过。全量重跑约 13 分钟 |
| `… run_audit.py --only Q2225,A104` | 只检指定的卡。改完代码后用这个 |
| `… run_audit.py --limit 200` | `--limit` 是**单卡超时秒数**（默认 150），不是卡数。`--retry-limit`（默认 900）是并行失败后串行重试的超时 |
| `/usr/local/bin/python3 ai/scripts/py27/polish.py stats\|sample\|apply` | 标点规则。`stats` 只读统计并预检不变量，`apply` 落盘。改完卡先跑 `stats`，`changed` 不是 0 就说明新写的文字不符合标点规则 |
| `/usr/local/bin/python3 ai/scripts/py27/md_emph.py scan\|apply\|verify` | 裸写标识符被当成加粗的检测与修复。`scan` 约 30 秒，应当是 0 |
| `node ai/scripts/py27/fm_check.js [目录]` | 用 hexo 自带的解析器校验 front-matter 与结构。不给目录就查题库；给 `_posts/py-interview-3000` 就查入站稿件 |

### 7.4 跨卡引用

| 命令 | 作用 |
|---|---|
| `/usr/local/bin/python3 ai/scripts/py27/xref.py scan 07` | 扫描并写 `xref_suspect.tsv`。不给参数扫全库 |
| `… xref.py find <标题正则>` | 按标题找卡。只匹配标题，别用 `^Q123 ` 这种编号模式 |
| `… xref.py propose <目录> <类别…> [--skip 卡号,卡号]` | 生成待裁决的引用切片 |
| `… xref_review.py <切片号> [raw\|keep\|fix]` | 复核裁决 |
| `… xref_apply.py <切片号> [--dry]` | 把裁决落到卡片。文件顶部的 `OVERRIDE` 字典放人工覆盖 |

这几个脚本对未知参数会直接报错退出（以前子代理跑 `--help` 把结果文件覆盖成空过）。

### 7.5 台账：`ledger.py`

```bash
/usr/local/bin/python3 ai/scripts/py27/ledger.py add <分片>            # 从标准输入读，每行：<编号> | 【高|中|低|存疑】 | <问题> | <建议>
/usr/local/bin/python3 ai/scripts/py27/ledger.py mark <分片|all> <编号>...   # 标为已处理。mark all 后面必须跟卡号，否则一条都不标
/usr/local/bin/python3 ai/scripts/py27/ledger.py open [分片] [高|中|低|存疑]  # 列出未处理问题
/usr/local/bin/python3 ai/scripts/py27/ledger.py stat                  # 各分片问题数与已审卡数
/usr/local/bin/python3 ai/scripts/py27/ledger.py done <分片> <编号>...  # 记已审，没问题的卡也要记
```

`add` 的分隔符是竖线，问题和建议里不要再写竖线（制表符分隔的行也认）；`add` 会顺带把涉及的卡记为已审。

### 7.6 入站：`publish.py`

```bash
/usr/local/bin/python3 ai/scripts/py27/publish.py           # 把 01~07 目录的卡拷到 _posts/py-interview-3000，只拷不改
/usr/local/bin/python3 ai/scripts/py27/publish.py --check   # 只校验：缺 / 多 / 内容不同都应当是 0
```

题库每改一次，入站就要重新同步一次。可以重复执行，会删掉题库里已经没有的旧稿。

### 7.7 不要跑的

- `hexo_iso_build.py`、`hexo_page_check.py`：隔离构建和渲染页检查。用户明确说 hexo 不需要做，留着只是备查。
- `shards.py`：重新生成抽样分片文件，会覆盖现有分片。没有理由再跑。
- `ai/scripts/split_py_interview.py`：拆题脚本，会覆盖修过的卡。
- `ai/prompts/py-interview-night.md`：扩量期的夜班提示词，已停用。

## 8. 审核数据（`ai/memory/py27-audit/`）

| 文件 | 内容 |
|---|---|
| `STATE.md` | 主会话断点，状态与边界。和本文档同步更新 |
| `findings.tsv` | 语义问题台账，257 行。列：`rep`（分片）`path` `qid` `sev` `problem` `suggestion` `status`。`status` 现在全是 `done` |
| `done/<分片>.done` | 已审卡清单，每行一个相对路径如 `./07-算法专题/A002-有效的括号.md`。18 个文件，共 630 个编号。**判断一张卡审没审，以这里的编号为准** |
| `machine_check.tsv` | 机检记录。列：`path sha1 rc secs round note`，追加写。`sha1` 是 python 块的哈希 |
| `shards/*.txt` | 抽样分片的卡清单（每第 8 张抽 1 张，共 625 张） |
| `xref_applied.tsv` | 跨卡引用的实际修改记录，220 行 |
| `xref_suspect.tsv`、`xref_propose_*.tsv`、`xref_slice_*.tsv`、`xref_dec_*.tsv`、`xref_hi_suspect.tsv` | 引用体检的中间数据，可由工具重新生成 |
| `early_recheck.tsv`、`early_recheck_list.tsv` | 早期分片 72 张的复核结果 |
| `xref_early_shards_done.txt`、`xref_early_shards_unmod.txt` | 早期 7 个分片里 204 张改过的、72 张没改过的清单 |

算「还有多少张没审」：

```bash
cd /Users/Wang/Code/github/web-x-blog && /usr/local/bin/python3 - <<'PY'
import sys, os, collections
sys.path.insert(0, "ai/scripts/py27")
from common import all_cards, qid_of
from ledger import done_set
done = done_set()
per, tot = collections.Counter(), collections.Counter()
for c in all_cards():
    d = os.path.basename(os.path.dirname(c))
    tot[d] += 1
    per[d] += qid_of(c) not in done
for d in sorted(tot):
    print(d, "共", tot[d], "未审", per[d])
print("已审编号", len(done), "未审合计", sum(per.values()))
PY
```

## 9. 下一步怎么做

### 9.1 先问，再跑一批试水

1. **先问用户要不要开精读**。这是一个量级按周计的活，用户没点名之前不要自己开。
2. 用户点头后，**先做一批 70 张**。建议从 01 目录未审卡按路径顺序取前 70 张，分片名用 `r01a`。
3. 这一批的目的是拿三个实测数：一批要多久、出多少条问题、高严重度占多少。拿到以后再和用户定后面是全量做、还是只挑高严重度做。

生成分片清单（清单文件放 `ai/memory/py27-audit/shards/`）：

```bash
cd /Users/Wang/Code/github/web-x-blog && /usr/local/bin/python3 - <<'PY'
import os, sys
sys.path.insert(0, "ai/scripts/py27")
from common import all_cards, qid_of, rel
from ledger import done_set
name, d = "r01a", "01-"            # 本批的分片名、目录名前缀，每批只改这两个
out = f"ai/memory/py27-audit/shards/{name}.txt"
assert not os.path.exists(out), f"{out} 已存在，换个分片名"
done = done_set()
todo = [c for c in all_cards() if qid_of(c) not in done and rel(c).startswith(d)]
batch = todo[:70]                  # all_cards() 已按路径排序，取到的永远是这个目录接下来没看的 70 张
open(out, "w", encoding="utf-8").write("".join("./" + rel(c) + "\n" for c in batch))
print(len(batch), "张，从", qid_of(batch[0]), "到", qid_of(batch[-1]))
PY
```

以后每批都跑这一段，只改开头的 `name`（接着取 `r01b`、`r01c`……）和 `d`（01 目录做完再换 `"02-"`，分片名换成 `r02a`）。清单文件已经存在时脚本会拒绝覆盖。分片名只是台账里的分组名，别和已有的 `s0a`~`s7b`、`mc2`、`early72` 重名。

注意：01 目录排在前面的全是源课带来的低号题。未审的 4370 张里，低号题（Q0001~Q3000）2621 张、扩量题（Q5001~Q7827）1566 张、A 系 183 张，两类题的成色可能不一样，试水批的密度不要直接当成全库密度。

### 9.2 一批的标准流程

**第 1 步：子代理只读审查。** 一次只开一个子代理（同时开三个会触发「进行中的请求过多」）。子代理不写题库，只交报告。提示词照下面写，把 `<分片>` 换掉：

```text
你是 Python 技术内容的审查员，只读，不改任何题库文件。

任务：逐张审查清单 /Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/shards/<分片>.txt 里的卡片
（每行一个相对路径，相对 /Users/Wang/Code/github/web-x-blog/work/target/27-python-interview/），
把发现的问题写到 /Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/<分片>_report.tsv。
除了这个报告文件，不许写盘，不许改题库、脚本、台账。

怎么看一张卡：
1. 完整读卡：问、答、代码块、追问、背诵要点、复盘追问。
2. 用 /usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/show.py --run <编号>
   看代码实跑输出。需要动手验证时，可以在一个临时目录里用 /usr/local/bin/python3 写小实验，
   但不许写进仓库。能用实验证实或证伪的，一定去跑，不要凭印象下结论。
3. 只报你能拿出证据的问题。拿不准的标【存疑】，并在问题里写清楚缺什么证据。

重点查这几类（都是这个题库里实际出现过的）：
- 事实说错：版本、默认值、库的行为、算法复杂度、协议细节与实测或官方文档不符。
- 正文里的数字和它自己的代码算出来对不上。
- 题答自相矛盾；演示的结论和正文强调的相反；追问的回答和正文打架。
- 演示走不到正文强调的分支（分支一次都没执行）、断言恒真、打印的是常量而不是实测值。
- 代码在 /usr/local/bin/python3（3.12.2）下跑不通或结果和卡片写的不一样。
- front-matter 标的版本和代码用的语法对不上（比如标 3.9+ 却用了 3.10 的写法）。
- 跨卡引用明显指错（引用的编号和描述的内容对不上）。
- mermaid 图画的是别的内容。

严重度：
- 【高】会误导学习者：事实错误、题答矛盾、演示与正文相反。
- 【中】不严谨：数字对不上、表述过头、引用指错、版本标注不准。
- 【低】措辞、排版、错别字、不成词的句子。

报告格式（TSV，每行一条，不要表头）：
<编号>\t<高|中|低|存疑>\t<问题：在哪一节、原文怎么说、为什么不对、你的证据>\t<建议怎么改>

另外在报告最后追加一行 summary：<分片>\tsummary\t有问题的卡数\t问题条数\t无问题的编号用逗号连起来
没问题的卡也要出现在 summary 里。一张卡有几条问题就写几行。
```

子代理完成后，核对报告：行数对不对、每个编号是不是都在清单里、summary 里的卡数加起来是不是等于清单张数。对不上就让它补，不要自己猜。

**第 2 步：主 agent 逐条核实。** 子代理报的每一条都要自己复现再认：跑 `show.py --run`、算一遍数字、查官方文档或源码。这一轮里 72 张复核报的 29 条经核实全部属实，但那是子代理表现好，不代表可以跳过核实。核实后确实没问题的，在台账里不用记；拿不准的记【存疑】并写清楚缺什么证据。

**第 3 步：修。**

- 先登记再修：把核实属实的问题写进台账。每行一条，字段用竖线隔开：

  ```bash
  cd /Users/Wang/Code/github/web-x-blog
  printf 'Q2225 | 低 | 「这里件的脚本」不成词 | 改为「本卡」\nQ1974 | 中 | …… | ……\n' \
    | /usr/local/bin/python3 ai/scripts/py27/ledger.py add r01a
  ```

  - 问题和建议里不要写竖线「|」（`a | b` 改写成 `a 或 b`），竖线是字段分隔符。子代理报告那种制表符分隔的行也认，可以把核实属实的几行直接管道进来。
  - `add` 会顺带把这些卡记为已审。

- 改文字用 `patch.py` 的 `apply`（旧串恰好一次）。改代码用 `replace_block`，带上 `# file:` 首行和 `__main__` 守卫。改完立刻 `out.py <编号>` 确认输出还在、结论和正文一致。
- 修的原则：演示要真的断言或打印正文强调的结论，不要留走不到的分支；正文数字以代码实跑为准，两者不一致时以实测为准改文字，代码确实错了才改代码；拿不准的事实去查，查不到就把话说保守，不要编。
- 不改文件名，不重排编号，不动 `work/source/`。
- 修一条标一条：`/usr/local/bin/python3 ai/scripts/py27/ledger.py mark r01a Q2225 Q1974`。

**第 4 步：过门禁。** 改过的卡先单独机检，再过全库的几道：

```bash
cd /Users/Wang/Code/github/web-x-blog
/usr/local/bin/python3 ai/scripts/py27/run_audit.py --only Q2225,Q1974      # 换成本批改过代码的卡
/usr/local/bin/python3 ai/scripts/py27/polish.py stats                       # changed 应当是 0；不是 0 就先看 sample 再 apply
/usr/local/bin/python3 ai/scripts/py27/md_emph.py scan                       # 应当是 0；不是 0 就 apply 再 scan
node ai/scripts/py27/fm_check.js                                             # 5000 张 0 失败
/usr/local/bin/python3 ai/scripts/py27/ledger.py open                         # 应当是「-- 未处理 0 条」
```

**第 5 步：记已审。** 看过没问题的卡也要记：

```bash
/usr/local/bin/python3 ai/scripts/py27/ledger.py done r01a Q2225 Q1974 …    # 本批全部编号
/usr/local/bin/python3 ai/scripts/py27/ledger.py stat
```

**第 6 步：更新记录。** `_AUDIT_LOG.md` 第三节的表加一行（分片、卡数、问题数、逐卡记录）；`ai/memory/py27-audit/STATE.md` 改状态；本文档第 3.2 节的提交表和第 5、6 节的数字跟着改；有记忆系统的话更新 `course-27-python-interview.md`。先改记录再提交，提交完 27 号范围内才不会留下未提交的改动。

**第 7 步：同步入站并提交。**

```bash
/usr/local/bin/python3 ai/scripts/py27/publish.py                              # 拷贝并校验
git add -- ai/scripts/py27 ai/memory/py27-audit
git commit -m "fix(课程27): 语义核查 r01a——70 张 <问题数> 条" -- \
  'work/target/27-python-interview/0*' ai/scripts/py27 ai/memory/py27-audit \
  work/blog/source/_posts/py-interview-3000 work/target/27-python-interview/_AUDIT_LOG.md \
  ai/handoff/py27-python-interview.md
```

提交前按用户的规矩确认这一批可以 commit；`COURSES.md` 不要带进这种带路径的提交（原因见 3.3）。改了别的工程文件（比如 `_FINAL_REPORT.md`）就一并加进路径。

### 9.3 推进顺序的建议

- 一个目录做完再开下一个，01 → 02 → … → 07。每个目录 10 到 11 批。
- 每批做完给用户一句话进度：看了多少张、多少条问题、高严重度几条、累计到哪。
- 试水批做完把实测数据报给用户，由用户定后面是全量还是只挑高严重度。想省力气的折中做法是：子代理只报【高】和【中】，【低】不报，主 agent 的核实量能少三分之一左右（这一轮【低】占 97/257）。

## 10. 一批做完的标准

- 清单里每张卡都在 `done/r01a.done` 里。
- 台账里本批的问题 `status` 全是 `done`，`ledger.py open` 打印「-- 未处理 0 条」。
- 第 5 节的六条复验命令全部满足。
- `publish.py --check` 缺 0、多 0、内容不同 0。
- 已按用户指示提交（或明确留在工作区等用户提交）。
- `_AUDIT_LOG.md`、`STATE.md`、本文档的数字已更新。

## 11. 踩过的坑（都真实发生过）

**改卡**

- `patch.py` 的 `apply` 返回 `None`，写 `r += apply(...)` 会报 TypeError。
- 整块替换代码时漏了 `__main__` 守卫，空输出也会通过机检。机检只看退出码。
- 固定端口的卡并行跑会打架。`run_audit.py` 在并行结束后会对失败的卡串行重试一次，仍失败的才算真失败。
- 用 `uvicorn.run()` 起服务的卡永不退出。已有四张改成后台线程自测后收尾，新写或重写这类卡时照这个模式。
- macOS 上 `glob` 重编号会一次撞上多个文件。所以不改文件名。

**统计与脚本**

- 统计标点、引用这类东西必须排除行内代码和围栏代码。曾把行内代码里的分号算进去，误报「58 处」。
- 批量改稿的脚本必须能在内存里核对「分段重组等于原文、代码段逐段不变、散文只少空白」。`polish.py` 第一版重组时丢了换行，159 张卡被这个预检拦下才没写坏。
- 别在 shell 的 heredoc 里拼正则，反斜杠会写成两个，而且要到模块加载后才发现。正则代码用编辑器写，写完先拿几个样例单测。
- 认「被当成加粗的 Python 写法」必须用 markdown 解析器实际解析，正则分不清合法加粗。`**kwargs` 那一类只认调用写法，规则一放宽就会把 `**frozen=True**` 这种合法加粗包进反引号。
- 会话开头的 gitStatus 快照显示 clean 时和实盘不符，以 `git status` 实跑为准。

**协作**

- 同时开三个子代理会触发限流，一次只开一个。
- 子代理跑脚本的 `--help` 之类未知参数，曾把结果文件覆盖成空。脚本现在会拦截，给子代理的提示词里也要写清可用命令。
- 其它会话的进程占 CPU，不要杀；负载高时基准类数字偏大。
- 仓库里同时有几千个别的会话的未提交改动，不要 `git add -A`。

**环境**

- PATH 上的 `python3` 是 3.13，要用 `/usr/local/bin/python3`。
- `/tmp` 会被系统清，早期 7 个分片的逐卡台账就是这么丢的。
- 全站 hexo 构建在这台机器上已经做不动（一万四千多篇，内存撑不住），所以之前用的是隔离构建。用户已说 hexo 不需要做。

## 12. 故意不做的，和原因

| 事项 | 原因 |
|---|---|
| 22 张慢卡瘦身 | 都是真实基准，正文引用了实测数字，缩小规模会让正文数字失效 |
| 半角冒号、问号、感叹号不转全角（约 1500 处） | 有记号用法：`IP:端口`、SQL 的 `?` 占位符、正则的 `.*?`、f-string 的 `!s`。机械转换会改错 |
| 汉字后面的半角逗号不动 | `(词, 词频)` 这类代码式写法，转了反而不像代码 |
| 01~06 目录引用不逐条核 | 约 4300 条，抽样 84 条全对。投入产出不划算 |
| 全库精读不自己开 | 量级按周计，要用户定范围 |
| hexo 构建、渲染检查、回灌 public | 用户明确不需要 agent 做 |
| 早期 204 张的问题清单不重建 | 当时放 `/tmp` 已丢，只能确认「审查当天改过」，无法逐条还原 |

## 13. 接手后先跑这几条核对现状

```bash
cd /Users/Wang/Code/github/web-x-blog
# 1) 题库规模：应当是 5000
find work/target/27-python-interview/0* -name '*.md' | wc -l
# 2) 27 号范围内没有未提交改动：应当是 0
git status --porcelain -- work/target/27-python-interview ai/scripts/py27 ai/memory/py27-audit \
  work/blog/source/_posts/py-interview-3000 ai/handoff/py27-python-interview.md | wc -l
# 3) 3.2 节表里的提交都在
git log --oneline -8 -- work/target/27-python-interview ai/scripts/py27 ai/memory/py27-audit \
  ai/handoff/py27-python-interview.md | cut -c1-100
# 4) 台账：累计 257 条，全部已处理
/usr/local/bin/python3 ai/scripts/py27/ledger.py stat | tail -1
/usr/local/bin/python3 ai/scripts/py27/ledger.py open
# 5) 入站与题库一致
/usr/local/bin/python3 ai/scripts/py27/publish.py --check | head -1
# 6) 结构检查
node ai/scripts/py27/fm_check.js | head -1
```

机检全量要 13 分钟，可以晚点再跑；想确认就 `run_audit.py --workers 4`，因为按哈希跳过，代码没变的话几秒钟就结束。

对不上的时候：先判断是不是你接手之后别人又动过（看 `git log` 和文件修改时间），再决定怎么处理，不要一上来就重跑或覆盖。

## 14. 这一份文档怎么维护

- 位置固定在 `ai/handoff/py27-python-interview.md`。每做完一批，改第 5、6 节的数字和 `STATE.md`；流程有变化就改第 9 节。
- 这里的数字都是快照。和实盘对不上时以实盘为准，并把文档改对。
- 同目录下的 `CURRENT.md` 是另一个项目（AI Agent 课程博客重写）的交接文件，和 27 号无关，不要改。
