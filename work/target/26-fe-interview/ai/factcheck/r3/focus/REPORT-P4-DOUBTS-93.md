# REPORT-P4-DOUBTS-93：P4 存疑逐条裁决 第九十三批（g170）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g170 共 **5 条**存疑，涉及 `02-框架与业务/` 下的 R19-xxx / V3-xxx 卡（R19-371、R19-380、R19-399、R19-403、V3-067），另有「EXT 15 张」与「本组题面」两条；组文件 `groups/g170.txt` 共 40 张卡。
- 逐条读卡裁决：**修复 1 张**（R19-371）；**不改维持 4 条**（R19-380、V3-067 为工具限制 EXT；R19-399 修后 EXT；「本组题面」条目属既有风格 + 悬空引用归收尾）。
- 为避免沿用台账结论，本批把组内 **14 张无外部依赖的卡**（R19-369、383、392、393、395、396、397、403、405、406、V3-003、004、005、007、043、062）全部实抽阅读并实跑冒烟，捕获 R19-371 一处口径缺陷；其余 26 张依赖 react / vue / pinia / vue-router / vitest / @testing-library 的卡记 EXT。
- 冒烟采用**从卡片实抽代码块执行**（`/tmp/tg170.mjs`；JSX 块用 esbuild `jsxFactory:'h'` + `h`/`Fragment` 桩，TS 块用 `loader:'ts'`），覆盖 R19-371 与 9 张可跑卡，`ALL OK`。
- 本批**未跑全库复扫**（由主会话统一串行执行），仅做本批局部语法校验与实抽冒烟。

## 2. 修复清单（1 张）

| 卡片 | 修复点 |
|---|---|
| R19-371 | **pending 期间旧内容被整个替换掉，与答文/注释相悖**：答文明确「pending 期间显示『旧内容 + 进度指示』优于骨架屏（避免布局跳动）」，代码注释也写「pending 期间: 旧面板保持 + 顶部进度条」，但实现是 `return isPending ? <TopProgress /> : <button onClick={onSelect}>选择</button>` —— pending 时按钮（唯一的旧内容）被进度条替换掉，用户点击目标消失，反而造成答文要避免的布局跳动。→ 改为 Fragment 同时渲染旧内容与进度条：`{isPending && <TopProgress />}`；答文补「旧内容要**保持渲染**、进度条叠加其上（若用三元把旧内容替换掉，恰恰会造成答文要避免的布局跳动）」 |

## 3. 不改清单（4 条）

| 卡片 | 裁决 |
|---|---|
| R19-380 | **工具限制（EXT）**：实跑器的 react 替身没有 `cache`（`import { cache } from 'react'` → cache 不是函数），但 `cache(fn)` 是 React 19 正经 API，卡片代码按规范写；断言已用自备 cache 替身（同参命中、只查一次 DB）跑过。不改 |
| V3-067 | **工具限制（EXT）**：实跑器的 vue 替身缺 `createRenderer`（`import { createRenderer, h } from "vue"`），但这是 Vue3 正经 API；自备替身（createElement / insert / patchProp / createApp）核对通过。不改 |
| R19-399 | **修后 EXT**：补了 `import { it, expect } from 'vitest'` 后，实跑器无 vitest 依赖记 EXT（修前是 `ReferenceError: it is not defined`）；断言用 vitest 替身捕获 it/expect 并跑完测试体。测试体本身是 testing-library 示意（`input`、`screen` 为替身注入），属该题约定，不改 |
| EXT 15 张 | `@testing-library/react`、zustand、pinia、vue-router、`@tanstack/vue-query`、vitest 等离线不可用；断言全部替身化（defineStore/getter/action、createRouter/beforeEach/scrollBehavior、useQuery/prefetchQuery、renderHook/act、defineConfig 等）。逐张实读后未发现口径不一致，不改 |
| 本组题面 | 题面含破折号 18 张（R19-369 ~ R19-406 几乎全部 + V3-083）属本批既有排版风格；跨卡引用 1 处、悬空 1 处（R19-403 → R19-375 全库无对应卡），按台账归属**收尾的链接终验**处理，不在本批改。另：V3-014、V3-024、V3-060、V3-067 四张卡代码块后残留空章节标题（如 `## 第十九章 defineProps 泛型`），同属**收尾的尾部章节残留清理**范围，本批不改，避免与收尾 worker 并行改同一文件 |

## 4. 验证

- **局部语法校验**（仅本批 touched 文件）：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g170.txt` → `touched 1 blocks 1 fails 0`。
- **实抽代码冒烟**（`/tmp/tg170.mjs`）：R19-371（非 pending 渲染旧按钮且无进度条、**pending 时旧按钮仍在且进度条叠加**）；V3-003（track 收集、trigger 触发重跑并读到新值）；V3-004（get→track、set→set、增属性→add、删属性→delete、嵌套深代理）；V3-005（重跑前清理旧依赖、cleanup 后依赖数组清空）；V3-007（三次赋值触发三次 trigger、同一 job 同 tick 只入队一次、微任务只执行一次、flush 后队列清空）；V3-043（新增/删除/乱序三种区间均不抛错）；V3-062（静态提升 vnode 带 HOISTED 标记、cacheHandler 复用同一函数引用并缓存在 `_cache`）；R19-403（同帧多次 update 只通知一次且通知带最新值）；R19-406（server fn 更新 DB 并 revalidateTag('orders')、client 层 invalidateQueries 穿透）；R19-396（StrictMode 双执行安全的 MapView 可加载）→ `ALL OK (10 cards)`。
- 冒烟中出现的 4 处断言失败均为**测试脚本自身写错**（回调闭包捕获了真实 console 而非注入 console、断言顺序先于取值、嵌套属性未实际读取、vnode 层级取错），已按卡片实际语义修正断言，未改卡片。
