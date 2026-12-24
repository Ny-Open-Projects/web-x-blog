# 1-threejs之纹理（一）
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 9 分钟 ｜ **篇目**：1467 / 2037

**导语**：Three.js 纹理开篇——纹理就是**皮肤**：骨架是材质，贴上图才好看。本篇过一遍 Texture 对象的属性全景，对照 WebGL 纹理四属性。

## 本篇路线

- 纹理 = 皮肤
- TextureLoader 与格式
- wrapS / wrapT / 两个 filter
- repeat、rotation、matrix
- 了解级属性

## 正文

### 一、纹理 = 皮肤

没有纹理的物体只剩「骨架」（材质）；贴上一张图，视觉立刻不同。纹理是**材质的一个属性**——图片贴到物体上。

### 二、加载

```javascript
const texture = new THREE.TextureLoader().load(url);
```

图片格式不限制：JPG / PNG / GIF 都行。

### 三、四个核心属性（= WebGL 纹理四属性）

| 属性 | 含义 |
|---|---|
| **wrapS** | 水平方向如何包裹（图片小于物体时怎么扩充） |
| **wrapT** | 垂直方向如何包裹（与 S 对应） |
| **magFilter** | 纹素**大于**像素时的采样方式 |
| **minFilter** | 纹素**小于**像素时的采样方式 |

WebGL 里必须设置这四个属性才能加载任意大小纹理；Three.js 中不设也行——图片会被**自动重置成最接近 2 的幂次方**再平铺。

### 四、变换类属性

- **repeat**：纹理表面重复次数（二维向量）；**任意方向大于 1 时，wrapS/wrapT 必须设为 RepeatWrapping 或 MirroredRepeatWrapping**（平铺方式）；
- **rotation** / **center**：旋转角度与旋转中心点；
- **matrixAutoUpdate**：默认 true（自动根据 offset/repeat/rotation 做矩阵变换）；想手动指定变换矩阵需置 false——**数学功底不足别动**，three.js 自带变换完全够用。

### 五、了解级

anisotropy（各向异性像素样本数）、format（RGB 颜色格式化）、generateMipmaps（生成 mipmap 结构）、version（needsUpdate 置 true 的累计次数）——用到再说。

## 本篇要点

