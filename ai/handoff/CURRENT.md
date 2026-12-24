# AI Agent 课程博客重写 · 交接文档 v13（底本优先 · 一批一篇 · 全自动派发）

> 本文件是跨会话唯一交接事实源。新会话**只读这一个文件**就能开跑。
> 这里的数字是快照，只用于定位；**一切进度一律实盘复查**。

## 0. 给新会话的第一条指令（可直接粘贴）

```text
先完整读取 /Users/Wang/Code/github/web-x-blog/ai/handoff/CURRENT.md，
按 §10「当前进度」确认现在该做哪一段，再按 §6 推进：
每篇 = 一个干净上下文的执行单元，按契约写完成稿，
主会话用 ai_agent_batch_run.py finalize 统一注入账本代码、跑双门禁、写回断点。
素材以 target/ 下的旧成品为底本，source/audio 口播稿只做润色参考。
连续跑，每篇完成即写回断点；中断后先跑 harvest/salvage 抢救，再从 pending 续跑。
```

## 0.5. 现状速览（30 秒对齐，细节看 §10）

| 维度 | 现状 |
|---|---|
| 课程规模 | `mp4_blog_map.json` 共 546 个讲次 |
| 断点表 | 546 行 = done + skip + inprog + pending（重写主线收官时 pending 已归零） |
| 重写主线 | **已收官**：472 篇成稿全部通过双门禁与占位符检查 |
| 当前阶段 | **补深度批次**：第一梯队 38 篇进行中，第二梯队（约 60 篇）已开闸 |
| 并行产能 | 主会话 4 路 + 辅助写稿会话 4 路 = 8 路 |
| 质量门 | 全库回归体检 + 口播腔扫描 + 逐篇严格核账本（见 §11c） |
| 看板 | http://127.0.0.1:8903/（常驻，只读） |

**一句话**：重写主线已经打完，现在做的是把早期那批「结构合格但明显偏薄」的成稿
（1-x ~ 9-x）按现行配方整篇重写，拉齐全库深度。做法、脚本、验收网都已就绪，
照 §4d + §5 跑即可。

---

## 1. 铁律（八条，不可协商）

1. **实盘读取**：断点表、账本、素材包全部现场读，禁止引用历史摘要或上次会话自报的数字。
2. **底本优先**：正文事实、接口、字段、代码以 `target/` 旧成品为准；`source/audio` 口播稿
   **只做润色参考**（核对细节、补漏、纠机翻噪音），不许照抄口播腔。
3. **代码零编造**：正文里每段代码只能来自 `graph/code_ledger.json`，用 `@@BLOCK:idx@@`
   占位再由注入器填入；账本里没有的代码一律改写成文字描述，不许自己补示例。
4. **每篇即写回**：一篇通过双门禁就立刻写回断点表，不要攒到最后批量写。
5. **外接盘不可访问就停**：`/Volumes/XDISK X9` 读不到时直接停止并说明，绝不凭空写稿。
6. **一批一篇**：一个批次 = 一个讲次 = 一个干净上下文。绝不把多篇素材塞进同一个上下文。
7. **主会话不读素材**：调度会话只读断点统计和短验收，不读底本、口播、账本正文。
8. **写手只写稿**：子 Agent 只产出稿件（`.md.draft` → 改名 `.md`），
   **不注入、不改断点表、不改 `running.tsv`、不碰 `target/`**；注入与写回归主会话。

## 2. 固定事实源（绝对路径，禁改）

| 用途 | 绝对路径 |
|---|---|
| 课程根目录 | `/Volumes/XDISK X9/学习/AI/done/other/xxx/慕课网体系课-AI Agent全栈开发工程师【完结】` |
| 断点表 | `<课程根目录>/target_v2/_PROGRESS.md`；列序 `状态 \| 讲次 \| 标题 \| 代码块 \| 产出`，**讲次在第二列** |
| 旧成品（正文底本） | `<课程根目录>/target/<mp4_blog_map.json 的 blog 字段>` |
| 口播稿（润色参考） | `<课程根目录>/source/audio/<mp4_blog_map.json 的 audio_md 字段>` |
| 画面稿（可选参考） | `<课程根目录>/source/video/<mp4_blog_map.json 的 video_md 字段>` |
| 代码账本 | `<课程根目录>/graph/code_ledger.json`（**唯一合法代码来源**，5.2MB，546 键） |
| 讲次到成品路径映射 | `<课程根目录>/graph/mp4_blog_map.json`（**list**，元素含 `lesson_id` / `blog`） |
| 格式契约 | `/Users/Wang/Code/github/web-x-blog/ai/scripts/AI_AGENT_BLOG_CONTRACT.md` |
| 单篇执行单元契约 | `/Users/Wang/Code/github/web-x-blog/ai/memory/ai-agent-batch-prompt.md`（**v2 底本优先**） |
| 派发模板 | `/Users/Wang/Code/github/web-x-blog/ai/memory/ai-agent-dispatch-template.md`（主会话填变量后派发） |
| 补深度派发模板 | `/Users/Wang/Code/github/web-x-blog/ai/memory/ai-agent-deepen-template.md`（局部扩写用，本轮实际走整篇重写） |
| 写手通用须知 | `/tmp/ai_agent_dispatch/_worker_brief.md`（派发时贴在子 Agent prompt 前面，省 token） |
| 本文件 | `/Users/Wang/Code/github/web-x-blog/ai/handoff/CURRENT.md` |

