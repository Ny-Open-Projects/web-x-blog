# REPORT-P4-DOUBTS-113：P4 存疑逐条裁决 第一百一十三批（g190）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g190 仅 **1 条**存疑（「本组题面」：破折号与跨卡引用归收尾链接终验）；组文件 `groups/g190.txt` 共 **45 张**卡，位于 `07-架构与设计/`。
- 台账条目为「未改」且理由成立，但按 P4 口径**不能只凭台账交差**：本批把组内 **45 张卡全部实读代码 + 批量实抽执行**（`/tmp/probe190.mjs` 批量探测：44 张可执行、0 语法/类型/运行时错误，ARC-259 文件已不存在），再逐张人工核对语义，独立裁决出 **14 张真缺陷**。
- 组内共 9 张 TypeScript 卡，额外用 **tsc 4.2.4 `--strict`** 逐张做类型级校验（`/tmp/tsc190_all/`），补出「类型写错但运行时测不出来」的缺陷。
- 修复后冒烟覆盖 14 张改动卡（`/tmp/tg190.mjs`），`ALL OK`。
- 本批**未跑全库复扫**（由主会话统一串行执行），仅做本批局部语法校验与实抽冒烟。

## 2. 修复清单（14 张）

| 卡片 | 修复点 |
|---|---|
| ARC-257 | **调用了不存在的 API `perf.resourceEntries()`**：`performance` 上没有 `resourceEntries()` 方法（标准取法是 `performance.getEntriesByType('resource')`），该行一执行就抛 `TypeError`，白屏事件连同资源明细一起上报失败。→ 改为 `performance.getEntriesByType('resource')`；答文补「资源加载明细用 `performance.getEntriesByType('resource')` 取」 |
| ARC-263 | **冻结期三档只判了中间一档**：`calendar` 定义了 `freezeFull`（T-3 起）与 `freezeNonFix`（T-7 起）两个区间，但 `canRelease` 只判断 `d >= freezeFull[0]` —— **T-7 那档（非必要变更冻结）完全没生效**，且 **T-0 当天（`freezeFull[1]`）仍走特批通道**，与答文「T-0 当天只允许预案执行，不允许任何新发布」直接矛盾。→ 按 T-0 → T-3 → T-7 顺序补齐三档判断；答文补「三档要在门禁里逐档判断（只判冻结起始日会漏掉 T-7 那档）」 |
| ARC-266 | **心跳必然误判假死**：`pongReceived` 从未被置为 `true`（没有 `ws.onmessage` 处理 pong），`heartbeat()` 里 `if (!pongReceived)` 恒成立 → **每 10s 就被判死重连**；且答文写「30s 心跳，2 次超时判死」，代码是 10s / 1 次；`heartbeat` 里 `ws.close()` 与 `ws.onclose` 会**双重调度重连**。→ 补 `ws.onmessage` 识别 pong、心跳轮次先置 `pongReceived=false`、改为 30s/连续 2 次未收到才判死、判死后统一由 `onclose` 调度重连；答文同步 |
| ARC-314 | **`size` 类型由错误表达式推导**：`size?: \`${keyof typeof API_DICT.size}\`` —— `keyof` 作用于数组类型得到的是 `"length" \| "push" \| ...` 这些**数组方法名**，不是 `'sm' \| 'md' \| 'lg'`，组件的 size 取值完全不受约束。→ 词典加 `as const`，类型改 `(typeof API_DICT.size)[number]`（tsc 类型断言验证：修前 `TS2344`，修后通过）；答文补推导方式 |
| ARC-359 | **`clamp` 未定义**：`healthScore` 里对每个分项调 `clamp(s[k], 0, 100)`，但全卡没有这个函数 → 首次调用即 `ReferenceError`，整个健康分体系跑不起来，答文讲的「0~100 归一 + 权重合成」全部落空。→ 补 `clamp` 定义；答文补「加权前每个分项要 clamp 到 0~100」 |
| ARC-369 | **断网时缓存兜底完全失效**：`init()` 里 `this.apply(await fetchConfig(...))` 无 try/catch —— 断网时 fetch 抛错直接冒泡，**`this.cache` 只在 apply 之后才有值**，本地快照读不到、订阅也没注册；此外类里调用 `this.apply(...)` 但**从未定义 `apply` 方法**。→ 补 `apply` 方法（合并配置并写缓存）、拉取加 try/catch 兜底（失败保留快照并注册推送）；另补 `effectiveAt` 定时生效判断（答文提到「生效时间」但代码没实现）；答文同步 |
| ARC-374 | **一条冲突中断整条队列重放**：`catch` 里用 `return resolveConflict(item)` / `return scheduleRetry(item)` —— `return` 直接结束整个 `replayQueue`，**该条之后的离线写操作全部不再重放**。→ 改 `continue`，冲突/失败只影响当前条目；答文补「重放循环要 continue 而不是 return」 |
| ARC-447 | **关键依赖失败被静默降级为 `undefined`**：`Promise.allSettled` 后直接取 `goods.value`，关键依赖失败时该值为 `undefined` 却照常返回，**不会走 500**，前端拿到 undefined 字段却不知道是兜底。→ 关键依赖 `status === 'rejected'` 时显式 `throw goods.reason`；答文补「关键依赖失败要显式抛出走 500」 |
| ARC-451 | **非法状态直接抛异常**：`machine.states[state][event]` 在 `state` 非法时访问 `undefined[event]` → `TypeError`，与答文「非法转移原地不动」相悖。→ 改可选链 `machine.states[state]?.[event]`；答文补「非法状态当『无转移』而不是抛异常」 |
| ARC-566 | **引用计数/消息路由/订阅快照三项能力全缺**：`dispatch` 只把消息 push 进 `s.queue` 却**从不消费**（消息永远滞留，组件收不到）；`#subs` 注释声明了 `refCount` 但**没有任何引用计数与退订逻辑**；答文提到的「订阅快照」方法不存在。→ 补 `subscribe`（含引用计数增减与归零清理）、`dispatch` 消费队列并路由给 handlers、补 `snapshot()`；答文补 |
| ARC-596 | **`await` 优先级导致过滤在 Promise 上执行**：`await idb.getAll('uploadQueue').filter(...)` 实际解析为 `await (idb.getAll(...).filter(...))` —— `.filter` 先被调用在 **Promise 对象**上 → `TypeError: ...filter is not a function`，恢复流程整体失败。→ 先 `await` 取数组再 `filter`；并补「文件已变更清空分片进度后要 `persistQueue()` 落盘」（否则重启后又用旧进度）；答文同步 |
| DP-003 | **注释与实际输出不符**：注释写 `// a\tb\n1\t2`（含表头），但实现 `data.map(row => Object.values(row).join('\t')).join('\n')` **不输出表头**，实际是 `1\t2`。→ 注释对齐为 `// 1\t2（该实现不输出表头）`；答文补「注释要与实际输出一致」 |
| DP-004 | **`Item` 类型从未定义**：ISP 示例里 `interface ListProps { items: Item[] }` 与 `EditProps` 都引用 `Item`，全卡没有该类型定义 → **整块 TS 编译不过**（tsc 报 `TS2304`）。→ 补 `interface Item { id: string; title: string; }`；答文补「示例里的 `Item` 类型要一并给出」 |
| DP-006 | **速查表漏了答文点名的两类**：答文列「创建型 5 种」含**抽象工厂**、「行为型 11 种」含**解释器**，但 `gofInFrontend` 对象里两者都缺（创建型只有 4 项、行为型只有 10 项）→ 补 `抽象工厂`（多端 UI 套件 / 多主题产品族）与 `解释器`（规则引擎 / 表达式求值 / 模板解析）；答文同步 |

