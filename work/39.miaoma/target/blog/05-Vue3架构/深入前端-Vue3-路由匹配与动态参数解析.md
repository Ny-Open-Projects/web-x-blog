# 深入前端: Vue3-路由匹配与动态参数解析

> 路由匹配不是「按数组顺序逐个字符串比较」，而是把路径切成 token、编译成正则、按权重排序后取最高分。本文从 `/user/1` 这行地址讲起，拆开 tokenizer、评分排序、`matched` 数组与 `params` 的诞生过程，并解释为什么参数变了组件却不重建。

## 纲要

- 一条地址进来之后发生了什么
- 路由表被编译成 matcher 记录
- 路径如何被切成 token 并编译成正则
- 评分排序：为什么 `/user/new` 赢过 `/user/:id`
- `params` 的解析、类型与编码
- `matched` 数组与嵌套路由的层级
- 动态参数变化与组件复用
- 通配、可选、重复与自定义正则
- `props` 解耦与类型收窄
- 手写路由与 `addRoute` 的边界
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 一条地址进来之后发生了什么

用户在地址栏敲下 `/about/42`，浏览器触发一次导航。路由实例收到这次导航后做四件事：把地址解析成一个标准化的 location 对象，用 matcher 在路由表里找到匹配的记录，按 `matched` 数组依次执行守卫，最后把结果写进 `currentRoute` 并通知 `RouterView` 重新渲染。

这三块可以概括成「路由匹配、参数解析、组件更新」。三者里最容易被低估的是匹配：它决定了 `/about/42` 到底命中 `about/:id` 还是命中 404，也决定了 `matched` 里有几层、`RouterView` 要渲染几级。

```mermaid
flowchart TD
  A[地址变化] --> B[解析成 location 对象]
  B --> C[matcher.resolve 跑正则]
  C --> D[按分数取第一条记录]
  D --> E[回溯 parent 组装 matched]
  E --> F[捕获组按 keys 生成 params]
  F --> G[执行守卫链]
  G --> H[写入 currentRoute]
  H --> I[RouterView 按 matched 逐层渲染]
  C -->|无命中| J[落到通配记录或报错]
```

Vue Router 4 的匹配器不是简单遍历。`createRouter` 执行时会调用 `createRouterMatcher`，把每一条路由配置规范化成一条 matcher 记录，记录里带着编译好的正则、参数名列表和一个分数。之后每次导航只做一件事：拿地址去跑这些正则，取分数最高的那一条。

## 路由表被编译成 matcher 记录

一条路由配置进到 matcher 里，会被补齐这些字段：

| 字段 | 含义 |
|---|---|
| `path` | 规范化后的路径模板，子路由会拼上父路径 |
| `regex` | 由 token 编译出的正则，用于实际匹配 |
| `score` | 权重，决定同一地址命中多条时的优先级 |
| `keys` | 参数名列表，与正则的捕获组一一对应 |
| `children` | 子记录，递归编译 |
| `parent` | 父记录引用，用于回溯 `matched` |
| `alias` | 别名路径，指向同一条记录 |

子路由的路径拼接有个细节：子路由写 `path: 'detail/:id'`（不带前导斜杠）会拼成 `/about/detail/:id`；写 `path: '/detail/:id'`（带前导斜杠）会被当成绝对路径，不再继承父级前缀，URL 变成 `/detail/42`。但绝对路径的子路由仍然挂在父记录下，`matched` 依旧两层，父级 layout 照常渲染；真正变的是 URL 与父级路径不符，面包屑和高亮会失配。

别名不是重定向。`alias: '/u/:id'` 让同一个组件有两条可访问路径，`matched` 里的记录是同一条，`route.path` 会保留用户输入的原始路径；重定向则会发起一次新导航，`matched` 换成目标路由。做兼容旧链接时用别名，做路径迁移时用重定向。

## 路径如何被切成 token 并编译成正则

匹配的第一步是分词。`/user/:id/posts/:postId(\\d+)` 会被切成若干 token：静态段 `user`、参数段 `:id`、静态段 `posts`、带自定义正则的参数段 `:postId(\\d+)`。每一段有自己的类型，类型决定了它在正则里长什么样，也决定了它的分数。

