---
disableNunjucks: true
title: "组件通信总结"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 组件通信总结
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 33 分钟 ｜ **篇目**：1775 / 2037


# Vue 组件通信总结

面试高频题："Vue 组件之间有哪些通信方式？"分两个层面记：**父子组件通信**（组件树上直接关系）与**跨组件通信**（祖先-后代、兄弟，甚至组件与 JS 模块）。回答时把目录说出来即可，细节不用背——大部分平时开发也用不到，是面试逼着讲的（无奈之举）。

## 一、父子组件通信（Vue 本身提供，绝大部分属于此类）

| 方式 | 说明 |
| --- | --- |
| **props** | 父传子属性（最常用） |
| **event** | 子组件 $emit 通知父组件"发生了一件事"（最常用） |
| style / class | 特殊规则：**会直接合并到子组件根元素**（与根元素已有的合并） |
| $attrs | 除 style/class 外，**未在子组件声明的属性**会附着在子组件根元素；子组件里 `this.$attrs` 可拿到这个对象（不含 style/class）。可用 `inheritAttrs: false` 禁止附着（$attrs 仍可获取） |
| .native 修饰符 | 把事件（如 click）直接**注册到子组件根元素**上（否则子组件没 $emit 它永不触发） |
| $listeners | 拿到父组件传进来的所有事件处理函数 |
| v-model | 双向绑定语法糖 = 属性 value + 事件 input |
| **.sync 修饰符** | 也是双向绑定语法糖（Vue3 中与 v-model 合并，.sync 没了）。一个组件只能有一个 v-model，要绑定多个数据就不够用——子组件触发 `update:num1` 事件传出新值，父组件监听并赋值。`.sync` 展开后就是这套代码，**要求事件名必须写成 update:xxx 格式** |
| $parent / $children | 拿父/子组件**实例**（$children 是实例数组，同组件多次使用是不同实例）。拿到实例后数据方法随便访问 |
| ref | 父组件拿子组件实例（不只是 DOM） |
| 插槽 | 也可用于通信，后面单独讲 |

## 二、跨组件通信（除第一个外，都是"借助第三者"间接通信）

- **provide / inject**：祖先组件 provide 数据，**后代组件**（不限层级）inject 声明要用的数据名即可拿到（祖先必须提供过，否则 undefined）。耦合度高（假设了必须有提供数据的祖先），常用于组件库/公共库；
- **Router**：组件改地址栏、另一个组件监听地址栏——借地址栏间接通信（router-link 与 router-view 本身就是这套机制）；
- **Vuex**：大型数据仓库，跟踪数据变化，mutation 同步 / action 异步；
- **Store 模式**：Vue 官方推荐给中小项目——一个普通 JS 模块导出**对象**（**必须写成对象保证引用一致**，写成基础类型就是值传递互不干扰了），组件把它放进 data 自动递归变响应式，谁都可以改、一处改处处变。比 Vuex 简单太多，**缺陷是无法跟踪数据变化**——组件一多、谁都改，出了问题不知道谁改的；要跟踪就得约定只能通过函数改，最终又变回 Vuex；
- **Event Bus（事件总线）**：本质是观察者模式——组件向总线监听某事件，另一组件触发它，总线通知所有监听者。可用空 Vue 实例或自己写。

## 收尾

实际开发推荐且最常用的就是 **props + event**（单向数据流：数据从父流到子，子组件发事件让父改数据再流下来）。$parent/$attrs 这类会**打破单向数据流**，不一定是好事。面试时把目录流畅说出来就合格了。

## 常见疑问

- **父子通信靠什么？** 父传子用 `props`，子传父用事件（`event`），Vue 本身提供，覆盖绝大部分场景；未在第子组件声明的属性会直接合并到其根元素上，这是个容易忽略的细节。
- **`.sync` 修饰符要求什么？** 事件名必须写成 `update:xxx` 格式，父组件才能自动接收并更新；名字写错就退化成普通监听。
- **跨组件通信为什么要"借助第三者"？** 没有直接关系的组件无法互传，必须找一个共享载体：实例、`provide/inject`、`Router` 或 `Vuex` 都属此类。
- **`provide/inject` 适合什么？** 祖先向深层后代传值，中间层不用逐层转发；适合组件库和配置类数据，不适合高频变化的状态。
- **Router 和 Vuex 怎么选？** 路由参数解决"页面间传标识"，Vuex 解决"多处共享状态"；两者不互相替代，按数据性质选。

## 本篇自测

