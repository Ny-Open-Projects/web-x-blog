# 深入前端: 微内核微前端SSR-SSR渲染链路与同构约束

## 纲要

- 问题背景：同一份组件代码要跑在两个环境
- 同构的契约：一次源码、两份产物、两端执行
- 环境分流：用编译期变量区分服务端与客户端
- 路由形态切换：memory history 与 web history
- 每请求新实例：为什么单例 store 会污染用户数据
- 生命周期约束：服务端没有 mounted 阶段
- 副作用隔离：浏览器_api 的可用性判断
- SSR context：跨组件传递请求级数据
- 服务入口：开发与生产两条渲染路径
- 同构约束检查表
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 问题背景：同一份组件代码要跑在两个环境

服务端渲染最容易踩的坑，不是渲染 API 怎么用，而是拿客户端 SPA 的思维去写同构代码。在纯客户端应用里，组件只会在浏览器执行一次环境：有 window、有 document、有 User-Agent、有本地存储。同构项目里同一份组件代码要执行两次，一次在 Node 进程里生成 HTML 字符串，一次在浏览器里激活事件。两个环境的全局对象、生命周期、请求上下文都不一样，任何一端特有的写法都会在另一端出问题。

服务端渲染技术并不是新概念。早期用 JSP 或 Servlet 时，页面就是在后端渲染好再返回的。单页应用兴起后，路由和页面内容全部交给前端在运行时决定，搜索引擎抓到的是一个空 HTML 加上一段 JavaScript，首屏内容也要等脚本执行才出现。服务端渲染把这两件事找回来：目标只有两个，更好的 SEO 与更快的首屏可见。回到服务端渲染，就意味着组件代码要接受双端执行的约束。

同构的难点集中在四个地方：状态、样式、路由，以及服务端与客户端各自独有的处理。状态要避免跨请求污染，样式要在两端产出一致的标记，路由要在两端用不同形态，事件绑定只能在客户端发生。本篇把这四类约束落到具体代码与执行顺序上，不重复讲 SSR 与 CSR 的基础对比。

## 同构的契约：一次源码、两份产物、两端执行

同构项目的工程结构通常分成三层：一个共享的源码目录、一个客户端入口、一个服务端入口。共享源码导出一个工厂函数，两端各自调用它创建应用实例。

```js
// src/main.js：两端共享的工厂
import { createSSRApp } from 'vue'
import App from './App.vue'
import { createRouter } from './router'
import { createPinia } from 'pinia'

export function createApp() {
  const app = createSSRApp(App)
  const router = createRouter()
  const pinia = createPinia()
  app.use(router)
  app.use(pinia)
  return { app, router, pinia }
}
```

工厂返回三个对象，服务端和客户端都从同一个入口拿到它。这个设计是同构约束的第一条：不能导出一个已经创建好的单例应用，必须导出创建函数。原因在后面的每请求新实例一节会展开。

两端调用同一个工厂，但做不同的事。服务端调用后 push 路由、等待就绪、渲染成字符串；客户端调用后等待路由就绪、挂载到 DOM。产物也分成两份：给浏览器的客户端清单，和给 Node 的服务端包。

```mermaid
flowchart TD
    S[同一份 src 源码] --> C[客户端入口 entry-client]
    S --> SV[服务端入口 entry-server]
    C --> CB[浏览器产物：manifest 与 JS]
    SV --> SB[Node 产物：server bundle]
    CB --> H[浏览器执行：激活事件]
    SB --> R[Node 执行：renderToString]
    R --> HTML[HTML 字符串返回]
    HTML --> H
```

## 环境分流：用编译期变量区分服务端与客户端

同构代码里判断环境的第一选择是构建工具提供的编译期变量。Vite 项目里对应的变量是 `import.meta.env.SSR`，它在构建阶段就被替换成常量，不会被打进目标端的产物。

