# -*- coding: utf-8 -*-
"""Reproduce Ragas metric arithmetic with stdlib (Python 3.7).

The LLM-judged steps (statement splitting, entailment verdicts) are replaced
by the verdicts given in the lesson examples (declared); the arithmetic that
turns verdicts into metric scores is REAL computation.

faithfulness / context_recall  : ratio of supported statements.
context_precision              : average-precision style weighted average.
Ordering demo: same multiset of verdicts, different rank order, same number
of hits - precision must rise as relevant chunks move to the front.
"""


def faithfulness(supported_flags):
    """ratio of statements inferable from the context."""
    return sum(supported_flags) / float(len(supported_flags))


def context_recall(inferable_flags):
    """ratio of ground-truth statements inferable from the context."""
    return sum(inferable_flags) / float(len(inferable_flags))


def context_precision(verdicts):
    """verdicts: list of 0/1 (can ground truth be derived from this chunk),
    in rank order. Weight at rank i = hits_so_far / i; final value divides
    the weighted sum by the NUMBER OF HITS (not the list length)."""
    weights = []
    hits = 0
    for i, v in enumerate(verdicts, 1):
        hits += v
        weights.append(hits / float(i))
    num_relevant = sum(verdicts)
    weighted = sum(w * v for w, v in zip(weights, verdicts))
    return weighted / num_relevant, weights


if __name__ == u"__main__":
    print("=== faithfulness (lesson example: 2 statements, 1 supported) ===")
    print("faithfulness = {:.2f}".format(faithfulness([1, 0])))
    print("=== context recall (lesson example: 'France in W-Europe, capital Paris') ===")
    print("statements inferable = [1, 0] -> recall = {:.2f}".format(context_recall([1, 0])))
    print("=== context precision (lesson example: top-3 verdicts [0,1,1]) ===")
    score, weights = context_precision([0, 1, 1])
    print("verdicts [0,1,1] -> weights = [{}, {}, {}] -> precision = {:.4f} (~0.58)".format(
        weights[0], weights[1], weights[2], score))
    print("=== ordering matters: same verdicts, different rank order ===")
    for v in ([0, 1, 1], [1, 0, 1], [1, 1, 0]):
        score, weights = context_precision(list(v))
        print("  verdicts {} -> weights {} -> precision = {:.4f}".format(v, weights, score))
