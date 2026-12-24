# 深入前端: React18-嵌套路由与 Outlet 的上下文传递

> 嵌套路由的价值不在「少写几行配置」，而在「父层只渲染一次」。侧边栏不会因为切换到子页面而重建，滚动位置、输入框内容、展开的菜单全部保住。代价是要理解 Outlet 的占位语义，以及父子之间那条不能靠 props 走通的传参路径。

## 纲要

- 为什么需要嵌套路由
  - 扁平路由的外壳重复
  - 布局与页面的职责分离
- 路由树与匹配过程
  - `children` 形成的层级
  - 从根到叶的 matches
  - `index` 路由的默认命中
- Outlet 的占位语义
  - 它渲染的是下一层匹配结果
  - 漏写的直接后果
  - 多层嵌套时逐层透传
- 布局路由与状态保持
  - 父层不卸载
  - 与标签页缓存的区别
- 三段上下文传递
  - 路由上下文：Router 注入，任意深度可取
  - 父子传参：`useOutletContext` 与自定义 Context
  - 路径参数：`useParams` 在整棵子树可用
- 相对路径与绝对路径的边界
- 三种路由表写法的取舍
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## 为什么需要嵌套路由

一个后台管理系统，除去登录页，其余页面的外壳几乎一样：顶栏、左侧菜单、右侧内容区。内容区随路由变化，外壳不变。

扁平路由的写法是把外壳复制到每个页面组件里，或者写一个 `Layout` 组件在每个页面里包一层：

```tsx
const routes = [
  { path: '/dashboard', element: <Layout><Dashboard /></Layout> },
  { path: '/orders', element: <Layout><OrderList /></Layout> },
  { path: '/orders/:id', element: <Layout><OrderDetail /></Layout> },
];
```

这样写有两个问题。

第一，外壳被复制到了每一条路由里。`Layout` 要写三遍，改一次侧边栏就得改三处；页面与外壳的组合也写死在路由表里，没法按路由动态决定。更关键的是，父路由这一层在路由表里根本不存在，相对路径、`loader`、`errorElement` 这些按层级生效的能力都用不上。

第二，`Layout` 需要接收 `children`，而 `element` 是提前创建好的静态 JSX，父路由拿不到子路由的状态，任何跨层数据都要靠 Context 或者状态库绕一圈。

嵌套路由把这两件事一起解决：外壳作为父路由渲染一次，子路由的内容渲染在外壳预留的位置上，切换子路由时父层不动。

## 路由树与匹配过程

嵌套路由的本质是一棵树。根节点是 `/`，它的 `children` 是各个一级路径，一级路径的 `children` 是更深层的路径。

```tsx
const routes = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'orders', element: <OrderList /> },
      { path: 'orders/:id', element: <OrderDetail /> },
      { path: 'settings', element: <Settings />, children: [{ path: 'profile', element: <Profile /> }] },
    ],
  },
];
```

浏览器地址是 `/orders/1024` 时，React Router 从根往下逐段匹配，得到一条从根到叶的链条：根 `/` 命中，`orders/:id` 命中，`orders` 这一条不命中因为路径已经走完。最终 matches 是两项，布局加详情。

地址是 `/` 时，根命中，`index: true` 那条命中。`index` 路由没有自己的 `path`，它的含义是「父路径的默认子路由」，也就是父路径本身要渲染什么。

| 地址 | matches | 渲染结果 |
|---|---|---|
| `/` | 根 + index | 布局内嵌仪表盘 |
| `/orders` | 根 + orders | 布局内嵌订单列表 |
| `/orders/1024` | 根 + orders/:id | 布局内嵌订单详情 |
| `/settings/profile` | 根 + settings + profile | 布局内嵌设置内嵌个人资料 |
| `/unknown` | 无匹配 | 交给通配路由或错误页 |

匹配不是简单的字符串相等。动态段 `:id` 会捕获值，通配 `*` 会吞掉剩余部分，同一个地址可能匹配多条路由，这时按「具体程度」打分排序，越具体的分越高。所以 `orders/new` 会优先于 `orders/:id`，即使两者都写了。

