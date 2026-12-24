# 深入前端: React18-Context 与状态库的职责边界

> Context 常被当成「React 自带的 Redux」，于是有人把整个应用状态塞进一个 Provider，最后发现任何一次更新都让半棵树重渲染。问题不在 Context 弱，而在用错了定位：它解决的是「怎么把值送到深处」，不是「怎么管住频繁变化的数据」。

## 纲要

- Context 的真实定位
  - 依赖注入，不是状态容器
  - 它解决的跨层级取值问题
- Context 的三条结构性限制
  - 没有选择器
  - 必须在 Provider 之内
  - 缺少调试与持久化能力
- Provider 的写法决定性能
  - value 引用必须稳定
  - 拆分 Context
  - Provider 单独定义与 children 隔离
- 一个真实组件库的主题实现
  - 默认值兜底与严格模式
  - 合并主题时的对象陷阱
- Context 够用的场景清单
- 必须下沉到状态库的判据
- 混合模式：Context 注入 store
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## Context 的真实定位

React 的数据流向是自上而下的，父组件通过 props 把值传给子组件。这条规则在层级浅的时候很自然，层级一深就变成灾难：根组件要给第五层的按钮传一个主题，中间三层组件都得接收并转发这个 props，它们自己根本不用。

Context 解决的就是这件事。它在树上开一个「通道」，任意深度的后代都能直接从通道里取值，不必经过中间的每一层。用官方的话说，它提供了一种在组件之间共享值的方式，而不必显式地通过组件树的每一层传递 props。

注意这个定义里的关键词是「共享值」，不是「管理状态」。Context 本身不存状态，它只是一个传递通道，值由 Provider 的调用方提供。真正的状态仍然是某个组件里的 `useState`，Context 只是把这个状态送到远处。

这个区别决定了两者的能力边界。既然 Context 不知道值是怎么来的，它也就无法提供选择器、无法做差量比较、无法记录变更历史。它只做一件事：值变了，通知所有消费者。

## Context 的三条结构性限制

### 没有选择器

`useContext` 消费的是整个 value。Provider 的 value 换了引用，所有消费者都会重渲染，不管你实际只用了 value 里的一个字段。

```tsx
const AppContext = createContext<AppState | null>(null);

function CartBadge() {
  const { cart } = useContext(AppContext)!; // 只关心 cart
  return <span>{cart.length}</span>;
}

function UserName() {
  const { user } = useContext(AppContext)!; // 只关心 user
  return <span>{user.name}</span>;
}
```

`cart` 变了，`UserName` 也会重渲染，因为两者读的是同一个 value 引用。要避免这一点，只能把 Context 拆成两个：一个装 `cart`，一个装 `user`。拆到字段级别就意味着 Provider 嵌套一堆，这是 Context 方案的天花板。

### 必须在 Provider 之内

`useContext` 只能读祖先 Provider 提供的值，拿不到「兄弟分支」或者「Provider 之外」的数据。想在事件回调、路由守卫、请求拦截器里读写状态，Context 完全帮不上忙。

状态库没有这个限制。store 是模块级对象，`getState()` 在组件外也能调，事件总线、工具函数、拦截器都能直接访问。这也是为什么「跨模块共享」的场景最终都会落到状态库上。

### 缺少调试与持久化能力

Context 没有 DevTools，看不到值的变化历史，不能时间旅行，也没有中间件机制。要加持久化，得自己在 Provider 里写 `useEffect` 读 `localStorage`；要加日志，得包一层自定义 Provider。

这些能力状态库默认就有，或者一个中间件就能接上。业务越复杂，这部分差距越明显。

| 维度 | Context | 状态库 |
|---|---|---|
| 传递方式 | 树上的通道 | 模块级 store |
| 更新粒度 | value 级，无选择器 | 选择器级 |
| 组件外访问 | 不支持 | 支持 |
| 调试工具 | 无 | DevTools |
| 持久化 | 自己写 | 中间件 |
| 异步 | 自己组织 | 内置或中间件 |
| 样板成本 | 极低 | 低到中 |
| 适合数据 | 低频、全局、只读为主 | 高频、复杂、可写 |

## Provider 的写法决定性能

同一个 Context，写法不同性能差一个量级。问题几乎都出在 value 的引用上。

```tsx
// 每次渲染都新建对象，所有消费者无条件重渲染
function BadProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState('light');
  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
```

