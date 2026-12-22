# fix-R4 修复记录

> 修复工程师：general-purpose-27。逐条先读卡片确认问题成立再改；已修项 `js/javascript` 代码块全部过 `node --check`（JSX/TS 豁免）。输入为 g010（16 条）、g014（15 条）。

## g010（16 条）

### 已修

| # | 卡片 | 改动要点 |
|---|---|---|
| 1 | ZSM-619 | `compare()` 的相对性能输出结论前后矛盾：`diff = rb.mean/ra.mean` 不再先 toFixed，按 `diff>=1 ? 慢 diff.toFixed(2)x : 快 (1/diff).toFixed(2)x` 二选一输出；同步示例注释改为 `b 比 a 快 90.00x` |
| 2 | ZSM-630 | mutation 状态机无 `fetchStatus`：正文「统一成 {status,fetchStatus}」改为 v5 单一 `status` 且明示没有 `fetchStatus`；代码骨架删去 pending/success/error 三处 `fetchStatus` 字段 |
| 3 | ZSM-631 | 追问钩子结论纠正：结构相同的对象字面量每次新建 hash 仍相同（hashKey 按结构序列化）；真正导致缓存分裂的是 key 里每次求值不同的**值**（Date.now/随机数/新生成的排序器） |
| 4 | ZSM-632 | `dehydrate` 无 `defaultShouldDehydrateQuery` 选项，改为 `shouldDehydrateQuery` |
| 5 | ZSM-637 | 「old 为 undefined 时 updater 不执行」错误：改为 v5 走 `functionalUpdate`、updater 会以 undefined 调用并自动建条目；示例注释「updater 不执行！」改为「返回值自动建条目」 |

### 驳回

| # | 卡片 | 理由 |
|---|---|---|
| — | — | 暂无 |

### 续修（第 6~16 条，幂等复查）

已修：

| # | 卡片 | 改动要点 |
|---|---|---|
| 15 | ZSM-665 | `actor.start({ system: [cartActor] })` 不是 v5 API：改为 cart 作为 checkout 的子 actor `enqueue.spawnChild('cart', { id:'cart', systemId:'cart', input })`，两 actor 才进同一 system（实测 `system.get('cart')` 可用、`sendTo('cart')` 投递成功）；`ADD_ITEM` 动作从返回 `{context}` 改为 `assign({ items })`；正文补「两个根 actor 各建 system，须先有父子关系」 |
| 16 | ZSM-668 | `state.meta` 在 v5 快照上不存在：正文与示例均改为 `state.getMeta()`（按 stateNode id 分组，实测 `{ 'checkout.idle': {...} }`） |

跳过（已存在，前次限流前已改好）：

| # | 卡片 | 现值 |
|---|---|---|
| 6 | ZSM-638 | import 已是 `@tanstack/query-persist-client-core` + `@tanstack/query-async-storage-persister` |
| 7 | ZSM-639 | 已是 `setQueryDefaults`，无 `setQueryDataDefaults` |
| 8 | ZSM-651 | `entry: assign({ score: ... })`，注释已标 v5 必须 assign；approved=true/score=72 → done |
| 9 | ZSM-653 | `collect` 已用 `assign`；`enqueueActions` 已直接作为 entry；done.actor 通配接收 |
| 10 | ZSM-655 | 已重写：删除 derive，改为 `proxy` + `watch((get) => ...)`，正文说明 v2 已移除 derive |
| 11 | ZSM-657 | derive 内已 `deriveCache.set(key, c)` 并登记 lastVals，失效循环可命中（5→10、7→14 成立） |
| 12 | ZSM-658 | 顺序结论已纠正：内层 logger 看不到 thunk 函数本身，但子 action 经链头重入可见 |
| 13 | ZSM-660 | `resolveTags` 兼容函数/数组，`invalidatesTags` 按 `(result,error,arg)` 传 vars，注释已为 `['getPosts','getPost']` |
| 14 | ZSM-664 | 已改为 `dispatch(usersSlice.actions.usersUpdated([...]))` |

## g014（15 条，全部新修）

### 已修

| # | 卡片 | 改动要点 |
|---|---|---|
| 1 | ZSM-879 | 完整场景 summary 注释改为 `8 节点 / 5 连接 / 3 故障点`（实跑一致） |
| 2 | ZSM-879 | 轻量场景注释改为 `4 节点 / 2 连接 / 1 故障点`、ids `['L1','L2','L3','GOV']`，并注明 remote/governance 默认 true（实跑一致） |
| 3 | ZSM-881 | 「正常晋升」调用由 `move('xstate','trial')`（hold→trial 差 2，被跳环规则拒绝）改为 `move('xstate','assess')`；实跑 `r2.ok=true`、`history=2`，与注释一致 |
| 4 | ZSM-883 | 置信度实为 75（40+20+0+15）：`render` 注释改「置信度 75/100」并列明各项加成；`>= 85` 注释改 `false`（status 无 %/ms/条 数据不加分） |
| 5 | ZSM-884 | `dupCheck()` 注释由「返回一条 0.67」改为 `[]：0.67/0.67/0.5 全部 < 0.8 不算重复`，消除紧随其后的自相矛盾 |
| 6 | ZSM-893 | `progress()` 注释 `blindAvg: 74` → `72`（(70+60+65+7×75)/10），l2:true 结论不变 |
| 7 | ZSM-895 | T5 去掉不存在的 `store.getInitialState?.()`（每次返回新字面量导致 `toBe` 必败），改为 `const INIT = store.getState()` 后 `() => INIT`；五个用例实跑全绿 |
| 8 | ZSM-895 | T1 标题与断言注释纠正：mini store 无等值短路，级联靠回调 `calls<=2` 自限（不是「同值短路」） |
| 9 | ZSM-897 | 2300ms 时实际仍是 `'D1'`（首轮重试 2000ms 刚失败、退避中，D2 约 14s 才升级），注释由 `'D2'` 改为 `'D1'` 并写清时序 |
| 10 | ZSM-899 | 成本注释改实数：首例 5.5 → `'中成本：Qualified 试点'`（原写 4.4/低成本，结论翻转）；次例 23.9 → 25.7 |
| 11 | RBL-042 | 新增 `toCjs(code, specIndex)` 极简 ESM→CJS 转换（import 具名/默认、export 声明/default/{}），buildGraph 记录「说明符→deps 下标」，产物不再直接塞原始 ESM 源码；用 3 文件工程实跑产物输出正确 |
| 12 | RBL-072 | 末尾 `return cache[id]` 改为 `return cache[id].ns`（与命中分支一致，否则调用方二次取 `.ns` 得 undefined）；同样补 `toCjs` 转换（export 用 getter 挂 exports，保住 live binding），并删掉未使用的 `setters`；产物实跑正确 |
| 13 | RBL-090 | `experimental.turbo` → 顶层 `turbopack`（Next 15.3+ 起迁移，16 默认），正文同步说明旧字段弃用 |
| 14 | RBL-103 | 反向边补 `downstream.get(d).add(t)`（原只建空 Set，`downstreamOf(changed)` 恒等于自己）；修掉悬空注释缩进；实测改 a 后 a/b/c/d 全部重算 |
| 15 | RBL-146 | `.mjs` 里 worker 分支的 `require('@swc/core')` 改为顶部 `import { transformSync }`，`transform.sync` → `transformSync`；实跑 2 成功 1 失败、退出码 1 |

### 驳回

| # | 卡片 | 理由 |
|---|---|---|
| — | — | 无（15 条问题全部成立并已修） |

