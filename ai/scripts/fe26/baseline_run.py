#!/usr/bin/env python3
"""修前复现：把一组题卡临时换回 before 备份，跑指定断言，再把修后的卡还原并逐字节校验。

用法（仓库根目录）：python3 ai/scripts/fe26/baseline_run.py 151 a b c
  - 备份目录：ai/backups/fe26/before/g<N>/（splice.py 落盘的修前版本）
  - 断言文件：ai/scripts/fe26/tests/g<N><段>.js，输出写到 ai/backups/fe26/run/g<N>.baseline-<段>.txt
  - 跑完还原成修后的内容并逐字节比对；任何一步出错都走 finally 还原，最后核对备份目录没被动过
"""
import glob
import os
import subprocess
import sys

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
CARDS = os.path.join(REPO, 'work/target/26-fe-interview')
BEFORE = 'ai/backups/fe26/before/g{}/'
RUN = 'ai/backups/fe26/run/'


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    group = sys.argv[1].lstrip('g')
    segs = sys.argv[2:]
    before_dir = os.path.join(REPO, BEFORE.format(group).rstrip('/'))
    if not os.path.isdir(before_dir):
        sys.exit(f'没有备份目录：{before_dir}')
    # 卡号（去掉标题部分）→ 修前文件；同名多份时取第一份并提示
    swaps = []
    for bak in sorted(glob.glob(os.path.join(before_dir, '*.md'))):
        stem = '-'.join(os.path.basename(bak).split('-')[:2]) + '-'   # NODE-1000-…
        hits = [p for p in glob.glob(os.path.join(CARDS, '**', stem + '*.md'), recursive=True)]
        if len(hits) > 1:
            # 同名多份：备份文件名就是完整标题，直接用它精确匹配（g171 的 V3-227 有两张不同题面）
            exact = [p for p in hits if os.path.basename(p) == os.path.basename(bak)]
            if len(exact) == 1:
                hits = exact
        if len(hits) != 1:
            sys.exit(f'{os.path.basename(bak)} 在题库里匹配到 {len(hits)} 份：{hits}')
        swaps.append((bak, hits[0]))
    fixed = {}   # 修后内容（内存里留着）
    original_before = {}
    try:
        for bak, target in swaps:
            with open(target, 'rb') as f:
                fixed[target] = f.read()
            with open(bak, 'rb') as f:
                original_before[bak] = f.read()
        for bak, target in swaps:
            with open(target, 'wb') as f:
                f.write(original_before[bak])
        print(f'已换回修前版本 {len(swaps)} 张（g{group}），开始跑断言')
        outs = []
        for seg in segs:
            test = os.path.join(REPO, f'ai/scripts/fe26/tests/g{group}{seg}.js')
            env = dict(os.environ, FE26WD='60000')
            r = subprocess.run(['node', test], cwd=REPO, env=env, capture_output=True, text=True, timeout=300)
            out = r.stdout + r.stderr
            name = f'g{group}.baseline-{seg}.txt'
            with open(os.path.join(REPO, RUN, name), 'w', encoding='utf-8') as f:
                f.write(out)
            tail = out.strip().split('\n')[-1] if out.strip() else '(无输出)'
            outs.append(f'g{group}{seg}: exit={r.returncode} {tail}')
        print('\n'.join(outs))
    finally:
        for target, data in fixed.items():
            with open(target, 'wb') as f:
                f.write(data)
        bad = 0
        for target, data in fixed.items():
            with open(target, 'rb') as f:
                if f.read() != data:
                    bad += 1
                    print('!! 还原后不一致：', target)
        for bak, data in original_before.items():
            with open(bak, 'rb') as f:
                if f.read() != data:
                    bad += 1
                    print('!! 备份被改动：', bak)
        print(f'已还原修后版本 {len(fixed)} 张，逐字节校验不一致 {bad} 处')
        if bad:
            sys.exit(2)


if __name__ == '__main__':
    main()
