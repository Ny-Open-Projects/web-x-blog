# Batch 12 第一遍检查报告
> 审核范围：04-React18架构，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-React18-单向数据流与手写Redux的实现.md | 3 | 0 | 5 | 中间件顺序论断与 API 示例两处必改 |
| 深入前端-React18-双工作循环与Fiber架构的调度原理.md | 3 | 0 | 3 | Demo 卡死，源码标注不可核对 |
| 深入前端-React18-受控与非受控组件的控制权归属.md | 1 | 1 | 3 | Demo 的 FormData 演示与文字不符 |
| 深入前端-React18-变体映射表与类名合成.md | 3 | 0 | 3 | 三处口径自相矛盾（算术/标题/贯通） |
| 深入前端-React18-复合组件的受控与非受控双入口.md | 1 | 0 | 3 | setOpen 缺 disabled 拦截，与实测结论矛盾 |

## 逐篇明细

### 1. 深入前端-React18-单向数据流与手写Redux的实现.md

#### [硬错] API 速览的 `createStore(reducer, applyMiddleware(...))` 在本文实现里跑不通
- 位置：L322（对照 L110-L114 的实现、L439 的 Demo）
- 原文：> `const store = createStore(reducer, applyMiddleware(thunk, logger))`
- 问题：本文手写 `createStore(reducer, preloadedState, enhancer)` 只认第三参为 enhancer。双参写法会把 `applyMiddleware` 返回的函数当成 `preloadedState`，中间件链完全不生效，初始状态直接变成这个函数。
- 证据/复现：node 复现（`/tmp/check1.js`），按 L110 的实现跑 L322 的写法：
  ```
  创建成功，state = undefined
  dispatch INC 后 state = createStore => (reducer, preloaded) => {...}1
  （期望 1，且应打印 logger —— 实际 [logger] 一行都没有）
  ```
  同文件 Demo L439 用的是 `createStore(rootReducer, undefined, applyMiddleware(thunk, logger))`，前后两种签名口径不一致。
- 建议：示例改为三参写法；若要讲双参简写，需说明「真实 Redux 支持 `createStore(reducer, enhancer)`，本文精简版不支持」。
- 等级：硬错

#### [硬错] 「日志放 thunk 之前才能记到后续 action」因果错，且与本篇 Demo 顺序相反
- 位置：L537（对照 L439、L210-L218）
- 原文：> `compose` 从右到左组合，写在数组前面的中间件处在最外层、最先收到 action。日志放 thunk 之前，才能记到 thunk 后续派发的每个 action。顺序写反不会报错，只会静默丢日志。
- 问题：thunk 内部是通过注入的 `dispatch`（即整条链）再派发，所以 logger 无论在外层还是内层都会记录到这些 action；「写反就静默丢日志」不成立。更严重的是 Demo 用的是 `applyMiddleware(thunk, logger)`，即 thunk 在最外层、logger 在内层，恰好是 L537 主张的反面。
- 证据/复现：node 复现（`/tmp/check2.js`）：
  ```
  applyMiddleware(thunk, logger)  ->  [logger] saw INC   final state = 1
  applyMiddleware(logger, thunk)  ->  [logger] saw <function> ; [logger] saw INC ; final state = 1
  ```
  两种顺序都记到了 thunk 之后派发的 INC，第二种只多记一条函数 action，不存在「丢日志」。
- 建议：改为「logger 放数组最后（最内层）只记录普通 action；放最外层会额外记录 thunk 函数本身。两种顺序都不会漏掉 thunk 之后再派发的 action」。
- 等级：硬错

