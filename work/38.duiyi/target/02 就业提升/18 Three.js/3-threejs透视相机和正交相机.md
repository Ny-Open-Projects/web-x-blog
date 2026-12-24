# threejs透视相机和正交相机
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 23 分钟 ｜ **篇目**：1450 / 2037

**导语**：Three.js 两种相机——**透视相机（近大远小，符合生活）vs 正交相机（OrthographicCamera，平行投影，可视范围内大小不变）**。正交相机参数：**left/right/top/bottom（以原点为中心切半，左负右正）+ near/far（近平面远平面之间才可见）**；相机出移要考虑**旋转对角线出界（加 100×√2）**；朝向 lookAt、上方向 camera.up。

## 本篇路线

- **两种相机的本质区别**：透视投影符合生活（近大远小）；**正交投影用平行光线投影——只要在可视范围内，物体投到屏幕上大小不变**
- **正交相机参数（新 OrthographicCamera）**：
  - **left**：距相机**左侧面**的距离——想充满页面取 **-innerWidth/2**（**WebGL 原点在 canvas 中心，左负右正**）
  - **right**：+innerWidth/2；**top**：innerHeight/2（上正下负）；**bottom**：-innerHeight/2
  - **WebGL 范围是 -1~1，Three.js 按页面单位（像素）**
  - **near / far**：近平面/远平面距离（如 100/1000）——**物体只在近平面与远平面之间可见**（近平面与相机之间看不到、超过远平面也看不到）
- **默认位置**：相机和物体默认都在原点 (0,0,0)——**物体在相机处看不到（并列）**，要**沿 z 轴**把相机往外移
- **透视实验**：相机 z 从 10 → 100，物体**变小**（近大远小）；正交下**大小不变**
- **正交实验（near=100）**：z=100 只看到一点点（厚度 1 映射 1 像素）→ 物体放大 100×100 → **看到一半**——相机中点与物体中点距离 = 100 = 近平面正好切在物体中心 → **旋转出界** → 再退 50 还不全（**对角线出界**）→ **加 100×√2（Math.SQRT2≈1.414）**才全看到；z=1000（far）大小仍不变但又不完整 → **减去 100×1.414**
- **结论**：**正交投影可视范围内大小始终不变，不因相机位置改变**
- **正交相机使用场景**：**工程制图/设计制图**（建筑设计图）——形状大小不可变，只按比例缩放
- **透视实验**：near 100 far 1000、物体 100：z=100 看不到（**近平面切进物体**）→ z=150 一个面与近平面重合仍不全 → **再退 1px（151）看全**——**贴脸时特别大** → z=1000 变小但缺角 → 950 差不多
- **相机朝向 lookAt(x,y,z)**：设置镜头指向（如 lookAt(0,100,0) 朝那个点看）——与 WebGL 的上方向概念一致（眼睛注视位置）
- **相机上方向 camera.up**：Vector3，**默认 (0,1,0) 往上**——镜头朝向定了之后上方向还能变（正着/倒着/斜着）：camera.up.set(-1,1,0) 配合 lookAt → 看到歪的画面
- **相机位置自己定义；可视范围参数（left/right/top/bottom/near/far）都是相对相机而言**

## 正文

### 一、两种相机的区别

透视相机：**根据生活中看到的物体——近的大、远的小**。正交相机：**用平行的光线投影——不管物体在哪，只要在可视范围内，投到屏幕上大小不变**。上个程序用的是透视相机，本篇换正交相机对比。

**透视实验**：相机 z 从 10 挪到 100——生活中相机后移物体会变小，刷新确认**确实变小了**。

### 二、正交相机的参数

```js
const camera = new THREE.OrthographicCamera(
  -innerWidth / 2,    // left：距相机左侧面的距离，负值
  innerWidth / 2,     // right：右侧面
  innerHeight / 2,    // top：上侧面
  -innerHeight / 2,   // bottom：下侧面
  100,                // near：近平面距离
  1000                // far：远平面距离
)
```

