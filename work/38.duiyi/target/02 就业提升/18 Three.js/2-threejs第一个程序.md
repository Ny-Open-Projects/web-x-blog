# threejs第一个程序
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 20 分钟 ｜ **篇目**：1449 / 2037

**导语**：Three.js 第一个程序——旋转的立方体。Three.js 三大核心对象（场景/相机/渲染器）一次配齐，顺带解决"为什么看不到东西"的经典三连坑：**物体与相机同在原点、canvas 没插入页面、没写渲染循环**。

## 本篇路线

- 引入：官网另存 three.js 或 GitHub 下载（找 build 下的 js）
- 场景 Scene / 透视相机 PerspectiveCamera（fov/aspect/near/far 四参数）/ WebGLRenderer
- 物体三件套：**BoxGeometry 几何体 + 材质 + Mesh 网格（两者结合体）**
- 三个经典坑：camera.position.z 后移、**renderer.domElement appendChild**、requestAnimationFrame 循环
- 动画原理：改 cube.rotation.x/y（弧度）+ 每帧 render；相机 z=10 控制视觉大小

## 正文

### 一、三大对象初始化

```js
const scene = new THREE.Scene();                    // 1. 场景：空容器
const camera = new THREE.PerspectiveCamera(75,      // 视角（度）：上下裁剪面夹角
  window.innerWidth / window.innerHeight,           // 宽高比
  1, 1000);                                          // 近/远裁剪面距离（相对单位）
const renderer = new THREE.WebGLRenderer();         // 3. 渲染器（WebGL 渲染，最常用）
renderer.setSize(window.innerWidth, window.innerHeight);
```

相机两类：**透视相机（PerspectiveCamera，远小近大，符合人眼）**与正交投影相机，本课用前者。裁剪面之间（near~far）的物体才可见。renderer 可传参数对象（canvas 指定挂载元素/context 附加已有渲染环境/precision 着色器精度等）——基础着色器 Three.js 已封装好，不用自己写 GLSL。

### 二、物体：几何体 + 材质 + Mesh

Three.js 已把所有形状封装为几何体（geometry）：

```js
const geometry = new THREE.BoxGeometry();      // 立方体（默认宽高深均为 1）
const material = new THREE.MeshBasicMaterial(); // 材质（颜色/纹理都靠它）
const cube = new THREE.Mesh(geometry, material); // ★ Mesh = 几何体与材质的结合体
scene.add(cube);
renderer.render(scene, camera);                 // 场景 + 相机交给渲染器
```

### 三、经典三连坑

1. **看不到东西（一）——相机与物体重合**：两者初始都在**世界坐标系原点**，且几何体尺寸 1、渲染范围 1~1000——把相机沿 z 轴后移：`camera.position.z = 5;`（后调到 10 视觉大小正合适——**离得远就小**，跟拍照一个道理）；
2. **看不到东西（二）——canvas 没上页面**：renderer **默认自动创建 canvas**（存在 **renderer.domElement** 里），但**没有插入 DOM**——`document.body.appendChild(renderer.domElement);`；
3. **不动——没有渲染循环**：WebGL 时代要自己算矩阵；Three.js 已封装：**动态改 rotation.x/y（弧度制）即可**。

### 四、动画循环

```js
function animate() {
  cube.rotation.x += 0.02;   // 每帧绕 x 轴转一点
  cube.rotation.y += 0.02;   // 再加 y 轴 → 绕 x/y 夹角平分线方向转
  renderer.render(scene, camera);   // ★ 每次改完都要重新渲染
  requestAnimationFrame(animate);   // 关键帧动画：时刻触发
}
animate();
```

打印 cube 可见其下有 **rotation{ x, y, z }**——绕三轴旋转角度（弧度），改值即转。每帧增量调小（0.02）转速就慢。至此第一个 Three.js 程序完成，后续每堂课精讲一个接口（相机/渲染器/geometry/材质…）。

## 本篇要点

