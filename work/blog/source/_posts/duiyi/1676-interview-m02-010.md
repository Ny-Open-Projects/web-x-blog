---
disableNunjucks: true
title: "CSS3的calc函数"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS3的calc函数
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 6 分钟 ｜ **篇目**：1676 / 2037

**导语**：CSS3 的 **calc() 函数**：属性值可计算——支持百分比与像素**混合运算**，解决绝对定位下 margin:auto 失效的居中难题。

## 本篇路线

- 适用范围：长度/数值/时间/角度/频率
- 场景：绝对定位水平居中
- calc 一步到位
- 混合单位运算

## 正文

### 一、适用范围

calc() 可用于**任何长度、数值、时间、角度、频率**属性的值计算——替代直接写死的值。

### 二、场景：绝对定位水平居中

普通流的水平居中用 `margin: 0 auto` 即可；但一旦**绝对定位**，margin 的 auto 就失效了。

传统方案三步：

```css
position: absolute;
left: 50%;
margin-left: -150px;   /* 宽度 300 的一半，取负值往回拉 */
```

麻烦在：**宽度必须写死**才能算出负 margin 的值。

### 三、calc 一步到位

```css
position: absolute;
left: calc(50% - 150px);
```

一行搞定——**百分比减像素**，两种不同单位直接混合运算。

### 四、混合单位运算

calc 的核心价值：**% 与 px 等不同单位可以混合加减乘除**——不依赖写死的数值，自适应场景天然支持。

> 注意：运算符（+ -）两侧必须有空格，否则解析失败。

## 本篇要点

