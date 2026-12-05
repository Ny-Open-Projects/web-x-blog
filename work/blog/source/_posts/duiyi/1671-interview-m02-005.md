---
disableNunjucks: true
title: "定位总结"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# 定位总结
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 24 分钟 ｜ **篇目**：1671 / 2037

**导语**：CSS 定位总结——覆盖三道经典面试题：**position 属性介绍 / position 有哪些值各自用法 / 相对、绝对、固定定位的区别**。先分清一个概念：**定位是定位、布局是布局**；再逐个吃透五种定位方案的特性与参考点，**绝对定位的参考点（页面左上角 vs 首屏窗口、bottom 的特殊性）是面试题套面试题的重灾区**。

## 本篇路线

- **定位 ≠ 布局**：布局针对整个页面（两栏/三栏），**定位针对某一个元素**（把它定在哪里）
- **五种定位方案**：static / relative / absolute / fixed / sticky（CSS3 新增）
- **static**：标准流，不受 top/bottom/left/right 影响
- **relative**：不脱标、**偏移方向与设置值相反**（left:50 向右移）、作用=微调+子绝父相参考
- **absolute**：脱标、参考**离自己最近的定位了的祖先元素**、**display 变 block**、参考点是页面左上角而 **bottom 参考浏览器首屏**
- **fixed**：特殊的绝对定位，脱标、位置不随滚动变（两侧广告）
- **sticky**：父元素 overflow 必须 visible、父元素要够高、**必须设 top/right/bottom/left 阈值之一才生效**（Can I Use 查兼容）

## 正文

### 一、静态定位 static

就是标准流：块级元素独占一行、行内元素共享一行，**不受 top、bottom、left、right 影响**。div 一个占一行，两个 span 共享一行——没什么好说的。

### 二、相对定位 relative

**相对于自己原来的位置偏移，不脱离标准流**。三个 div（one/two/three，宽高 100），给 two 设 `position: relative; left: 50px; top: 50px`——**它往右下偏移**。

**为什么方向"反着"**：设置的 left/top 指的是**它之前在标准流里那个位置**到现在的距离——left:50 就是"原位置在你左边 50px"，所以盒子往右移 50。**记住：显示的偏移方向和设置方向是反的**。

**两个必须记住的点**：

1. **相对定位不脱离标准流**（原位置还占着，后面的元素不动）
2. **作用有两个**：①微调元素上下左右；②**给绝对定位当参考——子绝父相**（父元素 relative 不脱标，子元素 absolute 随便定位都参考它）

### 三、绝对定位 absolute

**把位置写死（left/top/right/bottom），相对"离自己最近的、定位了的祖先元素"偏移**。使用后**脱离标准流**：把 two 从 relative 改成 absolute，three 立刻上移补位——像水流，挡着的木头拿走了自然冲过去。

**细节一：脱标后 display 变成 block**。验证：span 是行内元素默认不能设宽高，给它加 `position: absolute; left: 50px; top: 50px` 再设宽高 100——**宽高生效了**，说明 display 已变 block。

**细节二：参考点（重点）**：

- 没有定位了的祖先时，用 top/left 定位 → **参考点是页面左上角，不是浏览器窗口左上角**
- **用 bottom 描述 → 参考浏览器首屏窗口的下沿，不是页面左下角**

**爱立信 2014 校招题**：浏览器窗口高 600，页面已卷动 200px，div 宽高 100、`position: absolute; bottom: 200px; left: 200px`，画出盒子位置。易错点：①以为参考页面左下角；②以为参考当前视口左下角但**忘了页面已经卷动 200**。正解：bottom 参考的是**首屏窗口**的下沿往上 200——卷动不影响它（盒子滚到哪都钉在首屏那个位置）。

**细节三：最近的定位祖先**。one(200) > two(100) > three(50) 层层嵌套且都 absolute：three 的参考点是 **two**（离它最近的定位了的盒子，**注意是祖先元素不是父级**）。把 two 的定位去掉（改用 margin 偏移）：three 的参考点立刻变成 one——**你没定位，就不配当参考点**。

**子绝父相的原理**：父元素 relative（不脱标，页面结构不变），子元素 absolute 参考父元素 **border 内侧的左上角**——这是标准套路。

### 四、固定定位 fixed

