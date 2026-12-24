# 深入前端: React18-Suspense 的抛异常协议与 lazy

> React 的渲染是同步的：从根往下走，遇到什么就渲染什么。可一旦某个组件依赖的数据还没到，同步模型就没有位置放这个「等待」。Suspense 的解法很反直觉，它让组件在渲染时直接 `throw` 一个 Promise，把等待变成一次异常，由边界接住并渲染 fallback。理解这个协议，才能解释为什么少写一个缓存就会无限 loading，为什么拒绝的 Promise 要交给错误边界。

## 纲要

- 同步渲染与异步资源的冲突
  - 渲染器不知道如何处理 Promise
  - 没有边界时的表现
- 抛异常协议
  - `throw promise` 的三态语义
  - 边界捕获、挂起、恢复重试
  - 为什么必须缓存 Promise 状态
- `React.lazy` 做了什么
  - 动态 `import` 的产物
  - 默认导出与 `then` 映射
  - 自动拆包与路由级切分
- 边界的嵌套与职责
  - 最近的边界先接住
  - 多层 fallback 的呈现顺序
  - 与 `ErrorBoundary` 的分工
- 过渡与闪烁
  - 同步更新直接掉进 fallback
  - `startTransition` 保留旧内容
- 工程实践与坑位
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## 同步渲染与异步资源的冲突

React 的渲染流程是一条同步的深度优先遍历：进入一个组件，调用它的函数，拿到返回的元素，继续往下。整条链路没有 `await` 的位置，因为返回值必须是可渲染的元素，不能是 Promise。

这条约束带来一个直接的后果：如果组件在渲染时需要一个还没就绪的值，它没有合法的表达方式。返回 `null` 表示「这里什么都不渲染」，但那会让布局塌陷；返回占位骨架表示「假装在加载」，但加载完成后没人通知它重新渲染；把加载状态提到父组件，又会让每个异步依赖都把状态往上冒，最终整个页面被 loading 状态污染。

没有边界时不会报错，而是整棵树停在挂起状态：`createRoot` 下容器保持空白，直到模块加载完才自动补上；在同步输入里挂起则会收到 `A component suspended while responding to synchronous input…` 的警告。真正报「不是一个合法组件」的是 `lazy` 解析出的模块没有 `default` 的情况（见下文具名导出的映射）。原因是渲染器在遍历时遇到了一个「还没准备好」的组件，没有边界可以承接，只能把问题抛给上层。

Suspense 的思路是把这件事变成协议：组件在渲染时如果缺少数据，就 `throw` 一个 Promise，表示「我还没好，等我这个 Promise 结束再来」。渲染器捕获这个异常，识别出它是 Promise 而不是真正的错误，于是不再往下渲染这棵子树，转而向上找最近的 Suspense 边界，把 fallback 渲染出来。Promise 结束后，React 重新调度这次渲染，组件再次执行，这一次数据已经在缓存里，正常返回元素。

```mermaid
stateDiagram-v2
    [*] --> 渲染组件
    渲染组件 --> 读取缓存: 执行函数体
    读取缓存 --> 返回元素: 状态为 fulfilled
    读取缓存 --> 抛出Promise: 状态为 pending
    读取缓存 --> 抛出错误: 状态为 rejected
    抛出Promise --> 渲染fallback: 最近的边界接住
    渲染fallback --> 等待结束: Promise settle
    等待结束 --> 渲染组件: 重新调度
    抛出错误 --> 错误边界: 交给 ErrorBoundary
    返回元素 --> [*]
```

这个状态机解释了 Suspense 的两个必备条件：一是必须有一个边界在上方，否则抛出的 Promise 无人接管；二是缓存必须记录 Promise 的状态，否则每次重试都会重新发起请求、重新抛出新 Promise，永远走不到 fulfilled。

## 抛异常协议的三态

协议本身很简单，一个能参与 Suspense 的数据读取函数只需要处理三种状态。

