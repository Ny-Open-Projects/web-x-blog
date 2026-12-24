# REPORT-P4-DOUBTS-51：P4 存疑逐条裁决 第五十批（g128）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g128 共 **32 条**存疑（WCN-020、022、042、044、052、071、074、092、093、098、104、111、131、132、143、144、149、158、161、170、192、193、194、196、1000，以及合并行 WCN-080/081/082/084/091/095/097），均位于 `17-去框架化组件/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 9 张**（WCN-020、071、082、095、111、158、192、193、194）；**不改/维持 23 条**（示意简化或口径自洽，其中 WCN-044 文件名与正文不符留人工、WCN-1000 属台账误带）。
- 台账中 WCN-193 行被换行截断（仅剩「`res.ok \`」），按卡片实读裁决为「4xx 被当成功重置熔断」口径缺陷并修复。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg128.mjs`，JS 块 AsyncFunction 注入 stub，TS 块去 import 后注入 Vue 桩），覆盖 9 张改动卡，`ALL OK`。

## 2. 修复清单（9 张）

| 卡片 | 修复点 |
|---|---|
| WCN-020 | `observedAttributes` 未含 `value`，`attributeChangedCallback` 里 `name === 'value'` 分支永远不触发（外部写 attribute 无法反射回 property）；setter 只对 `typeof === 'number'` 反射，与答文「原始值反射到 attribute」不符 → `observedAttributes` 补 `'value'`；setter 对 number/string 原始值均反射（同值不重复 setAttribute），对象/数组/函数仍只走 property |
| WCN-071 | `read()` 往 `activeSub.deps` 塞入 `subsKey` Symbol，`recompute()` 对 `deps` 逐项调用 `d.delete(self)`（Symbol 无 delete，链式读取后二次重算直接 TypeError）；`self.run` 与下游 `invalidate` 接口不统一；评分点要求的「循环依赖重入检测」未实现；重算中通知下游会重建依赖 Set 造成迭代死循环 → `deps` 统一存上游节点（`d.subs.delete(self)` 清依赖）、`read()` 登记 `activeSub.deps.add(self)`；`read()`/`recompute()` 加 `activeSub === self` 重入抛「循环依赖」；新增 `computing` 重入保护 + 通知下游用 `[...subs]` 快照；相等短路保持「值不变不传播 invalidate」 |
| WCN-082 | 使用 `effect(...)` 但 `import { createSignal, computed }` 未导入 effect，运行即 ReferenceError → 补 `effect` 导入 |
| WCN-095 | 使用 `untrack(route)` 但只导入 `createSignal`，`onHash` 运行即 ReferenceError → 补 `untrack` 导入 |
| WCN-111 | `modelValue` 只在 `onMounted` 写回一次，首帧之后宿主改 prop 不再同步到 WC property（v-model 双向桥缺一半） → 引入 `watch`，`watch(() => props.modelValue, v => { if (el.value) el.value.value = v; })` 持续回写 |
| WCN-158 | 题目 ③ 要求自动补充页面上下文（path、referrer、uid），实现只带 `path`，`referrer` 与 `uid` 缺失 → 新增 `pageCtx()`（`location.pathname` / `document.referrer` / `localStorage.uid ?? 'anonymous'`，读 localStorage 包 try/catch）并合入上报负载 |
| WCN-192 | `run()` 只按 `results` 判已算、未 memo 进行中的 Promise：共享上游（如 orders 与 ads 都 `dep: ['user']`）第二次进入 `resolving.has('user')` 被误判「循环依赖」直接抛错，卡片自带口径示例即失败；函数签名缺 `ctx`；required 失败后 `resolving` 不清理 → 新增 `pending` Map 缓存进行中的 Promise（同一节点只执行一次）、`resolving` 仅作当前调用链环检测、`.finally` 统一清理；签名改 `orchestrate(spec, ctx = {})` 并透传 `node.fetch(depMap, ctx)` |
| WCN-193 | `if (res.ok \|\| (res.status >= 400 && res.status < 500))` 把 4xx 也当成功 `breaker.delete(url)` 重置熔断计数（4xx 语义错误不应重置熔断）；后面的 `if (res.status < 500) return res` 因此成半死代码 → 仅 `res.ok`（2xx）重置熔断；`res.status < 500`（4xx/3xx）直接返回不重试、不重置、不计熔断；5xx/网络错误重试与 `retries` 耗尽后 `fails++`、`>= 5` 开路 30s 口径不变 |
| WCN-194 | `#cbs` 是 WeakMap 无 `size`，`stats.tracked` 恒返回字符串 `'WeakMap'`（题目 ⑥ 统计失效）；题目要求的 `observers created` 未输出 → 新增 `#tracked` 计数（observe 首次登记 +1、unobserve 命中 -1），`stats` 返回 `{ observers, buckets, tracked }`，保留 WeakMap 不阻止 GC 的口径 |

## 3. 不改 / 维持清单（23 条）

