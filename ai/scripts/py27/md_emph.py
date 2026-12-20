#!/usr/bin/env python3
"""正文里裸写的 Python 标识符被 markdown 当成强调语法：检测 + 修复。

光看正则不行，合法的加粗标签（**问**、**结论**）和 Python 的 `**` 长得一样，
所以用 markdown-it 实际解析一遍，只认「真的被解析成了 strong」且像 Python 写法的：

- dunder：`__init__`、`__slots__` 这种双下划线名没加反引号 → 渲染成粗体，下划线没了
- stars：幂运算，开定界符两边都是操作数（`2**64`、`(10**6`），和同行另一个 `**` 配成一对
  → 中间一段被加粗，星号没了
- kw：像 `**kwargs` 的开定界符和后面的 `**` 配成了一对。它也可能只是合法加粗后面
  跟了个英文词（`**Redis 持久化**`），所以只认两种：闭定界符本身夹在词里（`与 2**10`），
  或者是调用写法（`Item(**x)`）。

修法是给标识符补反引号。贴着汉字的闭定界符是合法加粗的另一半，不动。
只动正文散文；围栏代码不经过 markdown 解析，天然不受影响。

    python3 ai/scripts/py27/md_emph.py scan     # 只读：统计
    python3 ai/scripts/py27/md_emph.py apply    # 修复；修完重扫，必须扫出 0 处才落盘
    python3 ai/scripts/py27/md_emph.py verify   # 渲染后核对双下划线名的出现次数
"""
import html
import re
import string
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from markdown_it import MarkdownIt  # noqa: E402

from polish import all_cards, split_fm, tokenize  # noqa: E402

MD = MarkdownIt("commonmark")
ESCAPABLE = set(string.punctuation)
ALNUM_BR = re.compile(r"[A-Za-z0-9_\)\]]")
LEFT = re.compile(r"(?:(?:[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)*(?:\(\))?)|\d+(?:\.\d+)?)$")
RIGHT = re.compile(r"(?:(?:[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)*(?:\(\))?)|\d+(?:\.\d+)?)(?:[+-]\d+)?")
IDENT = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
WORD = re.compile(r"[A-Za-z0-9_]")
DUNDER = re.compile(r"(?<![`\w\\])__[A-Za-z][A-Za-z0-9_]*__(?![`\w])")
ENTITY = re.compile(r"&(?:#[xX]?[0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);")


def adv_text(raw, cur, want):
    """raw[cur:] 按 markdown 的转义 / 实体解码规则往前走，走出来的字符要等于 want。
    markdown-it 会吞掉 token 边界上的前导空白，所以走不通时允许 raw 里多出几个空格再试一次。"""
    r = _adv(raw, cur, want)
    if r is None and want and not want[0].isspace():
        i = cur
        while i < len(raw) and raw[i] in " \t":
            i += 1
        r = _adv(raw, i, want) if i > cur else None
    return r


def _adv(raw, cur, want):
    out, i = [], cur
    while len(out) < len(want):
        if i >= len(raw):
            return None
        c = raw[i]
        if c == "\\" and i + 1 < len(raw) and raw[i + 1] in ESCAPABLE:
            out.append(raw[i + 1])
            i += 2
        elif c == "&":
            m = ENTITY.match(raw, i)
            if m and want[len(out):].startswith(html.unescape(m.group(0))):
                out.extend(html.unescape(m.group(0)))
                i = m.end()
            else:
                out.append(c)
                i += 1
        else:
            out.append(c)
            i += 1
    return i if "".join(out) == want else None


def adv_code(raw, cur, want):
    """行内代码：开围栏、内容、同长度闭围栏。内容按 CommonMark 规则换行变空格、两端空格各去一个。"""
    m = re.match(r"`+", raw[cur:])
    if not m:
        return None
    n = len(m.group(0))
    m2 = re.search(r"(?<!`)`{%d}(?!`)" % n, raw[cur + n :])
    if not m2:
        return None
    start, end = cur + n, cur + n + m2.start()
    inner = raw[start:end].replace("\n", " ")
    if inner.startswith(" ") and inner.endswith(" ") and inner.strip():
        inner = inner[1:-1]
    return end + n if inner == want else None


