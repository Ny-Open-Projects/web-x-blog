# COURSE-NEW2-IMPORT —— new2 桌面包 5 门课入库 + 补写轮（✅ 双轮收官 2026-11-29，五课全课时覆盖）

> 断点/交接文档。接手先读本文件再读 `ai/memory/new2-baseline/` 下的清单。
> 用户指令（2026-11-28）：`/Users/Wang/Desktop/new2/ai课程` 5 门课入库；与本项目重复的课程旧内容改名 `-bak`、只作润色参考；以桌面包成品为基准替换；按本项目标准落地；完成后删除桌面包与全部 `-bak`。
> 补充指令（同日）：项目内不存音视频等大文件，只留 md/图片/文档/代码。

## 课程对照（4 重 1 新）

| 桌面包 | 本项目编号 | 旧内容（-bak） | 新基准 | category |
|---|---|---|---|---|
| mksz737 提示词工程（71/99 篇） | 15 | source/15…-bak + target/mksz737-bak(86卡) + _posts/mksz737-bak(86) | target/mksz737（71 篇） | 提示词工程与大模型实战 |
| mksz920 RAG（75/89 篇） | 16 | 同上三段 -bak（36 卡） | target/mksz920（75 篇） | RAG全栈技术 |
| mksz948 SpringAI+RAG+MCP（76/79 篇） | 17 | 同上三段 -bak（31 卡） | target/mksz948（76 篇） | SpringAI与RAG实战 |
| mksz952 LangChain4j（65/100 篇） | 18 | 同上三段 -bak（56 卡） | target/mksz952（65 篇） | LangChain4j实战 |
| mksz1009 PostgreSQL（44/66 篇） | **36（新）** | 无 | target/mksz1009（44 篇） | PostgreSQL |

- 桌面包 331/433 篇（缺口 102：1009=22 / 737=28 / 920=14 / 948=3 / 952=35）。缺口口径：登记不补写（源素材在已失效的 X: 盘）；-bak 删除排在最后，此前若用户改主意可用 `source/15..18…-bak` 旧转写稿补 80 篇（1009 无素材补不了）。

## 已完成

- **Phase 0**：sha256 清单 + 缺口清单 → `ai/memory/new2-baseline/{sha256,gaps}-<id>.txt`；hexo 基线构建 14499 files（node v22.23.2）。
- **Phase 1**：12 个旧目录全部改名 `-bak`（source×4 / target×4 / _posts×4）。
- **Phase 2**：原件归档进 source（331 篇 sha256 逐篇对账全 OK + 只读锁）：`source/15..18.<原名>/`、`source/37.mksz1009-AI时代首选数据库-PostgreSQL入门到进阶实战/`、`source/_new2-import-package/`（共享包，不占号）。
- **Phase 3**：331 篇导入 `work/target/<id>/`（front-matter + `NNNN-课时-slug` 命名 + 每课 `0000-<id>-博客生产进度表.md` 含缺口表）；QC 机检 0 问题（`ai/scripts/new2_qc.py`）；导入映射 `ai/memory/new2-baseline/import-map-<id>.txt`；737-0018 原文围栏错乱已修（外层 4 反引号）。
- **Phase 4a 机械层**（`ai/scripts/new2_deai_mech.py`）：ASCII 直引号 5890 → 「」（奇数跳过 0 行）、`**词**——`→冒号 374 行、弯引号 0；复扫：剩双破折号 3479 / 自我指涉 133 / AI 短语 20 / 整句加粗 16 → 全部交 LLM 层。
- **大文件政策**（用户指令）：`_new2-import-package` 从 1.9G 剪到 61M（删 m2repo 118M/dify 整仓 182M/fat jar×10/exe/zip/MySQL datadir/node_modules，保留脚本/源码/文本证据）；存量清理 206M 进 `~/.Trash/webxbigfiles_20261128_164530`（7 号课件 mp4 3.7M 0 引用、7 号课件 MySQL datadir 180M、target/code/es-demo 编译二进制 22M 未跟踪）。db.json 367M 未被 git 跟踪（gitignore 第 11 行）仅磁盘缓存；articles.tar.gz(9M)/graph.json(12M)/materials_by_article.json(11M) 为文档类数据保留。

