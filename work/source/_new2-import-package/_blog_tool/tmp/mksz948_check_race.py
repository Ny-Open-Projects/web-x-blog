# -*- coding: utf-8 -*-
"""List target dir 9-7/9-8/9-9 entries with mtimes; print state file summary."""
import io, json, os, time

BASE = u"X:\\学习\\AI\\done\\1-resource\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\target"
STATE = u"D:\\ai\\video2text\\output\\progress\\_state_mksz948.json"

def asciify(s):
    return s.encode("unicode_escape").decode("ascii")

for e in sorted(os.listdir(BASE)):
    if e.startswith((u"9-7", u"9-8", u"9-9")):
        p = os.path.join(BASE, e)
        mt = time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(os.path.getmtime(p)))
        sz = os.path.getsize(p)
        print("FILE mtime=%s size=%d name=%s" % (mt, sz, asciify(e)))

with io.open(STATE, "r", encoding="utf-8") as f:
    st = json.load(f)
print("CURRENT:", st.get("current"))
for k in ("lesson_ch09_9_7_SpringAI_集成sdtio与SSE类型MCP_网盘分享wpfx_org_cn_",
          "lesson_ch09_9_8_使用SpringAI开发第一个MCP工具_网盘分享wpfx_org_cn_",
          "lesson_ch09_9_9_大模型的MCP工具自动编排能力_网盘分享wpfx_org_cn_"):
    d = st.get("done", {}).get(k)
    if d:
        print("DONE-ENTRY file=%s cjk=%s at=%s" % (asciify(d.get("file_name", "")), d.get("cjk"), d.get("finished_at")))
    else:
        print("DONE-ENTRY none for %s" % asciify(k[-40:]))
