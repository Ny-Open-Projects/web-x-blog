# 5-threejs之纹理demo
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 12 分钟 ｜ **篇目**：1471 / 2037

**导语**：Three.js 纹理实战——把点光源 demo 改成**月球绕地球**：多纹理叠加（map/alphaMap/lightMap/normalMap）。

## 本篇路线

- 贴地球纹理
- 服务器打开的坑
- 月球材质
- 纹理叠加四连
- 调参与分工

## 正文

### 一、贴地球纹理

```javascript
const material = new THREE.MeshStandardMaterial({
  map: new THREE.TextureLoader().load("./texture/planets/earth.jpg"),
});
```

**球变黑 = 纹理没加载**——file:// 打开不行，**必须 Live Server/服务器**打开。

### 二、材质与背景

- 不设 color 时显示**纹理本色**；
- `renderer.setClearColor(0x000000)`——黑色背景接近宇宙。

### 三、月球材质

小球（月球）同样去 color 留 **map** 贴月球纹理，绕大球公转。

### 四、纹理叠加四连

材质的纹理**可以叠加**，最终取叠加后的颜色：

| 属性 | 作用 |
|---|---|
| map | 颜色纹理（本色） |
| **alphaMap** | **灰度纹理**（控制透明度，用云图实验） |
| **lightMap** | 光照贴图（加后受光面样式变化；注释环境光对比更明显） |
| **normalMap** | 法线贴图（表面细节凹凸感） |

环境光调暗（0.1）或关掉看效果更纯。

### 五、调参与分工

旋转太快 → 每帧 deg += 0.01。**实际开发中是美工给图**——几种图、几个颜色、什么效果直接给你，你负责贴。

## 本篇要点

