---
disableNunjucks: true
title: "语义化"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "01 HTML"]
---

# 语义化
> **合集**：笔面试专题 ｜ **模块**：01 HTML ｜ **阅读**：约 12 分钟 ｜ **篇目**：1661 / 2037

**导语**：面试题——**谈谈对 HTML 语义化的理解**。答完四点不够：**无障碍网页（ARIA）**才是加分杀器。

## 本篇路线

- 语义元素与语义化意义
- H5 切片元素
- 无障碍网页 WAI
- ARIA 三类属性
- 关键认知：不影响页面

## 正文

### 一、语义元素与语义化

- **语义元素** = 标签本身包含含义（h1 = 一级标题、p = 段落）；
- **为什么语义化**：①**无 CSS 也能呈现清晰结构**；②**利于 SEO**（全 div 的页面爬虫只看到一堆方块，不知道每块干嘛）；③ **title/alt 等属性**提升用户体验；④ 便于团队维护与其他设备解析。

### 二、H5 切片元素

**header / nav / main / article / section / aside / footer**——main 的内容**在文档中应独一无二**。HTML 语义元素一百多个，MDN 可查每个标签的语义。

### 三、无障碍网页（WAI）

**W3C 1997 年发起 WAI 计划（Web Accessibility Initiative）**：网页要让**残障人士**也能方便使用——国外非常重视。盲人靠**屏幕阅读器**「听」网页（适合新闻类内容站点）。

### 四、ARIA 三类属性

**WAI-ARIA** 规范定义的常见无障碍属性：

| 类别 | 例 |
|---|---|
| **角色 role** | role="navigation"（读屏告知这是导航栏）/ complementary |
| **属性** | aria-required="true"（必填）/ aria-labelledby |
| **状态** | aria-disabled="true"（表单禁用状态） |

### 五、关键认知

> **ARIA 属性不会对页面产生任何视觉影响**——只暴露更多信息给屏幕阅读器等设备。

平时陌生只因没用过；面试答出「语义化四点 + 无障碍 WAI-ARIA」就非常完整。

## 本篇要点

