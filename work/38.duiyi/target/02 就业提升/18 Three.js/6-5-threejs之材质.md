# 5-threejs之材质
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 16 分钟 ｜ **篇目**：1459 / 2037

**导语**：Three.js 材质总览——**LineBasic/points/Depth/Normal/Physical/Standard/Toon/Sprite** 逐个过：无光全黑、normal 彩色、精灵图平面伪装立体。

## 本篇路线

- 线条材质与"姿势不对"
- MeshBasic 的贴图类属性
- Depth 与 Normal 材质
- 受光材质家族
- Sprite 点精灵

## 正文

### 一、线条材质与"姿势不对"

**LineBasicMaterial**（基础线条）：lineWidth（**线宽属性无效——无论何值渲染恒为 1**，不用管）/ color / lineCap/lineJoin / lights(false 默认) / wireframe。**单用看不出效果**——它服务于**线条几何体**（示例里那些线都是自己绘制的函数）；虚线版本 LineDashedMaterial 等做线例时再讲。

### 二、MeshBasic 的贴图类属性

一直在用的**不受光基础材质**还有一堆属性：

- **alphaMap**：灰度纹理叠加；**combine**：表面色与环境贴图结合方式（Multiply 默认/取最大值——**效果差异细微，不细瞅看不出**）；
- **envMap 环境贴图 / lightMap 光照贴图**（需环境配合，纹理章节再战）；
- **map 颜色贴图**（路径错会报 not found，没场景也渲染不上）；
- **wireframe: true 只画边框不画面**。

### 三、Depth 与 Normal 材质

- **MeshDepthMaterial（深度材质）**：**离你近的偏白、远的黑**——按距离灰度渐变；
- **MeshNormalMaterial（法线材质）**：**按法向量渲染的彩色**——还挺好看，了解一下。

### 四、受光材质家族

**没有光全是黑的**——密闭屋子没灯，看到的一切都是黑的：

| 材质 | 特点 |
|---|---|
| **MeshLambertMaterial** | 受光、**非光泽、无镜面高光** |
| MeshPhongMaterial | **有镜面高光**（手电照镜子的亮斑点——高光是镜面上的亮点不是光） |
| **MeshPhysicalMaterial** | 按物理向量计算，**反射/折射率更真实** |
| **MeshStandardMaterial** | 基于物理渲染，**实践中最常用** |
| **MeshToonMaterial** | **卡通效果**（滤镜感强、有粒子） |

> 视觉动物法则：全都试一遍，**哪个好看用哪个**——不用深究物理渲染管线。

### 五、Sprite 点精灵

**SpriteMaterial + Sprite**：一张图片**始终面向你**、随距离缩放——"看似立体其实是平面"的视觉魔法，挺好玩，源码官网可整包下载。材质常用就那几个，照官方示例**葫芦画瓢自然就会**。下一课：光照。

## 本篇要点

