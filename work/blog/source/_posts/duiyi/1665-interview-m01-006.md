---
disableNunjucks: true
title: "微格式"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "01 HTML"]
---

# 微格式
> **合集**：笔面试专题 ｜ **模块**：01 HTML ｜ **阅读**：约 15 分钟 ｜ **篇目**：1665 / 2037

**导语**：HTML 面试冷门题——**微格式（Microformats）**：在既有 HTML 上加语义注解（rel 属性/结构化类名），兼顾**人机可读性**，对 SEO 友好。

## 本篇路线

- 定义拆解
- 例子：rel 属性
- hCard：结构化类名
- 类名是规定好的
- 前端意义与答题

## 正文

### 一、定义拆解

> 微格式 = **建立在已有广泛标准之上的、一组简单的开放数据格式**——把语义嵌入 HTML，制定简单约定，兼顾 HTML 文档的**人机可读性**。

注意：它不是语义化**标签**（header/footer 那套），而是**语义注解**。学习零负担——**不用学新语言新格式**，在你已会的 HTML 上加点东西。

### 二、例子：rel 属性

以前：`<a href="/">首页</a>`——只知道是个链接。加微格式：

```html
<a href="/" rel="homepage">首页</a>
<a href="/me" rel="me">个人资料</a>
```

rel 告诉机器"这个链接指向的是什么"——**链接获得了结构和意义**。

### 三、hCard：结构化类名

微格式常用于标记**人员/组织/事件/地点/博客/产品/评论/简历/食谱**。**hCard** 标记联系信息：

```html
<div class="vcard">
  <span class="fn">正式名称</span>      <!-- fn = full name -->
  <span class="org">组织</span>          <!-- org = organization -->
  <span class="tel">电话</span>
  <a class="url" href="..." rel="me">链接</a>
  <div class="adr">地址</div>
</div>
```

这些 class **不是用来写样式的**——是**结构化类名**，让人和程序都能理解内容的含义。

### 四、类名是规定好的

fn/org/tel/adr/birthday/email/nickname……**都是约定固定的缩写**，不能自己随便写全称（想写 Organization？不行）。具体有哪些——**查微格式官网**（microformats.org，全英文但有 example 可看）。

### 五、前端意义与答题

意义：

1. **兼顾人机可读性**——爬虫识别语义更准（知道链接指向首页而非普通链接）；
2. 内容可被外部程序/在线工具结构化使用，**可转换成 JSON 等格式**；
3. 本质是**语义化的延伸 → 对 SEO 更友好**。

答题模板：**定义原文 + hCard/rel 例子 + 人机可读性 + SEO 考量**。

## 本篇要点

