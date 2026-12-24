# -*- coding: utf-8 -*-
"""Find where chunk_size 128 appears in chapter 7 materials."""
import io
import os

ROOT = u"X:/\u5b66\u4e60/AI/done/1-resource/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528"
CH07 = os.path.join(ROOT, u"audio", u"第7章 【企业员工智能问答助手-实现V1.0版】搭建制度问答baseline RAG")
CH07V = os.path.join(ROOT, u"vision", u"第7章 【企业员工智能问答助手-实现V1.0版】搭建制度问答baseline RAG")

for base in (CH07, CH07V):
    for fn in sorted(os.listdir(base)):
        if not fn.endswith(u".md"):
            continue
        p = os.path.join(base, fn)
        with io.open(p, u"r", encoding=u"utf-8", errors=u"replace") as f:
            for i, line in enumerate(f, 1):
                if u"128" in line or u"chunk" in line.lower() or u"分块" in line or u"切分" in line:
                    print("%s:%d: %s" % (fn[:24], i, line.strip()[:170]))