#### [硬错] 「素材列出八个优化方向」实际只列 7 项
- 位置：L271（对照 L271-L275 的三类归纳）
- 原文：> 素材列出八个优化方向：`"React.memo 包裹、组件拆分、React Context 优化、Redux 批量更新、避免过深组件嵌套、合适的状态管理、细粒度更新"`
- 问题：引号内只有 7 项，「八个」与枚举不符；后文归纳成三类时也未补上第 8 项。
- 证据/复现：按 `、` 切分，长度 = 7（`/tmp/check1.js` 输出 `A1 列出的优化方向数 = 7`）。
- 建议：改为「七个」，或补一项（如「减少状态层级」）并注明。
- 等级：硬错

#### [严谨性] 课程素材残留 12 处
- 位置：L28、L32、L37、L42、L79、L93、L105、L171、L222、L232、L251、L271
- 原文：> 课程素材把 Redux 的核心概念归纳为四组… / 素材原话：`"Redux 最主要的几个概念就是单一状态树…"` / 素材提到 immer…「跟 Vue 3 的状态管理挺类似的」
- 问题：正文以「素材/课程素材/素材原话」作为论据来源，并夹带口播原话，脱离课程语境后读者无从对应，也把可证伪的技术结论降级成「转述」。
- 证据/复现：`grep -nE '素材'` 命中 12 行。
- 建议：全部改写为中性事实陈述（如「Redux 的四个核心概念是…」「社区常用说法是…」），删除引号内的口播原话。
- 等级：严谨性

#### [严谨性] 文末模板评分行残留
- 位置：L642
- 原文：> 相关度：100%。是否需要继续：否。代码是否可运行：是。
- 问题：生产稿残留评分模板行；且「代码是否可运行：是」与本篇 L322 的片段实际不可运行矛盾。
- 证据/复现：`grep -n '相关度'` 命中 1 行；L322 见上文硬错。
- 建议：删除该行。
- 等级：严谨性

#### [严谨性] immer 与 Vue 3 被说成「同源 / 底层机制一致」
- 位置：L267（并见 L251 的转述）
- 原文：> 这与 Vue 3 的响应式原理同源，都用 Proxy 拦截属性访问与修改，实现依赖追踪。…底层机制一致。
- 问题：immer 的 Proxy 做的是草稿写入追踪与结构共享，不做依赖收集；Vue 3 的 Proxy 才是依赖追踪（track/trigger）。「实现依赖追踪」「底层机制一致」把两个目的不同的机制并成一套。
- 证据/复现：immer 的 draft 只在 `produce` 事务内记录修改路径（同文 L567、L581 自己也这么写），全篇没有任何「读取即收集依赖」的机制描述，与其结论相互矛盾。
- 建议：改为「两者都用 Proxy 拦截读写，但目的不同：immer 记录写入路径生成结构共享的新对象，Vue 3 记录读写依赖触发更新」。
- 等级：严谨性

#### [严谨性] 对比表把 Redux 的更新粒度定成「粗粒度（整树通知）」
- 位置：L226（对照 L563）
- 原文：> | Redux | 单一状态树 + 纯 reducer | 集中式大树 | 粗粒度（整树通知） |
- 问题：store 层对订阅者确实是整树通知，但组件层用 `react-redux` 的 `useSelector` + `shallowEqual` 同样是细粒度订阅；表格把「细粒度（selector 订阅）」整列让给 Zustand，与 L563「selector 缩小谁会被通知」的通用描述不一致，容易让读者以为 Redux 只能整树重渲染。
- 证据/复现：同文 L563 未把 selector 限定在 Zustand；L232 也只说「Redux 老版本性能差」。
- 建议：更新粒度列改为「store 层整树通知；组件层可 `useSelector` 细粒度选择」。
- 等级：严谨性

#### [严谨性] 广度声称覆盖 MobX，正文从未涉及
- 位置：L482
- 原文：> 覆盖 Redux、Zustand、Jotai、Recoil、MobX 等多种状态管理方案
- 问题：全文没有任何 MobX 内容，Recoil 只作为 Jotai 的类比出现，属夸大覆盖面。
- 证据/复现：`grep -nE 'MobX|Recoil'` 仅命中 L222、L228（Recoil 类比）与 L482 本身。
- 建议：删掉 MobX，改成「以 Redux / Zustand / Jotai 为主，Recoil 作为原子状态类比」。
- 等级：严谨性

