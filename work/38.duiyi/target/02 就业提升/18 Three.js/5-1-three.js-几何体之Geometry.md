# 1-three.js-几何体之Geometry
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 33 分钟 ｜ **篇目**：1453 / 2037


# three.js 几何体之 Geometry

回忆 WebGL：几何体由基础图元绘制，需要自己算顶点坐标、传给着色器，经顶点/片元着色器处理后画出来。**three.js 的几何体就是在 WebGL 基础上的封装**——把常见几何体做成接口，传参数就能用：立方体（长宽高）、圆盘、圆锥、圆柱、十二面体（面切多了就是球）、边缘几何体、缓冲几何体（立方体带两侧盖）、参数化几何体（数学公式生成）、球体（本质就是把十二面体的面拆得更多）。

## 基类 Geometry

three.js **不能直接渲染平面**——平面必须放在几何体里。所有有形状的几何体都基于基类 **Geometry**：构造函数不传参，创建出来的几何体**没有顶点、没有面**，需要自己添加。两个核心属性：

- **vertices**：顶点集合（数组），存放所有关键顶点；
- **faces**：面集合，存储几何体包含哪些面。

## 手动构造一个矩形面

```js
const geometry = new THREE.Geometry();
// 四个顶点，用三维向量表示
const p0 = new THREE.Vector3(-100, -100, 0);
const p1 = new THREE.Vector3(100, -100, 0);
const p2 = new THREE.Vector3(100, 100, 0);
const p3 = new THREE.Vector3(-100, 100, 0);
geometry.vertices.push(p0, p1, p2, p3);
// 两个三角形面，注意传的是顶点的索引值！
const face1 = new THREE.Face3(0, 3, 2);   // 逆时针 = 正面
const face2 = new THREE.Face3(0, 2, 1);
geometry.faces.push(face1, face2);
```

两个坑：

- **Face3 前三个参数是顶点的索引值，不是顶点对象**——直接传 Vector3 会报缓冲区 copy 错误；
- **逆时针为正面**（WebGL 默认），顶点顺序按逆时针排列才能看到正面。

## 相机问题

透视相机**近大远小**：平面距离相机太近显得巨大，太远又贴到远平面上会看不到。改用**正交投影相机**（OrthographicCamera）：参数为左/右/上/下平面（±innerWidth/2、±innerHeight/2）与近平面/远平面（如 1 和 1000）——**不管相机平移多远，物体大小不变**。注意别让物体贴到近平面上（相机 z=100 时物体 z 也设 100 就会贴合出怪现象）。

## 材质的 side

沿 Y 轴旋转时背面看不见——材质的 **side** 属性控制：**FrontSide**（默认，只渲染正面）、**BackSide**（只渲染背面）、**DoubleSide**（正反都渲染）。

## 面颜色与顶点颜色

- **面颜色**：`face1.color = new THREE.Color(0xff0000)`（Face3 的第四参数是法向量、第五参数是颜色；Color 支持 16 进制、RGB、英文单词）。直接设**不生效**——材质默认 color 是白色（0xffffff），渲染用的是材质色；要启用面/顶点着色，材质需设 `vertexColors: THREE.FaceColors`；
- **叠加陷阱**：材质 color 与面颜色会**叠加（相乘）**——红 × 红 = 红，红 × 绿 = 0（黑）。只想用面着色就别给材质设 color；
- **顶点颜色**：face.color 只能放**一个** Color 对象（面颜色）；顶点颜色要放 **face.vertexColors 数组**——每个面传三个颜色值，顺序对应该面的三个顶点；材质设 `vertexColors: THREE.VertexColors`。小技巧：Face3 构造函数第五个参数若是**数组**会自动归入 vertexColors，效果等同手动 push。

## 补成立方体

一个立方体 = 6 个面 × 每面 2 个三角形 = **12 个 Face3**。再构造侧面时新增 p4、p5（z 轴取 -100 形成深度），别忘 `geometry.vertices.push(p4, p5)`——顶点没 push 进去，面渲染不出来。

