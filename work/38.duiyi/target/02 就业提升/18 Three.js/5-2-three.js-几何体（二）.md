# 2-three.js-几何体（二）
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 29 分钟 ｜ **篇目**：1454 / 2037

**导语**：Three.js 内置几何体第二弹——**Circle（圆）/ Cone（圆锥）/ Cylinder（圆柱）/ Dodecahedron（十二面体）/ EdgesGeometry（边缘几何体）/ ExtrudeGeometry（挤压几何体）**，外加两个重要概念：**BufferGeometry vs Geometry 的选型** 与 **Group 组**。

## 本篇路线

- **BufferGeometry vs Geometry**：**Buffer 版把所有顶点信息存入缓冲区一次性绘制**（WebGL 缓冲区思想，省 GPU/CPU 资源——不用一个顶点一个顶点往着色器里塞）；**简单图形用 Geometry，复杂/大量图形用 BufferGeometry**；**两者用法和参数完全一样，统一用 Buffer 版**
- **CircleGeometry（圆）**：坑两连——**相机 position.z 不移（100）看不到东西；半径默认 5 太小改 50**；**只显示一面 → 材质加 side: THREE.DoubleSide（双面渲染）**
- **ConeGeometry（圆锥）**：参数（半径, 高度, 分段数, 高度分段数, **openEnded 底面开放/闭合，默认 false 封闭**）；**坑：多个几何体挤在同一位置 → position.set(x, y, z) 错开**；**圆锥默认指向侧面 → rotation.x = Math.PI / 2 让它冲上**；想开口要传全第四、五参数
- **CylinderGeometry（圆柱）**：参数（**上表面半径, 下表面半径——相同是圆柱、不同是圆台**, 高度…）；**坑：位置超出可视区域就看不到（z=80 太远 → 0）**
- **Group 组**：每个物体单独旋转太麻烦 → **`const group = new THREE.Group(); group.add(mesh1); group.add(mesh2); scene.add(group);` 一次渲染整组**
- **组属性（继承自 Object3D）**：**castShadow 生成投影 / children 子元素 / matrix 矩阵 / position / rotation（group.rotation.y += 0.01 整组绕自身原点转）/ scale 缩放 / receiveShadow 接收阴影（光照篇细讲）**；**组内物体的坐标是相对于组的**（group.position.set(0, 80, 0) 整组上移）
- **DodecahedronGeometry（十二面体）**：参数（半径, 增加顶点数默认 0）；**材质 wireframe: true 显示线框**（好看，材质篇细讲）
- **EdgesGeometry（边缘几何体）**：**根据一个几何体找出边缘绘制线**——`new THREE.LineSegments(new THREE.EdgesGeometry(geometry), material)`；**与 wireframe 的区别：EdgesGeometry 永远显示边，就算材质在显示面**
- **ExtrudeGeometry（挤压几何体）**：参数（**Shape 形状**自己画：moveTo/lineTo 连出矩形；**配置对象**）；**配置项**：**steps（沿挤出样条的深度细分点数，默认 1）/ depth（深度）/ bevelEnabled（是否斜角，默认 true，false 是直的）/ bevelThickness（斜角厚度）/ bevelSize（斜角延伸距离）/ curveSegments（曲线上的点数，默认 12）**——每个参数自己拖着玩一遍就懂
- 还有 **PlaneGeometry 平面 / SphereGeometry 球体**，自己试；下篇讲材质

## 正文

### 一、选型与两个初始坑

**BufferGeometry = 缓冲区版**：顶点数据一次性入缓冲区、一次绘制——**大量/复杂图形必用，节省性能**；两者参数用法一样，**本篇统一用 Buffer 版**。

第一个几何体 Circle 就踩两坑：**相机不动看不到（position.z 设 100）；半径默认 5 小得看不见（改 50）**。还发现**圆只有一面**——材质加：

```js
const material = new THREE.MeshBasicMaterial({ color: 0xff0000, side: THREE.DoubleSide });
```

### 二、圆锥、圆柱与 Group

**圆锥**：`new THREE.ConeBufferGeometry(50, 50, 32)`（半径、高度、分段数…）；**默认指向侧面**——`cone.rotation.x = Math.PI / 2` 让它立起来；**openEnded 默认 false（封闭）**，要开口得把第四、五个参数都传上。**多个物体记得 position.set 错开，不然全叠在原点**。

