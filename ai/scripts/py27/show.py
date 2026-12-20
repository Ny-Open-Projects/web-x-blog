"""show.py [--run] <编号或路径>...：打印卡片正文（去 front-matter），--run 时附上实跑输出尾部。"""
import os
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import PY, ROOT, card_path, extract_blocks  # noqa: E402

import re  # noqa: E402


def _norm(x):
    return re.sub(r"[\s，,。.；;：:（）()「」【】?？!！`\"']|提示", "", x)


def fup(body):
    """复盘追问的提示若与对应追问答法一致就不重复打印，只留不一致或对不上的。"""
    if "## 复盘追问" not in body:
        return body.strip()
    head, tail = body.split("## 复盘追问", 1)
    qs = [l for l in tail.split("\n") if l.startswith("- ")]
    m = re.search(r"\*\*追问\*\*[：:]\s*\n(.*?)(?:\n\n|\n---|\n\n##)", head, re.S)
    answers = [l for l in (m.group(1).split("\n") if m else []) if l.startswith("- ")]
    keep = []
    for i, q in enumerate(qs):
        hint = q.split("（提示：", 1)[1] if "（提示：" in q else ""
        a = answers[i] if i < len(answers) else ""
        hn, an = _norm(hint), _norm(a)
        if not hint or not (hn and an and (hn in an or an in hn)):
            keep.append(q)
    out = head.strip()
    if keep or len(qs) != len(answers):
        out += "\n\n## 复盘追问(与追问不一致或对不上的)" + ("" if len(qs) == len(answers) else f" [追问 {len(answers)} 条 / 复盘 {len(qs)} 条]") + "\n" + "\n".join(keep)
    return out


run = "--run" in sys.argv
args = [a for a in sys.argv[1:] if a != "--run"]
tail = int(os.environ.get("PY27_SHOW_OUT", "24"))
for a in args:
    path = card_path(a) if not a.endswith(".md") else (a if os.path.isabs(a) else os.path.join(ROOT, a.lstrip("./")))
    text = open(path, encoding="utf-8").read()
    body = text.split("---", 2)[2] if text.startswith("---") else text
    print("\n" + "#" * 8, os.path.basename(path), f"({len(body)} 字符)")
    print(fup(body))
    if run:
        code = next((c for lang, c in extract_blocks(text) if lang == "python"), None)
        if code is None:
            print("    (没有 python 块)")
            continue
        d = tempfile.mkdtemp(prefix="py27show_")
        p = os.path.join(d, "card.py")
        open(p, "w", encoding="utf-8").write(code)
        env = dict(os.environ, MPLCONFIGDIR=d, PYTHONDONTWRITEBYTECODE="1", PYTHONIOENCODING="utf-8")
        try:
            r = subprocess.run([PY, p], capture_output=True, text=True, timeout=float(os.environ.get("PY27_LIMIT", "120")),
                               stdin=subprocess.DEVNULL, cwd=d, env=env)
            print(f"    ---- 实跑 rc={r.returncode} ----")
            for line in r.stdout.strip().splitlines()[-tail:]:
                print("    " + line[:200])
            if r.returncode:
                print("    STDERR:", "\n".join(r.stderr.strip().splitlines()[-5:]))
        except subprocess.TimeoutExpired:
            print("    ---- 实跑超时 ----")