`BadProvider` 自身因为别的原因重渲染时（比如父组件传了新 props），value 是一个新对象，`ThemeContext` 的所有消费者全部重渲染，哪怕 `theme` 一个字都没变。

修法有两种。值简单时把两个字段拆成两个 Context，各自只装一个值；值必须放一起时用 `useMemo` 稳定引用：

```tsx
function GoodProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState('light');
  const value = useMemo(() => ({ theme, setTheme }), [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
```

`setTheme` 的引用是稳定的，所以依赖只写 `theme`。这样 Provider 重渲染但 `theme` 没变时，value 还是老引用，消费者不动。

### 拆分 Context

主题与国际化是典型的两块独立数据，混在一个 Context 里，切换语言会让读主题的组件也重渲染。拆开之后各自独立：

```tsx
const ThemeContext = createContext<ThemeValue | null>(null);
const LocaleContext = createContext<LocaleValue | null>(null);

function Root({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <LocaleProvider>{children}</LocaleProvider>
    </ThemeProvider>
  );
}
```

拆分的判据是「这两块数据是否总是一起变化」。总是一起变，放一起反而减少一次遍历；各自独立变化，拆开收益明显。

### Provider 单独定义与 children 隔离

把 Provider 写成独立组件，不只是为了代码好看。如果 Provider 的 value 依赖某个状态，而这个状态由 Provider 自己持有，那么状态变化时 Provider 会重渲染。此时 `children` 是作为 props 传进来的 React 元素，引用没有变，React 会跳过对 `children` 的重新协调。

```tsx
function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState('light');
  const value = useMemo(() => ({ theme, setTheme }), [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
```

`children` 由外层创建，`ThemeProvider` 重渲染时拿到的还是同一个元素对象，React 直接复用之前的子树，只有真正消费 Context 的组件会重渲染。这就是「状态隔离」的实际效果，也是所有组件库都这么写的根本原因。

反例是把整棵树写在 Provider 的 JSX 里：

```tsx
// 不好：子树在 Provider 内部创建，每次渲染都重建
function Page() {
  const [theme, setTheme] = useState('light');
  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <Header />
      <Main />
      <Footer />
    </ThemeContext.Provider>
  );
}
```

`Header`、`Main`、`Footer` 是每次渲染新建的元素，React 会重新协调它们。子树被重建时，子组件会重新执行渲染并参与协调，成本是渲染加协调；只有 `memo` 或稳定的元素引用才能跳过，组件多的时候依然可观。

## 一个真实组件库的主题实现

组件库的主题系统是 Context 的标准用法：全局只有一个主题，几乎所有组件都要读，更新频率极低。下面是这类实现的骨架，去掉了业务命名。

```tsx
import { createContext, useContext, useMemo } from 'react';

export interface Theme {
  colorPrimary: string;
  radius: number;
}

export const DEFAULT_THEME: Theme = { colorPrimary: '#1677ff', radius: 6 };

export const ThemeContext = createContext<Theme | null>(null);

export function useSafeTheme(): Theme {
  return useContext(ThemeContext) || DEFAULT_THEME;
}

export function useTheme(): Theme {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('ThemeProvider 未挂载，组件无法读取主题');
  return ctx;
}

export function ThemeProvider({
  theme,
  inherit = true,
  children,
}: {
  theme?: Partial<Theme>;
  inherit?: boolean;
  children?: React.ReactNode;
}) {
  const parent = useSafeTheme();
  const merged = useMemo(
    () => ({ ...(inherit ? parent : DEFAULT_THEME), ...theme }),
    [parent, theme, inherit]
  );
  return <ThemeContext.Provider value={merged}>{children}</ThemeContext.Provider>;
}
```

这段代码里有四个设计决策值得学。

**默认值是 `null` 而不是默认主题。** 这样 `useContext` 能区分「没有 Provider」和「Provider 提供了默认值」两种情况，严格版本的 Hook 才能抛出有意义的错误。

**两个 Hook 分工。** `useSafeTheme` 在没 Provider 时回退到默认主题，供库内部组件使用，保证单独渲染一个按钮也不会崩；`useTheme` 在没 Provider 时抛错，供业务代码使用，让配置遗漏在开发阶段就暴露。

**合并用展开而不是 `Object.assign`。** `Object.assign(a, b)` 会修改 `a`，如果 `a` 是父级主题或默认主题对象，就会把全局默认值改掉，后续所有组件读到的都是被污染的默认主题。展开运算符生成新对象，没有这个风险。

