# 深入前端: 微内核微前端SSR-流式渲染与Suspense边界

## 纲要

- 问题背景：字符串渲染的阻塞点在哪里
- 流式 SSR 的核心思路：分块输出而非整体返回
- 服务端 API：renderToNodeStream 与 renderToWebStream
- Suspense 边界：把异步依赖切成可消费的片段
- 客户端衔接：分块到达与激活时机
- 首字时间与完整时间的取舍
- 降级与兼容：什么时候不该用流式
- 观测指标与回归方法
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 问题背景：字符串渲染的阻塞点在哪里

普通的 `renderToString` 是一次性交付：服务端等整棵树渲染完成，拿到一个完整 HTML 字符串，再写回响应。这个模型简单可靠，但把首字节时间绑在了最慢的那块数据上。页面里只要有一个区域要等接口，整个响应都要等它返回。用户看到的是长时间空白，而不是「先看到框架、再慢慢填充」。

除了 `renderToString`，Vue 的服务端渲染模块还导出 `renderToNodeStream` 与 `renderToWebStream`，两者都属于流式 SSR 方案，这是流式渲染的入口。下文机制以 Vue 服务端渲染模块的公开语义为准，重点落在流式与 Suspense 边界如何配合。

流式渲染要解决的问题可以拆成两句：让已经渲染好的部分尽早发出去，让还没好的部分用占位顶住、稍后替换为真实内容。前者靠分块输出，后者靠 Suspense 边界。这两件事必须配合，单独做其中一件都拿不到完整收益。

## 流式 SSR 的核心思路：分块输出而非整体返回

字符串渲染把渲染结果当成一个整体，流式渲染把结果当成一个可读流。服务端一边渲染一边往响应里写，浏览器一边接收一边解析和绘制。已经到达的 HTML 片段可以先展示，不必等整棵树完成。

两者的差别用一张表看清：

| 维度 | renderToString | 流式渲染 |
|---|---|---|
| 交付方式 | 一次性返回完整字符串 | 分块写入响应流 |
| 首字节时间 | 等于整树渲染时间 | 等于第一块渲染时间 |
| 慢数据影响 | 阻塞整个响应 | 只阻塞对应区域 |
| 客户端激活 | 完整 HTML 到达后开始 | 需配合分块激活 |
| 实现复杂度 | 低 | 中到高，需处理边界与顺序 |

分块输出的前提是 HTML 结构可以被拆成多个有意义的部分。如果整棵树里没有任何异步等待点，流式的收益接近零，因为所有内容在第一块就渲染完了。流式真正发挥作用的场景是页面存在多个独立的数据源，且它们的返回时间差异明显。

浏览器对流式 HTML 的支持是天然的。HTTP 响应体分块到达时，浏览器可以增量解析并构建 DOM，不需要等响应结束。这意味着服务端只要持续写片段，用户就能更早看到内容。

```mermaid
sequenceDiagram
    participant B as 浏览器
    participant S as 服务端
    participant D1 as 快接口
    participant D2 as 慢接口
    B->>S: 请求页面
    S->>B: 第一块：页面框架与骨架
    S->>D1: 请求快数据
    S->>D2: 请求慢数据
    D1-->>S: 返回
    S->>B: 第二块：真实列表内容
    B->>B: 逐步展示已到达内容
    D2-->>S: 返回
    S->>B: 第三块：慢区域内容
    S->>B: 结束响应
```

## 服务端 API：renderToNodeStream 与 renderToWebStream

Vue 的服务端渲染模块提供多个渲染函数，面向流式的两个是 `renderToNodeStream` 与 `renderToWebStream`。它们的差别在目标运行时。

`renderToNodeStream` 返回 Node.js 风格的可读流，适合在传统 Node 服务里直接 pipe 到响应对象。Express 的 `res` 本身是可写流，可以把渲染流直接接上去：

```js
import { createSSRApp } from 'vue'
import { renderToNodeStream } from 'vue/server-renderer'

// 用 app.use 兜住所有路径：Express 5 起裸 '*' 不再是合法路径（path-to-regexp v8 会直接抛错）
app.use((req, res) => {
  const { app } = createApp()
  res.write('<!doctype html><html><body><div id="app">')
  const stream = renderToNodeStream(app)
  stream.pipe(res, { end: false })
  stream.on('end', () => res.end('</div></body></html>'))
})
```

