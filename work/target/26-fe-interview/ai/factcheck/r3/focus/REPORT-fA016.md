# fA016 精读报告（AI 结对开发工程化 · 提示词与流程）

- 范围：45 张（组内代码块 39 个；实跑初态 OK 31 / ERR 8）
- 修复：9 张；断言 `ai/scripts/fe26/tests/gfA016a.js` 修前打红、修后 21/21；实跑验证 `OK 9`

## 真实修复

### 一类：prompt 模板在顶层插值引用未定义变量（8 张，加载即 `ReferenceError`）
这些卡片的模板字符串直接写在模块顶层并用 `${requirement}`、`${moduleCode}` 等占位变量，代码块无法独立运行；统一收进接收变量的函数（模板内容与说明文字不变）：

1. **AIC-031** → `buildClarifyPrompts({ requirement, answers, chosenPlan })`，返回 `{ round1, round2 }`
2. **AIC-036** → `buildOnboardingPrompt(moduleCode)`
3. **AIC-039** → `buildCommitPrompt({ intent, diff })`（`validateCommit` 保留在顶层）
4. **AIC-047** → `buildTestReviewPrompt({ source, tests })`
5. **AIC-051** → `buildUnitTestPrompt(source)`
6. **AIC-054** → `buildFailurePrompt({ log, diffStat })`（`trimLog` 保留在顶层）
7. **AIC-065** → `buildBugfixTemplate({ repro, rootCause })`
8. **AIC-069** → `buildOptionsPrompt(requirement)`

### 二类：补全引擎竞态（1 张）
9. **AIC-023**（Tab 补全节流器）请求回调里用闭包变量 `ctrl` 检查 `ctrl.signal.aborted`，但下一轮请求会把 `ctrl` 覆盖成新控制器：晚到的旧请求读到的是新控制器的 `aborted=false`，仍会 `render` 过期补全结果。改为每轮请求绑本地 `const local = new AbortController(); ctrl = local`，检查 `!local.signal.aborted && !disposed`。断言用「abort 后仍 resolve 的旧请求」复现：修前会渲染 A、B 两次，修后只渲染最新 B。

## 存疑/不改

- AIC-022 的 `calcPayable` 只留注释占位（示意补全起点，无函数体）属有意留白。
- AIC-046/048/050/055/057/058/059/061/063/064/066/070 等示例自洽；AIC-041/053 的 yaml 为流水线示意；AIC-067/068 为目录树与权限表文本示意。
- AIC-043 `adoptionRate` 分母用全部意见数（含 nit），统计口径偏保守，属指标定义讨论点，未改。

## 一致性自检

- 仅替换对应代码围栏内容，未改答案文字/front-matter。
- 实跑验证：9/9 OK。
