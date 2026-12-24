# 7-threejs点光源补充-阴影
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 17 分钟 ｜ **篇目**：1466 / 2037

**导语**：Three.js 光源补充——**点光源/方向光的阴影**：castShadow/receiveShadow/renderer.shadowMap.enabled 三开关 + PlaneGeometry 摆位与弹跳动画。

## 本篇路线

- 三开关缺一不可
- 接收平面 PlaneGeometry
- side: DoubleSide
- shadow.mapSize 与算法
- 弹跳动画方向变量

## 正文

### 一、三开关缺一不可

阴影要三个属性同时开：

```javascript
light.castShadow = true;          // ① 光源能产生阴影
sphere.castShadow = true;         // ② 物体能产生阴影（挡光）
plane.receiveShadow = true;       // ③ 平面能接收阴影
renderer.shadowMap.enabled = true;// ④ 渲染器开启阴影渲染！
```

**漏 ④ 阴影永远不出现**——最常见翻车点。

### 二、接收平面 PlaneGeometry

```javascript
const planeGeometry = new THREE.PlaneGeometry(100, 100);   // 宽高
const planeMaterial = new THREE.MeshStandardMaterial({ color: 0xeeeeee });
const planeMesh = new THREE.Mesh(planeGeometry, planeMaterial);   // 别把 geometry 写成 Mesh！
planeMesh.position.set(0, -10, 0);      // 移到球下方
planeMesh.rotation.x = -Math.PI / 2;    // 转成水平
```

坑：构造 Mesh 传的是 **Geometry**（PlaneBufferGeometry/PlaneGeometry），不是 Plane 对象。

### 三、side: DoubleSide

**rotation.x = +π/2 后平面"消失"**——材质默认**只渲染正面**，正面朝下就看不见了。解法：

```javascript
planeMaterial.side = THREE.DoubleSide;   // 双面渲染
```

### 四、shadow.mapSize 与算法

光源身上配阴影质量：

```javascript
light.shadow.mapSize.set(1024, 1024);    // 阴影贴图分辨率
light.shadow.camera.near = 1; light.shadow.camera.far = 1000;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;   // 阴影算法
```

三种 type：**BasicShadowMap 最快但质量差（模糊）；PCF/PCFSoft 质量好**（后两者差别不大）——本质是性能与质量的取舍。

### 五、弹跳动画方向变量

点光源上下弹跳——**不能用 deg%50（到边界瞬间反向抖动）**，用**方向变量**：

```javascript
let direction = { top: 1, bottom: -1 };   // 两个方向
let nowDirection = direction.top;         // 当前方向
// 动画里：
if (deg === 50) nowDirection = direction.bottom;    // 到顶 → 向下
else if (deg === -20) nowDirection = direction.top; // 到底 → 向上
deg += nowDirection;                       // 按当前方向步进
```

方向变量法适用于一切往返运动。方向光的阴影配法与点光源完全一样——留作练习。

## 本篇要点