| token 类型 | 写法 | 编译出的正则片段 | 说明 |
|---|---|---|---|
| 静态段 | `user` | `user` | 字面量比较，分数最高 |
| 参数段 | `:id` | `([^/]+)` | 匹配一段非斜杠字符 |
| 可选参数 | `:id?` | `([^/]+)?` | 可缺省，分数打折 |
| 重复参数 | `:ids+` | `((?:[^/]+)(?:/[^/]+)*)` | 匹配多段，分数打折 |
| 自定义正则 | `:id(\\d+)` | `(\\d+)` | 约束更严，分数略高 |
| 通配 | `:pathMatch(.*)*` | `(.*)` | 兜底，分数最低 |

这里要纠正一个流传很广的说法：Vue Router 3 确实依赖 `path-to-regexp` 把路径转成正则，Vue Router 4 已经去掉这个依赖，改成自己实现的 tokenizer 与 ranker。所以面试时如果被问「path-to-regexp 怎么用」，更准确的回答是「v3 用它，v4 换成了内置的分词与评分」，知道版本差异比背库名更加分。

分词之后是编译。每个 token 转成正则片段，拼成整条路径的正则，参数名按出现顺序进 `keys`。匹配时用 `regex.exec(path)`，捕获组按 `keys` 的顺序赋值给 `params`。这也是为什么 `params` 的值永远是字符串：捕获组拿到的就是字符串，自定义正则 `\\d+` 也不会自动转成数字。

## 评分排序：为什么 `/user/new` 赢过 `/user/:id`

如果同时定义了两条路由：

```typescript
const routes = [
  { path: '/user/:id', component: UserDetail },
  { path: '/user/new', component: UserCreate },
]
```

访问 `/user/new` 时，两条都能匹配：`:id` 把 `new` 当成 id，静态段精确等于 `new`。如果没有排序，先注册的会赢，结果就是新建页被详情页吞掉。

Vue Router 4 用分数解决这件事。每条记录按照 token 类型累加权重：静态段权重最高，参数段次之，可选与重复要打折，通配符直接扣分。所有记录按分数从高到低排好序，匹配时取第一个命中的。静态段权重高于参数段，所以 `/user/new` 稳赢 `/user/:id`，与注册顺序无关。

这套排序还解释了另外两个常见现象。第一，`/user/:id` 与 `/:page` 同时存在时，前者分数更高，因为它的静态段更多。第二，通配路由 `/:pathMatch(.*)*` 分数最低，永远排在最后，所以它可以安全地放在路由表任意位置，不需要像某些框架那样强制放末尾。

注意「与注册顺序无关」有边界：两条路由分数完全相同时，先注册的赢。真正容易出问题的不是静态与动态的比较，而是两条结构相同、只有参数名不同的路由，比如 `/user/:id` 与 `/user/:uid`，它们的分数一样，谁先注册谁生效，后者永远不会被命中。这类重复定义应该在代码评审阶段就挡掉。

## params 的解析、类型与编码

匹配成功后，捕获组按 `keys` 组装成 `params`：

```typescript
const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/about/:id', component: AboutDetail },
    { path: '/post/:category/:slug?', component: PostDetail },
  ],
})

const route = router.resolve('/about/42')
console.log(route.params) // { id: '42' }
console.log(route.matched.length) // 1
```

三个事实要记住。

第一，`params` 的值是字符串。`42` 不是数字，做算术前必须显式 `Number()`。用 `:id(\\d+)` 约束也只保证格式，不改变类型。

第二，可选参数缺失时，键存在且值为空字符串。`/post/vue` 匹配 `:category/:slug?` 时 `params` 是 `{ category: 'vue', slug: '' }`；判断有没有传用 `params.slug === ''` 或 `!params.slug`，`'slug' in params` 恒为 `true`，不能用来判断。

第三，参数在 URL 里是编码过的，`route.params` 拿到的是解码后的值。传一个包含斜杠的参数必须编码，否则斜杠会被当成路径分隔符，匹配到别的路由。`router.push({ name: 'post', params: { slug: 'a/b' } })` 会自动编码成 `a%2Fb`，手拼字符串则不会。

`route.params` 是浅层只读对象，直接改不会触发导航，也不会更新 URL。要改参数只能重新 `push` 或 `replace`。

## matched 数组与嵌套路由的层级

