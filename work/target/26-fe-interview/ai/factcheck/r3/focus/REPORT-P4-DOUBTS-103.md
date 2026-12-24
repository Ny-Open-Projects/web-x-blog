# REPORT-P4-DOUBTS-103：P4 存疑逐条裁决 第一百零三批（g180）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g180 仅 **1 条**存疑（「本组题面」：破折号与跨卡引用归收尾链接终验）；组文件 `groups/g180.txt` 共 45 张卡，位于 `05-性能与安全/`。
- 台账无实质条目，但按 P4 口径**不能只凭台账交差**：本批把组内 **45 张卡全部实读代码 + 批量实抽执行**（`/tmp/probe180.mjs` 批量探测：45 张全部可执行，无语法/类型/运行时异常，仅 PER-534、PER-566 缺 `window` 桩），再逐张人工核对语义，独立裁决出 **9 张真缺陷**。
- 修复后冒烟覆盖 9 张改动卡（`/tmp/tg180.mjs`），`ALL OK`。
- 本批**未跑全库复扫**（由主会话统一串行执行），仅做本批局部语法校验与实抽冒烟。

## 2. 修复清单（9 张）

| 卡片 | 修复点 |
|---|---|
| PER-350 | **丢弃计数未初始化，背压降级永不触发**：constructor 只初始化了 `buf/timer/paused`，`this.dropped` 为 `undefined` → `this.dropped++` 得到 **NaN** → flush 里 `this.dropped > this.capacity * 0.2` 恒为 false，答文写的「丢弃超 20% 触发背压降级」永不生效。→ constructor 补 `this.dropped = 0;`；答文补「丢弃计数要初始化（否则 `++undefined` 得 NaN，背压判断永远为假）」 |
| PER-442 | **两个字段未初始化导致心跳误杀**：`this.seq` 未初始化 → `++this.seq` 得 NaN（ping id 变 NaN）；`this.rttEstimate` 未初始化 → `Math.max(5000, undefined * 2)` = NaN → `setTimeout(cb, NaN)` 立即触发 → 连续两次就判定心跳超时断线，答文要的「2×RTT 档位自适应 + 连续 N 次才断线」的防误杀完全失效。→ constructor 补 `seq: 0, rttEstimate: 0`（初值 0 时超时为 `max(5000, 0)` = 5s，与答文「快网 5s」一致）；答文补「RTT 估算初值给 0，否则 `Math.max(5000, NaN)` 还是 NaN，等于没有防抖」 |
| PER-566 | **span-id 只有 15 位 hex，不符合 W3C Trace Context**：`crypto.randomUUID().slice(0, 16).replace(/-/g, '')` —— UUID 第 9 位是 `-`，先截 16 字符再去横线只剩 15 个 hex，而后端按 16 位解析会丢弃/误判该 span。→ 改为先去横线再截取（`replace(/-/g,'').slice(0,16)`）；答文补「span-id 必须是 16 位 hex，UUID 要先去掉横线再截取」 |
| PER-568 | **补发失败仍清空队列 → 数据永久丢失**：`replay()` 里 `all.slice(0,max).forEach(sendBeacon)` 之后**无条件** `objectStore('q').clear()` —— beacon 失败（页面被杀、网络不通）时数据被清掉且不再补发，与答文「丢失治理靠重试队列兜底」相悖。→ 逐条发送并记录是否全部成功，**只有全部发送成功时才 clear()**，失败项留在队列等下次；答文补「补发失败的记录要留在队列里等下次，只在全部发送成功时才清空队列，否则失败即丢」 |
| PER-670 | **`flushMs` 构造参数形同虚设**：`update()` 里写死 `setTimeout(..., 100)`，构造函数声明的 `{ flushMs = 100 }` 完全没被使用，调用方传任何值都不生效。→ 改用 `this.flushMs`，并**在 constructor 里补 `this.flushMs = flushMs;`**（否则改为 `this.flushMs` 后仍为 undefined，定时器延迟变 0）；答文补「合并窗口用构造参数 `flushMs`、别写死」 |
| PER-701 | **降级动作跨告警只执行一次**：`this.executed` 集合只在 `level === 3` 时清空 —— 第一次 l1 告警执行过 `clearImageCache` 后，**后续任何一次 l1 告警都会跳过该动作**（图片缓存又被占满却不再清理），答文的「告警时按级遍历执行」实际退化为「只生效一次」。→ 每次 `onAlarm` 开头 `this.executed.clear()`（去重只在单次告警内生效），并移除末尾的 `level === 3` 重置；答文补「同一个降级动作在下一次告警时仍要能再执行」 |
| PER-801 | **节点估算取不到页面路由**：`estimateNodes` 里 `BINDING_TABLE[this?.route]` —— 该函数是独立函数，`this` 不是页面实例（严格模式下为 undefined）→ `BINDING_TABLE[undefined]` 恒为 undefined → `nodeEst` 永远退化成「每个字段算 1 个节点」，答文的「每次 setData 后的更新节点数」维度失效（>200 的大 diff 判定也失效）。→ 改为 `estimateNodes(data, page.route)` 显式传路由，取值加 `BINDING_TABLE &&` 保护；答文补「节点映射表按页面路由取，route 要显式传参而不是依赖 `this`」 |
| PER-823 | **编译期默认值与远端/缓存结构不一致**：`DEFAULTS` 是 `{ low:{...}, mid:{...}, high:{} }`（按档位平铺），而 `applyFlags(cfg)` 取 `cfg.flags` 并返回 `cfg.flags` —— 远端与缓存是 `{ tier, flags }` 结构，只有默认值这一级没有 `flags` → 无远端无缓存时 `applyFlags(DEFAULTS)` 返回 **undefined**，客户端拿不到任何默认档位配置。→ `DEFAULTS` 改为同结构 `{ version, tier, flags }`；答文补「三级 fallback 必须同结构，否则默认值这一级取不到 flags」 |
| PER-843 | **非低端机分支取到不存在的入口**：`pickSwiper` 里 `tier === 'low' ? lazyComponents.SwiperLite : lazyComponents.Swiper`，但 `lazyComponents` 只定义了 `DatetimePicker / Calendar / SwiperLite` —— 非低端机分支得到 **undefined**，组件加载直接失败。→ 补 `Swiper: () => import('ui/lib/swiper')` 完整版入口；答文补「完整版与 lite 版都要有入口，否则非低端机分支会取到 undefined」 |

