---
disableNunjucks: true
title: "嵌套路由"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 嵌套路由
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 9 分钟 ｜ **篇目**：1792 / 2037

**导语**：Vue Router 补课——**嵌套路由**：页面里还有页面（区域级复用）。核心是路由配置的 **children** 数组：外层渲染 Layout，Layout 内的 router-view 去 children 里继续匹配。

## 本篇路线

- 基础回顾：router-view 占位
- 问题：用户中心的多子页
- Layout + children 配置
- 匹配流程推演
- 可无限层嵌套

## 正文

### 一、基础回顾

App 组件：三个 router-link 导航 + 一个 **router-view 占位**——渲染哪个组件取决于地址（/ → Home，/about → About，可配懒加载）。

### 二、问题

「用户中心」不是一个页面，是**一组页面**：资料、地址管理、安全管理、好友管理——且每个子页有**完全相同的左侧菜单**。整页只有右侧区域在变。

于是自然想到：像 App 一样，共同部分直接写，变化部分用 **router-view 占位**——这就是嵌套路由。

### 三、Layout 与 children

```text
// 路由配置
{
  path: "/user",
  component: () => import("./user/layout.vue"),   // 布局：左菜单 + 右 router-view
  // children: [                                      // 写法与外层完全一样
    { path: "", component: Profile },             // 匹配 /user
    { path: "profile", component: Profile },      // 匹配 /user/profile
    { path: "address", component: Address },
    { path: "security", component: Security },
  ],
}
```

layout.vue 与 App 结构同构：左侧 router-link 菜单（Profile/Address/Security…）+ 右侧 router-view。

### 四、匹配流程推演

```
访问 /user/profile
→ 根 App 的 router-view 匹配路由表 → 渲染 layout
→ 渲染 layout 时又遇到 router-view（嵌套了！）
→ 去该路由配置的 children 里继续匹配
→ 父路径 /user + 子路径 profile → 找到 Profile 组件
→ 替换 layout 内层的 router-view
```

不配 children 时内层占位渲染不了任何东西——**children 就是告诉外层：在这个组件里继续匹配路径**。

### 五、可无限层

嵌套不止两层：用户资料页里还可以有选项卡（基本资料/账号资料/安全……）——继续写 children 分子路由，**想嵌几层嵌几层**。

## 本篇要点

