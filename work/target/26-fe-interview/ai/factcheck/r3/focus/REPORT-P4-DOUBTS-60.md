# REPORT-P4-DOUBTS-60：P4 存疑逐条裁决 并行批 g137（前端1）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g137 共 **11 条**存疑，展开为 **13 张卡**（AGT-064、079、082、084、090、094、097、101、1020、1033、1036、1046、104）；组内 45 张卡。
- 逐条读卡裁决：**修复 13 张**（全部），无「不改」项。其中 AGT-084 为「实测」错误信号，AGT-1020 为「实测」口径缺陷。
- 局部语法校验（仅本批 touched 文件）：`touched 13 blocks 13 fails 0`（顺带补齐 `scoped_check.js` 对 `typescript` 围栏的 loader 映射，避免 TS 块被跳过）；全库复扫由主会话统一提交前执行。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg137.mjs`，TS/TSX/JSX 经 esbuild transform），覆盖 13 张改动卡，`ALL OK`。

## 2. 修复清单（13 张）

| 卡片 | 修复点 |
|---|---|
| AGT-064 | 收敛条件三选一中的「两轮产出差异极小」未实现；末轮注释声称「标记低置信」但只返回字符串 → 新增归一化编辑距离 `similarity`，修订后与上一轮相似度 ≥0.99 即收敛；修正末轮注释不伪造标记字段 |
| AGT-079 | 不支持工具的模型直接传 `{}` 把 `temperature/max_tokens` 等通用参数一并丢弃；不接受起始模型 → `stripUnsupported` 仅剥离 `tools/tool_choice/response_format`；支持从 `opts.model` 指定起始模型并重排降级链，`degraded` 相对起始模型判定 |
| AGT-082 | 轮询终态缺 `cancelled` 会死循环；failed/expired 时 `output_file_id` 为空仍下载 → 终态集合补 `cancelled`，非 completed 或 `output_file_id` 缺失直接返回 `[]` 交业务补偿 |
| AGT-084 | `JSON.parse(extractJson(modelOutput))` 无 try/catch，非法 JSON 直接抛错违背答文「降级为文本卡片」 → 包 try/catch，解析失败返回 `<FallbackText text={modelOutput} />` |
| AGT-090 | `new URL(href, location.origin)` 遇畸形 URL 抛 TypeError 中断整页净化（allowlist 实际已含 thead/tr/td，台账该项滞后） → try/catch 捕获并移除该节点；相对路径/锚点继续按同源放行 |
| AGT-094 | 答句称「问题只存哈希用于聚类」，代码实际按 reason/answer 的 embedding 聚类 → 答文改为「问题明文不落库（只存 md5），聚类用 reason/answer embedding，可聚相似问法」 |
| AGT-097 | `routeModel` 返回值被丢弃；网关重新生成 traceId 覆盖入站 `x-trace-id`，与「traceId 透传全链路」矛盾 → `x-trace-id` 用 `\|\|=` 透传；路由结果 `{ model: route.model }` 传入 `completeWithFallback`（与 AGT-079 联动），日志补 `route` 字段 |
| AGT-101 | `PRICE` 未声明（沿用 AGT-080 导致 ReferenceError）；「小模型承接 70% → -55%」无单价假设 → 声明示意单价 `PRICE`，补「小模型单价约为主模型 1/15」推导并把节省改为约 -65% |
| AGT-1020 | 「单轮 level3 直接 1.0」仅判断 `lv.at(-1) === 3`，前面轮出现 level3 时漏判 → 改为 `lv.includes(3)`，任意用户轮出现 level3 即致命 |
| AGT-1033 | 同一文档重复入库 `refCount.incr` 可能重复计数，删除一次不归零致向量泄漏 → `refCount.hasDoc(h, doc.id)` 先验重，同文档重复入库直接跳过 |
| AGT-1036 | 题面签名带 `query` 参数但代码不接收；未截断父块直接返回 `p` 不带 score → 签名兼容 `query` 与 opts 两种调用；未截断父块也返回 `{ ...p, score: seen.get(pid) }` |
| AGT-1046 | 题面写 `drain(name)`，实现与评分点为 `drained(name)` → 增加 `drain` 别名方法指向 `drained` |
| AGT-104 | `https://eu.api.openai.com/v1` 非公开真实端点却写「欧盟区域端点」 → 改为明确的示意域名 `https://eu.llm-gateway.example/v1` 并注明按供应商区域部署文档替换 |

## 3. 验证与提交

- 局部语法校验：`touched 13 blocks 13 fails 0`（`scoped_check.js`）。
- 从卡片实抽代码执行冒烟（AGT-064 收敛与编辑距离；AGT-079 起始模型重排与参数剥离；AGT-082 cancelled/空结果防御；AGT-084 非法 JSON 降级；AGT-090 畸形 URL/脚本/外链 rel；AGT-094 答文口径；AGT-097 traceId 透传与路由消费；AGT-101 PRICE 与 -65% 推导；AGT-1020 早期 level3 致命；AGT-1033 同文档去重与引用计数删除；AGT-1036 query 签名与全父块带 score；AGT-1046 drain 别名；AGT-104 EU 示意端点与零留存清理）：`ALL OK (13 cards)`。
- 本批仅写卡片与本报告，**未执行 git 写操作**，由主会话统一复扫并串行提交。
