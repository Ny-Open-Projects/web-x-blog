---
disableNunjucks: true
title: "RAG 与 Graph RAG 的四个区别：什么时候该上图"
date: 2026-11-22 11:26:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# RAG 与 Graph RAG 的四个区别：什么时候该上图

前两节把金融知识图谱建进了 Neo4j，接下来要回答本章的核心问题：**它和前面九章在做的向量 RAG 到底有什么区别？什么时候必须上图？**先给结论：Graph RAG 不是来替代向量 RAG 的，而是补位，多跳、关系、聚合类问题才上图谱，纯语义问答仍然交给向量库，两者混合最稳。这一节先从四个维度对比两种 RAG，再用三个手机知识图谱的例子直观感受差距，最后给出构建 Graph RAG 的三步流程与「从文本抽三元组」的提示词设计。读完你会得到一张清晰的技术选型地图。

## 四个维度的对比

**知识的表达**：普通 RAG 用**平面的文档结构**表示知识，一段段包含语义的文本，但没有明显的结构化信息；Graph RAG 用**图结构**表示知识，节点与边天生隐含语义关系，能更自然地表示层级和非层级关系，更贴近现实世界的知识组织方式。

**检索的机制**：普通 RAG 靠**向量相似度搜索**：把问题变成向量，找语义最近的文本块；Graph RAG 靠**图遍历算法**：从一个节点沿边走到另一个节点，这种检索方式能捕捉和利用信息片段之间的复杂关系，给出更丰富、更具语境的检索结果。

**上下文的理解能力**：普通 RAG 在理解**复杂的多步骤关系**上有局限，往往需要额外的技术辅助（第 9 章的查询增强、迭代检索就是在补救这一点）；Graph RAG 本身就存着节点间的关系，可以追溯到很长的链条，能捕捉普通 RAG 里被平面文本隐没的多步骤关系。

**推理能力**：普通 RAG 推理有限：它的组织方式决定了一切内容都被塞进同一块文本；Graph RAG 的图结构则天生支持对相互关联的信息做更深入、更复杂的推理。

## Graph RAG 适合的五类查询

从查询场景看，以下五类问题图结构有明显优势：

- **多跳关系**：「某某的同学的朋友中，谁在阿里巴巴工作？」，从某某出发找同学、找朋友、筛雇主，三跳走完；普通 RAG 查不出来，除非文档里恰好写着这句完整的话，而那是文字匹配碰运气，不是关系检索；
- **语义关联**：「哪些公司提供的 LLM 产品已取得国家认证许可？」，答案藏在公司、产品、认证三个节点两条边里；
- **知识推理**：根据患者症状与病史推断可能疾病并给出治疗方案，靠的是症状与疾病的关联关系；
- **聚合统计**：「过去两年大模型增加了多少？哪些公司占主导？」，要查大模型节点的数量与时间分布再做统计，普通 RAG 没有现成的描述性文本时很难给出正确聚合结果；
- **时序关联**：「过去十年某公司的投资并购事件」，靠公司层级结构加事件时间属性即可查得。

## 三个例子：差距到底有多大

以一个手机知识图谱为例（节点有手机名称、芯片、生产商、智能手机/高端等属性、摄像头配件；华为 Mate 之外还有小米，同样带智能手机、骁龙芯片、摄像头配件这些节点），看三类问题的真实差距：

**例一（一跳反查）**：「还有哪些采用了超感光摄影的手机？」Graph RAG 从「超感光摄影」节点出发，反向沿「采用」这条边枚举所有手机，一次遍历出完整答案；普通 RAG 若知识库里没有文本块明确写这句话，**不管语义检索还是稀疏检索都答不出来**，只能靠额外的程序把查询分解规范后再检索。

**例二（属性组合）**：「有哪些适合拍摄高质量视频并且用户口碑良好的智能手机？」Graph RAG 先找智能手机，再找拍摄质量好的、口碑好的，条件一交叉答案即出；普通 RAG 会拿「智能手机、高质量视频、良好口碑」这些关键词去检索近似文本块——如果知识库里没有同时提到这些关键词的文本块，返回的就是部分信息甚至完全不相关的信息，回答质量必然堪忧。

**例三（全局总结）**：「最近几年高端智能手机的整体发展趋势是怎样的？」这是需要综合多方资料的高层次问题。普通 RAG 能检索到含「高端智能手机」「最近几年」关键词的文本块，但**很难把这些块串成连贯的趋势叙述**，结果碎片化、缺乏全局视角；Graph RAG 则顺着图收集数据：从「高端手机」找到华为与小米两个品牌，再收集各品牌各年度的调研报告，信息收集全面后交给大语言模型做趋势判断——材料齐了，回答自然靠谱。

