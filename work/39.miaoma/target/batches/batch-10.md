# Batch 10 第一遍检查报告
> 审核范围：04-React18架构，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总

| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-React18-useEffect的依赖数组与清理时机.md | 2 | 0 | 3 | 需修：L167 对 passive 的两处表述（「绘制后执行」绝对化、「读布局拿到旧值」）与本文 L260、同批第 2 篇 L35 相反；清理时机与竞态部分站得住 |
| 深入前端-React18-useLayoutEffect与useEffect时序差.md | 0 | 2 | 1 | 时序主线准确；两处存疑（`typeof document` 优于 `typeof window` 缺实例、宽度为 0 的成因），一处机制表述不准 |
| 深入前端-React18-useLayoutEffect的SSR警告与同构降级.md | 1 | 0 | 3 | 需修：Demo 的 `require('./isomorphic.cjs')` 与给出的 `isomorphic.ts` 对不上，按原文无法复现宣称的 stdout；七组实测矩阵已复现一致 |
| 深入前端-React18-useMemo与useCallback的收益判据.md | 1 | 0 | 2 | 需修：难点三「现状」与「原因」互斥（删除会改长度→会重算，界面应该更新） |
| 深入前端-React18-useReducer把状态机塞进组件.md | 0 | 0 | 5 | 技术结论正确（StrictMode 双调 reducer 已复现）；课堂残留 4 处 + 4 处表述问题 |

复现环境：Node v22.23.4；`/tmp/react-verify`（react@18.2.0、react-dom@18.2.0、jsdom），脚本 `direct.cjs`（SSR 警告计数）、`iso-test.cjs`（document 注入时机 × 分支锁定）、`server-check.cjs`（第 3 篇 Demo 可运行性）、`reducer-strict.cjs`（StrictMode 下 reducer 调用次数）；`/tmp/ts-check`（typescript 5 + @types/react 18）对第 1、2、4、5 篇的 Demo 做 `--strict` 类型检查，全部通过。官方口径以 react.dev 的 `useEffect` / `useLayoutEffect` 文档 Caveats 原文为准（2026-12-09 抓取）。

