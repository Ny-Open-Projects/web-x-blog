---
disableNunjucks: true
title: "其他API"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 其他API
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 26 分钟 ｜ **篇目**：1788 / 2037

**导语**：Vue 其他 API 速览——99% 的时间用不到，但要知道有这些东西。三组：**Vue.config 全局配置**（silent/optionMergeStrategies/errorHandler/ignoredElements/keyCodes…）、**全局 API**（**use 插件=运行 install(Vue, options)**、compile 需完整版、Vue.extend 是组件注册的底层）、**冷门选项与指令**（propsData/renderError/errorCaptured/inheritAttrs/v-pre/v-cloak/v-once）。

## 本篇路线

- **全局配置 Vue.config**：
  - **silent**（默认 false）：true 后不再打印日志/警告（如 props 类型不匹配）
  - **optionMergeStrategies**（混合策略）：mixin 与组件同名 created **默认钩子两个都运行**——可自定义（**钩子要求返回数组**；**mixin 没写时是 undefined 要判断**）
  - **devtools**：调试工具开关（默认 true，生产版 false）
  - **errorHandler**：**运行中所有错误都会运行它**——一般**发到服务器记日志**
  - **warnHandler**：警告信息，同理
  - **ignoredElements**：不在 Vue 元素列表的自定义标签（my-l）会被**当组件找、找不到报错**——加入列表（数组/正则）后**按自定义标签渲染不报错**
  - **keyCodes**：自定义键盘修饰符——keyCodes.v = 86 → @keydown.v
  - **performance**：devtools 性能调优开关（很少用）
  - **productionTip**：控制「当前是开发模式」提示——Vue CLI 打包自动生产模式，设 false 不显示
- **全局 API**：
  - **Vue.use(插件)**：插件=**提供 install 方法的对象**——use 时运行 install，**第一参数 Vue 构造函数、第二参数 use 时传的配置**；install 里啥都能干：**Vue.prototype.myMethod（全实例都有）、注册全局组件/混合/filter**（**注册全局要有底：影响所有组件**）
  - **Vue.compile**：模板字符串编译成 render 函数——**只在完整版可用**；**Vue CLI 预编译 → 打包结果不含编译代码（非完整版）→ 用不了**；要动态编译需 **runtimeCompiler: true**（默认 false，开了打包变大）
  - **Vue.observable**：对象深度变响应式（getter 依赖收集 / setter 派发更新）
  - **Vue.version**：版本号字符串
  - **Vue.extend**：组件配置 → **生成继承自 Vue 的构造函数**——**所有注册的组件内部都是 extend 生成的**（所以 Vue 组件和 Vue 差不多）
- **冷门选项**：
  - **propsData**：手动 new 组件构造函数（extend 场景）时传 props——**测试场景**用
  - **renderError**：render 报错时转而运行它（错误对象+h）渲染错误信息
  - **errorCaptured**：捕获**子孙组件（后代）**错误的生命周期钩子
  - **extends 与 mixin 实际一样**：mixin 可数组（使用多个）、extends 单个（继承单根性）——**都遵循混合策略**
  - **inheritAttrs**：声明了 a/b 却多传 c → **c 默认跑到根元素上做 attribute**；设 false 不去
  - **comments**：模板注释要不要编译进去（默认 false）
- **冷门指令**：
  - **v-pre**：**跳过该元素和子元素的编译**——原样显示（{{ data }} 原样输出）；提高编译效率
  - **v-cloak**：**没用 Vue CLI 预编译时**，页面先渲染 {{ }} 再替换（闪一下）——编译前加属性、编译后移除 → CSS `[v-cloak] {display: none}` 先隐藏
  - **v-once**：只渲染一次，之后视为静态内容不再对比重渲染
- 内置组件（component/transition/keep-alive/slot）之前都讲过

## 一、全局配置 Vue.config

**silent**（默认 false）：设 true 后**控制台不再打印日志和警告**——比如 props 声明 number 却传了 string 的那些警告就没了。

**optionMergeStrategies（混合策略）**：mixin 混入与组件有同名选项时用谁的？**生命周期钩子的默认策略是两个都运行**（mixin 的 created 和组件的 created 都跑）。可以改：

```js
Vue.config.optionMergeStrategies.created = (parent, child) => {
  if (!parent) return child
  if (!child) return parent
  return [child]        // 钩子要求返回数组（依次运行）；只返回自己的就只跑自己的
}
```

