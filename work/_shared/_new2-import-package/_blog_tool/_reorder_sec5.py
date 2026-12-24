# -*- coding: utf-8 -*-
import io, os, re
p = r'X:\new\ai课程\HANDOFF.md'
with io.open(p, encoding='utf-8') as f:
    t = f.read()
start = t.find('## 五、在新电脑恢复运行（checklist）')
end = t.find('## 六、', start)
sec = t[start:end]
# extract numbered items
items = re.findall(r'^\d+\. .*$', sec, re.M)
assert len(items) == 9, 'expected 9 items, got %d' % len(items)
# desired order: carry(1) -> rebase(0) -> materials(2) -> env(3) -> watch(4) -> dispatch(5) -> strategy(6) -> firstwave(7) -> template(8)
order = [1, 0, 2, 3, 4, 5, 6, 7, 8]
head = sec[:sec.find('0. 【每次搬家后必做】')]
rebuilt_lines = []
for n, idx in enumerate(order, 1):
    line = items[idx]
    rebuilt_lines.append(re.sub(r'^\d+\.', '%d.' % n, line, count=1))
new_sec = head + '\n'.join(rebuilt_lines) + '\n\n'
t = t[:start] + new_sec + t[end:]
with io.open(p, 'w', encoding='utf-8') as f:
    f.write(t)
print('section five reordered:')
for line in rebuilt_lines:
    print(' ', line[:64].encode('unicode_escape').decode()[:70])
