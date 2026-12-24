# REPORT-P4-DOUBTS-56：P4 存疑逐条裁决 第五十五批（g133）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g133 共 **39 条**存疑（WCN-718、719、720、721、722、723、724、726、728、729、731、732、733、734、738、739、740、741、743、744、745、746、747、748、751、752、753、755、756、757、762、763、765、767、768、770、771、772、773），均位于 `17-去框架化组件/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 14 张**（WCN-720、721、722、726、728、738、739、740、741、746、751、752、753、762），其中 P1 明确错误信号 3 条（720、738、746）全部落地修复；**不改/维持 25 条**（示意简化或口径自洽）。
- 台账中 WCN-752 行被换行截断（止于「`nodes」），按卡片实读裁决为 env 布尔值未支持并修复。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg133.mjs`，JS 块 AsyncFunction 注入 stub），覆盖 14 张改动卡，`ALL OK`。

## 2. 修复清单（14 张）

| 卡片 | 修复点 |
|---|---|
| WCN-720 | 答句宣称「iframe 未就绪时缓存待执行代码」但 `run()` 直接 `postMessage`，srcdoc 脚本尚未挂上监听时消息丢失；`ERR` 回传带 `id` 但 `onError` 回调只收到 `msg` 无法关联哪次运行 → 新增 `ready` 标志 + `pending` 队列，iframe `load` 后按序补发；`send()` 抽离；`onError` 回调改为 `cb(msg, id)`；`destroy()` 行为不变 |
| WCN-721 | ① 生成代码事件名 `rest['on${e}']` 拼成 `rest['onds-change']`，React 侧约定的 `onDsChange` 永远取不到 → 新增 `toHandler`（kebab → `onXxx`）；② 生成代码缺 React import → 补 `import React from 'react';`；③ 组件名 `ds-switch` 去掉 `ds-` 后生成 `function switch`（保留字，语法非法）→ 改 `toPascal` 生成 `DsSwitch`；④ 空 props 解构 `{ , ...rest }` 非法 → 按 props 是否为空生成 `destruct` / 展开串 |
| WCN-722 | ① `useEffect(..., [])` 闭包捕获首帧 `rest`，宿主更新回调后监听仍调旧函数；② cleanup `removeEventListener(ev, rest[handler])` 与注册时的匿名箭头函数不是同一引用，卸载时根本解绑不掉（与评分点「无事件监听泄漏」矛盾）→ 生成 `latest = useRef(rest); latest.current = rest` 每次渲染同步；每个事件生成具名 `const on{i} = (e) => latest.current[h]?.(e)` 并注册，cleanup 移除同一 `on{i}`；③ 空 props 时 `{ ref, , ...rest }` 语法非法 → `propSpread` 按需拼逗号 |
| WCN-726 | 答句宣称「限制栈深度」与「暴露 canUndo/canRedo」，代码无上限、缺 `canRedo`；`undo/redo` 直接 `past.value.pop()` 原地改 signal 数组不触发订阅 → 增加 `{ maxDepth = 100 }`，`commit` 用 `.slice(-maxDepth)` 截断；`undo/redo` 改 `slice` 不可变弹出；返回补 `canRedo` |
| WCN-728 | 答文称「配合 AbortController 取消过期请求」，但 `ctrl` 在 `setTimeout` 内新建且从不 abort 旧请求 → `ctrl` 提到外层，每次输入 `ctrl?.abort()` 后新建并保存 `abortSignal` 传入 `check`；`catch` 忽略 `AbortError`；答文笔误「每次输入Generate 一个递增 epoch」改为「每次输入生成一个递增 epoch」 |
| WCN-738 | P1：`useSWR` 不接 TTL、读取时不判过期，`stale` 只是孤立函数，与答文「computed 派生是否过期、读取时若 stale 则后台 revalidate」不符；且 `inflight` 直接返回新 Promise 不满足 SWR 先返回旧值 → 改 `useSWR(key, fetcher, { ttl = 5000 } = {})`：未过期命中缓存直接返回；过期时同 key 去重发起后台刷新并先返回旧值（`p.catch(() => {})` 防未处理拒绝）；无缓存时返回请求 Promise；`fetcher` 失败 `finally` 清理 inflight |
| WCN-739 | ① 过期且 `inflight` 存在时直接返回新 Promise，与答文「过期后台刷新并返回旧值」矛盾 → `inflight.has(key)` 时若有旧值仍返回 `Promise.resolve(e.data)`；② 有旧值后台刷新失败时 `p` 未返回给调用方，产生未处理 rejection 且无告警 → 包 `handled = p.catch(...)`：无旧值重抛给调用方、有旧值 `console.warn` 告警并保留旧值；`inflight` 存 `handled` |
| WCN-740 | `const location = signal({ path: location.pathname, query: location.search })` 局部 signal 与全局 `location` 同名，初始化表达式读自身处于 TDZ，运行即 ReferenceError；`new URL(to, origin)` 的 `origin` 也不是全局绑定 → 局部 signal 改名 `loc`，初始化与 `navigate`/`popstate` 全部走 `window.location`，`new URL(to, window.location.origin)` |
| WCN-741 | `subscribe(fn)` 回调拿到的是原始 location 字符串而非答文所述派生后的 `{ name, params }`，且不退订 → 内部 signal 的 `subscribe` 返回退订函数；`createRouter.subscribe(fn)` 包装为 `fn(current.value)` 并返回退订函数 |
| WCN-746 | P1：① 嵌套状态的转移目标一律 `resolve(config, target)` 从顶层找，子状态/兄弟目标（`a1 → a2`）直接 `node.states[name]` 为 undefined 抛错；② 外部自转移未实现 → `resolve(scopeCfg, name, base)` 支持相对 scope 下钻并返回完整路径；`send` 从最深活动状态向上冒泡，目标按「同层兄弟 → 自身子状态 → 顶层状态」顺序解析；`target === 当前状态` 时外部自转移重入（重置到 initial），`{ target, internal: true }` 内部自转移不重入；未知状态明确抛错 |
| WCN-751 | `Cond` 分支只在 `node.test.type === 'Lit'` 时折叠，`test` 是 `Ident`（如 `process.env.NODE_ENV`）时不会先折叠条件本身，答文宣称的 `process.env` 常量折叠实际不生效 → 调序：`Ident` 折叠分支提前，`Cond` 先 `foldAndPrune(node.test, env)` 再判 `Lit`；非常量条件保留并递归处理 `consequent`/`alt` |
| WCN-752 | `env` 值只认 `=== 'prod'`，`env` 给布尔 `true/false` 时被当作 false 误删分支 → `known` 求值支持布尔字面量、env 布尔值、`'prod'`/`'dev'` 字符串，其余未知保留原节点 |
| WCN-753 | `genVirtualCode(def)` 完全不消费 `def`（硬编码 `size/disabled` 声明串）→ 按 `def.props` 的构造函数（String/Number/Boolean → string/number/boolean，未知 → unknown）生成 `declare const props: {...}` |
| WCN-762 | 可点击元素告警文案写「缺少 role/tabindex」但条件只判 `!attrs.role`，有 role 缺 tabindex 时漏报 → 条件改为 `!attrs?.role \|\| !attrs?.tabindex` |