## 3. 不改清单（31 张）

| 范围 | 裁决 |
|---|---|
| 本组题面（台账条目） | 题面破折号、跨卡引用均为原文，归收尾链接终验，不改 |
| ARC-257/263/266/314/359/369/374/447/451/566/596/DP-003/DP-004/DP-006 之外的 31 张 | 逐张实读代码与答文核对，**未发现口径冲突或运行时缺陷**，维持。其中：ARC-303（实体建模 DSL）、ARC-320（typedoc → API 表）、ARC-353（告警规则与抑制）、ARC-369 组外卡、ARC-375（Edge AB 分桶改写）、ARC-377（分片直传 + 并发池）、ARC-388（宽表归一化 store）、ARC-411（渲染管道打点）、ARC-414（多级降级链调度）、ARC-415（统一 token 管理器）、ARC-423（灰度分桶 SDK）、ARC-430（价值账本）、ARC-452（迷你规则引擎）、ARC-457（宏录制回放）、ARC-460（涉账幂等 + 版本冲突）、ARC-470（一页纸图数据结构）、ARC-485（归一化树半选冒泡）、ARC-501（评论乐观发表）、ARC-503（活动页 schema）、ARC-510（选点状态机）、ARC-525（活动日历状态驱动渲染）、ARC-537（实时推送乱序丢弃 + 合帧）、ARC-274（楼层 ErrorBoundary + 数据隔离）、DP-002（SRP 正反例）、DP-005（DIP 构造器注入）、DP-007（过度设计 + 组合优于继承）、DP-010（单例 + 观察者）、DP-012（单例降级为默认注入）、DP-015（工厂方法 vs 简单工厂）逻辑与答文一致 |
| ARC-259 | 台账/组清单提到但**文件已被 `31d37eacd` 物理删除**（`git log --diff-filter=D` 可查），记为**台账滞后**，不新建卡片 |
| ARC-281 | 特性开关与 AB 实验的区别（纯概念卡，无代码缺陷） |
| ARC-320 / ARC-303 / ARC-411 等卡中的 `report` / `today` / `ping` / `api` 等未声明辅助名 | 全语料统一的**示意简写风格**（占位外部依赖），非卡片缺陷，不改 |
| ARC-314 的 `HTMLAttributes` | React 库类型，语料统一不 import React，属示意简写；tsc 复查时以本地 stub 补齐后通过，不改 |
| DP-004 的 `Promise<JSON>` | 初判为「JSON 是命名空间不能当类型」，经 tsc 4.2.4 实测**可正常编译**（`lib.es5.d.ts` 定义了 `JSON` 接口）→ **撤销该项修改**，维持原样 |

