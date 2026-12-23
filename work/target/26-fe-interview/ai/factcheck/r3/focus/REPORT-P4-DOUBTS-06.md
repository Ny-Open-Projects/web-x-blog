# REPORT-P4-DOUBTS-06：P4 存疑逐条裁决 第五批（g063~g070）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g063~g070 的 `P4-未标注需人工读` 共 **55 条**（`BLD-084/151` 为合并条，覆盖 56 张卡；`SCN-802` 存疑映射到承接卡 `SCN-852`）。
- 逐条读卡裁决：
  - **确定缺陷修复：50 张卡**（另为 SCN-852 联动给 SCN-837 补 `cancel` 接口，合计改动 51 张卡）。
  - **已处理：3 张卡**（`REPORT-P4-FIX-01.md` 清单内：SCN-594、SCN-743、SCN-846）。
  - **误报：1 张卡**（SCN-643，卡片现状已含 `actFor` 委托三重校验）。
  - **不改/维持通过：2 张卡**（BLD-084、BLD-151，SWC 配置方向正确，仅版本号细节会随版本漂移）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 对改写过的关键逻辑（SCN-740 ISO 周、SCN-748 缺口检测、SCN-842 缓存恢复、SCN-900 卡方零期望桶）做了 node 冒烟验证通过。

## 2. 修复清单（50 张）

### 02-框架与业务：V3（2 张）

| 卡片 | 修复点 |
|---|---|
| V3-542 | `copy()` 连续调用未清上次复位定时器，1.5s 内二次复制被旧 timer 提前置 false → 保存 `resetTimer` 先清再设，`onScopeDispose` 清理 |
| V3-548 | `load()` 命中 `scriptMap` 无条件标 `done`，共享 promise 仍在加载时状态错 → 命中先置 `loading` 再 `await`，失败时删 map 允许重试 |

### 03-场景实战：SCN（38 张）

| 卡片 | 修复点 |
|---|---|
| SCN-128 | 无 seq 快照用 `this.seq + 1` 自增会推高 seq 丢弃后续推送 → 按快照 seq 对齐，不回推本地已收序号 |
| SCN-1297 | `US_TAX` 按州键却用国家索引恒取 0 税率 → 税率表维度对齐国家（州级税率由聚合/入参提供） |
| SCN-143 | `board.indexOf(cardId, from)` 板对象无此方法，原位不动短路永不生效 → 改按来源列有序 id 数组判断 |
| SCN-416 | 回滚基准取 sync 时快照在多窗口合并后失真 → 记录用户操作前基线，失败按基线回滚；幂等键按操作意图生成 |
| SCN-448 | `refreshVisible` 引用未定义 `l.condHit` 恒 falsy → 按规则条件现场求值 `visible` 集 |
| SCN-456 | `wouldCycle` 无 `seen` 集菱形依赖指数级；`dependents` 全图遍历 → 反向索引 + 带 visited 的 DFS + 拓扑输出 |
| SCN-434 | 离线兜底缓存码被重新 `cache()` 延长 60s 窗口 → 区分服务端新签与缓存兜底，仅新签重写缓存与定时器 |
| SCN-481 | 关键路径用后继 ES 近似 LF，并行浮动路径误判 → 真正反向 LS/LF 回推，按总时差为 0 判定关键 |
| SCN-489 | MutationObserver 只观测 body childList，水印自身 style 篡改不可见 → 同时观测 el 属性，还原样式并上报 |
| SCN-496 | `successRate * 100` 假设 0~1 口径，百分数上游会爆表 → `to100()` 兼容两种口径并 clamp |
| SCN-501 | `agg(group)` 依赖 `group.key` 隐式契约；sla 缺失时比较 NaN 语义未处理 → 显式传 key、缺失标 unknown |
| SCN-541 | 查询 FAIL 也置 `DONE`、超限 `stop()` 伪造 DONE 与返回值不一致 → 区分 DONE/FAILED/MANUAL_CHECK，返回值与状态机一致 |
| SCN-544 | 中英文 name 分支死三元；UTF-16 length 脱敏 emoji 位数不准 → `Array.from` 按码点计数 |
| SCN-567 | `TOKEN_USED/EXPIRED` 递归重验无上限 → 加最大重验次数，超限返回失败 |
| SCN-591 | `withTimeout` 的 timer 不清理；fallback 状态从未置位 → `finally` 清 timer，降级链耗尽置 fallback |
| SCN-596 | 补令牌 `setInterval` 永不清理；dedup Map 无淘汰 → 补 `destroy()`，dedup 按时间淘汰 |
| SCN-602 | level=0 无感却落 slider、level=3 越界回退 slider → 分级链对齐，0 级无感签发，越界取最高级 |
| SCN-637 | 孤立/不可达节点 layer 为 undefined 致 NaN；纯环子图崩 → Kahn 拓扑序最长路径分层，所有节点默认 0 层 |
| SCN-645 | `persist()` 从不自动调用，刷新 restore 拿到旧值 → 计数变更即持久化，restore 后回写 |
| SCN-647 | `cancel()` 只 abort 首屏 controller，idle 队列请求不可取消 → 独立 idle AbortController，取消清队列并 abort |
| SCN-648 | for 循环每层末尾必 return，每次只升 1 层 → 按 `escalateLevel` 逐层累加，超 maxLevel 或解析失败进人工池 |
| SCN-697 | `stop()` 不移除 pointerdown/keydown/visibilitychange 监听 → 命名处理器并在 stop 中全部摘除，补 `stopped` 守卫 |
| SCN-699 | 回升无「持续 10 分钟」门槛，抖动易降升震荡 → 降级 5 分钟 / 恢复 10 分钟持续桶计数，最低档上报人工 |
| SCN-700 | 隔帧轮替奇数帧全量处理，帧预算失效 → 每帧固定处理 `maxPerFrame` 个，游标轮替 |
| SCN-740 | 周 key 用 UTC 年而非 ISO 周年，跨年周归属错；`isoWeek` 未定义 → 内联 `isoWeekInfo`，用周四所在年作周年 |
| SCN-748 | `points.some` 逐点全量扫描 O(n²) → 先建 `Set` 时间索引 |
| SCN-787 | `ensureLoaded(..., { idle: true })` 的 idle 参数未用 → 空闲预载走 `requestIdleCallback`（带 timeout 兜底） |
| SCN-798 | MutationObserver 只观测 body childList，水印自身 style 篡改不可见 → 同时观测 layer 属性，发现隐藏/穿透失效即还原并上报 |
| SCN-837 | 配合 SCN-852：`onInput` 返回值补 `cancel()`，供编排层撤销引擎防抖定时器 |
| SCN-852 | `engine.onInput` 已起防抖 timer 又直接 `fire(q)` 双发请求 → 调 `guard.cancel()` 撤销定时器；补 `getServerVersion` 声明 `serverVer` |
| SCN-842 | `restore(entries)` 不校验 cap/TTL/ver，可恢复过期/旧版/超容数据 → 恢复时过滤过期与旧版本，只保留最近 `cap` 条 |
| SCN-848 | 第二个用例 `advanceTimersByTime(150)` 在输入前执行，时序与断言意图不符 → 逐字推进 30ms 后上屏，再推进防抖窗 |
| SCN-855 | 放行 token 拼进 `/buy?token=` URL query，日志/Referer 可泄露 → 改存 sessionStorage，购买页一次性消费 |
| SCN-850 | 双 rAF 在页面隐藏时暂停，`markResponse` promise 永不 resolve → 隐藏直接返回，并加 100ms 超时兜底 |
| SCN-892 | 单次 setTimeout 只判一次，恢复成功后不再布防 → `arm()/check()` 循环布防，恢复成功后重新武装 |
| SCN-893 | `priceGuard` 引用未声明 `serverVersion`、`fullRefresh` → 作为参数注入并给默认实现 |
| SCN-895 | `schedulePrefetch` 结果未写回 `prefetched`，命中分支无写入侧 → 预取成功写入、失败静默回退 fetch，idle 带 timeout |
| SCN-900 | `priceBucket/normalize/chiSquare/biggestShift` 未声明；零期望桶除零 → 卡内补齐示例实现，零期望桶按新价位大偏离计 |
| SCN-901 | `funnel` 为 null 时 `headline` 直接 TypeError → 缺失时 `achieved: null`，其余字段安全访问 |

