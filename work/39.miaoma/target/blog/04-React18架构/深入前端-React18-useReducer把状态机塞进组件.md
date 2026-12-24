# 深入前端: React18-useReducer 把状态机塞进组件

> `useState` 管一个值很舒服，管一组互相约束的字段就开始难受。`useReducer` 的思路是把「怎么变」从组件里抽出来，收敛成一个纯函数，组件只负责发出意图。本文从组织状态的实际痛点出发，讲清 reducer 的形状、action 的设计、dispatch 的稳定性，以及它和全局状态库的边界。

## 纲要

- 从 useState 的组织困境说起
  - 多字段展开的复用代价
  - 状态之间的约束无处安放
- reducer 的形状
  - `(state, action) => newState` 的纯函数约束
  - 为什么必须是纯函数
- action 的设计
  - 只带 type 的最小 action
  - 带 payload 的判别联合
  - 命名与粒度的取舍
- dispatch 的稳定性
  - 引用不变带来的依赖友好
  - 与 setState 的差异
- 惰性初始化与可测试性
- 适用边界
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## 从 useState 的组织困境说起

常见的反面写法是把多个字段塞进一个 `useState` 对象，更新时用展开运算符整体重建。

```tsx
const [state, setState] = useState({ count: 0, retry: 0 });
setState({ ...state, count: state.count + 1 });
```

这个写法能跑，但有两个隐患。第一，每次更新都产生新对象，把整个对象作为 prop 或依赖传下去的下游会因引用变化重新渲染（`memo` 浅比较、依赖数组、Context value 都会命中），组件内部只读 `state.count` 的部分不受影响。第二，字段之间如果有约束关系，比如「重试次数增加时必须重置计时器」，这条规则没有地方安放，只能散落在各个事件回调里。

这种展开写法的问题不在代码丑，而在于它让状态失去了组织。状态一多，读代码的人无法回答一个基本问题：这个状态允许出现哪些组合，哪些组合是非法的。

`useReducer` 解决的正是这个问题。它把状态和变更规则放在一起，规则写成纯函数，非法的状态迁移在函数里直接被忽略。

| 维度 | useState | useReducer |
|---|---|---|
| 适合的状态 | 单个值、字段间无联动 | 多字段、有约束关系 |
| 变更逻辑位置 | 散落在事件回调 | 集中在 reducer |
| 可测试性 | 需渲染组件才能验证 | reducer 可独立单测 |
| 引用稳定性 | setter 稳定 | dispatch 稳定 |
| 代码量 | 简单场景更少 | 复杂场景更少 |
| 学习成本 | 低 | 需要理解 action 模型 |

## reducer 的形状

签名只有两个入参，返回新状态：

```ts
type State = { count: number };
type Action = { type: 'increment' } | { type: 'decrement' };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'increment':
      return { count: state.count + 1 };
    case 'decrement':
      return { count: state.count - 1 };
    default:
      return state;
  }
}
```

这里要强调一点：`state` 是状态，`action` 是操作。这句话看起来朴素，实际定下了职责边界。reducer 不知道事件从哪来，也不知道界面长什么样，它只回答「给定当前状态和这个意图，下一个状态是什么」。

纯函数约束是硬性的，不是风格建议：

- 不能改入参，必须返回新对象，否则 React 的比对拿不到变化。
- 不能有副作用，不能发请求、不能写 `localStorage`、不能打日志或做其他 IO。
- 相同输入必须得到相同输出，不能依赖 `Date.now()` 或随机数。

违反第二条时，开发环境的严格模式会立刻暴露问题。因为组件函数与初始化会被双调用，reducer 在渲染期被调用两次，副作用就会执行两次。

## action 的设计

最小的 action 只带 `type`：

```tsx
dispatch({ type: 'increment' });
```

这已经够用，因为增量是固定的加一。真实业务里 action 往往需要携带数据，这时用判别联合把类型收窄：

```ts
type Action =
  | { type: 'increment' }
  | { type: 'decrement' }
  | { type: 'setStep'; payload: number }
  | { type: 'reset'; payload: State };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'increment':
      return { count: state.count + 1 };
    case 'decrement':
      return { count: state.count - 1 };
    case 'setStep':
      return { count: state.count + action.payload };
    case 'reset':
      return action.payload;
    default: {
      const never: never = action;
      return state;
    }
  }
}
```

