#!/usr/bin/env python3
"""27 号课：标点排版统一 + hexo front-matter 加固。

    python3 ai/scripts/py27/polish.py stats    # 只读统计 + 不变量预检
    python3 ai/scripts/py27/polish.py sample   # 随机打印改动前后对照（不落盘）
    python3 ai/scripts/py27/polish.py apply    # 落盘，每张写前核对不变量

规则（只作用于正文散文段；front-matter、围栏代码、行内代码、URL 一律跳过）：
- R1 全角标点后面的空格，若下一个有效字符是汉字（中间可隔 ** 等标记）则删掉；
      后面是英文 / 数字 / 行内代码的空格保留（中英混排惯例）
- R2 英文词、数字、右括号后面的半角逗号，后面紧跟汉字时改成全角「，」（`str, 性能` → `str，性能`）
- R3 半角分号后面紧跟汉字时改成全角「；」（`casefold);数字` → `casefold)；数字`）
      汉字后面的半角逗号不动（`(词, 词频)` 这类代码式写法）；冒号、问号、感叹号也不动，
      它们有 `IP:端口`、SQL 的 `?` 占位符、`!s` 转换这类记号用法，机械改会改错
- 标题（front-matter title）过同一套规则，并加双引号（js-yaml 解析 `[Q1] xx` 这种裸标题会出错）
- 正文含 {{ 或 {% 的卡加 disableNunjucks: true
"""
import json
import random
import re
import sys
from pathlib import Path

ROOT = Path("/Users/Wang/Code/github/web-x-blog")
CARDS = ROOT / "work/27.py-interview-3000/target"
HAN = r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]"
FW = "，。；：？！、）】」』"
R1 = re.compile(r"([" + FW + r"])[ \t]+(?=(?:\*\*|__|\*|_)*" + HAN + ")")
R2 = re.compile(r"(?<=[A-Za-z0-9_\)\]\}%'\"])[ \t]?,[ \t]?(?=" + HAN + ")")
R3 = re.compile(r"[ \t]*;[ \t]*(?=" + HAN + ")")
PROTECT = re.compile(
    r"`+[^`\n]*`+|https?://[^\s)>\]）」』，。；：？！、]+|www\.[^\s)>\]）」』，。；：？！、]+"
)
OPEN_FENCE = re.compile(r"^(\s*)(`{3,}|~{3,})(.*)$")
FOLD = str.maketrans({"，": ",", "；": ";"})


def all_cards():
    return sorted(p for p in CARDS.glob("0*/*.md"))


def split_fm(text):
    """返回 (front_matter 块含首尾 ---, 正文)。没有标准 front-matter 时第一项为空串。"""
    if text.startswith("---\n"):
        end = text.find("\n---\n", 3)
        if end >= 0:
            return text[: end + 5], text[end + 5:]
    return "", text


def tokenize(body):
    """正文 → [(kind, text)]，kind ∈ prose / code / inline / url。
    各段按顺序拼回去必须等于原正文（check 里会断言）。code 含围栏行本身。"""
    lines = body.splitlines(keepends=True)
    out, buf = [], []
    i, n = 0, len(lines)
    while i < n:
        m = OPEN_FENCE.match(lines[i])
        if m:
            if buf:
                out.append(("prose", "".join(buf)))
                buf = []
            close = re.compile(r"[ \t]*" + re.escape(m.group(2)[0]) + r"{3,}[ \t]*\r?\n?\Z")
            j = i + 1
            while j < n and not close.fullmatch(lines[j]):
                j += 1
            end = j if j < n else n - 1
            out.append(("code", "".join(lines[i : end + 1])))
            i = end + 1
            continue
        buf.append(lines[i])
        i += 1
    if buf:
        out.append(("prose", "".join(buf)))
    out2 = []
    for kind, text in out:
        if kind != "prose":
            out2.append((kind, text))
            continue
        pos = 0
        for mm in PROTECT.finditer(text):
            if mm.start() > pos:
                out2.append(("prose", text[pos:mm.start()]))
            out2.append(("inline" if mm.group(0)[0] == "`" else "url", mm.group(0)))
            pos = mm.end()
        if pos < len(text):
            out2.append(("prose", text[pos:]))
    return out2


def fix_prose(text):
    new = R1.sub(r"\1", text)
    new = R2.sub("，", new)

    def semi(m):
        # HTML 实体（&nbsp; &#123;）里的分号不动
        if re.search(r"&(?:[A-Za-z]+|#\d+)$", new[: m.start()]):
            return m.group(0)
        return "；"

    return R3.sub(semi, new)