**`inherit` 开关支持局部主题。** 某块区域要换主色，包一层 `ThemeProvider` 传 `theme` 即可，`inherit` 为真时在父主题基础上覆盖，为假时从默认主题开始。这是 Context 相对状态库的优势场景：嵌套 Provider 天然表达「作用域」。

## Context 够用的场景清单

判断标准是「低频、全局、以读为主」。满足这三条，Context 就够了，引入状态库只是增加依赖。

| 场景 | 是否适合 Context | 原因 |
|---|---|---|
| 主题、暗色模式 | 适合 | 全局只读，切换频率极低 |
| 国际化文案与语言 | 适合 | 同上，且常常整棵树都要读 |
| 当前登录用户 | 适合 | 登录态变化少，读多写少 |
| 路由上下文 | 适合 | 路由库自己就用 Context 实现 |
| 组件库全局配置 | 适合 | 初始化时确定，几乎不变 |
| 注入 store 实例 | 适合 | Context 只做依赖注入 |
| 购物车、订单等业务数据 | 不适合 | 高频写、需要派生与持久化 |
| 表单实时输入 | 不适合 | 每次击键都变，粒度太粗 |
| 跨模块共享的缓存 | 不适合 | 需要在组件外读写 |
| 需要撤销重做的编辑器状态 | 不适合 | 需要历史栈与命令模型 |

## 必须下沉到状态库的判据

有四条硬指标，命中任意两条就该换方案。

**更新频率。** 每秒都在变的数据放进 Context，等于每秒让所有消费者重渲染一次。即使消费者只用一个字段，也无法避免，因为 Context 没有选择器。

**写入位置。** 需要在事件回调之外（拦截器、工具函数、路由守卫）修改状态，Context 做不到，因为它只能通过 Provider 内部的 setter 写。

**派生复杂度。** 需要基于多块数据算派生值、需要缓存、需要选择器，Context 只能靠 `useMemo` 手工拼，拼到最后就是一个手写的状态库。

**运维能力。** 需要 DevTools、时间旅行、持久化、跨标签页同步、撤销重做，这些都是状态库或中间件已经解决的问题，自己实现成本远高于引入依赖。

反过来，如果只有「层级深」这一个理由，Context 就是正解。为了传一个值引入一个状态库，是把简单问题复杂化。

## 混合模式：Context 注入 store

真实项目里两者常常一起用，分工是：Context 负责「把东西送到位」，状态库负责「管住变化」。

```tsx
import { createContext, useContext, useRef } from 'react';
import { useStore } from 'zustand';
import { createStore, StoreApi } from 'zustand/vanilla';

interface CartState {
  items: { id: string; count: number }[];
  add: (id: string) => void;
}

type CartStore = StoreApi<CartState>;

const CartStoreContext = createContext<CartStore | null>(null);

export function CartStoreProvider({ children }: { children: React.ReactNode }) {
  const storeRef = useRef<CartStore>();
  if (!storeRef.current) {
    storeRef.current = createStore<CartState>()((set) => ({
      items: [],
      add: (id) =>
        set((s) => {
          const hit = s.items.find((i) => i.id === id);
          return hit
            ? { items: s.items.map((i) => (i.id === id ? { ...i, count: i.count + 1 } : i)) }
            : { items: [...s.items, { id, count: 1 }] };
        }),
    }));
  }
  return <CartStoreContext.Provider value={storeRef.current}>{children}</CartStoreContext.Provider>;
}

export function useCartStore<T>(selector: (s: CartState) => T): T {
  const store = useContext(CartStoreContext);
  if (!store) throw new Error('useCartStore 必须在 CartStoreProvider 内使用');
  return useStore(store, selector);
}
```

这个模式解决两个问题。第一，store 的生命周期跟随组件，页面卸载后状态自动销毁，不会残留脏数据。第二，SSR 时每个请求拿到独立实例，不会跨请求串数据。

代价是多了一层 Context，多了一个自定义 Hook。但这是「既想要 Context 的作用域，又想要状态库的粒度」时唯一干净的写法。

```mermaid
flowchart TB
    A["需要共享一份数据"] --> B{"更新频率高吗"}
    B -->|"低，初始化后基本不变"| C{"需要在组件外读写吗"}
    B -->|"高，每次交互都变"| D["状态库"]
    C -->|"不需要"| E["Context"]
    C -->|"需要"| D
    D --> F{"需要按页面销毁吗"}
    F -->|"需要"| G["createStore 加 Context 注入"]
    F -->|"不需要"| H["模块级全局 store"]
    E --> I{"value 引用稳定吗"}
    I -->|"不稳定"| J["useMemo 或拆分 Context"]
    I -->|"稳定"| K["直接使用"]
```

