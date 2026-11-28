# -*- coding: utf-8 -*-
"""Move all task artifacts into D:\ai\video2text\output\ai课程\ (self-contained handoff)."""
import os, shutil, json

OUT = r'D:\ai\video2text\output'
NEW = os.path.join(OUT, 'ai课程')
TOOL_OLD = r'D:\ai\video2text\_blog_tool'
TOOL_NEW = os.path.join(NEW, '_blog_tool')

items = [
    'mksz1009', 'mksz737', 'mksz920', 'mksz948', 'mksz952',
    'progress', '_progress.json', 'HANDOFF.md', 'PROMPT_course_to_blog.md',
]
os.makedirs(NEW, exist_ok=True)
for it in items:
    src = os.path.join(OUT, it)
    dst = os.path.join(NEW, it)
    if os.path.isdir(src):
        if os.path.isdir(dst):
            print('skip existing dir:', it)
        else:
            shutil.move(src, dst)
            print('moved dir :', it)
    elif os.path.isfile(src):
        shutil.move(src, dst)
        print('moved file:', it)
    else:
        print('MISSING   :', it)

if os.path.isdir(TOOL_OLD):
    if os.path.isdir(TOOL_NEW):
        # merge: move children
        for fn in os.listdir(TOOL_OLD):
            shutil.move(os.path.join(TOOL_OLD, fn), os.path.join(TOOL_NEW, fn))
        os.rmdir(TOOL_OLD)
        print('moved dir : _blog_tool (merged)')
    else:
        shutil.move(TOOL_OLD, TOOL_NEW)
        print('moved dir : _blog_tool')

print('---- new layout ----')
for root, dirs, files in os.walk(NEW):
    depth = root[len(NEW):].count(os.sep)
    if depth <= 1:
        print('%s  (files=%d, subdirs=%d)' % (root[len(OUT)+1:], len(files), len(dirs)))
