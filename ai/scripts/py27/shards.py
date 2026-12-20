"""shards.py：语义抽查的抽样与分片（每第 8 张抽 1 张，共 625 张，分 8 段，每段再切 a/b 两半）。

    python3 shards.py            生成 ai/memory/py27-audit/shards/s<段><半>.txt（覆盖）
    python3 shards.py --check    用已知归属的卡验证抽样规则能否复现

题库卡片按路径排序后 cards[::8] 得到样本；样本按 79 张一段切 8 段，前半 40 张为 a、其余为 b。
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import STATE, all_cards, qid_of, rel  # noqa: E402

SEG = 79
KNOWN = {  # 分片 -> 已知属于它的卡（用来验证抽样规则）
    "s2b": "Q126 Q136 Q118 Q1352 Q1367 Q1389 Q1623 Q1647 Q2426 Q2442 Q2450 Q2466 Q2699 Q2707 Q2715 Q2723 Q2731 Q1631 Q1888 Q1904 Q1912 Q1920 Q1928 Q2169 Q2185 Q2193".split(),
    "s3a": "Q2739 Q2924 Q2932 Q6002 Q6010 Q6018 Q6026 Q6034 Q6042 Q6050 Q6058 Q6066 Q6074 Q6082 Q6090 Q6098 Q6106 Q6114 Q6122 Q6146 Q6154 Q6170 Q6186 Q6194 Q6202 Q6210 Q6226 Q6234 Q6242 Q6250 Q6258 Q714 Q102 Q110 Q730 Q738 Q746".split(),
    "s4a": "Q1966 Q1974 Q2207 Q2215 Q2223 Q2239 Q2480 Q2496 Q2512 Q2745 Q2785 Q2946".split(),
}


def build():
    sample = all_cards()[::8]
    shards = {}
    for i in range(8):
        seg = sample[i * SEG:(i + 1) * SEG]
        if not seg:
            continue
        shards[f"s{i}a"] = seg[:40]
        shards[f"s{i}b"] = seg[40:]
    return shards


def main():
    shards = build()
    if "--check" in sys.argv:
        where = {qid_of(p): name for name, ps in shards.items() for p in ps}
        for name, qids in KNOWN.items():
            bad = [(q, where.get(q)) for q in qids if where.get(q) != name]
            print(f"{name}: 已知 {len(qids)} 张，落在别的分片或没抽到 {len(bad)} 张", bad)
        return
    out = os.path.join(STATE, "shards")
    os.makedirs(out, exist_ok=True)
    for name, ps in sorted(shards.items()):
        with open(os.path.join(out, name + ".txt"), "w", encoding="utf-8") as f:
            f.write("".join("./" + rel(p) + "\n" for p in ps))
        print(name, len(ps))


if __name__ == "__main__":
    main()
