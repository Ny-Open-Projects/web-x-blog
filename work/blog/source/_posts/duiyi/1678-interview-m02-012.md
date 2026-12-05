---
disableNunjucks: true
title: "过渡和动画事件"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# 过渡和动画事件
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 29 分钟 ｜ **篇目**：1678 / 2037

**导语**：面试真题双解——**「CSS3 中 transition 和 animation 属性分别有哪些」（来自哔哩哔哩面试题）**、**「CSS 动画是如何实现的」**。过渡四件套（property/duration/timing-function/delay，**delay 可为负数**）、**只有有中间值的属性才能过渡（display 无中间值、opacity 有）**；动画两步走（@keyframes 声明 + animation 使用）、**多出的四个属性（iteration-count/direction/fill-mode/play-state）**、**过渡一个事件、动画三个事件**。

## 本篇路线

- **过渡 transition**：状态 A → B 变化更平滑（官方比喻：黄油，丝滑）；**transition 是复合属性**
- **四件套**：
  - **transition-property**：过渡哪个属性——none / **all（所有可过渡属性）** / 具体属性名（`transition: height 1s` 时颜色瞬间变、高度平滑）
  - **transition-duration**：过渡时间（秒/毫秒，默认 0 即时）
  - **transition-timing-function**：速度曲线——**linear 匀速 / ease 慢-快-慢 / ease-in 慢到快 / ease-out 快到慢 / ease-in-out 慢开始慢结束**；**这几个都能用贝塞尔曲线实现**（单独一节课展开）
  - **transition-delay**：延迟；**可为负数——从总时长里做减法：总 5s、delay -2s → 直接从第 3 秒的状态开始**
- **只有"有中间值"的属性才能过渡**：height 150→500 有 151、152…；颜色 RGB 三个数字可渐变也有；**display:none↔block 没有中间值（要么有要么无）→ 没有过渡效果**；想慢慢消失用 **opacity 0~1（中间值丰富）**
- 支持过渡的属性表**不用背**，大致看一眼
- **多属性过渡**：逗号分隔 `transition: color 2s, height 5s`；全过渡直接 all
- **hover 期不同过渡**：元素上的 transition 在**移开时**应用、:hover 里的 transition 在 **hover 时**应用（演示 hover 10 秒变、移开 1 秒回）；一般只设一处
- **transitionend 事件**：**过渡结束后触发**——"等过渡做完再执行后续操作"就监听它
- **动画 animation**：CSS3 新增 Animation 模块，能做类似 Flash 的动画
- **两步实现（面试题答案）**：**①声明动画 @keyframes**（名字 + 关键帧；**0%~100% 想设几帧设几帧，一般只设关键帧，帧间自动过渡**）**②使用动画**（animation 属性：名字 + 时长）
- **animation 属性 = 前四个与 transition 相同 + 四个新的**：
  - **iteration-count**：播放次数（数字 / **infinite 无限**）
  - **direction**：播放方向——normal / **reverse 反向** / **alternate 奇数次正向偶数次反向（一去一回，常用）** / alternate-reverse；**无论正反向都算一次次数**
  - **fill-mode**：播放完毕的状态——默认回起点 / **forwards 保持结束状态（最常用）** / backwards 与不设差不多
  - **play-state**：**running / paused**——**JS 控制暂停继续：`el.style.animationPlayState = 'paused' | 'running'`**
- **动画事件有三个**：**animationstart（开始）/ animationiteration（每次重复播放）/ animationend（结束）**——过渡只有 end 一个
- 面试题答法：把属性罗列出来 + 大致介绍各作用即可

## 正文

### 一、过渡 transition

```css
div {
  width: 150px; height: 150px; background: red;
  transition: all 1s;        /* 复合属性 */
}
div:hover { height: 500px; }
```

不加过渡时高度"啪"一下变 500；加了之后两个状态之间平滑变化。拆开看四个子属性：

```css
transition-property: all;          /* 过渡哪个属性；none/all/具体属性 */
transition-duration: 1s;           /* 时长，默认 0 */
transition-timing-function: ease;  /* linear匀速/ease/ease-in/ease-out/ease-in-out，都可用贝塞尔曲线 */
transition-delay: 0s;              /* 延迟；可为负数：总5s delay-2s = 直接从第3秒开始 */
```

