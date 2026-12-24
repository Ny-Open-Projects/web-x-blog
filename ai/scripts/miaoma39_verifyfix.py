#!/usr/bin/env python3
"""妙码 39 修订稿质检：结构 / 守恒 / 残留。

用法：python3 miaoma39_verifyfix.py 18 19 20
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BASE = os.path.join(ROOT, "work", "target", "39.妙码学院-大前端架构师训练营")
SRC = os.path.join(ROOT, "work", "source", "39.妙码学院-大前端架构师训练营")
BLOG = os.path.join(BASE, "blog")
BATCHES = os.path.join(BASE, "batches")

RESIDUAL = [
    (r"课时", "课堂用语"),
    (r"课上", "课堂用语"),
    (r"素材里", "课堂用语"),
    (r"转写稿", "课堂用语"),
    (r"稿中", "课堂用语"),
    (r"同学", "课堂用语"),
    (r"存量篇章", "跨篇引用"),
    (r"本组", "跨篇引用"),
    (r"收束篇", "跨篇引用"),
    (r"对应篇目", "跨篇引用"),
    (r"上一篇|下一篇", "跨篇引用"),
    (r"相关度\s*\d+\s*%", "模板评分行"),
    (r"是否需要继续", "模板评分行"),
    (r"1048560", "已知魔数"),
    (r"机构署名", "机构痕迹"),
    (r"本节源码", "课程用语"),
    (r"\bC-\d{2}\b", "死链编号"),
]

CODE_FENCE = re.compile(r"^\s*```", re.M)


def norm(s):
    return re.sub(r"[^0-9A-Za-z\u4e00-\u9fff]", "", s)


def h1s(text):
    # 剔除代码围栏内的行，避免 sh 注释行被误计为 H1
    out, fenced = [], False
    for line in text.splitlines():
        if re.match(r"^\s*```", line):
            fenced = not fenced
            continue
        if not fenced:
            m = re.match(r"^# (.+)$", line)
            if m:
                out.append(m.group(1).strip())
    return out


def code_blocks(text):
    return len(CODE_FENCE.findall(text)) // 2


def _match_name(fname, cand):
    ka, kc = norm(os.path.splitext(fname)[0]), norm(os.path.splitext(cand)[0])
    return ka == kc or ka.endswith(kc) or kc.endswith(ka)


def find_target(fname):
    for d in sorted(os.listdir(BLOG)):
        p = os.path.join(BLOG, d, fname)
        if os.path.isfile(p):
            return p
    # 报告里的文件名可能带多余空格或省略系列前缀，用归一化名兜底
    for d in sorted(os.listdir(BLOG)):
        dp = os.path.join(BLOG, d)
        if not os.path.isdir(dp):
            continue
        for f in os.listdir(dp):
            if f.endswith(".md") and _match_name(fname, f):
                return os.path.join(dp, f)
    return None


def find_source(fname):
    for root, _dirs, files in os.walk(SRC):
        for f in files:
            if f.endswith(".md") and _match_name(fname, f):
                return os.path.join(root, f)
    return None


def batch_files(batch):
    p = os.path.join(BATCHES, "batch-%02d.md" % batch)
    if not os.path.isfile(p):
        return []
    text = open(p, encoding="utf-8").read()
    return re.findall(r"^###\s+\d+\.\s+(.+?)\s*$", text, re.M)


def check(fname):
    errs, warns = [], []
    t = find_target(fname)
    s = find_source(fname)
    if not t:
        return ["目标稿缺失"], []
    if not s:
        return ["源文件缺失"], []
    nt = open(t, encoding="utf-8").read()
    ns = open(s, encoding="utf-8").read()

    # 1. 围栏成对
    if len(CODE_FENCE.findall(nt)) % 2 != 0:
        errs.append("代码围栏不成对")
    # 2. 代码块数不减少
    if code_blocks(nt) < code_blocks(ns):
        errs.append("代码块 %d < 原文 %d" % (code_blocks(nt), code_blocks(ns)))
    # 3. H1 数量一致且与文件名一致
    h_t, h_s = h1s(nt), h1s(ns)
    if len(h_t) != len(h_s):
        errs.append("H1 数 %d != 原文 %d" % (len(h_t), len(h_s)))
    if h_t:
        if norm(h_t[0]) != norm(os.path.splitext(fname)[0]):
            warns.append("H1 与文件名不一致：%s" % h_t[0])
    else:
        errs.append("缺 H1")
    # 4. 正文体量缩水 <= 25%
    if len(ns.encode()) and len(nt.encode()) < len(ns.encode()) * 0.75:
        errs.append("体量缩水 %d -> %d" % (len(ns.encode()), len(nt.encode())))
    # 5. 残留
    for pat, label in RESIDUAL:
        hits = re.findall(pat, nt)
        if hits:
            warns.append("%s %d 处（%s）" % (label, len(hits), pat))
    return errs, warns


def main():
    batches = [int(a) for a in sys.argv[1:]]
    if not batches:
        print("用法: miaoma39_verifyfix.py <batch...>")
        return 2
    total_err = total_warn = 0
    for b in batches:
        files = batch_files(b)
        print("=== batch-%02d：%d 篇 ===" % (b, len(files)))
        if len(files) != 5:
            print("  !! 报告点名 %d 篇，预期 5 篇" % len(files))
            total_err += 1
        for f in files:
            errs, warns = check(f)
            total_err += len(errs)
            total_warn += len(warns)
            flag = "FAIL" if errs else "OK"
            print("  [%s] %s" % (flag, f))
            for e in errs:
                print("        E %s" % e)
            for w in warns:
                print("        W %s" % w)
    print("---- 合计：硬性 %d，提示 %d ----" % (total_err, total_warn))
    return 1 if total_err else 0


if __name__ == "__main__":
    sys.exit(main())
