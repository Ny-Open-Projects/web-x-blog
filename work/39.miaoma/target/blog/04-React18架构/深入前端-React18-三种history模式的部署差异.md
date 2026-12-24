# 深入前端: React18-三种 history 模式的部署差异

> 同一个路由表，换一个创建函数，本地开发全都正常，上线后只有 Browser 模式白屏。原因不在 React Router，而在服务器：浏览器把路径当成真实资源去请求，而服务器上并没有这个文件。

## 纲要

- 三种模式到底差在哪
  - 历史记录存在哪里
  - URL 长什么样
  - 谁负责把地址变回界面
- Browser 模式：干净的 URL 与服务器契约
  - `pushState` / `replaceState` / `popstate`
  - 刷新为什么 404
  - 服务端回退配置的三种写法
- Hash 模式：不请求服务器的代价
  - `location.hash` 与 `hashchange`
  - 为什么官方不推荐
  - 仍然适用的场景
- Memory 模式：没有地址栏的世界
  - 内存数组与刷新即丢
  - 测试与 SSR 的用法
  - 与 Static 模式的分工
- 源码里的三条线索
  - `createXxxRouter` 只差一个 history
  - `getUrlBasedHistory` 的公共骨架
  - 用井号判断当前是不是 hash 模式
- 部署差异对照与迁移步骤
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## 三种模式到底差在哪

React Router 把「地址」抽象成一个 history 对象。这个对象负责三件事：读当前地址、写新地址、在地址变化时通知订阅者。三种模式的区别只有一件：这个地址存在哪里。

Browser 模式存在浏览器的地址栏与历史栈里，用的是 HTML5 的 History API。地址是真实路径，`/orders/1024` 就是 `/orders/1024`。

Hash 模式存在地址栏 `#` 之后的部分。地址是 `/index.html#/orders/1024`，井号后面的内容浏览器不会发给服务器。

Memory 模式存在内存里的一个数组，地址栏不变。刷新页面，数组重建，历史记录全部消失。

| 维度 | Browser | Hash | Memory |
|---|---|---|---|
| 地址存储 | History API 与地址栏 | 井号后的片段 | 内存数组 |
| URL 形态 | `/orders/1024` | `/#/orders/1024` | 不变 |
| 刷新行为 | 向服务器请求该路径 | 只请求井号前部分 | 回到初始路由 |
| 服务器要求 | 必须回退到入口 HTML | 无要求 | 无要求 |
| SEO | 可被抓取 | 基本无效 | 不适用 |
| 前进后退 | 原生支持 | 原生支持 | 内部模拟 |
| 分享链接 | 可直接分享 | 可分享但难看 | 无法分享 |
| 典型用途 | Web 应用主选 | 老项目、静态托管受限 | 测试、SSR、非浏览器端 |

三种模式的 API 完全一致。`createBrowserRouter`、`createHashRouter`、`createMemoryRouter` 接收同样的路由数组，返回同样的 router 对象，交给同一个 `RouterProvider`。这意味着切换模式只需要改一行，业务代码不用动。

## Browser 模式：干净的 URL 与服务器契约

Browser 模式的核心是三个浏览器 API。

`history.pushState(state, title, url)` 往历史栈压入一条新记录，地址栏立刻变化，页面不刷新。第一个参数 `state` 会跟着这条记录保存，用户后退回来时能从 `history.state` 读到。第二个参数现代浏览器忽略。第三个是新的相对或绝对路径。

`history.replaceState(state, title, url)` 与上面一样，但替换当前记录而不是新增。登录后跳首页用 `replace`，避免用户按后退又回到登录页。

`window.addEventListener('popstate', handler)` 监听历史栈的变化。用户点前进后退、调用 `history.back()` 都会触发。注意 `pushState` 自己不会触发 `popstate`，主动跳转要靠代码自己更新界面。

```ts
window.history.pushState({ from: 'list' }, '', '/orders/1024');
window.history.state; // { from: 'list' }

window.addEventListener('popstate', (e) => {
  console.log('地址变为', location.pathname, '携带状态', e.state);
});
```

