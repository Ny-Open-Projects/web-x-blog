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
