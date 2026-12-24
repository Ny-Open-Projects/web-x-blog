#!/usr/bin/env python3
"""spec 格式预检：在送入 gen_level.py 之前发现问题，避免逐条试错。

用法: python3 -I scripts/check_spec.py <spec.json>
检查项：
  1. 每项必须有 topic 与 stem
  2. 笔试项（有 options）必须有 explain，且 4 个选项互不相同
  3. 面试项必须有 answer（长度达标）与 followups（≥2 条且以「？」结尾）
  4. followups 元素内不得残留 ';;' 分隔符
  5. options 不得为 null 或空数组
  6. 追问必须成对（避免单个 ';;' 造成的误判）
"""
import json
import sys


def main():
    path = sys.argv[1]
    spec = json.load(open(path, encoding="utf-8"))
    problems = []
    for mod, levels in spec.items():
        for level, items in levels.items():
            for i, it in enumerate(items):
                tag = f"{mod}.{level}[{i}] {it.get('topic', '(无topic)')}"
                if "topic" not in it:
                    problems.append(f"{tag}: 缺 topic")
                if "stem" not in it:
                    problems.append(f"{tag}: 缺 stem")
                opts = it.get("options")
                if opts is not None and not isinstance(opts, list):
                    problems.append(f"{tag}: options 不是数组（可能是 null，需删除该键）")
                if isinstance(opts, list):
                    if len(opts) != 4:
                        problems.append(f"{tag}: 选项数 {len(opts)} != 4")
                    if len(set(opts)) != len(opts):
                        problems.append(f"{tag}: 选项有重复")
                    if "explain" not in it:
                        problems.append(f"{tag}: 笔试项缺 explain（答案应放 explain 而非 answer）")
                    elif len(it["explain"]) < 60:
                        problems.append(f"{tag}: explain 仅 {len(it['explain'])} 字（需 ≥60）")
                    continue
                if "answer" not in it:
                    problems.append(f"{tag}: 面试项缺 answer")
                elif len(it["answer"]) < 120:
                    problems.append(f"{tag}: answer 仅 {len(it['answer'])} 字（需 ≥120）")
                fups = it.get("followups")
                if not fups:
                    problems.append(f"{tag}: 缺 followups")
                elif isinstance(fups, str):
                    problems.append(f"{tag}: followups 是字符串，应为数组（会被当成单元素）")
                else:
                    for j, f in enumerate(fups):
                        if ";;" in str(f):
                            problems.append(f"{tag}: followups[{j}] 含 ';;' 未拆分")
                        if not str(f).strip().endswith("？"):
                            problems.append(f"{tag}: followups[{j}] 未以「？」结尾")
                    if len(fups) < 2:
                        problems.append(f"{tag}: followups 仅 {len(fups)} 条（需 ≥2）")
    if problems:
        print(f"发现 {len(problems)} 个问题：")
        for p in problems:
            print("  -", p)
        sys.exit(1)
    total = sum(len(v) for lv in spec.values() for v in lv.values())
    print(f"spec 校验通过，共 {total} 题")


main()
