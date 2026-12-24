# threejs简介
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 14 分钟 ｜ **篇目**：1448 / 2037

**导语**：Three.js 开篇——**基于 WebGL 的编程框架**（类比 jQuery 之于 JS）：为什么先学 WebGL 再学它、四大基本对象、文档阅读法。

## 本篇路线

- Three.js 与 WebGL 的关系
- 为什么先学 WebGL
- 四大基本对象
- 官方文档怎么读
- 课程方式：例子先行

## 正文

### 一、Three.js 与 WebGL 的关系

> **Three.js 是基于 WebGL 的编程框架**——关系相当于 jQuery 之于 JS。

它把 WebGL 的复杂操作（比如写 GLSL 着色器语言）**封装成函数/方法**——Three.js 里**只有 JavaScript 一种语言**，调方法就能实现 WebGL 的效果。它是 WebGL 的"简化版"。

### 二、为什么先学 WebGL

双向裨益：**懂 WebGL 基础 → 上手 Three.js 非常容易**（能看懂文档和原理）；**用熟 Three.js → 也有助于回头学 WebGL 的进阶难点**。所以本课程路径：先入门 WebGL → 再用 Three.js 落地。

### 三、四大基本对象

把 3D 页面比作**拍电影**，每个程序必备：

| 对象 | 类比 | 说明 |
|---|---|---|
| **Scene 场景** | 场景 | 承载所有要呈现的东西 |
| **Camera 相机** | 摄影机 | 拍摄视角（离物体多远等） |
| **Renderer 渲染器** | 胶卷/银幕 | 最终呈现到电脑屏幕 |
| **Geometry 几何图形** | 人物/道具 | 要拍的对象（球体等） |

这四个对象是每个 Three.js 程序的必备起点。

### 四、官方文档怎么读

- 看**英文正版** threejs.org（有官方示例可玩：水面、VR 场景、3D 地球等——能实现 WebGL 大部分功能；极少数封装不了的功能用 WebGL 自己补，类比 jQuery 插件）；
- 文档右上角 **zh 切换中文**；网上还有个人整理的中文文档（作者也在学习中，参考即可；他提到的 OpenGL 是基于 C 的图形化语言，不在前端使用）；
- 入门顺序：**先读"创建一个场景"这篇文章 → 了解模块引入方式 → 把"起步（Getting Started）"部分通读一遍**——看不懂的（如导出功能列表）先略过。

### 五、课程方式：例子先行

以 3D 地球为例拆需求：场景 + 相机（设好距离）+ 渲染器 + **球体（Geometry）**，球体身上的图案 = **纹理贴图（Texture）**，要光滑还要加**材质（Material）**——每个概念都去文档对应章节查。

后续课程方式：**先基于例子实现 → 再回头深入例子中用到的每个 API**。下一课正式从起步步骤开始写代码。

## 本篇要点

- Three.js = **WebGL 的封装框架**（jQuery:JS 之比），全程只写 JS
- 先学 WebGL 是**双向铺垫**
- 四必备：**Scene / Camera / Renderer / Geometry**
- 文档：**英文正版 + zh 中文切换**；先读"创建场景"+"起步"
- 概念链：几何体 → **纹理贴图** → **材质**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

