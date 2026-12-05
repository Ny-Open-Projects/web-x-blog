---
disableNunjucks: true
title: "CSS3 遮罩"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS3 遮罩
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 27 分钟 ｜ **篇目**：1684 / 2037

**导语**：CSS3 遮罩 mask——比 border-radius 还老（2009 年 Safari，与 flex 同年），当年 IE 不支持所以没用武之地，现在 Edge/Firefox/Chrome 全支持（**记得加 -webkit- 前缀**）。一句话规则：**遮罩图透明部分不显示底层图片，非透明部分显示**。属性全套对照 background 记忆（repeat/position/size/origin/clip），最后落到实战：**box-reflect 倒影的第三个值就是 mask**。

## 本篇路线

- **历史**：2009 年 Safari 实验性属性（与弹性盒子同年提出）；IE 时代不实用；**现在主流浏览器全支持，要加 -webkit- 前缀**
- **快速入门**：容器放背景图（JPG）+ `-webkit-mask-image: url(遮罩.png)`——**遮罩 PNG 透明部分不显示底层图片、有图像的部分显示**（类似 Photoshop 蒙版——CSS3 把 PS 的蒙版/滤镜都搬进来了）
- **渐变当遮罩**：linear-gradient(transparent 10%, red) 做 mask-image → **上透明不显示、下显示**，做出线性渐隐；**颜色无所谓，渐变位置控制效果**
- **属性对照 background**：
  - **mask-image**：遮罩图
  - **mask-repeat**：默认 repeat（repeat-x/y、no-repeat 同 background-repeat）
  - **mask-position**：遮罩图位置（center 等）——**图片盒子大小不变**，遮罩图挪中间、周围全被挡
  - **mask-size**：cover（撑满容器）/contain（完整显示），同 background-size
  - **mask-origin**：遮罩图**定位参考点**，默认 border-box / padding-box / content-box——加 100px border 实验可看出参考点变化
  - **mask-clip**：把遮罩**裁剪**到哪个盒子（默认 border-box）——**origin 是参考点、clip 是裁掉超出的**，别混
  - **mask-mode**：mask-source（默认自动）/ alpha / **luminance（按亮度，白底 JPG 做遮罩用）**——**支持很差（Firefox 实验性），了解即可**
  - **mask-type**：类似 mode 但**只作用于 SVG 元素**（SVG 属性演变），资料少
  - **mask-composite**：多张遮罩合成：add 累加 / subtract 相减 / intersect 相交 / exclude 排除——遮罩图一般一张，用得少
- **实战 box-reflect**：`-webkit-box-reflect: below 15px linear-gradient(...)`——三值：**①方向（above/below/left/right）②间距 ③遮罩**——不知道遮罩就写不出第三值；3D 旋转木马的倒影就是这么做的

## 正文

### 一、简介与快速入门

CSS mask（遮罩）历史比 border-radius 还久远：最早 2009 年出现在 Safari 上（和弹性盒子同年提出），当时只是实验性属性——**主要浏览器还是 IE，而 IE 不支持，所以一直不实用**。现在不一样了：Edge、火狐、谷歌**全线支持**（写的时候加 **-webkit- 前缀**）。

准备两张图：一张 JPG 内容图，一张**背景透明的 PNG** 遮罩图（**背景透明是重点**）：

```css
.box {
  width: 500px; height: 350px; margin: 50px auto;
  background: url(zelda.jpg);
  -webkit-mask-image: url(mask.png);
}
```

效果规则：**遮罩图透明的部分，不显示底下的图片；有图像（非透明）的部分，显示底层图片信息**——学过 Photoshop 的就是「蒙版」。CSS3 确实把 PS 里很多功能搬了进来：蒙版用 mask 实现，滤镜也有 filter。

### 二、渐变做遮罩

复习渐变：`background: linear-gradient(transparent 10%, red)`——上面 10% 透明、往下渐变到红。**把这个渐变直接当 mask-image**：上面越透明越不显示图片、下面有图像就显示——**线性渐隐效果**。渐变用什么颜色无所谓，**调位置（10% 改 50%）控制从哪开始显示**。

