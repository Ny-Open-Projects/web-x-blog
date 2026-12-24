# 深入前端: React18-Provider嵌套契约与主题合并

组件库装进别人项目的第一步，永远是包一层 Provider。这一层包得好，使用者只写一次就能拿到主题、语言、尺寸、埋点上下文；包得不好，轻则主题不生效，重则同一个页面里两块区域的按钮颜色互相污染。这篇文章只回答一件事：应用级 Provider 与主题级 Provider 嵌套在一起时，契约是什么，合并语义又是怎么被一个 `Object.assign` 悄悄毁掉的。

## 纲要

本文只讲两级 Provider 的分工、嵌套顺序带来的取值差异、主题合并的语义与失效路径。Context 如何穿透 memo 决定了重渲染次数，这里只把次数当作合并结果的一个观测指标来用，不展开 Fiber 侧的传播原理。文中矩阵与次数来自同一进程内按 A→F 顺序逐项渲染的对照实验，各项的重复次数没有随结果记录，React 与 Node 版本也未一并留下；因此这些数字只作示意，不作为跨版本的性能基准。

- 应用级 Provider 与主题级 Provider 各自该管什么，为什么不是一个
- 六种嵌套与缺失组合下，取到的是空对象、默认主题，还是直接抛错
- `Object.assign` 作为合并实现，会同时踩中就地改写、浅合并、空底三个坑
- `inherit` 开关为什么在最需要它的时候失效
- 值稳定性与重渲染次数的关系：同样的树，一边 3 次，一边 0 次

## 两级 Provider 的分工

先看两个组件的实现。应用级的极短：

```tsx
// packages/ui/src/core/Provider/AcmeProvider.tsx
export const AcmeProvider: React.FC<AcmeProviderProps> = ({ theme, children }) => {
    return (
        <AcmeContext.Provider value={{}}>
            <AcmeThemeProvider theme={theme}>{children}</AcmeThemeProvider>
        </AcmeContext.Provider>
    )
}
```

主题级的也不长：

```tsx
// packages/ui/src/core/ThemeProvider/AcmeThemeProvider.tsx
export function AcmeThemeProvider({ theme, children, inherit = true }: AcmeThemeProviderProps) {
    const parentTheme = useSafeAcmeTheme()
    const mergedTheme = useMemo(() => Object.assign(inherit ? parentTheme : DEFAULT_THEME, theme), [theme, parentTheme, inherit])

    return <AcmeThemeContext.Provider value={mergedTheme}>{children}</AcmeThemeContext.Provider>
}
```

两段代码放在一起，分工就清楚了：

| 层次  | 承载内容                               | 变化频率        | 谁提供       |
| --- | ---------------------------------- | ----------- | --------- |
| 应用级 | 跨组件共享的应用上下文（当前是空对象，预留给本地化、埋点、尺寸模式） | 极低，通常整个应用一次 | 应用入口      |
| 主题级 | 颜色、圆角、间距、字号等设计令牌                   | 低，切换暗色或品牌时变 | 应用入口或局部区域 |

这个划分不是形式主义。应用级上下文一变，整棵树都该跟着变；主题级上下文经常需要在局部换掉（一个暗色侧边栏、一个嵌入的第三方面板）。两者合在一个 Provider 里，局部换主题就必然连带重建应用上下文，传播面被无谓放大。

反过来，主题级 Provider 单独存在也必须能工作。这就是为什么它内部调用的是 `useSafeAcmeTheme` 而不是 `useAcmeTheme`：前者在缺失上层时回落默认主题，后者直接抛错。一个组件里同时准备两套取值入口，是这类分层 Provider 的常见模式。

`useSafeAcmeTheme` 只有一行：

```ts
export const useSafeAcmeTheme = () => useContext(AcmeThemeContext) || DEFAULT_THEME
```

`useAcmeTheme` 则带断言：

