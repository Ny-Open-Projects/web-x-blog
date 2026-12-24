# webgl坐标系统
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 22 分钟 ｜ **篇目**：1427 / 2037

**导语**：WebGL——**坐标系统全览**：绘制 3D 图形时不只有默认坐标系——**模型坐标 → 世界坐标 → 观察者坐标 → 裁剪坐标 → NDC 坐标 → 屏幕坐标**，六个坐标系一条流水线。

## 本篇路线

- **①模型坐标**：**物体自身坐标系（用户定义）**——定位图形上所有关键点、确定模型形状
- **②世界坐标**：**全局坐标=画布坐标系**——模型坐标经**坐标变换**映射到世界坐标
- **③观察者坐标（视图坐标系）**：**原点=观察者/相机**（看物体的方位）；**可视范围**：超出看不见（近视摘眼镜比喻）；**WebGL 绘图原理=相机原理**（场景+模型+相机→拍成 2D 画面）；**相机坐标系：前 z、上 y、右 x**；**随相机位置变化**
- **两种投影**：**正射投影**（平行光映射、**形状不变、无近大远小——理想状态**）vs **透视投影**（**按相机距离改变局部大小**——壶嘴近大壶把远小）
- **④裁剪坐标**：**可视区域：正射=立方体 / 透视=台体（有夹角）**；**超出可视范围的顶点被裁剪，剩下的=裁剪坐标**（1~1000 只是单位长度，无实际单位）
- **⑤NDC 坐标**：**WebGL 默认坐标系 -1~1（中心原点）**；**裁剪坐标→NDC=每个分量除以透视分量 w（透视除法）**——**gl.Position 赋值的就是 NDC 坐标**
- **⑥屏幕坐标**：**NDC→屏幕由 GPU 完成（不是程序写的）**
- **实践要点**：**模型坐标与世界坐标重合（减少计算量）**；**世界→观察=视图变换（矩阵，CPU）；观察→裁剪=投影变换（矩阵）；裁剪→NDC=透视除法（GPU）；NDC→屏幕（GPU）**——下节课讲矩阵

## 正文

### 一、模型坐标与世界坐标

**为什么单开一节讲坐标系**：绘制 3D 图形时**不只是默认那套坐标系**。**①模型坐标**：**立方体自己有个坐标系（坐标轴由用户定义）**——**用途：以自身为基准，定位这个图形上所有关键点的坐标**——**它可以确定一个模型（三维图形）**。**②世界坐标**：绘制时最终要画到页面上——**先把模型坐标转成世界坐标**；**世界坐标=全局坐标=画布的坐标系统**：**x 水平向右递增、y 竖直向下、z 垂直于页面向外（⊙ 物理画法）**。**怎么转**：把图形放进世界坐标系，**通过坐标轴变换就能得到每个顶点在世界坐标系里的位置**——之前写页面时直接把模型坐标映射上去了（没显式转换），**真正开发中多个图形避不开这个转换**。

### 二、观察者坐标与两种投影

**③观察者坐标（视图坐标系）**：进入三维空间了——**人眼（相机）看物体，可以定位它在左/右/前**——**原点就是观察者本身**；**可视范围**：观察物体有个范围，**超出就看不见**（近视摘了眼镜可视范围变小）；**WebGL 绘图原理跟相机一样**：**需要场景（外界条件）+ 模型（物体）+ 相机（观察者）——拍出来的画面是二维的**，**把三维空间的图形转成二维显示**。**相机坐标系**：**往前是 z 轴（镜头方向）、往上是 y、往右是 x**；**它会随相机位置/视角不断变化**——不同位置看到的图形不一样，坐标通过视图变换来转换。

**两种投影**（看到的二维画面有两种情况）：**①正射投影——理想状态**：**很多平行光打在立方体上、映射到一个板面**——**投影出来的形状就是物体本身的形状**（从侧面照长方体就得到长方形），**不管相机远近形状都不变，没有近大远小**；**②透视投影——现实状态**：**按相机距离改变物体局部大小**——茶壶壶嘴对着我（近）就大、壶把手远就小。**下一节课讲两种投影怎么实现**。

### 三、裁剪、NDC 与屏幕坐标

**④裁剪坐标**：**可视区域的形状**——**正射投影=立方体区域；透视投影=台体**（近大远小、有夹角——上下能看到的角度）；**放进可视范围里的物体，超出范围的顶点会被裁剪掉——剩下顶点的坐标就叫裁剪坐标**（**1~1000 只是单位长度，不代表米或像素，无实际单位**）。**⑤NDC 坐标**：**裁剪坐标还不是 WebGL 认的坐标**——**WebGL 页面坐标系：原点在画布中心、x 右 -1~1、y 上下 -1~1**；**裁剪坐标→NDC 的转换=每个分量（x/y/z）除以透视分量 w**（传顶点时的第四个分量）——**除完所有坐标都落在 -w~w 之间，把 w 定位在 -1~1 即可**（**透视分量一般大于各分量；就算除完大于 1 也会被裁掉**）。**着色器里 gl.Position 赋值的就是 NDC 坐标**。**⑥屏幕坐标**：**NDC→屏幕坐标是 GPU 自动做的，不是程序写的**。

**实践要点与流水线**：**①模型坐标与世界坐标尽量重合——减少大量计算**；**②观察者坐标没法重合**（不同视角看到的不同）；**③世界→观察 = 视图变换（矩阵乘法，CPU 做）；观察→裁剪 = 投影变换（矩阵）；裁剪→NDC = 透视除法（GPU 自动）；NDC→屏幕（GPU）**——**只有前两步需要程序写（矩阵），后两步 GPU 全包**。**下节课专门讲 WebGL 用到的矩阵计算**。

## 本篇要点