React Router 在这三个 API 之上包了一层，把 `push`、`replace`、`pop` 统一成 action 类型，路由内部用 `action` 判断这次变化是主动跳转还是用户后退。

### 刷新为什么 404

假设应用部署在 `https://example.com/`，路由表里有 `/orders/:id`。用户在站内点到 `/orders/1024`，这一步由 `pushState` 完成，没有发请求，一切正常。

用户按下 F5。浏览器把 `/orders/1024` 当作一个真实资源，向服务器发起 GET。服务器上只有 `index.html`、`assets/app.js` 这些文件，没有 `orders/1024` 这个路径，于是返回 404 或者目录列表。

修法只有一个方向：让服务器对「所有不存在的路径」都返回 `index.html`，把路由解析交还给前端。这个配置叫 history fallback 或 SPA fallback。

nginx 的写法：

```nginx
server {
    listen 80;
    server_name example.com;
    root /var/www/app;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

`try_files` 依次尝试：请求的路径存在就直接返回，路径是目录就找目录下的索引，都不成立就返回 `index.html`。最后这一步就是 fallback。

Apache 的写法：

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
</IfModule>
```

Node 服务用 Express 时，静态资源中间件之后加一条兜底：

```js
// Express 4 写法：'*' 在 Express 5 下会抛 Missing parameter name
app.use(express.static('dist'));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist/index.html'));
});

// Express 5（path-to-regexp v8）改用命名通配参数
app.get('/*splat', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist/index.html'));
});
```

三条配置的共同点是「静态资源优先，其余交给入口」。顺序不能反，否则 JS、CSS 也会被替换成 HTML，页面直接白屏。上面的 Express 片段给了两个版本：`'*'` 只在 Express 4 成立，Express 5 下启动即抛 `Missing parameter name`，要写成 `'/*splat'`；也可以直接用 `app.use` 做兜底。

还有一个容易忽略的点：`index.html` 不能被强缓存。它里面引用的资源文件名带哈希，一旦 `index.html` 被缓存住，用户会一直加载旧版本的资源清单。正确策略是 HTML 用 `no-cache`，静态资源用长缓存加内容哈希。

### 子路径部署

应用部署在 `https://example.com/admin/` 而不是根路径时，路由的 basename 与构建的 publicPath 都要跟着改，两者不一致会导致路由匹配失败或资源 404。

```tsx
const router = createBrowserRouter(routes, { basename: '/admin' });
```

Vite 项目在配置里设 `base: '/admin/'`，打包出的资源路径才会带上前缀。这两处必须同时改，只改一处是最常见的部署事故。

## Hash 模式：不请求服务器的代价

Hash 模式的地址是 `https://example.com/#/orders/1024`。浏览器把井号之后的部分当作页面内锚点，不会发给服务器，所以服务器永远只需要返回 `index.html`，不需要任何 fallback 配置。

改变井号有两种方式：直接给 `location.hash` 赋值，或者调用 `history.pushState` 并把井号带在 URL 里。前者会触发 `hashchange` 事件，后者不会。

```ts
window.location.hash = '#/orders/1024'; // 触发 hashchange

window.addEventListener('hashchange', () => {
  console.log('路由变为', location.hash.slice(1));
});
```

这套机制的好处是「零配置」。把打包产物丢到任何静态托管、对象存储、CDN 上都能跑，不依赖服务器改配置。早期很多项目选它，就是因为运维不给配 fallback。

代价有四个，每一个都足够让人放弃它。

URL 难看，井号在分享、二维码、打印场景里都显得突兀。SEO 基本无效，搜索引擎对井号后的内容处理不一致，绝大多数情况下不会当作独立页面索引。锚点冲突，页面内要跳转到某个标题时，原生锚点与路由井号会互相覆盖。部分分析工具与埋点 SDK 默认不采集井号变化，需要额外配置。

这也是为什么官方文档明确不推荐新项目使用 Hash 模式。它仍然适用的场景很窄：纯静态托管且完全无法改服务器配置，或者需要兼容非常老的浏览器环境。

