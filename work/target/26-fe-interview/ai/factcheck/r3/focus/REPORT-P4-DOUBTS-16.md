# REPORT-P4-DOUBTS-16：P4 存疑逐条裁决 第十五批（g093）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g093 的 `P4-未标注需人工读` 共 **25 条**，全部为 `06-算法与手写` 目录下的 HW 手写代码卡。
- 逐条读卡裁决：**确定缺陷修复：25 张卡**，无维持通过项。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式，覆盖 15 张核心卡，全部通过；过程中额外发现并修正了 4 个既存/新引入缺陷：HW-304 `q.split('.')` 拆断 `@.age` 过滤表达式且数组字段投影缺失、HW-316 `loop()` 空批次无限微任务递归（曾导致冒烟 OOM）、HW-325 共享心跳回调内新注册订阅导致重复排帧、HW-336 `saveLog` 未改 `this.saveLog`。

## 2. 修复清单（25 张）

| 卡片 | 修复点 |
|---|---|
| HW-288 | `to()` 目标及 `format` 对 NaN/Infinity 未防御 → 非法目标忽略、格式化回退 0 |
| HW-289 | `innerHTML +=` 反复重建 track 并累加 `<text>`、末段也扣 gap 致总弧长缩水、label 恒 100% → 拆分 track/`<g>`/`<text>` 持久节点只更新段容器与文本，gap 仅段间扣除，label 按 `sum/max` 计算 |
| HW-290 | 只监听 pointerdown 无拖拽跟手、`rgb2hsl` 负数取模 → `setPointerCapture` + `pointermove(buttons&1)` 跟手，色相先归一 `((x%6)+6)%6` |
| HW-291 | 同日区间无提示、快捷项未受 maxSpan 约束 → `onSameDay` 回调 + preset 按 `maxSpan` 截断起点 |
| HW-293 | `q(1)=max` 使最高档仅命中 max、`v<=t` 首档归属 → 阈值改 `[q25,q50,q75,q90]`，按严格小于阈值个数定档并钳制 4 档 |
| HW-299 | 焦点陷阱仅绑 modal 元素，焦点跑 body 时 Tab 逃逸 → 改 document 级监听并检测 `activeElement` 是否在栈顶 modal 内，逃逸时拉回首项 |
| HW-304 | `[*]` 的 `.map().flat()` 展开一层嵌套、`==` 宽松相等 → 全量投影不 flatten、严格 `===`/`!==`；补 `splitPath` 括号外分段与数组字段投影 |
| HW-308 | 字符串不处理转义、空格/逗号参数歧义 → 词法支持 `\"`/`\\` 转义与未闭合报错；参数仅以逗号分隔 |
| HW-309 | history 无上限 → 增 `historyLimit` 默认 1000，超限 shift |
| HW-311 | 重复角色 cache key 不同、中间 `*` 未转义 → 角色去重排序；前缀 `*` 保留，中间 `*` 限单段 `[^/]*` |
| HW-312 | 复数参数名 `n` 与 `{n}` 耦合、裸调 `report` → `count = params.n` 独立传入、复数只替换 `{n}`，告警改注入 `onMissing` |
| HW-315 | `off(event)` 无参删整个事件含无命名空间订阅、`wildMatch` 匹配 `user.*` 到 `user.a.b` → 支持按 `fn`/`ns` 精确移除，通配仅末段（命中 `user` 与 `user.a`，不含 `user.a.b`） |
| HW-316 | `topoFail` 的 `q.includes` O(n²) → `inQ` Set；补 `loop()` 空批次终止条件，消除微任务死循环 |
| HW-317 | 未知 strategy 走 jitter 兜底、最后一跳超预算未复核 → 显式 strategy 校验与抛错，每跳前复核剩余预算 |
| HW-319 | `setMem` 每次 `JSON.stringify` 热路径成本 → 字符串按 `length*2` 估算，免序列化 |
| HW-322 | `retryRun` 跨卡引用、trimProps 仅截字符串、flush 并发竞争 → 构造器注入 `retry`，`trimProps` 加深度/元素上限与环检测，flush 共享在途 Promise |
| HW-323 | percent 分支顺序依赖声明序、131 折叠哈希、裸调 `track` → 规则按 `user>channel>percent` 排序，FNV-1a 分桶，曝光改注入 `onExpose` |
| HW-325 | 心跳 `fns.includes(f)` 剔除当帧新增订阅、px 启发式粗糙 → 只删 `__done` 订阅且加 `ticking` 防重复排帧；显式 `UNITLESS` 属性表 |
| HW-326 | pan 原点取 `pts.values()` 首个、pinch `d0` 延迟到第二指移动后 → 单指 `panOrigin` 稳定，第二指按下即定 `d0`， lifted 后单指重建原点 |
| HW-327 | `this.total` 从未赋值、locate 线性与 bottomPad O(n) → 构造器接 `total`，前缀和缓存 + 二分 `locate`，measure 局部失效 |
| HW-328 | 非 img 用 fetch 文本、PLACEHOLDER 对非 img 无效、cache-bust 固定 `_r=1` → 脚本按 `<script>` 注入，仅 img 设占位，重试加 `Date.now()` 唯一参数 |
| HW-333 | layerShare 均分忽略实验流量占比 → 层内按 `layerShare` 声明累加互斥空间 |
| HW-335 | `open()` 每次调用、`out.__result` 非对象返 undefined、where 运算符优先级 → 缓存 `#dbPromise`（失败清空），事务支持任意返回值，比较加括号 |
| HW-336 | `pending.forEach(e => e.seq = lastSeq)` 批量标记、跨卡函数裸调 → 优先服务端 `ackedIds/ackedSeq` 逐条确认，跨卡依赖改构造器注入，`saveLog` 改 `this.saveLog` |
| HW-337 | 多语言共享单一 `version` 误判、`?v=this.version` 命中 HTTP 缓存 → 每语言 `versions` Map 独立版本，URL 用语言版本击穿缓存，poll 兼容按语言版本表 |

## 3. 不改/维持通过

- 本批 25 条均有可落地改动，无维持通过项。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟：`ALL OK`。
- 精确提交本批 25 张卡 + 本报告，未带入工作区其他未提交改动。
