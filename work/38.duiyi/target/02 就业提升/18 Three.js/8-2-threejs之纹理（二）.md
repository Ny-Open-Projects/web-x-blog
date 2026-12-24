# 2-threejs之纹理（二）
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 9 分钟 ｜ **篇目**：1468 / 2037

**导语**：Three.js 纹理第二课——**TextureLoader 加载纹理**。四个参数、两个坑：必须 HTTP 服务器打开、onProgress 已废弃；顺带讲清「2 的幂次方」历史问题。

## 本篇路线

- 纹理是材质的属性
- TextureLoader 四参数
- 必须服务器打开
- onProgress 已废弃
- 2 的幂次方问题

## 正文

### 一、纹理挂在材质上

```javascript
const texture = new THREE.TextureLoader().load("./textures/1.jpg");
const material = new THREE.MeshBasicMaterial({ map: texture });  // map 属性
```

纹理是**材质的一个属性**（map）；不设 color 时立方体直接显示图片本体。

### 二、load 四参数

```javascript
new THREE.TextureLoader().load(
  url,                                  // 1 资源地址
  (res) => console.log("success", res), // 2 加载完成回调
  () => console.log("progress"),        // 3 加载进行中回调
  (err) => console.log("err", err)      // 4 加载出错回调
);
```

实测执行顺序：success 执行；**onProgress 不执行——当前版本暂不支持**（r284 之后的版本把加载过程回调删掉了）。

### 三、必须服务器打开

file:// 协议直接报错「**交叉域**」——加载纹理图片必须走 **HTTP 源**。两种解法：

1. 文件放进 web server（wampserver）的 **www 目录**，localhost 打开；
2. VS Code 装 **Live Server** 插件 → 右键 **Open with Live Server**。

### 四、2 的幂次方问题

WebGL 遗留问题（2013 年前的老设备）：纹理图片大小必须是 **2 的幂次方**，否则不能渲染。新版本已解决：非 2^n 图片会被**自动重置成最接近的 2 的幂次方**（实测 800×600 → **512×512**）再渲染。

其实现依赖 wrapS / wrapT / magFilter / minFilter 四个属性（WebGL 纹理章讲过，后续再展开）。

## 本篇要点

