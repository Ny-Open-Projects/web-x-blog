# -*- coding: utf-8 -*-
import json, io

path = r"D:\ai\video2text\output\progress\_state_mksz737.json"
with io.open(path, "r", encoding="utf-8") as f:
    st = json.load(f)

done = st.get("done", {})
failed = st.get("failed", {})
total = st.get("total", 0)
print("done count:", len(done))
print("failed count:", len(failed))
print("total:", total)
latest = list(done.keys())[-3:]
for k in latest:
    v = done[k]
    print("RECENT:", v.get("file_name"), "cjk=", v.get("cjk"), "mermaid=", v.get("mermaid"), "code=", v.get("code_blocks"))