- calc() 支持 %、px、em、vh 等混合运算
- 绝对定位居中从三步变一步
- 运算符两侧必须有空格
- 自适应布局的数学计算利器

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，本篇的话，下面分析这个 CSS 三新增的这个 CLC 这个函数。
## 首先还是一道这个贯穿的这个面试题
这个面试提问的是 CSS 的这个计算属性？ 那这计算属性的话，其实就是，指的什么？ 指的是这个啊 CLC 这个函数，通过这个函数来计算出属性值。 那这个的话是 CSS 三新增的一个功能。
它可以干嘛？ 它可以就是，你看这个 MDN 的解释，它可以用在任何长度、数值、时间、角度、频率等处。 语法如下，比如这边这个是你的这个属性名，然后以前的话对应的是不是属性名后面是不是对应一个值，是不是就完事儿了？ 那这里的话不一样，这里的话我不是说直接给个值，而是干嘛？
而是调用了这个 CALC 这个函数，然后接下来计算出最终的值。 ，那我这边，此处举个例子，我举个什么例子？ 我举个这个水平居中的例子。 比如说这边的话，有个这个div div，然后接下来的话，我这边设置一下style style，然后星号，然后先把那个默认的margin那些去了。
OK，好，然后接下来的话，这个div这个div的话，我设置它宽是100。 高色一百，给个颜色，red，OK，好了，现在的话，我这边是不是就有这么一个 div然后接下来的话，我要设置它这个水平居中。 ，有的说水平居中很简单，我这边呢直接 margin 零 auto？ ，直接这个样子然后接下来一刷新，是不是这个盒子就水平居中了但是比如说我现在。
现在的话，我比如说我对这个盒子，我进行一个什么？ 进行一个这个绝对定位，absolute。 那你就会发现，当你对这个盒子进行一个绝对定位之后，它的这个 margin ，这个就失效了。
然后接下来这边，刷新，你看你还能不能通过这个 margin 零 auto 这个 auto 来进行一个这个居中？
这不就不行了？ 就不行了。 那怎么办？ 让我这边的话，我就可以通过设置它的这个 margin left，啊 margin left 设置为多少？
设置为百分之五十。 ，对的，百分之五十。
然后接下来的话，这边下面分析刷新
OK，刷新的话，然后接下来你看它这个盒子居中没有？ ，可能有的看不出来，觉得好像居中。 我把这个稍微改一下，我把这个改成一个比如三百，改成三百你就看得出来了。 比如这边刷新，你看一下有没有居中？
有没有居中？ 是没有居中，为什么？ 因为你的 lift 的值你设的是百分之五十，是不是一半？ 所以接接下来的话，你还需要再设置一下，设置什么？
再设置它的这个 lift 值，lift 值为这个，我看一下，这边应该是这样子，应该是 lift，lift 设置百分之五十。 ，lift的设置百分之五十，OK，好，然后接下来的话，这边 margin lift 设置为什么？ 设置为它宽度的一半的负的这个值，负的一百五，负的一百五是不是刚好就是这个宽度的一半？ 一百五，这边是三百，是不是宽度的一半？
但是要设置成负的值，负的值你想想 margin lift的如果是正的值，正的值它是不是应该是往右边？ 是不是应该是往右边这个走？ 但是我设了负的值，负的值它是不是就是往左边走？
然后将这边刷新
你看这样子是不是它就水平居中了？ 这样子就水平居中了。 但是这样子的话，它非常的麻烦，看到没有？ 非常的麻烦。
那我这边就可以干嘛？ 这边的话，我就可以使用这个 CALC 。 比如说我这边直接设置 left，left 之前写的是什么？ 是不是写的是百分之五十？
那现在你就可以用什么？ 用这个 CALC，好，设置为百分之五十，但是要减去什么？ 减去一个。 一百五十像素，看到没有然后接下来这边刷新一下，刷新一下，你看是不是仍然水平居中了？
仍然水平居中了。 ，这个的话就是 CA C 三给提供的这个计算的这个函数 CALC，非常的方便，非常方便。 并且你注意，就是我这边我在计算的时候，两边的话一个是用的是什么？ 是不是一个用的是百分比，一个是用的是这个像素？
它是不是仍然能够进行一个？ 计算？ 这样子的话就非常的方便了啊回到这边，可以用于任何长度、数值、时间、角度、频率的，看到没有？
然后可以是用常见的加、减、乘、除来进行这个计算啊
但是注意什么？
## 注意就是这个加号和这个减号必须用空格隔开，必须用空格隔开
为什么？ 原因很简单，你如果像这样写，这样子写的话，它这边的话有可能这个它会被解析成什么？ 是负八像素？ ，会解析成可能是一个负值，所以它这边它就会报错。
所以你必须干嘛？ 必须就是，你看这边减号和两边的这个值是不是要把它分开？ 看到没有？ 必须要分开！
下面是一个这个示例，这个示例其实就是刚才那个，就是刚才那个。 你看我这边用的是这个 lift。 ，然后在这边还设置了什么？ 设置了这个 top， top 百分之五十减去这个五十，减去这个五十，因为它这个高度是一百，那接下来它这边你这个盒子是不是就是这个水平垂直居中了？
看到没有？ ，这个就是关于 C 三新增的这个 CLC 这个函数那回到下面真题解答，就这边解答 CSS 计算属性知道吗？ 那你这边就写，这个就是 CLC 这个函数。 ，支持所有的 CSS 长度单位，运算符前后需要保留一个空格，看到没有？
你就这样子回答就可以了，下去的话可以自己试一试，特别是没用过的试一试，真的很方便！ 我现在写的话，我都很喜欢用这个函数，太方便了本篇就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-css-master/frontend-interview-css-master/18. CSS3 遮罩/课堂代码/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
    <style>
        div {
            width: 600px;
            height: 300px;
            /* border: 100px solid; */
            margin: 50px auto;
            background: url('./zelda.jpg') no-repeat center/cover;
            /* 接下来我要设置遮罩 */
            /* -moz-mask-image:url('./mask.png'); */
            /* -webkit-mask-image: linear-gradient(transparent 10%, blue); */
            /* -moz-mask-repeat:no-repeat; */
            /* -moz-mask-position: center; */
            /* -webkit-mask-size: cover; */
            /* -webkit-mask-origin:content-box; */
            /* -webkit-mask-clip: content-box; */
            /* mask-mode: luminance; */

            /* 设置倒影 */
            /* 第一个值是倒影的位置（上下左右） */
            /* 上 above 下 below 左 left 右 right */
            /* 第二值是倒影距离 */
            /* 第三个值是一个遮罩 */
            -webkit-box-reflect: below 15px linear-gradient(transparent 10%, blue);
        }
    </style>
</head>

<body>
    <div class="mask"></div>
</body>

</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.15__html css第四课《讲demo和测试题》/index.css`**

```css
* {
    margin: 0;
    padding: 0;
    list-style: none;
}
body {
    margin: 0;
}
.content {
    width: 1226px;
    height: 460px;
    margin: 0 auto;
    /* background-color:  #fca; */
    position: relative;
}

