"""ledger.py：语义核查的问题台账与断点（数据在 ai/memory/py27-audit/，不放 /tmp）。

    python3 ledger.py add <分片>            从标准输入读问题行，逐行: <编号> | 【高|中|低|存疑】 | <问题> | <建议>（制表符分隔也认）
    python3 ledger.py mark <分片|all> <编号>...   把这些卡在该分片的问题标为已处理
    python3 ledger.py open [分片] [高|中|低|存疑]  列出未处理问题
    python3 ledger.py stat                  各分片问题数与已审卡数
    python3 ledger.py done <分片> <编号>...  记已审（没问题也要记）
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import STATE, card_path, qid_of, rel  # noqa: E402

FINDINGS = os.path.join(STATE, "findings.tsv")
DONE = os.path.join(STATE, "done")
HEADER = "rep\tpath\tqid\tsev\tproblem\tsuggestion\tstatus"


def rows():
    if not os.path.exists(FINDINGS):
        return []
    out = []
    for line in open(FINDINGS, encoding="utf-8").read().split("\n"):
        if not line or line.startswith("rep\t"):
            continue
        rep, path, qid, sev, problem, suggestion, status = line.split("\t")
        out.append(dict(rep=rep, path=path, qid=qid, sev=sev, problem=problem, suggestion=suggestion, status=status))
    return out


def append(rs):
    os.makedirs(STATE, exist_ok=True)
    with open(FINDINGS, "a", encoding="utf-8") as f:
        if not os.path.exists(FINDINGS) or os.path.getsize(FINDINGS) == 0:
            f.write(HEADER + "\n")
        for r in rs:
            f.write("\t".join([r["rep"], r["path"], r["qid"], r["sev"], r["problem"], r["suggestion"], r["status"]]) + "\n")


def done_set():
    done = set()
    if os.path.isdir(DONE):
        for fn in os.listdir(DONE):
            done |= {qid_of(l.strip()) for l in open(os.path.join(DONE, fn), encoding="utf-8") if l.strip()}
    return done


def parse_line(line):
    """一行一条：<编号> | 【高|中|低|存疑】 | <问题> | <建议>。制表符分隔的行（子代理报告的格式）也认。"""
    parts = line.split("\t", 3)
    if len(parts) < 4:
        parts = line.split("|", 3)
    assert len(parts) == 4, f"台账行不是四段（编号 | 严重度 | 问题 | 建议）：{line[:80]}"
    qid, sev, problem, suggestion = [x.strip() for x in parts]
    return dict(qid=qid, sev=sev.strip("【】"), problem=problem, suggestion=suggestion)


def done_add(rep, qids):
    os.makedirs(DONE, exist_ok=True)
    have = done_set()
    with open(os.path.join(DONE, rep + ".done"), "a", encoding="utf-8") as f:
        for q in qids:
            if q not in have:
                f.write("./" + rel(card_path(q)) + "\n")


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "stat"
    if cmd == "add":
        rep = sys.argv[2]
        rs = []
        for line in sys.stdin.read().split("\n"):
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            r = parse_line(line)
            rs.append(dict(rep=rep, path=rel(card_path(r["qid"])), status="open", **r))
        append(rs)
        done_add(rep, sorted({r["qid"] for r in rs}))
        print(f"{rep}: 新增 {len(rs)} 条")
    elif cmd == "mark":
        rep, qids = sys.argv[2], sys.argv[3:]
        rs = rows()
        n = 0
        for r in rs:
            if r["qid"] in qids and rep in ("all", r["rep"]) and r["status"] == "open":
                r["status"], n = "done", n + 1
        open(FINDINGS, "w", encoding="utf-8").write(HEADER + "\n" + "".join(
            "\t".join([r["rep"], r["path"], r["qid"], r["sev"], r["problem"], r["suggestion"], r["status"]]) + "\n" for r in rs))
        print(f"标记已处理 {n} 条 ->", " ".join(qids))
    elif cmd == "open":
        rep = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] not in ("高", "中", "低", "存疑") else "all"
        sev = sys.argv[3] if len(sys.argv) > 3 else (sys.argv[2] if sys.argv[2:3] and sys.argv[2] in ("高", "中", "低", "存疑") else "all")
        n = 0
        for r in rows():
            if r["status"] == "open" and rep in ("all", r["rep"]) and sev in ("all", r["sev"]):
                n += 1
                print(f"{r['rep']}\t{r['qid']}\t【{r['sev']}】\t{r['problem']}\n    建议：{r['suggestion']}")
        print(f"-- 未处理 {n} 条")
    elif cmd == "done":
        done_add(sys.argv[2], sys.argv[3:])
        print("已记", len(sys.argv[3:]), "张")
    else:
        rs = rows()
        reps = sorted({r["rep"] for r in rs})
        done = done_set()
        print("分片\t未处理\t已处理\t已审卡(含无问题)")
        for rep in reps:
            o = sum(1 for r in rs if r["rep"] == rep and r["status"] == "open")
            d = sum(1 for r in rs if r["rep"] == rep and r["status"] == "done")
            print(f"{rep}\t{o}\t{d}\t-")
        print(f"台账累计 {len(rs)} 条；已审卡编号 {len(done)} 个")


if __name__ == "__main__":
    main()
