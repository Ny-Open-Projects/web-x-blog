---
disableNunjucks: true
title: "DOM 事件的传播机制"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# DOM 事件的传播机制
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 17 分钟 ｜ **篇目**：1695 / 2037

**导语**：面试题——**事件委托与冒泡原理**：IE 冒泡流 vs 网景捕获流、**DOM 标准三阶段**、addEventListener 第三参、事件委托两大优点。

## 本篇路线

- 事件的起源与事件流之问
- 冒泡流与捕获流
- DOM 标准三阶段
- addEventListener 与捕获
- 事件委托两大优点

## 正文

### 一、事件的起源与事件流之问

事件最早出现在 IE3/网景2——**分担服务器运算负担**（拨号年代全在服务器算，效率极低；JS 让简单交互/计算在客户端完成）。

第四代浏览器遇到有趣问题：**页面哪一部分"拥有"某个事件？** 同心圆点圆心——外圈难道没被点到？墙上挂画点画中人——也算点了画、点了墙？两家看法一致（都算），**实现却相反**。

### 二、冒泡流与捕获流

- **IE 冒泡流**：从**最具体元素**向上传播到最不具体——点 div：**div → body → html → document（现代浏览器到 window）**；
- **网景捕获流**：相反，从**最不具体**到**最具体**。

实验：div/body/html/document/window 全绑 click → 点 div 依次全触发（冒泡顺序）；addEventListener 第三参传 **true** 以捕获方式绑定 → 顺序完全倒过来（window → … → div）。

### 三、DOM 标准三阶段

DOM 标准采取**捕获+冒泡全都要**：

```
捕获阶段：document → html → body → div   （不触发事件！）
处于目标阶段：div 上事件发生并处理——这一算到冒泡阶段的一部分
冒泡阶段：div → body → html → document   （事件在这里逐层触发）
```

> **整个捕获阶段不触发事件**；目标元素上的处理被计入冒泡阶段——所以事件不会"触发两次"。

### 四、addEventListener 与捕获

`addEventListener("click", fn, true/false)`：第三参 true=捕获阶段监听、false（默认）=冒泡阶段监听——这是现代浏览器里干预事件流的唯一入口。

### 五、事件委托两大优点

需求：ul 下 10 个 li 点击都输出 Hello World。

**笨办法**：getElementsByTagName 拿全部 li 循环**逐个绑定**——绑 10 次；元素多了绑一百次，**事件越多页面效率越低**；且**后新增的 li 没有事件**。

**事件委托**：事件绑在**父元素 ul** 上——点 li 冒泡到 ul 触发处理函数：

```javascript
ul.onclick = function (e) {
  if (e.target.tagName === "LI") {        // e.target = 实际点击的元素
    console.log("Hello World");
  }
};
```

- **e.target** 拿到真实点击的元素，tagName 过滤掉点在 ul 空白处的情况；
- **优点一：只绑一次，事件少效率高**；
- **优点二：后新增的 li 也有事件**（绑定在 ul 上，冒泡照样到达）。

答题：事件委托（事件代理）**利用事件冒泡**；冒泡=事件从最具体元素向上传播到最不具体节点。

## 本篇要点