## Memory 模式：没有地址栏的世界

Memory 模式把历史记录存在一个数组里，不碰 `window.history`，也不改地址栏。`createMemoryRouter` 可以指定初始地址与初始栈：

```tsx
const router = createMemoryRouter(routes, {
  initialEntries: ['/orders', '/orders/1024'],
  initialIndex: 1,
});
```

`initialEntries` 是历史栈的初始内容，`initialIndex` 是当前停在哪一条。上面这段代码的效果是「用户从列表页点进详情页」，测试里可以直接断言详情页的渲染结果，不用真的点两次。

它有三个典型用途。

单元测试与集成测试。渲染一个 Memory Router，给定初始路径，断言页面内容，不需要 jsdom 之外的任何环境支持。

服务端渲染。服务端没有地址栏，请求路径需要显式传进去，`createStaticRouter` 配合 `StaticRouterProvider` 完成这一层；Memory 模式在部分场景里也能用，但因为要处理数据加载，实际项目更多用 Static 版本。

非浏览器端。React Native、Electron 的某些窗口、以及嵌入在 iframe 里的微应用，没有可用的 History API，Memory 模式是唯一选择。

它的硬伤是「刷新即回初始态」。用户按 F5 会回到 `initialEntries` 的第一个路由，前进后退按钮不生效，链接无法分享。所以它不能用于普通 Web 应用的主路由。

## 源码里的三条线索

看 React Router 的源码，能确认三种模式的差异被压到了极小的一层。

第一条线索是 `createBrowserRouter` 与 `createHashRouter` 的实现。两者都只是准备一个 history 对象，然后调用同一个 `createRouter`：

```ts
export function createBrowserRouter(routes, opts) {
  return createRouter({
    basename: opts?.basename,
    history: createBrowserHistory({ window: opts?.window }),
    routes,
  }).initialize();
}

export function createHashRouter(routes, opts) {
  return createRouter({
    basename: opts?.basename,
    history: createHashHistory({ window: opts?.window }),
    routes,
  }).initialize();
}
```

差异只有 `createBrowserHistory` 与 `createHashHistory` 这一个参数。上层路由匹配、渲染、数据加载全部共用，这就是 API 一致性的来源。

第二条线索是 `getUrlBasedHistory`。browser 与 hash 两个 history 都基于它实现，共用同一套骨架：`push` 写入地址、`replace` 替换地址、`listen` 订阅变化、`createHref` 由 `createBrowserHref` 生成。

```ts
// 节选，省略了 window、globalHistory、historyState、url 等形参与 URL 计算；
// 它们由 getUrlBasedHistory 的入参与闭包提供，真实源码里在 push/replace 前算出。
function getUrlBasedHistory(getLocation, createHref, validateLocation, options) {
  let action = Action.Pop;
  let listener: ((update: Update) => void) | null = null;

  function handlePop() {
    action = Action.Pop;
    if (listener) listener({ action, location: history.location });
  }

  const history = {
    get action() {
      return action;
    },
    get location() {
      return getLocation(window, globalHistory);
    },
    listen(fn) {
      listener = fn;
      window.addEventListener(PopStateEventType, handlePop);
      return () => window.removeEventListener(PopStateEventType, handlePop);
    },
    push(to) {
      action = Action.Push;
      globalHistory.pushState(historyState, '', url);
    },
    replace(to) {
      action = Action.Replace;
      globalHistory.replaceState(historyState, '', url);
    },
  };

  return history;
}
```

`action` 在每次操作前被赋值，`popstate` 触发时固定为 `pop`。这个字段就是路由判断「这次变化要不要重新跑数据加载」的依据。

第三条线索是井号判断。hash history 在解析地址时，会检查 URL 里是否存在 `#`，通过 `indexOf('#')` 定位并截取后面的部分，再校验这段路径是否合法。browser history 则直接读 `location.pathname` 与 `location.search`。

```ts
function createHashLocation(window, globalHistory) {
  const { pathname = '/', search = '', hash = '' } =
    parsePath(window.location.hash.substr(1));
  return createLocation('', { pathname, search, hash }, globalHistory.state);
}
```

