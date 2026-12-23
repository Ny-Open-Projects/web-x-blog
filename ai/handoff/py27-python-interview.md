# 27 号课「Python 面试」题库 · 交接文档

> **本文档的绝对路径**：`/Users/Wang/Code/github/web-x-blog/ai/handoff/py27-python-interview.md`
> **写给**：在同一台电脑上接手的其它 agent，不管是哪种工具、哪个会话。写于 2026-12-20，写的人是做完这一轮质量重审的主会话；2026-12-22 同步了目录迁移后的路径。
> **约定**：文中出现的路径都是绝对路径，可以直接复制进终端或代码；命令也一律用绝对路径，在哪个目录下执行结果都一样（已在 `/tmp` 下逐条实测）。
> **数字是快照**：接手后以实盘为准，对不上时按第 13 节末尾的办法处理。
> **2026-12-22 目录迁移**：「课程优先」重构把 27 号三段迁到 `work/27.py-interview-3000/{target,source,blog}`（见 `ai/MIGRATION-PLAN-20261222.md`、`ai/memory/migration-20261222/moves.json`），本文全部旧路径已同步为新路径；工具目录 `ai/scripts/py27` 与数据目录 `ai/memory/py27-audit` 未移动。此时旧路径 13135 条 D + 新目录未跟踪 + 5 个脚本 M 尚未提交，严禁 `git add -A`。`fm_check.js` 依赖的 `work/blog/node_modules/hexo-front-matter` 随 hexo 骨架移走，报 `MODULE_NOT_FOUND`；用户已裁定 hexo 暂不管，这道门禁跳过即可。
> **2026-12-22 晚增量**：新增 60 张经典算法 A 卡 `work/27.py-interview-3000/target/07-算法专题/A303-*.md`～`A362-*.md`，A 卡 269 / 题库 5060；另对 66 张卡做 self_ref 措辞归一、抽检修复 Q081 / Q5003 / Q5002，`blog` 已同步 5060。本文其余位置出现的 5000 / 209 为历史快照。
> **2026-12-23 增量**：版本敏感 Q 卡批量复核修 13 张卡 21 处版本事实错误（Q5108 / Q5007 / Q5109 / Q5214 / Q5617 / Q5539 / Q5038 / Q5577 / Q7156 / Q596 / Q5588 / Q2620 / Q5159）；新增 38 张 P1 薄弱专项 Q 卡 `work/27.py-interview-3000/target/01-语言核心与底层/Q7901-*.md`～`Q7914-*.md`、`02-并发与网络工程/Q7915-*.md`～`Q7934-*.md`、`04-数据库与缓存/Q7935-*.md`～`Q7938-*.md`（含操作系统专题 6 张）。A 卡 269 / Q 卡 4829 / 题库 5098，`blog` 已同步 5098；门禁 PASS 7 / SKIP 1 / FAIL 0，结构扫描 18 项异常全 0，另顺带修 3 张计时/环境敏感旧卡（Q577、Q5612、Q5524），全量 5098 块隔离实跑 PASS、失败 0。详见 `_AUDIT_LOG.md` 第十二节。
> **细账**在 `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/_AUDIT_LOG.md`，这里只写接手要用到的。

全文里有三个简称，含义固定如下，别的地方都写全路径：

| 简称 | 绝对路径 |
|---|---|
| **题库根** | `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target` |
| **工具目录** | `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27` |
| **数据目录** | `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit` |

## 0. 先看这里

### 0.1 三十秒对齐

| 问题 | 答案 |
|---|---|
| 这是什么 | 5000 张 Python 面试题卡（Q 系面试题 4791 张 + A 系笔试题 209 张），每张是一问一答加一段能实跑的 Python 演示。博客课程编号 27，成品进 hexo 站点 |
| 题库在哪 | `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/`，唯一真源，下面 7 个卡片目录 |
| 做到哪了 | 扩量、质量与正确性重审、标点排版、入站全部做完，已本地提交。5000 张的代码块逐块编译并实跑，失败 0。前 7 个提交已经在远端，那是一次误推（第 4.4 节）；之后的提交没推 |
| 唯一剩的大活 | 4370 张没有逐张做语义核查（已审 630 张）。按抽样密度外推约 2600 条问题，其中高严重度约 420 条。没开工，等用户点头 |
| 第一件事 | 跑第 13 节的核对命令，再问用户要不要开精读。点头后先做 70 张试水批（第 10.1 节） |
| 不要做 | hexo 构建与发布；push；改卡片文件名；动源素材；重跑拆题脚本；`git add -A` |

### 0.2 给新 agent 的开场消息（复制即用）

用任何 agent 工具打开项目时，工作区选 `/Users/Wang/Code/github/web-x-blog`。把下面这段原样作为第一条消息发给它：

```text
你接手的是 27 号课「Python 面试」题库，请按顺序做：

1. 完整读交接文档：
   /Users/Wang/Code/github/web-x-blog/ai/handoff/py27-python-interview.md
2. 读仓库规矩：
   /Users/Wang/Code/github/web-x-blog/AGENTS.md
   /Users/Wang/Code/github/web-x-blog/ai/AGENTS.md
3. 跑交接文档第 13 节的核对命令，把输出和文档写的预期逐条对一遍。
4. 把核对结果告诉我，然后问我：「要不要开 27 号题库的语义精读试水批（70 张）？」

在我点头之前：不改任何卡片，不 commit，不 push，不做 hexo。
```

### 0.3 名字很像、但不是 27 号的路径

| 绝对路径 | 是什么 |
|---|---|
| `/Users/Wang/Code/github/web-x-blog/work/py-interview/` | 前作 13 号课（服务端速查，243 个文件），不是 27 号 |
| `/Users/Wang/Code/github/web-x-blog/work/blog/source/_posts/py-interview/` | 13 号的入站稿件，238 篇。27 号的稿件目录多一个 `-3000`，见第 1.5 节 |
| `/Users/Wang/Code/github/web-x-blog/ai/handoff/CURRENT.md` | 另一个项目（AI Agent 课程博客重写）的交接文档，不要改 |
| `/Users/Wang/Code/github/web-x-blog/ai/handoff/fe26-factcheck-r3.md` | 26 号课（前端面试）的交接文档 |

## 1. 绝对路径总表

### 1.1 仓库、文档、登记表

| 用途 | 绝对路径 | 说明 |
|---|---|---|
| 仓库根 | `/Users/Wang/Code/github/web-x-blog` | 所有东西都在它下面。git 仓库，分支 `main` |
| 仓库总说明 | `/Users/Wang/Code/github/web-x-blog/AGENTS.md` | 根目录不承载业务内容，规矩在下面这份里 |
| agent 交接事实源 | `/Users/Wang/Code/github/web-x-blog/ai/AGENTS.md` | 整个仓库的规矩（结构、红线、流程），接手必读 |
| 工作目录 | `/Users/Wang/Code/github/web-x-blog/work/` | 素材、产出、博客站都在这下面 |
| agent 目录 | `/Users/Wang/Code/github/web-x-blog/ai/` | 脚本、记忆、交接文档、提示词都在这下面。27 号的脚本和数据是它的两个子目录，见第 1.6、1.7 节 |
| **本文档** | `/Users/Wang/Code/github/web-x-blog/ai/handoff/py27-python-interview.md` | 你正在读的这份 |
| **审计台账** | `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/_AUDIT_LOG.md` | 114 行。每一轮做了什么、数字、遗留、工具。想了解细节先读它 |
| **状态断点** | `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/STATE.md` | 上一轮主会话留下的状态与边界，40 行 |
| 共享备忘 | `/Users/Wang/Code/github/web-x-blog/ai/memory/MEMORY.md` | 多会话共用的待办和记录。27 号的指针在「待办 / 进行中」一节（目前第 54 行）。行号会漂移，按「27 号 Python 面试题库」搜 |
| 课程登记表 | `/Users/Wang/Code/github/web-x-blog/work/COURSES.md` | 27 号那一行目前是第 48 行，「2026-12-20 增量」说明目前是第 72 行。多会话共享，提交办法见第 4.3 节 |

