---
disableNunjucks: true
title: "BFC"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# BFC
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 19 分钟 ｜ **篇目**：1672 / 2037

**导语**：CSS 面试高频——**BFC**，以及连带的一堆 FC（IFC/GFC/FFC，独缺 KFC）。本篇按真题组织：什么是 BFC → 触发方式 → 三大应用（父元素高度塌陷/元素被浮动覆盖/margin 折叠）→ 四种 FC 一锅端。

## 本篇路线

- 定义：**块级格式化上下文 = 独立布局环境**，内部布局与外部互不影响
- 六条布局规则；body 是天然的 BFC（家里有小房间的比喻）
- 触发方式速记：根元素/float/absolute fixed/overflow auto scroll hidden/inline-block table-cell（MDN 有全集）
- 三大应用：清浮动防塌陷、防浮动覆盖（两栏自适应）、隔离 margin 折叠
- FC 家族：B=块、I=行内、G=grid、F=flex——懂 BFC 即全懂

## 正文

### 一、什么是 BFC

BFC（Block Formatting Context，块级格式化上下文）：**页面中一块渲染区域，有一套自己的渲染规则，决定其子元素如何布局及与其他元素的关系**。一句话记住：**BFC 是一个独立的布局环境，内部布局与外部互不影响**。比喻：你家的房间——家具（子元素）怎么摆是你的自由，不影响邻居，邻居也影响不了你；但摆放有章法（基本规矩还是要有的）。

### 二、六条布局规则

1. 内部盒子在**垂直方向**一个接一个放置；
2. 垂直距离由 **margin** 决定；
3. 相邻盒子的**垂直 margin 会折叠**（取较大值）；
4. 每个盒子的左边框紧贴包含块（BFC 容器）的左边框，**浮动元素也是如此**；
5. **BFC 区域不会与浮动盒子重叠**；
6. **计算 BFC 高度时，浮动子元素也参与**。

验证"body 是天然 BFC"：两个块级 div 从上往下排、相邻 margin 30 与 10 折叠成 30——body 里的标准流本来就这么工作。body 是天然 BFC，**body 内部还可以再创建 BFC**（家里再隔出小房间，房间之间互不影响）。

### 三、触发方式

常见五种速记：**根元素（html）**、**float**（左右浮动都行）、**position: absolute/fixed**、**overflow: auto/scroll/hidden**、**display: inline-block/table-cell**。完整清单查 MDN（还有弹性元素、网格元素、多列容器等）。

### 四、三大应用

**应用一：解决浮动导致父元素高度塌陷**。子元素 float 脱标后父元素高度撑不起来；给父元素设 BFC（最简单 overflow:hidden）——规则 6 生效：**计算高度时浮动子元素也参与**，塌陷消失。比喻：房间本来没围墙，东西摆到了客厅；砌上围墙（BFC）后东西怎么摆都出不去。

**应用二：非浮动元素被浮动元素覆盖 → 两栏自适应布局**。左侧浮动、右侧普通流，右侧会"钻"到浮动元素下方被覆盖；给**右侧设 BFC**——规则 5 生效：**BFC 不与浮动盒子重叠**，右侧自动让开。两栏布局成品：左栏 float + 固定宽 200px，右栏宽度 calc(100vw - 200px) + overflow:hidden——右栏不重叠即自适应成功。

**应用三：解决 margin 折叠**。相邻两 div 的 margin-bottom:10 与 margin-top:10 折叠成 10；**把其中一个包进一层 div 并让外层成为 BFC**（overflow:hidden）——两个 margin 处于不同 BFC，不再折叠，间距变 20。

### 五、FC 家族与答题模板

FC = Formatting Context（格式化上下文）= "**按什么样的格式来渲染**"。前缀决定格式：**B**FC=block 按块渲染；**I**FC=inline 按行内规则渲染；**G**FC=grid 按网格布局渲染；**F**FC=flex 按弹性盒渲染——**理解 BFC，其他 FC 大同小异**。