- 纹理 = 材质的 **map 属性**；不设 color 显图片本体
- **TextureLoader().load(url, onLoad, onProgress, onError)**
- **onProgress 已废弃**（r284 后移除）
- 纹理加载**必须 HTTP**（Live Server / www 目录），file:// 交叉域报错
- 2 的幂次方老问题已自动缩放解决（800×600→512×512）

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来使用一下纹理。
## 然后先来写一个简单的一个小 demo，可以吧？
那我就先把这个第一堂课这个代码拿过来了，可以吧？ 第一堂课的代码，这样，第一堂课的这个立方体的一个代码，立方体旋转的一个代码，然后在这块改一下，这应该是纹理。 OK，然后可以看一下，这里面我要写纹理的话，我首先需要先创建这样的一个纹理？ 那创建这个纹理怎么来创建？
就需要，就需要在创建纹理，就需要调用这个 texture loader？ ，加载纹理，不应该说创建纹理，应该是加载纹理。 就 var 一个 texture 等于 new 一个 three 点 texture e x t u r e loader ，点 load 这个方法。 Texture Loader这个load方法，然后可以看一下Texture Loader呃这个加载纹理的这个构造函数。
可以看一下Texture Loader这个构造函数，它是怎么来用的？ 可以看一下，首先需要初始化一个加载器？ 就是这个Texture Loader这个加载器，然后通过点儿load的方式去加载一个资源，加载一个资源。
## 然后它的第一个参数，这个点 load，这个 load 函数的第一个参数其实是加载资源的一个地址，第二个参数是 unload 的一个函数，就是在加载完成之后回调的一个函数啊
## 然后再有第三个参数，其实是这个 on pro on on progress，代表加载进行中的一个回调函数
但是他说现在目前已经不支持了，目前暂不支持？ 现在不支持这个这个数这个函数。 那一会儿下面分析，现在还支不支持了？
## 然后还有第第这是第几个了？
一、二、三、四，第四个参数是错误的一个回答函数，就是说，如果你在加载这个纹理图片的时候，加载这个文件的时候，它出现问题了，它会给你执行这样的一个函数，可以吧？ 那拿过来用一下。 来，先写一个地址，可以吧？ 来写一个地址，那要写当前路径下的 texture。
一 textures 下的 一点 g p g，看一下好猫屎，可以吧？ 一点 g p g，然后要把这个纹理添加到材质当中？ 刚才说这个纹理是材质的一个属性？ 那要取的应该是纹理身上的一个颜色，怎么来取？
需要通过调用材质里面的 map 这个方式，把的材质把的这个纹理传进去就可以了。
## 然后现在来看一下好猫屎，右键看一下
报错！ ，看现在没有渲染出来，报了一个错。 下面分析是什么错？ 上面，他告诉你，他说这个没有找到这个源？
他说这个有交存在交交叉域了，看到了吧？ 也就是说，在纹理图片在加载纹理图片的时候，是需要通过你啊HTTP的这种源啊这种协议的啊这种协议下。 的一个路径去打开的，也就是说，在去加载一个纹理图片的时候，必须啊必须要在一个服务器下面去打开啊服服务器下面打开，也就是一个 server 下面打开？ 才可以拿到这个数据。
那可以右键啊这个啊服务器怎么来弄？ 怎么来弄？ 一种方式，你可以把这个放到你你的 web server 身上？ web server 的三 w 目录下 w a m p s e r。
VR？ ，我记得学网络的时候，是不是用的是这个Web Server？ 你可以把这个文件放到Web Server下面，三W它的一个三W目录下面去，然后再打开，然后通过Local House的进行一个打开？
## 然后还有一种方式是什么？
VS Code里面有个插件叫Live Server这个插件，可以下载一下。 下载完了之后，右键，然后它就出它就会出现一个选项叫Open with Live Server，就是在的一个服务器下面打开。 那可以打开一下，你可以看一下一个服务下面打开，发现这个图片是不是已经有了？ 我把这个，然后有就会发现，你这个颜色为什么是绿色？
这是因为我这块设置了一个 color 。 如果这块不设置 color 的话，它就是的这个图片，看到了吗？ 这就是的图片，能跟上吗？ 那这就是怎么来加载？
怎么来使用的纹理？ 如何来使用的纹理？ ，现在已经都知道怎么来使用了？ ，这就是一种纹理的使用方式。
## 然后再来了解一下这个 texture ，这个呃 texture loader 这个构造函数
刚才是不是说它的 load 方法啊可以啊可以传递几个参数？ 这是一二三四四个参数。 那这四个参数都传一下，你可以看一下。 第一个参数我刚才已经传了，就是一个资源的一个地址？
第二个参数是一个。 ，一个成功的一个回调函数？ 来，来一个 res，可以吗？
## 然后在这里面打印一下 console 点 log，成功的一个回调函数？
success，s u c c e s s ，e s s，然后 success 这样的一个成功的回调函数，然后可以打印一下这个 res，您可以看一下它是啥。
## 然后第二个、第三个参数，第三个参数应该是进行中的一个呃一个回调函数？
那打印一下 console 点 log progress p r o g r e s s，可以吧？
## 然后再接着第三个，第四个参数，第四个参数应该是失失，这个错误的一个回答函数？
那可以打印一下这个错误的回答函数 r，然后里面打印一下 e r，可以吧？
## 然后可以看一下它们的一个执行顺序啊
其实可想而知它们的一个执行顺序？ 右键你可以看一下，我把这个。 我的动画这里面的 console 的 logo 去掉，刷新一下。 你看，看一下， success 执行了？
success 执行了，然后这里面还有一个什么？ 他说已经，这里，这里是大小的一个问题，不用在意。
## 然后这块儿有个 success？
但是发现 on progress 它没有执行？ 那这也就是这里面，它这里面文档里面所说的，说这个 on progress。 这个回调函数现在已经现在已经不支持了，现在暂不支持，可以吧？ 也就是three的js现在啊这个版本就是二八四之后啊啊这个版本啊它的一个特点，它会把这个进程加载过程中啊给你删掉啊这个函数给你删掉了啊啊这个注意一下，可以吧？
## 注意一下，OK，然后可以看一下，还有什么东西？
来再看一下还有什么。 我没有讲的。 现在，对，刚才这块是不是有个警告？ 有发现了这块有个警告，这警告说的是什么意思？
我还记得我之前在说，加载一个纹理图片的时候，这个纹理图片必须是二的幂次方？ 二的多少次幂？ 二的幂次方。 二的，二的写在这儿吧。
纹理图纹理映射。 一个图片，删一删，重新来。 OK，加载纹理图片，加载的纹理图片啊，所加载的纹理图片，以前啊是以前外部GL的一个，这是版本遗留的一个问题，就是以前外部GL里面你要下载一个纹理图片的时候。 ，必须是二的幂次方的这个图片大小，图片大小，图片大小必须为二的幂次方。
也就是说，如果你这个图片不是二的幂次方的大小的话，它就不会被，它就不能使，不能渲染，不能拿过来用。 那现在，现在这个新的版本已经把这个问题解决了。 它是怎么解决的？ 它会把你，你现在即使你现在不是一个二的幂次方的一个大小，就像我现在这张图片，你可以看一下我刚才刚刚引入进来的这张图片。
我刚刚引入进来这张图片，它的大小是八百乘六百的，它是八百乘六百的。 现在是八百乘六百的，然后它就会去把这个大小啊给它重置、重置、重置。 重置大小，把它的大小重置成多少？ 是重置成离它最接最近的那个二次二的幂次方的数。
那它这里面重置成了五幺二，重置成了五幺二，它变成了五幺二乘以五幺二的大小了。
## 然后再才进行的才进行的渲染的这个啊渲染的这个彩这个呃这个什么渲染这个物体啊这个物体
可以吧？ 那这是WebGL遗遗留的一个问题，就是以以前你可能在老的一些机，你可能在一一三年之前吧，一三年之前，你去用这个WebGL的话，它可能就是只能啊加载这个纹理图片的话，只能加载二的幂次方的图片。 那现在，随着这科科技的一个进步，它已经把这个问题已经解决了，可以吧？ 那它这个问题是怎么解决的？
其实就是通过后面的这几个属性，就是通过这几个，来看一下刚才那个文里的那几个属性，就这几个 ramp、s ramp、t、mag filter，还有 main filter 这几个属性来实现的。 那其实现在的 WebGL 也已经也已经也已经把这个问题解决了，它也是通过它就是通过这几个属性来解决的？ 在讲 Web Web GL 的时候，在讲纹理的时候，是不是就说过？ 说过这四个属性？
那后续啊还会接着再来说，可以吧？ 再讲一遍。 OK，那现在是不是已经会如何啊添加这个纹理了？ 那好，那这堂课就先歇一歇，然后去写一写这样的一个加载纹理的啊方式啊这样的一个代码，自己去写一写，可以吧？

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-threejs-master/frontend-threejs-master/lesson/lesson6-2.html`**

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

## 相关资料

- [three.s.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_three.s~4d4d3c62.pptx)
- [threejs-demo1.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-demo1~88378937.pptx)
- [threejs-geometry.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-geometry~4d0867ab.pptx)
- [threejs-light.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-light~1c34eaec.pptx)
- [threejs-metrial.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-metrial~148eb003.pptx)
- [threejs-texture.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-texture~c0370b25.pptx)

---

⬅️ 上一篇：[1-threejs之纹理（一）](8-1-threejs%E4%B9%8B%E7%BA%B9%E7%90%86%EF%BC%88%E4%B8%80%EF%BC%89.md) ｜ 下一篇：[3-threejs之纹理参数](8-3-threejs%E4%B9%8B%E7%BA%B9%E7%90%86%E5%8F%82%E6%95%B0.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
