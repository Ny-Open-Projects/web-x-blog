# fM001 监控可观测组精读报告（重点四领域首批）

- 时间：2026-12-22 19:08
- 组：fM001（45 张，全部为监控/可观测主题）
- 口径：**面向大厂录取，笔试题 + 面试题双题型覆盖**
- 流水线：block_runner → 逐张精读 → 修卡 → splice → 断言 → 基线打红 → 实跑复验

## 一、实跑分布

- 修前：ERR 5、EXT 4、OK(shim) 3、OK 28、SYNTAX 1
- 修后：SYNTAX 0（NODE-291 修复）；ERR 5 全是缺桩示意（TDigest/board/createShipper/propagation/pino），EXT 4 是离线外部依赖（web-vitals/prom-client ×2/fetch）
- 代码块 41 个（45 张中 4 张无 JS 块，属 YAML/纯答案）

## 二、需修（3 张真错）

| # | 卡片 | 类别 | 问题与改法 |
|---|---|---|---|
| 1 | SCN-716 | 变量名不一致（真错） | 函数签名 `incidentNarrative(sloBreach)`，函数体 5 处用 `breach`，运行时必 ReferenceError。统一为 `breach`。 |
| 2 | NODE-291 | 语法错 | `app.use((ctx, next) => { await next(); })` 非 async 里 await → SYNTAX。箭头函数加 `async`。 |
| 3 | SCN-686 | 逻辑错（单位换算） | `fps = frames * 2` 在"5s 窗口"下，60fps 的 300 帧算出 600fps，直方图全落最高桶。改 `frames / 5`。 |

## 三、存疑（未改）

- SCN-703 `errorBudget` 注释单位"ms·时间"表述含糊，实为 ms；不影响代码，未动。
- SCN-899 `firing` 用 `let` 但从不重赋值（可用 const）；非缺陷。
- 多张卡有未定义外部变量（traceId、board、TDigest 等），属示意片段缺桩，与前 212 组口径一致，不改。
- 问答题的追问钩子、评分点均与代码一致，无发现错误。

## 四、验证

- 断言 `gfM001a.js` 9 条全过（连跑一遍），3 段分别覆盖 3 张改动卡。
- 修前基线：3 张改动卡逐张在新断言上打红（before 备份核对 3/3 False = 打红）。
- 实跑复验：SCN-716/686 转 OK，NODE-291 从 SYNTAX 转 EXT（离线依赖 @opentelemetry，属正常）。
- 代码块以外内容未改：splice 只替换围栏内内容。

## 五、题型覆盖（大厂口径）

- 本组面试题 / 笔试题混合：埋点、错误监控、SLA 体系、告警值班、trace 打通、RUM 等均有面试论述 + 手写题（SLA 达成度、漏斗告警、CrUX 巡检、traceId 注入）。
- 监控大类全库：面试题 228 / 笔试题 215，双题型齐全。

## 六、产物

- 新代码 `ai/backups/fe26/new/gfM001/`；修前备份 `ai/backups/fe26/before/gfM001/`
- 断言 `ai/scripts/fe26/tests/gfM001a.js`
- 精读包 `ai/backups/fe26/run/fM001.packet.md`
- 报告本文件

## 七、剩余

- 监控类还有 fM002、fM003 两组（63 张）待精读；低代码 fL001、文档 fD001、Agent fA001~fA027 共 29 组待精读。
