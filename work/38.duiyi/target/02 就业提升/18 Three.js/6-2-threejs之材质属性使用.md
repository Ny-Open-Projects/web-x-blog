# 2-threejs之材质属性使用
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 33 分钟 ｜ **篇目**：1456 / 2037


# three.js 之材质属性使用

先搭好基础三件套：Scene、WebGLRenderer（setSize 为窗口大小、domElement 挂到 body）、**正交相机**（左右平面 ±innerWidth/2、上下 ±innerHeight/2、近平面 10、远平面 1000）——用正交相机是为了让看到的**大小不受相机远近影响**。

## 两个重叠三角形

```js
const geo = new THREE.Geometry();
const p0 = new THREE.Vector3(-100, 0, 0);
const p1 = new THREE.Vector3(100, 0, 0);
const p2 = new THREE.Vector3(0, 100, 0);
geo.vertices.push(p0, p1, p2);
geo.faces.push(new THREE.Face3(0, 1, 2));   // 传的是顶点索引值，逆时针为正面

const mat = new THREE.MeshBasicMaterial({ color: 0x0000ff });  // 基础材质，不受光照影响
const mesh = new THREE.Mesh(geo, mat);
scene.add(mesh);
renderer.render(scene, camera);
```

再建第二个绿色三角形与之重叠。**后添加到场景的在上面**——把顺序对调，蓝绿上下关系就反了。

## 透明与透明度测试

给材质加 `transparent: true` 与 `opacity: 0.5`，两个面呈现半透明混合效果。

**alphaTest（透明度测试）**：透明度低于该值的**不渲染**。设 0.8 时 opacity 为 0.5 的面直接消失；设 0 恢复。

## 混合（Blending）

自定义混合前必须把 `blending` 设为 THREE 的常量（如 CustomBlending），否则配置无效。

- **blendEquation（混合方程）**：默认**相加**；改成相减，绿色变成更深的不带蓝的绿（颜色值做差）；反相减看到的是蓝色；取最小/取最大是对 **RGB 三个通道**按公式计算的（源因子 × 源颜色 与目标因子 × 目标颜色 再相加/相减等）。实际开发中用哪种加减混合**由美工告诉**；
- **blendSrc / blendDst（混合源因子/目标因子）**：换不同的因子常量效果各不相同——本质是调色，默认因子够用，按需自己调。

## 裁剪（Clipping）

材质上开启裁剪，并设置裁剪平面数组；**渲染器也要开**：`renderer.localClippingEnabled = true`（漏了这步怎么都不生效）。

裁剪平面用 **THREE.Plane(法向量, 距离)** 构造：法向量（Vector3）决定方向，第二个参数是**到原点的有符号距离**——垂直于一条法向量的平面有无数个（互相平行），靠距离确定是哪一个。

```js
material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)];
```

横向切一刀可裁掉一半；想裁 1/4 需要**三个平面**。实战：画一个 15 层的嵌套球体（循环 15 次，`SphereGeometry(i * 5, 32, 32)` 半径递增，材质用 MeshBasicMaterial + 随机颜色 `Math.random()`），再用三个 Plane（z 轴、x 轴、y 轴方向，法向量取正负决定保留哪一半/哪一象限）组合裁剪，只露出想要的 1/4。

裁掉后想看到球体**内部**，给材质加 `side: THREE.DoubleSide`（双面渲染）。调整球的 rotation 让切口正对相机，效果与官方示例一致——官方示例更好看是因为加了光照和阴影，等学到光照再回头优化配色（随机色太丑的话自己指定颜色）。