```ts
export const useAcmeTheme = () => {
    const ctx = useContext(AcmeThemeContext)
    if (!ctx) {
        throw new Error('@acme/ui: AcmeProvider was not found in component tree, make sure you have it in your app')
    }
    return ctx
}
```

两种出口对应两类调用者：装配层用 safe 版，因为它在缺上层时要能自己兜底；业务组件用严格版，因为缺 Provider 属于使用错误，越早炸越好。

## 嵌套矩阵：六种组合的真实取值

光看代码推不出全部行为，尤其是默认值与就地改写混在一起的时候。于是把六种组合各渲染一次，用一个探针组件同时读三个来源：safe 版主题、应用级上下文、严格版主题（捕获异常）。

| 组合                            | 取到的主题键          | 应用上下文 | 严格版 | 上下文是否就是默认主题对象 | 此刻默认主题的键        |
| ----------------------------- | --------------- | ----- | --- | ------------- | --------------- |
| A 完全无 Provider                | 空               | null  | 抛错  | 否             | 空               |
| B 只用主题 Provider               | radius          | null  | 正常  | 是             | radius          |
| C 主题 Provider 且 inherit=false | radius          | null  | 正常  | 是             | radius          |
| D 只用应用 Provider               | radius          | 已提供   | 正常  | 是             | radius          |
| E 两层主题 Provider 且继承           | radius, spacing | null  | 正常  | 是             | radius, spacing |
| F 两层主题 Provider 内层不继承         | radius, spacing | null  | 正常  | 是             | radius, spacing |

这张表按 A→F 的顺序在同一进程里逐行取得，行与行之间并不独立：合并会就地改写默认主题，单独运行某一行或换一个顺序，拿到的键就可能不同。各项重复次数未随结果记录，后面的计数同理，只作示意。

这张表有三处值得停下来看。

第一处，B 行之后，「默认主题的键」从空变成了 radius。默认主题本该是一个常量，此刻它被写入了内容。说明 `Object.assign(DEFAULT_THEME, theme)` 的目标对象就是那个常量本身。

第二处，C 行刻意用了 `inherit={false}`，语义是「不要继承上层，从默认主题重新开始」。结果拿到的仍是 radius。因为默认主题已经被 B 行污染，从它重新开始等于从前一棵树的结果开始。

第三处，F 行是嵌套场景里最典型的用法：外层定品牌色，内层某个区域要一套独立主题，于是写 `inherit={false}` 切断继承。实测拿到的键是 radius 与 spacing 两个，说明切断失败，外层的 radius 仍在。

三个现象同一个根因：**合并目标是共享可变对象**。把它画成图更直观：

```mermaid
graph TD
    D["DEFAULT_THEME 常量对象"] -->|"B 行 Object.assign 写入"| D1["{ radius }"]
    D1 -->|"E 行再写入"| D2["{ radius, spacing }"]
    D2 -->|"C/F 行 inherit=false 读它当底座"| L["局部主题拿到上一棵树的残留"]
    P["上层 Provider 的 theme 对象"] -->|"inherit=true 时作为底座"| M["mergedTheme"]
    D2 -->|"inherit=false 时作为底座"| M
    M -->|"context value 引用"| C["消费者"]
```

图上的箭头说明一件事：只要底座是常量对象，写操作就会跨树、跨渲染、跨测试用例地累积。单元测试里尤其致命，前一个用例断言了默认主题为空，后一个用例就会失败，而且失败原因与它自己的代码无关。

## 合并语义的三处失真

`Object.assign(inherit ? parentTheme : DEFAULT_THEME, theme)` 这一行同时踩了三个坑，值得逐个拆开。

**坑一：就地改写。** `Object.assign` 的第一个参数是目标对象，返回值也是它。这里传的是 `parentTheme`，也就是上层 Context 的 value。于是合并动作会直接改上层对象。React 的不可变约定被破坏，但不会报错，因为 Context 的比较只发生在 value 引用变化时，而这里引用根本没变（还是同一个对象），内容却变了。