- **map 贴本色**；球变黑 = 纹理没加载（file:// 不行）
- 纹理**可叠加**：**alphaMap 灰度 / lightMap 光照 / normalMap 法线**
- 去掉材质 color 用纹理本色；黑背景更宇宙
- 速度调 deg 增量
- 实战流程：**美工给图，你负责贴**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课就把之前的在做光的一个小demo的时候，是不是这一个点光源的这个小demo？ 我说把要把它做成一个啊月球绕着地球转的一个效果？ 或者是太阳，或者是这个地球绕太阳转的一个效果都可以。 你自己愿意给它写成什么样就写成什么样。
那现在光源是不是在这里？ 那我是不是就可以写成月球绕着地球转的一个效果？ 那就把这个纹理给它加上，是不是就可以了？ 把里面这个大球啊加上一个地球的一个纹理，然后把外面这个小球加上一个月球的一个纹理？
## 然后这里面有几张图片？
我这里面第，看一下这个图片，这个图片还不是，看一下这个图片，这个图片就是那个地球的一个图片，地球的一个图片。
## 然后这我发现，有没有发现我这里面图片地球的图片很多？
那这。 这些图片都是设置什么的？ 它都是设置这个几何体的一个纹理的。 那每一个纹理它是不一样的，不一样的。
下面分析这个材质，这里面材质里面它有一些纹理，之前说过，但是没有细讲？ 先一会儿给它设置一下，就知道了。 我先把这个地球的这个纹理给它添加上，可以吧？ ，此处这个代码在这儿，我可以看一下这个代码，来找一下，一个 square？
是这儿。 看一下是它吗？ 右键打开一下，应该是这个代码。 OK，然后可以看一下的这个球，看，我看一下我的球，应该是这个Sapphire？
给它添加这个纹理，那这个纹理是不是应该是在这个Material？ 我看一下，Sapphire Material，我看一下Geometry，Geometry在这儿，然后Box。 Material. This怎么还有个cube？ 来看一下，在这儿，在这个函数里面，在这个函数里面，把这个纹理给它加进去。
纹理加在哪儿？ 可以看，回过头来看一下这个，这个材质里面。 之前刚才在讲纹理的时候，是不是说到这个呃map这个属性了？ 纹理里面啊有一个map属性，然后你可以看一下它里面。
它里面这面有很多map，你可以看分别都看一下。 之前在讲材质的时候，是在讲材质的时候是不是也说过？ 你可以看一下第一个alpha map，代表是灰度纹理？ 那也就是说，一个材质你可以添加很多个纹理，纹理是可以叠加的。
叠加的话，它就会是会去取啊纹理叠加之后的一个颜色，可以吧？ 那一会儿给它叠加一下，看一下。 先给它设置一个，可以吧？ 先把这个map给它设置上颜色的一个颜色。
颜色的一个纹理给它设置上，map，好，来个map，然后texture？ 来这里面过一个texture，t e x t u，t e x t u r e？ 等于，你有一个three点texture loader？ t e x t u r e啊loader，然后取一下，取一下这个。
它的 load 方法，然后 load 方法里面需要传递一个这个路径？ 当前路径下的 texture 下面的 planets p l a n e t s 可以吧？
## 然后再接着，是此处取这个吧，看哪个好看一点，这个好看一点？
来，打重命名一下，JPG？ 点 JPG JPG，OK。
## 然后把这个纹理添加进去，texture？
OK，然后现在来看一下，刷新，它有？ 有，但是看不清，是因为这光照好像照的不是很清晰。 给它加一个环境光吧，可以吧？ 加个环境光，这里面有环境光是不是？
为什么不清晰？ 这样我把背景颜色给它去掉，可以吧？ 我先把背景颜色去掉，看一下是不是。 是不是这个啊球体颜色的一个问题？
球体颜色变成黑了？ 那也就是说这个 texture 没有拿到。 我看一下，我看一下我的 texture。 ， texture 这个 load。
来右键审查一下元素，看一下有没有播错？ 出了一个问题？ ，是不是什么问题？ 是不是因为我没有在这个服服务下面服务器下面打开？
需要在服务器下面打开。 现在是不是出来了？ 这个地球你也能看到了？ 我还是给它制成黑色的吧。
黑色比较好看一点？ 黑色比较接近于这个宇宙？ 黑色接近于的宇宙，就把这个黑色先给它拿过来。 我看一下，我的clear这里，clear color，OK，这回是不是可以？
## 然后接下来是不是应该给我的这个呃灯光这块儿，我的点光源，给它来个呃月球的一个颜色？
月球的一个材质，那来找一下。 点光源这里，点光源月球材质，来找一下材质。 我的材质在哪儿？ 点光源的材质，里面的sapphire这里，来找一下，在这儿？
把它这个材质，这个材质是再往上找，在这里，把它的这个材质color值也给它去掉，然后把这个map拿过来。 Map,，然后这里面来一个new一个three点texture loader. T T E X T U R E loader？
## 然后里面再执行一个load方法
L L OA D？ 点L OA D，然后里面写个路径，当前路径下的texture下面的planets p l P R A N E TS？ 下面的这个末，来Ctrl C一下，GPG。 点GPG。
来，现在来看一下，是不是可以了？
## 然后再接下来，再接下来，是不是啊可以给它设置一些啊这个可以给它设置多个这样纹理？
可以看一下设置多个纹理怎么来设置。
## 首先，刚才看到的有一个灰度的？
把灰度的给它加上，看有没有什么效果？ Alpha map。 那灰度的加上，我是不是应该加在的这个地球身上？ 来加个地球身上，地球呢在下面，就在这儿。
Alpha map，把它拿过来。
## 然后也是一样的，来一个
你有一个 texture，我直接把上面这个 copy 过来吧，然后直接改一下这个文件。 OK，然后在这里面改一下这个地址，灰色的，是不是？ 灰色的，看一下，这里好像没有那样的灰色的，用这个吧，云的，这是云彩的？ 没关系，用用它吧，先。
PNG，PNG，PNG。 OK吧，然后看一下有什么效果？ 好像没有太大的一个效果，是不是？ 没关系，再接着往下，再接着往下，再再多层加几层，再多加几个。
看一下，还有一个，看一下，好，不是这个，这里，下面分析还有什么环境贴图？ 我看我有环境的这个图片吗？ 环境的图片吗？ 我这里面没有环境的？
有一个法线的，然后还有个。 灯光的？ 有个灯光的，我把这个灯光的给它加上，看一下灯光的这光照的一个贴图，看到了吗？ 光照贴图给它加上，光照的贴图给它加上，我把它拿过来，光照的复制一下，看这是一下PNG。
OK，现在来看一下，是不是在光照的时候它的一个样式就不一样了？ 这样，我把这个环境光给它注释掉，可以吧？ 环境光注释掉，先不加环境光。 看一下它的一个效果，是不是感觉有一点点区别？
有一点区别，你照的地方和外面它是不一样的。 OK，然后再接着，再接着往下，看一下旋转的是不是太快了？ 让它慢点旋转。 这个旋转的五十乘以它。
第一g，我让它每次都加零点一。 这回刷新一下，看一下，慢一点，但是不是很慢，是不是零点零一？ 或者零点一，然后上面这个零点零一，可以吧？ 刷新，这是不是可以？
## 然后看着好像这个，我再把这环境光打开，然后环境光让它暗一点，可以吧？
环境光让它来个一。 OK，这回看一下，环境光还是有点亮。 环境光还是有点亮，再给它暗一点，滴，还是很亮，是不是？ 不加环境光？
看一下，不加环境光，不加环境光，它就是暗一点？
## 然后你可以看一下，我这回不加这个灯光的这个呃map，不不加灯光的一个纹理，它是什么样子？
好像没有太大的一个变化？ 其实它是会有一点点，它俩会叠加。 这两个颜色会进行会叠加的，这个颜色和这个颜色进行一个叠加，然后去显示现在的这样的一个颜色，显示出了现在的这样的一个颜色。
## 然后再接着看一下还有什么可以加的？
还有什么map可以加？ 还有个normal map？ 创建法线的一个贴图，可以给它加上。 我这里面有什么图，我就都给它加进去了。
其实正常的话，正常在开发的时候，其实设计师，就是美工人员，他就告诉你，他有这些实现这样的一个效果，他应该有几个几种颜色了，几种几个图，几个图片，几个颜色，直接就给你了。
## 然后你就相应的给他设置一下就可以了
这是normal。 JPG这是，JPG，JPG。 OK，下面分析，应该没有太大的一个变化。 其实，你看现在有一点锐度了？
有一点点，有一点点的锐度了吧？ 能看出来？ 有一点点的锐度。 OK，再接着往下，还有什么？
应该还有一个。 frame，where frame这个不写了，默认值默认值为false。 你看这回我加上这个啊贴图，我再给它加这个值，你看一下它是什么样子的？ 那个处就让它，贴上用意？
让它显示边框？ 可以看一下，你看到的是不是就是？ ，我给它把环境光打开，你看一下，环境光打开，其实你看到的应该是一些线。 哪儿去了？
环境光？ 环境光在上面。 八次，我把这个循环这也可以不用要了，因为没有用了，因为这只是两个地图，两个地球？ 没有用循环。
看一下，往上一点，我看一下这个环境光，环境光M。 我的环境光？ 环境光？ AM B这儿，这里，现在已经关上了？
把环境光打开？ 我要，脑子落家了。 环境光打开！ 现在报错了，我看报啥错了？
I is not defined. 我把打开吧，我不，我先不给他注释这个这一部分了，for循环这块了。 我先把环境光给打开了，让观察着？
## 然后你会看到，你看这个地球，这地球它又不是那个那么圆润了？
它就是它就是一些线组成的，这是一些线条组成的，可以吧？ ，如果想要看到这个一个球体的完整的一个球体的话，就把可以不用要这个 wire frame 这个属性。
## 然后再有，我记着还有一个了，还有一个 map 了
粗糙程度往上，还有一个 S 开头的 map，这里应该没看到，这里没看到，没看到，没事儿，应该是，我记得应该是这个 map，就是这个 SE C UL AR Square？ 来设置一下这个 map，其实这个 map 我忘了是在哪个里面的了， Square SE C UL AR。 r n r map，你也给它设置一下，把它复制一下，然后把这个图片也给它加进去。 重命名一下，control c一下。
看一下这个是什么？ 看一下，是jpg吧？ 是jpg？ 下面分析，刷新。
好像没有太大的一个变化。 其实，下面分析这个到底是啥？ 这个来回过头来去找一下。 ，我去找一下这个 material 身上有没有这个 map 吧。
我记着 material， m a t e r a l，在这儿？ 看一下它里面的 map 有没有。 ，我是在哪看到的了？ 我忘了在哪儿看到了。
搜索一下，Control F一下Map，没有？ 来看一下其他的，我看一下这个它？ 看一下它？ 这里，这是镜面反射贴图，这是镜面反射贴图。
刚才设置的是什么材质？ 看一下它能不能有这个镜面反射？ 设置的是这个标准的，这个材质？ 是它的一个材质。
看一下它材质有镜面反反射吗？ 应该有？ 它是有一定的镜面反射的。 不过没关系，它最后你反射出来了之后，它都会。
你看我照射的照射的部分，你看我这个光源照射的部分，它是不是有一定的锐度？ 其实它就是叠加而来的，就是这样的一个图片叠加而来的，然后这几张图片进行一个叠加，颜色的进行一个叠加。
## 然后照在哪儿，就可以看到那块，可以吧？
这是这几个图片，这几个贴图。 那现在是不是就实现了这样的一个月球绕着地球转的一个效果了？ 那好，那这是这一堂课，就是把之前的这个小demo给它完善了一下？ 那好，下一堂课再见，拜拜。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

⬅️ 上一篇：[4-threejs之纹理旋转和偏移](8-4-threejs%E4%B9%8B%E7%BA%B9%E7%90%86%E6%97%8B%E8%BD%AC%E5%92%8C%E5%81%8F%E7%A7%BB.md) ｜ 下一篇：[mpvue认识](../19%20mpvue/1.mpvue%E8%AE%A4%E8%AF%86.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