### 三、属性全家桶（对照 background）

- **mask-image**：遮罩图，规则同上
- **mask-repeat**：遮罩图小于容器时是否重复，**默认 repeat**——mask 遮罩图只有一小块时会 x/y 方向平铺；no-repeat / repeat-x / repeat-y 与 background-repeat 一致
- **mask-position**：遮罩图位置——设 center 后**图片盒子大小没变**，只是遮罩图挪到中间，**周围一片都被挡住不显示**
- **mask-size**：contain（扩展至最大尺寸使宽高完全适应）/ cover（扩展至足够大完全覆盖区域）——和 background-size 两个经典值一模一样
- **mask-origin**：**遮罩图像相对于哪个盒子定位**，默认 border-box，可选 padding-box、content-box。实验：容器加 100px border，默认时遮罩图以 **border 左上角**为参考点；改 content-box 后参考点变成**内容区左上角**
- **mask-clip**：三个值与 origin 相同，但语义不同——**origin 是定位参考点，clip 是把遮罩裁剪到指定盒子内**（超出部分裁掉）：设 content-box 后 border 区域的遮罩效果直接被裁没
- **mask-mode**：默认 mask-source（按资源类型自动采用模式），可选 alpha / **luminance**。用途：网上搜遮罩素材常搜到**白底 JPG**（没有透明区域），luminance 按亮度决定显示。**但这个属性支持很差**（曾经只有 Firefox 且演示中火狐也翻车了）——**了解即可**
- **mask-type**：与 mode 类似，但**只能作用于 SVG 元素**（本质由 SVG 属性演变而来），网上资料都很少
- **mask-composite**：**多张遮罩图**的合成方式：add（累加）/ subtract（相减）/ intersect（相交）/ exclude（排除）——遮罩图一般就一张（背景图也不会叠很多张），用得少

### 四、实战：box-reflect 倒影

3D 旋转木马例子里的倒影，就是 **-webkit-box-reflect**——它有三个值：

```css
img {
  -webkit-box-reflect: below 15px linear-gradient(transparent, rgba(0,0,0,0.3));
}
```

1. **方向**：above 上 / **below 下** / left / right
2. **间距**：倒影与原图的距离（15px）
3. **遮罩**——**第三个值就是 mask**！只设前两个值，倒影就是「一张正图 + 一张倒图」，完全不像倒影；**加上线性渐变遮罩**（上透明下显），倒影才有由深到浅的渐隐质感。**不知道遮罩这个知识点，第三值根本写不出来**

## 本篇要点

