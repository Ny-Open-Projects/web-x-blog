# Batch 07 第一遍检查报告
> 审核范围：04-React18架构，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总

| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-React18-ErrorBoundary的能力边界.md | 1 | 0 | 3 | 需修：componentStack 生产环境口径错误 |
| 深入前端-React18-Fiber的双缓存树与两阶段提交.md | 2 | 0 | 2 | 需修：commit 阶段可被边界捕获、finishedWork 时序 |
| 深入前端-React18-Hooks链表挂载与hook顺序约束.md | 2 | 0 | 2 | 需修：报错文案与原因矛盾、setState 短路位置 |
| 深入前端-React18-JSX的编译产物与jsx-runtime迁移.md | 1 | 1 | 3 | 需修：迁移验证命令默认走 classic；另有课堂用语残留 |
| 深入前端-React18-Provider嵌套契约与主题合并.md | 2 | 0 | 3 | 需修：60 帧耗时算错、环境/样本量章节缺失 |

复现环境：Node v22.23.4，`react` / `react-dom` 18.2.0（生产构建 `cjs/react-dom.production.min.js`）、`jsdom` 22、`@babel/core` + `@babel/preset-react` 7，脚本位于 `/tmp/rb-test/`。

跨文件共性核查：本批 5 篇均无 `1048560` 魔数、无文末「相关度 xx% / 是否需要继续」评分模板行、无「上一篇/下一篇」式引用（Provider 篇有「本系列那一篇」变体，见 5-3）。仅 JSX 篇残留「课堂」字样（见 4-2）。同目录其它篇目仍存在「课堂」残留与评分模板行（如 `双工作循环与Fiber架构的调度原理.md:611`），不在本批范围，仅提示。

## 逐篇明细

### 1. 深入前端-React18-ErrorBoundary的能力边界.md

#### [硬错] componentStack 在生产环境并不会被裁剪
- 位置：L76（另见 L268 口径不同）
- 原文：> 注意 `componentStack` 在生产环境默认被裁剪，需要框架或构建配置开启。
- 问题：React 18 生产构建仍在生成组件栈。v18.2.0 的 `createCapturedValueAtFiber` 无条件调用 `getStackByFiberInDevAndProd`，`ReactFiberComponentStack.js` 里只有 `_debugOwner` / `_debugSource` 是 `__DEV__` 分支，栈本身不是。L268 又写成「裁掉组件名」，与 L76「裁掉 componentStack」互相矛盾；且「开启对应配置」在 React 侧并不存在（真实可操作的是打包器保留函数名 / 上 SourceMap）。
- 证据/复现：`/tmp/rb-test/eb-prod.cjs`（`NODE_ENV=production`，react-dom 生产构建）输出：
  `componentStack: "\n at ThrowInRender (...)\n at EB (...)\n at Wrap\n at EB (...)"`，即生产环境四层组件栈可读。
- 建议：改为「生产环境仍会给出组件栈，但丢失 `_debugSource`/owner，打包压缩后函数名可能被改写；要定位到文件行号需配合 SourceMap」，并统一 L268 的措辞。

#### [严谨性] 「四类/五类」与表格口径不一致
- 位置：L82-L92、L118-L127
- 原文：> 能捕获的四类：… 第四，`render` 返回过程中抛错，包括 `React.createElement` 的参数校验失败。 / 接不住的五类：… 第五，水合阶段的部分错误。
- 问题：第四类与第一类（子组件渲染函数抛错）是同一件事，属于凑数；L118 表格只列 3 行「能」。正文「接不住的五类」含「水合」，表格五行却把「水合」换成了「资源加载失败」，两处「五类」不是同一个集合。
- 证据/复现：React 官方口径为渲染 / 生命周期 / 构造函数三类；本文件 L118-L127 与 L92-L116 逐行比对即可证。
- 建议：删掉重复的第四类，改成「三类」；表格补「水合阶段」一行（或把资源加载并入「兜底」节并注明不在五类内），保证正文与表格同集合。

