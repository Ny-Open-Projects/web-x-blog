# 深入前端: React18-Zustand 的选择器订阅与重渲染粒度

> 状态库的性能问题几乎都不是「状态太大」，而是「订阅太粗」。同一个 store 里放十个字段，改其中一个，九个不相干的组件跟着重渲染，这才是页面卡顿的常见来源。Zustand 把控制权交给 selector 和相等性函数，写对了是精准打击，写错了就是一个都不省。

## 纲要

- 全局状态引发的重渲染风暴
  - 订阅粒度过粗
  - 引用比较失效
- Zustand 的最小结构
  - `create` 与 `set`、`get`
  - 无 Provider 的全局单例
  - vanilla 层与 react 层的分工
- selector 是怎么工作的
  - `useSyncExternalStore` 的快照契约
  - 每次渲染都调用 selector
  - 默认 `Object.is` 比较
- 相等性函数的两种用法
  - 第二参数传 `shallow`（v4 及以前）
  - `useShallow` 包裹返回对象的 selector（v5 起只能用这一种）
- 重渲染粒度的实测与取舍
  - 单值选择与多值选择
  - actions 的引用稳定性
- 不触发渲染的订阅
  - `subscribe` 做副作用
  - `subscribeWithSelector` 中间件
- 常见坑位与修复
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## 全局状态引发的重渲染风暴

先看一个具体的失败场景。store 里有 `user`、`cart`、`theme`、`notifications` 四块数据，页面上有头像、购物车角标、主题切换按钮、消息列表四个组件。四个组件都用同一个 Hook 读 store 的整个对象：

```ts
const state = useStore(); // 读整个 store
```

这时任何一个字段变化，四个组件全部重渲染。用户点一下主题切换，消息列表跟着重算一遍；加一件商品，头像组件也重渲染一次。数据量小的时候看不出来，列表长、组件重的时候就是明显的卡顿。

更隐蔽的一种是「以为选了切片，其实每次都新建对象」：

```ts
const { name, avatar } = useStore((s) => ({ name: s.user.name, avatar: s.user.avatar }));
```

这段代码每次执行都返回一个新对象，`Object.is` 比较必然为假，于是每次 store 变化都会让这个组件重渲染，哪怕 `name` 和 `avatar` 一个字都没改。这不是 Zustand 的问题，是选择器返回了不稳定引用，任何基于引用比较的库都会这样。

还有一种是 store 设计问题：把「每帧都在变」的值（鼠标位置、滚动偏移、输入框实时值）和「低频业务数据」放在同一个 store 里。前者高频触发通知，后者跟着被唤醒，粒度再细也救不回来，正确做法是拆成两个 store。

## Zustand 的最小结构

Zustand 的核心只有一个函数 `create`，它接收一个初始化函数，返回一个 Hook。初始化函数拿到 `set` 与 `get`，返回状态对象。

```ts
import { create } from 'zustand';

interface BearState {
  bears: number;
  increase: (by: number) => void;
  reset: () => void;
}

export const useBearStore = create<BearState>((set, get) => ({
  bears: 0,
  increase: (by) => set((state) => ({ bears: state.bears + by })),
  reset: () => set({ bears: 0 }),
}));
```

这段代码里没有 Provider，没有 action 常量，没有 reducer。`useBearStore` 本身就是一个 Hook，同时也是 store 实例，挂着 `getState`、`setState`、`subscribe` 几个方法。

`set` 支持两种写法。传对象时做浅合并，只覆盖给出的字段；传函数时拿到当前状态，返回要合并的片段。要整体替换状态用 `set(next, true)`，第二个参数 `replace` 为真时不合并。

`get` 用来在 action 内部读其他字段。比如「加一只熊但同时不超过十只」：

```ts
increase: (by) => {
  const next = get().bears + by;
  set({ bears: Math.min(next, 10) });
},
```

这个写法在读和写之间没有原子性保证，中间可能被别的 `set` 插入。需要严格原子性的场景（比如计数器并发自增）要在 `set` 的函数式写法里完成计算：

