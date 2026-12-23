# REPORT-P4-DOUBTS-34：P4 存疑逐条裁决 第三十三批（g111）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g111 共 **10 条**存疑（覆盖 13 张卡，全部为 ZSM 系列；组文件 45 张卡）。
- 逐条读卡裁决：**确定缺陷/口径修复：7 张卡**（ZSM-099、ZSM-100、ZSM-1031、ZSM-1122、ZSM-1124、ZSM-302、ZSM-303）；**不改/维持通过：6 张卡**（ZSM-098、ZSM-102、ZSM-105、ZSM-108、ZSM-140、ZSM-304）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg111.mjs`，读卡片 md 抽围栏代码，TS 块经 esbuild 转译，`new Function` 注入 stub），覆盖 7 张改动卡，`ALL OK`。

## 2. 修复清单（7 张）

| 卡片 | 修复点 |
|---|---|
| ZSM-099 | 首页未加载不调 `getNextPageParam` 已落地（存疑前段不成立）；但 `fetchNextPage` 的防重复只读渲染闭包里的 `state.loading`，同 tick 连点两次时 state 尚未更新 → 两次都发出请求并重复 append 同一页；且 `fn` 失败后 loading 永不回落 → `loadPage` 改为在 `cache` 上同步占位加锁（`cache.get(kstr)?.loading` 直接返回），请求结束/失败都释放锁并 `setState(loading:false)`；`fetchNextPage` 同步检查 `cache` 中的锁 |
| ZSM-100 | `hydrate` 的 `staleTime` 参数完全未参与逻辑（仅注释）；`dehydrate` 的序列化校验只包住 `JSON.parse(kstr)`，`data` 循环引用会在末尾 `JSON.stringify` 时抛错（与评分点「不可序列化数据跳过而非抛错」不符）→ `dehydrate` 逐条 `JSON.stringify(e.data)` 预检后再入列；`hydrate(cache, dehydrated, staleTime = 0, now = Date.now())` 按统一 `staleTime` 判定过期条目，返回 `{ restored, stale }`（保留服务端 `ts`，超时条目交调用方重取） |
| ZSM-1031 | `subscribeUser: deps.theme?.subscribe ?? legacyBus.subscribe` 取的是 theme 订阅，与 user 订阅语义不符 → 改为能力探测优先 `typeof deps.subscribeUser === 'function' ? deps.subscribeUser : deps.theme?.subscribe ?? legacyBus.subscribe` |
| ZSM-1122 | 题面为 `traceActions(store)` 返回包装 store，实现无参且丢弃 `store` → 签名改 `traceActions(store)`，返回对象首部 `...store` 保留原 store 方法，`wrapAction/trace/slowThan` 叠加其上（无参调用仍可用） |
| ZSM-1124 | 答文声明返回 `{ mutate, undo(opId) }`，实现只有 `mutate` 且快照按 key 存（无 opId 也无 undo）；`mutate` 为 async 导致无法取到 opId → 快照改按 `opId` 存，`mutate` 返回带 `opId` 属性的 Promise（结果含 `opId`），新增 `undo(opId)` 撤销未结算乐观写（有缓存回滚快照、原本无缓存则 delete） |
| ZSM-302 | 需求 6「并发多次更新按序回滚不互相覆盖」未实现（后一次乐观写被前一次失败回滚覆盖）；409 分支 `{ ...cur, conflict }` 继承 `_pending: true`，冲突处理期间 pending 与 conflict 并存 → 以 `WeakMap<store, Map<id, Promise>>` 串行化同 store 同 id 更新（无前序任务时同步执行保持乐观写即时生效，有前序则等其结算后再跑）；409 分支显式 `_pending: false` 后再挂 `conflict` |
| ZSM-303 | `Object.is(merged, state)` 恒 false（浅合并必产生新对象）为无效防抖 → 改为先逐字段比较 `Object.keys(next)` 与 `state` 是否全同，无变化直接返回（不产生新引用、不通知）；`subscribe` 仅支持 `(selector, listener)`，与 ZSM-304 的 `store.subscribe(() => ...)` 单参用法不兼容 → 单参时按 `selector = s => s` 兼容 `subscribe(listener)` |

## 3. 不改/维持通过（6 张）

- `ZSM-098` / `ZSM-102`：`cache`/`emit`/`isStale`/`inflight`/`shallowEqual` 未定义为示意（102 自称伪代码、098 依赖前卡缓存底座），口径示意，维持。
- `ZSM-105` / `ZSM-108` / `ZSM-140`：代码块含 JSX（SWRConfig/Ticker/List/Badge 等组件示例），`node --check` 不适用，实现段人工核对无引用错误；ZSM-108 的 `mutate` 过滤器中 `key[0] === '/api/user'` 对 string key 恒 false 属无害冗余（`startsWith` 已覆盖），维持。
- `ZSM-304`：`store.subscribe(() => ...)` 单参用法在 zustand 原生签名下成立；配合 ZSM-303 已补的 `subscribe(listener)` 兼容，与 303 实现亦可互通；版本三分支、debounce + flush、QuotaExceededError 处理齐全，维持。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（ZSM-099 首屏不调 getNextPageParam/同 tick 连点只发一次/翻到末页停止/重挂复用缓存；ZSM-100 循环引用跳过/错误态跳过/新者胜/staleTime 判定；ZSM-1031 subscribeUser 能力探测优先级与降级；ZSM-1122 store 方法保留/嵌套 parent/异常回栈/slowThan；ZSM-1124 乐观写/失败回滚/无缓存 delete/undo(opId)；ZSM-302 成功/409/pending 结束/并发串行；ZSM-303 无变化不通知/selector 订阅/单参 subscribe/自定义 equality）：`ALL OK`。
- 精确提交本批 7 张卡 + 本报告，未带入工作区其他未提交改动。
