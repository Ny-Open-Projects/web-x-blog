#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""单篇批次驱动（底本优先版）。

一个批次 = 一篇讲次。批次内的事全是确定性的：

    next      解析下一个可写讲次（概述/小结/导学类自动标 skip）
    prepare   生成该讲次的重写素材包（旧成品为底本 + 口播润色参考 + 账本 idx 映射）
    finalize  注入账本代码 → 跑双门禁 → 写回断点表
    check     只跑双门禁（返工时用）
    status    计数与待办概览

写手（agent）只负责「读包 → 写正文到 target_v2 → 写 @@BLOCK:idx@@ 占位」，
注入 / 门禁 / 写回都交给本脚本，保证口径一致、可复验。

用法：
  python3 ai_agent_batch_run.py status
  python3 ai_agent_batch_run.py next
  python3 ai_agent_batch_run.py prepare 8-2-7
  python3 ai_agent_batch_run.py finalize 8-2-7 --rel "08 .../07 ....md"
"""
import argparse
import datetime
import glob
import json
import os
import re
import shutil
import subprocess
import sys

ROOT = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】"
)
PROGRESS = os.path.join(ROOT, "target_v2", "_PROGRESS.md")
MP4MAP = os.path.join(ROOT, "graph", "mp4_blog_map.json")
LEDGER = os.path.join(ROOT, "graph", "code_ledger.json")
SCRIPTS = os.path.dirname(os.path.abspath(__file__))
PY = "/usr/local/bin/python3"
REPO = os.path.dirname(os.path.dirname(SCRIPTS))
RUNNING = os.path.join(REPO, "ai", "state", "running.tsv")

SKIP_RE = re.compile(r"(概述|小结|总结|导学|课程介绍|章节介绍|开篇|前言)")
SKIP_NOTE = "章节概述/小结/导学类，无实质技术内容，不写文"


def read_running():
    """已派发但尚未验收的讲次（防重复派发）。

    _PROGRESS.md 的 inprog 会被 mark / plan 写上，但手工派发可能漏标；
    这个台账补上这一层，避免同一个讲次被两个子 Agent 同时写。
    """
    if not os.path.exists(RUNNING):
        return set()
    out = set()
    for line in open(RUNNING, encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        out.add(line.split("\t")[0])
    return out


def add_running(lid, note=""):
    os.makedirs(os.path.dirname(RUNNING), exist_ok=True)
    cur = read_running()
    if lid in cur:
        return
    with open(RUNNING, "a", encoding="utf-8") as f:
        f.write("%s\t%s\t%s\n" % (lid, datetime.datetime.now().strftime("%Y%m%d%H%M%S"), note))


def del_running(lid):
    if not os.path.exists(RUNNING):
        return
    keep = []
    for line in open(RUNNING, encoding="utf-8"):
        if line.strip().split("\t")[0] != lid:
            keep.append(line)
    open(RUNNING, "w", encoding="utf-8", newline="\n").writelines(keep)


def natkey(lid):
    return [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", lid)]


TITLE_PREFIX = "AI Agent全面进阶: "


def lesson_title(rel):
    """讲次标题口径：成稿文件名去掉 .md 与开头的 NN 序号前缀。

    与旧成品 H1（546/546 全部不带序号）保持一致；文件序号只用于目录排序，
    不进文章标题。课程原名里的破折号 `——` 会被门禁判失败，所以换成 `：`。
    """
    t = os.path.basename(rel)[:-3]
    t = re.sub(r"^\d{1,2}\s+", "", t)
    t = t.replace("——", "：")
    return t


def full_title(rel):
    return TITLE_PREFIX + lesson_title(rel)


def read_rows():
    rows = []
    for line in open(PROGRESS, encoding="utf-8"):
        if not line.startswith("|"):
            continue
        c = [x.strip() for x in line.strip().strip("|").split("|")]
        if len(c) < 5 or c[0] == "状态" or set(c[0]) <= set("-"):
            continue
        rows.append(c)
    return rows


def write_back(lid, status, note=""):
    """按行精确替换 + 备份 + 自检（与 wb_progress.py 同口径）。"""
    raw = open(PROGRESS, encoding="utf-8").read()
    lines = raw.rstrip("\n").split("\n")
    bak = PROGRESS + ".bak-wb-" + datetime.datetime.now().strftime("%Y%m%d%H%M%S")
    shutil.copy2(PROGRESS, bak)
    hit = 0
    for i, ln in enumerate(lines):
        if not ln.startswith("|"):
            continue
        c = [x.strip() for x in ln.strip().strip("|").split("|")]
        if len(c) < 5 or c[1] != lid:
            continue
        c[0] = status
        c[4] = note
        lines[i] = "| " + " | ".join(c) + " |"
        hit += 1
    if hit != 1:
        raise SystemExit("写回失败：期望命中 1 行，实际 %d 行（备份 %s）" % (hit, bak))
    open(PROGRESS, "w", encoding="utf-8", newline="\n").write("\n".join(lines) + "\n")
    L2 = open(PROGRESS, encoding="utf-8").read().split("\n")
    bad = [i + 1 for i, l in enumerate(L2) if l.startswith("|") and l.count("|") < 5]
    lids = []
    for l in L2:
        if not l.startswith("|"):
            continue
        c = [x.strip() for x in l.strip().strip("|").split("|")]
        if len(c) < 5 or c[0] == "状态" or set(c[0]) <= set("-"):
            continue
        lids.append(c[1])
    dup = {x for x in lids if lids.count(x) > 1}
    print("写回 %s -> %s ; 行数 %d ; 列数异常行 %s ; 重复讲次 %s ; 备份 %s"
          % (lid, status, len(L2), bad or "无", sorted(dup) or "无", os.path.basename(bak)))
    return True


def cmd_status(args):
    rows = read_rows()
    from collections import Counter
    cnt = Counter(r[0] for r in rows)
    print("总数据行 %d" % len(rows))
    print(dict(cnt))
    pend = sorted([r for r in rows if r[0] == "pending"], key=lambda r: natkey(r[1]))
    print("pending %d 篇，其中 skip 候选 %d 篇" % (
        len(pend), sum(1 for r in pend if SKIP_RE.search(r[2]))))
    for r in pend[:args.n]:
        flag = " [skip候选]" if SKIP_RE.search(r[2]) else ""
        print("  %-8s | %-44s | 块 %s%s" % (r[1], r[2], r[3], flag))


def cmd_next(args):
    """解析下一个可写讲次；概述/小结/导学类自动标 skip。

    --n N     一次取 N 个（自然序）
    --apply   取到的讲次标 inprog（占位，防止重复派发；跑挂后用 reclaim 回收）
    """
    rows = read_rows()
    pend = sorted([r for r in rows if r[0] == "pending"], key=lambda r: natkey(r[1]))
    running = read_running()
    mp = {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    ledger = json.load(open(LEDGER, encoding="utf-8"))
    picked = []
    for r in pend:
        lid, title = r[1], r[2]
        if lid in running:
            print("[SKIP-RUNNING] %s 已在跑，跳过" % lid)
            continue
        if SKIP_RE.search(title):
            write_back(lid, "skip", SKIP_NOTE)
            continue
        rec = mp.get(lid)
        if not rec:
            print("[WARN] %s 无映射，跳过" % lid)
            continue
        blocks = len(ledger.get(lid, {}).get("blocks", []))
        print("%s\t%s块\t%s\t%s" % (lid, blocks, title, rec["blog"]))
        picked.append(lid)
        if len(picked) >= args.n:
            break
    if not picked:
        print("没有可写讲次，全库完成。")
    if args.apply and picked:
        for lid in picked:
            write_back(lid, "inprog", "已派发，待回写")
            add_running(lid, "next --apply")
        print("[OK] 已标记 %d 个讲次为 inprog" % len(picked))


def cmd_dispatch(args):
    """打印某讲次的派发变量（LID/TITLE/CATEGORY/OUT/BLOCKS），供主会话粘贴，别手敲路径。"""
    lid = args.lid
    mp = {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    ledger = json.load(open(LEDGER, encoding="utf-8"))
    rec = mp.get(lid)
    if not rec:
        raise SystemExit("[FAIL] %s 无映射" % lid)
    rows = {r[1]: r for r in read_rows()}
    # TITLE 以**文件名**为准（去掉 .md 与 NN 序号前缀），与旧成品 H1（546/546）口径一致；
    # 断点表标题在个别讲次与文件名不一致（如 11-1-3），不能拿它当标题。
    title = lesson_title(rec["blog"])
    subdir = os.path.dirname(rec["blog"])
    cat = re.sub(r"^\d+\s*", "", os.path.basename(subdir)) if subdir else ""
    out = os.path.join(ROOT, "target_v2", rec["blog"])
    blocks = len(ledger.get(lid, {}).get("blocks", []))
    idx = ",".join(str(b["idx"]) for b in ledger.get(lid, {}).get("blocks", []))
    print("LID: %s" % lid)
    print("TITLE: %s" % title)
    print("CATEGORY: %s" % cat)
    print("BLOCKS: %d" % blocks)
    print("IDX: %s" % idx)
    print("PACK: /tmp/ai_agent_rw/%s" % lid)
    print("OUT: %s" % out)
    print("BASE_SLICES: %d" % len([f for f in os.listdir(os.path.join(args.pack_dir, lid))
                                   if f.startswith("10-base")]))


PROMPT_TMPL = """你是「AI Agent 课程博客重写」流水线的**单篇执行单元**，本次只做一个讲次：`{lid}`。

