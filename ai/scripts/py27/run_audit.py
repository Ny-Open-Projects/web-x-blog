"""run_audit.py：全库机检 —— 每张卡的 python 块在空目录里编译并独立实跑。

    python3 run_audit.py [--workers 4] [--limit 150] [--retry-limit 900] [--only 编号,编号]

结果追加到 ai/memory/py27-audit/machine_check.tsv：path / sha1 / rc / 秒 / 轮次 / 备注。
同一份内容（sha1 相同）已有 rc=0 的记录就跳过，可断点续跑。并行跑失败或超时的卡，
最后再串行重试一次（固定端口的卡并行会打架），仍失败的才算真失败。
"""
import hashlib
import os
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ProcessPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import PY, ROOT, STATE, all_cards, python_block, qid_of, rel  # noqa: E402

TSV = os.path.join(STATE, "machine_check.tsv")
HEADER = "path\tsha1\trc\tsecs\tround\tnote"


def block_of(path):
    """没有 python 块的纯文字卡返回 None。"""
    try:
        return python_block(path)
    except ValueError:
        return None


def check(args):
    path, limit = args
    code = block_of(path)
    if code is None:
        return path, "-", 0, 0.0, "纯文字卡, 无代码块"
    sha = hashlib.sha256(code.encode()).hexdigest()[:16]
    d = tempfile.mkdtemp(prefix="py27audit_")
    p = os.path.join(d, "card.py")
    open(p, "w", encoding="utf-8").write(code)
    env = dict(os.environ, MPLCONFIGDIR=d, PYTHONDONTWRITEBYTECODE="1", PYTHONIOENCODING="utf-8")
    t0 = time.time()
    try:
        compile(code, p, "exec")
    except SyntaxError as e:
        return path, sha, 2, 0.0, "SyntaxError: " + str(e)[:160]
    try:
        r = subprocess.run([PY, p], capture_output=True, text=True, timeout=limit,
                           stdin=subprocess.DEVNULL, cwd=d, env=env)
    except subprocess.TimeoutExpired:
        return path, sha, 124, limit, "超时"
    err = r.stderr.strip().splitlines()
    return path, sha, r.returncode, time.time() - t0, (err[-1][:200] if r.returncode and err else "")


def known_ok():
    ok = set()
    if os.path.exists(TSV):
        for line in open(TSV, encoding="utf-8").read().split("\n")[1:]:
            f = line.split("\t")
            if len(f) >= 3 and f[2] == "0":
                ok.add((f[0], f[1]))
    return ok


def main():
    workers = int(sys.argv[sys.argv.index("--workers") + 1]) if "--workers" in sys.argv else 4
    limit = float(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else 150
    retry_limit = float(sys.argv[sys.argv.index("--retry-limit") + 1]) if "--retry-limit" in sys.argv else 900
    cards = all_cards()
    if "--only" in sys.argv:
        want = set(sys.argv[sys.argv.index("--only") + 1].split(","))
        cards = [c for c in cards if qid_of(c) in want]
    os.makedirs(STATE, exist_ok=True)
    if not os.path.exists(TSV):
        open(TSV, "w").write(HEADER + "\n")
    done = known_ok()
    todo = []
    for c in cards:
        code = block_of(c)
        if code is None:
            continue
        sha = hashlib.sha256(code.encode()).hexdigest()[:16]
        if (rel(c), sha) not in done:
            todo.append(c)
    print(f"卡片 {len(cards)}，已通过 {len(cards) - len(todo)}，待检 {len(todo)}", flush=True)
    bad = []
    t0 = time.time()
    with open(TSV, "a", encoding="utf-8") as f, ProcessPoolExecutor(workers) as ex:
        for i, res in enumerate(ex.map(check, [(c, limit) for c in todo], chunksize=8)):
            path, sha, rc, secs, note = res
            f.write("\t".join([rel(path), sha, str(rc), "%.1f" % secs, "并行", note]) + "\n")
            if rc:
                bad.append(path)
            if (i + 1) % 200 == 0:
                f.flush()
                print(f"  并行 {i + 1}/{len(todo)}，失败或超时 {len(bad)}，{time.time() - t0:.0f}s", flush=True)
    print(f"并行结束：{len(todo)} 张，{time.time() - t0:.0f}s，需重试 {len(bad)}", flush=True)
    still = []
    with open(TSV, "a", encoding="utf-8") as f:
        for path in bad:
            path, sha, rc, secs, note = check((path, retry_limit))
            f.write("\t".join([rel(path), sha, str(rc), "%.1f" % secs, "串行重试", note]) + "\n")
            if rc:
                still.append((rel(path), rc, secs, note))
                print("  仍失败:", rel(path), rc, "%.0fs" % secs, note, flush=True)
    print(f"机检完成：{len(cards)} 张，最终失败 {len(still)} 张")


if __name__ == "__main__":
    main()