```ts
increase: (by) => set((state) => ({ bears: Math.min(state.bears + by, 10) })),
```

### vanilla 层与 react 层的分工

Zustand 的包结构分两层。`zustand/vanilla` 提供与框架无关的 `createStore`，内部就是「一个状态对象 + 一个监听器集合」。`zustand` 提供 React 绑定，把 vanilla store 包成 Hook。

这个分层解释了三个现象。第一，store 可以在 React 之外使用，比如在路由守卫、请求拦截器里直接 `useBearStore.getState()` 读值。第二，SSR 时每个请求可以创建一个独立 store，避免跨请求污染。第三，React Native、Vue 适配器都只是换了一层绑定，核心状态逻辑不变。

```ts
import { createStore } from 'zustand/vanilla';

export const bearStore = createStore<BearState>()((set) => ({
  bears: 0,
  increase: (by) => set((s) => ({ bears: s.bears + by })),
  reset: () => set({ bears: 0 }),
}));
```

vanilla store 的接口很朴素：`getState`、`setState`、`subscribe`、`getInitialState`。`subscribe` 返回取消订阅的函数，React 绑定层就是靠它接到 `useSyncExternalStore` 上的。

## selector 是怎么工作的

React 18 提供了一个专门给外部状态库用的 Hook：`useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)`。它要求 `getSnapshot` 在状态没变时必须返回同一个引用，否则会陷入无限循环。Zustand 的 Hook 就是把 `selector(state)` 当作快照传进去（这是 v5 的实现；v4 走 `useSyncExternalStoreWithSelector`，selector 与相等函数分别传入）。

```mermaid
flowchart TB
    A["组件调用 useStore(selector)"] --> B["useSyncExternalStore 注册订阅"]
    B --> C["getSnapshot 执行 selector(state)"]
    C --> D{"与上次快照 Object.is 相等"}
    D -->|"相等"| E["不重渲染"]
    D -->|"不等"| F["标记该组件重渲染"]
    G["store.setState 触发"] --> H["遍历 listeners"]
    H --> I["每个订阅各自执行 getSnapshot"]
    I --> D
    E --> J["其他订阅者继续比较"]
    F --> J
```

关键在「每个订阅各自执行 getSnapshot」这一步。十个组件订阅同一个 store，状态变化时十个 `getSnapshot` 都会跑一遍，但只有返回值变化的那些会重渲染。这就是细粒度订阅的全部机制，没有魔法，靠的是「选择器返回什么」和「怎么比较」。

selector 在每次渲染时都会执行，包括与 store 无关的父组件重渲染。所以 selector 必须是纯函数、必须是廉价计算。在里面做 `filter` 加 `sort` 加 `reduce` 遍历上万条数据，等于每次渲染都重算一次，性能问题从重渲染转移到了计算。

```ts
// 好：只取一个标量
const count = useStore((s) => s.count);

// 好：只取一个稳定引用
const user = useStore((s) => s.user);

// 差：每次返回新数组
const doneList = useStore((s) => s.list.filter((t) => t.done));

// 差：每次返回新对象
const view = useStore((s) => ({ count: s.count, step: s.step }));
```

后两种写法有两种修法：把派生结果放进 store 里用 action 维护，或者用 `useShallow` 做浅比较，或者把派生计算挪到 `useMemo` 里，只对稳定的源数据做订阅。

## 相等性函数的两种用法

默认比较是 `Object.is`。对数字、字符串、布尔、以及引用稳定的对象，这就够了。对「每次新建但内容一样」的值，需要换比较方式。

第一种写法是给 Hook 传第二个参数，这是 v4 及以前的写法：

```ts
import { shallow } from 'zustand/shallow';

const { count, step } = useStore((s) => ({ count: s.count, step: s.step }), shallow);
```

`shallow` 做一层比较：对象的每个 key 用 `Object.is` 比，数组的每个下标用 `Object.is` 比。嵌套对象只比到第一层，深层变化检测不到，这是它的边界。v5 已移除第二参数，`useStore` 的签名只剩 `(api, selector)`；这时再传 `shallow` 会被静默忽略，浅比较完全失效。