面试题「介绍一下 BFC 及其应用」标准答法：① 定义——独立布局环境、内部布局与外部互不影响（想象家里的房间）；② 触发——列举几种即可（float、overflow:auto/scroll/hidden、position:absolute/fixed、inline-block，html 天然是 BFC）；③ 应用——**防父元素高度塌陷、防浮动覆盖（两栏自适应）、隔离 margin 折叠**。

## 本篇要点

- BFC = **独立布局环境，里外互不影响**；body 是天然 BFC，内部可再造（房间套房间）
- 六规则核心三条：**高度计算含浮动子元素、不与浮动盒子重叠、相邻 margin 折叠**——分别对应三大应用
- 触发速记：**根元素 / float / absolute fixed / overflow auto scroll hidden / inline-block table-cell**
- 三大应用：**overflow:hidden 清浮动防塌陷；右栏 BFC 防被浮动脉冲覆盖（两栏自适应）；包一层 BFC 隔离 margin 折叠**
- FC 家族一句话：**前缀即渲染格式**（B 块/I 行内/G 网格/F 弹性）

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好， ，本篇的话，下面分析这个 BFC ，这个也是在面试的时候，特别是考察这个 CSS 部分知识的时候，经常会被问到的一个知识点，就是 BFC。 除了 BFC 以外的话，他还会问你什么？ ，比如说 BFC ， IFC ， GFC ， FFC ？ 一堆 FC ，所以说这边的话，这边，就花一节课，下面分析。
究竟这个什么是BFC以及其他的什么IFC、GFC这些？ 来搞懂各种FC。 那一说到这个FC的话，你看我这边放了一张图，你会想到这个KFC，但恰恰它就没有KFC，看到没有？ 它只有BFC、IFC、GFC、FFC，就没有KFC。
KFC是肯德基那这个FC究竟是什么？ 那以什么为例？ 以这个BFC为例，好，先把这个BFC搞懂。 BFC搞懂了之后，后面自然而然这些什么IFC、GFC、FFC，你也就搞懂了。
那这边下面分析，什么是BFC？ BFC英语全称Broker Formatting Context，翻译成中文是会计格式化上下文。 那这个什么意思？ ，这个解释了等于没解释那继续来看。
简单来说，就是页面中的一块渲染区域有一套自己的渲染规则。 看到没有？ 就有就是我有一个独立的区域，这个区域的话，我有我自己的渲染规则。
然后我的这个规则决定了就是我里面的子元素它如何进行这个布局，然后以及与其他元素的关系和这个相互作用
然后当这个涉及到可视化布局的时候，BFC 提供了一个这个环境，其实就是提供了一个独立的环境。
然后接下来这个 BFC 里面的所有子元素就按照这个环境里面的渲染规则来进行这个渲染
我你看我这边的话，我再简短一点，那就是什么？ BFC 其实就是一个独立的布局环境，你 BS 这个 BFC 内部的这个布局，它和外部是。 ，不影响的，不影响的，我这边举了个例子，这个就好比是你，比如你自己家里，你自己家里你怎么摆放这个家居，是不是都是你的自由？ ，你影不影响就是你邻居家，你邻居家然后家居的这个布局影不影响？
这不受他的影响，你也不会去影响他？ 你是一个独立的个体，然后接下来的话你可以随意摆放你的这个家居，这个家居的话你就可以理解成就是子元素。 ，然后现在你有一套你自己的这个规则啊继续往下面看。 ，当然，虽然说BFC是一个独立的布局环境，里外不影响。
这里指的是就是你不会影响你邻居家，但是，并不意味着布局没有章法。 就好比你在你家里可以啊随意放这个家居，但是它有一定的章法。 我不能把桌子放到冰箱上面？ ，我是有一定章法的，基本的规矩。
还是要有的。 那究竟有哪些规矩？ ，下面分析。 ，有如下几条。
## 首先，内部的这个盒子，它会在垂直方向一个接着一个的放置
这个好理解？ 比如说的那个会计元素，会计元素是不是就是一个从上往下，一个的这个进行放置？
然后接下来这个盒子垂直方向的这个距离由 margin 来决定啊
然后两个相邻的这个盒子
margin会发生折叠，这个也好理解，取那个最大值，是不是取 margin 的这个最大值啊然后接下下一个，每个盒子左边框，紧挨着包含块，包含块也就是我那个最外层的那个 BFC 的那个盒子，挨着那个包含块的这个左边框，即使这个浮动元素也是如此。
然后第四个，BFC 区域不会与浮动盒子重叠
然后 BFC 就是页面上一个隔离的独立容器，然后这样容器里面的子元素不会影响外面的这个元素，这是不是刚才这句话就说了？
其实就是上面我总结的这句话，它就是一个独立的布局环境。
然后这样我可以在这个独立的布局环境里面，我要怎么布局我的子元素是我的事情，你外界你是影响不了我的啊
然后接下来的话，第六个，计算 BFC 高度时，浮动子元素也会参与
计算，你看这边整个这个 BFC 的布局规则，一二三四五六就罗列了六条。 那我这边罗列了六条的话，那接下来你会有一个很直观的感受，什么直观的感受？ 你说这个就是它这些规则，这六条规则不就是 body 元素里面这个盒子它自然而然就是这样子的布局规则吗？ ，我比如说我举个例子，来举个例子，比如说我这边。
我这边写两个盒子，比如这个是 one，然后接下来的话 div 点这个 two ，然后接下来的话这边，我把这儿删了，把这儿删了嘛然后接下来这边宽高一百然后接下来给这个 one 设置一个背景颜色 red，然后我给这个 two 设置一个。 颜色，blue，OK，好，那这样这边回头过来搂一眼，刷新，你看，是不是这边的话，在 body 里面，的盒子是不是本来就是这样布局的？ 每个盒子就是从上往下，就你这儿说的，就是这里垂直方向一个接一个的这个放置然后在这边这个 margin，margin 的话，然后比如说这边，给这个 one 设置一个 margin bottom 是。 Margin bottom 是一个三十，然后接下来这边呢是这个 margin top 是一个十，那最终它的这个 margin 它是多少？
是不是就是三十？ 这边下面分析，看到没有？ 这边整个这个是不是就是三十？ 那是不是就是这里说的？
同一个 BFC 相邻的这个 margin 会发生折叠，看到没有？ ？ 所以就会觉得， body 里面的元素，就里面的盒子，就会计盒子。 你这边的话就是天然就是这样子布局的，其实没错，你的感觉是对的。
就是在标准流中，其实 body 元素就是一个天然的 BFC，明白没有？ ，它其实就是一个 BFC，只不过你在这个 BFC 里面，你又可以再设置 BFC，就好比什么意思？ 比如你在你家，你家的话就好比是整体的一个这个 body。 ，然后接下来的话有一定的这个布局规则，然后接下来的话是不是又，然后接下来你那个你的家里面是不是又有小房间？
相当于我创建了一个小房间，这个小房间又形成一个新的 BFC，那我在这个小房间里面，然后这样我又可以啊按照其他的这个规则，不是其他规则，就一样的规则，是不是又进行这个布局？ 只不过我里外的话是不影响的？ 比如我有三个房间，三个房间的话，我这个第一个房间和第二个房间和第三个房间。 形成各自的这个 BFC，然后里面的布局是不会影响这个？
不会影响其他房间？ 你想想是不是这个道理？ 啊那接下来的话，这边 BFC ，这边就已经有一个这个认识了。 那接下来的话，下一个就是如果我想设置一个 BFC，我想形成一个 BFC，那怎么做？
你看我这边记录了一些常见的方式。
## 首先，根元素，刚刚已经说过了，根元素就是一个天然的 BFC
然后还有什么？
还有就是 float。 当你左浮动、右浮动的时候，就你浮动的时候，浮动的这个盒子它也会形成一个 BFC。
然后接下来这边 position，然后接下 absolute fixed，也就是说这边定位的时候，定位的时候你的这个盒子也会形成一个 BFC然后接下这边 overflow，overflow 值为这个 auto scroll hidden 的时候
会形成一个 BFC，还有就是这个 display inline block 这个 table cell ，设置这些值的时候，它会形成一个 BFC。 ，当然我这边的话只是列举了其中的一些值。 你如果想看就是完整的这个 BFC 触发方式，你可以来到这个 MDN ，我这边我打开了，在这边，在这边，块级格式化上下文，你看这边，下列方式会创建块级格式化上下文。 那你看这边方式就很多了。
看到没有？ ，根元素、浮动元素、绝对定位，然后加这边行内表格，然后加这个表格标题，overflow、display，然后就包括什么？ 包括这个弹性盒子、网格元素，多列这些都会形成这个 BFC。 明白没有？
OK，好，这是关于这个如何创建 BFC那接下来这个 BFC 究竟有什么用？ ，刚才已经说过了，BFC 它是一个。 独立的这个空间，它里面有自己的这个渲染规则，里外的话这个不受影响。 那下面分析这个关于这个创建这个BFC，我另外创建一个块级格式化上下文，创建这么一个BFC，它究竟有啥用？
这边下面分析几个场景。
## 首先第一个，第一个的话就是可以解决浮动元素这个父元素高度坍塌的问题啊
比如说这边来举个例子。 ，我把这个代码直接就拿过来了。 比如这边，这边的话就是有一个这个父元素，里面有一个是不是子元素？ ，然后接下来的话，这边，然后把这儿设置一下。
上面那个留着。 OK，好，这边我先不设置浮动，先把这个注释掉。 好了，接下来这边下面分析，刷新，刷新外面的这个黑框框是我的父元素，然后里面这个是我的子元素。 我父元素的高度完全是靠什么？
是不是靠这个子元素给我撑起来的？ 完全是靠这个给我撑起来的那接下来的话，我这边我一旦子元素设置浮动，那你这边你看，那不好意思，我父元素的高度撑不起来了。 为什么？ 因为我的这个浮动，浮动的话，它这边它是会脱标的。
浮动它会脱标的，它脱离了这个标准流之后，让我的这个副元素，它的高度就没有子元素来把它撑起来，那我这边我怎么办呢我这边的话，我就可以设置，把这个副元素设置为一个 BFC，设置为一个这个 BFC 之后，那它的高度就不会塌陷了。 比如说这边通过最简单的方式设置什么？ Overflow 和这个 Hidden，刚才看到这边。 Overflow hidden,是不是会形成一个 BFC？
所以说这边呢就直接设置 overflow hidden那这样这边下面分析刷新，看到没有？ ，当把这个父元素设置为一个 BFC 之后，那接下来你这边你的子元素你再怎么啊布局，你都是什么？ 是不是都是在我的这个父元素里面？ 我这个复元素它就是一个独立的这个空间，就好比什么？
举个一举个例子，就是比如说我现在的话，我家里有个房间，有个房间，然后接下来之前的话，我这个房间我没有修那个四周的围墙，没有修四周那个围墙，那既然我往这个房间这个空间上面我去放这个东西，那有可能就是放到？ 比如放到都靠近客厅了，都放到外面去了？ 那我现在的话，我要这个确定我这个房间。 那接下来的话，我就用围墙把我的这个房间围起来，形成一个就确确实实你看到是一个房间。
那接下来你在这个房间里面，你再怎么布局，你是不是你是跑不出去的？ 你再怎么放东西什么的，那你都是在我这个房间里面，你不会影响到外面的空间？ ，就是这么意思。 ，这是第一个，可以解决这个负元素高度塌陷的问题然后接下来第二个，第二个就是非浮动元素被浮动元素覆盖那这边下面分析然后接下来首先是 HTML，HTML 的话有两个 DIV ，这边有两个 DIV，这个是兄弟关系然后接下来的话，这边把它设置一下同样先把这个浮动，先把它这个。
注释掉那现在这边来看一下现在的话，这边是不是有两个 DIV？ 把它放大一点这边是不是有两个这个 DIV？ ，只不过这个的话要长一些，这个的话要短一些，就是这个要宽一些，这个要宽一些，这个要窄一些然后接下来的话，我这边我设置这个 box 一浮动。 当我设置 box 一浮动的时候，它是不是它会拖标？
它会拖标。 它拖标的话，这个 box 二是不是自然而然就往上走？ 下面分析，刷新，刷新，你会发现整个页面是这个样子的。 为什么？
原因很简单，因为你的第一个盒子它拖标了，拖标之后，然后接下来的话，然后下面的那个盒子，由于它上面已经没有盒子，它是不是自然而然就往上走？ 那这里的话我就可以干嘛？ 我这里的话我就可以设置 box 二为一个这个 b f c。 当你设置了 box 二为一个 b f c s 之后。
它是不会与这个浮动的这个 box 重叠的！ 即使你这个 box 一，就是因为浮动脱离了标准流。 那这边来试一下，这边呢我设置它是一个 overflow hidden hidden overflow hidden，那它是不是形成一个 BFC，一个独立的渲染空间？ 那既然我都是一个独立的渲染空间了，是不是我不会被这个浮动元素？
给遮挡住啊那这样这边下面分析，刷新，看到没有？ ，我这边的话是出现了在了这个位置，我这边没有被什么，是没有被你这个浮动元素给这个遮挡，看到没有？ 就两两个不会重叠，不会重叠的。 为什么？
因为我是一个独立的渲染空间，这是第二点然后接下来这边，基于此，基于此，就可以干嘛？ 就可以，创建这个。 固定宽度就是这个两制作这个制作这个两栏自适应布局。 什么叫做两栏自适应布局？
就是左边的这个导航栏，就左边两栏，两栏就是分左右。 那左边这个是固定宽度的，右边这个它是什么？ 右边那一栏，就是这边分两栏，左边一般是导航栏，然后右边的话是内容区，这就两栏。 两栏的话，然后左边是固定宽度，右边的话是自适应宽度那现在这边来做一下，比如说这里，把它拿过来，好，然后接下来这边 lift，好，把这边替换一下，好，来把这代码简单看一下。
这边 lift 宽两百，这边的话是不是就是固定宽是两百？
然后加这边的话是不是就是？
一百vh是不是百分之百的这个丝口高度啊然后接下来这边，我设置它是这个浮动left那接下来这边这个右侧，右侧的这个宽度的话，这边是，通过这个c l c这个计算函数，那接下来这边百分之百减去个两百，就是右侧。
然后接下来这边高度也是一样
然后接下来这边的话有一个背景颜色那接下来这边下面分析，理论上来讲
百分之百减个两百，我这边是放大了的。 我就说怎么回事儿把这个重新那个。 OK，好，理论上来讲，这边是两百，这边是什么？ 这边是这个一百VW减去两百，那这个右侧应该是干嘛？
右侧是不是应该是占满才对？ 但是你看这个右侧有没有占满？ 有没有占满？ 没有占满，为什么没有占满？
原因很简单，因为你这个东西它浮动了，浮动了之后，然后接下来它拖标，拖标的话，这个就是啊往上走，然后接下来它有一部分就干嘛？ 就被这个被这个浮动的导航栏给覆盖了。 那怎么办？ 那很简单，我让右侧变成一个什么？
我让它变成一个BFC。 当它变成一个BFC之后，它是不是就会就不会和？ 浮动的这个元素是不是重叠？ ，那这边来试一下，把它变成一个 b e f c overflow hidden然后接着这边刷新走，是不是搞定了？
这里就搞定了！ 你看这边，它就是一个两栏自适应布局，看到没有？ OK，这是这个点哈然后接下来第三个点，第三个点就是这个外边距。 垂直方向重合问题，它还能解决这个 margin 折叠的这个问题。
那这边下面分析，margin 折叠，刚才是不是已经说过了？ 它会取那个垂直方向，它会取那个较大的那一个。
然后把这个，把它拿过来，好，把它替换掉
OK，好，下面分析这个，box 一宽一百，高一百？
然后加它向下有一个十
然后接下来的话，这个 box 二 box 二的话，这边宽一百，高一百，然后在这边向上有个十
那最终的话，它的这个这个相隔的这个距离是多少？ 是多少？ 是不是就是十？ 为什么？
因为它有一个这个 margin 的这个塌陷，或者说叫做 margin 的折点那这边的话可以干嘛？ 这边的话可以在这个 box 二，在它的这个外面再包含一个。 div，那并且把这个div设置成什么？ 设置成bfc。
那这边来试一下。 这边，外面再包一个div点container，然后接下来把它包含进去。 包含进去之后，然后接下来这边我让这个container成为一个什么？ 成为一个bfc。
那这边就是overflow是hidden那接下来这边下面分析，刷新。 看到没有？ 看到没有？ 这边的话是不是就是解决了这个问题？
这个很明显是不是就变成二十了？ ，变成二十了。 ，说这边哈也可以解决这个问题，就是这个外边距重合的这个问题。 OK，好，这就是关于这个什么是BFC以及BFC的触发规则以及就是常见的使用场景啊这三个部分的知识就介绍完了。
那这三个部分的知识介绍完了，那你回头再来看什么？ IFC GFC FFC，那基本上就是大同小异的。 为什么这么说？ 你 BFC，因为 FC 都是一样的。
FC 是不是叫做格式化上下文？ 什么叫做格式化上下文？ 就是我按什么样的格式来渲染？ 说白了就是我按什么样的格式来渲染。
那前面这个 B 就是 block，是不是按照块儿？ 按照块儿这种格式来渲染。 那你这个 i i 的话，那就是什么？ 是不是就是 inline inline 就是什么 inline 是不是就是行内元素？
也就是说我按照行内元素的规则来渲染这个，就是渲染里面的元素。 那这个 g g 的话就是什么？ g 的话就是这个， grand layout 就是按照网格布局的格式来渲染里面的元素。
然后接下来这边这个 f f c f f c ？
第一个 f 就是。 Flex 就按照什么？ 按照弹性盒子的这个形式来渲染里面的子元素？ 所以你理理解了一个 BFC，那后面的就是大同小异的了。
说白了就是我按照什么样的格式来渲染？ BFC 就是按照块儿，因为 B 就是 block ？ 按照块儿来渲染。 G 的话就是网格，F 的话就是这个弹性盒。
然后 I I 的话就是这个行内？
就这么简单然后这边更多的这个关于格式化上下文的内容，你可以参阅这个 MDN ，我这边有个这个链接，一个是 BFC 的， BFC 刚打开了？ 你把这个可以看一看。 那接下来还有一个是 IFC，这个看到没有？ 行内格式化上下文， inline 这个 formatting context ，把这个可以看一下最后下面分析这个真题。
介绍一下BFC及其应用。 那现在再来看这个题，是不是就很简单了？ ？ 介绍一下BFC，那BFC就是什么？
是独立的布局环境。
然后讲BFC内部的元素布局与外部互不影响，你就把它想象成你家里的一个房间，就这么简单啊
你只要这样子一想，是不是就明白了啊然后讲这边如何触发这个BFC？ 你这边的话稍微列举几种就可以了，你不用全部写完。 你就列举几种，比如设置浮动，overflow 设置为 auto scroll hidden 啊啊 position 啊？ 你也可以说就是 HTML 就是一个天然的 BFC那接着这边常见的应用，常见应用刚刚是不是介绍了那么几条？
解决浮动元素令这个父元素高度塌陷，然后解决什么？ 解决这个非浮动元素啊被浮动元素覆盖，解决这个外边距垂直方向这个重合，就是那个 margin 重合。 ，好，然后这边第二道题介绍BFC、IFC、GFC、FFC，那是不是就是上面这儿？ 就上面这儿，你把它这个大致用这个自己的话，你把它描述一下就可以了，？
它一般BFC它就考你，什么是BFC？ 我看很多面试题都是，什么是BFC？
然后最多再考一下什么？
就是它啊有什么作用？
然后还有就是什么？
还有就是。 ，除了 BFC，他会让你介绍一下 IFC、 GFC 和 FFC，一般就是考察这些。 那下来的话，把这个再看一看，特别把这个 MDN， MDN 这边是不是有两篇文档？ 一个是这个行内格式化上下文，一个是这个会计格式化上下文。
这个就是 BFC，这个是 IFC，那把这两个你把它看一下，本篇就先到这里，再见。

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

- BFC.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[定位总结](/2026/12/05/duiyi/1671-interview-m02-005/) ｜ 下一篇：[CSS属性计算过程](/2026/12/05/duiyi/1673-interview-m02-007/) ➡️ ｜ 返回模块 ｜ 所属合集
