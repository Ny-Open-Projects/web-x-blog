---
disableNunjucks: true
title: "居中方式总结"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# 居中方式总结
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 11 分钟 ｜ **篇目**：1668 / 2037

**导语**：CSS 高频面试题——**盒子居中方式总结**：水平 2 种，垂直 4 种（含最推荐的 flex）。答题文字简述即可。

## 本篇路线

- 水平：margin auto 原理
- 水平：flex
- 垂直：vertical-align 与参照物
- 垂直：伪元素 / 绝对定位三式
- 最推荐与答题模板

## 正文

### 一、水平 1：margin: 0 auto

原理：**margin-left:auto 能撑多大撑多大（盒子抵右边）**；margin-right:auto 抵左边——**左右互相顶，盒子停在中间**（《龙珠》对波）。`0` 是上下 margin。

### 二、水平 2：flex

父 `display:flex; justify-content:center`。

### 三、垂直 1：vertical-align: middle

需要**兄弟参照物**：容器里加一个**只有高（100%）没有宽**的 brother box 作参考，item 与它的中线对齐——无宽是为了不占视觉。

### 四、垂直 2：伪元素替代

参照盒无语义 → 用 **container::before**（高 100%）当参照——**免掉无意义 DOM**，原理与上一种完全一样。

### 五、垂直 3：绝对定位三式

子绝父相，子 `left:50%; top:50%` 后需要回拉一半：

1. `margin-left/margin-top: 负自身一半`；
2. **transform: translate(-50%, -50%)**（不用算尺寸，最常用）；
3. **calc(50% - 150px)** 直接算。

### 六、最推荐与模板

**最推荐：flex 全家桶**——

```css
.father {
  display: flex;
  justify-content: center;   /* 水平 */
  align-items: center;       /* 垂直 */
}
/* 子元素零设置 */
```

**答题模板**：水平（margin:0 auto / flex）；垂直（vertical-align+参照 / 伪元素 / 绝对定位三式 / **flex 双 center**）——文字简述即可，不必写代码。

## 本篇要点

