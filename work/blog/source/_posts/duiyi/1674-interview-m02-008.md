---
disableNunjucks: true
title: "CSS层叠继承规则总结"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS层叠继承规则总结
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 18 分钟 ｜ **篇目**：1674 / 2037

**导语**：面试真题——「请简述 CSS 中的层叠规则」。本篇是"CSS 属性计算过程"四步法的第 2、3 步展开：**层叠冲突**怎么裁决（重要性→专用性→源码次序）、**继承**怎么走（四个继承关键字 + 就近原则）。前置建议先听属性计算过程那篇，两篇是配套的。

## 本篇路线

- 回顾：属性计算四步——确定声明值 → 解决层叠冲突 → 用继承 → 用默认值
- 层叠三因素：importance / specificity / source order，按重量级排列
- !important 的地位与"尽量别用"的理由；专用性（权重）四位记分法与例题演算
- 权重相同时看源码次序——"层叠"二字的本义；被覆盖的声明并未消失
- 继承四关键字 inherit/initial/unset/revert + 继承的就近原则

## 正文

### 一、回顾：属性计算四步

每个元素拥有**所有** CSS 属性（哪怕你只写了一个 color），每个属性都要经过计算得到最终值，步骤：① **确定声明值**；② **解决层叠冲突**；③ 无声明值则**使用继承**；④ 继承也拿不到则**使用默认值**。本篇展开第②③步。

### 二、层叠三因素：重要性 → 专用性 → 源码次序

CSS 全称 Cascading Style Sheets——**层叠样式表**，cascade（层叠）正是它的灵魂。多个声明冲突时按三个因素裁决，**重量级从高到低**：

1. **重要性（importance）**：`!important` 让一条规则永远压过其他规则。实验：`p { color: red }` 与 `p { color: blue !important }` 冲突，最终蓝色，red 被划掉。**但建议万不得已才用**——典型场景是覆写组件库的默认样式；它破坏层叠的正常工作方式，调试也困难；
2. **专用性（specificity，即权重）**：都没有 !important 时看权重——**选择器能匹配的元素越少，专用性越高**。元素选择器一选一片所以最低，类更高，ID 唯一更高；能赢过 ID 的只剩 style 和 !important；
3. **源码次序（source order）**：前两者都打平时，**写在后面的赢**——"层叠"的本义就是把前面的盖掉。

### 三、权重记分法与演算

权重用"千位/百位/十位/个位"记分：

| 位 | 选择器 | 每个记 1 |
|---|---|---|
| 千位 | 内联 style | +1000 |
| 百位 | ID 选择器 | +100 |
| 十位 | 类选择器、属性选择器、伪类 | +10 |
| 个位 | 元素选择器、伪元素 | +1 |

**通用选择器与组合符（+、>、~、空格）不记分**。演算三例：`h1` → 1；`#app` → 100；`div p::after` → 1+1+1=3；`li a[href]` → 1+1+10=12；`.test li a.x` → 10+1+1+10=22。冲突时**比较总值，大者胜**。注意：权重只在"多个选择器都**选中**了同一元素"时才有意义——都没选中就轮不到权重出场（见第五节）。

### 四、权重相同与被层叠的真相

`p{color:red}` 与 `p{color:blue}` 权重同为 1，最终蓝色——**后者在源码里更靠后**。还有个易被忽视的真相：**多个匹配的规则都会应用到元素上**，只是输家被层叠掉了——DevTools 里被划掉的 red 声明其实曾被应用，一条删除线标记它的败局。

### 五、继承：四个关键字与就近原则

无声明值时走继承。CSS 为继承提供四个值：

| 值 | 含义 |
|---|---|
| inherit | **继承父元素**的值 |
| initial | 用**浏览器默认样式表**中该元素的值；默认样式没设则自然继承 |
| unset | 重置为**自然值**：可继承属性表现为 inherit，否则表现为 initial |
| revert | 恢复到用户自定义样式所定的值（用得少，了解即可） |