### 2. 深入前端-React18-双工作循环与Fiber架构的调度原理.md

#### [硬错] Demo 的 `shouldYield` 在循环入口永久为真，示例卡死、永远不提交
- 位置：L364-L411（`shouldYield` L367-L369、循环 L395-L411）
- 原文：> `function shouldYield() { return unitsProcessed > 0 && unitsProcessed % YIELD_EVERY === 0 }` / `while (workInProgress !== null && !shouldYield()) { ... }`
- 问题：处理到第 3 个单元后 `unitsProcessed = 3`，之后每次进入 `workLoopConcurrent`，`while` 的条件先判 `shouldYield() === true`，一个单元都不执行就再次 `setTimeout` 自己——形成永久重调度，`commitRoot` 永远打印不出来，与 L424「全部节点处理完后打印 commitRoot」矛盾。
- 证据/复现：node 复现（`/tmp/check3.js`，用假 setTimeout 抽取调度帧）：
  ```
  === 第一次调用 ===  让出，已处理 3
  === 第 2 次调度 ===  未完成 -> 重新调度 (unitsProcessed=3)
  ...（第 3~6 次完全相同）
  5 次调度后仍在待调度队列：1 | unitsProcessed = 3 | 是否打印过 commitRoot：false
  ```
  示例树共 8 个节点，只走了 3 个。
- 建议：把让出判定改成「距上次让出之后又处理了 N 个」，例如 `let lastYieldAt = 0; const shouldYield = () => unitsProcessed - lastYieldAt >= YIELD_EVERY`，让出时 `lastYieldAt = unitsProcessed`；并在循环条件里只用该判定。
- 等级：硬错

#### [硬错] Lane 位掩码取值与标注的源码文件不符
- 位置：L215-L223
- 原文：> `// react-reconciler/src/ReactFiberLane.new.js（精简）` / `SyncLane = 0b0001` / `InputContinuousLane = 0b0010` / `DefaultLane = 0b0100` / `TransitionLane = 0b1000`
- 问题：这不是「精简」而是改写。React 18.2.0 的真实取值为 `InputContinuousLane = 0b100`（4）、`DefaultLane = 0b10000`（16）、`TransitionLane1 = 0b1000000`（64），且源码中不存在名为 `TransitionLane` 的导出常量（是 `TransitionLane1..16` 与 `TransitionLanes` 掩码）。另 L215「32 位整数」与源码 `TotalLanes = 31` 也有口径差。
- 证据/复现：抓取 v18.2.0 `packages/react-reconciler/src/ReactFiberLane.new.js` 原文：
  ```
  export const TotalLanes = 31;
  export const SyncLane: Lane = /* */ 0b0000000000000000000000000000001;
  export const InputContinuousLane: Lane = /* */ 0b0000000000000000000000000000100;
  export const DefaultLane: Lane = /* */ 0b0000000000000000000000000010000;
  const TransitionLane1: Lane = /* */ 0b0000000000000000000000001000000;
  ```
  （相对优先级顺序仍对，所以属「数值不可核对」而非「模型错」，但 L3 承诺「所有技术判断均可对照 React 18 源码验证」，此处对照必失败。）
- 建议：换成真实取值并注明跳过了 Hydration 专用 lane；或删掉源码路径，明确写「教学用简化编号，非源码取值」。
- 等级：硬错

