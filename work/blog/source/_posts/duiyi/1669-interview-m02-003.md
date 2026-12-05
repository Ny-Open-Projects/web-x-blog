---
disableNunjucks: true
title: "隐藏元素方式总结"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# 隐藏元素方式总结
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 8 分钟 ｜ **篇目**：1669 / 2037

**导语**：面试题——**隐藏元素的方案有哪些**？只答 display:none / visibility:hidden / opacity:0 不够全面。正确姿势：先分**三大类**，每类再列举。

## 本篇路线

- 三大分类标准
- 完全隐藏两种
- 视觉隐藏六种
- 语义隐藏一种
- 答题模板

## 正文

### 一、三大分类

| 类别 | 特点 |
|---|---|
| **完全隐藏** | 从**渲染树消失** + 不占据空间 |
| **视觉上隐藏** | 看不到，但**占据空间**（仍在渲染树） |
| **语义上隐藏** | 读屏软件**不可读**；空间正常、肉眼可见 |

### 二、完全隐藏（2 种）

- **display: none**——连空间一起消失，后面盒子顶上来；
- **hidden 属性**（HTML5 新增）——`<div hidden>`，效果同 display:none。**知道这个的人少，面试答出可加分**。

### 三、视觉上隐藏（6 种）

| 方式 | 原理 |
|---|---|
| opacity: 0 | 全透明，空间照占 |
| visibility: hidden | 不可见，空间照占 |
| 绝对/固定定位 + 负 top/left | **脱离标准流**移出视口——但**仍在渲染树**，属视觉隐藏 |
| margin-left 大负值 | 把盒子推到视口外 |
| 宽高 0 + overflow: hidden | 元素存在，只是宽高为 0 |
| 裁剪（clip-path，CSS3 新增） | 裁掉可见区域 |

**判别要点**：只要元素**还在渲染树里**（脱离文档流 ≠ 从渲染树消失），就是视觉隐藏，不是完全隐藏。

### 四、语义上隐藏（1 种）

**aria-hidden="true"**——屏幕阅读器读不出来（为残障人士优化阅读体验）；正常占据空间、肉眼可见。

### 五、答题模板

> 先分**三大类**并说明各类特点 → 每类列举两种以上方式（完全：display:none、hidden；视觉：opacity:0、visibility:hidden、再加负定位/负 margin/宽高 0/裁剪；语义：aria-hidden）——这样答就比较完美了。

## 本篇要点