- **lineWidth 无效恒为 1**；线条材质配线条几何体
- Basic 系：alphaMap/combine/**envMap/lightMap/wireframe**
- **Depth 按远近灰度 / Normal 按法向量彩色**
- 受光家族：Lambert（无高光）/Phong（高光）/Physical/Standard（物理最常用）/Toon（卡通）
- **无光全黑**；Sprite = 面向相机的平面精灵

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来讲一下这个材质的其他的类，就引申出来的其他的类，可以吧？
## 然后一个来用一下就可以了，可以吧？
一个用一下，你看一下它的一个效果。 这样拿到的还是这个代码，看一下这个代码之前是什么样子的？ 这代码右键一下好像有个错，看一下这个错。 ！
这是这个纹理的一个问题，没关系，来右键直接打开一下。 这样可以看到？
## 然后这个材质是这样的？
这个材质就是基础的材质。 你看我现在没有添加光源，我也看可以看到这个材质？ 那可以看一下其他的，其他的材质。 先看一下这个线条的一个材质，可以吧？
这个线条材质里面，这个基础线条材质，它顶上写的“基础线条材质”，用一下就可以了。 用一下，然后基础线条材质它里面有一些参数，这里面也是一个对象？ 对象里面啊有这个 line。 外子是线条的一个宽度，来设置一下，看一下，把它拿过来，然后里面来把这个 map 删除掉。
OK，然后下面分析都有什么？ ，有这个 line width？ line width 我给它设置成二。
## 然后还有什么？
下面分析，color 值颜色值，先现在先设置成这样看一下吧。 生成这样，发现它是一个，再重新打开一下，它是一个立方体？ 没有，好像现在没有任何的一个效果？ 下面分析，线条的一个材质到底怎么回事儿？
再接着往下来看，还有这个 line cap？ 都给它设置一下，试一下。 line cap 也给它设置一下 round，然后还有什么值？ 还有 line join，接相邻的节点的一个样式？
现在好像没有任何的一个效果？ 看一下它的一些例子，看一下它的这个例子。 它例子里面有很多的线条？ 这些线条这些线是需要自己去绘制的。
这个现在先不绘制了，看一下。 其他的好像没有什么，怎么感觉好像没有任何的一个变化？ ，material是这个？ 颜色我给它设置成白色，再看一下，跟这个颜色应该没有什么太大的关系。
发现这个好像没有出来？ 下面分析，是不是用的姿势不对？ 用的姿势不对，下面分析参数。 ，它传的一个是一个对象，这个对象里面有一些参数。
这个参数除了 color 以外，属性 color ，它是传一个十六位进制的数。 刚才已经设置了。
## 然后再有就是看，是否受光照的一个影响，默认为false不受？
## 然后还有这个值，好像没有别的了？
现在好像没有任何的一个效果？ 那这样，再给它设置一个属性，叫叫什么来着？ 我看一下，忘了叫啥了。 来看一下这个吧，这里面有一个，里面有个where frame where frame。
渲染线条？ 看一下这个纸渲染上去，看一下它的一个效果。 刷新，好像没有任何的一个变化，是不是？ 好像，现在看到的就是这样的一个白色？
这怎么让能看到？ 其实它里面，它都是通过这样的一个线条来绘制的，这样的一个颜色，线条。 ，这还没办法让观察到，是不是？ 来从把这个“mch real”复制过来，我看一下。
用它的这个材质，用它材质会不会可以？ 来看一下，刷新，好像也不行？ 没关系，那这个就先放着吧，可以吧？ 这个就先放着，它就是一个线，基础线条的一个材质。
如果你里面的一个内容，里面的线条它都是用点的一个形式来绘制的话，它就会。 可以看到了，那这样吧，这先看一下它的一些示例，可以吧？ 它的示例其实线条的样式就是这个里面的一个样式，就是里面的一个样式。 你可以看，这是里面的这些线，其实都是你自己绘制的，自己去渲染的，自己去写的，可以吧？
它现在运动的一个效果其实都是自己去写的这个写的一个函数。 再看一下这个，再看一下这个。 那这样我把这个颜色，我看一下颜色能不能写成渐变的一种颜色？ ，好像也够呛。
先这样吧，可以吧？ 先这样吧。 ，这个等，等去制作这样的一个效果的时候，我再来说，可以吧？ OK。
## 然后再接着，还有这样的一个形式，这样的一个虚线的一个线条的一个样式，虚线线条的一个样式
等去做那样的一个例子的时候，再来说，可以吧？
## 然后用的比较常用的就是这个基础网格的一个样式，这个是不受影光照影响的
是不是一直在用这个？ ，材质？ 一直在用这个材质。 我今天，来说一下吧，大概来说一下，看一下这个基础网格的一个材质，它里面有哪些特殊的一些属性？
## 首先，这个 Alpha Map 代表是这个贴呃一种灰度的纹理，灰度的一个图片，灰度的一个纹理就是呃呃这个纹理，纹理图片可以叠加的
那这个图片你可以往上加加进去，加进去。
## 然后还有这个，材呃颜色材质的颜色不多说了啊
combine代表是将表面颜色和结果与环境贴图结合起来。 这个就是怎么结合？ 是乘积的一个方式，还是这个取大值的一个方式，还是相加的一个方式？ 这你自己来选？
就怎么来结合这个颜色和这个贴图怎么结合？ 那可以试一下？ 把之前的刚才那个。 最开始的那个纹理有纹理的那个拿过来？
纹理这个拿过来，然后可以设置一下这个属性，combine。
## 然后这个属性看一下它默认是什么？
默认值默认值是这个？ multi。
## 然后改一个改成最小的这个值，拿过来，然后设置一下，你可以看一下它的一个样式啊
刷新，好像感觉还是差不多？ 但是你看到这面这点这一块有点暗了？ 它是有一点暗的一个效果，就是取取最大值？
## 然后再看一下这种，这个再看一下它的一个效果，效果不是很明显啊
其实他们就是一个计算的一个问题，其实样式都差不多，就是。 ，你要不仔细瞅，你应该看不出来有什么变化，什么不同。 但是你要仔细去瞅的话，你要对颜色很敏感的话，你会发现它是有一些不同的。
## 然后再接着往下，还有这个 ENV Map 代表环境贴图，环境贴图，你可以给它设置一下，你可以看一下 ENV Map ENV Map？
是有大写吗？ 是有大写？ 直接把它 copy 过来，然后。 添加，添加一个图纹理图片，然后这个纹理图片这里面还有这个earth的？
这样的直接复制一下，GPG。 过来看一下环境的贴图，好像环境贴图你看不到？ 这是环境贴图，然后还有这个光照贴图。 光照贴图就是你要有环境、有光照的时候才会。
才可以用，才用上，用得上。 这个环境，你就是把你的材质附附着在你的环境当中就可以。 这样的话，如，这样的话才可以用得上。 那，以后找一个例子有这样的一个应用的时候，再来说它，可以吧？
再来说这些。 在讲这个纹理贴图的时候，再来说吧，可以吧？
## 然后再有就是这个光的一个强度，这个
烘焙烘烘焙是烘焙吧？ 光的强度默认为一，这个现在先不用理解，可以吧？ 这个先放一放，是光的一个问题。
## 然后下面都是光的一个问题
## 然后 map 纹理贴图？
颜色贴图，你要加哪个颜色的一个贴图？ 你可以看一下，我这如果不加这个 map，用 env map 看好不好使啊不好使？ 报了一个错，看一下什么错？ 没有找到这个地址？
那可能是这个地址有问题？ 把这个地址找一下，这个地址，plan r p p l a n e t s，OK。 下面分析，这回，这回可以找到了，但是它没有渲染上？ 因为没有我这个场景，没有场景。
那个等用到的时候，再再来试吧，可以吧？ OK，然后再往下，再往下，好像。 还有这个，squ呃，这个这些贴图这一部分，都等到学到纹理的时候，再来说，可以吧？
## 然后有个fr呃，fill frame，fill frame它是绘制这个边框，绘制边框，可以看一下
如果你给它置为处的话，代表是我只绘制边框，我不绘制这个啊里面，不绘制面每个面的一个颜色，只绘制这个边框。 OK，然后fill呃，fill frame line cap代表是这个。 ，两端的一个外观，两端的一个外观可选值是这些？
## 然后默认为 round，你可以给它设置一下，看一下，可以设置一下啊
还可以为还可以是为什么？ 还可以为 square？ square，来看一下，还是 square 吗？ 这是引号，它是一个字符串，好吧？
它是一个字符串，对，就是这个进先衔衔接的这一部分，衔接这部分它的一个样式，你可能这样看不到，因为它的像素太小了。 那可以给它看一下它的宽度，可以给它设粗一点，是不是？ 宽度设粗一点，看一下，十，看能不能看到？ 十好像都不行，是不是？
看一下，这个，它点上写，无论何值，线宽始终为一。 那这样的话，设置它没有用了？ 那就是设置这个属性没有用了，这个属性就不用管它了，可以吧？ 不管它了。
## 然后这几个值你就知道有这么几个值就行了啊
现在也没法设置？ 也没有办法设置。
## 然后这个属性，看一下这个属性
对应二D covers land join这个属性，其实跟 covers 里面是一样的，没有什么多说的。
## 然后再接着还有这个 deep material，它是呃深度网格的一个材质，它会就是离你近的它是白色，离你远它是黑色啊
可以试试一下，设一下，设置一下，然后把这个属性注释掉，这回来看一下，发现你看离你近的它会有一定的灰灰度？ 远的你就根本就看不见了。 ，这是这个属性，这是这个材质，然后再接着，其实它里面设置的属性跟刚才那个属性是一样的，一样的。
## 然后还有这个 distance 距离，这个看一下它有什么区，然后也没有什么太大的一个样式啊
再有比较常用的是这个，这个是一个网格的一个材质，它是受到光照影响的，它是受到光照影响的。 它是一种非光泽表面的一个材质，它是没有镜面高光的。 来简单说一下什么是镜面高光？ 等学到光的时候还会再来说。
镜面高光就是，可以，可以做一个实验，你拿你的手电筒，往你家镜子上照射，你家镜子上是不是应该有一个很亮的一个光点？ 就是你的这个，就是你这个手电筒映射出来的一个光点？ 那个特别亮的，也就看着也很刺眼那个点，那个点其实就是高光。 那个高光并不是光，高光不是光，它只是镜面上的一个亮点，可以吧？
一个特别特亮亮的那个点，那叫光高光，它是由这个光照产生的？ ，那这就是高光，就了解一下，可以吧？ 那这个材质它是没有这样镜面高光的，然后这个材质它是受到光照影响的，可以设置一下，你看一下，设置完了，看一下，你发现页面上没有看到了？ 我给这个页面，给它的颜色。
背景颜色给它设置一下。 你看到？ 你看一下它的这个物体到底存不存在？ render 点 clear set clear color 好，来个零 x f f f f f 可以吧？
白色。 这个看一下，你发现有这个物体？ 黑色的，它是黑色的。 为什么是黑色？
就是因为没有光照。 你可以想象一下，在一个密密的一个屋子里面，它没有。 窗户没有门，没有窗户，没有门，这个屋子里就是密封的、密闭的，然后也没有灯。 那看到所有的物体是不是都是黑的？
你眼前看到的所有的东西是不是都是黑的？ 那这就是为什么它是黑色的？ ，然后只有给它加上光照的时候，它才能有一定的颜色，可以吧然后光照问题之后下一次课再说，可以吧？ 下一个知识点的课再来说。
然后后面还有一些。 还有这个，这是什么？ 来设置一下，试一下吧。 我都没用过这个东西。
来看一下这个是什么样子？ ，这个好像没有任何的一个样式。 这个跟那个好像是一样的，跟 base material 好像是一样的。 这个先不管它了，可以吧？
你可以看一下，好像。 好像这些东西对它都没有什么影响，是不是？ 没有任何影响？ 那这个是不是有点像那个，有一点点像背 basic 这个 basic material 了？
有点像这个了。 ，然后再往下，还有这个 mesh normal material，把它拿过来，可以看一下。 ，它是一个彩色的？ 看一下，它是一个彩色的，还挺好看，是不是？
这是一个法线网格材质，了解一下，然后再接着往下，再看一下这个用的也比较多，这个是镜面高光的，以存在镜面高光的，只要存在光的，现在没有光，它就不会有，它的颜色就一定是黑色的？ 就不会有任何的一个颜色。
## 然后等学到光的时候，再来说它的一个
带有光的一个样式，可以吧？
## 然后再有这种物理的网格材质，物理的网格材质其实就跟物理学上的一个颜色啊相对了，相对应了，就是它会根据物理学上的各个向量，各个向量，然后进行一些计算，然后绘制到按照物理学上的一个颜色进行一个绘制了啊
## 然后物理这个它有什么好处？
它能够更好的控制这个反射率，就是如果有光。 它是受到光照影响的。 如果有光的话，它的反射、折射、反射率会更好一点，会更好的，会更更接近于的现实生活当中，可以吧？ 你可以设置一下。
其实你设置完了之后，没有任何的光的话，它的效果跟其他的效果其实是一样的，都是黑色的。
## 然后再接着往下，这是物理的，然后还有个 standard 的标准的网格材质，它其实也是基于物理的一个渲染，基于物理的一个渲染
那它在实践当中用的比较多，它更接近于现实生活中。 ，这个对于物理学身上的，这样这些属性，这些一些颜色、调色或者光光照的一个折射率、反射率，它都是啊根据现实生活当中啊这种理论上的啊现实生活当中偏物理学的这种理论的一些底层的一些计算方式的。 那其实对于来说，对于来说。 你如果不了解这个物理学上的一个一个渲染流程的话，渲染的一个工作流程的话，就可就是一个视觉的一个动物？
我承认我是一个视觉上的动物，就是啊看啥都看的比较好看就可以？ ，比较舒服就可以。 那就可以自己去试用一用，就是所有的这些材质你都用一用，你看哪一个更好看一点？ 哪个更好看，更符合你的一个审美，你就用哪个。
可以吧？
## 然后再有，看一下，再有其他的
其实这有一个卡通网格材质，看一下这是啥样的。 来，其实它这块有粒子的，它的粒子还挺好看，可以看一下。 现在好像也看不到？ 因为没有，它也是受光照影响的吧？
它应该也是受光照影响的。 可以看到，它也是受光照影响的，它有一定的反射？ 只不过它这个渲染，它的滤镜是不是比较？ 强一点？
滤镜效果比较强一点，有一点像卡通的那种效果了。
## 然后再往下，阴影材质，阴影等学阴影的时候再说
好像再有其他的就没有什么了，在其他的就没有什么了这个点精灵那个材质试一下，用一用。 我还没用过这个东西，来用一用。 来，看一下，把它。 Okay, 我先给它加进去。
## 然后这个，我看一下， texture用它吧， re.点JPG
下面分析它的一个效果。 ，这样了吗？ 这是点精灵吗？ Cube十，这来个一百，我看一下。
小心，五百，这个放大的倍数太大了？ 我放大太大了，我让它缩小一点，可以？ 有个点精灵的一个效果，呀妈，这一点儿，这点真还挺好玩儿，是不是？ 这玩意儿还挺好玩儿，自己玩一玩，这个东西。
我如果不让它缩放，看，不让它缩放，就是一比一的，就比较小？ 这个还是十，你近一点。 这回，点精灵的一个效果，我让它的位置，我先让上面的这个注视一下吧。 不把这个立方体加进去了，感觉没有什么效果，是不是？
就把它添加进去了？ ，就是把它添加进去了。 我还没有做动画效果，这就是一个精灵图，那就是一个精灵图。 可以看一下它的这些效果图，就是这样的一个精灵图。
其实说白了就是一个图片放在这儿？
## 然后你看上去好像有一点立体的感觉，其实它不是一个立体的
这个就是你视觉效果，它是一个立体的？ ，可以吧？ 有这样的一个效果，自己回去玩一玩，可以吧？
## 然后你可以看一看它的这些源码，其实都可以下下来的
它上面都有一个登录的，你在这个，在这个 Three JS 这块有个登录的，你就点击一下下载，它就会把所有的东西都给你下下来。 这里面的所有的这个代码你都可以下下来，你可以看一看它的代码。 ，这是材质这一部分。 其实材质用一用，自然而然就了解了。
其实常用的也就那么几个，可以吧？ OK，那本堂课，主要就是把后面的这些材质，捋了一遍？ 怎么来使用，用了一遍。 其实你看它的这个，你看它的这里的这个例子，例子，照葫芦画瓢，其实就能绘制出来，可以吧？
那好，那本堂课就先到这儿，那下一堂课来学习一下光照，下。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson6-2.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>第一个three.js程序</title>
</head>
<body>
    <script src="./three.js"></script>
    <script>
        // 创建场景
        var scene = new THREE.Scene();
        // 创建相机   远景相机  和 正交相机
        var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 1000);
        // 渲染器 
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setClearColor(0xffffff);
        document.body.appendChild(renderer.domElement);
        // 创建几何体
        var geometry = new THREE.BoxGeometry( 1, 1, 1 );
        // 材质
        var material = new THREE.MeshToonMaterial( {
                color: 0x00ff00,
                combine: THREE.AddOperation,
                // wireframe: true,
                wireframeLinecap: 'square',
                envMap: new THREE.TextureLoader().load('texture/planets/earth_atmos_2048.jpg'),
                // map: new THREE.TextureLoader().load('texture/UV_Grid_Sm.jpg')
        } );
        var cube = new THREE.Mesh( geometry, material );
        // scene.add(cube);
        camera.position.z = 10;
        var spriteMap = new THREE.TextureLoader().load( 'texture/UV_Grid_Sm.jpg' );

        var spriteMaterial = new THREE.SpriteMaterial( { map: spriteMap, color: 0xffffff } );

        var sprite = new THREE.Sprite( spriteMaterial );
        sprite.scale.set(1, 1, 1)

        scene.add( sprite );
        function animate() {
            console.log(cube);
            requestAnimationFrame(animate);
            cube.rotation.x += 0.01;
            cube.rotation.y += 0.01;
            renderer.render(scene, camera);
        }
        animate()

    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson/lesson6-2.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>第一个three.js程序</title>
</head>
<body>
    <script src="./three.js"></script>
    <script>
        // 创建场景
        var scene = new THREE.Scene();
        // 创建相机   远景相机  和 正交相机
        var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 1000);
        // 渲染器 
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setClearColor(0xffffff);
        document.body.appendChild(renderer.domElement);
        // 创建几何体
        var geometry = new THREE.BoxGeometry( 1, 1, 1 );
        // 材质
        var material = new THREE.MeshToonMaterial( {
                color: 0x00ff00,
                combine: THREE.AddOperation,
                // wireframe: true,
                wireframeLinecap: 'square',
                envMap: new THREE.TextureLoader().load('texture/planets/earth_atmos_2048.jpg'),
                // map: new THREE.TextureLoader().load('texture/UV_Grid_Sm.jpg')
        } );
        var cube = new THREE.Mesh( geometry, material );
        // scene.add(cube);
        camera.position.z = 10;
        var spriteMap = new THREE.TextureLoader().load( 'texture/UV_Grid_Sm.jpg' );

        var spriteMaterial = new THREE.SpriteMaterial( { map: spriteMap, color: 0xffffff } );

        var sprite = new THREE.Sprite( spriteMaterial );
        sprite.scale.set(1, 1, 1)

        scene.add( sprite );
        function animate() {
            console.log(cube);
            requestAnimationFrame(animate);
            cube.rotation.x += 0.01;
            cube.rotation.y += 0.01;
            renderer.render(scene, camera);
        }
        animate()

    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson5.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>几何体-threejs中的几何体</title>
</head>
<body>
    <script src="./three.js"></script>
    <script>
        // 创建场景
        var scene = new THREE.Scene();
        // 创建相机   远景相机  和 正交相机
        var camera = new THREE.OrthographicCamera(- window.innerWidth / 2, window.innerWidth / 2, window.innerHeight / 2, -window.innerHeight / 2, 10, 1000);
        camera.position.z = 100;
        // 渲染器 
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        // renderer.setClearColor(0xffffff);
        document.body.appendChild(renderer.domElement);
        // 创建组
        var group = new THREE.Group();
        // 创建几何体
        var geometry = new THREE.CircleBufferGeometry( 50, 32 );
        var material = new THREE.MeshBasicMaterial( { color: 0xffff00, wireframe: true } );
        var circle = new THREE.Mesh( geometry, material );
        group.add( circle );
        var coneGeometry = new THREE.ConeBufferGeometry( 50, 50, 32, 1, true );
        var cone = new THREE.Mesh( coneGeometry, material );
        cone.position.set(-80, -80, 0);
        // cone.rotation.x = 90;
        group.add( cone );

        var cylinderGeometry = new THREE.CylinderBufferGeometry( 50, 50, 50, 32 );
        var cylinder = new THREE.Mesh( cylinderGeometry, material );
        cylinder.position.set(100, 80, 0);
        group.add( cylinder );
        group.position.set(0, 80, 0);

        var dodecahedronGeometry = new THREE.DodecahedronGeometry(50, );
        var dodecahedron = new THREE.Mesh(dodecahedronGeometry, material);
        dodecahedron.position.set(100, 300, 10);
        group.add(dodecahedron);
      

        // 
        var geometry = new THREE.BoxBufferGeometry( 100, 100, 100 );
        var edges = new THREE.EdgesGeometry( dodecahedronGeometry );
        var line = new THREE.LineSegments( edges, new THREE.LineBasicMaterial( { color: 0xffffff } ) );
        group.add( line );
        line.position.set(-200, 200, 0);
        var length = 120, width = 80;
        // 挤压几何体
        // 设置挤压的形状
        var shape = new THREE.Shape();
        // 
        shape.moveTo( 0,0 );
        shape.lineTo( 0, width );
        shape.lineTo( length, width );
        shape.lineTo( length, 0 );
        shape.lineTo( 0, 0 );

        var extrudeSettings = {
            steps: 1,
            depth: 16,
            bevelEnabled: true,
            bevelThickness: 5,
            bevelSize: 5,
            bevelSegments: 5
        };

        var geometry = new THREE.ExtrudeBufferGeometry( shape, extrudeSettings );
        // var material = new THREE.MeshBasicMaterial( { color: 0x00ff00 } );
        var mesh = new THREE.Mesh( geometry, material ) ;
        mesh.position.set(-350, 250, 0)
        group.add( mesh );



        scene.add(group)
        function animate() {
            // console.log(cube);
            requestAnimationFrame(animate);
            // cube.rotation.x += 0.01;
            circle.rotation.y += 0.01;
            cone.rotation.x += 0.01;
            cone.rotation.y += 0.01;
            cylinder.rotation.x += 0.01;
            dodecahedron.rotation.y += 0.01;
            dodecahedron.rotation.x += 0.01;
            line.rotation.x += 0.01;
            line.rotation.y += 0.01;
            mesh.rotation.x += 0.01;
            mesh.rotation.y += 0.01;
            renderer.render(scene, camera);
        }
        animate()

    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson/lesson5.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>几何体-threejs中的几何体</title>
</head>
<body>
    <script src="./three.js"></script>
    <script>
        // 创建场景
        var scene = new THREE.Scene();
        // 创建相机   远景相机  和 正交相机
        var camera = new THREE.OrthographicCamera(- window.innerWidth / 2, window.innerWidth / 2, window.innerHeight / 2, -window.innerHeight / 2, 10, 1000);
        camera.position.z = 100;
        // 渲染器 
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        // renderer.setClearColor(0xffffff);
        document.body.appendChild(renderer.domElement);
        // 创建组
        var group = new THREE.Group();
        // 创建几何体
        var geometry = new THREE.CircleBufferGeometry( 50, 32 );
        var material = new THREE.MeshBasicMaterial( { color: 0xffff00, wireframe: true } );
        var circle = new THREE.Mesh( geometry, material );
        group.add( circle );
        var coneGeometry = new THREE.ConeBufferGeometry( 50, 50, 32, 1, true );
        var cone = new THREE.Mesh( coneGeometry, material );
        cone.position.set(-80, -80, 0);
        // cone.rotation.x = 90;
        group.add( cone );

        var cylinderGeometry = new THREE.CylinderBufferGeometry( 50, 50, 50, 32 );
        var cylinder = new THREE.Mesh( cylinderGeometry, material );
        cylinder.position.set(100, 80, 0);
        group.add( cylinder );
        group.position.set(0, 80, 0);

        var dodecahedronGeometry = new THREE.DodecahedronGeometry(50, );
        var dodecahedron = new THREE.Mesh(dodecahedronGeometry, material);
        dodecahedron.position.set(100, 300, 10);
        group.add(dodecahedron);
      

        // 
        var geometry = new THREE.BoxBufferGeometry( 100, 100, 100 );
        var edges = new THREE.EdgesGeometry( dodecahedronGeometry );
        var line = new THREE.LineSegments( edges, new THREE.LineBasicMaterial( { color: 0xffffff } ) );
        group.add( line );
        line.position.set(-200, 200, 0);
        var length = 120, width = 80;
        // 挤压几何体
        // 设置挤压的形状
        var shape = new THREE.Shape();
        // 
        shape.moveTo( 0,0 );
        shape.lineTo( 0, width );
        shape.lineTo( length, width );
        shape.lineTo( length, 0 );
        shape.lineTo( 0, 0 );

        var extrudeSettings = {
            steps: 1,
            depth: 16,
            bevelEnabled: true,
            bevelThickness: 5,
            bevelSize: 5,
            bevelSegments: 5
        };

        var geometry = new THREE.ExtrudeBufferGeometry( shape, extrudeSettings );
        // var material = new THREE.MeshBasicMaterial( { color: 0x00ff00 } );
        var mesh = new THREE.Mesh( geometry, material ) ;
        mesh.position.set(-350, 250, 0)
        group.add( mesh );



        scene.add(group)
        function animate() {
            // console.log(cube);
            requestAnimationFrame(animate);
            // cube.rotation.x += 0.01;
            circle.rotation.y += 0.01;
            cone.rotation.x += 0.01;
            cone.rotation.y += 0.01;
            cylinder.rotation.x += 0.01;
            dodecahedron.rotation.y += 0.01;
            dodecahedron.rotation.x += 0.01;
            line.rotation.x += 0.01;
            line.rotation.y += 0.01;
            mesh.rotation.x += 0.01;
            mesh.rotation.y += 0.01;
            renderer.render(scene, camera);
        }
        animate()

    </script>
</body>
</html>
```

## 相关资料

- [three.s.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_three.s~4d4d3c62.pptx)
- [threejs-demo1.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-demo1~88378937.pptx)
- [threejs-geometry.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-geometry~4d0867ab.pptx)
- [threejs-light.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-light~1c34eaec.pptx)
- [threejs-metrial.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-metrial~148eb003.pptx)
- [threejs-texture.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-texture~c0370b25.pptx)

---

⬅️ 上一篇：[4-threejs之材质基类（二）](6-4-threejs%E4%B9%8B%E6%9D%90%E8%B4%A8%E5%9F%BA%E7%B1%BB%EF%BC%88%E4%BA%8C%EF%BC%89.md) ｜ 下一篇：[1threejs光源之环境光](7-1threejs%E5%85%89%E6%BA%90%E4%B9%8B%E7%8E%AF%E5%A2%83%E5%85%89.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
