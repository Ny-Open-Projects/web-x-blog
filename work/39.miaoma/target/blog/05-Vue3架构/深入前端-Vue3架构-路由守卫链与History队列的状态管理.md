# 深入前端: Vue3架构-路由守卫链与History队列的状态管理

> vue-router 4 的 memory history 里有这样一段很少被讲到的源码：`setLocation` 里的 `queue.splice(position)` 与 `triggerListeners`。这段逻辑解释了前进后退时「截断历史」的语义、守卫为什么会重复执行、以及 `next(false)` 到底拦在了哪一层。

## 纲要

- 问题背景：路由状态到底存在哪
- 路由配置的三层结构
  - 扁平路由与嵌套路由的匹配差异
  - 元信息 `meta` 的继承与覆盖
- 守卫链：执行顺序与短路语义
  - 全局 / 路由独享 / 组件内三类守卫
  - `next` 的四种调用方式与副作用
- History 抽象：`setLocation` 与队列截断
  - `queue` 与 `position` 的双指针模型
  - `triggerListeners` 的触发时机
- 路由懒加载与动态路由
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：路由状态到底存在哪

一个常见的误解是「路由状态存在 Vue 的响应式系统里」。实际上一部分在浏览器（`location` 与 `history.state`），一部分在 vue-router 内部（当前路由对象、历史队列、守卫栈）。两者不同步时就会出现「地址栏变了但页面没变」或者「页面变了但后退按钮回不去」。

`createRouter` 只做三件事：注册路由表、绑定 history 实现、挂到 app 上。

```typescript
const router = createRouter({
  history: createWebHistory(),
  routes,
});
app.use(router);
```

`createWebHistory()` 与 `createWebHashHistory()` 的差别不只是 URL 好不好看：前者依赖 `history.pushState` 与 `popstate` 事件，需要服务端把所有路径回退到 `index.html`；后者依赖 URL 的 hash 片段，hash 变化不触发页面请求，因此不需要服务端配合。选错了会出现「开发环境正常、部署后刷新 404」。

## 路由配置的三层结构

### 扁平路由与嵌套路由的匹配差异

两种写法如下。扁平写法平铺所有路径：

```typescript
const routes = [
  { path: '/', component: Home },
  { path: '/about', component: About },
];
```

嵌套写法用 `children` 表达层级：

```typescript
import { h } from 'vue'

const routes = [
  {
    path: '/about',
    component: About,
    children: [
      { path: '/1', component: { render: () => h('div', 'detail 1') } },
    ],
  },
];
```

注意子路由的 `path` 写成了 `'/1'` 而不是 `'1'`。带前导斜杠表示绝对路径，最终匹配 `/1` 而非 `/about/1`；不带斜杠才是相对父路由拼接。下面的配置用了绝对写法，结果是子路由脱离了父级前缀。这个细节在真实项目里是个高频坑：想嵌套展示却写成了绝对路径，父组件的 `<router-view>` 永远渲染不出子组件。

### 元信息 `meta` 的继承与覆盖

`meta` 是挂在路由记录上的自定义字段，常用于权限标记与页面标题：

```typescript
{
  path: '/admin',
  component: Admin,
  meta: { requiresAuth: true, title: '管理后台' },
  children: [
    { path: 'users', component: Users, meta: { title: '用户管理' } },
  ],
}
```

匹配到 `/admin/users` 时，`to.meta` 是**父子合并后**的对象：`requiresAuth` 从父级继承，`title` 被子级覆盖。合并顺序是从根到叶依次浅合并，因此子级同名键会胜出。

这个特性让权限校验可以只在父级写一次。但它也是坑源：如果父级写了 `title` 而子级忘了写，页面标题会显示父级的名字，看起来像「标题没生效」。

## 守卫链：执行顺序与短路语义

### 三类守卫与执行顺序

vue-router 的守卫分三层，执行顺序是固定的：

```mermaid
flowchart TB
    A[导航触发] --> B[失活组件 beforeRouteLeave]
    B --> C[全局 beforeEach]
    C --> D[复用组件 beforeRouteUpdate]
    D --> E[路由独享 beforeEnter]
    E --> F[异步路由组件解析]
    F --> G[被激活组件 beforeRouteEnter]
    G --> H[全局 beforeResolve]
    H --> I[导航确认]
    I --> J[全局 afterEach]
    J --> K[DOM 更新]
    K --> L[beforeRouteEnter 的 next 回调]
```

