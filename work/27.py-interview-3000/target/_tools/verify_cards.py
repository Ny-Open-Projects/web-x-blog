#!/usr/local/bin/python3
"""27 号课题库卡片校验器（常驻版，替代 /tmp 里随时会消失的临时脚本）

用法：
  /usr/local/bin/python3 _tools/verify_cards.py              # 全库机检
  /usr/local/bin/python3 _tools/verify_cards.py --list-missing  # 按区列出仍缺「## 背诵要点」的卡号
  /usr/local/bin/python3 _tools/verify_cards.py --files a.txt [--run]  # 只查清单内文件；--run 抽代码实跑
  /usr/local/bin/python3 _tools/verify_cards.py --run        # 全库 front-matter + 章节，并实跑全部代码块（慢）

退出码 0 表示通过；非 0 表示有不通过项。
"""
import argparse
import ast
import collections
import glob
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATS = {
    'Python语言核心', 'Python并发与网络', 'PythonWeb后端',
    'Python数据库与缓存', 'Python工程化', 'PythonAgent与系统设计', 'Python算法', 'Python算法笔试',
}
PY = '/usr/local/bin/python3'
REQ = ('title', 'date', 'categories', 'tags', 'type')
ITEM = re.compile(r'^(- |\d+\. )')   # 老卡有用 1./2./3. 编号的，语义等价，一并接受


def cards():
    out = []
    for d in sorted(glob.glob(os.path.join(ROOT, '0*/'))):
        out += sorted(glob.glob(os.path.join(d, '[QA]*.md')))
    return out


def front_matter(text):
    if not text.startswith('---\n'):
        return None
    end = text.find('\n---\n', 4)
    return None if end < 0 else text[4:end]


def check_one(path):
    """返回 (errs, title_mismatch, code_blocks)"""
    errs, secs, tmis, blocks = [], [], [], []
    text = open(path, encoding='utf-8').read()
    fid = os.path.basename(path).split('-')[0]
    fm = front_matter(text)
    if fm is None:
        errs.append('front-matter 未闭合')
        body = text
    else:
        body = text[text.find('\n---\n', 4) + 5:]
        d = {}
        for line in fm.splitlines():
            m = re.match(r'^(\w+):\s*(.*)$', line)
            if m:
                v = m.group(2).strip()
                if len(v) > 1 and v[0] == v[-1] and v[0] in '"\'':
                    v = v[1:-1].strip()   # 去掉旧卡 front-matter 里给标题加的成对引号
                d[m.group(1)] = v
        for k in REQ:
            if not d.get(k):
                errs.append('缺 ' + k)
        if d.get('title') and not d['title'].startswith('[%s]' % fid):
            errs.append('title 前缀不符')
        if d.get('tags') and re.sub(r'[\[\]\s]', '', d['tags']) not in ('Python面试,面试题,27', 'Python面试,笔试题,27'):
            errs.append('tags=' + d['tags'])
        if d.get('type') and d['type'] not in ('面试题', '笔试题'):
            errs.append('type=' + d['type'])
        for c in re.sub(r'[\[\]]', '', d.get('categories', '')).split(','):
            if c.strip() and c.strip() not in CATS:
                errs.append('categories 非法:' + c.strip())
        if not re.match(r'^\d{4}-\d{2}-\d{2}$', d.get('date', '')):
            errs.append('date 格式')
        m = re.search(r'^### (\S+) · (.+)$', body, re.M)
        if not m:
            tmis.append('无 ### QID · 标题')
        else:
            if m.group(1) != fid:
                tmis.append('heading 号不符 %s' % m.group(1))
            elif d.get('title') and m.group(2).strip() != d['title'].split('] ', 1)[-1].strip():
                tmis.append('heading「%s」≠ title「%s」' % (m.group(2).strip(), d['title'].split('] ', 1)[-1].strip()))
    # 章节（07 区 A 卡按既有格式不带这两节）
    if not (path.find('/07-') >= 0 and fid.startswith('A')):
        c1 = len(re.findall(r'^## 背诵要点$', text, re.M))
        c2 = len(re.findall(r'^## 复盘追问$', text, re.M))
        if c1 != 1:
            secs.append('背诵要点 x%d' % c1)
        if c2 != 1:
            secs.append('复盘追问 x%d' % c2)
        if c1 == 1:
            seg = text.split('## 背诵要点', 1)[1].split('## 复盘追问')[0]
            n = len([l for l in seg.splitlines() if ITEM.match(l)])
            if n != 3:
                secs.append('背诵要点条目 %d' % n)
        if c2 == 1:
            seg = text.split('## 复盘追问', 1)[1]
            n = len([l for l in seg.splitlines() if ITEM.match(l)])
            if n != 2:
                secs.append('复盘追问条目 %d' % n)
    for i, m in enumerate(re.finditer(r'^```python\n(.*?)^```$', body, re.S | re.M)):
        blocks.append((fid, i, m.group(1)))
    return errs, secs, tmis, blocks


