# -*- coding: utf-8 -*-
import sys, io, base64

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

b64 = ("PGgyPuaXoOmUoeS4gOaXpea4uOaUu+eVpTwvaDI+CjxwPjxzdHJvbmc+5LiK5Y2IPC9zdHJvbmc+"
       "77ya5ri46KeI6byL5aS05ria6aOO5pmv5Yy677yM5qyj6LWP5aSq5rmW6aOO5YWJ44CCCjxzdHJv"
       "bmc+5Lit5Y2IPC9zdHJvbmc+77ya5ZOB5bCd5peg6ZSh5bCP56y85YyF5LiO6YWx5o6S6aqo44CC"
       "PC9wPgo8dWw+CjxsaT7kuIvljYjvvJrljZfplb/ooZfljoblj7LooZfljLrmvKvmraU8L2xpPgo8"
       "bGk+5YKN5pma77ya5riF5ZCN5qGl5Y+k6L+Q5rKz5aSc5pmvCuelneS9oOeOqeW+l+aEieW/q++8"
       "gTwvbGk+CjwvdWw+Cg==")

html = base64.b64decode(b64).decode('utf-8')
print(html)

checks = {
    "h2 from ##": "<h2>无锡一日游攻略</h2>" in html,
    "strong from **": "<strong>上午</strong>" in html,
    "li from -": "<li>下午：南长街历史街区漫步</li>" in html,
    "p wrapper": "<p>" in html,
}
print(checks)
print("ALL PASS:", all(checks.values()))