```tsx
type Resource<T> = {
  status: 'pending' | 'fulfilled' | 'rejected';
  value?: T;
  error?: unknown;
  promise?: Promise<void>;
};

function read<T>(resource: Resource<T>): T {
  if (resource.status === 'fulfilled') return resource.value as T;
  if (resource.status === 'rejected') throw resource.error;
  throw resource.promise;
}
```

`fulfilled` 时直接返回数据，组件正常渲染。`pending` 时抛出那个 Promise，React 挂起这棵子树。`rejected` 时抛出错误，交给错误边界处理。

关键在于这个 `resource` 对象必须是稳定的。如果把创建 Promise 的代码写在组件函数体里，每次重渲染都会新建一个 Promise，状态永远是 `pending`，于是每次重试都重新挂起。常见的一个现象是：页面一直显示 loading，控制台能看到请求在反复发起，因为每次渲染都在 `throw new Promise(...)`。

正确的做法是把请求和状态存在组件之外，或者用 `useRef` 挂载一次：

```tsx
function useResource<T>(factory: () => Promise<T>) {
  const ref = useRef<Resource<T>>();

  if (!ref.current) {
    const resource: Resource<T> = { status: 'pending' };
    resource.promise = factory().then(
      (value) => {
        resource.status = 'fulfilled';
        resource.value = value;
      },
      (error) => {
        resource.status = 'rejected';
        resource.error = error;
      }
    );
    ref.current = resource;
  }

  return read(ref.current);
}
```

这段代码有一个隐含前提：`factory` 只在首次渲染时执行。如果 `factory` 依赖了会变化的参数（比如详情页的 id），就要在 id 变化时重建 resource，否则会读到上一个 id 的数据。这是 Suspense 数据层最常见的 bug，表现为切换详情后内容不更新。

`read` 的写法在 React 18 里属于「手动实现」，React 19 提供了 `use` 来统一这件事：

```tsx
const data = use(fetchData(id));
```

`use` 接收一个 Promise 或 Context，内部会处理挂起与恢复。它比手写 `read` 少了一层缓存管理，但仍要求调用方保证 Promise 不要每次渲染都新建，比如用 `useMemo` 或在模块层缓存。`use` 自 React 19 起是正式 API（React 18 只能用 canary 版本），React 18 稳定版项目里更稳的做法还是自己封一层。

## React.lazy 做了什么

`React.lazy` 是这套协议最常用的封装。它接收一个返回 Promise 的函数，Promise 解析出的模块里必须有 `default` 导出，`lazy` 把这个默认导出包装成一个可以渲染的组件。

```tsx
const Header = React.lazy(() => import('./Header'));

<Suspense fallback={<div>加载中</div>}>
  <Header />
</Suspense>
```

`import()` 返回的是 `Promise<Module>`，模块对象长这样：`{ default: HeaderComponent }`。`lazy` 内部会读 `module.default`，如果模块用的是具名导出，就需要手动映射：

```tsx
const Header = React.lazy(() =>
  import('./Header').then((m) => ({ default: m.Header }))
);
```

这个映射不是可选的语法糖，而是必须的契约：`lazy` 只认 `default`。具名导出如果不做映射，页面会报「不是一个合法组件」，排查半天才发现是导出形式对不上。

`lazy` 的第二个价值是拆包。动态 `import()` 是最通用、无需额外配置的分割信号，Vite 与 Rollup 看到它会为这个模块单独产出一个 chunk；`manualChunks` 之类的配置也能切 chunk，但不会自动按路由或交互触发。对比很直观：静态导入时产物只有一个 js 文件，改成 `lazy` 加动态导入后，产物里多出 header 与 footer 两个独立 chunk。

拆包之后才有「按需加载」的可能。用随机数决定渲染 Header 还是 Footer，构建后打开网络面板，刷新时只加载当前分支对应的 chunk。这个演示说明拆包只是第一步，真正省下首屏流量的是「不渲染就不加载」。

真实项目里这个决策点通常在路由层：

