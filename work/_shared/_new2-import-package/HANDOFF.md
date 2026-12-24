# 课程转 Blog 任务交接文档

> 交接时间：2026-11-21 ｜ 交接人：ZCode 会话 sess_83cc6153（协调者）
> 任务：把 5 门课程视频按统一规范转成面向通用读者的技术博客（每课时一篇）

---

## 一、任务与规范

- 规范文件（最高优先级，执行前必读）：`X:\new\ai课程\PROMPT_course_to_blog.md`
- 核心要求：每课时一篇 1200-3000 中文字博客；三源融合（audio 口语转写 = 叙事主线，vision 画面分析 = 术语校正，code/doc = 真实代码）；mermaid 图语法正确；自写代码必须容器/脚本实测、真实输出贴文；口语噪声与 ASR 断词清洗；**一课时 = 一篇，文件名去广告噪声（网盘分享/一手IT/微信号/_ev 等）**。

## 二、当前进度（2026-11-21 交接时点，总计 331/433 ≈ 76%，课时级失败 = 0）

| 课程 id | 课程（目录全名，产物在其 target\ 内） | 进度 | 完成率 | 下一个待写课时 |
|---|---|---|---|---|
| mksz1009 | AI 时代首选数据库--PostgreSQL 入门到进阶实战（66 课） | 44 | 67% | **8-5** 向量数据存储管理（8-4 已成文但仅 985 字，见「待办」） |
| mksz737 | AI人人必修-提示词工程+大模型多场景实战[完结]（99 课） | 71 | 72% | **13-1** Midjourney 绘图 |
| mksz920 | RAG全栈技术从基础到精通 ，打造高精准AI应用（89 课） | 75 | 84% | **10-8** 本章总结 |
| mksz948 | LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）（79 课） | 76 | 96% | **12-4** Windows 本地私有部署 Dify（最后 3 篇：12-4~12-6） |
| mksz952 | Java大模型工程能力必修课，LangChain4j入门到实践（100 课） | 65 | 65% | **7-22** 找到失物补充信息测试 |