- **IE 冒泡（具体→不具体）vs 网景捕获（反）**；现代浏览器冒泡可到 window
- **DOM 三阶段：捕获（不触发）→ 目标（计入冒泡）→ 冒泡（触发）**
- **addEventListener 第三参 true = 捕获**
- 事件委托：**绑父元素 + e.target 判断来源**
- 两优点：**少绑定高效率 / 新增元素自带事件**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇的话，下面分析就是 DOM 里面，关于这个事件的一个传播机制这里的话有道面试题，面试题是谈一谈事件委托以及这个冒泡的原理。 那这里就是典型的考察的是这个事件里面的这个知识。 ，无论是这个事件委托还是这个冒泡，它其实用到的都是什么？ 是不是都是冒泡？
你后面的这个事件，这里这个事件委托，其实它的原理也是什么？ 是不是也是冒泡？ ，所以这里的话就考察一个这个冒泡一点来看。 ，首先第一个，第一个，第一个的话，这里是事件与事件流。
这里简单介绍了一下，就是这个事件，什么叫做事件？ 但事件的话，其实都用过的？ 我这边的话就不做过多的这个介绍，简单过一下。 ，事件最早是在IE三。
和这个网景浏览器，就是第二代网景浏览器就已经出现了。 为什么会出现事件？ 它其实主要是用来分担服务器运算负担的。 什么意思？
就在最最早期的时候，所有的处理都是在服务器进行处理，所有的处理。 那这个时候你的这个服务器，它的压力就会非常的大。 所以这个时候的话，这个 JavaScript 里面的这个事件。 它就可以分担一部分服务器的这个服务器的这个运算的这个负担，就有一些简单的运算，你就直接在客户端你计算了就完事儿了，你没必要又通过这个通信，来到我的这个服务器，然后这样在服务器再进行这个运算，然后这样我再把这个结果给你返还回来，这个没必要，所以说你看这里，在早期拨号上网的年代，所有的功能，如果放在这个服务器进行处理。
效率这个效率是非常低的，JavaScript 最初被设计出来的时候就是解决这些问题，其实就是起一个什么？ 就用户可以和这个页面进行一个这个交互，一个简单的这个交互，比如我点击之后可以有个弹窗啊之类的，然后在客户端进行一些简单的计算啊之类的，主要是做这个事情的然后事件我就不写了，事件的话都知道，比如最简单的一个点击事件。 一个 button，然后给它绑一个点击事件。 那这样事件里面，比如我搞一个弹窗或者干嘛啊然后接下来这边的话，说一下关于这个事件流，这个是个重点。
事件流，好，下面分析。 当浏览器发展到第四代时，就是 IE 四啊和这个网景四的时候，浏览器开发团队遇到一个很有意思的问题，就什么？ 页面的哪一部分会拥有某个特定的事件？ ，这边举个例子，比如说你想象在一张纸上，你画一个同心圆，然后把手指放在圆心，那你指向的不是一个圆，而是纸上的所有圆，什么意思？
比如你看我这边是有一个同心圆，同心圆，然后既然我这边我点击它，点击它，我能说我就只点击了这个圆吗？ 不？ 外面的这个圆是不是也是被点击了？ 在外面的这个圆是不是也是被点击了？
那就在最外层的这个圆。 是不是也是被点击了？ 这其实就是的事件六，就好比比如说你墙上，然后接下来挂了一幅画，画里面有个人啊人，然后接下来手上拿了一个东西，随便拿个什么东西吧，然后叫你去点击这个人手上拿的东西。 你可以说我只点击了就是这个画里面的这个人拿的这个东西，但是你也可以看作是什么？
说你点击了这幅画，你又可以看作你是点击了什么是整面墙？ ？ 好好在就是两家公司，他们在这个看法上面是一致的。 就都认为，比如说我这边我点击的话，比如我点击这个圆心，那接下来整个这个同心圆都是会被点击的，就是点击事件都会被触发。
但是，他们的实现，就是两个开发团队他们的这个实现是刚好相反的。 IE使用的是什么？ IE使用的是冒泡流。
然后这个网警团队使用的是什么？
使用的是捕获流，刚好是反的。 那么这边下面分析，最早的这个IE这个冒泡，冒泡是什么意思？ 很简单，冒泡的话是由最具体的这个元素开始，一直往上传播，传播到什么？ 传播到较为不具体的这个节点。
我这边的话，我举了个例子，下面分析，这个很简单的一个这个HTML结构，看到没有？ ，这边的话就是一个这个 DIV，那假设我给这个 DIV 绑定一个点击事件，我给它绑定了一个点击事件之后，那接下来用户点击这个 DIV，点击这个 DIV，我能说他只点击了 DIV 吗？ 是不是他也点击了这个锚点，间接也点击了什么？ 是不是 HTML？
在间接的点击了什么？ 是不是整个文档？ ，所以说这边如果单击页面中的 DIV 元素。 那么这个 click 事件它就会沿着这个 DOM 树一层往上传？
为什么？ 因为是从最具体的元素，用户点的是 div ，div 是不是最具体的元素？ ，所以一层往上穿，所以它的顺序就是什么？ 顺序就是 div 到 body 到 html 到这个 document 。
但是现在很多这个现代浏览器的话，它支持这个事件冒泡会一直冒到哪里？ 会一直冒到这个 window 对象啊这边的话来举个例子。 我这边的话有一个这个代码，来举个例子，比如说这边儿，这边有一个很简单，有一个这个 DIV 样式，我都直接写的是行内样式啊然后接着这边，这边有一段 script，然后把这儿把这儿复制过来，然后拿到这里把这段代码看一下，这段代码这边的话 reset。 点 on click，是不是给这个 button 绑了一个点击事件？
这个 button ，这个点击事件它就是还原，就是还原 history go ，没有传参数，就是回到上一次状态那接下来这边你看，注意 box document ，document 点 body，document 点 document element，那叫这个 document，那叫 window，都绑定了什么？ 是不是都绑定了这个 click 事件？ 绑定了 click 事件，绑定了 click 事件？ 都绑定了点击事件当用户点击这个 DIV 的时候，那只有这个 DIV 的点击事件会触发吗？
刚刚才已经说过了，你点击这个 DIV，是不是也可以看作是点击了这个 body ？ 所以如果你 body ，就是上面绑定了点击事件，前提是你要有这个点击事件。 如果它也绑定了点击事件，那它上面的点击事件也会一并被触发。 ，包括比如说这边这个 HTML，你上面绑定了这个点击事件，那它上面的点击事件也会一并的触发，看到没有？
那我这边我做的事情很简单，我往这个 box 的这个 inner HTML 里面啊写了一段内容，div 啊这边呢是写的是 body，这边写的是 HTML，这边写的是 document，这边是写的是 window那这边下面分析，刷新，然后就像我这边鼠标移到这里。 ，应该是能够看到我鼠标的我现在的话，我点击一下这个 DIV，看到没有？ 这边呢是不是就是 DIV body，然后加 HTML document，然后 window，看到没有？ 这个就是冒泡的这个顺序，从最具体的这个节点一直到最不具体的节点，啊这是关于事件冒泡，然后接下来事件捕获，事件捕获是不是就是和它是反的？
它是先干嘛？ 它是先从不太具体的这个节点，应该更早的接收到事件，然后到什么？ 到最具体的这个节点，看到没有？ 就是反的这边还是以这个为例，然后接下来绑事件的时候，使用什么？
使用这种方式，and event listener，这个是不是 DOM 二级给提供的绑定事件的方式啊然后接下来这边有第二个参数，第二个参数设置为 true 的话，是不是就是以捕获的形式？ 来绑定这个事件，那这边来试一试然后把这儿啊换一下然后接下来，那它的话是不是就是应该是反着的？ 是不是应该是先是 window ？
然后接下来 document html body div，是不是应该是这个样子啊这边看一下，刷新，然后点击，看到没有？
是不是就反的？ 先触发的什么？ 是不是？ Window上面的这个点击事件，然后接下来是Document，然后是HTML，然后接下来Body，最后是不是最具体的DIV？
看到没有？ 是不是这个样子的？ 所以事件捕获和事件冒泡，它刚好就是两个这个相反的这个事件流。 一个事件冒泡是从具体到不具体，事件捕获是从不具体到具体啊这是关于这个。
这个事件流的介绍，好，那接下来下面分析这个标准多姆事件流。 ，说过最后的话，它会有一个这个标准。 那标准就是这个多姆标准，采用的是什么？ 采用的就是补货加冒泡的方式。
就我两个都采取了，先从不具体的到这个最具体的，比如你看这张图，先从不具体的，然后这样一直往下补货、补货、补货，然后接下来是不是到最具体的？
然后接下来再冒泡、冒泡，然后这样冒泡
看到没有？ 它会从 document 这个 document 对象开始，然后也在 document 对象结束。 当然，很多浏览器可以一直到什么？ 一直到这个 window 对象。
但这个时候，可能有的就会有疑问：那你这边既然有两次，那它岂不是事件要触发两次？ ，不会的，不会触发两次。 它是什么？ 下面分析。
首先的话，这个盗墓标准有三个阶段：一个是捕获阶段，一个是处于目标阶段，一个是事件冒泡阶段。
然后接下来，它首先是捕获阶段
捕获阶段就是刚才说的，从这个最不具体的，比如 document，然后就要到这个 HTML，到这个 body，到这个 DIV，这是不是捕获阶段？ 捕获阶段，然后接下来最后到这个 DIV 的时候，它的事件它是不会发生的，看到没有？ 它事件是不会发生的。
然后接下来的话，第二个阶段是处于目标阶段
处于目标阶段，然后这个时候它事件会发生并处理。
然后接下来这一次事件的发生
它会被看作是冒泡阶段的一部分，看到没有？ ，冒泡阶段的一部分，也就是说这边的话就是你捕获的时候，在这儿上面触发这个事件，这个事件的话它只会触发一次，那它会算到哪里？ 会算到这个冒泡阶段里面，看到没有？ ，就是这个样子。
## 最后是冒泡阶段，那事件又传播回这个文档，也就是说整个这个捕获阶段都不会触发事件啊
这里其实写了有。 看到没有？ 实际目标 DIV 在补货阶段，它是不会触发事件的。 整个补货步骤不会触发事件。
然后价补货到了之后，然后价它是不是要开始冒泡了？
冒泡阶段才开始出这个触发事件，？ ，这是关于这个事件和事件流。 那和这个事件流相关的，其实主要就是和这个事件冒泡相关的，就是什么？ 就是这个事件委托，这也是问的比较多的。
就会问你事件委托是什么，或者事件委托的原理是什么？ ，事件委托的原理是什么？ 事件委托的原理就是利用到了什么？ 就是利用到了事件冒泡。
事件冒泡什么意思？ 比如说我这边我给你举个例子，比如说我这边有个 UL， UL 下面有十个力，有十个力，到那儿。 ，这边有十个例，好了，接下来听需求。 那我现在的这个需求是什么？
我每一个例，就是我这儿下面每一个例，都可以点击，都可以点击，并且做的事情是一样的，都是输出于输出这个一句话 "Hello World"那接下来如果你没有这个事件委托的话，那你得怎么写？
## 首先你是获取到所有的例，你就是这么写的
一个这个历史。 等于一个 document 点 get element by tag name，这边是 get element by tag name，获取到什么？ 获取到这个所有的 li，然后接下来这边通过这个 for 循环，一个 i 等于个零，i 小于 list 点 length，然后加 i 加加？
然后接下来这边 li list i，就用这个多么几级来着？
多么零级？ 就用多姆零级的形式，因为这个不是很复杂然后接下来这边，你是不是得这样子来写？ Hello World，你得这样子来写这边下面分析这段代码做了什么事情。 我首先获取到所有的力，获取到所有的力之后，然后叫我去给每一个力，我通过这个 for 循环去遍历，遍历然后给每一个力绑定这个点击事件，效果行不行？
效果肯定是可以的这边刷新一下。 刷新一下之后，然后把这边控制台打开这边你看效果是不是肯定是OK的？ 但是你现在的话，你想想，你这个行为其实是很恐怖的。 为什么？
因为你这边是不是相当于绑定了十次事件？ 那假设我的这个我的这个力，就我这个元素如果很多的话，比如有一百个，那你是不是要绑定这个一百个事件？ 一般来讲，的这个事件越多。 ，那你的这个整个页面的效率就会越低。
那怎么办？ 让我这边让我可以采用这种方式，我把这个注释了，可以采用这种方式使用，使用事件委托来优化上面的代码？ 怎么优化？ 那我这边的话，我就直接。
首先我获取什么？ 我不再获取 li 了，我获取 u l document 点 get element我给这个 u l 我给它一个 i d ，这个 i d 就叫做 u l ，来一个 i d。 OK，好，然后接下来绑事件，我就干嘛？ 我就绑在这个 u l 上面，onclick 等于一个 function。
然后接下来这边 log log，然后这边的话打印一个。 Hello, world.看到没有那接下来这边下面分析，刷新那接下来这边我点击这个 li，点击这个 li，由于事件冒泡的这个存在，当我点击 li 的话， li 其实并没有绑定这个事件。
然后接下来它往上，它会往上冒泡
然后冒冒泡的时候会冒泡到哪里？
是不是会冒泡到这个 url？
然后 url 上面是绑定了的，所以 url 的点击事件就会触发
比如你看这边，看到没有？ ？ 是不是？ 我点击力是不是一样的触发了？
但是我绑事件只绑定了几个？ 我只绑定了一个。 但是有的就会说了，他说你这样子没对？ 哪里没对？
你给 U AR 绑定点击事件，那我比如说我点击，我不点击力，我点击 U AR，比如我点击这些位置，比如你看我现在鼠标点的是哪里？ 是不是点的是这里？ 就是一些空白的位置。 我点击这些位置，并没有点击具体的这个力。
点击这些位置，你看。 点击事件是不是也会触发？ 原因很简单，因为你事件就是绑在 URL 上面的。 所以你点击 URL，它事件自然也会触发，这个很正常。
那怎么办？ ，其实很简单，你这边的话，你可以通过什么？ 这边的话，它是不是会有一个事件对象？ 有个事件对象然后接下来的话，你这边可以判断一下事件对象的名字，比如这边 log 一点 target。
可以拿到用户点击的具体的这个 DOM 元素是哪个？ 比如这个是不是点击的就是列？ 这个点击的是不是就是 URL那接下来这边可以点什么？ Load name，它有这么一个属性 Load name然后接下来这边点击列是不是得到列？
点击这个 URL 是不是得到 URL那接下来这边就可以干嘛？ 这边就可以做一个判断，if。 全等于什么？ 全等于 l i。
那接下来是不是再执行你对应的这个东西？ Hello world，是不是再来执行？ 那这一次是不是就解决了？ 你看我这边点击 li 会触发，但是我点击 url 是不是就不会触发？
看到没有？ 而且使用这个事件委托，还有一个就是很大的好处就是什么？ 很大的好处就是我后期。 如果我再往里面添加力的话，那这个事件是不是也会触发？
我再就是再往里面再添加一个新的力，添加一个新的力，然后后期的话，然后就让我点击这个新的这个力，那事件会不会触发？ 也会触发？ 为什么？ 因为我是绑在 URL 上面的，看到没有？
但是我如果是使用这种方式，这种方式我相当于是不是只给前面的这个力各自绑了事件，后面新增的力有没有这个绑定事件？ 是不是没有？ 就会导致你后面新增的这个力，它就没有这个事件，所以这就是事件委托的第二个好处。 这边来写一下，事件委托，事件的委事件委托优点一，优点一，优点一就是什么？
优点一就是刚才所说的，只用在父元素上面绑定相应。 的事件是不是效率更高？ 绑定的事件更少，页面的效率更高，这是第一个第二个就是什么？ 事件委托优点二就是什么？
后后面新增的元素，新增的元素，然后事件是不是也存在？ 也存在，这个我就不举例了吧。 这个应该想象得到吧？ 比如说我这边让我再新增一个，这边再新增一个链，你点击这个新增的链，它肯定是不是有事件了？
因为我事件是绑在 URL 上面的啊这是关于这个事件委托，可以把这个例子看一下。 这个例子其实就和刚才的例子差不多的然后整体解答，谈一谈事件委托和冒泡的原理。 ，那事件委托的话，又称之为事件代理，它用到的是什么？ 它用到的是不是就是事件冒泡？
它的这个核心就是就这里写的有事件委托，利用到的是什么？ 事件冒泡。
然后事件冒泡是什么？
事件冒泡就是指的是就是事件从开始时最具体的这个元素，然后这样一直向上传播，那到什么？ 到最不具体的这个节点。 这个是关于这个冒泡其他的话就没什么了。 下来的话，把就是这个事件传播机制可以自己再看一下本篇就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-javascript-master/frontend-interview-javascript-master/13. DOM事件的传播机制/DOM 事件的传播机制.html`**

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
    <ul id="ul">
        <li>1</li>
        <li>2</li>
        <li>3</li>
        <li>4</li>
        <li>5</li>
        <li>6</li>
        <li>7</li>
        <li>8</li>
        <li>9</li>
        <li>10</li>
    </ul>
    <script>
        // var lis = document.getElementsByTagName("li");
        // for(var i=0;i<lis.length;i++){
        //     lis[i].onclick = function(){
        //         console.log("Hello World");
        //     }
        // }

        // 使用事件委托来优化上面的代码

        // 事件委托优点 1: 只用在父元素上面绑定相应的事件，绑定的事件更少，页面的效率更高

        var ul = document.getElementById('ul');
        ul.onclick = function(e){
            if(e.target.nodeName === "LI"){
                console.log("Hello World");
            }
        }

        // 事件委托优点 2:后面新增的元素，事件也存在
    </script>
</body>

</html>
```

