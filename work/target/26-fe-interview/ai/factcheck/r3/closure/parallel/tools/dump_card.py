import sys, os, glob
root='/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview/'
for cid in sys.argv[1:]:
    hits=[]
    for dp,dn,fn in os.walk(root):
        if '_archive' in dp: continue
        for f in fn:
            if f.startswith(cid+'-') or f.startswith(cid+'.'):
                hits.append(os.path.join(dp,f))
    for h in hits:
        print(f'===== {os.path.relpath(h,root)} =====')
        print(open(h,encoding='utf-8').read())
    if not hits:
        print(f'===== {cid} NOT FOUND =====')
