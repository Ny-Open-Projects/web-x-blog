# REPORT-P4-DOUBTS-129：P4 存疑逐条裁决 第一百二十九批（g206）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g206 共 **11 条**存疑行，涉及 **14 张**卡片（VIZ-318、VIZ-426、AGT-032、AGT-049、AGT-046、AGT-056、AGT-004、VIZ-373、VIZ-472、AGT-052、VIZ-317、VIZ-320、AGT-016 等）；组文件 `groups/g206.txt` 共 45 张卡（`21-数字孪生专题/04-大屏与数据图表/` 26 张 + `22-Agent前端专题/02-Agent开发/` 19 张）。
- 逐条读卡裁决：**修复 3 张**（VIZ-344、AGT-022、AGT-052）；**不改 11 张**（含台账点名的 14 张中的其余各张与题面级条目）。
- 台账多数条目标注「外部依赖离线不可用（EXT）」「补的默认值题面没给数」「修法取舍」——这些**不是卡片缺陷**，不因跑不起来而改题面；但逐张实读 45 张卡的代码块后，在几张卡内发现了**确定性缺陷**（并行轴求交误判、滑窗切分死循环、未注册模板名 TypeError），予以修复。

## 2. 修复清单（3 张）

| 卡片 | 修复点 |
|---|---|
| VIZ-344 | `rayAABB` 用 `1 / (rd[i] \|\| 1e-9)` 处理平行轴：把「射线与该轴平行、不会穿越 slab」当成「几乎垂直」处理，该轴约束退化成天文数字（实测退化射线返回 `t=499999999.99999994`）。改为：`rd[i] === 0` 时单独判断——起点必须在该 slab 区间内，否则直接不相交；并对方向向量全为 0 的退化射线直接返回 null（无行进方向，无法求交） |
| AGT-022 | 滑窗硬切的步长是 `maxLen - overlap`，**当 `overlap >= maxLen` 时步长 ≤ 0 → 死循环**（实测 2000 字符 / maxLen=500 / overlap=500 直接 OOM，进程被 GC 拖垮）。答文要求「单段仍超长才用滑动窗口 + overlap 硬切」，参数必须受约束。改为：`safeLen = max(1, maxLen)`、`safeOverlap = min(max(0, overlap), safeLen - 1)`、`step = max(1, safeLen - safeOverlap)`，并用 safeLen 统一控制切块长度 |
| AGT-052 | `registry.get(name)!` 对**未注册的模板名**返回 `undefined`，下一行 `versions[0]` 直接抛 `TypeError: Cannot read properties of undefined`（实测）——错误信息与真实原因（模板名不存在）完全无关。改为显式判空并抛 `unknown prompt template: ${name}` |

## 3. 不改清单（11 张 + 题面级）

| 卡片 | 裁决 |
|---|---|
| VIZ-318（ts-morph）、AGT-032（marked + highlight.js + DOMPurify）、AGT-049（zod + structuredLLM）、AGT-046、AGT-056 / VIZ-426、AGT-004 | 台账记录：均为外部依赖离线不可用（EXT）或「补的默认值题面没给数」。实读确认：VIZ-318 的 `@default` 标签同时处理了 ts-morph 的**字符串与节点数组两种形态**（`Array.isArray(c) ? ... : c`），类型节点缺失时退回推断类型，与答文「类型驱动 + JSDoc 原料」一致；AGT-032 的 `renderer.code` 按新版 marked 的对象参数 `{ text, lang }` 写，且 `DOMPurify.sanitize` 用 FORBID_TAGS/FORBID_ATTR 做了二次收口；AGT-049 用 zod 校验结构化 CoT 的 reasoning/answer 且只把结论渲染给用户；AGT-046 的 `s.done` 补了「流结束立即完整 flush、不等下一帧（后台标签页 rAF 会被挂起）」并在卸载时撤销未执行的 flush；AGT-056 的 `RESULT_TTL_MS=30min` 与 VIZ-426 的 `sigma=10` 是**可调默认常量**、不改变算法语义；AGT-004 的 `sendWithFallback(messages, call)` 把请求函数做成参数以便替身注入，砍半预算重试与「人话兜底」均与答文「超限兜底」一致 → 不改 |
| VIZ-373、VIZ-472 | 台账记录为「修法取舍」：VIZ-373 的 `if (steps === maxSteps) acc = 0`（卡顿后丢余量防螺旋）是物理引擎接入的常见写法、答文未要求保留余量；VIZ-472 的 `g / j > 1.5`（比值恰为 1.5 判 balanced）题面未规定边界包含关系 → 均为**题面口径未定义的取舍**，不构成缺陷 → 不改 |
| VIZ-317 / VIZ-320 | 台账记录：跨卡引用悬空 3 处（VIZ-317 → HW-844、HW-843；VIZ-320 → VIZ-259），且题面未改。核查：VIZ-320 引用的是**概念编号**（题面里的编号体系，非库内卡片），VIZ-317 的两处引用指向库外的历史编号 —— 属**全库级链接终验**事项，且这两张卡的代码逻辑经复核无误（VIZ-317 用 `Object.hasOwn` 避免原型键命中，VIZ-320 的行级权限服务端裁决铁律与答文一致）→ 本批不改，列入主会话待议 |
| 本组 14 张题面 | 台账记录：题面含破折号（VIZ-317、318、320、322、334、339、341、344、345、359、366、373、379、381），「题面是事实源，未改」。核查：破折号属全库文本规整事项，与卡片实现无关 → 本批不改 |

## 4. 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g206.txt` → `touched 4 blocks 4 fails 0`（含后续对 VIZ-344 的追加修正）。
- 实抽代码冒烟（`/tmp/tg206.mjs`，从卡片实际代码块抽取执行，TS 块经 esbuild 转译）：覆盖 3 张改动卡，`ALL OK (3 cards)`。
  - 断言摘要：VIZ-344 常规命中 t=5、平行轴起点在 slab 内则命中、**平行轴起点在 slab 外则不相交**、**退化射线不返回荒谬的巨量 t**；AGT-022 正常切分可用、**overlap >= maxLen 不再死循环**（有超时保护）、overlap > maxLen 也能收敛、切块长度不超 maxLen；AGT-052 正常模板名可用、**未注册模板名抛 `unknown prompt template`**、模板插值正确。
- 未做全库复扫（由主会话统一执行）。
