# 语法候选分诊 B（cand-1）

来源 `ai/factcheck/r3/cand-1`（85 条）。结论：真错已修 69 / 豁免 16。
校验方式：修完的 js 块用 `vm.Script`（等价 `node --check`）复测，全部通过；围栏配对与 frontmatter 全量复检无异常。JSX/TS/Rust/Dart 块按规则不做 node 校验。

## 已修

| # | 文件 | 原问题 | 改法 |
|---|---|---|---|
| 97 | 07-架构与设计/ARC-432-架构深水区-前端架构与设计的AI转型.md | 围栏标 `javascript`，内容是 JSX（`Unexpected token '<'`） | 围栏改 `jsx` |
| 98 | 07-架构与设计/ARC-525-架构深水区-前端的大促活动日历联动.md | 同上 | 围栏改 `jsx` |
| 100 | 07-架构与设计/ARC-840-笔试-手写多维度架构评分卡.md | `this.#predictions` 未声明（`Private field '#predictions'`） | 类字段区补 `#predictions = new Map();` |
| 102 | 07-架构与设计/DP-169-综合设计用模式组合设计一个完整表单系统-高频.md | 围栏标 `javascript`，内容含 JSX | 围栏改 `jsx` |
| 103 | 07-架构与设计/DP-235-CSS-in-JS-库源码中的缓存与插值策略.md | 同上 | 围栏改 `jsx` |
| 104 | 07-架构与设计/DP-283-笔试题手写-LRU-缓存支持-TTL.md | 构造函数参数属性 `private maxLen` 属 TS 语法（`Unexpected strict mode reserved word`） | 围栏改 `ts` |
| 105 | 07-架构与设计/DP-288-笔试题手写-撤销重做-命令栈.md | 同上 | 围栏改 `ts` |
| 106 | 07-架构与设计/DP-296-笔试题手写-WebSocket-封装类.md | 同上 | 围栏改 `ts` |
| 107 | 07-架构与设计/DP-309-笔试题手写-AB-实验-SDK.md | 同上 | 围栏改 `ts` |
| 108 | 07-架构与设计/DP-310-笔试题手写前端-SLO-错误预算计算器.md | 同上 | 围栏改 `ts` |
| 109 | 07-架构与设计/DP-340-笔试题手写前端-Feature-Flag-引擎.md | 同上 | 围栏改 `ts` |
| 110 | 07-架构与设计/DP-341-笔试题手写-富文本-撤销-合并策略.md | 同上 | 围栏改 `ts` |
| 111 | 07-架构与设计/DP-343-笔试题手写-请求队列-并发上限.md | 同上 | 围栏改 `ts` |
| 112 | 07-架构与设计/DP-344-笔试题手写-前端-埋点-A-B-归因.md | 同上 | 围栏改 `ts` |
| 113 | 07-架构与设计/DP-498-笔试-手写依赖注入容器.md | `scope.#parent` 未声明 | 类字段区补 `#parent = null;` |
| 117 | 09-垂直方向/AV-302-音视频平台专项.md | 类字段 + `Promise<Room>`、`(event: ...) => void` 等 TS 类型 | 围栏改 `ts` |
| 118 | 09-垂直方向/XP-037-Electron-多窗口管理怎么做窗口之间如何通.md | 模块级 `wm.#wins` 访问类私有字段 | 该块内 `#wins` 改公有 `wins`（含 `this.wins`） |
| 120 | 09-垂直方向/XP-203-小程序分包加载.md | 数组用 `};` 收尾（应为 `];`） | `};` → `];` |
| 121 | 09-垂直方向/XP-214-Flutter-性能优化.md | Dart 代码（`@override`）标 `javascript` | 围栏改 `dart` |
| 122 | 09-垂直方向/XP-342-跨端错误边界与恢复局部崩溃不白屏.md | 围栏标 `javascript`，内容含 JSX | 围栏改 `jsx` |
| 123 | 11-软技能与求职/SOFT-694-笔试题-手写答辩答案卡生成器.md | 形参名为保留字 `function genAnswerCards(case)` | 形参改 `doc`，块内 6 处引用同步 |
| 124 | 11-软技能与求职/SOFT-840-笔试题-手写协作公约生成器.md | 单引号字符串跨行未闭合 | 合并为一行字面量 |
| 125 | 12-状态管理新范式/ZSM-123-服务端状态和客户端状.md | 围栏标 `javascript`，内容含 JSX | 围栏改 `jsx` |
| 126 | 12-状态管理新范式/ZSM-134-URL状态和store状态的.md | 同上 | 围栏改 `jsx` |
| 127 | 12-状态管理新范式/ZSM-149-TanStack-Query条件.md | 同上 | 围栏改 `jsx` |
| 128 | 12-状态管理新范式/ZSM-164-场景白板画布编辑器的.md | `set(s => /* 注释 */)` 函数体只剩注释 | 改为 `set((s) => /* 归一化局部更新 */ s)` |
| 129 | 12-状态管理新范式/ZSM-506-笔试手写Jotai的动态依赖派生atom.md | `(subs.get(a) ??= new Set()).add(fn)` 对调用结果赋值 | 改 `if (!subs.has(a)) subs.set(a, new Set())` + `subs.get(a).add(fn)` |
| 130 | 12-状态管理新范式/ZSM-532-RBAC权限的状态派生建模.md | 围栏标 `javascript`，内容含 JSX | 围栏改 `jsx` |
| 131 | 12-状态管理新范式/ZSM-571-笔试手写依赖图环检测与拓扑排序.md | `(adj.get(from) ??= new Set()).add(to)` 对调用结果赋值 | 拆成 `if (!adj.has(from)) adj.set(from, new Set())` + `adj.get(from).add(to)` |
| 132 | 12-状态管理新范式/ZSM-602-状态重渲的三类根因与对应修法.md | 同块内三行重复声明 `const done` | 后两行改名 `doneShallow` / `doneMemo` |
| 133 | 12-状态管理新范式/ZSM-605-大状态树的序列化开销与懒快照.md | `[...100万条]` 非法字面量 | 改 `new Array(1_000_000)` |
| 135 | 12-状态管理新范式/ZSM-621-状态层优化的渐进式策略与风险控制.md | 围栏标 `javascript`，内容含 JSX（`render(<CartList />)`） | 围栏改 `jsx` |
| 136 | 12-状态管理新范式/ZSM-642-TanStack-Query的请求去重与cancelRefetch.md | 普通函数内访问 `query.#retryer` | 改公有 `query.retryer`（读、写两处） |
| 139 | 13-Rust系构建工具/RBL-502-Rayon数据并行与构建任务切分.md | Rust 代码标 `javascript`（`use rayon`） | 围栏改 `rust` |
| 140 | 13-Rust系构建工具/RBL-504-SWC的AST转换管线.md | 同上（`use swc_ecma_parser`） | 围栏改 `rust` |
| 142 | 13-Rust系构建工具/RBL-563-构建工具的target-triple与平台二进制.md | 围栏首行是裸 JSON 对象（`Unexpected token ':'`） | 对象前加 `const pkg = ` |
| 143 | 13-Rust系构建工具/RBL-564-构建器内部的任务优先级设计.md | `enum Prio` 为 TS 语法 | 围栏改 `ts` |
| 144 | 13-Rust系构建工具/RBL-659-构建器安全性与源码暴露面.md | `pkgs.get(...)` 省略实参 | 提取 `const key = ...`，改为 `pkgs.get(key)` |
| 145 | 13-Rust系构建工具/RBL-667-迁移复盤断点续传与灰度回滚机制.md | YAML `steps:` 与 JS 混在同一 js 围栏 | 拆为 `yaml` + `javascript` 两块，块内注释改 `#` |
| 147 | 13-Rust系构建工具/RBL-826-笔试手写manifest互认适配器.md | `fromEntries(map(...))` 括号错位（多一个、末尾少一个） | 调整该行括号为 `?? {}) }))]))` |
| 148 | 13-Rust系构建工具/RBL-831-迁移复盘迁移后第一周的故障模式.md | `(byMode[mode] || byMode[mode] = []).push(i)` 赋值目标非法 | 拆成 `if (!byMode[mode]) byMode[mode] = []` + `push` |
| 150 | 13-Rust系构建工具/RBL-876-构建器对AI对话应用的产物策略.md | 顶层 `manualChunks: {...}` 被当成标签语句 | 改 `const manualChunks = {...};` |
| 152 | 14-全栈元框架/MFW-268-Nextjs-的-出口-IP-与第三方-API-限流联动.md | 模板串反引号误当引号：`` `fx:${date}, { `` | 改 `` `fx:${date}`, { `` |
| 153 | 14-全栈元框架/MFW-269-元框架-的-Module-级-单例与多实例部署.md | 同块两条 `const sessionCache`（坏例/好例合并） | 坏例改名 `sessionCacheLocal` |
| 154 | 14-全栈元框架/MFW-326-元框架-依赖服务拨测与自动摘除.md | 形参用含字符串字面量的数组解构；体内 `items` 未定义 | 改为 `deps = [[...]]` 默认值，`items.map` → `deps.map` |
| 156 | 14-全栈元框架/MFW-453-笔试手写-元框架-的-路由-预取-预算-公平器.md | `if (kind === 'mutated', { domain }) broadcast(...))` 语法错误 | 改 `if (kind === 'mutated') broadcast({ invalidate: domain })`，参数解构补 `domain` |
| 157 | 14-全栈元框架/MFW-572-笔试手写REST状态码协商器.md | `console.log(...))` 后换行接 `.status === 200);` | 合并为单行表达式 |
| 158 | 14-全栈元框架/MFW-582-笔试手写CDN缓存头推导器.md | 3 处 `console.log(...)` 与 `.includes(...)`/`=== ...` 括号错位 | 各处合并为单行表达式 |
| 159 | 14-全栈元框架/MFW-654-笔试手写URL规范化器.md | `reduce((acc: string[], seg) =>` TS 注解写在 js 围栏 | 删去 `: string[]` |
| 160 | 14-全栈元框架/MFW-673-笔试手写Action重试决策器.md | `console.log(...))` 换行接 `.action === 'auto-retry'));` | 合并为单行表达式 |
| 161 | 16-自动化测试/TST-116-覆盖率-100-能说明什么-不.md | 围栏内裸 JSON（Stryker 配置） | 对象前加 `const strykerConfig = ` |
| 162 | 16-自动化测试/TST-191-快照测试与黄金文件对比.md | 含 JSX 且 `items: [...]` 空展开 | 围栏改 `jsx`；`[...]` → `[/* ... */]` |
| 163 | 16-自动化测试/TST-950-同一页面在-Web-小程序.md | 对象键 `app-webview` 未加引号 | 改 `'app-webview'` |
| 164 | 16-自动化测试/TST-957-笔试-手写-脱敏保真度评估器-从格.md | `138****0000` 非法数字字面量 | 改为字符串 `'138****0000'` |
| 165 | 16-自动化测试/TST-994-门禁-弹性放行-容易被滥用成走过场.md | `(byModule[b.module] ||= 0)++` 后缀运算目标非法 | 改 `byModule[b.module] = (byModule[b.module] || 0) + 1` |
| 166 | 17-去框架化组件/WCN-030-用WC实现一个可复用的防抖搜索输入组件要注意什么.md | `this.#input` 未声明 | 字段行补 `#input = null;` |
| 167 | 17-去框架化组件/WCN-062-Signals依赖追踪是怎么实现的（运行时收集）.md | Signal/Effect 互相访问对方私有成员（`activeSub.#deps` / `s.#markDirty` / `d.#subs`） | 三者改公有：`subs`、`deps`、`markDirty` |
| 168 | 17-去框架化组件/WCN-064-effect的调度与批处理是怎么做的.md | 自由函数 `flush` 内 `a.#order` | 改 `a.order - b.order` |
| 169 | 17-去框架化组件/WCN-427-笔试-属性协议适配.md | `defineProperty` 的 setter 内调 `this.#scheduleRender()` | 改 `this.scheduleRender()` |
| 171 | 17-去框架化组件/WCN-701-duo-bao-fa-bu-peerdeps.md | 围栏内裸 JSON（package.json 片段） | 对象前加 `const pkgManifest = ` |
| 172 | 17-去框架化组件/WCN-784-visual-diff-approval.md | 函数声明后跟逗号 `function f() {}, function g() {},` | 删去两个逗号 |
| 173 | 17-去框架化组件/WCN-912-CustomEvent不被React合成事件捕获composed桥接.md | 围栏标 `javascript`，尾部含 JSX | 围栏改 `jsx` |
| 174 | 22-Agent前端专题/02-Agent开发/AGT-1204-笔试题-手写会话上下文压缩收益模拟器.md | 中文字面量未加引号 `+ 金额 99 元 :` | 改 `+ '金额 99 元'` |
| 175 | 22-Agent前端专题/02-Agent开发/AGT-564-面试题-流式公式渲染的特殊处理.md | `function FormulaAwareRenderer {` 里写类体 | `function` → `class` |
| 176 | 22-Agent前端专题/02-Agent开发/AGT-572-面试题-长工具调用的等待体验.md | 围栏标 `javascript`，内容含 JSX | 围栏改 `jsx` |
| 177 | 22-Agent前端专题/02-Agent开发/AGT-727-面试题-多模态答案的版式还原.md | 同上 | 围栏改 `jsx` |
| 179 | 22-Agent前端专题/03-AI结对开发/AIC-591-笔试手写多次生成分歧检测器.md | `const divergentPairs: [number, number][]` TS 注解写在 js 围栏 | 删注解 |
| 180 | 22-Agent前端专题/03-AI结对开发/AIC-652-笔试手写性能回归风险扫描器.md | `f.added.join('` 换行 `');` 字符串跨行 | 改 `join('\n')` |
| 181 | 22-Agent前端专题/03-AI结对开发/AIC-660-笔试手写安全约束合规性检查器.md | `code.split('` 换行 `')` 字符串跨行 | 改 `split('\n')` |

