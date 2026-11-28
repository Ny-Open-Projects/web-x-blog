# -*- coding: utf-8 -*-
"""Re-rank selection budget demo (stdlib, Python 3.7).

Shows WHY re-rank matters: picking top-N by embedding similarity can include
"similar but not relevant" chunks (the lesson's core pathology), while
picking top-N by cross-encoder relevance scores fixes the selection.
- sim scores: embedding retrieval similarity (given, bi-encoder view)
- rerank scores: SIMULATED cross-encoder outputs (declared) - a real run
  needs BGE-Reranker / Cohere rerank model (not runnable on this machine).
The selection arithmetic and token accounting are REAL.
"""
# (chunk, embedding similarity, cross-encoder score SIMULATED, relevant?)
CHUNKS = [
    (u"c1 年假五天，病假需医院证明", 0.82, 0.97, True),
    (u"c2 公司福利：生日发放礼品卡", 0.80, 0.12, False),
    (u"c3 旷工以0.5天为单位按三倍扣工资", 0.78, 0.95, True),
    (u"c4 考勤打卡，每日两次", 0.75, 0.90, True),
    (u"c5 工会活动：秋游报名通知", 0.60, 0.10, False),
    (u"c6 年假使用需提前三天申请", 0.55, 0.94, True),
]

QUERY = u"年假和旷工有什么规定？"
TOP_N = 3
CHARS_PER_TOKEN = 1.5  # rough accounting for demo (declared)


def pick_by(score_idx):
    ranked = sorted(CHUNKS, key=lambda c: c[score_idx], reverse=True)
    return ranked[:TOP_N]


def report(name, picked, score_idx, score_name):
    n_rel = sum(1 for c in picked if c[3])
    chars = sum(len(c[0]) for c in picked)
    wasted = sum(len(c[0]) for c in picked if not c[3])
    print("  {} top-{} -> {} relevant / {}".format(name, TOP_N, n_rel, TOP_N))
    for c in picked:
        print("    {} ({}={:.2f}, relevant={})".format(c[0], score_name, c[score_idx], c[3]))
    print("  context chars = {} (~{} tokens), wasted chars = {}".format(
        chars, int(chars / CHARS_PER_TOKEN), wasted))


if __name__ == u"__main__":
    print("query: '{}' | retrieved {} chunks, budget top-{}".format(QUERY, len(CHUNKS), TOP_N))
    print("=== selection A: by embedding similarity (bi-encoder view) ===")
    report("similarity", pick_by(1), 1, "sim")
    print("=== selection B: by re-rank score (cross-encoder, SIMULATED) ===")
    report("re-rank", pick_by(2), 2, "rerank")
    print()
    print("note: 'similar but not relevant' chunks (c2) slip into the")
    print("similarity-based selection; the cross-encoder scores them low.")
    print("Real re-rank scoring needs BGE-Reranker / Cohere rerank (not run here).")
