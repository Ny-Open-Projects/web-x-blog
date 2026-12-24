# -*- coding: utf-8 -*-
"""Self-RAG graph (lesson 9-19) reproduced with stdlib (Python 3.7).

Mini StateGraph engine: nodes, plain edges, conditional edges (route
function + mapping), entry point, compile() and run() - the control flow
is REAL. Retrieval is REAL BM25. The supportedness grade is a REAL
containment check (declared stand-in for the LLM grader). Document
relevance grades, usefulness grades and LLM texts (hypothetical doc,
rewrite, answer) are DECLARED scripted to mirror the lesson's two demos
plus one rewrite-path run.
"""
import math

K = 1.5
B = 0.75
END = "END"

CHUNKS = [
    u"事假规定：员工请事假需提前一天申请，事假期间工资停发，以半天为最小计算单位。",
    u"病假规定：病假需提供二级以上医院证明，病假期间工资按当地最低工资标准的80%发放。",
    u"婚假规定：符合法定结婚年龄的员工可享受三天婚假，需提前一周提交申请。",
    u"年假规定：工作满一年的员工每年享受五天带薪年假，需提前三天申请。",
    u"考勤管理：工作日实行打卡制度，每日打卡两次，迟到早退按旷工处理。",
    u"差旅标准：出差住宿一线城市限额五百元，伙食补助一百元，交通费用实报实销。",
]

SCENARIOS = {
    1: {
        "question": u"病假期间的工资怎么发放？",
        # doc grades per retrieve round (DECLARED scripted grader)
        "doc_grades": [[1, 0, 0], [1, 1, 1]],
        "q2doc": u"病假规定：病假需提供二级以上医院证明，病假期间工资按当地最低工资标准的80%发放。",
        "answers": [u"病假期间工资按当地最低工资标准的80%发放，病假需提供二级以上医院证明。"],
        "useful": [1],
    },
    2: {
        "question": u"公司的假期都有哪些？",
        "doc_grades": [[0, 0, 0], [0, 0, 0]],   # strict grader (declared)
        "q2doc": u"员工假期包括事假、病假、婚假、年假：事假需提前一天申请，病假需医院证明，婚假三天，年假每年五天。",
        "answers": [u"员工请事假需提前一天申请，事假期间工资停发，以半天为最小计算单位。"],
        "useful": [1],
    },
    3: {
        "question": u"考勤打卡制度是怎么规定的？",
        "doc_grades": [[1, 0, 0], [1, 0, 0], [1, 0, 0]],
        "q2doc": u"考勤管理规定：工作日实行打卡制度，每日打卡两次，迟到早退按旷工处理。",
        "rewrite": u"员工考勤打卡的具体规定：每日打卡几次，迟到早退如何处理？",
        "answers": [u"工作日实行打卡制度，每日打卡两次，迟到早退按旷工处理。",
                    u"考勤管理规定：工作日实行打卡制度，每日打卡两次，迟到早退按旷工处理。"],
        "useful": [0, 1],
    },
}


