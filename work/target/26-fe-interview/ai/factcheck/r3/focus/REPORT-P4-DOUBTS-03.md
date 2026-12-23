# REPORT-P4-DOUBTS-03：P4 存疑逐条裁决 第二批（g011~g025）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g011~g025 的 `P4-未标注需人工读` 共 **70 条**（覆盖 71 张卡，其中「RBL-469 / RBL-474」为合并条）。
- 逐条读卡裁决结果：
  - **确定缺陷修复：56 张卡**（54 条存疑 + 合并条涉及的 2 张）。
  - **已处理：14 张卡**（在 `REPORT-P4-FIX-01.md` 的 42 张清单内）。
  - **不改（示意统一简写）：1 张**（MFW-556）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。

## 2. 修复清单（56 张）

### 12-状态管理新范式（14 张）

| 卡片 | 修复点 |
|---|---|
| ZSM-670 | 迁移路径表的 `initial` 列未使用（non-idle 行从 idle 起跑必挂）→ 用 `resolveState` 设起点 |
| ZSM-677 | 缺 `fromPromise`/`assign` 引入，`createOrder` actor 未定义、context 缺 `items` → 补齐 |
| ZSM-765 | `retry` 复用已 settle 的 promise 假重试 → 任务改存工厂函数，`retry` 重新发起；`this` 改闭包 `api` |
| ZSM-766 | 八问编号错位（重入是第 4 问非第 5）→ 高频项与优先级编号同步修正 |
| ZSM-776 | 依赖方向 `ui → feature` 与 lint 注释「ui 不可 import feature」矛盾 → 注释改为依赖指向下层 |
| ZSM-788 | 加权总分算错（valtio 3.9→4.0、context 2.7→2.5、jotai 4.0→4.1） |
| ZSM-796 | `seen` 同时当循环检测导致 DAG 共享引用误报 → 改为递归栈（进出栈维护） |
| ZSM-819 | 用例注释 `numbersUsed.length` 写成 6，实际 3 → 修正注释 |
| ZSM-821 | 优先级注释 `源码级/XState-actor(4)` 实为 6（3×(3-1)），与 CRDT 并列 → 修正 |
| ZSM-822 | 转写文本与「排查」锚点不匹配（结构分 2.5）→ 改写转写覆盖复现/归因/根因/验证 + L2/L3 证据 + 数字口径 |
| ZSM-826 | 「reducer 幂等」是错误约束 → 改为纯函数、按序折叠，官方不要求幂等 |
| ZSM-831 | 误称 `useSuspenseQuery` 内部就是 `use(promise)` → 改为 v5 是 useSyncExternalStore + throw promise（语义等价） |
| ZSM-839 | 误称 v5 移除 `create` 第三参 equalityFn → 实为移除 bound hook 第二参 `useStore(selector, equalityFn)` |
| ZSM-842 | 用例注释「仅允许…」与实际命中「无合法连接」不符 → 修正注释并补白名单内 kind 错误示例 |

### 13-Rust系构建工具（27 张）

| 卡片 | 修复点 |
|---|---|
| RBL-005 | `@rspack/plugin-lightning-css` 不存在 → 改 `@rspack/core` 内置 `LightningCssMinimizerRspackPlugin` |
| RBL-152 | `isTopLevel` 只认表达式语句，`const x = await f()` 误判 → 改函数嵌套深度计数（enter/exit） |
| RBL-165 | 把持久化缓存说成「单次构建内复用」→ 内存缓存管单次，persistent 是跨次磁盘缓存 |
| RBL-437 | OTLP JSON 缺 `scopeSpans`/`scopeLogs` 层级，spanId 仅 8 hex、`parentSpanName` 非规范字段 → 重写为规范结构（32/16 hex、parentSpanId） |
| RBL-451 | purl 转义方向反了（`@scope%2fpkg`）→ 按规范 `pkg:npm/%40scope/pkg@1.0.0`（namespace/name 分开） |
| RBL-469 | `~major.minor` 不是 ±1 minor 缓冲 → 改同 major 且 minor 差 ≤ 1；排序比较器单参恒返回定值 → 双参 rank |
| RBL-474 | 排序比较器单参 → 改双参 `LEVEL_RANK`（major 排最后） |
| RBL-476 | 24h 内也 deprecate、超时直接 throw，与「24h 可撤回、过期走 deprecation」相反 → 24h 内 `registry.unpublish`，过期走独立 `deprecate` 通道 |
| RBL-482 | `codemod.apply(repo, patch)` 是 Function.prototype.apply → 新增 `applyPatch` 纯函数应用 patch |
| RBL-495 | 一致性校验只查「少」不查「多」→ 补 `extraInNotices` 双向告警 |
| RBL-504 | 正文说单遍多 visitor 合成，示例却三次 `fold_with` → 改 `Pipeline` 组合 visitor 一次遍历 |
| RBL-550 | 用例沿用默认 `sampleRate=0.2` 概率性失败、`recompute` 参数未用 → 用例显式 `sampleRate: 1`，清理冗余参数/导入 |
| RBL-573 | TUI 计数每帧清零（`transforming 30/1200` 恒定）、`flushState` 停掉定时器 → 累计 `done`，`flushState` 只刷帧，新增 `stop()` |
| RBL-579 | 「wasm32-wasi 可在浏览器运行」不准 → 区分 wasm32-unknown-unknown（浏览器）与 wasm32-wasip1（WASI 宿主） |
| RBL-588 | 0.05 边界说明与浮点事实相反、自测 `every(delta > 0.05)` 恒 false → 说明浮点命中原因，自测改输出失败名 |
| RBL-637 | `for...of manifest.hashes` 迭代对象报错 → `Object.entries` |
| RBL-659 | `pkgs.set` 嵌套 spread 难以读 → 提 key 变量 + 同包聚合注释 |
| RBL-695 | `extractKeys` 正则写坏（`(?:\1)`/只认单引号）→ 改为取 `t(...)` 实参再判纯字面量 |
| RBL-725 | 自测混入「core 超预算」错误断言与「修正断言」注释 → 清理并修正注释 |
| RBL-815 | `criticalPath` 忽略 `sharding`（输出 1800 ≠ 注释 1300）→ 按 `est/sharding` 计有效时长 |
| RBL-824 | 注释 `b,d` 实为 `b,d,e` → 修正注释 |
| RBL-835 | 注释命中模式写成 `msw`，按 `MOCK_PATTERNS` 顺序实为 `mocks` → 修正 |
| RBL-837 | 要点写 `stats()` 方法实为属性；`resolve` 的 `durationMs` 用 lastAt 计算；自测注释累计 3 次实为 2 次 → 全修（新增 `firstAt`） |
| RBL-879 | 题面签名非法（对象内嵌对象）→ 改位置参数；自测首个断言早于 async 失败微任务 → 先 await 一个 tick |
| RBL-905 | 规则 2 说各项都有 budget ≤0→exhausted，但实现只给 availability 算预算、自测期望 warn → 规则改为 availability 走错误预算、其余单点阈值 fail→warn |
| RBL-915 | `t.startsWith('')` 恒真使顶层判定退化 → 改原始行无缩进 + `inFunc===0` |
| RBL-949 | 题干写 `missing-import`，实现却统一 push `check-import` 且不影响 `ok` → 实现 `wantedImports` 对 `imports` 的缺失校验并纳入 ok，同步题面/用例/评分点 |

