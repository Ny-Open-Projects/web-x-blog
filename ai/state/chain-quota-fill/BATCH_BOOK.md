# 批任务书 · 模块配额补全链（quota-fill）

> 本文件自包含。执行者不需要任何上一批的记忆，按本文件做完即可。
> 链台账：`ai/state/chain-quota-fill/CHAIN.md`（收口时追加台账行与考点清单）。

## 0. 你是谁，要做什么

你是「Node.js 题库模块配额补全」链的**批执行者**。每批补 **12 题**，把 A/B 区 18 个未满配额模块补到达标。

**背景**：满额链接「题库满额接力」已于 2026-12-21 收官，把总量从 10054 补到 11182（≥大纲 11180）。但按**模块级配额**核算，A 区（A01–A13，计划 5440）现有 5099 缺 341，B 区（计划 5200）现有 4467 缺 733，合计 **1074 题**。本链专补这 1074 题。

**注意**：C/D 区（scenario/algorithm）已超配，A14/A15 是计划外增补、保留不动。本链**只补下面分摊表里的 A/B 区模块**。

## 1. 绝对路径

| 项 | 路径 |
| --- | --- |
| 仓库 | `/Users/Wang/Code/github/web-x-blog` |
| 题库根 | `/Users/Wang/Code/github/web-x-blog/work/target/35-nodejs-interview/` |
| 数据分片 | `data/{a,b}/<模块>.jsonl` 与 `<模块>-L1/L2/L3/L4/L5.jsonl` |
| 工具链 | `scripts/`（fix_spec / check_spec / gen_level / load_batch / write_level / health_check / check-answers） |
| 链台账 | `/Users/Wang/Code/github/web-x-blog/ai/state/chain-quota-fill/CHAIN.md` |

## 2. 补量分摊表（合计 1074 题，按模块缺口比例分摊）

| 模块 | 补量 | 模块 | 补量 | 模块 | 补量 |
| --- | --- | --- | --- | --- | --- |
| B02 | 154 | B03 | 111 | B08 | 108 |
| B06 | 91 | B05 | 82 | B07 | 76 |
| A05 | 60 | A04 | 55 | A07 | 53 |
| B09 | 53 | A06 | 44 | A01 | 36 |
| A08 | 35 | B04 | 33 | A03 | 26 |
| B01 | 25 | A09 | 17 | A02 | 15 |

**选批规则**：每批选「剩余补量最大的模块」。台账每批记录各模块已补数，下一批据此重算。
**难度**：以 **L3（约 60%）与 L4（约 40%）** 为主，L1/L5 已超额不许再补。

## 3. 单批流程

### 3.1 备份（改数据前必做）

```bash
cd /Users/Wang/Code/github/web-x-blog/work/target/35-nodejs-interview
BK="/tmp/c35-backup-$(date +%Y%m%d-%H%M%S)" && mkdir -p "$BK" && cp -r data "$BK/"
```

### 3.2 避重扫描（写题前必做）

用 node 脚本扫描目标模块：
- 全部 `stem` 前 60 字（确认新题零重复）
- 12 字片段扫描（排除 `const x =`、`执行以下代码` 等样板误报后人工比对角度）
- 现有 topics 分布 + 空闲号段（扫该模块所有 ID 排序找 gap，**别按 max+1 推**）
- 若该模块已有 `-L3.jsonl` / `-L4.jsonl` 分片，追加到对应分片；没有则新建

**历史避重清单必读**：`ai/state/chain-refill/CHAIN.md` 第 5 节与各批经验，记录了 B02/A05/B06/B04/A06/B08/B01 等模块已写的考点。本链是满额链的延续，**绝不能重复满额链 95 批写过的角度**。

### 3.3 写 spec（JSON）

- **B 区笔试单选**：`{"topic","stem","options":[4个],"explain"}` — explain ≥60 字，不许用字母指代选项，`"freq":"高频"或"常考"`
- **A 区面试题**：`{"topic","stem","answer","followups":["…？","…？"]}` — answer ≥120 字（L4 建议 300~500 字），追问 2 条且以全角「？」结尾
- 结构：`{"<模块>": {"L3": [...], "L4": [...]}}`
- **铁律**：答案不许含半角 `?` 与 `|`（反引号内代码除外）；不编造 API/参数/行为；**每个技术事实必须可信**（必要时用 Node 实测验证）；不写空话

### 3.4 工具链（固定顺序）

```bash
python3 -I scripts/fix_spec.py /tmp/spec_qf.json
python3 -I scripts/check_spec.py /tmp/spec_qf.json
python3 -I scripts/gen_level.py /tmp/spec_qf.json /tmp/qf
python3 -I scripts/load_batch.py /tmp/qf_<模块>_L3.txt <模块> <起始号>
python3 -I scripts/write_level.py /tmp/c35_last_batch.py <模块> L3
# L4 同理，用不同起始号（接着 L3 末尾，或另找空闲段）
```

### 3.5 三门禁（全绿才算完成）

```bash
node scripts/build.js
node scripts/check-answers.js
node scripts/health_check.js   # 问题总数必须 0
```

## 4. 分区与题型对应（health_check 校验）

A 区 = interview / B 区 = written 单选。C/D 区不许碰。
**改字段时必须保留 answer/explain 正文，绝不能 delete**（2026-12-13 事故教训）。

## 5. 接力（做完接下一批）

1. 调 `automation_update`（mode=list）找名字以「模块配额接力」开头的 ACTIVE 一次性任务
   - **有** → `mode=update` 改 `scheduledAt` 为「当前时间 + 4 分钟」真实值（`date -v+4M "+%Y-%m-%dT%H:%M:%S"`），**复用不新建**
   - **无** → `mode=create` 建一条，name=`模块配额接力 · <HH:MM>`，scheduleType=once，scheduledAt=<当前+4分钟>，prompt **逐字复制本文件原文**，cwds=`/Users/Wang/Code/github/web-x-blog`
2. 任何时刻只允许 1 条本链 ACTIVE 任务，多余 PAUSED
3. **收官条件**：分摊表 1074 题全部补完（或所有 A/B 模块实际 ≥ 配额）——不建继任者，CHAIN.md 状态改 `stopped`，接力任务 PAUSED，汇报收官（每模块补了多少、三门禁结果）

## 6. 收口台账（每批必做）

在 `ai/state/chain-quota-fill/CHAIN.md` 追加：批次号 / 时间 / 模块+级别+题数 / 号段 / 三门禁结果 / 各模块剩余补量 / 本批 12 个考点清单（供下批避重）。

## 7. 红线

- 改数据前备份；改完必跑三门禁
- C/D 区不许补；L1/L5 不许补；A14/A15 不动
- 不编造技术事实；B 区解析不许用字母指代选项
- **不要 git commit / push**
- 若 health_check 报问题，先怀疑自己的 spec 格式，不要改体检标准
