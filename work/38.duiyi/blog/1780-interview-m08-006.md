---
disableNunjucks: true
title: "生命周期详解"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 生命周期详解
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 41 分钟 ｜ **篇目**：1780 / 2037


# Vue 面试题：生命周期详解

经典两问：**new 一个 Vue 之后发生了什么？数据变化之后又发生了什么？** 简单回答（背入门那张流程图）不会错但拿不了高分——要脱颖而出就得把**组件之间的关联**讲清楚：把编译、Diff、虚拟 DOM、数据响应式串成全局视角。以下用 Vue 实例 = 组件（本质相同）来讲。

## 一、new Vue 之后

1. **初始化**：设置私有属性（\_开头）到实例；运行 **beforeCreate**——啥都没有，连数据响应式都没有，做不了什么；
2. **注入流程**：处理 props/computed/methods/data/provide/inject，最终**用代理模式挂到实例上**。以 data 为例（伪代码）：
   - 配置里调用 data 函数得到对象（组件建议 data 用函数）→ **observe(data)** 递归变成响应式（对象递归劫持、数组改原型链——被追问就接"响应式原理"那道题）；
   - **代理**：`Object.defineProperty(this, 'a', { get() { return data.a; }, set(v) { data.a = v; } })`——循环 data 的**第一层**属性全部挂到 this 上，读 this.a 就是读 data.a；
   - props 存到私有属性 \_props（响应式对象）再代理到 this；methods 更简单：循环 `this[methodName] = fn.bind(this)`——**方法里 this 恒指实例就是 bind 出来的**；
3. 运行 **created**：响应式数据、方法、计算属性都可用了（常做异步请求等前置工作），但**拿不到真实 DOM**（还没渲染）；
4. **渲染流程**：先**编译**——vue-cli 工程里单文件组件已预编译成 render 函数；没有 render 才运行时编译模板。拿到 render 后运行 **beforeMount**；
5. **创建 Watcher**：创建一个 watcher，传入函数 **updateComponent = () => { vm.\_update(vm.\_render()) }**——render 执行期间**用到的所有响应式数据都会记录到该 watcher**（依赖收集）；依赖变化时重新运行它 → 间接重新渲染；
6. **\_update + patch**：拿 render 生成的**虚拟节点树**（当前组件的）传给 update；patch 发现**没有旧树** → 为每个普通虚拟节点创建真实 DOM（element 属性）挂载到页面；**遇到组件的虚拟节点 → 进入组件实例化流程（递归，流程相同）**，把组件实例存到 vnode 的 **componentInstance** 上以便复用，配置（传入的属性/事件监听）存到 vnode 的 **componentOptions**；
7. 全部挂载完运行 **mounted**：能拿到 ref、真实 DOM。

**组件树的创建顺序（面试亮点）**：实例 beforeCreate → created → beforeMount → render 生成 App 的虚拟节点 → patch 递归创建 **App 实例**（App beforeCreate → created → beforeMount → render → 遇到子组件 A → **A 完整走一遍创建** → A 里遇到 B → **B 完整走完** → B mounted → A mounted → App mounted → 实例 mounted）。**深度优先、由内向外依次触发 mounted**。

## 二、数据变化之后

数据变了 → 依赖它的所有 watcher 重新执行（自定义 watch 等也一样）→ updateComponent 重新运行。**注意会被调度器放进 nextTick（微队列）**——避免 A、B、C、D 几个依赖同时变化时重复渲染多次：

1. 运行 **beforeUpdate**；
2. 重新执行 updateComponent：**重新运行 render 生成新虚拟节点树**，并**重新收集依赖**（v-if 的存在使每次渲染的依赖可能不同）；旧的依赖舍弃；
3. \_update 触发 **patch**：新旧两树对比——虚拟 DOM 树直接指向新树；真实 DOM **创建/删除/移动/更新，尽量最小量更新**（被追问进 Diff 那道题）；**遇到组件节点**：新组件 → 创建流程；删旧组件 → 调用其 **$destroy**（先 beforeDestroy → 递归销毁子组件 → destroyed）；属性变了 → **重新给 componentOptions 赋值**——属性是响应式的，子组件自动进入重渲染，**父组件无需任何处理**；
4. 运行 **updated**。

**演示细节**：App 的 count++（count 通过属性传给 A，A 又传给 B）→ App beforeUpdate → patch 时 App 与 A 类型相同、key 相同（都是 undefined）→ **重用 componentInstance**，只更新属性 → 属性赋值触发 A 重渲染（A beforeUpdate → … → B beforeUpdate → B 文本更新 → B updated → A updated）→ App updated。**依赖才触发**：A 没用到 count（或没用传入的属性）就不会重渲染——watcher 只记录依赖。

**v-if 切换组件销毁/重建**：toggle 把 show 变 false → 新树里没有 A → patch 找到旧树中 A → 调用 **A 实例的 $destroy**（可手动调用）→ A beforeDestroy → 删除真实 DOM → 递归调 **B 的 $destroy** → B beforeDestroy → B 元素删除 → B destroyed → A destroyed → App updated。再切回 true → A/B 走**全新创建流程**（beforeCreate→created→beforeMount→render→mounted）。

