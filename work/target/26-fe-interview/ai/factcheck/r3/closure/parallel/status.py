#!/usr/bin/env python3
"""查看 5 路并行 worker 的批次状态（READY / COMMITTED / PENDING）。"""
import os
import subprocess

ROOT = '/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview'
REPO = '/Users/Wang/Code/github/web-x-blog'
HERE = os.path.join(ROOT, 'ai/factcheck/r3/closure/parallel')
FOCUS = os.path.join(ROOT, 'ai/factcheck/r3/focus')


def main():
    rows = [l.rstrip('\n').split('\t') for l in open(os.path.join(HERE, 'queue.tsv'), encoding='utf-8') if l.strip()][1:]
    log = subprocess.check_output(['git', '-C', REPO, 'log', '--oneline', '-n', '400'], text=True)
    committed = {r[0] for r in rows if f' {r[0]}（' in log or f' {r[0]}(' in log}
    by_worker = {}
    for g, w, title, rn, cards, doubts in rows:
        touched = f'/tmp/touched_{g}.txt'
        n_touch = len({l.strip() for l in open(touched, encoding='utf-8') if l.strip()}) if os.path.exists(touched) else 0
        report = f'REPORT-P4-DOUBTS-{rn}.md'
        has_report = os.path.exists(os.path.join(FOCUS, report))
        if g in committed:
            st = 'COMMITTED'
        elif has_report and n_touch > 0:
            st = 'READY'
        elif n_touch > 0 or has_report:
            st = 'WORKING'
        else:
            st = 'PENDING'
        by_worker.setdefault(title, []).append((g, rn, st, n_touch, has_report))
    for title in sorted(by_worker, key=lambda x: int(x[-1])):
        items = by_worker[title]
        c = sum(1 for x in items if x[2] == 'COMMITTED')
        r = sum(1 for x in items if x[2] == 'READY')
        p = len(items) - c - r
        print(f'{title}: total={len(items)} committed={c} ready={r} pending/working={p}')
        for g, rn, st, n_touch, has_report in items:
            print(f'  {g}  report={rn}  {st:9s}  touched={n_touch}  report_file={has_report}')
    print('----')
    ready = [r[0] for r in rows if r[0] not in committed
             and os.path.exists(f'/tmp/touched_{r[0]}.txt')
             and os.path.exists(os.path.join(FOCUS, f'REPORT-P4-DOUBTS-{r[2]}.md'))]
    print('commit queue (ascending):', ', '.join(ready) if ready else '(none)')


if __name__ == '__main__':
    main()
