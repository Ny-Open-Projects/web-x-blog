# Batch 08 第一遍检查报告
> 审核范围：04-React18架构，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总

| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-React18-React事件系统与根容器委托.md | 0 | 0 | 6 | 技术链路正确（已实测事件顺序/currentTarget 置空/优先级映射）；仅表述与结构需修 |
| 深入前端-React18-React源码的包结构与调试入口.md | 3 | 0 | 4 | 需修：断点命中数与自表矛盾、生产版字节数两个值、shared-subset 体积归错文件 |
| 深入前端-React18-React调度器与优先级实现.md | 2 | 1 | 3 | 需修：切片总耗时与间隔中位数自相矛盾、Demo 输出漏一项 |
| 深入前端-React18-ReduxToolkit的slice与immer.md | 1 | 0 | 3 | 需修：immer 对 Date/类实例「不会生效」的说法与实测相反 |
| 深入前端-React18-Suspense的抛异常协议与lazy.md | 1 | 1 | 3 | 需修：无 Suspense 边界时的报错文案与实测不符 |

复现环境：Node v22.23.4；`scheduler` 0.23.2（npm 安装后直接 `require`）、`react`/`react-dom` 18.3.1 + `jsdom`、`immer` 11.2.14；`react-dom@18.3.1` 的 `cjs`/`umd` 产物与 `package.json` 均从 unpkg 取回。脚本与产物在 `/tmp/rx/`。

跨文件共性核查：本批 5 篇均无 `1048560` 魔数、无文末「相关度 xx% / 是否需要继续」评分模板行、无「上一篇/下一篇」式引用；「课堂」残留集中在事件篇（L48、L139）与 Suspense 篇（L34、L75、L132、L134、L136）；「本章存量篇 / 那篇」式跨篇引用见包结构篇 L15、调度器篇 L18。包结构篇与调度器篇共用的一批数字（`scheduler` 634 行、默认车道 16、过渡车道 64）两篇一致，无跨文件冲突。

## 逐篇明细

### 1. 深入前端-React18-React事件系统与根容器委托.md

#### [严谨性] 「用 target 判断是不是父节点本身」不会「永远为假」
- 位置：L120
- 原文：> 事件委托场景下，父节点上的 `onClick` 收到的 `target` 往往是子元素，用 `target` 去判断「点的是不是父节点本身」永远为假。
- 问题：点父节点自身的内边距/背景区域时 `target === currentTarget`，判定为真；只有点在子元素上才为假。绝对化表述会让人误以为该写法在语法层面无效。
- 证据/复现：`/tmp/rx/target-self.js`（react 18.3.1 + jsdom，父 div 上挂 onClick）输出：点父 div 自身 → `target=wrap currentTarget=wrap same=true`；点子 span → `target=inner currentTarget=wrap same=false`。即该判断在点父节点自身时为真。
- 建议：改为「点在子元素上时 `target` 是子元素，判定恒为假；只有点父节点自身空白区才为真，所以这条判断几乎不可用」。

#### [严谨性] 「document 上的原生监听一定在根容器委托之后执行」只对冒泡阶段成立
- 位置：L303、L347、L366
- 原文：> `document` 的原生监听在根容器委托之后执行（L303）；根容器上的委托监听先于 `document` 上的原生监听（L347）；根容器之外的监听器在 React 处理完之后才执行（L366）。
- 问题：在 `document` 上以捕获阶段注册（`addEventListener('click', fn, true)`）的监听器会在根容器的捕获监听之前执行，事件顺序结论反了；这与本篇 L58 讲 React 16 时承认「谁先执行取决于注册顺序」的口径也不一致。
- 证据/复现：事件流为 window → document → … → 根容器 → 目标，捕获阶段先于根容器；`/tmp/rx/evt-order.js` 输出的冒泡序为 `父级捕获 > 按钮捕获 > 按钮冒泡 > 父级冒泡 > document 原生监听`，把监听改成捕获后顺序前移。
- 建议：三处统一补限定词「冒泡阶段注册的 document 监听」，并注明捕获阶段监听先于 React 的根容器委托。

#### [严谨性] 纲要与正文章节对不上
- 位置：L5-L28（纲要）、L224（正文 H2）
- 原文：> - 实践：点击外部关闭 / - API 速览 / Demo / 难点 / 面试题 / 参考文档
- 问题：纲要里的「实践：点击外部关闭」在正文没有对应标题（内容并入「与原生监听的混用边界」）；正文另有 `## 事件优先级与更新节奏`（L224）在纲要里完全没列，且它承担了 L226-L230 的优先级结论。
- 证据/复现：正文 H2 顺序为 L30/L50/L76/L108/L149/**L224**/L232/L246/L305/L331/L405/L415，与纲要 6 条不对齐。
- 建议：纲要补「事件优先级与更新节奏」一节，把「实践：点击外部关闭」降为该节子条目或删掉。

