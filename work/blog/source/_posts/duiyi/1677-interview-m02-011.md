---
disableNunjucks: true
title: "CSS3的媒介(media)查询"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS3的媒介(media)查询
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 15 分钟 ｜ **篇目**：1677 / 2037

**导语**：CSS3 面试真题——**媒体查询实现 320~640px 区间样式**：语法公式 `@media 媒体类型 and (媒体特性)`。

## 本篇路线

- 什么是媒体查询
- 媒体类型与四种引入方式
- 语法公式与常用特性
- 图片响应式 Demo
- 真题解答

## 正文

### 一、什么是媒体查询

**Media Query = 查询用户使用的媒体（终端）**。浏览终端越来越多（PC/平板/手机/电视），无法保证一套样式在所有屏幕都好看 → **写多套样式，先查询终端再决定用哪套**。

### 二、媒体类型与四种引入方式

媒体类型：CSS2.1 就有 **all（全部）/ screen（屏幕）/ print（打印）**——CSS3 扩充了盲文/投影/语音合成器/TV 等，但**常用的就 screen 和 print**（screen 最多）。

四种引入方式：

```html
<!-- 1. link + media 属性（常用） -->
<link rel="stylesheet" href="index.css" media="screen and (max-width:600px)">
<!-- 2. style 标签 + media 属性 -->
<!-- 3. @import url("index.css") screen;（不推荐，了解） -->
```

```css
/* 4. @media 块（CSS3 新增，最常用） */
@media screen and (max-width: 600px) { /* 样式 */ }
```

### 三、语法公式与常用特性

> **@media 媒体类型 and (媒体特性)**

- **max-width: 480px** → 宽度**小于等于** 480 才生效（别记反！）；
- **min-width: 480px** → 大于等于 480 生效；
- 可连用：`and (min-width: 480px) and (max-width: 900px)` → 区间；
- **device-width / device-height**：判断设备本身尺寸；
- **not**：排除——`not print` 表示非打印机；
- **未指明媒体类型 → 默认 all**。

更多特性查 MDN。

### 四、图片响应式 Demo

三张图的画廊：**>1000px 每张占 33.33%（一排 3 张）；600~1000px 占 50%（一排 2 张）；<600px 占 100%（一排 1 张）**——盒子宽度全靠媒体查询按区间切换。

### 五、真题解答

> 视口宽度大于 320 且小于 640 时，div 宽度 30%：

```css
@media screen and (min-width: 320px) and (max-width: 640px) {
  div { width: 30%; }
}
```

## 本篇要点

