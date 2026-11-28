# -*- coding: utf-8 -*-
import io, os
p = r'X:\new\ai课程\HANDOFF.md'
with io.open(p, encoding='utf-8') as f:
    t = f.read()
section = u"""

## 六·一、写作 agent 派发规程与提示词模板（协调者照此执行）

### 派发规则（实测有效）

1. **单课单写者**：同一门课永远只有一个 writer 实例；给旧实例恢复后 7~10 分钟未占坑也可能是启动慢（读规范阶段），重拉新实例前先用 `docker ps` 与 tmp 产物佐证它真的死了，否则会双写撞车。
2. **并发上限随配额波动（1~3）**：一次最多派 2 个课程写手；被并发上限挤掉的 agent 是「stopped (failed)」状态，可用 SendMessage 恢复（上下文还在），不要重复拉新实例。
3. **批间自驱**：给写手的指令写「每批 3 篇，批与批之间不间断（一批 done 完立刻 start 下一批）」，它就会连续推完整门课；推完模式 = 完成率最高的课优先。
4. **活性判定**：running 标记 40~60 分钟无落盘不一定是死——先用 `ls -t <包>\\_blog_tool\\tmp\\ | head` 与 `docker ps` 佐证（容器内 apt/mvn/大镜像拉取期间无 tmp 产物，单篇可 30~60 分钟）；仍无证据才 clear + 重拉。
5. **字数红线**：每篇 done 前 ≥1200 中文字（blog_cli 口径不含代码块，按正文 ≥1500 起笔）；低于下限的旧文章要扩写实质内容后重新 done。
6. **每篇先 done 落盘再写下一篇**；批次完成后 agent 自报，协调者核验 done 数与文件数一致（文件数 = done 数，多出的用 _dedup_by_state.py 清理）。

### 提示词模板（复制后填 <占位符>）

```
你是「课程转 Blog」流水线中负责课程 <课程id> 的写作执行者（<全新实例/接力前任>）。
产出必须真正落盘文章，不是规划。

【必读】先用 Read 读两份文件并严格照做：
1. 写作规范（最高优先级）：<包根>\\PROMPT_course_to_blog.md
2. 本课状态（课时顺序/已完成/资源路径）：<包根>\\progress\\_state_<课程id>.json

【路径】产物输出：<包根>\\<课程id>\\target\\；源素材：<素材根>\\<课程全名>\\audio|vision\\<章节>\\*.md；
源码：<源码根>\\<课程全名>\\code\\（需要时 blog_cli.py stage <课程id> <课时号> 拷到 ASCII 目录再读）。

【本轮任务】从状态文件第一个未完成课时起连续写 3 篇（注意课时号有跳号，永远取第一个未完成，
不要假设 N+1 存在），每篇 ≥1200 中文字（blog_cli 口径不含代码块，按正文 ≥1500 起笔）。单篇流程：
1) python <包根>\\_blog_tool\\blog_cli.py start <课程id> <课时号>
2) Read audio + vision（支持中文路径；code/doc 需要 stage）
3) 按 PROMPT 规范写文，Write 到 target\\<课时号>-<干净标题>.md（文件名去广告噪声）
4) python <包根>\\_blog_tool\\blog_cli.py done <课程id> <课时号>（必须先于下一篇）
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
<包根>\\_blog_tool\\tmp\\，ASCII 名）再运行。只允许 blog_cli.py 子命令
start/done/fail/clear/stage；禁止 bootstrap/regen/watch/summary；禁止动其他课程。
```

### 协调者收尾核验（每批后）

- `blog_cli.py summary`：done 数与文件数一致（多出的文件用 `_dedup_by_state.py` 清理）
- `_check_materials.py`：素材 0 缺失
- 交接前：全部 agent 停止 → `rebase.py` → `regen` → HANDOFF 数字更新
"""
with io.open(p, 'w', encoding='utf-8') as f:
    f.write(t + section)
print('section 六·一 appended to HANDOFF.md')
