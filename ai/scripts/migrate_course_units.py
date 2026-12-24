#!/usr/bin/env python3
"""阶段优先 -> 课程优先 目录迁移（2026-12-22）。

全程 mv（不 rm），逐课验证，26 硬排除。支持 --dry-run / --apply / --rollback。
manifest 在 ai/memory/migration-20261222/moves.json，每步日志 moves.log。
"""
import os, sys, json, shutil, argparse, hashlib, subprocess, stat
from datetime import datetime

ROOT = "/Users/Wang/Code/github/web-x-blog"
WORK = os.path.join(ROOT, "work")
STATE = os.path.join(ROOT, "ai/memory/migration-20261222")
MOVES = os.path.join(STATE, "moves.json")
LOG = os.path.join(STATE, "moves.log")
FORBIDDEN = {"26-fe-interview", "26.前端面试工程"}  # 硬排除

# 课程单元 -> 三段源路径（相对 work/）；None 表示无该段
# blog 可多个（list），资源另列
COURSES = {
 "01.es-go":            {"source":"source/1.es-go", "target":"target/es", "blog":["source/_posts/es","source/_posts/code"]},
 "02.kcna":             {"source":"source/2.k8s2-KCNA", "target":"target/kcna", "blog":["source/_posts/kcna"]},
 "03.k8stop":           {"source":"source/3.k8s3-top", "target":"target/k8stop", "blog":["source/_posts/k8stop"]},
 "04.cka":              {"source":"source/4.k8s4-cka", "target":"target/cka", "blog":["source/_posts/cka"]},
 "05.k8sprod":          {"source":"source/5.k8s5-prod", "target":"target/k8sprod", "blog":["source/_posts/k8sprod"]},
 "06.lottery":          {"source":"source/6. mksz295 - 高并发 高性能 Go语言开发企业级抽奖项目", "target":"target/lottery", "blog":["source/_posts/lottery"]},
 "07.paas":             {"source":"source/7.mksz535-Go开发者的涨薪通道：自主开发PaaS平台核心功能[完结]", "target":"target/paas", "blog":["source/_posts/paas"]},
 "08.campus":           {"source":"source/8.mksz540-后端校招面试直通车，提前锁定大厂offer[完结]", "target":"target/campus", "blog":["source/_posts/campus"]},
 "09.storage":          {"source":"source/9.mksz615-6大数据库，挖掘7种业务场景的存储更优解[完结]", "target":"target/storage", "blog":["source/_posts/storage"]},
 "10.apm":              {"source":"source/10.mksz883-高性能GO企业级APM监控系统实战", "target":"target/apm", "blog":["source/_posts/apm"]},
 "11.go-interview":     {"source":"source/11. go interview", "target":"go-interview", "blog":["source/_posts/go-interview"]},
 "12.mysql-interview":  {"source":"source/12.MySQL面试指南", "target":"mysql-interview", "blog":["source/_posts/mysql-interview"]},
 "13.py-interview":     {"source":"source/13.Python服务端工程师指导面试教程", "target":"py-interview", "blog":["source/_posts/py-interview"]},
 "14.mksz892":          {"source":"source/14.mksz892-云时代必修课-云原生CI、CD(持续集成与交付)全流程实战", "target":"target/mksz892", "blog":["source/_posts/mksz892"]},
 "15.mksz737":          {"source":"source/15.mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]", "target":"target/mksz737", "blog":["source/_posts/mksz737"]},
 "16.mksz920":          {"source":"source/16.mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用", "target":"target/mksz920", "blog":["source/_posts/mksz920"]},
 "17.mksz948":          {"source":"source/17.mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）", "target":"target/mksz948", "blog":["source/_posts/mksz948"]},
 "18.mksz952":          {"source":"source/18.mksz952-Java大模型工程能力必修课，LangChain4j入门到实践", "target":"target/mksz952", "blog":["source/_posts/mksz952"]},
 "19.quant":            {"source":"source/19.wyy0008 - 数字货币python量化投资（价值1688元）", "target":None, "blog":[]},
 "20.data-analysis":    {"source":"source/20.体系课_人人都能学会数据分析[完结]", "target":"target/data-analysis", "blog":[]},
 "21.dsa":              {"source":None, "target":None, "blog":["courses/21.dsa"]},
 "22.stock":            {"source":None, "target":None, "blog":["courses/22.股市入门实操课"]},
 "23.mksz826":          {"source":None, "target":"target/mksz826", "blog":["source/_posts/mksz826"]},
 "24.mksz824":          {"source":"source/24.真实高质量低代码商业项目-前端后端运维管理系统", "target":"target/mksz824", "blog":["source/_posts/mksz824"]},
 "25.lowcode":          {"source":"source/25.xiaodi-lowcode", "target":"target/25-lowcode", "blog":["source/_posts/xiaodi-lowcode","source/_posts/xiaodi-lowcode-cards"]},
 "27.py-interview-3000":{"source":"source/27.python-interview-3000", "target":"target/27-python-interview", "blog":["source/_posts/py-interview-3000"]},
 "30.mksz980":          {"source":None, "target":"target/mksz980", "blog":["source/_posts/mksz980"]},
 "31.mksz981":          {"source":None, "target":"target/mksz981", "blog":["source/_posts/mksz981"]},
 "32.mksz982":          {"source":None, "target":"target/mksz982", "blog":["source/_posts/mksz982"]},
 "33.java-interview":   {"source":"source/33.java-interview", "target":"target/33-java-interview", "blog":["source/_posts/java-interview","source/_posts/java-interview-cards","source/_posts/java-interview-talk"]},
 "34.java-suite":       {"source":"source/34.java-suite", "target":"target/34-java-suite", "blog":["source/_posts/java-suite"]},
 # "35.nodejs": 已按用户要求于 2026-12-22 14:44 还原到原路径（并发任务实时写入，禁止迁移）。
 "36.rust":             {"source":None, "target":None, "blog":["courses/36.Rust系统编程实战"]},
 "37.mksz1009":         {"source":"source/37.mksz1009-AI时代首选数据库-PostgreSQL入门到进阶实战", "target":"target/mksz1009", "blog":["source/_posts/mksz1009"]},
 "38.duiyi":            {"source":"source/38.渡一前端大师课", "target":"target/38.渡一前端大师课", "blog":["source/_posts/duiyi"]},
 "39.miaoma":           {"source":"source/39.妙码学院-大前端架构师训练营", "target":"target/39.妙码学院-大前端架构师训练营", "blog":[]},
 "40.ai-agent":         {"source":None, "target":None, "blog":["source/_posts/ai-agent"]},
}
# 资源归位：源 -> 目标课程单元内的目录
RESOURCES = {
 "source/images/duiyi": ("38.duiyi", "blog/images"),
 "source/images/java-suite": ("34.java-suite", "blog/images"),
 "source/demos/java-suite": ("34.java-suite", "blog/demos"),
}
# 独立站：原位保留（不进 hexo，已是独立站），只记录
STANDALONE = ["quant-site", "quant-site-static", "dsa_blog_backup", "stock_course_backup"]

