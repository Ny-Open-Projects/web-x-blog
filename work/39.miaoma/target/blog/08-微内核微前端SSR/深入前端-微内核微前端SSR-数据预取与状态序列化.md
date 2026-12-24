# 深入前端: 微内核微前端SSR-数据预取与状态序列化

## 纲要

- 问题背景：服务端渲染为什么必须把数据留在服务端
- 数据预取的三条路径：模板替换、组件级预取、路由级等待
- 请求级上下文：ctx 与每请求新实例
- 序列化的契约：从状态对象到 HTML 里的脚本
- XSS 边界：为什么裸 JSON.stringify 不够
- 激活时的状态复用：跳过二次请求
- 双端数据一致性：预取失败与降级
- 缓存与数据新鲜度的取舍
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 问题背景：服务端渲染为什么必须把数据留在服务端

服务端渲染和纯客户端应用最实质的差别不在 HTML 从哪来，而在数据请求发生在哪一端。客户端应用里，浏览器发请求拿 JSON，再把 JSON 渲染成 DOM。同构项目里，服务端直接完成数据请求，把结果渲染进 HTML，浏览器拿到的是已经有内容的页面。这种做法的两个核心收益是速度与数据安全。

速度收益来自网络位置。服务端可以直接操作数据库，或者在微服务架构里通过内网请求其他服务，链路短、延迟低；浏览器要跨公网访问接口，还要等待 DNS、TLS 与协商。数据安全的收益更关键：接口的鉴权凭据、内部字段、限流策略都留在服务端，浏览器只拿到渲染后的结果，攻击面显著缩小。以飞书文档这类协作工具为例，客户端状态与请求对用户完全可见，这正是服务端取数要规避的场景。

但数据留在服务端带来一个新问题：客户端激活时如果什么都不知道，它会重新发一遍请求。用户看到的首屏内容来自服务端，激活后数据又被客户端覆盖一次，既是浪费也可能造成闪烁。所以服务端取到的结果必须传给客户端，并在激活时被复用。这条链路就是数据预取与状态序列化要解决的问题。

## 数据预取的三条路径：模板替换、组件级预取、路由级等待

服务端取数从简单到完整有三种方式，它们的演进顺序很能说明问题。

第一条路径是模板替换。服务端拿到数据后，用字符串替换把结果塞进 HTML 模板，再返回给浏览器。这是最直观的做法，适合演示原理：

```js
const data = await fetchSomething()
const html = template.replace('{{name}}', data.name)
res.send(html)
```

它的局限也很明显：数据与模板的映射靠手工维护，组件层级一深就难以为继；数据只出现在 HTML 文本里，客户端 store 并不知道这些值，激活后仍会重新请求。

第二条路径是组件级预取。Vue 提供 `onServerPrefetch` 钩子，只在服务端渲染期间调用，组件可以在里面 await 数据，渲染会等待它完成。数据取到后写入组件自己的 store，随后随状态一起注水给客户端。这种方式把数据与组件的依赖关系放回组件内部，维护成本最低。

第三条路径是路由级等待。服务入口接到请求后先 push URL 到路由，等待 `router.isReady()` 完成，再渲染。这一步保证异步路由组件已经解析，否则组件内的预取根本没机会执行。很多「服务端首屏空白」的问题，根因就是漏了这次等待。

三条路径不是互斥的：路由级等待是前置条件，组件级预取是主要手段，模板替换是最终把结果写进 HTML 的动作。

```mermaid
sequenceDiagram
    participant B as 浏览器
    participant S as 服务入口
    participant R as 路由
    participant C as 组件 store
    B->>S: 请求 /detail/1
    S->>R: push(url)
    R-->>S: isReady 完成
    S->>C: renderToString 触发 onServerPrefetch
    C->>C: await 接口数据并写入 store
    C-->>S: HTML 字符串与 store 状态
    S->>B: HTML + 序列化状态
    B->>B: 激活时读取状态，跳过二次请求
```

## 请求级上下文：ctx 与每请求新实例

手写 SSR 通常在 render 函数内部创建一个 ctx 对象，用来承载当前请求需要挂载的数据。这个对象是请求级的作用域，和组件里的 store 一样，必须每次请求重新创建。

