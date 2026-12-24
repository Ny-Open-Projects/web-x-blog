# REPORT-P4-DOUBTS-52：P4 存疑逐条裁决 第五十一批（g129）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g129 共 **38 条**存疑（WCN-402、404、405、407、408、411、412、413、414、419、421、423、426、428、430、431、436、438、439、441、444、445、446、449、450、451、453、457、459、460、461、462、465、466、467、470、473、474），均位于 `17-去框架化组件/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 14 张**（WCN-402、408、419、421、438、441、444、446、451、453、459、460、461、462）；**不改维持 24 张**。无台账滞后（38 张卡均在组清单内实存）。
- 台账 38 行全部标注「示意」，逐卡实读复核后：多数示意成立维持；其中 14 张存在「答文与代码口径不一致」「评分点宣称未实现」「真缺陷」三类问题，按规则修复。
- 本批只做局部语法校验与实抽冒烟，全库复扫由主会话统一执行。

## 2. 修复清单（14 张）

| 卡片 | 修复点 |
|---|---|
| WCN-402 | `queue` 排序键 `depth` 从未赋值（NaN 排序退化为注册序、排序成死代码）且 computed 重算后不向订阅者传播，答文宣称「传播到间接 effect」未闭合 → 删除 depth 死排序（同步移除 effect 节点未用的 `depth: 0`），`computed.run` 重算后值变化则向 `subs` 标脏并重新调度（跨微任务链式传播）；评分点批处理口径同步改写 |
| WCN-408 | `currentEffect` 单变量在嵌套 effect 结束后被内置 null，外层后续 `onCleanup` 丢失（评分点宣称「栈顶/后进先出」未实现）→ 改为 `effStack` 栈式上下文，run 前 push、finally pop，`onCleanup` 取栈顶；评分点语义随之成立 |
| WCN-419 | `stats.effectRuns/computedRuns` 无任何计数入口，写放大比恒 0、评分点「重算次数 topN」落空 → `instrument(node, kind)` 支持 `signal/computed/effect` 三类：signal 包 `set` 计写次数与 perNode，effect/computed 包 `run` 分别计数；评分点热点排行口径改为「写次数 topN」（与 perNode 实际统计一致） |
| WCN-421 | 答文/评分点写 `WeakRef` 但实现用 WeakMap（键弱引用等价）→ 答文与评分点统一为「WeakMap 弱键」口径；`bindEffect` 无防重入（评分点宣称幂等）→ 注册表改 Map（fn → unbind），同元素同 fn 直接返回已注册 disposer，注册与返回同一函数 |
| WCN-438 | 合帧 rAF 回调闭包用调度帧的首个 move 事件，帧内后续 move 位移全部丢失（拖拽距离少算）；pointerup 时 pending 帧未冲刷，`drag-end` detail 缺末帧位移 → 引入 `#prev/#last` 分离与 `#apply()`：pointermove 始终更新 `#last`，帧回调按 last-prev 累计；pointerup 有 pending 帧先 cancel+apply 再派发 |
| WCN-441 | 答文宣称上报 `{tag, mountMs, interactiveMs}` 且评分点宣称「mount：连接到首渲染完成」，实现仅 mark start/interactive 并上报单指标 `{tag, ms}` → 答文改为「记 t0 并 mark start；interactive 后 measure；上报 {tag, ms}（connect→interactive 时长）」，评分点 mount 条目注明首渲染打点由子类补 mark、示例从简（代码与口径一致化，不动代码） |
| WCN-444 | position 规则 `/(?:left\|right):/` 误命中 `padding-left:`/`border-left:` 子串（border-left 会被错误建议成 inset-inline）→ 正则加 `(?<![\w-])` 负向后行断言，仅在裸属性名位置命中 |
| WCN-446 | 重试分支只换 `src` 未续跑 decode/append，重试成功后图片永不显示（答文宣称「重试一次」不完整）→ 重试后再次 `decode().then(显示)`，二次失败才降级 placeholder；评分点「rootMargin 预加载（-200px 提前）」口径错误（负 margin 是收缩视口），改为「'200px' 提前预加载（视口外扩 200px）」 |
| WCN-451 | 答文宣称生成 `effect(() => node.prop = evalExpr())`，实现为表达式内联 → 答文统一为「`createEffect(() => node.prop = (<expr>))`（表达式内联，作用域由运行时闭包提供）」（文本对齐，代码不变） |
| WCN-453 | 答文键名 `else` 与实现 `otherwise` 不一致（`else` 是保留字不能作解构绑定名）→ 答文改 `{cond, then: node, otherwise: node}` 并注明原因；另修复生成器真缺陷：`${otherwise}` 直接内插对象产出 `[object Object]` 非法 JS → 改为编译期判空 `${otherwise ? \`renderNode(...)\` : 'null'}`（冒烟实测暴露） |
| WCN-459 | 答文宣称「输入→派发 input」回放，实现仅 click 回放 → 答文标注「本例实现 click 回放；input 意图需另存 value 后派发，示意从简」（文本对齐，代码不变） |
| WCN-460 | 答文宣称共享 chunk「被 > 3 元素引用」判据，实现输入 arts 无引用数 → 答文标注引用数由构建依赖图提供（文本对齐，代码不变） |
| WCN-461 | 评分点宣称「劣化清单按幅度排序」，实现按 kind（degraded 优先）排序 → 新增 `mag()`（degraded 取 mount/gzip 幅度最大者），排序改为 degraded 优先且按幅度降序 |
| WCN-462 | 答文宣称「扫描代码库全部 define 调用」，实现输入为预解析 defines 列表 → 答文标注「扫描产物为 defines 列表，本卡实现分组判定」（文本对齐，代码不变） |

