# Batch 11 第一遍检查报告
> 审核范围：04-React18架构，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-React18-useState的批量更新与函数式更新.md | 1 | 0 | 3 | 需改 1 处机制描述 |
| 深入前端-React18-useTransition与useDeferredValue.md | 1 | 0 | 4 | useDeferredValue 第二参数写反，必须改 |
| 深入前端-React18-三层包结构与出口收敛.md | 0 | 3 | 1 | 数字口径不可复现，需补映射 |
| 深入前端-React18-三种history模式的部署差异.md | 0 | 1 | 1 | Express 片段在 v5 下报错，需注明版本 |
| 深入前端-React18-主题变量的优先级与回退链.md | 4 | 0 | 3 | 问题最集中，语法/建议/规范/数据四处硬错 |

## 逐篇明细

### 1. 深入前端-React18-useState的批量更新与函数式更新.md

#### [硬错] 把「props 引用变化」说成「重新挂载」
- 位置：L262
- 原文：> 输入框跳动则是父组件重渲染时内联函数引用变化，导致子组件被重新挂载。
- 问题：内联函数每次渲染都是新引用，只会让子组件 props 变化并重渲染（`memo` 失效），不会卸载重挂。挂载/卸载只由 key 变化或 element type 变化触发（React 协调规则）。把「重渲染」与「重新挂载」混为一谈，会误导读者用 `useCallback` 去修一个重挂载问题。
- 证据/复现：React 官方 Reconciliation 文档明确「key 或 type 变化才重建 fiber、丢失 state」；同文件 L264 的解法（`useCallback` 稳定引用）恰恰只能减少重渲染，无法阻止重挂载——解法与原因对不上，本身即自证矛盾。
- 建议：改为「内联函数使 props 每次都是新引用，`memo` 失效、子树整体重渲染；若子组件定义在父组件内部或 key 不稳定，才会被重新挂载，光标随之跳动」。
- 等级：硬错

#### [严谨性] 课堂用语残留 4 处
- 位置：L53、L66、L146、L166
- 原文：> 这就是课堂里说的「就近取值」… / 课堂在讲 React 18 更新点时把 `Batch update` 放在第一条 / 课堂上对这个写法给了一个负面评价 / 课堂上演示过这个现象
- 问题：正文出现「课堂」「讲」等授课场景指代，脱离课程语境后读者无从对应。
- 证据/复现：`grep -nE '课堂'` 命中 4 行。
- 建议：改为「社区里常说的」「常见说法是」「实测」等中性表述。
- 等级：严谨性

#### [严谨性] 展开运算符的代价被过度概括
- 位置：L146、L154
- 原文：> 展开会生成全新对象，React 无法复用原有引用，进而影响下游的比对与渲染优化 / 任何依赖该对象引用的 `memo` 或 `useMemo` 都会失效
- 问题：产生新引用是 React 检测状态变化的必要条件，不是「React 无法复用」的缺陷；且只有把整对象当依赖/当 prop 传给 memo 组件时才失效，依赖具体字段（`state.count`）的 `useMemo` 不受影响，「任何」属绝对化。
- 证据/复现：机制层面：React 用 `Object.is` 比较 state，若不生成新对象则更新根本检测不到；L161 自己也要求 `{ ...prev }`，前后口径需统一。
- 建议：改为「展开本身是正确做法，代价只体现在：整对象作为 `memo`/`useMemo` 依赖时会连带失效；字段耦合导致订阅整块状态的组件全部重渲染」。
- 等级：严谨性

#### [严谨性] 「只渲染一次」与同文 StrictMode 双调用冲突
- 位置：L224（对应 L166）
- 原文：> 控制台可以看到组件只渲染了一次，这就是批处理的可观测证据。
- 问题：开发期 `StrictMode` 下组件函数会被调用两次（L166 已写明），读者按 Demo 实测会看到 2 次，与「可观测证据」的结论冲突。
- 证据/复现：React 官方 StrictMode 行为；同文 L166「组件函数会被调用两次」。
- 建议：补一句「需在生产构建或关闭 `StrictMode` 时观察，开发期双调用会掩盖这个数字」。
- 等级：严谨性

