# -*- coding: ascii -*-
import io, os

TARGET = ("X:/" + "\u5b66\u4e60" + "/AI/done/1-resource/mksz952-Java"
          + "\u5927\u6a21\u578b\u5de5\u7a0b\u80fd\u529b\u5fc5\u4fee\u8bfe\uff0c"
          + "LangChain4j" + "\u5165\u95e8\u5230\u5b9e\u8df5" + "/target")

prefix = sys_prefix = os.environ.get("COUNT_PREFIX", "3-1")
for fn in sorted(os.listdir(TARGET)):
    if not fn.startswith(prefix) or not fn.endswith(".md"):
        continue
    p = os.path.join(TARGET, fn)
    with io.open(p, "r", encoding="utf-8") as f:
        text = f.read()
    han = sum(1 for ch in text if "\u4e00" <= ch <= "\u9fff")
    print("%s | hanzi=%d | total_chars=%d" % (fn, han, len(text)))
