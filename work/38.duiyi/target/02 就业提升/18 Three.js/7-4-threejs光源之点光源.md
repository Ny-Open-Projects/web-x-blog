# 4-threejs光源之点光源
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 20 分钟 ｜ **篇目**：1463 / 2037

**导语**：Three.js 光源系列——**点光源（PointLight）**：从一点向四周发散的光，就像家里的灯泡。本篇用「月球绕地球转」案例讲透三参数（颜色/强度/距离）的物理含义，顺带搞懂**材质决定高光**（Lambert 无高光 vs Standard 物理渲染）与多光源叠加。

## 本篇路线

- 点光源 = 灯泡/篝火：**一点发光**，参数①颜色 ②强度 ③**距离（光照衰减到 0 的位置）**
- 距离设 0 = **光照永不消失**；设小了物体照不到（物体在衰减半径之外）
- **MeshLambertMaterial 无镜面高光**；要高光换 **MeshStandardMaterial**（基于物理渲染更逼真）
- 动画：点光源绕 Y 轴转——**x = r·cosα，z = r·sinα**（角度制转弧度制）
- 光源位置挂小球（`light.add(sphere)`）；环境光叠加出「暗面也有微光」效果

## 正文

### 一、创建点光源与三参数

把上一课半球光的光源部分换成 `new THREE.PointLight(color, intensity, distance)`。三个参数：**① 光的颜色；② 光照强度；③ 距离——从光源位置到「光照强度衰减为 0」的位置的距离**。类比：灯泡能照满屋子，出屋就看不见了；篝火晚会走远了火光就照不到——**超出了 distance，光就没有作用**。**distance 设 0 表示光永远不会消失（距离无穷大）**，物体在哪都能照到。实验：物体球体半径 10 在原点，光源放 (50,0,0)——距离 50。若 distance 设 1，则以光源为圆心、1 为半径的圆内才有光，物体远在 50 之外自然一片黑。设 50 能看到但偏暗——因为**强度是从光源处向 0 渐变的**，越靠边缘越弱；设 100 就亮多了。

### 二、材质决定高光

案例目标效果里球体有**镜面高光**，测试时却没有——不是光的问题，是**材质**：`MeshLambertMaterial`（网格 Lambert 材质）**没有镜面高光**；换成 **MeshStandardMaterial（标准材质，基于物理渲染 PBR，更接近现实、更逼真）** 高光就出来了。最终效果里「点光源照不到的地方也有一点颜色」——这是**多种光源重叠**产生的：再加一个**环境光 AmbientLight（白色）**放进场景即可。

### 三、月球绕地球：旋转动画

给点光源位置挂一个**小球体代表光源本体**：直接 `light.add(sphere)`（点光源也是 Object3D，可以往里加子对象），不用手动同步坐标。动画在 animate 里改 `light.position`：旋转轨迹在 **XOZ 平面（绕 Y 轴转）**，半径 50（光源初始位置的距离）。设角度 deg 每帧 +1，转成弧度 `deg * Math.PI / 180`，则：**x = 50·Math.cos(弧度)，y = 0，z = 50·Math.sin(弧度)**——做垂线算坐标的初中几何。配色调整：大球（地球）给蓝色、点光源换白色/蓝色试到满意。地球自转：每帧让球体绕 Y 轴 `rotation.y` 递增——position 没动但 rotation 在变，就是自转。最后只剩贴地球纹理的「皮肤」没做（后文纹理课）。

## 本篇要点