- **六坐标系流水线**：**模型→世界→观察→裁剪→NDC→屏幕**
- **模型=自身定位；世界=画布全局；观察=相机原点+可视范围**
- **正射（形状不变）vs 透视（近大远小）**；**可视区：立方体 vs 台体**
- **NDC=-1~1；裁剪→NDC=除以透视分量 w（透视除法，GPU）**
- **实践：模型与世界重合；视图/投影变换用矩阵（CPU），其余 GPU**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来了解一下 Web GL 当中的一个坐标系统。 那可能有一些会问了，Web GL 坐标系统之前不是已经说过了吗？ 在讲 Web GL 的一些变换的时候，二维变换、三维变换的时候，我是不是都用到了它的一个坐标系统？
## 然后都觉得它的一个坐标系统是呃，x 轴是水平向右的？
## 然后 y 轴是竖直向上的，z 轴是啊
往页面里面去的？ 这是Z轴。
## 然后，那为什么还会单独拿出了一堂课去讲这个坐标系统？
因为在WebGL的在WebGL绘制三D图形的时候，它的坐标系统就不单纯的只有所之前所说的默认的那种坐标系统了。 那它还有什么坐标系统？ 主要来说一下这些。 那第一个来了解一下模型坐标。
那什么是模型坐标？ 在需绘制一个三维哦三维图形的时候，三D图形的时候，我这块有一个立方体。 那这个立方体它本身它是有一个坐标系统的，它自己啊这个立方体本身它是有个坐标系统的。 那管它的坐标系统称之为模型坐标。
那它的这个立方体本身的这个坐标系统，它的一个坐标轴是用户来定义的。 那用户来定义这个坐标系统有什么用？ 它主要就是为了定位，这一个图形身上的所有关键点的一个坐标的，能理解吧？ 所有关键点的坐标，就可以先把所有的关键点这一个图形上的所有的关键点，以一个有以它自身的一个坐标系统啊为基准，然后来来获取到它每一个顶点的一个坐标。
那这个坐标管它叫模型坐标，能理解吧？ 那这是一个模型坐标，它可以确定。 这个模型坐标它可以确定一个模型，可以吧？ 它可以确定一个模型，也就是一个图形，一个三维的图形。
那除了这个模型坐标之外，还有一个坐标叫世界坐标。 那在绘制的时候。 在绘制一个图形的时候，最终是要绘制到页面上去？ 那怎么去绘制到页面上去？
在这个过程当中，它首先要把这个模型坐标转化成世界坐标。 那这个世界坐标就相当于相当于什么？ 就相当于全局的一个坐标。 例如这块是有个画布？
例如有个画布，那它的一个世界坐标，就是画布的一个坐标轴系统，能理解吧？ ，坐标系统。 那就可以理解为它的坐标系统就是相对于画布而言的？ 的页面的一个坐标系统，这个世界坐标可以理解为是页面的一个坐标系统。
那页面坐标系统它也就是水平向右，从左上角这一点开始，水平向右它是x轴，竖直向下是y轴。 那，水平向右它的x是递增的，竖直向下y是递增的？
## 然后它的 z 轴在哪儿？
z 轴是垂直于这个页面，向的向外的，能理解吧？ 所以，我这块用了一个点儿。 那这是在物理学里面的一个绘图的一个方式？ ，一个圆中间有个点儿，代表是垂直于这个页面，向的指向的？
那这是世界坐标。 那可以试想一下，模型坐标怎么？ 怎么去？ ，转化成世界坐标？
通过模型坐标可以确定一个模型的一个图形？ 可以确定一个图一个图形。 那把这个图形放在这个世界坐标下面，是不是就可以对应的每一个顶点是多少？ 并且，还只需要通过这个坐标轴变换，就可以获取到啊这个图形上的所有的点，相对于世界坐标系它的一个顶点位置了。
是这样的吧？ 那这是这个世界坐标系，世界坐标系。 那一般来说，像之前在写这个页面的时候，或者是之前学学之前学这个Web GL的时候，在绘制图形的时候，我是不是把这个模型的坐标，就是映射到这个世界坐标系上的去了？ 就是映射到这儿了。
所以，所以之前并没有这样的一个转换。 但是真正在开发当中，真正在开发当中，你可能有很多的图形？ 那避免不掉它要进行这样的一个坐标轴的一个转换，所以这里我要告诉，它有这么一个坐标系统。 那只需要通过坐标系转换，得到需要的一个坐标点就可以了，好吧？
那这是世界坐标，那世界坐标，也就是相当于的页面的一个坐标系？ OK，那除了这个世界坐标之外，还有一一种坐标叫观察者坐标。 那这就是在三维空间内的了？ 因为，涉及到观察者了，那就需要有一个视觉的一个效果？
那观察者，可以看一下这个图。 那这个观察坐标，它又，这个观察坐标它是指什么？ 它指观察一个物体的时候。 ，可以试想一下，人这个是一个眼睛。
一个眼睛在看这个物体的时候，是不是可以定位我这个物体是在我前面，在我左边，在我右边？ 你可以这样定位。 那这个定位其实就是观察者的坐标系，可以吧？ 那也管这个观察者坐标系，即又称为视图坐标系，又称为（括号）。
视图坐标系，可以吧？ 它又称为视图坐标系。 那可视范围，这回就涉及到一个可视范围的一个问题了。 在观察一个物体的时候，可以试想一下，在日常生活中，观察一个物体，那是不是有一个观察的可视的一个范围？
那如果超出了这个范围的话，你是不是就看不见了？ 你就看不清，就是看不见了？ 说白了就是看不见了。 那这个体现应该是大多数近视的他更有这个体会？
当你摘下眼镜之后，你的可视范围就减小了？ 减少、减短了，那你能看到的一个区域就少了，就小了？ 那这就是这个观察者的一个可视范围。 那，观察者的可视范围。
还有这个观察者的坐标系，观察者的可视范围其实就是在观察者坐标系内的。
## 然后，观察者坐标系它的一个哦原它的一个原点位置其实就是观察者本身，能理解吧？
就是这个眼睛本身。 那可能后面啊后面在讲三D图形的时候，会以这个相机为例，因为在绘制一个三D图形的时候，它就相当于就相当于一个相机在拍摄。 也一个画面一样的，它的原理是一样的，都是需要有一个场景，需要有这么一个模型，需要让去看到它？
## 然后看，这是外界的一个条件，一个场景，必须要有这样的一个场景，然后还有这样的一个物体？
## 然后再其次就是呃观察者的一个眼睛，那也就相当于这个相机，然后相机去观察的物体和这个场景？
## 然后拍摄下来的画面啊
它拍摄出来的画面是不是就是一个二维的了？ 是一个二维的，然后展示在的一个页面上去，的页面就是一个二维的？ 所以它是把三维空间内的图形去转化成二维显示出来，可以吧？ 那WebGL的一个绘图原理其实跟的相机很像，很像。
那这一部分，需要了解，可以吧？ 需要了解这个观察坐标，其实就是当前这个。 ，观察者也就是相机，相机所在的位置为原点，然后，相机往前，往相机的前面去，就是看这个镜头，镜头往前，也就是在这个位置？ 在后面这个位置，然后你看的镜头里面的内容，那往前它是x轴，不是往前是这个呃z轴，往前是z轴，往上是往上是y轴。
上面这个y是正的？
## 然后再往右，往右，往右侧是x轴，把它映射一下，映射一下它的一个坐标系就是这样的
这是x轴，然后这是y轴。
## 接下来的z轴是指向里的，可以吧？
这是z轴。 那的眼，的这个眼睛，就是在这儿往里面看的，可以吧？ 这是这个方向，这是这个观察者坐标。 那这个观察坐标系它是不定的，它是会根据你的视图的一个视角的一个位置，或者说你的相机的一个位置？
或者说相机的位置，它会不断的变化，能理解吧？ 根据相机的位置进行相应的一个变化。 那不相相机所在不同的位置，看到的这个图形也是不一样的。 那它的一个坐标它也是不同的？
那这个坐标怎么去找？ 还是通过一些视图的变化。 还是通过坐标系的一些转换，可以吧？ 那具体怎么转换？
后续在真正实操的时候，再来详细的来说，可以吧？ 详细来说。
## 然后，对于观察者坐标系而言，刚才是不是提提到了一个这个可视范围的问题？
那这个可视范围，这个观察者所所映射出来的这个可视范围，有两种情况。 ，有两种情况，也就是说在观察一个图形，在观察一个立三维图形的时候，展现在眼前的，展现在眼前的样式可能有两种情况：一种是理想的状态，一种是真正在现实生活中的一个状态。 那理想的状态它是什么样子？ 我现在这里就简单提一下，后面还下一堂课再具体来说这个问题，可以吧？
那都知道，最后看到的都是二维的？ 二维平面内的一个图形。 那这个，有两种，有两种看到的图形的样式。 一种是通过正射投影，在这里写一下，在这里； 一种是通过正视、正射、正射投影，正射投影、正射投影产生的一个图形。
正射投影，然后第二种是这个透视投影，透视投影产生的图形。 那这两个有什么区别？ 第一个正射投影，它就是一个理想的一个状态。 那理想的状态是什么？
有很多的平行光去打在一个物体身一一个物体身上，例如这个矩形，可以吧？ 这个矩形，不对，这个立方体，这个立方体。 有很多的，这个平行光去打在立方体身上。 那打完打在这个立方体身上，它会映射到一个板上面，它的一个映射？
会有一个映射，会有对于这个立方体，它有一个映射。 那这个映射在那个面上的一个映射展示出来的是不是应该就是？ 它本身的这个形状？ 它是一个正方形还是圆形？
它投影出来的，它就是相相应的一个形状？ 那例如，然后在侧边，例如，在侧面去照射这个图形，以这个方向，在这个方向去观察这个图形，这个方向观察图形，那看到的是不是应该是一个长方？ 行？ 打完了这个光之后，映射出来的应该是一个长方形。
而真正生活当中，真正生活当中是不是应该是离近的地方，的图形应该大一点； 离的远的地方，图形会小一点？ 那，这就是这个正射投影和透视投影的一个区别。 正射投影它展示给的形状，展现。 展现的形状是不变的，还是物体本身的一个形状？
而透视投影会根据会根据距离，也就是相机的一个距离？ 相机的距离改变这个物体的局。 局部大小？ 局部大小，这里我为什么会说局部大小？
你看我近的地方，还是我一个物体，我可能这个物体是一个茶壶，可以吧？ 那它离我近的这个壶嘴，例如壶嘴对着我，可以吧？ 例如壶嘴对着我，那这个壶嘴离我近的话，我是不是看到它的壶嘴就会大一点？ ，那这个壶把？
壶的把手，离我远的话，我看的是不是就比较小一点？ 那这是日常生活中的一个情景？ 那也管它叫这个透视投影产生的一个图像，产生的一个图像。 而正射投影，它不管你的相机距离物体的大，距离物体啊远还是近，它展示的形状是不变的，可以吧？
它展示的形状不变，它不会，它不会去，它不会有一一种近大远小的感觉，能理解吧？ 它不会有近大远小的感觉。 那这两个投影，究竟如何来实现？ 下一堂课来说，好吧？
那只需要在这里知道，在观察者坐标系的时候，它有这么两个概念，一个是正射投影，一个是透射透透视投影，它会影响啊展现的图形的一个形状，可以吧？ OK，那这是一个观察者坐标系，观察坐标系。 那在三D图形，在三D图形当中，在绘制一个三D图图形。 当中，现在已经把外界的所有的坐标系已经说完了？
除了这个 Web GL 里面，除了 Web GL 系统里面的坐标系，现在已经都已经说完了？ ，一个模型坐标，模型坐标就是这个物体的一个坐标？ 物体本身自身的一个坐标，用来确定一个物体的形状的？ 这样的一个坐标系，然后还有世界坐标系，就是页面的一个大体的一个坐标？
页面大体的一个坐标。
## 然后还有观察者坐标，观察者坐标，也就是说这个要观察的一个位置的一个坐标？
就像相机的一个坐标系，可以吧？ 那，最终，现在是不是已经把这些外外一些准备的一些坐标，都已经说完了？ 一些准备绘制的，准备映射到页面上去的，这一个坐标系都已经说完了。
## 接下来来说一下真正绘制的时候
真正映映射到页面当中的时候，它的一个坐标系。 真正映射到坐，真正映射到页面上去之后，还有个裁剪坐标系。 那这个裁剪坐标系说的是什么？ 刚才，在观察者坐标观察坐标系当中，我是不是说提到了一个可视范围的一个问题？
那观察一个物体，它是有一个可视范围的？ 观察者啊眼睛，你是可以。 是有一个可视区域的？ ，超出了这个区域就看不见了？
那这个区域，在正射投影里面，这个区域它就是一个立方体的一个形状，这个区域可视区为立方体，它就是立方体的一个区域。
## 然后透视投影，它展示的这个区域，就是类似于一个呃这种圆呃一种台体
那这个台体是什么意思？ 可以简单画一下这个图。 我简单画一下图，它可能就是这个样子。 ，我在这画吧。
前面你看到的这个面可能是小一点，然后后面大一点，然后每一个线啊都连一连。 我把这个连线，看到图形应该就是这样的。 ，我，嘿。 把这个颜色都改一改。
OK，然后再来把这些都连上然后再来一个。 它会映射到这样的一个，这样的一个图形当中去，看到了吗？ 近大远小的一个原则，可以吧？ ，近大远小，我这写反了？
画反了，应该是这面比较大，这面比较大，后面比较小。 你可以简单的感感觉一下，就感觉一下它的一个这个。 透视投影，它绘制它的一个可视区？ 那它可视区它是有个夹角的？
发现近大远小的话，它肯定会有一个夹角？ 就是上下能看到的一个距离。 我这块有一个图，可以看一下。 在绘制三D图形的时候，是不是有一个图？
这块有一个可视范围，看到了吗？ 观察者，然后你可以发现，观察者在不同的一个位置或者是这个角度不同的话，它看到的物体形状也是不一样的？ 那这个就相对于这个透视投影而说的。 能理解吧？
相对于透视投影而言的，那也是一样的，在这个范围当中的物体可以看到，那在这个范围之外的物体是看不到的。 那这样的话，一个物体放在这个可视范围当中去之后，放到这个观察者坐标系当中之后，可能有一部分的啊顶点它没在我这个可视范围当中？ 那它如果没有在的话，它没有在这个可视范围当中的话，就会给它裁剪。 可以吧？
也就是通过这个观察者坐标系，可以把的物体啊的一些坐标进行一些裁剪。 如果它没在可视范围的话，就给它裁剪掉。 那裁剪掉之后的这个坐标，又管它剩下的这些坐标，又管它叫做裁剪坐标，可以吧？ 又管它叫做裁剪坐标。
那这个裁剪坐标，这个裁剪坐标要求什么？ ，这个裁剪坐标它的一个这个。 ，坐标系也就是这个样子的。 看，简单看一下，就是之前所说的WebGL默认的一个坐标系，它的一个方向就是水平向右，然后竖直向上，然后垂直页面相离，这是Z轴，可以吗？
这是裁剪坐标，裁剪坐标。
## 然后这个呃，到目前为止是不是说到了一个透视？
说到了一个透视，那可能就是那个观察。 观察的可视范围，可能是一到一千？ 一到一千这么距离。 那这个距离这个单位，一到一千这个单位到底是什么？
这个可以认为是像素，也可以认为是米、毫米，都可以，可以吧？ 它只是一个单位长度，它并没有任何的一个单位的，它并没有任何的一个单位然后再再接着往下来说，就是获取到这个裁剪坐标，可以发现，如果我的可视范围。 是一到一千这个之间的话，就是眼睛可以看到一米到一千米之之内的东西。 那超出这一部分的话，我就看不到？
那这样的话，裁剪完了之后，就是超出了超出只要超出这个可视范围的，都会给它裁剪没？ 裁剪掉。 那，剩下的是不是它的单位？ 剩下的这个。
顶点，剩下的顶点信息，它的数据，它的每一个顶点的一个坐标，是不是可能在我这个一到一千之间？ 一到一千之间，并且它的数值方向可能就是的这个可视区域的一个夹角这个空间内？ 那这样的话，它还不是映射到 Web GL 页面当中的一个坐标。 之前说 Web GL 页面当中它的一个坐标系是什么样子的？
它的。 它的这个坐标系是不是应该是在这里画一下？ 应该是这是一个画布？ 这里是一个画布，它的坐标系是从左往右，它是x轴。
但是，它的原点在哪儿？ 是不是在这个？ ，我把它往画长一点。 它的坐坐标原点是不是在这个 covers 的中间？
应该在这里？ 在这里，并且它的一个单位长度是多少？ 它的长度是不是？ 左边这个顶点应该是负一，右边这是一？
## 然后上边是负，上面是一，下面是负一？
那接下来，现在有了裁剪坐标之后，接下来就要把它转化成转化成哦WebGL所能识别的一个坐标，就是哦复制到这个，复制到的。 着色器当中的一个坐标系坐标，那这个坐标又管它叫 NDC 坐标系，可以吧？ 又管它叫 NDC 坐标系。
## 然后这个坐标系，它这轴也是一样的，是直垂直于啊的页面向里的，可以吧？
它是这个样子的，我就这样写吧，这样画了。 那这个 NDC 坐标，那就要求所有的顶点应该都在负一到一之间？ 那这个怎么样把这个裁剪坐标转化成 N？ NDC坐标？
还记得在传递WebGL的一个坐标值的时候，坐标顶点的时候，它有四个分量吗？ 是否还记得？ 每一个坐标点它都可以传四个分量？ 那前三个分量它是x、y、z轴的一个分量，那最后一个分量是什么？
## 最后一个分量我之前也提到过，它是w
那它代表的就是一个透视的一个坐，透视的一个。 分量透视分量，那这个透视分量有什么用？ 只需要把水平方向，就是x坐标、y坐标、z坐标去除以这个透视分量，它会转化成，它会把所有的坐标顶点都转化成负负的w，这个负的w到w之间。 那这样的话，我只需要把w和负w哦定位在负一到一之间，是不是就可以？
那这样的话，每一个分量去除以这个透视分量的话，它会，它的值是不是就是在这个负一到一之间了？ ，这么说我不知道能不能理解？ 这块儿这块儿可能会有一点点难理解，这块儿可能会有一点点难理解。 那这块儿，可以直接就这么理解，理解怎怎么理解？
你就理解要把裁剪坐标系。 裁剪之后的坐标系去转化成NDC坐标系，NDC坐标系它的啊长度是负一到一之间的。 怎么样把看到的这个物体转化成负一到一之间的？ 只需要去除以一个透视分量就可以了。
因为一般来说，这个透视分量，它都应该是这个透视分量，都应该是大于你这个每一个顶点的。 那即使它要不大于的话，它除完这个透视分量，它大于一了，也会给它裁剪掉的。 可以吧？ 也会给它裁剪掉的。
这里了解一下这么几个坐标系？ 那现在也知道了NDC坐标，它就是最终渲染到页面上的一个坐标？ 那其实除了这个NDC坐标，它是Web GL里面坐标系统之外，其实应该还有一个坐标，是这个呃GPU它自动给你转换的。 因为在着色器里面去传入的坐标，是不是应该是这个NDC坐标？
传入的坐标应该是NDC，就是给这个GL杠position赋值的这个。 composition p p o s i t i o n啊 position啊给它赋值的赋的这个坐标应该是这个 NDC 坐标系内的这个坐标，可以吗？ N NDC 坐标系内的这个坐标，坐标点。
## 然后除了这个之外，是不是最终要映射到页面上去？
那映射到页面上去的话，这个坐标，又管。 映射到坐页面当中去的那个坐标叫屏幕坐标。 那这个 NDC 坐标再去转化成屏幕坐标的话，它就是这个 GPU 所做的工作了，就不是这个就不是在程序里面去写的了，可以吧？ 就不是在程序里面写的了。
那到目前为止，我已经把 Web GL 里面所有的坐标系都说了一遍，那具体。 每一个具体每一个怎么来用？ 怎么来用？ 我再来，再来补充一点，可以吗？
再来补充一点。 那首先，在写一个图形的时候，绘制一个图形的时候，最好，把模型坐标和这个世界坐标系，模型坐标系和世界坐标系，让它俩重合，可以吧？ 这样的话会减少很多的计算量，这样的话会减少很多的计算量。 所以这里可以把的模型坐标和世界坐标系让它俩进行一个重合。
可以吧？
## 然后再接下来就是一个观察者坐标系，那这个就没办法重合了啊
这个因为这个观察者坐标的话，在不同的视角，看到的图形是不一样的。 那观察者坐标系就是这个视图坐标系，通过观察者的一个位置，就可以判断出它的一个坐标系，能理解吧？ 判断出它的一个坐标。
## 然后通过这个矩阵，矩阵的一个呃乘法，矩阵的一个乘法，就可以啊
把的世世界坐标系里面的这个，把这个图形在世界坐标系里面的顶点转化成在观察者坐标系啊观察坐标系里面的这个对应的一个坐标，可以吧？ 对应的一个顶点坐标，都可以转换。
## 然后再其次就是这个裁剪坐标，裁剪坐标也是一样的，裁剪坐标也是通过观设置观察坐标系之后，设置这个呃不能说设置观察坐标系，应该是设置这个可视范围之后，就可以确定了
它就会自动给你啊裁剪掉了。 那剩下的它就是它的裁，就是这个图形的一个裁剪坐标。 那裁剪坐标，再通过透视这个透视除法？ 那这个透视除法也不需要自己来做，也不需要去程序来写，也是在GPU当中它会自动的啊给你来执行的，可以吧？
它也是会在GPU当中自动的给你执行的，所以这里也不需要去。 ，也不需要，也不需要去手动的去写，可以吧？ 手动去写，OK。
## 然后最后这块，裁剪坐标到NDC坐标这个过程，刚才也说了，这个过程其实就是除以一个透视的一个呃分量？
除以一个透视分量。 那这样，这个除以透视分量这个过程，又管它叫透视除法的一个过程。
## 然后这个过程也是不需要来写，那这个过程是GPU来做的，可以吧？
这个过程是GPU做的。 那刚才所说的这个观察坐标系，它转化成裁剪坐标系的话，这个过程啊是CPU来做的，可以吧？ 这个过程是CPU来做的。 简单了解一下，好吧？
简单了解一下。
## 然后最后这个呃呃NDC叫NDC坐标
再去转化成屏幕坐标的话，它也是DPU来做的，也不需要去手动的去做任何的事情，可以吧？ 只需要啊把上面的这些啊上面的这些坐标啊，像这个观察坐标和世界坐标这块的转换是需要来做的。 就是世界坐标怎么转化成这个观察坐标？ 就需要通过这个视图变换了，可以吧？
就需要通过视图变换了。
## 然后观察坐标到这个裁剪坐标，需要通过啊投影变换啊投影变换
那我刚才所说的这些变换都是通过矩阵来做的。 那矩阵是怎么来实现的？ 矩阵只需要来运用矩阵的一个乘法，来实现这样的一个过程就可以了，比较简单。 那可能有一些他对于矩阵不是很了解，那没关系，后面还有一堂课专门去简单啊专门去讲一下Web GL当中需要用到的一些矩阵的计算方式。
可以吧？ 那本堂课主要就是来了解一下WebGL当中所有的坐标系统。 那现在不知道对于WebGL当中的所有的坐标系统是否都有了解了？ 是否都有了解了？
那，后面在绘制三D图形的时候，再来详细的去应用这个坐标，这个WebGL的一个坐标系统，可以吧？ 那好，那本堂课，就到这儿，下一堂。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-webgl-master/frontend-webgl-master/level-1/lesson2/complex.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        #oCanvas {
            border: 1px solid #000;
        }
    
    </style>
