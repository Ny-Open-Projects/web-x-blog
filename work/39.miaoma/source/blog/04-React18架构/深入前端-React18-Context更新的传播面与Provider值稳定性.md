# 深入前端: React18-Context更新的传播面与Provider值稳定性

## 纲要

本文只量这个组件库自己的两层 Provider 在更新时谁真的重渲染，不重讲 Context 的一般传播机制与 memo 失效原理，那部分属于 React18 章节的既有篇目；主题对象被就地修改的设计问题也已在前面的装配契约篇里讲过，这里只把对象身份当作传播信号使用。

- 传播面的三个来源：应用级 Context 的值身份、主题级 Context 的值身份、children 元素身份
- 源码对照：两层 Provider、两个 createContext 与一条就地合并语句
- 沙箱口径：React 18.2.0 测试渲染器，五组计数用例
- 实测矩阵：外层四次更新时，中间层、主题消费者、应用级消费者的渲染次数
- 身份信号：为什么就地合并让新主题传不出去，换成不可变合并后消费者立刻涨到四次
- memo 的两条边界：稳定的 children 能挡住中间层，挡不住 Context 消费者
- 改法与判据
- API 速览 / Demo 简单示例 / 项目难点与解决方案 / 面试考点精讲 / 参考文档 / 总结

## 一、传播面到底有几条

组件库里有两个 Context，嵌套顺序是应用级 Provider 在外、主题级 Provider 在内。外层的值是一个每次渲染都新建的空对象，内层的值是一次 `useMemo` 的结果。组件树外面还可能有一层被 memo 包裹的中间组件，以及任意深度的消费者。

一次外层更新会同时触动三条互不相同的链路：

| 链路 | 触发条件 | 谁能挡住 |
|---|---|---|
| 应用级 Context | Provider 的 value 身份变化 | 只有 value 身份不变，memo 挡不住消费者 |
| 主题级 Context | 合并结果身份变化 | 只有 value 身份不变，memo 挡不住消费者 |
| 普通 props 与 children | 父级重新创建元素 | memo 加稳定元素引用可以挡住 |

三条链路经常同时出现，所以只看某个组件重渲染了就去猜原因很容易判错。本文的沙箱把它们拆开计数：中间层完全不消费 Context，主题消费者只消费主题 Context，应用级消费者只消费应用 Context。每层各自计数，就能知道是谁把它叫起来的。

## 二、源码里的两个 Provider

先把真实实现的结构还原出来，版权头去掉，包名改为通用名：

```ts
const AppContext = createContext(null)
const ThemeContext = createContext(null)
const DEFAULT_THEME = {}

const useSafeTheme = () => useContext(ThemeContext) || DEFAULT_THEME

function ThemeProvider({ theme, children, inherit = true }) {
  const parentTheme = useSafeTheme()
  const mergedTheme = useMemo(
    () => Object.assign(inherit ? parentTheme : DEFAULT_THEME, theme),
    [theme, parentTheme, inherit]
  )
  return <ThemeContext.Provider value={mergedTheme}>{children}</ThemeContext.Provider>
}

function AppProvider({ theme, children }) {
  return (
    <AppContext.Provider value={{}}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </AppContext.Provider>
  )
}
```

三处细节决定传播结果。第一，`AppContext.Provider` 的 `value` 是字面量空对象，每次 AppProvider 渲染都会产生新身份。第二，`ThemeProvider` 的合并用 `Object.assign` 直接写进父值或默认对象，返回的是被写入的那个对象本身。第三，`useMemo` 的依赖数组包含 `theme`、`parentTheme` 与 `inherit`，看起来很完备，但依赖完备不等于结果身份会变。

消费者侧有两个 Hook：一个安全读取，拿不到上下文就回退默认对象；一个严格读取，拿不到就抛错。两者都用 `useContext(ThemeContext)`，传播行为完全一致，区别只在缺失时的处理。

## 三、沙箱与测量口径

