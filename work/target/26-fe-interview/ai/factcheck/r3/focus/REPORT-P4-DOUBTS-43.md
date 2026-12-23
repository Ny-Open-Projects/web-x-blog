# REPORT-P4-DOUBTS-43：P4 存疑逐条裁决 第四十二批（g120）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g120 共 **9 条**存疑（覆盖 TST-006/010/030/040/046/052、MFW-726、MFW-794 系 13 张 TS/TSX 卡（694/718/726/728/755/759/767/773/779/781/793/797/813）、MFW-822；组文件 45 张卡，跨 `14-全栈元框架` 与 `16-自动化测试` 两目录）。
- 逐条读卡裁决：**确定缺陷修复：13 张卡**（TST-006、TST-010、TST-030、TST-040、TST-046、TST-052、MFW-718、MFW-726、MFW-728、MFW-767、MFW-781、MFW-793、MFW-822）；**不改/维持通过：7 张**（MFW-694、MFW-755、MFW-759、MFW-773、MFW-779、MFW-797、MFW-813：TS/TSX 伪码按设计，逐条推演逻辑正确）；TST-046、TST-052 台账标「存疑不裁决」的两条，本次给出明确裁决并修复（见下）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg120.mjs`，JS 块直接 AsyncFunction 注入 stub；TS/TSX/JSX 块经 esbuild transformSync 转译为 es2022 后执行），覆盖 13 张改动卡，`ALL OK`。

## 2. 修复清单（13 张）

| 卡片 | 修复点 |
|---|---|
| TST-006 | 演示末尾 `resetMocks(); requireModule('./config')` 在未 mock 时会走真实 `require('./config')`，而该模块不存在，演示行直接抛错且答文说「恢复真实模块」无法成立 → 演示改用内置模块 `requireModule('node:path')` 并断言 `typeof real.join === 'function'`（保留「reset 后走真实加载」的语义，演示自包含） |
| TST-010 | 仅给出测试块，被测 `formatOrder`（`./format`）缺失，inline 快照期望文本无法对照验证 → 补 `src/format.ts` 最小可运行实现（千分位 + 两位小数 + 三行摘要），实测输出与快照期望逐行一致 |
| TST-030 | `vi.hoisted(() => [{ id: 1, name: '键盘' }])` 返回数组却用对象解构 `const { mockData } = ...`，`mockData` 实为 `undefined`（测试 `list()` 返回 undefined）；活动代码未导入 `vi` → 改为 `vi.hoisted(() => ({ mockData: [{ id: 1, name: '键盘' }] }))` 并显式 `import { vi } from 'vitest'` |
| TST-040 | 演示调用未定义的 `formatMoney`；`it.only` 只声明不消费；`run()` 直接引用原 `cases` 数组（执行期间变更列表会截断遍历） → 补 `formatMoney` 最小实现；`run()` 改为列表快照 `[...(only.length ? only : cases)]`；补充 `it.only` 行为演示（清空列表后注册普通 + only 用例再 `run()`，普通用例抛错若被执行即可暴露短路失效） |
| TST-046 | 表驱动断言 `1.005 → ¥1.01` 与卡内注释「若实现用 toFixed 应写 ¥1.00」自相矛盾 → 按 toFixed 二进制浮点约定统一：`1.005 → ¥1.00`、补 `0.005 → ¥0.01`（Node 实测 `(0.005).toFixed(2)==='0.01'`、`(1.005).toFixed(2)==='1.00'`），注释说明十进制 half-up 需整数分运算/加 EPSILON 并显式声明约定 |
| TST-052 | 「单独复跑确认」把「单独也挂」（本身脆弱）与「单独通过」（顺序依赖）混进同一个 `confirmed` 数组（前者仅存裸名字），语义与命名混乱；嫌疑记录只存轮次无法复现最小组合 → 拆为 `orderDependent` 与 `fragile` 两类对象（含 `round` 与当轮执行顺序 `order`），分开输出；答文补充两类分开返回的口径 |
| MFW-718 | 实现阈值 `count >= 5` 与演示/注释「Button: 3 路由 → shared-chunk（高引用）」直接矛盾（按实现 Button 3 < 5 会走 inline-route） → 阈值改为可配置 `sharedThreshold = 2`（与演示一致：≥2 路由引用共享、单路由引用并路由 chunk），理由文案同步参数化 |
| MFW-726 | `onAllReady() { res.end(); }` 会在 `pipe(res)` 尚未把 Suspense 后续块写完时提前结束响应，截断流（React 流式语义错误） → 删除该回调，改为 `onError(err)` 记录告警，注释明确「不要在 onAllReady 里 res.end，pipe 会自行 end（零长度块）」 |
| MFW-728 | `autoChunk` 的 else 分支理由固定为「多路由引用（<5 但 >1）」，`refCount >= 5 && sizeKB < 10` 也落入该分支被误标为 <5；`refCount === 0` 未处理 → 补 `unused`（可 tree-shake）；`>=5 且大` 标「高引用大模块」；`>=5 但小` 标「高引用但体积小，并共享」；`2..4` 标「多路由引用（n 个，<5）」，理由与条件一致 |
| MFW-767 | 真实文件 `app/not-found.tsx` 需默认导出，卡内为命名导出 `NotFound` → 保持单代码块不出现双默认导出（否则块级解析报 Multiple exports "default"），改为注释指明真实文件应写 `export default function NotFound()` |
| MFW-781 | `updateProfile` 中 `const session = await auth()` 取到会话却未做任何归属校验，任意登录用户可凭 id 改他人资料（IDOR）；参数化 SQL 本身安全 → 增加 `if (!session?.user || session.user.id !== id) return { error: 'forbidden' }` 前置鉴权，越权时不执行 UPDATE；版本冲突分支保持返回当前数据 |
| MFW-793 | 超时示例中 `TimeoutError` 未定义（运行时 ReferenceError），且 `setTimeout` 定时器在请求成功后不清理（每请求泄漏 3s timer） → 显式定义 `TimeoutError(ms)`；抽 `withTimeout(promise, ms)` 用 `Promise.race(...).finally(() => clearTimeout(timer))` 清理定时器，`HeroWithTimeout` 改用该助手 |
| MFW-822 | HLC receive 分支 `l` 的条件 `pt <= last.p && remote.p <= last.p` 不完整：当远端 `p` 领先（`remote.p > last.p` 且 `pt` 未超过 max）时错误把 `l` 置 0（应继承远端 `l+1`） → 改为标准 HLC：`p = max(pt, last.p, remote.p)`，`p` 同时等于双方 → `max(l)+1`；只等于 last.p → `last.l+1`；只等于 remote.p → `remote.l+1`；pt 严格最大 → 0 |

## 3. 不改 / 维持通过（7 张）

- **MFW-694（不改）**：TSX 伪码。推演：shell 已发的 T0 数据 + Suspense 错误段 reset 后 T1 重渲染，版本戳对比检测「已显示数据与重渲染数据」时间差，与答文「部分一致性 + 版本差窗口 + 整页刷新严格一致」口径一致，无逻辑缺陷。
- **MFW-755（不改）**：TS 伪码。预算三层（CDN/SSR/client）与门禁链（CI→RUM→告警）自洽；`businessImpact` 计算 `latencyMs/1000*7` 与 `dailyRevenue * latencyMs/1000 * 0.07` 量纲正确（1000ms → 转化 -7%、损失 7% 日营收）。
- **MFW-759（不改）**：TS 伪码。Nitro `event.context` 注入中间件先于 API（Nuxt/Nitro 中间件注册顺序语义成立），`useRequestEvent` 在 SSR 设置阶段可用，与答文 ALS/上下文隐式传播口径一致。
- **MFW-773（不改）**：TS 伪码（Action Streaming 概念演示，`async function*` + `yield` 表达流式 chunk）。按答文「续传 = 原 prompt + 已生成内容」「内容少则重做」阈值分支 50 token 逻辑自洽，属框架语义示意，不改。
- **MFW-779（不改）**：TSX 伪码。`useOptimistic(items, reducer)` + form action 内调用 `removeOptimistic(selectedIds)`（action 内合法）；all-or-nothing 失败由 action 结束后 props 更新/revalidate 自动回滚、best-effort 部分失败项恢复，与答文映射一致。
- **MFW-797（不改）**：TS 伪码。`fileToRoutes.get(f) || fileToRoutes.set(f, new Set()).get(f)` 利用 `Map.set` 返回自身成立；`findBloatSource` 以 `gitLog.filter(c => c.files.includes(file))` 归因，逻辑正确。
- **MFW-813（不改）**：JSX 伪码。keyset 游标 `id <` + `createdAt <= snapshotTs` 上界 + 按 id desc 稳定排序，首页返回 cursor 与 snapshotTs 供下页复用，与答文 keyset + 快照游标口径一致（`db.currentSnapshotTs` / `decode` 为伪码注入约定）。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（TST-006 演示输出 [mock host, true, true]、工厂单次执行与单例、重注册丢弃旧实例、reset 后走真实 require；TST-010 `formatOrder` 输出与 inline 快照文本逐行一致；TST-030 `mockData` 为数组且用例断言通过；TST-040 `formatMoney` 三值、主演示 3 passed/1 skipped、only 演示仅跑 only 用例且普通用例未执行、无 ERR；TST-046 全表驱动用例通过（1.005→¥1.00、0.005→¥0.01、非法输入 warn 一次）；TST-052 洗牌不改原数组、独立套件两类皆空、`once` 归 fragile 且带 round/order、顺序套件 `use` 入嫌疑；MFW-718 阈值 2 下 Button/Header shared、单品 inline、阈值 4 可调；MFW-726 无 Content-Length、onAllReady 不存在、onError 存在、pipe 仅 end 一次且输出首块+shell；MFW-728 五类模块分派与理由正确、高引用小体积不再误标；MFW-767 error UI 渲染 error.message、NotFound 含 404、注释标明默认导出；MFW-781 正常更新参数化值 [name,id,version]、越权 forbidden 且不执行 UPDATE、冲突返回 currentVersion/currentData；MFW-793 withTimeout 正常返回、超时抛 TimeoutError（含 ms）、原错误透传；MFW-822 HLC 本地/远端领先/双方相等/物理时钟最大/本地递增各分支与演示输出）：`ALL OK`。
- 精确提交本批 13 张卡 + 本报告，未带入工作区其他未提交改动。