## API 速览

| API | 作用 | 关键点 |
|---|---|---|
| `createContext(default)` | 创建通道 | 默认值用 `null` 便于区分未配置 |
| `<Ctx.Provider value>` | 提供值 | value 引用变化会让全部消费者重渲染 |
| `useContext(Ctx)` | 读取值 | 读取整个 value，无选择器 |
| `React.use(Ctx)` | 条件读取 | React 19 起可在条件与循环中调用 |
| `useMemo` | 稳定 value | 依赖只写真正变化的字段 |
| `children` 透传 | 隔离子树 | Provider 重渲染不重建 children |
| `createStore` 加 Context | 作用域 store | 生命周期跟随组件，SSR 安全 |

## Demo 简单示例

主题用 Context，购物车用状态库，两者各司其职：主题切换只影响读主题的组件，购物车变更只影响读购物车的组件。

```tsx
import { createContext, useContext, useMemo, useState } from 'react';
import { create } from 'zustand';

interface ThemeValue {
  dark: boolean;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDark] = useState(false);
  const value = useMemo(() => ({ dark, toggle: () => setDark((d) => !d) }), [dark]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

function useThemeValue() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('缺少 ThemeProvider');
  return ctx;
}

const useCart = create<{ count: number; add: () => void }>((set) => ({
  count: 0,
  add: () => set((s) => ({ count: s.count + 1 })),
}));

function ThemeButton() {
  const { dark, toggle } = useThemeValue();
  console.log('ThemeButton render');
  return <button onClick={toggle}>{dark ? '切到浅色' : '切到深色'}</button>;
}

function CartButton() {
  const count = useCart((s) => s.count);
  const add = useCart((s) => s.add);
  console.log('CartButton render');
  return <button onClick={add}>购物车 {count}</button>;
}

export function App() {
  return (
    <ThemeProvider>
      <ThemeButton />
      <CartButton />
    </ThemeProvider>
  );
}
```

点主题按钮时只有 `ThemeButton` 打日志，点购物车时只有 `CartButton` 打日志。如果把购物车也塞进 `ThemeContext`，两个按钮会互相牵连，每次点击都一起重渲染。

## 项目难点与解决方案

### 难点一：一个 Context 装下所有全局状态，页面越用越卡

**现状**：项目初期为了省事，把用户、权限、主题、通知、购物车全放进一个 `AppContext`。随着功能增加，任何一次通知更新都让整页组件重渲染，低端机上明显掉帧。

**原因**：Context 的更新粒度是 value 引用级别。一个 value 里装十块数据，任何一块变化都会换掉整个 value，十块数据的消费者全部重渲染，与它们是否用到变化的那块无关。

**解法**：按「是否总是一起变化」拆成多个 Context，各自独立 Provider，value 各自用 `useMemo` 稳定。高频写入的部分（通知、购物车）下沉到状态库，Context 只保留主题、用户这类低频数据。

### 难点二：Provider 嵌套十几层，代码难以维护

**现状**：拆分 Context 之后，`App.tsx` 里出现一长串嵌套 Provider，每加一个功能就要往里插一层，顺序还有依赖关系，改一次要试半天。

**原因**：拆分解决了粒度问题，但没有解决组织问题。每个 Provider 都直接写在入口文件里，顺序与依赖散落在 JSX 结构中。

**解法**：抽一个 `AppProviders` 组件，把所有 Provider 收进去，用数组加 `reduce` 组合，或者直接写成一个组合组件，入口只引一个。有依赖关系的 Provider 在组合组件内部固定顺序，业务代码不再关心嵌套结构。

### 难点三：Context 的值没变，消费者却在重渲染

**现状**：给 Provider 传了一个内联对象 `value={{ theme, setTheme }}`，父组件因为无关状态重渲染时，所有主题消费者跟着重渲染，Profiler 里能看到大量无效更新。

**原因**：内联对象每次渲染都是新引用，Context 用 `Object.is` 比较 value，引用变了就通知全部消费者。这不是 Context 的缺陷，是 value 不稳定。

**解法**：用 `useMemo` 包住 value，依赖只写真正参与构成的字段；或者把 value 拆成多个 Context，每个只装一个值。判断是否稳定可以用一个简单办法：在 Provider 里 `console.log(value)`，看对象是否每次都是新的。

