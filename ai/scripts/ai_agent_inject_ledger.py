#!/usr/bin/env python3
# 只把 @@BLOCK:N@@ 替换为账本对应 idx 的纯代码文本（不含围栏）。
# 围栏与语言标注由博客模板提供，本脚本保证代码逐字取自账本。
import sys, json, re

blog_path, lid, ledger_path = sys.argv[1:4]
d = json.load(open(ledger_path, encoding="utf-8"))
blocks = {str(b["idx"]): b for b in d[lid]["blocks"]}
txt = open(blog_path, encoding="utf-8").read()

def repl(m):
    idx = m.group(1)
    b = blocks.get(idx)
    if b is None:
        raise SystemExit("MISSING block idx=%s for %s" % (idx, lid))
    return b["code"].rstrip("\n")

out = re.sub(r"@@BLOCK:(\d+)@@", repl, txt)
left = re.findall(r"@@BLOCK:\d+@@", out)
if left:
    raise SystemExit("UNRESOLVED placeholders: %s" % left)
open(blog_path, "w", encoding="utf-8").write(out)
print("[OK] injected(code-only) into %s ; fences=%d" % (blog_path, out.count("```")))