**开工前三命令自检**（任一失败即停止）：

```bash
ls -l "/Volumes/XDISK X9/学习/AI/done/other/xxx/慕课网体系课-AI Agent全栈开发工程师【完结】/target_v2/_PROGRESS.md"
ls -l "/Volumes/XDISK X9/学习/AI/done/other/xxx/慕课网体系课-AI Agent全栈开发工程师【完结】/graph/code_ledger.json"
/usr/local/bin/python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/ai_agent_batch_run.py status
```

## 3. 持久脚本（仓库内，不依赖 /tmp）

| 用途 | 路径 |
|---|---|
| 批次驱动（plan / next / prepare / prompt / dispatch / finalize / check / mark / reclaim / harvest / salvage / status） | `ai/scripts/ai_agent_batch_run.py` |
| 重写素材包（底本切片 + 口播切片 + 账本 idx 映射） | `ai/scripts/ai_agent_rewrite_pack.py` |
| 补深度流水线（thin_list / flip / plan / verify / apply / status） | `ai/scripts/ai_agent_deepen.py` |
| 标题口径归一 + 断点表产出列补全 | `ai/scripts/ai_agent_normalize_titles.py` |
| 全库回归体检（含逐篇严格核账本、标题口径、字节数校验） | `ai/scripts/ai_agent_corpus_check.py` |
| 口播腔 / 机翻噪音扫描 | `ai/scripts/ai_agent_oral_style_scan.py` |
| 收尾清理备份（只挪不删） | `ai/scripts/ai_agent_cleanup_backups.py` |
| 账本代码注入（三参数） | `ai/scripts/ai_agent_inject_ledger.py` |
| 代码门禁（零编造） | `ai/scripts/ai_agent_extract_code.py --verify` |
| 格式门禁 | `ai/scripts/ai_agent_format_audit.py` |
| 实时看板（常驻） | `ai/scripts/ai_agent_monitor.py` |
| 断点统计 / 取批（老脚本，仍可用） | `ai/scripts/prog_stats.py`、`ai/scripts/ai_agent_next_batch.py` |

状态文件：`ai/state/running.tsv`（在跑台账）、`ai/state/deepen.tsv`（补深度台账）。

## 4. 批次架构（v7 核心）

| 层 | 干什么 | 读什么 |
|---|---|---|
| 主会话（调度） | 取批 → 备料 → 派执行单元 → 收短验收 → finalize → 写回 | 只跑脚本，不读素材 |
| 单篇执行单元（子 Agent / 新会话） | 读包 → 写正文（带 `@@BLOCK:idx@@` 占位）→ 跑格式自检 | 只读该 lid 的包 |

- **一个子 Agent 调用 = 一篇**。不要在一个 prompt 里塞多个 lid。
- 子 Agent **不注入账本、不跑代码门禁、不写断点**；这三件事由主会话用
  `ai_agent_batch_run.py finalize` 统一做，口径才一致。
- 素材包落在 `/tmp/ai_agent_rw/<lid>/`，`/tmp` 被清理就重跑 `prepare` 重建。
- 上下文是瓶颈：一个执行单元只读一篇的包（底本 16~67KB + 口播切片 + 账本映射）。
- 并行度上限 4（平台 `child_task_limit`），实测 4 个并发稳定；开**辅助写稿会话**可扩到 8 路。

## 4b. skip 类讲次自动归位

概述 / 小结 / 导学 / 说明类讲次（`SKIP_RE` 命中）**不写稿**，状态直接置 `skip`。
`next` 与 `plan` 在扫 pending 时会自动把这类讲次写成 skip 并继续往下找，
所以跑一次 `next --n N --apply` 就能把队尾的 skip 类一次清干净：

```bash
$PY ai/scripts/ai_agent_batch_run.py next --n 3 --apply
# 17-1-8 -> skip ; 17-2-1 -> skip ; ...
# [OK] 已标记 3 个讲次为 inprog
```

注意：`mark` 命令有守卫，会拒收 skip 类讲次（`[FAIL] ... 是 skip 类，不许标 inprog`）；
`skip` 只能由 `next` / `plan` 的自动逻辑写入，不要手改断点表。

**例外**：章节路线图类讲次（如 `2-1-1`《01 概述》）虽命中 `SKIP_RE`，但内容是实的
（本讲 9.4 KB 散文、有 mermaid），库内其它 74 篇概述类都是 skip，这一篇是唯一的例外，
**保留原样**，不进补深度队列（`ai_agent_deepen.py` 已按 `SKIP_RE` 排除）。

## 4c. 标题口径（全库统一，别再写错）

`front-matter` 的 `title` 与正文 H1 一律是：

```text
AI Agent全面进阶: <标题>
```

`<标题>` = **成稿文件名去掉 .md 与开头的 NN 序号前缀**，与旧成品（`target/`，546/546 篇）H1 口径完全一致。
序号只是目录排序用的文件系统产物，不进文章标题。课程原名里的破折号 `——` 一律换成 `：`（门禁会判 FAIL）。

