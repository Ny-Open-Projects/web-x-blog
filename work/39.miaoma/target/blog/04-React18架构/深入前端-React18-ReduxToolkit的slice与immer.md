# 深入前端: React18-Redux Toolkit 的 slice 与 immer

> 手写 Redux 时最烦的两件事是样板代码和不可变更新：一个计数器的加减要写常量、action creator、switch 分支，改嵌套对象还要层层展开。Redux Toolkit 把这两件事分别交给 `createSlice` 和 immer，代价是要接受一套「看起来在改原对象」的写法，以及理解这套写法为什么不会破坏不可变。

## 纲要

- 手写 reducer 的三笔成本
  - 常量与 action creator 的重复
  - 嵌套更新的展开地狱
  - 模块拆分靠 `combineReducers` 手工拼
- `createSlice` 的输入与输出
  - `name`、`initialState`、`reducers`
  - 自动生成的 action creator
  - `extraReducers` 的位置
- immer 的 draft 机制
  - Proxy 拦截与草稿树
  - 结构共享怎么省内存
  - `autoFreeze` 与 `current`
- 在 slice 里写 reducer 的规矩
  - 可变写法与返回新值不能混用
  - `prepare` 定制 payload
  - 非普通对象的边界
- `configureStore` 给了哪些默认值
- 异步：`createAsyncThunk` 与三种状态
- 与手写 Redux 的逐项对比
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## 手写 reducer 的三笔成本

老写法里，一个计数器要三样东西。常量 `INCREMENT`，action creator `increment()`，还有 reducer 里的 `switch` 分支。三样东西必须同名同义地维护，改一个名字要动三个地方，漏掉一处就是运行时静默失效，因为 `default` 分支会把未知 action 原样返回，界面不动，控制台也不报错。

第二笔成本在嵌套更新。状态是 `{ list: { items: [{ done }] } }` 时，要把某一项的 `done` 取反，得写成逐层展开：

```ts
return {
  ...state,
  list: {
    ...state.list,
    items: state.list.items.map((item, i) =>
      i === index ? { ...item, done: !item.done } : item
    ),
  },
};
```

四层展开里只要少写一层，被改的那层就会变成共享引用，React 认为状态没变，组件不重渲染，表现出来就是「点了没反应」。这类 bug 排查成本极高，因为代码看起来完全正确。

第三笔成本是模块拆分。多个 reducer 要用 `combineReducers` 合并，合并后每个分支的 state 被挂到对应 key 下，selector 要跟着改路径。这部分逻辑和业务无关，却要占掉不少文件。

Redux Toolkit 的定位就是把这三笔成本压到最低，同时保留 Redux 的三个核心约束：单一状态树、状态只读、用纯函数计算新状态。它没有换模型，换的是写法。

## createSlice 的输入与输出

`createSlice` 接收一个配置对象，最常用的是 `name`、`reducer`、`actions` 三样；完整返回值还有 `caseReducers`（2.x 起还有 `selectors`）。`reducer` 拿去注册到 store，`actions` 是自动生成的 action creator，命名规则是 `slice名/reducer名`。

```ts
import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface CounterState {
  value: number;
  step: number;
}

const initialState: CounterState = { value: 0, step: 1 };

const counterSlice = createSlice({
  name: 'counter',
  initialState,
  reducers: {
    increment(state) {
      state.value += state.step;
    },
    decrement(state) {
      state.value -= state.step;
    },
    addBy(state, action: PayloadAction<number>) {
      state.value += action.payload;
    },
    reset() {
      return initialState;
    },
  },
});

export const { increment, decrement, addBy, reset } = counterSlice.actions;
export default counterSlice.reducer;
```

这段代码里有三处值得停下来看。

`reducers` 里的函数直接改 `state.value`，没有任何展开运算符。这不是在改原对象，而是在改 immer 给的草稿，后面会展开讲。

`reset` 没有声明参数，直接返回 `initialState`。返回一个对象（这里是 `initialState`）是允许的，immer 会直接把它当作结果；注意返回的若是同一个已冻结引用，后续更新会以它为 base 继续复制。同一个函数里不能既改草稿又返回新值。

