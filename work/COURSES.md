# 课程总编号表（唯一事实源）

> **本表是全工作区唯一的课程编号依据。** 任何目录改名、新课程入库、发布 hookup 之前先查这里。
> 三段目录（`source` 素材 → `target` 卡片 → `blog` 成品）共用**同一套编号（当前已分配 1–40，28/29 让位顺延）**，不再各自编号。
> 建立日期：2026-11-13 · 依据：实盘磁盘计数，非陈旧进度文档。

> **⚠️ 2026-12-22 目录范式重构（本表路径列的旧值已失效，以本段为准）**
> 全库已从「阶段优先」改为**「课程优先」**：每门课一个独立单元 `work/NN.slug/{source,target,blog}`，
> 三段都收进课程目录内。迁移清单见 `ai/memory/migration-20261222/moves.json`，方案见 `ai/MIGRATION-PLAN-20261222.md`。
> - 旧 `work/source/<名>` → `work/NN.slug/source`；旧 `work/target/<名>` → `work/NN.slug/target`；
>   旧 `work/blog/source/_posts/<slug>` → `work/NN.slug/blog`。
> - 旧 `work/blog/`（hexo 站点，含 public/node_modules）已整体移入废纸篓，可重建；blog 成品现在是**纯 md 目录**。
> - **26.前端面试工程是禁改例外**：仍留在 `work/source/26.前端面试工程` + `work/target/26-fe-interview`，
>   未建课程单元、未搬动，等待其并发任务结束。下表 26 行的路径即为其当前真实位置。
> - 新增 40.ai-agent（成品课，546 篇，原 `_posts/ai-agent`）。下表「blog 落点」列是**重构前快照**，
>   新位置按本节规则换算；26 除外。

## 编号规则

1. **1–20**：来自 `work/source/NN.课程名` 的素材序号，一门课一个号，跨三段不变。
2. **21–22**：外部移入的**成品课**（无 source 素材），接续 20 之后编号。
3. **`work/blog/source/_posts/` 下 32 个物理目录保持纯 slug**（`es` / `campus` / `duiyi` / …），
   **不**再加数字前缀 —— 改 14214 篇文章路径会破坏发布流水线与已有链接，编号统一由本表承担。
4. `code`（代码片段，2 篇）是**辅助目录、不占课程号**；它是 blog 总览页第 19 张卡片，但不是独立课程。
5. 已删除的编号**不复用**：原 21（渡一前端大师课）由用户裁定清掉，21 号顺延给 DSA 成品课，
   这是本次「做成一套」后的新分配，**不是**历史编号。

## 全表（1–38，28/29 让位顺延）

| # | 课程 | source 素材（文件数） | target 卡片 | blog 落点 | 已发布篇数 | 状态 |
|---|---|---|---|---|---|---|
| 1 | Elasticsearch与Go实战 | `1.es-go` (132) | `target/es` (134) | `_posts/es` | 134 | ✅ 已发布 |
| 2 | Kubernetes与云原生KCNA | `2.k8s2-KCNA` (122) | `target/kcna` (123) | `_posts/kcna` | 123 | ✅ 已发布 |
| 3 | Kubernetes集群部署 | `3.k8s3-top` (205) | `target/k8stop` (207) | `_posts/k8stop` | 207 | ✅ 已发布 |
| 4 | Kubernetes认证CKA | `4.k8s4-cka` (88) | `target/cka` (89) | `_posts/cka` | 89 | ✅ 已发布 |
| 5 | Kubernetes生产实践 | `5.k8s5-prod` (74) | `target/k8sprod` (71) | `_posts/k8sprod` | 71 | ✅ 已发布 |
| 6 | Go高并发抽奖项目 | `6.mksz295` (7065) | `target/lottery` (107) | `_posts/lottery` | 107 | ✅ 已发布 |
| 7 | 自主开发PaaS平台 | `7.mksz535` (4223) | `target/paas` (143) | `_posts/paas` | 143 | ✅ 已发布 |
| 8 | 后端校招面试 | `8.mksz540` (124) | `target/campus` (80) | `_posts/campus` | 80 | ✅ 已发布 |
| 9 | 六大数据库存储实战 | `9.mksz615` (496) | `target/storage` (113) | `_posts/storage` | 113 | ✅ 已发布 |
| 10 | APM监控系统实战 | `10.mksz883` (111) | `target/apm` (112) | `_posts/apm` | 112 | ✅ 已发布 |
| 11 | Go面试题集 | `11. go interview` (398) | `work/go-interview` (1405) | `_posts/go-interview` | 1413 | ✅ 已发布 |
| 12 | MySQL面试题集 | `12.MySQL面试指南` (13) | `work/mysql-interview` (154) | `_posts/mysql-interview` | 154 | ✅ 已发布 |
| 13 | Python服务端面试题集 | `13.Python服务端工程师指导面试教程` (56) | `work/py-interview` (238) | `_posts/py-interview` | 238 | ✅ 已发布 |
| 14 | 云原生CI/CD实战 | `14.mksz892` (176) | `target/mksz892` (98) | `_posts/mksz892` | 98 | ✅ 已发布 |
| 15 | 提示词工程与大模型实战 | `15.mksz737`（new2 成品原件 71 篇只读归档；缺 28 篇 2026-11-29 按 SAMSUNG 素材盘补写全课 99 课时） | `target/mksz737` (100 = 99 篇 + 进度表) | `_posts/mksz737` | 100 | ✅ 已发布（2026-11-28 基准替换 + 11-29 补写轮全课 99 课时覆盖） |
| 16 | RAG全栈技术 | `16.mksz920`（new2 成品原件 75 篇只读归档；缺 14 篇已按素材盘补写全课 89 课时） | `target/mksz920` (90 = 89 篇 + 进度表) | `_posts/mksz920` | 90 | ✅ 已发布（基准替换 + 11-29 补写轮全课 89 课时覆盖） |
| 17 | SpringAI与RAG实战 | `17.mksz948`（new2 成品原件 76 篇只读归档；缺 3 篇已按素材盘补写全课 79 课时） | `target/mksz948` (80 = 79 篇 + 进度表) | `_posts/mksz948` | 80 | ✅ 已发布（基准替换 + 11-29 补写轮全课 79 课时覆盖） |
| 18 | LangChain4j实战 | `18.mksz952`（new2 成品原件 65 篇只读归档；缺 35 篇已按素材盘补写全课 100 课时） | `target/mksz952` (101 = 100 篇 + 进度表) | `_posts/mksz952` | 101 | ✅ 已发布（基准替换 + 11-29 补写轮全课 100 课时覆盖） |
| 19 | 数字货币Python量化投资 | `19.wyy0008` (58) | — | **`work/quant-site`** (27 content md) + `quant-site-static` | — | 🟡 **独立 Next.js 站，不进 hexo** |
| 20 | 人人都能学会数据分析 | `20.体系课` (208) | — | — | 0 | 🔴 **仅素材，未产出** |
| 21 | DSA 多语言算法题库 | — | — | `blog/courses/21.dsa` | — | 🟦 成品课 · 254 题解 / 11 语言 / 15287 文件 |
| 22 | 股市入门实操课 | — | — | `blog/courses/22.股市入门实操课` | — | 🟦 成品课 · 20 章 + 4 附录 / 25 篇 |
| 23 | Go微服务精讲：Go-Zero全流程实战即时通讯 | —（成品课，外部交付） | `target/mksz826` (138) | `_posts/mksz826` | 138 | ✅ 已生成 |
| 24 | 真实高质量低代码商业项目，前端/后端/运维/管理系统 | `24.真实高质量低代码商业项目-前端后端运维管理系统` (547 md + 547 srt) | `target/mksz824` (512) | `_posts/mksz824` | 512 | ✅ 已生成（18 波润色收口，hexo 14021 files 构建通过） |
| 25 | 小滴课堂 全栈多端低代码平台项目大课（React+NestJS，8期+预先课） | `25.xiaodi-lowcode` (1253 文件，只读) | `target/25-lowcode`（229 篇 + 35 卡 + scan1~10 + review-b1~b10 + apply-* + eng-a/b 终审） | `_posts/xiaodi-lowcode{,-cards}` | 229+35 | ✅ 已发布（专家终审 264 成品全过，hexo 13384 files 构建通过） |

