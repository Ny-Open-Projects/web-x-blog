---
disableNunjucks: true
title: "关于webpack的诸多问题"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "07 工程化"]
---

# 关于webpack的诸多问题
> **合集**：笔面试专题 ｜ **模块**：07 工程化 ｜ **阅读**：约 10 分钟 ｜ **篇目**：1770 / 2037

**导语**：工程化——Webpack 要不要学、学哪个版本、去哪学。三个问题一次说清。

## 本篇路线

- 为什么学：生态最完整
- 学习的三重意义
- 学不学的取舍
- 版本选择：Webpack 4
- 学习路径

## 正文

### 一、为什么学

打包工具一大把（Gulp、Rollup、EsBuild、Vite……）——**Webpack 生态最完整**：一座大厦由众人添砖，前端各种问题都能在它的生态里找到解法 → 用得最广 → 学它。

### 二、三重意义

1. **理解前端常见问题的解决办法**——缓存、代理、跨域、压缩等，工程化的核心就是「怎么解决的」；
2. **理解脚手架**——Vue CLI、React 脚手架**内部就是嵌入 Webpack**；学透后看脚手架一目了然（这块是 Vue 的功能、那块是 Webpack 的功能）；
3. **实际用处**——上规模公司可能嫌脚手架不合适而**脱离脚手架自建工程**；这类公司面试必深问 Webpack 原理与优化。

### 三、学不学

- **可以不学**：中小公司不考深问，只考「Webpack 是啥、常见问题怎么解」（已讲过）；
- **但**：想冲大厂拿高薪必须学——**工作一两年后也得回来补**；了解越深竞争力越强、选择面越大。

### 四、版本：学 Webpack 4

录课当下 Webpack 5 已出，**用得最广的仍是 4**。公司选版本的考量里**技术性往往退居其次**——生态、人员学习成本、培训开销、旧项目对接都是顾虑（类比 Vue：Vue3 发布一年多市面上最常见还是 Vue2）。**大版本升级核心原理不变**——学 4 是最优解。

### 五、学习路径

看 **Webpack 详细版**（本课塞不下，需三四十节、约两三周）。面试重点集中在两章：

- **第一章：核心功能**；
- **第五章：性能优化**。

其余章节快速过。学完本系列未覆盖的面试题，笔面试课再补充。

## 本篇要点