## 3. 不改清单（36 张）

| 范围 | 裁决 |
|---|---|
| PER-350/442/566/568/670/701/801/823/843 之外的 36 张 | 逐张实读代码与答文核对，**未发现口径冲突或运行时缺陷**，维持。其中：配置/策略型（PER-575、579、595、599、682、703、790、816、827 等）为纯声明对象；实现型（PER-358 postMessage 三道门、PER-362 WebCrypto PBKDF2+AES-GCM、PER-384 幂等键、PER-391 预取并发上限、PER-426 版本指纹校验、PER-528 报警双条件、PER-530 弱网剧本、PER-534 压测打标、PER-557 视频首帧探针、PER-564 燃烧率双窗口、PER-616 SameSite 分场景排查、PER-635 iframe 最小权限、PER-719 触摸分段测量、PER-724 唤起降级、PER-727 storage 风暴治理、PER-747 页面栈释放、PER-760 分步渲染、PER-762 组件 setData 隔离、PER-782 WebView 复位清单、PER-792 版本守卫、PER-798 止损开关、PER-810 RN 图片 URL 归一、PER-821 内存滞回、PER-825 分层加权纠偏、PER-831 手势仲裁、PER-841 热更新回滚）逻辑与答文一致 |
| PER-534 / PER-566 的 `window` | 批量探测报 `window is not defined` 属浏览器宿主依赖，卡片本身无缺陷；PER-566 已因协议缺陷修复并补 window 桩 |
| PER-528 | 「无变更佐证但对照页同步恶化」判 `level:'page'`（转基础设施），与答文「无变更关联优先降级为观察」有细微张力，但方向一致（仍属可辩护的告警策略，非代码缺陷），不改 |
| PER-557 | `rebufferRate` 命名为「率」但实为「每分钟卡顿时长（秒）」，属命名口径瑕疵，不影响统计口径与预算判定，不改 |
| PER-790 | `shouldPreloadBiz` 未在函数内过滤 7 天窗口（依赖调用方只传 7 天内访问），属接口约定，不改 |
| 本组题面 | 题面破折号、跨卡引用均为原文，归收尾链接终验，不改 |

## 4. 验证

- **局部语法校验**（仅本批 touched 文件）：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g180.txt` → `touched 9 blocks 9 fails 0`。
- **实抽代码冒烟**（`/tmp/tg180.mjs`）：PER-350（丢弃计数为数字非 NaN、容量上限生效、丢弃超 20% 触发背压）；PER-442（ping id 递增且非 NaN、心跳超时时长为 5000ms 而非 NaN）；PER-566（traceId 32 hex、traceparent 四段、**span-id 16 位 hex**、baggage 分桶）；PER-568（beacon 失败落盘、**补发失败队列不清空**、全部成功后清空）；PER-670（**flushMs=50 生效**、多次更新合并为一次 setData、上报 setData 税）；PER-701（l1 执行动作、**第二次告警再次执行**、l2 执行二级动作、埋点 ok）；PER-801（nodeEst 按路由映射表算出 5、未映射字段按 1 计）；PER-823（无远端无缓存时返回默认 flags 而非 undefined）；PER-843（Swiper / SwiperLite 入口均存在、pickSwiper 按档位分流）→ `ALL OK (9 cards)`。
- 冒烟中暴露的 1 处失败是**本批修复自身的不完整**（PER-670 改用 `this.flushMs` 后发现 constructor 未保存该字段），已补 `this.flushMs = flushMs;` 并重跑通过；另有 1 处为测试桩语法问题（IDB `getAll` 桩），已修桩。
