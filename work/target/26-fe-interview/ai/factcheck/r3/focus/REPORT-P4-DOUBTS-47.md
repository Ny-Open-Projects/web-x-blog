# REPORT-P4-DOUBTS-47：P4 存疑逐条裁决 第四十六批（g124）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g124 共 **12 条**存疑（TST-609、TST-622、TST-637、TST-653、TST-662、TST-680、TST-692、TST-700、TST-702、TST-708、TST-713、TST-714），全部位于 `16-自动化测试/`；组文件共 45 张卡。
- 逐条读卡裁决：**确定缺陷/口径不一致修复：12 张卡**（全部）；无「不改」项。其中 TST-637（台账 P4 未标注需人工读，台账行内文本被换行截断）按卡片实读裁决为分位数下标边界缺陷并修复；TST-708 为 P1 明确错误信号，修复 TTL 惰性清理。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9401 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg124.mjs`，JS 块直接 AsyncFunction 注入 stub），覆盖 12 张改动卡，`ALL OK`。

## 2. 修复清单（12 张）

| 卡片 | 修复点 |
|---|---|
| TST-609 | 三条规则正则无词边界（`new Date(` 会误中 `NewDate(` 等子串），且整行直接匹配会命中 `//` 注释里的写法 → 三条规则加 `\b` 词边界（`\bnew\s+Date\s*\(`、`\bMath\.random\s*\(`、`\blocalStorage\.`）；新增 `stripLineComment` 按引号感知剥离行尾 `//` 注释（跳过字符串内 `//`，避免 URL 被截断），纯注释行跳过；答文同步口径 |
| TST-622 | `take()` 删除自身后对 `dependents` 无条件 `indeg.set(id, indeg.get(id) - 1)`：后继已取出或不在图中时 `undefined - 1 = NaN` 写入入度表，永久残留并让 `hasCycle` 误报；`hasCycle` 仅以「有剩余且无就绪」判断卡死态，且 Kahn 语义不完整 → `dependents` 更新前做 `indeg.has(id)` 存在性检查；`hasCycle` 改为对入度表副本做 Kahn 拓扑消解（数组头指针 O(V+E)，不修改真实状态），`done < indeg.size` 即存在环；答文改为「Kahn 拓扑消解检测环，发现环即抛错」 |
| TST-637 | P50/P95 用 `s[Math.floor(len*p)]` 取下标：n=4 时 P50 取到第 3 个（索引 2）偏大、n=20 时 P95 取到最后一个（索引 19）而非最近秩索引 18，且 `\|\| 0` 混入占位 → 抽 `quantile(sorted, p)` 用最近秩法 `ceil(p*n)-1` 并钳制到 `[0, n-1]`，空数组返回 0；答文补分位口径 |
| TST-653 | `suspectRank(changes, delta)` 的 `delta` 参数从未使用；`bisectVerify` 的 `bad` 阈值语义无注释、末端未越界时仍返回最后一条 → `delta` 作为本次观测回归幅度归一影响分（`Math.max(Math.abs(delta), 1e-6)` 防除零），叠加关键路径权重并保留 3 位小数；`bisectVerify` 加完整注释（commits 时间升序、`run` 返回越小越好的指标、`bad` 为阈值）并在末端 `run <= bad` 时返回 `null`（无回归），否则返回首个越界提交；答文同步说明 delta 归一 |
| TST-662 | `mutate` 用 `src.replace(m.from, m.to)` 每个算子只替换首处，多出现位置被丢弃；`eval` 演示无口径说明 → 改为按 `indexOf` 循环对**每个出现位置**各生成一个变异体（单点变异，切片拼接不改原串）；`eval` 演示行加注释「仅示意，真实评估器应在沙箱/子进程运行」 |
| TST-680 | `results.sort(...)` 原地排序导致返回的 `results` 也被改写成按 rate 升序，消费方拿到的组合顺序与模型×温度生成顺序不一致；答文把「单组合通过率」写成「稳定性比例」 → `worst` 改为 `[...results].sort(...)` 拷贝排序；答文改为「单组合通过率 = runs 次全一致且等于 expected 的 case 占比；全部组合通过率 ≥0.9 判稳定，并输出最差组合」 |
| TST-692 | `toLocaleString(...a)` 在指定 tz 时只传 `{ timeZone: tz }` 丢弃原 locale 与其它选项（且对象被放在 locales 位）；`dstOffset` 用 `getTimezoneOffset()*60000` 取决于运行机器本地时区而非 `dateStr`/目标时区 → `toLocaleString(locales, options)` 合并 `{ ...(options \|\| {}), timeZone: tz }` 保留 locale/选项；`dstOffset(dateStr, timeZone = 'UTC')` 改用 `Intl.DateTimeFormat` 取目标时区本地时间分量再换算相对 UTC 偏移毫秒（如 Asia/Shanghai → +28800000，纽约 1 月 -5h / 7 月 -4h 夏令时自然体现），与运行机器时区无关；答文同步 |
| TST-700 | `metrics` 只在注入后判断一次，未按 `durationMs` 周期观测（与答句「周期观测」不符）；`recovered: active.length === 0` 使 stable（注入仍生效）时 recovered 为 false，语义实为「是否已回滚」；未知注入类型直接 TypeError → 新增 `_violated(m)`/`_rollback()`；`run` 改为按 `sampleMs` 周期循环观测 `metrics`（支持函数或快照对象），越界即 `aborted` 止损、到期即结束；无论稳定或止损都在结束时回滚注入，`recovered` 表示回滚后无残留注入（成功/超时 undo 异常不影响时间线）；`blocked` 也记录时间线并返回 `recovered: true`；未知 `type` 显式抛错；答文补流程与 recovered 语义 |
| TST-702 | 规则的 `assert` 字段完全未参与校验（只评估 `when`，when=false 记违规，与常见 when/then 条件语义相反）；且 `tags.includes('P0')` 点号写法原正则根本不匹配（靠 false 兜底恰好让示例「自洽」） → `evalExpr` 支持 `field op value` 与 `field.includes('x')` 两种受限表达式（解析失败显式抛错），操作符含 `>= <= === > < includes`；`lint` 语义改为「`when` 为适用条件、`assert` 为必须断言，仅 when 真且 assert 假时记违规」，违规项附 `reason`；示例改为带 `when + assert` 的 COV 规则；答文补规则语义 |
| TST-708 | P1：幂等 Map 只读时过期删除、无上限清理（过期条目堆积导致 Map 无界增长，题目「窗口内」语义不完整）；`_bucket` 在 `now < b.ts`（时间回退）时会补出负令牌；`allow` 只探测不扣减的口径未在答文说明 → 构造新增 `maxIdem = 10_000`；新增 `_pruneIdem(now)` 超阈值时惰性清理过期记录，`acquire` 入口调用；`_bucket` 补充量用 `Math.max(0, now - b.ts)` 防负补充；答文补 TTL 窗口 + 惰性清理口径 |
| TST-713 | 紧急豁免（emergency && approved）直接令 `executed` 为空，连最低限度检查也不做 → 门禁新增 `minimum: true` 标记（commit lint / mr unit / release smoke），豁免只作用于非 minimum 门禁，minimum 门禁始终执行；补 `integration`、`smoke` 门禁使 MR/发布阶段示例可见部分豁免；demo 改为打印完整结果；答文补最低限度门禁口径 |
| TST-714 | `unattributed` 只进 `shared` 汇总、未参与按比例分摊（与追问钩子「公共用例集算谁头上」脱节） → `attributeCost` 把未归属成本归集为共享池后按各团队自身用量占比二次分摊，输出 `teams[t] = { own, sharedShare, total }`；仅当无任何团队可分摊（`totalOwn === 0`）时 `shared` 挂账保留待人工处理；答文补共享成本分摊口径 |

## 3. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9401 fails 0`。
- 从卡片实抽代码执行冒烟（TST-609 行注释/字符串内 `//`/`NewDate` 子串/`testability-ignore` 均不误报，三类规则行号与 fix 正确；TST-622 拓扑取出顺序、ghost 后继不产生 NaN 入度、`indeg.has('ghost')` 为 false、环检测可重复且不修改状态、环下 `take` 抛错；TST-637 4 条耗时 P50=20/P95=40、单条 P50=P95=5、空输入 `{}`、durations 已删除、最近秩边界 n=2；TST-653 delta 归一打分排序、delta=0 无 NaN、bisect 首个越界/无回归 null/双提交；TST-662 三个变异体分别只改单个 `>` 或 `+`、无算子返回空、存活/杀死/空集合统计；TST-680 四组合生成顺序不被最差排序污染、rate 与 worst 正确、全通过时 stable true；TST-692 上海 +8h、纽约 7 月 -4h / 1 月 -5h、UTC 0、FakeDate now/构造偏移与 restore、toLocaleString 覆盖时区并保留 locale（`8:00:00`）；TST-700 stable 多次采样后清理回滚、stopped 立即回滚 aborted、blocked 不注入、未知类型抛错；TST-702 两条规则三条用例收集全部违规且 reason 正确、点号/双引号/比较符解析、非法表达式抛错；TST-708 幂等不重复扣、TTL 过期重扣、allow 不扣减、惰性清理后 idem.size=1、时间回退不补负；TST-713 各 stage 紧急/非紧急/未审批的 executed 与 bypassed；TST-714 单团队共享分摊、多团队按占比分摊、仅未归属挂账）：`ALL OK`。
- 精确提交本批 12 张卡 + 本报告，未带入工作区其他未提交改动。
