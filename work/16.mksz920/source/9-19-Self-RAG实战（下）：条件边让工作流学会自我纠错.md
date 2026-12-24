# Self-RAG 实战（下）：条件边让工作流学会自我纠错

上篇（9-18）把 Self-RAG 的四个执行节点和三个评估链备齐了，但节点还只是散落的零件——流程图上那些"判别不相关就走 query2doc、答案无用就改写重试"的分叉，要靠**判别节点**和**条件边**才能变成会自己纠错的程序。这一篇补完下半场：设计 `grade_documents` 与 `grade_answer` 两个判别节点，用 `add_conditional_edges` 把判别结果接成路由，`compile()` 编译出可执行的应用，跑通两个课程演示。先把上篇那两张全景图落到"接线图"上：

```mermaid
flowchart TD
    R["retrieve 检索"] --> GD["grade_documents 逐文档判相关性"]
    GD -->|"decide_to_generate: 需增强且未超预算"| Q2D["transform_query2doc"]
    GD -->|"无需增强 或 预算已用尽"| G["generate 生成"]
    Q2D --> R
    G --> GA["grade_answer 先支持度 后有用性"]
    GA -->|"useful"| E1["END"]
    GA -->|"not supported"| E2["END"]
    GA -->|"预算用尽 end"| E3["END"]
    GA -->|"not useful"| RW["transform_query_rewrite"]
    RW --> R
```

接线图的要害是三条**指向 END 的出口**和一条**指回 retrieve 的回流**：判别结果不同，流程要么安全终止，要么绕回上游重试——这就是 Self-RAG"自我把关"的全部机制。

## 判别节点：输出为路由而生

判别节点的输出与执行节点不同：它返回的不是文档或答案，而是**判别结论本身**——"相关的/需要增强"、"useful / not useful / not supported"。这些结论正是条件边做路由决策的输入，所以判别节点输出什么，要看下游路由函数需要什么。

### grade_documents：逐文档过筛，标记是否需要增强

这个节点遍历检索到的**每一个文档**，用上篇建好的文档相关性评估链逐一判别——输入是问题与该文档的内容，输出 `Yes`/`No`。`Yes` 的文档放进新的文档列表保留，`No` 的被过滤掉，同时把"需要增强"的标记打开。以下代码按课程讲解整理（来源：课程 Notebook）：

```python
def grade_documents(state):
    print("---grade_documents---")
    state_dict = state["keys"]
    question = state_dict["question"]
    documents = state_dict["documents"]
    query2doc_count = state_dict.get("query2doc_count", 0)
    rewrite_count = state_dict.get("rewrite_count", 0)

    filtered_docs = []
    retrieve_enhance = "no"
    for doc in documents:
        score = context_grade_chain.invoke(
            {"question": question, "context": doc.page_content})
        if "yes" in score.lower():
            filtered_docs.append(doc)          # 相关文档保留
        else:
            retrieve_enhance = "yes"           # 有文档被过滤，标记需要增强

    context = "\n".join(d.page_content for d in filtered_docs)
    return {"keys": {"context": context,
                     "question": question,
                     "documents": filtered_docs,
                     "retrieve_enhance": retrieve_enhance,
                     "query2doc_count": query2doc_count,
                     "rewrite_count": rewrite_count}}
```

输出做了两件事：把保留的相关文档拼成新的 `context` 传给下游，以及最重要的——把"需不需要增强"这个评估结果放进状态，供条件边决策；其余信息照例透传。

### decide_to_generate：增强之前先查预算

文档判别结果需要增强时，并不直接进入 query2doc——先查它的执行次数（上篇埋的防死循环计数器在这里兑现）。课程把预算设为**只允许做一次** query2doc：