## 面试考点精讲

### 题目1：Context 和状态管理库的本质区别是什么？

**【标准答案】**
> Context 是依赖注入通道，负责把值送到任意深度；状态库是状态容器，负责管理变化、通知与派生。前者解决「怎么传」，后者解决「怎么管」。

① **定位不同**：Context 本身不持有状态，值由 Provider 的调用方提供，它只做透传。状态库自己持有状态，提供读写接口、订阅机制与派生能力。把 Context 当状态库用，等于只用了它最弱的那部分能力。

② **粒度不同**：`useContext` 消费整个 value，value 引用一变，所有消费者重渲染，没有选择器。状态库普遍支持选择器加相等性比较，可以做到「只有用到的那一片变了才渲染」。

③ **能力不同**：Context 没有 DevTools、没有时间旅行、没有中间件、没有持久化，也不能在组件树之外读写。状态库这些通常开箱即有，或者一个中间件就能接上。

④ **取舍**：Context 的样板成本几乎为零，适合主题、国际化、登录用户这类低频只读数据，还能用嵌套 Provider 天然表达作用域。状态库适合高频可写、跨模块共享、需要派生与调试的数据。判断标准是「更新频率加写入位置」，而不是「数据量大不大」。

**【机制串联】**
Provider 提供 value → 消费者通过 `useContext` 订阅 → value 引用变化 → React 标记所有消费者重渲染 → 无选择器可用，只能靠拆分或 memo 缓解。

**【场景延伸】**
- 面试官问 Context 能不能替代 Redux。答：低频只读场景可以，高频写入与需要调试、持久化、派生计算的场景不行。
- 面试官问为什么 Context 没有选择器。答：它的设计目标是透传而非管理，不记录字段级依赖，自然无法做字段级比较。
- 面试官问嵌套 Provider 有什么意义。答：表达作用域，内层覆盖外层，适合局部换主题或局部换语言。

**【追问】**
- Context 的 value 变化一定导致重渲染吗？答：消费者一定重渲染，非消费者不受影响，除非父组件本身重渲染带着它们一起。
- 用 `memo` 能挡住 Context 更新吗？答：不能，`memo` 只挡 props 变化，Context 更新会绕过它直接触发消费者。
- React 19 的 `use` 有什么不同？答：可以在条件和循环里读取 Context，规则比 `useContext` 宽松，但粒度问题没变。

**【易错】** 以为给消费者包一层 `memo` 就能避免 Context 更新带来的重渲染，实际上 `memo` 对 Context 无效。

### 题目2：为什么 Provider 的 value 要用 useMemo，什么情况下必须拆 Context？

**【标准答案】**
> value 是内联对象时每次渲染都是新引用，会让所有消费者无条件重渲染；当 value 里的字段各自独立变化时，拆 Context 比 memo 更彻底。

① **引用即信号**：Context 用 `Object.is` 比较新旧 value。对象字面量每次创建都是新引用，即使内容完全相同，也会被判定为变化。Provider 因为父组件更新而重渲染时，这次「假变化」会传导给所有消费者。

② **memo 的边界**：`useMemo` 能稳定引用，但把多个独立字段绑在一个 value 里时，任一字段变化都会让整个 value 变，其他字段的消费者仍然被牵连。这时代价是「每次变化都多渲染一批无关组件」。

③ **拆分的判据**：字段是否总是一起变化。主题与语言各自独立，拆开后切换语言不影响读主题的组件；表单的多个字段常常一起提交，放一起反而少一次遍历。拆到字段级别会让 Provider 嵌套过深，需要配合组合组件收口。

④ **成本**：拆 Context 增加 Provider 数量与代码量，也增加了「忘挂某个 Provider 导致运行时报错」的概率。所以拆分应该由实测驱动，先用 Profiler 确认存在无效重渲染，再拆，不要一开始就按字段拆到极致。

**【机制串联】**
Provider 重渲染 → value 若为新引用 → 全部消费者标记更新 → 各自重渲染 → Profiler 出现无效更新 → 用 `useMemo` 稳定或拆 Context 收敛范围。

**【场景延伸】**
- 面试官问 value 里放函数要不要 memo。答：`useState` 的 setter 引用天然稳定，自定义函数需要 `useCallback` 或放进 ref。
- 面试官问拆 Context 后 Provider 太多怎么办。答：抽一个组合组件统一挂载，入口只引一个，内部顺序固定。
- 面试官问 Context 能不能配合状态库用。答：能，常见做法是 Context 注入 store 实例，数据订阅交给状态库。

