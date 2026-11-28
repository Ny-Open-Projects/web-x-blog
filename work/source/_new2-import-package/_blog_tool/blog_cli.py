# -*- coding: utf-8 -*-
"""
Course-to-blog task tooling.

Commands (run with ASCII-only args so the sandbox shell never chokes):
  python blog_cli.py bootstrap                 # scan all courses, build state files + pages
  python blog_cli.py summary                   # one-line status per course
  python blog_cli.py next <courseId>           # print next unfinished lesson as JSON (ascii-escaped)
  python blog_cli.py start <courseId> <lessonNo>          # mark lesson as being written
  python blog_cli.py done  <courseId> <lessonNo>          # find newest target/<lessonNo>-*.md, record metrics
  python blog_cli.py fail  <courseId> <lessonNo> <ascii-reason>
  python blog_cli.py clear <courseId> <lessonNo>          # clear current (crash recovery)
  python blog_cli.py stage <courseId> <lessonNo>          # copy lesson code/doc files to ASCII staging dir
  python blog_cli.py regen                     # regenerate dashboard pages + merged _progress.json
  python blog_cli.py watch                     # poll state files, regen on change (live dashboard)

State files:   <OUT_DIR>\progress\_state_<id>.json
Merged file:   <OUT_DIR>\_progress.json  (prompt-protocol format, written ONLY here)
Pages:         <OUT_DIR>\progress\index.html + <id>.html
Mirrored to:   ZCode visualization dir for inline viewing.
"""
import json, os, re, sys, time, shutil, html

BASE_RESOURCE = r'X:\学习\AI\done\1-resource'   # 新电脑上若素材路径不同，改这里 + SRC
SRC = r'X:\学习\AI\done\1'                       # 课程源码根（stage 相对路径的前缀）
OUT_DIR = r'X:\new\ai课程'      # 任务自包含目录（产物/状态/页面都在这）
PROGRESS_FILE = os.path.join(OUT_DIR, '_progress.json')
PROG_DIR = os.path.join(OUT_DIR, 'progress')
STAGE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'stage')
VIZ_DIR = r'C:\Users\admin\.zcode\v2\visualizations'  # 新机器上按实际可视化目录调整；仅影响内联预览

COURSES = [
    ('mksz1009', 'mksz1009 - AI 时代首选数据库--PostgreSQL 入门到进阶实战'),
    ('mksz737',  'mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]'),
    ('mksz920',  'mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用'),
    ('mksz948',  'mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）'),
    ('mksz952',  'mksz952-Java大模型工程能力必修课，LangChain4j入门到实践'),
]
COURSE_MAP = dict(COURSES)

def course_root(name):
    return os.path.join(BASE_RESOURCE, name)

def state_path(cid):
    return os.path.join(PROG_DIR, '_state_%s.json' % cid)

def now_str():
    return time.strftime('%Y-%m-%d %H:%M:%S')

def title_from_audio(path, lesson_no):
    base = os.path.splitext(os.path.basename(path))[0]
    if lesson_no and base.startswith(lesson_no):
        base = base[len(lesson_no):]
    return base.strip(' -—–')