- 选 Webpack 的理由：**生态最完整**
- 三意义：理解问题解法 / **看懂脚手架** / 自建工程
- 可不学，但**竞争力与选择面会窄**
- 学 **Webpack 4**（用得最广、原理相通）
- 面试重点：详细版**第一章 + 第五章**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇呢来说一下这个 webpack 的这个情况。 ，在之前的学习中，已经学习过，至少接触过这个 webpack 了？ 当时呢还用这个 webpack 呢做了一个电影的这么一个页面。 那么这个 webpack 实际上是什么东西？
接触过了，知道它是用一用来进行打包的一个工具，它可以让舒舒服服的去编写源代码，然后，经过它的打包，把它变成一个。 更加适合运行的这么一个代码，其实在使用无优的时候，是不是也可以打包？ 打包完了过后，是不是就变成一个纯粹的HTML、CSS以及JS了？ 这就是未拍口的功能。
那么这一块东西，它其实还是蛮多的。 之前，没有太过于详细的去了解它，没有深入到它里边，它到底是怎么样一步把它打包完成的？ 可以做哪些干预？ ，这里边会有很多的细节，那么这一块细节，之前是没有接触的，但是，这一块细节它在面试的时候有可能会问到，所以说这一块东西，我需要说明一下，如何来应对面试，以及如何来看待 Vitepack 这些细节的东西。
## 首先，第一个，为什么要学习这个 Vitepack？
其实，在用 Vue ，以及将来你可能会学习 React。 在用这些东西去做开发的时候，感觉不到 webpack 的存在，可能就是用一个 Vue 颗粒？ 你都用过这个 Vue 颗粒，用它来搭建一个工程之后，那么就可以快快乐乐的进行开发了。 包括后边学习 React 的时候也是一样，安装一个脚手架，搭建一个工程之后就可以开发了。
感觉不到这个 webpack webpack 的存在，那么为什么还要学习它呢这里来了解一下。 第一个。 问题就是为什么要学习 Wepack？ 前端，其实有很多的打包工具，包括以后，你在前端行业里边工作的越久，你就慢慢接触到了各种各样的打包工具，什么 Gulp 、 Rollup ，还什么 ES Build 、 Y 叫什么 Weights ，呀多得很。
那么在这些打包工具里边，Wepack 生态是最完整的。 知道，一个技术要取得长足的发展。 一个很重要的一个指标就是它的生态好不好？ 什么叫生态？
就是有一座大山或者是一栋大楼，它不是说由一个人完成的，它有很多的人一起来为它贡献，才能完成一件真正庞大的一件工艺品。 那么，WePay，在这方面是做的最好的，它的生态最完整。 由于它的生态最完整，它使用的就越广泛。 遇到了各种各样的，其实前端开发中各种各样的问题，都可以在 Vitepack 生态中找到解决办法，所以说由于这个原因，因此，在学习前端的打包工具当中，会选择最重要的 Vitepack 来进行学习。
那么学习 Vitepack 的主要意义，出于这么几点：，一个说，第一个点，就是需要通过学习 Vitepack，能够理解前端开发当中一些常见的问题。 这个点，其实在之前学习那个工程化的时候？ 就重点强调了，就学习工程化到底学习的是啥？ 就学习的是它的那个解决办法，各种问题的解决办法，包括什么缓存，包括什么代理？
跨域问题，包括什么那个代码压缩，等等，这些前端的常见问题都会在工程化里边得到解决。 那么这些问题它到底是怎么解决的？ 这是学习的一个重点。 第二个重点，就是，帮助理解脚手架，就是学习一些框架，像 Vue ，像 React 这些框架，它都会给你提供脚手架，帮助你搭建工程。
那么这一个脚手架它到底是怎么工作的？ 其实这些脚手架里边，包括 Vue CLI 你学习过的，将来呢你会学习 React 的相关脚手架，这两个都是属于 React 的。 那么这些脚手架，其实它的内部，它就是嵌入了 Webpack。 它里边会使用 WePack 来进行打包，你有了就是你把 WePack 详细的进行学习了之后，再去看待这些脚手架的脚手架的时候，你就非常清楚，它里边原来是这么做的。
原来这一块儿不是 Vue 的功能，原来是 WePack 的功能，所以理解技术呢就理解的越加更加准确、更加深入。 这两个是学习 WePack 的重中之重，如果说你要打算学习 WePack 的话。 那么这两点一定要引起重视再下一个，学习微派可能还有一些实际的用处，就是可以脱离，比方有一天公司觉得这个微优颗粒，这个脚手架不太好，可能有里边有些问题，有些不适合这个公司项目里边有些地方不适合，于是，就会打算脱离这个脚手架，自己用微派来搭建工程。 那么这个时候。
你就必须要非常深入的理解委派给他到底是怎么工作的，因为你理解有偏差的话，这个工程搭出来，你还不如使用官方角度讲，你的问题得不到解决，那么这种情况，一般出现在稍微上一点规模的公司，如果说一些中小型企业的话，一般不会有这样的想法。 这个工程量还是蛮大的，还是不太容易的，至少对人的要求很高。 这一般出出一般是。 ，上一定规模的公司，有可能会因为这个原因，来自己来搭建脚手架如果说这家公司他决定他们公司里边可能会遇到自己搭建工程，那么他就一定会在面试的时候问你很多关于Webpack的事情。
因此，在工程化的方面的面试题里边，他就会加入很多关于Webpack的一些原理、一些常见的优化方案这些常见的一些面试题的，就是询问。 甚至会问的比较深入，所以说这个微派克，要不要学？ 自行拿主意。 这一块要学习，需要花费一点时间。
他不是说两三句话、一两节课就可以搞得定的，他需要花费一点时间。 ，大概呢就是两三周，会花费两三周的时间。 那么这一块能不学？ 是可以不学的。
不学的话，因为公司里边，他在面试的时候，他不一定会问你微派克的东西。 比方说，这家是一个小公司，或者是一个中型企业，但是，他们公司里边就不会遇到需要自行搭建用微派克搭建工程的情况，所以说他觉得你会不会微派可能觉得他会觉得无所谓，有可能他会考考察你一点点，一些微派到底是啥，它能做什么事？ 一些常见的工程化里边的问题它是怎么解决的？ 这些东西之前其实是讲过的，而像这些公司，他就不会考察你微派克的问题。
当然，如果说你要冲击一些大厂，你要拿更高的薪水，你要更具有竞争力，那么 Webpack 这个东西，你得看，你得学习。 其实，就算你一开始不学习，你工作一两年之后，你也得回过头来学习这个东西，因为这是前端工程化很重要的、很重要的一块知识。 我再说一次，单论说能不学，可以不学。 但是，你竞争力就没有那么大！
你选择的公司范围呢就没有那么广！ 你会狭窄一点。 其实整个面试课也就是这样子：你了解的越深，你的竞争力就会强，你的选择面就会大，就这么一个一回事儿这是关于为什么要学习这个 WePack 。 ，然后，WePack 到底学习哪个版本？
因为目前，截止到因为我现在录这个课啊是这个时间，WePack 的版本呢是 WePack 五，但目前呢用的最广泛的还是 WePack 四。 ，其实版本也并并不是说越新的版本就会更加倾向于去选择它。 公司里边在选择版本的时候，其实有很多的考量的，技术性的考量往往退居其次。 这是可能跟很多理解的不一样，因为是开发人员，总会觉得哪个技术好就用哪一个。
那如果说是这样子的话，我觉得全世界最好的编程语言是 C Sharp。 那为什么 C 下部的份额比 Java 少那么多？ 很多时候，其实并不是纯从一个纯技术的角度来考虑来选择一个技术以及版本的。 可能考虑到更多别的东西，比方生态，比方说人员的学习成本？
我现在一开始都用的是那个微派的四，那现在我要升级到微派的五之后，那有里边有哪些坑我不知道？ 的人员是不是要需要培训？ 那么这个需要需不需要花费成本？ 还有过去的项目能不能很好的对接？
这些全是问题。 也就是说，现在到这个时间点，你看，五U，到五U三发布都一年多了，其实市面上最常见的还是五U二，就一个技术，它一旦广泛使用了之后，你再升级一个大版本，它可能需要花费很长一段时间才能慢慢去过渡，并不是技术的原因，所以学习的时候。 其实学习 V派的四是最好的选择，一是公式里边用的最常见。 第二，其实版本增加之新增之后，它改变了一些东西，但是它的核心原理是不变的。
因此学习的还是 V派的四。 那么最后就是如何学习，我到哪儿去学？ ，不好意思，这个笔面试课里边就塞塞不下了，真的塞不下这么大的一门课了。 这门课起码得。
至少三四十节课才能搞定，因此，到哪去学？ 有这个相关的，叫微派个详细版，学习这个微派个详细版就可以了。 在学习的过程中，放到第一章，微派个核心功能和第五章性能优化这两块东西，是面试最常见的，知识都在里边了，其他章节，面试的时候不太容易见得到，其他章节所以说快速的把它过一下就可以了。 就第一章和第五章，面试是最常见的。
当然，面试最常见的也是相对的。 就说这家公司它要求你会不会 pack，那么它考察你的面，考察你的知识点，就主要集中在这里的第一章和第五章。 好了，这就说说清楚了。 关于这个未 pack 是怎么一回事儿，根据自己的情况自行选择要不要学习。
那么学的时候，如果要学习，就看这个。 看了之后，看的时候注意第一章和第五章就可以了。 ，经过前面学过了什么 Vue ，学过了一些组件库，也开发量也足够了。 那么这个时候，去看这个 Vue 版的详细版就轻松很多了。
如果说很早的时候在看这个来看这个详细版的话，会有点难度。 但现在就好多了，？ 这一块儿给说清楚。 那么如果说你要关注面试的过程中这些 Vue 版的面试题。
那么你首先要做的第一件事儿，都就得花两三周的时间搞定这个东西。 搞定了这个东西之后，这个课里边没有讲到的，有些我需要补充的，那么在这个笔面试里边，我再给它进行补充。 当然，前提条件你得先看这门课，？ OK，就说到这儿了。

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