- 阴影四件套：**光 castShadow / 物 castShadow / 面 receiveShadow / renderer.shadowMap.enabled**
- **PlaneGeometry(宽， 高)** + position.set + rotation.x = ±π/2 放平
- **材质默认单面** → **side: THREE.DoubleSide**
- **shadow.mapSize 分辨率**；type 三选（Basic 快糙 / PCF Soft 质量好）
- 往返动画用**方向变量**（边界切换 nowDirection）

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课做一个补充。 上一堂课是不是实现了这个聚光灯光源？ 聚光灯的这个一个效果，它还有这个阴影的一个效果？ 那之前说点光源还有这个方向光光源，方向光的时候，方向光光源的时候，是不是也说他们也可以来生成这样的一个阴影？
那就把这个点光源和方向光光源的阴影啊给它绘制出来，绘制出来。
## 然后今天拿到这个代码是点光源这个代码，那先来实现点光源的一个阴影
可以吧？ 阴影的一个部分。 那来，首先应该是需要的是这个点光源，需要给点光源设置一下，它也可以发送阴影？ 也可以生成阴影，不是发送阴影，产生阴影？
那就需要给它加上这样的一个 cast shadow 这个属性？ 来，light，来看一下，light l i g h t，light 点，light 点 cast shadow 等于 true？
## 然后再有，我是不是需要有一个接收这个？
光接收这个阴影的一个平面？ 那在写接收阴影平面之前，我是不是还要给这个物体，给这个球啊加上一个，它也可以产生阴影？ 那来把它也给它加上一个阴影，加上一个产生阴影，cast shadow，等一个处可以吧？
## 然后再接下来是不是应该给这个呃它的平面？
接收这个阴影的一个平面画绘制出来，并且给当给那个接收阴影的平面添加一个可以接收阴影的一个属性。 那来创建一个，可以接收阴影的一个平面，或一个，来个plane吧。 等于你有一个，等于你有一个，你有一个three点儿plane？
## 然后里面传的是什么值？
回过头来看一下，plane，p l a n e，搜一下吧，p l a n e？ 来，OK，在这儿下面分析一个法向量？ 这个法向量随便写一个吧，来个零，这个方啊法向量直接零吧，可以吧？ 或者是零零一，称上的，好吧？
它的法向量，然后再接下来应该绘制什么？ 再接下来是不是应该绘制这样的一个平面？ 来给它加上这个材质？ Plan。
Material MA T ER I A L,？ 你有一个 three 点，来一个什么平面？ 可以接收光源的一个平，接收阴影的一个平面？ 那用 standard material 吧，可以吧？
## 然后里面，里面写个 color 值，color, color,哎，color,？
color 值，color 值零 X EE E 吧，灰色，可以吧？ OK，然后把它俩创建出这样的一个平面？ cube，cube，或者是 plan，就叫这个 plan mesh？ ESH 一个结构？
网格结构，你有一个 mesh，你有个外 mesh plan，plan 号，还有是一个 plan material？ OK，然后要把这给这个网格结构添加一个属性。 可以接收，可以接收的阴影的一个属性？ resolve r e c e i v e吧，shadow d o w 等于 true？
## 然后再接下来，接下来是不是应该把它添加到的这个场景当中去？
c e n e 点 i d 添加到场景当中去？ ，plan match，OK吧？
## 然后现在来看一下现在的一个效果，现在刷新
没了？ ，应该是存，报错了？ 报错了，match new three点match？ 少了一个three点，刷新，报错了。
center看一下，是不是哪个是不是哪一个属性弄的？ 下面分析，the fire点，我看一下，往下light the fire the fire它的位置是不是有问题？ 下面分析，是不是哪里出问题了？ 我把这个，我看有没有一样的地方，有没有一样的地方？
好像没有，是不是？ ，下面分析，报个错，报的错是啥？ 循环里面出错了？ 他说它的位置有问题，应该是这个位置出现问题了，是不是？
下面分析，这个位置到底是哪里出问题了？ 看，哪里出问题了？ 这个，在这里面。 是不是应该传的是一个 geometry，一个 geometry，还有一个材质？
那我这里面传的有问题。 下面分析，我把这个要改成 geometry 的话，plan 这个改成 geometry 的话，是不是就需要一个 plan geometry buffer geometry？ 需要这样的一个 geometry，这样的一个几何体。 这个不要弄混。
## 然后可以看一下这个 buffer geometry 里面传的参数，宽度和高度？
只有一个宽度和高度就可以了。 来，给它传递一个宽度和高度。 一百，这回？ 下面分析，还会报错吗？
刷新一下，这回是不是可以了？ 这回可以了。
## 然后我这一百有点大？
## 然后哎，先这样可以吧？
一百有点大，我给它写小一点吧，十十会小一点？
## 然后发现这个位置是不是在这儿了？
在这儿被挡住了，现在，还是改成先改成一百吧。
## 然后它现在默认的位置是不是零那个位置？
那我希望让它让它。 变到这个球体的下面去，可以吧？ 球体的下面去，怎么来变？ ，接下来是不是应该给它换一个位置？
Plan，Plan Mesh？ P-R-A-N-E，Mesh，第二Position，点Set，给它设置一个位置。 我的球体的大半径是多少？ 球半径是十？
那就是向下负十。 零可以吧？
## 然后再让它进行一个旋转
现在来看一下，没让它旋转的时候，它往下移一点了？
## 然后再让它旋转一点，plane，plane mesh，让它 rotation 点这个 x 轴旋转？
旋转九十度吧。 旋转九十度，来看一下，刷新，看不到了。 看一下，这里也没报错？ 我这块改成这个 mesh 点。
math点派，我用派的一个形式，你再看一下，除一个二。 刷新，你发现还是看不到，为什么看不到？ ，可以想象一下，现在点光源它是水平的？ 水平的，它应该是平行于的x轴？
那我旋转完了之后，我旋转这个平面之后，这个平面是不是也平行于x轴了？ 也平行于x轴，那也就是说这个点光源和的平面。 是平平行的一个关系，那我是不是就看不到了？ 那如果想要看到怎么办？
我是不是可以让点光源的位置啊移动一下？ 点光源的位置上下啊有一点有一点距离？ 那我就给它来一个x值，就让它的x值，点光源的x值。 看x值y值，y值给它来点吧，来个多少？
来个十。 可以吧？ 来个十，这块看一下，刷新，好像照不到，是不是？ 看一下，如果没有 sapphire 的话，没有这个球体的话，它能不能看到？
没有球体，没有球体，它能不能看到这个？ 也看不到，是不是？ 我那平面怎么哪儿去了？ 找不着平面了？
再回过头来看一下， material。 我已经给它写完了？ 加进去了。 ，我让它旋转角度六十度，六十度三分之派。
看这次一下，三分之派。 OK，下面分析，刷新，三分之派可以看到？ 三分之派可以看到，二二分之派怎么就看不到了？ 球体。
二分之派，垂直了是不是？ 二分之派到哪儿去了？ 此处个负二分之派？ 来负二分之派看一下，刷新，负二分之派可以。
那是不是就能想到什么问题了？ 刚才我你看，我二分之派它看不到？ ，我这个负二分之派，control一下，我负二分之派你就能看到，这是为什么？ 来说一下，这是不是就是因为默认看到的是一个正面？
默认看到的是一个正面。 那，这个材质默认其实就看到的是一个正面。 那如果旋转二分之派的时候，它是不是正面朝下了？ 旋转二十二分之派，正面朝下了，它是往出旋转的，可以吧？
它是往这面旋转的，那它就是旋转到下面去了。 那旋转下旋转到下面去了的话，是不是就看不到正面了，就能看到背面了？ 那如果想要旋转二分之派能让它看到的话，就需要给它加个 side 值。 side的属性来个three点儿，double d o u double side代表是两面，我都可以看到。
那这样的话，二分之派和负二分之派都可以看到了。 你可以看一下，来个二二分之派，刷新是不是都可以了？
## 然后再接下来是不是就写这个阴影？
阴影我刚才是不是这个接收的啊属性已经写完了？
## 然后呃，可以生成的阴影的这个属性也可以也写完了
## 接下来还有什么没有写？
是不是接下来还有这个呃renderer身上有一些值我没有设置？ 就是渲染的时候，也需要加上一些渲染的可以渲染阴影的一些属性。 回过头来看一下，那个属性是什么？ 过来，你可以看一下它的一个例子，叫渲染。
我看一下，阴影的一个例子，这里有阴影的一个例子？ 这是一个点光源，在这儿是这个 render shadow map？ 只需要给它设置这个值就可以了。 render shadow map 给它设置一下。
这回来看一下。 刷新，是不是就出来这个阴影了？ 能看清吗？ 这个阴影，可以吧？
我可以让这个旋转角度再让它旋转小一点。 这个角度二分之派没问题？ 感觉二分之派没有什么问题。 我让它往下移动一点吧，再再往下移动一点二十。
刷新，这回是不是可以？ 这回阴影看，阴影是不是就出来了？ 阴影就出来了。
## 然后我我可以再让这个光源往上移一点？
每一次我都让它上面五十，可以吧？ 往下照，刷新。 ，你还是可以看到的这个阴影？ 这个阴影。
## 然后，如果你想要对这个阴影做一些处理的话，也可以给它设置这个阴影的一个分辨率？
阴影的分辨率就在 renderer 这块来设置？ renderer 身上，下面分析 renderer 身上还有一个这个 render ，不是 renderer？ 是这个。 这个 light 身上，是这个啊点光源身上啊有这样的一些属性，就是 shadow 的一些属性。
shadow map size 设置的是这个它的一个它的一个这个大小宽高比？ 宽高的一个分辨率，这是分辨率，不是宽高比，分辨率，这是分辨率。 那你就可以给它设置一下？ 拿过来给它设置一下，你可以看一下。
Cast the shadow.可以在这里面给它设置一下，来设置成二，设置成多少？ 一零二四吧，这是，一零二四，一零二四，可以吧？
## 然后近平面一，远平面一千
OK，现在看一下，刷新，是不是可以？ 可以吧？
## 然后再接着，再接着，你可以再给它设置一些什么值？
还可以给它设置，它的一个渲染这个阴影的一个算法是用哪个算法？ 是不是这个soft？ ，可以用这个PCF soft shadow map？ 可以给它设置一下，你可以看一下它有什么区别。
设置一下，看一下它的区别。 刷新，它区别不大？ 其实都是这个性能的问题，就是你设置这个东西是性能问题，性能会有一点点不同。 ，你可以给他点进去看一下这个字。
看一下 Renderer 身上的？ Renderer，去找一下 Renderer 。 哼，找一下哪里去了？ Renderer，搜一下吧。
R EN D ER？ OK，拿过来，过来看一下这个 Renderer 身上的。 身上的这个 shadow map？ shadow map 这里 type type 值？
在这它有这么几个值，你可以看一下，这么三个值，这三个值其实分别都是用来啊计算这个映射阴阴影映射的啊阴影映射的，看哪个映射更更快一点，就用哪个。
## 然后这个 basic shadow map 会更快一点，但是它的质量比较差啊
那质量比较好的就是下面这两个，下面这两个。
## 然后他们用了不同的一个算法进行一个绘制
那如果你要想了解这个算法，自己去了解一下，可以吧？ 这个算法问题不在这课里面去，好吧？ ，可以自己试一下。 其实你每一个都设每一个值都设置一遍，你会发现它们的差别不是很大。
后面两个这个差别不是很大，那前面的这个可能会有一点点区别，就是它的一个质量啊不是很好？ 有点模糊的一个效果，你可以自己玩一玩？ 那现在这个效果是不是已经出来了？ 可以让这个点点光源上下的移动，你再看一下，让点光源上下的移动，不让它左右移动了。
那就上下移动的话，我就直接让它的一个值，这个Y值？ 来D G吧，这是D G D G对五十取余，可以吧？ 对五十取余，刷新一下看一下。 ，好像负的，这块此处啊，设置有点问题。
要设置的应该是这个Y值？ D G对五十取余，五十可以吧？
## 然后X Y
x让它在五十的这个位置吧，或者是十的这个位置，然后z让它在零十的位置吧。 那看一下，刷新。 那如果想要一个弹跳的一个感觉？ 它上去再下来，上去再下来这样的一个感觉？
是不是我可以这样？ 我可以先让它加，然后再让它减？ 来，work先对，我看一下，这里面。 我要怎么做？
它能先加再减，先往下再往上，先往下再往上，这样的一个反复运动？ 那可以握一个这个 d g，然后让它加一。 每一次加一的话，它往下，往下应该是减？ y 值减，然后减掉一定程度的时候，我再让它反向加？
那我这块就可以判断一下，判断一下 d g 它是否小于多少？ 小于二十吧。 是否小于二十？ 如果是的话，我让它加，不是让它减？
我看，D G 零减减，如果小于二十的话，我就让它加； 然后如果不是的话，让它减。 减等于一，减等于一。 如果大于二十的话，就减等于一。 看一下，刷新。
，它怎么不过去了？ 那我这块应该是 D G？ 不是 D G 五十了，刷新。 ，卡这儿了。
再回过头来看一下， D E G 在这里面打印一下， console 点 log 一下 D G。 刷新一下，来看一下，十九二十。 ，发现什么问题了吗？ 我要是。
到二十的话，我再一减，它是不是没了？ 那它是不是又又小于二十了？ 小于二十，它又加了？ 那我怎么来判断？
我是不是先判断它是否……，我看一下，来，画个图吧。 这么想可能想不到？ 画图，希望这个球是先下来，先下来，它直到一直在减？ 这个位置是多少？
这个位置我可能是让它等于五十，可以吧？ 最开始让它等于五十。 这是五十的位置，然后到最下面，到下面这应该是负二十的一个位置，或者负十的一个负二十吧？ ，负二十，负二十的一个位置。
那我希望我的球，这个球画一个球，红色，这个球，我希望这个球它先下来？ 它下来的话，它的这个 y 值是不断减小的，减小到二十的时候，也就是它到二十的时候，反向再相加？ ，那下面分析。 减小到二十的时候，看一下再相加，然后它最开始让它等于五十？
等于五十。 来，看一下刷新，这回，又出现这种情况了？ ，减小到二十的时候让它相加，它减小到二十的时候，这是负二十，是不是？ 负二十，这是负二十，小于负二十的时候让它加。
## 然后大于？
如果它要是加一，加一它就大于啊负二十了？ ，看一下怎么来做？ 怎么来做？ ，它这个运动轨迹，最开始应该在五十这位置？
五十的时候，我希望让它往下去？
## 然后到负二十的时候，再往上去？
那是不是应该有两个方向？ 一个是从上往下，一个是从下往上。 那是不是就可以在这里面，在这里面啊来定义一个方向 direction, d i r e c t i o n, direction. 它有两个方向，一个是，一个是 top，向上的？ 上面的，上面的话就让它加等于加一？
## 然后一个往下的 bottom，一个是减一？
往下的就是减一。
## 然后再定义一个当前的一个啊 now direction. d l e c t i n，当前的这个方向，我让它默认的当前方向为 top 方向，就是向上的，可以吧？
## 然后在动画的时候，判断的是什么？
来判断一下，当前这个当前的 d g 它是不是等于五十？ 它如果等于五十的话，我就让它的当前方向啊等于啊的向下的一个方向？ bottom 一个方向，然后。 再判断一下，如果它又不等于这个五十的话，判断一下它等不等于负二十。
如果是负二十的话，让当前的这个方向，当前方向等于啊向上的一个方向？ 向上的一个方向。
## 然后判断完这个方向之后，是不是只需要让它的这个 deg 值加等于这个当前的这个方向的一个值？
方向一个值，你到底是加一还是减一，是不是这样就可以了？
## 然后现在来看一下它是不是就可以了，刷新
现在是不是可以了？ 现在就出现了这样的一个弹跳的一个效果？ 我这边五十可能有点大，可以给它改成三十，然后这个负二十没问题吧？ 来，然后最开始让它等于一个三十，刷新，可以吧？
是不是出来了这样的一个点光源的一个效果？ OK吧？ 那这就是这个点光源的一个阴影。
## 然后还有一个方向光光源的一个阴影问题？
那方向光阴，方向光光源的阴影，其实和这个短点光源阴影其实是一样的，怎么加都是一样的？ 如何加这个阴影都是一样的，回去自己来做吧。 方向光阴影留，可以吧？ 留，你可以去看一下它的这里面怎么来实现的，好吧？
那好，本堂课就先到这儿。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson7-4.html`**

```markup