**两个细节**：钩子策略**要求返回数组**；**有些组件没混入（parent 是 undefined）、有些自己没写（child 是 undefined）——都要判断**。**这是全局配置，影响所有组件**。

**errorHandler / warnHandler**：**运行过程中发生的所有错误都会运行 errorHandler**（参数：错误对象、组件、错误信息）——一般用它**把错误发送到服务器记日志**（记录用户使用时发生了什么错误）；warnHandler 处理警告，同理。

**ignoredElements**：Vue 定义了很多原生元素（div/span/a/h1…）；**不在列表的自定义标签（如 my-l）会被当成组件去找，找不到就报错**。把这个配置加入列表（**数组或正则**）——模板里用它时按**自定义标签**渲染（浏览器本身支持自定义标签），不报错。

**keyCodes**：自定义键盘事件修饰符——`Vue.config.keyCodes.v = 86` 后就能写 @keydown.v（键盘码 86 才触发）。

**productionTip**：控制「你当前运行的是开发模式，部署请用生产模式」那段提示——**Vue CLI 打包时自动变成生产模式**，设 false 不显示即可。

## 二、全局 API

**插件与 Vue.use**：插件没什么神奇——**一个提供 install 方法的对象**：

```js
const myPlugin = {
  install(Vue, options) {      // use 时运行；Vue=构造函数，options=use 时传的配置
    Vue.prototype.myMethod = () => {}   // 所有实例都有这个方法了
    // 也可注册全局组件/混合/filter——影响所有组件，心里要有底
  }
}
Vue.use(myPlugin, { /* 配置随便传 */ })
```

**Vue.compile**：把**模板字符串编译成 render 函数**——**只在完整版可用**。**Vue CLI 有预编译**：打包时组件直接编译成 render 函数，运行时没有模板、不需要编译——所以**打包结果不含编译代码（非完整版），compile 用不了**。真要运行时动态编译：vue.config.js 配 **runtimeCompiler: true**（默认 false，开了打包结果变大）。

**Vue.observable**：把对象变成**响应式**——深度遍历重新定义属性：**getter 里做依赖收集、setter 里做派发更新**。

**Vue.extend**：传入组件配置 → **生成一个继承自 Vue 的构造函数**。**Vue 里所有注册的组件，内部都是用 extend 生成构造函数的**——所以「Vue 组件」和 Vue 本身差不多，就是继承出来的。

## 三、冷门选项

- **propsData**：手动通过构造函数创建组件实例（extend 场景）时传 props 用——**测试场景**常用
- **renderError**：render 渲染报错时，**转而运行它**（参数：错误对象 + h）渲染错误信息
- **errorCaptured**：生命周期钩子——捕获**子孙组件（子组件或子组件的子组件）**的错误
- **extends vs mixin**：**实际上一样**（都遵循混合策略、都能改策略）；语义差别——mixin 可配数组（使用多个功能）、extends 只能单个（继承有单根性）
- **inheritAttrs**：组件声明了 a、b 两个 props，使用时多传了 c——**c 默认会跑到组件根元素上做一个 attribute**（继承 attribute）；设 false 就不去
- **comments**：模板里的注释要不要编译进产物（默认 false 不编译）

## 四、冷门指令

- **v-pre**：**跳过该元素和它的子元素的编译过程**——写啥显示啥（{{ data }} 原样输出）；能提高一点编译效率（**Vue CLI 预编译后意义不大**）
- **v-cloak**：**解决没用 Vue CLI（传统工程直接引 vue.js）时闪一下的问题**——浏览器先渲染出 {{ }}，Vue 编译挂载后才替换。**编译完成前元素带 v-cloak 属性、完成后移除** → 配 CSS `[v-cloak] { display: none }` 先隐藏，避免看到花括号
- **v-once**：**只渲染元素和组件一次**——之后的重新渲染视它为静态内容，**不再对比、不再重渲染**

## 本篇要点

