#!/usr/bin/env python3
"""主会话专用：全库复扫 + 精确暂存单个 READY 批次 + 提交推送。

用法：python3 commit_group.py g127
"""
import os
import subprocess
import sys

ROOT = '/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview'
REPO = '/Users/Wang/Code/github/web-x-blog'
HERE = os.path.join(ROOT, 'ai/factcheck/r3/closure/parallel')
FOCUS = os.path.join(ROOT, 'ai/factcheck/r3/focus')
AUDIT = os.path.join(HERE, 'tools/audit_all.js')


def run(cmd, cwd=REPO, env=None, capture=False):
    return subprocess.run(cmd, cwd=cwd, env=env, check=True, text=True, capture_output=capture)


def main():
    if len(sys.argv) != 2:
        print('usage: python3 commit_group.py gNNN')
        sys.exit(2)
    group = sys.argv[1]
    rows = [l.rstrip('\n').split('\t') for l in open(os.path.join(HERE, 'queue.tsv'), encoding='utf-8') if l.strip()][1:]
    entry = next((r for r in rows if r[0] == group), None)
    if not entry:
        print(f'group {group} not in queue.tsv')
        sys.exit(1)
    _, worker, title, rn, cards, doubts = entry
    touched_path = f'/tmp/touched_{group}.txt'
    report_path = os.path.join(FOCUS, f'REPORT-P4-DOUBTS-{rn}.md')
    if not os.path.exists(touched_path):
        print(f'missing {touched_path}')
        sys.exit(1)
    if not os.path.exists(report_path):
        print(f'missing {report_path}')
        sys.exit(1)
    touched = sorted({l.strip() for l in open(touched_path, encoding='utf-8') if l.strip()})
    for p in touched:
        if not os.path.exists(p):
            print(f'missing touched file: {p}')
            sys.exit(1)
    # touched 里若某文件最终内容与 HEAD 相同（空改动/no-op），git add 不会产生暂存条目，需先从期望集合剔除
    changed = [p for p in touched if subprocess.run(['git', 'diff', '--quiet', 'HEAD', '--', p], cwd=REPO).returncode != 0]
    noop = [p for p in touched if p not in changed]
    if noop:
        print('no-op touched skipped:', [os.path.basename(x) for x in noop])
    expected = sorted({os.path.relpath(p, REPO) for p in changed} | {os.path.relpath(report_path, REPO)})

    env = dict(os.environ, NODE_OPTIONS='')
    audit = run(['node', AUDIT], cwd=ROOT, env=env, capture=True)
    first = audit.stdout.splitlines()[0] if audit.stdout else ''
    print('audit:', first)
    if 'fails 0' not in first:
        print(audit.stdout)
        sys.exit('全库复扫存在失败，终止提交')

    # 确认暂存区当前干净，避免带入无关改动
    staged = [x for x in run(['git', 'diff', '--cached', '--name-only', '-z'], capture=True).stdout.split('\0') if x]
    if staged:
        sys.exit(f'暂存区已有未提交内容，先清理: {staged[:5]}')

    for p in changed + [report_path]:
        run(['git', 'add', '--', p])
    actual = sorted(x for x in run(['git', 'diff', '--cached', '--name-only', '-z'], capture=True).stdout.split('\0') if x)
    if actual != expected:
        sys.exit(f'暂存集合不一致\nactual={actual}\nexpected={expected}')

    msg = f'fix(fe26): r3 P4 存疑逐条裁决并行批 {group}（{title}，{len(changed)} 卡修复+报告{rn}）'
    print(msg)
    run(['git', 'commit', '-m', msg, '--no-verify'])
    run(['git', 'push'], capture=True)
    print(f'pushed {group} (report {rn})')


if __name__ == '__main__':
    main()