小结：绘制顺序决定覆盖、transparent/opacity、alphaTest、blending 系列参数、裁剪平面 + localClippingEnabled。裁剪可以自己回去玩一玩。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课就来使用一下材质的 Three.js 里面材质的这些属性。 那来写一个简单的小 demo。 那首先先把必要的几个对象先创建出来。
## 首先是这个场景？
场景，或者一个 scene？ 等于你有一个 Three.js scene？
## 然后还有
渲染器？ 渲染器 render three 点 web j l render 可以吧？
## 然后给渲染器设置一些属性，我先把这个都设置完，可以吧？
size size 先设置一下大小 size 哈 window 点 window 点 inner width。 Window dot inner height, okay? 吧，然后 document dot body,第二个 parent child,那个 renderer, renderer dot dom element element,？ OK，渲染器写完了，接下来相机？
相机用什么相机？ ，现在要看的是材质？ 材质的问题，那材质是不是应该不是？ ，不受，这样吧，希望让它展示出来的一个效果不受的相机的远近而影响。
那就可以用到正焦相机？ L three点儿，OR T H这怎么拼的来着？ OR T H O G R API C是这么拼的吧？ 来看一下，感觉像是这么拼的，来看着比较像。
来，再往下来看一下，这个相机哪去了？ 相机？ 应该在上面吧？ 这？
相机我直接把它拷贝过来了，可以吧？ 这个相机，这个正交相机，然后正交相机它要传递几个参数？ 第一个参数应该是左平面的位置？ 左平面，window点负的宽度的一半，可以吧？
window点 inner width 除以二，负的宽度的一半。
## 然后右平面宽度的一半？
inner width 除以一个二，然后上平面啊高度的一半？ inner height 除以二，然后下平面负的 inner height 除以一个二？
## 然后近平面距离远平面距离近平面距离十，远平面距离一千，可以吧？
自己设。
## 然后再接下来让相机的位置设置一下，可以吧？
点 G 让它出来一点。 你摆吧，可以吧？
## 然后再接下来，现在这三个对象已经设置，已经写完了？
## 接下来创建两个平面，可以吧？
两个三角形平面，然后我希望让它的摆摆放呢是这样的。 来，绘制两个三角形，一个是这样的一个三角形，然后再来一个三角形，让它俩重叠，可以吧？ 让它俩重叠，另一个是这样的一个三角形，可以吧？
## 然后颜色不一样，可以随便填充一些颜色，然后让上面的颜色
有一点透明度，可以吧？ 或者让两个颜色都有点透明度？ OK，那接下来要创建Geometry了？ 来，Face一Geometry，或者直接，直接来一个来Face一Geometry吧，这E O M E TR Y，可以吧？
等于你有一个Three点Geometry，这E O M E TR Y，OK。
## 然后要呃要添加第一个面？
第一个三角形面就是这个三角形面下面那个三角形。 那我是不是首先需要把点push进去？ push到的jmo锤里面去。 那需要有三个点p零等于你有一个three点，p零vector？
v e c t o r创建一个向力哈向量啊vector三？ 三维的向量。
## 然后这个向量，首先这一点在哪儿？
下面分析，设置一下吧。 这个就例如中间这一点是零零点，这块是零零，可以吧？ 那这边是不是可以是一百，可以是一百？ 负一百零？
负一百零，来设置一下，负一百零零。
## 然后，word一个P一等于，把上面这个copy过来，可以吧？
逆时针的话，看一下逆时针方向怎么来写。 逆时针是不是左边这个点了？ 再往上一个点，左边这点应该一百零，一百零，然后再接着，再接着上面那个点？ P二这一点。
P二这一点就来个零零一百零？ 零一百零，OK。
## 然后这三个点我写完了？
## 然后把这三个点放入到的Geometry里面去，Face一Geometry点Vertex C ES？
点Push P零P一P二？
## 然后再接着创建一个面，Face一，你有一个Three点Face
三？ 三这个三角形面？
## 然后里面传的应该是这个点的索引值？
那逆时针的话，是不是就是零一二就可以了？
## 然后再把这个面push到的geometry里面去
点push，点face，face点push，face一，可以吧？
## 然后这个geometry呃天呃已经写完了？
写完了之后，来。 创建一个材质？ 要填充的这个几何体？ MA T ER I A L？
Material一吧。 你有一个three点儿，来个material。
## 然后注意的材质，不能直接用这个基类，这个基类不可以直接用
那可以怎么用？ 可以用一下其他的，它这块已经构建出来的一些对象，像下面分析这个这个material的。 可以看一下，可以先用一下这个 basic 吧，basic material 可以吧？ 代表的是一个简单的着色，看到了吗？
它这里面写的是，基础的网格材质？ 它是一个简单的着色平面或者线框方式来绘制这个几何体几何体的一个材质，它是不受光照影响的。
## 注意，它是不受光照影响的啊
## 然后先给它拿过来用吧，直接拿过来用，可以吧？
## 然后里面传个颜色
color值，这个颜色，这个颜色是什么颜色？ 我随便写一个吧，零x零ff蓝色可以吧？
## 然后再创建一个mesh？
一个面，第一个面？ 第一个面叫啥？ ，上面这上面这就叫face吧，face一，然后下面这个第一个三角形triangle。 One, okay?
吧第一个三角形，来一个。 你有一个 mesh 结构？ Three 点， T HR EE 点 M ES H mesh 结构？
## 然后把的 geometry 传进去，face 一 geometry，然后还有这个 material 一？
第一个三角形出来了。
## 然后把第一个三角形，把这样的一个网格结构添加到场景当中去？
穿过 one，没问题吧？
## 然后最后要渲染的场景？
要渲染渲要渲染页面，直接用 render 点 render 是不可以？ r e n d e r render，然后把的场景传进去，然后把的这个相机传进去？ 下面分析好不好使？ 现在的一个效果什么样子？
现在一个蓝色的，没问题？
## 然后接下来再再创建一个？
跟它应该是一样的，copy一下第二个面。
## 然后这块应该是二，P三四五，可以吧？
这是二，都改一改。 三、四、五，然后这是Face二，第二个面，二二，OK吧？
## 然后这个颜色我也改一下，颜色改成绿色
可以吧？
## 然后下面这个 triangle 二二都改一改啊
这块就是第二个三角形，第二个三角形结构。 OK，然后把第二个三角形的坐标位置标一下。 第二个三角形，那我这样吧，把这个放在这儿，可以把它放在这儿。
## 然后这个一半，那这块就是零零？
零，然后这一点，逆时针，零，然后五十零？ 零。 这是零五十零，然后零二百吧，二百零，可以吧？ 现在来看一下，刷新，是不是出来了？
## 然后他俩，发现现在他俩是重合、重叠在一起的？
## 然后就会发现上面的会啊覆盖下面的？
上面的会覆盖下面的吧？ 你看为什么我这块说上面的覆盖下面的？ 你看我先把第，如果我先把第二个。 加进去，加到场景当中，然后再把第一个加到场景当中。
下面分析，刷新，看一下，右键审查一下元素，先把第二个传啊添加到我场景当中。 这样吧，我把第一个，先把第二个添加到我场景当中，然后再把第一个添加到我场景当中。 ，你可以看一下，刷新，你会发现蓝的在上，绿的在下了？ 就是谁在后绘制，谁在上面？
这是默认的一个样式，这是默认的一个样式。
## 然后接下来来给它们加一点透明度，给绿色的加一个透明度吧，可以吗？
给绿色的，就是下面这个？ 加个透明度。 那透明度怎么加？ 刚才说有一个 transparent 的这个属性？
P AR EN T，给它置为处？
## 然后再来个 opacity，CITY，给它设个零点五
下面分析，就上面的有一个透明度，现在有这样的一个透明的一个样式？ 可以看到吧？ 现在可以渲染出来？
## 然后可以看一下这个材质的，可以看一下材质的这里面的这些属性，刚才 material 里面的属性
第一个啊是 alpha test，代表是这个透明度测试？
## 然后他说低于啊不透明度低于此值的，它都会不会渲染？
也就是说，来设置一下这个属性。 来，这个来个 opacity，来一个这个叫，我给它，我把它 copy 过来吧，这个属性。 Alpha test,？ Alpha test，也就是说，如果，如果它的透明度低于这个颜色的话，如果低于这个透明度的话，它就不会被渲染。
那就来，来个零点八，可以吧？ 也就是说，低于透明度低于零点八的话，我就不让它渲染。 那现在这个是不是透明度低于零点八了？ 它是零点五？
所以就可以不让它渲染？ 刷新一下，你可以看它，它是不是就没有渲染，可以吧？ 那给它设置成零，设置成零，它是不是就有渲染了？ OK吧？
那这是透明度测试，这是。
## 然后再接着往下，就是Blend呃Blend DST？
Blend DST，它代表的这是混合目标？ 那如果要是用它的话，必须要把Blending设置成这个才可以用。 那来设置一下吧，也就是Blending设置成这个值，给拷贝过来，复制Blending，B L N。 n d i n g？
生成这个值，注意这个值它是一个常量，四舍五加四d里面的常量，所以必须前面加个three，OK吧？
## 然后现在来看一下，现在应该没有任何的一个影响？
blending写错了，b l e n d，e n d。 来看一下，没有任何的影响？
## 然后接下来改变一下这个混合的一个函数
把这个混合函数改变一下，看一下混合函数。 改成什么？ 下面分析它里面的取值。 混合方程，它默认是相加的？
那用一个相减的，你看一下相减的。 来，刷新，你发现样式是不是变了？ 这个绿色是不是变成这种略微深一点的绿了？ 就是。
它里后面你会发现后面它是没有这个蓝色的了？ 就是它俩的一个颜色值做差，做差，然后再接着往下，还有这个反相减？ 反相减的话，你看做这个正相减的话，看到的是绿色的，那反相减是不是应该看到蓝色了？ 你可以看一下，我这块来设置一下反相减，的样式其实都不一样的，你看？
这样的一个颜颜色蓝色？ 只不过这个蓝色会深一点？ ，这是他们的一个计算，通过计算算出来的。
## 然后再看一下这个取最小值，取最小的那个值，下面分析，刷新，没了？
最小的没了。
## 然后取最大的那个值，那它这里面说取最小、取最大是什么意思？
是颜色，是三个通道，是三个通通道来取，可以吧？ 几个通道来取？
## 然后取最大、取最小，他们是通过一定的计算的，像那个
爱的加的话，它有一个因子？ 有这样的一个常量因子，这样的一个原因子，还有目标因子进行乘积完了之后再相加再相减的，能理解吧？ ，这是这个，你就只这里你只需要知道它是通过一些公式计算得来的，可以吧？
## 然后在正常的这样的一个开发当中，这个到底是加减混合，美工会告诉你，可以吧？
美工会告诉你。 OK，再接着往下。 ，再接着往下，还有这个设置这个目标因子？ 可以设置一下这个目标因子，混合目标因子可以看一下。
设置一下，把它设置成这个相加相这个还是相加的吧。 下面分析它有什么用？ Blend，然后给它设置一个值。 下面分析这个值它的取值，目标因子？
在这儿。 在这儿，先用一个这个吧，简随便用一个吧，或者用这个，随便拿一个可以吧？ 我随便 copy 过来一个，然后目标因子也一样吧，可以吧？ 可以看一下混合因子和目标因子，混合目标因子还有这个原因子？
原因子看一下，原这个 SRC？ 默认是它，混合的默认？ 混合的默认是什么值？ 是这个值？
那他们都不一样，是不是？ 没关系，把它俩调换个位置，你可以看一下。 Blend SRC BR ND SRC。 来，我设置一下，设置成它这个乘的系数是不一样的，自己随便，这个自己去。
用一用，你就可以找到一定规律了。 其实就是数学上的一个公式问题？ 可以看一下效果是不是又不一样了？ 效果又不一样了。
你可以把这个再换一下，再换一下，看一下这个值，再看一下这个值，随便找一个 zero 吧。 那么，下面分析。 刷新，是不是又不一样了？ ？
这个，就是这个系数，你就，这个系数其实也不用动，不用动它。 其实它默认的这个系数够用了，可以吧？ ，这就看你自己调色的一个问题，这就是美学上的一个调色问题。 ，你想怎么调，自己啊就去修改一下指定的一些参数就可以了，可以吧？
常量参数指定修改一下就可以了。 OK，这里了解一下，你就知知道这几个参数。 可以影响最终显示的一个颜色就可以了，好吧？ 这就是混合，混合。
## 然后再接着就是裁剪这块儿？
裁剪这个行为，来试一下吧，用一用，可以吧？ 先让它有这样的一个裁剪，先让它有这样的一个裁剪。 拿过来，把这个混合这个先删掉，可以吧？ 现在不用了，把它加上一个处，代表是可以删减，可以吧？
## 然后再有这个裁剪的一个平面，我是不是还需要设置？
裁剪平面。 那此处一个这个裁剪平面，它是一个数组，数组的平面。 那就先切一刀，可以吧？ 那我从这样吧，我横向切一刀，可不可以？
我可以先看一下现在的一个样式，我横向从这儿切一刀，可以吧？ 那这块儿可能是五十的一个位置？ 那我就new一个啊一个面？ 这个面，在three.js里面怎么来设置？
可以通过 plan 啊 plan 这个 three 点 plan 这个构造函数来构建一个面，可以吧？ 直接拿过来， new three 点 plan，然后这个构造函数里面需要传递一个参数，这个参数呢是一个法向量，一个向量，一个向量，这个向量是这个面的一个法向量。
## 然后这个面的法向量它是有一个方向的，可以吧？
它是有方向的，就像之前说的。 ，指向谁？ 箭头指向谁？ ，它就是哪个面？
它就是哪个面，可以吧？ 那来创建一个法向量？ 你有一个 vector e c，然后法向量跟向量的创建方式是一样的。 vector three，来一个，那我就指向上吧，指向上。
## 然后这个面，这个面距离，来使使用一下吧，先来看一下，这个 plan 这个方法怎么来用？
plan这个数学库，这个构造函数可以看一下，它传递两个参数，第一个参数是这个法向量？
## 然后呃垂直于法向量的面？
垂直于反法向量一条法向量面可能有无数个面？ 那这无数个面之间的关系是平行的关系，是平行的关系。 那怎么来确定是哪个面？ 可以通过第二个参数啊到原点的一个距离来啊来定义啊来定义，可以吧？
OK，来写写一下。 那希望让它垂直于的是哪个面？ 垂直于y轴吧，可以吧？ 垂直y轴。
垂直，对，垂直y轴，那应该是零一零？
## 然后，这个面在五十的一个位置，可以吧？
五十的一个位置，看一下它现在前面切割，前面切出来，来看一下吧。 刷新，报错了，Victor，three点Victor。 h二一刷新，发现没有切割？ 那这块来个负一，你看一下。
刷新，好像也没有出来？ 你看一下怎么回事？ ，第二个参数，从原点到平面的有符号的距离？ 有符号的距离五十，那我这边来个负五十？
看一下，刷新好像也没有出来？ 这样，先把这个平面画出来，看它在哪儿，可以吧？ 先绘制一个平面，把这块注视一下，绘制一下平面，不是它不出不来吗？ 画一下这个平面，看它在哪儿？
plane 等于它，可以吧？ 这是一个平面，然后把平面 plane 点 add，把平面添加到的场景当中去？ add plan，我看能不能加进去？ 样式有没有？
刷新一下，好像没有出现。 ，那也就是说这个爱的这块不对？ 应该添加一个平 geometry？ 这个场景里面需要添加一个 geometry，然后这个 geometry 里面也有平面的这个 geometry 。
可以看一下这呢 plan geometry？ 可以用这个 plan geometry 来创建这样的一个平面。
## 然后看一下 plan geometry 里面的参数，第一个参数宽度、高度？
## 然后平分多少，就来写一下吧啊
Let plan geometry.然后设置一下它的一个法向量，可以吧？ 看能不能设置法向量？ 来看一下它的一个值，这样的一个平面，这样平面哈还还真绘制不出来，是不是？ 它这里没有写法向量的问题。
来，看能不能给它绘制出来这样的一个法向量。 这样先给它绘制一个。 面吧，先来一个面，五十五十，然后给它添加一个，给它来来一个Mesh结构？ Plan Mesh，new一个three点M ES H？
## 然后Plan Material
Material？ 这个 material 我可以自己再建立一个样式？ Three 点，一个材质，material color 来个白色吧。 OK，然后把它加进去？
加到我的场景当中去，看一下它现在哪儿？ 刷新，在这儿？
## 然后接下来让它垂直
打印一下这个 mesh ，打印一下这个 m console .log plan mesh。 打印一下这个平面，看一下这个平面里头有没有法向量？ ，法向量好像没有这个法向量，是不是？ 看一下这个 geometry ？
geometry 里面有法向量吗？ ，normal，看。 ，norm好像没有，是不是没有这个法向量？ 看一下，这里face face里面也没有这个法向量，是不是？
每个顶点好像这里没有这个法向量？ 没关系，那这样，看一下这个plan到底怎么能渲染到我页面里去？ 正常应该是有个面的？ ，这样吧，我还是把这个。
面拿过来，还是把它打开，然后new一个，new一个my啊three点plan，可以吧？
## 然后里面传递一个法向量？
vector three零一零，代表是垂直于垂直于y轴的？ 垂直于y轴的，然后五十。 十吧，那十像素的一个位置，我看能不能切割？ 现在能不能切割？
总感觉好像少点什么。 下面分析，water又写错了，three点。 来，回过头来再看一下吧。 现在没有切割？
过回过头来再看一下这个属性，应该少点啥？ 我总感觉少点啥。 下面分析plan，这里面还没写完？ 看，他说这个用户定义裁剪平面？
这个平面是多少？ 平面我已经设置完了？
## 然后它后面，它又写了这样注意事项是需要 WebGL renderer 啊的一个属性置为 true，看到了吗？
也就是说，需要让这个渲染器啊渲需要让渲染器渲染出来，这样我裁剪的这一部分？ 那好，我把渲染器这块儿给它设置上，等于一个 true？ OK，先回看一下，刷新，WebGL renderer 。 我这叫 renderer ，我这不叫 webgl renderer。
OK，这回看一下，好像还是没有画渲染出来？ 这块来一个负五十，负十，十负十，好像都没有渲染。 ，发现有什么问题了吗？ 现在它已经给我渲染了！
我把这个下面这个平面删掉，你看到刷新，你发现我发现这个绿色部分，你看它已经裁剪了？ 看到了吗？ 你看我这块不给他加这个裁剪平面的话，它会怎么样？ 不加裁剪平面，它会给你填充过来？
## 然后来给它加上，然后负负五十刷新，它会给你裁剪掉？
把这一部分给你裁剪没？
## 然后为什么蓝色没有裁剪？
是因为蓝色的这个这个材质我没有让它进行裁剪？ 没有让它进行裁剪，只是让绿色的这个材质进行一些裁裁剪了，可以吧？ ，这是裁剪，裁剪。 那就可以用裁剪这个功能做什么？
做一个好玩的东西。 可以看一下哪个好玩的东西？ 它这里面有个例子。 可以看一下，就是这样的一个球体，裁剪一部分。
发现它这是球体裁剪了四分之一，可以吧？ ，四分之一。
## 然后你可以看一下，你可以看到这个里面的很里面包裹着很多个球体？
## 然后它裁剪四分之一，它怎么能裁剪到四分裁剪掉四分之一？
如果我只切一刀，它能裁剪掉吗？ 不能吧？ ，如果我只切一刀，它肯定不能裁剪到四分之一。 你切一刀的话，它能裁剪一半儿？
一半儿。
## 然后那我
怎么裁剪出四分之一？ 我是不是应该用三个面来裁剪？ 那来实现一下这样的一个效果，可以吧？ 本堂课就先实现这样的一个效果，OK。
那把这块儿先注释一下，可以吧？ 把这里都先注释一下，或者是再来再开一个吧，再开一个 lesson 六杠 demo 杠 clip 吧，点儿 html，可以吧？
## 接下来今天这堂课，就接下来就来实现这个
球体切一部分，可以吧？
## 然后先来实现这样的一个球体
发现这个球体有多少个？ 是不是有啊几层？ 看一下，一二三四五六七八九十十一十二十三十四十五，十五层？ 它有十五层。
那我是不是应该绘制十五个这样的一个结构？ 那首先先引入 three.js ，十五。 three点js，然后再接下来把场景什么都创建出来。 我先把直接把这块都复制一下吧，可以吧？
场景还有相机都给它复都给它拿过来。
## 然后接下来来实现这个呃球体？
那来个function，init geometry G E O M E TR Y，可以吧？ 来初始化一下球这个球体。 那这个球体怎么来初始化？ 怎么来？
实现？ ，要实现十五个球体？ 那我循环一下，我一个i等于零，i小于十五？ i加加？
## 然后接下来是不是应该创建geometry？
geo m e t r y geometry。
## 然后通过什么来创建？
是不是需要通过geometry来创建？
## 然后这个geometry是不是可以用球体的geometry？
球体的这个几何体，可以看一下球体在这儿。 sphere？ 这样的球体缓冲几何体，你直接给它copy过来。
## 然后它里面需要传递三个参数，第一个参数是球体半径，第二个参数是横向分割的分段数，然后呃，第二第三个参数纵竖竖直方向的一个分段数？
都给它拿过来。 第二，它来一个半径，然后这个半径是不是逐渐减小的？ 或者逐渐增加都可以，你自己来。 定义可以吧？
那我就逐渐增加吧。 半径直接取i可以吧？ 或者是i乘以二，可以吧？ i乘以二，然后来都，都分多少段？
分成三十二段吧，都分成三十二段，可以吧？
## 然后再接下来是不是应该啊定义一个材质？
材质你有一个，那每一个的材质是不是颜色是不一样的？ 那就可以来写下three点base。 Base, oh, basic,？ 我记得麦是basic material吧？
你直接拿这个，还是拿这个材质？ 先拿这个材质，然后里面传递color值？ color都是不一样的？ 那这个color值不一样的话，就直接来个new一个three点color，然后RGB值直接math点random，math点random。
等号，mesh点random，可以吧？
## 然后再接下来，接下来要做什么？
是不是应该给它俩结合成一个球体？ 结合成一个球，把材质和这个几何体结合填充？ 让材质填充的几何体，那就可以用mesh的一个方式？ m e s h m m e s h。
这是 three 点，千万别忘了 three. OK，然后 geometry，然后一个 material？ material OK，然后把它添加到的场景当中去。 Add，sphere， e r e？ OK，然后最后？
现在已经把这个把的这个几何体添加到场景当中了？
## 最后需要渲染的是，先执行一下这个初始化几何体？
## 然后渲染页面了？
render render，然后把的场景还有的这个相机都渲染进去？
## 然后下面分析，现在的一个效果
，现在是这样？ 这球体这球有点小。 来，球太小了，给它放大，可以吧？ 乘以i乘以i，刷新，是不是可以？
## 然后现在i乘以i是不是有点儿？
我都看到里面了，是这是里面吗？ 下面分析，这个球体，这个球体i的平方二百二十五，有点大？ i乘以多少？ 乘以。
这是零到十五，零到十五乘以五，乘以五，看一下？ 刷新，乘以五还可以？ ，就是先先这么大一个球吧，可以吧？ 先这么大一个球，我乘以一个十，刷新，乘以十也不行，乘以十又出来了？
那出来了没事儿，再往里再往外移动一点，二百，移动二百，刷新，是不是可以？ 这回可以，OK，再接下。 接着来实实现一下这个剪切裁裁剪的一个功能？ 裁剪的一个功能，裁剪的话，说把这个clip叫什么了？
看一下，裁剪，材质这里clip in inter intersection，需要给它置位处？ 需要给它置位处，然后再有就是裁剪平面？ 裁剪平面，需要给它。 置设置一下，应该是有三个平面？
那就来给它提出来吧。 clip clip plan a n e s clip plans可以吧？ 在上面 or 一个 clip plans，clip plans 等于一个数组，数组的每一项是一个 plan？ 是一个平面 t l a n e，然后 plan 它是通过这个法向量来构造的？
or vector v e c t o r t o r 三，然后第一个平面是哪儿？ 回过头来看一下这个球体。 ，这个球体第一个平面是这个平面吧，可以吧？ 这个平面，那垂直于这个平面应该是z轴？
z轴零零一，可以吧？ 零零一，然后零零一逗号传个。 一看一下，传个一，看一下是哪面。
## 然后再接着 new 一个 three dot plan，然后再接着 new three dot vector 三
## 然后第二个面，第二个面是第二个面，看一下，第二个面是这个面，可以吧？
这个面竖着这个面，刚才是这个面？ 现在竖着的面，垂直于 x 轴？ 零，就是一逗号零逗号零？ 那来个负一，或者这个，如果都在坐标轴上切割的话，这就是零？
这都是零，那这块就可以写个一还是负一？ 来负一，都是负一，看一下，这两个负一，看一下。
## 然后在第三个面，第三个面是下面？
下面的话应该是垂直于y轴的？ ，零一零，看一下。 看能不能切出来，刷新，不是这个，刷新一下，切出来了？ 那切的是下面，应该切上面。
看一下怎么就切下面了？ 它为什么会出现这样的一个情况？ 刚才这个法向量，这里面是零零负一？ 零零负一，看一下垂直于法向量零零负一零零负一垂直于垂直于这个纸面这个平面，像的？
像的，然后这个负一指向，那也就是说。 它的切割在哪儿？ 切割应该是，然后垂应该是这个面？ 这个面，然后再接着，等会儿，垂直于z轴是这个面？
## 然后哎，感觉好像切的有点问题
我这块改成一，看一下，改成一看一下，没有切出来？ 负一，刷新。 它能切一半儿，切四分之一。 那现在确实切四分之一了，但是，还有个问题，什么问题？
就是现在看到的是里面看不到？ 里面看不到。 那最终想要实现的是能看到里面？ 那是不是就需要你看到里面？
看到里面有哪个属性？ 是不是应该是 size size 这个属性？ 只需要调用一个 double。 Double side,是不是可以？
S, side.看一下，现在刷新一下，是不是可以了？ 现在是不是可以了？ 现在你看到的是这个面？ 就是这样的一个效果。
## 然后有会说，他这个为什么这样这么好看？
可能就是他们角度的问题。 我让这个角度移动一下，是不是可以？ 我这个让这个几何体进行一个平移动，我让这个。 Sphere. Dot. Let it rotate. Rotation. R o t a t i o n. Dot. X equals math dot. M a t h. Dot. Pi divided by divided by a three. I look at this this angle, is it good?
Refresh. It seems there is no change, is it? Ah, that is the problem of cropping. Well, let's see. 我让他们都放在，都放在我的整个场景当中，没有问题，是不是？ 你看，现在应该是这样的一个效果？ 现在是这样的一个效果，我只需要让它整体往下移动一点？
平移一点，那也就是我裁剪的一个面，裁剪面也需要移动一下？ 裁剪面应该往下移一下，旋转一下。 那我裁剪面往下旋转，我看。 往下旋转的话，它的面是不是就每一个都应该有一点点的距离？
都给它加一点点距离，看一下。 这个，这是哪个面？ 这是垂直于y轴那个面，垂直于y轴下面那个面？ 看一下，现看一下现在的一个效果。
现在效果，总感觉别扭？ ，没关系，再给它，这样吧，调节一下这个。 可能就是裁剪这个面的一个问题，应该就是裁剪面的一个问题。 你看，这样给它放置的话，这样给它放置的话，是不是就跟刚才那个效果是一样的？
只不过这个颜色可能没有它这个好看？ 那效果其实是一样的，效果是一样的。 它的这个为什么这么好看？ 它这个是用一些光照，还加了一些光照，然后它加上光照之后看到的就比较好看。
那现在还没有学光照，可能就是。 ，能实现的应该就这么一点儿。 可以把这个先都给它改一改，都改改成上半个圆儿，看一下，改成上半个圆儿。 你可以看一下上半个圆儿，上半个圆儿，第一个应该没有什么问题，第二个应该是反方向，x轴刷新，第三个也是反方向，看一下。
OK，这上半个圆儿？ 上上面这个半个圆儿，这是这个。 那你看，如果切一刀，它会怎么样？ 切一刀，沿着z轴切一刀，看，沿z轴负方向切一刀？
刷新，是不是竖直切一刀？ 竖直切一刀，然后再来沿着水平方向切一刀，看，沿着正半轴x切一刀，是不是保留了正半轴的一部分？ 沿着负半轴，负的z切一刀，保留负负的z？
## 然后再沿着这个y轴切一刀
保留y的负半轴？ 是这样的吧？ 那如果想要保留，想要，想要实现这样的一个效果，看，这样的一个效果，最终，就这样的一个效果吧。 最终是不是希望的是保留的是哦y轴的右半部分？
y轴的左半部分，y轴左半部分，也就是它的一个负半部分？ 那y应该是负？
## 然后需要保留的是啊这个下半部分，x轴负
下半部分？ x轴下半部分是哪儿？ 下面分析，这是x轴下半部分，那是y的负方向，y的负方向。 那x轴这个左半部分，也就是y轴的左半部分，y轴左半部分x应该为负？
那x为负没问题。 那再有，我要保留的是下边？ 这出来这一边，出来这一边，或者啊进去那边，不是出来进去那边，那这个z轴是不是也是负？ z轴是负，x轴应该也是负。
OK，这回来看一下，它是不是就是这样的一个效果了？ 就是这样的一个效果了。 我的颜色可能没有它的那么好看，这个会好看一点吗？ 这样，可以吧？
是不是就像了？ 一样了吧？ OK吧？ 这就是这个裁剪，这就是裁剪。
## 然后等光照之后，就可以来实现这样的一个效果了
因为它这还有一些阴影，发现了，所以看着就比较好看，比较好看。 你还可以让它这样做？ 这样做的话，它的一面就是这样的一个面，这样的面是怎么指向？ 这样的面垂直于哪个轴？
垂直于一一？ 都是一的一个，看一下，我把它都改成负一，负一，来。 ，这是零负一，看一下，这样它是哪个面？ 刷新一下，嘎的这么丑？
好丑？ 好丑，反正就不好看，是不是？ 还是回去吧，还是刚才那样比较好看一点。 OK。
## 然后这就是裁剪的这一部分，裁剪这部分可以自己回去玩一玩，可以吧？
玩一玩。 我这个颜色配色可能随机的这个颜色有点丑？ ，那随机的这颜色有点丑，你可以自己去设置一些颜色，可以自己去设置一些颜色。
## 然后它这个颜色还比较好看，它这个颜色是设置的是亮度什么的，还有一些加上了一些亮度的元素，加上亮度一些元素
等到光照的时候，咱回过头来再。 ，对它进行一些优化吧，可以吧？ OK，那这就是这个裁剪材质的一些裁剪。 那先休息一会儿，然后接着往下来。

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

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson6-clip.html`**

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
    <script src="./three.js"></script>
    <script>
        var scene = new THREE.Scene();
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.localClippingEnabled = true;
        document.body.appendChild(renderer.domElement);
        renderer.setClearColor(0xffffff);
        var camera = new THREE.OrthographicCamera(- window.innerWidth / 2, window.innerWidth / 2, window.innerHeight / 2, -window.innerHeight / 2, 10, 1000);
        camera.position.z = 500;
        var clipPlanes = [
            new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
            new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0),
            new THREE.Plane(new THREE.Vector3(0, -1, 0), 0),
        ];
        var group = new THREE.Group();

        function initGeometry() {
            for (var i = 0; i < 15; i++) {
                var geometry = new THREE.SphereBufferGeometry(i * 10, 32, 32);
                var material = new THREE.MeshBasicMaterial({
                    color: new THREE.Color(Math.random(), Math.random(), Math.random()),
                    clipIntersection: true,
                    clippingPlanes: clipPlanes,
                    side: THREE.DoubleSide,
                    opacity: ( Math.random() * 5 + 5 ) / 10,
                    transparent: true,
                    dithering: true,
                    visible: false,
                });
                var sphere = new THREE.Mesh(geometry, material);
                group.add(sphere);
            }
            scene.add(group);
        }
        initGeometry();
        var deg = 0;
        renderer.render(scene, camera);
        function animate() {
            requestAnimationFrame(animate);
            // group.rotation.y += 0.01;
            deg += 1;
            console.log(group.rotation);
            camera.lookAt(0, 0, 0);
            camera.position.set(200 * Math.cos(deg * Math.PI / 180), 0, 200 * Math.sin(deg * Math.PI / 180));
            renderer.render(scene, camera);   
        }

        animate();
    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson/lesson6-clip.html`**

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
    <script src="./three.js"></script>
    <script>
        var scene = new THREE.Scene();
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.localClippingEnabled = true;
        document.body.appendChild(renderer.domElement);
        renderer.setClearColor(0xffffff);
        var camera = new THREE.OrthographicCamera(- window.innerWidth / 2, window.innerWidth / 2, window.innerHeight / 2, -window.innerHeight / 2, 10, 1000);
        camera.position.z = 500;
        var clipPlanes = [
            new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
            new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0),
            new THREE.Plane(new THREE.Vector3(0, -1, 0), 0),
        ];
        var group = new THREE.Group();

        function initGeometry() {
            for (var i = 0; i < 15; i++) {
                var geometry = new THREE.SphereBufferGeometry(i * 10, 32, 32);
                var material = new THREE.MeshBasicMaterial({
                    color: new THREE.Color(Math.random(), Math.random(), Math.random()),
                    clipIntersection: true,
                    clippingPlanes: clipPlanes,
                    side: THREE.DoubleSide,
                    opacity: ( Math.random() * 5 + 5 ) / 10,
                    transparent: true,
                    dithering: true,
                    visible: false,
                });
                var sphere = new THREE.Mesh(geometry, material);
                group.add(sphere);
            }
            scene.add(group);
        }
        initGeometry();
        var deg = 0;
        renderer.render(scene, camera);
        function animate() {
            requestAnimationFrame(animate);
            // group.rotation.y += 0.01;
            deg += 1;
            console.log(group.rotation);
            camera.lookAt(0, 0, 0);
            camera.position.set(200 * Math.cos(deg * Math.PI / 180), 0, 200 * Math.sin(deg * Math.PI / 180));
            renderer.render(scene, camera);   
        }

        animate();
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

## 相关资料

- [three.s.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_three.s~4d4d3c62.pptx)
- [threejs-demo1.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-demo1~88378937.pptx)
- [threejs-geometry.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-geometry~4d0867ab.pptx)
- [threejs-light.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-light~1c34eaec.pptx)
- [threejs-metrial.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-metrial~148eb003.pptx)
- [threejs-texture.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-texture~c0370b25.pptx)

---

⬅️ 上一篇：[1-threejs之材质基类](6-1-threejs%E4%B9%8B%E6%9D%90%E8%B4%A8%E5%9F%BA%E7%B1%BB.md) ｜ 下一篇：[3-threejs之裁剪demo](6-3-threejs%E4%B9%8B%E8%A3%81%E5%89%AAdemo.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
