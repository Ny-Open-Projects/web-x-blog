# REPORT-P4-DOUBTS-85：P4 存疑逐条裁决 并行批 g162（前端1）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g162 共 **11 条**存疑行：10 张单卡条目（JS-368、JS-372、TS-053 合并 1 行、JS-366、JS-361、JS-371、JS-379、TS-025、TS-040、TS-092、TS-047、TS-056）+ 1 条全局题面备注；组内 45 张卡（`01-语言与基础/`）。
- 逐条读卡裁决：**修复 7 张**（JS-366、JS-361、JS-371、JS-379、TS-092、TS-047、TS-056），**不改维持 5 张**（JS-368、JS-372、TS-053、TS-025、TS-040）+ 全局题面备注。
- 局部语法校验（仅本批 touched 文件）：`touched 7 blocks 7 fails 0`；全库复扫由主会话提交前统一执行。
- 冒烟验证从卡片实抽代码块执行（`/tmp/tg162.mjs`），覆盖 7 张改动卡，`ALL OK`。

## 2. 修复清单（7 张）

| 卡片 | 修复点 |
|---|---|
| JS-366 | `left % 1000` 恰为 0（剩余时间正落在整秒边界）时会排 `setTimeout(tick, 0)` 补 tick，同一秒显示两次 → 改为 `(left % 1000) \|\| 1000`，整秒时等满 1s 到下一个边界再显示，不重复报数 |
| JS-361 | 答文强调「用命名结果对象而不是下标取值」，但示例依赖未定义的 `zip` 与 `NAMES` → 补两者最小实现（`NAMES = ['recommend','activity']`，`zip = Object.fromEntries(...)`）；`withTimeout` 补 `clearTimeout`（`finally` 清理），避免任务先完成后定时器残留 |
| JS-371 | ① `Promise.race` 的预算定时器在任务先完成时无人清理，泄漏到已结束的 race；② 任务 reject 时整个 `withBudget` 直接 reject，答文「超时后的策略分级」无对应代码 → 每任务 `try/catch/finally`：`catch` 写 `{ error }`（由调用方按策略分级降级/静默/重试），`finally` 统一 `clearTimeout(timer)` |
| JS-379 | `apply(data)` 不带时间线时走 `fromTimeline ?? ++timeline` 被当成最新写入接受（`undefined < timeline` 为 false）→ 改为 `fromTimeline == null` 直接 `return false`（本地乐观更新须先 `nextTimeline()` 取号），时间线单调判定保持「小于当前丢弃、同/大则推进」 |
| TS-092 | `ReplaceAll` 对拼接了 `To` 的整串递归：`To` 里含 `From`（如 `"a" → "aa"`）会自激到 TS2589 → 改为只对剩余段 `R` 递归（`\`${L}${To}${ReplaceAll<R, From, To>}\``），与运行时 `replaceAll` 一次扫描语义一致；补用例 `R4 = ReplaceAll<"a","a","aa"> // "aa"`，答文「关键防御」同步补充该点 |
| TS-047 | 注释「提取去掉首尾引号的路径片段」与代码（按 `/` 递归切分）对不上 → 改为「按斜杠切分路径为片段联合（只切分，不剥引号）」 |
| TS-056 | 环境声明只写了 `interface ImportMetaEnv`，缺 `ImportMeta.env` 关联，脱离 `vite/client` 时 `import.meta.env` 取不到类型 → 补 `interface ImportMeta { readonly env: ImportMetaEnv }` 并加注释 |

## 3. 不改维持（5 张 + 全局备注）

| 卡片 | 裁决 |
|---|---|
| JS-368 | `BroadcastChannel` 在实跑器（Node vm）缺失属工具限制；代码的 Web Locks `ifAvailable` 编辑权互斥、锁回调返回 Promise 才释放（Lock 无 release 方法）、广播后 `reloadIfOpen` 刷新逻辑正确。维持 |
| JS-372 | `vitest` 的 `it`/`vi` 在实跑器不可用；卡内竞态用例（deferred 手动 resolve 让旧请求后到、`renderedResults` 断言新结果）写法正确。维持 |
| TS-053 | 标准装饰器（stage 3，`ClassMethodDecoratorContext`）代码正确，实跑器不支持装饰器语法属工具限制；末尾章节标题属收尾批清理范围，本批不动。维持 |
| TS-025 | 初值用 `Math.random()` 三目并显式标注 `let id: string \| number` 是为保住「let 变量再赋值后同步分支收窄」的讲解原意；换参数会弱化演示目标，属修法取舍。维持 |
| TS-040 | `users` 用真 `Map` 是为让两句 `updateUser` 调用可执行（声明为 `declare` 就只能注释掉调用，如 TS-096）；示范可运行性优先，属修法取舍。维持 |
| 全局题面备注 | 破折号 10 张（均 JS 卡）、跨卡引用 1 处（TS-040 → TS-059）、悬空 0；13 张 TS 卡代码块后的章节标题残留（TS-026、029、041、048、050、052、053、056、057、058、060、090、097）归收尾的尾部章节残留清理。记录备查 |

## 4. 验证与提交

- 局部语法校验：`touched 7 blocks 7 fails 0`（`scoped_check.js`）。
- 实抽冒烟（`/tmp/tg162.mjs`，7 卡）：JS-366（整秒边界排 1000ms 不排 0ms，2→1→0 三拍后不再排定时器）、JS-361（`zip/NAMES` 命名输出，可选任务失败项带 `retryable`）、JS-371（成功 `{v}`、失败 `{error}` 不拖垮整组、超时 `{timeout:true}`，3 个预算定时器全部 `clearTimeout`）、JS-379（缺时间线拒绝、同时间线覆盖、旧时间线丢弃）、TS-092/TS-047/TS-056（改后文本断言：剩余段递归、无整串递归、注释与 `ImportMeta.env` 关联）：`ALL OK (7 cards)`。
- 提交：主会话（前端1）全库复扫 `fails 0` 后精确暂存并推送。
