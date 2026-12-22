# fM003 精读报告（监控可观测 · 18 张）

- 时间：2026-12-22
- 组：`focus/groups/fM003.txt`（18 张）
- 实跑初态：ERR 6、OK 12

## 修复（5 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-631 | `burnBudget` 返回 `frozen: burnRate > 14`，`burnRate` 只是对象字面量的属性名、函数内未声明变量；一旦 burnRate 条件求值直接 `ReferenceError` | 先 `const burnRate = br / (1 - slo.target)`，返回 `{ burnRate, frozen: burnRate > 14 && ... }` |
| AGT-634 | 复盘模板 `actions: [{ item, owner, due, verify }]` 用未定义变量简写，加载即 `ReferenceError: item is not defined` | 改为占位值 `{ item: '改进项', owner: 'owner', due: 'T+30d', verify: '30天关闭率' }` |
| AIC-324 | 代码块末尾多出一个孤立 `r`，加载即 `ReferenceError: r is not defined` | 删除残留字符 |
| AIC-388 | 同上，末尾孤立 `r` | 删除残留字符 |
| AGT-975 | 评分点要求「除零保护（d1、d2 为 0 时跳过或记 0）」，代码直接相除：`d1=0`/`d2=0` 时得到 NaN/Infinity（`prevRise=Infinity` 会把真实下跌误判为脉冲而抑制） | 分子分母加守卫：`d1 ? ... : 0`、`d2 ? ... : 0`、`last3[0] ? ... : 0` |

## 校验

- 断言 `ai/scripts/fe26/tests/gfM003a.js`（5 段 / 20 条）：修前 **通过 2、失败 13**，splice 后 **20/20 通过**。
- 修后实跑 5 张：`OK 5`（`fM003-verify`）。
- 未修改其余 13 张：初态 ERR 中 `hash`(AGT-613)、`drill`(AGT-625)、`registry`(AGT-862) 为示意性缺桩，未动；`item`(AGT-634) 与两个 `r`(AIC-324/388) 已修；其余为示意片段或 text 说明块。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-862 | `aiInstrument(el, intent)` 内 `validate(match.schema, params)` 的 `params` 未声明（`el` 亦未使用），属示意草稿；同时 `registry` 缺桩。暂按示意不改 |
| AGT-613 | `verdict: m.ci.lower > m.ctrl` 把置信区间与对照点值比较，严格的实验判定应比较区间/效应；示意代码未改 |
