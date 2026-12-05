---
disableNunjucks: true
title: "SEO"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "01 HTML"]
---

# SEO
> **合集**：笔面试专题 ｜ **模块**：01 HTML ｜ **阅读**：约 12 分钟 ｜ **篇目**：1663 / 2037

**导语**：面试题——**SEO 中的 TDK**。顺带捋一遍内部优化六招与外部优化。

## 本篇路线

- SEO 是什么
- TDK 详解（附字符规范）
- 内部优化六招
- display:none 与 iframe 的坑
- 外部优化

## 正文

### 一、SEO 是什么

**Search Engine Optimization 搜索引擎优化**——让搜索引擎更容易理解你的网站 → **排名越靠前 → 流量越多**（国内搜索引擎确实存在给钱提权，但不给钱也有正当优化手段）。

### 二、TDK（面试题本体）

| 字母 | 标签 | 规范 |
|---|---|---|
| **T** | `<title>` 页面标题 | 不超过 **80 字符**；词间**英文横杠**分隔 |
| **D** | `<meta name="description">` 页面摘要 | 不超过 **150 字符**；与页面内容相关；就是搜索结果里的**简介** |
| **K** | `<meta name="keywords">` 关键词 | 一般**不超过 3 个**、不过长；**英文逗号**分隔 |

实测：京东源代码的 description 正是搜索结果里的简介文字。

### 三、内部优化六招

1. 合理的 **TDK**；
2. **语义化 HTML**（符合 W3C，别全 div——爬虫只知道一堆方块）；
3. **非装饰性图片加 alt**（替代文本利于 SEO 与体验）；
4. **谨慎使用 display:none**——搜索引擎**会过滤掉**隐藏内容，再重要也没用；
5. **重要内容放 HTML 前面**——爬虫从上往下爬；
6. **少用 iframe**——搜索引擎**不抓取 iframe 内容**（iframe 是标签不是框架，别与 Vue/React 框架混淆）。

### 四、外部优化

**友情链接 + 外链**——别人站访问时可能经链接跳到你这里，提升权重。

更多细节参阅 CSSDN 等博文（同样分内/外部）。

## 本篇要点

