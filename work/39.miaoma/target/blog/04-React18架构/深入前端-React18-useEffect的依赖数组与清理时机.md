# 深入前端: React18-useEffect 的依赖数组与清理时机

> `useEffect` 的难点从来不是语法，而是时序。依赖数组决定它何时重跑，清理函数决定上一次的残局由谁收拾，两者配合才构成一次完整的副作用事务。本文把「渲染后执行、清理后重跑」这条链路讲透，并给出引用类型依赖、竞态请求、布局读写三类真实场景的处理办法。

## 纲要

- 副作用的边界
  - 渲染期应该只做计算
  - 哪些事情必须放到 effect 里
- 依赖数组的三种形态
  - 不写、空数组、带依赖
  - 每种形态对应的执行次数
- 清理函数的时机
  - 卸载前与重跑前
  - 严格模式下的模拟卸载
- 闭包与过期依赖
  - 遗漏依赖的两种后果
  - exhaustive-deps 的作用与妥协
- 引用类型依赖
  - 对象、数组、函数为什么每次都不同
  - 稳定引用的三种手段
- effect 与 layout effect 的时序差
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## 副作用的边界

对 `useEffect`，最常见的定位只有一句话：重点关注副作用这个概念。所谓副作用，是「除了返回值之外，还对外部世界产生了影响」的操作。改 `document.title`、写 `localStorage`、发请求、订阅事件、操作 DOM，都属于这一类。

组件函数本身必须是纯的。它可能在渲染期被调用多次，可能被中断后重来，如果在函数体里直接发请求，一次渲染就会打出多个请求。所以这些操作必须挪到提交之后，也就是 `useEffect` 执行的那一时刻。

```tsx
// 错误：渲染期就产生了副作用
function Bad({ id }: { id: string }) {
  fetch(`/api/item/${id}`); // 每次渲染都发一次
  return <div>{id}</div>;
}

// 正确：提交后按依赖触发
function Good({ id }: { id: string }) {
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/item/${id}`, { signal: controller.signal });
    return () => controller.abort();
  }, [id]);
  return <div>{id}</div>;
}
```

最直观的例子是把点击次数同步到标题上。状态变化本身没法直接改 `document.title`，只能通过副作用把状态的变化「搬」到 DOM 之外的地方。

```tsx
useEffect(() => {
  document.title = `你点击了 ${count} 次`;
}, [count]);
```

## 依赖数组的三种形态

同一个 `useEffect`，依赖数组怎么写，执行次数完全不同。

| 写法 | 执行时机 | 典型用途 | 风险 |
|---|---|---|---|
| 不写第二个参数 | 每次渲染后都执行 | 几乎不用 | 极易造成死循环 |
| `[]` | 仅挂载后执行一次 | 一次性订阅、初始化 | 闭包锁死首次快照 |
| `[a, b]` | 挂载后执行，`a` 或 `b` 变化后重跑 | 绝大多数场景 | 漏依赖导致读到旧值 |
| `[obj]` | 引用变化就重跑 | 谨慎使用 | 每次渲染都是新引用，等于不写 |

不写依赖数组等于放弃控制。只要组件重渲染，effect 就执行，如果 effect 内部又触发了状态更新，就会形成渲染与副作用的死循环。这个写法在代码审查里应该直接被拦掉。

空数组的语义是「只在挂载后执行一次」，但它同时把闭包锁死在首次渲染。定时器、订阅回调里读到的状态永远是初始值，这是最常见的过期快照问题。解决方式有两个：把用到的值放进依赖数组，或者改用函数式更新与 `useRef` 镜像。

带依赖的形态是默认选择。React 在每次渲染后比较新旧依赖数组，逐项用 `Object.is` 判断，有一项不同就执行清理函数再执行新的 effect。

```mermaid
flowchart TB
    A["组件渲染"] --> B["commit 提交 DOM"]
    B --> C{"依赖是否变化"}
    C -->|首次挂载| D["执行 effect"]
    C -->|有变化| E["执行上一次的清理函数"]
    E --> F["执行本次 effect"]
    C -->|无变化| G["跳过"]
    D --> H["等待下一次渲染或卸载"]
    F --> H
    H --> I{"组件卸载"}
    I -->|是| J["执行清理函数"]
