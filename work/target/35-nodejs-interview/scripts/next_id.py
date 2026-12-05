"""打印一个模块的下一个题号与已存在的最大题号。用法: python3 -I scripts/next_id.py D06 [D07 ...]"""
import glob, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for mod in sys.argv[1:]:
    ids = [json.loads(l)['id'] for fp in glob.glob(os.path.join(ROOT, 'data', '*', mod + '*.jsonl'))
           for l in open(fp, encoding='utf-8') if l.strip() and json.loads(l)['module'] == mod]
    nums = sorted(int(i.split('-')[1]) for i in ids)
    gaps = [n for n in range(1, nums[-1] + 1) if n not in set(nums)] if nums else []
    print(f'{mod}: {len(nums)} 题, 最大 {mod}-{nums[-1]:04d}, 下一个 {mod}-{(nums[-1] + 1 if nums else 1):04d}' + (f', 空洞 {gaps}' if gaps else ''))
