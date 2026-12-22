# fA020 精读报告（AI 结对开发工程化 · 测试生成/多模型协作/CI AI 门禁/深水）

- 范围：45 张（代码块 45 个；实跑初态 OK 0（全组 45 块均报错：ERR 40 / SYNTAX 5），其中 45/45 块末尾均残留独立 `r` 行）
- 修复：45 张；断言 `ai/scripts/fe26/tests/gfA020a.js` 修后 112/112；实跑验证 `OK 44 + EXT 1`（AIC-239 的 fast-check 外部依赖，沿用 fA014 对 zod 卡的口径）

## 真实修复

### 批量残留字符（45 张）
1. **全部 45 个代码块**末尾均多出一行孤立 `r`，是本次全组报错的共同根因，逐张删除该行。按块性质分别处理保证语义完整：
   - 普通对象/函数示意块（39 张）：仅删末尾 `r`，代码不动（238/242-245/247/249-251/253/254/257-269/271-283 等）。
   - **AIC-240**：HTML 注释 + 编号规范的说明块改为逐行 `//` 注释，5 条测试规范原文保留。
   - **AIC-255**：PR 自动评审提示词文本包为 `const prompt = \`...\`;`，角色/输出格式/SPLIT_REQUIRED 要求保留。
2. **AIC-239**：删除 `r` 后保留 `import fc from 'fast-check'` 属性测试示例（外部依赖，离线实跑状态 EXT，与既有 zod 卡一致）。

### 顶层语法/运行时错误（3 张）
3. **AIC-241**（Playwright E2E）：顶层 `test(...)` 依赖测试运行器全局 → 包成 `export function goodsCheckoutE2E({ test, expect })`，由调用方注入测试依赖；用例内的语义定位与轮询断言保留。
4. **AIC-252**（多模型辩论编排）：顶层 `await` + 顶层 `return` 无法以 cjs 执行 → 包成 `async function debateRound({ draft, critique, judge })`，两轮互评后裁决逻辑保留。
5. **AIC-270**（上下文适配）：顶层直接使用未定义的 `sections(...)` / `toXML` / `toMarkdown` → 定义中立 `sections` 对象与真实可运行的 `toXML`/`toMarkdown` 渲染函数，分别输出 XML 与 Markdown，演示「中立结构 + 渲染层适配」。

### 函数内真实逻辑错误（4 张）
6. **AIC-248**（多模型结果校验）：`passGate: await gate(a) && await gate(b === a || gate(b))` 中 `b === a` 恒假且把 `gate(b)` 的结果再喂给 `gate`（第三次调用参数成布尔值）；改为 `(await gate(a)) && (await gate(b))`。
7. **AIC-254**（风险分级）：`pr.lines > 500 ? 3 : pr.lines > 100 ? 1 : 0 + (touchesCore ? 4 : 0) + ...` 因运算符优先级，只有 `else 0` 分支才累加其他因子，大 PR（>500 行）得分恒为 3（low），核心目录/依赖变更全部丢失；给行数档位加括号后再相加。
8. **AIC-256**（防绕过）：`prFreq(user) > 10 / day` 引用未定义的 `day`，调用即 `ReferenceError`，且 `user`/`avgLines` 不在箭头函数作用域；改为第二参数 `{ user, avgLines }` 并去掉 `/ day`（`prFreq` 视为按天频次）。
9. **AIC-244**（回归用例沉淀）：`bug` 入参类型只声明了 report/fixDiff/steps，函数内却引用 `${bug.id}` 做用例命名 → 类型补 `id: string`。

## 存疑/不改

- AIC-258 `pipeline` 中 `det.length` 与 `det.warns` 混用（`runDetectors` 返回结构未定义），AIC-260 发布建议里 `risks.length` 非空即 `go-with-risk`（未再区分 flaky/兼容性阻塞），二者属示意伪代码，未改变语义，记录不改。
- 其余 30+ 张为策略对象/流程框架示意（大量外部函数如 `llm`/`bench`/`runTest` 仅在函数体内引用），删 `r` 后均可加载执行，示意自洽。

## 一致性自检

- 仅替换对应代码围栏内内容，未改答案文字/front-matter。
- 实跑验证：45 张 / 45 块 → OK 44 + EXT 1。
