# -*- coding: utf-8 -*-
"""Extract doc/code nodes for chapter 2 from mappings.json."""
import json

MJ = u"X:\\学习\\AI\\done\\1-resource\\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用\\graph_final\\mappings.json"
OUT = r"D:\ai\video2text\_blog_tool\tmp\mksz920_ch2_doc.txt"

with open(MJ, "r", encoding="utf-8") as f:
    data = json.load(f)

lines = []

def dump_node(node_id):
    lines.append("----- node: %s -----" % node_id)
    hits = []

    def walk(obj, path=""):
        if isinstance(obj, dict):
            for k, v in obj.items():
                p = path + "/" + str(k)
                if node_id in str(k) or (isinstance(v, str) and node_id == v):
                    hits.append((p, v))
                walk(v, p)
        elif isinstance(obj, list):
            for i, v in enumerate(obj):
                walk(v, path + "/%d" % i)

    walk(data)
    if not hits:
        lines.append("(no direct node found)")
    for p, v in hits[:20]:
        lines.append("PATH: " + p)
        if isinstance(v, str):
            lines.append("VALUE: " + v[:2000])
        else:
            lines.append("VALUE: " + json.dumps(v, ensure_ascii=False, indent=1)[:4000])
        lines.append("")

# also print top-level keys structure sample
lines.append("=== top-level type: %s, keys: %d ===" % (type(data).__name__, len(data)))
if isinstance(data, dict):
    ks = list(data.keys())
    lines.append("first keys: " + json.dumps(ks[:5], ensure_ascii=False))

dump_node(u"dg_第2章")
dump_node("cgr_unzip_target")

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))
print("written", OUT, len(lines), "lines")