| 26 | 前端面试工程（27 专题大厂题库） | `26.前端面试工程` (30 md / 8.9M，外置盘成品题库入库，只读) | `target/26-fe-interview` (11 大类 / 4917 卡，面试题+笔试题双标签) | 待定（`_posts/fe-interview`） | 0 | 🟡 已拆题入库，扩量生成中（目标每类 5000 题） |
| 27 | Python面试3000（工程向原理+追问链题库，前作13号） | `27.python-interview-3000` (3086 文件：72 章节 md + 3000 代码 + 脚本，外置盘成品题库入库，只读) | `target/27-python-interview` (7 大类 / **5000 卡**：Q 系面试题 + A 系笔试题 200+，扩量 2000 卡：笔试场景题/值班治理系列/05-06方向专题；题号全库唯一，背诵要点/复盘追问覆盖 100%) | `_posts/py-interview-3000` | 5000 | ✅ 扩量收官 5000 卡；2026-12-20 质量重审完成（机检 0 失败 / 语义抽查 625 张 257 条已修 / 跨卡引用纠 220 处，见 `_AUDIT_LOG.md`）；标点排版统一（删全角标点后的多余空格 6906 处）+ hexo 加固（title 加引号）；裸写标识符补反引号（294 张）；5000 篇已入站 `_posts/py-interview-3000`（与 target 逐字节一致，已 commit）；hexo 构建由用户处理；已本地 commit，其中到 a576685d6 的提交在 2026-12-20 被误推到 origin（见 `_AUDIT_LOG.md` 第一节），之后的没有推 |
| 30 | 生产级AI Agent开发 | —（成品课，外部交付） | `target/mksz980` (116) | `_posts/mksz980` | 116 | ✅ 已生成（原编 27，2026-11-18 因与 27 号 Python面试3000 撞号顺延，物理目录名不变） |
| 31 | 多Agent+Skills+SpringAI | —（成品课，外部交付） | `target/mksz981` (125) | `_posts/mksz981` | 125 | ✅ 已生成（原编 28，同上顺延） |
| 32 | 股票异动风控机器人 | —（成品课，外部交付） | `target/mksz982` (62) | `_posts/mksz982` | 62 | ✅ 已生成（原编 29，同上顺延） |
| 33 | Java后端面试全库（对标阿里P10） | `33.java-interview` (160 文件 / 45.4M：体系 25 册 + 13 域事实矩阵 + 双 2 万题库 + 自测三件套，win1 交付成品入库，只读) | `target/33-java-interview` (5463 卡：体系精讲 12 章 + 实战演练 9 类 + 导览 3 + 背诵卡 13 域 2550 + 话术卡 13 域 2550) | `_posts/java-interview` (363) + `_posts/java-interview-cards` (2550) + `_posts/java-interview-talk` (2550) | 5463 | ✅ 已进站（hexo 11101 files 构建通过） |
| 34 | Java后端进阶全套（四模块：面试专题·就业指导·十大中级项目·六大进阶项目） | `34.java-suite` (外置盘 ai-done 07/08/09/10 四目录归档，161M / 11726 md / 376 png；排除 wav/audio_line 19G/vision_line/materials-code 1.1G，只读锁) | `target/34-java-suite` (M1 257 + M2 12 + M3 1629 + M4 214 单元重写稿 = 2112 篇带 front-matter；QC 门禁全过) | `_posts/java-suite` (2112 篇单目录，categories 分四模块) + `source/images/java-suite/m1` (188 png) + `source/demos/java-suite` (8 交互 demo) | 2112 | ✅ 已进站（hexo 14302 files 构建通过，node 22） |