`addBy` 的 action 类型是 `PayloadAction<number>`，调用时写 `addBy(5)`，生成的 action 是 `{ type: 'counter/addBy', payload: 5 }`。`type` 由 slice 名和方法名拼成，不用手写常量。

| 输入字段 | 作用 | 输出影响 |
|---|---|---|
| `name` | slice 名称 | 决定 action type 前缀，也决定 devtools 里的分组 |
| `initialState` | 初始状态 | 首次 dispatch 前 store 里的值 |
| `reducers` | 同步状态变更 | 每个方法生成一个同名 action creator |
| `extraReducers` | 响应外部 action | 不生成 action creator，只挂处理函数 |
| `selectors`（可选） | 局部 selector | RTK 2.x 起支持，直接挂在 slice 上 |

`extraReducers` 是关键设计。它让 slice 能响应「不是自己生成」的 action，比如 `createAsyncThunk` 产生的 `pending`、`fulfilled`、`rejected`。同步逻辑写 `reducers`，跨 slice 的响应写 `extraReducers`，边界清楚。

## immer 的 draft 机制

`state.value += 1` 能成立，是因为传进 reducer 的 `state` 不是真实状态，是一棵由 Proxy 包裹的草稿树。你写的每次赋值都被 Proxy 的 `set` 拦截，记录成一条修改。函数执行完，immer 拿着这份修改清单，沿着被改动的路径复制节点，没改的节点继续共享原引用。

```mermaid
flowchart TB
    A["dispatch(counter/increment)"] --> B["slice reducer(state, action)"]
    B --> C["immer produce 生成 draft"]
    C --> D["recipe 执行 state.value += 1"]
    D --> E["Proxy 记录修改路径"]
    E --> F["按路径复制节点，未改节点共享"]
    F --> G["autoFreeze 冻结新状态"]
    G --> H["store 更新并通知订阅者"]
    H --> I["useSelector 取切片值"]
    I --> J{"引用是否变化"}
    J -->|"是"| K["该组件重渲染"]
    J -->|"否"| L["跳过渲染"]
```

这个机制叫结构共享。假设状态是一百个字段，只改了一个，新对象只有那一条路径上的节点是新创建的，其余九十九个字段的引用原封不动。省内存是次要的，主要收益是让 `memo` 和 `useSelector` 的引用比较继续有效：没改的子树引用不变，浅比较就能跳过。

### autoFreeze 与 current

immer 默认开启 `autoFreeze`，产出的新状态会被 `Object.freeze` 深冻结。这样在开发阶段误改状态会直接抛错，而不是悄悄污染。代价是冻结本身有开销，深层大对象在每次更新时都要遍历，这也是大列表场景下 RTK 被诟病慢的原因之一。

`current(draft)` 用来在 recipe 内部拿草稿的普通快照。典型场景是「先读旧值再写新值」并且要把旧值传给别处：

```ts
import { current } from '@reduxjs/toolkit';

removeTodo(state, action: PayloadAction<string>) {
  const removed = state.list.find((t) => t.id === action.payload);
  if (removed) {
    state.lastRemoved = current(removed); // 普通对象，可安全保存
  }
  state.list = state.list.filter((t) => t.id !== action.payload);
}
```

不包 `current` 直接把草稿存到另一个字段，存进去的是草稿引用，函数结束后草稿失效，读出来会是 `undefined` 或抛错。这个坑在「撤销删除」这类需求里很常见。

### 边界：不是所有对象都能草稿化

immer 只处理普通对象、数组、`Map`、`Set`（后两者要显式启用插件）。类实例、`Date`、`File`、DOM 节点不会被代理，在 recipe 里直接改它们的属性等于直接改原状态：不产生新引用、不触发更新，`autoFreeze` 也不会冻结它，所以既失效又无声，是最难查的那类 bug。这类值应整体替换成新实例（`new Date(...)`）而不是就地改。RTK 的 `serializableCheck` 中间件会在开发环境提醒你把不可序列化的东西塞进了 state。