def plan(path):
    """返回 (old, new, stats)。不需要改时 new == old。"""
    old = path.read_text(encoding="utf-8")
    fm, body = split_fm(old)
    st = {"r1": 0, "r2": 0, "r3": 0, "title": 0, "nunjucks": 0}
    segs = tokenize(body)
    assert "".join(t for _, t in segs) == body, "分段没有还原出原文"
    new_segs = []
    for kind, seg in segs:
        if kind != "prose":
            new_segs.append(seg)
            continue
        st["r1"] += sum(1 for _ in R1.finditer(seg))
        st["r2"] += sum(1 for _ in R2.finditer(seg))
        st["r3"] += sum(1 for _ in R3.finditer(seg))
        new_segs.append(fix_prose(seg))
    new_body = "".join(new_segs)
    new_fm = fm
    if fm:
        lines = fm.split("\n")  # 首项 ---，末项 ""，倒数第二项 ---
        for idx, line in enumerate(lines):
            if line.startswith("title:"):
                raw = line[len("title:"):].strip()
                quoted = raw.startswith('"')
                if quoted:
                    raw = json.loads(raw)
                new_val = fix_prose(raw)
                if new_val != raw or not quoted:
                    lines[idx] = "title: " + json.dumps(new_val, ensure_ascii=False)
                    st["title"] = 1
                break
        if ("{{" in old or "{%" in old) and not any(
            l.startswith("disableNunjucks") for l in lines
        ):
            lines.insert(len(lines) - 2, "disableNunjucks: true")
            st["nunjucks"] = 1
        new_fm = "\n".join(lines)
    return old, new_fm + new_body, st


def check(old, new):
    """不变量：分段能还原原文；分段结构不变；代码 / 行内代码 / URL 逐段相同；
    散文段只少空白、或只是半角逗号 / 分号换成了全角；front-matter 除 title、disableNunjucks 外逐行相同。"""
    ofm, obody = split_fm(old)
    nfm, nbody = split_fm(new)
    ot, nt = tokenize(obody), tokenize(nbody)
    if "".join(t for _, t in ot) != obody or "".join(t for _, t in nt) != nbody:
        return "分段没有还原出原文"
    if [k for k, _ in ot] != [k for k, _ in nt]:
        return "分段结构变了"

    def fold(s):
        return re.sub(r"\s+", "", s).translate(FOLD)

    for (k, a), (_, b) in zip(ot, nt):
        if k != "prose":
            if a != b:
                return "代码 / URL 段被改动"
        elif fold(a) != fold(b):
            return "散文段出现了规则以外的改动"
    if ofm or nfm:
        ol = [l for l in ofm.split("\n") if not l.startswith(("title:", "disableNunjucks"))]
        nl = [l for l in nfm.split("\n") if not l.startswith(("title:", "disableNunjucks"))]
        if ol != nl:
            return "front-matter 其它字段被改动"
    return ""


def run_all():
    keys = ("r1", "r2", "r3", "title", "nunjucks", "changed", "bad")
    tot = dict.fromkeys(keys, 0)
    for p in all_cards():
        old, new, st = plan(p)
        tot["changed"] += new != old
        for k in ("r1", "r2", "r3", "title", "nunjucks"):
            tot[k] += st[k]
        err = check(old, new)
        if err:
            tot["bad"] += 1
            print("不变量失败:", p.name[:44], err)
    return tot


def cmd_stats():
    print(run_all())


def cmd_sample(n=12, seed=5):
    random.seed(seed)
    pool, titles = [], []
    for p in all_cards():
        old, new, st = plan(p)
        if not (st["r2"] or st["r3"]):
            continue
        ofm, obody = split_fm(old)
        nfm, nbody = split_fm(new)
        if st["title"] and len(titles) < 5:
            titles.append((ofm.split("\n")[1], nfm.split("\n")[1]))
        for (k, a), (_, b) in zip(tokenize(obody), tokenize(nbody)):
            if k == "prose" and a != b:
                pool.append((p.name[:30], a.strip()[:110], b.strip()[:110]))
    random.shuffle(pool)
    print(f"改动样例池 {len(pool)}")
    for name, a, b in pool[:n]:
        print(f"--- {name}\n  旧 {a}\n  新 {b}")
    print("==== 标题 ====")
    for a, b in titles:
        print(f"  旧 {a}\n  新 {b}")


def cmd_apply():
    changed = fails = 0
    for p in all_cards():
        old, new, st = plan(p)
        if new == old:
            continue
        err = check(old, new)
        if err:
            fails += 1
            print("拒绝写入:", p.name[:44], err)
            continue
        p.write_text(new, encoding="utf-8")
        changed += 1
    print(f"已改 {changed} 张，拒绝 {fails} 张")
    return 1 if fails else 0


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "stats"
    if cmd == "stats":
        cmd_stats()
    elif cmd == "sample":
        cmd_sample()
    elif cmd == "apply":
        sys.exit(cmd_apply())
    else:
        sys.exit(f"未知子命令: {cmd}")
