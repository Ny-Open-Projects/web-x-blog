# -*- coding: utf-8 -*-
import io, sys

path = r"X:\学习\AI\done\1\mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]\code\unzip-target\00 其他资料\提示词工程-笔记.md"

raw = open(path, "rb").read()
print("bytes", len(raw))
for enc in ("utf-8", "gb18030", "utf-16"):
    try:
        txt = raw.decode(enc)
        ok = True
    except Exception as e:
        print(enc, "FAIL", repr(e)[:60])
        continue
    kws = [u"SWOT", u"费曼", u"百晓", u"五年级", u"黑天鹅", u"学习法"]
    found = dict((k, txt.count(k)) for k in kws)
    print(enc, "decoded ok, counts:", [ (k.encode('unicode_escape').decode(), v) for k, v in found.items() ])
    # print table of contents (first heading lines)
    if enc == "utf-8":
        lines = txt.splitlines()
        for i, ln in enumerate(lines):
            if ln.startswith("#"):
                print("H", i + 1, ln[:80].encode("unicode_escape").decode()[:120])
