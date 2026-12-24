#!/usr/bin/env python3
"""生成 5 路并行 worker 简报与任务队列（只读台账/组文件，不改卡片）。"""
import os
import re
import sys

ROOT = '/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview'
HERE = os.path.join(ROOT, 'ai/factcheck/r3/closure/parallel')
LEDGER = os.path.join(ROOT, 'ai/factcheck/r3/closure/doubts-triage.tsv')
GROUPS = os.path.join(ROOT, 'ai/factcheck/r3/groups')
FOCUS = os.path.join(ROOT, 'ai/factcheck/r3/focus')
WORKERS = 5
START_GROUP = int(sys.argv[1]) if len(sys.argv) > 1 else 127
END_GROUP = int(sys.argv[2]) if len(sys.argv) > 2 else 212


def doubt_cids():
    out = {}
    with open(LEDGER, encoding='utf-8') as f:
        for line in f:
            cols = line.rstrip('\n').split('\t')
            if len(cols) >= 3 and re.fullmatch(r'g\d{3}', cols[1]):
                out.setdefault(cols[1], []).append(cols[2])
    return out


def expand_cids(cids):
    """展开台账里 'TST-943/944'、'WCN-080/081/082' 这类合并卡号。"""
    out = []
    seen = set()
    for c in cids:
        parts = [c]
        if '/' in c:
            head, *tails = c.split('/')
            m = re.fullmatch(r'([A-Z]+-\d+)', head)
            if m:
                prefix = re.sub(r'\d+$', '', head)
                parts = [head] + [prefix + t for t in tails]
        for p in parts:
            if p not in seen:
                seen.add(p)
                out.append(p)
    return out


def next_report_no():
    nos = []
    for fn in os.listdir(FOCUS):
        m = re.fullmatch(r'REPORT-P4-DOUBTS-(\d+)\.md', fn)
        if m:
            nos.append(int(m.group(1)))
    return max(nos, default=0) + 1


def main():
    doubts = doubt_cids()
    report_no = next_report_no()
    assignments = {i: [] for i in range(1, WORKERS + 1)}
    queue_rows = []
    for gi, g in enumerate(range(START_GROUP, END_GROUP + 1)):
        gname = f'g{g}'
        gp = os.path.join(GROUPS, f'{gname}.txt')
        assert os.path.exists(gp), gp
        cards = sum(1 for l in open(gp, encoding='utf-8') if l.strip())
        cids = expand_cids(doubts.get(gname, []))
        w = (gi % WORKERS) + 1
        assignments[w].append((gname, report_no, cids, cards))
        queue_rows.append((gname, w, report_no, cards, len(cids)))
        report_no += 1

    # 队列表
    with open(os.path.join(HERE, 'queue.tsv'), 'w', encoding='utf-8') as f:
        f.write('group\tworker\ttitle\treport_no\tcards\tdoubts\n')
        for g, w, rn, cards, dn in queue_rows:
            f.write(f'{g}\t{w}\t前端{w}\t{rn}\t{cards}\t{dn}\n')

    template = open(os.path.join(HERE, 'worker-template.md'), encoding='utf-8').read()
    for w, items in assignments.items():
        title = f'前端{w}'
        lines = [
            '| 组 | 报告编号 | 存疑条数 | 组内卡数 | 存疑卡号 |',
            '|---|---:|---:|---:|---|',
        ]
        for g, rn, cids, cards in items:
            lines.append(f'| {g} | {rn} | {len(cids)} | {cards} | {", ".join(cids) if cids else "（无）"} |')
        body = template.replace('{{WORKER}}', str(w)).replace('{{TITLE}}', title)
        body = body.replace('{{ASSIGNMENT_TABLE}}', '\n'.join(lines))
        body = body.replace('{{FIRST_GROUP}}', items[0][0] if items else '（无）')
        with open(os.path.join(HERE, f'worker-{w}.md'), 'w', encoding='utf-8') as f:
            f.write(body)
    print(f'dispatched {len(queue_rows)} groups to {WORKERS} workers, reports {queue_rows[0][2]}..{queue_rows[-1][2]}')


if __name__ == '__main__':
    main()