### 2. 深入前端-React18-useTransition与useDeferredValue.md

#### [硬错] `useDeferredValue` 第二参数的版本与形态写反
- 位置：L183
- 原文：> `useDeferredValue` 的第二个参数在 React 18 里是 `initialValue`……它在 19 里被扩展成 `{ initialValue }` 对象形式，18 的项目直接省略这个参数即可。
- 问题：两处都错。React 18 的 `useDeferredValue` 只有一个参数；`initialValue` 是 React 19 新增的，且是普通值（`initialValue?: T`），不是 `{ initialValue }` 对象。
- 证据/复现：`@types/react@18`：`export function useDeferredValue<T>(value: T): T;`；`@types/react@19`：`export function useDeferredValue<T>(value: T, initialValue?: T): T;`（node 环境 npm 安装后 grep 得到）。react.dev 现行文档同样写作 `useDeferredValue(value, initialValue?)`，参数说明为「A value to use during the initial render」。
- 建议：改为「React 18 只有一个参数；React 19 新增可选的 `initialValue`（普通值），用于首次渲染时直接给出副本」。
- 等级：硬错

#### [严谨性] 「课堂」残留
- 位置：L33
- 原文：> 课堂上的演示很直接：在 `useEffect` 里用 `setInterval` 每三十毫秒调一次 `setState`
- 问题：授课场景指代残留。
- 证据/复现：`grep -n '课堂'` 命中 1 行。
- 建议：改为「一个直观的实验」。
- 等级：严谨性

#### [严谨性] 「输入框会变得无法输入」过度绝对
- 位置：L105
- 原文：> 如果把两个 `setState` 都放进 `startTransition`，输入框会变得无法输入。
- 问题：官方表述是受控输入的值不能放进过渡，否则输入显示会滞后/丢字；「无法输入」是夸大，读者实测「还能打字只是卡」会认为文章错了。
- 证据/复现：react.dev useTransition 文档「You can't use a transition for a state variable that controls an input」，描述的是滞后与丢字；同文 L306、L308 自己的表述是「明显延迟」「字符会丢」。
- 建议：与 L306 对齐，改为「输入会明显滞后甚至丢字」。
- 等级：严谨性

#### [严谨性] 「默认更新是同步优先级」不准确
- 位置：L39
- 原文：> 默认更新是同步优先级，`startTransition` 包裹的更新进入过渡 lane，优先级更低。
- 问题：React 18 lane 模型里默认更新是 `DefaultLane`，与离散事件用的 `SyncLane` 不是同一档；说「默认更新是同步优先级」把两者混为一谈。
- 证据/复现：React 源码 lane 定义（ReactFiberLane.js）中 `SyncLane` 与 `DefaultLane` 为并列 lane；`startTransition` 进入的是 TransitionLanes。
- 建议：改为「默认更新走 DefaultLane，`startTransition` 的更新进入 TransitionLanes，优先级低于点击/输入这类离散事件」。
- 等级：严谨性

#### [严谨性] Demo 中 `tab` 声明未使用
- 位置：L280（`const [tab, setTab] = useState('all')`）
- 原文：> const [tab, setTab] = useState('all');
- 问题：`tab` 从未被读取，`tsconfig` 开 `noUnusedLocals` 时直接编译失败，「示例可否直接运行」不达标；同时按钮切换的 `tab` 对 `List` 无任何影响，读者会以为切换标签会改变列表。
- 证据/复现：全文搜索 `tab` 仅出现于 L280、L289、L290，无消费点。
- 建议：删掉 `tab` 与两个按钮，或把 `tab` 传给 `List` 参与过滤。
- 等级：严谨性

### 3. 深入前端-React18-三层包结构与出口收敛.md