```mermaid
flowchart TB
    A["地址 /orders/1024"] --> B["根路由 path=/"]
    B --> C["匹配根，进入 children"]
    C --> D{"逐条比较子路由"}
    D -->|"orders"| E["路径还剩 /1024，不完整匹配"]
    D -->|"orders/:id"| F["完整匹配，捕获 id=1024"]
    E --> G["继续尝试下一个"]
    G --> F
    F --> H["matches 数组：根 + orders/:id"]
    H --> I["根渲染 Layout，Outlet 处渲染详情"]
    I --> J["详情组件用 useParams 拿到 1024"]
```

这一步的产物是一个 matches 数组，顺序是从根到叶。渲染时 React Router 先渲染数组第一项，第一项的 `element` 里有 `Outlet`，就把第二项渲染进去，第二项里还有 `Outlet` 就继续往下。整个机制就是「逐层套娃」。

## Outlet 的占位语义

`Outlet` 是一个占位组件，它渲染「当前匹配链里，我的下一层」。父路由写了 `Outlet`，子路由的内容才有地方出现；不写，子路由匹配成功但什么都不显示。

```tsx
import { Outlet, Link } from 'react-router-dom';

function Layout() {
  return (
    <div className="app">
      <aside>
        <Link to="/">仪表盘</Link>
        <Link to="/orders">订单</Link>
      </aside>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
```

`main` 里的 `Outlet` 就是插槽。访问 `/orders` 时，`OrderList` 渲染在这里；访问 `/settings/profile` 时，`Settings` 渲染在这里，`Settings` 内部的 `Outlet` 再把 `Profile` 渲染出来。

漏写 `Outlet` 是最常见的嵌套路由问题。表现很有特点：地址变了、菜单高亮了、Network 里组件代码也加载了，但页面主体一片空白，控制台没有任何报错。原因就是匹配成功但没地方渲染。

排查可以用一个临时技巧：在父组件里打印 `useMatches()` 或者 `useOutlet()`，看看匹配链是否存在。链存在就说明问题在渲染位置，不在匹配。

`Outlet` 在路由上下文之外不会抛错，而是静默渲染为空——和漏写 `Outlet` 的表现一样，都是以空白收场。它内部读的是 `RouteContext` 里的 `outlet`，没有上下文时取到 `null`，于是什么都不渲染；要区分「没有上下文」和「链里确实没有下一层」，只能用 `useMatches()` 看匹配链是否存在。真正会抛错的是 `useLocation`、`useNavigate` 这类 Hook，它们被放到 `<Router>` 外时会明确报「不在路由上下文中」。

## 布局路由与状态保持

父路由不写 `path` 只写 `element`，或者写 `path: '/'` 但只作为容器，这类节点叫布局路由。它的作用就是提供一个共享外壳，本身不消费某个具体路径。

布局路由不卸载，意味着三样东西会被保留：组件内部的 `useState`、DOM 节点的滚动位置、以及第三方实例（图表、编辑器、视频播放器）。

```tsx
function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <div>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
      <div ref={scrollRef} style={{ overflow: 'auto' }}>
        <Outlet />
      </div>
    </div>
  );
}
```

`collapsed` 在切换子路由时不会重置，因为 `Layout` 没有被卸载，React 只是替换了 `Outlet` 位置上的子树。

这里要说清一个边界：保留的是父层状态，子层状态仍然会丢。从订单列表进详情再返回，列表的滚动位置不会自动恢复，因为 `OrderList` 已经被卸载了。要恢复滚动位置，需要在离开时记录、回来时还原，或者用浏览器原生的滚动恢复配合 `ScrollRestoration`。

标签页缓存是另一回事。有些方案会把多个子路由的 DOM 同时保留、只切换显隐，那是应用层自己实现的能力，React Router 的嵌套路由不提供。

## 三段上下文传递

