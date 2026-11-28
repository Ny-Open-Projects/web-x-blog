# -*- coding: utf-8 -*-
"""Unzip both lostsystem.zip versions into ASCII stage dirs."""
import zipfile, os, glob, shutil

BASE = r'X:\学习\AI\done\1\mksz952-Java大模型工程能力必修课，LangChain4j入门到实践'
# find the zip files under code/unzip-target
zips = glob.glob(os.path.join(BASE, 'code', 'unzip-target', '*', '*', '*版本', 'lostsystem.zip'))
print('found zips:', zips)
for z in zips:
    low = z
    # determine which version folder it is in
    if '老' in z:
        dest = r'D:\ai\video2text\_blog_tool\stage\mksz952\lostsystem_old'
    else:
        dest = r'D:\ai\video2text\_blog_tool\stage\mksz952\lostsystem_new'
    if os.path.isdir(dest):
        shutil.rmtree(dest)
    os.makedirs(dest)
    with zipfile.ZipFile(z) as f:
        for info in f.infolist():
            # fix GBK-decoded names if needed: zipfile already decodes cp437 for non-utf8 flag
            name = info.filename
            if not (info.flag_bits & 0x800):
                try:
                    name = info.filename.encode('cp437').decode('gbk')
                except Exception:
                    pass
            target = os.path.join(dest, name.replace('/', os.sep))
            if info.is_dir() or name.endswith('/'):
                os.makedirs(target, exist_ok=True)
                continue
            os.makedirs(os.path.dirname(target), exist_ok=True)
            with f.open(info) as src, open(target, 'wb') as dst:
                dst.write(src.read())
    print('extracted', z, '->', dest)
print('OK')