- 嵌套路由 = 页面级复用：**Layout 含共同区 + 内层 router-view 占位**
- 路由配置加 **children**（写法同外层）
- 匹配链：外层组件渲染 → 遇内层 router-view → **children 继续匹配（父路径+子路径）**
- 子路径 path "" 匹配父路径本身
- 嵌套可无限层

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇，来补充一个路由的知识，就是嵌套路由。 其实路由的知识，之前在做个人博客的时候都已经学的差不多了，但少一个，就是嵌套路由。 ，还有一些小的零碎的一些知识，慢慢来说。 ，这个嵌套路由是怎么回事？
我这里呢有个简单的例子，上边有一个导航，导航里边呢有首页、关于，然后呢用户中心，就这三个页面。 如果说不考虑用户中心这一块的问题的话，那么假设用户中心跟那个首页关于都差不多，就一句话。 那么这个是很简单的，是也是不需要用到嵌套路由的。 那具体怎么做？
先把这一块先理解清楚，也顺便学复习一下之前的知识。
首先跟组件 APP APP 这个组件，央视那些都不用去管它，就看关键点这一块 DIV 相当于是什么？
相当于是这一块。 相当于这一块，里边呢有三个超链接，都是用 rotate link，这个没问题吧？
然后跳到不同的页面
然后这一块呢有一个 div，这个 div 的就是这个部分，就这一部分
这个 div 里边有一个 rotate view，那么这个是什么用的？ 你相可以把它理解为相当于是占位，都是学过的，就没有必要再翻来覆去说了。 相当于是个占位？ 那么这一块到底渲染哪个组件？
它取决于你的地址，你地址不一样，它渲染的组件就不一样。 比方说我是首页的地址，那么它就应该渲染的是首页； 我是 about 的地址，它就应该渲染的是 about 这个组件。 那么这些组件在什么地方？ 我把它写到这儿了。
Vue 里边一个 home 非常简单，就有一个 h e 元素，里面一个 home page。
然后，这里有一个 about，也很简单，就一个 about page h e 元素
非常简单，然后只需要再做一个路由的配置就完事儿了那您这个您这个是D JS里面去看一下，这个路由里边 router 里边去看一下。 ，我的路由配置非常简单，一个是首页我就渲染什么 home 组件？ 就刚才看到那个 HE 元素那个组件。 如果说是 a box ，我就渲染，用路由懒加载就渲染这个 a box 组件那么现在的问，其实到目前啊都没有任何的问题，都是以前学过的。
那么，这是现在目前问题在哪儿？ 在这儿，优热这个页面，这个页面，它其实不是一个页面，它有很多的页面？ 这是一个用户的资料，这是用户的一些地址管理，这是用户的安全管理，这是用户的一些啊好友管理？ 这有这么一些子菜单。
那么也就意味着优热这一块它有很多的页面，而且，这些每一个页面，它还有一个共同的部分，就这个部分。 你看，这是一个页面，你把它当成一个整个页整整个页面的话，那么这个页面你看一下，跟那个这个页面它区别在哪？ 区别其实只有只只在那个右边那一部分？ 区别只在这一部分，而左边这一块呢是完全一样的。
所以说，针对这一块区域，用户这个板块，那么可以认为，用户这个板块，我想，如果说我能够办到，像那个。 APP那个组件也一样，就像这个组件一样，只要出现共同的地方，我就直接写了。
然后，如果说出现那个变化的地方，我用一个 route of u 来代替代，那是不是就简单了？
下面分析能不能这样做？ 实际上是可以的。 下面分析具体怎么做？ 我在 U R E 这里边有很多的页面，其中，我写了一个 layout 就布局。
进去看一下。 那么这个页面，其实。 跟那个 APP 这个页面是不是很相似？ 有一些 Router Link 就左边那个菜单，Profile Address Security，然后呢好友，右边那个 DIV 呢就是用一个 Router View 来占位？
做法都是一样的。 那么现在的问题又集中在，我怎么样让那个我怎么该怎么样样来写这个路由配置才能达到这样的一个效果呢接下来来开另外一个，就是路由配置这一块。 ，在路由这里，你看， user 这一块是怎么处理的？ user 这一块，写上一个斜杠 user，表示能匹配的路径。
当你匹配到这样的路径的时候，你去加载谁？ 加载这个 layout，所以加载这个加载这个的时候就遇到问题了！ 比方说现在这个路，现在这个就是 user 这样的一个地址。 当去加载这个组件、渲染这个组件的时候，这一部分没问题。
很容易就渲染出来了，关键是这里渲染啥，所以他就不知道了。 他不知道这里应该渲染哪一个组件。 你想想是不是这么回事儿？ 你看吧，到 U 热这里，下面的先不看。
到 U 热这里，我匹配到这个路径，我就应该渲染谁？ 渲染这个 layout，那现在渲染。 那渲染出来的时候，这一块他不知道渲染具体，因为现在已经渲染到 layout 组件了。 到这一块儿，他就不知道用用什么样的组件来替换掉这个部分了。
那么这个时候怎么办？ 这个时候就是嵌套路由，因为这个 route of you ，它实际上是根组件是不是出现过？ 根组件那一块就替换整个这一部分，而替换这一部分的时候，又遇到了 route of you，是不是嵌套的？ 就这一部分里边还有 route of you，那么这个时候它就不知道该替换成哪个组件了。
那么这个时候，你需要在路由配置里边通过 children 来告诉他，告诉那个 you，当你匹配到这个组件的时候？ 你还要继续匹配路径，就在这个 child 里边继续匹配路径。 那么 child 的写法，其实跟外边的写法是一样的。 继续匹配，比方说我的路径是一个空字符串，那么应该匹配的是什么？
就是副路径斜杠 user。 那如果说我的路径是这样写的，那么匹配的是什么？ 匹配的就是斜杠 user 开头，它的副路由开头，然后呢再加上这个 .js，就匹配这个路径？ 那不同的路径，又对应到不同的组件，比方说这个 profile 组件、 address 组件、 security 组件，下面分析，剩下的组件是不是又是只有一个 h1 元素？
剩下的组件你看只有个 h1 元素，就这么个意思。 这就是嵌套路由。 再来完整的走一遍。 当访问这样的路径的时候，它怎么匹配的？
## 首先匹配根组件，首先匹配根组件 app
根组件，但是无论如何都可以渲染根组件了？ 根组件里边有一个 root of you，所以说这一块，它会匹配谁？ 匹配从这里开始找，不是这个路径，也不是这个路径，是这个路径。 这个路径，它就会运行这个组件。
运行这个组件的时候，它渲染这个组件的过程中，它就会遇到 root of you。 那么这个时候，它就会去找这个组件配置里边的，就是这个路由配置里边的 children。 继续匹配，好看一下这里边有没有东西能匹配上。 如果说不能匹配上，那就算了。
这里边怎么来匹配？ 他发现这个东西能匹配？ 匹配的是谁？ 父路径加上它的子路径，是不是就斜杠u这儿它能匹配，于是，他就把这个组件找到profile这个组件，就是一个h一元素这个组件找到，找到之后，把这个组件替换掉这个ro rota view？
就是嵌套路由。 整体上这一块，OK。 整体上这一块区域里边，这一块是一个 root u，然后这个 root u 匹配到 layout 之后，layout 这一部分又是一个 root u，那么它在 children 里边去找？ 你好好琢磨一下，其实并不复杂。
那么现在再试一下 address，也是，address 也是一样的。 比方点击 address，现现在的路径是什么？ 是 u 斜杠 user 斜杠 address，看到没那么下面分析 index 的 JS ，在这个 JS 里边，下面分析 address 是否能匹配到这儿？ 它副路径斜杠 user 再加上这个斜杠 address，那么这个时候，它就会匹配到 address 这个组件，把这个组件替换掉 layout 里边的那个 root of you，那么就替换过来了这样的好处，我不用多说了，显而易见的，就是整个页面里边，不仅仅是整体布局上有相同的东西。
像这个整体布局这一块儿相同的？ 还包括一个页角，在某一个区域里边，可能也会出现有相同的区域，然后呢有个地方不停的变化。 像U的这个这一部分区域里边，它这部分是相同的，那么这边是不停的变化。 那么也可以用一个嵌套的路由来搞定这个事儿。
当然，路由的嵌套，不仅仅是只能两层，它可以三层？ 比方说用户那个用户的资料里边，上边还有一个这里有个子菜单。 是不是完全有可能？ 一个 Type 选项卡，比方用户的资料、用户的基本资料、用户的账号资料、用户的一些那个什么安全，这些乱七八糟的资料，它是不是可以选择？
那么可以在用户这个资料里边，再继续来分子路由，是不是也可以写 QOS？ 它可以嵌套无限层次，就是这个意思。 ，那么这就是嵌套路由，也没有什么别的好说的了。 它其实并不复杂，你把它理解清楚了，很简单就是这一块知识。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/pages/login.vue`**

```markup
<template>
  <a-form
    id="components-form-demo-normal-login"
    :form="form"
    class="login-form"
    @submit="handleSubmit"
  >
    <a-form-item>
      <a-input
        v-decorator="[
          'userName',
          { rules: [{ required: true, message: 'Please input your username!' }] },
        ]"
        placeholder="Username"
      >
        <a-icon slot="prefix" type="user" style="color: rgba(0,0,0,.25)" />
      </a-input>
    </a-form-item>
    <a-form-item>
      <a-input
        v-decorator="[
          'password',
          { rules: [{ required: true, message: 'Please input your Password!' }] },
        ]"
        type="password"
        placeholder="Password"
      >
        <a-icon slot="prefix" type="lock" style="color: rgba(0,0,0,.25)" />
      </a-input>
    </a-form-item>
    <a-form-item>
      <a-checkbox
        v-decorator="[
          'remember',
          {
            valuePropName: 'checked',
            initialValue: true,
          },
        ]"
      >
        Remember me
      </a-checkbox>
      <a class="login-form-forgot" href="">
        Forgot password
      </a>
      <a-button type="primary" html-type="submit" class="login-form-button">
        Log in
      </a-button>
      Or
      <a href="">
        register now!
      </a>
    </a-form-item>
  </a-form>
