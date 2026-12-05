---
disableNunjucks: true
title: "浏览器的组成部分"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# 浏览器的组成部分
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 15 分钟 ｜ **篇目**：1726 / 2037

**导语**：浏览器面试题——**七大组成部分**：用户界面/浏览器引擎/渲染引擎/网络/JS 解释器/UI 后端/数据存储。不影响写代码，但答出来加分。

## 本篇路线

- 浏览器是干嘛的
- 七大组件总览
- 渲染引擎与关键渲染路径
- JS 解释器各家引擎
- UI 后端与数据存储

## 正文

### 一、浏览器是干嘛的

显示**从服务器检索到的 Web 资源**——不只是网页，PDF/图片/音视频都是 Web 资源。内部由一组结构良好的组件协作完成显示。

### 二、七大组件总览

1. **用户界面**：地址栏/前进后退/书签/菜单等窗口部件；
2. **浏览器引擎**：UI 与渲染引擎之间的**桥梁**——接收 UI 输入，操作渲染引擎显示资源；
3. **渲染引擎**：解析 HTML/CSS 并渲染（各家不同：Firefox=Gecko、Safari=WebKit、Chrome/Opera15+=Blink、IE=Trident）；
4. **网络**：处理各种网络通信（页面显示后仍有 ajax 与服务器通信）；
5. **JS 解释器**：执行 JS 脚本（执行时**会阻塞 DOM 树构建**——旧知识）；
6. **UI 后端**：绘制基础部件（下拉框/文本框/按钮）；
7. **数据存储（持久层）**：cookie/localStorage/IndexedDB 等。

### 三、渲染引擎与关键渲染路径

渲染流程（关键渲染路径，第一节知识的复习）：

> 字节数据 → 字符串 → **标记化**（把标签逐个提出）→ **DOM 节点 → DOM 树**；
> CSS 同理 → **CSSOM 样式规则树**；
> 两树**合并 → 渲染树** → **布局**（确定每盒的盒模型）→ **重绘（确定像素）→ 绘制** → 显示。

### 四、JS 解释器各家引擎

Chrome=**V8**（Node.js 就建在 V8 上，最值得研究）、Mozilla=**SpiderMonkey**（蜘蛛猴）、Edge=Chakra、Safari=JavaScriptCore（Nitro/WebKit 系）——每个浏览器必有 JS 解释器，只是实现不同。

### 五、UI 后端与数据存储

- **UI 后端**：中间商角色——向下调**操作系统接口**绘制单选框/下拉列表等部件，向上封装给用户界面。**你页面里的 checkbox 是操作系统画的，不是浏览器画的**；
- **数据存储**：持久层，cookie/localStorage/IndexedDB——下一课讲离线存储。

面试话术：这问题不影响写代码，但答出来显得爱钻研；答不出也不代表编程能力差。**通读一遍记住七个名字即可**。

## 本篇要点

