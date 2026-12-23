# REPORT-P4-DOUBTS-07：P4 存疑逐条裁决 第六批（g071~g078）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g071~g078 的 `P4-未标注需人工读` 共 **38 条**。
- 逐条读卡裁决：
  - **确定缺陷修复：34 张卡**。
  - **已处理：1 张卡**（ENG-008，章节导航残留已在历史清理中移除，复核无残留）。
  - **不改/维持通过：3 张卡**（BLD-292、OPT-143、PER-1131，属实现取舍或需求如此定义）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 对改写过的关键逻辑（OPS-165 版本比较、ENG-303 disable 区间审计、PER-1070 图片参数、PER-1124 cookie 解析、PER-083 safeMerge、PER-1200 同意 stale）做了 node 冒烟验证通过。

## 2. 修复清单（34 张）

### 04-工程化与构建：BLD（4 张）

| 卡片 | 修复点 |
|---|---|
| BLD-297 | `tIdx = minMap.sources.length` 所有段共用同一源下标、`sourcesContent` 假设 minMap 仅 1 个 source → 源下标直接用 babelMap 段的 `bSrcIdx`，输出 `sources`/`sourcesContent` 与 TS 源一一对应 |
| BLD-274 | 陷阱二「CSS 文件名变化致旧缓存浪费」因果含混 → 改为 CSS contenthash 仅由 CSS 内容决定、JS 侧样式变更不改变 hash，缓存键须与渲染输入对齐 |
| BLD-305 | `healCount` 未声明且刷新后归零，「同会话最多 2 次」不成立 → 计数落 sessionStorage 持久化；伪代码助手补注释 |
| BLD-309 | 上传失败后仍继续抽验/清单 diff 才报错 → 先检查 `failed` 再抽验；令牌桶/抽验/清单 diff 等伪代码助手补注释 |

### 04-工程化与构建：ENG（3 张）

| 卡片 | 修复点 |
|---|---|
| ENG-292 | UNUSED 按单文件粒度判定会误报 → 拆为 `phantomScanFile` 返回 `{ issues, used }`，新增仓级 `phantomScanRepo` 按包级聚合判定；移除未定义的 `isDirectSourceUse` |
| ENG-324 | `savings` 声明后未使用；辅助函数未定义 → 删除死变量，`parseTargets/nativeSupports/hasManualShim` 补伪代码说明 |
| ENG-303 | `reasonAbove` 未定义；`eslint-disable` 区间只计首行密度低估 → 实现 `reasonAbove`，区间形式逐行累计密度、支持 `eslint-enable` 与未闭合兜底、按多规则逐条校验，并剥离块注释收尾 |

### 04-工程化与构建：OPS（7 张）

| 卡片 | 修复点 |
|---|---|
| OPS-165 | `compare` 未定义 → 卡内补语义化版本比较实现（三段数值比较） |
| OPS-061 | 注释称 ETag 却只带 `X-Config-Version` 自定义头又判 304 → 改标准 `If-None-Match` + 读取响应 `etag`，304 语义成立 |
| OPS-175 | `shouldFail` 对 latency/error 共用返回规则，延迟注入不返回 503 语义错位 → 改名 `match` 仅返回命中规则，由调用方按 `type` 执行；`FaultRule` 补 `latencyMs` |
| OPS-292 | `conditionMet` 未定义；`advance` 不检查状态致 PAUSED 仍可推进 → 补 `conditionMet`，PAUSED/ROLLED_BACK 拒绝推进，推进后置 RUNNING |
| OPS-296 | `snapshots`/`latestSnapshotBefore` 未定义；`StepInvalidated` 重放不处理 → 卡内声明快照数组与查找函数，`applyEvent` 补 `StepInvalidated → STALE` |
| OPS-323 | `pct`/`significance` 未定义；主指标 2% 阈值硬编码 → 补 `pct` 实现与 `significance` 说明，2% 提为可配置 `minLift` |
| OPS-331 | `waitFor` 超时传字符串 `'24h'`；辅助函数未定义 → 改数值毫秒 `timeoutMs`，补 `compareFields/waitFor/enqueuePatchMigration/sampleVerify/scheduleDrop` 伪代码说明 |

### 05-性能与安全：OPT（5 张）

| 卡片 | 修复点 |
|---|---|
| OPT-163 | `rec.total` 未在字段注释中列出、`highEndP50` 来源不明且可能除零 → 补全字段注释与来源说明，`total` 兜底防除零 |
| OPT-129 | `processingStart` 缺失时 `processing` 为 NaN，且 `inputDelay` 符号写反 → 拆出 `processingStart/processingEnd` 兜底，修正为 `processingStart - startTime` |
| OPT-130 | 首次无 transform 时 `new DOMMatrixReadOnly('none')` 抛 SyntaxError → `'none'` 时用单位矩阵 |
| OPT-165 | 2^n 对数桶被称 HDR 有夸大，桶上界误差 ≤2 倍 → 类改名 `Log2Histogram`，正文区分高精度 HDR 与粗粒度对数分桶并标注误差上界 |
| OPT-173 | 行内代码反引号嵌套展示瑕疵；`createI18n` 伪 API 未标注 → 改写文案描述，注明 vue-i18n 风格 API（示意） |

