# -*- coding: utf-8 -*-
import io
import unicodedata

path = r"X:\学习\AI\done\1-resource\mksz1009 - AI 时代首选数据库--PostgreSQL 入门到进阶实战\target\4-1-PostgreSQL-SQL基础语法-建表与数据类型.md"
s = io.open(path, encoding="utf-8").read()
s = s.replace("## 四、时间类型：now()、时区与精度转换", "## 五、时间类型：now()、时区与精度转换")
io.open(path, "w", encoding="utf-8").write(s)
cjk = sum(1 for ch in s if "CJK" in unicodedata.name(ch, ""))
print("cjk now:", cjk)