| 35 | Node.js 大厂面试题库（含 Node×AI Agent 维度，面试5440+笔试5200+场景360+算法180=**11180** 目标，v1.1） | `35.nodejs-interview-bank` (44 文件 / 2.3M：大纲+jsonl 题库+build.js 过闸+离线刷题 app，workbuddy 会话 31a7c3c3 成品入库 2026-11-28，只读锁) | `target/35-nodejs-interview` (2026-12-06 实盘 **7359 题**：面试 3470 + 笔试 2917 + 场景 532 + 算法 440；A 15 模块 3520 / B 11 模块 2892 / C 4 模块 442 / D 16 模式 440；`coverage.py` 缺题 0 缺考点 0，47 模块每考点支撑≥3，`build.js` 通过) | 待定 | 0 | ✅ **深度补齐全量收官（2026-12-06）**：零覆盖与配额缺口清零，深度补齐让每个考点至少有 3 题支撑；已多次 commit（最新见 git log），**未 push**，blog 进站待定 |
| 36 | Rust 系统编程实战 | —（成品课，Desktop `全部课程交付/03-Rust-系统编程实战` 移入，原形态归档） | — | `blog/courses/36.Rust系统编程实战` (62 md / 379095 bytes) | — | 🟦 成品课 · 62 篇 / 13 章 / 62 篇含 Mermaid；迁移时 sha256 62/62 一致，语义复审定点修正 `13-1 Rust课程总结.md` 实战项目口径（Brainfuck/JIT/SOCKS5，非 Git）；不补 front-matter，在 hexo `source/` 之外 |
| 37 | AI时代首选数据库 PostgreSQL 入门到进阶实战（new2 桌面包新课） | `37.mksz1009-AI时代首选数据库-PostgreSQL入门到进阶实战`（成品原件 44 篇只读归档；缺 22 篇 2026-11-29 补写——pgvector/pgbadger/TimescaleDB 容器+本机 PG16 真库实测） | `target/mksz1009` (67 = 66 篇 + 进度表) | `_posts/mksz1009` | 67 | ✅ 已发布（新课全课 66 课时：44 原件 + 22 篇 11-29 真库实测补写；初编 36 因 Rust 课撞号顺延 37） |
| 38 | 渡一前端大师课（new2 桌面包，结构化 Markdown 站） | `38.渡一前端大师课`（Desktop `new2/渡一前端大师课` 除 `target/` 外全部复制入库，原件保留不删） | `target/38.渡一前端大师课`（`target/` 完整复制，1900 篇实录 + 18 知识域 + 资料库 + 475 图） | `_posts/duiyi` (1900 篇 ASCII slug) + `source/images/duiyi` (475 图) | 1900 | ✅ 已发布（2026-12-05 专用管线：补 front-matter / 图片绝对化 / 3797 内链改写 / 13406 失效内链降级 / 34202 口语伪标题降级 / 1148 处 P1 术语误写修复（复扫 0 处）；QC 18 项全过，渡一 1900 页构建齐全） |

**辅助（不占号）**：`code` — `target/code` (2 md) → `_posts/code` (2 篇)。

## 计数基线（2026-12-05 实盘，渡一入库后）

| 段 | 数量 | 说明 |
|---|---|---|
| `work/source/` | 30 目录 | 29 个编号课目录（15-18 为 new2 成品原件同名归档，37 号 mksz1009、38 号渡一新增）+ `_new2-import-package` 辅助包（不占号）；补写轮素材源 = 外置盘 `/Volumes/SAMSUNG/学习/1-resource`（audio/vision） |
| `work/target/` | 30 目录 | 含 new2 五课全课覆盖基准（100/90/80/101/67 篇）+ 38 号渡一完整 target；26/27 号扩量由并发会话推进 |
| `work/blog/source/_posts/` | 32 物理目录 / **14214 篇** | new2 五课合计 438 篇（433 课时全覆盖 + 5 进度表）+ 38 号渡一 1900 篇；hexo 构建见变更记录 |
| `work/blog/courses/` | 6 门成品 | 21.dsa / 22.股市 / 36.Rust 等，在 hexo `source/` 之外，不进渲染链（暂不发布） |
| 全局课程实体 | **36 门** | 编号 1–38，其中 28/29 让位缺号，实为 36 门；含 6 门 `blog/courses/` 归档成品课 + 1 独立站 + 素材/产出中课程（26/27/35 号扩量由各会话持续推进，计数以其实盘为准） |