## 在 slice 里写 reducer 的规矩

第一条，同一个 reducer 里「改草稿」和「返回新值」只能选一种。混用时 immer 会抛错，因为它无法判断你到底想用哪份结果。上面的 `reset` 是「返回新值」，其余是「改草稿」，各自独立。

第二条，不要在 reducer 里做副作用。请求、`Date.now()`、`Math.random()`、`localStorage` 读写都不该出现在这里。reducer 必须是纯函数，同样的输入必须得到同样的输出，否则时间旅行调试会失真。

第三条，需要生成 id 或时间戳时，用 `prepare` 把非纯操作提到 action 创建阶段：

```ts
addTodo: {
  prepare(text: string) {
    return { payload: { id: nanoid(), text, createdAt: Date.now(), done: false } };
  },
  reducer(state, action: PayloadAction<Todo>) {
    state.list.push(action.payload);
  },
},
```

`prepare` 在调用 action creator 时执行，属于事件处理的一部分，可以有不纯操作；`reducer` 只负责把已经准备好的 payload 放进状态。这条分界线让「不可预测」被限制在最小范围。

第四条，不要依赖 `state` 的引用相等来判断变化。immer 每次都产出新引用（除非完全没改），比较应该发生在 `useSelector` 的返回值上，而不是整个 state 上。

## configureStore 给了哪些默认值

`configureStore` 不是 `createStore` 的语法糖，它默认装了四样东西：`redux-thunk` 中间件、开发环境的不可变检查、开发环境的可序列化检查、以及 Redux DevTools 的接线。

```ts
import { configureStore } from '@reduxjs/toolkit';
import counterReducer from './counterSlice';
import todoReducer from './todoSlice';

export const store = configureStore({
  reducer: {
    counter: counterReducer,
    todo: todoReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
```

`reducer` 传对象时，RTK 内部用 `combineReducers` 合并，key 就是状态树的分支名。传函数时按单一 reducer 处理。这一步把老写法里手工 `combineReducers` 的工作省掉了。

`immutableCheck` 会在开发环境检测「reducer 是否直接改了 state」，`serializableCheck` 检测「state 或 action 里是否有不可序列化的值」。两者都只在开发环境生效，生产构建里会被剔除，所以不用担心运行时开销。

类型推导是 RTK 的另一项收益。`RootState` 从 store 反推，`AppDispatch` 带上 thunk 的类型，组件里用带类型的 `useSelector` 与 `useDispatch` 就能拿到完整提示。这一步需要自己封装一次：

```ts
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
```

## 异步：createAsyncThunk 与三种状态

reducer 是纯函数，不能发请求，所以异步必须放在外面。RTK 的标准做法是 `createAsyncThunk`，它生成一个 thunk action creator，dispatch 后自动派发三个 action：`pending`、`fulfilled`、`rejected`。

```ts
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

export const fetchTodos = createAsyncThunk('todo/fetch', async (_, { rejectWithValue }) => {
  const res = await fetch('/api/todos');
  if (!res.ok) return rejectWithValue(await res.text());
  return (await res.json()) as Todo[];
});

const todoSlice = createSlice({
  name: 'todo',
  initialState: { list: [] as Todo[], loading: false, error: '' },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchTodos.pending, (state) => {
        state.loading = true;
        state.error = '';
      })
      .addCase(fetchTodos.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload;
      })
      .addCase(fetchTodos.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) ?? action.error.message ?? '请求失败';
      });
  },
});
```

三个分支对应三种状态，`loading` 由 `pending` 置真，`fulfilled` 与 `rejected` 各自复位。`rejectWithValue` 让业务错误走 `rejected` 的 `payload`，与网络异常区分开，组件里能给出不同提示。

`builder` 的链式写法是 RTK 2.x 推荐的形态，旧的对象写法仍然可用但类型提示弱。`addCase` 的 action creator 有类型，`action.payload` 会被推导成 `Todo[]`，不需要手写泛型。

## 与手写 Redux 的逐项对比

