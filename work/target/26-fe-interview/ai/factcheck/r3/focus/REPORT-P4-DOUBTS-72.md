# REPORT-P4-DOUBTS-72：P4 存疑逐条裁决 第五十五批（g149）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g149 共 **9 条**存疑（NODE-010、AIC-706、AIC-940、AIC-942、AIC-974、NODE-009、NODE-055、AIC 系 typescript 块无类型标注、全组题面破折号润色项），涉及 `23-NodeJS专题/02-运行时与核心机制/` 与 `22-Agent前端专题/03-AI结对开发/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 4 张**（NODE-010、NODE-055、AIC-974、AIC-940）；**不改维持 5 条**。无台账滞后。
- 本批只做局部语法校验与实抽冒烟，全库复扫由主会话统一执行。

## 2. 修复清单（4 张）

| 卡片 | 修复点 |
|---|---|
| NODE-010 | 答句事实错误：`stream.compose` 实际于 Node **v16.9.0** 加入（官方文档），答句写「Node 17+」→ 改为「Node 16.9+」 |
| NODE-055 | 商品接口拉取 rejected 一律 `return { notFound: true }`（超时/5xx 被当成 404，瞬时故障会被搜索引擎当成软 404）→ 区分：`product.reason.status === 404` 才返回 notFound，其余 rejected 抛错走 500；reviews 失败仍降级空数组 |
| AIC-974 | `arbitrate` 的豁免胜者写死 `'SPEED(有条件)'`，不看传入 conflict 内容（若冲突双方均为安全类规则，仍会输出 SPEED 有条件豁免，违背「安全底线不可被效率规则推翻」原则）→ 豁免对象改为排序后最低优先级方（contender），且仅当 `contender.kind !== 'security'` 才允许有条件豁免，否则回到最高优先级规则胜出；示例输出不变（SEC-REVIEW vs SPEED 仍为 SPEED(有条件)） |
| AIC-940 | 答句「RAG 按需检索（呼应 AIC-940+）」指向本卡自己的悬空自引用（还带加号）→ 删除该括注 |

## 3. 不改维持（5 条）

| 条目 | 裁决理由 |
|---|---|
| AIC-706 | `agreed` 装「红队挑出且蓝队辩护」行、`disputes` 装「仅红队提出」行——命名与直觉相反但与代码注释「双方都提到→重点复核 / 仅红队提出→人工裁决」自洽，语义正确。维持 |
| AIC-940（代码） | costReport 分组归因逻辑与答文一致，示例可运行（文本修 self-ref，代码不动） |
| AIC-942 | 示例仅 4 轮：older=[pinned 轮] → compressed 为空、`summary.range` 为 [undefined, undefined]——代码本身无误（pinned 永不压缩语义正确），属示例数据未展示摘要效果，示意可接受。维持 |
| NODE-009 | `numbers.pipe(addPrefix).pipe(zlib.createGzip())` 的 gzip 输出端未接消费者——该行为演示「Transform 天然可串联」，且同卡另有 `numbers.pipe(collector)` 展示完整消费；示意用管道悬挂无害（进程退出即结束）。维持 |
| AIC 系 typescript 块无类型标注 / 全组题面破折号 | 均为润色项（ts 块写法是 JS、40 张破折号），不影响正确性，未逐张补。维持 |

## 4. 验证

- 局部语法校验：`scoped_check.js /tmp/touched_g149.txt` → `touched 4 blocks 5 fails 0`。
- 实抽代码冒烟（`/tmp/tg149.mjs`，覆盖 2 张代码改动卡）：`g149 ALL OK`。要点：NODE-055 product 404 → notFound、product 超时 → 抛错（不再软 404）、reviews 失败 → props.reviews=[] 页面正常；AIC-974 有补偿控制时 SPEED(有条件)、无补偿控制时 SEC-REVIEW 胜出、双方均为安全类规则时不豁免（SEC-A 胜出，不再写死）。
- NODE-010 / AIC-940 为纯文本修正（版本号与引用），无代码需冒烟；`stream.compose` 于 Node v16.9.0 加入为官方文档口径。
- 全库复扫由主会话统一执行（本报告不含）。