两个容易被忽略的点：

- `beforeRouteEnter` 里拿不到 `this`，因为组件实例还没创建。需要访问实例时必须用 `next(vm => {...})` 的回调形式。
- `afterEach` 在 DOM 更新之前执行，所以在里面读 DOM 拿到的是旧内容。要等渲染完成得用 `nextTick`。

### `next` 的四种调用方式与副作用

一个简短的 `beforeEach` 示例：

```typescript
router.beforeEach((to, from, next) => {
  return true; // false 会阻止跳转
});
```

返回 `true` 与调用 `next()` 等效。四种语义要分清：

| 调用方式 | 效果 | 常见误用 |
|---|---|---|
| `next()` | 放行，进入下一个守卫 | 忘写导致导航挂起 |
| `next(false)` | 中断当前导航，URL 回滚 | 以为能停在原地，实际会回退到 `from` |
| `next('/login')` | 中断并跳转到新地址 | 在跳转目标上又触发守卫，可能死循环 |
| `next(error)` | 中断并把错误传给 `router.onError` | 异步守卫里 reject 与 `next(error)` 混用 |

「忘写 `next()`」是最常见的死锁原因：导航既没完成也没失败，页面卡在原地，控制台无报错。异步守卫里更隐蔽，`await` 之后忘了调用，看起来逻辑跑完了但导航永远悬着。

## History 抽象：`setLocation` 与队列截断

### `queue` 与 `position` 的双指针模型

vue-router 4 的 `createMemoryHistory`（`history/memory.ts`）里有这样一段，可拿它理解历史栈的状态管理：

```typescript
function setLocation(location: HistoryLocation, state = {}) {
  position++;
  if (position !== queue.length) {
    // 清空队列中后续的项（截断「未来」分支）
    queue.splice(position);
  }
  queue.push([location, state]);
}

function triggerListeners(to: HistoryLocation, from: HistoryLocation, { direction, delta }) {
  // 通知 go() 的订阅方：地址要变了
}
```

`createMemoryHistory` 用一个数组 `queue` 加一个游标 `position` 模拟历史栈（SSR 内存 history）。新导航发生时：

- 如果 `position` 不等于 `queue.length`，说明之前点过「后退」，游标不在栈顶，后面的记录属于「未来」，必须丢掉。这就是 `queue.splice(position)` 做的事。
- 先把游标 `position++`，再把新地址连同源 `state` 一起 `push` 进队列，游标随之前移。

浏览器的 `html5.ts` 实现并不维护这个队列：它把位置存在 `history.state.position`，按 `popstate` 直接切换；这里只是借内存实现理解「截断未来」的语义。

这个模型解释了浏览器的真实行为：**后退之后再点一个新链接，前进按钮会变灰**。不是浏览器特意禁用，而是「未来」那部分记录被截断了，没有可前进的目标。

```mermaid
flowchart LR
    subgraph 正常前进
        A1[/a/] --> A2[/b/] --> A3[/c/]
    end
    subgraph 后退到 b 后新导航
        B1[/a/] --> B2[/b/] -.被截断.-> B3[/c/]
        B2 --> B4[/d/]
    end
```

### `triggerListeners` 的触发时机

`triggerListeners(to, from, info)` 只在 memory history 的 `go()`（前进/后退）里调用，作用是把「地址要变了」通知给路由；路由在 `history.listen` 回调里紧接着 `navigate()` 启动导航、跑守卫。它是导航的**入口**，不是确认后的通知。

订阅者是 `routerHistory.listen` 注册的导航回调，不是 `router.afterEach`、`<router-link>` 激活态或 `useRoute()`——后三者依赖的是 `currentRoute`，与这个监听器无关。

如果自己实现路由库，把这个回调当「确认后通知」就会误判拦截时机：守卫尚未执行时监听器已经收到新地址，导航由回调里的 `navigate()` 接手。

## 路由懒加载与动态路由

懒加载用动态 `import()` 把路由组件切成独立 chunk：

```typescript
const routes = [
  { path: '/about', component: () => import('./views/About.vue') },
];
```

它与构建工具的分包策略直接相关：每个 `import()` 都会成为一个异步 chunk，配合 `webpackChunkName` 或 Vite 的自动命名可以做分组。