**`frontend-webpack-particular-master/frontend-webpack-particular-master/5. 性能优化/5-9. 懒加载/webpack.config.js`**

```javascript
const HtmlWebpackPlugin = require("html-webpack-plugin");
const { CleanWebpackPlugin } = require("clean-webpack-plugin");

module.exports = {
  mode: "production",
  plugins: [
    new HtmlWebpackPlugin({
      template: "./public/index.html"
    }),
    new CleanWebpackPlugin()
  ]
};
```

**`frontend-webpack-particular-master/frontend-webpack-particular-master/5. 性能优化/5-8. tree shaking/webpack.config.js`**

```javascript
const { CleanWebpackPlugin } = require("clean-webpack-plugin");
const DeepScope = require("webpack-deep-scope-plugin").default;
const MiniCss = require("mini-css-extract-plugin");
const Purgecss = require("purgecss-webpack-plugin");
const path = require("path");
const globAll = require("glob-all");
const srcAbs = path.resolve(__dirname, "src"); //得到src的绝对路径
const htmlPath = path.resolve(__dirname, "public/index.html");
const paths = globAll.sync([`${srcAbs}**/*.js`, htmlPath]);

module.exports = {
  mode: "production",
  module: {
    rules: [{ test: /\.css$/, use: [MiniCss.loader, "css-loader"] }]
  },
  plugins: [
    new CleanWebpackPlugin(),
    new DeepScope(),
    new MiniCss(),
    new Purgecss({
      paths
    })
  ]
};
```

**`frontend-webpack-particular-master/frontend-webpack-particular-master/5. 性能优化/5-7. 代码压缩/webpack.config.js`**

```javascript
const { CleanWebpackPlugin } = require("clean-webpack-plugin");
const MiniCssExtractPlugin = require("mini-css-extract-plugin");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const TerserPlugin = require("terser-webpack-plugin")
const OptimizeCSSAssetsPlugin = require('optimize-css-assets-webpack-plugin');
module.exports = {
  mode: "production",
  module: {
    rules: [
      { test: /\.css$/, use: [MiniCssExtractPlugin.loader, "css-loader"] }
    ]
  },
  optimization: {
    // 是否要启用压缩，默认情况下，生产环境会自动开启
    // minimize: true,
    minimizer: [
      // 压缩时使用的插件，可以有多个
      new TerserPlugin(),
      new OptimizeCSSAssetsPlugin()
    ]
  },
  plugins: [
    new CleanWebpackPlugin(),
    new MiniCssExtractPlugin({
      filename: "[name].[hash:5].css"
    }),
    new HtmlWebpackPlugin()
  ],
  stats: {
    colors: true,
    chunks: false,
    modules: false
  }
};
```

**`frontend-webpack-particular-master/frontend-webpack-particular-master/5. 性能优化/5-6. 自动分包/资料.html`**（共 251 行，截取前 250 行）

```vue
<!DOCTYPE html><html><head>
      <title>&#x8BFE;&#x4EF6;</title>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      
      <link rel="stylesheet" href="file:///c:\Users\kevin\.vscode\extensions\shd101wyy.markdown-preview-enhanced-0.5.2\node_modules\@shd101wyy\mume\dependencies\katex\katex.min.css">
      
      

      
      
      
      
      
      
      

      <style>
      /**
 * prism.js Github theme based on GitHub's theme.
 * @author Sam Clarke
 */