**property 的精确控制**：hover 同时变高度和背景色，写 `transition: height 1s` → **颜色瞬间变、高度才平滑**；写 all 则两个都有过渡。

**中间值原则（重点）**：

- height 150→500：有 151、152…无数中间值 ✓
- 颜色：RGB 三个数字可一点点变 ✓
- **display: none↔block：没有中间值，过渡无效** ✗
- 想慢慢消失：**用 opacity（0~1 中间值丰富）** ✓

支持过渡的属性表不用背，混个眼熟。**delay 负数**是冷门考点：`transition: height 5s -2s` = 直接从第 3 秒的状态开始过渡。

**transitionend 事件**：

```js
box.addEventListener('transitionend', () => {
  console.log('过渡结束了');     // 等过渡做完再执行后续操作
});
```

### 二、动画 animation

**两步：声明 + 使用**：

```css
div {
  position: absolute; width: 100px; height: 100px; background: red;
  animation: test 5s;            /* ② 使用：名字 + 时长 */
}
@keyframes test {               /* ① 声明：名字 + 关键帧 */
  0%   { left: 0; top: 0; }
  25%  { left: 400px; top: 0; }
  40%  { left: 400px; top: 200px; }
  65%  { left: 0; top: 200px; }
  100% { left: 0; top: 0; }
}
```

**关键帧 0%~100% 想设几帧设几帧**，一般只写关键帧，帧间自动平滑过渡。

**animation 属性**：name / duration / timing-function / delay 与过渡相同；多出的四个：

```css
animation: test 2s 2 alternate forwards;
/*          名字 时长 次数   方向      填充 */
```

- **iteration-count**：次数；**infinite** 无限
- **direction**：**alternate 奇数次正向、偶数次反向（一去一回）**；reverse 反着播；**正反向都算一次次数**
- **fill-mode**：默认播完回起点；**forwards 停在结束状态（最常用）**；backwards 与不设差不多
- **play-state**：**JS 控制**：

```js
pauseBtn.onclick = () => box.style.animationPlayState = 'paused';
playBtn.onclick  = () => box.style.animationPlayState = 'running';
```

### 三、事件对比（考点收口）

| | 过渡 | 动画 |
|---|------|------|
| 事件 | **transitionend（一个）** | **animationstart / animationiteration / animationend（三个）** |

