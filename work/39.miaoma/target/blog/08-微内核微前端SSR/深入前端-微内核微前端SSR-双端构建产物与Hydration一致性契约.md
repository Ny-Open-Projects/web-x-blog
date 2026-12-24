# 深入前端: 微内核微前端SSR-双端构建产物与Hydration一致性契约

> 服务端渲染的两个目标很明确：SEO 与首屏；围绕它们还有一条单独的分支叫前后端同构。这篇讲清同构项目为什么必须构建两份产物、`entry-server` 与 `entry-client` 各自的职责边界、以及 Hydration mismatch 到底在比对什么。

## 纲要

- 问题背景：SSR 的两个目标与代价
- 同构项目的双端结构
  - 一个源码，两份产物
  - `entry-server` 与 `entry-client` 的分工
- 服务端渲染链路
  - 按 URL 匹配组件
  - 拼装 HTML 与资源注入
- Hydration：比对什么、什么时候会失败
  - 三种典型 mismatch 成因
  - 客户端激活的顺序
- 数据注水：从服务端状态到客户端状态
- 缓存策略：页面级与组件级
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：SSR 的两个目标与代价

做服务端渲染就两个目的，一是 SEO，二是首屏加载优化。

单页应用的 HTML 骨架是空的，正文全靠 JS 执行后插入。爬虫拿到的是空壳，用户看到的是白屏到内容的一次跳变。SSR 把「生成 HTML」搬到服务端，浏览器第一次请求就拿到完整结构，两个问题同时缓解。

代价有三个，且都是结构性的：

- **服务端成本**。每个请求都要执行一次渲染，CPU 开销远高于返回静态文件。
- **两套运行环境**。服务端没有 `window`、`document`，代码里所有浏览器 API 都要做环境判断。
- **两套构建产物**。同一份源码要分别产出给 Node 和给浏览器，这是同构项目最容易被忽略的复杂度来源。

## 同构项目的双端结构

### 一个源码，两份产物

双端构建的输出可以分成两大类：给服务端用的 JS、以及给浏览器用的 JS 与 CSS。

```mermaid
flowchart TB
    subgraph 源码
        A[App.vue / 页面组件]
        B[entry-client.ts]
        C[entry-server.ts]
    end
    B --> D[client bundle<br/>浏览器执行]
    C --> E[server bundle<br/>Node 执行]
    D --> F[hydration 接管]
    E --> G[renderToString 生成 HTML]
    G --> H[HTML 字符串 + 资源标签]
    H --> F
```

两个入口的差别不在业务代码，而在「启动方式」：

- `entry-client.ts` 同样用 `createSSRApp` 创建应用，挂载到容器，走水合路径接管已有 DOM。
- `entry-server.ts` 用 `createSSRApp` 创建应用，调渲染 API 输出字符串，**不挂载**。

`createSSRApp` 与 `createApp` 的差异就在 hydration 标记：前者告诉运行时「DOM 已经存在，不要重新创建，去复用」。

### `entry-server` 与 `entry-client` 的分工

服务端入口的典型形态：

```typescript
// entry-server.ts
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createPinia } from 'pinia';
import App from './App.vue';
import { createRouter } from './router';

export async function render(url: string) {
  const app = createSSRApp(App);
  const router = createRouter();
  const pinia = createPinia();
  app.use(router);
  app.use(pinia);

  await router.push(url);
  await router.isReady();

  const html = await renderToString(app);
  return { html, state: pinia.state.value };
}
```

三个动作缺一不可：

- `router.push(url)` 把服务端收到的路径同步给路由，否则渲染出来永远是首页。
- `await router.isReady()` 等异步路由组件解析完成。少了这一步，懒加载路由会渲染出空内容。
- `renderToString` 返回 HTML 字符串。它是异步的，因为要等 `setup` 里的异步逻辑与 Suspense 边界。

客户端入口则是标准的挂载流程，唯一差别是「接管」而非「创建」。

## 服务端渲染链路

### 按 URL 匹配组件

