# -*- coding: utf-8 -*-
import io, os
p = r'X:\new\ai课程\HANDOFF.md'
with io.open(p, encoding='utf-8') as f:
    t = f.read()
checks = {
    '六·一 章节存在': '## 六·一、写作 agent 派发规程与提示词模板' in t,
    '派发规则存在': '单课单写者' in t and '批间自驱' in t,
    '提示词模板存在': '【提示词模板（复制后填 <占位符>）】' in t,
    '分课程配方存在': '【分课程验证配方】' in t and 'pg16_pgvector:mksz920' in t,
    '协调者收尾核验存在': '### 协调者收尾核验' in t,
    'HANDOFF 路径已 rebase': 'X:\\new\\ai课程' in t and 'D:\\ai\\video2text\\output\\ai课程' not in t,
    '进度数字 331': '331/433' in t,
}
ok = True
for k, v in checks.items():
    print(('PASS' if v else 'FAIL'), k)
    ok = ok and v
print('ALL PASS' if ok else 'SOME FAILED')