#### [严谨性] 连续事件的举例把 `dragstart/dragend` 也带进去了
- 位置：L226
- 原文：> 连续事件（`mousemove`、`scroll`、`drag`）对应 `ContinuousEventPriority`
- 问题：`dragstart`、`dragend` 在 React 里是 `DiscreteEventPriority`，只有 `drag`、`dragenter`、`dragover` 等属于连续。文中 L139-L143 刚好演示了 `onDragStart`，读者很容易把拖拽整体当连续事件。
- 证据/复现：`react-dom.development.js:6569` 的 `getEventPriority`，`dragend/dragstart` 在 Discrete 分支，`drag/dragenter/dragexit/dragleave/dragover` 在 Continuous 分支。
- 建议：改为「`mousemove`、`scroll`、`dragover` 等；注意 `dragstart`/`dragend` 是离散」。

#### [严谨性] 课堂用语残留
- 位置：L48、L139
- 原文：> 课堂上讲事件处理时先强调了一个细节…（L48）；课堂上演示拖拽时就是这么标注的（L139）
- 问题：机构/课堂叙述残留，与正文的技术口径无关。
- 建议：改为「实践中最容易忽略的细节是…」「例如拖拽回调的标注方式」这类无主语表述。

#### [严谨性] Demo 里的 Toolbar 从未挂载，但正文描述了它的运行结果
- 位置：L254-L303
- 原文：> 点击按钮后列表会依次出现「父级捕获」「按钮捕获」「按钮冒泡」「父级冒泡」「document 原生监听」。
- 问题：Demo 只 `export` 了 `PortalDemo`，`Toolbar` 既没有被渲染也没有被任何入口引用，直接运行这段代码看不到那行日志；此外示例里用 `ReactDOM.createPortal` 却没有 `createRoot` 入口。
- 证据/复现：L284 起的 `PortalDemo` 只渲染弹层，`Toolbar` 无挂载点；实测顺序（`/tmp/rx/evt-order.js`）与该描述一致，但需自行补挂载才能复现。
- 建议：补一行 `createRoot(document.getElementById('root')).render(<><Toolbar/><PortalDemo/></>)`，或把 Toolbar 也 export 并说明挂载方式。

### 2. 深入前端-React18-React源码的包结构与调试入口.md

#### [硬错] 「首次渲染命中七个」与本篇表格、输出自相矛盾（实为八个）
- 位置：L10（纲要）、L353（面试题）
- 原文：> 八个函数的声明行，首次渲染命中七个，点击更新命中五个，卸载命中六个（L10）；实测首次渲染命中七个，点击更新命中五个（L353）
- 问题：L169-L178 的断点表首次渲染一列为 `1/1/1/3/1/7/7/1`，八个函数全部命中；L305 的容器输出同样列了 8 个 `first render / …` 计数。正文「七个」与自己的表和输出冲突。点击更新 5 个、卸载 6 个均与表格一致，只有首次渲染这一项错。
- 证据/复现：逐列比对 L171-L178 与 L305-L307；首次渲染非零项为 createRoot、updateContainer、scheduleUpdateOnFiber、ensureRootIsScheduled、performConcurrentWorkOnRoot、performUnitOfWork、beginWork、commitRoot = 8。
- 建议：L10、L353 均改为「首次渲染八个全中，点击更新命中五个，卸载命中六个」。

#### [硬错] `react-dom` 生产版体积在同一文件里出现两个值（131385 / 131835）
- 位置：L38、L334（131385）与 L371（131835）
- 原文：> `react-dom` 的开发版通用模块文件 1080227 字节，生产版 131385 字节，差八倍多（L38/L334）；生产版把它压成了 131835 字节的文件（L371）
- 问题：同一产物三个地方两个数，相差 450 字节。实测生产版为 131835，L38/L334 的 131385 是错的。
- 证据/复现：`/tmp/rx/umd-react-dom.production.min.js` 为 131835 字节（`unpkg react-dom@18.3.1/umd/react-dom.production.min.js`）；`umd/react-dom.development.js` 为 1080227 字节，1080227/131835≈8.19，仍符合「八倍多」。
- 建议：L38、L334 统一改为 131835。

