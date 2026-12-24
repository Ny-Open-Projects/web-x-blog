# REPORT-P4-DOUBTS-88：P4 存疑逐条裁决 第八十八批（g165）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g165 共 **9 条**存疑，指向 `01-语言与基础/` 下的 WEB 主题卡：WEB-164、165、166、223、193、439、462、542、191，另有 1 条「本组题面」条目；组文件 `groups/g165.txt` 共 40 张卡。
- 逐条读卡裁决：**修复 6 张**（WEB-191、WEB-193、WEB-223、WEB-439、WEB-462、WEB-542）；**不改维持 3 条**（WEB-164、WEB-165/166 为工具限制 EXT；「本组题面」条目属既有风格与误报）。
- 冒烟采用**从卡片实抽代码块执行**（`/tmp/tg165.mjs`，JS 块用 AsyncFunction 注入 stub；WEB-191 的 `require('ioredis')` 用 require 桩），覆盖本批 6 张改动卡，`ALL OK`。
- 本批**未跑全库复扫**（由主会话统一串行执行），仅做本批局部语法校验与实抽冒烟。

## 2. 修复清单（6 张）

| 卡片 | 修复点 |
|---|---|
| WEB-191 | **发布频道与房间不匹配**：`broadcast(room, payload)` 里 `pub.publish('chat:*', ...)` 把消息发到**字面量频道** `chat:*`（恰好被 `psubscribe('chat:*')` 的通配命中，所以「能工作」），但所有房间的消息都挤进同一个频道，每个实例都要收全量再按 `data.room` 过滤——答文里「按频道分片的专用推送网关」也因此失去意义。→ 发布改为 `pub.publish(\`chat:${room}\`, ...)`，与 `psubscribe('chat:*')` 的通配语义对齐；答文补「发布方 publish 到**按房间分的频道**」 |
| WEB-193 | **分片产生非法区间与多下字节**：`parts = 8, size = Math.ceil(total / 8)` 固定均分，文件很小（如 total=10 → size=2）时第 6~8 段算出 `start > end`（如 `bytes=10-9`），服务端返 416；同时末段边界处理还会多下一个字节导致文件损坏。另外 `content-length` 缺失时 `Number(null)=0`，`total=0` 同样算出空区间。→ 先预生成区间并**丢弃空段**（`if (start <= end)`），`total` 缺失/非法/≤0 时退化为 `singleStreamDownload`；答文补「切段要丢弃空区间……没有 Content-Length 时只能退化为单流下载」 |
| WEB-223 | **重放检测因 TTL 过短而漏检**：已用标记 `SET ... NX EX 60` 只有 60 秒 TTL，而 refresh token 本身 7 天有效——60 秒后同一个旧 refresh 再出现时标记已过期，`isNew` 为真，**重放不会被识别**，攻击者仍能换到新 token。→ 已用标记 TTL 与 refresh 有效期对齐（抽出 `REFRESH_TTL = 7 * 86400`，两处共用）；答文补「已用标记的 TTL 要与 refresh 有效期对齐」 |
| WEB-439 | **注释与代码口径不一致**：代码注释写「其他 tab 靠 storage 事件感知」，但片段里既没有 `storage` 事件监听，也没有版本号约定——答文方案二（storage 事件协调）在示例中无对应实现。→ 注释改为准确表述（「写 localStorage 会触发其它 tab 的 storage 事件」）、补注 refresh token 应来自 BFF / HttpOnly 安全入口；答文标注「本示例实现的是方案一（Web Locks），方案二需自行补 `window.addEventListener('storage', ...)` 监听」 |
| WEB-462 | **上报的原始 URL 恒为 undefined**：`report({ broken: img.dataset.origin, step })` 依赖 `img.dataset.origin`，但卡内从未给 `origin` 赋值（依赖 HTML 预置 `data-origin`，卡里没写），读不到就是 `undefined`——答文强调的「上报原始 URL 供统计 / 监控闭环」直接失效。→ onerror 里**在替换 src 之前**先记 `if (!img.dataset.origin) img.dataset.origin = img.currentSrc || img.src;`；答文同步说明 |
| WEB-542 | **用了 Chrome 实验性且已废弃的字段**：`navigator.connection.type` 非标准（标准字段是 `effectiveType`），且 `type` 在主流浏览器已不可用 → 网络切换永远判定不出变化，`wsProbe()` 不会触发。→ 改用标准字段 `navigator.connection.effectiveType`（保留 `navigator.connection` 的可选链兜底）；答文补「网络类型读 `navigator.connection.effectiveType`（标准字段），`navigator.connection` 本身在部分浏览器不存在，需可选链兜底」 |

## 3. 不改清单（3 条）

| 卡片 | 裁决 |
|---|---|
| WEB-164 | **工具限制（EXT）**：实跑器的 `navigator.locks.request` 替身只支持 `(name, fn)` 两参形式，而题卡用的是规范的三参 `request(name, { ifAvailable: true }, cb)`，替身把 options 当回调调 → `fn is not a function`；第二个 await 回调里的 `runMigrationOnce` 为示意依赖。题卡代码按规范写，自备替身断言已通过。不改 |
| WEB-165 / WEB-166 | **工具限制（EXT）**：实跑器的 `performance.getEntriesByType` 恒返回空数组（纯 Node 与垫片皆然），取 `[0]` 得 undefined 记 ERR；两卡在浏览器里成立，自备 performance 替身核对通过。不改 |
| 本组题面 | 题面含破折号 16 张（WEB-164、171、191、198、214、223、234、265、270、439、462、522、542、544、564、584）属本批既有排版风格；residue.py 报的 1 处「悬空引用」（WEB-430 → SHA-256）是**算法名被误认成卡号**，不是真引用。不改 |

## 4. 验证

- **局部语法校验**（仅本批 touched 文件）：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g165.txt` → `touched 6 blocks 6 fails 0`。
- **实抽代码冒烟**（`/tmp/tg165.mjs`）：WEB-191（订阅 `chat:*`、发布频道为 `chat:room-1` 而非字面量、pmessage 只投递给本房间连接）；WEB-193（小文件 total=10 时下载字节数精确等于 10 且无 start>end 的区间、进度聚合到 100%、大文件切 8 段且总字节吻合、缺 Content-Length 时退化为单流且不发 Range 请求）；WEB-223（已用标记 TTL=7×86400 与 refresh 有效期一致、同一旧 refresh 再次出现触发重放并吊销全部 token）；WEB-439（走同一把锁、刷新后写回 localStorage、已有新 token 时不再发请求）；WEB-462（上报的 broken 始终是原始 URL、首次换备用域名、二次落占位图）；WEB-542（effectiveType 变化触发长连接探测、类型未变不重复探测）→ `ALL OK (6 cards)`。
- 冒烟中出现的 1 处失败为**测试桩自身缺陷**（`ws` 库由自身登记连接，桩未登记导致 `clients` 为空），已修正桩，未改卡片。