- 媒体查询 = **查询终端 → 应用对应样式**（多套样式的前提）
- 类型常用 **screen/print**；引入四法，**@media 块最常用**
- 公式：**@media 类型 and (特性)**；**max-width 是 ≤，min-width 是 ≥**
- 区间写法：**and (min) and (max) 连用**
- 真题套路：**screen + min + max + 具体样式**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，本篇的话，下面分析这个 CSS 三新增的这个媒介查询，也叫这个媒体查询，media query首先的话，还是来看这道面试真题。 这道面试真题问的是如何使用媒体查询实现什么？ 实现视口宽度大于三百二十像素，但是，小于六百六百四十像素的时候，这个 DIV。 这个元素宽度它是多少？
是这个百分之三十，也就是说的这个整个四口浏览器的四口，它的这个宽度在三百二到六百四之间的时候，DIV的元素啊宽度是啊百分之三十。 那这个就是典型的考察这个C三里面的这个媒体查询？ ，所以说这边的话，下面分析什么是媒体查询。 那什么是媒体查询？
媒体查询英文全称Media Query。 顾名思义就是什么？ 顾名思义就是查询用户他所使用的媒体。 什么叫做媒体？
什么叫做查询他使用的媒体？ 说白了就是他使用的这个终端。 你的这个终端究竟是这个，比如说是电脑，还是什么？ 是打印机还是什么？
我这边的话，我可以通过这个 Mary 这个 Media Query 此处查询，并且你比如说你是这个用的电脑？ 用的电脑，然后既然你用这个浏览器，你这个浏览器。 ，这个屏幕有多大？ 是撑满了的，还是多宽？
我这边的话，我可以通过这个 media query ，此处进行一个这个查询。 为什么需要这个？ ，你看这边有这么一段话，就是现在网页的浏览终端是越来越多了？ ，以前的话，这个要上网，一说到上网，那肯定得要电脑，电脑，然后加上浏览器，在浏览器里面，才能这个浏览网页。
但现在就不一样了！ 现在的话，你看这边有这个PC，平板电脑、手机、电视这些都可以上网，所以这边的话，无法保证什么？ 无法保证一个网站在不同这个屏幕尺寸下面，它看起来一模一样。 那怎么办？
怎么办？ 那就要书写多套样式，明白不？ ，你得书写多套样式，比如说针对这个PC，它有一套样式啊；，针对于这个平板电脑。 它有一套样式，那针对于这个手机，它又有一套样式。
那既然有不同的，有好几套样式，那这个就是查询这个它的这个终端是什么，这个是不是就变得很重要了？ 我首先我得查询到你用的是什么终端？ 你是用的PC还是用的平板电脑，还是用的是手机？ 你究竟用的是哪一个？
我得先把这个查询到，查询到之后，然后这样我才知道是不是用哪一套样式？ 明白没有？ ，说为什么需要这个媒体查询？ 原因就在这里。
OK，好，那这个 C 三里面，新增的这个 Media Query，它就是可以让一个页面适应这个不同的这个终端，其实就是应用这个不同的样式。 但前提的话，你得先查询到。 好了，这边下面分析，首先是关于这个 Media Type 它的一个这个设备类型，这个的话，其实在 CSS 2.1 的时候，它这边就已经支持这三种类型了，这个 Or。 代表全部 screen 代表屏幕，然后接下来这个 print print 的话代表就是这个打印模式，打印机模式。
但是这个到了 C 三之后，它的这个设备类型就更多了，或者说媒体类型就更多了。 你看一下这边，还有这个什么盲人这个点字，看到没有？ 那接下来还有这个便携设备，这个是这个打印机，然后这个是投影设备，这个是电脑显示器，这个是这个应该是做演讲的 speech？ ，这边写的是语音音频合成器，然后加 TV，看到没有？
它支持的这种媒体类型就非常多了。 当然，虽然列了这么多，但常用的其实也就这三种，也就这三种。 这个 or screen ，这个 print，其实用的最多的就这个啊 screen。 OK，这是第一个，就是这个媒体的这个类型可以写哪些？
第二个是什么？ 第二个就是关于这个媒体类型如何去引用。 怎么引用呢这边的话我介绍了四种方式：通过 link 标签、插眉儿，然后 curl import，以及这个 C 三新增的这个 curl media。 那一个来看。
## 首先是 link，link 这个非常熟悉
link 这个方法的话，是不是引入这个外部 CSS ？ 那这边下面分析。 ，这边的话它引入了一个 CSS，叫做 index 点 CSS你看在后面。 后面是不是新增了一个属性 media 等于 screen？
什么意思？ 也就是说，我的这个 index 点 CSS 只有你当前的这个媒体是这个电脑屏幕的时候，我是不是才引入这个样式？ 包括这边，这边的话引入这个 print 点 CSS，但是呢后面写了一个 media 点啊 media 等于一个这个 print，也就是说，当你使用的这个媒体是这个 print，也就是说是打印机。 ，或者是打印模式的时候，那我是不是才引入这个 CSS 样式？
看到没有？ ，刚才说了，这个媒体查询它最大的作用就是什么？ 是不是就是查询你的这个设备？ 查询了设备之后，然后接下来根据你的这个不同的设备，我是不是引入不同的 CSS 样式？
看到没有？ ，这是 link。
然后第二种，第二种是这个插米尔插米尔的话，这个呃见的要少一些啊
这个和 link 方式比较相似，也是通过这个 media 属性。 你看这边，media 等于这个 screen，是不是也是通过这个 media 属性来指定你的这个媒体类型然后接下来第三种，第三种的话是 url import ，在的 CSS 从这个 CSS 二点一开始，它引入了一种叫做 url import 的方式来引入的这个样式。 那这边，你引入样式的时候，然后接下来这边的话，你就可以加一个这个媒体类型，比如你看我这边。 tr import，然后加 URL，然后加这边是 index 点 CSS，说明我要引入什么？
我是不是要引入 index 点 CSS 这个样式表文件？ 但是，是在什么的时候？ 是在我的这个媒体是这个电脑屏幕的时候，看到没有？ 所以我这边呢是把这个媒体类型啊直接加到最后。
你也可以在这个 style 标签里面使用这个 tr import ，写法是一样的，看到没有？ ，也是放到最后。 ，当然听过我那个之前讲那个 import 这个指令的那节课的这个知道，这个的话是不推荐？ 这个是不推荐的啊，所以作为了解然后接下来第四个，第四个就是通过什么？
通过这个 tr media 的方式。
## 注意，这个是 CSS 三新给你增加的，tr media
一会儿也是重点讲这个，这个的话就称之为媒体查询了。 它的话也有两种方式，一种是就在这个样式。 文件中，就是这边 `tr media`，然后接下来的话，这边写你的媒体类型。 媒体类型完了之后，然后接下来一对这个大括号里面就写这个具体的这个样式。
也就是说，这里面所写的样式是针对谁？ 是不是针对于你的这个媒体是 screen 的时候？ 是 screen 的时候，应用这些样式。 当然，你也可以在 style 里面写，看到没有？
`tr media`，那加这里的话，媒体类型，然后加这里面写对应的这个 CSS 样式。 ，OK，虽然介绍了四种，但是最常见的就是第一种和第四种。 其实第四种用的最多，经常你看那个就是要做这个媒体查询，其实都是用的这个第四种啊这是关于这个媒体的这个类型，这个是关于啊引入啊引引用这个方法如何引入然后接下来的话，下面分析这个媒体查询的具体这个语法了。 那就直接看哪种了，就看这种形式的，看这种形式的它的一个具体的语法，具体的语法的话是什么？
## 首先 media，然后接下来的话是你的判断条件，其实就是什么？
就是你的媒体类型。
然后接下来加上什么？
加上你具体的 CSS 。 比如下面分析，要看这个 link link 的话，你看这边 media，然后加等于这个 screen，这个是不是刚才看到了的？ 刚才这个 link 这儿 media 等于一个这个 screen，但是它后面还多了一块儿，看到没有？ 还多了一块儿 and max width ，是六百像素。
也就是说，这个它的这个最最大宽度是多少？ 是不是六百像素？ 就是也就是说，小于六百像素以下。
## 首先，你必须是屏幕，电脑屏幕，并且你当前的这个宽度小于六百像素以下，那我就干嘛？
我就应用这个样式，看到没有？ 这是link的方式。
然后，如果是media，media其实差不多的啊
这边，首先就是你的这个媒体类型screen and。 ，and什么？ and你的这个max size，那是这个六百，其实就是和上面是一样的，就是小于六百像素的时候就不能大于，最大就只能六百像素，是不是就是小于六百像素？ 并且是电脑屏幕，那我就应用这个样式。
好了，具体的话这边可以写些什么值？ 具体这些可以写些什么值呢这边我有个表，看到没有？ 这边有个表，你可以看一下，常见的比如说有size。 Height,啊, device这个device size，就是这个设备的宽度、设备的高度，还有一些其他的可以看一下。
那有了这个媒体查询之后，那就可以很方便的根据什么？ 根据就是不同的终端设备写出不同的样式。 这个我刚才是不是已经说过了？ 我先查询你的终端，查询了之后，然后这样我根据不同的终端，我就写好几套样式。
那到时候我查询到你的这个终端之后，然后像我应用不同的这个样式，是不是就OK了？ ，你看这边的话有一个公式：，char media媒体类型，and媒体特性，其实就是什么？ 就是上面这个，char media。
## 首先这边是不媒体类型，and什么？
就是你的媒体特性。 什么叫媒体特性？ 就是你这个媒体，我给它做一些更加细致的一些限制，比如它宽高在什么范围以内。 ，这样子的话，我就可以，比如说同样都是电脑屏幕，但是不同的这个尺寸，我还可以设置不同的这个样式，看到没有？
比如举个例子，下面分析。 ，比如这边最大宽度，这个杠是看到了的，max-杠y是四百八，也就是说你必须是这个电脑屏幕，并且你的宽度是小于四百八的时候，你注意，不要弄混了哟。 你这边写的是max y是，也就最大宽度是四百八，那是不是就是不能大于它？ 说是小于四百八十像素是，这个样式生效，就是你这边写的这个样式啊生效。
然后讲 min width，min width 是不是就最小宽度四百八？
也就是说是不是要大于这个，大于等于这个四百八？ 样式生效。
然后它可以就是嗯多个一起使用，比如你看我这边 and min width 四百八 and max width 九百，也就是什么？
要大于等于四百八，那小于等于什么？ 是不是九百？
然后接下来啊生效这个具体的这个样式，然后还可以什么？
还可以就是这边比如这个设备宽度，比如 max device height 四百八，也就是说你的这个在这个智能设备上面，你的这个屏幕要小于等于这个四百八十像素，然后这样啊这一段样式它生效，看到没有？ 可以就通过这个啊 device height device width 来进行这个判断，然后接下来第五个。 Not not 的话就是排除，就是我这边的话，我的样式只要不是这个打印机 not 这个 print，只要不是打印机，并且的话这个小于等于四百八，那接下来这段样式就是不是生效？ 小于等于九，这边应该是写错了，这边应该是九百。
OK，好，然后接下来这边第六个未指明 media type，就是我这边我这边是不是没有指明？ 之前是写了个，比如要么是 screen ，或者 or ，写了一个。 但我这边没有指明，没有指明的话，它默认值就是 or，是不是对所有设备是不是都生效？ 但前提的话，你是要小于等于，九百啊然后更多关于这个媒体查询，你可以看这个 MDN ，这边这个媒体查询，这边 MDN 上面也有这个具体的这个说明，我这边的话，我有一个 demo ，给观察一下。
这个是以前上课的时候给学生写了一个 demo，先来看效果吧。 这个的话就是你看过这边是不是有三张图片？ 有三张图片然后接下来的话，我把这个宽度，注意，宽度慢慢的移动到一定值之后，看到没有？ 那现在的话，我一排就放几张图片了？
是不是一排就放两张了然后这样我再来移动，再移动，你看现在的话一排是不是就只放什么？ 是不是只放一张图片了？ 看到没有？ 我一排就只放一张图片了，那这个的话就是究竟它是怎么布局的？
就是你这个盒子的这个宽度究竟是多宽？ 取决于什么？ 是不是取决于这个屏幕的这个宽度？ 那这里就会用到什么？
这里就会用到媒体查询！ 你看现在又是两张，然后接下来的话这边是不是三张？ 看到没有把这个代码看一下，把这个代码看一下。 这里，就直接看媒体查询这边。
媒体查询这边，你看这边，都是十倍。
首先，媒体类型都是十倍然后接下来，如果你这边 min width 啊是幺零幺 p x，也就是说你这边的话是大于一千像素了，大于一千像素，然后这样我每张图就只占什么？
只占三分之一，所以我这边设置的是三十三点三三，看到没有？ 每张图占三分之一。 ，每张图占三分之一然后接下来的话，如果你现在是什么？ 小于一千，但是大于六百，就六百到一千之间。
那我接下来的话，我就是宽度是百分之五十。 那我这边呢就稍微缩放一点儿，看到没有？ ，六百到一千之间，那我这个的话就是占百分之五十那接下来如果继续缩小，继续缩小。 也如果你小于六百，那我这个宽度就是多少？
就是百分之百，就是百分之百。 看到没有？ ，这个的话其实就是，一个简单的这个媒体查询？ 你看一下这边语法，你看一下这边语法，那接下来再看一下这边具体的这个代码，是不是就对应上了？
就对应上了。
然后你回头的话，你再来看这道题，再来看这道题，小于三百二，大于三百二，小于六百四，让它变成三十，那这是不是就太简单了？
那这边，我把这边格式调一下。 这边应该稍微过来一点，OK，就这样吧那这边是不是就是首先是 screen，然后接下来的话，这边要大于三百二，所以这边 min width 三百二，并且什么？ ，小于六百四，说 max width 六百四。
然后接下来符合这个要求的话进来，然后设置这个 div 宽度百分之三十，是不是就完事儿了？
这个就是关于这个媒体查询，媒体查询，下来的话把这个这部分看一下。
然后把这个 MDN MDN 这个部分，你也把它看一下，本篇就先到这里，再见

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

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.15__html css第四课《讲demo和测试题》/font/demo_index.html`**

```markup
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>IconFont Demo</title>
  <link rel="shortcut icon" href="//img.alicdn.com/imgextra/i2/O1CN01ZyAlrn1MwaMhqz36G_!!6000000001499-73-tps-64-64.ico" type="image/x-icon"/>
  <link rel="icon" type="image/svg+xml" href="//img.alicdn.com/imgextra/i4/O1CN01EYTRnJ297D6vehehJ_!!6000000008020-55-tps-64-64.svg"/>
  <link rel="stylesheet" href="https://g.alicdn.com/thx/cube/1.3.2/cube.min.css">
  <link rel="stylesheet" href="demo.css">
  <link rel="stylesheet" href="iconfont.css">
  <script src="iconfont.js"></script>
  <!-- jQuery -->
  <script src="https://a1.alicdn.com/oss/uploads/2018/12/26/7bfddb60-08e8-11e9-9b04-53e73bb6408b.js"></script>
  <!-- 代码高亮 -->
  <script src="https://a1.alicdn.com/oss/uploads/2018/12/26/a3f714d0-08e6-11e9-8a15-ebf944d7534c.js"></script>
