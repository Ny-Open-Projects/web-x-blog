# 深入前端: React18-Context 的消费者传播与 memo 失效面

> Context 让跨层级传值不再靠 props 逐层透传，代价是它绕过了 props 的比较机制。很多人发现给组件加了 `memo` 却依然全量重渲染，根因就在这里：Context 的更新不走 props，直接命中消费者。本文讲清传播链路，划出 `memo` 的三处失效面，并给出拆分与稳定引用的组合方案。

## 纲要

- Context 解决的问题与代价
  - 逐层透传的维护成本
  - 绕过 props 比较的副作用
- 三件套与两种消费写法
  - `createContext`、`Provider`、`useContext`
  - `Consumer` 与 render props 的历史写法
- 传播链路
  - Provider 广播，消费者直接订阅
  - 中间层是否重渲染
- memo 的三处失效面
  - 消费者自身被 memo 包裹
  - Provider 的 value 每次新建
  - children 由父级构建，不受 Provider 保护
- 拆分策略
  - 按域拆分
  - 读写分离
- 稳定 value 的工程写法
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## Context 解决的问题与代价

跨层级传值最直接的办法是逐层透传。中间层组件明明不关心这个值，却必须接收并继续往下传，这就是所谓的 props 钻孔。层级一深，任何一次改名都要改一整条链路。

Context 把这条链路换成一次注册、处处订阅。祖先提供值，任意后代直接读取，中间层完全无感。

```tsx
const ThemeContext = createContext<Theme | null>(null);

function App() {
  return (
    <ThemeContext.Provider value={theme}>
      <Layout />
    </ThemeContext.Provider>
  );
}

function DeepChild() {
  const theme = useContext(ThemeContext);
  return <div style={{ background: theme?.background }} />;
}
```

代价在于比较机制被绕开了。props 变化时，React 会先比较新旧 props，`memo` 可以在这里拦下更新。Context 变化时，React 直接在依赖图上标记消费者，消费者的父组件是否重渲染、是否被 `memo` 包裹，都不影响这个标记。

## 三件套与两种消费写法

`createContext` 只做一件事：创建一个带默认值的上下文对象。默认值只在没有匹配 Provider 时生效，这一点常被误解为初始值。

```ts
export const ThemeContext = createContext<Theme | null>(null);
```

默认值写 `null` 是一种约定，配合一个安全的读取 hook，可以在缺少 Provider 时回退到默认主题，而不是抛错：

```ts
export const useSafeTheme = () => useContext(ThemeContext) || DEFAULT_THEME;

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('ThemeProvider was not found in the component tree');
  }
  return ctx;
};
```

两个 hook 的分工很清楚：`useSafeTheme` 允许在没有 Provider 时工作，适合组件库内部的兜底；`useTheme` 强制要求 Provider 存在，适合业务代码，出错即暴露配置问题。这种双 hook 的写法在成熟组件库里是常见模式。

消费侧有两种写法。旧写法用 `Consumer` 加 render props：

```tsx
<ThemeContext.Consumer>
  {(theme) => <button style={{ background: theme?.background }}>按钮</button>}
</ThemeContext.Consumer>
```

新写法就是 `useContext`。实践中的结论很直接：render props 的写法整体性能更差，因为每次 Provider 更新都要重新执行那个函数，而且嵌套多层时可读性急剧下降。新项目没有理由再用 `Consumer`。

## 传播链路

Provider 的 value 变化时，React 做三件事：标记该 context 的所有消费者、把消费者加入更新队列、在渲染阶段读取新的 value。中间层组件如果不是消费者，可以完全跳过渲染。

```mermaid
flowchart TB
    A["Provider 的 value 变化"] --> B["遍历 context 的依赖集合"]
    B --> C{"组件是否消费该 context"}
    C -->|否| D["跳过，不重渲染"]
    C -->|是| E{"组件是否被 memo 包裹"}
    E -->|是| F["memo 不生效，仍然重渲染"]
    E -->|否| G["正常重渲染"]
    F --> H["读取新的 value"]
    G --> H
    H --> I["commit 提交"]
```

图中那条 `memo 不生效` 的分支就是本文的核心。它解释了为什么性能优化在 Context 场景下经常失灵。

## memo 的三处失效面

### 失效面一：消费者自身被 memo 包裹

