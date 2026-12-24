# WebGL初识
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 19 分钟 ｜ **篇目**：1431 / 2037

**导语**：WebGL 初识。它是 H5 新增的**图形学规范**：让 JS 直接与 GPU 通信绘制 3D。Flash 时代靠插件做 3D 动画，后端早有 OpenGL，大厂联手推出 WebGL 补上前端这块拼图。本篇讲清定义、渲染管线、三种图元、页面构成差异与工作流程。

## 本篇路线

- 定义：WebGL = 规范 + API；JS 控制显卡；还需 **GLSL 着色器语言**
- 能力对比：CSS3 只能画简单图形，WebGL 可画球体/茶壶/整个游戏场景
- 渲染管线：顶点着色器 → 图元装配 → 光栅化 → 片元着色器
- 三种图元：点、线段、三角形——**球体就是无数小三角形拼的**
- 页面构成差异：多一个 canvas + GLSL + WebGL 上下文；GPU 渲染四优点

## 正文

### 一、WebGL 是什么

WebGL 是一个**规范**，浏览器厂商依据它实现了一套 **3D 图形相关 API**（也称为 WebGL API）。它让 **JavaScript 直接与显卡（GPU）通信**做绘制。但光有 JS 不够——调用 GPU 计算还需要一种语言：**OpenGL Shading Language（GLSL，着色器语言）**，负责"着色"（给图形上色/绘制）。所以 WebGL 程序 = **JS 代码 + GLSL 着色器代码** 两种语言构成。

**与 CSS3 的区别**：CSS3 也能做 3D 动画，但只能画简单图形；WebGL 的可绘制范围广得多——逼真的地球月球自转、茶壶、旋转相框、整个游戏场景，都可以。

### 二、渲染管线（图形管线）

WebGL 的工作方式像**流水线**：每个车间只加工上一车间的结果，互不干扰，逐级传递，最终渲染到 2D 屏幕上——类似相机把 3D 场景"拍"到 2D 底片。这套流程业界称为**图形管线/渲染管线**（两个词必须熟悉）。GPU 端主要四步：

| 步骤 | 职责 |
|---|---|
| ① 顶点着色器 | GPU **并行**计算每个顶点的坐标变换，得到 GPU 可识别的坐标 |
| ② 图元装配 | 把顶点**连接成图形**（三角形等） |
| ③ 光栅化 | 把图形**用像素填充**（如三角形的所有像素点） |
| ④ 片元着色器 | 为每个像素**上色**（可理解为像素着色器），最终显示到屏幕 |

着色器分两种：**顶点着色器**（存顶点信息、确定顶点坐标）与**片元着色器**（着色），都属于 GLSL 部分。

### 三、三种图元：一切皆三角形

WebGL **只能直接绘制三种基本图形（图元）**：**点、线段、三角形**。那逼真的球体、茶壶怎么来的？——**用无数小三角形拼出来**：以圆心为公共顶点画一圈三角形，底边越短越逼近圆；茶壶表面同样布满三角形。记住：**复杂 3D 模型的底层都是三角形**。

### 四、WebGL 页面 vs 普通页面

| 组成 | 普通页面 | WebGL 页面 |
|---|---|---|
| 结构 | HTML（渲染引擎渲染） | HTML + **canvas**（WebGL 挂载在 canvas 上——H5 新增标签） |
| 语言 | JS | JS + **GLSL 着色器** |
| 引擎 | HTML 渲染引擎 | 另有 WebGL 上下文/着色器空间 |

**执行流程**：JS 提供数据 → CPU → GPU → 顶点着色器定顶点位置 → 图元装配连成图形 → 光栅化填像素 → 片元着色器上色 → 显示到页面。（流程图中绿色框是开发者可操作的部分，蓝色框是 GPU 自动处理的。）

### 五、四优点与知识地图

WebGL 的优点：① **只需编辑器 + 浏览器**就能开发三维程序（基于 JS/前端）；② 用**通用 Web 技术**发布三维程序；③ 充分利用浏览器能力；④ 资料丰富。要学的知识：HTML/JS（基础）、**GLSL 着色器代码**（基础语法，后面教，记住即可）、**3D 数学**（向量和矩阵运算——图形关键点的计算全靠它，后续专门讲）。