**圆柱**：`CylinderBufferGeometry(上半径, 下半径, 高度…)`——**上下半径相同是圆柱、不同是圆台**；**z 设 80 直接飞出可视区域**，看不到东西先怀疑位置。

**物体多了单独旋转太啰嗦 → Group**：

```js
const group = new THREE.Group();
group.add(circle); group.add(cone); group.add(cylinder);
scene.add(group);          // 一次挂整组

group.rotation.y += 0.01;  // 整组绕自身中心旋转
group.position.set(0, 80, 0);   // 组内坐标都是相对组的
```

组有 castShadow（生成投影）、receiveShadow（接收阴影，光照篇细讲）、children、matrix、position/rotation/scale。

### 三、十二面体、边缘与挤压

**十二面体**：`DodecahedronBufferGeometry(50)`（第二参是细分顶点数，默认 0）；**wireframe: true 看线框更直观**。

**边缘几何体**——给任意几何体描边：

```js
const line = new THREE.LineSegments(
  new THREE.EdgesGeometry(dodecahedronGeometry), material
);
```

**和 wireframe 的区别**：**EdgesGeometry 永远只画边缘线**——就算把材质改回显示面，它依然给你一个线框。

**挤压几何体**——把 2D 形状挤出 3D：

```js
const shape = new THREE.Shape();
shape.moveTo(0, 0); shape.lineTo(0, 408);
shape.lineTo(128, 408); shape.lineTo(128, 0);   // 画个矩形

const mesh = new THREE.Mesh(
  new THREE.ExtrudeBufferGeometry(shape, {
    steps: 1, depth: 16, bevelEnabled: true,
    bevelThickness: 1, bevelSize: 1, curveSegments: 12
  }), material
);
```