def log(msg):
    line = f"[{datetime.now():%Y-%m-%d %H:%M:%S}] {msg}"
    print(line)
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(line + "\n")

def count_md(p):
    if not os.path.exists(p): return 0
    n = 0
    for r, d, fs in os.walk(p):
        n += sum(1 for f in fs if f.endswith(".md"))
    return n

def build_plan():
    """返回 move 列表：{src, dst, kind, course, note}"""
    moves = []
    for unit, seg in COURSES.items():
        base = os.path.join(WORK, unit)
        # source -> <unit>/source
        if seg["source"]:
            src = os.path.join(WORK, seg["source"])
            dst = os.path.join(base, "source")
            moves.append({"src":src,"dst":dst,"kind":"source","course":unit})
        # target -> <unit>/target
        if seg["target"]:
            src = os.path.join(WORK, seg["target"])
            dst = os.path.join(base, "target")
            moves.append({"src":src,"dst":dst,"kind":"target","course":unit})
        # blog（可多个）-> <unit>/blog 或 blog/<子名>
        blogs = seg["blog"]
        for i, b in enumerate(blogs):
            src = os.path.join(WORK, "blog", b)
            # 多个 blog 时保留子目录名，单个直接进 blog/
            leaf = os.path.basename(b)
            dst = os.path.join(base, "blog") if len(blogs) == 1 else os.path.join(base, "blog", leaf)
            moves.append({"src":src,"dst":dst,"kind":"blog","course":unit})
    # 资源
    for src_rel, (unit, sub) in RESOURCES.items():
        moves.append({"src":os.path.join(WORK,"blog",src_rel),
                      "dst":os.path.join(WORK,unit,sub),"kind":"resource","course":unit})
    return moves