跨文件共性核查：本批 5 篇均无 `1048560` 魔数、无文末「相关度 xx% / 是否需要继续」评分模板行、均为单 H1、代码围栏全部闭合且均带语言标注（共 43 对，奇偶对齐，无裸 ```）。「课堂」残留集中在第 1 篇（L27/L49/L98/L177）、第 4 篇（L39/L63）、第 5 篇（L26/L35/L68/L80），第 2 篇无残留。跨篇指代仅第 3 篇 L5 一处（「React18 章节的既有篇目」）。`typeof document` 优于 `typeof window` 的说法在第 1 篇 L187、第 2 篇 L169、第 3 篇 L230 三处重复，属同源未证实结论，建议统一处理。数字类无跨篇冲突；篇内冲突见第 1 篇 L167↔L260、第 4 篇 L238↔L240。抽查外链 22 条，仅第 3 篇 L262 的 `react.dev/link/uselayouteffect-ssr` 为 404，其余 200（MDN 中文页一条为 301 语言重定向，属正常）。

## 逐篇明细

### 1. 深入前端-React18-useEffect的依赖数组与清理时机.md

#### [硬错] 「`useEffect` 在绘制之后异步执行」写成恒定语义，与官方 caveat 及同批第 2 篇相反
- 位置：L167、L193（表格行）
- 原文：> `useLayoutEffect` 在 DOM 变更后、浏览器绘制前同步执行，`useEffect` 在绘制之后异步执行。（L167） > 返回清理函数，绘制后异步执行（L193）
- 问题：官方文档的措辞是「非交互触发的 effect 一般（generally）让浏览器先绘制」，而由交互触发的 effect 可能被提前到绘制前执行。本文把「绘制之后」当恒定语义写进正文和 API 表，同批第 2 篇 L35 却写「也可能被 React 提前到绘制前」，两篇口径冲突，读者会以为被动 effect 一定晚于绘制。
- 证据/复现：react.dev `useEffect` Caveats 原文 —— "If your Effect is caused by an interaction (like a click), React may run your Effect before the browser paints the updated screen."（另见 reactwg/react-18#128）
- 建议：改为「通常在绘制后异步执行；由交互触发的更新可能在绘制前同步 flush」，L193 表格同步加限定词。

#### [硬错] 「读布局可能拿到旧值」与本文 L260 自相矛盾，技术上也不成立
- 位置：L167（对照 L260）
- 原文：> 后者不阻塞，但读布局可能拿到旧值或引发闪烁。
- 问题：L260 自己写「两个日志都能读到高度」，第 2 篇 L96 也写「两者拿到的尺寸通常一样，因为 DOM 在 mutation 阶段就写完了」。passive 阶段读 `offsetHeight` / `getBoundingClientRect` 会触发一次强制同步布局再返回当前值，不存在「旧值」；真正的代价是已经画过一帧、改样式会造成可见跳动（以及多一次重排）。
- 证据/复现：L260 与第 2 篇 L96 的原文互证；几何属性读取触发 sync layout 属浏览器既有行为，本条未做浏览器级复现（jsdom 无布局引擎），若坚持「旧值」需给出可复现用例。
- 建议：删掉「拿到旧值」，只保留「已绘制过一帧，写样式会看到跳动」，与 L260 一致。

#### [严谨性] 「服务端渲染环境没有 `useLayoutEffect`」表述不准确
- 位置：L177
- 原文：> 服务端渲染环境没有 `useLayoutEffect`，调用会给出警告。
- 问题：Hook 一直存在（可正常 import、调用不抛错），只是服务端不执行且在开发环境打警告。写成「没有」容易让人以为要条件导入或 import 会失败。
- 证据/复现：`/tmp/react-verify/direct.cjs`：`renderToString` 下调用 `useLayoutEffect` 打印 `Warning: useLayoutEffect does nothing on the server...`，渲染不中断，返回 `<span>direct</span>`。
- 建议：改为「服务端不执行 `useLayoutEffect`，开发环境会警告其结果无法编码进 HTML」。

#### [严谨性] 「对象、数组、函数每次渲染都重新创建」过度概括
- 位置：L130
- 原文：> 对象、数组、函数在每次渲染时都会重新创建，引用永远不同。
- 问题：只有写在组件体内就地创建的字面量与箭头函数如此；来自 props、state、模块顶层常量、`useRef().current` 的引用不会因渲染而改变。本段随后给出的 `useMemo`/`useCallback` 解法本身就说明「新引用」不是必然。
- 建议：限定为「在组件体内就地创建的对象、数组、函数」，并补一句「props/state 传入的引用不会因渲染变化」。

#### [严谨性] 课堂用语残留（4 处）
- 位置：L27、L49、L98、L177
- 原文：> 课堂里对 `useEffect` 的定位只有一句话（L27） > 课堂演示的那个例子更直观（L49） > 第三种是课堂上演示过的现象（L98） > 课堂里提到的解法是封装一个同构 hook（L177）
- 问题：对外发布文的授课语残留，且「课堂演示」不带可复现条件。
- 建议：分别改为「最常见的定位是」「最直观的例子是」「开发环境里能观察到」「工程上常见的解法是」。

### 2. 深入前端-React18-useLayoutEffect与useEffect时序差.md

#### [存疑] 「`typeof document` 比 `typeof window` 更可靠」缺可核验依据
- 位置：L169（代码 L174-L176；同口径另见第 1 篇 L187、第 3 篇 L230）
- 原文：> 工程上的标准做法是封一个同构 Hook：浏览器环境用 `useLayoutEffect`，其他环境退回 `useEffect`。判断条件通常是 `typeof document !== 'undefined'`，而不是 `typeof window`，因为在一些边缘环境里 `window` 存在但 `document` 不存在。
- 问题：找不到「有 `window` 无 `document`」的运行时实例——浏览器里两者同生共存，Node 与 Worker 里两者同缺，jsdom 两者都有；按 DOM 规范有 window 就挂 document。同时「标准做法」偏强：react.dev 的 `useLayoutEffect` 排查小节给的四条出路是「换 `useEffect`」「`use(browser())`」「标记 client-only」「hydration 后再渲染」，并未推荐模块级 `typeof document` 别名。三篇同口径重复会放大这条无据结论。
- 缺什么：一个能复现「`window` 存在、`document` 不存在」的环境（运行时+版本+启动参数）；否则应把理由换成可论证的「判断对象与回调实际访问的 API 对齐」。
- 建议：删掉「边缘环境」论证与「通常/标准做法」，改为「回调访问的是 `document`，所以用 `typeof document` 判断更贴合它要用的 API」。

#### [存疑] 「首帧还没完成布局计算」解释宽度为 0，与「读尺寸会强制布局」矛盾
- 位置：L282（引子 L3）
- 原文：> 但容器本身在一个刚插入的 flex 布局中，首帧还没完成布局计算的情况确实存在；更常见的原因是容器被父级的 `display: none` 隐藏，任何时刻测量都是 0。（L282） > 读取 DOM 尺寸拿到零（L3）
- 问题：passive 阶段已在绘制之后，布局必然算过；即便样式脏了，读 `offsetWidth` 也会先同步布局再返回值，读不到 0。会得到 0 的是 `display:none`、ref 为空/未挂载、iframe 未布局。本文 L96 也写「两者拿到的尺寸通常一样」，L3 却把「拿到零」列为时序差造成的现象。
- 缺什么：一个「`useEffect` 里读到 0、换 `useLayoutEffect` 就正常」的可复现用例（jsdom 无布局，本条无法脚本复现）。
- 建议：删掉「首帧未完成布局计算」半句，把 0 的成因统一归到隐藏/未挂载，并说明它与 Hook 选型无关；L3 的引子同步收窄。

#### [严谨性] 「让这次渲染无法被标记为可中断」机制解释不准确
- 位置：L196
- 原文：> 它还会让 React 无法把这次渲染标记为可中断，因为 layout 阶段必须同步走完。
- 问题：commit（含 layout 阶段）本就同步、不可中断，与是否使用 `useLayoutEffect` 无关；「并发收益打折」的机理应落在「把工作挤进关键路径」。官方口径是「`useLayoutEffect` 内的代码及其调度的状态更新会阻塞浏览器重绘」，不是「改变渲染的可中断标记」。
- 证据/复现：react.dev `useLayoutEffect` Caveats —— "The code inside `useLayoutEffect` and all state updates scheduled from it block the browser from repainting the screen."
- 建议：改为「layout 回调与其 setState 会阻塞重绘，把本可后台做的事搬到关键路径上，并发收益因此打折」。

### 3. 深入前端-React18-useLayoutEffect的SSR警告与同构降级.md

（第 3 节的七组实测已用 react@18.2.0 + react-dom@18.2.0 复现：direct 一次/两次 = 1/2 条警告且 branch=layout；iso 无 document = 0 条、passive；加载前挂 document = 1 条、layout；加载后挂 = 0 条、passive；HTML 四组均为纯文本，与表格逐项一致。）

#### [硬错] Demo 的 `require('./isomorphic.cjs')` 与给出的 `isomorphic.ts` 不是同一文件，按原文跑不起来
- 位置：L173（对照 L151-L156、L182）
- 原文：> `const { useIsomorphicEffect } = require('./isomorphic.cjs')`（L173） > 在纯 Node 环境运行这段脚本，标准输出是 `<span>ok</span>`，标准错误为空。（L182）
- 问题：Demo 清单只给了 `isomorphic.ts`（ESM：`import`/`export`）与 `use-title.tsx`，没有 `isomorphic.cjs`。照抄执行有两处阻断：① `./isomorphic.cjs` 不存在；② 即便改名，`.ts` 里的 `export` 语法不能被 CJS `require` 加载。因此 L182 断言的精确 stdout/stderr 无法按原文得到。
- 证据/复现：`/tmp/react-verify/server-check.cjs`（react 18.2.0）→ `Error: Cannot find module './isomorphic.cjs'`；把同样内容存成 `.cjs` 后 `require` 仍因 ESM 语法失败。
- 建议：三份文件统一模块格式（都用 `.cjs` 手写 CommonJS，或全 ESM + `node --input-type=module`），或补一句「先 `tsc isomorphic.ts` 产出 `isomorphic.cjs` 再运行」。

#### [严谨性] 跨篇引用残留：「React18 章节的既有篇目」
- 位置：L5
- 原文：> 不重讲一次提交里 layout 阶段与 passive 阶段的时序差，那部分属于 React18 章节的既有篇目。
- 问题：单篇发布后读者不掌握「章节」「既有篇目」的指代，属系列内部话术；本批唯一的跨篇指代。
- 建议：改为「本文不展开 layout 与 passive 的时序（另篇详述）」，或直接写出对应文章标题。

#### [严谨性] 参考链接 `react.dev/link/uselayouteffect-ssr` 返回 404
- 位置：L262
- 原文：> - https://react.dev/link/uselayouteffect-ssr
- 问题：该短链已失效；同篇其余 6 条外链（含 `legacy.reactjs.org/...#uselayouteffect`、`react.dev/reference/react-dom/server/renderToString`、`.../client/hydrateRoot`）均 200。
- 证据/复现：HTTPS GET 该 URL → 404（2026-12-09）。
- 建议：替换为 `https://react.dev/reference/react/useLayoutEffect#im-getting-an-error-uselayouteffect-does-nothing-on-the-server`。

