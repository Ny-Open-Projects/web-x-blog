#!/usr/bin/env python3
"""把 ai/scripts 下脚本的旧三段路径改写为新课程单元路径（2026-12-22）。

- 26 相关脚本硬跳过（禁改）。
- 只做精确字符串替换，dry-run 预览 / --apply 落盘。
- 每个被改脚本先备份到 ai/memory/migration-20261222/script-backups/。
"""
import os, sys, re, json, shutil, argparse
from datetime import datetime

ROOT = "/Users/Wang/Code/github/web-x-blog"
SCRIPTS = os.path.join(ROOT, "ai/scripts")
STATE = os.path.join(ROOT, "ai/memory/migration-20261222")
BACKUP = os.path.join(STATE, "script-backups")
REPORT = os.path.join(STATE, "script-rewrite.json")

# 禁改脚本（26 相关 + 迁移工具自身）
FORBIDDEN = {"split_fe_interview.py", "fe26_fix.py", "fe26_block_runner.js",
             "migrate_course_units.py", "rewrite_script_paths.py"}
FORBIDDEN_DIRS = ("ai/scripts/fe26/",)

# 旧路径片段 -> 新路径片段（长串优先，避免前缀误替换）
# 格式：(旧, 新)；用相对 ROOT 的绝对路径
R = ROOT
MAP = [
 # blog: _posts/<slug> -> 课程 blog
 (f"{R}/work/blog/source/_posts/duiyi", f"{R}/work/38.duiyi/blog"),
 (f"{R}/work/blog/source/_posts/java-suite", f"{R}/work/34.java-suite/blog"),
 (f"{R}/work/blog/source/_posts/java-interview-cards", f"{R}/work/33.java-interview/blog/java-interview-cards"),
 (f"{R}/work/blog/source/_posts/java-interview-talk", f"{R}/work/33.java-interview/blog/java-interview-talk"),
 (f"{R}/work/blog/source/_posts/java-interview", f"{R}/work/33.java-interview/blog/java-interview"),
 (f"{R}/work/blog/source/_posts/xiaodi-lowcode-cards", f"{R}/work/25.lowcode/blog/xiaodi-lowcode-cards"),
 (f"{R}/work/blog/source/_posts/xiaodi-lowcode", f"{R}/work/25.lowcode/blog/xiaodi-lowcode"),
 (f"{R}/work/blog/source/_posts/py-interview-3000", f"{R}/work/27.py-interview-3000/blog"),
 (f"{R}/work/blog/source/_posts/go-interview", f"{R}/work/11.go-interview/blog"),
 (f"{R}/work/blog/source/_posts/mysql-interview", f"{R}/work/12.mysql-interview/blog"),
 (f"{R}/work/blog/source/_posts/py-interview", f"{R}/work/13.py-interview/blog"),
 (f"{R}/work/blog/source/_posts/ai-agent", f"{R}/work/40.ai-agent/blog"),
 (f"{R}/work/blog/source/_posts/mksz1009", f"{R}/work/37.mksz1009/blog"),
 (f"{R}/work/blog/source/_posts/mksz826", f"{R}/work/23.mksz826/blog"),
 (f"{R}/work/blog/source/_posts/mksz824", f"{R}/work/24.mksz824/blog"),
 (f"{R}/work/blog/source/_posts/mksz892", f"{R}/work/14.mksz892/blog"),
 (f"{R}/work/blog/source/_posts/mksz737", f"{R}/work/15.mksz737/blog"),
 (f"{R}/work/blog/source/_posts/mksz920", f"{R}/work/16.mksz920/blog"),
 (f"{R}/work/blog/source/_posts/mksz948", f"{R}/work/17.mksz948/blog"),
 (f"{R}/work/blog/source/_posts/mksz952", f"{R}/work/18.mksz952/blog"),
 (f"{R}/work/blog/source/_posts/mksz980", f"{R}/work/30.mksz980/blog"),
 (f"{R}/work/blog/source/_posts/mksz981", f"{R}/work/31.mksz981/blog"),
 (f"{R}/work/blog/source/_posts/mksz982", f"{R}/work/32.mksz982/blog"),
 (f"{R}/work/blog/source/_posts/es", f"{R}/work/01.es-go/blog"),
 (f"{R}/work/blog/source/_posts/kcna", f"{R}/work/02.kcna/blog"),
 (f"{R}/work/blog/source/_posts/k8stop", f"{R}/work/03.k8stop/blog"),
 (f"{R}/work/blog/source/_posts/cka", f"{R}/work/04.cka/blog"),
 (f"{R}/work/blog/source/_posts/k8sprod", f"{R}/work/05.k8sprod/blog"),
 (f"{R}/work/blog/source/_posts/lottery", f"{R}/work/06.lottery/blog"),
 (f"{R}/work/blog/source/_posts/paas", f"{R}/work/07.paas/blog"),
 (f"{R}/work/blog/source/_posts/campus", f"{R}/work/08.campus/blog"),
 (f"{R}/work/blog/source/_posts/storage", f"{R}/work/09.storage/blog"),
 (f"{R}/work/blog/source/_posts/apm", f"{R}/work/10.apm/blog"),
 (f"{R}/work/blog/source/_posts/code", f"{R}/work/01.es-go/blog/code"),
 # images 磁盘目录（正文里的 /images/duiyi/ URL 前缀不改，那是内容）
 (f"{R}/work/blog/source/images/duiyi", f"{R}/work/38.duiyi/blog/images"),
 (f"{R}/work/blog/source/images/java-suite", f"{R}/work/34.java-suite/blog/images"),
 (f"{R}/work/blog/courses/21.dsa", f"{R}/work/21.dsa/blog"),
 (f"{R}/work/blog/courses/22.股市入门实操课", f"{R}/work/22.stock/blog"),
 (f"{R}/work/blog/courses/36.Rust系统编程实战", f"{R}/work/36.rust/blog"),
 # blog 根（泛指 _posts 目录本身 -> 需人工确认，先不自动替换）
 # target: work/target/<旧名>
 (f"{R}/work/target/38.渡一前端大师课", f"{R}/work/38.duiyi/target"),
 (f"{R}/work/target/39.妙码学院-大前端架构师训练营", f"{R}/work/39.miaoma/target"),
 (f"{R}/work/target/33-java-interview", f"{R}/work/33.java-interview/target"),
 (f"{R}/work/target/34-java-suite", f"{R}/work/34.java-suite/target"),
 (f"{R}/work/target/34.java-suite", f"{R}/work/34.java-suite/target"),
 (f"{R}/work/target/27-python-interview", f"{R}/work/27.py-interview-3000/target"),
 (f"{R}/work/target/26-fe-interview", f"{R}/work/target/26-fe-interview"),  # 禁改锚点：保持不变
 (f"{R}/work/target/25-lowcode", f"{R}/work/25.lowcode/target"),
 # 35 已还原原路径（2026-12-22 14:44），不再改写：
 # (f"{R}/work/target/35-nodejs-interview", f"{R}/work/35.nodejs/target"),
 (f"{R}/work/target/mksz1009", f"{R}/work/37.mksz1009/target"),
 (f"{R}/work/target/mksz826", f"{R}/work/23.mksz826/target"),
 (f"{R}/work/target/mksz824", f"{R}/work/24.mksz824/target"),
 (f"{R}/work/target/mksz892", f"{R}/work/14.mksz892/target"),
 (f"{R}/work/target/mksz737", f"{R}/work/15.mksz737/target"),
 (f"{R}/work/target/mksz920", f"{R}/work/16.mksz920/target"),
 (f"{R}/work/target/mksz948", f"{R}/work/17.mksz948/target"),
 (f"{R}/work/target/mksz952", f"{R}/work/18.mksz952/target"),
 (f"{R}/work/target/mksz980", f"{R}/work/30.mksz980/target"),
 (f"{R}/work/target/mksz981", f"{R}/work/31.mksz981/target"),
 (f"{R}/work/target/mksz982", f"{R}/work/32.mksz982/target"),
 (f"{R}/work/target/data-analysis", f"{R}/work/20.data-analysis/target"),
 (f"{R}/work/target/k8sprod", f"{R}/work/05.k8sprod/target"),
 (f"{R}/work/target/k8stop", f"{R}/work/03.k8stop/target"),
 (f"{R}/work/target/kcna", f"{R}/work/02.kcna/target"),
 (f"{R}/work/target/cka", f"{R}/work/04.cka/target"),
 (f"{R}/work/target/lottery", f"{R}/work/06.lottery/target"),
 (f"{R}/work/target/paas", f"{R}/work/07.paas/target"),
 (f"{R}/work/target/campus", f"{R}/work/08.campus/target"),
 (f"{R}/work/target/storage", f"{R}/work/09.storage/target"),
 (f"{R}/work/target/apm", f"{R}/work/10.apm/target"),
 (f"{R}/work/target/es", f"{R}/work/01.es-go/target"),
 # 顶层独立 target（go-interview 等）
 (f"{R}/work/go-interview", f"{R}/work/11.go-interview/target"),
 (f"{R}/work/mysql-interview", f"{R}/work/12.mysql-interview/target"),
 (f"{R}/work/py-interview", f"{R}/work/13.py-interview/target"),
 # source
 (f"{R}/work/source/38.渡一前端大师课", f"{R}/work/38.duiyi/source"),
 (f"{R}/work/source/39.妙码学院-大前端架构师训练营", f"{R}/work/39.miaoma/source"),
 (f"{R}/work/source/26.前端面试工程", f"{R}/work/source/26.前端面试工程"),  # 禁改锚点
 (f"{R}/work/source/34.java-suite", f"{R}/work/34.java-suite/source"),
 (f"{R}/work/source/33.java-interview", f"{R}/work/33.java-interview/source"),
 (f"{R}/work/source/27.python-interview-3000", f"{R}/work/27.py-interview-3000/source"),
 (f"{R}/work/source/25.xiaodi-lowcode", f"{R}/work/25.lowcode/source"),
 # 35 已还原原路径（2026-12-22 14:44），不再改写：
 # (f"{R}/work/source/35.nodejs-interview-bank", f"{R}/work/35.nodejs/source"),
 (f"{R}/work/source/24.真实高质量低代码商业项目-前端后端运维管理系统", f"{R}/work/24.mksz824/source"),
 (f"{R}/work/source/37.mksz1009-AI时代首选数据库-PostgreSQL入门到进阶实战", f"{R}/work/37.mksz1009/source"),
 (f"{R}/work/source/1.es-go", f"{R}/work/01.es-go/source"),
 (f"{R}/work/source/2.k8s2-KCNA", f"{R}/work/02.kcna/source"),
 (f"{R}/work/source/3.k8s3-top", f"{R}/work/03.k8stop/source"),
 (f"{R}/work/source/4.k8s4-cka", f"{R}/work/04.cka/source"),
 (f"{R}/work/source/5.k8s5-prod", f"{R}/work/05.k8sprod/source"),
 (f"{R}/work/source/14.mksz892-云时代必修课-云原生CI、CD(持续集成与交付)全流程实战", f"{R}/work/14.mksz892/source"),
 (f"{R}/work/source/10.mksz883-高性能GO企业级APM监控系统实战", f"{R}/work/10.apm/source"),
 (f"{R}/work/source/9.mksz615-6大数据库，挖掘7种业务场景的存储更优解[完结]", f"{R}/work/09.storage/source"),
 (f"{R}/work/source/8.mksz540-后端校招面试直通车，提前锁定大厂offer[完结]", f"{R}/work/08.campus/source"),
 (f"{R}/work/source/7.mksz535-Go开发者的涨薪通道：自主开发PaaS平台核心功能[完结]", f"{R}/work/07.paas/source"),
 (f"{R}/work/source/6. mksz295 - 高并发 高性能 Go语言开发企业级抽奖项目", f"{R}/work/06.lottery/source"),
 (f"{R}/work/source/19.wyy0008 - 数字货币python量化投资（价值1688元）", f"{R}/work/19.quant/source"),
 (f"{R}/work/source/20.体系课_人人都能学会数据分析[完结]", f"{R}/work/20.data-analysis/source"),
 (f"{R}/work/source/11. go interview", f"{R}/work/11.go-interview/source"),
 (f"{R}/work/source/12.MySQL面试指南", f"{R}/work/12.mysql-interview/source"),
 (f"{R}/work/source/13.Python服务端工程师指导面试教程", f"{R}/work/13.py-interview/source"),
]
# 相对路径形式（ROOT / "work/..." 里的引号内字符串）
_REL = []
for _old, _dst in list(MAP):
    if _old.startswith(R + "/"):
        _REL.append((_old[len(R)+1:], _dst[len(R)+1:]))