- 七大件：**UI / 浏览器引擎（桥梁）/ 渲染引擎 / 网络 / JS 解释器 / UI 后端 / 数据存储**
- 渲染路径：**DOM 树 + CSSOM 树 → 渲染树 → 布局 → 重绘 → 绘制**
- 渲染引擎：Gecko/WebKit/Blink/Trident；JS 引擎：**V8**/SpiderMonkey/Chakra
- **UI 部件是操作系统提供的**（UI 后端做中间商）
- JS 执行会**阻塞 DOM 构建**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， 好，本篇的话，来聊一聊关于浏览器的这个组成部分。 ，本篇的话非常轻松，也非常简短。 简单来聊一下浏览器，它是由哪些部分组成的？ 那我这边呢也是写了一个文档，这边来看一下。
## 首先第一个，什么是浏览器？
那关于什么是浏览器这个的话就不需要多说了？ 这个基本上每天都在用的，就算你之前不怎么用你。 进入前端之后，你是不是也得用？ 那这个浏览器的话，它主要是干嘛的？
主要就是用来显示从服务器检索的就Web资源。 当然，这里所说的Web资源，它不是说就只是网页。 网页是Web资源的一种，它还可以是什么？ 还可以是比如说PDF文档、图片、音频、视频这些的话，都是Web资源。
那这些资源的话，都可以通过浏览器。 来进行一个显示，好，然后浏览器的话，包含结构良好的组件，就是浏览器的内部，它是由就是一个的组件组成的。 这些组件执行一系列的任务，来确保的这个浏览器能够显示 Web 资源。 那这些组件究竟有哪些组件？
那这边来看一下，这里的话就有一个关于浏览器组件的一个这个图。 ，或者叫做架构图，它整体上来讲的话，就是由这么六个部分组成。
## 首先，这个 data persistence，这个是做数据持久化的，就是呃什么？
就是数据存储的。 我这边写的 data storage，一个意思，做数据存储然后接下来这边的话，user interface，这个的话就是用户界面然后接下来 browser engine，浏览器引擎，render engine。 的渲染引擎，然后 little working，这是网络，处理网络请求的。
然后接下来这边 JavaScript interpreter，这个是 JS 解释器，主要是用于解释这个 JS 代码
然后最后一个是这个 UI backend，就是用户界面的这个后端啊你看一共的话就是这么六个部分，看到没有？
但是它不止，不止，它主要的组件有这么哦七个？ 七个。 ，主要的组件有这么七个部分，但不是说一个浏览器就这么七个部分，不是，它还有一些其他的，其他的话那就是不同的浏览器它可能就不一样，但是基本上就是所有的浏览器，这七个部分是肯定有的，明白吧？ ，好，那接下来的话，就每一个部分，来进行一个简单的来看一下。
那首先第一个，第一个是什么？ 第一个是这个用户界面，user interface？ 它用于干嘛？ 它用于呈现浏览器窗口的部件。
什么浏览器窗口部件？ 你看我这边有张图，看到没有？ ，这个图里面，比如这个是的一个浏览器，谷歌浏览器，那里面就有什么东西？ 里面就有地址栏，然后接下来前进后退按钮，然后书签、顶部菜单之类的，就像这儿看到没有？
这边比如这个，然后还有就是刷新，然后前进后退。 ，书签，这些部件，这个的话就是属于这个用户界面，就是 user interface 组件来负责的。 ，好，下一个，下一个的话是浏览器引擎，浏览器引擎 browser engine 它是什么？ 它是的 UI 和渲染引擎之间的桥梁。
来，下面分析这里，你看的这个 browser engine 是不是在这儿？ 它的上面是什么？ 它的上面是不是 user interface ？ 就是什么？
就是这个是不是用户界面然后接下来它的下面是什么？ 它的下面是不是这个 rendering engine 渲染引擎？ 那它的话就是在这两者之间做一个什么作用？ 起一个桥梁作用。
用户的话是在什么？ 是在用户界面是不是输入信息？ 输入了信息之后，然后接下来的话，它就会把这个信息，这边这个 browser engine 就会把这个信息传递给 rendering engine，就传这个传递给渲染引擎。 看到没有？
这就是浏览器引擎接收来自 UI 的输入，UI 就是指的是那个用户界面。
然后通过操作什么？
操作渲染引擎，将网页或者其他资源显示在浏览器中。 ，这是浏览器引擎。 但这边的话，只是做了一句话的一个概括，它里面做的事情肯定是相当的多的。 它究竟是怎么操作的？
怎么和 UI 层进行交流的？
然后接下来又怎么和这个渲染引擎？
这个这一层进行交流的，它肯定是做了很多工作的？ 但这里的话，只需要了解，就是这个浏览器引擎它主要的工作是什么就可以了啊下一个，下一个的话就是渲染引擎。 渲染引擎干嘛？ 渲染引擎负责在浏览器窗口上显示请求的这个内容。
这里其实应该是负责渲染内容，渲染内容，就是用户比如请求一个HTML页面。 ，然后由什么？ 由这个渲染引擎由它来解析 HTML 和 CSS，这个在的第一节其实就已经说过了？ 整个这个渲染引擎它的一个渲染流程，当一会儿的话再把它过一遍，再把它过一遍就当做一个复习然后现代的这个网络浏览器常见的渲染引擎，这边你大致看一下，比如这边 Firefox，Firefox 的话它的渲染引擎是这个。
Curl, Curl，然后接下来这个 Safari, Safari 的话是这个 WebKit，然后谷歌和这个 Opera, Opera 是十五版本之后，用的是这个 Blink，然后这个 IE, IE 的话用的是这个 Trident，就不同的这个浏览器，它的这个渲染引擎它是不一样的。 但是即使它的这个渲染引擎不一样，就是整体来讲的话，你每一个浏览器肯定是有这个渲染引擎的。 这一点是可以保证的，你一定会有这个东西！ 不是说你是一个其他的浏览器，你压根就没有这个东西，那不可能的！
这几个部件，任何浏览器都有，明白没有？ ，好，来下面分析这个关于这个渲染引擎做什么事情。 那渲染引擎的话，这边，下面分析。 浏览器在从网络接收到数据后，需要经过一系列称为关键渲染路径的过程和技术。
这包括什么？ 包括就是。 ，绘制DOM树，绘制这个样式规则树，然后接下来两者结合起来形成渲染树，形成渲染树之后，然后接下来再布局，布局完了之后再进行绘制。 这个是不是就是第一节讲的内容？
## 第一节讲那个呃渲染流程的时候，是不是就是讲的这一系列？
那这边简单来过一下这边首先从数据造这个DOM，这儿文字你都不用看，你直接看这个图，直接看这个图。
## 首先的话是什么？
## 首先是不是这个字节数据？
这种二进制的字节数据，然后转成什么？ 转成一个是不是很长的字符串？ 转成一个很长的字符串之后，然后接下来再进行标记化。 标记化的话，就把这个每一个标签看到没有？
比如这个 start tag HTML，然后接着这边 head，把每一个标签把它提出来，提出来之后形成什么？ 形成多姆节点？ 形成一个的 DOM 节点，那最后构建什么？
## 最后构建这个 DOM 树，整个这个构建 DOM 的流程是不是这样子的？
然后接下来下面的话是这个 CSS 数据到 CSSOM ，那基本上也是差不多的
最终构建出来的话也是一棵树，也是一棵树。 但这个的话不称之为 DOM 树，称之为是 CSSOM 树，就是样式规则树，它仍然是还是有节点。 因为你样式是建立在某一个节点上面的？ 那这边，就是比如这个样式，它是属于这个节点的。
然后像这个节点，它有这个样式，也是有这个相互的这个依赖关系，就是这个树树里面有这个关系？
有这个上下就是父子关系。
然后两棵树形成了之后，然后干？
两棵树形成了之后，这边 DOM 树和这个 CSSOM 树形成之后。
然后接下来进行一个合并，变成什么？
这变成这个 render tree，什么？ 是渲染树？ 形成一个渲染树，然后渲染树出来了之后，然后干嘛？
然后接下来的话进行一个布局，就是确定你每一个节点，就每一个盒子它的一个盒模型，看到没有？
就比如每一个盒子，比如这个 body body 的话，它的一个这个盒模型，它的内容宽高。 它的 margin 把这些确定好，确定好之后，然后接下来最后一步干嘛？
## 最后一步进行一个是不是绘制？
一个像素点一个像素点的进行绘制。 这边其实布局完了，第一节讲了布局完了，其实还有一个什么？ 是不是就是重绘？ 确定每一个像素点它的一个信息，确定完了之后，然后接下来才是绘制。
绘制的话就是一帧的把它画出来整体的流程图就是什么？ 整体的流程图就是这个样子的。 下面分析，这边，这边是 HTML，HTML 然接过解析，解析然后最后的话形成什么？ 形成这个 DOM 树。
同时，这个 CSS 样式通过解析形成什么？ 形成这个 CSSOM 样式规则树。
然后两者进行一个 attachment，就是合并，合并变成什么？
合并然后就要变成是不是 render tree？ rendered完了之后，然后干？
然后是不是进行一个布局（layout）布局？
布局完了之后，然后就然后接下来这边这个 painting 是不是进行绘制？ 绘制完了之后，最后就是 display 显示，这就是渲染引擎整个渲染引擎做的这个工作，相当于把这个第一节的内容又复习了一遍然后下一个是这个网络。 那网络的话，它主要就是干嘛的？ 它主要就是处理各种网络通信的。
知道这个浏览器它是要发送请求？ 发送请求，然后拿数据回来，拿内容回来。 那哪怕你的页面已经就是显示了，那我背后是不是还是可以发送数据？ 比如说什么？
比如说阿贾克斯请求？ 我页面已经呈现了，呈现了，然后既然我把一个东西添加到购物车里面，我点一下加号，它就添加到购物车里面了。 那它背后它要干嘛？ 它是不是要和服务器进行通信？
所以这边的话就涉及到了网络模块。 ，好，然后接下来下一个，下一个的话是这个 JavaScript interpreter，这个是什么？ 这个是 JS 解释器，这个模块。 那这个模块顾名思义就是拿来干嘛的？
拿来干嘛的？ 是不是用来执行 JS 脚本的？ 你要注意，就是这个 JS 解释器在执行这个脚本的时候，它会干嘛？ 它会让 DOM 树的构建停止。
这个在前面是不是已经说过了？ ？ 这里就不多说了。
然后不同的这个浏览器，它的 JS 引擎是不一样的
比如说的这个谷歌，谷歌的话它就是 V 八 V 八引擎，非常出名。 的 Node JS 就是建立在这个 V 八之上的。
然后 Mozilla Mozilla 的话是这个 Spider Monkey ，蜘蛛猴子
以前的话是那个松鼠鱼，这个这一次的话叫做这个蜘蛛猴子，喜欢把。 两个动物拼拼接在一起然后加这个 edge edge 的话是这个，这应该怎么念？ Chakra 好像是 Chakra？ ，然后加 Safari Safari 的话用的是这个 literal literal webkit ，用的是这个。
就不同的这个不同的这个浏览器，它的这个 JS 解释器是不一样的。 当然平时的话只需要研究什么就可以了，是 V 八就可以了，对，因为 V 八最出名，V 八最出名这是关于 JS 解释器部分然后接下下一个，下一个的话就是用户界面后端。 那这个是什么？ 下面分析这个图，来看上面这个图，你看它是不是处于在这个位置？
然后接下来它是直接干？
它是不是直接和 user interface 打交道？ 你看这边有个箭头直接指过来，它直接和 user interface 打交道。 那这个是什么意思呢这个 user，这个 user，这个 UI backend 用户界面后端，它是用于绘制基本窗口小部件，比如说下拉列表、文本框、按钮，就比如说的一个网页，网页里面是不是会有这个单选框？ 多选框，然后下拉列表这些，会有这些部件这些部件的话，实际上是谁给你提供的？
实际上是操作系统给你提供的。 ，你注意，就是你的网页，比如你的页面打开，比如你输入一个这个 radio，输入一个单选框，然后你的那个网页里面是不是就有个单选框？ 你输入一个 check box， input check box，是不是就有个多选框？ 你以为是浏览器给你绘制出来的，不是，是操作系统给你提供的，明白不？
操作系统给你提供的。 说这一层，就这个用户界面后端这一层。 它就干嘛？ 它其实也是起到一个中间商的作用。
它去就向下，它去调用什么？ 调用操作系统的这些接口来绘制这些，绘制这些小部件，什么下拉列表、文本框、按钮。
然后接下来操作系统是不是会给你提供一个接口？
然后接下来它把这个接口给谁？
就向上公开，向上公开，然后提供给谁？ 是不是提供给这个 user interface？ ，所以说这里你要知道，它的话去干？ 它会去访问操作系统，操作系统提供了一些接口，一些绘制单选框、绘制多选框，绘制各种各样下拉列表啊这些小部件，操作系统提供了这个接口的，提供了某某些方法，然后它的话就是去访问这些接口，然后加再进行封装，封装完了之后，然后提供给 user interface，明白没有？
这个的话就是用户界面后端最后一个，最后一个的话就是数据存储，这是一个持久层，就是浏览器里面可以存储一些数据，比如什么？ 比如说 cookie ，local storage ，indexed DB 啊这些，这个是不是也说过的？ ？ ，不是，这个还没说过，这个是下一篇，就是后续下一堂课，下下一堂课要说的，这个就是离线存储，就是 local storage ，indexed DB 啊这些，这些都是离线存储的知识。
在下一堂课来讨论关于这个浏览器如何进行一个离线存储，？ ，所以说本篇的话，其实内容不多？ 就简单的看了一下浏览器的组成部分。 说就是因为有些公司，那可能他会问到你有没有了解过浏览器由哪些部分组成？
你说这个东西它影不影响你写代码？ 其实也不影响你写代码？ 但有些公司他就喜欢问这么一嘴，那你答出来了总比你没答出来要好。 其实这个问题你答没答出来，对方其实心里也是有数的。
你就算没答出来，也不说明你什么编程能力就不行，这个和这个编程能力没有什么太大的关系？ ，他就随口那么一问。 但你如果答出来了，他是不是觉得这个人还不错？ ，平时还是挺喜欢钻研的，挺爱阅读的？
所以，这边，开一节课单独来聊一聊啊最后这里就是一个总结。 浏览器由以下几个部分组成啊：用户界面、浏览器引擎、渲染引擎、网络，然后用户界面后端？
然后解释器，然后数据存储
OK，就这么七个部分。 下来的话，可以把这篇文章自己再看一下。 这个文章就读一遍就可以了，就通读一遍就可以了，没必要就是就是在那儿就是咬文嚼字的，就每一个字我要弄清楚它是什么意思，这个没必要。 就通读一下，就OK了。
大致知道有这么几个部分组成就行了，本篇的话就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-browser-master/frontend-interview-browser-master/07. File API/File API课堂代码/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
    <style>
        .uploadImg{
            width: 150px;
            height: 150px;
            border: 1px dashed skyblue;
            border-radius: 30px;
            position: relative;
            cursor: pointer;
        }
        .cross{
            width: 30px;
            height: 30px;
            position: absolute;
            left: calc(50% - 15px);
            top: calc(50% - 15px);
        }
        .cross::before{
            content: "";
            width: 30px;
            height: 2px;
            background-color: skyblue;
            position: absolute;
            top: calc(50% - 1px);
        }
        .cross::after{
            content: "";
            width: 30px;
            height: 2px;
            background-color: skyblue;
            position: absolute;
            left: calc(50% - 15px);
            top: calc(50% - 1px);
            transform: rotate(90deg);
        }
        input[type="file"]{
            display: none;
        }
    </style>
