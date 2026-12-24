# REPORT-P4-DOUBTS-134：P4 存疑逐条裁决 第一百三十四批（g211）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g211 共 **14 条**存疑行，涉及 **14 张**卡片（NODE-155、NODE-004、NODE-168、NODE-124、NODE-042、NODE-178、NODE-183、NODE-097、NODE-091 / NODE-176、NODE-317、NODE-352、NODE-522、NODE-453，另加 2 条题面级条目）；组文件 `groups/g211.txt` 共 45 张卡（`23-NodeJS专题/` 下的 Web服务与协议 / 数据存储与缓存 / 消息队列与分布式 / 工程化运维与部署 四个子目录）。
- 逐条读卡裁决：**修复 5 张**（NODE-091、NODE-176、NODE-042、NODE-522、NODE-097）；**不改 9 张**；**题面级 2 条不改**。
- 台账多数条目标注「工具/宿主限制」「示意函数」「题面按现状保留」——这些**不是卡片缺陷**，不因跑不起来而改题面；但逐张实读 45 张卡的代码块后，在几张卡内发现了**确定性缺陷**（匿名流量整体进灰度、Redis 客户端混用、半开态无限并发、304 判定不完整），予以修复。

## 2. 修复清单（5 张）

| 卡片 | 修复点 |
|---|---|
| NODE-091 | 灰度决策 `pickVersion(uid)` 在未登录时用 `uid ?? 0` 兜底 —— **`0` 是所有匿名请求的同一个 uid**，`murmurhash('0') % 100` 恒为同一桶，匿名流量会**整体进或整体不进灰度**（答文的「稳定哈希取模」对匿名根本不成比例）。改为：`uid == null` 直接返回 `'v1'` 不进灰度；中间件不再兜底成 0。白名单与已登录用户的分桶行为不变 |
| NODE-176 | 同类缺陷：`tint` 里 `ctx.state.uid ?? 0`，`uid % 100` 恒为 0 → **命中 `percent: 10` 规则，匿名流量 100% 被染成 gray-v2**（实测确认）。改为：uid 缺失直接返回 `'stable'` |
| NODE-042 | Redis 客户端 API **混用**：`redis.setex` 是 ioredis 的命令，`redis.bf` 是 node-redis 的 RedisBloom 模块 —— 同一个 `redis` 对象不可能两者皆有（答文强调「客户端口径统一」）。改为：统一按 ioredis 口径，布隆过滤器走**独立的可选 `bloomClient`**（未部署就跳过预筛，不把请求全挡掉） |
| NODE-522 | half-open 状态**没有限制并发探测数**：冷却一结束就切 half-open，此时全部并发请求都会打进下游 —— 等于熔断完全失效（答文要求「熔断与隔离」）。改为：新增 `halfOpenMax`（默认 1）与 `halfOpenInFlight` 计数，半开态只放有限个探测请求进来，其余继续快速失败；探测结束后计数回落 |
| NODE-097 | ①目录穿越校验（`startsWith(PUBLIC_DIR + path.sep)`）排在 `set('cache-control')` **之后** —— 校验失败时响应头已经写出去；②`ctx.type = mime(ext)` 在 `mime` 未识别扩展名返回 `null` 时会**抛错**（Koa 的 `type` setter 不接受 null）；③304 判定只做 `If-None-Match` 精确匹配，**不处理 `If-Modified-Since`，也不处理多值 ETag**（部分 CDN 回源只带其中一个条件头）。改为：校验前移、补 `Last-Modified` 响应头、ETag 支持多值拆分匹配、补充 `If-Modified-Since` 时间比较、mime 为空时跳过 `ctx.type` 赋值 |

## 3. 不改清单（9 张 + 题面级 2 条）