| 维度 | 手写 Redux | Redux Toolkit |
|---|---|---|
| action 常量 | 手写字符串常量 | `slice名/方法名` 自动生成 |
| action creator | 手写函数 | `slice.actions` 自动生成 |
| 不可变更新 | 展开运算符逐层复制 | immer 草稿，直接赋值 |
| 模块合并 | 手工 `combineReducers` | `configureStore` 传对象 |
| 异步 | 自己接 thunk 或 saga | `createAsyncThunk` 内置 |
| 开发检查 | 无 | 不可变检查、序列化检查 |
| DevTools | 手工接线 | 默认开启 |
| 代码量 | 一个功能约 60 行 | 同功能约 20 行 |

代价也要说清楚。immer 的 Proxy 与冻结有运行时开销，极大数据量下比手写展开慢；调试时看到的 `state` 是草稿，需要在 DevTools 里看快照；`createSlice` 把 action 与 reducer 绑在一起，跨 slice 的复用要靠 `extraReducers`，边界不如手写清晰。

## API 速览

| API | 作用 | 关键点 |
|---|---|---|
| `configureStore` | 创建 store | 默认装 thunk、不可变检查、序列化检查、DevTools |
| `createSlice` | 定义一块状态 | 返回 `name`、`reducer`、`actions`、`caseReducers` |
| `slice.actions` | 自动 action creator | type 为 `name/method`，带 payload 类型 |
| `extraReducers` | 响应外部 action | 常用 `builder.addCase` 链式写法 |
| `createAsyncThunk` | 异步任务 | 自动派发 pending、fulfilled、rejected |
| `current(draft)` | 取草稿快照 | 保存旧值时必须用它 |
| `nanoid` | 生成 id | 配合 `prepare` 使用，避免 reducer 不纯 |
| `PayloadAction<T>` | action 类型 | 标注 `action.payload` 的类型 |

## Demo 简单示例

一个待办清单，包含同步的增删改与异步的拉取，把 slice、store、组件三层的接线完整走一遍。

```tsx
import { configureStore, createSlice, PayloadAction, nanoid } from '@reduxjs/toolkit';
import { Provider, useDispatch, useSelector } from 'react-redux';

interface Todo {
  id: string;
  text: string;
  done: boolean;
}

const todoSlice = createSlice({
  name: 'todo',
  initialState: { list: [] as Todo[] },
  reducers: {
    add: {
      prepare(text: string) {
        return { payload: { id: nanoid(), text, done: false } };
      },
      reducer(state, action: PayloadAction<Todo>) {
        state.list.push(action.payload);
      },
    },
    toggle(state, action: PayloadAction<string>) {
      const item = state.list.find((t) => t.id === action.payload);
      if (item) item.done = !item.done;
    },
    remove(state, action: PayloadAction<string>) {
      state.list = state.list.filter((t) => t.id !== action.payload);
    },
  },
});

const store = configureStore({ reducer: { todo: todoSlice.reducer } });

function TodoApp() {
  const list = useSelector((s: ReturnType<typeof store.getState>) => s.todo.list);
  const dispatch = useDispatch();

  return (
    <div>
      <button onClick={() => dispatch(todoSlice.actions.add('写一段代码'))}>新增</button>
      <ul>
        {list.map((t) => (
          <li key={t.id} onClick={() => dispatch(todoSlice.actions.toggle(t.id))}>
            {t.done ? '已完成' : '待办'}：{t.text}
            <button onClick={() => dispatch(todoSlice.actions.remove(t.id))}>删除</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function App() {
  return (
    <Provider store={store}>
      <TodoApp />
    </Provider>
  );
}
```

这段代码里没有一行展开运算符，也没有一个手写常量。`toggle` 直接改 `item.done`，`remove` 直接给 `state.list` 赋新数组，两种写法在 immer 里都合法：改属性走 Proxy 记录，整体赋值则替换该字段的草稿引用。

把 `remove` 改成 `state.list.splice(index, 1)` 同样有效。差异只在可读性与性能：`splice` 是原地改，immer 会记录数组索引变更；`filter` 生成新数组，草稿里整个 `list` 被替换。数据量大时 `splice` 通常更快，因为它不需要遍历整个数组。

