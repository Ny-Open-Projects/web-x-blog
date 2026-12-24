# REPORT-P4-DOUBTS-71：P4 存疑逐条裁决 第七十一批（g148）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g148 共 **15 条**存疑（AIC-472、476、484、499、497、470、522/554、558、570、572、582、586、703、560、16 张面试题），均位于 `22-Agent前端专题/03-AI结对开发/`；组文件共 45 张卡（含 17 张面试题卡）。
- 逐条读卡裁决：**修复 11 张**（AIC-472、476、484、499、497、470、558、570、572、582、560）；**不改 4 条**（AIC-522/554 为 P3 示意数字；AIC-586 口径已在注释注明；AIC-703 按字面口径自洽；16 张面试题卡 RBL-xxx 悬空引用留待全库链接终验）；**台账滞后 0 条**。
- 其中 P2-口径待判 1 条（AIC-499）：题面「同类命中 ≥ 3」与评分点「同模式 ≥ 3 处命中」「每文件每模式 1 条」的张力，按评分点明确为「同模式命中 ≥ 3 处（按命中行数累计）」并回写题面，不改计数实现。
- 修复后局部 esbuild 校验（只跑 `scoped_check.js`）：`touched 11 blocks 11 fails 0`。
- 冒烟验证从卡片实抽代码块执行（`/tmp/tg148.mjs`，TS 块用 esbuild 转译、JS 块 AsyncFunction 注入 stub），覆盖 11 张改动卡，`ALL OK`。

## 2. 修复清单（11 张）

| 卡片 | 修复点 |
|---|---|
| AIC-472 | 题面 breaking 变更形状写 `[{api, since}]`，代码与示例实际用 `{pkg, api}` 且 `since` 从未使用 → 题面改为 `[{pkg, api}]`，并补 `pkg@*` 整包通配说明 |
| AIC-476 | 题面签名 `selectRules(file)` / `pairProgram(task, file)` 缺少外部依赖参数 → 题面补为 `selectRules(file, rules)`、`validate(out, checks, rules)`、`pairProgram(task, file, deps)`（deps 提供 rules/model/checks/budget），返回补 `failed` |
| AIC-484 | 题面资产形状 `[{kind, path, portable}]` 未含代码必需的 `targetPath` → 题面补 `targetPath`，并说明未指定 targetPath 也记为 blocker |
| AIC-499 | P2：题面「同类命中 ≥ 3」与评分点「同模式 ≥ 3 处命中」「每文件每模式 1 条」存在口径张力 → 题面明确为「同模式命中 ≥ 3 处（按命中行数累计）标 systemic:true 置顶」，输出命中补 `count` 字段，实现不变（与评分点一致） |
| AIC-497 | 题面提「与能力集」但未定义作用、代码未实现，属悬空表述 → 题面改为按故障查降级矩阵，并补「未知故障走保守降级」 |
| AIC-470 | 题面隔离条件「最近 10 次中出现 ≥ 2 次失败且非连续通过」中「且非连续通过」含义不明且代码未实现（≥2 次失败本身已非连续通过） → 题面去掉该短语 |
| AIC-558 | 覆盖率下限默认 0.8 为题面未说明的自定阈值 → 答文补充「代码里覆盖率下限默认 0.8，可通过 minCoverage 配置」 |
| AIC-570 | 题面审批规则「T2/T3 可以 auto-merge」与 T2「10% 抽样审」张力；代码抽中只打标签未派审 → 题面改为「T2/T3 可以 auto-merge，T2 按比例抽样、抽中的补一次人审」；代码抽中时补 `assignReviewers(pr, route.reviewers ?? config.sampleReviewers ?? [])` |
| AIC-572 | 「AI 生成 = 无版权」只在部分法域成立、训练数据侵权尚无定论 → 答文补法域差异（国内已有法院认可有人类智力投入的 AI 产出）与「用 GPL 代码训练是否侵权尚无统一司法定论，保守处理」 |
| AIC-582 | 题面「认知复杂度 = 嵌套深度 × 条件数量」与 Sonar 定义（+1 再按嵌套深度累加）及下方简化实现均不符；局限未在题面声明 → 题面改为「每个控制流结构 +1，再按嵌套深度累加，不是乘积」，并列出简化局限（递归/带标签跳转/三元内嵌套不计、对象字面量方法简写不识别为函数边界、模板字符串与正则字面量不做词法处理） |
| AIC-560 | 「AI 没发现问题就自动通过」未受信任分级约束 → 代码新增 `trustLevel?: 'T0'\|'T1'\|'T2'\|'T3'`（默认保守 `T1`），仅 T2/T3 允许 `auto-approved`，T0/T1 返回 `needs-human-review` 并带 `reason: trust:T*`；答文补信任分级说明 |