```js
// src/router/index.js
import { createRouter as _createRouter, createWebHistory, createMemoryHistory } from 'vue-router'

const routes = [
  { path: '/', component: () => import('../views/Home.vue') },
  { path: '/detail/:id', component: () => import('../views/Detail.vue') },
]

export function createRouter() {
  return _createRouter({
    routes,
    history: import.meta.env.SSR ? createMemoryHistory() : createWebHistory(),
  })
}
```

为什么不直接用 `typeof window !== 'undefined'`？运行时判断在纯客户端代码里够用，但在同构项目里有两个问题：一是它会把两端的实现都保留在产物里，浏览器包里残留服务端分支；二是打包器无法在编译期消除死代码，体积和可读性都受影响。编译期变量的分支会在构建时被静态替换，服务端产物里不保留浏览器历史模式的实现，反之亦然。

还有一种场景必须用运行时判断：某个第三方库只在浏览器可用，而且它的引入是顶层 import。这时不能简单地用条件包裹顶层 import，要改成动态 import 并放到客户端才执行的分支里，或者把该库挪进 `onMounted` 钩子。服务端不存在 window、document、localStorage、IntersectionObserver，也不存在图片预加载依赖的 DOM 环境，这些 API 的调用点都要下沉到客户端生命周期。

## 路由形态切换：memory history 与 web history

路由在同构项目里要分成两端看。客户端路由用 web history，依赖浏览器的地址栏与 popstate 事件。服务端没有地址栏，一次请求对应一个 URL 字符串，因此用 memory history 把 URL 喂给路由实例，让它匹配出对应组件。React 生态里有专门的 static router 做这件事，Vue 3 目前的做法就是借助 memory history。

服务端渲染一段请求的完整流程是：接到请求，取出 URL，创建应用，push 这个 URL 到路由，等待路由就绪，然后渲染。等待就绪这一步不能省，否则异步路由组件还没解析完就开始渲染，产出的是空内容。

```js
// src/entry-server.js
import { renderToString } from 'vue/server-renderer'
import { createApp } from './main'

export async function render(url, context = {}) {
  const { app, router, pinia } = createApp()
  router.push(url)
  await router.isReady()
  const html = await renderToString(app, context)
  return { html, pinia }
}
```

客户端的对应流程是：创建应用，等路由就绪，挂载。挂载的目标节点是服务端已经渲染好 HTML 的那个容器，Vue 不会重建 DOM，只做激活。客户端入口里用 `router.isReady().then()` 包住 `app.mount('#app')`，就是这个顺序约束。

两端路由必须共享同一份 routes 配置。如果服务端用一套路由、客户端另写一套，路由匹配结果不一致，激活时就会出现结构对不上的问题。把 routes 抽到独立文件由两端 import，是同构项目的基本纪律。

## 每请求新实例：为什么单例 store 会污染用户数据

这是同构项目最危险的一类 bug。如果 app、router 或 store 在模块顶层创建，它们在整个 Node 进程里只有一份。Node 服务是并发处理请求的，用户 A 的请求在 store 里写入了自己的数据，用户 B 紧接着进来，拿到的是同一个 store，屏幕上就可能看到 A 的数据。这种泄漏在开发环境很难复现，因为单人调试时请求是串行的。

```js
// 错误：模块顶层创建，所有请求共享
const app = createSSRApp(App)
const pinia = createPinia()
export { app, pinia }

// 正确：导出工厂，每个请求调用一次
export function createApp() {
  const app = createSSRApp(App)
  const pinia = createPinia()
  return { app, pinia }
}
```

手写的 SSR 入口特意把 `createApp` 的调用放进 render 函数里，并强调「保证每次都是新实例」。这条约束不只针对 store，router 同理：memory history 记录的是当前请求的路径，如果路由是单例，两个请求会互相改对方的历史栈。

服务端没有请求概念之外的全局作用域，任何模块级的可变状态都要当成共享状态审视。计数器、缓存对象、上一次请求的时间戳，这些在客户端组件里无害的写法，在同构服务端都可能变成跨请求污染。判断标准很简单：这个变量的值会不会因请求不同而不同？会，就必须放进请求作用域里创建。