动态路由用于权限场景，运行时增删路由记录：

```typescript
router.addRoute({ path: '/dashboard', component: Dashboard });
router.addRoute('parent', { path: 'child', component: Child }); // 加到指定父级
router.removeRoute('route-name'); // 需要路由有 name
```

`addRoute` 返回一个移除函数，也可以先用 `name` 注册再按名删除。要点是：`addRoute` 会立即更新 matcher，后续导航即可命中，不必额外导航；只有当当前停留的路径就需要反映新记录（如权限补路由后原地渲染）时，才 `router.replace(router.currentRoute.value.fullPath)` 触发一次重解析。直接改 `routes` 数组不会触发重新匹配。

## API 速览

| API | 签名 | 作用 | 关键细节 |
|---|---|---|---|
| `createRouter` | `(options) => Router` | 创建路由实例 | 必须传 `history` 与 `routes` |
| `createWebHistory` | `(base?) => History` | HTML5 历史模式 | 需服务端回退到 index.html |
| `createWebHashHistory` | `(base?) => History` | hash 模式 | 无需服务端配合，URL 带 `#` |
| `beforeEach` | `(to, from, next) => void` | 全局前置守卫 | 忘调 `next` 会挂起导航 |
| `beforeResolve` | `(to, from, next) => void` | 全局解析守卫 | 在组件内守卫之后执行 |
| `afterEach` | `(to, from) => void` | 全局后置钩子 | 无 `next`，不能拦截 |
| `beforeEnter` | `(to, from, next) => void` | 路由独享守卫 | 只在进入该路由时触发 |
| `beforeRouteLeave` | 组件内守卫 | 离开确认 | 最先执行，可拦截 |
| `beforeRouteUpdate` | 组件内守卫 | 同组件参数变化 | 路由复用时不触发 `beforeEnter` |
| `addRoute` | `(route) => () => void` | 动态添加路由 | 后续导航即命中；原地刷新需 replace 一次 |
| `useRoute` | `() => RouteLocationNormalized` | 获取当前路由 | 返回响应式对象 |
| `useRouter` | `() => Router` | 获取路由实例 | 与模板里的 `$router` 等价 |

## Demo 简单示例

一个能验证守卫顺序的最小示例：

```typescript
import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/admin',
      component: () => import('./views/Admin.vue'),
      meta: { requiresAuth: true },
      beforeEnter: (to, from) => {
        console.log('beforeEnter');
        return true;
      },
      children: [{ path: 'users', component: () => import('./views/Users.vue') }],
    },
  ],
});

router.beforeEach((to, from, next) => {
  console.log('beforeEach', from.fullPath, '->', to.fullPath);
  if (to.meta.requiresAuth && !localStorage.getItem('token')) {
    next({ path: '/login', query: { redirect: to.fullPath } });
    return;
  }
  next();
});

router.afterEach((to) => {
  console.log('afterEach', to.fullPath);
  document.title = to.meta.title ?? 'Demo';
});
```

访问 `/admin/users` 未登录时，`beforeEach` 会把它重定向到 `/login?redirect=/admin/users`。注意重定向后 `afterEach` 会再触发一次，这就是「一次用户点击可能触发两轮守卫」的原因，日志里出现两条 `afterEach` 属正常。

## 项目难点与解决方案

**难点：刷新页面后 404。**

`createWebHistory` 依赖服务端把未知路径回退到 `index.html`。Nginx 的解法是 `try_files $uri $uri/ /index.html;`。没配的话，直接访问 `/admin/users` 会命中服务端 404，而从前端跳转过去却正常。

**难点：守卫里跳转导致死循环。**

典型场景是「未登录跳登录页」的逻辑写在 `beforeEach` 里，而登录页本身也命中这个守卫。判断条件必须排除目标路由本身，或者用 `to.path === '/login'` 提前放行。

**难点：同组件内参数变化，页面不刷新。**

`/user/1` 跳到 `/user/2` 时组件被复用，`created` 与 `beforeEnter` 都不会重新执行。正确做法是 `watch(() => route.params.id, ...)` 或者用 `beforeRouteUpdate`。

**难点：`next(false)` 之后地址栏回退了，但页面状态没回滚。**

`next(false)` 只回滚 URL，已经发生的副作用（比如表单已提交、请求已发出）不会撤销。需要人工在守卫里做状态还原。