```tsx
const routes = [
  { path: '/', component: React.lazy(() => import('./pages/Home')) },
  { path: '/detail', component: React.lazy(() => import('./pages/Detail')) },
  { path: '/user', component: React.lazy(() => import('./pages/User')) },
];
```

路由级切分是第一层，把首屏不需要的页面整体切出去；页面内部还可以继续按区块切，比如详情页的评论区、图表区。切得越细，首屏越小，但请求数越多，需要按实际网络条件权衡。经验上首屏只保留渲染必需的部分，其余按交互触发，比如点击标签页时才加载对应面板。

## 边界的嵌套与职责

Suspense 边界可以嵌套，规则是「最近的边界先接住」。

```tsx
<Suspense fallback={<div>页面加载中</div>}>
  <Layout>
    <Suspense fallback={<div>列表加载中</div>}>
      <List />
    </Suspense>
  </Layout>
</Suspense>
```

`List` 挂起时，内层边界接住，只让列表区域显示 loading，外层布局保持不动。这是 Suspense 最有价值的用法：把 loading 的范围压到最小，避免整页白屏。

多层边界的呈现顺序可以这样观察：外层 fallback 是「parent loading」，内层是「child loading」，两侧的等待时间不同。刷新后的现象是：先看到 parent loading，随后内层也开始挂起，画面切成 child loading，最后两块内容各自就绪。原因是外层组件自身也可能挂起（它的数据或子模块未就绪），一旦外层挂起，整棵子树被替换成外层的 fallback；等外层恢复，内层再挂起，于是又看到内层的 fallback。两次 loading 不是 bug，而是两个独立的挂起源依次发生。

这个现象带来一条实践建议：不要在同一个位置堆多层边界，除非每一层对应一个独立的、可解释的数据源。层次过多会让用户看到 loading 反复切换，体感比一次稍长的等待更差。

Suspense 只处理「等待」，不处理「失败」。Promise 被拒绝时抛出的错误必须由错误边界接住，否则会一路冒到根，整棵树卸载。

```tsx
class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('render error', error, info.componentStack);
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}
```

组合起来的结构是「外层错误边界、内层挂起边界」：

```tsx
<ErrorBoundary fallback={<div>加载失败，请重试</div>}>
  <Suspense fallback={<div>加载中</div>}>
    <Detail id={id} />
  </Suspense>
</ErrorBoundary>
```

这样成功走内容、等待走 fallback、失败走错误页，三种状态各有归属。

## 过渡与闪烁

Suspense 有一个体验问题：如果一次更新导致内容挂起，React 会把已经显示的树替换成 fallback，用户看到的是内容闪一下再回来。

原因在于更新优先级。同步更新（比如点击触发的 `setState`）必须立刻给出反馈，React 没有时间在后台准备新内容，只能先显示 fallback。如果这次挂起发生在「已经有内容」的状态下，就会出现闪烁。

`startTransition` 的作用是把这次更新标记为可中断的低优先级：

```tsx
const [isPending, startTransition] = useTransition();

const handleSelect = (id: string) => {
  startTransition(() => {
    setDetailId(id);
  });
};
```

被标记后，React 会先在后台渲染新内容，渲染过程中如果挂起，不会立刻切到 fallback，而是保留当前界面，等新内容就绪再替换。`isPending` 可以用来做一个不遮挡内容的加载指示，比如在顶部显示一条细进度条。

| 更新方式 | 挂起时的表现 | 适用 |
|---|---|---|
| 普通 `setState` | 立刻替换为 fallback | 首次加载、整块区域为空 |
| `startTransition` | 保留旧内容，就绪后替换 | 切换详情、切换标签页 |
| `useDeferredValue` | 旧值继续渲染，新值稍后跟上 | 搜索关键字驱动的大列表 |

这三者的差别在「谁在等」：`Suspense` 是渲染器等数据，`startTransition` 是让这次等待不阻塞界面，`useDeferredValue` 是让某个值慢一拍参与渲染。它们经常一起用，但职责不同。

## 工程实践与坑位

