---
disableNunjucks: true
title: "尺寸和位置"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 尺寸和位置
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 24 分钟 ｜ **篇目**：1706 / 2037

**导语**：JS 面试高频——**DOM 尺寸与位置属性总结**。这些接口又多又杂，本篇**分组总结**：DOM 只读五组 + 可读写两组，event 对象四组坐标。先分清只读/可读写（**面试官最爱挖的坑**：把 scrollHeight 当可写用，回到顶部怎么都做不出来）。

## 本篇路线

- **DOM 只读五组**：**clientWidth/Height（content+padding，不含 border）**220 / **offsetWidth/Height（再加 border）**230 / **clientTop/Left（border 宽高）**5 / **offsetParent（最近定位祖先）·offsetLeft/Top（距它的距离）**100 / **scrollWidth/Height（内容实际宽高；未超出=client 系）**746
- **DOM 可读写**：**scrollTop/scrollLeft（被卷起的高宽）**——滚动事件里从 0 递增；**回到顶部必须 scrollTop=0**（scrollHeight 只读设置无效）；**dom.style.width 内嵌样式可读写**
- **event 四组坐标**：**clientX/Y（浏览器可视区左上角）** / **screenX/Y（屏幕左上角，拖窗对比）** / **offsetX/Y（事件源元素左上角）** / **pageX/Y（页面；无滚动=client，有滚动把卷起部分算入）**
- 记忆法：**分两组+分组对比，只是多不难**

## 正文

### 一、DOM 只读五组

测试盒：200×200、border 5px、padding 10px、margin 20px。**①clientWidth/clientHeight**：**可视部分宽高 = content + padding，不含 border** → 200+2×10=**220**。**②offsetWidth/offsetHeight**：**再加 border** → 220+2×5=**230**。**③clientTop/clientLeft**：读的是 **border 的宽高**（不是 top 定位！）→ **5**。**④offsetParent**：**离自己最近的、定位了的祖先元素**（例子：container 设 position:relative、item 绝对定位 left/top 100）——item.offsetParent 得到 container；**offsetLeft/offsetTop**：**到 offsetParent 的左边/上边距离** → 100/100。**⑤scrollWidth/scrollHeight**：**元素内部内容的实际宽高**——没超出时与 clientWidth/Height 相等（都 220）；往里塞大量内容后高度变 **746**（内容区整体高度，宽度不变）。

### 二、DOM 可读写

**①scrollTop/scrollLeft**：**元素被卷起的高宽**——给可滚动的 container 绑 onscroll，滚动时触发：scrollTop 从 0 一点点递增，**到底时=被卷起的最大值（526）**，往回滚又变小。**踩坑实录（讲师亲历）**：做「回到顶部」按钮时想当然地设置 scrollHeight=0——**scrollHeight 是只读的，怎么设都没用，卡了半天**；**正确做法只有 scrollTop=0**。这就是本篇强调先分清只读/可读写的原因。**②dom.style.xxx**：内嵌样式的读写（style 属性上的）——行内加 style="width:400px" 后 `container.style.width` 读到 "400px"，也可赋值。

### 三、event 对象四组坐标

事件触发时自动传入的 event 对象上也有位置属性，**区别只在参考点**：**①clientX/clientY**：**相对浏览器可视区左上角**（0,0 点）——窗口大小变化不影响点击位置的坐标值语义（点的哪就是哪）。**②screenX/screenY**：**相对屏幕左上角**——把浏览器窗口拖动后对比更明显：同一个点 clientY 只算可视区内的距离，screenY 要算到屏幕顶。**③offsetX/offsetY**：**相对事件源元素自身的左上角**——点元素左上角输出 0,0。**④pageX/pageY**：**相对整个页面**——**页面无滚动条时与 clientX/Y 等价**；有滚动后 pageY = clientY + 被卷起的高度（body 撑到 5000px 后：clientY=4、pageY=152）。四组就是四个参考点：**可视区 / 屏幕 / 事件源 / 页面**。

## 本篇要点