本篇掌握了用 Geometry 从零构造任意几何体；下堂课讲 three.js 封装好的现成几何体的用法（看文档即可，都不难）。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来了解一下 Three 点 JS 的几何体的问题。 那在讲 Three 点 JS 的几何体问题之前，来回忆一下 Web GL 的几何体是如何绘制的。 回忆一下，Web GL 的几何体是不是通过基础的一些图元进行绘制的？
## 然后需要了需要知道一些这个呃几何体它的特有的这样的一个顶点坐标？
还有一些顶点的一些信息。
## 然后把这些顶点的信息传入到的呃着色器当中去，顶点着色器当中去？
## 然后通过顶点着色器和片元着色器器的一个处理，然后绘制到的页面上去？
会最后绘制出来一个立立体的一个几何体？ 一个几何体。 那好，那今天啊来讲一下 Three.js 的几何体。 那 Three.js 几何体和 WebGL 的几何体有什么区别？
其实。 虚锐角JS的几何体就是在WebGL的基础上啊进行封装的啊进行封装的，那它只不过把一些常见的几何体给你封装出来了，常见的几何体给你封装出这种啊这种接口的一个形式，直接拿过来调用就可以了，好吧？
## 然后只需要这种特定的啊这种特有的这种啊有一定结构的几何体，只需要传入指定的一些参数就可以了，像这个盒子？
像一个立方体。 立方体的话，只需要传递啊这个长宽高是不是就可以了？ 长宽高就可以了。
## 然后还有这个圆盘？
## 然后还有这个呃圆锥体？
圆锥体，然后还有这个柱圆柱体，你可以看一下它的这些，还有这个球体？ 它这块叫十二面缓冲几何体。 其实说白了，你要是给它面啊切割的多了，它就是一个圆体，圆啊这个圆球体，就是一个球体。
## 然后再接着往下看一下
## 然后还有这个边缘几何体，这边缘几何体没有例子？
没关系，可以看一下其他的。
## 然后还有这个缓冲几何体，你看缓冲几何体它是什么样子的？
它是两边有一部分的缓冲区？ 也就是一个立方体加上两侧的一个类似于盖子的一样的一个东西？ 这是这样的一个几何体。
## 然后你再看一下，这还有这种特殊的一些几何体，看参数化的一个几何体？
一些用到了一些数学的一些。 公式，计算出来的这样的一个几何体？
## 然后你可以看一下参数化的几何体，刚才是不是就是这个？
## 然后看一下这还有个球体，可以看一下这种球体缓冲区是不是跟的刚才那个十二面缓冲区是一样的？
跟那个十二面的一个几何体是一样的，只不过它分的面比较多了？ 你只需要把那个十二面的那个啊几何体，把它的拆分的面啊多一点，就是这个这样的一个球体。 其实底层也是一样，底层这个球体就是通过这个十二面。 看一下，这个十二面几何体，来做的，来做的，把它拆分成几个面，拆拆多拆分几个面就可以了，可以吧？
OK，然后再接着往下，再接着往下来说一下这个几何体的问题。 那可能有的就会问，那如果我要是想要绘制一个不规则的一个几何体，不规则的几何体，或者我要想绘制一个平面，怎么办？ 在Three点JS里面，它是不可以直接去。 ，渲染平面的，不可以直接去绘制平面，它必须放在这个几何体里面绘制这样的一个平面。
那例如我现在就想绘制一个面，一个矩形，怎么来绘制？ 就可以，自己去创建一个几何体。 在 Solid JS 里面，看到的所有看到的这种啊有形带形状的这种几何体，其实它们都是基于一个类的，一个基类，管它叫基类。 这个基类是什么？
就叫 Geometry 。 可以在核心这里面找到这个 Geometry。 这个 geometry 其实就是用来构建一个几何体的，只不过这个 geometry 它构建出来的几何体是没有顶点、没有任何的面的，是需要你自己去添加的，可以吧？ 你自己想要怎么画，就可以通过这样的一个 geometry 啊构造函数来进行一个绘制。
那它呢，它身上有一些属性，像 vertex 这个属性，vertex 这个属性，还有 faces 这个属性，都是用来绘制这个几何体的。
## 然后 faces 这个属性其实就是用来绘制面的，它是用来绘制这个呃，它是用来存储你这个几何体包含了哪些面
## 然后还有一个 vertex vertex vertex 这个属性，这个属性它它放置的是这个呃这个几何体里面所有关键的顶点，所有的顶点，也就是说它是一个顶点的一个集合，它应该是一个数组？
那如果要想绘制一个。 这里面没有的一个几何体，或者是你想要绘制这里面其中一个几何体不规则的一个几何体，那就可以通过 geometry 来实现。 可以先来，现在先来实现一下，可以吧？ 用一用。
那好，现在拿到的这个代码是第一堂课的代码，就是一个立方体的一个代码？ 那可以用这个 geometry 来实现一个立方体，怎么来实现？ 这里面是不是用到的是这个 box geometry？
## 接下来用一下 geometry 来实现，就是它的一个底层来实现啊
Geometry, G E O M E TR Y,？ 大写。
## 然后这个 geometry 啊，它的这个构造函数不需要传递任何参数，可以吧？
不需要传递任何参数。
## 然后接下来就需要绘制这样的一一些顶点坐标？
顶点的一些信息。 那把顶点坐标先哦放置在的 geometry 里面去，可以吧？ 那先创建几个顶点。 那先来实现一个面，可以吧？
先来实现一个矩形面。 来，where一个 P 零。 实现一个矩形面的话，需要四个顶点？ word一个四个顶点，然后顶点怎么来？
怎么来这样的？ 声明，顶点怎么来声明？ 直接word一个啊three点儿啊word太，我看一下，这个顶点在three点js里面，它有一个向量，由向量表示，以每个顶点都是由向量表表示的。
## 然后这个向量是什么？
vector啊不，这个vector vector？ 应该读vector。 这个 vector 这 vector three 代表是三维的向量，它有 vector 啊 two 代表是二维的，还有个四，还有个四维的。 这个是你自己来定义的。
那这个是一个三维的，是不是就可以？ ，有有这个 x 轴、 y 轴、 z 轴就可以。 那就可以给它这样来声明，例如第一个点负一百，一百零，可以吧？ 第一个点，来绘制一下要绘制的这个画的这个平面。
画图，要绘制的这个矩形，那例如这是一个矩形？ 那要绘制的话，这个点，例如这个点是P一，这一点是P一P零吧？ 这点是P零，那P零这一点是不是？ 我这个坐标轴，我坐标轴是在它的一个中心的，坐标轴应该是在它的中心，让它放在的页面的中心，可以吧？
那这个点是负一百，负一百，这一点是负一百？ 那这个这边这个点？ 应该是一百？
## 然后下面这个点，应该是这个负一百，这是一百负一百，一百负一百
## 然后这个点负一百负一百？
那进行一个逆时针的一个绘制吧。 ，还记得Web GL在绘在用Web GL来绘制图形的时候，这个逆时针和顺时针的问题吗？ 顶点铺实进去的逆时针和顺时针的问题吗？ ？
其实逆时针、顺时针会影响什么？ 是不是默认的外部GL当中默认的逆时针？ 就是如果你要是按照逆时针进行绘制的话，默认的是正面？ 那顺时针它默认是反面。
所以，这里面想要绘制正面的话，就需要用逆时针的一个方向，逆时针的一个方向。 那来，这块儿，那都把这些点先放进去，可以吧？ 顶点，顶点你可以随便，你可以顺时针，可以逆时针，但是绘制面的时候，必须是逆时针的一个顺序，才能绘制出正面来。 可以吧？
OK，再接着往下画一个P一，或者直接copy过来吧。 P零，Control V，Control V，Control V，四个顶点？ 一、二、三，然后第二个顶点二第二个顶点，可以正啊顺时针，也可以逆时针？ 来个顺时针吧，我就直接把这些顶点都这么绘制出来了，可以吧？
这么放置，是P零、P一、P二、P三，可以吧？ 那一百，P零、P一。 一百，负一百，负一百，负一百？
## 然后现在顶点，完事儿了，是不是应该push到的jmo锤当中去？
vertex v e r t i c e s点push p零 p一 p二 p三 p四，没有p四，p三。 OK，然后现在顶点绘制完了，接下来应该绘制面了？ 应该绘制面，来握一个绘制一下面这个面。 ，face 一，face 一，第一个面可以吧？
这个面怎么来绘制？ 在 Three.js 里面有一个 face face 三，face 三代表的绘制的是三角形面。 这个构造函数构造出来的是一个三角形面。 回过头来看一下这个构造函数，一个三角形面。
## 然后它里面有一些参数，可以看一下参数前三个参数是三个顶点的索引值啊
通过哪三个顶点构造出一个面？
## 然后第四个参数是一个呃法向量，法向量就是垂直于这个面的一个法向量，垂直于这个面的一个法向量
## 然后第四个参数，第四第五个参数，是这个面的一个颜色值，颜色值
那后面这几个都可以可传可不传的，可以吧？ 那前面这三个顶点是必须要传的。 那先传递这三个顶点，可以吧？ three点face三，f a c e三，然后把这三个顶点传进去。
## 然后我说这个三个顶点应该是
逆时针的形式？ 逆时针才能看到正面？ 逆时针的话，这是 P 零，这是 P 一？ 这是 P 一，P 一，然后这是 P 二，这是 P 三，P P 三。
那我逆时针的话，是不是 P 零、P 三、P 二，或者是 P 零、P 二、P 一、P 零、P 三、P 二？ 这样来绘制，自己随便来绘，自己你自己来写，可以吧？ 从哪个点开始？ 逆时针的一个顺序。
那这样吧，P 零、P 三、P 二。 可以吧？ 第一个面 P 零、P 三、P 二，然后再绘制一个面，Face 二等于 new 一个 three 点 Face 三 P 零。 这回，逆时针，再逆时针，下一个，逆时针 P 零、P A 三、P 二完事儿了。
P 零、P 二、P 一？ P 零、P 二、P 一、P 零、P 二、P 一，可以吗？
## 然后是
现在接下来是不是应该把这个面也push到的Geometry当中去？ 点Face点Push，Face一，Face二？ OK，然后现在来看一下，看一下的这个啊图形，右键审查一下元素，然后好像有一些，我这边旋转了？ 我不让它旋转，我现在不让它旋转，刷新。
不让它旋转，报了个错？ 他说这个 Victor Victor 我传的不对，我看一下，Victor 三，传递三个值？ 三个顶点，是我这个顶点写错了吗？ 看一下，Victor Vector 没有问题？
来看一下，Vertex，这样打印一下 Geometry，看一下 Geometry 里面有没有有什么东西，可以吧？ Geometry 里面是不是想要的？ 这个顶点和面都已经铺设进去了，Console 点 Log 一下。 Geo geometry,可以吧？
过了，看一下刷新，在上面？ 这儿，geometry geometry里面face face里面还有顶点？ 顶点已经加进去了。
## 然后每个看，face两个顶点是不是都进去了？
两个顶点，每两两个面都已经完事儿了？ 那下面这个报的是什么？ 看过来，它下面这个。 说这个缓冲区 copy ray，那也就是说这个顶点这块儿有问题。
这里，是这里，这里的问题，这里什么问题？ 来说一下这个 face 三。 刚才看到这个 face 三这个构造函数，他说传的是什么？ 传的是顶点的索引值，不是顶点？
所以，这里面应该传索引值。 那索引值的话，这块是不是应该是零三二？ 零二一？ 是这样的吧？
下面分析。 这回来看一下，刷新，是不是可以了？
## 然后，但是现在看到比较大，为什么比较大？
来说一下，这是因为这个相机的问题。 相机是一个透视投影的相机？ 透视投影相机它有个特点，就是，物体离你近，离你的离你越近，你看到物体越大？ 那可以看一下，现在这个相机在十的一个位置？
Z轴出来十的一个位置，那它能看到的是一到一千的一个大小。 那我这个物体？ 物体是在零零的位置？ 那距离相机是十个单位？
十个单位，你可以认为十像素？ 那，这个物体，这个面，这个平面，平面距离它十像素，是不是比较近？ 那你可以远一点，是不是就可以了？ 远一点，再看一下，远一点，再再远一点。
刷新，是不是出来了？ 但是你发现这回是一半儿？ 为什么一半儿？ 还是因为这个问题，还是这个距离的问题。
我这块儿。 是不是写了一千？ 一千是不是离的零原点有一千啊一千像素的一个距离？ 那是不是我这个物体就在这个远平面上了？
物体在的远平面上了。 那在远平面上可能会有一会有这个看不到的一个啊这个颜色看不到的一个问题，就是这个怎么说？ 有一个面，可能看不到被隐藏掉了，可以吧？ ，因为离它太远了，是不是？
你可以写个九百看一下。 九百，刷新，九百是不是可以？ 在这一块儿，那这样吧，为了不让的这个相机的位置影响看到的一个大小，不让的相机的位置影响所看到的这个物体的一个大小，那怎么办？ 是不是可以把这个相机改成远景相机，把改成一个正交投影的相机？
一个正正视投影的一个相机，正交投影的相机也叫正视投影相机。 那是不是这个正交投影相机应该是 orth 这怎么读的？ o r t h o j r a p p h i c 吧？ 看过看一下，去看一下这个正交投影，看一下这相机？
应该是在相机的位置。 ，相机？ 没在这儿？ 往上去，它应该在上面，在这里。
o r t h 我直接复制了。 ！ 复制一下吧，这吧，Ctrl C一下，然后在这里面直接用这个正交投影了，可以吧？ 这正交相机，然后正交相机里面传参数和透视相机传参数不一样。
正交相机传参数，第一个参数应该是这个左平面的一个距离？ 左平面的位置，左平面的一个位置。 那左平面我希望让一希望它在这个我的页面的左边？ 左侧，那就是它的一个宽度除一个二，然后负的值，负的值。
因为这个画布的中心点为零零点，可以吧？ 画布的中心点为零零点，然后右平面的一个距离右右侧是正的，右侧正，左侧为负，除以二，然后再接着上面的，上面为正，下面为负？ Inner height除以二，负的 in window 点，inner height除以二，可以吧？
## 然后再接着近平面距离远平面距离来个十一千，可以吧？
十一千。
## 然后这回的话，我这块不管我的相机设置多远，例如十，它的大小是不变的啊
这块十也不行，十又重合了，一百吧。 刷新，是不是可以？ 不管移动平移多少，你看我写到八百六百吧，它的大小还是不变的？ ，这就是正交投影。
OK，那先写在这儿，可以吧？ 现在是不是出来了？ 这个平面已经出来了？ 我可以让它进行一个旋转。
我让它沿着 Y 轴进行旋转吧。 可以看一下，刷新，沿着 Y 轴进行旋转，旋转。
## 然后你发现背面看不到了？
那如果想要看到背面怎么办？ 看到背面怎么办？ 可以在材质这一部分，在材质里面添加一个属性叫 Side 的这个属性。 这个 Side 的这个属性它有三个值，它默认值是这个 Font Size ，three 点 Font，它默认值是 F O NT Font Size Side。
代表是前面，刷新一下，它是一样的？ 它是一样的。 看一下，不错，我把下面这个 console.log 去掉，要不然的控制台都是东西？ side ，我 front front side 吗？
看一下，是不是叫 front side？ 回过头来看一下 material 材质，在这儿材质里面有个 side，找一下这里 side ，front side ，front side f r o n t。 它 front 题 front side 刷新，这位是不是可以？
## 然后它是一样的啊
## 然后它默认是这个值
还有一个值叫 back side b a c k b a c k 叫背面？ 刷新一下，你可以看一下。 那也就是正面看不到，只能显示背面，就是渲染背面？
## 然后它还有一个值叫 double side b u u b l e side，代表是双面，两面，就是正面也可以看到，背面也可以看到，就是正面反面都需要渲染
可以吧？ 现在是不是可以看到？
## 然后再接着往下，再接着往下，再回过头来说一下 geometry
打印一下 geometry，你可以看到 geometry 里面还有什么参数？ geometry 里面 face，其实每一个 face，刚才是不是说构建每个面的时候，它还可以传递 color 值，还可以传递法向量的值？ ，那这个是可以来写的。 那这个，刚才是不是用了三个顶点？
三个顶点可以绘制出一个面？ 那也可以用法向量进行一个绘制面，都可以，你用什么都可以，可以吧？ 一会儿用法向量绘制一下。 那现在先用这个点，然后把 color 先用一下，可以吧？
先把这个 color 值，就每个面的一个颜色，我给它修改一下。 每个面颜色修改怎么修改？ 是不是就需要给每个面都加上一个 color 值？ 那来 face 一点 color，可以通过这种形式，这种形式去给它添加 color 值。
你也可以在构造函数里面。 写上第四个、第五个参数？ 第五个参数，来，有一个，它应该是一个 color？ 那这个 color 在 three 点 js 里面也有这样的一个构造函数，是 color 这样构造函数，然后里面就可以传递的一个颜色值。
## 然后这个颜色值你可以传递十六进制的数，你也可以传递 RGB 值，可以吧？
都可以，你传递什么值都可以。 你还可以传递这样的一个英文单词 red，都是可以的，可以吧？ OK，那先传一个十六进制的一个数。 这是红色，可以吧？
第一个面是红色。
## 然后来第二个面，face二点color等于你有一个three点color
## 然后第二个面来一个绿色吧，零零ff零零，可以吧？
OK，然后看一下，刷新，你发现没有作用上？
## 然后你看一下JavaScript里面face里面，face里面color我确实给它赋值上了？
但是它为什么没有作用上？ ，再接着来说。 为什么没有复制上？ 这是因为材质的一个问题。
材质，看一下材质身上是不是有 color？ 材质身上有 color。 其实默认的，默认的材质，如果你直接给它 color 的话，它就会按照材质这个颜色进行绘制。 那有会说，那我说我如果不给它 color ？
材质不给它 color，它会不会按照它的那个每个面的 color ？ ，发现现在刷新页面，你发现没有？ 也就是说，默认的它不默认的这个材质。 其实，默认的这个材质，它有个 color 值，它的 color 值是白色的，就是 f f f，零 x f f f 都是 f，代表是白色的。
那不想用到这个材质的默认的这个值怎么办？ 可以给材质添加一个属性。 回过头来再看一下，材质添加一个属性叫 vertex color，vertex colors 代表的是代表的是否使用顶点着色，它代表的是否使用顶点着色。 就是说，刚才啊设置这个颜色，其实都属于这个顶点或者是面的一个颜色？
都属于着色器里面的一个颜色。 所以，就需要给它通过调用这样的一个属性来设置。 来设置一下这样的属性，只这个属性它默认是这个 no colors，代表的是不使用顶点着色，不使用顶点着色。 那如果想要去使用顶点着色，或者是想要去使用面的一个着色的话，就可以。
使用这两个值，它有两个值。 第一个值叫 three 点 vertex colors，代表的是使用每个顶点的一个着色，每个顶点的一个颜色进行着色，可以吧？
## 然后如果要用这个 three 点 face colors 的话，它是代表的是使用呃面的一个颜色面着色啊面面的一个颜色进行着色
那现在是不是给面设置的颜色？ 那所以这块就可以设置这个 three face color。 Three,看一下吧。 ，three face colors。
这回来看一下，刷新一下。 ，刷新一下这个页面，你发现是不是就作用上了？ 这样就作用上了。
## 然后，再来来说一下，你设置这个属性，它只能代表的是，到底是否使用这个顶点着色？
顶点有颜色的话，到底是否使用这个顶点着色？ 但是它不会影响你这个材质里面的颜色。 例如，我材质里面给它添加一个颜色，color。 CC OL R color. 我给它添加一个颜色，这个颜色是什么？
零 F 啊零 FF 零零吧，红色可以吗？ 红色。
## 然后刷新一下，你会发现它只有红色存在？
绿色没有存在，这是为什么？ 这是因为它会把材质的颜色和这个顶点的一个颜色进行一个叠加，叠加之后啊去显示相应的一个颜色。 它俩一叠加，看一下，红色和红色叠加还是红色？ 但是红色和绿色叠加？
它就是抵消掉了零和 F，抵消掉了，可以吧？ 它就变成零了，就变成黑色了？ 那这是为什么会这样？ ，注意它的一个颜色，可以吧？
那如果想要只用这个顶点着色的话，就不用添加这个 color 这个颜色了。 OK 吧？ 那现在是不是都知道这个这是怎么回事了？ 现在这 color 每个面的 color 已经设置完了，接下来还可以设置每个顶点的一个 color 值，一个颜色值。
例如，我给每个顶点添加一个颜色值，p零点color，p零点color等于用一个three点，或者我直接copy过来吧。 ，第一个值，第一个颜色值为红色，第二个颜色值直接copy，第二个顶点颜色值为绿色，ff，第三个顶点着色值，顶点颜色值。 为蓝色，ff，然后第四个顶点颜色值为黄色，可以吧？
## 然后可以看，现在刷新一下，你发现还是用面的？
那接下来用一下顶点的顶点的话，这块这个值就需要改成 vertex，v e r t e x？ vertex color，这回刷新一下，好像没有。 作用？ 看一下，每个顶点是否有这个颜色值？
每个顶点有颜色值？ 回过头来看一下这个值，vertex colors？ 要设置它，Ctrl C一下，来看一下，Ctrl V。 ，接回来看一下，刷新，发现没有作用上？
为什么没有作用上？ ，是看到现在展示的是不是面的一个颜色值？ 我把面的注释掉，可以吧？ 我不让它面间先加这个颜色。
发现现在还是没有作用上？ 这是为什么？ 回过头来看一下，这个每个面，每个面里面的，这个 vertex colors，看一下，每个面里面，刚才是不是说每个面需要一个颜色？ 这个颜色你可以设置。
## 然后再回过头来看一下 face 这个面，face 这个面，face 三这个面，faces，face 三
这个面，其实刚才看到这个，你看这个文档，其实能看出来。 他说这个 color 可以看，这个 color 如果只传一个矢量的话，一个 color 值的话，它代表的是这个面的一个颜色值。 那还可以传递三个参数，三个矢量。 传入三个矢量的话，代表的是，它代表的就是，每一个顶点每一个顶点的一个颜色值了，可以吧？
那也就是说，顶点的颜色值不可以这样来设置。 可以吧？ 顶点颜色值不可以这样来设置！ 顶点颜色值要怎么来设置？
可以，写在 face 里面？ face color 里面，给它写上三个，写成一个数组的一个形式。
## 然后它这个数组里面有三个颜色值，可以吧？
把这三个颜色值给它拿过来，一个面三个顶点？
## 然后把这个值拿过来，应该是 p 零 p 三？
p 三这个是 p 三。
## 然后P一，这样可以吧？
## 然后再接着下面这个也是P零，P零，然后P二，P一？
P二，P一。 P一没问题，OK。 现在下面分析，现在下面分析，我刷新，好像没有出现。 我看一下，这颜色怎么没有出现？
Double side colors没问题。 下面分析，是不是旋转的一个原因？ 可以看一下，我不让它旋转，你看一下，刷新，发现看不到？ 看不到，来让它旋转一下，看一下吧。
旋转，下面分析这个。 face，每个面每个面里面color值确实有这样的一个color值？
## 然后这个color值看一下，是不是传递的还是不对？
他说包传入的包含三个矢量的一个队列，现在确实包含了三个矢量？ 三个color？ 三个color，但它为什么没有作用上？ 回过头来再看一下吧，这个color是不是这么来设置的？
好像确实这么来设置的，但是我这个面怎么没有出现？ 颜色好像有点问题吗？ 看一下，这样我让我的这个背景颜色，我先把我的这个页面的背景颜色取消掉。 页面的背景颜色，那页面的背景颜色如何取消？
是不是可以用 renderer 啊清理颜色的一个 set clear color 方法来来？ 写？ Clear color，来个零x f f f f f f，来吧。 用白色的给它填充，然后发现这个物体变成黑色了？
它是黑色，它为什么是黑色了？ 看过了，回过头来看一下。 这个颜色修改一下吧。 这个颜色看一下，f f color，刷新，好像还。
没有什么影响，是不是？ 看一下每个面的一个颜色，可以看一下我这块儿，如果再改成 face colors， face color， face color， c o l o r s colors，刷新，是 face colors 吗？ 看一下，回过头来看一下，这应该设置的是什么？ 往下 face colors 没问题？
但它现在颜色不对？ 来说一下，这是为什么不对？ 我就不在这试了？ 不来试了。
其实这块不对是有原因的。 刷新，为什么会这样？ ，就是因为这个，如果你要设置 face colors 的话，face colors 的话，它会去取这个 face 每个 faces 看，每个面里面的每个面里面的 color 这个值，那每个面里面的 color 这个值。 那每个面这个 color 值如果是一个数组，是不是觉得它应该代表是顶点着色？
那顶点着色的话，如果你这块要是改成顶点着色了，改成 vertex color 了，vertex colors 了，它会通过哪里去取？ 它会通过下面这个还是每个面的 vertex colors 这个数组里面去取？ 那如果想要去按照顶点进行一个着色的话，就需要往这个里面去传，可以吧？ vertex colors 里面去传，那这块就需要。
传递的是 vertex colors ，这块儿应该是 v e r t vertex colors 这个属性，往里添加这样的一个一个颜色，刷新。 这回是不是发现它变化了？ 这样的话，要发现它变化了。 这就是这个顶点颜色的一个问题，顶点颜色的一个问题。
那这种形式你可以这样来写，还有一种方式可以写在哪儿？ 还有一种方式可以写在这个构造函数里面，因为构造函数里面的话，它会判断你第。 五个参数到底是这个数组还是一个矢量？ 一个 color 值，如果是一个数组的话，它会给你放到 vertex color 里面。
不信，可以看一下。 ，第二个值来个 none，第二个值是法向量？ 法向量一会儿再说，先把这个值传进去，可以吧？ 这是第第五个值，第五个值传进去，然后这个也给它来一个，然后第五个值传进去，Control C 一下。
Ctrl V一下，然后把这块儿注释一下，可以把 vertex color 注释一下。 刷新一下，你发现是一样的？
## 然后可以看一下，你可以看一下 faces 里面每一个页面里面，你可以看一下刚才添加那个 color 它放在哪儿了，是不是放在 vertex colors 里了？
所以，这个 color ，这个 color 可以看，face 里面的 face 三里面的这个 color 它只能传递一个 color 值，可以看到吗？ 因为它只只是一个对象，单纯的一个对象，它只能传递一个 color 值。 而的 vertex color 代表是每一个顶点的一个颜色值，可以吧？ 每个顶点的颜色值，那它里面就应该是 push 的是每个顶点的一个颜色值，可以吧？
这就是 geometry 里面的这个 face 的问题，face 的问题。 但如果，如果你要想要构造出一个立方体的话，是不是就需要有六个这样的一个面？ 六个这样的一个面，就六个这样的一个面，这样两个三角形面组成的一个面，那。 一共应该有十二个三角形面？
十二个三角形面组成这样的一个立方体。 那十二个三角形面你就自己来绘制一下？ 那我可以再接着绘制，来，我再写一个吧，握一个，握一个，再来一个侧面的，可以吗？ 侧面的，左侧的吧，左侧的，或者是右侧的，左侧、右侧、右侧都行。
那左侧和右侧的话，它是不是就是深度的问题了？ z轴，来。 来个P四等于three点vector三，然后右侧的话，那这样吧，右侧的话，它应该是往里去了？ 应该基于这四个顶点，下面分析，这四个顶点往里去了？
画一下这个，画一下，是不是这样的？
## 然后再来
往上移一点，这是差不多？
## 然后再画一条线，画这个面可以吧？
这个面的话，这是P一P二，然后这是P四，这是P四，这是P四。 或者是下面是P四都可以。 这样吧，还是画右侧面吧，连着行吗？ 零一二三，然后往里面四五六七，可以吧？
这样吧，那这样把这个放都取消一下，然后这里来往这儿画，往这儿画，往这儿画，可以吧？ 这样的一个面。
## 然后这是P三？
这是三，这是P三，哎P三。
## 然后我希望这块是P四，然后这是P五，P五可以吧？
那这块这个P四是不是就跟P三是z轴不一样？ 那来P四和P三的z轴不一样，那z轴是不是往里去了？ 往里去了，来个负的一百吧，可以吧？ 我一个P五。
等于 new一个 three 点 vector 三，然后 p 五 p 五和谁一样？ 来回过头来看 p 五是不是和 p 零是一样的？ 只不过 z 轴不一样。 来 p 五和 p 零 z 轴不一样，哪去了？
这儿负一半，一半，然后负一半？ OK，然后再接着创造 face 三第三个面。 第三个面，第二 face 三，OK。 第三个面，来第三个面是这个面？
来画一下，画一条线，画一条线。 那是不是 P 三开始？ P 三，逆时针，逆时针，逆时针怎么来？ P 三 P 五 P 四？
P 三 P 零 P 五 P 三 P 五 P 四 P 三 P 三五四？
## 然后，one一个face四，你有一个three点face四，然后三零五？
## 然后把这color直接给它传进去吧，传一个color值
来，你有一个，有一个，n e w，three点color。 零x ff 零，可以吧？
## 然后上面这个？
你有一个 three 点 color，来个零x 零零ff 零，可以吧？ 下面分析，把这几个面都铺设进去，face三，face四？ 都 color 铺设进去。 这回看一下，刷新。
## 然后face四看一下，我这是不是哪块写错了？
这是face三，三角形面刷新，three点face三大写的。 OK，刷新，好像进去了？ 看不到那个面是吗？ 下面分析，为什么看不到那面？
可能就是因为这个是一个远景相机的一个问题，是一个不是远景线，是一个正交线投影的一个问题。 因为正交投影的话，它会把。 ，立体立方体的部分，给你投射过来？ 看一下，怎么回事？
来，四五，我是不是都已经完事儿了？ ，我这没有顶点没有铺置进去，刚才可能是顶点的问题，顶点要铺置进去？ 这回看一下，是不是出来了？ 顶点，这回出来了吧？
看一下，可以吧？ 现在可以看到？
## 然后它的旋转是啊
按照一定的方向进行旋转的？ 旋到一定程度的时候，它又反向那样的旋转，这样的旋转可以吧？ ，然后这样，这样可，然后有会发现，有的时候它就一半了？ 一半是怎么回事？
也有可能是因为这个问题？ Z轴的一个问题。 那Z轴这样，我给它远一点，远一点。 ，可能就是因为这个相机的一个位置，相机的一个位置，这回是不是可以了？
刚才就是因为相机它是出来一百像素？ 但是我这个面呢也是一百像素吧？ 它是不是与的这个近平面啊啊与的哪个平面？ 看，与的这个近平面又又贴上了吧？
又贴上了，所以才会这样的。 现在是不是好了？ 现在可以了，现在没有那个效果了？ OK吧，这就是这个，geometry几何体，几何体。
其实可以通过这个geometry来构造出所有你希你想要的一个几何体？ 你希望要的几何体。 那好，那本堂课就讲到这儿，可以吧？ 下一堂课去讲一下，去讲一下three.js里面封装的它封装好的一些几何体，怎么来使用，可以吧？
其实使用方法都是比较简单的，直接看一下它的文档就可以了，可以吧？ 那好，本堂课就先到这儿，下堂课再见，拜。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-threejs-master/frontend-threejs-master/lesson1/demo/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
</head>
<body>
   <script src="../three.js"></script>
   <script>
       var scene = new THREE.Scene();
    //    var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 1000);
       var renderer = new THREE.WebGLRenderer();
       renderer.setSize(window.innerWidth, window.innerHeight)
       document.body.appendChild(renderer.domElement);
   //     var geometry = new THREE.BoxGeometry(1, 1, 1);
   //     var material = new THREE.MeshBasicMaterial({ color: 0x00ff00});
   //  //    var cube = new THREE.Mesh(geometry, material);
   //  //    scene.add(cube);
    
   //  //     camera.position.z = 10;
       
   //  //     function animate() {
   //  //         requestAnimationFrame(animate);
   //  //         cube.rotation.x += 0.01;
   //  //         cube.rotation.y += 0.01;
   //  //         //
   //  //         renderer.render(scene, camera);
   //  //     }
   //  //     animate();
   //  // Create cube camera
   //      var cubeCamera = new THREE.CubeCamera( 1, 100000, 128 );
   //      scene.add( cubeCamera );

   //      // Create car
   //      var chromeMaterial = new THREE.MeshLambertMaterial( { color: 0xffffff, envMap: cubeCamera.renderTarget } );
   //      var car = new THREE.Mesh( geometry, chromeMaterial );
   //      scene.add( car );

   //      // Update the render target cube
   //      car.setVisible( false );
   //      cubeCamera.position.copy( car.position );
   //      cubeCamera.update( renderer, scene );

        // Render the scene
      //   car.setVisible( true );
      //   renderer.render( scene, camera );
      var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 1000);
      var geometry = new THREE.Geometry();
      console.log(camera)
      camera.position.z = 100;
      geometry.vertices.push(
         new THREE.Vector3( -10,  10, 0 ),
         new THREE.Vector3( -10, -10, 0 ),
         new THREE.Vector3(  10, -10, 0 )
      );
      var face = new THREE.Face3( 0, 1, 2 );
      face.vertexColors = [new THREE.Color(0xf00000), new THREE.Color(0x0000ff), new THREE.Color(0x00ff00)];
      geometry.faces.push(  face );
      console.log(geometry);
      var material = new THREE.MeshBasicMaterial({vertexColors: THREE.VertexColors})
      var cube = new THREE.Mesh(geometry, material);
      scene.add(cube)
      renderer.render( scene, camera );
   </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson4.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>几何体-自定义几何体</title>