def map_content(content, lines, start):
    """inline 片段每一行在源文件里的位置：[(片段内偏移, 文件行号, 列)]。对不上返回 None。"""
    pos, cur, li = [], 0, start
    for part in content.split("\n"):
        col = lines[li].find(part) if li < len(lines) and part else 0
        if part and col < 0:
            return None
        pos.append((cur, li, col))
        cur += len(part) + 1
        li += 1
    return pos


def strong_pairs(lines, pred):
    """用 markdown-it 解析一遍，收集 strong 对。pred(lines, 开位置, 闭位置, 定界符) 返回标签或 None。
    返回 (命中的 strong 对, 对不上源文件的段落, 没走通的段落)。"""
    out, unresolved, skipped = [], 0, 0
    for tok in MD.parse("\n".join(lines)):
        if tok.type != "inline" or tok.map is None or not tok.children:
            continue
        content = tok.content
        pos = map_content(content, lines, tok.map[0])
        if pos is None:
            unresolved += 1
            continue

        def where(off, pos=pos):
            best = pos[0]
            for p in pos:
                if p[0] <= off:
                    best = p
                else:
                    break
            return best[1], best[2] + off - best[0]

        def close_paren(i, content=content):
            depth = 0
            while i < len(content):
                c = content[i]
                if c == "\\":
                    i += 2
                    continue
                if c == "(":
                    depth += 1
                elif c == ")":
                    depth -= 1
                    if depth == 0:
                        return i + 1
                i += 1
            return None

        cur, stack, ok = 0, [], True
        for ch in tok.children:
            t = ch.type
            if t in ("strong_open", "strong_close"):
                if content[cur : cur + 2] != ch.markup:
                    ok = False
                    break
                at = cur
                cur += 2
                if t == "strong_open":
                    stack.append((at, ch.markup))
                elif stack:
                    op, mk = stack.pop()
                    label = pred(lines, where(op), where(at), mk)
                    if label:
                        out.append(((where(op), where(at)), label))
            elif t in ("em_open", "em_close"):
                if content[cur : cur + 1] != ch.markup:
                    ok = False
                    break
                cur += 1
            elif t == "code_inline":
                nxt = adv_code(content, cur, ch.content)
                if nxt is None:
                    ok = False
                    break
                cur = nxt
            elif t in ("text", "html_inline"):
                nxt = adv_text(content, cur, ch.content)
                if nxt is None:
                    ok = False
                    break
                cur = nxt
            elif t == "softbreak":
                cur += 1
            elif t == "hardbreak":
                cur += 2 if content[cur : cur + 2] == "\\\n" else 1
            elif t == "link_open":
                if content[cur] != "[":
                    ok = False
                    break
                cur += 1
            elif t == "link_close":
                if content[cur] != "]":
                    ok = False
                    break
                cur += 1
                if cur < len(content) and content[cur] == "(":
                    nxt = close_paren(cur)
                elif cur < len(content) and content[cur] == "[":
                    nxt = content.find("]", cur) + 1
                else:
                    nxt = cur
                if not nxt or (nxt <= cur and content[cur : cur + 1] in "(["):
                    ok = False
                    break
                cur = nxt
            elif t == "image":
                j = content.find("](", cur) if content[cur : cur + 2] == "![" else -1
                nxt = close_paren(j + 1) if j >= 0 else None
                if nxt is None:
                    ok = False
                    break
                cur = nxt
            else:
                ok = False
                break
        if not ok:
            skipped += 1
    return out, unresolved, skipped


def pred(lines, o, c, mk):
    """这一对 strong 像不像 Python 写法被当成了加粗。"""
    (lo, co), (lc, cc) = o, c
    l1 = lines[lo]
    before = l1[co - 1] if co > 0 else ""
    after = l1[co + 2 : co + 3]
    if mk == "__":
        inner = l1[co + 2 : cc] if lo == lc else ""
        return "dunder" if re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*", inner or "") else None
    if (ALNUM_BR.match(before) and WORD.match(after)) or (before == "(" and after.isdigit()):
        return "stars"
    if (before == "" or (before.isascii() and not before.isalnum() and before not in "*`_")) and re.match(
        r"[A-Za-z_]", after
    ):
        return "kw"
    return None