.bg {
    width: 100%;
}
.bg>img {
    width: 100%;
}

.left-list {
    width: 234px;
    height: 420px;
    padding: 20px 0;
    /* background: #fac; */
    /* rgb red, green blue alpha（透明度） */
    /* background-color: rgba(105,101,101,.6); */
    background-color: #69656599;
    position: absolute;
    top: 0;
    left: 0;
}

.list-item {
    height: 42px;
    line-height: 42px;
    color: #fff;
    padding-left: 30px;
    font-size: 14px;
}
.icon {
    float: right;
    margin-right: 24px;
}
.list-item:hover {
    background: #ff6700;
    cursor: pointer;
}
.detail-content {
    width: 992px;
    height: 460px;
    background-color: #fff;
    position: absolute;
    top: 0;
    left: 234px;
    color: #000;
    border: 1px solid #000;
    display: none;
}
.list-item:hover .detail-content {
    display: block;
}
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.15__html css第四课《讲demo和测试题》/font/demo.css`**（共 251 行，截取前 250 行）

```css
/* Logo 字体 */
@font-face {
  font-family: "iconfont logo";
  src: url('https://at.alicdn.com/t/font_985780_km7mi63cihi.eot?t=1545807318834');
  src: url('https://at.alicdn.com/t/font_985780_km7mi63cihi.eot?t=1545807318834#iefix') format('embedded-opentype'),
    url('https://at.alicdn.com/t/font_985780_km7mi63cihi.woff?t=1545807318834') format('woff'),
    url('https://at.alicdn.com/t/font_985780_km7mi63cihi.ttf?t=1545807318834') format('truetype'),
    url('https://at.alicdn.com/t/font_985780_km7mi63cihi.svg?t=1545807318834#iconfont') format('svg');
}

.logo {
  font-family: "iconfont logo";
  font-size: 160px;
  font-style: normal;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

/* tabs */
.nav-tabs {
  position: relative;
}

.nav-tabs .nav-more {
  position: absolute;
  right: 0;
  bottom: 0;
  height: 42px;
  line-height: 42px;
  color: #666;
}

#tabs {
  border-bottom: 1px solid #eee;
}

#tabs li {
  cursor: pointer;
  width: 100px;
  height: 40px;
  line-height: 40px;
  text-align: center;
  font-size: 16px;
  border-bottom: 2px solid transparent;
  position: relative;
  z-index: 1;
  margin-bottom: -1px;
  color: #666;
}


#tabs .active {
  border-bottom-color: #f00;
  color: #222;
}

.tab-container .content {
  display: none;
}

/* 页面布局 */
.main {
  padding: 30px 100px;
  width: 960px;
  margin: 0 auto;
}

.main .logo {
  color: #333;
  text-align: left;
  margin-bottom: 30px;
  line-height: 1;
  height: 110px;
  margin-top: -50px;
  overflow: hidden;
  *zoom: 1;
}

.main .logo a {
  font-size: 160px;
  color: #333;
}

.helps {
  margin-top: 40px;
}

.helps pre {
  padding: 20px;
  margin: 10px 0;
  border: solid 1px #e7e1cd;
  background-color: #fffdef;
  overflow: auto;
}

.icon_lists {
  width: 100% !important;
  overflow: hidden;
  *zoom: 1;
}

.icon_lists li {
  width: 100px;
  margin-bottom: 10px;
  margin-right: 20px;
  text-align: center;
  list-style: none !important;
  cursor: default;
}

.icon_lists li .code-name {
  line-height: 1.2;
}

.icon_lists .icon {
  display: block;
  height: 100px;
  line-height: 100px;
  font-size: 42px;
  margin: 10px auto;
  color: #333;
  -webkit-transition: font-size 0.25s linear, width 0.25s linear;
  -moz-transition: font-size 0.25s linear, width 0.25s linear;
  transition: font-size 0.25s linear, width 0.25s linear;
}

.icon_lists .icon:hover {
  font-size: 100px;
}

.icon_lists .svg-icon {
  /* 通过设置 font-size 来改变图标大小 */
  width: 1em;
  /* 图标和文字相邻时，垂直对齐 */
  vertical-align: -0.15em;
  /* 通过设置 color 来改变 SVG 的颜色/fill */
  fill: currentColor;
  /* path 和 stroke 溢出 viewBox 部分在 IE 下会显示
      // normalize.css 中也包含这行 */
  overflow: hidden;
}