嵌套路由里，数据从父到子有三条不同的通道，各有适用范围。

### 路由上下文：Router 注入

`RouterProvider` 在最外层创建了一个 Context，里面装着 `location`、`navigator`、`matches` 等路由状态。所有 `useLocation`、`useNavigate`、`useParams` 都是从这个 Context 里读的。

```tsx
function AnyDeepChild() {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  return <button onClick={() => navigate(-1)}>{location.pathname} {params.id}</button>;
}
```

这个组件放在路由树的任意深度都能工作，不需要任何中间层转发 props。这就是 Context 的正确用法：由框架在最外层注入一次，任意后代按需取用。

注意它只提供路由信息，不提供业务数据。父路由的组件状态（比如列表页选中的筛选条件）不会自动出现在这个 Context 里。

### 父子传参：useOutletContext

父路由想把自己的状态传给子路由，用 props 走不通。原因在写法上：`element` 是在路由表里创建的静态 JSX，创建时父组件的状态还不存在。

React Router 提供了一个专用通道：父路由在 `Outlet` 上传 `context`，子路由用 `useOutletContext` 取。

```tsx
import { Outlet, useOutletContext } from 'react-router-dom';

interface LayoutContext {
  collapsed: boolean;
  toggle: () => void;
}

function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div>
      <Sidebar collapsed={collapsed} />
      <Outlet context={{ collapsed, toggle: () => setCollapsed((v) => !v) } satisfies LayoutContext} />
    </div>
  );
}

function OrderList() {
  const { collapsed } = useOutletContext<LayoutContext>();
  return <div data-wide={collapsed}>订单列表</div>;
}
```

这条通道的特点是「就近」：子路由拿到的是最近一层 `Outlet` 传的 context，中间隔了多层时，只有紧邻的那一层有效。如果嵌套三层，每层都要显式传一次，否则更深的子路由拿不到顶层的数据。

对象字面量每次渲染都是新引用，如果子路由把它放进依赖数组，会引发额外的 effect 执行。需要稳定时用 `useMemo` 包一层。

这条通道也不适合传递高频变化的数据。`Outlet` 的 context 变化会让所有子路由重渲染，粒度比状态库粗得多。它适合传「布局状态、当前用户、权限判断函数」这类变化不频繁的东西。

### 路径参数：useParams

`useParams` 读的是当前匹配到的动态段，它在整棵子树里都可用，不需要父层传。

```tsx
function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  return <div>订单号 {id}</div>;
}
```

父路由如果也有动态段，子路由能同时拿到父层的参数，因为它们来自同一个 matches 链。这一点在 `/users/:userId/orders/:orderId` 这种多层动态路由里很有用。

`useParams` 返回的是字符串，数字要自己转。解码也要注意，路径里的中文与特殊字符会被编码，取值时用 `decodeURIComponent` 处理。

| 通道 | 传递内容 | 稳定性要求 | 典型用途 |
|---|---|---|---|
| 路由 Context | location、navigate、params | 由框架维护 | 导航、取参、判断当前路径 |
| `Outlet context` | 父层组件状态 | 不宜高频变化 | 布局状态、权限、当前用户 |
| 自定义 Context | 跨多层共享 | 配合 memo 使用 | 主题、模块级配置 |
| 状态库 | 业务数据 | 支持选择器 | 列表数据、表单草稿 |

## 相对路径与绝对路径的边界

嵌套路由里，`Link` 的 `to` 默认是相对当前路由的。在 `/orders` 页面里写 `to="1024"`，解析结果是 `/orders/1024`；写 `to="/1024"` 是绝对路径，会跳到根下的 `/1024`。

这个规则容易出错的地方在于「相对的是哪一层」。`to=".."` 表示上一级，`to="../settings"` 表示同级切换。在深层嵌套里连续写 `..` 可读性很差，建议在关键跳转上用绝对路径。

路由表里的 `path` 也一样。子路由写 `path: 'orders'` 是相对父路径的，最终是 `/orders`；写 `path: '/orders'` 是绝对的，必须以 `/` 开头，且不会再拼接父路径。混用这两种写法会导致匹配失败，典型症状是父路由能进，子路由永远 404。