这一条还有一个连带后果：value 引用不变，消费者就不会因为 Context 变化而重渲染。数据变了、渲染没触发，这种不一致最难查。

**坑二：浅合并。** 主题是嵌套结构，`colors`、`font`、`spacing` 各自是一组键。浅合并会把整个子对象替换掉，同组里没被覆盖的键直接丢失。用三级主题链实测：

```
DEFAULT_THEME                  keys=6 {"colors.body":"#fff","colors.text":"#000","colors.dimmed":"#868e96","radius":"0.25rem","font.family":"system-ui","font.size":"1rem"}
default + app                  keys=4 {"colors.body":"#242424","radius":"0.5rem","font.family":"system-ui","font.size":"1rem"}
上一级 + local                  keys=5 {"colors.body":"#242424","radius":"0.5rem","font.family":"system-ui","font.size":"1rem","colors.text":"#c9c9c9"}
浅合并丢失键： 1 ["colors.dimmed"]
深合并丢失键： 0 []
```

应用层只想改 `colors.body`，结果把 `colors.text` 与 `colors.dimmed` 一起抹掉了。第二层补回了 `text`，`dimmed` 永久丢失。使用者最后看到的现象是「某个次要文字颜色变成了继承值」，而这个颜色在代码里根本没人碰过。

**坑三：空底。** `DEFAULT_THEME` 是一个空对象：

```ts
export const DEFAULT_THEME = {}
```

空对象当底座，意味着 `inherit={false}` 等于「从零开始」。任何没被显式覆盖的令牌都不存在，组件读到的都是 `undefined`。实测把底座换成空对象后：

```
DEFAULT_THEME 为空对象             keys=0 {}
空底 + local                     keys=1 {"colors.text":"#c9c9c9"}
空底后仍缺的键： 5
```

六个键里丢了五个。这个设计在仓库当前阶段还能苟住，因为主题接口本身也是空的，组件里没有一个地方真的读主题令牌（Button 的颜色写死在 `variantMap` 里）。一旦开始往里填令牌，`inherit={false}` 就会变成「把所有默认值清空」的同义词，与使用者的直觉完全相反。

## value 稳定性：同样的树，3 次与 0 次

再看传播面。应用级 Provider 的 value 是一个字面量对象：

```tsx
<AcmeContext.Provider value={{}}>
```

每次渲染都新建一个 `{}`。空对象的内容永远相等，引用永远不等。Context 的比较是 `Object.is`，所以这个 Provider 的每一次重渲染都会通知所有消费者。

用 `memo` 包一个叶子组件，在外层连续改三次状态，测重渲染次数：

```
外层重渲染 3 次，memo 叶子重渲染：AcmeProvider=3 ThemeProvider=0
```

3 与 0 的差别，全在 value 的引用上。主题 Provider 的 value 来自 `useMemo`，依赖是 `[theme, parentTheme, inherit]`，三个都没变时返回同一个引用，Context 判定无变化，消费者不重渲染。应用级 Provider 的 value 是字面量，每次都是新对象，memo 完全挡不住。

这就是「空对象没有成本」这个直觉的错误之处。`value={{}}` 在数据层面是零，在传播层面是无穷。正确写法只有一个：

```tsx
const appValue = useMemo<AcmeContextValue>(() => ({}), [])

return (
    <AcmeContext.Provider value={appValue}>
        <AcmeThemeProvider theme={theme}>{children}</AcmeThemeProvider>
    </AcmeContext.Provider>
)
```

空对象也要 `useMemo`，因为比较的是引用而不是内容。

## 一份可用的合并实现

把三个坑一起修掉，改动集中在主题 Provider，大约 30 行。原则是四条：不就地改写、深合并、默认值不可变、合并结果用 `useMemo` 稳住引用。

