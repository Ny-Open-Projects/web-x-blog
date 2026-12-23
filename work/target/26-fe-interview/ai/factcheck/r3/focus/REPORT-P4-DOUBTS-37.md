# REPORT-P4-DOUBTS-37：P4 存疑逐条裁决 第三十六批（g114）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g114 共 **17 条**存疑（覆盖 21 张卡，含 12 张 ZSM + 9 张 RBL；组文件 45 张卡，涉 ZSM 与 RBL 两目录）。
- 逐条读卡裁决：**确定缺陷修复：12 张卡**（ZSM-499、ZSM-503、ZSM-509、ZSM-564、ZSM-915、RBL-037、RBL-040、RBL-041、RBL-045、RBL-049、RBL-074、RBL-076）；**不改/维持通过：9 张卡**（ZSM-999、ZSM-902、ZSM-806、ZSM-807、ZSM-809、ZSM-847、ZSM-875、RBL-048、RBL-079）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg114.mjs`，读卡片 md 抽围栏代码后 `new Function` 注入 stub），覆盖 12 张改动卡，`ALL OK`。

## 2. 修复清单（12 张）

| 卡片 | 修复点 |
|---|---|
| ZSM-499 | 环检测只判 A↔B 两节点互指（三节点环 A→B→C→A 漏检），且先 `nodes.set` 再抛错留半成品节点；`query` 对悬空 links 产出 `undefined` 项 → `addNode` 改为从新节点沿「替代」边 DFS 判可达自身（任意长度环 + 自环），成环时 `nodes.delete(id)` 回滚；`query` 跳过目标未注册的悬空链接 |
| ZSM-503 | `lastSnap` 只按 `state` 身份判断，selector 变化且 state 未变时返回旧 slice（新 selector 不生效）；layout effect 与订阅回调未隔离 selector 抛错（会打断同 store 其他订阅者）→ `lastSnap` 记录 `{ state, selector, slice }`，state 或 selector 变化即重算；layout effect try/catch；订阅回调 try/catch 并 `console.error?.` 记录，保持退订与引用稳定语义 |
| ZSM-509 | `parentOf` 只在代理 `get` 时登记，快照遍历过的子树缺父子链；每次 `get` 新建 Proxy 导致代理身份不稳定 → `snap` 遍历时同步登记 `parentOf.set(v, obj)`；新增 `proxyCache` WeakMap 复用 Proxy，`state.user === state.user` 稳定 |
| ZSM-564 | `let lamport = 0` 声明在 `broadcastChange` 之后（可读性/时序风险）；接收远端事件不推进本地时钟（与答文「本地 seq + max 收到值」不符）；`timeline.sort` 每消息就地重排 → 声明前置；`onmessage` 收到数值 lamport 时 `lamport = Math.max(lamport, lp)`；排序改为 `[...timeline].sort(...)` 副本渲染；`crypto.randomUUID` 加可用性兜底 |
| ZSM-915 | `_drain` 直接 `fn()`，fn 同步抛错时槽位已 `active++` 却不释放（并发泄漏）且循环中断；示例 `sleep` 未定义 → `Promise.resolve().then(fn).then(resolve, reject).finally(...)` 保证同步抛错也转 rejection 并归还槽位；示例补 `const sleep = (ms) => new Promise((r) => setTimeout(r, ms))` |
| RBL-037 | 键名未转义正则元字符（`__A.B__` 会被当通配符误匹配 `__AxB__`）；非字符串用 `String(value)`，Date 输出非合法 JS 字面量 → 键名转义后以 `(?<![\w$])…(?![\w$])` 标识符边界匹配；值统一 `JSON.stringify`（Date 走 `toJSON` 成 ISO 字符串），`undefined` 特判 |
| RBL-040 | `publicPath` 末尾带 `/` 时拼出双斜杠；入口匹配 `f.startsWith(n)` 会把 `apple.js` 误吸给 `app`；`emitAsset('index.html')` 同名资产冲突（答文要求已存在则替换）→ 构造时去尾斜杠、`assetUrl()` 统一拼接；`findEntryJs()` 按「entryName 精确或仅 `.段` 后缀」匹配；同名 `index.html` 优先 `updateAsset` 否则 `emitAsset` |
| RBL-041 | `t.makeStart/t.emitStart/t.before` 只打点不消费（四段只输出 `buildModulesMs` 一段）；`totalMs: +stats.endTime && ...` 写法怪异 → 补 `afterEmit` 钩子并在 `done` 输出 `prepareMs / makeMs / emitMs / totalMs` 四段（缺钩子时给 null），`beforeCompile` 处重置 `t`，`totalMs` 显式判断 `startTime/endTime` 非空 |
| RBL-045 | `err ? reject : resolve` 把 falsy 的 `''`/`0` 误判为成功；`tapPromise` 回调同步抛错从 `promise()` 同步抛出而非 rejected；sync tap 抛错同样同步抛出；`tapAsync` 回调同步抛错未归一 → 改 `err != null` 判错；`Promise.resolve().then(() => t.fn(...args))` 包 tapPromise；`tapAsync` executor 内 try/catch reject；`promise()` 整体 try/catch 返回 `Promise.reject` |
| RBL-049 | CSS 先按原内容算 hash 再替换 `url()` 引用，产物名与最终内容不一致（内容变但 hash 仍是旧的）→ 改为三阶段：先重命名 js/图片 → CSS 按引用替换后的内容算 hash 并写入映射 → HTML 用完整映射统一替换；引用替换改 `split/join` 处理 `'…'`/`"…"`/`(…)` 三种边界（无需正则转义） |
| RBL-074 | re-export 链只透传一层（更深层不传播），`queue` 收集后从未消费，`used.get(target.id).add(name)` 给不导出该名的模块加了脏标记 → 改为 `byId` 索引 + `mark`/`queue` BFS 传播：入队去重、消费队列时「本模块直接导出即终止，否则沿同名 import 来源继续标记」，支持 A→B→C 任意深度 |
| RBL-076 | `_external` 只取 `path.basename`，不同外部目录同名文件互相覆盖 → 保留完整相对路径（`..` 段替换为 `_up`）拼进 `_external/`，并同步修正卡片注释示例 |

## 3. 不改/维持通过（9 张）

- `ZSM-999`：支付流程设计题，`after: 30000 → confirming` 是「支付 API 超时后进入后端确认态」的业务口径（confirming 另有 60s → failed 兜底），与答文「confirming 是前端乐观与后端真相之间的缓冲态」自洽，维持。
- `ZSM-902`：`useOptimMutation` 代码为统一封装模板（快照回滚），并发 patch 队列已在答文中作为大型应用进阶方案明确说明「快照互相覆盖」的局限，口径可辩，维持。
- `ZSM-806` / `ZSM-807` / `ZSM-809` / `ZSM-847` / `ZSM-875`：系统设计/演练脚本/沙盘推演/九场景表，代码块为 `const DESIGN = {…}` 形式的伪码骨架与要点清单，无可执行逻辑，与评分点自洽，维持。
- `RBL-048`：正则改写 import 的字符串/注释误伤在评分点中明确作为考察意图（「能说出正则方案的缺陷」），示意，维持。
- `RBL-079`：常量折叠/死代码/未用变量删除的字符串与注释误伤、副作用表达式边界同样在评分点与代码尾部注释中明确声明为考察意图，示意，维持。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（ZSM-499 三节点环/自环/非替代环/悬空链接/失败回滚/孤立统计；ZSM-503 快照稳定/无关变更不重渲/selector 切换重算/撕裂兜底/selector 抛错隔离/退订；ZSM-509 代理身份稳定/微任务批处理/结构共享/冻结/叶子相等早退/深层数组变更失效链/替换子树追踪；ZSM-564 广播字段/Lamport 接收推进/排序副本/快照响应；ZSM-915 FIFO/并发上限/同步抛错释放槽位/setLimit 收缩；RBL-037 字面量注入/子串保护/Date 序列化/元字符转义/仅 js；RBL-040 单斜杠/入口精确匹配/多入口缺失/同名替换/空 publicPath；RBL-041 四段耗时/重建标志/权威总时长；RBL-045 串行顺序/falsy err 中断/各类同步抛错；RBL-049 重写后内容算 hash/HTML 引用同步/三种边界；RBL-074 多层 re-export 传播/纯模块摇除/副作用模块保留；RBL-076 路径相对化/逃逸防护/同名不冲突）：`ALL OK`。
- 精确提交本批 12 张卡 + 本报告，未带入工作区其他未提交改动。