`default` 分支里那句 `const never: never = action` 是 TypeScript 的穷尽检查。新增一个 action 类型却忘了处理，编译期就会报错，不用等到运行时才发现某个分支静默失效。

action 的粒度值得单独讨论。粒度过细，比如为每个字段各设一个 `setXxx`，reducer 会退化成 setState 的转发层，等于没抽象。粒度过粗，比如只有一个 `update` 加一个对象 payload，reducer 内部又要做字段判断，规则重新散开。

合适的粒度是「业务意图」而不是「字段赋值」。`submitSuccess`、`submitFailed`、`retry` 是意图，`setLoading`、`setError`、`setRetry` 是字段。前者能让 reducer 承担约束，后者只是换了个地方赋值。

## dispatch 的稳定性

`dispatch` 的引用在整个组件生命周期内保持不变。这一点在工程上比看起来重要，因为它可以直接放进依赖数组而不会引发副作用重建。

```tsx
useEffect(() => {
  const timer = setInterval(() => dispatch({ type: 'tick' }), 1000);
  return () => clearInterval(timer);
}, []); // 空依赖合法，dispatch 不需要列入
```

对比 `useState` 的 setter，两者都是稳定的，但 `useReducer` 多了一个优势：多个字段共用一个 `dispatch`，依赖数组里只需要放一个函数，而不是三个 setter。副作用的重建条件因此更少。

另一个差异在读取值。`useState` 的函数式更新只能在 updater 内部读到最新值，`useReducer` 的 reducer 天然拿到最新 `state`，规则里可以同时读多个字段做判断，这是状态机模型最实用的地方。

```mermaid
flowchart LR
    A["界面事件"] --> B["dispatch(action)"]
    B --> C["更新入队"]
    C --> D["调度层批处理"]
    D --> E["reducer(state, action)"]
    E --> F{"返回引用是否变化"}
    F -->|是| G["重渲染，消费新 state"]
    F -->|否| H["跳过渲染"]
    G --> A
```

图里那个「返回引用是否变化」的判断是实际行为。reducer 返回原对象时，React 会认为状态没变而跳过渲染。所以 `default` 分支返回 `state` 而不是 `{ ...state }`，这个细节决定了未知 action 是安静忽略还是引发一次无意义渲染。

## 惰性初始化与可测试性

`useReducer` 有第三个参数，用于惰性初始化：

```tsx
function init(initialCount: number): State {
  return { count: initialCount, history: [] };
}

const [state, dispatch] = useReducer(reducer, props.initialCount, init);
```

第三个参数 `init` 接收第二个参数作为入参，只在首次挂载时执行。它适合初始化成本高的场景，比如从 `localStorage` 读一份快照再解析。写成 `useReducer(reducer, loadFromStorage())` 会让这个读取在每次渲染都执行一次，结果被丢弃。

可测试性是这套模型最被低估的收益。reducer 是纯函数，测试不需要渲染、不需要 mock、不需要等待：

```ts
import { reducer } from './counter.reducer';

test('increment 只加一', () => {
  const next = reducer({ count: 0 }, { type: 'increment' });
  expect(next.count).toBe(1);
});

test('未知 action 返回原引用', () => {
  const state = { count: 0 };
  expect(reducer(state, { type: 'unknown' } as never)).toBe(state);
});
```

第二个用例用 `toBe` 而不是 `toEqual`，验证的是引用相等，也就是「没有产生无意义的新对象」。这类断言在 `useState` 的写法里很难表达，因为变更逻辑藏在组件内部。

## 适用边界

`useReducer` 不是 `useState` 的升级版，两者是不同形状的工具。

不该用的场景有三类。状态只有一个值且没有约束，用 `useReducer` 是纯增代码。需要在 dispatch 之后立刻取到最新值，或在不重渲染的回调里读最新状态时，两种写法都要额外维护 ref。逻辑本身就是异步流程，reducer 里不能写副作用，异步仍要放在 `useEffect` 或事件回调里，硬塞进 reducer 只会让规则变形。

该用的场景有两类。多个字段存在互斥或联动，比如加载中、成功、失败三态互斥，用状态机表达后非法组合根本构造不出来。状态迁移需要审计或回放，reducer 天然是「事件 → 新状态」的映射，记录 action 序列就能重放整段交互。