> **2026-12-20 增量**：27 号 Python 面试 5000 篇入站 `_posts/py-interview-3000`（已提交）；`_posts` 实盘 **34 物理目录 / 19791 篇**（渡一现为 1931 篇）。全站完整构建在本机已做不动，27 号做过隔离构建验证（5000 页、0 错误）。

## 素材完整性（19 / 20 专项，2026-11-13 审计）

| # | 结构 | 空文件 | 缺口 | 判定 |
|---|---|---|---|---|
| 19 量化 | 58 篇 / 11 章 | 2 | 章节 **02 缺**；课时号 1–64 缺 8 个（7,9,10,12,13,56–58）；**「第十课 选币策略」整章仅 1 个 0 字节文件** | ❌ **不完整**，但 `quant-site` 已产出 11 章（含 `09-选币策略.md`），内容由独立站补齐 |
| 20 数据分析 | 208 篇 / **16 周齐全** | 1（第5周 `1-2 什么是Python`） | 周编号无缺口；14 篇 <2KB 多为「本章小结」，属正常 | ✅ **基本完整**（1 篇空稿，99.5%） |
| ~~21 渡一前端~~ | 131 篇 / 单模块「01 技术提升」/ 11 子模块 | 0 | 只有整门课的一个模块 | 用户裁定不需要，已清掉；**原始转写产出仍在 Desktop，可恢复**（见下） |

## 变更记录

- 2026-11-20（凌晨收官）：**java-suite 四模块入库为 34 号**（用户指令：扫描外置盘 ai-done 07/08/09/10 四目录生成一门新课分四模块，每模块润色深化，夜间无人值守持续推进）。
  - 素材：`/Volumes/SAMSUNG/ai-done/` 的 07 面试专题（house style 成品 260 md + 188 png）、08 就业指导（成品 12 篇）、09 JavaEE 十大中级项目（blog 1629 + raw 双线 5198）、10 精英进阶（1671 份 merged 口播原稿）。归档 `work/source/34.java-suite`（161M，排除 wav/audio_line 19G/vision_line 418M/materials-code 1.1G，rsync 尾斜杠语义坑与先锁只读坑已修，chmod a-w 只读锁）。
  - M1/M2/M3：`ai/scripts/ingest_java_suite.py` 机械处理（front-matter + 图片/demos 绝对路径改写 + 坏图剔除 + m3 重命名防冲突），M1 补 INDEX 漏收 5 篇章名、剔 2 篇管线元文档；M3 的 12 处 TODO 为教学占位豁免、15 篇坏图剔除、相对内链降级。
  - M4 重写：`m4_build_units.py` 按 manifest 聚合 **214 写作单元**（重名 video_id 23 条记 _dup_report.json 不编造），子 agent 逐单元重写为 house style 深稿（去口播腔、画面线纠错、双 agent 会话分头推进避免撞车），`m4_qc.py` 门禁（front-matter/title 双引号/CJK 分级门槛/口播腔/围栏），**214/214 PASS**。脚本四件套：m4_build_units / m4_next_prompt / m4_mark_done（含 34.java-suite 点号误写自愈 recover_stray）/ m4_qc。
  - 进站：`_posts/java-suite` **2112 篇**（M1 257 + M2 12 + M3 1629 + M4 214），188 png → `source/images/java-suite/m1`，8 demos → `source/demos/java-suite`。导航页（source/courses/index.md + 根 index.md）补 34 号卡，26 门课 / 11574 篇。hexo 全量构建 **14302 files 通过**（node 22；系统 node16 报 strip-ansi ESM 错）。
  - 已知豁免：M4 QC 对 <40KB 小源料单元字数门槛降至 1200；M1 INDEX 声称 256 篇实为 257（含术语注解卡）；09 交接文档 INDEX「2085 篇」为陈旧数字未采信，以实盘 1629 为准。
