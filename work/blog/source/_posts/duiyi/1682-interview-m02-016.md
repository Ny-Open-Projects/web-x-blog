---
disableNunjucks: true
title: "CSS渲染性能优化"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS渲染性能优化
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 10 分钟 ｜ **篇目**：1682 / 2037

**导语**：真题——**如何优化 CSS 渲染性能**。先立意识（功能做完 ≠ 收工），再给八条琐碎但必背的优化点。

## 本篇路线

- 优化的意义与数据
- 选择器四条
- 书写与 lint
- import 与重排
- 答题模板

## 正文

### 一、意义（谷歌/亚马逊研究）

| 加载时间 | 体验 |
|---|---|
| 0.1~1s | 非常好 |
| 1~5s | 还能等 |
| 5~8s | 开始流失 |
| 8~10s | 大概率走人 |

优化越好，用户体验越好——**功能做完就该考虑优化**。

### 二、选择器四条

1. **ID 选择器最高效**（唯一，直达）——别叠加标签名（`p#id` 会先查所有 p 再过滤，两次查找）；
2. **避免深层嵌套**（div div div p 一层层找）；
3. **不用属性选择器**（匹配极慢）——`[id=xxx]` 不如 `#xxx`；
4. 浏览器**前缀置前、标准样式置后**（渐进增强）。

### 三、书写与 lint

- 值尽量缩写；避免耗性能属性（**filter**、expression 表达式）；选择器合并；背景图优化（**精灵图**）；
- **能用 CSS 就不用 JS**——圆角、移动效果 CSS 都能做；
- 遵守 **CSSLint 规则**（禁 @import、属性简写、0 不带单位）——价值有二：**团队协作风格统一** + 规则本身利于渲染性能。

### 四、import 与重排

- **不用 @import 引 CSS**——它**影响并行下载**：下载解析完才知道还有下一个要下；
- **避免过分重排**（重排 = 重新计算布局位置大小，耗时）：宽高/padding 是重排属性——能用就少用或替代，如**盒子间隔用 transform 代替 margin**；
- **依赖继承**：可继承的属性别重复写。

### 五、答题模板

ID 选择器高效 → 避免深嵌套/属性选择器 → 缩写/避免 filter → 能 CSS 不 JS → 遵守 lint（协作+性能）→ 弃 @import → 防重排（transform 代 margin）→ 依赖继承 + 文件压缩。

## 本篇要点

