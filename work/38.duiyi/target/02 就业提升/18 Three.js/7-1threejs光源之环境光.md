# 1threejs光源之环境光
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 16 分钟 ｜ **篇目**：1460 / 2037

**导语**：从本堂课起进入 Three.js 的**光源**篇章，第一站是最基础也最常被误解的**环境光（AmbientLight）**：为什么没有光的场景里物体是纯黑？为什么纯红光下的物体会"只剩红色"？理解环境光，就是理解 Three.js 光照模型的底层逻辑。

## 本篇路线

- 生活化定义：阴天里"不知道从哪来"的光，环境光的定义与三大特点
- 实验铺垫：Lambert 材质受光、renderer.setClearColor 设置背景色
- 理想环境思想：没有光 → 一切皆黑（无窗屋子模型）
- AmbientLight 实战：new 构造 + scene.add，颜色/强度两参数的视觉效果
- 基类 Light 公共属性与环境光自身属性：不能投影的原因

## 正文

### 一、环境光是什么：来自四面八方的"未知光"

想象阴天：看不到太阳，却依然能看清花草树木和楼宇——光一定经过了某种途径到达眼睛，只是**不知道光源在哪、方向是什么**。这种"未知光源位置、却确确实实照亮整个环境"的光线，就是环境光。它由光线在周围环境表面**多次反射**形成，可能从四面八方而来。

环境光的特点：

1. **强度比较低**——阴天比晴天暗，这里的明暗程度就是强度；
2. 由光线经环境表面多次反射形成；
3. 可以用来描述一块区域的整体亮度；
4. 在 Three.js 场景中，环境光的**颜色是一个常量**，可以直接设置。

### 二、实验铺垫：受光材质与背景色

拿上一堂课的圆台 demo，把材质换成 **Lambert 网格材质**——这种材质受光照影响，但没有镜面高光（表面粗糙、不像镜子那样反高光），适合做光照实验。删掉备课遗留的光源后刷新：物体"消失"了。原因不是渲染问题，而是**背景颜色**的影响——场景背景与物体混在一起。给渲染器设置背景色把环境衬托出来：

```js
renderer.setClearColor(0xffffff); // 设置颜色及透明度
```

查阅文档要知道去哪找：clearColor/clear 是清颜色缓存与深度缓存，**setClearColor 才是设置背景色及透明度的方法**。

### 三、理想环境：没有光就是一片黑

背景设为白色后，物体出现了——但它是**纯黑色**。用"无窗屋子"的思想实验理解：一个没有窗户的屋子、门外是漆黑的夜晚，屋内伸手不见五指，你看到的所有物体都是黑的。计算机里渲染的就是这种**理想化环境**：没有任何光线时，物体呈现黑色。而现实夜晚屋里还能隐约看到物体的本色，是因为月光、霓虹、手机屏幕的光都在悄悄参与——现实无法做到真正的"零光"。

### 四、AmbientLight 实战：颜色与强度

Three.js 文档中环境光是 **AmbientLight**，同为构造函数，new 出实例后 add 到场景即可：

```js
const light = new THREE.AmbientLight(0xffffff, 1); // 颜色 + 强度
scene.add(light);
```

- **白色光**：物体以本身颜色呈现——白色环境光包含全部颜色分量；
- **红色光**：整个物体呈现红色。原理是理想环境下红光只含红色分量，物体**吸收红色光、反射红色光**，其余颜色分量被吸收抵消，看到的就只剩红色。过年红灯笼下的物体仍显本色，是因为现实中的"红光"并不纯，还带着微弱的绿、蓝分量；
- 绿色、蓝色光同理，物体只会反射对应色光（深色区域不是黑，只是色号更深的蓝）。

光强参数直接控制明暗：`intensity` 传 0.5 变暗、传 0 全黑（强度归零等于没光）、传 1 亮度回升。

### 五、基类 Light 与环境光的边界

所有光源都由基类 **Light** 构造而来，公共属性两个：

| 参数 | 含义 |
|---|---|
| color | 光的颜色 |
| intensity | 光的强度（明暗程度） |

基类还有 `isLight`（校验是否为光源，环境光打印为 true——注意环境光被归为平行光的范畴）、`copy`（复制光源）等方法。环境光**自身的属性**只有两个：`castShadow` 在构造时就被置为 **undefined，环境光不能投影**——因为你根本不知道它的方向，阴影方向自然无法确定；`isAmbientLight` 校验是否为环境光。环境光没有专属方法，全部继承自 Light 基类。下一堂课讲平行光（DirectionalLight）。