- 口径已固化进 `ai_agent_batch_run.py` 的 `lesson_title()`、`ai_agent_rewrite_pack.py` 的 00-meta「标题」行；
- `ai_agent_corpus_check.py` 已新增标题校验项，**跑偏会被全库体检抓出来**；
- 一次性对齐用 `ai/scripts/ai_agent_normalize_titles.py --apply`（幂等；不传 `--apply` 只预演），
  它同时会把断点表产出列补成标准格式 `路径（字节数 B，账本 N 块）` 并刷新字节数。

```bash
$PY ai/scripts/ai_agent_normalize_titles.py --apply
$PY ai/scripts/ai_agent_corpus_check.py
```

## 4d. 补深度批次（2026-12-10 重写主线收官后新增）

重写主线收官（546 = done 472 + skip 74）后做的一次**全库质量拉齐**：
1-x ~ 9-x 那批成稿是早期口径写的，**散文体量只有全库中位（当时 29.3 KB）的三分之一到一半**，
结构过了门禁但明显比新写的薄（最薄的 `2-2-9` 只有 5.2 KB 散文）。全库因此出现两个质量档。

**判据**：把代码围栏全部剔除后剩下的正文字节数（下称「散文体量」）。
- 第一梯队：`散文 < 12,288 B` → **38 篇**，整篇重写（2026-12-10 12:07 起，**已全部完成**）
- 第二梯队：`散文 12,288 ~ 20,480 B` → **111 篇**，本轮主战场（2026-12-10 13:40 起走扩写路线）
- 目标：`散文 ≥ 32,768 B`（32 KB，对齐已深化 28 篇的实际中位 43 KB）

### 4d-1. 两条路线，怎么选（2026-12-10 13:40 修正）

| | 整篇重写（flip → plan → finalize） | **深化扩写（deepen plan → verify → apply）** |
|---|---|---|
| 适用 | 散文 < 12 KB（不到标准一半） | 散文 ≥ 12 KB（结构已合格，只是浅） |
| 代码来源 | 写手写 `@@BLOCK:idx@@` 占位，主会话注入 | **成稿里已有注入好的账本代码，写手逐字保留** |
| 编造风险 | 高（写手可能手敲/截短代码 → 门禁打回） | **零**（主会话逐字比对代码围栏，任何差异拒收） |
| 产出 | `<成稿名>.md` | `<成稿名>.deep` → 验收后替换 |
| 本轮采用 | 第一梯队 38 篇（已完） | **第二梯队 111 篇（正在做）** |

**为什么第二梯队改走扩写**：整篇重写时写手要自己敲 `@@BLOCK:idx@@` 占位，
实测会**手敲并截短**账本代码（真实事故：`2-2-6` 把 pytest 测试类截短后内联，
代码门禁判「疑似编造」，整篇返工）。扩写路线里代码**已经注入好在成稿里**，
写手只管逐字复制，主会话用 `code_fences()` 逐字比对 → 结构上杜绝编造。
已用 `1-2-3` 验证通过：散文 14,481 → 53,176 B，代码围栏 0 段逐字一致，双门禁全绿。

**事故修复工具**：`ai/scripts/ai_agent_fix_fabricated.py <lid>`
（把成稿里「疑似编造」的代码围栏按首行+行数匹配换回本课账本原文，改前自动备份；
修完自动复跑代码门禁+格式门禁。`2-2-6` 就是这么修好的。）

```bash
# 深化扩写（当前主路线）
$PY ai/scripts/ai_agent_deepen.py status --n 20 --prose-min 32768   # 看剩余待深化
$PY ai/scripts/ai_agent_deepen.py plan --n 4 --prose-min 32768       # 备料 + 派发文件 + 登记在跑
$PY ai/scripts/ai_agent_deepen.py verify <lid> --prose-min 32768     # 验收 .deep（代码逐字比对 + 双门禁 + 逐篇严格核账本）
$PY ai/scripts/ai_agent_deepen.py apply  <lid> --prose-min 32768     # 替换成稿 + 写回字节数
$PY ai/scripts/ai_agent_deepen.py release <lid...>                   # 子 Agent 跑挂后解锁台账

# 整篇重写（第一梯队用的，保留备用）
$PY ai/scripts/ai_agent_deepen.py flip --prose-min 12288             # 翻成 pending（自动备份旧稿）
$PY ai/scripts/ai_agent_batch_run.py plan --n 4 --size "38~46"
$PY ai/scripts/ai_agent_batch_run.py finalize <lid>
```

- `flip` / `apply` 会备份旧稿成 `<成稿名>.md.bak-prerewrite-*` / `.bak-predeep-*`，
  **不要手工删**，收尾时由 `ai_agent_cleanup_backups.py` 统一挪走。
- `flip` 遇到标题命中 `SKIP_RE` 的讲次会跳过（章节路线图类保留原样）。
- 派发文件在 `/tmp/ai_agent_deep/<lid>.md`，写手须知在 `/tmp/ai_agent_deep/_worker_brief.md`
  （写手侧只读 brief 就能开工，省 token；`/tmp` 会被清理，消失就重跑 `plan`）。
- **注意**：`flip` 之后旧稿的 `.md` 还在盘上，**这时 harvest/salvage 必须能区分新旧**，见 §5.4h。

## 4e. 并行写稿会话（8 路产能）

开了一个**辅助写稿会话**专门写稿，主会话统一注入验收：

```
session_id: mvs_b2fbe602ac184eb09beb59d89ac04e2e      # v2（2026-12-10 13:41 新建）
标题: AI Agent 课程博客补深度 · 辅助写稿会话 v2
```