</head>

<body>
    <canvas id="oCanvas" width="500" height="400"></canvas>
    <script type="notjs" id="vertex">
         /*
          顶点着色器 
         */
        attribute vec4 a_position;
        uniform mat4 u_matrix;
        uniform mat4 u_canvas;
        void main() {
            gl_Position =  u_canvas * u_matrix *  a_position;
        }
    </script>
    <script type="notjs" id="fragment">
        /*
            片元着色器 ： 绘制颜色或者纹理的 —— 水彩的作用
        */
        precision mediump float;

        void main() {
            gl_FragColor = vec4(0, 0, 0, 1);
        }

    </script>
    <script>
        var canvas = document.getElementById('oCanvas');
        var gl = canvas.getContext('webgl');
        if (!gl) {
            console.log('浏览器不兼容webgl');
        }

        var vertex = document.getElementById('vertex').innerText;
        var fragment = document.getElementById('fragment').innerText;

        // 顶点着色器 gl.VERTEX_SHADER   片元着色器 gl.FRAGMENT_SHADER;
        function createShader(gl, type, source) {
            var shader = gl.createShader(type);
            //  添加数据源
            gl.shaderSource(shader, source);
            gl.compileShader(shader);

            var success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
            if (success) {
                return shader;
            }
            console.log(gl.getShaderInfoLog(shader));
        }

        var vertexShader = createShader(gl, gl.VERTEX_SHADER, vertex);
        var fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragment);

        function createProgram(gl, vertexShader, fragmentShader) {
            var program = gl.createProgram();
            gl.attachShader(program, vertexShader);
            gl.attachShader(program, fragmentShader);
            gl.linkProgram(program);
            var success = gl.getProgramParameter(program, gl.LINK_STATUS);
            if (success) {
                return program;
            }
            console.log(gl.getProgramInfoLog(program));
        }
        var program = createProgram(gl, vertexShader, fragmentShader);
        gl.useProgram(program);

        gl.clearColor(0, 0, 0, 0.5);
        gl.clear(gl.COLOR_BUFFER_BIT);
        // 获取a_position 存储位置
        var a_position = gl.getAttribLocation(program, 'a_position');
        var u_matrix = gl.getUniformLocation(program, 'u_matrix');
        var u_canvas = gl.getUniformLocation(program, 'u_canvas');
        var rotateDeg = 0;

        var matrixChange = {
            position: function (width, height) {
                return [
                    2 / width, 0, 0, 0,
                    0, -2 / height, 0, 0,
                    0, 0, 1, 0,
                    -1, 1, 0, 1,
                ]
            },
            translate: function (tx, ty, tz) {
                return [1, 0, 0, 0,
                    0, 1, 0, 0,
                    0, 0, 1, 0,
                    tx, ty, tz, 1];
            },
            rotate: function (rotateDeg) {
                var sinb = Math.sin(rotateDeg * Math.PI / 180).toFixed(2);
                var cosb = Math.cos(rotateDeg * Math.PI / 180).toFixed(2);
                return [
                    cosb, sinb, 0, 0,
                    -sinb, cosb, 0, 0,
                    0, 0, 1, 0,
                    0, 0, 0, 1
                ];
            },
            scale: function (Sx, Sy, Sz) {
                return [
                    Sx, 0, 0, 0,
                    0, Sy, 0, 0,
                    0, 0, Sz, 0,
                    0, 0, 0, 1
                ]
            },



            matrixMultiply: function (a, b) {
                var a00 = a[0 * 4 + 0];
                var a01 = a[0 * 4 + 1];
                var a02 = a[0 * 4 + 2];
                var a03 = a[0 * 4 + 3];
                var a10 = a[1 * 4 + 0];
                var a11 = a[1 * 4 + 1];
                var a12 = a[1 * 4 + 2];
                var a13 = a[1 * 4 + 3];
                var a20 = a[2 * 4 + 0];
                var a21 = a[2 * 4 + 1];
                var a22 = a[2 * 4 + 2];
                var a23 = a[2 * 4 + 3];
                var a30 = a[3 * 4 + 0];
                var a31 = a[3 * 4 + 1];
                var a32 = a[3 * 4 + 2];
                var a33 = a[3 * 4 + 3];
                var b00 = b[0 * 4 + 0];
                var b01 = b[0 * 4 + 1];
                var b02 = b[0 * 4 + 2];
                var b03 = b[0 * 4 + 3];
                var b10 = b[1 * 4 + 0];
                var b11 = b[1 * 4 + 1];
                var b12 = b[1 * 4 + 2];
                var b13 = b[1 * 4 + 3];
                var b20 = b[2 * 4 + 0];
                var b21 = b[2 * 4 + 1];
                var b22 = b[2 * 4 + 2];
                var b23 = b[2 * 4 + 3];
                var b30 = b[3 * 4 + 0];
                var b31 = b[3 * 4 + 1];
                var b32 = b[3 * 4 + 2];
                var b33 = b[3 * 4 + 3];
                return [
                    a00 * b00 + a01 * b10 + a02 * b21 + a03 * b30,
                    a00 * b01 + a01 * b11 + a02 * b21 + a03 * b31,
                    a00 * b02 + a01 * b12 + a02 * b22 + a03 * b32,
                    a00 * b03 + a01 * b13 + a02 * b23 + a03 * b33,

                    a10 * b00 + a11 * b10 + a12 * b21 + a13 * b30,
                    a10 * b01 + a11 * b11 + a12 * b21 + a13 * b31,
                    a10 * b02 + a11 * b12 + a12 * b22 + a13 * b32,
                    a10 * b03 + a11 * b13 + a12 * b23 + a13 * b33,

                    a20 * b00 + a21 * b10 + a22 * b21 + a23 * b30,
                    a20 * b01 + a21 * b11 + a22 * b21 + a23 * b31,
                    a20 * b02 + a21 * b12 + a22 * b22 + a23 * b32,
                    a20 * b03 + a21 * b13 + a22 * b23 + a23 * b33,
                    
                    a30 * b00 + a31 * b10 + a32 * b21 + a33 * b30,
                    a30 * b01 + a31 * b11 + a32 * b21 + a33 * b31,
                    a30 * b02 + a31 * b12 + a32 * b22 + a33 * b32,
                    a30 * b03 + a31 * b13 + a32 * b23 + a33 * b33
                ];

            }
        }
        
        var deg = 0;
        function rotate() {
            deg += 1;
            draw(deg);
            requestAnimationFrame(rotate)
        }
        draw(deg);
        function draw(deg) {
            var Tx = 100.0, Ty = 0, Tz = 0;
            var Sx = 1, Sy = 0.5, Sz = 0;
            var rotateMatrix = matrixChange.rotate(deg);
            var translateMatrix = matrixChange.translate(Tx, Ty, Tz);
            var scaleMatrix = matrixChange.scale(Sx, Sy, Sz);
            var matrix = matrixChange.matrixMultiply(rotateMatrix, translateMatrix);
            matrix = matrixChange.matrixMultiply(scaleMatrix, matrix)
            gl.uniformMatrix4fv(u_canvas, false, new Float32Array(matrixChange.position(canvas.width, canvas.height)));
            gl.uniformMatrix4fv(u_matrix, false, new Float32Array(matrix));
            var positionBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
                50.0, 50.0, 0.0,
                100, 100, 0.0,
                50.0, 100, 0.0,
                50.0, 50.0, 0.0,
                100, 50.0, 0.0,
                100, 100, 0.0,
            ]), gl.STATIC_DRAW);

            gl.vertexAttribPointer(a_position, 3, gl.FLOAT, true, 0, 0);
            gl.enableVertexAttribArray(a_position);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
        }


    </script>