def bootstrap():
    os.makedirs(PROG_DIR, exist_ok=True)
    for cid, name in COURSES:
        root = course_root(name)
        mp = os.path.join(root, 'graph_final', 'mappings.json')
        with open(mp, encoding='utf-8') as f:
            data = json.load(f)
        lessons = []
        seen_no = {}
        for i, (key, v) in enumerate(data.items()):
            lesson_no = str(v.get('lesson_no') or ('L%03d' % i))
            handle = lesson_no
            if lesson_no in seen_no:
                handle = 'L%03d' % i
            seen_no.setdefault(lesson_no, key)
            audio = v.get('audio') or ''
            vision = v.get('vision') or ''
            lessons.append({
                'key': key,
                'lesson_no': lesson_no,
                'handle': handle,
                'chapter': str(v.get('chapter') or ''),
                'title': title_from_audio(audio, lesson_no) or key,
                'audio': audio, 'audio_ok': os.path.isfile(audio) if audio else False,
                'vision': vision, 'vision_ok': os.path.isfile(vision) if vision else False,
                'code': v.get('code') or [], 'doc': v.get('doc') or [],
                'has_code': bool(v.get('code') or v.get('doc')),
            })
        # sort into natural course order: chapter number first, then lesson number
        def ch_num(c):
            m = re.search(r'\d+', str(c))
            return int(m.group()) if m else 999
        def ln_num(s):
            m = re.match(r'(\d+)-(\d+)', str(s))
            if m:
                return (int(m.group(1)), int(m.group(2)))
            return (999, 0)
        lessons.sort(key=lambda x: (ch_num(x['chapter']), ln_num(x['lesson_no'])))
        old_done, old_failed, old_current = {}, {}, None
        if os.path.isfile(state_path(cid)):
            try:
                with open(state_path(cid), encoding='utf-8') as f:
                    prev = json.load(f)
                old_done = prev.get('done', {})
                old_failed = prev.get('failed', {})
                old_current = prev.get('current')
            except Exception:
                pass
        st = {
            'id': cid, 'name': name,
            'resource_root': root,
            'target_dir': os.path.join(root, 'target'),
            'total': len(lessons),
            'lessons': lessons,
            'done': old_done, 'failed': old_failed, 'current': old_current,
            'updated_at': now_str(),
        }
        with open(state_path(cid), 'w', encoding='utf-8') as f:
            json.dump(st, f, ensure_ascii=False, indent=1)
        # keep only done/failed entries that still exist in mappings
        valid = set(l['key'] for l in lessons)
        st['done'] = dict((k, v) for k, v in st['done'].items() if k in valid)
        st['failed'] = dict((k, v) for k, v in st['failed'].items() if k in valid)
        with open(state_path(cid), 'w', encoding='utf-8') as f:
            json.dump(st, f, ensure_ascii=False, indent=1)
    regen_all()
    summary()

def load_state(cid):
    with open(state_path(cid), encoding='utf-8') as f:
        return json.load(f)

def save_state(st):
    st['updated_at'] = now_str()
    with open(state_path(st['id']), 'w', encoding='utf-8') as f:
        json.dump(st, f, ensure_ascii=False, indent=1)

def find_lesson(st, handle):
    for l in st['lessons']:
        if l['handle'] == handle or l['lesson_no'] == handle:
            return l
    raise SystemExit('lesson handle not found in %s: %s' % (st['id'], handle))

def cmd_next(cid):
    st = load_state(cid)
    done_keys = set(st['done']) | set(st['failed'])
    cur = st.get('current')
    if cur and cur.get('key') not in done_keys:
        cur['note'] = 'IN_PROGRESS - finish or clear before starting a new one'
        print(json.dumps(cur, ensure_ascii=True))
        return
    for l in st['lessons']:
        if l['key'] in done_keys:
            continue
        out = dict(l)
        out['handle'] = l['handle']
        print(json.dumps(out, ensure_ascii=True))
        return
    print(json.dumps({'all_done': True}, ensure_ascii=True))

def cmd_start(cid, handle):
    st = load_state(cid)
    l = find_lesson(st, handle)
    st['current'] = {
        'key': l['key'], 'lesson_no': l['lesson_no'], 'handle': l['handle'],
        'chapter': l['chapter'], 'title': l['title'], 'started_at': now_str(),
    }
    save_state(st)
    regen_all()
    print('STARTED %s %s' % (cid, l['lesson_no']))

def find_article(st, lesson):
    """newest target/<lesson_no>-*.md"""
    tdir = st.get('target_dir') or os.path.join(st['resource_root'], 'target')
    best, best_m = None, -1
    if os.path.isdir(tdir):
        for fn in os.listdir(tdir):
            if fn.startswith(lesson['lesson_no'] + '-') and fn.endswith('.md'):
                p = os.path.join(tdir, fn)
                m = os.path.getmtime(p)
                if m > best_m:
                    best, best_m = p, m
    return best

