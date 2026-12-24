# REPORT-P4-DOUBTS-76：P4 存疑逐条裁决 第七十六批（g153）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g153 共 **17 条**存疑（NODE-790、788、789、791、796、797、798、801 题面、801 P1、814、816、822、824、830、835、838、题面），均位于 `23-NodeJS专题/07-笔试手写题/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 14 张**（NODE-790、788、789、791、796、797、798、801、814、816、822、824、830、838）；**不改 2 条**（NODE-835 白名单 UA 可伪造已在注释标明、属题面口径；「题面」条为跨卡悬空引用 508 处/167 处，留待全库链接终验）；**台账滞后 0 条**。
- 其中 P1-明确错误信号 1 条（NODE-801）：5xx 错误把 `err.details` 原样放进 `AppError` 的 `detail` 字段，可能外泄 INTERNAL/UNKNOWN/DATA_LOSS 内部细节 → 移除 `detail` 字段，仅保留通用文案与错误码，4xx 仍可用 details 作为提示文案。
- 修复后局部 esbuild 校验（只跑 `scoped_check.js`）：`touched 14 blocks 14 fails 0`。
- 冒烟验证从卡片实抽代码块执行（`/tmp/tg153.mjs`，JS 块 AsyncFunction 注入 stub），覆盖 14 张改动卡，`ALL OK`。

## 2. 修复清单（14 张）

| 卡片 | 修复点 |
|---|---|
| NODE-790 | 边界②「大屏数据缓存（30s）」无实现 → 增加 `dashboardCache`（按实例列表为 key、TTL 30s），命中直接返回缓存，未命中聚合后写缓存 |
| NODE-788 | 「校验失败不计限流」用限流前只判定预检实现，存在校验规则可被无限探测的副作用且题面未提 → 需求补注该代价与「可另加粗粒度 IP 限流兜底」 |
| NODE-789 | 评分点写「下游版本路由联动（NODE-776）」易误读为本卡需实现 → 改为「本卡负责把标记透传下去，按标记路由实例见 NODE-776」 |
| NODE-791 | 续签只鉴权无次数/频率限制，可拿旧 URL 无限续 → 新增 `allowRenew` 限频（同一 key 5 分钟内最多 5 次），超限返回 429 `RENEW_TOO_FREQUENT` |
| NODE-796 | 半批中断续导从上一批开头重发（依赖下游 upsert 幂等）题面未规定 → 边界①补注「游标按整批推进，半批中断重发该批，不漏行」 |
| NODE-797 | 总超时后后台 heap dump/CPU profile 仍在跑且无取消接口 → 代码补注释说明两项自带超时（30s / 10s 采样）会自行结束，总超时仅停止等待 |
| NODE-798 | 边界②写「动态基线（OPS-304）」但代码对照的是 stable 同期滑动均值 → 边界改为「对照 stable 版本同期滑动均值（不是同时段历史基线；同时段动态基线见 NODE-790 / OPS-304）」 |
| NODE-801 | ① P1：`AppError` 携带 `detail: err.details`，5xx 上游 details 仍可能外泄 → 删除 `detail` 字段，5xx 只回通用文案；② 边界② streaming gRPC 的 REST 降级无实现 → 新增 `streamToSse(route, req, res)`（服务端流 → SSE，错误走 `event: error`，5xx 同样通用文案，客户端断开取消上游流） |
| NODE-814 | 边界②「误报率统计」无实现 → 新增 `WAF_STATS`/`wafStat`/`reportFalsePositive`/`wafStats`，命中/拦截/试用期放行计数，误报率 = 人工误报 / 试用期放行 |
| NODE-816 | 边界① fingerprint 键不含影响响应的请求头 → 选项新增 `vary`，支持 `req.vary`/`req.route.vary`/中间件选项声明 Vary 头并纳入 key（如 accept-language），不同 Vary 头不合并 |
| NODE-822 | 需求④「全局一致性校验」无实现 → 新增 `verifyQuotaConsistency(downstreams, globalLimit)`：配额总和 ≤ 全局上限且单下游配额合法，返回超限/非法清单 |
| NODE-824 | 边界③「图变更检测（依赖变化即审计）」无实现 → 新增 `diffDepsGraph(prev, next)` 输出 added/removed 边，有变化即写审计 |
| NODE-830 | 边界③「降级恢复的联动（恢复通知）」无实现 → 前端拦截器记录当前降级集合，对比本次响应得出恢复字段，执行恢复 UI 动作并上报 `CLIENT_DEGRADED_RECOVERED` |
| NODE-838 | `search_after` 排序键 `_score`+`ts` 不唯一会漏/重 → `SORTABLE` 加 `id`，排序末尾补 `{ id: 'asc' }` 兜底（用户排序已含 id 则不重复），边界②补注 |

