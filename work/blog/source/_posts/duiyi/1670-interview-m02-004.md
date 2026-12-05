---
disableNunjucks: true
title: "浮动"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# 浮动
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 28 分钟 ｜ **篇目**：1670 / 2037

**导语**：浮动——CSS 面试出题率最高的知识点（「清除浮动的方法有哪些」+ 选择题）。本篇讲全：**浮动的出身（文字环绕）与历史使命（布局）**、**三大特性（脱标/贴靠/宽度收缩）**、**清除浮动六种方式的演进（加高 → clear → 隔墙法 → 内墙法 → overflow:hidden → 伪元素清除法）**，以及**浮动的现状：时代的眼泪**。

## 本篇路线

- **出身的背景**：浮动最早为了做**文字环绕效果**（类似 Word 图文编排/报纸）——图片 `float: left`，文字绕着排
- **后来被拿来布局**：HTML 元素要么块级（独占一行）要么行内（不能设宽高）——**没有布局属性可用，浮动就成了布局工具**（两列：48% 左浮 + 右浮；三列：三个 30%，前两个左浮最后一个右浮）
- **历史原因**：**CSS2.1 及之前根本没有布局属性**，直到 CSS3 才有弹性盒/网格——用浮动布局是无奈之举
- **三大特性**：①**脱离标准流（脱标）**——第一个盒子浮动，第二个往上顶（上面空了）②**浮动元素互相贴靠**——一排排贴过去，**宽度不够才换行**（再不够就遮住）③**浮动后宽度收缩**——**块级元素（如 p）本来独占一行，浮动后没设宽度就收缩成内容宽；设了宽度就是设的值**
- **清除浮动 = 清除副作用**：副作用演示——两个 ul 两行导航栏，li 全部 float:left → **第二个 ul 的 li 贴到了第一个 ul 的 li 后面**（贴靠性）
- **清除方式演进**：
  1. **加高法**：给父元素设高度——**高度必须大于浮动子元素（50 关不住 100 的 li）**；核心："有高度的盒子才能关住浮动"；**问题：一般不给父元素设高度（靠内容撑开）**
  2. **clear 属性**：专门清浮动——**left 左侧不允许浮动 / right 右侧不允许 / both 两侧都不允许**；`ul:nth-of-type(2) { clear: both; }`——**缺陷：margin 失效！**（margin-top:100px 无效——**时代的眼泪**，早期 CSS 属性有各种奇怪特性）
  3. **隔墙法（外墙法）**：**两个浮动元素之间插一个空 div，class 设 clear: both**——副作用清掉，**margin 正常**
  4. **内墙法**：**墙修到浮动元素里面**（如第一个 ul 的末尾）——**还能让父元素高度重新撑开**（div 里的 p 浮动后父高消失，内墙法后恢复）
  5. **overflow: hidden**：**给父元素设 overflow:hidden → 形成 BFC（独立渲染区域，不受外界影响）**——它本来是处理溢出内容的，属于"顺便能用"
  6. **伪元素清除法（万能清除法）**：**核心 = 为父元素"设置"一个尾元素 = 无形修墙**——`ul::after { content: ''; display: block; clear: both; }`——**目前最流行**
- **总结回顾**：加高法 → clear（margin 失效）→ 隔墙法 → 内墙法 → overflow（形成 BFC）→ **伪元素清除法（主流）**——这么多方式，**都是时代的眼泪**
- **浮动的现状**：**除非维护要兼容 IE6/7 的老项目，现在布局不再用浮动**——**浮动压根就不是做布局的**；**现在用弹性盒/网格布局**（水平/垂直居中轻松实现，不用再算像素）；**浮动如今基本只剩文字环绕**——而"文字环绕"这种九十年代的设计，现在没几个设计师会做
- **真题收口**：「清除浮动的方法」= 加高 / clear / overflow:hidden 形成 BFC / **伪元素清除法（主流）**；选择题：**空 div + clear:both（隔墙法）✓、clear 属性 ✓（专门清浮动）、overflow:hidden ✓（形成 BFC）能清除；hover 伪选择器 ✗ 与清浮动无关**

## 正文

### 一、浮动的出身与三大特性

**出身：文字环绕**。img 设 `float: left`，后面的文字就绕着图片排——Word 图文编排、报纸排版的效果。

**后来被挪用做布局**——因为那个年代（CSS2.1 及之前）**没有布局属性**，元素要么块级独占一行、要么行内不能设宽高。两列、三列布局都能用浮动拼出来（如三个 30% 的列，前两个左浮最后一个右浮）。