#### [存疑] 「叶子出度为 1」与「叶子」定义自相矛盾
- 位置：L236
- 原文：> 真正的叶子（如 `utils/theme/darken.ts`）出度为 1。
- 问题：叶子节点按定义出度为 0（不再 import 任何内部模块）。若 `darken.ts` 出度为 1，它就不是叶子；若它是叶子，出度应为 0。二者只能成立一个，会影响「平均出度 1.65」的可信度（43/26=1.6538 本身自洽，但节点度数分布随之存疑）。
- 证据/复现：出度定义；同段自称「43 条边分布在 26 个节点上，平均出度 1.65」——若所有叶子出度为 1，则 26 个节点不可能有 43 条边以外的边数分配矛盾风险。缺：脚本原始度数表。
- 建议：补出度/入度原始统计表，或改为「叶子（出度 0），如 `utils/theme/darken.ts`；入度 1」。
- 等级：存疑

#### [存疑] `darken` 穿过 3 个 barrel 与自身表格不符
- 位置：L136（对照 L100-L110 表格）
- 原文：> `darken` 从 `core/utils/theme/darken.ts` 到使用者手里要穿过 3 个 barrel
- 问题：按本文表格，路径上的 barrel 依次是 `core/utils/theme/index.ts`、`core/utils/index.ts`、`core/index.ts`、`ui/src/index.ts`，共 4 个。若不计顶层入口才是 3 个，但顶层入口在表格里明确列为 barrel，口径前后不一致。
- 证据/复现：逐条数 L104、L105、L103、L102 四行 barrel 均在 `darken` 的导出链上。
- 建议：改为「4 个 barrel」或注明「不计顶层入口时为 3 个」。
- 等级：存疑

#### [存疑] 「9 个 barrel 收敛成 5 个对外入口」无映射
- 位置：L11、L96（标题）、L421（总结）
- 原文：> 9 个 barrel 文件如何把 4 层目录收敛成 5 个对外入口
- 问题：「5 个入口」在全文找不到定义：按表格 9 个 barrel 无法对应出 5 个对外入口（对外可感知的包名只有 `@acme/ui`、`@acme/hooks` 两个，无 `exports` 子路径）。同段的「4 层目录」也未给层级划分依据。开篇 L3 的「1477 行」同样无出处，无法复核。
- 证据/复现：L102-L110 表格共 9 行，无「入口」列；L285 又写「使用者能不能只记住一个包名」。缺：5 个入口的枚举与 1477 行的统计命令。
- 建议：直接列出这 5 个入口，或改成「9 个 barrel 收敛为 2 个包名入口」。
- 等级：存疑

#### [严谨性] 跨篇引用 4 处
- 位置：L7、L60、L209、L303
- 原文：> Button 的样式合成见本系列另一篇……那一层留给产物篇 / 这部分放到双入口那篇去讲 / 这个问题在产物与摇树两篇里会展开 / 属于产物篇的内容
- 问题：正文依赖「另一篇/产物篇/双入口那篇/摇树篇」这类相对篇目指代，单篇成文后读者无法定位，属跨篇引用残留。
- 证据/复现：`grep -nE '另一篇|产物篇|双入口|摇树'` 命中上述 4 行。
- 建议：改为自足的表述（如「见 `exports` 字段一节」），或删除指代。
- 等级：严谨性

### 4. 深入前端-React18-三种history模式的部署差异.md

#### [存疑] Express 兜底路由 `app.get('*')` 在 Express 5 下直接抛错
- 位置：L121
- 原文：> app.get('*', (req, res) => { res.sendFile(...) });
- 问题：文章未标版本。Express 5（当前 `npm i express` 默认装 5.x）改用 path-to-regexp v8，`'*'` 不再是合法路径，启动即抛 `Missing parameter name`，读者照抄跑不起来。Express 4 下才成立。
- 证据/复现：`npm i express@5` 后实测输出：`express 5.3.0 -> THROWS: Missing parameter name at index 1: *`；改写 `app.get('/*splat', ...)` 则 `OK`。`npm view express version` = 5.3.0。
- 建议：注明「Express 4 写法」，并补 Express 5 的 `app.get('/*splat', ...)`（或 `app.use((req,res)=>...)`）。
- 等级：存疑