- 2026-11-18（夜间）：**java-interview 入库为 33 号**（用户指令：分析 win1 的 3 个备份 zip、按本项目约束生成新课程、可背诵快速入职、细节深挖、夜间无人值守持续推进）。
  - 素材：`/Volumes/SAMSUNG/ai-done/win1/java-interview`（Windows 侧交付的「阿里 P10 面试准备全库」成品题库，JDK 21 实测 + 官方核对背书）。三 zip 审计：11-14（体系快照，31 文件，Windows 反斜杠打包）、11-16（142 文件，+追问地图/对话剧/闭卷笔试/11 域题库/arthas 沙盘）、11-17（164 文件，+agent 手写笔试/agent-dev 与 java-ai 双域/闪卡三件套）；**live 目录比 z17 还新 8 个文件**（exams 面板与双域 banks 重建于 11-17 01:52），以 live 为准入库。
  - source 归档：`work/source/33.java-interview`（160 文件 / 45.4M，排除 maven target/ 与 ._*，逐文件 cmp 与 live 全一致，chmod a-w 锁只读）。
  - 拆题：`ai/scripts/split_java_interview.py` → `target/33-java-interview` **2913 卡**：体系精讲 12 章（###题/###卡片/章节段，156 题 + 概念卡/追问链/速记卡）、实战演练 9 类（手写代码 12 / Agent 手写笔试 10 / 对话剧 10 / 闭卷笔试 9 / 模拟卷 20 / 快问快答 9 / 追问地图 26 / 方法论实录 8 / 全卷速记卡 18）、导览 3、**背诵卡 13 域 2550**（事实矩阵一条一卡：事实/原理/误区×3/用法/锚点）。质检 `ai/scripts/qc_java_interview.py` 机检 0 问题。
  - 源缺陷处置：agent-dev.txt 第 37 行 ID 笔误 JA-033→AD-033（拆题时归一化，source 未动）；源 INDEX.md 统计为陈旧版 6145 题，未采信，以 DELIVERY.md（20908 条）为准；quiz 题库（笔试 22921 + 面试 18006）不拆卡进站——系矩阵模板生成、重复度高，留在 source 供 grep/刷题面板用，站点进精选背诵层。
  - 进站：`_posts/java-interview`（363）+ `_posts/java-interview-cards`（2550），categories=[Java面试, 子类]，全卡带 disableNunjucks 防模板注入；hexo clean+generate **8096 files 通过**。发布脚本 `ai/scripts/publish_java_interview.py`（幂等，以 target 为真源）。
  - 夜间扩量（同日续）：**话术卡 2550** 进站 `_posts/java-interview-talk`。分组规则：题型规范序（概念<误用<原理<工程<结论<边界<追问，版本演进通配）回退即切组，13 域 cycles==facts 行数全等校验通过（`ai/scripts/split_java_talk.py`）；一知识点一卡 n 问打包（问法+标准话术+评分点）。源缺陷机械归一：java-banks java-basics 域 769 处「。。」→「。」（模拟卷零星同修，归一化下沉在 write_card 单一漏斗）。hexo 重建 **11101 files 通过**；抽样事实核对（RD-001/002/003、JV-001/002）无事实错误。
  - 外置盘源删除（用户指令「做完之后可以把拖给你的删除」）：删前把 live 的 maven target/（4 文件）补入归档升为 164 文件全量超集（164/164 cmp 一致），三 zip 哈希审计证明均为 live 子集无独有数据；live 目录 + 3 zip `mv` 进废纸篓 `~/.Trash/java-interview-win1_20261118_003256/`（未用 rm），废纸篓副本复核 164/164 一致、zip 字节数与原件相同。唯一留存 `work/source/33.java-interview`。
  - 编号冲突修正：27 号双重占用（mksz980 成品课 vs python-interview-3000，后者有物理目录与用户指令背书），mksz980/981/982 顺延为 **30/31/32**（物理目录名 mksz-* 不变，卡片未写死编号，波及面为零）；本课顺延取 **33**。
  - 导航页 `courses/index.md` 20→25 门（补 mksz826/980/981/982 三课漏登记 + 本课）/ 3555→6912 篇。
- 2026-11-17：**python-interview-3000 入库为 27 号**（用户指令：纳入 target、参考前作 13 号 Python 服务端面试题集、扩展到 5000 题以上冲大厂资深、可背诵可复盘、含笔试题）。
  - 外置盘 `/Volumes/SAMSUNG/ai-done/mac1/python-interview-3000`（1.1G，大头为 site/backups/db）→ 归档 `work/source/27.python-interview-3000`（22M / 3086 文件，排除 site、backups、*.db、node_modules、._*，只读锁定）。
  - 源为 2026-11-13 审核过的成品题库：Q001–Q3000 六大类 + A 系算法专题，每题「问→答→可运行代码→追问链」，docs 与 code 一一对应，审核报告全量机检通过。
  - 拆题脚本 `ai/scripts/split_py_interview.py`（坑：扩产批次是 4 位题号，正则须 `\d{3,4}`），落 `target/27-python-interview/01..08-*` 共 **3015 卡**；A 系与后续场景/编程题标 `type: 笔试题`。
  - 与前作 13 号（`work/py-interview`，238 卡，速查向）互补：13 号是背诵速查，27 号是原理深挖+追问链，题号体系独立（Q/A）。
  - 外置盘原目录已按用户指令删除：删前 3086/3086 文件逐个 cmp 校验与归档一致（site/backups/db 按排除项豁免），`mv` 进废纸篓 `~/.Trash/python-interview-3000_20261117_234706`，未用 `rm`。

- 2026-11-13：DSA 与股市课从 `work/target/` 纠正到 `work/blog/courses/`，初编 20/21。
- 2026-11-13：用户裁定「做成一套」→ 清掉 `work/source/21.渡一前端大师课`（131 文件 / 4.3M），
  成品课顺延为 **21 / 22**，与 source 1–20 合并成一套连续编号。
  - 操作方式：`mv` 到 `~/.Trash/21.渡一前端大师课_20261113_172755`，**未用 `rm`**。
  - **实测修正**：废纸篓副本随后被系统清空（`~/.Trash` 于 17:28 后为空），该恢复路径已失效。
  - **真实恢复源**：原始转写产出 `~/Desktop/dy-transfer-2026-11-02/outputs/21.渡一前端大师课`
    完整保留 —— 131/131 文件名与删除清单一致、0 空文件、总字节 **4,202,082** 与删除前实测一致、
    内容特征匹配，SHA256 基线 `3e4a2e16ba06597ef0bcf9ec67121bda605156a088744e122c2dffa1da1ecd97`。
    删除清单：`/tmp/duyi_delete_manifest.txt`（131 条）。
- 2026-11-13：DSA 工具链三次重定向完成，最终指向
  `/Users/Wang/Code/github/web-x-blog/work/blog/courses/21.dsa`；三代旧路径文本残留全 0。