沙箱用 React 18.2.0 与 react-test-renderer 18.2.0，不依赖浏览器。渲染一棵固定结构的树，外层组件持有一个计数器，触发三次状态更新。每次更新都记录五个计数：外层 Provider 渲染次数、内层 Provider 渲染次数、被 memo 包裹且只透传 children 的中间层次数、只消费主题 Context 的叶子次数、只消费应用 Context 的叶子次数。

为了让 children 身份稳定，整棵子树在渲染函数外面创建一次，然后作为同一个元素传给 Provider。这样中间层的 memo 才有机会生效，否则每次父级渲染都会重新创建 children 元素，任何 memo 都会失效。

五组用例：

| 用例 | 主题对象 | 合并方式 | 更新次数 |
|---|---|---|---:|
| 稳定主题加就地合并 | 模块级常量，身份不变 | 与源码一致 | 3 |
| 变化主题加就地合并 | 每次渲染新建对象 | 与源码一致 | 3 |
| 稳定主题加不可变合并 | 模块级常量，身份不变 | 写入新空对象 | 3 |
| 变化主题加不可变合并 | 每次渲染新建对象 | 写入新空对象 | 3 |
| 零更新基线 | 模块级常量 | 与源码一致 | 0 |

不可变合并是对照组，不冒充仓库实现。它只把 `Object.assign(parent, theme)` 换成 `Object.assign({}, parent, theme)`，其余代码逐字相同。

## 四、计数矩阵

| 用例 | 外层 | 内层 | 中间层 | 主题消费者 | 应用消费者 | 主题值身份变化 |
|---|---:|---:|---:|---:|---:|---:|
| 稳定加就地合并 | 4 | 4 | 1 | 1 | 4 | 0 |
| 变化加就地合并 | 4 | 4 | 1 | 1 | 4 | 0 |
| 稳定加不可变合并 | 4 | 4 | 1 | 1 | 4 | 0 |
| 变化加不可变合并 | 4 | 4 | 1 | 4 | 4 | 3 |
| 零更新基线 | 1 | 1 | 1 | 1 | 1 | 0 |

四次外层计数包含初次挂载加三次更新，这是口径说明，不是异常。

先看反直觉的一行：变化主题加就地合并，主题消费者只渲染一次，身份变化零次。主题对象明明每次都是新的，依赖数组里的 `theme` 也确实变了，`useMemo` 重新执行了，但消费者没有收到通知。原因是 `Object.assign` 把新键写进了同一个默认对象并返回它，Provider 拿到的还是老身份。React 用 `Object.is` 比较 Context 值，内容变了不算数，身份没变就跳过通知。

对照行给出完整证据。换成不可变合并后，同样的变化主题让消费者渲染四次，身份变化三次，正好对应三次更新。稳定主题加不可变合并仍然只有一次消费者渲染，因为依赖数组没变，`useMemo` 不会重算，新对象也不会被创建。

第三列与第四列的对比说明 memo 的边界。中间层只透传稳定的 children 元素，外层更新四次它仍然只渲染一次，memo 生效。主题消费者也被 memo 包裹，但在不可变合并的变化主题用例里渲染四次，memo 完全挡不住 Context 更新。这不是 memo 失效的谜题，而是两条通道本来就不一样：props 比较走 `Object.is`，Context 广播走订阅表。

最后一列应用级消费者在四组更新用例里全部渲染四次，与主题合并方式无关。根因就是那句 `value={{}}`：每次外层渲染都创建新对象，身份必变。真实库里没有组件消费这个 Context，所以当前没有可见成本；但一旦有人为了扩展能力在业务代码里读它，四次更新就会变成四次额外渲染。

## 五、身份是信号，内容不是

React 判断 Context 值是否变化用的是 `Object.is`，不是深比较，也不是逐字段比较。这个选择让通知成本保持常数级，代价是把保证值身份的责任交给写 Provider 的人。

就地合并刚好踩在责任边界上：它让 `useMemo` 的依赖看起来正确，却让结果回到同一个对象。依赖数组负责决定要不要重算，结果身份负责决定要不要通知，这是两件事。