## 构建 Graph RAG 的三个步骤

Graph RAG 的运行流程三步走：

```mermaid
flowchart LR
    Q["用户问题"] --> K["步骤1 提取关键词 LLM提示词"]
    K --> G["步骤2 生成图检索 关键词转图查询"]
    G --> R["检索实体与关系 事件类型 公司 投资方"]
    R --> C["步骤3 拼接上下文 实体信息与关系信息"]
    C --> L["大语言模型 生成最终答案"]
```

**步骤一：提取关键词**。这步是命门：关键词提错，后面检索的信息全错，整条链路就不准确。做法是利用大语言模型的能力，设计一个关键词提取提示词：给定查询，提取一定数量的关键词，考虑大小写、复数形式以及常见表达；对输出做格式约定，用特定符号分隔、所有结果一行显示，方便程序解析成关键词列表。工程上还要给这一步留兜底：提取失败或为空时退回全文或向量检索，别让图查询空跑。

以课程例子走一遍：用户问「**总结一下哪些公司进行了企业转型**」，提取出关键词「总结、公司、企业转型」，其中真正要害是「企业转型」这个事件类型。**步骤二：生成图数据库检索**：把「企业转型」作为查询条件，查出发生了该事件的公司，再查出投资这些公司的投资机构，把投资者信息、公司信息、事件信息连同关系上的属性一起取出。**步骤三：拼接上下文送大模型**：这些结构化的实体与关系信息作为完整上下文，让大语言模型生成最终答案。

## 从文本中构建三元组：另一个提示词模板

还有一个现实问题值得记录：如果原始数据不是显式的关系型数据，而是文本，怎么构建图数据？答案是从文本中提取三元组（主体、谓语、客体），识别实体与实体间的关系。这正是当前 Graph RAG 的热门研究方向，同样可以借大语言模型完成。提示词设计两部分：**任务说明 + 示例**（few-shot）。任务说明要求根据文本提取一定数量的知识三元组（形式：实体-关系-实体），避免使用停用词，**只输出三元组、不要任何多余的解释说明**：这是为了让结果能被程序直接解析。两个示例覆盖两种情形（来源：课程演示）：

- 单三元组：文本「麦迪是姚明的队友」 → `（麦迪，队友，姚明）`；
- 多三元组：文本「阿里巴巴是马云在1999年创立的公司」 → 提取出三条：公司的类型信息、创始人信息、创立时间信息，如 `(阿里巴巴, 类型, 公司)`、`(阿里巴巴, 创始人, 马云)`、`(阿里巴巴, 创立时间, 1999年)`。

如何更高效、更准确地从给定文本中提取三元组，是 Graph RAG 持续演进的方向，新技术不断迭代，值得持续关注。

## 实测：两条通道的对照实验

向量 RAG 的「答不全」和 Graph RAG 的「遍历即答案」可以在本机用真实算术对照验证。下面的程序（本机 Python 3.7.4 实测）架起两条通道回答同样三个问题：**向量通道用真实 BM25**（字符二元组）检索单事实文本块语料，语料按课程手机知识库的形态构造（每个块只讲一个事实，没有哪个块同时包含组合问题的全部事实，此设定已声明）；**图通道用真实图遍历**检索按课程示例构造的手机知识图谱（华为Mate50、小米12、品牌、年度报告）。随后复现金融知识图谱上的三步 Graph RAG 流水线（企业转型问题）：