## 3. 不改 / 维持清单（25 条）

| 台账行 | 裁决 | 理由 |
|---|---|---|
| WCN-718 | 不改（示意） | placeholder 只复制 textContent、未做点击缓冲，属渐进增强骨架示意；「事件缓冲 + 升级后重放」是追问钩子考点，答文未声称已实现 |
| WCN-719 | 不改（示意） | sandbox iframe（无 allow-same-origin）为 opaque origin，`targetOrigin` 无法用父页 origin 精确匹配，`'*'` + 源校验属文档站 playground 常见示意；最小权限作为追问钩子 |
| WCN-723 | 不改（示意） | 用 `getBoundingClientRect` 排序表达「首屏优先」调度策略，未接滚动分块/IO 属简化；`hydrated` 事件为对外通知接口，消费方在示例外 |
| WCN-724 | 不改（示意） | fallback 写 `this.innerHTML` 会覆盖宿主子节点，属降级 UI 示意；异步路径 catch 在答文给出，核心 `withBoundary` 同步边界正确 |
| WCN-729 | 不改（示意） | 固定行高 O(1) 查表与 `start/count` 派生是题目主线，end 未单独导出、scroll 绑定全局属组件化简化 |
| WCN-731 | 不改（示意） | `clone/nearestSnapshot/current` 为未展开的辅助函数，属时间旅行调试示意代码；「回放不触发 effect」在答文作为设计口径说明 |
| WCN-732 | 不改（示意） | `restore` 用深拷贝替换 `state` 后旧引用脱钩，卡内无订阅者场景；structuredClone 失败降级 JSON、非法 key 防御已实现 |
| WCN-733 | 不改（示意） | `seq` 主线程自增 + 只接受 `id === seq` 的最新响应，乱序丢弃口径正确；`input.subscribe?.()` 空占位属接口示意 |
| WCN-734 | 不改（示意） | 源 `a` 的 `markDirty` 与 computed 读取时自动登记依赖属 WCN-070 内核约定，本卡只演示「脏标记 + 惰性拉取」的 computed 结构 |
| WCN-743 | 不改（示意） | `scopeSignal` 只演示按租户分区的读写隔离，未接订阅通知与异步回调 tenantId 校验（答文已述策略） |
| WCN-744 | 不改（示意） | 租户分区/切回保留/默认 default 边界均正确；无 dispose 与 `bucket()` 重复查 Map 属示意级省略 |
| WCN-745 | 不改（示意） | 本地乐观更新 + undo 栈 + 回声忽略 + invert 删除真实生效均自洽；版本号去重与 `broadcast` 属答文/演示 stub |
| WCN-747 | 不改（示意） | 卡片主题是「批处理与事务边界的测试断言」，`batch` 占位直通、断言口径为「每个订阅各通知一次」，与说明自洽 |
| WCN-748 | 不改（示意） | 需求原文已声明「收集依赖（简化：直接记录 fn）」，`trigger` 手动触发；guard 1000 防死循环合理 |
| WCN-755 | 不改（示意） | 动态节点内部的静态子节点被提升属可议口径（Vue hoistStatic 同样允许提升静态子节点）；`attrs` 是否参与静态判定不影响 `dynamic` 标记主线 |
| WCN-756 | 不改（示意） | `rerender` 只演示「换渲染函数复用 state」，状态结构兼容性检测/降级重载在答文作为策略说明，`update` 空实现属示意 |
| WCN-757 | 不改（示意） | 代码块首行已标注「编译器输出（伪）」，`h/defineAsyncComponent` 为运行时注入；`pending: true` 为占位 |
| WCN-763 | 不改（示意） | `elementOpen/elementClose/text` 为 console.log mock，演示增量 DOM 指令序列与 key 传参；keyed 复用机制在答文说明 |
| WCN-765 | 不改（示意） | `vnode.instance` 由 `renderChild` 提供属缓存实例边界约定；include/exclude/max 中 max=5 的 LRU 已实现，其余配置未接属示意 |
| WCN-767 | 不改（示意） | `verify` 只比 major/minor 且 `pv[1] <= rv[1]`，与答文「主版本相同、次版本产物<=运行时即兼容」一致；`stamp` 不校验 version 格式属输入约定 |
| WCN-768 | 不改（示意） | `updateProps` 空壳、TEXT 假定 `children[0]` 为文本属最小示例；patchFlag 位运算与「未标记跳过」主线正确 |
| WCN-770 | 不改（示意） | `webBackend` 输出源码字符串（`h('div', null, ctx.title)`）是后端代码生成的示意口径；未知 type 返回 undefined 未防御属边界省略 |
| WCN-771 | 不改（示意） | `genMiniProgram` 只处理 `If`/`Interp` 两类节点，其余直接拼 children 属降级编译示意；`setData` 在答文与示例日志体现 |
| WCN-772 | 不改（示意） | 编译展开为 get/set 可写对象（读 props、写 emit update）主线正确；props 默认值/校验、多宏冲突示例属省略 |
| WCN-773 | 不改（示意） | 两条正则分别覆盖带引号参数与无参形态（无参正则含 `\s*`，`defineModel(  )` 可匹配），全局 replace 支持多行多宏；台账所述「带空格无参不匹配」经核对不成立，无需改动 |

