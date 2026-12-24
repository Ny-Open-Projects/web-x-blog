# REPORT-P4-DOUBTS-68：P4 存疑逐条裁决 第六十四批（g145）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g145 共 **6 条**存疑，卡号全部唯一，故实际覆盖 **6 张卡**：AGT-835、AGT-837、AGT-848、AGT-889、AGT-896、AGT-902。
- 卡文件分布：`22-Agent前端专题/02-Agent开发/`（全部 6 张）；组文件 `groups/g145.txt` 共 45 张卡。
- 逐条读卡裁决：**修复 4 张**（AGT-835、AGT-837、AGT-889、AGT-902）；**不改维持 2 张**（AGT-848、AGT-896）；**台账滞后 0 条**（6 张卡号全部实读存在）。
- 修复判定口径：仅对「确定缺陷 / 答文与代码口径不一致 / 缺实现 / 边界错误」下补丁；属业务取值、题面未规定的字段约定等自洽实现的条目不改，并在 §3 写明维持理由。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg145.mjs`：JS 块用 AsyncFunction 注入 stub，TS 块用 `esbuild.transformSync`），覆盖本批全部 4 张改动卡，`ALL OK`。

## 2. 修复清单（4 张）

| 卡片 | 修复点 |
|---|---|
| AGT-835 | `decodeJwt(req.headers.authorization)` 未做异常兜底：令牌**缺失或非法**时直接抛错冒泡到框架的错误处理，多半变成 **500**；而需求只约定了「缺失 400」，且非法令牌本质是客户端错误 → 中间件用 `try/catch` 包裹解码，非法令牌兜成 `400 / ctx.invalid_token`（不放行 `next()`），缺失仍走 `400 / ctx.missing`；需求与边界同步补「令牌非法也直接 400、不落 500」 |
| AGT-837 | 月度计数器键为 `quota:{tenant}`，**不按月重置**（需额外月切任务，否则月度配额跨月一直累加）→ 键名按月分桶：新增 `monthTag(now)` / `monthKey(tenant, now)`（`quota:{tenant}:YYYYMM`），Lua 里的计数字段由含义含混的 `month` 改名为 `used`（月份已在键名里），`checkAndDeduct` 与突发键（`{月度键}:burst`）统一走该键；`refund` 增加 `at` 参数，**跨月退还时退回当初扣减的那个月桶**而不是当月桶；需求与评分点同步补「月度按月分桶、跨月自动重置」 |
| AGT-889 | ① `attr.evidence?.length` 与 `attr.evidence.suspects` 两种形状混用：`evidence` 为对象（无 `length`）时会被误判成「无证据」而错误封顶置信；`evidence` 为 `undefined` 时 clue 分支读 `attr.evidence.suspects` **直接抛 TypeError** → `evidence` 统一归一成数组并算出 `hasEvidence`；② 评分点要求「证据引用必带」，而原实现无证据时照样可能产出 fix-draft/clue（无证据的线索） → 档位判定加上 `hasEvidence` 前置：**无证据一律 `need-human`**（有证据且 ≥0.8 → fix-draft；≥0.5 → clue；复现缺失则置信封顶 0.5 降级为 clue）；③ clue 分支的 `reasoning` 取模型契约里的 `hypothesis`（原代码取 `attr.reasoning`，契约字段名为 hypothesis，恒为 undefined），`suspects` 归一为数组 |
| AGT-902 | 答句「RRF 只用排名，天然免调参」与 AGT-910 评分点「说明 k 的作用」口径出入（RRF 仍有阻尼常数 k 与可选各路权重）→ 答句改为准确表述：RRF 只用排名、不吃两路分数量纲，省掉逐路归一化与权重调参，但仍保留阻尼常数 k（固定 60 即可、几乎不用调）与可选的各路权重；代码实现（`1/(k+i+1)` 累加、按分降序）本身无误，未改 |

## 3. 不改 / 台账滞后（2 条）

| 卡片 | 裁决 |
|---|---|
| AGT-848 | **不改维持**：台账指出「对照组负反馈为 0 时用的绝对下限 `DISLIKE_FLOOR = 0.02` 是本轮补的，取值需要按业务校准」。经读卡确认：需求原文是「`treat.dislikeRate ≥ ctrl×2`」，当 `ctrl.dislikeRate = 0` 时该式退化为「≥ 0」，任何非负值乃至 0 本身都会触发回滚（字面口径会误杀），代码改用绝对下限是**必要且已注释说明**的防护；`0.02` 属业务可调常量而非正确性缺陷，改与不改都不改变行为正确性，按「题面简化 + 与答文自洽」维持，不擅自改动业务取值。 |
| AGT-896 | **不改维持**：台账指出「占位符校验假定 schema 上有 `placeholders` 字段，题面没有规定字段名」。经读卡确认：`placeholders` 是本卡自定的模板变量清单约定，代码里以 `(match.schema.placeholders ?? [])` 容错读取——字段缺省时校验退化为「无缺失项」而非报错或误判，行为安全；题面需求③ 只要求「占位符完整性（模板变量不丢失）」，未规定字段名，代码与评分点自洽，属自定协议的实现细节，不构成缺陷，维持。 |

> 台账滞后：0 条（6 个卡号全部实读存在）。

## 4. 验证与提交

- **局部语法校验**：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g145.txt` → `touched 4 blocks 4 fails 0`。
- **实抽代码冒烟**：`NODE_OPTIONS= node /tmp/tg145.mjs` → `ALL OK (4 cards)`。从卡片代码块实抽执行，覆盖本批全部 4 张改动卡，逐卡断言要点：
  - AGT-835 非法令牌 → `400 / ctx.invalid_token` 且不放行 `next()`；缺租户 → `400 / ctx.missing`；缺令牌 → `400`；正常请求放行、`x-trace-id` 回带、`ctx` 已冻结；
  - AGT-837 Lua 内计数字段为 `used`（不再用 `month` 字段）、月度键形如 `quota:t1:YYYYMM`、突发键为 `{月度键}:burst`、月度超限走 `onMonthExceed` 策略、突发超限返回 `throttle + retryAfter`、退还按差额退回 `used` 字段、跨月退款退回 `quota:t1:202601` 原月份桶；
  - AGT-889 高置信 + 有证据 → `fix-draft`、中置信 + 有证据 → `clue`（reasoning 取 hypothesis、suspects 为数组）、`evidence: []` → `need-human`、`evidence` 缺失 → `need-human` 且不抛 TypeError、缺复现信息 → 置信封顶 0.5 且降级为 `clue`；
  - AGT-902 两路都命中的文档排第一、同一路内按名次递减、k 变化不影响「两路同现优先」的结论、混合检索确实同时调用两路并返回融合结果。
- 本批仅改动 g145 分配批次内的 4 张卡片文件，未触碰台账、组清单、其它批次卡片、其它编号报告与公共脚本。
- 未执行任何 git 写操作（`git add/commit/push/checkout/reset`），提交由主会话「前端1」统一串行完成。