把这条链讲清楚，Vue 渲染更新的整个体系就通了——这也是后续其他原理题的基础，是最难的部分。

## 常见疑问

- **new Vue 之后先发生什么？** 先做组件之间的关联与初始化：注入流程、`beforeCreate`，再用代理模式把 data 上的属性挂到实例上，并执行 `observe(data)` 建立响应式。
- **为什么方法里的 this 恒指实例？** 初始化时通过 bind 把方法绑定到组件实例，所以无论怎么调用，this 都指向实例。
- **`created` 阶段能拿到 DOM 吗？** 拿不到。这时数据代理和响应式已经就绪，但还没进入渲染流程；DOM 要等 `beforeMount` 之后。
- **渲染流程有哪些关键钩子？** 编译模板 → `beforeMount` → 生成真实 DOM 并挂载 → `mounted`；mounted 里才能安全操作 DOM。
- **数据变化之后呢？** 触发 setter → 通知依赖 → 重新渲染 → 更新 DOM，配合 `beforeUpdate`、`updated`；理解这条链才答得清生命周期。

## 本篇自测

1. `beforeCreate` 阶段发生了什么？
2. data 属性是怎么挂到实例上的？
3. 为什么方法里的 this 恒指实例？
4. `created` 里为什么拿不到真实 DOM？
5. 数据变化后的更新链路是什么？

## 易错清单

- 在 created 里操作 DOM，拿到 undefined。
- 以为代理只是简单赋值，忽略 observe 建立响应式这一步。
- 把 beforeMount 当挂载完成，实际 DOM 还没插入。
- 认为 this 指向取决于调用方式，忽略初始化时的 bind。

## 举一反三

- 数据请求：放 created 或 mounted，按是否需要 DOM 决定。
- 事件监听：mounted 里注册，beforeDestroy 里移除。
- 响应式补充：created 后新增属性要用 $set 才能被观察。
- 调试技巧：在各钩子打印实例状态，观察初始化顺序。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-vue-master/frontend-interview-vue-master/06. 生命周期详解/课堂代码/伪代码.js`**

```javascript
function Vue(options) {
  var data = options.data();
  observe(data); // 变成响应式数据
  var methods = options.methods;
  Object.defineProperty(this, "a", {
    get() {
      return data.a;
    },
    set(val) {
      data.a = val;
    },
  });

  Object.entries(methods).forEach(([methodName, fn]) => {
    this[methodName] = fn.bind(this);
  });

  var updateComponent = () => {
    this._update(this._render());
  };

  new Watcher(updateComponent);
}

new Vue(vnode.componentOptions);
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

**`frontend-element-source-master/frontend-element-source-master/9.a.准备工作/jest.config.js`**

```javascript
module.exports = {
  moduleFileExtensions: [
    'js',
    'jsx',
    'json',
    'vue',
  ],
  transform: {
    '^.+\\.vue$': 'vue-jest',
    '.+\\.(css|styl|less|sass|scss|svg|png|jpg|ttf|woff|woff2)$': 'jest-transform-stub',
    '^.+\\.jsx?$': 'babel-jest',
  },
  transformIgnorePatterns: [
    '/node_modules/',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@element/(.*)$': '<rootDir>/src/components/element/$1',
  },
  snapshotSerializers: [
    'jest-serializer-vue',
  ],
  testMatch: [
    '**/tests/unit/**/*.spec.(js|jsx|ts|tsx)|**/__tests__/*.(js|jsx|ts|tsx)',
  ],
  testURL: 'http://localhost/',
  watchPlugins: [
    'jest-watch-typeahead/filename',
    'jest-watch-typeahead/testname',
  ],
};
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

**`frontend-element-source-master/frontend-element-source-master/8.c.测试Link组件/jest.config.js`**

```javascript
module.exports = {
  moduleFileExtensions: [
    'js',
    'jsx',
    'json',
    'vue',
  ],
  transform: {
    '^.+\\.vue$': 'vue-jest',
    '.+\\.(css|styl|less|sass|scss|svg|png|jpg|ttf|woff|woff2)$': 'jest-transform-stub',
    '^.+\\.jsx?$': 'babel-jest',
  },
  transformIgnorePatterns: [
    '/node_modules/',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@element/(.*)$': '<rootDir>/src/components/element/$1',
  },
  snapshotSerializers: [
    'jest-serializer-vue',
  ],
  testMatch: [
    '**/tests/unit/**/*.spec.(js|jsx|ts|tsx)|**/__tests__/*.(js|jsx|ts|tsx)',
  ],
  testURL: 'http://localhost/',
  watchPlugins: [
    'jest-watch-typeahead/filename',
    'jest-watch-typeahead/testname',
  ],
};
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

⬅️ 上一篇：[diff](/2026/12/05/duiyi/1779-interview-m08-005/) ｜ 下一篇：[你不知道的computed](/2026/12/05/duiyi/1781-interview-m08-007/) ➡️ ｜ 返回模块 ｜ 所属合集