### 05-性能与安全：PER（15 张）

| 卡片 | 修复点 |
|---|---|
| PER-083 | `safeMerge` 末尾 `Object.assign(..., safeTarget, target)` 使 target 覆盖 safeTarget、合并语义反转 → 先拷 target 自有属性（过滤危险键），再由 safeTarget（source）覆盖 |
| PER-1011 | `seen` Set 无上限；`pending` 被同交互后续事件覆盖 → seen 超 500 淘汰最旧，`pending` 存在时忽略同交互连续事件 |
| PER-1014 | `pool` 按 index 永不淘汰，长列表 DOM 节点累积 → 池外节点移除后同步从 pool 删除 |
| PER-1017 | 成功 onload 未重置失败计数 → 成功时 `fails = 0` |
| PER-1070 | bad 档 prefer 含 avif 违反需求；`meta.formats` 为空时 base undefined 崩；jpeg 档 savingPct 恒 0 → bad 改为 `['webp','jpeg']`，空格式返回 null，基准改为原始宽度 jpeg 字节 |
| PER-1071 | 具名事件不走 `onmessage`，`on(type)` 实际收不到分发；解析失败未上报 → 抽 `dispatchFor(type)`，`on` 时为非 message 类型挂 `addEventListener`，重连后重挂；失败上报 `sse-parse-fail` |
| PER-1076 | 分片超限 reject 后其他 worker 仍继续领片并触发进度回调 → 加 `aborted` 标志停止领新片与进度上报，失败携带已完成集合 |
| PER-1124 | `parseCookie` 按 `=` 全量 split 截断 base64 padding → 只按首个 `=` 切分并 decodeURIComponent |
| PER-1200 | stale 用 `policy.updatedAt > ts` 判定，grant 版本号未参与 → 改为比较 grant 版本 `s.v` 与当前策略版本，版本不一致才 stale |
| PER-1204 | `bundle.data` 只存行数、上传 body 无实际数据；`hash(uid)` 异步未 await → data 存实际数据集，`await hash(uid)` 复用 subject，>5MB 按 1MB 分片数组上传 |
| PER-1205 | 超时只在 dispatch 时检查，无后台定时器 → `submit` 即挂到期定时器，新增 `checkOverdue` 独立标记 timeout 并 escalate，dispatch 收尾复核 |
| PER-1267 | 类名小写开头；promote 同步 try/catch 抓不到异步抛错 → 类名改 `CanarySentinel`，新增 `#promote` 异步重试 1 次并记录失败 |
| PER-1281 | `savings: Math.min(0, jsAddedKB)` 记录为负数 → 改为 `Math.max(0, -jsAddedKB)` 正数表示节省 KB |
| PER-218 | 并发加载多个字体时先完成的移除 `fonts-loading` class → 加载计数 + 最后一个完成才移除，并加 settled 防超时与成功重复结算 |
| PER-327 | 断点偏移与流内累加共用变量语义不清、416 在 offset=0 时会死循环、辅助函数未定义 → 注明 received 为绝对偏移语义，416 零偏移直接抛错，补伪代码助手说明 |

## 3. 已处理（1 张）

- `ENG-008`：存疑称卡片尾部残留「## 第二章 Vite 原理与实践（ENG-009 ~ ENG-014）」及 Vite mermaid 图；复核当前卡片与同类 ENG-014/021/050/058/099/105/111/158/174，均无章节导航行与 mermaid 残留（历史清理已移除），无需修改。

## 4. 不改/维持通过（3 张）

- `BLD-292`：命中 target 后不标 visited、`maxChains` 截断同层后续链——BFS 最短优先与 `truncated` 提示语义成立，截断是上限保护的预期行为，维持通过。
- `OPT-143`：`pointerenter` 捕获委托 + `closest('a[href]')` 写法可行，存疑本身标注「无错，备注供复核」，维持通过。
- `PER-1131`：css 上下文粗暴删除 `url(`/引号属需求定义范围（「移除 url() 与表达式」），维持通过。

## 5. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证（node）：OPS-165 compare 8.1.9<8.2.0、10.0.0>8.2.0；ENG-303 区间 disable 逐行计密度且行内/上一行原因识别正确；PER-1070 bad 档选 webp 且 savingPct=80、空格式返回 null；PER-1124 `csrf=abc==` 不被截断；PER-083 safeMerge source 覆盖 target 且无原型污染；PER-1200 版本变化标 stale。
- 精确提交本批 34 张卡 + 本报告，未带入工作区其他未提交改动。