`renderToWebStream` 面向 Web Streams 标准，适合在边缘运行时、Serverless 平台或基于 fetch 响应的环境里使用。这类环境没有 Node 的 stream 模块，但提供标准的 ReadableStream，可以把渲染结果直接作为 Response 的 body：

```js
import { renderToWebStream } from 'vue/server-renderer'

export async function handleRequest() {
  const { app } = createApp()
  const stream = await renderToWebStream(app)
  return new Response(stream, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}
```

选型看部署环境：Node 长驻服务用 Node 流，边缘与 Serverless 用 Web 流。两者语义一致，都是把渲染结果拆成可消费的片段，区别只在流的接口形态。

需要注意一个现实约束：流式响应一旦开始写入，HTTP 状态码就不能再改。如果渲染中途出错，不能回头返回 500。错误处理必须在写入第一块之前完成预判，或者准备客户端可识别的错误标记让前端兜底。这是流式相比字符串渲染付出的代价。

## Suspense 边界：把异步依赖切成可消费的片段

Suspense 是流式渲染的关键配合者。它用 `fallback` 插槽定义占位内容，把异步依赖包在默认插槽里。服务端渲染遇到 Suspense 时，先输出 fallback 内容，异步依赖完成后再输出一段脚本，用真实内容替换占位。

```vue
<template>
  <Suspense>
    <template #default>
      <AsyncCommentList />
    </template>
    <template #fallback>
      <div class="comment-skeleton">评论加载中</div>
    </template>
  </Suspense>
</template>
```

这段模板在流式渲染下的产出顺序是：先到浏览器的 HTML 里有骨架节点，用户立刻看到页面结构；评论数据返回后，服务端输出替换片段，浏览器把它插入对应位置。慢数据不再阻塞整个页面，只影响它自己的区域。

边界的粒度决定收益。把整个页面包进一个 Suspense，等价于所有数据都等齐才替换，退化成字符串渲染的等待模型。正确做法是按数据独立性划分边界：导航、列表、侧边推荐、评论区各自一个边界，快数据早替换，慢数据晚替换，互不阻塞。

异步组件的职责也要分清。Suspense 处理的是「这块内容还没准备好」，异步组件处理的是「这块代码还没下载」。两者可以叠加：一个异步组件内部再等数据，形成代码与数据的两级等待。流式渲染让这两级等待都变成可渐进展示的过程。

还有一个必须注意的行为：Suspense 的默认模式在切换内容时会等待新内容就绪，除非指定 `timeout` 为 0 让它立即显示 fallback。首屏服务端渲染场景下，等待意味着慢数据期间一直显示旧内容或空内容；是否立即回退到骨架，要按业务对「看到新内容」与「看到提示」的偏好决定。

## 客户端衔接：分块到达与激活时机

流式渲染最容易出问题的地方是客户端激活。字符串渲染下，客户端等完整 HTML 到达后一次性挂载，结构简单。流式下 HTML 分块到达，骨架和真实内容先后出现，客户端必须知道何时激活、如何处理后续的替换片段。

Vue 的做法是在数据流里夹带标记脚本。服务端输出真实内容时，同时输出一段小脚本，指示客户端把新内容插入哪个位置。客户端激活逻辑识别这些标记，按序处理。开发者不需要手写插入逻辑，但需要保证服务端与客户端使用同一套组件树，否则标记对应的位置找不到。

激活时机上有一个关键判断：不能在第一块到达时就激活整棵树，因为后面的内容还没写入，此时挂载会把结构固定下来，后续替换片段可能无法正确对应。稳妥的做法是让框架管理这一过程，客户端入口保持标准写法：

```js
import { createApp } from './main'

const { app, router } = createApp()
router.isReady().then(() => app.mount('#app'))
```

仍然保留路由就绪的等待，因为异步路由组件未解析时激活同样会结构不符。流式渲染改变的是服务端输出方式，不改变客户端的基本约束。

注水数据的顺序也要同步调整。如果状态注入的脚本写在响应末尾，而客户端脚本在前面已经执行，客户端会读不到状态。流式场景要保证注入脚本出现在客户端入口脚本之前，或者把状态注入改成分块中的一段，在客户端读取前到达。

## 首字时间与完整时间的取舍

流式渲染优化的是首字节时间与首字时间，不是完整加载时间。所有内容最终都要下载完，总传输量不会减少，甚至因为夹带标记脚本略有增加。理解这一点，才能正确评估流式的收益。