**看作一种特殊的绝对定位**：同样脱标，特殊在**位置固定**——页面无论怎么滚动，盒子不动。典型应用：网页两侧广告。`position: fixed; left: 200px; bottom: 200px` + body 高 5000px 实验：随便滚，盒子始终钉在原地。

### 五、粘性定位 sticky（CSS3 新增）

兼容性到 **Can I Use（caniuse.com）** 查，现在大部分浏览器已支持。规则：

- **父元素的 overflow 必须是 visible**（hidden/auto 父元素没法滚）
- **父元素高度不能低于 sticky 元素的高度**
- 父元素没设定位 → 相对 **viewport（视口）**定位；否则参考定位了的父元素（和 absolute 一致）
- **必须设定一个阈值（top/right/bottom/left 四者之一）才生效**

实验：body 高 5000px，nav 导航栏 `position: sticky; top: 20px`。不设阈值：正常滚走；设了 20：**往下滚到距顶还有 20px 时吸住不动**，继续滚超过阈值区域后恢复随页面走；往回滚到阈值处又定住。导航吸顶就是这个方案。

## 本篇要点

- **定位针对单个元素，布局针对整个页面**——别混
- **五种**：static 标准流 / relative 不脱标可偏移 / absolute 脱标 / fixed 脱标钉死 / sticky 阈值吸附
- **relative 偏移方向与设置相反**；作用=微调+子绝父相
- **absolute**：脱标、display 变 block、参考**最近定位祖先**（无则页面左上角）、**bottom 参考首屏窗口下沿**（校招题陷阱）
- **fixed**：特殊绝对定位，不随滚动
- **sticky 三条件**：父 overflow visible、父够高、**必须给阈值**；未设定位父元素参考 viewport
- 答面试题：报五种方案名+各自特点即可

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇的话，下面分析这个定位。
## 首先的话，还是这边嗯经典的这个面试题，我这边罗列了几道
## 首先第一个，介绍下 pos 这个 position 属性啊
然后第二个 position 属性它有哪些值？
然后各自的用法是什么？
然后接下来这边相对定位、绝对定位、固定定位，它们有什么区别？
那么这么几道面试题的话，考察的都是一个东西。 这就是这个定位，所以说这边的话，专门拿一节课，来讲一讲这个CSS里面的定位。
首先有一个概念，我希望能够分清楚，因为我之前在教学的时候，我经常发现有的分不清楚，就是什么？
就是关于这个定位和布局，他老是要搞混。 你其实定位是定位，布局是布局，两者之间其实区别还是很明显的，我觉得。 为什么这么说？ 因为你这个布局它是针对什么？
它是针对整个页面来讲的？ 针对整个页面来讲，比如说我怎么来布局我的页面？ 两栏布局还是三栏布局，还是怎么着布局？ 针对于我整个页面来说，而这个定位它是针对什么？
它是针对某一个元素来说的。 我某一个元素，比如说我定位，我把它这个位置给它定在哪里？ ，说这两个东西这个区别，这个是有根本上的这个区别的，不应该搞混的然后接下来下面分析关于在这个 CSS 中它的这个定位方案。 目前来讲的话，一共有五种，五种定位方案，哪五种？
第一个是 static 静态定位，然后接下来 relative 相对定位，absolute 绝对定位，然后 fixed 固定定位，以及 CSS 三新增的这个 sticky。 那个连线定位，好，那一个来看。 那首先第一个，第一个的话是这个静态定位。 那这个静态定位就很简单了，静态定位就是什么？
就是根据这个标准流来的。 标准流中，的块级元素它是独占一行，内嵌元素它是共享一行，或者说行内元素。 那这个静态定位，就是就是这么一个这么一个这个规则。 静态定位这个元素，它不受到这个 top、 bottom、 left、 right 的这个影响。
比如说这边，来写一个。 比如说这边，好，比如说我这边我写个 div，然后接下来的话，这边 style，然后 div 宽一百，高一百，然后整个颜色， background color red ，然后接下来这边的话，刷新一下。 看到没有？ 它是不是一个块级元素？
它是个块级元素然后接下来的话，我下面我下面，我再写两个 span，一二三，然后四五六，然后这里刷新。 那这两个就是什么？ 这两个是不是就是行内元素？ 它们是不是共享一行的？
这个其实就是静态定位，这个没什么好说的然后接下来的话是这个相对定位，relative 相对定位。 什么叫做相对定位？ 所谓相对定位，就是相对于自己原来的位置进行定位。 它有个特点，它的特点是不脱离标准流，就它还是在标准流里面。
但是它会相对于这个自己的这个位置进行一定的这个偏移。 那这边下面分析例子。 我这边这个我直接把代码拿过来。 这个例子它也这代码量也不多，我直接拿过来。
然后这里，然后这边把这个代码大致搂一眼，下面分析，这边是不是有三个div， one two three三个div然后接下来的话，这边每一个div是不是宽一百，高一百，然后有一个这个轮廓？
然后接下来这边行高也是一百，然后接下来text align center，那也就是说这里面的文字是不是这个呃水平垂直居中然后接下来点 two，点 two 的话是不是设置这个盒子？
设置它是什么？ 设置它是相对定位，left 五十，top 五十。 那你这边设了 left 的值和 top 值之后，它就会往它这个相反的方向进行偏移。 比如你这边设置了 left 五十，它就会往这个右边偏移五十。
你这边设置 top 五十，它就会往这个 bottom 往下偏移五十。 ，有的就会觉得很奇怪，我这边明明设置了 left 和 top。 它怎么跟我反方向进行偏移？ 其实这个很好理解。
这个的话，你设置的 left 和 top 指的是什么？ 指的是它这个之前这个在标准流的这个位置。 这边先来看效果。 这边刷新，看到没有？
我的这个 two 是跑到这儿来了？
然后接下来它原先在标准流里面的位置，是不是就是应该是这个位置？
是不是应该是这个位置？ ，那也就是说，我现在的话，我这个相对定位我发生偏移了。 偏移了的话，那我之前的位置是什么？ 之前的位置就是 left ，这本篇是不 left，然后接下来 top 是不各自五十啊？
所以这边的话就是这个啊相对定位，你要记住，就是这边 left 和 top 它这个方向是相反的，就这边的话它显示的这个方向和你这边设置的方向是反着的。 第二个就是什么？ 第二个这个一定要记住，就是相对定位它是不脱离标准流的。 ，这个很重要！
子觉父相，这个应该有的应该是听说过的。 说这边的话，相对定位它是不脱离标准六然后可以看到对 to 设置 left 五十，top 五十。 由于是相对这个位置进行偏移，所以它往右下进行移动？ 它相对哪个位置？
就相对于这个位置，它相对于这个位置进行偏移，所以它是往右下。
然后的相对定位这个作用有两个，第一个是什么？
第一个就是我微调元素，有些时候我稍微比如说微调一下这个元素的上下左右，那你可以用这个相对定位稍微调一下。 第二个，第二个其实是最重要的，第二个是干嘛？ 第二个是做绝对定位的这个参考，子绝父相，子绝父相，也就是说我这边我要设置子元素绝对定位的话。 我复元素，我相对定位，因为为什么？
因为复元素它不脱标，它不脱离标准流？ ，好，这是关于相对定位然后接下来来看这个绝对定位。 什么叫做绝对定位？ 绝对定位的话，说白了就是我把位置给你指定好，你就定位到那个位置？
我给你写 left 是多少，top 是多少，right 是多少，bottom 是多少？ 我把这个位置给你写死了，写死了之后，然后接下来。 你就根据我这个位置进行这个定位，那这就叫做绝对定位。 那绝对定位的话，它这边有个特点，它是相对于离自己最近的，并且什么？
并且定了位的元素，看到没有？ 离自己最近的，并且的话是定了位的元素，进行一个这个偏移。
然后使用这个绝对定位的这个使用绝对定位后，它会干嘛？
它会脱标。 也就是说会脱离标准流，然后设置了这个 margin 这些也会失效。 那这边来试一下，就把刚才的这个代码，刚才的代码你把这个改成什么？ 改成 absolute ，绝对定位然后接下来这边刷新一下，你看一下这边的话，首先观察一个现象，这个 three 这个盒子它干嘛了？
它是不是跑到上面去了？ 为什么？ 为什么跑到上面去了？ 因为你 two 这个盒子它脱标了。
它没有在标准流里面了。 它既然没有在标准流里面，然后接下来这个对于这个税这个盒子来讲，上面是不是空了？ 是没东西了？ 所以它自然而然就会往上走，就像那个水流一样。
你本来有一块木头在那儿挡着的，你水流再怎么冲，然后接下来有块木头在那儿挡着，然后我有一个这个东西，它就过不去。 但是我现在要把那个木头拿走了，它是不是自然而然这个东西就过去了？ 它就上去了。 ，这就是绝对定位。
## 首先，第一点你要记住，它是脱标的，它会脱离标准流然后接下来下面分析一些细节上面的问题
这边脱标，这个已经说了第二个就是绝对定位后的盒子，它的 display 属性会变成这个 block。 ，这个我怎么证明？ ，这个非常好证明。 比如说我这边，我写一个 span我写一个 span然后现在回头的话，我这边我设置一下，我这边稍微那个写点东西我这边我这边的话给这个 span 我设置一个 outline e p h 四收力的？
然后现在我设置一下它的宽高，宽一百，高一百然后回头这边下面分析刷新
你看的行内元素是不是默认是不能干嘛的？ 是不能设置宽高的？ 好了，这里对它进行一个绝对定位，position absolute left 五十，然后 top 五十这边是不是设置了这个绝对定位了那接下来回头你这边你再来看一下刷新，看到没有？ 这边因为设置了这个 left 五十，top 五十，所以它这个整个 span 跑到这儿来了。
然后接下来你还会惊讶的发现什么？
设置的这个宽高是不是已经生效了？ ，那行内元素本来是不能设置宽高的，但是你这边宽高生效了！ 宽高生效了，说明什么？ 说明就是这里是不是 display 属性会变为 block？
会变为 block 啊这边，当然我这边是用这个 a 标签举的例子，其实是一样的那接下来下一个，下一个就是要来研究一下关于这个绝对定位它的这个参考点的这个问题。 刚才在介绍这个绝对定位的时候，怎么说的？ 说绝对定位它的参考点，它是相对于离自己最近的，并且定了位的元素进行偏移那接下来回到这边，那这边先来看，它没有就是，就是离这个父元素是定了位的。 那这个时候它的参考点是什么？
它这个时候的参考点就是页面的左上角。
## 注意哦
你这边的话，它的参考点这个 top，它就是页面左上角，页面的左上角，而不是什么？ 而不是浏览器的左上角。
然后接下来，如果是使用 bottom 来进行描述，那它是什么？
它是浏览器首屏窗口的这个角，而不是什么？ 而不是页面，不是页面的这个左下角，啊这边呢有道这个面试题。 ，你看面试题里面套面试题这边呢有套面试题，这是二零一四年这个爱立信的一套啊校招题，下面分析。 它这里其实就是考察这个绝对定位这个参考点的，浏览器窗口高六百，高六百，然后接下来页面整个页面就是这个，这个是我整整个一张网页？
然后这个页面已经卷动了两百像素了
那现在有一个这个 div 标签，宽高一百，然后这样有一个 border，好，然后这样这边的话 position absolute bottom 两百，看到没有？ bottom 两百，left 两百。 那请在图中画出盒子的位置，并标出必要的尺寸。 那这边的话，如果你没有搞清楚的话，那你很有可能认为，这个盒子应该在哪个位置？
有的可能会觉得在这个位置？ 有的说， bottom ， bottom 那就应该是。 在这个位置，但是 bottom，下面分析 bottom 它是什么？ 是不是它是以这个浏览器首屏窗口的尺寸？
## 注意这边还有个点，还有个细节，首屏窗口尺寸，首屏
我这边已经干嘛了？ 我这边是不是已经这个卷动了两百了？ 已经卷动了，所以说你这标在这个位置也不对！ 你说这个浏览器窗口，左下角，你标在这个位置也不对，为什么？
因为我已经卷动两百了。 已经卷动两百了的话，哦，它有 lift？ 它有 lift，那你标在这个位置，标在这个位置也不对，为什么？ 因为它已经卷动两百了，说它应该是大概是在这个位置左右，明白没有？
也就是说不会在这个位置，而是应该是在这个位置这边下面分析，看到没有？ ，这个题目的这个答案是不是就是在这个位置？ 就是在这个位置。 所以这边关于这个参考点。
你一定要注意，来这边，来代码，来证明一下？ ，怎么来证明？ 怎么证明？ ，比如说我这个样子，我这样子来证明。
比如说我这边给一个 body，body 我首先高给个五千，给个五千，我让我的这个让我的这个可以滚动？ 可以滚动之后，然后接下来这边让此处设置一个 div。 设置一个 div 之后，然后接下来这边 div，宽一百，高一百，然后接下来的话，这边给一个这个背景颜色，red然后接下来的话，绝对定位 left 两百，然后 bottom 两百那这样这边，刷新，刷新你看是不是在这个位置？ 在这个位置然后接下来的话，我这边。
我转动，我现在是不是在滑动？ ，我这边已经在滑动页面了然后现在我这边刷新，刷新，你看我的这个盒子，它有没有跑到这儿来？ 有没有跑到这儿来？ 没有吧？
它还是在哪个位置？ 是不是还是在这个位置？ 为什么？ 因为这边的话，你这边这边滑动了这个页面，然后接下来它的这个参考点是什么？
参考点是你这个首屏的这个角。 手平的这个角，这边的话，两百手平的这个角。 当你滑动的时候，它这边的这个角会往上走。 那这样它大概还是什么？
说还是参考的是这个角？ 你看我现在刷新，刷新是不是？ ，这个盒子还是在这个位置。 说这边的话，就是这道题，考察的这个绝对定位参考点，OK。
但一般来讲的话，这个绝对定位的话，不会就是平白无故的。 ，让一个这种根元素，就是让一个这种根元素，我就直接让它绝对定位。 一般不会，一般是什么？ 一般是子觉父相。
在前面是不是也提到了？ 在前面讲那个相对定位的时候，在这里啊也提到了，是不是子觉父相？ 它拿来做什么？ 它拿来做是不是绝对定位的这个参考？
那这边下面分析，这边的话。 假设哦，这里还有个知识点，还有个知识点就是关于这边这个定位。 你注意，就是这边定位的话，它这边的话这个定位它是这个点，这个点，看到没有这个什么意思？ 就是刚才说过，是不是子绝父相呀那这样，比如说我这边的话，有有一个这个外层的这个盒子。
有个盒子。 盒子的话，它本身有什么？ 它有这个自己的内容，然后有 padding，然后有这个 border，然后外面是 margin。
然后接下来里面的子元素在做这个定位的时候，由于我外层的这个盒子，外层的这个盒子，我写了它是相对定位，所以说我里面的这个盒子的话，它的参考点的话就变成了什么？
变成了这个盒子，而不再是针对什么？ 而不再是像刚才一样，是这个页面左上角的这个参考点。 而变成了什么？ 而变成了你的这个，这个负元素负元素的这个左上角，并且是什么？
并且是这个在这个 border 的内部，也就是这个位置，看到没有？ 在这个位置，所以这边一定要记住，就是绝绝对定位的参考点永远是离自己最近的，并且定了位的负极元素的这个左上角。 我这边，我举了个例子，把这个例子下面分析我把这边把它拿过来，然后，好，我把这个 CSS 代码拿过来，然后放到这边，格式化一下这边还是先把代码看一下。
## 首先的话，这边最外层是一个什么？
是不是 one？
然后接下来 two，然后接下来 three，也就三个 DIV 层层嵌套那接下来首先这个 one one 是最大的
宽高这个两百，那它设了什么？ 它是不是设了这个绝对定位？
然后接下来这个 two two 的话是一百，也设了什么？
也设了这个绝对定位然后接下来的话这个 three three 的话是五十，也设了绝对定位那接下来下面分析这个 three three 的话，它的这个参考点，这边下面分析，这边刷新，你会发现，这边 one two three？ 层次非常分明，这个是 one，然后加这个红色的这个。 是 two，然后接下来这个是 three。 那 three 的话，它这边的话，这个参考点就是谁？
是不是这个？ 看到没有？ 是不是就是 two 这个盒子？ 为什么？
因为这个 two 这个盒子是离它最近的，并且定了位的这个盒子。 看到没有？ ，就是这边写的有离自己最近的，并且定了位的父级元素。 这里不应该叫做父级元素，这个应该叫做啊祖先元素。
祖先元素？ 必须是要定了位的祖先元素，然后并且是离自己最近的。 因为这边的话，这个 two 就这个盒子是不是离它要近一些？ 虽然你外层这个也定了位，但是我里面这个盒子定了位了，那就应该以谁？
是不是以里面这个盒子为参考点？ 那假设我现在我把这个 two，我把这个给它，我看我这边举的这个例子我是怎么写的？ ，我这边用的是 margin，就还是让它有些偏离。 就我把这个定位我给它去掉，去掉之后我用 margin，我还是让它偏离一下那这样这边下面分析，刷新。
OK，你看这里，这里的话，你看我这边 three 这个盒子参考点就是谁了？ 是不是就是它了？ 就是你这个 one 这个盒子的这个左上角，而不再是你这个 two 这个盒子了，不再是你了。 为什么？
因为你没有定位。 你没有定位，就这么简单，明白没有？ ，这个就是关于这个参考点。 子觉父相，为什么子觉父相？
因为一般的话就是，父元素做这个相对定位，相对定位，然后接下来你子元素随便怎么定位，你是不是在我父元素以我父元素的左上角为这个参考点？ ，一般是这样写的，就比如说你这边这个 one，那这边会设置什么？ 设置它是这个啊 relative。 relative 它是什么？
它是这个相对定位。 相对定位它有一个好处就是什么？ 它是不是它不脱标？ 它是不脱离这个标准流的。
它不脱离标准流，然后接下来的话，我这个里面的这个子元素，你随便怎么绝对定位，都是一这个就是参照点都是谁？ 是不是都是这个点？ 都是这个点，就这么简单。 OK，这是关于这个绝对定位然后接下来的话，第四个，第四个是固定定位。
那么这个固定定位的话，其实可以把它看作是什么？ 看作是一种特殊的绝对定位，特殊的绝对定位。 那既然它是特殊的绝对定位，自然而然它脱不脱标？ 脱不脱标？
说肯定也是会脱标，因为绝对定位是不是就会脱标？ ？ 所以它也是会脱标的。 那为什么它特殊在哪里？
为什么说它是特殊的这个绝对定位？ ，因为它就是它的这个位置它是固定的。 ，固定的，也就是说你对一个盒子进行固定定位之后，无论你这个页面如何进行这个滚动，你盒子位置是不会改变的。 就经常做那个网页两边的那个广告，还记得不？
就是网页经常两边是不是有广告？ 这边有广告，这边有广告。 无论你怎么滚动这个页面，这广告是不是都在那儿？ 这个就是用固定定位。
我这边下面分析一个，比如说我这边。 div好，然后接下来的话，我这边div宽一百，高一百，然后接下来的话，position fixed好，然后接下来这边left两百，bottom两百好，然后接下来这边刷新，盒子？ width fixed。 Top两百，好，等一下，这边的话，先把这个 body body 高设成五千，让它可以滚动，然后宽一百，没设颜色？
这边，背光的 red， OK，好，然后加这边刷新，你看这个盒子现在是不是在这个位置？ 你看我这边滚动，你看注意，看右边的这个进度条，不是进度条，就是滚动条，你看看到没有？ 就无论我怎么这个滚动这个页面。 你看这个盒子是不是始终在这个位置？
这个的话就叫做固定定位，它也是会脱离标准流的啊这是前面四种这个定位然后接下来第五种，第五种是这个 CSS 三新增加的，这叫什么？ 这个叫做 Sticky 连性定位。 连性定位的话，现在的话目前这个大部分这个浏览器都已经支持了。
这个在哪儿看？ 这个在一个叫做 Can I Use 的这个网站。 你可以看 Can I use .com ？ 你可以在这个网站上。
你比如查询这个 sticky，你这边可以查。 你看这边是不是就出来了？ 以后你要查某一个，比如说新的这个属性，或者新的特性，它的这个支持度怎么样？ 你就可以在这个 Can I use 上面进行查询那现在回到这边，下面分析这个 sticky，这个粘性定位。
粘性定位的话，这个它是怎么做？ ，这边呢有几个点要注意一下。
首先，粘性定位的话，父元素的 overflow 必须是 visible，不能是 hidden 或者是这个 auto，因为你设置成这个 hidden 的话，你这个父元素它就没办法滚动了
## 首先是要让它可以滚动，父元素可以滚动
第二个就是父元素的高度不能低于 sticky 这个 sticky 元素的这个高度，然后这样父元素没有设置这个定位。 则相对于 viewport 就四口进行这个定位，否则以定位的父元素为参考点。 那这个是不是和那个绝对定位是一样的？ 也就是说白了，就是我那个参考点是离我最近的那个定了位的，这个父元素然后接下来这边这个是，这个是新增加的，你要设定一个什么？
设定一个阀值，设定一个这个阀值。 这个阀值是 top、 right、 bottom、 left。 四个阀值其中之一，才可以使这个粘性定位生效。 那这边下面分析一个粘性定位的例子，看一个这个例子就明白了。
比如我这边，我把这个，我把它拿过来，OK，好，格式化一下，好，然后接下来的话，这边刷新，好，现在的话这边，这边呢是不是有一个这个标题，然后导航然后这接下来这个。 这个也很长，我这个是设置了播，我看，设置了 body，等一下，我把这儿先去掉吧，先把这儿去掉，OK，好，然后刷新，好，然后接下来的话，现在的话，你看我这个页面，现在是不能滚动的，现在是不是就是这个样子啊然后接下来的话，这边来写这个，来写这个 CSS，首先的话，我这边一个 body。 body，然后接下来这边高是一个五千，为什么？ 因为我这边是为了让我的页面可以滚动然后接下来的话，nav，nav是不是我的导航栏？
就这个然后接下来这边设置 display flex，弹性盒子，然后 justify content 是一个 start，在起始轴，然后宽是百分之百，然后接下来 position 是一个什么？ sticky。 看到没有？ 我这边是不是就设置这个子元素？
设置子元素是这个定位，是不是这个 sticky然后接下来下面分析现在的效果。 现在的话刷新，现在是这个样子的，现在这个样子的然后接下来的话我这边继续，接下来的话这个 nav nav 下面的这个 h3 ，我这边 outline epx。 收力的，井号让它是一个白色，然后接下来 background color 井号，我这边设置一个三，然后接下来的话，这边给这个字体颜色也设了一个白色，然后 text align 是一个 center ，然后给了一个 padding 十，好，然后接下来这边下面分析刷新，好，现在的话我这边是不是有这个导航然后将我这边往上面滑动，往这边，我看一下，这边的话设置这个 body 五千，然后 nav，然后这边是第，这边没有设置阀值，是不是？ 忘记设置阀值了这边呢给个阀值，比如说二十然后这样这边刷新一下，刷新注意，我现在话我滑动。
看到没有？ 看到什么效果了？ 看到什么效果了我这边我把这个取消一下。 你对比一下，自己对比一下。
我这边让我先不设置粘性定位，不设置粘性定位是不是就正常的？ 就该划走就划走，看到没有？ 该划走就划走，这个是没有设置粘性定位当我这边的话，我对这个子元素设置了粘性定位，并且设置了一个什么？ 设置一个阀值二十那接下来这边刚开始是干嘛的？
刚开始是不是可以正常滑？ 你看这边是不是可以正常滑？ 当你滑了什么？ 滑到距离上面还有二十像素的时候，你看这边，你看这边还有二十像素的时候，它这边就干？
是不是就不再能够滑动了？ 就不再能够滑动了。 看到没有？ ，你看这个就是粘性定位当这边的话继续滑动，继续滑动，滑动到超过二十的时候，那你这边的话，又重新，又重新就是，和上面是一起的。
就是恢复成之前的那个状态？
然后当我往上面滑的时候，一旦滑到这个阀值二十的时候，你看它这边是不是就定位定到这个位置了这个就是的粘性定位，粘性定位
OK，好，然后，这边就真题解答了。 那你现在的话，你回头再来看这道题。 position有哪些值？ 各自的用法如何？
那现在是不是就很简单了？ 几种定位方案是不是一共五种？ 五种：static、relative、absolute，然后 fixed 和 sticky。 那你把每一种这个定位方案它是干嘛的？
比如说这个静态定位是它的特点是什么？ 相对定位特点是什么？ 绝对定位特点是什么？ 各自反正每种这个定位的这个特点，回答一下就可以了，本篇的话就是讲了一下这个关于这个定位。
进行了一个总结，下来的话把这个定位看一看，特别是那个粘性定位，因为它是 CSS 三新增加的，很多可能没用过，下来的话可以自己试一试本篇就先到这里，再见。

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

- CSS单位总结.md
- 定位总结.md
- CSS层叠继承规则总结.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[浮动](/2026/12/05/duiyi/1670-interview-m02-004/) ｜ 下一篇：[BFC](/2026/12/05/duiyi/1672-interview-m02-006/) ➡️ ｜ 返回模块 ｜ 所属合集
