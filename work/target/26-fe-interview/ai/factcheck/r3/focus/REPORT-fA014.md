# fA014 精读报告（AI 工程融合 + RAG 生产 + 多 Agent 评测体系 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA014.txt`（45 张，45 个代码块）
- 实跑初态：ERR 12、SYNTAX 3、EXT 1、OK 29
- 说明：本组集中出现三类系统性问题——① TS 卡片顶层 `await`（cjs 脚本环境直接失败）；② 顶层调用未定义的外部对象/断言库（`sizeBudget`/`prodTools`/`expect`/`plan` 等）；③ 显式语法错误（`function拒答Report` 粘连、named args `w(0.4, target: 0.85)`、非 async 函数内 `await`、顶层 `return`）。

## 修复（16 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-868 | `return { ..., decision: await human.pick(selfChecked), record: writeADR(decision) }`：对象字面量里 `record` 引用的 `decision` 并未声明（`decision:` 只是属性名），调用即 `ReferenceError` | 先 `const decision = await human.pick(selfChecked)` 再返回 `{ options: selfChecked, decision, record: writeADR(decision) }` |
| AGT-871 | 顶层直接 `sizeBudget.onExceed(async (report) => {...})`，`sizeBudget` 未定义，加载即 `ReferenceError` | 收进 `attachBudgetGate(sizeBudget, reportHandler)`，回调内写回归因结果后交给 `reportHandler` |
| AGT-878 | 使用 zod（`z.object` 等）却未导入，加载即 `ReferenceError: z is not defined` | 顶部加 `import { z } from 'zod'`；加载结果由 ERR 转为 EXT（外部依赖示意，与其它 zod 卡口径一致） |
| AGT-883 | 顶层 `export const mock = mswFromSchema(schema, {...})` 引用未定义的 builder 与 `schema` | 改为 `export function createMock(schema) { return mswFromSchema(schema, { data: aiRealisticData(schema) }); }` |
| AGT-913 | 顶层 `const set: EvalCase[] = await buildFromTickets(...)`（TLA + `buildFromTickets` 顶层未定义） | 收进 `async function buildEvalSet(ticketsDb) { const set: EvalCase[] = await buildFromTickets({...}); return set; }` |
| AGT-914 | 非 async 的 `function triage` 内使用 `await`（SYNTAX）；且归因判据 `hits.some(evidence)` 会把"证据排第一、生成丢信息"也判成 `rank_miss` | 改 `async function triage`；用 `hits.findIndex` 求证据名次：名次 >0 → `rank_miss`；<0 → `retrieval_miss`；=0 且 `answerSim < 0.6` → `gen_miss`；否则 `knowledge_gap` |
| AGT-918 | 顶层 `for (const cfg of grid) { ... await ... }`（TLA + `rebuildIndex` 顶层未定义） | 收进 `async function tuneGrid(evalSet)`，内部声明 `results` 并 `return results`（保留 `console.table` 与 3×3 网格） |
| AGT-933 | 顶层 `plan.steps.forEach(...)` 中 `plan` 未定义，加载即 `ReferenceError` | 收进 `function allocateBudgets(plan, total)`，按 `s.weight` 分配 `new Budget(total * s.weight)` |
| AGT-936 | 使用 zod 未导入，`ReferenceError: z is not defined` | 顶部加 `import { z } from 'zod'`（转 EXT） |
| AGT-945 | 顶层 `loadCases` 未定义 + 顶层 `await` | 收进 `async function runRegression(agent)`，内部 `await loadCases('regressions/')` 并逐条跑 `assert`/`assertSeq`；`track` 留顶层 |
| AGT-946 | 顶层 `if (nextAgent.minTrustRequired > msg.trust) { return sanitize(msg); }` 在模块顶层 `return`（`SyntaxError: Illegal return statement`）；且判断用的是过滤前的 `msg.trust` | 收进 `function passTo(nextAgent, msg, inputs)`：先 `propagate` 降级信任，再拿降级后的 `out.trust` 与门槛比较，不满足则 `sanitize(out)` |
| AGT-951 | `w(0.4, target: 0.85)` 伪 TS 命名参数，`SyntaxError: Expected ")" but found ":"`；且 `w` 未定义 | 新增 `function w(weight, opt)` 返回 `{ w: weight, ...opt }`；三处权重调用改为对象入参 `w(0.4, { target: 0.85 })` 等，`SCORECARD.*.w` 与 `composite` 公式保持不变 |
| AGT-954 | 顶层 `const report = await runEval([...])`（TLA + `runEval` 顶层未定义） | 收进 `async function evalRegression()` 并 `return report` |
| AGT-956 | `function拒答Report(results)`——`function` 与中文函数名粘连成一个标识符，`SyntaxError: Expected ";" but found "{"` | 函数名改为 `rejectReport`，指标公式不变 |
| AGT-958 | 顶层 `expect(calls.map(...)).toEqual(...)` 在模块作用域引用测试框架 `expect` 与函数内 `calls`，加载即 `ReferenceError` | 收进 `function assertCallSeq(calls) { expect(calls.map(c => c.name)).toEqual(['search', 'read']); }`（保留 expect 作为测试框架接口） |
| AGT-967 | 顶层 `const tools = ENV === 'shadow' ? mockTools(...) : prodTools` 引用未定义的 `prodTools` | 收进 `function buildEvalEnv(prodTools)`，返回 `{ ENV, routedIndex, tools }`，保留 `metrics.tag({ env: ENV })` |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA014a.js`（16 段 / 55 条）：修前 **通过 2、失败 32**（含 3 个 SyntaxError、5 个 esbuild TLA 失败、8 个 ReferenceError 与 `decision` 未声明）；回写后 **55/55 通过**。
- 行为验证：`designAPI` 定案结果与 ADR 记录同一对象；`attachBudgetGate` 注册的回调把归因写回 report；`createMock` 产出 `{ handlers: { data: { sample: true } } }`；`buildEvalSet` 以 90 天 + 0.4/0.25/0.2/0.15 分层出题；`triage` 五分支（无命中/召回但没排第一/排第一但生成丢信息/正常/候选里没证据）全部命中；`tuneGrid` 9 组网格按 acc 降序且 600+top5 最优、重建索引 9 次；`allocateBudgets` 按权重分配 500/300/200，`spend` 扣减并记录 token 成本、超额抛 `BudgetExceeded` 不扣减；`runRegression` 逐条跑结果与调用序列断言；`propagate` 信任取最小值，`passTo` 对高于门槛的下游走 `sanitize`；`SCORECARD` 权重 0.4/0.3/0.15/0.15，`composite` 超限扣分 0.1/0.05；`evalRegression` 回归集 `required`、增量集 `reportOnly`；`rejectReport` 三指标可算；`makeMockTool` canned 耗尽回落 500 并记录调用；`buildEvalEnv` 在 shadow/prod 下分别返回 mock/真实工具与影子/生产索引并打点 env 标签。
- 修后实跑：`OK 14 + EXT 2`（`fA014-verify`，16 张卡 16 个代码块；EXT 为 AGT-878/936 的 zod 外部依赖）。

## 其余 29 张未改

- EXT 1 张：AGT-876（`import 'server-only'` 外部包，离线不可用，示意）。
- 其余代码卡（AGT-869/870/872/874/875/879/880/882/884/903~905/907/909/919/921/924/929/940/948/949/952/953/957/959/963/965/966 等）示意自洽，未改。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-869 | `length: keys.filter(k => len(out[k]) > len(keys[k]) * EXPANSION[lang])`：`keys` 是 key 数组，`keys[k]` 以字符串为下标取不到源文案，源长度口径需明确（若 keys 为 {key: 文案} 则 `filter` 又变成遍历对象下标） |
| AGT-933 | 正文说任一级超限「总结当前进展并收尾」而非硬截断，但 `Budget.spend` 直接抛 `BudgetExceeded`，收尾逻辑由编排器 catch 承接（卡内未展示）；`allocateBudgets` 假设权重和为 1 |
| AGT-929 | `withLock` 只用 TTL，到期后锁可被他人获取；正文提到的「心跳续期」未在示例中体现，长任务可能被提前抢占 |
| AGT-904 | `renderCitations` 把 `c.doc` 直接拼进 `data-doc` 属性，未做 HTML 转义，文档名含引号会破坏标签（XSS 面） |
| AGT-952 | `judgePair` 把 `ab.winner === ba.winner` 作为双向一致；若裁判返回的是位置标签（first/second）而非固定 a/b 标签，交换顺序后应做位置映射再比较，卡内未说明 winner 语义 |
| AGT-953 | `shadow` 对 `candAgent.run(clone(realReq))` 无超时/异常兜底，候选版失败会拖慢或打断生产请求（虽不返回用户结果） |
| AGT-940 | 示例 `def.states.plan.on` 恒返回 `'plan'`（若 `ctx.plan` 不变）会靠 `max: 3` 兜底抛错，属预期；但 `review -> execute` 驳回回环与 `execute.max: 5` 的组合会重置计数吗——`counters` 是累计的，回环总次数受 `execute.max` 约束，需在题解中说明 |
| AGT-948 | `verifier.check` 只判 `.ok`，正文强调「小模型看起来对的错误会漏过校验」，示例未体现高危/低置信兜底之外的二次校验，属示意留白 |
