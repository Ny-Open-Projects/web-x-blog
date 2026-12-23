# REPORT-P4-DOUBTS-04：P4 存疑逐条裁决 第三批（g026~g045）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g026~g045 的 `P4-未标注需人工读` 共 **48 条**（覆盖 47 张卡；`AIC-569 / AIC-571` 为合并条，`WCN-827` 有 2 条存疑）。
- 逐条读卡裁决：
  - **确定缺陷修复：39 张卡**。
  - **已处理：8 张卡**（`REPORT-P4-FIX-01.md` 清单内）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 另对改写过的关键实现（WCN-514 DSL 解析/求值、AIC-886 中文 bigram 分词、TST-524 二分查找）做了 node 冒烟验证通过。

## 2. 修复清单（39 张）

### 14-全栈元框架（7 张）

| 卡片 | 修复点 |
|---|---|
| MFW-684 | 正文说 generateStaticParams 每次全量、示例却按上次清单增量过滤（被过滤页本次不产出）→ 示例改核心集全量返回，正文改为「不要按上次清单过滤，真增量靠持久化 Full Route Cache」 |
| MFW-699 | 规则 2 两个分支都返回 keep-with-error（阈值空转）、边界说 0 字节 discard 与自测「也保留」冲突 → 统一为文本类一律保留、ratio 仅用于 hint；边界同步 |
| MFW-710 | 误称 React 水合用 document 级监听、`window.__hydrated = true` 写在模块顶层立即执行 → 改 root 容器监听 + 导出 `replayPendingEvents()` 由水合回调调用 |
| MFW-723 | 自测注释 `order,payment,undo-order,refund` 与逆序补偿实际相反 → 改为 `order,payment,refund,undo-order` |
| MFW-769 | `TieredFlusher` 无定时器，content/lazy 档无新数据时永远滞留 → 增加按 `flushMs` 的合帧定时器，flush 时清定时器 |
| MFW-788 | 答文 `cacheStats()` 与实现/自测 `cache.stats()` 不一致 → 统一为 `cache.stats()` |
| MFW-900 | 声称 sha384 却返回 `'sha256-'` 前缀 → 改 `'sha384-'`，注释注明真实实现用 `crypto.createHash('sha384')` |

### 16-自动化测试（7 张）

| 卡片 | 修复点 |
|---|---|
| TST-003 | 不存在的 `test.pluginsMode` 与「apply:'serve' 不参与测试」说法错误 → 改为 Vitest 跑在 Vite dev server 上，serve 插件生效、build 插件不生效 |
| TST-012 | 「每个 it 前 beforeAll」读起来像每用例都跑 → 改为 beforeAll 每个 describe 只跑一次（外→内） |
| TST-149 | `new DOMException('NotAllowedError')` 把 name 写成了 message；`unstubAllGlobals` 还原不了 defineProperty/execCommand → 改双参构造，保存原始 descriptor 与 execCommand 在 afterEach 还原 |
| TST-188 | `99*0.9` 浮点 89.10000000000001 与 `toBe(89.1)` 冲突 → 改 `toBeCloseTo(89.1, 2)` 并注明原因 |
| TST-178 | ja-JP JPY 的 Intl 输出是全角 `￥`（U+FFE5）而非半角 `¥` → 修正断言字符 |
| TST-500 | `submit` 去重只查 `#running` 不查 `#queue`，同 suite\|ref 可重复入队 → 补排队中去重 |
| TST-524 | 答文说二分查找、实现是 `findIndex` 线性扫描 → 改真正的二分查找（找不到回环 ring[0]），题面/实现一致 |

### 17-去框架化组件（7 张）

| 卡片 | 修复点 |
|---|---|
| WCN-053 | IO 只在相交状态变化时回调，首屏不足时哨兵持续可见不再触发 → 成功后若哨兵仍在 rootMargin 内则主动续拉（微任务），评分点同步 |
| WCN-514 | 声称支持 and/or/not 但只 `split(/\s+and\s+/)`、or/not 不可达 → 重写词法 + 递归下降解析（or/and/not/括号/比较）、求值缓存、`evalNode` |
| WCN-538 | 只包装 set 未包装 get、`exportHeat` 无 edges → 包装 get/set，`profilable` 接受 deps 并导出 `edges` |
| WCN-544 | 配额满时删了又写回同 key 同数据（不释放配额且二次写入未捕获）、缺 pagehide 兜底 → LRU 淘汰后重试、仍失败退化为内存态；补 pagehide flush |
| WCN-574 | `genDirect` 输出 `createElement(div)` 未加引号 → 引号 + 递归 children，与 genSignal 等价 |
| WCN-827 | 把 `@preact/signals-core` 当 TC39 兼容实现、称 Solid 原生兼容 → 区分 signal-polyfill（TC39 API）与 signals-core（`.value`），Solid 需适配层 |
| WCN-844 | 各 tab 独立自增的 `seq` 跨 tab 比较导致新写被判过期 → 改按时间戳 LWW（ts 相同 tabId 决胜），本地写也推进 LWW 时钟 |

