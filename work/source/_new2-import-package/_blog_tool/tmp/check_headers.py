# -*- coding: ascii -*-
import io, os

TARGET = ("X:/" + "\u5b66\u4e60" + "/AI/done/1-resource/mksz952-Java"
          + "\u5927\u6a21\u578b\u5de5\u7a0b\u80fd\u529b\u5fc5\u4fee\u8bfe\uff0c"
          + "LangChain4j" + "\u5165\u95e8\u5230\u5b9e\u8df5" + "/target")

prefix = os.environ.get("COUNT_PREFIX", "5-3")
for fn in sorted(os.listdir(TARGET)):
    if not fn.startswith(prefix) or not fn.endswith(".md"):
        continue
    p = os.path.join(TARGET, fn)
    with io.open(p, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()
    print("FILE: " + fn)
    for ln in lines:
        if ln.startswith("#"):
            print("  " + ln)
