# -*- coding: utf-8 -*-
"""
Migrate course blog outputs from X: target dirs to D:\ai\video2text\output\<cid>\target\
(MOVE, not copy), then rewrite state files (target_dir, done[].file) so progress
pages and future agents use the new paths. Idempotent-ish: skips courses whose
files were already moved (source target missing or empty).
"""
import json, os, shutil

BASE_RESOURCE = r'X:\学习\AI\done\1-resource'
PROG_DIR = r'D:\ai\video2text\output\progress'
OUT_DIR = r'D:\ai\video2text\output'
COURSES = ['mksz1009', 'mksz737', 'mksz920', 'mksz948', 'mksz952']

def main():
    for cid in COURSES:
        sp = os.path.join(PROG_DIR, '_state_%s.json' % cid)
        with open(sp, encoding='utf-8') as f:
            st = json.load(f)
        old_target = st.get('target_dir') or os.path.join(BASE_RESOURCE, st['name'], 'target')
        new_target = os.path.join(OUT_DIR, cid, 'target')
        moved = skipped = 0
        if os.path.isdir(old_target):
            os.makedirs(new_target, exist_ok=True)
            for fn in os.listdir(old_target):
                src = os.path.join(old_target, fn)
                if not os.path.isfile(src):
                    continue
                dst = os.path.join(new_target, fn)
                if os.path.exists(dst):
                    skipped += 1
                    os.remove(src)
                    continue
                shutil.move(src, dst)
                moved += 1
            # remove the now-empty source target dir only; NEVER touch the course root
            try:
                os.rmdir(old_target)
            except OSError:
                pass  # not empty; leave as-is
        # rewrite state paths
        st['target_dir'] = new_target
        for k, d in (st.get('done') or {}).items():
            fp = d.get('file')
            if fp and old_target in fp:
                d['file'] = fp.replace(old_target, new_target)
        cur = st.get('current')
        if cur:
            pass  # current holds no file path, only metadata
        st['updated_at'] = __import__('time').strftime('%Y-%m-%d %H:%M:%S')
        with open(sp, 'w', encoding='utf-8') as f:
            json.dump(st, f, ensure_ascii=False, indent=1)
        # verify
        n_new = len([x for x in os.listdir(new_target)]) if os.path.isdir(new_target) else 0
        print('%s: moved=%d skipped_existing=%d, new_target_files=%d, done_entries=%d' % (
            cid, moved, skipped, n_new, len(st.get('done') or {})))
    print('migrate complete')

if __name__ == '__main__':
    main()