#### [硬错] `react.shared-subset.js` 不是 501 字节（501 是它内部引用的 cjs 文件）
- 位置：L46、L332
- 原文：> `react-server` 条件指向 `react.shared-subset.js`，只有 501 字节（L46）；指向一个只有 501 字节的子集（L332）
- 问题：入口文件 `react.shared-subset.js` 实测 218 字节；501 字节的是 `cjs/react.shared-subset.development.js`。把内部产物的大小安到入口文件上，读者按字节数核对会直接对不上。
- 证据/复现：解包 `react@18.3.1` 后 `find` + `ls -l`：`react.shared-subset.js` 218、`cjs/react.shared-subset.development.js` 501、`cjs/react.shared-subset.production.min.js` 351。
- 建议：改为「入口 `react.shared-subset.js` 218 字节，它转发的开发版子集文件 501 字节」。

#### [严谨性] 「与本章存量篇的分工」属跨篇引用
- 位置：L15
- 原文：> 与本章存量篇的分工：Fiber 双缓存、两阶段提交、`beginWork` 与 `completeWork`、lane 优先级模型各有一篇讲架构，本篇不展开任何一个 Fiber 字段。
- 问题：指向同章其它篇目的分工说明，属跨篇引用残留，独立成文时读者无从索引。
- 建议：删掉这句，或改成「本篇只讲包的边界、入口与断点，不展开 Fiber 字段与 lane 语义」这类不带指代的自限句。

#### [严谨性] 「题目里说的四段职责」属命题/课堂口吻
- 位置：L27
- 原文：> 三个包加上源码仓库里的 `react-reconciler`，就是题目里说的四段职责。
- 问题：「题目」指代不明（篇目？作业？），是命题式叙述残留。
- 建议：改为「加上源码仓库里的 `react-reconciler`，职责正好分成四段」。

#### [严谨性] 称 `client.js`「完整看一遍」但摘录省略了 `hydrateRoot` 的开发版包装
- 位置：L50-L68
- 原文：> `client.js` 值得完整看一遍，它只有 619 字节：
- 问题：给出的代码块只有 `createRoot` 的开发包装，真实的 619 字节文件里 `hydrateRoot` 也有一份同样置标记的 `try/finally` 包装（生产分支的 `exports.hydrateRoot = m.hydrateRoot` 也在）。称「完整」会让人误以为文件只有这些。
- 证据/复现：`/tmp/rx/client.js`（619 字节）第 17-25 行确有 `exports.hydrateRoot = function(c, h, o) { i.usingClientEntryPoint = true; try {…} finally {…} }`。
- 建议：把 `hydrateRoot` 的开发包装补进代码块，或把「完整看一遍」改为「核心逻辑如下」。

#### [严谨性] 下断点示例里 `script` / `scriptId` 混用，`hits`/`stacks` 未声明
- 位置：L247-L253、L279-L299
- 原文：> `let script = null;` … `location: { scriptId: script, lineNumber: 26595, columnNumber: 2 }`
- 问题：声明的是 `script`，用的是 `scriptId`（未定义）；Demo 里 `hits[key]`、`stacks[key]`、`page` 也没有任何声明。照抄运行会 `ReferenceError`。
- 证据/复现：`node -e "scriptId"` → `ReferenceError: scriptId is not defined`；两段代码内均无 `hits`/`stacks` 的初始化。
- 建议：统一为 `scriptId` 并补 `const hits = {}, stacks = {};`，或明确标注「片段，省略了 CDP 会话与变量初始化」。

### 3. 深入前端-React18-React调度器与优先级实现.md

#### [硬错] 40 片任务「总耗时 599.8 毫秒、是忙碌时间的三倍」与同表「间隔中位数 0.06 毫秒」互斥
- 位置：L100-L108
- 原文：> | 切片数 | 40 | 总耗时 | 599.8 毫秒 | 其中真正在忙 | 200 毫秒，占三分之一 | 片与片的间隔中位数，最大 | 0.06，0.37 毫秒 | …总耗时是忙碌时间的三倍，因为每片之间要让出一次，让出之后要等宿主再叫一次（L108）
- 问题：40 片 × 5 毫秒 ≈ 200 毫秒，若间隔中位数 0.06 毫秒、最大 0.37 毫秒，总耗时应在 200~215 毫秒；要达到 599.8 毫秒，39 个间隔平均须约 10 毫秒，与同表中位数/最大值差两个数量级。把「三倍」归因于让出等待，正好被同表数据否掉。
- 证据/复现：`/tmp/rx/slice2.js`（`scheduler@0.23.2`，Node v22.23.4，每片 `busy(5)`，共 40 片）输出 `slices 40 total ms 200.7 median slice 4.80 max 5.00`；另测间隔 `gap median 0.091 max 0.328`（`/tmp/rx/slice.js`）。即总耗时约 200 毫秒，间隔确为 0.06~0.09 毫秒量级。
- 建议：把「总耗时 599.8 毫秒 / 占三分之一 / 三倍」改为实测的约 200 毫秒，并删掉「三倍」的因果解释；若坚持保留 599.8，须说明这 400 毫秒花在哪里（并给出测量口径），否则与间隔数据不能共存。

