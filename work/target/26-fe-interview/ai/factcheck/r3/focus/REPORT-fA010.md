# fA010 精读报告（AI 前端交互 + Agent 可观测专题 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA010.txt`（45 张，45 个代码块）
- 实跑初态：ERR 13、EXT 1、OK(shim) 1、OK 30

## 修复（9 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-555 | 预览模板签名 `(r) => r.rows...`，但 `ToolResultCard` 以 `<T result={tc.result} />` 传的是 `result` prop，模板解构到的是 `{ result }`，`r.rows` 直接 TypeError | 三个模板统一改 `({ result: r })`，调用侧不变，SQL/文件/API 模板均能拿到真实结果对象 |
| AGT-556 | `<details onToggle={e => e.target.open && preload(content)}>` 从不 `setOpen`，`open` 恒为 false，用户展开思考块后正文永远不渲染 | onToggle 里 `setOpen(e.target.open)`；展开且内容就绪时 `preload(content)`；渲染条件改为 `open && content` |
| AGT-557 | `touched` 从未声明：`touchmove` 赋值依赖隐式全局，`scroll` 回调读 `touched` 直接抛 `ReferenceError`（严格模式/模块下写入也炸） | 顶部声明 `let touched = false` |
| AGT-560 | 低端机降级 `if (deviceTier === 'low') return <SerialCompare .../>` 写在函数外的顶层（esbuild 报 SyntaxError: Illegal return statement），整卡不可运行；且顶层 `deviceTier` 未定义 | 包进 `DualCompare({ prompt, models, deviceTier })` 组件：低端机先返回 `SerialCompare`，否则调用 `useDualStream` 渲染 `DualPane` |
| AGT-561 | 渐进状态机 `stage` 只在按钮点击时置 `full`，`thumb → mid` 从未触发，中清图与「查看高清」按钮永远不可达 | `onLoad` 时：当前 `thumb` 且 `ev.midUrl` 就位 → `setStage('mid')`；处于 `mid` 再 onLoad → `preloadFull()` |
| AGT-562 | `sel.anchorNode.closest(...)`：选区锚点通常是 Text 节点，没有 `closest` 方法，批注必抛错 | 取 `node.nodeType === 1 ? node : node.parentElement` 再 `closest('[data-block-id]')` |
| AGT-569 | 单选澄清卡初始 `sel = null`，渲染 `selected={sel.includes(o.value)}` 直接 TypeError，单选模式整卡崩 | 改为 `schema.multi ? sel.includes(o.value) : sel === o.value` |
| AGT-611 | `actions` 读 `agg.tags.includes('cost-heavy')`，但 `tags` 是本地临时计算出来的数组、`agg.tags` 不存在，成本大户动作必抛错 | 先 `const tags = [...].filter(Boolean)`，返回 `{ tags, actions: tags.includes('cost-heavy') ? ... : null }` |
| AGT-619 | 顶层 `setInterval(() => bus.emit('heartbeat', { traceId }), 5000)` 引用未声明的 `traceId`（触发即 ReferenceError）；`watchdog.on(...)` 回调里 `alertLoop(task)` 也用了作用域外的 `task` | 增 `startHeartbeat(task)` / `stopHeartbeat(traceId)` 用 `task.traceId` 发心跳并按 traceId 管理句柄；停滞告警改为 `alertLoop({ traceId })`（从事件参数取） |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA010a.js`（9 段 / 41 条）：修前 **通过 7、失败 22**；回写后 **41/41 通过**。
- 行为验证：SQL/API 模板解构 result 后拿到 rowCount/status；思考块 toggle 后 `<pre>` 渲染并触发 preload；滚动监听 0 gap 贴底跟随时不再抛错、离底锁定出气泡；低端机返回 SerialCompare、高端机双栏各持独立最终文；图片 onLoad 逐级 thumb→mid→full 且中清后出现高清按钮；Text 锚点回退父元素定位块 id；单选卡点击选中且确认回传 `{type:'choice'}`；成本大户标签触发压缩建议；心跳 emit 与停滞告警均带 traceId 且未超 60s 不告警、stop 后清理定时器。
- 修后实跑：`OK 7 + ERR 2`（`fA010-verify`，9 张卡 9 个代码块），剩余 2 个 ERR 为外部示意对象（`list` DOM 引用、`watchdog` 外部实例）。

## 其余 36 张未改

- ERR 均为外部上下文/框架示意：AGT-558/570/573（`stream` 外部流对象）、AGT-559（浏览器 `EventSource`）、AGT-579（`netInfo`）、AGT-580（`BroadcastChannel`）、AGT-582（`steps` 外部列表）、AGT-584（`pipe` 组合器）、AGT-602（`traces` 外部仓库）、AGT-615（`watch` 外部订阅器）、AGT-603（`@opentelemetry/api` EXT_DEP）、AGT-574（`matchMedia`，浏览器环境 shim 后 OK）。
- 其余代码卡（AGT-533/552/553/554/563/566/567/568/571/575/576/577/578/581/583/601/604/606/607/608/609/610/614/617 等）示意自洽，未改。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-553 | `TIMEOUT_POLICY[tc.risk]` 未兜底未知 risk，取到 `undefined` 会再解构 `.action` 抛错（示意只列三档，实际应默认拒绝） |
| AGT-563 | `TypeWriter.loop` 无终止条件，flush 后仍持续 rAF 空转；`pos` 字段未用 |
| AGT-571 | `const pattern = sameParamPattern(tc, session.grants)` 计算后未使用，命中判断实际靠 `matchPattern(g.pattern, tc.args)` |
| AGT-583 | `negotiate` 在服务端版本全高于客户端时 `Math.max(...[])` 得 `-Infinity`，应显式报不支持 |
| AGT-606 | `breakdown` 对缺失 span 直接 `?.duration` 得 `undefined`，`maxKey` 排序需忽略缺失段 |