```js
export async function render(url) {
  const { app, router, pinia } = createApp()
  const ctx = {}
  router.push(url)
  await router.isReady()
  const html = await renderToString(app, ctx)
  return { html, state: pinia.state.value, ctx }
}
```

ctx 的两个典型用途：一是作为 `renderToString` 的第二个参数传入，供深层组件通过 useSSRContext 读取并写入元信息；二是作为本次请求的数据容器，把标题、预加载链接、接口结果汇总后交给模板。把它做成模块级单例会导致并发请求之间互相覆盖，用户 A 的页面标题出现在用户 B 的响应里，这类问题在压测下才容易暴露。

每请求新实例是一条贯穿同构项目的约束。app、router、pinia、ctx 四者都携带请求相关的状态，任何一个被复用都可能造成数据串号。做法是把创建逻辑收进工厂函数，服务入口每次调用工厂拿到全新的一套。

## 序列化的契约：从状态对象到 HTML 里的脚本

服务端状态要传给客户端，载体是 HTML 里的一段脚本。常见做法是把状态挂到 window 上，客户端启动时读取：

```js
// 服务端拼接
const stateJson = JSON.stringify(pinia.state.value)
const finalHtml = html.replace(
  '</body>',
  `<script>window.__INITIAL_STATE__ = ${stateJson}</script></body>`
)
```

```js
// 客户端读取
if (window.__INITIAL_STATE__) {
  pinia.state.value = window.__INITIAL_STATE__
}
```

这段契约有四个要在团队内约定清楚的点。第一，注入的变量名是全局的，命名要避免与其他脚本冲突，通常用双下划线包起来的形式。第二，注入位置要在客户端脚本之前，否则客户端启动时读不到值。第三，序列化后的数据必须是可 JSON 表达的，Date 会变成字符串，Map 与 Set 会变成空对象，undefined 字段会丢失，这些要在写入 store 前就处理好。第四，状态体积直接影响 HTML 大小，只注入激活所必需的部分，不要把整张数据表都塞进去。

Pinia 的 state 可以直接取 `.value` 做序列化，客户端再把它指定回去。这个写法依赖 Pinia 的 store 结构是可序列化的普通对象，如果 store 里放了函数或类实例，序列化会静默丢失它们。

## XSS 边界：为什么裸 JSON.stringify 不够

把 JSON 直接写进 script 标签有一个经典漏洞：如果数据里包含字符串 `</script>`，浏览器会提前结束脚本标签，后面的内容被当作 HTML 解析。攻击者只要在昵称或评论里构造这段文本，就能注入任意脚本。

```js
// 危险：数据里出现 </script> 会闭合标签
const bad = `<script>window.__INITIAL_STATE__ = ${JSON.stringify(state)}</script>`

// 安全做法：转义尖括号等字符
const escaped = JSON.stringify(state)
  .replace(/</g, '\\u003c')
  .replace(/>/g, '\\u003e')
  .replace(/\u2028/g, '\\u2028')
  .replace(/\u2029/g, '\\u2029')
const safe = `<script>window.__INITIAL_STATE__ = ${escaped}</script>`
```

转义之后，`</script>` 在实际输出里变成 `\u003c/script>`（单反斜杠，代码块里写 `'\\u003c'` 是 JS 源码里的转义写法，生成到字符串里只剩下一个反斜杠），浏览器不会把它当成标签结束，但 JSON 解析后仍是原来的字符串。行分隔符 U+2028 与 U+2029 在旧版 JavaScript 里是行终止符，出现在字符串字面量中会破坏语法，也要一并转义。

更稳妥的方案是用专门做安全序列化的库，它们除了转义尖括号，还能处理循环引用、bigint、正则等特殊类型。选库还是手写取决于状态复杂度：简单对象手写转义足够，含复杂类型就用成熟库。

还要注意的是，服务端取数过程中的接口数据本身就该做输入校验。序列化转义解决的是注入到 HTML 的这一跳，不能替代对业务数据的校验与清洗。

## 激活时的状态复用：跳过二次请求

注水的目的不是让客户端「看到」数据，而是让客户端「复用」数据。复用要在两个层面成立。