```tsx
const Price = React.memo(function Price() {
  const currency = useContext(CurrencyContext);
  return <span>{currency}</span>;
});
```

`memo` 比较的是 props，而 `Price` 没有 props。currency 变化时，React 通过 context 依赖直接标记 `Price` 需要更新，`memo` 这一层根本不在判断路径上。这是最纯粹的一处失效：`memo` 与 Context 作用在不同维度，前者看输入，后者看订阅。

### 失效面二：Provider 的 value 每次新建

```tsx
// 父组件每次渲染都会执行，value 是新对象
<ThemeContext.Provider value={{ theme, setTheme }}>
  {children}
</ThemeContext.Provider>
```

即使 `theme` 与 `setTheme` 都没变，对象字面量也是新引用，React 判定 value 变化，所有消费者重渲染。父组件的任何一次状态更新都会引发这轮广播。

修法是用 `useMemo` 稳定引用：

```tsx
const value = useMemo(() => ({ theme, setTheme }), [theme]);
```

这一点在组件库源码里有直接体现。主题 Provider 需要把父级主题与当前覆盖合并，合并结果是新对象，如果不用 `useMemo` 缓存，每次渲染都会广播一次：

```tsx
export function ThemeProvider({ theme, children, inherit = true }: ThemeProviderProps) {
  const parentTheme = useSafeTheme();
  const mergedTheme = useMemo(
    () => Object.assign({}, inherit ? parentTheme : DEFAULT_THEME, theme),
    [theme, parentTheme, inherit]
  );

  return <ThemeContext.Provider value={mergedTheme}>{children}</ThemeContext.Provider>;
}
```

注意合并时第一个参数写的是空对象。如果直接写成 `Object.assign(parentTheme, theme)`，会原地改写父级主题对象，多个 Provider 嵌套时互相污染，表现为切换局部主题后全局主题也变了。这是实际项目里出现过的 bug，修起来只有一行，排查却要看很久。

### 失效面三：children 由父级构建

```tsx
const theme = { background: '#fff' };

function App() {
  return (
    <ThemeProvider theme={theme}>
      <ExpensiveTree /> {/* 在 App 里创建 */}
    </ThemeProvider>
  );
}
```

`ExpensiveTree` 这个元素对象是在 `App` 渲染时创建的，它的身份绑定在 `App` 的渲染上，而不是 `ThemeProvider` 内部。当 `ThemeProvider` 自身状态变化引起重渲染时，`children` 这个 prop 的引用没变，`ExpensiveTree` 可以跳过。但当 `App` 重渲染时，`children` 是新元素，`ExpensiveTree` 必须重新渲染。

这条边界的实践意义是：把 Provider 内部的 state 与 children 的构建者分开，可以让 Provider 的更新不影响整棵子树。反过来，如果 Provider 在内部渲染 children 的同时又持有频繁变化的状态，整棵树都会被拖着重渲染。

## 拆分策略

### 按域拆分

常见建议是：不要把多个不相关的状态塞进同一个 Context。主题与国际化没有关系，放一起会导致切换语言时所有读主题的组件也重渲染。

```tsx
// 错误：一个 context 承载两类数据
<UserContext.Provider value={{ theme, locale }}>

// 正确：按变更原因拆分
<ThemeContext.Provider value={theme}>
  <LocaleContext.Provider value={locale}>
    {children}
  </LocaleContext.Provider>
</ThemeContext.Provider>
```

拆分的依据是「变更频率与消费方是否一致」。同一批组件同时需要、且总是一起变化的数据，可以放一起；否则拆开。

### 读写分离

状态与更新函数放在同一个 value 里，会导致只读组件在状态变化时重渲染，而只写组件本来完全不需要更新。

```tsx
const ThemeStateContext = createContext<Theme | null>(null);
const ThemeSetterContext = createContext<Dispatch<SetStateAction<Theme>> | null>(null);

function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState(DEFAULT_THEME);
  return (
    <ThemeSetterContext.Provider value={setTheme}>
      <ThemeStateContext.Provider value={theme}>{children}</ThemeStateContext.Provider>
    </ThemeSetterContext.Provider>
  );
}
```

`setTheme` 的引用恒定，`ThemeSetterContext` 的 value 永不变化，订阅它的组件（比如切换按钮）在主题变化时不会重渲染。这是 Context 场景下最有效的一处优化，收益比加 `memo` 大得多。