<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>点光源</title>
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
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap; 
            // renderer.setClearColor(0xffffff);
            document.body.appendChild(renderer.domElement);
            // 创建几何体
            sphere = createSphereGeometry(10, 0x00ffff);
            sphere.castShadow = true;
            scene.add(sphere);
            // 添加环境光
            var ambientLight = new THREE.AmbientLight( 0xffffff, 1 ); // soft white light
            scene.add(ambientLight);
            // 添加点光源
            light = new THREE.PointLight(0xffffff, 1, 100 );
            light.position.set( 50, 0, 0 );
            // 给点光源的位置添加几何体
            var lightSphere = createSphereGeometry(1, 0xffffff);
            light.add(lightSphere);
            light.castShadow = true;
            light.shadow.mapSize.width = 1024;  // default
            light.shadow.mapSize.height = 1024; // default
            light.shadow.camera.near = 1;       // default
            light.shadow.camera.far = 1000;      // default
            scene.add( light );
            var plane = new THREE.PlaneBufferGeometry(100, 100);
            var planeMaterial = new THREE.MeshStandardMaterial({
                color: 0xeeeeee,
                side: THREE.DoubleSide,
            });
            var planeMesh = new THREE.Mesh(plane, planeMaterial);
            planeMesh.position.set(0, -20, 0);
            planeMesh.rotation.x = Math.PI / 2;
            planeMesh.receiveShadow = true;
            scene.add(planeMesh);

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
        
        // var sphereGeometry = new THREE.SphereBufferGeometry(10, 30, 30);
        var deg = 30;
        var direction = {
            top: +1,
            bottom: -1,
        };
        var nowDirection = direction.top;
        // 动画效果
        function animate() {
            requestAnimationFrame(animate);
            console.log(deg)
            if (deg == 30) {
                nowDirection = direction.bottom;
            }
            if (deg == -20) {
                nowDirection = direction.top;
            }
            deg += nowDirection;
            // camera.position.z = camera.position.z % 100 + 50;
            // camera.position.x = camera.position.x % 
            // camera.rotation.y += 0.1;
            sphere.rotation.y += 0.1;
            light.position.set(10, deg, 10);
            camera.lookAt(new THREE.Vector3(0, 0, 0));
            renderer.render(scene, camera);
        }
        
        init();
    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson7-4-demo.html`**

```markup


