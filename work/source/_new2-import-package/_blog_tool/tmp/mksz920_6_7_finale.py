# -*- coding: utf-8 -*-
"""Chapter-6 finale: one stdlib pipeline tying 6-2/6-3/6-5 together.

Two paths over the SAME simulated raw text (with page-header noise and a
line-wrapped sentence):
  path A: chunk directly (no cleaning)  -> noise lands in chunks AND the
          annual-leave rule stays torn (fails the GIGO integrity check)
  path B: clean first, then chunk       -> clean chunks, rule intact
Sample text is simulated (declared); cleaning/chunking/checks are real.
"""
NOISE_PREFIXES = (u"===", u"【")
REQUIRED = [u"入职满一年", u"5天", u"年假"]

RAW_LINES = [
    u"=== 第 1 页 ===",
    u"【企业员工手册 · 内部资料】",
    u"入职满一年可享5天带薪年",      # 规则句子被换行切断
    u"假。",
    u"报销需发票与主管审批。",
]


def clean(lines):
    """6-2/6-3 style cleaning: drop page furniture, rejoin wrapped lines."""
    kept = [ln for ln in lines if not ln.startswith(NOISE_PREFIXES)]
    return u"".join(kept)


def sentence_chunks(text):
    return [s + u"。" for s in text.split(u"。") if s]


def gigo_report(chunks):
    has_noise = any(any(ln.startswith(NOISE_PREFIXES) for ln in [c]) or u"===" in c or u"【" in c
                    for c in chunks)
    rule_ok = any(all(k in c for k in REQUIRED) for c in chunks)
    return has_noise, rule_ok


if __name__ == "__main__":
    # path A: chunk the RAW text directly (join lines but keep noise, no unwrap fix)
    raw_text = u"\n".join(RAW_LINES)
    chunks_a = sentence_chunks(raw_text)
    noise_a, ok_a = gigo_report(chunks_a)
    print("path A (chunk directly, no cleaning): {} chunks".format(len(chunks_a)))
    for c in chunks_a:
        print("   {!r}".format(c))
    print("   noise in chunks={} ; rule intact={} -> {}".format(noise_a, ok_a, "PASS" if (not noise_a and ok_a) else "FAIL"))

    print()
    # path B: clean first (6-3 self-check), then chunk
    text_b = clean(RAW_LINES)
    chunks_b = sentence_chunks(text_b)
    noise_b, ok_b = gigo_report(chunks_b)
    print("path B (clean first, then chunk): {} chunks".format(len(chunks_b)))
    for c in chunks_b:
        print("   {!r}".format(c))
    print("   noise in chunks={} ; rule intact={} -> {}".format(noise_b, ok_b, "PASS" if (not noise_b and ok_b) else "FAIL"))