#### [严谨性] 「数组越界」不是渲染期抛错的成立示例
- 位置：L84
- 原文：> 比如访问了 `undefined` 的属性、数组越界、格式化函数收到非法输入。
- 问题：JS 中越界读下标返回 `undefined`，不抛异常，不会被边界接住；只有对 `undefined`/`null` 再取属性才抛。作为「渲染期抛错」的例证会误导读者。
- 证据/复现：`node -e "console.log([][99])"` 输出 `undefined`，无异常。
- 建议：改为「访问 `undefined`/`null` 的属性（如 `list[0].title` 而 `list` 为空）」或「对可能为空的数据直接解构」。

#### [严谨性] 纲要与正文章节顺序/标题不符
- 位置：L25、L10-L13
- 原文：> - API 速览 / Demo / 难点 / 面试题 / 参考文档（L25）；- 错误边界的实现骨架（L10）
- 问题：正文实际顺序为「项目难点 → 面试考点 → API 速览 → Demo → 参考文档」，与纲要列的顺序相反；纲要的「错误边界的实现骨架」在正文没有同名标题（对应正文「两个生命周期的分工」），索引对不上。
- 证据/复现：正文 H2 顺序见 L354 / L380 / L272 / L285 / L454。
- 建议：按正文顺序重排纲要末行，并把「实现骨架」改为正文实际标题。

### 2. 深入前端-React18-Fiber的双缓存树与两阶段提交.md

#### [硬错] 「错误边界无法捕获 commit 阶段的错误」不成立
- 位置：L318
- 原文：> commit 阶段抛错会怎样。答：DOM 可能处于部分更新状态，错误边界无法捕获 commit 阶段的错误，通常表现为白屏，需要外层兜底。
- 问题：commit 的 layout 阶段执行的 `componentDidMount`/`componentDidUpdate`/`useLayoutEffect` 出错，React 会通过 `captureCommitPhaseError` 交给最近的错误边界，fallback 正常渲染。真正接不住的是宿主环境（DOM）操作抛错。这句话还与同批 ErrorBoundary 篇 L86「生命周期方法抛错能被接住」直接冲突。
- 证据/复现：`/tmp/rb-test/eb-prod.cjs` 用例 2（生产构建，`componentDidMount` 抛错）输出：
  `captured by boundary: [{"where":"C","message":"didMount boom","componentStack":"..."}]`，DOM 为 `<div>fallback-C</div>`。
- 建议：改为「layout 阶段的副作用抛错仍由错误边界接住；只有宿主操作（DOM 写）抛错会逃出边界，此时 DOM 可能处于部分更新状态」。

#### [硬错] 交换后 `root.finishedWork` 已不是新树
- 位置：L345
- 原文：> 交换后 `finishedWork` 还指向新树吗。答：会，它同时被赋给 `root.current`，两个引用指向同一个节点，后续会被重置为 null 等待下一次。
- 问题：`commitRootImpl` 一开始就把 `root.finishedWork = null`（在 beforeMutation 之前），交换时它早已是 null，「交换后仍指向新树」与源码不符；括号里「后续会被重置为 null」的时间点也说反了。
- 证据/复现：React v18.2.0 `ReactFiberWorkLoop.new.js` 中 `commitRootImpl` 前段：`const finishedWork = root.finishedWork; … root.finishedWork = null; root.finishedLanes = NoLanes;`，其后才是 `commitBeforeMutationEffects` → `commitMutationEffects` → `root.current = finishedWork`。
- 建议：改为「不会。进入 commit 时 `root.finishedWork` 已被置 null，交换只改 `root.current`；局部变量 `finishedWork` 仍指向新树」。

#### [严谨性] 难点一的原因句不成句
- 位置：L244
- 原文：> 列表有八百行，`beginWork` 要遍历八百个 Fiber 节点，虽然没有可中断（默认优先级是同步或连续输入优先级），但整个 render 加 commit 在同一帧内完成…
- 问题：「虽然没有可中断」缺主语/动词，读者无法判断是说「这次更新本可中断却没用」还是「优先级高导致不让出」。同段表格 L236 还有「拆分批处理」这类残缺短语。
- 证据/复现：语义层面，无法从上下文唯一还原原意。
- 建议：改为「这次更新由离散输入触发，走同步优先级车道，render 与 commit 都不让出主线程」；表格改为「拆分批次处理」。