def in_tag(line, col):
    """col 之前有没有一个没闭合的 HTML 标签。小于号后面紧跟 ASCII 字母才算标签，`a < b` 不算。"""
    k = line.rfind("<", 0, col)
    if k < 0 or not re.match(r"[A-Za-z/!?]", line[k + 1 : k + 2]):
        return False
    return line.find(">", k, col) < 0


def token_span(line, col):
    """`**` 所在的 Python 写法整体：`2**31-1`、`x**y`、`size()**n`、`**kwargs`、`(10**8+1)**2-1`。"""
    right = RIGHT.match(line, col + 2)
    start = None
    left = LEFT.search(line, 0, col)
    if left:
        start = left.start()
    elif line[col - 1 : col] == ")":
        depth, i = 0, col - 1
        while i >= 0:
            if line[i] == ")":
                depth += 1
            elif line[i] == "(":
                depth -= 1
                if depth == 0:
                    break
            i -= 1
        if i >= 0 and re.fullmatch(r"\([\x21-\x7e]*\)", line[i:col]):
            start = i
    if right:
        return (start if start is not None else col), right.end()
    if start is not None:
        return start, col + 2
    return col, col + 2


def _merge_right(line, b):
    """b 是刚补的代码段的闭围栏后面一格；右边紧挨着另一个代码段就并成一个。"""
    m = re.match(r"`+", line[b:])
    if not m:
        return line
    n1 = len(m.group(0))
    m2 = re.search(r"(?<!`)`{%d}(?!`)" % n1, line[b + n1 :])
    if not m2 or "`" in line[b + n1 : b + n1 + m2.start()]:
        return line
    close = b + n1 + m2.start()
    return line[: b - 1] + line[b + n1 : close] + "`" + line[close + n1 :]


def wrap(line, a, b):
    """line[a:b] 包上反引号；左右紧挨着行内代码就并成一个代码段（`n`**2 → `n**2`）。"""
    tok = line[a:b]
    if a > 0 and line[a - 1] == "`":
        j = a - 1
        while j >= 0 and line[j] == "`":
            j -= 1
        n1, run_start = a - 1 - j, j + 1
        k = run_start - 1
        while k >= 0:
            if line[k] == "`":
                e = k
                while e >= 0 and line[e] == "`":
                    e -= 1
                if k - e == n1:
                    inner = line[k + 1 : run_start]
                    if "`" not in inner:
                        line = line[: e + 1] + "`" + inner + tok + "`" + line[b:]
                        return _merge_right(line, e + 2 + len(inner) + len(tok) + 1)
                    break
                k = e
            else:
                k -= 1
    line = line[:a] + "`" + tok + "`" + line[b:]
    return _merge_right(line, b + 2)


def confirmed(lines, pair):
    """scan 直接认 dunder / stars。kw 要再分：`**Redis 持久化**`、`**frozen=True**` 这种合法加粗的
    开定界符后面也跟英文词，不能一律当 Python。只认两种：闭定界符本身夹在词里（`与 2**10`），
    或者是调用写法——`**` 前面是 `(` 或 `,`、后面的标识符紧跟 `)`（`Item(**x)`）。"""
    (o, c), kind = pair
    if kind != "kw":
        return True
    after_c = lines[c[0]][c[1] + 2 : c[1] + 3]
    if after_c.isascii() and after_c.isalnum():
        return True
    l1 = lines[o[0]]
    m = re.match(r"[A-Za-z_][A-Za-z0-9_]*\)", l1[o[1] + 2 :])
    return bool(m) and o[1] > 0 and l1[o[1] - 1] in "(,"