</head>

<body>
    <label>
        <input type="file" name="" id="file">
        <div class="uploadImg">
            <div class="cross"></div>
        </div>
    </label>
    <script>
        var file = document.querySelector("#file");
        var div = document.querySelector(".uploadImg");
        var cross = document.querySelector(".cross");
        file.onchange = function(event){
            var fileHandle = event.target.files[0];
            var reader = new FileReader();
            reader.readAsDataURL(fileHandle);
            reader.onload = function(event){
                div.style.background = `url(${event.target.result}) center/cover no-repeat`;
                cross.style.opacity = 0;
            }
        }
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/01. 浏览器的渲染流程/课堂代码/动画.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>

    <style>
      .ball {
        width: 100px;
        height: 100px;
        background: #f40;
        border-radius: 50%;
        margin: 30px;
      }
      .ball1 {
        animation: move1 1s alternate infinite ease-in-out;
      }
      .ball2 {
        position: fixed;
        left: 0;
        animation: move2 1s alternate infinite ease-in-out;
      }
      @keyframes move1 {
        to {
          transform: translate(100px);
        }
      }
      @keyframes move2 {
        to {
          left: 100px;
        }
      }
    </style>
  </head>
  <body>
    <button id="btn">死循环</button>
    <div class="ball ball1"></div>
    <div class="ball ball2"></div>
    <script>
      function delay(duration) {
        var start = Date.now();
        while (Date.now() - start < duration) {}
      }
      btn.onclick = function () {
        delay(5000);
      };
    </script>
  </body>