code[class*="language-"],
pre[class*="language-"] {
  color: #333;
  background: none;
  font-family: Consolas, "Liberation Mono", Menlo, Courier, monospace;
  text-align: left;
  white-space: pre;
  word-spacing: normal;
  word-break: normal;
  word-wrap: normal;
  line-height: 1.4;

  -moz-tab-size: 8;
  -o-tab-size: 8;
  tab-size: 8;

  -webkit-hyphens: none;
  -moz-hyphens: none;
  -ms-hyphens: none;
  hyphens: none;
}

/* Code blocks */
pre[class*="language-"] {
  padding: .8em;
  overflow: auto;
  /* border: 1px solid #ddd; */
  border-radius: 3px;
  /* background: #fff; */
  background: #f5f5f5;
}

/* Inline code */
:not(pre) > code[class*="language-"] {
  padding: .1em;
  border-radius: .3em;
  white-space: normal;
  background: #f5f5f5;
}

.token.comment,
.token.blockquote {
  color: #969896;
}

.token.cdata {
  color: #183691;
}

.token.doctype,
.token.punctuation,
.token.variable,
.token.macro.property {
  color: #333;
}

.token.operator,
.token.important,
.token.keyword,
.token.rule,
.token.builtin {
  color: #a71d5d;
}

.token.string,
.token.url,
.token.regex,
.token.attr-value {
  color: #183691;
}