总结四点：WebGL 是图形学规范；用 JS + GLSL 两种语言；把 3D 数据**显示**到 2D 平面；需要开发者**同时针对 CPU 与 GPU 编程**。

## 本篇要点

- WebGL = **图形学规范 + 浏览器实现的 3D API**；程序由 **JS + GLSL** 两种语言构成，可直控 GPU
- 渲染管线四步：**顶点着色器（并行算坐标）→ 图元装配（连成图形）→ 光栅化（像素填充）→ 片元着色器（上色）**
- **三种图元：点、线段、三角形**——球体/茶壶都是无数小三角形拼的
- WebGL 页面 = 普通页面 + **canvas 标签 + GLSL + WebGL 上下文**；数据链路 **JS → CPU → GPU → 屏幕**
- 学习地图：GLSL 基础语法（不难，记住即可）+ **3D 数学（向量/矩阵）**；流程如流水线，与 CSS3 的分野在"能画整个场景" 

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

OK，那本小姐？ ，主要就是来初步认识一下 Web GL。 那在学习 Web GL 之前，先来了解一下 Web GL 产生的一个背景。 那在 Web GL 这个规范，这个 Web GL 它是一个规范。
在这个规范生成之前，浏览器里面如果想要实现一些三 D 的一些动画效果的话，它只能去借助一些浏览器的插件，例如 Flash。 这个Flash插件是不是经常会听说？ ，但是啊，在后端的一个程序里面，在后端的程序里面，它出现了一个Open GL这么一个东西。 那前端人员，前端工作人员肯定。
不服？ ，现在是不是前端都已经在向着后端的方向都发展了？ 现在前端已经能干一些一部分后端的一些事情了？ 那啊这一部分，在图形渲染这一部分，前端也不服？
那，有一些公司，有一些大公司，他就联手制定了这样一种啊跨平台的三D开发的一个标准，就是这个Web GL的一个标准。 可以吧？ ，那 Web GL 它到底是一个什么东西？ ， Web GL 其实说白了，它就是一种规范，这个规范呢用于这个图形渲染的，可以吧？
就是用于绘制图形的。 是通过 JS 啊来，通过 JS 来绘制一个图形的。 其厂商，就根据这组规范，它实现了一个呃API一套API，就是这个三D图形相关的API。 那也管这个API也叫这个Web GL的API，可以吧？
那这些API它就足以让啊使用这个JavaScript啊直直接的和的这个显卡进行一个通信了，就是直接和的GPU进行一个通信，那。 之前也说了，上一堂课在讲 CPU 和 GPU 的时候，说过，之前在写 JS 代码的时候，它都是通过 CPU 来计算的？ 那如何通过 Java Script 来使来使用啊 GPU 计算？ 这个啊是哦还是办不到的。
那想要调用 GPU 这样的一个处理器啊来计算的话，还需要一种语言，也就 就是说，在 Web GL 当中，除了 Java Script 之外，还需要一种语言叫哦 Open GL Shading Language，简称它为 GLSL 来编写代码。 那这个 GLSL 又称它为着色器语言，又称它为着色器语言。 其实说白了就是一个着色器代码。 那这个着色器代码啊是做什么？
字面上意思着色的？ 它就是一个绘制颜色的，其实就是办了一个绘制的一个活儿。 可以吧？ 就是办了一个绘制的活儿。
那就可以通过 JavaScript 还有这个 GLSL 来实现一个三 D 动画效果的啊啊三 D 动画效果的一个页面了，可以吧？ 那先来了解一下 Web GL 能实现哪些效果？ 可能有一些会说：“，CSS 三它不也可以实现一个三 D 的动画效果吗？ ” 为什么不直接使用CSS三，还去学WebGL？
那这个呃CSS三在实现的时候，你可能会发现它是有局限性的？ 只能绘制一些简单的一些图形？ 那，在这个WebGL里面，就可这个可绘制的面儿就比较广了。 你可以绘制一个场景，你还可以绘制啊任何的你看到的你所看到的能看到的一些东西。
可以吧？ 那先来看一下它都能实现哪些？ ，来看一下，把这个copy过来，这是一个地球的一个效果。 我把这几个链接都copy过来，不要着急。
看这是地球的已经渲染出来了吧？ 就地球和月球它俩自转。 之前在学CSS三的时候。 我不知道有没有写过这个球体？
那是不是？ 感觉它是做不出来这样的一个特别逼真的一个球体？ 那在 Web G R 里面就可以实现。
## 然后再来看一下下一个示例，你看这个示例就是一个呃小的茶壶？
小的茶壶，那这个茶壶也是通过 Web G R 来绘制的。 是不是通过 CSS 三也是绘制不出来的？ OK，然后再接着往下看，还有，你可以看一下这几个示例。 这是一个立方体？
再来，会其实会有很多好玩的东西。 那这是一个相框，然后上面有个茶壶在旋转？
## 然后你可以看一下这个相框在旋转之后，你发现它是一个呃好像是一个立体的一个东西？
立体的一个相框一样。 那这都是这个Web GL里面可以实现的。 你可以再看一下最后一个，最后一个就是一个场景了。 可以看一下一个游戏的一个场景，应该是，来看一下，这就是一个游戏的一个场景？
它就是一个场景。 那这样的话，这样的一个场景，是可以通过Web GL来实现的。 那，如何去实现这样的一个效果？ ，不要着急，一点点的去学习，可以吧？
一点点学习。 OK，那现在已经了解了这个Web GL的一些应用，还有它的一个简单的一个概念了。
## 接下来再来了解一下Web GL的一个工作原理
那Web GL它的一个工作方式和流水线就比较类似。 那流水线是什么？ 怎么工作的？ 是不是？
在进入到一个车间之后，它在工作。 ，这个第一个车间工作完成之后，会把产品啊给到第二个车间？
## 然后呃，第二车间拿到第一个车间的一个呃成品，一个不能说是成品，一个结果？
第一个车间的一个结果，然后拿到第二个车间去之后，第二车间对这个结果再进行一部一一部分的一个处理？
## 然后再把，它第二个车间所处理过后的一个结果拿到第三个车间？
这样，以此类类推的进行哦这样的一个流流程化的一个管理？ 这就是流水线的一个流程？ 那外部GL也是一样的。 外部GL它是将一个绘图过程分成了很多个步骤。
那当前的这一个步骤，只对当前啊啊只对前一步骤打下打的结果进行处理，就是说，也就是说当前这个步骤它只对上一个步骤的一个结果进行处理，它并不对上一个过程的一个过程啊有任何的影响，可以吧？
## 然后，将处理后的结果传递给下一个步骤，然后最终渲染到的二D平面上去，屏幕上去
也就是说，最终要渲染的这个三D的一个效果，达到的是不是应该就是的二D屏幕上？ 那这个过程是不是就跟拍照，或者是摄像啊这个过程比较像，类似？ 这个过程是比较类似的。 ，那好，那业界，把这样的一个流程，这样的一个渲染方式，称之为图形管线或者是渲染管线。
那这两个词必须要熟悉，就是什么？ 什么是这个图形管线和渲染管线？ 其实就是这样的一个流程，它的，因为这个Web GL它的工作方式和这个流水线比较像，所以呢，管这个图形，把这管这个处理的一个过程，称之为这个图形管线和或者是渲染管线。 那在GPU渲染管线的主要处理过程是有这么几步，是有这么几步。
第一步是首先是进入到这个顶点着色器步骤，就是在CPU传递给GPU数据之后，GPU里面首先它会先进入到顶点着色器里面去，然后哦GPU并行的计算这个。 顶点的，每一个顶点的一个坐标变换，一个坐标，变换成它，计算机可以识别的一个坐标，可以吧？ 是在这个GPU里面可以识别的一个坐标，然后进入到这个图元装配的一个步骤。 那这个图元装配步骤，其实说白了就是把顶点相连连接成一个图形，可以吧？
连接成一个图形，看它是一个什么样的图形，那。
## 接下来，就进入了这个图形装配完了，就是组装成这个图形之后，接下来进入到一个光山化的一个步骤
光山化就是把的一个图形，例如一个三角形，把这个三角形里面啊所有哦用到的一个像素点啊给它拿出来，也就是说，它是把一个图形啊用像素填充的一种形式。 来绘制，可以吧？ 用像素填充的一一种形式来绘制。
## 然后最后，它会进入到片元着色器当中啊
## 然后进入到片元着色器当中，然后片元着色器是做什么？
其实就是为每一个顶点啊上颜色的，就是像素，你可以称之为它是像素着色器，可以吧？
## 然后最终显示在的屏幕上
那可能有会有点懵，就说这个顶点着色器和 片元着色器，这又是一个什么东西？ ，这两个着色器，它是着色器，着色器的两种两个种类，能理解吧？ 两个种类。 刚才也说这个Web GL，它是通过呃Java Script代码和Open GL，Open GL Shading Language GL就是简称是GLSL这个代码组成的？
那这个。 着色器，刚才所说的有顶点着色器和边缘着色器、片元着色器，它都属于GLSL哦这一部分，可以吧？ GLSL我刚才是不是也说它是它就是一个着色器？ 它就是一个着色器。
那这个着色器，它分成两种着色器，一种是顶点着色器，还有一种是片元着色器。 那顶点着色器主要就是啊存储一些顶点。 信息的，也就是说，如果要绘制一个图形的时候，要绘制一个图形，那这个图形必须要有很多的关键点，一个顶点的啊一些信息？ 肯定会有一些顶点的信息。
那这个顶点信息，它就是存，就需要给它存储到顶点着色器当中去。
## 然后，在顶点着色器当中去确定顶点的一个坐标，然后拿到片元着色器中之后，才为啊这个图形进行一个着色
可以吧？ 进行一个着色。 那这是这两个着色器，简单了解一下。 后面还会再来说的，可以吧？
## 然后，再有一点，就是在Web GL里面，在Web GL里面，它只能绘制三种基本的一个图形啊
也管也称之为也管它称之为图元。 基本三种基本的图元，那第一种就是点。 我在这写一下，再新建一个。 ，Web GL可绘制的，图元，图元，可绘制图元，它有三种。
第一种是点，就是点，可以绘制。 第二种，它是线，线段。 第二种是线段，然后第三种，第三种是三角形，也就是说。 ，在Web GL里面只能绘只能绘制这三种样式，这三种哦图形，这三种图形不是样式，这三种图形。
那有可能就会说了，那我要一个立体的。 那刚才看到这个茶壶，还有这个球，它到底是怎么绘制出来的？ 这是，每一个每一个图形它都是可以分割的。 你看这个球，如果。
把这个球是不是可以分割成很多个三角形？ 可以分割成很多个三角形？
## 然后只不过把每一个三角形的一个底边，每一个三角形底边我让它小一点，是不是就好了？
通过把这一个球啊绘制成很多个三角形，那这样我说可能啊不是很理解？ 可以这块画一个图，我这块画一个图，写错了，来，图形？ 这样的形状，我先画一个圆儿，我是不是可画一个圆儿？ 我是不是可以把这个以中心为基准？
以这个圆心为为基准，再来插入一个图形，以这个圆心为基准，我绘制一个三角形，以为顶点，不能说为基准，为顶点绘制一个三角形，然后我可以绘制很多个三角形？ 都以这个圆心，都以这个圆圆心为为顶点绘制这个很多个三角形。 ，我这怎么转不了？ 看这Z，看这Z，回去，再重新转一下。
我是不是这样可以给它放在这儿？ 可以吧？
## 然后我很多个很多个，叠罗罗叠起来，它是不是就是一个圆了？
我给它旋转，看一下？
## 然后我只需要让三角形的底边让它越小，它越小，这三角形底边越小，它越趋近于圆？
所以，这个球体其实它也是通过三角形啊这种基础图元来绘制的，可以吧？ 那像这个也是一样的，这个也是一样的。 你可以发现它有一些，你看这里这一部分，是不是感觉它就是一个三角形来绘制的？ 能看出来吗？
能感觉出来吧？ 可以自己感觉一下，其实它就是通过很多个三角形来绘制的。 那好，再接着来说，再接着来说。 那这个点都了解了？
接着往下，再来了解一下Web GL的页面与正常的页面，它有什么区别？ 在正常的页面里面是不是一个网页，它是由HTML JS来组成的？ ，还有。 CSS CSS 都在 HTML 里了，然后通过这个 HTML 渲染引擎来进行一个渲染页面，最后渲染到的浏览器上？
那的 Web GL 它就比之前写的页面多了一些东西，像 Web GL ， Web GL 再说一下，就是 Web GL 它是 H5 里面新提出的，H5 里面新提出的，所以 Web GL 里面它肯定是需要 H5 的一些标签的。 ，H五里面新增的一个标签的，并且，它也有JavaScript的，它也有JS，它也有JS。 刚才是不是也说了？
## 然后，但是除了JavaScript的啊这个语言之外，它还有一个GLSL这个着色器语言？
它还有GLSL的着色器语言。
## 然后，它除了这个HTML的渲染引擎之外，它还有WebGL的一个啊渲渲染引擎，能理解吧？
不能说渲染引擎，这个 Web GL 的这个一个存储的一个空间，然后还有一个着色器啊，这个 Open GL 的一个空间，能理解吧？ 那它俩的一个区别其实就是， Web GL 的一个页面，它比的 H 正常的 HTML 页面要多出了很多东西？ 那这里为什么说这个 Web GL 它是 H5 新增的，就需要用到 H5 的一些标签？ 就是因为。
WebGL 它是需要挂载到某一个标签上的。 那挂载到的那个标签是之前在学 H5 当中学到的 covers，能理解吧？ ，它是需要挂载到 covers 来使用的。 OK，然后这是这两个一两个网页它的一个区别？
现在已经知道这个 WebGL ，网页它有哪些部分组成了，那可以来了解一下，在 WebGL 这里。 这里面在实现一个 Web GL 的页面的时候，都需要来了解哪些知识？ 那首先不用多说 HTML JS？ HTML JS，那其次，还有一个就是这个着色器语言的一个代编写，着色器代码的一个编写。
但是着色器代码的一个编写比较简单，都是一些基础的代码。 那这个代码，现在你不。 不了解不要紧，因为后面我会去学习，可以吧？ 我会教的，啊都不难，只需要记住就可以了。
## 然后，还需要什么？
还需要你的一个数学，三D数学的一点知识，那三D数学知识可能，有些也不是很了解。 那或许后面，还有一堂课，主要就是来讲一下这个三D数学的。 ，一个向量，一个矩阵的一些计算的一些知识。 那所谓的我刚才所谓的这个三D数学知识，其实说白了就是这个向量矩阵的一个运算。
因为在Web G R里面，的一些运算，页面上的一些啊啊形图形，页面上图形的一些关键点的一些运算都是啊需要掌握的。 那后面我会来学习，可以吧？ ，那这是这个Web GL的页面。 需要知道，需要学到哪些知识，可以吧？
## 然后再来讲一下这个呃GLSL，这个着色器语言
这个着色器语言它是基于这个Open GL的，它是Open GL里面的。
## 然后，呃在Web GL开发的时候，Web GL刚开始开发的时候，它是以Open GL为原型开发的
可以吧？ Open GL是什么？ 它就是后端的一种啊啊兼一种兼容多种语言使用的开放式的一个图形化的语言。 那说白了，它也是一个API，它也是一种规范，可以吧？
它也是一种规范。 那这它的这个Open GL的一个语言，它的它比较类似于C或C加加，并且它也是这个在计算机的图形处理器上运行的。 这个了解一下，可以吧？
## 然后再来了解一下这个，嗯嗯，GLSL着色器语言它的一个执行过程啊
所有的绿色的框，我这块画这个图形里面的绿色框，都是可以操作的，可以吧？ 蓝色的框是呃GPU里面它自行就会给操作的。 那也就是说，需要提供什么？
## 首先需要提供呃通过JavaScript啊来提供一些数据
那这些数据会传到。 ，CPU？
## 然后CPU再去传，再去啊供GPU来使用啊
OK，然后这个JavaScript的数据啊提供过来之后，会传入到顶点着色器当中去。 顶点着色器它会把这个顶点的位置绘制出来，看到吗？ 顶点的位置绘制出来，然后啊再通过顶点着色器去传给图元装配，也就是下一个步骤是图元装配。 这个图元装配就是将这。
几个顶点，连接起来，让它形成一个三角形，或者是，你绘制的那个图形，你绘制的一个图形。
## 然后，然后，接下来是光栅化的一个过程
光栅化其实就是把图形转化成像素，用像素填充的一个形式。
## 然后光栅化之后，通过偏圆着色器去用颜色去填充的一个像素，然后最后
渲染到的页面上去，可以吧？ 这是这样的一个过程，那需要去了解。 那后面在讲真实的去实现的时候，也会，再，还会再来说一遍这个过程，可以吧？ 那好，这就是本堂课，这就是本堂课，主要的一些知识点，就是让来了解一下Web G R。
那最后。 后一个点，就是WebGL的一些优点，你简单了解一下就行了。 在WebGL的时候，这个优点自然而然你就能体会到了。 那，这个WebGL的第一个优点，来说一下吧。
这几个优点，第一个优点就是，它只需要一个编辑器和一个浏览器，就可以编写一个三维图形程序，因为它是基于这个呃JavaScript的？ 。 是H五里面新增的？ ，是前端学到的一个学前端的一个API？
所以，这个不用多说了。
## 然后再接下来，第二个就是使用通用的这个Web技术发布三维图形程序显示啊
这个说的跟上面其实也是类似的，就是只需要通过只需要用到前端的一个技术，就可以完完全全去实现一个三D的一个场景了。
## 然后第三点是充分利用了浏览器功能，这也不用多说？
因为是，毕竟是前端写的页面？ 页面肯定是要啊作用在浏览器上的？ 展示在展现在浏览器上的。
## 然后第四点，资料丰富，这都是废话？
因为网上很多子很多Web J L的一个教程，可以去找一找看一看？ ，那好，那到目前为止，本堂课。 就结束了。 那本堂课都学到了什么？
我再总结一下？ 再总结一下，再写一个。 ，那本堂课是不是可以了解到这个Web GL？ 它是一组Web GL是一个图形学规范？
图形学规范啊有。
## 然后要学的是这个呃图形的API？
要学习的是Web GL API，可以吧？ 并且这个 API 它还允许啊去去使用 JavaScript 脚本去控制的 GPU？ 进行一个三 D 绘制，不多说。
## 然后第二点是什么？
## 第二点是不是还学到了这个？
还知道 Web GL 它是，使用 JavaScript 语言和啊 GLSL 语言。 GLSL 着色器的程序构成的？ 两种程序构成的，两种程序构成的，可以吧？
## 然后第三点，就是它是这个 Web GL 是将啊三 D 的名模型数据，就是三 D 场景的一个数据，啊渲染到的二 D 平面上的？
我刚才是不是也说了，它是。 像的相机一样？ 把一个三D的一个，三D立体的一个场景渲染到的页面上去。 的页面是二D的？
就是WebGL将三D数据渲染到，显然啊渲染还是数据，不叫渲染吧，叫显示可以吧？ 显示到。 二D 平面，OK 吧。
## 然后第四点，最最后一点，就是这个 Web GL 它是需要，呃呃，是需要开发者针对这个 CPU 和 GPU 进行一个开，进行一个编程的？
使用 CPU 和 GPU，可以吧？ ，那好，本堂课就到这儿。 下一堂课来正式的进入到 Web GL 啊代码的一个学习下一堂课再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-webgl-master/frontend-webgl-master/prev/lesson3/index.html`**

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
        // uniform vec4 u_transform;
        // uniform float cosB, sinB;

        // uniform mat4 matrix;
        attribute float a_pointsize;
        void main() {
            gl_Position = a_position;
            gl_PointSize = a_pointsize;
            // gl_Position = a_position + u_transform;
            // gl_Position.x = a_position.x + u_transform.x;
            // gl_Position.y = a_position.y + u_transform.y;
            // gl_Position.z = a_position.z + u_transform.z;
            // gl_Position.w = a_position.w;
           //  gl_Position.x = a_position.x * cosB - a_position.y * sinB;
            // gl_Position.y = a_position.x * sinB + a_position.y * cosB;
            // gl_Position.z = a_position.z;
            // gl_Position.w = a_position.w;
            // gl_Position = matrix * a_position;
        }
    </script>
    <script type="notjs" id="fragment">
        /*
            片元着色器 ： 绘制颜色或者纹理的 —— 水彩的作用
        */
        precision mediump float;
        // varyings vec4 f_color

        void main() {
            gl_FragColor = vec4(0, 0, 0, 1.0);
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
        // var cosB = gl.getUniformLocation(program, 'cosB');
        // var sinB = gl.getUniformLocation(program, 'sinB');
        // var u_transform = gl.getUniformLocation(program, 'u_transform');
        // var u_matrix = gl.getUniformLocation(program, 'matrix');
        var a_pointsize = gl.getAttribLocation(program, 'a_pointsize');
        var positionBuffer = gl.createBuffer();
        var pointSizeBuffer = gl.createBuffer();
        var deg = 0.0;
       
       rotate();
       function rotate() {
           deg += 1;
           var deg1 = deg * Math.PI / 180.0;
           draw(deg1);
        //    requestAnimationFrame(rotate);
       }
       function draw (deg) {
          
        //    旋转
        // var cosB = Math.cos(deg);
        // var sinB = Math.sin(deg);
        // gl.uniformMatrix4fv(u_matrix, false, new Float32Array([
        //     cosB, sinB, 0, 0, 
        //     -sinB, cosB, 0, 0,
        //     0, 0, 1, 0,
        //     0, 0, 0, 1,
        // ]))
        // 平移
        // var Tx = -0.5, Ty = 0.0, Tz = 0.0;
        // gl.uniformMatrix4fv(u_matrix, false, new Float32Array([
        //     1, 0, 0, 0, 
        //     0, 1, 0, 0,
        //     0, 0, 1, 0,
        //     Tx, Ty, Tz, 1,
        // ]))
        // 缩放
        // var Sx = 0.5, Sy = 1.5, Sz = 1.0;
        // gl.uniformMatrix4fv(u_matrix, false, new Float32Array([
        //     Sx, 0, 0, 0, 
        //     0, Sy, 0, 0,
        //     0, 0, Sz, 0,
        //     0, 0, 0, 1,
        // ]))
        // gl.uniform1f(cosB, Math.cos(deg));
        // gl.uniform1f(sinB, Math.sin(deg));
        // var size = new Float32Array([
        //     10.0, 20.0, 30.0
        // ]);
        var positionArray = new Float32Array([
            0.0, 0, 0, 10.0,
            0, 0.5, 0, 40.0,
            0, 0, 0.5, 30.0,
        ]);
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        // gl.uniform4f(u_transform, 0.0, 0.0, 0.0, 1.0);
        gl.bufferData(gl.ARRAY_BUFFER, positionArray, gl.STATIC_DRAW);
        // size: 分量  （即起作用的量）  stride：每个点所有数据量 包含分量信息和额外点的信息
        // 如果缓冲区中只存在一种数据  如顶点坐标  stride 默认值为 0  即无意义  默认就是每位字节长度 * 点的分量数 
        // offset 分量从第几个开始计算 
        gl.vertexAttribPointer(a_position, 2, gl.FLOAT, true, 4 * 4, 4 * 1);
        gl.enableVertexAttribArray(a_position);
        gl.vertexAttribPointer(a_pointsize, 1, gl.FLOAT, false, 4 * 4, 4 * 3);
        gl.enableVertexAttribArray(a_pointsize);
        gl.drawArrays(gl.POINTS, 0, 3);
       }

    </script>
</body>
</html>
```