## 4. 验证

- **局部语法校验**（仅本批 touched 文件）：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g190.txt` → `touched 18 blocks 18 fails 0`（14 张卡 + 4 张因多段补丁重复计入）。
- **实抽代码冒烟**（`/tmp/tg190.mjs`，14 张改动卡全覆盖）：ARC-257（空容器上报白屏、资源明细来自 `performance.getEntriesByType`）；ARC-263（T-7 只放行 fix / T-3 特批需双签 / T-0 当天一律拒绝 / 非冻结期走 CI）；ARC-266（持续回 pong 永不重连、连续 2 次无 pong 判死且**只重连一次**）；ARC-314（**tsc 类型断言**：`NonNullable<ButtonProps['size']>` 严格等于 `'sm'\|'md'\|'lg'`，且反证修前的 `keyof typeof` 写法报 `TS2344`）；ARC-359（全达标 100 分、1% 错误 96 分、极端指标 clamp 后 0 分）；ARC-369（断网 init 不抛错、仍注册推送、回落默认值、在线生效远端、`effectiveAt` 未到不生效/已过则生效）；ARC-374（a、c 正常删除，**b 冲突不挡住 c**）；ARC-447（非关键失败给兜底并标 `degraded`、关键失败 reject）；ARC-451（合法转移、guard 不通过原地不动、**非法状态原地不动而不抛异常**）；ARC-566（消息路由给所有 handlers、引用计数 2→1、退订 handler 不再被调用、无订阅者记 `orphan-msg`、快照可用）；ARC-596（**resume 不再抛 `.filter is not a function`**、文件变更清空进度且落盘、重新入队）；DP-003（tsv 输出 `1\t2` 与注释一致、注册新格式不改老代码、不支持格式抛错）；DP-004（**tsc `--strict` 干净通过**，且反证去掉 `Item` 定义会报 `TS2304`；运行期 CacheFetcher 二次请求命中缓存不再打网络）；DP-006（创建型 5 种 / 结构型 7 种 / 行为型 11 种，含抽象工厂与解释器）→ `ALL OK (14 cards)`。
- 冒烟过程中修正的 4 处失败均为**测试脚本自身问题**，未因此改动卡片：① `Equal` 类型断言未剥 `undefined`（改用 `NonNullable`）；② 坏例 tsc 报错文本不含类型别名名（改匹配错误码 `TS2344`/`TS2304`）；③ ARC-447 期望值写成「成功路径也带 degraded」（改为让营销依赖失败验证兜底路径）；④ ARC-566 误以为退订一个 handler 后该 topic 全部退订（实际另一个 handler 仍应收到）。
- 另有 2 处**自身误判已回退**：① DP-004 的 `Promise<JSON>` 经 tsc 实测合法，不算缺陷，撤销修改；② ARC-566 的 hook 名先改名 `useTopic` 又改回 `use`，只保留缺陷修复、不扩大 API 面。
- 探测脚本本身也修正了 1 处假阳性：esbuild 会把 `export default` 转成 `export { x as default }`，原剥离正则未覆盖该形式，导致 ARC-375/421 被误报语法错误。
