# -*- coding: utf-8 -*-
import os
t = r'D:\ai\video2text\output\mksz948\target'
old = os.path.join(t, '9-8-SpringAI开发第一个MCP工具：DateTool与MethodToolCallbackProvider.md')
if os.path.isfile(old):
    os.remove(old)
    print('removed old duplicate 9-8')
n98 = len([x for x in os.listdir(t) if x.startswith('9-8')])
n_all = len(os.listdir(t))
print('9-8 files now:', n98, '| total files:', n_all)