</body>

</html>
```

**`frontend-webgl-master/frontend-webgl-master/lesson4-图形变换/图形变换/complex.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        #oCanvas {
            border: 1px solid #000;
        }
    
    </style>
</head>

<body>
    <canvas id="oCanvas" width="500" height="400"></canvas>
    <script type="notjs" id="vertex">
         /*
          顶点着色器 
         */
        attribute vec4 a_position;
        uniform mat4 u_matrix;
        uniform mat4 u_canvas;
        void main() {
            gl_Position =  u_canvas * u_matrix *  a_position;
        }
    </script>
    <script type="notjs" id="fragment">
        /*
            片元着色器 ： 绘制颜色或者纹理的 —— 水彩的作用
        */
        precision mediump float;

        void main() {
            gl_FragColor = vec4(0, 0, 0, 1);
        }

    </script>
    <script>
        var canvas = document.getElementById('oCanvas');
        var gl = canvas.getContext('webgl');
        if (!gl) {
            console.log('浏览器不兼容webgl');
        }

        var vertex = document.getElementById('vertex').innerText;
        var fragment = document.getElementById('fragment').innerText;

        // 顶点着色器 gl.VERTEX_SHADER   片元着色器 gl.FRAGMENT_SHADER;
        function createShader(gl, type, source) {
            var shader = gl.createShader(type);
            //  添加数据源
            gl.shaderSource(shader, source);
            gl.compileShader(shader);

            var success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
            if (success) {
                return shader;
            }
            console.log(gl.getShaderInfoLog(shader));
        }

        var vertexShader = createShader(gl, gl.VERTEX_SHADER, vertex);
        var fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragment);

        function createProgram(gl, vertexShader, fragmentShader) {
            var program = gl.createProgram();
            gl.attachShader(program, vertexShader);
            gl.attachShader(program, fragmentShader);
            gl.linkProgram(program);
            var success = gl.getProgramParameter(program, gl.LINK_STATUS);
            if (success) {
                return program;
            }
            console.log(gl.getProgramInfoLog(program));
        }
        var program = createProgram(gl, vertexShader, fragmentShader);
        gl.useProgram(program);

        gl.clearColor(0, 0, 0, 0.5);
        gl.clear(gl.COLOR_BUFFER_BIT);
        // 获取a_position 存储位置
        var a_position = gl.getAttribLocation(program, 'a_position');
        var u_matrix = gl.getUniformLocation(program, 'u_matrix');
        var u_canvas = gl.getUniformLocation(program, 'u_canvas');
        var rotateDeg = 0;

        var matrixChange = {
            position: function (width, height) {
                return [
                    2 / width, 0, 0, 0,
                    0, -2 / height, 0, 0,
                    0, 0, 1, 0,
                    -1, 1, 0, 1,
                ]
            },
            translate: function (tx, ty, tz) {
                return [1, 0, 0, 0,
                    0, 1, 0, 0,
                    0, 0, 1, 0,
                    tx, ty, tz, 1];
            },
            rotate: function (rotateDeg) {
                var sinb = Math.sin(rotateDeg * Math.PI / 180).toFixed(2);
                var cosb = Math.cos(rotateDeg * Math.PI / 180).toFixed(2);
                return [
                    cosb, sinb, 0, 0,
                    -sinb, cosb, 0, 0,
                    0, 0, 1, 0,
                    0, 0, 0, 1
                ];
            },
            scale: function (Sx, Sy, Sz) {
                return [
                    Sx, 0, 0, 0,
                    0, Sy, 0, 0,
                    0, 0, Sz, 0,
                    0, 0, 0, 1
                ]
            },



            matrixMultiply: function (a, b) {
                var a00 = a[0 * 4 + 0];
                var a01 = a[0 * 4 + 1];
                var a02 = a[0 * 4 + 2];
                var a03 = a[0 * 4 + 3];
                var a10 = a[1 * 4 + 0];
                var a11 = a[1 * 4 + 1];
                var a12 = a[1 * 4 + 2];
                var a13 = a[1 * 4 + 3];
                var a20 = a[2 * 4 + 0];
                var a21 = a[2 * 4 + 1];
                var a22 = a[2 * 4 + 2];
                var a23 = a[2 * 4 + 3];
                var a30 = a[3 * 4 + 0];
                var a31 = a[3 * 4 + 1];
                var a32 = a[3 * 4 + 2];
                var a33 = a[3 * 4 + 3];
                var b00 = b[0 * 4 + 0];
                var b01 = b[0 * 4 + 1];
                var b02 = b[0 * 4 + 2];
                var b03 = b[0 * 4 + 3];
                var b10 = b[1 * 4 + 0];
                var b11 = b[1 * 4 + 1];
                var b12 = b[1 * 4 + 2];
                var b13 = b[1 * 4 + 3];
                var b20 = b[2 * 4 + 0];
                var b21 = b[2 * 4 + 1];
                var b22 = b[2 * 4 + 2];
                var b23 = b[2 * 4 + 3];
                var b30 = b[3 * 4 + 0];
                var b31 = b[3 * 4 + 1];
                var b32 = b[3 * 4 + 2];
                var b33 = b[3 * 4 + 3];
                return [
                    a00 * b00 + a01 * b10 + a02 * b21 + a03 * b30,
                    a00 * b01 + a01 * b11 + a02 * b21 + a03 * b31,
                    a00 * b02 + a01 * b12 + a02 * b22 + a03 * b32,
                    a00 * b03 + a01 * b13 + a02 * b23 + a03 * b33,

                    a10 * b00 + a11 * b10 + a12 * b21 + a13 * b30,
                    a10 * b01 + a11 * b11 + a12 * b21 + a13 * b31,
                    a10 * b02 + a11 * b12 + a12 * b22 + a13 * b32,
                    a10 * b03 + a11 * b13 + a12 * b23 + a13 * b33,

                    a20 * b00 + a21 * b10 + a22 * b21 + a23 * b30,
                    a20 * b01 + a21 * b11 + a22 * b21 + a23 * b31,
                    a20 * b02 + a21 * b12 + a22 * b22 + a23 * b32,
                    a20 * b03 + a21 * b13 + a22 * b23 + a23 * b33,
                    
                    a30 * b00 + a31 * b10 + a32 * b21 + a33 * b30,
                    a30 * b01 + a31 * b11 + a32 * b21 + a33 * b31,
                    a30 * b02 + a31 * b12 + a32 * b22 + a33 * b32,
                    a30 * b03 + a31 * b13 + a32 * b23 + a33 * b33
                ];

            }
        }
        
        var deg = 0;
        function rotate() {
            deg += 1;
            draw(deg);
            requestAnimationFrame(rotate)
        }
        draw(deg);
        function draw(deg) {
            var Tx = 100.0, Ty = 0, Tz = 0;
            var Sx = 1, Sy = 0.5, Sz = 0;
            var rotateMatrix = matrixChange.rotate(deg);
            var translateMatrix = matrixChange.translate(Tx, Ty, Tz);
            var scaleMatrix = matrixChange.scale(Sx, Sy, Sz);
            var matrix = matrixChange.matrixMultiply(rotateMatrix, translateMatrix);
            matrix = matrixChange.matrixMultiply(scaleMatrix, matrix)
            gl.uniformMatrix4fv(u_canvas, false, new Float32Array(matrixChange.position(canvas.width, canvas.height)));
            gl.uniformMatrix4fv(u_matrix, false, new Float32Array(matrix));
            var positionBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
                50.0, 50.0, 0.0,
                100, 100, 0.0,
                50.0, 100, 0.0,
                50.0, 50.0, 0.0,
                100, 50.0, 0.0,
                100, 100, 0.0,
            ]), gl.STATIC_DRAW);

            gl.vertexAttribPointer(a_position, 3, gl.FLOAT, true, 0, 0);
            gl.enableVertexAttribArray(a_position);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
        }


    </script>