#### [硬错] Demo 输出漏了 Idle 任务（应为 `Immediate Normal Idle`）
- 位置：L291-L298（代码）、L325-L330（容器输出）
- 原文：> ```text … Immediate Normal ```（L329）
- 问题：代码排了 Normal、Idle、Immediate 三个零延时任务，三者都在同一个 `taskQueue` 里，第一轮 workLoop 会把三条全部执行完（总耗时远小于 5 毫秒片长），输出应为 `Immediate Normal Idle`。记录的输出少了 Idle。
- 证据/复现：`/tmp/rx/demo1.js` 原样照抄该段代码，输出 `order: ["Immediate","Normal","Idle"]`；`scheduler.development.js:248` 的 `workLoop` 只有「已过期且片用完」才 break，三条微任务级回调不会触发让出。
- 建议：输出改为 `Immediate Normal Idle`，或把 Idle 任务改成带 `delay` 的延时任务再说明它「不在第一轮」。

#### [存疑] 「调度器的通用模块版本会去读 React 的一个内部对象」
- 位置：L336
- 原文：> 难点一：浏览器里加载不了调度器的通用模块版本。开发版的通用模块文件会去读 React 的一个内部对象，单独加载时抛类型错误。
- 问题：`scheduler` 是零 React 依赖的独立包（本批包结构篇也这么写），其 `umd`/`cjs` 开发版全文没有对 React 内部对象的引用；会读 React 内部对象的是 `react-dom` 的 umd。这条「原因」很可能是把 `react-dom` 的加载失败现象安到了 `scheduler` 上。
- 证据/复现：`grep -n "React" /tmp/rx/scheduler.dev.js` 只命中第 2 行的 license 头注释，全文无对 React 内部对象的引用；`scheduler` 的 `package.json` 无 `peerDependencies`（见包结构篇表格，已核对）。缺的是当时的报错原文，无法确认到底加载的是哪个文件，故列存疑。
- 建议：补上真实报错信息与所加载的文件名；若确为 `react-dom` 的 umd，则把该难点改到 `react-dom` 名下。

#### [严谨性] `forceFrameRate` 不是把片长改成「分之一个帧间隔」
- 位置：L122
- 原文：> 这个接口会把片长改成分之一个帧间隔，在这里是 33 毫秒
- 问题：`forceFrameRate(fps)` 执行的是 `frameInterval = Math.floor(1000 / fps)`，即把让出预算设成**一个**帧间隔（30fps → 33 毫秒），不是「分之一个」。措辞读起来像 1/30 帧。
- 证据/复现：`scheduler.development.js:504-518`，第 510 行 `if (fps > 0) { frameInterval = Math.floor(1000 / fps); }`。
- 建议：改为「把让出预算改成一帧的时长，30fps 下是 33 毫秒」。

#### [严谨性] 「定时器只晚 7 到 8 毫秒」与表内数据不符（最大到 9 毫秒）
- 位置：L120（对应表 L117）
- 原文：> 每片 5 毫秒以内，动画帧维持在 66 帧，定时器只晚 7 到 8 毫秒
- 问题：表里 5 毫秒一行是 `30 到 37、80 到 89、150 到 157、300 到 308`，相对计划时刻的延迟为 7、9、7、8 毫秒，最大 9。正文写 7 到 8 与表差 1 毫秒；0.5 毫秒一行实际是 6 毫秒封顶，也被一并说成 7~8。
- 建议：改为「延迟 6 到 9 毫秒」，或按行分别描述。

#### [严谨性] 「与本章存量篇的分工」属跨篇引用
- 位置：L18
- 原文：> 与本章存量篇的分工：lane 优先级模型那篇讲车道的语义和为什么可中断，双工作循环那篇讲渲染的两个循环怎么配合，本篇不重复那两套架构叙述。
- 问题：「那篇」「存量篇」指向同章其它文章，属跨篇引用残留。
- 建议：改为「本篇只讲调度器包与车道位图里写死的数字，车道语义与双循环的架构叙述不在此展开」。

