#!/usr/bin/env python3
"""27 号课进站的隔离 hexo 构建验证。

全站一万四千多篇在本机已经构建不动（见 ai/scripts/duyi_hexo_build.py 的说明），
所以搭一个只含 py-interview-3000 稿件的镜像站：同一套 _config.yml / 主题 / 插件 /
scripts，产出 5000 个文章页。只做验证，不回灌 public —— 隔离站的侧栏、归档只含这
5000 篇，和全站构建出来的页面不一样，回灌会留下导航不对的页面。

    python3 ai/scripts/py27/hexo_iso_build.py [--heap-mb 16384] [--keep]
    python3 ai/scripts/py27/hexo_iso_build.py --reuse          # 不重新构建，只按上次留下的镜像站重数

退出码：0 通过；1 页数不足或日志有 ERROR / FATAL；3 已有 hexo 在跑（让位，别并发）。
日志落在 ai/memory/py27-audit/hexo-iso-build.log。
"""
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path("/Users/Wang/Code/github/web-x-blog")
BLOG = ROOT / "work/blog"
POSTS = BLOG / "source/_posts/py-interview-3000"
ISO = Path("/tmp/py27-iso")
LOG = ROOT / "ai/memory/py27-audit/hexo-iso-build.log"


def link(src, dst):
    if os.path.lexists(dst):
        if os.path.isdir(dst) and not os.path.islink(dst):
            shutil.rmtree(dst)
        else:
            os.remove(dst)
    os.symlink(src, dst)


def prepare_iso():
    if ISO.exists():
        shutil.rmtree(ISO)
    (ISO / "source/_posts").mkdir(parents=True)
    for name in ("_config.yml", "package.json", "scripts", "themes"):
        if (BLOG / name).exists():
            link(BLOG / name, ISO / name)
    link(BLOG / "node_modules", ISO / "node_modules")
    for p in sorted((BLOG / "source").iterdir()):
        if p.name != "_posts":
            link(p, ISO / "source" / p.name)
    link(POSTS, ISO / "source/_posts" / POSTS.name)


def run_build(heap_mb):
    env = dict(os.environ, NODE_OPTIONS=f"--max-old-space-size={heap_mb}")
    t0 = time.time()
    with open(LOG, "wb") as log:
        proc = subprocess.run(
            ["node", str(BLOG / "node_modules/.bin/hexo"), "generate"],
            cwd=ISO, env=env, stdout=log, stderr=subprocess.STDOUT,
        )
    return proc.returncode, time.time() - t0


def post_pages(public):
    """文章页：public/年/月/日/py-interview-3000/<slug>/index.html。返回 {slug: path}。"""
    return {p.parent.name: p for p in public.glob(f"*/*/*/{POSTS.name}/*/index.html")}


def main():
    heap_mb = int(sys.argv[sys.argv.index("--heap-mb") + 1]) if "--heap-mb" in sys.argv else 16384
    busy = subprocess.run(["pgrep", "-fl", r"hexo (generate|server)"], capture_output=True, text=True).stdout
    if busy.strip():
        print("已有 hexo 在跑，本次让位：", busy.strip()[:200])
        return 3
    stems = {p.stem for p in POSTS.glob("*.md")}
    reuse = "--reuse" in sys.argv
    if not reuse:
        prepare_iso()
        print(f"镜像站 {ISO}，稿件 {len(stems)} 篇，堆上限 {heap_mb} MB，日志 {LOG}", flush=True)
        code, secs = run_build(heap_mb)
    else:
        code, secs = 0, 0.0
    pages = post_pages(ISO / "public")
    text = LOG.read_text(encoding="utf-8", errors="replace")
    errs = [l for l in text.splitlines() if l.startswith(("ERROR", "FATAL")) or "Process failed" in l]
    missing = sorted(stems - set(pages))
    extra = sorted(set(pages) - stems)
    print(f"HEXO_EXIT={code} 用时={secs:.0f}s 文章页={len(pages)}/{len(stems)} 缺={len(missing)} 多={len(extra)} 日志错误={len(errs)}")
    for l in errs[:10]:
        print("  ", l[:200])
    for m in missing[:10]:
        print("  缺页面:", m[:80])
    print("日志尾部：")
    for l in text.splitlines()[-6:]:
        print("  ", l[:160])
    ok = code == 0 and not missing and not extra and not errs
    if ok and "--keep" not in sys.argv:
        shutil.rmtree(ISO, ignore_errors=True)
    print("HEXO_RESULT", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