## 生命周期约束：服务端没有 mounted 阶段

Vue 的生命周期里，`onMounted`、`onUpdated`、`onBeforeUnmount` 只在浏览器端触发。服务端渲染只走到 setup 与 `onServerPrefetch` 这类服务端阶段，不会执行挂载相关钩子。这条差异决定了两类代码的放置位置。

需要访问 DOM、测量元素尺寸、绑定第三方库实例的代码，必须放进 `onMounted`。事件绑定要在前端进一步做，原因正在于此：服务端只产出结构与内容，事件监听属于客户端职责。把 `window.addEventListener` 写在 setup 顶层，服务端执行到这一行就会因为 window 未定义而抛错，整个渲染失败。

反过来，需要在服务端取数的逻辑要放在服务端能执行的阶段。`onServerPrefetch` 是专门为服务端预取设计的钩子，它只在服务端渲染期间调用，组件可以 await 数据，渲染会等待它完成。客户端激活时不会重复执行，数据通过注水结果带过来。

随机值与时间戳是另一类一致性陷阱。如果渲染期调用 `Math.random()` 或 `Date.now()`，服务端算一次、客户端激活时又算一次，两边结果不同，Vue 检测到结构不一致就会报 hydration mismatch。处理方式是把这类值推迟到 `onMounted` 里生成，或者让服务端把生成结果注水给客户端，两端读同一份数据。

## 副作用隔离：浏览器_api 的可用性判断

这里的浏览器_api 指的是 window、document、localStorage、navigator 这类只在浏览器存在的全局对象。它们的处理有三条路径，按优先级选。

第一条路径是移到客户端生命周期。所有 DOM 操作、存储读取、媒体查询监听都放到 `onMounted`，服务端不执行，天然安全。这是最推荐的做法，因为它不需要额外判断，代码路径清晰。

第二条路径是运行时判断兜底。当一个库在模块求值阶段就访问 window，无法简单移动时，用条件判断包住调用点：

```js
if (typeof window !== 'undefined') {
  const saved = window.localStorage.getItem('theme')
  applyTheme(saved)
}
```

第三条路径是动态 import。对顶层就依赖浏览器环境且体量较大的库，把静态 import 改成在客户端分支里动态 import，既避免服务端执行，也顺带减小服务端包的体积。

需要强调的是，`typeof window !== 'undefined'` 只是让代码不报错，不能保证两端渲染结果一致。如果这段判断的分支影响了渲染输出，服务端走 false 分支、客户端走 true 分支，结构就对不上。所以判断分支里只做副作用，不做影响模板输出的计算。

## SSR context：跨组件传递请求级数据

`renderToString` 的第二个参数是 context 对象，它是请求级别的数据载体。服务端渲染期间，深层组件可以通过 `useSSRContext` 拿到同一个对象，往里写需要传给外层的元信息，比如页面标题、样式标签、预加载链接。渲染完成后，外层服务入口从这个对象里取出内容，拼进最终 HTML。

```js
// 服务端入口
const context = {}
const html = await renderToString(app, context)
const finalHtml = template
  .replace('<!--app-html-->', html)
  .replace('<!--app-state-->', serialize(pinia.state.value))
// context 里收集到的 head 信息在这里一并注入
```

```js
// 深层组件内部
import { useSSRContext } from 'vue'

export default {
  setup() {
    const ctx = useSSRContext()
    if (ctx) ctx.title = '详情页'
  },
}
```

context 之所以必须按请求创建，理由和 store 一样：它携带的是本次请求的数据。把它做成模块级单例，两个请求的标题和样式标签会互相覆盖。在 render 函数内部创建 ctx 并把所有需要挂载的数据放上去，就是这个约束的直接体现。

## 服务入口：开发与生产两条渲染路径

SSR 服务的入口要区分开发环境和生产环境，两条路径的处理完全不同。手写实现通常用 Express 创建基础服务，用变量 `isProd` 判断环境。