> 对应源素材目录名与上表一致：`X:\学习\AI\done\1-resource\<上表全名>\` 与 `X:\学习\AI\done\1\<上表全名>\code\`。

## 二·一、课程 id ↔ 全名 ↔ 目录对应关系（五门课全表）

| 课程 id | 课程全名 | 产物目录（本交接包内） | 源素材目录（audio/vision/mappings） | 源码目录（真实代码引用） |
|---|---|---|---|---|
| mksz1009 | AI 时代首选数据库--PostgreSQL 入门到进阶实战 | `ai课程\mksz1009\target\` | `X:\学习\AI\done\1-resource\mksz1009 - AI 时代首选数据库--PostgreSQL 入门到进阶实战\` | `X:\学习\AI\done\1\mksz1009 - AI 时代首选数据库--PostgreSQL 入门到进阶实战\code\` |
| mksz737 | AI人人必修-提示词工程+大模型多场景实战[完结] | `ai课程\mksz737\target\` | `X:\学习\AI\done\1-resource\mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]\` | `X:\学习\AI\done\1\mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]\code\` |
| mksz920 | RAG全栈技术从基础到精通 ，打造高精准AI应用 | `ai课程\mksz920\target\` | `X:\学习\AI\done\1-resource\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用\` | `X:\学习\AI\done\1\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用\code\`（实际源码仓库在 `code\unzip-target\RAG_erag-master\`） |
| mksz948 | LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结） | `ai课程\mksz948\target\` | `X:\学习\AI\done\1-resource\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\` | `X:\学习\AI\done\1\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\code\` |
| mksz952 | Java大模型工程能力必修课，LangChain4j入门到实践 | `ai课程\mksz952\target\` | `X:\学习\AI\done\1-resource\mksz952-Java大模型工程能力必修课，LangChain4j入门到实践\` | `X:\学习\AI\done\1\mksz952-Java大模型工程能力必修课，LangChain4j入门到实践\code\` |

注意三个细节：
1. 目录名里的标点是**全角**（`--`双连字符、`，`全角逗号、`（）`全角括号、`[完结]`半角方括号），与上表逐字一致，脚本/命令引用时照抄即可。
2. 五门课的课时映射文件都在各自 `graph_final\mappings.json`；audio 在各自 `audio\<章节>\`、vision 在 `vision\<章节>\`。
3. mksz948 的 12-3 课时（MacOS 私有部署 Dify）在 Windows 机器上写时，按文章内容改为 Windows/Linux 路线即可，课程本身也区分平台。

已完结章节：920 第 1-9 章（检索增强全家桶实测）、948 第 1-9/10/11 章 + 12-3（MCP 全链路、数据库 MCP 工具、发布部署、Dify 部署障碍实录）、737 第 1-12 章、1009 第 1-7 章 + 8-4。
mksz948\target 里的重复 9-8 旧版已删除，一课一文已核验（文件数 = done 数）。
948 的 12-3（MacOS 私有部署 Dify）已由 agent 真实实测成文：compose 拉取受网络限制（GitHub 超时/镜像加速/compose v2.19.1 不兼容 env_file 新语法、v2.39.4 二进制可用）等真实障碍已记录在文章中，新机器可复用其结论；其后续 12-4/12-5/12-6 可按文章内已验证的 compose 模式继续。

## 三、目录结构（迁移后）

```
X:\new\ai课程\
├─ PROMPT_course_to_blog.md      # 写作规范（源头不变）
├─ _progress.json                # 协议进度文件（合并视图，由 blog_cli watch/regen 维护）
├─ HANDOFF.md                    # 本文档
├─ progress\
│  ├─ _state_<课程id>.json       # 每课状态（课时清单/顺序/done/failed/current）★任务唯一事实源
│  ├─ index.html + <课程id>.html  # 实时进度页（浏览器打开自动刷新）
├─ mksz1009\target\*.md          # 该课已产出文章（已从 X: 盘「移动」迁入，X: 上不再保留）
├─ mksz737\target\*.md
├─ mksz920\target\*.md
├─ mksz948\target\*.md
└─ mksz952\target\*.md