## 面试考点精讲

### 题目1：`createWebHistory` 和 `createWebHashHistory` 怎么选

**【标准答案】**

> 默认选 `createWebHistory`，前提是服务端能把未知路径回退到 `index.html`；只有拿不到服务端配置权（纯静态托管、文件协议打开页面）时才退到 `createWebHashHistory`。

① **依赖差异**：`createWebHistory` 建在 `history.pushState` 与 `popstate` 上，路径是真实路径，浏览器会为它发请求；`createWebHashHistory` 建在 hash 片段上，`#` 之后不参与请求，天生不需要回退。
② **失败表现**：history 模式没配回退时，前端跳转一切正常，刷新或直接粘贴链接就 404，因为服务器真的去找 `/admin/users` 这个文件；Nginx 的解法是 `try_files $uri $uri/ /index.html;`。
③ **hash 的代价**：URL 带 `#`，对分享与 SEO 不友好，第三方 OAuth 回调常校验回调地址，带 `#` 的地址会被拒或参数丢失；另外 `#` 原本用于页内锚点，与路由争用同一字段。
④ **取舍**：hash 换来「零服务端配置」，放弃的是 URL 语义与部分集成能力；能改 Nginx 一行配置就没有理由付这个代价，所以现代项目的默认答案永远是 history。

**【机制串联】**

`createRouter({ history: createWebHistory(), routes })` → 导航时调 `history.pushState` 改路径并静默通知 → 用户点前进后退触发 `popstate` → 路由按新 `location` 重新匹配并跑守卫链 → `currentRoute` 更新，`useRoute()` 反映新地址。`triggerListeners` 属于 memory history 的 `go()` 路径，是导航入口而非确认后的通知。

**【场景延伸】**

- 部署在对象存储（OSS/COS 静态站点）且不能改路由规则，只能上 hash 模式，或者用平台的「404 页面指向 index.html」配置近似实现回退。
- 用 `file://` 直接打开打包产物做离线演示，history 模式必然白屏，hash 模式可以跑。
- 有多级子路径部署（`/app/admin/`），必须给 `createWebHistory('/app/')` 传 base，否则 `pushState` 会写到域名根下，刷新再次 404。

**【追问】**

- 配了回退之后，静态资源 404 会被误返回成 HTML 吗？答：会，所以 `try_files` 要把真实存在的 `$uri` 排在前面，只让不存在的路径落到 `index.html`。
- hash 模式真的完全不发请求吗？答：路由部分不发，但页面本身和资源仍要请求，`#` 之前的地址必须能取到入口 HTML。

**【易错】** 说「hash 兼容性更好所以更稳」。两种模式在现代浏览器都能跑，真正的分水岭是「有没有服务端配置权」，把工程约束答成浏览器兼容性是答错了题。

### 题目2：完整的路由守卫执行顺序

**【标准答案】**

> 顺序是「失活组件 → 全局 beforeEach → 复用组件 → 路由独享 → 解析异步组件 → 激活组件 → 全局 beforeResolve → 导航确认 → 全局 afterEach → DOM 更新」，异步组件解析插在 `beforeEnter` 之后、`beforeRouteEnter` 之前。

① **前半段**：`beforeRouteLeave` 先跑（离开确认要最先），然后 `beforeEach`，再 `beforeRouteUpdate`（同组件参数变化时才有），接着路由独享的 `beforeEnter`。
② **中间插点**：`beforeEnter` 之后开始解析懒加载组件的 `import()`，加载失败就到此为止，`beforeRouteEnter` 与 `beforeResolve` 都不会执行，错误交给 `router.onError`。
③ **后半段**：异步组件解析完成后、导航确认前执行 `beforeRouteEnter`，此时组件实例尚未创建，这正是它拿不到 `this` 的原因，只能通过 `next(vm => {...})` 在挂载后访问实例；随后 `beforeResolve`、导航确认、`afterEach`。
④ **取舍**：`afterEach` 没有 `next`，只能做事后统计与 `document.title` 赋值，无法拦截导航；需要读更新后的 DOM 必须再套 `nextTick`，因为在 `afterEach` 里 DOM 还是旧的。

**【机制串联】**

