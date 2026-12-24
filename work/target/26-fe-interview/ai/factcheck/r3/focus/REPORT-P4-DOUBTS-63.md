# REPORT-P4-DOUBTS-63：P4 存疑逐条裁决 第六十三批（g140）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g140 共 **15 条**存疑，卡号全部唯一、无合并写法，故实际覆盖 **15 张卡**：AGT-1231、AGT-1241、AGT-1243、AGT-1283、AGT-129、AGT-145、AGT-146、AGT-148、AGT-149、AGT-152、AGT-157、AGT-159、AGT-160、AGT-162、AGT-173。
- 卡文件分布：`22-Agent前端专题/02-Agent开发/`（全部 15 张）；组文件 `groups/g140.txt` 共 45 张卡。
- 逐条读卡裁决：**修复 15 张**（上列全部）；**不改维持 0 张**；**台账滞后 0 条**（15 张卡号全部实读存在）。
- 修复判定口径：仅对「确定缺陷 / 答文与代码口径不一致 / 缺实现 / 边界错误」下补丁；仅属示意简化或题面经验表述且与答文自洽的条目不改，并在 §3 写明维持理由。本批 15 条均属上述四类，故全部修复。
- 补丁一律走 `rep(cid, old, new)` 精确字符串替换（old 串逐字符取自卡片实读原文）；凡改动了代码语义的地方，**同步改写答句/评分点**，避免修完代码反而制造新的口径不一致（AGT-1241、AGT-145、AGT-148、AGT-149、AGT-152、AGT-159、AGT-162 均属此类）。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg140.mjs`：JS 块用 AsyncFunction 注入 stub，TS 块用 `esbuild.transformSync`），覆盖本批全部 15 张改动卡，`ALL OK`。

## 2. 修复清单（15 张）

| 卡片 | 修复点 |
|---|---|
| AGT-1231 | ① 答句签名写 `flush(tick)`，代码是 `flush()`（且 `tick` 被当成「两次 flush 之间」而非显式参数）；② 构造参数 `tickMs` 只存不用，没有真正分桶 → 改为按 `tickMs` 分桶的时间轴实现：新增 `tickOf(now)`（`Math.floor(now / tickMs)`），`schedule(userId, keys, now)` 按 tick 入桶（`buf: tick → Map<userId, Set<key>>`，不同 tick 天然隔离），`flush(tick)` 只下发指定 tick 的批次并把该 tick 出缓冲（跨 tick 不合并）；示例同步改为跨 tick 两批验证 |
| AGT-1241 | ① 答句与评分点写「并行扣 max、串行扣 sum」，代码在**部分重叠**（A[0,10]、B[5,15]）时按最长子时长扣，会把 self 由 0 误算成 5（父区间实际被子区间并集完全覆盖）→ 代码统一改为 `self = total - 子区间并集覆盖时长`（完全并行重叠时 = max、串行时 = sum、部分重叠时 = 并集）；② 答句/评分点同步改成并集口径，避免代码与评分点互斥；③ 答句要求输出 `{ rows: [...] }`，代码返回的是裸数组 → 返回值改为 `{ rows }` |
| AGT-1243 | 答句写「连续 5 个事件未到（seq 缺口）时挂起」，代码判的是「缺口之后已缓存 ≥5 个事件」：只到 seq 4（缺 0~3 共 4 个）就会被挂起 → 改为统计**从 `next` 起第一个已到达 seq 与 `next` 的差**（真正连续的缺失个数），差 ≥ 5 才挂起该路 |
| AGT-1283 | ① 答句写 `schedule(all)`，代码是 `schedule()` 且只静态产出顺序数组，「任务执行返回 Promise、未完成的会话下轮继续」完全没有建模 → 改为 `async schedule(all = [], exec)`：先入队 `all`，再真实驱动执行；② 每轮按队列长度从长到短为每个**空闲**会话各起一个任务（长会话优先、平局保持 Map 插入序），会话内串行、跨会话并行；任一会话腾出槽位即补位，未完成的会话留到下一轮继续；单任务失败只记 `error` 不拖垮整轮；③ 答句同步为 `schedule(all, exec)` |
| AGT-129 | ① `compact` 直接对整条 `history` 切片，系统提示会被并入摘要丢掉 → 抽出 `systemMsgs` 原样保留在返回结果头部，不进摘要输入；② 上一轮注入的摘要消息（`role:'system'` + `[历史对话摘要]`）会被再次送进 `summarize`，与 `prevSummary` 重复、多次压缩后信息衰减 → 新增 `SUMMARY_TAG` 标记与 `isSummaryMsg` 判定，摘要消息既不进摘要输入、也被新摘要替换；③ 对话条数不足 `keepRecent` 时不再做空压缩；④ 答句补一条对应说明（工具轮成对裁剪的既有逻辑经复核无误，保持原样） |
| AGT-145 | ① `applyChange` 先写新版本再逐条删旧版本，中间窗口新旧两版并存、会被同时召回（答句要求「切别名」的原子替换）→ 改为「① 先写新版本 → ② 切别名（旧版本打 `supersededBy`）→ ③ 清理旧实体」；② 检索侧补**版本别名**语义：`filterFresh` 在有效集合内按 `docId` 取 `version` 最大的那批 chunk 为当前版本，旧版本即便还没来得及打失效标记也不会与新版本一起被召回 → 中间窗口既不混召回也不空召回；③ `validFrom` 参与过滤（尚未生效的版本不进 prompt）；④ 答句同步补「按 version 取当前版本（别名）」 |
| AGT-146 | 答句要求「向量路命中行句子后**反查原始表与周边行**」，代码只回填命中行本身、非结构化文档与周边行均无产出路径 → 命中行按 `表名#行号` 反查前后各一行并以「周边行：」形式并入 `text` 证据 |
| AGT-148 | 要点 ②「流式高度增长时锁定态补偿 scrollTop（增长多少加多少）」只在**顶部插入 / 反向 flex-end 布局**下成立；普通顶部对齐容器里底部追加不改变上方内容位置，再加 delta 反而把阅读行顶走，代码注释「反向布局时可省略」方向还说反了 → `onChunkAppended(mode)` 显式区分 `'append' \| 'prepend'`，仅 prepend 时补偿 delta，append 时不动 scrollTop；答句同步限定补偿前提 |
| AGT-149 | 首条答句「常规 markdown 解析器会把代码内容当普通段落渲染」有歧义：markdown-it / remark 这类 CommonMark 系解析器对未闭合栅栏会**一直按代码块渲染到文本末尾**，只有栅栏符本身没到齐（一两个反引号）时才会被当普通文字 → 答句按 CommonMark 实际行为改写，避免与评分点自相矛盾（代码实现本身无误，未改） |
| AGT-152 | 答句写「内存只保留最近 N 条完整消息对象」，实现 `loadOlder` 只向前拼接、从不淘汰，滚动越久驻留消息越多 → 引入窗口上界 `maxResident`：`loadOlder` 向上分页后超界则淘汰「新」的一端并记 `newerCursor`，新增 `loadNewer()` 把被淘汰的新端再拉回（窗口前移时淘汰最旧的一端），被淘汰的一端只留游标、按需分页再取；答句同步说明窗口上界与游标策略 |
| AGT-157 | 答句「升级层：裁判置信度低**或涉及业务红线**时交人工」中「业务红线」未建模，代码只有置信度 < 0.6 一条 → 入参新增可选 `redLines`，命中问题/双方结论中的红线关键词直接升级人工（不依赖裁判置信度），并附双方论据入人工队列 |
| AGT-159 | ① `concurrency` 注册后无人读取、`workerLoop` 串行处理 → 新增 `WORKER_LIMITS` + 固定大小并发池 `poolRun`，注册即生效；② `aliveAt` 只在注册时写一次、没有心跳 → 新增 10s 心跳定时器刷新 `aliveAt`（并返回注销函数清理定时器与并发上限）；③ 答句的「任务亲和性 / 会话哈希一致性路由」完全没建模 → 新增 `workerStream(cap, workerId)` 亲和专属队列：`dispatchTask` 按 `agent:session-owner` 把已固定的会话任务定向投递到该 worker 的专属队列，首次领用该会话任务的 worker 负责认领并固定归属；④ 答句同步补齐落地形态 |
| AGT-160 | 答句的 memo key 是「prompt 模板版本 + 输入哈希 + **工具集版本**」，代码的 key 是 `model + promptVersion + input`（工具集变化不会让缓存失效）→ `llmKey` 改为 `promptVersion | 输入哈希 | toolsVersion | model`，`memoLlm` 增加 `toolsVersion` 参数（默认 `'v0'`） |
| AGT-162 | ① 答句写「连接级 `statement_timeout`」，代码用 `SET LOCAL`（事务级）→ 改为会话级 `SET statement_timeout`（随连接复用保持），与答句口径一致；② 答句「探索性查询（EXPLAIN/小样本）自动执行」里的 `EXPLAIN` 会被校验器直接拒绝 → 校验器放行 `EXPLAIN` 前缀（剥前缀后按 SELECT/WITH 校验），但拒绝 `EXPLAIN ANALYZE`（会真实执行语句）；③ 答句同步补 EXPLAIN 口径说明 |
| AGT-173 | `avgLogprob` 拿不到时按 0 处理 → 相当于「置信度最高」，置信度闸门 fail-open（拿不到置信度反而直接放行学生模型，与「置信度低升级教师」的级联路由方向相反）→ 缺失时按 `-Infinity`（fail-closed），必定升级教师 |