**`资料-保存自资料资料.pdf/js收官所需资料/3-JavaScript运动/code/index.html`**（共 251 行，截取前 250 行）

```vue
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        /* div {
            width: 100px;
            height: 100px;
            background: orange;
            position: absolute;
            left: 500px;
            top: 0px;
        }
        button {
            margin-top: 150px;
        }
        span {
            position: absolute;
            left: 300px;
            top: 0px;
            width: 1px;
            height: 100px;
            background: black;
        } */
        /* .wrapper {
            width: 400px;
            height: 80px;
            background: orange;
            position: absolute;
            left: -400px;
            top: 200px;
        }
        .wrapper span {
            width: 50px;
            height: 80px;
            background: red;
            position: absolute;
            right: -50px;
            top: 0px;
        } */


        div {
            position: absolute;
            left: 0px;
            width: 100px;
            height: 100px;
            background: red;
            opacity: 1;
        }
        #topDiv {
            top: 200px;
        }
        #bottomDiv {
            top: 400px;
        }
    </style>
</head>
<body>
    <!-- <div></div>
    <span></span>
    <button id='btn'>run</button> -->


    <!-- <div class="wrapper">
        <span></span>
    </div> -->
<!-- 
    <div id='demo'></div> -->

    <!-- <div></div>
    <div></div>
    <div></div>
    <div></div> -->

    <div id='topDiv'></div>
    <div id="bottomDiv"></div>
    <script>
        // js div
        // width -> 100 400   height 100 400   left 0 200  top 200 300 opacity 1 0.5
        // {width: 400, height: 400, left: 200, top: 300, opacity: 50}

        var oTopDiv = document.getElementById('topDiv');
        var oBottomDiv = document.getElementById('bottomDiv');
        oTopDiv.onclick = function () {
            startMove(this, {width: 400, height: 400, left: 200, top: 300, opacity: 50}, function () {
                startMove(oBottomDiv, {width: 400, height: 400, left: 200, top: 300, opacity: 50}, function () {
                    alert('over');
                })
            })
        }
        function getStyle (dom, attr) {
            if (window.getComputedStyle) {
                return window.getComputedStyle(dom, null)[attr];
            }else {
                return dom.currentStyle[attr];
            }
        }

        function startMove (dom, attrObj, callback) {
            clearInterval(dom.timer);
            var iSpeed = null, iCur = null;
            dom.timer = setInterval(function () {
                var bStop = true;
                for (var attr in attrObj) {
                    // 'width' 'height' 
                    if (attr == 'opacity') {
                        iCur = parseFloat( getStyle(dom, attr) ) * 100;
                    }else {
                        iCur = parseInt( getStyle(dom, attr) );
                    }
                    iSpeed = (attrObj[attr] - iCur) / 7;
                    iSpeed = iSpeed > 0 ? Math.ceil(iSpeed) : Math.floor(iSpeed);
                    if (attr == 'opacity') {
                       dom.style.opacity = (iCur + iSpeed) / 100; 
                    }else {
                       dom.style[attr] = iCur + iSpeed + 'px';
                    }
                    if (iCur != attrObj[attr]) {
                        bStop = false;
                    }
                }
                if (bStop) {
                    clearInterval(dom.timer);
                    typeof callback == 'function' && callback();
                }
            }, 30);
        }

        // var timer = null;
        // var oDivArray = document.getElementsByTagName('div');

        // oDivArray[0].onclick = function () {
        //     startMove(this, 'width', 400);
        // }

        // oDivArray[1].onclick = function () {
        //     startMove(this, 'height', 400);
        // }
        // oDivArray[2].onclick = function () {
        //     startMove(this, 'borderWidth', 20);
        // }

        // oDivArray[3].onclick = function () {
        //     startMove(this, 'opacity', 50);
        // }



        // function startMove (dom, attr, target) {
        //     clearInterval(dom.timer);
        //     var iSpeed = null, iCur = null;
        //     dom.timer = setInterval(function () {
        //         if (attr == 'opacity') {
        //             iCur = parseFloat( getStyle(dom, attr) ) * 100;
        //         }else {
        //             iCur = parseInt( getStyle(dom, attr) );
        //         }
        //         iSpeed = (target - iCur) / 7;
        //         iSpeed = iSpeed > 0 ? Math.ceil(iSpeed) : Math.floor(iSpeed);
        //         if (iCur == target) {
        //             clearInterval(dom.timer);
        //         }
        //         if (attr == 'opacity') {
        //             dom.style.opacity = ( iCur + iSpeed ) / 100;
        //         }else {
        //             dom.style[attr] = iCur + iSpeed + 'px';
        //         }   
        //     }, 30)
        // }


        // for (var i = 0; i < oDivArray.length; i++) {
        //     oDivArray[i].onmouseenter = function () {
        //         startMove(this, 400);
        //     }
        //     oDivArray[i].onmouseleave = function () {
        //         startMove(this, 100);
        //     }
        // }
        // var oDiv = document.getElementById('demo');
        // var oDiv = document.getElementsByClassName('wrapper')[0];
        // oDiv.onmouseenter = function () {
        //     startMove(this, 0);
        // }
        // oDiv.onmouseleave = function () {
        //     startMove(this, -400);
        // }

        // oDiv.onclick = function () {
        //     startMove(this, 50);
        // }



        //  function startMove (dom, target) {
        //     clearInterval(dom.timer);
        //     var iSpeed = null, iCur = null;
        //     dom.timer = setInterval(function () {
        //         iCur = parseInt( getStyle(dom, 'width') );
        //         iSpeed = ( target - iCur ) / 7;
        //         // .... 
        //         iSpeed = iSpeed > 0 ? Math.ceil(iSpeed) : Math.floor(iSpeed);
        //         if (iCur == target) {
        //             clearInterval(dom.timer);
        //         }else {
        //             dom.style.width = iCur + iSpeed + 'px';
        //         }
        //     }, 30);
        // }       





        // function startMove (dom, target) {
        //     clearInterval(timer);
        //     var iSpeed = null, iCur = null;
        //     timer = setInterval(function () {
        //         iCur = parseFloat( getStyle(dom, 'opacity') ) * 100;
        //         iSpeed = (target - iCur) / 7;
        //         iSpeed = iSpeed > 0 ? Math.ceil(iSpeed) : Math.floor(iSpeed);
        //         if (iCur == target) {
        //             clearInterval(timer);
        //         }else {
        //             // 0 - 1    iCur * 100 target * 100 iSpeed * 100  iCur + iSpeed 0 - 100 /  100
        //             dom.style.opacity = (iCur + iSpeed) / 100;
        //         }
        //     }, 30)
        // }




        // var oDiv = document.getElementsByTagName('div')[0];
        // var oBtn = document.getElementById('btn');
        // oBtn.onclick = function () {
        //     // s = vt t s
        //     startMove(oDiv, 300);
        // }
        // 物体的速度 距离目标点越近 就越小 当到达目标点时 速度减小为0
        // function startMove (dom, target) {
        //     clearInterval(timer);
        //     var iSpeed = null;
        //     timer = setInterval(function () {
        //         iSpeed = (target - oDiv.offsetLeft) / 7;
        //         // .... 
…（原文过长，此处省略）
```