- 2026-11-17：课程 11 吸收 Desktop 材料 `~/Desktop/go-interview`（go 面试卡流水线的**原始工作区**，2026-10-02~10-07；
  项目侧 `work/go-interview` 由它 fork 续跑并重编号扩充到 1394 卡）。三遍扫描结论：与本项目**高度同源**——
  source 逐目录一致（21 章 398 文件）；材料 378 张旧卡 ≈97% 已被项目覆盖或超越（0 文件名重叠、内容级比对确认）。
  补入真缺口 **9 张卡**（target 1394→1405，blog 1402→1411）：
  ch20 求职 5 张（**2001–2005**：录用条件三层拆解 / 岗位画像与单源孤证 / 谈薪与年包到手测算 / 大小公司决策矩阵 / 试用期法定红线，各带可重跑实测脚本）、
  ch18 Linux 实操 2 张（**1854** 取 tmp 权限与打印偶数、**1855** 求和五法与权限三层扩展，BSD/GNU 差异实测）、
  ch08 runtime 细节 2 张（**821** 静态锁分级与 m 持锁上限、**822** 调度延迟抽样 /sched/latencies，各带 .deep）；
  并解除 **815 卡**「上限 10」[存疑]（真相：locksHeld[10] 仅在 GOEXPERIMENT=staticlockranking 下维护，默认构建无此限制，指向 821）。
  材料独有交付物 读物 3 册 / 背诵清单 / 复习路线为旧 378 卡库上的生成产物（内容=卡片聚合、卡号已过时），格式能力由
  `_pipeline/gen-*.py` 保存（补齐了缺失的 `gen-review-path.py`），过时内容不搬。
  删除方式：`mv` 到 `~/.Trash/go-interview_20261117_*`（未用 `rm`）。
- 2026-11-17：**mksz824 低代码商业项目入库为 24 号**。用户裁定统一命名「真实高质量低代码商业项目，前端/后端/运维/管理系统」。
  - 外接盘原目录 `mksz824-低代码商业项目` → `24.真实高质量低代码商业项目-前端后端运维管理系统`（827M，含 graph/blog/platform 历史产出）。
  - source 复制入库：`work/source/24.真实高质量低代码商业项目-前端后端运维管理系统`，547 md + 547 srt / 23 章 / 0 空文件，完整性 ✅。
  - 素材为视频转文字稿（含 `_` 后缀文件名与全角空格），产出线：target `mksz824` → blog `_posts/mksz824`。
  - 外接盘旧 HANDOFF.md 描述的是 Windows 侧平行工程（platform/），其硬约束仅约束当时会话；本轮按用户指令重扫并产出。
- 2026-11-17：**小滴课堂低代码大课入库为 25 号**（用户夜间指令：全目录分析 + 多轮扫描榨干知识点后删除外置盘源目录）。
  - 外置盘 `/Volumes/SAMSUNG/ai-done/小滴课堂低代码大课`（460M，大头为 dist/.next/node_modules 构建产物）→ 归档 `work/source/25.xiaodi-lowcode`（正文 1253 文件 / 39M，排除构建产物，抽样 cmp 校验一致，只读锁定）。
  - 21/22 号已被 DSA / 股市课占用，24 号为 mksz824，故顺延编 25（初占 22 号已纠正改名）。
  - 产出线：target `25-lowcode` → blog 待定。
- 2026-11-17（同日后续）：**25 号完成十轮扫描 + 进站**，外置盘源目录已按用户夜间指令删除。
  - 十轮扫描（结构/正文/代码/文档/机械质检/口径核实/物料深挖/知识卡/图谱索引/终检）报告全在 `target/25-lowcode/reports/`（scan1~scan10），35 张知识卡在 `target/25-lowcode/cards/`，总图谱在 `target/25-lowcode/index/`。
  - 229 篇进站 `_posts/xiaodi-lowcode`（target/25-lowcode/posts 为真源，front-matter categories=[低代码大课, 各期]）+ 35 卡 `_posts/xiaodi-lowcode-cards`；hexo 4244 files 构建通过；courses/index.md 19→20 门 / 3291→3555 篇，加「全栈低代码平台大课」卡片。
  - 扫描6 修正 A1~A10 全部落地（RBAC 夸大、接口路径跨期不一致、缓存篇 5 处、函数/字段名等）；13-4 集为课程原始缺集（无视频无博客）。
  - 外置盘 `/Volumes/SAMSUNG/ai-done/小滴课堂低代码大课`（1691 文件）已 `rm -rf`（用户夜间指令明确授权），删除记录 `target/25-lowcode/reports/deleted-manifest.txt`；工作区归档 `work/source/25.xiaodi-lowcode`（1253 文件）为唯一留存。
- 2026-11-18~19：**25 号专家终审完成**。低代码专家视角逐篇审核 229 篇 + 35 卡 + 两个配套工程（review-b1~b10 + review-eng-a/b + review-final.md），累计发现问题 ~470 处并全部修正落地（apply-review-b1~b10 十份日志）；hexo 13384 files 构建通过。工程侧 P0×12（B：裸 MD5 密码/验证码爆破/IDOR/SSR XSS 等 9 项；A：未鉴权 RCE 面/租户写路径失效/镜像构建必失败 3 项）未改工程源码，博客侧全部按「教学级参考实现」口径加限定。
- 注意：`ai/AGENTS.md` 第 2 节规定 **`work/source/` 只读、不删除**。清理渡一为用户明确裁定覆盖该红线，
> 操作用 `mv` 到废纸篓、未用 `rm`；废纸篓副本虽被系统清空，但 Desktop 原始产出完整，数据未丢失。