```mermaid
graph TD
    A[外层 Provider 更新] --> B[新建 AppContext value 空对象]
    B --> C[应用消费者订阅表命中]
    A --> D[内层 Provider 重新渲染]
    D --> E{主题对象身份是否变化}
    E -->|不变| F[useMemo 复用旧结果]
    E -->|变化| G[useMemo 重新执行]
    G --> H{合并写入目标是谁}
    H -->|写入父对象或默认对象| I[返回旧身份, 消费者不通知]
    H -->|写入新空对象| J[返回新身份, 消费者三次更新]
    A --> K[children 元素身份是否变化]
    K -->|不变| L[memo 中间层保持一次]
    K -->|变化| M[memo 中间层跟着更新]
```

把这张图和计数矩阵对照读，就能解释为什么同一个组件在不同用例里表现完全不同。变量只有两个：主题对象身份与合并目标身份；再加一个独立变量：children 元素身份。

## 六、改法与判据

如果目标是让主题更新可靠地传到消费者，合并结果必须是新对象。不可变合并是最小改动，实测里它把消费者渲染从一次变成四次，身份变化三次，行为符合预期。这个改动属于库实现层，需要单独评估优先级，因为它改变了对象别名的语义。

如果目标是减少无效渲染，应用级 Context 的空值应该提到模块级常量，或者用 `useMemo` 固定空对象身份。只要没有消费者，这个改动收益为零；有消费者时，它能把四次压到一次。

如果目标是控制传播范围，可以把读与写拆成两个 Context：值 Context 只在内容变化时出新对象，动作 Context 始终持有稳定函数引用。这样只需要修改其中一边的消费者。拆分会增加 Provider 数量，是否值得要看消费者数量而不是看代码行数。

给团队的判据可以写成三句话：Context 的 value 每次渲染都新建时，先怀疑身份抖动；Context 的 value 被就地修改时，先怀疑更新丢失；memo 组件仍然重渲染时，先确认它消费了哪个 Context，再谈 props 比较。

## API 速览

| 名称 | 形态 | 作用与边界 |
|---|---|---|
| `createContext` | React API | 建立订阅表，默认值只在没有匹配 Provider 时生效 |
| `Context.Provider` | 组件 | 用 `Object.is` 比较 value 身份决定是否广播 |
| `useContext` | Hook | 读取最近一层 Provider 的值并订阅后续更新 |
| `DEFAULT_THEME` | 模块级对象 | 安全读取的回退值，也是就地合并的目标之一 |
| `useSafeTheme` | 自定义 Hook | 读不到上下文时回退默认对象 |
| `useTheme` | 自定义 Hook | 读不到上下文时抛错，传播行为与前者相同 |
| `Object.assign` | 语言 API | 返回目标对象，直接传父值作目标会保留旧身份 |
| `React.memo` | React API | 只比较 props，不阻断 Context 广播 |
| react-test-renderer | 测试库 | 无 DOM 环境计数渲染次数，本文口径来源 |

## Demo 简单示例

最小复刻把三条链路放进同一棵树：

```tsx
const AppContext = createContext(null)
const ThemeContext = createContext(null)
const DEFAULT = {}
const STABLE = { primary: 7 }

function Provider({ theme, children }) {
  const parent = useContext(ThemeContext) || DEFAULT
  const value = useMemo(() => Object.assign({}, parent, theme), [parent, theme])
  return <AppContext.Provider value={APP_VALUE}><ThemeContext.Provider value={value}>{children}</ThemeContext.Provider></AppContext.Provider>
}

const APP_VALUE = {}
const Middle = memo(({ children }) => children)
const ThemeLeaf = memo(() => {
  useContext(ThemeContext)
  return null
})
const AppLeaf = memo(() => {
  useContext(AppContext)
  return null
})
```

把 `Provider` 包在一个带计数状态的外壳里，连续更新三次，断言 `ThemeLeaf` 渲染四次、`Middle` 渲染一次。再把 `APP_VALUE` 换成字面量空对象，断言 `AppLeaf` 从一次涨到四次。这两个断言正好覆盖身份抖动与身份稳定两种失败方向。