</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/17. Websocket实现跨标签页通信/课堂代码/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>页面一</title>
</head>
<body>
    <input type="text" name="" id="msg">
    <button id="send">发送信息</button>
    <script>
        // 建立 websocket 连接
        var ws = new WebSocket("ws://localhost:3000");
        var send = document.querySelector("#send");
        var msg = document.querySelector("#msg");
        send.onclick = function(){
            if(msg.value.trim() !== ""){
                ws.send(msg.value.trim());
            }
        }
        // 关闭窗口或者窗口刷新的时候
        // 要关闭当前的 websocket 连接
        window.onbeforeunload = function(){
            ws.close();
        }
    </script>
</body>
</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/16. postMessage实现跨标签页通信/课堂代码/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>页面一</title>
</head>

<body>
    <button id="popBtn">弹出新窗口</button>
    <input type="text" id="content">
    <button id="btn">发送数据</button>
    <script>
        const popBtn = document.querySelector("#popBtn");
        const content = document.querySelector("#content");
        const btn = document.querySelector("#btn");

        let opener = null; // 用于保存 window.open 打开的窗口的引用
        popBtn.onclick = function(){
            opener = window.open("index2.html", "123123", "height=400,width=400,top=20,resizeable=yes");
        }
        btn.onclick = function(){
            let data = {
                value : content.value
            }
            // data 代表的是要发送的数据，第二个参数是 origin，使用 * 代表所有域
            opener.postMessage(data, "*")
        }
    </script>
