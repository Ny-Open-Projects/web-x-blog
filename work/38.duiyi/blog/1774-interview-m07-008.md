---
disableNunjucks: true
title: "模块联邦"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "07 工程化"]
---

# 模块联邦
> **合集**：笔面试专题 ｜ **模块**：07 工程化 ｜ **阅读**：约 32 分钟 ｜ **篇目**：1774 / 2037


Webpack 5 的重大更新：**模块联邦（Module Federation）**。先说清楚它的定位：它解决的是**微前端**的问题，而微前端一般是前端团队 leader 考虑的事，跟你可能没有直接关系——但多了解对面试有益。

## 微前端是什么

前端项目越来越复杂，代码容易变成"shit mountain"（文雅点叫屎山）——混乱、难维护，连微软、Facebook 这种公司的顶级程序员都头疼。直观解法：**把大项目按页面/模块拆成真正独立的小项目**——独立团队、独立技术栈（A 用 Vue、B 用 React）、独立开发测试部署，甚至独立服务器，再用一套架构把它们整合起来。这就是微前端。

它带来一个头疼的新问题：**不同项目之间如何共享代码**？A 项目写的模块 B 项目也要用，不处理就得重写一遍；各家都在用的 jQuery/lodash/axios 这类公共库怎么共享？模块联邦就是 Webpack 5 给出的一种新颖且不错的答案。名字很形象：像美利坚合众国——每个州相对独立（甚至各州法律），联合起来又是一个联邦，共享资源。

## 动手体验

两个"独立项目"：home（首页，端口 80）与 active（活动页，端口 3000）。各自 npm init -y、装 webpack/webpack-cli/webpack-dev-server（开发依赖）+ jQuery（生产依赖），scripts 里 **webpack5 直接用 webpack serve** 启动。配置极简：HtmlWebpackPlugin + entry src/index.js + mode development + devServer 端口 + 清空输出目录。

每个项目三件套：

- home：**load.js**（要共享出去的模块：导出函数，生成显示当前时间的 p 元素、每秒刷新、加入容器）+ bootstrap.js（jQuery 生成 h1、div，调 load）+ index.js
- active：news.js（共享：生成 20 条新闻的 ul）+ bootstrap.js + index.js

**一个规定动作**：index.js 里用**异步导入** `import('./bootstrap')`。因为跨项目共享代码必然是**异步**的——项目部署在不同服务器，JS 要远程传输。把 bootstrap 的启动放进异步环境，后续它里面再引用远程模块就不别扭了。

## 暴露与引用

**暴露**（home 侧）：webpack5 自带模块联邦插件：

```js
const ModuleFederationPlugin = require('webpack/container/ModuleFederationPlugin')

plugins: [
  new ModuleFederationPlugin({
    name: 'home',                       // 全局唯一！一般与项目同名
    filename: 'homeEntry.js',           // 暴露出去的文件名（远程加载的就是它）
    exposes: {
      './load': './src/load.js',        // 键 = 别人导入时用的路径；值 = 内部路径
    },
  }),
]
```

打包后会多出 homeEntry.js 和被暴露的 src/load.js。

**引用**（active 侧）：

```js
new ModuleFederationPlugin({
  name: 'active',
  filename: 'activeEntry.js',
  exposes: { './news': './src/news.js' },
  remotes: {
    home: 'home@http://localhost:80/homeEntry.js',   // 别名@联邦名@URL
  },
})
```

代码里直接 `import load from 'home/load'`——本项目没有这个模块也没关系，格式固定：前半对应联邦名，后半对应 exposes 里写的路径。network 面板可见：先远程加载 80 端口的 homeEntry.js，运行中再按需加载它的 src/load.js——**home 更新了 load.js，active 端动态生效**，因为走的是 URL。

**双向**：home 也可以配 remotes 引 active 的 news——一个项目可以同时暴露、同时引用。

## 共享模块：shared

现在有个明显问题：**jQuery 被请求了两次**（home 自己一次；加载 active 的 news.js 时它又依赖 jQuery，再请求 active 那份）——双倍开销。解法是两边都配：

```js
export default {
shared: {
  jquery: { singleton: true },   // 全局唯一，所有项目共享一份
}
};
```

重启后 network 里 jQuery 只请求一次。这就是"联邦"的完整含义：各项目独立部署，模块互相暴露引用，公共依赖全局共享一份。

## 小结