```python
def decide_to_generate(state):
    state_dict = state["keys"]
    retrieve_enhance = state_dict.get("retrieve_enhance", "no")
    query2doc_count = state_dict.get("query2doc_count", 0)

    if retrieve_enhance == "yes":
        if query2doc_count < 1:            # 预算未用，允许一次增强尝试
            print("---DECISION: TRANSFORM QUERY TO DOC---")
            return "transform_query2doc"
        print("---DECISION: BUDGET USED, FORCE GENERATE---")
    return "generate"                      # 无需增强或预算用尽：直接生成
```

### grade_answer：先支持度，后有用性，四个出口

答案判别节点把两条评估链按**固定顺序**串起来：先评**支持度**（答案能否在上下文里找到事实支持），支持度不过直接输出 `not supported`——不要一条没依据的答案；通过了再评**有用性**（答案能否解决用户的问题），有用就 `useful` 收工；无用则看改写预算，预算未用走 `not useful` 进入改写补救，用尽则 `end`。以下按课程讲解整理：

```python
def grade_generation_v_documents_and_question(state):
    state_dict = state["keys"]
    generation = state_dict["generation"]
    context = state_dict["context"]
    rewrite_count = state_dict.get("rewrite_count", 0)

    # 第一步：支持度——答案能否由上下文事实支持
    score = answer_supported_chain.invoke(
        {"generation": generation, "context": context})
    if "yes" in score.lower():
        # 第二步：有用性——答案能否解决用户问题
        score = answer_useful_chain.invoke(
            {"generation": generation, "question": question})
        if "yes" in score.lower():
            return "useful"
        if rewrite_count < 1:              # 改写预算：只允许一次
            return "not useful"
        return "end"
    return "not supported"                 # 无事实支持：直接结束
```

## 用边把节点串成图

节点函数只是函数，把它们注册进 `StateGraph`、用边连接、编译成应用，才是一张能跑的图。课程的工作流构建代码如下（来源：课程 Notebook 演示）：

```python
workflow = StateGraph(GraphState)
workflow.add_node("retrieve", retrieve)
workflow.add_node("grade_documents", grade_documents)
workflow.add_node("transform_query2doc", transform_query2doc)
workflow.add_node("transform_query_rewrite", transform_query_rewrite)
workflow.add_node("generate", generate)
workflow.set_entry_point("retrieve")                     # 检索节点作为入口
workflow.add_edge("retrieve", "grade_documents")         # 普通边：检索后必判别

# 条件边一：文档判别结果决定走向
workflow.add_conditional_edges("grade_documents", decide_to_generate, {
    "transform_query2doc": "transform_query2doc",
    "generate": "generate",
})
workflow.add_edge("transform_query2doc", "retrieve")     # 假设文档回炉重检索

# 条件边二：答案判别的四个结果，三个指向 END
workflow.add_conditional_edges(
    "generate", grade_generation_v_documents_and_question, {
        "not supported": END,
        "useful": END,
        "end": END,
        "not useful": "transform_query_rewrite",
    })
workflow.add_edge("transform_query_rewrite", "retrieve") # 改写后回炉重检索

app = workflow.compile()                                 # 编译成可执行应用
```

条件边的构造分三要素：**挂在哪个节点上**（如 `grade_documents`）、**路由函数**（读取节点输出做决策，如 `decide_to_generate`）、**映射表**（决策结果到下一节点的对应关系）。普通边则无条件连接——检索完必然判别，假设文档和改写问题生成后必然回炉重检索。入口用 `set_entry_point` 设为检索节点，END 是框架自带的终点。编译后的 `app` 用 `app.stream(inputs)` 执行，流式打印每一步经过的节点，整个过程对使用者透明。

## 课程实测：两个问题的执行轨迹

**演示一**：输入问题封装成 `keys` 后执行——检索并逐文档判别，**两个不相关、一个相关** → 进入 query2doc 生成假设性文档 → 再次检索、再次判别（此时已有两个相关文档）→ 进入生成 → 答案判别为有用 → 流程结束。整条轨迹包含**一次 query2doc、两次检索、两次文档相关性判断、一次答案相关性判断**。最后从最终状态输出的 `keys` 里取出 `generation`，就是 Self-RAG 流程给出的答案。