这解释了为什么 hash 模式下 `useLocation().pathname` 依然是 `/orders/1024` 而不是带井号的字符串：井号在解析阶段就被剥掉了，上层感知不到模式差异。

```mermaid
flowchart TB
    A["用户访问 /orders/1024"] --> B{"路由模式"}
    B -->|"Browser"| C["浏览器向服务器请求 /orders/1024"]
    C --> D{"服务器有该文件吗"}
    D -->|"有"| E["返回对应资源"]
    D -->|"没有"| F{"配置了 history fallback 吗"}
    F -->|"是"| G["返回 index.html"]
    F -->|"否"| H["404 或目录列表"]
    G --> I["前端路由接管，渲染页面"]
    B -->|"Hash"| J["请求 / 与井号前路径"]
    J --> K["服务器返回 index.html"]
    K --> L["读取 location.hash 解析路由"]
    B -->|"Memory"| M["不请求，直接读内存初始栈"]
    M --> N["渲染对应页面，刷新即重置"]
```

## 部署差异对照与迁移步骤

部署侧的检查清单只有四项：服务器是否配置了 fallback、`index.html` 的缓存策略、静态资源的 publicPath、路由的 basename。前两项决定刷新会不会白屏，后两项决定子路径部署能不能跑通。

从 Hash 迁到 Browser，步骤固定。

第一步，服务器加 fallback 配置，`try_files` 或等价规则，确认任意深路径刷新都能返回 `index.html`。

第二步，把 `createHashRouter` 换成 `createBrowserRouter`，其余代码不动。旧链接如果已经在外部流通，加一条从 `/#/path` 到 `/path` 的兼容跳转，读取 `location.hash` 后用 `replace` 重定向。

第三步，检查所有硬编码路径。`<a href="#/orders">` 这种写法在 Browser 模式下会跳到锚点而不是路由，必须改成 `<Link to="/orders">`。

第四步，检查构建配置的 `base` 与路由 `basename` 是否一致，子路径部署时这一步最容易漏。

回退方向（Browser 迁 Hash）反而简单，去掉 fallback 依赖、换创建函数即可，但要接受 URL 变丑与 SEO 失效。

## API 速览

| API | 作用 | 关键点 |
|---|---|---|
| `createBrowserRouter(routes, opts)` | History API 路由 | `basename` 支持子路径 |
| `createHashRouter(routes, opts)` | 井号路由 | 无需服务器配置 |
| `createMemoryRouter(routes, opts)` | 内存路由 | `initialEntries` 与 `initialIndex` |
| `createStaticRouter(routes, ctx)` | SSR 路由 | 服务端按请求路径渲染 |
| `<RouterProvider router>` | 渲染入口 | 三种模式通用 |
| `history.pushState` | 压栈跳转 | 不触发 `popstate` |
| `history.replaceState` | 替换当前记录 | 登录后跳转常用 |
| `popstate` / `hashchange` | 变化监听 | 前者管路径，后者管井号 |
| `basename` | 路由前缀 | 必须与构建 `base` 一致 |

## Demo 简单示例

一个可切换模式的最小应用：路由表复用，只换创建函数，附带一个显示当前模式与路径的调试条。

```tsx
import {
  createBrowserRouter,
  createHashRouter,
  createMemoryRouter,
  RouterProvider,
  Outlet,
  Link,
  useLocation,
} from 'react-router-dom';

function Layout() {
  const location = useLocation();
  return (
    <div>
      <nav>
        <Link to="/">首页</Link> | <Link to="/orders">订单</Link> |{' '}
        <Link to="/orders/1024">订单详情</Link>
      </nav>
      <p>当前路径：{location.pathname}</p>
      <Outlet />
    </div>
  );
}

const routes = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <p>首页内容</p> },
      { path: 'orders', element: <p>订单列表</p> },
      { path: 'orders/:id', element: <p>订单详情</p> },
    ],
  },
];

const mode = import.meta.env.VITE_ROUTER_MODE ?? 'browser';

const router =
  mode === 'hash'
    ? createHashRouter(routes)
    : mode === 'memory'
      ? createMemoryRouter(routes, { initialEntries: ['/'] })
      : createBrowserRouter(routes);

export function App() {
  return <RouterProvider router={router} />;
}
```