def fix_lines(lines, todo):
    """补反引号。同一行从右往左改，前面的位置才不会串。"""
    spans = []
    for (o, c), kind in todo:
        lo, co = o
        lc, cc = c
        if kind == "dunder":
            spans.append((lo, co, cc + 2))
            continue
        spans.append((lo, *token_span(lines[lo], co)))
        # 闭定界符贴着 ASCII 词才是 Python 写法；贴着汉字的是合法加粗的另一半，不动
        prev = lines[lc][cc - 1 : cc]
        if prev and (ALNUM_BR.match(prev) or prev == "("):
            spans.append((lc, *token_span(lines[lc], cc)))
    tags = 0
    shifted = {}  # 同一行里右边已经补过的位置，包住它们的大段要把右端往后挪
    for ln, a, b in sorted(set(spans), reverse=True):
        line = lines[ln]
        b += sum(d for pos, d in shifted.get(ln, []) if a < pos < b)
        if b > len(line) or line[a:b].count("`") % 2:
            continue
        if in_tag(line, a):
            tags += 1
            continue
        if line[a:b].count("`"):  # 里面已经补过一个代码段：并成一个
            lines[ln] = line[:a] + "`" + line[a:b].replace("`", "") + "`" + line[b:]
        else:
            lines[ln] = wrap(line, a, b)
        shifted.setdefault(ln, []).append((a, len(lines[ln]) - len(line)))
    return tags


def plan(path):
    old = path.read_text(encoding="utf-8")
    fm, body = split_fm(old)
    lines = body.split("\n")
    total, tags, skipped = [], 0, 0
    for _ in range(4):
        found, _, sk = strong_pairs(lines, pred)
        skipped = max(skipped, sk)
        todo = [p for p in found if confirmed(lines, p)]
        if not todo:
            break
        total += [p for p in todo if p not in total]
        tags += fix_lines(lines, todo)
    left, unresolved, sk = strong_pairs(lines, pred)
    left = [p for p in left if confirmed(lines, p)]
    return old, fm + "\n".join(lines), total, left, unresolved, skipped + tags


def cmd_scan():
    kinds, cards, unresolved, skipped = Counter(), 0, 0, 0
    for p in all_cards():
        _, _, total, _, un, sk = plan(p)
        unresolved += un
        skipped += sk
        if total:
            cards += 1
            kinds.update(k for _, k in total)
    print(f"误伤 {sum(kinds.values())} 处 / {cards} 张：{dict(kinds)}；对不上源文件的段落 {unresolved}，没走通的段落 {skipped}")


def cmd_apply():
    changed = fails = 0
    for p in all_cards():
        old, new, total, left, _, _ = plan(p)
        if not total:
            continue
        _, obody = split_fm(old)
        _, nbody = split_fm(new)
        fence = lambda segs: [t for k, t in segs if k in ("code", "url")]
        if left or fence(tokenize(obody)) != fence(tokenize(nbody)):
            fails += 1
            print("修完仍有残留或动到了围栏代码 / URL，拒绝写入:", p.name[:44], left[:2])
            continue
        p.write_text(new, encoding="utf-8")
        changed += 1
    print(f"已修 {changed} 张，拒绝 {fails} 张")
    return 1 if fails else 0


def visible(rendered):
    """渲染结果去掉标签后的文字。围栏代码先剔掉，免得代码里的标识符把计数凑平。"""
    no_pre = re.sub(r"<pre\b.*?</pre>", "", rendered, flags=re.S)
    return re.sub(r"\s+", "", html.unescape(re.sub(r"<[^>]+>", "", no_pre)))


def cmd_verify():
    """围栏之外的每个双下划线名，渲染后的出现次数要和源文件一致（被当成加粗会丢下划线）。"""
    bad, cards = 0, 0
    for p in all_cards():
        _, body = split_fm(p.read_text(encoding="utf-8"))
        src = Counter(m.group(0) for k, seg in tokenize(body) if k != "code" for m in DUNDER.finditer(seg))
        if not src:
            continue
        vis = visible(MD.render(body))
        miss = {t: n - vis.count(t) for t, n in src.items() if vis.count(t) < n}
        if miss:
            bad += sum(miss.values())
            cards += 1
            if cards <= 8:
                print("  渲染后丢失:", p.name[:30], dict(list(miss.items())[:3]))
    print(f"渲染后丢失的双下划线名 {bad} 处 / {cards} 张")
    return 1 if bad else 0


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "scan"
    if cmd == "scan":
        cmd_scan()
    elif cmd == "apply":
        sys.exit(cmd_apply())
    elif cmd == "verify":
        sys.exit(cmd_verify())
    else:
        sys.exit(f"未知子命令: {cmd}")
