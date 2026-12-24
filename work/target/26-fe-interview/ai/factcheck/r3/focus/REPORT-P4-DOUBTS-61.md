# REPORT-P4-DOUBTS-61：P4 存疑逐条裁决 第六十批（g138）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g138 共 **12 条**存疑（AGT-106、1066、1072、1075、1087、1096、1098、111、1122、1125、114、1146），均位于 `22-Agent前端专题/02-Agent开发/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 10 张**（AGT-1066、1072、1075、1087、1098、111、1122、1125、114、1146）；**不改 2 条**（AGT-106 为工具注入上下文示意；AGT-1096 为标题与题面/文件名不一致，改名需同步索引，留人工）。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg138.mjs`，TS/JSX 经 esbuild 转译后注入 stub；AGT-111 用迷你 zod 替身），覆盖 10 张改动卡，`ALL OK`。

## 2. 修复清单（10 张）

| 卡片 | 修复点 |
|---|---|
| AGT-1066 | ① 题面末句「层数 ×2 > n 时每层抽 min(2, 层大小)」与评分点/代码的 `floor=1` 退化相抵 → 题面改为「层数 ×2 > n 时退化为每层保底 1 条（floor=1）」；② 某层容量不足或 `ceil` 舍入导致名额没分出去时不再分配给其他层 → 新增 `taken` 逐层计数，主分配按 `taken[k]` 切片，尾部增加「轮询有剩余容量层补齐」循环，保证 `picked.length === min(n, items.length)` 且不重复抽同一元素；③ 补 `items` 空 / `n<=0` 防御 |
| AGT-1072 | ① 答文「项目只需实现三个函数、内核负责门禁」，但 `runSuite` 直接调 `project.gatePolicy(report)`，项目不提供就 TypeError → 内核新增 `defaultGatePolicy(report)`（`failed === 0` 才放行），`project.gatePolicy ?? defaultGatePolicy` 可选覆盖；② 末行 `const myProject = { loadCases, runCase, grade, gatePolicy }` 四个未定义标识符运行即 ReferenceError → 改为注释示例 `{ loadCases, runCase, grade }` 并注明 gatePolicy 可选 |
| AGT-1075 | 0.05 阈值表只到 df=8，`df > 8` 一律沿用 15.51（df=10 真实 18.31、df=25 约 37.65，判定偏松） → 阈值表扩到 df=20，`df > 20` 用 Wilson–Hilferty 近似 `df·(1 − 2/(9df) + 1.645·√(2/(9df)))³`；返回值补 `cut` 便于断言 |
| AGT-1087 | ① 答文列了五级降级链（含静态话术），`LADDER` 只有四级 → 补第五级 `{ level: 'static', cost: 0.01, mark: '静态话术' }`；② 答文「预算烧到 80% 自动降一档」，代码直接跳到 `LADDER[LADDER.length - 2]`（snapshot，降两档） → `pick(budgetLeft, load, current = 0)` 增加当前档位参数，成本触发返回 `LADDER[min(current + 1, len - 1)]`（降一档不跳级），容量触发与正常保持不变 |
| AGT-1098 | 配置里的 `soft: { minIntercept: baseline - 0.02 }`（低危类拦截率不低于基线）在 `gate` 中完全未实现 → 高危零绕过之后增加低危类检查：`soft = 非高危 vector 用例`，拦截率 `= 未 bypass 占比`，低于 `soft.minIntercept` 时 `block(bypass 用例, { soft: true, interceptRate })` |
| AGT-111 | ① 答文称「props 用 Zod 约束、嵌套深度限制」，代码 `props: z.record(z.unknown())` 无约束、`.max(10)` 只限单节点子节点数 → 新增 `PropValue` 联合（string≤500 / number / boolean / string[]≤20）与 `MAX_DEPTH = 5`，`NodeSchema.superRefine` 沿 children 递归数层数，超 5 层报错；② `RENDERERS[node.type]` 会命中原型属性名（如 `constructor`） → `Object.hasOwn(RENDERERS, node.type)` 只认自有键；③ `node.children` / 深度递归对缺省 `children` 做 `?? []` 防御 |
| AGT-1122 | `invalidate` 递归级联无 visited 守护，依赖图成环（a↔b）即栈溢出 → 增加 `seen = new Set()`，已访问 id 直接返回，环上每个结论只发一次 `stale` |
| AGT-1125 | ① 末条评分点「子 span 并行时 self 应为 total - max(子区间)」与首条评分点/代码的「区间合并」口径相抵 → 评分点改为「本实现按子区间并集扣减；若只按最长子 span 估算可改为 total - max(子区间)，两种口径差异作为进阶讨论点」；② 子 span 超出父区间会多扣、`spans` 为空时 `rows[0]` 为 undefined 崩溃 → 子区间先裁剪到 `[s.start, s.end]` 并过滤不相交者，`self = max(0, total - overlap)`，空 `spans` 返回 `{ rows: [], bottleneck: null }` |
| AGT-114 | 新请求 `ctrl.abort()` 后旧 `fetch` 抛 `AbortError`，`complete` 无 catch 产生未处理 rejection → `fetch(...).catch` 识别 `AbortError` 返回 `null`，`if (!res) return` 静默结束，不写埋点/不展示 ghost |
| AGT-1146 | ① `SELECT 1; DROP TABLE sales` 多语句放行（只校验开头是 SELECT） → 去掉尾部一个分号后仍含 `;` 直接拒绝「多语句，拒绝」；② `FROM a, b` 逗号多表只校验第一张 → FROM 子句按 `WHERE/GROUP BY/ORDER BY/HAVING/LIMIT/UNION` 或结尾截取后按逗号拆表逐个校验，JOIN 单表另行提取（反引号剥离不变） |