### 04-工程化与构建：BLD（10 张）

| 卡片 | 修复点 |
|---|---|
| BLD-089 | `sed -i ''` 仅 macOS，示例未标平台差异 → 分别给出 macOS 与 GNU/Linux 写法 |
| BLD-146 | SVG inner 直接 `v-html` 注入未消毒，含事件属性可执行 → transform 内剥离 script 与 on* 属性，并补安全要点 |
| BLD-178 | `require('errors.yaml')` 原生 Node 不支持 YAML，双次 require 写法怪异 → 改 `yaml` 依赖 + `readFileSync` + `YAML.parse` 并声明前提 |
| BLD-188 | `readdirSync(..., { recursive: true })` 需 Node ≥ 18.17 未声明 → 注明版本前提与低版本替代方案 |
| BLD-207 | 跨卡引用编号无法核验；names 字段作用表述偏简化 → 去无法核验编号，改写为 names 数组 + mappings 名字索引配合还原 |
| BLD-209 | 示例 `const a = () => b()` 与「函数提升能跑」不一致 → 注释改为「函数声明提升 / const 箭头不提升，取决于访问时机」 |
| BLD-235 | `scanSyntax/detectDuplicateInstances/targetsInclude` 未定义且未标注伪代码 → 代码块注明为产物检查工具伪代码接口 |
| BLD-212 | 未提 thread-loader 已被 webpack 官方标记 deprecated → 代码注释补充 deprecated 与新项目选型建议 |
| BLD-164 | `terserOptions.ecma` 与 browserslist 数值目标换算关系缺失 → 补年份换算示例与映射表思路 |
| BLD-183 | 小程序 npm 构建 vs 源码引用差异未展开；exports 条件命中未说明 → 补两条路线差异与 main/require 指向 CJS 说明 |

## 3. 已处理（3 张）

- `REPORT-P4-FIX-01.md` 清单内（复核确认已解决）：`SCN-594`（params 补 `quiz`、轮换排除最近两次）、`SCN-743`（首步 users=0 除零防御）、`SCN-846`（未注册类型默认 5min 阈值）。

## 4. 误报 / 不改（3 张）

- **误报**：`SCN-643` —— 存疑称「自有角色命中后直接 allow，actFor 委托限额/有效期不校验」，核对当前卡片：角色校验 → 数据范围 → `user.actFor` 三重校验（禁链式/金额上限/有效期）→ 特批限额 → allow，委托校验完整，无需修改。
- **不改**：`BLD-084`、`BLD-151` —— `.swcrc` 示例字段与方向正确，`coreJs: "3.36"` 等版本号会随 SWC 版本漂移，属版本细节，维持通过。

## 5. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证（node）：SCN-740 跨年周 2025-12-29→W01-2026、2027-01-01→W53-2026 正确；SCN-748 连续缺口合并与时长统计正确；SCN-842 restore 过滤过期/旧版本且不突破 cap；SCN-900 零期望桶不除零且新价位按大偏离计。
- 精确提交本批 51 张卡 + 本报告，未带入工作区其他未提交改动。
