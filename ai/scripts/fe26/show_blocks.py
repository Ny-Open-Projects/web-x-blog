"""打印卡片里的代码块（只读）。用法：show_blocks.py H5-277 H5-281 ..."""
import glob, re, sys
for i in sys.argv[1:]:
    f = [x for x in glob.glob('work/target/26-fe-interview/*/' + i + '-*.md') if 'factcheck' not in x]
    if not f:
        print('=====', i, 'NOT FOUND'); continue
    s = open(f[0], encoding='utf-8').read()
    blocks = re.findall(r'```(?:javascript|js|ts|typescript)\n(.*?)```', s, re.S)
    print('=====', i, f[0].split('/')[-1][:48], 'blocks', len(blocks))
    for n, b in enumerate(blocks):
        print('--- block', n, len(b.splitlines()), 'lines')
        print(b)