第二种写法是用 `useShallow` 包裹选择器。它的作用是把这个选择器的结果缓存起来，浅比较相等时复用上一次的引用：

```ts
import { useShallow } from 'zustand/react/shallow';

const { count, step } = useStore(
  useShallow((s) => ({ count: s.count, step: s.step }))
);
```

两种写法在 v4 里效果接近，区别在语义与版本兼容：v4 的相等函数是 Hook 的第二参数，v5 已移除第二参数，只能用 `useShallow`。`useShallow` 是 Hook，只能在组件/自定义 Hook 顶层调用；同一个组件里可以对多个不同选择器分别使用。新项目优先用 `useShallow`。

| 选择器返回 | 比较方式 | 结果 |
|---|---|---|
| 数字、字符串、布尔 | 默认 `Object.is` | 值变才渲染 |
| 稳定引用的对象 | 默认 `Object.is` | 引用变才渲染 |
| 每次新建的对象 | 默认 `Object.is` | 每次都渲染 |
| 每次新建的对象 | `shallow` | 字段变才渲染 |
| 每次新建的数组 | `shallow` | 元素变才渲染 |
| 嵌套两层的对象 | `shallow` | 只比第一层，深层变化漏掉 |

## 重渲染粒度的实测与取舍

把同一个 store 拆成两个组件，一个读 `name`，一个读 `age`，在各自组件里打日志，然后分别改两个字段。会看到「只改 age 时，只有 age 组件打日志」，name 组件完全不动。把两个组件挂到同一 store、各自打日志即可对照验证：只改 age 时只有 age 组件出日志，同一个 store 上不同选择器互不影响。

这里有三个取舍要讲清楚。

**选择器越窄越好，但不是越碎越好。** 一个组件需要三个字段，写三次单值订阅会让这个组件注册三个订阅，每次 store 变化要跑三次选择器；写一次 `useShallow` 只注册一个订阅，跑一次浅比较。字段少、变化频率差异大时分开写更好，字段多且经常一起变时合并写更好。

**actions 要放在 store 里，不要放在组件里现造。** 组件里写 `onClick={() => setCount(count + 1)}` 依赖 `count`，`count` 变了回调就变，传给子组件会导致子组件重渲染。把 action 定义在 store 里，引用永久稳定，子组件可以安全 `memo`。

**不同更新频率的状态拆不同 store。** 鼠标坐标、滚动位置这类每帧都变的值单独一个 store，业务数据一个 store。混在一起时，高频 store 的通知会带着低频订阅者一起唤醒，选择器写得再准也挡不住通知本身的开销。

```mermaid
flowchart LR
    A["高频 store：滚动位置"] --> B["订阅者：进度条"]
    C["业务 store：列表数据"] --> D["订阅者：列表项"]
    E["业务 store：用户信息"] --> F["订阅者：头像"]
    B --> G["每帧更新，只影响自己"]
    D --> H["数据变才更新"]
    F --> H
```

## 不触发渲染的订阅

有些逻辑需要「知道状态变了」但「不需要重渲染」，比如埋点上报、日志、同步到 localStorage、驱动 canvas 重绘。这时用 `subscribe` 而不是 Hook。

```ts
const unsub = useStore.subscribe((state, prev) => {
  if (state.theme !== prev.theme) {
    document.documentElement.dataset.theme = state.theme;
  }
});
```

回调拿到新状态与旧状态，自己做差异判断。返回值是取消订阅函数，组件卸载时要调，否则会一直持有引用，造成泄漏。

如果只想在某个切片变化时收到通知，用 `subscribeWithSelector` 中间件，它扩展了 `subscribe` 的签名，允许传选择器和相等性函数：

```ts
import { subscribeWithSelector } from 'zustand/middleware';

const useStore = create<State>()(
  subscribeWithSelector((set) => ({ count: 0, step: 1, inc: () => set((s) => ({ count: s.count + s.step })) }))
);

const unsub = useStore.subscribe(
  (s) => s.count,
  (count, prevCount) => console.log('count 从', prevCount, '变为', count)
);
```