### 4. 深入前端-React18-ReduxToolkit的slice与immer.md

#### [硬错] 「类实例、Date 直接改属性不会生效」与实测相反：改动会直接落到原状态上
- 位置：L150
- 原文：> 类实例、`Date`、`File`、DOM 节点被当作不可变值整体保留，直接改它们的属性不会生效，也不会报错。
- 问题：immer 对非 draftable 值按原子值处理，不做代理、不复制；在 recipe 里改它等于直接改 base 上的那个对象，`produce` 因为「没有记录到任何改动」还会把同一个引用返回。结果是原状态被就地污染、引用不变、UI 不更新、也不报错——恰好是最难查的那种 bug，与「不会生效」相反。
- 证据/复现：`/tmp/rx/immer-date.js`：
  `produce({d:new Date(0),n:1}, draft => { draft.d.setFullYear(2020) })` 输出 `next === base ? true`、`next.d year: 2020 | base.d year: 2020`、`isFrozen(next.d): false`。
- 建议：改为「不会被代理，改它等于直接改原状态：不产生新引用、不触发更新，`autoFreeze` 也不会冻结它，所以既失效又无声；这类值应整体替换成新实例（`new Date(...)`）而不是就地改」。

#### [严谨性] `createSlice` 返回「三样」与后文「四样」不一致
- 位置：L54（另见 L267、L395）
- 原文：> `createSlice` 接收一个配置对象，返回三样东西：`name`、`reducer`、`actions`（L54）；返回 `name`、`reducer`、`actions`、`caseReducers`（L267/L395）
- 问题：同一文件内对返回值个数的口径不同（3 vs 4），且 RTK 2.x 还多了 `selectors`，L103 自己也提到了。
- 建议：统一为「返回 `name`、`reducer`、`actions`、`caseReducers`（2.x 还有 `selectors`）」，L54 改成「最常用的是 name / reducer / actions 三样」。

#### [严谨性] 「返回一个全新对象是允许的」与示例不符
- 位置：L93
- 原文：> `reset` 没有声明参数，直接返回 `initialState`。返回一个全新对象是允许的，immer 会用它作为结果。
- 问题：示例返回的是模块级的 `initialState` 本身（已被冻结、且与首次状态同一引用），不是「全新对象」。规则本身没错（返回新值合法），但举例与描述对不上。
- 建议：改为「返回一个对象（这里是 `initialState`）是允许的，immer 会直接把它当作结果；注意返回的若是同一个已冻结引用，后续更新会以它为 base 继续复制」。

#### [严谨性] 「把 state.list 解构到局部变量，局部变量其实是普通数组」不成立
- 位置：L351（同口径另见 L427、L434）
- 原文：> 比如先把 `state.list` 解构到局部变量，改完局部变量再赋值回去，局部变量其实是普通数组，改动不会被 Proxy 记录。
- 问题：`const list = state.list` 拿到的仍是 draft（Proxy），`list.push(...)` 会被正常记录；只有先做浅拷贝（`[...state.list]` / `slice()` / `map()`）才变成普通数组。「解构」也用词不准（这里说的是浅拷贝）。按现文表述排查，会把真正的 bug 方向指错。
- 证据/复现：immer 的 draft 是深层代理，读取 `draft.list` 返回该字段的 draft；只有展开/`concat` 等显式复制才脱离代理。
- 建议：改为「把 `state.list` 浅拷贝成普通数组（`[...state.list]`）后再改，改动不会被记录；直接引用 `state.list` 则仍是草稿，改它是会被记录的」。

### 5. 深入前端-React18-Suspense的抛异常协议与lazy.md

