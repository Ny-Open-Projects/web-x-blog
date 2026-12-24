#!/usr/bin/env python3
"""自动补全 spec 中缺失的 stem 键，并清理空 options。

用法: python3 -I scripts/fix_spec.py <spec.json>
处理规则：
  1. {"topic":"X","文本...  缺少 stem 键 → 补上 "stem":"文本"
  2. options 为 null 或空数组 → 删除该键
  3. followups 元素内含 ";;" → 拆分
  4. followups 字符串形式 → 转数组
"""
import json
import re
import sys

KEYS = ("stem", "answer", "options", "explain", "followups")


def main():
    path = sys.argv[1]
    src = open(path, encoding="utf-8").read()
    pat = re.compile(r'\{"topic":"([^"]*)",\s*"(?!' + "|".join(KEYS) + r')([^"]*)"')
    src, n_stem = pat.subn(lambda m: '{"topic":"%s","stem":"%s"' % (m.group(1), m.group(2)), src)

    spec = json.loads(src)
    n_opt = n_fup = 0
    for mod, levels in spec.items():
        for level, items in levels.items():
            for it in items:
                if "options" in it and not it["options"]:
                    del it["options"]
                    n_opt += 1
                f = it.get("followups")
                if isinstance(f, str):
                    it["followups"] = [x.strip() for x in f.split(";;") if x.strip()]
                    n_fup += 1
                elif isinstance(f, list):
                    nf = []
                    for x in f:
                        nf.extend(y.strip() for y in str(x).split(";;") if y.strip())
                    if nf != f:
                        it["followups"] = nf
                        n_fup += 1
    json.dump(spec, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"补 stem {n_stem} 项 | 删空 options {n_opt} 项 | 修追问 {n_fup} 项")


main()