点击 `<router-link>` → 触发导航 → `beforeRouteLeave` 允许放行 → `beforeEach` 判权限 → `beforeRouteUpdate`/`beforeEnter` → 解析异步组件 → `beforeRouteEnter`（此时实例尚未创建）→ `beforeResolve` → 确认导航 → `afterEach` → 实例创建/挂载 → DOM 更新 → `next(vm)` 回调拿到实例。

**【场景延伸】**

- 埋点要记录「用户确实进到了这个页面」，写在 `afterEach` 里，写在 `beforeEach` 会把被重定向掉的导航也算进去。
- 需要等接口返回再决定是否放行，守卫写成 `async` 并 `await`，但记得 `await` 之后必须 `next()` 或 `return true`，否则导航一直悬着、页面不动也不报错。
- 同组件内 `/user/1` 跳到 `/user/2`，组件被复用，`created` 与 `beforeEnter` 都不重跑，只能用 `watch(() => route.params.id)` 或 `beforeRouteUpdate` 接住。

**【追问】**

- `beforeRouteEnter` 为什么拿不到 `this`？答：这个钩子执行时组件实例还没创建，所以只能收 `next` 回调，等实例就绪后由路由把 `vm` 传进来。
- 一次点击为什么会出现两条 `afterEach`？答：守卫里 `next({ path: '/login' })` 会中断当前导航并发起一次新导航，新一轮走完后 `afterEach` 自然再触发一次。

**【易错】** 把 `afterEach` 说成「导航完成后执行，可以读 DOM」。它在 DOM 更新之前，读到的还是旧内容，这个错点几乎是这类题的固定考点。

### 题目3：`setLocation` 里的 `queue.splice(position)` 在防什么

**【标准答案】**

> 它模拟浏览器「后退之后再做新导航，前进记录作废」的语义：`position` 不在 `queue.length` 就说明游标后面还压着「未来」，必须先截断再压入新地址。

① **双指针模型**：`queue` 是历史记录数组，`position` 是当前游标。正常前进时两者相等，新导航直接 `queue.push(location)`；后退时只把 `position` 往回挪，`queue` 不变，于是 `position < queue.length`。
② **截断动作**：此时 `queue.splice(position)` 把游标之后的全部记录删掉，再把新地址 `push` 进去并前移游标（源码第一步就是 `position++`），队列重新变成「没有未来」的状态。
③ **对应的浏览器行为**：后退再点新链接，前进按钮会变灰，这不是浏览器特意禁用，而是未来那部分记录已经被截断，没有可前进的目标。
④ **代价与边界**：截断是不可逆的，被删掉的历史页无法再用前进按钮回去；如果只 `push` 不截断，前进按钮会指向一条已不存在的分支，点下去 UI 与地址栏必然错位。

**【机制串联】**

`position !== queue.length` → `queue.splice(position)` 丢弃未来分支 → `position++` 再 `queue.push([location, state])` → `go()` 里 `triggerListeners(to, from, info)` 通知路由 → 路由在 `listen` 回调里启动导航、跑守卫 → `currentRoute` 更新，`useRoute()` 反映新地址。

**【场景延伸】**

- 登录成功后 `router.replace('/dashboard')`，用 replace 而不是 push，否则用户按后退会退回到登录页，而登录页又会因为已登录被守卫弹走，形成来回跳。
- 表单提交成功后跳详情页，用 `push` 保留返回列表的路径；用 `replace` 会让「返回」直接跳出业务流。
- 自己实现路由库时，`triggerListeners` 在 `go()` 里调用，作用是通知路由启动导航；把它放到导航确认之后，守卫就失去了拦截这个 pop 的入口。

**【追问】**

- 为什么不用 `history.length` 管游标？答：`history.length` 只增不减，回退后长度不变，无法表达「当前位置在栈的哪一格」，只能额外维护 index，等于自己再实现一遍 `position`。
- `push` 与 `replace` 在模型上差在哪？答：`push` 走截断加压栈，`replace` 直接改当前项不新增记录，所以后退不会回到被替换的页面。

**【易错】** 说 `splice(position)` 是在「防止内存泄漏」或「去重」。它做的是历史分支截断，语义来自浏览器前进列表作废，与内存、去重都无关。

### 题目4：`next(false)`、`next('/login')`、`next(error)` 的区别

**【标准答案】**

> 三者都让当前导航失败，区别在失败之后去哪：`next(false)` 回滚 URL 停在原路由，`next('/login')` 立刻发起一次新导航并重跑整条守卫链，`next(error)` 把错误交给 `router.onError`。

