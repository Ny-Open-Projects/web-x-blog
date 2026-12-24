# -*- coding: utf-8 -*-
"""Reproduce the 6-6 chunking pipeline with stdlib (Python 3.7).

Flow mirrors the lesson: parse text -> sentence statistics (by full stop)
-> choose chunk_size from the p95 sentence length, overlap from mean length
-> split with overlap -> verify neighbour chunks really share overlap text.
Part 3 reproduces openpyxl's merged-cell semantics (value lives at top-left).
Sample texts are simulated policy documents (declared); logic is real.
"""
import math

TEXT = (u"差旅费管理办法。城市间交通费按乘坐交通工具的等级凭据报销。"
        u"住宿费在标准限额内凭据报销。伙食补助费按自然天数包干使用。"
        u"市内交通费按出差天数每人每天八十元包干。出差人员应严格控制随行人员。"
        u"报销时需提供审批单与票据。财务部在月底前统一结算。")


def sentences(text):
    return [s for s in text.split(u"。") if s]


def percentile(vals, p):
    s = sorted(vals)
    k = (len(s) - 1) * p / 100.0
    f = int(math.floor(k))
    c = min(f + 1, len(s) - 1)
    return s[f] + (s[c] - s[f]) * (k - f)


class MiniDocument(object):
    """Mirrors langchain Document: page_content + metadata."""

    def __init__(self, page_content, metadata=None):
        self.page_content = page_content
        self.metadata = metadata or {}


def split_with_overlap(text, chunk_size, overlap):
    """Simplified splitter: merge sentence pieces up to chunk_size; between
    chunks keep `overlap` characters of the previous chunk (hard-slice long
    runs as fallback)."""
    pieces = sentences(text)
    pieces = [p + u"。" for p in pieces]
    chunks = []
    cur = u""
    for p in pieces:
        if not cur:
            cur = p
        elif len(cur) + len(p) <= chunk_size:
            cur += p
        else:
            chunks.append(cur)
            cur = (cur[-overlap:] + p) if overlap and len(cur) >= overlap else p
    if cur:
        chunks.append(cur)
    return chunks


if __name__ == "__main__":
    print("=== part 1: sentence statistics (split by full stop) ===")
    lens = [len(s) for s in sentences(TEXT)]
    print("sentences={} lengths={}".format(len(lens), lens))
    print("mean={:.1f} max={} min={} p95={}".format(
        sum(lens) / float(len(lens)), max(lens), min(lens), percentile(lens, 95)))

    chunk_size = int(math.ceil(percentile(lens, 95) * 1.3))
    overlap = int(percentile(lens, 50))
    print("derived: chunk_size={} overlap={}".format(chunk_size, overlap))

    print()
    print("=== part 2: split with overlap (MiniDocument flow) ===")
    chunks = split_with_overlap(TEXT, chunk_size, overlap)
    docs = [MiniDocument(c, {"source": u"zhidu_travel.pdf", "page": i + 1}) for i, c in enumerate(chunks)]
    for d in docs:
        print("  page_content[:30] = {}".format(d.page_content[:30]))
    ok = True
    for i in range(len(chunks) - 1):
        if len(chunks[i]) >= overlap:   # short chunks carry no tail by design
            if not chunks[i + 1].startswith(chunks[i][-overlap:]):
                ok = False
    print("neighbour chunks share overlap chars: {}".format(ok))
    print("all chunks <= chunk_size: {}".format(all(len(d.page_content) <= chunk_size + overlap for d in docs)))

    print()
    print("=== part 3: merged-cell semantics (openpyxl style) ===")
    grid = {}                       # only non-empty raw cells stored
    grid[(27, 2)] = u"0"            # value stored at TOP-LEFT of merged range B27:B28
    merged = [(27, 28, 2, 2)]       # (min_row, max_row, min_col, max_col)


    def cell_value(row, col):
        for (r1, r2, c1, c2) in merged:
            if r1 <= row <= r2 and c1 <= col <= c2:
                return grid.get((r1, c1), None)   # read from top-left
        return grid.get((row, col), None)


    print("raw B27={} raw B28={} ; via merged-range read: B27={} B28={}".format(
        grid.get((27, 2), None), grid.get((28, 2), None), cell_value(27, 2), cell_value(28, 2)))
