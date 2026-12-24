#!/usr/bin/env python3
"""按技术点内容生成 L1/L5 题目块文件，供 load_batch.py 消费。

用法:
  python3 -I scripts/gen_level.py <spec.json> <输出前缀>

spec.json 结构:
{
  "B04": {
    "L1": [
      {"topic": "...", "stem": "...", "options": ["...","...","...","..."], "explain": "..."},
      {"topic": "...", "stem": "...", "answer": "...", "followups": ["...?","...?"]}
    ],
    "L5": [ ... 同上 ... ]
  }
}
带 options 的是笔试单选（W），带 answer 的是面试题（I）。
输出 <前缀>_<模块>_L1.txt / <前缀>_<模块>_L5.txt。
"""
import json
import sys


def render(items, level, diff, freq):
    out = []
    for it in items:
        topic = it["topic"]
        if it.get("options"):
            opts = [str(o).strip() for o in it["options"]]
            if len(opts) != 4 or len(set(opts)) != 4:
                raise SystemExit(f"{topic} 选项需 4 个互不相同: {opts}")
            out.append(f"@ W {topic} | {level} | {diff} | {it.get('freq') or freq} | 专项")
            out.append("S: " + it["stem"])
            out.append("O: " + ";;".join(opts))
            out.append("E: " + it["explain"])
            continue
        fups = it.get("followups") or []
        if isinstance(fups, str):
            fups = [p.strip() for p in fups.split(";;") if p.strip()]
        fups = [str(f).strip() for f in fups if str(f).strip()]
        if len(fups) < 2:
            raise SystemExit(f"{topic} 追问不足 2 条: {fups}")
        for f in fups:
            if not f.endswith("？"):
                raise SystemExit(f"{topic} 追问未以「？」结尾: {f}")
        out.append(f"@ I {topic} | {level} | {diff} | {freq} | 专项")
        out.append("S: " + it["stem"])
        out.append("A: " + it["answer"])
        out.append("F: " + ";;".join(fups))
    return "\n".join(out) + "\n"


def render_algo(items, level, diff, freq):
    """算法题（D 型）：答案为算法分析与实现要点。"""
    out = []
    for it in items:
        topic = it["topic"]
        fups = it.get("followups") or []
        if isinstance(fups, str):
            fups = [p.strip() for p in fups.split(";;") if p.strip()]
        fups = [str(f).strip() for f in fups if str(f).strip()]
        if len(fups) < 2:
            raise SystemExit(f"{topic} 追问不足 2 条: {fups}")
        for f in fups:
            if not f.endswith("？"):
                raise SystemExit(f"{topic} 追问未以「？」结尾: {f}")
        out.append(f"@ D {topic} | {level} | {diff} | {freq} | 专项")
        out.append("S: " + it["stem"])
        out.append("A: " + it["answer"])
        out.append("F: " + ";;".join(fups))
    return "\n".join(out) + "\n"


def render_analysis(items, level, diff, freq):
    """论述型笔试题（WA 型）：written + subType=analysis，无选项。"""
    out = []
    for it in items:
        topic = it["topic"]
        fups = it.get("followups") or []
        if isinstance(fups, str):
            fups = [p.strip() for p in fups.split(";;") if p.strip()]
        fups = [str(f).strip() for f in fups if str(f).strip()]
        if len(fups) < 2:
            raise SystemExit(f"{topic} 追问不足 2 条: {fups}")
        for f in fups:
            if not f.endswith("？"):
                raise SystemExit(f"{topic} 追问未以「？」结尾: {f}")
        out.append(f"@ WA {topic} | {level} | {diff} | {freq} | 专项")
        out.append("S: " + it["stem"])
        out.append("A: " + it["answer"])
        out.append("F: " + ";;".join(fups))
    return "\n".join(out) + "\n"


def render_scenario(items, level, diff, freq):
    """场景题（G 型）：答案为一段完整的架构分析。"""
    out = []
    for it in items:
        topic = it["topic"]
        ans = it["answer"]
        fups = it.get("followups") or []
        if isinstance(fups, str):
            fups = [p.strip() for p in fups.split(";;") if p.strip()]
        fups = [str(f).strip() for f in fups if str(f).strip()]
        if len(fups) < 2:
            raise SystemExit(f"{topic} 追问不足 2 条: {fups}")
        for f in fups:
            if not f.endswith("？"):
                raise SystemExit(f"{topic} 追问未以「？」结尾: {f}")
        out.append(f"@ G {topic} | {level} | {diff} | {freq} | 专项")
        out.append("S: " + it["stem"])
        out.append("A: " + ans)
        out.append("F: " + ";;".join(fups))
    return "\n".join(out) + "\n"


def main():
    spec_file, prefix = sys.argv[1], sys.argv[2]
    spec = json.load(open(spec_file, encoding="utf-8"))
    total = 0
    for mod, levels in spec.items():
        # 支持任意级别：L1~L5，diff 取级别数字，freq 按级别给默认（spec 项内可用 freq 覆盖）
        freq_by_level = {"L1": "高频", "L2": "高频", "L3": "高频", "L4": "常考", "L5": "了解"}
        for level in sorted(levels):
            items = levels.get(level)
            if not items or level not in freq_by_level:
                continue
            diff = int(level[1])
            freq = items[0].get("freq") or freq_by_level[level]
            is_scenario = items[0].get("kind") == "scenario"
            is_algo = items[0].get("kind") == "algorithm"
            is_analysis = items[0].get("kind") == "analysis"
            if is_scenario:
                text = render_scenario(items, level, diff, freq)
            elif is_algo:
                text = render_algo(items, level, diff, freq)
            elif is_analysis:
                text = render_analysis(items, level, diff, freq)
            else:
                text = render(items, level, diff, freq)
            dest = f"{prefix}_{mod}_{level}.txt"
            if "'''" in text:
                raise SystemExit(f"{dest} 含三连单引号")
            open(dest, "w", encoding="utf-8").write(text)
            total += len(items)
            print(f"{dest}: {len(items)} 题")
    print(f"合计 {total} 题")


main()