#### [严谨性] 「仓库真实实现 / 十行左右」来源不可核验，行数与展示代码不符
- 位置：L18、L71、L240
- 原文：> hooks 包里有一个十行左右的小文件，实现只有一条赋值（L18） > iso | 模块顶层按 `document` 选 Hook | 复刻仓库同构实现（L71） > 真实实现是导出了模块级常量 `useIsomorphicEffect`（L240）
- 问题：全文以「仓库」「hooks 包」指代某个具体库，却没有库名、版本与文件路径，读者无法核对「十行左右」；正文展示的实现只有 4 行（import、注释、export）。唯一线索是 L30 的导入路径 `../use-isomorphic-effect/use-isomorphic-effect`。
- 建议：点名库与版本（`包名@版本 packages/.../xxx.ts`）；或把「十行左右」改成「只有一行三元赋值」，删去不可核验的行数口径。

### 4. 深入前端-React18-useMemo与useCallback的收益判据.md

#### [硬错] 难点三「现状」与「原因」互斥：按原因叙述，删一项时界面应当更新
- 位置：L238、L240
- 原文：> **现状**：列表删除一项后界面不变，刷新页面才恢复，本地偶发，线上稳定复现。（L238） > **原因**：……依赖写的是长度而不是数组本身。删除一项后长度变化确实触发了重算，但另有一处删除后长度不变的操作（替换一项），依赖未变，缓存返回旧数组。（L240）
- 问题：依赖是 `[list.length]`，删除必然改变长度→命中重算→界面更新，这与「删除后界面不变」直接冲突；真正命不中的是「同长度不同内容」的替换，而 L242 的修法与单元测试（覆盖「同长度不同内容」）针对的也正是替换。另外「删除后长度不变的操作（替换一项）」一句自相矛盾：替换不是删除，删除不可能不改长度。
- 证据/复现：`useMemo(fn, [list.length])` 同长度替换时 `Object.is` 相等→返回旧数组（逻辑推演，3 行用例即可复现）。
- 建议：现状改为「把某一项替换成另一项（或整表刷新但条数不变）后界面不变」；原因句改为「长度没变，`[list.length]` 认为依赖未变，返回旧数组」；删掉「删除后长度不变」这类桥接句。

