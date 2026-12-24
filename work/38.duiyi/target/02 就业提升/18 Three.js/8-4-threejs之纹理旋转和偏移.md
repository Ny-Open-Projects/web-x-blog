# 4-threejs之纹理旋转和偏移
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 6 分钟 ｜ **篇目**：1470 / 2037

**导语**：Three.js **纹理变换**——通过 `texture.rotation` 设置旋转角度、`texture.offset` 设置偏移量、`texture.center` 设置旋转中心，实现纹理的动态变换效果。

## 本篇路线

- 纹理变换三属性
- rotation：旋转角度
- offset：偏移量
- center：旋转中心
- 动画应用

## 正文

### 一、三个变换属性

| 属性 | 作用 |
|---|---|
| `texture.rotation` | 旋转角度（弧度） |
| `texture.offset.x/y` | UV 偏移量 |
| `texture.center` | 旋转中心（默认 0,0） |

### 二、rotation 旋转

```javascript
texture.rotation = Math.PI / 4;   // 旋转 45°
```

### 三、offset 偏移

```javascript
texture.offset.x = 0.5;   // UV 空间横向偏移 50%
texture.offset.y = 0.2;   // UV 空间纵向偏移 20%
```

offset 在 UV 空间（0~1）中操作——动态递增可实现纹理滚动动画。

### 四、center 与动画

`center.set(0.5, 0.5)` 将旋转中心设为纹理中心——配合 rotation 递增可实现**绕中心旋转的动画**。每帧更新 rotation 并触发 `needsUpdate` 即可。

## 本篇要点

- 三属性：rotation（旋转）、offset（偏移）、center（旋转中心）
- offset 在 UV 空间 0~1 范围操作
- center.set(0.5, 0.5) 设中心旋转
- 动态更新属性值实现纹理动画

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

