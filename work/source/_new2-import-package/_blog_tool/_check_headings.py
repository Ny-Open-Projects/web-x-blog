# -*- coding: utf-8 -*-
import io, re
t = io.open(r'X:\new\ai课程\HANDOFF.md', encoding='utf-8').read()
m = re.findall(r'^#+.*(提示词模板|派发规则|验证配方|收尾核验).*$', t, re.M)
print(len(m), 'matching headings:')
for h in m:
    print('  ', h.encode('unicode_escape').decode()[:80])