#### [严谨性] 「依赖为空 = 永久复用」与本文「语义不保证」口径不一
- 位置：L262（对照 L137、L313）
- 原文：> 答：都是首次计算后永久复用，等价于模块级常量，此时应直接把值提到组件外。
- 问题：L137/L313 已明确 `useMemo` 不是语义保证、运行时「通常」只算一次；L262 用断言式「永久复用」作答，前后口径不一，容易被读成「空依赖可当单例契约」。
- 建议：改为「运行时通常只算一次，但语义上不保证；确实要常量就提到组件外」。

#### [严谨性] 课堂用语残留（2 处）
- 位置：L39、L63
- 原文：> 课堂上讲这两个 API 时，先给了一个计算二倍的例子（L39） > 课堂上的例子把「耗时计算」当作前提来讲（L63）
- 问题：授课语残留。
- 建议：改为「最常见的入门例子是」「不少教程把「耗时计算」当默认前提」。

### 5. 深入前端-React18-useReducer把状态机塞进组件.md

#### [严谨性] 课堂用语残留（4 处，含口语化转述）
- 位置：L26、L35、L68、L80
- 原文：> 课堂上讲 `useReducer` 时先给了一个反面例子（L26） > 课堂上的原话是这种展开写法「非常矬」（L35） > 课堂里强调过一点（L68） > 课堂演示的最小 action 只带 `type`（L80）
- 问题：授课语残留；L35「非常矬」是口语转述，发布文里读起来像内部梗，也没有说话人。
- 建议：改为「常见的反面写法是……」「这种展开写法的问题不在代码丑，而在于……」「这里要强调一点」「最小的 action 只带 `type`」。

