# REPORT-P4-DOUBTS-32：P4 存疑逐条裁决 第三十一批（g109）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g109 共 **8 条**存疑（覆盖 10 张 SOFT 卡；组文件 45 张卡，均为软技能/笔试题卡）。
- 逐条读卡裁决：**确定缺陷/口径修复：4 张卡**（SOFT-534、SOFT-540、SOFT-656、SOFT-693）；**不改/维持通过：6 张卡**（SOFT-289、SOFT-382、SOFT-493、SOFT-494、SOFT-497、SOFT-660）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/t8.mjs`，读卡片 md 抽 `javascript` 围栏后 `new Function` 注入 stub），覆盖 4 张改动卡，`ALL OK`。

## 2. 修复清单（4 张）

| 卡片 | 修复点 |
|---|---|
| SOFT-534 | 全部候选都存在缺证据维度时 `valid` 为空，`Math.max(...[]) = -Infinity`、`top[0]?.name` 为 `undefined`，结论输出「选 undefined」→ `valid.length === 0` 时提前返回：`conclusion` 改为「全部候选均存在缺证据维度，无法给出结论；请补齐 evidence 后重评」，保留 `rows` 与 `warnings`，不再产出 `undefined` 结论 |
| SOFT-540 | `gate` 用 `new Date(p.due) <= cutoff` 比对，但所有 `p.due` 都由 `cutoff` 同源 `slice(0,10)` 生成（恒真、gate 实际不拦截）；`slot` 用 `3 - i` 在干系人 >3 人时出现「第 0 / 负天」→ 不再原地 `sort` 原数组（`[...stakeholders]`）；时隙改以 1h 刻度从 `cutoff` 向前排（决策人排序最后即时隙最晚），每人输出 `slotAt` 并算 `daysBefore = max(1, ceil(...))` 保证「评审前第 N 天」恒 ≥1；`gate` 改为真实比对每个 `slotAt` 是否落在 [评审前 72h, 评审前 48h] 窗口，超出窗口（人太多排不完）才输出「预沟通未完成，评审应延期」 |
| SOFT-656 | 「at-risk 连续 2 周」只判 `history` 最后两条是否同为 at-risk，未校验周次连续（week 1、week 6 也会误告警）→ 增加 `h[1].week === h[0].week + 1` 周次连续性校验 |
| SOFT-693 | 边界①「某类型证据占比 >50% 即推荐」未落地，只取 top 域 → 计算 `share = top[1] / evidences.length` 与 `dominant = share > 0.5`：主导时按该域映射主线类型，无主导类型时给出默认主线并注明「无单一主导类型，建议补证据或显式定主线」，返回对象增加 `dominant` 字段 |

## 3. 不改/维持通过（6 张卡）

- `SOFT-289` / `SOFT-382`：背调联系人选择与「leader 已离职难联系」说明口径、第三方背调接受度均为经验示意，无硬数据可校验、无代码执行项，维持。
- `SOFT-493` / `SOFT-494` / `SOFT-497`：谈薪攻防 / 反问问题 / 跨团队冲突调解脚本，纯话术脚本（对象 + 模板字符串），底线条目 `__` 占位属题面设计，`node --check` 与实跑通过，无算法逻辑缺陷，维持。
- `SOFT-660`：`response` 维度在 `messages.total === 0` 时给 2 分（无消息样本视为无负面响应证据）、`docs` 维度 0 篇给 0 分并触发「本周沉淀 1 篇署名文档」修复项，其余四维阈值与 0~2 分档位、总分 <6 判「需修复」、环比对比均与题面一致，口径可辩，维持。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（SOFT-534 正常/并列/全缺证据/部分缺证据/权重和抛错；SOFT-540 排序与沟通包/时隙窗口与天数为正/gate 拦截/原数组不被污染；SOFT-656 连续周告警/跨周不告警/report/forecast；SOFT-693 主导类型/无主导默认主线/缺量纲数字/不足 3 条抛错）：`ALL OK`。
- 精确提交本批 4 张卡 + 本报告，未带入工作区其他未提交改动。
