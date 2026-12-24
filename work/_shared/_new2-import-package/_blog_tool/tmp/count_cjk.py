import io, re

def count(p):
    with io.open(p, 'r', encoding='utf-8') as f:
        t = f.read()
    return len(re.findall(u'[\u4e00-\u9fff\u3400-\u4dbf]', t))

with io.open(r'D:\ai\video2text\_blog_tool\tmp\count_list.txt', 'r', encoding='utf-8') as f:
    paths = [l.strip() for l in f if l.strip()]

for p in paths:
    try:
        print(p.split('\\')[-1].encode('unicode_escape').decode('ascii')[-60:], count(p))
    except Exception as e:
        print('ERR', repr(e))