重定向与索引路由的配合也要注意。父路由想默认展示某个子页面，用 `index: true` 指向它，或者用 `<Navigate to="orders" replace />`。两者的历史行为不同：`replace` 是替换当前历史条目，后退回不到原页面，并不会新增一条记录；index 路由只是渲染父路径的默认子路由，URL 与历史栈都不变。

## 三种路由表写法的取舍

React Router 支持三种声明方式，能力等价，风格不同。

组件式，最直观，适合小应用：

```tsx
<Routes>
  <Route path="/" element={<Layout />}>
    <Route index element={<Dashboard />} />
    <Route path="orders" element={<OrderList />} />
  </Route>
</Routes>
```

`createRoutesFromElements`，保留 JSX 的可读性，同时输出对象数组，适合要给 `createBrowserRouter` 用的场景：

```tsx
const router = createBrowserRouter(
  createRoutesFromElements(
    <Route path="/" element={<Layout />}>
      <Route index element={<Dashboard />} />
      <Route path="orders" element={<OrderList />} />
    </Route>
  )
);
```

对象数组，纯数据，适合从后端配置生成路由、或者做权限过滤后动态拼装：

```tsx
const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'orders', element: <OrderList /> },
    ],
  },
];
```

数据驱动的写法在「按权限动态加路由」时优势明显：可以先过滤数组再交给 `createBrowserRouter`，也可以在不重启应用的情况下替换路由表（`router.dispose()` 后重建）。组件式写法没有 router 实例可供 `dispose()` 后重建，动态过滤要在渲染前完成。注意 JSX 本身只是 `createElement` 的语法糖，路由表也能在运行时拼装（`<Routes>{list.map(...)}</Routes>` 或 `createRoutesFromElements` 接受动态 JSX）；差别不在 JSX 是否「编译期固定」，而在有没有可替换的 router 实例。

## API 速览

| API | 作用 | 关键点 |
|---|---|---|
| `<Outlet />` | 渲染下一层匹配 | 漏写则子路由空白 |
| `<Outlet context={v} />` | 向子路由传值 | 只对紧邻一层有效 |
| `useOutletContext<T>()` | 取父层传的值 | 泛型标注类型 |
| `useParams()` | 取路径参数 | 返回字符串，需自行转换 |
| `useMatches()` | 取完整匹配链 | 可用于面包屑 |
| `index: true` | 默认子路由 | 不写 `path` |
| `createRoutesFromElements` | JSX 转对象 | 保留可读性 |
| `RouteObject[]` | 数据式路由 | 可动态生成与过滤 |

## Demo 简单示例

一个带侧边栏的后台：`Layout` 持有折叠状态并通过 `Outlet context` 下发，订单列表与详情共用同一层布局，切换时侧边栏不重建。

```tsx
import {
  createBrowserRouter,
  RouterProvider,
  Outlet,
  Link,
  useParams,
  useOutletContext,
} from 'react-router-dom';
import { useMemo, useState } from 'react';

interface LayoutCtx {
  collapsed: boolean;
  toggle: () => void;
}

function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const ctx = useMemo<LayoutCtx>(() => ({ collapsed, toggle: () => setCollapsed((v) => !v) }), [collapsed]);

  return (
    <div style={{ display: 'flex' }}>
      <aside style={{ width: collapsed ? 56 : 200, transition: 'width .2s' }}>
        <button onClick={ctx.toggle}>{collapsed ? '展开' : '收起'}</button>
        <nav>
          <div><Link to="/orders">订单列表</Link></div>
          <div><Link to="/orders/1024">订单 1024</Link></div>
        </nav>
      </aside>
      <main style={{ flex: 1 }}>
        <Outlet context={ctx} />
      </main>
    </div>
  );
}

function OrderList() {
  const { collapsed } = useOutletContext<LayoutCtx>();
  return <p>列表页，侧边栏{collapsed ? '已收起' : '已展开'}</p>;
}

function OrderDetail() {
  const { id } = useParams();
  return <p>详情页，订单号 {id}</p>;
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <p>请选择左侧菜单</p> },
      { path: 'orders', element: <OrderList /> },
      { path: 'orders/:id', element: <OrderDetail /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
```

