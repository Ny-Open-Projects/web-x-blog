# REPORT-P4-DOUBTS-98：P4 存疑逐条裁决 第九十八批（g175）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g175 共 **3 条**存疑：「EXT 23 张」「ENG-105（修后 EXT）」「本组题面」；组文件 `groups/g175.txt` 共 45 张卡，位于 `04-工程化与构建/`。
- 台账 3 条均为「未改 / EXT」结论，但按 P4 口径**不能沿用台账结论**：本批把组内 **17 张无外部依赖的卡**逐张实读代码并实抽冒烟，独立裁决出 **5 张真缺陷**（ENG-057、ENG-089、ENG-099、ENG-125、BLD-184）；其余依赖 mini-css-extract-plugin / vite / html-webpack-plugin / terser / autoprefixer / @eslint/js / vitest / web-vitals / msw / playwright 等离线库的 23 张卡记 EXT。
- 冒烟采用**从卡片实抽代码块执行**（`/tmp/tg175.mjs`；TS 块用 esbuild `loader:'ts'`；CommonJS 块用同步 `new Function` 加载以避开 Node 的模块格式判定），覆盖 5 张改动卡 + 1 张不改卡回归，`ALL OK`。
- 本批**未跑全库复扫**（由主会话统一串行执行），仅做本批局部语法校验与实抽冒烟。

## 2. 修复清单（5 张）

| 卡片 | 修复点 |
|---|---|
| ENG-057 | **资源加载错误没有任何定位信息、JS 错误漏报 stack**：`event instanceof ErrorEvent ? 'js' : 'resource'` 后统一取 `event.message / filename / lineno` —— 但资源错误（img/script/link 加载失败）的这些字段全是 `undefined`，只报一个 `type:'resource'` 等于没定位到哪个资源挂了；答文承诺上报的 `stack` 也没取（`ErrorEvent` 上没有 `stack` 字段，要从 `event.error?.stack` 取）。→ 分成两支：JS 错误补 `stack: event.error?.stack`；资源错误改从 `event.target` 取 `tagName` 与 `src`/`href`；答文补「堆栈要从 `event.error?.stack` 取；资源加载错误的定位信息在 `event.target` 上」 |
| ENG-089 | **答文的「降级三件套」只落地了两件**：答文要求「内置默认值兜底 + 本地缓存最近一次成功值 + 失败上报」，代码只有默认值兜底与失败上报，**没有本地缓存**——配置中心挂了就直接退回内置默认值，用户配置被重置。另外 `clearTimeout(timer)` 写在 `await` 之后，fetch 抛错时定时器不会被清理。→ 新增 `CACHE_KEY` 缓存：成功后写入合并结果，失败时按「上报 → 读缓存 → 内置默认值」顺序降级；超时定时器移入 `finally` 清理；答文补「三者要都落到代码上」「超时定时器要放在 `finally` 里清理」 |
| ENG-099 | **样本为空或只有 1 条时 P95 / 失败率算出 NaN**：`durations[Math.floor(durations.length * 0.95) - 1]` 在 n=0/1 时下标为 -1 → 取到 `undefined` → `Math.round(undefined)` = NaN；`failures / finished.length` 分母为 0 → 失败率变成字符串 `"NaN%"`。→ P95 改用 `Math.min(len - 1, Math.ceil(len * 0.95) - 1)` 并在无样本时给 `null`；失败率在无样本时给 `'n/a'`；答文补「样本为空/过小时要显式给 `null` / `n/a`，不能把 `NaN` 推给看板」 |
| ENG-125 | **失败调用没有审计留痕**：`if (!res.ok) throw ...` 写在 `await audit(...)` 之前——网关报错、超时、非 2xx 这些**最需要留痕的调用反而一条审计都没有**。答文「审计合规：记录调用方、模型、token 用量…」与此相悖。→ 失败分支先 `await audit(req, { via: 'gateway', ok: false, status: res.status })` 再抛错，成功分支审计标 `ok: true`；答文补「审计要覆盖失败调用」 |
| BLD-184 | **合规检查器的规则入参不一致**：第一条 `test: (pkg) => …`、其余四条 `test: (cfg) => …` —— 检查器统一遍历时第一条会拿到 webpack 配置对象，`pkg.dependencies` 直接 TypeError 打挂 CI；且 `pkg.dependencies.vue` 无 `?.`，缺 dependencies 时同样抛错。→ 统一为上下文入参 `test: ({ pkg, cfg }) => …`，依赖版本判断补 `pkg.dependencies?.vue`；答文补「检查规则的入参要统一（如 `{ pkg, cfg }`），否则统一遍历时拿错对象会直接把检查器打挂」 |

## 3. 不改清单（3 条 + 23 张 EXT）

| 卡片 | 裁决 |
|---|---|
| EXT 23 张 | mini-css-extract-plugin、vite、html-webpack-plugin、terser-webpack-plugin、autoprefixer、@eslint/js、vitest、web-vitals、msw、supercluster 类离线依赖，以及 `./App`、`../package.json`、`./webpack.config.js`、`../lib/create-config`、`../coverage/coverage-summary.json` 等示意相对导入，离线不可用；断言全部源码核对。本批对其中可实读的卡（BLD-033/038/055/085/093/189、ENG-011/018/026、ENG-105/116）逐张核对代码与答文，webpack/Vite/ESLint/Playwright 配置写法与字段名均正确，未发现口径冲突，不改 |
| ENG-105 | **修后 EXT**：补 defineConfig/test 桩后实跑器仍无 playwright 依赖记 EXT（修前是 `ERR: defineConfig is not defined`）；断言源码核对稳定性配置（retries 依 CI 开关、workers、fullyParallel、trace retain-on-failure、html + junit reporter）与桩，不改 |
| 本组题面 | 题面破折号、跨卡引用均为原文，归收尾链接终验，不改 |
| ENG-016 | **组清单滞后（备查）**：组清单中的 `04-工程化与构建/ENG-016-loader-和-plugin-的区别.md` 在库中已不存在（全仓 find 无结果，疑为去重提交 `31d37eacd` 物理删除）；组清单不在本 worker 可改范围，记此备查 |

## 4. 验证

- **局部语法校验**（仅本批 touched 文件）：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g175.txt` → `touched 5 blocks 5 fails 0`。
- **实抽代码冒烟**（`/tmp/tg175.mjs`）：ENG-057（error 监听用捕获阶段、JS 错误上报 message/line/stack、资源错误上报 target 的 tag 与 src、unhandledrejection 上报）；ENG-089（成功路径远端值覆盖默认 + 写缓存、失败路径上报并降级到缓存值、无缓存降级到内置默认值、HTTP 500 同样上报降级）；ENG-099（空样本 → P95=null / 失败率=n/a、单样本 → P95=60s、100 样本 → 失败率 10.0% 且 P95 落在样本区间）；ENG-125（成功调用审计 ok=true、失败调用同样审计 ok=false 且带 status）；BLD-184（五条规则都能用统一 `{ pkg, cfg }` 调用不抛错、版本一致通过 / 不一致不通过 / 缺 dependencies 不抛错、shared 单例与 sourcemap 插件检查通过）；ENG-073（ESLint 规则只命中禁用包并带 messageId 与 data）→ `ALL OK (6 cards)`。
- 冒烟中出现的 3 处失败均为**测试脚本自身问题**（卡内 `const github` 与注入名冲突需定向替换、替换串多一个 `}` 未命中、P95 断言上界写错），已修正脚本，未改卡片；另有 1 处为 Node 对 `module.exports` + AsyncFunction 的模块格式判定限制，改用同步 `new Function` 加载解决，属测试桩问题。