服务端渲染的流程是：先接收请求，然后根据请求 URL 匹配对应的页面组件，`index` 匹配首页、`post` 匹配文章、`post/xxx` 匹配动态路由。

这一步与客户端路由的匹配逻辑完全一致，差别在于「谁来驱动」。客户端依赖 `popstate` 与用户点击，服务端依赖 `req.url`。

### 拼装 HTML 与资源注入

渲染出组件 HTML 之后，还需要把资源标签塞进模板：

```typescript
const template = await fs.readFile('dist/client/index.html', 'utf-8');
const html = template
  .replace('<!--app-html-->', renderedHtml)
  .replace('<!--preload-links-->', preloadLinks)
  .replace('<!--app-state-->', `<script>window.__INITIAL_STATE__=${JSON.stringify(state)}</script>`);
```

三个占位符分别对应：正文、资源预加载、以及注水的状态。

资源预加载的作用是让浏览器在解析 HTML 时就知道「还要加载哪些 chunk」，避免等 JS 执行完才发现依赖，形成请求瀑布。

## Hydration：比对什么、什么时候会失败

### 三种典型 mismatch 成因

Hydration 的本质是「拿客户端的 vnode 树去核对服务端生成的 DOM」，一致就复用，不一致就警告并重建。Vue 在开发环境会打印 `Hydration completed but contains mismatches`。

实际项目里最容易出问题的是三类：

**第一类，服务端与客户端渲染结果不同。** 最典型的是时间戳与随机数：

```vue
<template>
  <div>{{ Date.now() }}</div>
</template>
```

服务端渲染出的数字与客户端执行时算出的数字必然不同，比对失败。修法是把这类值放在 `onMounted` 里赋值，或者用 `<ClientOnly>` 包裹。

**第二类，浏览器环境判断写在渲染路径上。**

```vue
<template>
  <div v-if="isBrowser">客户端</div>
</template>
```

服务端 `isBrowser` 为 `false`，客户端为 `true`，首帧结构直接不同。修法是用 `onMounted` 触发的标志位，保证首帧一致。

**第三类，HTML 结构被浏览器修正。** 例如在 `<p>` 里嵌 `<div>`，服务端输出的字符串浏览器解析时会自动闭合 `<p>`，DOM 结构与 vnode 对不上。这类问题在表格、列表、自定义组件包裹时高频出现。

### 客户端激活的顺序

```mermaid
sequenceDiagram
    participant B as 浏览器
    participant C as client bundle
    participant V as Vue runtime
    B->>B: 解析 HTML 并绘制首屏
    B->>C: 请求并执行 JS
    C->>V: createSSRApp + mount
    V->>V: 沿 DOM 树比对 vnode
    V->>V: 挂载事件监听与响应式
    V-->>B: 页面可交互
```

关键点：**首屏可见与页面可交互是两个时刻**。HTML 到达即可见，但按钮点不动，要等 JS 下载执行完成、hydration 结束。TTI 与 FCP 的差距就来自这里。

这也解释了为什么 SSR 不一定改善交互性能，它改善的是「看到内容的时间」。

## 数据注水：从服务端状态到客户端状态

服务端为了渲染已经拉过一次数据，客户端如果重新拉一次，等于两倍请求。注水（dehydrate / hydrate）就是把这个状态传下去。

```typescript
// 服务端：把状态序列化进 HTML
const state = { user: await fetchUser() };
const html = `${rendered}<script>window.__INITIAL_STATE__=${JSON.stringify(state)}</script>`;

// 客户端：优先读注水状态
const initialState = window.__INITIAL_STATE__;
const store = createStore(initialState);
```

两个必须处理的边界：

- **序列化安全**。`JSON.stringify` 遇到 `undefined`、函数、循环引用会丢数据或抛错。日期会变成字符串，反序列化时要自己转回 `Date`。
- **XSS 风险**。状态里如果含用户输入，直接拼进 `<script>` 会形成注入点。`</script>` 这种字符串能提前闭合标签。必须做转义，把 `<` 转成 `\u003c`。

## 缓存策略：页面级与组件级