## API 速览

| API | 作用 | 关键行为 |
|---|---|---|
| `useReducer(reducer, initialArg, init?)` | 声明状态机 | 有 `init` 时惰性初始化，仅首次执行 |
| `reducer(state, action)` | 状态迁移函数 | 必须纯函数，返回新对象或原引用 |
| `dispatch(action)` | 发出意图 | 引用稳定，可安全放入依赖数组 |
| `init(initialArg)` | 初始化工厂 | 入参为第二个参数，返回初始 state |
| `React.StrictMode` | 开发期检测 | 双调用暴露 reducer 中的副作用 |

## Demo 简单示例

一个带重试的请求状态机，把 idle、loading、success、error 四态和 fetch、success、error、retry 四个意图收进 reducer。

```tsx
import { useReducer } from 'react';

type State =
  | { status: 'idle' }
  | { status: 'loading'; retry: number }
  | { status: 'success'; data: string[] }
  | { status: 'error'; message: string; retry: number };

type Action =
  | { type: 'fetch' }
  | { type: 'success'; payload: string[] }
  | { type: 'error'; payload: string }
  | { type: 'retry' };

const MAX_RETRY = 3;

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'fetch':
      return { status: 'loading', retry: state.status === 'error' ? state.retry : 0 };
    case 'success':
      return { status: 'success', data: action.payload };
    case 'error': {
      const retry = state.status === 'loading' ? state.retry : 0;
      return { status: 'error', message: action.payload, retry };
    }
    case 'retry': {
      if (state.status !== 'error' || state.retry >= MAX_RETRY) return state;
      return { status: 'loading', retry: state.retry + 1 };
    }
    default:
      return state;
  }
}

export function ListPanel() {
  const [state, dispatch] = useReducer(reducer, { status: 'idle' });

  const load = async () => {
    dispatch({ type: 'fetch' });
    try {
      const res = await fetch('/api/list');
      dispatch({ type: 'success', payload: await res.json() });
    } catch (e) {
      dispatch({ type: 'error', payload: (e as Error).message });
    }
  };

  return (
    <div>
      {state.status === 'idle' && <button onClick={load}>加载</button>}
      {state.status === 'loading' && <p>加载中，第 {state.retry} 次</p>}
      {state.status === 'success' && <ul>{state.data.map((d) => <li key={d}>{d}</li>)}</ul>}
      {state.status === 'error' && (
        <div>
          <p>{state.message}</p>
          <button disabled={state.retry >= MAX_RETRY} onClick={() => dispatch({ type: 'retry' })}>
            重试（已用 {state.retry} 次）
          </button>
        </div>
      )}
    </div>
  );
}
```

这段代码的关键不在模板，而在 `retry` 分支。重试上限的判断写在 reducer 里，界面只是照着状态渲染。如果把判断写在按钮的 `onClick` 里，其他入口触发重试时就绕过了限制，规则被破坏了。

## 项目难点与解决方案

### 难点一：状态机里混入副作用，严格模式双调用放大问题

**现状**：为省事在 reducer 里直接调用上报接口记录状态迁移，开发环境每次操作上报两次，埋点数据翻倍。

**原因**：reducer 在渲染期可能被调用多次，`StrictMode` 会主动双调用以检测不纯的实现。把 IO 放进 reducer 违反了纯函数约束，执行次数不受控。

**解法**：reducer 只负责计算，上报统一在 `useEffect` 里根据 `state.status` 变化触发。若确实需要记录每一次 action，把 action 写入一个数组字段，由副作用统一批量上报，保证一次状态变更只上报一次。

### 难点二：action 命名过细导致 reducer 退化成转发层

**现状**：一个表单模块写了十几个 action，`setName`、`setAge`、`setPhone` 各占一个分支，reducer 文件两百行，全是字段赋值。

**原因**：按字段而不是按意图设计 action。这种设计下 reducer 拿不到跨字段的约束信息，也无法阻止非法组合，抽象收益归零。

**解法**：合并成 `change`、`submit`、`submitSuccess`、`submitFailed` 四个意图，`change` 携带字段名与值，`submit` 内部统一做校验。字段规则可以抽成独立的校验函数，在 `submit` 分支里调用，reducer 依然保持纯函数。

### 难点三：reducer 返回新对象导致全局重渲染

