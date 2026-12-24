#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""单篇重写素材包（底本优先版）。

与 ai_agent_pack.py 的区别：素材来源的主次对调。

- 旧成品 target/<blog>  = **正文底本**（必读全文）。它已经包含这一讲的技术事实、
  代码围栏、接口清单、实现步骤，读完就能写出成稿。
- 口播稿 source/audio  = **润色参考**（可选读）。只用于核对细节、补漏、
  校正口播腔与机翻噪音，不许照抄口播腔句子。
- 画面稿 source/video  = 可选参考。只在需要确认界面/交互细节时读。
- 账本 code_ledger     = **唯一合法代码来源**。正文里写 @@BLOCK:idx@@ 占位，
  由 ai_agent_inject_ledger.py 原样注入，注释都不能改。

账本 idx 与旧成品的代码围栏一一对应（idx = 旧成品里代码围栏的序号，含 mermaid/text 围栏），
所以本脚本会把「idx -> 旧成品行号 -> 块摘要」做成映射表，写手照着放占位即可。

用法：
  python3 ai_agent_rewrite_pack.py 8-2-7
  python3 ai_agent_rewrite_pack.py 8-2-7 --force --base-kb 8 --audio-kb 6
"""
import argparse
import hashlib
import json
import os
import re

ROOT = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】"
)
MP4MAP = os.path.join(ROOT, "graph", "mp4_blog_map.json")
LEDGER = os.path.join(ROOT, "graph", "code_ledger.json")
PROGRESS = os.path.join(ROOT, "target_v2", "_PROGRESS.md")

OUT_DEFAULT = "/tmp/ai_agent_rw"
FENCE_RE = re.compile(r"^(\s*)(`{3,})(.*)$")


def norm(s):
    lines = [l.rstrip() for l in s.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()
    return "\n".join(lines)


def sha(s):
    return hashlib.sha256(norm(s).encode("utf-8")).hexdigest()[:16]


def chunk_by_bytes(text, limit):
    """按空行边界切片，单片尽量不超过 limit 字节。"""
    if len(text.encode("utf-8")) <= limit:
        return [text]
    paras = re.split(r"\n{2,}", text)
    chunks, buf, size = [], [], 0
    for p in paras:
        pb = len(p.encode("utf-8"))
        if buf and size + pb > limit:
            chunks.append("\n\n".join(buf))
            buf, size = [p], pb
        elif pb > limit:
            if buf:
                chunks.append("\n\n".join(buf))
                buf, size = [], 0
            cur = []
            for ln in p.split("\n"):
                if cur and size + len(ln.encode("utf-8")) > limit:
                    chunks.append("\n".join(cur))
                    cur, size = [], 0
                cur.append(ln)
                size += len(ln.encode("utf-8")) + 1
            if cur:
                chunks.append("\n".join(cur))
        else:
            buf.append(p)
            size += pb
    if buf:
        chunks.append("\n\n".join(buf))
    return chunks


def fence_index(md_text):
    """旧成品里的所有围栏：返回 [(idx, lang, sha, start_line, end_line, code)]。

    idx 规则与 ai_agent_extract_code.py 完全一致：所有围栏（含 mermaid/text）
    按出现顺序从 0 开始编号，代码围栏的 idx 才是账本 idx。
    """
    out = []
    lines = md_text.split("\n")
    i = 0
    idx = 0
    while i < len(lines):
        m = FENCE_RE.match(lines[i])
        if not m:
            i += 1
            continue
        marker = m.group(2)
        lang = m.group(3).strip()
        start = i + 1
        j = i + 1
        body = []
        closed = False
        while j < len(lines):
            if FENCE_RE.match(lines[j]) and FENCE_RE.match(lines[j]).group(2) == marker:
                closed = True
                break
            body.append(lines[j])
            j += 1
        code = "\n".join(body)
        out.append({
            "idx": idx, "lang": lang, "sha": sha(code),
            "start_line": start, "end_line": j + 1,
            "code": code, "closed": closed,
        })
        idx += 1
        i = j + 1 if closed else j
    return out


def read_progress():
    st = {}
    for line in open(PROGRESS, encoding="utf-8"):
        m = re.match(
            r"^\|\s*(\w+)\s*\|\s*([\d-]+)\s*\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|", line)
        if m:
            st[m.group(2)] = (m.group(1), m.group(3), m.group(4))
    return st


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("lid")
    ap.add_argument("--out-dir", default=OUT_DEFAULT)
    ap.add_argument("--base-kb", type=int, default=8)
    ap.add_argument("--audio-kb", type=int, default=6)
    ap.add_argument("--video-kb", type=int, default=6)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    lid = args.lid
    mp = {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    ledger = json.load(open(LEDGER, encoding="utf-8"))
    rec = mp.get(lid)
    if not rec:
        raise SystemExit("[FAIL] %s 无讲次映射" % lid)

    base_path = os.path.join(ROOT, "target", rec["blog"])
    out_path = os.path.join(ROOT, "target_v2", rec["blog"])
    if not os.path.exists(base_path):
        raise SystemExit("[FAIL] %s 旧成品不存在: %s" % (lid, base_path))

    blocks = ledger.get(lid, {}).get("blocks", [])
    idx_set = {b["idx"] for b in blocks}
    dollar_idx = [b["idx"] for b in blocks if "$" in b["code"]]
    sha2idx = {b["sha"]: b["idx"] for b in blocks}

    base_text = open(base_path, encoding="utf-8").read()
    fences = fence_index(base_text)
    for f in fences:
        f["ledger_idx"] = sha2idx.get(f["sha"]) if f["lang"].lower() in {
            "python", "py", "go", "bash", "javascript", "typescript", "ts",
            "java", "yaml", "json", "sql"} else None

    st = read_progress().get(lid, ("?", "?", "?"))
    # 标题口径：去掉文件名/断点表里的 NN 序号前缀，与旧成品 H1（546/546 不带序号）一致；
    # 课程原名里的破折号 `——` 会被门禁判失败，统一换成 `：`。
    title = st[1] if st[1] != "?" else os.path.basename(rec["blog"])[:-3]
    title = re.sub(r"^\d{1,2}\s+", "", title).replace("——", "：")
    subdir = os.path.dirname(rec["blog"])
    cat2 = re.sub(r"^\d+\s*", "", os.path.basename(subdir)) if subdir else "LLMOps平台开发基础及架构设计"

    outdir = os.path.join(args.out_dir, lid)
    if os.path.isdir(outdir) and not args.force:
        print("[SKIP] %s 包已存在（--force 覆盖）" % outdir)
        return
    os.makedirs(outdir, exist_ok=True)

    written = []

    # ---- 00-meta.md ----
    meta = []
    meta.append("# 重写任务 %s" % lid)
    meta.append("")
    meta.append("| 项 | 值 |")
    meta.append("| --- | --- |")
    meta.append("| 讲次 | `%s` |" % lid)
    meta.append("| 标题 | %s |" % title)
    meta.append("| 成品相对路径 | `%s` |" % rec["blog"])
    meta.append("| 成品绝对路径 | `%s` |" % out_path)
    meta.append("| 旧成品（正文底本） | `%s`（%d B） |" % (base_path, os.path.getsize(base_path)))
    apath = os.path.join(ROOT, rec["audio_md"]) if rec.get("audio_md") else ""
    vpath = os.path.join(ROOT, rec["video_md"]) if rec.get("video_md") else ""
    meta.append("| 口播稿（润色参考） | `%s`（%d B） |" % (
        apath, os.path.getsize(apath) if os.path.exists(apath) else 0))
    meta.append("| 画面稿（可选参考） | `%s`（%d B） |" % (
        vpath, os.path.getsize(vpath) if os.path.exists(vpath) else 0))
    meta.append("| 账本代码块 | %d 个，idx = %s |" % (
        len(blocks), ",".join(str(b["idx"]) for b in blocks) if blocks else "无"))
    meta.append("| 二级类目（categories 第 2 项） | `%s` |" % cat2)
    meta.append("")
    if dollar_idx:
        meta.append("> **必看**：账本块 idx=%s 的代码里含 `$`（多为模板字符串插值）。" % (
            ",".join(str(i) for i in dollar_idx)))
        meta.append("> 门禁规则是「全文任意位置（含代码围栏内）出现 `$` 就必须有 `**符号基础**`」，")
        meta.append("> 而你看到的是占位符 `@@BLOCK:idx@@`，看不到 `$`。所以**你必须自己写**一段")
        meta.append("> `**符号基础**`（解释这些符号的含义与推导直觉），否则注入后会被门禁打回。")
    else:
        meta.append("> 账本块里不含 `$`，正常情况无需 `**符号基础**`；若你正文里写了 `$` 也要补上。")
    meta.append("")
    meta.append("## 读取顺序（严格按此顺序，读到哪写到哪，不回头复读）")
    meta.append("")
    meta.append("1. `10-base-*.md` —— 旧成品全文切片，**正文底本，必读全部**。")
    meta.append("   技术事实、接口清单、字段名、代码都从这里出，不要另起炉灶。")
    meta.append("2. `30-ledger-brief.md` —— 账本 idx 映射表，决定每段代码放正文哪一节。")
    meta.append("3. `20-audio-*.md` —— 口播稿切片，**只做润色参考**：核对细节、"
                "补底本没写全的点、校正机翻噪音。**不要照抄口播腔句子**"
                "（旧成品里的「本篇我们一起来完成…」这类口播腔必须改写成技术陈述）。")
    meta.append("4. `40-blocks/idx-*.md` —— 单块代码全文，**只在确认某块细节时**单独读。")
    meta.append("5. `21-video-*.md` —— 画面稿切片，**只在需要确认界面/交互细节时**读。")
    meta.append("")
    meta.append("## 固定节顺序（v4 契约，缺一不可、顺序不可改）")
    meta.append("")
    meta.append("```text")
    meta.append("front-matter (title / date / categories / tags)")
    meta.append("# AI Agent全面进阶: <原标题>")
    meta.append("<导读段 2~4 句>")
    meta.append("## 纲要")
    meta.append("## <语义化正文节> × N   (至少 1 张 mermaid + 1 张表格 + 代码篇加 ASCII 目录树)")
    meta.append("## 代码")
    meta.append("## API 速览")
    meta.append("## Demo 示例")
    meta.append("## 面试可能被问到的问题")
    meta.append("## 参考文档")
    meta.append("## 总结")
    meta.append("相关度：100%。是否需要继续：否。代码是否可运行：是/否。")
    meta.append("```")
    meta.append("")
    meta.append("## 硬约束（门禁会逐条查）")
    meta.append("")
    meta.append("- 代码只来自账本：正文里写 `@@BLOCK:idx@@` 占位，注入器原样替换，"
                "注释都不能改。账本里没有的代码一律改成文字描述，不许自己补示例。")
    meta.append("- 面试题 14~17 题，**问题单独一行加粗**（`**<问题>**`），答案另起段落。")
    meta.append("- 至少 1 张 mermaid 图、至少 1 张 markdown 表格；表格单元格内不许裸 `|`，"
                "用 `and` / `or` 代替 `$and` / `$or`。")
    meta.append("- 代码篇必须有 ```text 围栏的 ASCII 目录树。")
    meta.append("- 禁 `——` 破折号；禁弯引号 `“ ” ‘ ’`；禁 HTML 实体；段落之间禁 `---` 分隔线；"
                "标题禁数字序号。")
    meta.append("- 文件任何位置（含代码围栏内）出现 `$` 时，必须有一段 `**符号基础**`。")
    meta.append("- 结尾单独一行 `相关度：100%。是否需要继续：否。代码是否可运行：是/否。`")
    meta.append("- 参考文档只放真实官方链接，1~3 条，写清对应哪一节。")
    meta.append("")
    meta.append("## 写完之后（不要跳过）")
    meta.append("")
    meta.append("```bash")
    meta.append("cd /Users/Wang/Code/github/web-x-blog")
    meta.append("PY=/usr/local/bin/python3")
    meta.append("ROOT=\"%s\"" % ROOT)
    meta.append("cp \"$OUT\" \"$OUT.bak-draft-$(date +%%Y%%m%%d%%H%%M)\"")
    meta.append("$PY ai/scripts/ai_agent_inject_ledger.py \"$OUT\" %s \"$ROOT/graph/code_ledger.json\"" % lid)
    meta.append("$PY ai/scripts/ai_agent_extract_code.py --verify \"$OUT\" \"$ROOT/graph/code_ledger.json\"")
    meta.append("$PY ai/scripts/ai_agent_format_audit.py \"$OUT\"")
    meta.append("```")
    meta.append("")
    meta.append("双门禁全绿才算完成。任一红就按报错改，改完重跑，直到全绿。")
    meta.append("")
    mp_path = os.path.join(outdir, "00-meta.md")
    open(mp_path, "w", encoding="utf-8").write("\n".join(meta))
    written.append(mp_path)

    # ---- 10-base-XX.md 旧成品切片（底本） ----
    base_chunks = chunk_by_bytes(base_text, args.base_kb * 1024)
    for i, ch in enumerate(base_chunks, 1):
        name = "10-base-%02d.md" % i if len(base_chunks) > 1 else "10-base.md"
        p = os.path.join(outdir, name)
        open(p, "w", encoding="utf-8").write(
            "# 旧成品（正文底本）%s（%d/%d）\n\n%s\n" % (lid, i, len(base_chunks), ch))
        written.append(p)

    # ---- 20-audio-XX.md 口播切片（润色参考） ----
    if os.path.exists(apath):
        atext = open(apath, encoding="utf-8").read()
        achunks = chunk_by_bytes(atext, args.audio_kb * 1024)
        for i, ch in enumerate(achunks, 1):
            name = "20-audio-%02d.md" % i if len(achunks) > 1 else "20-audio.md"
            p = os.path.join(outdir, name)
            open(p, "w", encoding="utf-8").write(
                "# 口播稿（润色参考）%s（%d/%d）\n\n%s\n" % (lid, i, len(achunks), ch))
            written.append(p)

    # ---- 21-video-XX.md 画面稿（可选参考） ----
    if os.path.exists(vpath):
        vtext = open(vpath, encoding="utf-8").read()
        vchunks = chunk_by_bytes(vtext, args.video_kb * 1024)
        for i, ch in enumerate(vchunks, 1):
            name = "21-video-%02d.md" % i if len(vchunks) > 1 else "21-video.md"
            p = os.path.join(outdir, name)
            open(p, "w", encoding="utf-8").write(
                "# 画面稿（可选参考）%s（%d/%d）\n\n%s\n" % (lid, i, len(vchunks), ch))
            written.append(p)

    # ---- 30-ledger-brief.md 账本 idx 映射 ----
    brief = ["# 账本 idx 映射 %s（%d 个代码块）" % (lid, len(blocks)), ""]
    brief.append("正文里写 `@@BLOCK:idx@@` 占位，注入器会把它换成账本里的原文。"
                 "**idx 就是旧成品里代码围栏的序号**，下表给出它在底本里的位置。")
    brief.append("")
    brief.append("| idx | lang | 行数 | 旧成品行号 | 含$ | 摘要 |")
    brief.append("| --- | --- | --- | --- | --- | --- |")
    for b in blocks:
        f = next((x for x in fences if x["ledger_idx"] == b["idx"]), None)
        loc = "%d-%d" % (f["start_line"], f["end_line"]) if f else "未定位"
        first = ""
        for ln in b["code"].split("\n"):
            s = ln.strip()
            if s and not s.startswith("#") and not s.startswith("//"):
                first = s[:70]
                break
        if not first:
            first = b["code"].strip().split("\n")[0][:70] if b["code"].strip() else ""
        brief.append("| %d | %s | %d | %s | %s | `%s` |" % (
            b["idx"], b["lang"], len(b["code"].split("\n")), loc,
            "**是**" if "$" in b["code"] else "否", first))
    brief.append("")
    brief.append("## 每块骨架")
    for b in blocks:
        lines = [l for l in b["code"].split("\n")]
        keep = [l for l in lines if l.strip()][:14]
        brief.append("")
        brief.append("### idx=%d lang=%s 行数=%d" % (b["idx"], b["lang"], len(lines)))
        brief.append("")
        brief.append("```text")
        brief.extend(keep)
        brief.append("```")
    brief.append("")
    brief.append("## 旧成品里的围栏全景（idx 与围栏一一对应）")
    brief.append("")
    brief.append("| idx | lang | 账本内 | 行号 | 首行 |")
    brief.append("| --- | --- | --- | --- | --- |")
    for f in fences:
        first = next((l.strip() for l in f["code"].split("\n") if l.strip()), "")
        brief.append("| %d | %s | %s | %d | `%s` |" % (
            f["idx"], f["lang"] or "-",
            "是" if f["ledger_idx"] is not None else "否",
            f["start_line"], first[:60]))
    bp = os.path.join(outdir, "30-ledger-brief.md")
    open(bp, "w", encoding="utf-8").write("\n".join(brief))
    written.append(bp)

    # ---- 40-blocks/ 单块全文 ----
    bdir = os.path.join(outdir, "40-blocks")
    os.makedirs(bdir, exist_ok=True)
    for b in blocks:
        p = os.path.join(bdir, "idx-%s.%s.md" % (b["idx"], b["lang"]))
        open(p, "w", encoding="utf-8").write("```%s\n%s\n```\n" % (b["lang"], b["code"]))
        written.append(p)

    readable = sum(
        os.path.getsize(p) for p in written
        if "40-blocks" not in p
    )
    print("[OK] %s -> %s" % (lid, outdir))
    print("     底本 %d B（%d 片） 口播 %d B（%d 片） 账本 %d 块  必读 %d KB" % (
        os.path.getsize(base_path), len(base_chunks),
        os.path.getsize(apath) if os.path.exists(apath) else 0,
        len([p for p in written if "20-audio" in p]),
        len(blocks), readable // 1024))
    print("     成品相对路径: %s" % rec["blog"])


if __name__ == "__main__":
    main()