常见的优化策略分「减少首屏时间、缓存策略、代码分割」三项。三项里缓存收益最大，但也最容易出错。

- **页面级缓存**：按 URL 缓存渲染结果。风险是登录态与个性化内容，同一 URL 对不同用户内容不同，缓存会串号。必须按用户维度分桶，或者只缓存匿名可共享的页面。
- **组件级缓存**：缓存渲染开销大的子树，比如富文本正文、商品详情。粒度小，失效控制更细。
- **接口层缓存**：服务端拉数据时加缓存，比缓存 HTML 更安全，因为数据与视图解耦。

代码分割在 SSR 里要额外注意：服务端需要同步拿到组件，异步 import 会导致渲染不完整。这也是 `router.isReady()` 必须 await 的原因。

## API 速览

| API | 所属包 | 作用 | 关键细节 |
|---|---|---|---|
| `createSSRApp` | `vue` | 创建可激活的应用 | 与 `createApp` 差在 hydration 标记 |
| `renderToString` | `vue/server-renderer` | 渲染为 HTML 字符串 | 异步，需等 Suspense |
| `router.push` | `vue-router` | 服务端同步路径 | 必须传完整 URL |
| `router.isReady` | `vue-router` | 等待异步组件解析 | 缺少会渲染空内容 |
| `onMounted` | `vue` | 客户端挂载后执行 | SSR 下不执行，可用于环境区分 |
| `window.__INITIAL_STATE__` | 约定 | 状态注水载体 | 需转义 `<` 防注入 |
| `ClientOnly` | `nuxt` / 自实现 | 仅客户端渲染子树 | 规避环境差异导致的 mismatch |
| `hydrateRoot` | `react-dom/client` | React 的激活 API | 替代已弃用的 `ReactDOM.hydrate` |

## Demo 简单示例

一个最小可跑的 SSR 服务，展示双端产物如何协作：

```typescript
// server.js（package.json 里需要 "type": "module"，因为用了顶层 await）
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';

const isProd = process.env.NODE_ENV === 'production';
const app = express();
let vite;

if (isProd) {
  app.use(express.static(path.resolve('dist/client'), { index: false }));
} else {
  const { createServer } = await import('vite');
  vite = await createServer({ server: { middlewareMode: 'ssr' }, appType: 'custom' });
  app.use(vite.middlewares);
}

app.use(async (req, res) => {
  // 生产读构建产物，开发读项目根目录的 index.html
  const templatePath = isProd
    ? path.resolve('dist/client/index.html')
    : path.resolve('index.html');
  let template = fs.readFileSync(templatePath, 'utf-8');
  if (!isProd) template = await vite.transformIndexHtml(req.originalUrl, template);

  const { render } = isProd
    ? await import('./dist/server/entry-server.js')
    : await vite.ssrLoadModule('/src/entry-server.ts');

  const { html, state } = await render(req.originalUrl);

  const page = template
    .replace('<!--app-html-->', html)
    .replace(
      '<!--app-state-->',
      `<script>window.__INITIAL_STATE__=${JSON.stringify(state).replace(/</g, '\\u003c')}</script>`,
    );

  res.status(200).set({ 'Content-Type': 'text/html' }).end(page);
});

app.listen(3000);
```

几处细节：静态资源用 `index: false`，避免 `index.html` 被直接返回而绕过渲染；状态注入时转义 `<`，防模板闭合注入；开发分支把 `.ts` 入口交给 `vite.ssrLoadModule`，原生 Node 加载不了 TS 与 `.vue`；模板路径按环境分流，开发环境没有 `dist/client` 目录。

## 项目难点与解决方案

**难点：开发环境正常，生产环境 hydration 报 mismatch。**

最常见原因是构建产物不一致：服务端 bundle 与客户端 bundle 由不同配置构建，编译出的组件渲染逻辑有细微差异（比如 `__DEV__` 分支、`NODE_ENV` 不同）。修法是两端共用同一份 Vite/Rollup 配置，只改 `ssr` 标志。

**难点：动态路由 404，刷新才出现。**

