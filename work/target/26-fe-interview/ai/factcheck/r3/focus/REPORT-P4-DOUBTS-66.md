# REPORT-P4-DOUBTS-66：P4 存疑逐条裁决 第六十六批（g143）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g143 共 **22 条**存疑（AGT-546、539、543/640、544、547、548、550、585、586、587、588、589、591/597、598、636、637、639、641、642、643、644、646），均位于 `22-Agent前端专题/02-Agent开发/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 8 张**（AGT-546、547、550、587、636、637、641、642）；**不改 14 条**（AGT-539、543/640、544、548、585、586、588、589、591/597、598、639、643、644、646 为示意简化/外部依赖/题面已明确口径，自洽）；**台账滞后 0 条**。
- 其中 P1-明确错误信号 1 条（AGT-642）：状态只由成功率决定，P95 延迟与参数错误率仅输出指标 → 修复为三指标均参与状态判定。
- 修复后局部 esbuild 校验（按 worker 铁律只跑 `scoped_check.js`，不跑全库）：`touched 8 blocks 8 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg143.mjs`，JS 块直接 AsyncFunction 注入 stub），覆盖 8 张改动卡，`ALL OK`。

## 2. 修复清单（8 张）

| 卡片 | 修复点 |
|---|---|
| AGT-546 | 需求「输入开始 300ms 后预热」与标题/评分点「防抖」及实现（停止输入 300ms 后触发）口径不一致 → 题面改为「输入停顿 300ms 后预热（防抖）」，实现保持防抖不变 |
| AGT-547 | 标题与标题行均写「视口窗口渲染」，但需求与评分点未要求、代码未实现 → 从 frontmatter title 与正文标题行去掉「视口窗口渲染」，标题与实现/评分点对齐 |
| AGT-550 | 负反馈判定只认 `feedbackTags` 与 `signals.dislike`，`regen`（重新生成）未计入负反馈导致采样漏报 → `negative` 增加 `!!signals.regen`，负反馈轮 100% 上报 |
| AGT-587 | 需求②「展开列表只含未完成或耗时 > slowMs 的项」与评分点「未完成 + 失败 + 慢任务」及实现（失败项始终展开）不一致 → 需求改为「未完成、失败或耗时 > slowMs」 |
| AGT-636 | `costOf` 对非 llm/api span 只把 `gross` 归零，`saved` 仍透传，非计量 span 的 `cost.saved` 会进入报表并把 `net` 拉负 → 非 llm/api 返回 `{ gross: 0, saved: 0 }` |
| AGT-637 | 基线坏率为 0 时只要有任一坏样本（哪怕 0.5%）就判劣化，且 `burn` 返回固定 2 不随 `thresh` 变化；`window.n` 缺失时 `undefined < minN` 为 false 绕过样本量保护 → 新增 `minDelta = 0.01`，绝对增量达到 `minDelta` 才返回 `thresh`；样本量取 `window.n ?? window.samples?.length ?? 0` |
| AGT-641 | `redact` 的 `seen` 只增不删，同一对象被多处引用（DAG 共享引用）会被误标 `[Circular]` → 递归返回前 `seen.delete(data)`，仅标记当前路径，真循环仍标 `[Circular]` |
| AGT-642 | **P1**：`health` 状态只由成功率决定，P95 延迟与参数错误率仅作指标输出 → 构造参数新增 `p95Ms = 5000`、`argErrLimit = 0.2`；P95 超阈值（`slow`）或参数错误率超阈值（`arg_error`，单独标原因不混入依赖成功率）至少降为 `degraded`，返回补 `reasons`；成功率 <0.98/<0.9 仍分别判 degraded/down |

## 3. 不改 / 台账滞后（14 条）