</head>
<body>
  <div class="main">
    <h1 class="logo"><a href="https://www.iconfont.cn/" title="iconfont 首页" target="_blank">&#xe86b;</a></h1>
    <div class="nav-tabs">
      <ul id="tabs" class="dib-box">
        <li class="dib active"><span>Unicode</span></li>
        <li class="dib"><span>Font class</span></li>
        <li class="dib"><span>Symbol</span></li>
      </ul>
      
    </div>
    <div class="tab-container">
      <div class="content unicode" style="display: block;">
          <ul class="icon_lists dib-box">
          
            <li class="dib">
              <span class="icon iconfont">&#xe63e;</span>
                <div class="name">search</div>
                <div class="code-name">&amp;#xe63e;</div>
              </li>
          
            <li class="dib">
              <span class="icon iconfont">&#xe618;</span>
                <div class="name">箭头</div>
                <div class="code-name">&amp;#xe618;</div>
              </li>
          
          </ul>
          <div class="article markdown">
          <h2 id="unicode-">Unicode 引用</h2>
          <hr>

          <p>Unicode 是字体在网页端最原始的应用方式，特点是：</p>
          <ul>
            <li>兼容性最好，支持 IE6+，及所有现代浏览器。</li>
            <li>支持按字体的方式去动态调整图标大小，颜色等等。</li>
            <li>但是因为是字体，所以不支持多色。只能使用平台里单色的图标，就算项目里有多色图标也会自动去色。</li>
          </ul>
          <blockquote>
            <p>注意：新版 iconfont 支持多色图标，这些多色图标在 Unicode 模式下将不能使用，如果有需求建议使用symbol 的引用方式</p>
          </blockquote>
          <p>Unicode 使用步骤如下：</p>
          <h3 id="-font-face">第一步：拷贝项目下面生成的 <code>@font-face</code></h3>