服务端没有把 `req.url` 同步给路由，渲染的永远是首页。检查 `router.push(req.url)` 与 `await router.isReady()` 是否都在 `render` 里。

**难点：注水状态里日期变成字符串。**

`JSON.stringify` 把 `Date` 序列化成 ISO 字符串，反序列化不会自动还原。需要在客户端做 reviver，或者约定所有日期统一用时间戳传输。

**难点：SSR 下第三方库报 `window is not defined`。**

库在模块顶层访问了 `window`。解法是动态 import（只在客户端加载），或者用 `import.meta.client`（Nuxt 3）、`import.meta.env.SSR`（Vite）判断后延迟引入。Nuxt 的 `<ClientOnly>` 组件就是为这类场景准备的。

## 面试考点精讲

### 题目1：SSR 解决了什么问题，又带来了什么代价

**【标准答案】**

> 只解决两件事：SEO 抓不到正文、首屏白屏到内容的一次跳变；代价是服务端 CPU、两套运行环境、两套构建产物和一份要长期维护的水合一致性契约。

① **收益**：单页应用的 HTML 骨架是空的，正文靠 JS 执行后插入，爬虫拿到空壳、用户看到白屏；服务端把「生成 HTML」这一步搬到请求时，浏览器第一次请求就拿到完整结构，两个问题同时缓解。

② **成本结构**：每个请求都要执行一次组件树渲染，CPU 开销远高于返回静态文件；服务端没有 `window`、`document`，所有浏览器 API 都要做环境判断；同一份源码还要产出 `dist/server` 与 `dist/client` 两份产物。

③ **指标边界**：改善的是 FCP，不是 TTI。HTML 到达即可见，但按钮点不动，要等 client bundle 下载执行、hydration 结束，两者之间的空窗期是 SSR 结构上消不掉的。

④ **取舍**：个人化程度高、登录后才有内容的页面，缓存没法共享、服务端成本随 QPS 线性涨，这种场景选 CSR 加骨架屏收益更好；SSR 该给内容型、可缓存、需要被抓取的页面。

**【机制串联】**

请求进 Node → `entry-server.ts` 里 `createSSRApp(App)` 建实例 → `router.push(url)` 与 `await router.isReady()` 定位组件 → `renderToString` 输出字符串 → 替换 `<!--app-html-->` 等占位符 → 返回完整 HTML → 浏览器绘制首屏 → 下载执行 client bundle → 沿 DOM 树比对上事件。

**【场景延伸】**

- 页面必须登录后才能看。答：SSR 只换来服务器成本，抓取收益为零，这种页面用 CSR 加骨架屏，把 SSR 预算留给落地页。
- 首屏内容几乎不变。答：构建期预渲染成静态 HTML 交给 CDN，比常驻 Node 服务省一个数量级的运维成本，实时性再靠客户端补。

**【追问】**

- SSR 会让接口请求变少吗？答：不会，服务端替客户端多请求了一次，客户端那份靠注水省掉，总量不变，省的是往返和二次渲染。
- 只有 SEO 需求、没有首屏压力怎么办？答：静态预渲染就够，不必上运行时 SSR，两者拿到的 HTML 是一样的，运维成本差一个量级。

**【易错】** 把「首屏变快」说成整体性能提升。它只提前了可见时间，交互时间反而可能被水合的 JS 体积拖长。

### 题目2：`createApp` 和 `createSSRApp` 有什么区别

**【标准答案】**

> 差别只有一处但决定成败：`createSSRApp` 给应用打上水合标记，`mount` 时复用服务端已有 DOM 并只补事件；`createApp` 总是清空容器重新创建。

① **入口分工**：`entry-server.ts` 用 `createSSRApp` 建实例后调 `renderToString`，**不挂载**；`entry-client.ts` 同样用 `createSSRApp` 建实例后 `mount` 到容器，走水合复用路径。

② **机制**：激活时运行时沿 DOM 树与 vnode 逐层比对标签、属性、文本，一致就绑定事件监听与响应式关系，不一致就打印 `Hydration completed but contains mismatches` 并重建该子树。