第一个层面是 store。客户端启动时把注入的状态写回 pinia，组件在 setup 里读到的就是服务端取到的值。这样渲染出来的结构与服务端一致，不会触发 mismatch。

第二个层面是请求本身。组件里的取数逻辑要能判断当前是否已有数据，有就跳过请求。一个常见写法是在 store 的 action 里加闸门：

```js
export const useDetailStore = defineStore('detail', {
  state: () => ({ detail: null }),
  actions: {
    async fetchDetail(id) {
      if (this.detail && this.detail.id === id) return
      const res = await api.getDetail(id)
      this.detail = res.data
    },
  },
})
```

闸门判断要带上标识，不能只判断数据是否存在。用户从详情页跳到另一个详情页时数据存在但 id 不同，必须重新请求。这个细节在客户端应用里不明显，在同构项目里因为首屏数据来自服务端，闸门写错会直接导致页面展示错误内容。

```mermaid
flowchart TD
    A[客户端启动] --> B[读取 __INITIAL_STATE__]
    B --> C[写回 store]
    C --> D{组件调用 fetchDetail}
    D -->|id 匹配已有数据| E[跳过请求，直接渲染]
    D -->|id 不同或无数据| F[发请求并写入 store]
    E --> G[结构与服务端一致，无 mismatch]
    F --> G
```

## 双端数据一致性：预取失败与降级

服务端取数失败是必须设计的场景，它和客户端失败的处理完全不同。客户端请求失败可以显示错误态，用户刷新即可；服务端取数失败如果不处理，整个页面会返回 500 或空白，SEO 与首屏收益全部丧失。

降级策略分三层。第一层是接口超时控制，给服务端请求设置比客户端更短的超时，避免一个慢接口拖住整个响应。第二层是失败兜底，预取失败时保留组件默认状态，让 HTML 仍能渲染出骨架或缓存内容，客户端激活后再重试。第三层是错误上报，把失败的接口、URL 与耗时记入日志，便于定位。

```js
export async function prefetchSafe(fn, fallback) {
  try {
    return await Promise.race([
      fn(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 1500)),
    ])
  } catch (err) {
    reportError(err)
    return fallback
  }
}
```

采用兜底意味着服务端与客户端可能拿到不同的数据，这会不会触发 mismatch？关键看渲染结构是否一致。如果兜底值与服务端失败时写入 store 的值相同，两端结构就一致；如果客户端重试成功后替换了内容，这个替换发生在挂载后的更新周期，不属于水合阶段，不会报 mismatch。

## 缓存与数据新鲜度的取舍

服务端取数为缓存提供了空间，也带来了新鲜度问题。页面级缓存把整段 HTML 缓存起来，命中时直接返回，渲染开销降为零，但数据可能已经过期。组件级缓存只缓存不变的部分，粒度更细，实现成本更高。

选择缓存策略要看数据性质。商品详情、文章内容这类变化频率低的页面适合页面级缓存，配合较短的过期时间；用户相关的个人信息、库存、价格这类实时性要求高的数据不该缓存，或者只缓存骨架。

服务端渲染的性能优化围绕减少首屏时间与缓存策略展开。这两者的平衡点在于：缓存越激进首屏越快，数据越可能旧。一个实用做法是把缓存键带上影响内容的维度，比如语言、地区、登录态分层，避免把不同用户的内容混在同一份缓存里。

## API 速览

| API / 配置 | 所属 | 作用 | 关键点 |
|---|---|---|---|
| `onServerPrefetch` | Vue | 服务端渲染期预取数据 | 仅服务端调用，可 await |
| `useSSRContext` | Vue | 读取请求级上下文 | 与 renderToString 的 ctx 同源 |
| `renderToString` | vue/server-renderer | 渲染 HTML 并传 ctx | 第二个参数即上下文对象 |
| `router.isReady` | vue-router | 等待路由解析完成 | 预取前必须等待 |
| `pinia.state.value` | Pinia | 读写 store 状态树 | 注入前确认可序列化 |
| `defineStore` | Pinia | 定义 store 与 action | 取数 action 内加复用闸门 |
| `JSON.stringify` | JavaScript | 状态序列化 | 需转义尖括号与行分隔符 |
| `__INITIAL_STATE__` | 约定变量 | 承载注入状态 | 注入位置须早于客户端脚本 |