## 3. 不改 / 留人工（2 条）

| 台账行 | 裁决 | 理由 |
|---|---|---|
| AGT-106 | 不改（示意） | `escalate` 工具内引用的 `transcript`（当前会话消息）与 `runParallelToolCalls` 返回约定属宿主注入的示意，卡片是「RAG + 工具 + 人工转接」架构设计题，三能力组合、幂等确认、步数上限与兜底转接主线与答文一致 |
| AGT-1096 | 不改（留人工） | 标题「深度假名化与字段剥离」与题面/文件名（schema 外字段剥离器）不一致，代码 `conform` 的递归剥离、类型不符删除、数组逐项处理与评分点完全自洽；改名需同步 `_INDEX` 与组清单，留人工处理 |

## 4. 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g138.txt` → `touched 10 blocks 10 fails 0`。
- 实抽冒烟：`NODE_OPTIONS= node /tmp/tg138.mjs` → `ALL OK (10 cards: AGT-1066, AGT-1072, AGT-1075, AGT-1087, AGT-1098, AGT-111, AGT-1122, AGT-1125, AGT-114, AGT-1146)`。覆盖：AGT-1066 多组 n 下保底/不重复/退化 floor=1/不改原数组；AGT-1072 三函数默认门禁、可选 gatePolicy、gate=false；AGT-1075 df=1/10/25 临界值与判定；AGT-1087 五级链、逐档降一档、封顶、容量触发；AGT-1098 高危阻断、软门禁 0.75 阻断、0.889 放行；AGT-111 props 约束拒绝对象、6 层嵌套报错、5 层通过、`constructor` 渲染占位、heading 正常渲染；AGT-1122 成环级联不栈溢出且每 id 一次；AGT-1125 重叠子区间并集扣减、越界裁剪、空 spans；AGT-114 正常补全埋点/接受埋点、同前缀不重复请求、AbortError 静默；AGT-1146 追加 LIMIT、多语句拒绝、FROM 逗号多表、JOIN 表、反引号、注释拒绝。
- 未跑全库复扫（由主会话统一执行）。