## 3. 不改 / 台账滞后（0 条）

本批 15 条存疑逐条读卡后，均属「确定缺陷 / 答文与代码口径不一致 / 缺实现 / 边界错误」，故全部修复，无「不改维持」条目；15 个卡号全部实读存在，无台账滞后条目。

## 4. 验证与提交

- **局部语法校验**：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g140.txt` → `touched 15 blocks 15 fails 0`。
- **实抽代码冒烟**：`NODE_OPTIONS= node /tmp/tg140.mjs` → `ALL OK (15 cards)`。从卡片代码块实抽执行，覆盖本批全部 15 张改动卡，逐卡断言要点：
  - AGT-1231 `tickOf` 按 tickMs 分桶、同 tick 同用户合并去重为一次下发、该 tick 二次 flush 为空、跨 tick 独立成批；
  - AGT-1241 部分重叠（A[0,10]+B[5,15]）self = 0 且 mode=parallel、串行 self = 0、leaf self = total；
  - AGT-1243 缺 4 个连续 seq 不挂起、缺 5 个连续 seq 才挂起、正常路按到达序合流；
  - AGT-1283 最长队列的会话先起、同会话串行（t1 结束才起 t2）、跨会话并行（t2 启动时 t3 仍在跑）、执行结果回填到顺序数组；
  - AGT-129 系统提示不进摘要输入且原样保留、上一轮摘要不进摘要输入、工具轮 tool_call 与 tool_result 不被拆开、第二轮压缩仍排除旧摘要且 `prev` 带上一份摘要；
  - AGT-145 连续两次 applyChange 后只剩新版本、`filterFresh` 只召回当前版本（版本别名）、未生效版本与旧版本落 stale；
  - AGT-146 向量路命中后证据文本包含前后相邻行（`sales#0`/`sales#2`）；
  - AGT-148 锁定态下 append 不补偿 scrollTop、prepend 补偿 delta（scrollTop 0 → 50）；
  - AGT-149 未闭合栅栏被补齐闭合标记、`activeBlock` 正确标记活跃块、闭合后不再活跃；
  - AGT-152 连续向上分页后驻留消息数始终 ≤ `maxResident`、被淘汰的新端可经 `loadNewer` 拉回；
  - AGT-157 命中业务红线直接 `by:'human'`、未命中走裁判层 `by:'judge'`；
  - AGT-159 注册同时建共享队列组与亲和专属队列组、心跳定时器刷新 `aliveAt`、已固定会话的任务定向投递到该 worker 队列、并发峰值不超过注册上限 2；
  - AGT-160 同 key 命中 memo（底层调用次数不增）、工具集版本变化即失效、输入变化即失效；
  - AGT-162 `EXPLAIN SELECT` 放行、`EXPLAIN ANALYZE` 被拒、多语句与注释截断被拒、LIMIT 强制注入、连接级 `SET statement_timeout`（不含 `SET LOCAL`）；
  - AGT-173 有置信度直接返回学生模型、缺 `avgLogprob` 时 fail-closed 升级教师。
- 本批仅改动 g140 分配批次内的 15 张卡片文件，未触碰台账、组清单、其它批次卡片、其它编号报告与公共脚本。
- 未执行任何 git 写操作（`git add/commit/push/checkout/reset`），提交由主会话「前端1」统一串行完成。
