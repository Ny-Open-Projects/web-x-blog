# -*- coding: utf-8 -*-
"""
rebase.py — 任务包搬家后运行一次，自动把所有记录路径改写为当前实际位置。

用法：把整个 ai课程 目录放到新位置后，在本目录（_blog_tool）里运行：
    python rebase.py

自动完成：
1. 探测任务包根目录（本脚本所在目录的上一级）。
2. 重写 progress\\_state_*.json：每课 target_dir 与 done[].file 改为
   <根>\\<课程id>\\target\\<文件名>（按文件名重挂，不依赖旧前缀）。
3. 重写 _blog_tool\\blog_cli.py 的 OUT_DIR（状态/页面/协议文件位置）。
4. 重写 HANDOFF.md 与 PROMPT_course_to_blog.md 里的旧包路径字样。
5. 校验：每条 done 记录的文件必须真实存在，否则打印 MISSING。
幂等：可重复运行。
"""
import os, json, glob, io

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                      # 任务包根（ai课程）
OLD_PREFIXES = [
    r'D:\ai\video2text\output\ai课程',
    r'D:\ai\video2text\output',
    r'X:\new\ai课程',
    r'X:\ai课程',
]
PROG = os.path.join(ROOT, 'progress')
CIDS = ['mksz1009', 'mksz737', 'mksz920', 'mksz948', 'mksz952']

def main():
    print('任务包根目录:', ROOT)
    assert os.path.isdir(PROG), 'progress 目录不在预期位置: %s' % PROG
    total_missing = 0
    for cid in CIDS:
        tdir = os.path.join(ROOT, cid, 'target')
        if not os.path.isdir(tdir):
            print('[WARN] %s: target 目录不存在 %s' % (cid, tdir))
            continue
        sp = os.path.join(PROG, '_state_%s.json' % cid)
        with open(sp, encoding='utf-8') as f:
            st = json.load(f)
        st['target_dir'] = tdir
        disk = {fn.lower(): fn for fn in os.listdir(tdir)}
        missing = 0
        for d in (st.get('done') or {}).values():
            fp = d.get('file') or ''
            base = os.path.basename(fp) or (os.path.basename(fp).lower() if fp else '')
            if not base:
                continue
            # 按文件名重挂到新 target（大小写不敏感匹配，兼容盘符差异）
            hit = disk.get(base.lower())
            if hit is None:
                missing += 1
                continue
            new_fp = os.path.join(tdir, hit)
            if os.path.normcase(new_fp) != os.path.normcase(fp):
                d['file'] = new_fp
        st['updated_at'] = __import__('time').strftime('%Y-%m-%d %H:%M:%S')
        with open(sp, 'w', encoding='utf-8') as f:
            json.dump(st, f, ensure_ascii=False, indent=1)
        n_done = len(st.get('done') or {})
        print('%s: done=%d, target=%s, missing=%d' % (cid, n_done, tdir, missing))
        total_missing += missing
    # 2) blog_cli.py 的 OUT_DIR
    cli = os.path.join(HERE, 'blog_cli.py')
    with io.open(cli, encoding='utf-8') as f:
        t = f.read()
    t2 = t.replace("OUT_DIR = r'D:\\ai\\video2text\\output\\ai课程'", "OUT_DIR = r'%s'" % ROOT)
    t2 = t2.replace("OUT_DIR = r'D:\\ai\\video2text\\output'", "OUT_DIR = r'%s'" % ROOT)
    if t2 != t:
        with io.open(cli, 'w', encoding='utf-8') as f:
            f.write(t2)
        print('blog_cli.py OUT_DIR ->', ROOT)
    else:
        print('blog_cli.py OUT_DIR 已指向当前位置' if "OUT_DIR = r'%s'" % ROOT in t2 else 'blog_cli.py OUT_DIR 未匹配到（请手动检查）')
    # 3) HANDOFF.md / PROMPT 旧路径字样
    for name in ('HANDOFF.md', 'PROMPT_course_to_blog.md'):
        p = os.path.join(ROOT, name)
        if not os.path.isfile(p):
            continue
        with io.open(p, encoding='utf-8') as f:
            t = f.read()
        t2 = t
        for old in OLD_PREFIXES:
            t2 = t2.replace(old, ROOT)
        if t2 != t:
            with io.open(p, 'w', encoding='utf-8') as f:
                f.write(t2)
            print('%s 旧路径字样已改写' % name)
    print('==== 完成，MISSING 合计:', total_missing)
    if total_missing:
        print('存在缺失文件，请对照上方 MISSING 列表检查；否则任务包完整。')

if __name__ == '__main__':
    main()