这个能力在「状态变化触发动画」「跨 iframe 同步」这类场景里很有用，因为它完全绕开了 React 的渲染流程。

## 常见坑位与修复

第一个坑是选择器返回新对象却不加浅比较。在 v5 里，控制台的典型报错是「getSnapshot 的结果应该被缓存以避免无限循环」——v5 的选择器结果就是快照，返回新对象才会触发这个告警。修复方式是 `useShallow` 或改成多次单值订阅。

第二个坑是把派生数据放进选择器里算。`useStore((s) => s.list.filter(...))` 每次渲染都新建数组，既触发重渲染又重复计算。修复方式是把过滤结果存进 store，或者在组件里用 `useMemo` 基于稳定源数据算。

第三个坑是在 store 里放非序列化或频繁变化的值。函数、类实例、DOM 节点放进去会让 devtools 的持久化失效；高频值放进去会让所有订阅者被频繁唤醒。

第四个坑是 SSR 下用全局单例 store。服务端进程被多个请求共享，一个请求改了状态，另一个请求会读到脏数据。修复方式是每个请求创建一个 store 实例，通过 Provider 或请求上下文注入。

第五个坑是忘记取消 `subscribe`。在 `useEffect` 里订阅却不返回 `unsub`，组件卸载后回调仍然执行，引用了已卸载组件的状态，轻则报警告，重则内存泄漏。

| 坑 | 现象 | 修法 |
|---|---|---|
| 选择器返回新对象 | 每次都渲染、可能无限循环 | `useShallow` 或改单值订阅 |
| 选择器里做重计算 | 渲染耗时高 | 派生值入 store 或用 `useMemo` |
| 高频值混入业务 store | 全局频繁唤醒 | 拆独立 store |
| SSR 用全局单例 | 请求间数据串味 | 按请求创建 store |
| 订阅未取消 | 内存泄漏、卸载后仍执行 | 返回并调用 `unsub` |

## API 速览

| API | 作用 | 关键点 |
|---|---|---|
| `create(fn)` | 创建 store 与 Hook | 无 Provider，模块级单例 |
| `set(partial)` / `set(fn)` | 更新状态 | 默认浅合并，第二参数为真时替换 |
| `get()` | 读当前状态 | 读写在函数式 `set` 里才原子 |
| `useStore(selector)` | 订阅切片 | 默认 `Object.is` 比较 |
| `useShallow(selector)` | 浅比较选择器 | 返回对象或数组时用 |
| `subscribe(listener)` | 不触发渲染的订阅 | 返回取消函数 |
| `subscribeWithSelector` | 按切片订阅 | 中间件，支持选择器与相等函数 |
| `createStore`（vanilla） | 无框架 store | SSR 每请求一个实例 |

## Demo 简单示例

一个用户面板：头像只订阅 `name`，计数器只订阅 `count`，两者互不干扰；再加一个用 `useShallow` 订阅两个字段的摘要条，以及一个用 `subscribe` 写 `localStorage` 的同步逻辑。

```tsx
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

interface State {
  name: string;
  count: number;
  step: number;
  inc: () => void;
  rename: (name: string) => void;
}

const useStore = create<State>((set) => ({
  name: '张三',
  count: 0,
  step: 1,
  inc: () => set((s) => ({ count: s.count + s.step })),
  rename: (name) => set({ name }),
}));

function Avatar() {
  const name = useStore((s) => s.name);
  console.log('Avatar render');
  return <span>当前用户：{name}</span>;
}

function Counter() {
  const count = useStore((s) => s.count);
  const inc = useStore((s) => s.inc);
  console.log('Counter render');
  return <button onClick={inc}>计数 {count}</button>;
}

function Summary() {
  const { count, step } = useStore(useShallow((s) => ({ count: s.count, step: s.step })));
  console.log('Summary render');
  return <span>每次加 {step}，当前 {count}</span>;
}

useStore.subscribe((s) => {
  localStorage.setItem('demo-count', String(s.count));
});

export function Panel() {
  const rename = useStore((s) => s.rename);
  return (
    <div>
      <Avatar />
      <Counter />
      <Summary />
      <button onClick={() => rename('李四')}>改名</button>
    </div>
  );
}
```

