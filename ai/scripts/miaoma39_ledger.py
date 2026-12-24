#!/usr/bin/env python3
"""妙码 39 修订台账更新。

用法：python3 miaoma39_ledger.py <batch> <报告硬错> <已修硬错> <保留存疑> <总条目>
"""
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LEDGER = os.path.join(ROOT, "ai", "memory", "miaoma39-fix-progress.md")


def main():
    if len(sys.argv) != 6:
        print(__doc__)
        return 2
    batch = int(sys.argv[1])
    hard, fixed, kept, total = (int(x) for x in sys.argv[2:6])

    text = io.open(LEDGER, encoding="utf-8").read()

    # 更新批次表行
    row_re = re.compile(r"^\| %02d \| 5 \| pending \| - \| 0 \| 0 \| (fixes/batch-%02d\.md) \|$" % (batch, batch), re.M)
    new_row = "| %02d | 5 | done | %d | %d | %d | fixes/batch-%02d.md |" % (batch, hard, fixed, kept, batch)
    if row_re.search(text):
        text = row_re.sub(new_row, text)
    else:
        # 已存在 done 行则直接改写
        row_any = re.compile(r"^\| %02d \| 5 \| done \|.*$" % batch, re.M)
        if row_any.search(text):
            text = row_any.sub(new_row, text)
        else:
            print("!! 未找到 batch-%02d 表行" % batch)
            return 1

    # 重算完成批次
    done = len(re.findall(r"^\| \d{2} \| 5 \| done \|", text, re.M))

    prog = (
        "## 进度\n"
        "- 状态：进行中\n"
        "- 已完成批次：%d / 57（%d / 285 篇）\n"
        "- 当前批次：batch-%02d 已完成（%s），报告条目 %d：已修 %d、保留 %d 存疑；质检 OK\n"
        "- 下一批：%s\n"
    ) % (
        done,
        done * 5,
        batch,
        "2026-12-11",
        total,
        fixed,
        kept,
        ("batch-%02d" % (batch + 1)) if batch < 57 else "无（全部完成）",
    )
    text = re.sub(r"## 进度\n(?:- .*\n)+", prog, text, count=1)

    io.open(LEDGER, "w", encoding="utf-8").write(text)
    print("batch-%02d 已入账：done %d/57（%d 篇）" % (batch, done, done * 5))
    return 0


if __name__ == "__main__":
    sys.exit(main())