.icon_lists li .name,
.icon_lists li .code-name {
  color: #666;
}

/* markdown 样式 */
.markdown {
  color: #666;
  font-size: 14px;
  line-height: 1.8;
}

.highlight {
  line-height: 1.5;
}

.markdown img {
  vertical-align: middle;
  max-width: 100%;
}

.markdown h1 {
  color: #404040;
  font-weight: 500;
  line-height: 40px;
  margin-bottom: 24px;
}

.markdown h2,
.markdown h3,
.markdown h4,
.markdown h5,
.markdown h6 {
  color: #404040;
  margin: 1.6em 0 0.6em 0;
  font-weight: 500;
  clear: both;
}

.markdown h1 {
  font-size: 28px;
}

.markdown h2 {
  font-size: 22px;
}

.markdown h3 {
  font-size: 16px;
}

.markdown h4 {
  font-size: 14px;
}

.markdown h5 {
  font-size: 12px;
}

.markdown h6 {
  font-size: 12px;
}

.markdown hr {
  height: 1px;
  border: 0;
  background: #e9e9e9;
  margin: 16px 0;
  clear: both;
}

.markdown p {
  margin: 1em 0;
}

.markdown>p,
.markdown>blockquote,
.markdown>.highlight,
.markdown>ol,
.markdown>ul {
  width: 80%;
}

.markdown ul>li {
  list-style: circle;
}

.markdown>ul li,
.markdown blockquote ul>li {
  margin-left: 20px;
  padding-left: 4px;
}

.markdown>ul li p,
.markdown>ol li p {
  margin: 0.6em 0;
}

.markdown ol>li {
  list-style: decimal;
}

.markdown>ol li,
.markdown blockquote ol>li {
  margin-left: 20px;
  padding-left: 4px;
}

// …（原文过长，此处省略）
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.15__html css第四课《讲demo和测试题》/demo.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
</head>
<body>
    <!-- 文档流 -->
    <!-- 页面元素的排布方式 -->
    <!-- block, 独占整行，可以改变大小 -->
    <!-- inline, 一个挨着一个，不可改变大小-->
    <!-- inline-block 不独占整行，还可以改变大小-->
    <!-- 正常的文档流：不同特性的元素，不同排列方式。 -->
    <!-- 脱离文档流 -->
    <style>
        .road {
            width: 200px;
            border: 2px solid #000;
        }
        .car {
            width: 100px;
            height: 100px;
            margin-bottom: 20px;
            background-color: #fac;
        }
        .fly {
            position: absolute;
            top: 100px;
            left: 100px;
            /* float: left; */
            /* 浮动元素，脱离文档流，但是无法盖住文字（不脱离文字流） */
            /* z-inde 只用于定位 */
            background: #efa;
        }
    </style>
    <!-- <div class="road">
        <div class="car fly">fly car1</div>
        <div class="car">car2</div>
        <div class="car">car3</div>
        <div class="car">car4</div>
    </div> -->

    <!-- 定位的使用，绝对定位，相对定位，定位原则 -->
    <!-- 父子局 -->
    <style>
        .father-1 {
            width: 300px;
            height: 300px;
            background: #fac;
            margin-bottom: 30px;
        }
        .son {
            width: 100px;
            height: 100px;
            background: #cfa;
        }
        .b-1 {
            width: 100px;
            height: 100px;
            background: #cfa;
            /* float: left; */
            position: absolute;
            top: 0;
            left: 0;
            /* 绝对定位：脱离文档流，相对离自己最近的有定位的父级进行定位 */
        }
        .b-2 {
            width: 300px;
            height: 300px;
            background: #fac;
        }
        .father-2 {
            border: 10px solid lime;
            /* 参照物 */
            position: relative;
            /* 保留原来位置，相对原来位置进行定位 */
            /* relative 就是给 absolute 使用的 */
        }
    </style>
    <div class="father-1">
        <div class="son"></div>
    </div>

    <!-- 兄弟局 -->
    <div class="father-2">
        <div class="b-1"></div>
        <div class="b-2"></div>
    </div>