- **PointLight(颜色, 强度, 距离)**：distance = 光强衰减到 0 的位置；**设 0 则光永不消失**
- 物体照不亮先查 **distance 是否小于光源到物体的距离**
- **Lambert 材质无镜面高光**；要高光/逼真感用 **MeshStandardMaterial（PBR）**
- 绕 Y 轴圆周运动：**x=r·cosα、z=r·sinα**，角度乘 `Math.PI/180` 转弧度
- **light.add(mesh)** 把代表光源的小球挂进光源；**环境光 + 点光源叠加** = 暗面微光

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来学习一下点光源。 点光源字面上意思就是由一点发出来的一个光源？ 那是不是就可以想象得到，小的时候家里用的那种灯泡？ 那种灯泡，那种灯泡其实就类似于一个点光源？
有一点，散发出来的这样的光线？ 那可以看一个例子，然后最后要实现这样的一个例子，可以看一下，这就是一个类似于。 ，地球绕着太阳转的一，不对，这是应该是太阳绕着地球转，或者是月球绕着地球转的一个效果？ 那最终就要实现这样的一个效果，这样的效果其实就是运用了这个点光源的一个特点，好吧？
那接着来使用一下这个点光源。 那拿到这个代码，还是上一堂课的代码，可以吧？ 看一下上一堂课这个代码，上一堂课就是，这是球，这是半球，半球，半球光？ 是叫半球光吗？
回去看看一眼。 对，半球光？ 那把，这堂课要用点光源？ 那直接把这个光源这一部分啊改成点的一个光源，可以吧？
我把这个测试代码啊复制过来，可以吧？ 其实你发现这些光源它都是一样的？ 你可以看一下，我把这块拿过来，然后我在上面这一部分啊没有用的地方我都给它删一删，可以吧？ 这块删一删先。
OK吧，然后我留一个，一会儿可能会用到一个，我先留一个，留一个环境光可以吧？ 方向光什么的我都不要了，这也不要了。 OK，那现在来看一下，这个点光源它是什么样子的？ ，刷新，好像没有感觉，没有什么太大的一个效果。
但是你仔细看，仔细看它是有效果的，看到了吗？ 仔细看它是有一点点的一个效果的。 那怎么办？ ，可以给它这样。
把它的这个距离啊写大一点，刷新一下。 你发现它的样式是不是就变了？
## 然后这个颜色它是一直在变的？
我每次刷新的话，我的里面的这个球体，我里面的这个球体，它就会发生一些变化？ 因为我这个颜色是随机产生的？ 那这样我把这块，因为这个循环遍历现在是不是已经没用了？ 我现在只需要一个球体就可以了？
那这样。 我在这里就直接创建一个球体，我一个 sphere 等于，new 一个啊 three 点叫什么 sphere three 点 sphere s s p h e r e sphere 啊 buffer memory？ 是它，我直接给它 copy 过来。
## 然后里面传的这个值，我把这个创建球体这里面
改一下，半径 r e r a d i u s，直接传一个，半径吧，可以吧？ r a d i u s，然后分段数自己就给它写死了，可以吧？
## 然后再创建这个材质？
material 等于一个，你有一个 material m e m，你有一个什么模型？ mesh 点 mesh，来还是上一堂课的这个 material 。 直接给它拷贝过来，我直接把这个拷贝过来吧，可以吧？ 直接把它拷贝过来，这个材质，然后可以看一下这个材质里面都有什么东西。
这材质里面就是一个颜色？ 这个颜色我就也给它写死了，可以吧？ 颜色就直接写死了，color 零 x ，来一个什么颜色？ f ，来一个 f f 零零吧，f f 可以吧？
这是什么？ 红色和蓝色结合在一起的一个颜色，是什么颜色？ 一会儿看一下，可以吧？
## 然后后面没有任何的一个效果了？
## 然后再接下来是不是创建一个 mesh？
创建一个 mesh sphere 等于你有一个 m e s h，就是这个网格结构？ 把的这个球体、把的几何体和的材料，不不材料，材质，材质不是材料，材质结合在一起？
## 然后最后返回这个几何体
Sphere,可以吧？ 这是创建一个球体。
## 然后把这个创建球体，我在这里面创建一下
这里已经创建了？ 创建我把这个这个半径也传进去了。
## 然后现在看一下现在的一个效果啊，好像没有任何的一个效果呢
看我看一下，审查一下元素有没有报错？ ，报错了？ 看一下，My is not fun, not fun. 那我是不是就是我这个构造函数写错了？ 应该是 three 点儿？
three 点儿，刷新一下，这回是不是出来了？
## 然后发现现在这个球体是不是出来了？
这是一个红色的一个球体。
## 然后接下来，我先不给它加上这个点光源，然后观察一下它是什么颜色的？
不给它加的话，不给它加光线的话，它是不是就是黑色的？
## 然后接下来就给它加上这个光源，加上这个点光源，然后发现它是不是就变成了这样的一个球体？
这样的一个红色的，然后下面挡住的部分它就是黑色的？
## 然后下面分析这个点光源的一些参数啊
点光源里面要传递三个参数，第一个参数呢就是颜光源的一个颜色？ 这个光的一个颜色。
## 然后第二个参数，它是光照强度，光照强度
第三个参数是这个距离，第三个参数它是一个距离，这个距离表示的是从光源的位置啊到。 某个位置到多远的一个位置？ 光照强度为零的一个位置，可以吧？ 就是说，我的光源的一个位置，它周围多远到多远它能显示出来？
它多远能显示出来？ 就相当于什么？ 可以想象一下，家里那个灯泡，家里灯泡是不是可能就能照照满我的屋子？ 可能出了屋子之外，出了屋子之后。
那个你就看不清了？
## 然后呃，如果这个灯泡没有任何的一个想法的话，可以想象一下，在外面篝火，都参加过篝火晚会？
你可以看一下那个，想象一下篝火晚会。 那篝火晚会它中间是不是架了很多的架了一团火？
## 然后往外走的时候，是不是肯定啊到一定的位置，到一定的距离的时候，我是呃照不到的那个光？
那个光是有一个。 有一个中指的一个位置？ 光照的一个强度为零的一个位置，中指的位置，也就是光照强度为零的那个位置。 也就是说，如果，如果哦超出了这个位置的话，我是不是就看不到了？
我就没有这个光了。 OK，那好，下面分析这个值，这个值如果当你设置为零的时候。 他说的是，如果你设置为零，光永远不会消失。 距离是无穷大的，也就是说，如果你设置这个值为零的时候，我当前这个页面不管是在哪儿，不管是在哪儿，这个物体在哪儿，它都可以照得到，都可以照得到。
## 然后，如果你要是设置一个非零的数的话，它就会根据这个值啊进行这个距离的一个判断？
OK，那可以来设设置一下，看一下。 现在这设置一千？ 一千的话，现在看到的是能看到的？ 从一开始设置，你看，我设置一个一，刷新一下，你发现你看不到了？
为什么看不到了？ 可以画一个图来解释一下。 画图，OK，画个图。 ，我的物体，我的物体应该是在这个几何体在零零的位置？
因为我没有给它移动位置？ 我这块画一个圆心，这个圆心，圆心。 ，就这样吧，可以吧？ ，就这样吧。
这是一个圆心，然后圆心是在零零那个位置？
## 然后再接下来设置的这个呃设置的光源，光源是不是在五十五十的位置？
那我这样吧，我不设置五十五十了，我设置成这个沿x轴的，行吧？ 五十零零。
## 然后看一下现在的一个效果，五十零零刷新你也是看不到的？
来是。 找一下五十零零那个位置，也就是说我的光源应该在这儿？ 可能在这儿。 我这个半径是多少？
半径是十？ ，那好，那现在我的这个位置？ 看一下，这个位置圆心的位置是我这个球体圆心的位置到我的光源的距离，它是五十像素？ 这是五十，不能说五十像素，就是五十这个单位距离？
五十单位距离。
## 然后，我的光照，我的高光照强度
到一的时候，是不是我这块设置一？ 也就是说，我的光照到一的时候，它就是，到一的时候，它应该就看不到了？ 再往后就看不到了？ 只有在一的时候，这个以一为半径画一个圆儿，然后谁是圆心？
是的光照是一个圆心，以一为半径画圆儿，然后这是一个一，然后这个区间我是可以看到这个光的，这个区间这个光是有作用的。 那除了这个区间之外？ 我的光是没有作用的。 那这样一看来，这个物体离我的光是不是很远？
那是不是就看不到了？ 所以，必须要设置这个光照的一个强度，这个光照可以可见的一个距离要设置大于五十，才可以看到？ 才可以作用上。 所以这里面给它设置一个五十，再看一下。
设置五十的时候，刷新，设置五十的时候，你发现这块还是有一点点变化的，但是它的一个亮度并不是很亮？ 看到了吗？ 这块还是有一点点的一个颜色的？ 为什么会这样？
刚才是不是说这一块儿这个距离？ 来，这个距离代表的是什么？ 代表的是光照强度由一到零的一个范围？ 这是强度，也就是强弱程度。
这是强度，从一到零的一个渐变？ 一个渐变。 那好，也就是到零的时候，我这个光照强度为零了，我是不是就是没有这样的一个光了？ 光照强度度为零的时候，我就没有这样的光了。
那中间一点点渐变过来的时候，那这块的强度是不是比这部分的，比光源的起始位置的强度要低很多？ 那这样一来，那这样一来，这块看到的是不是就比较暗了？ 这块比较暗了。 那再给它设置大一点，是不是就比较好，就好一点？
来设置一个一百，设置一个一百，再看是不是就会啊会有这样的一个样式？ 它的强度会比零会大？ OK，那这块儿这块儿就是这个光照强度啊渐变的一个问题。 这里OK，这是这个点光源设置的一个设置的一个效果？
## 然后接下来就来实现一下最终要实现的这个效果
就是这样的一个月球绕着地球旋转的一个效果？
## 然后可能有就说：“，为什么你这个呃你的这个几何体，你的几何体照到的这个光源照到几何体身上的时候，它有一个高光的一个效果，看到了吗？
它有一个高光的一个效果？ 那我刚才我在写这个，在做这个测试的时候，是不是没有这样的一个效果？ 那怎么办？ 告诉这是怎么回事？
这是因为使用的材质是不一样的。 ” ，材质是不一样的。 我这里使用的材质是什么？ 这里使用材质是不是这种？
这种是这叫什么材质？ 过来看一下，看一下的材质。 ，这个材质是网格的一个材质？ Lambert 网格材质，它是没有镜面高光的？
那如果想要那种镜面高光的一个效果的话，可以找一个材质，找一个有镜面高光的一个材质。 那可以看一下，我用的那个材质是这个 standard，这个 standard，它代表是一个标准的一个材质，它是基于物理渲染的，基于物理渲染的，那它会更加接近于，更加接近于现实生活中的一个样式，更加的逼真一点，可以吧？ 那就直接用这个材质就可以了，好吧？ 用一下这个材质，再过来看一下，刷新，刷新，你发发现就有了？
这回就有了，OK。 那好，那再接着来实现最终要实现这个效果吧。 你看这个效果，可以看一下这个效果，你会发现后面，不不仅点光源所照的位置，你可以看到这个看到这个物体？ 这个颜色可以渲染出来，那其他位置你也可以渲染一定的颜色，只不过它有一个它的这个颜色啊和的点光源照射的这个颜色不一样？
会有一点点区别。 那这个区别是怎么出现的？ 这是因为两种光啊重叠出现的，多种光源重重叠而出产生的。 那怎么样能产生这样的一个效果？
刚才是不是说了多种光源重叠？ 那是不是就可以再加一个光源？ 那加一个什么光？ 是不是就可以加一个环境光？
来加一个环境光。 那把环境光放在这儿，可以吧？
## 然后环境光用这个白色的吧，可以吧？
白色的。
## 然后把环境光 a m a m b i
e n t？ 环境光，然后把这个环境光放进去，e n e 点 i d，把这个环境光放进去，可以吧？ 放到的场景里面去。
## 然后现在看一下效果，刷新一下，刷新，是不是出来了？
## 然后这个效果出来了
## 然后我让背景颜色啊变化一下，背景颜色让它变成这个黑色的
那我把这个 clear color 去掉，是不是就可以了？ 现在是这样的。
## 然后接下来是不是应该由我这个呃？
在我点光源的位置，还应该有一个几何体？ 一个球体代表的是这个光源？ 那怎么来做？ 我是不是就需要再创建一个几何体？
来，再创建一个几何体。 我这块儿都写一点注释，这里都写一点注释。 这里这是创建观察，创建几何体？ 这是几何体，然后下面。
这是添加，环境光。 OK，好，这是添加点光源，添加点光光源。
## 然后再接下来，是要添加什么了？
再给点光源的位置，给点光源的位置，给点光源的位置添加几何体？ 位置添加几何体，如何给点光源的位置添加几何体？ 我是不是首先需要创建这样的一个几何体？ 创建几何体，先创建一个几何体 light sphere，可以吧？
## 然后来一个呃 create sphere geometry，来一个多少？
一吧，可以吧？ 小一点。
## 然后再接着，是不是应该给它来一个这个？
再给它来什么？ 需要再给它来，给它换一个位置？ 它的位置应该放在 light 里面？ 那放在 light 里面，一种方式，一种方式，直接设置它的一个位置，然后把它添加到的场景里面去？
还有一种方式是什么？ 直接，在 light 里面添加，在 light 里面，在这个灯，这个点。 点光源里面添加的这个几何体，调一个 at sphere 就可以了。 现在来看一下，刷新，不是这个，刷新，出来了吧？
可以看到吧，在这儿？
## 然后接下来是不是希望让它有个动画的一个效果？
动画效果怎么来写？ 是不是应该在这个 animate 里面？ 每次动态的去修改它的一个位置？ 这个点光源的一个位置？
来修改一个点光源的位置，那就需要把这个点光源啊保存到外部？ 那这个 light 放到外部，我在外部窝一个窝一个 light，可以吧？ 这是点光源。 OK，然后接下来就在这里面让它进行一个旋转，是不是可了？
让它进行一个旋转 rotation。 那这里面可以用 position 啊改改变它的一个位置？ set改变它的位置，然后它的位置，我希望绕着这个圆进行一个旋转的话，那它的一个旋转的一个轨迹，可以看一下，它的一个旋转轨迹是不是应该是 y o z 这个平面？ y o z 这个平面，那可以绘绘制一下，画一个图看一下它的这个轨迹应该是多少？
我这个圆儿应该是这个点光源的一个旋转的一个轨迹，可以吧？ 运动的一个轨迹。 运动的轨迹，然后中间绘制一个中间一个圆儿，这是的这个几何体，可以吧？ 这是的几何体，画一个大点的吧，这样可以吧？
## 然后把它移动一下，让它移动到中间去
这是的几何体，可以吧？
## 然后再接下来，的这个点光源是不是在这个呃点光源的轨迹应该是这个圆儿？
那绘制一下，来写一下这个。 画一个坐标轴，画个坐标轴。 OK，这是这样的？ 那这个轨迹上的点是不是就应该是的，是点光源的这个位置？
这个圆弧上的点就是点光源的一个位置。 那我是不是就需要确定这个半径？ 这个半径应该是多少？ 我是不是最开始设置的那个位置？
看一下我的半径在哪？ 我的位置是不是在五十零零那个位置？ 那也就是说它的半径应该是五十？ 半径是五十，下面分析。
那这个半径是五十，然后每次旋转，旋转一定的一个角度？ 来，在这儿可以吧？ 这是我旋转的一个角度。 那要做的是不是就是做垂线，然后计算它的一个坐标就可以了？
重新画一下。 OK，计算一下它这个这一点那个坐标？ 这一点那个坐标，换个颜色笔，这一点坐标？ 这一点坐标怎么求？
这个角度我可以知道，是不是阿尔法？ 你可以。 自己来加？ 这个阿尔法，那我这个角度这个点的一个坐标，是不是应该是用啊这个半径？
用半径，这个半径是五十，半径乘以一个cos阿尔法，然后再啊第二个这是哪个轴？ 这应该是这是哪个轴了？ x轴？ 这是x轴，然后这个应该是z轴？
应该是y x o z这个平面，绕着y轴转，x o z这个平面，然后。 这应该是x轴，这是z轴？ 这是z轴。 那这样一算，是不是应该是这个呃x值应该是r乘以一个cosine阿尔法？
那写一下，给它设置一下这个。 来，五十乘以一个，max点儿，max点儿cosine阿尔法？ cosine deg乘以啊deg，deg是一个角度，deg我希望让它是一个角度。 来，我一个deg，最开始是零，可以吧？
## 然后我每次让这个deg加一，可以吧？
## 然后deg乘以math点派？
派除以一个一百八十度，转换成派进制的？
## 然后y轴为零？
绕着y轴转。
## 然后deg乘以math点派，这是哎这是一个？
这是第一个x轴，y轴是零，然后z轴是五十乘以。 minus点三，minus点三，乘以minus点三，括号第一句乘以一个，minus点派，派比上一个一百八一百八十度？ ，是不是哪里写错了？ 除以，除以一个一百八十度，没问题吧？
来，然后。 把它扣上？
## 然后现在来看一下，是不是就出现了？
现在是不是就已经有这样的一个旋转的一个效果了？
## 然后我只需要把这个颜色调一调，是不是就可以了？
调成蓝色的，是不是就行了？ ，来把的环境光，我看一下环境光，我刚才设的是什么？ 白色的？ 环境光是白色的，那我就把这个地球，地球应该是里面？
里面那个大的几何体给它设成蓝色的？ 那这样吧，我把这个颜色也给它传过来，color。 传过来，然后这块 color，然后我在这个创建几何体的时候，我把这 color 给它传过去。 ，x 零 f f f f f f，这个 f 零零吧，可以吧？
## 然后再看一下，这个呃上面的上面的几何体，这儿呢，蓝色的？
零 x。 f呃零f f f f f？ 下面分析，刷新，是不是就出现蓝色了？
## 然后哎，的，的光是红色的，是不是？
红色的发现现在没有任何的交集了？ 那这样吧，我给它的蓝色换一个蓝色，可以吧？ 换一个蓝色，或者是，就换一个蓝色吧。 刷新一下，换一个蓝色。
但是还是没有红色分量，是不是？ 那换成这个？ 看一下，刷新。 ，这样的话，这个红色是不是出现了？
那这样吧，我把这个灯的一个颜色换一下，可以吧？ ，turn right一下，我把这个换一下，灯的颜色换成，f f灯这儿，零零ff，可以吧？ 换成蓝色。
## 然后把这个灯的点光源的颜色换成蓝色，刷新，这回是不是出来了？
这个是不是可以？
## 然后你可以把这个点光源换成白色？
给它改成白色，看白色会好看一点吗？ 点光源是白色的，刷新。 ，这个白色，点光源没设，点光源没设，至上，OK，这回，刷新。 ，这回可以？
这回可以，可以吧？ 现在是不是出来了？ 这样的一个，月球绕着地球转的一个效果？ 现在这个月球绕着地球转，还有一点没有做的是什么？
是不是就是这个地球公自转？ 地球自转还没有做出来。 那现在把地球自转也做出来。 地球自转的话，我就是不是就只需要让的这个几何体 sphere？
看一下这块是不是 sphere？ sphere。 让它进行一个旋转就可以了？ 绕着哪个轴转？
绕着y轴，或者是，绕着哪个轴转？ 想一下，绕着y轴转吧，可以吧？ 绕着y轴转，刷新一下，它也是在转的。 我可以看一下，每次打印一下的stuff，你可以看一下它的一个位置position position，这是哎position没动是吗？
位置没动，但是它的旋转角度是变的？ 你看现在它的一个y值。 是不不是零了？ 我再打印一个，你再看一下它的 rotation，你再看一下它的 rotation，是不是都就是变化的？
看到的这都是变化的，rotation。 看这是八十一，这一百多？ 它一直在变的。
## 然后现在这个地月球绕着地球转的一个效果，只差一个纹理了？
只差一个皮肤了吧？ 把皮肤改成地球的一个皮肤，是不是就可以了？ OK，那本堂课主要来讲了一个点光源？
## 然后自己回去来试一试，好吧？
也不是很难，自己玩一玩，可以吧？ 那好，本堂课就先到这，下堂。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson7-6-demo.html`**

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
            // renderer.localClippingEnabled = true;
            // 渲染器是否允许投射阴影
            renderer.shadowMap.enabled = true;
            // 投射阴影类型
            // renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            // 所有的纹理和颜色都会预乘gamma
            // renderer.gammaInput = true;
            // 它期望所有纹理和颜色需要乘以gamma输出
            // renderer.gammaOutput = true;
            // renderer.setClearColor(0xffffff);
            document.body.appendChild(renderer.domElement);
            // 创建几何体
            sphere = createSphereGeometry(10, 0x00ffff);
            sphere.castShadow = true;
            scene.add(sphere);
            // 添加环境光
            var ambientLight = new THREE.AmbientLight( 0xffffff, 0.1 ); // soft white light
            scene.add(ambientLight);
            // // 添加点光源
            // light = new THREE.PointLight(0xffffff, 1, 100 );
            // light.position.set( 50, 0, 0 );
            // // 给点光源的位置添加几何体
            var lightSphere = createSphereGeometry(1, 0xffffff);
            // 接受阴影的平面
            var plane = createPlaneGeometry(2000, 2000);
            // 设置平面的位置
            plane.position.y = -20;
            plane.rotation.x = Math.PI / 2;
            // 设置平面可以接收阴影
            plane.receiveShadow = true;
            scene.add(plane);
            // scene.add( light );
            // 添加聚光灯
            var spotLight = new THREE.SpotLight( 0xffffff, 1 );
            // 设置聚光灯的位置
            spotLight.position.set( 0, 40, 0);
            // 设置聚光灯光照强度渐变的区间
            // spotLight.distance = 200;
            spotLight.target = new THREE.Object3D();
            spotLight.target.position.set(0, 0, 0)
            scene.add(spotLight.target)
            // 生成阴影
            spotLight.castShadow = true;
            // 设置阴影的清晰度
            // spotLight.shadow.mapSize.width = 1024;
            // spotLight.shadow.mapSize.height = 1024;
            // 渲染物体背面的相机  物体背面均为阴影面,物体背后的物体将处于阴影中。
            // spotLight.shadow.camera.near = 1;
            // spotLight.shadow.camera.far = 100;
            // spotLight.shadow.camera.fov = 30;
            // spotLight.add(lightSphere);
            scene.add( spotLight );

            animate();
        }
        //    创建球体
        function createSphereGeometry(radius, color) {
            var sphere = new THREE.SphereBufferGeometry(radius, 30, 30);
            var material = new THREE.MeshStandardMaterial({
                color: new THREE.Color(color),
                side: THREE.DoubleSide,
                // dithering: true,
            });
            var sphere = new THREE.Mesh(sphere, material);
            return sphere;
        }
        function createPlaneGeometry(width, height) {
            // 创建平面几何体
            var geometry = new THREE.PlaneBufferGeometry( width, height);
            // 创建材质  展示双面（决定平面旋转的角度）
            var material = new THREE.MeshStandardMaterial( {side: THREE.DoubleSide, color: 0xffffff} );
            // 结合网格结构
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

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson7-5.html`**

