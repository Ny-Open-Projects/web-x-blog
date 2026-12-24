# AI Agent 课程博客重写 · 格式契约 v4

> 供定时任务与人工续跑共用的**唯一事实源**。每次批处理先读本文件。
> 目标库：`/Volumes/XDISK X9/学习/AI/done/other/xxx/慕课网体系课-AI Agent全栈开发工程师【完结】/target_v2/`

## 最高优先级原则

1. **代码零编造**：代码块必须逐字取自 `graph/code_ledger.json` 对应讲次的 blocks，连注释都不能删、不能改。没有代码就如实写"本篇无代码块"，不要添加。
2. **正文逐篇手写**：不许用脚本整段搬运原成品正文（会残留口播腔）。必须读素材包后重写。
3. **完成门禁**：每篇写完必须通过 `ai_agent_extract_code.py --verify`（零编造）与本文件末尾的格式体检，任一不过即返工。

## 数据源（每篇必读）

- 打包：`cd /Users/Wang/Code/github/web-x-blog && /usr/local/bin/python3 ai/scripts/ai_agent_pack.py <讲次> --out-dir /tmp/ai_agent_packs_auto`
- 素材包含四份：口播稿（`source/audio`）、画面稿（`source/video`）、AI-Agent02 原始转写（交叉校验、术语有噪）、账本代码块（唯一合法代码来源）。
- 机翻术语须修正：`Lention/Lintent/链信`→`LangChain`、`IEG/IAG/IG`→`RAG`、`text embedding 干三干 small`→`text-embedding-3-small`、`Embed Document`→`embed_documents` 等。
- 技术事实以官方文档为准：如 OpenAI 嵌入模型最大输入是 **8192** token（口播稿的 8191 是错的）。

## 输出路径

`target_v2/<与 mp4_blog_map.json 的 blog 字段同目录>/<同文件名>`，即相对路径取自素材包首部"成品:"行。

## 文章结构（严格顺序）

```markdown
---
title: "AI Agent全面进阶: <成品原标题>"
date: YYYY-MM-DD HH:MM:00
categories: [AI Agent全栈开发, <二级类目>]
tags: [关键词, ...]
---

# AI Agent全面进阶: <成品原标题>

<开篇段：点破本篇解决什么问题、一句话给结论>

## 纲要
- 条目（英文技术术语用反引号包裹）
- ...

## <语义化正文节一>
正文 + Mermaid 图 + Markdown 表格（按需）

## <语义化正文节二>
...

## 代码
<账本代码块逐字搬运；无代码则改为说明"本篇无代码">

## API 速览
| 所属库 | API | 签名要点 | 返回值 |
（本篇涉及的核心 API；无代码篇可省略）

## Demo 示例
<完整可运行脚本或账本中最完整的块 + 运行说明 / 代码说明 / 技术点总结>
（无代码篇可省略）

## 面试可能被问到的问题
**<问题一？>**

<答案>

**<问题二？>**

<答案>
（每篇 14-17 题，问题加粗独立行、答案另起段落，全部紧扣本篇技术点）

## 参考文档
- [官方文档标题](真实URL)：对应本篇哪一节
（1-3 条真实官方链接，禁止自造 URL；已核验可用：OpenAI Embeddings `https://platform.openai.com/docs/guides/embeddings`、OpenAI API `https://platform.openai.com/docs/api-reference/embeddings/create`、LangChain RAG `https://python.langchain.com/docs/tutorials/rag/`、LangChain Embeddings `https://python.langchain.com/docs/concepts/embedding_models/`、LangChain VectorStore `https://python.langchain.com/docs/concepts/vectorstores/`、Weaviate `https://docs.weaviate.io/weaviate`、TencentVectorDB `https://python.langchain.com/docs/integrations/vectorstores/tencentvectordb/`、GloVe `https://nlp.stanford.edu/projects/glove/`）

## 总结
本篇围绕 X，要点如下。
- **要点名**：内容
（5-7 条分点，系统化表述）

相关度：100%。是否需要继续：否。代码是否可运行：是/否。
```

## 高频返工点（写之前先记住）

- **破折号 `——` 是最高频返工点**：几乎每篇初稿都会带 3-5 处。写完立刻自检正文（排除标题/front-matter/围栏），全部改成冒号或逗号，再更新进度表。
- **机翻术语**：`Lention/linchin/链信`→`LangChain`，`IG/IEG/IAG`→`RAG`，`穆小克` 等人名按账本源码保留（源码里是"慕小课"），`text embedding 干三干 small`→`text-embedding-3-small`。
- **无代码篇**：账本 blocks 为 0 时，不写 `## API 速览` 与 `## Demo 示例`，`## 代码` 节写"本篇以概念为主，没有可运行的代码文件"，结尾标 `代码是否可运行：否`。
- **导学/概述/小结**：标 `skip` 不写文，从后续 pending 补足批次数量。

## 格式硬约束

- 标题层级**严禁数字序号**（无 "1." "2.1"）；`## 纲要` / `## 代码` / `## API 速览` / `## Demo 示例` / `## 面试可能被问到的问题` / `## 参考文档` / `## 总结` 为固定节名。
- `## 参考文档` 必须在 `## 总结` 之前。
- 正文**禁止 `——` 破折号**（改冒号或逗号）、**禁止弯引号 `“”`**。标题里的破折号是课程原名，保留。
- 段落之间**禁止 `---` 分隔线**。
- 有 `$$` 数学公式时，公式下必须紧跟 `**符号基础**`（解释各符号含义）与 `**为什么这样算**`（用初中数学直觉推导），让非数学背景可读。无公式篇不强行添加。
- 每篇至少 1 个 Mermaid 图、1 个 Markdown 表格；代码篇须有 ASCII 目录树（`text` 围栏）。
- 代码围栏一律三反引号，必须成对闭合。
- 结尾单独一行：`相关度：100%。是否需要继续：否。代码是否可运行：是/否。`（有真实可运行脚本标"是"，只有片段/模板标"否"）

## 完成门禁（每篇必跑）

```bash
cd /Users/Wang/Code/github/web-x-blog
PY=/usr/local/bin/python3
ROOT="/Volumes/XDISK X9/学习/AI/done/other/xxx/慕课网体系课-AI Agent全栈开发工程师【完结】"
# 1. 零编造
$PY ai/scripts/ai_agent_extract_code.py --verify "<文章绝对路径>" "$ROOT/graph/code_ledger.json"
# 2. 格式/标点自检（用 python 内联，见下）
```

格式自检判据：围栏偶数、`## 面试可能被问到的问题` 存在且问题数 14-17、加粗问题行 `^\*\*` 计数正确、`## 参考文档` 在 `## 总结` 前、正文（排除标题/front-matter/围栏）破折号与弯引号为 0、有公式则有 `**符号基础**`。

## 进度表更新

每篇完成后，把 `target_v2/_PROGRESS.md` 对应讲次行状态改为 `done`，产出列填标题。导学/概述/小结等无实质内容的篇目标 `skip` 并说明原因，不写文。

## 批处理流程

```bash
# 取下一批（默认 3 篇，按课程自然序）
$PY ai/scripts/ai_agent_next_batch.py --n 3
# 逐篇：pack → 读素材包 → 手写 → 跑门禁 → 更新进度表
```