**三大特性**：

1. **脱标**：浮动元素脱离标准流，**原位置空出来，后面的标准流元素往上顶**
2. **贴靠**：浮动元素之间一排排互相贴靠，**宽度不够才换行**，还不够就遮住
3. **宽度收缩**：**块级元素浮动后，没设宽度就收缩成内容宽**（p 元素原本占满一行，浮动后只剩文字那么宽）；设了宽度就按设的来

### 二、副作用与清除方式演进

**副作用**：两行导航栏各自一个 ul，li 全部 float:left——**第二行的 li 贴到第一行 li 后面去了**（贴靠性）。怎么治？一条演进线：

**① 加高法**——给父元素设高度，把浮动"关"在里面。**高度必须大于浮动子元素**（50px 关不住 100px 的 li）。核心：**有高度的盒子才能关住浮动**。问题：**实际开发一般不给父元素设高度**（都靠内容撑开）。

**② clear 属性**——`clear: left / right / both`，表示哪边不允许有浮动元素：

```css
ul:nth-of-type(2) { clear: both; }
```

**缺陷：margin 失效**——第二个 ul 的 margin-top:100px 直接无效（**时代的眼泪**：早期 CSS 属性设计不周全）。

**③ 隔墙法（外墙）**——两个浮动块之间插一个空 div：

```html
<div class="clearfix"></div>   <!-- .clearfix { clear: both; } -->
```

副作用清掉，margin 也正常——很长时间大家就这么干。

**④ 内墙法**——墙不修在中间，**修到浮动元素里面**（如第一个 ul 的末尾）。好处：**父元素高度能重新被撑开**（子元素浮动导致父高坍塌的问题一并解决）。

**⑤ overflow: hidden**——**父元素形成 BFC**（一块独立渲染区域，内部布局不受外界浮动影响）。overflow 本职是处理溢出内容，这里属于"顺便能用"。

**⑥ 伪元素清除法（万能清除法，当前主流）**——**用 ::after 无形地"修一堵墙"**：

```css
.clearfix::after {
  content: '';
  display: block;
  clear: both;
  /* visibility: hidden; 也可加 */
}
```

不写任何多余 HTML，加个 class 就解决——**这就是现在清浮动的标准姿势**。

### 三、现状与真题

**这一整条演进线，全是时代的眼泪**。现在：

- **布局不用浮动**——有弹性盒（flex）、网格（grid），水平/垂直居中轻轻松松，不用再手算像素
- **浮动的本职是文字环绕**——而这种 90 年代的排版设计，如今几乎没人用
- 除非**维护要兼容 IE6/7 的老项目**，否则新项目基本见不到浮动

**真题答法**：

