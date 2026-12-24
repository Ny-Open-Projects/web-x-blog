import io
import re

path = u"X:/学习/AI/done/1-resource/mksz952-Java大模型工程能力必修课，LangChain4j入门到实践/target/5-8-法律咨询助手实战：系统提示词定角色，用户提示词上约束.md"
with io.open(path, "r", encoding="utf-8") as f:
    text = f.read()
cjk = re.findall(u"[\u4e00-\u9fff]", text)
print("file ok, cjk=%d" % len(cjk))