> v1 会话 `mvs_bbeb99d0eb0d42c7a6ce4479998317fd` 已因 **insufficient balance (1008)** 停摆，
> 其 22 篇登记在 `running.tsv` 里的讲次全是陈旧记录（文件仍是旧薄稿），已清空台账。
> 它那 21 篇被误标成 done 但文件没重写的 → 已全部回到待深化队列。

**权责划分（必须说清，否则会双写）**：

| | 辅助写稿会话 | 主会话 |
|---|---|---|
| 跑 `prepare` / `prompt` / `deepen plan` | ✅（仅这几个子命令） | ✅ |
| 写稿（`.md` 或 `.md.deep`） | ✅ | ✅ |
| 跑注入器 | ❌ | ✅ |
| 改 `_PROGRESS.md` / `running.tsv` | ❌ | ✅ |
| 碰 `target/` | ❌ | ❌（只读） |
| 跑全库 `harvest` | ❌（会误捡别人在写的半成品） | ⚠️ 只捡指定 lid |

**分单方式**：主会话 `mark <lids...>` 把讲次登记进 `running.tsv`（辅助会话不许碰这个文件），
主会话的 `plan` 就会跳过这些讲次，不会重复派发。

## 5. 命令全集

### 5.0 四个最常用

```bash
cd /Users/Wang/Code/github/web-x-blog
PY=/usr/local/bin/python3
COURSE="/Volumes/XDISK X9/学习/AI/done/other/xxx/慕课网体系课-AI Agent全栈开发工程师【完结】"

# 取下一批（备料 + 生成派发文件 + 自动 FOCUS + 标 inprog）
$PY ai/scripts/ai_agent_batch_run.py plan --n 4 --size "38~46"

# 注入 + 双门禁 + 写回（--rel 可省略，自动按 mp4_blog_map 反查路径）
$PY ai/scripts/ai_agent_batch_run.py finalize <lid>

# 捡回已落盘且门禁绿的草稿（支持 .md.draft 自动转正；跳过已 done）
$PY ai/scripts/ai_agent_batch_run.py harvest
$PY ai/scripts/ai_agent_batch_run.py harvest --lids 19-1-5 20-1-7

# 全库回归体检
$PY ai/scripts/ai_agent_corpus_check.py
```

### 5.1 取批与派发

```bash
$PY ai/scripts/ai_agent_batch_run.py next --n 3 --apply      # 只取 pending（概述类自动标 skip）
$PY ai/scripts/ai_agent_batch_run.py plan --n 4 --size "38~46"   # 备料 + 派发文件 + 标 inprog
$PY ai/scripts/ai_agent_batch_run.py prepare <lid> --force       # 单篇备料
$PY ai/scripts/ai_agent_batch_run.py prompt <lid...> --focus auto --size "38~46"
$PY ai/scripts/ai_agent_batch_run.py dispatch <lid>             # 打印 LID/TITLE/CATEGORY/OUT/BLOCKS，路径绝不手敲
$PY ai/scripts/ai_agent_batch_run.py mark <lid...>               # 手工派发时标 inprog（skip 类会被拒）
$PY ai/scripts/ai_agent_batch_run.py status --n 10
```

### 5.1a 派发前的两道自检（别跳过）

```bash
ls -l /tmp/ai_agent_dispatch/<lid>.md     # 1) 派发文件必须存在
# 2) 讲次不能是 skip 类（概述/小结/导学），skip 类不写稿
```

派发文件里 `<lid>` 写错、路径手敲错，是这批流水线最常见的事故源；
**路径一律从 `00-meta.md` 的「成品绝对路径」读**，或用 `dispatch <lid>` 打印。

### 5.1b 账本代码注入（手工调用时）

```bash
$PY ai/scripts/ai_agent_inject_ledger.py "<成稿绝对路径>" <lid> "$COURSE/graph/code_ledger.json"
```

正常流程走 `finalize <lid>` 就行，它会先做占位符查重、再备份、再注入、再跑双门禁、再写回。

### 5.4 验收与抢救

```bash
$PY ai/scripts/ai_agent_batch_run.py check <lid>       # 只跑双门禁，不注入不写回
$PY ai/scripts/ai_agent_batch_run.py finalize <lid>    # 注入 + 双门禁 + 写回
$PY ai/scripts/ai_agent_batch_run.py harvest           # 只捡门禁绿的草稿（还在跑的批次）
$PY ai/scripts/ai_agent_batch_run.py salvage          # 抢救跑挂的批次（红/缺就回收 pending）
$PY ai/scripts/ai_agent_batch_run.py reclaim          # 全部 inprog 回收成 pending
```

**harvest vs salvage 的分工**：
- `harvest`：批次**还在跑**，只捡门禁绿的，红的原样不碰；
- `salvage`：批次**跑挂了**（子 Agent 掉线 / 余额不足），红的回收成 pending 重派。

### 5.4h `harvest` / `salvage` 的「取哪个文件」规则（2026-12-10 修）

补深度批次里，`.md` 可能还是**上一轮的旧稿**，而新稿躺在 `<成稿名>.md.draft`。
老逻辑只要看到 `.md` 就用它，于是把旧稿当成新稿验收了：
**2-3-3 被误判成「完成（9,706 B）」，47 KB 的新草稿被晾在盘上**。

现在统一走 `_pick_draft()`：

