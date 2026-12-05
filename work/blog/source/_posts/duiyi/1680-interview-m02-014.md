---
disableNunjucks: true
title: "CSS3变形"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS3变形
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 49 分钟 ｜ **篇目**：1680 / 2037


# 笔面试题·CSS（14）：CSS3 变形

题目：CSS3 中新增的变形如何使用？（听之前建议先把过渡和动画那节看了，本篇会用到。）

## 一、什么是变形

CSS 2.1 时代页面全是静态的，改外观要靠图片、Flash 或 JS。**2012 年 9 月 W3C 发布变形工作草案**，允许把 CSS 元素变成 2D 或 3D。变形是一系列效果的集合，包含内置效果：**平移、旋转、缩放、倾斜**，每个效果通过一个**变形函数（transform function）**实现——不用自己写函数，调用即可。纯 CSS 实现，大幅提升开发效率和页面执行效率。

## 二、六个变形属性（重点）

1. **transform**：指定变形，值是一系列变形函数（如 `transform: scale(1.5)`）；
2. **transform-origin**：设置**变形原点（中心点）**。x/y/z 三个维度；可用关键字（left/top/right/bottom/center）、百分比或长度。实验：默认在中心旋转；改 `left top` 后以左上角旋转；改 `right bottom` 以右下角旋转；
3. **transform-style**（设在**父元素**上）：`flat`（默认，子元素在 2D 平面呈现）/ `preserve-3d`（子元素在 3D 空间呈现）。用魔方/骰子例子直观感受：preserve-3d 出来是真 3D 立方体；换成 flat 六个面虽然还在"转"，但全被压到同一个平面上；
4. **perspective**（设在**父元素**上）：设置**透视/视距**——用户与 z=0 平面的距离。不设置时 z 轴所有点平铺在同一平面，**没有景深（层次感）**；值越小离得越近物体越大。实验：rotateY 旋转的方块不设 perspective 看起来像"宽度在收缩"；加到父元素后立刻有旋转的立体感，100px 太近、1000px 太远，500px 左右最合适；
5. **perspective-origin**：设置**视距的观察角度**——top（从上往下看）、bottom（从下往上看）、left（从左看）等；
6. **backface-visibility**（设在**子元素**上）：元素转到背面后是否可见，visible / hidden。

## 三、2D 变形

1. **位移**：translate(x, y) / translateX / translateY——沿两轴移动像素值（也可百分比，相对自身宽高）；
2. **缩放**：scale(x, y) / scaleX / scaleY——倍数；一个参数两轴同倍；1 不变、大于 1 放大、小于 1 缩小；
3. **旋转**：rotate(角度)——**正值顺时针、负值逆时针**（deg 角度、turn 圈）；
4. **倾斜**：skew(x, y) / skewX / skewY——x 轴倾斜像书架上一排书往一边倒，y 轴则是上下方向倒；
5. **矩阵 matrix(a,b,c,d,e,f)**：所有变形的底层。对应 3×3 矩阵乘 [x, y, 1]：

```
| a  c  e |     | x |     x' = a·x + c·y + e
| b  d  f |  ×  | y |  →  y' = b·x + d·y + f
| 0  0  1 |     | 1 |
```

x、y 是元素每个像素点的原始坐标，变形本质就是**算出每个像素的新坐标**。四种效果对应的矩阵参数：

- **位移** translate(tx, ty) → matrix(1,0,0,1,tx,ty)——只有 e、f 是偏移量；
- **缩放** scale(sx, sy) → matrix(sx,0,0,sy,0,0)——第一、四个参数是缩放倍数；
- **旋转** rotate(θ) → matrix(cosθ, sinθ, -sinθ, cosθ, 0, 0)——要提前算好 cos/sin 的数值，太麻烦，一般还是用 rotate；
- **倾斜** skew(x, y) → matrix(1, tan(y), tan(x), 1, 0, 0)——第二、三个参数；
- **矩阵还能实现变形函数没有的效果**：镜像翻转（水平镜像 = x 变负 y 不变 → matrix(-1,0,0,1,0,0)；垂直镜像 → matrix(1,0,0,-1,0,0)）、水平镜像+倒立、90 度旋转+镜像等——**matrix 能实现的变形效果更丰富**，意识到这一点就 OK。

## 四、3D 变形

3D = 2D 多一个 **z 轴**。包含 3D 位移、3D 旋转、3D 缩放、3D 矩阵（**没有 3D 倾斜**——倾斜是 2D 变形，z 轴上不能倾斜）：

- **translate3d(x, y, z)**：多一个 z 轴参数。**必须先在父元素上设置 perspective，否则看不到 z 轴移动效果**（都平铺在平面上了）；z 负值远离（变小）、正值靠近（变大）；
- **rotateX / rotateY / rotateZ / rotate3d**：沿某轴旋转；rotateY 就是透视实验里那个；
- **scale3d(x, y, z)**：z 轴缩放是**厚度变化**——不是立方体结构看不出来；用前面的立方体例子配 scaleZ(0.5) 就能看到厚度压缩；
- **matrix3d**：16 个参数的 4×4 矩阵；translate3d 等价于 matrix3d 的倒数第 2、3、4 个位置是 tx/ty/tz。算起来麻烦，一般不用，用现成的 3D 函数。

## 五、面试参考答案

> CSS3 变形分为 2D 和 3D，通过 transform 属性的各类变形函数实现。2D 有位移 translate、缩放 scale、旋转 rotate、倾斜 skew 和矩阵 matrix（所有变形的底层，能实现函数没有的效果如镜像）；3D 在 2D 基础上多一个 z 轴，有 translate3d、rotateX/Y/Z/3d、scale3d 和 matrix3d。重要属性还有：transform-origin（变形原点）、transform-style（preserve-3d 使子元素在 3D 空间呈现）、perspective（视距/景深）、perspective-origin（观察角度）、backface-visibility（背面可见性）。3D 使用前必须给父元素设置 perspective 才有立体效果。

本篇内容较长，重点是**六个属性 + 2D 变形 + 矩阵**；3D 作了解即可。下去自己试试，变形蛮有意思的。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

