---
title: "[Q7305] duplicated 重复值去重：keep 语义、排序先行与键语义诊断"
date: 2026-11-25
categories: [Python工程化]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7305 · duplicated 重复值去重：keep 语义、排序先行与键语义诊断

> 难度：★★★★☆（P6） | 标签：duplicated、drop_duplicates、keep、去重键、排序先行、1:N 明细

基线：pandas `drop_duplicates` 语义卡；代码用标准库 dict 分组复刻 keep 三种语义与排序先行去重，不依赖 pandas。

**问**：订单流水里有疑似重复行（同一用户同一金额出现两次），同事一句 `drop_duplicates()` 全表去重，结果把「同一订单的多个商品明细」也删了，报表金额少了 20%。去重的键到底该怎么选？keep='first'/'last'/'all' 各是什么语义？「保留最新一条」的正确写法是什么？

**答**：

- **结论**：去重前必须回答三个问题：① **键是什么语义**：全行完全相同（真重复，重复提交/双写事故）、业务键重复（同一 user+amount 出现两次，可能是重复下单也可能是正常复购）、还是 1:N 明细（同一订单多商品，**根本不是重复**）。drop_duplicates 不传 subset 就是全列键 = 只去全行重复；按业务键去重是**业务决策**（认哪条为准），不是技术操作。② **keep 保哪条**：first 保先出现的、last 保后出现的、False/全部标出（审计视角，只标记不删）。③ **「最新」怎么定义**：keep=first 保的是「先出现」（数据的物理顺序），不是「最新」（业务时间）；要保最新必须**先按业务时间排序再去重**，这是最高频的误用：不排序直接 keep='last'，如果数据写入顺序与业务时间不一致（分片写入、延迟到达），保下的可能恰恰是旧值。
- **取舍**：键的选择是业务决策：财务对账以「最新成功状态」为准（排序后 keep first），事故排查要「全行重复 + 业务键重复」两个视角分开看（全行重复指数据管道问题，业务键重复指业务行为），1:N 明细必须带明细键（order_id + sku）做键。激进去重的风险是**删掉真实业务行为**（复购、补货、退款重开），保守去重的风险是**重复统计**（GMV 翻倍）。仲裁手段是加「来源信号」：重复提交通常时间差毫秒级且来源相同，真实复购时间差小时/天级，把时间差分布画出来再定规则。审计优先原则：先跑 duplicated 计数（按不同键口径分别统计），把重复画像报告给业务确认，再执行删除，直接 drop 的去重都在赌。
- **实战**：一次 GMV 事故：报表金额比支付渠道对账多 20%，排查是订单流水重复接入（消息队列重投递），同事用 `drop_duplicates(subset=['order_id'])` 清理，结果把「一单多商品」的明细行也删了（同 order_id 多行），金额反而少了 15%，二次事故。修复：区分两层键，管道层去重用全行键 + 消息 ID(幂等键才是管道去重的正确键，见 Q1349)，业务层统计用明细键（order_id + sku）；对账口径给业务确认。上线后金额与渠道对账差 < 0.1%。规范沉淀：**任何 drop_duplicates 必须写明 subset 键与 keep 语义的业务理由，「不传参数的全表去重」在评审中按事故代码处理**。

下面用分组复刻 keep 三种语义、排序先行去重与键语义诊断。