③ **用错的后果**：服务端渲染出来的 DOM 被整体丢弃重画，SSR 收益归零，而且不抛错，只表现为页面「闪一下」，线上极难归因。

④ **取舍**：两端共用一份组件代码意味着插件、全局配置也必须两端一致，依赖 `window` 的指令或库只能在客户端注册，这份约束是水合能成立的前提，省不掉。

**【机制串联】**

`entry-server.ts` 里 `createSSRApp(App)` → `renderToString(app)` 出 HTML 字符串 → 塞进模板返回 → 浏览器先显示 → `entry-client.ts` 建实例 `mount('#app')` → 读到水合标记走复用分支 → 逐节点核对后绑定事件。

**【场景延伸】**

- 客户端入口误用 `createApp`、服务端用 `createSSRApp`。答：不报错、也没有失配警告，但服务端渲染好的 DOM 被整体丢弃重画，用户看到首屏闪一下，SSR 收益归零。
- 想确认线上真的走了水合。答：对比两端 `console.log(Vue.version)` 与构建时间戳，再用 Performance 面板看首屏后有没有一次整页重绘。

**【追问】**

- 为什么不干脆让 `createApp` 自动判断要不要水合？答：容器里可能本来就有旧内容，自动探测不可靠，显式 API 让开发者自己声明意图，代价是要记两条路径。
- 水合失败会白屏吗？答：不会白屏，客户端会重建，用户看到的是内容闪一下再变，所以这类问题在测试用例里常常漏掉。

**【易错】** 说「两个 API 只是名字不同」。服务端用错确实没感觉，错在客户端 `mount` 那一步，答不出这个时间差就等于没答。

### 题目3：Hydration mismatch 的典型成因有哪些

**【标准答案】**

> 成因归三类：两端渲染结果不同（时间戳、随机数、`localStorage`）、环境判断写在渲染路径上、HTML 结构被浏览器解析规则修正。

① **结果不同**：`<div>{{ Date.now() }}</div>` 服务端与客户端各算一次必然不等；读 `localStorage` 同理，服务端拿到的是 `undefined`、客户端拿到真值。

② **环境分支**：模板里写 `v-if="isBrowser"`，服务端 `isBrowser` 为 `false`、客户端为 `true`，首帧结构直接不一样，这类错误在本地开发环境经常看不出来。

③ **结构被修正**：`<p>` 里嵌 `<div>`、表格里放非法子元素，服务端输出的字符串浏览器解析时会自动闭合或挪位，DOM 与 vnode 对不上，表格和自定义组件包裹时高频出现。

④ **取舍**：修法统一是「让首帧不依赖运行时环境」，随机与时间放 `onMounted` 里赋值、或用 `<ClientOnly>` 包住整个子树；代价是这些内容首屏不可见，SEO 上也抓不到，能用固定值就别整块甩给客户端。

**【机制串联】**

服务端渲染出字符串 → 浏览器解析成 DOM（可能被修正）→ 客户端执行同构代码生成 vnode → `mount` 进入比对 → 标签、属性、文本、层级逐项核对 → 任一项不等即判失配 → 丢弃该子树重建并告警。

**【场景延伸】**

- 开发环境干净、生产环境报 mismatch。答：优先查两端 bundle 是否由同一份配置构建，`NODE_ENV`、`__DEV__` 分支不同会让同一个组件编译出不同渲染逻辑。
- 第三方库在模块顶层访问 `window`。答：动态 `import()` 只在客户端加载，或用 `import.meta.client`、`import.meta.env.SSR` 判断后延迟引入；最常见的来源是模块顶层求值。

**【追问】**

- mismatch 之后 Vue 怎么处理？答：丢弃服务端 DOM 重新渲染该子树，页面结构会变但功能通常正常，代价是白做一次渲染加一次重排。
- 生产环境为什么看不到警告？答：比对提示只在开发构建里输出，生产为省体积关掉了，所以这类问题必须在开发与预发环境拦下来。

**【易错】** 只答「服务端和客户端不一样」。要说出三类具体来源和「浏览器会修正 HTML 结构」这一条，后者是区分跑过 demo 和上过线的分水岭。

