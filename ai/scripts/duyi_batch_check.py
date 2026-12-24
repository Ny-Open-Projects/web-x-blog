#!/usr/bin/env python3
"""对指定 slug 做单批验收：结构门禁 + 技术扫描（P0/P1/P2）。

用法：python3 ai/scripts/duyi_batch_check.py slug1 slug2 ...
退出码 0 = 全部通过；1 = 有失败项。
"""
from __future__ import annotations

import os
import re
import sys

ROOT = "/Users/Wang/Code/github/web-x-blog"
POSTS = os.path.join(ROOT, "work/38.duiyi/blog")
sys.path.insert(0, os.path.join(ROOT, "ai/scripts"))

import duyi_scan_tech as st  # noqa: E402

FM_RE = re.compile(
    r'^---\ndisableNunjucks: true\ntitle: "(.+)"\ndate: \d{4}-\d\d-\d\d \d\d:\d\d:\d\d\n'
    r'categories: \["[^\n]+"\]\ntags: \["[^\n]+"\]\n---\n'
)
H2_RE = re.compile(r"^##\s+(.+)$", re.M)
ORAL = re.compile(
    r"^(然后|那么|就是|这个|那个|所以说|接下来|因为|而且|我们先|我们看|这里|"
    r"ok|OK|嗯|啊|对[，,]|好[，,]|好了|下面|接着|如果|大家|它|他|把|再[，,]?来|"
    r"你看|注意一下|可以的|没错的|是不是|怎么办|另外|还有|等于|相当|意思是|换句话)"
)


def main():
    slugs = sys.argv[1:]
    if not slugs:
        print("用法: duyi_batch_check.py slug1 slug2 ...", file=sys.stderr)
        return 2

    names = []
    failed = []
    for slug in slugs:
        name = slug + ".md"
        path = os.path.join(POSTS, name)
        if not os.path.exists(path):
            failed.append(f"{slug}: 文件不存在")
            continue
        names.append(name)
        raw = open(path, encoding="utf-8").read()
        m = FM_RE.match(raw)
        if not m:
            failed.append(f"{slug}: front-matter 不完整")
            continue
        title = m.group(1)
        body = raw[m.end():]
        h1 = re.search(r"^#\s+(.+?)\s*$", body, re.M)
        if not h1 or h1.group(1).strip() != title:
            failed.append(f"{slug}: H1 与 title 不一致")
        if os.path.getsize(path) < 2000:
            failed.append(f"{slug}: 正文不足 2000 字节")
        h2s = H2_RE.findall(body)
        if len(h2s) < 8:
            failed.append(f"{slug}: H2 只有 {len(h2s)} 个（需 ≥8）")
        bad_h2 = [h.strip() for h in h2s if ORAL.match(h.strip()) or len(h.strip()) > 45]
        if bad_h2:
            failed.append(f"{slug}: 口语/超长伪标题 {bad_h2[:2]}")
        if body.count("```") % 2:
            failed.append(f"{slug}: 代码围栏未闭合")
        if "'''" in body or "../../materials/" in body or "## 实录原文" in body:
            failed.append(f"{slug}: 残留过程产物段落/三单引号")

    blocks, bare = st.collect_blocks(names)
    errs, undetermined = st.check_syntax(blocks)
    hits, oral = st.scan_terms(names)
    for e in errs:
        failed.append(f"P0 {e['file']}:{e['line']} {e['error']}")
    for fix, hs in hits.items():
        failed.append(f"P1 术语误写 {fix}: {len(hs)} 处")
    total_oral = sum(oral.values())
    if total_oral:
        failed.append(f"P2 口播残留 {total_oral} 处")

    print(f"定向验收：{len(slugs)} 篇，JS 块 {len(blocks)}，术语命中 {sum(len(v) for v in hits.values())}, 口播 {total_oral}")
    if failed:
        for line in failed:
            print("FAIL", line)
        return 1
    print("PASS 结构 + P0 + P1 + P2 全部通过")
    return 0


if __name__ == "__main__":
    sys.exit(main())
