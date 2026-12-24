# 第 9 章总结与企业代码规范：用 Git 管理 AI 应用的每一次尝试

第 9 章信息量巨大：检索增强的完整技术版图 + 一份写给 AI 应用开发者的工程素养指南。这一篇把技术版图收拢成一张族谱，然后把后半篇——代码规范与代码管理——认真展开。后者看似与 RAG 无关，实则是本章对"14 种技能如何在一个企业项目里活下去"的回答。

## 全章技术族谱：一张图归位

14 种检索增强技能不是散落的技巧，而是挂在三代架构骨架上的完整族谱：

```mermaid
flowchart TB
    A["三代框架 Naive / Advanced / Modular"] --> B["检索形态 稀疏 TF-IDF,BM25 / 稠密 BGE,GTE"]
    B --> C["查询增强 Query2doc HyDE 子问题查询 问题改写 Step Back"]
    B --> D["多索引增强 父子文档 / 总结索引 / 假设问题索引"]
    B --> E["检索后增强 融合检索 RRF / 重排序 Re-rank"]
    B --> F["系统性增强 迭代检索增强 / Self-RAG"]
```

各族技能的本质一句话归位：**查询增强**从用户问题出发做转换或改写——Query2doc 与 HyDE 靠生成假设性文档增加额外信息、提高查询与文档的匹配度；问题重写与子问题拆解处理复杂问题；Take Step Back 抽象化去除无谓细节。**多索引增强**的三兄弟只有一处不同：建索引的维度（小文档 / 文档摘要 / 摘要衍生的假设性问题），相同点则是返回给 LLM 的上下文都来自原始大文档。**融合检索**综合稀疏与稠密两路结果，按加权倒数排名计算融合分数定序；**重排序**是在相似度检索基础上的另一维度精排——评分越高越相关。**迭代检索增强**把单次流程拓展为多次，用每轮答案里有价值的信息喂养下一轮检索；**Self-RAG** 把评判步骤加进流程，通过自我评估多次动态选择策略，确保每一步都达到最佳效果——自我评估是它最重要的特点。

## 代码规范：为什么企业要立规矩

技术之外，课程特意安排了企业代码规范的分享，动机有三：**保持项目一致的风格**——项目里有不同角色，人人按自己的个性来，协作效率打折扣、代码维护成本陡增（你不了解别人的风格）；**促进协作与维护的高效性**；以及**提升个人专业形象**——看到优美的代码，人们会自然判断其作者的专业素养，好的代码规范是优秀开发者能力的体现。

具体的规范约定有六项：

| 约定 | 内容要点 |
|---|---|
| 命名 | 变量/函数/类/文件的命名规则：驼峰式（camelCase，单词间大写）或下划线式（snake_case，单词间下划线分隔）；尽可能简洁且**见名知意** |
| 代码格式 | 缩进用空格还是 tab、每行最大长度、空行如何使用；通常有语言工具强制规范或告警提醒 |
| 注释 | 解释复杂逻辑与算法；简单扼要，为他人也为自己提供有用信息——隔了很久回看自己的代码，没有注释很难想起当初为什么这么写 |
| 代码结构 | 项目目录结构如何组织、模块化设计、类与函数的设计规范 |
| 错误处理 | 如何进行错误处理和异常捕捉，提高稳健性与可靠性；写代码时要额外考虑"这段代码出问题会不会影响其他模块甚至整个系统" |
| 设计原则 | 六大典型原则：开闭原则、单一职责原则、接口隔离原则、迪米特法则、里氏替换原则、依赖倒置原则 |

设计原则里课程点了两处：**开闭原则**——类开放一些功能供使用，但不希望别人修改它的内容（对扩展开放、对修改关闭）；**单一职责原则**——函数不该功能复杂混乱，最好只实现单一功能，对类和函数的设计都十分有用。各公司各项目有自己的规范、不同语言的规范也不同；课程展示了谷歌的 Python 规范（例如条件表达式的推荐写法，另一种可读性较差）与谷歌 C++ 规范作为参考——**参考专业规范，结合自己项目的实际，制定自己项目的开发规范**。