## 接下来来了解一下纹理的一个旋转啊
纹理旋转，纹理也是可以旋转的。 现在来看到这个图片，看这个图片吧。 ，我刚才测试的那个例子？ 这里，这张图片你看的不是很清？
不是很清晰。 换一张图片，可以吧？ 换成，我随便找一个，看一下这个一点.jpg，看一下是什么的吧。 ，是这样的一个图，小狗的？
## 然后接下来就是旋转一下这个纹理图片
这个旋转纹理图片，有一个属性叫 rotation，这个属性可以通过这个 rotation 这个属性来旋转这个纹理图片。
## 然后它的值是一个呃呃围绕着中心点旋转的一个角度，然后它的单位是弧度，它的单位是弧度
那可以设置一下？ 可以在这里面设置一下 texture 点儿，rotation？ 等于啊弧度制的？ 所以给它转换成派进制的，来个除以一个二二分之派，可以吧？
让它转换九十度，下面分析效果。 现在，你发现它是不是竖过来了？ 可以让它停一下，让它，我不让它这么，每次都旋转。 看一下，不不让它旋转的话，但是我现在不让它啊执行这个动画了。
发，发现我这个页面渲染不出来了？ 此处说一下，这是为什么？ 这是为什么？ 这是因为这个纹理加载它是一个异步的一个过程，它是一个异步过程。
那也就是说，当执行下面的这个。 这个代码的时候，可能我这个纹理还没有加载过来。 那没有加载过来，我是不是也添加不到我的这个页面当中去？ 也添加到不到页面当中去。
所以必须要等到它加载完成之后，才能添加到页面当中去。 那怎么办？ 我是不是就可以在这个添加纹理这里面，添加加载完纹理这里面之后，再执行这个动画的一个效果，渲染的一个效果。
## 然后发现是不是这个纹理它已经旋转了？
## 然后你可以看一下，我再给它来个三分之派，三分之派
刷新，它是不是也旋转了？
## 然后你可以看一下我，我不让它重复显示的话，它是不是也旋转了？
OK吧？ 它是整个纹理进行了一个旋转，看到吗？ 整个纹理进行旋转！ 你看我如果不让它旋转的时候，不让它旋转的时候，你可以看一下这个纹理在哪儿，纹理在这儿？
## 然后整个纹理进行旋转的话，你可以看一下它是怎么转的！
这样我在这个动画这里面，我让我这个纹理再进行一个旋转，它 texture 点。 rotation. dot my, ah, 等于 math. dot pi. 然后除以一个，除以多少？ ，先这样吧。 握一个 deg，握一个 deg 等于零，可以吧？
## 然后我让 deg 先从零开始，deg 加加，可以吧？
## 然后我让它旋转，然后下面这两个我先不让它旋转
我就让这个纹理进行一个旋转，D G乘以一个 math点派除以一个一百八？
## 然后可以看一下，可以看一下它是绕着哪个点进行旋转的
发现是不是绕着这个点？ 零零，这是纹理的零零点，它会绕着纹理的零零点进行一个旋转，可以吧？ 这是 rotation，它会绕着零零，rotation 会，我在上面这写吧，rotation 这块，这里。 My texture rotation, T A T I N,会绕着纹理的零零点旋转。
那纹理的零零点其实是左下角这个点。 纹理的零零点是这角，然后这面是一零点，这是一一点，这是零一点，可以吧？ 这是纹理的这个坐标系。
## 然后再接着往下，再接着往下看一下，还有什么属性比较常用？
好像后面没有什么了，后面应该没有什么了。 那以上呢就是纹理的这一部分的一个内容。 ，然后还有个偏移量，是不是？ 还有个偏移量，也过来设置一下吧。
Offset？ 来，把它Offset设置一下。 Offset，他说这个纹理在单次重复时，从一开始将分别于在UV上。 偏移多少？
来设置一下，可以看一下。 ，来 texture texture，把它拿过来 offset，然后它的值是一个二维的一个数组，二维的一个向量，看到了吗？ 二维向量。 那就直接啊，然后他说这个值是在零到一之间？
因为的这个纹理坐标系它的一个范围就是零到一之间，所以这块需要给它来一个，需要给它来一个二维的向量，并且这个向量应该是啊零到一之间的？ Vector 二，零到一之间的，那此处个零点五吧，让它偏移零点五，可以吧？ 都偏移零点五，然后可以看一下它的一个效果。 刷新，这样我先让它停止，不让它进行一个旋转。
我看一下，刷新，然后你发现它就是不是水平方向偏移了零点五，竖直方向偏移零点五？ 我可以把这个玩意删一删，这旋转都给它删删掉。
## 然后上面是不是？
没有旋转了？ ，没有旋转了。
## 然后你看，我不给它加这个偏移的话，它是什么样子的？
它是这样的？
## 然后接下来给它加加上，水平方向一个偏移零点五，垂直方向不让它偏移零，可以吧？
可以看一下刷新，它是不是往左移动零点五了？ 往左边移动零点五了。 整个这个，整个的啊纹理向左移动零点五。
## 然后这回来看一下它的一个旋转，它看你看一下它的旋转，绕着哪个轴旋转的？
现在它的零零点在哪儿？ 现在它零零点是不是应该在这个边？ 但是看到的它的位置是不是还在这儿？ 还是从这儿开始旋转的吧？
还是这一点绕着这一点进行旋转？ 也就是说，纹理虽然给它写偏移量了，虽然给它写偏移了，但是它的旋转的一个位置坐标位置是不变的，都是这一点为零零？ 这一点为零零。
## 然后刚才偏移的是不是只是呃，如果是水平方向为正，x轴x为正的话，代表是向左平移？
那如果为负的话，代表是向右平移。 可以看一下，刷新，你看向右平移？
## 然后y也是一样的，为正向下，为负向上
可以看一下，为负向上是不是零点五？ 刷新一下，看它是不是就上去了？ 为正的话就是向下。 它就往下移了，可以吧？
它就往下移去了，OK吧？ 那这是这个偏移量，OK。 那以上就是这个纹理的这一部分，纹理这一部分。
## 然后下一堂课把之前做的小demo啊优化一下，可以吧？
把之前做的小demo没有加上纹理的地方，给它加上那本堂课。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson7-5-demo.html`**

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
            // 添加点光源
            // light = new THREE.PointLight(0xffffff, 1, 100 );
            // light.position.set( 50, 0, 0 );
            // 给点光源的位置添加几何体
            // var lightSphere = createSphereGeometry(1, 0xffffff);
            // light.add(lightSphere);

            rectLight = new THREE.RectAreaLight( 0xffffff, 1,  20, 20 );
            rectLight.position.set( 20, 20, 0 );
            rectLight.lookAt( 0, 0, 0 );
            scene.add( rectLight )
            var cube = createPlaneGeometry(10, 10);
            rectLight.add(cube);
            // scene.add( light );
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
        
        function createPlaneGeometry(width, height, color) {
            var geometry = new THREE.PlaneBufferGeometry();
            var material = new THREE.MeshBasicMaterial({side: THREE.BackSide});
            var cube = new THREE.Mesh(geometry, material);
            var cubeBack = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({color: 0x080808}))
            cube.add(cubeBack);
            cube.scale.x = width;
            cube.scale.y = height;
            return cube;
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
            // sphere.rotation.y += 0.1;
            rectLight.position.set(20 * Math.cos(deg * Math.PI / 180), 0, 20 * Math.sin(deg * Math.PI / 180));
            rectLight.lookAt( 0, 0, 0 );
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

⬅️ 上一篇：[3-threejs之纹理参数](8-3-threejs%E4%B9%8B%E7%BA%B9%E7%90%86%E5%8F%82%E6%95%B0.md) ｜ 下一篇：[5-threejs之纹理demo](8-5-threejs%E4%B9%8B%E7%BA%B9%E7%90%86demo.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