- 语义化四意义：**结构清晰 / SEO / 用户体验 / 易维护**
- H5 切片元素：**header/nav/main（唯一）/article/section/aside/footer**
- **WAI 计划（1997）**：无障碍网页
- **ARIA**：role / 属性 / 状态三类
- **ARIA 不影响页面外观**，只服务辅助设备

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， 好，本篇来聊一下这个语义化。
## 首先还是从一道这个面试题入手啊
这道面试题很简单，说说对 HTML 语义化的理解。 其实这个面试题的话，我相信就是不需要我的，其实也能够答出来。 但是我为什么单独把它这个是拿出来说一下？ ，其实有后面我想讲的东西先一点来看吧。
## 首先的话，这边要回答这个问题，那首先这边首先得搞清楚，第一个什么是语义元素？
什么是语义元素？ ，这个其实也知道，就是的 HH T ML 标签本身就包含了一定的语义，就是它所代表的意义是什么？ 举个例子，比如说你看我这边举的，比如说当浏览器解析到 H 一标签的时候，它就知道你这里面包包裹的这个内容是什么？ 是不是标题？
并且是什么？ 并且是一级标题，也就是说我整个页面最重要的标题，一级标题。 当我解析到比如一个P的时候，那我就知道什么？ 我就知道，这个P标签里面的内容是一个什么？
是一个段落？ ，所以说本身的HTML标签它就有一定的这个语义。 那接下来第二个问题，为什么需要语义化？ ，这个其实我相信也是能够答得出来的。
那这边下面分析为什么需要语义化。 那首先第一个就是，更清晰的这个代码结构，就是你的页面在没有 CSS 的情况下也能就是很好的呈现这个内容结构。
## 首先第一个，第二个是什么？
第二个最重要的其实就是这个，有利于你的 SEO？ 你比如你一个页面那个一个页面，我全部用 DIV 去写行行不行？ ，就页面那个样子外观能不能写出来？ 你也能够写出来？
我全部用DIV，用了DIV之后，然后接下来的话，我用那个CSS，把样式给它弄得漂漂亮亮的。 你可以是可以，但是，你这个东西不利于SEO。 你回头那个爬虫在爬你的页面的时候，它根本不知道你这个页面是啥，它就只只知道什么？ 只知道你的页面是由一个方块组成的，各种各样的方块，但是具体的每一个方块是啊干嘛？
它不知道。 所以说不能这个样子。 这边的话，就是比如你标题，标题就应该用是不是这个 H 一？ 比如你段落，段落是不是就是应该是用 P？
你需要用一些这个语义化，这样子的话可以帮助爬虫爬取更多的有效信息。 ，第三个，提升用户体验，例如 title alt 可以解释名称或者解释图片信息这里所说的话就不是说语义化标签了，而是里面的一些属性。 ，比如说的这个图片，这个知识点应该是知道的。 比如说这个图片，图片这边是不是有个 alt？
这 alt 的话是什么？ 这种图片，没有渲染出来的时候，是不是替代文本？ ，这些的话其实也有利于你的这个 SEO ，然后也有利于提升你的用户体验。 OK，然后这样便于团队开发和维护，方便其他设备解析。
其实这个其实是。 ，我想讲的一个这个重点，你看我这边是不是专门有一个章节叫做无障碍网页？ 看到没有？ 其实我主要是想讲这个东西，所以单独把这一块提出来啊这里的话为什么需要语义化？
这个的话你应该也是能够答得出来的？ 其实主要是什么？ 主要是这个，是不是有利于SEO？ 让你把剩下的，然后把它也写出来，基本上你的这个回答就非常的棒了然后接下来这边再来看一下什么？
再来看一下这个 HTML 五常用的这个语义元素，这个的话，有的应该是知道的。 就 HTML 五新增了一些语义化元素，被称之为什么？ 被称之为切片元素。 下面分析有哪些，比如这边 header ，然后加 nav、 main、 article、 section、 aside、 footer。
你看这些是不是全部是新增的语义化元素？ ？ 比如说你的这个头部，头部你就该用什么？ 是不是就该用 header？
到时候那个，爬虫爬的时候，它爬到这里，你这个东西就是什么？ 是不是就是网站的头部？ 与之相对的这个 footer，这个是不是就是它的这个脚部？ ？
就页尾部分嘛。
然后接下来这边的话，这个 nav nav 是不是导航栏？
然后加这个 main main，你要注意，你看这边写的有 main 定义文档的主要内容，该内容在文档中应该是独一无二的，看到没有？
应该是独一无二的！
然后像还有 article 、section 、aside ，这个的话你可以自己呃看一下，反正它就是 HTML 五新增的一堆语义化标签啊
OK，大约有一百多个 HTML 语义元素可供选择。 以下是常用的语义元素。 但你这边的话，你如果就是想看就是更多的这个介绍的话，你可以在这边，我这边是不是给了一个链接？ 你这边可以把它打开，就这里。
这里它就会对这个所有的这个标签进行这个介绍，比如这个黑的标签是干嘛的，它的语义是什么？ Link 标签？
然后 Style、Title 这些，它就有具体的这个介绍，比如 Footer ，比如你这边还可以再点击过去，再来看它，比如它传达的语义是什么？
你可以在这个页面来看到。 OK，好，下一个，下一个的话是这个无障碍网页。 其实我重点是想讲这个东西。 无障碍网页，什么叫做无障碍网页？
这个可能第一次听。 什么叫做无障碍？ 那我看网页还有障碍吗？ ，其实是的。
你看，下面分析，这个是 W 3C 在九七年的时候发起的一项叫做什么？ WAI，它全称叫做 Web，然后，Sense ，Accessibility，然后 Interactive，这个计划，这个计划它是干什么的？ 它有一个很重要的指标，就是的残障人士，你能不能阅读？ ，就是写的这个网页，你如果你的一个网页或者说你的网站，如果残障人士能够很方便的使用，那你这个才能称得上一个什么？
易用的或者易访问的网站。 ，你注意，在国外的话是很重视这些的，国内的话可能不重视，在国外的话他很重视这一块的。 ，因为它讲究那个，比如说人权，那些就残障人士，他们也要就是能够很轻松的能够访问的这个网页。 所以说，在 HTML 五里面，它对这个无障碍这个方面，它就进行了这个加强。
它加入了什么？ 加入了这个无障碍属性，无障碍属性。 它主要就是针对什么？ 针对于比如你视觉缺陷、失聪啊或者行动不便的这些残这个残障人士，特别比如像盲人。
盲人他眼睛是看不到的？ ，那有的就会觉得很奇怪了。 当然，我最开始也有这个疑问：他眼睛都看不到，他怎么上网？ 他怎么看网页？
其实他可以干嘛？ 他可以通过一个东西叫做屏幕阅读器，这个东西，这个东西它可以把那个就是网页把它读出来，他可以直接把这个网页读出来。 当然，有的又会觉得网页还能读出来啊！ 当然，他这边指的这个网页肯定就是一那种就是偏新闻类的。
就是那种偏新闻内容的这种网页，这种的话，你把那个新闻内容是不是练出来？ 可以，当然就不是指那种电商了。 电商你那个读出来是不是也没有太大意思？ ，OK，好，然后这个 HTML 五的这个无障碍属性，它就可以让这个屏幕阅读器能够识别网页里面的内容，比如像新闻啊这些？
可以让这个盲人也能够无障碍的这个阅读我这边的话有一个关于这个无障碍的这个说明，也是 MDN 的。 你这边的话可以看一下，我这边已经打开了，看到没有？ 这边无障碍无障碍性最常用于描述什么？ 就是这边，描述设施或设施帮助残疾人，如轮椅。
它这个翻译的啥哟？ ，我看一下，它这边，是看这儿？ 看这儿？ 这边意味着什么？
尽可能让。 更多的人能够使用你的是微博站点？ 更多的人就是指什么？ 指一些就是残障人士，明白没有？
就是这个。 你这边的话，你可以把这个网页看一下，这个网页也不长，看到没有？ 就一点点，你可以把它看一下然后接下来的话，他这边的话，既然他要做这个无障碍属性，他还发起了一个是不是 WAI 这个计划？ 他这边的话就增加了一些无障碍的属性。
那下面分析常见的无障碍属性。 ，比如说这边 WAI 这个 area，它是这个 W 三 C 编写的这个规范，它里面就定义了什么？ 定义了一些常这个常见的无障碍属性，主要有三个特性。 下面分析，一个是角色，就是你在构建你的这个你在写你的网页的时候，你要加入一些这个角色，比如这边 role 等于一个 navigation，那到时候这个屏幕阅读器在阅读的时候，它就会告诉这个盲人，这个是一个什么？
这个是个导航栏。 ？ 这边 though 等于一个这个 complementary ，就是加上这些角色的这个属性，加上这个角色信息。
然后接下来还有什么？
还有属性，你给就是通过定义一些属性，比如这边 area required 等于 true，意味着这个元素它是必填的。
然后还有这个 area 这个 label 这个 lead by ，等于一个这个 label，允许元素上设置一个这个 id
可以添加这些属性，还有就是什么？ 还有就是添加这个状态，比如这个 area disabled 等于这个 true，也就是说这个屏幕阅读器会把这个表单禁止输入。 这些东西可能很陌生？ 为什么很陌生？
因为你平时没用？ 就这么简单。 为什么会对一个东西陌生？ 因为平时没用，用的少，或者说没用，所以对这个东西很陌生。
但是这个东西，我希望什么？ 就是能够知道。
## 首先，你知道什么叫做无障碍网页这个概念？
我希望你能够知道，你能够说得出来。 第二个就是简单的人说出，什么叫做无障碍属性，这个你能够说得出来？ ，特别国外的话特别重视这一点啊然后这边下面分析，这段很重要，这段很重要，下面分析，关于这个就是这个 WAI area 这个属性，这个是不是就是刚说的这个无障碍属性？ 他们的话是不会对你的 Web 页面有任何影响的。
所以你不用担心，我这边我写了无障碍属性，我本来这个页面写的就我的这个结构，写的漂漂亮亮的。 现在你要让我加些这些属性，乱七八糟的，它这边它不会对你的页面有任何影响，它只会什么？ 它只会就是暴露一些更多的信息，就是让一些其他的设备，比如刚刚所说的什么，这屏幕阅读器？ 让一些其他的设备更加了解你的网页，明白没有？
你看这边，它不会影响你网页的结构以及 DOM 的。 尽管这些属性，它可以作为 CSS 选择器，注意，它是可以作为 CSS 选择器的哟。 但是它不会影响你的 DOM 结构，网页结构，这些不会影响的啊然后更多的这个无障碍属性，这边还是这个参阅这个 MDN，在这边，在这边，就是这里，这个 WAI area ，basical。 这个无障碍属性，好，这边可以给观察一下。
它下面有一个例子，就是，在这边，这边有个例子，比如这个，这个是没有加这个无障碍属性的？ 但是这个的话，其实已经做了什么了？ 是已经做了语义化了？ 已经做的很好了，但是，它还不够完美。
为什么？ 因为你这个残障人士读你这个页面还是读不出来，还是读不出来？ 那你这边的话就可以添加什么？ 添加一些，你看这边是不是添加了这个角色？
看到没有？ role等于navigation。 这边 role 等于一个 search，那加这边 role 等于一个 article，是不是给这个 HTML 的结构加上了什么？ 是不是加上了角色？
这个就是无障碍属性啊！
然后接下来这边，你看这边，是不是添加了这个 aria label？
Search through site content，这边 OK，下来可以把这个看一下这个就是关于这个无障碍属性，大致就介绍这么多。 主要目的是作为了解，就是从听都没听过到现在，知道有这么一个东西？ ，好，那这边的话，这个真题解答下面分析，说说这个 HTML 语义化的这个理解，这个就很简单了？ ，你这边就把上面写的那几点，你把它把它回答起来就可以了。
这边其实主要就是什么，是不是有利于 SEO？ 那接下来这边还有方便其他设备解析，以有意义的方式来渲染这个网页。 ，然后便于团队开发和维护啊这道题还是很简单的。 OK，好，这就是本篇所介绍的这个语义化下来可以自己再看一看，本篇到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

- 语义化.md
- 语义化.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[文档声明](/2026/12/05/duiyi/1660-interview-m01-001/) ｜ 下一篇：[W3C](/2026/12/05/duiyi/1662-interview-m01-003/) ➡️ ｜ 返回模块 ｜ 所属合集