- **config**：silent 关警告；**混合策略可改（钩子返回数组、undefined 要判）**；**errorHandler 发日志**；ignoredElements 放行自定义标签；keyCodes 自定义修饰符
- **插件 = install(Vue, options)**；**compile 要完整版**（CLI 预编译后不可用，runtimeCompiler 可开）；**Vue.extend 是组件注册的底层**
- **propsData 测试场景**；**errorCaptured 捕后代错误**；**inheritAttrs 多余属性落根元素**
- **v-pre 跳编译 / v-cloak 防闪烁（配 display:none）/ v-once 只渲染一次**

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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/05. vue-cli3构建SSR/.eslintrc.js`**

```javascript
module.exports = {
  root: true,
  env: {
    node: true
  },
  'extends': [
    'plugin:vue/essential',
    'eslint:recommended'
  ],
  parserOptions: {
    parser: 'babel-eslint'
  },
  rules: {
    'no-console': process.env.NODE_ENV === 'production' ? 'warn' : 'off',
    'no-debugger': process.env.NODE_ENV === 'production' ? 'warn' : 'off'
  }
}
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/10. nuxt-generate/components/Tutorial.vue`**

```markup
<!-- Please remove this file from your project -->
<template>
  <div class="relative flex items-top justify-center min-h-screen bg-gray-100 sm:items-center sm:pt-0">
    <link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.1.2/dist/tailwind.min.css" rel="stylesheet">
    <div class="max-w-4xl mx-auto sm:px-6 lg:px-8">
      <a class="flex justify-center pt-8 sm:pt-0" href="https://nuxtjs.org" target="_blank">
        <svg width="218" height="45" viewBox="0 0 159 30" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M55.5017 6.81866H60.1727L70.0719 22.9912V6.81866H74.3837V29.7345H69.7446L59.8135 13.5955V29.7345H55.5017V6.81866Z" fill="#003543" /> <path d="M93.657 29.7344H89.6389V27.1747C88.7241 28.9761 86.8628 29.9904 84.5113 29.9904C80.7869 29.9904 78.3684 27.3059 78.3684 23.4423V13.2339H82.3865V22.5976C82.3865 24.8566 83.7594 26.4276 85.8171 26.4276C88.0712 26.4276 89.6389 24.6598 89.6389 22.2377V13.2339H93.657V29.7344Z" fill="#003543" /> <path d="M107.64 29.7344L103.784 24.2342L99.9291 29.7344H95.6492L101.596 21.1242L96.1074 13.2339H100.485L103.784 17.9821L107.051 13.2339H111.461L105.94 21.1242L111.886 29.7344H107.64Z" fill="#003543" /> <path d="M120.053 8.25848V13.2339H124.627V16.6063H120.053V24.7974C120.053 25.0725 120.162 25.3363 120.356 25.531C120.55 25.7257 120.813 25.8353 121.087 25.8357H124.627V29.728H121.98C118.386 29.728 116.035 27.6323 116.035 23.9687V16.6095H112.801V13.2339H114.83C115.776 13.2339 116.327 12.6692 116.327 11.7349V8.25848H120.053Z" fill="#003543" /> <path d="M134.756 24.5446V6.81866H139.066V23.1864C139.066 27.6067 136.943 29.7345 133.349 29.7345H128.332V25.8421H133.461C133.804 25.8421 134.134 25.7054 134.377 25.4621C134.619 25.2188 134.756 24.8888 134.756 24.5446Z" fill="#003543" /> <path d="M141.649 22.0409H145.799C146.029 24.6006 147.728 26.2308 150.472 26.2308C152.923 26.2308 154.623 25.2501 154.623 23.2199C154.623 18.3085 142.331 21.7129 142.331 12.9395C142.334 9.17515 145.568 6.55945 150.215 6.55945C155.05 6.55945 158.317 9.34153 158.516 13.6306H154.388C154.193 11.6341 152.632 10.2918 150.207 10.2918C147.953 10.2918 146.548 11.3397 146.548 12.9427C146.548 18.0173 159 14.2226 159 23.1576C159 27.4131 155.504 30 150.474 30C145.279 30 141.882 26.8563 141.654 22.0441" fill="#003543" /> <path d="M24.7203 29.704H41.1008C41.6211 29.7041 42.1322 29.5669 42.5828 29.3061C43.0334 29.0454 43.4075 28.6704 43.6675 28.2188C43.9275 27.7672 44.0643 27.2549 44.0641 26.7335C44.0639 26.2121 43.9266 25.6999 43.6662 25.2485L32.6655 6.15312C32.4055 5.70162 32.0315 5.32667 31.581 5.06598C31.1305 4.8053 30.6195 4.66805 30.0994 4.66805C29.5792 4.66805 29.0682 4.8053 28.6177 5.06598C28.1672 5.32667 27.7932 5.70162 27.5332 6.15312L24.7203 11.039L19.2208 1.48485C18.9606 1.03338 18.5864 0.658493 18.1358 0.397853C17.6852 0.137213 17.1741 0 16.6538 0C16.1336 0 15.6225 0.137213 15.1719 0.397853C14.7213 0.658493 14.3471 1.03338 14.0868 1.48485L0.397874 25.2485C0.137452 25.6999 0.000226653 26.2121 2.8053e-07 26.7335C-0.000226092 27.2549 0.136554 27.7672 0.396584 28.2188C0.656614 28.6704 1.03072 29.0454 1.48129 29.3061C1.93185 29.5669 2.44298 29.7041 2.96326 29.704H13.2456C17.3195 29.704 20.3239 27.9106 22.3912 24.4118L27.4102 15.7008L30.0986 11.039L38.1667 25.0422H27.4102L24.7203 29.704ZM13.0779 25.0374L5.9022 25.0358L16.6586 6.36589L22.0257 15.7008L18.4322 21.9401C17.0593 24.2103 15.4996 25.0374 13.0779 25.0374Z" fill="#00DC82" /></svg>
      </a>
      <div class="mt-8 bg-white overflow-hidden shadow sm:rounded-lg p-6">
        <h2 class="text-2xl leading-7 font-semibold">
          Welcome to your Nuxt Application
        </h2>
        <p class="mt-3 text-gray-600">
          We recommend you take a look at the <a href="https://nuxtjs.org" target="_blank" class="text-green-500 hover:underline">Nuxt documentation</a>, whether you are new or have previous experience with the framework.<br>
        </p>
        <p class="mt-4 pt-4 text-gray-800 border-t border-dashed">
          To get started, remove <code class="bg-gray-100 text-sm p-1 rounded border">components/Tutorial.vue</code> and start coding in <code class="bg-gray-100 text-sm p-1 rounded border">pages/index.vue</code>. Have fun!
        </p>
      </div>
      <div class="flex justify-center pt-4 space-x-2">
        <a href="https://github.com/nuxt/nuxt.js" target="_blank"><svg
          class="w-6 h-6 text-gray-600 hover:text-gray-800"
          xmlns="http://www.w3.org/2000/svg"
          xmlns:xlink="http://www.w3.org/1999/xlink"
          aria-hidden="true"
          role="img"
          width="32"
          height="32"
          preserveAspectRatio="xMidYMid meet"
          viewBox="0 0 24 24"
        ><path d="M12 2.247a10 10 0 0 0-3.162 19.487c.5.088.687-.212.687-.475c0-.237-.012-1.025-.012-1.862c-2.513.462-3.163-.613-3.363-1.175a3.636 3.636 0 0 0-1.025-1.413c-.35-.187-.85-.65-.013-.662a2.001 2.001 0 0 1 1.538 1.025a2.137 2.137 0 0 0 2.912.825a2.104 2.104 0 0 1 .638-1.338c-2.225-.25-4.55-1.112-4.55-4.937a3.892 3.892 0 0 1 1.025-2.688a3.594 3.594 0 0 1 .1-2.65s.837-.262 2.75 1.025a9.427 9.427 0 0 1 5 0c1.912-1.3 2.75-1.025 2.75-1.025a3.593 3.593 0 0 1 .1 2.65a3.869 3.869 0 0 1 1.025 2.688c0 3.837-2.338 4.687-4.563 4.937a2.368 2.368 0 0 1 .675 1.85c0 1.338-.012 2.413-.012 2.75c0 .263.187.575.687.475A10.005 10.005 0 0 0 12 2.247z" fill="currentColor" /></svg></a>
        <a href="https://twitter.com/nuxt_js" target="_blank"><svg
          class="w-6 h-6 text-gray-600 hover:text-gray-800"
          xmlns="http://www.w3.org/2000/svg"
          xmlns:xlink="http://www.w3.org/1999/xlink"
          aria-hidden="true"
          role="img"
          width="32"
          height="32"
          preserveAspectRatio="xMidYMid meet"
          viewBox="0 0 24 24"
        ><path d="M22.46 6c-.77.35-1.6.58-2.46.69c.88-.53 1.56-1.37 1.88-2.38c-.83.5-1.75.85-2.72 1.05C18.37 4.5 17.26 4 16 4c-2.35 0-4.27 1.92-4.27 4.29c0 .34.04.67.11.98C8.28 9.09 5.11 7.38 3 4.79c-.37.63-.58 1.37-.58 2.15c0 1.49.75 2.81 1.91 3.56c-.71 0-1.37-.2-1.95-.5v.03c0 2.08 1.48 3.82 3.44 4.21a4.22 4.22 0 0 1-1.93.07a4.28 4.28 0 0 0 4 2.98a8.521 8.521 0 0 1-5.33 1.84c-.34 0-.68-.02-1.02-.06C3.44 20.29 5.7 21 8.12 21C16 21 20.33 14.46 20.33 8.79c0-.19 0-.37-.01-.56c.84-.6 1.56-1.36 2.14-2.23z" fill="currentColor" /></svg></a>
      </div>
    </div>
  </div>
