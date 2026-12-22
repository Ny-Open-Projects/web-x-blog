# fix-R2 修复记录

> 修复工程师：general-purpose-20。逐条先读卡片确认问题成立再改；已修项 `js/javascript` 代码块全部过 `node --check`（JSX/TS 豁免）。

## g004（6 条）

### 已修

| # | 卡片 | 改动要点 |
|---|---|---|
| 1 | ARC-128-契约测试-前后端契约---Pact-思想-如何落 | `import { PactV3, MatchersV3 } from '@pact-foundation/pact-v3'` → `'@pact-foundation/pact'`（包名 404，两符号由主包导出） |
| 2 | ARC-124-单测架构-Vitest-配置体系---mock | `vitest.workspace.ts` + `defineWorkspace` 整段替换为单份 `vitest.config.ts`，用 `defineConfig({ test: { projects: [...] } })`（workspace 文件 Vitest 4 移除、`vitest/config` 已无 `defineWorkspace`）；两个项目配置内容与注释原样保留 |
| 3 | ARC-366-前端基建深水区-本地-Mock-与接口仿真 | `return delayed(3000, goodsList)` → `{ await delay(3000); return HttpResponse.json(goodsList); }`，handler 改 `async`，import 补 `delay`（MSW 无 `delayed`，`delay` 不产出响应） |
| 4 | ARC-412-架构深水区-组件树的错误传播设计 | 补 `retryKey` 状态：`componentDidCatch` 首次失败时清 `error` 并 `retryKey+1` 强制重建子树（真正实现"自动重试 1 次"）；fallback 仅在重试后仍失败时出现；删除语义矛盾的"重试中静默占位"分支，改用 `React.createElement(React.Fragment, { key: retryKey }, children)` 保留 JS 语法（不引入 JSX） |
| 5 | ARC-806-笔试-手写降级开关矩阵 | 补实例字段 `notify` 并在构造器 `this.notify = notify \|\| null`（原 `this.notify?.()` 恒 undefined）；`#startAuto` 去掉无用 `notify` 形参并加 `if (!monitor) return` 空值保护 |
| 6 | ARC-334-笔试题实现组件库的-Dropdown-键盘导航 | `enabled` 提到组件作用域；新增 `useEffect` 在 `open`/`active` 变化时调 `focusItem(active)`（只改 tabIndex 不移动焦点，导致 onKey 永远收不到按键）；抽 `openMenu`/`closeMenu`，触发器同时支持 Enter/ArrowDown 打开；`move` 对 `cur<0` 补边界（ArrowUp 从末项起）；Esc 统一走 `closeMenu` 归还焦点。另修正同处 JSX：`{/* roving tabindex */}` 原本夹在属性列表中（属性位置不合法），改为 map 回调加括号、注释前置 |

### 驳回

| # | 卡片 | 理由 |
|---|---|---|
| — | — | 无 |

## g007（10 条）

### 已修

| # | 卡片 | 改动要点 |
|---|---|---|
| 1 | SOFT-950-笔试题-手写裁员补偿计算器 | 按《劳动合同法》第 47 条纠正折算：`frac>=0.5 → +1`、`0<frac<0.5 → +0.5`；12 年上限只在 `monthlyAvg > cap3x`（高收入者）时施加，`capped` 只反映基薪封顶；正文与评分点同步改为「满 6 月不满 1 年按 1 年计、不满 6 月计 0.5 个月」。实跑输出 `{n:4, capped:true, amount:120000}` 与注释一致 |
| 2 | SOFT-975-笔试题-手写跳槽总包对比计算器 | 代码本身正确（`bonusRate` 为年额系数、逐月摊 `/12`），只修注释算术：`cur3y=1449000`、`next3y=1732200`、补 `delta=283200`。node 实跑与之逐项吻合 |
| 3 | ZSM-053-手写迷你Jotai原子store | 把 `proxyGet` 提为 IIFE 内共享函数（用 `collecting` 记录当前收集范围，write 分支不再 ReferenceError）；新增 `depUnsubs`，重算前先解绑上一轮挂在依赖上的失效回调（修监听器随重算无限累积）；`notify` 空值取 `new Set()`；返回值去掉误导性的 `proxyGet: null`。冒烟测试：派生读/派生写/两次失效通知均正常 |
| 4 | ZSM-457-笔试手写状态压缩存储器 | 体积阈值从 `patches.length*10 > len*6`（实为 600% 且按 10 字节估算）改为比较补丁真实序列化长度：`JSON.stringify(record.patches).length > JSON.stringify(encoded).length * 0.6`，与正文「超全量 60%」一致 |
| 5 | ZSM-459-笔试手写状态层-Abort-传播器 | 父 signal 监听改为保存命名回调 `_onParentAbort` + `addEventListener`；`dispose()` 用 `parent.ac.signal.removeEventListener('abort', this._onParentAbort)` 真解绑（原 `_parentUn?.()` 恒为空操作） |
| 6 | ZSM-468-笔试手写状态层的降级开关矩阵 | 降级判定改为 `abilities.get(d) === false \|\| caps.get(d)?.active === false`，并在 `reevaluate` 开头先递归定态依赖（避免 Map 插入序影响）；抽 `isDown/reasonsOf`，`use()`、`status()` 的原因链同步。实跑 `api=false → index=false → search=false`，恢复后全 `true` |
| 7 | ZSM-502-Zustand的createJSONStorage源码级解析 | 「接口约定四方法」→「三方法」（StateStorage 只有 `getItem/setItem/removeItem`） |
| 8 | ZSM-507-XState的actor模型与状态机串行化 | `onDone.actions` 改为 `assign({ user: ({ event }) => event.output })`，import 补 `assign`（v5 action 返回值不写回 context） |
| 9 | ZSM-508-Zustand的immer中间件源码级差异 | 三处：①不再读 `store.setState` 作实现（取到的是包装自身，无限递归），改调用中间件入参 `set`；②`typeof updater === 'function' ? produce(updater) : updater`，支持对象形式；③正文「produce 返回 undefined 才用 draft」改为「produce 返回已定稿状态，直接交给 set；recipe 同时 mutate 又 return 才报错」 |
| 10 | ZSM-514-XState的context与扩展状态设计 | 两处 action 返回值改 `assign`：`assign({ value: ({ event }) => event.value })`、`assign({ retries: ({ context }) => context.retries + 1 })`，import 补 `assign` |