**现状**：状态树较大时，任意一次 dispatch 都让整页组件重渲染，输入框出现卡顿。

**原因**：reducer 每次返回全新对象，即便某个分支只改了一个字段，顶层引用也变了。所有消费该状态树的组件都判定为变化。

**解法**：在 reducer 内按字段保持引用稳定，未变化的子对象直接复用原引用；消费侧用选择器拆分，配合 `React.memo` 按需订阅。若选择器逻辑复杂，改用支持细粒度订阅的外部状态库更合适，这是组件内状态机的固有上限。

## 面试考点精讲

### 题目1：useReducer 和 useState 应该怎么选？

**【标准答案】**
> 判断依据是状态是否存在约束关系：单值且无联动用 `useState`，多字段互斥或联动用 `useReducer`。

① **组织能力不同**：`useState` 只表达「有一个值」，多个字段要么拆成多个 state，要么塞进一个对象靠展开更新。后者每次产生新引用，下游比对全部失效。`useReducer` 把状态和迁移规则放在一处，能表达「哪些组合合法」。

② **变更逻辑的归属不同**：`useState` 的更新逻辑散落在各个事件回调里，同一个规则在多处重复。`useReducer` 把规则收敛到 reducer，任何入口都走同一条路径，约束不会被绕过。

③ **可测试性不同**：reducer 是纯函数，可以直接用输入输出断言，不需要渲染组件。`useState` 的更新逻辑藏在组件内，测试必须挂载，成本高一个量级。

④ **代价是样板代码**：`useReducer` 需要定义 action 类型、写分支、维护穷尽检查，简单场景下这些全是负担。所以它不是 `useState` 的升级版，而是针对复杂状态的专用工具，用一个值就能说清的状态不该上状态机。

**【场景延伸】**
- 面试官问表单用哪个。答：字段独立且校验在提交时做，多个 `useState` 足够；字段间有联动校验或需要草稿回放，用 `useReducer`。
- 面试官问 useReducer 能否替代 useCallback 稳定函数。答：不能，两者解决不同问题，但 `dispatch` 本身稳定这一点确实减少了稳定引用的工作量。
- 面试官问状态更新依赖上一个值时怎么办。答：`useReducer` 的 reducer 天然拿到最新 state，不需要函数式写法，这是它相对 `useState` 的一处便利。

**【追问】**
- reducer 里能读 props 吗？答：可以读闭包里的 props，但会让 reducer 不再是纯函数，正确做法是把需要的数据放进 action 的 payload。
- 多个 useReducer 能组合吗？答：可以，按领域拆成多个状态机各自 dispatch，跨域联动用 `useEffect` 或提升到上层状态机。

**【易错】** 把 useReducer 当成性能优化手段，实际它优化的是可维护性，渲染次数未必减少。

### 题目2：为什么 reducer 必须是纯函数，dispatch 为什么能保持引用稳定？

**【标准答案】**
> reducer 在渲染期可能被多次调用，不纯就会产生不可预期的重复副作用；`dispatch` 由 React 在挂载时创建并复用，与状态值无关，因此引用恒定。

① **调用次数不受控**：`StrictMode` 会双调用组件函数与 reducer 以检测副作用，并发渲染下也可能重复执行。纯函数重复执行结果一致，不纯的函数会导致埋点翻倍、请求重复、状态错乱。

② **比对依赖返回值**：React 用 `Object.is` 比较新旧 state 决定是否重渲染。reducer 必须返回新对象来表达变化，返回原引用表示不变，直接修改入参则两边指向同一对象，比对永远相等，界面不更新。

③ **dispatch 与状态解耦**：`dispatch` 的职责只是把 action 放进更新队列，它不读当前 state，也不需要随 state 变化而重建，所以 React 可以复用同一个函数实例。这一点与 `setState` 的 setter 一致。

④ **稳定引用带来依赖简化**：因为 `dispatch` 恒定，副作用不必把它写进依赖数组，定时器与订阅只注册一次即可持续工作。若换成每次都新建的回调函数，副作用会被反复销毁重建，性能与正确性都受影响。

**【场景延伸】**
- 面试官问 reducer 里返回 `{ ...state }` 有什么问题。答：内容没变但引用变了，会触发一次无意义重渲染，未知 action 应直接返回原 state。
- 面试官问能不能在 reducer 里用 `Date.now()`。答：不能，相同输入会得到不同输出，时间戳应在 action 创建时带上。
- 面试官问 dispatch 两次相同 action 会合并吗。答：不会，action 逐条处理，与 state 更新是否合并是两件事。