面试题答法：**transition 属性 = property/duration/timing-function/delay；animation 属性 = name/duration/timing-function/delay/iteration-count/direction/fill-mode/play-state**，再各配一句作用介绍；"CSS 动画如何实现" = **声明（@keyframes）+ 使用（animation）两步**。

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， 好，本篇的话，下面分析，一个很重要的东西，一个是过渡，一个是动画，这两个的话都是 CSS 三新增加的这个特性。
然后用的话场景也非常的多，在这个面试的时候也会经常被问到啊
比如说你看这边这个经典的面试题，C 三中 transition 和这个 animation 属性分别有哪些？ 这个是来自于这个哔哩。 的这个面试题，那接下来第二个，CSS 动画是如何实现的？ 那这个是不是就是这个 animation？
考察的这个，所以说这边的话，本篇就来看一下这两个东西，一个是过渡，一个是动画那首先下面分析这个过渡，过渡是什么？ 过渡的话，它可以使就是一个状态变化到另一个状态时，它变化更加的这个平滑。 ，你看这边它做了一个比喻。 就这个 C 三的这个过渡功能，像一种什么？
像一种黄油，像一种黄油，可以就是从一个状态变化到另一个状态的时候更加的丝滑。 这边下面分析一个快速入门的这个示例，比如我这边的话有个 DIV，然后接下来的话我这边 DIV 宽我给个一百五，高给个一百五，然后接下来给了一个背景颜色 red， OK，好，那现在这边来看一下，好，这个 DIV 是不是在这个位置啊然后接下来的话，设置这个 div div 它 hover 的时候，设置它这个高度，改成多少？ 改成一个五百啊那接下来这边下面分析，刷新，鼠标移上去，你看这边高度是不是发生了变化？ ，高度的话确确实实发生了变化，但是这个变化它非常的什么？
非常的这个突然？ 非常的突然。 那这个时候你就可以加一个什么？ 加一个过渡，好，先来看这个快速入门。
这个过渡的属性名叫做 transition，好，然后接下来的话，这边这个 all，代表什么？ 代表所有的这个属性我都要应用这个过渡的这个样式。
然后下这边写一个时间，比如说一秒，好，然后接下来回头这边刷新，好，注意我鼠标移上去的时候，看到没有？
它是不是就会有一个很平滑的过渡效果鼠标移开，看到没有？ 是不是就会有一个很平滑的过渡效果？ ，这个的话其实就是的过渡，这是这个快速入门示例。 你不加的话，它的这个变化的时候，它会非常的生硬。
你一旦加了这个 transition 过渡效果之后，你会发现两个状态的这个变化，这个之间它是有一个很平滑的这个过渡效果的。 它顾名思义，是不是也就是过渡？ ？ 和它的这个名字是能够对上的这是关于这个过渡的快速入门示例。
看完了快速入门示例之后，然后接下来就来看这个关于这个 transition 过渡它的一个具体的语法。 它这个 transition 刚才用的这个 transition 它其实是一条复合属性，复合属性，它是由好几个属这个属性组成的。 哪几个属性？
## 首先第一个是这个 transition property，代表什么？
指指的是这个过渡，你要过渡哪个属性？ 刚才用的是什么？ 刚是不是用的是这个 or？ 偶尔代表什么？
代表就是所有能够过渡的，都要这个使用这个过渡。
然后接下来的话是这个 transition duration，这个刚才是不是也设置了的？
就是你过渡的时间，比如这边可以把时间改一下，改成十秒，改成十秒，你看一下，现在是不是，一秒钟是不是很快我刷新一下然后就这边，你看，我设置的是十秒，所以它从一个状态切换到另一个状态的时候，它所花的时间是。 十秒，这个很好理解这边 transition timing function 这个是指的是你的过渡函数，这个一会儿下面来看。
然后接下来这个是 transition delay，就是延迟时间，这个什么意思？
这个我马上也可以展示一下。 比如说我这边的话，过渡时间是一秒，重新回到一秒，OK然后这样我后面再写一个时间，我写个什么？ 我写个三秒。 那后面这个时间它就是什么？
后面这个时间它就是延迟，也就是说，我从一个状态变化到另一个状态的时候，我要三秒之后再进行变化。 这边下面分析，刷新，好，注意我鼠标移上去，看到没有？ 是三秒钟之后，是不是它这个状态才发生了变化？ 包括我鼠标我移开，看到没有？
是不是三秒之后才发生变化？ ，这个的话其实就是延迟啊那接下来下面来看一下一些细节的问题。
## 首先，第一个 transition property ，这个刚才说了就是过渡的属性啊
你可以写是这个 long，就可选值，它可选可写的值有 long，有 all ，all 就是所有属性都会获得过渡效果。 那接下来这边 property property 就是写你具体的要过渡的这个属性。 比如说我这边我举个例子。 比如说，这边 hover 的时候，除了高度要变化，然后接下来的话，这个背景颜色也要发生变化，变成这个 sky blue。
由于我这边我把这个先去掉，由于我这边我写的是 all，写的是 all 的话，那接下来它两个都会发生变化。 比如说，就都会有这个过渡效果。 比如我这边走，看到没有？ ，高度的话会有个过渡效果，颜色的变化是不是也会有一个过渡效果？
看到没有？ 那我这边可以干嘛？ 我这边，比如说我只想针对这个高度，那我这边就可以 hit hit 是一秒好，然后像我这边刷新好，你看是不是颜色上面是不是它就没有过渡效果？ 颜色的话，你鼠标移上去它瞬间就变化了，但是这个高度的话有这个过渡效果，所以这边呢你就可以指定啊具体的这个过渡属性是哪个好，然后。
需要注意，就是不是说所有的属性都可以过渡，这点儿一定要注意！ 不是所有的属性都能过渡，只有这个终这个终点值的属性才能进行过渡效果。 那有的可能就要问了：什么叫做终点值？ 其实这个比较好理解，比如你看刚才那个，这个刚才这个高度的变化，从一百五变到五百，那它是不是首先是一百五十一、一百五十二、一百五十三，然后一直加到五百？
是不是它就会有这种终点值？ 包括这个颜色，颜色它也有终点值。 为什么有终点值？ 因为你这个红色，红色它是不是就是 RGB 二五五？
二五五，然后零零，然后你变到这个 sky blue， sky blue 是不是有一个 RGB 值？ R B 它的那个 RGB 值是不是其实就是三个数字？ 说三个数字之间它可以一点的这个进行一个变化，它也是有终点值的。 但是有一些属性它就没有终点值，比如说什么？
比如说这个，看到没有？ display long block ，让一个元素消失或者显示，这个东西它是没有终点值的。 为什么？ 因为你要么就是浪，要么是 block，你不可能说我从这个浪切换到 block 之间，还有一些什么其他的值一点切换过来的？
不是，啊不是。 所以这边的话，比如说我要做一个这个元素啊消失，比如我这边 hover 的时候。 ，这边可以来试一下。 这边让它 display 是一个这个浪，好，然后接下来这边刷新一下，你看看到没有？
这没有过渡效果，看到没有？ 因为它要么就是浪，要么就是 block，没有终点字。 那有会说，那我这个我就是想做一个让它慢慢的消失，怎么办？ ，有办法？
你这边可以用什么？ 你可以用这个？ 可以用 opacity ？ 因为 op city 一就是显示零，就是不显示。
那零到一之间，它是不是会有一个中？ 这个有很多这个中间值？ 你刷新一下，这边的话， op city hours，因为这边写的是 hit，好，这边重新改成 over，好，这边呢刷新一下，看到没有？ 是不是就有一个过渡效果？
这个过渡效果。 为了证明，我把那个刚改回去。 这边，display long 刷新，你看 display long 是不是没有的？ 这个是没有的。
然后像你这边的话，你把它改成这个 opacity，改成这个，改成这个的话，它就是有一个过渡效果，因为 opacity 的话，它零到一之间这个切换，它就有这个中间值啊
OK，好，具体哪些支持这个过渡属性？ 刚才说了，是不是就是有中间值的才会支持？ 那具具体哪些有中间值？ 我这边有个表，但这个的话你不需要去背，不需要去背，你大致搂一眼，大致看一下，有这么一些属性，大致看一下就可以了啊这是这个，首先第一个，transition property，那第二个属性，第二个属性叫做 transition duration，这个是时间，这个也没什么好说的，这个你可以设置成秒或者毫秒，默认值是零，代表是即时的然后接下下一个 transition timing function，这个是什么？
这个是设置你过渡的一个速度。 它其实，这边有这么几个值，一个是 linear，这个是匀速，然后加 ease，ease 是先从慢速到快，然后又到慢速，ease in 先慢后快，就是慢速开始，就是慢速开始，然后加 ease out 慢速结束，然后加 ease in out 就是慢速开始和结束这边下面分析就可以了。 比如这边的话，就还是设置 hit hit 设置一个五百。
然后这样这边，先写一个这个 layer 好
然后接下来的话，这边刷新走，你看它是不是匀速的？
匀速的然后这样我这边，我改一下，我比如我改成这个 is in 好。
然后它刚开始就会很慢，比如刷新，后面是不是就会快一些？
走开啊然后现在这边的话，可能有的说，这个好像不太明显？ 不太明显。 把这个改长一点，改成比如说九百。 这边的话来体会一下。
我把这个时间也稍微设置长一点点，比如说两秒刷新。
然后来看，所以后面明显速度要快一些？
然后加这边移开
这个就是这个，timing function就过渡的这个速度，你要注意，就是前面这几个，前面这几个都可以通过最后一个，最后一个这个叫做贝塞尔曲线，都可以通过贝塞尔曲线来实现。 当然，关于这个贝塞尔曲线的话，我这里就不展开讲了。 后面有时间的话，我单独拿一节课来讲这个贝塞尔曲线。 你这边的话，你知道就是这几个，这几个的话其实都可以通过贝塞尔曲线。
来实现，知道这个就可以了啊然后接下来下一个，下一个是 transition delay，这个刚刚我是不是已经演示了？ 这个是什么？ 这个就是延迟，延迟多少秒？ 但是你要注意，这个的话它不仅可以设置为正数，还可以设置为负数。
那这个负数是什么意思？ 负数的话就是从你整体过渡时间中啊做一个减法运算。 比如我举个例子，比如就这个，就这个来到这边，比如说这边，这边整体是不是五秒？
然后减个两秒，减个两秒的话，相当于是直接从第几秒开始？
直接从第三秒开始？ 你这边你看一下，比如刷新过去，看到没有？ 是不是直接从第三秒开始？ ，再来，看到没有？
我把这个的话稍微弄短一点，弄成五百，刷新，看到没有？ ，然后接下来。 看到没有？ ，它这个的话就是可以设置为这个负值啊然后这边的话，多个元素过渡，多个元素过渡的话，你这边就写这个多组就可以了。
比如我这边，白光的 color 两秒，然后加这边以逗号分隔，逗号分隔，然后加这边的话，heat 五秒。 当然，你如果是所有元素你都要过渡的话，直接写什么？ 是不是直接写这个 or，要方便一些？
然后下一个，下一个就是这个关于 hover 时期
不同的过渡设置，比如说你看我这边 DIV 我设置了一个 transition，然后接下来的话，这个 hover 这边设置了一个 transition。 那你鼠标 hover 的时候，它应用的就是这个； 然后接下来你鼠标移开的时候，应用的就是这个。 这个作为一个了解，比如说我这边的话，我这边也设了一个 transition transition。 ，我这边呢是多少？
我这边是十秒。
然后你这边回去的话是这个一秒
所以我这边的话，我 hover 的时候，hover 的时候，它运用的过渡效果就是什么？ 就是这个，所以它是十秒。 当我鼠标移开的时候，鼠标移开的时候，它就应用了就是这个。 比如这边下面分析，刷新，你看，看到没有？
非常的慢，是不是十秒钟？ 就是应用的是 hover 里面写的那个 transition 的过渡效果然后鼠标一移开，是不是应用的是哪个？ 应用的是不是这里写的 transition？ ？
当然一般的话不会单独设置，这个看你具体你写项目的时候你的这个需求。 一般的话就在这儿上面设置一这个一个就OK了然后接下来关于这个过渡也提供了一个事件，这个事件的话就是配合着JS来用的。 经常的话就是有些操作，需要就是过渡效果结束之后再执行。 ，就是我要等你这个过渡效果结束之后，然后接下来再做后续的这个操作。
那我怎么知道它的这个过渡效果有没有结束？ ，它这边呢给提供了一个叫做 transition end 的事件。 通过这个 transition end，我就可以干嘛？ 我就可以监听到这个过渡效果有没有结束。
结束了之后，然后接下来再做后面的操作。 比如说这边，下面分析，就这段代码，直接把这段代码拿过来。 ，这边就一个div，然后接下来这边，对应的是div的样式，div的样式，格式化一下然后这里的话，然后有一段这个有一段这个脚本，这边script，OK下面分析这个代码。 这个代码的话，就是我绑了一个事件，点击的时候我干嘛？
我让它的高度是不是变成这个四百？
然后，既然我这边监听什么？
监听这个 transition end 事件。 当你的整个这个过渡效果结束之后，那将我打印出这句话啊那这样这边下面分析，这边打开，好，刷新一下，好，我这边让我点击一下，好。
然后在这边看没有，是不是触发了？
所以说就是在过渡效果结束之后，然后接下来的话，这边触发这个 Transition End 事件，这是关于整个这个过渡就介绍完了。 这个还是比较简单，而且非常好用，非常好用。
然后下一个，下一个的话是关于这个动画 C 三的这个动画，这个也是用的相当的多
这个在的 C 三里面新增了一个什么？ 新增了一个叫做 Animation 的这个模块，它就允许你做做出什么？ 做出类似于 Flash 。 最早做动画都是用 Flash，这可能有的听过，有的可能没听过。
可能就是年龄偏小一点的没听过这个东西。 以前早期的时候，互联网你要做这个动画全是通过这个 Flash 。 它的话就是可以通过这个 Animation 模块制作出类似于 Flash。 一样的这个动画，好，这边首先还是看一个这个快速入门的这个示例。
这边有一个这个 DIV 我把这个样式，我把拿过来，好，这边直接拿过来，格式化一下这个就不要了。 这个 ID 啊 ID 可以不上它这边下面分析，这边的话很简单。 这边，首先去除默认的 margin padding，然后这边呢有个盒子，是宽一百高一百，有个背景颜色然后就这边的话设置了这个绝对定位然后接下来的话，这边就是什么？ 这边 animation 就是在使用动画，使用哪个动画？
使用一个名为 taste 的动画。 这动画播这个播放多长时间？ 播放五秒钟，也就是说在五秒钟以内，你要把这个叫做 taste 的动画播放完。 那这个 taste 的动画具体它是就是怎么动？
是在下面。 下面你进行这个一个声明，你看我这边圈 key frames，然后就这边 test 声明一个动画，动画的名字叫做 test，然后接下来在百分之零的时候，我的 left 是零，top 是零； 百分之二十五的时候，left 四百，top 零； 百分之四十的时候，left 四百，top 两百； 六十五的时候，left 零，top 两百； 最后百分之百的时候，然后加 left 零，top 零，也就是百分之百的时候重新和这个百分是重新回到百分之零的。 这个位置？ 这边的话就是称之为什么？
称之为设置了几个关键帧？ 比如这是一个帧，这是一帧，这是一帧，这是一帧，一共能设置多少帧？ ，一共是从百分之零到百分之百。 你想设置多少帧就设置多少帧，但一般的话只设置关键帧就可以了。
比如你看我这边，我这边并没有从百分之零，然后百分之一、百分之二、百分之三，一直写到百分之百。 ，我不可能这样子写？ 所以我只设置几帧关键帧就可以了。
然后接下来它就会自动的从这一帧到这一帧自动的进行一个过渡
比如你这一帧，这一帧是不是 left 是零，top 是零？ 那这样这边 left 是不是变成四百了？ 那你的盒子是不是就是从，比如从这个位置 left 零，top 零，然后变成 left 四百，top 零，然后这样是不是移动到这个位置？
然后这样百分之四十的时候，left 不变，top
加两百，是不是差不多就移动到这个位置？ 下面分析，来看一下，把这个关了，刷新，看到没有？ ，这边呢就做了一个这个动画。 你看五秒钟，是不是刚好五秒钟？
这个动画播放完毕啊这边回到这边，在上面的代码中，声明了一个名为 test 的这个动画，并且在这个 div 里面。 在div里面，是不是通过这个animation关键字，是不是应用了这个叫做test的这个动画？
然后规定它什么？
规定它五秒钟播放完毕，五秒钟播放完毕那接下来就要看一些细节上面的东西了。 刚才那个快速入门示例已经看了？ 那接下来下面分析这个细节上面的问题。 使用这个C三的这个animation制作这个动画，包含两个部分，哪两个部分？
一个是这个关键帧，你首先要声明一个动画。 比如刚才这个位置，这个位置，这个是不是就在声明一个动画？ 这动画的名字叫做什么？ 是不是叫做Taste？
那这样里面设插入了一些，是关键帧。 那这样设置关键帧是不是这个样式？
然后接下来它就会自动，比如从这一帧过渡到这一帧，它会自动的进行一个这个过渡这边的话声明动画，圈Keyframes，然后在这边的话就是你动画的名字，然后里面的话就是
关键帧以及对应的这个样式，这边有对应的这个属性说明啊在上面的示例中，声明动画的代码就是这个，这个刚刚已经看到了。 在这个动画里面，设置了五个时间段，分别是百分之零、二十五、四十、六十五和百分之百。
然后不同的时间段，是不是写了一些不同的样式？
那这样它就会自动的从一个时间段过渡到过渡到另外一个。 时间段，整个流程是非常平滑的，这是声明动画。 声明完了之后，然后叫下一个，下一个就是干嘛？ 下一个就是使用动画。
怎么使用呢这边通过 animation 这个通过这个属性。 但是可以看到，animation 的话，它的这个属性值是比较多的，有 name、 duration、 timing function、 delay。 ，你会发现前面四个。 和什么是一样的？
前面四个属性是不是和刚才讲的 trization 是一样的？ 说这四个属性我压根我都不需要讲，因为就和刚才的这个 trization 是一样的。 那这样看后面，后面它还多了几个 iteration count、 direction、 feed mode 和这个 play state。 ，那这边下面分析，前面四个我就不讲了，前面四个就和刚才是一样的。
那加这个 iterate count。 这个是什么？ 这个是定义动画的播放次数。 这个的话是否反向播放？
这个的话是就是动画不播放时它的一个状态，以及这个啊动画现在是运行还是停止来下面分析，下面分析，一个来看一下。 前面四个就不用看了，主要看后面四个。
## 首先是这个 iteration count，这个很好理解，就是你的动画播放多少次？
比如说刚才的话，这边刷新。 刷新，好，这边的话，它是不是播放这个一次？ 那我这边，我想让它播放两次。 那接下来的话，我这边我就写个二，写个二那这边刷新，这边一次完了，好，然后接下来这边是播放第二次，看到没有？
这个就是次数。 那如果我想让它无限播放，那接下来它有个关键字叫做这个 infinite。 这个就是无限播放。 把这个时间调短一点，把这个时间调成一秒。
这边来看一下，刷新，看到没有？ 它就一直播放，因为你那个写的是 infinite ，所以它这边就一直播放。 这个是这个属性然后接下来的话是这个 direction， direction 就是动画播放完毕之后，然后它默认是什么？ 默认是它会回到这个起始状态。
那这边下面分析，首先把这个动画改一下。 先把这个动画改一下，改成这个样子，就不就让它的话就是移到这个右下角。 这边，比如说来一个两秒，先这个一次这边刷新一下就到这儿就完了。 这个动画刚设置就是从这儿到这儿就完了。
你看看一下这个，你看一下代码，是不是 lift 先是零零，然后加这边是不是四百零，然后加这边四百两百？ 那这边呢就是。 从这儿，首先是零零这儿，然后就到这儿，然后就到这儿！ 但是你注意，我这边，播放完毕之后，它会自动干嘛？
是不是自动回到起始状态？ 那我这边就可以设置什么？ 我这边的话就可以设置这个 direction，可以设置这个属性。 这个属性的话有那么一些值，比如这边的话是这个，我看一下，这哦这个，这个是你播放的这个方向。
错了，这个的话，direction direction 的话，它这个是你这个播放的是否反向播放回去？ 比如说这边，它有一些值，就是比如这个 normal 就是正常播放，那接下来 reverse 它是什么？ 它是反向播放。 比如这边，来试一下，这边先呢再来看一下，正常情况下是不是这样子？
那接下来的话，我这边让我填一个 reverse，好，然后接下来的话，这边刷新。 看到没有？ 它就反着来播放的。
然后接下来还有什么？
还有就是这个 alternate，这个其实用的挺多的。 这个指的就是奇数次正向播放，偶数次反向播放。 那比如说我这边让我设置个两次，设置个两次，然后加这边的话这个 alternate，那它这边就应该是什么？
## 首先是不是这边一次？
然后接下来回来是不是两次？
就是一去一回，一般就是这个。 那加这个就是反的，这个是奇数次反向，偶数次正向。
然后加还有 initial 和 inherit 啊你要注意，就是无论它是正向播放还是反向播放，都是它都会算一次次数
这个刚刚是不是已经看到了？ 刚刚次数写的是二，然后用这个 alternate 的时候，你会发现它反向播放也会算一次。 这个要注意然后接下这个 fill mode ，这个其实就是刚刚我说的那个，就是播放完毕之后的状态。 默认情况下，播放完毕之后它是干嘛？
是不是回到起点？ ，这边再来看，这边刷新，播放完了，是不是回到起点？
然后这样你这边就可以通过这个设置这个 animation fill mode 来设置它播放完的状态啊
比如你这边让你可以设置它是什么？ 这个 forwards，代表就是保持播放，就是动画结束后的这个状态。 比如把这个把它设置上 forwards，OK，好，然后这样这边刷新一下，看到没有？ 我的 DIV 是不是就是停在了动画播放完毕时候的这个位置？
看到没有？ ，一般的话其实就这个值用的多，就这个 forwards 用的多。 其他的话你也可以看一下，就这个 backwards，backwards 其实相当于就是回到它起始的这个状态。 那其实就和不设置是不是差不多的？
对，这边下面分析，刷新，就回去了？ ，所以说这里的话其实就这个值，这个值用的比较多，forward值然后接下来最后一个，最后一个是这个 animation play state，这个是什么？ 这个是就是规定你这个动画是正在运行还是暂停，就是获取你这个动画当前这个。 ，不是获取当前的状态，而是什么？
就是让就设置你这个动画是播放还是这个暂停。 比如我把你的这个 animation play state 设置为什么？ 设置为这个 paused，那它就是暂停。 我设置为 running，它就播放。
比如说这边把的代码改造一下，怎么改造？
## 首先让它就是呃无限播放，infinite？
然后在这边的话 alternate
首先让它无限播放，OK，时间可以设短一点儿。 刷新，好，这边是不是一直播放然后接下来的话，这边可以搞一个按钮，我这边在这上面搞一个 button，好，然后接下来这边的话就是，一个是暂停，写中文，这边的话是暂停。
然后这边呢是继续，这边呢给个 ID ID 的话，比如说 BA U SE BTN，然后接下来这边 ID 等于个比如说 Play BTN然后接下来这边呢 Script 先把这两个按钮拿到 one 一个这个等于个 Document 点 Get Element By ID
先把它拿到，然后接下来这边呢是这个 play play button然后接下来再把这个再把这个 div div 也拿到。 OK，好，那接下来此处绑事件。 如果你按这个 play button，当你按了这个之后，那接下来的话我就设置什么？ 我设置这个设置这个 o div 点这个 style。
点什么？ 点这个 animation play state 设置这个，它就应该等于什么？ 等于那个值，它那个值是什么来着？ ， running？
running 就是动画播放的意思然后接下来，如果你点这个 pause，点这个点这个按钮，那你点这个按钮的话，那既然我就设置它的这个状态是什么？ 就是这个 pause。 OK，好，那这样这边下面分析，刷新，OK，这边的话它那个会把这个按钮挡住，因为它设了绝对定位？ 这边呢把这个再设置一下，这边呢设置，我就直接拿我这儿的拿我这儿的代码吧，我这边是设置好了的，给了一个 top 三十，OK，这样子它就不会挡住那个按钮了，因为设置了绝对定位那这样这边，暂停。
这个哪儿写错了？ 这边没有报错，没有报错的话，我看一下，是不是这个 parse 的 parse 的写错了？ animation play state， animation play state， style animation play state，这个是 parse button。 Pause btn 这个暂停，这边是 unclick？
这边少写个 c，这个也是。 OK，好，然后接下来这边，刷新一下那接下来这边来暂停，看到没有？ 你看这个动画是不是它就暂停播放了？ 为什么暂停播放了？
因为你这边设置它的这个 animation play state ，这里设置它的 animation play state 为什么了？ 是为 pause 的。 Pause的你就让这个动画播放暂停了，然后既然我这边让我点这个继续，它是不是继续开始播放？ 暂停，继续，暂停，看到没有？
我这样子我是不是就可以很好的控制这个动画，它究竟是暂停播放还是继续播放？ 看到没有？ ，我这边的话就可以啊做这个上面的控制，所以你看一下这里，Animation Play State规定动画正在运行还是暂停，也很好理解。 很好理解。
OK，好，最后的话就是关于这个动画对应的事件，它和那个过渡不一样。 过渡的话，它只提供了什么？ 只提供了这个 transition end。 就当我过渡完成之后，我这边呢触发这个 transition end。
过渡的话就只有这个，但是 animation 的话，它会有三个事件，哪三个？ 一个是 animation start， animation iter 这个 iteration 和这个 anim 这个 animation end。 ，start就是开始的时候出发，iteration就是重复播放的时候出发，然后接下来这边这个end就是结束后，你动这个动画播放完成了出发，也非常的简单。 这个我就不示例了，你下来可以自己试一下，明白没有？
这个非常的简单。 OK，好了，接下来回到的这个真题，CSS 三中 transition 和 animation 属性分别有哪些？ 那你回头现在再来看这道题，是不是就很简单了？ 你把我上面写的那个 transition 的属性和 animation 的属性，你把它就是罗列出来，罗列出来之后，然然后接下来这边大致介绍一下啊就可以了。
第二个，CSS 动画如何实现？ 如何实现？ 是不是分两步？
## 首先的话，是不是先要定义？
定义了之后，然后接下来是不是再去用？ ，主要就是这样子来实现的然后接下来用这个使用 CSS 做动画，然后有这么一些属性。
然后其他就没什么了
其实这两道面试题其实挺简单的。 只不过通过这道面试题的话，然后把这个 transition 和这个 animation，再把这两个 C 三的新特性，再把它过一下。 下来的话，自己把这个整个这个过渡和动画自己试一试。 下来写一写，挺有意思的这个。
特别是刚刚开始接触的时候，会去会觉得这个东西非常好玩儿啊本篇就先到这里，再见。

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

- 过渡和动画事件.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[CSS3的媒介(media)查询](/2026/12/05/duiyi/1677-interview-m02-011/) ｜ 下一篇：[渐进增强和优雅降级](/2026/12/05/duiyi/1679-interview-m02-013/) ➡️ ｜ 返回模块 ｜ 所属合集