| 台账行 | 裁决 | 理由 |
|---|---|---|
| WCN-022 | 不改（示意） | 只演示 ArrowUp/ArrowDown 两个键的 roving tabindex 骨架，答文口径为「自行管理 roving tabindex」，未承诺完整 Home/End；「键盘导航」为正文术语非残留 |
| WCN-042 | 不改（示意） | `flip()` 调用前需已 `#render()`（卡内只演示 WAAPI 用法，未演示 connected 生命周期），方法体本身与答文「JS 驱动用 element.animate」自洽 |
| WCN-044 | 不改（留人工） | 文件名为「迷你Slot路由」残留，正文标题/题目/代码均为「按视口可见性懒 define 的调度器」且自洽；改名需同步 `_INDEX` 与组清单，留人工处理 |
| WCN-052 | 不改（示意） | `showPopover?.() ?? (tip.hidden = false)` 的 `??` 右侧在支持时冗余执行，但 `hidden=false/true` 与显隐意图一致，无行为错误；属特性检测降级示意 |
| WCN-074 | 不改（示意） | `./mini.js` 为约定内核模块；防抖 effect 内只读 `src()` 追踪源信号，派生 getter 对外可追踪，与评分点一致 |
| WCN-092 | 不改（示意） | `pending` 由 `inflight` 派生属双份状态但同步维护；失败回滚在 `inflight === 0` 才执行已在答句声明，多请求交叉属题目约定口径 |
| WCN-093 | 不改（示意） | `renderList` 为占位 stub（题目未要求实现渲染层）；scroll 监听未随 destroy 移除属示意级省略，核心考点（100ms 批次合并/去重/未读/清理 socket 与定时器）已实现 |
| WCN-098 | 不改（示意） | 依赖 WCN-070 内核的 `sig.read/sig.write` 约定（WCN-070 不在本组）；`runs` 由内核埋点递增，本卡只演示 instrument 包装 write 与图遍历，口径验证注释为示意 |
| WCN-104 | 不改（示意） | `arr.join()` 比较对含逗号元素存在碰撞，但标签为无逗号字符串，回环短路示意口径可接受 |
| WCN-131 | 不改（示意） | 字符串子节点直接判静态、同一子树多处引用重复 hoist 均属静态提升器示意边界，核心三要素判定与 `$$hoisted` 引用语义与答文一致 |
| WCN-132 | 不改（示意） | 属性插值正则只匹配双引号属性（未覆盖单引号/无引号）属词法简化，答文与评分点口径（插值+属性两条扫描路径）已覆盖 |
| WCN-143 | 不改（示意） | FULL_PROPS 判定按题目自述口径「非 class/style 的任意动态 prop 升级全量」，与 Vue 官方 PROPS+key 口径不同但题面自洽 |
| WCN-144 | 不改（示意） | 模块级 `cache` Map 跨模板共享编号属示意（单模板编译场景），去重与提升段/使用段两段输出与答文一致 |
| WCN-149 | 不改（示意） | 基类 `SafeElement` 不声明 `observedAttributes`，由子类声明后回调才触发，属基类约定；错误归因/降级/上报链路与答文一致 |
| WCN-161 | 不改（示意） | `connectedCallback` 假定 shadowRoot 已建（省略 constructor attachShadow），事件桥接与容器无关模式与答文一致 |
| WCN-170 | 不改（示意） | `release` 先调 `poolReset` 再清 attribute（reset 钩子可读原配置）为合理顺序取舍；`detachedRoot` 模块级共享容器属单页场景示意 |
| WCN-196 | 不改（示意） | 「>500ms/分钟」以「告警后清零」近似（无滑动时间窗）；`markStack.at(-1)` 归因栈顶在并发标记交错时有误差，均为答文已述的近似策略 |
| WCN-1000 | 不改（台账误带） | 台账注明「属后续组，本轮 glob 误带过」；卡片 `platformScore` 五维公式/权重/alerts/空输入与题面一致，无缺陷 |
| WCN-080 | 不改（示意） | `document.querySelector('#sum')` 全局选择器为演示取 DOM 的简化；`./mini.js`/`./w74.js` 为约定模块；防抖查重与门禁 computed 链与答文一致 |
| WCN-081 | 不改（示意） | 同上（`document.querySelector('.cd'/'.buy')` 示意取节点）；1Hz tick、remain computed、fired 防重复派发、destroy 配对均正确 |
| WCN-084 | 不改（示意） | sanitize 属性白名单仅放行 `href` 且限 https，属「至少答出必须清洗」的简化实现；rAF 合帧与 untrack 快照口径正确 |
| WCN-091 | 不改（示意） | `document` 取 DOM 与 `./mini.js` 约定同前；loading 门禁、seq 过期丢弃、id 去重、destroy 作废在途请求均正确 |
| WCN-097 | 不改（示意） | 同上（约定模块）；system 语义拆分、matchMedia 监听、防 FOUC 内联脚本与答文一致 |

## 4. 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g128.txt` → `touched 9 blocks 10 fails 0`。
- 实抽冒烟：`NODE_OPTIONS= node /tmp/tg128.mjs` → `ALL OK (9 cards: WCN-020, WCN-071, WCN-082, WCN-095, WCN-111, WCN-158, WCN-192, WCN-193, WCN-194)`。覆盖：WCN-020 number/string 反射与 attribute→property 回写；WCN-071 链式重算、相等短路下游不重算、自引用循环抛错；WCN-082 满减/免运费/改量/删除与汇总文本；WCN-095 navigate/hashchange/replace/destroy；WCN-111 首帧写回、prop 变更回写、input emit、事件解绑；WCN-158 归因/版本/去重/上下文 path+referrer+uid/stop；WCN-192 共享上游不误判环、ctx 透传、optional 降级、required 失败归因、真环检测；WCN-193 5xx 重试次数、4xx 不重试且不重置熔断、连续 5 次开路、2xx 重置、并发去重；WCN-194 分桶单例、tracked 计数、回调隔离、隐藏暂停与恢复补发、unobserve 递减。
- 未跑全库复扫（由主会话统一执行）。