def check_forbidden(moves):
    for m in moves:
        for f in FORBIDDEN:
            if f in m["src"] or f in m["dst"]:
                raise SystemExit(f"致命：迁移计划触及禁改项 {f} -> {m}")
    return True

def dry_run(moves):
    log("=== DRY RUN ===")
    missing = []
    for m in moves:
        ok = os.path.exists(m["src"])
        md = count_md(m["src"]) if ok else 0
        flag = "OK" if ok else "缺失"
        log(f"{flag:4} [{m['kind']:8}] {m['src']} -> {m['dst']} ({md} md)")
        if not ok: missing.append(m)
    log(f"合计 {len(moves)} 项，缺失 {len(missing)} 项")
    return missing

def is_readonly(p):
    return not (os.stat(p).st_mode & stat.S_IWUSR)

def set_readonly_tree(p, readonly):
    for r, ds, fs in os.walk(p):
        for d in ds:
            q = os.path.join(r, d)
            os.chmod(q, os.stat(q).st_mode & ~stat.S_IWUSR if readonly
                     else os.stat(q).st_mode | stat.S_IWUSR)
        for f in fs:
            q = os.path.join(r, f)
            try:
                os.chmod(q, os.stat(q).st_mode & ~stat.S_IWUSR if readonly
                         else os.stat(q).st_mode | stat.S_IWUSR)
            except OSError:
                pass

def apply(moves):
    check_forbidden(moves)
    done = []
    # 载入已有 manifest（支持断点续跑）
    if os.path.exists(MOVES):
        try: done = json.load(open(MOVES))
        except Exception: done = []
    for m in moves:
        if not os.path.exists(m["src"]):
            # 源已不在：若目标已在则视为已完成，跳过（幂等）
            if os.path.exists(m["dst"]):
                log(f"已完成跳过: {m['dst']}")
            else:
                log(f"跳过（源不存在）: {m['src']}")
            continue
        os.makedirs(os.path.dirname(m["dst"]), exist_ok=True)
        ro = is_readonly(m["src"])
        if ro:
            log(f"临时解锁只读源: {m['src']}")
            os.chmod(m["src"], os.stat(m["src"]).st_mode | stat.S_IWUSR)
            set_readonly_tree(m["src"], False)
        if os.path.exists(m["dst"]):
            log(f"警告：目标已存在，合并处理: {m['dst']}")
            for r, ds, fs in os.walk(m["src"]):
                rel = os.path.relpath(r, m["src"])
                tdir = os.path.join(m["dst"], rel) if rel != "." else m["dst"]
                os.makedirs(tdir, exist_ok=True)
                for f in fs:
                    shutil.move(os.path.join(r,f), os.path.join(tdir,f))
            os.rmdir(m["src"])
        else:
            subprocess.run(["mv", m["src"], m["dst"]], check=True)
        if ro:
            set_readonly_tree(m["dst"], True)
            os.chmod(m["dst"], os.stat(m["dst"]).st_mode & ~stat.S_IWUSR)
            log(f"恢复只读: {m['dst']}")
        md = count_md(m["dst"])
        log(f"完成 [{m['kind']:8}] -> {m['dst']} ({md} md)")
        done.append({**m, "md":md})
        json.dump(done, open(MOVES,"w"), ensure_ascii=False, indent=2)  # 每步落盘
    log(f"迁移完成，累计 {len(done)} 项，manifest 写入 {MOVES}")

def rollback():
    if not os.path.exists(MOVES):
        raise SystemExit("无 manifest，无法回滚")
    done = json.load(open(MOVES))
    log("=== ROLLBACK ===")
    for m in reversed(done):
        if os.path.exists(m["dst"]):
            os.makedirs(os.path.dirname(m["src"]), exist_ok=True)
            shutil.move(m["dst"], m["src"])
            log(f"回滚: {m['dst']} -> {m['src']}")
    log("回滚完成")

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--rollback", action="store_true")
    a = ap.parse_args()
    os.makedirs(STATE, exist_ok=True)
    moves = build_plan()
    check_forbidden(moves)
    if a.rollback: rollback()
    elif a.apply: apply(moves)
    else: dry_run(moves)