## 项目难点与解决方案

### 难点一：状态改了但界面不更新

**现状**：点击删除按钮，store 里的数组确实少了一项，DevTools 里能看到 action 与前后状态，但列表视图没有任何变化。

**原因**：reducer 里用了 `state.list = state.list.filter(...)` 之外的方式绕过了草稿，比如先把 `state.list` 浅拷贝成普通数组（`[...state.list]`、`slice()`、`map()`）再改，改动不会被 Proxy 记录；直接 `const list = state.list` 拿到的仍是草稿，改它是会被记录的，别把这两种写法混为一谈。另一种原因是 `useSelector` 返回了新对象，引用每次都变，触发了无限重渲染后被 React 拦下，界面表现为卡住。

**解法**：统一在草稿上直接操作，不要在 reducer 里把草稿浅拷贝成普通值再改。`useSelector` 只取需要的切片，返回对象时配合 `shallowEqual` 或改成多次单值选择。

### 难点二：撤销删除拿到的是一条空数据

**现状**：删除时把被删项存进 `lastRemoved` 用于撤销，撤销后插入的是一条 `undefined`，或者直接抛错说不能在已撤销的草稿上操作。

**原因**：存进去的是 immer 的草稿引用。recipe 执行完毕后草稿会被回收，引用失效。这个问题在开发环境更明显，因为 `autoFreeze` 会把草稿冻结，后续读取直接抛错。

**解法**：保存前用 `current()` 转成普通对象。如果只是需要 id 和文本，手工挑字段构造一个新对象也可以，成本更低。

### 难点三：列表上千条后每次操作都卡

**现状**：待办超过一千条时，勾选一项会让整页停顿一百毫秒以上，Profiler 显示时间花在 reducer 与渲染两侧。

**原因**：immer 的 `autoFreeze` 会深度冻结新状态，节点越多遍历越久；同时 `useSelector` 返回整个 `list`，任意一项变化都会让列表容器重渲染，所有子项跟着重渲染。

**解法**：分三步。把列表项拆成独立组件并用 `memo` 包裹，只传 `id`，组件内部用 `useSelector` 取自己那条；`useSelector` 的选择器改成按 id 取单条，避免整个数组变化就触发父级；状态规模再大时考虑 `createEntityAdapter` 做归一化存储，把数组变成 `ids` 加 `entities` 的字典，单条更新只影响一条记录。

## 面试考点精讲

### 题目1：Redux Toolkit 解决了什么问题，createSlice 做了什么？

**【标准答案】**
> 它把手写 Redux 的三笔样板成本收进一个函数：action 常量与 creator 自动生成、不可变更新交给 immer、模块合并交给 `configureStore`。

① **消灭样板**：`createSlice` 的 `reducers` 里每写一个方法，就自动得到一个同名 action creator，type 是 `slice名/方法名`。不用再定义常量、不用再写 `switch`，也就不会出现常量拼错导致 `default` 分支静默返回的问题。

② **接管不可变**：reducer 里可以直接 `state.value += 1`，因为拿到的是 immer 的草稿。草稿通过 Proxy 记录改动路径，函数结束后按路径复制节点，未改动的部分继续共享原引用，结构共享让 `memo` 与浅比较继续有效。

③ **收敛配置**：`configureStore` 默认接入 thunk、不可变检查、可序列化检查与 DevTools，开发环境能直接发现「直接改 state」和「塞了不可序列化值」两类错误，生产构建自动剔除这些检查。

④ **代价与边界**：Proxy 与冻结都有运行时开销，深层大对象在每次更新时都要遍历，超大数据量下不如手写展开快；同时 action 与 reducer 被绑定在 slice 内，跨 slice 复用要靠 `extraReducers`，边界不如手写清晰。选择它的前提是「业务复杂度高于极致性能要求」。

**【机制串联】**
dispatch(action) → slice reducer 收到草稿 → recipe 改草稿 → immer 按路径复制生成新状态并冻结 → store 通知订阅者 → `useSelector` 比较切片引用 → 变化则重渲染。