## 3. 不改维持（24 张）

| 卡片 | 裁决理由 |
|---|---|
| WCN-404 | `effectGuard` 全局 last/runs 与 `checkCycle` 假定 `node.name` 为示意口径（笔试演示两类环检测思路，路径输出 undefined 属命名约定缺失，不误导） |
| WCN-405 | 台账称 deleteProperty 根级键拼 `.k` 与实卡不符（实卡根级 `path=''` 走 `String(k)` 分支，无该缺陷）；ownKeys/数组 push 仅评分点宣称，示意维持 |
| WCN-407 | 依赖 401 基础 signal 形态、shallowEq 一层比较与评分点「对象一层比较」自洽 |
| WCN-411 | **台账描述滞后**：台账称「effect 里读 `state.get().data` 自依赖」，实卡已用闭包 `prev` 记上次数据且注释明确规避自读，无缺陷，不改 |
| WCN-412 | k0/k1 自增 id、已删 id 复活信号为示意边界，答文未宣称外部指定 key |
| WCN-413 | 乐观写 last-wins、cache 外部注入，与答文「乐观写/不回写防回环」自洽 |
| WCN-414 | audit 判据 `!disposed && !owner` 与答文「存活但无宿主（泄漏嫌疑）」一致；registry 强引用为 dev 工具示意 |
| WCN-423 | rAF 缺失未降级（SSR/Node）为笔试示意；统计对比为注释口径 |
| WCN-426 | 台账称「attrTypes 只处理 number」与实卡不符（number/boolean/json 三类 ternary 均已实现）；`this[name]` 触发 setter 属子类约定，示意维持 |
| WCN-428 | once 监听登记后 dispose 重复 remove 无害 |
| WCN-430 | **台账描述与实卡不符**：实卡 `setValidity` 第一参传标志对象 `{}`/`{valueMissing:true}`（标准用法），非 `internals.validity` 自引用；_render 占位已注明示意 |
| WCN-431 | 元素索引偏移、activeElement 不在列表跳过，答文已按「item id + 项内偏移」口径自洽示意 |
| WCN-436 | 颜色规则无 allow（任何裸色值违规）与评分点一致；建议映射缺省回退 kind 属示意 |
| WCN-439 | safe 返回 null 与 recoverable 按 phase，答文/评分点均为示意口径 |
| WCN-445 | 版本来源 `dataset.version`（define 前恒 0.0.0）与 patch 不比较，答文已限定「semver 主次」，示意维持 |
| WCN-449 | `_spacer/_window/_paint/_items` 外部装配约定、首帧需手动渲染，类只给核心属题目约定 |
| WCN-450 | adopt 假定 shadowRoot 已 attach、无 CSSStyleSheet 降级分支，示意维持 |
| WCN-457 | esc/evalIn 为基础工具约定；答文「同源描述双管线」与实现自洽 |
| WCN-465 | 裸值匹配限 `startsWith('#')` 与评分点「颜色值相等 → 建议 token」范围一致 |
| WCN-466 | hintOk `hintCount >= failedHydrate` 覆盖式判据与评分点「每失败水合有提示」语义相符 |
| WCN-467 | 探测缓存仅在评分点宣称、anchor 探测参数简写，示意维持 |
| WCN-470 | reproduces 单调性未校验、字符串版本比较均为演示 mock 口径，评分点已注明可 mock |
| WCN-473 | containerName 正则启发式、采样未实现，答文/评分点示意口径 |
| WCN-474 | reduce 无初值（单词/空 query 实测 OK）、Set 按条目引用去重语义正确 |

## 4. 验证

- 局部语法校验：`scoped_check.js /tmp/touched_g129.txt` → `touched 14 blocks 14 fails 0`。
- 实抽代码冒烟（`/tmp/tg129.mjs`，JS 块 AsyncFunction 注入 stub，覆盖 14 张改动卡）：`g129 ALL OK`。要点：WCN-402 写信号后间接 effect 经 computed 跨微任务拿到新值（2→6）；WCN-408 嵌套 effect 结束后外层 cleanup 仍注册、dispose 顺序 c1/c2；WCN-419 signal/computed/effect 三类计数与写放大 0.5、hot top1；WCN-421 同 fn 幂等注册、unbind 同一引用；WCN-438 帧内 10/30/40 三次 move 合帧累计 40px（旧实现仅 10px）、pointerup 冲刷末帧 dx=60；WCN-444 margin-left/left/padding-right 命中且 border-left 不再误报；WCN-446 成功显示、bad.png 重试成功显示、dead.png 重试仍失败降级占位；WCN-451/453 产物可执行（453 产物换分支 remove→add 顺序正确）；WCN-441/459 代码块加载回归；WCN-460 exitCode=1 与 violations 定位；WCN-461 +50% 排在 +30% 前（幅度降序）；WCN-462 冲突分组与无命名空间清单。
- 全库复扫由主会话统一执行（本报告不含）。