开发环境要把 Vite 作为中间件挂进 Express，让每次请求都能拿到最新的源码编译结果。模板通过 `vite.transformIndexHtml` 处理，服务端渲染器通过 `vite.ssrLoadModule` 动态加载。这样改一行组件代码，下一次请求就生效，不需要手动构建。

```js
// 开发环境的关键步骤（模板取自项目根目录的 index.html）
const rawTemplate = fs.readFileSync('index.html', 'utf-8')
const template = await vite.transformIndexHtml(url, rawTemplate)
const { render } = await vite.ssrLoadModule('/src/entry-server.js')
const { html } = await render(url, context)
```

生产环境没有 Vite 中间件。产物已经构建完成，模板与服务端包都是静态文件，启动时读进内存即可。直接用打包好的 render 函数渲染，省掉运行时的编译开销，这部分收益是 SSR 上线后性能的关键。

```js
// 生产环境：直接读构建产物
const template = fs.readFileSync('dist/client/index.html', 'utf-8')
const { render } = await import('./dist/server/entry-server.js')
```

两条路径最终产出的 HTML 结构必须一致。如果开发环境用 transformIndexHtml 注入了额外的标签而生产环境没有， hydration 阶段就会发现 DOM 结构不同。回归时要对比两端的首屏 HTML。

## 同构约束检查表

把上面的约束整理成一张表，写同构代码时逐项核对：

| 约束项 | 服务端 | 客户端 | 处理方式 |
|---|---|---|---|
| 全局对象 | 无 window / document | 完整可用 | 放进 onMounted 或条件判断 |
| 路由形态 | memory history | web history | 编译期变量分流 |
| 应用实例 | 每请求新建 | 每页面新建 | 导出工厂函数 |
| store | 每请求新建 | 每页面新建 | 工厂内创建并 use |
| 生命周期 | setup 与 onServerPrefetch | 完整生命周期 | DOM 操作放 mounted |
| 数据获取 | onServerPrefetch | 组件内请求 | 注水后客户端复用 |
| 上下文 | SSR context 按请求 | 不使用 | render 内创建 |
| 随机与时间 | 渲染期禁用 | 挂载后可用 | 推迟或注水统一 |

## API 速览

| API | 所属 | 作用 | 同构约束 |
|---|---|---|---|
| `createSSRApp` | vue | 创建可水合应用 | 两端都用它，区别于 createApp |
| `renderToString` | vue/server-renderer | 渲染成 HTML 字符串 | 仅服务端调用 |
| `renderToNodeStream` | vue/server-renderer | 流式输出 | 仅服务端，配合分块返回 |
| `createWebHistory` | vue-router | 浏览器历史模式 | 仅客户端 |
| `createMemoryHistory` | vue-router | 内存历史模式 | 仅服务端 |
| `router.isReady` | vue-router | 等待路由解析 | 渲染与挂载前都要 await |
| `useSSRContext` | vue | 读取请求级上下文 | 仅服务端渲染期有效 |
| `import.meta.env.SSR` | Vite | 编译期环境标记 | 构建时替换，用于分流 |
| `vite.transformIndexHtml` | Vite | 开发态处理模板 | 仅开发环境 |
| `vite.ssrLoadModule` | Vite | 开发态加载服务端模块 | 仅开发环境 |

## Demo 简单示例

下面是一套最小同构骨架，覆盖工厂、路由分流、服务端渲染与客户端挂载四段，可直接对照理解约束的落点。

```js
// src/main.js
import { createSSRApp } from 'vue'
import { createRouter } from './router'
import { createPinia } from 'pinia'
import App from './App.vue'

export function createApp() {
  const app = createSSRApp(App)
  const router = createRouter()
  const pinia = createPinia()
  app.use(router)
  app.use(pinia)
  return { app, router, pinia }
}
```

```js
// src/entry-server.js
import { renderToString } from 'vue/server-renderer'
import { createApp } from './main'

export async function render(url) {
  const { app, router, pinia } = createApp()
  const context = {}
  router.push(url)
  await router.isReady()
  const html = await renderToString(app, context)
  return { html, state: pinia.state.value, context }
}
```