```tsx
// 修正版，节选核心逻辑
const FROZEN_DEFAULT: Readonly<AcmeTheme> = Object.freeze({ ...DEFAULT_THEME })

function deepMerge<T extends Record<string, unknown>>(base: T, patch: Partial<T>): T {
    const out: Record<string, unknown> = { ...base }
    for (const key of Object.keys(patch)) {
        const pv = (patch as Record<string, unknown>)[key]
        const bv = out[key]
        out[key] =
            pv && typeof pv === 'object' && !Array.isArray(pv) && bv && typeof bv === 'object'
                ? deepMerge(bv as Record<string, unknown>, pv as Record<string, unknown>)
                : pv
    }
    return out as T
}

export function AcmeThemeProvider({ theme, children, inherit = true }: AcmeThemeProviderProps) {
    const parentTheme = useSafeAcmeTheme()
    const mergedTheme = useMemo(
        () => deepMerge(inherit ? parentTheme : FROZEN_DEFAULT, theme ?? {}),
        [theme, parentTheme, inherit]
    )

    return <AcmeThemeContext.Provider value={mergedTheme}>{children}</AcmeThemeContext.Provider>
}
```

四处改动的理由分别是：

① `Object.freeze` 是浅冻结，只保护顶层键：严格模式下写冻结对象的顶层属性会抛 TypeError，测试环境立刻发现；嵌套的 `colors`/`font` 子对象仍可被就地改写而不报错。这也是为什么合并函数必须返回新对象，不能就地写底座。

② 深合并保住同组里未被覆盖的键。代价是每次合并多一层递归，实测 1000 轮三级链的耗时从 0.25 ms 升到 2.57 ms，单次约 2.6 微秒。这个量级在「主题变化时才执行一次」的场景里完全可接受，前提是必须配 `useMemo`，否则每次渲染都跑一遍。

③ `theme ?? {}` 处理未传 theme 的情况。原实现里 `Object.assign(x, undefined)` 恰好不报错，靠的是 `Object.assign` 忽略 undefined 的宽容，换一个合并函数就未必了。

④ 默认主题从空对象换成真实的默认令牌表。这是内容层的修复，不属于结构问题，但不修的话 `inherit={false}` 永远拿不到可用的底座。

| 指标          | 浅合并     | 深合并     |
| ----------- | ------- | ------- |
| 三级链丢失键数     | 1       | 0       |
| 1000 轮三级链耗时 | 0.25 ms | 2.57 ms |
| 单次成本        | 0.25 µs | 2.57 µs |
| 就地改写默认主题    | 是       | 否       |

## API 速览

| API                 | 签名要点                               | 缺上层时的行为       | 典型用途      |
| ------------------- | ---------------------------------- | ------------- | --------- |
| `AcmeProvider`      | `{ theme?, children }`             | 自身完整，主题层回落默认  | 应用入口一次    |
| `AcmeThemeProvider` | `{ theme?, inherit?, children }`   | 回落默认主题        | 应用入口或局部区域 |
| `AcmeContext`       | Context，value 为 `AcmeContextValue` | 读取得 null      | 应用级共享数据   |
| `AcmeThemeContext`  | Context，value 为 `AcmeTheme`        | 读取得 null      | 主题令牌      |
| `useAcmeTheme`      | 无参                                 | 抛错，错误信息含包名与提示 | 业务组件强约束   |
| `useSafeAcmeTheme`  | 无参                                 | 返回默认主题        | 装配层兜底     |
| `DEFAULT_THEME`     | 常量对象                               | 当前是空对象，且会被写入  | 不建议对外暴露   |

## Demo 简单示例

一个应用级 Provider、两个主题区域，内层用 `inherit={false}` 做隔离：

```tsx
import { AcmeProvider, AcmeThemeProvider, Button, useSafeAcmeTheme } from '@acme/ui'

function Debug() {
    const theme = useSafeAcmeTheme()
    return <pre>{JSON.stringify(theme)}</pre>
}

export function App() {
    return (
        <AcmeProvider theme={{ radius: '0.5rem' } as never}>
            <Button variant="filled">全局</Button>

            <AcmeThemeProvider theme={{ radius: '1rem' } as never}>
                <Button variant="outline">局部继承</Button>
            </AcmeThemeProvider>

            <AcmeThemeProvider inherit={false} theme={{ spacing: '2rem' } as never}>
                <Button variant="subtle">局部隔离</Button>
                <Debug />
            </AcmeThemeProvider>
        </AcmeProvider>
    )
}
```