#### [严谨性] 图示给 FiberRoot 加了一个不存在的字段
- 位置：L82（对照 L360 API 表）
- 原文：> R["FiberRoot"] -->|"workInProgress"| W["WIP 树根 HostRootFiber"]
- 问题：`FiberRoot` 上没有 `workInProgress` 字段，WIP 根由模块级变量 `workInProgress` 持有；本文件 API 表只列了 `current` 与 `finishedWork`，图与表口径不一。
- 证据/复现：React 18 `FiberRootNode` 字段含 `current`、`finishedWork`、`pendingChildren` 等，无 `workInProgress`。
- 建议：把该边标注为「本次工作的 WIP 根（模块级 workInProgress 变量）」或直接去掉。

### 3. 深入前端-React18-Hooks链表挂载与hook顺序约束.md

#### [硬错] 难点一的报错文案与原因矛盾
- 位置：L415、L417
- 原文：> 控制台报 `Rendered more hooks than during the previous render.` … **原因**：…首次进入时 `shouldRestore` 为 true，注册了；切筛选后为 false，这个 `useEffect` 被跳过…数量也少了一个。
- 问题：Hook 变少对应的是 `Rendered fewer hooks than expected.`；`more hooks` 只在 Hook 变多时抛。现状与原因自相矛盾，读者照此排查会找错方向。
- 证据/复现：`/tmp/rb-test/hooks.cjs`（dev 构建）两向对照输出：
  `[fewer->more] n=3 after n=1 threw: Rendered more hooks than during the previous render.`
  `[more->fewer] n=1 after n=3 threw: Rendered fewer hooks than expected. This may be caused by an accidental early return statement.`
- 建议：把现状文案改为 `Rendered fewer hooks than expected.`（并保留「数量不一致时抛错」的解释）。

#### [硬错] 「第三次直接被短路」与 eagerState 触发条件不符
- 位置：L369
- 原文：> 这也是为什么连续 `setState(1)` 三次只渲染一次，第三次直接被短路。
- 问题：短路条件是 `fiber.lanes === NoLanes && alternate.lanes === NoLanes`，即「队列与车道都为空」；第一次调用一旦入队就会置上 lanes，后续两次不再做 eager 计算。实测：初值 0 时三次全部入队、只渲染一次（没有任何一次被短路）；初值 1 时三次全部短路、一次都不渲染。两种情况都不存在「第三次才短路」。
- 证据/复现：`/tmp/rb-test/hooks.cjs` 输出：
  `start=0: 初次渲染 1 次, 点击(setCount(1)x3)后累计渲染 2 次, 值=1`
  `start=1: 初次渲染 1 次, 点击(setCount(1)x3)后累计渲染 1 次, 值=1`
- 建议：改为「队列为空且值与当前相等时，`dispatchSetState` 在入队前就短路；一旦已入队，同批次后续的同值更新不再走 eager 判断，最终只渲染一次」。

#### [严谨性] 「静默拿到错误值」与「抛出 fewer hooks」时间点表述冲突
- 位置：L393、L395
- 原文：> 结果不会立刻报错，而是静默地拿到错误的值与错误的 setter。 / 第二次渲染只调用了两个 Hook…抛出 `Rendered fewer hooks than expected.`
- 问题：本例中数量确实不一致，本次渲染结束就会抛错，不会「静默」成功；「静默错位」只在数量恰好相等、仅位置平移时成立。
- 证据/复现：同 L395 的描述，与上方 hooks.cjs 的 `more->fewer` 输出一致。
- 建议：把 L393 限定为「数量恰好相等而位置平移时是静默错位；本例数量变少，本帧结束即抛 fewer hooks」。

#### [严谨性] 纲要条目 `skippedUpdate` 正文从未出现
- 位置：L24
- 原文：> - `baseQueue` 与 `skippedUpdate`
- 问题：正文只讲 `baseQueue`/`baseState` 与「被跳过的 update 克隆」，没有 `skippedUpdate` 这个概念（也不是 React 源码里的符号），纲要给了读者一个查不到的锚点。
- 证据/复现：全文检索 `skippedUpdate` 仅此 1 处。
- 建议：改为「`baseQueue` 与被跳过 update 的克隆」。