- 微格式 = **既有 HTML 上的语义注解**（开放数据格式）
- 两种手段：**rel 属性（homepage/me）+ 结构化类名（vcard/fn/org/tel/adr）**
- 类名**约定固定**，查官网；只用于特定内容（联系人/事件/评论…）
- 意义：**人机可读 + 可转 JSON + SEO 友好**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇的话，下面分析这个微格式。 ，这个的话也是这几年，出去面试，有些时候会被问到的一个问题首先还是来一道这个经典的这个真题：知道什么是微格式吗？ 谈一谈这个对微格式的这个理解，以及在这个前端构建中应该如何考虑这个微格式。 那有的遇到这道题就懵了。
这微格式我听都没听过，这究竟是啥？ ，所以说本篇，就来讲一下什么是微格式这边下面分析，所谓微格式是建立在已有的被广泛采用的标准基础之上的一组简单的开放的数据格式。 ，说了这么一长串？ 那这边的话，这句话你把它这个拆解出来。
那微格式的话，首先它是一种数据格式，然后接下来它有一套什么？ 它有一套它自己的。 标准？ 它有它的自己的一套这个标准。
那它究竟是什么样的数据格式呢继续往下面看。 它的具体表现就是把语义嵌入到 HTML 中，以便有助于分离式开发，制定一些简单的约定，来兼顾 HTML 文档的人机可读性，相当于就是进行了语义注解。 那说到这里，有的就说：“，添加语义化，添加语义化。 ”，添加语义化我知道？
语义化我学过的，语义化不就是那些那一组标签吗？ ，什么这个 HTML 五新增的，header ，footer ，section ？ ，这个语义化标签，这个我知道。 ，但是其实，它这边的这个语义化，和你知道的那个，你的知道的那个是语义化标签？
你想想，你知道的那些东西，什么 header、footer 那些东西，是不是全是语义化标签？ 它这边的话，它不是标签，它是什么？ 它是语义注解，看到没有？ 语义注解。
那什么又叫做语义注解？ ， talk is cheap， show me code，这个是这个程序员啊做这个开发程序的一句很有名的话？ 你光说不练，你把代码给我看那这样就来看一下啊以前书写一个链接到首页的这个代码，这边下面分析，这边是不是有一个a标签？ ，很简单的一个 A 标签，然后接下来这边的话有一个 href，这是不是它的链接啊那以前写链接就这么写就完事儿了？
就这么写。 但是现在如果你要加入微格式，那你该怎么做？ ，继续往下面看。 那么接下来的话，你在这边就要加一个这个 rel 属性，就 real real 属性。
你看这边，下面分析上下你对比，上下对比区别就是什么？ 区别是不是就是它？ 加了一个这个 real 属性，然后对应这边有一个这个文字叫做 home page。 那这个是什么？
这个就显示我的这个 a 标签，它不仅仅是个链接，而且我还要让你知道它链接到哪里去。 它链接到的这个链接，这个超链接是我的首页。 ，你看是不是信息不一样了？ ，是不是信息量就不一样了？
以前的话，我只能知道。 你这个是一个超链接，并且链接的地址是这个，但是我并不知道你这个地址究竟是你的首页，还是你的什么其他的这个链接地址，比如联系呀啊或者其他的。 但是我现在我把这个属性一加上之后，我现在是不是就知道你链接的这个地址是什么了？ 是不是网站的首页了？
看到没有？ 那是不是就是添加了语义注解？ 看到没有？ 这其实就是。
微格式，这就是微格式！ 所以说，你看这边这句话，通过为已有链接元素添加语义化属性，就为这个链接添加了什么？ 添加了具体的结构和意义。 其实重点就是什么？
## 重点就是这个，添加了这个意义，或者说语义啊
但有的说，这个就是微格式，那也没什么？ ，就这，没什么嘛？ 不！ 这边的话，去微格式的官网，去看一看。
这边的话有一个 V 格式官网，我这边已经打开了，看到没有？ 这个就是 V 格式官网，这个 Micro Formats V 格式，但是它这官网有点丑陋。
然后接下来又是全英文的，有的一看到这个英文就啊头皮发麻所以说接下来回到的文档，我这边只是给了你一个链接，这边是这个 V 格式的这个链接来具体来看一下这个 V 格式，这个官网对这个 V 格式的这个介绍，我这边的话已经给你翻译出来了，下面分析就是中英文啊对应的这个翻译
微格是基于简单的标记约定，使你能够向微博内容添加有意义的这个结构。 ，这句话能理解？ ，为什么？ 因为刚才举了这个例子。
如果没有举这个例子，你可能理解起来有点抽象，啥意思？ 但是刚才举了这个例子，你是不是这句话是能够理解的？ 添加什么？ 添加有意义的这个结构。
OK，好，继续。 ，微格式的一个关键原则是赋予人类。 可读内容特权，意味着你应该首先考虑内容的设计可读性和可访问性，这些都是一一些比较官方的这个话那接下来继续，通过使用最合适的 HTML 元素，并将结构化类名注意重点，并将结构化类名应用到标记中，意味着什么？ 意味着这个微格式还有一种写法是什么？
我给它加类名？ 我给它加这个，我给它加内名，我给它加内名。 但这些内名，不是说我要给它设置样式。 以前加内名是不是？
设置样式？ 但这个不是说我要给设置样式，这个是什么？ 结构化内名，看到没有？ 结构化内名，这个这些内名是表示什么？
表示语义的，它是表示语义的然后接下来的话，它就可以，生成人类观众可以清楚理解的这个内容，并且通过自动化程序。 ，和一些这个其他的这个在线工具，以结构化的方式啊使用这些内容。 ，关键是你不应该不遗余力的制作这样的机器友好型标记。 威格是可以轻松的将这种更高程度的结构集成到你的网站中，无需学习复杂的新语言和格式这边，这段话它其实主要是想凸显这个，就这段话它的重点其实就是这个。
就你学习这个微格式，你是无需学习这个什么新语言或者新格式的。 就在你之前，你是不是学过 HTML？ 就在你之前学的这个 HTML 的基础上，稍微加一点东西就可以了。 也就是说，对于你来学习的话，没有什么负担。
他主要是想说明这个 OK 好，所以说这边，正如前面所介绍，这个微格式它就干嘛？ 它兼顾了这个 HTML 文档的人机可读性。 什么叫做人机可读性？ 就是人来读这个，你看，比如说这个，人来读，是不是能能够读明白？
知道是什么？ 知道它是一个超链接，并且这个链接的地址是这儿，并且又因为你加了这个，加了这个微格式里面的这个 real 属性，然后 home page，然后也能够知道什么？ 能够知道它是链接到什么？ 是不是链接到网站的首页？
然后机器来读的话，它也能够读得明白
那他也能够明白。 你这个链接是链接到什么？ 链接到首页的，明白没有？ ，所以说这个叫做人机可读性。
然后通过怎么来做？
其实就是在标签中添加这个语义注解。 OK，好，那这个时候有的就又会有问题了，他说：“，这个我大致能够理解了，就是在标签里面添加语义注解，就像刚才那个A标签一样。 ” 那你这玩意儿，我以前以后我写个网页，我还得每个标签去添加这个注解？ ，我那个写一个网页标签那么多，我全部要去写注解？
是不是人都傻了？ ，no no no no no，威格是一般是什么？ 威格是一般用于的是标记人员、组织、事件、地点、博客、贴子、产品、评论、简历、食谱，也就是说标记这些HTML。 明白没有？
就是这些，就是稍微有这么一些这个特殊含义的这个 HTML 标签，你需要给它添加一下这个微格式，并不是所有的 HTML 标签你都要添加微格式，明白没有？ ，好，那这样这边继续来看。 例如使用 h card 来标记您的这个联系信息，其中这个 real real 刚才是不是那个刚才用了的？ real 等于 me，那这个 me 的话就是什么？
是不是就我的意思？ 我的意思说，它链链接到什么？ 链接到你的个人资料，也就说到时候，机器来读的时候，它这边读到这个 real，它就这边等于密，它就知道，你这个东西是什么？ 是个人资料，看到没有接下来这边使用这个 h entry 来标记你的这个博客，标记你的博客，再来看，h card 标记你的联系信息，h entry 标记你的博客。
那来个例子？ ，这边的话，以什么为例？ 以这个 H card 为例，比如这个 H card，H card 它就是一种微格式。 刚才说的是什么？
标记什么？ 是标记你的联系信息？ 所以它用用来干嘛？ 用来发布个人、公司、组织、地点等这些联系信息。
它可以就是使这些使你的这个分析器，比如说这个浏览器，它一般会有一些分析器，然后就是可以获得你更详细的这个信息。 因为刚才说了，它这个怎么是兼顾了人机可读性？ 这个人来去读的话，发现就是能够获取到更多的信息； 机器去读它也是，你加入了微格式之后，它也能够获取到更多的信息那现在下面分析具体怎么用哈来看这里，例如没有加入 h card 微格式时，的 html 结构，下面分析哈，这个 html 结构是不是很简单？ ，div div ，div div，然后加这边一个 a 链接。
看到没有然后接下来加入了 v 格式之后，下面分析。 加入了 v 格式之后，你看这边它加了什么？ 是不是加了 class 了？ class 等于 v card，class 等于 fn，class 等于 org，class 等于 tail 。
然后接下来这边 class 等于 url，看到没有？
你看它这边是加了什么？ 是不是加了各种各样的这个 class？ 这个 class 就是刚才所说的什么？ ，刚才在哪里？
在这里，并将什么？ 结构化类名是不是应用到标记中？ 看到没有？ 刚才是不是说了的？
这些类名的话，它其实不是说我要给它加样式，因为以前都是习惯性的加类了，加那个绑了一个类名上去，我要写样式。 但这个的话，它叫做结构化类名，它是什么？ 它是为了方便你去清楚的去理解这个内容的。 说这个类名它的作用是不一样的。
OK，这边下面分析。 ，这里正式名称，class 等于这个 fn，然后组织的话，它这边就是 org，然后电话号码是这个 tail ，然后接下来这边，如果是这个链接 url，那这边呢就是这个 url。 其实我这个的话，我还可以给它加一个什么？ 我是不是还可以加个 real？
就是这上面所说的，不还可以加个 real 等于 me？ 还可以加一个这个，然后同时所有的这个内容都包含在什么？ 都包含在这个 v card。 里面，都包含在 v card 里面那接着这边还有个例子，再来看个例子比如说用一个这个维基媒体基金会的这个联系方式，仍然是使用什么？
使用这个 v 这个 h card v 格式。 来过来搂一眼啊比如说在加入这个 h card 的 v 格式之前，这个是的信息，那这个的话就是纯信息了。 这个就不像刚才这个，这个是不是还用这个标签标了一下？ 用这个放在这个 h tag 标签里面的，那这个的话就是纯信息了。
完全是一段信息然后直接使用这个V格式来写。 那你看这边，首先是不是V card？ V card，然后接下来这边Class FN ORG，然后接下来这个AD R，这个你猜都猜到是什么意思了？ AD R是什么？
是不是地址？ ，所以这些单词其实都很简单的？
然后加比如说这个，这个是你的这个地区？
然后加这个的话是你的邮政编码啊
OK，你看这边，就是使用了这个V格式。
然后在这个例子中，正式名称FN，组织是ORG，写在一个属性中的，表示这是一个组织而不是一个人
OK，好，那这个的话就是呃V格式。 但这个时候的话，可能还会有一个问题，什么问题？ 就你这个类名我是随便写吗？ 你这边写了FN。
代表正式名称 ORG 代表这个啊组织，那我能不能换一个？ 比如这个，我就想把它写全 Organization？ 组织的英语全称 Organization，我就想写全，行不行？ 你这个东西究竟是规定了的，还是说我自己想怎么写就怎么写？
反正我只要表示？ 表示信息就可以了。 比如我这个我就想写这个 Address，地址？ OK，好，这边继续往下面看，这个 H Card 里面的缩写名是固定的吗？
没错，它这边它其实是给你固定的。 比如说这边还有这个，这个 birthday 这个是生日，email 邮箱，tel 电话，nick name 这个昵称，看到没有？ 也就是说人家是给你定下来了的，不是说就是你随便的去乱写。 那这个东西，这个时候就又会提问了：什么问题？
我怎么知道有哪些？ 我怎么知道有哪些那具体有哪些的话，你这边就可以参与什么？ 可以参与它的这个官网了。 比如我这边我把这官网，我这边是打开了的，在这边，看到没有？
这边这个是 H card，H card，它然然后接下来这边人家是不是就是有例子？ Example ，这些简单的英语单词应该是认识的。 Example，那家这边是不是就有例子？ 看到没有？
H-杠 card ，然后接下来这边，究竟有哪些？ 它这边的话，在这个官网，它就给你写，这。 看到没有？ 这边是不是就给你写了？
所以这个东西呢是定下来了的，不是由你啊自己随便去写的。 至于就是定下来，究竟有哪些？ 你想知道究竟有哪些？ 怎么办？
看官网，明白没有？ ，看官网。 OK，好，这个就是关于这个微格式，简单介绍一下那接下来这边下面分析这个真题，回到的真题，知道什么是微格式吗？ ，谈谈理解。
在这个前端构建中，应该如何考虑微格式？ ，现在的话，你回答这道题，你是不是就会了？ ？ 你看这边，所谓微格式，是建立在已有的被广泛采用的这个标准基础上的这个开放的数据格式，其实就是什么？
就是说前面的这个话？ 你回答的时候，你把前面的这个话你把它写进去？
然后接下来它在这个前端中的这个意义，这个可以看一下，这个是上面那个文档没有介绍到的
下面分析它有什么意义。
## 首先，它人机可读性更加兼顾人机可读性
那也就是说，比如说爬虫在爬你这个网页的时候，我识别你这个内容块的语义，我是不是识别的更准？ 你想一想，我以前只知道你这个是个超链接，让你给我一个链接地址。 我现在我爬虫在爬你这个页面的时候，我不仅知道你这个是个超链接，而且这个链接是链接到首页去。 你想想，对于这个机器来讲，或者说对这个爬虫来讲，它是不是可以获取到更多的，或者说更准确的这个信息然后接下来对内容进行操作，包括这个访问、校对啊这些，提供了这个外部程序和Web服务这个使用。
这个是可以转化成这个其他格式。 刚才好像也看到了？ 它这边可以转化成什么？ 就转化成这个JSON？
你看这边可以转化成这个节省，所以这边的话就是微格式的话，总之来讲它就是什么？ 是更对你的这个 SEO 更加的这个友好？ 所以说当你做这个 SEO 优化的时候，你这边就可以考虑，我要不要加入这个微格式？ ，其实也是语义化的一部分，明白没有？
也是就是为了增强这个语义的，本篇的话就介绍这个东西，微格式，自己下来的话把那个官网最好把官网也看一看，本篇就先到这里，好，再见。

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

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.15__html css第四课《讲demo和测试题》/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
    <link rel="stylesheet" href="./font/iconfont.css">
    <link rel="stylesheet" href="./index.css">