在修正前的实现上，第三块的 Debug 会打印出 `radius` 与 `spacing` 两个键，因为隔离失败；修正后只打印 `spacing`。这个 demo 本身就是一条回归用例。

## 项目难点与解决方案

**难点一：默认主题被就地改写，污染跨树传播。** `Object.assign(parentTheme, theme)` 的目标是上层 Context 的值；`useSafeAcmeTheme` 在缺上层时返回的是 `DEFAULT_THEME` 常量。于是任一棵树合并一次，常量就被写一次，后面所有 `inherit={false}` 的树都从这个被写过的对象起步。

解决方案是把「合并」与「底座」彻底分开：底座永远只读（`Object.freeze`），合并永远产出新对象（展开或深合并）。判断有没有修好，用一条测试：先后渲染两棵树，第二棵不传 theme 且 `inherit={false}`，断言它的键集合等于默认令牌表。原实现这条测试必失败。

**难点二：浅合并让使用者改一个键丢一组键。** 实测三级链丢 1 个键，而且丢的是使用者从未提及的 `colors.dimmed`。这类问题在组件库内部很难发现，因为主题接口当前是空的，没有任何组件读令牌。

解决方案是深合并，并在类型层把 `Partial` 换成 `DeepPartial`。仓库源码里有一行注释恰好指出了这一点（`need replace partial to deepPartial use type-fest`），说明作者意识到了但没做。深合并的代价是每次合并要递归，实测单次 2.57 微秒，配 `useMemo` 后可以忽略。

**难点三：空默认值让 `inherit={false}` 变成清空。** `DEFAULT_THEME = {}` 时，切断继承等于把所有令牌置空。使用者的预期是「回到出厂设置」，实际是「什么都没有」。

解决方案是给默认主题填上真实令牌，并且把它视为公开契约的一部分做版本管理。填之前先确认哪些令牌是组件真的会读的，避免造一堆没人用的键。

**难点四：应用级 Provider 的空 value 破坏了 memo。** `value={{}}` 内容恒定、引用每次全新，后果是所有消费者在父组件每次渲染时都被通知。实测外层改三次状态，memo 叶子跟着渲染三次；换成 `useMemo` 的稳定引用后降到零次。

解决方案是把 value 的构造挪进 `useMemo`，依赖写全。这条与「值稳定性」是同一件事，但经常被「反正对象是空的」这个直觉绕过。

## 面试考点精讲


### 题目1：组件库为什么要分应用级 Provider 和主题级 Provider，合成一个会怎样

【标准答案】

分开的理由是**变化频率与作用范围不同**，合成一个会让传播面按最大的那个算。

① 传播面。Context 的消费者在 value 引用变化时重渲染。应用级上下文一变，整棵树都该变；主题级上下文经常只在局部变（暗色侧栏、嵌入面板）。合成一个 Provider 后，任何局部主题变化都会重建应用级 value，把所有消费者一起拖下水。分开之后，局部换主题只影响主题上下文的消费者。

② 装配顺序。应用级往往需要读路由、读用户信息、读埋点实例，这些在应用入口才有；主题级只需要一个主题对象，可以在任意位置再包一层。合成一个后，局部换主题就必须把应用级依赖重跑一遍，或者在组件内部做条件渲染，两种都很难看。

③ 兜底策略。主题级需要「没有上层也能工作」，所以内部用 safe 版取值并回落默认主题；应用级通常是强制的，缺了就应该报错。两种策略写在一个组件里必然打架，要么都宽松导致错误被吞，要么都严格导致局部主题用不了。

④ 演进空间。应用级上下文未来要加本地化、方向、尺寸模式，这些与主题无关；主题级要加令牌分组、暗色派生。分开后各自加字段不会互相影响类型。

