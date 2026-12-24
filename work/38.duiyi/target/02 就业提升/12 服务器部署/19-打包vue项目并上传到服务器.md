# 打包vue项目并上传到服务器
> **合集**：前端工程化 ｜ **模块**：12 服务器部署 ｜ **阅读**：约 9 分钟 ｜ **篇目**：1297 / 2037

**导语**：部署第三步——Vue 前端项目**打包上传**：本地 build 出 dist，scp 上传，服务器解压归位到网站目录。全程命令行，等价于鼠标拖拽。

## 本篇路线

- 原则：上传打包产物
- 本地：build 与压缩
- scp 上传
- 服务器：解压归位
- 结果与下一步

## 正文

### 一、原则

前后端分离项目（前端 Vue / 后端 Node）。上传到网站的**不是源码，是打包后的东西**——dist 目录里不会再有源代码。

### 二、本地操作

```bash
npm i                  # 项目无 node_modules，先装依赖
npm run build          # 打包 → 生成 dist 目录
# 把 dist 压缩成 dist.zip
```

### 三、scp 上传

```bash
scp ./dist.zip root@ilovefe.com:~/
```

格式：`scp 本地文件 用户@服务器地址:目标路径`——`~` 是服务器根目录，回车即上传。

### 四、服务器操作

```bash
ls                            # 确认 dist.zip 已到
mkdir /home/nginx             # 创建网站目录
mv dist.zip /home/nginx       # 移动进去
cd /home/nginx
unzip dist.zip                # 解压出 dist 文件夹
rm dist.zip                   # 压缩包没用了，确认 y 删除
mv dist ilovefe               # 改名，语义化
```

命令行操作（mkdir/mv/rm）与鼠标拖拽等价，只是换了方式。

### 五、结果与下一步

```
/home/nginx/ilovefe/    ← 前端页面文件全部在这里
```

浏览器访问域名，看到的还是旧站——还差一步：**配置 Nginx** 让域名指向这个目录（后续篇章）。

## 本篇要点