### 驳回

| # | 卡片 | 理由 |
|---|---|---|
| — | — | 无 |


## g009（14 条）

### 已修

| # | 卡片 | 改动要点 |
|---|---|---|
| 1 | ZSM-566-XState的Stately可视化编辑器与代码双向同步 | import 拆两行：`setup/createActor/assign` 来自 `xstate`，`inspect` 单独来自 `@xstate/inspect`；`entry` 改 `assign({ paid: true, paidAt: () => Date.now() })`（顺带补 `paid: true`，否则 `canRefund` 的 `context.paid` 永远 false、守卫成死代码）；`inspect(window)` → 先 `inspect({ iframe: false })` 再 `createActor(machine, { inspect })` |
| 2 | ZSM-571-笔试手写依赖图环检测与拓扑排序 | 报告所述 `??=` 语法错误不成立（见驳回），改为修同卡的 topoOrder：末尾 `return order.reverse()`（原序是「消费者优先」，与正文「无依赖者先算」相反），并让 `levels()` 建立在该依赖优先序上 |
| 3 | ZSM-571-同一卡 | `levels()`/`topoOrder()` 注释按实跑重写：`['items','total','discount','badge']`、`[['items'],['total'],['discount'],['badge']]`（原注释层级与等价序均错误） |
| 4 | ZSM-582-小程序跨页面与分包的状态共享 | `setState` 支持函数式入参 `typeof patch === 'function' ? patch(state) : patch`，用例 `store.setState((s) => ...)` 不再把 `cartCount` 写成 `{}` |
| 5 | ZSM-584-笔试手写LWW字段级同步引擎 | `counterDeltas` 改为按待同步队列聚合（直接导出累计值会被对端做加法再累加一次）；`get` 改 `fields.get(k)?.value ?? counters.get(k)`；同 ts 决胜注释按 JS 字典序改为 `'phone' > 'pad'` → `A A`。实跑 `A A / 2 / 90` |
| 6 | ZSM-586-iframe与微前端的状态同步通道 | 回调提为具名 `onMessage`，`pagehide` 里按名 `removeEventListener('message', onMessage)`（箭头函数无 own `arguments`，strict mode 亦禁 `arguments.callee`） |
| 7 | ZSM-590-笔试手写离线操作队列与重放引擎 | 冲突分支补 `stats.pending--`，实跑 `{ pending: 0, conflict: 1, queueLen: 0 }` |
| 8 | ZSM-596-笔试手写版本向量合并决策器 | 新增 `initial` 选项替代无效的 `Object.assign(a, {...})`（vv 在闭包里改不到，两副本并非同源）；向量比较加按键排序的 `canon()`（A,B vs B,A 键序假负）；`b.receive(...)` 注释改 `{ action: 'applied', value: 30 }`。实跑四条输出吻合 |
| 9 | ZSM-598-Service-Worker做跨端状态中枢的可行性 | `catch { throw e }` → `catch (e) { throw e }`（可选绑定下 `e` 未定义） |
| 10 | ZSM-599-笔试手写Leader转发的多tab连接聚合器 | `ws.onclose` 不再 `elect()`（本 tab 仍持锁 → 新 request 排队死锁），改 `if (isLeader) setTimeout(becomeLeader, 500)` 原地重连；`becomeLeader` 加 `readyState <= 1` 去重 |
| 11 | ZSM-599-同一卡 | 降级路径拆分 `claimOnce()`（纯竞争）+ `startFallbackHeartbeat()`（定时器只建一次），修掉心跳自调用导致定时器指数增长 |
| 12 | ZSM-602-状态重渲的三类根因与对应修法 | 删掉「selector 内调 useMemo」的 GOOD 示例，改 `useStore((st) => st.todos)` + 组件内 `useMemo`，注明 selector 在 getSnapshot 中被渲染外调用、不能调 hook |
| 13 | ZSM-604-笔试手写selector排行榜与放大系数分析器 | 用例 store 改不可变更新（原 `Object.assign(this.state, p)` 引用不变 → 缓存永远命中）。实跑 `{ calls: 4, cacheHitRate: 0.25, amplification: 1.3 }` 与注释一致 |
| 14 | ZSM-615-React并发特性对状态库的额外要求 | 正文改为与代码同向：`useDeferredValue` 可包 `useStore` 读到的值（前提是走 useSyncExternalStore 有订阅）；要避免的是绕过订阅直接 `getState()` 取值 |

### 驳回

| # | 卡片 | 理由 |
|---|---|---|
| 2 | ZSM-571 | 报告称 `(adj.get(from) ??= new Set()).add(to)` 语法错误，但现文件 `addEdge` 已是 `if (!adj.has(from)) adj.set(...); adj.get(from).add(to)`，`node --check` 通过；文件内唯一 `??=` 是 `out[l] ??= []`（合法）。问题不存在，不改（该卡真正的问题按 #2/#3 已修） |
