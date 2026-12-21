#!/usr/bin/env python3
"""串行 + 隔离的 hexo 构建入口（渡一批量改稿门禁用）。

为什么不用全站构建：
1. 并发问题：32GB 机器上两个 hexo generate 并发（各开 24GB 堆）会双双在
   "Files loaded" 之后被 OOM 杀掉，public 里 duiyi 目录被清成半成品，
   批次永远过不了门禁，台账 in_flight 一直挂着，接力任务只会空转。
2. 全站规模问题：14760 篇稿件、2796 个标签页、184 个分类页、148 个归档页，
   构建内存随页面数无上限增长（实测 12GB 处 GC 已无效、15GB 仍继续涨），
   这台机器已经无法完成一次全站构建。

所以门禁改为「隔离站构建」：在 /tmp 下搭一个只含 duiyi 稿件的镜像站，
用同一套 _config.yml、主题、插件、scripts 渲染，产出 1900 个
public/2026/12/05/duiyi/index.html，再回灌到 work/blog/public 对应目录。
语义上没有放宽：门禁要验的就是这 1900 个页面的渲染结果。

用法：
    python3 ai/scripts/duyi_hexo_build.py            # 隔离构建（默认）
    python3 ai/scripts/duyi_hexo_build.py --full     # 全站构建（机器够大时才用）

输出末行固定格式：
    HEXO_RESULT PASS HEXO_EXIT=0 PAGES=1900 LOG=<path>
    HEXO_RESULT FAIL ...
    HEXO_RESULT BUSY ...    # 已有构建在跑

退出码：0 通过；1 失败；3 已有构建占用（让位）。
"""

import argparse
import fcntl
import os
import shutil
import subprocess
import sys
from datetime import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BLOG = os.path.join(ROOT, "work", "blog")
SOURCE = os.path.join(BLOG, "source")
POSTS = os.path.join(SOURCE, "_posts")
LOCK = os.path.join(ROOT, "ai", "memory", ".duyi-hexo-build.lock")
ISO = "/tmp/duiyi-iso"
REL_PAGES = os.path.join("2026", "12", "05", "duiyi")
EXPECT_PAGES = 2015
HEAP_MB = 8192


def fail(msg, lock_fp=None):
    print(msg)
    print("HEXO_RESULT FAIL " + " ".join(msg.split()))
    if lock_fp is not None:
        fcntl.flock(lock_fp, fcntl.LOCK_UN)
    return 1


def link(src, dst):
    if os.path.lexists(dst):
        if os.path.isdir(dst) and not os.path.islink(dst):
            shutil.rmtree(dst)
        else:
            os.remove(dst)
    os.symlink(src, dst)


def prepare_iso():
    """搭一个只含 duiyi 稿件的镜像站。"""
    if os.path.isdir(ISO):
        shutil.rmtree(ISO)
    os.makedirs(ISO)
    os.makedirs(os.path.join(ISO, "source", "_posts"))

    for name in ("_config.yml", "package.json", "scripts", "themes"):
        p = os.path.join(BLOG, name)
        if os.path.exists(p):
            link(p, os.path.join(ISO, name))

    link(os.path.join(BLOG, "node_modules"), os.path.join(ISO, "node_modules"))

    # 非 _posts 的静态资源与页面：整目录软链，保证图片、样式、脚本齐全
    for name in sorted(os.listdir(SOURCE)):
        if name == "_posts":
            continue
        link(os.path.join(SOURCE, name), os.path.join(ISO, "source", name))

    link(os.path.join(POSTS, "duiyi"), os.path.join(ISO, "source", "_posts", "duiyi"))
    return ISO


def run_build(base_dir, heap_mb):
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    log_path = "/tmp/duyi-hexo-%s.log" % stamp
    env = dict(os.environ)
    env["NODE_OPTIONS"] = "--max-old-space-size=%d" % heap_mb
    print("构建目录 %s，堆上限 %d MB，日志 %s" % (base_dir, heap_mb, log_path))
    with open(log_path, "wb") as log:
        proc = subprocess.run(
            ["node", os.path.join(BLOG, "node_modules", ".bin", "hexo"), "generate"],
            cwd=base_dir,
            env=env,
            stdout=log,
            stderr=subprocess.STDOUT,
        )
    return proc.returncode, log_path


def count_pages(base_dir):
    """每篇稿子产出一个 duiyi/<slug>/index.html，按目录递归数。"""
    pages_dir = os.path.join(base_dir, "public", REL_PAGES)
    if not os.path.isdir(pages_dir):
        return 0, pages_dir
    n = 0
    for _, _, files in os.walk(pages_dir):
        if "index.html" in files:
            n += 1
    return n, pages_dir


def tail_log(log_path, n=6):
    try:
        with open(log_path, errors="replace") as f:
            return "".join(f.readlines()[-n:]).rstrip()
    except OSError:
        return ""


def mirror_back(src_public):
    """把隔离站产出的 duiyi 页面回灌到真实 public 目录。

    只覆盖拷贝，不删除任何已有目录：这里的目标目录是构建产物，
    但 rm/rmtree 在沙箱里属于高危操作，逐文件覆盖已经够用。
    """
    src = os.path.join(src_public, REL_PAGES)
    dst = os.path.join(BLOG, "public", REL_PAGES)
    os.makedirs(dst, exist_ok=True)
    for e in os.scandir(src):
        if e.is_dir():
            shutil.copytree(e.path, os.path.join(dst, e.name), dirs_exist_ok=True)
        else:
            shutil.copy2(e.path, os.path.join(dst, e.name))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--full", action="store_true", help="全站构建（吃内存，谨慎）")
    args = ap.parse_args()

    if not os.path.isdir(BLOG):
        return fail("hexo 目录不存在: " + BLOG)

    lock_fp = open(LOCK, "w")
    try:
        fcntl.flock(lock_fp, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        print("已有构建在跑，本次让位，不启动第二个 hexo 进程")
        print("HEXO_RESULT BUSY 已有构建占用锁 " + LOCK)
        return 3

    base = BLOG if args.full else prepare_iso()
    heap = 16384 if args.full else HEAP_MB
    code, log_path = run_build(base, heap)
    pages, pages_dir = count_pages(base)

    print("HEXO_EXIT=%d PAGES=%d DIR=%s LOG=%s" % (code, pages, pages_dir, log_path))
    tail = tail_log(log_path)
    if tail:
        print("日志尾部：")
        print(tail)

    if code != 0:
        return fail("hexo 退出码非零，看日志末尾的 FATAL 与 Mark-Compact 行", lock_fp)
    if pages < EXPECT_PAGES:
        return fail("页数不足：%d < %d" % (pages, EXPECT_PAGES), lock_fp)

    if not args.full:
        mirror_back(os.path.join(base, "public"))
        print("已回灌 %d 个页面到 %s" % (pages, os.path.join(BLOG, "public", REL_PAGES)))

    fcntl.flock(lock_fp, fcntl.LOCK_UN)
    print("HEXO_RESULT PASS HEXO_EXIT=0 PAGES=%d LOG=%s" % (pages, log_path))
    return 0


if __name__ == "__main__":
    sys.exit(main())