**配置逐个玩**：**steps 深度细分层数（默认 1，2 就是两层）**、**depth 挤出深度**、**bevelEnabled 斜角开关（false 变直角）**、**bevelThickness/bevelSize 斜角的厚度与外扩距离**、**curveSegments 曲线点数（默认 12）**。剩下 PlaneGeometry、SphereGeometry 自己试——**下篇讲材质**。

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来学习一下 SolidJS 里面的这个已经封装好的几何体，可以吧？ ，一些比较常见的一些几何体，像这个立方体？ 先看一下这个立方体。 立方体之前用过？
在第一堂课的时候就用到了这个立方体，绘制一个立方体。 这个立方体的话，只需要啊调用一下它的这个构造函数，然后里面去传递啊相应的一些值就可以了？ 一些参数就可以了。
## 然后这个参数的话
立方体的一个参数是不是就是一个宽度，还有高度，还有一个深度？ 只需要传递这些值就可以了。
## 然后，下面分析，然后下面分析它的这个文档，文档里面这个几何体，发现有很多长得很像的？
像这个 box buffer geometry，还有这个 box geometry？ 那它俩到底有什么区别？ 此处说一下它俩有什么区别。 你可以点进去你看一下。
其实这个 box box buffer geometry。 它是一个立方缓冲的几何体。 那什么叫立方缓冲几何体？ 还记得WebGL里面的一个缓冲区的问题吗？
之前在说，在做这个立方体的时候，在WebGL里面，在做立方体的时候，是不是可以用顶点直接去绘制这样的一个相应的一个顶点？ 每一个顶点都放到的着色器当中去？ 一个来放置。 那的缓冲区，如果要有了缓冲区之后，在 制作一个复杂的一个立方体的时候，制作一个复杂的一个图形的时候，图形的时候，是不是只需要啊把的顶点啊顶点信息存储到缓冲区当中去，然后啊一次性的进行一个绘制？
也就是一次性的进行一个绘制，那就那是不是就节省了一些的GPU的一些资源？ CPU的资源吧，因为不需要把顶点一个的去添加到的着色器当中去了？ 不需要把顶点一个的去添加到着色器当中去。 而是直接把这些顶点数据啊一起放到的缓冲区当中去，然后啊再通过的着色器进行一个绘制？
是这样子的。 那在这里的这个 buffer geometry 和 geometry ，这 box buffer geometry 和这和 box geometry，它俩的区别其实就是这样的，就是这样的，就是 box buffer geometry，它是把你所有的数据、所有的信息啊顶点那些信息。 都放在缓冲区当中去，然后用的时候，直接去缓冲区当中去拿，就不需要一个顶点一个顶点去往的这个着色器里面去添加了，可以吧？ 那这是这个这两个区别，这两个区别。
## 然后再来看一下，再来了解一下啊其他的，你可以看一下这些几何体，box这个盒子立方体的几何体，我就不来说了，不用了，可以吧？
因为第一堂课已经用过了？
## 然后此处说一下这个 Buffer Geometry 和 Geometry 什么时候来用？
像这个 Geometry 的话，你在绘制一个简单图形的时候，可以直接用，可以直接用，可以直接用。
## 然后如果要是 Box Buffer Geometry 的话，呃建议你在一些复杂的啊复杂的一些形状的时候，几何体的时候，可以拿过来用啊
一些复杂的，你要做很多的这样的一个立方体，很多的立方体，建议你用这个 Box Buffer Geometry。 可以吧？ ，会节省很多的很多的一个很大的一个性能，节省很大的一个性能，也节省了一些资源？ OK，然后再往下，接下来今天从哪个开始？
从circle这个开始，可以吧？ 那用的，直接都用buffered memory的，可以吧？ 都用这buffered memory的，因为它比较节省性能，它比较节省性能？ 节省资源，然后。
下面分析，其实这个 Buffer Generator 和这个 Generator 它们的使用方式都是一样的，传递的参数都是一样的，都是一样的。 OK，再接着往下，来用一下吧。 这个 Circle Buffer Generator 它代表的是一个圆形的一个缓冲体？ 它只是一个圆形，圆形。
那拿来用一下，可以吧？ 把它 copy 过来，把这个示例代码直接 copy 过来了，可以吧？
## 然后拿的拿哪个？
拿第一堂课的代码吧，可以吧？ 把这个代码删一下，或者是把下面这块Jupyter这块删一下，这块都删一下，下面这里都删一删，把上堂课代码删掉，然后在这里删一删？
## 然后把Jupyter放在这儿，我看一下，然后这个circle circle这就不是cube了？
这块就都给删删掉吧。
## 然后这里这个材质我也都给它删掉，OK吧？
## 然后把材质放在下面去，放这儿来，或者直接放这儿吧
的材质就给它删掉了，注释都给删掉了，可以吧？ OK，Circle？ OK，现在来看一下，Geometry Geometry把上面Geometry删掉，OK吧？ 现在来看一下样式，刷新，不是这个，不是这个。
不是这个代码，来看一下这个代码。 来，右键审查一下，好像报错了？ ，cube cube的问题，把这个cube改一下，改成的circle是不是？ 给看一下，刷新。
一面，好像没有渲染出来？ 把这个背景颜色改成黑色的，可以吧？ 改成黑色，就不让它这个颜色就不设置了，可以吧？
## 然后打印一下geometry，g e o m e t r y
这 U M E TR Y，看一下，Geometry 有？ Geometry 是有的。
## 然后看一下怎么回事儿？
看一下这儿，Circle Geometry 没问题？
## 然后渲染这样的一个样式也没有什么问题？
感觉没有任何的一个问题。 ，看一下，是不是因为的相机的问题？ 你可以看到现在相机在哪儿？ 看一下相机在哪儿，Camera。
看一下相机在哪儿？ 相机的位置 position 零那个位置？ 有移动相机？ 所以你看不到。
可以移动一下相机， CM CM ER A？ 点 position 点 z 等于一个一百。 来看一下，刷新，离的有点远？ 离的有点远啊，离近一点？
十？ 刷新，你看到还是不行？ 还是一百吧？
## 然后这个
现在不是远近的问题了，现在是这个大小的问题？ 它是五像素，五像素是不太小了？ 半径是五像素太小了，来个一百吧，一百像素可以吧？ 那一百像素的话，我这块这块五十像素吧，别别一百了，五十像素可以吧？
这块来看一下，刷新是不是可以？
## 然后现在看到的是这样的一个呃圆儿？
## 然后现在你只看到一面？
要想要看到两面的话，需要给这个材质里面添加一个属性。 叫 side 这个属性？ 来个 double side 就可以了。 D three three 点 double side。
来看一下，刷新。 这回看到的就是两面了，它旋转就是两面的一个旋转？
## 然后，再接着往下，再接着往下，这是一个圆儿？
圆儿。
## 然后再接着往下还有什么？
还有再往下。 再往下还有个圆柱、圆锥体？ 圆锥体也给它拿过来试一下，可以吧？ 那把这个圆儿保留，然后再画一个圆锥体，可以吧？
在这里画一个圆锥体，然后这块儿来个 cone，cone geometry，可以吧？
## 然后 cone，我其实或者是我让这个材质都是一样的吧，可以吧？
材质都是一样的，都是第一个。 都是这个 material，可以吧？
## 然后可以看一下，然后把它们的位置错开，要不然它们都在一个位置
你看一下，现在如果不改变位置的话，它怎么样？ 刷新，好像没有旋转了。 看一下，旋转？ circle，下面分析，怎么回事儿？
可能就是因为这个。 ，放在一个位置上了？ 放在一个位置上了。 给它改一下位置吧。
这个 c o n e . dot position ，还可以通过 set 这个方法啊来设置。 来，还可以用 set 这个方法来设置它的一个位置，设置它的一个位置往左移一点吧，就是二十像素、三十、五十像素、五十像素，然后 y 十像素，然后 z 十像素。 看一下，现在刷新，不是这个页面，刷新也出来了？ 看到了吗？
一个圆锥，然后这个圆锥好像不对，这个圆锥是竖着的，横着的？ 可以看到圆锥默认是啥样子的，默认应该是指向的？ 那想让它进行一个旋转的话，就可以让它进行一个旋转？ 想让它冲上的话，进行旋转点儿，rotation 点沿 x 轴旋转吧。
等于九十度，是不是可以？ 下面分析，刷新一下，它是不是旋转过去了？
## 然后看一下，这为什么？
我的 geometry 写的不对？ 这两个都是圆盘？ 圆盘，我这回？ 这回？
是不是一个锥体了？ 一个锥体，然后这锥体也是有点小，给它写大一点，可以吧？ 这回？ 来个五十二十，二十。
看一下这了，看看一下它的一个文档。 这里面设置的是什么？ 第一个，第一个参数是半径？ 这个半径。
第二个参数呢是高度，高度。 第三个参数是这个分段数？ 分段数。 那这样吧，来一个半径，半径五十，高度为五十，可以吧？
## 然后分段数你自己随便设，可以吧？
## 然后
这四个参数你也可以来设，也是高度的一个分段数？ ，竖直的方向的分段数，然后还有这个，open的这是啥？ 这是什么？ 看一下，指圆锥体底面是开放的还是闭合的？
默认是封闭的。 下面分析，让它进行一个旋转，你就只能看到了。 现在的是不是以平移的有点啊没有？ 平移的还是有重叠的一部分？
我让它俩分开，分开怎么来分开？ 直接给它来。 向上也平移五十，刷新一下看一下，还没有分开？ 那平移八十，八十可以？
## 然后让这个题也让它进行一个旋转，点rotation，点x，先让它沿x轴旋转零点零一？
## 然后再让它沿y轴旋转点
rotation 点 y 等加等于零点零一，然后下面分析，刷新，是不是可以？ 你会发现它是一个这样的一个哦圆柱啊圆柱体，然后它是闭合的？ 那如果不想要闭合的话，就接着往下来写。 你可以给它来，有一个 force？
来一个 force，看一下好不好使？ 直接写可不可以？ 看一下底面是开的还是闭合的？ 这样让它只显示正面，可以吧？
只显示正面。 小心看一下，这回底面好像还是开合闭合，还是闭合的是吗？ 这么来给它设置一下，给它设置中间第几个参数？ 下面分析，第三个参，第四个参数？
第四个参数也给它写一下吧，然后第五个参数。 写下第四个参数，写上看一下好不好使。 刷新一下，好像没有什么变化？ 还是一直都是闭合的。
看一下，默认就是 false ，false 就是封顶。 来个 true，来刷新，这回，那个值默认是这个 false？ ，这回是不是没了？ 这回没了！
这个是不封顶？ OK吧？ 那这就是圆锥，圆锥？
## 然后再接着往下再来看，再来看还有什么圆锥？
## 然后再往下，再往下，圆柱？
圆柱也是一样的，都给它拿过来，可以吧？ 往里加上，加进去。
## 然后发现，你看我现在加这么多，我现在加了三个了？
加三个了。 我每次旋转的话，我还单独的进行一个旋转？ 而且我加的话，每一个一个加，这样会很麻烦，对吗？ ，还是为了节省的性能，还有还可以怎么办？
在 Three.js 里面，它还提出了一个概念叫组的一个概念，也是一样的。 把几何体都哦都拿过来，几何体都有哦都有，都给它放在一个组里面，然后一起把组整个组渲染到的这个场景当中去。 可以吧？ ，然后一会儿来说一下组，先把这个圆柱体先实现了，可以吧？
这么吹，这么吹，OK吧？
## 然后这个颜色这个材质都用一样的，可以吧？
材质都用一样的，OK。
## 然后你看我直接加的话，应该也是可以的啊
## 然后把它的位置也改一下，C Y
position. dot set. 让它往下移一点吧，移多少？ 五十像素，移八十像素吧。 ，向下？ 零，八十，八十。
OK，看一下。 来刷新，还是有点小，是不是？ 这负，这有点小，给它放大一点。 圆柱体。
来个，五十，看一下吧，或者五十一百，可以吧？ 五十一百，看一下，刷新，好像还是这样？ 来平移一下，平移到一百八十的一个位置上去。 怎么感觉这么别扭？
看一下，这个圆柱体，圆柱体的这几个参数分别代表什么？ 第一个代表上表面距离？ 上表面的半径，下表面半径？ 那半径，我这半径太太大了？
上面面半径，下面面径如果一样的话，就是圆柱？ 如果不一样，圆台？ 来个高度，高度，高度是看一下，圆柱的高度这块写二十的？ 来个五十，来个五十，看一下。
现在刷新，在这儿？ 但是它还是。 还是没有出来，是不是？ 让它往下移一点，再往下，这让它往下移，可以吧？
负八十，负八十，刷新，下去了？
## 然后这个十，现在你看不到，可能是因为我这个十的原因
我往下移，圆柱？ 我的圆柱？ 圆柱在这儿，是不是？ 在这儿，那可能是这个八十的原因，是不是？
把它置为零，看一下。 刷新，是不是出来了？ 那刚才可能就是因为它已经超出了的这个啊可视区域了？ 可是超出可视区域你就看不到了，可以吧？
现在这是八十，可以？ 现在一个球圆柱体也出来了，然后你旋转的话，你又要让这个圆柱体进行一个旋转？ 那点 rotation，让它沿着x轴转，可以吧？ 刷新，是不是这样？
它就是一个圆柱体，这是一个圆柱体。
## 然后接下来来说一下这个呃组的问题？
我刚才说您可以给他们都放在一个组里，那这个组怎么来建立？ 可以去查一下它的一个文档，group，g r o u p，group。
## 然后你可以看一下这样的一个文档，可以先建一个组，可以直接通过构造函数group这个方式来构造，然后把所有的呃把所有的物体添加到组里，然后一次性的添加到的这个场景当中去
来，在上面去构造一个组，创建组，我一个 group， g r o u p 等于 new 一个 three 点 g r o u p，可以吧？
## 然后把所有的啊图形都加到组里， g r o u p
这 group，这 group，然后最后把组添加到的场景当中去，scene 点 id，group，然后下面分析现在的一个效果。 刷新，一样的？ 一样的。
## 然后接下来可以这样，可以让组看一下组，打印一下这个组，看一下组里面都有什么属性啊
在这里看吧，在文档里面看，组里面的属性，还是在这看吧，还是在这看吧。 这组里面这个属性，它是根据这个 Object 三 D 来看的，这是一个三 D 物体的一些属性。 下面分析组里面这些属性，在这里看 Cast Shadow 代表的是，是否可以投影，是否可以支持投影，能否生成投影，生成投影。
## 然后这个 Children 代表是它里面都有哪些呃元素，都有哪些元素
## 然后再接着往下，matrix这是一个这个矩阵了？
就是啊把这几个元素放在一个矩阵里了。
## 然后再接着往下，还有这个定位，它的位置？
还有rotation，它是不是也有rotation？ 那是不是可以通过改变组的一个，让组进行一个旋转，然后让整个的啊位置进行一个旋转？ 可以看一下，可不可以？ rotation这样。
y，我让它沿着y轴进行一个旋转，加等于，加等于零点零一。 看一下，刷新，你是可以的？ 但是它要绕的话，是不是绕着一个点，原点？ 它的y轴？
那再接着往下，你要让这个组进行一个group.点rotation.点啊点x加等于零点零一。 你发现它这样的话，你这样转的话，它是按照。 整个组来转的，整个组来转的，看到吧？ 整个组的中心点进行旋转的，OK吧？
这是组的一个旋转。
## 然后再接着往下来看一下，再接着往下来看啊
组这里面还有什么东西没有讲？ ，再有其他的，像这个 position，也可以把这个组放在放置一下？ 可以给这个组改变一下它的一个位置，group。 g l g l o u p.点 position.点 set. set 一下，让它往上移一点，可以吧？
零，八十零。 可以看一下，它移没移上去？ 刷新一下，你会发现整个是不是往上了？ 也就是说，这里面上面设置的这个坐标是相对于组而言的？
我如果给它加到组里，就相对于组而言了，可以吧？ ，然后我让组整体往上移，往下移？ 是这样的。 可以吧？
现在是不是也可以了？ OK，然后再接着往下看，还有啥？ 组里面还有啥？ 好像没有别的了吧？
没有别的？ 还有这个 scale 可以缩放？ 你可以给它放大或者缩小，给整个组进行一个放大缩小。 还有 receive shadow，receive shadow，现在先简单的来说，等你学到光照的时候，我会详细来讲，可以吧？
receive shadow 代表是可以接收，可以接收阴影，可以吧？ 刚才 cast shadow 代表是。 ，这个，生成阴影，然后 resolve shadow 代表是可以接收阴影。 OK，那这就是这几个几何体？
## 然后不让这个组旋转了，我还是让单独的每一个进行旋转吧，因为每一个旋转它看起来比较好看？
Cube 移除掉，这个看一下，我可以让每一个物体啊怎么旋转？ OK，再接着往下看一下还有什么几何体？ 几何体。 几何体往下再来，还有十二面的？
十二面几何体，直接拿过来用一下，也给它加加到组里，可以吧？ OK，我一个它等于你有一个three点儿它？
## 然后这个构造函数里面传递两个参数，第一个参数十二面体的半径？
第三第二个参数是，增加多少个顶点？ 增加多少个顶点？ 那先给它先写一个吧，可以吧？ 先写一个，先写一个半径，来个五十，可以吧？
## 然后接着，给它构造出这样的一个十二面体，窝一个，Control C一下，OK，你要一个
一个网格结构对吗？ three点mesh，然后把这个geometry传进去，material也传进去，material？ 都传进去，然后它应该就是一个十二面的一个几几何体？
## 然后把这个几何体要添加到组当中去，group点add把这个几何体添加进去，然后需要让它
的位置改变一下？ 它的位置往上平移一点。 现在再往上平移吧，来个一百，或者 d o d o d e 它点 position 点 set 来个一百一百，好，来个十吧。 来看一下，刷新上面？
来再往上移，这样的话。 我再往上移一点，可以吧？ 一百五，刷新，一百五还不行，二百，三百吧，往上移到三百的位置，这儿了，可以看到吧？ 十二面体，然后我这块传两个参数，看一下，传一个默认值是啥？
看一下，这个值默认值是零？ 那这样我让它旋转一下，看一下，可以吧？ 让这个物体旋转，OK。 你看一下，旋转起来它会怎么样？
是不是十二面体？ 你看上去，你现在这么看可能是只是视觉上的打在平面上的一个样式，其实它是一个十二面体。 OK，然后再接着，怎么让能看到这个十二面体？ 其实，在这个。
材质身上还有一个属性，可以看到这个线的，可以看到这个线条。 过来看一下，这个材质身上的线条怎么来看？ 看一下，应该是哪个属性？ 忘了是哪个属性了。
看一下叫什么 frame？ 我记得找一下，可以看一下它的材质身上的这些属性，color。 Shadow side, 是吗? Side, transparent type. 来看一下 vortex shadow.，没有吗？
来查一下。 Frame, frame. 那个是什么来着？ 这样吧，回过头来看，还是看一下刚才的那个十二面体。
## 然后看一下它的一个代码，可以吧？
打开 F 十二，看一下它的这个。 ，我这个 F 十二不好使了吗？ ，还审查不了元素了，不让我用了，好像不好使了是吗？ 没关系，这样的，在这里审查一下。
元素，然后把它选中，往下？ 它的 body 里面，scripted 这里，这里看一下那个参数，忘了那个参数是啥了，我就不去找去了。 我记得叫一个什么 frame，来看一下吧，在这儿 material？ ，这是 side，看一下，它这也没有用，是不是？
如果我没记错的话，好像叫什么 frame，好像叫 wire frame。 看一下，来设置一下，试一下吧。 因为我这个现在忘忘了，我有点忘了。 r frame f r e m，试一下吧，应该是它这位处就可以，代表的是要看到的是一个线，一个线，不是一个面。
看，对，是它，没问题。 你看到的现在看到的是不是都是线了？
## 然后看到比较好看？
这个等学到这个材质的时候，会来说，我会来说一下，可以吧？ 会用一下。 OK，那这就是这个十二面体？ 再接着往下，再接着往下，再来看两个吧，可以吧？
## 然后看一下这个边缘几何体，边缘几何体是什么？
来用一用，看一看，可以吧？ 我还没用过这个，来。 用一下吧，边缘几何体。 ，发现这个边缘几何体，它是不是跟 box box buffer 这么锤一起用的？
## 然后下面分析，这个边缘几何体是怎么回事？
发现这个这么锤，是根据一个几何体，一个几何体，然后找它的一个边缘？ ，找它的边缘，然后绘制一些线？ 是这样的。 你来看一下吧，这个拿到下面去，然后这个也是添加到组里面去，group，可以吧？
## 然后的位置也给它改一下，line点position点set，我就随便铺啦，平铺啦，往往左吧
这应该是负负一负二百，来个负二百。 负二百，然后再来一个正正二百零，可以吧？ 来看一下，刷新，出来了？ 它当然你就看到一个框？
你看到一个框，让这样让它进行一个旋转，可以看一下r i n e点rotation r o t t i n点x加等于零点零一，然后让它的y也加等于零点零一。 line点rotation点y加等于零点零一，可以吧？ 刷新，你看到它，这是这一个盒子的一个外框？ ，盒子的外框。
那是不是其他的这些都可以用这样的一个外框来表示？ 你可以看，我把这个geometry改一个，改成它，懂它这个十二面体的一个geometry。 ，我是不是写错了geometry？ 这是一个geometry。
刷新，是不是可以？ 你发现就是它的一个外框？ 这就是边缘几何体，就是绘制一个几何体的一个边缘？ 一个边缘。
那这块儿，你看，我如果把这个“zero force”就是不让它显示这个线，让它显示这个面，你，看一下刷新，你发现这个边缘几何体它还是会给你显示这样的一个线？ 它是由线来的，它是啊一个边缘的一个几何体，边缘几何体，一个几何体的一个边。 组成的，一个边组成的。 OK，再接着往下，再接着往下来看一下最后一个，可以吧？
## 最后一个挤压的几何体，挤压缓冲几何体，看一下它这是怎么回事？
挤压缓冲几何体，需要通过这个构造函数传递两个参数，一个参数是一个形状的一个数组？ 一个形状的一个数组，然后第二个参数是第二参数是一个配置。 下面分析它这个示例，示例里面的。 那一个形状，这个形状是你自己画的。
这个形状你可以自己画，看到了吗？
## 然后这个形状，它这里面画的是从零零开始，然后移动到零y四零八的一个位置，然后再移动到呃这个长度十二八的一个位置，那也就是这样的一个矩形？
这样的一个矩形，然后再接着啊移动到这个移动到lines零的一个位置。 零零那位置，这是不是绘制出来的就是一个矩形？ 一个矩形，可以给它是啊一会儿来绘制一下吧，行吧？ 这就是一个矩形。
## 然后再接着下面这是一些配置，这个配置里面都配置啥了？
看一下啊啊一个size，看一下这个size size steps steps，这steps代表什么意思？ 代表的是沿着挤出样。 条的几处样条的深度细分的点的数量，那也就是这儿？ 这个的点的数量？
## 然后默认是一？
默认是一，然后你自己设置几都可以？ 一会儿来试试一下，可以吧？ 把这个 copy 过来试一下，用用，把它的示例直接 copy 过来试一下。
## 最后一个可以吧？
讲完最后一个，然后剩下的回去自己来试吧，可以吧？ 其实试的。 都是一样的，这是挤压几何体，挤压几何体。 OK，然后这里面应该就是这些？
下面分析，来都添加到group里面，然后把它的位置改一下。 m e s h点position点set。 这回我看页面还有哪里有位置？ 还是这面吧，来个三百。
或者负三百？ 零，我看一下。 Material，把这个还是用上面的刷新。 ，在上面？
有点太小了，是不是？ 小，看一下。 这个长度、宽度有点太小了，来给它置宽一点，置长一点，可以吧？
## 然后我让它往往左再移一点吧，三百五
三百五可以吧？
## 然后这是二百五，看一下，刷新可以吧？
## 然后让它进行一个旋转，mesh m e s h 点 rotation 点 x 加等于零点零一，来看一下它的一个样式啊
点 rotation 点 y 加加等于零点零一。 OK，刷新。 你这样看看不是很清晰？ 我给它也给用这个啊线画出来吧，这块儿都用线出，可以吧？
出，这块刷新，你会发现是不是这边有两两个点？ 挤压的，下面分析挤压是怎么回事？ 这样它的宽高我是不是刚才改变了一下？ 来，我这设置写一下，这块是挤压几何体？
这是设置形状，设设置形状。 挤压的形状，挤压的形状，然后这块儿是挤压的一个形状。 那挤压的形状，我刚才这块写的应该是一个矩形？ 矩形。
## 然后可以看一下这个矩形，我把这个矩形看一下，这个矩形是什么样子的？
我如果没有这个形状，它会怎么样？ 没有这个形状，试一下，刷新，好像没有？ 没有这样的挤压。 那也就是说，这个。
深度，深度，我看一下，宽度、深度是不是有问题？ ，来回过头来再看一下它的文档，修改一下它的这个接，这是接数？ 这是接数，然后还有深度，深度的话也可以给它拉？ 这是深度，然后还有什么？
这是外层的，可以在这里看到？ 这个是 bubbles thickness，然后它这里应该有这个。 解释，解释说设置原始形状上斜角的厚度？ 这个斜角，这个斜角的厚度，然后再接着这个 size？
它的一个啊层接的一个大小，可以看一下它这里面一些属性。 第一个属性，这个啊有这个 cru cru segment？ segment segments 啊 cru segments，代表的是曲线上的点的数量？ 默认是十二个点，你可以看一下是不是十二个点。
四个、五个、六个、七个、八个，这边是八个？
## 然后九个、十个、十一、十，差不多吧？
是十二个吗？ 应该是十二个，应该是十二个，默认就是十二个。
## 然后再接着 steps，steps 代表的是这个呃，用于沿着几处样条的深度细分的点的数量，几处样条的深度点的数量
看一下，在这里 steps？ 这是一个，然后看一下，如果要是俩的时候？ ，是不是就这儿？ 中间，中间，是这个中间。
一共几个？ 如果两个的话，就是两层？ 三个三层，自己来设置一下。
## 然后还有这个 depth，代表的是深度？
这个深度，可以看一下这个深度是哪儿？ 深度就是中间的区域的深度？ 中间区域的深度，你可以自己来设。
## 然后还有这个 bow
Unbowed,把我unbowed代表什么意思？ 过来下来看一下，把我unbowed对挤出的形状是否采用斜角，默认是true？ 那可以给它设置为false，你看一下？ ，它为false，你试试一下。
刷新，看一下，它是直的了？ 它是直的了。 你看我这块，再给它为false，你再看一下，为true，你看一下，t r u e，刷新。 它会有一点点的倾斜，可能是你看不清这块儿。
来，我这块儿都给它加一些数量，你再看，刷新。 这个来个一，刷新。 ，这一部分，就是里面这一块儿，我这块拆的太多了，你可能看的也不是很清晰。 自己玩一玩吧，可以吧？
你玩一玩就知道了。 你在这里面，你调调节一下，你就可以看出来到底是哪哪是哪儿了。 可以吧？ 一些阶层，这个控制的应该是下面这部分的，这部分就是这两挤挤压的这一部分？
可以都给它弄一下。 可以看一下那个 bubble size， bubble bubble size bubble size 就是设置这个啊延伸的一个距离？ 倾斜啊斜角与原始轮廓之间的一个延伸距离。 你可以看一下，我拖动它，会有这样的一个啊一个角度？
会凸出来一点？ 这就是这个凸出来这一点的距离，可以吧？ ，这个自己回去试吧，可以吧？ 自己试一试就可以了。
其实后面都是一样的，使用方式都是一样的。
## 然后这个plan，plan geometry这个平面几何题，就可以自己啊用这个plan geometry来构造出一个平面了，可以吧？
## 然后其他的，自己试一试吧
还有这个 sphere geometry 是一个球体？ 那好，那本堂课就讲讲这么多，可以吧？ 下一堂课，讲一下材质，可以吧？ OK，那本堂课就先到这，下堂课再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

⬅️ 上一篇：[1-three.js-几何体之Geometry](5-1-three.js-%E5%87%A0%E4%BD%95%E4%BD%93%E4%B9%8BGeometry.md) ｜ 下一篇：[1-threejs之材质基类](6-1-threejs%E4%B9%8B%E6%9D%90%E8%B4%A8%E5%9F%BA%E7%B1%BB.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