第一，`lazy` 只能在模块顶层调用。它返回的是一个组件类型，如果在组件内部调用，每次渲染都会创建新的组件类型，React 会认为类型变了，直接卸载重挂整棵子树。

第二，`lazy` 的组件必须有 `Suspense` 包裹。不是「建议」，是硬约束：没有边界时 Promise 无人消费，界面停在空白（`createRoot` 下），同步输入里还会收到挂起警告。

第三，`fallback` 不要用会引发布局抖动的元素。fallback 高度与内容高度差太多，切换时页面会跳。稳妥做法是给容器一个最小高度，或者用骨架屏占住位置。

第四，避免用变化的 `key` 包裹 Suspense 内容。`key` 变化会让整棵子树重建，挂起状态重置，表现为每次切换都重新 loading。

第五，预加载。`lazy` 的加载发生在首次渲染时，用户点击后才开始下载，会明显延迟。可以在空闲时提前触发 `import()`：

```tsx
const preloadDetail = () => import('./pages/Detail');

<button onMouseEnter={preloadDetail} onClick={() => navigate('/detail')}>
  查看详情
</button>
```

模块被 `import()` 过一次之后，打包器的模块缓存会命中，`lazy` 再次导入时几乎瞬间完成。这个技巧在路由跳转上收益最明显。

第六，服务端渲染下 `lazy` 的行为要单独验证。服务端没有真实的挂起等待，`lazy` 组件在服务端渲染时通常需要配合框架提供的能力（比如预加载所有异步模块），否则会出现服务端输出 fallback、客户端水合后立刻替换的闪烁。

## API 速览

| API | 作用 | 关键行为 |
|---|---|---|
| `React.lazy(factory)` | 定义异步组件 | `factory` 必须返回 `Promise<{ default: Component }>` |
| `<Suspense fallback>` | 挂起边界 | 子树挂起时渲染 `fallback` |
| `throw promise` | 挂起信号 | 渲染器识别为挂起而非错误 |
| `throw error` | 失败信号 | 交给最近的错误边界 |
| `use(promise)` | 读取异步值 | React 19 能力，内部处理挂起 |
| `startTransition` | 降低更新优先级 | 挂起时保留旧内容，避免闪烁 |
| `useTransition` | 拿到 `isPending` | 用于不遮挡内容的加载提示 |

## Demo 简单示例

一个手写资源读取加 `lazy` 的组合示例，覆盖挂起、恢复与失败三条路径。

```tsx
import React, { Suspense, useRef } from 'react';

type Resource<T> = {
  status: 'pending' | 'fulfilled' | 'rejected';
  value?: T;
  error?: unknown;
  promise?: Promise<void>;
};

function createResource<T>(factory: () => Promise<T>): Resource<T> {
  const resource: Resource<T> = { status: 'pending' };
  resource.promise = factory().then(
    (value) => {
      resource.status = 'fulfilled';
      resource.value = value;
    },
    (error) => {
      resource.status = 'rejected';
      resource.error = error;
    }
  );
  return resource;
}

function readResource<T>(resource: Resource<T>): T {
  if (resource.status === 'fulfilled') return resource.value as T;
  if (resource.status === 'rejected') throw resource.error;
  throw resource.promise;
}

const cache = new Map<string, Resource<{ title: string }>>();

function getUser(id: string) {
  if (!cache.has(id)) {
    cache.set(
      id,
      createResource(() =>
        new Promise((resolve) => setTimeout(() => resolve({ title: '用户 ' + id }), 1200))
      )
    );
  }
  return readResource(cache.get(id)!);
}

function UserCard({ id }: { id: string }) {
  const user = getUser(id);
  return <div style={{ padding: 12, border: '1px solid #ddd' }}>{user.title}</div>;
}

const LazyPanel = React.lazy(() =>
  new Promise<{ default: React.FC }>((resolve) => {
    setTimeout(() => resolve({ default: () => <div>异步面板已就绪</div> }), 800);
  })
);

export function SuspenseDemo() {
  const idRef = useRef('1');

  return (
    <div>
      <Suspense fallback={<div>用户信息加载中</div>}>
        <UserCard id={idRef.current} />
      </Suspense>

      <Suspense fallback={<div>面板加载中</div>}>
        <LazyPanel />
      </Suspense>
    </div>
  );
}
```

