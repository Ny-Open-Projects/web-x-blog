# -*- coding: utf-8 -*-
import sys, io, re

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

for p in sys.argv[1:]:
    with open(p, 'r', encoding='utf-8') as fh:
        txt = fh.read()
    cjk = re.findall(u'[\u4e00-\u9fff]', txt)
    mermaid = txt.count('```mermaid')
    blocks = len(re.findall(r'^```', txt, flags=re.M)) // 2
    print(p.split('\\')[-1], "CJK:", len(cjk), "mermaid:", mermaid, "code_blocks:", blocks)
