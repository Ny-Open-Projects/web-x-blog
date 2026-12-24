#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""深化（扩写）流水线：把偏薄的成稿补到全库统一的深度标准。

背景
----
全库 472 篇成稿里，前几批（1-x ~ 9-x）用的是早期篇幅口径，**散文体量只有
中位数的一半左右**，结构上过了门禁，但明显比新写的薄。全库因此出现两个质量档。

本脚本做「深化」而不是「重写」：
  * 已有成稿的代码围栏**已经注入账本原文**，一个字都不能动；
  * 只在代码围栏之外补散文、表格、mermaid、面试题、易错点。

安全性靠三道网：
  1. `verify`：逐字比对改前改后的**代码围栏**（只允许新增 mermaid / text），
     外加格式门禁 + 代码门禁 + 散文字节下限 + 标题不变 + 无占位符。
  2. `apply`：先备份再替换，出问题可以一键回滚。
  3. 全库回归体检（`ai_agent_corpus_check.py`）在每批之后复验。

命令
----
    $PY ai/scripts/ai_agent_deepen.py plan --n 4            # 取下一篇并生成派发文件
    $PY ai/scripts/ai_agent_deepen.py verify <lid>          # 验收 .deep 文件
    $PY ai/scripts/ai_agent_deepen.py apply <lid>           # 替换成稿并写回字节数
    $PY ai/scripts/ai_agent_deepen.py status                # 剩余待深化篇数
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import datetime

SCRIPTS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(SCRIPTS))
COURSE = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】"
)
TV = os.path.join(COURSE, "target_v2")
MP4MAP = os.path.join(COURSE, "graph", "mp4_blog_map.json")
LEDGER = os.path.join(COURSE, "graph", "code_ledger.json")
PROGRESS = os.path.join(TV, "_PROGRESS.md")
STATE = os.path.join(ROOT, "ai", "state", "deepen.tsv")
PACK_DIR = "/tmp/ai_agent_rw"
DISPATCH_DIR = "/tmp/ai_agent_deep"
PY = "/usr/local/bin/python3"

# 允许新增/减少的围栏语言（图形与目录树不算代码）
NON_CODE_LANGS = {"mermaid", "text", "txt", ""}
CODE_LANGS = {"python", "py", "bash", "sh", "shell", "json", "sql",
              "javascript", "js", "typescript", "ts", "yaml", "yml", "java", "go"}

# 与 ai_agent_batch_run.py 同口径的 skip 类讲次（概述/小结/导学…）：
# 这类讲次在库里有 74 篇是 skip，不进深化队列；章节路线图类（2-1-1）单独保留原样。
SKIP_RE = re.compile(r"(概述|小结|总结|导学|课程介绍|章节介绍|开篇|前言)")

FENCE_RE = re.compile(r"^```([A-Za-z0-9_+-]*)\s*$", re.M)
BLOCK_RE = re.compile(r"```([A-Za-z0-9_+-]*)\n(.*?)```", re.S)