### 22-Agent前端专题（16 张）

| 卡片 | 修复点 |
|---|---|
| AGT-096 | 扫描器按 `expect` 取，leak 用例（rt-03）误用 refuse 扫描器检不出提示词泄露 → 用例改为显式 `scanner` 字段 |
| AIC-539 | 注释/自测标「恰好 80 不漂移」实际断言 100 → 补 5 关键词命中 4 个的 80 分用例 |
| AIC-569 | 自测 `r = edgeActionAdapter(...)` 未声明 → `let r;` |
| AIC-571 | 自测 `e = null` 未声明 → `let e = null;` |
| AIC-630 | `high` 未排除 cheap 自身（单模型时自己精修自己）→ 过滤 `m !== cheap && m.canRefine`，无则退化 cheap |
| AIC-639 | 全票答案相同时 `answers.length===1` 使 homogeneous 恒 false（判 healthy）→ 单簇也算同质；补同质/分歧两组用例 |
| AIC-744 | 注释「突降 31%」实为 0.875→0.583 = 33.3% → 修正数字 |
| AIC-768 | μ 用已完成任务服务时长估计的口径未说明 → 正文补充「未完成任务不进分母，需结合 completed 看」 |
| AIC-772 | 示例数据不构成辛普森悖论（allAIBetter=false）→ 换成「分层 AI 都赢、合并 AI 却输」的真实数据并断言 paradox |
| AIC-806 | 正文公式 `agreementRatio × margin × avgReliability` 与代码 `×(0.5+0.5×margin)` 不一致 → 正文对齐代码并说明原因 |
| AIC-813 | 全局桶只对 batch 生效、未登记租户共享同一兜底桶、失败不回滚令牌 → 全局桶对所有优先级生效、每租户独立桶、补 `refund()` 回滚 |
| AIC-819 | 边界「裁判数 < 3 不去极值」暗示 n=3 去极值，代码是 ≥4 → 改为 < 4 并说明原因 |
| AIC-829 | `decision: Level` 赋 `'pass'` 不在联合类型内 → 新增 `Decision = Level \| 'pass'` |
| AIC-831 | 变异未生效只 `return false` 仍留分母且被列进 survivors → 分离 `invalid` 不进分母，无有效变异时 score 为 null |
| AIC-866 | 网络白名单用裸 `startsWith`，`api.example.com.evil.com` 可绕过 → 按 host 精确/子域边界匹配；文件路径按目录边界匹配 |
| AIC-886 | 标签未参与 search 打分、中文 `\W+` 整句一个 token 致 Jaccard 恒 0 → 中文 bigram 分词 + 标签命中加权 + aliases 去重 |
| AIC-943 | 边界称 pinned 超预算按 priority 截断，代码是无条件保留全部 pinned → 正文改为「白名单绝对保留、used 可超预算，由调用方提示」 |

### 23-NodeJS专题（1 张）

| 卡片 | 修复点 |
|---|---|
| NODE-803 | 批量 `invalidateMany` 只 `bumpDataVersion` 未 `pub.publish`，跨实例失效缺失 → 合并后仍广播（先 await 版本推进再 publish） |

## 3. 已处理（8 张）

`MFW-662`、`MFW-668`、`MFW-677`、`WCN-536`、`WCN-554`、`TST-123`、`NODE-731`、`AIC-653`（均在 `REPORT-P4-FIX-01.md` 清单内，本批复核确认已解决）。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证：WCN-514 `tenant.id == 'A' and user.bucket < 10` → true、`not (tenant.id == 'B' or user.bucket > 100)` → true；AIC-886 中文 bigram 相似度 0.375（原为 0）；TST-524 二分查找与线性扫描对 0~999 全部 hash 结果一致。
- 精确提交本批 39 张卡 + 本报告，未带入工作区其他未提交改动。