<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>点光源</title>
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
        var lightSphere = null;
        // 初始化函数
        function init () {
            // 场景
            scene = new THREE.Scene();
            // 相机
            camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 10, 1000);
            camera.position.z = 100;

            camera.position.y = 50;
            // camera.position.y = -10;
            // 渲染器
            renderer = new THREE.WebGLRenderer();
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.localClippingEnabled = true;
            // renderer.setClearColor(0xffffff);
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            renderer.shadowMap.autoUpdate = true;
            renderer.shadowMap.needsUpdate = true;
            document.body.appendChild(renderer.domElement);
            var geometry = new THREE.BoxGeometry(30, 30, 30);
            var boxMaterial = new THREE.MeshLambertMaterial({color: 0xf0f0f0});
            var cube = new THREE.Mesh(geometry, boxMaterial);
            var lightGeometry = new THREE.SphereBufferGeometry(2, 40, 40);
            var lightMaterial = new THREE.MeshLambertMaterial({color: 0x00ffff});
            lightSphere = new THREE.Mesh(lightGeometry, lightMaterial);
            var deg = 0;
            // lightSphere.position.set(30 * Math.cos(deg * Math.PI / 180),  0 , 30 * Math.sin(deg * Math.PI / 180))
            // scene.add(lightSphere);
            cube.position.y = -30;
            geometry.receiveShadow = true;
            // scene.add(cube);
            sphere = createSphereGeometry(10);
            sphere.castShadow = true;
            scene.add(sphere);
            
            
            var amblight = new THREE.AmbientLight( 0xffffff, 1 ); // soft white light
            console.log(amblight.isLight)
            scene.add( amblight );
            // var directionalLight = new THREE.DirectionalLight( 0xff0000, 0.5 );
            // scene.add( directionalLight );
            // directionalLight.position.set(0, 0, 1);
            // console.log(directionalLight);
            // var light = new THREE.HemisphereLight( 0xff0000, 0x00ff00, 1 );
            // light.position.set(-1, 0, 0);
            // scene.add( light );
            light = new THREE.PointLight( 0x00ffffff, 1, 500 );
            light.position.set(30 * Math.cos(deg * Math.PI / 180),  0 , 30 * Math.sin(deg * Math.PI / 180) );
            light.castShadow = true;     
            light.shadow.mapSize.width = 512;  // default
            light.shadow.mapSize.height = 512; // default
            light.shadow.camera.near = 0.5;    // default
            light.shadow.camera.far = 500; 
            light.add(lightSphere);
            scene.add( light );
            console.log(light)
            animate();
        }
        //    创建球体
        function createSphereGeometry(len) {
            var group = new THREE.Group();
            // 添加几何体
            for (var i = 0; i < len; i ++) {
                // var sphereGeometry = new THREE.CylinderBufferGeometry( i / 2, i, 20, 32 );
                var sphereGeometry = new THREE.SphereBufferGeometry(i , 30, 30);
                // 添加材质
                var material = new THREE.MeshStandardMaterial({
                    color: new THREE.Color().setHSL(0.5, 0.5, 0.5),
                    // clipIntersection: true,
                    // clippingPlanes : clipPlane,
                    side: THREE.DoubleSide,
                    // opacity: Math.random(),
                    // transparent: true,
                });
                // 将几何体和材质结合生成网格结构
                var sphere = new THREE.Mesh(sphereGeometry, material);
                var planeMaterial = new THREE.ShadowMaterial();
                planeMaterial.opacity = 0.2;
                var plane = new THREE.Mesh( sphereGeometry, planeMaterial );
                plane.position.y = 50;
                plane.receiveShadow = true;
                group.add( plane );
                // 将网格结构放置于场景中
                group.add(sphere);
            }
            return group;
        }
        
        // var sphereGeometry = new THREE.SphereBufferGeometry(10, 30, 30);
        var deg = 0;
        // 动画效果
        function animate() {
            requestAnimationFrame(animate)
            // camera.position.z = camera.position.z % 100 + 50;
            // camera.position.x = camera.position.x % 
            // camera.rotation.y += 0.1;
            sphere.rotation.y += 0.1;
            // console.log(light)
            deg += 1;
            // lightSphere.position.set( 50 * Math.cos(deg * Math.PI / 180),  0 , 50 * Math.sin(deg * Math.PI / 180));
            light.position.set( 50 * Math.cos(deg * Math.PI / 180),  0 , 50 * Math.sin(deg * Math.PI / 180));
            light.castShadow = true;     
            light.shadow.mapSize.width = 512;  // default
            light.shadow.mapSize.height = 512; // default
            light.shadow.camera.near = 0.5;    // default
            light.shadow.camera.far = 500; 
            camera.lookAt(new THREE.Vector3(0, 0, 0));
            renderer.render(scene, camera);
        }
        
        init();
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

## 相关资料

- [three.s.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_three.s~4d4d3c62.pptx)
- [threejs-demo1.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-demo1~88378937.pptx)
- [threejs-geometry.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-geometry~4d0867ab.pptx)
- [threejs-light.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-light~1c34eaec.pptx)
- [threejs-metrial.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-metrial~148eb003.pptx)
- [threejs-texture.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-texture~c0370b25.pptx)

---

⬅️ 上一篇：[6-threejs光源之聚光灯](7-6-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E8%81%9A%E5%85%89%E7%81%AF.md) ｜ 下一篇：[1-threejs之纹理（一）](8-1-threejs%E4%B9%8B%E7%BA%B9%E7%90%86%EF%BC%88%E4%B8%80%EF%BC%89.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
