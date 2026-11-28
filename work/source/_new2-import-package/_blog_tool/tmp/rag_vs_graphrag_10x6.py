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