</head>
<body>
    <script src="./three.js"></script>
    <script>
        // 创建场景
        var scene = new THREE.Scene();
        // 创建相机   远景相机  和 正交相机
        var camera = new THREE.OrthographicCamera(- window.innerWidth / 2, window.innerWidth / 2, window.innerHeight / 2, -window.innerHeight / 2, 10, 1000);
        // 渲染器 
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setClearColor(0xffffff);
        document.body.appendChild(renderer.domElement);
        // 创建几何体
        var geometry = new THREE.Geometry();
        var p0 = new THREE.Vector3(-100, 100, 0);
        var p1 = new THREE.Vector3(100, 100, 0);
        var p2 = new THREE.Vector3(100, -100, 0);
        var p3 = new THREE.Vector3(-100, -100, 0);
        var p4 = new THREE.Vector3(-100, -100, -100);
        var p5 = new THREE.Vector3(-100, 100, -100);
        // p0.color = new THREE.Color(0xff0000);
        // p1.color = new THREE.Color(0x00ff00);
        // p2.color = new THREE.Color(0x0000ff);
        // p3.color = new THREE.Color(0xffff00);
        geometry.vertices.push(p0, p1, p2, p3, p4, p5);
        var face1 = new THREE.Face3(0, 3, 2, null, [new THREE.Color(0xff0000),new THREE.Color(0xff00), new THREE.Color(0x00ff00)]);
        var face2 = new THREE.Face3(0, 2, 1, null, [new THREE.Color(0xff0000), new THREE.Color(0x0000ff), new THREE.Color(0x00ff00)] );
        var face3 = new THREE.Face3(3, 5, 4, null, new THREE.Color(0x00ff00));
        var face4 = new THREE.Face3(3, 0, 5, null, new THREE.Color(0xff0000));
        // face1.vertexColors = [new THREE.Color(0xff0000),new THREE.Color(0xff00), new THREE.Color(0x00ff00)];
        // face2.vertexColors = [new THREE.Color(0xff0000), new THREE.Color(0x0000ff), new THREE.Color(0x00ff00)];
        geometry.faces.push(face1, face2, face3, face4);
        console.log(geometry)
        // 材质
        // color: 0xffffff
        var material = new THREE.MeshBasicMaterial( { vertexColors: THREE.VertexColors, side: THREE.DoubleSide} );
        var cube = new THREE.Mesh( geometry, material );
        scene.add(cube);
        camera.position.z = 500;
     
        function animate() {
            // console.log(cube);
            requestAnimationFrame(animate);
            // cube.rotation.x += 0.01;
            cube.rotation.y += 0.01;
            renderer.render(scene, camera);
        }
        animate()

    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson/lesson4.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>几何体-自定义几何体</title>
