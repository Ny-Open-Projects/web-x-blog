#!/usr/bin/env python3
"""26 号课题卡精确替换工具：按编号定位题卡，逐条断言「原文恰好出现一次」后替换。

用法（在仓库根目录执行）：
    import sys; sys.path.insert(0, 'ai/scripts')
    from fe26_fix import apply
    apply('VIZ-274', [(old, new), ...])

- old 按行给出时自动容忍每行行尾空白；new 原样写入。
- old 为整行且 new 为空串时，连同换行一起删。
- 任一条匹配数不为 1 即中止，整张卡不落盘（不留半成品）。
- apply_rx 的替换串按字面量写入：不能写反向引用（如反斜杠加分组序号，会直接报错），要保留的内容自己写进替换串。
"""
import glob
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
CARD_ROOT = ROOT / 'work/target/26-fe-interview'


def card(card_id):
    """编号 → 题卡路径（排除归档与 _prep）；命中不是恰好一张就报错。"""
    hits = [p for p in glob.glob(str(CARD_ROOT / '**' / f'{card_id}-*.md'), recursive=True)
            if '_archive' not in p and '/_prep/' not in p]
    if len(hits) != 1:
        raise SystemExit(f'[fe26_fix] {card_id} 命中 {len(hits)} 张：{hits}')
    return Path(hits[0])


def _pattern(old):
    """逐行匹配：忽略每行缩进与行尾空白（转写时最容易看错的正是缩进）。

    末行只匹配到给出的内容为止，不吞行尾空白（old 常常只是行首一段，后面还有注释）。
    """
    lines = old.rstrip('\n').split('\n')
    body = r'\n[ \t]*'.join(re.escape(l.strip()) for l in lines)
    return r'(?P<ind>[ \t]*)' + body


def _reindent(new, base):
    """new 按原样书写（首行带不带缩进都行）：以第一个非空行的缩进为基准逐行去掉，再统一加上匹配行原有的缩进。

    比首行更靠左的行按首行处理（钳到 0），所以首行要写成本段最靠左的那一行。
    2026-12-12 修过一次实现错误：旧版切的是 l[缩进-pad:]，首行缩进被叠加到 base 上、后面各行被顶平。
    """
    lines = new.split('\n')
    first = next((l for l in lines if l.strip()), '')
    pad = len(first) - len(first.lstrip(' '))
    return '\n'.join((base + l[min(pad, len(l) - len(l.lstrip(' '))):]) if l.strip() else '' for l in lines)


def apply(card_id, reps):
    """reps: [(old, new), ...] 字面量替换，全部命中恰好一次才写盘；返回题卡路径。

    old 以换行结尾表示整行删除（连同行尾空白与换行）；new 按相对缩进书写，落到匹配行的缩进上。
    """
    pats = []
    for old, new in reps:
        pat = _pattern(old) + (r'[ \t]*\n' if old.endswith('\n') else '')
        pats.append((pat, new, True))
    return apply_patterns(card_id, pats)


def apply_rx(card_id, reps):
    """reps: [(正则, 替换), ...]：原文里夹着对齐空格、或要整段替换时用；同样要求恰好命中一次。

    替换串不支持反向引用（\\1 会原样落盘，所以直接报错）。
    """
    return apply_patterns(card_id, [(pat, new, False) for pat, new in reps])


def apply_patterns(card_id, pats):
    p = card(card_id)
    text = p.read_text(encoding='utf-8')
    for i, (pat, new, reindent) in enumerate(pats, 1):
        # 替换串按字面量写入：正则的反向引用不会被展开，写 \\1 会原样落盘（2026-12-12 踩过）
        if not reindent and re.search(r'\\[0-9]', new):
            raise SystemExit(f'[fe26_fix] {card_id} 第 {i} 条的替换串含 \\N 反向引用，apply_rx 不展开；'
                             f'请把捕获的内容直接写进替换串')
        rep = (lambda m: _reindent(new, m.group('ind'))) if reindent else (lambda m: new)
        text2, n = re.subn(pat, rep, text)
        if n != 1:
            raise SystemExit(f'[fe26_fix] {card_id} 第 {i} 条命中 {n} 次（应为 1）：{pat[:70]}')
        text = text2
    p.write_text(text, encoding='utf-8')
    print(f'{card_id}: {len(pats)} 处已落地  {p.relative_to(ROOT)}')
    return p


if __name__ == '__main__':
    sys.exit('请作为模块引用：from fe26_fix import apply')