## Demo 简单示例

下面是一段最小闭环，覆盖服务端预取、安全序列化、客户端复用与带闸门的 action。

```js
// src/stores/detail.js
import { defineStore } from 'pinia'

export const useDetailStore = defineStore('detail', {
  state: () => ({ detail: null }),
  actions: {
    async fetchDetail(id) {
      if (this.detail && this.detail.id === id) return
      const res = await fetch(`/api/detail/${id}`).then((r) => r.json())
      this.detail = res.data
    },
  },
})
```

```js
// src/views/Detail.vue
import { onServerPrefetch } from 'vue'
import { useDetailStore } from '../stores/detail'
import { useRoute } from 'vue-router'

const route = useRoute()
const store = useDetailStore()
onServerPrefetch(() => store.fetchDetail(route.params.id))
```

```js
// src/entry-server.js
import { renderToString } from 'vue/server-renderer'
import { createApp } from './main'

export async function render(url) {
  const { app, router, pinia } = createApp()
  router.push(url)
  await router.isReady()
  const ctx = {}
  const html = await renderToString(app, ctx)
  const state = JSON.stringify(pinia.state.value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
  return { html, state }
}
```

```js
// src/entry-client.js
import { createApp } from './main'

const { app, router, pinia } = createApp()
if (window.__INITIAL_STATE__) {
  pinia.state.value = window.__INITIAL_STATE__
}
router.isReady().then(() => app.mount('#app'))
```

运行后首次访问详情页，内容由服务端预取并注入状态；客户端激活时 store 闸门命中，不再发同样的请求。查看网络面板，首屏只有 HTML 与客户端脚本，没有重复的接口调用。

## 项目难点与解决方案

**难点一：首屏内容正确，但激活后闪烁一次。** 原因是客户端没有复用服务端数据，store 从空状态开始，组件挂载后重新请求并覆盖内容。解法是注入状态并在激活前写回 store，同时在取数 action 里加 id 匹配的复用闸门。代价是要在服务端保证注入的数据可序列化，复杂类型要提前规整成普通对象。

**难点二：数据里含用户输入，注入后出现脚本执行。** 原因是裸 JSON.stringify 的输出直接写进 script 标签，用户构造的结束标签提前闭合了脚本。解法是对尖括号与行分隔符做转义，复杂场景改用安全序列化库。这一步不能省，服务端渲染把用户数据写进 HTML 的动作等价于一次潜在的注入点。

**难点三：服务端接口偶发超时导致整页不可用。** 原因是预取没有超时与兜底，一个慢接口拖住整个渲染。解法是给预取包一层超时控制和失败兜底，失败时保留默认状态让 HTML 仍能产出，客户端激活后再重试。代价是极端情况下首屏展示的是兜底内容，需要设计好占位与提示。

## 面试考点精讲

### 题目1：服务端渲染的数据为什么要传给客户端？怎么传才不会被重复请求？

**【标准答案】**
> 服务端取到的数据只存在于生成 HTML 的那次渲染里，客户端激活时若不复用就会重新请求；正确做法是序列化注入全局变量，激活前写回 store，并在取数 action 里加复用闸门。

① **传数据的必要性**：服务端渲染在 Node 进程里完成接口请求，结果渲染进 HTML 字符串，浏览器拿到的是内容而非数据本身。客户端激活时组件重新执行 setup，如果 store 是空的，就会再次请求同一接口。服务端取数在速度与数据安全上的收益，会被重复请求抵消掉，还多一次公网往返。

② **传递方式**：把状态序列化后写进 HTML 里的脚本，挂到 window 上的约定变量，例如 `window.__INITIAL_STATE__`。注入位置必须在客户端脚本之前，客户端启动时读取并把值写回 pinia 的 `state.value`。这样组件第一次读到的就是服务端的数据，渲染结构与服务端一致。