</body>

</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.16__js第一课《只用js在浏览器中完成三角形》/day-5/index.html`**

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
  <!-- js 第一堂 -->
  <script>
      // 原始值，与引用值。

      // 引用值的特点： 大小可变，引用的地址。
      // 原始值： 大小不变

      // 引用值：对象（{}, [],)
      // 原始值：1, '123', null, undefined, true,
      // 栈内存操作。
      var a = '123';  // 0x00001  '123'
      a = 1;  // 0x00002 1

      var b = {};  // 0x00003 {}
      //     b.name = '小丁'// 0x0004 name: '小丁'

      // js: 万物皆对象
      // null, undefined。

      // undefined 对应是原始值的空
      // null      对应的是引用值的空
     
      // console.log(typeof null); // object
      
      // 3600 除以 3600 得到的商 是小时 
      // 秒，不够一小时的秒， 秒 / 3600 = 整数（小时） 。。。。余数（不够一小时的秒）
      // 取余运算。timer 对 3600 取余
      var timer = 3932;   // 这个代表秒数
      var hour = parseInt(timer/3600);    // 根据上面的timer  求出 小时
      // 4/5=0....4  4%5
      // 不够一小时的秒，看看够多少分钟
      // 332
      var minute = parseInt((timer % 3600) / 60);   // 根据上面的timer  求出 分钟
      // 不够一小时，并且不够一分钟，
      var second = timer%60; // 根据上面的timer 求出 秒
      console.log(hour + "小时" + minute + "分" + second + "秒"); // 这里输出（1小时5分32秒

  </script>
</body>
</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.16__js第一课《只用js在浏览器中完成三角形》/day-5/demo2.html`**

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
  <script>
    for(var i=0; i<10; i++) {
      console.log(i*100+10000);
    }
  </script>