X:\new\ai课程\_blog_tool\     # 工具目录（与 output 平级，同样要带到新电脑）
├─ blog_cli.py                   # 任务 CLI（子命令见下）
├─ migrate.py / _check_materials.py / _peek.py   # 迁移与体检脚本
└─ tmp\                          # 各 agent 的实测脚本/SQL/验证工程（可复跑核对）
```

**源素材（audio/vision/code）仍在 `X:\学习\AI\done\1-resource\<课程名>\` 与 `X:\学习\AI\done\1\<课程名>\code\`。**
新电脑上若没有同样的 X: 挂载，需要把这两个目录也带过去（或重新挂载同路径），并修改 `blog_cli.py` 顶部的
`BASE_RESOURCE` / `SRC` 常量指向新位置。

## 四、工具用法（blog_cli.py）

```bash
python D:/ai/video2text/output/ai课程/_blog_tool/blog_cli.py bootstrap   # 重建状态文件（仅在路径变更后需要）
python D:/ai/video2text/output/ai课程/_blog_tool/blog_cli.py summary     # 五课进度总览
python D:/ai/video2text/output/ai课程/_blog_tool/blog_cli.py next <课程id>            # 下一个待写课时（JSON）
python D:/ai/video2text/output/ai课程/_blog_tool/blog_cli.py start <课程id> <课时号>  # 占坑（开始写之前必须）
python D:/ai/video2text/output/ai课程/_blog_tool/blog_cli.py done  <课程id> <课时号>  # 落盘进度（自动找 target\<课时号>-*.md 最新文件统计）
python D:/ai/video2text/output/ai课程/_blog_tool/blog_cli.py fail  <课程id> <课时号> <原因>  # 降级记录并继续
python D:/ai/video2text/output/ai课程/_blog_tool/blog_cli.py clear <课程id> <课时号>  # 清理僵尸 current（先确认 target 无对应文件）
python D:/ai/video2text/output/ai课程/_blog_tool/blog_cli.py stage <课程id> <课时号>  # 把该课 code/doc 拷到 ASCII 目录
python D:/ai/video2text/output/ai课程/_blog_tool/blog_cli.py watch      # 后台跑：实时进度页 + 合并 _progress.json
```

- **课时号有跳号/缺号**（如 1009 无 4-9、737 无 3-10、920 无 4-6/5-9/9-15 等）：永远「取状态文件第一个未完成课时」，不要假设 N+1 存在。
- handle 用课时号（如 `7-19`），避免中文参数。
- 文章统计口径：blog_cli 的 cjk 不含代码块内文字，**按「正文汉字 ≥1500」起笔**避免低于 1200 返工；低于 1200 的文章一律扩写实质内容后重新 done（禁止注水）。

## 五、在新电脑恢复运行（checklist）

1. 把 `X:\new\ai课程\` 整体带到新电脑（产物、状态、工具、文档全在此目录内）。
2. 【每次搬家后必做】把整个目录放到最终位置后，运行一次 `python <包根>\_blog_tool\rebase.py`（<包根> = ai课程 目录在新电脑上的实际路径）——它会自定位任务包根目录，把状态文件、blog_cli.py、HANDOFF.md、PROMPT 里记录的所有路径自动改写为当前位置（幂等，可重复运行；运行后核对输出里各课 MISSING=0）。
3. 把源素材 `X:\学习\AI\done\1-resource\` 与 `X:\学习\AI\done\1\` 放到新电脑可访问的路径；若路径不同，改 `_blog_tool\blog_cli.py` 顶部 `BASE_RESOURCE` / `SRC` 两个常量后重跑 `bootstrap`（会保留 done/failed，只重建课时清单与路径）。
4. 环境准备：Python 3.7+（本机为 3.7.4）、Git Bash、Docker（镜像清单见下）。
5. 启动实时进度页：`python <ai课程>\_blog_tool\blog_cli.py watch`（后台常驻）。
6. 每门课派一个写作 agent（**单课单写者，最多 2 门课并行**），agent 提示词要点：
7. 完成率排序策略（用户指定）：**优先把完成率最高的课推完，最多 2 门课并行**。
8. **恢复后第一批派发（照此接力）**：先派 mksz948（从 12-4 起，只剩 3 篇即可全课完结），同时派 mksz920（从 10-8 起）；之后按完成率递补：mksz737（13-1）→ mksz1009（8-5，先扩写 8-4）→ mksz952（7-22）。
9. agent 提示词模板见「六·一」章节，可直接复制填占位符使用；派发规则与协调者核验也在该章节。

## 六、环境与可复用资产

- 本机 Docker 镜像（新电脑需重新拉取或导出导入）：postgres:16、mysql:8.0、mariadb:11、eclipse-temurin:21、maven:3.9-eclipse-temurin-21、node:20-alpine、redis-stack、searxng、`pg16_pgvector:mksz920`（postgres16+pgvector 0.8.7，官方 pgvector 镜像拉取曾失败，此为 apt 装后 commit 的替代）。
- 验证工件：`_blog_tool\tmp\` 下有各课实测脚本/SQL/验证工程（含 mksz952 的 langchain4j 工程、mksz948 的 MCP stdio/SSE 服务器与 mock），可复跑核对输出。
- 实测 API 说明：LangChain4j 用 **1.0.0-beta3**（课程 pom 的 beta4 在 Maven Central 不存在）；免 Key demo 端点已退役，无 Key 请求返回 401 属正常实测结论。

## 七、已知坑集合（踩过的都在这）

1. mappings.json 键序乱（3 门课从第 10 章开头）→ bootstrap 已按章节自然序排序。
2. 课时编号跳号/缺号 → 永远取状态文件第一个未完成课时。
3. bash 命令串含非 ASCII 会直接失败（exit 127）；`$` 变量被环境吞掉 → 中文路径只用 Read/Write 工具，逻辑写 python 脚本文件。
4. Git Bash 会把 `/tmp` 等路径转成 Windows 路径 → 需要时加 `MSYS_NO_PATHCONV=1`。
5. mksz952：beta3 的类级 @SystemMessage 会被忽略（反编译实证）、流式重写点是 `chat(ChatRequest, handler)`、`ChatLanguageModel` 接口名（非 ChatModel）；课程 vision 里部分代码有误（如 aMessage、单花括号占位符），以实测为准。
6. mksz948：真实 DeepSeek/SearXNG 云端调用不可达时用「本地 OpenAI 兼容 mock + 一次性容器」验证调用链，显式标注；课程代码的 contentType NPE、Redis JSON 键 vs HASH 等边界已在文章记录。
7. mksz920：Neo4j/Milvus/Dify 镜像拉取受网络限制，相关服务端标注未验证，用 stdlib 复现查询语义；vision 个别错误（映射字典描述、缺 r 变量）已按代码/语法纠正。
8. 长任务（apt 安装/mvn 构建/大镜像拉取）期间无 tmp 产物，**不要误判僵尸**——先 `docker ps` / 容器内 `ps aux` 佐证，停滞判定阈值放宽到 60 分钟。
9. 单课双写者会竞争覆盖（state 单槽 current）→ 严格单课单写者。
10. watcher（`blog_cli.py watch`）是 `_progress.json` 的唯一写者；多 agent 不直接写它。

## 八、待办（新电脑第一优先）

1. **mksz1009 的 8-4 仅 985 字**（配额中断截断，文章结构完整但偏薄）：扩写到 ≥1200 后重新 done。素材在 `X:\new\ai课程\mksz1009\target\8-4-*.md` 与 8-4 课时的 audio/vision。
2. mksz948 只剩 4 篇（12-3/12-4/12-5/12-6 前后，Dify 部署章）：12-3 是 MacOS 私有部署 Dify，本机为 Windows 时按文章内容改为 Windows/Linux 路线即可（课程本身也区分平台）。
3. 各课完成后跑一遍 `summary` 与进度页核对，无 failed、无遗留 current 即为干净收官。


## 六·一、写作 agent 派发规程与提示词模板（协调者照此执行）

### 派发规则（实测有效）

1. **单课单写者**：同一门课永远只有一个 writer 实例；给旧实例恢复后 7~10 分钟未占坑也可能是启动慢（读规范阶段），重拉新实例前先用 `docker ps` 与 tmp 产物佐证它真的死了，否则会双写撞车。
2. **并发上限随配额波动（1~3）**：一次最多派 2 个课程写手；被并发上限挤掉的 agent 是「stopped (failed)」状态，可用 SendMessage 恢复（上下文还在），不要重复拉新实例。
3. **批间自驱**：给写手的指令写「每批 3 篇，批与批之间不间断（一批 done 完立刻 start 下一批）」，它就会连续推完整门课；推完模式 = 完成率最高的课优先。
4. **活性判定**：running 标记 40~60 分钟无落盘不一定是死——先用 `ls -t <包>\_blog_tool\tmp\ | head` 与 `docker ps` 佐证（容器内 apt/mvn/大镜像拉取期间无 tmp 产物，单篇可 30~60 分钟）；仍无证据才 clear + 重拉。
5. **字数红线**：每篇 done 前 ≥1200 中文字（blog_cli 口径不含代码块，按正文 ≥1500 起笔）；低于下限的旧文章要扩写实质内容后重新 done。
6. **每篇先 done 落盘再写下一篇**；批次完成后 agent 自报，协调者核验 done 数与文件数一致（文件数 = done 数，多出的用 _dedup_by_state.py 清理）。

### 提示词模板（复制后填 <占位符>）

```
你是「课程转 Blog」流水线中负责课程 <课程id> 的写作执行者（<全新实例/接力前任>）。
产出必须真正落盘文章，不是规划。

