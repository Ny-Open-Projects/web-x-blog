# fA002 精读报告（评测 / 成本 / 安全 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA002.txt`（45 张）
- 实跑初态：ERR 7、EXT 4、OK 33、SYNTAX 1

## 修复（2 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-1082 | 顶层 `await` 两处 + 顶层 `return` → `ts` 块 SYNTAX（TLA 不支持 cjs） | 包进 `async function runParallelTools()`，逻辑不变（无依赖并行、依赖项下一轮） |
| AGT-1058 | `ts` 块里放的是 YAML 风格 CI 配置（`on: pull_request: ...` / `steps: [ checkout, evals.run(...) ]`），被 esbuild 当 JS 标签语句解析，执行到 `checkout` 抛 `ReferenceError` | 改写为合法 TS 配置对象 `ciConfig`，保留 `on.pull_request.paths` 与三步 `steps` 语义 |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA002a.js`（2 段 / 9 条）：修前 **通过 2、失败 6**；回写后 **9/9 通过**（其中两条断言因注释/缩进写死先做了修正）。
- 修后实跑：`OK 2`（`fA002-verify`）。
- 其余 43 张未改：ERR 6 张为示意性外部上下文 `sse`(AGT-1079)、`loadSample`(AGT-1059)、`reconcile`(AGT-1083)、`forecastCurve`(AGT-1084)、`provider`(AGT-1086)、`monitor`(AGT-1091)；EXT 4 张为 zod（AGT-105/107/108/110）；余下 OK。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-1051 | `verdict: informative / sents.length < 0.4` 未防 `sents.length === 0`（空答案得 NaN → 判 ok）；上方 `density` 有 `|| 1`，verdict 无。边界瑕疵，未改 |
| AGT-1043 | 入参 `toolSlots` 未使用；`modelTpm` 直接乘 4000 粗略估算，示意性质 |
| AGT-1084 | `predict: forecastCurve('15m')` 与 `forecast.peak` 变量命名不一致，属示意配置 |
| AGT-1078 | `registry[task.vendor ?? pickVendor(task)]` 与 registry 键 `primary/backup` 语义不完全对齐，示意代码未改 |