| 卡片 | 裁决 |
|---|---|
| AGT-539 | `@` 加倍转义（`escapeMarker`/`unescapeMarker`）为可逆方案，题面只要求「转义正文中的伪标记」未规定转义形式；示意自洽，不改 |
| AGT-543 / AGT-640 | 分享快照的 HMAC 与 trace 用户哈希属服务端/Web Crypto 能力，卡片已注明密钥环境注入、浏览器端在服务端做，属可实跑示意，不改 |
| AGT-544 | 实现为「失败先降级源码展示、手动重试 ≤2 次」，与需求「失败降级为源码展示并支持手动重试（最多 2 次）」一致，不改 |
| AGT-548 | 规则法字段意图解析 + 相对日期归一化（`M月D日` 按当年、本周已过返回过去日期）与需求/评分点一致，示意自洽，不改 |
| AGT-585 | 「3 次锁 failed」按失败 3 次（含首次）即最多重试 2 次实现，与评分点「3 次锁 failed」一致，不改 |
| AGT-586 | destructive 不配超时一直等人工、配了超时按 `reject`，与边界要求①「destructive 不超时一直等」一致，不改 |
| AGT-588 | 签名行沿用 function/class/def/const/let/var，括号配平为近似算法不解析模板字符串 `${}`，属手写题示意简化，不改 |
| AGT-589 | 需求①明确「参数相似用稳定序列化（键排序）比较」，实现与题面一致，无数值容差属题面口径，不改 |
| AGT-591 / AGT-597 | seq 按会话（流）单调递增，题面未要求按轮次重置；协议若按轮重置需带 turnId 属扩展约定，不改 |
| AGT-598 | `V1_PASSTHROUGH`（`message.start`/`message.done`/`error`）为两版共有生命周期事件透传，其余未知 v2 事件返回 null，与边界要求④一致，不改 |
| AGT-639 | `RULES` 默认空规则库、`embed` 由调用方注入为接口约定，题面要求「规则库直接归因」「嵌入相似度聚类」均已实现，不改 |
| AGT-643 | `savedUsd` 按命中记录求和与需求③「savedUsd 求和」一致，不扣误命中属题面口径，不改 |
| AGT-644 | 判定式与 ctrl 固定值比较是题面②明示口径；成本/延迟均值型指标缺 `se`/`sd` 时返回 `pending` 不下结论，属保守边界处理，不改 |
| AGT-646 | 卡方临界值 3.84（df=1, p=0.05）为显著性的标准取法，题面未指定更严 p 值；偏离度 >2% 与显著性双判据均已实现，不改 |

## 4. 验证

- 局部 esbuild 校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g143.txt` → `touched 8 blocks 8 fails 0`（touched 文件 8 个：AGT-546、547、550、587、636、637、641、642）。
- 从卡片实抽代码执行冒烟（`/tmp/tg143.mjs`）：
  - AGT-546：预热只触发一次、耗时埋点、5 分钟回收定时器、`sendFirst` 复用预建会话并标记 used、`attachPrewarm` 防抖 300ms 与解绑、预热全失败时 `allSettled` 不抛且直发降级。
  - AGT-547：二级标题分块/无标题整篇一块、重复标题锚点唯一、`filter('code')`/`conclusion`/`all` 保持块对象引用。
  - AGT-550：正常轮采样未命中不上报；`feedbackTags`/`errCode`/`regen`/`dislike`/`aborted` 均 100% 上报；ttft 封顶 60000、tps 封顶 1000；sendBeacon 带 JSON Blob；navigator 不可用时回落 keepalive fetch。
  - AGT-587：快照计数与文本（完成/失败/进行中/已取消）、展开只含 running/error/慢任务、重复 settle 幂等、全终态含失败触发一次 `onComplete`、`cancelAll` 单个取消失败不影响其他且全部标 cancelled。
  - AGT-636：llm/api 计量、非 llm/api 的 gross/saved 双归零、快照单价 × tokens 现算、saved/net 计算、维度分组、无效维度抛 `BAD_DIM`、空集返回零报表。
  - AGT-637：样本不足与单指标返回 null、方向感知（升坏/降坏）、两指标联合告警与 burn 值、下钻只挑命中劣化信号样本且上限 20、基线坏率为 0 时低于 `minDelta` 不告警/达到才告警、缺失数据不判定、`n` 用 samples 长度兜底。
  - AGT-641：L1 白名单直存、L2 手机/邮箱/身份证/长数字脱敏且保留 JSON 结构、共享引用不误标 `[Circular]`、真循环标 `[Circular]`、L3 `put` 收到已脱敏载荷与 7 天 TTL、非法 level 抛 `BAD_LEVEL`。
  - AGT-642：首样本只建基线不回调、P95 超阈值降为 degraded 且 `reasons=['slow']`、参数错误率超阈值降为 degraded 且 `reasons=['arg_error']` 同时 `okRate` 不受影响、成功率 <0.9 判 down、状态不变不重复回调、schema 漂移独立触发、取消订阅生效。
- 结果：`ALL OK (8 cards: AGT-546, AGT-547, AGT-550, AGT-587, AGT-636, AGT-637, AGT-641, AGT-642)`。
- 本批只改上述 8 张卡与本报告；未执行任何 git 写操作，未跑全库扫描。