</template>

<script>
export default {
  middleware: 'login',
  beforeCreate() {
    this.form = this.$form.createForm(this, { name: 'normal_login' });
  },
  methods: {
    handleSubmit(e) {
      e.preventDefault();
      this.form.validateFields(async (err, values) => {
        if (!err) {
          // console.log('Received values of form: ', values);
          const {userName, password} = values;
          try {
            const val = await this.$axios.post('/login', {userName, password});
            this.$message.success(val.msg);
            this.$store.commit('setUser', val.name);
            this.$store.commit('setLogin', true);
            const url = this.$route.query.url || '/home';
            this.$router.push(url);
            // console.log(val);
          } catch (error) {
            this.$message.error(error.msg);
          }
        }
      });
    },
  },
};
</script>
<style>
.login-form {
  max-width: 300px;
  margin: 0 auto;
}
.login-form-forgot {
  float: right;
}
.login-form-button {
  width: 100%;
}
</style>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/05. vue-cli3构建SSR/src/App.vue`**

```markup
<template>
  <div id="app">
    <div id="nav">
      <router-link to="/">Home</router-link> |
      <router-link to="/about">About</router-link>
    </div>
    <router-view/>
  </div>
</template>

<style>
#app {
  font-family: Avenir, Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-align: center;
  color: #2c3e50;
}