- **mask 规则一句话**：**遮罩图透明处不显示、非透明处显示**底层图；主流浏览器已全支持，**-webkit- 前缀**
- **渐变可当遮罩**——线性渐隐的标准做法；颜色随意、位置是关键
- **属性对照 background 记**：image / repeat / position / size（cover/contain）/ origin（参考点）/ clip（裁剪）
- **origin vs clip**：定位参考点 vs 裁掉超出——语义别混
- **mode（luminance 白底 JPG）与 type（仅 SVG）支持差，composite 多图合成用得少**——了解即可
- **box-reflect 第三值 = 遮罩**——倒影渐隐的灵魂；旋转木马案例原理

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好，本篇的话，我可见一下这个 CSS 三的这个遮罩。 这个的话倒是面试的话，不会怎么问到，但是，它作为一个新的知识点，我想介绍一下。 就以后的话，你写一些 CSS，特殊的效果，你可能会用得到。 那这边的话分为两个部分，首先的话一个是关于遮罩一个简单的介绍，那后面的话就是关于这个遮罩的这个使用。
## 首先来看第一个部分，遮罩的一个简单介绍，CSS mask ，mask 就是遮罩的意思哈
它的话，这个历史非常久远了，比这个 border radius 还要久远。 border radius 是不是用过的？ 这个是做那个圆角的？ ，最早的话是在这个出现在 Safari 浏览器上的，可以追溯到零九年。
那么零九年的话，那就应该是和那个弹性盒子啊一起提出来的。 我记得弹性盒子就那个 Flex 弹性盒子也是零九年出来的。 那最早，这个遮罩只是作为这个实验性的这个属性，做一些这个特效。 但那个时候的话，就是那个时候因为主要用 IE ，但是 IE 又不支持，所以说这个的话其实并不怎么实用。
但是现在就不一样了，现在你看这个微软自己都不用 IE 了？ 微软的话，它那个 Windows 自带的浏览器叫做 Edge，然后还有就是。 像现在的话，其他浏览器，比如火狐、谷歌，现在用谷歌是不是用得多？ 这些浏览器的话都已经全线支持了，只不过的话就是要添加一个前缀。
一会儿写了就知道了，要添加一个前缀。 而说现在的话，就可以放心的来学习这个遮罩。 这个学习了之后，它确实写一些效果，它比较方便啊那这边，下面分析，看一下这个快速入门示例首先的话，需要准备两张图片，一张的话是这个一张JPG的图片，这个是个塞尔达的，我在我的这个文件里面也准备好了，在这里，就这张图片，还有一个还有一个的话是一个PNG图片，这个PNG图片的话，你注意它背景是透明的，看到没有？ 你从这儿看得出来，背景是透明的啊，这个是重点，这个是重点然后接下来的话，就来快速的。
来写一个遮罩的示例首先的话，这边一个 div，我直接把它拿过来，我把这段代码拿过来啊，这里有了把这个样式拿过来，样式我就拿这一段然后放到这个地方。 OK，好，下面分析，大致看一下这个样式。 这边的话，宽高设置了个宽高，设置了一个 outline，然后设置了个 margin 五十。 ，上下五十，然后左右居中，然后给了一个背景图？
背景图就是刚才那个塞尔达的那个图片这边现在是不是这个样子的？ ，这个很简单然后接下来的话，我要设置遮罩。
接下来，接下来要设置这个遮罩
设置遮罩怎么设置？ 它这边的话，这个遮罩叫做 Max Image。 就是你的遮罩图片，你的遮罩图片。 那这边来叫做 Max Image，然后接下来后面的话，你就设置你的遮罩图片就可以了。
这边，你就可以通过 URL，然后接下来这里的遮罩图片是这个我看一下现在不加前缀行不行？ ，现在不加前缀还是不行。 那这边的话得把那个前缀加一下。 那这边的话就加上什么？
加上 Weibo Kit。 把这个前缀加上，好，加上之后，然后进来过来看一下，你看，遮罩效果是不是就出来了？ ，遮罩效果就出来了。 这个的话，其实学过那个 Photoshop 的，这个应该很熟悉。
这个就类似于那个 Photoshop 里面的那个蒙版，是不是那个效果？ 你会发现那个 CSS 三，它更新了很多功能，其实就可以代替以前，其实就是实现了以前很多就是在 Photoshop 里面的功能，比如这个蒙版。 CSS三通过这个遮罩可以实现。 再比如说滤镜，CSS三是不是也有滤镜？
好，那来观察一下这个遮罩的这个效果。 这个遮罩的效果的话是透明的部分。 这边对照着这张图，对照的这，对照的这张图，这张图片是的遮罩层？ 遮罩层的话，然后接下来透明的部分，比如像这些部分，这些部分，这些部分，这些是不是都是透明的？
透明的部分的话，它显不显示出下面的图片？ 是不显示出来？ 不显示出来。
然后？
然后你这边的话就是有图像的部分，比如这个，然后这个，这个是不是你这张图片有图像的部分？
有图像的部分是不是就可以显示下面的内容？ 显示下面的内容？ 它这边遮罩的话是这样子的，好。 这是一个快速入门的示例。
这边再来看一下，mask PNG遮罩图片透明的部分不会显示底部图片信息，而什么？ 非透明的部分会显示底层这个图片信息，看到没有？ OK。
然后这边的话，除了把它设置成这种透明的偏激图片，还可以设置什么？
还可以设置这个渐变。 ，这里的话就涉及到这个渐变的这个知识了。 你可以给它设置一个渐变。
## 首先来复习一下渐变嘛
比如说这边，我这边的话把这个div，我先把这些样式我先把它注掉，啊不不用全部注完，我这边就把这个注掉，然后把这个遮罩注释掉。 现在的话这边是不是就是有这么一个盒子有这么一个盒子之后，然后像我这边的话，给它设置一个渐变，background。
然后接下来的话，这边 layer gradient
然后比如说，从这个 transparent ，然后从一个百分之十开始，然后接下来到多少？
到这个 red，red 默认就是百分之百下面分析，你看这边是不是就是一个渐变的这个背景？ 上面的话是白色，然后到百分之十的时候是透明，然后接下来从透明一直到这个红色。 OK，好，那接下来的话，我要把这张图片，我要把这张图片作为的遮罩图片。 那你想一想，会有什么样的效果？
你思考一下，你结合着刚才上一个例子，上一个例子，上个例子是什么样子的？ 上一个例子是这个样子？ 透明的部分，透明的部分不显示底层的这个图片信息，非透明的部分，也就是说有图像的部分。 会显示底层的信息，那也就是说，一会儿这个部分越偏向上面，是不是越不会显示图片信息？
越偏向下面，它越会显示图像信息。 OK，好，那这边的话，来，把这个作为的遮罩图片，好，把这个拿过来，这个就不要了，好，把这儿打开。
然后上面那个我就不删，上面这个我给你留着
然后接下来这边的话，Weibo Kit，然后 Mask Image ，然后接下来这边的话就是设置这个渐变图像那这边过来看一下，看到没有？
那这边的话是不是就是设置了一个这个图片？ 有一种这种就是，也是有一种这种渐变的效果？ 上面比较浅，下面比较深。 为什么上面比较浅？
因为你上面是透明，越靠近透明，它是不是越越不会显示图片的这个信息？ 越到下面，下面的话，你是有图像信息的，你下面的话，你这边是锐的？ 所以说它这边的话，它就会显示你下面的这个图像信息。 这里的话，其实你的颜色是无所谓的，你，我把这儿删一个，这里颜色是无所谓的，这边你随便给什么颜色无所谓，看到没有？
效果都是一样的，但是这边。 这边的话，就根据你这个调这个渐变，它的一个这个点，它的这个点，我这边，比如说调这个五十，调成五十，那这边的话，你这个渐变 transparent 是不是从五十开始往下进行渐变？ 所以你看到上面的话就全白了，全白了，然后下面的话会有一个这个，这种线性透明的这种效果。 ，这是关于这个遮罩的一个快速入门的这个示例。
OK，好，然后接下来接下来的话，下面分析遮罩的一些属性。 这遮罩的话属性还是蛮多的。 但是这个整体来讲的话，这个属性它并不困难。 为什么这么说？
因为它就和的那个 background，学过 background？ 学过 background，它就和那个 background 很相似，就是有什么。 ，比如 background 的是不是有 background repeat，它有这个 mask repeat，然后 background 的有 background position，它有 mask position，基本上是很相似的一个来看。 那首先第一个，第一个的话是 mask image，这个是不是刚才已经用过了？
它是设置什么？ 是不是设置你的遮罩图片？
然后根根据你的这个遮罩图片来显示这个对应的遮罩效果，透明的部分
就你遮罩图片，遮罩图片透明的部分，它不会显示底层的信息； 就底层图片的信息，非透明的部分，就是有图片信息的部分，它会显示下面就是被遮罩的这个图片信息这个是 mask image，好，这个就不说了，这个刚刚已经用过了然后接下来的话，这边 mask repeat 这个是什么？ 这个是表示遮罩层图片是否允许重复。 默认是 repeat，允许重复。 这个的话，只要你懂这个 background repeat，你看这个的话是不是很简单？
你看这边这个效果，把它设置回去？ ，把这个注释掉，把这个打开默认的话，你看这边的图片，的那个遮罩图片是不是只有这么大？ 只有这么大。
然后接下来它占不满整张图片，所以它就会
干嘛？ 它就会有一个X轴和Y轴上面的一个重复。 那你这边的话，你就可以设置，比如这边的话，Web Kit，然后 Mask Repeat，然后像这边，设置为 Low Repeat，好，下面分析，是不是就搞定了？ 就搞定了！
然后像这些部分就全部被挡住了，只有这里，只有这里
当然它这边的话可以设置那个，比如 low repeat，y，是我看一下，这个是 low 什么？ low repeat，它这边这个值可以选的。 ，repeat ，这里，这里就是你只重复 x 轴还是 y 轴？ 比如我 repeat x，是不是就只有 x 轴重复？
y 轴是不重复？ ，就和那个 background repeat 一样的，这个不多说了 然后下一个，下一个是 mask position。 那这个也简单，这个就是设置什么？ 是不是设置你这个图片它的这个位置？
和这个 background position 是一样的。 那这边可以设置一下，比如说这边设置它是 no repeat。
然后接下来的话，这边 wave kit，然后 mask position，比如设置一个 center
这边过来搂一眼，是不是到中间的位置了？ 你感觉的话，只有这一块儿，但其实你图片有多大？ 你图片那个盒子是不是还是这么大？ 你图片的盒子其实还是这么大，只不过这个遮罩图片的话，它跑到中间来了，那周围一片的话就全部被挡住了。
这是 mask position 啊然后下一个，下一个是 mask size，就和这个 background size 是一样的。 ，你可以设置这个图像的这个大小，也可以设置什么？ 可以设置这个 cover 和 contain。 以前设置这个 background size 的时候，经常用的是不是就这两个字？
一个是 cover，一个是 contain。 cover 是什么？ cover 是把这个背景图像扩展至足够大，让这个背景图像完全覆盖背景区域。
然后接下来这个 contain，contain 的话是扩展至最大尺寸，使其宽高
完全适应那种区域，反正就和那个边框的 size 是一样的。 那比如说我这边的话，这边来设置一下，Web Kit，Web Kit，然后 mask size，然后给一个什么？ 给一个 content。 你看是变大了？
它会撑撑满什么？ 是不是撑满你整个这个容器？ 撑满你整个容器，contain然后这个是 max size。 ，我看一下给 cover ？
给 cover 是什么效果？ 这边 cover，哦 cover 的话就是这个样子了。 它把整个是把整个这个容器给你占满？ 把整个容器给你占满，反正就是你就是去看一下那个 background 背光的 size 是怎么用的。
这里的话就和 background 的 size 是一样的，好，然后 mask origin 这个是什么？ 这个的话就和这个 background 的 origin 是一样，下面分析。 ，这里的话，默认值是这个 border-box 和这个 background 的 origin 相同，然后有三个值，一个是 padding box，border-box ，这个是默认值，然后接下来有个 content-box，这个是什么意思？ 这个就是设置你的这个图像。
当然，我这个的话是截的是那个 background origin 的那个描述，但其实是一样的。 这个就是遮罩图像，就是你的遮罩图像相对于这个哪个边距来进行定位。 它默认的话是 border，相对于这个边框来定位。
然后，既然你这里的话可以设置 padding box，相对于 padding ，然后 content-box 相对于内容来进行定位
那这边的话需要来改一下我看一下这边怎么改？ 这边呢加了一个 border，加了一个一百像素的 border这边下面分析，之前是给了 outline 把这个改成 border，改成 border 之后，把这个把这个 cover，把这个干掉，OK。
然后把默认的这个 low repeat 啊，这样子我把这个注释掉
OK，好了，OK，好，你看，默认的话，刚才是不是加了一百像素的这个 border？ 比如我现在的话，我不设置这个遮罩图片，我把这个遮罩把它去掉。 OK，好，你看的这边的话是这个样子的，一百像素，有个一百像素然后接下来把这个把这个遮罩图片一加上，加上之后，然后你看一下。 它是以什么？
是不是以 border 的这个位置？ 就你的这张遮罩图，遮罩图遮罩图的这个点，是不是 border 这个位置？ 那我这边，我可以改它，怎么改？ 比如说我这边的话，叫做什么？
max origin？ 那我把它改成这个 content-box，面 webkit，然后 mask，mask origin。
然后我把它改成一个 content-box那这边下面分析，你看它是不是就是它的这个参考点，是不是就是在你的这个内容区域？
内这个内容区域的左上角，而不是这个 border 这个区域啊就是这个 max origin 。 看，边我其实我这张图这张图更形象。 我这边的话就是。 外层的这个框框代表什么？
代表它的 border，因为刚才设置了是不是一个多少像素来着？ 一百像素？ 刚设置了一个一百像素的这个 border？ 那现在的话，它就是以哪个为参考点？
以这个为参考点。 那刚才是什么？ 刚才是以这个 border 为参考点。
然后你这边的话还可以设置什么？
还可以设置 padding box，就是相当于这个 padding 为参考点。 但这个的话其实用的也不多？ 用的也不多那下一个，下一个是 max clip。 ，这个属性的话有三个值：border-box、padding box 和 content-box。
和上面是不是很像？ 和上面学的那个这个 origin 很像。 但是 origin 的话，它是指的是这个参考点，就是比如我这个是我的这张图？ ，这个怎么变成这个样子了？
稍等一下。 ，可以了，稍等，我这个怎么变成这个样子了？ ，稍等一下，我这边我看一下。 ，可以了，这里的话就是刚才的话，这个 origin origin 的话，它是指什么？
是不是指你的这个遮罩图像？ 这个是我的遮罩图像？ 我遮罩图像它的参考点，是这个点还是这个点？ 还是就是你如果有 padding 的话，还是在 padding 那个点？
它是指的是这个，而这个 max clip 的话，它是什么？ 它是将你的这个内容，就是你的这个遮罩图像，这个是你的遮罩图像？ 进行一个裁剪，是裁剪到这个 border-box 里面。 默认值就是 border-box，那也可以是 padding box，也可 是啊 content-box。
这边来看个例子你就明白了。 比如说这边，把这个 origin 先不设置，不设置的话，你现在看到的是不是就这样的效果？ 为什么它是以这个 border 为参考点然后接下来的话，我这边的话就可以做一个裁剪。 比如说我这里，我这里的话设置一个 content-box，来到这里，mask clip content-box，这个什么意思？
这个的话是指将你的内容，就是你的内容裁剪到内容框，也就是说。 就是这个是你的内容框？ 整个这一块儿就是那张图片，那张图片那么宽是你的内容框。 那 border 部分，就 border 部分还要不要？
border 部分是不是就不要了？ border 部分就不要了。 所以你看到的效果就是这个样子，看到没有？ 下面分析，是不是这个样子？
就是这个图像这边这个区域，它本来是这个样子的。 这个样子的话，然后这一块儿和这一块儿是不是就不要了？ 包括这个人，这个男孩。 这个男孩儿本来是这个样子的，然后加这一块儿，是不是就不要了？
这个的话就是这个，mask clip。 其实你看这个图更形象一些，因为这个图我把那个外层那个 border 给你标出来了啊下一个 max mode。 这个 max mode 的话，它默认值是 match source。 它除了 match source 以外，它还有就是其他的值，比如说这个 alpha。
然后还有是这个，这个应该是什么 luminance？
然后 match source ，默认值是这个，这个有什么用？
下面分析。 这个的话就是在搜索引擎搜索这个遮罩素材的时候，你往往搜到的都是 JPG 图片，并且是这种白底的。 比如我这边举了个例子，这个我是网上随便找的一张。 我比如说我想用这一张图片来做我的遮罩图片，但这张图片的话，它本身它是一个 JPG 图片，而且它这儿这就这些区域。
这些区域它是白底，它不是透明的，所以说这边就可以通过什么？ 可以通过这个 max mode 来根据资源的这个类型自动采用合适的遮罩模式，然后目前的话只有 Firefox 支持这个，就是支持这个属性，谷歌的话并不支持，所以这边的话，简单看一下，因为这个属性现在支持的还不是很好。 那比如说现在这里。 这里，这里的话，我有这么一张图片，看到没有？
这张图片已经准备好了然后接下来的话，我这边好把这些都注释了，把这些花里胡哨的都注释了。 现在的话是什么样子？ ，这个 border 也不要了， border 也不要了。 ，就设置一个遮罩图片，然后让它是一个 center，让它是一个 center，然后 no repeat 就可以了。
现在是不是这个样子那既然我把这个图片，我把它换一下，换成什么？ 换成这个 Max 二，换成 Max 二！ 你看现在的话是不是谷歌是不行的？ 谷歌不行的然后接下来这边用火狐打开。
但现在的话还没有设置那个模式，还没有设置模式。 这边的话通过这个 Max Mode，你这边设置一下，设置，在这边，设置一下这个 Max Mode。 设置的是这个 Luminess然后接下来的话，谷歌是不行的。 看到没有？
谷歌是不行的。
然后你这边的话要用这个火狐来打开
那这边把这个文件，用什么？ 用火狐来打开。 火狐，好，火狐的话，它这边就是OK的。 ，稍等一下。
咦？ 嘿！ ，我把它怎么开了两个？ ，稍等，这边看一下把这个打开，打开之后，然后把它拖到火狐里面。
我看一下这里，这里的话 max mode，然后就设置这个。 我看一下还有什么 max mode，对的？ 难道火狐现在又不支持了吗？ ，我之前的话都是 OK 的我看一下，我看一下这边。
怎么回事儿？ ，这个我刚才把视频暂停了，试了一下，它现在好像又不支持了。 现在好像又不支持了啊！ 我这边马上我再看一下，这边它是，它名字好像是叫做 Max Mode再再试一下，再试一下，最后试一次。
这边的话，Max Mode，Max Mode，然后这边火狐。 ，图片倒是出来了。 ，那个是叫做就是 Max Mode ， Max Mode ，这边对的。 啊，这边的话，确实又不行，又不行。
那这个我下来再看一下。 之前我在备课的时候它是可以的，把这个 Mask Mode 把这个加上，它这边的话呈现出来的就是这个效果。 看到没有？ 就还是有一个这个遮罩，还是有一个遮罩的效果。
那现在的话，不知道是不是我之前更新过这个火狐浏览器的版本的原因？ 现在的话，它又不出来了啊！ 这个的话，这个反正作为了解，作为了解。
然后最后两个，最后两个也是作为了解，一个是这个 Max Type，它这个的话和刚才上面讲的那个 Max Mode，它比较类似，也是设置这个不同的这个遮罩模式的，但区别在于什么？
就是 max type 它只能作用于这个 SVG 元素上面，因为它本质上是由 SVG 属性演变而来的。 这是 max type ，你现在去网上找的话也找不到关于这个属性它更多的这个示例，更多的就是讲了一下这个概念，可能它用的也不是太多。
然后最后一个，最后一个是这个 max composition，它是设置什么？
它是设置就是你的遮罩图有多张的时候，你如果有多张这个遮罩的图片。 那多张的遮罩图，它是一个什么样的效果？ 它给你提供了这么四个词，一个是 and，and 就是累加，然后接下来这边的话 subtract，这个 subtract 这个是遮罩相减，然后这个 intersect 遮罩相交，然后还有一个 exclude 啊遮罩进行排除，这个的话用的也是不是太多？ 因为你一般那个遮罩图片的话也不会有太多张？
就和你背景图一样，你背景图不会有太多张。 一般设置一张背景图就可以了。 那遮罩图也是一样的。 这是关于这个C三里面的这个遮罩。
那为什么要讲这个？ 这个的话，现在面试倒是问的不是太多。 但是我主要就是考虑到可以做一些效果，比如说我举个例子，比如说举个例子，比如之前的话，之前的话写的，比如说这个例子。 ，这里的话有一个这个旋转木马，把这个例子看一下，这个例子里面就用到了用到了这个遮罩先看一下这个效果，我把这个打开把这边灯打开吧。
然后这里在哪个位置？
在这个位置，在这个位置。 Okay, we open this side. Ah, just this. See? Just this effect. Just this effect. You see this effect. This side has a reflection, right? Reflection is actually very simple. Reflection is through what?
Reflection is through this box reflect. Through this, you can set the reflection. Ah, but its third value is what? The third value is a mask. For example, we come here. Let's try. For example, we go back to our side. ，现在的话，要给它设置一个这个倒影。 把这个弄小一点，这个太大了。 这边把成弄成六百，六百的三百。
然后这里过来看一下，是不是出来了出来了之后，然后接下来的话，我要给它设置一个倒影我把这些先注释掉，先把这些注释掉
OK，好，现在呢是不是就是一张干干净净的图片然后接下来的话，我这边的话，我要设置倒影，设置倒影，设置倒影是什么？ 设置倒影的话，这边是 WebKit，然后 Box 这个 Reflect，就这个。 倒影的第一个值就是你的方向，你的倒影是要在上面还是下面，左边还是右边？ 那倒影的话，这边设置在下面，下面的话它这边是一个 Below，看到没有？
Below，你看这边是不是倒影就已经出来了？ 已经出来了出来了之后，然后接下来的话，你这边可以给它设置一个间距。 那间距的话，我这边可以设置，比如说给个十五像素。 你看他们之间是不是就有一个这个间距？
但关键是，你看现在这个样子，它像不像是一个倒影？ 这个样子像不像是个倒影？ 是不像？ 感觉就是两张图片，这个图片是正着的，这个图片是倒着的，压根就不像倒影。
所以这边的话，要给它设置什么？ 要给它设置第三个值。 ，倒影，我这边写一下。 第一个值，第一个值是倒影的位置。
你可以设置上下左右都可以设置。 那这边设置的是下？ 下是 below，上是什么？ 上是 top，我记得上我记得是 top，不是 top，好像是 above，好像是 above。
那就是，obow怎么拼？ O VE这个？ ，我查一下，我查一下这个倒译。 那这边就是obow，刚才忘记注释这个了，把这个注释了。
这边obow是不是出来了？ 上面好，我这边的话我写一下，这个上上是obow，然后下下是刚才看的below。 ，然后接下左左的话就是 left，然后右右就是这个 right，就是 right。 ，比如说这边要设置一个 left left，你看是不是在左边那这边啊重新把它设置成这个 below below设置完了之后它是在这下面。
然后接下来的话，第二个值，第二个值
第二个值是什么？ 是这个倒影的这个距离，这个也很好理解？ 这边设置一个十五像素，那这两个，这个倒影和你的原来的这个图片是不是就有十五像素的这个间距？ 关键是第三个值，关键是第三个值，第三个值，第三个值是一个什么？
是一个遮罩。 看到没有？ 你看这里就会用到今天所学的这个遮罩这个知识。 你要是不知道遮罩的话，那你第三个值你就设置不出来，你不知道该怎么设置。
那现在你是不是就知道该怎么设置了？ 那我这边呢可以给它设置一个遮罩。 那遮罩的话，我也不用什么图片，我就用什么？ 就用学的这个，这个线性渐变？
用这个然后走，那过来看一下，看到没有？ 那这个效果是不是就出来了？ 你看这样子看上去是不是就像一个？ 倒影的效果？
你回头再看一下这个三D旋转木马，不就这么做的吗？ 看到没有？ 就是这么做的！ 你看这边就有一个倒影的效果，看到没有？
啊，这是关于这个CSS三遮罩。 这个的话，作为一个了解，虽然就是它有些属性哈都还没有确定下来，比如刚才讲的就是这几个属性，就后面的，这个max mode，max type。 有几个属性，浏览器的支持还不是很好，有些它可能还没确定下来。 但是前面这几个是可以用的。
你知道了这个遮罩之后，你做一些效果是可以做的？ ，好，然后这就是本篇的内容啊下来看一下吧下课。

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

- CSS3 遮罩.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [settings.json](../../materials/frontend-interview-css-master_frontend-interview-css-master_18.%20CSS3%20%E9%81%AE%E7%BD%A9_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~07f1209b.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[堆叠上下文](/2026/12/05/duiyi/1683-interview-m02-017/) ｜ 下一篇：[let、var、const的区别](/2026/12/05/duiyi/1685-interview-m03-001/) ➡️ ｜ 返回模块 ｜ 所属合集