## 进行中：Phase 4b LLM 润色（27 批 × ~12 篇，并发 2-3 路）

- 批次清单：`ai/memory/new2-baseline/batches/<cid>-b<N>.json`
- agent 规范：对照 `<cid>-bak` 旧卡吸收增量（1009 无旧卡跳过）+ 去 AI 味语气层 + 短文扩写 9 篇（920×2 / 948×5 / 952×1 / 1009×1，名单在批次 json 的 expand 字段）
- 红线：front-matter 与 H1 不动、围栏内不动、术语数字不动、只改清单内文件
- 进度：✅737 全 6 批（71/71）、✅948 全 6 批（76/76，扩写 5 篇：0004→1563、0005→1412、0065→1498、0066→1406、0067→1439）、✅920-b1/b2/b3/b5/b6、✅952 全 5 批（65/65，0014→1382）、✅1009 全 4 批（44/44，0044→1416）；🔄920-b4 最后一批（活性核查零落盘、原实例已被 killed，SendMessage 续跑中，扩写 0045/0051）；并发上限随配额波动（实测 2-3）；**派批纪律：文件名必须从 batches/<cid>-b<N>.json 原样复制，禁止凭记忆手写；长跑批次须 ls 实盘 mtime 佐证活性**
- 完成判据：27 批全收 → Phase 4c 终扫（复跑 new2_scan_deai.py + new2_qc.py 全绿）+ 抽样质量专项

## 待办（按序）

1. Phase 4b/4c 收口
2. Phase 5 进站：target → `_posts/{mksz737,mksz920,mksz948,mksz952,mksz1009}`；更新 `work/COURSES.md`（15-18 行改口径 + 新增 36 行 + 计数基线 + 变更记录）、导航页 `blog/source/courses/index.md` + 根 `index.md`（PostgreSQL 新卡）
3. Phase 6 commit（分批，不 push）
4. Phase 7 清理：三段对账 → 12 个 `-bak` + 桌面包 mv 进废纸篓 → hexo 终构建（node 22）→ 终 commit
5. 删除前须复核：331 篇 sha256 与 source 归档一致、target=blog 篇数一致

## 环境备忘

- hexo 构建用 node v22.23.2（`~/.nvm/versions/node/`；系统 node 16 会挂）
- 桌面包原件只读锁：`source/15..18.*`、`source/36.*`、`source/_new2-import-package`（chmod a-w）
- 润色规范源：用户级 skill `blog-deai-polish`（本批属"成型博客→只润语气"方向）

## 收官（2026-11-29）