def natkey(lid):
    return [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", lid)]


def prose_bytes(path):
    """剔除代码围栏后的正文字节数（front-matter / 标题 / 表格 / mermaid / 面试题都算）。"""
    out, in_fence = [], False
    for line in open(path, encoding="utf-8").read().split("\n"):
        if line.lstrip().startswith("```"):
            in_fence = not in_fence
            out.append("")
            continue
        out.append("" if in_fence else line)
    return len("\n".join(out).encode("utf-8"))


def code_fences(path):
    """按出现顺序返回代码类围栏（语言, 内容）；mermaid / text 不算代码。"""
    text = open(path, encoding="utf-8").read()
    out = []
    for lang, body in BLOCK_RE.findall(text):
        lang = lang.strip().lower()
        if lang in NON_CODE_LANGS:
            continue
        out.append((lang, body))
    return out


def strict_ledger_bad(path, lid):
    """返回「不属于本讲次账本」的代码块列表（逐篇严格核账本）。"""
    ledger = json.load(open(LEDGER, encoding="utf-8"))
    own = ledger.get(lid, {}).get("blocks", [])
    own_sha = {b["sha"] for b in own}
    own_code = [b["code"] for b in own]
    bad = []
    for i, m in enumerate(BLOCK_RE.finditer(open(path, encoding="utf-8").read())):
        lang, body = m.group(1).strip().lower(), m.group(2)
        if lang in NON_CODE_LANGS or not norm_code(body):
            continue
        h = hashlib.sha256(norm_code(body).encode("utf-8")).hexdigest()[:16]
        if h in own_sha:
            continue
        if any(norm_code(body) in c for c in own_code):
            continue
        bad.append({"idx": i, "lang": lang})
    return bad


def norm_code(s):
    lines = [l.rstrip() for l in s.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()
    return "\n".join(lines)


def read_rows():
    rows = []
    for line in open(PROGRESS, encoding="utf-8"):
        if not line.startswith("|"):
            continue
        c = [x.strip() for x in line.strip().strip("|").split("|")]
        if len(c) < 5 or c[0] not in ("pending", "done", "skip", "inprog"):
            continue
        rows.append({"status": c[0], "lid": c[1], "title": c[2],
                     "blocks": c[3], "out": c[4]})
    return rows


def write_back(lid, note):
    """把断点表该行的产出列刷新成实际字节数（状态不动）。"""
    size = os.path.getsize(os.path.join(TV, rel_of(lid)))
    lines = open(PROGRESS, encoding="utf-8").read().split("\n")
    for i, ln in enumerate(lines):
        c = [x.strip() for x in ln.strip().strip("|").split("|")] if ln.startswith("|") else []
        if len(c) >= 5 and c[1] == lid:
            c[4] = "%s（%d B，账本 %s 块）" % (rel_of(lid), size, c[3])
            lines[i] = "| " + " | ".join(c) + " |"
            break
    bak = PROGRESS + ".bak-deep-" + datetime.datetime.now().strftime("%Y%m%d%H%M%S")
    shutil.copy2(PROGRESS, bak)
    open(PROGRESS, "w", encoding="utf-8").write("\n".join(lines))


def rel_of(lid):
    mp = {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    return mp[lid]["blog"]


def running_set():
    p = os.path.join(ROOT, "ai", "state", "running.tsv")
    if not os.path.exists(p):
        return set()
    return set(l.split("\t")[0] for l in open(p, encoding="utf-8").read().split("\n") if l.strip())


def add_running(lid, src):
    p = os.path.join(ROOT, "ai", "state", "running.tsv")
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "a", encoding="utf-8") as f:
        f.write("%s\t%s\t%s\n" % (lid, datetime.datetime.now().strftime("%Y%m%d%H%M%S"), src))


def del_running(lid):
    p = os.path.join(ROOT, "ai", "state", "running.tsv")
    if not os.path.exists(p):
        return
    keep = [l for l in open(p, encoding="utf-8").read().split("\n")
            if l.strip() and l.split("\t")[0] != lid]
    open(p, "w", encoding="utf-8").write("\n".join(keep))


def thin_list(prose_min):
    """待深化清单：成稿散文体量低于阈值的讲次（自然序）。"""
    mp = json.load(open(MP4MAP, encoding="utf-8"))
    out = []
    for rec in mp:
        p = os.path.join(TV, rec["blog"])
        if not os.path.exists(p):
            continue
        if SKIP_RE.search(os.path.basename(rec["blog"])[:-3]):
            continue
        pb = prose_bytes(p)
        if pb < prose_min:
            out.append((rec["lesson_id"], rec["blog"], pb, os.path.getsize(p)))
    out.sort(key=lambda x: natkey(x[0]))
    return out


def deep_focus(lid, title):
    """按讲次给一段本篇特有的写作重点（避免写手写成通用套话）。"""
    chapter = lid.split("-")[0]
    CHAPTER_FOCUS = {
        "1": "本篇属「LLMOps 平台开发基础及架构设计」。偏概念与选型，"
             "要把「为什么需要它、它解决哪类工程问题、与替代方案的取舍」讲透，"
             "并给出可落地的选型判据（看哪几个指标、在什么规模下切换）。",
        "2": "本篇属「LLMOps 后端搭建，构建基础聊天机器人」。偏后端实现，"
             "要把「每个接口/组件在真实工程里承担什么职责、异常怎么兜、"
             "怎么验证真的生效」讲透，给出请求链路上的定位与排错步骤。",
        "3": "本篇属 LangChain 入门。偏框架用法，"
             "要把「每个组件在链条里的位置、输入输出类型、参数默认值与取值边界」"
             "讲透，并说明换一个参数后运行结果会怎么变。",
        "4": "本篇属「记忆模块开发」。偏状态与持久化，"
             "要把「记忆存在哪、何时读写、怎么隔离会话、怎么排查记忆没生效」讲透，"
             "给出链路时序与常见故障点。",
        "5": "本篇属数据集与知识库方向。偏数据处理与检索，"
             "要把「数据怎么进来、怎么切分、怎么召回、怎么评估效果」讲透，"
             "给出参数对检索质量的实际影响。",
        "6": "本篇属模型调用与工程化方向。"
             "要把「模型能力边界、调用成本与延迟、失败重试与降级」讲透，"
             "给出线上可用的观测指标。",
        "7": "本篇属智能体与工作流方向。偏编排，"
             "要把「编排器与执行单元如何分工、状态怎么流转、失败怎么恢复」讲透。",
        "8": "本篇属部署与运维方向。偏上线，"
             "要把「怎么部署、怎么监控、怎么排障、怎么回滚」讲透。",
        "9": "本篇属数据与权限方向。偏数据库与认证，"
             "要把「表结构与字段含义、约束、鉴权流程、越权风险」讲透。",
    }
    base = CHAPTER_FOCUS.get(chapter, "")
    return ("- 主题：**{title}**。\n{base}\n"
            "- 本篇偏薄，重点补「原理 → 参数/字段 → 易错点 → 如何验证」四层，"
            "把已有的结论句展开成可操作的技术说明。\n"
            "- 不要为了达标复述原文；每一段都要有原文没有的新信息。"
            .format(title=title, base=base))


DEEP_PROMPT = """执行单篇**深化（扩写）**任务，讲次 `{lid}`。

## 先读这两份（按顺序）

1. `/tmp/ai_agent_deep/_worker_brief.md` —— **通用须知**，硬约束、篇幅口径、写法、
   自检命令全在里面。这份读完就能开工。
2. `/Users/Wang/Code/github/web-x-blog/ai/memory/ai-agent-deepen-template.md` —— 完整规则，
   写之前扫一遍即可（brief 里已浓缩了要点）。

## 本篇

- 讲次：`{lid}`《{title}》
- 要深化的成稿（绝对路径，从 `00-meta.md` 核对）：`{out}`
- 你的产出：**`{out}.deep`**（在原文件旁边加 `.deep` 后缀；**不许覆盖原 `.md`**）
- 现有散文体量：{pb} B（剔除代码围栏计）
- 目标散文体量：**≥ {prose_min} B**（{prose_min} KB）

## 本篇写作重点

{focus}

## 回传格式（简短，不要贴正文）

```text
讲次：{lid} 《{title}》
输出：{out}.deep（<字节数> B）
散文：<新散文字节数> B（原 {pb} B）
代码围栏：原 <N> 段 → 新 <M> 段（代码类逐字未改，新增仅 mermaid/text）
格式自检：围栏 N  面试题 N  公式 否/是  [OK] 全部通过
异常：无 / 描述
```
"""


def cmd_plan(args):
    rows = read_rows()
    mp = {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    running = running_set()
    thin = thin_list(args.prose_min)
    picked = []
    for lid, rel, pb, size in thin:
        if lid in running:
            print("[SKIP-RUNNING] %s 已在跑" % lid)
            continue
        picked.append((lid, rel, pb, size))
        if len(picked) >= args.n:
            break
    if not picked:
        print("没有待深化的讲次，全部达标。")
        return 0
    os.makedirs(DISPATCH_DIR, exist_ok=True)
    for lid, rel, pb, size in picked:
        pack = os.path.join(PACK_DIR, lid)
        if not os.path.isdir(pack):
            rc = subprocess.call([PY, os.path.join(SCRIPTS, "ai_agent_rewrite_pack.py"),
                                  lid, "--out-dir", PACK_DIR, "--force"])
            if rc != 0:
                print("[FAIL] %s 备料失败" % lid)
                continue
        out = os.path.join(TV, rel)
        title = os.path.basename(rel)[:-3]
        text = DEEP_PROMPT.format(lid=lid, pack=pack, out=out, pb=pb,
                                   prose_min=args.prose_min, title=title,
                                   focus=deep_focus(lid, title))
        path = os.path.join(DISPATCH_DIR, lid + ".md")
        open(path, "w", encoding="utf-8").write(text)
        add_running(lid, "deepen")
        print("%s\t散文 %d B → 目标 %d B\t%s" % (lid, pb, args.prose_min, path))
    return 0


def cmd_verify(args):
    lid = args.lid
    rel = rel_of(lid)
    orig = os.path.join(TV, rel)
    deep = orig + ".deep"
    if not os.path.exists(deep):
        print("[FAIL] 没有深化文件: %s" % os.path.basename(deep))
        return 1
    problems = []
    a, b = code_fences(orig), code_fences(deep)
    if a != b:
        problems.append("代码围栏与原稿不一致：原 %d 段 / 新 %d 段" % (len(a), len(b)))
        for i, (x, y) in enumerate(zip(a, b)):
            if x != y:
                problems.append("  第 %d 段不同（lang %s → %s）" % (i + 1, x[0], y[0]))
                break
        if len(a) != len(b):
            problems.append("  段数不同，原文有 %d 段代码，新稿有 %d 段" % (len(a), len(b)))
    deep_text = open(deep, encoding="utf-8").read()
    orig_text = open(orig, encoding="utf-8").read()
    if "@@BLOCK:" in deep_text:
        problems.append("出现 @@BLOCK: 占位符字面量")
    for key in ("title:", "# AI Agent全面进阶:"):
        o = [l for l in orig_text.split("\n") if l.startswith(key)]
        d = [l for l in deep_text.split("\n") if l.startswith(key)]
        if o != d:
            problems.append("标题/front-matter 被改动：%r → %r" % (o[:1], d[:1]))
            break
    pb = prose_bytes(deep)
    if pb < args.prose_min:
        problems.append("散文 %d B 未达目标 %d B" % (pb, args.prose_min))
    rc1 = subprocess.call([PY, os.path.join(SCRIPTS, "ai_agent_extract_code.py"),
                           "--verify", deep, LEDGER])
    rc2 = subprocess.call([PY, os.path.join(SCRIPTS, "ai_agent_format_audit.py"), deep])
    if rc1 != 0:
        problems.append("代码门禁未过")
    if rc2 != 0:
        problems.append("格式门禁未过")
    # 逐篇严格核账本：代码块必须属于**本讲次**账本，不许跨讲次搬运
    strict = strict_ledger_bad(deep, lid)
    if strict:
        problems.append("代码块不属于本讲次账本 %d 个: %s" % (
            len(strict), ", ".join("idx=%d lang=%s" % (x["idx"], x["lang"]) for x in strict[:5])))
    if problems:
        print("[FAIL] %s：" % lid)
        for p in problems:
            print("  - %s" % p)
        return 1
    print("[OK] %s 深化验收通过：散文 %d B（原 %d B），代码围栏 %d 段逐字一致，"
          "总字节 %d B" % (lid, pb, prose_bytes(orig), len(a), os.path.getsize(deep)))
    return 0


def cmd_apply(args):
    lid = args.lid
    rel = rel_of(lid)
    orig = os.path.join(TV, rel)
    deep = orig + ".deep"
    rc = cmd_verify(args)
    if rc != 0:
        print("[FAIL] 验收没过，未替换原稿")
        return 1
    bak = orig + ".bak-predeep-" + datetime.datetime.now().strftime("%Y%m%d%H%M%S")
    shutil.copy2(orig, bak)
    shutil.move(deep, orig)
    write_back(lid, "")
    del_running(lid)
    print("[OK] %s 已替换：%s（%d B）备份 %s"
          % (lid, rel, os.path.getsize(orig), os.path.basename(bak)))
    return 0


def cmd_status(args):
    thin = thin_list(args.prose_min)
    running = running_set()
    print("待深化 %d 篇（散文 < %d B）" % (len(thin), args.prose_min))
    for lid, rel, pb, size in thin[:args.n]:
        mark = " [在跑]" if lid in running else ""
        print("  %-8s 散文 %6d B  总 %6d B%s" % (lid, pb, size, mark))
    return 0


def cmd_flip(args):
    """把「散文偏薄」的 done 讲次改回 pending，交给既有的 plan/finalize 流水线重写。

    为什么要回退重写而不是局部扩写：偏薄的那批（散文 < 12 KB）内容体量不到标准的一半，
    局部加料容易变成「旧薄段 + 新厚段」的拼接感；整篇按现行配方重写，口径才统一。
    只改断点表状态，**不删任何文件**：重写走的是「另存新稿 → 主会话注入 → 验收 → 替换」。

    --lids 精确指定要翻的讲次（不按体量筛），用于分梯队推进。
    """
    thin = thin_list(args.prose_min)
    done_lids = set(r["lid"] for r in read_rows() if r["status"] == "done")
    thin = [t for t in thin if t[0] in done_lids]   # 只翻还在 done 的，已派发的跳过
    if args.lids:
        want = set(args.lids)
        thin = [t for t in thin if t[0] in want]
    if args.limit:
        thin = thin[:args.limit]
    n = 0
    lines = open(PROGRESS, encoding="utf-8").read().split("\n")
    for i, ln in enumerate(lines):
        if not ln.startswith("| done |"):
            continue
        c = [x.strip() for x in ln.strip().strip("|").split("|")]
        if len(c) < 5:
            continue
        lid = c[1]
        pb = None
        for tl, rel, tpb, _sz in thin:
            if tl == lid:
                pb = tpb
                break
        if pb is None:
            continue
        # 旧稿留一份备份：写手交付时会用新稿覆盖同名 .md，万一新稿没过门禁还能回退
        old = os.path.join(TV, rel_of(lid))
        if os.path.exists(old):
            shutil.copy2(old, old + ".bak-prerewrite-"
                         + datetime.datetime.now().strftime("%Y%m%d%H%M%S"))
        c[0] = "pending"
        c[4] = "偏薄待重写（散文 %d B，目标 %d B）" % (pb, args.prose_min)
        lines[i] = "| " + " | ".join(c) + " |"
        n += 1
    if n:
        bak = PROGRESS + ".bak-flip-" + datetime.datetime.now().strftime("%Y%m%d%H%M%S")
        shutil.copy2(PROGRESS, bak)
        open(PROGRESS, "w", encoding="utf-8").write("\n".join(lines))
    print("[OK] %d 篇改回 pending，等 plan 派发重写" % n)
    return 0


def cmd_release(args):
    """把讲次从在跑台账里解锁（子 Agent 跑挂/被杀后用），不删任何文件。"""
    n = 0
    for lid in args.lids:
        if lid in running_set():
            del_running(lid)
            n += 1
            print("  解锁 %s" % lid)
    print("[OK] 解锁 %d 个讲次" % n)
    return 0


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("plan")
    p.add_argument("--n", type=int, default=4)
    p.add_argument("--prose-min", type=int, default=32768)
    p.set_defaults(func=cmd_plan)
    p = sub.add_parser("verify")
    p.add_argument("lid")
    p.add_argument("--prose-min", type=int, default=32768)
    p.set_defaults(func=cmd_verify)
    p = sub.add_parser("apply")
    p.add_argument("lid")
    p.add_argument("--prose-min", type=int, default=32768)
    p.set_defaults(func=cmd_apply)
    p = sub.add_parser("status")
    p.add_argument("--n", type=int, default=15)
    p.add_argument("--prose-min", type=int, default=32768)
    p.set_defaults(func=cmd_status)
    p = sub.add_parser("flip")
    p.add_argument("--prose-min", type=int, default=32768)
    p.add_argument("--limit", type=int, default=0, help="一次最多翻几篇（0=不限）")
    p.add_argument("--lids", nargs="*", default=None,
                   help="精确指定要翻的讲次（不按体量筛）")
    p.set_defaults(func=cmd_flip)
    p = sub.add_parser("release")
    p.add_argument("lids", nargs="+")
    p.set_defaults(func=cmd_release)
    args = ap.parse_args()
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
