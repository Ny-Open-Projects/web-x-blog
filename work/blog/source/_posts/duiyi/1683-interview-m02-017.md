---
disableNunjucks: true
title: "堆叠上下文"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# 堆叠上下文
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 35 分钟 ｜ **篇目**：1683 / 2037


# 堆叠上下文、层叠等级与层叠顺序

经典真题：简述什么是层叠上下文、层叠等级、层叠顺序。

## 三维概念

平时看的 HTML 文档是平面的，但元素实际存在于**三个维度**：x 轴水平、y 轴垂直、**z 轴由屏幕内指向观察者**。层叠上下文就是 HTML 中的三维概念：**一个元素含有层叠上下文，它在 z 轴上就"高人一等"，离屏幕观察者更近**。通俗说：两个元素重叠时，谁盖住谁？

## 创建层叠上下文的三种方式

1. **根元素 html** 天生就是层叠上下文（根层叠上下文）——什么都没设置时，整个文档只有这一个；
2. **普通元素**：同时满足 `position` 非 static **且** 设置了 `z-index`（值不为 auto）；
3. **CSS3 新属性**（后面详述）：transform、filter、opacity<1、mix-blend-mode 非 normal 等。

## 最快示例

两个 div，第二个 margin-top: -100px 产生重叠——默认**后来居上**：都在根层叠上下文里，后面的 two 盖住 one。给 one 设置 `position: relative; z-index: 1`，one 产生层叠上下文、高人一等——红色盖住了蓝色。

## 层叠等级 vs 层叠顺序

- **层叠等级（stacking level）**：偏概念——同一层叠上下文中，等级越大越靠前；
- **层叠顺序（stacking order）**：具体规则，真正决定等级的东西。CSS 2.1 时代从低到高（图从下往上）：

> 层叠上下文的背景/边框 → z-index 为负 → 块盒 → 浮动盒 → 行内盒 → z-index: auto / 0 → z-index 为正

**关键理解**：不是 z-index 设多大都行——你若处于"块盒"这一层，z-index 设多大都越不过上面几层；反过来 z-index 为负的元素永远在背景之上、块盒之下。只有**处于同一层**时，才比 z-index 数值大小。

## 比较规则总结

1. 两元素**在同一个层叠上下文**中 → 按层叠顺序图比，同层再比 z-index；
2. **不在同一个层叠上下文** → 比较它们**各自所处的层叠上下文**的等级（"重复现象"：省级领导的小保姆都比县级领导的秘书等级高——比的是领导，不是秘书）；
3. 等级、顺序都相同 → **后来居上**，DOM 中靠后的在上。

## 六个实战示例

**例一（重复现象）**：one（z-index:1）和 two（z-index:2）各自产生层叠上下文；它们的子元素一个 z-index:99、一个 z-index:1——99 却被 1 盖住！因为两个子元素不在同一层叠上下文（各自往上找找到 one / two），比较的是 one 和 two 的等级，two 更大，**子元素 z-index 再大也没用**。

**例二**：box1、box2 只设 relative 没设 z-index → **不产生层叠上下文**，child1、child2 仍同处根层叠上下文，直接比 z-index。

**例三**：给 box1、box2 加上 `z-index: 0` → 各自成层叠上下文，children 不可比了；两父元素等级相同 → 规则三，后面 box2 的 child 在上。

**例四**：box 普通元素，img 设了 z-index: -1 → img 往上找找到根层叠上下文，按层叠顺序图，z-index 为负在块盒之下 → box 盖住图片。**反转**：给 box 也加上定位和很大的 z-index → box 自己成了层叠上下文，img 所处的层叠上下文变成 box——**box 现在处于"层叠上下文的背景/边框"那一层，z-index 设多大，img 都在它的内容之上**。

**例五（综合）**：parent（relative + z-index）产生层叠上下文，child1（z-index 大）盖 child2；child2 的两个子元素（child2-1 z-index:9、child2-2）都处于 child2 这个层叠上下文——**child2 的 z-index 是 -1 也不影响**：子元素永远在父层叠上下文的背景之上，比的是 child2-1 和 child2-2 之间的 z-index；child1 打开后仍在最顶层。

**例六（CSS3 的影响）**：parent 设了 z-index 但没定位 → 普通元素，child（z-index 负值）按规则被 parent 盖住；**给最外层容器设 `display: flex`** → 规则变化：**父元素为 flex、子元素 z-index 不为 auto 时，该子元素成为层叠上下文**——child 往上找找到的是 parent，parent 从普通元素变成层叠上下文（处于背景层），child 反而盖住了 parent。CSS3 中 transform 非 none、filter 非 none、opacity 非 1、mix-blend-mode 非 normal 都会产生类似影响。

## 答题口径