## 本篇要点

- 环境光定义：**未知光源位置、能照亮整个环境的光**，由环境表面多次反射形成；特点是**强度低、颜色为常量**
- 背景色用 **renderer.setClearColor** 设置（clear/clearColor 是清缓存，别混淆）
- 核心心智模型：**理想环境（无窗屋子）下没有光 = 一切皆黑**；单色环境光下物体只反射该色分量，其余被吸收
- 创建模板：`new THREE.AmbientLight(color, intensity)` + `scene.add`；intensity 0~1 控制明暗，0 即全黑
- 环境光**不能投影**（castShadow 为 undefined）——不知道方向就定不了阴影；一切光源继承 Light 基类的 color/intensity

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课开始，来学习一下光源。
## 然后本小节，主要来一下环境光
那简单的先来介绍一下环境光。 其实环境光顾名思义，它是在一个环境里面的光？ 那，在这个在的现实生活当中，管什么样的光叫做环境光？ ，可以看一下右边的这个图，这样的一个这是一个阴天的一个图？
那可以想象一下，在阴天的时候，这个外面是不是还是很亮的？ 你还是可以看到外面的一些花草树木、楼，还有什么水？ 这些东西的。 那为什么你会看到？
是不是通过光的一个反射才看到的？ 那这个光到底叫，这个光到底来自于哪儿？ ，可能很多都知道它是来自于太阳的？ 但是在阴天的时候，是不是看不到这个太阳？
是不是看不到太阳？ 那你就看不到这个光源的位置？ 那管这种，管这种不知道从哪儿来的光，但是确确实实它有这样的一个光，有确确实实有这样的一束光，能让看到周围的事物的这种光，称之为一个环境光，可以吧？ 因为它是所处在这个环境当中，这个环境当中的一条一个光线？
一个光线。 那这个光线是不是可能从四面八方来的？ 可能从四面八方来的，但是你不知道这样的一个方向究竟，具体啊从哪儿来的？ 那管这样的一个光线，称之为一个环境光。
那我这块可以来写一下，简单写一下，写一下它的一个定义。 那这个定义是我总结的，就说环境光是，未知光源。 的起始位置可以照亮啊整个环境的光线，可以吧？ OK，然后环境光它有什么特点？
环境光它的特点是强度比较低。 你可以看到这个阴天的时候，是不是比有太阳的时候啊暗？ 会暗一点。
## 然后，呃呃，它的暗亮暗，这个亮暗程度，其实就管它叫这个强度，管它叫强度
然后再接着就是由光线经过周围环，它是怎么形成的？ 它是由光线经过周围环境的表面多次反射之后才形成的这样的一个光线，可以吧？
## 然后利用这样的一个环境光，可以呃描述一块区域的一个亮度？
## 然后通常，了解一下，通常在场景中，环境光是环境光的颜色是一个常量？
这个常量也是在 Three.js 里面是可以设置的？ OK 吧？ 那这就是环境光。
## 然后来了解一下 Three.js 里面到底怎么来设置环境光？
它到底有什么作用？ 之前在讲这个材质的时候，在讲材质的时候，是不是说有一些材质它是受到光源影响的？ 像这个。 Lambert ，这个网格材质，这种网格材质它是受到这个光照影响的？
但是它是没有镜面高光的。 它这面写的是没有镜面高光，但，这个没有镜面高光它是什么意思？ 说的就是这个材质它的表面比较粗糙，它的表面比较粗糙，它不像镜子一样，它不像镜子一样，它可以反射一些这个镜面的一个高光？ 高光的一个效果。
那这个材质它是没有的，这个材质没有的，也就是说它的材质是比较粗糙的？ 那可以设置一个一个几何体，给它材质设置成这种格这种形式的，然后可以看一下在没有光的一个情况下，它展示的一个效果是什么样子的，可以吧？ OK，那把上一堂课做的小demo啊代码拿过来，可以吧？ 看一下上一堂课做的，这是上一堂课做的这个一个效果。
这样的一个效果，一个台体？ 圆柱，这应该叫圆台？
## 然后切了一部分？
切了一部分，OK。
## 然后接下来，接下来来设置一下吧
把材质啊设置成，把材质设置成这个 Lambert 这种材质。 这种材质它是不是？ 这种材质它是受到光照影响的？
## 然后刷新一下这个页面，看一下它的一个效果
是这样吗？ 我看一下，我保存了是不是？
## 然后这个颜色，看一下，为什么它没有作用？
这个材质我已经设置完了？ 再重新打开一下看一下。 ，出，看一下，是不是我这块设置光照？ 我这块设置光光照了？
我把这个光照都删一删。 这是我备课的时候可能不小心写上了？ 把这都删一删，然后一会儿动态的来写一下。 来，在这里刷新一下。
发现你看不到了？ 为什么你看不到了？ 这样，可能有说，是不是背景颜色的一个影响？ ，没有错，它就是背景颜色的影响。
可以看一下，把这个背景颜色设置一下，设置成白色的，可以吧？ 背景怎背景颜色怎么来设置？ 这个背景是不是的这个渲染器渲染出来的这个页面？ 所以要设置这个颜色的话，背景颜色的话。
就需要去这个渲染器身上来设置，就是 renderer。
## 然后可以看一下 renderer 身上的一个哪个方法可以设置这样的一个颜色，可以吧？
renderer，找一下，怎么找不到了？ 这儿，渲染器？ webgl renderer。
## 然后往下拉，往下拉，一些一个方法可以设置颜色，然后可以看一下这块有 clear， clear 代表是清理？
清除颜色。
## 然后清，clear color代表也是清除颜色缓存，这是清除缓存，颜色缓存，这是深度缓存
## 然后再往下，再往下看，compile代表的是这个编译？
再往下还有这个，再往下看一下，还有哪里color？ 还有个set clear color看到了吗？ set clear color，它说设置颜色及透明度？ 那也就是这个方法，set clear color？
来设置一下，在renderer这块设置一下set clear color。 Renderer. dot site. Clear. E AR. Color. 设置成白色的，可以吧？ 就先设置成白色的。
## 然后刷新，你再看一下
刷新，发现这个圆台确实在这儿，但是它的颜色啊变成黑色了？ ，它为什么变成黑色了？ 可以试想一下，在一个环境当中，在一个环境当中，如果没有任何的光照的话。 如果没有任何的光照的话，这个物体应该是什么颜色的？
黑色的吧？ 是不是黑色的？ 那可能有说，我在晚上的时候，晚上是不是也没有光？ 晚上，夜晚的时候屋里没有光，但是我看到的这个物体，我可能还我还能看清一点，这个物体是什么颜色？
它比较，它虽然偏向黑色，但是它还不是黑色，它可能是，它自身它自身如果要是亮的一个颜色的话，它展示出来的应该是那种颜色？ 像如果要是绿色的话，看到的。 应该有一点点绿？ 它不是黑色，这是为什么？
这是因为，在的日常生活中，你没有办法模拟啊完完全全的这个理想化的一个场景。 理想化的一个场景是什么样子？ 就是没有光的一个场景。 在即使在夜晚的时候，也是会出现光的。
那这个光是什么？ 可能是月光？ 也可能是外面的霓虹灯啊照射进来的一个光。 这都是有可能的，还有可能是什么光？
还有可能是你手机的一个光线？ 那它都是会有影响的，都是对你这个环境会有影响的。 所以，在的计计算机当中，它是一个理想化的环境。 可以试想一个理想化的环境，什么样的什么样的一个理想环境？
可以试想一下，在一个屋子里面，这个屋子没有窗户，这个屋子没有窗户，然后门外呢它是黑的，就是夜晚的一个样子。 就是门外，就是晚上，门外就是晚上。
## 然后这个屋子没有窗户，就在这个屋子里面，你是不是看不到伸手不见五指的那种？
但是，你看到的所有的物体，你看到的所有物体是不是都是黑的？ 这个房间里面都是黑的？ ，这就是，所看到的，这就是为什么所看到的这个图形这个几何体它变成黑色的了，就是因为它是在理想的环境下。 在理想的环境下，没有任何的光线的话，没有任何光线的话，看到所有的物体它都是黑的，可以吧？
OK，那接下来就给它添加一个环境光，让它展示出来。 那怎么来添加环境光？ 可以看一下，在的这个 Three 点 JS 里面，这个文档里面有一个 Light 环，有一个这个 Ambient Ambient 吧，这么读的吧？ 来去看搜一下，看一下它怎么读的。
三w点百度，怎么读的这个单词？ OK，ambient，ambient？ ambient，ambient，light？ 它是一个环境光，ambient light。
那来设置一下吧。 你可以看一下它的它的使用方式，它也是一个构造函数，只需要通过new关键字进行一个构造就可以了，然后把的这个。 把的这个灯光啊加入到的场景里面去就可以了。 这回来试一下，就直接把它的这个实例 copy 过来了，可以吧？
放在这里初始化的这里，可以吧？
## 然后把的光线添加进去？
## 然后现在看一下，我把这光线改成，就这个颜色吧，可以吧？
这个颜色。
## 然后现在来看一下，的这个物体，你现在是不是可以看到了？
但是发现这个它是有点暗的，但是它是有颜色的。 它是有点暗的，但是它又是有颜色的。
## 然后可以再给它改变一个颜色，改成白色
你可以看一下，f f f，白色。 刷新，这回是不是出来了？ 白色的话，是不是就是，我的，我的环境当中，在我的这个屋子当中，我有，我有一个白色的一个光线？ 这样的一个环境光，那反射出来的它是不是应该会吸过来？
## 然后再改一下颜色，改成那个红色
看一下它会怎么样。 刷新，发现，如果我要是改成红色的话，它的样子它就一直都是红红色的为什么会这样？ 还是一样的，在的理想环境下，在的理想环境下，就是的这个标准环境下，标准环境下，如果有一个，一束，有一束。 这个红色的环境光，它去打在一个物体上的话，这个物体它会吸收，吸收一些，吸收这个红色的光，然后再返回，就是再反射出来，给呈现的就是红色的。
那的这个物体可能会有很多种颜色。 那其他颜色的话，这个红色光在这个室内，在的室内，它是没有其他的颜色的光的，没有其他的分量光，看到了吗？
## 然后它就会把其他的分量光给抵消掉，看到了吧？
抵消掉。 ，就没了。
## 然后，它吸收了这个红色光，它就会给你返回回来，能理解吧？
反射回来，不是返回回来，是反射回来。
## 然后看到的就是红色的
那可能有就会说，那我看到的物体怎么不是这样的？ ，为什么在一个红色的灯光下？ 就像过年有的时候是不是挂那种彩灯，或者是，在那个十五的时候？ 正月十五的时候。
会挂那个那种灯笼，它是不是就是红色的？ 有说那个就是红色的？
## 然后，但是观察到的物体还是物体本身的一个颜色？
可能会这样。 那这是为什么？ 这是还是因为在日常生活当中没有办法去去体验体会啊这种没有办法去体会这种标准的啊标准的光线。 所看到的那个红色光，它并不。
它并不是纯的红色光，它还是有其他分量的光，像绿色和蓝色，它可能会有一点点分量的。 那这样的话，照在一个物体上，它会吸收相应的一个光，吸收相应的一个光，然后再返回给一些光线的一个效果，呈现的一个效果，能理解吧？ 所以，在计算机里面，它能呈现的效果是一个完完全全一个标准化的一个效果。 这里面，如果你这里面。
投投射的是一个红色的光线，那其他分量是不是没有这样没有这样的一个分量？ 没有这样的一个分量。 那看到的其他的分量，它就会都被吸收，其他分量的一个颜色就会都被吸收。
## 然后，像这个红色的这个光线，它就会给你反射回来，可以吧？
再给你反射回来。 那这样的话，这样的话，的眼睛里面所看到的光线，也就是这个红色的了。 可以吧？ 那这是环境光，这是环境光。
不管是什么光线，不管是什么光线，只要是这样的一个纯纯色的光，它都是只吸收这样的光，反射这样的光。 那其他的颜色的，其他颜色的部分，它就会给你吸收掉了，就会给你吸收掉了。 OK，然后再给再可以体验一下这个绿色的光，看一下，红绿蓝？ 再体验一下绿色光。
那可以试想一下，如果绿色的光的话，它反射出来的是不是应该是绿色的？ 可以看一下，它是不是都是绿色的一个效果？ 绿色的一个效果，然后还有这个蓝色的？ 如果要是蓝色的话，它会反射的都是蓝色的一个效果？
## 然后有可能有说，那中间这不还有一点点黑色吗？
其实它中间这一部分，它并不是黑色，它也是蓝色，只不过这个蓝色它的色号可能会更深一点，可以吧？ 它的色号可能会更深一点。 能跟上吧？ 那这就是这个环境光，环境光。
那可以发现环境光它的强度比较比较低？ 它的强度比较低，也就是说它是比较暗的？ 它是比较暗的。 你可以发现它的一个亮暗程度是不是比较暗？
那这就是环境光。 以上就是环境光。
## 然后可以看一下环境光还有哪些属性或者方法
它的属性，可以看一下所有的光。 它都是通过一个基类构造出来的，就是这个 light 这个基类。
## 然后这个 light ，这个 light 可以看一下，light，但它是光源的一个基类？
那也就是说，它里面的所有的属性、方法，其他的所有的光线都使用，对，都会继承过来？
## 然后都一个看一下，一个看一下
像这个 light 这个构造函数，它里面需要传递两个参数，一个是 color 值，一个是 in intensity。 这个值？ 那 color 值代表的是这个光的一个颜色，光的一个颜色。
## 然后后面第二个参数代表的是光的一个强度，强度
那也就是说，不管是什么光，都可以传递这两个参数？ 你可以看一下，在这里，在这里它也是有这样的这个构造函数，它传递参数跟的 light 传递参数是一样的？ 一个颜色，一个是强度。 那可以传一下这个强度，看一下。
例如我传一个零点五，看一下它的一个效果是什么样子。 刷新，你发现会暗一点？ 那传个零？ 传零，它是不是就黑了？
都已经看不到了，强度为零了？
## 然后再来一个一，你会发现它会亮了？
比刚才会亮了一点，能跟上吗？ ，这就是这个光的强度。
## 然后再往下，看一下，再往下还有这个 is light，代表的是用来校验这个类是否，或者派生类是否是不是平行光？
那可以打印一下，看一下这个光线它到底是不是平行光。 cons consol log 一下 light，先打印一下这个 light，然后看一下这个 light 里面的这个这个属性，这个属性 is。 Is,，好像没有看到？ 打印一下这个light吧，light点儿is is light，是is light吧？
看一下，哎is light，刷新一下，打印的是true？ 也就是说，环境光它是平行光的一种？ 环境光是平行光的一种。 那可能有说，什么是平行光？
平行光是很多束平行的光线打在的这个物体上的一个光。 这样的一个光，那是不是，在听到这个平行光的时候，就会想到的这个正投影相机？ 正投影相机，正焦相机？ 它是不是就由这样的一个平行光照在的物体上，投影出来的一个效果？
OK，然后再接着往下，还有这些方法，方法有个copy，copy代表复制？ 把这个把这个颜色复制过来？ ，把这个光照啊光光源啊复制一下，那没有别的了。 这个光照是不是比较简单？
## 然后再看一下这个呃环境光里面的一些属性和参数，属性和方法啊
环境光里面的属性，刚才是公共继承那些属性已经说完了？ 环境光里面还有个属性叫这个 custom cast cast shadow，这个参数在对对象构造的时候就被设置成了 undefined，因为环境光不能投影。 ，可以看一下这个。 这个属性，这个属性其实，并不能在这里来使用，并不能在环境光这里来使用，因为环境光它是没有投影的，没有这个阴影的。
为什么说它没有阴影？ 是不是就是因为环境光你不知道它的一个方向？ 你不是虽然它是一个方向光，但是，不是虽然它是一个平行光，但是它你是不知道方向的一个平行光？ 你是不知道方向的一个平行光，这是环境光？
那所以，你都没你都不知道光的一个方方向，那我的。 阴影方向我是不是就不能确定？ 所以，它不能投射阴影，所以它不能投射阴影。
## 然后再接着第二个属性是 is inban in ambient light，它代表的是，校验这个类是否是呃是不是环境光，是不是环境光？
那肯定是，这是构造出来的这个 ambient ambient 啊 ambient light，它就是一个环境光？ 所以这个肯定是，那。 ，我感觉这两个属性好像没有任何的一个意义？ ，没有任何的意义。
再接着往下。 ，方法没有自己的特殊的一个方法？ 它是继承 light 方法的 light 这个基类的一些方法。 那刚才基类的方法都已经说过了？
那以上呢就是一个环境光的一个内容。 以上就是环境光的一个内容。 那回去自己试一下，可以吧？ 回自己试一下。
OK，那本堂课就到这儿。 下一堂课来讲一下这个方向光，或者是我看一下，下一个是什么光？ 来，在这里，是一个平行光，不是方向光，平行光，好吧？ 那下一堂课再见，拜拜。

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

## 相关资料

- [three.s.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_three.s~4d4d3c62.pptx)
- [threejs-demo1.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-demo1~88378937.pptx)
- [threejs-geometry.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-geometry~4d0867ab.pptx)
- [threejs-light.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-light~1c34eaec.pptx)
- [threejs-metrial.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-metrial~148eb003.pptx)
- [threejs-texture.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-texture~c0370b25.pptx)

---

⬅️ 上一篇：[5-threejs之材质](6-5-threejs%E4%B9%8B%E6%9D%90%E8%B4%A8.md) ｜ 下一篇：[2-threejs光源之平行光](7-2-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E5%B9%B3%E8%A1%8C%E5%85%89.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
