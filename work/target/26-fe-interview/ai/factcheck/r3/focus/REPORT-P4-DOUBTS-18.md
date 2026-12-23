# REPORT-P4-DOUBTS-18：P4 存疑逐条裁决 第十七批（g095）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g095 的 `P4-未标注需人工读` 共 **23 条**。
- 逐条读卡裁决：**确定缺陷修复：22 张卡**；**不改/维持通过：1 条**（ARC-117，概念对比题，无代码级问题，仅补一行 transform 方向说明）。
- 其中 `ARC-111` 已作为重复卡物理删除，承接卡为 `XP-049`（见 `duplicate-marking.md`），本次在 XP-049 上补齐条件编译与 lint 规则实现说明。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式，覆盖 9 张核心卡，全部通过；过程中发现并修正了 5 个新引入/既存缺陷：HW-397 决策对象未校验、HW-404/HW-405 `tokenize` 跨卡缺失、HW-407 `fuzzyScore` 跨卡缺失、HW-408 `findIndex` 返回 -1 导致 `events[-1]` 崩溃、HW-409 `diffJson/snapshotDom` 跨卡缺失。

## 2. 修复清单（22 张）

| 卡片 | 修复点 |
|---|---|
| HW-397 | `alignChanges` 按数组下标 zip 配对错位 → 新增自包含 `lineDiff`（带 `baseIdx`）并按 base 行号归组；`resolveConflicts` 校验非法决策对象，手写需 `{custom}` |
| HW-398 | `medianOf` 偶数取中位偏右、算力校准与豁免无实现 → 偶数取两中间均值、支持 `cpuFactor` 折算、`exempt` 登记追踪与 `blocking` 过滤 |
| HW-399 | 构造器两个监听器引用未初始化的 `this.queue` → 初始化本地写队列（可注入）；SW activate 增 `clients.claim()` 接管已开页面 |
| HW-400 | MP `e.detail.value.slice(-1)` 差量假设、H5 `beforeinput` 一律 preventDefault 截断中文 IME → MP 从完整值推导差量/删除，H5 组合期交还原生 IME 并在 `compositionend` 一次性提交 |
| HW-403 | 多词 TF 相加未归一、2-gram AND 召回过严、片段按首字定位 → 过滤 2-gram 已覆盖的单字，score 除以词数，snippet 优先整词定位 |
| HW-404 | `fpOf` 线性扫、`md5Hex` 跨卡、短文本直接跳过 → 新增 `fpById` O(1) 表、自包含双盐 FNV-1a 哈希与 `tokenize`、短文本加长汉明容差而非跳过 |
| HW-405 | `maxChars` 超预算直接丢弃不递补、引号内句号截断、缺 IDF → 贪心按分继续递补直到双预算、引号感知分句、注释明确简化口径，补自包含 `tokenize` |
| HW-406 | `atom()` 不处理 `\`/`^`/`_`、sqrt 横线覆盖 √、无偏移映射 → atom 支持命令/转义组，sqrt 拆 sign 与 borderTop body，渲染记录 `dataset.srcStart` 源偏移 |
| HW-407 | 构造器不加载存量导致重启后去重失效、`fuzzyScore` 跨卡、code 全文 O(nm) → 启动 `load()` 加载存量，补自包含 `fuzzyScore`，code 改轻量子串匹配 |
| HW-408 | seek 用 0.3 魔法阈值近似、直方图零时长除零、`findIndex=-1` 崩溃 → 直接比较 `replayCost <= fullCost`，span<=0 早退，无后续事件时 `idx = events.length` |
| HW-409 | `type` 逐字符 dispatchKey 不适用中文、golden 无比对入口、`diffJson/snapshotDom` 跨卡 → ASCII 走按键/中文走输入管线，新增 `expectGolden` 接线，自包含 `diffJson` 与可注入 `snapshotDom` |
| ARC-040 | Proxy 未激活期间 get 仍透传真实 window、Snapshot 恢复混述 → 未激活时返回 undefined，注释明确 Proxy 丢弃 fakeWindow 与 Snapshot 恢复 window 是两套方案 |
| ARC-095 | `hasPath` 递归深图爆栈、`node()`/`portRules` 未定义 → 迭代 BFS + `seen`，补 `node()` 守卫与 `PORT_RULES`/`portRules` 声明 |
| ARC-096 | `disable` 模式直接 mutate 入参 schema、`walk` 未定义 → 返回新节点与 props 副本，补自包含递归 `walk` |
| XP-049（承接 ARC-111） | `#ifdef` 注释伪码、`no-platform-import` lint 仅有文件名 → 明确构建期 `process.env.PLATFORM` 静态替换 + tree-shaking，补 `noPlatformImport` ESLint 规则实现 |
| ARC-116 | `mergeStrategy[op.entityId]` 未注册即 TypeError、并发双 flush → 字段级兜底策略 + `'*'` 通配，`flushing` 互斥锁 + try/finally |
| ARC-118 | 同位插入 tie-break 未用 clientId、delete 映射未左移 → `transform(a,b,clientA,clientB)` 同位置 clientId 大者优先，`mapPos` 补删除右侧左移 |
| ARC-130 | `runId` 外部变量未传入、HAVING 无最小样本量 → 构造器注入 `runId`，`HAVING count(*) >= 20 AND rate > 20` |
| ARC-132 | `compress` 未定义、perf 10% 采样仅注释 → 实现 `compress` 与 `hashStr(sessionId) % 10` 采样过滤 |
| ARC-159 | `auditedAction` 先执行后上报、失败不上报、无 before 快照 → `try/catch/finally` 全量审计（含失败与 error 字段），与服务端对账 |
| ARC-185 | `activeHours=10h` 偏大低估 QPS、缺 P90 档 → 注释建议 3~5h，输出 `p90PeakQPS` 双档 |
| ARC-321 | `useRef` 在 NODE_ENV 分支内调用违反 Rules of Hooks、reset 不通知 onChange → 无条件调用 hook，reset 同步触发 `onChange` |

## 3. 不改/维持通过

- `ARC-117`：概念对比题，无代码级问题；仅补充一行注释说明客户端 transform 方向（`transform(remote, localPending)`），不改动逻辑。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟：`ALL OK`。
- 精确提交本批 22 张卡 + 本报告，未带入工作区其他未提交改动。
