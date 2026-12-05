---
disableNunjucks: true
title: "CSS单位总结"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS单位总结
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 13 分钟 ｜ **篇目**：1667 / 2037

**导语**：CSS 面试真题——**px 和 em 的区别**，顺带捋全 CSS 单位两大类（绝对/相对）与最常用的四个相对单位。

## 本篇路线

- 两大类：绝对 vs 相对
- 绝对单位与 px 的相对性
- vw / vh 视口单位
- em：参照父元素
- rem：参照根元素

## 正文

### 一、两大类：绝对 vs 相对

- **绝对长度单位**：与现实世界一样，长度固定（一米走到哪都是一米）；
- **相对长度单位**：有**参照物**，按倍数计算——参照父元素字体大小、视口大小等。**响应式布局必用相对单位**：屏幕尺寸变化时自动缩放，绝对单位做不到（大屏显得小、小屏显得大）。

### 二、绝对单位与 px 的相对性

常用绝对单位：cm / mm / in / pt / px……（cm 这种几乎不用）。

**px 也是绝对长度，但有相对性**——一像素的物理长度随设备变化：高清屏一像素很小、粗糙屏一像素很大。面试表述：*px 是绝对单位，但相对屏幕分辨率而言有一定相对性，不同设备间每个像素的物理长度可以变化*。

### 三、vw / vh 视口单位

**1vw = 视口宽度的 1%**，1vh = 视口高度的 1%：

```css
.box { width: 100vw; height: 50vh; }   /* 占满宽、半屏高 */
```

简单好用，全屏/半屏布局首选。

### 四、em：参照父元素

**em 相对于父元素的字体大小**：

```css
div { font-size: 40px; width: 10em; height: 10em; }   /* 400×400 */
div p { font-size: 0.5em; width: 10em; height: 10em; } /* 字号 20px → 200×200 */
div p span { font-size: 0.5em; width: 10em; }          /* 字号 10px → 100 */
```

**倍数 × 自身字体大小**；字体大小也用 em 时逐级**叠加/减半**（40 → 20 → 10），容易失控。

### 五、rem：参照根元素

**rem 相对于根元素（html）的字体大小**：

```css
html { font-size: 10px; }
div { font-size: 4rem; width: 30rem; height: 30rem; }  /* 40px → 300×300 */
div p { font-size: 2rem; width: 15rem; }               /* 20px → 150 */
```

移动端标准做法：**给 html 设一个基准字号，其他元素全用 rem**；改基准字号（按屏幕宽度动态算），全页面等比缩放——响应式/移动端 rem 是主流。

回到真题：px 是绝对单位（有一定相对性），em 是相对单位参照父元素；再被追问 rem，答"参照根元素"即可。

## 本篇要点

