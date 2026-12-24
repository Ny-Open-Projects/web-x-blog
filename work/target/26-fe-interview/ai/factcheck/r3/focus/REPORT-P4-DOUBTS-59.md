# REPORT-P4-DOUBTS-59：P4 存疑逐条裁决 第五十九批（g136）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g136 共 **5 条**存疑行，对应 **9 张**卡片（AGT-038/047/053/055/060 为合并行，AGT-033、VIZ-309、VIZ-328、AGT-016 各 1 条）；组文件 `groups/g136.txt` 共 45 张卡，覆盖 `21-数字孪生专题/04-大屏与数据图表/` 与 `22-Agent前端专题/02-Agent开发/`。
- 逐条读卡裁决：**修复 7 张**（AGT-038、AGT-047、AGT-055、AGT-060、AGT-016、VIZ-328、AGT-033）；**不改 2 张**（AGT-053、VIZ-309）。
- 存疑焦点有两类：一类是「代码块末尾用法示例引用应用上下文（`agentLoop`、`app`、`SYSTEM_PROMPT`、`searchDocs`、`currentTraceId`），单独跑会报未定义」，经实读确认这些是**跨卡/宿主上下文约定**（答文已声明或属题面固有），不是缺陷；另一类是实现与答文承诺的口径缺口，本次修复集中在后者。

## 2. 修复清单（7 张）

| 卡片 | 修复点 |
|---|---|
| AGT-038 | 答文承诺「控制并发数（信号量）避免同时打爆 LLM 限流；每个分支独立超时」，但实现是裸 `Promise.allSettled(experts.map(e => e.run(q)))`——**并发无上限、单分支无超时**，专家数一多即打爆限流、单个专家卡死会拖住整个 fan-out → 新增 `Semaphore`（名额在 `release` 时直接移交给等待者，避免名额被后来者抢走），`fanOut` 增加 `concurrency`/`timeoutMs` 参数，每分支用 `Promise.race` 独立超时并在 `finally` 清理定时器、释放名额；失败原因取 `reason.message` 而非 `String(reason)`，避免把 `Error: ` 前缀喂给模型 |
| AGT-047 | server 侧注释称「内部生成 delta 时同步 push 进 cache.events」，而 `live.on('event')` 里又 `cache.events.push(data)`——**同一条 delta 会被缓存两遍**，回放时 id 与内容对不上（答文要求「回放与续推不重不漏，靠 id 对齐」）→ 明确缓存是唯一事实源：上游只产出 delta，入缓存只发生一次；client 侧 `consume` 在**正常结束但未收到 `[DONE]`** 时会无限重连（原逻辑只在 catch 分支判 `attempt >= 5`）→ 补上正常结束路径的重连次数上限 |
| AGT-055 | 答文要求「统一超时防挂死」，但高危工具等待人工批准的 Promise **没有任何超时**——用户不响应即永久挂住 Agent；且 `notifyUser` 抛错会绕过 catch 直接炸掉循环 → 批准等待也套 `withTimeout(120_000)`，并把整个流程纳入 try/catch（批准超时/通知失败同样以观察结果回给模型） |
| AGT-060 | 答文要求「日志不落敏感数据（复用脱敏管道）」，但**错误分支直接 `String(e)` 未脱敏**——工具异常常带参数、路径、用户数据；成功分支 `redact(JSON.stringify(args))` 在**循环引用参数**时 `JSON.stringify` 抛错，会把打点连同业务一起炸掉 → 错误信息过 `redact`；参数预览抽成 `safePreview`，`JSON.stringify` 失败降级为 `String(args)` |
| AGT-016 | 结果截断用 `const text = JSON.stringify(result)`，当工具返回 `undefined` 时 `JSON.stringify` 得到 `undefined`，随后 `text.length` **抛 TypeError**（工具返回 undefined 是常见情形）→ `JSON.stringify(result ?? null) ?? 'null'` 兜底后再判长度截断 |
| VIZ-328 | `runOne` 中 `const browser = await this.acquire()` 在 try 之外——**实例启动失败时异常直接抛出，`task.res/rej` 都不会被调用**，`await pool.render(...)` 永久悬挂；`pump` 里 `this.runOne(task).finally(...)` 产生的 rejected promise 未被处理 → 启动移入 try，成功后置空 `browser` 引用避免误关，失败时 `browser.close()` 加 try/catch；`pump` 补 `.catch(() => {})` 兜住未处理拒绝 |
| AGT-033 | 答文关键交互明写「流式输出时自动吸底滚动，但用户向上翻历史时要暂停吸底」，实现里**完全没有吸底逻辑**（`onScroll` 只更新 `scrollTop`）→ 补 `stickToBottomRef`（距底 ≤1px 才算吸底）+ `useEffect` 在内容增长时滚到底部，用户上翻历史后不再被拉回；`lastContentLenRef` 记录上次长度避免重复滚动 |

## 3. 不改清单（2 张）

| 卡片 | 裁决 |
|---|---|
| AGT-053 | 存疑点为「用法示例引用 `SYSTEM_PROMPT`/`retrievedDocs`/`memorySummary`/`historyMessages`」。实读确认：这些是宿主应用注入的上下文，答文本身即按「分层组装器 + 外部素材」给出契约；核心实现（按优先级排序分配预算、`trim: 'front'` 丢旧保新、逐层裁剪到 cap、输出 token 账单 `bill`）与答文逐条对应且逻辑自洽 → 不改 |
| VIZ-309 | 存疑点为「`performance.memory` 是 Chromium 私有属性，Safari/Firefox 采不到内存」。实读确认：代码已用 `const m = performance.memory; if (m) this.record(...)` 做能力判空，答文也已注明「只有 Chromium 提供 `performance.memory`，其他浏览器跳过」——**口径自洽且有降级** → 不改 |

## 4. 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g136.txt` → `touched 7 blocks 7 fails 0`。
- 实抽代码冒烟（`/tmp/tg136.mjs`，TS/TSX 块经 esbuild 转译后以 AsyncFunction 注入 stub 执行）：覆盖 7 张改动卡，`ALL OK (7 cards)`，进程正常退出。
  - 断言摘要：AGT-038 并发上限生效（6 专家 / 并发 2 → 实际峰值 ≤2 且能达到 2）、单个专家失败不影响整体且失败原因（去 `Error:` 前缀）进入聚合提示词、单分支独立超时（50ms）触发并写入「专家执行超时」；AGT-047 带 `last-event-id=1` 只回放 id 2、首次连接全量回放 3 条且缓存**未被重复写入**（长度仍为 3）；AGT-055 low 风险直接执行、high 风险挂起并发出 `confirm_needed`（含 approvalId）；AGT-060 成功路径 span 字段齐全（traceId/parentSpanId/tool/resultLen）、敏感值已脱敏、**循环引用参数不再炸掉打点**、异常路径错误信息脱敏且仍向上抛；AGT-016 白名单外拒绝、非法 JSON、参数校验失败、正常执行四类均符合预期；VIZ-328 正常渲染、渲染失败重试后抛出、**超时抛 render-timeout 且实例被 close**、**实例启动失败时任务 reject 而非悬挂**；AGT-033 静态断言吸底逻辑齐备（`useEffect` + `scrollHeight` 判定 + `scrollTop = el.scrollHeight`）且 TSX 可被 esbuild 编译。
- 未做全库复扫（由主会话统一执行）。