`matched` 是从根到叶的记录数组。路由表这样定义：

```typescript
const routes = [
  {
    path: '/about',
    component: AboutLayout,
    children: [
      { path: '', component: AboutIndex },
      { path: 'detail/:id', component: AboutDetail },
    ],
  },
]
```

访问 `/about/detail/42` 时，`matched` 有两项：`/about` 与 `/about/detail/:id`。`RouterView` 的实现就是靠这个数组决定渲染哪一层：根级 `RouterView` 取 `matched[0]`，渲染 `AboutLayout`；`AboutLayout` 内部的 `RouterView` 取 `matched[1]`，渲染 `AboutDetail`。

一个直观的验证：把子路由的 `RouterView` 注释掉，子组件就不出现了。原因不是匹配失败，而是没有渲染出口。`matched` 已经算出来了，只是没人消费。

`route.params` 是所有层参数的合并结果，同名参数由子路由覆盖父路由。要区分某一层自己的参数，`matched` 里拿不到——`RouteRecordNormalized` 不带 `params`，`matched[0].params` 恒为 `undefined`。同名参数只保留最后命中的一层，需要在路由表里改成不同参数名，或用 `props` 函数按层注入。比如父级 `/tenant/:tenantId` 与子级 `/user/:id`，合并后 `route.params` 里两个键都在；若都用 `id`，子级会覆盖父级。

## 动态参数变化与组件复用

从 `/about/1` 跳到 `/about/2`，组件不会重新创建。`onMounted` 不会再次执行，`created` 也不会，页面数据停在第一次加载的结果。

原因是渲染器复用同一个组件 VNode 类型。两条路由的 `matched` 指向同一个组件，`RouterView` 渲染出的 VNode 类型相同，patch 时走更新分支而不是卸载重建。这是刻意的性能优化：重建组件意味着销毁 DOM、重新执行 `setup`、重新请求接口，参数切换频繁的详情页会明显卡顿。

代价是开发者必须自己监听参数变化：

```vue
<script setup lang="ts">
import { watch } from 'vue'
import { useRoute, onBeforeRouteUpdate } from 'vue-router'

const route = useRoute()

watch(
  () => route.params.id,
  async (id) => {
    if (!id) return
    await load(id as string)
  },
  { immediate: true }
)

onBeforeRouteUpdate(async (to, from) => {
  if (to.params.id !== from.params.id) {
    await load(to.params.id as string)
  }
})
</script>
```

两种写法有区别。`watch` 在导航确认之后执行，适合纯数据加载；`onBeforeRouteUpdate` 属于组件内守卫，在导航确认之前执行，可以 `return false` 取消导航，适合「表单有未保存修改时拦截」这种场景。

想让参数变化时强制重建组件，可以给 `RouterView` 加 `:key`：

```vue
<RouterView :key="route.fullPath" />
```

这样每次地址变化都会换 key，组件销毁重建。代价是所有状态丢失、过渡动画重新播、请求重新发。只在确实需要「整页重置」的场景用，比如从编辑页跳到新建页。

## 通配、可选、重复与自定义正则

通配路由用来兜底 404。Vue Router 4 的正确写法是：

```typescript
{ path: '/:pathMatch(.*)*', component: NotFound }
```

三段各有含义：`pathMatch` 是参数名，`(.*)` 是自定义正则表示匹配任意字符（包含斜杠），末尾的 `*` 表示参数可重复、取值变成数组。`(.*)` 本身已经包含斜杠，少写 `*` 仍能匹配 `/a/b/c`，只是 `params.pathMatch` 从数组 `['a', 'b', 'c']` 变成字符串 `'a/b/c'`；少写 `(.*)` 只写 `:pathMatch` 才会因为默认的 `[^/]+` 匹配不到斜杠。

Vue Router 3 里写 `path: '*'` 就行，v4 改成了这套语法。所以「在 Vue Router 4 里写星号没用」是版本差异，不是写法错误。

可选参数用 `?`：

```typescript
{ path: '/list/:page?', component: List }
```

`/list` 与 `/list/2` 都能命中，`params.page` 分别是 `''` 与 `'2'`（缺失时键仍在，值为空字符串）。可选参数只适合放在末尾，中间段可选会让正则出现歧义，匹配结果不可预期。