### 14-全栈元框架（15 张）

| 卡片 | 修复点 |
|---|---|
| MFW-501 | `$K1` 标成「FormData/blob」→ `$K1` FormData、`$B1` Blob |
| MFW-072 | 要点「关键词过滤走索引」与 `ILIKE '%q%'` 矛盾 → 说明前导通配走不了 B-tree，需 pg_trgm/全文 |
| MFW-130 | 可选段 `?` 与通配 `*` 不可达（长度先判等、`*` 被当字面量）；`/products` 命中不了 index route → 重写 `matchSegments`（返回 consumed，支持 `?`/`*`/`:id?`）与 `matchBranch` 下钻 |
| MFW-135 | `await fetcher.submit(...)` 返回 void 使 `useOptimistic` 立即回滚 → 改由在途 `fetcher.formData` 推导乐观值，同步评分点 |
| MFW-502 | `$K` 误标为 TypedArray/ArrayBuffer → 改二进制块，补 FormData($K)/Blob($B)/Date($D) |
| MFW-522 | 误称 PPR 由编译器隐式插入 Suspense → 改为开发者显式写 Suspense，编译器只负责静态壳固化；追问钩子同步重写 |
| MFW-523 | 「变体 URL 即 immutable 全年缓存」只对静态导入图成立 → 注明远端图受 `images.minimumCacheTTL`（默认 60s）约束 |
| MFW-537 | 降级清单称「Firefox/Safari 部分不支持」已过时 → 更新为同文档已可用、跨文档铺开、旧版/WebView 降级 |
| MFW-548 | `getRequestConfig` 非 default export、locale 取自 ALS → 改 `export default getRequestConfig(async ({ requestLocale }) => ...)` |
| MFW-567 | 误称 Action 网络失败会被框架/浏览器自动重试 → 改为不自动重试并列出真实重放来源；补 `sku`/`idemKey` 未声明变量、idemKey 唯一索引兜底 |
| MFW-592 | 预签名 PUT 用 `conditions: content-length-range`（属 POST Policy）→ 去掉，改为确认端 head 校验大小；补 `requireAuth`、`etag` 从响应取 |
| MFW-616 | `experimental.serverComponentsExternalPackages` 已弃用 → 改 Next 15 顶层 `serverExternalPackages` |
| MFW-620 | `RenderMode` 联合类型缺 `'isr-on-demand'`（返回类型不合法）→ 补进联合 |
| MFW-622 | 用 `x-vercel-id` 区分冷热请求不准（每请求都有）→ 改为平台日志/指标冷启动标志 |
| MFW-626 | `db.select()` 返回行数组却当单个 `Product` 传 props；`params` 未按 Next 15 异步 → 取 `rows[0] ?? null`、`await params`，client props 改 `Product \| null` |

## 3. 已处理（14 张）

`ZSM-687`、`ZSM-698`、`ZSM-720`、`ZSM-779`、`ZSM-852`、`RBL-199`、`RBL-483`、`RBL-597`、`RBL-757`、`RBL-825`、`RBL-829`、`MFW-109`、`MFW-424`、`MFW-612`（均在 `REPORT-P4-FIX-01.md` 清单内，本批复核确认已解决）。

## 4. 不改（1 张）

| 卡片 | 存疑 | 裁决 |
|---|---|---|
| MFW-556 | `headers().get(...)` 未 await（Next 15 request API 异步） | 全库统一示意简写，单卡改动会与同分区其他卡片口径不一致；已在存疑台账标注，暂不计入需修 |

## 5. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 精确提交本批 56 张卡 + 本报告，未带入工作区其他未提交改动。
