# -*- coding: utf-8 -*-
"""Chunking algorithms reproduced with stdlib (Python 3.7).

Part 1: simplified recursive character splitting (mirrors
        RecursiveCharacterTextSplitter): separators from coarse to fine,
        recurse into oversized pieces, hard-slice as last resort.
Part 2: chunk_overlap effect: sliding-window slicing with overlap so that
        neighbouring chunks share the boundary text.
Part 3: percentile-threshold semantic chunking: adjacent-window similarity
        values are SIMULATED (declared); the percentile cutoff logic is real.
Sample texts are simulated policy documents.
"""
import math

TEXT = (u"【年假制度】入职满一年可享5天带薪年假。入职满十年可享10天。\n\n"
        u"【报销制度】报销需提供发票与主管审批。月底前提交财务部。\n\n"
        u"【机房管理】机房进出需安全权限。外来人员需登记陪同。")


def recursive_split(text, separators, chunk_size):
    """Recursive split: try each separator from coarse to fine; merge pieces
    into chunks <= chunk_size; recurse into oversized chunks; hard-slice last."""
    if len(text) <= chunk_size:
        return [text]
    for i, sep in enumerate(separators):
        if sep in text:
            pieces = [p for p in text.split(sep) if p]
            chunks, buf = [], u""
            for p in pieces:
                cand = (buf + p) if buf else p
                if len(cand) <= chunk_size:
                    buf = cand
                else:
                    if buf:
                        chunks.append(buf)
                    buf = p
            if buf:
                chunks.append(buf)
            finer = separators[i + 1:]
            result = []
            for c in chunks:
                if len(c) > chunk_size and finer:
                    result.extend(recursive_split(c, finer, chunk_size))
                else:
                    result.append(c)
            return result
    return [text[i:i + chunk_size] for i in range(0, len(text), chunk_size)]


def sliding_chunks(text, size, overlap):
    """Fixed-size chunks with overlap: neighbours share `overlap` characters."""
    step = size - overlap
    out = []
    i = 0
    while i < len(text):
        chunk = text[i:i + size]
        out.append(chunk)
        if i + size >= len(text):
            break
        i += step
    return out


def percentile(vals, p):
    """Linear-interpolation percentile (numpy style), stdlib 3.7 safe."""
    s = sorted(vals)
    if len(s) == 1:
        return s[0]
    k = (len(s) - 1) * p / 100.0
    f = int(math.floor(k))
    c = min(f + 1, len(s) - 1)
    return s[f] + (s[c] - s[f]) * (k - f)


if __name__ == "__main__":
    print("=== part 1: recursive split (chunk_size=30) ===")
    seps = [u"\n\n", u"。", u"，", u""]
    for c in recursive_split(TEXT, seps, 30):
        print("  len={:2d}  {}".format(len(c), c.replace(u"\n", u"/")))

    print()
    print("=== part 2: overlap=6 (size=20) — shared boundary text shown with <> ===")
    chunks = sliding_chunks(TEXT.replace(u"\n\n", u""), 20, 6)
    for i, c in enumerate(chunks):
        if i:
            shared = u"".join(x for x, y in zip(chunks[i - 1][-6:], c[:6]) if x == y)
            print("  shared with prev: <{}>".format(shared))
        print("  chunk{}: {}".format(i, c))

    print()
    print("=== part 3: semantic chunking, percentile threshold (SIMULATED distances) ===")
    sentences = [u"年假a", u"年假b", u"年假c", u"报销a", u"报销b", u"报销c",
                 u"机房a", u"机房b", u"机房c", u"考勤a", u"考勤b", u"考勤c"]
    dists = [0.10, 0.12, 0.60, 0.11, 0.09, 0.58, 0.12, 0.10, 0.61, 0.08, 0.11]
    print("adjacent-window distances (simulated): {}".format(dists))
    for p in (75, 95):
        thr = percentile(dists, p)
        groups = [[sentences[0]]]
        for j, d in enumerate(dists):
            if d > thr:
                groups.append([sentences[j + 1]])
            else:
                groups[-1].append(sentences[j + 1])
        print("p{} -> threshold={:.3f} -> {} chunks: {}".format(
            p, thr, len(groups), " | ".join("+".join(g) for g in groups)))