def analyze_article(path):
    with open(path, encoding='utf-8') as f:
        text = f.read()
    m = re.search(r'^#\s+(.+)$', text, re.M)
    title = m.group(1).strip() if m else os.path.basename(path)
    body_no_fence = re.sub(r'```.*?```', '', text, flags=re.S)
    cjk = len(re.findall(r'[\u4e00-\u9fff]', body_no_fence))
    mermaid = len(re.findall(r'```mermaid', text))
    fences = re.findall(r'```(\w+)', text)
    code_blocks = len([x for x in fences if x != 'mermaid'])
    return title, cjk, mermaid, code_blocks

def cmd_done(cid, handle):
    st = load_state(cid)
    l = find_lesson(st, handle)
    art = find_article(st, l)
    if not art:
        raise SystemExit('no article found in target dir for %s (looked for %s-*.md)' % (l['lesson_no'], l['lesson_no']))
    title, cjk, mermaid, code_blocks = analyze_article(art)
    st.setdefault('done', {})[l['key']] = {
        'article_title': title, 'file': art,
        'file_name': os.path.basename(art),
        'cjk': cjk, 'mermaid': mermaid, 'code_blocks': code_blocks,
        'finished_at': now_str(),
    }
    st['failed'].pop(l['key'], None)
    cur = st.get('current')
    if cur and cur.get('key') == l['key']:
        st['current'] = None
    save_state(st)
    regen_all()
    print('DONE %s %s -> %s (cjk=%d mermaid=%d code=%d)' % (cid, l['lesson_no'], os.path.basename(art), cjk, mermaid, code_blocks))

def cmd_fail(cid, handle, reason):
    st = load_state(cid)
    l = find_lesson(st, handle)
    st.setdefault('failed', {})[l['key']] = reason
    cur = st.get('current')
    if cur and cur.get('key') == l['key']:
        st['current'] = None
    save_state(st)
    regen_all()
    print('FAILED %s %s: %s' % (cid, l['lesson_no'], reason))

def cmd_clear(cid, handle):
    st = load_state(cid)
    l = find_lesson(st, handle)
    if st.get('current') and st['current'].get('key') == l['key']:
        st['current'] = None
    save_state(st)
    regen_all()
    print('CLEARED current for %s %s' % (cid, l['lesson_no']))

def iter_paths(val):
    """yield candidate file paths from a code/doc value that may be str, list, or dict"""
    if val is None:
        return
    if isinstance(val, str):
        yield val
        return
    if isinstance(val, dict):
        for item in val.values():
            for p in iter_paths(item):
                yield p
        return
    if isinstance(val, (list, tuple)):
        for item in val:
            for p in iter_paths(item):
                yield p

def cmd_stage(cid, handle):
    st = load_state(cid)
    l = find_lesson(st, handle)
    dest_root = os.path.join(STAGE_DIR, cid, l['lesson_no'].replace('-', '_'))
    if os.path.isdir(dest_root):
        shutil.rmtree(dest_root)
    os.makedirs(dest_root)
    n = 0
    for group in ('code', 'doc'):
        for src in iter_paths(l.get(group)):
            if not isinstance(src, str):
                continue
            src = src if os.path.isabs(src) else os.path.join(SRC, st['name'], src)
            if os.path.isfile(src):
                shutil.copy2(src, os.path.join(dest_root, os.path.basename(src)))
                n += 1
    print(json.dumps({'stage_dir': dest_root, 'files': n}, ensure_ascii=True))

# ---------------------------------------------------------------- dashboard