## 3. 不改 / 台账滞后（4 条）

| 卡片 | 裁决 |
|---|---|
| AIC-522 / AIC-554 | P3-示意可接受：题面中「GPT-4 遵守 90%、小模型 60%」「审查 100 行后注意力下降 50%」「发现率 90%→40%」「60%→85%」为示意性数量级，用于说明趋势而非引用数据，不改 |
| AIC-586 | 代码注释已明确「1 条消息算 1 轮」，重申需求时末条为 user 则并入末条避免连续两条 user，否则追加 user 消息；对禁止追加 user 消息的接口并入 system prompt 属调用方适配，非本卡缺陷，不改 |
| AIC-703 | 「引用不到的标为推测」按字面实现：无 source 时最高只能到 `[推测]`，示例第二条结论已补来源，口径自洽，不改 |
| 16 张面试题 | 36 处 `RBL-xxx` 引用在现行目录无对应卡（归档同编号卡标题与语境不符），属跨目录批量链接清理，台账已注明留待全库链接终验；本批不改题面 |

## 4. 验证

- 局部 esbuild 校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g148.txt` → `touched 11 blocks 11 fails 0`。
- 从卡片实抽代码执行冒烟（`/tmp/tg148.mjs`）：
  - AIC-472：`pkg@api` 解析、作用域包从最后一个 `@` 切、整包通配、无命中空输出。
  - AIC-476：glob 匹配、规则选择、规则优先装填预算并跳过装不下的项、关键词断言失败带可重试信息、整合层调用 `model(task, ctx)` 传上下文。
  - AIC-484：portable=false 阻断并给建议、目标路径存在判已迁移、未指定 targetPath 记 blocker、全部迁移 ready。
  - AIC-499：每文件每模式 1 条 + count、带 g 标志不漏命中、累计 ≥3 处标 systemic 并按命中数置顶。
  - AIC-497：quota/model-degraded 动作顺序、未知故障保守降级并回填 fault、原型键 `constructor` 不命中矩阵。
  - AIC-470：最近 10 次 ≥2 败隔离、连续 19 次通过仍隔离、第 20 次解除并重置、隔离期失败打断计数、窗口外旧失败不触发。
  - AIC-558：前置测试失败/覆盖率不足均不调用 AI、可配置 `minCoverage`、后置失败与 AI 抛错均回滚。
  - AIC-570：门禁失败阻断、T0/T1 挂起并派审、T2 抽中打 `sample-review` 标签并补派审、T3 直接合、未知路由抛错。
  - AIC-572：GPL 头/特征 error 使 `ok=false`、copyleft 符号仅 warn、干净代码无发现。
  - AIC-582：基础/嵌套（1+2+3=6）/else if/else/逻辑运算符连续同种/三元/字符串注释隔离/do-while/try-catch 计分。
  - AIC-560：默认 T1 不自动通过并带 `trust:T1`、T2/T3 自动通过、T0 需人审、未知 issue 类型归人审、unfixable 退回 `needs-fixes`。
- 结果：`ALL OK (11 cards: AIC-472, AIC-476, AIC-484, AIC-499, AIC-497, AIC-470, AIC-558, AIC-570, AIC-572, AIC-582, AIC-560)`。
- 本批只改上述 11 张卡与本报告；未执行任何 git 写操作，未跑全库扫描。