- **成像原理**：正交投影把物体放在一个**立方体**里，映射到立方体前面（**近平面**）。**left/right/top/bottom 设置立方体的大小和位置——都是相对相机而言**
- 想让图像充满页面：**以原点为中心切半**——**WebGL 坐标原点在 canvas 中心**，所以 **left 是负的（-innerWidth/2）、right 正、top 正、bottom 负**
- **WebGL 的长度范围是 -1~1；Three.js 按页面单位（像素）**——所以直接用 innerWidth/2
- **near/far**：远平面减近平面 = 内容区厚度。**为什么需要**：**物体只有在近平面与远平面之间才可见**——物体在相机和近平面之间看不到、超过远平面也看不到

### 三、正交实验：移相机的过程

**默认相机和物体都在原点**——相机与物体并列，**看不到**（可视范围在相机前方 100~1000）→ **沿 z 轴把相机往外移**：

1. **z=100（=near）**：物体厚度 1，映射后只有 1 像素——**看到一点点**；把物体放大成 **100×100** → **看到一半**：相机中点与物体中点的距离是 100 = **近平面正好切在物体中心**
2. **z=150**：还是不全——**物体旋转时对角线出界**：对角线 = **100×√2** → 位置改成 **100 + 100 * Math.SQRT2（≈241）**，旋转怎么转都看全了
3. **z=1000（=far）**：**图形大小没变**（正交特点！）但又只看到一部分——物体中心在 1000、近平面切到它 → **减去 100×1.414**

**结论**：**正交投影下，物体在可视范围内（near~far 之间）无论远近，投到屏幕上大小始终不变——不因相机位置改变**。这就是它与透视投影的本质区别。

**使用场景**：**工程制图、设计制图**（如建筑设计图）——希望图形与实物形状大小一致，只按比例放大缩小，**形状不可变**。

### 四、透视投影再实验

换回透视相机（near 100 far 1000、物体 100×100）：

- **z=100**：看不到——**近平面切进物体**，看到的只是内部截面
- **z=150**：还是不全——**有一个面与近平面重合**，渲染出问题
- **z=151**：**再退一像素就能看全**
- **贴脸特别大**：物体紧贴近平面 → 透视「近大远小」→ 画面巨大
- **z=1000**：变小了，但旋转时后面缺角 → **z=950** 差不多

### 五、相机的朝向与上方向

**lookAt**：设置**镜头指向**：

```js
camera.lookAt(0, 100, 0)   // 朝 (0,100,0) 那个点看——画面随朝向变化
```

与 WebGL 里「上方向/眼睛注视的位置」概念一致。

**camera.up（上方向）**：相机是个 Vector3 属性 up，**默认 (0,1,0) 往上**。镜头朝向定了之后，**上方向还可以变**（正着/倒着/斜着）：

```js
camera.up.set(-1, 1, 0)    // 上方向斜向左
camera.lookAt(0, 100, 0)   // 配合朝向，看到歪斜的画面
```

**总结**：**相机的位置由你自己定义；可视范围的参数（left/right/top/bottom/near/far）全部相对相机而言**。想看到原点处的物体：**沿 z 轴（垂直页面向外）把相机移出去一点**，再考虑旋转出界的余量。

## 本篇要点

