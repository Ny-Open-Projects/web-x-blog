---
disableNunjucks: true
title: "webpack scope hoisting"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "07 工程化"]
---

# webpack scope hoisting
> **合集**：笔面试专题 ｜ **模块**：07 工程化 ｜ **阅读**：约 8 分钟 ｜ **篇目**：1771 / 2037

**导语**：面试题——**介绍 Webpack Scope Hoisting**。全称作用域提升，Webpack 内置优化：把多个模块合并进同一函数环境，减少函数调用、降低体积。

## 本篇路线

- 默认行为：函数隔离
- 两个问题：体积与效率
- 作用域提升做什么
- 面试标准答法
- 前提条件与两种降级

## 正文

### 一、默认行为

开发环境打包时，Webpack 把**每个模块放进独立函数**里隔离作用域（ webpack runtime 的 module 包裹）。这没有错，但有两个代价：

1. **体积增加**：每个函数的包裹代码都占尺寸，真实工程模块极多；
2. **效率降低**：最高效是「从头到尾没有函数」——每次函数调用都要创建执行上下文、入执行栈，AO/GO 一堆开销。代码重用离不开函数，但函数越少越好。

### 二、作用域提升做什么

**写代码完全不受影响**——该分模块分模块。打包（生产环境）时 Webpack 自动把多个模块**合并到同一函数环境**执行，作用域不再隔离——这就是作用域提升。名字冲突等细节（重命名）它会处理。

### 三、面试标准答法

> Scope Hoisting 是 Webpack 的内置优化，针对模块，**生产环境打包时自动开启**。未开启时每个模块的代码放在独立函数中隔离作用域；开启后把多个模块合并到一个函数环境执行（自动处理命名冲突）。好处：**减少函数调用、提升运行效率、降低打包体积**。

### 四、前提条件

遇到不好处理的情况不能提升：

- 模块被**多个模块引用**；
- **动态导入**（运行时才知依赖什么）；
- **非 ES Module**——CommonJS 本身是动态的。

### 五、两种降级模式

| 模式 | 行为 |
|---|---|
| **concated（阻止）** | 完全照旧：一个模块一个函数 |
| **root** | 把不好处理的模块合并成**一个单独的函数** |

哪种情况用哪种模式，Webpack 内部有规范（如 eval 情况）——面试不问这么细，平时开发零感知（全自动）。

## 本篇要点

- Scope Hoisting = **作用域提升**，Webpack 内置、生产环境自动开启
- 未开启：一模块一函数（隔离）；开启：多模块合并一个函数环境
- 收益：**减少函数调用 + 降低打包体积**
- 不能提升：多模块引用 / 动态导入 / 非 ESM
- 降级两模式：阻止（照旧）与 root（单独合并）

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

