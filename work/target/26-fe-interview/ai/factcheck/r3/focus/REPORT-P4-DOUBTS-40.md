# REPORT-P4-DOUBTS-40：P4 存疑逐条裁决 第三十九批（g117）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g117 共 **19 条**存疑（覆盖 RBL-493/497/498/500 与 MFW-005/013/063/151/167/171/187/189/190/193/194/196/402/405/406；组文件 45 张卡，跨 `13-Rust系构建工具` 与 `14-全栈元框架` 两目录）。
- 逐条读卡裁决：**确定缺陷修复：15 张卡**（RBL-493、RBL-497、RBL-498、RBL-500、MFW-005、MFW-013、MFW-151、MFW-167、MFW-171、MFW-190、MFW-193、MFW-194、MFW-196、MFW-402、MFW-406）；**不改/维持通过：3 张**（MFW-063、MFW-189、MFW-405）；**台账滞后：1 条**（MFW-187 文件在仓库中不存在）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg117.mjs`，读卡片 md 抽围栏代码，TS 块经 esbuild 转译为 es2022 后以 AsyncFunction 注入 stub 执行），覆盖 15 张改动卡 + MFW-405 未改卡回归，`ALL OK`。

## 2. 修复清单（15 张）

| 卡片 | 修复点 |
|---|---|
| RBL-493 | 只支持 `requiredVersions` 数组，答文/注释的 `requiredVersion` 单值写法落入 `[]` 导致约束失效（任意候选都满足） → 兼容 `requiredVersion`（字符串）与 `requiredVersions`（数组）：归一为 `required` 数组后再做 `semver.satisfies` 全量交集与最高版本选择；无满足版本仍显式抛错不静默降级 |
| RBL-497 | fail-fast `break` 后在途 pLimit 任务未取消、排队任务照常启动，且未 await 的任务失败会 unhandledRejection；`retryOnce` 空实现且不写回 results；失败结果 `ms` 缺失致 summary 出现 `NaN` → 引入 `AbortController` 传 `{ signal }`，任务包装内在 pLimit 释放槽位前 `stop()`（`abort`）并在排队回调入口检查 `stopRequested` 直接 reject，不启动后续任务；结果先 `.then(ok,err)` 兜住；`retryOnce(entry, task)` 真实重试成功则回写 `ok/retried/ms` 并清 error；summary 处理 skipped 与 `ms ?? 0` |
| RBL-498 | `rspackBuild`/`toRspackConfig`/`toRollupConfig`/`normalizeStats` 均未定义；答文要求四方法面（config/transform/stats/build）但只暴露 capabilities+build → 补全真实调用（rspack 回调式 Promise 化、rollup `rollup().generate()` + `close()`）、配置转换与 stats 归一；adapter 暴露 `capabilities/config/stats/build/transform`，并支持第二参 `engines` 便于注入测试；`devBuild` 能力分支保持不变 |
| RBL-500 | 19 节点知识图谱只有 8 条边，loaders/rename/branch/budget/profile/slo 等节点无边（非完整拓扑） → 补齐 22 条数据流边，覆盖全部 19 节点且每条边端点都在 nodes 内（incremental→affected、affected→scheduler、scheduler→incremental，loaders→graph，bundler→rename→manifest，manifest→verify→diff→budget→slo，fingerprint→branch→cache，profile→budget/slo，rollback→slo 等） |
| MFW-005 | `hydrateRSC` 直接调用客户端组件 `Comp(rest)`（违反 Hooks 规则）；`ctx.payload/clientIds` 靠调用方手工持有 → 新增 `serializeRSC(el)` 由序列化器自建 ctx 并返回 `{ tree, modules }`；hydrate 客户端分支改为返回元素描述 `{ type: Comp, props }`（children 数组/单值递归水合）交给渲染器执行，不再直接调用组件 |
| MFW-013 | 嵌套异步组件（占位内再占位）未处理：外层 resolve 后 `renderNode(html)` 的 suspend 块被拼成 `[object Object]`；`promise.then` 用 `void (async()=>{})()` 未返回 Promise，`finally` 提前执行导致流早于写入结束 → 新增 `renderToString` 递归等待并展开内层异步组件（含内层错误占位）；`then` 回调改为 `async (html) => { ... }` 返回 Promise，`finally` 等到写入完成后再 `finish()` |
| MFW-151 | `renderShell`/`renderStatic`/`Env`/`htmlHeaders` 均未定义，`env` 参数未使用 → 补全类型与两个辅助函数的示意实现（shell HTML + 静态响应）；`env: Env` 增加 `ASSETS` 可选绑定，静态分支改为 `env.ASSETS?.fetch(req)` 否则退回 `renderStatic(url)`，符号自洽 |
| MFW-167 | 后台 `refresh` 直接用 `baseTtlMs`（无 jitter），与首取 ±20% jitter 口径不一致；过期后每个并发请求都会触发一次刷新 → 抽出 `ttlOf(baseTtlMs)` 统一 ±20% jitter，首取与后台刷新共用；`refresh` 加 `refreshing` Set 单飞并在 `finally` 清理；刷新写入时间戳同样用 `Date.now()` 新值 |
| MFW-171 | `isTransient` 未定义（catch 中调用即 ReferenceError）；「Next.js 对 GET 语义 Action 自动重试」的版本相关口径易误导 → 定义 `isTransient`（网络错误码/5xx/超时类消息）；答文改为「框架/网络层重试随版本与语义而异、不能依赖，但双击/网络重试/重放要求 Action 必须幂等化」 |
| MFW-190 | 过期删除后重新阻塞拉取，未实现答文要求的 stale-while-revalidate（先返回旧值 + 后台刷新）；Response 重复消费/失败清理分散 → 抽出 `fetchAndCache(url, tags)`：`inflight` 单飞 + `finally` 清 inflight（成功/失败都清）；命中过期时先 `void fetchAndCache(...).catch(()=>{})` 后台刷新并立即返回旧值克隆；首取/并发调用各自 `clone()`；移除旧的 `revalidateEntry` |
| MFW-193 | `matchModal` 用 `startsWith` 前缀近似（`/product` 会误匹配 `/product/1/extra`，`?` 段边界不清）；`rules[0].from` 声明未消费 → `matchModal` 改为段级精确匹配（`:param` 只匹配单个非空段、剥离 `(.)/(..)/(...)` 前缀），`resolveRoute` 增加第四参 `fromPath` 并消费 `r.from.test(fromPath)` 过滤来源路由 |
| MFW-194 | 无条件写 `Vary: Cookie` 与 MFW-162 的 `Vary: Accept-Encoding` 口径冲突，且会摧毁 CDN 共享缓存（个性化页本就应 `enabled=false`） → `etagMiddleware({ enabled, vary = 'Accept-Encoding' })`，`Vary` 默认 `Accept-Encoding`、支持字符串或 `ctx => string` 函数覆盖，注释说明个性化页应关闭 ETag 而非加 `Vary: Cookie`；304 仍保留 Cache-Control/Vary |
| MFW-196 | 每段超时 `setTimeout` 在段完成后未清除（悬挂 timer）；abort 通过 `Promise.all` 整体 reject，其余段兜底 `write` 无人消费且可能继续写已断开的流 → 每段保存 timer 与 `onAbort` 监听并在 `finally` 清除/移除；多路 `Promise.race` 加入 abort 监听；catch 遇 `AbortError/signal.aborted` 直接 return 不写兜底；`write` 在 aborted 后静默，结束 `</main>` 仅未断连时写 |
| MFW-402 | 答文签名为 `{ mem, ttlMs }`，实现却是 `{ l2: lruFactory(500), negMs }`（`lruFactory` 未定义、`ttlMs` 未消费）；L1 存值非 Promise（并发同 key 无单飞）；负缓存命中被写入 L1 导致负 TTL 过期后同请求仍返回 null → 对齐为 `createDomainReader({ mem = createLru(500), ttlMs = 30_000, negMs = 30_000 })` 并补 `createLru`（TTL+LRU 容量、命中移尾、clearPrefix）；导出 `withRequestScope` 建立请求域；L1 存 Promise 实现同请求单飞、失败从 L1 移除；负缓存命中直接返回 Promise.resolve(null) 不写 L1（过期后同请求可重试）；`invalidate(prefix)` 清 L2 前缀 + 当前请求 L1 + 负缓存前缀 |
| MFW-406 | 函数名 `validatePpr` 与答文 `validatePprSplit` 不一致；`TOO_MANY_ABOVE_FOLD` 的 `seg` 是计数而非段 id；字段名与答文（`usesRequestFx`/`sizeEst`）不兼容 → 主导出改为 `validatePprSplit` 并保留 `validatePpr` 别名；超预算违规 `seg` 指向第 3 个 aboveFold 段 id 并附 `count`；兼容 `inShell/inSusp/readsRequest|usesRequestFx/fallbackBytes|fallbackSize` 两套字段命名 |

## 3. 不改 / 台账滞后（4 条）

- **MFW-063（不改）**：存疑称「只比标签名与子节点数（文本/属性差异不检）」。答文①明确校验范围为「按 DOM 节点顺序比较标签名」、③ 全一致返回 `{ ok: true }`；评分点 4 明示「能口头补充真实水合还要比文本节点与属性」。当前实现与答文/评分口径一致，属自认范围边界，维持不改。
- **MFW-189（不改）**：存疑称「失败 promise 仍留 cache」。答文⑤明确要求作答者「说明并实现你的选择」，评分点 4 指出 React cache() 当次渲染也缓存失败 promise 并说明两种取舍；卡片实现即所选保守口径，维持不改。
- **MFW-405（不改，已实现）**：存疑称「`unknowns` 恒空数组（未知模式收集仅声明未实现）」，但现卡代码已在两处收集：非字面量 `revalidateTag(arg)` 正则捕获入 unknowns、`next.tags` 数组中非字面量项入 unknowns；冒烟以 `revalidateTag(tagVar)` 与 `tags: [dynamicTag]` 验证 `unknowns` 非空并按行号输出，属台账滞后。
- **MFW-187（台账滞后）**：台账行对应 `MFW-187-笔试手写简化版-useOptimistic.md` 在 `14-全栈元框架` 目录与全库中均不存在（组文件所列路径同样失效，全库 `find -name '*MFW-187*'` 无结果），无代码可裁决，不修改文件。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（RBL-493 单值/数组 requiredVersion 最高兼容版与不可满足抛错/非 singleton 共存；RBL-497 fail-fast 中止在途并跳过排队/collect-all 重试回写/summary；RBL-498 适配器 config/build/stats/transform 与能力分支/未知引擎抛错；RBL-500 19 节点 22 边全覆盖无悬空端点；MFW-005 serializeRSC 模块清单/hydrate 返回元素描述不调用组件/缺失模块抛错；MFW-013 异步与嵌套异步组件展开、无 `[object Object]`、流在所有写入后结束；MFW-151 边缘路由改写/ASSETS 回退/渲染壳；MFW-167 过期返回旧值 + 后台刷新同 jitter + 刷新单飞；MFW-171 下单幂等/事务/瞬时错误 RetryableError/isTransient 分类；MFW-190 缓存命中克隆/并发首取共享/SWR 返回旧值并更新/ tag 立即失效/ no-store 直通；MFW-193 段级精确匹配/from 来源过滤/back 与 push 兜底；MFW-194 ETag 304 保留 Cache-Control 与默认 Vary/多值 W/ 与 `*`/disabled 跳过/custom vary；MFW-196 段级超时兜底并清 timer/断连不写兜底不写结束标记；MFW-402 L2 命中/同请求 Promise 单飞与 L3 回填 ttl/负缓存不写 L1 且过期重试/invalidate 前缀清理；MFW-405 未改回归：双源 tag、模板模式化、unknowns 非空；MFW-406 SHELL_LEAK 退化/aboveFold 超限以段 id 指认/字段别名/合法通过）：`ALL OK`。
- 精确提交本批 15 张卡 + 本报告，未带入工作区其他未提交改动。