- **透视=近大远小；正交=平行投影、可视范围内大小不变**
- **正交参数**：left 负 / right 正（**原点在中心，切半**）；**near/far 之间才可见**
- **默认都在原点**——物体与相机并列看不到 → **沿 z 轴出移**
- **切半问题**：z=near 时近平面切在物体中心 → 看一半；**旋转出界要留 √2 倍余量（100×Math.SQRT2）**
- **透视贴脸巨大、正交远近同大**；正交用于**工程/设计制图**
- **lookAt 定朝向；camera.up（默认 0,1,0）定上方向**——两者配合可拍出歪斜画面

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来学习一下透视相机和正交相机它俩的一个区别。 那上一堂课，拿到的这个代码是上一堂课啊做第一个 three.js 的程序的第一个代码？
## 然后可以先看一下它现在的一个样是什么样子的啊
现在应该就是一个立方体在旋转？
## 然后嗯，之前在用这个呃上一堂课，在用啊相机的时候，用了一个圆
全景相机一个透视相机？ 那透视相机在Web GL里面是不是说过透视投影的一个问题？ 那它和Web GL当中的透视投影和正交投影，它俩是一样的，它都是一样的。 那来说一下，在这里，再再来说一下这两个的区别是什么？
在讲Web GL的时候，是不是也说了透视相机的话，它是根据正常生活当中看到的物体而言的？ 那如果这个物体离你近的话，看到的物体就是大的； 如果远的话，看到物体就是小的？ 而外而正交相机？ 正交相机它是以一种平行的投影，平行的光线进行投影的？
那这样一来，不管位置在哪儿，不管的相机位置在哪儿，这一个物体只要在可视范围内，它投影到的。 屏幕上的话，它的大小应该是不变的？ 那可以来试一下，可以，可能我这么说没有太大的一个体验？ 可以试一下。
那现在，现在是不是这里有一个透视投影？
## 然后我把这个呃相机的位置移动一下，之前相机是不是在十的这个位置上？
可以看一下，十的位置，十应该是在这个范围内的？ 可以看一下现在的一个效果，现在是这样的？ 那我现在把这个。 相机的位置再往后挪，再往后挪一点，挪到一百的位置。
刷新一下，它应该。 试想一下，如果正常的生活当中，把相机往后移了，那这个人物它是不是就应该是小的，变小了？ 可以刷新看一下，它是不是就变小了？ 变小了吧？
那好，那这是这个透视投影的一个特点。 那再来看一下正交投影，正交相机它应该怎么来定义？ 正交相机的话，用这个 Three DGS 里面的这个接口叫。 ，这怎么读的？
我不读了，不读了，直接我就把这个接口拿过来，copy过来，可以吧？ 把它拿过来，那和这个透视相机是一样的，一样的，怎么来用，也是一样的一个用法。 玩一个，ORG Camera CM ER A，可以吧？
## 然后你有一个 Three
第二，它，然后，这个正焦相机里面有几个参数，可以了解一下。 第一个参数是左侧平面的一个距离，可能在这里没有图？ 我可以找一下我的图，给观察一下这个图。 我的PPT里有一个图，就是说的透视投影它是怎么成像的，然后的正焦投影它是怎么成像的，看到了吧？
那先看一下这个正交投影吧。 那正交相机它是怎么成像的？ ，它是把的物体放在的一个立方体里面，它把的物体投映射到的立方体的前边这个面上。 那前面这个面也管它叫近平面，近平面，可以吧？
那要设置一个正交相机的话，要需要有一些必要的条件。
## 首先，第一个条件是什么？
就是要设置，这个立方体，要把物体放在立方体里面？ 那要设置这个立方体的一个大小？ 那立方体的大小和它的位置，那它的位置是相对于的相机而言的，能理解吧？ 相对于相机而言的。
那就可以来看一下，就可以先设置一下呗，先设置它的左侧，左侧这个啊面的一个位置，左侧这个面的位置，就距离这个，距离的相机它的一个位置在哪儿？ 是不是应该是在左边？ 左边的。 多多少，多大多宽？
那这是自己来定义的？ 那如果想要让整个的页面啊都充满我的，整个的这个图形都充满我的页面的话，图像充满我的页面的话，就可以在这里设置成的页面的啊一个宽度除以二？ 页面宽度除以二，我这为什么要除以二？ 可以画一个图，可以画个图。
例如，这是我的页面，可以吧？ 这是我的页面。
## 然后我有个相机，这个相机我就用这个图形吧
这是一个相机，可以吧？ 我给它换个颜色，OK吧？ 这是我的相机。
## 然后，我还有一个，这个是我的相机？
## 然后接下来是不是要设置这个距这个立方体？
可视区域的一个立方体。 那这个可视区域立方体怎么来设置？ 我就要设置距离我的这个相机的。 左侧，左侧这个面应该在哪儿？
左侧这个面在哪儿？ 我就自己来设置一下。 那我整个页面，我希望的是我这个立方体要渲染到我的整个的页面上？ 也就是说，前面的这个面，看到吗？
立方体前面这个面，也就是我的整个的页面？ 那要设置左侧的话，是不是应该从中间为基准？ 以中间为基准，左侧一半，右侧一半？ 左侧、右侧面。
左侧、右侧面的一个距离，都需要设置一下。 所以左侧面的距离，这不要忘了，在的 Web GL 里面，它的圆心点、中心点，坐标原点在哪儿？ 是在的中心点的一个位置，可以吧？ 在 Canvas 的中心点的一个位置。
所以这里需要除的是一个负二？ 它是一个负值。
## 然后还有右侧，右侧的，右侧的一个位置是不是应该在正二？
除以一个正二的一个位置？ ，右侧为正，左侧为负？ 是这样的一个位置。
## 然后再接下来
传递的是上下了，上边那在 Web GL 里面是不是上面为正，下面为负？ 那在这里也是一样的，上面为正，下面为负。 只不过在 Web GL 里面，的长度，的这个页面的宽度是从负一到一的，而在 Three 点 JS 里面，它的一个长度是根据你的页面而言的？ 根据你的页面的一个单位长度而言，那就是像素点，能理解吧？
那这块儿就可以再接着来设置，设置的高度？ 除以二，然后 inner。 height除一个负二？ 上下设置完了之后，现在是不是已经把的这个立方体已经是大小已经设置好了？
## 接下来是不是要设置这个高度？
厚度吧？ 那这个厚度怎么来设置？ 就需要设置两个值，一个是近平面的距离，一个是远平面距离。 那远平面减去近平面的距离，是不是就是我中间这个内容区的一个距离？
那，为什么会有这个近平面和远平面？ 在的物体，的物体只有在近平面和远平面之间中间的时候，才可以看到这个物体。 那如果出来了，在近平面和的相机中间这一部分的话，这个物体在相机和近平面中间这个位置的话，是看不到的，并且你这个物体大于了远平面的话，也是看不到的，能理解吧？ 那所以就需要设置这两个值，这两个值自己随便设置一下，例如我设置一个十，设置一个一千。
或者设置一个一百一千吧，一百一千可以吧？
## 然后这个到底是多大的一个单位？
这个可以认为它是一个像素，它就是一个单位的长度，一百个单位的长度可以吧？ OK，那我现在是不是已经设置完了？ 设置完了之后，接下来就要使用这个正射投影了？ ，这个正交相机？
这个正交相机，那就可以设置一下。 我把这个改一下。 Ctrl V一下？ 改一下，然后后面渲染的时候也应该渲染的是这个中焦相机？
那现在来看一下它的一个效果。 我刷新一下，你看不到了，为什么看不到了？ 可以看一下，我这里是不是能可视范围是一百到一千之间的？ 那我这个相机？
相机的位置在一百的位置，那我可以画个图，可能。 看不懂了？ 那默认，最开始在没设置这个相机的时候，默认它的相相机的位置是在中间的这个位置，也就是的零零的这个位置？ 页面的零零的这个位置。
然后的物体，的那个 geometry？ 的几何体它也是在这个位置上的，能理解吧？ 它也是在这个位置上的。 换个颜色，它也是在这个位置上的。
那它默认的话，它俩应该是重叠的？ 那 如果我这块不加这个 position 它的话，那这样的话能看到这个物体吗？ ，能看到这个物体吗？ 可以试想一下，我现在我的相机和物体是不是并列了？
并列了，那我相机可视范围是不是在相机之前？ 相机的前边，前面一百到一千的位置？ 一百到一千的。 范围是我的可视区，是这个绿色的区域，是你可以看到的一个区域？
那我现在这个物体是不是在这儿？ 它没有在可视区域内吧？ 所以是看不到的？ 可以刷新一下，你可以看一下。
刷新一下，你是不是看不到？ 那怎么样能让它看到？ 我是不是就需要移动物体，或者是移动的相机？ 那我刚才是不是移动的是相机？
那回过头来再移动一下相机，我把这个物体还是放在这儿。 那我是不是要移动相机了？ 那相机应该往哪移？ 我是不是可以往出移，往 z z 轴方向移？
z 轴方向移动。
## 然后移动完了之后，移动完了之后，它可以看到的，我的相机可以看到的范围是不是还是从相机到这个近平面距离应该是一百到一千的位置？
那我移动到哪儿的时候，我相机移动到哪儿的时候，我可以看到我的物体，是不是应该移动到一百的这个位置的时候？ 一百的位置的时候，我的物体是不是就在我的这个可视范围内了？ 但是我移动到一百的时候，我的物体是不是还有一个厚度？ 厚度是一？
可以试一下。 移动到一百的时候，它到底能不能看到？ 刷新一下，你发现你能看到一点点？ 它深，可能有看的不认清。
你可以你可以仔细看一下，它应该可以看到一点。 为什么它能看到一点点？ 就是因为这个物体大小它是一？ 一的话，它一像素的话，你是不是映射到？
页面上去，我这个页面它是，我，这不能说页面，我的这个可视范围这个立方体，它的一个宽高是多少？ 是不是我的页面的一个宽度和高度？ 那我移像素的话，你看的肯定是不清楚的？ 那我就可以把这个物体放大？
我给它放大一百乘一百，再来看一下，一百乘一百的话，它是不是就大了，可以吧？ 但是你发现你看的不全？ 你看，我看到的这个物体是不是？ 截了一半儿，为什么它截了一半儿？
我再来解释一下。 当移动到一百的时候，当的相机移动到这个一百像素的啊一百的这个位置的时候，是物体的中间点这个位置，是物体的中间点这个位置。 我可以画一下，中点这个位置和的相机中点的位置，相机中点的位置，它俩的距离是一百。 ，它俩的距离是一百，那我是不是这个可视范围也就在这儿了？
近平面距离也就在这个中心点的位置。 那我这样一看，是不是只能看到在我这个可视范围内的一部分的这个物体？ 那在可视范围外的，我是不是就看不到？ 所以看到的是不完整的这个图形？
那如果想要看完整的怎么办？ 我是不是还需要再接着移动，再把相机往左再移动一百像？ 再移动多少？ 五十像素吧？
五十像素吧。 那我这块加上，加到一百五十，看一下？ 加到一百五十，刷新一下。 ，是不是看到的？
好像还是不是很完整？ 为什么不是很完整？ 就是因为物体在运动的过程中，物体在运动过程中，当前这是一个一百乘一百的，在这儿？ 它应该在这儿。
我把这个给修改一下，放在这儿，然后把的可视范围在这儿？ 那当我。 把它置于底层吧。 当我在旋转我这个图形的时候，当我在旋转这个图形的时候，那这个图形它是不是就会出现？
你可以看一下，我这样旋转、旋转、旋转，我是不是中心点没有变？ 当我旋转的时候，它会有一部分出来了，又出来了吧？ 那出来的这部分是不是又看不到了？ 那怎么办？
我要想把所有的看到怎么办？ 我是不是还需要把这一部分加上？ 这一部分应该是多少？ 我这块是一比根号二？
一百一百倍根号二，那一百倍根号二的话，也就是说要在一百的基础上再加上一个 math 点 squaret squaret？ 一百倍根号二，根号二？ 再加上一个一百乘以一个根号二乘以一个根号二，可以查一下这个根号二怎么来写？ 那我这里你可以用这个 math 的一个方法，你还可以直接就自己写一下，可以吧？
根号二是一点四一四吧，没记错的话。 那这回来看一下，好不好使？ 刷新，是不是这回就可以了？ 可以看到全部的了吧？
那也就是说，当我的大小在这个啊这个范围到最终一千的啊一千的这个范围内的时候，都可以看到这样的一个图形？ 那可以给它再设一下，我现在是不是设设置的？ 是最前边的位置？ 最前边的位置，然后可以看一下，再设置一下最后边的位置，就设置成一千。
再来看一下，我如果设置成一千的话，刷新，你发现，我看到这个图形大小它是没有变化的？ 但是你看到的位置，你看到的这个图形又不完整了？ 又不完整了是怎么回事？ 是不是还是一样的？
跟刚才所说的是一样的吧？ 的图形现在，我把这个图形回位，归位。 我把这个往下一点，这个图形我现在是不是应该往后移了？ 移动到后边了吧？
来移动一下，移动到一千的位置，就是一千的位置是不是应该是中心点到这个一千的位置？ 可以在这儿。 那这样的话，看到的图形是不是又不完整了？ 不完整怎么办？
是不是又需要加上了？ 又需要加了？ ，它不应该加了吧？ 它应该是减？
减去一百乘以一个一点四一四？ 这回来看一下，刷新，它是不是又可以看到完整的了？
## 然后你发现，我现在不管是设置一千还是一百，它的大小是不变的？
为什么不变？ 这也就是的正交投影的一个特点。 它的特点是什么？ 你看，我物体不管在哪个位置，它打在我这个物体身上的一个平行光的话，打在的这个屏幕上，它的大小是不是一直都是不变的？
一直都是不变，它不会因因为你的相机的一个位置去影响你图形的一个大小。 能跟上吗？ 那这是正交投影，可以。 改一下，改成一个透视投影，再来看一下，可以吧？
那现在是不是已经明白了这个正交投影的一个使用方式？ 正交相机的一个使用方式。 那一般正交相机在什么时候使用？ ，一般是在做一些工程制图的时候，或者设计制图的时候。
像的，像像什么？ 可以思考一下。 像设计图？ ，建筑的建筑类的一些设计图，是不是就希望？
希望的图形跟正常的这样的一个。 房间，或者是桥梁，应该是一模一样的？ 图形、图像应该是一模一样的，只不过可以，可以让它，这个按比例的进行一个放大或者缩小？ 但是它的一个形状是不可以变化的？
形状、大小都是不可以变化的。 那这是这个正交投影。 那再来说一下透视投影，透视投影。 把透视投影再打开，然后把这个正交投影去掉，然后这块我也改成一百到一千，可以吧？
一百到一千，然后这个大小？ 大小先设成一百，可以吧？ 先设成一百，刷新一下，可以看一下现在的一个效果。 ，你发现我设成一百的时候，它看不到，为什么看不到？
回过头来再看一下这个透视投影。 透视投影，那我现在是不是一个物体？ 还是？ 我的相机，我的相机，这是我的相机的一个位置？
## 然后我的物体，我的物体是不是现在一百的位置？
那我近平面的这个区域是一百？ 是一百，那。 如果这个相机在这个范围，不对，不是相机，这个物体在这一百的位置的话，它中心点在一百？ 那看到的？
只是不是只能看到哦这个可视范围内的？ 可视范围内的，就是近平面到远平面之内的一个物体。 但是现在是不是就截取了？ 截取完了之后，看到的是不是里面了？
你看到里面，你看不到外面的一个样式？ 所以这块看不到。 那怎么办？ 我可以在接 这儿往下加？
现在是我加上一个五十，是不是就可以？ 可以看一下，移动到一百五的一个位置，一百五好像还不行？ 为什么不行？ 可以再来想思考一下这个问题。
还是，还是把这个图拿过来。 现在的这个物体在这儿？ 一百的一个像素应该是这个位置？ ，这个位置。
## 然后移动了一百五的位置？
一百五的话，也就是它俩的距离是一百五。 这是一百五，那正常的话，是不是应该能看到？ 我再移移动一像素，可以看一下，到底能不能？ 为什么现在看不到？
有发没发现问题？ 什么问题？ 可以看一下，我这是用的 camera？ 右键审查一下元素，它会报错的，发现了吧？
为什么会报错？ 因为这块用的是这个正交投影的？ 所以这块需要改变一下，改变一下，然后再从。 一百开始来看一下，可以吧？
刷新一下，看一下。 ，刷新还是看不到一百的时候，你发现你看不到，但是你可以看到一点边儿，你看到了吗？ 旋转的时候会看到一点边儿？ ，那这就是因为刚才，是不是给它放到一百的位置？
你可以看到一半儿？ 看到一半儿，然后旋转的时候，如果它能看到这个正正面的时候，外面的时候，我才能看到它的一个样式？ 那怎么样能看到这个？ 怎么样看到整体？
可以再给它加上，这改成一百五的一个位置，你可以看一下。 刷新一百五的时候，你发现还是不全？ 不全是不是什么？ 为什么？
是不是还是因为它旋转的一个问题？ 我如果不让它旋转，你可以看一下。 我不让它旋转，刷新一下，你还看到一半？ 为什么这看到一半？
就是因为这个有一个面，是不是？ 有一个面是不是和这个近平面啊重合了？ 所以它在渲染的时候可能会有一点点的一个问题，有一点问题。 那怎么办？
是不是接着往后移？ 你可以再移动一像素，移动一像素，是不是就可以看全了？ 可以看全了。
## 然后你发现现在特别大？
为什么特别大？ 是不是就是因为的这个物体已经，我的这个物体，已经贴在我的页面上了？ 那根据这个。 透视投影的一个特点就是离你近的你看的大，离你远的看的小。
那是不是就看到的页面就特别大？ 看到的页面就特别大。 那如果你想让它变小一点，怎么办？ 我再接着往下加加。
你看我给它改到一千的位置，它会怎么样？ 刷新一下，在这刷新一下页面，改到一千是不是就变小了？ 但改到一千，我后面是不是就还是看不到了？ 我可以看一下，再让它进行一个运动。
你可以看到后面你还是看不到的，有一部分还是。 缺缺少的？ 那就可以给它再往前移一点，移到一九百五，九百五是不是可以？ 九百五的话，你可以，应该还少一个角，应该后面你可以看到少一个角，但是正面的话应该没有什么问题，能跟上吧？
那这是这个透视投影，透视投影，其实说白了，这些相机它有什么作用？ 就是观察的这个物体，观察物体的一个形状、大小的一个。 ，一个区别？ 正交投影、正交相机，它在可视范围内，在可视范围内，它的一个大小是不变的，它大小一直都是不变的，能理解吧？
它的大小都是不变的。 而在的透视投影，透视相机里面，它是会根据你这个物体离你离相机的一个远近程度，进行一个，进行这个修改？ 离你近的，你看的就大； 离你远的就看的小。 能跟上吗？
## 然后，这个相机的位置取决于什么？
相机的位置是你自己来定义的？ 但是的这个相机的可视范围是根据相机而言的，也就是说在设置这个 left、 right、 top、 bottom，它都是根据相机而言的，能理解吧？ 相机的左侧面、右侧面上啊上侧面和下侧面分别在哪个位置？ 还有近平面、远平面都在哪个位置？
的这都是根据设置相机的可视范围的啊一个。 ，一些参数？ 这都是设置相机的可视范围的一些参数。 那好，然后再有就是这个物体，物体它默认的一个位置是在零零的这些位置，零的一个位置，相机的默认位置也是在零的位置。
那如果想要看到这个物体的话，就需要把相机往出移动一点？ 你就可以沿着Z轴进行平移？ 因为X轴是水平的，Y轴是竖直的。 Z轴是垂直于页面向外的。
那你如果要看到一个页面上的一个物体的话，你是不是就需要垂直于页面向外移动一点？ 那这是这个相机的一个问题。 那其实相机还有一个问题没有讲，就是相机的一个位置？ 相机的位置讲了，对，相机的位置讲完了。
但是相机的一个。 放置的方式我是不是没有讲？ 因为相机我把这个相机放在这个位置，它还可以能是冲上的、冲下的？ 还有冲左的、冲右的都可能？
那这个应该怎么来设智能？ 只需要去设置相机的，只需要调用相机的一个方法叫 look at 这个方法就可以了，就是设置相机的一个上方向啊上啊。 ，这个不能是上往，它不是上方向，这个是设置相机的一个朝向，它看是看它的一个这个镜头的指向的一个方向？ 镜头指向的一个方向，那也可以给它设置一下？
可以给它设置一下，你可以看一下，我给它设置零一零，代表是沿着Y轴指向？ 可以看一下，刷新一下，零一零好像没有什么效果？ ，再改修改一下，在朝向零一百零，可以看一下。 零一百零？
零一百零它是不是变化位置了？ 因为的相机是朝着零一百零那个位置的，零一百零那一个位置。
## 然后再呃再看一下，我再改修改一下呢，零二百零
再看一下，刷新，它是不是又往下移动一点？ 因为的相机是往上看的？ ，这能跟上吗？ ，然后这个 look at 这个方向其实跟 Web GL 里面的是一样的，这它的一个。
效果是一样的。 在Web GL里面，是不是说它的上方向是，也就是这个人的一个眼睛的一个位置？ 眼睛注视的一个位置。 那这个对于相机而言，也就是相机的镜镜头指向的一个位置？
镜头指向的一个位置，OK吧？ 那这是的相机的这一部分，相机的这一部分。
## 然后相机应该还有一个参数我没有讲，相机还有一个上方向，因为相机刚才是不是说完了这个呃？
朝向了？ 镜头的一个朝向了，但是我镜头朝向完之后，我这个上的方向其实你就已经确定了？ 这个上方向你可能是往上，也可能往下？ 你可以是倒着的，也可以是正着的？
那这个上方向也需要设置一下。 这个上方向怎么来设置？ 可以去看一下这个接口，这个文档里面应该有个UP，没记错的话。 ，我看一下。
Set view.，可以来打印一下这个相机。 相机，我记着相机身上应该有一个 up 方向 camera。 可以看一下，我把这个打印的去掉，刷新。 ，在这儿刷新一下，然后可以看一下。
如果没记错的话，它应该有个 up，看到了吗？ 这个 up 里面存的就是它的一个上方向。 你看，默认的是零一零？ 往上的，那可以改变一下它？
也可以改变一下，camera 点 up，然后可以改变一下它的一个上方向 y， y 就不用改了？ ，x 吧，x，也就是说希望它的上方向斜向上吧？ 斜向上的话，来一个负的。 ，负一可以吧？
一负一，可以看一下刷新它的一个效果是什么样子？ 我把这个动画先注释掉，你可以看一下刷新。 ，现在好像没有任何的一个效果，是不是？ 可以看一下我的 up 是不是设置上了？
已经设置上了？
## 然后可以看一下，我不加这个 up，它在哪儿？
它的位置应该是会变化的。 ，改再加上它？ 刷新。 在这儿？
可以试想一下。 我现在是把这个相机斜着放了？ 斜着放的话，看到的一个物体，看到的一个物体应该，映射应该是映射到我的页面上的？ 映射到我的页面上的，我再来重新设一下。
我再把这个 look at 方向， look up look at 方向也给它设置一下。 look at，来个零。 一百零，可以看一下，刷新，是不是变化了？ 这样是不是就变化了？
因为我看到的是零一百零的一个位置，零一百零在哪儿？ 可以把它注释掉，然后你可以看一下我这个物体，物体是零零，它是这块是零？
## 然后上面是这个啊五十？
我要看一百是不是在这儿？ 那我往上看是不是这样的仰仰角进行一个看？ ，不能是仰角！ 我就看到这个位置？
我的相机是从这儿出来的，往上一仰一点点？ 仰一点点，然后我再让它在上方向是向这面的，我是不是就斜着看了？ 你可以看一下，斜着看了，斜着看的话，它是不是看到的就是这样的歪的？ ，这就是这个相机的一个问题！
以上就是相机的这个问题，可以回去自己试一试，自己再想一想，如果你想不明白，自己想一想，可以吧？ 那好，本堂课就先到这，咱。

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

## 相关资料

- [three.s.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_three.s~4d4d3c62.pptx)
- [threejs-demo1.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-demo1~88378937.pptx)
- [threejs-geometry.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-geometry~4d0867ab.pptx)
- [threejs-light.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-light~1c34eaec.pptx)
- [threejs-metrial.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-metrial~148eb003.pptx)
- [threejs-texture.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-texture~c0370b25.pptx)

---

⬅️ 上一篇：[threejs第一个程序](2-threejs%E7%AC%AC%E4%B8%80%E4%B8%AA%E7%A8%8B%E5%BA%8F.md) ｜ 下一篇：[threejs渲染器](4-threejs%E6%B8%B2%E6%9F%93%E5%99%A8.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