## 稳定 value 的工程写法

把 Provider 抽成独立组件，是控制失效面的第三个手段。这样做有两个好处：Provider 内部的状态变化不会传递到父级，父级重渲染也不会直接替换 children 的构建者。

```tsx
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);
  const value = useMemo(() => ({ theme, setTheme }), [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
```

使用时把 Provider 放在尽可能低的位置，只包裹真正需要它的子树。放在应用根部会让所有后代都成为潜在消费者，一旦 value 抖动，影响面就是整页。

| 手段 | 解决哪处失效 | 成本 |
|---|---|---|
| `useMemo` 稳定 value | value 每次新建 | 一行，需正确写依赖 |
| 读写分离 | 只写组件被牵连 | 多一个 context，结构变复杂 |
| 按域拆分 | 无关数据互相牵连 | 需要提前规划边界 |
| Provider 下沉 | 影响面过大 | 需要调整组件层级 |
| `memo` 包裹消费者 | 不解决 Context 广播 | 仅在 props 通道有效，是否保留取决于父级重渲染频率 |

## API 速览

| API | 作用 | 关键行为 |
|---|---|---|
| `createContext(defaultValue)` | 创建上下文 | 默认值仅在无 Provider 时生效 |
| `<Context.Provider value>` | 提供值 | value 按 `Object.is` 比较，引用变即广播 |
| `useContext(Context)` | 读取值 | 订阅该 context，变化时必定重渲染 |
| `<Context.Consumer>` | 旧式读取 | render props，每次更新重新执行函数 |
| `useMemo` | 稳定 value | Context 场景下最关键的优化点 |
| `React.memo` | 比较 props | 对 context 更新无效 |

## Demo 简单示例

下面这个例子可以直观看到三处失效面，以及拆分后的差异。

```tsx
import React, { createContext, useContext, useMemo, useState } from 'react';

const ThemeContext = createContext<string>('light');
const ThemeSetterContext = createContext<React.Dispatch<React.SetStateAction<string>>>(() => {});

const ReadOnly = React.memo(function ReadOnly() {
  const theme = useContext(ThemeContext);
  console.log('readonly render', theme);
  return <p>当前主题：{theme}</p>;
});

const Toggle = React.memo(function Toggle() {
  const setTheme = useContext(ThemeSetterContext);
  console.log('toggle render');
  return <button onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}>切换</button>;
});

export function ThemeDemo() {
  const [theme, setTheme] = useState('light');
  return (
    <ThemeSetterContext.Provider value={setTheme}>
      <ThemeContext.Provider value={theme}>
        <ReadOnly />
        <Toggle />
      </ThemeContext.Provider>
    </ThemeSetterContext.Provider>
  );
}
```

挂载后 `toggle render` 只出现一次；此后每次点击都真正改变主题，控制台只有 `readonly render` 新增，`toggle render` 不再出现。原因是 `setTheme` 引用恒定，`ThemeSetterContext` 的 value 从未变化，`Toggle` 这个消费者没有被标记更新。

把 `ReadOnly` 的 `memo` 去掉，行为完全一样，这验证了第一处失效面：`memo` 在 Context 更新路径上不起作用。

再试一个反例，把两个 context 合并成一个对象 value：

```tsx
const value = { theme, setTheme }; // 每次渲染都是新对象
```

此时点切换之外的任何父级更新，两个组件都会打印，因为 value 每次都是新引用。

## 项目难点与解决方案

### 难点一：全局 Provider 抖动导致整页重渲染

**现状**：应用根部的配置 Provider 持有一个输入框的搜索关键词，用户每敲一个字，整页组件都重渲染一次，滚动位置偶尔丢失。

**原因**：Provider 放在根部，value 是一个包含多个字段的对象字面量，每次渲染都是新引用。整页组件几乎都直接或间接订阅了这个 context，一次广播覆盖全树。

**解法**：先按域拆分，把搜索关键词从全局配置中移出，改为局部状态；剩余 value 用 `useMemo` 稳定；再把 Provider 下沉到真正需要它的布局层。三步之后，输入时只有搜索框自身重渲染。

### 难点二：嵌套主题切换污染全局

**现状**：某个弹窗需要独立的深色主题，用嵌套 Provider 覆盖，关闭弹窗后全局主题也变成了深色。