- 单位两大类：**绝对（cm/mm/in/pt/px）vs 相对（em/rem/vw/vh…）**
- **px 有相对性**：不同设备像素物理长度不同
- **vw/vh**：视口的 1%，全屏布局利器
- **em 参照父元素字体**（逐级叠加）、**rem 参照根元素字体**
- 响应式/移动端：**html 设基准 + 全 rem**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， 好，本篇的话，下面分析关于这个 CSS 的这个单位啊首先的话，还是从一道这个面试的真题来入手。 这道真题的话，他问的是这个 p 差和 em 的这个区别。 那这个是不是很明显就是考察的是 CSS 里面的那个单位？ 所以说这边的话，对这个 CSS 里面的这个单位，来做一个这个总结。
那首先第一个就是 CSS 中有哪些单位？ 这里字写错了，这里是哪些有哪些单位？ 那首先的话，的这个 CSS 里面单位去分类的话，其实是可以分为两大类的。 哪两大类？
一个叫做绝对长度单位，一个叫做相对长度单位，可以分为这两大类。 那这两大类的话，然后这里下面分析。 ，首先的话，这个绝对长度单位，这个很好理解。 所谓绝对长度单位的话，它其实就是和现实生活中是一样的。
比如你一米，一米有多长？ 这个你随便走到哪儿去，你说这个一米是不是这个长度都是一样的？ 比如说，一厘米、一毫米，这些长度都是固定的。 看到没有？
比如说你看这边五厘米，那你走到任何地方，五厘米长度都是一致的。 那这个就叫做绝对长度。 那在 CSS 里面能不能设置这个绝对长度单位？ ，是可以的，只不过平时用的少而已。
比如你看我这边，此处写一个，比如 DIV ，然后接下来的话，我这边 style DIV 好，我这边宽宽我给个什么？ 你看我给个五厘米，注意，我不是给了五像素，平时是不是写的是五 p 厘米？
然后接下来高高的话给个五厘米，这边的话高五厘米
看到没有？ 我这边的话就是以这个厘米为单位，好，给个这个背景颜色这边来看一下好不好使？ 刷新出来没有？ 是不是就出来了？
你这个 div ，宽高都是五厘米，但是这个用的多不多？ 这个用的不多。 一般的话，是不会以这个厘米为单位的然后这边的话，下面分析常见的这个绝对单位的长度有哪些。 ，常见的有这个厘米，刚才是不是用了？
然后加毫米，然后加还有一些这些单位，这些就用的更少了？
那这个是英寸，这个是什么？ 十二点活字，点像素。 ，你注意，像素它也是一个什么？ 它也是一个绝对这个长度，也是一个绝对长度。
有说，为什么像素也是绝对长度？ 因为像素的话，你想想，你一像素该多大，是不是就多大？ ，但是像素的话，有一种说法就是这个像素的话，它是这个绝对长度单位里面的这个相对长度。 为什么这么说？
因为虽然你一像素，一像素该多大就多大，但是这个根据你的这个显示屏不同，因为你有的显示屏一像素要大一些，有的这个显示屏，比如说像的那种高清显示屏，然后一像素要小一些。
然后接下来有的啊比较粗糙的一像素要大一些，所以这个像素的话，有一种说法就是它虽然是
绝对长度单位，但是，它有一定的相对性，有一定的相对性啊然后接下来的话就是这个相对长度单位，相对长度。 那相对长度单位什么意思？ 那顾名思义，它是相对于一些其他的这个东西的，也就是说我会有一个参照物？ 会有一个参照物，我参照某一个大小，然后接下来计算，比如多少倍，然后从而计算出我的这个大小。
你看这边写的有。 比如说，副元素的字体大小或者视图端口的大小，就是参照物，这里指的是参照物。
然后使用这个相对单位的好处是什么？
它就是最大的好处就是你可以使文本或这个其他元素大小与你页面上的这个内容相对应。 特别是什么？ 特别是做这个响应式的时候，响应式的时候知道整个这个屏幕它的这个尺寸，它一会儿就在变化。 ，一会儿变大，一会儿变小，这种响应式的。
那这里的话，我就最好使用什么？ 使用这个相对长度单位，它可以自动的更改这个大小。 你如果使用绝对单位的话，那比如说我这个尺寸，页面尺寸偏大的话，那你这个比如说你的这个盒子，它显得就会偏小。 如果我的这个页面尺寸偏小，那你这个盒子就会偏大。
也就是说，在不同的这个页面尺寸里面显示出来的这个效果是不一样的？ 但是使用这个相对长度单位的话，它可以动态的进行改变，因为它是有参照物的。 ，好，然后常见的这个相对长度单位有哪些？ 下面分析，这边有 e m 这个 e 差，然后 c h r e m，然后 e h v w v h ，还有这个 v min v max然后后面是对应它的这个单位的这个意思。
那其中用的最多的是哪个？ ，用的最多的是有这个。 e m r e m ，然后接下来这边 v w v h 这四个的话是用的相对来讲的话是要多一些的。 那这边下面分析，那首先来看这个 v w 和 v h 这个是什么？
这个是你的四口宽度、四口高度。
然后 e v w 就一，e v w 它就相当于是百分之一
那我比如说我要设置一个盒子，它的宽度是四口的百分之百。 高度也是四口的百分之百，那我就该写成多少？ 是不是我就应该写成这个一百 VW 一百 VH？ 因为你写一，它就是百分之一，那一百就是百分之百。
这边可以来踹一踹，那这边的话，比如这边宽宽，写个一百 VW，是不是就是百分之百？ 百分之百的这个四口宽度，然后高度也是高度的话，一百。 vh，啊好，然后接下来这边下面分析刷新。 当然我这边的话有那个，把那个默认的这个margin那些去一下，然后去一下，去一下之后，然后接下来这边刷新，你看看到没有？
我这个盒子是不是就占满了？ ，你看百分之百的宽度就四口，四口百分之百的宽度，四口百分之百的高度。 比如你这边让你写个五十。 五十，那是不是就是高度就只有一半？
你这边要刷新，这就只有一半。 ，这个就是关于这个 VW 和 VH 哈，非常好用然后接下来的话，下面的话就是这个 EM 和 REM ，这个的话也是经常有分不清楚的，一会儿又是 EM，一会儿又是 REM。 那这个这两个单位是什么？ ，下面分析，首先这两个单位它们都是相对长度的这个单位。
长度不是定死的，都是有这个参照物的。 更适应于什么？ 响应式布局，这个我刚刚已经说过了。 的相对长度单位就是，对于这个响应式布局更加的友好？
响应式布局的话，一般都是使用这个相对长度单位的。 那他们既然是相对长度单位，他们肯定有参照那个参照物。 那参照物的话，他们这个各自的参照物是什么？ ，你看这边一句话概括，e m是相对于父元素。
我的参照物是副元素，而 REM 相对于是什么？ 是根元素！ 我的参照物是根元素来下面分析个例子我这边我就直接把这个代码我把它拿过来，好把它拿过来，然后把那个把这个样式也拿过来，然后放到这边。 OK，好，这边，过。
在这里大致搂一眼，搂一眼这个，这边的话首先有个 DIV，最外层有个 DIV，DIV 呢加这个是父元素？ 那接下来有个 P，P 的话这个是子元素，然后接下来有个 span，span 的话是这个孙，就是啊后代元素。 那这个 HTML 结构啊非常简单然后接下来下面分析 DIV，D EI V 设置的是什么？ D EI V 设置它的这个字体大小是多少？
是不是四十像素？ 四十像素，好，然后接下来的话，这边这个宽度，宽度的话设置的是这个十一 m，十一 m 的话，那接下来的话，你这边的话就是它是参照于这个字体大小，那接下来这边就是四十乘以一个十，所得到的是四百，包括这个高度也是，高度你看我这边设置的是不是十一 m，十一 m 的话，然后接下来根据你的这个字体大小，你字体大小是四十，四十的话，那我接下来的话，我高也是四百，好，那这边下面分析。 刷新，把那个打开，把检查器打开，检查器调到这边儿，这边儿你看宽高是不是都是失败然后接下来继续来看然后接下来的话，我这边这个P这个P的话，它的这个风的size是多少？ 是不是零点五EM零点五EM的话，那接下来的话，它这边就是参照于什么？
参照于这个负元素。 复元素的这个 font size 是四十，四十的话，我如果是一 em，那是不是就是四十？ 但是我现在是零点五，零点五的话应该是多少？ 是不是二十？
所以我这边的话就相当于是，这写的有就相当于是二十 p 差，看到没有？ 就相当于是二十 p 差。 二十 p 差的话，那接下来这个 y 值， y 值的话是十一 m，十一 m 的话，那你就用十去乘以你的字体大小，得到多少？ 得到两百，高度也是，十去乘以你的字体大小。
得到两百，好，这边来看一下，这个 p 看到没有，是不是两百乘两百然后接下继续，接下来的话是这个 span，span 的话是不是又是零点五 em？ 那刚才的话是多少？ 刚才是不是已经是二十像素了？ 你的复原数字体大小已经是二十像素了。
那我这边再减半的话就是多少？ 是不是就是十像素？ 所以我这边的 font size 就应该是十像素。
然后这个宽高就应该是多少？
是不是一百？ 那这边下面分析，十倍，看到没有？ 是不是一百？ 这边的话就是这个，e m，它这边的话回到这个资料这边，它就是相对于什么？
相对于负元素的这个字体大小，字体大小。 也就是说，我这边我在算宽度的时候，比如我这边是十一m，再来总结一下。 如果你这边是十一m，那我这个相具体是多少像素？ 那就用你这个十。
去乘以你的字体大小，得到你这个具体的宽度，高度也是。 高度的话，你这边是不是写的是十一m？ 那就是用这个十去乘以你的字体大小，得到你的高度到了下面这个p，这个p这边，字体大小字体大小我都没指定了。 刚才这边的话，字体大小是不是指定的是四十像素？
那我这边的话还可以十乘以一个四十。 那我现在的话，我这边字体大小我都是用的是夜梦。 那这个就干嘛？ 这个就相对于你的。
副元素，你副元素的字体大小是四十？
然后这样我取一半，那就是多少？
是不是二十？ 那这边宽就是十乘以二十，所以得到两百，就是这个样子的。 这就是关于 EMEM 完了之后，然后这样下面分析 REM。 REM 的话，那就是相对于什么？
相对于根元素。 ，相对于根元素！ 你根元素是谁？ 根元素一般就是 HTML 元素。
说通常的做法就是什么？ 通常做法就是给 HTML 元素。 设置一个字体大小，然后接下来其他元素的话就全部啊相对于这个 HTML 元素的这个字体大小啊来进行这个多少这个倍数的来设置，单位全部用 REM ，这个在移动端的话一般都是使用的是这个 REM ，这边下面分析，这个没变然后现在这边把这边复制过来，好。
然后格式化一下，然后看一下效果，刷新现在是不是这个样子的然后这样这边，下面分析，来看一下具体的代码
首先的话，这边，这边的话，这个 HTML HTML 我是不是设置了个根这个根元素的字体大小是不是十像素啊那接下来的话，我这个 font size 是四 rem，那相当于就是四去乘以十，是不是就是应该是四十？ 那宽度是三十 rem，那是不是就是应该是三百？ 高度也是，是不是应该三百那这边下面分析是不是，看到没有？ 是不是三百乘三百然后接下来的话，这边 p p 的话是二 r m 二 r m 就是二去乘以十，是不是就是应该是二十？
然后加这边是不是就应该是一百五一百五那像这边下面分析这个 p 元素，是不是一百五一百五？
然后加这边 span span 是一百，那它应该就是设置的是多少？
设置的是不是就是应该是？ ，这边是，e m？ 是，e m，所以这个的话就是，e m，它是它的参照物是谁？ 它的参照物是你的这个根元素的字体大小，明白没有？
根元素字体大小，好，这是关于这个，e m，好，更这个，e m的话，它更适合做这个响应式。 一般在做这个响应式布局，还要包括这个移动端的时候，一般都是用，e m，直接给这个根元素设置一个字体大小就完事儿了。 ，设置了之后，这样后面我那个其他盒子，我在设置大小的时候就全部都是多少 rem，然后那个根元素的字体大小的话，根据你的这个页这个页面的尺寸，然后这样我动态去改变就可以了，就非常的方便这就是关于这个 em 和 em 的区别，自己脑子里面再过一过。 OK，好，那接下来回到这道真题，p 差和 em 的区别，那现在你回答这道题是不是就很简单了？
一个是绝对这个长度单位，一个是相对长度单位。 这边的话，你就可以啊写一下，P差，pixel，它是相对于这个屏幕分辨率而言的，它是一个绝对单位，但是呢具有一定的相对性。 这个刚好是说过？ 它是绝对单位，但是它有一定的相对性，因为就是你那个不同的那个设备，它的这个像素的物理长度，它是就是有可能会改变的。
你看这，这儿这儿，不同设备间的每个像素所代表的物理长它是可以变化的，所以这个是它的相对性。 那 e m e m 是不是就是一个相对单位了？ 具体大小要相对于父元素来计算。 例如父元素的字体大小为四十，那么子元素一这个 e m 那就是四十。
如果是零点五 e m 就是多少？ 就是二十？ 如果他这边再问你 p x 和 e m 以及 r e m 的区别？ 那是不是你也能够回答得出来那这就是关于这个 CSS 这个单位，做了一个总结，下来自己把它看一看，本篇就先到这里，再见。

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

- CSS单位总结.md
- 定位总结.md
- CSS层叠继承规则总结.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[替换元素](/2026/12/05/duiyi/1666-interview-m01-007/) ｜ 下一篇：[居中方式总结](/2026/12/05/duiyi/1668-interview-m02-002/) ➡️ ｜ 返回模块 ｜ 所属合集