## 必读（按顺序，读到哪写到哪，不回头复读）

1. `/Users/Wang/Code/github/web-x-blog/ai/memory/ai-agent-dispatch-template.md` —— **你的派发模板**，先完整读它再执行。
2. `/Users/Wang/Code/github/web-x-blog/ai/memory/ai-agent-batch-prompt.md` —— 执行契约（结构、硬约束、交付方式、自检命令）。
3. 素材包 `{pack}`
   - `00-meta.md`：**成品绝对路径、二级类目、账本 idx 白名单、含 `$` 的块预警**
   - `10-base-*.md`：**旧成品全文切片，正文底本，必读全部**
   - `30-ledger-brief.md`：账本 idx ↔ 旧成品行号 ↔ 块摘要映射表
   - `20-audio-*.md`：口播稿切片，**只做润色参考**
4. 输出目标：**从 `00-meta.md` 的「成品绝对路径」行读取，不要手敲路径**

## 本篇变量

- LID：`{lid}`
- TITLE：见 `00-meta.md`；**以 `00-meta.md` 的「标题」行为准**（已去掉 NN 序号前缀，
  与旧成品 H1 的 546/546 口径一致；不要自己把序号加回标题里）
- CATEGORY：见 `00-meta.md` 的「二级类目」
- BLOCKS：{blocks}（账本 idx 白名单见 `30-ledger-brief.md`，只用白名单里的 {blocks} 个）
- SIZE：{size}（目标篇幅区间，**按 1 KB = 1024 B 计**，即上面的数字乘 1024 得到字节区间；
  区间是**注入前草稿**口径。**一轮写到区间内即可，不要反复压缩**；
  注入账本代码后正文会自然变大，那是正常的，不要为此压缩）