把侧边栏收起后点进详情，折叠状态还在，因为 `Layout` 没有卸载。如果在 `OrderList` 里维护一个搜索词，切到详情再回来它会重置，这是子层状态，符合预期。

把 `Outlet` 删掉，页面主体立刻变成空白，但侧边栏与地址栏一切正常。这个实验能快速确认「空白是渲染位置问题还是匹配问题」。

## 项目难点与解决方案

### 难点一：子路由匹配成功但页面空白

**现状**：地址正确、菜单高亮正确、面包屑也正确，主体区域什么都没有，控制台无报错。

**原因**：父路由的 `element` 里漏写了 `Outlet`。React Router 匹配到了子路由，但父组件没有提供渲染位置，子组件被静默丢弃。这种失败没有任何运行时错误，因为从框架角度看，父组件只是选择不渲染子内容。

**解法**：在布局组件的合适位置补 `<Outlet />`。多层嵌套时每一层都要有，漏掉中间任何一层，更深的子路由都不会出现。排查时可在父组件里临时打印 `useMatches()`，确认匹配链有几项，再对照组件层级找缺口。

### 难点二：切换子路由时侧边栏状态还是丢了

**现状**：多个页面各自用 `<Layout>` 包了一层，切到另一个页面后侧边栏的折叠状态回到初始值。

**原因**：React 复用实例看的是「组件类型 + 树中位置」，不是 element 引用是否新建。同一层、同类型的 `<Layout />` 会就地更新，状态本该保留；只有当切换后 Layout 变成另一个组件类型，或者给外层容器加了随地址变化的 `key`，React 才会卸载旧实例、挂载新实例，`useState` 与滚动位置一并重置。

**解法**：用真正的嵌套结构——父路由的 `element` 只写 `<Layout />`，子路由挂在 `children` 里，`Layout` 内部用 `Outlet` 占位，让父子关系由路由树表达、Layout 在同一层稳定复用。同时别给共享容器加会随路由变化的 `key`，也别让不同页面渲染出不同类型的外壳。

### 难点三：深层子路由拿不到父级数据

**现状**：三层嵌套，最内层组件用 `useOutletContext` 取父级数据，拿到的是 `undefined`。

**原因**：`useOutletContext` 只读取紧邻的那一层 `Outlet` 传的 context。中间层如果没有把自己的 `Outlet` 也传上 context，最内层就取不到顶层的值，整条链在中间断掉了。

**解法**：中间层显式透传，把拿到的 context 继续交给自己的 `Outlet`；或者改用自定义 Context，由顶层 Provider 注入，任意深度都能读，不依赖逐层传递。业务数据更推荐后者或状态库，`Outlet context` 只用来传布局级的东西。

## 面试考点精讲

### 题目1：嵌套路由的原理是什么，Outlet 起什么作用？

**【标准答案】**
> 路由表是一棵树，匹配得到从根到叶的 matches 数组，渲染时逐层套娃，`Outlet` 就是每层的插槽，标记子路由渲染的位置。

① **匹配过程**：React Router 按路径段从根往下比较，动态段会捕获参数，多条路由都能匹配时按具体程度打分取最优。结果是按根到叶排列的 matches 数组，每一项包含路由配置与解析出的参数。

② **渲染过程**：先渲染 matches 的第一项，它的 `element` 里如果有 `Outlet`，就把第二项渲染进去，第二项内部再有 `Outlet` 就继续。整个渲染是递归的，深度等于 matches 的长度。

③ **Outlet 的语义**：它不是 children 的容器，而是「下一层匹配结果」的占位。父组件不写它，子路由照样匹配成功、代码照样加载，但没有任何渲染位置，页面表现为空白且不报错。