点「计数」时只有 `Counter` 与 `Summary` 打日志，`Avatar` 不动；点「改名」时只有 `Avatar` 打日志。把 `Summary` 的 `useShallow` 去掉，它会跟着每一次计数变化重渲染，日志就多了一行。

把 `inc` 从 store 里挪到组件内联函数，`Counter` 的按钮每次都会拿到新回调，如果再把这个回调传给 `memo` 子组件，子组件的优化立刻失效。这是「actions 要放 store」的现实原因。

## 项目难点与解决方案

### 难点一：改了状态，无关组件全部重渲染

**现状**：主题切换按钮点一下，页面里十几个组件都重渲染，Profiler 里一片红。

**原因**：组件用 `useStore()` 不带选择器读取整个状态对象。任何字段变化都会让快照引用变化，所有订阅者一起重渲染。这不是 Zustand 的默认行为有问题，是不带选择器就等于订阅全部。

**解法**：每个组件只订阅自己用到的切片，对象用 `useShallow`。改完后可以用 React DevTools 的 highlight updates 验证：点主题按钮时只有主题相关组件闪。

### 难点二：选择器返回数组，控制台报无限循环

**现状**：把 `useStore((s) => s.list.filter(...))` 用在列表页，页面直接卡死，控制台刷 v5 的「结果应该被缓存」告警。

**原因**：在 v5 中 `getSnapshot` 就是 `selector(api.getState())`，`filter` 每次返回新数组，`Object.is` 比较永远为假，React 认为快照一直在变，于是不断重渲染并重新调用选择器，形成循环。v4 经由 `useSyncExternalStoreWithSelector` 不会触发这条告警，只是每次变化多渲染一次。

**解法**：要么把过滤结果存进 store 由 action 维护，要么在组件里先订阅原始 `list`，再用 `useMemo` 做过滤。前者适合过滤条件固定的场景，后者适合条件由组件本地状态控制的场景。

### 难点三：SSR 下用户数据串了

**现状**：本地开发正常，上线后偶尔出现 A 用户看到 B 用户名字的情况，刷新又好了。

**原因**：store 是模块级单例，服务端进程常驻，多个请求共享同一个实例。请求 A 写入用户信息后，请求 B 渲染时读到的还是 A 的数据。

**解法**：不要用 `create` 创建的全局 Hook 直接服务端渲染。改成每个请求调用一次 `createStore` 生成独立实例，通过 React Context 注入，客户端再复用一个实例。客户端首屏要与服务端状态一致，还需要把服务端状态序列化后注入，避免水合不一致。

## 面试考点精讲

### 题目1：Zustand 的 selector 是怎么做到细粒度更新的？

**【标准答案】**
> 每个组件用选择器把整个 store 裁成自己关心的那一小片，状态变化时各自重算快照，只有引用变化的组件才进入渲染。

① **快照契约**：Zustand 的 Hook 底层是 `useSyncExternalStore`，它要求 `getSnapshot` 在状态没变时返回同一个引用。Zustand 把 `selector(state)` 的结果当作快照，因此选择器返回什么，决定了这个组件「认为状态有没有变」。

② **各自比较**：一次 `setState` 会遍历所有订阅者，每个订阅者用自己的选择器算一遍新快照，再用 `Object.is` 与上次比较。十个组件订阅同一个 store，可能只有一个真正重渲染，另外九个只花了一次选择器调用的成本。

③ **比较策略可换**：默认 `Object.is` 对「每次新建对象」的选择器失效，此时要用 `shallow` 或 `useShallow` 做一层浅比较。浅比较只比第一层，嵌套结构需要更深比较或改变状态形状。