.token.property,
.token.number,
.token.boolean,
.token.entity,
.token.atrule,
.token.constant,
.token.symbol,
.token.command,
.token.code {
  color: #0086b3;
}

.token.tag,
.token.selector,
.token.prolog {
  color: #63a35c;
}

.token.function,
.token.namespace,
.token.pseudo-element,
.token.class,
.token.class-name,
.token.pseudo-class,
.token.id,
.token.url-reference .token.variable,
.token.attr-name {
  color: #795da3;
}

.token.entity {
  cursor: help;
}

.token.title,
.token.title .token.punctuation {
  font-weight: bold;
  color: #1d3e81;
}

.token.list {
  color: #ed6a43;
}

.token.inserted {
  background-color: #eaffea;
  color: #55a532;
}

.token.deleted {
  background-color: #ffecec;
  color: #bd2c00;
}

.token.bold {
  font-weight: bold;
}

.token.italic {
  font-style: italic;
}


/* JSON */
.language-json .token.property {
  color: #183691;
}

.language-markup .token.tag .token.punctuation {
  color: #333;
}

/* CSS */
code.language-css,
.language-css .token.function {
  color: #0086b3;
}

/* YAML */
.language-yaml .token.atrule {
  color: #63a35c;
}

code.language-yaml {
  color: #183691;
}

/* Ruby */
.language-ruby .token.function {
  color: #333;
}

/* Markdown */
.language-markdown .token.url {
  color: #795da3;
}

/* Makefile */
.language-makefile .token.symbol {
  color: #795da3;
}

.language-makefile .token.variable {
  color: #183691;
}

.language-makefile .token.builtin {
  color: #0086b3;
}

/* Bash */
.language-bash .token.keyword {
  color: #0086b3;
}

/* highlight */
pre[data-line] {
  position: relative;
  padding: 1em 0 1em 3em;
}
pre[data-line] .line-highlight-wrapper {
  position: absolute;
  top: 0;
  left: 0;
  background-color: transparent;
  display: block;
  width: 100%;
}

pre[data-line] .line-highlight {
  position: absolute;
  left: 0;
  right: 0;
  padding: inherit 0;
  margin-top: 1em;
  background: hsla(24, 20%, 50%,.08);
  background: linear-gradient(to right, hsla(24, 20%, 50%,.1) 70%, hsla(24, 20%, 50%,0));
  pointer-events: none;
  line-height: inherit;
  white-space: pre;
}

