# REPORT-P4-DOUBTS-49：P4 存疑逐条裁决 第四十八批（g126）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g126 共 **15 条**存疑（TST-842、TST-850、TST-856、TST-859、TST-877、TST-882、TST-891、TST-894、TST-897、TST-900、TST-906、TST-914、TST-915、TST-917、TST-926），均位于 `16-自动化测试/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 11 张**（TST-850、856、859、882、891、894、897、900、906、915、917）；**不改 3 张**（TST-914、926 为示意/外部依赖；TST-877 台账描述与卡片内容错位）；**台账滞后 1 条**（TST-842 卡片已在去重提交 `31d37eacd` 物理删除）。
- 台账中 TST-859 行被换行截断，按卡片实读裁决。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9401 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg126.mjs`，JS 块直接 AsyncFunction 注入 stub），覆盖 11 张改动卡，`ALL OK`。

## 2. 修复清单（11 张）

| 卡片 | 修复点 |
|---|---|
| TST-850 | `new URL(uri)` 对畸形 http 串未捕获会直接抛错；`'self'` 白名单依赖未公开的 `policy.__self` → `new URL` 包 try/catch，解析失败退化为原始串比对不抛错；`'self'` 改读显式 `policy.selfOrigin`（兼容 `__self`）；答文补边界口径 |
| TST-856 | `body.ownerId` 缺失时静默放过不记 errors（无法判定归属被当成安全）；`limit` 未校验（0 时 worker 数为 0 静默不执行） → `limit` 必须正整数否则 RangeError；响应体非对象 / 缺 `ownerId` 均记入 `errors` 并附原因，仅 `ownerId` 存在且不等于 `selfId` 才记 `vulnerable` |
| TST-859 | 参数校验用 `<=`/`<` 无法拦住 NaN（NaN 比较恒 false）；`Number(null)=0` 把缺失的 content-length 当 0KB → 参数逐项 `typeof === 'number' && Number.isFinite` 校验；content-length 先判 `null/''` 再 `Number()`，非法/缺失回退默认 10KB |
| TST-882 | 权重完全未校验、和不为 1 时概率溢出到最后一类；`corrupt` 用 `{...res, data}` 丢弃 Response 方法且未污染原数据 → 校验 rate/maxDelayMs/各权重为有限非负数且权重和 >0，按总和归一化后抽取；`corrupt` 改为递归污染 JSON 字符串字段（`poison`），返回保留 status/headers 的对象并重写 `json()/text()` |
| TST-891 | `getState().expired` 在未 enable（expiresAt=0）与永不过期时恒 `Date.now() > 0` 为 true；`enable(NaN)` 被当成永不过期 → `expired = expiresAt > 0 && expiresAt !== Infinity && now >= expiresAt`；到期边界统一 `>=`；`enable` 校验 ttlMs 为有限数否则 RangeError；`remainingMs` 按未启用/永不过期区分 |
| TST-894 | 答句称重试间隔递增但实现无退避直接 continue；`shouldTrip` 触发后不计熔断次数而是短路时累加；`stats` 未对外暴露 → 新增 `baseDelayMs`（默认 20）实现指数退避 `baseDelayMs * 2^attempt`；`stats = { retries, trips, rejected }`，进入熔断即 `trips++`、短路拒绝记 `rejected++`；包装函数挂载 `wrapper.stats`，校验参数为整数且合法 |
| TST-897 | 回滚在 finally 中抛错会被外层 catch 捕获并把主结论覆盖成 `aborted`；`inject` 返回非函数时静默跳过无提示 → 内层 finally 用 try/catch 包住 `rollback()`，失败记 `rollbackError` 并 push `rollback-failed`，不再改写已得主状态；返回值不是函数时记录 `rollbackError`；外层 catch 仅在仍未得出结论时置 `aborted` |
| TST-900 | `run` 先注入后测 `before` 基线，baseline 与 during 都是故障期间指标导致稳态判定失真；`active.reverse()` 原地反转共享数组；`registerFault` 不校验函数 → 先 `observe()` 取注入前基线，再 `inject()` 注入，再 `observe()` 取故障期指标，记录 `steps`；回滚改为 `[...active].reverse()` 且只回滚函数；`registerFault` 非函数抛 TypeError |
| TST-906 | 嵌套路径 `k.kk` 在 diff 中仍用 `expected[p]` 顶层取值 → undefined 落到 `?? expected` 输出整个对象；`hasNil` 同理 → 新增 `valAt(obj, path)` 按点路径取值（`$` 返回原值），diff 与 hasNil 均改用它，一层嵌套 diff 精确显示字段值 |
| TST-915 | 非快照注释被 filter 后又追加到文件尾，原位置仍在 → 注释重复输出且位置改变；示例输出第二行 `exports[...]` 未注释导致代码块运行即 ReferenceError → 改为逐行 map：头注释替换、其它 `//` 注释原位保留、只做转义规范化，不再追加 `// preserved:`；示例输出行全部改为 `//` 注释并保留 `converted` 变量 |
| TST-917 | 正则写在模板字面量里 `\[`、`\s` 的反斜杠被当普通字符丢掉，`extractValue` 永远匹配不到值；删除+新增同键时合并文本取首匹配旧值导致合法更新误报；`removed` 删除的键未检测；`key` 未正则转义 → 改用普通字符串拼接 `new RegExp('exports\\[`' + esc + '`\\]\\s*=\\s*`([\\s\\S]*?)`;')` 并对 key 做正则转义；新增行与删除行分开解析，新增行优先取值，仅删除且期望还在的键报「快照被删除但用例期望仍存在」；注释行逐行过滤 |