<pre><code class="language-css"
>@font-face {
  font-family: 'iconfont';
  src: url('iconfont.eot');
  src: url('iconfont.eot?#iefix') format('embedded-opentype'),
      url('iconfont.woff2') format('woff2'),
      url('iconfont.woff') format('woff'),
      url('iconfont.ttf') format('truetype'),
      url('iconfont.svg#iconfont') format('svg');
}
</code></pre>
          <h3 id="-iconfont-">第二步：定义使用 iconfont 的样式</h3>
<pre><code class="language-css"
>.iconfont {
  font-family: "iconfont" !important;
  font-size: 16px;
  font-style: normal;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
</code></pre>
          <h3 id="-">第三步：挑选相应图标并获取字体编码，应用于页面</h3>
<pre>
<code class="language-html"
>&lt;span class="iconfont"&gt;&amp;#x33;&lt;/span&gt;
</code></pre>
          <blockquote>
            <p>"iconfont" 是你项目下的 font-family。可以通过编辑项目查看，默认是 "iconfont"。</p>
          </blockquote>
          </div>
      </div>
      <div class="content font-class">
        <ul class="icon_lists dib-box">
          
          <li class="dib">
            <span class="icon iconfont icon-search"></span>
            <div class="name">
              search
            </div>
            <div class="code-name">.icon-search
            </div>
          </li>
          
          <li class="dib">
            <span class="icon iconfont icon-jiantou"></span>
            <div class="name">
              箭头
            </div>
            <div class="code-name">.icon-jiantou
            </div>
          </li>
          
        </ul>
        <div class="article markdown">
        <h2 id="font-class-">font-class 引用</h2>
        <hr>

        <p>font-class 是 Unicode 使用方式的一种变种，主要是解决 Unicode 书写不直观，语意不明确的问题。</p>
        <p>与 Unicode 使用方式相比，具有如下特点：</p>
        <ul>
          <li>兼容性良好，支持 IE8+，及所有现代浏览器。</li>
          <li>相比于 Unicode 语意明确，书写更直观。可以很容易分辨这个 icon 是什么。</li>
          <li>因为使用 class 来定义图标，所以当要替换图标时，只需要修改 class 里面的 Unicode 引用。</li>
          <li>不过因为本质上还是使用的字体，所以多色图标还是不支持的。</li>
        </ul>
        <p>使用步骤如下：</p>
        <h3 id="-fontclass-">第一步：引入项目下面生成的 fontclass 代码：</h3>
<pre><code class="language-html">&lt;link rel="stylesheet" href="./iconfont.css"&gt;
</code></pre>
        <h3 id="-">第二步：挑选相应图标并获取类名，应用于页面：</h3>
<pre><code class="language-html">&lt;span class="iconfont icon-xxx"&gt;&lt;/span&gt;
</code></pre>
        <blockquote>
          <p>"
            iconfont" 是你项目下的 font-family。可以通过编辑项目查看，默认是 "iconfont"。</p>
        </blockquote>
      </div>
      </div>
      <div class="content symbol">
          <ul class="icon_lists dib-box">
          
            <li class="dib">
                <svg class="icon svg-icon" aria-hidden="true">
                  <use xlink:href="#icon-search"></use>
                </svg>
                <div class="name">search</div>
                <div class="code-name">#icon-search</div>
            </li>
          
            <li class="dib">
                <svg class="icon svg-icon" aria-hidden="true">
                  <use xlink:href="#icon-jiantou"></use>
                </svg>
                <div class="name">箭头</div>
                <div class="code-name">#icon-jiantou</div>
            </li>
          
          </ul>
          <div class="article markdown">
          <h2 id="symbol-">Symbol 引用</h2>
          <hr>

          <p>这是一种全新的使用方式，应该说这才是未来的主流，也是平台目前推荐的用法。相关介绍可以参考这篇<a href="">文章</a>
            这种用法其实是做了一个 SVG 的集合，与另外两种相比具有如下特点：</p>
          <ul>
            <li>支持多色图标了，不再受单色限制。</li>
            <li>通过一些技巧，支持像字体那样，通过 <code>font-size</code>, <code>color</code> 来调整样式。</li>
            <li>兼容性较差，支持 IE9+，及现代浏览器。</li>
            <li>浏览器渲染 SVG 的性能一般，还不如 png。</li>
          </ul>
          <p>使用步骤如下：</p>
          <h3 id="-symbol-">第一步：引入项目下面生成的 symbol 代码：</h3>
<pre><code class="language-html">&lt;script src="./iconfont.js"&gt;&lt;/script&gt;
</code></pre>
          <h3 id="-css-">第二步：加入通用 CSS 代码（引入一次就行）：</h3>
<pre><code class="language-html">&lt;style&gt;
.icon {
  width: 1em;
  height: 1em;
  vertical-align: -0.15em;
  fill: currentColor;
  overflow: hidden;
}
&lt;/style&gt;
</code></pre>
          <h3 id="-">第三步：挑选相应图标并获取类名，应用于页面：</h3>
<pre><code class="language-html">&lt;svg class="icon" aria-hidden="true"&gt;
  &lt;use xlink:href="#icon-xxx"&gt;&lt;/use&gt;
&lt;/svg&gt;
</code></pre>
          </div>
      </div>

    </div>
  </div>
  <script>
  $(document).ready(function () {
      $('.tab-container .content:first').show()

      $('#tabs li').click(function (e) {
        var tabContent = $('.tab-container .content')
        var index = $(this).index()

        if ($(this).hasClass('active')) {
          return
        } else {
          $('#tabs li').removeClass('active')
          $(this).addClass('active')

          tabContent.hide().eq(index).fadeIn()
        }
      })
    })
  </script>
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

## 技术图示

![exam2.jpg](/images/duiyi/83d9bbed0b51.jpg.jpg)

*exam2.jpg*

![exam3.jpg](/images/duiyi/2ce2b41d8076.jpg.jpg)

*exam3.jpg*

![mouse.jpg](/images/duiyi/071096b3d0af.jpg.jpg)

*mouse.jpg*

## 相关资料

- CSS3的媒介(media)查询.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[CSS3的calc函数](/2026/12/05/duiyi/1676-interview-m02-010/) ｜ 下一篇：[过渡和动画事件](/2026/12/05/duiyi/1678-interview-m02-012/) ➡️ ｜ 返回模块 ｜ 所属合集