</head>
<body>
    <script src="./three.js"></script>
    <script>
        // 创建场景
        var scene = new THREE.Scene();
        // 创建相机   远景相机  和 正交相机
        var camera = new THREE.OrthographicCamera(- window.innerWidth / 2, window.innerWidth / 2, window.innerHeight / 2, -window.innerHeight / 2, 10, 1000);
        // 渲染器 
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setClearColor(0xffffff);
        document.body.appendChild(renderer.domElement);
        // 创建几何体
        var geometry = new THREE.Geometry();
        var p0 = new THREE.Vector3(-100, 100, 0);
        var p1 = new THREE.Vector3(100, 100, 0);
        var p2 = new THREE.Vector3(100, -100, 0);
        var p3 = new THREE.Vector3(-100, -100, 0);
        var p4 = new THREE.Vector3(-100, -100, -100);
        var p5 = new THREE.Vector3(-100, 100, -100);
        // p0.color = new THREE.Color(0xff0000);
        // p1.color = new THREE.Color(0x00ff00);
        // p2.color = new THREE.Color(0x0000ff);
        // p3.color = new THREE.Color(0xffff00);
        geometry.vertices.push(p0, p1, p2, p3, p4, p5);
        var face1 = new THREE.Face3(0, 3, 2, null, [new THREE.Color(0xff0000),new THREE.Color(0xff00), new THREE.Color(0x00ff00)]);
        var face2 = new THREE.Face3(0, 2, 1, null, [new THREE.Color(0xff0000), new THREE.Color(0x0000ff), new THREE.Color(0x00ff00)] );
        var face3 = new THREE.Face3(3, 5, 4, null, new THREE.Color(0x00ff00));
        var face4 = new THREE.Face3(3, 0, 5, null, new THREE.Color(0xff0000));
        // face1.vertexColors = [new THREE.Color(0xff0000),new THREE.Color(0xff00), new THREE.Color(0x00ff00)];
        // face2.vertexColors = [new THREE.Color(0xff0000), new THREE.Color(0x0000ff), new THREE.Color(0x00ff00)];
        geometry.faces.push(face1, face2, face3, face4);
        console.log(geometry)
        // 材质
        // color: 0xffffff
        var material = new THREE.MeshBasicMaterial( { vertexColors: THREE.VertexColors, side: THREE.DoubleSide} );
        var cube = new THREE.Mesh( geometry, material );
        scene.add(cube);
        camera.position.z = 500;
     
        function animate() {
            // console.log(cube);
            requestAnimationFrame(animate);
            // cube.rotation.x += 0.01;
            cube.rotation.y += 0.01;
            renderer.render(scene, camera);
        }
        animate()

    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson7-6.html`**

```markup