③ **复用闸门**：光是写回 store 还不够，取数 action 里要判断当前数据是否可复用。判断条件要带上标识，比如已有 detail 的 id 与当前路由 id 一致才跳过请求。只判断数据是否存在，会在详情页之间跳转时展示错误内容。

④ **取舍**：注入状态会增加 HTML 体积，所以只注入激活必需的部分；复用闸门增加了判断逻辑，但省掉一次请求和一次闪烁。放弃「客户端永远自己取数」的简单模型，换来首屏零重复请求与结构一致。

**【机制串联】**
服务端 onServerPrefetch 写入 store → renderToString 产出 HTML → 状态序列化注入 → 客户端读取写回 store → action 闸门命中跳过请求。

**【场景延伸】**
- 如果页面有三个独立接口的数据都要预取。答：统一写进同一个 store 状态树一次性注入，不要分多个全局变量，避免注入顺序问题。
- 如果数据是用户强相关的实时价格。答：服务端只预取骨架与静态字段，实时字段留给客户端在挂载后更新，避免缓存与新鲜度冲突。

**【追问】**
- 注入位置放在客户端脚本后面会怎样？答：客户端启动时读不到状态，store 为空，仍会重复请求。
- 复用闸门为什么要带 id 判断？答：因为同路由不同参数时数据已存在但内容不同，不带 id 会展示错误数据。

**【易错】** 只把状态注入 window 但没有在激活前写回 store，组件仍从空状态开始请求，注水形同虚设。

### 题目2：为什么服务端取数后直接 JSON.stringify 注入 HTML 有 XSS 风险？怎么处理？

**【标准答案】**
> 因为数据里若含结束脚本标签，浏览器会提前闭合 script 把后续内容当 HTML 解析，形成注入点；处理方式是转义尖括号与行分隔符，或改用安全序列化库。

① **漏洞成因**：服务端把 `JSON.stringify(state)` 直接拼进 `<script>` 标签。如果某个字段值是构造过的字符串，里面含有结束脚本标签，浏览器解析到那里就认为脚本结束，后面的内容被当作 HTML 执行。用户输入出现在昵称、评论、标题这些字段里时，这个条件很容易被构造出来。

② **转义做法**：把序列化结果里的尖括号替换成 Unicode 转义序列，左尖括号变成 `\u003c`，右尖括号变成 `\u003e`，同时处理行分隔符 U+2028 与 U+2029。转义后浏览器不会识别到标签结束，但 JSON 解析时仍还原成原始字符串，显示不受影响。

③ **复杂类型处理**：JSON 表达不了 Date、Map、Set、bigint 与循环引用，序列化时会变成字符串、空对象或直接抛错。含这些类型时要用专门做安全序列化的库，它们同时解决转义与类型还原。选择依据是状态复杂度：纯普通对象手写转义够用，复杂结构用库。

④ **边界与取舍**：序列化转义只覆盖注入 HTML 这一跳，不能替代接口数据的输入校验。放弃裸拼装的便利，增加一次转义处理，换来的是堵住服务端渲染特有的注入面；这一步属于必须做的安全基线，不是可选优化。

**【机制串联】**
服务端数据含用户输入 → JSON.stringify 产出含尖括号字符串 → 转义尖括号为 Unicode → 写入 script 标签 → 浏览器不提前闭合，客户端解析还原原值。

**【场景延伸】**
- 如果状态里要放一段富文本 HTML。答：不要直接注入原始 HTML 字符串，先做白名单清洗再转义，或只注入纯文本由客户端渲染。
- 如果使用框架提供的序列化工具。答：确认它默认转义尖括号，并核对是否支持项目里的特殊类型，再决定是否额外处理。

**【追问】**
- 为什么转义后显示内容不会变？答：因为 Unicode 转义序列在 JSON 解析时还原成原字符，只是 HTML 解析阶段不再把它识别成标签。
- 行分隔符 U+2028 为什么要处理？答：它在旧版 JavaScript 里是行终止符，出现在字符串字面量中会破坏语法。

**【易错】** 认为 JSON.stringify 天生安全就不做转义，结果用户输入里的结束标签闭合了脚本，形成可执行的注入点。

### 题目3：onServerPrefetch 和 router.isReady 在预取链路里各起什么作用？漏了会怎样？