#### [硬错] 源码目录树里的 `ReactFiber.beginWork.new.js` 不存在
- 位置：L46（同块 L45、L47 可对照）
- 原文：> `├── ReactFiber.beginWork.new.js # 递阶段`
- 问题：真实文件名是 `ReactFiberBeginWork.new.js`（`Fiber` 与 `begin` 之间没有点）。同一棵树里 `ReactFiberWorkLoop.new.js`、`ReactFiberCompleteWork.new.js` 都是正确命名，只有这一条多了一个点，读者按路径去仓库找不到文件。
- 证据/复现：v18.2.0 `packages/react-reconciler/src/ReactFiberBeginWork.new.js` 可正常读取（首行为版权注释）；`ReactFiber.beginWork.new.js` 不存在。
- 建议：改为 `ReactFiberBeginWork.new.js`。
- 等级：硬错

#### [严谨性] 课程素材残留 9 处，含「口播转写」标注
- 位置：L28、L37、L54、L58、L76、L105、L137、L187、L211
- 原文：> 素材中把它们称为「最核心的四个包」 / 素材反复强调这条链路：`"从 JSX 先转成 JS Runtime…"` / 素材提到 `"为什么会从 expiration Time 时间切片机制…"`（口播转写作 `Lens`）
- 问题：以「素材/口播转写」为论据；L54 还夹了「这是真实源码 conventions」这种中英混用病句，读起来像课堂笔记而非技术文章。
- 证据/复现：`grep -nE '素材|口播'` 命中 9 行。
- 建议：改为中性陈述；L54 改为「这是 React 18 源码里的真实命名约定（`.new.js` 后缀确实存在）」。
- 等级：严谨性

#### [严谨性] 文末模板评分行残留
- 位置：L611
- 原文：> 相关度：100%。是否需要继续：否。代码是否可运行：是。
- 问题：评分模板行；且「代码可运行：是」与本篇 Demo 卡死（上文硬错）矛盾。
- 证据/复现：`grep -n '相关度'` 命中 1 行。
- 建议：删除该行。
- 等级：严谨性