重点记前两个。继承还有**就近原则**：`<div id="one"> <div id="two"> <p>` 中 one 设红、two 设蓝，都没选中 p——p 继承**更近的 two** 的蓝色。最后防一个学晕点：一旦某个选择器**选中**了 p（哪怕权重只有 1），就**没有继承什么事了**——选中 > 继承，永远；只有"没人选中"时才比继承链上的远近。

### 六、答题模板

「请简述 CSS 层叠规则」就答三因素——**重要性、专用性（权重）、源代码次序**，再补一句它在属性计算四步中的位置（确定声明值 → 解决层叠冲突 → 继承 → 默认值），配合继承的就近原则，即成完整答案。

## 本篇要点

- 层叠裁决三因素按序：**!important > 权重 > 源码次序**；权重是"百位 ID、十位 类/属性/伪类、个位 元素/伪元素"的加法，组合符不记分
- **!important 万不得已才用**（覆写组件库默认样式），破坏层叠且难调试
- **同权重看源码次序**，后者胜；被覆盖的声明**仍被应用过**，DevTools 划掉即败局标记
- 继承四值：**inherit 父值 / initial 浏览器默认 / unset 自然值（可继承则 inherit 否则 initial）/ revert 少用**
- 继承**就近原则**：无选择器命中时继承链上最近的生效；**一旦选中，选中必胜继承**——权重只在选中者之间比较

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， ，本篇的话，下面分析 CSS 里面的这个层叠和继承的这个规则。 ，这里的话，这个也是一道面试真题，请简述一下 CSS 中层叠规则。 ，但是我建议你在听本篇之前，最好先把这个 CSS 属性的计算过程，把本篇先听一下，听了之后再来听现在讲的本篇。 ，这两节课其实是有那么一点关联的。
那么，在这个 CSS 属性计算过程这个课里面，讲过，每一个元素它干嘛？ 它是不是都有这个所有的属性？ 哪怕我比如说我给一个段落，我只设一个 color，你看上去我只设置了一个属性 color，但其实，所有的属性它都有。
然后每一个属性都会通过一系列的计算得到什么？
得到最终的值。 这个计算是怎么计算的？ ，大致分为这么四个步骤。
## 首先，第一个就是确定声明值； 第二个就是解决这个冲突问题，层叠冲突问题
然后接下来如果没有声明值，那我接下来能够使用继承，我就使用继承啊
如果继承我也拿不到值，那最终我使用什么？ 最终我使用默认值。 这个就是，本篇里面讲的啊这四步。 那其中的话，第二步和第三步。
那里面的话就有一些这个需要注意的这个知识点。 说本篇的话，主要就是围绕这两步，一个是层叠冲突，一个是这个继承。 ，这两个里面有一些什么东西？ 那首先来看这个层叠冲突。
的这个 CSS CSS 全称就叫做 Cascading Style Sheets，看到没有？ 取这个首字母，CSS，它翻译成中文是不是就是层叠样式表？ 那这里的话，那这个 cascade 就是这个层叠这个概念，它就是非常重要的。 这个层叠这个概念非常重要然后接下来的话，这个层叠，它这个如何就是决定最终层叠，然后选择哪一个这个样式，它取决于什么？
取决于这个三个因素，哪三个因素？
## 首先就是重要性 importance ，然后加这个专用性
啊 specificity，然后最后就是一个这个 source order，源代码的这个秩序，从上往下，上面这个最重要。
然后接下来，如果上面这个没有，然后下面看这个，这个没有，然后接下最后才是他说了算，明白没有？
他这个是按重量级来排的啊那现在首先来看这个重要性。 那在 CSS 里面有一个特别的语法，可以让你的这个一个规则。 始终是优于其他规则的，叫做什么？ 叫做感叹号 important 。
比如说这边，举个例子。 比如说这边的话，设置一个 p，然后接下来的话，这边设置这个 p，比如说这里这个 p 我设置一个这个 corner， corner 是一个 read 。
然后接下来的话，我这边我再来设置一个 p，然后接下来这边 corner， corner 是一个
blue，然后接下来这个的话，我加上一个什么？ 加上一个 important，加上一个 important 之后，那说明你这个这条样式它的这个重要性是非常重要的。 所以说这边的话，一刷新，你会发现最终的话，这个段落呈现的是什么？ 呈现的是蓝色，并且这个红色这条，我看一下在哪个位置，它应该是有被划掉。
要选择中，看到没有？ 这里。 红色这个 color red 是不是就被划掉了？ 为什么？
因为你这个加了这个 important，这个就是重要性，使用这个感叹号 important。 但是这个的话，一般建议你干嘛？ 建议你不要去使用它，除非你万不得已，你要去改一些，就是比如说组件库，你后面会学到这个组件库，组件库里面有一些这个默认的样式，你要去改，改呢又改不了。 那这里的话，你就可能会想到使用这个这个 important，去就是强调你样式的这个重要性。
那这个时候你可能会使用，如一般来讲，就是在你自己写样式的时候，能够这个避免的话，就不要去使用它。 为什么？ 因为你这个改变了正这个层叠正常的这个工作方式，而且在这个调试的时候也比较困难。 所以这个东西这个 important ，首先你要知道有这么一个东西，但是你要知道这个东西是避免使用的，然后接下来第二个，那如果在都没有写这个 important 的情况下。
这边，都不写这个感叹号，important。 那在这种情况下，就谁说了算？ 那就是这个专用性，其实就是什么？ 就是这个权重，看权重。
什么叫做专用性？ 所谓专用性就是衡量你的这个选择器，它能匹配多少元素。 如果它能匹配的元素越少，那么它的专用性就越高，那么它的权重。 也就越高。
那这边下面分析，比如说这边元素选择器具有很低的专用性，为什么？ 很简单，因为元素选择器是不是你一选，比如我写个 p，是不是这个页面所有的 p 都被选中了？
然后接下来类选择器具有更高的专用性，也就是说类的话比这个元素选择器它的这个权重要高一些，所以它可以战胜元素选择器啊
比如这边来写个例子吧。 比如这边的话，给个 class test 好，然后接下来这边呢就是点 test 好，那接下来的话最终还是什么色？ 说最终还是蓝色？ 为什么？
因为类选择其他的这个权重更高一些啊然后接下来的话，ID选择器它就有更高的专用性，它可以战胜类选择器。 为什么？ 因为ID是唯一的？ ID是唯一的。
那能够战胜 ID 选择器的方法就是这个 style，或者是这个 important。 ，一般来讲的话，这个选择器它的这个专用性可以用什么？ 可以用不同的这个值来进行这个衡量。 这个我相信有的应该是知道的，就是可以用这个千位、千位、百位、十位、个位来衡量。
比如的元素选择器是不是就是个位？
然后的这个 ID 选择器是不是就是千位？
那这边下面分析ID是百位，ID是百位，说错了然后接下来这边来看一下，首先千位，千位，如果你声明就是你写样式是在什么？ 是在 style 属性里面，就是怎么写的？ 你这样子来写的，你直接给我这样子写的 style 里面。 那既然我这边 color 是一个绿色，那它的这个权重就是最高的，为什么？
它是千位？ 它是千位，相当于有一千的权重。 那这边的话，最终呈现什么？ 是不是呈现这个绿色？
最终呈现这个绿色！ 如果是这个，它就是这个千位加一分。
然后，如果是这个百位，百位的话就是什么？
就是这个 ID 选择器，它就是在这个百位。
然后，接下来这边这个十位，十位就是什么？
你看十位就有点多了。 十位的话，类选择器是十位。
然后，接下来属性的话是也是十位
然后，接下来这个尾类也是这个十位
就是各加一分。 那接下来这个位，个位的话就是元素选择器和伪元素，它是这个位。 这边来举个例子，比如说这边的话，把这个都加上，然后这边给个 ID，ID 比如叫做 op，那接下来这边通过 op 来设置这个样式比如这个 color，这个 color 是一个 yellow。 OK，你看我这边的话是不是？
通过，这里写错了，这里应该是井号你看我这边，这边是不是通过 ID 来选择这种元素？ 是不是设置这个颜色？ 那接下来也通过这个标签选择器，设置这个颜色，也通过什么？ 也通过这个类选择器。
那同时这边还设置了什么？ 是不是 style？ 那请问现在它的这个最终颜色应该是什么颜色？ 应该是什么颜色？
那很明显，是不是就是应该是绿色？ 为什么？ 因为你这个 style 它这个权重最高？ 它相当于是一千，它相当于是一千。
然后你这个 ID 选择器是不是相当于是一百？
这个相当于是十，这个相当于是一？ 那谁最重？ 是不是肯定是它最重？ 所以这里的话，它就是什么？
最终它就是不是绿色？ 那如果我把这一条我把它去掉，我把这一条去掉，我把这一条去掉之后，那接下来它就应该是呈现什么颜色？ ，谁的权重更高一些？ 是不是很明显？
它的权重，这个 ID ID 是百位？ 它的权重要高一些，所以最终它就是什么？ 所以就是黄色，看到没有？ ，这个黄色有点不明显，我换一个，换一个灰色吧。
那个黄色太耀眼了，换一个灰色刷新，你看它是不是就是灰色？ ，所以这个的话就是这个权重。 ，你注意通用选择器和一些复合选择器，比如加号、大于号、飘、空格啊这些的话，它是没有这个权重影响的，没有权重影响的啊那这边来举一下例子，比如这边，比如我的选择器写了个h一，那它千位是不是就是零？ 零零，然后个位是不是一？
所以它最终得到的值就是多少？ 最终得到值就是一，得到值就是一，就是这个就是它的权重值。 最终是什么？ 最终是比较这个值。
谁大就用谁的样式，明白没有？ 它就是这样子来解决冲突的，这样子来解决冲突就比这个值，哪个值大我就用哪个值，就用哪个值所对应的这个样式。 那比如这个，这个是不是 ID 选择器？ ID 选择器那就是什么？
是不是百位记一个？ 所以接下来它是多少？ 是不是就是一百？ 看到没有？
好了，接下来这个，这个的话是不是有一个这个元素选择器？ 元素选择器是不是就是个位？ 是不是一一个？
然后加这个，这个是不是也是元素选择器？
是不是又是得一分？
然后接下来这边这个是什么？
这个是不是尾元素？ 是不是又得一分？ 尾元素是不是也是个位？ 所以最终的话加起来就几分？
是不是三分？ 最终它的权重值就是三，或者说得三分这边来看一下这个，这个的话，首先这个立立的话是什么？ 立的话是不是元素选择器？ 是不是得一分？
然后加这个，这个是不是也是元素选择器？
所以又得一分。 ，现在的话就是两分，两分，然后接下来这个，这个是什么？ 这个是不是属性选择器？ 属性选择器是什么？
是不是十位？ 所以十位得一分。
然后像这边这个是类选择器，类选择器，然后接下来是不是又是，类选择器在这里看到没有？
又是十位，所以最终它的权重值是多少？ 最终权重值是二十二。 ，最终它的权重值是二十二，明白没有？ ，其实最终就是依靠这个权重值。
这边来写一个，比如这边仍然是这个 p 。 比如说这边的话，设置这个，比如说这边给一个这个 div，给个 div 啊 div，然后下面这个 p 。 我这边我写个简单的哈比如说我这里，我这里的话设置这个 p color red那正常情况下？ 它是不是就是应该是红色？
红色那接下来这边，我这边我比如在它上面来写，就 div，然后，它这个 div ，对 div 下面的这个 p，然后接下来的话，这边 color blue，看到没有然后讲这边，刷新一下，你看它就是什么颜色？ 这就变成蓝色了。 为什么？ 原因很简单，因为你这个的话，你这个几个元素选择器了。
是不是两个元元素选择器？ 它的权重值就是多少？ 是不二？ 你这个是一，那我这边我怎么办？
我这边可以这个样子，比如点 test 下面的这个 p，好，点 test 下面的 p，你看我这边的话是不是就是有一个这个十位上的这个权重了？ 所以我这个权重值加起来是多少？ 加起来是十一，而你这个加起来是二，所以最终它就呈现什么？ 最终它就呈现为，这个 test 写错了。
这里应该是这个，OK，好，这边刷新，你看它最终就呈现为什么？ 是不是呈现为红色？ 看到没有？ ，所以它这个权重值就是这么来计算的，就是不同的这个选择器，它其实是有这个权重值的。
那最终的话，把这个权重值干嘛？ 最终把这个权重值把它加起来，看谁的权重值高，谁的权重值高，那我就用谁了。 这个是这个，好，那接下来有一个问题。 那就是我权重值一样怎么办？
比如说我这边权重值一样，比如这边来写一个，比如这个 p color red，然后接下来的话这边一个 p color blue。 OK，那你看这两个是不是都是元素选择器？ 权重值都是多少？ 是不是都是一？
那我这个最终我用哪个？ ，我这边刷新，你会发现它最终是。 蓝色，为什么？ 原因很简单，因为你这个的话，权重值一样，那就取决于什么？
取决于这个源代码的这个顺序，或者次序。 看这边，如果多个相互竞争的选择器具有相同的重要性和专用性，就前两个偏这个判断标准都是一样的，没办法通过前面两个判断标准来判断了。 那接下来就是使用啊第三个，第三个就是什么？ 源代码的这个次序，谁在后面，谁在后面我就用谁的，看到没有？
所以刚才，写的这个例子是 blue 在后面？ 他就把它层叠掉了，不然为什么叫做层叠样式表？ 他就把它层叠掉了，看到没有？ ，就是这个样子的，就这个样子的！
你看这个是不是就被层叠掉了？ 显示出这个 blue ，好，这边。 ，有一点需要注意，就是当多个 CSS 规则匹配相同元素时，它们都会被应用到该元素中，只不过后面因为层叠规则被层叠掉了而已。 ，这个是不是刚才看到了？
它这个 p 它有没有给它设置 colorred ？ 它其实这边其实你看到它是不是设置了的？ 设置了，只不过它被层叠掉了，所以它这边有一个一杠，有一个一杠。 OK，好，这是关于这个层叠的这个规则。
其实就是，其实就这么三个，根据这个重要性、专用性和源代码秩序来决定最终我用哪一个声明值啊然后接下来的话，这边如果没有声明值，没有声明值，然后接下来应该是走什么？ 你看这边应该是走什么？ 是不是走这个继承？ 使用这个继承。
所以说下面分析这个继承，继承这个很简单，继承的话它就是。 ，某一些就是某个元素的一些值属性值，它会有子元素来继承。 比如说 color，那 color 的话，这个就是子元素它是会继承的。 CSS 的话，它为这个继承它提供了四个值，一个是这个 inherit，这个就代表就是我设置这个值是继承这个父元素的这个值，然后一个是这个 initial，initial 代表什么？
initial 表示，下面分析，该值将应用到选定元素的属性值设置。 为与这个浏览器默认样式表中这个该元素设置的值一样，也就是说，浏览器它是不是有一个这个默认的这个样式值？ 那这个 initial 就是使用什么？ 使用这个浏览器的这个默认的这个样式值啊然后接下来如果浏览器默认样式没有设置值，然后接下来它就是什么？
该属性就是自然继承的啊然后接下来这个 unset unset 的话是重置为自然值，什么叫做自然值？ 就是这个属性，属性是自然继承的。 它就是如果能够继承得到，它表现就和这个 inherit 是一样； 否则的话，它就是使用什么？ 它就使用那个浏览器默认值，就是这个 initial 。
总之你记住，inherit 就是继承值，从父元素继承而来。 那叫 initial 就是什么？ 就是这个浏览器默认值啊然后加这边 revert，revert 的话，这边就是如果没有任何样式。 该属性恢复到它所拥有的值，也就是说会设置为自己定义样式所定义的属性。
这个其实用的挺少的，这个 revert ，我不怎么用这个。 一般的话就是你了解这两个，一个 inherit，一个 initial ，这两个你把它了解一下。 一个这个是代表，我设置的值是继承父元素的。 这个代表什么？
我设置的值是浏览器默认样式啊然后继承这边还有一个点。 什么点？ 那就是就近原则。 就近原则，什么叫做就近原则那我这边，就用这个，就用这个你看我这边，然后我把这个拿过来，格式化一下请问最终这个P，最终这个P，呈现什么颜色？
想一想，最终这个 p 呈现什么颜色首先有没有选中这个 p？ 有没有选中这个 p？ 有没有选中这个 p 的选择器？ 是没有？
没有一个选择器选中了这个 p 的，所以说这边，它就是不存在这个重叠冲突。 那这边就是使用什么？ 使用这个继承值。 继承值的话，这边的话设置的这个 div 这个 two 它是这个 blue，那设置的这个 one 是什么？
是 red。 那这里就有一个就近原则。 ，我用谁的？ 那就是谁近我就用谁的。
所以最终的话，我会用这个 DIV 的，会用这个 DIV 的。 这个 DIV 的话是 two，two 的话是不是 blue？ 所以最终的话，你看到，刷新看到没有？ 是不是 blue ？
所以这个的话就是这个就近原则，因为 two 比 one 更加接近 p 。 所以最终的话，采用的是 two 的 color 值，段落呈现蓝色，呈现蓝色。 当然，你如果选中了，那肯定就是不是使用你选中的值？ 比如我这边让我选中了，比如这个 P，比如说这边 Color，比如说 Green，那你这边，肯定最终的话，它值就是什么？
最终值是不是就是 Green？ 你不要学晕了，不要学晕了。 为什么是 Green ？ 有，它权重不是比它重吗？
这个不是类选择器权重是十，你这个权重是一吗？ ，怎么这个生效了？ 你这两个没选中，大哥？ 你这两个东西没选中？
这个是就是继承，继承是在就是你没有选中的情况下。 没有选中的情况下，我是不是我去看那个继承？ 看继承，然后这样谁进用谁的继承值？ 你这个选中了，那肯定是用他选中的喽？
那如果多个选中了，是我才去看那个权重值？ ，不要整晕了哈这个是关于这个继承。 OK，好，所以说这边来回答一下这个真题，请简述一下CSS中层叠的规则。 那是不是就是上面那三个？
是不是就这三个？ 重要性、专用性和这个源代码次序，你就把这三个，你把它这个回答上就可以了，？ OK，好，这个就是，这个就是这边要讲的这个关于CSS重叠和继承的这个规则，它其实是属于这个属性计算里面的一部分。 所以说我刚开始讲的时候我就说过，你要先去把这个听了，听了之后，然后叫你再来听本篇。
它是属于这个的一部分。
## 首先确定声明值，然后接下来解决是不是层叠冲突？
解决层叠冲突里面是不是就包含了，是不是这三个？ 那这样如果没有声明值，那使用继承，继承里面，这样是不是有那个就近原则？ 那如果继承也拿不到值，那最终使用什么？ 是浏览器这个默认值了？
OK，好，本篇就先到这里。 自己下来的话，把这个再看一看啊再见。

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

## 技术图示

![exam2.jpg](/images/duiyi/83d9bbed0b51.jpg.jpg)

*exam2.jpg*

![exam3.jpg](/images/duiyi/2ce2b41d8076.jpg.jpg)

*exam3.jpg*

![mouse.jpg](/images/duiyi/071096b3d0af.jpg.jpg)

*mouse.jpg*

## 相关资料

- CSS单位总结.md
- CSS层叠继承规则总结.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[CSS属性计算过程](/2026/12/05/duiyi/1673-interview-m02-007/) ｜ 下一篇：[import指令](/2026/12/05/duiyi/1675-interview-m02-009/) ➡️ ｜ 返回模块 ｜ 所属合集