</body>

</html>
```

**`frontend-webgl-master/frontend-webgl-master/prev/lesson3/triangle-color.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        #oCanvas {
            border: 1px solid #000;
        }
    
    </style>
</head>
<body>
    <canvas id="oCanvas" width="500" height="400"></canvas>
    <script type="notjs" id="vertex">
         /*
          顶点着色器 
         */
        attribute vec4 a_position;
        attribute vec4 a_color;
        varying vec4 v_Color;
        void main() {
            gl_Position = a_position;
            v_Color = a_color;
        }
    </script>
    <script type="notjs" id="fragment">
        /*
            片元着色器 ： 绘制颜色或者纹理的 —— 水彩的作用
        */
        precision mediump float;
        varying vec4 v_Color;

        void main() {
            gl_FragColor = v_Color;
        }

    </script>
    <script>
        var canvas = document.getElementById('oCanvas');
        var gl = canvas.getContext('webgl');
        if (!gl) {
            console.log('浏览器不兼容webgl');
        }

        var vertex = document.getElementById('vertex').innerText;
        var fragment = document.getElementById('fragment').innerText;

        // 顶点着色器 gl.VERTEX_SHADER   片元着色器 gl.FRAGMENT_SHADER;
        function createShader(gl, type, source) {
            var shader = gl.createShader(type);
            //  添加数据源
            gl.shaderSource(shader, source); 
            gl.compileShader(shader);

            var success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
            if (success) {
                return shader;
            }
            console.log(gl.getShaderInfoLog(shader));
        }

        var vertexShader = createShader(gl, gl.VERTEX_SHADER, vertex);
        var fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragment);

        function createProgram(gl, vertexShader, fragmentShader) {
            var program = gl.createProgram();
            gl.attachShader(program, vertexShader);
            gl.attachShader(program, fragmentShader);
            gl.linkProgram(program);
            var success = gl.getProgramParameter(program, gl.LINK_STATUS);
            if (success) {
                return program;
            }
            console.log(gl.getProgramInfoLog(program));
        }
        var program = createProgram(gl, vertexShader, fragmentShader);
        gl.useProgram(program);

        // gl.clearColor(0, 0, 0, 0.5);
        gl.clear(gl.COLOR_BUFFER_BIT);
        // 获取a_position 存储位置
        var a_position = gl.getAttribLocation(program, 'a_position');

        var a_color = gl.getAttribLocation(program, 'a_color');
        var positionBuffer = gl.createBuffer();
        var deg = 0.0;
       
       rotate();
       function rotate() {
           deg += 1;
           var deg1 = deg * Math.PI / 180.0;
           draw(deg1);
        //    requestAnimationFrame(rotate);
       }
       function draw (deg) {

        var positionArray = new Float32Array([
           0, 0.5, 1.0, 0, 0,
           -0.5, -0.5, 0, 1.0, 0,
           0.5, -0.5,  0, 0, 1.0
        ]);
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        // gl.uniform4f(u_transform, 0.0, 0.0, 0.0, 1.0);
        // console.log( positionArray.BYTES_PER_ELEMENT);
        var Fsize = positionArray.BYTES_PER_ELEMENT;
        console.log(Fsize)
        gl.bufferData(gl.ARRAY_BUFFER, positionArray, gl.STATIC_DRAW);
        // size: 分量  （即起作用的量）  stride：每个点所有数据量 包含分量信息和额外点的信息
        // 如果缓冲区中只存在一种数据  如顶点坐标  stride 默认值为 0  即无意义  默认就是每位字节长度 * 点的分量数 
        // offset 分量从第几个开始计算 
        gl.vertexAttribPointer(a_position, 2, gl.FLOAT, false, Fsize * 5, 0);
        gl.enableVertexAttribArray(a_position);
        gl.vertexAttribPointer(a_color, 3, gl.FLOAT, false, Fsize * 5, Fsize * 2);
        gl.enableVertexAttribArray(a_color);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
       }

    </script>