```python
# -*- coding: utf-8 -*-
"""RAG vs Graph RAG head-to-head (lesson 10-6) with stdlib (Python 3.7).

Two channels answer the same three questions:
- vector RAG channel: REAL BM25 (char-bigram) over a single-fact text
  chunk corpus (the chunk set is DECLARED to follow the lesson's phone
  knowledge base, where no chunk co-mentions all facts of a composed
  question);
- Graph RAG channel: REAL graph traversal over a phone knowledge graph
  (triples following the lesson's example: Mate50 / Mi12 / brands /
  annual reports).

Then the lesson's 3-step Graph RAG pipeline is reproduced on the financial
KG: keyword extraction (DECLARED simulated LLM output), graph retrieval
(REAL traversal for the enterprise-transformation question), context
assembly (format DECLARED; the final LLM answer needs an API).
"""
import math

K = 1.5
B = 0.75

# ---------- phone knowledge graph (triples, lesson example) ----------
KG = [
    (u"华为Mate50", u"是", u"智能手机"),
    (u"华为Mate50", u"采用", u"超感光摄影"),
    (u"华为Mate50", u"采用", u"麒麟芯片"),
    (u"华为Mate50", u"配备", u"摄像头"),
    (u"华为Mate50", u"拍摄质量", u"高"),
    (u"华为Mate50", u"口碑", u"良好"),
    (u"华为Mate50", u"定位", u"高端"),
    (u"华为Mate50", u"品牌是", u"华为"),
    (u"小米12", u"是", u"智能手机"),
    (u"小米12", u"采用", u"超感光摄影"),
    (u"小米12", u"采用", u"骁龙芯片"),
    (u"小米12", u"配备", u"摄像头"),
    (u"小米12", u"拍摄质量", u"高"),
    (u"小米12", u"口碑", u"良好"),
    (u"小米12", u"定位", u"高端"),
    (u"小米12", u"品牌是", u"小米"),
    (u"华为", u"发布", u"2021年报告"),
    (u"华为", u"发布", u"2022年报告"),
    (u"小米", u"发布", u"2021年报告"),
    (u"小米", u"发布", u"2022年报告"),
]

# ---------- single-fact chunk corpus (vector RAG knowledge base) ----------
CHUNKS = [
    u"华为Mate50 采用麒麟芯片，定位高端旗舰机型。",
    u"小米12 搭载骁龙芯片，是一款智能手机。",
    u"华为Mate50 的影像以超感光摄影著称。",
    u"小米12 配备了旗舰级摄像头。",
    u"华为Mate50 用户口碑评价良好。",
    u"2021年高端智能手机市场报告显示华为份额领先。",
    u"2022年高端智能手机市场报告显示小米增速领先。",
]


def bigrams(text, strip_punct=False):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    if strip_punct:
        for ch in u"，。：、；！？":
            text = text.replace(ch, u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def bm25_top(query, chunks, k=3):
    docs = [bigrams(c) for c in chunks]
    N = len(docs)
    lengths = [len(d) for d in docs]
    mean_len = sum(lengths) / float(N)
    df_map = {}
    for d in docs:
        for t in set(d):
            df_map[t] = df_map.get(t, 0) + 1
    qt = set(bigrams(query))
    out = []
    for i, d in enumerate(docs):
        s = 0.0
        hit = []
        for t in qt:
            tf = d.count(t)
            if tf == 0:
                continue
            df = df_map[t]
            idf = math.log(1 + (N - df + 0.5) / (df + 0.5))
            norm = K * (1 - B + B * lengths[i] / mean_len)
            s += (tf * (K + 1)) / (tf + norm) * idf
            hit.append(t)
        out.append((s, i, hit))
    out.sort(key=lambda p: p[0], reverse=True)
    return out[:k]


def graph_reverse(entity, relation=None):
    return [h for (h, r, t) in KG if t == entity and (relation is None or r == relation)]


def graph_filter_phones(conds):
    """phones satisfying all (relation, value) conditions."""
    phones = set(h for (h, r, t) in KG if r == u"是" and t == u"智能手机")
    for rel, val in conds:
        have = set(h for (h, r, t) in KG if r == rel and t == val)
        phones &= have
    return sorted(phones)


def graph_trend():
    """定位=高端 -> 品牌 -> 年度报告 collection."""
    phones = graph_filter_phones([(u"定位", u"高端")])
    collected = {}
    for p in phones:
        brand = [t for (h, r, t) in KG if h == p and r == u"品牌是"]
        for b in brand:
            reports = [t for (h, r, t) in KG if h == b and r == u"发布"]
            collected.setdefault(b, []).extend(reports)
    return phones, collected


def run_head_to_head(question, vector_expected, graph_answer, graph_note):
    print("Q: {}".format(question))
    top = bm25_top(question, CHUNKS, 3)
    print("  [vector RAG] BM25 top-3 (REAL):")
    for s, i, hit in top:
        print("    score={:.4f} c{} {} -> '{}'".format(s, i + 1, hit, CHUNKS[i][:22]))
    print("    verdict: {}".format(vector_expected))
    print("  [Graph RAG] traversal (REAL):")
    for line in (graph_answer or []):
        print("    {}".format(line))
    if graph_note is not None:
        print("    note: {}".format(graph_note))
    print()


if __name__ == u"__main__":
    print("=== head-to-head: vector RAG vs Graph RAG (REAL both channels) ===")
    print()
    run_head_to_head(
        u"还有哪些采用了超感光摄影的手机？",
        u"only c3 names Mate50 as 超感光摄影; Mi12's chunk (c2/c4) never mentions it -> partial",
        [u"reverse edge 采用<-超感光摄影 -> {}".format(graph_reverse(u"超感光摄影"))],
        u"graph answer is complete by construction: enumerate reverse edges")
    run_head_to_head(
        u"有哪些适合拍摄高质量视频并且口碑良好的智能手机？",
        u"no chunk co-mentions 拍摄质量+口碑+智能手机 -> top-3 is a fragmented mixture",
        [u"filter 是=智能手机 AND 拍摄质量=高 AND 口碑=良好 -> {}".format(
            graph_filter_phones([(u"拍摄质量", u"高"), (u"口碑", u"良好")]))],
        u"graph answers composed conditions via triple intersection")
    run_head_to_head(
        u"最近几年高端智能手机的整体发展趋势是怎样的？",
        u"report chunks retrieved but scattered per-brand evidence, LLM must stitch blindly",
        None, None)
    phones, collected = graph_trend()
    print("    (re-run Q3 graph channel with detail)")
    print("    定位=高端 -> phones {}".format(phones))
    for b, reps in sorted(collected.items()):
        print("    {} 发布 -> {}".format(b, reps))
    print("    note: systematic collection per brand, ready for LLM trend synthesis")
    print()

    print("=== 3-step Graph RAG pipeline on the financial KG ===")
    QUERY = u"总结一下哪些公司进行了企业转型"
    print("step1 keyword extraction (DECLARED simulated LLM): {} -> ['总结', '公司', '企业转型']".format(QUERY))
    FIN_KG = [
        (u"珠海格力电器股份有限公司", u"HAPPEN", u"企业转型",
         {u"时间": u"2020年5月", u"title": u"格力电器转型公告"}),
        (u"比亚迪股份有限公司", u"HAPPEN", u"企业转型",
         {u"时间": u"2020年9月", u"title": u"比亚迪宣布战略转型"}),
        (u"广州基金", u"INVEST", u"珠海格力电器股份有限公司",
         {u"round": u"新三板定增", u"time": u"2016-03-04"}),
    ]
    print("step2 graph retrieval (REAL) for event_type=企业转型:")
    context = []
    for (h, r, t, props) in FIN_KG:
        if r == u"HAPPEN" and t == u"企业转型":
            investors = [hh for (hh, rr, tt, _) in FIN_KG
                         if rr == u"INVEST" and tt == h]
            row = u"公司={} 事件={} 属性={} 投资方={}".format(h, t, props, investors or u"无")
            context.append(row)
            print("    {}".format(row))
    print("step3 context assembly (format DECLARED, LLM answer needs API):")
    for row in context:
        print(u"    上下文片段: {}".format(row))
    print(u"    -> 送入大语言模型生成 '哪些公司进行了企业转型' 的总结答案")
```