</body>
</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.16__js第一课《只用js在浏览器中完成三角形》/day-5/demo1.html`**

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
      width: 500px;
      /* border: 2px solid #fac; */
    }
    body > div {
      float: left;
    }
  </style>
</head>
<body>
  <script>
    // 利用js实现在页面中插入5个 100*100 红色的div

      
    for(var i=0;i<5; i++) {
      var div = document.createElement('div');
    // 2. 添加样式
      div.style.color="#fff";
      div.style.width = '100px';
      div.style.height = '100px';
      div.style.backgroundColor = 'red';
      div.style.marginBottom = '10px';
    // 新的：给元素添加内容
      div.innerHTML = '123';
    // 3.添加到body中
      document.body.appendChild(div);
    }
    // 1. 创建元素
    // var div = document.createElement('div');
    // // 2. 添加样式
    //   div.style.color="#fff";
    //   div.style.width = '100px';
    //   div.style.height = '100px';
    //   div.style.backgroundColor = 'red';
    //   div.style.marginBottom = '10px';
    // // 新的：给元素添加内容
    //   div.innerHTML = '123';
    // // 3.添加到body中
    //   document.body.appendChild(div);

      function create(val) {
        var div = document.createElement('div');
      // 2. 添加样式
        div.style.width = '100px';
        div.style.height = '100px';
        div.style.backgroundColor = 'red';
        div.style.marginBottom = '10px';
        div.innerHTML = val;
      // 3.添加到body中
        document.body.appendChild(div);
      }
      
  </script>
</body>
</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.16__js第一课《只用js在浏览器中完成三角形》/day-5/demo.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document</title>
  <style>
    p {
      width: 0px;
      height: 0px;
      /* border: 100px solid #fac; */
      /* border是复合属性 */
      /* border-top, border-left, border-bottom border-right */
      border-top: 100px solid transparent;
      border-left: 100px solid transparent;
      border-bottom: 100px solid #acf;
      border-right: 100px solid transparent;
    }
    .item {

    }

    #app {

    }
    /* 选择页面中 div 元素， 给他添加下面的这些属性 */

    /* 基础前端，如何利用一个元素画一个三角形 */
  </style>
</head>
<body>
  <!-- 画三角形 -->
  <!-- <div></div> -->

  <script>
    // 利用js选择页面中的元素，给他们添加样式。
    // DOM document OBject Model 文本对象模型
    // html中的元素到js中，变成 DOM对象

    // 利用js操作html元素，

    // tagName 标签名字，根据标签名获取元素，返回结果有一个，有多个 采取类数组（类似数组的数据结构）的方式进行存储。
    // var divs = document.getElementsByTagName('div');
    // var div = divs[0];
    //1. 把页面中的第一个div元素取出来了
     
    // 1. 创建一个div元素
    // 根据标签名创建元素
    var div = document.createElement('div');
    // 2.给div设置样式。

    // div.style.width = '100px';
    // div.style.height = '100px';
    // div.style.backgroundColor="#fac";
      div.style.width = '0px';
      div.style.height = '0px';
      div.style.borderTop = '100px solid transparent'; //border-top  borderTop
      div.style.borderLeft = '100px solid transparent';
      div.style.borderBottom = '100px solid #acf';
      div.style.borderRight = '100px solid transparent';
    // background-color 变成 backgroundColor 小驼峰

    // 3.把这个div元素放到页面中, 把div放到页面当中
    document.body.appendChild(div);
    // console.log(document.getElementsByTagName('body')[0]);
    // 


    // 队伍，12345

    // var arr = [1,2,3]
    // var a = arr[0]
    // document.getElementById();
    // document.getElementsByClassName();
    // console.log(divs);

    

    // var obj = {
    //   imgURL: 'xxx.jpg',
    //   price: '123',
    //   title: '睡衣',
    //   desc: '冬冷夏热的睡衣',
    //   addr: '有医保的线上'
    // }
    // obj.imgURL;
    // obj.price;
    // obj.desc;
    // obj.addr;

  </script>
</body>
</html>
```

## 相关资料

- 浏览器的渲染流程.md
- 浏览器的组成部分.md
- 浏览器离线存储概述.md
- 浏览器缓存.md
- 笔记.md
- 浏览器的组成部分.md
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%9A%84%E7%BC%93%E5%AD%98_%E6%B5%8F%E8%A7%88%E5%99%A8%E7%BC%93%E5%AD%98Demo_.vscode_settings~d73a1d61.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%9A%84%E7%BC%93%E5%AD%98_%E6%B5%8F%E8%A7%88%E5%99%A8%E7%BC%93%E5%AD%98Demo_.vscode_settings~d73a1d61.json)
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[资源提示关键词](/2026/12/05/duiyi/1725-interview-m05-002/) ｜ 下一篇：[浏览器离线存储概述](/2026/12/05/duiyi/1727-interview-m05-004/) ➡️ ｜ 返回模块 ｜ 所属合集