#nav {
  padding: 30px;
}

#nav a {
  font-weight: bold;
  color: #2c3e50;
}

#nav a.router-link-exact-active {
  color: #42b983;
}
</style>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-vuex',
    htmlAttrs: {
      lang: 'en'
    },
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { hid: 'description', name: 'description', content: '' },
      { name: 'format-detection', content: 'telephone=no' }
    ],
    link: [
      { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }
    ]
  },

  // Global CSS: https://go.nuxtjs.dev/config-css
  css: [
    'ant-design-vue/dist/antd.css'
  ],

  // Plugins to run before rendering page: https://go.nuxtjs.dev/config-plugins
  plugins: [
    '@/plugins/antd-ui',
    '@/plugins/axios'
  ],

  // Auto import components: https://go.nuxtjs.dev/config-components
  components: true,

  // Modules for dev and build (recommended): https://go.nuxtjs.dev/config-modules
  buildModules: [
  ],

  // Modules: https://go.nuxtjs.dev/config-modules
  modules: [
    // https://go.nuxtjs.dev/axios
    '@nuxtjs/axios',
    '@nuxtjs/proxy',
  ],

  // Axios module configuration: https://go.nuxtjs.dev/config-axios
  axios: {
    baseURL: 'http://localhost:3000/api'
  },
  proxy: {
    '/api/': {
      target: 'http://127.0.0.1:8080/',
      pathRewrite: {
        '^/api/': ''
      }
    }
  },

  // Build Configuration: https://go.nuxtjs.dev/config-build
  build: {
  },
  router: {
    middleware: 'init'
  }
}
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/layouts/default.vue`**

```markup
<template>
  <a-layout id="components-layout-demo-fixed">
    <a-layout-header class="layout" :style="{ position: 'fixed', zIndex: 1, width: '100%' }">
      <div class="logo" />
      <nuxt-link to="/home">首页</nuxt-link>
      <nuxt-link to="/about">关于</nuxt-link>
      <nuxt-link to="login" v-if="!isLogin">登录</nuxt-link>
    </a-layout-header>
    <a-layout-content :style="{ padding: '0 50px', marginTop: '84px', height: '80vh' }">
      <nuxt/>
    </a-layout-content>
    <a-layout-footer :style="{ textAlign: 'center' }">
      Ant Design ©2018 Created by Ant UED
    </a-layout-footer>
  </a-layout>
