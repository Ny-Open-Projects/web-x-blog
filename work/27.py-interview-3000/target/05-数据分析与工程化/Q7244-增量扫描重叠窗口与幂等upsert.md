---
title: "[Q7244] 增量扫描的 updated_at 水位：不重叠漏更新，重叠了靠什么去重"
date: 2026-11-24
categories: [Python工程化]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7244 · 增量扫描的 updated_at 水位：不重叠漏更新，重叠了靠什么去重

> 难度：★★★★☆（P6） | 标签：增量同步、水位线、重叠窗口、幂等 upsert、updated_at

基线：Python 3.12；模拟扫描窗口与写入并发竞争，对比零重叠与重叠窗口的漏抓/重复率。

**问**：增量同步用 `WHERE updated_at > last_watermark` 拉取，每天偶发丢几行更新；把条件放宽成 `>= last_watermark - 5 分钟`（重叠窗口）后不丢了，但下游每天收到一批「重复行」。为什么精确的水位线天然会漏？重叠窗口抓回来的重复行，下游要怎么消化才安全？

**答**：
- **结论**：`>` 水位线漏更新的根因是**updated_at 写定的时间早于提交时间**（业务代码通常在事务一开始就写 updated_at），而扫描是快照读：某行 10:00:05 开事务、updated_at 写成 10:00:05，10:00:07 才提交；10:00:06 的扫描快照看不到它，水位却推进到 10:00:06，下次条件 `> 10:00:06` 永远抓不到这行。短事务撞上这个窗口的概率低，表现为「每天偶发丢几行」；**长事务**则是必丢：事务 09:59 开始、10:05 提交，中间几次扫描早把水位推过了 09:59。只把 `>` 改成 `>=` 只多覆盖「时间戳恰好等于水位」的边界行，救不了这两种情况。解法不是追求精确水位，而是**有意的重叠 + 幂等消化**：条件改成 `>= last_watermark - overlap`，下游按主键 upsert(Q1726 幂等合并写)，重复行被自然覆盖，代价只是多拉一小段数据。
- **取舍**：① 重叠量取「上游最大事务时长 + 管道延迟」，典型 5~15 分钟；② 下游必须幂等：同主键按 updated_at 较新者保留（LWW）或直接整行覆盖，绝不能 append 去重表否则重复堆积；③ 水位线只能单调前进，防不住上游**时钟回拨**（Q2275），重叠窗口顺带兜住小幅回拨；④ 如果上游没有 updated_at 或不可信，只能改 CDC 订阅 binlog，成本高但精确。
- **实战**：① 水位线与重叠量写成任务参数并记录在运行清单（Q2537），变更走评审；② 每天统计「重叠窗口重复行占比」，暴涨说明上游事务变长或管道延迟变大；③ 对账兜底：每日全量校验关键表行数与抽样 checksum(Q1409 思路)，增量漏抓最终靠对账暴露。

```python
"""增量水位：零重叠漏更新 vs 重叠窗口 + LWW 幂等消化重复。"""
Row = tuple  # (id, value, updated_at, committed_at)


def scan(table: list[Row], watermark: int, overlap: int, snapshot: int) -> list[Row]:
    """在 snapshot 时刻做快照读：只看得到已提交的行。
    条件 updated_at >= watermark - overlap（零重叠就是只认水位本身）。"""
    return [r for r in table if r[3] <= snapshot and r[2] >= watermark - overlap]


def upsert_lww(target: dict[int, Row], batch: list[Row]) -> int:
    """下游幂等 upsert：同主键保留 updated_at 更大的版本。返回被忽略的重复数。"""
    ignored = 0
    for rid, v, t, _committed in batch:
        cur = target.get(rid)
        if cur and cur[2] >= t:
            ignored += 1
            continue
        target[rid] = (rid, v, t, _committed)
    return ignored


if __name__ == "__main__":
    # (id, value, updated_at, committed_at)
    # r3 是长事务：第 7 分钟开事务、updated_at 当场写成 7，第 9 分钟才提交
    table: list[Row] = [(1, "v1", 4, 4), (2, "v1", 6, 6), (3, "v2", 7, 9)]
    truth = {1: "v1", 2: "v1", 3: "v2"}

    for overlap, label in ((0, "零重叠"), (2, "重叠 2 分钟")):
        target: dict[int, Row] = {}
        ignored = 0
        wm = 0
        for now in (8, 10):                        # 两次扫描，快照时刻 8 和 10
            ignored += upsert_lww(target, scan(table, wm, overlap, snapshot=now))
            wm = now                               # 水位推进到本次扫描时刻
        got = {k: v[1] for k, v in target.items()}
        missed = {k for k in truth if got.get(k) != truth[k]}
        print(f"{label:<10} 终态={got} | 漏抓={sorted(missed) or '无'}"
              f" | 被幂等忽略的重复={ignored}")
    print("\n结论：r3 的 updated_at=7 早于水位 8、第 9 分钟才提交，零重叠永远抓不到")
    print("      重叠窗口把水位往回拉一段才捞得回来，多出来的重复行由 upsert 消化")
```

**追问**：1) 为什么不用 `updated_at > watermark` 换成 `commit 时间 > watermark`（按提交时间抓）？

→ 解析：提交时间（PG 的 xmin 提交序、MySQL 的 binlog 位点）确实能根治长事务问题，但普通业务表往往没有可靠的提交时间列；用 binlog 位点做水位就是 CDC 路线，精确但要求上游开启 binlog 且下游做位点管理。updated_at 方案廉价、易实现，代价是必须接受重叠+幂等，它本质是「用最终一致性换实现成本」，团队按数据精度要求选型。

2) 重叠窗口抓回来的重复行，如果下游不是覆盖而是「去重后 append」会怎样？

→ 解析：重复会在下游无限堆积，因为每轮扫描都会把重叠区里的旧行重新拉一次，除非做「已见 (id, updated_at) 台账」式的去重（Q1881 的带 TTL 台账思路），否则每次全量重拉的成本都发生。而且 append 模式下同一行会有多个历史版本，统计口径（「最新值」）要靠查询时取最大 updated_at，把复杂度推给了所有下游查询。工程上默认规则就是：增量同步的下游落点只允许 upsert 型（merge on key），append 型仅用于事件流水且必须带去重台账。

## 背诵要点

- 精确水位用 > 会因扫描与写入竞争、长事务漏更新，解法不是追求精确而是有意重叠。
- 条件改成 >= last_watermark - overlap，下游按主键 upsert/LWW 幂等消化重复行。
- 重叠量=上游最大事务时长+管道延迟，重复行占比暴涨是上游健康度变差的探针。

## 复盘追问

- 为什么下游不能把重复行「去重后 append」，而必须 upsert？
- 用 commit 时间或 binlog 位点做水位能根治长事务吗，代价是什么？