#### [严谨性] API 速览示例不可直接运行（JSX 标成 javascript、缺定义）
- 位置：L262-L266、L290-L303
- 原文：> ```` ```javascript ```` 内写 `root.render(<App />)`；L302 使用 `<Spinner />`、`computeHugeResults(...)`，`useState` 未导入
- 问题：JSX 放进 `javascript` 围栏无法被解析；`Spinner`、`computeHugeResults`、`App` 均未定义，`useState` 未导入，示例不自足。
- 证据/复现：L262 围栏语言标注为 `javascript`，块内 L265 含 JSX 表达式。
- 建议：围栏改 `jsx`，补 `import { useState } from 'react'` 与 `Spinner`/`computeHugeResults` 的最小定义或加「省略」注释。
- 等级：严谨性

### 3. 深入前端-React18-受控与非受控组件的控制权归属.md

#### [硬错] Demo 的「备注字段用 FormData 读取」不成立，提交读到的是受控字段的值
- 位置：L346-L350、L357（对照 L324 的 Field 渲染、L337 的读取）
- 原文：> `<Field label="备注" defaultValue="默认备注" />` / `<input type="hidden" name="remark" value={city} readOnly />` / 「表单里的备注字段是非受控，提交时通过 `FormData` 读取。」
- 问题：`Field` 渲染的原生 input 没有 `name`（L324），`FormData` 收不到它；页面里唯一 `name="remark"` 的是那个 hidden input，`value={city}`。所以 `data.get('remark')` 恒等于受控字段 `city`，备注框输入什么都不会被提交，L357 描述的演示效果并不存在。
- 证据/复现：`grep -n 'name='` 全篇仅命中 L348 一处；L324 为 `<input value={current} onChange={handleChange} />`。静态可判定：备注值 → Field 内部 state → 无 name → 不进 FormData；hidden input → city → 覆盖 remark。
- 建议：给 `FieldProps` 加 `name` 并透传到原生 input，备注字段写 `name="remark"`，删除 hidden input；或改为演示 `ref` 取值。
- 等级：硬错

#### [存疑] 「部分浏览器下第一次输入的字会被吞掉」无依据
- 位置：L363
- 原文：> 编辑页加载详情后，输入框首次能输入，但控制台每次都报一条从非受控切换到受控的警告，部分浏览器下第一次输入的字会被吞掉。
- 问题：控制模式切换本身不会吞字符（值来自 DOM 与 props 的覆盖），吞字更常见的成因是 IME 组合态或异步回填覆盖。文中未给浏览器、版本与复现步骤，读者按常规环境复现不出来就会怀疑结论。
- 证据/复现：缺：浏览器型号/版本 + 复现步骤 + 控制台输出；当前证据只支持「会产生警告」。
- 建议：删掉该分句，或补「（Chrome xx / Safari xx 下实测，原因待查）」并标明需二次复核。
- 等级：存疑

#### [严谨性] 课堂残留 3 处
- 位置：L48、L85、L100
- 原文：> 课堂上的表单设计部分给了一条硬规矩… / 课堂演示里出现过一类典型错误… / 课堂上强调这一点时用的是一个搜索框场景…
- 问题：授课场景指代残留，单篇发布后无从对应。
- 证据/复现：`grep -n '课堂'` 命中 3 行。
- 建议：改为「常见规范是」「实践中常见的一类错误是」「一个典型场景是」。
- 等级：严谨性

#### [严谨性] 把「格式化函数每次渲染新建」当成输入法异常的原因
- 位置：L278（对照 L280）
- 原文：> 受控组件里对值做格式化，但格式化函数每次渲染新建，导致输入法组合态异常。用 `useCallback` 稳定或提到组件外。
- 问题：函数引用每次新建只影响 memo/effect 依赖，不会导致 IME 组合态异常。L280 自己给出的原因是对的（格式化逻辑处理了组合中的拼音字母），两行因果互相打架；按 L278 给的修法（`useCallback`）也修不掉这个问题。
- 证据/复现：同文 L280「如果格式化逻辑把拼音字母也处理了，用户会看到输入被打断」——真正变量是「是否跳过组合期」，不是函数引用。
- 建议：L278 改为「格式化逻辑会处理拼音组合期的字母，导致输入被打断；修法是在 `compositionstart/end` 期间跳过格式化」；函数稳定性问题另起一句只说 memo 影响。
- 等级：严谨性

#### [严谨性] 「修法只有一个」属绝对化
- 位置：L127
- 原文：> 修法只有一个：让初始值从一开始就是确定的类型。
- 问题：除初始化兜底外，渲染侧 `value={value ?? ''}`、受控值未就绪时不渲染表单（同文 L367 自己就给了这个解法）都能消除警告，「只有一个」与 L367 冲突。
- 证据/复现：同文 L367「更彻底的做法是在详情未就绪时不渲染表单」。
- 建议：改为「最直接的修法是让初值类型确定（`?? ''`）；也可在值未就绪时不渲染」。
- 等级：严谨性

### 4. 深入前端-React18-变体映射表与类名合成.md

#### [硬错] 开篇「八种形态 × 三种尺寸 × 两个状态 → 二十四段」算术不成立
- 位置：L3（对照 L183、L200 的 8×3=24）
- 原文：> 它要解决的不是「按钮长什么样」，而是「八种形态乘三种尺寸乘两个状态，怎么不写成二十四段重复样式」
- 问题：8×3×2 = 48，不是 24。全文后续用的口径是 8 变体 × 3 尺寸 = 24（状态没有参与乘法），开篇把三个因子相乘却沿用 24，同一句里混了两个口径。
- 证据/复现：`node -e "console.log(8*3*2)"` → 48；L183「8 个变体乘 3 个尺寸共 24 组」、L200「24 组组合，只有 8 种产物」。
- 建议：删掉「乘两个状态」，或改为「八种形态乘三种尺寸共二十四段，再叠 hover 状态就是四十八段」。
- 等级：硬错

#### [硬错] 小节标题「五个字段，两个没用」与正文只论证一个矛盾
- 位置：L63（对照 L77、L272、L307，及纲要 L10「一半没用上」）
- 原文：> ## 映射表：五个字段，两个没用 / 五个字段里，`hoverColor` 是可选的，而在 8 个变体的映射里一次都没出现。
- 问题：正文、API 表（L272「4 必填加 1 可选，hoverColor 从未被使用」）、难点二（L307「五个字段里 hoverColor 从未使用」）都只给出 1 个未使用字段，标题的「两个」在全篇找不到第二个；纲要的「一半」在 5 个字段上也落不到整数。
- 证据/复现：全文对 `hoverColor` 之外再无「未使用字段」的判定；`border` 虽被批为复合值，但明确在用（L134-L136 插值）。
- 建议：标题改为「五个字段，一个没用」；若认定 `border` 也属无效字段，须在正文给「无法单独覆盖/无法被令牌消费」的证据并统一纲要口径。
- 等级：硬错

#### [硬错] 「尺寸维度从类型到渲染全线贯通」与后文「三层同时断开」矛盾
- 位置：L200（对照 L255、L315）
- 原文：> 尺寸维度从类型到渲染全线贯通，但在样式层被彻底忽略。
- 问题：L255 明确「`size` 连读都没读」，L315 说「三层同时断开，但表现是不报错、不生效」。既然入口就没接，就不存在「从类型到渲染全线贯通」。这是同一事实的两种相反口径，读者会读成前后矛盾。
- 证据/复现：L255、L315 与 L200 三处并列；L259 的验收指标（8→24）也以「尺寸没接上」为前提。
- 建议：L200 改为「尺寸在类型层有定义，但在组件入口与样式层都没接上，24 组只落成 8 份产物」。
- 等级：硬错

#### [严谨性] 跨篇引用 2 处
- 位置：L7
- 原文：> 组件如何接受受控与非受控两种入口，见本系列另一篇；设计令牌体系与暗色派生，见主题变量那一篇。
- 问题：「本系列另一篇」「主题变量那一篇」为相对篇目指代，单篇发布后读者无法定位。
- 证据/复现：`grep -nE '本系列|那篇'` 命中 L7。
- 建议：删除指代，或改为自足的一句（如「受控/非受控的判定规则属输入类组件的通用契约」）。
- 等级：严谨性

#### [严谨性] 「环境与样本量写在第六节」未兑现
- 位置：L7（对照 L181-L225、L227）
- 原文：> 文中 24 组组合的产物数据来自容器内的服务端渲染，环境与样本量写在第六节。
- 问题：第 6 个 H2 是「把尺寸接上」，与产物数据无关；而讲数据的「24 组组合，8 份产物」一节只有组合数与份数，全文没有任何容器/Node/浏览器/styled-components 版本信息，「环境」这一项从未出现。
- 证据/复现：`grep -nE '环境|版本'` 只命中 L7 的承诺句与 L120/L389/L419 的泛泛表述；H2 序列见 L5-L435。
- 建议：删掉该承诺，或在数据节补「Node 20.x / styled-components 5.x / jsdom 或真实容器」等可复核信息。
- 等级：严谨性

#### [严谨性] 「className 优先级低于 styled 单类选择器 / 哈希类权重更高」机制不准
- 位置：L157、L373
- 原文：> 外部传进来的 className 优先级通常低于 styled 生成的单类选择器… / 因为哈希类的选择器权重更高
- 问题：styled-components 生成的就是单类选择器，与使用者传入的类名特异性相同（0,1,0），胜负由样式表顺序（运行时注入靠后）决定，不是「权重更高」。按「权重」解释会让读者误以为只能靠 `!important` 或嵌套选择器解决。
- 证据/复现：同文 L150 表格「后加载或高优先级者胜」已经点出顺序因素，与 L157 的单一「优先级」解释不一致。
- 建议：改为「同为单类选择器，styled 的样式在运行时注入、位于使用者样式表之后，源顺序上后到者胜；要稳定覆盖用 `styled(Button)` 或更高特异性选择器」。
- 等级：严谨性

### 5. 深入前端-React18-复合组件的受控与非受控双入口.md

#### [硬错] 统一 `setOpen` 没有 disabled 拦截，与「禁用态外部点击仍 closed」的结论矛盾
- 位置：L148-L159（对照 L220、L300④、L215，以及 L46、L138 的调用点）
- 原文：> ```tsx
  const setOpen = useCallback((next: boolean) => {
      if (next === resolved) return
      if (!isControlled) { next ? openInternal() : closeInternal() }
      else if (!onOpenChange) { console.warn(...) }
      onOpenChange?.(next)
  }, [resolved, isControlled, openInternal, closeInternal, onOpenChange])
  ```
- 问题：这段被当作「全部状态变化走同一个 `setOpen`」的完整实现，但里面没有任何 `disabled` 判断，依赖数组也没有 `disabled`。而 L220 断言「`disabled` 必须在 `setOpen` 里也拦一道」，L300④ 再强调一次，L215 还给出「禁用态点击后状态 = closed，再触发一次外部点击仍然 closed」的实测。按这段代码，Escape（L46）与外部点击（L138）都会照常切换状态，实测结论无法由它产生。
- 证据/复现：node 复现（`/tmp/check4.js`，按 L148-L159 逐行复刻）：
  ```
  [非受控] 内部状态 open = true （文章声称应保持 closed）
  [受控]   外部 open = true     （文章声称应保持 closed）
  ```
- 建议：`setOpen` 开头补 `if (disabled) return`，并把 `disabled` 加进依赖；若拦截放在未展示的包装层，需在 L148 前说明「此处省略 disabled 分支，见下」。
- 等级：硬错

#### [严谨性] 跨篇引用 1 处
- 位置：L7
- 原文：> 受控与非受控的概念本身、控制权归属的通用判据，见本系列另一篇，这里不重复论证。
- 问题：相对篇目指代，单篇不自足。
- 证据/复现：`grep -nE '本系列|另一篇'` 命中 L7。
- 建议：改为一句自足的边界说明（如「本文只讨论开关状态的分发与双入口合流」）。
- 等级：严谨性

#### [严谨性] 「容器环境与样本量写在第六节」未兑现
- 位置：L7（对照 L186-L228、L230）
- 原文：> 本文的验证代码是为补齐缺口写的最小实现，采用仓库里两个 hook 的真实实现逻辑，容器环境与样本量写在第六节。
- 问题：第 6 个 H2「8 步行为用例的双入口对拍」只给了样本量与结果表，没有任何容器/运行时/React 版本信息；「环境」这一项全文缺失，读者无法判定「8 次绑定」这类数字的可比性。
- 证据/复现：`grep -nE '环境|版本'` 仅命中 L7 承诺句与 L141/L364（version 计数器，非环境）。
- 建议：删掉「容器环境」或在该节补 Node/React/jsdom 版本与测试入口。
- 等级：严谨性

#### [严谨性] 文字与表格瑕疵 3 处
- 位置：L56、L302、L211-L212
- 原文：> 外部传 `false` 时会Silently 回落到内部状态 / 它的缺点是需要遍历React 元素树 / | 渲染次数（含挂载与锚点更新） | 8 | 8 | 与 | 渲染次数比 | 1.00 | 1.00 |
- 问题：① L56「会Silently 回落」中英混写且缺空格，句子破损；② L302「遍历React」缺空格；③ L212「渲染次数比」在两种模式下各填 1.00，与 L211 的 8/8 完全冗余，读者看不出这个比值是谁比谁。
- 证据/复现：三处均在正文/表格内直接可见。
- 建议：L56 改为「会静默回落到内部状态」；L302 补空格；L212 删掉该行，或改为单列「受控/非受控 = 1.00」并注明分子分母。
- 等级：严谨性