```js
// src/entry-client.js
import { createApp } from './main'

const { app, router, pinia } = createApp()

if (window.__INITIAL_STATE__) {
  pinia.state.value = window.__INITIAL_STATE__
}

router.isReady().then(() => {
  app.mount('#app')
})
```

```js
// server/index.js（开发环境节选）
import fs from 'node:fs'
import express from 'express'
import { createServer as createViteServer } from 'vite'

const template = fs.readFileSync('index.html', 'utf-8')
const app = express()
const vite = await createViteServer({
  server: { middlewareMode: 'ssr' },
  appType: 'custom',
})
app.use(vite.middlewares)

app.use(async (req, res) => {
  const url = req.originalUrl
  const raw = await vite.transformIndexHtml(url, template)
  const { render } = await vite.ssrLoadModule('/src/entry-server.js')
  const { html, state } = await render(url)
  res.end(raw.replace('<!--app-html-->', html)
             .replace('<!--app-state-->', JSON.stringify(state)))
})

app.listen(3000)
```

运行后访问任意路径，服务端返回带内容的 HTML；浏览器拿到后读取注入的状态，等待路由就绪再挂载激活。改动任一组件源码，下一次请求即可看到更新，这是开发环境走 Vite 中间件带来的能力。

## 项目难点与解决方案

**难点一：开发环境正常，生产环境首屏出现 hydration 警告。** 原因是两条渲染路径的模板处理不同，开发环境经过 transformIndexHtml 注入了额外标签，生产环境直接读静态模板，两端 HTML 不一致。解法是把注入逻辑抽成共用函数，开发和生产都调用它，保证结构相同；回归时用同一 URL 分别请求两个环境，对比首屏 HTML 的差异。

**难点二：偶发的用户数据串号，压力测试下更明显。** 原因是 app 或 pinia 在模块顶层创建，被所有请求共享。解法是改为导出 createApp 工厂，在 render 函数内部每次调用创建新实例，并把 context 一并放进请求作用域。这个改动牺牲了一点对象创建开销，换来请求隔离，是必须付出的代价。

**难点三：接入一个图表库后服务端启动就报错。** 原因是该库在模块求值阶段访问 document。解法是把它的静态 import 改成在 `onMounted` 里动态 import，服务端渲染阶段不再加载它。代价是图表代码进入异步 chunk，首屏渲染不会包含图表，需要在骨架上留出占位以避免激活时布局跳动。

## 面试考点精讲

### 题目1：同构项目里怎么用编译期变量分流服务端与客户端代码？为什么不用运行时判断？

**【标准答案】**
> 用 Vite 的 `import.meta.env.SSR` 在构建阶段替换分支，让服务端产物和浏览器产物各自只保留需要的实现，运行时判断会留下两端冗余代码且无法消除死分支。

① **编译期分流的写法**：在路由工厂里写成 `history: import.meta.env.SSR ? createMemoryHistory() : createWebHistory()`。构建时这个表达式被替换成常量，打包器据此做死代码消除，服务端包里不保留浏览器历史模式的实现，浏览器包里也不保留 memory 实现。手写 SSR 入口就是用这个变量决定两端路由形态。

② **运行时判断的局限**：`typeof window !== 'undefined'` 在浏览器里能正确判断，但它把判断逻辑和两端分支都打进产物，体积更大；而且它发生在运行时，打包器无法提前消除分支。对于顶层 import 的浏览器专属库，运行时判断甚至来不及生效，因为 import 在模块求值时就执行了。

③ **必须运行时判断的场景**：某些代码在构建期无法确定执行环境，比如一个工具函数被服务端和客户端共同调用，内部要读存储。这时用 `typeof window !== 'undefined'` 兜底是合理的，但要注意分支只能包含副作用，不能改变渲染输出，否则两端结构不一致会触发 hydration mismatch。

④ **取舍**：编译期变量用于工程结构层面的分流，比如路由形态、入口选择；运行时判断用于函数内部的兜底保护。放弃「一套判断走遍全场」的简洁，换来的是更小的产物和更清晰的环境边界。判断标准是：这个分支在构建时能不能确定？能，就用编译期变量。