**演示二**：另一个问题——判别后同样进入 query2doc、再次检索，但这一次**三个文档都被判为不相关**；此时 query2doc 次数已达预算，流程**强制进入生成**。生成的答案经答案判别仍被评为有用——取出来看，这个答案对问题确实有用、提供了有价值的信息。这条轨迹验证了阈值机制的价值：判别器可能持续挑剔，但流程必须能终止，且终止时的产出依然可以交付。

> 注意：以上 LangChain/LangGraph 代码与演示依赖 langgraph 库与大模型 API 环境，本机不具备，未在本机验证。图的控制流与路由规则可完整复现，见下节。

## 实测：图引擎、条件边与三条轨迹复现

下面的程序（本机 Python 3.7.4 实测）用 stdlib 实现一个迷你 `StateGraph`——`add_node / add_edge / add_conditional_edges(路由函数, 映射) / set_entry_point / compile / run` 的控制流全部**真实执行**，接线与课程代码逐条对应；检索用**真实 BM25**；支持度判别用真实的"答案二元组在上下文中的包含率"作 LLM 评分员替身（阈值 0.9，已声明）；文档相关性、有用性判别与假设文档、改写、答案文本**声明为脚本化模拟**，按课程两个演示的形状设定，并外加一条改写分支的轨迹：

```python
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
        for t in qt:
            tf = d.count(t)
            if tf == 0:
                continue
            df = df_map[t]
            idf = math.log(1 + (N - df + 0.5) / (df + 0.5))
            norm = K * (1 - B + B * lengths[i] / mean_len)
            s += (tf * (K + 1)) / (tf + norm) * idf
        out.append((s, i))
    out.sort(key=lambda p: p[0], reverse=True)
    top = out[:k]
    return [CHUNKS[i] for _, i in top], u"\n".join(
        CHUNKS[i] for _, i in top), top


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
```

本机 Python 3.7.4 实测输出：

```text
======================== scenario 1 ========================
question: 病假期间的工资怎么发放？
---retrieve---
   query='病假期间的工资怎么发放？' scores=[7.23, 2.99, 0.00]
---grade_documents---
   kept 1/3 docs, enhance_needed=1
   decision -> transform_query2doc
---transform_query2doc---
   query2doc_count=1
---retrieve---
   query='病假规定：病假需提供二级以上医院证明，病假期' scores=[47.69, 6.70, 1.85]
---grade_documents---
   kept 3/3 docs, enhance_needed=0
   decision -> generate
---generate---
   answer: 病假期间工资按当地最低工资标准的80%发放，病假需提供二级以...
   supportedness ratio=0.968
   decision -> useful
FINAL generation: 病假期间工资按当地最低工资标准的80%发放，病假需提供二级以上医院证明。
counts: query2doc=1 rewrite=0

======================== scenario 2 ========================
question: 公司的假期都有哪些？
---retrieve---
   query='公司的假期都有哪些？' scores=[1.00, 0.96, 0.00]
---grade_documents---
   kept 0/3 docs, enhance_needed=1
   decision -> transform_query2doc
---transform_query2doc---
   query2doc_count=1
---retrieve---
   query='员工假期包括事假、病假、婚假、年假：事假需提' scores=[11.99, 11.94, 10.30]
---grade_documents---
   kept 0/3 docs, enhance_needed=1
   decision -> generate
---generate---
   answer: 员工请事假需提前一天申请，事假期间工资停发，以半天为最小计算...
   supportedness ratio=1.000
   decision -> useful
FINAL generation: 员工请事假需提前一天申请，事假期间工资停发，以半天为最小计算单位。
counts: query2doc=1 rewrite=0

======================== scenario 3 ========================
question: 考勤打卡制度是怎么规定的？
---retrieve---
   query='考勤打卡制度是怎么规定的？' scores=[7.12, 0.46, 0.45]
---grade_documents---
   kept 1/3 docs, enhance_needed=1
   decision -> transform_query2doc
---transform_query2doc---
   query2doc_count=1
---retrieve---
   query='考勤管理规定：工作日实行打卡制度，每日打卡两' scores=[46.40, 3.08, 0.90]
---grade_documents---
   kept 1/3 docs, enhance_needed=1
   decision -> generate
---generate---
   answer: 工作日实行打卡制度，每日打卡两次，迟到早退按旷工处理。...
   supportedness ratio=1.000
   decision -> not useful
---transform_query_rewrite---
   rewrite_count=1
---retrieve---
   query='员工考勤打卡的具体规定：每日打卡几次，迟到早' scores=[16.80, 1.65, 1.61]
---grade_documents---
   kept 1/3 docs, enhance_needed=1
   decision -> generate
---generate---
   answer: 考勤管理规定：工作日实行打卡制度，每日打卡两次，迟到早退按旷...
   supportedness ratio=0.964
   decision -> useful
FINAL generation: 考勤管理规定：工作日实行打卡制度，每日打卡两次，迟到早退按旷工处理。
counts: query2doc=1 rewrite=1
```