def run_blocks(blocks):
    tmp = tempfile.mkdtemp(prefix='cardrun')
    fails = []
    for fid, i, code in blocks:
        fn = os.path.join(tmp, '%s_%d.py' % (fid, i))
        open(fn, 'w', encoding='utf-8').write(code)
        try:
            r = subprocess.run([PY, fn], capture_output=True, text=True, timeout=25,
                               cwd=tmp, env={**os.environ, 'PYTHONIOENCODING': 'utf-8'})
            if r.returncode != 0:
                last = (r.stderr or '').strip().splitlines()[-1:]
                fails.append((fid, i, r.returncode, last))
        except subprocess.TimeoutExpired:
            fails.append((fid, i, 'TIMEOUT', []))
    return fails


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--list-missing', action='store_true')
    ap.add_argument('--files')
    ap.add_argument('--run', action='store_true')
    a = ap.parse_args()

    if a.list_missing:
        for d in sorted(glob.glob(os.path.join(ROOT, '0*/'))):
            miss = []
            for f in sorted(glob.glob(os.path.join(d, 'Q*.md'))):
                if '## 背诵要点' not in open(f, encoding='utf-8').read():
                    miss.append(int(re.match(r'Q(\d+)', os.path.basename(f)).group(1)))
            miss.sort()
            print('%-30s 缺 %4d  %s%s' % (os.path.basename(d.rstrip('/')), len(miss),
                                          miss[:25], ' ...' if len(miss) > 25 else ''))
        return 0

    files = cards()
    if a.files:
        files = [l.strip() for l in open(a.files) if l.strip()]
    fm_bad, sec_bad, tm_bad, blocks = [], [], [], []
    for p in files:
        e, s, t, b = check_one(p)
        if e:
            fm_bad.append((os.path.basename(p), e))
        if s:
            sec_bad.append((os.path.basename(p), s))
        if t:
            tm_bad.append((os.path.basename(p), t))
        blocks += b
    syn = []
    for fid, i, code in blocks:
        try:
            ast.parse(code)
        except SyntaxError as ex:
            syn.append((fid, i, str(ex)))

    ids = collections.defaultdict(list)
    for p in cards():
        m = re.match(r'([QA])(\d+)', os.path.basename(p))
        if m:
            ids[(m.group(1), int(m.group(2)))].append(p)
    dups = {k: v for k, v in ids.items() if len(v) > 1}

    print('卡片 %d 张（Q %d / A %d）' % (
        len(cards()),
        len([p for p in cards() if os.path.basename(p).startswith('Q')]),
        len([p for p in cards() if os.path.basename(p).startswith('A')])))
    print('front-matter 不合规 %d / %d' % (len(fm_bad), len(files)))
    for x in fm_bad:
        print('   ', x)
    print('章节不合规 %d / %d' % (len(sec_bad), len(files)))
    for x in sec_bad:
        print('   ', x)
    print('标题不一致 %d' % len(tm_bad))
    for x in tm_bad:
        print('   ', x)
    print('python 代码块 %d，语法错 %d %s' % (len(blocks), len(syn), syn if syn else ''))
    if a.run:
        fails = run_blocks(blocks)
        print('实跑失败 %d / %d' % (len(fails), len(blocks)))
        for x in fails:
            print('   ', x)
    print('题号唯一：%d 唯一 / %d 文件，重号 %d 组' % (len(ids), len(cards()), len(dups)))
    for k, v in dups.items():
        print('    DUP', k, v)
    ok = not (fm_bad or sec_bad or syn or dups)
    print('结论:', 'PASS' if ok else 'FAIL')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