④ **代价与边界**：选择器在每次渲染时都会执行，重计算会抵消订阅粒度带来的收益；通知本身仍要遍历全部订阅者，所以高频状态应拆独立 store，避免无差别唤醒。粒度优化的本质是「少渲染 + 轻计算」，缺一不可。

**【机制串联】**
`setState` 合并新状态 → 遍历 listeners → 每个订阅执行 `selector(state)` → `Object.is` 或浅比较 → 变化的组件标记重渲染 → React 提交。

**【场景延伸】**
- 面试官问为什么不能直接读整个 store。答：读整个对象等于订阅全部字段，任何字段变化都会让快照引用变化，所有消费者一起重渲染。
- 面试官问浅比较能比到第几层。答：只比第一层，嵌套对象内部变化检测不到，需要展平状态或改用更深比较。
- 面试官问选择器里能不能做请求。答：不能，选择器会在每次渲染时执行，必须纯且廉价，副作用应放到 action 或 `subscribe` 里。

**【追问】**
- `useShallow` 和第二参数 `shallow` 有什么区别？答：v4 里效果接近，前者是 Hook 形态更符合 Hooks 规则；v5 已移除第二参数，`shallow` 会被静默忽略，只能用 `useShallow`，新项目优先前者。
- 选择器返回函数会怎样？答：函数引用稳定就只渲染一次，但如果每次新建箭头函数，等于每次都在变，会持续重渲染。
- 为什么通知要遍历全部订阅者？答：store 不知道每个订阅关心什么，只能让各自算一遍快照再比较，这是选择器模式的固有成本。

**【易错】** 用 `filter` 或对象字面量做选择器却不加浅比较，导致每次渲染都重渲染，严重时无限循环。

### 题目2：Zustand 和 Redux 在使用与性能上有什么差别？

**【标准答案】**
> Redux 强调可预测的单一数据流与中间件生态，Zustand 强调最小 API 与订阅粒度；两者都能做细粒度更新，差别在样板成本与约束强度。

① **模型一致**：两者都是单一 store、不可变更新、通过 action 或 set 修改。Redux 用 reducer 纯函数算新状态，Zustand 用 `set` 合并片段，本质都是「用新对象替换旧对象」触发通知。

② **样板差异**：Redux 需要 action 常量、action creator、reducer、Provider、`useSelector`/`useDispatch`；Zustand 一个 `create` 就完成定义，Hook 直接可用，不需要 Provider。老版本 Redux 的 `connect` 与 `mapStateToProps` 进一步放大了这个差距。

③ **粒度机制**：Redux 的 `useSelector` 也是默认引用比较，同样需要 `shallowEqual`；Zustand 把相等性函数放在 Hook 第二参数或 `useShallow` 上，写法更直接。两者在「选择器返回新对象」这个坑上是完全一样的。

④ **生态与取舍**：Redux 有 DevTools 时间旅行、成熟中间件、严格的风格指南，适合多人协作的大型项目；Zustand 轻、快、灵活，适合中小项目和局部状态，但缺少强制约束，团队不规范时容易写出散乱的 store。选择依据是「约束带来的协作收益是否大于样板成本」。

**【机制串联】**
定义 store → 组件订阅切片 → 修改触发通知 → 选择器重算 → 引用比较 → 变化则渲染。

**【场景延伸】**
- 面试官问 Zustand 需不需要 Provider。答：不需要，store 是模块级单例；SSR 场景要按请求创建实例时才需要 Context 注入。
- 面试官问 Zustand 能不能做时间旅行调试。答：配合 `devtools` 中间件可以做 action 记录与回放，能力弱于 Redux DevTools 的完整快照。
- 面试官问大型项目选哪个。答：团队大、状态流转复杂、需要审计与回放选 Redux Toolkit；状态边界清晰、追求开发效率选 Zustand。

**【追问】**
- Zustand 的 store 能放在 React 外面用吗？答：能，`getState`、`setState`、`subscribe` 都可以在组件外调用。
- 两者的不可变要求一样吗？答：一样，都要替换引用才能触发更新，Zustand 可以用 `immer` 中间件获得草稿写法。
- 为什么 Zustand 的通知成本更低？答：没有 action 派发链路与中间件链，`setState` 直接合并并通知，路径更短。