**【机制串联】**
源码中的 import.meta.env.SSR → 构建时被替换为布尔常量 → 打包器消除另一端分支 → 两份产物各自只包含目标端实现。

**【场景延伸】**
- 如果同一个组件在服务端要显示占位、在客户端显示真实内容。答：把差异数据通过注水统一，两端读同一份值，不要在渲染期依赖环境判断。
- 如果接入的第三方库在 import 时就访问 window。答：改成动态 import 并放进 onMounted，服务端渲染阶段不加载它。

**【追问】**
- import.meta.env.SSR 和 typeof window 的本质区别是什么？答：前者构建期替换可消除死代码，后者运行时判断会保留两端分支。
- 为什么顶层 import 的浏览器库不能靠条件判断解决？答：因为 import 在模块求值时执行，条件判断还没运行库就已经报错了。

**【易错】** 用环境判断影响渲染输出，服务端走 false 分支、客户端走 true 分支，两端 DOM 结构不同，激活时报 mismatch。

### 题目2：为什么同构项目必须导出 createApp 工厂而不是应用单例？单例会带来什么问题？

**【标准答案】**
> 因为 Node 服务并发处理请求，模块顶层创建的应用、路由和 store 被所有请求共享，用户数据会跨请求泄漏，必须导出工厂让每次请求创建新实例。

① **单例污染的机制**：模块在 Node 进程里只求值一次，顶层创建的 pinia 或 router 只有一份。用户 A 请求时往 store 写入自己的数据，用户 B 的渲染拿到同一个 store，就可能读到 A 的数据。路由同理，memory history 记录当前请求路径，单例会让两个请求互相改写历史栈。手写 SSR 把 createApp 放进 render 函数并强调保证每次都是新实例，就是为了隔离。

② **正确做法**：共享源码导出 `createApp()` 工厂，内部每次创建 app、router、pinia 并返回。服务端在 render 函数里调用它，客户端在入口里调用它。两端调用同一个工厂，保证路由表、插件注册顺序一致，同时实例彼此独立。

③ **复现困难的原因**：这类 bug 在开发环境单人调试时几乎不出现，因为请求串行，上一个请求的状态被下一个覆盖也看不出来。压力测试或真实并发下才暴露。排查方法是构造两个带不同用户标识的并发请求，观察返回内容是否串号。

④ **代价与边界**：每次请求创建对象有开销，尤其高频路由下更明显，但这是请求隔离的必要成本，不能省。需要区分的是真正无状态的数据，比如编译期常量、纯函数工具，这些放在模块顶层没有问题；判断依据是它的值会不会因请求不同而不同。

**【机制串联】**
请求到达 → render 函数调用 createApp → 新建 app/router/pinia/store → 本次请求独占 → 渲染结束随引用释放。

**【场景延伸】**
- 如果 store 里只存静态字典表，不含用户数据。答：字典表可以放模块顶层共享，但 store 实例仍要每请求创建，避免后续写入引入污染。
- 如果页面用 SSR 做静态站点生成，构建期一次性渲染。答：此时没有并发请求，单例风险低，但仍建议保留工厂写法，便于将来切到按需渲染。

**【追问】**
- 单例污染为什么在开发环境难复现？答：因为单人调试请求串行，共享状态被覆盖也观察不到串号。
- 除了 store，还有哪些对象必须每请求创建？答：router 与 SSR context，它们都携带本次请求的路径或元信息。

**【易错】** 只把 store 改成工厂，路由和 context 仍用单例，结果 history 栈和标题信息在并发请求间互相覆盖。

### 题目3：同构项目里随机值、时间戳和浏览器专属 API 分别怎么处理，才能避免水合不一致？

**【标准答案】**
> 随机值与时间戳推迟到挂载后生成或由服务端注水统一，浏览器专属 API 下沉到 onMounted，判断分支只放副作用不改渲染输出。