</template>
<script>
import {mapState} from 'vuex';
export default {
  computed: {
    ...mapState(['isLogin'])
  }
}
</script>
<style>
#components-layout-demo-fixed .logo {
  width: 120px;
  height: 31px;
  background: rgba(255, 255, 255, 0.2);
  margin: 16px 24px 16px 0;
  float: left;
}
.layout .nuxt-link-active {
  color: #fff;
}
.layout a {
  color: #40a9ff;
}
</style>
```

**`frontend-element-source-master/frontend-element-source-master/8.c.测试Link组件/src/App.vue`**

```markup
<template>
  <div id="app">
    <div>
      <el-link @click="handleClick" href="https://element.eleme.io" target="_blank">默认链接</el-link>
      <el-link @click="handleClick" type="primary">主要链接</el-link>
      <el-link type="success">成功链接</el-link>
      <el-link type="warning">警告链接</el-link>
      <el-link type="danger">危险链接</el-link>
      <el-link type="info">信息链接</el-link>
    </div>
    <div>
      <el-link disabled>默认链接</el-link>
      <el-link @click="handleClick" type="primary" disabled>主要链接</el-link>
      <el-link type="success" disabled>成功链接</el-link>
      <el-link type="warning" disabled>警告链接</el-link>
      <el-link type="danger" disabled>危险链接</el-link>
      <el-link type="info" disabled>信息链接</el-link>
    </div>
    <div>
      <el-link :underline="false">无下划线</el-link>
      <el-link>有下划线</el-link>
    </div>
    <div>
      <el-link icon="el-icon-edit">编辑</el-link>
      <el-link>查看<i class="el-icon-view el-icon--right"></i> </el-link>
    </div>
  </div>
</template>

<script>

export default {
  name: 'app',
  methods: {
    handleClick() {
      console.log('xxx');
    },
  },
};
</script>

<style>
  .el-link {
    margin-right: 10px;
  }
</style>
```

**`frontend-element-source-master/frontend-element-source-master/8.b.编写Link组件功能/src/App.vue`**

```markup
<template>
  <div id="app">
    <div>
      <el-link href="https://element.eleme.io" target="_blank">默认链接</el-link>
      <el-link type="primary">主要链接</el-link>
      <el-link type="success">成功链接</el-link>
      <el-link type="warning">警告链接</el-link>
      <el-link type="danger">危险链接</el-link>
      <el-link type="info">信息链接</el-link>
    </div>
    <div>
      <el-link disabled>默认链接</el-link>
      <el-link type="primary" disabled>主要链接</el-link>
      <el-link type="success" disabled>成功链接</el-link>
      <el-link type="warning" disabled>警告链接</el-link>
      <el-link type="danger" disabled>危险链接</el-link>
      <el-link type="info" disabled>信息链接</el-link>
    </div>
    <div>
      <el-link :underline="false">无下划线</el-link>
      <el-link>有下划线</el-link>
    </div>
    <div>
      <el-link icon="el-icon-edit">编辑</el-link>
      <el-link>查看<i class="el-icon-view el-icon--right"></i> </el-link>
    </div>
  </div>
</template>

<script>

export default {
  name: 'app',
  methods: {
    handleClick(e) {
      console.log(e);
    },
  },
};
</script>

<style>
  .el-link {
    margin-right: 10px;
  }
</style>
```

## 技术图示

![前端学习主线.png](/images/duiyi/0e5af1dc3ba1fbdd1826f4f047f5d0f3.jpg)

*前端学习主线.png*

![页面引导示意图.jpg](/images/duiyi/621e23aab1b7cf59f58672d4d63e9049.jpg)

*页面引导示意图.jpg*

![404.gif](/images/duiyi/3c4c2d3dd085.jpg.jpg)

*404.gif*

![页面引导示意图.jpg](/images/duiyi/c15934183eb5.jpg.jpg)

*页面引导示意图.jpg*

![前端学习主线.png](/images/duiyi/983916c540aa.jpg.jpg)

*前端学习主线.png*

## 相关资料

- README.md
- README.md
- 响应系统.md
- 响应系统.md
- 响应系统.md
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_18.%20%E5%B5%8C%E5%A5%97%E8%B7%AF%E7%94%B1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package-lock~b7b34de3.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_18.%20%E5%B5%8C%E5%A5%97%E8%B7%AF%E7%94%B1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package~9f7f9019.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[更多命令](/2026/12/05/duiyi/1791-interview-m08-017/) ｜ 下一篇：[路由切换动画](/2026/12/05/duiyi/1793-interview-m08-019/) ➡️ ｜ 返回模块 ｜ 所属合集