合成一个的真实代价可以用一组数字看清：本仓库的应用级 value 是 `{}`，主题级的 value 走 `useMemo`。同样的树，外层改三次状态，memo 叶子在应用级 Provider 下重渲染 3 次，在主题级 Provider 下 0 次。如果两级合成一个且沿用了字面量 value，局部换主题的代价就是全树重渲染。

判断该不该分的实用标准：**这两组数据会不会有不同的变化频率，或者不同的作用范围**。会，就分；不会，合并没有损失。分开的成本是多一层嵌套和一个额外的 Context，几乎可以忽略。

【场景延伸】

- 多租户 SaaS，同一个应用里嵌入不同客户的品牌主题。应用级 Provider 只包一次，主题级按租户区域各包一层，切换租户时只有该区域重渲染。
- 组件库要支持暗色模式，且允许某块区域强制亮色。这时必须有独立的主题 Provider 才能局部覆盖，靠 CSS 类名切换做不到，因为样式令牌在 JS 里。
- 团队把 Provider 塞进了路由布局组件，导致每个页面切换都重建一次应用上下文。分开两级后，主题 Provider 留在布局里，应用 Provider 提到根节点，重建次数从每页一次降到零。

【追问】

- 问：两级 Provider 都用了 useMemo，依赖数组该怎么写才不会漏？答：应用级的依赖是它真正读取的外部数据（用户、语言、埋点实例），空对象也要写空数组以固定引用；主题级的依赖是 theme、parentTheme、inherit 三项，parentTheme 来自上层 Context，上层变了它自然会变。
- 问：如果把应用级 Provider 放在主题级里面会怎样？答：结构上能跑，语义上错了。主题 Provider 的 safe 取值会读不到上层主题，永远回落默认值，于是外层设的主题对内层应用级 Provider 下面的组件不可见。
- 问：局部主题 Provider 需不需要重新包一层应用级 Provider？答：不需要。应用级上下文本来就该由根节点提供，局部再包一次会把 value 换成新的，反而切断上层的应用数据。除非这个局部区域需要完全隔离的应用上下文（比如微前端子应用）。

【易错】

最常见的错是两个 Provider 都写成字面量 value，觉得空对象没成本，结果 memo 全线失效。第二个错是把应用级 Provider 当成主题 Provider 用，把 theme 传给它就以为生效了，实际上它只负责转发给内层。第三个错是在局部区域用 inherit 默认值做隔离，以为不写就是干净状态，实际继承链一直连到根。

### 题目2：主题对象的三级合并，为什么 Object.assign 不够用

【标准答案】

`Object.assign` 有三个特性，在主题合并这个场景里全部是缺点。

① 它就地改写目标对象。`Object.assign(target, source)` 返回 target 本身，并把 source 的可枚举属性写进去。当 target 是上层 Context 的 value 或模块级常量时，合并动作变成了对共享状态的写操作。后果是跨树污染：先在 A 树合并一次，B 树再读默认主题，读到的是 A 树写进去的内容。

② 它是浅合并。主题是嵌套结构，`colors` 下面有 body、text、dimmed。使用者只想改 body，浅合并会把整个 `colors` 替换掉，text 与 dimmed 一起消失。实测三级链下丢失 1 个键，而使用者从未提及这个键。

③ 它对假值过于宽容。`Object.assign(x, undefined)` 不报错，直接返回 x。这让「忘记传 theme」这种错误永远暴露不出来，也让「传了 null 表示清空」这种语义无法表达。

替代方案是深合并加不可变更新。实现要点三条：始终返回新对象（展开或递归构造），遇到对象递归、遇到数组与原始值直接覆盖，底座做只读保护（`Object.freeze`）。类型上把 `Partial<Theme>` 换成 `DeepPartial<Theme>`，否则嵌套层只写半个对象会被类型拒绝或者被静默放行，取决于用的是哪种 Partial。