1. 草稿带 `@@BLOCK:` 占位符、而 `.md` 已注入过（没有占位符）→ **用草稿**（草稿才是没交付的新稿）；
2. 草稿 mtime 更新 → 用草稿；
3. 其余 → 用 `.md`。

转正时如果 `.md` 已存在，**先备份再覆盖**（`<名>.md.bak-prerewrite-<时间戳>`）。
`salvage` 同样改成先取候选再判断红绿。

**遇到可疑的「完成但体积没变」先查这一条**：用
`$PY ai/scripts/ai_agent_deepen.py status` 对一遍散文体量，比对 `ls -l` 的字节数。

### 5.4i 在跑台账 `ai/state/running.tsv`（防重复派发）

每行 `lid\t时间戳\t来源`。`plan` / `next --apply` / `mark` 登记，`finalize` / `salvage` /
`reclaim` 摘除；`plan` 与 `next` 遇到在跑的 lid 会打印 `[SKIP-RUNNING]` 跳过。

```bash
cat ai/state/running.tsv
```

**多会话并行时**：辅助会话拿到的讲次由**主会话** `mark` 登记进来（辅助会话不许碰这个文件），
主会话的 `plan` 就会自动避开，两边不会撞车。

### 5a. 篇幅区间的实测标定（别拍脑袋定区间）

- 口径：**1 KB = 1024 B**；**注入前草稿**。
- 重写批次的落点：**38~46 KB（38,912~47,104 B）**，按全库 170 份注入前草稿实测标定
  （p25=36.8KB、中位=41.0KB、p75=44.8KB、p90=45.9KB）。
- 补深度批次：目标**散文 ≥ 20 KB**（剔除代码围栏后的正文体量）。
- 注入账本代码后正文会自然变大，那是正常的，不要为此压缩。
- **落笔前先分节定预算**，每写完一节估一次字节数：正文语义节 8~12 个（每节 3~5 段 + 1 张表格）、
  面试题 14~17 题且每题答案 80~120 字、总结 5~7 条。
- 底本小（< 20 KB）就把每个技术点按「原理 → 参数 → 易错点 → 验证」讲透，不要靠重复内容凑字数；
  底本大就按 FOCUS 选重点，不要照抄全文。

## 6. 单篇 SOP（逐篇串行/并行，每篇一个上下文）

1. `plan --n 4 --size "38~46"` → 得到 lid 与 `/tmp/ai_agent_dispatch/<lid>.md`。
2. 派子 Agent（`worker` 角色），prompt 贴 `_worker_brief.md` + 本篇要点。
3. 子 Agent 读包 → 写 `<成稿名>.md.draft` → 跑 `ai_agent_format_audit.py` → 改名 `.md` → 回传短摘要。
4. 主会话 `finalize <lid>`：占位符查重 → 备份 → 注入 → 双门禁 → 写回断点。
5. 批次末跑 `ai_agent_corpus_check.py`；每批都跑，不是抽查。
6. 中断：`harvest` 捡绿的 → 红的 `salvage` 回收 pending → 重派。

## 7. 正文模板与硬性要求

骨架（固定节顺序，不可增删改序）：

```markdown
---
title: "AI Agent全面进阶: <标题>"
date: YYYY-MM-DD HH:MM:00
categories: [AI Agent全栈开发, <二级类目>]
tags: [...]
---

# AI Agent全面进阶: <标题>

<2~4 句导读：这篇解决什么问题、读完能做什么>

## 纲要
## <语义化正文节> × N      <!-- 至少 1 张 mermaid + 1 张表格 -->
## 代码                    <!-- @@BLOCK:idx@@ 占位，注入器填账本原文 -->
## API 速览
## Demo 示例
## 面试可能被问到的问题
## 参考文档
## 总结

相关度：100%。是否需要继续：否。代码是否可运行：是/否。
```

硬性要求：

| 项 | 要求 |
|---|---|
| 固定节 | 七个固定节**一个都不能少**；某节无代码就在节内写说明，不要删节 |
| 面试题 | 14~17 题，**问题单独一行加粗**，答案紧随其后 |
| Mermaid | 每篇 ≥1 张 |
| 表格 | 每篇 ≥1 张；单元格内**不许裸 `\|`**，用 `and` / `or` 代替 `$and`/`$or` |
| 代码篇 | 必须有 ```` ```text ```` 围栏的 ASCII 目录树 |
| 破折号 | 禁 `——` |
| 引号 | 禁弯引号 `“ ” ‘ ’` |
| HTML 实体 | 禁 `&nbsp;` `&amp;` 等 |
| 分隔线 | 段落之间禁 `---` |
| 标题 | 禁数字序号（`## 1. xxx` 不许） |
| 公式 | 全文（含代码围栏内）出现 `$` 时必须紧跟 `**符号基础**` |
| 结尾 | 单独一行 `相关度：100%。是否需要继续：否。代码是否可运行：是/否。` |
| 占位符字面量 | 正文散文里**不许**出现 `@@BLOCK:idx@@`（注入器会替换每一处，造成重复代码和假标题） |

## 8. 质量红线

1. **零编造**：凡账本外代码，改 prose。多向量/融合类讲次最容易顺手补「示例代码」，
   一旦被门禁判 `疑似编造` 就整段删。