CSS = """
:root{--bg:#0d1117;--card:#161b22;--line:#21262d;--fg:#e6edf3;--dim:#8b949e;
--ok:#3fb950;--warn:#d29922;--bad:#f85149;--run:#58a6ff;--acc:#7ee787}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.6 "Segoe UI",system-ui,sans-serif}
a{color:var(--run);text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:1100px;margin:0 auto;padding:24px 16px 60px}
h1{font-size:22px;margin:0 0 4px}
h2{font-size:16px;margin:28px 0 10px;color:var(--dim);text-transform:uppercase;letter-spacing:.05em}
.sub{color:var(--dim);font-size:13px;margin-bottom:18px}
.live{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--ok);
margin-right:6px;animation:pulse 1.5s infinite}
@keyframes pulse{0%{opacity:1}50%{opacity:.25}100%{opacity:1}}
.bar{height:10px;background:var(--line);border-radius:6px;overflow:hidden}
.bar>i{display:block;height:100%;background:linear-gradient(90deg,#1f6feb,#3fb950);border-radius:6px;
transition:width .6s}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:14px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px}
.card h3{margin:0 0 8px;font-size:15px}
.card h3 a{color:var(--fg)}
.kv{display:flex;gap:12px;font-size:12px;color:var(--dim);margin:8px 0;flex-wrap:wrap}
.kv b{color:var(--fg)}
table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);
border-radius:10px;overflow:hidden}
th,td{padding:7px 10px;border-top:1px solid var(--line);text-align:left;vertical-align:top;font-size:13px}
th{background:#11161d;color:var(--dim);font-weight:600;font-size:12px}
tr.ch td{background:#10151c;color:var(--acc);font-weight:600;font-size:12px}
.badge{display:inline-block;padding:1px 8px;border-radius:10px;font-size:11px;font-weight:600;white-space:nowrap}
.b-done{background:rgba(63,185,80,.15);color:var(--ok)}
.b-fail{background:rgba(248,81,73,.15);color:var(--bad)}
.b-run{background:rgba(88,166,255,.15);color:var(--run)}
.b-pend{background:rgba(139,148,158,.12);color:var(--dim)}
.b-code{background:rgba(210,153,34,.15);color:var(--warn);margin-left:4px}
.meta{color:var(--dim);font-size:12px}
.mono{font-family:Consolas,monospace;font-size:12px;color:var(--dim);word-break:break-all}
.big{font-size:30px;font-weight:700}
.grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0}
.stat{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 14px}
.stat .lab{font-size:11px;color:var(--dim);text-transform:uppercase;letter-spacing:.06em}
footer{margin-top:30px;color:var(--dim);font-size:12px;border-top:1px solid var(--line);padding-top:12px}
"""

def esc(s):
    return html.escape(str(s if s is not None else ''))

PAGE_HEAD = """<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8">
<meta http-equiv="refresh" content="6">
<title>%(title)s - 课程转Blog进度</title><style>%(css)s</style></head><body><div class="wrap">"""

def status_rows(st, show_all=False):
    done_keys = set(st['done'])
    failed_keys = set(st['failed'])
    cur = st.get('current') or {}
    cur_key = cur.get('key')
    rows = []
    last_chapter = None
    for l in st['lessons']:
        k = l['key']
        if not show_all and k in done_keys:
            continue
        if l['chapter'] != last_chapter:
            last_chapter = l['chapter']
            rows.append('<tr class="ch"><td colspan="5">%s</td></tr>' % esc(l['chapter']))
        if k in done_keys:
            d = st['done'][k]
            badge = '<span class="badge b-done">✓ 完成</span>'
            fpath = d.get('file') or ''
            link = '<a href="file:///%s">%s</a>' % (esc(fpath.replace('\\', '/')), esc(d.get('file_name') or ''))
            detail = '%s<br><span class="meta">%d 字 · %d 图 · %d 段代码 · %s</span>' % (
                link, d.get('cjk', 0), d.get('mermaid', 0), d.get('code_blocks', 0), esc(d.get('finished_at', '')))
            code_tag = '<span class="badge b-code">code</span>' if l['has_code'] else ''
            rows.append('<tr><td>%s</td><td>%s %s</td><td>%s</td><td>%s</td></tr>' % (
                esc(l['lesson_no']), esc(l['title']), code_tag, badge, detail))
        elif k in failed_keys:
            badge = '<span class="badge b-fail">✗ 失败</span>'
            rows.append('<tr><td>%s</td><td>%s</td><td>%s</td><td><span class="meta">%s</span></td></tr>' % (
                esc(l['lesson_no']), esc(l['title']), badge, esc(st['failed'][k])))
        elif k == cur_key:
            badge = '<span class="badge b-run">✍ 正在写作</span>'
            rows.append('<tr><td>%s</td><td>%s</td><td>%s</td><td><span class="meta">开始于 %s</span></td></tr>' % (
                esc(l['lesson_no']), esc(l['title']), badge, esc(cur.get('started_at', ''))))
        else:
            badge = '<span class="badge b-pend">待写</span>'
            code_tag = '<span class="badge b-code">code</span>' if l['has_code'] else ''
            warn = '' if (l['audio_ok'] and l['vision_ok']) else '<span class="badge b-fail">资源缺失</span>'
            rows.append('<tr><td>%s</td><td>%s %s</td><td>%s %s</td><td></td></tr>' % (
                esc(l['lesson_no']), esc(l['title']), code_tag, badge, warn))
    return '\n'.join(rows)

