---
disableNunjucks: true
title: "CSS属性计算过程"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS属性计算过程
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 8 分钟 ｜ **篇目**：1673 / 2037

**导语**：高频面试题——**简述 CSS 属性的计算过程**。起点认知：元素**每个属性都有值**（没设置也有默认值，Computed 面板可见）；四步流程：声明值 → 层叠冲突 → 继承 → 默认值。

## 本篇路线

- 前提：每个属性都有值
- 第一步：确定声明值
- 第二步：层叠冲突
- 第三步：使用继承
- 第四步：使用默认值

## 正文

### 一、前提认知

p 只写了 `color: red`，打开检查面板 Computed 一看——font-size、font-stretch、font-style……**所有属性都有值**。问题变成：从未设置到最终值，中间发生了什么？

### 二、第一步：确定声明值

看你有没有声明：`color: red` 就是声明值。**作者样式 vs 浏览器默认样式**冲突时用作者样式——h1 默认 font-size 32px / font-weight 700，一写 `font-size: 20px` 就变成 20px，而 font-weight 没写仍是默认 700。

### 三、第二步：解决层叠冲突

声明值之间也可能冲突：

```css
div.test h1 { font-size: 50px; }   /* 类 + 标签，权重大 */
h1 { font-size: 30px; }            /* 纯标签 */
```

权重高的 `.test h1` 胜出（50px），低的被划掉。冲突的完整解决算法（层叠）单独开篇，此处先建立「这一步存在」的意识。

### 四、第三步：使用继承

没写声明值时，先看**能不能继承**：

```css
div.test { color: red; }   /* 只给 div 设置 */
/* p 未设置 → color 可继承 → p 也显示红色 */
```

注意：CSS 里**有些属性不可继承**——继承不到就走最后一步。

### 五、第四步：使用默认值

声明没有、继承不到 → 使用**浏览器默认样式**。

**面试完整答法**：

> ① 确定声明值（作者样式优先于浏览器默认）；② 声明值冲突时解决层叠冲突（比权重）；③ 无声明值则尝试继承；④ 继承不到使用默认值。

## 本篇要点

- 元素每个属性都有值；Computed 面板可逐项核对
- 四步：**声明值 → 层叠冲突 → 继承 → 默认值**，逐级兜底
- 作者样式 > 浏览器默认；权重比较解决声明冲突
- color 可继承；部分属性不可继承
- 层叠冲突算法细节另开专篇

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

