# fA027 精读报告（AI 结对开发工程化 · 技术债/安全边界/新人培养/指标设计 + 4 道手写题）

- 范围：8 张（AIC2-005～AIC2-012，均可执行 JS 代码块；实跑初态 OK 8——其中 AIC2-007 属「未调用所以不暴雷」的隐性运行时错误）
- 修复：6 张；断言 `ai/scripts/fe26/tests/gfA027a.js` 126/126；实跑验证 `OK 8`

## 真实修复（6 张）

1. **AIC2-006**（结对工具安全边界）：`ALLOW_READONLY` 只做前缀匹配且不拦 shell 元字符，`npm test; rm -rf /`、`git diff && curl http://evil`、`npm test $(whoami)` 等链式/命令替换命令会被误判为只读并自动 `exec` → 增加 `SHELL_META = /[;&|`$><\n(){}]/` 校验，只读白名单命令必须同时「正则匹配且不含元字符」，注入类命令一律走审批/拒绝路径并记 `blocked` 审计。
2. **AIC2-007**（AI 结对与新人培养）：`traineeSignals` 在返回对象字面量里直接引用 `aiRatio / debugRatio / explainScore`，但这三个名字只在对象属性上定义了 `avg(...)`，从未声明局部变量——函数一旦调用就 `ReferenceError: aiRatio is not defined`（初态无输出所以实跑显示 OK）→ 先计算三个 `const` 再返回 `{ aiRatio, debugRatio, explainScore, flags }`，告警判定恢复正常。
3. **AIC2-009**（Prompt 模板引擎）：
   - 头部 `{{! required: a, b }}` 只用于校验，但校验后该注释 token 仍留在模板里被当作变量插值，渲染必抛 `missing: ! required: a, b` → 校验后整行剔除注释（并保留行内 `{{! ... }}` 忽略逻辑）；
   - `{{!!literal}}` 字面量转义被注释剔除正则误当成 `{{!` 注释整行删掉 → 注释行正则加 `(?!!)` 负向断言，并泛化为 `{{!!xxx}} → {{xxx}}`。
4. **AIC2-010**（diff 审查辅助器）：风险模式无差别命中 add/del——删除 `eval(` 被误标、新增 `await` 被误标，且「删除 catch 块内容」完全没有实现（只匹配单行空 catch）→ ① `RISK_PATTERNS` 增加 `side`（add / del / both）：eval/innerHTML/child_process/空 catch 仅新增侧报，await 仅删除侧报，`==` 两侧报；② 新增 `catchBlockLines(oldLines)` 扫描旧文本中 catch 块（含 catch 头与块内语句），`mark('del', line, inCatch)` 时对块内删除标记 `删除 catch 块内容`；LCS 与 del-before-add 顺序保持。
5. **AIC2-011**（密钥扫描器）：JWT 规则要求每段 `{10,}` 字符，合法的短段三段式（如 `eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc`）会漏报，与需求「eyJ 开头三段式」不符 → 改为 `eyJ[\w-]+\.[\w-]+\.[\w-]+`；其余规则优先级、香农熵阈值（≥3.5 且长度 ≥16）、白名单、脱敏与 `lastIndex` 重置经断言验证无误。
6. **AIC2-012**（上下文预算分配器）：
   - 硬保底（score ≥ 90）文件只入选自身，其 `deps` 依赖闭包未一起入选，违反「选入文件时依赖闭包必须整体入选」（依赖若恰好在剩余预算外被淘汰就出现半截上下文）→ 硬保底先求并集闭包并整体计入预算，闭包合计超预算时抛 `RangeError`；
   - 闭包 token 计算改为跳过已选集合（避免已选依赖重复计费/重复入闭包），`dropped.reason` 按「是否还有未选中的依赖」区分 `closure` / `budget`（依赖全已选时仍记 `budget`）；
   - 保留去重保高分、tokens≤0/缺失按 1、环闭包去重、性价比降序等既有行为。

## 人工复核

- **AIC2-005 / AIC2-008** 代码未改：两题均依赖外部示意函数（`groupByIntent/signatureOf`、`clusterByIntent/aliveAt`），逻辑本身正确；断言用注入 stub 验证了散度公式/收敛阈值（distinct>2）与留存率/修改比/质量公式、7 天留存窗口、修改量超限质量归零等。
- **AIC2-006 / AIC2-007** 的 `audit/exec/avg` 同样为示意依赖，断言用 stub 验证只读放行、写操作审批、沙箱限网、审计级别、三类成长比例与双退化告警。
- **AIC2-009** 全量回归：基础插值、点路径、缺失抛错、对象 JSON、0/false/null、required 前置校验且不进输出、each 原始值/对象/嵌套/未闭合/非数组、if 真值/falsy/取反、字面量转义、行内注释。
- **AIC2-010** 全量回归：LCS 序列与先删后加、空输入、>5000 行短路 skipped、各类风险侧别、混合变更 summary、删除 catch 块、严格相等不误报。
- **AIC2-011** 全量回归：4 条规则命中、短 JWT、OPENSSH 私钥头、高熵赋值、低熵/短串不报、5 类白名单/占位符/process.env、行号、同行优先级。
- **AIC2-012** 全量回归：硬保底超预算、硬保底闭包、性价比排序、闭包整组放弃、已选依赖不重复计费、循环依赖成组、去重保高分、非法 tokens 按 1、空候选。

## 存疑不改

- AIC2-010 「空 catch」仅识别单行 `catch (...) {}` 形态，多行空 catch（`catch (e) {\n}`）未做跨行语法分析；「删除 catch 块内容」用括号启发式扫描，字符串/注释里的 `catch` 关键字可能误触发，属演示级简化，记录不改。
- AIC2-012 依赖路径若不在 `candidates` 中，按边界「tokens 缺失按 1」计入闭包并输出到 `picked`；真实产品通常应报缺失依赖，记录不改。
- AIC2-005/006/007/008 均为带外部示意依赖的说明性代码块（无顶层调用、无输出），非独立可运行程序，断言通过 stub 注入覆盖核心逻辑。

## 一致性自检

- 仅替换 6 张题卡对应代码围栏内内容，未改答案正文/front-matter。
- 实跑验证：8 张 / 8 个代码块 → OK 8；断言 126/126。