| 卡片 | 裁决 |
|---|---|
| NODE-155 | 台账记录：`.refine` 的跨字段约束与 `JWT_PUBLIC_KEY` 自身的 `.min(100)` 重复，只有密钥恰好 100 字符且在生产环境才触发；断言用的是最小 zod 替身。实读确认：这是**校验强度的冗余**（一道约束表达两次），不是逻辑错误 —— 生产环境「必须配置 JWT 公钥」用 `.min(100)` 兜底、`.refine` 再兜一次是防御性写法，行为正确；zod 为外部依赖离线不可执行属工具限制 → 不改 |
| NODE-004 | 台账记录：两个文件写在同一代码块（`// a.js` 与 `// b.js`），实跑器因 `require('./b')` 停在 EXT；断言里拆成真实文件跑。实读确认：代码与注释**逐行对应且输出序列正确**（a 开始 → b 开始 → b 拿到 a.name = 'a-name' → b 拿到 a.fromB = undefined → b 结束 → a 拿到 b.fromB = 'b-value' → a 结束），正是 CommonJS 部分导出语义的教科书演示 → 不改 |
| NODE-168 | 台账记录：`limiter` 是整个 worker 的处理速率、不按站点分组，注释「单站限速」不准确；`seen` 是进程内 Set、多实例不共享。实读确认：注释确实把「worker 级限速」写成了「单站限速」，但代码本身（BullMQ `limiter: { max: 5, duration: 1000 }`）行为正确、也与答文「限速」口径一致，属**注释措辞**问题；`seen` 的进程内局限在注释里已写明「量大换 Redis SADD / BloomFilter」→ 属**示意取舍**，不改 |
| NODE-124 | 台账记录：`enableOfflineQueue` 放在 Cluster 选项顶层是否下发给各节点连接未逐版核对；「读从库」只存在于注释。实读确认：这是**版本兼容性存疑**（未逐版核对）与**注释态能力**（读写分离以注释说明配置方式），代码主体（哨兵发现主节点、Cluster MOVED/ASK 重定向上限、hash tag 同 slot）正确 → 不改 |
| NODE-178 | 台账记录：`updateAlertState` 每轮都返回 `firing` 就会每 30s 通知一次，是否只在跃迁轮返回取决于这个示意函数。实读确认：`updateAlertState` 是**外部示意函数**（负责 pending → firing → resolved 状态机与防抖），规则引擎只消费其返回值；「只在跃迁轮返回 firing」正是该函数的职责，题卡内未实现不构成缺陷 → 不改 |
| NODE-183 | 台账记录：跨云 etag 算法不同，拿 etag 比对两端不一定可靠；题面写的是「对比 etag / size」，按题面保留。实读确认：题面已明写该口径，且代码同时比对 etag 与 size → 按题面保留 → 不改 |
| NODE-317 | 台账记录：`queue.add` 不 await，offset 可能先于处理完成提交，严格 at-least-once 需改 `eachBatch`；`p-queue` 是 ESM 包，`require` 需 Node 22.12+。实读确认：`eachMessage` 里 `queue.add(...)` 故意不 await（卡内已注释说明「逐条 await 会串行、concurrency 形同虚设」），offset 提交时机的严格方案在注释里指向 NODE-282 —— 属**已显式说明的取舍**；ESM/CJS 说明也在注释里 → 不改 |
| NODE-352 | 台账记录：内置 `fetch` 的 `dispatcher` 是 undici 扩展选项、不在 WHATWG 标准里；`undici` 要作为依赖安装。实读确认：代码已 `require('undici')` 并显式注释「Node 的 fetch 不认 https.Agent，连接池由 undici 的 dispatcher 管」→ 属**已声明的平台差异**，不改 |
| NODE-453 | 台账记录：答句「变量校验（渲染失败不发送）」在代码里没有对应实现；答句里的「NODE-453」指向本卡自己。实读确认：代码实现了渠道路由与降级（频控 → 渲染 → 多通道依次发送 → 全失败进死信），而「变量校验」属**上游渲染/模板层**职责，卡内未展开且题面未给校验规则 → 按题面保留 → 不改 |
| 题面（跨卡引用悬空 7 处） | 台账记录：NODE-328 → ARC-230、NODE-501 → ARC-582、NODE-274 → ARC-249 / ARC-273、NODE-329 → ARC-270、NODE-453 → ARC-382、NODE-522 → ARC-446。核查：均为**跨目录编号引用**（ARC-* 系列），属**全库级链接终验**事项；这 7 张卡的代码逻辑经复核均无缺陷 → 本批不改，列入主会话待议 |
| 题面（含破折号 24 张） | 台账记录：属润色项，与卡片实现无关 → 本批不改 |

## 4. 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g211.txt` → `touched 5 blocks 5 fails 0`。
- 实抽代码冒烟（`/tmp/tg211.mjs`，从卡片实际代码块抽取执行）：覆盖 5 张改动卡，`ALL OK (5 cards)`。
  - 断言摘要：NODE-091 **匿名（uid 缺失）不进灰度**、白名单仍生效、同一 uid 分桶稳定；NODE-176 **匿名不被染色**、白名单 uid 仍染色为 gray-v2；NODE-042 客户端口径统一（不再出现 `redis.bf`，布隆走独立 `bloomClient`，`setex` 保留）；NODE-522 熔断可被打开、**half-open 态并发探测数超限即快速失败**；NODE-097 目录穿越校验先于响应头、补齐 `If-Modified-Since` 与多值 ETag 判定、mime 为空时跳过 `ctx.type` 赋值。
- 未做全库复扫（由主会话统一执行）。