## 代码管理：Git 的分支策略

代码管理的主要工作是**保存开发过程中的每一次变化**——每次变化称为一次 commit（提交）。好处是方便跟踪开发中的关键里程碑（checkpoint），多人协作开发时更是必需。常见工具有 SVN 和 Git 两种，其中 **Git 是最常用、最广为人知的分布式版本控制系统**——著名的 Linux 操作系统底层代码就是用 Git 管理的。

用 Git 做版本管理，第一步是**约定分支策略**，典型的一套是：master 作为生产分支，developer 作为开发分支，feature 作为特性分支用于新功能开发，hotfix 作为修复分支用于修复问题。一次完整的开发-发布流程：

```mermaid
flowchart LR
    M[("master 生产分支")] -->|"创建"| DEV["developer 开发分支"]
    DEV -->|"开发 v1.0 功能"| REL["release/tag 发布分支"]
    REL -->|"上线部署"| PROD["线上服务"]
    REL -->|"合并回主干"| M
    PROD -->|"发现问题"| FIX["hotfix 修复分支"]
    FIX -->|"修复后合并回 master 发布修复版"| M
    FIX -->|"修复同步回开发分支"| DEV
```

流程要点：从 master 创建开发分支，在其上开发 v1.0 功能；上线时从开发分支创建 release/tag 分支用于部署，发布后把 release 分支**合并回 master**，保证主干代码一致性；线上版本出问题时打一个修复分支，修复后合并回 master 发布修复版，同时**修复内容也要合并回开发分支**，保证开发分支与线上代码一致。Git 的版本管理本质上就是"建分支 + 合并分支"，最重要的目标是**保持代码的一致性**。

## AI 应用开发：用 Git 管理每一次尝试

为什么本篇要把代码规范与管理放进 RAG 课程？因为它们恰好回应了第 7-6 篇的那个论断——**AI 应用开发充满不确定性，我们先构建 baseline，再在它上面不断尝试优化**。这个"不断尝试"的过程必须被记录下来：哪些方案有用、哪些没用，要能随时回溯比较。不同方案有不同的参数和不同的提示词——这正是 Git 的主场：

- 把**每一次操作作为一个小版本**，在 Git 本地仓库中管理；
- 用**分支名称区分不同的方案**——一个分支一种参数组合加一版提示词；
- 整个过程的数据都记录下来，以便比较与回溯。

下面的纯标准库程序模拟这个"AI 实验台账"的工作流（分支名、参数、提示词版本、评估分数为模拟数据，已声明），展示记录→比较→择优的闭环：