| 指标 | 字符串渲染 | 流式渲染 | 变化 |
|---|---|---|---|
| 首字节时间 | 等整树完成 | 第一块即可返回 | 明显缩短 |
| 首字时间 | 等完整 HTML | 骨架先出现 | 明显缩短 |
| 完整内容时间 | 等最慢数据 | 仍等最慢数据 | 基本不变 |
| 总传输量 | HTML 一次 | HTML 加标记脚本 | 略增 |
| 用户体感 | 长时间空白后完整出现 | 渐进呈现 | 显著改善 |

因此流式的适用场景是「用户能忍受内容晚到，但不能忍受空白」。资讯流、商品列表、评论区属于这一类，骨架先出现能显著降低跳出率。而对数据一致性要求高的场景，比如支付确认页，渐进呈现反而可能造成误解，不如等齐后一次性展示。

还要考虑爬虫。部分爬虫对流式响应的处理不完整，可能在响应未结束时就开始解析。如果 SEO 是主要目标，要确认目标爬虫能完整消费流式 HTML，必要时对爬虫请求回退到字符串渲染。

## 降级与兼容：什么时候不该用流式

流式渲染不是默认更优的选择，下面几类场景应当主动降级。

第一类是渲染树里没有异步等待点。没有慢数据可拆分，流式只增加标记脚本开销，没有收益。第二类是部署环境不支持流式响应，比如某些只缓冲完整响应的网关或 CDN 配置。缓冲网关会把分块攒齐再发给浏览器，流式的首字收益归零。第三类是需要严格状态码语义的接口，流式开始写入后无法改状态码，错误无法优雅表达。

降级的实现方式是在服务入口按条件选择渲染函数：

```js
const useStream = !isBot(req.headers['user-agent']) && supportsStream(req)

if (useStream) {
  const stream = await renderToWebStream(app)
  return new Response(stream, { headers: htmlHeaders })
}

const html = await renderToString(app)
return new Response(html, { headers: htmlHeaders })
```

判断条件可包括请求来源、客户端能力、页面类型。把降级逻辑放在渲染函数选择这一层，业务组件不需要感知，维护成本最低。

错误处理的降级要单独设计。由于响应开始后无法改状态码，可以在第一块里嵌入一个全局错误容器，渲染中途出错时写入一段脚本显示错误提示，让客户端接管重试。这比让浏览器展示半截损坏页面要好。

## 观测指标与回归方法

流式渲染的收益必须用指标验证，不能只看体感。核心观测三项：首字节时间、最大内容绘制时间、以及客户端激活完成时间。

首字节时间看服务端开始写入到浏览器收到第一块的间隔，它反映流式是否生效。如果这项没有下降，多半是被网关缓冲了。最大内容绘制看用户什么时候看到主要内容，流式的主要收益在这里。激活完成时间看客户端何时可交互，流式因为分块激活，这项可能变长，需要权衡。

回归方法是同一页面分别用字符串渲染和流式渲染跑一组请求，记录三项指标的分布。同时检查页面在不同网络条件下的表现：弱网下流式的渐进收益更明显，快网下差异缩小。还要覆盖慢接口场景，人为给某个接口加延迟，观察其他区域是否仍按时呈现。

最后要验证降级路径。模拟爬虫请求与不支持流式的网关，确认回退到字符串渲染后页面完整可用，且没有残留流式标记脚本。

## API 速览

| API | 所属 | 作用 | 关键点 |
|---|---|---|---|
| `renderToString` | vue/server-renderer | 一次性渲染成字符串 | 简单，首字节等整树 |
| `renderToNodeStream` | vue/server-renderer | 输出 Node 可读流 | 适合 Express 等 Node 服务 |
| `renderToWebStream` | vue/server-renderer | 输出 Web 标准流 | 适合边缘与 Serverless |
| `Suspense` | Vue 内置组件 | 定义异步内容边界 | fallback 提供占位 |
| `#fallback` | Suspense 插槽 | 占位内容 | 先于真实内容输出 |
| `timeout` | Suspense 属性 | 控制是否立即回退 | 设为 0 立即显示占位 |
| `router.isReady` | vue-router | 等待路由解析 | 流式下仍需等待 |
| `ReadableStream` | Web Streams | 标准流接口 | 作为 Response body |

## Demo 简单示例

