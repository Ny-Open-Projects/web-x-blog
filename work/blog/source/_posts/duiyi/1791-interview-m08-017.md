---
disableNunjucks: true
title: "更多命令"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 更多命令
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 8 分钟 ｜ **篇目**：1791 / 2037

**导语**：Vue CLI 两个补充命令——**vue ui**（图形化工程管理）与 **vue add**（插件安装+样板代码生成）。作者本人偏爱命令行，但工作里有人用，认识即可。

## 本篇路线

- vue ui：界面管理工程
- 界面创建流程
- 工程管理四面板
- vue add：插件一键化
- 使用取舍

## 一、vue ui

全局安装 Vue CLI 后可用。启动一个界面服务器（**8080 端口**），浏览器打开：

- 罗列当前已有的 Vue 工程；
- 可导入现有工程，也可**导航式创建**——内部调的还是 `vue create`，只是换成界面问答：工程名 → 包管理器（npm）→ 是否初始化 git → 是否覆盖已存在目录 → 预设（手动/Babel-only 等已保存预设，可存新预设）→ Vue 版本（2.x）。

## 二、创建后的管理面板

创建完成进入工程管理：

| 面板 | 内容 |
|---|---|
| **插件** | 默认两个：cli-service（serve/build 命令的载体，必备）+ babel 预设（JS 降级） |
| **依赖** | 现有依赖列表，可删可装——搜 vue-router 点安装即可 |
| **配置** | publicPath、outputDirectory 等工程配置 |
| **任务** | 界面化跑 serve / build，带输出窗口与打包分析 |

体验结论：这些操作命令行往往更快——**按个人习惯选**。

## 三、vue add

常规装 Vue Router：`npm i vue-router` + 手写样板代码（新建 router 目录、index.js、导入注册）。「样板代码」= 固定套路、逃不出套路的代码。

`vue add @vue/router` 一条搞定：

1. 会提示先 **git 提交**（未提交会警告）；
2. 安装 vue-router + 新建 router 目录 + 生成样板代码；
3. 询问是否使用 history 模式；
4. **main.js 自动导入注册**。

`vue add vuex` 同理：安装 + 生成 store 目录样板 + 自动接入。

## 常见疑问

- **`vue ui` 是什么？** 图形化的项目创建和管理面板，用导航式操作代替命令行——选择配置、装插件、跑任务都能点鼠标完成，按个人习惯选即可。
- **创建后的管理面板能做什么？** 集中管理插件、依赖、配置和任务；装了插件后 `main.js` 自动导入注册，不用手动改入口文件。
- **`vue add` 做什么？** 一键安装并调用 Vue CLI 插件——比 `npm install` 多了「自动配置」这一步，装完插件直接可用。
- **命令行和图形界面怎么选？** 熟练后命令行更快更可控，新手用 `vue ui` 更直观；两者底层一致，按习惯选，不必纠结。

## 本篇要点

- **vue ui**：8080 端口图形化工程管理（创建/插件/依赖/配置/任务），内部仍是 vue create
- 插件面板的 cli-service 是 serve/build 的必备载体
- **vue add** = 安装插件 + 生成目录样板代码 + main.js 自动注册
- vue add 前建议先 git 提交
- 两者都属可选习惯类工具，认识即可

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-vue-ssr-master/frontend-vue-ssr-master/04. 路由处理与数据预取/webpack/webpack.base.js`**

```javascript
const { resolve } = require('path');
const { VueLoaderPlugin } = require('vue-loader');

module.exports = {
  output: {
    filename: '[name].bundle.js',
    path: resolve('./dist'),
    publicPath: '/'
  },
  module: {
    rules: [
      {
        test: /.vue$/,
        use: 'vue-loader',
      },
      {
        test: /.js$/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env']
          }
        },
        exclude: /node_modules/
      },
      {
        test: /.css$/,
        use: ['vue-style-loader', 'css-loader']
      }
    ]
  },
  plugins: [
    new VueLoaderPlugin(),
  ]
}
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/03. SSR环境搭建/webpack/webpack.base.js`**

```javascript
const { resolve } = require('path');
const { VueLoaderPlugin } = require('vue-loader');

module.exports = {
  output: {
    filename: '[name].bundle.js',
    path: resolve('./dist'),
    publicPath: '/'
  },
  module: {
    rules: [
      {
        test: /.vue$/,
        use: 'vue-loader',
      },
      {
        test: /.js$/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env']
          }
        },
        exclude: /node_modules/
      },
      {
        test: /.css$/,
        use: ['vue-style-loader', 'css-loader']
      }
    ]
  },
  plugins: [
    new VueLoaderPlugin(),
  ]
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

**`frontend-element-source-master/frontend-element-source-master/9.a.准备工作/public/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width,initial-scale=1.0">
    <link rel="icon" href="<%= BASE_URL %>favicon.ico">
    <title>duyi-elementui</title>
  </head>
  <body>
    <noscript>
      <strong>We're sorry but duyi-elementui doesn't work properly without JavaScript enabled. Please enable it to continue.</strong>
    </noscript>
    <div id="app"></div>
    <!-- built files will be auto injected -->
  </body>
</html>
```

**`frontend-element-source-master/frontend-element-source-master/8.c.测试Link组件/public/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width,initial-scale=1.0">
    <link rel="icon" href="<%= BASE_URL %>favicon.ico">
    <title>duyi-elementui</title>
  </head>
  <body>
    <noscript>
      <strong>We're sorry but duyi-elementui doesn't work properly without JavaScript enabled. Please enable it to continue.</strong>
    </noscript>
    <div id="app"></div>
    <!-- built files will be auto injected -->
  </body>
</html>
```

**`frontend-element-source-master/frontend-element-source-master/8.b.编写Link组件功能/public/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width,initial-scale=1.0">
    <link rel="icon" href="<%= BASE_URL %>favicon.ico">
    <title>duyi-elementui</title>
  </head>
  <body>
    <noscript>
      <strong>We're sorry but duyi-elementui doesn't work properly without JavaScript enabled. Please enable it to continue.</strong>
    </noscript>
    <div id="app"></div>
    <!-- built files will be auto injected -->
  </body>
</html>
```

**`frontend-element-source-master/frontend-element-source-master/8.a.准备工作/public/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width,initial-scale=1.0">
    <link rel="icon" href="<%= BASE_URL %>favicon.ico">
    <title>duyi-elementui</title>
  </head>
  <body>
    <noscript>
      <strong>We're sorry but duyi-elementui doesn't work properly without JavaScript enabled. Please enable it to continue.</strong>
    </noscript>
    <div id="app"></div>
    <!-- built files will be auto injected -->
  </body>
</html>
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

⬅️ 上一篇：[更多配置](/2026/12/05/duiyi/1790-interview-m08-016/) ｜ 下一篇：[嵌套路由](/2026/12/05/duiyi/1792-interview-m08-018/) ➡️ ｜ 返回模块 ｜ 所属合集