</template>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/10. nuxt-generate/components/NuxtLogo.vue`**

```markup
<template>
  <svg class="nuxt-logo" viewBox="0 0 45 30" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M24.7203 29.704H41.1008C41.6211 29.7041 42.1322 29.5669 42.5828 29.3061C43.0334 29.0454 43.4075 28.6704 43.6675 28.2188C43.9275 27.7672 44.0643 27.2549 44.0641 26.7335C44.0639 26.2121 43.9266 25.6999 43.6662 25.2485L32.6655 6.15312C32.4055 5.70162 32.0315 5.32667 31.581 5.06598C31.1305 4.8053 30.6195 4.66805 30.0994 4.66805C29.5792 4.66805 29.0682 4.8053 28.6177 5.06598C28.1672 5.32667 27.7932 5.70162 27.5332 6.15312L24.7203 11.039L19.2208 1.48485C18.9606 1.03338 18.5864 0.658493 18.1358 0.397853C17.6852 0.137213 17.1741 0 16.6538 0C16.1336 0 15.6225 0.137213 15.1719 0.397853C14.7213 0.658493 14.3471 1.03338 14.0868 1.48485L0.397874 25.2485C0.137452 25.6999 0.000226653 26.2121 2.8053e-07 26.7335C-0.000226092 27.2549 0.136554 27.7672 0.396584 28.2188C0.656614 28.6704 1.03072 29.0454 1.48129 29.3061C1.93185 29.5669 2.44298 29.7041 2.96326 29.704H13.2456C17.3195 29.704 20.3239 27.9106 22.3912 24.4118L27.4102 15.7008L30.0986 11.039L38.1667 25.0422H27.4102L24.7203 29.704ZM13.0779 25.0374L5.9022 25.0358L16.6586 6.36589L22.0257 15.7008L18.4322 21.9401C17.0593 24.2103 15.4996 25.0374 13.0779 25.0374Z" fill="#00DC82" />
  </svg>