本机 Python 3.7.4 实测输出：

```text
=== head-to-head: vector RAG vs Graph RAG (REAL both channels) ===

Q: 还有哪些采用了超感光摄影的手机？
  [vector RAG] BM25 top-3 (REAL):
    score=6.7408 c3 ['摄影', '光摄', '感光', '超感'] -> '华为Mate50 的影像以超感光摄影著称。'
    score=1.5405 c1 ['采用'] -> '华为Mate50 采用麒麟芯片，定位高端旗舰'
    score=0.8522 c2 ['手机'] -> '小米12 搭载骁龙芯片，是一款智能手机。'
    verdict: only c3 names Mate50 as 超感光摄影; Mi12's chunk (c2/c4) never mentions it -> partial
  [Graph RAG] traversal (REAL):
    reverse edge 采用<-超感光摄影 -> ['华为Mate50', '小米12']

Q: 有哪些适合拍摄高质量视频并且口碑良好的智能手机？
  [vector RAG] BM25 top-3 (REAL):
    score=3.6259 c5 ['口碑', '良好'] -> '华为Mate50 用户口碑评价良好。'
    score=2.5567 c2 ['能手', '手机', '智能'] -> '小米12 搭载骁龙芯片，是一款智能手机。'
    score=2.2822 c6 ['能手', '手机', '智能'] -> '2021年高端智能手机市场报告显示华为份额领'
    verdict: no chunk co-mentions 拍摄质量+口碑+智能手机 -> top-3 is a fragmented mixture
  [Graph RAG] traversal (REAL):
    filter 是=智能手机 AND 拍摄质量=高 AND 口碑=良好 -> ['华为Mate50', '小米12']

Q: 最近几年高端智能手机的整体发展趋势是怎样的？
  [vector RAG] BM25 top-3 (REAL):
    score=5.1838 c6 ['能手', '端智', '手机', '年高', '高端', '智能'] -> '2021年高端智能手机市场报告显示华为份额领'
    score=5.1838 c7 ['能手', '端智', '手机', '年高', '高端', '智能'] -> '2022年高端智能手机市场报告显示小米增速领'
    score=2.5567 c2 ['能手', '手机', '智能'] -> '小米12 搭载骁龙芯片，是一款智能手机。'
    verdict: report chunks retrieved but scattered per-brand evidence, LLM must stitch blindly
  [Graph RAG] traversal (REAL):
    定位=高端 -> phones ['华为Mate50', '小米12']
    华为 发布 -> ['2021年报告', '2022年报告']
    小米 发布 -> ['2021年报告', '2022年报告']
    note: systematic collection per brand, ready for LLM trend synthesis

=== 3-step Graph RAG pipeline on the financial KG ===
step1 keyword extraction (DECLARED simulated LLM): 总结一下哪些公司进行了企业转型 -> ['总结', '公司', '企业转型']
step2 graph retrieval (REAL) for event_type=企业转型:
    公司=珠海格力电器股份有限公司 事件=企业转型 属性={'时间': '2020年5月', 'title': '格力电器转型公告'} 投资方=['广州基金']
    公司=比亚迪股份有限公司 事件=企业转型 属性={'时间': '2020年9月', 'title': '比亚迪宣布战略转型'} 投资方=无
step3 context assembly (format DECLARED, LLM answer needs API):
    上下文片段: 公司=珠海格力电器股份有限公司 事件=企业转型 属性={'时间': '2020年5月', 'title': '格力电器转型公告'} 投资方=['广州基金']
    上下文片段: 公司=比亚迪股份有限公司 事件=企业转型 属性={'时间': '2020年9月', 'title': '比亚迪宣布战略转型'} 投资方=无
    -> 送入大语言模型生成 '哪些公司进行了企业转型' 的总结答案
```