### 4. 深入前端-React18-JSX的编译产物与jsx-runtime迁移.md

#### [硬错] 迁移验证命令默认走 classic，达不到「看到 jsx-runtime」的目的
- 位置：L197-L200
- 原文：> `npx babel src/App.jsx --presets @babel/preset-react` … `grep -c "jsx-runtime" dist/assets/*.js`
- 问题：`@babel/preset-react` 的 `runtime` 默认就是 `classic`（本文件 L135 表格自己也这么写），这条命令只会产出 `React.createElement`，下一步的 grep 必然为 0 命中，验证结论会反向误判「迁移没生效」。
- 证据/复现：在 `/tmp/rb-test` 用同一条命令编译同一段 JSX，输出 `/*#__PURE__*/React.createElement("div", {className: "card", …})`；改 `.babelrc` 为 `runtime: "automatic"` 后才输出 `import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";`。
- 建议：把命令改成带配置的形式（如 `npx babel src/App.jsx --config-file ./babel.automatic.json`，或先写好 `babel.config.json` 再 `npx babel src/App.jsx`），并在文字里点明「preset 默认 classic，必须显式传 runtime」。

#### [严谨性] 「课堂上」机构/授课用语残留 5 处
- 位置：L26、L38、L42、L111、L127
- 原文：> 课堂上有一句判断很关键：规范是为编译器设计的。（另见「这张表解释了课堂上那个提问」「课堂上演示过一件事」「课堂上顺着源码点进去看过这条路径」「课堂上的那句总结很准确」）
- 问题：面向读者的技术文章里保留授课场景，暴露了课堂讲稿底稿，且「课堂上演示/看源码」对读者不可复现。
- 证据/复现：全文检索「课堂」命中 5 处，均为本篇。
- 建议：删掉「课堂上」并改成可验证的陈述，如「一个可复现的对照是：去掉 preset 后同一段 JSX 报无法转译」。

#### [严谨性] 「减少了每次渲染的函数调用」不成立
- 位置：L266
- 原文：> `jsx` 不再把子节点作为变长参数传递，而是统一放进 `props.children`，配合 `jsxs` 复用数组引用，减少了每次渲染的函数调用与参数分配开销。
- 问题：两条路线都是「一次工厂调用」，函数调用次数相同；差异在 children 的承载形式与静态数组复用，说「减少函数调用」属于过度概括。
- 证据/复现：L58-L84 两份产物对照（各 3 次调用，本篇 Demo 亦如此）。
- 建议：改为「省掉变长参数展开与 `arguments` 处理，静态 children 数组可整体复用」。

#### [严谨性] 纲要顺序与正文不符
- 位置：L22
- 原文：> - API 速览 / Demo / 难点 / 面试题 / 参考文档
- 问题：正文顺序为「项目难点(L206) → 面试考点(L232) → API 速览(L144) → Demo(L157) → 参考文档(L307)」，与纲要相反。
- 证据/复现：H2 行号如上。
- 建议：按正文顺序重排。

#### [存疑] 难点一的 key 警告不对称性无法复现
- 位置：L210-L214
- 原文：> classic 路线下 `key` 会被 `createElement` 从 props 中剔除，这种写法只是无效但不会报错；automatic 路线下 `key` 必须作为第三个参数传入，包装层如果丢掉了它，子元素就彻底失去了 key。
- 问题：classic 的 `createElement` 同样会把 config 里的 `key` 提取出来并用于调和，因此「包装层丢 key 只在 automatic 下丢」这个不对称性没有给出可复现代码，无法判断成立。缺的是：那个包装组件的具体写法（是否用 `cloneElement`、是否解构 props）。
- 证据/复现：概念层面可复核，但缺最小复现；建议作者补 10 行包装组件示例后再定稿。
- 建议：补最小复现；若确为「包装层手动把 key 塞进普通 prop」这一种写法，请把 classic 与 automatic 两侧的控制台输出一并贴出。