**原因**：合并主题时用 `Object.assign(parentTheme, override)`，第一个参数是父级对象本身，赋值直接改写了它。因为父子共享同一个对象引用，全局主题被就地修改。

**解法**：合并时传入空对象作为目标 `Object.assign({}, parentTheme, override)`，保证返回新对象。同时给 `mergedTheme` 加 `useMemo`，避免每次渲染产生新引用造成无谓广播。

### 难点三：加了 memo 的子组件依然全部重渲染

**现状**：列表项组件都包了 `React.memo`，但每次筛选变化时所有行仍然重渲染，Profiler 显示耗时集中在这些行上。

**原因**：行组件内部用 `useContext` 读取了筛选条件。Context 更新直接标记消费者，`memo` 的 props 比较不参与这条路径。

**解法**：把筛选条件从 context 中拿出来，改为通过 props 从列表容器传给行组件，让 `memo` 恢复作用；或者把读取 context 的职责上移到一个容器组件，由容器计算后传原始值给行组件。判断原则是：需要 `memo` 优化的组件，不应该直接订阅高频变化的 context。

## 面试考点精讲

### 题目1：Context 的更新是怎么传播的，为什么 memo 挡不住？

**【标准答案】**
> Context 的更新通过依赖集合直接标记消费者，绕过了 props 的比较，所以 `memo` 在这条路径上不参与判断。

① **订阅关系在读取时建立**：组件调用 `useContext` 时，React 把该组件的 Fiber 加入这个 context 的依赖集合。此后 Provider 的 value 变化，React 不需要逐层比对，直接遍历集合标记需要更新的组件。

② **`memo` 比较的是 props**：`React.memo` 在父组件渲染子组件时生效，对 props 做浅比较决定是否复用。Context 更新根本不经过这层比较，消费者被标记后必定重新渲染，props 是否变化无关紧要。

③ **中间层可以跳过**：不消费该 context 的中间组件不会被标记，可以完全不渲染。这是 Context 相对 props 透传的优势，更新影响面精确到消费者本身。

④ **影响面由订阅者决定**：所有读取同一 context 的组件都会更新，无法只更新其中一部分。这是 Context 的固有粒度限制，想细化只能拆分 context 或改用支持选择器订阅的外部状态库。

**【场景延伸】**
- 面试官问 memo 在 Context 场景还有用吗。答：有用，但只对 props 变化起作用，若组件同时订阅 context，仍需从拆分 context 入手。
- 面试官问能不能阻止某个消费者更新。答：不能，消费者一旦订阅就会被标记，只能把该组件移出 Provider 或改为通过 props 接收值。
- 面试官问 Context 更新会触发父组件重渲染吗。答：不会，只标记消费者，父组件若未订阅且自身状态未变则不会重渲染。

**【追问】**
- 同一个组件读取两个 context，其中一个变化会怎样？答：该组件重渲染一次，另一个 context 的值从缓存读取，不会重复触发。
- Provider 的 value 相等会广播吗？答：不会，React 用 `Object.is` 比较，相等则跳过整轮传播。

**【易错】** 认为给消费者加 `memo` 可以减少 Context 引起的重渲染，实际完全无效。

### 题目2：为什么 Provider 的 value 要用 useMemo 包起来？

**【标准答案】**
> 因为 value 按引用比较，对象字面量每次渲染都是新引用，会触发一轮无意义的全量消费者更新。

① **比较依据是引用**：React 用 `Object.is` 判断 Provider 的 value 是否变化。对象字面量即使内容完全相同，每次求值也是新引用，判定为变化。

② **广播成本与消费者数量成正比**：一次 value 变化会标记所有消费者重渲染，消费者越多、组件越重，浪费越大。父组件任意状态更新都会引发这轮广播，症状是「改一个无关状态，整页都卡」。

③ **`useMemo` 把引用与内容对齐**：依赖数组列出构成 value 的所有值，只有这些值变化时才生成新对象，引用变化与语义变化一一对应，广播次数降到最低。

④ **依赖数组必须写全**：漏写依赖会导致 value 该变时不变，消费者读到旧值。这类 bug 比多渲染更难排查，因为它表现为数据不更新而不是性能问题，所以宁可写全也不要图省事留空。