```python
# Q7305 duplicated 重复值: keep 语义 / 排序后去重 / 键语义诊断
from collections import defaultdict

rows = [
    ("o1", "user-a", 100), ("o2", "user-a", 100),
    ("o3", "user-b", 200), ("o4", "user-b", 200),
    ("o5", "user-c", 300),
]

def group_by(data, idx):
    g = defaultdict(list)
    for i, r in enumerate(data):
        g[r[idx]].append(i)
    return g

# [1] 按键分组找重复: 出现次数 > 1 的键
g = group_by(rows, 1)
dups = {k: v for k, v in g.items() if len(v) > 1}
print(f"[1] 按 user 分组重复: {dups} (amount 相同 → 疑似重复提交)")
assert dups == {"user-a": [0, 1], "user-b": [2, 3]}

# [2] keep 三种语义: first 保首条 / last 保末条 / False 全标(审计)
def dedup(data, idx, keep="first"):
    drop = set()
    for k, idxs in group_by(data, idx).items():
        if len(idxs) < 2:
            continue
        if keep == "all":                    # 全部标出, 不删
            drop.update(idxs)
        else:
            anchor = idxs[0] if keep == "first" else idxs[-1]
            drop.update(i for i in idxs if i != anchor)
    return [r for i, r in enumerate(data) if i not in drop]

print(f"[2] keep=first 保留 {[r[0] for r in dedup(rows, 1, 'first')]}")
print(f"    keep=last  保留 {[r[0] for r in dedup(rows, 1, 'last')]}")
print(f"    keep=all   全标出 {[r[0] for r in dedup(rows, 1, 'all')]} (审计视角)")
assert [r[0] for r in dedup(rows, 1, "first")] == ["o1", "o3", "o5"]
assert [r[0] for r in dedup(rows, 1, "last")] == ["o2", "o4", "o5"]
assert [r[0] for r in dedup(rows, 1, "all")] == ["o5"]

# [3] 排序后再去重: 『保留最新一条』必须先按时间排, 再 keep=first
with_ts = [("o1", "a", 1000), ("o2", "a", 1005), ("o3", "a", 1001)]
latest = dedup(sorted(with_ts, key=lambda r: -r[2]), 1, "first")
print(f"[3] 排序后去重保留最新: {[r[0] for r in latest]} (o2@1005)")
assert latest[0][0] == "o2"
print("    → 不排序直接 keep=first 保的是『先出现的』, 不是『最新的』: 二者经常被混为一谈")

# [4] 键语义诊断: 同键多行可能是重复, 也可能是 1:N 明细, 键选错=误删真实数据
line_items = [("o1", "apple"), ("o1", "pear"), ("o2", "apple")]
g2 = group_by(line_items, 0)
print(f"[4] 按 order_id 分组: {dict(g2)} → 1:N 明细不是重复; 去重键必须由业务语义决定")
assert len(g2["o1"]) == 2
print("    → 实测 duplicated 三问: 键是什么语义? keep 保哪条? 要『最新』必须先排序")
```

**追问**：1) 怎么区分「重复提交」与「真实复购」？有哪些可操作的信号？看四个信号的联合分布：① **时间差**：重复提交通常毫秒~秒级（双击、重试、MQ 重投递），复购是小时~天级，画重复对的时间差直方图，双峰形态一目了然；② **来源**：同一设备/IP/请求 ID 是管道重复特征；③ **业务状态**：重复提交往往一笔成功一笔失败/取消，复购两笔都支付成功；④ **幂等键**：管道层本该有幂等键（Q1349），有键且相同 = 管道重复，无键或键不同 = 业务行为。操作顺序：先按幂等键去重（管道层），剩下的「业务键重复」交给业务确认（有信号支撑的仲裁），绝不技术侧单方面裁决。

2) 为什么不传 subset 的全表去重危险？什么时候它才是安全的？全表去重的键是「所有列完全一致」，它安全的前提是**表里不该存在任何全行重复**（幂等写入的表、有主键的表，主键不同全行相同也不可能）。危险场景：① 数据无主键（日志、拼接数据），真实的不同事件可能全行相同（同一秒同内容两条日志），全表去重删掉真实数据；② 1:N 明细表里同 order_id 不同 sku 的行不是全行重复，全表去重虽然「安全」但没解决业务键重复问题，用错了键等于没去重；③ 全表去重掩盖数据质量问题：重复本来是管道事故的信号（应告警），drop 掉了信号也消失了。所以规范是：去重必须显式 subset + 业务理由 + 重复计数告警三件套。

## 背诵要点

- 去重三问先行：键是什么语义（全行重复/业务键重复/1:N 明细）？keep 保哪条？「最新」必须排序后再 keep，物理顺序 ≠ 业务时间。
- keep 三语义：first/last 保一条、all 全标出（审计优先：先画像后删除）；1:N 明细键选错 = 误删真实数据。
- 管道去重用幂等键（消息 ID），业务键重复交业务仲裁（时间差分布/来源/状态四信号）；全表 drop_duplicates 评审按事故代码处理。

## 复盘追问

- GMV 对账多 20%，你如何同时避免「重复统计」与「误删明细」两个方向的事故？（分层键：管道层幂等键去重 + 业务层明细键统计；两层各自验证，报表金额分别对账）
- 为什么「重复」本身要先告警再去重而不是直接 drop？（重复计数是管道健康信号：MQ 重投递、双写、上游重试都会以重复形式暴露；drop 掉信号，下一次真正的管道故障就无声了）
