# 3-threejs之纹理参数
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 12 分钟 ｜ **篇目**：1469 / 2037

**导语**：Three.js 纹理参数——WebGL 四参数的 Three.js 版：**wrapS / wrapT（包裹）+ magFilter / minFilter（采样）**，再配 repeat 重复。

## 本篇路线

- 问题：纹理与几何体像素不匹配
- wrapS / wrapT 包裹方式
- 纹素与两个 Filter
- repeat 重复
- 对应关系总表

## 正文

### 一、问题

纹理图片的像素（**纹素**）与几何体光栅化后的像素**数量对不上**——放多大？放一半？边缘怎么办？——由四个参数决定（对应 WebGL 的 TEXTURE_WRAP_S/T、MAG/MIN_FILTER）。

### 二、wrapS / wrapT（包裹）

- **wrapS**：水平方向如何包裹；**wrapT**：竖直方向；
- 默认值 **ClampToEdgeWrapping**——纹理边缘被拉伸到几何体外部边缘（贴满）。

### 三、两个 Filter（采样方式）

| 参数 | 场景 | 默认值 |
|---|---|---|
| **magFilter** | 一个纹素**大于**一个像素（纹理被放大） | **LinearFilter**——取最接近的 4 个纹素**线性插值** |
| **minFilter** | 一个纹素**小于**一个像素（纹理被缩小） | LinearMipmapLinearFilter——**mipmap 映射**多级计算 |

mipmap = 景深方向的纹理金字塔，一系列计算得颜色值——了解即可。

### 四、repeat 重复

```javascript
texture.wrapS = texture.wrapT = THREE.RepeatWrapping;   // 重复必须配这个包裹方式！
texture.repeat.set(2, 2);                               // 二维向量：水平、竖直各重复 2 次
```

原理：纹理先**缩小到 1/repeat**，再复制平铺成新纹理，再交给四个参数采样。

### 五、对应关系

| Three.js | WebGL |
|---|---|
| texture.wrapS | gl.TEXTURE_WRAP_S |
| texture.wrapT | gl.TEXTURE_WRAP_T |
| texture.magFilter | gl.TEXTURE_MAG_FILTER |
| texture.minFilter | gl.TEXTURE_MIN_FILTER |

## 本篇要点