1. 「清除浮动的方法有哪些」——加高法、clear 属性、overflow:hidden（形成 BFC）、**伪元素清除法（主流，重点答）**，还能补充隔墙法/内墙法体现理解深度
2. 选择题「以下能清除浮动的是」——**空 div + clear:both（隔墙法）✓、clear 属性 ✓、overflow:hidden ✓**；**hover 伪选择器 ✗**（和清浮动毫无关系）

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好，本篇的话，看一下这个浮动。 这个的话，基本上是就是你面试的时候，在那个 CSS 这个相关的题目里面，出现几率很高的一个这个题目。 比如说你看这边，这个问你清除浮动的方法有哪些？ 还有就是这里，这里的话是一道选择题，以下选项啊能够清除浮动，相当于考察的也是清除浮动？
A、B、C、D 四个选项那这边的话，就会来看一看关于这个浮动，所需要知道哪些东西。 那首先第一个，第一个的话就是关于这个浮动它出现的背景。 最早这个浮动它出现的背景是什么？ 最早它出现的背景，它其实是为了做这个做文字环绕效果。
什么意思？ 就是让的这个文字环绕着的这个图片，有点类似于就是那个Word里面。 ，都用过 Word？ Word 里面然后有个这个图文编排的这个效果。
比如说，你看我这边有个例子，把这个例子把它看一下我把这边的话 HTML 结构，把它粘过来然后 CSS ，CSS 没什么，CSS 就是 container 设了一个宽，设了一个 border然后这边替换一下，OK 格式化一下然后接下来的话，回头下面分析刷新。 ，你可以看到最外层是我的 container ，就这个黑框是我的 container。
然后接下来这边的话有一张图片，然后接下下面有一段文字
那为什么这个文字显示在图片下面？ ，这个其实都知道为什么？ 因为它是一个什么？ 它是不是它是一个这个会计元素？
这个 p p 元素它是一个这个会计元素，它会独占一行。 那这个浮动的这个浮动的出现。 最早就是为了什么？
为了做这个文字环绕，就是我这个图片在这儿，好，我的文字从哪儿开始？ 我文字从这儿开始，看到没有？ 从这儿开始，就有点类似于那个报纸，报纸，比如这边一张图片，然后加这个内容，这边是内容，那下面没有图片之后，内容就从这儿开始那这个怎么做？ ，这个很简单，这个的话你只需要设置这个图片浮动即可。
比如说这边，来设置一下这个图片，这边的话。 Image, image, float left. Okay,好回来，然后进这边来看一下，刷新，看到没有？ 这边是不是就是实现了一个文字环绕？ 这个文字是不是就环绕这张图片了？
称之为这个文字环绕效果，其实就是那个Word，用Word应该就是应该是见过这种效果的。 所以的浮动的话，其实最早就是做这个事情的。 明白不？ ，最早就是做这个事情的。
然后后面，后面的话，然后到了后面，然后发现什么？
发现就是我，比如说我就是使用这个 HTML 里面的这个元素，那个 HTML 里面的这个元素，它要么是行内元素，要么是块级元素。 你这样子你是没办法写网页的？ 你要么就是块级独占一行，要么就是行内，行内又不能设置宽高。 那怎么办？
那后面慢慢的就发现了浮动，我可以使用浮动来进行这个页面的布局，所以这边的话就是后面的话就不仅仅是做这个文字环绕了，后面这个浮动使用的这个范围它就扩大了，它就拿来干嘛？ 它就拿来进行这个布局。 比如举个例子，比如说这边，这边是使用这个浮动来实现这个两列布局。 我这边把这个 HTML 结构我把它拿过来把它放到这里面。
OK，好，下面分析，这个很简单。 这边的话就是有一个标题，那像这边是不是有一个这个DIV？ 这个DIV里面呢有有个标题，有一段文字。 那像这个DIV，这个DIV里面有一个这个标题，有一段文字然后接下来现现在的话它是这个样子的那接下来的话这边来设置，这边呢把这个样式设置一下。
来到这边儿，上面不删它啊下面分析这边的话，就是给 body body 设置了一个整体的宽度百分之九十，然后加最大的这个宽度九百，然后接下这边第一个第一个的话宽度是百分之四十八，你注意这边它我让它干？ 我让它是不是左浮动？
然后接下第二个第二个我让它干嘛？
第二个我让它右浮动。 ，从而的话，这边就实现了，看到没有？ 是不是两列布局？ ，这边呢就使用这个浮动，实现了两列布局啊那比如说你要实现这个三列，三列布局，那很简单，你这边比如再添加一列，比如说在这边再添加一列，在这个位置，这边这个是第一列，这里是第一列？
这边是。 第二列，然后接下来这边再来第三列，好，然后第三列之后，然后接下来这边来设置一下，这边的话，div，然后 nth，这边就 last child，nth ，这边就那个，就 nth 这个 of type，然后第三个，好，我这边怎么设置？ 我这边的话，我就设置这个是百分之，比如说这个是百分之三十，这个的话是百分之三十。
然后加这边的话，它也是左浮动然后加这个，这个呢百分之三十，然后这个的话右浮动，右浮动，float right，看到没有然后加这边，来刷新一下，刷新一下，你看这边是不是就是实现了一个三列布局？
当然你这边呢可以把这一列，你通过这个，比如说就把这一列这一列的话，通过设置这个 margin ，稍微这个间隔，稍微调整一下，那这边的话就确确实实的使用这个浮动，是不是来进行了的页面布局？ ，为什么会使用这个浮动？ 原因很简单，因为最早的时候没有布局的元素，你没有布局的元素，最早的话，的这个 CSS 功能还没那么强大。 ，最早的话想着就是的这个网页，网页最多显示一下什么？
就显示一下图文就可以了，图片和文字。 没想到会显示这么多的东西。 你看现在 CSS 三发展？ 各种各样的什么动画，这些根本就没有想到这些东西。
所以最早的话就根本就没有往布局那么想。 最早的话，在这个 CSS 二二点一之前，包括这个二点一，其实就没有布局的属性。 直到这个 CSS 三出来，才有这个什么弹性盒布局。 网格布局，才有这些东西，明白没有？
所以为什么最早会使用这个浮动来这个布局？ 它其实是有历史原因的，有历史原因那这边的话，已经知道这个浮动确实是可以实现布局的那接下来继续往后面看。
接下来的话，认识到浮动可以布局，接下来就要看一下关于浮动的一些特性，它有哪些特性下面分析，在上面已经实现了两列布局和三列布局，可以看出浮动确实可以拿来布局
接下来下面分析它有哪些特性
## 首先，第一个特性，第一个特性就是什么？
第一个特性就是它会脱离标准流。 ，这个的话，其实很多是知道的？ 这个，我在讲其他课的时候，其实也是穿插着啊说了这个浮动脱标的这个事情。 比如我这边有两个 DIV。
有两个 div 之后，然后接下来这边我把这个样式我把它设置一下，好，然后这儿到这儿替换一下，好，这边我先不设置浮动，好，这边的话这个有一个 one one 就是第一个盒子，第一个盒子宽高八十，然后加这边红色，第二个宽高一百五蓝色，好，然后接下来这边呢来刷新，好，正常情况下是不是都在标准流里面？ ，所以说这边的话，这个是第一个盒子，这个是第二个盒子然后接下来这边一旦我设置第一个盒子，我设置它为浮动，我设置它为浮动之后，它就会干嘛？ 它就会脱离标准流。 那既然它脱离标准流了的话，它是不是就是就空了？
它的下面就空了，那自然而然第二个这个 DIV 是不是就会往上走？ 所以说这边的话，你就会看到这个现象刷新，看到没有？ 为什么这个蓝色往上走了？ ，因为它这个蓝色的上面已经没有这个东西了，因为我这个红色的这个我已经脱标了，脱离标准流了。
你可以把它理解成它浮动起来了，就浮起来了。 这是这个第一个，第一个特性它是会脱标的啊然后接下来的话，下一个浮动元素它是会互相贴靠的。 比如如果有多个浮动元素，那么他们会干嘛？ 他们会相互的这个贴靠。
如果宽度不够。
然后它才会干嘛？
才会重启一行。 比如说这边举个例子，比如这边让这个蓝色这个也让它浮动，然后接下来的话这边一刷新，看到没有？ 这里一刷新你就会发现这个蓝色的DIV是不是靠到这个红色DIV的后面了？ ，这个的话就是浮动的这个相互的这个贴靠性。
比如我如果下面还有一个DIV，然后我也设置这个DIV也是浮动，那接下来它就会贴到。 贴到这个 div 后面，它这个相互贴靠。 但是如果你的宽度不够，什么意思？ 比如说我这边的话，我把这个宽度我设置一下，我设置成宽度设置成多少？
设置成一千，设置成一千然后现在这边刷新，好，你看现在是不是贴靠？ 但是我一旦我把这个宽度降低，看到没有？ 为什么它跑到下面去了？ 因为你上面这一排这个宽度干嘛？
是不够了？ 所以说我这边的话，就只有重新跑到下面去。 下面如果也不够的话，它这边的话就，它就不，它也不会再跑了。 这边就遮住了，这边比如说还不够，它就遮住了。
OK，好，这是这个啊浮动的第二个特性，浮动元素它会互相的贴靠啊然后接下来下一个下一个就是什么？ 下一个就是关于浮动，当你一个元素浮动之后，它宽度会进行一个收缩。 ，这个特别是这个快捷元素的时候特别明显。 比如我举个例子，比如我这边有个 P，P 元素默认它这个是独占一行。
，要五个就可以了。 比如这个 P 元素，P 元素默认是独占一行，所以说这边给这个 P 元素，给它设置这个背景颜色的时候，比如背景颜色为 red，你会发现它是什么？ 它是占满的？ ，它是占满的那我这边的话，我一旦我设置它浮动，float left，我设置它浮动，然后我这个 p 元素本身我又没有设置什么，是没有设置宽度？
所以我这边设置这个浮动之后，你会发现它这边的话，这个宽度它就收缩了，就收缩了。 当我如果我给它设置了宽度，那接下来它浮动的话，我设置的是多少，就是多少，这个它不会变，看到没有？ 我设置了多少就是多少，但前提，但是如果你没有设置这个宽度，那它的以前它是独占一行，那么现在的话它就会干嘛？ 它就会进行一个宽度的收缩，它就会进行一个收缩，就变成是不是这个样子？
这个的话就是关于这个浮动它的一些特性，好，然后关于浮动的话，其实面试的时候啊问的更多的是什么？ 问的更多的就是这个，问的更多的就这个。 清除浮动，你如何来清除浮动？
那有的可能就要问了：，为什么要清除浮动？ 你都设置了浮动了，我干嘛要去清除呢这里所说的清除浮动，其实指的是清除它什么？ 清除它所带来的副作用！ 它所带来的副作用，它带来了什么副作用呢这边举个例子，比如说这边，比如说这边观察到我这边是不是有两个 UL？
这边的话，第一个 UL 它是一个无序列表，第二个 UL 啊也是个无序列表。 那这两个 UL 它是干嘛的？ 两个 UL 我要做这个两行导航栏，比如说这个第一个 UL，然后这样我要做成第一行，第一行导航栏。
然后接下来第二个 UL，第二个 UL，然后这样我要做成第二行导航栏那这边的话你就会想着怎么做呢我这边，我设置这个 li 元素浮动就好了
你自然而然你会想到我设置这个力元素 float left，但是你这边你看一下，刷新，刷新，你会发现什么？ 导航栏一二三，然后接下来第二个鱼尾二的这个力，它也干嘛了？ 它是不是也贴靠到第一个导航栏的力的后面了？ 为什么？
原因很简单，刚才说了这个浮动是不是它会有这个贴靠性？ 就刚才讲的那个第二点。 浮动元素会干嘛？ 是互相贴靠？
所以你会发现这边的话，我第二个 UL ，本来 UL 它是块级元素？ 那这样我设置力的时候，你会发现，第二个 UL 的这个力，它会贴靠到什么？ 贴靠到这个第一个 UL 的力后边，好，那我这边的话还是用这个吧，还是用我这边的这个吧。 我这边呢就是稍稍微设置一下宽高，其实也没设置什么，设置一下宽高，然后设置一下。
背景颜色，用我这个看着要稍微舒服些。
然后刷新，看到没有？
它这边它就是变成这个样子了。 所以说这个就是什么？ 这个其实就是浮动的副作用。 ，浮动的副作用就是我第二个导航栏，由于的这个浮动它有这个贴靠性，浮动元素它会相互贴靠，所以接下来第二个 U A L 里面的 li，因为设置它浮动，所以它就会去追第一个 U A L。
后面的这个力，因为两个都是浮动？ 它会进行一个贴靠。 那么如何来清除这个副作用？ ，下面分析，这里就有一些方式了。
## 首先第一个，如何清除？
第一种方式，给副元素设置一个高度即可。 ，比如说我这边我给这个 U A L U A L 是不是他们的这个副元素啊我这边，我给 U A L 我设置，比如说高度。 高度五十，你看我这边是不是给 ul 设置了一个高度啊然后接下来的话，这边刷新，搞定没有？ 是不是就搞定了？
这就是第一种方式，你给父元素设置高度。 但是这个这种方式的话，其他倒是没有什么，但是关键就是哦，这里还有一个知识点，就是你给父元素设置高度的时候，这个高度你一定要大于什么？ 大于这个浮动。 的这个子元素的高度，你这样子才关得住浮动。
这边的话，有个比较通俗的话，就是你给它设置这个高度之后，其实就是把这个浮动的元素关在里面了。 但是你这边，如果你这个高度啊比这个比如力元素小，那它就关不住。 比如说这边下面分析，这边你设置是五十？ 那像这边的这个高度，设置为这个一百这边下面分析，刷新。
看到没有？ 是不是还是有这种贴靠性？ 所以这边的话，你就一定要注意，就是你这边设置了这个高度，一定要大于这个子就是浮动的子元素的这个高度。 OK，好，这种方式的话没有什么其他的问题。
但其实的话，有一个就是一般来讲的话，盒子的高度它是什么？ 它是被内容撑开的？ 你想想，一般的话，是不会给父元素。 设置这个高度的，很多时候父元素的高度是什么？
是被内容撑开的。 那这种时候又该怎么办？ ，这种时候又该怎么办？ 这个时候的话就会有一个叫做这个 clear 的属性，这个属性的话就是专门用来清除浮动的。
你定义了这个属性之后，这个属性的话就代表哪一边不允许出现浮动的元素？ 比如你看它的取值，比如 left。 left的代表就是左侧不允许浮动元素，然后接下来这边right，right就代表比如右侧不允许出现浮动元素。
然后接下来一般设置的值是什么？
一般设置的值是这个both，就是左右两侧都不允许出现这个浮动啊的这个元素那接下来的话就使用这个clear，下面分析怎么用。 这边的话。 ，这边给这个 UL 第二个 UL 这个 UL 加了一个这个类，这个 two，然后加这边这个点 two 里面是不是就是 clear left来来试一试这边呢可以直接这个样子，就是 UL，然后 NT H，然后 of type 二？
然后设置它 clear boss格式化一下下面分析好不好使？
刷新是不是搞定了？ 搞定了有的就会说，这种方式很好，直接就搞定了，那就完事儿了。 ，但其实这种方式也有缺陷，也有缺陷。 有什么缺陷？
下面分析浮动的副作用确实清楚了，但是，你的 margin 属性也失效了。 比如说这边，来试一下，这边 clear box，然后接下来的话，这边 margin top，设置一个一百下面分析好不好使？ 刷新，刷新，你会发现什么？ 是没有 margin ？
我比如说我要和第二个导航栏，我要稍微隔开一下，你会发现隔不开了，隔不开了，我的 margin 失效了。 ，所以说这个的话，其实也不是最终的解决方案。 那接下来继续来演变，继续来。
然后后面出现了一种什么？
后面出现了一种叫做隔墙法。 什么叫做隔墙法？ 隔墙法的核心思想就是在两个浮动元素之间。 添加一堵墙，那什么叫做一堵墙？
其实就是一个空的DIV，一个空的DIV。
然后在这个空的DIV上面设置什么？
设置clear box，看到没有？ 空的DIV，你左右都不允许有浮动的元素，从而实现什么？ 从而就是清除这个浮动的副作用。 那下面分析好不好使？
那这边的话就是搞一个这个DIV，搞个DIV，这边给一个class。 这个叫做 clear fix然后接下来这边，就是 clear fix 格式化一下然后接下来的话，先把这个去除掉然后这样这边下面分析刷新，是不是仍然是 OK 的？ 仍然是 OK 的，仍然是 OK 的话，然后接下来就要测试什么？ 就要测试这个 margin 好不好使。
所以这边呢就是 ul。 nth of type 二，好，这边呢就是 margin top 格式化一下，好，然后下这边刷新，margin 是不是也是正常的？ margin 也是正常的，很好，那看上去的话，这个隔墙法就完全 OK 了，它既清除了这个浮动的这个副作用。 同时，这个 margin 是不是也是正常的？
所以很长一段时间的话，确实就是这么来做的。 我中间的话，我给它添加一个这个空 div，这空 div 主要就是拿来干嘛的？ 主要就是拿来清除浮动的。
然后后面的话，慢慢又衍生出了一种什么？
又衍生出了一种叫做内墙法，内墙法。 我不把墙修在哪里？ 我不把墙修在这个，就是两个浮动元素之间，而是干嘛？ 把这个墙修到这里面。
比如我修到第一个元素的里面，看到没有？ ，我把这个墙，这个是的墙？ 这个墙的话，我修到这个 UL 的里面，而不是说修到两个 UL 的中间，这个叫做内墙法。 ，通过这种内墙法，它也可以干嘛？
它也可以就是清除这个浮动的这个副作用。 这边此处看一下，刷新，刷新，看到没有？ 是不是 OK 的？ ，这种内墙法也是OK的。
OK，好，然后接下来后面，这边你可以把这里看一下。 这里我主要是指，就正常情况下，你这个没有高的这个复元素，你的子元素一旦浮动了，高度也就没有了。 这个应该是知道的。 比如我这边的话，这个DIV下面有个P，P的话我设置这个宽高都是一百，然后加这边背景颜色给了一个红色，是不是？
这个是我的P，好，那加这个DIV，这个DIV是没有高度的。 只给了个背景色，是这个绿色。 那这个 DIV 的高度完全是靠谁？ 是不是靠这个？
靠这个 P 是不是给它撑开的？ 但是一旦设置这个 P 元素为浮动之后，它干嘛？ 它脱标了，脱标了。 这个副元素，这个副元素高是不是也消失了那我这边，我就使用这个内强法，看到没有？
内强法。 那这边的话，你可以看到，这边副元素它重新就干嘛了？ 重新这边这个高度是不是就出来了？ 那下面的话就是刚才那个。
使用内墙法清除那个浮动，其实就是刚才写的那段代码。 这边是不是OK了？ OK，好，然后接下来后面的话，然后接下来这边再介绍一个什么？ ，使用这个 overflow 属性，使用这个属性本来是用来处理什么？
本来是用来处理这个溢出内容的显示方式的。 比如我一个容器里面我的内容很多，那我这边的话可以设置这个 overflow，溢出的内容你显不显示？ ，如果你是要显示，然后接下来怎么显示？ 是不是要出现这个进度这个滚动条之类的？
但是，你给父元素添加了 overflow hidden 之后，这个父元素它会形成一个什么？ 它会形成一个 BFC。 ，这个的话我有一个小节专门讲这个 BFC，你可以去看一下。 这个其中一种方式就是通过添加 overflow hidden，它这样子你一添加之后，父元素就会形成一个 BFC。
BFC它就是一块什么？ 独立的显示区域，它是不受外界影响的。 所以通过这种方式的话，也可以去除浮动。 比如说这边下面分析，回到这边，这边也不修墙了？
不修墙了，然后，这个也不要了。 回到最初的样子，刷新，是不是这个样子然后接下来的话，这边设置这个 UL UL。 Overflow hidden,看到没有？ 当你设置了这个UI Overflow hidden之后，它就是一个什么？
它就是一个独立的，它就会形成一个BFC，它就是一块独立的渲染区域。 既然它是独立的这个渲染区域，它会不会受到其他的影响？ 这不会。 那这个也是一样，这个你变成一个BFC之后，它也不会受到这个其他的影响。
那这边下面分析。 刷新是不OK了？ 那这样下面分析那个高度，比如说这边UL NT H NT H of type二，然后Margin Top一百，好，然后加这边刷新一下，看到没有？ 是没有问题。
所以这个的话就是通过这个Overflow Hidden，通过一个这个BFC的形式。 ，给副元素形成一个 BFC，从而来清除这个浮动的这个副作用啊然后后面，然后到目前的话，目前最流行的一种方式是什么？ 通过这个尾类，尾类清除法，这是目前最流行的一种方式。 尾类清除法它的核心思想是什么？
它的核心思想是为副元素设置一个尾元素。
然后这其实就是无形的添加了一堵墙
然后接下来，在尾元素中设置一系列的这个属性，比如下面分析，比如这边点万是哪个？
是不是这个 UL？ 这个 UL，然后加这边 after after 是不是就是这个 UL 的后面？
然后加我这边设置了一个什么？
Content 是空，然后加这边是什么？ 是 Clear Box？ 那 Visibility Hidden这边来试一下嘛来到这边，把这个去除。 这个去除现在它是不是就是又是回复到刚才的那种情况回复到刚才那种情况之后，然后接下来的话这边 UL 然后 NT H of type 一，然后接下来的话这边 After 然后设置这个，把这个去了，OK？
通过这个尾类这边 after 相当于在这个第一个余尾儿后面，是不是添加了一个元素？ ，这个尾元素。
然后接下来这边的话，通过这个 clear boss这边来试一下刷新，看到没有？
是不是 OK 的？ OK 的？ 这边这个 margin top 是不是也是完全正常的？ ，所以说你看这边，现在最流行的其实就是这个尾类清除法，通过这种方式来清除浮动。
那这边的话，整个这个清除浮动的这个方法，你这边再来回顾一遍。
## 首先，第一个介绍的是什么？
第一个介绍的是不是加高法？ 是不是给这个父元素设置一个高度？ ，注意就是父元素设置高度的时候，这个高度值一定要大于这个浮动的这个子元素，这样才能关注浮动？ 第一个是加高法，它的核心思想就是什么？
核心思想就是这里我加粗了的，你看一下，就如果。 一个元素要浮动，那么它祖先元素一定要有高度，有高度的盒子才能关注浮动，这是加高法。 但加高法的话有问题，就是什么？ 一般不会给元素设置这个高度，很多时候高度是靠内容撑起来的，然后后面就出现了这个 clear 属性，clear 属性就是专门清除浮动的。
但是，使用这个的话，它有一个缺点就是什么？ 是 margin 是不是失效？ 当然，有的可能会问，它为什么失效了？ 为什么失效了？
这个的话其实就是时代的眼泪了，这个真的就是时代的眼泪了。 ，这个就是在以前，以前的话，这个，在设置这个 CSS 属性的时候，它很多的话就会有一些这个奇怪的特性。 它不像现在，现在的话，你比如说发布一个新的 CSS 属性，它考虑的是很周全的？ 考虑的很周全，每个属性，然后接下来它是会有什么样效果？
经过反复测试。 但最早的时候不是，最早的时候很多 CSS 属性它其实是有一些问题的，明白吧然后接下来的话，这边这个后面出现了什么？ 出现了这个隔墙法，就是什么？ 中间添添加一个这个空的 DIV，那这个 DIV 是不设置 clear both？
然后后面又是什么？
后面又是内墙法，内墙法就是把这个墙修到哪里？ 是不是修到你这个？ ，这怎么多一个修到你的这个，比如说你这个浮动元素的，是不是里面？ ，对的，对了，修到你这个浮动元素的，是不是里面然后接下来后面又出现什么？
后面就是通过这个 overflow 这个属性，这个属性，这个属性的核心原理是什么？ 核心原理是不是形成一个 BFC？ BFC 它是一块独立的渲染区域，它是不会受到外界的这个影响然后加上后面最后是什么？ 后面就是这个尾类清除法，这个也是目前最流行的这个浮动清除方式。
它其实也是干嘛？ 其实也是在修墙？ 我通过这个尾类啊尾元素，通过尾元素的话，其实就在它后面添加了一个这个元素。 这个元素的话，然后加上我设置 clear boss，是不是也是无形的修了一堵墙？
看到没有？ 所以这个的话，就是关于这个清除浮动方式其实是很多的。 ，方式是很多的，所以他这边，他喜欢考你，就是这个清除浮动有哪些方式？ 他喜欢考你这个啊那现在最后来看一下关于这个浮动的这个现状。
上面介绍了很多这个清除浮动的这个方法，一会儿这个外墙法，一会儿内墙法，一会儿又 over flow 形成 b f c？ 一会儿又什么？ 一会儿又这个伪元素。 其实这些为什么会有这么多方法？
其实这些的话，其实都是时代的眼泪。 ，你看我这边写的都是时代的眼泪，就是以前的话，它的这个属性它会有各种各样的问题，包括在学习的时候，理解上面也会有各种各样的，就是非常难理解，非常难理解。
然后目前来讲的话，除非你要考虑这个古老的 IE 六 IE 七，否则的话你这个布局，比如要开始布局，还会用浮动吗？
不会再用这个浮动了，不会再用浮动，这个浮动已经成为过去了。 ，为什么？ 因为浮动它压根儿就不是做这个布局的？ 现在布局的话，有更好的布局属性，有弹性盒，有这个网格布局，可以用这些东西来布局。
然后接下来很方便的实现这个什么垂直，就这个呃水平居中，垂直居中，这些很方便就实现了
你看，你以前用这个浮动好麻烦？ 我要实现一个这个水平居中，然后下这边还要去算，算这个多少像素。 那叫垂直居中也是，还要去算，就很麻烦，终其原因是为什么？ 终其原因就是因为它本来就是拿来做这个文字环绕的，所以说现在这个浮动的话，它的这个用武之地也仅仅就是文字环绕效果。
你如果要做文字环绕，那你可以用这个浮动？ ，那你如果不做这个文字环绕的话，那这个浮动压根现在就啊用的越来越少，基本上就不怎么用了？ 你看现在我这我最后我写了一句。 就是像这个文字环绕，这种九十年代看着还不错的设计，你现在的话又有几个设计师会这样设计网页？
除非你那个网页是有点类似于那种报纸，模仿那种报纸报刊的，那可能会有这个文字环绕效果。 不然你正常的网页现在谁还给你设置这个文字环绕？ 所以你这浮动现在基本上就是用的越来越少，除非你是维护这个老的项目，它可能用的是这个浮动啊 这个就是关于浮动的现状啊然后最后的话，下面分析关于这个真题的这个解答首先清除浮动的方法，那你听了上面的话，那清除浮动的方法是不是就很多？ ？
通过可立儿来清除，给浮动的元素设置高度。 那加这边还有一些其他的方法。
然后加这边 overflow hidden 是不是形成 BFC？
然后加这边万能清除法这个伪类？
这个是现在的主流方法。 ，好，下一个第二题，以下选项能够清除浮动？ 下面分析，首先空 DIV，这是不是就是那个隔墙法？
然后加这个 hover 为选择器，这个是不是和这个是不是没有关系？
所以这道题就选 B ，然后加 CC clear，clear 是不是专门清除浮动的？
然后加 D overflow，overflow 是不是设置为 hidden 的时候形成这个 BFC，从而清除这个浮动的副作用？
OK本篇的话，时间比较长，都讲了半个小时了本篇的话，其实主要就是讲一下这个关于这个浮动。 这个浮动虽然现在它用的越来越少了，或者甚至说就压根就没人用了，但是这个东西呢又不能不讲。 为什么？ 因为它面试会出现，面试的时候他喜欢问一下你关于浮动的这个内容，说这个浮动的话还是得讲下来的话，把这个浮动啊自己可以看一看，那接下来自己的话用一用，本篇就先到这里，再见。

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

- 浮动.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[隐藏元素方式总结](/2026/12/05/duiyi/1669-interview-m02-003/) ｜ 下一篇：[定位总结](/2026/12/05/duiyi/1671-interview-m02-005/) ➡️ ｜ 返回模块 ｜ 所属合集