层叠上下文：HTML 的三维概念，具备它的元素在 z 轴上离观察者更近；触发条件三条（根元素 / 定位+z-index / CSS3 新属性）。层叠等级：概念，等级越高越靠前。层叠顺序：具体规则图，真正决定等级；同层才比 z-index 数值。跨层叠上下文比较父级等级，全相同则后来居上。把六个示例自己写一遍，这题就稳了。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好，本篇的话，下面分析这个知识点：层叠上下文。 ，首先的话，这边的话还是一道这个经典真题。 这里的话，他问你，请简述什么是层叠上下文，以及什么？ 以及这个什么是层叠等级，还有什么是层叠顺序？
你看这边的话，涉及到让你简述这边是好几个这个概念那这边的话，一个来看。 那首先的话来看这个层叠上下文，在介绍这个层叠上下文之前的话，首先要介绍一下这个 HTML 文档中一个这个三维的这个概念。 这个的话，其实在之前讲这个变形的时候，你如果听过我这个变形，就是在讲这个三 D 变形的时候，这个是介绍过的。 这个说的是什么？
就是平时的话，从这个设备终端，看的这个 HTML 文档，它都是一个什么？ 都是一个平面的。 ，比如说举个例子，比如说我这边的话，打开了这个淘宝？ 淘宝的话，你看这边，当我浏览这个淘宝的这个首页的时候，它就是一个HTML文档？
那这边的话，看上去它是一个平面的？ 但是，实际上，实际上实际上的话，HTML文档中的这个元素，它是存在于三个维度中的，哪三个维度？ 有一个X轴。 有一个 Y 轴，还有一个什么？
还有一个 Z 轴，看到没有？ 还有个 Z 轴。 X 轴的话，它表示的是水平位置； 而这个 Y 轴的话，表示的是这个垂直位置； 而这个 Z 轴， Z 轴的话，它就表示啊屏幕由内向外的这个位置。 这边的话，我有一张图，有张图，你看这个图就非常好理解。
这个的话是 X 轴，这个是 Y 轴然后接下来的话，这边。 这边是不是就是Z轴？ 面向就是离这个就是面向这个屏幕观察者的，面向这个屏幕观察者。 OK，好，然后这边的话，要讨论的这个层叠上下文，它就是HTML中一个什么？
一个三维的这个概念。 如果一个这个元素它含有这个层叠上下文，那么它在这个Z轴上面，它就高人一等。 ，那它最终的表现是什么？ 最终的表现就是它离的这个屏幕观察者更近。
其实再说通俗一点就是什么？ 就是你两个元素，比如说折叠了？
然后谁盖住谁？
一般来讲的话，你离这个屏幕观察者更近的，它是不是会盖住这个离屏幕观察者更远的？ 所以主要就是讨论一个，你这个元素就是重叠的时候谁盖住谁？ OK啊那现在的话，下面分析，这边，这个我如果想让一个元素更加靠前，那我干嘛？ 我就给它创建一个层叠上下文。
那具体的创建方法有哪些？ ，下面分析。
首先的话，这边有三种，第一个的话就是 HTML 中的这个根元素，就 HTML 那个标签，它本身就是一个层叠上下文啊
称之为什么？ 称之为这个根这个层叠上下文，OK。 ，正常情况下的话，就是你如果没有其他元素，没有设置任何的这个层叠上下文的话，那这个整个文档里面就一个层叠上下文，就是什么？ 就是这个 HTML 跟层叠上下文。
OK，好，然后如果我要手动设置的话，比如说我是一个普通元素，普通元素我要手动设置，怎么设置？
## 首先的话，我要给它设置定位，定位的话就是这个 position 属性
当知道这个 position 属性，它有五个。 有五个。 那这里的话就是非 static ，也就是说非静态定位。 因为我默认是不是就是静态定位？
所以这里的话，首先第一个条件，你这边的话要设置定位，定位的值是非 static。
然后接下来第二个条件要设置什么？
要设置 z index ，要设置这个值。 当你啊具备这两个条件的时候，那这个普通元素的话，它也会啊产生一个层叠上下文。 看到没有？ ，它也会产生一个层叠项，这个上下文。
然后接下来第三个，第三个就是什么？
第三个就是的这个 CSS 三，CSS 三里面有一些这个新属性，这些新属性的话也可以产生这个层叠上下文。 那这边的话，一会儿下面分析，？ OK，好，那接下来的话，这边赶紧来试验一下。 我这边呢举了一个很简单的例子，比如说我这边的话有两个 DIV，这边来看一下两个 div，一个是 div one，一个是 div two然后接下来的话，我这边让此处设置这个样式然后接下来就直这个样式很简单，我就直接把它拷贝过去。
这边的话给了一个 style，来简单看一下。 这边的话，这个 div 宽两百，高两百。
然后接下来 one 是 red，然后接下来 two 是有一个这个 blue然后接下来第二个这个呃第二个 div 我设置了一个 margin top，只不过我设置的是一个负值
负一百，那此时的话，两个 DIV 是不是就会产生一个折叠现象那这边下面分析，好，这边打开，打开之后，你看一下，那现在的话，默认就是谁盖住谁，是不是第二个这个 DIV 盖住第一个 DIV？ 第二个盖住第一个，为什么？ 原因很简单，你这边的话，现在的话。 现在的话，他们两个这个 DIV 对于他们两个来讲的话，他们你没有设置这个层叠上下文。
那现在的话，他们就是处于什么？ 处于这个根层叠上下文，就是这个 HTML ，就这个 HTML 根层叠上下文里面然后接下来这两个的话，那现在它的这个层叠的顺序就是什么？ 就是哪个在后面，就哪个就盖住谁？ 你看这个 two two 的话，是不是在这个 one 后面？
所以说它就满足什么？ 后来居上原则，就后面的元素会盖住前面的元素。 ，这个很好理解吧？
然后接下来的话，我这边我做一件事情，我做什么事情？
我这边的话，我给这个 one 设置了一个 position relative，是不是设置了一个定位？
然后同时的话，我设置了一个什么？
设置了一个 z 栏 index那不得了。 那你这边的话，你这个万这个元素，它就会产生一个什么？ 它就会产生一个层叠上下文？ 它产生一个层叠上下文。
根据刚才所讲的，你产生这个层叠上下文，这边产生了这个，如果一个元素含有层叠上下文，它就什么？ 它就是在 Z 轴上面高人一等。 最终表现就是什么？ 就是它离屏幕观察者更近。
那既然它离屏幕观察者更近了，那就应该是谁盖住谁？ 是不是应该红色的这个 div 盖住这个蓝色的 div那这边此处试一下这边的话把它打开，这边这样子，可以实时的看到这个效果这边给红色的啊设置一个 position relative，然后设置个 z index，给个一根据刚才所讲的，当你设置了这两个属性之后。 让我的这个 one one 的话，是不是就是有这个层叠上下文？ 具备这个层叠，它就会生成一个层叠上下文。
那它的话就会比你的这个普通元素是不是高人一等？ 高人一等那接下来这边保存。 你看这边的话，是不是就是红色的这个盖住了蓝色的这个？ 看到没有？
你看这个的话，就是一个层叠上下文，一个这个最快速的一个示例。 OK。 ，看上去的话，是不是还是挺简单的那这个东西真的就这么简单吗？ ，其实不是，其实不是。
这里面的话，其实还会涉及到一些深层次的概念。 那这边下面分析。 那这里的话还会涉及到什么？ 一个就是层叠等级，另外一个是层叠顺序。
OK，这两个东西，这两个概念，一个来看。
## 首先的话，这个层叠等级，层叠等级的话，这个英这个英语叫做
这个 stacking level，它是什么？ 它是一个偏概念的东西。 它指的是什么？ 它指的是如果两个元素，两个元素在同一个层叠上下文中，两个元素如果在同一个层叠上下文中，然后，层叠等级越大，你的这个元素等级越高，它就干嘛？
它就越靠前。 看到没有？ 它是一个偏概念，一个偏概念的这个描述那接下来这里就会有个问题，什么问题？ 你说这边层叠这个层叠等级越大的元素越靠前，我怎么知道它层叠等级大不大？
有的说这个，我设置就好了吗？ 我设置那个 z 栈 index， z 栈 index，然后接下来的话，我这边给它设置，设置的值越大，它的等级就越大。 ，这个呢确实是，你可以通过 z index。 来设置这个层叠等级，但是，它这个层叠等级其实更多的是通过什么？
通过层叠顺序来体现的，知道吧？ ，不是说你光设置一个层叠这个层叠等级，我把那个值 z index 设置大一点儿，它这个等级就很高，不是？ 这里还有一个很关键的东西叫做层叠顺序，层叠顺序的话，这边叫做 stacking order，它就是一个具体的规则了。 那这边下面分析，在这个 CSS 二点一的这个年代，注意是 CSS 二点一，就是这边先不讨论 CSS 三，先不讨论 CSS 三。
那的这个层叠顺序遵循什么？ 遵循下面这张图，你看一下。
## 首先的话，这个层叠上下文这个背景，它是在最下面的
然后接下来 z-index 为这个负，好，然后接下来的话，这边的话是这个
block ，块儿盒，然后接下来这边浮动的这个盒子，然后接下来的话，这个行内盒，然后接下来 z index auto ，然后接下来 z index 零，然后接下来 z index 为正。 你看这边的话，是不是会有这么几个这个不同的这个顺序？ 说不是说简单的我把这个 z index 值设置的越大，它的等级就越高。 你比如说你现在的话处于这个层级哪个层级，就是这边的话你是属于这个 background。
设置这个背景。 那你如果现在是处于这个层级的话，你把那个 z index，你无论设置为多大，你都不可能超过这个层级。 看到没有？ 比如说我在这个层级，我在这个层级，这个层级，我哪怕我把这个 z index 我设置为负的，而且很小很小。
然后这边的话，我现在处于这个层级，我把这个 z index 设置的很大很大，但是你都不可能跨越它，知道吧？
说真真正正决定这个层。 这个层这个层叠等级的，它是什么？ 它是层叠顺序！ 我再说一遍，就是决定你层这个层叠等级究竟是大还是小，它是靠什么来决定的？
靠层叠顺序来这个决定的！ 当然，你如果这个层叠顺序，比如说我现在就在同一层，现在都在这一层，看到没有？ 都在这一层，那都在这一层的话，那就是根据什么了？ 说根据你这个 z 栏 index 的值？
值越大。 它等级越高，明白吧？ OK，这边呢是关于这个层叠等级和层叠顺序，一个是概念，一个是具体的规则。 层叠等级是概念？
等级越高，它越靠前，而这个层叠顺序它就是具体的规则了。 究竟谁在最下面，谁在第二层，谁在第三层，是不是有个具体的规则？ OK，好，那接下来这边来看一下。 刚才的话讨论的是什么？
讨论是两个元素，它如果在同一个层叠上下文里面。 现在的话，两个处于同一个层叠上下文中。 那接下来这边比较的话，就是按照这个层叠顺序来比较那这里的话还有一种情况，什么情况？ 如果我两个元素不在同一个层叠上下文中，我两个元素压根就没有在这个两就是同一个层叠上下文中，那这个时候怎么比较？
这个时候比较的就是他们所在的层叠上下文的这个层叠等级，也就是所谓的重复现象。 重复什么意思？ 就是比如说，一会儿我会举例子，我一会儿会举例子。 这里边我举了一个生活中的例子，下面分析。
假设的话，有一个这个官员A，他是这个省级领导，他是省级的。 另外一个什么？ 另外一个领导他是县级的，一个省级领导，一个县级领导省级领导下面他有一个秘书，他有一个保姆； 县级领导他也有一个秘书，也有一个保姆。 那请问，那我这边的话，我这个A一A杠一和B杠一虽然都是秘书，但是你觉得这两个有没有可比性？
是完全没有可比性？ 我一个是省级的，一个你这个是县级的？ 那我这个秘书，我这个秘书肯定是比你的这个秘书，这个B杠一是不是要大？ 甚至我这边的话，我这个省级的这个保姆，我的一个小保姆，我的等级都比你的这个县级领导的这个秘书等级要高得多。
看到没有？ ，所以它比的就是他们所处的这个层叠上下文的层叠等级。 一会儿举个例子，就知道了，好不好？ OK，好。
然后关于现在的话，这个概念，概念的话就讲完了
那接下来的话，这边就来看一些这个实战的这个示例。 ，通过这些实战的示例的话，来加深对这个层叠上下文的一个理解。 那在讲这个实战示例之前的话，这边的话先来做一个总结。 那这边的话就是这个层叠上下文它的这个等级究竟是如何进行判断的？
## 首先看比较的两个元素是否在同一个层叠上下文中，看到没有？
## 首先比较好，如果是，如果是
那如果是的话，那就是谁的这个层叠等级大，谁就在上面。 那我怎么看这个层叠等级大？ 是不是根据上面的这个层叠顺序图？ 根据这个层叠顺序图啊那接下来如果两个元素没有在同一个层叠上下文中，那我比较什么？
是不是比较它的这个层叠上下文的这个层叠等级？ ，比较这个层叠上下文的层叠等级。 ，一会儿会举例子啊然后接下来，如果两个元素它的这个层叠这个层叠等级也相同，层叠顺序也相同，也就是说什么都相同，那这个时候就是什么？ 这个时候就是后来居上，后来居上，就是 DOM 结构中后面的元素它的这个层叠等级在前面的元素之上。
OK，这边呢就是做了这么一个总结。 你回头的话，每次你做这个层叠上下文的这个题的时候。 你可以把这个就是这一块儿，自己拿出来再看一看，那接下来的话，就要开始来写这个例子了，写一点这个实际的例子，来加深这个印象。 OK，好，那我这边，这个示例一，我就先把这个，我直接把HTML结构我把它拿过来。
HTML结构，好，拿过来，拿过来之后，这边看一下，这边有两个盒子，一个one，一个这个two。
然后接下来两个盒子里面又分别有什么？
有这个纸盒子，纸就是它们的纸元素。 纸元素的话，然后接下来的话，这边的话设置了 z index 是九十九，这边的话设置 z index 是一。 那很明显，它的 z index 九十九要比它是不是大得多？ ？
当然你现在的话没有设置这个定位，还没有任何意义这边把这边的这个代码把它补全。 OK，好，这边，首先 div。 div的话，宽给个两百，高给个两百，好，然后接下来的话，这边的话，点万是谁？ 点万是不是这个大盒子？
就这就是这边第一个，第一个部分点万的话，我这边我给了它一个半光的 color red然后接下来的话，这边 position relative，然后 z 栏 index 一啊，我这边的话直接把它拿过来吧。 我这边就不敲了，这边拿过来，直接拿过来分析把它拿过来，拿过来之后，下面分析。
## 首先的话，这边先不考虑这个 item，把东西弄简单一点？
先不考虑 item那接下来这边下面分析，来到的浏览器，这边保存一下。 OK，那现在的话就是什么？ 现在就是简简单单的有一个 div one。 那这个是不是的 div one？
有一个 div two，那这个是不是的 div 这个 div two ？
然后接下来一个 one，一个 two 啊
然后接下来他们的话， one 和 two 有没有这个层叠上下文？
有没有？ 有？ 有。 为什么？
你这个 one 你设置了定位，然后设置了 z-index然后接下来这个 two 也设置了定位，设置了 z-index。 OK那接下来第二个问题。 它们俩的这个层叠上下文，就这两个，这个层叠上下文和这个层叠上下文，谁的等级高？ 谁的等级高？
是不是很明显？ 这个 two 的等级高？ 为什么？ 因为它的这个 z index 值为二，你的 z index 值是多少？
是不是一？ 一，OK，好。
然后接下来的话，把这个注释打开把这个注释打开
这里的话，万下面有个子元素。 Two下面也有一个子元素两个子元素的话都是什么？
## 首先都是定位了的？
都是定位的了然后接下来这边呢都设置了 z- index，都设置了 z- index那接下来的话，这边下面分析，我这边一保存，你这边看一下，one 下面的这个盒子是什么？ 是这个 black，也就是说是一个这个黑色的盒子，黑色，但是它是这个宽高一百，一百two two 的话，它这边的话。 ，也是一个宽高是一百。 ，你看一下现在谁盖住谁，谁盖住谁，是不是很明显？
这个 two 下面的这个子元素盖住了什么？ 是不是盖住了 one 下面的子元素？ ，明明我这个 one 下面的这个子元素，我 z index 是九十九？ 比你这个大得多，为什么是你盖住我？
而不是说我这个黑色的盖住粉色的？ ，偏偏是粉色的盖住黑色的，回头的话来看，反复来找，好，这边来看，首先的话，他们两个是否处于同一个层叠上下文？ 有没有在同一个层叠上下文？ 有没有？
你这边你回头看一下有没有？ 是不没有？ 对于这个 item 来讲，它所处的这个层叠上下文，它往上找是不是找到这个 one？ 这个 item 它所处的层叠上下文往上找是不是找到这个 two ？
他们没有处在同一个层叠上下文。 那么，如果不处在同一个层叠上下文，比较什么？ 是比较的是他们所处的层叠上下文的层叠等级？ 也就是最终比较的是这个 one 和 two 的层叠等级。
那 one 和 two 的层叠等级谁大？ 你看一下，是很明显这个 two 要大？ 这个 two 要大。 ，所以说最终的话，无论你这个子元素，无论你的这个子元素，你的 z index 有多大，那不好意思，你所处的这个层叠上下文，层叠上下文就比这个另外一个子元素它所处的层叠上下文等级要低。
说无论你多大，你都是被这个第二个是不是压着的？ 看到没有？ 被第二个压着的，这个就是所讲的这里。 这里，所谓的重复现象，看到没有？
重复现象啊这是第一个实例。 OK，好，那接下来的话，这边下面分析第二个实例把这个边的话还是重新拿过来啊把这儿拿过来，格式化一下然后接下来这边的话，把这个样式把它拿过来然后这里。 把拿过来，OK，格式化一下那接下来这个的话，来观察一下。
首先的话，这边仍然是 box 一下面有一个 child 一，box 二下面有一个 child 二上去的话看一下这个 CSS 结构
CSS 结构的话，这个 box 一、box 二都设置了什么？ 都设置了 relative 。 但是虽然设置了 relative，但是有没有设置 z-index？ 有没有设置？
说没有设置 the index ？ 没有设置 the the index，他们会不会生成这个层叠上下文？ 是不会生成？ 那么对于这个壳的一和壳的二来讲，他们俩是不是处于同一个层叠上下文？
## 注意，你这边的话，你可以把视频暂停了，自己思考一下，是不是处于同一个层叠上下文？
是不是？ 你不要看着这边，这个嵌套它在这个 box 一下面。 这个在 box 二下面，但是你 box 一和 box 二，你刚压根儿就没有产生层叠上下文。 说 child 一、child 二，他们仍然是什么？
仍然是处于同一个层叠上下文。 哪个层叠上下文？ 就是的这个 HTML，根层叠上下文。 OK，好，那他们处于这个同一个层叠上下文的话，那比较就是比较什么？
是比较这个 z index ？ 比较 z index， z index 值谁大？ 谁就在上面？ 所以说应该是这个盒子，就宽两百高一百的在上面，然后宽一百高两百的在下面那这边下面分析，这边你保存，你看是不是这个盒子在上面，这个盒子在下面？
OK，好，然后接下来的话，下一步下一道题，下道题四例三，四例三的话，就把上面的这个CSS。 稍作修改，稍微做一个修改。 给这边 box 一和 box 二，代码？ 这边的话，添加这两行代码。
你注意，添加了这两行代码之后，结果就不一样了。 ，这个 relative 本身就有？ OK，那就添加了一个什么？ 添加了 z- index 等于零这个时候，当你一添加之后，然后接下来来分析一波。
那现在的话。 这个对于 child 一来讲，它所处的这个层叠上下文是不是就是 box 一了？
然后对于这个 child 二来讲，它所处的这个层叠上下文就是什么？
是不是就是这个 box 二？ 那它现在就是什么？ 它现在就是不在同一个层叠上下文下面？ 那如果不在同一个层叠上下文，这边下面分析，不在同一个层叠上下文，比较的是什么？
比较的是层叠上下文的什么？ 是不是层叠等级？ 陈列等级，也就是说他们的这个副元素，也就是 box 一和 box 二的陈列等级。 那 box 一和 box 二它们的这个陈列等级是不是都是什么？
是不是都是一样的？ ？ 你看这边的话设置都是设置一样的。 那这个时候怎么搞？
这个时候咋办？ 这个时候的话，那就应该是这边第三条了。 当两个元素陈列等级相同，顺序也相同的时候，干嘛？ 是不是后来居上？
后面的元素的这个层叠等级在前面的元素之上。 那看谁在后面？ 谁在后面？ 是 box 二在后面？
box 二在后面的话，那就是应该是谁在上面？ 是不是这个？ 这个宽一百高两百的？ 是不是它在上面？
是不是啊那这边下面分析，这边保存，看到没有？ 是不是就是第二个跑到上面去了？ 就跑到上面去了！ 这边的话是这个例子。
你每个例子我讲完之后，你如果就是稍微有点没反应过来，你可以自己把这个视频暂停一下，暂停一下之后，然后来看一看。
然后接下来结合什么？
结合这边的这个总结，OK，结合这边的总结，再看一看然后接下来再看下一个，再看下一个，下一个是这个，下一个的话有个这个图片我这边还是仍然把这个 HTML 结构拿过来，然后把这个 CSS 拿过来，好，放到这个位置然后接下来的话，这边仍然来分析一波，来分析一波这边的话，box box 下面有一个什么？ 有一个 image，但是对于 box 来讲，它只设置了定位？ 只设置了定位，没有设置什么。 没有设置这个 in z index，那你这个 box 就是一个什么？
是不是就是一个普通元素而已？ 就是一个普通的这个会计元素啊然后接下来对于这个 item item 就是这个 image ，这个图片。 对于这个图片来讲，它设置了定位和 z index，那它是不是就是会有一个这个层叠上下文？ 但是对于这个 item 来讲的话，它要去找它所处的层叠上下文的话。
会找到谁？ 是不是会找到这个 HTML？ 会找到这个 HTML，这个跟层叠上下文啊那接下来的话，现在的话是谁盖住谁？ 你这边的话，你的这个 box box 是一个普通的元素然后接下这边的话，你是设置了一个这个负一，设置了一个负一根据这边根据这边这个层叠顺序，那你这边，是不是就是你的这个 box 会盖住谁？
是不是盖住这个 z index 为负的值的这个元素？ 好了，接下来这边下面分析。 ，保存，看到没有？ 是不是就是这个 box 会盖住这个图片？
会盖住这个图片？ 但是我这边的话，我如果稍作修改，稍作修改，我这边的话 z index，我给这个 box 设置个 z index，比如说我给它设置很大，设置一个九。 九万九千九百九十九，设置的很大然后接下来的话，看上去的话，我这边一保存的话，那仍然是应该是它盖住它。 但是你这边你看一下是不是？
那这边一保存，你看谁盖住谁？ 是不是这个图片盖住了这个 box？ ，这个就很奇怪了？ 为什么反而是这个图片盖住了 box ？
原因很简单。 你这边的话，你现在给 box 设置了什么？ 设置了又设置了这个定位，又设置了这个 z index。 那这个 box 是不是会变成一个层级上下文，或者说产生一个层级上下文？
那对于这个 image 元素来讲，它往上找的话，它找到它所处的层级上下文就不再是 HTML 根元素了，之前的话是 HTML 根元素。 之前是 H 这边根元素，但现在就不是了。 现在找到的是谁？ 现在找到的话，它是这个 box，找到是 box 。
box 是它所处的这个层叠上下文。 那 box 是它所处的这个层叠上下文。 那接下来你这边仍然看这个图，仍然看这个图。 那你这个 box 的话就处于哪一层？
是不是处于这一层？ 是不是处于这一层？ 刚才 box 是处于这一层？ 刚才我 box 是普通元素，所以刚才 box 是处于这一层。
但是你现在的话，你给它设置了一个 z index 之后，它反而的话，对于这个 item 来讲，对于这个 image 来讲，它能找到的这个层里所处的层里上下文是不是就是它了？ 所以现在 box 就处于哪一层？ 就处于这一层了。 这一层的话，无论你的 z index 设置为多大，你是不是都不可能超过这一层？
是不可能超过这一层？ 说这里的话，就是为什么你看到这个 box，我明明这边设置很大。 反而的话，就是还是在什么？ 还在这个图片下面，就是这个原因，明白吧？
就是这个原因啊这边的话是这个示例然后这边继续然后接下来的话，示例六，下面分析这个示例六。 示例六的话，代码稍微长一点，但是一点都不难哈这边下面分析然后接下来的话，这里把这个 CSS 把它拿过来。 OK，好，然后接下来这边保存一下，这里保存一下，好，这边保存一下，好，保存了之后，然后接下来出现了是不是很多个这个相互重叠的这个DIY那接下来这边一层来看，首先的话这边有一个这个parents，然后接下来有个child一，有个child二。 ，那这边，先把什么？
先把这个 child 二下面的子元素，先把它注释掉。 ，注释掉了之后，然后接下来这边有个 parent，有个 child 一、child 二。 那接下来来分析一波。 parent，首先来看 parent，parent 的话会不会生成层叠上下文？
是会，因为你这边有定位有 z index。 那对于 child 一以及 child 二来讲，他们所处的层叠上下文就是谁？ 是不是就是这个 parent ？ 好了，child 一和 child 二。
它是属于什么？ 是同一个层叠上下文下面，那同一个层叠上上下文下面，是不是 z index 值谁大，是不是谁就在上面？ 那很明显，这个 child 一它的 z index 值更大，它是不是就是应该是盖住这个 child 二？ ，你看这边，我比如说把这个 child 一注释掉，你看这边是不是 child 二？
然后接下来把这个 child 一再打开，看到没有？
它是不是把它盖住了？ OK那接下来这边我先还是把“child一”注释掉啊那接下来对于“child二”来讲，“child二”来讲的话，它下面是不是有一个“child这个二杠一”和“child二杠二”？ 把它打开，把它打开然后“child二杠一”和“二杠二”对于这两个盒子来讲，它们所处的这个层叠上下文是谁？ 是不是就是这个“child二”？
“child二”就是它们两个，就这两个盒子，“二杠一”和“二杠二”。 它们所处的层叠上下文，那也就是说，峭的二杠一和二杠二，它们两个的话就是，处于同一个层叠上下文。 那同一个层叠上下文的话，那这边的话是不是就谁大谁在上面？ 那也就是说，你看这边很明显，是不是二杠一应该在二杠二的上面？
那关键是这里，这里很有意思。 这边的话，峭的二是多少？ 峭的二是负一，然后这边是九。 那加这边是负的九？
那难道说就是你的翘的二会在这个二杠二的上面吗？ 思考，思考，翘的二会在翘的二杠二上面吗？ ，不会，不会，为什么？ 因为对于这个二杠一和二杠二来讲，他们所处的是什么？
他们所处的承连上下文是不是这个翘的二？ 也就是说，翘的二是处于哪个等级？ child二的话是处于，就是层叠顺序中，是不是这一块？ 这一块，所以你这边，无论你这个child二，你这个z index设置为是多少，那我这边，这个二杠一和二杠二，我都会在你的上面，而不可能跑到你的下面？
那但是这两个元素的话，这两个元素的话，因为它们是处于同一个这个层叠上下文。 他们俩比的就是什么？ 这比的就是 Z index 啊那这边下面分析这边保存，看到没有？ 二杠一盖住二杠二，但是，无论是二杠一还是二杠二，他们都会干？
是不是都在翘的二上面？ 在翘的二上面，因为你这翘的二是什么？ 是不是背景？ 背光的背景，它是处于刚才说了，它是处于这一层的？
好好，然后接下来的话，我如果再把这个翘的一打开，请问翘的一应该是在哪个位置？ 你想一想，翘的一应该是在哪个位置？ 这个时候的话，这个翘的一、翘的一和翘的二，刚才比较的话，翘的一和翘的二谁在上面？ 是不翘的一在上面？
那你既然这个翘的一在上面的话，那我把这个翘的一打开，那它也是在什么？ 是不是也是在最上面？ 也是在最上面？ OK，这个就是一个比较综合的这个示例。
可以把这个示例自己再看一看，？ ，这个示例的话，就把刚才的上面的那几个知识点就都用到了啊然后接下来的话，最后，最后的话，把这个，把这个 CSS 三中这个属性对这个层叠上下文的影响。 ，把这个说一下。 刚才在讲这个层叠上下文的时候，回到前面，前面在讲这个层叠上下文的时候，在哪个位置？
在讲那个深层层叠上下文。 ，在哪个位置？ 我看一下。 ，这里，这里，这边讲的是什么？
是不是 CSS 二点一年代？ CSS 二点一的这个年代。 CSS 3 的话，它新增了很多属性。 那很多属性的话，它是对这个层叠上下文，它也是有影响的。
那下面分析哪些？ 比如说这边父元素的 display 属性值为 flex，子元素的 z-index 属性值不为 auto 的时候，子元素它会变成一个层叠上下文元素然后接着这边 offset，它属性值不是一的时候，它会变成一个层叠上下文元素。 ，包括什么这个 transform 属性值不是 none ，然后这样还有这个 mix blend mode 不是这个 normal ，然后这样这个 filter 不是 none ，你看是不是就是 CSS 中很多属性它都会对这个层叠上下文有影响？ 那这边看一个就好了，看一个就好，就是知道，知道这么一个现象就好了。
比如说这个，拿这个来举例首先把这个结构拿过来然后加这边的话，把这个代码拿过来这里，好，来下面分析，简单看一下这个代码。 这里的话有一个这个 box，box 下面有一个这个 parent，parent 下面有一个什么？ 是不是有一个这个 child然后接下来这边的话，对于这个 child 来讲，child 的话它本身啊这边设置了定位，设置了 z index然后接下来对于这个 parent 来讲，你设置了 z index，但是你没有设置什么？ 你有没有设置定位？
这没有设置定位？ 没有设置定位，没有设置定位的话，那你这个 parent 就是一个什么？ 是不是就是一个普通的这个元素？ 普通的元素。
那对于我这个 child 来讲，child 它现在所处的层叠上下文就应该是什么？ 它现在所处的这个层叠上下文是不是就是应该是 html？ 跟陈列上下文？ 跟陈列上下文，好，它在这个跟陈列上下文下面，然后这样它也在跟陈列上下文下面，好，然后这样两个进行比较的话，它是普通元素，它是这个 z index 为负值的，那是不是它应该在下面？
它应该在上面？ 你看这个图，看的这个陈列顺序图，一个是普通的盒子，现在这个 parent 是不是就是普通的盒子？ 而这个 z index 就是那个 child。 Child的话是不是z index是负值？
所以它的话就应该在什么？ 它是不是就是应该在上面？ Parent应该在上面？ 保存一下，下面分析是不是。
你看一下，Parent是不是就在上面那接下来的话，我这边的话我做一个小小的修改。 什么小小的修改？ 我这边的话给点box，注意点box是谁？ 点box是这个盒子，也就是他们最外层的这个容器我设置一个display。
为一个 flex，当我给它设置一个 display flex 的时候，好，那接下来这边下面分析，这边就变了，这边就变了。 来看这里，当父元素 display 为 flex 的时候，父元素谁 box 是不是设置了？
然后子元素的 z-index 不为 auto 的时候，子元素就这个 parent，它的 z-index 是不为 auto那么这个时候子元素
它就是，它变成了一个层叠上下文元素，什么意思？ 什么意思？ 也就是说，我现在的话，对于我这个“翘”的来讲，对于我这个“翘”的来讲，我往上找，往上找，找我所处的层叠上下文，就不再是找到这个 HTML 根元素了，找到的是谁？ 是不是找到的是 parent？
parent 是我的什么？ 是我的这个层叠上下文，看到没有？ parent 是我的层叠上下文。 那么现在的话，parent就从刚才的一个普通元素变成了什么？
就是刚才，刚才parent的话是不是在这一层？ 一个普通元素，它就变成了什么？ 它是不是变成了一个这个层叠上下文？ 变成了一个这个层叠上下文，变成了一个背景。
OK，所以说我这边的话，我的这个俏的，是不是就是应该是在你的这个parent之上？ 那这边下面分析是不是。 ，这边保存，看到没有？ 那我这边我现在这个 child 是不是就在你这个 parent 之上了？
所以说这个 CSS 三里面的一些属性，它确实确确实实也会干嘛？ 也会对的这个层叠上下文是不是产生影响？ ？ 也会产生影响这个的话就不一个看了。
这个你有兴趣你自己下来啊做一下这个实验，我就不一个带着看了，OK那本篇的话，就介绍了关于这个层叠上下文、层叠等级以及层叠顺序。 那你这边在回答这道题的时候，是不是也就可以回答了？ ，首先层叠上下文的这个概念，什么是层叠上下文？ 就是这边，层叠上下文的话，它是有一个这个 x 轴、y 轴和 z 轴。
你的这个层叠上下文，然后等级越高，是不是离这个屏幕观察者越近？
然后层叠上下文的触发条件，这边三个啊
首先的话，这个跟层叠上下文，然后普通元素设置 position 属性为非 static，然后有这个 z index，它就会创建一个层叠上下文然后加 z 这个 c 三中一些新属性也可以产生层叠上下文
刚才是不是看了？
然后接下来这个层叠等级，层叠等级的话，它是一个概念啊
理论上来讲的话，就是等级越高，它就是。 ，越靠前？ 那等级我通过什么来评判等级？ 那这边是不是有个层叠顺序？
通过这个层叠顺序。 当然，我如果我是在一个顺序里面，那是不是就是看这个 z index 的这个值？ OK，好，这个就是关于整个层叠上下文的这个内容。 下来的话可以自己再看一看，把刚才的那些示例自己再写一写，本篇就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

- 层叠上下文.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [settings.json](../../materials/frontend-interview-css-master_frontend-interview-css-master_17.%20%E5%A0%86%E5%8F%A0%E4%B8%8A%E4%B8%8B%E6%96%87_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~8808d999.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[CSS渲染性能优化](/2026/12/05/duiyi/1682-interview-m02-016/) ｜ 下一篇：[CSS3 遮罩](/2026/12/05/duiyi/1684-interview-m02-018/) ➡️ ｜ 返回模块 ｜ 所属合集