pre[data-line] .line-highlight:before, 
pre[data-line] .line-highlight[data-end]:after {
  content: attr(data-start);
  position: absolute;
  top: .4em;
  left: .6em;
  min-width: 1em;
  padding: 0 .5em;
  background-color: hsla(24, 20%, 50%,.4);
  color: hsl(24, 20%, 95%);
  font: bold 65%/1.5 sans-serif;
  text-align: center;
  vertical-align: .3em;
  border-radius: 999px;
  text-shadow: none;
…（原文过长，此处省略）
}
```

## 相关资料

- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- [HTTPσìÅΦ««.pdf](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_30%E6%9C%9F_01.level%20one_10.%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93_2022.10.09_%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93%E5%92%8C%E5%B7%A5%E7%A8%8B%E5%8C%96%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_HTTP%CF%83%C3%AC%C3%85%CE%A6%C2%AB%C2%AB~0141bb97.pdf)
- [资料.pdf](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_30%E6%9C%9F_01.level%20one_10.%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93_2022.10.09_%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93%E5%92%8C%E5%B7%A5%E7%A8%8B%E5%8C%96%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99~d7d8b62e.pdf)
- [资料.pdf](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_30%E6%9C%9F_01.level%20one_10.%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93_2022.10.09_%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93%E5%92%8C%E5%B7%A5%E7%A8%8B%E5%8C%96%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99~4aad53dc.pdf)
- [资料.pdf](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_30%E6%9C%9F_01.level%20one_10.%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93_2022.10.09_%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93%E5%92%8C%E5%B7%A5%E7%A8%8B%E5%8C%96%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99~a84c9203.pdf)
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- [package-lock.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-10.%20%E6%8A%BD%E7%A6%BBcss%E6%96%87%E4%BB%B6_package-lock~52c50b15.json)
- [package.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-10.%20%E6%8A%BD%E7%A6%BBcss%E6%96%87%E4%BB%B6_package~9828d3bc.json)
- [package-lock.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-2.%20%E5%88%A9%E7%94%A8webpack%E6%8B%86%E5%88%86css_package-lock~c099807c.json)
- [package.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-2.%20%E5%88%A9%E7%94%A8webpack%E6%8B%86%E5%88%86css_package~d11da3be.json)
- [package-lock.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-5.%20css%20module_package-lock~aea45b4e.json)
- [package.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-5.%20css%20module_package~f634605a.json)
- [package-lock.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-6.%20%E9%A2%84%E7%BC%96%E8%AF%91%E5%99%A8less_package-lock~baeddcc6.json)
- [package.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-6.%20%E9%A2%84%E7%BC%96%E8%AF%91%E5%99%A8less_package~af97caab.json)
- [package-lock.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-7.%20%E5%9C%A8webpack%E4%B8%AD%E4%BD%BF%E7%94%A8less_package-lock~7ba9ebda.json)
- [package.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-7.%20%E5%9C%A8webpack%E4%B8%AD%E4%BD%BF%E7%94%A8less_package~f9beb6a9.json)
- [package-lock.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-8.%20PostCss_package-lock~e51f1ba3.json)
- [package.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-8.%20PostCss_package~2415f22a.json)
- [package-lock.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-9.%20%E5%9C%A8webpack%E4%B8%AD%E4%BD%BF%E7%94%A8postcss_package-lock~54eaa9ce.json)
- [package.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-9.%20%E5%9C%A8webpack%E4%B8%AD%E4%BD%BF%E7%94%A8postcss_package~37ee9627.json)
- [settings.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E5%89%8D%E7%AB%AF%E4%B8%89%E9%98%B6%E6%AE%B5%E5%A4%A7%E5%8E%82%E7%AC%94%E9%9D%A2%E8%AF%95%E4%B8%93%E9%A2%98%E7%9B%B4%E6%92%AD%E5%9B%9E%E6%94%BE_%EF%BC%88%E7%AC%AC%E4%B8%80%E6%89%B9%EF%BC%892022.06.22-08.12%E4%B8%89%E9%98%B6%E6%AE%B5%E7%9B%B4%E6%92%AD_2022.07.26_%E5%B7%A5%E7%A8%8B%E5%8C%96%E7%AC%94%E9%9D%A2%E8%AF%95%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_2022.07.26_%20%E5%B7%A5%E7%A8%8B%E5%8C%96%E7%AC%94%E9%9D%A2%E8%AF%95%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_easy-webpack_.vscode_settings~71c66c1e.json)
- [settings.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E5%89%8D%E7%AB%AF%E4%B8%89%E9%98%B6%E6%AE%B5%E5%A4%A7%E5%8E%82%E7%AC%94%E9%9D%A2%E8%AF%95%E4%B8%93%E9%A2%98%E7%9B%B4%E6%92%AD%E5%9B%9E%E6%94%BE_%EF%BC%88%E7%AC%AC%E4%B8%80%E6%89%B9%EF%BC%892022.06.22-08.12%E4%B8%89%E9%98%B6%E6%AE%B5%E7%9B%B4%E6%92%AD_2022.07.26_%E5%B7%A5%E7%A8%8B%E5%8C%96%E7%AC%94%E9%9D%A2%E8%AF%95%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_2022.07.26_%20%E5%B7%A5%E7%A8%8B%E5%8C%96%E7%AC%94%E9%9D%A2%E8%AF%95%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_easy-webpack_.vscode_settings~71c66c1e.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E5%89%8D%E7%AB%AF%E4%B8%89%E9%98%B6%E6%AE%B5%E5%A4%A7%E5%8E%82%E7%AC%94%E9%9D%A2%E8%AF%95%E4%B8%93%E9%A2%98%E7%9B%B4%E6%92%AD%E5%9B%9E%E6%94%BE_%EF%BC%88%E7%AC%AC%E4%B8%80%E6%89%B9%EF%BC%892022.06.22-08.12%E4%B8%89%E9%98%B6%E6%AE%B5%E7%9B%B4%E6%92%AD_2022.07.26_%E5%B7%A5%E7%A8%8B%E5%8C%96%E7%AC%94%E9%9D%A2%E8%AF%95%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_2022.07.26_%20%E5%B7%A5%E7%A8%8B%E5%8C%96%E7%AC%94%E9%9D%A2%E8%AF%95%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_easy-webpack_package-lock~7f0e96c6.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E5%89%8D%E7%AB%AF%E4%B8%89%E9%98%B6%E6%AE%B5%E5%A4%A7%E5%8E%82%E7%AC%94%E9%9D%A2%E8%AF%95%E4%B8%93%E9%A2%98%E7%9B%B4%E6%92%AD%E5%9B%9E%E6%94%BE_%EF%BC%88%E7%AC%AC%E4%B8%80%E6%89%B9%EF%BC%892022.06.22-08.12%E4%B8%89%E9%98%B6%E6%AE%B5%E7%9B%B4%E6%92%AD_2022.07.26_%E5%B7%A5%E7%A8%8B%E5%8C%96%E7%AC%94%E9%9D%A2%E8%AF%95%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_2022.07.26_%20%E5%B7%A5%E7%A8%8B%E5%8C%96%E7%AC%94%E9%9D%A2%E8%AF%95%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_easy-webpack_package-lock~7f0e96c6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E5%89%8D%E7%AB%AF%E4%B8%89%E9%98%B6%E6%AE%B5%E5%A4%A7%E5%8E%82%E7%AC%94%E9%9D%A2%E8%AF%95%E4%B8%93%E9%A2%98%E7%9B%B4%E6%92%AD%E5%9B%9E%E6%94%BE_%EF%BC%88%E7%AC%AC%E4%B8%80%E6%89%B9%EF%BC%892022.06.22-08.12%E4%B8%89%E9%98%B6%E6%AE%B5%E7%9B%B4%E6%92%AD_2022.07.26_%E5%B7%A5%E7%A8%8B%E5%8C%96%E7%AC%94%E9%9D%A2%E8%AF%95%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_2022.07.26_%20%E5%B7%A5%E7%A8%8B%E5%8C%96%E7%AC%94%E9%9D%A2%E8%AF%95%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_easy-webpack_package~2e47ba49.json)
- 2022.07.26__工程化笔面试题指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[ESLint](/2026/12/05/duiyi/1769-interview-m07-003/) ｜ 下一篇：[webpack scope hoisting](/2026/12/05/duiyi/1771-interview-m07-005/) ➡️ ｜ 返回模块 ｜ 所属合集