Hello，欢迎来到课堂，我是。 从本堂课开始，来学习一下 Three 点 JS。 那可能这个时候你会有一个疑问，就是为什么突然间就转来学 Three 点 JS 了，而不是去深入的去了解深入的去了解 Web GL？ 那不要着急，接下来会简单的来介绍一下 Three 点 JS。
在我介绍完 Three 点 JS 的时候，会为大 解答一下这个疑问，可以吧？ 那 Three 点 JS 我先来说一下 Three 点 JS 它是一个什么？ 什么东西？ 那 Three 点 JS ，它是一个基于 Web GL 的一个编程框架。
那 Three 点 JS 它与的 Web GL 的关系，就相当于的 jQuery 啊与的 Java Script 的关系，也就是说 Three 点 JS。 它是把 Web GL 的一些复杂的操作，给你进行了封装，封装成了一一些函数、一些方法。 只需要去调用它的一些简单的方法，它封装好的这些方法就可以了。 就不需要再去进行一些复杂的操作了。
那还记得这个 Web GL 当中，有一个着色器的一个一个点？ 那还需要去写。 着色器语言什么的？ 那在 Three 点 JS 里面，只有一种语言，就是 JavaScript 的语言，因为它把所有的东西都在的 Three 点 JS 这个库里面，给你封装好了。
只需要去调用相应的一些方法，一些一些函数，就可以完完全全就能实现之前用 Web GL 来实现的东西了。 可以吧？ 那也就是说，three点js是的Web GL的一个简化版了？ 我可以这样理解？
那好，那我现在来说一下，解答一下一个那个疑问，就是为什么我会突然间就让就来灌输这么一个东西？ 就是three点js这个东西？ 就是说，也就是说，这个如果你要是了解了Web GL的一些基础的话。 再去入手的three点js，那你就会非常的容易了，你就会很容易的去入手了。
有一些东西你也能听懂，你也能听懂，你也可以看懂。 有一些文档你也可以看懂。 那而如果你要是把three点js用明白了，你如果把three点js用明白了之后，也会有助于你去学习web gl后面偏后面的一些比较难一点的知识了。 所以我现在来渗透这样的一个 Three.js 的知识，就是为了，让，为了让，先入门的这个 Web GL，可以吧？
把的入门的一些点先讲完，讲完之后，再去提升，再去讲提升的一些内容，可以吧？ 那好，那接下来就进入到 Three.js 的一个学习。 那 Three.js 这个。 ，这个库，它有三个重要的一个基本对象，就是每每写一个页面都必须要有的这几个对象。
那第一个是什么？ 第一个是场景，three点js它把的一个三D的一个页面，就是不能说页面，就是把的一个程序，把要实现的一个功能，它会。 ，放在一个场景里面，进行来实现。 那什么意思？
Three点JS它也就把的一个页面比做成什么？ 你可以给它比做成一个拍摄电影的一个过程，拍摄电影的过程。 那可想而知，拍摄电影的话，都需要哪些必备的一个条件？ 第一，第一个条件是你要拍摄电影的那个场景，你必须要有。
这是第一个条件。 第二个条件，是要拍拍摄电影的那个设备？ 那个设备是不是就是摄影机？ ，那这是第二个条件。
那第三个条件，就是的渲染器。 这个渲染器是什么？ 拍摄完电影，最后是不是需要呈现给观众？ 那这个渲染器就相当于呈现出来的那个效果，也就相当于的胶卷儿，能理解吧？
就相当于的胶卷。 那对于网页来说，对于网页来说。 那这个胶卷也就相当于的电脑屏幕了？ 那然后场景，相机，这是自己要去写的？
那相机就是要拍摄的一个设备？ 那这三点是必须要有的，这三个基本对象是必须要有的。 那再来想一下，在拍摄一个电影的时候，除了这三点之外，还需要有什么？ 还需要一个必必备的一个条件？
还需要有一个人物？ 你要拍或者是一个事物。 ，你可以是人，你可以是一个物品？ 你要有这样一个东西，你才能拍出来？
所以，除了这三点之外，它应该还有一点，就是第四点。
## 第四点叫什么？
叫这个几何图形。 几何图形，它叫geometry，G-E-O-M-E-R。 ，T M E TR Y，对，Geometry，这是一个几何图形。 那这三这四点是都是，这四点是一个程序中必须要有的。
只有有了这四点，这四个对象，才能画出，才能画出想要的一个三D空间的一个图形？ 那，可以先来看一下Three点JS的一个文档。 可以在百度里面去搜一下 three.js，我可以搜一下，然后你可以找到很多个 three.js 的一个一个文章？ 你可以看到很多这样的 three.js 文章。
那最好去看这个英文版的，可以看一下这个 three.js ，它是 three.js 的正版的，正版的一个文档，官方的一个文档。
## 然后你可以看一下它这块有一些呃最终的一些效果一些示例，可以简单先来看一下它能实现哪些功能？
其实它能实现的功能，的Web GL都可以实现，也就是说Three点JS它可以实现所有的Web GL能实现的一个功能啊，不能说所有的Web GL的一个功能，也就是啊Three点JS啊它可以实现大部分的啊大部分的Web GL能实现的一个功能。 我为什么这块又修改了一下？ 说大部分，就是因为这 Three 点 JS 它是基于 Web GL 封装的？ 那，它可能封装的并不是全部的一个功能，它只是涉及到了大多数的一些功能。
那如果你要是有一些极少的一些功能，你要是发现这个 Three 点 JS 实现不了的话，就可以用 Web GL 来自己来实现一下，自己可以封装一个。 还记得之前学 jQuery 的时候，是不是也是一样的？ 有一些功能 jQuery 并没有一个方法可以直接的去给拿供使用？ ，有一些方法像什么，像之前封装的一些插件？
那些插件是不是我就希望调用一个方法，让它啊让让的这个元素啊元素让它产生一些指定的效果，像翻页的一个插件？ 像翻页的一个插件，就希望一个对一个J Query对象，它调用一个方法，它又可以创建出那样的一个翻页的一个组件？ 但是J Query里面是不是没有现成的？ 没有现成怎么办？
是不是就可以用自就可以用J Query基础的来进行一个封装？ 那也是可以用原生JS进行封装的吧？ ，之前是不是在做J Query在学习J Query的时候，都说过，J Query它的底层是原生JS，也就是说J Query所有能做到的事情，原生JS里面都可以来实现。 那，类比到 Three.js 身上的话，也就是说， Three.js 能办到的是， Web GL 都可以实现，只不过会比 Three.js 更麻烦一点，可以吧？
## 然后就简单来看一下它的这些呃功能啊
你可以看一下这个功能，这个功能就是下面有一潭水，看到了吗？
## 然后可以哎，可以看一下这个场景，它是一个三D的一个场景？
是不是特别逼真，感觉？ 就很逼真，然后这块还可以进行一个翻页？ ，感觉很好看，一下子就上升了一个档次？
## 然后再看一个，还有一个场景，看一下这个场景
这些都是VR的？ 这些都是VR的，也就是说你可以看，它这个起名它就说这是一个VR的一个一个项目？ 一个demo。 也就是说， Three 加 S 它可以也可以来做一些 VR 的一些事情？
你可以看它这个项目就是基于 Web GL 和 Web VR 的？
## 然后再接着往下来看一个，再简单来看一个，看一下这个吧
这是一个地图，我这网有点慢，略微稍微等一下。 下载不出来，那下载不出来的话，自己回去玩一下吧，可以吧？ 自己回去看一下吧。 ，就是这个地址，你就是百度里面就有这个，这个英文的，一定要点击英文的。
可能有一些会直接去点击，看到这是有个中文网，就直接点击进去了？ 但是这个中文网，这个中文网是，是一个是一个什么呢？ 一个开发人员他自己整理的，这是一个。 这是他自己整理的一个文档，学习Three点JS的一个文档。
那如果你要是想看的话，你也可以看一下，可以吧？ 可能有的地方你看不懂，可能有的地方你看不懂，因为他是，因为开发这个人，开发这个文档的人，他是自，可以看一下这块儿，他有一个简单的一个自我介绍，自我介绍。 他也是在学的，他也是对于这个底层的一些。 点，像这个计算机图形学，Open GL可能你现在都不知道是啥？
可能你都不知道是啥。 它这个Open GL它是基于C呃C语言，它是一个类似于C语言、C加加语言的一个后后一个图形化的一个语言，不能说后端的语言，它是一个图形化的语言，但是它不是在前端来使用的。 ，这个去自己去看一下吧，可以吧？ 如果你感兴趣的话，可以去看一下它的文档。
也是有助于学习的，也是有助于学习的。 OK，然后再进，再回过头来看一下three点js它的一个文档。 它的文档可能有些看着英文眼晕？ ，没关系，因为这个文档它给你开发了一个，它给你翻译了一下。
你可以点击，如果你想看中文的话，你就可以点击这个，上面这个zh，代表是中文，明白吧？ 它代表中文。
## 然后这个就是一个中文的文档了？
你就可以简单的看一下这个中文文档。 这个中文文档，先教怎么看，然后再接接着，来使用 Three.js 来使用这个 Three.js 来开发的页面，可以吧？ OK，告诉怎么看？ 这个文档你首先，先看第一个，创建一个场景，就是这个比较简单的啊，就是这些东西都怎么来用？
你就简单的先。 先来看一下这一篇文章，这篇文章就是告诉你啊如何进行一个创建这样的一个场景的。
## 然后，再接下来，如果你要是想把Three点JS引入到你的项目当中的话，因为的一些项目，大多数项目是不是都是有这个开发工具的？
打包工具什么的，都是通过模块引入的一个方式？ 那如果你想用模块引入的话，你就可以再看一下通过模块引。 模块来引入的这个方法，怎么来引入？ 了解一下？
## 然后再接下来呢，再接下来，建议把起步的这一部分，起步的这个手册里面起步的这一部分，先自己简单的看一下，可能有一些文字啊你看不懂，例如什么，我给你找一下，例如什么？
等一下，我给你找一下，肯定会有一些文字你看不懂，那看不懂不要紧，就像下面这块，你看。 这里推荐的工作流程，这些可能这些中文你能看懂？ 但是下面这块，这面这些功能，这些导出的一些功能，你看不懂了不要紧，先略过，可以吧？ 先略过，你就先看你能看懂的地方，可以吧？
你把起步的这个步骤，简单的捋一遍，自己知道我要实现一个页面，实现一个三D的一个模型，我应该怎么来做了？ 初始化的这个页面应该怎么来实现了？ 就可以了这一部分，可以吧？
## 然后后边的东西，后边的这些接口怎么来看？
怎么来看？ 先告诉怎么来看。 你先去看一下它的这些例子。 你先去看一下它的这些例子。
我这块加载出来了？ 你可以看一下它这些例子，然后你再自己思考一下，你再实现这个例子的话，怎么来实现？ 可以吧？ 我在实现，你再想一下，我在实现这个效果的话，我怎么来实现？
你就要去自己去思考了，可以吧？
## 然后需要哪些东西？
需要什么？ 像这个，你看， Three DGS 里面创建一个场景，刚才是不是说有三要素？ 一个是场景，还有一个摄像机，还有一个是渲染器？
## 然后我还加了一个加了一个几何图形？
那就拿这个。 页面来看一下，要创建什么？
## 首先创建场景，这个场景是不是就这个页面？
这个页面，然后再其次，是不是还需要创建一个相机？ 相机的位置需要给它创建一下，它是离的离这个地球多远？ 我是不是需要给它设置一下？
## 然后还有个渲染器，渲染器是最后要渲染到页面上去的东西？
那渲染器里面还需要知道什么？ 除了渲染器之外，是不是还需要几何图形？ 那我的几何图形是不是就是这样的一个地图？ 这个，地球，地球，不是地图，这是一个地球？
那也就是一个球体？ 还需要一个球体。 那这个球体身上你可以看到很多的纹理？ ，在WebGL里面是不是管这些东西都叫纹理？
这样的一个图案就叫纹理。 那这个纹理是不是也需要知道？ 那你就需要添加纹理了？ 那如何添加纹理？
就去three.js这个文档里面去找，可以吧？ 你就可以在这里面找了。 你可以看一下 texture，这里是不是有一个纹理？ 给你找一下。
你看一下，它这里面不叫，这里，这里有个纹理贴图？ 你就可以看一下这个纹理贴图。 那纹理在 Shader JS 里面，这个纹理贴图其实，就是用来贴图的。 那如果你要是想给它添加这种皮肤这种材这种皮肤，你可以看到刚才看到的这个地图，它还有一点点，还不是很圆润？
还有一点点，这块河流地方比较圆，比较滑。 这个怎么说？ ，可以说圆润吗？ 都已已经有点词穷了。
可以说圆润吗？ 就比反正比较光滑？ 比较光滑。 而这边，你发现它又不是很光滑？
那就可以给它加一个材质，可以加一个材质。 那这个材质是什么？ 就是这个，material吧。 是叫 material 吗？
可以查一下，看一下材质，在下面几何体这里材质，material ，那就可以再去找它，然后每一个材质你都去看一下。 那这个，这个过程也是要讲 three 点 js 的这个流程，也就是说在后面再讲 three 点 js 的时候，我会，先基于一个例子，基于一个例子来讲。
## 然后在讲完这个例子之后，简单去啊实现完这个例子的时候之后，再去根据这个例子里面所用到的一些呃这个方法，所用到一些方法一些API，那再过回过头来，深入的去来看每一个API具体的一个内容，可以吧？
那这也就是这个Three点JS这一部分我。 课前的一个介绍，课前的一个介绍。 那从下一堂课开始，真正的啊进入到的开发的一个过程，开发的一个过程。 那下一堂课，我会先来啊使用一下Swift加加S，也就是先来过一下这个起步的一个步骤，可以吧？
OK，那下一堂课再见。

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

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson8.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>纹理</title>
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
        document.body.appendChild(renderer.domElement);
        // 创建几何体
        var geometry = new THREE.BoxGeometry( 1, 1, 1 );

        // 加载纹理
        var texture = new THREE.TextureLoader().load('./texture/1.jpg', function (res) {
            console.log('success', res);
        }, function() {
            console.log('progress');
        }, function (err) {
            console.log('err', err);
        });

        // 材质
        var material = new THREE.MeshBasicMaterial( {
            map: texture,
        } );
        // wampserver
        
        var cube = new THREE.Mesh( geometry, material );
        scene.add(cube);
        camera.position.z = 10;
     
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

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson8-2.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>纹理</title>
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
        document.body.appendChild(renderer.domElement);
        // 创建几何体
        var geometry = new THREE.BoxGeometry( 10, 10, 10 );

        // 加载纹理
        var texture = new THREE.TextureLoader().load('./texture/UV_Grid_Sm.jpg', function (res) {
            console.log('success', res);
        }, function() {
            console.log('progress');
        }, function (err) {
            console.log('err', err);
        });
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        // 材质
        var material = new THREE.MeshBasicMaterial( {
            map: texture,
        } );
        // wampserver
        
        var cube = new THREE.Mesh( geometry, material );
        scene.add(cube);
        camera.position.z = 50;
     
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

⬅️ 上一篇：[5-webgl之复合变换（二）](../17%20webgl/9-5-webgl%E4%B9%8B%E5%A4%8D%E5%90%88%E5%8F%98%E6%8D%A2%EF%BC%88%E4%BA%8C%EF%BC%89.md) ｜ 下一篇：[threejs第一个程序](2-threejs%E7%AC%AC%E4%B8%80%E4%B8%AA%E7%A8%8B%E5%BA%8F.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