def counts(st):
    total = st['total']
    done = len(st['done'])
    failed = len(st['failed'])
    run = 1 if st.get('current') else 0
    pend = total - done - failed - run
    return done, failed, run, pend, total

def course_page(st):
    done, failed, run, pend, total = counts(st)
    pct = (100.0 * done / total) if total else 0
    rows = status_rows(st, show_all=True)
    body = PAGE_HEAD % {'title': esc(st['id']), 'css': CSS}
    body += """
<h1><span class="live"></span>%(name)s</h1>
<div class="sub">实时进度页 · 每 6 秒自动刷新 · 数据源 mappings.json · 更新于 %(upd)s · <a href="index.html">← 全部课程总览</a></div>
<div class="big">%(done)s / %(total)s <span class="meta" style="font-size:14px">篇已完成（%(pct).1f%%）</span></div>
<div class="bar"><i style="width:%(pct).1f%%"></i></div>
<div class="grid4">
  <div class="stat"><div class="lab">已完成</div><div class="big" style="color:var(--ok)">%(done)s</div></div>
  <div class="stat"><div class="lab">正在写作</div><div class="big" style="color:var(--run)">%(run)s</div></div>
  <div class="stat"><div class="lab">待写</div><div class="big">%(pend)s</div></div>
  <div class="stat"><div class="lab">失败</div><div class="big" style="color:var(--bad)">%(failed)s</div></div>
</div>
<h2>课时明细</h2>
<table><tr><th style="width:60px">课时</th><th>标题</th><th style="width:90px">状态</th><th>产出</th></tr>
%(rows)s
</table>
<footer>输出目录：%(target)s<br>进度协议文件：D:\\ai\\video2text\\output\\_progress.json（由 watcher 自动合并）</footer>
</div></body></html>
""" % {'name': esc(st['name']), 'upd': esc(st['updated_at']), 'done': done, 'total': total,
       'pct': pct, 'run': run, 'pend': pend, 'failed': failed, 'rows': rows,
       'target': esc(st.get('target_dir') or '')}
    return body

def index_page(states):
    total_done = sum(len(s['done']) for s in states)
    total_all = sum(s['total'] for s in states)
    pct = (100.0 * total_done / total_all) if total_all else 0
    cards = []
    for s in states:
        done, failed, run, pend, total = counts(s)
        cpct = (100.0 * done / total) if total else 0
        cur = s.get('current')
        cur_line = ''
        if cur:
            cur_line = '<div class="kv">✍ 正在写：<b>%s</b>（始于 %s）</div>' % (
                esc('%s %s' % (cur.get('lesson_no', ''), cur.get('title', ''))), esc(cur.get('started_at', '')))
        cards.append("""
<div class="card">
<h3><a href="%(id)s.html">%(name)s</a></h3>
<div class="big" style="font-size:22px">%(done)s<span class="meta" style="font-size:13px"> / %(total)s 篇（%(cpct).0f%%）</span></div>
<div class="bar"><i style="width:%(cpct).1f%%"></i></div>
%(cur)s
<div class="kv"><b style="color:var(--ok)">✓%(done)s</b><b style="color:var(--run)">✍%(run)s</b><b>…%(pend)s</b><b style="color:var(--bad)">✗%(failed)s</b>
<span><a href="%(id)s.html">详情 →</a></span></div>
</div>""" % {'id': esc(s['id']), 'name': esc(s['name']), 'done': done, 'total': total,
             'cpct': cpct, 'cur': cur_line, 'run': run, 'pend': pend, 'failed': failed})
    body = PAGE_HEAD % {'title': '总览', 'css': CSS}
    body += """
<h1><span class="live"></span>课程转 Blog · 总进度</h1>
<div class="sub">实时进度 · 每 6 秒自动刷新 · 更新于 %(upd)s</div>
<div class="big">%(done)s / %(all)s <span class="meta" style="font-size:14px">篇已完成（%(pct).1f%%）</span></div>
<div class="bar"><i style="width:%(pct).1f%%"></i></div>
<div class="cards">%(cards)s</div>
<footer>协议进度文件：D:\\ai\\video2text\\output\\_progress.json · 输出目录：X:\\学习\\AI\\done\\1-resource\\&lt;课程&gt;\\target\\</footer>
</div></body></html>
""" % {'upd': now_str(), 'done': total_done, 'all': total_all, 'pct': pct, 'cards': ''.join(cards)}
    return body