2. **底本优先于口播**：旧成品是事实底本；口播稿只用来补细节、纠术语。
3. **口播与账本冲突，以账本为准**。已见实例：`get_history_from_message` vs
   `get_history_prompt_messages`；`Message.answer != None` vs `!= ""`；
   `MessageStatus.normal` vs `MessageStatus.NORMAL`。
4. **账本 idx 常不连续**：如 `8-2-12` 缺 9、`8-1-13` 缺 9（idx=1..8,10）、`8-2-6` 缺 4/5/9。
   引用缺号会让注入器 `MISSING` 退出，务必先读 `00-meta` 白名单。
5. **注入前必 `cp`**：注入器原地覆盖，`.bak-preinject-*` 是唯一回滚路径。
6. **skip 类不写文**：导学/概述/小结，即使账本有代码块也标 `skip`。
7. **运行命令原样保留**：账本尾块常混 `pip install ...`、`python app/http/app.py`、
   Flask 环境变量，按零编造保留，正文注明「运行准备，非核心逻辑」。
8. **拼写异常原样保留**：如 `RunnablePassthrough`、`seperator`，保留并在正文注明
   「以官方 API 为准」；含示例密钥的提示改用环境变量并轮换。
9. **账本缺陷不改账本**（见 §13），只在正文标注差异。

## 9. ASR 纠错对照表 + 可引用链接

| 转写噪音 | 正确写法 |
|---|---|
| Lention / Lintent / 链信 / 链圈 / 连接 | LangChain |
| IEG / IAG / IG / 拉格 | RAG |
| text embedding 干三干 small | text-embedding-3-small |
| Embed Document | embed_documents |
| 大元模型 | 大语言模型 |
| 绘画 / 划 | 会话 |
| Jason | JSON |
| dealer run | dialog_round |
| memory more | memory_mode |
| 半函数 | bind |

- OpenAI 嵌入模型最大输入 **8192 token**（口播说 8191 是错的）。
- `platform.openai.com`、`cookbook.openai.com` 对自动化访问返回 **403**，别当参考链接。
- 微信官方旧文档路径（`offiaccount/...`）已 404，要用 `developers.weixin.qq.com/doc/service/guide/dev/push/` 等现行地址。
- 已核验可引用官方链接（正文 `## 参考文档` 只能用这些 + 本篇实际用到的官方文档）：
  - OpenAI Embeddings `https://platform.openai.com/docs/guides/embeddings`
  - OpenAI API `https://platform.openai.com/docs/api-reference/embeddings/create`
  - LangChain RAG `https://python.langchain.com/docs/tutorials/rag/`
  - LangChain Embeddings `https://python.langchain.com/docs/concepts/embedding_models/`
  - LangChain VectorStore `https://python.langchain.com/docs/concepts/vectorstores/`
  - Weaviate `https://docs.weaviate.io/weaviate`
  - TencentVectorDB `https://python.langchain.com/docs/integrations/vectorstores/tencentvectordb/`
  - GloVe `https://nlp.stanford.edu/projects/glove/`

## 10. 当前进度（实盘复查为准）

**最新实盘（2026-12-10 12:58）**：总数据行 546 = done 440 + skip 74 + inprog 26 + pending 6。

> done 之所以从 472 降到 440：第二梯队开闸时把 14 篇偏薄成稿翻回 pending 重写（见 §4d）。

### 10.1 重写主线：已收官

- 472 篇成稿全部通过双门禁 + 占位符检查；74 篇概述/小结/导学类标 `skip`；
  **pending 已归零**（全部由 `next --apply` 自动归位，见 §4b）。
- 分章：12-1 ~ 16-2、17-1 ~ 17-2、18-1 ~ 18-2、19-1、20-1 ~ 20-2 全部收完。
- 辅助写稿会话 40 篇全部交付并注入验收（35 篇直接注入 + 5 篇 harvest 转正注入）。

### 10.2 补深度批次：进行中

**判据**：`散文 < 12,288 B` = 第一梯队（38 篇，整篇重写）；
`散文 < 16,384 B` = 第二梯队（约 60 篇，同样整篇重写，已开闸 14 篇）。

**第一梯队已完成 21 篇**（旧 → 新，均双门禁全绿）：

| lid | 旧字节 | 新字节 | lid | 旧字节 | 新字节 |
|---|---|---|---|---|---|
| 1-2-4 | 15,277 | 44,827 | 2-2-9 | 6,960 | 47,786 |
| 1-3-2 | 12,177 | 42,669 | 2-2-10 | 9,794 | 47,068 |
| 1-3-4 | 12,105 | 46,688 | 2-3-2 | 9,676 | 49,785 |
| 2-1-2 | 7,756 | 46,035 | 2-3-3 | 9,706 | 50,768 |
| 2-1-3 | 8,571 | 44,773 | 2-3-4 | 8,838 | 49,291 |
| 2-1-4 | 8,388 | 43,530 | 2-3-5 | 7,760 | 48,329 |
| 2-1-5 | 10,391 | 48,179 | 2-2-2 | 10,707 | 49,173 |
| 2-1-6 | 8,686 | 44,363 | 2-2-3 | 7,817 | 47,974 |
| 2-1-7 | 7,356 | 47,443 | 2-2-4 | 9,359 | 49,531 |
| 2-1-8 | 7,711 | 47,052 | | | |