## 3. 不改 / 台账滞后（4 条）

| 卡片 | 裁决 |
|---|---|
| TST-842 | **台账滞后**：卡片文件不存在，`git log --diff-filter=D` 确认已在去重提交 `31d37eacd` 中物理删除（重复卡），组清单未同步。无卡可修 |
| TST-877 | **台账描述错位**：台账写的是 `replacer __seen`，但当前卡 `calibrate`（置信度校准器）并无该 replacer；按卡实读 `calibrate` 的钳制/三档决策/统计与答文一致，无缺陷，不改 |
| TST-914 | 面试题双跑对比脚本标注为伪代码骨架，`snapshotFormat` 仅列两个示范字段属示意，答文已明确迁移三步法。维持 |
| TST-926 | `import Ajv`、`qiankunMount`、`test/expect` 为宿主/测试环境注入依赖，契约校验逻辑与答文一致，仅 `--check` 语法层通过属该题约定。维持 |

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9401 fails 0`。
- 从卡片实抽代码执行冒烟（TST-850 违规/self 放行/畸形 URL 不抛/旧 `__self` 兼容/格式错误/去重；TST-856 ownerId 越权、缺失与原始值记 errors、403 不记、并发 ≤ limit、limit=0 抛 RangeError；TST-859 参数 NaN/越界抛错、默认 10KB→100ms、204800B→2000ms、非法头回退、lossRate=1 必抛；TST-882 参数校验、权重归一化选取、corrupt 递归污染 json/text、fail/delay 分支与 delay 时长 50ms、rate=0 透传；TST-891 未启用 expired=false、TTL 到期自动回滚且 expired 保留、永不过期 remaining=-1、手动 disable 复位、重复 enable 重置 TTL、NaN 抛 RangeError；TST-894 参数校验、指数退避 10/20ms、耗时 3 次尝试、stats tripped/rejected、熔断短路不再调用 fetch、成功重置计数；TST-897 通过流程 steps、回滚抛错不覆盖 vulnerability-found、注入后观测抛错仍回滚并 aborted、非函数 rollback 记 rollbackError；TST-900 注册校验、未启用 skipped、基线在注入前、steps/事件顺序、回滚失败仅记 rollbackErrors、注入抛错 aborted；TST-906 顶层/嵌套路径 diff 与 hasNil 建议、非对象 `$`、25 差异截断 20 并标 truncated；TST-915 头替换+注释原位唯一+幂等+中文 emoji 键+三重反斜杠转义规范化；TST-917 期望未变 drift、合法更新、纯注释忽略、同键删旧加新不误报、快照被删、含正则元字符键名、残留键）：`ALL OK (11 cards)`。
- 精确提交本批 11 张卡 + 本报告，未带入工作区其他未提交改动。
