# REPORT-P4-DOUBTS-48：P4 存疑逐条裁决 第四十七批（g125）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g125 共 **12 条**存疑（TST-720、TST-724、TST-742、TST-747、TST-753、TST-762、TST-795、TST-798、TST-803、TST-811、TST-825、TST-832），全部位于 `16-自动化测试/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 6 张**（TST-720、TST-742、TST-747、TST-753、TST-803、TST-811），**不改维持 6 张**（TST-724、TST-762、TST-795、TST-798、TST-825、TST-832，均属示意简化/严格口径自洽）。
- 台账中 TST-720、TST-742 两行记载被换行截断，按卡片实读裁决。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9401 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg125.mjs`，JS 块直接 AsyncFunction 注入 stub），覆盖 6 张改动卡，`ALL OK`。

## 2. 修复清单（6 张）

| 卡片 | 修复点 |
|---|---|
| TST-720 | 基线为 0 时用 `(rate || 1)` 兜底导致降幅被编成 `-200.0%` 等假百分比且 `effective` 判定失真 → 显式区分 `baseRate === 0`：`escapedBugDrop: null`、`effective: false`，正常基线仍用基线均值作分母算相对降幅；答文口径不变（反事实相对降幅） |
| TST-742 | `changeAt` 字段存的是拐点时间而非命中变更时间（字段名与内容错位，无变更时也塞拐点时间）；拐点比值分母 `(prev || 1)` 在上一值为 0 时把 0→非0 的变化稀释掉 → `changeAt` 改为命中变更的 `before.at`（无变更 `null`），另加 `pointAt` 保留拐点时间；新增 `pct(cur, prev)` 用绝对值分母，`prev===0` 且 `cur!==0` 视为 `Infinity`；答文补字段语义 |
| TST-747 | `templatize` 先替换 `\d+` 再匹配 `[0-9a-f]{8,}`，hex id 里的数字已被 `<N>` 破坏，第二条规则几乎失效 → 调序为先抽 hex id（要求至少含一位 `a-f` 且 8 位以上，避免纯数字长串误判）再抽 `\d+` |
| TST-753 | `perturb` 把 `reverse` 当语义保持扰动，与答句「语义保持但扰动」矛盾（演示因此恒不一致） → `perturb` 改为四种语义保持扰动（原串/大写/空白归一/首尾空格），答文注明破坏性扰动（反转/截断）只验证不崩溃、不参与一致性判定；演示 `consistent: true` |
| TST-803 | 答文与代码口径冲突：代码把逃逸缺陷成本当「节省」相加，且 `intercepted × P2` 未在答文体现 → 统一为 `saved = 拦截避免的线上修复成本（intercepted × FIX_COST.P2 均价） − 逃逸缺陷线上修复成本（逃逸数 × 等级成本）`，ROI = `(saved − testCost) / testCost`；返回 `interceptedSaved/escapedCost/saved/roi/worthwhile/verdict`，`escapedByLevel` 缺省不崩；示例与评分点同步更正（原示例注释「roi 通常 > 0」与实际相反） |
| TST-811 | 大小写不敏感只用于键名 `keys.includes`，取值仍是 `doc[r]`，大小写不同的键（如 `FLAKY`）恒取到 undefined 被误判缺失 → 先构建 `Map(lowerKey → value)`，键匹配与取值都走该 Map；`null` 也按缺失处理；补大小写不敏感示例 |

## 3. 不改清单（6 张，示意/口径自洽）

| 卡片 | 裁决 |
|---|---|
| TST-724 | `floor(len*0.95)` 对任何 `len>=1` 都落在 `[0, len-1]` 内（len<20 时恰为末位），`|| vals[0]` 仅空桶兜底；sort 只改局部桶数组，不影响入参。维持 |
| TST-762 | 题目写明「threshold 为有限数」，`Number.isFinite` 严格拒绝字符串数字 `'0.01'` 属符合题意的口径，答文亦明示排除 NaN/Infinity。维持 |
| TST-795 | 简化 PSI 口径自洽（eps 只针对 0 计数、总量用 `||1` 防除零），与经典分箱 PSI 不同属题目约定简化版。维持 |
| TST-798 | `poisson` 先累加再判断 `t > l`，`l→0` 时不会多计一次；`netBenefit = baseLambda*loss − avgLoss − cost` 符合题目「avgLoss 减少量 − cost」的解析基准口径，MC 波动属蒙特卡洛简化。维持 |
| TST-825 | 题目需求描述为 `run()` + 结果数组，代码采用 `enqueue` 即 pump、逐任务 resolve 的等价 API；并发槽位不超限、超时 `Promise.race` 释放槽位，race 已吸收落败 rejection。维持 |
| TST-832 | `alwaysFail` 优先于 flaky 判定合理；全 pass 翻转率恒 0，与低样本差异属置信度外延话题，非本题要求。维持 |

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9401 fails 0`。
- 从卡片实抽代码执行冒烟（TST-720 正常降幅 66.7%/60min/effective true + 零基线 null/false；TST-742 changeAt/pointAt 语义、无变更 null、prev=0 识别拐点、超 2h 不关联；TST-747 hex id → `<ID>`、纯数字长串 → `<N>`、burst 检出；TST-753 四变体、稳定函数 consistent true、真实差异被判 false；TST-803 两示例 roi=2 / -0.78、除零 null、负数 RangeError、未知等级 Error、缺省不崩；TST-811 缺项 score 67、补齐 100、`FLAKY` 命中、空串/null 判缺失、非对象 TypeError）：`ALL OK`。
- 精确提交本批 6 张卡 + 本报告，未带入工作区其他未提交改动。