成本方面要诚实：深合并每次调用多一层递归，实测 1000 轮三级链从 0.25 ms 升到 2.57 ms，单次约 2.6 微秒。按每帧合并一次算，一个 60 帧的动画累计约 0.15 ms 的主线程占用，这个量级谈不上掉帧。真正要把它放进 `useMemo` 的理由是让合并只在 theme、parentTheme、inherit 变化时执行，避免每次渲染都跑一遍。

还有一个容易漏的点：合并的底座选择。`inherit ? parentTheme : DEFAULT_THEME` 这个三元表达式看起来是隔离开关，实际只有在 DEFAULT_THEME 是完整令牌表且不可变时才成立。底座是空对象时，切断继承等于清空一切；底座可变时，切断继承等于继承上一次的脏数据。

【场景延伸】

- 设计令牌分三层：基础色板（blue-6 这类）、语义令牌（primary-color-6）、组件令牌（button-bg）。三层都用浅合并，第一层改一个色板就会把整组语义令牌冲掉，表现为大面积颜色错乱。
- 主题对象里带数组（比如阴影链），深合并如果对数组也递归，会把两个数组合并成长度翻倍的怪值。正确做法是数组直接覆盖。
- 服务端渲染时主题由请求头决定，每个请求合并一次。若合并会改写模块级常量，第二个请求就会拿到第一个请求的主题，这是典型的 SSR 串数据事故。

【追问】

- 问：为什么用 Object.freeze 而不是直接不管？答：freeze 把顶层键的静默改写变成显式报错，严格模式下对冻结对象的顶层属性赋值会抛 TypeError，测试环境里立刻能看见。它是浅冻结，嵌套子对象仍能被改写，所以不能只靠它，合并函数还必须返回新对象。
- 问：深合并的性能可以再优化吗？答：可以。缓存合并结果的键（theme 引用加 parentTheme 引用），命中直接返回；或者只在开发环境做深合并，生产环境预编译主题。但在这之前先确认合并真的在热路径上，本仓库每次主题变化才合并一次，2.6 微秒不值得优化。
- 问：Partial 和 DeepPartial 的差别会带来什么实际 bug？答：`Partial<Theme>` 只把第一层变可选，嵌套层仍然要求完整对象。使用者写 `{ colors: { body: '#fff' } }` 会被类型拒绝，于是他们绕成 `as any`，类型保护彻底失效。DeepPartial 让嵌套层也能只写一部分。

【易错】

第一个错是认为 `Object.assign` 会返回新对象，写下 `const next = Object.assign(base, patch)` 就以为 base 没变。第二个错是深合并写成了对数组也递归，得到长度叠加的数组。第三个错是只在开发环境测合并，没测「连续渲染两棵树」这种跨树场景，污染问题被单树测试掩盖。第四个错是把 `inherit` 当成深拷贝开关，实际上它只决定底座是谁。

### 题目3：Provider 的 value 稳定性怎么影响重渲染，空对象为什么也要 useMemo

【标准答案】

Context 的更新判定是 `Object.is(prevValue, nextValue)`，比较的是引用，不是内容。所以「值没变」与「对象没变」是两件不同的事。

① 字面量 value 每次渲染都是新引用。`value={{}}` 里那个空对象在每次渲染时重新创建，`Object.is` 判定为不同，于是 Provider 通知所有消费者重渲染。空对象在数据层面是零，在传播层面是无穷。实测外层改三次状态，memo 叶子跟着渲染 3 次。

② useMemo 固定引用后传播归零。把 value 的构造挪进 `useMemo`，依赖为空数组（或不含变化项），同一份引用被反复使用，`Object.is` 为真，消费者不重渲染。同样的树，实测 0 次。

③ 依赖写错会把收益吃掉。如果 `useMemo` 的依赖里放了每次渲染都新建的对象（比如内联函数、字面量数组），memo 每次都失效，等价于没写。这是最常见的假优化。