```

这张图里有一处容易被忽略：清理函数总是成对出现，执行新 effect 之前一定先执行旧的清理。所以清理逻辑必须和 effect 逻辑严格对应，注册了什么就撤销什么。

## 清理函数的时机

清理函数在三种时刻执行：

- 组件卸载前。
- 依赖变化导致 effect 重跑之前。
- 开发环境严格模式下，挂载后立即模拟一次卸载再重新挂载。

第三种是开发环境里能观察到的现象。一个空依赖的 effect，打印了两次，去掉 `StrictMode` 就恢复一次。这不是 bug，而是有意的检测：它验证清理函数是否真的把资源释放干净，因为「挂载、卸载、再挂载」正是用户快速切换页面时会发生的事。

```tsx
useEffect(() => {
  const timer = setInterval(() => setCount((c) => c + 1), 1000);
  return () => clearInterval(timer); // 少了这句，切换页面后定时器仍在跑
}, []);
```

清理函数的返回值必须是函数。写成 `return clearInterval(timer)` 会让 `clearInterval` 立即执行并把 `undefined` 作为返回值，定时器根本没被登记清理。这是一个真实的低级错误，后果是内存泄漏与状态更新到已卸载组件。

## 闭包与过期依赖

effect 内部的函数捕获的是当次渲染的变量。如果某个变量参与了计算却没进依赖数组，effect 重跑时读到的仍然是旧值。

```tsx
useEffect(() => {
  const id = setInterval(() => {
    setCount(count + 1); // count 永远是首次渲染的 0
  }, 1000);
  return () => clearInterval(id);
}, []); // 漏了 count
```

这段代码的界面停在 1，原因和 `useState` 的快照问题同源。修法有两种，一种是补上 `count` 依赖，代价是每次计数都销毁重建定时器；另一种是改用 `setCount(c => c + 1)`，让计算发生在更新时，依赖数组保持为空，定时器全程只建一次。

第二种更好，不是因为它更短，而是因为它把「读取最新值」这个需求从依赖层面转移到了更新语义层面，副作用因此不需要随状态重建。

`eslint-plugin-react-hooks` 的 `exhaustive-deps` 规则会自动检查遗漏。它的告警值得当成错误处理，但也要理解它的局限：它只看静态引用，无法判断某个值是否真的需要触发重跑。遇到确实不该重跑的场景，正确做法是重构逻辑，而不是加一行 `eslint-disable-next-line` 了事。

## 引用类型依赖

在组件体内就地创建的对象、数组、函数，每次渲染都会重新创建，引用永远不同；来自 props、state、模块顶层常量或 `useRef().current` 的引用不会因渲染而改变。把前者直接放进依赖数组，effect 就等于每次渲染都执行。

```tsx
// options 每次渲染都是新对象，effect 每次都跑
function Search({ keyword }: { keyword: string }) {
  const options = { keyword, pageSize: 20 };
  useEffect(() => {
    query(options);
  }, [options]);
  return null;
}
```

三种处理手段，按推荐顺序排列。

第一种是把依赖拆到原始值。上例把 `options` 拆成 `keyword` 与常量 `pageSize`，依赖写成 `[keyword]`，effect 只在关键词变化时执行。这是最彻底的做法。

第二种是用 `useMemo` 稳定对象引用，依赖是对象内部真正变化的字段。

```tsx
const options = useMemo(() => ({ keyword, pageSize: 20 }), [keyword]);
```

第三种是把函数提到组件外部，或用 `useCallback` 包裹。事件处理函数作为依赖时尤其常见，因为内联箭头函数每次都是新引用。

```tsx
const handleSave = useCallback(() => save(draft), [draft]);
useEffect(() => {
  window.addEventListener('keydown', handleSave);
  return () => window.removeEventListener('keydown', handleSave);
}, [handleSave]);
```

这段代码里，清理函数必须用同一个函数引用才能正确解绑。如果 effect 里写的是内联函数、清理时又写了另一个内联函数，解绑会失败，监听器越积越多。

## effect 与 layout effect 的时序差

`useLayoutEffect` 在 DOM 变更后、浏览器绘制前同步执行，`useEffect` 通常在绘制之后异步执行；由交互触发的更新可能被 React 提前到绘制前同步 flush。差异有两个后果：前者能读到最新布局，但会阻塞绘制；后者不阻塞，但已经画过一帧，这时写样式会看到可见跳动，读布局属性还会多一次强制同步布局。

```tsx
// 需要在绘制前测量并调整，避免闪一下
useLayoutEffect(() => {
  const h = boxRef.current!.offsetHeight;
  setHeight(h);
}, []);
```

服务端渲染环境不执行 `useLayoutEffect`，开发环境会警告它的结果无法编码进 HTML。工程上常见的解法是封装一个同构 hook，这在组件库里有真实实现：

```ts
import { useEffect, useLayoutEffect } from 'react';