SHORT_NAMES = {
    'mksz1009': 'PostgreSQL 实战',
    'mksz737': '提示词工程',
    'mksz920': 'RAG 全栈',
    'mksz948': 'SpringAI 智能引擎',
    'mksz952': 'LangChain4j',
}

def fragment(states):
    """inline-renderable HTML fragment for the ZCode Gen UI panel (theme-aware)"""
    total_done = sum(len(s['done']) for s in states)
    total_all = sum(s['total'] for s in states)
    tpct = (100.0 * total_done / total_all) if total_all else 0
    cards = []
    for s in states:
        done, failed, run, pend, total = counts(s)
        cpct = (100.0 * done / total) if total else 0
        cur = s.get('current')
        if cur:
            ctx = '✍ 正在写 %s %s' % (cur.get('lesson_no', ''), cur.get('title', ''))
        else:
            nxt = ''
            for l in s['lessons']:
                if l['key'] not in s['done'] and l['key'] not in s['failed']:
                    nxt = '%s %s' % (l['lesson_no'], l['title'])
                    break
            ctx = '下一篇 %s' % nxt if nxt else '全部完成'
        if failed:
            ctx += ' · %d 失败' % failed
        cards.append("""
<div class="card viz-stat">
<div class="text-muted">%(name)s</div>
<div class="viz-stat-value tabular-nums">%(done)s / %(total)s</div>
<div class="progress" role="progressbar" aria-label="%(name)s 进度" aria-valuenow="%(cpct).0f" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar" style="width:%(cpct).1f%%"></div></div>
<div class="text-small text-muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">%(ctx)s</div>
</div>""" % {'name': esc(SHORT_NAMES.get(s['id'], s['id'])), 'done': done, 'total': total,
             'cpct': cpct, 'ctx': esc(ctx)})
    rows = []
    for s in states:
        cur = s.get('current')
        done, failed, run, pend, total = counts(s)
        state_txt = '✍ %s' % cur['lesson_no'] if cur else '空闲'
        rows.append("""
<tr><td>%(name)s</td><td class="tabular-nums">%(done)s/%(total)s</td><td>%(state)s</td><td>✓%(done)s ✗%(failed)s …%(pend)s</td></tr>"""
                 % {'name': esc(SHORT_NAMES.get(s['id'], s['id'])), 'done': done, 'total': total,
                    'state': esc(state_txt), 'failed': failed, 'pend': pend})
    return """
<div id="blog-progress">
<h3>课程转 Blog · 实时进度</h3>
<div class="text-small text-muted">更新于 %(upd)s · 共 %(all)s 篇 · 每篇融合 audio+vision+code 并实测</div>
<div class="progress" role="progressbar" aria-label="总进度" aria-valuenow="%(tpct).0f" aria-valuemin="0" aria-valuemax="100" style="margin:8px 0 4px"><div class="progress-bar" style="width:%(tpct).1f%%"></div></div>
<div class="text-small"><b class="tabular-nums">%(done)s / %(all)s</b> 篇（%(tpct).1f%%）</div>
<div class="viz-grid" style="margin:10px 0">%(cards)s</div>
<table class="table table-sm"><thead><tr><th>课程</th><th>进度</th><th>状态</th><th>✓完成 ✗失败 …待写</th></tr></thead><tbody>%(rows)s</tbody></table>
</div>
""" % {'upd': now_str(), 'all': total_all, 'tpct': tpct, 'done': total_done,
       'cards': ''.join(cards), 'rows': ''.join(rows)}