下面是一套流式 SSR 的最小骨架，覆盖 Node 流输出、Suspense 边界与客户端入口三部分。

```js
// server/index.js
import express from 'express'
import { renderToNodeStream } from 'vue/server-renderer'
import { createApp } from '../src/main'

const app = express()

// app.use 在 Express 4.x 与 5.x 下都可用；5.x 已不接受裸 '*' 作为路径
app.use((req, res) => {
  const { app: vueApp } = createApp()
  res.status(200)
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.write('<!doctype html><html><head><title>流式示例</title></head><body><div id="app">')

  const stream = renderToNodeStream(vueApp)
  stream.pipe(res, { end: false })
  stream.on('end', () => {
    res.write('</div><script src="/client.js"></script></body></html>')
    res.end()
  })
  stream.on('error', () => {
    res.write('<p>渲染出错，请刷新重试</p></div></body></html>')
    res.end()
  })
})

app.listen(3000)
```

```vue
<!-- src/App.vue -->
<script setup>
import CommentList from './CommentList.vue'
</script>

<template>
  <main>
    <h1>商品详情</h1>
    <Suspense>
      <template #default>
        <CommentList />
      </template>
      <template #fallback>
        <div class="skeleton">评论加载中</div>
      </template>
    </Suspense>
  </main>
</template>
```

```vue
<!-- src/CommentList.vue -->
<script>
import { fetchComments } from '../api'

// fetchComments 的实现不在示例范围内，它只需要返回一个带延迟的 Promise。
// async setup 是 Suspense 生效的前提：组件挂起后服务端才会先输出 fallback，
// 数据返回后再输出替换片段。同步组件不会挂起，Suspense 就形同虚设。
export default {
  async setup() {
    const comments = await fetchComments()
    return { comments }
  },
}
</script>

<template>
  <ul>
    <li v-for="item in comments" :key="item.id">{{ item.text }}</li>
  </ul>
</template>
```

```js
// src/entry-client.js
import { createApp } from './main'

const { app, router } = createApp()
router.isReady().then(() => app.mount('#app'))
```

启动服务后访问页面，浏览器先收到标题与骨架，随后收到评论内容：`CommentList` 的 `async setup` 挂在 `fetchComments` 上，组件因此被挂起，Suspense 先输出 fallback，数据返回后才输出替换片段。数据源的实现不在示例范围内，只要它带有几百毫秒延迟，就能看到骨架先出现；把数据换成同步取到的常量，骨架就不会出现。查看网络面板的响应瀑布，可以看到响应体分块到达；对比字符串渲染版本，首字节时间明显提前，但完整内容时间基本一致。

示例代码都按 ES 模块书写，运行前需在 `package.json` 里声明 `"type": "module"`（或把文件后缀改成 `.mjs`），否则 `.js` 会按 CommonJS 解析，顶层的 `import` 直接语法报错。

## 项目难点与解决方案

**难点一：流式渲染上线后首字节时间没有下降。** 原因是链路上有网关或 CDN 缓冲了响应，分块被攒齐才发往浏览器。解法是逐段排查代理配置，关闭响应缓冲，或让流式请求绕过缓冲层。代价是部分 CDN 能力不可用，需要在加速与首字收益间取舍。

**难点二：骨架先出现后，真实内容替换时页面跳动。** 原因是 fallback 占位与真实内容尺寸差异过大，布局在替换瞬间重排。解法是让骨架的高度与结构贴近真实内容，比如按列表项数量预置相同数量的占位行。这个改动不减少数据等待时间，但消除了视觉抖动。

**难点三：渲染中途报错，浏览器显示半截页面且状态码已是 200。** 原因是流式响应开始写入后无法再改状态码。解法是把错误提示作为响应内容写入，并在客户端监听错误标记接管重试；同时在渲染前完成关键依赖的预判，减少中途失败概率。代价是错误以页面内容而非状态码表达，监控系统要按内容标记统计。

## 面试考点精讲

### 题目1：流式 SSR 解决的是什么问题？它和 renderToString 的本质区别是什么？

**【标准答案】**
> 流式 SSR 把渲染结果拆成分块持续输出，让已就绪的部分尽早到达浏览器，缩短首字节与首字时间；本质区别是交付方式从一次性返回整体字符串变成渐进写入片段。