### 5. 深入前端-React18-Provider嵌套契约与主题合并.md

#### [硬错] 「60 帧多出 1.5 毫秒」与本文自己的单次成本差约 10 倍
- 位置：L338（对照 L212、L221-L222）
- 原文：> 实测 1000 轮三级链从 0.25 ms 升到 2.57 ms，单次约 2.6 微秒。…如果每次渲染都合并一次，一个 60 帧的动画里就会多出 1.5 毫秒的主线程占用，足以掉帧。
- 问题：按本文自报的 2.57 µs/次，60 帧 × 1 次 = 0.154 ms，不是 1.5 ms（差 ≈10 倍，要对上需每帧合并 10 次）。数字不自洽，「足以掉帧」的结论也随之失去支撑。
- 证据/复现：`node -e "const per=2.57/1000; console.log(per*60)"` → `0.1542`（ms）；`1.5/(per*60)` → 约 10 次/帧。
- 建议：改为「60 帧累计约 0.15 ms」并调整结论（这个量级谈不上掉帧，真正的理由是「必须配 `useMemo`，否则每次渲染都跑」）。

#### [硬错] 「环境与样本量写在第六节」指向的章节不存在
- 位置：L7（第六节实为 API 速览 L225）
- 原文：> 文中所有矩阵与次数都来自容器内的真实渲染，环境与样本量写在第六节。
- 问题：全文没有任何 React/Node 版本、渲染次数、进程隔离方式（第六节是 API 速览表）。因此 L77-L84 的六行矩阵、L157 的「3 次 / 0 次」、L116-L140 的键数统计全部无法核验；「容器内」还是内部工具用语。另外这张矩阵的结果本身依赖执行顺序（默认主题被就地改写），文档也未声明 A→F 是否同进程按序渲染。
- 证据/复现：`grep -nE "环境|Node|Chromium|样本|版本"` 仅命中 L7 与几处泛指；同系列其它篇目（`React调度器与优先级实现.md:14`、`React源码的包结构与调试入口.md:11`）都有「口径：容器内 Node v20.x + Chromium 149…」段落，本篇缺失。
- 建议：补一节「环境与口径」（React 版本、是否同一进程、A→F 的执行顺序、每项重复次数），否则应把「所有矩阵与次数都来自真实渲染」降级为「示意数据」。

#### [严谨性] 跨篇引用
- 位置：L7
- 原文：> Context 更新如何穿透 memo 的机制，见本系列讲消费者传播面与 memo 失效的那一篇，这里只把重渲染次数当作合并结果的一个观测指标来用。
- 问题：指向「那一篇」的跨篇引用在成书后无法定位（篇名不完整、无链接），属于系列内部指向。
- 证据/复现：全文无对应篇目链接。
- 建议：删除指向，或改为自足的半句背景说明。

#### [严谨性] 标点残留
- 位置：L30
- 原文：> 主题级的也不长：、‘
- 问题：句末多出「、‘」，是编辑中断留下的字符，读起来像正文缺了一句。
- 证据/复现：同上。
- 建议：删成「主题级的也不长：」。

#### [严谨性] `Object.freeze` 是浅冻结，宣称的「显式报错」只覆盖顶层键
- 位置：L182、L210
- 原文：> `const FROZEN_DEFAULT: Readonly<AcmeTheme> = Object.freeze({ ...DEFAULT_THEME })` … ① `Object.freeze` 让就地改写从静默失败变成显式报错。严格模式下写冻结对象会抛 TypeError
- 问题：`Object.freeze` 只冻结顶层属性，嵌套的 `colors`/`font` 子对象仍可被就地改写且不报错；而主题恰恰是嵌套结构（坑二自己说的），所以这条保护在最需要它的层级上失效。
- 证据/复现：`node -e "const o=Object.freeze({c:{a:1}}); o.c.a=2; console.log(o.c.a)"` → `2`，无 TypeError。
- 建议：改为深冻结（递归 `Object.freeze`）或改写「浅冻结只保护顶层键，这也是为什么合并函数必须返回新对象」。