【必读】先用 Read 读两份文件并严格照做：
1. 写作规范（最高优先级）：<包根>\PROMPT_course_to_blog.md
2. 本课状态（课时顺序/已完成/资源路径）：<包根>\progress\_state_<课程id>.json

【路径】产物输出：<包根>\<课程id>\target\；源素材：<素材根>\<课程全名>\audio|vision\<章节>\*.md；
源码：<源码根>\<课程全名>\code\（需要时 blog_cli.py stage <课程id> <课时号> 拷到 ASCII 目录再读）。

【本轮任务】从状态文件第一个未完成课时起连续写 3 篇（注意课时号有跳号，永远取第一个未完成，
不要假设 N+1 存在），每篇 ≥1200 中文字（blog_cli 口径不含代码块，按正文 ≥1500 起笔）。单篇流程：
1) python <包根>\_blog_tool\blog_cli.py start <课程id> <课时号>
2) Read audio + vision（支持中文路径；code/doc 需要 stage）
3) 按 PROMPT 规范写文，Write 到 target\<课时号>-<干净标题>.md（文件名去广告噪声）
4) python <包根>\_blog_tool\blog_cli.py done <课程id> <课时号>（必须先于下一篇）
5) 失败 fail <课程id> <课时号> <english-reason> 继续