两个 `Suspense` 各自负责一块区域，互不影响。把 `cache` 换成每次渲染都新建的 resource，页面就会一直 loading，这个对比能直观看到缓存对协议的必要性。把 `createResource` 里的 `reject` 分支改成主动抛错，再在外面套一个错误边界，就能看到失败路径。

## 项目难点与解决方案

### 难点一：详情页切换后一直 loading，请求还在反复发

**现状**：详情页用 Suspense 加载数据，首次进入正常，切换到另一条详情后一直显示 loading，网络面板里同一个接口被连续请求十几次。

**原因**：资源缓存的 key 只用了接口路径，没有带 id，由此带出两种互斥的症状。一是命中旧 key：状态是 `fulfilled`，`read` 直接返回上一条数据，内容错了但不 loading、请求也不会暴涨。二是 key 缺失导致每次渲染都新建 Promise：新 Promise 没写回缓存，每次 `read` 都抛出新的 Promise，才会一直 loading、同一个接口被反复请求。文中「一直 loading + 请求十几次」只能是第二种，两种原因不能同时成立。

**解法**：先分清症状，一直 loading 的根因是新 Promise 没写回缓存，显示旧数据是命中了不带 id 的旧 key。缓存 key 必须包含所有影响结果的参数，`/api/detail?id=1` 与 `id=2` 是两个独立资源。同时在 id 变化时清掉旧资源的引用，避免读到过期数据。更彻底的做法是把资源创建收敛到一个带参数的 `useResource(id)`，让依赖关系显式化。

### 难点二：加上 Suspense 之后整页白屏，原本的内容全没了

**现状**：在一个已经渲染好的列表页里点击某一行打开详情，详情组件挂起，结果整个页面被替换成 fallback，用户失去上下文。

**原因**：`Suspense` 边界包在了路由出口的最外层，任何子组件的挂起都会让整个出口挂起。同步更新下 React 没有保留旧内容的余地，只能立刻显示 fallback。

**解法**：把边界下沉到详情面板自己身上，让列表区域不受影响；同时用 `startTransition` 包裹打开详情的更新，使挂起期间保留当前界面，新内容就绪后替换。两层一起改，才能做到「列表不动、面板局部 loading」。

### 难点三：lazy 拆包后首屏没变快，反而多了一次明显等待

**现状**：把一个首屏就要用的图表组件改成 `lazy`，构建产物确实拆出了独立 chunk，但首屏渲染时间反而变长，用户看到骨架屏的时间更久了。

**原因**：这个组件在首屏必然渲染，拆包只是把「一起下载」变成「先下载主包、再下载 chunk」，多了一次网络往返。拆包的价值在于「不渲染就不下载」，对必然渲染的组件是纯损失。

**解法**：区分「首屏必需」与「交互后需要」。首屏必需的组件保持静态导入，或者用预加载在 HTML 解析阶段就发起请求；交互后才出现的组件才用 `lazy`。判断标准是「这个组件在首屏渲染路径上吗」，在就不要拆。

## 面试考点精讲

### 题目1：Suspense 的实现原理是什么，抛异常协议是怎么工作的？

**【标准答案】**
> 组件在数据未就绪时 `throw` 一个 Promise，渲染器识别为挂起信号，向上找最近的边界渲染 fallback，Promise 结束后重新调度这次渲染。

① **挂起信号**：React 的渲染是同步遍历，没有 `await` 的位置。组件读取数据时如果状态是 `pending`，就抛出那个 Promise；渲染器在 `try/catch` 里捕获，判断抛出的不是 `Error` 而是 thenable，于是不当作错误处理，而是把这棵子树标记为挂起。