重复参数用 `+` 或 `*`：

```typescript
{ path: '/docs/:chapters+', component: Docs }
```

`/docs/a/b/c` 匹配后 `params.chapters` 是数组 `['a', 'b', 'c']`，不是字符串。这是 `params` 里唯一会出现数组的形态，取值时不要直接当字符串拼。

自定义正则用括号紧跟参数名：

```typescript
{ path: '/order/:id(\\d+)', component: OrderDetail }
```

只匹配纯数字，`/order/abc` 直接落到 404。注意转义：写在字符串里要双反斜杠，写在模板字符串里同理。自定义正则不要写带捕获组的表达式，比如 `:id((\\d+)-(\\d+))`，内层捕获组会打乱 `keys` 与捕获下标的对应关系，`params` 会错位。

## props 解耦与类型收窄

组件里到处写 `useRoute()` 会让组件与路由强耦合，也不好测试。`props: true` 把 `params` 映射成组件 props：

```typescript
{ path: '/about/:id', component: AboutDetail, props: true }
```

```vue
<script setup lang="ts">
const props = defineProps<{ id: string }>()
</script>
```

需要转换类型时用函数形态：

```typescript
{
  path: '/about/:id',
  component: AboutDetail,
  props: (route) => ({ id: Number(route.params.id) }),
}
```

这样组件拿到的是 `number`，`defineProps<{ id: number }>()` 成立，类型收窄在路由层完成。函数形态还有一个好处：可以把 `query` 一起映射进来，组件完全不需要知道路由的存在，单测时直接传 props 就行。

`props` 与 `params` 的更新时机一致：参数变化触发组件更新时，props 会跟着变，`watch(() => props.id)` 同样能监听到。这一点比自己从 `useRoute()` 里取值更清晰，因为数据流是显式的。

## 手写路由与 addRoute 的边界

`router.resolve(location)` 可以把一个 location 解析成完整地址，返回对象里有 `href`、`route`、`matched`。做「在新标签打开」时用它拿 `href`，不要手拼字符串：

```typescript
const { href } = router.resolve({ name: 'post', params: { slug: 'vue-router' } })
window.open(href, '_blank')
```

`router.addRoute()` 用于运行时追加路由，典型场景是权限路由：登录后根据后端返回的菜单动态注册。它返回一个移除函数：

```typescript
const remove = router.addRoute({
  path: '/admin',
  component: AdminLayout,
  children: adminChildren,
})

// 退出登录时移除
remove()
```

两个坑。第一，`addRoute` 之后当前地址不会自动重新匹配，如果新增的路由正好匹配当前地址，必须手动 `router.replace(router.currentRoute.value.fullPath)` 触发一次重新解析。第二，子路由要挂到已有父记录上，第一个参数传父路由的 `name`，不传就挂到根级，`matched` 层级会对不上。

## API 速览

| API | 签名 | 说明 |
|---|---|---|
| `createRouter` | `(options) => Router` | 创建实例，内部构建 matcher |
| `createRouterMatcher` | `(routes, globalOptions) => Matcher` | 把路由表编译成记录并排序 |
| `router.resolve` | `(location) => { href, route, matched }` | 解析地址，不触发导航 |
| `router.addRoute` | `(parentOrRoute, route?) => () => void` | 动态追加，返回移除函数 |
| `router.getRoutes` | `() => RouteRecordNormalized[]` | 取全部记录，已按分数排序 |
| `useRoute` | `() => RouteLocationNormalized` | 取当前路由，响应式 |
| `useRouter` | `() => Router` | 取路由实例 |
| `onBeforeRouteUpdate` | `(guard) => void` | 组件内守卫，参数变化时触发 |
| `props: true` | `boolean \| (route) => object` | 把 params 映射成组件 props |
| `route.matched` | `RouteRecordNormalized[]` | 从根到叶的记录数组 |

## Demo 简单示例

先验证匹配优先级与 `matched` 层级：