```markup


<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>平面光光源</title>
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
            document.body.appendChild(renderer.domElement);
            // 创建几何体
            sphere = createSphereGeometry(10, 0x00ffff);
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
            rectLight = new THREE.RectAreaLight( 0xffffff, 1,  20, 20 );
            rectLight.position.set( 20, 0, 0 );
            rectLight.lookAt( 0, 0, 0 );
            var plane = createPlaneGeometry(20, 20);
            rectLight.add(plane);
            scene.add( rectLight );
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
            var material = new THREE.MeshBasicMaterial( {side: THREE.BackSide} );
            var materialBack = new THREE.MeshBasicMaterial({color: 0x808080});
            var plane = new THREE.Mesh( geometry, material );
            var planeBack = new THREE.Mesh(geometry, materialBack);
            plane.add(planeBack);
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
            rectLight.position.set(20 * Math.cos(deg * Math.PI / 180), 0, 20 * Math.sin(deg * Math.PI / 180));
            rectLight.lookAt(0, 0, 0);
            camera.lookAt(new THREE.Vector3(0, 0, 0));
            renderer.render(scene, camera);
        }
        
        init();
    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson7-5-demo.html`**

```markup


<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>平面光光源</title>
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
            document.body.appendChild(renderer.domElement);
            // 创建几何体
            sphere = createSphereGeometry(10, 0x00ffff);
            scene.add(sphere);
            // 添加环境光
            // var ambientLight = new THREE.AmbientLight( 0xffffff, 1 ); // soft white light
            // scene.add(ambientLight);
            // 添加点光源
            // light = new THREE.PointLight(0xffffff, 1, 100 );
            // light.position.set( 50, 0, 0 );
            // 给点光源的位置添加几何体
            // var lightSphere = createSphereGeometry(1, 0xffffff);
            // light.add(lightSphere);

            rectLight = new THREE.RectAreaLight( 0xffffff, 1,  20, 20 );
            rectLight.position.set( 20, 20, 0 );
            rectLight.lookAt( 0, 0, 0 );
            scene.add( rectLight )
            var cube = createPlaneGeometry(10, 10);
            rectLight.add(cube);
            // scene.add( light );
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
        
        function createPlaneGeometry(width, height, color) {
            var geometry = new THREE.PlaneBufferGeometry();
            var material = new THREE.MeshBasicMaterial({side: THREE.BackSide});
            var cube = new THREE.Mesh(geometry, material);
            var cubeBack = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({color: 0x080808}))
            cube.add(cubeBack);
            cube.scale.x = width;
            cube.scale.y = height;
            return cube;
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
            // sphere.rotation.y += 0.1;
            rectLight.position.set(20 * Math.cos(deg * Math.PI / 180), 0, 20 * Math.sin(deg * Math.PI / 180));
            rectLight.lookAt( 0, 0, 0 );
            camera.lookAt(new THREE.Vector3(0, 0, 0));
            renderer.render(scene, camera);
        }
        
        init();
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

⬅️ 上一篇：[3-threejs光源之半球光](7-3-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E5%8D%8A%E7%90%83%E5%85%89.md) ｜ 下一篇：[5-threejs光源之平面光光源](7-5-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E5%B9%B3%E9%9D%A2%E5%85%89%E5%85%89%E6%BA%90.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