- 分类三档：**渲染树消失 / 占空间不可见 / 读屏不可读**
- 完全隐藏：display:none + **hidden 属性**（加分项）
- 视觉隐藏六式：透明度/可见性/负定位/负 margin/宽高 0/裁剪
- 脱离文档流 ≠ 离开渲染树
- 语义隐藏：**aria-hidden="true"**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇的话，下面分析这个，关于这个隐藏元素有些什么方式？ 来做一个总结这里的话，首先还是就是有一道这个面试题，他就直接问你，隐藏页面中的某一个元素，它的方法有哪些？ 那一遇到这种面试题，有的自然就想到，这个简单，display none？
然后或者这个呃 visibility hidden
或者这个 opacity 它设置为零，大致就这么一些方式。 但这个的话，你回答的其实不够全面。 为什么说它不够全面？ 因为其实的话，首先隐藏元素，就是从这个隐藏元素这个动作，其实就可以分为三大类，看到没有？
这个就是关于隐藏元素，就可以分为三大类，哪三大类？ 一个叫做完全隐藏。 什么叫做完全隐藏？ 就是你的元素从这个渲染树中消失，并且是不占据空间的。
这个叫做完全隐藏，比如说的 display none，它就是，你不你使用这个 display none 之后，它是不是连空间都会就是不会占据空间？
然后还有一个叫做什么？
还有一个叫做视觉上的隐藏。 什么叫做视觉上的隐藏？ 就是你这个东西，你只是就是看不到它，但是呢它是占据空间的，它还是占据空间的。
然后接下来的话就是这个语义上的隐藏
什么叫语义上的隐藏？ 就是我的这个读屏软件不可读，比如说有一些这个阅读器，屏幕阅读器，给这个盲人用的。 那接下来这个读屏软件它是不可读的，但是这个正常空间，它是就是正常占据这个空间，这边是空间，正常占据空间的，并且的话，然后你也是看得到的，只不过它语义上进行了一个隐藏，？ 好了，接下来一个来看。
## 首先，第一个完全隐藏
完全隐藏的话，这边的话就是，首先第一个就是这个 display 。 这边来写一个，比如这边呢有两个 div，一个两个，然后这边呢给个 class，class 这个是 one，这个 class 这个给个 two，然后接下来的话，这边的话 style，然后先把那个 margin 那些去一下，margin padding。
然后接下来整个 div ，都设置它宽是有一百五，高是一百五啊
然后接下来的话，这边点 one，给它一个背景颜色，比如说 red
然后点 two，给它一个背景颜色， blue
OK，很简单的一段样式啊然后接下来这边过来看一下刷新现在的话是不是就是有这么两个 div ，两个盒子那接下来的话，我针对第一个。 我设置什么？ 设置 display none，那这个是不是就是完全隐藏？ 你一刷新，刷新之后，然后接下来的话，这个盒子蓝色这个盒子是不是就往上走？
为什么？ 因为红色那个盒子它已经完全隐藏了？ ，这是这个。 那还可以使用什么？
还可以使用这个，H5的新增属性 hidden，这边来试一下。 ，先把这个去掉，这个去掉它是不是又出来了？ 又出来了然后接下来在这边，通过这个 hidden 属性来写一下然后接下来这边刷新，是不是上去了？ ，这边就上去了。
所以这个的话就是完全隐藏，有这么两种形式。 一般这个的话都知道，这个的话可能知道的要少一些。 所以你面试的时候你能把这个答出来，其实是可以给你加分的然后接下来第二个，第二个就是视觉上的隐藏。 视觉上的隐藏，顾名思义，它是不是还会占据这个空间？
那接下来这边来试一下。 ，首先的话就是这个 opacity ，把这个删掉这边呢就是 opacity，把它变成零，其实就是让它透明了然后接下来这边刷新一下，你看这个的话，视觉上是不是就隐藏了，看不到了？ 但是位置还在，为什么？ 因为这个，这个 DL V 还在这儿啊然后接下来还有一个就是什么？
还有一个就是熟知的，visibility hidden ，这个的话也是经常用的一种，比如我这边的话改成 visibility hidden。
然后接下来的话，这边啊 hidden？
visibility hidden 好，刷新看到没有？ 是不是仍然是隐藏了？
然后接下来这个，在这个位置，说明它是不是占据空间了？
然后接下来还有一些其他的方式，这些方式可能就是知道的要少一些了啊
下面分析，首先就是通过绝对定位，绝对定位怎么做？ ，比如我把这个盒子设成这个绝对定位或者什么？ 固定定位，然后接下来通过 top 和 left 值。 看到没有？
我 lift 我设一个很大的 lift 负九，然后加 top 负九来试一下嘛然后接下来来到这边儿，让它绝对定位啊然后接下来的话，这边下面分析，刷新，刷新，OK，它是不是就出去了？ ，有的说出去了，那它这个盒子它就上去了，这个盒子就上去了，那这个是不是说明它是那个完全隐藏了？ 其实不是。 你这个盒子上去的话，只是因为什么原因它上去？
什么原因？ 因为你这边设置的是绝对定位？ 你设置的绝对定位，它脱离这个标准流了，因为它脱离标准流，所以说这个盒子是不是就上去了？ 但是它还是在什么？
是不是还是在那个渲染树里面？ 所以说它还是什么？ 还是这个视觉上的隐藏，明白没有？ 分类是分到这个视觉上，这个视觉上隐藏，这个类里面的。
然后接下来还有什么？
还有就是设置这个 margin ，比如 margin left ，然后设置一个很大的这个负值。 比如这边来试一下，比如这个好。
然后接下来的话，这边刷新，刷新，看到没有？
你这个盒子是不是就是，你设置了 margin left，然后设了负值，负值它是不是往左边走？
然后你设置了一个很大的负值，看到没有？
OK然后接下来还有什么？ 还有就是设置宽高为零，宽高为零，overflow hidden。 ，比如这边，来试一下，然后这边粘过来，好，然后接下来的话，这边刷新，是不是也可以？ 那有说，你这个也上去了的吗？
也上去了，为什么上去？ 因为我这边的话，宽高为零，宽高为零的话，它这边的话，它是不是相相当于不占据空间？ 但是它在不在那个渲染树里面？ 它是不是在那个在那个渲染树里面？
也就是说，你的这个DIV。 它是存在的，只不过宽高为零而已，说这个其实也是属于视觉上的隐藏，而不是完全隐藏。 它不像那个，比如说你设置那个 display none，它是压根就没有在那个渲染树里面了，啊还有就是这个裁剪，裁剪元素，比如这种方式也可以。 这个的话是 C 三新增的这个属性啊可以看一下然后接下来的话，这边刷新。
看到没有？ ，是不是也是视觉上的隐藏？ 也是视觉上的隐藏这是关于这个视觉上隐藏就有这么多种。 你能够答出里面的就是两三种，其实已经很不错了？
你可以把比如说最常见的，比比如说这个 obscurity，这个你要答得出来，visibility hidden？
然后加下面的几种，然后加你再答个一两种，其实就很不错了啊然后最后一个，最后一个是关于这个语义上的隐藏
意义上的隐藏，我刚刚已经说过，它主要是针对一些这个读屏软件的，就是我读读屏软件就是读不出来。 那这个的话就是添加什么？ 添加这个属性 area hidden 等于这个 true，这个的话关于这个的话，你可以去看我的哪一节？ ，我看一下，不是这个，在 HTML 里面。
HTML里面你可以去看那个，可以去看那个微格式，还有就是关于这个文档声明，就文档声明。 我看我想想是哪个来着？ ，页面可见性语义化，就是你如果把我的HTML看完了的话，你应该是见过这个东西的，应该是见过这个Area Hidden的？ ，这个的话主要是提就是提高这个像一些残障人士他的一个这个阅读体验。
好，这个就是语义上的隐藏，OK那下面的话，这个真题回答，真题回答的话，那这边问你隐藏页面中某个元素方法有哪些？ 那你首先是不是先把这三大类，是不是先给它说出来？ 分为完全隐藏、视觉隐藏、语义上隐藏，然后每一类有什么样的特点？ 有什么样的特点那就要在每一类，然后你列举两个方式，比如完全隐藏有哪些方式，视觉上隐藏有哪些方式。
语义上隐藏有哪些方式？ 那你这个这道题目的话，答的就啊比较完美了，？ 好下来的话，可以自己把这一小节再看一看啊本篇就先到这里，再见。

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

