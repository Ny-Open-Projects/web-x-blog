import io
import json
import os

target = u"X:/学习/AI/done/1-resource/mksz952-Java大模型工程能力必修课，LangChain4j入门到实践/target"
files = sorted(os.listdir(target))
sevens = [f for f in files if f.startswith("7-")]
print("7-x articles:")
for f in sevens:
    print("  " + f)

state_path = u"D:/ai/video2text/output/progress/_state_mksz952.json"
with io.open(state_path, "r", encoding="utf-8") as f:
    state = json.load(f)

done = state.get("done", {})
seventeens = [k for k in done.keys() if "7_1" in k and "ch07" in k]
print("done ch07 7-1x keys:")
for k in sorted(seventeens):
    print("  " + k + " -> cjk=%s" % done[k].get("cjk"))
print("current:", state.get("current", {}).get("lesson_no"))
print("failed:", state.get("failed"))