#### [严谨性] 源码节选含未定义标识符且未标省略
- 位置：L214-L246
- 原文：> `getLocation(window, globalHistory)` / `globalHistory.pushState(historyState, '', url)`
- 问题：块内 `window`、`globalHistory`、`historyState`、`url` 均未定义（真实源码由 `getUrlBasedHistory` 的形参与闭包提供），代码块无法运行也无省略标注；与同批 L220「节选自动态扫描脚本」的标注习惯不一致。
- 证据/复现：块内仅声明 `action`、`listener`、`history`。
- 建议：块首加注释「节选，省略了 `window`/`globalHistory` 等形参与 URL 计算」，或补齐签名。
- 等级：严谨性

### 5. 深入前端-React18-主题变量的优先级与回退链.md

#### [硬错] API 表里 `var()` 三参数写法是非法 CSS
- 位置：L175
- 原文：> `var(--a, --b, 字面量)` | 引用回退 | 从左到右短路，尾项兜底
- 问题：`var()` 只接受「属性名 + 一个可选回退值」，最多一个逗号。`var(--a, --b, 字面量)` 的回退值是字面 token 串 `--b, 字面量`（无效值），不会继续解析 `--b`，与「从左到右短路」的说明相反。同文 L93 用的是正确的 `var(--a, var(--b, #999))`，表格与正文自相矛盾。
- 证据/复现：W3C css-variables-1 语法 `var() = var( <custom-property-name> , <declaration-value>? )`，并明确「anything between the first comma and the end of the function is considered a fallback value」，例 `var(--foo, red, blue)` 的回退是 `red, blue`。
- 建议：改为 `var(--a, var(--b, 字面量))`。
- 等级：硬错

#### [硬错] 「或者用 `!important`」让根级压过局部，机制不成立
- 位置：L65
- 原文：> 想让根级覆盖压过局部，必须把声明写到目标元素自身，或者用 `!important`。
- 问题：`!important` 只影响「声明所在元素」的层叠结果。`:root` 上的 `!important` 声明作用于 `html` 元素，后代元素继承的是其父元素的**计算值**；后代祖先上的普通声明与 `html` 上的 `!important` 不在同一元素的层叠里比较，因此 `!important` 无法把根级声明「传」到更近的祖先之下。建议给出的两个方案里只有第一个成立。
- 证据/复现：CSS 层叠规范（!important 属元素内层叠）+ 自定义属性继承按祖先链取最近计算值（同文 L234 自己写明「这一步与特异性无关，只看距离」）。
- 建议：删掉 `!important` 方案，改为「把声明写到目标元素自身，或在更近的祖先上声明」。
- 等级：硬错

#### [硬错] 「自定义属性继承的是未经计算的令牌值（保持 var 引用）」与规范相反
- 位置：L254
- 原文：> 自定义属性默认可继承，且继承的是未经计算的令牌值（保持 var 引用），直到被属性真正使用时才计算。
- 问题：规范规定 `var()` 在 computed-value time 完成替换，且替换发生在继承**之前**；子元素继承到的是已替换的值。文中「保持 var 引用向下继承」的模型是错的，据此推出的「回退链可跨层动态解析」原因描述也会失真（跨层生效是因为各层各自解析，而不是引用被传递）。
- 证据/复现：W3C css-variables-1 §2.3「custom properties resolve any var() functions in their values at computed-value time, which occurs *before* the value is inherited」，属性定义表 Computed value 为「specified value with variables substituted, or the guaranteed-invalid value」。
- 建议：改为「继承的是计算值（`var()` 已在计算值阶段替换完毕），所以每个元素各自解析自己的声明，最近祖先胜出」。
- 等级：硬错