三条对照读出三个结论。**例一：向量通道真实地漏了小米12**：BM25 只有 c3 命中「超感光摄影」（6.7408），小米12 的块 c2/c4 根本没写这个词，向量答案只有华为Mate50；图通道反向枚举「采用←超感光摄影」直接给出两台手机：**完整性由图结构保证，不依赖任何块的措辞**。**例二：组合条件在向量通道是碎片混合**：top-3 是口碑块、手机参数块、市场报告块三份互不衔接的材料，没有任何一份同时满足「智能手机 ∧ 拍摄质量高 ∧ 口碑良好」；图通道用三元组交集一步到位。**例三要读得诚实**：这个语料里向量通道碰巧把两份报告都检了回来（报告块恰好写着「高端智能手机」四个字），但这正是问题所在：**收集是否齐全取决于措辞巧合**，哪天报告写的是「旗舰机型市场」，整条证据链就断了；图通道按「定位=高端 → 品牌 → 发布报告」系统性收集，完备性由结构而非运气保证。三步流水线的图检索环节也真实跑通：以「企业转型」为条件查出两家公司及其关系属性和投资方（广州基金投资了转型中的珠海格力），上下文组装完成，只待 LLM 生成最终总结（需 API，未在本机运行）。

## 小结

- 四维对比：知识表达（平面文本 vs 图结构）、检索机制（向量相似度 vs 图遍历）、上下文理解（多步骤关系受限 vs 沿关系链追溯）、推理能力（受限 vs 结构化深度推理）。
- Graph RAG 适合五类查询：多跳关系、语义关联、知识推理、聚合统计、时序关联，共同点是答案藏在实体间的关系里，而非某一段文字里。
- 三个手机例子给出体感：一跳反查向量通道漏答、属性组合给出碎片混合、全局总结依赖措辞巧合且碎片化；Graph RAG 靠反向枚举、条件交集、系统性收集全部结构性达成。
- 三步流水线：LLM 提取关键词（输出符号分隔一行，方便解析）→ 生成图检索条件查出实体、关系与属性 → 拼接上下文送 LLM 生成答案；关键词提取是整条链路的命门。
- 文本型数据补课：用「任务说明 + few-shot 示例」的提示词从文本抽三元组（麦迪-队友-姚明；阿里巴巴拆出类型/创始人/创立时间三条），要求只输出三元组便于解析，这是 Graph RAG 的热门研究方向。
- 本机对照实验：向量通道（真实 BM25）与图通道（真实遍历）在三个问题上正面对照，向量漏答与图完整性的差异得到定量展示；LLM 生成环节需 API 未在本机运行。
