---
disableNunjucks: true
title: "路由切换动画"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 路由切换动画
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 24 分钟 ｜ **篇目**：1793 / 2037

**导语**：Vue Router 面试题——**路由切换动画**。本质没有新知识：**路由切换=组件销毁与创建 → 给 router-view 包一层 transition**。难点在两个细节：跳动修复（绝对定位）与**方向由路由顺序决定**（meta.index + 导航守卫 + Vuex）。

## 本篇路线

- **基础**：\<transition name="left"\> 包住 router-view——**leave-active**（transition .5s + opacity 0 + translateX(-50%)）旧组件左退；**enter**（translateX(50%)）新组件从右进；**忘记类名查官网「进入/离开的类名」**
- **跳动修复**：新旧组件都是常规流块盒、共存时上下排列 → **离开组件 position: absolute + width: 100% + left: 0**
- **再写 right 动画**（translateX 正负互换）；**方向需求**：导航 Home(0)→About(1)→User(2)——**路由决定 left/right**
- **数据流**：路由 → **仓库（Vuex）** → App 计算属性 name → transition name——跨组件通信用仓库
- **Vuex 模块**：switchTransition（state.direction 默认 left、mutation changeDirection）；**Vue.use(Vuex)** 忘了报「不是构造函数」
- **守卫判断**：**beforeEach((to, from, next))** 里 **from.matched[0].meta.index vs to.matched[0].meta.index**（matched 是数组——嵌套路由，取第一个）；**每个路由配 meta.index**（新路由往后排、调 index 即调顺序）；**index 大→小 = right（往回）**；store.commit("switchTransition/changeDirection", dir)

## 一、transition 包 router-view

路由从 home 切到 about = home 组件销毁、about 组件创建——**切换就发生在 router-view 的位置**。Vue 里给组件销毁/创建做过渡 = **包 transition**：`<transition name="left"><router-view /></transition>`。样式（scoped）：**.left-leave-active**——离开全程应用：`transition: all .5s; opacity: 0; transform: translateX(-50%);`（旧组件往左消失）；**.left-enter**——新组件 DOM 插入前：`transform: translateX(50%)`（从右边 50% 处开始），插入后该类消失、配合 .5s 过渡滑回原位。**类名忘了就查 Vue 官网「进入/离开的类名」**——原理不能忘：监控组件的移除与新增，各自应用样式。

## 二、跳动与双向动画

**跳动问题**：切换时页面先上下排开再收回去——把过渡时长改成 15s 观察：**两个组件共存期间是上下排列的**（都是常规流块盒）。**修复**：离开的组件**绝对定位**（脱离文档流不影响别人）：`.left-leave-active { position: absolute; width: 100%; left: 0; }`（绝对定位后宽度变自动，手动撑满）。再补 **.right** 动画（translateX 正负互换）。**方向需求**：导航顺序 Home→About→User，从 Home 到 About 往左滑、从 User 回 Home 往右滑——**类名是动态的，由路由决定**。**推理**：这个数据是响应式的、且**只有路由有资格改它**——路由 → 数据 → App 组件渲染 = **跨组件通信 → 用仓库**。

## 三、Vuex 仓库与守卫判断

**建仓库**：`npm i vuex@3.6.2`（**Vue2 项目要装旧版**——npm 上已到 4.x，不兼容；遇事不决查官网/查版本列表）。store/index.js：**createStore（createStore）+ modules: { switchTransition }**——模块只做一件事：**state: { direction: "left" }**（默认方向）+ **mutation changeDirection(state, newDirection) { state.direction = newDirection }**。**坑①**：报「不是构造函数」——**忘了 Vue.use(Vuex)**；**坑②**：调试工具里 state 空——**modules 拼错**。main.js 引入 store。App 组件：**computed name() { return this.$store.state.switchTransition.direction; }** 交给 \<transition :name="name"\>——仓库改值动画方向即变。**路由端**：判断逻辑放哪？**导航守卫 beforeEach((to, from, next))**——它天然知道「从哪来到哪去」。**怎么比？给每个路由配 meta.index**：Home=0、About=1、User=2——**扩展友好**：新路由往后排，调 index 即调导航顺序。守卫里：**from.matched[0].meta.index** 与 **to.matched[0].meta.index**（**matched 是数组**——可能匹配嵌套多层，meta 配在第一个）比较，先打印确认（user→home：1→0）；**direction = indexFrom > indexTo ? "right" : "left"**（大的变小=往回走=向右）；**store.commit("switchTransition/changeDirection", direction)**（模块要 **namespaced: true**）。验证：调试工具里 direction 随切换在 left/right 间翻转。**方法论收尾**：方向（思路）定了，中间遇到的 API 忘了查 API、版本问题解决版本——**方向找不到才是真出问题**。

## 常见疑问

