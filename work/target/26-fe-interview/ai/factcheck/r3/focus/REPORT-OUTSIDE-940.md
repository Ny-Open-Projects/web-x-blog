# 分组外剩余 937 张卡 · 自动化核查报告（01）

- 时间：2026-12-23
- 范围：`outside/cards.txt` 2073 张 − focus 32 组已覆盖 1133 张 = **937 张**（`08-服务端与全栈` 500、`01-语言与基础` 137、`03-场景实战` 116、`02-框架与业务` 80、`04-工程化与构建` 69、`05-性能与安全` 33、`21-数字孪生专题` 2）
- 说明：本批为**自动化层全量核查**（语法 + 可执行冒烟），不是逐卡人工精读；语义级逐张精读仍未完成。

## 一、语法核查（全量）

- 937 张卡共 **878 个可执行代码块**（js / ts / jsx / tsx），初扫 **45 个失败**。
- 修复 **45 张卡**（见下表），复扫 **878/878 通过（0 失败）**。
- 65 张卡无代码块（纯问答/场景叙述），未做语法校验。

### 修复明细

| 类型 | 卡 | 修复 |
|---|---|---|
| 围栏误标 JSX → `jsx`（20） | FRP-029/033/046/145/160、MP-066、SCN-282/304/514/515/520/524/527/577/607/630/757、NODE-100/315/316 | `javascript` 围栏改 `jsx`；FRP-160 的 JSX 示例语句补分号；SCN-304 标签内 `//` 注释改 `{/* */}` |
| 围栏误标 TS → `ts`（3） | NODE-261/273/302 | 块内含类型注解，围栏改 `ts` |
| 围栏误标 shell → `bash`（1） | NODE-613 | `npx madge ...` 改 `bash` 围栏 |
| 真语法错误（21） | SCN-639 | 会签聚合器三元里非法赋值 `reject += ...` 改写为 `effAgree/effReject`，MAJORITY 判定改用有效票数 |
| | PER-224 | JSX 属性空注释 `onChange={/* ... */}` 改 `onChange={() => {}}` |
| | BLD-210 | 裸 `optimizeDeps: {...}` 片段包进 `defineConfig({...})` |
| | NODE-229 | 同块两处 `const counter` 重复声明，worker 侧改名 `counterW` |
| | NODE-292 | JS 块去掉 TS 非空断言 `!` |
| | NODE-312 | 顶层 `validationRules: [...]` 改 `const validationRules = [...]`；SDL 行注释化 |
| | NODE-397/479/518 | `await` 所在函数补 `async`（NODE-518 `map` 改 `Promise.all(routes.map(async ...))`） |
| | NODE-445/578/659 | 顶层 `return`/`await` 包进函数（`routeCheckout` / `chargeOpenApi` / `recommend`） |
| | NODE-448 | 非法标识符 `rate(5xx)` 改 `rate(err5xx)` |
| | NODE-471 | 三元里 `: throw e` 改 `if (!retryable(e)) throw e; return ...` |
| | NODE-558 | 占位 `breakdown: [...]` 补为三层明细数组 |
| | NODE-564 | `db.tx(t => ...)` 改 `async t =>`，`values(...)`/`...` 占位补为 `$1..$4` 参数数组 |
| | NODE-618 | `ctx ALS.run(...)` 语法错改 `als.run({ segments: {} }, () => next(ctx))` |
| | NODE-629 | `scheduler.pick(worker) {` 伪方法改 `scheduler.pick = function (worker) { ... }` |
| | NODE-635 | `node --trace-gc ...` 命令行注释化 |
| | NODE-695 | 顶层对象字面量改 `const errBody = {...}` |
| | NODE-707 | `sentinels: [...]` 占位改真实对象数组 |

## 二、node 冒烟（可执行 JS 块）

- 对 832 个 JS 块执行 `node -e`（单块 800ms 超时），失败 342：
  - `ReferenceError` 254（外部上下文/全局对象：`app` 38、`document` 21、`router` 12、`self`/`ws`/`window` 等，属浏览器或宿主注入片段）；
  - 模块缺失 55（`vite`/`vue`/`koa`/`express`/`puppeteer` 等外部依赖）；
  - 超时 18（启动 HTTP/WS 服务或长循环）；
  - 其余为示例性抛错/未处理 rejection/环境相关（如 `NODE-005` 依赖本地 `legacy-config.cjs`、`NODE-141` cluster fork、`FRP-087` 示意 fiber 骨架）。
- 未发现可确定的运行期逻辑错误；`JS-121`/`PER-080`/`WEB-058` 为浏览器事件代码，node 下缺 `window`/`navigator` 属预期。

## 三、仍未完成

- 937 张卡的**逐张语义精读**（题面/答案口径一致性、复杂度、边界叙述）尚未完成；`outside/ledger.tsv` 47 组仍为 `pending`（本批只完成自动扫描层）。
- 建议下一步按组（g213 起）继续人工精读，优先 08-服务端与全栈。