- 四参数解决「**纹素 ≠ 几何体像素**」的放置问题
- **wrapS/T**：水平/竖直包裹（默认边缘拉伸）
- **magFilter 放大采样（4 纹素线性插值）/ minFilter 缩小采样（mipmap）**
- repeat 是二维向量；**重复必须配 RepeatWrapping**
- 与 WebGL 纹理参数一一对应

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来学习一下这个纹理当中的四个纹理参数，就是这四个参数：wrap、wrap s、wrap t，还有 mag，filter，还有 min filter。 其实它们对应着 Web GL 当中的四个这个纹理参数。 可以看一下，像这个 wrap s、wrap t 对应着 Web GL 当中的一个纹理参数，就是 GL 点 texture，wrap s，然后 gx，然后那个 wrap t 代表的是这个。 ，WebGL里面的GL点tex呃texture wrap t，然后像那个mag filter还有min filter对应的就是其实就是上面这两个啊这两个纹理参数。
那在讲WebGL的时候，讲那个纹理的时候，是不是也讲过这四个参数？ 那现在再回过头来再说一下，这四个参数，这四个参数究竟怎么回事儿？ ，那例如我一个图片，此处画个图。 画图，例如我现在有一个图片，我找一个图片吧，随便找一个图片。
我应该当前这个目录下面啊有一个图片，我就直接拿这个图片吧，可以吧？ 直接把这个图片拖进来，OK我现在有这么一个图片，这就是的一个纹理，可以吧？ 我就想把这个纹理图片啊放置在我的一个几何体里面去，例如我的几何体是这样的。 可以吧？
放在我的几何体里面去。 我这几何体大一点吧。
## 然后我的几何体，几何体它是不是应该有一个网格结构？
它的网格结构，它的一个像素大小应该是，根据这个页面的一个大小，再加上设置的一个像素点，然后再加上的视这个相机的一个位置来定义的？ 那可以绘制一下，随便简单绘制一下。 例如它的一个像素点，像素就这么大。 可以吧？
一行就这么多。 简单绘制几个？ OK，先绘制这些，可以吧？
## 然后的这张纹理的，纹理的像素就是这一个一二三四五这样标出来的这样的一个像素，可以吧？
那可以看到，现在我这个纹理图片，我的纹理图片，我的纹理图片是这么大的？ 它是这么大的，但是它的像素是这样的，这么大的？ 那接下来就想要把这个纹理图片。 放！
就像要把这个纹理图片附着在的这个几何图形上？ 这个附着在几何图形上怎么附着？ 我是不是就需要往里放？ 那我这个纹理图片是这么放置，还是给它扩大这么放置？
看，还是给它扩大这么放置？ ，哪儿去了？ 重新选中一下！ ，还是这么给它？
还是？ ，我怎么扩大？ 怎么点不上？ 还是这么给它扩大放置？
还是我给它？ 还是我给它放置一部分一半？ ，到底是如何放置的一个方式？ 就可以通过这个啊纹理的这几个参数来设置。
那来一个参数一个参数来看。
## 首先第一个 wrap s，代表的是纹理贴图在水平方向上如何包裹
这代表什么意思？ 其实这就是这张贴图，看。 刚才这张推图还是这张推贴图，发现它应该是小于这个内内容区的？ 这个网格结构的？
那水平方向，你看水平方向它就小？ 那水平方向怎么填充？ 这个就是通过这个 wrap s 来设置的，这个 wrap s 来设置的，它有一个默认的值是 clamp to edge wrapping，代表的是纹理边缘将被推到外部边缘的纹素上。 这什么意思？
其实就是把这个。 纹理的最外层，最外层的这一水平，给它扩扩大到这个几何体的外部，就这儿，这样给它放大，可以吧？ 让它这样填充。
## 然后还有一个竖直方向上的竖直方向上的一个包裹是这个 wrap t 啊 wrap t ，它是怎么来放置的？
那竖直方向上也是默认值和刚才水平方向这个值是一样的，那也就是让它的一个边缘和的这个。 ，几何体的一个边缘重叠？ 那也就是这样的一个放大，可以吧？ 那最后看到的这个图片就可以这样附着在的几何体上了，可以吧？
那这是它默认的一个样式。 可以看到设置的这个纹理，我这个纹理图片我换了一张。 这张纹理图片这是我换成了这种有坐标的一个形式，可以吧？ 有坐标的这种形式。
## 然后可以看到它现在是放大了？
每一个面都有一个都有一个纹理贴图？ OK。 那再接着往下，还有两个值？ 这两个值是什么？
这两个值，第一个 mag filter，他说他的描述是：当一个纹素覆盖大于一个像素时，贴图如何采样？ ，它将获取，默认值是这个 linear filter，它将获取最接近的四个纹四最接近的纹素？ 它将获取四个最接近的纹素，并在它们之间进行一个线性插值。 这个什么意思？
先来说一下纹素。 ，纹素是什么？ 之前是不是在讲 Web GL 的时候也说过，纹素其实就是根据你这个纹理的一个图像啊为你。 当前这个光山化，为之前光山化的每个图元涂上颜色，其实就是说给这个图，给这个图像涂上一些颜色？
## 然后这个图像，纹理图像组成纹理图像的像素又叫纹素，也就是这个，就这一个像素就是一个纹素？
那这一个像素就是一个纹素。 那发现这一个像素是不是占用这个这一个像素比几何体里面的啊一个像素要大？ ，比几何体里面的一个像素要大，那它怎么办？ 那它是不是就应该是每它要这个几何体里面的每个像素它的取的这个颜色值怎么来算？
就需要通过啊下面这个下面这个，啊下面这个值，main filter这个值来设置。 这个main filter代表的是当一个纹素覆盖小于一个像素时，那它什么意思？ 其实就是说我这个一个纹素覆盖。 ，我这一个纹素覆盖在这个身上？
它要是小于一个像素的时候，小于一个像，也就是说放在这块儿，然后你发现这一个像素，一个像素是不是小于这个纹素了？ 那就是这个，然后它会取什么值？ 可以看一下。 当一个纹素小于一个像素时，它是如何取样的？
它会根据一些计算，它会根据一些计算。 你看，通过这个 map。 map mapping以及三次线性滤镜，进行一些计算，其实就是数学上的一些计算。 可以查一下这个map mapping，map mapping其实它是看一下它是什么意思。
来找找一下map映射，其实它叫map映射。
## 然后这个map映射的一个核心其实是这个景深方向位置的一个变化啊
这个简单了解一下，你可能就是这么看你也看不懂？ 其实你只需要知道它是通过一些一系列的一个计算啊算出来的。 可以吧？ 算出来的这样的一个啊颜色值，这样的一个颜颜色值，那这就是通过这个像素每一个像素点，这样的话就可以获取到这个每个像素这个几何体身上每个像素的啊颜色值了，可以吧？
## 然后再放进去就可以了，能理解吧？
那这就是这几个参数。
## 然后像刚才看到的
像刚才看到，还看到一个属性？ 叫 mag filter。 他说，当一个纹素覆盖大于一个像素时，这个这句话理解起来可能有点难。 这个一个纹素覆盖大于一个像素到底什么意思？
其实说的就是这个，当你在这里，在这里，如果这个几何体身上的这个像素，每一个像素点大于了这个，大于了这个文纹理的像素。 纹理扩大之后，这个像素，或者扩大或者缩小之后的这个像素的话，它怎么取这个颜色值？ 每个像素的颜色值，它会取四个，它默认的那个值是会取取到当前这个啊像素，它最接近于这个像素，最接近于这个像素点的四个值，四个像四个纹理像素的值，然后取一下平均值，或者是计算一下它们的一些线性平均值？ 线性值，它还是通过一些计算来算取的。
可以吧？ ，它还是通过一些计算算取的。 那这就是这四个属性，这四个属性。 那可以设置一下，您可以看一下。
那这四个属性其实，现在设置可能没有太大的一个变化。 为什么没有太大变化？ 就是因为最终要显示的，是不是都是这样的一个展示的一个形式？ 展现的一个形式，就是扩把整个一张图片都放在这儿？
那怎么样能让可以看到一个不同？ ，可以。 再加上一个属性，就是这个 repeat 这个属性。 这里面是不是有个 repeat？
这个 repeat 属性代表是在 u 和 v 方向重复多少次？ 也就是说，需要让这个纹理进行一个重复？ 那需要纹理重复的话，纹理需要让它进行一个先缩小？ 来设设置一下。
那这个纹理最开始还是最开始是这么大？ 需要给它重复。 如果要是重复两次的话，如果要是水平、竖直方向重复两次的话，我首先是不是应该让它缩小？ 先让它缩小，缩小到四分之一的位置？
## 然后再让它进行一个呃复制，然后再过来？
二分之一的一个位置，此处再重新弄一下。 没到二分之一，这回来看一下，这个位置可以吧？ ，这个位置，然后，没过来，Ctrl V一下，再，这回是不是可以？ 就是两个这样的一个大小，两个这样的一个大小，它会给你进行一个重复的一个放置。
可以吧？
## 然后这样的话，它会把这个纹理进行重复之后，再组成一个新的纹理，然后这样再放置到的几何体里面去，然后再通过刚才说的那四个参数，那四个参数进行一些计算，每一个像素点应该是多少，可以吧？
那可以给它设置一个 repeating， re repeat，然后让它让它给它设置为这个 repeat， repeat，这个 texture 点 repeat ， texture 点 repeat。 eat，我让它等于一个二维的，它是一个二维向量，vector，vector，二维向量。
## 然后你可以传递两个值？
分别代表水平和竖直方向的一个重复数？ 那我都写二吧，都各重复各重复两次，可以吧？ 各重复两次。
## 然后上面这个值我用默认的一个值
## 然后可以看一下它的一个效果，在这里
Vector二没，it's not defined. Three点，它是three点是three身上的。 ，发现是不是有点区别？ 什么区别？ 是不是它就是只展示一张纹理图片？
只展示一张纹理图片，然后其他的？ 这是不是被边缘这一块？ 看一下纹理边缘的像素点，应该和这个纹理边缘的一个像素点和这个几何体的边缘的啊相像素的一个颜色应该是一样的？ 就是这个值，这个参数就是 ramp s 和 ramp t，它俩设置的，代表的是纹理边缘将被推到外部边缘的一个元素纹素？
其实说的就是把最后最外层这一个，现在没有给它设置 repeat，对不啦？ 我没有给这个 ramp p 要设置 ramp s 和 ramp t 设置成 repeat，那这样的话，它代表的是这个位置这个位置它的一个颜色和它的颜色应该是一样的。 所以，它这块就会有一个拉伸的一个效果，就有个拉伸的一个效果。 那这一部分刚才已经给它定下来了？
因为要看到的这个这个纹理图片只是单张的？ 没有让它进行一个重复。 这里纹理图像我只是让它重复了两次，只是让纹理图像重复两次，但是它并不会直接把这个纹理图像给你附着上去。 也就是说，它只只不过把这个纹理图像给你放在了一个四这。
它的一个区域，它的区域纹理图像的一个区域给你放大了，放大到了二乘二的一个样式，能理解吧？ 就是这个图像的二乘二的一个样式，就这么大，可以吧？ 就这么大。
## 然后它给你放在这里，放在这里，然后嗯，这个位置就进行一些拉伸了，可以吧？
那如果想要进行重复怎么办？ 就需要给它设置成这个 repeat repeat repeat wrapping 这个值，我把那个打开就可以了。
## 然后这回下面分析
刷新，你发现它每个面是不是都有四个纹理图片？ 那这就是纹理图片的一个，这个重复显示的一个效果，可以吧？ 这就是纹理图片重复显示的一个效果。 OK，那现在这四个值，我不知道能不能理解？
可能这四个值理解起来比较困难，这四个值理解起来比较困难。 你只需要知道，如果你要是实在是理解不了怎么办？ 你只需要知道这四个。 ，参数这四个参数可以让你的纹理啊放置在你的几何体里面，可以定义你的纹理放置的一个样式，一个样式是重重复展示你这个纹理，还是不重复展示纹理，还是给它拉伸，还是给它缩这个缩放？
它只是想要想让你这张纹理图片啊填充到你的这个啊填充到你的这个几何体当中去，可以吧？ 那这是这个，这是这几个参数，这是这几个参数。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson6-2.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>第一个three.js程序</title>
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
        renderer.setClearColor(0xffffff);
        document.body.appendChild(renderer.domElement);
        // 创建几何体
        var geometry = new THREE.BoxGeometry( 1, 1, 1 );
        // 材质
        var material = new THREE.MeshToonMaterial( {
                color: 0x00ff00,
                combine: THREE.AddOperation,
                // wireframe: true,
                wireframeLinecap: 'square',
                envMap: new THREE.TextureLoader().load('texture/planets/earth_atmos_2048.jpg'),
                // map: new THREE.TextureLoader().load('texture/UV_Grid_Sm.jpg')
        } );
        var cube = new THREE.Mesh( geometry, material );
        // scene.add(cube);
        camera.position.z = 10;
        var spriteMap = new THREE.TextureLoader().load( 'texture/UV_Grid_Sm.jpg' );

        var spriteMaterial = new THREE.SpriteMaterial( { map: spriteMap, color: 0xffffff } );

        var sprite = new THREE.Sprite( spriteMaterial );
        sprite.scale.set(1, 1, 1)

        scene.add( sprite );
        function animate() {
            console.log(cube);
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

## 相关资料

- [three.s.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_three.s~4d4d3c62.pptx)
- [threejs-demo1.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-demo1~88378937.pptx)
- [threejs-geometry.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-geometry~4d0867ab.pptx)
- [threejs-light.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-light~1c34eaec.pptx)
- [threejs-metrial.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-metrial~148eb003.pptx)
- [threejs-texture.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-texture~c0370b25.pptx)

---

⬅️ 上一篇：[2-threejs之纹理（二）](8-2-threejs%E4%B9%8B%E7%BA%B9%E7%90%86%EF%BC%88%E4%BA%8C%EF%BC%89.md) ｜ 下一篇：[4-threejs之纹理旋转和偏移](8-4-threejs%E4%B9%8B%E7%BA%B9%E7%90%86%E6%97%8B%E8%BD%AC%E5%92%8C%E5%81%8F%E7%A7%BB.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
