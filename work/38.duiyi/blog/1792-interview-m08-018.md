---
disableNunjucks: true
title: "Vue Router 嵌套路由：Layout 与 children 的区域级复用"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# Vue Router 嵌套路由：Layout 与 children 的区域级复用
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 9 分钟

页面顶部导航切换整页内容，这是最基础的路由用法。但像用户中心这种区域，左侧菜单固定，右侧内容在资料、地址、安全之间切换，整页重新写一遍就太浪费了。嵌套路由解决的就是这种区域级复用：外层渲染 Layout，Layout 内部的 router-view 继续去 children 里匹配。

## 你将学到

- router-view 作为占位组件的基本工作方式
- 为什么一组共享左侧菜单的页面适合嵌套路由
- Layout 组件和 App 组件为什么结构同构
- children 数组的写法和外层的对应关系
- 访问 /user/profile 时两级匹配是怎样串起来的
- 空路径子路由匹配父路径本身的用法
- 多层嵌套的边界以及不配 children 的后果

## 一、从 router-view 占位说起

最常见的 App 组件是顶部三个 router-link 加一个 router-view。导航负责改地址，router-view 负责在对应位置渲染匹配到的组件。

```vue
<template>
  <div id="app">
    <nav>
      <router-link to="/">Home</router-link>
      <router-link to="/about">About</router-link>
      <router-link to="/user">用户中心</router-link>
    </nav>
    <router-view />
  </div>
</template>
```

地址是 / 就渲染 Home，是 /about 就渲染 About。组件可以同步引入，也可以配懒加载。

```js
const routes = [
  { path: "/", component: Home },
  { path: "/about", component: () => import("./About.vue") },
];
```

到这里都还是单层路由，router-view 只有一个。

## 二、用户中心不是单个页面

用户中心看起来是一个导航项，点进去却是一组页面：用户资料、地址管理、安全管理、好友管理。它们有一个共同点，左侧菜单完全一样，变化的只有右侧区域。

```text
用户中心页面
  左侧：资料 / 地址 / 安全 / 好友    固定
  右侧：当前子页面                  变化
```

如果每个子页面都把左侧菜单复制一份，四个页面就要维护四份相同结构。更自然的想法是像 App 那样处理：共同部分直接写死，变化部分放一个 router-view 占位。这正是嵌套路由的出发点。

## 三、把公共区域抽成 Layout

Layout 组件和 App 组件结构几乎一样。左边是 router-link 菜单，右边是一个新的 router-view。

```vue
<template>
  <div class="user-layout">
    <aside>
      <router-link to="/user/profile">资料</router-link>
      <router-link to="/user/address">地址</router-link>
      <router-link to="/user/security">安全</router-link>
    </aside>
    <section class="user-content">
      <router-view />
    </section>
  </div>
</template>
```

外层 router-view 负责把整个 Layout 渲染出来，内层 router-view 负责在 Layout 里再开一个口子。两级占位是理解嵌套路由的关键。

子页面本身可以很简单，只有一个标题。

```vue
<template>
  <h1>用户资料</h1>
</template>
```

## 四、children 配置写法

路由配置里给 /user 加 children，写法和外层的 routes 一致。父路径加上子路径，就是最终要匹配的地址。

```js
const userRoute = {
  path: "/user",
  component: () => import("./user/layout.vue"),
  children: [
    { path: "", component: Profile },
    { path: "profile", component: Profile },
    { path: "address", component: Address },
    { path: "security", component: Security },
  ],
};
```

children 是在告诉路由系统：匹配到 /user 并渲染 Layout 之后，还要在 Layout 里面继续匹配下一段路径。没有这层声明，内层 router-view 就不知道该渲染什么。

```js
const routes = [
  { path: "/", component: Home },
  { path: "/about", component: About },
  userRoute,
];
```

## 五、访问 /user/profile 时发生了什么

匹配过程可以从外向内走一遍。

```text
访问 /user/profile
  → 根 App 的 router-view 查路由表
  → 命中 /user，渲染 layout
  → 渲染 layout 时遇到内层 router-view
  → 到当前路由的 children 里继续匹配
  → 父路径 /user 加子路径 profile 命中 Profile
  → 用 Profile 替换 layout 内的 router-view
```

