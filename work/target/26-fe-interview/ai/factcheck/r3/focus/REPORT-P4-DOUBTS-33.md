# REPORT-P4-DOUBTS-33：P4 存疑逐条裁决 第三十二批（g110）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g110 共 **10 条**存疑（覆盖 16 张卡：SOFT 9 张 + ZSM 7 张；组文件 45 张卡）。
- 逐条读卡裁决：**确定缺陷/口径修复：7 张卡**（SOFT-696、SOFT-739、SOFT-740、SOFT-773、SOFT-775、SOFT-776、SOFT-838）；**不改/维持通过：9 张卡**（SOFT-736、SOFT-925、ZSM-025、ZSM-026、ZSM-027、ZSM-054、ZSM-055、ZSM-056、ZSM-097）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg110.mjs`，读卡片 md 抽 `javascript` 围栏后 `new Function` 注入 stub），覆盖 7 张改动卡，`ALL OK`。

## 2. 修复清单（7 张）

| 卡片 | 修复点 |
|---|---|
| SOFT-696 | 核心案例判定用未声明的 `s.tag === 'case'`（边界 schema 仅 `{ name, words, must }`），边界④「每段占时占比输出」未落地 → 每段补 `share`（占时占比，total 为 0 时记 0）；核心案例识别改为 `tag === 'case' \|\| core === true \|\| 段名含「核心/案例」`，输出 `coreShare`，`total > 0` 时才做 <50% 结构失衡告警（防 0 分母 NaN） |
| SOFT-739 | 可用者为 0 时 `commander` 为 `undefined`，后续 `commander.id`/`comms?.id` 直接崩溃；`comms`/`recorder` 从含不可用人员的 `people` 里挑 → 无可用人员时提前返回 `{ roles: { commander: null, executors: [], comms: null, recorder: null }, note: '⚠️无可用人员——立即升级求助…' }`；`comms`/`recorder` 改为只从 `ranked`（可用人员）中选；`playbook` 抽出避免重复拼接 |
| SOFT-740 | md 组装用未在边界声明的 `e.summary`，缺省输出 `undefined` → 改为 `e.summary ?? '（待补一句话成果）'` |
| SOFT-773 | `layers[inv.layer]` 对非法 layer 值累加出 `NaN` 且不报错（无枚举校验）；`total === 0` 时占比 `0/0 = NaN` → 增 `inv.layer in layers` 校验，非法层抛「未知投入层」；占比计算 `total ? ... : 0` |
| SOFT-775 | `archived = decisions.length - unarchived.length` 把「未满 30 天的未归档」也算进已归档，归档率虚高 → 改为 `decisions.filter(d => d.archived).length` 真实计数（缺口清单口径不变） |
| SOFT-776 | 培养动作只生成 舞台/视野/反馈/连接，题面四件为「舞台/反馈/连接/保护」且 note 也写四件 → 去掉未声明的「给视野」，补「给保护：挡掉低价值打扰，关键决策兜底一次」，动作与题面/note 一致 |
| SOFT-838 | 双向边环检测同一对节点重复报告 `[A,B]` 与 `[B,A]` → 用排序后的 `key` 去重，一对互依节点只记一次，`cycleWarning` 不再重复 |

## 3. 不改/维持通过（9 张）

- `SOFT-736`：季度序号用 `90 天` 近似（`Math.floor(now / 90d)`）为简化口径，高息定义（≥2 人日/次或 risk=high）、新债强制策略、偿还数按偿还时间统计、超 2 季度升级均落地，维持。
- `SOFT-925`：权重由调用方自定的「先定权重再看数据」为方法论约定，代码无法强制，非代码缺陷，维持。
- `ZSM-025` / `ZSM-026` / `ZSM-027` / `ZSM-054` / `ZSM-055` / `ZSM-056` / `ZSM-097`：均依赖 `zustand`/`jotai`/`react` 真实环境（`create`、`defaultStore`、`shallowEqual`、`cache`/`fetchOnce` 等来自前卡或库），本批只做 `node --check`（ZSM-055 含 JSX 用法示例无法 --check，实现段人工核对）；ZSM-026 用法段引用未导入的 `create/logger/persist` 为示意、ZSM-027 `_subs` 挂 state 为示意，维持。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（SOFT-696 占比/核心案例识别/砍量/零字；SOFT-739 排序与角色互斥/无可用人员/单人兼多角色；SOFT-740 排序/缺 summary/三件套缺口/一致性差异/半年提醒；SOFT-773 配比/超时盒/非法层与未知阶段抛错/空投入；SOFT-775 归档率真实计数/缺口/过期 ADR；SOFT-776 评分/中性计分/四件动作；SOFT-838 环去重/影响面闭包/瓶颈）：`ALL OK`。
- 精确提交本批 7 张卡 + 本报告，未带入工作区其他未提交改动。