</body>
</html>
```

**`frontend-webgl-master/frontend-webgl-master/prev/lesson3/texture.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        canvas {
            border: 1px solid #000;
        }
    </style>
</head>

<body>
    <canvas id="oCanvas" width="1000" height="1000"></canvas>
    <script type="notjs" id="vertex">
        /*
            顶点着色器 
        */
        attribute vec4 a_position;
        attribute vec2 a_TexCoord;
        varying vec2 v_TexCoord;
        void main() {
            gl_Position = a_position;
            v_TexCoord = a_TexCoord;

        }
    </script>
    <script type="notjs" id="fragment">
        /*
            片元着色器 ： 绘制颜色或者纹理的 —— 水彩的作用
        */
        precision mediump float;
        varying vec2 v_TexCoord;
        uniform sampler2D u_Sampler;
        void main() {
            gl_FragColor = texture2D(u_Sampler, v_TexCoord);
        }

    </script>
    <script>
        var canvas = document.getElementById('oCanvas');
        var gl = canvas.getContext('webgl');
        if (!gl) {
            console.log('浏览器不兼容webgl');
        }

        var vertex = document.getElementById('vertex').innerText;
        var fragment = document.getElementById('fragment').innerText;

        // 顶点着色器 gl.VERTEX_SHADER   片元着色器 gl.FRAGMENT_SHADER;
        function createShader(gl, type, source) {
            var shader = gl.createShader(type);
            //  添加数据源
            gl.shaderSource(shader, source);
            gl.compileShader(shader);

            var success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
            if (success) {
                return shader;
            }
            console.log(gl.getShaderInfoLog(shader));
        }

        var vertexShader = createShader(gl, gl.VERTEX_SHADER, vertex);
        var fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragment);

        function createProgram(gl, vertexShader, fragmentShader) {
            var program = gl.createProgram();
            gl.attachShader(program, vertexShader);
            gl.attachShader(program, fragmentShader);
            gl.linkProgram(program);
            var success = gl.getProgramParameter(program, gl.LINK_STATUS);
            if (success) {
                return program;
            }
            console.log(gl.getProgramInfoLog(program));
        }
        var program = createProgram(gl, vertexShader, fragmentShader);
        gl.useProgram(program);

        var a_TexCoord = gl.getAttribLocation(program, 'a_TexCoord');
        var a_position = gl.getAttribLocation(program, 'a_position');
        // 设置纹理坐标

        var verticesTexCoords = new Float32Array([
            -0.5, 0.5, 0, 1,
            0.5, 0.5, 1, 1,
            0.5, 0,  1, 0,
            0.5, 0,  1, 0,
            -0.5, 0,  0, 0,
            -0.5, 0.5, 0, 1
        ]);
        var vertexBuffer = gl.createBuffer();
        var FSIZE = verticesTexCoords.BYTES_PER_ELEMENT;
        gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, verticesTexCoords, gl.STATIC_DRAW);
        gl.vertexAttribPointer(a_position, 2, gl.FLOAT, true, FSIZE * 4, 0);
        gl.enableVertexAttribArray(a_position);
        gl.vertexAttribPointer(a_TexCoord, 2, gl.FLOAT, true,  FSIZE * 4, FSIZE * 2);
        gl.enableVertexAttribArray(a_TexCoord);

        // 创建纹理
        var texture = gl.createTexture();
        // 获取到纹理图像存储位置
        var u_Sampler = gl.getUniformLocation(program, "u_Sampler");
        // 新建图像对象
        var img = new Image();
        img.onload = function () {
           loadTexture(gl, 6, texture, u_Sampler, img);
        }
        function loadTexture(gl, n, texture, u_Sampler, img) {
             // 对纹理图像进行y轴反转
             gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
            // 激活纹理单元
            gl.activeTexture(gl.TEXTURE0);
            // 绑定纹理对象
            gl.bindTexture(gl.TEXTURE_2D, texture);
            // gl.generateMipmap(gl.TEXTURE_2D);
            // 配置纹理参数
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            // gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.CLAMP_TO_EDGE);
            // 配置纹理图像
            // gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            // gl.generateMipmap(gl.TEXTURE_2D);
            // 将0号纹理传递给着色器中的取样器变量
            gl.uniform1i(u_Sampler, 0);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
        img.src="./4.jpg";
        

        
        


    </script>
</body>

</html>
```

## 相关资料

- [WebGL编程指南.pdf](../../materials/frontend-webgl-master_frontend-webgl-master_WebGL%E7%BC%96%E7%A8%8B%E6%8C%87%E5%8D%97~80209e05.pdf)
- [webgl入门.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson1-%E6%A6%82%E5%BF%B5%E5%88%9D%E6%8E%A2_webgl%E5%85%A5%E9%97%A8~1c9f79e6.pptx)
- [webgl绘制2d图形.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson2-%E7%BB%98%E5%88%B6%E5%9B%BE%E5%BD%A2_webgl%E7%BB%98%E5%88%B62d%E5%9B%BE%E5%BD%A2~c88d8bce.pptx)
- [webgl-纹理.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson3-%E7%BA%B9%E7%90%86_lesson3-%E7%BA%B9%E7%90%86_webgl-%E7%BA%B9%E7%90%86~4261bbab.pptx)
- [webgl-纹理.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson3-%E7%BA%B9%E7%90%86_webgl-%E7%BA%B9%E7%90%86~1b79809b.pptx)
- [webgl-2d变换.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_webgl-2d%E5%8F%98%E6%8D%A2~6a99f530.pptx)
- [webgl-向量.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_webgl-%E5%90%91%E9%87%8F~bc244d69.pptx)
- [webgl-矩阵.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_webgl-%E7%9F%A9%E9%98%B5~87217e7c.pptx)
- [webgl-2d变换.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_webgl-2d%E5%8F%98%E6%8D%A2~899456f8.pptx)
- [webgl-2d变换.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_webgl-2d%E5%8F%98%E6%8D%A2~ac6d6d55.pptx)
- [webgl-向量.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_webgl-%E5%90%91%E9%87%8F~5146a3e5.pptx)
- [webgl-矩阵.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_webgl-%E7%9F%A9%E9%98%B5~24224796.pptx)
- [webgl-3d.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson5-%E7%AB%8B%E6%96%B9%E4%BD%93_lesson4-%E7%BB%98%E5%88%B6%E7%AB%8B%E6%96%B9%E4%BD%93_webgl-3d~5b713be2.pptx)
- [webgl-3d.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson5-%E7%AB%8B%E6%96%B9%E4%BD%93_webgl-3d~5cd0e966.pptx)
- [webgl-3d.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_3d_webgl-3d~9c4d105a.pptx)
- [webgl绘制2d图形.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_lesson1_webgl%E7%BB%98%E5%88%B62d%E5%9B%BE%E5%BD%A2~c2d966c5.pptx)
- [webgl-2d变换.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_lesson2_webgl-2d%E5%8F%98%E6%8D%A2~209c58c5.pptx)
- [webgl-矩阵.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_lesson2_webgl-%E7%9F%A9%E9%98%B5~30ba0b37.pptx)
- [webgl-纹理.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_lesson3_webgl-%E7%BA%B9%E7%90%86~6cd13c74.pptx)
- [webgl-纹理.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_prev_3d_webgl-%E7%BA%B9%E7%90%86~451dd7ed.pptx)
- [webgl-3d.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_prev_lesson3_webgl-3d~51b91a3f.pptx)
- [webgl-1.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_prev_webgl-1~0a272da5.pptx)
- [webgl-动画.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_webgl-%E5%8A%A8%E7%94%BB~0d32c16e.pptx)
- [webgl-坐标系统.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_webgl-%E5%9D%90%E6%A0%87%E7%B3%BB%E7%BB%9F~d0a1a528.pptx)

---

⬅️ 上一篇：[webGL之平面回顾](10-webGL%E4%B9%8B%E5%B9%B3%E9%9D%A2%E5%9B%9E%E9%A1%BE.md) ｜ 下一篇：[webGL之立方体](12-webGL%E4%B9%8B%E7%AB%8B%E6%96%B9%E4%BD%93.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