而本篇的话，下面分析关于 CSS 属性它的一个计算的这个过程。 ，你看这边有道这个面试题，请你简述一下 CSS 中属性的计算过程是怎么样子的？ 那什么叫做属性的计算过程？ ，那你看我这边，我这边的话以这个一个最简单的代码啊来做示例，比如说你看我这边，我写一个 p。
然后这边，随便写一点东西啊
然后接下来给这个 p 此处写一个样式，样式也很简单，color red
然后回头的话，在这边来看一下，刷新你看这边是不是有一个这个段落？ ，然后接下来它这边显示的是什么？ 红色。 那这里的话，我就抛出一个问题，什么问题？
那这个 p 这个元素，它就只有这个 color 这个属性吗？ ，有的会说，对，因为你只设置了 color ？ 有说，你这里只设置了 color ，那它当然就只有 color 这个属性。 ，其实不是，其实不是。
你看我这边，让我把这个打开，我把这个检查打开，检查打开，然后接下来的话，找到什么？ 找到这边 computed， computed，选选择中这个 p，选择中这个 p，这边找到，你看。 color 的话，color 是在哪里？ 我把这边稍微折一下。
color， decoration color 这里，这里是不是设置的？ 看到没有？ 设置了 color ？ 你看这边，它是用的是 RGB 来表示的，是不是二五五零零？
是不是红色？ 但是其实除了设置的这个 color 以外，它所有的属性其实都是有值的，看到没有？ 都是有值的，比如说你的 font size，你没设置？ ，没关系，我这边我其实是有值的，看到没有？
包括什么 font stretch、 font style，我这些都是有值的。 也就是说，我所有的属性，注意，所有属性我其实都是有值的。 就你没设置，你没设置，但你这边设置了，就刚才这边你设置了，让我试着用你设置了这个值。 但是你没有设置的，我这边是有值的。
明白没有？ ，所以这边是第一点，一定要确认的，就是什么？ 就是每个属性都是有默认值的。 ，每个属性都是有默认值。
那这边要讨论什么？ 就要讨论这个属性，它最终从这个默认值到使用我给它设置的这个值，究竟是怎么样一个过程？ 有说这个很简单，这个我给它设置了就用我的，我没给它设置就用默认值。 那应该就是个逻辑呗，不是，其实整个这个属性值的这个计算方法，其实大致的话有这么四种，其实也是它的顺序。
## 首先第一个就是确定声明值，就看你有没有声明
比如刚才这边，这边是不是声明了？ color red，这个就是你声明的这个值。 但是，不是说你声明了我就用你这个词，因为为什么？ 因为它有可能发生冲突。
有可能发生冲突，所以我这边要解决什么？ 解决这个重叠冲突！ 这个的话，我到时候会专门画一节课来讲。 到时候我专门会有一节课来讲这个重叠冲突它是怎么解决的？
本篇的话，先简单提一下。 这本篇的重点是确定这个顺序，确定这个顺序然后接下来这边它解决这个冲突，好，解决了冲突之后，接下来最终是不是确定究竟用哪个字？ 那既然如果没有字，没有字怎么办？ 没有字使用继承。
我看我能不能继承得到？ ，我能不能继承到？ 如果继承也继承不到，那就干嘛？ 那就使用默认值。
看到没有那这边一个来。 来举个例子，比如这边有个 h 一，然后接下来这边呢有一个这个 test然后既然没有书写任何的这个代码，这个是采用的就是什么？ 默认样式。 这边下面分析，比如说这边写一个这个 h 一，这个就不要了。
这个要不要都无所谓，反正也不影响它然后在这边，下面分析 H 一，刷新一下，刷新一下之后，下面分析这边，找到这个 H 一， font size 是多少？ 是不是三十二？ font weight 是多少？ 是不是七百？
你看它这边呢会有这么一个默认值然后这样完事儿之后，假设给这个 H 一设置一个样式，比如 font size 是二十像素。 那这个就是什么？ 这个就是的作者样式。 是不是就是作者？
所以这个就是设置的作者样式。 那当作者样式和浏览器样式，它这个就是样式的这个声明值冲突的时候，用哪个？ 那肯定是用作者样式。 看到没有？
肯定是用作者样式。
然后比如说这边，把这个 h1 设置一下，font size 二十p叉那接下来的话，你注意，这边现在是不是三十二？
那像我这边一刷新，那现在这里的话是不是就是二十P差？ 但是这个 font weight font weight 由由于你没有设置作者样式，所以说我这边的话就是仍然是使用这个默认的。 这是第一个，就是确定声明值第二个就是你在确定声明值的时候可能会发生一种情况，什么情况？ 就是这个重叠冲突。
比如这边举个例子，这边就直接看。 比如你看我这边，我这边 h 一外面套了一个什么？ 是不套了个 DIV，然后给了个类名，是不是叫 test 的然后接下来你看我这边，我这边都是在设置这个字体大小，一个是点 test h 一，一个是 h 一。 那很明显，这个的权重是不是要重一些？
这个我说了，我到时候会单独开一节课的，讲一下这个层叠冲突是怎么解决的。 那这边写个最简单的，最简单的是不是就是点 test，然后 h 一？ 这个的话，是不是这个是类？
然后加这个是这个标签，它的权重是不是比你大？
说最终它就是确认的这个字体大小是什么？ 是不是这个？ Font size 五十p三，看到没有？ ，你这边的话，你来看一下，这个就会被划掉，这个就会被划掉，好，这是关于这个层叠冲突。
然后完了之后，然后接下来的话是这个使用继承
如果你这边的话，你比如说。 比如说，下面分析这个 div 下面有一个这个 p，然后接下来在设置这个颜色的时候，我有没有给这个 p 设置颜色？ 我没有给这个 p 设置颜色，我是给谁？ 我是不是给 div 设置了？
你看 div，然后接下来这边点 test color red，看到没有？ 我是给这个 div 设置的，给 div 设置之后，然后接下来这个 color 这个属性它是可以继承的，它是可以继承的。 可以继承的话，那我这边我最终我这个 p 它也会显示为什么？ 是不是也会显示为红色？
这些都很简单，我这个都懒得试了。 比如说这边的话，div，div，color red，那最终这个 p 是不是也应该是红色？ 刷新？
也应该是红色然后接下来如果继承都拿不到，如果你就是你没有写这个作者样式，我继承的话我也拿不到，就是这个属性它有些它是没办法继承的。 CSS里面有些属性它是没办法继承的那这个时候就干嘛？ 这个时候最终就使用浏览器的默认样式，明白没有？ ，所以它整个流程是这个样子的：先确定声明值，确定了声明值之后，然后接下来的话，看你这个有没有层叠冲突。
如果有冲突，我解决一下冲突。 解决了冲突之后，然后这样我使用你的声明值。 如果你没有层叠冲突，但是你也没有这个声明值，你压根就没有做这个声明值，那我看这个属性值能不能继承得到？ 如果能够继承得到，那我使用继承下来的属性值； 如果不能够继承的话，那最终我才使用什么？
最终我才使用默认值，明白没有？ ，所以说回到这道面试题，请简述一下 CSS 中属性的计算过程是什么样子的？ 那是不是就是这四个步骤？ 你把这四个步骤，你挨着把它答出来就可以了，本篇就先到这里，讲了一下关于这个属性的计算过程下去自己把这个这部分看一看啊再见。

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

- CSS属性的计算过程.md
- 资料.md
- 资料.md
- [thisµîçσÉæ.pdf](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_30%E6%9C%9F_01.level%20one_07.HTML%2BCSS%20%E8%AF%AD%E8%A8%80%E6%8F%90%E5%8D%87_2022.09.14_HTML%2BCSS%E8%AF%AD%E8%A8%80%E6%8F%90%E5%8D%87%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_this%C2%B5%C3%AE%C3%A7%CF%83%C3%89%C3%A6~0c35cbd5.pdf)
- 资料.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[BFC](/2026/12/05/duiyi/1672-interview-m02-006/) ｜ 下一篇：[CSS层叠继承规则总结](/2026/12/05/duiyi/1674-interview-m02-008/) ➡️ ｜ 返回模块 ｜ 所属合集