④ memo 只能挡住 props 变化，挡不住 Context 变化。消费者即使被 `React.memo` 包住，只要它 `useContext` 的那个 Context 的 value 变了，它仍然会重渲染。所以「给消费者加 memo」不是解法，稳定 value 才是。

工程上的落地顺序是：先稳定 value（useMemo 加正确依赖），再看消费者是否还需要 memo。反过来做，会得到一堆 memo 包裹但依然重渲染的组件，让人误以为 memo 没用。

衡量方式也要说清楚：用渲染计数器或 Profiler 统计「外层改一次状态，目标组件渲染几次」。本仓库的对照实验是同一个叶子组件、同一棵树、同样三次点击，只改 Provider 的 value 构造方式，得到 3 与 0 两个数。这类对照比讲原理有说服力，也容易写成回归测试。

【场景延伸】

- 一个全局配置 Provider 的 value 里带了 `onError` 回调，回调是内联箭头函数，每次渲染都新。结果是整棵树每次都重渲染，性能面板上看不出原因，因为组件本身很轻。
- 主题 Provider 的 value 走 useMemo，但依赖里放了 `theme` 的字面量默认值 `{}`，父组件每次渲染都新建，memo 永远失效。修法是把默认值提到模块级常量。
- 微前端场景下，主应用把 value 传给子应用，子应用每次挂载都新建对象，导致主应用的消费者被反复通知。解法是把 value 的构造放在主应用并保持稳定。

【追问】

- 问：`useMemo` 能保证引用永远不变吗？答：不能。React 有权在内存压力下丢弃 memo 缓存，此时会重新计算并得到新引用。所以不能把引用稳定性当作正确性依赖，只能当作性能优化。需要强一致的地方应该把值提到组件外或用 ref。
- 问：把 value 提到组件外定义成常量，和 useMemo 有什么区别？答：常量更彻底，永远不会变，适用于完全静态的值。useMemo 适用于依赖外部数据的值。前者没有依赖数组写错的风险，能用常量就别用 useMemo。
- 问：如果必须让 value 每次都变（比如带时间戳），怎么减少影响？答：拆 Context。把稳定的部分和不稳定的部分分成两个 Context，消费者各取所需。这也是 Context 拆分的通用手法。

【易错】

第一个错是以为空对象没有传播成本。第二个错是给消费者加 memo 却不稳定 value，然后得出 memo 无用的结论。第三个错是 useMemo 的依赖里放了内联函数或字面量，导致缓存永远不命中。第四个错是把引用稳定性当成语义保证，写出依赖 memo 不重算的逻辑。

## 参考文档

- React 官方文档关于 Context 的说明与注意事项：<https://react.dev/reference/react/useContext>
- React 官方关于避免深层传递 props 的指南：<https://react.dev/learn/passing-data-deeply-with-context>
- React 官方 memo 参考：<https://react.dev/reference/react/memo>
- MDN 关于 Object.assign 的语义与浅拷贝说明：<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/assign>
- MDN 关于 Object.freeze 与严格模式行为：<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- TypeScript 关于映射类型与 DeepPartial 的实现思路：<https://www.typescriptlang.org/docs/handbook/2/mapped-types.html>
- styled-components 关于 ThemeProvider 的设计参考：<https://styled-components.com/docs/advanced#theming>

## 总结

两级 Provider 的分工是变化频率的分工：应用级几乎不变且全局生效，主题级低频但需要局部覆盖。这个划分本身没问题，问题出在实现的三行代码上：`Object.assign` 就地改写了共享的默认主题，浅合并冲掉了同组未被覆盖的键，`value={{}}` 让空对象也有满额传播成本。

实测能说明一切：六种组合里，`inherit={false}` 两次都没能隔离成功；三级链浅合并丢 1 个键；外层改三次状态，memo 叶子在应用级 Provider 下渲染 3 次、在主题级下 0 次。修法也不复杂：默认主题冻结、合并改深合并且返回新对象、value 一律 useMemo。四条改动加起来不到 30 行，但每一条都对应一个只在生产才会显形的坑。