</template>

<style>
.nuxt-logo {
  height: 180px;
}
</style>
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

**`frontend-element-source-master/frontend-element-source-master/1.b.关于css/BEM.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="ie=edge">
  <title>Document</title>
  <style>
    .box {
      display: flex;
      margin-bottom: 20px;
      padding: 20px ;
    }

    .box--red {
      background-color: red;
    }

    .box--yellow {
      background-color: yellow;
    }

    .box .box__input {
      width: 400px;
      height: 30px;
      border-color: #ccc;
      border-width: 1px;
      outline: none;
    }

    .box .box__btn {
      width: 100px;
      background-color: #38f;
      color: #fff;
      border: none;
      outline: none;
    }
  </style>
</head>
<body>
  <div class="box">
    <input type="text" class="box__input">
    <button class="box__btn">百度一下</button>
  </div>

  <div class="box box--red">
    <input type="text" class="box__input">
    <button class="box__btn">百度一下</button>
  </div>

  <div class="box box--yellow">
    <input type="text" class="box__input">
    <button class="box__btn">百度一下</button>
  </div>
</body>
</html>
```

**`frontend-element-source-master/frontend-element-source-master/9.a.准备工作/.eslintrc.js`**

```javascript
module.exports = {
  root: true,
  env: {
    node: true,
  },
  extends: [
    'plugin:vue/essential',
    '@vue/airbnb',
  ],
  rules: {
    'no-console': process.env.NODE_ENV === 'production' ? 'error' : 'off',
    'no-debugger': process.env.NODE_ENV === 'production' ? 'error' : 'off',
  },
  parserOptions: {
    parser: 'babel-eslint',
  },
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

⬅️ 上一篇：[长列表优化](/2026/12/05/duiyi/1787-interview-m08-013/) ｜ 下一篇：[模式和环境变量](/2026/12/05/duiyi/1789-interview-m08-015/) ➡️ ｜ 返回模块 ｜ 所属合集