</body>
</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.10__html css第二课《讲demo和测试题》/2nd/q.html`**

```markup
<!--
 * @author: DYZ
 * @Date: 2021-03-10 14:00:39
 * @LastEditors: DYZ
 * @LastEditTime: 2021-03-10 16:50:10
 * @FilePath: \2nd\demo.html
 * @Description: 
-->

<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document</title>
  <style>
    /* 选择父级元素对应的子级元素中的第一个，并且得是p */
    /* p:first-child {
      color: red;
    } */
    /* div p {

    } */
  </style>
</head>
<body>
  <!-- <p>body 第一个p</p>
  <p>body 第二个p</p>

  <div>
    <div></div>
    <p>div的第一个p</p>
  </div> -->

  <!-- 1. 选择器 -->
  <!-- id -->
  <!-- css 选择器只要匹配的，都会被选择。 使用id原则，id唯一 -->

  <!-- DOM (document Object Model)遍历方式，DFS deep first Search -->
  <!-- <div id="app"></div>
  <div id="app"></div> -->
  <!-- class -->
  <!-- <div class="item"></div> -->
  <!-- 标签 -->
  <!-- <div></div>
  <p>1</p> -->
  <!-- 属性 -->
  <!-- <div title="app"></div> -->

  <!-- 伪类 :hover :first-child -->

  <!-- 通配符 * -->
  <!-- <div>1</div>
  <p>2</p>
  <span>3</span> -->

 <!-- 权重 -->
 <!-- important  无穷大 -->
 <!-- 行间样式  1000-->
 <!-- id      100-->
 <!-- class 属性 伪类 10 -->
 <!-- 标签 伪元素 1 -->
 <!-- 通配符 0 -->
 
 <!-- 10进制 逢十进一   -->
 <!-- 256进制 浏览器初期 -->
 <!-- 65536 2^16 -->

  <!-- <style>
    /* class 为 wrapper 下面的 第一个class 为 demo的元素 */
    /* demo1 10 10 10 30 */
    .wrapper .demo:first-child {
      background-color: tomato;
    }
    /* demo1 20 */
    .wrapper .demo1 {
      background-color: yellow;
    }
    /* demo2 20 */
    .wrapper .demo2 {
      background-color: pink;
    }
    /* demo3  100*/
    #demo3 {
      background-color: red;
    }
    /* demo123 20 */
    .wrapper .demo {
      width: 200px;
      height: 200px;
      background-color: aqua;
    }
    /* demo123 10 */
    .wrapper * {
      background-color: blueviolet;
    }
    
  </style>
  <div class="wrapper">
    <div id="demo1" class="demo demo1">demo1</div>
    <div id="demo2" class="demo demo2">demo2</div>
    <div id="demo3" class="demo demo3">demo3</div>
  </div> -->

  <!-- third -->
<style>
  /* div {
    width: 100px;
    height: 100px;
    background-color: red;
    padding: 10px 20px 5px;
    border: 3px solid #caf;
    margin-left: 100px;
  } */
  div {
    box-sizing: border-box;
    width: 100px;
    height: 100px;
    /* padding: 50px; */
    border: 10px solid #caa;
    background: red;
    margin: 10px;
  }
  
</style>
  <!-- 左border + 左padding + content +右padding + 右border --> 
  <!-- ie盒子模型 -->
  <!-- width = border padding  + content ()-->
  <div></div>
   
  <!-- BFC (block format context 块级格式化上下文)-->

  <!-- 什么是书 -->
  <!-- BFC 能做什么事 -->

  <!-- 功能性角度 -->
  <!-- bfc 能包裹浮动元素 -->
  <!-- bfc 亲兄弟明算账 -->
  
</body>
</html>
```

## 技术图示

![exam2.jpg](/images/duiyi/83d9bbed0b51.jpg.jpg)

*exam2.jpg*

![exam3.jpg](/images/duiyi/2ce2b41d8076.jpg.jpg)

*exam3.jpg*

![mouse.jpg](/images/duiyi/071096b3d0af.jpg.jpg)

*mouse.jpg*

## 相关资料

- CSS3的calc函数.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[import指令](/2026/12/05/duiyi/1675-interview-m02-009/) ｜ 下一篇：[CSS3的媒介(media)查询](/2026/12/05/duiyi/1677-interview-m02-011/) ➡️ ｜ 返回模块 ｜ 所属合集