【质量红线】三源融合；自写代码必须实测、真实输出贴文（模拟数据显式声明）；mermaid 语法正确；
字数下限；bash 命令串只打 ASCII 且禁用 $；单课单写者；不伪造任何输出。

【分课程验证配方】
- mksz1009（PostgreSQL）：docker run --rm --name pg_blogtest_mksz1009 -e POSTGRES_PASSWORD=pw123456 -d postgres:16；
  SQL 写 ASCII 文件后 docker exec -i ... psql -U postgres -v ON_ERROR_STOP=1 < 文件；pgvector 用 PGDG apt 路线为主。
- mksz920（RAG）：纯 stdlib python -I 实测（模拟显式声明）；pgvector 复用镜像 pg16_pgvector:mksz920；
  Neo4j/Milvus 服务端不可达时按规范标注未验证。
- mksz948（SpringAI）：maven:3.9 容器 mvn package + temurin:21 java -jar + HTTP/日志验证；
  LLM 用本地 OpenAI 兼容 mock 抓请求体/SSE；外部 API 显式标注未验证。
- mksz952（LangChain4j）：beta3（beta4 不存在）；javap 反编译核对框架行为；maven 容器真实依赖；
  无 Key 401 可贴入并标注。
- mksz737（提示词）：方法论为主无容器；提示词模板放代码块；数据断言出自 audio/vision。

【shell 的坑】bash 命令串含非 ASCII 直接失败（exit 127）；$ 被环境吞掉；Git Bash 会把 /tmp 等
路径转成 Windows 路径（需要时 MSYS_NO_PATHCONV=1）；需要逻辑就写 python 脚本文件（放
<包根>\_blog_tool\tmp\，ASCII 名）再运行。只允许 blog_cli.py 子命令
start/done/fail/clear/stage；禁止 bootstrap/regen/watch/summary；禁止动其他课程。
```

### 协调者收尾核验（每批后）

- `blog_cli.py summary`：done 数与文件数一致（多出的文件用 `_dedup_by_state.py` 清理）
- `_check_materials.py`：素材 0 缺失
- 交接前：全部 agent 停止 → `rebase.py` → `regen` → HANDOFF 数字更新