## 4. 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g133.txt` → `touched 14 blocks 14 fails 0`。
- 实抽冒烟：`NODE_OPTIONS= node /tmp/tg133.mjs` → `ALL OK (14 cards: WCN-720, WCN-721, WCN-722, WCN-726, WCN-728, WCN-738, WCN-739, WCN-740, WCN-741, WCN-746, WCN-751, WCN-752, WCN-753, WCN-762)`。覆盖：WCN-720 未就绪缓存/load 补发/ERR 带 id/来源校验/destroy；WCN-721 生成代码 onDsChange + import + `DsSwitch` 函数名 + esbuild 语法通过；WCN-722 latest ref、同名 cleanup 函数、空 props 合法；WCN-726 maxDepth 截断、canUndo/canRedo、空栈安全、新提交清 future；WCN-728 abort 旧请求、只接受最新 epoch；WCN-738 TTL 命中/过期先旧值后台刷新/并发去重；WCN-739 inflight 旧值优先、后台失败告警不抛、无旧值失败可重试；WCN-740 navigate/popstate 匹配（不再 TDZ）；WCN-741 subscribe 收到派生 current 与退订；WCN-746 嵌套兄弟/冒泡/外部自转移/internal 不重入/未知事件忽略；WCN-751 process.env 条件折叠剪枝与非常量递归；WCN-752 布尔/env 布尔/'prod'/'dev'/未知保留/空输入；WCN-753 按 def.props 生成类型；WCN-762 img 注入与 role/tabindex 双检查。
- 未跑全库复扫（由主会话统一执行）。