### 题目4：为什么需要数据注水

**【标准答案】**

> 服务端为了渲染已经拉过一次数据，客户端不复用就会在激活后再请求一遍，首屏出现二次跳变；注水就是把这份状态序列化下去直接初始化 store。

① **避免两倍请求**：服务端渲染时数据已经拿到，客户端如果重新拉，等于同一份数据请求两次，还多了一次 loading 态到真内容的闪变。

② **保证首帧一致**：客户端首帧必须用与服务端完全相同的数据初始化，否则第一次 patch 就是失配，水合白做，这也是注水存在的第二个理由。

③ **传输方式**：服务端把状态拼成 `<script>window.__INITIAL_STATE__=...</script>` 替换 `<!--app-state-->` 占位符，客户端启动时读这个全局变量传给 `createStore`。

④ **取舍**：注水把状态塞进 HTML，体积直接加到首屏传输上，超过几十 KB 就会把 SSR 的收益吃回去，所以只注首屏必需的字段；另外必须转义 `<` 为 `\u003c`，否则数据里的 `</script>` 能闭合标签形成 XSS。

**【机制串联】**

服务端 `fetchUser()` 取数 → `JSON.stringify(state)` 时把 `<` 转义成 `\u003c` → 替换 `<!--app-state-->` → HTML 下发 → 客户端读 `window.__INITIAL_STATE__` → `createStore(initialState)` 建初始状态 → 首帧渲染与服务端一致 → 水合无失配。

**【场景延伸】**

- 状态里有 `Date`、`undefined`、循环引用。答：`Date` 会变 ISO 字符串、`undefined` 直接丢键、循环引用抛错，客户端要做 reviver 还原或统一用时间戳传输。
- 注水状态与客户端后来请求到的数据不一致。答：以客户端最新请求为准，但首帧必须用注水值，否则水合失配，更新放在激活之后。

**【追问】**

- 为什么不用 `data-*` 属性传状态？答：属性只能存字符串且要做 HTML 转义，反序列化和体积都不划算，脚本里的全局变量最直接。
- 注水能不能去掉、让客户端自己拉？答：能跑但会多一次请求并丢掉首帧一致性，等于用 SSR 的成本换 CSR 的体验。

**【易错】** 只说「避免重复请求」，漏掉「保证首帧一致」这一条。后者才是注水与水合绑定在一起的原因。

## 验证与边界

- mismatch 的判定以开发环境的控制台警告为准，生产构建会关掉比对提示，因此这类问题必须在开发与预发环境验证。
- 双端产物是否一致的验证方式：对比两端 `console.log(Vue.version)` 与构建时间戳，版本不一致是常见根因。
- 注水状态的大小直接影响 HTML 体积，状态超过几十 KB 时首屏传输成本会抵消 SSR 的收益，需要做裁剪。
- 文中 API 名称随 Vue 版本演进，3.x 的渲染入口是 `vue/server-renderer`，升级时以官方文档为准。

## 参考文档

**标准 API**

- Vue 服务端渲染指南：https://cn.vuejs.org/guide/scaling-up/ssr.html
- `vue/server-renderer`：https://cn.vuejs.org/api/ssr.html
- Vue Router SSR：https://router.vuejs.org/zh/guide/advanced/ssr.html
- Nuxt 数据获取：https://nuxt.com/docs/getting-started/data-fetching

**第三方库**

- `express`：https://www.npmjs.com/package/express
- `nuxt`：https://www.npmjs.com/package/nuxt

**验证工具链**

- Lighthouse（首屏与 SEO 指标）：https://developer.chrome.com/docs/lighthouse/overview

## 总结

同构项目的复杂度不在「渲染 HTML」这一步，而在「两端保持一致」这件事上。构建两份产物、注水一份状态、激活一棵 DOM 树，三个环节任一处不一致，表现都是「页面闪一下」或者「按钮点不动」。

判断一个 SSR 项目是否健康，看两件事：开发环境有没有 mismatch 警告，以及服务端 bundle 与客户端 bundle 的依赖版本是否严格一致。