访问 /user/address 也是同一条链路，只是最后命中的是 Address。左侧菜单始终来自 Layout，右侧内容随子路由变化。

## 六、空路径匹配父路径本身

children 里 `path: ""` 这项负责匹配 /user 本身。用户只点到用户中心，还没选任何子菜单时，右侧也需要有内容，这时就渲染 Profile。

```js
const children = [
  { path: "", component: Profile },
  { path: "profile", component: Profile },
];
```

两项都指向 Profile 没有问题，前者对应 /user，后者对应 /user/profile。空路径子路由是嵌套路由里很常用的默认项写法。

## 七、不配 children 会怎样

反例是只配父路由，把子菜单链接写上，却没有 children。

```js
const wrongRoute = {
  path: "/user",
  component: UserLayout,
};
```

点击 /user/address 时，外层能渲染 Layout，但 Layout 里的 router-view 没有可匹配的子路由，右侧就渲染不出东西。

正例是补上 children，让内层占位知道去哪里找组件。

```js
const rightRoute = {
  path: "/user",
  component: UserLayout,
  children: [{ path: "address", component: Address }],
};
```

记住一条判断标准：页面里出现第二个 router-view，就要检查对应路由配置有没有 children。

## 八、嵌套可以不止两层

用户资料页里还可以再做选项卡，比如基本资料、账号资料、安全设置。只要在 Profile 组件里再放一个 router-view，并在它的 children 里继续写子路由，就能再嵌一层。

```js
const profileRoute = {
  path: "profile",
  component: Profile,
  children: [
    { path: "base", component: BaseProfile },
    { path: "account", component: AccountProfile },
  ],
};
```

理论上想嵌几层就嵌几层。实际项目里要不要拆，取决于是否存在真正可复用的共同区域，而不是为了嵌套而嵌套。

## 常见坑

- 只写了父路由，忘了 children，内层 router-view 始终空着。
- 子路由组件里又写了一遍左侧菜单，进入页面后会看到两份菜单。
- 以为内层 router-view 会自己去全局 routes 里找组件，其实只在当前 children 里匹配。
- 忘记给空路径配默认子页，用户点进 /user 时右侧没有内容。
- 把左侧菜单写进每个子页面，改动时要重复修改多处。
- 为了套结构而嵌套，明明没有共享区域也硬拆成 Layout。

## 面试官会问什么

**Q1：什么是嵌套路由？**  
A：一个路由组件内部还有 router-view，继续匹配下一级路径。外层通常渲染包含公共区域的 Layout，内层渲染真正变化的子页面。

**Q2：children 在配置里起什么作用？**  
A：它告诉路由系统，匹配到父路由并渲染父组件后，还要在父组件内部的 router-view 中继续匹配子路径。

**Q3：访问 /user/profile 时匹配流程是怎样的？**  
A：根组件的 router-view 先命中 /user 渲染 Layout，Layout 内的 router-view 再去当前路由的 children 里匹配 profile，父路径加子路径得到最终地址，命中 Profile 组件。

**Q4：children 里 path 为空字符串表示什么？**  
A：表示匹配父路径本身。访问 /user 时，Layout 的内层 router-view 渲染这个空路径对应的组件，通常作为默认子页。

**Q5：嵌套路由最多能嵌几层？**  
A：没有固定层数，每一层只要有自己的 router-view 和对应 children 就能继续匹配。是否拆分应该看有没有可复用的共同区域。

## 总结

嵌套路由的核心就两件事：Layout 里保留公共区域并放一个内层 router-view；路由配置里用 children 告诉它接下来在哪儿匹配。访问路径时从外层往内层逐级匹配，父路径加子路径定位组件。空路径项负责默认子页，层数可以按需扩展。判断要不要用嵌套路由，看的是区域级复用是否真实存在。

⬅️ 上一篇：[更多命令](/2026/12/05/duiyi/1791-interview-m08-017/) ｜ 下一篇：[路由切换动画](/2026/12/05/duiyi/1793-interview-m08-019/) ➡️ ｜ 返回模块 ｜ 所属合集