```typescript
import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/user',
      component: () => import('./views/UserLayout.vue'),
      children: [
        { path: '', component: () => import('./views/UserIndex.vue') },
        { path: 'new', component: () => import('./views/UserCreate.vue') },
        { path: ':id(\\d+)', component: () => import('./views/UserDetail.vue'), props: true },
      ],
    },
    { path: '/:pathMatch(.*)*', component: () => import('./views/NotFound.vue') },
  ],
})

console.log(router.resolve('/user/new').matched.map((m) => m.path))
// ['/user', '/user/new']

console.log(router.resolve('/user/42').params)
// { id: '42' }

console.log(router.resolve('/user/abc').matched.map((m) => m.path))
// ['/:pathMatch(.*)*']
```

三行输出对应三个结论：静态子路由赢过参数子路由，`matched` 是两级，自定义正则把非数字挡在了详情页之外，直接落到通配。

再看参数变化的正确处理，这是详情页最常见的需求：

```vue
<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'

interface Detail {
  id: number
  title: string
}

const route = useRoute()
const detail = ref<Detail | null>(null)
const loading = ref(false)

async function load(id: number) {
  loading.value = true
  try {
    const res = await fetch(`/api/user/${id}`)
    detail.value = await res.json()
  } finally {
    loading.value = false
  }
}

watch(
  () => route.params.id,
  (id) => {
    if (typeof id === 'string') load(Number(id))
  },
  { immediate: true }
)
</script>

<template>
  <div v-if="loading">加载中</div>
  <div v-else-if="detail">
    <h2>{{ detail.title }}</h2>
    <p>用户编号 {{ detail.id }}</p>
  </div>
</template>
```

`immediate: true` 让首次进入也走同一个加载函数，避免 `onMounted` 与 `watch` 写两遍。`Number(id)` 是必须的，`params` 里是字符串，直接传给接口拼 URL 看上去没问题，但做比较或计算时会出错。

## 项目难点与解决方案

### 难点一：参数变化页面不刷新

**现状**：列表页点进详情，再从详情里的「相关推荐」点另一条，地址变了，页面内容还是上一条。刷新浏览器才更新。

**原因**：两条地址命中同一个组件记录，`RouterView` 渲染的 VNode 类型相同，patch 走更新分支，组件实例被复用。`onMounted` 只在首次挂载执行，之后的参数变化不会触发任何生命周期。

**解法**：用 `watch(() => route.params.id, handler, { immediate: true })` 监听参数，或在 `onBeforeRouteUpdate` 里做加载与拦截。不要指望 `onMounted`，也不要无脑加 `:key="route.fullPath"`，后者会让所有状态丢失、请求重发，只在需要整页重置时使用。

### 难点二：404 路由把正常页面吞掉

**现状**：加了 `{ path: '/:pathMatch(.*)*' }` 之后，`/about` 还能打开，`/user/42` 却跳到了 404。把通配路由挪到最后也没解决。

**原因**：真正让正常页掉进 404 的是子路由用了绝对路径 `/detail/:id`，父级前缀没继承，`/user/42` 没有对应记录。少写 `*` 不是原因：`/:pathMatch(.*)` 同样能匹配多段，只是 `params.pathMatch` 从数组变成字符串，不影响是否命中。

**解法**：兜底统一用 `/:pathMatch(.*)*`，三段齐全；子路由需要继承父前缀时不写前导斜杠；用 `router.getRoutes()` 打印实际注册的路径与顺序，确认拼出来的模板符合预期，而不是只看源码里的配置。

### 难点三：参数里的特殊字符导致匹配错位

**现状**：分享链接里的 slug 带斜杠或问号，打开后 404，或者参数被截断。用 `encodeURIComponent` 处理后又出现双重编码，`params` 拿到 `%2F`。

**原因**：斜杠是路径分隔符，未编码会被切成两段，正则匹配到别的记录；`router.push` 用对象形式传 `params` 时框架会自动编码，调用方再手动编码一次就成了双重编码，取出来仍是编码后的字符串。

**解法**：用命名路由加 `params` 对象跳转，交给框架编码；只有手拼 URL 字符串时才手动 `encodeURIComponent`。取参数时若发现是 `%xx` 形态，先确认是不是双重编码，不要直接再 `decodeURIComponent` 一次，否则含 `%` 的原始值会被破坏。

## 面试考点精讲

### 题目1：Vue Router 是如何匹配路由的？为什么 `/user/new` 不会被 `/user/:id` 抢走