- **TDK = Title / Description / Keywords**
- title 80 字符、description 150 字符、keywords ≤3 个
- 内部六招：TDK / 语义化 / alt / **慎 display:none** / 重要靠前 / **少 iframe**
- **搜索引擎不抓 iframe、过滤 display:none**
- 外部 = 友链外链

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好，本篇的话，来聊一下这个 SEO 。
## 首先的话，这边还是引入了一道这个经典的这个面试题，请描述一下 SEO 下面的这个 TDK
什么是 TDK ？ 可能有的听都没听过，什么 TDK ？ 那这边，就聊这个 SEO，顺带就把这个面试题下面分析。 那首先第一个点，第一个点就是什么是？
SEO，可能有的就是都没听过SEO的概念，但有的是听过的。 这个SEO的话，它的英文全称叫做这个Search Engine，Optimization，翻译成中文是什么？ 翻译成中文就是搜索引擎优化。 因为知道，就是在上网的时候，比如说要获取什么信息，是不是一般都是通过搜索引擎去搜索的？
很少的话是，我直接输入这个网址。 ，当然，比如说你平时在电商上面啊买东西，你可能是直接输这个京东、淘宝，啊输这个网址。 但是，一般情况下，比如说你想搜索一些信息的时候，你是就是直接是在搜索引擎里面搜索。 我比如我举个例子，比如说我这边的话，我打开我的这个搜索引擎，比如就用百度，啊就用百度然后接下来这边我搜索一个，比如说动漫，动漫。
看到没有这边的话是不是动漫相关的这些网站？ 动漫相关的网站是不是就都出来了？ 所以说我一般的话是在搜索引擎里面进行搜索。 那这个SEO是干嘛的？
SEO的话，就是当你的这个SEO做的更好之后，它就是这个SEO的话，它是针对搜索引擎啊进行优化，让这个搜索引擎能够更容易的理解。 你的这个网站，那搜索引擎越能理解你的网站，那你的网站就会排到越前面。 那你的网站排到越前面，那你获取到的这些流量是不是也就越多？ ？
你看，比如说我这边的话，我搜索动漫之后，比如说你看这个网站是不是就排到了这个前面？ 那意味着什么？ 意味着它的点击率是不是肯定会更高一些？ ？
那像这个是排在这个后面的。 那接下来你再往后面走，比如说你排到后面的，比如说第四页、第五页、第六页，越往后面走，那你的这个排名越低，那你的这个点击率是不是也就越低？ ？ 所以说这边总结一下，就是这个 SEO，你把这个 SEO 做的越好，那就有利于你的这个网站啊获取这个流量，明白没有？
就是这么一个意思然后接下来第二个就是如何进行这个 SEO 的这个优化工作。 怎么进行？ ，我刚才的话，我用的是百度来演示的。 那有的说，百度你要提升它的这个排名，我想让这个用户搜索直接把我的排到第一个，这个还不简单吗？
给钱？ 直接给钱就可以了。 确实，像这个国内，国内的，比如像百度搜索引擎，它确实存在这么一些问题，比如你给钱可以提升这个排名，但是，在不给钱的情况下面，其实也是。 有那么一些优化手段的，通过一些优化手段，可以提升整个网站，比如说首页啊这些页面的这个权重，从而让的页面能够比其他就是没有做这个 SEO 优化的这个网站啊排名要靠前一些那接下来就来看一下这个 SEO 它的一个优化手段。
优化手段的话，这边大致分为两种，一个是内部优化，一个是外部优化。 那下面分析这个内部优化。 内部优化就是首先第一个合理的 title description keywords，这个其实就是上面面试题所说些啊所说的什么？ TDK，看到没有？
其实就是这三个单词的 TDK，就这三个单词的缩写。 那这三个单词究竟是啥？ 这三个单词其实你写网页的时候你是遇到过的。 比如说下面分析这边，你看这边，这边是不是就是有抬头？
看到没有？ ，你的 head 里面是不是就有 title ？ 这个就是什么？ 是不是你页面的标题？
那有会说，这个 title 啊倒是有，那这个我没看到。 description 和 keywords，那这个东西的话，只是我这儿没写，只是我这儿没写。 你这边让你随便打开一个网站，比如说这边的话，开一个，比如说京东，开一个京东然后接下来的话，这边显示网页源代码，你看这边有没有 description，有没有？ 是不是肯定？
这边 meta name 等于 description，那 content 是不是等于这儿？ 而且你会发现这一块内容刚好就是什么？ 刚好就是你这个搜索引擎在抓取在抓取你这个页面的时候，它是不是这边会有一个这个简介？ 看到没有？
京东，专业综合网上购物商城，然后加这边，四千零二十万种商品，囊括这些，刚好对应的就是什么？ 对应的是不是就是这边 description？ ，他这边四千零那个咋还没有？ ，我看一下，他那个，怎么感觉还有点不一致？
囊括家电手机，这里囊括家电手机这边是接上了？ 那他这个四千零二十万这个没找到。 ，然后前面专业综合网上购物商城，这里看到没有？ ，那它这边可能是动态的，这边使用JS插入了一些这个东西，但大致是不是都是一样的？
大致都是一样的，所以你就会发现这个description就是什么？ 是不是就是你这个搜索引擎搜索的时候，这边会出现一个这个简介？ 包括其他的，比如刚才搜索了什么？ 搜索了那个动漫？
在这边动漫。 ，比如说，这个，这个，那它就应该是写在哪里了？ 是不是 description 里面？ 比如这个，它就应该写在是不是 description 里面这边再来看一下。
比如把这个打开，打开之后，然后将这边直接，查看源代码。 看到没有？ 看啥动漫网？ 为广大动漫迷第一时间提供！
你看这边是不是对上的？ 看到没有？ 是不是对上的？ ，所以说这个就是 description。
然后还有一个是什么？
还有一个是这个 keywords，这个一般也是要设置的。 这个就是什么？ 这个是不是就是关键词？ 关键词！
你这关键词刚才搜索的是动漫，所以说你这个关键词里面是不是含有动漫？ 看到没有？ 这边动漫，然后接着这边动漫，你的关键词里面有动漫，所以这边搜索的话是不是就出来了？ ，所以说这边的话，这个 TDK，明白是什么没有？
这边再来看一下，首先 title。 Title就是什么？ 是不是你网页的标题？
然后网页标题一般不要超过八十个字符啊
然后接下来词语间要用英文这个杠隔开啊
然后接下来这边 description 这个是你网页的内容的这个摘要，也就是说你网页的一个简介，一般不超过什么？
不超过一百五十个字符。
然后描述内容要和页面内容相关
然后这一部分内容会显示在什么？
是搜索引擎。 把你的这个网站搜索出来之后，然后会显示在，会显示在是不是这个地方？ 这边的话是显示的是标题，这边显示的就是你的 description 啊然后接下来的话，这边 keywords，keywords 就是什么？ 是不关键词？
一般不要超过三个，不要过长，然后用英文逗号分隔。 这个其实就是 TDK。 所以这边的话，你看你第一道面试题，就这边这道面试题。 所以你就能回答了？
请描述下 SEO 中的这个 TDK，那 TDK 你现在就知道是什么了？ T 是 Title，D 是 Description，然后接下来 K 是这个 Keywords，好，然后接下来继续往下面看。 ，刚这里内部优化，第一个啊合理的这个 TDK，第二个就是什么？ 第二个就是语义化 HTML 这个代码，你要符合什么？
符合 W 3 C 的这个规范。 什么叫做语义化？ 就是你这边在写这个网页的时候，你不要全部都用 DIV，你整个网页全部给我用 DIV，那到时候那个爬虫爬到你这个页面之后，它就只知道什么？ 只知道你这个页面，里面是由一个盒子组成的。
但具体这个页面是干什么的，它不知道，不知道。 所以这边的话，在写这个页面的时候，尽量要让这个页面干嘛？ 语义化，语义化，比如说这个是我的头部，那我就用这个，比如 header。 ，是我的这个就是页脚，我用 footer； 是我的导航栏，我用这个 n a v？
这样子的话，你这个整个网页即使脱除了这个，就是没有 c s s，那你的这个结构也是很清晰的。 ，这个语义化，它这个优点，你可以参阅就是语义化那一章，那章专我就是专门做了一个小节来讲这个语义化然后接下来的话，第三点。 非装饰性图片必须加这个 alt ，这个 alt 就是什么？ alt 的话是不是就是你图片没有显示出来的时候，它的一个这个替换的这个文本？
代替的一个文本啊这是这个 alt 标签。
然后对于不显示的这个对象，谨慎使用 display none
为什么？ ，因为这个搜索引擎它会把你这个 display none 的这个内容，它把它过滤掉，就哪怕你这个内容很重要。 ！ 但是由于你 display 弱了，它这个爬虫在爬的时候，它就直接把这个东西就给你过滤掉了。
所以这个要谨慎使用然后接下来下一个，重要的内容，重要的内容，把这个 HTML 代码放在前面。 为什么？ 因为那个搜索引擎，那个爬虫在爬的时候，它也是从上往下爬，它有个顺序？ 所以你这边把这个重要的内容放在前面，保证就是重要的内容，就是它一定会被抓取到。
然后第六个少用这个 iframe，iframe 的话就翻译成中文叫做框架。 但经常有的把这个框架和就是后面学习的什么 Vue React 的一种框架，给混淆了。 这个框架就是单纯的是就是你可以链接这个外链，可以链接就是比如说链接一个这个你这个它是一个标签，iframe 是个标签，然后这样你可以用一个这个 src 可以链接其他的网站。 ，它这个翻译成中文，因为 iframe 刚好就是框架的意思，所以有的地方就翻译成框架。
经常就把这两个就搞混了。 它和那个什么 Vue 框架那种就搞混了。 这个框架的话，就仅仅是个标签而已。 OK，好，Vue 为什么要少用它？
原因很简单，你看我这儿写的有，就是搜索引擎它是不会抓取你这个 iframe 里面的这个内容的，明白没有？ ，以前的话，有的喜欢用这个 iframe。 来写这个网页，因为觉得很方便。 我可以把我的网站分成好几个网页，然后最后通过 iframe 它整合到一个网页里面，很方便。
但是这个的话，对这个搜索引擎就非常的不友好，因为搜索引擎它干嘛？ 它不会抓取 iframe 里面的内容。
然后还有很多这个优化的这个细节，杂七杂八的，我就没有全部罗列出来了
我这边罗列了那么几条，然后你可以就可以参阅一下这篇博文。 ，这个是 CSS DN 上面这个， CSS DN 上面，别人写了一篇博文，写的挺好的，可以把这个把这篇博文把它看一下。 你看它这边是不是也是分为这个内部优化和外部优化？
然后加内部优化就挺多的，就挺多的
可以把这篇博文把它看一下然后外部优化，外部优化就很简单的，外部优化就是指什么？ 就是指你放一些这个友情链接和外链。 ，这样子的话，它就可以干嘛？ 就是别人在访问这个，就是在访问就是其他网站的时候，然后加通过友情链接，有可能就会跳转到你的这个页面上。
你看这边写的有，就是可以提升你网站的这个权重。 高质量的外链会给你就是提供，会提升你网站的这个权重啊。
然后还有就是什么？
还有就是向这个各大搜索引擎这个登录入口，提交你的这个网站。 就这个百度也有。 百度的话，你像那个就是搜索引擎入口，你进那个百度，然后这边找一下。 这个我以前弄过，叫做百度叫百度什么来着？
这边查一下，向百度提交网站，它专门有一个，这百度提交入口，然后哦不是这个，不是这个。 它有一个这个提交入口，看一下，这边儿，站长平台，对，百度站长平台，百度站站长平台，就这个，就这个。
然后你要把你的网站你要提交给这个百度，提交了之后，到时候然后别人在这个百度搜索引擎搜索的时候，才有可能搜索到你的这个网站啊
前提是你的网站优化要做好一些。 权重高一些，人家能够搜索到，所以这边的话你就是要提交一下，明白没有啊这就是关于这个外部优化。 OK，好，本篇的话也很简单？ 就是说了一下这个SEO，然后接下来回头的话，你看这道题，SEO，请简述一下SEO中的这个TDK，那是不是很简单了？
是不是就上面说的这个？ 是不是就这个？ ？ 当然你到时候面试的时候，你这边不用写那么多。
你把这 TDK 分别是什么？ 你把它写出来，大致写一下。 这就是这个关于这个 SEO 这部分，下来的话可以把那篇博客看一下啊本篇就先到这里，拜拜。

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

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.12__html css第三课《讲demo和测试题》/preCompiler/question.html`**

```markup
<!--
 * @author: DYZ
 * @Date: 2021-03-12 10:02:10
 * @LastEditors: DYZ
 * @LastEditTime: 2021-03-12 10:33:05
 * @FilePath: \today\question.html
 * @Description: 
-->

<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document</title>
</head>
<body>
  <script>
    // 预解析
    // 全局 GO
    // 变量声明提升
    // 函数声明整体提升
    
    // 函数
    // 1. 在函数执行前期，生成AO对象
    // 2. 变量声明和形参
    // 3. 形参实参相统一
    // 4. 函数声明整体提升
    

var name = 'duyi';
(function () {
    if (typeof name === 'undefined') {
      var name = 'web';
    } else {
      name = 'js'
    }
    console.log(name);
})();







var a = 1;
console.log(a);
function test(a) {
  console.log(a);
  var a = 123;
  console.log(a);
  function a() {}
  console.log(a);
  var b = function() {}
  console.log(b);
  function d() {}
}
var c = function (){
  console.log("I am at C function");
}
console.log(c);
test(2);

  </script>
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

- SEO.md
- SEO.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[W3C](/2026/12/05/duiyi/1662-interview-m01-003/) ｜ 下一篇：[iframe](/2026/12/05/duiyi/1664-interview-m01-005/) ➡️ ｜ 返回模块 ｜ 所属合集