## 豁免

| # | 文件 | 理由 |
|---|---|---|
| 96 | 07-架构与设计/ARC-416-架构深水区-长连接网关的前端架构.md | 类片段：`#ensure`/`#send` 为省略未写的方法、`#seen` 同属未展示成员 |
| 99 | 07-架构与设计/ARC-824-笔试-手写知识库检索与 freshness.md | 类片段：`search()` 依赖的 `#match` 方法体省略 |
| 101 | 07-架构与设计/DP-163-什么是过早抽象与错误抽象判断依据是什么-高频.md | 调用实参用 `...` 占位（伪代码） |
| 114 | 07-架构与设计/DP-499-笔试-手写批量批处理器.md | 类片段：`#reportDrops` 方法未展示 |
| 115 | 07-架构与设计/DP-515-笔试-手写乐观列表 reconciliation.md | 类片段：`#notify`/`#insertSorted` 未展示 |
| 116 | 07-架构与设计/DP-533-笔试-手写中介者的页面联动.md | 类片段：`#remove` 未展示 |
| 119 | 09-垂直方向/XP-098-WebView-内存治理怎么做.md | 类片段：`#evictOldest`/`#recycle` 未展示 |
| 134 | 12-状态管理新范式/ZSM-618-状态设计对渲染性能的结构性影响.md | 对象值用 `{ ... }` 占位 |
| 137 | 12-状态管理新范式/ZSM-806-笔试手写IM前端状态层系统设计.md | 标注「伪码骨架（白板输出）」，键名含带圈数字 |
| 138 | 12-状态管理新范式/ZSM-807-笔试手写协同编辑器状态层系统设计.md | 同上，键名 `①_澄清` 等 |
| 141 | 13-Rust系构建工具/RBL-507-Rspack的Rust-JS双栈架构分层.md | 设计速记表，中文含空格键名（`rust 内建`） |
| 146 | 13-Rust系构建工具/RBL-679-构建器遥测的隐私边界与opt-in设计.md | 构造函数体 `{ ... }` 占位 |
| 151 | 13-Rust系构建工具/RBL-878-构建器对构建产物与WebSocket长连接的重连产物层.md | 构造函数体 `{ ... }` 占位 |
| 170 | 17-去框架化组件/WCN-443-笔试-元素键盘导航.md | 类片段：`#itemIds`/`#close`/`#internals` 未展示 |
| 178 | 22-Agent前端专题/02-Agent开发/AGT-833-面试题-平台计费与合同的工程落地.md | `unitPrice: {...}` 占位 |
| 182 | 23-NodeJS专题/07-笔试手写题/NODE-728-笔试题-实现deadline传播中间件.md | 回调体用 `...` 占位 |