**【场景延伸】**
- 面试官问 immer 能不能完全替代展开运算符。答：业务代码可以，但极端性能场景下要慎用，`autoFreeze` 的深遍历成本随状态规模线性增长。
- 面试官问 RTK 和老 Redux 的 store 有什么不同。答：模型没变，仍是单一状态树加纯函数 reducer，变的是写法与默认配置。
- 面试官问团队已有老项目要不要迁。答：新模块用 RTK，老模块按需迁，两者可以在同一个 `configureStore` 里共存，因为 reducer 签名一致。

**【追问】**
- `createSlice` 返回的对象里有几样东西？答：`name`、`reducer`、`actions`、`caseReducers`，其中 `reducer` 拿去注册，`actions` 拿去 dispatch。
- 为什么 reducer 里不能发请求？答：reducer 必须是纯函数，同样输入必须得到同样输出，异步与随机都会破坏可预测性与时间旅行调试。
- `extraReducers` 和 `reducers` 的区别是什么？答：前者响应外部 action 且不生成 action creator，后者生成自己的 action creator。

**【易错】** 在 reducer 里既改草稿又 `return` 一个新对象，immer 直接抛错，还会误以为是 RTK 的 bug。

### 题目2：immer 为什么能让你直接修改 state，它怎么保证不可变？

**【标准答案】**
> 你改的不是真状态，是被 Proxy 包裹的草稿；改动被记录成路径清单，函数结束后按清单复制节点生成新对象，未触达的节点保持原引用。

① **草稿与拦截**：`produce(base, recipe)` 先创建一棵草稿树，每个对象与数组都被 Proxy 包住。`state.value = 1` 触发 `set` 拦截，immer 在内部记录「这条路径被改过」，同时把值写进草稿的副本，原对象完全不动。

② **按需复制**：recipe 结束后，immer 沿着被标记的路径从根往下复制，只复制涉及改动的节点。没被改的子树直接沿用原引用，这就是结构共享，也是「改了根节点但没改的分支引用不变」的原因。

③ **冻结兜底**：产出的新状态默认被 `Object.freeze` 深冻结（`autoFreeze`）。开发阶段任何对结果的直接赋值都会抛错，防止「以为在改草稿其实改了共享状态」这类隐蔽 bug。

④ **边界与代价**：只有普通对象、数组、`Map`、`Set` 能被草稿化，类实例与 `Date` 被当作不可变值整体保留；Proxy 拦截与深冻结都有成本，状态越大越明显。所以 immer 适合业务状态，不适合每帧都在变的高频大对象。

**【机制串联】**
produce 创建 draft → Proxy 拦截赋值并记录路径 → recipe 执行完毕 → 沿路径复制节点、共享未改子树 → 冻结结果 → 返回新状态。

**【场景延伸】**
- 面试官问 `current()` 是干什么的。答：把草稿转成普通快照，需要在 recipe 内保存旧值时必须用它，否则存进去的是会失效的草稿引用。
- 面试官问 immer 会不会让 Redux 变慢。答：会带来额外开销，主要是深冻结与代理拦截，中等规模状态可以忽略，上千条的大数组需要配合归一化或关闭 `autoFreeze`。
- 面试官问原生 Redux 项目能不能单独用 immer。答：可以，`produce` 是独立库，在 reducer 里包一层即可，不必整体迁到 RTK。

**【追问】**
- 草稿上读完再写会出错吗？答：不会，读操作会被记录为依赖，写操作正常记录，只有把草稿存到外部才会出问题。
- 能不能关掉自动冻结？答：能，`setAutoFreeze(false)`，性能敏感场景可以关，但要自己保证不再改结果。
- 为什么不能既改草稿又返回新值？答：immer 无法判断哪份是最终结果，会直接抛错要求二选一。

**【易错】** 把 `state.list` 浅拷贝成普通数组（`[...state.list]`）再改，改动不被 Proxy 记录，状态看起来没变；直接引用 `state.list` 仍是草稿，改它会被记录。