**`资料-保存自资料资料.pdf/js收官所需资料/2-javascript必会常用知识点/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        /* div {
            border: 1px solid black;
            width: 200px;
            height: 100px;;
        } */

        body {
            height: 3000px;
        }

        #wrapper {
            position: absolute;
            top: 1500px;
        }
    </style>
</head>
<body>
    <!-- <p>
        <label for="demo">username:</label>
        <input type="text" id='demo'>
    </p>

    <input type="text" value='ccc' id='demo2'>
    <input type="checkbox" checked='checked' id='demo3'>

    <div id='wrapper'></div> -->



    <div class="wrapper" id='ow'>
        <p class='    demo   active   box    '>
            <span class='   active   '></span>
            <span class='demo  box'></span>
        </p>
        <p class='demo'>
            <span class='   demo    active'></span>
        </p>
    </div>
    <script>

  



        //一. 要说 DOCTYPE 渲染模式，其和最后页面被展示的效果有关系，那我们深入浅出一下吧

        // 浏览器请求页面大致经历了哪些过程
        // 1. 发送url，DNS查询，请求IP地址
        // 2. TCP三次握手
        // 3. 服务器响应内容
        // 4. 按照成哥讲的js时间线理解js解析执行的过程就好
        // 5. 渲染页面： DOM树 CSSDOM树，生成RENDER树，布局，渲染
        // 6. TCP四次挥手


        // 这一过程有很多部分参与，说一下浏览器的组成，和组成部分的功能。
        // 这里着重说一下渲染页面这部分，有渲染引擎主要参与
        // 细化一下来说其渲染的过程：.... 


        // 在布局这块 是由不同渲染模式来定义不同的规则的
        // 拿一个举例子  IE6怪异模式盒子模型 和 标准模式盒子模型    IE6怪异模式和标准模式的margin: 100 auto 0;
        // 总结一下: 渲染的最后效果，由于采取模式的不同而产生了不同的效果
        // 我们能大概了解了渲染模式是什么意思有什么样的作用。



        // IE6怪异模式其实现在主流浏览器都已经不然兼容了（不去迎合了，被废弃掉了）但我们可以见到了解一下历史以及上述的过程吗。

        // 为什么要有怪异模式和标准模式的区别-》向前兼容

        // 如何控制显示页面的浏览器采取什么样的模式来渲染  DOCTYPE




        // 二.

        // Label 标签

        // var oLabel = document.getElementsByTagName('label')[0];
        // oLabel.onclick = function () {
        //     console.log(this);
        // }
        // var oInput = document.getElementById('demo');
        // oInput.onclick = function () {
        //     console.log(this);
        // }
    

        // 属性特性
        // 特性天生就可以具有的如 id type class value checked  有映射关系 js对象->html标签
        // 属性包含特性  非特性的属性 data cst log times等等    无映射关系 js对象->html标签
        // setAttribute getAttribute 是属性就能赋值
        // jq源码  attr prop底层原理就是这个





        // 图片预加载 有充裕的能力时可以这么做
        // 加载图片一点点出现，用户体验比较差

        // var oImage = new Image();
        // oImage.src = 'https://ss3.bdstatic.com/70cFv8Sh_Q1YnxGkpoWK1HF6hhy/it/u=2187922730,604631233&fm=27&gp=0.jpg';
        // oImage.onload = function () {
        //     document.body.appendChild(this);
        // }

        // 图片懒加载
        // BOM中说了

        // 淘宝 图片预加载+懒加载

        // HTMLDivElement.prototype.checkSelf = function () {
        //     if (!this.lock) {
        //         if(this.offsetTop < window.innerHeight + window.pageYOffset) {
        //             console.log('start')
        //             this.lock = true;
        //             var iSpeed = 0.01;
        //             // var self = this;
        //             setTimeout(function () {
        //                 var oImage = new Image();
        //                 oImage.src = 'https://ss3.bdstatic.com/70cFv8Sh_Q1YnxGkpoWK1HF6hhy/it/u=2187922730,604631233&fm=27&gp=0.jpg';
        //                 oImage.onload = function () {
        //                     wrapper.appendChild(this);
        //                 }
        //             }, 1500);

        //         }
        //     }

        // }

        // window.onscroll = function () {
        //     wrapper.checkSelf();
        // }


        // Math.random() [0, 1)

        //  12-36     36-12=24   24 * Math.random() -> [0, 24)  再加 12    12 + 24 * Math.random() -> [12, 36)

        // var n = Math.random() * 100;
        // if (n <= 1) {
        //     console.log('one')
        // }else if (n <= 10) {
        //     console.log('two');
        // }else if (n < 50) {
        //     console.log('three');
        // }else {
        //     console.log('thank you')
        // }



        // 文档碎片
        // docuemnt.createDocumentFragment();
        
        // 集中操作减少布局计算（重排）和绘制次数（重绘）
        // 理想很丰满显示很骨干
        // 其实可以采用字符串拼接的方式
        // 操作DOM成本高，所以可以采用虚拟DOM来搞定
        // 虚拟DOM简单原理


        // 断点调试


        // 封装className 
        // document.getElementsByClassName()
        document.getElementsByClassName = undefined;
        Element.prototype.getElementsByClassName = Document.prototype.getElementsByClassName = document.getElementsByClassName || function (_className) {
            // this DOM
            // 如果 children不兼容的话这里也要通过childNodes来做一下兼容
            var allDomArray = [].slice.call(document.getElementsByTagName('*'), 0);
            var newDomArray = [];
            function trimClassName (dom) {
                var reg = /\s+/g;
                // 把所有的空格变成一个先
                var newClassStr = dom.className.replace(reg, ' ');
                return newClassStr;
            }

            allDomArray.forEach(function (ele, index) {
                var newClassStr = trimClassName(ele).trim();
                var classNameArray = newClassStr.split(' ');
                classNameArray.forEach(function (className, index) {
                    if (className == _className) {
                        newDomArray.push(ele);
                    }
                })
            });
            return newDomArray;
        }




    





    </script>

</body>
</html>
```

## 技术图示

![ad.gif](/images/duiyi/24249318b937.jpg.jpg)

*ad.gif*

![img_01@1x.png](/images/duiyi/1fa4a9261d07.jpg.jpg)

*img_01@1x.png*

![img_01@2x.png](/images/duiyi/c2215be632ad.jpg.jpg)

*img_01@2x.png*

## 相关资料

- DOM 事件的注册和移除.md
- DOM 事件的传播机制.md
- 阻止事件默认行为.md
- 更多知识.md
- [-js必会常用知识点.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_2-javascript%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9_-js%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9~0fdf5a4e.pptx)
- [-运动1.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_3-JavaScript%E8%BF%90%E5%8A%A8_-%E8%BF%90%E5%8A%A81~3426ad8c.pptx)

---

⬅️ 上一篇：[闭包（新）](/2026/12/05/duiyi/1694-interview-m03-010/) ｜ 下一篇：[阻止事件默认行为](/2026/12/05/duiyi/1696-interview-m03-012/) ➡️ ｜ 返回模块 ｜ 所属合集