来说一下这个 Webpack Scope Hoisting 这个，它其实就是一道面试题。 他会问你，请你介绍一下这个 Webpack Scope Hoisting，或者说这个到底是干嘛用的？ 其实这个东西还是比较简单的。 它是它的全称叫做 Webpack 作用域优化，其实这个单词，里面稍微翻译一下，你能得到这个答案。
Scope 什么意思？ 作用域？ Hoisting ，就是提升。 表示的是 WePack 作用域提升，这是什么东西？
它其实就是一个 WePack 的优化手段。 简单来说的话，就是，在使用这个 WePack 打包的时候，比方说这里呢有一个小的 Demo 程序，安装的东西呢也很简单，就安装了一个 WePack 一个 WePack 列。
然后，我配置了一下这个两个命令，一个是生产环境打包，一个是开发环境打包在默认情况下，如果说你是一个开发环境打包的话，比方说来 run dev，是不是开发环境打包？
那么这个打包完成之后，下面分析它打包结果。 ，这个结果，之前啊学习的时候都已经看到过了。 它其实就是把每一个模块放到一个函数里边？ 这样子隔离作用域？
这是一个函数，这第 index 是第二，yes 这个模块，然后另外一个模块，你看这里有两个模块，一个是 module 得到一个随机数。 ，导出一个函数。 另外，入口模块，这里呢使用这个函数，循环二十次，每次循环呢得到一个随机数，非常简单。
然后打包结果里边，它就会把这两个模块分开，一个是的入口模块，一个函数？
不用去看里边了，它是不是一个函数？ 是个函数吧。
然后，这个是 module？
另外一个模块还会把它放到一个函数里边，这是它的打包结果。 那么这样子一来，其实没有什么问题。 说有什么问题，没有什么问题。 你就应该这样做，隔离作用域。
但是，在运行的时候会产生两个问题。 一个问题，函数太多了，那势必会增加打包结果的代码？ 你看，两个函数，你首先得这么一坨得写吧？ 这些东西都得写，这些都会占用文件的尺寸，会增加的代代码的最终打包结果的尺寸，这是一个。
第二个问题，会影响，或多或少会影响那个。 执行效率为什么？ 因为其实最高的执行效率是什么？ 就没有函数，就从头的执行到尾。
当然这是不可能的？ 因为要追求那个代码重重用，所以函数肯定得得有，但是函数越少越好，不要有整那么多函数。 每一次函数调用，之前学根据之前学过的知识，都会有哪些事情要做？ 是不是要有一个就是执行站？
会添创建执行上下文，然后把执行上下文呢添加到执行站。 执行上下文里边又有 a o v o 一大堆东西，所以说，要提高执行效率的话，函数不能避免。 但是，可以在打包的时候，尽量优化的代码，减少函数的生成。 那么，这是如果说把它每一个模块放到一个函数里边，那么就会造成这两个问题啊：一个就是代码尺寸会增加，第二个呢是运行效率呢会有点低。
因为知道，在真实的开发里边，一个工程、一个完整的工程模块那多得不得了？ 做过一些项目了，就是之前的无忧的一些项目，那这个项目里边你看这个模块是不是特别多？ 就是这么一个道理。 因此，这一块要优化，怎么优化？
其实，就需要就可完全可以，在打包，就我不影响写代码，写代码你该咋写，该分模块分模块，该写函数写函数。 只是在打包的时候，让 WePack 呢自动帮优化。 其实，什么也不用干，啥也不用干，WePack 自动帮完成了。 ，就是它在打包的时候，它会把这些模块呢合并到一起，就是这个意思。
合并到一起了之后，它们的作用域是不是就不再隔离了？ 那么就相当于是把作用域提升到了一个作用域里边，这就叫做作用域提升那么什么情况下 WePack 会干这样的事儿？ 非常简单，你只要生产环境打包就可以了。 比方说现在，因为最终代码写完之后要放到服务器，是不是都会进行生产环境打包？
所以，这里运行是啊 npm run build生产环境打包完成之后，你看一下这个代码，这代码呢就首先它有一些压缩混淆，变变成一行了。 这一一也就那个不是一行，其实只有一行，你看这，是不是只有一行？ ，只是这里排不下了啊把它格式化一下，保存格式化一下。 看这儿，是不是刚才个代码？
得到一个随机数的函数变成了 n，然后，循环二十次，输出这个每次输出一个随机数，会发现这个函数和打印这个随机数的代码是不是放到一起了？ 这就是作用与提升，就这么简单，其他的也没啥了。 因此，你这一块面试题怎么回答？ 我给观察一下。
Scop Hosting呢是为Py的内置优化，它针对模块的优化，在生产环境大包的时候呢会自动开启，在没有开启的时候，为Py呢会在会把每一个模块的代码放到一个独立的函数环境里边，就之前看的每一个模块，它会把它用函数来进行隔离，保证作用域相互不影响。 而这个作用域提升的作用，看刚刚相反，它是把多个模块的代码呢合并到一个环函数环境里边执行，就像这儿。 是不是跑到一个函数环境里边去了？ ，当然，他会做一些处理，包括那些名字冲突了怎么办？
他会给你重新命名，他都会进行处理。 那么这样做的好处是为了减少函数的调用，少了一些函数调用的函数少了，自然运行效率就提升了。 同时，也降低了打包体积。 但是这个，它的启用是有一些前提条件的。
如果说遇到一些比较特殊的情况，比方说像某些模块被多次被其他很多模块都在使用。 那么这个时候它就不好处理了，它还或者是你用了动态导入，动态导入了，因为，它也不知道你到时候什么情况下会有依赖，什么情况下会导入什么模块儿，因为动态导入的时候，知道要动态导入的时候，这个还可以写一个变量？ 所以它这个就不好不不是很好办了。 ，还有一些时候，还有一些就是那种非 ES module，就是那个用 Common JS 的方式来进行导入导出。
因为用这种方式的话，会本身就是动态的？ 因为知道 Common 基础本身就是动态的，所以说它也会有这样的一个问题。 那么这个时候，它就会做一些其他处理，就不能用这种方式了。 那么具体来说，它到底是怎么处理？
什么情况下做什么处理？ 面试他不会问到，因为这一块呢就细节又非常细了。 如果说有兴趣的，可以看这个文档。 ，这个文档里边它描述的很详细，就这一块。
看这一块，他告诉你，这他也如果说遇到这样的，如果说他遇到不好处理的情况，他会有两种模式，一种呢叫做 prevent，叫阻止，阻止模式。 阻止模式的话，那就比较简单了，它就是完全跟之前一样，一个模块，一个函数。 还有一种模式，叫做 root， root 模式，在这啊 root 模式 root 模式呢是把那些这些模块呢把它合并到一起，放到一个单，放到一个函数环境里边。 比方说这里呢有。
有这么一些模块，这么一些模块。 ，他突然发现了这些这三个模块不好处理，比方说他你是用那个动态导入的，或者是这三个模块被多个被其他多个模块使用，那么这个时候，它不是很好处理的，不是很好处理怎么办？ ，它也不会。 如果说使用 root，如果说使用那个 prevent 模式的话，那么它就会一个模块一个函数； 但是如果说使用那个入层模式的话，那么它就会把这三个模块合并成一个函数。
单独的函数来进行打包。 那么具体用哪一种模式的话，它下边有有规范，不是规范，它下边有这个它的做法。 如果说非 ES6的模块，它使用这个模式，等等，你可以自己看一下。 比方说使用 EVA 的话，它会使用这种模式，等等。
这一块呢就不再多说了，因为这一块只是为了解决一个面试题，跟平时开发没有任何关系，因为它都是自动完成的，就说一下这个。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-webpack-particular-master/frontend-webpack-particular-master/3. css工程化/3-8. PostCss/资料.html`**（共 251 行，截取前 250 行）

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

**`frontend-webpack-particular-master/frontend-webpack-particular-master/1. webpack核心功能/1-2. webpack的安装和使用/资料.html`**（共 251 行，截取前 250 行）

```vue
<!DOCTYPE html><html><head>
      <title>&#x8BFE;&#x4EF6;</title>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      
      <link rel="stylesheet" href="file:///c:\Users\kevin\.vscode\extensions\shd101wyy.markdown-preview-enhanced-0.5.0\node_modules\@shd101wyy\mume\dependencies\katex\katex.min.css">
      
      

      
      
      
      
      
      
      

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
- [package-lock.json](../../materials/frontend-interview-engineering-master_frontend-interview-engineering-master_05.%20webpack%20scope%20hoisting_demo_package-lock~f530421e.json)
- [package.json](../../materials/frontend-interview-engineering-master_frontend-interview-engineering-master_05.%20webpack%20scope%20hoisting_demo_package~fdc2cf6f.json)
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
- 2022.07.26__工程化笔面试题指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[关于webpack的诸多问题](/2026/12/05/duiyi/1770-interview-m07-004/) ｜ 下一篇：[webpack5更新了什么](/2026/12/05/duiyi/1772-interview-m07-006/) ➡️ ｜ 返回模块 ｜ 所属合集