② **边界接管**：渲染器沿 Fiber 树向上找最近的 `Suspense` 边界，把它的 fallback 渲染出来，同时记录这次挂起等待的 Promise。挂起不会中断整棵树的渲染，兄弟节点与上层已提交的内容保持不变。

③ **恢复重试**：Promise settle 后触发一次重新调度，React 重新渲染这棵子树。此时数据已在缓存里，`read` 返回真实值，组件正常返回元素，fallback 被替换成内容。

④ **缓存的必要性**：这个协议要求 Promise 的状态被持久化。如果每次渲染都新建 Promise 并抛出，重试时仍然是 `pending`，就会无限循环。正确做法是把 `{ status, value, error }` 存在组件外或 `useRef` 里，`fulfilled` 返回值、`rejected` 抛错误、`pending` 抛 Promise。这也是为什么手写 Suspense 数据层时，缓存不是优化而是协议的一部分。

**【场景延伸】**
- 面试官问 Suspense 能不能捕获组件里的异步请求错误。答：不能，它只处理挂起；Promise 被拒绝时抛出的错误必须由错误边界接住。
- 面试官问为什么有的组件挂起后整页都在 loading。答：边界包得太靠上，最近的边界就是整页，应该把边界下沉到局部区域。
- 面试官问 React 19 的 use 和手写 read 有什么区别。答：`use` 内置了挂起与恢复的处理，调用方只需传 Promise，但仍要保证 Promise 不在每次渲染时新建。

**【追问】**
- 抛出普通 `Error` 会怎样？答：会被当作渲染错误，交给错误边界，没有错误边界就冒到根导致整树卸载。
- 挂起时兄弟组件会受影响吗？答：不会，React 只替换边界内的子树，边界外的已提交内容保持不动。

**【易错】** 在组件函数体里直接 `throw new Promise(...)`，每次渲染都是新 Promise，页面永远停在 fallback。

### 题目2：React.lazy 做了什么，为什么必须配 Suspense？

**【标准答案】**
> `lazy` 把动态 `import` 返回的 Promise 包装成一个可渲染的组件类型，首次渲染时它必然挂起，因此上方必须有边界接管。

① **包装模块为组件**：`lazy(factory)` 接收一个返回 `Promise<{ default: Component }>` 的函数，内部保存加载状态，渲染时若模块未就绪就抛出加载 Promise。模块就绪后返回 `default` 导出的组件，所以具名导出必须手动映射成 `default`。

② **触发代码分割**：动态 `import()` 是打包器识别分割点的信号，Vite 与 Rollup 会为它单独产出 chunk。这是 `lazy` 的第二个价值，产物从单文件变成多个 chunk，才有可能按需加载。

③ **必须有边界**：首次渲染时模块还没下载完，`lazy` 组件一定会挂起。没有 `Suspense` 包裹，抛出的 Promise 无人接管，渲染器无法继续，表现为报错或白屏。这不是可选的优化，而是使用前提。

④ **代价与边界**：`lazy` 引入了额外一次网络请求，对首屏必然渲染的组件是净损失。它适合「交互后才出现」或「路由级页面」这类不确定是否用到的模块。同时 `lazy` 必须在模块顶层调用，在组件内部调用会导致每次渲染产生新的组件类型，整棵子树被卸载重建。

**【场景延伸】**
- 面试官问怎么优化 lazy 的首屏体验。答：用预加载，在鼠标移入或路由预判时提前 `import()`，命中模块缓存后 `lazy` 几乎瞬间完成。
- 面试官问 lazy 组件能传 props 吗。答：能，包装后就是普通组件，props 正常传递，只是首次渲染会挂起。
- 面试官问路由级懒加载和组件级懒加载怎么选。答：路由级先做，收益最大且边界清晰；组件级只对体积大、非首屏必需的模块做。

**【追问】**
- 为什么 lazy 要求 default 导出？答：它内部按 `module.default` 取组件，这是固定契约，具名导出需要在 `then` 里重组成 `{ default: ... }`。
- lazy 和 Suspense 的顺序能反吗？答：不能，`lazy` 是组件，`Suspense` 是边界，边界必须在组件的祖先位置。