④ **收益与代价**：父层只挂载一次，切换子路由时父层状态、DOM、第三方实例全部保留，这是布局复用的基础。代价是多一层嵌套就多一层 `Outlet`，任何一层漏写都会静默失败，排查成本高于普通组件问题。

**【机制串联】**
地址变化 → 按段匹配路由树 → 生成 matches 数组 → 渲染第一项 → 遇到 `Outlet` 渲染第二项 → 递归到叶子 → 提交。

**【场景延伸】**
- 面试官问 index 路由和普通子路由的区别。答：index 没有自己的路径段，代表父路径本身的默认内容，访问父路径时命中。
- 面试官问能不能不用 Outlet 实现嵌套布局。答：可以手动读 `useMatches` 自己渲染，但等于重写一遍框架逻辑，没有必要。
- 面试官问多层嵌套有性能问题吗。答：层数本身开销很小，问题通常出在每层都订阅了高频状态，导致整条链重渲染。

**【追问】**
- 父路由不写 path 可以吗？答：可以，这类叫布局路由或路径无关路由，只提供外壳，不参与路径匹配。
- `Outlet` 能在同一个组件里写两次吗？答：能，两处都会渲染同一份子内容，通常用于响应式布局，但要避免重复挂载带来的副作用。
- 匹配失败会怎样？答：交给通配路由 `path: '*'`，没有通配就渲染默认错误页。

**【易错】** 以为子路由空白是匹配失败，去改 path，实际原因只是父组件漏了 `Outlet`。

### 题目2：父路由的状态怎么传给子路由，为什么 props 不行？

**【标准答案】**
> `element` 是路由表里预先创建的静态 JSX，创建时父组件状态还不存在，props 传不进去；要用 `Outlet` 的 `context` 或自定义 Context。

① **props 失效的原因**：路由表在模块加载时就构造好了，`children` 里的 `element` 是固定对象。父组件渲染时只是把这个对象交给 `Outlet`，没有机会往里注入运行时状态，所以子组件收不到父组件的 `useState`。

② **Outlet context**：父组件写 `<Outlet context={value} />`，子组件用 `useOutletContext()` 取。这是官方提供的就近通道，只能拿到紧邻上一层传的值，中间层不透传就会断链。

③ **自定义 Context**：在布局组件外层包一个 Provider，任意深度的子路由用 `useContext` 读。优点是穿透多层、不依赖逐层传递；缺点是粒度粗，value 变化会让所有消费者重渲染。

④ **选型**：布局状态、权限判断、当前用户这类低频数据用 `Outlet context`；跨多层共享且变化稍多的用自定义 Context 配合 `useMemo`；列表、表单这类高频业务数据应该放状态库，用选择器控制粒度。

**【机制串联】**
路由表构造静态 element → 父组件渲染时执行 `Outlet` → context 通过 props 传给下一层 → 子组件 `useOutletContext` 读取 → 若更深则需再次透传。

**【场景延伸】**
- 面试官问子组件怎么把数据回传给父组件。答：路由层没有反向通道，用状态库或把状态提到共同祖先，再通过 context 下发。
- 面试官问能不能用全局变量传。答：能跑但不该，路由切换时的清理、测试隔离都会出问题。
- 面试官问 context 里放函数要注意什么。答：函数每次渲染新建会让消费者全部重渲染，用 `useCallback` 或 `useMemo` 稳定。

**【追问】**
- `useOutletContext` 在非子路由组件里能用吗？答：只有在被 `Outlet` 渲染的子树里有效，其他地方拿到 `null`。
- context 变化会触发哪些组件重渲染？答：所有调用 `useOutletContext` 的子孙组件，粒度是子树级。
- 三层嵌套怎么传最省事。答：顶层放自定义 Context，中间层不参与，最内层直接 `useContext`。