**【标准答案】**
> router.isReady 保证异步路由组件已解析，onServerPrefetch 在组件级执行服务端取数；前者是后者的前置条件，漏掉等待会导致首屏空白或数据没被预取。

① **router.isReady 的作用**：服务入口接到请求后 push URL 到路由实例，此时如果路由组件是动态 import 的异步组件，解析还没完成。等待 isReady 完成后再渲染，才能确保目标组件已经就位。手写 SSR 的入口也是先 push 再等加载完成，然后才创建上下文与渲染。

② **onServerPrefetch 的作用**：它是 Vue 提供的服务端专用钩子，只在服务端渲染期间调用，组件可以在里面 await 数据并写入 store。渲染会等待钩子完成，因此产出的 HTML 包含真实数据。客户端激活时不会重复执行这个钩子，数据通过注水带过来。

③ **漏掉等待的后果**：如果在 isReady 之前就调用 renderToString，异步路由组件尚未解析，渲染出的可能是空内容或占位，首屏优势丧失；组件级的 onServerPrefetch 也没有机会执行，状态里没有数据可注入。表现就是首屏内容缺失，客户端激活后才补上。

④ **失败降级**：预取还要设计超时与兜底。慢接口会拖住整个响应，要给服务端请求设更短的超时，失败时保留默认状态让 HTML 仍能产出，客户端激活后再重试。放弃「等所有接口都成功才返回」的完美主义，换来首屏可用性。

**【机制串联】**
请求到达 → push URL → await router.isReady → renderToString 触发 onServerPrefetch → 数据写入 store → 渲染出带内容的 HTML。

**【场景延伸】**
- 如果路由组件是静态引入、没有异步加载。答：isReady 仍应等待，因为路由匹配和可访问性判断还在其中完成，只是等待时间极短。
- 如果某个接口的失败不该影响首屏。答：用超时加兜底包装该预取，失败时渲染占位，客户端挂载后再单独重试。

**【追问】**
- onServerPrefetch 在客户端会执行吗？答：不会，它只在服务端渲染期调用，客户端靠注水数据复用结果。
- 为什么预取要设比客户端更短的超时？答：因为服务端请求阻塞整个响应，慢接口会直接拖垮首屏返回时间。

**【易错】** 把数据请求写在 setup 顶层而不放进 onServerPrefetch，结果服务端与客户端各发一次请求，注水数据也没有被使用。

## 参考文档

| 主题 | 文档 | 链接 |
|---|---|---|
| 服务端数据预取 | Vue SSR 官方指南 | https://cn.vuejs.org/guide/scaling-up/ssr.html#data-fetching |
| onServerPrefetch API | Vue 组合式 API | https://cn.vuejs.org/api/composition-api-lifecycle.html#onserverprefetch |
| Pinia 与 SSR | Pinia 官方指南 | https://pinia.vuejs.org/ssr/ |
| Router 导航就绪 | Vue Router API | https://router.vuejs.org/zh/api/interfaces/Router.html |
| XSS 防护 | OWASP 跨站脚本说明 | https://owasp.org/www-community/attacks/xss/ |
| devalue 安全序列化 | npm 包文档 | https://www.npmjs.com/package/devalue |
| Vite SSR 指南 | Vite 服务端渲染 | https://vitejs.dev/guide/ssr.html |

## 总结

服务端取数的价值在速度与数据安全，但只有把结果正确交给客户端，这份价值才完整。链路上的每一环都有明确职责：路由级等待保证组件就位，onServerPrefetch 在组件内完成取数，ctx 承载请求级数据，序列化把状态写进 HTML，客户端激活前写回 store，取数闸门跳过重复请求。

安全是这条链路的硬约束。裸 JSON.stringify 拼进脚本标签会给用户输入留下注入口，必须转义尖括号与行分隔符，复杂状态交给安全序列化库。工程上还要为预取失败准备超时与兜底，避免一个慢接口拖垮整个首屏。

判断这条链路做对了没有，看三个现象就够：首屏内容是否来自服务端、网络面板里有没有重复的接口调用、数据里构造结束标签时页面是否安全。三项都成立，预取与序列化才算真正闭环。