- Phase 5 进站：target→blog 五目录 336 篇逐字节对账全绿；COURSES.md 15-18 改口径 + 新增 37 行 + 计数基线 + 变更记录；导航页（courses/index.md + 根 index.md）27 门课 11701→实盘 12212 篇 + PostgreSQL 新卡。
- Phase 6 commit：a15e9c1e0（source 归档 + 管线工具，367 D 旧转写精确匹配）+ 1a9b11be6（target/blog 进站 + 登记），未 push。
- Phase 7 清理：删前 sha256 复核 331/331 OK → 12 个 -bak 目录 + 桌面包整包 mv 进 `~/.Trash/new2-bak_20261129_065918/` 与 `~/.Trash/new2-desktop-ai-course_20261129_065918/`（未 rm）；hexo 终构建 14644 files（node v22.23.2）。
- 编号修正：mksz1009 初编 36 与 Rust 成品课撞号，顺延 **37**（source 目录名/进度表/脚本/断点文档已全同步）。
- 基线修正：登记基线改实测口径（_posts 31 目录/12212 篇含并发会话增量；source 29 目录；target 33 目录）。
- 教训沉淀：①派批文件名必须从 batches/*.json 原样复制（手写编造清单差点带偏 agent，已发更正纠回）；②长跑批次无通知≠在跑，先 ls 实盘 mtime 佐证活性（920-b4 零落盘判僵死，SendMessage 原实例续跑成功，原实例状态 killed≠不可续）；③并发上限随配额波动 2-3，failed(SendMessage 续) ≠ 死；④大文件政策用户令：md/图片/文档/代码之外（依赖缓存/构建产物/datadir/exe/zip/音视频）一律不入库。

## 补写轮（2026-11-29 启动）：素材盘挂载，102 缺口全补

- 用户令：`/Volumes/SAMSUNG/学习/1-resource` 已挂载（5 门课 audio/vision 齐全），补写全部缺口 102 篇。
- 素材映射 102/102 A+V 可用（ai/memory/new2-baseline/gap-material-<id>.txt）；课件 code 目录（X:\学习\AI\done\1\）未挂载→自写代码按课程口径，不可实测显式声明。
- 实测条件：psql 16.4 本地二进制（agent initdb 临时集群 /tmp/pg_blogtest_g<N> -p 5433 实测，1009 用）；python3.12 stdlib（920 用）；java 12 无 maven（948/952 不可编译→显式声明未实测）；737 方法论无容器。
- 批次：11 批（737-g1~g3: 28 / 920-g1~g2: 14 / 948-g1: 3 / 952-g1~g3: 35 / 1009-g1~g2: 22），清单 batches/<cid>-g<b>.json（含 audio/vision 绝对路径）。
- 编号：NNNN 沿各课最大序号续排（737→0072-0099 / 920→0076-0089 / 948→0077-0079 / 952→0066-0100 / 1009→0045-0066），已发布文件不重排；stub 预置 front-matter+H1（title=clean_title 课时标题，日期 2026-11-29 分课时段块）。
- 规范：PROMPT_course_to_blog.md（_new2-import-package 归档）+ 三源融合 + 正文≥1500 起笔/1200 硬线 + house 文风红线。
- 进行中（2026-11-29 20:04）：✅737 99/99、920 89/89、948 79/79、952 100/100；1009-g2 曾僵死（15:02 后 5h 零写入），20:04 SendMessage 原实例续跑余 6 篇（0061-0066，换 /tmp/pg_blogtest_g2b 端口 5435 避开遗留锁）。

## 补写轮收官（2026-11-29 20:xx）

- **102/102 全部补写完成，五课全课时覆盖**：737=99/99、920=89/89、948=79/79、952=100/100、1009=66/66。
- 收口链：stub 终扫 0 → 进度表重建 5/5（new2_regenerate_idx.py，含 stub 防呆）→ QC 全库 438 篇 0 问题 → publish 三段逐字节对账全绿 → COURSES/导航计数（_posts 31 目录/12314 篇，五课 100/90/80/101/67）→ hexo 终构建 **14758 files** → commit **0361eaf59**（223 A + 16 M，未 push）。
- 1009-g2 僵死一次（15:02 后 5h 零写入）→ SendMessage 原实例救活续跑成功（第 3 次同类救活，惯例固化）。
- 缺口口径自此终结：`gap-*-<id>.txt` 与旧进度表"缺"标记仅存历史；素材源 `/Volumes/SAMSUNG/学习/1-resource` 为外置盘，断开不影响已入库文章。

## 补图轮（2026-11-29）：mermaid 短板优化

- 用户令：优化 mermaid 短板，图必须符合当前文章、专业正确、不乱写。
- 实盘分类：1009 零图 25 篇 → 12 篇机制/流程类补图（0012/0014/0016/0019/0020/0035/0036/0037/0038/0039/0044/0064），13 篇表格/操作类判定不必要；920-0075 补 Graph RAG 流水线图；737/948 零图均为形态不需要，不补。
- 规约：纯插入（git diff 校验 0 删除行）、图节点必须能在原文找到对应表述、每篇 1 张、语法安全（标签引号包裹/禁 HTML 实体/禁 - 与 [/ 开头）、画不出忠实图则跳过。
- 补图收官：✅A（1009×6 纯插入 0 删除）+ ✅B（1009×6 + 920-0075）= 13 篇 13 张图；git diff 全 `N 0`；QC 0 问题；进站对账全绿；hexo 14758 files；已 commit（见 git log）。五课 mermaid：737=114 / 920=134 / 948=91 / 952=124 / 1009=67。