### 题目3：slice 里的 reducer 和普通 reducer 有什么区别，写的时候要注意什么？

**【标准答案】**
> 签名一样，都是 `(state, action)` 返回新状态；区别在于 slice 版本的 `state` 是草稿，可以直接赋值，但必须遵守纯函数与二选一两条规则。

① **state 是草稿**：可以直接改属性、`push`、`splice`，也可以整体赋新值。不能把它浅拷贝成普通数组再改，那样绕过了 Proxy；直接引用 `state.list` 仍是草稿，改它会被记录。也不能把它存到 slice 之外，草稿在函数结束后失效。

② **二选一**：要么只改草稿不返回，要么直接返回一个全新状态。混用会抛错。重置类逻辑返回 `initialState` 更直观，局部更新类逻辑改草稿更省代码。

③ **保持纯净**：`Date.now()`、`Math.random()`、`nanoid()`、请求、`localStorage` 都不能进 reducer。需要这些值时用 `prepare` 提前算好放进 payload，让 reducer 只做「把值放进状态」这一件事。

④ **响应外部 action 用 extraReducers**：异步 thunk 的 `pending`、`fulfilled`、`rejected` 不属于本 slice 生成，必须挂在 `extraReducers` 上。`reducers` 里写了也不会收到，因为 action type 不匹配。

**【机制串联】**
action creator 生成 type 与 payload → dispatch → store 用 `combineReducers` 分发到对应 slice → slice reducer 在草稿上执行 → immer 产出新状态 → 订阅者收到通知。

**【场景延伸】**
- 面试官问两个 slice 要共享数据怎么办。答：数据归一个 slice 所有，另一个 slice 用 `extraReducers` 监听对方的 action 做同步，或者把共享部分单独抽一个 slice。
- 面试官问 slice 能不能拆文件。答：能，`reducers` 里的方法可以写在别的文件再引用进来，但 action type 前缀仍由 slice 的 `name` 决定。
- 面试官问为什么删除操作用 `filter` 比 `splice` 慢。答：`filter` 生成新数组，整个 `list` 被替换；`splice` 原地改，immer 只记录索引变动，数据量大时差异明显。

**【追问】**
- `prepare` 在什么时候执行？答：调用 action creator 时执行，属于事件处理阶段，可以包含不纯操作。
- reducer 里能读 `getState()` 吗？答：不能，slice reducer 只拿自己那片 state，需要跨片读取应该放到 thunk 里。
- 一个 action 能被多个 slice 响应吗？答：能，各自在 `extraReducers` 里 `addCase` 同一个 action type 即可。

**【易错】** 在 reducer 里调 `nanoid()` 生成 id，开发环境被警告，时间旅行时每次回放都得到不同 id。

## 参考文档

- [Redux Toolkit：createSlice](https://redux-toolkit.js.org/api/createSlice)
- [Redux Toolkit：configureStore](https://redux-toolkit.js.org/api/configureStore)
- [Redux Toolkit：createAsyncThunk](https://redux-toolkit.js.org/api/createAsyncThunk)
- [Immer 官方文档：produce 与草稿](https://immerjs.github.io/immer/produce)
- [Redux 官方教程：不可变更新模式](https://redux.js.org/usage/structuring-reducers/immutable-update-patterns)
- [Redux 风格指南](https://redux.js.org/style-guide)
- [React Redux：useSelector](https://react-redux.js.org/api/hooks)

## 总结

Redux Toolkit 没有改 Redux 的模型，改的是写法。`createSlice` 把 action 与 reducer 合并到一个配置对象里，`configureStore` 把中间件与开发检查接好，immer 把不可变更新变成直接赋值。

immer 的机制值得记牢：改的是草稿，记录的是路径，产出的是按路径复制的新树，未改的子树继续共享引用。正因为共享，`memo` 与浅比较才继续有效。

写 slice 有三条硬规矩：state 是草稿不要外传、改草稿与返回新值二选一、reducer 里不做副作用。记住这三条，剩下的是组织问题：谁拥有数据、谁响应谁、异步放在哪一层。