- 水平：**margin:0 auto（auto 互顶原理）** / flex
- vertical-align:middle **必须有参照物**；伪元素可替代
- 绝对定位回拉三式：负 margin / **translate(-50%,-50%)** / calc
- **最推荐 flex 双 center**，子元素零负担
- 面试罗列方式、简述原理

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， 好，本篇的话，下面分析关于这个居中方式。 来做一个总结，这个也是经常做那个 CSS 面试的时候，经常会被问到的一道题，就是，我怎么让一个盒子啊进行一个居中？ ，怎么进行居中？ 那既然是居中，居中的话，它肯定就是有两个方向，一个是什么？
一个是水平方向居中，一个是什么？ 一个是垂直方向居中。 那水平方向居中很简单，水平方向居中，那首先第一个最常见的就是 margin: 0 auto？ 比如这边，来举个例子。
比如这边搞一个这个 div，然后接下来的话，这边首先把那个默认的 margin padding 那些把它去掉然后接下来的话，这边 div 设置宽一百五，高一百五，给个背景颜色，比如说红色然后接下来的话，这里的话，是不是现在就有这么一个盒子？ 有那么一个盒子之后，然后接下来要让它居中，那我这边是不是就直接 margin 零 auto ？ 是不是这样子就可以了？ 刷新，是不是就水平居中了这个为什么 margin 零 auto 它就水平居中了？
其实它的原理是这个样子的，就是我这边的话，我比如说设置 margin left， margin left 比如我设置一个十像素，OK，好，那接下来刷新，那接下来这边是不是会有一个这个十像素？ 比如我把这个值改大一点，我改成这个，比如说一百五十像素然后接下来的话，我这边刷新。 那接下来的话，这边是不是会隔一百五十像素？ 那接下来，当我把它设置为 auto 的时候，当我把它设置为 auto 的时候，那接下来它的这个 margin left 就会设置为多少？
就能多大就设置多大。 说最终的话，它这个盒子就会被抵到最右边。 就会被抵到最右边，为什么？ 因为你设置的是 auto，auto 的话，它这边就是 margin left 能有多大，它就会设置多大。
然后回头的话，我再设置一个什么？
我再设置一个 margin right，也是一个 auto。 那最终的话，这个盒子就被抵到哪里了？ 所以就被抵到中间了？ ，就被抵到中间，就像那个看过《龙珠》没有？
像《龙珠》里面对波一样？ 两个人力量相等，所以这个盒子是在中间，是在中间。 所以这个的话就是 margin 零 auto，第一个零它是代表上下，就是那个盒子上下的 margin。 那第二个 auto 是不是代表的是左右？
所以为什么这边左这个 auto ，你设置左右为 auto 的时候，它盒子就跑到中间了？ 原因就是，就是这个， left 为 auto 的时候，它能设置多大就多大，盒子跑到右边。
然后 right right 为 auto 的时候，它就跑到最左边啊
所以左右都是 auto 的时候，盒子就在中间。 这是第一个。 ，第二个，第二个的话就是通过什么？ 通过这个弹性盒子，display flex，这个的话就是通过这个弹性盒子，然后设置什么？
设置 justify content center，通过这个属性，也可以让一个盒子水平居中。 这个一会儿讲那个垂直居中最后一个的时候再来写。 所以一般水平居中的话就这两种方式啊那接下来的话垂直居中，垂直居中的话就需要一定的这个技巧了。 下面分析。
首先，第一个，第一个是这个 vertical align 设置为这个 middle这边把这个例子看一下嘛
把这个代码我直接粘过去了哈这边的话是 HTML 格式化一下，然后接下来的话这边是 CSS然后把它放到这边。 OK，好了，这样这边下面分析，刷新。 ，你看一下这个盒子居中没有？ 这个盒子是不是居中了？
是，然后这样再来看一下这个这里，这里的话设置了 div container，然后加 div item，然后加这边有一个这个 browser box，也就是在我的 container 下面有几个盒子，是不是有两个盒子？ 那 container 就是谁？ container 很明显是不是就是这个外层的这个容器？ ，那这边下面分析 container ，宽五百高三百，然后粉色那就是它。
然后接下来这个盒子，这个盒子，你看这个 background color sky blue，那这个就是什么？ 这个是不是就是这个盒子？ 这个盒子，然后将设置了什么？ 这边的话设置 display inline block，然后将这边通过这个 vertical align 设置了一个这个 middle，让它垂直居中。
然后接下来这边还有一个这个呃 brother box，这个盒子是不是没有看到？
这个盒子没有看到，为什么没有看到？ 原因很简单，因为这个宽我没有给宽，我只给了个高，高是百分之百。 比如我这边的话，我给个宽，宽我给个两像素，那你这边的话你就看到它了。 我这边刷新，看到没有？
这个是不是就是我的这个啊 brother box？ 那有就会觉得奇怪了，你搞个这个东西干嘛？ 你搞个这个东西干嘛？ ，原因很简单，你看这里，就是这边使用这个 width。
Vertical align middle的时候需要一个兄弟元素做参考物，看到没有？ ，需要一个兄弟元素。 所以你看我这边取名字都取的是这bro这个brother box，需要这么一个，就是它，它就是我的兄弟元素。 它和这个item是不是兄弟元素？
那这样我要以它为参照物，然后接下来让它垂直于兄弟元素的中心点。 ，所以说这个盒子。 这个红色的这个 brother box 它其实是拿来做参照的，但是，你把它写到这儿又不好看，所以说这边的话就是，只设置高，但是不这个不设置宽，看到没有？
然后下这边你一刷新，是不是可以看到它这个盒子是垂直居中的？
这是第一种方式，vertical align middle 。
然后接下来第二种，第二种的话是通过这个伪元素，这个 before
来实现这个垂直居中，这个的话其实和上面这种，上面这种这个 vertical align middle 其实是一模一样。 区别在于哪里？ 区别在于就是我这边，我平白无故我加一个这个盒子，这个盒子其实又没有实际的语义，它只是拿来做什么的？ 是不是只是拿来做参照的？
所以我这边，我不想要这个盒子，这个盒子又没啥意义，你只是拿来做这个语义的那接下来这边下面分析，现在你一刷新，它居中没有？ 是并没有垂直聚焦？ 那怎么办？ ，因为我的参照物没了，我的参照物没了，那怎么办？
那我这边让我就可以点 item，然后接下来通过这个 before，是不是通过它来设置的？ 相当于我这个就是参照物了，这个就是参照物。 你看这里面的这个代码其实和刚才是一样的，看到没有？ ，这个是在，在 content 上面，在 content 上面设置这么一个这个参照物。
不是在这个 item 上面，是在这个 content，就是这个 container，container 上面，在它这个 container 这边设置一个 before 唯元素，然后将这个作为什么？ 这个作为我的参照物，看到没有？ 你看这边是不是仍然设置了这个高度百分之百？ 这个设置我这个成为我的参照物，那它的好处在于什么？
它的好处在于我这边是不需要再添加一个无意义的盒子了？ 看到没有？ ，这边就不需要再添加了这边，刷新一下，是不OK的？ ，这种方式啊然后接下来的话，下面的话是通过这个绝对定位，绝对定位来实现这个垂直居中。
这种方式的话，也是经常用的一种方式。 怎么来做呢首先的话，这边子绝父相，这个那就可以标了。 这边的话，子绝父相，那这边就是应该是relative然后接下来这里的话，就要设置它为什么？ 这边呢就是 position，是不是 absolute然后接下来的话，你这边刷新，现在的话它是在这个位置，这个位置，然后接下来的话你设置它的这个 left left 百分之五十，top 百分之五十然后接下来这边呢刷新，它现在是不是在这个位置？
它过了，你这个 left 百分之五十是不是有这么？ ，这么长，然后这样 top 百分之五十是不是有这么长？ 那怎么办？ 那这样再通过什么？
通过这个 margin margin left，你设置一个负的五十，然后 margin top 你也设置一个负的五十。 OK，好，然后这样这边刷新一下，是不是 OK 了？ 这里就 OK 了。 或者什么？
或者你也可以通过这种方式，通过这个 CSS 三里面的这个 translate。 比如你这边，transform，transform，然后加这边的trans net x，设置一个负的五十p差，然后接下来的话，这个trans net y设置一个负的五十p差，也可以。 这边刷新，看到没有？ 是不是也可以？
或者什么？ 或者的话，你这边就直接干嘛？ 直接，这个不要。
然后接下来在这个位置，这个位置你就使使用这个计算c a l c然后既然你要做多少百分之五十，但是要减去多少，是不是减去五十像素？
你可以这样子来做。 下面这个也是一样的。
然后，接着这边下面分析，刷新是不是也可以？
也可以。 这个的话就是通过绝对定位来实现这个垂直居中。 这边下面分析，这边绝对定位，这边的话设置 left top 百分之五十，然后接着这边 margin left margin top 是不是负的？ 或者使用什么？
或者使用这个定位配合 transform，这个刚才是不是也看了？ 也看了！ 甚至还可以使用这个 calc 函数，是不是也可以？ 那这里第五种，第五种的话，这个也是最推荐的一种，就是干嘛？
设置成弹性盒子。 比如我这边让我把这个盒子，这个盒子啊 flex 设置为弹性盒子，而子元素不需要做任何的设置，子元素不需要做任何的设置这边刷新。 现在盒子是不是在这个位置？ 在这个位置，然后接下来在父元素上面，我设置所有的子元素 justify content center 水平居中，然后加这边刷新，是不是水平居中了？
然后接下来这边的话再来设置什么？
再来设置 align item 就是也就是说垂直方向也是居中，也是 center然后加这边刷新，看到没有？ ，通过这种方式是不是也可以实现水平垂直居中？ 而且这种方式是现在最推荐的。 因为这种方式的话最简单？
不需要做一些什么额外的，一会儿又要什么参考啊之类的，OK，好，然后这里，目前来讲最推荐的就是这个使用弹性盒子，最推荐的一种方式然后最后就是关于这个真题解答。 那真题解答的话，那你这边就把刚才讲的那些方式，水平居中有哪些方式，垂直居中有哪些方式，你把它就是罗列出来就可以了。 ，不用写具体的代码，不用写具体的代码，你就把那个具体的方式，你用那个文字把它简述一下就可以了，本篇的话就先到这里。 对这个居中方式做了一个总结，下来的话自己再看一下啊本篇就先到这里，再见。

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

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.10__html css第二课《讲demo和测试题》/2nd/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document</title>
  <style>
    body {
      background: #f0f0f0;
    }
    .content {
      width: 400px;
      height: 190px;
      background-color: #fff;
      transition: all .2s linear;
    }
    .content:hover {
      box-shadow: 0 15px 30px rgb(0 0 0 / 10%);
      transform: translate3d(0,-2px,0);
    }
    .content > div {
      float: left;
    }
    .left-pic {
      width: 190px;
      height: 190px;
    }
    .left-pic > img {
      /* 定宽不定高， 定高不定宽 */
      width: 190px;
    }
    .right-content {
      width: 190px;
      height: 190px;
      padding-left: 20px;
    }
    .title {
      font-size: 16px;
      margin-top: 29px;
      color: #414141;
    }
    .desc {
      color: #989898;
      margin-top: 8px;
      font-size: 13px;
    }

    .price {
      margin-top: 28px;
    }
    .price-off {
      color: #f1393a;
      font-size: 16px;
      margin-right: 15px;
    }

    .all-price {
      color: #989898;
      font-size: 13px;
      text-decoration: line-through;
    }

    .login-btn {
      width: 124px;
      height: 31px;
      line-height: 31px;
      text-align: center;
      background-color: #f1393a;
      color: #fff;
      margin-top: 15px;
    }
    
  </style>
</head>
<body>
  <div class="content">
    <div class="left-pic">
      <img src="./mouse.jpg">
    </div>
    <div class="right-content">
      <div class="title">小米鼠标，超级好用</div>
      <div class="desc">量子力学，核战发电</div>
      <div class="price">
        <span class="price-off">999元</span>
        <span class="all-price">1000元</span>
      </div>
      <div class="login-btn">登陆后抢购</div>
    </div>
  </div>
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

- CSS单位总结.md
- 居中方式总结.md
- 隐藏元素的方式总结.md
- CSS层叠继承规则总结.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[CSS单位总结](/2026/12/05/duiyi/1667-interview-m02-001/) ｜ 下一篇：[隐藏元素方式总结](/2026/12/05/duiyi/1669-interview-m02-003/) ➡️ ｜ 返回模块 ｜ 所属合集