- 2026-11-20 03:13：**课程 11 全库审核完成（轮 1 终）**。37 批 × ~40 张覆盖 target 全部 1405 卡，
  六维事实审核（技术事实/版本口径/引用断链/代码实跑核数/错别字机翻/数字自洽）+ 全库终扫
  （h1 重复 0、断链 0、Desktop 残留 0）。累计修复 22 处并全部同步 blog：
  编译/运行级 9 处（105 缺 import、1506 `_ = time.Sleep` 非法、144/186 参数守卫、506 双卡常量重复 key+常量折叠、420 var 未用、914 双返回值赋值、1840 族 4 卡 demo 崩溃）
  + 形态级 13 处（108/113/1113×2/1115/201/113?/1420/913?/513×2/605 片段误标与断链）。
  豁免规则 8 条固化于 _pipeline/AUDIT-LEDGER.md 待修模式区；心跳/游标/锁/台账机制随审核结束停用。
  游标 1 1405；blog 同步 1413 篇不变。

- 2026-11-28：**Node.js 大厂面试题库入库为 35 号**（用户指令：workbuddy 会话 `31a7c3c3-62ea-4c05-9b4f-918f3cbc45c2`「nodejs 面试题」产物移入本仓库，做成第 35 门项目课）。
  - 产物原位于 `~/.workbuddy-1/home/WorkBuddy [2]/2026-11-24-11-07-14/nodejs-interview-bank`（44 文件 / 2.3M），rsync 落库 `work/source/35.nodejs-interview-bank`，44/44 文件 sha256 逐一比对一致后原目录 mv 入 `~/.Trash/nodejs-interview-bank_moved_20261128`（未用 rm）。
  - 题库自持管线：`data/{a,b,c,d}/*.jsonl` 分片存题（每行一题 JSON）+ `scripts/build.js` 过闸（ID 唯一 / 模块-文件一致 / 答案字数下限 面试≥120·场景≥300·算法≥80 / 笔试 options+answerIndex 越界检查）并回写 manifest、outline/进度.md、app/data/bank.js（离线刷题页）。
  - 入库基线 **1003 / 10480 题**（2026-11-26 会话断点）：A01 230、A02 240、A03 100、A04 90、B01 120、B02 120、B03 80、C 20、D 3。
  - 红线执行：source 只读锁（chmod a-w），扩量在 `work/target/35-nodejs-interview`（镜像同结构）继续；会话 transcript 留在 workbuddy 侧未搬。
  - 恢复点（原会话自述）：A01 收尾（差 220）与 A04-4 背压与 pipeline（差 100）先行。

- 2026-11-28（同日后续）：**35 号题库升 v1.1，增补 Node.js × AI Agent 维度**（用户澄清指令：要 nodejs 结合 agent 的项目和笔试面试题）。
  - manifest/大纲（target 副本）新增模块：**A13 Node.js × AI Agent 工程 400 题**（A13-1 流式工程 80 / A13-2 工具调用循环 80 / A13-3 MCP 60 / A13-4 RAG 60 / A13-5 多 Agent 编排 60 / A13-6 评测观测安全 60）、**B11 AI Agent 笔试题 200**、**C04 Agent 场景题 60**；总目标 10480 → **11180**。
  - A01 配额 450→490：入库基线的 A01 分片串号（A01-4 里是进程模型、A01-5 里是模块化工程化、A01-6 里是 V8 GC），重组回正确分片后 A01 实际覆盖 488，子专题配额全保。
  - 重组映射（待波1合并后执行）：A01-5 的 25 题模块化工程化 → A03-1（重编号）；37 题进程模型 → A04-6/7（重编号）；A01-6 的 23 题 V8 GC → A01-7；A01-3/A01-7 杂题按 topic 归位。
  - Agent 维度 ID 分配防撞：A13-1→0001-0080、A13-2→0081-0160、A13-3→0161-0220、A13-4→0221-0280、A13-5→0281-0340、A13-6→0341-0400；B11/C04 各自从 0001 连号。

- 2026-11-28（扩量日）：**35 号 A01 全模块收官 + Agent 维度铺开**。
  - A01 六分片全部满额：A01-1 52 / A01-2 90 / A01-3 70 / A01-4 60 / A01-5 60 / A01-6 80 / A01-7 43 = **455/490**（A01-1/7 天然超配额为重组保留量）。
  - 手写入库 **122 题**（主会话出题：A01 收口 71 + A13-4 RAG 20 + A13-5 编排 10 + A13-6 评测安全 10 + 其他 11），agent 极简模式（10 题/路/约 6 分钟/增量落盘）入库 60+ 题。
  - **坑与对策沉淀**：①并发上限实为 3 且会闪断（失败通知可能是迟到翻转，杀 agent 前必须先 ls inbox 实盘）；②大批量单文件末尾一次性写易卡死——固定为 10 题/路+每 3-4 题追加落盘；③agent 自愈复活会重写同 ID 段——merge 加入库级 ID 去重闸 + 写盘中 JSON 容错跳过；④2026-11-28 用户令：并发压到 ≤2、以主会话手写为主、不停轮等通知。
  - reorg35.py（merge/reorg/census）为 35 号常驻管线工具。