**【标准答案】**
> 路由表在创建时被编译成带正则与分数的 matcher 记录，匹配时用地址跑正则并按分数从高到低取第一条。静态段权重高于参数段，所以 `/user/new` 必然赢过 `/user/:id`，与注册顺序无关。

① **先编译再匹配**：`createRouter` 调用 `createRouterMatcher`，把每条路由切成 token、编译成正则、收集参数名、算出分数，存成记录。运行时不再解析字符串模板，只做正则匹配，这是性能与一致性兼顾的做法。

② **分数由 token 类型累加**：静态段权重最高，参数段次之，自定义正则略有加成，可选与重复要打折，通配符扣分。所有记录按分数降序排列，`match` 取第一个命中的，因此静态路径天然优先。

③ **版本差异要说清**：Vue Router 3 依赖 `path-to-regexp` 生成正则，Vue Router 4 改为内置的 tokenizer 与 ranker，不再有这个依赖。答题时点出这一点，比只背库名更能说明读过源码。

④ **分数相同才看顺序**：`/user/:id` 与 `/user/:uid` 结构相同、分数一样，先注册的生效，后者永远不会命中。这类重复定义应该在评审阶段消除，而不是指望排序救场。

**【场景延伸】**
- 需要一条路由同时匹配 `/user/42` 与 `/user/42/posts`。答：用可选或重复参数 `:id(\\d+)/:rest*`，或者拆成父子两条路由，用 `matched` 层级区分，不要用一条含糊的通配。
- 微前端子应用动态注册路由。答：用 `router.addRoute` 追加，注册后手动 `replace` 当前地址触发重新匹配，否则新路由对当前页面不生效。

**【追问】**
- 通配路由必须放最后吗？答：不必，通配符分数最低，排序后自然在最后，位置不影响结果，但放在末尾可读性更好。
- `matched` 里的顺序是怎样的？答：从根到叶，`matched[0]` 是根记录，最后一项是当前命中的叶子，`RouterView` 按这个顺序逐层渲染。

**【易错】** 以为路由按数组顺序匹配，把 404 放末尾就万事大吉，忽略了通配写法必须带 `(.*)` 才能跨段；末尾的 `*` 只决定参数是数组还是字符串，不影响能否命中。

### 题目2：动态参数变化时组件为什么不重新创建？应该怎么处理

**【标准答案】**
> 因为新旧地址命中同一个组件记录，`RouterView` 渲染的 VNode 类型相同，patch 走更新分支复用实例。参数变化必须在组件内用 `watch` 或 `onBeforeRouteUpdate` 监听，不能依赖生命周期。

① **复用是渲染器的默认行为**：Vue 的 patch 在 `type` 相同时走更新而不是卸载重建。路由参数变化不改变组件类型，实例、DOM、内部状态全部保留，`setup` 不会重新执行。

② **复用带来性能收益**：重建意味着销毁 DOM、重新执行 `setup`、重新发请求、过渡动画重播。详情页在相关推荐之间来回切换时，复用的收益非常明显。

③ **监听的两种时机要分清**：`watch(() => route.params.id)` 在导航确认后执行，适合纯数据加载；`onBeforeRouteUpdate` 在导航确认前执行，可以 `return false` 取消导航，适合表单未保存的拦截。

④ **强制重建要付代价**：给 `RouterView` 加 `:key="route.fullPath"` 能重建组件，但所有状态丢失、请求重发、动画重播。只在「编辑页切新建页」这类确实需要整页重置的场景使用，不能当成通用解法。

**【场景延伸】**
- 详情页有未保存的编辑内容，切换参数要提示。答：用 `onBeforeRouteUpdate` 判断脏状态，弹确认框，用户取消就 `return false`，确认后再加载新数据。
- 搜索结果页需要保留滚动位置。答：不要用 `:key` 重建，改为监听参数增量更新列表，配合 `scrollBehavior` 的 `savedPosition` 恢复位置。

**【追问】**
- `watch` 写在 `setup` 顶层和写在 `onMounted` 里有什么区别？答：写在顶层才能在首次导航时注册，写在 `onMounted` 里会漏掉首次之前的更新，且组件卸载时都要手动停，顶层写法由作用域自动清理。
- `route.params` 解构出来为什么监听不到？答：解构拿到的是一次求值的字符串快照，失去响应性，必须用 getter 形式 `() => route.params.id` 或在 `watch` 里保留 `route` 对象。