- 纹理 = 皮肤；**材质的属性**；TextureLoader 加载
- 核心四属性：**wrapS / wrapT / magFilter / minFilter**（WebGL 同款）
- repeat > 1 时必须配 RepeatWrapping 平铺方式
- rotation + center 旋转；matrixAutoUpdate 别乱动
- 下一节实操 TextureLoader

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂，本堂课来了解一下 Three DGS 的纹理的问题。 纹理之前在 Web GL 里头也接触过？ ，说纹理就是一个皮肤？ 人你给一个物体添加皮肤，那可以看一下，如果没有纹理的，没有纹理的几何体，没有纹理的这个物体，它会什么？
它是什么样子的？ ，你可以看一下，一个人如果没有纹理的话，它是不是就剩骨头了？ 因为人是不是由骨头制成的？ ，它是有这样的一个骨架制成的。
那这个骨架其实就可以说是，是这个人的一个材质？ ，那再接着，再接着，如果要是给这个人添加了一个皮肤，是不是就比较好看了？ 美女？ ，这面你看，你左边你看，你都不知道这面的是什么，是男的女的这样的一个人？
右面一看，一个美女的一个图片？ ，两个明星，是Angelababy吗？ ？ ，这就是纹理带给的一个视觉上的一个享受？
那这个纹理，我之前在讲材质的时候，是不是也说过纹理是属于材质的一个属性？ ，那也就是说，可以把纹理添加在材质里面？ 那怎么来添加？ ，在Three点JS里面，有一个，有一种方式，就是这个纹理的这个Texture这个方式。
这方式怎么来？ 怎么来用？ 来说一下。 纹理都知道，就是拿一张图片，拿一张图片，给的物体贴贴上一张图片？
那怎么来贴？ 就首先需要先加载过来这张图片？ 加载完这张图片之后，添加到的这个材质当中，是不是就可以了？ 那来使使用一下，用一用，先来看一下，可以吧？
来看一下的纹理加载图加载图片的一个。 ，构造函数是 texture loader ，这个构造函数，然后它可以啊加载一个纹理，加载文件，它可以用来加载文件。 那这个纹理，你可以用 JPG 格式的图片，你也可以用 PNG 格式，你还可以用 J I F 格式，这个是不限制的，可以吧？ 不限制的。
## 然后这个呃 texture ，这个纹理身上有一些属性，可以简单来过一下啊
第一个属性叫 wrap s，下面分析这个 wrap s 代表。 代表什么意思？ 说这个只定义了纹理贴图在水平方向上如何包裹？ 那这是什么意思？
其实就是一张图片，可以拿到这张图片。 那如果想要包裹到一个物体上的话，它的水平方向，水平方向是如何进行这样的一个包裹的？ 如果这个图片，如果图片小于这个纹理了纹理的话，它是进行怎么来扩充的？ 这个水平方向进行怎么扩充的？
那它这里面有几个值？ 你可以看一下 three dot clamp to edge wrapping 。 其实它和 Web GL 里面可选值是一样的。 Web GL 里面，在设置纹理的时候，是不是需要设置纹理的几个属性？
四个属性。 我当初说，你必须要，你可你必须要把这四个属性都设置上，然后你才能去加载一个啊一个你不知道这个大这个图片啊大小。 到底是比现在渲染的这个图形是大还是小的一个纹理？ 那也就是纹理的一些属性，必须要设置？
## 然后那个属性如果不设置的话，你它要求的是你的这张图片，你的这张图片大小必须是二的幂次方？
二的幂次方，那好，那如果你这个图片不是二的幂次方的话。 那现在所有的电脑，现在这个浏览器，已经支持了。 如果你这个图片不是二的幂次方的话，它会去取最取你这张图片最接近于二的幂次方的一个大小，它会给你改成那样的一个大小，然后再进行一个平铺，再进行一个铺这样的一个平铺。 那再接着往下，再接着往下，就是这个属性你就了简单了解一下，然后一会儿来试一试用一用就可以，你就了解了，可以吧？
## 然后还有这个
wrap t ，wrap t 它和 s 是对应的，它和 s 是对应的，它是只不过它是这个啊纹理贴图的垂直方向上如何抛过的，上面这是水平方向？ 下面这是垂直方向。 那到时候使用的时候用，就是设置的时候使用的时候，再来详细来说这两个值到底有什么区别，可以吧？ 这个值设置完了之后，到底与真真实的不设置的它有什么区别？
## 然后下面还有这个 mag filter，还有这个 min filter，其实都是这四个值，就是 mag filter、min filter，然后还有 ramp t、ramp s，其实就是在 Web GL 里面学的纹理的四个属性，四个属性，水平方向上的一个包裹方式，竖直方向的一个垂直方向上的一个包裹方式，还有一个放大，如果纹素大于像素的时候，它的这个采样方式？
## 然后，如果小于的话，它的采样方式，这个都是这就是那四个属性，那四个值
可能那个四这个那四个值这四个值不是很理解，不要紧，一会儿后续后续在写例子的时候，写一个小demo的时候，再设置一下，你就可以看到它们的一个区别了，好吧？
## 然后再接着往下看一下这几个属性吧
这个属性它是沿着轴通过就最高稳速密度的像素的样本数，这个了解一下就可以。 ，这个，现在也没怎么用过。 到时候啊用到的时候再来说，可以吧？
## 然后format，format，这是什么？
这是加载纹理的一个格，格式化。 我知道了，那这个代表这个属性是干什么的？ 这个属性其实就是在载入你这个图片的时候啊会。 ，载入你这张图片的时候，取的是这张图片的是每一个像素点的一个颜色值，然后它会把你这个颜色值进行一个这样的一个，格式化，这样的颜色值进行格式化，取取出来的是RGB的一个格式，取出来的是一个RGB的这样的一个颜色，然后再接着，再接着往下还有个这个太好不用多说了，然后repeat repeat代表的是哦纹理。
在表面上的一个重复，重复的次数，重复多少次？ 重复多少次？ 它是一个二二维的向量，二维向量。
## 然后它这块看一下，它这块说的说，如果这个值在任意方向上大于一，则对应的 ramp 参数应当也被设置为呃，三点 repeating ramp 或啊 more 啊 mirrored repeated repeat wrapping？
这两个值你就了解一下。 如果你要想让它进行纹理重复的话，必须要给它的这个 wrap s 或者 wrap t wrap t 都需要设置成这种重复的一个样式，一个纹理样式。 这不是样式，这是平铺方式？ 平铺方式。
OK，了解一下可以吧？
## 然后 rotation 是旋转角度，将这个纹理进行一个旋转
一会儿设置一下就知道了。
## 然后 center 中心点对应的一个方向啊
中心旋转的，旋转的一个中心点，不是瞬间的，不是中心点的一个方向。 这就是纹理要是旋转的话，它的一个旋转方向。
## 然后，旋转点，这是旋转点
## 然后再接着，mat，matrix matrix auto update代表是否从纹理的呃 offset repeat routine 变换句啊
这个代表的是否是根据纹理的这几个参数啊进行一个矩阵变换，默认是处，那默认是根据的。 如果你要是不想想要，如果你要直接的想去指定这个纹理的一个变换矩阵的话，需要给它置为false，然后你再去设置这个纹理的一个变换矩阵。 那我觉得现在是没有必要，因为，可能有一些有，大多数，对于这个数学上的一个知识，矩阵的这个问题，可能。 还是不够深？
你要是学的，你要是觉得自己数学功底比较好的话，你可以自己去写一个这样的一个变换矩阵？ 那如果你要是觉得自己数学功底不是特别好，这个矩阵变换这种立空间立立空间几何的这种啊这种啊变换的能力，你要是觉得自己不足的话，这个不要动它了，可以吧？ ，用这个three.js里面所有的这个变换的一些方式，然后完完全全应该就可以满足你的一些需求了。 好吧，然后再有就是下面这个是 generate map ，map maps 代表是否为纹理生成 map map ，这个用到的时候再说吧，因为这个现在这么说你可能也听不懂。
其实它就是生成一个 map 一个怎么说？ 一个结构，一个结构。 OK，然后再接着往下，再接着往下，还有什么比较用到的、常用到的？ 好像没有什么了。
## 然后这块儿了解一下，它有一个 version 这个属性，这个属性代表的是这个呃一个什么值？
一个更新的一个版本值？ 这个版本值你就了解一下就可以，就是每 它一共更新了多少次？ 一共更新了多少次？ 每更新一次的时候，它都会进行一个加和，就是说 needs up needs update ，被设置为处的一个次数，就是这个属性。
就是这个属性，就是你在每啊在下次使用这个纹理的时候，它会触发一次这样的一个更新。 它就会记录这个值的一个调用次数，你就了解一下，这个一般也用不到。
## 然后它的一些方法，方法也没有什么值得说的
## 接下来，接下来，这个接下来来用一下这个纹理吧，可以吧？
那先休息一会儿，然后来，来写一下代码，好吧？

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

⬅️ 上一篇：[7-threejs点光源补充-阴影](7-7-threejs%E7%82%B9%E5%85%89%E6%BA%90%E8%A1%A5%E5%85%85-%E9%98%B4%E5%BD%B1.md) ｜ 下一篇：[2-threejs之纹理（二）](8-2-threejs%E4%B9%8B%E7%BA%B9%E7%90%86%EF%BC%88%E4%BA%8C%EF%BC%89.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