- 2026-11-28~29：**new2 桌面包 5 门课入库：15-18 号基准替换 + 37 号新课**（用户指令：扫描 `/Users/Wang/Desktop/new2/ai课程`，以包内成品为基准替换本项目同课程，旧内容改名 -bak 只作润色参考，按本项目标准落地，完成后删除 -bak 与桌面包；补充指令：项目内不存音视频等大文件）。
  - 桌面包为 Windows 侧「课程转 Blog」交接包（HANDOFF 2026-11-21）：331/433 篇逐课时博客（737=71/920=75/948=76/952=65/1009=44），sha256 逐篇对账 331/331 一致后归档 `work/source/15..18.<原名>/` + `37.mksz1009-…/`（只读锁）+ `_new2-import-package` 辅助包（_blog_tool/进度/HANDOFF/PROMPT，不占号，已剪枝 1.9G→61M：删 m2repo/dify 整仓/fat jar×10/exe/zip/MySQL datadir，只留脚本/源码/文本证据）。
  - 12 个旧目录挂 -bak（source 15-18 转写稿 / target 4 课聚合卡 86+36+31+56 / _posts 同 4 目录）；旧内容仅作润色参考：27 批 agent 逐篇对照旧卡吸收实质增量（~150 处：法规/排错/边界/选型理由）+ 去 AI 味（机械层引号 5890→「」、标签破折号 374 行；LLM 层自指/AI 短语清零、破折号 3907→294 处必要保留）+ 9 篇短文扩写达标（920 0045→1753、0051→1487；948 0004→1563、0005→1412、0065→1498、0066→1406、0067→1439；952 0014→1382；1009 0044→1416）。
  - 落地标准：front-matter（disableNunjucks/title=date 课时序/categories 沿用原 4 课 + 新课 PostgreSQL）、`NNNN-课时-标题slug` 命名、每课 `0000-进度表`（缺口 102 篇登记不补：源素材在已失效 X: 盘；删 -bak 前可改主意补 80 篇）、QC 机检 0 问题、target→blog 逐字节对账全绿。
  - 编号：mksz1009 初编 36 与 Rust 成品课撞号，顺延 **37**（物理目录/进度表/脚本已同步）。
  - 大文件专项（用户令）：存量 7 号课件 mp4（3.7M，0 引用）+ MySQL datadir 180M + es-demo 编译二进制 22M 进废纸篓 `~/.Trash/webxbigfiles_20261128_164530`；db.json(367M) 确认未跟踪仅磁盘缓存。
  - 断点与工具：`ai/memory/COURSE-NEW2-IMPORT.md`；管线脚本 `ai/scripts/new2_*.py`（scan_baseline/archive_source/import_target/qc/deai_mech/scan_deai/publish）。
- 2026-11-29（补写轮）：**new2 五门课缺口 102 篇全部补写收官——五课全课覆盖**（用户指令：外置盘 `/Volumes/SAMSUNG/学习/1-resource` 已挂载，"给我全部完成"）。
  - 素材映射 102/102 audio+vision 可用（ai/memory/new2-baseline/gap-material-*.txt）；课件 code 目录未挂载→自写代码按课程口径，不可实测逐篇显式声明。
  - 11 批 agent（737×3/920×2/948×1/952×3/1009×2）+ stub 预置（front-matter/H1 脚本锁定，NNNN 沿各课续排不重排已发布 URL）；正文 ≥1500 起笔/1200 硬线全过。
  - 实测质量：1009 用本机 PG16.4 临时集群 + pgvector:pg16 / dalibo/pgbadger / TimescaleDB 三容器真库实测（SQL 报错原文、锁级别对照、召回账本）；920 stdlib 实测输出 diff 校验；952 两篇纯 JDK 实验 Java 12 真跑；948 Dify 部署复用 12-3 已验证结论；全部无伪造输出。
  - 运维：952-g1/1009-g2 两次撞限/僵死均 SendMessage 原实例救活（僵死判定=60 分钟+零落盘）；Docker 磁盘满清 build cache 解决。
  - 收口：进度表重建 5/5 全覆盖（0000-*.md，0 缺）；QC 全库 438 篇 0 问题；target→blog 逐字节对账全绿；COURSES/导航计数更新（_posts 12314 篇）；工具 new2_gap_material/gap_batches/regenerate_idx.py 三件入 ai/scripts。
- 2026-12-20：**27 号 Python 面试 5000 卡质量与正确性重审收官 + 入站**（用户指令：重新审核质量和正确性 → 继续推进直到全部完成 → 完成所有收尾）。
  - 重审：机检 5000 张逐块编译 + 空目录实跑 0 失败；语义抽查每第 8 张共 625 张，257 条问题全部修完（高 41 / 中 119 / 低 97）；07 目录 A 卡跨卡引用纠 220 处；早期分片未改动的 72 张复核出 29 张已修。台账 `target/27-python-interview/_AUDIT_LOG.md`，工具 `ai/scripts/py27/`，记录 `ai/memory/py27-audit/`。
  - 排版与 hexo 加固：删全角标点后的多余空格 6906 处，英文词后的半角逗号和分号转全角（3052 张），裸写的双下划线名与 `**` 补反引号（294 张 1590 处，免得被渲染成加粗）；5000 张 `title` 加引号（裸 `[Qxxxx]` 标题会让 hexo 的 js-yaml 直接抛异常）；26 张加 `disableNunjucks`。
  - 入站：5000 篇拷到 `_posts/py-interview-3000`，与 target 逐字节一致；隔离 hexo 构建 6489 files、5000 个文章页、日志 0 错误。用户明确 hexo 不需要本会话做，构建与发布留给用户；稿件已提交（1507a7132）。
  - 遗留：抽样之外约 4375 张未逐张语义核查；半角冒号 / 问号 / 感叹号没转全角（有记号用法）；01~06 目录跨卡引用只抽样核过。
  - git：全部本地 commit（3aa2b024c、f12a1bd70、d6af2953b、1b5338535、1507a7132 及收尾提交），未 push。