- 三大件公式：**new Scene() + new PerspectiveCamera(fov, aspect, near, far) + new WebGLRenderer() + setSize**
- 物体三件套：**BoxGeometry + Material + Mesh(结合体) → scene.add → render(scene, camera)**
- 三坑对照：**camera.position.z 后移（否则与物体重合看不见）／renderer.domElement 必须 appendChild（canvas 默认不自动上页面）／requestAnimationFrame 循环（否则只渲染一帧）**
- **rotation.x/y 是弧度制**，动态修改即旋转；每帧都要 **render(scene, camera)**
- **相机 z 距离决定视觉大小**；fov 是"上下裁剪面夹角"（度）；near/far 是相对单位

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来创建第一个的 three 点 js 的一个程序。 那先来了解一下最终要实现的一个效果是什么样子的？ 最终要实现的一个效果，其实就是这样的。 ，找不到了？
我再来找一下。 最终要实现的一个效果，就是这样的一个图形。 报了个错，好，没有找到 three 点 js，那可以改一下。 上一级的，OK。
这个来看一下，最终要实现的一个效果就是这个样子的，有一个立方体？ 可以看到有一个立方体，一个一个这叫正方体或者长方体？
## 然后它在旋转一个效果，然后这个呃画布是一个呃填满我整个屏幕的一个画布，看到了吧？
OK，那接下来就来实现这样的一个效果。 那上一堂课我说了，three点js里面它有三个最主要的对象。 第一个对象是这个场景，第二个对象是相机，第三个对象是渲染器？ 那首先先来创建一下这三个对象。
那在创建之前，是不是要引入一下three点js？ 那上一堂课也说了在哪里引入？ 只需要去下载一下就可以了。 可以。
再回过头来再说一下吧。 在哪儿在哪儿去下载？ 你可以点击这儿，看这里。 开始之前点击一下它，然后它这不有一个源码吗？
你右键保存另存为一下也可以。
## 然后还有一种方法，可以去找一下，可以在 GitHub 上去找一下
我可以去找一下， Git， Three 点 JS，下载。 OK，然后可以去找一下，在这里。 有个登录的，登录的可以看一下，它自动它又给你下载了？
## 然后下载完成之后，一会儿等它下载完了之后再来说，可以吧？
下载完成之后，它里面有一个文件夹，你要去文件夹下面去找 script.js，好吧？ 一会儿再来说这个。 OK，然后现在已经引入了？ 引入这个 script.js，引入了之后，接下来创建一个 script 标签，然后接下来就需要创建这三个对象，初始化这三个对象，创建场景。
创建场景怎么来创建场景？ 先起一个变量名，叫 scene，叫 scene，它是一个场景的一个意思。
## 然后在 three 点 js 里面，创建场景只需要调用一个构造函数就可以了
在这里可以看到？ ，它这里有个例子？ 创建场景直接调用 three 点 scene 就可以了，这个构造函数。 那也是一样的，调用一下 three 点 scene，可以吧？
## 然后 word 一个 criminal
camera？ camera camera，然后也是一样的。
## 注意，这是new出来的一个呃对象，new出来的一个对象，所以new关键字不要忘记
第二，然后这个相机，这个screen camera这个相机它有几个相机，几种相机，在的Web GL里面，我是不是也说过它的一个视角那个问题？ 那它的视角问题其实就是这个相机的一个问题。 那相机这里啊有两类相有两类相机，一类是这个。 ，透视相机也管它叫远景相机，还有一类是正交投影？
正交投影那也管它叫立方体相机？ 也可以叫正交相机，都可以。 可以看一下它在这里，在这里，在摄像机这里，它有这么几个对象，然后你可以每一个都点进去看一下。 那这一部分，这一部分下一堂课来讲。
说这一堂课就先来实现这样的一个效果。 ，实现完这样的一个效果之后，我再根据这一个demo里面所用到的一些接口，一些方法，再详细的一个一个方法一个方法来说，好吧？ OK，那直接啊用一下这个啊远景相机，就是真就像啊接近于人类啊人类的生活当中你所看到的事物的一个啊一个情况，可以吧？ 那就可以使用这个 perspective cramer。
我把它 copy 过来？
## 然后这个透视相机，它有几个参数？
第一个参数呢是一个视角，是你啊能看到的，你能看到的一个视角。 可以看一下一个图，我这里有个图，可以看一下。 远景相机，远景相机，第一个参数它是这个视角。 这个视角是什么意思？
就是上面这个面看到了吗？ 上面这个面，这个面。 这个三角形面和下面底面，它俩所夹的一个角，这叫你可视区域的一个夹角，可以吧？ ，我就管它叫一个视角。
## 然后第二个值是一个呃一个屏啊屏幕的一个宽高比啊
第二个值是你的屏幕的宽高比，你想渲染到哪啊多大的一个屏幕上去？ 也就是所说的近平面或者是远平面它的一个宽高比？ ，你就可以给它设置一下，可以吧？
## 然后第三个参数是近平面与相机的一个距离，近平面所在的一个距离
还有第二个啊，第四个参数它是远平面的一个距离。 那根据这几个参数，就可以定位这个近平面和远平面的一个位置了？ 那在物品物体在近平面和远平面。 近裁剪切面和远裁剪切面，中间的位置才可以看到。
那在其他的位置，在这个区域外的位置的话，是看见看不到的。 这可以跟这可以理解？ 这可以理解吧？ 那OK，那也给它设置一下，可以吧？
设置一下。 那这块儿就直接给它拿过来吧，copy过来，复制一下，然后往这里。 写一下，然后这个宽高比，我就直接写的这个页面的一个宽度和高度了，可以吧？ window 点 inner height inner width 以上 window 点 inner height，可以吧？
## 然后，近平面在一啊一像素的位置，远平面在一千像素的位置
那这里，这个单位第一个参数它是一个角度，它单位是一个弧度？ 一一个度数，一个度数不是弧度了，它是一个度数。 那最后这两个，它俩的参数是什么？ 这两个参数，这是一个相对的参数，你可以认为它是一个像素值，你也可以认为它是啊毫米啊什么单位都可以，它就是一个相对的一个单位，能理解吧？
它就是一个相对的单位。 OK，那现在这个相机已经创建完了？
## 接下来要创建一个啊这个渲染器了？
Renderer，你有一个。 ，three 点 three 点，然后这个 render 应该怎么来创建？ 渲染器也分很多种，可以查一下。 这里面渲染器我觉得也分很多种，可以搜一下 render，r e n d e r，render？
这是常量 render？ 你看这里渲染器也有四种？
## 然后每一种渲染器它都是有一点区别的
## 然后嗯，这个区别是什么？
下一堂课啊再去讲它的文档的时候再来说，可以吧？ 那好，先用这个，先用第一个比较普遍用到的就是这个 WebGL Renderer，可以吧？ WebGL Renderer，它是这个用用WebGL渲染出你制作的一个场景的。 那是不是就可以用它？
那就直接拿过来用了。
## 然后这个 Renderer 里面，你可以传一个参数，你也可以不传啊
你可以看一下这个参数传的是什么？ 这个参数，它有一个属性叫 covers，这个 covers 呢。 ，它，这个 covers 也就是也就是要把的的元素，的元素，的里面的内容要渲染到哪儿去？ 那如果你要是不填写这个的话，它会给你默认让你自己去写，它会默认给你创建一个 covers 的一个到元素，可以吧？
## 然后，还有下面这个 context 这个属性也是一样的，context 这个属性它是呃将渲染器啊
附加到已有的渲染环境当中，也就是说，如果你页面里面有的话，页面里面有这个环境的话，covers环境的话，就可以加上这个 context，代表是商家文的一个意思？
## 然后下面这个 per precision ，代表着色器的精度，这是不是就用到着色器的一个问题了？
说到着色器的问题了，在 Web J R 里面是不是要自己去编写？ 一般的着色器都需要自己在编写？ 着色器语言都需要自己去写一下，但是在 Three.js 里面，有一些啊比较基础的啊比较简单的那些着色器语言，你就不用再写了，因为它已经给你封装好了。 只需要调用其中的一些方法。
你看，像这个渲染器的话，WebGL Renderer 它里面就有对着色器的一些操作？ 像这个啊着色器的一个精度？ 还有这个啊。 ，是否包含透明度这些等等，后面还有很多。
那这些也最后后面一堂课，也会来说它的这些参数，可以吧？ 那这堂课，还是直接拿过来用。
## 然后这个参数，这个参数你是可以选的
如果你想要对它的一个渲染的设备渲染器一进行一些处理的话，就可以写这些参数。 那如果你不想。 对它进行任何的处理，直接用它默认的话也是可以的，可以吧？ 那就直接哈调用一下WebGL，WebGL render render啊调用一下就可以了。
## 然后渲染器我创建完了这个渲染器，但是我没有给这个渲染器设置大小？
## 接下来要给这个渲染器设置一个大小，点set size啊set size
然后要给它设置多大？ 是不是就可以设置整个页面的这么大？ 可以设置一下 window 点 inner width window 点 inner height，整个页面这么大。 OK，那现在是不是渲染器也设置完了？
渲染器也初始化完了。
## 接下来要做什么了？
是不是应该有一个物体？
## 然后要最后要实现的一个效果是不是一个立方体？
那接接下来就要实现这样的一个立方体。 那这个立方体怎么来实现？ 在 three .js 里面，有一个 geometry 的一个概念，g e o m 这呢 geometry 的一个概念，geometry 就代表是几何体。 也就是说，它已经把所有的形状都给你封装好了，只需要去调用它相应的一些方法就可以了。
那的一个立方体，它就相当于一个盒子？ 那这个盒子的话，就可以调用这个 box geometry。 ，box geometry，可以看一下，它的啊它的样式是这样的？ 它就是一个立方体的一个形状？
那就可以直接调用这个 geometry ，一个 new 一个 geometry 就可以了，新建一个 geometry 的一个对象。 那把这直接 copy 过来吧，可以吧？ 创建，几何体。 OK吧，然后创建完几何体之后，并不就完事儿了！
你这创建完几何体，你是不是还要给这个几何体添加颜色？ 添加颜色，然后还有一些材质什么的？ 那添加如何添加颜色？ 在 Three DGS 里面，添加颜色，就是给它，你可以一种方式可以给它添加纹理？
纹理就是要添加一些图片？ 往的这个啊图形身上。 附加图片，还有一种方式是什么？ 就是添加材质，就是这个添加材质。
添加材质，也可以给它添加颜色的，可以吧？ 那直接把这个材质直接拿过来了。 ，材质，我现在又创建了一个材质？ 但我这个材质和我的几何体现在还没有连接上？
怎么给它映射上？ ，就需要一个 mesh 的一个结构，一个结构。 可以查一下这个 mesh，m e s h，你可以查一下。 Mesh，这个Mesh代表是网格的一个结构，网格的一个结构。
就可以把所有把的这个材料，把的这个材质和的几何体进行一个结合。 你可以理解为这个Mesh它就代表一个结合的一个意思？ 它就是通过这两个元素啊这两个元素结合成啊结合成一个？ 结合成在结合在一起。
通过网络啊网格的一个结构，给它结合在一起，可以吧？ 那就直接把它也拿过来吧，可以吧？ Mesh 也 copy 一下，这样一来，它俩结合成之后，是不是就是结合出来一个立方体？ 一个立方体。
那这个立方体，接下来是不是应该添加到的场景当中去？ 那就调用。 吸引身上的一个 I 的方法，把这个 cube 添加进去就可以了。 那现在已经添加完场景了，接下来是不是应该把的这些场景，还有这个相机，都渲染到我的页面上去？
渲染到的渲染器里面去。 那怎么来渲染？ 就需要调用 renderer 身上的一个 render 方法，渲染器身上的一个 render 方法，然后把的这个场景还有的相机传进去，就可以了。 现在来看一下好不好使？
刷新，发现没有任何的一个效果。 看一下，有没有报错？ 先来看一下有没有报错？ 它还没有报错？
那这是为什么？ 啊，来说一下这是为什么？ 这是因为，现在看一下的几何体，几何体它大小是一一？ 它的宽高还有深度都是一。
## 然后，的这个渲染器，的渲染器，它可以渲染的范围是一到一千？
但是的相机和的物体，它俩的位置，我是不是现在还没有定义？ 那它俩初始的位置在哪儿？ 它俩初始位置都是在的，在世界坐标系的原点的一个位置，世界坐标系原点的位置。 那如何才能让它俩啊错开？
现在它俩是不是都在一起？ 也就是并排，并排的话，你是不是就看不到？ 并排的话看不到，那怎么办？ 是不是就需要给它移动一下，把的 camera ，把的相机给它移动一下。
调用一下相机身上的 position 啊这个属性，然后给它设置一个 z，给它改一下？ 让它出来。
## 然后这回来看一下，好像还是没有？
可以看一下，我是不是没有渲染上去？ ，又又过来了！ 现在是不是没有渲染？ 为什么没有渲染？
是不是这个盗墓元素还没有给它添加上去？ 你可以看一下，结构里面是不是还还是没有 covers 的？ 之前在学 Web GL 里面的时候，在学 Web GL 的时候，是不是首先创建了一个 covers？ 但是我现在 covers 还没有在页面里面？
那这应该怎么办？ ，这个 covers 到底有没有创建？ 这个 covers ，是一定是创建好的，是在 renderer 这里面创建的。 那创建完了这个元素，我是不是需要给它插入到的页面当中？
那接下来，需要给它插入一下，怎么来插入？ 直接选中，选中要插入的一个位置，document点body点append child？ ，append child，然后把的盗墓元素传进去？ render是然后渲染器里面的盗盗墓元素。
那渲染器里面盗墓元素在哪儿？ 在dom element里面。 存着，这个 covers 在 DOM element 里面存着呢，所以就直接把它添加进去就可以了。 这回下面分析，刷新一下，报了个错。
append child，看一下 app document append child，好像没有什么问题？ 啊 body 啊 body 点 append child child？ 这回来刷新一下 render。 Render is now defined. Render弱，Render弱刷新。
这是不是出来了？
## 然后这个元素是不是也就出来了？
元素出来了。 那接下来是不是让它运动了？ 那如何让它运动？ 之前在学WebGL的时候，在让它运动是不是就让它旋转，绕着某一个轴进行一个旋转就可以了？
那个时候在做旋转的时候是自己啊自己去写这个矩阵？ 自己写矩阵，然后去用矩阵的一个乘积？ 但 到了 Three.js 里面的时候，它已经把的这些旋转，还有平移，这是这些变换，它都给你进行一些封装了。 只需要调用相应的方法就可以了。
那这个怎么来调调用什么方法？ 来如何调用？ 现在是不是就希望它进行一个旋转？ 那旋转的话，怎么来让一个物体进行一个运动？
之前在学 WebGL 的时候，是不是就是不断的让它去改变某一个值？ 改变某一个值，那也是可以给它改变某一个角度？ 沿着x轴改变角度，沿着y轴改变角度，还沿着z轴改变角度，我就让它动一下就可以？
## 然后就不断的？
时刻的去改变。 那就来一个函数，来一个运动的一个函数，animate，运动的一个函数。 这个函数里面，就需要让它运动？ 那运动的话，应该操作谁？
应该操作的是最终，这个立方体？ 让立方体进行一个移动，那就可以操作这个cube，那。 cube，可以打印一下这个cube，可以打印一下这个cube，你可以看一下这个cube都有什么东西？ 它里面这个对象里面都有哪些属性？
来，刷新一下，打印了？ 可以打开，打开之后看一下，这里面有没有旋转的啊一些值？ ，发现有个rotation？ rotation，那这个rotation是不是在嗯CSS里面有一个动画？
不是动画，有一个旋转变换？ 它就叫 rotation？ 那这个 rotation ，它也是一个旋转的一个意思。
## 然后你可以发现它下面有这个 x y z？
x y z，那这 x y z 代表的就是这个，沿着 x 轴旋转角度，沿着 y 轴旋转角度，沿着 z 轴旋转的一个角度，可以吧？ ，它是一个弧度，它是一个弧度制的一个数。 那怎么去让它进行一个移动？ 我是不是就直接动态的改变 rotation 下面的？
每个值就行了？ R O T A T IO N？ Rotation。 第二，那我先让它沿着 X 轴转，可以吧？
我每次都让它加零点一，可以吧？ 加零点一，然后我让它不断的进行一个旋旋转？ 那我每次改完了之后，是不是还需要渲染一下？ 所以，把渲染放在这里，可以吧？
## 然后我是不是要时刻的去触发这样的一个函数？
时刻的触发这个函数的话，那就需要啊执行一个。 ，关键帧动画？ 把这个 animate 传进去？ ，关键帧动画。
## 然后现在来看一下，它是不是就动起来了？
它现在动起来吧？ 那接下来，最终要实现这样的一个效果？ 这样的一个效果，你发现它是绕着 x 和 y 轴那个斜斜线，进行一个。 x轴和y轴夹角的一个平分线，进行旋转的？
那就可以给它再加？ 我让它的y轴也进行一个旋转，点rotation点y也给它加等于零点一。 再来看一下，刷新一下。 ，不是这个，刷新一下，这回看一下？
它转的有点快，是不是？ 让它慢一点，每次加的小一点，少一点，是不是可以？ 刷新一下，是不是就可以了？ 一样的？
这是不是可以了？ 现在它是不是也就旋转了？ 那跟我这个效果是不是差不多了？
## 然后有就会发现，你这怎么这么大？
他这怎么这么小？ 这是为什么？ ，可以试想一下，的相机在拍摄一个物体的时候，如果我离它近的话，它是不是就大？ 如果离它远，它是不是就小？
那要想给它改小一点怎么办？ 我是不是就让相机远离我的元素？ 远离我的元素是不是就可以了？ 我给它改成十，是不是感觉这样的话差不多了吧？
你看，它俩是不是就一样了能跟上吧？ 那这就是第一个 thread g s 的一个程序。
## 然后在这里，用到了一些呃方法？
thread g s 里面的方法，都有哪些方法？ 下一堂课来。 详细的来说，那这一堂课先来过一下。 第一个方法，就是这个创建场景，没有什么多说的，就创建一个空的一个场景？
## 然后第二个是创建，相机
## 然后相机我之前说分成很多种？
分成两种，一个是远景相机，远景相机，还有一个和正焦。 正交相机？ 那这两个相机，下一堂课来说。 下一堂课主要就是来说一下这个相机这一部分，可以吧？
主要来说一下相机这一部分。 那再下一堂课，再下一堂课，每一堂课就讲一个，讲一个这个每一堂课去讲一个接口，可以吧？ 每一堂课讲一个接口，一堂课把一个接口弄明白，好吧？
## 然后再往后，还会讲这个 renderer 这个渲染器，渲染器，渲染器这个渲染器是不是也有很多个呃方法？
很多个方法，都会一一来说的，可以吧？
## 然后还有什么？
下面这个 size 就不用说了？ 就是设置一个宽高，宽高。 那这个 size size size 这个方法，再做再。 在讲render的时候，还是会来说。
## 然后后面就是geometry了？
是一个几何体，这是几何体，几何体的一个部分。 一个来说。
## 然后几何体完了之后，再来说这个呃材质，可以吧？
材质，材质的问题，好吧？ 那好，本堂课就先到这儿，下一堂课再。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson3.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>渲染器</title>
    <style>
        #oCanvas {
            /* margin: 0 auto; */
            /* width: 100%;
            height: 100%; */
            /* display: block; */
        }
    </style>
