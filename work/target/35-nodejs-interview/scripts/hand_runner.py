#!/usr/bin/env python3
"""手写批次执行器: python3 -I scripts/hand_runner.py /tmp/xxx.py
批次文件只含 `import json` + `qs = [...]`；按 ID 号段路由到分片，写前校验（不覆盖已存在 ID）。"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')

# (ID 下界, 上界, 相对 data 的分片路径)
SEG = [
    ('A01', [(1, 99, 'a/A01-1'), (100, 199, 'a/A01-2'), (200, 279, 'a/A01-3'), (280, 349, 'a/A01-4'),
             (350, 419, 'a/A01-5'), (420, 499, 'a/A01-6'), (500, 559, 'a/A01-7'), (560, 799, 'a/A01-8')]),
    ('A02', [(1, 124, 'a/A02-1'), (125, 199, 'a/A02-2'), (300, 379, 'a/A02-3'), (380, 499, 'a/A02-4'),
             (500, 599, 'a/A02-5'), (600, 689, 'a/A02-6'), (700, 779, 'a/A02-7'), (800, 879, 'a/A02-8'), (880, 1099, 'a/A02-9')]),
    ('A03', [(1, 99, 'a/A03-1'), (100, 179, 'a/A03-2'), (180, 249, 'a/A03-3'), (250, 319, 'a/A03-4'),
             (320, 369, 'a/A03-5'), (370, 399, 'a/A03-6'), (400, 599, 'a/A03-7')]),
    ('A04', [(1, 149, 'a/A04-1'), (150, 219, 'a/A04-2'), (220, 339, 'a/A04-3'), (340, 439, 'a/A04-4'),
             (440, 509, 'a/A04-5'), (510, 589, 'a/A04-6'), (590, 659, 'a/A04-7'), (660, 899, 'a/A04-8')]),
]


def route(qid):
    mod, num = qid.split('-')
    num = int(num)
    if mod in ('A01', 'A02', 'A03', 'A04'):
        for lo, hi, rel in SEG[0][1] if mod == 'A01' else SEG[1][1] if mod == 'A02' else SEG[2][1] if mod == 'A03' else SEG[3][1]:
            if lo <= num <= hi:
                return rel + '.jsonl'
        raise SystemExit(f'{qid} 不在任何号段')
    sub = {'A': 'a', 'B': 'b', 'C': 'c', 'D': 'd'}[mod[0]]
    return f'{sub}/{mod}.jsonl'


ALLOWED = {'id', 'type', 'module', 'topic', 'level', 'difficulty', 'tags', 'freq', 'stem', 'answer',
           'followups', 'subType', 'options', 'answerIndex', 'explain'}
JUNK = ['B11-0550', '并发）', '络结','B11-0555', 'B11/stub', 'stub', '? 正确是', '? 不对', '正确答案应该是', '不对，', '等一下', 'placeholder']


def validate(q):
    for key in ('id', 'type', 'module', 'topic', 'level', 'difficulty', 'tags', 'freq', 'stem', 'answer', 'followups'):
        assert q.get(key) not in (None, '', []), f"{q['id']} 缺少或为空的字段 {key}"
    assert q['level'] in ('L1', 'L2', 'L3', 'L4', 'L5'), f"{q['id']} level 非法: {q['level']}"
    assert isinstance(q['difficulty'], int) and 1 <= q['difficulty'] <= 5, f"{q['id']} difficulty 非法"
    assert q['freq'] in ('高频', '常考', '了解'), f"{q['id']} freq 非法: {q['freq']}"
    assert q['id'].split('-')[0] == q['module'], f"{q['id']} 与 module 不一致"
    extra = set(q) - ALLOWED
    assert not extra, f"{q['id']} 多余字段 {extra}"
    assert q['tags'] == q['tags'], q['id']
    for k in ('stem', 'answer', 'explain'):
        t = q.get(k, '')
        bad = [w for w in JUNK if w in t]
        assert not bad, f"{q['id']} {k} 含草稿痕迹 {bad}"
    assert '?' not in re.sub(r'`[^`]*`', '', q['answer']), f"{q['id']} answer 含半角问号"
    whole = ' '.join([q['answer'], q['stem']] + list(q.get('followups', [])))
    for ref in re.findall(r'B\d\d-[0-9]+', whole):
        assert re.fullmatch(r'B(11-0[0-9]{3}|01-0[0-9]{3})', ref), f"{q['id']} 引用编号格式异常: {ref}"
    if q['type'] != 'written':
        assert q['answer'].endswith('。'), f"{q['id']} answer 未以句号结尾（疑似未写完）"
    # TS 联合类型的竖线只允许出现在题干与选项（代码片段）里，答案区仍禁
    assert '|' not in re.sub(r'`[^`]*`', '', q['answer']), f"{q['id']} answer 含异常字符 '|'"
    for ch in ('stray', '"skip":'):
        assert ch not in whole, f"{q['id']} 含异常字符 {ch!r}"
    circ = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳'
    # 圈码按出现顺序自动重排（纯排版，答案里重复的 ⑩ 之类在此修正）
    k = [-1]
    def _renum(m):
        k[0] += 1
        return circ[k[0]] if k[0] < len(circ) else m.group(0)
    q['answer'] = re.sub('[①-⑳]', _renum, q['answer'])

    if q['type'] == 'written':
        assert len(q['options']) == 4, f"{q['id']} options 需 4 项"
        assert len(set(q['options'])) == 4, f"{q['id']} options 有重复项"
        for _i, _o in enumerate(q['options']):
            assert _o.startswith('ABCD'[_i] + '. ') and _o[3:5] not in ('A.', 'B.', 'C.', 'D.'), f"{q['id']} 选项前缀异常: {_o[:12]}"
        assert q['answer'] == 'ABCD'[q['answerIndex']], f"{q['id']} answer 与 answerIndex 不一致"
        assert len(q['explain']) >= 60, f"{q['id']} explain <60"
    else:
        assert len(q['answer']) >= (300 if q['type'] == 'scenario' else 80), f"{q['id']} answer 过短"
    assert 'stem' in q, f"{q['id']} 缺 stem"


def main():
    fp = sys.argv[1]
    ns = {}
    exec(open(fp, encoding='utf-8').read(), ns)
    qs = ns['qs']
    ids = [q['id'] for q in qs]
    assert len(ids) == len(set(ids)), '批次内 ID 重复'
    for q in qs:
        validate(q)
    by_fp = {}
    for q in qs:
        by_fp.setdefault(route(q['id']), []).append(q)
    for rel, part in by_fp.items():
        path = os.path.join(DATA, rel)
        have = set()
        if os.path.exists(path):
            have = {json.loads(l)['id'] for l in open(path, encoding='utf-8') if l.strip()}
        dup = [q['id'] for q in part if q['id'] in have]
        assert not dup, f'{rel} 已存在 ID: {dup}'
        with open(path, 'a', encoding='utf-8') as f:
            for q in part:
                f.write(json.dumps(q, ensure_ascii=False) + '\n')
        print(f'{rel}: +{len(part)}')


main()