## 3. 不改 / 台账滞后（2 条）

| 卡片 | 裁决 |
|---|---|
| NODE-835 | 合法爬虫白名单按 UA 匹配可被伪造，代码注释已明确「UA 可伪造，严格些要反查 IP」，属题面已声明口径，不改 |
| 题面（未改） | 跨卡引用 508 处、悬空 167 处（OPS-216、SLA-708 等编号）、含破折号 45 张，属跨目录批量链接清理，留待全库链接终验，本批不改 |

## 4. 验证

- 局部 esbuild 校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g153.txt` → `touched 14 blocks 14 fails 0`。
- 从卡片实抽代码执行冒烟（`/tmp/tg153.mjs`）：
  - NODE-790：多源聚合、下钻链接、基线对比、30s 缓存命中返回同一对象且不再打指标源、不同实例列表独立缓存。
  - NODE-788：中间件链顺序（幂等→限流→校验→handler）与三维度限流、校验不过跳过限流、校验通过才限流。
  - NODE-789：网关重写不信任客户端、ALS 注入、出站透传、链断哨兵告警与正常不告警、MQ outbox 携带、定时任务标记固化与恢复。
  - NODE-791：签名 URL 生成/校验/过期/重放/用户不匹配，续签鉴权 + 同 key 5 次限频 429、不同 key 独立。
  - NODE-796：双键游标推进、分批 sleep、断开存上一批游标且不清断点、背压 drain 与已销毁返回 false。
  - NODE-797：摘流执行与恢复流量、四件套收集、单项失败兜底、上传失败 500 且恢复流量。
  - NODE-798：样本不足不判定、三项劣化建议回滚、绝对下限内不判劣化、回滚后恢复检测。
  - NODE-801：成功映射、5xx 通用文案且错误对象不含 details、4xx details 作为提示、未知 code 500、SSE 数据/结束/错误事件与断开取消上游流。
  - NODE-814：block 抛 403、captcha 下发挑战、试用期只 log、误报计数与误报率。
  - NODE-816：非 GET 直过、同请求合并、Vary 头/用户不同不合并、首响应克隆分发（逐跳头过滤）、等待者超时 504。
  - NODE-822：全局一致性校验（总和/非法项）、协商成功生效+审计+TTL 回收、失败升级人工、定时器触发协商。
  - NODE-824：级联预警传播与影响预测、单点依赖、健康分、图变更 added/removed 审计、无变更不审计。
  - NODE-830：降级协议 header+body、UI 语义映射、部分恢复/全部恢复动作与恢复通知、无降级不上报降级率。
  - NODE-838：默认排序补唯一 id、自定义排序补 id/已有 id 不重复、非白名单排序回落、过滤白名单、search_after 透传。
- 结果：`ALL OK (14 cards: NODE-790, NODE-788, NODE-789, NODE-791, NODE-796, NODE-797, NODE-798, NODE-801, NODE-814, NODE-816, NODE-822, NODE-824, NODE-830, NODE-838)`。
- 本批只改上述 14 张卡与本报告；未执行任何 git 写操作，未跑全库扫描。