- FOCUS（写作重点）：{focus}

## 硬约束（要点，完整版看契约）

- 固定七节一个都不能少：`## 纲要` → 语义化正文节 → `## 代码` → `## API 速览` → `## Demo 示例` → `## 面试可能被问到的问题` → `## 参考文档` → `## 总结`。
- **代码只来自账本**：写 `@@BLOCK:idx@@` 占位，idx 只能用白名单里的 {blocks} 个，其它一律改成文字描述。占位符外要包好围栏和语言标注。
- 面试题 14~17 题，问题单独一行加粗。至少 1 张 mermaid + 1 张表格。
- 禁 `——`、禁弯引号、禁 HTML 实体、段落之间禁 `---`、标题禁数字序号。
- 含 `$` 的块必须自己写 `**符号基础**` 段落。
- 结尾单独一行 `相关度：100%。是否需要继续：否。代码是否可运行：是/否。`
- 不要动 `target/` 与 `_PROGRESS.md`；不要跑注入器。
- 交付前自己跑 `ai_agent_format_audit.py`，必须 `[OK] 全部通过`。

## 常见失败模式（先看这里，能省两轮返工）

- **中文破折号 `——` 是最高频失败**，全篇换成「，」「：」「。」，不要用 `--`。
- 代码位置**只能**写 `@@BLOCK:idx@@` 占位；账本里没有的命令行/配置片段改成文字描述，别开 ```bash 围栏。
- **正文散文里绝不要写 `@@BLOCK:idx@@` 字面量**（比如「见 `@@BLOCK:4@@` 那样」），
  注入器会把占位符替换成真正的代码再插一遍，成品里就多出一段重复代码和假标题。
  要指代某段代码就写「上面那段启动脚本」「下文这段配置」这类文字。
- 面试题 14~17 题；至少 1 张 mermaid + 1 张表格；标题禁数字序号；正文段落之间禁 `---`。
- `00-meta.md` 标了含 `$` 的块 → 必须自己写 `**符号基础**` 段落。
- **写作姿势**：先按 FOCUS 拆小节把正文写完整，再跑门禁按报错逐条修。
- **篇幅**：区间按 **1 KB = 1024 B** 计，**注入前草稿**落在上面 SIZE 区间内即可。
  实际落笔目标是 **38~46 KB**（38912~47104 B）。这是按全库 170 份注入前草稿实测定的：
  p25=36.8KB、中位=41.0KB、p75=44.8KB、p90=45.9KB。别一稿写到 55 KB 再反复压
  （压缩 3~4 轮要花 20 分钟，比写还慢）。
  落笔前先分节定预算：正文节 8~12 个、每节 3~5 段 + 1 张表格；面试题 14~17 题、每题答案 80~120 字；
  总结 5~7 条。**每写完一节估一次长度**，超预算当场精简，别等全文写完再回头压。
  底本小（< 20 KB）就把每个技术点讲透，不要靠重复内容凑字数；底本大就按 FOCUS 选重点，不要照抄全文。

## 回传格式（简短，不要贴正文）

```text
讲次：{lid} <标题>
输出：<target_v2 相对路径>（<字节数> B）
占位：@@BLOCK:<idx> 列表（应为 {blocks} 个）
格式自检：围栏 N  面试题 N  公式 否/是  [OK] 全部通过
异常：无 / 描述
```
"""


_HEAD_RE = re.compile(r"^(#{2,4})\s+(.+?)\s*$")
_NUM_RE = re.compile(r"^(?:[0-9]+(?:\.[0-9]+)*|[一二三四五六七八九十]+)\s*[、.．)）]?\s*")
_DOLLAR_RE = re.compile(r"含\s*`\$`")
# 底本里的结构性小节名，成稿已有对应固定节，不必再列进写作重点
_BOILER = {"背景与定位", "内容脉络", "实现步骤", "关键结论", "代码", "易错与要点",
           "参考文档", "总结", "示例代码", "完整实现", "怎么跑起来", "模块依赖",
           "类结构", "同项目里被它直接依赖的文件", "文件内部的调用关系"}


def auto_focus(lid, title, blocks, pack_dir="/tmp/ai_agent_rw"):
    """从旧成品底本的章节骨架自动生成写作重点，免去主会话逐篇手写。"""
    pack = os.path.join(pack_dir, lid)
    deep, shallow = [], []
    for f in sorted(glob.glob(os.path.join(pack, "10-base-*.md"))):
        try:
            fh = open(f, encoding="utf-8", errors="ignore")
        except OSError:
            continue
        with fh:
            for line in fh:
                m = _HEAD_RE.match(line.rstrip("\n"))
                if not m:
                    continue
                t = _NUM_RE.sub("", m.group(2).strip()).strip("：: ")
                if not t or len(t) > 40 or t in _BOILER:
                    continue
                bucket = deep if len(m.group(1)) >= 3 else shallow
                if t not in deep and t not in shallow:
                    bucket.append(t)
    heads = (deep + shallow)[:12]
    has_dollar = False
    meta = os.path.join(pack, "00-meta.md")
    if os.path.exists(meta):
        has_dollar = bool(_DOLLAR_RE.search(open(meta, encoding="utf-8").read()))
    out = ["本篇讲《%s》，以旧成品为底本改写成书面技术成稿（不许照抄口播腔）。" % title,
           "写作重点："]
    if heads:
        out.append("1) 成稿的语义化小节要覆盖底本的这些技术内容，一一对应，但标题改写成书面技术表述"
                   "（新标题不要带数字序号，不要照抄底本标题）：")
        for h in heads:
            out.append("   - %s" % h)
    else:
        out.append("1) 按底本的技术推进顺序拆成语义化小节，覆盖全部技术点。")
    out.append("2) 账本 %d 个代码块按 idx 落到最相关的小节，逐块讲清「这段代码解决什么问题、"
               "关键实现细节、易错点」；账本里没有的代码一律改成文字描述。" % blocks)
    if has_dollar:
        out.append("3) 账本里含 $ 的块，必须自己写一段 **符号基础**（解释符号含义与推导直觉），"
                   "否则注入后被门禁打回。")
    out.append("4) 至少 1 张 mermaid 串起本篇主线，至少 2 张表格做结构化归纳（字段对照、要点清单等）。")
    out.append("5) 面试题围绕本篇真实技术点出题（接口、数据结构、异常、易错），14~17 题，问题单独一行加粗。")
    return "\n".join(out)


def cmd_prompt(args):
    """生成一篇（或多篇）的完整派发提示词文件，主会话只需贴一行指令。

    --focus auto 时按旧成品底本骨架自动生成写作重点；否则用传入的固定文案。
    """
    mp = {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    ledger = json.load(open(LEDGER, encoding="utf-8"))
    outdir = args.out_dir
    os.makedirs(outdir, exist_ok=True)
    for lid in args.lids:
        rec = mp.get(lid)
        if not rec:
            print("[WARN] %s 无映射，跳过" % lid)
            continue
        blocks = len(ledger.get(lid, {}).get("blocks", []))
        pack = os.path.join(args.pack_dir, lid)
        title = lesson_title(rec["blog"])
        focus = (auto_focus(lid, title, blocks, args.pack_dir)
                 if args.focus == "auto" else args.focus)
        text = PROMPT_TMPL.format(lid=lid, pack=pack, blocks=blocks,
                                  size=args.size, focus=focus)
        path = os.path.join(outdir, lid + ".md")
        open(path, "w", encoding="utf-8").write(text)
        print("%s（%d 块，%s）" % (path, blocks, args.size))


def cmd_plan(args):
    """一键出下一批：备料 + 生成派发文件（自动 FOCUS）+ 标记在跑。

    主会话只需读这行输出，然后按 DISPATCH 文件派子 Agent 即可。
    """
    rows = read_rows()
    running = read_running()
    pend = sorted([r for r in rows if r[0] == "pending"], key=lambda r: natkey(r[1]))
    mp = {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    ledger = json.load(open(LEDGER, encoding="utf-8"))
    picked = []
    for r in pend:
        lid, title = r[1], r[2]
        if lid in running:
            print("[SKIP-RUNNING] %s 已在跑，跳过" % lid)
            continue
        if SKIP_RE.search(title):
            write_back(lid, "skip", SKIP_NOTE)
            continue
        if lid not in mp:
            print("[WARN] %s 无映射，跳过" % lid)
            continue
        picked.append(lid)
        if len(picked) >= args.n:
            break
    if not picked:
        print("没有可写讲次，全库完成。")
        return 0
    os.makedirs(args.out_dir, exist_ok=True)
    for lid in picked:
        pack = os.path.join(args.pack_dir, lid)
        rc = subprocess.call([PY, os.path.join(SCRIPTS, "ai_agent_rewrite_pack.py"),
                              lid, "--out-dir", args.pack_dir, "--force"])
        if rc != 0:
            print("[FAIL] %s 备料失败" % lid)
            continue
        blocks = len(ledger.get(lid, {}).get("blocks", []))
        title = lesson_title(mp[lid]["blog"])
        focus = auto_focus(lid, title, blocks, args.pack_dir)
        text = PROMPT_TMPL.format(lid=lid, pack=pack, blocks=blocks,
                                  size=args.size, focus=focus)
        path = os.path.join(args.out_dir, lid + ".md")
        open(path, "w", encoding="utf-8").write(text)
        write_back(lid, "inprog", "已派发，待回写")
        add_running(lid, "plan")
        print("PLAN\t%s\t%d块\t%s\t%s\t%s" % (lid, blocks, title, pack, path))
    return 0


def _has_placeholders(path):
    """文件里是否还有未注入的 @@BLOCK:idx@@ 占位符。"""
    try:
        return bool(re.search(r"@@BLOCK:\d+@@", open(path, encoding="utf-8").read()))
    except OSError:
        return False


def _pick_draft(blog):
    """挑出该讲次「最新的可验收文件」，返回 (路径, 是否是 .draft)。

    补深度批次里写手先写 `<成稿名>.md.draft`，跑通门禁后再改名成 `.md`；
    但**重写批次里 `.md` 可能还是上一轮的旧稿**（偏薄版）。
    草稿比 `.md` 新时必须优先用草稿，否则会把旧稿当成新稿验收
    （踩过：2-3-3 把 9.7 KB 旧稿验收成了「完成」，47 KB 的新草稿被晾在盘上）。
    """
    draft = blog + ".draft"
    if not os.path.exists(draft):
        return blog, False
    if not os.path.exists(blog):
        return draft, True
    # 规则 1：草稿还带 @@BLOCK: 占位符、而 .md 已经注入过（没有占位符）
    #          → 草稿才是没交付的新稿，必须用它（重写批次的旧 .md 会没有占位符）
    # 规则 2：草稿更新 → 用草稿
    # 其余 → 用 .md
    if _has_placeholders(draft) and not _has_placeholders(blog):
        return draft, True
    if os.path.getmtime(draft) > os.path.getmtime(blog):
        return draft, True
    return blog, False


def cmd_harvest(args):
    """捡回已落盘且门禁绿的草稿（辅助会话 / 批量作业的产出）。

    与 salvage 的区别：
    - salvage 针对「跑挂」的批次，判定红/缺就**回收成 pending**（要重派）；
    - harvest 针对「还在跑」的批次，**只捡绿的**，红的原样保留不碰，
      免得把子 Agent 正在写的半成品误判成失败。

    用法：
        harvest                 # 扫描所有 inprog 讲次
        harvest 17-2-4 17-2-5  # 只扫指定讲次
    """
    rows = read_rows()
    byid = {r[1]: r for r in rows}
    if args.lids:
        # 只捡还没验收的：done 的不再重复注入（注入过的稿子没有占位符了，
        # 重跑一遍虽然无害，但会多出一份 .bak-preinject 备份）
        targets = [l for l in args.lids if l in byid and byid[l][0] != "done"]
    else:
        targets = [r[1] for r in rows if r[0] in ("inprog", "pending")]
    if not targets:
        print("没有待捡的讲次。")
        return 0
    picked, pending = [], []
    for lid in targets:
        rel = _rel_path(lid)
        blog = rel if os.path.isabs(rel) else os.path.join(ROOT, "target_v2", rel)
        # 写手可能落在 <成稿名>.md.draft（写完并跑通门禁后才改名成 .md），
        # 两种都要认：.draft 是草稿，.md 是已转正的成稿。
        blog, is_draft = _pick_draft(blog)
        if not os.path.exists(blog):
            pending.append(lid)
            continue
        rc = subprocess.call([PY, os.path.join(SCRIPTS, "ai_agent_format_audit.py"), blog],
                              stdout=subprocess.DEVNULL)
        if rc != 0:
            print("[SKIP] %s 草稿门禁还红（可能仍在写），不碰" % lid)
            continue
        print("%s 草稿门禁绿，注入中 ..." % lid)
        if is_draft:
            target = blog[:-len(".draft")]
            if os.path.exists(target):
                # .md 是上一轮的旧稿，先备份再覆盖（新稿才是要交付的那一版）
                bak = target + ".bak-prerewrite-" + datetime.datetime.now().strftime("%Y%m%d%H%M%S")
                shutil.copy2(target, bak)
                print("       .md 已存在，旧稿已备份：%s" % os.path.basename(bak))
            os.rename(blog, target)
            print("       .draft 已转正为 %s" % os.path.basename(target))
            blog = target
        rc = cmd_finalize(_Args(lid=lid, rel=None, inject=True))
        if rc == 0:
            picked.append(lid)
        else:
            print("[FAIL] %s 代码门禁未过，保留 inprog 待重派" % lid)
    print("\n[OK] 捡回 %s；未就绪 %s" % (picked or "无", pending or "无"))
    return 0


def cmd_salvage(args):
    """抢救中断的批次：子 Agent 掉线/余额不足时，落盘草稿往往已可用。

    对每个 inprog 讲次：草稿在盘 + 格式门禁绿 → 直接注入验收写回 done；
    草稿缺失或门禁红 → 回收成 pending，留给下一轮重派。
    """
    rows = read_rows()
    stuck = [r[1] for r in rows if r[0] == "inprog"]
    if args.lids:
        stuck = [l for l in args.lids if l in stuck or True]
    if not stuck:
        print("没有 inprog 讲次，无需抢救。")
        return 0
    saved, retry = [], []
    for lid in stuck:
        rel = _rel_path(lid)
        blog = rel if os.path.isabs(rel) else os.path.join(ROOT, "target_v2", rel)
        blog, is_draft = _pick_draft(blog)
        if not os.path.exists(blog):
            print("%s 无草稿 -> 回收 pending" % lid)
            write_back(lid, "pending", "")
            del_running(lid)
            retry.append(lid)
            continue
        if is_draft:
            target = blog[:-len(".draft")]
            if os.path.exists(target):
                bak = target + ".bak-prerewrite-" + datetime.datetime.now().strftime("%Y%m%d%H%M%S")
                shutil.copy2(target, bak)
            os.rename(blog, target)
            print("       .draft 已转正为 %s" % os.path.basename(target))
            blog = target
        rc = subprocess.call([PY, os.path.join(SCRIPTS, "ai_agent_format_audit.py"), blog],
                              stdout=subprocess.DEVNULL)
        if rc != 0:
            print("%s 格式门禁红 -> 回收 pending" % lid)
            write_back(lid, "pending", "")
            del_running(lid)
            retry.append(lid)
            continue
        print("%s 草稿可验收，注入中 ..." % lid)
        rc = cmd_finalize(_Args(lid=lid, rel=None, inject=True))
        if rc == 0:
            saved.append(lid)
        else:
            print("%s 注入/代码门禁未过 -> 回收 pending" % lid)
            write_back(lid, "pending", "")
            del_running(lid)
            retry.append(lid)
    print("\n[OK] 抢救完成：验收 %s，需重派 %s" % (saved or "无", retry or "无"))
    return 0


class _Args(object):
    """给 cmd_finalize 用的最小参数包装。"""

    def __init__(self, **kw):
        self.__dict__.update(kw)


def cmd_mark(args):
    """把指定讲次标成 inprog（手工派发时用，避免 next 重复派发）。"""
    rows = {r[1]: r for r in read_rows()}
    ok = []
    for lid in args.lids:
        row = rows.get(lid)
        if row is None:
            print("[FAIL] %s 不在断点表中，无法标记（讲次 id 写错了？）" % lid)
            continue
        if SKIP_RE.search(row[2]):
            print("[FAIL] %s 是 skip 类（%s），不许标 inprog" % (lid, row[2]))
            continue
        write_back(lid, "inprog", "已派发，待回写")
        add_running(lid, "mark")
        ok.append(lid)
    print("[OK] 标记讲次为 inprog: %s" % (", ".join(ok) or "无"))


def cmd_reclaim(args):
    """把 inprog 回收成 pending（跑挂的批次用它解锁）。"""
    rows = read_rows()
    stuck = [r[1] for r in rows if r[0] == "inprog"]
    for lid in stuck:
        write_back(lid, "pending", "")
        del_running(lid)
    print("[OK] 回收 %d 个 inprog: %s" % (len(stuck), ", ".join(stuck) or "无"))


def cmd_prepare(args):
    cmd = [PY, os.path.join(SCRIPTS, "ai_agent_rewrite_pack.py"), args.lid,
           "--out-dir", args.out_dir]
    if args.force:
        cmd.append("--force")
    raise SystemExit(subprocess.call(cmd))


def _run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True)
    out = (p.stdout or "") + (p.stderr or "")
    sys.stdout.write(out)
    return p.returncode


def _rel_path(lid, rel=None):
    """相对路径优先用 --rel；没给就按 mp4_blog_map 的 blog 字段反查，避免手敲路径。"""
    if rel:
        return rel
    mp = {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    rec = mp.get(lid)
    if not rec:
        raise SystemExit("[FAIL] %s 无映射，缺 --rel" % lid)
    return rec["blog"]


def cmd_check(args):
    blog = _rel_path(args.lid, args.rel)
    if not os.path.isabs(blog):
        blog = os.path.join(ROOT, "target_v2", blog)
    rc1 = _run([PY, os.path.join(SCRIPTS, "ai_agent_extract_code.py"),
                "--verify", blog, LEDGER])
    rc2 = _run([PY, os.path.join(SCRIPTS, "ai_agent_format_audit.py"), blog])
    print("门禁结果: 代码 %s / 格式 %s" % ("PASS" if rc1 == 0 else "FAIL",
                                          "PASS" if rc2 == 0 else "FAIL"))
    return 0 if (rc1 == 0 and rc2 == 0) else 1


def cmd_finalize(args):
    rel = _rel_path(args.lid, args.rel)
    blog = rel
    if not os.path.isabs(blog):
        blog = os.path.join(ROOT, "target_v2", blog)
    if not os.path.exists(blog):
        raise SystemExit("[FAIL] 成品不存在: %s" % blog)
    ledger_blocks = len(json.load(open(LEDGER, encoding="utf-8"))
                        .get(args.lid, {}).get("blocks", []))
    if args.inject:
        # 前置守卫：占位符必须每个 idx 只出现一次。
        # 正文散文里写 `@@BLOCK:4@@` 这种字面量的话，注入器会把代码再插一遍，
        # 成品里就出现重复代码 + 假标题，注入后才发现就晚了。
        body = open(blog, encoding="utf-8").read()
        dup = []
        for b in json.load(open(LEDGER, encoding="utf-8")).get(args.lid, {}).get("blocks", []):
            idx = b.get("idx")
            # 只认注入器真正会替换的形式 @@BLOCK:N@@（无尾 @@ 的写法注入器不理，
            # 而且它是 @@BLOCK:N@@ 的子串，用 count 会重复计数）。
            n = len(re.findall(r"@@BLOCK:%s@@" % re.escape(str(idx)), body))
            if n > 1:
                dup.append((idx, n))
        if dup:
            print("[FAIL] 占位符出现多次，注入会重复插代码：%s" % dup)
            print("       请让写手把散文里的 `@@BLOCK:idx@@` 字面量改成文字指代（如「上面那段启动脚本」）")
            return 1

        bak = blog + ".bak-preinject-" + datetime.datetime.now().strftime("%Y%m%d%H%M%S")
        shutil.copy2(blog, bak)
        rc = _run([PY, os.path.join(SCRIPTS, "ai_agent_inject_ledger.py"),
                   blog, args.lid, LEDGER])
        if rc != 0:
            print("[FAIL] 注入失败，备份在 %s" % os.path.basename(bak))
            return 1
    rc = cmd_check(args)
    if rc != 0:
        print("[FAIL] 双门禁未过，未写回断点")
        return 1
    size = os.path.getsize(blog)
    write_back(args.lid, "done", "%s（%d B，账本 %d 块）" % (rel, size, ledger_blocks))
    del_running(args.lid)
    print("[OK] %s 完成：%s（%d B）" % (args.lid, rel, size))
    return 0


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("status")
    p.add_argument("--n", type=int, default=12)
    p.set_defaults(func=cmd_status)

    p = sub.add_parser("next")
    p.add_argument("--n", type=int, default=1)
    p.add_argument("--apply", action="store_true")
    p.set_defaults(func=cmd_next)

    p = sub.add_parser("prompt")
    p.add_argument("lids", nargs="+")
    p.add_argument("--focus", default="auto")
    p.add_argument("--size", default="26~36")
    p.add_argument("--out-dir", default="/tmp/ai_agent_dispatch")
    p.add_argument("--pack-dir", default="/tmp/ai_agent_rw")
    p.set_defaults(func=cmd_prompt)

    p = sub.add_parser("plan")
    p.add_argument("--n", type=int, default=4)
    p.add_argument("--size", default="26~36")
    p.add_argument("--out-dir", default="/tmp/ai_agent_dispatch")
    p.add_argument("--pack-dir", default="/tmp/ai_agent_rw")
    p.set_defaults(func=cmd_plan)

    p = sub.add_parser("dispatch")
    p.add_argument("lid")
    p.add_argument("--pack-dir", default="/tmp/ai_agent_rw")
    p.set_defaults(func=cmd_dispatch)

    p = sub.add_parser("mark")
    p.add_argument("lids", nargs="+")
    p.set_defaults(func=cmd_mark)

    p = sub.add_parser("reclaim")
    p.set_defaults(func=cmd_reclaim)

    p = sub.add_parser("salvage")
    p.add_argument("--lids", nargs="*", default=None)
    p.set_defaults(func=cmd_salvage)

    p = sub.add_parser("harvest")
    p.add_argument("--lids", nargs="*", default=None)
    p.set_defaults(func=cmd_harvest)

    p = sub.add_parser("prepare")
    p.add_argument("lid")
    p.add_argument("--out-dir", default="/tmp/ai_agent_rw")
    p.add_argument("--force", action="store_true")
    p.set_defaults(func=cmd_prepare)

    p = sub.add_parser("check")
    p.add_argument("lid")
    p.add_argument("--rel")
    p.set_defaults(func=cmd_check)

    p = sub.add_parser("finalize")
    p.add_argument("lid")
    p.add_argument("--rel")
    p.add_argument("--no-inject", dest="inject", action="store_false")
    p.set_defaults(func=cmd_finalize, inject=True)

    args = ap.parse_args()
    raise SystemExit(args.func(args) or 0)


if __name__ == "__main__":
    main()
