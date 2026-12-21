---
disableNunjucks: true
title: "npx"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "07 工程化"]
---

# npx
> **合集**：笔面试专题 ｜ **模块**：07 工程化 ｜ **阅读**：约 19 分钟 ｜ **篇目**：1768 / 2037

**导语**：工程化常识题——**npx**。它解决的核心矛盾：**全局安装的命令只能有一个版本，而不同项目可能需要不同版本**。npx 两大作用：直接运行项目本地的命令；本地没有就临时下载执行。面试不太考，作为常识必须懂。

## 本篇路线

- 痛点：全局安装 = 版本独占；十个项目四种 CLI 版本没法共存
- 本地安装的命令在哪：node_modules/.bin；裸跑要写全路径
- npx 本质：**帮你省掉 node_modules/.bin 前缀**；scripts 里可省略 npx
- 作用二：临时下载执行（pretty-json 例）；**包名≠命令名时用 -p 指定**（vue 例）
- npm init 的另一种形态：`npm init xxx` ≡ `npx create-xxx`（含 @命名空间变体）

## 一、痛点：全局安装的版本独占

vue create 这类命令来自 @vue/cli，全局安装后任何目录可用——但**全局只能装一个版本**。公司十个项目，Vue CLI 有 1.0/2.0/3.0/4.0 各版本，全局装哪个都不对：切换项目就得卸了重装。**新趋势：不再全局安装，每个工程用自己的一套版本**——但命令就"藏"起来了。

## 二、本地命令的位置与裸跑

项目内 `npm i -D webpack@4 webpack-cli@4` 后，命令实际在 **node_modules/.bin/ 目录**（该目录登记了本项目可执行的所有命令）。不全局安装时裸跑要写全路径：`node_modules/.bin/webpack`——能跑（project1 用 webpack4、project2 用 webpack5，**各用各的版本互不干扰**），就是写起来麻烦。

## 三、npx 作用一：简化本地命令运行

```bash
npx webpack        # 等价于 node_modules/.bin/webpack
```

npx 随 Node 自动安装，专干这事：**从 node_modules/.bin 里找命令执行**。小细节：**package.json 的 scripts 里配置命令时可省略 npx**——`"build": "webpack"` 运行 npm run build 时实际执行的就是 npx webpack。

## 四、npx 作用二：临时下载执行

本地压根没装包、又只想临时用一次命令时：直接 `npx 命令名`——npx 发现本地没有，**询问后（输 y）下载同名包到系统临时目录**（不是全局！临时目录随操作系统不同，过段时间会被清理），用完即弃，下次再跑可能重新下载。示例：`npx pretty-json 1.json` 把 JSON 转成 YAML——不想为一次性需求污染项目依赖。

**坑：包名 ≠ 命令名**。`npx vue create my-app` 会报错——npx 去下载了名为 vue 的包，而它**没有命令**；create 命令其实来自 **@vue/cli** 包。解法用 **-p 指定包名**：`npx -p @vue/cli vue create my-app`——"命令 vue 在包 @vue/cli 里"。临时搭工程正是 npx 最高频的场景。

## 五、npm init 的隐藏形态

`npm init`（交互式问名字/版本/描述）与 `npm init -y`（全默认）之外，**npm init 后跟包名**有奇效：

```bash
npm init vite my-app     # ≡ npx create-vite my-app
```

**等效于 npx 执行 "create-包名"**——npx 自动给包名加 create- 前缀去下载执行。变体：包名带 @命名空间（@企业/包名）时，对应 `npx @命名空间/create-包名` 或 `npx @命名空间 create 包名`。这些对应关系不用背，用时查即可。

## 本篇要点

- npx 的存在理由：**全局安装版本独占 vs 多项目多版本需求** → 本地安装 + npx 运行
- 本地命令住在 **node_modules/.bin**；**npx 命令 ≡ 该目录下的裸跑**；scripts 里可省 npx
- 临时执行：本地无则**询问后下载到临时目录**，用完即弃——一次性命令/临时搭工程的正解
- **包名≠命令名用 `npx -p 包名 命令`**（如 `npx -p @vue/cli vue create xx`）
- `npm init xxx ≡ npx create-xxx`；@命名空间有对应变体；都是常识，不必背

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-interview-engineering-master/frontend-interview-engineering-master/01. CMJ和ESM/esm/index.html`**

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
    <script src="./index.js" type="module"></script>
  </body>
</html>
```

---

⬅️ 上一篇：[CMJ和ESM](/2026/12/05/duiyi/1767-interview-m07-001/) ｜ 下一篇：[ESLint](/2026/12/05/duiyi/1769-interview-m07-003/) ➡️ ｜ 返回模块 ｜ 所属合集