1. 父子通信的两种基本手段是什么？
2. 未声明的属性在子组件里会怎样？
3. `.sync` 对事件名有什么要求？
4. `provide/inject` 适合什么场景？
5. Router 与 Vuex 分别解决什么问题？

## 易错清单

- 用 `.sync` 却把事件名写成普通名字，自动更新失效。
- 在子组件里直接改 props，破坏单向数据流。
- 用 `provide/inject` 管理高频变化的状态，追踪困难。
- 把路由参数当全局状态，刷新后数据形态不稳定。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-vue-master/frontend-interview-vue-master/05. diff/课堂代码/demo2.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <div id="app" style="width: 500px; margin: 0 auto; line-height: 3">
      <div>
        <a href="" @click.prevent="accoutLogin=true">账号登录</a>
        <span>|</span>
        <a href="" @click.prevent="accoutLogin=false">手机号登录</a>
      </div>
      <div v-if="accoutLogin" key="1">
        <label>账号</label>
        <input type="text" />
      </div>
      <div v-else key="2">
        <label>手机号</label>
        <input type="text" />
      </div>
    </div>
    <script src="./vue.js"></script>
    <script>
      new Vue({
        el: "#app",
        data: {
          accoutLogin: true,
        },
      });
    </script>
  </body>
</html>
```

**`frontend-interview-vue-master/frontend-interview-vue-master/05. diff/课堂代码/一些伪代码.js`**

```javascript
function update(vnode) {
  // vnode: 新
  // this._vnode: 旧
  var oldVnode = this._vnode;
  this._vnode = vnode;
  // 对比的目的：更新真实dom

  if (!oldVnode) {
    this.__patch__(this.$el, vnode);
  }
}

/**
 * 什么叫「相同」是指两个虚拟节点的标签类型、`key`值均相同，但`input`元素还要看`type`属性
 *
 * <h1>asdfdf</h1>        <h1>asdfasfdf</h1>
 *
 * <h1 key="1">adsfasdf</h1>   <h1 key="2">fdgdf</h1>
 *
 * <input type="text" />    <input type="radio" />
 *
 * abc        bcd
 *
 * {
 *  tag: undefined,
 *  key: undefined,
 *  text: "abc"
 * }
 *
 * {
 *  tag: undefined,
 *  key: undefined,
 *  text: "bcd"
 * }
 *
 *
 */
```

**`frontend-interview-vue-master/frontend-interview-vue-master/05. diff/课堂代码/demo1.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <div id="app">
      <ul>
        <li v-for="n in numbers" :key="n">{{n}}</li>
      </ul>
      <button @click="numbers.reverse()">翻转数组</button>
      <button @click="numbers.unshift(100)">头部插入</button>
    </div>
    <script src="./vue.js"></script>
    <script>
      new Vue({
        el: "#app",
        data: {
          numbers: [1, 2, 3, 4, 5],
        },
      });
    </script>
  </body>
</html>
```

**`frontend-interview-vue-master/frontend-interview-vue-master/04. 数据响应原理/课堂代码/测试题2.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <div id="app">
      <h1 id="title">{{a}}, {{b}}, {{c}}, {{d}}</h1>
      <button @click="handleChange">change all</button>
    </div>
    <script src="./vue.min.js"></script>
    <script>
      new Vue({
        el: "#app",
        data() {
          return {
            a: 1,
            b: 2,
            c: 3,
            d: 4,
          };
        },
        methods: {
          handleChange() {
            this.a = 10;

            this.$nextTick(() => {
              var app = document.getElementById("title");
              console.log(app.innerText);
            });

            this.b = 11;
            this.c = 12;
            this.d = 13;
          },
        },
        render(h) {
          console.log("render");
          return h("div", [
            h(
              "h1",
              { attrs: { id: "title" } },
              `${this.a},${this.b},${this.c},${this.d}`
            ),
            h(
              "button",
              {
                on: {
                  click: this.handleChange,
                },
              },
              "change all"
            ),
          ]);
        },
      });
    </script>
  </body>
</html>
```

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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/middleware/auth.js`**

```javascript
export default function ({ store, redirect, route }) {
  if (!store.state.user) {
    redirect({ path: '/login', query: { url: route.path } })
  }
}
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

---

⬅️ 上一篇：[模块联邦](/2026/12/05/duiyi/1774-interview-m07-008/) ｜ 下一篇：[虚拟DOM详解](/2026/12/05/duiyi/1776-interview-m08-002/) ➡️ ｜ 返回模块 ｜ 所属合集