**【追问】**
- 严格模式下 reducer 被调用两次会影响结果吗？答：纯函数不会，两次结果相同，最终采用其中一次，不纯才会出问题。
- dispatch 可以跨组件传递吗？答：可以，通过 props 或 Context 下发，因其引用稳定不会引起额外重渲染。

**【易错】** 在 reducer 里直接改 `state.count++` 再返回 state，引用未变导致界面完全不更新。

### 题目3：useReducer 能替代 Redux 吗，边界在哪里？

**【标准答案】**
> 不能完全替代。`useReducer` 是组件内状态机，Redux 是跨组件共享的单一状态树，差别在作用域、订阅粒度与中间件能力。

① **作用域不同**：`useReducer` 的状态随组件卸载而销毁，跨路由、跨层级共享需要层层传递或塞进 Context。Redux 的 store 在应用级存活，任意组件通过 `useSelector` 直接订阅。

② **订阅粒度不同**：`useReducer` 更新后，消费该状态的组件整棵子树重渲染，需要靠 `memo` 与选择器手动收敛。Redux 提供选择器与引用相等比较，能把重渲染限制在真正依赖变化的组件上。

③ **扩展能力不同**：Redux 有中间件机制处理异步、日志、持久化，有 DevTools 做时间旅行调试。`useReducer` 只有 `dispatch`，异步与持久化都要自己写在副作用里，调试只能靠日志。

④ **复杂度成本不同**：引入 Redux 要接受额外的包体积、样板代码与团队约定，对中小型页面是过度设计。反过来，把需要跨页共享的状态硬塞进组件内 reducer，最终一定会演变成层层透传的 Context 嵌套，这是选择组件内状态机放弃的能力。

**【场景延伸】**
- 面试官问什么规模该上 Redux。答：状态需要跨多个路由共享、需要审计或时间旅行、多人协作需要统一约定时；单页局部交互用 `useReducer` 更轻。
- 面试官问 Context 加 useReducer 能否模拟 Redux。答：能模拟共享与 dispatch，但缺少选择器级别的订阅优化，状态频繁变化时会导致大范围重渲染。
- 面试官问 Zustand 这类库的差异。答：它们在 store 外置与选择器订阅上更轻量，不需要 Provider 包裹，适合中小型应用替代 Redux。

**【追问】**
- useReducer 的状态能持久化吗？答：能，但需要自己在副作用里序列化，reducer 本身不能碰存储。
- 多个组件需要同一个 reducer 怎么办？答：把 reducer 与 Context 组合，Provider 内用 `useReducer`，子组件通过 `useContext` 拿 `dispatch`。

**【易错】** 认为 useReducer 就是「轻量 Redux」，忽略了两者在作用域与订阅粒度上的本质差异。

## 参考文档

- [React 官方文档：useReducer](https://react.dev/reference/react/useReducer)
- [React 官方文档：Extracting State Logic into a Reducer](https://react.dev/learn/extracting-state-logic-into-a-reducer)
- [React 官方文档：Choosing the State Structure](https://react.dev/learn/choosing-the-state-structure)
- [React 官方文档：StrictMode](https://react.dev/reference/react/StrictMode)
- [Redux 官方文档：Reducers](https://redux.js.org/tutorials/fundamentals/part-3-state-actions-reducers)
- [React 源码：packages/react-reconciler/src/ReactFiberHooks.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberHooks.js)

## 总结

`useReducer` 的价值是把「状态允许怎么变」这件事显式化。状态从一堆散落的字段变成一个有类型的状态集合，变更从各处回调收敛成一个纯函数，非法迁移在函数里直接被拦掉。

三个细节决定它是否好用。reducer 必须纯，否则严格模式会立刻放大问题；未知 action 必须返回原引用，否则每次都白渲染一次；action 要按意图命名而不是按字段命名，否则抽象退化成转发层。

它和 Redux 不是同一层的东西。组件内状态机解决的是局部复杂度，跨组件共享、细粒度订阅、中间件与调试能力仍然需要外部状态库。分界线在于状态要不要跨路由存活，以及订阅是否需要收敛到单个组件。