```python
# -*- coding: utf-8 -*-
"""AI experiment ledger: manage RAG optimization attempts like Git branches
(stdlib, Python 3.7).

The lesson advises managing AI-application iterations with Git: each attempt
(a different param set / prompt) becomes a small version, distinguished by
branch name, so the whole exploration can be traced and compared. This
ledger mimics that workflow: one row per branch (SIMULATED scores, declared),
prints the comparison table and picks the winner by the evaluation metric.
"""
LEDGER = [
    # (branch, chunk_size, overlap, strategy, prompt_ver, score)
    (u"baseline", 20, 0, u"naive-retrieval", u"v1", 0.40),
    (u"feat/overlap-4", 20, 4, u"naive-retrieval", u"v1", 0.60),
    (u"feat/query2doc", 20, 4, u"query2doc", u"v1", 0.80),
    (u"feat/hyde", 20, 4, u"hyde-avg-vec", u"v1", 0.75),
    (u"feat/fusion-rrf", 20, 4, u"bm25+dense-rrf", u"v1", 0.88),
    (u"feat/fusion-rerank", 20, 4, u"bm25+dense-rerank", u"v2", 0.92),
]

FIELDS = (u"branch", u"chunk_size", u"overlap", u"strategy", u"prompt_ver", u"score")
THRESHOLD = 0.85


def table(rows):
    head = u"  {:<22} {:>5} {:>7} {:<18} {:<5} {}".format(
        FIELDS[0], FIELDS[1], FIELDS[2], FIELDS[3], FIELDS[4], FIELDS[5])
    lines = [head, u"  " + u"-" * 72]
    for r in rows:
        lines.append(u"  {:<22} {:>5} {:>7} {:<18} {:<5} {:.2f}".format(*r))
    return u"\n".join(lines)


if __name__ == u"__main__":
    print("=== AI experiment ledger (scores SIMULATED, declared) ===")
    print(table(LEDGER))
    ranked = sorted(LEDGER, key=lambda r: r[5], reverse=True)
    best = ranked[0]
    print()
    print("winner by evaluation score: branch '{}' (strategy={}, prompt={}, score={:.2f})".format(
        best[0], best[3], best[4], best[5]))
    passers = [r for r in LEDGER if r[5] >= THRESHOLD]
    print("branches meeting release threshold {:.2f}: {}".format(
        THRESHOLD, [r[0] for r in passers] or u"none"))
    print()
    print("git workflow: merge winner branch to master for release;")
    print("keep losing branches for traceability (which worked, which did not).")
```

本机 Python 3.7.4 实测输出：

```text
=== AI experiment ledger (scores SIMULATED, declared) ===
  branch                 chunk_size overlap strategy           prompt_ver score
  ------------------------------------------------------------------------
  baseline                  20       0 naive-retrieval    v1    0.40
  feat/overlap-4            20       4 naive-retrieval    v1    0.60
  feat/query2doc            20       4 query2doc          v1    0.80
  feat/hyde                 20       4 hyde-avg-vec      v1    0.75
  feat/fusion-rrf           20       4 bm25+dense-rrf     v1    0.88
  feat/fusion-rerank        20       4 bm25+dense-rerank  v2    0.92

winner by evaluation score: branch 'feat/fusion-rerank' (strategy=bm25+dense-rerank, prompt=v2, score=0.92)
branches meeting release threshold 0.85: ['feat/fusion-rrf', 'feat/fusion-rerank']

git workflow: merge winner branch to master for release;
keep losing branches for traceability (which worked, which did not).
```

台账里的每一行都是一个 Git 分支：baseline 从 0.40 起步，`feat/overlap-4` 只调了分块重叠就涨到 0.60，`feat/query2doc` 与 `feat/hyde` 各自验证了查询增强的收益，最终 `feat/fusion-rerank` 以 0.92 达标——**它的合并回 master 就是上线动作，其余分支留在仓库里，回答"哪些有用、哪些没用"**。台账、评估分数、Git 分支三者对齐后，第 7-6 篇的"评估-迭代"循环才算真正工程化：每一次尝试有名字、有参数、有分数、有归宿。

## 小结

- 第 9 章技术族谱：三代框架（Naive/Advanced/Modular）→ 两种检索形态（TF-IDF/BM25 稀疏、BGE/GTE 稠密）→ 四族增强（查询增强、多索引增强、检索后增强、系统性增强）。
- 多索引三兄弟"维度不同、归宿相同"：小文档/摘要/假设问题做匹配，返回的都是原始大文档。
- 代码规范六项约定：命名（驼峰/下划线、见名知意）、格式、注释、结构、错误处理、六大设计原则（开闭、单一职责、接口隔离、迪米特、里氏替换、依赖倒置）；参考谷歌 Python/C++ 规范制定自己项目的规范。
- 代码管理的核心是保存每次 commit、多人协作、用分支策略（master/developer/feature/hotfix）协同开发上线；Git 的本质是建分支与合并分支，目标是代码一致性。
- AI 应用的不确定性使 Git 成为实验管理工具：每次尝试一个小版本，分支名区分方案，参数与提示词全程记录——台账、评估分数、分支三者对齐，评估-迭代循环才真正工程化。