</head>
<body>
    <!-- 此技无它，唯（惟）手熟尔 -->
    <!-- 唯一，惟一 -->

    <div class="content">
        <ul class="left-list">
            <li class="list-item">
                手机 电话卡 
                <i class="iconfont icon-jiantou icon"></i>
                <div class="detail-content">1111111111111111111111111111111111</div>
            </li>
            <li class="list-item">
                手机 电话卡 
                <i class="iconfont icon-jiantou icon"></i>
                <div class="detail-content">222222222222222222222222222</div>
            </li>
            <li class="list-item">
                手机 电话卡 
                <i class="iconfont icon-jiantou icon"></i>
                <div class="detail-content">4444444444444444444</div>
            </li>
            <li class="list-item">
                手机 电话卡 
                <i class="iconfont icon-jiantou icon"></i>
                <div class="detail-content">4443453453454444444</div>
            </li>
            <li class="list-item">
                手机 电话卡 
                <i class="iconfont icon-jiantou icon"></i>
                <div class="detail-content">4444234234234444444</div>
            </li>
            <li class="list-item">
                手机 电话卡 
                <i class="iconfont icon-jiantou icon"></i>
                <div class="detail-content">44488888888844</div>
            </li>
            <li class="list-item">
                手机 电话卡 
                <i class="iconfont icon-jiantou icon"></i>
                <div class="detail-content">4412312344444444444</div>
            </li>
            <li class="list-item">
                手机 电话卡 
                <i class="iconfont icon-jiantou icon"></i>
                <div class="detail-content">4449999944444</div>
            </li>
            <li class="list-item">
                手机 电话卡 
                <i class="iconfont icon-jiantou icon"></i>
                <div class="detail-content">6666666444444444444</div>
            </li>
            <li class="list-item">
                手机 电话卡 
                <i class="iconfont icon-jiantou icon"></i>
                <div class="detail-content">77777777777444444444444</div>
            </li>
            
        </ul>
        <div class="bg">
            <img src="https://cdn.cnbj1.fds.api.mi-img.com/mi-mall/7ba16ae1893689b362837c1143e3bd3b.jpeg?thumb=1&w=1226&h=460&f=webp&q=90">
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

- 微格式.md
- 微格式.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[iframe](/2026/12/05/duiyi/1664-interview-m01-005/) ｜ 下一篇：[替换元素](/2026/12/05/duiyi/1666-interview-m01-007/) ➡️ ｜ 返回模块 ｜ 所属合集