</head>
<body>
    <canvas id="oCanvas" height="500" width="500"></canvas>
    <span>skajdfasdf</span>
    <script src="./three.js"></script>
    <script>
         var oCanvas = document.getElementById('oCanvas')
        // 创建场景
        var scene = new THREE.Scene();
        // 创建相机   远景相机  和 正交相机
        var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 100, 1000);
        // var orgCamera = new THREE.OrthographicCamera(window.innerWidth / -2, window.innerWidth / 2, window.innerHeight / 2, window.innerHeight / -2, 100, 1000);
        // 渲染器 
        // 1. 放映的位置
        // 2. 分辨率
        // 3. 颜色通道
        // 4. 渲染的大小
        var renderer = new THREE.WebGLRenderer({
            canvas: oCanvas,
            antialias: true,
        });
        renderer.setPixelRatio(window.devicePixelRatio);
        console.log('===', renderer.compile(scene, camera), renderer.getPixelRatio())
        // renderer.setSize(window.innerWidth, window.innerHeight);
        // document.body.appendChild(renderer.domElement);
        // 创建几何体
        var geometry = new THREE.BoxGeometry( 100, 100, 100 );
        // 材质
        var material = new THREE.MeshBasicMaterial( {color: 0x0fff00} );
        var cube = new THREE.Mesh( geometry, material );
        scene.add(cube);
        camera.position.z = 950;
        camera.up.x = -1;
        camera.lookAt(0, 100, 0)
        console.log(camera)
        function animate() {
            // console.log(cube);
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

## 相关资料

- [three.s.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_three.s~4d4d3c62.pptx)
- [threejs-demo1.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-demo1~88378937.pptx)
- [threejs-geometry.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-geometry~4d0867ab.pptx)
- [threejs-light.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-light~1c34eaec.pptx)
- [threejs-metrial.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-metrial~148eb003.pptx)
- [threejs-texture.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-texture~c0370b25.pptx)

---

⬅️ 上一篇：[threejs简介](1-threejs%E7%AE%80%E4%BB%8B.md) ｜ 下一篇：[threejs透视相机和正交相机](3-threejs%E9%80%8F%E8%A7%86%E7%9B%B8%E6%9C%BA%E5%92%8C%E6%AD%A3%E4%BA%A4%E7%9B%B8%E6%9C%BA.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