def bigrams(text, strip_punct=False):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    if strip_punct:
        for ch in u"，。：、；！？“”‘’":
            text = text.replace(ch, u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def rag_retrieve(q, k=3):
    docs = [bigrams(c) for c in CHUNKS]
    N = len(docs)
    lengths = [len(d) for d in docs]
    mean_len = sum(lengths) / float(N)
    df_map = {}
    for d in docs:
        for t in set(d):
            df_map[t] = df_map.get(t, 0) + 1
    qt = set(bigrams(q))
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
    top = out[:k]
    return [CHUNKS[i] for _, i, _ in top], u"\n".join(
        CHUNKS[i] for _, i, _ in top), top


def containment_ratio(answer, context):
    a_bg = set(bigrams(answer, strip_punct=True))
    c_bg = set(bigrams(context, strip_punct=True))
    if not a_bg:
        return 0.0
    return float(len(a_bg & c_bg)) / len(a_bg)


# ---------- mini StateGraph engine (REAL control flow) ----------

class StateGraph(object):
    def __init__(self, schema=None):
        self.nodes, self.edges, self.conds, self.entry = {}, {}, {}, None

    def add_node(self, name, fn):
        self.nodes[name] = fn

    def set_entry_point(self, name):
        self.entry = name

    def add_edge(self, a, b):
        self.edges[a] = b

    def add_conditional_edges(self, a, fn, mapping):
        self.conds[a] = (fn, mapping)

    def compile(self):
        return App(self)


class App(object):
    def __init__(self, g):
        self.g = g

    def run(self, state, max_steps=40):
        node = self.g.entry
        step = 0
        while node != END and step < max_steps:
            print("---{}---".format(node))
            state = self.g.nodes[node](state)
            if node in self.g.conds:
                fn, mapping = self.g.conds[node]
                decision = fn(state)
                print("   decision -> {}".format(decision))
                node = mapping[decision]
            else:
                node = self.g.edges[node]
            step += 1
        return state


# ---------- nodes (state dict mirrors the course "keys") ----------

def retrieve(state):
    state = dict(state)
    q = state.get("context_query") or state["question"]
    docs, context, top = rag_retrieve(q, 3)
    state["documents"] = docs
    state["context"] = context
    state["_ret_round"] = state.get("_ret_round", 0) + 1
    scores = ", ".join("{:.2f}".format(s) for s, _, _ in top)
    print("   query='{}' scores=[{}]".format(q[:22], scores))
    return state


def grade_documents(state):
    state = dict(state)
    cfg = state["_cfg"]
    grades = cfg["doc_grades"][state["_ret_round"] - 1]  # DECLARED
    kept = [d for d, g in zip(state["documents"], grades) if g]
    state["documents"] = kept
    state["retrieve_enhance"] = 0 if len(kept) == len(grades) else 1
    print("   kept {}/{} docs, enhance_needed={}".format(
        len(kept), len(grades), state["retrieve_enhance"]))
    return state


def decide_to_generate(state):
    # REAL rule: enhance only if needed and query2doc budget not used
    if state["retrieve_enhance"] and state["query2doc_count"] < 1:
        return "transform_query2doc"
    return "generate"


def transform_query2doc(state):
    state = dict(state)
    state["context_query"] = state["_cfg"]["q2doc"]   # DECLARED simulated LLM
    state["query2doc_count"] = state.get("query2doc_count", 0) + 1
    print("   query2doc_count={}".format(state["query2doc_count"]))
    return state


def transform_query_rewrite(state):
    state = dict(state)
    state["context_query"] = state["_cfg"]["rewrite"]  # DECLARED simulated LLM
    state["rewrite_count"] = state.get("rewrite_count", 0) + 1
    print("   rewrite_count={}".format(state["rewrite_count"]))
    return state


def generate(state):
    state = dict(state)
    cfg = state["_cfg"]
    gi = state.get("_gen_round", 0)
    state["generation"] = cfg["answers"][gi]           # DECLARED simulated LLM
    state["_gen_round"] = gi + 1
    print("   answer: {}...".format(state["generation"][:30]))
    return state


def grade_generation_v_documents_and_question(state):
    # supportedness: REAL containment stand-in for the LLM grader
    ratio = containment_ratio(state["generation"], state["context"])
    print("   supportedness ratio={:.3f}".format(ratio))
    if ratio < 0.9:
        return "not supported"
    gi = state.get("_gen_round", 1) - 1
    if state["_cfg"]["useful"][gi]:                    # DECLARED
        return "useful"
    if state.get("rewrite_count", 0) < 1:              # REAL budget rule
        return "not useful"
    return "end"


# ---------- build the graph exactly like the lesson ----------

def build_app():
    workflow = StateGraph()
    workflow.add_node("retrieve", retrieve)
    workflow.add_node("grade_documents", grade_documents)
    workflow.add_node("transform_query2doc", transform_query2doc)
    workflow.add_node("transform_query_rewrite", transform_query_rewrite)
    workflow.add_node("generate", generate)
    workflow.set_entry_point("retrieve")
    workflow.add_edge("retrieve", "grade_documents")
    workflow.add_conditional_edges("grade_documents", decide_to_generate, {
        "transform_query2doc": "transform_query2doc",
        "generate": "generate",
    })
    workflow.add_edge("transform_query2doc", "retrieve")
    workflow.add_conditional_edges(
        "generate", grade_generation_v_documents_and_question, {
            "not supported": END,
            "useful": END,
            "end": END,
            "not useful": "transform_query_rewrite",
        })
    workflow.add_edge("transform_query_rewrite", "retrieve")
    return workflow.compile()


if __name__ == u"__main__":
    app = build_app()
    for sid in (1, 2, 3):
        cfg = SCENARIOS[sid]
        print("=" * 24 + " scenario {} ".format(sid) + "=" * 24)
        print("question: {}".format(cfg["question"]))
        state = {"question": cfg["question"], "context_query": None,
                 "query2doc_count": 0, "rewrite_count": 0,
                 "retrieve_enhance": 0, "_cfg": cfg,
                 "_ret_round": 0, "_gen_round": 0}
        final = app.run(state)
        print("FINAL generation: {}".format(final.get("generation")))
        print("counts: query2doc={} rewrite={}".format(
            final.get("query2doc_count"), final.get("rewrite_count")))
        print()