① **`next(false)`**：中断本次导航，地址栏回退到 `from`，页面停在原路由。它只回滚 URL，不会撤销已经发生的副作用，已经发出的请求、已经提交的表单都不会自己还原。
② **`next('/login')`**：中断当前导航并发起一次全新导航，新导航从头再走一遍 `beforeEach` 等全套守卫，所以一次用户点击可能产生两轮守卫日志和两条 `afterEach`。
③ **`next(error)`**：中断并把错误对象抛给 `router.onError` 注册的处理器，用于上报；异步守卫里 `throw` 与 `next(error)` 效果相近，但混用会导致有的错误走 `onError`、有的变成未捕获拒绝。
④ **取舍**：重定向写法最省事但最容易死循环，因为目标页本身也命中守卫；所以判断必须排除目标路由，用 `to.path === '/login'` 提前放行，或者只对未登录且非登录页的请求做重定向。

**【机制串联】**

`beforeEach(to, from, next)` 判到未登录 → `next({ path: '/login', query: { redirect: to.fullPath } })` → 当前导航标记为失败 → 以新目标重新进入守卫链 → 新导航确认 → `currentRoute` 更新，`useRoute()` 反映新地址 → 用户登录后再按 `redirect` 跳回原页。

**【场景延伸】**

- 白名单式放行：登录页、注册页、错误页放进白名单数组，命中就 `next()`，其余未登录请求才重定向，这比在每个守卫里堆 `if` 更好维护。
- 需要保留用户原本要去的地址，就把 `to.fullPath` 放进 `query.redirect`，登录成功后 `router.replace(route.query.redirect ?? '/')`，注意用 `replace` 避免历史栈里留下登录页。
- 权限不足与未登录要分开处理：未登录跳登录页，已登录但无权限跳 403 页，混成一个分支会让用户反复登录却进不去。

**【追问】**

- 忘写 `next()` 会怎样？答：导航既不完成也不失败，页面卡在原地且控制台无报错，异步守卫里 `await` 之后忘调最常见，排查时看导航是否一直 pending。
- `beforeResolve` 里还能重定向吗？答：能，它是最后一个可拦截的全局钩子，适合做「路由已确定、组件未挂载」的最终校验。

**【易错】** 说 `next(false)` 是「停在原地不动」。它会把 URL 回滚到 `from`，如果有副作用已经执行，页面状态与地址栏会不一致，这半句漏掉就答不完整。

## 验证与边界

- 守卫顺序可以直接用 `console.log` 在每类守卫里打点验证，比记文档可靠。
- `setLocation`/`queue`/`position`/`triggerListeners` 都在 vue-router 源码 `src/history/memory.ts`（`createMemoryHistory`，SSR 用），`html5.ts` 里没有这些符号；浏览器实现把位置存在 `history.state.position`。读源码时注意它是内部实现而非公开 API，不应在业务里依赖。
- `addRoute` 后立即更新 matcher，验证方式是添加后打印 `router.getRoutes()` 并直接导航到新路径；只有需要让 `currentRoute` 原地刷新时才 `replace` 一次。
- 示例基于 vue-router 4，vue-router 4 与 3 的守卫签名有差异（4 支持返回值代替 `next`），升级时注意兼容。

## 参考文档

**标准 API**

- Vue Router 导航守卫：https://router.vuejs.org/zh/guide/advanced/navigation-guards.html
- Vue Router History 模式：https://router.vuejs.org/zh/guide/essentials/history-mode.html
- Vue Router 动态路由：https://router.vuejs.org/zh/guide/advanced/dynamic-routing.html
- Vue Router 路由元信息：https://router.vuejs.org/zh/guide/advanced/meta.html

**第三方库**

- `vue-router`：https://www.npmjs.com/package/vue-router

**验证工具链**

- Vue Router 源码仓库：https://github.com/vuejs/router

## 总结

路由的本质是「URL 与组件树的双向映射」，而映射的中间态由守卫链和 history 队列共同维护。守卫管「能不能进」，队列管「从哪来、能退到哪」。

两者任一处理不当，表现都是「地址和页面对不上」。排查这类问题时，先确认地址是否已提交（`afterEach` 有没有触发），再看组件是否重建，比盲改守卫有效。