def write_pages(states):
    os.makedirs(PROG_DIR, exist_ok=True)
    idx = os.path.join(PROG_DIR, 'index.html')
    with open(idx, 'w', encoding='utf-8') as f:
        f.write(index_page(states))
    for s in states:
        p = os.path.join(PROG_DIR, '%s.html' % s['id'])
        with open(p, 'w', encoding='utf-8') as f:
            f.write(course_page(s))
    # inline-renderable fragment for the ZCode Gen UI panel
    try:
        os.makedirs(VIZ_DIR, exist_ok=True)
        with open(os.path.join(VIZ_DIR, 'blog-progress.html'), 'w', encoding='utf-8') as f:
            f.write(fragment(states))
    except Exception as e:
        print('viz fragment failed:', e)

def regen_all():
    states = []
    for cid, name in COURSES:
        try:
            states.append(load_state(cid))
        except Exception as e:
            print('state load failed', cid, e)
    # merged protocol file _progress.json (single writer = this tool)
    merged = {}
    for s in states:
        merged[s['id']] = {
            'name': s['name'],
            'done': sorted(s['done'].keys()),
            'failed': s.get('failed', {}),
        }
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(PROGRESS_FILE, 'w', encoding='utf-8') as f:
        json.dump(merged, f, ensure_ascii=False, indent=1)
    write_pages(states)

def summary():
    for cid, name in COURSES:
        try:
            st = load_state(cid)
            done, failed, run, pend, total = counts(st)
            cur = st.get('current')
            nxt = ''
            for l in st['lessons']:
                if l['key'] not in st['done'] and l['key'] not in st['failed'] and (not cur or cur.get('key') != l['key']):
                    nxt = '%s %s' % (l['lesson_no'], l['title'])
                    break
            print('%-8s %3d/%-3d done, %d failed, %d running | next: %s | %s' % (
                cid, done, total, failed, run, nxt, name))
        except Exception as e:
            print('%-8s ERROR %s' % (cid, e))

def cmd_watch():
    print('[watch] polling', PROG_DIR, flush=True)
    last = {}
    regen_all()
    while True:
        changed = False
        for cid, name in COURSES:
            try:
                m = os.path.getmtime(state_path(cid))
            except OSError:
                m = 0
            if last.get(cid) != m:
                if cid in last:
                    changed = True
                last[cid] = m
        if changed:
            try:
                regen_all()
                print('[watch] regenerated at', now_str(), flush=True)
            except Exception as e:
                print('[watch] regen error:', e, flush=True)
        time.sleep(3)

def main(argv):
    if not argv:
        print(__doc__)
        return
    cmd, rest = argv[0], argv[1:]
    if cmd == 'bootstrap':
        bootstrap()
    elif cmd == 'summary':
        summary()
    elif cmd == 'next':
        cmd_next(rest[0])
    elif cmd == 'start':
        cmd_start(rest[0], rest[1])
    elif cmd == 'done':
        cmd_done(rest[0], rest[1])
    elif cmd == 'fail':
        cmd_fail(rest[0], rest[1], rest[2] if len(rest) > 2 else 'unknown')
    elif cmd == 'clear':
        cmd_clear(rest[0], rest[1])
    elif cmd == 'stage':
        cmd_stage(rest[0], rest[1])
    elif cmd == 'regen':
        regen_all()
        print('regenerated')
    elif cmd == 'watch':
        cmd_watch()
    else:
        print('unknown command', cmd)

if __name__ == '__main__':
    main(sys.argv[1:])