- 优化直接决定**用户体验**（秒级流失曲线）
- **ID 最快**；深嵌套/属性选择器是坑
- **能用 CSS 不用 JS**；CSSLint = 协作 + 性能双赢
- **@import 影响并行下载**——用 link
- 重排耗性能：**transform 代替 margin**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，本篇的话，下面分析关于这个 CSS 渲这个渲染性能的这个优化。 这里话也是有一道这个真题，总结一下如何提升或者优化 CSS 的这个渲染性能这个性能优化的话，其实是一个老生常谈这个老生常谈的这个话题了。 ，为什么这么说？ 因为比如说你在做这个项目的时候。
当你的这个项目的这个功能都已经全部做出来了，那接下来下一步就应该干嘛？ 下一步是不是就应该考虑优化这个性能了？ ？ 很多就是有很多，他不重视这个这一点儿，觉得我项目都做出来了，做完了，完事儿了，收工了呗？
其实不是。 一般来讲的话，你的这个项目，功能做完了，然后接下来下一步就要考虑，我这个项目还能不能进行优化？ 为什么要进行优化？ 因为你优化的越好。
那这个用户体验也就越好！ 你看这边，你看这边，网站优化的这个目的，或者目标，就是为了什么？ 减少网站的加载时间，提高响应速度！ 你看这边有一张图，一个这个三角形的图，这个是来自于这个谷歌和亚马逊的这个研究表明，这不是说随便画了一张图在这儿。
如果你的这个。 页面哈是在零点一到一秒之间，那接下来用户给用户的体验是非常好的。 那接下来如果超过了一秒钟，他也还能够等待； 如果超过五秒钟，超过五秒钟，五到八秒，其实用户就已经受不了。 除非他是必须要用你这个网站，必须用你这个网站，比如说要交费啊或者干什么的，必须用你这个网站。
然后如果是超过这个八到十秒的话，那很有可能这个用户就已经走掉了
完全就走掉了！ 说这个网站优化是否优化的很好，这个直接影响了什么？ 直接影响了你的用户体验，看到没有？ 直接用影响了你的这个用户体验！
当网站的优化，那是各个方面，就是性能优化这方面的这个知识，它是比较零散的，比较零散的。 比如CSS里面可以做一系列的优化，那就是后期比如JS。 ，JS写代码，那JS里面也有一系列的这个优化的手段那这边的话，因为是在讲这个CSS的这个面试题，那这边呢就先来看一下关于CSS里面能够做什么样的这个优化啊那接下来这边性能优化是来自方方面面的，这个我刚才已经说了，就这方面的这个知识它比较零散，比较琐碎。 那下面分析，首先第一个，使用这个ID选择器，非常的。
高效，为什么？ 因为 I 这个 ID 是唯一的，看到没有？ ID 是唯一的。
然后你不需要干嘛？
不需要既指定 I G D 这个 ID，又指定这个标签名，看到没有？ 比如你像这个样子，这样子其实就不怎么好。 你这样子直接指定一个 ID 就可以了。 为什么？
因为你指定个 ID， ID 是唯一的，它是不是直接就去查找这个对应 ID 的这个元素？ 你这边指定了这个，你先指定一个 p，它是先干？ 是不是先去查找所有的 p？
然后接下来再查找那个 p 里面 id 为这个的字，它相当于是不是它查找要查找两次？
所以你看这个的话效率要高一些那接下来第二个，避免深层次的这个漏的，也就是说你看这边 div 下面的 div 下面的 div 下面的 p ，然后这样我设置样式，那它在这里就会涉及到什么？ 是不是我一层的去查找？ ，那接下来你像这样直接像这样子写，就，反正就是尽量要避免，就是深层次的这个嵌套。
然后下一个，不要使用属性选择器，比如这个，这就是一个典型的属性选择器？
它的这个匹配速度是非常慢的，更不要这样子写 p，然后现在 i d 等于 i d 一，你本来 i d 就是什么？ 本来 i d 是不是就是唯一的？ 你是不是直接写 i d 就可以了？ 你这样子写，相当于又变成一个什么？
是变成一个属性选择器了？ 本来一个 i d 选择器就完事儿了，效率也非常高。 你强行要把它变成一个属性选择器了。 ，好，然后下一个，通常将浏览器前缀置于这个前面，这个的话就是做那个就是渐进增强的时候？
然后加这边将这个前这个浏览器前缀置于这个前面，标准样式置于这个后面，这些都是一些一些小技巧啊这里的话推荐参阅这个 CSS 这个优化方案，这里有个这个网址，可以把这个看一下。 打开就是这个 CSS 规范优化方案！ 你看它这里面就提供了很多，比如这个值，值尽量用这个缩写，看到没有？ 比如这边 padding ，上下是六 px ，左右是十二 px。
如果上下左右都一样，那我是不是直接写一个值就可以了？ 那接下来还有就是避免耗性能的属性，比如说像这个 filter ，或者这个表达式，expression ，这些都是比较消耗性能的。 ，然后接下来选择器合并，然后背景图优化，背景图优化那里面肯定有一个那个精灵图，精灵图其实也是就是性能优化的一个手段啊，还有一些其他的，可以看一下。 这边如果能用 CSS 可以做到，就不要使用 G 这个 JS，这个也是我给学生反复强调的。
如果你发现有个功能能够用 CSS 做到，那你就用 CSS ，不要用去用这个 JS。 现在 CSS 已经很强大了。 ，以前你比如说你要做一个这个圆角，你还得用什么？ 你还得用图片，得用图片。
那现在的话，通过 CSS 是不是就可以实现这个圆角？ 以前的话，我想做一个那种就是移动的这个效果，以前的话就得通过这个 JS，那现在这个 CSS 是不是也可以实现了？ ？ 所以能够用 CSS 做到，就不要用这个 JS 。
那接下来后面还有一些，自己看一下回到这边。 ，遵守 CSS lint 规则，什么叫做 lint ？ ，lint 的话是要就是一种就是，你书写 CSS 的这个编码规范，就他给你制定了一系列的这个规则。 ，除了 CSS lint，其实还有 JS lint，可能 JS lint 更有名一些。
知道的更多一些，但是 CSS 也有这个 lint，这个东西是什么？ 这个东西就是一系列的规则。 ，你看这边，比如说，import 禁止使用这个 import 。
然后接下来的话，这边哎，比如说这里，shorthand 简写样式属性啊
然后像这边，比如这个 zero 尤里茨零后面不要加单位，看到没有？
它就给你制定了这么一些规则。 回头你在写这个，你在写你的这个 CSS 的时候，你就要遵循这些规则，明白不？ 你要遵循这些规则。 ，你要是不遵循规则的话，它就会有一个这个有个那种警告在那儿。
那遵循这个规则的好处在于什么？ 那首先第一个就是协作，协作就是保证就是您就比如整个团队，比如你到时候开发一个大型项目的时候，肯定是一个团队开发。 那写的这个 CSS 就都是一样的？ 比如零都不加单位，然后这样的话都不用那个 import ，然后这样，比如说这个样式都会使用这个简写的样式。
就不会五花八门的，比如你的 CSS 是一种风格，我的 CSS 是一种风格，看到没有？ 第二个就是什么？ 第二个就是你遵守这种规则，这些规则的话肯定是，对于你的这个 CSS 的这个渲染性能是不是有帮助的？ 肯定是有帮助的。
比如说你看这边刚才就有那么一条，在这边，这里是选择器合并？ ，选择去合并，可以节省这个很多字节和宝贵的这个时间。 所以说你这边让你遵循这个 lint 的规则，其实就是有助于提升你的渲染性能？ ，好，说到这边 lint ，这边给了个链接，可以去看一看关于它这个 CSS 的 lint 有具体有些什么样的这个规则然后接下来第六个，不要使用这个 import ，这个在我另外一节课就是那个 import 指令里面，我讲过这个 import，它就是引入这个 CSS 的。
它和那个 link 一样，是引入 c 这个 CSS 样式的，但是呢不推荐使用。 为什么？ 你看这边，它会影响浏览器的并行下载。 ，如果听了那个 import 指令的，就听了那节课的，就是应该对这个很熟悉。
没有听的可以把那节课听一下。 所以这边不推荐使用这个 import 的。 为什么？ 因为它会影响这个并行下载。
我下载一个 CSS 文件解析之后，我才会知道，有另外一个 CSS。 需要下载，这个时候才会去下载啊然后接下来避免过分的这个重排。 什么叫重排？ 所谓重排就是浏览器需要重新计算这个布局的这个位置和大小，那这个是比较消耗时间的。
这个其实是属于这个浏览器里面的一部分知识，有重排和重绘。 那常见的这个重排元素，你看这边是不是列举出来了？ ？ 比如宽、高。
padding，这些，这些都是常见的这个重排元素。 当然，它只是说避免过分的使用，没有叫你不用。 你像这些属性，平时在写的时候，是不是还是挺常见的？ ，没有说不用。
但是你这边的话，你想一想，比如如果能够少写或者用其他属性来代替的，那你可以用这个其他属性来代替。 比如说这边举个例子，比如这边 margin，比如我想两个 div 之间稍微有一些这个就是隔开，那一般是不是会想到使用这个 margin？ 那现在有一种写法就是什么？ 不用 margin，为什么？
因为它是这个会引起这个重排。 那我可以通过什么？ 我可以通过这个 transform，transform 里面的这个 transform 来进行一个这个啊移动，从而实现这个两个盒子间隔。 看到没有？
好。
然后接下来第八个，依赖这个继承，某些属性可以继承，那么就没有必要再写一遍啊
这个也很好理解？ 。 所以你看，就是整个这个渲染性能优化这一块儿，它就是比较的琐碎，就是一些很琐碎的这个知识，包括后面我讲那个JS性能优化也是，都是非常琐碎零散的一些那接下来这边这个总结，总结的话你就自己总结一下，比如说这边使用ID选择器？ 避免深层次的选择器的嵌套，避免使用属性选择器。
你把刚才上面讲的，把它写出来。 那接下来把这个。 把这个是不是也可以把它加上？ 这下面还有，比如文件尽量去做这个压缩？
然后像规范的这个代码格式、这个命名规则要一致，那怎么一致？
我怎么做到代码格式和命名规则一致？ 是不是就是使用那个 CSS lint ？ ，好，这个就是关于 CSS 渲染性能优化。 OK，好，本篇就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

## 技术图示

![exam2.jpg](/images/duiyi/83d9bbed0b51.jpg.jpg)

*exam2.jpg*

![exam3.jpg](/images/duiyi/2ce2b41d8076.jpg.jpg)

*exam3.jpg*

![mouse.jpg](/images/duiyi/071096b3d0af.jpg.jpg)

*mouse.jpg*

## 相关资料

- CSS渲染性能优化.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[渐进式渲染](/2026/12/05/duiyi/1681-interview-m02-015/) ｜ 下一篇：[堆叠上下文](/2026/12/05/duiyi/1683-interview-m02-017/) ➡️ ｜ 返回模块 ｜ 所属合集
