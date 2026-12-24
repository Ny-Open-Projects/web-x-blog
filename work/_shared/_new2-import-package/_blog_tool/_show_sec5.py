# -*- coding: utf-8 -*-
import io, os
p = r'X:\new\ai课程\HANDOFF.md'
with io.open(p, encoding='utf-8') as f:
    t = f.read()
start = t.find('## 五、在新电脑恢复运行（checklist）')
end = t.find('## 六、', start)
print(t[start:end if end > start else start + 1600])