## 项目难点与解决方案

难点一，依赖数组正确但结果身份错误。`useMemo` 的依赖写了三个值，语义上无懈可击，但合并目标是被复用的对象。解决办法是在合并处建立新对象，把依赖正确与结果正确拆成两条断言，分别用渲染次数和身份变化次数验证。

难点二，memo 的防护范围被高估。中间层被 memo 包住，主题消费者也被 memo 包住，两者在不可变合并用例里表现相反。解决办法是在代码评审里把 memo 描述成 props 缓存而不是渲染防火墙，并要求每个被 memo 的组件标注它消费了哪些 Context。

难点三，潜在消费者让空值成本延迟暴露。应用级 Context 当前没人读，所以 `value={{}}` 没有可见代价；一旦业务接入就会突然放大。解决办法是在库侧直接固定空对象身份，成本很低，却能消除这类定时炸弹。

难点四，计数口径容易失控。外层四次包含首次挂载，若按三次更新去解释四次渲染会得出错误结论。解决办法是在测试里把首次挂载单独记录，本文表格则统一说明四次等于一加三。

## 面试考点精讲

### 题目1：主题对象每次都换新的，为什么消费者一次都没重渲染？

【标准答案】

① 因为决定广播的是 Provider value 的身份，不是主题入参的身份。源码里的合并是 `Object.assign(inherit ? parentTheme : DEFAULT_THEME, theme)`，它把新主题写进父对象或默认对象并返回这个目标对象。入参 `theme` 变了，`useMemo` 确实重新执行，但返回对象仍是原来那个。② React 用 `Object.is` 比较新旧 value，同一对象引用判定为相等，订阅表不会被通知。实测里变化主题加就地合并这一组：外层渲染四次，内层渲染四次，主题消费者只渲染一次，身份变化零次。内容已经不同，传播却没有发生。③ 对照组把写入目标换成新空对象后，同样的变化主题让消费者渲染四次、身份变化三次，恰好对应三次更新。这说明问题不在 React 的更新机制，也不在依赖数组，而在合并函数返回了谁。对象被就地修改的设计细节在装配契约篇里已有结论，这里只把身份变化当作传播解释变量。

【场景延伸】

- 如果主题更新来自路由切换且只改一个字段，就地合并会让整棵消费树静默保持旧视图，用户看到的是样式没变而不是报错，排查时要先打印 value 身份。
- 如果消费者里有依赖主题的派生状态，更新不传播会让派生结果停留在首屏值，这类缺陷经常在深色模式切换时才暴露。

【追问】

- 问：`useMemo` 的依赖里明明有 `theme`，为什么不算更新？答：依赖决定是否重算，返回值身份决定是否广播，这是两个阶段；重算后返回同一个对象，第二阶段仍然判定为无变化。
- 问：把 `Object.assign` 换成展开运算符就能解决吗？答：展开会创建新对象，身份变化恢复，实测的不可变合并对照组就是这个语义；但要同时检查有没有代码依赖原来的对象别名。

【易错】

最常见错误是把依赖数组完备等同于更新会传播。另一个错误是用深比较思路解释 React 的 Context 判定，深比较能发现内容变化，React 用的是身份比较，两者结论可能相反。

### 题目2：中间层 memo 挡住了更新，主题消费者的 memo 却没挡住，为什么？

【标准答案】

① 两条更新通道不同。中间层只透传 children，它的输入是 props；测试里整棵子树在渲染函数外创建一次，children 元素身份稳定，props 比较通过，memo 直接跳过这次渲染，实测四次外层更新中它只渲染一次。② 主题消费者被 memo 包裹，但它在函数体里调用了 `useContext(ThemeContext)`。React 为 Context 维护独立订阅表，value 身份一变就直接把消费者加入更新队列，这一步绕过 props 比较，memo 拦不住。不可变合并加变化主题的用例里，它渲染四次，与外层更新次数一致。③ 应用级消费者给出另一半证据。它没有改主题，却也渲染四次，因为应用级 Provider 每次都写 `value={{}}`，身份必变。三个组件的对比说明：memo 的生效条件不是组件写得对，而是这条更新是否走 props 通道。