。 本篇的话，下面分析关于这个 CSS 三里面的这个变形。 本篇的话，内容可能会比较长，因为我的这个内容会比较多。
然后还有就是你在听本篇之前，我建议你先去把那个之前我另外一节课讲那个过渡和动画，先把那节课听了，先知道什么是过渡，什么是动画
因为这边的话，这个 C 三变形里面，这边就会用到那个过渡与动画，那接下来这边还是首先这边有道题。 这道题的话，其实题目很简单，他问你这个 CSS 三中新增的变形如何使用。 那你要回答这个题目的话，那你首先是不是就得知道什么是变形？ 那这边，就把整个这个 C 三的变形的相关知识，整体来看一下。
那这个整个这个 C 三变形的知识，它又比较多。 你看我这边分的这个小节，首先是关于这个变形的介绍，然后变形的属性，然后二 D 变形，二 D 变形里面有这么多变形，然后接下来二 D 矩阵，然后三 D 变形，三 D 矩阵。 所以这边的话就啊一个来看啊首先第一个关于什么是变形，在这个 CSS 二点一中，的页面都是什么？ 都是静态的。
全部都是静态的。 那个时候，比如说要做什么效果，都得依赖什么？ 都得依赖比如图片、Flash或者这个 JavaScript，你才能做这个就是修改页面外观的这个工作。 你得用这个 Flash，但 Flash 现在不用了？
然后或者用什么？ 或者用 JS ？ 要么就是这个依赖这个图片，你才能改变这个页面的外观。 但是 C 三的出现，它就带来了什么？
它带来了这个变形这个功能。 我通过这个 CSS 这个变形这个功能，我就可以轻松的实现修改这个某一个元素的这个外观，实现这个效果，你看这边，借助这个 CSS 三，可以轻松的干嘛？ 比如倾斜、缩放、移动，以及这个翻转元素，这是变形它出现了一个背景，然后接下来这个变形的话，它是在一二年九月的时候，已经快十年了。 已经快十年了一二年九月的时候，W3C啊发布了这个变形的这个工作草案，允许把这个CSS元素从二D或者这个三D啊把这个CSS元素啊变成二D或者这个三D，这其实对应的就是二D变形和三D变形，就是这边一会儿要讲的二D变形、三D变形。
OK，好，然后接下来这个C三的这个变形，它里面有一系列。 效果的这个集合，比如你变形，你变形，你究竟怎么变？ ，你这个变形你要给我变个什么形状出来？ 它其实它这边就包含了一些内置的效果，比如平移，我移动，然后旋转、缩放、倾斜，就包含了主要其实就是这四个效果，主要就是这四个效果。
那这样每个这个效果的话，是通过一个叫做 transform function，翻译成中文叫做什么？ 叫做变形函数，通过变形函数来实现的这个函数不需要你去写，不是说你还要去写这个函数具体的实现，不需要，你只需要调用它的变形函数就可以了。
然后有了这个 CSS 变形之后，以前必须要依赖这个图片 Flash JS 的，那现在就纯 CSS 就可以实现，大大的提高了开发效率和这个页面的执行效率
OK，这是关于整个这个变形的这个介绍然后接下来下面分析具体的这个语法。 整个语法的话，这边的话就是 transform ，然后接下来的话，这里面这边的话就是什么？ 就是书写一个的变形函数，看到没有？ 就书写变形函数。
那究竟有哪些变形函数？ 的变形函数其实整体来讲的话，其实可以分为三大类，哪三大类？ 一个是具有 x y 的这个函数，比如 translate x, translate y ，scale x, scale y，那这个 screw x, screw y。 二D变形，translate, scale, rotate, screw, matrix。
三D三D的话就有这个rotate x y啊x y z其实也有z z轴，然后接下来这边呢rotate三D那translate z translate三D那scale z scale三D啊matrix三D。 那看到这些变形函数是不是首先第一感觉是不是就懵逼了？ 那么多这个变形函数我咋记得住？ ，这个东西，只是什么？
因为你现在还没开始学，我保证一会儿你学一个，其实你印象就非常深的。 因为你比如你使用一个，比如 Translate，那接下来它就会有一个这个，给你一个最直观的感受。 它这个变形究竟是怎么变形？ 说到时候你学了之后，你一下子就能够记住了。
这个你不用担心。 但是，就像我刚开始上课的时候我说的一样，你这边的话建议你先把那个过渡和动画先看一下，因为这边的话会用到过渡和动画。 ，不知道过渡和动画的，先去把过渡和动画看了。 那这样把过渡和动画好好自己试一试，掌握了，然后再来听这个变形，？
OK，好了，接下来继续。 那这边的话有这么多这个变形的这个函数，那你现在的话肯定就想着一个来学习这个变形函数？ ，不着急，不着急。 在学习这个变形函数之前，先来了解什么？
先来了解这个变形属性。 ，变形有哪些？ 它提供了哪些 CSS 属性？ 这边是不是只写了一个 transform？
除了 transform 以外，还有哪些变形属性？ 那这边下面分析。
首先第一个，第一个的话就是这个 transform 属性，首当其冲的就是这个 transform ，它是什么意思？
它就是指定你要进行一个变形，然后加该属性对应的是对应的值，就是一系列的变形函数。 ，比如说这边的话，这个 scale scale 上面是不是提到过了？ 这个 scale scale，然后接下来这边呢就是缩放，其实这个就是缩放，比如缩放成一点五倍，这是这个 transform然后接下来第二个，第二个的话是这个 transform origin，这个是什么？ 这个是设置你这个元素的中心点位置。
下面分析，这个 transform origin，它其实三个值，你的 x 。
然后 y，然后这个 z，啊 x 的话就是定义视图，它在这个 x 轴的何处； y 的话就是 y 轴何处； z 的话就是 z 轴在何处
那这样子讲的话非常的抽象？ 非常的抽象。 那这边的话，就先透支一个后面的知识。 这边的话，就来先以这个 rotate 为例，rotate 其实是一会儿要讲的这个二 d 旋转，就这边，二 d 旋转。
那这边就提前来讲。 这个二D旋转，为了讲清楚这个属性，所以先提前透支一下后面的知识。 那比如说这边，一个来写，不着急。
首先的话，这边我给个DIV，然后接下来的话，这边style，然后设置这个DIV，宽的话我还是给个一百五，然后高的话给个一百五，然后给个背景颜色，方便观察到red
那接下来把它稍微就是margin给个一百，稍微让它就是有一点间距。 OK，好，这个是不是就是我的DIV？ 这个就是我的DIV然后接下来要设置它变形。 我设置它变形的话，那我这边就是使用什么？
我就使用transform，看到没有？ 这个是不是刚才介绍的第一个变形属性？ 那这个变形属性它所对应的值就是什么？ 它所对应的值是不是就是一个的变形函数？
那这边要用什么？ 这边要用的是rotate。 Rotate，它代表什么？ 代表旋转，旋转多少？
比如说我让它旋转四十五度，所以这边就写一个四十五deg，deg代表角度的意思。 那接下来这边让刷新一下，看到没有？ 很明显这个是不是就是被旋转了四十五度？ 看到没有？
这个div就被旋转了四十五度当然我这边的话，我可以这样子来做。 我这边的话，我写一个 div，然后我给它写一个 hover 效果。
然后接下来的话，我这边的话 hover 的时候，我让它进行一个旋转
然后接下来这边，我给它一个 transition，然后接下来这边 all 一秒钟，好，写简单一点然后接下来这边下面分析，刷新，好，鼠标移上去，看到没有？
是不是我现在的话有一个这个旋转的这个效果？ ，你看这边的话，就是一个这个 transform 一个快速入门的这个实例，你看我这边呢就有这么一个旋转的效果，OK，好，这个点了解了之后，然后接下来这边再回来看这个 transform origin，它是设置什么？ 设置你元素的中心点位置，设置中心点位置。 比如说我这边，我这边的话把这个中心点我把它改一下，它这边呢支持什么？
支持这个。 ，支持这个就是支持这些字，你可以写什么？ 可以写关键字，看到没有？ 可以写关键字，也可以写这个具体的，比如百分比，或者写具体的这个长度。
那我这边让我设置一下。 现在的话，看到这个中心点是哪里？ 中心点是不是很明显就是中间？ ，就是中，我把这个颜色改一下吧，改成那个 blue 吧。
现在的话，这个中心点是不是很明显就是这个中间？ 你看我旋转的时候，这个中心点是在这个位置然后接下来你这边这个中心点是可以改的。 那我这边的话就是， transform origin，我把它改到哪里？ 我给它改到这个 top， top，x 轴，x 轴的话，x 轴我给它改到 left，y 轴的话改到 top然后这样这边刷新一下。
也就是说，现在的话，你看我的这个中心点就是哪里了？ 我现在中心点是不是就是这个点了？ Left，Left是不是左？
然后Top，Top是不是上面？
以前的中心点是哪里？ 是这个位置？ 那现在我就给它改到这个位置了，也就是说这个位置是我的中心点。 那我旋转的时候，你看自然而然是不是以我的左上角为中心点进行一个旋转？
看到没有？ 比如说这边再来改一下，给它改到这个右下角，右下角就是应该是 Right，然后接下来这边是不是就是应该是？ Bottom，好，然后下这边刷新，看到没有？ 是不是就是以右下角为这个中心点进行旋转？
这就是介绍的第二个属性，这个 transform origin，这个应该没问题然后接下来的话，第三个，第三个，第三个是什么？ 第三个是 transform style，下面分析它的描述。 它是三 D 空间一个重要属性，指定了嵌套元素如何在三 D 空间中呈现。 它的值就两个，一个是什么？
一个是 flat，一个是这个 preserve 三 D。 ，flat 指定就是它的子元素在二 D 平面显示，也就是说这个属性这个 transform style。 是设置在哪儿上面的？ 它是设置在副元素上面的，你在副元素上面设置，要么是 flat，要么是这个 preserve 三 D。
然后 flat 它就是二 D 平面，然后接下来这个 preserve 三 D 它就是什么？
它就是三 D 空间。 但这样子讲的话，它非常的这个抽象？ 非常的抽象。 所以我这边的话，我找到一个例子，找到一个例子。
这个例子的话，这个具体的代码你先不用去深究它。 我这边先来看一下。 把这个例子，直观的看一看这边是不是有一个这个 box？ box 然后里面就有六个面，上下左右前后。
你看这边就是一个 3D 图形，就一个骰子，都知道骰子，或者魔方，魔方是不是六个面？ 它有上下左右前后啊六个面然后接下来的话，这边设置对应的这个样式。 ，当然这个样式的话，就涉及到一些，比如说这边后面的知识，rotate y ，translate x ，这个是不是都还没介绍？ 你先不用去看这些细节，不用看这些细节。
我这边是为了给你讲清楚这个，为了给你讲清楚这个 translate ，transform style那接下来这边下面分析。 OK，格式化一下这边还用到了动画，还用到了动画然后接下来这边下面分析。 刷新，看到没有？ 这边是不是一个三D图形出来了？
看到没有？ 一个三D图形出来了！
然后回头这边再来研究的这个代码，回到的这个代码，代码你会发现的父元素是谁？
父元素是不是这个叫做 box 的这个 div？
然后在的 box 这个 div 上面，这边是不是就设置了 transform style？
这个是 preserve 3D？ preserve 3D，然后回到的这个资料。 是不是就是所有的子元素在三D空间中呈现？ 那假设我现在把它换成这个 flat，我这边我把它换了，换成这个 flat那现在这边再来看效果，刷新，看到没有？
看到没有？ 那我这边的话，由于我是这个 flat，我所有的子元素，虽然你看这看着这个是不是也是这个，这个旋转是不是也是这种三D的这种在旋转？ 但是我所有的子元素都干嘛？ 是不是都在一个平面？
都在一个平面？ 所以说通过这个例子，你是不是一下子就能够明白这个属性是干嘛的？ 你这边你再来看一下它的描述：flat，所有子元素在二d平面呈现； preserve 三d，在三d空间中呈现。 ，是不是一下子就明白是什么意思了？
看到没有？ 这就是关于这个 transform style ，这是第三个属性然后接下来的话，这边继续下一个。 下一个的话是这个 perspective，这个是什么？ 这个是设置透视，设置透视什么意思？
下面分析，这个 perspective 属性用于设置查看者的位置，可以将可视内容映射到一个视锥上面。 你看这边有个图，有个图，看到没有？ 这边比如这边是一个这个。 这个二d平面，然后接下来的话，通过这个 perspective，我就可以设置这个透视的这个距离，透视的距离，比如我这边设置成这个八百，看到没有？
然后如果不指定该属性，那这个 z 轴空间中所有的点将平铺在同一个二d视平面中，它就不存在什么？
不存在景深的这个概念。 什么叫做景深？ 就是没有层次感。 就没有层次感，因为你看到的是什么？
你看到的是一个平面，你看到的是个平面。 正常情况下的话，比如一个三度这个三D图形，它是不是会有远近的概念？ 一个东西它离我越近，它就越大； 它离我越远，它就越小，是不是就会有一个这个远近的概念？ 这个远近的概念其实就是这里所说的景深的概念啊！
这边下面分析，简单理解就是什么？ 就是视距，也就是说设置用户。 和元素，它在这个 z 平面，就 z 轴，z 轴，z 轴的这个距离，然后这样值越小，然后用户和这个 z 平面的距离就越近，那它那个东西是不是就越大？ 反之值越大，它距离就越远，那这个视觉效果是不是就越小啊那这个的话，也来看个例子，来看个例子，来看个什么例子？
下面分析个这个例子这边直接还是把这个代码直接拿过来这个 HTML 结构很简单， container DIV 里面有一个这个 DIV item然后讲这边的话， CSS， CSS 也是用到了之后的这个内容，用到了这个 rotateY这边，来写一下。 ，这些代码就这些代码你都不用着急，后面讲了那个 3D 变换的时候，你这些自然而然就看得懂了然后像这边还是先用，先为了讲清楚那个属性是干嘛的然后像这边下面分析效果，刷新，OK，看到没有这边的话就是有一个这个DIV，然后像我这边设置了什么？ 我设置它沿着这个Y轴，沿着Y轴进行一个旋转，沿着Y轴进行旋转。 这边下面分析代码，这边item，container，container就是一个盒子，五百乘五百的一个盒子。
然后接这边的话是一个弹性盒子，为了让里面的子元素显示在正中间
然后里面的这个 item ，一百五乘一百五然后接下这边有个动画，动画的话这边就是沿着 Y 轴旋转三百六十度啊
但是这个由于没有设置这个 perspective，也就是说你是看到的是在一个这个平面上面，所以我这边的话我告诉你，它是一个这个沿着 Y 轴旋转。 那你看上去，好像是在沿着这个Y轴旋转。 但是如果我不告诉你的话，你看这个其实像是什么？ 是不是像是就是这个宽度在收缩？
你仔细看一看，是不是就是感觉就是单纯的这个宽度在收缩，一点都不像这个旋转？ 为什么会有这个原因？ ，为什么会造成或者说为什么会造成这个现象？ 原因很简单，就是因为你没有设置这个景深啊，没有设置这个透视。
perspective没有设置这个透视效果。 那比如说这边把这个透视，把它加一下，加到哪儿？ 加到这个 container 这儿，注意加到这个复元素上面啊，这个 perspective 。 比如设置一个这个一百 px，好，然后这样这边刷新，看到没有？
是不是一下子就有效果了？ 是不是一下子就有效果了？ ，你看这个层次感是不是就出来了？ 而且由于这个一百像素它不算大。
所以说它这个视距很小的话，那这个离你越近，是不是看到的物体就越大那我把这个，我比如我把稍微设置大一点，比如我设置成一个一千，然后接下来这边来刷新一下，是不是就是这个样子了？ 但是也比刚才是不是相比之前没有设置这个 perspective 的时候，是不是也是有一个这个透视效果的？ 相比之前的话是有一个透视效果的。 ，这个其实应该设置个。
五百应该是比较合适，最合适！ 你看，这完全就是可以看得出来，它是不是在旋转，而不是说像刚才一样，刚才是不是看着就像是什么？ 是不是就是那个宽度的收缩而已？ ，这个就是关于这个 perspective ，这个视距然后接下来的话，第五个第五个属性 perspective origin。
这个是什么？ 前面是不是讲的那个 transformer origin ？ transformer origin 是设置那个中心点。 那这个 perspective origin 这个也非常好理解。
这个的话就是你这个视距的这个视距的这个圆圆点的这个角度。 比如说你看这边，还是看这张图。 正常情况下是不是就是这样子正中间？ 那我也可以干嘛？
我是不是可以设置这个视距是不是从上面看？ 我也可以设置这个视距从什么？ 是不是从下面看？ 那这边来试一试，比如下面分析看它能够设置的是，其实和刚才是差不多的。
这边有一个x，x y。 那这边设置什么？ 设置一个这个，比如说这边设置一个top top top就是怎么样？ 是不是从上面看？
perspective perspective origin，设置一个top。 那 top 的话，你看现在是不是正中间？ 正中间这个点。 那我先让我刷新一下，看到没有？
很明显的话是现在是不是就是你的这个看的这个角度是不是从上面往下面看的那既然我这边我把它改成这个 bottom，那就是干？ 是不是从下面看？ 刷新，看到没有？ 是不是很明显是下面往上看那比如说我这边我把它改成。
Left,，左边来看，刷新，左边来看，看到没有？ ，这是从左边来看这个旋转，所以这个的话就是设置这个 perspective oration，设置这个你的这个视距它的这个原点角度，好，最后一个属性，最后一个属性，最后一个属性的话就是这个 bank face。 Visibility就是我一个元素如果被旋转到了背面，它还是否能见？ 它就两个值，一个是 visible，一个是 hidden。
那这边来设置，注意它是设置在子元素上面。 比如这边设置这个 bank face visibility 是 hidden，设置在这儿子元素上面然后像这边目前来讲的话，它翻转了，是不是也看得到？ 但是设置了那个 bank one 的。 这个 visibility 之后，然后刷新，看到没有？
你翻转到背面的时候，我是看不到的。 也就是说，背面是否可见？ 这个是这个属性。 OK，好，那这边，就介绍了这么六个属性。
再来回顾一下，再来回顾一下哪六个？ 第一个是不是 transform ？ ，然后第二个 transform origin？ 设置你的这个中心点的距离。
那第三个，第三个是这个 transform style，就是你的这个子元素，它是在三D空间中展示还是二维平面中啊展示？
然后第四个，第四个是不是就是这个 perspective，设置这个视距的
然后与此还有一个什么？
是不是这个 perspective origin，就设置你这个视距它的这个一个这个角度？
## 最后一个是什么？
最后一个是这个 bank face visibility，就是这个呃元素旋转的时候，它背面是否可见？
这就是啊关于这个变形的属性，大致介绍这么六个接下来下面介绍完了变形属性之后，那接下来就来看一下关于这个二D变形了啊首先要介绍的第一个这个二D变形就是关于这个二D这个位移，它对应的话有三个变形函数，一个是 translate，一个是 translate x 和 translate y，那这个 translate 你会了的话，这个 x 和 y 你也就会了。 x 它就是沿着 x 轴移动，y 的话就是沿着 y 轴移动。 所以这边就介绍这个 translate，它这边的话就是相当于你可以设置两个轴，第一个参数是 x 轴。 第二个参数是 Y 轴，那这边来试一试。
比如说这边的话，还是写刚才那个 DIV 好，然后在这边呢设置一下关于这个 DIV，这个 DIV 宽一百五，高一百五，给一个这个背景颜色，给个蓝色，给个蓝色，OK然后接下来，这边给个这个 transition transition or 给个一秒啊然后接下来这边 div，然后设置它 hover 的时候 hover 的时候，这边的话， transform，然后在这边就是填各种各样的，是不是变形函数？ 那这边介绍的第一个变形函数就是这个 translate比如我让它 x 轴移动一百像素，y 轴移动一个五十像素，看到没有那接下来这边下面分析刷新这边先给它一个 margin，让它不要靠的那么近，给个 margin然后接下来这边刷新，其实效果已经出来了，看到没有这边走，看到没有？ 走，你看是不是效果已经出来了？ ，这里效果已经出来了，就是沿着 x 轴和 y 轴移动，多长距离？
很简单，二 d 变形其实还是很简单的这个是关于这个二D位移。 你看你是不是一下子就记住了？ 除非你英语不好，英语不好，那你这个单词你记不住。 稍微英语好一点的，你看这个translate，然后这样你就看一下效果，一下子就记住了啊然后接下来这个缩放，缩放仍然这边对应的是三个呃scale，然后scale x，scale y。
那这边的话，仍然这个scale它是这个后面两个的一个这个复合变形函数，接受两个值。 一个是 x 轴缩放多少倍，一个是 y 轴缩放多少倍？ 这边举个例子。 如果你填一个参数，填一个参数就相当于就是 x 轴和 y 轴它们缩放的都是一样的。
比如这边举个例子，这边呢写这个 scale scale ，比如说 x 轴这边的话，三倍，三倍。 y 轴的话，比如说 y 轴先不变。 y轴不变，好，这边刷新一下，看到没有？ 看到没有？
x轴是不是放大了三倍那像我这边，y轴y轴的话，我比如说啊两倍，刷新，看到没有？ 是不是变大了？ ，然后你这边也可以干嘛？ 也可以就是不，如果是一一的话，是不是就是倍数就是一倍，一倍是不是就不变？
然后大于一它是放大，然后如果小于一，比如我这边呢是
零点五，给我写个点五。 这个的话也是点五，点五两个一样，你就可以只用写一个。 那这个就是什么？ 这个就是缩小，缩小，看到没有？
就小于一的话，它是缩小，缩小成零点五倍啊这是关于这个缩放 scale 。 那这样后面两个你是不是自然而然也就会了？ scale x 是不是就只缩放 x 轴？ scale y 是不是就只缩放 y 轴？
这是关于缩放下一个，下一个是旋转。 旋转，刚刚是不是已经用过了？ 刚在讲那个 transform origin 的时候，这边就用了这个二 D 旋转。 你要注意，它除了可以接收正值，它还可以接收什么？
还可以接收这个负的值。 正值代表顺时针旋转，负值代表什么？ 代表逆时针。 ，这个其实我就不需要示例了，下来自己试一下，自己试一下。
它你如果是负值的话，它就是逆时针旋转。 ，好，然后接着下一个。 下一个是这个倾斜，倾斜这个其实一开始，好多这个不好理解，什么叫做倾斜？ ，你看它这边，这边呢也是，有三个函数，三个函数，像这边来看这个 screw，screw 的话，这边这个 x 它就是在 x 轴方向倾斜，来加这个 y，y 的话就是在 y 轴方向倾斜。
那像这边，来写一个，比如说这边的话，写一个这个 screw。 scroll，就写个x，x轴倾斜。 那比如说来一个四十五度，四十五度那先来看效果长什么样子。 刷新，看到没有？
是不是就这个样子的？ 看到没有？ 它就会有一个这个倾斜的效果。 但有的就是刚开始学这个倾斜，可能就不太好理解。
你这个东西究竟怎么变的哟？ ，怎么会斜成这个样子？ 你就想象，就想象什么？ 想象你比如说你爬。
就是竖着放了一排书，就是你的书架上面，你放了一本的书。 比如你书是竖着放的，这是第一本书。 那接下来这边的话，第二本书，就是你在书架上面是不是一本书放着的？ 放好的话，它就是什么？
放好它是不是就是这个样子？ 那接下来的话，你把这个书，由于就是这个书，然后本书不多，可能就只放了四五本。 那接下来的话，它这边是不是就会往一边靠？ 它就会有一个这个书，它就会往左边倒或者往右边倒。
这个我说这个，应该能够想象到那个情景吧？ 就是我现在竖着放了那么几本书，比如放了五本书，但五本书，这个由于书的数量不多，整个这个五本书它就往左边倒或者往右边倒，这个其实就是现实生活中这个倾斜的这个例子？ ，这就是这个倾斜。 除了x轴，你也可以什么？
也可以这个y轴，比如这边改成这个y轴，y轴的话就是这个样子的。 看到没有？ 就这个样子的。 这是关于这个倾斜，OK，这边也有例子，也有例子然后下一个，下一个是关于这个矩阵。
这个矩阵要说一下了。 这个矩阵是什么？ 就是这个C三，它虽然给提供了上面很多这个变形函数，比如这边二D的位移，二D的缩放。
然后接下来旋转、倾斜，提供了这四个，但是的话有一些复杂的这个变形效果，它是没有的？
它是没有的，没有的。 这个时候就需要通过什么？ 就得通过矩阵，通过矩阵来实现。 事实上，上面的这些效果都可以通过矩阵来实现。
那这边一点来看。 虽然C三为提供了上述的这个变形函数。 ，方便进行这个元素的这个变形操作，但是毕竟什么？ 个数有限？
你一共也就提供了这么四种这个变形效果，有些效果是没有提供的，比如说镜像翻转。 所以这个时候的话，就轮到这个 matrix 矩阵登场了。 那下面分析这个矩阵，这个矩阵的话，它有六个参数，a b c d e f，对应。 对应下来就是这个样子的，一个这个三乘三的矩阵，这边的话是 a b 然后 c d e f，它是竖着来的，然后加最后一排是这个零零幺，然后接下来这个矩阵的话，然后乘以一个这个什么？
乘以一个这个 x y 一，它就是怎么来乘？ 就是 a 去乘一个这个 x 加上 c 乘以一个 y。 加上 e 乘以个这个一，那最终得到什么？ 得到这个 a x 加 c y 加这个一。
然后接下来这个就是你变换后的水平坐标啊
比如你变换之前你的这个坐标是 x，变换之前的这个垂垂直坐标它是这个 y，然后接下来经过这么一层，这个就会得到你变换之后的 x 坐标。
然后接下来这个 y 坐标，y 坐标就是什么？
b乘以x，d乘以y加上这个f乘以个一，所以就是b x加d y加f，那这个就是变换后的垂直坐标，也就是说这个y坐标，看到没有这边下面分析吧。 ，什么意思？ x和y是元素中每个像素点的这个原始的这个坐标，啊原始的x y坐标，你想想我这边。 我这边比如这个图形，这个图形的话，它这边最终它是不是会有每一个这个像素点？
每一个像素点，就这个意思。 比如我这边，比如我这边，比如我这边，这边的话，你看我这个整个DIV它是不是由一个的这个像素点组成的？ 那这样当我变形的时候，其实就是什么？ 其实就是每一个像素点，每一个像素点它的对应的这个x和y的坐标是不是得到了这个更新？
所以说这里的话就是，这里就是x和y是原素中每一个像素点的这个它的x y坐标，然后这个x漂和y漂是通过这个变形之后得到的新的原点的这个坐标。 那这个新的原点坐标怎么计算？ 那就是这样子计算的。
x 它等于个 a x 加 c y 加 e ，其实就是这边 a 乘以 x 加上 c 乘以 y 加上 e，然后接下来下面这个新的 y 坐标，y 坐标就等于 b 乘以 x 加 d 乘以 y 加上 f，看到没有？ ，其实就是这个样子。 我再说一遍，就是你这边无论怎么变形，我把这角度改小一点啊无论你怎么变形。 无论你怎么变形，其实比如我变形，这个是变形前，这是变形后，变形后的话，它其实就是什么？
其实就是你里面是不是你是由一个的这个像素点组成的？ 那我就得到什么？ 得到你这个变形后每个像素点它新的x坐标和y坐标？ ，最终得到，比如这个位置这个点最左上角的这个点，它新的x y是多少？
那怎么计算？ 就可以通过这个矩阵。 可以通过这个公式来进行计算，明白没有？ ，这就是关于这个矩阵，这个矩阵那说这个矩阵，就前面的这些效果，无论你是位移，还是缩放，还是旋转，还是这个倾斜，都可以通过这个矩阵来实现。
那这边下面分析。 那首先下面分析最简单的，最简单的就是这个偏移。 偏移的话，比如说我偏移前。 每个像素它的这个 x 和 y 坐标，对应的是这个，和它偏移后，偏移后的 x y 坐标就是 x 飘和 y 飘。
那它们有一个这个公式，就是什么？ 你偏移后的 x 坐标就等于你原来的 x 坐标，是不是加上你的偏移量？ 你想想是不是这个道理？ 比如说这边，下面分析一看，比如我这边的话。
Trasnet，比如说一百p差，然后五十p差那现在这边刷新，走！ 你看我现在是不是实现了一个啊位移的效果？ 那位移的这个变形是不是就是它里面的每一个像素点？ 每一个像素点它的这个x，你这个x是不是也都是应该是加一百？
然后y的话是加多少？
是不是加五十？ 所以这边，就是你的这个 x，位移后的 x 应该等于你原来的 x 加上偏移量。 位移后的这个 y，对，位移后的 y 就应该等于你原来的 y 加上这个偏移量。 那么套用上面的公式，那就应该是多少？
那 a 的值就应该是 1， b 的值 0， c 0， d 这个 1，然后接下来这个 e 就应该是等于你的 x 的偏移量，然后 f 等于你。 y轴的偏移量，所以最终得到的就是什么？ 最终得到的就是六个参数里面，前面其实是不变的，看到没有？ 前面其实是不变的，变的是后面，后面的这个e和f其实对应的就是x轴的偏移量和y轴的偏移量。
比如这边可以来做个测试，怎么测试？ 这边的话，这边是不是啊一百的五十？ 那接下来换一种形式，我这边的话使用什么？ 使用这个 matrix然后接下来这边的话，x 轴的偏移量是多少？
是不是一百？
然后接下来这边 y 轴 y 轴的话是多少？
是五十下面分析效果，一不一样？ 刷新，看到没有？ 效果是不是一模一样？ 是不是同样实现了这个位移？
是不是实现了这个 translate 的这个效果？ 看到没有？ ，所以说说了，所有的这个效果，所有的我都可以通过这个 matrix 来实现。 可以把这儿看一下，你这会儿可以把视频暂停，你把这儿看一下，你看一下这边的话是怎么推出来这个的，怎么推出的？
首先这个你要理解这个，理解了这个之后，然后接着这边的话，啊这边的话，x 等于一个 a x 加 c y 加一？
那这个 x x 不是就应该是取一？ ，这个 a 是不是就应该取一？ y y 的话就是，这个部分是不是应该是零？ 零的话， c 是不是就是应该是零？
然后加这个一，一的话是不是就应该等价于你的偏移量？
你把这儿看一下，就一步它是怎么推出来的这个是这个 matrix 实现偏移这个能够理解的话，那后面你就能够理解了。 后面的话是这个。 矩阵实现这个缩放这边的话来看一下关于这个缩放，它这个缩放之前每一个像素点它的这个 x y 和缩放之后它每个像素点的这个 x 和 y 它的一个对应关系。 那这边的话，这个缩放之后的 x 的这个坐标，它就应该等于什么？
就等于一个 x 乘以一个它什么？ 乘一个它的这个缩放这个倍数。 ！ ，我这个怎么变成这个样子了？
马上，我看一下，修这个 bar，然后，可以了。 它就等价于什么？ 等价于它的这个缩放倍数。 那这个 y 坐标，y 坐标的话，它就等于一个这个你的这个 y 坐标乘以一个这个 y 的缩放倍数。
那接下来你就是，还是和上面一样，一步的这个进行推算，推算出来的话，最终换换算成这个 matrix，它就是什么？ 其实就是这两个参数。 第一个和第四个，这个的话，第一个是你 x 轴的缩放倍数，第四个是你的这个 y 轴的缩放倍数。 那这边，还是来做个实验。
来，回到这边，马上！ 我这边的话，我看一下怎么回事儿，稍微等一下，修，然后，然后这里，好，OK了，好，然后接下来这边的话，来，首先的话，还是先写一个，写一个这个 scale。 是给 X 轴两倍，然后接下来 Y 轴，Y 轴的话点五。 先首先来看一下这个效果，刷新，看到没有？
是不是这个样子了？ 我把这个能不能隐藏掉？ Hide toolbar，OK，好，看到没有？ 是不是这个样子了那既然这边通过 Matrix 来模拟，那 Matrix 的话就应该是这两个参数不变。
这两个参数应该是多少？ 下面分析，这两个参数是不是应该是零？
然后像这边，这边是不是就是你的X轴的缩放倍数？
那像这个是你的Y轴的缩放倍数？ ，看到没有那这边刷新一下，刷新，看到没有？ 是不是同样实现了？ 同样实现了这样的缩放效果啊然后接下来下一个，下一个是实现这个旋转。
那旋转的话，这个就是涉及到这个数学上面的知识了。 你看这边就是你水平的倾这个倾斜的角度等于一个这个负的垂直的这个倾斜角度。 假设这个旋转，用的这个变形函数，这边旋转的角度是这个，这个怎么读来着我都忘记这个怎么读了。 假设这个是旋转的这个。
好像叫做什么，西塔？ ，忘了，太多年没用了，忘记这个怎么读了假设这个是的这个旋转角度，那接下来的话，你这个x新的坐标就应该是等于什么？ 等于这个，cosine，这个这么多度，x乘以cosine这么多度，减去个y乘以个sin这么多度，那加上个零，那就等于最终等于什么？ 等于一个x乘一个cosine这么多度，减去一个y。
乘以一个这个 sine 这么多度，看到没有？
然后加这边 y y 的话也是，一系列这个推算，说最终推算出来的话就是什么？
最终推算出来的话就是这个样子的，这个样子的第一个参数是这个， cosine，那这个是读 cosine？ cosine，然后这么多度，然后加这边 sine 这么多度，然后加负的 sine 这么多度，然后加这边 cosine 这么多度，那后面两个参数不变，看到没有这边还是举个例子，比如说这边呢是这个以这个旋转四十五度为例，来到这边，来到这边，旋转四十五度。 那旋转四十五度的话，这边刷新是OK的？ OK的那接下来这边通过这个 matrix 来模拟 matrix 的话，那我这边就提前计算好了。
比如说这边 cosine 四十五度是多少？ 那 sine 四十五度是多少？ 你注意，你这边要计算出来这个对应的这个值，小数值。 把这个值计算出来，你不要跟我写个这个 sine ，这个在这儿好。
然后接下来的话，这边把这个计算好之后，然后这样这边回到这里，使用 matrix然后现在这边刷新，搞定没有？
是不是搞定了？ 刷新，是不是搞定了？ ，你看这边使用这个 matrix 是模拟了这个旋转。 ，只不过你这边的话，一般来讲的话，你使用这个来来做这个旋转，你这个算的是不是好麻烦？
在那算半天。 所以这边人家给你提供的那个 rotate，那一般肯定是使用人家提供的这个变形函数？ ，好，最后一个，最后一个就是通过这个矩阵来实现这个斜切。 实现斜切的话，这边的话，这边就直接看这个转换成这个 matrix ，就是什么？
就是第二个参数和。 第三个参数改变，前面的这个一四五六不变，然后接这边是什么？ 这边是 tangent，啊 tangent，然后接下来这边的话是这个 y，就是你的这个第二个参数，然后接下这边的话是这个 tangent，这个第一个参数，就你这边传的这个第一个参数。 仍然这边举个例子，比如这边的话这个二十度这个，这边下面分析。
比如说这边的话，让它斜切，就倾斜二十度然后接着这边刷新，是这个样子的，看到没有？
然后接着把它转化成这个 matrix ，这边同样是提前啊计算出来了的啊然后接着这边来试一下
OK，好，把上面的注释掉然后就在这边刷新，看到没有？ 是不是搞定了？ 说通过就是以上的例子，就只想说明一点什么？ 你所有的这个变形，就是你这边所有的变形函数，我都可以通过什么？
我都可以通过这个矩阵来实现，我都可以通过矩阵来实现，并且什么？ 并且由于你这个提供的这个变形函数。 它非常的有限？ 那我这边的话，我通过这个矩阵，我可以实现一些你这边没有提供的这个效果。
比如说这边要讲到的这个镜像变形，讲到了镜像变形。 那这边下面分析，各种镜像变化，这个x y和变化后x y的对应关系比如这边水平镜像，水平镜像就是y坐标不变，x坐标变负，这个能够理解吗？ ？ 所以这边的话，对应的关系，A B CD EF对应的值，在这个位置。
好了，这边的话，来写个例子，比如说这边的话，整一个这个DIV。 OK，这个图片在这儿，在这个桌面上，这里是有的，有这么一张图那像我这边hover的时候，你看我这边是不是使用的是这个matrix，matrix，然后接下来的话，我这边对应的这个。 a b c d e f这个六个值，那你是不是分别把它填入到这个matrix里面然后接下来的话，这边来试一下刷新，看到没有？ 是不是一个水平的镜像变换？
看到没有？ ，然后接下来的话，下面，比如垂直镜像，垂直镜像就是x坐标不变，y坐标变负，所以这边的话，你推出来的话。 最终的话，你的这个 A B CD EF 六个值对应的就是这个样子的。 那这边来试一下，刷新，看到没有？
是不是就是一个垂直的这个镜像变化的这个效果啊然后这样还有一些其他的，这个我就不一一示例了。 我这边，其实我都放的有动图了。 看到没有？ 这个是水平镜像加这个倒立，它就是 y 坐标变负，x 变负。
然后接下来这边的话是这个九十度旋转加镜像，这边就是这个效果，看到没有？
然后对应的关系，然后以及这个对应的这个值，然后接下来负的其实就是和它相反就可以了
OK，好，那我这边就不一一示例了。 总之，通过这里的这个示例的话，我想让你明白的就是这个 matrix。 能实现的变形效果更加的这个丰富，你能够意识到这一点，就OK了，明白没有？ ，能够意识到这一点就OK了。
你上面的这些变形效果，我都可以通过这个矩阵matrix来实现，这就是关于整个这个二D变形，就介绍到这里。 那接下来的话，还剩下一个什么？ 还剩下一个这个三D变形。 其实二D变形你搞清楚了之后，三D变形其实就是在。
二D的这个基础上，它多了一个轴，多了一个什么轴？ 多了一个这个Z轴，看到没有？ 多了一个这个Z轴，就是刚才是不是只是在这个X和Y轴上面，比如移动也好，旋转也好，都是在X、Y轴上面啊做这个旋转。 那你这边的话就是多出来了一个这个Z轴。
那这边下面分析，那这边就包含什么？ 包含这个三D位移。 三D旋转、三D缩放以及三D矩阵，也包含这么多。 那这边下面分析，首先第一个三D位移，三D位移的话，它对应的这个变形函数就是 translate 三D。
你看它这边是不是就多一个参数，多一个什么？ 多一个这个，多一个这个 Z 轴上面的这个移动。 那这边，就来移动一下，比如说这边。 ，你注意一下，你这边你直接这样子写的话，它是你会看不到效果的。
比如说这边，我给你举个例子，比如你这边宽一百五，宽一百五，高一百五，然后在这边给个背景颜色，然后 blue然后你说，这个三D移动，我知道。 那刚才的话，二D的话是 translate，三D就是这个那这样我这边一百 px，五十 px，好，然后这边一百五 px那这样这边，我要来看效果你这边的话刷新，你看，啊没有加那个，把那个 transition 加上，transition 给个一秒。 那这样这边还是给个 margin 嘛这边的话刷新，好，你看，看到没有有说，这边的话明明我设置了 x 和 y，还有 z 轴，为什么它这边的话我看不到效果？ ，原因很简单。
你这边的话，你虽然设置了就是 Translate 是 3D，但是因为你现在没有设置那个视距，前面是不是讲过视距的？ 你没有设置视距，说你这边的话看到它是在一个平面上面，你是看不到它这个 Z 轴的移动效果的。 说这边可以怎么办？ 这边可以这个样子，在它外面再加一个盒子。
我就直接用我这儿的代码吧，我这代码其实就是在外面再加一个盒子。 那加这个盒子，设置什么？ 是不是设置了一个视距？ 看到没有？
这个的话是让这个盒子居中，然后这样这边的话设置了一个诗句。 那这边下面分析，好，然后接下来的话这边，好，把这边的话替换掉。 OK，你看一下这边，这边的话就是外面有一个这个叫做 container 的盒子。 这个盒子的话，有一个宽高，然后加这边的话设置了，把它设置成弹性盒，让它里面的子元素，水平垂直居中。
然后这边设置了个视距一千？
然后接下来的话，这边，这边其实就和刚写的是一样的了那现在这边下面分析效果，刷新，看到没有？
看到没有？ 所以你就能看到这个它往 Z 轴移动。 为什么我看到它往一 Z 轴移动了？ 因为它变小了。
变小了！ 你往 Z 轴移动，它是不是就是应该变小？ 为什么？ 因为它离你更远了？
离你更远了。 如果你让它变离你更近，那你这边的话你就应该是什么？ 这边是不是就是应该是正的？ 刚设置的是负值，你看这个图，你看这个图，Z 这个往这边走，往这边就离你越来越远，这个是不是负的？
然后往这边走是不是正的？
那我现在，比如我把它设置成正的了，刷新，是不是就变大？ 看到没有？ 就变大，因为它离你更近了。 这个的话就是关于这个三D位移然后接下来下一个，下一个的话是这个三D旋转，这个也非常好理解。
这个的话，它对应的函数有 rotate x，它就是沿着x旋转； rotate y，就沿着这个y轴旋转。 rotate z ，就是沿着这个 z 轴旋转。
然后像这边 rotate 三 d 就是可以同时设置这些参数
这个其实刚才用过了？ 刚才用，刚才在讲什么的时候？ 刚才在讲那个视距的时候，在这个位置，这个位置，你看这边是不是就是设置的是这个 rotate y？ ？
就这里，一个它是不是就是沿着这个 Y 轴进行旋转，进行一个三 D 旋转？ 那这边用的就是什么？ 用的就是这个 Rotate Y，这是关于这个旋转，也没什么好说的。 举的其实还是刚才那个例子，我稍微有点不一样，这个我是设置你猜一下，这个是沿着什么轴旋转？
观察一下，应该沿着什么轴旋转？ 是不是很明显是沿着 x 轴旋转？ 那你看我这边的代码是不是也是 rotate x ？ 看到没有？
rotate x。 OK，好，然后下一个下一个是这个三 D 的这个缩放，scale 缩放的话，刚才那个 x 和 y 轴是不是很明显？ 你比如 x 轴进行缩放，y 轴进行缩放。 ，非常明显。
但是 Z 轴的话，你其实是不怎么看得出来效果的。 为什么？ 因为你 Z 轴上面的缩放其实就是厚度上面的变化，它是厚度上面的变化。 所以你如果不是立方体结构的话，你是看不出效果来的。
比如说我举个例子，还是举这边，还是这边，这边让我比如说这个 scale scale。 scale 三 D ，比如这边，x 轴我让它是一个，比如说是一个二，然后这样这边呢是一个点五，然后接下来的话这边是一个这个，比如说负负这个负二。 OK，好了，这样这边刷新，你看 x 和 y 轴是不是看得出来？ 但是 z 轴你是看不出来的，为什么看不出来？
因为你 Z 轴的话，它是什么？ 它是这个，它是这个厚度上的变化。 你如果不是立方体结构，你基本上你是看不出来 Z 轴上面它的这个缩放效果的。 那我要看出它的这个厚度的缩放行不行？
也可以，我只要只需要一个是不是立方体就可以了？ 那有没有立方体？ 刚才那个例子是不是就是一个立方体？ 就那个，上下左右那个是不是就是个立方体？
所以说这边的话，这样子，用这个例子，来写。
然后接下来这边，把这个代码把它拿过来
你现在看这些代码你就看得懂了。 这边 rotate y translate x，是不是就都看得懂了？ 每个属性都是学过的 transform origin把这个拿过来，好放到这里，格式化一下。 OK，好，那直接看这里。
这里的话，这个 box box hour 的时候，你看这边就设置了一个什么？ 是不是 scale z？ 是不是点五啊那这样这边下面分析，刷新，走，看到没有？ ，你这样子，你把它设置成立方体之后，你这边是不是就可以看看得出来这个 scale z 轴？
它这个是怎么缩放的？ 看到没有？ 其实就是什么？ 是厚度上面的变化，看到没有？
厚度上面的变化。 ，这是关于这个三D的这个缩放啊然后这个矩阵，矩阵，这个三D矩阵的话，基本上就是在这个二D矩阵的这个基础上，从二维变成了这个三维，也就是说从三乘三变成了四乘四，看到没有？ 就变成了这个样子，就变成了这个样子。
然后这个倾斜
倾斜的话，它是这个二维的变形，所以说在这个三维空间它是不能够进行这个倾斜的，然后加元素可能在这个 x y 轴倾斜，然后转化成三维，但它不能在这个 z 轴倾斜。 所以你看上面我是不是都没有倾斜？ 只有三 d 位移、三 d 这个旋转、三 d 这个缩放，没有这个三 d 倾斜然后加这边的话，这个关于这个三 d 的矩阵，你看这个就是参数变多了。 看到没有？
这边的话是这个 x 轴的，对应有这么五个，然后 y 轴对应有这么五个，z 轴对应有这么五个，然后最后还有一个，还多一个。 我看四是一十六，对的？ 你三五一十五这边多，这边最后一个是不是十六啊然后加这边的话就是，如果你是这个 trisnet 三 d，那加这边三个参数，它就等价于什么？ 等价于这个 matrix 三 d，然后加这边这些参数。
然后加这里的话，t x t y t z，它就是倒数的，第四个、第三个和第二个。
然后你的这个 scale 三 d scale 三 d x y，s s x s，啊 y，然后加 s z，它就等价于什么？
就等价于你这边 s x，然后 s y s z，其实就是这儿上面的这个如果是这个 rotate 三 d，那你这边让你反正就是自己要去算。 ，算的比较麻烦，所以一般来讲的话，除非是就是你是要写这种库函数，你需要。 所以一般来讲的话，是有它有现成的，有三现成的三D位移、三D旋转和三D缩放。 一般是也不会太去用这个 Matrix 三D，用的比较少，这就是关于整个这个变形，花了一个小时的时间讲。
其实重点就是什么？
## 重点就是变形的属性
这个首先你要掌握，然后接下来的话，二D变形包括二D位移、二位这个二D缩放、二D旋转和倾斜，然后以及这个二D的这个矩阵，也就是说这一部分前面这部分知识是非常重要的。 那后面的这个三D的话，你作为了解，作为了解，就是对它有个大致的了解就可以了，最后的这个本篇最后，下面分析关于这个真题的这个解答。 那解答的话，他问的是 C 三的新增的变形如何使用？ 那你这个听完了之后，你回头再来看这道题，是不是就太简单了？
那你自己的话，就把我这边讲的这个知识，你用自己的话，你把它总结一下。 你这边我有个参考答案，在 C 三里面，变形分为二 D 和三 D，可以划分为三大类，就是这三大类？
然后加有一些重要的属性，比如这些属性，然后你可以在后面再添加一下，比如这个 transform 属性
是干嘛的？ 后面写一下这个 transform origin 属性是干嘛的？ 那这个 transform style 属性是干嘛的？ 把每个属性的用处把它写一下。
OK，这个就是本篇，花了一个小时的时间讲，讲这个 C 三的这个变形。 下去可以自己试一下，蛮有意思的，这个变形蛮有意思的本篇就先到这里，再见。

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

## 技术图示

![exam2.jpg](/images/duiyi/83d9bbed0b51.jpg.jpg)

*exam2.jpg*

![exam3.jpg](/images/duiyi/2ce2b41d8076.jpg.jpg)

*exam3.jpg*

![mouse.jpg](/images/duiyi/071096b3d0af.jpg.jpg)

*mouse.jpg*

## 相关资料

- CSS3 变形.md
- [小米导航BANNER.psd](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_%E5%B0%8F%E7%B1%B3%E5%AF%BC%E8%88%AABANNER~d81fd83e.psd)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)
- [iconfont.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%A2%86%E8%B7%91%E8%AF%BE%E5%A0%82_2021.03.15_html%20css%E7%AC%AC%E5%9B%9B%E8%AF%BE%E3%80%8A%E8%AE%B2demo%E5%92%8C%E6%B5%8B%E8%AF%95%E9%A2%98%E3%80%8B_font_iconfont~38b64d23.json)

---

⬅️ 上一篇：[渐进增强和优雅降级](/2026/12/05/duiyi/1679-interview-m02-013/) ｜ 下一篇：[渐进式渲染](/2026/12/05/duiyi/1681-interview-m02-015/) ➡️ ｜ 返回模块 ｜ 所属合集