**`frontend-webgl-master/frontend-webgl-master/prev/lesson2-transform.html`**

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
    <!-- 创建canvas -->
    <canvas id="oCanvas" width="500" height="400" ></canvas>
    <!-- 顶点着色器 -->
    <script type="notjs" id="vertex">
        attribute vec4 a_position;
        uniform mat4 u_matrix;
        void main() {
            // gl_Position = a_position;
            gl_Position = u_matrix * a_position;
            // gl_PointSize = 10.0;
        }
    </script>
    <script type="notjs" id="fragment">
        precision mediump float;
        void main() {
            gl_FragColor = vec4(0, 0, 0, 1.0);
        }

    </script>
    <script>
        var oCanvas = document.getElementById('oCanvas');
        // 获取webgl上下文对象
        var gl = oCanvas.getContext('webgl');
        if (!gl) {
            console.log('浏览器不支持webgl');
        }

        function createShader (gl, type, source) {
            var shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            var success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
            if (success) {
                return shader;
            }

            console.log(gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
        }
        var vertexStr = document.getElementById('vertex').innerText;
        var fragmentStr = document.getElementById('fragment').innerText;

        var vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexStr);
        var fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentStr);
        function createProgram(gl, vertexShader, fragmentShader) {
            var program = gl.createProgram();
            gl.attachShader(program, vertexShader);
            gl.attachShader(program, fragmentShader);
            gl.linkProgram(program);
            var success = gl.getProgramParameter(program, gl.LINK_STATUS);
            if (success) {
                return program;
            }
            console.log(gl.getProgramInfoLog(program))
        }
        var program = createProgram(gl, vertexShader, fragmentShader);
        var a_position = gl.getAttribLocation(program, 'a_position');
        var u_matrix = gl.getUniformLocation(program, 'u_matrix');
        var angle = 0.0;
        gl.useProgram(program);
        draw(0.0 * Math.PI / 180.0)
        function draw (deg) {
            var cosB = parseFloat(Math.cos(deg));
            var sinB = parseFloat(Math.sin(deg));
            console.log(cosB, sinB)
            // 旋转
            // var matrix = new Float32Array([
            //     cosB, sinB, 0.0, 0.0,
            //     -sinB, cosB, 0.0, 0.0,
            //     0.0, 0.0, 1.0, 0.0,
            //     0.0, 0.0, 0.0, 1.0
            // ]);
            // 平移
            var Tx = -0.0, Tz = 0.0, Ty = 0.0;
            var matrix = new Float32Array([
                1.0, 0.0, 0.0, 0.0,
                0.0, 1.0, 0.0, 0.0,
                0.0, 0.0, 1.0, 0.0,
                Tx, Ty, Tz, 1.0
            ])
            // 缩放
            // var Sx = 1.0, Sy = 2.0, Sz = 1.0;
            // var matrix = new Float32Array([
            //     Sx, 0.0, 0.0, 0.0,
            //     0.0, Sy, 0.0, 0.0,
            //     0.0, 0.0, Sz, 0.0,
            //     0.0, 0.0, 0.0, 1.0
            // ]);
            console.log(matrix)
            gl.uniformMatrix4fv(u_matrix, false, matrix);
            var pointBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
            gl.enableVertexAttribArray(a_position);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
                0.0, 0.0,
                0.5, 0.0,
                0.0, 0.5
            ]), gl.STATIC_DRAW);
            
            gl.vertexAttribPointer(a_position, 2, gl.FLOAT, false, 0, 0);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
    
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

⬅️ 上一篇：[WebGL之圆柱体](14-WebGL%E4%B9%8B%E5%9C%86%E6%9F%B1%E4%BD%93.md) ｜ 下一篇：[WebGL之点的绘制](3-WebGL%E4%B9%8B%E7%82%B9%E7%9A%84%E7%BB%98%E5%88%B6.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