**`frontend-interview-css-master/frontend-interview-css-master/17. 堆叠上下文/课堂代码/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
    <style>
        .box {
            display: flex;
        }

        .parent {
            width: 200px;
            height: 100px;
            background: #168bf5;
            /* 虽然设置了z-index，但是没有设置position，z-index 无效，.parent还是普通元素，没有产生层叠上下文 */
            z-index: 1;
        }

        .child {
            width: 100px;
            height: 200px;
            background: #32d19c;
            position: relative;
            z-index: -1;
        }
    </style>
</head>

<body>
    <div class="box">
        <div class="parent">
            parent
            <div class="child">child</div>
        </div>
    </div>
</body>

</html>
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

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.15__html css第四课《讲demo和测试题》/font/iconfont.js`**

```javascript
!function(e){var t,n,o,i,c,d,l='<svg><symbol id="icon-search" viewBox="0 0 1024 1024"><path d="M937.4 846.1l-230-230c38.9-56.6 61.7-125.2 61.7-199.1 0-194.4-157.6-352-352-352S65 222.6 65 417s157.6 352 352 352c74.3 0 143.2-23 200-62.3l229.9 229.9c25 25 65.5 25 90.5 0 25-24.9 25-65.5 0-90.5zM417 641.2c-123.8 0-224.1-100.3-224.1-224.1S293.3 192.9 417 192.9 641.2 293.3 641.2 417 540.8 641.2 417 641.2z" fill="#555555" ></path></symbol><symbol id="icon-jiantou" viewBox="0 0 1024 1024"><path d="M321.499429 990.025143L225.828571 905.398857l393.325715-392.192L230.948571 123.867429 319.780571 34.669714 798.464 513.097143 321.499429 990.025143z"  ></path></symbol></svg>',s=(s=document.getElementsByTagName("script"))[s.length-1].getAttribute("data-injectcss");if(s&&!e.__iconfont__svg__cssinject__){e.__iconfont__svg__cssinject__=!0;try{document.write("<style>.svgfont {display: inline-block;width: 1em;height: 1em;fill: currentColor;vertical-align: -0.1em;font-size:16px;}</style>")}catch(e){console&&console.log(e)}}function a(){c||(c=!0,o())}t=function(){var e,t,n,o;(o=document.createElement("div")).innerHTML=l,l=null,(n=o.getElementsByTagName("svg")[0])&&(n.setAttribute("aria-hidden","true"),n.style.position="absolute",n.style.width=0,n.style.height=0,n.style.overflow="hidden",e=n,(t=document.body).firstChild?(o=e,(n=t.firstChild).parentNode.insertBefore(o,n)):t.appendChild(e))},document.addEventListener?~["complete","loaded","interactive"].indexOf(document.readyState)?setTimeout(t,0):(n=function(){document.removeEventListener("DOMContentLoaded",n,!1),t()},document.addEventListener("DOMContentLoaded",n,!1)):document.attachEvent&&(o=t,i=e.document,c=!1,(d=function(){try{i.documentElement.doScroll("left")}catch(e){return void setTimeout(d,50)}a()})(),i.onreadystatechange=function(){"complete"==i.readyState&&(i.onreadystatechange=null,a())})}(window);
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

![2019-12-02-10-57-23.png](/images/duiyi/0bf3c6e49872.jpg.jpg)

*2019-12-02-10-57-23.png*

![2019-12-02-10-59-43.png](/images/duiyi/f7b1ec6140cc.jpg.jpg)

*2019-12-02-10-59-43.png*

![2019-12-02-11-15-01.png](/images/duiyi/5f0c001176cc.jpg.jpg)

*2019-12-02-11-15-01.png*

## 相关资料

- CSS单位总结.md
- 居中方式总结.md
- 隐藏元素的方式总结.md
- CSS层叠继承规则总结.md
- 资料.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[居中方式总结](/2026/12/05/duiyi/1668-interview-m02-002/) ｜ 下一篇：[浮动](/2026/12/05/duiyi/1670-interview-m02-004/) ➡️ ｜ 返回模块 ｜ 所属合集