**【易错】** 在函数组件内部调用 `React.lazy`，每次渲染生成新类型，组件状态与 DOM 被反复销毁重建。

### 题目3：Suspense 与 ErrorBoundary 怎么配合，为什么会一直 loading？

**【标准答案】**
> 两者处理不同的结果：Suspense 接住挂起，ErrorBoundary 接住失败；一直 loading 的根因是 Promise 状态没有被缓存，重试时仍然是 pending。

① **职责划分**：Suspense 捕获的是 thenable，语义是「还没好」；ErrorBoundary 捕获的是 `Error`，语义是「出错了」。数据层在 `rejected` 时必须 `throw error`，让错误边界接管，否则错误会被当成挂起反复重试。

② **嵌套顺序**：错误边界在外、挂起边界在内，形成「成功渲染内容、等待渲染 fallback、失败渲染错误页」的三态结构。如果顺序反了，错误会先被 Suspense 看到，而它不处理 Error，最终仍会冒到根。

③ **一直 loading 的三个原因**：Promise 每次渲染都新建，状态永远 pending；缓存 key 与实际参数不匹配，读到旧资源又触发新请求；`read` 里 `fulfilled` 分支写错，返回了 `undefined` 导致组件再次抛错重试。三者都会表现为 fallback 不消失。

④ **排查方式**：先在 `read` 里打印 `status`，确认它是否曾经变成 `fulfilled`；再确认 resource 的创建是否只发生一次；最后检查 `then` 的两个回调是否都正确写回状态。把这三步走完，绝大多数无限 loading 都能定位，剩下的才是边界层级问题。

**【场景延伸】**
- 面试官问错误边界能不能捕获事件回调里的错误。答：不能，它只捕获渲染期、生命周期与构造函数里的错误，事件与异步回调需要 try/catch 或全局监听。
- 面试官问失败后如何重试。答：把错误边界的状态重置，同时清掉资源缓存，让下次渲染重新创建 Promise。
- 面试官问 Suspense 能不能捕获 SSR 中的挂起。答：取决于框架，流式渲染下服务端可以把 fallback 先发出去，再补内容，普通 `renderToString` 不支持。

**【追问】**
- 错误边界必须是类组件吗？答：捕获能力依赖 `getDerivedStateFromError` 与 `componentDidCatch` 两个生命周期，目前只有类组件能实现。
- 挂起中的 Promise 被拒绝会怎样？答：React 会把这次挂起转为错误，交给错误边界处理，fallback 被错误页替换。

**【易错】** 把 `rejected` 也当成挂起继续 `throw promise`，导致请求失败后页面永远停在加载态。

## 参考文档

- [React 官方文档：Suspense](https://react.dev/reference/react/Suspense)
- [React 官方文档：lazy](https://react.dev/reference/react/lazy)
- [React 官方文档：use](https://react.dev/reference/react/use)
- [React 官方文档：startTransition](https://react.dev/reference/react/startTransition)
- [React 18 发布说明：并发特性与 Suspense](https://react.dev/blog/2022/03/29/react-v18)
- [React 源码：ReactLazy.js](https://github.com/facebook/react/blob/main/packages/react/src/ReactLazy.js)
- [React 源码：ReactFiberThrow.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberThrow.js)

## 总结

Suspense 的核心不是组件，而是一套协议：数据没就绪就抛 Promise，渲染器挂起子树，边界渲染 fallback，Promise 结束后重试。协议能成立的前提是 Promise 状态被持久化，缺了缓存就会无限循环。

`lazy` 把这套协议用在模块加载上，顺带触发了代码分割。它的价值在「不渲染就不下载」，所以对首屏必然渲染的组件是负担，对路由页面与交互后才出现的模块才是收益。

工程上要盯三件事：边界下沉到最小区域、错误边界与挂起边界各司其职、用 `startTransition` 避免已有内容被 fallback 顶掉。这三件事决定 Suspense 是让体验变好还是变差。
