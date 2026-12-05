#!/usr/bin/env python3
"""35号题库 · 合并与重组脚本（一次性修复 + 每波复用）

用法：
  python3 scripts/reorg35.py merge   # inbox/W*.jsonl 校验后合并进 data/
  python3 scripts/reorg35.py reorg   # A01 串号分片重组（一次性，波1合并后跑）
  python3 scripts/reorg35.py census  # 实盘统计
"""
import json, glob, os, re, sys, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
INBOX = os.path.join(ROOT, 'inbox')

def load(fp, skip_bad=False):
    out = []
    for i, line in enumerate(open(fp, encoding='utf-8'), 1):
        if line.strip():
            try:
                out.append(json.loads(line))
            except json.JSONDecodeError as e:
                if skip_bad:
                    print(f'  ⚠ {os.path.basename(fp)}:{i} 畸形行跳过（{e}）')
                    continue
                raise
    return out

def shard_path(mod, num):
    sub = {'A': 'a', 'B': 'b', 'C': 'c', 'D': 'd'}[mod[0]]
    name = f'{mod}-{num}.jsonl' if num else f'{mod}.jsonl'
    return os.path.join(DATA, sub, name)

def append_questions(path, qs):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    existing = ''
    if os.path.exists(path):
        existing = open(path, encoding='utf-8').read()
    if existing and not existing.endswith('\n'):
        existing += '\n'
    existing += ''.join(json.dumps(q, ensure_ascii=False) + '\n' for q in qs)
    open(path, 'w', encoding='utf-8').write(existing)

def cmd_merge():
    # 双分片 inbox 文件（如 W6-A01-1-A01-7）：按 ID 段路由 (module, shard, id_lo, id_hi)
    MULTI = {'A01-1-A01-7': [('A01', 1, 433, 442), ('A01', 7, 443, 450)]}
    # 入库级 ID 索引（防 agent 自愈复活重写同 ID 段）
    bank = set()
    for fp in glob.glob(os.path.join(DATA, '*', '*.jsonl')):
        for q in load(fp):
            bank.add(q['id'])
    files = sorted(glob.glob(os.path.join(INBOX, 'W*.jsonl')))
    if not files:
        print('inbox 为空'); return
    for fp in files:
        base = os.path.basename(fp)              # W1-A01-2.jsonl / WB1-B11-1.jsonl
        target = re.sub(r'^W[A-Za-z0-9]*-', '', base)[:-6]   # A01-2 / B11-1 / A01-1-A01-7
        try:
            qs = load(fp, skip_bad=True)
        except json.JSONDecodeError as e:
            print(f'{base} JSON 未完成（agent 写盘中：{e}），本轮跳过')
            continue
        dup = [q['id'] for q in qs if q['id'] in bank]
        if dup:
            uniq = [q for q in qs if q['id'] not in bank]
            if uniq:
                print(f'{base} 题级去重：剔除已入库 ×{len(dup)}，保留唯一 ×{len(uniq)}')
                qs = uniq
                for q in qs:
                    bank.add(q['id'])
            else:
                print(f'{base} 全部为已入库重复 ×{len(dup)}，丢弃（自愈重复）')
                os.remove(fp)
                continue
        if target in MULTI:
            routes = []
            for mod, num, lo, hi in MULTI[target]:
                part = [q for q in qs if lo <= int(q['id'].split('-')[1]) <= hi]
                assert len(part) == hi - lo + 1, f'{base} ID {lo}-{hi} 段不完整: {len(part)} 题'
                routes.append((mod, num, part))
        else:
            m = re.match(r'^(A\d\d|B\d\d|C\d\d|D\d\d)-(\d+)$', target)
            m2 = re.match(r'^(A\d\d|B\d\d|C\d\d|D\d\d)$', target)   # 裸模块名（无分片号）→ 模块主文件
            if m:
                mod, num = m.group(1), int(m.group(2))
            elif m2:
                mod, num = m2.group(1), 0
            else:
                assert False, f'inbox 文件名无法解析目标分片: {base}'
            for q in qs:
                assert q['module'] == mod, f'{base} module 不一致: {q["module"]} ≠ {mod}'
                assert re.match(rf'^{mod}-\d{{4}}$', q['id']), f'{base} ID 格式错: {q["id"]}'
            routes = [(mod, num, qs)]
        for mod, num, part in routes:
            ids = [q['id'] for q in part]
            assert len(set(ids)) == len(ids), f'{base} 内部 ID 重复'
            dest = shard_path(mod, num)
            before = len(load(dest)) if os.path.exists(dest) else 0
            append_questions(dest, part)
            print(f'{base} → {os.path.relpath(dest, ROOT)}  +{len(part)}（{before}→{before+len(part)}）')
        os.remove(fp)
    print('merge 完成，inbox 已清空')

