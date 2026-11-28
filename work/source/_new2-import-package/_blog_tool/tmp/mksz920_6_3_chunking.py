# -*- coding: utf-8 -*-
"""Two chunking failure modes (pure stdlib, Python 3.7). Simulated policy text.

Mode 1 - context tearing: a fixed-size splitter cuts one complete rule into
         pieces; no single chunk retains all three required facts
         (condition "入职满一年" + amount "5天" + subject "年假"), so the
         rule is unanswerable from any single chunk. Sentence-boundary
         chunking keeps the rule intact.
Mode 2 - topic mixing: stuffing all sentences into one chunk dilutes the
         relevant content; a hit chunk then carries 75% unrelated text.
Text is simulated sample data (declared); the checks are real logic.
"""
TEXT = (u"入职满一年可享5天带薪年假；"
        u"试用期员工不享受年假；"
        u"机房进出需安全权限；"
        u"报销需发票与主管审批。")

REQUIRED = [u"入职满一年", u"5天", u"年假"]   # facts needed to answer "能休几天带薪年假"


def fixed_chunks(text, size=10):
    return [text[i:i + size] for i in range(0, len(text), size)]


def sentence_chunks(text):
    return [s for s in text.split(u"；") if s]


def rule_intact(chunk):
    return all(k in chunk for k in REQUIRED)


if __name__ == "__main__":
    print("=== mode 1: context tearing (fixed size=10 vs sentence boundary) ===")
    for label, chunks in (("fixed-size", fixed_chunks(TEXT)), ("sentence  ", sentence_chunks(TEXT))):
        intact = [i for i, c in enumerate(chunks) if rule_intact(c)]
        print("[{}] {} chunks; chunks containing the full rule: {}".format(
            label, len(chunks), intact if intact else "NONE"))
        for i, c in enumerate(chunks[:6]):
            print("   chunk{}: {}".format(i, c))

    print()
    print("=== mode 2: topic mixing (one big chunk vs 4 sentence chunks) ===")
    mega = TEXT
    one_topic = u"机房进出需安全权限"
    print("mega chunk length={} chars; relevant part={}/{} chars ({:.0f}% pure)".format(
        len(mega), len(one_topic), len(mega), len(one_topic) / len(mega) * 100))
    sem = sentence_chunks(TEXT)
    hit = next(c for c in sem if u"安全权限" in c)
    print("sentence chunks: hit chunk = {!r} ; purity = 100%".format(hit))
