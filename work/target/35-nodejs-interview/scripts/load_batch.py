#!/usr/bin/env python3
"""块格式批次加载器：python3 -I scripts/load_batch.py <块文件> <模块> <起始号>
把块文件转成 hand_runner.py 能执行的批次（固定写到 /tmp/c35_last_batch.py），全部校验通过才写。

块格式（一题一块，行首标记）：
@ I <topic> | L3 | 3 | 高频 | tag1, tag2
S: 题干
A: 答案（I/G/D 必填；句号结尾；不含半角问号与竖线）
E: 解析（W 必填，不少于 60 字；不要用字母指代选项）
O: 正确项 ;; 错项1 ;; 错项2 ;; 错项3（W 必填；正确项位置自动轮转）
F: 追问1 ;; 追问2

题型：I 面试（答案不少于 120 字）、W 笔试单选、G 场景（答案不少于 300 字）、D 算法（答案不少于 80 字）。"""
import json
import re
import sys

TYPES = {'I': 'interview', 'W': 'written', 'WA': 'written', 'G': 'scenario', 'D': 'algorithm'}
MIN_LEN = {'I': 120, 'G': 300, 'D': 80, 'WA': 120}
ORDER = [0, 2, 1, 3, 1, 0, 3, 2]  # 正确项轮转位置，避免位置偏置
OUT = '/tmp/c35_last_batch.py'


def parse(text):
    # S/A/O/E/F 之后的续行（不属于任何字段标记）追加到上一个字段，保留换行
    blocks, cur, last = [], None, None
    for ln, raw in enumerate(text.split('\n'), 1):
        line = raw.strip()
        if not line or line.startswith('#'):
            continue
        tag, _, body = line.partition(' ')
        tag = tag.rstrip(':')
        body = body.strip()
        if tag == '@':
            cur = {'line': ln, 'head': [_x.strip() for _x in body.split('|')]}
            blocks.append(cur); last = None
        elif tag in ('S', 'A', 'O', 'E', 'F'):
            assert cur is not None, f'第 {ln} 行缺少 @ 头'
            cur[tag] = body; last = tag
        else:
            assert last is not None, f'第 {ln} 行不是字段也不属于任何字段: {line[:30]}'
            cur[last] += '\n' + line
    return blocks


def build(blocks, mod, start):
    qs = []
    for n, b in enumerate(blocks):
        qid = f'{mod}-{n + start:04d}'
        kind, topic = b['head'][0].split(None, 1)
        level, diff, freq, *tags = b['head'][1:]
        assert kind in TYPES, f'{qid} 题型标记非法: {kind}'
        assert len(b['head']) == 5, f'{qid} @ 头应为 6 段: {b["head"]}'
        assert level in ('L1', 'L2', 'L3', 'L4', 'L5'), f'{qid} level 非法'
        assert freq in ('高频', '常考', '了解'), f'{qid} freq 非法'
        q = {'id': qid, 'type': TYPES[kind], 'module': mod, 'topic': topic, 'level': level,
             'difficulty': int(diff), 'tags': [t.strip() for t in ','.join(tags).split(',') if t.strip()],
             'freq': freq, 'stem': b['S'], 'answer': b.get('A', ''), 'followups': []}
        if 'F' in b:
            q['followups'] = [f.strip() for f in b['F'].split(';;') if f.strip()]
        if kind not in ('W', 'WA'):
            assert len(q['followups']) >= 2 and all(f.endswith('？') for f in q['followups']), f'{qid} 追问需不少于 2 条且以「？」结尾'
        if kind == 'WA':
            # 论述型笔试：answer + followups + subType=analysis，无选项
            assert 'O' not in b, f'{qid} 论述题不填 O 行'
            assert q['answer'].endswith('。'), f'{qid} answer 未以句号结尾'
            assert len(q['answer']) >= MIN_LEN['WA'], f'{qid} answer 过短（{len(q["answer"])} < {MIN_LEN["WA"]}）'
            assert len(q['followups']) >= 2 and all(f.endswith('？') for f in q['followups']), f'{qid} 追问需不少于 2 条且以「？」结尾'
            q['subType'] = 'analysis'
        elif kind == 'W':
            opts = [o.strip() for o in b['O'].split(';;')]
            assert len(opts) == 4 and len(set(opts)) == 4, f'{qid} O 需 4 个互不相同的选项'
            assert 'A' not in b, f'{qid} 笔试题不填 A 行'
            pos = ORDER[n % len(ORDER)]
            wrong = opts[1:]
            wrong.insert(pos, opts[0])
            q.update(subType='single', options=[k + '. ' + t for k, t in zip('ABCD', wrong)], answerIndex=pos,
                     answer='ABCD'[pos], explain=b['E'])
            assert len(q['explain']) >= 60, f'{qid} explain 不足 60 字'
            bad = re.search(r'[ABCD]\s?[项\.]|选\s?[ABCD]\b', q['explain'])
            assert not bad, f'{qid} 解析疑似用字母指代选项: {bad.group(0)}'
            for t in q['options'] + [q['explain']]:
                assert not re.search(r'\b[ABCD]\d{2}-\d{3,4}\b', t), f'{qid} 不要写题号交叉引用'
        else:
            assert q['answer'].endswith('。'), f'{qid} answer 未以句号结尾'
            bare = re.sub(r'`[^`]*`', '', q['answer'])   # 行内代码里的 ? 与 || 是合法 JS，不计
            bare = re.sub(r'\?\?|\|\||\?\.|\?\?', '', bare)  # 空值合并、逻辑或、可选链运算符
            assert '?' not in bare and '|' not in bare, f'{qid} answer 含半角问号或竖线'
            assert len(q['answer']) >= MIN_LEN[kind], f'{qid} answer 过短（{len(q["answer"])} < {MIN_LEN[kind]}）'
            assert not re.search(r'\b[ABCD]\d{2}-\d{3,4}\b', q['answer'] + q['stem']), f'{qid} 不要写题号交叉引用'
        qs.append(q)
    return qs


def main():
    src, mod, start = sys.argv[1], sys.argv[2], int(sys.argv[3])
    blocks = parse(open(src, encoding='utf-8').read())
    qs = build(blocks, mod, start)
    payload = json.dumps(qs, ensure_ascii=False)
    assert "'''" not in payload, '内容里不要出现三连单引号'
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write("import json\nqs = json.loads(r'''" + payload + "''')\n")
    kinds = {}
    for q in qs:
        kinds[q['type']] = kinds.get(q['type'], 0) + 1
    print(f'{src} -> {OUT}: {len(qs)} 题 {kinds}（{mod}-{start:04d} ~ {qs[-1]["id"]}）')


main()