**在跑**：主会话 4 路（5-1-8、5-1-9、5-2-4、1-4-2）；
辅助会话 4 路（首批 2-2-5 ~ 2-2-7 + 第二批 2-3-6 ~ 2-3-9、4-1-12、4-2-4 ~ 4-2-11 + 第三批 1-2-2、1-2-3、1-2-5、1-2-6、1-2-7、1-3-3、1-3-6、1-3-7）。

**深度分布（done 440 篇，剔除代码围栏后的正文体量）**：
min 5.1 KB / p25 21.5 KB / **中位 33.4 KB** / p75 40.9 KB / p90 42.8 KB / max 53.6 KB
（补深度批次开始前中位是 29.3 KB，目标中位 ≥ 35 KB）。

- 仍 `< 12 KB`：4 篇，**全部是 skip 类讲次**（`2-2-11`、`2-3-1`、`2-1-9` 是小结/概述类，
  `2-1-1` 是章节路线图），按 §13 决策 #5 保留原样，**不进补深度队列**。
- `< 16 KB`：46 篇（第二梯队进行中）。
- `< 20 KB`：92 篇。

### 10.3 全库质量门（当前状态）

- 回归体检：最后一次全量 `检查 446 篇 / 18,014,187 B / [OK] 全部通过`（12:26）；
  此后又有 6 篇 finalize（2-3-4、2-2-8、2-3-3、2-3-5、2-1-8、2-2-2 ~ 2-2-4），
  **下一批后必须重跑全量**。
- 逐篇严格核账本：全库 2,429+ 个代码块，**跨讲次搬运 0**。
- 口播腔 / 机翻扫描：全库 **0 命中**。
- 待清理备份：**798 个 / 52.4 MB**（含写手残留草稿，清理脚本已支持）。
- 在跑台账：`ai/state/running.tsv`。

## 11. 验收证据模板（每批结尾照此输出）

```text
本批 N 篇：
- <lid> <标题>  → 代码门禁: N 个代码块，命中账本 N，疑似编造 0
                   格式门禁: 围栏 N  面试题 N  公式 否  [OK] 全部通过
                   写回: 写回 <lid> -> done ; 行数 555 ; 列数异常行 无 ; 重复讲次 无
- ...

批次末计数：{'pending': P, 'done': D, 'skip': S}  总数据行 546
成品文件：ls -l 逐篇字节数
```

接力规则：

- 除本文件外，只读当前 lid 的素材包，**不要读整张断点表、整份账本、整包素材**，
  也不要读同批其它 lid 的素材。
- 工具偶发返回空（`Tool ran without output or errors`）时重试一次；连续两次空就换等价命令
  （`ls -l` 看体积、`grep -n` 定位），不硬磕。

## 11b. 实时看板（已上线）

```text
地址: http://127.0.0.1:8903/          （8 秒自动刷新，深色主题）
接口: http://127.0.0.1:8903/api/state （JSON，可直接 curl）
脚本: ai/scripts/ai_agent_monitor.py  （纯标准库，只读课程目录）
常驻: launchd com.webfault.aiagent.blogmon（RunAtLoad + KeepAlive）
      ~/Library/LaunchAgents/com.webfault.aiagent.blogmon.plist
      日志: ~/.minimax/ai-agent-blogmon.log
      重启: launchctl kickstart -k gui/$(id -u)/com.webfault.aiagent.blogmon
```

看板展示：总计数与进度条、成稿率、在跑/待写、近 3 小时速率与预计剩余、
分章进度表、最近 25 篇完成记录（按落盘时间）、待写队列（自然序前 15）。
**看板是只读观测口，状态事实源仍是 `target_v2/_PROGRESS.md`。**

## 11c. 全库回归体检（质量门）

```bash
cd /Users/Wang/Code/github/web-x-blog && /usr/local/bin/python3 ai/scripts/ai_agent_corpus_check.py
```

对**每一篇 done 成稿**跑一遍：文件存在非空 + 代码门禁（命中账本、疑似编造 0）
+ 格式门禁 + 无残留 `@@BLOCK:` 占位符 + **标题口径** + **逐篇严格核账本**
+ **断点表字节数与实际一致**。几秒出结果，可加 `--chapter 10-1` / `--limit 30` / `--json`。

- 这是流水线的**回归评测**，不是抽查：任何一篇坏了都要能立刻定位。
- 看板首页的「回归体检」卡片调的就是它（60 秒缓存）。

### 11c-1. 口播腔 / 机翻噪音扫描（内容层，门禁抓不到）

```bash
cd /Users/Wang/Code/github/web-x-blog && /usr/local/bin/python3 ai/scripts/ai_agent_oral_style_scan.py
```

双门禁管结构与标点，**「本篇我们一起来」「这样子的话就没问题了」这类口播腔是内容层问题，
门禁看不出来**，所以另有一个独立扫描脚本：扫正文（剔除代码围栏）里的口播腔句式
与机翻术语（Lention/链信/IEG/IAG/干三干）。

- 2026-12-10 实盘：**全库命中 0 处**。
- 两个已知误报脚本已排除：`慕小课` 是课程示例人名（账本源码就是这个写法，必须保留）；
  `调用链信息` 里的「链信」不是机翻的「链信（LangChain）」。

### 遗留修复契约（修旧批次时用）

`/Users/Wang/Code/github/web-x-blog/ai/memory/ai-agent-legacy-fix-template.md`