- **只读五组**：**client（padding 内）/offset（加 border）/clientTop（border 厚）/offsetParent·Left·Top（最近定位祖先）/scroll（内容实际尺寸）**
- **可读写**：**scrollTop/Left（卷起量）+ style**——**回到顶部 = scrollTop=0**，别去设 scrollHeight
- **event 四参考点**：**client 视口 / screen 屏幕 / offset 事件源 / page 页面（含卷起）**
- **无滚动时 pageX/Y === clientX/Y**；滚动后 page 大
- 记忆法：**只读 vs 可读写先分家，再分组对比**——不难，只是多

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， 好，本篇的话，来聊一聊这个，JS中的这个尺寸和位置。 来做一个总结，因为这个JS在操作这个DOM的时候，就这个DOM节点的这个尺寸以及这个位置，它是一个非常重要的知识？ 经常需要获取到这个尺寸或者获取到这个位置，然后进行下一步的操作。 但是，在这个DOM里面。
它给你提供的这些方法，提供的这些接口方法，它又比较多？ 各种各样。 所以，这边的话，来做一个总结，本篇做一个总结在 JavaScript 中操作 DOM 节点使其运动的时候，特别就是要做动画的时候？ ，常常会涉及到各种宽高和位置坐标的这个概念。
如果你不能理解他们的这个意义的话，经常你在写代码的时候。 就会遇到不小的这个问题，比如说我之前就遇到过问题，我一会儿就是遇到什么问题，我一会儿再说啊那这一章的话，就来总结一下。 那这边的话，主要是分为两大部分，一个就是关于 DOM 对象，它相关的这个尺寸和位置，第二个是什么？ 第二个是这个 event 事件对象，它相关的尺寸和位置，对应的这个属性然后这个 DOM DOM 的话，这边的话又分为两个部分。
一个是什么？ 一个是只读，一个是可读可写，这个一定要分清楚，这个一定要分清楚。 我之前就是在这儿吃了亏。 我当时要做一个效果，做一个什么？
做一个这个这个效果都看到过，就什么？ 比如我这个是个网页，比如我这是网页，我翻到下面，翻到下面之后，然后一般在这儿是不是就会出现一个那个回到顶部，就会出现这么一个按钮？
然后接下来用户点一下这个按钮，然后这个页面就夸
是不是回到最顶部？ 那这里的话，想都想得到，肯定是通过这个 scope，这个 scroll 啊 scroll，通过这个 scroll 相关的这个属性来做。 那我当时就是去干嘛？ 我去设置这个 scroll hit。
我当时想到的方案就是去设置 scroll hit，结果最终，可想而知，它是不起效果的，所以当时的话我就在那儿卡了半天。 结果，最结果最终是什么？ 你看现在的话你。 一看就知道了，为什么？
因为它是一个只读属性？ 它是一个只读属性。 你只读属性，你咋能去设置值？ 那你只能通过什么？
只能通过这个 scroll top，它是不是才是可读可写？ ，所以首先的话要把这个把它分清楚。 所以，我这边的话，单独就是专门，专门这边的话就是把这些属性还分了两大类：一个是只读属性有哪些，一个是可读可写属性。 有哪些？
OK，好，那一个来看吧那首先的话是这个 DOM 对象相关尺寸和位置属性。 那首先的话分为什么？ 分为只读和可读可写把这个给你加个粗。 还有就是可读可写。
那首先的话，下面分析这个只读。 那只读的话，其实也挺多的？ 有这个 client width、client height、offset width、offset height。 Ah, client top left, offset left top, scroll height wise. Ah, that this is more. So we put it together to make a summary, right?
Okay, then we first look at the first group. The first group is client wise and client height. It refers to what? It refers to the visible part of the width and height. What is called visible part width and height? Ah, you see what is written behind. 就是什么？ 就是这个 padding 加 content，包不包含 border？
包不包含 border？ 是不包含 border那这边，就直接把这个代码拉到这边，VS Code 里面，因为这个代码比较简单哈然后这边的话，style，把这个样式把它拿过来，好，然后放到这里，格式化一下然后下面的话这边 script，然后这边，这个代码都非常简单，这边简单看一下嘛首先的话，这边是不是有个盒子？ id 为 container ，然后类名是 container，好，设置宽高是两百，然后背景颜色是红色这边给了一个一像素的 border ，这边为了让这个 border 明显一点，这边给个五，五像素，然后它默认是什么？ 默认是不是黑色？
然后给了一个 padding，padding 是十像素，然后 margin margin 是二十然后接下来这边呢就获取了这个盒子，打印它的 client width 和 client height那这边下面分析，刷新，把这个这个也放到右边儿，这样子这样子方便观察一点这边下面分析，多少？
是不是二百二？ 为什么是二百二？ 为什么是二百二？ 你把这个打开，把这个打开。
这边怎么写的是五百二十？ ，因为也选中，选中它。 OK，看到没有？ 为什么是二百二？
因为你这边宽高是两百，然后接下来这边有什么？ 是不这个 padding ？ 有 padding，所以它这边算的是哪个部分？ 算的是这个部分。
你注意，我这边的话用这个红色的这个线标出了这个部分，这个就是 client width 和 client height，也就是说 content content 加上你的 padding，看到没有那下一个下一组的话是 offset width 和 offset height，它就是什么？ 它就是把 border 加进去了，看到没有那这边，就直接把这两行代码复制过来。 ，拿过来，把这改一下。 当这边的话，刚才波段设置的是五，所以这边的话就不应该是二了，就应该是多少？
二零，然后左右是五十，是不是就是应该是二三零？ 就应该是二三零刚才那个也不删吧？ 刚才那个也不删，可以看到那个对比。 刚才是这个？
拿过来。 放到这儿上面那这边下面分析，走，刷新，是不是二三零？ 为什么？ 因为它把这个 border 加进去了。
border 你这边是不是还有五像素？ 看到没有？ ，你看第一组，两组你是不是就了？ 所以这些东西很快，主要它就是比较多，你要就是把它区分一下。
你如果是分散着学，就容易记混。 所以你需要这么一节课。 把它全部总结在一起，然后接下来来看然后接下下一个，下一个是 client top 和 client left ，这一对属性的话是用来读取元素的这个 border 的这个宽高的。 那这个也很简单？
把它复制过来，复制过来拿过来，那这里就应该是多少？ 这里是不是就是应该是五？ 五？ 因为 border 的话这个。
宽度是五，好，那这边下面分析，刷新是不是就是五？ 没有任何问题然后接下来下一个，下一个的话是这个 offset left 和 offset top，这个是什么？ 这个是获取当前元素离自己最近的并且定了位的祖先元素。 ，不，这个是这个是 offset parent。
offset parent是获取这个自己离自己最近的，并且定了位的祖先元素然后接下来offset left和top就是找什么？ 就是找它距离它的这个原这个祖先元素它的左边和上边的距离。 什么意思？ 这边下面分析个例子，比如说我这边把这个拿过来，啊把这个注释掉，把这个拿过来。
拿过来之后，然后把这个样式，把它改一下。 样式在这儿，把之前那个把它注掉吧格式化一下这边，先来看效果。 这边刷新，OK很简单的一个效果。 这边的话是有一个这个外层的这个复元素，这个复元素就是谁？
把这个代码拿过来结合着看，这个复元素是不是就是这个 container？
然后里面有一个什么？
里面有个小盒子叫做 item。 那 item 它照理来说的话，是不是应应该是在这个位置？ 是不是应该在这个位置啊我把这个换一个颜色吧，换成啥？ 换成一个没那么刺眼的这个吧，sky blue刷新一下。
OK，好，这边的话，照理说这个蓝色的盒子它应该是在哪个位置？ 是不是应该是在这个位置？ 应该是在这个位置。 那它怎么跑到这儿来了？
原因很简单，这边这个 container 设置了什么？ 是不是设置了一个相对定位？
然后接下来这个 item 设置它什么？
是不是绝对定位？ 绝对定位，然后接下来它这边就有个 left 的值，这边 left 的值是多少？ 一百 top，这边是一百那接下来这边介绍的这两个属性，一个是什么？ 一个是 offset parent，这个它就是获取到谁？
获取到当前元素离自己最近的，并且定了位的祖先元素。 那谁是离它最近并且定了位的？ 是不是就是这个 container？ 所以你这边的话，你打印这个 of set parents，它就是获取到什么？
获取到 container。 那比如说你这边，你来看一下，比如说这边，一个 item 等于个 document 点 get element by id。 ，这边的话是 item 然后这样回头的话，这边 log 一下，log 一下谁？ 我不 log item，我 log 它的这个，叫啥名来着？
offset parent？ ，这边 log 这个。 OK，好，来过来 look 一眼，刷新，看到没有？ 拿到的是谁？
是不是拿到的是 container？ 看到没有？ ，好，然后接下来下一个下一组就是 offset left 和 offset top。 ，其实猜都猜到了？
你应该猜都猜到了。 它获取了就什么值？ 获取了是不是就这个值？ 你这边这个 left 和什么和这个是不是 top ？
获取的就是这个值。 我这边，我就直接把它拿过来，在这里然后这边格式化一下，这个也是一百这边刷新一下。 是不是一百？ 看到没有？
这个的话就是这个 offset 和 offset， offset 和 offset，啊不不，offset left 和 offset top，啊就是这一组，都很简单？ 都非常简单，就是多，就是比较多然后接下来最后一组，最后一组的话，最后一组的话是这个 screw head 和这个 screw vice下面分析这一组。 ，这一组的话，那是指什么？ ，这两个属性是当前元素内部内容超出其宽度和高度的时候，获取的是什么？
获取的是它内部内容的实际宽度和高度。 如果没有超出高度和宽度，那它返回的元素就是返回它的什么？ 返回它的可视部分。 那也就是说，和刚才介绍的那个 client width 和 client height。
是一样的比如说这边举个例子，好，把这个注释掉，然后把这个打开，然后先把这些注释掉吧，把这些注释掉然后接下来这边打印这个 client vice 和 client heat，那这个打印出来是不是二百二二百二？ 这个是刚才说的那接下来这边 log 一下，log，这边的话是叫做这个 scroll。 scroll hit. 那对应的是 container 点这个 scroll hit？
然后还有一个是 scroll vice，对应的是这边 scroll vice
scroll vice。 那目前来讲的话，的这个元素，这个元素压根就没东西，它压根是不能滚动的？ 它是不能够滚动的，所以说这边的话。 你获取到的，两组是一样的，都是什么？
都是二百二。 这个时候是没有区别的。 但是，一旦我往里面添加一些东西，比如说这边的话，给它添加一个，比如来个一百，格式化一下。 这边是不是有内容了然后接着这边刷新，刷新的话，然后你看这边，那我的这个 DIV 是不是可以滚动的了？
可以滚动的时候，然后接下来这边你看区别是不是就出来了？ 宽度首先没变，因为宽度的话，它这边是不变的。 高度，你看一下，主要是高度，高度这边它就变成什么了？ 是变成七百四十六了，因为它始终获取的是你整个什么？
整个就是内容区域的高度，明白吧？ 你现在内容区域明显就是不止二百二？ 所以它最终的话，这个高度你就可以获取到，通过这个 scroll height 啊 scroll height。 OK，好，这就是介绍的这个只读属性。
这么几组，五组？ 这么五组，可以就是把视频暂停了，然后自己的话在脑子里面过一下啊然后接下来的话是可读可写。 刚才是只读，只读代表着什么？ 代表着你不能改它的值，你只能获取值，但是你不能改。
那接下来的话是可读可写，可读可写的话，这边介绍两个，一个是 scroll top， scroll left。 它是什么？ 这个这对属性是可读写的，它指的是当元素中内容超出高这个宽高的时候，元素被卷起的高度和这个宽度。 你注意，是元素被卷起的高度和宽度。
那比如说这边的话，下面分析，这边的话我得给这个 container 绑一个事件了。 现在这个 container 是不是就是可以滚动的？ 这边可以滚动那接下来这边，我要给这个 container。 我要给它绑定一个这个事件，绑定一个滚动事件，所来到这边 container 点这个 on scroll 等于一个这个 function然后在这里面来打印，打印这个 scroll scroll top。
然后还有什么？
还有这个 scroll left，啊这边 top left，OK，好，它这边的话，你注意，它获取的是元素被卷起的高度和宽度。 那这边下面分析，这个 scroll ，这个 scroll 会在我滚动的时候，它就会不停的触发。 那这边刷新一下，好，一开始是不是就是没有打印出来？ 为什么？
因为你这边的话还没开始滚动，还没滚开始滚动，它是不是没有触发那个事件然后接下来鼠标移过来，我开始滚动，你注意滚动一点点，看到没有？ 是不是出来了？ 是不是出来了？ 你看这边的话，我的 scroll top 是不是从一、二、三、四，一点的新增？
为什么？ 因为我的这个 scroll top 我在往这个往上面滚动的时候，这边的话这个被卷起的这个高度是不是就有值了？ 被卷起了高度就有值了，所以这边从一开始一直新增，那我这边一直走，这边就应该是一直打印走，看到没有？ 走走，那最终的话这边被卷起五百二十六，被卷起五百二十六像素，那我这边呢就是到底了？
然后既然你往上走，它这个值是不是又慢慢变小？
看到没有？ ，所以说这边的话就是以前，以前带学生做过一个这个demo，就是刚才我说的那个。 就这边的话，有个按钮，点击这个按钮，然后这样它就回到这个页面的最上面。 我最早的话就是用什么来做？
最早我就通过这个 scroll height，把这个 scroll height 啊设置为这个零。 结果后面才发现，这个东西是一个什么？ 是个止读，所以你怎么设置都是没有效果的，只能通过什么？ 只能通过 scroll top 来做？
只能通过这个来做。 ，这是这个 scroll top， scroll left然后接下下一个，下一个的话是这个，这个 DOM 节点，然后点 style，然后点叉属性。 那这个的话应该是知道的？ 比如我获取某一个 DOM 节点，比如说我这边的话，我可以获取，比如就拿 container 来说，container 是获取到这个节点，然后接下来这边的话可以点 style，是获取它的这个 style？
只不过它是这个 style 的话，它是内嵌的，比如说这边的话。 ，在这边给它加一个 style ，比如说这边的话，给它加一个这个宽度，宽度给个上面是多少？ 上面是两百？ 那这边给个四百 px这边刷新一下。
好了，现在的话，它这个宽度是不是更宽了？ 好了，接下来的话，你在这边的话，你就可以通过什么？ 可以 style 点 width。 是不是可以获取得到这边来获取一下。
这个应该是用过很多次了，这个我就不多说了。 这边刷新，是不是四百像素？ 能够获取得到。 OK，好，然后这是关于整个这个DOM，DOM对象相关的这个尺寸和位置的这个属性就都总结在这儿了。
OK，你这边的话可以自己。 如果你还不熟悉的话，你要自己练一下的话，你可以把视频暂停了，可以练习一下啊然后接下来本篇还有一个，还有一个要研究的是什么？ 是关于这个 event event 事件对象。 这个事件对象的话，是在事件触发的时候，是不是自动传入到这个事件处理函数里面的？
那这个 event 事件对象的话，它也存在很多的这个属性。 通过这些属性，这些属性的值，可以获取到本次事件一些更详细的一些信息。 那么其中有些属性就是什么？ 其中有些属性就是这个关于这个位置属性的。
所以，这边，看一下首先的话，第一组，第一组的话要介绍的是这个 client x 和 client y ，这个的话也是应该是用过很多次的。 下面分析。 ，这对属性的话，它是当事件发生时，鼠标点击的位置相对于浏览器可视区的坐标，它的参考点是什么？ 参考点是浏览器的左上角，也就是说零零的这个位置，也就是说你这边的话，不管这个浏览器窗口大小如何变化，不会影响这个点击位置的这个坐标。
那这边下面分析，我这边直直接把这个代码拿过来。 这边的话，其实上面没咋变。 我看一下上面是不是没咋变？ 这边的话，两百，这边没咋变。
这边呢就是给了一个把那个默认的 margin padding 清楚了，padding 清楚了。 OK，好，然后下面的话给这个 container 绑定了一个点击事件，把这些注释掉吧给它绑定了一个点击事件。 点击事件，然后接下来这边下面分析刷新。 OK，好了，接下来这边让我点击，看到没有？
这边的话是不是就是有个四百三二二九？ 那既然我这边我点击这儿，二十，为什么？ 这边的话我给了一个 margin，margin 这边是不是就是二十？ 这边是不是就二十？
所以我刚才点的是哪个点？ 点击的是这个点，是不是最左上角这个点？ 那你看。 它这边相对于的就是哪里？
是不浏览器的这个角，看到没有？ 这就是 client 这个 client x 和 client y ，相对于是浏览器可视区的坐标，也就是说浏览器左上角的坐标，看到没有？ ，OK，好，那下一个下一个是这个 screen x 和 screen y，它就是相对于什么？ 它就是相对于屏幕了。
就是你的这个屏幕的这个左上角。 那这边来举个例子，比如说，我就直接把这儿拿过来，把这儿拿过来，然后放到这里。 刚才那个是刚才那个是 client x，那我这边我记录一下，这边的话是 client x y。
然后接下来这里，这里的话是 screen ，其实你通过名字都可以区分，screen 是不是就是屏幕的意思？
screen x y那接下来这边，这边刷新这边，点击，点击的话，你这边明显看得到，x 没变，x 的话是不是仍然是二十？ 为什么？ 因为这边无论是你到浏览器还是到这个屏幕，这边是不是都是二十？ 但是这个 y y 就不一样了。
你对于 client y 来讲的话，是不是就这段距离？ 但是对于你那个整个这个屏幕来讲的话，是不是一直到这上面去了？ ，那这边的话，你把这个浏览器你把它这样子拖动一下，它更明显。 拖动一下，好，这边刷新，然后还是点击这个角，走，看到没有？
那现在的话是不是就非常明显了？ 你这个 client x y 始终是相对于哪个点？ 是相对于这个点？
然后接下来这个 screen
x y，它是相对于你屏幕的最左上角，明白没有？ ，这是关于这个 screen x y下一个，下一个的话是这个 offset x 和 offset y，它是什么？ 下面分析这一对属性，是指当事件发生时，鼠标点击位置相对于该事件源的位置。 看到没有？
就是你点击了这个DOM元素，它是以这个DOM元素的左上角为原点。 那这边来试一下。 那比如说这边儿好，然后这边还是打印这个好，这边就直接offset x offset x，然后offset y？ offset y把这边改一下。
这边呢是 offset x y那这边刷新然后接下来这边同样是点击左上角走。 你看这边是不是就是一零？ 看到没有？ 为为什么？
因为它是以这个点，以这个点为参考点。 看到没有？ 这边呢零零，点出来了零零。 它是以哪个？
是不是以这个点？ 其实它就是什么？ 就是参考点不一样？ Client 是以。
这个点，然后加 offset x y，它是以就是你这个 DOM 元素的点，然后加这个 screen 屏幕的话，就是你这个屏幕的这个最左上边的这个点，是不是就参考点不一样而已？ 其实没什么复杂的啊然后最后一组，最后一组的话是这个 page x 和 page y，下面分析，该属性是事件发生时鼠标点击的位置。 相对于页面的位置，如果你这个浏览器窗口没有这个滚动条时，该属性和这个 client x 和 y 是等价的，也就是说它是以哪个为参考点？ 是不是以这个为参考点？
它和 client x y 是等价的。 但如果有有这个滚动条，那你这边的话就是通常，你的这个 page x 或者说 page y 它是大于这个 client x 和 client y 的。 为什么？ 因为你页面还存在。
被卷起来的宽度和高度，这个也非常好理解吧？ 这个应该也非常好理解。 比如这边，举个例子，我这个例子的话是给这个 body 给 body 然后加了一个。 我看一下我这边怎么写的？
给这个 body 加了一个这个高度。 我这边给 body 来加一个高度。 高度给了一个五千，那给了一个五千之后，然后接下来的话，这边刷新一下那现在的话，这边是不是可以滚动了？ 可以滚动之后，然后接下来的话，这边打印一下，打一下这个 page x y ，这边加个冒号然后这里的话是 page x。
page y， OK，好了，接下来这边重新来，重新来然后接下来的话，我这边让我点击一下，你看现在的话，这个 client x y 和 page x y 是不是相等的？ 我刚才点击了这个点，我随便点的，点了一个点，是不是他们是相等的？ 但是我这边让我一旦我这边滚，这边应该是滚动这个页面，页面滚动一下接下来走。 你看，那现在的话，这个值是不是就不一样了？
把它清空一下，清空一下再重新点。 你看，现在这个值是不是就不一样了？ X是一样，因为我这个页面不能这个左右滚动？ 但是Y就不一样了。
Y的话，它这边始终是相对于哪个点？ 是这个点？ 就是这个 client client Y 哈 client Y 始终是相对于这个点的。 所以我这边，我比如说我点击这儿，比如我这边我点击这儿。
你看这边的话，这个 client y 是不是就是四？ 因为它是什么？ 它是相对于这个点，但是这个配极 y 就不一样了。 配极 y 的话，它会被会把你就是卷起的部分把它算进去。
所以你看这边配极 y 它是多少？ 是不是一百五十二？ 看到没有？ ，所以这个的话就是这个配极 x 和配极 y，它这个会存会把什么？
会把这个卷起部分的宽度和高度计算进去，明白没有？ OK。 ，这就是关于整个这个尺寸和位置。 这堂课的话，就对它进行了一个总结。
这个的话，其实你把这一部分你把它好好看一下，然后下来的话，无论它怎么考你？ 无论是这个 client y 坐还是 offset y 坐，它考不到你的，因为这个东西其实本来它不难，它仅仅是什么？ 是仅仅是多而已？ 但是多的话，你这样子分一组的来进行一个记忆，其实的话一点儿也不难。
一点也不困难，？ ，这个的话下来自己再看一看。 本篇的话，就先到这里，好，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-javascript-master/frontend-interview-javascript-master/26. 尺寸和位置/尺寸和位置.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
    <style>
        * {
            margin: 0;
            padding: 0;
        }

        body{
            height: 5000px;
        }

        /* .container {
            width: 200px;
            height: 200px;
            background-color: red;
            border: 5px solid;
            overflow: auto;
            padding: 10px;
            margin: 20px;
        } */
        .container {
            width: 200px;
            height: 200px;
            background-color: skyblue;
            border: 1px solid;
            overflow: auto;
            padding: 10px;
            margin: 20px;
            position: relative;
        }

        .item {
            width: 50px;
            height: 50px;
            background-color: blue;
            position: absolute;
            left: 100px;
            top: 100px;
        }
    </style>
