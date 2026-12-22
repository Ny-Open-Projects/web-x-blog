# fA011 精读报告（评测体系：漂移/多评委/多模态评测 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA011.txt`（45 张，45 个代码块）
- 实跑初态：ERR 1、SYNTAX 4、OK 40

## 修复（8 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-629 | `return { drift: b.score - a.score, note: drift > 2 ? ... }`：对象字面量里 `note` 引用的 `drift` 未声明，调用即 `ReferenceError` | 先 `const drift = b.score - a.score`，再返回 `{ drift, note: drift > 2 ? ... }` |
| AGT-635 | 边界④「空树与单 span 正常」不成立：`summary()` 直接 `pathDur(this.roots[0])`，空树时 `duration(undefined)` 抛 TypeError；`criticalPath()` 空树返回 `[undefined]` | `criticalPath` 加 `if (!node) return []`；`pathDur` 未知节点返回 0；`summary().totalMs` 改为 `this.roots.length ? pathDur(roots[0]) : 0` |
| AGT-655 | 参数名用保留字 `case`（`judgedByPanel(case, rubric)`），esbuild/JS 均为 `SyntaxError: Expected identifier but found "case"`，整块不可运行 | 参数改 `item`，仲裁/校准集记录同步（`{ case: item, scores, arb }` 保留字段名 `case`） |
| AGT-661 | `validateByBacktranslate(case)` 同样撞保留字 `case`，整卡 SyntaxError | 改 `function validateByBacktranslate(item)` 并替换函数体内引用 |
| AGT-665 | `sim = maxSim(...)` 返回数值，紧接 `sim.asset` 恒为 `undefined`：疑泄漏记录丢失命中的运行时资产，无法定位替换对象 | 逐资产比较记录 `best = { sim, asset: a.id ?? a.text }`，命中阈值后写入 `asset: best.asset` |
| AGT-667 | `renderScore` 的 `hint` 读未声明变量 `ciWidth`，每次渲染都 `ReferenceError`；且 Wilson 区间被重复计算三次 | 先算 `ciA`/`ciB`，由 `Math.max(ciA[1]-ciA[0], ciB[1]-ciB[0])` 得 `ciWidth`，复用同一组区间做 `noOverlap` |
| AGT-670 | `annotateTask(case, annotators)` 参数撞保留字 `case`，SyntaxError；`case` 字段名本身在对象字面量里合法 | 参数改 `item`，`blindVersion(item)`、`prefill: item.judgeScore`、`arbitrate(item, x, y)` 同步 |
| AGT-714 | ① `hallucination: (case) => ...` 撞保留字，SyntaxError；② `evalMultimodal` 一律 `checker(c.golden, run[c.id])`，而幻觉陷阱判据需要整条 case（`trap`/`absent`），传 `golden` 会恒为 false | 改 `(item) => item.trap && ...`；`evalMultimodal` 对 `kind === 'hallucination'` 传整条 `c`，其余仍传 `(golden, out)` |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA011a.js`（8 段 / 32 条）：修前 **通过 2、失败 16**（含 4 个 SyntaxError 与 3 个 ReferenceError/TypeError）；回写后 **32/32 通过**。
- 行为验证：漂移 0.5/4 对应两种 note；空树 `summary` 全 0 且关键路径 `[]`，并行子 span 取更长分支、总耗时 200ms、成本 0.01 可加；多评委分歧 3/8 走仲裁并入校准集、4/5 取均值；多语言原生用例与回译通过；leakScan 命中时 `asset='a1'`；宽区间提示补样本、窄区间判 A 显著；标注任务发两条盲版 payload 并提交；幻觉陷阱命中 `score=true`、未命中 `false`。
- 修后实跑：`OK 8`（`fA011-verify`，8 张卡 8 个代码块）。

## 其余 37 张未改

- ERR 1 张：AGT-653（`dataset` 外部评测集引用，示意对象）。
- 其余代码卡（AGT-621/624/627/628/632/633/651/654/656/658/659/660/666/668/669/671/673~677/679/681/682/702~710/713/715/716）示意自洽，未改。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-624 | `items.filter(has(items))` 把 `has(items)` 的结果当谓词传入，按字面更像 `items.filter(has)`（取决于 `has` 是否为工厂函数） |
| AGT-627 | 超额降采样只打 `span.tags['sampled'] = true` 标签，未真正丢弃/采样，实际应在 `store.write` 前判定 |
| AGT-658 | `runTier('smoke')` 未 `await` 就取 `runs.passRate`，若 `runTier` 为异步则门禁恒不触发；`onPullRequest` 也未声明 async |
| AGT-666 | `relabel(1 - passRate, { hard: 0.3, mid: 0.7 })` 与注释「<30%通过=hard」方向需核对：通过率 30% 时 `1-passRate=0.7` |
| AGT-660 | `securityGate` 对非攻击用例也计入 `run.length`，`blockRate` 会被稀释（若 run 只含攻击用例则可成立） |