① **阻塞点分析**：`renderToString` 等整棵组件树渲染完成才返回，首字节时间等于最慢数据的返回时间。页面只要有一个区域要等接口，整个响应都要等。流式渲染把结果当作可读流，先渲染好的部分先发出去，慢区域用占位顶住，后续再替换。`renderToNodeStream` 与 `renderToWebStream` 正是这种分块输出能力对应的 API。

② **交付方式差异**：字符串渲染返回一个完整 HTML 字符串，浏览器一次接收一次解析；流式渲染返回可读流，浏览器增量接收增量解析。HTML 结构上两者最终一致，差别在时间维度。流式还会夹带标记脚本，用于把后续片段插入正确位置，这部分是字符串渲染没有的。

③ **收益边界**：流式优化的是首字节与首字时间，不减少总传输量，完整内容时间仍取决于最慢数据。正确评估方式是分别测量首字节、最大内容绘制与激活完成三项，而不是只看总体耗时。没有异步等待点的页面用流式几乎没有收益。

④ **代价**：响应一旦开始写入就不能改状态码，渲染中途失败只能以内容形式提示；链路上任何缓冲代理都会让收益归零；客户端激活逻辑更复杂。放弃的是一次性交付的简单性，换来用户更早看到内容。

**【机制串联】**
请求到达 → 创建应用 → 输出页面框架片段 → 遇到异步边界输出 fallback → 数据就绪后输出替换片段 → 结束响应。

**【场景延伸】**
- 如果页面所有数据都在第一块就绪。答：流式收益接近零，用 renderToString 更简单，省去标记脚本开销。
- 如果部署在前置缓冲的 CDN 后面。答：先关闭响应缓冲或让流式请求绕过 CDN，否则分块会被攒齐，首字收益消失。

**【追问】**
- 流式渲染会减少总下载量吗？答：不会，总量基本不变，还可能因标记脚本略增，它优化的是交付时间。
- 为什么流式开始后不能返回 500？答：HTTP 状态码在响应头阶段确定，首块写出后再改已经无效。

**【易错】** 以为流式渲染等于更快的完整加载，结果在没有慢数据的页面上引入额外复杂度，指标却没有改善。

### 题目2：Suspense 边界在流式渲染里起什么作用？怎么划分边界粒度？

**【标准答案】**
> Suspense 用 fallback 占位把异步依赖切成独立可消费的片段，让快数据先替换、慢数据晚替换；边界要按数据独立性划分，不能把整页包成一个边界。

① **边界的作用**：服务端渲染遇到 Suspense 时，先输出 fallback 内容，异步依赖完成后再输出替换片段。慢数据只阻塞它自己的区域，不会拖住整个页面。没有 Suspense，流式输出没有可拆分的意义点，整棵树仍要等齐数据。

② **划分原则**：按数据独立性切边界。导航、列表、侧边推荐、评论区各有各的接口，就各自一个边界。这样快接口对应的区域先呈现真实内容，慢接口区域保持骨架，互不等待。把整页包进一个边界等于所有数据等齐才替换，退化成字符串渲染的等待模型。

③ **粒度权衡**：边界过粗，慢数据拖住大片区域；边界过细，替换片段与标记脚本增多，客户端处理成本上升。判断标准是「这块数据是否有独立的返回时机与独立的展示语义」。两者都独立，就值得单独一个边界。

④ **模式选择**：Suspense 在切换内容时默认等待新内容就绪，指定 `timeout` 为 0 才会立即显示 fallback。首屏场景下，如果用户更在意尽快看到提示，就设为 0；如果更在意避免骨架闪烁，就保持等待。放弃「所有区域统一策略」，换来按业务语义分别控制。

**【机制串联】**
渲染到 Suspense → 输出 fallback 片段 → 异步依赖完成 → 输出替换片段与定位标记 → 浏览器插入真实内容。

**【场景延伸】**
- 如果评论区依赖列表的结果才能取数。答：把两者放进同一个边界，因为它们的返回时机不独立，拆开也不会更快。
- 如果某个区域数据极慢且不重要。答：单独边界并保持骨架，甚至让客户端挂载后再取，不进入服务端流式链路。

**【追问】**
- Suspense 的 fallback 在字符串渲染下也有用吗？答：有用，但字符串渲染会在数据就绪后用真实内容替换，不会渐进输出，首字收益没有。
- 边界切太细会有什么代价？答：片段和标记脚本变多，客户端处理与布局抖动风险上升。

**【易错】** 把整个页面包进一个 Suspense 就以为做了流式优化，结果最慢的接口仍阻塞整页替换，首字收益没有兑现。