把环境变量切成 `hash` 后重新打包，地址栏立刻出现井号，服务器不需要任何配置；切回 `browser`，地址变干净，但必须在服务器上配好 fallback，否则刷新详情页会 404。

`Layout` 里用了 `Outlet`，这是嵌套路由的关键：父路由只负责导航与公共布局，子路由渲染在 `Outlet` 的位置。三种模式对嵌套路由的支持完全一样，因为这一层逻辑在 router 内部，与 history 无关。

## 项目难点与解决方案

### 难点一：本地开发正常，上线后深层路由刷新 404

**现状**：开发环境 `npm run dev` 一切正常，部署到 nginx 后，从首页点进详情页能看到内容，按 F5 变成 404。

**原因**：开发服务器（Vite、webpack-dev-server）默认都开了 history fallback，把未知路径回退到 `index.html`。生产服务器没有这个配置，浏览器请求 `/orders/1024` 时找不到对应文件，直接返回 404。

**解法**：在服务器上加 fallback 规则，nginx 用 `try_files $uri $uri/ /index.html`，Apache 用 `mod_rewrite` 的 `!-f` 与 `!-d` 条件，Node 用静态中间件加一条通配路由。顺序必须是静态资源优先，否则 JS 与 CSS 也会被替换成 HTML。

### 难点二：部署到子目录后白屏，控制台全是 404

**现状**：应用从根路径迁到 `/admin/` 下，访问 `/admin/` 能打开 HTML，但所有 JS、CSS 请求都 404，页面空白。

**原因**：构建产物里的资源路径还是以 `/` 开头，浏览器去根路径找 `/assets/index-xxx.js`，实际文件在 `/admin/assets/` 下。同时路由没有设置 `basename`，即使资源加载成功，路由匹配也会错位。

**解法**：构建配置里设置 `base: '/admin/'`，路由创建时传 `basename: '/admin'`，两处保持一致。nginx 的 `location` 前缀也要对上，`try_files` 的 fallback 指向 `/admin/index.html`。

### 难点三：从 Hash 迁到 Browser，老外链全部失效

**现状**：模式切换上线后，投放出去的老链接 `https://example.com/#/orders/1024` 打开变成首页，用户投诉。

**原因**：Browser 模式下井号后面的内容不再参与路由解析，`useLocation` 读到的是 `/`，所以渲染首页。老链接已经在邮件、广告、二维码里流通，无法收回。

**解法**：在应用入口加一段兼容逻辑，检测到 `location.hash` 以 `#/` 开头时，用 `history.replaceState` 把井号内容转成真实路径，再交给路由。这段逻辑只在启动时执行一次，成本极低，能保住所有历史链接。

## 面试考点精讲

### 题目1：React Router 有哪几种 history 模式，实现原理分别是什么？

**【标准答案】**
> 三种常用模式按「历史记录存在哪里」区分：Browser 存在浏览器历史栈，Hash 存在井号片段，Memory 存在内存数组；第四种 Static 专供服务端渲染。

① **Browser**：基于 HTML5 History API。跳转用 `pushState` 压栈或 `replaceState` 替换，监听 `popstate` 感知用户前进后退。URL 是真实路径，刷新会向服务器请求该路径，因此服务器必须把未知路径回退到入口 HTML。

② **Hash**：基于 `location.hash` 与 `hashchange`。井号后的内容不会发给服务器，所以无需任何服务端配置。URL 带井号，SEO 基本失效，与页面内锚点冲突，官方不推荐新项目使用。

③ **Memory**：历史记录存在内存数组里，通过 `initialEntries` 与 `initialIndex` 指定初始栈。不碰地址栏，刷新即重置，适合单元测试、非浏览器环境与部分 SSR 场景。