MAP.extend(_REL)
# 注意：泛指的 "work/blog/source/_posts" 根路径不自动替换——
# 它多见于发布脚本的输出根，hexo 站点已删，语义需人工判断，留给报告列出。
# 按旧串长度降序，先长后短
MAP.sort(key=lambda x: -len(x[0]))

def is_forbidden(rel):
    if os.path.basename(rel) in FORBIDDEN: return True
    if any(d in rel for d in FORBIDDEN_DIRS): return True
    return False

def scan(apply=False):
    changed = []
    for r, ds, fs in os.walk(SCRIPTS):
        ds[:] = [d for d in ds if d != "__pycache__"]
        for f in fs:
            if not f.endswith((".py", ".js", ".sh")): continue
            p = os.path.join(r, f)
            rel = os.path.relpath(p, ROOT)
            if is_forbidden(rel): continue
            try: txt = open(p, encoding="utf-8").read()
            except Exception: continue
            new = txt
            hits = []
            for old, dst in MAP:
                if old == dst: continue  # 禁改锚点
                if old in new:
                    c = new.count(old)
                    hits.append((old.replace(R,""), dst.replace(R,""), c))
                    new = new.replace(old, dst)
            if new != txt:
                changed.append({"file":rel, "hits":hits})
                if apply:
                    os.makedirs(BACKUP, exist_ok=True)
                    bak = os.path.join(BACKUP, f.replace("/", "_") + ".bak")
                    shutil.copy2(p, bak)
                    open(p, "w", encoding="utf-8").write(new)
    return changed

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    a = ap.parse_args()
    os.makedirs(STATE, exist_ok=True)
    changed = scan(a.apply)
    for c in changed:
        print(f"{c['file']}:")
        for old, dst, n in c["hits"]:
            print(f"   {n}x  {old} -> {dst}")
    print(f"\n合计 {len(changed)} 个脚本需改写" + ("（已落盘）" if a.apply else "（DRY RUN）"))
    json.dump(changed, open(REPORT,"w"), ensure_ascii=False, indent=2)