# ---------- reorg：A01 串号分片重组（一次性） ----------
TOPIC_MAP = {   # topic -> (module, shard_num, new_topic or None)
    'Node.js 定位与架构': ('A01', 1, None),
    'N-API 与扩展':       ('A01', 1, None),
    '事件循环六阶段':     ('A01', 2, None),
    '微任务与 nextTick':  ('A01', 3, None),
    '定时器家族':         ('A01', 4, None),
    '定时器深入':         ('A01', 4, None),
    'libuv 线程池':       ('A01', 5, None),
    'libuv 源码级':       ('A01', 5, None),
    '模块系统 CJS/ESM':   ('A01', 6, None),
    '模块加载深入':       ('A01', 6, None),
    '进程与内存模型':     ('A01', 7, None),
    '进程与诊断':         ('A01', 7, None),
    '进程与信号':         ('A01', 7, None),
    'V8 内存与 GC':       ('A01', 7, None),
    '模块化与工程化':     ('A03', 1, '包管理与依赖'),
    'Buffer 与编码':      ('A04', 2, 'Buffer 与二进制'),
    'cluster 深入':       ('A04', 7, 'worker_threads 与 cluster'),
    'worker_threads 深入':('A04', 7, 'worker_threads 与 cluster'),
    '性能与优化':         ('A08', 1, '性能度量'),
}
NEXT_ID = {'A03': 101, 'A04': 91, 'A08': 1}   # 实盘核过：A03 max100 / A04 max90 / A08 空

def classify(q):
    t = q['topic']
    if t in TOPIC_MAP:
        return TOPIC_MAP[t]
    if t == '进程模型':   # 按内容拆 A04-6 / A04-7
        blob = q['stem'] + q.get('answer', '') + q.get('topic', '')
        if re.search(r'cluster|worker', blob, re.I):
            return ('A04', 7, 'worker_threads 与 cluster')
        return ('A04', 6, 'child_process 子进程')
    return None  # 留在原分片

def cmd_reorg():
    shards = sorted(glob.glob(os.path.join(DATA, 'a', 'A01*.jsonl')))
    pool = []           # (q, current_file)
    for fp in shards:
        for q in load(fp):
            pool.append((q, fp))
    moved, stayed = [], []
    buckets = collections.defaultdict(list)     # (module,num) -> qs（跨模块/归位）
    for q, fp in pool:
        dest = classify(q)
        if dest is None:
            m = re.match(r'^A01-(\d+)$', os.path.basename(fp)[:-6])
            key = ('A01', int(m.group(1)) if m else 0)
            buckets[key].append(q)
            stayed.append((q['id'], os.path.basename(fp)))
        else:
            mod, num, new_topic = dest
            q['topic'] = new_topic or q['topic']
            if mod != 'A01':
                q['module'] = mod
                q['id'] = f'{mod}-{NEXT_ID[mod]:04d}'
                NEXT_ID[mod] += 1
                moved.append((q['id'], q['topic']))
            buckets[(mod, num)].append(q)

    # 重写 A01 各分片（A01.jsonl 若清空则删除）
    for (mod, num), qs in buckets.items():
        if mod != 'A01':
            continue
        path = shard_path('A01', num)
        if qs:
            open(path, 'w', encoding='utf-8').write(
                ''.join(json.dumps(q, ensure_ascii=False) + '\n' for q in qs))
    if not buckets.get(('A01', 0)) and os.path.exists(shard_path('A01', 0)):
        os.remove(shard_path('A01', 0))

    # 跨模块写入
    for (mod, num), qs in buckets.items():
        if mod == 'A01' or not qs:
            continue
        append_questions(shard_path(mod, num), qs)

    print(f'留在 A01: {len(stayed)} 题；跨模块迁出 {len(moved)} 题：')
    for qid, topic in moved:
        print(f'  {qid} → {topic}')
    cmd_census()

def cmd_census():
    by_mod = collections.Counter(); by_file = collections.Counter()
    ids = []
    for fp in sorted(glob.glob(os.path.join(DATA, '*', '*.jsonl'))):
        base = os.path.basename(fp)[:-6]
        for q in load(fp):
            by_mod[q['module']] += 1; by_file[base] += 1; ids.append(q['id'])
    dup = [k for k, v in collections.Counter(ids).items() if v > 1]
    print('合计:', sum(by_mod.values()), '题 | ID 重复:', dup if dup else '无')
    print('按模块:', dict(sorted(by_mod.items())))
    print('按分片:', '  '.join(f'{k}:{v}' for k, v in sorted(by_file.items())))

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'census'
    {'merge': cmd_merge, 'reorg': cmd_reorg, 'census': cmd_census}[cmd]()
