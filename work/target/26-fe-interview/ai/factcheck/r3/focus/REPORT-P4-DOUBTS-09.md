# REPORT-P4-DOUBTS-09：P4 存疑逐条裁决 第八批（g081~g082）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g081~g082 的 `P4-未标注需人工读` 共 **39 条**。
- 逐条读卡裁决：**确定缺陷修复：39 张卡**（g081 18 张 + g082 21 张），全部为伪码助手未标注、真实逻辑缺陷、语法/数据修正三类。
- 报告自身的「需修」项（PER-685/773/777/683/681/698/730/775/774/771/721/759/702/729/699/745、PER-797/809/813/830/793/820/824/828/852/856/860/878 等）经核验已在更早一轮修复落地，本批不重复改动。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。

## 2. 修复清单（39 张）

### 05-性能与安全：PER（39 张）

| 卡片 | 修复点 |
|---|---|
| PER-687 | `observeUnload` 用 `requestIdleCallback` 测卸载耗时，调度延迟混入 → 改 `queueMicrotask` 在当前任务末尾同步采样 |
| PER-689 | `tracker.setCommonFields` 未定义 → 改 `window.tracker?.setCommonFields?.(...)`；补注 iOS UA 不含具体机型，机型库需容器/桥注入 |
| PER-690 | `promptUserConfirm/sleep/showOfflineUI` 等伪码未声明 → 补伪代码助手注释；队列上限静默 `shift()` 丢弃 → 构造器收 `onDrop` 回调通知 |
| PER-692 | Page 上 `this.getCold()` 不存在（cold 在 App 侧算）→ 改 `getApp().cold`；补 `mark/flushStages` 伪码注释 |
| PER-693 | 模块作用域裸引用 `scrollTop` 不存在 → 改 `Math.round(scrollY)`；补 `isScrolling/report` 伪码注释 |
| PER-704 | `config.setData` 不存在（运行时才注入）导致包装调用 `undefined` → 改劫持 `onLoad`，在实例上包装 `this.setData`；`route()` → `this.route`；补 Page 重写依赖运行时实现的提示 |
| PER-712 | offset 取最小绝对值的符号拼接写法脆弱且重复计算 → 改 `reduce` 选 \|offset\| 最小样本；`extractTraceFromBoot` 多次调用 → 缓存 `traceSource` |
| PER-714 | `table.default?.[s]` 缺失时得 undefined 参与比较 → 补 `?? Infinity`；`plan.execute` 抛错无隔离 → try/catch 隔离；`STAGE_HOOKS[s]()` 缺项抛错 → 可选调用；补 `STAGE_HOOKS` 伪码声明 |
| PER-717 | 构造器只收 container，`this.content/this.currentOffset()` 未定义 → 注入 `content`（默认首子元素）与数值 `currentOffset`，release 读取属性并补 `reset()` |
| PER-734 | transition 在 filter/transform 赋值之后设置，首次切换无过渡 → 先声明 transition 再改值 |
| PER-743 | `saveCriticalState/reconnectWS/refreshStaleData` 伪码未声明 → 补助手注释；visibility 与 onResumed 双路可重复 drain → `onResumed` 以 `hiddenAt` 去重并置空 |
| PER-745 | 构造器 `windowMs` 未存、定时器硬编码 50 → 存 `this.windowMs`；批量整体失败无并发上限重发 → 限并发 2 分批 await；补 `authHeaders` 伪码注释 |
| PER-757 | `probeCDN/EXPECTED_PKG/campaignId` 等伪码未声明 → 补清单驱动伪码注释；串行执行每项后即失败退出 → 改 `Promise.all` 并行，汇总后统一置 `exitCode` |
| PER-761 | `STEP_DATA/nearBottom/warn` 未声明 → 补伪码助手注释与 `STEP_DATA` 占位；`nearBottom()` 裸调用与全量挂载未判已挂载 → 改 `nearBottom()` 引用并 `!m.mounted` 过滤；`dataReady` 签名统一 `(step, m)` 返回布尔 |
| PER-775 | 冷启动阈值 1500 硬编码、`max` 拍死 → 构造器参数化 `coldMs/max`；补 `wx.cloud` 依赖运行时说明 |
| PER-779 | 分型方向疑似颠倒 → 改为 `deviceAvg` 全页压低判 `device-issue`、`pageAvg` 全机型压低判 `page-issue`、均不显著取相对更低者；`flatten` 未定义 → `cells.flat()` |
| PER-780 | `release` 溢出销毁时 `destroy(w){this.cold--}` 对热池实例误扣 → 创建时标 `__cold`，仅冷池来源实例在销毁前扣减计数，`destroy` 不再改计数 |
| PER-781 | 扩缩阈值 2/0.5 与 `windowMs=60s` 强耦合，单位换算埋坑 → 构造器参数化 `expandRate/shrinkRate`（次/秒）；缩池未检查在用实例 → 读 `pool.inUse?.()` 保证 `cur-1 > inUse` |
| PER-783 | 校验项 `check` 抛错时不记名（`failed` 空）→ 补 `verify-error:<name>` 记录；返回语义注释澄清：执行项失败但校验通过仍可复用，`reason` 作告警 |
| PER-791 | 预算耗尽直接 `return`，窗口滚动后无唤醒（队列停摆）→ 独立 `rollWindow()` + `budgetTimer` 定时唤醒重入；失败尝试不计流量 → `retry` 按 `task.sizeMB` 记账 |
| PER-795 | `names.sort()` 原地排序污染入参 → `[...names].sort()` |
| PER-802 | 计数正则 `<\\w+` 把闭合标签 `</div>` 也计入且不认自闭合/属性 → 精确匹配开标签与自闭合标签 `/ <[A-Za-z][\\w-]*(\\s[^>]*)?\\/?>/g` |
| PER-804 | 顶层标量变化写入 `out['.']` 键名异常 → 改 `$` 占位；数组缩容不产生差异（旧长数组多出的项被静默忽略）→ 逐项显式置 `null` 并输出长度字段 |
| PER-815 | 冷热档样本不足只给总 `insufficient`，无法定位 → 增 `lowInsufficient/highInsufficient` 分档标注 |
| PER-817 | `segs.load/data` 缺失时 `undefined > 500` 静默跳过 → 缺省按 0；`seen.add` 依赖返回值做 filter 副作用 → 显式循环去重；缺 `segs/flags` 缺省值 |
| PER-822 | 降档注释示例数值推演与滞回阈值不符 → 重写为逐 tick 推演示例；升级注释明确可跳档不做冷却 |
| PER-826 | 全零权重时 `sumW=0` 除零得 `NaN` → `correctedMean/weightedP75` 保护返回 `null` |
| PER-846 | 指标为 0 时 `!g` 误判缺失 → 改 `g == null \\|\\| b == null`；被抑制的 pause 明细丢失 → 补 `suppressedBy` |
| PER-848 | `mountNodes/sleep/memoryMB/measureFps` 伪码未声明 → 补助手注释；`breakpoint - step` 可能为负 → `Math.max(0, ...)` |
| PER-850 | `lowerIsBetter` 语义下超预算量符号相反（`c-b` 为负）→ 按方向计算 `over` 恒为正；`abs` 与 `rel` 优先级补注 |
| PER-854 | 区间收尾用 `Infinity` 哨兵，逻辑可读性差且依赖 `c===p+1` 恒假 → 改为循环后补收尾区段；`--text` 命令行长度限制 → 补 `--unicodes-file` 注记 |
| PER-858 | 基准值全相同易被存储层去重压缩 → 值内容随机化；结果带内部 `_writeSort` 字段 → 删字段改按 `writeTotal` 排序 |
| PER-862 | 预算满无位时仅计数后丢弃任务，空位不会补位 → 增 `queue` 与 `dequeue()`；`task.run()` 同步抛错逃逸清理 → `Promise.resolve` 包裹并在 finally 里补位；cancel 后同样补位；重复判定覆盖排队项 |
| PER-864 | 首帧校验依据 `this.mem === expected` 无法区分来源 → 引入 `source` 记录（storage/memory/fallback/user/apply），返回 `source/applied` |
| PER-868 | 挂载中调用 `goTo` 直接丢弃目标 → 记录 `queued` 目标并在当前挂载完成后补跑；校验失败时 `mounting` 状态未清理 → try/finally 覆盖整个循环 |
| PER-872 | `blocked` 每次上报都按当前 UA 现算而非记录当次环境；failTypes 统计分类不准 → `mark` 时记录 `blocked`，未 hidden 记 `blocked/timeout`、hidden-but-bounced 记 `bounce`；无 active mark 时 `report` 不再推空记录；建议按 `blocked/fail` 占比判定 |
| PER-874 | `timers` 数组每 5s 追加永不清理（内存泄漏）→ 单 `timer` + `schedule()`；`topSubtrees` 只扫顶层子元素且忽略 `exempt`、`onAlert` 在定时器里同步跑 → 改全量 `body *` 分组统计并排除 `exempt`，采样改 `requestIdleCallback` 兜底 |
| PER-840 | `snapshot` 浅拷贝（`{...x}`）嵌套对象仍共享 → `structuredClone` 兜底 JSON 深拷贝；`hookError` 返回包装器但 `handlers` 里从未被调用（`captureError` 缺位）→ 新增 `captureError` 广播统一快照，注释澄清返回包装器语义 |
| PER-842 | 某工作线程回退全量后其他 worker 仍在下载增量（重复拉取）→ 协作取消标志 `aborted`；`Array(conc).fill(worker)` 与 worker 数不等时多余空转 → 按 `Math.min(conc, changed.length)` 生成；`fullFallback` 判 `remote[0]` 需数组假设 → 兼取对象/数组形态 `fullUrl` |

## 3. 不改/维持通过

- 本批 39 条均属可落地的缺陷或表述不清，无维持通过项。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 精确提交本批 39 张卡 + 本报告，未带入工作区其他未提交改动。