**【易错】** 在 `onMounted` 里发请求并认为参数变化会重新挂载，导致切换详情时内容不更新，还去怀疑接口缓存。

### 题目3：`params` 的类型和边界是什么？`props` 解耦解决了什么问题

**【标准答案】**
> `params` 的值永远是字符串，可选参数缺失时是空字符串且键仍在，重复参数是数组，自定义正则只约束格式不改类型。`props` 把参数映射成组件 props，让组件脱离路由依赖并可做类型收窄。

① **类型只有三种形态**：普通参数是字符串，可选参数缺失时是空字符串且键仍然存在，重复参数 `:ids+` 是字符串数组。数字、布尔都要显式转换，`Number(params.id)` 或 `props` 函数里转换。

② **编码在框架层完成**：用命名路由加 `params` 对象跳转时框架自动编码，手拼 URL 必须自己 `encodeURIComponent`。取出来的是解码后的值，出现 `%2F` 说明被编码了两次。

③ **`props: true` 做映射，函数形态做转换**：布尔形态直接把 `params` 当 props 传；函数形态可以返回 `{ id: Number(route.params.id) }`，把类型转换与 `query` 合并都放在路由层，组件只声明 props 类型。

④ **解耦的收益是可测试性**：组件不再 `useRoute()`，单测时直接传 props 即可，不需要挂载路由。代价是参数来源变成隐式的，必须在路由表里维护映射函数，改参数名时两处都要改。

**【场景延伸】**
- 参数需要数字且要限制范围。答：路径上用 `:id(\\d+)` 约束格式，`props` 函数里 `Number()` 并做范围校验，非法值 `redirect` 到 404，不要在组件里层层判断。
- 同一组件被两条路由复用。答：两条路由各自写 `props` 函数，注入不同的 `mode` 字段，组件按 `mode` 渲染，避免在组件内读 `route.path` 做分支。

**【追问】**
- `params` 可以直接修改吗？答：不能，直接赋值不会触发导航也不会更新 URL，必须 `router.push` 或 `replace` 重新解析。
- `query` 和 `params` 的区别是什么？答：`params` 来自路径段、参与匹配、类型受 token 约束；`query` 来自问号后面、不参与匹配、值可能是字符串或数组，且刷新后仍在。

**【易错】** 把 `params.id` 当数字直接做加减，`'42' + 1` 得到 `'421'`，页面显示编号翻倍却查不出原因。

## 参考文档

- Vue Router 4 官方文档，动态路由匹配：https://router.vuejs.org/zh/guide/essentials/dynamic-matching.html
- Vue Router 4 官方文档，嵌套路由：https://router.vuejs.org/zh/guide/essentials/nested-routes.html
- Vue Router 4 官方文档，路由的匹配语法：https://router.vuejs.org/zh/guide/essentials/route-matching-syntax.html
- Vue Router 4 官方文档，编程式导航：https://router.vuejs.org/zh/guide/essentials/navigation.html
- Vue Router 源码，matcher 与路径评分：https://github.com/vuejs/router/blob/main/packages/router/src/matcher/index.ts
- Vue Router 源码，路径 tokenizer：https://github.com/vuejs/router/blob/main/packages/router/src/matcher/pathTokenizer.ts
- Vue Router 源码，RouterView 的 matched 消费：https://github.com/vuejs/router/blob/main/packages/router/src/RouterView.ts

## 总结

路由匹配是一条编译加排序的流水线：配置进 matcher 时被切成 token、编译成正则、算出分数，导航时用地址跑正则，按分数从高到低取第一条。静态段权重高于参数段，这是 `/user/new` 稳定的原因；分数相同才看注册顺序，这类重复定义应该直接消除。

`params` 由捕获组按 `keys` 组装，只有字符串、`undefined`、数组三种形态，自定义正则不改类型。`matched` 是从根到叶的数组，`RouterView` 靠它逐层渲染，子路由不带前导斜杠才会继承父前缀。

参数变化不重建组件是渲染器的复用优化，不是 bug。要在组件内用 `watch` 或 `onBeforeRouteUpdate` 监听，前者做加载，后者做拦截；`:key` 是强制重建的核武器，用之前先算清状态丢失与重复请求的代价。