**【追问】**
- 不拆 Context 还有别的办法吗？答：把 value 拆成多个 Context 是最彻底的，其次是让消费者只读自己需要的子 Provider。
- `useMemo` 依赖写错会怎样？答：依赖漏写会用到旧值，依赖多写会频繁重算，两者都会让 memo 失效。
- 子组件用 `useContext` 会不会因为父组件重渲染而多渲染一次？答：会，父组件重渲染会带着子树协调，除非子树通过 `children` 或 `memo` 隔离。

**【易错】** 把 `value={{ theme, setTheme }}` 写成内联对象，然后疑惑为什么加了 Context 之后页面更卡。

### 题目3：一个中后台项目，哪些状态该放 Context，哪些该放状态库？

**【标准答案】**
> 低频只读、全局唯一、需要按作用域覆盖的放 Context；高频可写、跨模块共享、需要派生与调试的放状态库。

① **Context 侧**：主题与暗色模式、国际化语言包、当前登录用户与权限码、组件库全局配置、路由上下文。这些数据初始化后很少变化，读多写少，且常常需要「局部覆盖」，嵌套 Provider 正好表达这个语义。

② **状态库侧**：购物车、订单草稿、消息通知、协同编辑的文档状态、需要跨页面保留的筛选条件。这些数据写入频繁、多个模块同时读写、需要选择器控制重渲染，还需要持久化或 DevTools 排查。

③ **混合侧**：页面级状态用 `createStore` 加 Context 注入，随页面卸载销毁；全局 store 用模块级单例。Context 只负责「把 store 送到位」，不承载数据本身，这样既有作用域又有细粒度。

④ **判据与代价**：判断只需两问，更新频率高不高，要不要在组件外读写。两问都否，Context 足够，引入状态库只是增加依赖与心智负担；任一为是，就该下沉。代价是状态库带来额外的包体积与团队约定，收益是可预期的性能与可维护性。

**【机制串联】**
列出全局状态 → 标注更新频率与写入位置 → 低频只读归 Context → 高频可写归 store → 需要作用域的用 Context 注入 store → 用 Profiler 验证重渲染范围。

**【场景延伸】**
- 面试官问权限数据放哪。答：放 Context，登录后基本不变，且全站只读，用状态库反而增加无谓的通知成本。
- 面试官问通知未读数放哪。答：放状态库，轮询或推送会高频更新，且需要角标、列表、弹窗多处订阅不同切片。
- 面试官问表单状态放哪。答：优先组件本地状态，跨步骤表单才考虑状态库，绝不放进全局 Context。

**【追问】**
- 主题需要支持局部覆盖怎么办？答：嵌套 `ThemeProvider`，内层基于外层合并，`inherit` 控制是否继承。
- 登录用户变化需要清空购物车怎么办？答：让购物车 store 订阅用户变化并重置，或在登出 action 里统一清理，不要在组件里手动对齐。
- 状态库会不会让首屏变大？答：会带来几 KB 到十几 KB 的体积，取舍取决于状态复杂度，简单场景 Context 更划算。

**【易错】** 把表单的每次击键都写进全局 Context，导致整页组件跟着输入抖动。

## 参考文档

- [React 官方文档：Context](https://react.dev/learn/passing-data-deeply-with-context)
- [React 官方文档：useContext](https://react.dev/reference/react/useContext)
- [React 官方文档：useMemo](https://react.dev/reference/react/useMemo)
- [React 官方文档：memo 与 Context 的关系](https://react.dev/reference/react/memo)
- [React 19：use](https://react.dev/reference/react/use)
- [Redux 官方 FAQ：Context 与 Redux 的取舍](https://redux.js.org/faq/general)
- [Zustand：在 React 之外使用 store](https://zustand.docs.pmnd.rs/guides/practice-with-no-store-actions)

## 总结

Context 是通道，状态库是容器。通道解决「怎么把值送到第五层」，容器解决「值怎么变、谁该知道、怎么调试」。

Context 的硬限制只有一条：value 变了，所有消费者都重渲染。围绕这条限制衍生出三种写法：value 用 `useMemo` 稳定、按变化边界拆 Context、Provider 单独定义并用 `children` 隔离子树。

选型只需两问：更新频率高不高，要不要在组件外读写。都不高就用 Context，任一为是就下沉。需要作用域时，用 Context 注入一个 `createStore` 实例，把两者的优势拼起来。
