---
disableNunjucks: true
title: "数据响应原理"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 数据响应原理
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 59 分钟 ｜ **篇目**：1778 / 2037


# 笔面试题·Vue（4）：Vue2 数据响应原理

面试题："阐述一下 Vue2 的响应式原理"。**遇到"阐述"类题目能说多少说多少**——官方有一张简略图（数据变 getter/setter → render 收集依赖 → 数据变化通知 watcher → 重新运行 render），能把这张图讲清楚就有 80~90 分；下面是深入版，把面试官讲懵、把主动权握在自己手里（面试总时长固定，你讲得越长面试官问得越少）。

## 一、什么叫响应式（终极目标）

**对象本身变化（数组 push/splice、对象新增/删除属性）或对象属性变化时，自动触发/运行一些函数**（绝大多数是 render，也可能是 watch 回调等）。重渲染 = 重新运行 render。Vue 用四个核心部件实现：**Observer、Dep、Watcher、Scheduler**。

## 二、Observer——把普通对象变成响应式

普通对象赋值 `obj.a = 2` 没人能收到通知。Observer 的做法：**递归遍历对象的每一个属性，用 Object.defineProperty 重新定义**——每个属性变成带 getter/setter 的访问器属性，读值运行 get、赋值运行 set，Vue 就"有机会"做事情了。

- 对象套对象 → **递归深度遍历**；
- 验证：`Vue.observable(obj)`（间接使用内部的 Observer）——浏览器里每个属性显示成 `(...)`，点开提示 "Invoke property getter to see the value"（要调用 getter 才能看到值）；
- **发生在 beforeCreate 之后、created 之前**（所以 created 里数据已响应式）；
- **监测不到的情况（重点）**：defineProperty 是遍历已有属性——**一开始不存在、后来新增的属性监测不到；delete 删除属性也监测不到**（Vue2 基于 ES5，无解；Vue3 用 Proxy 才解决）→ 折中方案：**Vue.set(obj, key, val) / Vue.delete / this.$set / this.$delete**——因为走了函数，函数里可以做通知；

**数组的处理（重点）**：push/pop/sort/splice/reverse 为什么能触发更新？**浏览器原生 Array 不可能通知 Vue**（它不知道也不关心 Vue）。Vue 的做法：**自己创建一个对象**，把 push/pop/reverse/sort 等会改变数组的方法复制进去，**把数组的隐式原型（\_\_proto\_\_）指向这个对象，而这个对象的隐式原型再指向 Array.prototype**——原型链中间插了一层：

```
arr.__proto__ → Vue自定义对象（重写的7个方法） → Array.prototype
```

调 push/pop/sort 实际调用的是 Vue 重写的方法（内部先执行原方法再派发更新）；filter/map 等不改数组的方法沿原型链还能用，数组仍是真数组。
**数组的两个监测盲区**：①直接给下标赋值 `arr[0] = 100` 监测不到（数据变了界面不更新）→ 用 `Vue.set(arr, 0, 100)`；②对数组元素里**对象**的属性赋值 `arr[0].name = "Monica"` 是**可以**监测到的——对象一定被深度响应式处理，只是"对下标直接赋值"这一种监测不到。

## 三、Dep——依赖收集与派发更新

问题：setter 里要"重新运行 render"？哪个组件的 render？数据变化可能要运行 render、还可能有 3 个 watch 也用了这个数据——**到底运行哪些函数，getter/setter 自己不知道**。Dep（dependency，依赖）解决：**Vue 在把对象/属性/数组变成响应式时，为每一个属性（以及对象本身、数组本身）创建一个 Dep 实例**。Dep 做两件事：

- **记录依赖（谁在用我）**：读取属性（get 触发）时记录；
- **派发更新（我变了通知谁）**：改变属性（set 触发，set/$set/$delete/数组的 push 也一样）时通知所有依赖。

## 依赖收集的过程（模板 → render 视角）

模板本质是 render 函数。render 运行时用到 obj.a、obj.b → 依次触发 obj 及其属性的 get → 各自的 Dep 记录"render 依赖我"（Dep 是列表，可能还有别的函数也用它；同一函数不会重复记录）。事件里的代码（click 时才运行 k++）渲染时不执行 → **k 的 Dep 什么都没记录** → 改 k 数据变了但**不触发更新**（界面没用到它，提高效率）。

**坑：$set/$delete 影响面大**——给 obj 新增属性 b，触发的是 **obj 本身的 Dep**（b 之前不存在，根本没有 Dep），只要界面依赖了 obj（哪怕只用它的 a），就会重新渲染。所以**建议一开始就把属性定义出来（哪怕值为 null），以后直接赋值**——只触发 b 的更新、不牵连 obj；除非迫不得已不要随便用 $set/$delete。

## 四、Watcher——怎么知道"谁在用我"？