模块联邦 = 微前端的代码共享方案：exposes（暴露：name 全局唯一 + filename + 路径映射）+ remotes（引用：别名@联邦名@URL）+ shared（公共库 singleton 一份）；跨项目加载必是异步的，index.js 用 import() 启动 bootstrap 是固定姿势。仍然那句话：它是技术领导的课题，你了解原理、面试能聊，就够了。

## 常见疑问

- **微前端解决什么问题？** 把大项目按页面或模块拆成真正独立的小项目：各自开发、各自构建、各自部署，再通过运行时组合成一个应用；拆开之后团队才能并行推进。
- **模块联邦里的"暴露"和"引用"是什么？** 一方用 `exposes` 把模块暴露出去，另一方用 `remotes` 声明引用；这是双向约定，只有两边都配好才能加载成功。
- **`load.js` 为什么是规定动作？** 远程模块不能像本地模块那样同步 import，必须通过约定的加载入口异步导入；`topLevelAwait` 这类配置就是为了让异步加载写法更自然。
- **`shared` 解决什么痛点？** 多个子应用都依赖 jQuery 时，不做共享会被请求两次、实例也两份；配了 `shared` 后运行时协商版本，只加载一份并复用。
- **共享模块有哪些注意点？** 版本范围要兼容，否则会加载多份并给出警告；单例类库（如 React）尤其要配成单实例，避免上下文错乱。

## 本篇自测

1. 微前端拆分的粒度是什么？
2. `exposes` 与 `remotes` 分别由哪一方配置？
3. 远程模块为什么要异步导入？
4. `shared` 解决了 jQuery 被请求两次的什么问题？
5. 共享单例类库时要注意什么？

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-engineering-master/frontend-interview-engineering-master/06. webpack5更新了什么/资源模块/webpack.config.js`**

```javascript
const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
module.exports = {
  mode: 'development',
  devtool: 'source-map',
  entry: './src/index.js',
  devServer: {
    port: 8080,
  },
  plugins: [new HtmlWebpackPlugin()],
  output: {
    filename: 'main.js',
    path: path.resolve(__dirname, 'dist'),
    assetModuleFilename: 'assets/[hash:5][ext]', // 在这里自定义资源文件保存的文件名
  },
  module: {
    rules: [
      {
        test: /\.png/,
        type: 'asset/resource', // 作用类似于 file-loader
      },
      {
        test: /\.jpg/,
        type: 'asset/inline', // 作用类似于 url-loader 文件大小不足的场景
      },
      {
        test: /\.txt/,
        type: 'asset/source', // 作用类似于 raw-loader
      },
      {
        test: /\.gif/,
        type: 'asset', // 作用类似于 url-loader。在导出一个 data uri 和发送一个单独的文件之间自动选择
        generator: {
          filename: 'gif/[hash:5][ext]', // 这里的配置会覆盖 assetModuleFilename
        },
        parser: {
          dataUrlCondition: {
            maxSize: 4 * 1024, // 4kb以下使用 data uri
          },
        },
      },
    ],
  },
};
```

**`frontend-interview-engineering-master/frontend-interview-engineering-master/06. webpack5更新了什么/打包缓存/webpack.config.js`**

```javascript
const path = require('path');

module.exports = {
  mode: 'development',
  devtool: 'source-map',
  entry: './src/index.js',
  cache: {
    type: 'filesystem', // 缓存类型，支持：memory、filesystem
    cacheDirectory: path.resolve(__dirname, 'node_modules/.cache/webpack'), // 缓存目录，仅类型为 filesystem 有效
    // 更多配置参考：https://webpack.docschina.org/configuration/other-options/#cache
  },
};
```

**`frontend-interview-engineering-master/frontend-interview-engineering-master/06. webpack5更新了什么/打包体积优化/webpack.config.js`**

```javascript
module.exports = {
  mode: "production",
  devtool: "source-map",
  entry: {
    index1: "./src/index1.js",
    index2: "./src/index2.js",
  },
};
```

**`frontend-interview-engineering-master/frontend-interview-engineering-master/06. webpack5更新了什么/top-level-await/webpack.config.js`**

```javascript
module.exports = {
  mode: 'development',
  devtool: 'source-map',
  entry: './src/index.js',
  experiments: {
    topLevelAwait: true,
  },
};
```

---

⬅️ 上一篇：[npm模块安装机制](/2026/12/05/duiyi/1773-interview-m07-007/) ｜ 下一篇：[组件通信总结](/2026/12/05/duiyi/1775-interview-m08-001/) ➡️ ｜ 返回模块 ｜ 所属合集
