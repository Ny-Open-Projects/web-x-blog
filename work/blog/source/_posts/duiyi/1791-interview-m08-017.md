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

## 正文

### 一、vue ui

全局安装 Vue CLI 后可用。启动一个界面服务器（**8080 端口**），浏览器打开：

- 罗列当前已有的 Vue 工程；
- 可导入现有工程，也可**导航式创建**——内部调的还是 `vue create`，只是换成界面问答：工程名 → 包管理器（npm）→ 是否初始化 git → 是否覆盖已存在目录 → 预设（手动/Babel-only 等已保存预设，可存新预设）→ Vue 版本（2.x）。

### 二、创建后的管理面板

创建完成进入工程管理：

| 面板 | 内容 |
|---|---|
| **插件** | 默认两个：cli-service（serve/build 命令的载体，必备）+ babel 预设（JS 降级） |
| **依赖** | 现有依赖列表，可删可装——搜 vue-router 点安装即可 |
| **配置** | publicPath、outputDirectory 等工程配置 |
| **任务** | 界面化跑 serve / build，带输出窗口与打包分析 |

体验结论：这些操作命令行往往更快——**按个人习惯选**。

### 三、vue add

常规装 Vue Router：`npm i vue-router` + 手写样板代码（新建 router 目录、index.js、导入注册）。「样板代码」= 固定套路、逃不出套路的代码。

`vue add @vue/router` 一条搞定：

1. 会提示先 **git 提交**（未提交会警告）；
2. 安装 vue-router + 新建 router 目录 + 生成样板代码；
3. 询问是否使用 history 模式；
4. **main.js 自动导入注册**。

`vue add vuex` 同理：安装 + 生成 store 目录样板 + 自动接入。

## 本篇要点

- **vue ui**：8080 端口图形化工程管理（创建/插件/依赖/配置/任务），内部仍是 vue create
- 插件面板的 cli-service 是 serve/build 的必备载体
- **vue add** = 安装插件 + 生成目录样板代码 + main.js 自动注册
- vue add 前建议先 git 提交
- 两者都属可选习惯类工具，认识即可

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