getter 执行时怎么知道是 render 在调用而不是别的函数？**函数自己不可能知道谁调用自己** → 巧妙的机制：

1. 不直接执行 render，而是**把 render 函数交给一个 Watcher**（每个用到响应式数据的函数对应一个 watcher；每个组件实例里都有个 \_watcher 对应它的 render——`this._watcher` 可验证）；
2. Watcher 执行函数前**设置一个全局变量（如 Dep.target = this）**，再去运行函数；
3. 函数运行中触发属性的 get → **Dep.depend() 检查全局变量**，发现有 watcher 在用 → 把它记录进依赖列表；
4. 函数运行完，清空全局变量；
5. 派发更新时，找到所有用到该属性的 watcher，逐个通知 → watcher 重新运行它持有的函数（render）→ 重新生成虚拟 DOM 树；**重新渲染会重新收集依赖**（条件渲染导致每轮依赖不同）。

## 五、Scheduler——调度器（异步批处理）

一个函数可能被很多数据依赖；一段代码改 5 个数据 → 触发 5 次更新？**太频繁**。做法：watcher 收到派发更新通知后**不立即执行**，而是**把自己交给调度器**——调度器维护一个**队列**（同一 watcher 只会出现一次），把"执行队列"的函数通过 **nextTick** 放到**微队列**中异步执行：

- **nextTick 的核心实现**：`Promise.resolve().then(fn)`（考虑兼容性会依次检查 then/MutationObserver/setImmediate/Node 的 process.nextTick，都不支持才退回 setTimeout）；
- 所以 **watcher 第一次执行是立即的，后续派发更新的执行是异步的**（同步代码跑完 → 微队列 → 执行队列里的 watcher → 重新 render → 重新收集依赖 → 循环往复）。

## nextTick 的应用（测试题）

数据变化后想**在新界面上**做 DOM 操作（如读取更新后的 innerText）：把操作放进 `this.$nextTick(fn)`，并且**写在赋值之后**——队列里已有 watcher，fn 排在它后面，先渲染再执行 fn 就能拿到新内容；写在第一个赋值之前结果一样（watcher 去重后仍先于 fn）；再套一个 setTimeout 输出的内容一定是最后（宏任务）。同一次点击里：nextTick 的 fn 先执行（微队列）→ watcher 执行 render → setTimeout 最后（宏队列）。

## 六、面试回答模板

> Vue2 用 Object.defineProperty 递归遍历把 data 的每个属性变成 getter/setter（Observer），同时为每个属性创建 Dep；组件 render 由 Watcher 包装执行，执行前设置全局变量，render 用到某属性时该属性的 Dep 记录这个 watcher（依赖收集）；数据变化时 Dep 派发更新，watcher 不立即执行而是交给 Scheduler 进入队列去重，通过 nextTick（Promise.then 微队列）异步批量执行，重新运行 render 生成新虚拟 DOM 并重新收集依赖。数组的 push/pop/sort 等通过重写原型链上的方法实现拦截；新增/删除属性和直接下标赋值监测不到，需要 $set/$delete。

**至少要把简略图讲出来**；深入部分消化不了就退而求其次。本篇完。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-vue-master/frontend-interview-vue-master/04. 数据响应原理/课堂代码/test2.html`**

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
      <h1>obj.a = {{obj.a}}</h1>
      <p>
        <button @click="$delete(obj, 'a')">delete a</button>
        <button @click="$set(obj, 'b', Math.random())">add b</button>
      </p>
      <ul>
        <li v-for="n in arr">{{n}}</li>
      </ul>
      <button @click="arr.sort(()=>Math.random()-0.5)">resort</button>
      <!-- <button @click="arr[0].name='莫妮卡'">change first</button> -->
      <button @click="k++">change k</button>
    </div>
    <script src="./vue.min.js"></script>
    <script>
      var vm = new Vue({
        el: "#app",
        data() {
          return {
            obj: { a: 1, c: 111 },
            arr: [1, 2, 3, 4],
            k: 3,
          };
        },
        mounted() {
          console.log(this);
        },
        render(h) {
          console.log("render");
          return h("div", [
            h("h1", `obj.a = ${this.obj.a}`),
            h(
              "button",
              {
                on: {
                  click: () => {
                    // this.$delete(this.obj, "c");
                    this.k++;
                  },
                },
              },
              "add b"
            ),
          ]);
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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/10. nuxt-generate/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-generate',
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
  ],

  // Build Configuration: https://go.nuxtjs.dev/config-build
  build: {
  }
}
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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/08. nuxt-layout/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-layout',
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
    '@/plugins/antd-ui'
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

⬅️ 上一篇：[v-model](/2026/12/05/duiyi/1777-interview-m08-003/) ｜ 下一篇：[diff](/2026/12/05/duiyi/1779-interview-m08-005/) ➡️ ｜ 返回模块 ｜ 所属合集