// 服务端没有 DOM，退回 useEffect；浏览器用 useLayoutEffect
export const useIsomorphicEffect =
  typeof document !== 'undefined' ? useLayoutEffect : useEffect;
```

这里用 `typeof document` 而不是 `typeof window` 判断，是因为回调访问的是 `document`（例如 `document.title`），让判断对象与实际要用的 API 对齐更贴合回调的真实依赖。

## API 速览

| API | 作用 | 关键行为 |
|---|---|---|
| `useEffect(fn, deps?)` | 提交后执行副作用 | 返回清理函数，通常在绘制后异步执行；交互触发的更新可能提前到绘制前 flush |
| `useLayoutEffect(fn, deps?)` | 绘制前同步执行 | 阻塞绘制，SSR 下不可用 |
| `useIsomorphicEffect` | 同构封装 | 按 `typeof document` 选择实现 |
| 清理函数 | 释放资源 | 卸载前与重跑前各执行一次 |
| `AbortController` | 取消请求 | 在清理函数里 `abort()` 避免竞态 |
| `exhaustive-deps` | 依赖检查 | 静态分析，需配合逻辑重构而非禁用 |

## Demo 简单示例

一个带竞态处理的搜索组件，把依赖、清理、取消三件事串起来。

```tsx
import { useEffect, useState } from 'react';