【场景延伸】

- 如果 children 在父级每次渲染时重新创建，中间层的 memo 也会失效，这时应先把子树提到稳定引用，再讨论 Context 优化。
- 如果消费者只读 ThemeContext 的一小部分，拆成更细的 Context 或引入选择器订阅能缩小传播面，但会引入新的 Provider 层级。

【追问】

- 问：memo 组件消费了 Context，能不能用 `useMemo` 包住 useContext 的结果来挡？答：不能，`useContext` 在组件函数体里执行时已经完成订阅，后续用任何方式缓存结果都不改变订阅关系。
- 问：为什么应用级消费者在稳定主题用例里也渲染四次？答：主题稳定只影响主题 Context，应用级 value 是字面量空对象，每次外层渲染都新建，身份独立变化，与主题无关。

【易错】

一个错误是把 memo 当成全局渲染防火墙，见谁重渲染就怪 memo 写错。另一个错误是只统计消费者次数不统计 value 身份变化，最后无法区分没有更新和没有通知这两种完全不同的状态。

### 题目3：接手这个组件库，怎么把 Context 传播面收敛到可控范围？

【标准答案】

① 先固定所有不打算变化的 value 身份。应用级 Provider 的空对象提到模块级常量，或者用 `useMemo` 依赖空数组固定；这一步没有业务风险，实测能消掉应用消费者四次无效渲染。② 再修主题合并的返回身份。把就地写入改成写入新对象，让主题内容变化能被 `Object.is` 看见；改完要用两组断言回归：稳定主题时消费者仍只渲染一次，变化主题时消费者次数与更新次数一致。③ 最后按消费者数量决定是否拆 Context。读写分离能减少广播面，但会增加 Provider 层级和测试成本；只有当同一棵树里存在大量只读消费者且更新频繁时才值得。每一步都要用计数与身份变化两个指标验证，单看渲染次数会把更新丢失误判成性能优化成功。

【场景延伸】

- 如果库同时提供严格读取与安全读取两个 Hook，两者订阅的是同一个 Context，优化只需改 Provider，不需要分别改消费者。
- 如果主题对象很大，不可变合并每次都创建新顶层对象，成本通常远小于消费者重渲染；但在超大对象加极少消费者的场景要重新测量。

【追问】

- 问：为什么说更新丢失会被误判成优化成功？答：就地合并让消费者渲染次数从四次降到一次，只看次数像是大幅优化，实际上主题内容已经变化却没有传播，属于功能缺陷。
- 问：发布前怎么验证？答：在干净目录安装 tarball，写只导入一个组件的消费者，用测试渲染器跑三组身份与计数断言，不依赖工作区符号链接。

【易错】

一个错误是把固定 value 身份理解为永远不更新，忽略需要更新的那一维；另一个错误是对所有 Context 一律拆分，结果 Provider 嵌套比消费者还多，维护成本超过收益。

## 参考文档

- https://react.dev/reference/react/createContext
- https://react.dev/reference/react/useContext
- https://react.dev/reference/react/memo
- https://react.dev/reference/react/useMemo
- https://react.dev/reference/react-dom/server
- https://github.com/facebook/react/tree/main/packages/react-test-renderer
- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/is

## 总结

这次实测把传播面拆成三个独立变量：应用级 value 身份、主题级 value 身份、children 元素身份。数据显示外层更新四次时，应用消费者总是渲染四次，原因是 `value={{}}` 每次新建；主题消费者在源码式就地合并下只渲染一次，主题更新实际上没有传播；换成不可变合并后渲染四次，身份变化三次，行为才符合预期；中间层靠稳定的 children 元素与 memo 始终保持一次。

结论不是 Context 不好用，而是身份契约必须显式管理。需要稳定的值要固定引用，需要更新的值要出新对象，memo 只负责 props 通道。把身份变化次数和渲染次数一起记进测试，才能同时挡住无效渲染和更新丢失这两个方向的错误。
