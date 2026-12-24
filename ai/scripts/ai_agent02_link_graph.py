#!/usr/bin/env python3
"""把 AI-Agent02 润色交叉校验材料增量挂接到 AI Agent 课程知识图谱。

原则：
- 不改原 knowledge_graph.json（事实来源，只读）；
- 产出独立增量关联文件 polish_material_link.json；
- --merge 时生成 knowledge_graph_v2.json（新文件，不覆盖原图）。

节点：POLISH:<相对路径>  type=polish_material
边：  POLISH:<path> -> LESSON:<id>  rel=material_of
"""
import argparse
import json
import os
import re
from collections import Counter, defaultdict

DEFAULT_GRAPH = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】/graph/knowledge_graph.json"
)
DEFAULT_MATERIAL = "/Users/Wang/Documents/面试/磁盘自带软件/AI-Agent02"

# 讲次号前缀，至少三段；避免把 5-1-14 截成 5-1-1
LID_RE = re.compile(r"^(\d+-\d+-\d+)")


def collect_files(root):
    out = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if not d.startswith(".")]
        for name in filenames:
            if name.startswith("."):
                continue
            out.append(os.path.join(dirpath, name))
    return sorted(out)


def lesson_id_of(basename, lesson_ids):
    """从文件名提取讲次号；先按数字串原样匹配，再逐位回退。"""
    m = LID_RE.match(basename)
    if not m:
        return None
    token = m.group(1)
    if token in lesson_ids:
        return token
    # 仅当完整号不在图谱时才逐位回退末段，避免把 5-1-14 错配成 5-1-1
    parts = token.split("-")
    while len(parts[-1]) > 1:  # 如 2-3-123 -> 2-3-12 -> 2-3-1
        parts[-1] = parts[-1][:-1]
        cand = "-".join(parts)
        if cand in lesson_ids:
            return cand
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--graph", default=DEFAULT_GRAPH)
    ap.add_argument("--material", default=DEFAULT_MATERIAL)
    ap.add_argument("--out-dir", default=None, help="默认与图谱同目录")
    ap.add_argument("--merge", action="store_true", help="生成 knowledge_graph_v2.json")
    args = ap.parse_args()

    graph = json.load(open(args.graph, encoding="utf-8"))
    lesson_ids = {
        n["id"].replace("LESSON:", "")
        for n in graph["nodes"]
        if n["type"] == "lesson"
    }
    out_dir = args.out_dir or os.path.dirname(args.graph)

    files = collect_files(args.material)
    nodes, edges = [], []
    by_lesson = defaultdict(list)
    unmatched = []

    for path in files:
        base = os.path.basename(path)
        lid = lesson_id_of(base, lesson_ids)
        if lid is None:
            unmatched.append(base)
            continue
        rel = os.path.relpath(path, args.material)
        node_id = "POLISH:" + rel
        ext = os.path.splitext(base)[1].lower().lstrip(".")
        nodes.append({
            "id": node_id,
            "type": "polish_material",
            "label": base,
            "path": rel,
            "lesson_id": lid,
            "ext": ext,
            "bytes": os.path.getsize(path),
            "role": "润色交叉校验材料：口播逐字稿 / 章节 md / AI 纪要 docx，"
                    "用于修正 machine translation 术语与补充口播细节。",
        })
        edges.append({"from": node_id, "to": "LESSON:" + lid, "rel": "material_of"})
        by_lesson[lid].append(rel)

    link = {
        "_note": "AI-Agent02 润色材料增量关联：由 ai/scripts/ai_agent02_link_graph.py 生成。"
                 "原 knowledge_graph.json 不变；本文件可直接读取，也可 --merge 进 v2。",
        "source_dir": args.material,
        "graph": args.graph,
        "counts": {
            "files_total": len(files),
            "matched": len(nodes),
            "unmatched": len(unmatched),
            "lessons_covered": len(by_lesson),
            "lessons_total": len(lesson_ids),
        },
        "ext_breakdown": dict(Counter(n["ext"] for n in nodes)),
        "unmatched_files": unmatched,
        "nodes": nodes,
        "edges": edges,
        "by_lesson": dict(by_lesson),
    }

    link_path = os.path.join(out_dir, "polish_material_link.json")
    with open(link_path, "w", encoding="utf-8") as f:
        json.dump(link, f, ensure_ascii=False, indent=1)
    print(f"[OK] 增量关联已写入: {link_path}")
    print(f"  文件总数 {len(files)} / 匹配 {len(nodes)} / 未匹配 {len(unmatched)}"
          f" / 覆盖讲次 {len(by_lesson)}/{len(lesson_ids)}")
    print(f"  扩展名: {dict(Counter(n['ext'] for n in nodes))}")
    if unmatched:
        print("  未匹配文件（可人工补规则）:")
        for b in unmatched:
            print("    -", b)

    if args.merge:
        v2 = dict(graph)
        v2["nodes"] = graph["nodes"] + nodes
        v2["edges"] = graph["edges"] + edges
        nt = dict(graph.get("node_types", {}))
        nt["polish_material"] = len(nodes)
        v2["node_types"] = nt
        rt = dict(graph.get("rel_types", {}))
        # material_of 边数在 v2 中增加
        v2["rel_types"] = rt
        v2["counts"] = {
            "nodes": len(v2["nodes"]),
            "edges": len(v2["edges"]),
            "lessons": graph["counts"].get("lessons"),
        }
        v2["polish_link_note"] = "已合并 AI-Agent02 润色材料；原始图保留未改。"
        v2_path = os.path.join(out_dir, "knowledge_graph_v2.json")
        with open(v2_path, "w", encoding="utf-8") as f:
            json.dump(v2, f, ensure_ascii=False)
        print(f"[OK] 合并图谱已写入: {v2_path}")
        print(f"  节点 {len(v2['nodes'])} / 边 {len(v2['edges'])}")


if __name__ == "__main__":
    main()