④ **共性**：三者的差异被压在 history 对象这一层，上层共用同一个 `createRouter`、同一套路由匹配与渲染。所以切换模式只改创建函数，业务代码零改动，这是抽象设计带来的直接收益。

**【机制串联】**
`createXxxRouter(routes)` → 准备对应的 history 对象 → `createRouter` 生成路由实例 → `RouterProvider` 订阅 location → 匹配路由表 → 渲染对应 element。

**【场景延伸】**
- 面试官问 Static 模式用在哪。答：服务端渲染，按请求路径在服务端匹配并渲染，配合 `StaticRouterProvider` 输出 HTML。
- 面试官问三种模式能不能混用。答：不能在同一个 Router 内混用，但可以在 Memory Router 里嵌套渲染只做展示的子应用。
- 面试官问 Electron 里该用哪种。答：取决于是否有可用的 History API，没有就用 Memory 或 Hash。

**【追问】**
- `pushState` 会触发 `popstate` 吗？答：不会，只有用户前进后退或调用 `back`、`forward` 才触发。
- Hash 模式改井号一定触发 `hashchange` 吗？答：直接赋值 `location.hash` 会触发，用 `pushState` 改井号不会。
- 为什么 Hash 模式刷新不会 404？答：井号后的内容不参与 HTTP 请求，服务器只看到井号前的路径。

**【易错】** 以为 Hash 模式性能更好所以选它，实际上它只是省了服务器配置，代价是 URL 与 SEO。

### 题目2：Browser 模式上线后刷新 404，怎么定位和解决？

**【标准答案】**
> 浏览器把前端路由当成真实资源去请求，服务器上没有对应文件；解决办法是让服务器对未知路径回退到入口 HTML。

① **定位**：打开 Network 面板刷新页面，会看到对 `/orders/1024` 的文档请求返回 404。对比开发环境，同一个地址返回的是 `index.html`，因为开发服务器默认开启了 history fallback。

② **服务端配置**：nginx 用 `try_files $uri $uri/ /index.html`，先尝试真实文件与目录，都不存在才回退。Apache 用 `mod_rewrite` 配合 `!-f` 与 `!-d` 条件。Node 在静态中间件之后加一条通配路由返回 `index.html`。

③ **顺序与缓存**：静态资源规则必须在 fallback 之前，否则 JS、CSS 被替换成 HTML，页面白屏且报 MIME 类型错误。`index.html` 要设 `no-cache`，否则用户会长期加载旧版本的资源清单，新版本发布后取不到新文件。

④ **边界**：真正的 404 页面需要前端路由里的通配路由（`path: '*'`）来渲染，服务端永远返回 200 加 `index.html`。如果业务要求服务端返回真实 404 状态码，需要预渲染或 SSR，纯 SPA 做不到。

**【机制串联】**
用户刷新 → 浏览器 GET 该路径 → 服务器找不到文件 → fallback 返回 `index.html` → 前端加载并启动 → 路由按 `location.pathname` 匹配 → 渲染对应页面。

**【场景延伸】**
- 面试官问用 CDN 或对象存储怎么配。答：多数对象存储支持配置错误文档为 `index.html`，把 404 重定向到入口即可，注意状态码会被改成 200。
- 面试官问子路径部署要注意什么。答：构建 `base`、路由 `basename`、服务器 `location` 前缀三处必须一致。
- 面试官问能不能用 hash 模式绕过。答：能但不推荐，等于用 URL 质量换配置便利。

**【追问】**
- 为什么 `index.html` 不能长缓存？答：它引用的资源文件名带哈希，缓存住就取不到新清单，用户会一直跑旧版本。
- 服务端返回 200 会不会影响 SEO？答：会，搜索引擎看到所有路径都返回同一份内容，收录质量下降，需要预渲染或 SSR 解决。
- 静态资源 404 和路由 404 怎么区分。答：看请求的 `Accept` 头与文件扩展名，带扩展名的走静态规则，其余走 fallback。

**【易错】** 把 fallback 写在静态资源规则之前，导致所有 JS 请求都返回 HTML，页面白屏并在控制台报语法错误。