- 上传原则：**dist 打包产物，不是源码**
- 本地三步：npm i → npm run build → 压缩 dist.zip
- **scp ./dist.zip root@服务器:~/** 一行上传
- 服务器链：mkdir → mv → unzip → rm 压缩包 → mv 改名
- 产物归位 /home/nginx/项目名；下一步配 Nginx

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好的，那接下来，已经，就是把服务器所需的所有的软件已经装好了。 那要做的事情就是把已经开发好的代码要上传到服务器去，然后让服务器上能把它跑起来。 那我这边，准备好了一个项目代码。 那么这个项目，分为前后端，当然它是前后端分离的。
上面这个 video admin master 它是的后端代码，也是 Node.js 代码。 先不管它，先来看前端代码。 它的前端代码，是用 Vue 来写的。 那用 Vue 写的，要把它上传到项目、上传到网站上去的话，上传到的服务器里面去的话，需要对它进行先打包。
所以，这边在命令行里面打开它。 当然你在 VS Code 里面也没问题。 我这边打开一个新的终端窗口，然后呢已经在这个项目里面了。
## 然后，它是一个项目，而这个项目呢里面现在是没有 Node Modules 的，所以先要进行一下 NPM I 安装啊 Node Modules，就是把它所有的依赖项给全全部下载好啊
要上传网站的话，肯定不是把你现在所有的代码全部上传上去，不是这样的，是要把打包之后的东西上传上去的，所以这边要注意一下稍等，等它安装好。 好的，那现在，依赖项已经安装好了。 那么依赖项安装好之后，build项目特别简单。
## 然后，直接执行npm run build，给它进行打包稍等一下啊现在打包完成了
打包完成之后，你在你的项目文件夹里面就会多出来一个 dist 这样的目录。
## 然后，把它进行压缩，压缩
也就是说，上传到网站上的其实就是这个 dist 目录里面的东西。 你可以发现它打包完成了，不会再有源代码那样的东西了，就特别简单。
## 然后？
那把这个 dist 点 z i p 我就需要上传到服务器去了。 那么要上传到服务器怎么做？ 这边一个命令，就是 s c p 的命令。 那来试一下。
## 首先还是在这个文件夹下面，来看一下
先 l s，你会发现这没有 dist 点 z i p ，就是刚才那个项目文件夹里面我给它压缩好了的。
## 然后压缩好了的，那这个时候，来 s c p，然后呢本地的点杠 dist 点 z i p，当然你得找到这个文件，就本地文件目目录，得找到
## 然后，接下来，写远程的路径 root at什么？
这个 i love fe 点 com，然后呢冒号波浪线，波浪线是根目录的意思，就把它分到根目录下面去那这么敲，敲完之后，敲回车它开始上传了，开始上传了现在已经上传完毕。 上传完毕之后，来的这个服务器的这个环境里面，这个窗口，这个窗口是我本地的窗口，这个是服务器，我已经连接好的。 那么连接好之后？ 现在我就在根目录下面，我可以 ls 看一下。
## 然后，这里面呢就有个 dist.zip，其他东西都是之前在呃下载这个软件的时候安装好，就下载好的一些文件，就不用管它
就直接找到这个 dist.zip，那么这就是的网站文件了。 那接下来需要把这个网站文件放到一个固定的目录里面去。 那怎么去放？
## 首先，需要把它移动，移动到的呃网站目录里面去
但网站目录在哪儿？ 这个需要自己动手去创建一下。 下面分析 l s 杠 home 下面有没有 nginx 文件夹？ 没有，那没有的话，这边需要自己去动手创建一下。
那么创建文件夹，刚才已经演示过一次了，叫 m k d i r，然后杠 home，home 就是一个用户的根目录。
## 然后，在这下面，创建一个 nginx 目录，n g n g x ，OK
## 然后现在这个文件夹创建好了，就把这个 dist 这个 zip 文件移动到这个目录里面去
那其实这边的这个操作，跟用鼠标拖拽是类似的，只是换成了命令行的操作而已。 那怎么移动？ mv，然后，dist mv 就是 move 的意思，dist 点 zip，然后，移动到杠 home 下面的 nginx 下面去那现在已经移动过去了，看一下当前目录下面其实已经没有了。 你看，ls 我的这。
dist点zip就找找不见了。 那就cd到刚才创建好的目录里面去，杠home杠nginx，OK，这是文件夹创建好的。
## 然后ls看一下，你会发现dist的点zip已经在这个目录下面了
那么在这个目录下面之后，它是一个压缩包，要把它解压。 怎么解压？ 直接unzip，然后，dist点zip，OK，来看一下iOS。 那这个时候，除了一个压缩包之外，还有另外一个。
文件夹，这是一个文件夹，所以，压缩包就没用了。 压缩包没用了，把它直接删掉。 rm dist 点 zip 给它删掉，没用了。
## 然后是不是要确定删除？
输这个 y 就删掉了。 再来看一下，现在就只剩这个目录了。
## 然后这个目录，给它改改个名字，因为叫 dist 没有太大的意义，就给它改名字
怎么改名字？ 其实还是 move ，mv。
## 然后，dist，然后，把它移动到当前目录下面来，给它起个别的名字，叫 I love
fe, OK,回车，然后再来看一下。 那这个文件夹名字就改成了 I love fe，也就意味着现在，在这个，杠 home，杠 nginx 下面有一个文件夹叫 I love fe。 那么这个文件夹里面存储的就是前端的这个页面。 OK，那接下来，需要做一件事就是，观察，我打开浏览器，这边还是打开浏览器去访问一下 I love。
f e 点 c o m，你会发现它访问的还是这个网站。 那我是不是得让它去访问我刚才上传的这个网页？ 那这个怎么让它做访问？ 那么这个时候，就需要简单的对的 N X 做一下配置。
所以，后续篇章里面会讲怎么去配置这个东西。 那么本篇的主要内容就是怎么把文件上传上去，放到固定的目录里面来。 大概回顾一下。
## 首先，就是在你本地，要注意这是本地执行啊
找到你的网站的文件夹，然后就是这个项目源码 view video master 这个东西。
## 然后，做一步 npm install，然后，先把这个依赖项下载好
## 然后接下来你需要去 npm run一下 build，对这个项目进行打包
那么打包完毕之后，这个项目文件夹里面会出现一个 dist 目录，这就是要用的网站文件。
## 然后，把这个文件夹进行压缩，压缩成 dist 点 zip
## 然后？
## 接下来通过 scp 命令点杠 dist 点 zip，这就是本地的文件
## 然后再写 root，就是远程的服务器地址 i love fe 点 com 冒号一个波浪线杠
那么这个意思就是把本地当前文件夹下面的 dist 文件，然后呢上传到我这个服务器去。
## 然后呢上传到到哪儿？
上传到根根目录里面去。
## 然后敲回车，它就会上传上去了
那么上传上去之后，你在你的服务器里面，就能看到它了。 就能看到它之后？ ，再重新操作一次吧。 回车啊我先 cd 到我这个根目录里面来。
clear，你看这边我是波浪线，这边也是波浪线，所以它就上传到这个波浪线里面来了。
## 然后 ls，你会发现 dist 点 zip 已经在这儿了
## 然后接下来，需要去给服务器里面创建一个文件夹来存这个文件，所以， mk mkd ir，然后，杠 home 杠 nginx，然后呢
这边，就创建这个文件夹。 创建好之后，就把这个文件移动到里面去。 用的是 move 命令，move dist 点 zip，然后呢放到哪儿去？ 放到刚才创建好的这个 nginx 文件夹里面来，所以就移动进去了。
那么移动进去之后，接下来需要做一件事，就是 cd 到这个杠 home 杠 nginx 文件夹。 去看一下移动过去没有？ ，nginx，然后呢 ls，你会发现，当你移动完毕之后，这边会有个 dist 点 zip。
## 然后，接下来你需要做一件事，就是把这个文件解压出来
解压的时候，用的是 unzip 的命令。 那这样吧，把这个东西写到这边。
## 首先，mkdir，然后，在服务器里面去创建这个东西啊
然后，接下来把上传到服务器的 zip 文件，移动到这个 home nginx 里面来。
## 然后，接接着，你 cd 到这个 home nginx 里面去，然后，unzip 把这个文件解压
挤压之后，给它修改名字，move dist i love fe。 所以，结果，结果就是有了一个什么，杠 home 杠 nginx 杠 i love fe 这个文件夹，这个文件夹中放的就是的网页文件了。 OK，所以这是本篇的主要内容，啊要仔细去。 听，然后，回头自己试一下。
这个每条命令都特别简单，可以试一下啊那么这个时候，先把这个视频停了。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/components/Tutorial.vue`**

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

**`frontend-element-source-master/frontend-element-source-master/9.a.准备工作/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="ie=edge">
  <title>Document</title>
  <link rel="stylesheet" href="https://unpkg.com/element-ui/lib/theme-chalk/index.css">
  <script src="https://unpkg.com/vue/dist/vue.js"></script>
  <script src="https://unpkg.com/element-ui/lib/index.js"></script>
</head>
<body>
  <div id="app">
    <el-link disabled @click="handleClick">链接</el-link>
    <el-link href="https://www.baidu.com/" @click="handleClick">链接</el-link>

  </div>

  <script>
    const vm = new Vue({
      el: '#app',

      methods: {
        handleClick () {
          console.log('xxx');
        }
      }
    })
  </script>
</body>
</html>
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

**`frontend-element-source-master/frontend-element-source-master/8.c.测试Link组件/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="ie=edge">
  <title>Document</title>
  <link rel="stylesheet" href="https://unpkg.com/element-ui/lib/theme-chalk/index.css">
  <script src="https://unpkg.com/vue/dist/vue.js"></script>
  <script src="https://unpkg.com/element-ui/lib/index.js"></script>
</head>
<body>
  <div id="app">
    <el-link disabled @click="handleClick">链接</el-link>
    <el-link href="https://www.baidu.com/" @click="handleClick">链接</el-link>

  </div>

  <script>
    const vm = new Vue({
      el: '#app',

      methods: {
        handleClick () {
          console.log('xxx');
        }
      }
    })
  </script>
</body>
</html>
```

## 相关资料

- [README.md](../../materials/frontend-deploye-master_frontend-deploye-master_%E9%A1%B9%E7%9B%AE%E6%BA%90%E7%A0%81_%E8%B5%84%E6%96%99_vue-video-master_README~caa946e3.md)
- [package-lock.json](../../materials/frontend-deploye-master_frontend-deploye-master_%E9%A1%B9%E7%9B%AE%E6%BA%90%E7%A0%81_%E8%B5%84%E6%96%99_vue-video-master_package-lock~dc13c788.json)
- [package.json](../../materials/frontend-deploye-master_frontend-deploye-master_%E9%A1%B9%E7%9B%AE%E6%BA%90%E7%A0%81_%E8%B5%84%E6%96%99_vue-video-master_package~f2b63c79.json)

---

⬅️ 上一篇：[安装mysql并且修改默认密码](18-%E5%AE%89%E8%A3%85mysql%E5%B9%B6%E4%B8%94%E4%BF%AE%E6%94%B9%E9%BB%98%E8%AE%A4%E5%AF%86%E7%A0%81.md) ｜ 下一篇：[配置nginx让vue项目可以访问](20-%E9%85%8D%E7%BD%AEnginx%E8%AE%A9vue%E9%A1%B9%E7%9B%AE%E5%8F%AF%E4%BB%A5%E8%AE%BF%E9%97%AE.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/engineering.md)