**【场景延伸】**
- 面试官问 value 是原始类型还需要 useMemo 吗。答：不需要，原始类型直接按值比较，没有引用问题。
- 面试官问把 value 提到组件外定义行不行。答：只有完全静态的 value 可以，涉及 state 的必须留在组件内并用 `useMemo`。
- 面试官问拆分读写 context 是否比 useMemo 更有效。答：两者解决不同问题，拆分解决「不该更新的组件被牵连」，`useMemo` 解决「不该广播的时候广播」，通常一起用。

**【追问】**
- Provider 嵌套时内层 value 变化会影响外层消费者吗？答：不会，内层只覆盖其子树内对该 context 的读取。
- 用 `useRef` 存 value 能避免广播吗？答：能避免，但消费者不会感知变化，等于放弃响应式，只适合命令式场景。

**【易错】** 只在最外层 Provider 加 `useMemo`，忽略了嵌套 Provider 与组件库内部的 Provider 同样需要。

### 题目3：Context 的性能优化有哪些手段，什么时候该换成状态库？

**【标准答案】**
> 优化手段有四种：稳定 value、按域拆分、读写分离、Provider 下沉；当需要按字段订阅或跨路由共享时，应换成支持选择器的状态库。

① **稳定 value**：用 `useMemo` 让引用变化与内容变化对齐，消除无意义广播。这是成本最低、收益最直接的一步，应作为默认动作。

② **按域拆分**：按变更原因把一个大 context 拆成多个，让切换语言不影响读主题的组件。拆分依据是「是否总是一起变化」，而不是按字段数量。

③ **读写分离**：把 setter 单独放进一个 value 恒定的 context，只写组件永不因状态变化而重渲染。这一招对表单类场景效果最明显。

④ **Provider 下沉**：把 Provider 放到真正需要的最小子树上，缩小影响面。Context 的粒度是「订阅即全量更新」，无法像选择器那样只订阅某个字段。当状态需要跨路由存活、或需要按字段精确订阅时，Context 的固有粒度就成了瓶颈，此时换 Zustand 这类支持选择器的方案更合适，代价是多一个外部依赖与一套约定。

**【场景延伸】**
- 面试官问 Context 能不能替代 Redux。答：能覆盖跨层级传值，但缺少中间件、时间旅行调试与细粒度订阅，状态复杂时会遇到性能天花板。
- 面试官问什么信号说明该换状态库了。答：消费者数量多且更新频繁、需要按字段订阅、需要在组件外读取状态，出现任意一条就该评估。
- 面试官问组件库为什么仍大量用 Context。答：主题、国际化这类低频变化、全局唯一的配置，用 Context 最轻，无需引入状态库。

**【追问】**
- 拆分 context 会不会导致 Provider 嵌套过深？答：会，可以用组合函数把多个 Provider 合并成一个包装组件，但内部仍是独立的 context。
- children 作为 prop 传入能优化什么？答：让 Provider 自身状态变化时不重建 children 元素，子树可跳过渲染。

**【易错】** 把 Context 当成状态管理方案，忽略它只提供传递能力，没有订阅粒度与中间件。

## 参考文档

- [React 官方文档：createContext](https://react.dev/reference/react/createContext)
- [React 官方文档：useContext](https://react.dev/reference/react/useContext)
- [React 官方文档：Passing Data Deeply with Context](https://react.dev/learn/passing-data-deeply-with-context)
- [React 官方文档：Scaling Up with Reducer and Context](https://react.dev/learn/scaling-up-with-reducer-and-context)
- [React 官方文档：memo](https://react.dev/reference/react/memo)
- [React 源码：packages/react-reconciler/src/ReactFiberNewContext.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberNewContext.js)

## 总结

Context 用一次注册换掉了逐层透传，代价是把更新路径从「props 比较」换成了「依赖集合标记」。理解这条路径，就能明白为什么 `memo` 在它面前无效，为什么 value 引用一抖就全量更新。

三处失效面可以合成一句话：`memo` 管输入，Context 管订阅，两者不在同一个判断维度上。想减少重渲染，只能从订阅关系下手，而不是给消费者加 `memo`。

工程上的顺序是固定的：先稳定 value，再按域拆分，再读写分离，最后下沉 Provider。四步做完仍有性能瓶颈，说明问题已经超出 Context 的能力范围，该考虑引入支持选择器订阅的状态库。这条边界划清了，选型就不会反复。