### 1.2 题库的七个卡片目录

题库根 `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/` 下只有这 7 个卡片目录装卡片，一个文件一张卡，文件名是 `编号-标题.md`。

| 卡片目录（绝对路径） | 张数 | 编号 | hexo 分类 | 没审 | 内容举例 |
|---|---|---|---|---|---|
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/01-语言核心与底层/` | 769 | Q001 ~ Q5278 | Python语言核心 | 672 | 变量和对象的关系、is 和 == 的区别、可变默认参数、深拷贝与浅拷贝 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/02-并发与网络工程/` | 799 | Q046 ~ Q5778 | Python并发与网络 | 699 | threading 基础、守护线程、join、Lock、RLock、Semaphore |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/03-Web后端开发/` | 774 | Q086 ~ Q6278 | PythonWeb后端 | 673 | WSGI、ASGI、HTTP 方法与幂等性、状态码 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/04-数据库与缓存/` | 817 | Q146 ~ Q6828 | Python数据库与缓存 | 715 | Redis 慢日志、SCAN 与 KEYS、bitmap、HyperLogLog、秒杀库存 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/05-数据分析与工程化/` | 814 | Q186 ~ Q7320 | Python工程化 | 712 | groupby 多键聚合、命名聚合、组内排名、shift 与 pct_change |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/06-Agent与LLM及系统设计/` | 818 | Q231 ~ Q7827 | PythonAgent与系统设计 | 716 | SSE 流式协议、流式取消、分片 JSON 的工具调用解析、token 估算 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/07-算法专题/` | 209 | A001 ~ A302 | Python算法笔试 | 183 | 两数之和、有效的括号、合并区间、无重复字符的最长子串 |
| **合计** | **5000** | | | **4370** | |

编号的规律：

- **编号不连续**。每个目录都有源课带来的低号题，交错分布：各目录最小的编号，01 是 Q001，02 是 Q046，03 是 Q086，04 是 Q146，05 是 Q186，06 是 Q231。扩量时加的题是高号，最大到 Q7827，中间有断档（Q3001 ~ Q5000 不存在）。A 系只有 A001 ~ A015 和 A100 ~ A302 两段。
- 所以**按编号找卡不要猜目录**。用 `card_path(编号)`（第 8.2 节）或 `xref.py find`（第 8.4 节）。
- 全库 604 张卡带 mermaid 图。只有 Q138 没有代码块，是纯文字卡。

### 1.3 题库的工程文件

题库根下除 7 个卡片目录，还有这些：

| 绝对路径 | 说明 |
|---|---|
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/_AUDIT_LOG.md` | 114 行。十节：结论、机检、语义抽查、早期分片的记录缺口、跨卡引用、标点排版、hexo 加固、工具、入站、裸写标识符 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/_FINAL_REPORT.md` | 33 行。11-28 扩量终检，加 12-20 的重审小节 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/_NIGHT_STATE.md` | 21 行。扩量期的夜班断点，末尾有重审小节 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/_INDEX.md` | 163 行。源课程 72 个章节的索引和完成公告 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/_GAP_PLAN.md` | 124 行。扩量期的出题清单，已全部消费，只存档 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/pipeline_state.json` | 内容是 `{"watermark": 9999}`，扩量流水线已结束 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/_NIGHT_CONFLICT/` | 重复卡隔离区，42 个文件：41 张后缀 `.off` 的重号卡，加一份 README。不计数、不入站，别删也别恢复 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/_tools/verify_cards.py` | 扩量期的旧校验器，已被 `run_audit.py` 取代 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/.benchmarks/` | 空目录，不用管 |

### 1.4 源素材（只读）

`/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/source/`

**红线：只读。** 不改写、不删除、不归集。外置盘的原件已经删了，这是唯一副本。共 3086 个文件，全部已提交。

| 绝对路径 | 说明 |
|---|---|
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/source/README.md` | 源题库说明：3000 道题（Q001 ~ Q3000）按 6 大类组织，另有算法专题从 A001 起独立编号 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/source/REVIEW-2026-11-13.md` | 源题库的全面审核报告（2026-11-13） |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/source/docs/` | 题目正文，78 个文件：7 个章节目录（题头形如 `### Q001 · 标题`）和一个 `paths` 子目录 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/source/code/` | 3000 个文件，每个源题一段示例代码，按 7 个章节目录分 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/source/scripts/` | 6 个文件：`audit.py`、`classify.py`、`extract_code.py`、`quiz.py`、`build_site.mjs`、`site.css`。源题库自带的脚本，和 27 号的工具无关 |

### 1.5 博客入站稿件与站点

| 绝对路径 | 说明 |
|---|---|
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/blog/` | **入站稿件**，5000 篇，是题库的逐字节拷贝，由 `publish.py` 生成，已提交。不许手改；题库改了就重跑 `publish.py` |
| `/Users/Wang/Code/github/web-x-blog/work/blog/_config.yml` | hexo 站点配置。不动 |
| `/Users/Wang/Code/github/web-x-blog/work/blog/node_modules/` | 站点依赖：hexo 8.1.2、hexo-front-matter 4.2.1。`fm_check.js` 只借它的解析器用，这不是构建 |
| `/Users/Wang/Code/github/web-x-blog/work/blog/public/` | hexo 的生成物。不碰 |

### 1.6 工具（16 个脚本）

全部在工具目录 `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/`。除特别说明，都是 Python 脚本，用 `/usr/local/bin/python3` 跑，从任何目录都能跑。

| 绝对路径 | 作用 | 会不会写盘 |
|---|---|---|
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/common.py` | 公共部分：题库根、数据目录、取卡函数。被其它脚本导入 | 不会 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/show.py` | 打印卡片正文，可附实跑输出 | 不会 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/out.py` | 在空目录里实跑卡片代码块，打印输出尾部 | 只写系统临时目录 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/run_audit.py` | 增量机检：逐块编译并实跑 | 追加 `machine_check.tsv` |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/patch.py` | 精确替换（导入用的函数） | 改卡片 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/ledger.py` | 问题台账与已审记录 | 写数据目录 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/polish.py` | 标点排版规则 | `stats`、`sample` 只读；`apply` 改卡片 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/md_emph.py` | 裸写标识符被当成加粗：检测、修复、核对 | `scan`、`verify` 只读；`apply` 改卡片 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/fm_check.js` | 用 hexo 自带的解析器校验 front-matter 和结构。用 node 跑 | 不会 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/xref.py` | 跨卡引用：扫描、找卡、生成候选 | `find` 只读；`scan`、`propose` 写数据目录 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/xref_review.py` | 引用裁决的复核 | 不会 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/xref_apply.py` | 引用裁决落盘 | 改卡片 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/publish.py` | 题库 → 入站稿件 | 写入站目录 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/shards.py` | 重新生成抽样分片。**不要跑**，见第 1.8 节 | 覆盖分片文件 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/hexo_iso_build.py` | 隔离构建。**不要跑**，见第 1.8 节 | 写 `/tmp/py27-iso` |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/hexo_page_check.py` | 渲染页检查。**不要跑**，见第 1.8 节 | 不会 |

详细用法见第 8 节。

### 1.7 审核数据

全部在数据目录 `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/`。怎么读见第 9 节。

**状态与台账**

| 绝对路径 | 说明 |
|---|---|
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/STATE.md` | 状态断点，40 行 |
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/findings.tsv` | 语义问题台账，257 行，全部已处理 |
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/done/` | 已审卡清单，18 个文件、630 个编号。**判断一张卡审没审，以这里为准** |