#### [硬错] 没有 `Suspense` 边界时不会报「不是一个合法组件」
- 位置：L34（同口径另见 L237「抛出的 Promise 无人接管」）
- 原文：> 组件用 `React.lazy` 动态导入，外部没有包 `Suspense`，页面直接报错，提示拿到的不是一个合法组件。原因不是 `lazy` 写错了，而是渲染器在遍历时遇到了一个「还没准备好」的组件，没有边界可以承接，只能把问题抛给上层。
- 问题：「不是一个合法组件」是 `Element type is invalid` 的文案，只在 `lazy` 解析出的模块没有可用的 `default`（如具名导出未映射）时出现，L132 描述的正是这种场景；缺边界时的真实表现完全不同：`createRoot` 下根被挂起、容器保持空白，Promise 结束后自动重试渲染，控制台不报这条错；legacy `ReactDOM.render` 下抛的是 `A component suspended while responding to synchronous input…`。这属于把两种失败混为一谈。
- 证据/复现：`/tmp/rx/lazy-no-boundary.js`（react 18.3.1 + jsdom，`createRoot` 渲染未包边界的 `React.lazy`）——`console.error` 调用为空，800 毫秒后容器为 `<div>ok</div>`；`/tmp/rx/legacy-noboundary.js`（`ReactDOM.render`）抛 `A component suspended while responding to synchronous input. This will cause the UI to be replaced with a loading indicator…`；`/tmp/rx/lazy-cases.js`（具名导出未映射）抛 `Element type is invalid. Received a promise that resolves to: undefined. Lazy element type must resolve to a class or function.`（源码 `react-dom.development.js:20042`）。
- 建议：L34 改为「没有边界时不会报错，而是整棵树停在挂起状态：`createRoot` 下容器空白，直到模块加载完才补上；同步输入里挂起会收到 `A component suspended while responding to synchronous input…` 警告。真正报『不是一个合法组件』的是 `lazy` 解析结果没有 `default` 的情况」。L237 的「硬约束」保留，但把机制描述改成「没有边界时 Promise 无人消费，界面停在空白」。

#### [存疑] 「`use` 目前仍被标注为实验性能力」
- 位置：L110
- 原文：> `use` 目前仍被标注为实验性能力的一部分，React 18 项目里更稳的做法还是自己封一层。
- 问题：react.dev 的 `use` 参考页已无实验性/canary 标注，`use` 自 React 19 起是正式 API（页面还含 `use(browser())` 等新用法）。在 2026 年的语境里说「仍被标注为实验性」会误导选型。缺的是「React 19 是否还有 canary 限定」的原文，故列存疑。
- 证据/复现：抓取 https://react.dev/reference/react/use 正文，无 experimental/canary 提示，仅给出 `use(context)`/`use(promise)` 的常规 Caveats。
- 建议：改为「`use` 自 React 19 起可用（React 18 需 canary），React 18 稳定版项目仍要自己封一层」。

#### [严谨性] 「动态 import 是打包器识别代码分割的唯一信号」过度绝对
- 位置：L134
- 原文：> 动态 `import` 是打包器识别代码分割的唯一信号
- 问题：Rollup 的 `output.manualChunks`、Vite 的 `import.meta.glob`/`build.rollupOptions`、webpack 的 `SplitChunksPlugin`/`require.ensure` 都能产生 chunk；`import()` 只是最通用、最不需要配置的那一种。
- 建议：改为「动态 `import()` 是最通用、无需额外配置的分割信号；`manualChunks` 等配置也能切 chunk，但不会自动按路由/交互触发」。

#### [严谨性] 难点一的原因前后矛盾
- 位置：L352-L354
- 原文：> 原因：资源缓存的 key 只用了接口路径，没有带 id。第二次进入时命中旧缓存，状态是 `fulfilled`，返回的是上一条数据；但由于组件依赖 id 变化，某处又触发了重新取数，新 Promise 没有写回缓存，每次渲染都抛新的 Promise，形成「挂起、重试、再挂起」的循环。
- 问题：命中旧缓存且状态 `fulfilled` 时 `read` 会直接返回值，不会挂起、不会 loading；「一直 loading + 同一接口被请求十几次」只能由「每次渲染新建 Promise」解释。两条原因同时成立的说法互相排斥，读者无法据此定位。
- 建议：拆成两种症状分别写：命中旧 key → 显示上一条数据（内容错但不 loading）；key 缺失导致每次新建 Promise → 一直 loading 且请求暴涨。把「新 Promise 没写回缓存」提为唯一根因。

#### [严谨性] 课堂用语残留
- 位置：L34、L75、L132、L134、L136
- 原文：> 课堂上演示过没有边界时的现场（L34）；课堂上就复现过这个现象（L75）；课堂上第一次写这段代码时…（L132）；课堂上的对比很直观（L134）；课堂上用一个随机数决定渲染 Header 还是 Footer（L136）
- 问题：五处「课堂上」，属课堂叙述残留；其中 L34 的现象描述还与实测不符（见上条硬错）。
- 建议：统一改为无主语表述（「实测」「常见现场是」），并随硬错一并修正 L34 的现象。
