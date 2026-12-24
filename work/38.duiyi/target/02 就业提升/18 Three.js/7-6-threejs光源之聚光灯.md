# 6-threejs光源之聚光灯
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 38 分钟 ｜ **篇目**：1465 / 2037


# Three.js 光源（六）：聚光灯 SpotLight 与阴影调试

灯光系列的最后一种是**聚光灯（SpotLight）**：从一点沿**圆锥体**形状发出的光——就是现实里舞台演员头顶那种聚光灯。它的特点：**离光越远，光斑尺寸越大，但亮度越低**（强度逐渐衰减）。

## 基本使用

和其他灯光一样 new 出来用，并设置位置。用上一节平面光（RectAreaLight）的代码做底子，把平面光注释掉，换成聚光灯：

```js
const spotLight = new THREE.SpotLight(0xffffff);
spotLight.position.set(100, 100, 0);
scene.add(spotLight);            // 别忘了加进场景！
```

**第一个坑**：只 new 不 `scene.add`，页面什么都不显示——灯光必须加入场景。加上后发现物体只被照亮了一部分，这就是聚光灯的特性：超出照射范围的光强衰减到零，看不到了，把距离调小一点即可。

## 受光材质的坑

给球体下面加一个平面来接收光影。创建平面后放到球体下方（position.y = -10），并沿 X 轴旋转 90 度横过来。这时发现**怎么改颜色都不生效**（黑、红都不变）——先排除是不是面朝下的问题，最后定位到：**MeshBasicMaterial 不接受光照**，没有灯光它也有颜色。想要受光的地面，换成可反射光的材质：

- `MeshStandardMaterial`：有镜面高光；
- `MeshPhongMaterial` / 不带高光的材质：舞台地面如果不想要高光点，选无高光材质。

平面放大到 100 甚至 1000，灯光效果就完整呈现出来了。

## 阴影：必须三部分同时设置

想有阴影，官方示例代码下面那段"额外代码"就是干这个的。**三部分缺一不可，落一步都渲染不出来**：

1. **渲染器**允许渲染阴影：

```js
renderer.shadowMap.enabled = true;
// renderer.shadowMap.type 默认 PCFShadowMap，可不设
```

2. **灯光可以投射阴影 + 物体允许产生阴影**：

```js
spotLight.castShadow = true;
sphere.castShadow = true;
```

3. **接收阴影的物体**：

```js
plane.receiveShadow = true;
```

跑起来，阴影出现了——但是特别模糊，像素点太大。

## 阴影分辨率与 shadow.camera

阴影的本质：**以灯光为视角渲染出的深度图**。所以聚光灯身上有一个 `shadow.camera`（默认是 PerspectiveCamera 透视投影相机，近裁剪面 0.5、远裁剪面 500），aspect 会自动跟踪 mapSize 的宽高比——不用刻意设置，默认值不够用了再调。

提升清晰度——调 `mapSize`（默认 512×512）：

```js
spotLight.shadow.mapSize.set(1024, 1024);
spotLight.shadow.camera.near = 1;
spotLight.shadow.camera.far  = 1000;
```

1024 之后明显更细腻圆润，模糊感消失。

**远近平面和物体位置的关系**（容易被这里绕进去）：灯光在 (100, 100, 0)，到球体的直线距离按勾股定理是 √(100² + 100²×2) ≈ **173**。近平面设 175、180 都还能看到阴影；设 190 就没了——因为近平面 190 已经越过"灯光到下方平面的距离"，投影平面不在可视区间（近平面到远平面之间）里了，自然什么都看不到。

## 构造参数逐个玩

```js
new THREE.SpotLight(color, intensity, distance, angle, penumbra, decay);
```

- **intensity**：光照强度；
- **distance**：光的最大作用距离，超出就完全不起作用，范围内光强随距离**线性递减**（缺省 0 表示不按线性）；显式设置 `spotLight.distance = 300`，300 之外就暗了；
- **angle**：光锥散射角度，用**弧度**表示，默认 `Math.PI / 3`（60°），最大不超过 `Math.PI / 2`。设成 `Math.PI / 2`（90°）时光是**水平照射**的，物体下方反而看不到阴影；设成 0 则变成正下方垂直照射，只有直下那一条区域被照亮；
- **penumbra**：聚光锥**半影衰减百分比**，0~1 之间，默认 0。设 0.5 后光斑边缘出现**虚化**的过渡带，就是"半影"效果；
- **decay**：沿光照距离的衰减量（每单位长度衰减多少），缺省值 1。

## target：确定光的指向

聚光灯**默认朝向原点**（从自己位置指向原点）。`target` 属性用来指定目标位置，从而确定光线方向——注意它指向的是**目标对象所在的位置**，不是对象本身。把球体挪到 (-10, 0, -10) 之类的新位置再对比，能看出光照方向随 target 变化。

材质上纠结高光观感的话，可以来回切换 MeshStandardMaterial（物理网格，有镜面高光）与无高光材质对比，差异主要就是表面高光点，按需选择即可。

## 小结

- 聚光灯 = 一点 + 圆锥光，越远越大越暗；
- 使用三步：new + position + **scene.add**；
- 阴影三件套：**renderer.shadowMap.enabled**、**灯光/物体 castShadow**、**接收面 receiveShadow**；
- 模糊就调 `shadow.mapSize`；看不见阴影就检查 `shadow.camera` 的近/远平面是否把投影面排除在可视区间外；
- angle 用弧度、默认 60°、上限 90°；penumbra 控制边缘虚化；target 决定指向（默认原点）。