`done` 目录下的 18 个文件：`early72.done`（29）、`mc2.done`（6）、`s0a.done`（37）、`s0b.done`（37）、`s1a.done`（24）、`s1b.done`（38）、`s2a.done`（39）、`s2b.done`（34）、`s3a.done`（38）、`s3b.done`（39）、`s4a.done`（40）、`s4b.done`（39）、`s5a.done`（40）、`s5b.done`（39）、`s6a.done`（40）、`s6b.done`（39）、`s7a.done`（40）、`s7b.done`（32）。括号里是编号数。

**抽样分片清单**

| 绝对路径 | 说明 |
|---|---|
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/shards/` | 16 个文件：`s0a.txt` 到 `s7b.txt`，每第 8 张抽 1 张，共 625 张。每行一个相对题库根的路径 |

**机检记录**

| 绝对路径 | 说明 |
|---|---|
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/machine_check.tsv` | 机检记录，5169 行。列：`path`、`sha1`、`rc`、`secs`、`round`、`note`。`sha1` 是代码块的哈希 |
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/machine_check.log`、`/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/machine_check_r2.log` | 机检的终端日志。`*.log` 被 `.gitignore` 忽略，不进提交 |

**跨卡引用**

| 绝对路径 | 说明 |
|---|---|
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/xref_applied.tsv` | 实际改过的引用，220 行 |
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/xref_suspect.tsv`、`/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/xref_hi_suspect.tsv` | 启发式扫出的可疑引用 |
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/xref_propose_all.tsv`、`/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/xref_propose_lo.tsv` | 生成的候选 |
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/xref_slice_1.tsv`、`/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/xref_slice_2.tsv`、`/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/xref_slice_3.tsv` | 待裁决的三个切片 |
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/xref_dec_1.tsv`、`/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/xref_dec_2.tsv`、`/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/xref_dec_3.tsv` | 三个切片的裁决结果 |
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/xref_early_shards_done.txt`、`/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/xref_early_shards_unmod.txt` | 早期 7 个分片里，审查当天改过的 204 张和没改过的 72 张的清单 |

**早期分片复核**

| 绝对路径 | 说明 |
|---|---|
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/early_recheck.tsv` | 72 张的逐张复核结果 |
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/early_recheck_list.tsv` | 这 72 张的清单 |
| `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/hexo-iso-build.log` | 隔离构建的日志。被 `.gitignore` 忽略 |

### 1.8 不要跑、不要动的东西

| 绝对路径 | 原因 |
|---|---|
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/split_py_interview.py` | 拆题脚本。会拿源题**覆盖**已经修过的卡片。课程 26 的同类脚本冲掉过 2016 个文件。没有理由再跑 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/shards.py` | 会覆盖现有的 16 个抽样分片文件 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/hexo_iso_build.py` | 隔离构建。用户明确说 hexo 不需要做 |
| `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/hexo_page_check.py` | 渲染页检查。同上 |
| `/Users/Wang/Code/github/web-x-blog/ai/prompts/py-interview-night.md` | 扩量期的夜班提示词，已停用 |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/_NIGHT_CONFLICT/` | 重复卡隔离区。别删，也别恢复成 `.md` |
| `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/source/` | 源素材。只读 |
| `/Users/Wang/Code/github/web-x-blog/ai/handoff/CURRENT.md` | 别的项目的交接文档，不要改 |

### 1.9 ZCode 的用户侧记忆

`/Users/Wang/.zcode/cli/memories/projects/web-x-blog-7568cff81c4a4cc3/memory/course-27-python-interview.md`

这是 ZCode 这个工具自己的记忆文件。接手的 agent 如果用同一套记忆，会自动加载；别的工具没有这个文件也不影响，它的内容都写进了本文档。做完一批要更新它（如果有的话）。

## 2. 用户定的规矩（别踩）

1. **回复只给结论**。用户明确要求：思考过程不要展示在界面上，放到后台处理，省 token。
2. **源素材只读**。`/Users/Wang/Code/github/web-x-blog/work/source/` 下不改写、不删除、不归集。
3. **agent 相关的东西一律放 `/Users/Wang/Code/github/web-x-blog/ai/`**。脚本进工具目录，数据进数据目录。仓库根只留说明文件和 `.gitignore`，不承载业务内容。
4. **跨会话还要用的产物不放 `/tmp`**。macOS 会清掉三天没访问的 `/tmp` 文件。早期 7 个分片的逐卡台账就是这么丢的。
5. **不改卡片文件名，不给卡片重新编号**。入站稿件的路径取决于文件名，改了就是改已发布的 URL。
6. **不要重跑拆题脚本** `/Users/Wang/Code/github/web-x-blog/ai/scripts/split_py_interview.py`。会写盘的旧脚本，别顺手带参数试跑。
7. **不重命名、不重建 automation**。27 号的夜班心跳 `automation-f9ce0efe` 已经停了，不要重建。
8. **commit 和 push 由用户决定**。这一轮用户说了「完成所有收尾」「按照你的建议 全部收尾」，所以做了本地 commit。后面开新批次时，批次结束要不要 commit，按用户当时的指示办，没指示就问。**push 没有得到过授权**：2026-12-20 出过一次事故，上一轮的主会话在核对本文件里的命令时，脚本误执行了 `git push origin main`，把当时 main 上全部 59 个未推送提交推到了远端（经过见第 4.4 节）。那是事故，不是先例。
9. **hexo 不归 agent 管**。用户原话「hexo 不需要你来做」。构建、隔离站、渲染页检查、回灌 `/Users/Wang/Code/github/web-x-blog/work/blog/public/` 都不要做。
10. **别的会话在同一台机器上并行干活**。它们的进程占 CPU，不是你的，不要杀。所以性能类数字噪声大。
11. **全库精读不要一口气开**。用户没点名要做。先问，要开就按目录分批。

## 3. 运行环境

- **跑卡片代码必须用 `/usr/local/bin/python3`**（CPython 3.12.2）。PATH 上的 `python3` 是别的工具带的 3.13，版本对不上，卡片里和版本相关的结论会变。
- **node 是 `/Users/Wang/.local/bin/node`**（v26.8.2）。只有 `fm_check.js` 用它。
- **已装的包**：uvicorn 0.52.4、fastapi 0.141.1、pandas 3.0.6、numpy 2.5.2、SQLAlchemy 2.1.1、httpx 0.28.1、matplotlib 3.11.2、markdown-it-py 4.2.0、PyYAML 6.0.3、Django 4.2.5、redis 5.0.8、aiohttp 3.14.3、pydantic 2.13.4、pytest 9.1.1、scipy 1.18.1。
- **没装的包**：flask、psycopg、psycopg2、hypothesis。用到它们的卡（flask 5 张、psycopg 3 张、psycopg2 4 张、hypothesis 2 张）在演示里都有「没装就打印说明跳过」的守卫，所以机检能过。**如果你装了或卸了包，全库机检的结论要重跑。**
- 临时目录：`show.py`、`out.py`、`run_audit.py` 实跑时在系统临时目录下各建一个空目录（前缀 `py27show_`、`py27out_`、`py27audit_`），不进仓库。
- macOS 没有 `shuf`，`cat -A` 也不可用；随机抽样用 Python 的 `random`。

## 4. git 状态与提交办法

### 4.1 这一轮的本地提交

分支 `main`。27 号这一轮共 8 个本地提交。前 7 个已经在远端（随 2026-12-20 的误推，见第 4.4 节），第八个没推：

| 提交 | 内容 |
|---|---|
| `3aa2b024c` | 还原点：11-25 以来题库目录的全部未提交改动（复盘化 + 重审），加审计数据与工具 |
| `f12a1bd70` | 第一轮标点排版统一 + hexo 加固 |
| `d6af2953b` | 文档、入站脚本、COURSES 登记 |
| `1b5338535` | 第二轮标点（英文词后的半角逗号和分号）+ 裸写标识符补反引号 |
| `1507a7132` | 入站 5000 篇 |
| `53b2bcd1e` | 收尾定稿的文档 |
| `a576685d6` | 交接文档第一版 |
| （第八个） | 本文档的全绝对路径详版，另有 `ledger.py add` 兼管制表符分隔、各记录里补记误推事故。哈希用 `git log` 看，它是 27 号最新的一个提交，**没推** |

提交信息惯例：单行，`feat(课程27): …`、`fix(课程27): …`、`docs(课程27): …`、`style(课程27): …`，写清批次与数量，不写正文、不加署名尾注。

### 4.2 共享的工作区

接手时 27 号范围内应当没有未提交的改动。工作区里另有几千个条目是**其它会话**的未提交改动（课程 26、35、渡一等），不是你的。不要 `git add -A`，不要 `git stash -u`，不要 `git clean`。

### 4.3 共享文件：只提交自己的行

`/Users/Wang/Code/github/web-x-blog/work/COURSES.md` 和 `/Users/Wang/Code/github/web-x-blog/ai/AGENTS.md` 被多个会话同时改，工作区里有别人没提交的改动。要提交自己在 27 号那一行的修改，同时不带走别人的，用「HEAD 的内容 + 自己的改动」做一个 blob 暂存。下面这段原样可跑，不产生临时文件：

```bash
/usr/local/bin/python3 - <<'PY'
import os, subprocess
REPO = "/Users/Wang/Code/github/web-x-blog"
FILE = REPO + "/work/COURSES.md"     # 要提交的共享文件的绝对路径；换文件就改这里
ROW = "| 27 |"                       # 能定位你改的那一行的开头；换文件就改这里
def git(*a, **k): return subprocess.run(["git", *a], cwd=REPO, check=True, capture_output=True, **k).stdout
path = os.path.relpath(FILE, REPO)   # git 里用的是相对仓库根的路径，所以这里要换算一次
head = git("show", f"HEAD:{path}").decode("utf-8")
work = open(FILE, encoding="utf-8").read()
row = lambda t: next(l for l in t.split("\n") if l.startswith(ROW))
blob = git("hash-object", "-w", "--stdin", input=head.replace(row(head), row(work)).encode("utf-8")).decode().strip()
git("update-index", "--cacheinfo", f"100644,{blob},{path}")
print("已暂存", FILE, "里自己的那一行")
PY
git -C /Users/Wang/Code/github/web-x-blog commit -m "docs(课程27): …"     # 不要带路径参数，否则会把工作区整份文件提交进去
```

拿不准就别提交这两个文件，只改工作区，在汇报里说明，让用户或下一个提交它的人带走。

### 4.4 push，和 2026-12-20 的误推事故

远端是 `git@github.com:Ny-Open-Projects/web-x-blog.git`，`main` 跟踪 `origin/main`。

**经过**：2026-12-20，上一轮的主会话写完本文件后做核验，脚本把文件里的命令原样取出来执行，靠黑名单排除写操作。黑名单写的是 `git push`，没拦住 `git -C <仓库> push origin main` 这种写法，结果 push 真的执行了，而且成功。

**推上去的是什么**：范围 `241a11fef..a576685d6`，59 个提交（课程 35 的 46 个、27 号的 7 个、其它 6 个），10451 个文件，提交日期 12-05 ~ 12-20。课程 35 那边用户明确交代过「不要 push」，所以这次也违反了那条。推上去的内容里按常见密钥的样式扫过一遍，只命中两个明显是占位例子的 `sk-abcdef…`。本地仓库没有任何改动，也没有多出提交。

**现状**：`origin/main` 停在 `a576685d6`。本地比远端多出来的只有第八个提交（本文件的详版）。没有做任何回退：强推回退同样是外发操作，要用户决定。

**用户要是决定撤回**，命令是下面这条，作用是把远端的 `main` 退回事故前的位置。它改写远端历史：执行前要确认别的会话这期间没有再推过东西；退回之后本地 `main` 会重新领先远端 59 个提交；如果仓库是公开的，被推上去的那批提交在 GitHub 上按哈希仍然可能找得到。**这条命令没有实跑过，也不该由 agent 实跑。不要自己执行，等用户明确说。**

```bash
git -C /Users/Wang/Code/github/web-x-blog push --force-with-lease=main:a576685d6 origin 241a11fef:main
```

在那之后 push 仍然只由用户决定。用户明确要求推新的提交时：

```bash
git -C /Users/Wang/Code/github/web-x-blog push origin main
```

### 4.5 2026-12-22 目录迁移后的 git 状态与提交范围

实盘（2026-12-22 15:48，只读核对）：27 号范围内 `13135 D`（旧三段路径）+ `1 ??`（`work/27.py-interview-3000/` 整目录）+ `7 M`（`ai/scripts/py27` 下 5 个脚本 + 本交接文档 + `STATE.md`）。当前 HEAD 已前进到渡一任务的提交，所以**严禁全库 `git add -A`**，必须按下面的精确路径白名单分批暂存：

```bash
B=/Users/Wang/Code/github/web-x-blog
git -C "$B" add -A -- work/target/27-python-interview work/source/27.python-interview-3000 work/blog/source/_posts/py-interview-3000
git -C "$B" add -A -- work/27.py-interview-3000
git -C "$B" add -A -- ai/scripts/py27 ai/memory/py27-audit ai/handoff/py27-python-interview.md
git -C "$B" status --porcelain -- work/target/27-python-interview work/source/27.python-interview-3000 work/blog/source/_posts/py-interview-3000 work/27.py-interview-3000 ai/scripts/py27 ai/memory/py27-audit ai/handoff/py27-python-interview.md
```

上面的命令只做暂存与核对，**commit 与 push 一律等用户明确授权**。暂存后核对：27 号范围内不应再有未跟踪、D、M；同时确认渡一任务的改动未被混入暂存区。

---
## 5. 卡片长什么样

一张卡一个文件。以 `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/04-数据库与缓存/Q2225-冷热晋升判定-频次-新近度与体积预算.md` 为例（内容有删节）：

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

- **front-matter 的 `title` 必须带双引号**。裸的 `title: [Q2225] …` 会让 hexo 的 YAML 解析器直接抛异常。
- **正文 H3 和 front-matter 的 title 文字一致**，允许差反引号。
- **编号**：源课带来的题是 Q001 ~ Q3000；扩量题是 Q5001 ~ Q7827。笔试题是 A 系，全在 07 目录。全库编号唯一。
- **A 卡里引用的 `Q1xx` ~ `Q2xx` 多是扩量时的计划编号**，实际内容一般落在同号的 A 卡或 60xx ~ 78xx 的卡上。07 目录的这类引用已经纠过 220 处；在别的目录看到 A 卡引用低号位的 Q 卡，多留个心眼。
- 正文含 `{{` 或 `{%` 的卡（26 张）带 `disableNunjucks: true`。
- 代码块第一行是 `# file: …`，末尾有 `if __name__ == "__main__":` 守卫。演示在守卫里断言或打印正文强调的结论。

## 6. 已经完成的（截至 2026-12-20）

### 6.1 总表

| 项 | 结果 |
|---|---|
| 扩量 | 从源课的 3000 道题加 A 系，扩到 5000 张（扩量题 1791 张），2026-11-28 收官 |
| 复盘化 | 全库卡片补齐「复盘追问」等结构，11-25 ~ 11-28 的未提交改动在 `3aa2b024c` 里收口 |
| 机检 | 5000 张、4999 个 python 代码块（Q138 是纯文字卡），逐块编译 + 空目录独立实跑，**失败 0**。22 张超过 10 秒（最长 Q6815 约 57 秒、Q7161 约 54 秒、Q6043 约 53 秒），都是真实基准，没瘦身 |
| 语义抽查 | 每第 8 张抽 1 张共 625 张，16 个分片全部看完，记问题 257 条（高 41 / 中 119 / 低 97），**全部修完复验** |
| 早期分片补课 | 最早 7 个分片的逐卡台账丢在了 `/tmp`。12-20 把其中没改动的 72 张重新复核，29 张有问题已修；另 204 张只补登了「审查当天改过」的记录 |
| 跨卡引用 | 07 目录 209 张 A 卡，572 条可疑引用逐条裁决，纠 220 处 / 81 张。01 ~ 06 目录只抽样核过（每目录 14 条共 84 条，全对） |
| 标点排版 | 全角标点后的多余空格删 6906 处 / 2947 张；英文词、数字、右括号后的半角逗号 6495 处、紧跟汉字的半角分号 3183 处转全角（3052 张、6729 行） |
| 裸写标识符 | 没加反引号的 `__init__` 这类名字 1583 处、`2**64 … 2**100000` 这类凑成一对的 `**` 6 对、`Item(**x)` 1 处，共 294 张，全部补了反引号 |
| hexo 加固 | 5000 张 title 加引号；26 张加 `disableNunjucks` |
| 入站 | 5000 篇拷到 `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/blog/`，与题库逐字节一致，已提交。隔离构建验证过 5000 页 0 错误（在用户叫停之前做的） |

审查期间共改动卡片 931 张。

### 6.2 语义抽查的 16 个分片

每个分片的清单在 `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/shards/<分片>.txt`，已审记录在 `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/done/<分片>.done`。

| 分片 | 卡数 | 问题数 | 逐卡台账 |
|---|---|---|---|
| s0a、s0b、s1a、s1b、s2a、s2b、s3a（最早 7 个） | 277 | 丢失。其中 72 张复核出 29 条（高 8 / 中 9 / 低 12） | 复核的在 `findings.tsv` 的 `early72`，其余 204 张只有已审记录 |
| s3b | 39 | 16 | 有 |
| s4a | 40 | 34 | 有 |
| s4b | 39 | 30 | 有 |
| s5a | 40 | 17 | 有 |
| s5b | 39 | 15 | 有 |
| s6a | 40 | 30 | 有 |
| s6b | 39 | 25 | 有 |
| s7a | 40 | 29 | 有 |
| s7b | 32 | 26 | 有 |
| mc2（机检失败卡） | 6 | 6 | 有 |

### 6.3 实际出现过的问题类型

精读时重点找这几类，都是这个题库里真出现过的。实例见 `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/_AUDIT_LOG.md` 第三节。

- **事实说错**：版本、默认值、库的行为与实测不符。例如 A239 说「Redis 6.2+ 才能在脚本里调 TIME」，A295 说 `str.find` 是 Two-Way 算法。
- **正文数字和自己的代码算出来对不上**：Q7545、A255（回表示例的耗时结论方向相反）。
- **题答自相矛盾、追问的回答和正文打架**：Q7220、Q5242。
- **演示走不到正文强调的分支**：分支一次都没执行，断言恒真，打印的是常量。例如 Q1332、Q5206、Q6178。
- **标注 3.9+ 却用了 3.10 的语法**：Q7529、Q7585。
- **配图画的是别的卡**：Q2025、Q2860。
- **跨卡引用指错**：见上面的跨卡引用一项。

### 6.4 复验口径

任何时候改完卡，下面几条都应当满足：

```bash
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/polish.py stats        # changed 0、bad 0
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/md_emph.py scan        # 误伤 0 处
/Users/Wang/.local/bin/node /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/fm_check.js      # 文件 5000，失败 0
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/ledger.py open        # 「-- 未处理 0 条」
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/publish.py --check    # 缺 0 / 多 0 / 内容不同 0
```

## 7. 没完成的

### 7.1 大头：4370 张没做逐张语义核查

已审 630 个编号，剩 4370 张。目录的绝对路径见第 1.2 节。

| 目录 | 共有 | 没审 | 其中低号源课题 | 其中扩量题 | 每批 70 张约需 |
|---|---|---|---|---|---|
| 01 语言核心与底层 | 769 | 672 | 433 | 239 | 10 批 |
| 02 并发与网络工程 | 799 | 699 | 457 | 242 | 10 批 |
| 03 Web 后端开发 | 774 | 673 | 430 | 243 | 10 批 |
| 04 数据库与缓存 | 817 | 715 | 434 | 281 | 11 批 |
| 05 数据分析与工程化 | 814 | 712 | 434 | 278 | 11 批 |
| 06 Agent 与 LLM 及系统设计 | 818 | 716 | 433 | 283 | 11 批 |
| 07 算法专题（A 系） | 209 | 183 | 0 | 0 | 3 批 |
| **合计** | **5000** | **4370** | **2621** | **1566** | **66 批** |

- 抽样问题密度是每张 0.60 条（高严重度 0.10 条），各分片之间差一倍（每 40 张 17 到 34 条）。外推到 4370 张是 1800 到 3900 条，中位约 2600 条，高严重度约 420 条。
- **工作量没有实测速率**。参照：这一轮 625 张、257 条从 12-11 做到 12-20，中间断过几天。剩下的是 7 倍的卡、10 倍的问题，量级按周计。
- **token 粗估**：每张约 2000 token，只读一遍约 900 万，核实修复还要再翻几倍。
- 所以先做试水批（第 10.1 节），拿到实测的每批耗时、问题数，再决定全量做还是只挑高严重度做。

### 7.2 小项

| 事项 | 现状 | 建议 |
|---|---|---|
| 后面跟空格和汉字的 `**kw`（如「传 **kw 给下层」） | 没法和合法加粗区分，没处理、没统计 | 并入精读，看到再手工加反引号 |
| 01 ~ 06 目录的跨卡引用 | 只抽样核过，约 4300 条没逐条看 | 不建议做。真要做，用第 8.4 节的 xref 工具，几个长会话 |
| `/Users/Wang/Code/github/web-x-blog/ai/memory/MEMORY.md` 里 27 号的指针行 | 在工作区里，没提交。这是多会话共享文件 | 不用管，随别人的提交带走 |
| `/Users/Wang/Code/github/web-x-blog/work/COURSES.md` | 27 号那一行、「2026-12-20 增量」说明行和变更记录条目都已提交；文件里剩下的未提交改动是别的会话的 | 不用管。以后要改 27 号那一行，按第 4.3 节只提交自己的行 |
| push | 27 号前 7 个提交已被误推到远端（第 4.4 节）；第八个没推 | 撤回还是保留，以及以后推不推，都由用户决定 |

### 7.3 故意不做的（有原因，别当成遗漏）

| 事项 | 原因 |
|---|---|
| 22 张慢卡瘦身 | 都是真实基准，正文引用了实测数字，缩小规模会让正文数字失效 |
| 半角冒号、问号、感叹号不转全角（1239 + 284 + 18 处） | 有记号用法：`IP:端口`、SQL 的 `?` 占位符、正则的 `.*?`、f-string 的 `!s`。机械转换会改错 |
| 汉字后面的半角逗号不动 | `(词, 词频)` 这类代码式写法，转了反而不像代码 |
| 01 ~ 06 目录引用不逐条核 | 约 4300 条，抽样 84 条全对。投入产出不划算 |
| 全库精读不自己开 | 量级按周计，要用户定范围 |
| hexo 构建、渲染检查、回灌 public | 用户明确不需要 agent 做 |
| 早期 204 张的问题清单不重建 | 当时放 `/tmp` 已丢，只能确认「审查当天改过」，无法逐条还原 |

## 8. 工具手册

全部用绝对路径调用，从任何目录都能跑。

### 8.1 看卡与实跑

```bash
# 打印卡片正文（不含 front-matter）。编号或路径都行，一次可以给多个
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/show.py Q2225
# 同上，并附上代码块实跑输出的尾部
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/show.py --run Q2225
# 在空目录里独立实跑，打印标准输出尾部
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/out.py Q2225 A104
```

`out.py` 的环境变量：`PY27_OUT` 尾部行数（默认 40）、`PY27_LIMIT` 超时秒（默认 90）、`PY27_HEAD=1` 另打印输出头部。

### 8.2 改卡

不是命令行工具，是在 Python 里导入用的函数。规则是**精确替换，旧串必须恰好出现一次**，否则跳过并打印 SKIP。

```python
import sys
sys.path.insert(0, "/Users/Wang/Code/github/web-x-blog/ai/scripts/py27")
from patch import apply, apply_all, replace_block, replace_mermaid, replace_span, drop_doubt

G = lambda q: f"0[1-7]-*/{q}-*.md"                  # 通配符必须写成相对题库根，这是函数的要求；拿不准目录就这样写
apply([(G("Q2225"), "旧文本", "新文本")])            # 返回 None，不要写成 r += apply(...)
apply_all(G("Q1888"), "旧文本", "新文本", min_count=2)   # 替换全部出现，少于 min_count 会断言失败
replace_block(G("Q2225"), 新代码)                     # 整块替换 python 代码块，围栏保留
```

- `replace_block` 的新代码**必须自带** `# file: …` 首行和 `if __name__ == "__main__":` 守卫，否则空输出也会通过机检。换完一定用 `out.py` 看一眼输出还在。
- `replace_mermaid(编号, 新图)` 替换卡内唯一的 mermaid 图；`replace_span(编号, start, end, 新文本)` 替换 `[start, end)` 之间的内容；`drop_doubt(编号)` 删掉 `> [存疑]` 批注行。
- `/Users/Wang/Code/github/web-x-blog/ai/scripts/py27/common.py` 里还有 `card_path(编号)`（按编号找卡，必须恰好一张，返回绝对路径）、`all_cards()`（全部卡片，按路径排序）、`qid_of(路径)`、`rel(路径)`、`python_block(路径)`。

### 8.3 机检与门禁

```bash
# 增量机检：每张卡的 python 块在空目录里编译并实跑。按代码块哈希记结果，已有通过记录且代码没变的直接跳过
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/run_audit.py --workers 4     # 全量重跑约 13 分钟
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/run_audit.py --only Q2225,A104   # 只检指定的卡，改完代码用这个
```

- `--limit`（默认 150）是**单卡超时秒数**，不是卡数。`--retry-limit`（默认 900）是并行失败后串行重试的超时。
- 并行跑失败或超时的卡，最后会串行重试一次（固定端口的卡并行会打架），仍失败的才算真失败。

```bash
# 标点规则：stats 只读统计并预检，sample 看样例，apply 落盘。改完卡先跑 stats，changed 不是 0 就说明新写的文字不合规则
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/polish.py stats
# 裸写标识符被当成加粗的检测：scan 只读（半分钟到 3 分钟，看机器忙不忙），apply 修复，verify 核对
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/md_emph.py scan
# 用 hexo 自带的解析器校验 front-matter 和结构。不给参数查题库；给目录就查那个目录
/Users/Wang/.local/bin/node /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/fm_check.js
```

### 8.4 跨卡引用

```bash
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/xref.py scan 07          # 扫描并写 xref_suspect.tsv；不给参数扫全库
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/xref.py find 冷热晋升      # 按标题找卡。只匹配标题，别用编号模式
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/xref.py propose 07 类别     # 生成待裁决的引用切片
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/xref_review.py 1 fix      # 复核裁决：raw / keep / fix
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/xref_apply.py 1 --dry     # 把裁决落到卡片；文件顶部的 OVERRIDE 字典放人工覆盖
```

这几个脚本对未知参数会直接报错退出（以前子代理跑 `--help` 把结果文件覆盖成空过）。

### 8.5 台账

```bash
# 从标准输入读问题行。每行：<编号> | 【高|中|低|存疑】 | <问题> | <建议>
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/ledger.py add r01a
# 把这些卡在该分片的问题标为已处理。写 all 则标所有分片，后面必须跟卡号
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/ledger.py mark r01a Q2225 Q1974
# 列出未处理问题。可以限分片、限严重度
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/ledger.py open
# 各分片问题数与已审卡数
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/ledger.py stat
# 记已审，没问题的卡也要记
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/ledger.py done r01a Q2225 Q1974
```

`add` 的分隔符是竖线，问题和建议里不要再写竖线（制表符分隔的行也认）；`add` 会顺带把涉及的卡记为已审。

### 8.6 入站

```bash
# 把 01 ~ 07 目录的卡拷到入站目录，只拷不改。可重复执行，会删掉题库里已经没有的旧稿
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/publish.py
# 只校验：缺 / 多 / 内容不同都应当是 0
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/publish.py --check
```

题库每改一次，入站就要重新同步一次。

## 9. 审核数据怎么读

文件清单见第 1.7 节。这里说怎么用。

- **判断一张卡审没审**：看 `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/done/` 里的编号，不看 `findings.tsv`（没问题的卡不进台账）。算「还有多少张没审」的脚本在第 10.1 节后面。
- **`findings.tsv`** 的列：`rep`（分片）、`path`、`qid`、`sev`、`problem`、`suggestion`、`status`。现在 `status` 全是 `done`。
- **`machine_check.tsv`** 是追加写的，同一张卡可能有多行，看最新一行。`sha1` 是代码块的哈希，用它和当前代码比对就知道机检结论还作不作数。

## 10. 下一步怎么做

### 10.1 先问，再跑一批试水

1. **先问用户要不要开精读**。这是量级按周计的活，用户没点名之前不要自己开。
2. 用户点头后，**先做一批 70 张**。从 01 目录没审的卡里按路径顺序取前 70 张，分片名用 `r01a`。
3. 这一批的目的是拿三个实测数：一批要多久、出多少条问题、高严重度占多少。拿到以后再和用户定后面是全量做、还是只挑高严重度做。

生成分片清单。清单文件放在 `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/shards/`，下面这段原样可跑：

```bash
/usr/local/bin/python3 - <<'PY'
import os, sys
sys.path.insert(0, "/Users/Wang/Code/github/web-x-blog/ai/scripts/py27")
from common import all_cards, qid_of, rel
from ledger import done_set
DATA = "/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit"
name, d = "r01a", "01-"            # 本批的分片名、目录名前缀，每批只改这两个
out = f"{DATA}/shards/{name}.txt"
assert not os.path.exists(out), f"{out} 已存在，换个分片名"
done = done_set()
todo = [c for c in all_cards() if qid_of(c) not in done and rel(c).startswith(d)]
batch = todo[:70]                  # all_cards() 已按路径排序，取到的永远是这个目录接下来没看的 70 张
open(out, "w", encoding="utf-8").write("".join("./" + rel(c) + "\n" for c in batch))
print(len(batch), "张，从", qid_of(batch[0]), "到", qid_of(batch[-1]))
PY
```

此刻跑出来的结果是「70 张，从 Q002 到 Q1290」。以后每批都跑这一段，只改开头的 `name`（接着取 `r01b`、`r01c`……）和 `d`（01 目录做完再换 `"02-"`，分片名换成 `r02a`）。清单文件已经存在时脚本会拒绝覆盖。分片名只是台账里的分组名，别和已有的 `s0a` ~ `s7b`、`mc2`、`early72` 重名。

注意：01 目录排在前面的全是源课带来的低号题。没审的 4370 张里低号题 2621 张、扩量题 1566 张、A 系 183 张，两类题的成色可能不一样，试水批的密度不要直接当成全库密度。

算「还有多少张没审」，按目录分：

```bash
/usr/local/bin/python3 - <<'PY'
import sys, os, collections
sys.path.insert(0, "/Users/Wang/Code/github/web-x-blog/ai/scripts/py27")
from common import all_cards, qid_of
from ledger import done_set
done = done_set()
per, tot = collections.Counter(), collections.Counter()
for c in all_cards():
    d = os.path.basename(os.path.dirname(c))
    tot[d] += 1
    per[d] += qid_of(c) not in done
for d in sorted(tot):
    print(d, "共", tot[d], "没审", per[d])
print("已审编号", len(done), "没审合计", sum(per.values()))
PY
```

### 10.2 一批的标准流程（七步）

**第 1 步：子代理只读审查。** 一次只开一个子代理（同时开三个会触发「进行中的请求过多」）。子代理不写题库，只交报告。提示词照下面写，把 `<分片>` 换掉：

```text
你是 Python 技术内容的审查员，只读，不改任何题库文件。

任务：逐张审查清单 /Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/shards/<分片>.txt 里的卡片
（每行一个相对路径，相对 /Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/），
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
  printf 'Q2225 | 低 | 「这里件的脚本」不成词 | 改为「本卡」\nQ1974 | 中 | …… | ……\n' \
    | /usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/ledger.py add r01a
  ```

  - 问题和建议里不要写竖线「|」（`a | b` 改写成 `a 或 b`），竖线是字段分隔符。子代理报告那种制表符分隔的行也认，可以把核实属实的几行直接管道进来。
  - `add` 会顺带把这些卡记为已审。

- 改文字用 `patch.py` 的 `apply`（旧串恰好一次）。改代码用 `replace_block`，带上 `# file:` 首行和 `__main__` 守卫。改完立刻用 `out.py` 确认输出还在、结论和正文一致。
- 修的原则：演示要真的断言或打印正文强调的结论，不要留走不到的分支；正文数字以代码实跑为准，两者不一致时以实测为准改文字，代码确实错了才改代码；拿不准的事实去查，查不到就把话说保守，不要编。
- 不改文件名，不重排编号，不动源素材。
- 修一条标一条：`ledger.py mark <分片> <编号>…`。

**第 4 步：过门禁。** 改过的卡先单独机检，再过全库的几道：

```bash
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/run_audit.py --only Q2225,Q1974   # 换成本批改过代码的卡
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/polish.py stats                      # changed 应当是 0；不是 0 就先看 sample 再 apply
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/md_emph.py scan                      # 应当是 0；不是 0 就 apply 再 scan
/Users/Wang/.local/bin/node /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/fm_check.js                     # 5000 张 0 失败
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/ledger.py open                      # 「-- 未处理 0 条」
```

**第 5 步：记已审。** 看过没问题的卡也要记：

```bash
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/ledger.py done r01a Q2225 Q1974    # 本批全部编号
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/ledger.py stat
```

**第 6 步：更新记录。** 先改记录再提交，提交完 27 号范围内才不会留下未提交的改动。

- `/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/_AUDIT_LOG.md` 第三节的表加一行（分片、卡数、问题数、逐卡记录）。
- `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/STATE.md` 改状态。
- 本文档第 4.1 节的提交表、第 6、7 节的数字跟着改。
- 有记忆系统的话，更新第 1.9 节说的那个记忆文件。

**第 7 步：同步入站并提交。**

```bash
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/publish.py     # 拷贝并校验
git -C /Users/Wang/Code/github/web-x-blog add -- /Users/Wang/Code/github/web-x-blog/ai/scripts/py27 /Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit
git -C /Users/Wang/Code/github/web-x-blog commit -m "fix(课程27): 语义核查 r01a——70 张 <问题数> 条" -- \
  "/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/0*" \
  /Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/_AUDIT_LOG.md \
  /Users/Wang/Code/github/web-x-blog/ai/scripts/py27 \
  /Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit \
  /Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/blog \
  /Users/Wang/Code/github/web-x-blog/ai/handoff/py27-python-interview.md
```

提交前按用户的规矩确认这一批可以 commit；不要 push。`/Users/Wang/Code/github/web-x-blog/work/COURSES.md` 不要带进这种带路径的提交（原因见第 4.3 节）。改了别的工程文件（比如 `_FINAL_REPORT.md`）就一并加进路径。

### 10.3 推进顺序的建议

- 一个目录做完再开下一个，01 → 02 → … → 07。每个目录 10 到 11 批。
- 每批做完给用户一句话进度：看了多少张、多少条问题、高严重度几条、累计到哪。
- 试水批做完把实测数据报给用户，由用户定后面是全量还是只挑高严重度。想省力气的折中做法是：子代理只报【高】和【中】，【低】不报，主 agent 的核实量能少三分之一左右（这一轮【低】占 97/257）。

## 11. 一批做完的标准

- 清单里每张卡都在 `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/done/<分片>.done` 里。
- 台账里本批的问题 `status` 全是 `done`，`ledger.py open` 打印「-- 未处理 0 条」。
- 第 6.4 节的五条复验命令全部满足。
- `publish.py --check` 缺 0、多 0、内容不同 0。
- 已按用户指示提交（或明确留在工作区等用户提交）。不 push。
- 审计台账、状态断点、本文档的数字已更新。

## 12. 踩过的坑（都真实发生过）

**改卡**

- `patch.py` 的 `apply` 返回 `None`，写 `r += apply(...)` 会报 TypeError。
- 整块替换代码时漏了 `__main__` 守卫，空输出也会通过机检。机检只看退出码。
- 固定端口的卡并行跑会打架。`run_audit.py` 在并行结束后会对失败的卡串行重试一次，仍失败的才算真失败。
- 用 `uvicorn.run()` 起服务的卡永不退出。已有四张（Q087、Q095、Q105、Q108）改成后台线程自测后收尾，新写或重写这类卡时照这个模式。
- macOS 上用 `glob` 重编号会一次撞上多个文件。所以不改文件名。

**统计与脚本**

- 统计标点、引用这类东西必须排除行内代码和围栏代码。曾把行内代码里的分号算进去，误报「58 处」。
- 批量改稿的脚本必须能在内存里核对「分段重组等于原文、代码段逐段不变、散文只少空白」。`polish.py` 第一版重组时丢了换行，159 张卡被这个预检拦下才没写坏。
- 别在 shell 的 heredoc 里拼正则，反斜杠会写成两个，而且要到模块加载后才发现。正则代码用编辑器写，写完先拿几个样例单测。
- 认「被当成加粗的 Python 写法」必须用 markdown 解析器实际解析，正则分不清合法加粗。`**kwargs` 那一类只认调用写法，规则一放宽就会把 `**frozen=True**` 这种合法加粗包进反引号。
- 交接文档里的命令，要从文档里原样取出来跑一遍再交付。第一版的台账示例把分隔符写成了制表符，而工具当时只认竖线，是对着源码校对才发现的。

**协作**

- 同时开三个子代理会触发限流，一次只开一个。
- 子代理跑脚本的 `--help` 之类未知参数，曾把结果文件覆盖成空。脚本现在会拦截，给子代理的提示词里也要写清可用命令。
- 其它会话的进程占 CPU，不要杀；负载高时基准类数字偏大。
- 仓库里同时有几千个别的会话的未提交改动，不要 `git add -A`。
- 会话开头的 gitStatus 快照显示 clean 时和实盘不符，以 `git status` 实跑为准。
- **核对文档里的命令，只能用白名单放行，不能用黑名单排除。** 2026-12-20 的误推就是这么来的：黑名单写的是 `git push`，命令实际是 `git -C <仓库> push origin main`，没拦住。会写盘、会外发的命令（commit、push、add、publish、各种 apply、台账的 add / mark / done）一律不执行，只做语法或解析层面的核对。

**环境**

- PATH 上的 `python3` 是 3.13，要用 `/usr/local/bin/python3`。
- `/tmp` 会被系统清，早期 7 个分片的逐卡台账就是这么丢的。
- 全站 hexo 构建在这台机器上已经做不动（一万四千多篇，内存撑不住），之前用的是隔离构建。用户已说 hexo 不需要做。

## 13. 接手后先跑这几条核对现状

```bash
# 1) 题库规模：应当是 5000
find /Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target/0* -name '*.md' | wc -l
# 2) 27 号范围内没有未提交改动：应当是 0
git -C /Users/Wang/Code/github/web-x-blog status --porcelain -- \
  /Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target \
  /Users/Wang/Code/github/web-x-blog/ai/scripts/py27 \
  /Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit \
  /Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/blog \
  /Users/Wang/Code/github/web-x-blog/ai/handoff/py27-python-interview.md | wc -l
# 3) 4.1 节表里的提交都在
git -C /Users/Wang/Code/github/web-x-blog log --oneline -10 -- \
  /Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target \
  /Users/Wang/Code/github/web-x-blog/ai/scripts/py27 \
  /Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit \
  /Users/Wang/Code/github/web-x-blog/ai/handoff/py27-python-interview.md
# 4) 台账：累计 257 条，未处理 0 条
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/ledger.py stat
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/ledger.py open
# 5) 入站稿件与题库一致：缺 0 / 多 0 / 内容不同 0
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/publish.py --check
# 6) 结构检查：输出第一行应当是「文件 5000，失败 0」
/Users/Wang/.local/bin/node /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/fm_check.js
# 7) 标点规则：changed 0、bad 0（十几秒到一分钟，看机器忙不忙）
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/polish.py stats
```

下面两条慢，可以晚点跑：

```bash
# 裸写标识符：误伤 0 处（半分钟到 3 分钟，看机器忙不忙）
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/md_emph.py scan
# 机检：代码没变的话按哈希跳过，几秒钟结束；变了才真跑，全量约 13 分钟
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/py27/run_audit.py --workers 4
```

对不上的时候：先判断是不是你接手之后别人又动过（看 `git log` 和文件修改时间），再决定怎么处理，不要一上来就重跑或覆盖。

## 14. 这份文档怎么维护

- 位置固定在 `/Users/Wang/Code/github/web-x-blog/ai/handoff/py27-python-interview.md`。每做完一批，改第 6、7 节的数字、第 4.1 节的提交表和 `/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit/STATE.md`；流程有变化就改第 10 节。
- 这里的数字都是快照。和实盘对不上时以实盘为准，并把文档改对。
- 写文档的规矩：路径一律写全的绝对路径，不用省略号，不写相对路径；只读的命令要从文档里原样取出来跑通再交付；会写盘、会外发的命令不执行，只做语法或解析层面的核对，放行一律用白名单（第 12 节）。
- 同目录下的 `/Users/Wang/Code/github/web-x-blog/ai/handoff/CURRENT.md` 是另一个项目的交接文档，和 27 号无关，不要改。