要点：固定节名必须精确（`## 代码` 不许写成 `## 代码：xxx`）；缺节就补且位置要对；
编造代码块用账本原文替换或改成文字描述（旧文件**不写 `@@BLOCK:` 占位**，主会话不再对旧文件跑注入器）；
面试题补到 14~17；标题里的 `——` 换成 `：`。

## 11d. 收尾清理备份文件（交付前跑一次）

`finalize` 每次注入前留一份 `<成稿>.md.bak-preinject-<时间戳>`（**注入前唯一回滚路径**），
`write_back` 每次写回断点表留一份 `_PROGRESS.md.bak-wb-<时间戳>`，
补深度的 `flip` 还会留一份 `<成稿>.md.bak-prerewrite-<时间戳>`。跑到几百篇时，
`target_v2` 里会堆出**几百个备份文件**，交付目录不干净。

```bash
cd /Users/Wang/Code/github/web-x-blog
/usr/local/bin/python3 ai/scripts/ai_agent_cleanup_backups.py            # dry-run，看会挪哪些
/usr/local/bin/python3 ai/scripts/ai_agent_cleanup_backups.py --apply    # 真挪
```

脚本只挪不删：

- 成稿备份 → `<课程根>/_backup_target_v2/`（保留原相对路径）
- 断点表备份 → `<课程根>/_backup_progress/`

**运行时机：全库收尾后跑一次**。跑的过程中 `.bak-preinject-*` 是唯一的回滚路径，
中途清掉会让返工失去兜底。清理不影响门禁（`ai_agent_corpus_check.py` 只数 `.md`）。

## 12. 平台边界（别浪费时间试）

- 本机**没有 `mcode` CLI**，也没有配置第三方 provider 的 apiKey，
  所以「脚本直接调 LLM 做无人值守重写」这条路目前不通；无人值守只能靠
  定时任务拉起新会话，或本会话连续派子 Agent。
- 平台**没有**「任务完成后自动开新会话」事件链；周期任务最小间隔 1 小时。
- 上下文不是无限：一个执行单元只读一篇的包；子 Agent 并发上限 4（每会话）。
- `/tmp` 会被系统清理，素材包消失就重跑 `prepare` 重建。
- macOS 无 `timeout` 命令。
- 不要反复 `open -a Docker` / `docker desktop start` 等无人值守轮，起不来就人工点。

## 13. 决策与缺陷记录（别重复踩）

| # | 事项 | 决策 | 原因 |
|---|---|---|---|
| 1 | 账本 `15-2-4` idx=1 的 `50851:50851`（Weaviate gRPC 端口，官方默认 50051）+ 缺 `AUTHENTICATION_APIKEY_USERS`、`AUTHORIZATION_ADMINLIST_ENABLED` | **不改账本**，在正文标注差异并说明「不要照抄」 | 单改账本会让正文与注入后的代码块自相矛盾 |
| 2 | 快递鸟 `RequestType` 课程工程用 `8092`、公开文档是 `8002`/`1002` | 同上，正文标注差异 | 底本优先，联调时以账号实际开通的接口为准 |
| 3 | 底本与最终实现不一致（`__enter__`/`b64encode`/`AGENT_THOUGHT` 拼写/`IMAI` vs `IMAGE_INPUT`/wechatpy `source` 方向/`get_encoding_model` vs `_get_encoding_model` 等） | 一律**写成易错点**，不改账本 | 同 #1 |
| 4 | 6 篇成稿正文语义节 13~18 节（超过 8~12 建议值） | **不回改** | 8~12 节是落笔前的分节预算建议，不是成品约束；判定权在门禁，节数多只代表拆得更细 |
| 5 | 章节路线图类讲次 `2-1-1`（标题含「概述」但内容是实的） | 保留成稿，不按 skip 处理 | 库内 74 篇概述类是 skip，这一篇是唯一例外 |
| 6 | 标题是否带 NN 序号 | **不带**，与旧成品 546/546 一致 | 序号是文件系统排序产物，不进文章标题；已用 `normalize_titles.py` 全库拉齐 |
| 7 | `harvest` 取旧 `.md` 还是新 `.draft` | 改为 `_pick_draft()`：草稿带占位符而 `.md` 没有 → 用草稿 | 见 §5.4h（2-3-3 误验收事故） |
| 8 | 偏薄成稿用局部扩写还是整篇重写 | **整篇重写** | 局部加料会变成「旧薄段 + 新厚段」的拼接感 |

## 14. 收尾清单（全部做完才算这批交付完）

1. 补深度第一梯队 38 篇全部 `done` 且双门禁绿。
2. 第二梯队（约 60 篇）按 §4d 处理完，或明确记录为待办。
3. `$PY ai/scripts/ai_agent_normalize_titles.py --apply`（标题与字节数归一）。
4. `$PY ai/scripts/ai_agent_corpus_check.py` → `[OK] 全库双门禁 + 占位符检查全部通过`。
5. `$PY ai/scripts/ai_agent_oral_style_scan.py` → `[OK] 无口播腔 / 机翻噪音残留`。
6. `$PY ai/scripts/ai_agent_cleanup_backups.py --apply`（把备份挪出成品目录）。
7. `$PY ai/scripts/ai_agent_batch_run.py status` → `done + skip = 546`，pending 0。
8. 本文件 §10 数字刷新到最终值，版本号 +1。