### 题目3：流式 SSR 下客户端激活要注意什么？注水数据顺序为什么关键？

**【标准答案】**
> 客户端不能在第一块到达时就激活整棵树，要等路由就绪并按框架标记处理后续片段；注水脚本必须在客户端入口脚本之前到达，否则读不到服务端状态。

① **激活时机**：流式下 HTML 分块到达，骨架与真实内容先后出现。第一块到达时后面的内容还没写入，此时挂载会把结构固定，后续替换片段可能无法正确对应。稳妥做法是保留标准客户端入口，等待 `router.isReady()` 后再 mount，把分块处理交给框架内部机制。手写 SSR 的入口同样保留路由等待，这条约束不因流式而改变。

② **结构一致性**：服务端与客户端必须使用同一套组件树。流式输出的替换片段带有定位标记，客户端按标记插入内容；如果两端组件结构不同，标记对应的位置找不到，激活就会失败。共享路由配置与组件源码是基本纪律。

③ **注水顺序**：状态脚本如果写在响应末尾，而客户端入口脚本在前面已经执行，客户端读不到 `window.__INITIAL_STATE__`，store 从空状态开始，会重复请求并可能与服务端内容不一致。流式场景要把注水脚本放在客户端入口之前，或作为更早的片段输出。

④ **取舍与代价**：流式改变了服务端输出方式，但客户端的基本约束没有变，反而增加了片段处理与顺序要求。放弃「完整 HTML 到达后一次性挂载」的简单模型，换来渐进呈现；必须同时保证路由等待、结构一致和注水顺序，三项缺一就会出现 mismatch 或重复请求。

**【机制串联】**
分块 HTML 到达 → 浏览器增量解析 → 注水脚本先于客户端入口执行 → 路由就绪后挂载 → 框架按标记处理后续替换片段。

**【场景延伸】**
- 如果注水数据很大，放在前面会延迟骨架出现。答：只注入激活必需的最小状态，其余数据交给客户端挂载后按需请求。
- 如果激活后发现骨架未被替换。答：检查服务端与客户端组件树是否一致，以及标记脚本是否被代理或压缩工具改写。

**【追问】**
- 流式下还要等 router.isReady 吗？答：要，异步路由组件未解析时激活同样会结构不符，这条约束不变。
- 注水脚本放在末尾有什么风险？答：客户端入口先执行时读不到状态，导致重复请求与内容不一致。

**【易错】** 把注水脚本写在响应末尾、客户端脚本之前没到位，激活时 store 为空重新取数，服务端渐进呈现的收益被闪烁和重复请求抵消。

## 参考文档

| 主题 | 文档 | 链接 |
|---|---|---|
| Vue SSR API | Vue 服务端渲染 API 参考 | https://vuejs.org/api/ssr.html |
| Vue SSR 指南 | Vue 服务端渲染指南 | https://cn.vuejs.org/guide/scaling-up/ssr.html |
| Suspense 组件 | Vue 内置组件参考 | https://cn.vuejs.org/api/built-in-components.html#suspense |
| Node 流 | Node.js Stream 文档 | https://nodejs.org/api/stream.html |
| Web Streams | MDN ReadableStream | https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream |
| HTTP 分块传输 | MDN Transfer-Encoding | https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Transfer-Encoding |
| 核心网页指标 | web.dev LCP | https://web.dev/articles/lcp |

## 总结

流式渲染的价值在于把交付方式从一次性返回改成渐进写入，让用户更早看到内容。它优化的是首字节与首字时间，不减少总传输量，也不缩短完整内容时间。真正让它发挥作用的是 Suspense 边界：把异步依赖切成独立片段，快数据先替换、慢数据晚替换，边界按数据独立性划分。

工程上有三条硬约束。服务端 API 按运行时选：Node 服务用 `renderToNodeStream`，边缘与 Serverless 用 `renderToWebStream`。响应开始写入后无法改状态码，错误要以内容形式兜底。客户端激活仍要等路由就绪，注水脚本必须早于客户端入口到达。

不是所有页面都适合流式。没有异步等待点、被缓冲代理拦住、需要严格状态码语义的场景，都应回退到字符串渲染。判断上线是否成功，看首字节时间是否下降、骨架与真实内容替换是否平稳、激活后有没有重复请求，三项同时成立才算真正拿到收益。