① **水合不一致的根因**：服务端渲染时组件执行一次，客户端激活时又执行一次。如果两次执行产生了不同的值，比如渲染期调用 Math.random() 或 Date.now()，两端产出的 DOM 就不同，Vue 无法复用服务端节点，报 hydration mismatch 并重渲染。把随机与时间类逻辑推迟到客户端执行，正是这个原因。

② **随机值的两种解法**：一是把生成时机推迟到 onMounted，服务端渲染时用一个确定的占位值，挂载后再替换成真实值；二是让服务端生成结果并通过注水传给客户端，两端读同一份数据。前者适合不影响首屏语义的展示，后者适合必须首屏就正确的场景。

③ **浏览器_api 的处理**：window、document、localStorage 在 Node 里不存在，顶层访问会直接抛错。首选放进 onMounted，服务端不执行；其次用 `typeof window !== 'undefined'` 兜底，但分支里只能做副作用；对 import 阶段就访问 window 的库，改成动态 import 放进客户端分支。注意判断分支不能改变模板输出，否则又回到结构不一致。

④ **取舍**：推迟到挂载后意味着首屏看不到真实值，注水统一意味着服务端要传递额外数据。选择依据是这块内容对首屏是否重要：重要就注水，不重要就推迟。放弃「渲染期什么都能算」的自由，换来两端结构稳定一致。

**【机制串联】**
服务端渲染遇到随机值 → 用占位或注水值产出结构 → 客户端激活读到相同结构 → 挂载后替换为真实值，不触发 mismatch。

**【场景延伸】**
- 如果页面首屏要展示相对时间，比如三分钟前。答：由服务端按统一时间基准算出文本并注水，客户端读同一文本，避免两端时区或时刻不同。
- 如果组件要根据视口宽度决定布局。答：服务端用默认布局渲染，onMounted 里读取实际宽度再调整，避免服务端无视口信息导致结构不同。

**【追问】**
- 为什么判断分支不能改变渲染输出？答：因为服务端和客户端走不同分支时结构会不同，激活就对不上。
- 注水统一和推迟到挂载后分别适合什么场景？答：注水适合首屏必须正确的内容，推迟适合不影响首屏语义的展示。

**【易错】** 只在渲染期包一层 typeof window 判断就认为安全，结果服务端输出占位、客户端输出真实值，结构不同触发 mismatch。

## 参考文档

| 主题 | 文档 | 链接 |
|---|---|---|
| Vue SSR 官方指南 | Vue 服务端渲染 | https://cn.vuejs.org/guide/scaling-up/ssr.html |
| server-renderer API | Vue SSR 工具函数 | https://cn.vuejs.org/api/ssr.html |
| Router 历史模式 | Vue Router 官方指南 | https://router.vuejs.org/zh/guide/essentials/history-mode.html |
| SSR context 与 useSSRContext | Vue SSR API | https://vuejs.org/api/ssr.html#usessrcontext |
| Vite SSR 开发环境 | Vite 服务端渲染指南 | https://vitejs.dev/guide/ssr.html |
| Vite env 变量 | Vite 环境变量与模式 | https://vitejs.dev/guide/env-and-mode.html |
| Pinia SSR 状态注水 | Pinia 官方指南 | https://pinia.vuejs.org/ssr/ |

## 总结

同构约束的本质是承认同一份代码要在两个差异很大的环境里执行，并把每个差异点显式处理掉。环境分流用编译期变量，让两份产物各自干净；路由用 memory history 与 web history 对应该端的输入形式；应用、路由、store 与 context 一律每请求新建，避免并发串号；DOM 与存储操作下沉到挂载后，随机与时间要么注水统一要么推迟生成。

把这些约束整理成检查表逐项核对，比出问题时再回头排查高效得多。记住服务端与客户端必须产出一致的 DOM 结构这条主线，凡是可能让两端产出不同的写法，无论是环境判断、随机值还是生命周期差异，都是 hydration mismatch 的候选来源。同构项目的大部分疑难杂症，最终都能归因到这条主线上。