三条轨迹把课程两个演示和条件边机制都过了一遍。**场景 1 复现演示一的完整补救路径**：裸查询只有 1 篇强相关（7.23），判别后 1/3 保留、标记需增强；一次 query2doc 后同一问题分数跃至 47.69，3/3 保留，无需增强直通生成；支持度替身给出 0.968（≥0.9），判 `useful` 终止——轨迹结构与课程"一次 query2doc、两次检索、两次文档判别、一次答案判别"完全一致。**场景 2 复现演示二的阈值强制**：严格判别器（声明模拟）两轮都把文档全部过滤，第二轮预算已用尽，路由不再回 query2doc 而是强制生成——流程没有死循环，且强制生成的答案支持度实测 1.000，仍然可交付，正是课程"次数已达，直接进入生成，答案依然有用"的验证。**场景 3 补验了改写分支**：第一轮强制生成的答案被评 `not useful`，路由进入改写节点（rewrite_count 0→1），改写后的查询重新检索、再次生成，答案支持度 0.964、判 `useful` 终止——`not useful → transform_query_rewrite → retrieve` 这条回流边真实走通。

## 小结

- 判别节点的输出为路由而生：`grade_documents` 逐文档过筛并输出"需不需要增强"，`grade_answer` 先支持度后有用性，产出 `useful / not useful / not supported / end` 四种结论。
- 预算规则在两处路由函数里兑现：需增强但 `query2doc_count >= 1` 时强制生成；答案无用但改写预算用尽时直接 `end`——判别器可以持续挑剔，流程必须能终止。
- 图的构建五步：`add_node` 注册五个节点 → `set_entry_point("retrieve")` 设入口 → `add_edge` 连普通边（检索→判别、两个增强节点→检索）→ `add_conditional_edges` 挂两个路由（路由函数 + 结果映射）→ `compile()` 编译成 app，用 `app.stream` 流式观察每步节点。
- 三条 END 出口各有含义：`useful` 是成功交付，`not supported` 是宁缺毋滥（答案无事实支持直接结束），预算用尽的 `end` 是止损终止；唯一的回流出口 `not useful` 指向改写补救。
- 实测复现：迷你 StateGraph 引擎控制流真实执行，三条轨迹（完整补救、阈值强制、改写回流）全部走通，支持度替身判别给出 0.968/1.000/1.000/0.964 的真实包含率；LLM 判别与生成需 API 环境未本机验证。
- 迁移提示：把这套 Self-RAG 应用到其他领域时，三个判别器的提示词需要重新调优——提示词是引导大语言模型最重要的手段。