#### [严谨性] 「所有下游比对全部失效、只能大面积重渲染」过度概括
- 位置：L33
- 原文：> 第一，每次更新都产生新对象，所有依赖该对象引用的下游比对全部失效，React 无法复用原有结构，只能大面积重渲染。
- 问题：只影响把该对象整体作为 prop/dep 传下去的下游（`memo` 浅比较、依赖数组、Context value）；组件内部读 `state.count` 的渲染不受影响。Fiber 复用与对象引用无关，说「无法复用原有结构」不成立。
- 建议：限定为「把整个对象传下去的下游会因引用变化重新渲染」，删掉「无法复用原有结构」。

#### [严谨性] 「不能调用 `console` 之外的 IO」表述残缺，且与「不能有副作用」自相矛盾
- 位置：L73
- 原文：> 不能有副作用，不能发请求、不能写 `localStorage`、不能调用 `console` 之外的 IO。
- 问题：句意滑向「除 console 外禁止 IO」，等于允许 `console.log`；而打日志恰是最典型的副作用，严格模式双调用会让日志翻倍（本文 L279 自己也说上报要挪出 reducer）。原句应是「不能调用 `console`，也不能做其他 IO」。
- 建议：改为「不能发请求、不能写 `localStorage`、不能打日志或做其他 IO」；如需保留调试例外，写明仅开发期临时使用。

#### [严谨性] Demo 自称「加载、成功、失败、重试四态」，与 `State` 联合类型不符
- 位置：L200（对照 L205-L209）
- 原文：> 一个带重试的请求状态机，把加载、成功、失败、重试四态收进 reducer。
- 问题：`State` 的四个成员是 `idle` / `loading` / `success` / `error`；`retry` 在 `Action` 里，是意图不是状态。把事件当状态讲，正是本文反对的「状态与迁移混淆」。
- 建议：改为「idle、loading、success、error 四态 + fetch/success/error/retry 四个意图」。

#### [严谨性] 「事件回调里读当前值，`useReducer` 读不到」不准确
- 位置：L184
- 原文：> 需要频繁在事件回调里读当前值做计算，`useReducer` 读不到，还得额外维护 ref。
- 问题：同步事件回调里 `state` 就在闭包中，读得到；真正读不到的是「dispatch 之后、下一次渲染前的新值」以及定时器/异步回调里的最新值——这两种情况 `useState` 同样要靠 ref。原句把 `useState` 写成有明显优势，与事实不符。
- 建议：改为「需要在 dispatch 之后立刻取到最新值，或在不重渲染的回调里读最新状态时，两种写法都要额外维护 ref」。