#### [硬错] 三级合并数据与 `Object.assign` 语义互斥（自证型矛盾）
- 位置：L141-L148（对照 L135 的合并实现）
- 原文：> 上一级 + local keys=5 {…"colors.body":"#242424"…"colors.text":"#c9c9c9"} / 浅合并丢失键：1 ["colors.dimmed"] / 空底 + local keys=1 {"colors.text":"#c9c9c9"}
- 问题：三行数据不能由同一个「浅合并」同时产生。L135 是 `Object.assign(inherit ? parentTheme : DEFAULT_THEME, theme)`——顶层 `Object.assign` 会用 local 的 `colors` 整体替换上一级的 `colors`。由「空底+local keys=1，只剩 `colors.text`」可知 local 只含 `colors.text`；那么在上一级之上浅合并，`colors.body` 必然一起丢失，结果应是 keys=4、丢 2 个键，而不是文中 keys=5、丢 1 个。要得到 keys=5，合并必须对 `colors` 再 assign 一层（深度 1），那就不是 L135 的写法，全文「浅合并丢同组兄弟键」的结论也随之失去依据。
- 证据/复现：node 复现（嵌套对象 + 扁平化计数）：
  ```
  default+app  keys= 4 {"colors.body":"#242424","radius":"0.5rem","font.family":"system-ui","font.size":"1rem"}
  local= {"colors":{"text":"#c9c9c9"}}
    上一级+local keys= 4 {"colors.text":"#c9c9c9","radius":"0.5rem","font.family":"system-ui","font.size":"1rem"}
    丢失键= [ 'colors.body', 'colors.dimmed' ]
    空底+local keys= 1 {"colors.text":"#c9c9c9"}
  local= {"colors":{"body":"#242424","text":"#c9c9c9"}}
    上一级+local keys= 5 {"colors.body":"#242424","colors.text":"#c9c9c9",...}
    丢失键= [ 'colors.dimmed' ]
    空底+local keys= 2 {"colors.body":"#242424","colors.text":"#c9c9c9"}
  ```
  即：能得到 keys=5 的 local 必然让空底变成 2 键；能得到空底 1 键的 local 必然让上一级变成 4 键。二者不可兼得。
- 建议：公布三级链的 local 实际内容与合并实现；若 local 只改 `colors.text`，把「上一级 + local」的 keys 改为 4、丢失键改为 2；若确实 keys=5，则须承认合并是深度 1 而非 `Object.assign` 浅合并。
- 等级：硬错

#### [严谨性] `DEFAULT_THEME` 一名两义（6 键默认值 vs 空对象）
- 位置：L141 / L153 / L156
- 原文：> DEFAULT_THEME keys=6 {"colors.body":"#fff",…} / 源码里 `DEFAULT_THEME` 是空对象 / DEFAULT_THEME 为空对象 keys=0
- 问题：同一符号先给出 6 个默认键、后声明为空对象，全文未区分「实验基线」与「源码常量」。由此「六个默认键丢了五个」的「六个」也失去指向（源码 DEFAULT_THEME 为空时不存在六个键）。读者会直接读成前后矛盾。
- 证据/复现：L141 与 L156 输出块并列；L161、L306 又按 6 键口径叙述。
- 建议：给实验基线改名（如 `BASE_THEME_6KEYS`），并明确「源码 `DEFAULT_THEME` 为空对象，`inherit={false}` 时底座为空」。
- 等级：严谨性

#### [严谨性] 课程编号残留 `C-06`
- 位置：L120
- 原文：> 这和 C-06 用官方 semver 做对拍是同一件事
- 问题：`C-06` 是课程内课时编号，单篇发布后读者无从对应，属课堂/课程残留。
- 证据/复现：`grep -n 'C-[0-9]'` 命中 1 行。
- 建议：删除该句，或改为「和用官方实现做对拍是同一件事」。
- 等级：严谨性

#### [严谨性] 跨篇引用 2 处
- 位置：L7
- 原文：> 主题切换引发的重绘次数与运行时成本见本系列性能篇，两级 Provider 的装配契约见 Provider 那篇
- 问题：「性能篇」「Provider 那篇」为相对篇目指代，单篇不自足。
- 证据/复现：`grep -nE '本系列|那篇'` 命中 L7。
- 建议：改为自足表述或删除。
- 等级：严谨性
