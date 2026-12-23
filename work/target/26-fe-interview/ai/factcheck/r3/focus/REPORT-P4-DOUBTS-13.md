# REPORT-P4-DOUBTS-13：P4 存疑逐条裁决 第十二批（g089~g090）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g089~g090 的 `P4-未标注需人工读` 共 **34 条**（g089 15 条 + g090 19 条），全部为 `06-算法与手写` 目录下的 HW 手写代码卡。
- 逐条读卡裁决：**确定缺陷修复：34 张卡**，无维持通过项。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式，覆盖 21 张核心卡（含确定性假时钟测 leading/maxWait、背压与事件式关闭、SWR 并发去重、Blob 重试与超时、Proxy 删除通知、循环遍历计数、乐观对账、idleThrottle 单排队、键序无关快照对比等），全部通过。
- 过程中发现并修正了 4 处替换副作用：HW-086/HW-122/HW-140/HW-148 的示例注释前缀被 span 替换吞掉（已补回）。

## 2. 修复清单（34 张）

| 卡片 | 修复点 |
|---|---|
| HW-036 | 速写版 `start` 在 `step` 之后声明，TDZ 时序隐晦 → 提前声明 `let rafId, start` |
| HW-044 | `setValues` updater 内嵌套 `setErrors`（StrictMode 双调用反模式）、`handleBlur` 用旧 `values` → 引入 `valuesRef` 同步最新值，change/blur/submit/reset 统一走 ref |
| HW-048 | 速写版与标准版 `clearTimeout(timer)` 后判 `!timer` 恒真，leading 与 maxWait 同帧双发 → 记录 `hadTimer` 后再清空，leading 命中本轮直接返回 |
| HW-064 | `#drain` 循环内每次 shift 都 `#scheduleNext()` 挂多个冗余定时器 → 循环外仅排一个 timer |
| HW-065 | 整体超时 `setTimeout` 正常完成不清，Node 下拖住进程 → `Promise.race(...).finally(() => clearTimeout(timer))` |
| HW-072 | `replace` 正则粗暴改写 hash 后带查询串的 URL、兜底路由未注册时静默 → 保留 hash 前路径与查询串、仅替换 `#` 后部分；`#resolve` 忽略 hash 内 query 并在兜底未注册时 `console.warn` |
| HW-086 | `close()` 50ms 轮询、背压单槽 `queueFull` → 改 `idleWaiters` 事件式通知与多生产者 `queueFullWaiters` 唤醒，关闭时唤醒残留生产者返回 `closed` 拒绝 |
| HW-087 | 刷新成功 `cache.set` 按时序清 promise 字段、stale 分支 `at` 语义含糊 → 按 promise 身份比对仅清自己的在途标记，错误同理；`at: item ? item.at : 0` 明确 |
| HW-088 | 失败后 rejected promise 永久留缓存、成功 then 内重复 `cache.set` → 失败按身份清除缓存允许重试，去冗余写入，缺路由显式 reject |
| HW-089 | `for..of` 遍历 handlers 同时 `splice`、`off` 只删首个重复注册 → 遍历快照并检查仍在册；`off` 倒序移除全部重复 fn |
| HW-090 | `ric` 回调 `await task()` 使 `timeRemaining()` 失真、多次 `warm` 重复排 rIC → 同步预算循环内启动异步预热（await 移出循环），加 `scheduled` 去重 |
| HW-096 | 单阈值 `intersectionRatio` 抖动边界重复起算、hidden flush 结算未达 50% 项 → pending 增加 `confirmed` 达标标记，`#settle` 默认仅结算已确认项 |
| HW-098 | 重试回队 `priority: 0` 丢原优先级、`#load` 无超时占并发槽 → 回队保留 `priority`，新增 `loadTimeout` 超时清理定时器 |
| HW-113 | 失败 rejected promise 常驻 cache、高并发 onProgress 乱序 → `#load` 失败时从 cache 删除允许重试，注释明确进度以计数为准 |
| HW-115 | `leading` 后 `firstInvokeAt` 偏移一次 wait、debounceAsync queue 重放无 try/catch 且 `running=false` → leading 首次即设基准；重放期间保持 `running=true`，异常由 finally 复位 |
| HW-116 | `cancel` 只置 `scheduled=false` 不取消已入队 rAF → 保存 `rafId` 并真正调用 `cancelAnimationFrame` |
| HW-117 | 缓存无 TTL/上限、命中不取消在途旧请求 → 加 `cacheTtl/cacheCap` 与 LRU 近似淘汰，命中时自增 seq 并 abort 旧请求 |
| HW-119 | `reset` 顶层整体还原、`deleteProperty` 只标脏不通知 → 逐字段深快照还原，删除时触发 `onChange(p, undefined, dirty)` |
| HW-120 | 环目标被正常 visit 与 `<circular>` 标记 visit 两次，`stats.nodes` 重复计数 → 栈检测前置到计数/visit 之前，环只标记一次 |
| HW-122 | `#abort` 只设 `#pendingAbort` 未消费，旧 navigate 完成后覆盖 `current` 并遗留缓冲层 → 导航 token `#token` 中断数据阶段与动画阶段，取消 WAAPI 动画并清理 `[data-route-buffer]` |
| HW-128 | roving tabindex 与 `aria-activedescendant` 混用、PageUp/Down 固定 10 行 → 统一 roving tabindex（当前行 0 其余 -1，去掉 `aria-activedescendant`），PageUp/Down 按视口行数计算 |
| HW-131 | `pending` 无确认清理路径致同 id 重复渲染、`afterId` 声明未用 → `reconcile` 按服务端 id 清理已确认 pending，支持 `afterId` 锚点插入与失效冲突检测 |
| HW-133 | 每次触发排一个 rIC 堆积回调、降级分支固定 200ms 忽略 `timeout` → `queued` 单回调去重；降级 `setTimeout` 取 `min(200, timeout)` |
| HW-136 | `performance.mark` 后未 `measure`、`el` 参数未使用 → mark 配 `measure` 供 Performance 面板消费，`el.dataset.blockReady` 落就绪时间 |
| HW-140 | 失败分片 `next=i` 无限重试无退避、resolve 条件依赖 finally 兜底 → `maxRetries=3` + 指数退避，单分片重试期间保持 `active` 占用，仅 `uploaded.size === chunks` 才 resolve |
| HW-142 | `<col>` 无 `offsetWidth`，未设宽度列从 0 起 → `parseFloat(cols[i].style.width) \|\| th.getBoundingClientRect().width` |
| HW-148 | 无 `scheduler` 降级、abort 后已启动任务不中断 → 内置 `requestIdleCallback/setTimeout` 降级 `postTask`，全局 abort 传播到每任务 `taskCtrl.signal` |
| HW-149 | 相对时间缺小时档、`RelativeTimeFormat` 每次新建 → 补 60min~24h 小时档并缓存 `Intl.RelativeTimeFormat` 实例 |
| HW-154 | `safeLoop` 的 token 无对外 cancel、无间隔参数易忙循环 → 新增 `cancel()` 取消令牌与 abort，循环支持 `interval` 可选等待 |
| HW-160 | indeterminate 从 `target=5` 但 `value=0` 起步慢、模式切换 rAF 竞态 → 起步即置 `value/target ≥ 5`；每次 `tick` 先取消旧 rAF 保单循环 |
| HW-162 | `--font-${family}` 含空格非合法 CSS 自定义属性名、`face.family` 与 `criticalFonts` 不对齐 → 归一化去引号/空白并用 `[^a-zA-Z0-9_-]+ → -` sanitize 属性名 |
| HW-165 | `setValidity` anchor 传 shadow 内 input 定位依实现、`valid ? {} : ...` 写法冷门 → anchor 改 light DOM 宿主并显式 `{ valid: true }` |
| HW-167 | `JSON.stringify` 键序敏感、`undefined` 字段不对称 → 新增 `deepEqual`（键序无关、undefined 对称）替代字符串比较 |
| HW-170 | 未知 `level` 致 sort 相减得 NaN → `#order(level)` 兜底 99 排最后，暂停/恢复排序统一使用 |

## 3. 不改/维持通过

- 本批 34 条均有可落地改动，无维持通过项。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟：`ALL OK`。
- 精确提交本批 34 张卡 + 本报告，未带入工作区其他未提交改动。