### 题目3：三种模式该怎么选，迁移时要注意什么？

**【标准答案】**
> 普通 Web 应用选 Browser，服务器无法配置时退 Hash，测试与非浏览器环境用 Memory；迁移的关键是服务器配置、基路径与旧链接兼容三件事。

① **选型判据**：先看服务器能不能改配置，能就选 Browser，URL 干净且 SEO 友好。不能改（纯静态托管、对象存储、部分内网环境）才考虑 Hash，接受井号与 SEO 代价。Memory 不用于对外 Web 应用，只用于测试、SSR 与嵌入式环境。

② **迁移到 Browser 的前置条件**：服务器 fallback 必须先配好并验证，任意深路径刷新都要返回 `index.html`；静态资源与入口 HTML 的缓存策略要分开设置。

③ **基路径一致性**：子目录部署时构建的 `base`、路由的 `basename`、服务器的 `location` 前缀必须三者一致。任一处不一致都会表现为资源 404 或路由匹配失败，且报错信息往往指向别处，排查成本高。

④ **兼容与代价**：老链接如果是 Hash 形式，需要在入口做一次 `#/path` 到 `/path` 的重定向，否则外链全部失效。迁移的收益是 URL 质量与 SEO，代价是服务器配置责任从运维转移到前端，发布流程里必须带上这份配置。

**【机制串联】**
确认服务器能力 → 选择模式 → 配 fallback 与缓存 → 对齐 base 与 basename → 兼容旧链接 → 回归深路径刷新与外链访问。

**【场景延伸】**
- 面试官问部署在 GitHub Pages 上怎么办。答：无法自定义服务器，可以用 404 页面重定向的技巧，或直接用 Hash 模式。
- 面试官问微前端子应用用哪种。答：通常跟随主应用，主应用是 Browser 就传 basename 给子应用，避免各自维护一套 history。
- 面试官问 Electron 打包后刷新会 404 吗。答：会，`file://` 协议下路径解析更严格，通常用 Hash 或 Memory。

**【追问】**
- 迁移后需要改业务代码吗？答：不需要，只改创建函数与部署配置，业务里的 `Link`、`useNavigate` 完全不变。
- 如何验证 fallback 生效。答：随便输一个不存在的深路径刷新，能出应用界面而不是 404 即生效。
- 同一个域名下多个 SPA 怎么隔离。答：各自用不同的 basename 与 nginx location 前缀，fallback 指向各自的入口文件。

**【易错】** 只改了 `createHashRouter` 为 `createBrowserRouter`，忘了配服务器 fallback，本地一切正常，上线即白屏。

## 参考文档

- [React Router：createBrowserRouter](https://reactrouter.com/en/main/routers/create-browser-router)
- [React Router：RouterProvider](https://reactrouter.com/en/main/routers/router-provider)
- [React Router：createHashRouter](https://reactrouter.com/en/main/routers/create-hash-router)
- [React Router：createMemoryRouter](https://reactrouter.com/en/main/routers/create-memory-router)
- [MDN：History API](https://developer.mozilla.org/zh-CN/docs/Web/API/History_API)
- [MDN：Window 的 popstate 事件](https://developer.mozilla.org/zh-CN/docs/Web/API/Window/popstate_event)
- [nginx：try_files 指令](https://nginx.org/en/docs/http/ngx_http_core_module.html#try_files)

## 总结

三种模式的分歧只有一个：历史记录存在哪。存在浏览器历史栈里，URL 干净但服务器必须配合；存在井号里，服务器零配置但 URL 与 SEO 打折；存在内存里，谁都不依赖但刷新即丢。

Browser 模式的部署责任在前端：fallback 规则、入口 HTML 的缓存策略、静态资源的 publicPath、路由的 basename，四项配齐才算部署完成。任何一项漏掉，表现都是白屏或 404。

迁移只改一行创建函数，但要连带改服务器配置与旧链接兼容。记住「深路径刷新能出界面」这条验收标准，比记任何配置模板都实用。
