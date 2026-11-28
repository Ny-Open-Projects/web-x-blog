import io
import re

path = u"X:/学习/AI/done/1-resource/mksz952-Java大模型工程能力必修课，LangChain4j入门到实践/target/7-15-登记修改功能：查询工具、ID回传与save的更新语义.md"
with io.open(path, "r", encoding="utf-8") as f:
    text = f.read()
cjk = re.findall(u"[\u4e00-\u9fff]", text)
print("file ok, cjk=%d" % len(cjk))