<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>聚光灯</title>
</head>
<body>
    <script src="./three.js"></script>
    <script>
        var clipPlane = [
            // 延yoz平面切割
            new THREE.Plane(new THREE.Vector3(1, 0, 0), 0),
            new THREE.Plane(new THREE.Vector3(0, -1, 0), 0),
            new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
        ];
        var scene = null;
        var camera = null;
        var renderer = null;
        var sphere = null;
        var light = null;
        var rectLight = null;
        // 初始化函数
        function init () {
            // 场景
            scene = new THREE.Scene();
            // 相机
            camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 10, 1000);
            camera.position.z = 100;
            // camera.position.y = -50;
            // camera.position.y = -10;
            // 渲染器
            renderer = new THREE.WebGLRenderer();
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.localClippingEnabled = true;
            // renderer.setClearColor(0xffffff);
            // 渲染器允许渲染阴影
            renderer.shadowMap.enabled = true;
            document.body.appendChild(renderer.domElement);
            // 创建几何体
            sphere = createSphereGeometry(10, 0x00ffff);
            // 物体和灯光允许生成阴影
            sphere.castShadow = true; 
            sphere.position.set(-10, 0, -10)
            scene.add(sphere);
            // 添加环境光
            // var ambientLight = new THREE.AmbientLight( 0xffffff, 1 ); // soft white light
            // scene.add(ambientLight);
            // // 添加点光源
            // light = new THREE.PointLight(0xffffff, 1, 100 );
            // light.position.set( 50, 0, 0 );
            // // 给点光源的位置添加几何体
            // var lightSphere = createSphereGeometry(1, 0xffffff);
            // light.add(lightSphere);

            // scene.add( light );
            // rectLight = new THREE.RectAreaLight( 0xffffff, 1,  20, 20 );
            // rectLight.position.set( 20, 0, 0 );
            // rectLight.lookAt( 0, 0, 0 );
            // scene.add( rectLight );
            // 添加聚光灯
            var spotLight = new THREE.SpotLight( 0xffffff);
            // 设置聚光灯的位置
            spotLight.position.set( -40, 40, 0 );
            spotLight.castShadow = true;
            spotLight.shadow.mapSize.width = 1024;  // default
            spotLight.shadow.mapSize.height = 1024; // default
            // 
            spotLight.distance = 10000;
            spotLight.angle = Math.PI/3;
            spotLight.penumbra = 0.5;
            spotLight.shadow.camera.near = 10;       // default
            spotLight.shadow.camera.far = 1000;      // default
            spotLight.target = sphere;
            scene.add(spotLight)
            // 接受阴影的物体 需要允许接受阴影 
            var plane = createPlaneGeometry(1000, 1000);
            plane.position.y = -10;
            plane.rotation.x = 90;
            plane.receiveShadow = true;
            scene.add(plane);
            // rectLight.add(plane);
            
            animate();
        }
        //    创建球体
        function createSphereGeometry(radius, color) {
            var sphere = new THREE.SphereBufferGeometry(radius, 30, 30);
            var material = new THREE.MeshStandardMaterial({
                color: new THREE.Color(color),
                side: THREE.DoubleSide,
            });
            var sphere = new THREE.Mesh(sphere, material);
            return sphere;
        }
        function createPlaneGeometry(width, height) {
            var geometry = new THREE.PlaneBufferGeometry( width, height);
            var material = new THREE.MeshPhysicalMaterial( {side: THREE.BackSide, color: 0xdddddd} );
            // var materialBack = new THREE.MeshBasicMaterial({color: 0xff0000});
            var plane = new THREE.Mesh( geometry, material );
            // var planeBack = new THREE.Mesh(geometry, materialBack);
            // plane.add(planeBack);
            return plane;
        }
        // var sphereGeometry = new THREE.SphereBufferGeometry(10, 30, 30);
        var deg = 0;
        // 动画效果
        function animate() {
            requestAnimationFrame(animate);
            deg += 1;
            // camera.position.z = camera.position.z % 100 + 50;
            // camera.position.x = camera.position.x % 
            // camera.rotation.y += 0.1;
            sphere.rotation.y += 0.1;
            // rectLight.position.set(20 * Math.cos(deg * Math.PI / 180), 0, 20 * Math.sin(deg * Math.PI / 180));
            // rectLight.lookAt(0, 0, 0);
            camera.lookAt(new THREE.Vector3(0, 0, 0));
            renderer.render(scene, camera);
        }
        
        init();
    </script>
</body>
</html>
```

---

⬅️ 上一篇：[threejs渲染器补充](4-threejs%E6%B8%B2%E6%9F%93%E5%99%A8%E8%A1%A5%E5%85%85.md) ｜ 下一篇：[2-three.js-几何体（二）](5-2-three.js-%E5%87%A0%E4%BD%95%E4%BD%93%EF%BC%88%E4%BA%8C%EF%BC%89.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