</head>

<body>
    <div id="container" class="container" style="width:400px">Lorem ipsum dolor sit amet consectetur adipisicing elit.
        Dolores provident
        mollitia distinctio cupiditate earum, odio delectus quis sapiente! Veritatis, minus, praesentium suscipit
        adipisci impedit ipsa eos dolor amet possimus illo eum aperiam! Atque at eveniet corrupti quas non voluptate?
        Neque rerum alias numquam totam mollitia nemo nihil asperiores animi pariatur dolorum cum magni nesciunt, quasi
        eius obcaecati fugiat, officia maxime ullam ducimus quia! Perferendis unde rerum, a consequatur incidunt
        accusantium recusandae dolorum aspernatur. Suscipit ipsam inventore id. Repellendus ad vitae dolores ipsam
        quibusdam architecto ex magni illum quisquam? Sunt ullam error eum a magni architecto consequatur sed nobis
        obcaecati quo.</div>
    <!-- <div id="container" class="container">
        <div id="item" class="item"></div>
    </div> -->
    <script>
        var container = document.getElementById("container");
        console.log("clientWidth:", container.clientWidth); // 220
        console.log("clientHeight:", container.clientHeight); // 220
        // console.log("offsetWidth:", container.offsetWidth); // 230
        // console.log("offsetWidth:", container.offsetWidth); // 230
        // console.log("clientTop:", container.clientTop); // 5
        // console.log("clientLeft:", container.clientLeft); // 5

        // var item = document.getElementById('item');
        // console.log(item.offsetParent); // 100
        // console.log(item.offsetLeft); // 100
        // console.log(item.offsetTop);

        // console.log("scrollHeight:", container.scrollHeight);
        // console.log("scrollWidth:", container.scrollWidth);

        // container.onscroll = function () {
        //     console.log("scrollTop:", container.scrollTop);
        //     console.log("scrollLeft:", container.scrollLeft);
        // }

        // console.log(container.style.width);

        container.onclick = function (ev) {
            var evt = ev || event;
            console.log("clientXY::" + evt.clientX + ":" + evt.clientY);
            console.log("screenXY::" + evt.screenX + ":" + evt.screenY);
            console.log("offsetXY::" + evt.offsetX + ":" + evt.offsetY);
            console.log("pageXY::" + evt.pageX + ":" + evt.pageY);
        }
    </script>
</body>

</html>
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

## 技术图示

![ad.gif](/images/duiyi/24249318b937.jpg.jpg)

*ad.gif*

![img_01@1x.png](/images/duiyi/1fa4a9261d07.jpg.jpg)

*img_01@1x.png*

![img_01@2x.png](/images/duiyi/c2215be632ad.jpg.jpg)

*img_01@2x.png*

## 相关资料

- 尺寸和位置.md
- 更多知识.md
- [-js必会常用知识点.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_2-javascript%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9_-js%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9~0fdf5a4e.pptx)
- [-运动1.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_3-JavaScript%E8%BF%90%E5%8A%A8_-%E8%BF%90%E5%8A%A81~3426ad8c.pptx)

---

⬅️ 上一篇：[eval](/2026/12/05/duiyi/1705-interview-m03-021/) ｜ 下一篇：[更多知识](/2026/12/05/duiyi/1707-interview-m03-023/) ➡️ ｜ 返回模块 ｜ 所属合集