聚光灯就到这里，自己回去多玩一玩，玩着玩着就熟了。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来学习一下灯光的最后一种，就是这个聚光灯的一个效果。 聚光灯是什么样的灯？ 它是从一个方向上的一点发出来的，沿着一个圆锥体，沿着一个圆锥体的一个形状。 那这个聚光灯其实就跟现实生活当中在舞台上哦演员们用的那个灯光一样。
舞台上的灯光是不是一般都是聚光灯？ 聚光的。 那这里的聚光灯其实就是要实现现实生活中舞台的一个灯光的一个效果。
## 然后可以看一下它的一个特点，它的特点是离光越远，它的尺寸越大？
但是离光越远，它的一个强亮度是不是就低？ 那也就是光的一个强度就会减小，逐渐减小。 那下面分析这个聚光灯怎么来用，和其他的灯光是一样的，都是通过你用关键字的一个形式来使用。
## 然后也是需要给当前这个灯光设置一个位置，可以吧？
需要给当前这个灯光设置位置。 那可能有一些会看到这个示例代码里面下面还有很多代码？ 那这些代码是用来做什么？ 这些代码是用来写阴影的。
那这个阴影一会儿再来说。 先把这个灯光先作用上，可以吧？ 拿过来上一堂课一个代码，上一堂课这个平面镜的一个平面平面光的一个代码，可以看一下它的一个效果，它的效果是这样的？
## 接下来就把平面光换成一个聚光，可以吧？
聚光灯一个效果，直接把它 copy 过来，把它复制过来，然后把它放在这儿，灯光把这个灯光注释掉，把这些灯光先注释一下，应该把它移动到上面去？ 一起都注释了，都是灯光？
## 然后接下来，接下来来是，添加一个聚光灯？
这是一个聚光灯。 添加聚光灯，OK，然后设置聚光灯的一个位置？ 设置聚光灯的位置，然后这个位置是不是有点远？ 这样设置有点远。
那远的话，看到的这个平面，看到的这个聚面是不是就比较大？ 这一部分的一个被光覆盖的一个区域，就比较大？ 那现在先来看一下它的一个效果。 来，看来，我看一下现在的一个效果。
你发现你看不到？ ，报报错了？ ，看不到，报错了。 下面分析哪里有问题。
他说这里问题？ 你可以看一下他报错信息，他说 position 的一个问题，然后它不断的增加？ 那也就是这个循环渲染的时候出现问题了。 那这个是不是这个灯光的一个问题？
把灯光注释掉，这回来看一下，可以？
## 然后看一下
好像没有展示出来，为什么没有展示出来？ 回过头来再看一下这个灯光，灯光我是不是没有加进去？ 你可以看到我这虽然写了，但是我没有加入灯光？ 这个灯光是不是应该加入到场景当中去？
Add一下，Spotlight。 OK，这回来看一下，刷新，是不是又有这样的一个聚光灯的一个效果了？ 但是发现看到的物体只看到了一一部分？ 那刚才我说什么？
刚才我说的聚光灯。 它在离灯的离灯越远，它的亮度是不是逐渐减小的？ ？ 它的强度，灯的一个灯光强度，它会逐渐减小。
那减的，到一定距离的时候，它是不是会就会减到为零？ 减到零的话，我是不是就看不到了？ 所以，这个，可能是因为的一个距离的问题？ 那就可以把这个距离调小一点，可以吧？
距离小一点，距离小一点，你发现还是有一部分看不到？ 那没关系。 再接着往下来做，可以吧？ 这样，再来一个面接收一下，再来一个面接收一下这个球体的一个阴影，可以吧？
先来，再来创建一个面，先来创建一个面，这块有一个面？ 那把这个面放在球体下面吧。
## 然后我希望让球体在这个面上有一个阴影，那阴影一会儿来做，先把这个面先加进去，可以吧？
创建完这个面了？ 把这个面加到的这个场景当中去。 c n e？ 点i的 plan，OK吧？
## 然后加进去之后，你会发现它在哪儿？
它会在零零的这个位置？ 希望是它应该在下面，并且它应该横着过来？ 是这样的一个效果。 我希望让它有这样下边这个面的这个效果，可以吧？
那就来实实现一下吧。 那我是不是就需要改变它的位置就可以了？ plan点 position，它的一个y轴变。 就可以了？
等于一个负的，负负多少？ 半径一圆球的体的半径是多少？ 十？ 那我就负十，可以吧？
## 然后我再让它进行一个旋转，是不是可以？
点 rotation 点，沿着哪个轴旋转？ x轴，好，让它旋转九十度，可以吧？ 旋转九十度。 现在来看一下它的一个效果。
刷新，现在是这样，没问题？
## 然后我这个颜颜色有点太亮了？
还是看一下这个颜色到底是。 是因为它亮的原因，还是因为灯光照射的一个原因？ 把它改成一个黑色的吧，看改改成黑色好不好使？ 改成黑色再调亮，好像看不到了，是不是？
看一下，先试一下，刷新。 ，你发现我这块改成黑色，它也会有这样的一个颜色？ 看一下，到底是怎么回事儿？ 那可能有说，是不是因为你这个面黑色在下面了，冲下面了？
那把它改成红色，看一下是上面这个面到底是哪个面？ 刷新，你发现红色它也没有改变？ 那也就是说这块设置的这个颜色应该是下面的面？ 那这样我先把这个下面的面注释掉，我就让它有上面的面，可以吧？
## 然后我上面的面给它设置一个颜色，color值，color来一个零f f零，然后零x，这是十六进制的一个数，可以吧？
## 然后把下面这个注释掉
OK，现在来看一下刷新，是不是可以？ 现在是不是可以了？
## 然后把这个颜色改成黑色，我看一下，改成黑色，刷新，你看不到了？
那只改再改一下，改成灰色，d d d d，这个灰应该会深一点吧？
## 然后你可以看一下，我把我的这个灯光，我先让它灯光，先怎么做？
我看一下，灯光我先不给它加上。 看一下我这个样式，不灯光会怎么样？ ，不给他加个灯光，你发现这个，发现这平面还是有颜色的？ 还是有颜色的。
那正常是不是希望它应该受到这个灯光的一个影影响？ 那也就是说这个材质有点问题？ 你看我现在不给他加灯光，你发现这个物体，这个样式还存在，这个平面还存在。 那也就是说这个平面材质的一个问题？
那它平面材质它不接受光？ 那希望让它接受光怎么办？ 是不是可以用这个，可以用这个麦氏 standard material，还可以用哪个？ 可以用其他的，这个材料？
可以反射光的一个材料。 可以看一下，来材料材质，不是材料材质，材质来个这个，来个这个吧。 这个是没有镜面高光？ 那我希望它的一个舞台的一个地面，它没有镜面高光的话，你就可以用这个。
那如果你希望它有的话，你就可以。 ，还用刚才的那个 standard 的这个可以吧？ 那把它改一下，改成这个。 OK，现在来看一下，刷新，是不是没了？
## 然后把颜色，把的这个灯光再加进去
## 然后这回下面分析，刷新，是不是出来了？
## 然后让这个呃平面啊放大一点，可以吧？
平面大一点，来，平面一百吧，一百多大？ 刷新一下，这么大，可以吧？
## 然后现在是不是可以看到这样的一个效果了？
有灯光的一个效果？
## 然后接下来是不是应该来实现这个呃阴影了？
就是这里面啊要实现的这个阴影。 那这个阴影怎么来实现？ 这阴影再回过头来看一下刚才的这个聚光灯。 ，回过头来看一下聚光灯，聚光灯里面有一些属性。
我刚才说这块它列举是这个示例例列举出来这个示例下面部分其实就是设置阴影的。 那下面分析，一行读一下。
## 首先，它设置了 cast shadow，代表的是这个呃的这个聚光灯，它可以投射阴影，它可以投给物体投射阴影
那就需要给它加上这样的一个属性。 如果你要想要有阴影的话，就需要给它加上这样的一个属性。 那把这个属性拷贝过来，可以吧？ 把这个属性拷贝过来，OK吧？
## 然后再接着，下面这一部分，这一部分代码其实设置的是阴影的一个分辨率
它默认的分辨率是五幺二乘五幺二的。 一会儿再来看一下，一会儿修改它，你再看一下它的一个效果，它能，它能调节哪些功能，可以吧？ 一会儿再去动态的去改变它。 先把这个阴影做出来，然后这一部分，这一部分也是来设置阴影的一个大小、样式的一个阴影大小、样式的。
那，可以想象一下，对于灯光来说，阴影是不是又是一个是一个你要看到的一个物体？ 你要看到的一个样子，你要绘制出来一个样子。 那这样的话，它是不是灯光也就需要有这样的一个相机？ 一个相机的一个功能。
那有了相机的功能之外之后，才才能绘制出，以这个灯光为视角，以灯光为视角，它它的阴影应该是什么样子的？ 相对于灯光来说，它应该是什么样子的？ 这就是这个阴影的一个位置，一个大小的一个位位置。 大小的一个问题，OK，然后，再接着往后看，这一部分一一会儿来设置一下，然后带再来详细的来说。
可能我刚才说的这句话这几句话你没有听懂？ 没有关系，一会儿来设置一下，你看一看，你自己感受一下它到底是用来操作什么的，好吧？
## 然后再接着往下，你可以看一下这个呃呃这个 spotlight 这个构造函数，这个构造函数
可以，除了可以传 color 之外，还可以传其他的参数，第二个参数是强度，光照强度； 第三个参数是从光源发出光的最大距离。 那这个最大距离什么意思？ 也就是说，一个聚光灯，它能照到的一个范围是多少？ 它能照到一个范围是多少？
它如果超出了这个范围的话，你就看不到这个光了，这个光就作作用不上了，能理解吧？ 那这个范围之内，这个范围之内。 它也是这个光照强度也会递减的，也会随着这个光照的一个距离进行一点点的递递减的，可以吧？ ，线性递减的。
OK，然后再接着第四个参数是 ang ang angle？ 它代表是光线散射角度，光线散射角度。 ，这个你可以自己来设置一下，一会儿来设置一下，你自己看一看，可以吧？
## 然后再接着就是这个呃
第五个参数了吧？ 这是二四第五个参数，第五个参数代表的是聚光锥的半径衰减百分比，半径衰减百分比。 一会儿来试一下吧，这么那个术语的一个词？ 叫聚光锥半径半影，半影衰减百分比，这到底啥意思？
一会儿来试一下，可以吧？ 其实这都是物理学上的一个词。 OK，然后还有个decay，代表是沿着光照。 距离衰减量，这个沿着光照衰衰减量什么意思？
刚才是不是说这个光源，从光源发出的光，它的它会随着距离的距离的增加，去这个光照的一个强度会递减？ 那它是怎么递减的？ 它是减几？ 它的每单位长度会减几？
是根据这个的k这个属性来设置的。 那接着。 ，来看一下这个阴影，先把这个阴影设置上，然后再一个来设置这些属性值，可以吧？ 来，再往下来看一下，阴影刚才说这个 cast cast shadow 代表的是这个灯光可以投射阴影？
灯光可以投射阴影，然后再接着再往下来看，还有什么值可以设置？ ，对于这个阴影有任何的影响，必须要设置的一个值？ 你可以看到这个 cast shadow，是必须要设置的这个值？ ，然后再接着就是沿着光照距离这个的衰减量，这个就不用多说了。
这刚才是不是说参数里面都有？
## 然后下面看一下还有哪个值需要设置？
是，position刚才也设置完了？ 这个光光的一个位置也给它设置完了。
## 然后再接着往下，shadow看一下这个shadow shadow，就是一个阴影？
这个阴影一会儿再来看它，可以吧？ 阴影设置，现在要设置阴影？
## 然后
设置阴影的话，先来看一下它吧，可以吧？ ，不一会儿看了，就现在看，可以吧？ OK，点进去，你可以看一下这个筛抖，这个筛抖属性，这个筛抖属性啊里面会有一些其他的啊属性，其他的这些属性其实设置的，其实设置的都是这个对于这个阴影的一些设置。 这个阴影设置是什么设置？
就是我刚才没有说明白的一部分？ 那个来看一下吧，来一个看一下。 那这个属性里面有个 cramer，还有一个 is spotlight shadow。 都看一下，都代表什么意思？
## 首先，第一个 cramer 代表的是这个在光的世界，它这里面有这个描述啊
读一下，可以吧？ 在光的世界，用这用于生成场景的深度图。 从光的角度来看，是不是就是我刚才所说的，从光的一个角度去看这个物体背后的那个阴影？ ，要绘制那阴影的话，那个阴影是怎么来的？
是不是应该是从光线发出来的？ 光线投影来的，光线然后照射在物体身上，物体投影出来的。 那这个这个阴影它是怎么出现的？ 它是不是应该是从光的位置啊来投影出来的？
从光由光投影出来的？ 由光打在物体身上投影出来的？ ？ 那就需要，就需要这样的一个 cramer ，这样的一个 cramer 来设置，来设置，来展来设置，设置完了展示出相应的一个样式？
## 然后你如果不设置的这个 cramer 的话，它有一些默认值，看到了吗？
它说默认值这个 cramer 是一个 perspective cramer，也就是透视投影的一个相机？ ，有从光出发的一个透视投影相机，然后近裁剪。 ，近裁剪平面为零点五，远裁剪平面？ 看一下，远平裁剪平面默认为五百，可以吧？
## 然后还有个角度，这个角度它会通过啊这个更新方法跟踪你拥有的这个 spotlight 的角度的属性啊
这个 spotlight 角度属性是怎么来看的？ 是不是就是这个 spotlight 的一个位置？ 它的一个位置，根据它的一个位置来定义的，可以吧然后再接着往下，好像。 ，这，同样 aspect 属性，说这个 aspect 属性，将跟踪 map size 的一个方面。
其实说白了，其实就是这个，这个 aspect ，这 aspect 应该是这个宽高比？ 近屏就是要投影出来的一个屏宽高比，宽高的一个比例。 那这个比例也会根据你这个系这个属性，这个属性。 这个 map size 就是在这里面设置的这个 shadow 身上的 map size 这个属性，来是来看的。
它这块设置什么？ 我的这个 aspect 就等于它俩的一个比值？ 它俩的一个比值，OK吧？ 其实这块就是一个相机，这就是设置一个相机，只不过这个相机在哪儿？
这个相机在这个灯光的这个位置，聚光灯这个位置，可以吧？ OK，然后这个一会儿再来设，可以吧？ 它并不是主要的，因为它有一些默认的一些值？ 如果它默认值不足以支撑，不足以实现你想要的一个功能了，再来设置，可以吧？
## 然后再接着看，这个灯光应该怎么来添加？
刚才是不是已经把这个这个阴影怎么来添加？ 不是灯光了，阴影怎么来添加？ 这个阴影，我刚才是不是说这个灯光需要投射一个阴影？ Cast a shadow来投射这样的一个阴影，可以，允许它投射阴影。
那除了这个灯光之外。 是不是还需要给物体加这个阴影？ 因为的阴影是由两部分组成，一部分是灯光照射，一个部分是有有灯光？ 一个部分是有灯光，灯光必须可以啊投射出阴影，才能让它投射出阴影。
## 第二个 · 不是应该有物体
是物体的阴影吧？ 应该是物体的阴影。 所以物体你也需要让它投射一个阴影？
那。 ，就需要给物体加上一个属性叫 cast shadow，也是这个属性。 给它拿过来，也就是这个 sphere，给这个 sphere 加上一个 cast shadow 这个属性，可以吧？
## 然后现在接下来是不是应该写这个阴影？
阴影再来想一下，这个阴影是不是还应该有一个作用的一个平面？ 作用的一个位置，那作用的位置是不是就是你要作用在哪儿？ 你要作用在哪儿？ 是不是希望作用在这个平面上？
那这个平面也需要有一个属性。 这个平面就需要有一个接收阴影的一个属性，接收阴影就是 receive 啊 shadow，receive shadow ，你给它打开就可以了，就是这个 plan，给它设置 receive shadow 等于 true 就可以了。 ，然后再接下来，现在阴影确实都已经写完了？ 刷新一下，你发现因为还是没有阴影，虽然设置完了，但是它没有，这是为什么？
还没有完事儿，还没有设置完。 再回过头来看一下上面。 你可以看一下，是不是上面还有几行代码没有看？ 刚才是从这个光照这一部分开始看的？
## 然后可以看一下上面这几行代码，上面这几行代码它是不是还对了的这个呃 renderer，就是渲染器做了一些处理？
那要想想要渲染出这个阴影的话，渲染器是不是也得支持此处选，支持此处这个显示出这样的一个阴影？ ，所以就需要通过设置渲染器的一些属性。 一些这个阴影的一些属性来设置这个阴影，来渲染的阴影。 怎么来设置？
看一下 renderer 身上它有个 shadow map 这个属性。 那 shadow map 这个属性代表的就是这个阴影的一些一些操作，一些一个对象。 这个 shadow map 代表的是阴影的一个对象。 这个对象身上有一些属性，还有它对象这个对象身上也有一些属性，一个是 enable 的，代表的是否是否允许渲染这个阴影。
是否允许渲染阴影？ 那如果允许的话，你就给它置为处就可以了。
## 然后第二个属性呢是这个，这个阴影，渲染这个阴影啊的一个方式，用哪种算法啊进行渲染这个阴影，计算这个阴影？
你这个值也是有一个默认值的，这个默认值就是PCF shadow，PCF shadow map。
## 然后一会儿下面分析它的一个一些可选值，可以吧？
把这两个值先拿过来，这两个属性先拿过来。 先让观察到这个阴影，可以吧？ ，那就先设置这一个吧，可以吧？ 因为第二个值有数有这个默认值，就可以不用设置。
现在来看一下，刷新，是不是出现阴影了？ 是不是出现阴影了？ ，所以，不要这个想要实现阴影的话，需要三部分。
## 第一部分就是渲染器，渲染器，允许渲染
阴影，然后第二部分就是那个物体，你需要允许投影物体，允许投影物体，物体和那个物体和灯光？ 物体和灯光允许投影，然后，还有就是这个接收，还需要你设置接收投影的。 物体，就是接收投影的物体。 允许需要允许接收投影？
接，接收阴影，阴影。 我怎么总总读投影？ 阴影，阴影的物体，接收阴影的物体。 上面那个是允许阴影？
允许产生阴影，允许生成阴影。 阴影，可以吧？ OK吧？ 现在这几个，这几部分必须要记住，可以吧？
不要落，你落一步的话，你落一个，它都可能渲染不出来。 你落一个都可以都可以渲染不出来。 OK，现在阴影有了？ 但是发现特别模糊？
那这个模糊，你可以看到它的每个像素点，你可以看到吧？ 这个像素点，那你就会发现这个像素点是不是太大了？ 那希望，是不是让它小一点？ 让它现分辨率高一点，那怎么办？
就可以设置，设置什么？ 是不是就可以来设置这个灯光的？ 可以看一下，刚才是不是看到灯光的一些属性没有说？ 下面分析，聚光灯，在哪里去了？
聚光灯里面的shadow？ 刚才是这儿。 这里，就是这些值，灯光的这些值。 下面分析灯光这些值，先把它 copy 过来设置一下，可以吧？
它这块都是负，都是默认的值，就给它设置一下，设置成一零二四，可以吧？ 设置大一点，再来看一下，在这里设置一下， spotlight。 我把这个视角先设置一下，可以吧？ 把这个一零二四，也就是渲染所要渲染的这个页面？
渲渲染需要渲染的页面的一个大小，就是这个阴影所要渲染出来的一个大小，可以吧？ 这个是一个像素比，它会拿到这个像素比的，可以吧？
## 然后近平面，最近近平面来个一吧，然后远平面一千，可以吧？
下面分析现在的一个效果，它有什么区别？ 刷新，你会发现是不是变小了？ ，变比较细致了？ 每个像素点都变小了，可以看清吗？
应该没有什么问题？ 你会发现，更加的圆润了？ ，没有刚才那么模糊了？
## 然后再接着，如果你想要再给它放大的话，再给它放大或者放远一点或者小一点怎么办？
我是不是就可以调节这个距离？ ，调节远近平面的一个距离，设成一百，再看一下，现在好像没有什么影响？ 来个。 ，此处看，远平面距离，近平面距离来个五百？
看一下，刷新，你看不到了？ 五百你看不到了，因为它不在这个区间了？ ，一百还可以？ 一百还可以，一百可以看到是不是？
此处个一百零一，你再看一下，刷新一百零一也可以？ ，一百五，下面分析一百五。 刷新一下，一百五也可以？ ，发现好像都可以。
来二百？ 我觉得二百应该够呛了！ 为什么我这二百不够呛了？ 可以看一下，我的这个灯光的位置是不是在一百的一个位置，一百一百的一个位置？
## 然后一百一百的一个位置到这个球体，你可以看一下到球体这个距离，球体的距离是多少？
到球体距离应该是一百。 ，看一下，一百乘以一百再乘以一个根号二？ ，就是立方体的一个斜边的一个长度？ 立方体斜边的一个长度吧。
就是看一下，来绘制一个图吧，画图。 此处画一个立方体，不是这个，重新来这个吧。 就先这么画着，行吧？ 来画个立方体。
OK，这是一个立方体？
## 然后，可以看一下啊
我的零零点是不是在这儿？ 我往下点，这个也来一个竖线。 这块也来个竖线，这个竖线我想让它有一点，这样吧，就先这样吧，先这样吧。 OK吧？
这是一个立方体，我零零点可能在这儿？ 零零点，我这块画着的是零零点在这儿，然后一百一百是不是应该在这儿？ 那它的一个距离，是不是就是要计算的是这个距离？ 这个距离怎么来算？
是不是应该把这个都连上？ 这应该是，这是例如这是一百？ 这块是一百，来画一下。 换个颜色吧，这个颜色换一下。
这个要计算的是这个这条边？ 来，那这条边怎么来求？ 是不是应该用勾股定理？ 它平方加它的平方，这是多少？
这个平方是一百？ 这是一百。 这是100，这是100倍根号2，根号2？
## 然后你可以算一下，啊100的平方加上100倍根号2的平方，100倍根号2的平方是多少？
来算一下吧，这是sqrt，来用math来算一下，math点sqrt？ 来谁的平方是100的平方？ 100乘100加上100倍根号2。 的平方就是一百乘以一百再乘以一个二？
## 然后下面分析，这是多少？
是不是一百七十三点多？ 也就是说，能看到的一个距离，能看到的一个距离，也就是这些？ 它会根根据，它会，现在是不是没有设置这个默认的一个距离？ 没有设置距离？
它的距离它的距离，它会根据这个距离，一点点的这个光照强度增减消减。 能理解吧？ 它的光圈照强度会消减的，所以到这儿的时候，可能就看不到这个灯光了。 那下面分析一百七十五可不可以？
刚才我是不是设置成二百？ 这是二百近平面。 那此处个一百，不对，二百一百，一百七十五？ 一百七十五，看一下，你再来看一下刷新，是不是还是一百七十五有？
刚才是多少计算出来的？ 一百七十三是不是？ ，来，这个距离是一百七十三？ 再过来看一下这个图，也就是说，这个灯光照着在这儿的时候，这是一百七十三，它会一点点递减？
一点点递减，但是它还不能即刻就递减到零，它不能即刻递减到零。 它是怎么来递减这个强度？ 每一次都减一还是减几？ 可以过来看一下，它的一个默认值就是那个 decay。
默认值？ 来找一下，这，D E K D E C，这，D E CA Y，这个距离沿着光照距离的衰减量，这个衰减量缺省值是一？ 那也就是一，是一？ ，然后还有个 distance ，是说如果非零的话，如果非零的话，那么强度会从最大值会从最大值当前灯光位置处。
就是当前灯光的位置是最大的，这个强度最大的？
## 然后按照距离线性递减到零，对吗？
那我看看，这是非零的情况，那缺省值是零，是不是？ 那零的情况它不会这个按照线性进行一个递减？ 那它还是会一点点减的，还会递减的，只不过它不是线性了。 那它不是线性的话，这个就没办法啊来计算了？
那可以设置一个吧。 设置一个它的一个距离，可以吧？ Smart Light 点 Distance ST A N C 等于我让它等于一个二百，可以吧？ 就是二百这个区间内，可以吧？
它的这个区间内，到二百的那个位置为零。 那我现在设置一百五的话，刷新，你会发现很暗？ 可以看到吧？ 它会很暗。
## 然后这个灯光为什么我设置一百七十五的时候？
它看的过来，刷新一下，你可以看一下它的一个样式。 一百七十五的时候，可以看到这个阴影？ 也就是说，来再过来想一下，灯光位置在这儿？ 灯光位置在这儿。
那我希望展示的是灯光位置到一百七十五不？ 灯光位置距离灯光位置是一百七十五到一千的，一千的这样的一个距离的内容。 ，呢可以看到，然后这个。 这一部分距离是多少？
这一部分刚才算是173？ 173。 那看到的这个物体是不是就在往后了？ ？
那也就是在往后，能看到这个阴影？ 那再接着往下？ 再接着往下就是，如果它要超出了，也就超出了这个。 如果要是超出十？
我看180？ 180，它能不能看到？ 刷新，你会发现小了？
## 然后190它就没了？
刷新。 一百九就没了！ 这是怎么回事儿？ 来说一下。
刚才是不是说这个这一部分展示它与这个根据光的位置，光的位置它有一个相机？ 光的位置它有个相机，然后这个相机就要看到这个物体？ 看到这个物体的一个投影，那个投影，要看到那个投影，那个投影的展示，投影展示是不是在这儿？ 在下面那个平面上？
那我那个平面应该在哪儿？ 是不是？ 平面应该是距离这一点，这是原点？ 这个原点还做了一个球？
做了一个球，然后这个平面应该是球的下边？ 那距离这块儿是不是应该有一有这个十啊十像素的一个位置？ 十个单位的一个位置，那也就是说从这儿到那个十像素位置，看能不能看到？ 它这个也就是说那个平面，下面那个平面。
是否在的可视范围内？ 可视范围是不是就是近平面距离到远平面距离？ 近平面距离是不是一百九？ 远平面距离一千？
那一百九可以过来再看一下，这个是一百七十三？ 再加上下面这个应该是一百八十三？ 一百八十三，那也就是说，看一下这个近平面是否在这个区间？ ，如果它要在一百九，一百九是不是超出去了？
出到这个平面下面这个平面之之外了？ 下面这个平面我画一下，这平面。 ，我那个好像还没有那个？ 自己画吧，自己画吧。
没有平行四边形就得自己画了？ OK，这样可以吧？ 那它也就是说，我的这个。 这个近平面到远平面的一个距离，它已经超出了这个平面的一个位置？
超出了我的平面位置，跑下面去了。 近平面一百九，它跑下面去了？ 距离这个点一百九，跑下面去了，所以就看不到了。 那如果一百八？
它在里面？ 在上面，在上面的话，看到的这个样式，看到这个投影的一个样式可能会啊小一点？ 可以回过头来看一下，因为一百八的话可能看不全，可以看一下，一百八能不能看全？ 刷新一下，刷新一下。
你看，你会看一部分，它没有那么大？ ，再来十？ 十是不是可以？ 十就会可以，一也可以，一也可以，也是一样的，可以吧？
这就是投影，这是投影。
## 然后再接着往下，看一下还有哪里？
还有哪里没有说？ 是这个近平面这都说了？ 还有这个视角这块你自己。 ，这个是这个视角，这个相机，就是灯光以灯光那个位置的那个相机，它的一个视角，你也可以来设置的，可以吧？
看你自己想设置就设置一下，好吧？
## 然后下面分析还有什么没有做？
再下面看一下这个效果和这个效果有什么区别？ 好像就是外围的一个区别？ 外围的区别，我把这个距离先给它加进去，可以吧？ 距离来个三百。
来个三百，看一下，刷新，它会暗一点？ 那再大一点，五百，或者它能照到五百像素的一个距离，再大一点，九百，刷新，会亮一点？
## 然后看一下，还有哪哪里没有做？
## 接下来是不是就是这一部分？
不是这个，这个刷新，你会发现我这块有一圈儿？ 也就是聚光灯所看到的这一圈。 那看一下是不是因为这个，聚光灯的一个一个位置的问题？ 因为它的位置可能会影响？
看一下这个位置，我之前写的是哪个位置？ 直接给它拿过来，位置就是这个灯光那个位置？ 灯光的位置，灯光的位置好像是零的位置？ 来给它设置成零零。
零的一个位置吧，灯光是零吗？ 我这块设的，看一下，是零四十零，零四十零，来看一下，刷新，变成这样了。
## 然后这回你发现它是不是就有那样的一个效果？
但是好像跟那个效果还有一点区别？ 我把这个 position 注释掉，再来看一下，刷新。 我没有给他加这个距离？ 我没有给他加距离，但是发现它现在是这样的？
看一下我的这个，看一下还有哪里有没有做？ 它为什么这个这么亮？ ，可能是因为这个平面的一个材质的问题吧？ 你可以看一下平面这个材质，我这块是不是有个高亮的一个位置？
你看到了吗？ 这个点，那这是一个高光的一个点？ 那用的。 是没有高光的点？
没有镜面反射的一个点，所以看到的没有那么亮。 那如果想要那样的一个效果，就直接把这个材质改一下就可以了，改成可以出现高光的一个效果。 这回看一下，刷新，是不是就出来了？
## 然后你会发现这个聚光灯它是一个圆形的？
应该上吧？ 这就是聚光灯的一个效果。 玩一玩，其实就自然而然就出来了，可以吧？ 玩一玩，这些灯光都比较好玩，是不是？
来，看一下，现在是不是可以了？
## 然后感觉还是有一点点的这个区别？
差别，那这个差别可能就是这个调试的这个大小的一个问题，这个大小的一个问题。 这个大小也可以给它设置一下，看一下吧。 一百，我给它设成一百，看一下。 刷新，好像还不行。
十，刷新，可以。
## 然后看一下这个一零二四，我把这个一零二四再
改大一点？ 二零四八，这是你自己来设置的。 刷新，好像没有任何的一个影响？ 来，我再给它，我把这个注释掉，用默认的，看一下。
刷新，默认的也是这样？ 那可能，这块儿就是这样了。 可能是因为，我知道了。 看一下现在的这个区别，这两个页面的一个区别是什么？
是不是平面的一个位置？ 平面的一个大小，只需要把平面大小放大，是不是就可以了？ 给它整个二百，二百，刷新，是不是可以了？ 或者你给它来个一千，平面？
你可以来个一千，刷新一下，是不是也是一样的？ 这回是不是出来了？ 可以吧？ ，还有问题吗？
应该没有什么太大的一个问题了吧？ 把这个往这边缩小一点，好像这回是一样的？ OK吧，那以上，以上就是这个聚光灯这一堂课的内容。 聚光灯这一堂课内容，那我再来说一下，还有一个点没有说，就是这个聚光灯它默认的一个指向，朝向，你可以看一下这些属性。
随着看一下这些属性，你就可以了解一下这个聚光灯。 这个聚光灯默认的朝向是零这个朝向的，就是灯光的位置。 指向原点的一个位置，指向的原点的一个位置。
## 然后你可以看一下它这里面属性，那个 angle angle
刚才说这个聚光灯位置以弧度表示聚光灯的最大范围，是不超过这个？ 不超过二分之派。
## 然后最大值是三分呃，不是这个默认值是三分之派？
那给它设置一下，看一下可以吧？ 它不说这个值，这个值是第几个参数？ 看一下，第二个参数是强度，第三个参数距离？ 那都给它写在参数里面看一下。
第二个参数强度，第三个参数距离，距离来个九百吧，或者一一千。
## 然后第三个参数，第第四个参数了哈
第四个参数，第三个参数还是第四个参数？ 这个 angle 是散射角，光散射的一个角度？ 那我就先给它用这个二分之派，你看一下。 默认三分之派，我先用二分之派看一下，那也就角度变大了？
## 然后再接着，我看一下，先看一下这几个参数吧，可以吧？
先看一下这几个，来刷新一下，看一下效果。 刷新，你会发现变大了？ 它的一个照亮的一个区域变大了。
## 然后再接着，再接着，这样我把这个阴影，我把阴影这个位置出来一点，可以吧？
或者是水平方向移动一点，让它有个阴影。 刷新。 ，我的阴影？ 阴影怎么没有加上？
来，这样吧，我把它们分别来写一下，看一下可以吧？ 可能阴影是不是因为这块儿这块儿的原因？ 它是一千或者一万，写大一点，可以吧？
## 然后，sport dot point angle 等于三二分之派
这回来刷新一下，你可以看一下。
## 然后这个位置来
四十，斜着点照，可以吧？ 四十，四十，在这儿，往这边照，没问题吧？ ，然后好像这个阴影怎么还是没有出来？ 我看一下，这阴影，我这块来负四十吧，往右侧写，倾斜，OK吧？
## 然后，这个阴影哪儿去了？
看一下，这个阴影，我的阴影刚才没有让我给取消掉了吗？ 没有吧？ 这里有是不是？ 那我看一下，是不是哪里的原因？
是这个角投影投射角度的一个问题吗？ 把这个角度写成三分之派，再看一下，刷新一下，是不是出来了？ ，那我知道了。 那这个角度是什么？
是不是应该是由这个灯光发射出来的？ 可以看一下，灯光发射出来九十度的一个范围内照光照亮？ 九十度的一个范围，也就是，它要是我这块儿设成九十度之后，也就是它是水平的了？ 它水平照亮的，水平照亮的话，是不是就看不到这个啊阴影了？
它是水平方向的了。 那如果你这块儿来个三分之派，就默认值三分之派，是不是六十度？ 六十度的位置进行一个照射，六十度的位置进行一个照射。 OK吧？
## 然后再接着往下，再接着往下啊
再来看，如果要是零的一个位置？ 这儿来零，直接来零零度，angle等于零。 刷新，没了，是不是？ 没了。
那也就是说它的灯光是这样子的？ 看一下，画一下。 它的灯光正常的正常的话，它是六十度一个指向？ 六十度一个指向应该是以这一点啊这一点，然后六十度啊往下照射？
往下照射六十度的一个角度。 这样来进行一个照射，可以吧？ 这样来进行照射。
## 然后，如果你要是九十度的话，九十度的话，它是这样的平行的照射了，照射了？
平行的照射了。
## 然后，要设置成零度？
零度是垂直于纸照这一块吧？ 纸照它的对面？ 它的下方正下方？ 那其这边部分这半部分是不是就没有了？
能跟上吧？ ，这是这个聚光灯的一个效果，一个效果，自己回去玩一玩可以吧？
## 然后再接着它下面还有什么？
还有什么值？ 这个半影衰减这个值还不知道是啥？ copy 过来看一下吧。 ，哪儿去了？
复制一下，零到一之间的值？ 来设置一下，spot mask 点它等于。 零点五，看一下，它默认是啥值？ 默认是零？
零点五，试一下刷新。 ，一个虚化的一个效果吧？ 衰减半影衰减就是边边这个虚化的一个部分？ 就是这个最外层，一个虚化？
半影，就这种半半影的一个效果，对吗？ 是这样的吗？ 感觉像是这样的？ OK，然后下面好像还有个target，它给的代表的是目标。
目标位置，目标位置，灯光的目标位置，默认目位置是零。 下面分析，这是什么？ 这是什么？ 来设置一下，看一下有有什么效果。
还没用过这个东西。 ，第二 target t a r g e t，那这样，我先给它设置成 fear，可以吧？ e r e 就是这个物体。 我看一下它会有什么变化？
在这儿刷新一下，没有任何的变化，是不是？ 这个，我知道为什么没有默认的变化了，是不是就是因为这个球体它就是在这个零的一个位置？ 我让这个球体变一个位置，这个球体，我给这个球体换个位置，p h e s p h e r e？ 点 position 点 set，重新定义一个位置，定义到哪儿？
x 轴为负。 五十，y轴负五十，z轴零，可以吧？ 下面分析，它应该下来了？ ，然后发现它现在变成这样了，是不是？
或者我这负十试一下？ 负十，负十，看一下刷新，到这儿了？ ，y轴我不让它变了，y轴不让它变了，因为y轴它变化的话会会到印。 到那个平面下面去？
我让这个 Z 轴进行一个变，复式。 再来看一下，刷新。 ，下面分析。 如果不加这个 Target，看一下它的一个效果，它的效果是这样的？
它的效果往里去了？ ，然后如果加上，好像感觉没有任何的一个变化。 ，灯光的一个位置是不是发生变化了？ 它的位置发生变化了吧？
可以看一下。 可能有一些觉得这个高光会影响你的视觉的一个效果？ 那我把这个高光去掉，改成再改回去，改成那个，最开始用到的那个，最开始用到哪个？ 是这个吗？
来，看一下，飞用这个吧。 没有高光那个材质。 OK，下面分析，刷新。 ，好像我这是不是哪里有问题？
没有高光材质变这样了？ 还是加上这个光高光吧，都看不着了？ 用这个是什么？ 镜面高光的材质，PUG。
我看一下，在。 用这个，物理网格的这物理的这种形式看一下，哪个更好一点？ 刷新，这个还反正感觉都一样，是不是？ 感觉好像差不多，只是这个细之细细微的一点点变不一样？
不同细微的部分，应该就是这个粗糙程度？ 表面的没关系，那就先这样吧，可以吧？ 你就知道这是一个聚光灯的一个效果，聚光灯是这样的一个效果。
## 然后刚才说的那是哪个值？
Target目标的，应该就是确定这个光线的一个光线的一个方向的。 这个他给的应该是确定光线的一个方向的。 ，刚才说默认的方向是零的一个位置？
## 然后如果你要设置这个呃，他给的这个属性的话，他会指向当前这个属这个呃
这个物体，这个物体，这个位置不是物体，这个位置哪去了？ 这儿？ 这个位置，这个物体的位置，所在的位置，它是指向这个位置的，并不是这个物体，可以吧？ ，然后自己回去玩一玩，自然而然就出来了，可以吧？
玩一玩去，好吧？ 自己动一动手。 OK，那本堂课就先到这。 本堂课主要就是把这个聚光灯的这个效果用了一下？
感觉还是挺，挺好玩的？
## 然后嗯，可能有说，他这个怎么出现这些线？
这些线其实是一些辅助线，辅助线的问题。 下一堂课，或者是我找一堂课来说。 它这里面，我现在先铺垫一下。 它这里面有一个，有个 helper，我记得这里看辅助对象，这个辅助对象它就会给你构建出这样的一个辅助线，就刚才看到那些辅助线。
然后找一堂课来说吧，可以吧？ 那本堂课就先到这，下一堂。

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

## 相关资料

- [three.s.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_three.s~4d4d3c62.pptx)
- [threejs-demo1.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-demo1~88378937.pptx)
- [threejs-geometry.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-geometry~4d0867ab.pptx)
- [threejs-light.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-light~1c34eaec.pptx)
- [threejs-metrial.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-metrial~148eb003.pptx)
- [threejs-texture.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-texture~c0370b25.pptx)

---

⬅️ 上一篇：[5-threejs光源之平面光光源](7-5-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E5%B9%B3%E9%9D%A2%E5%85%89%E5%85%89%E6%BA%90.md) ｜ 下一篇：[7-threejs点光源补充-阴影](7-7-threejs%E7%82%B9%E5%85%89%E6%BA%90%E8%A1%A5%E5%85%85-%E9%98%B4%E5%BD%B1.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