**【易错】** 以为 Zustand 天生比 Redux 快，实际上选择器写错时两者的重渲染表现一模一样。

### 题目3：什么时候该拆 store，什么时候该合并？

**【标准答案】**
> 按「更新频率」和「消费关系」拆：频率差一个数量级的必须拆，经常一起读写的合并，跨模块共享的独立成域。

① **按频率拆**：滚动位置、鼠标坐标、输入框实时值这类每帧或每次击键都变的状态，与用户信息、配置、列表数据这类低频状态混在一起时，高频通知会反复唤醒低频订阅者。拆开后高频 store 的通知范围被限制在真正关心它的组件里。

② **按消费关系合并**：同一个页面里经常一起读、一起改的字段应该放同一个 store。拆得过碎会让一次业务操作触发多次通知，组件之间还要处理时序，反而更难维护。

③ **按生命周期拆**：页面级状态（当前筛选条件、分页游标）与全局状态（登录用户、主题）生命周期不同，前者应该随页面卸载而销毁，放全局 store 会残留脏数据。用局部 store 或组件状态承载页面级数据。

④ **按模块边界拆**：不同业务域各自一个 store，跨域只通过公开的 action 交互，不直接读写对方的内部字段。这样拆的代价是要维护跨域同步逻辑，收益是模块可以独立演进与测试。

**【机制串联】**
识别状态频率 → 识别消费范围 → 按域拆 store → 组件按需订阅 → 高频与低频隔离 → 通知范围收敛。

**【场景延伸】**
- 面试官问一个 store 放多少字段算多。答：没有数字标准，判据是「是否存在两组字段从不同时被读写」，存在就该拆。
- 面试官问拆开后两个 store 要同步怎么办。答：让一方订阅另一方的变化，或用 `subscribe` 在中间层做同步，不要在组件里手动对齐。
- 面试官问表单状态该不该进全局 store。答：不该，表单是局部高频状态，进全局会让每次击键都触发全局通知。

**【追问】**
- 页面级 store 怎么随卸载销毁？答：用 `createStore` 在组件内创建实例并通过 Context 下发，卸载即丢弃。
- 高频 store 还需要选择器吗？答：需要，订阅它的组件仍然应该只取自己关心的字段，避免整块重渲染。
- 拆 store 会不会增加包体积？答：会增加少量模块样板，但同一份状态逻辑本来就要写，拆分的成本主要在组织而非体积。

**【易错】** 把所有状态塞进一个 store 图省事，结果任何一次高频更新都让全站订阅者被唤醒。

## 参考文档

- [Zustand 官方文档](https://zustand.docs.pmnd.rs/getting-started/introduction)
- [Zustand：选择器与相等性比较](https://zustand.docs.pmnd.rs/guides/prevent-rerenders-with-use-shallow)
- [Zustand：subscribeWithSelector 中间件](https://zustand.docs.pmnd.rs/middlewares/subscribe-with-selector)
- [React 官方文档：useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)
- [Zustand 源码：react.ts](https://github.com/pmndrs/zustand/blob/main/src/react.ts)
- [Zustand 源码：vanilla.ts](https://github.com/pmndrs/zustand/blob/main/src/vanilla.ts)
- [React Redux：useSelector 的相等性比较](https://react-redux.js.org/api/hooks#equality-comparisons-and-updates)

## 总结

Zustand 的细粒度更新不是自动的，是选择器加相等性比较共同算出来的结果。选择器决定「这个组件关心哪一片」，比较函数决定「这一片有没有真的变」。

默认 `Object.is` 对付标量和稳定引用足够；返回对象或数组时必须 `useShallow`，否则每次渲染都算变化。选择器本身要廉价，重计算会把省下的渲染成本又花回去。

store 的拆分比选择器写法更影响性能上限。高频状态单独放，页面级状态随页面销毁，跨域状态各自成 store，三条做完，剩下的才是选择器微调。
