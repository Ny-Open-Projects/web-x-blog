import io
import re

path = u"X:/学习/AI/done/1-resource/mksz952-Java大模型工程能力必修课，LangChain4j入门到实践/target/7-13-记忆即工具：把会话历史作为Tool查给模型.md"
with io.open(path, "r", encoding="utf-8") as f:
    text = f.read()
cjk = re.findall(u"[\u4e00-\u9fff]", text)
print("file ok, cjk=%d" % len(cjk))
