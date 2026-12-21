---
disableNunjucks: true
title: "更多配置"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 更多配置
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 19 分钟 ｜ **篇目**：1790 / 2037

**导语**：Vue CLI 配置扫尾篇。vue.config.js 里管的全是**打包相关**（Vue CLI 本质是打包工具集，不参与运行），大部分配置平时用不上——重点只有一个：**publicPath**，它在公司真实项目里几乎必遇。本篇以"部署到子路径"场景讲透它，再快速过 outputDir/runtimeCompiler 等杂项。

## 本篇路线

- 定位：vue.config.js = 打包相关配置集合；devServer 等同 webpack devServer
- 默认部署：publicPath 默认 "/"，资源从根路径访问——一切正常
- 子路径场景：大项目拆板块，新闻团队产物部署到 /news/ 子路径
- 不配 publicPath 的后果：CSS/JS 引用从根找 → 404
- 配套改动：路由 base、process.env.BASE_URL 一处配置；杂项速览

## 一、vue.config.js 的定位

Vue CLI 创建的工程根目录下有 vue.config.js。**CLI 工具只管打包**（运行时是 Vue 本体的事），所以这里的配置全与打包相关。已讲过的 devServer 配置与 webpack devServer **完全一致**，细节去 webpack 文档查。publicPath 同理——就是 webpack 的 publicPath，被抽到了 CLI 配置层。

## 二、默认部署：一切从根开始

`npm run build` 产出 dist：index.html + js/css/image。默认 publicPath 是 "/"——**部署到服务器根目录**：页面走 `duyi.com/index.html`（单页应用任何路径都落到这个页面），JS/CSS/图片按 `duyi.com/js/xxx.js` 从**根路径**访问。这种"整站部署"无需任何配置。

## 三、子路径场景与 404 事故

大项目常按板块拆分团队：新闻板块用 Vue 做、用户板块另一团队做，合并时**新闻产物要全部放进 /news/ 子路径**。此时若不配 publicPath，事故现场：访问 `www.duyi.com/news/` 拿到页面后，HTML 里对 CSS/JS 的引用是 **`/css/xxx.css`、`/js/xxx.js`——以一个斜杠开头**。

斜杠开头 = **绝对路径**：浏览器按"当前协议 + 当前域名 + /css/xxx.css"去请求——**根路径下根本没有这个文件**（所有产物都在 /news/ 下），CSS、JS、图片**全部 404**。所有资源访问都必须带 /news/ 前缀才行。

## 四、修复三步走

1. **vue.config.js 配 publicPath**：`publicPath: "/news/"`（默认 "/" 表示根路径）。重新打包后所有引用自动带上 /news/ 前缀。注意它**同时影响生产与开发环境**；想区分环境，可在配置里用 **process.env.NODE_ENV** 判断（此处是真环境变量——配置在 Node 环境运行，读的就是当前环境变量，不是打包期常量替换）。开发环境若配套改了路径，devServer 会自动处理；
2. **路由加 base**：配完后 dev 环境打开首页 404——因为 **Vue Router 不认识 /news/ 前缀**（路由规则里没有它）。别把路由路径写死（写死则换基础路径时到处要改）——创建路由实例时配 **base**：`new VueRouter({ base: "/news/", ... })`。路由匹配时自动剥掉 base，组件代码完全无感；router-link 生成的链接也会自动带上前缀；
3. **消除重复：process.env.BASE_URL**：/news/ 在 vue.config.js 和路由 base 里写了两遍——重复配置将来要改两处。webpack 打包时会把 **process.env.BASE_URL 环境变量替换进代码**，而它的值**自动取自 vue.config.js 的 publicPath**。所以路由 base 直接写 `base: process.env.BASE_URL`，**一处配置、处处生效**。

记住组合拳：**publicPath + 路由 base(=process.env.BASE_URL)**，子路径部署就这两下。

## 五、杂项速览

| 配置 | 作用 |
|---|---|
| outputDir | 打包输出目录，默认 dist，可改名/换路径（字符串） |
| runtimeCompiler | 默认 false——打包时模板已预编译为 render 函数，不打包编译器，**减小体积**；需要运行时动态编译模板时设 true（**打包体积增加约 10KB**） |
| transpileDependencies | babel 默认**忽略 node_modules**（大厂库基本已做降级）；若某第三方库没做兼容处理，把它的包名加进这个**数组**即可对其降级 |
| configureWebpack | 自定义 webpack 配置（对象形式），入门篇用过 |
| css.requireModuleExtension | 默认只有 `xxx.module.css` 被视为 CSS Module（类名唯一化）；设 true 则**所有 css/sass/less/stylus 文件**都按 CSS Module 处理 |
| babel/presets | CLI 已配好 `@vue/cli-plugin-babel/preset` 预设，够用；特殊配置写 babel.config.js |
| ESLint/PostCSS | ESLint 配置在 CLI 配置或独立配置文件；PostCSS 写根目录 postcss.config.js |

总原则：**打包相关的查 Vue CLI 文档，运行相关的查 Vue 本身**；平时用不上，遇到特殊场景再回来翻。

## 本篇要点

- vue.config.js = **打包配置集**；**publicPath 默认 "/"（根路径）**，子路径部署必配
- 子路径事故：资源引用以 `/` 开头 = 绝对路径 → **从根找 → 全 404**；publicPath 给所有引用自动加前缀
- 配套三件套：**publicPath + VueRouter base + base 用 process.env.BASE_URL**（自动同步 publicPath，一处配置）
- publicPath **影响生产与开发双环境**；环境区分用 process.env.NODE_ENV（Node 期真环境变量）
- 杂项一句话：**outputDir 改输出目录；runtimeCompiler 加 10KB 换运行时编译；transpileDependencies 给漏降级的第三方库补 babel**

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

**`frontend-element-source-master/frontend-element-source-master/9.a.准备工作/vue.config.js`**

```javascript
// const path = require('path');

module.exports = {
  // chainWebpack: (config) => {
  //   config.resolve.alias.set('@element', path.resolve(__dirname, 'src/components/element'));
  // },
  configureWebpack: {
    resolve: {
      alias: {
        '@element': '@/components/element',
      },
    },
  },
};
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

⬅️ 上一篇：[模式和环境变量](/2026/12/05/duiyi/1789-interview-m08-015/) ｜ 下一篇：[更多命令](/2026/12/05/duiyi/1791-interview-m08-017/) ➡️ ｜ 返回模块 ｜ 所属合集
