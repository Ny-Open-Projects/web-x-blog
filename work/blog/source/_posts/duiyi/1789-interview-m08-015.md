---
disableNunjucks: true
title: "模式和环境变量"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 模式和环境变量
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 33 分钟 ｜ **篇目**：1789 / 2037


# Vue CLI：模式和环境变量

Vue CLI 本质就是个工具：`vue create` 搭出工程结构（node_modules、public、src、各种配置），**不参与运行**。运行靠 `@vue/cli-service` 的两个命令：

- **npm run serve**：开发环境打包，结果**在内存中**，并用 webpack-dev-server 启动开发服务器（默认 80 端口）；浏览器请求 → HTML（一个 `#app` 空 div + script）→ 请求 JS → 执行渲染；
- **npm run build**：生产环境打包，生成 **dist** 目录（传统 HTML/CSS/JS），上传到阿里云/腾讯云等生产服务器即可。

## 场景：同一套代码，两个环境的差异

生产环境：静态资源与 API 同域（生产服务器把 /api 开头的请求映射到后端服务），代码里可以省略协议/域名/端口直接写 `/api/xxx`——默认请求当前页面所在域，不跨域。但**开发阶段**不能用生产数据服务器（会写入测试数据污染线上），公司会提供**测试数据服务器**（如 www.test.com）；更极端的情况是生产环境的数据服务器本身就是另一个域（如 www.duyiservice.com），静态服务器不允许配代理——这时**代码里必须写完整地址**，可开发环境要请求 test.com、生产环境要请求 duyiservice.com，写哪个？

本质问题：**同一套代码要同时在开发与生产环境运行，某些地方两者不同，如何处理差异？**

## process.env 与替换原理

思路：定义一个变量 baseUrl，开发环境等于 test.com、生产环境等于 duyiservice.com，代码里拼接即可。那怎么判断当前环境？

- Node 环境里有 `process.env.NODE_ENV`，但**浏览器里没有 process**——打包结果要跑在浏览器里，直接用必报错；
- Vue CLI（实际是 webpack 的 **DefinePlugin**）在**打包过程中**做替换：用 serve 命令打包时，把代码里的 `process.env.NODE_ENV` 替换成常量 `"development"`；用 build 时替换成 `"production"`。所以浏览器里最终执行的是替换后的代码，可以放心用。

## 环境变量规则

环境变量读取遵循 **dotenv** 库的规则：先看机器本身的环境变量，没有再读项目根目录的 **.env** 文件（KEY=value，无分号）。但普通变量 Vue CLI **不会替换**，只有以下几类可以：

- **NODE_ENV**：CLI 自动控制（serve → development，build → production），不要手动改；
- **BASE_URL**：静态资源部署的基地址，默认 `/`；
- **VUE_APP_ 前缀的自定义变量**：如 `VUE_APP_ABC=1`（注意是 VUE_APP 开头，不是 APP_VUE；改了环境变量要重启服务器）。

## 多环境文件

`.env` 所有环境都读；**`.env.development` 仅开发环境读**；**`.env.production` 仅生产环境读**。于是差异问题有了最优雅的解法：

```bash
# .env.development
VUE_APP_SERVER_BASE = http://www.test.com
# .env.production
VUE_APP_SERVER_BASE = http://www.duyiservice.com
```

代码里直接 `fetch(process.env.VUE_APP_SERVER_BASE + "/api/news")`，不用写任何 if 判断。还可以再封装一层：

```js
export default function request(url, options) {
  return fetch(process.env.VUE_APP_SERVER_BASE + url, options);
}
```

之后业务代码 `request("/api/news")` 即可（axios 有 baseURL 配置同理）。

## 收尾

环境变量不止这一个用途：**凡是开发与生产环境有差异的地方，都可以用它搞定**。核心认知：所谓环境变量支持，本质就是打包时的**字符串替换**。

## 常见疑问

- **场景是什么？** 同一套代码在开发环境和生产环境表现不同——开发连测试服务器、生产连正式服务器，代码里不能写死地址，要用环境变量区分。
- **`process.env` 的替换原理是什么？** 浏览器里没有 `process`，所以打包时由 webpack 的 `DefinePlugin` 把 `process.env.XXX` 替换成真实值——这是编译期替换，不参与运行时。
- **环境变量规则是什么？** 用 `dotenv` 读 `.env` 文件，只有特定前缀（如 VUE_APP_）的变量会被注入；不符合规则的变量不会替换——命名要对。
- **多环境文件怎么配？** `.env.development`、`.env.production` 分别配不同环境的值；`npm run serve` 在内存里跑开发版、`npm run build` 产出 dist 生产版——按命令自动选文件。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-vue-master/frontend-interview-vue-master/01. 组件通信总结/demo/babel.config.js`**

```javascript
module.exports = {
  presets: [
    '@vue/cli-plugin-babel/preset'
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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/05. vue-cli3构建SSR/vue.config.js`**

```javascript
const VueSSRClientPlugin = require('vue-server-renderer/client-plugin');
const VueSSRServerPlugin = require('vue-server-renderer/server-plugin');
const TARGET_NODE = process.env.WEBPACK_TARGET === 'node';
const target = TARGET_NODE ? 'server' : 'client';

module.exports = {
  configureWebpack: () => ({
    entry: {
      app: `./src/entry/${target}.entry.js`
    },
    target: TARGET_NODE ? 'node' : 'web',
    output: {
      libraryTarget: TARGET_NODE ? 'commonjs2' : undefined
    },
    plugins: [TARGET_NODE ? new VueSSRServerPlugin() : new VueSSRClientPlugin]
  }),
  chainWebpack: config => {
    config.optimization.splitChunks(undefined)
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

**`frontend-element-source-master/frontend-element-source-master/8.c.测试Link组件/.eslintrc.js`**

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

**`frontend-element-source-master/frontend-element-source-master/8.b.编写Link组件功能/.eslintrc.js`**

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

⬅️ 上一篇：[其他API](/2026/12/05/duiyi/1788-interview-m08-014/) ｜ 下一篇：[更多配置](/2026/12/05/duiyi/1790-interview-m08-016/) ➡️ ｜ 返回模块 ｜ 所属合集
