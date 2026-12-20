"""out.py <qid>...：在空目录里独立实跑卡片的 python 块，打印标准输出尾部。

环境变量：PY27_LIMIT 超时秒（默认 90）；PY27_OUT 输出尾部行数（默认 40）；
PY27_HEAD=1 时另外打印 stdout 头部（出错时看得到已打印的内容）。
"""
import os
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import PY, card_path, python_block  # noqa: E402

N = int(os.environ.get("PY27_OUT", "40"))
LIMIT = float(os.environ.get("PY27_LIMIT", "90"))
HEAD = os.environ.get("PY27_HEAD") == "1"

for qid in sys.argv[1:]:
    code = python_block(card_path(qid))
    d = tempfile.mkdtemp(prefix="py27out_")
    p = os.path.join(d, "card.py")
    open(p, "w", encoding="utf-8").write(code)
    env = dict(os.environ, MPLCONFIGDIR=d, PYTHONDONTWRITEBYTECODE="1", PYTHONIOENCODING="utf-8")
    try:
        r = subprocess.run([PY, p], capture_output=True, text=True, timeout=LIMIT,
                           stdin=subprocess.DEVNULL, cwd=d, env=env)
    except subprocess.TimeoutExpired:
        print(f"===== {qid} 超时 >{LIMIT:.0f}s")
        continue
    out = r.stdout.strip().splitlines()
    print(f"===== {qid} rc={r.returncode}")
    for line in (out[:10] if HEAD else []) + out[-N:]:
        print("   ", line[:230])
    if r.returncode:
        print("   STDERR:", "\n".join(r.stderr.strip().splitlines()[-6:]))