export function SearchBox() {
  const [keyword, setKeyword] = useState('');
  const [list, setList] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!keyword) {
      setList([]);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    fetch(`/api/search?q=${encodeURIComponent(keyword)}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        setList(data);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setLoading(false);
        }
      });

    return () => controller.abort(); // 关键词变化时取消上一次请求
  }, [keyword]);

  return (
    <div>
      <input value={keyword} onChange={(e) => setKeyword(e.target.value)} />
      {loading && <p>搜索中</p>}
      <ul>{list.map((item) => <li key={item}>{item}</li>)}</ul>
    </div>
  );
}
```

没有清理函数时，快速输入会让多个请求并发返回，先发的请求后到，界面显示的是旧关键词的结果。这就是竞态。`abort()` 让过期请求直接失败，`catch` 里过滤掉 `AbortError`，避免把取消当成错误提示。

再看一个测量场景，验证两个 effect 的时序差。

```tsx
useEffect(() => {
  console.log('effect', boxRef.current?.offsetHeight); // 绘制后
}, []);

useLayoutEffect(() => {
  console.log('layout', boxRef.current?.offsetHeight); // 绘制前，布局已就绪
}, []);
```

两个日志都能读到高度，但 `useLayoutEffect` 里读到的是本次渲染后的布局，`useEffect` 里读到的是浏览器完成绘制之后的状态。需要根据布局同步调整样式时，必须用前者，否则用户会看到一帧错位。

## 项目难点与解决方案

### 难点一：切换到别的页面后定时器还在跑

**现状**：列表页有一个每三秒刷新一次数据的定时器，用户切到详情页后控制台仍在持续打印，返回列表页后刷新的频率翻倍。

**原因**：effect 里注册了定时器但清理函数写成了 `return clearInterval(timer)`，导致 `clearInterval` 立即执行、返回值是 `undefined`。组件卸载时没有任何清理动作，旧定时器残留；重新挂载又注册一个，频率累加。

**解法**：清理函数必须返回一个函数，写成 `return () => clearInterval(timer)`。同时在开发环境保留 `StrictMode`，它会模拟一次卸载重挂载，能立刻暴露清理不彻底的问题。

### 难点二：搜索框快速输入时结果错乱

**现状**：输入关键词时列表偶发显示上一次的结果，网络慢的时候尤其明显。

**原因**：每次关键词变化都发一次请求，但没有取消上一次。多个请求并发返回，后返回的响应覆盖了先返回的，界面状态与当前输入不一致。

**解法**：在 effect 里创建 `AbortController`，把 `signal` 传给 `fetch`，清理函数调用 `abort()`。同时在 `catch` 里过滤 `AbortError`，避免取消被当成异常展示。若不支持取消，改用请求序号比对，只接受最新一次的结果。

### 难点三：对象依赖导致接口被反复调用

**现状**：一个查询组件每次父组件重渲染都重新请求接口，Network 面板里出现大量重复请求。

**原因**：查询参数写在组件内以对象字面量形式构造，每次渲染都是新引用，放进依赖数组后 `Object.is` 判定为变化，effect 每次都重跑。

**解法**：把对象拆成原始值放进依赖，或用 `useMemo` 按字段稳定引用。若参数来自父组件，父组件也要保证引用稳定，否则优化只做了一半。根治方式是让 effect 依赖真正决定结果的字段，而不是承载字段的容器。

## 面试考点精讲

### 题目1：useEffect 的清理函数在什么时候执行，为什么必须有返回值？

**【标准答案】**
> 清理函数在组件卸载前、依赖变化导致重跑前、以及开发环境模拟卸载时执行，它的作用是让上一次副作用留下的资源被对称释放。

① **三个执行时机**：依赖数组中任意一项变化时，React 先执行上一次的清理函数，再执行新的 effect；组件卸载时执行最后一次清理；`StrictMode` 下挂载后会立即模拟一次卸载再挂载，用来验证清理是否彻底。

② **对称释放的原则**：effect 里注册了什么，清理里就要撤销什么。注册定时器要 `clearInterval`，添加监听要 `removeEventListener`，发起请求要 `abort`，建立订阅要调用返回的取消函数。缺少对应关系就会残留。

③ **返回值必须是函数**：React 只认函数类型的返回值。写成 `return clearInterval(timer)` 会让清理立即执行并返回 `undefined`，等于完全没清理。这是实践中最常见的写法错误。

④ **不能靠卸载兜底**：很多人以为清理只在卸载时跑，忽略依赖变化时的重跑。若清理缺失，每次依赖变化都会多留一份资源，定时器叠加、监听器累积，症状随交互次数恶化，而不是等到离开页面才出现。

**【场景延伸】**
- 面试官问严格模式下 effect 执行两次是否正常。答：正常，这是有意的检测机制，用于暴露清理不彻底与副作用不纯，生产构建不会双调用。
- 面试官问清理函数里能不能更新状态。答：不建议，卸载阶段的更新无效且可能报警告，需要保留的数据应提前写入 ref 或外部存储。
- 面试官问 useEffect 能否返回 Promise。答：不能，返回 Promise 会被当成清理函数导致报错，异步逻辑要包在内部函数里执行。

**【追问】**
- 空依赖的 effect 清理函数何时执行？答：只在组件卸载时执行一次，严格模式下会多一次模拟卸载。
- 清理函数能拿到旧值吗？答：能，它闭包捕获的是创建它的那次渲染的变量，这正好用于撤销那一次注册的资源。

**【易错】** 认为清理只在卸载时发生，实际依赖变化时的重跑前也会执行，这是资源叠加类 bug 的根源。

### 题目2：依赖数组写 `[]`、不写、写具体依赖，三者有什么区别？

**【标准答案】**
> 三者分别对应「只跑一次」「每次都跑」「依赖变化才跑」，选择依据是副作用依赖哪些外部值，而不是希望它跑几次。

① **不写第二个参数**：每次渲染后都执行。这等于放弃控制，若 effect 内更新了参与渲染的状态，就会形成渲染与副作用的死循环。除了调试，生产代码不应出现这种写法。

② **空数组**：只在挂载后执行一次，清理只在卸载时执行。代价是闭包锁死首次渲染的所有变量，定时器与订阅回调读到的都是初始值，必须配合函数式更新或 ref 镜像才能拿到最新状态。

③ **带依赖**：每次渲染后逐项用 `Object.is` 比较，有变化就重跑。这是默认选择，依赖应包含 effect 中读取的所有响应式值，遗漏会导致读到过期数据。

④ **依赖不等于执行次数**：把依赖理解成「什么时候需要重新建立副作用」比理解成「控制执行次数」更准确。为了少跑几次而删依赖，换来的通常是难以复现的陈旧数据问题，代价远大于多跑几次的开销。

**【场景延伸】**
- 面试官问依赖数组里放对象会怎样。答：每次渲染对象引用都不同，effect 等于每次都跑，需要拆成原始值或用 `useMemo` 稳定引用。
- 面试官问能不能用 ref 绕过依赖。答：能，把最新值写进 ref，effect 读 `ref.current`，依赖可以留空；代价是可读性下降，只适合确实需要「只注册一次」的场景。
- 面试官问 ESLint 报缺依赖该怎么办。答：优先重构逻辑，把不需要触发重跑的部分移出 effect，或改用函数式更新，而不是直接禁用规则。

**【追问】**
- 多个依赖中只有一项变化，effect 会跑几次？答：一次，依赖数组是整体比较，任一变化即重跑，不会按项分别执行。
- 依赖顺序影响结果吗？答：不影响执行，只影响比较，顺序不同但集合相同视为等价。

**【易错】** 把空数组当成「只执行一次」的优化手段，忽略它同时冻结了闭包里的所有值。

### 题目3：useEffect 里请求数据为什么要处理竞态，怎么处理？

**【标准答案】**
> 因为请求返回顺序与发起顺序无关，后发先至会覆盖新结果；处理方式是在清理函数里取消请求或丢弃过期响应。

① **竞态的成因**：每次依赖变化都发起新请求，旧请求没有被取消。网络延迟不同导致旧请求的响应可能晚于新请求到达，`setState` 之后界面显示的是与当前参数不匹配的旧数据。

② **取消请求的做法**：在 effect 内创建 `AbortController`，把 `signal` 传给 `fetch`，清理函数调用 `abort()`。依赖一变，上一次请求立即失败，`catch` 中过滤 `AbortError` 即可，这是首选方案，因为它同时节省了带宽。

③ **丢弃过期响应的做法**：用一个布尔标记或递增序号，响应回来时判断是否仍是最新一次请求，不是就直接 return。适用于不支持取消的客户端或第三方 SDK。

④ **为什么必须放在清理函数里**：取消动作与请求动作是一对资源，必须成对出现，放在清理函数保证依赖变化与卸载两种场景都被覆盖。放在组件卸载的单独逻辑里会漏掉依赖变化的情况，这也是把副作用当资源管理的核心思路。

**【场景延伸】**
- 面试官问不处理竞态会有什么表现。答：快速切换筛选条件时列表闪回旧数据，网络越慢越明显，本地开发不易复现。
- 面试官问能不能用防抖代替取消。答：防抖减少请求数量但不消除竞态，慢请求仍可能后到，两者解决不同问题，可叠加使用。
- 面试官问 React Query 这类库怎么处理。答：库内部用请求键与取消机制管理，组件只需声明依赖，竞态与缓存都由库兜住。

**【追问】**
- `AbortError` 不处理会怎样？答：取消会被当作请求失败展示错误提示，用户看到无意义的报错。
- 取消会不会影响服务端逻辑？答：不会，取消只中断客户端接收，服务端可能已处理完，需要幂等设计配合。

**【易错】** 只在组件卸载时取消请求，漏掉依赖变化时的重跑，竞态依然存在。

## 参考文档

- [React 官方文档：useEffect](https://react.dev/reference/react/useEffect)
- [React 官方文档：Synchronizing with Effects](https://react.dev/learn/synchronizing-with-effects)
- [React 官方文档：You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)
- [React 官方文档：useLayoutEffect](https://react.dev/reference/react/useLayoutEffect)
- [React 官方文档：StrictMode 与副作用双调用](https://react.dev/reference/react/StrictMode)
- [A Complete Guide to useEffect](https://overreacted.io/a-complete-guide-to-useeffect/)
- [MDN：AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)

## 总结

`useEffect` 的本质是把「渲染之外的动作」做成一次可重放的事务：依赖变化时先撤销上一次，再执行这一次。理解这一点，依赖数组与清理函数就不再是两条独立规则，而是同一套事务语义的两端。

三个判断标准可以覆盖大多数场景。依赖写的是 effect 真正读取的响应式值，不是希望它运行的次数；清理函数必须与注册动作严格对称，且必须以函数形式返回；引用类型依赖要拆到原始值或稳定引用，否则等于不写依赖数组。

时序上还有一条分界线：需要在绘制前读写布局用 `useLayoutEffect`，其余一律用 `useEffect`，服务端渲染环境用同构封装兜底。把这几条落实，副作用相关的疑难问题基本只剩业务逻辑本身的复杂度。