- **路由切换动画怎么搭？** 用 `transition` 包住 `router-view`，配合进入/离开类名写动画；忘记类名就查官网「进入/离开的类名」，别硬记。
- **「跳动」怎么修？** 切换时两个页面交替占位导致跳动，用绝对定位让它们脱离文档流、重叠在同一位置——这是双向动画的基础。
- **双向动画怎么实现？** 前进向左、后退向右，方向由路由决定；用 Vuex 仓库存一个方向状态，守卫里判断后写入，动画类根据它切换。
- **数据流怎么串？** 路由守卫决定方向 → 写进 Vuex 模块 → transition 读取方向选动画类——`Vue.use(Vuex)` 注册后，各组件共享这份状态。

## 本篇要点

- **transition 包 router-view**：**leave-active 左退 + enter 右进**；类名忘了查官网
- **跳动 = 常规流块盒共存**；**离开组件 absolute + width 100%** 修复
- **方向由路由决定 → 仓库中转**：**meta.index 标序 → beforeEach 比 matched[0].meta.index → commit 改 direction**
- **matched 是数组**（嵌套路由），meta 取第一个；**index 大→小 = right**
- **方法论**：先把「路」打通，细节问题（API/版本）都能解

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-vue-master/frontend-interview-vue-master/10. 过渡和动画/课堂代码/test.html`**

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
    <ul>
      <li>title 1</li>
      <li>title 2</li>
    </ul>
    <button>交换</button>

    <script>
      var btn = document.querySelector("button");

      // 当浏览器下一次渲染之后，调用回调
      function raf(callback) {
        requestAnimationFrame(() => {
          requestAnimationFrame(callback);
        });
      }

      function getY(dom) {
        return dom.getBoundingClientRect().top;
      }

      function applyTransition(dom, initY) {
        var curY = getY(dom); //记录变化后的位置
        var dis = initY - curY; //计算位置的差值
        dom.style.transform = `translateY(${dis}px)`;
        // 渲染之后
        raf(() => {
          dom.style.transition = ".5s";
          dom.style.transform = "none";
          dom.addEventListener(
            "transitionend",
            () => {
              dom.style.transition = "none";
            },
            {
              once: true,
            }
          );
        });
      }

      btn.onclick = function () {
        var ul = document.querySelector("ul");
        var li1 = document.querySelector("ul li:nth-child(1)");
        var li1Y = getY(li1); // 拿到li1的初始位置
        var li2 = document.querySelector("ul li:nth-child(2)");
        var li2Y = getY(li2); // 拿到li2的初始位置
        ul.insertBefore(li2, li1); // 没有任何过渡效果的变化

        applyTransition(li1, li1Y);
        applyTransition(li2, li2Y);
      };
    </script>
  </body>
</html>
```

**`frontend-interview-vue-master/frontend-interview-vue-master/07. 你不知道的computed/课堂代码/test.html`**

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
      <h1 v-if="showName">{{fullName}}</h1>
      <button @click="firstName='abc', showName = !showName">toggle</button>
    </div>
    <script src="./vue.js"></script>
    <script>
      var vm = new Vue({
        el: "#app",
        data: {
          firstName: "yuan",
          lastName: "jin",
          showName: true,
        },
        computed: {
          fullName: {
            get() {
              console.log("getter");
              return this.firstName + this.lastName;
            },
            set(val) {
              var parts = val.split(" ");
              this.firstName = parts[0];
              this.lastName = parts[1];
            },
          },
        },
        methods: {
          a() {},
          b(...args) {},
        },
      });
      console.log(vm);
    </script>
  </body>
</html>
```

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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/07. nuxt-router/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-router',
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
    'element-ui/lib/theme-chalk/index.css'
  ],

  // Plugins to run before rendering page: https://go.nuxtjs.dev/config-plugins
  plugins: [
    '@/plugins/element-ui'
  ],

  // Auto import components: https://go.nuxtjs.dev/config-components
  components: true,

  // Modules for dev and build (recommended): https://go.nuxtjs.dev/config-modules
  buildModules: [
  ],

  // Modules: https://go.nuxtjs.dev/config-modules
  modules: [
  ],

  // Build Configuration: https://go.nuxtjs.dev/config-build
  build: {
  }
}
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/06. nuxt基本介绍/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-demo',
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
  ],

  // Plugins to run before rendering page: https://go.nuxtjs.dev/config-plugins
  plugins: [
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
  ],

  // Axios module configuration: https://go.nuxtjs.dev/config-axios
  axios: {},

  // Build Configuration: https://go.nuxtjs.dev/config-build
  build: {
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

⬅️ 上一篇：[嵌套路由](/2026/12/05/duiyi/1792-interview-m08-018/) ｜ 下一篇：[导航守卫](/2026/12/05/duiyi/1794-interview-m08-020/) ➡️ ｜ 返回模块 ｜ 所属合集