**【易错】** 在路由表里写 `<Layout><Child /></Layout>`，以为这就是嵌套；其实父子关系没有被路由树表达，`Outlet`、相对路径解析、`loader`/`errorElement` 的继承都用不上，跨层传参还得靠 Context 绕。

### 题目3：布局路由为什么不卸载，什么情况下子路由状态会丢？

**【标准答案】**
> 布局路由的 `element` 在父层匹配后只挂载一次，切换子路由只替换 `Outlet` 位置的子树，所以父层状态保留、子层状态随卸载丢失。

① **保留机制**：路由树表达的是稳定的父子关系。地址从 `/orders` 变为 `/orders/1024` 时，根路由的匹配项不变，React 复用同一个 `Layout` 实例，只对 `Outlet` 里的内容做替换。

② **丢失范围**：子路由组件被卸载，它的 `useState`、`useRef`、DOM 滚动位置、未提交的表单内容全部清空。用户从列表进详情再返回，列表会重新请求、重新渲染、滚动回到顶部。

③ **保持手段**：滚动位置可以在离开时记录、`useLayoutEffect` 里还原，或者用 `ScrollRestoration`；筛选条件提到 URL 的查询参数里，用 `useSearchParams` 读写，刷新与返回都能恢复；草稿类数据放状态库或 `sessionStorage`。

④ **取舍**：把所有子页面都缓存住能让返回最快，但内存占用与状态同步成本会上升，还要处理「缓存的数据过期了」的问题。默认卸载是更安全的选择，需要缓存的页面单独优化，不要全局开启。

**【机制串联】**
地址变化 → 重新匹配 → 父层匹配项未变，复用实例 → `Outlet` 内子树替换 → 子组件卸载并挂载新组件 → 子层状态重置。

**【场景延伸】**
- 面试官问标签页切换为什么能保住状态。答：标签页通常是同一层级的多个子树同时挂载、用显隐切换，不是路由替换，所以状态都在。
- 面试官问滚动位置怎么恢复最稳。答：记录 `scrollTop` 并在 `useLayoutEffect` 里写回，避免绘制后再跳；或交给浏览器 `history.scrollRestoration`。
- 面试官问筛选条件该放哪。答：放 URL 查询参数，可分享、可刷新、可后退，比放组件状态更稳。

**【追问】**
- 父层状态会不会因为父路由 path 变化而丢？答：会，匹配项变了就是另一个组件实例，React 会卸载重建。
- 用 `key` 强制重建有什么后果？答：会丢掉该子树的全部状态，只在需要彻底重置时用。
- 嵌套路由能实现多级缓存吗。答：框架不提供，需要应用层用显隐切换或状态外置来实现。

**【易错】** 以为嵌套路由能自动缓存子页面，实际它只保证父层不卸载，子层照样重新挂载。

## 参考文档

- [React Router：Outlet](https://reactrouter.com/en/main/components/outlet)
- [React Router：useOutletContext](https://reactrouter.com/en/main/hooks/use-outlet-context)
- [React Router：嵌套路由与布局](https://reactrouter.com/en/main/start/concepts)
- [React Router：useMatches](https://reactrouter.com/en/main/hooks/use-matches)
- [React Router：路由对象 RouteObject](https://reactrouter.com/en/main/route/route)
- [React 官方文档：Context](https://react.dev/learn/passing-data-deeply-with-context)
- [React Router：createRoutesFromElements](https://reactrouter.com/en/main/utils/create-routes-from-elements)

## 总结

嵌套路由做的是「把布局与页面拆成两层」，父层挂载一次，子层随地址替换。实现上靠一棵路由树、一个 matches 数组、每层一个 `Outlet` 占位。

`Outlet` 是插槽，不是 children 容器。漏写它不会报错，只会静默空白，这是最容易踩的坑。

父子传参有三条通道：路由 Context 给的是导航能力，`Outlet context` 给的是紧邻一层的布局状态，自定义 Context 给的是跨多层共享。业务数据都不该走这三条，交给状态库按选择器订阅。子层状态不会因为嵌套而保留，要保留就把数据外置到 URL 或 store。