这一块，简单的聊一聊关于可丽里边另外两个有意思的命令。 这两个命令，反正我是不太喜欢用的，你可以自己看情况来吧。 不是说它有有什么不好，只是一个人习惯的问题。 因为我看到有人在用，那我就说一下吧。
第一个命令叫做是 view ui，如果说你全局安装了 view，view 之后，那么就会有这么一个命令，view ui。 那么这个，是打开一个。 打开一个服务器，它会有个服务器监听八零八千端口。 那么你去访问它的话，它就会有这么一个东西，一个界面。
其实它在做什么事情？ 就是以一个界面的形式帮你管理你的工程。 就是其实你用不用它都无所谓，就是相当于是啥？ 比方说目前给观察一下吧，目前它罗列出来你目前有的无忧工程，那目前一个都没有。
那么你这里可以去创建，也可以导入现有的无忧工程，它就是一个管理的作用。 比方说我这里去创建一个吧。 我这边，去让你去选择一个目录，比方说我就随便选择一个吧，选择一个，这太麻烦了吧，这个，选择在哪儿？ 后期，五幺二，这么多命令，课堂代码，总之你选择一个目录吧，然后这边点有个按钮，点击创建一个新的工程在这里。
然后它就会一个导航的形式来帮助你创建工程，就起这么个目的，就相当于是替代了那个 view create 这个命令
那个其实它内部也就是用那个命令在创建工程，然后让你去取一个文件夹的名字，也就是工程的名字，就这么吧。
然后问你用用什么样的包管理器？
我就用 NPM。 下边有一些选项，选项这个就这里的就是要不要初始化为一个 Git，因为我整个工程都放到 Git 里边，我就不初始化了。 你根据自己的需要来弄就行了。 ，第一个这个是表示说什么意思？
如果说这个目录已经存在的话，那么要不要覆盖它？ ，它默认不覆盖。 这个要不要就是生应该啥意思？ 应该是生成一个生成一个初始的结构，要不要生成一个初始要不要去掉初始结构？
就这么个意思，根据自己的需要来吧。 点下一个，下一个呢就是问你一些预设。 这个预设呢其实就是用那个 Vue Creator 那个创建命令的时候，它就会弹出来这么一个选项？ ，根据你自己的需要，比方说之前是用什么方式？
用这个 menu，就是手动的方式。 当然，这个方这些方式都可以保存为一个新的预设。 我这里保存了一个，就是只有 babel 没有其他东西。 那么我也可以手动选择，手动选择吧，点下一个。
要不要选择无油的版本？ 要不要使用 babel ？ 下面，可以有些选项， lint 我不要了。 ，然后就下一个，然后让你选择无油的版本，我就选择二点 x 。
创建一个工程，然后给工给这个工程，给要不要给这个预设取个名字？ 如果说你不需要取，就是如果说取了名字的话，你目前的选择呢就会保存成一个预设。 ，你不取名字的话，那就是 continue without saving ，不不保存任何的预设。 点击就完了，那他就帮你创建工程在这里，就这么简单。
这就是这个 Vue UI 的命令，可以看看一下吧。 那它创建完成之后，创建完成之后，实际上他会给你提供一个界面。 让你管理这个工程的依赖，帮你去运行一些命令，就起这么一个作用。 就是我觉得还没有那个在控制台里边打那个打命令快一点。
让它创建，就创建过后它就是这个样子。 稍等一下，安装依赖，然后生成一些这些东西都一样的，实际上是一样的创建好了，创建好了过后它就会进入这个工程。 其实你可以在这里呢点击 Vue Project Manager。 可以看到，一回到这个界面，可以看到目前呢有个无油的工程，OK，那么这里呢可以点击进去，点进去过后，它有个欢迎界面，这个欢迎界面呢其实也没什么没什么用，然后下边有个插件，目前用了哪两个插件？
目前呢就是这两个插件，这个插件啥意思？ 这个插件就是无油颗粒的插件。 尽管呢我不太喜欢用那个无油颗粒的插件，还默认给你安装了一个无油颗粒service，就是启动那个无油serve那个命令的，以及启动打包命令的，这个是必须要安装的。 另外，是一个关于 Bible 的映射预设，是一个插件。
这个插件，它就是做了，它就是内置的一些 Bible 的预设，然后给你形成一个新的 Bible 预设，用来做降级、JS 的降级处理。
然后这边，可以看到目前的一些依赖，目前依赖哪些东西，你可以在这里删除，也可以在这里呢点击这个安装一个新的依赖，你可以搜搜索一下，比方说 Vue Router？
你可以在这里直接安装一个新的依赖，选中它然后安装就完 OK 了。 其实还没有用命令行打打出来快。
然后 config ，目前的一些配置，那么这个配置，你可以在这里，workflow 里边儿一些配置，public path 你看到没？
output directory？ 这些可以配置的。
然后这边有一些相当于是命令，运行 server 命令，运行 build 的命令，比方说这里 server 命令运行一下吧，run task ，运行出来了，它这里在运行，打包，运行出来了，运行出来了，可以在这里 output 里边可以看到，目前运行的一个效果，那么也可以在这里点击
就进去了？ 就这么简单，没有什么特别复杂的。 这里给有一个分析，运行的一些时间，打包出来的结果，好，其他就没啥了然后这里可以停止，好，停止就OK了。 那么这是关于这个u u i这个命令，它可以给你启动这么一个界面，可以帮帮助你管理，根据自己的习惯吧。
你如果说你喜欢的话，就可以用。 另外一个命令呢是这个命令，停止了。 回到这个demo这边打开。 另外一个命令呢叫做 Vue add，这个命令呢倒是也有点意思。
比方说现在要使用 Vue Router，那么一般来说怎么做的？ 使用 npm i 去安装一个 Vue Router？ 那么安装好了过后，去写一些模板代码，什么叫模板样板代码？ 什么叫样板代码？
就是一些固定的，基本上逃不出这个套路的代码，就是新建一个 Router，然后呢这里边写上一个 index 的解释，然后这边去导入它？ 去使用。 ，如果说你觉得这一块你自己手写起来比较繁琐，那么你可以用这种方式。 Viu里边提供了一个命令叫a add，添加，添加什么？
添加一个Viu颗粒的插件，那么这里边就选择使用it viu啊斜杠rotor，添加一下这个rotor插件。 那么其实它就是帮你来做这些事情，来回车看一下吧。 所以他说他发现，你现在用了git，那但是现在目前因为没有提交，他问你要不要最好建议先提交，我这哪提交了？ 继续，就安装这个插件。
这个插件的作用其实就是帮助你。 安装 Vue Router，然后，帮助你去新建一些目录、文件夹。 让我问你要不要使用 History 模式，就是 Vue Router 的那个 History 模式。 我使用安装，它确实就是帮你安装 Router 。
然后，给你新建了一些目录，你看吧，是不是给你首先在这里啊安装了这个 Vue Router，然后，在这里给你新建了个文件夹，给你写了一些样板代码，你看，写了一些样板代码
就这么简单，没有什么复杂的。 创建了一个 router ，这个 base 呢都给你写好了。
然后，这边 makejs 里边，它会给你自动的把这个 router 加上，就这么简单
然后，如果说你想安装这个 Vuex ，也可以用 vue add ， add vue Vuex 用这种方式来安装
那么他问你要不要提交 git ，不提交了，继续吧。
然后就会帮你安装 Vuex，然后给你生成一些目录，你看吧，会给你生成一个目录
然后给你写上一些样板代码，然后在美迪杰斯里面去导入它，就这么简单！
其他没啥了，没啥了，就是这两个迷你说一下，因为我看到有些，有些工作中的人呢可能会喜欢用这种迷你一点。 OK，其他没啥了，这就是本篇的内容。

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

## 相关资料

- README.md
- README.md
- 响应系统.md
- 响应系统.md
- 响应系统.md
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_17.%20%E6%9B%B4%E5%A4%9A%E5%91%BD%E4%BB%A4_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package-lock~1a7c25c7.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_17.%20%E6%9B%B4%E5%A4%9A%E5%91%BD%E4%BB%A4_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package~c98cd732.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[更多配置](/2026/12/05/duiyi/1790-interview-m08-016/) ｜ 下一篇：[嵌套路由](/2026/12/05/duiyi/1792-interview-m08-018/) ➡️ ｜ 返回模块 ｜ 所属合集
