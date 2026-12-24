# 5-threejs光源之平面光光源
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 8 分钟 ｜ **篇目**：1464 / 2037

**导语**：Three.js 光源系列——**平面光光源 RectAreaLight**：把「点」换成「平面」。四参数构造 + 位置朝向必须同步 + 光源可视化（正背面双色）。

## 本篇路线

- 构造函数四参数
- 位置与半径约束
- 朝向同步的坑
- 光源可视化
- 正背面双色面板

## 正文

### 一、构造函数

```javascript
const rectLight = new THREE.RectAreaLight(0xffffff, 1, 20, 20);
//                         颜色        强度  宽度 高度
scene.add(rectLight);
```

平面光有**平面尺寸**——后两个参数是宽度和高度（环境光先注释掉，观察纯平面光效果）。

### 二、位置约束

球体半径是 10——灯位设 5 会**跑进球里**看不到，设大于 10 的值（如 20，0, 0），照射方向朝向原点 (0,0,0)。

### 三、朝向同步的坑

**每次修改位置必须同步修改朝向**——动画循环里移动灯位时补一句：

```javascript
rectLight.position.set(...);
rectLight.lookAt(0, 0, 0);   // 不加这行：灯在转但你什么都看不到
```

距离太远效果弱：10 会贴球，**20 合适**。

### 四、光源可视化

```javascript
const planeGeo = new THREE.PlaneBufferGeometry(width, height);  // 分段数可选
const plane = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ color: 0x808080 }));
rectLight.add(plane);       // 挂到光源上 → 光源本体可见
```

### 五、正背面双色

效果目标：**正面亮、背面暗**。两个 geometry 两套材质：

```javascript
const planeBack = new THREE.Mesh(
  new THREE.PlaneBufferGeometry(w, h),
  new THREE.MeshBasicMaterial({ color: 暗色 })   // 背面材质更暗
);
plane.add(planeBack);        // 背面作为正面平面的一部分
```

易错点：宽高传参逗号写错会导致宽高一直不变——打印参数排查。

## 本篇要点

- **RectAreaLight(颜色, 强度, 宽, 高)**——平面光带尺寸
- 灯位必须 **> 球体半径**；太远效果弱
- **改位置必须 lookAt(0,0,0)** 同步朝向，否则不可见
- 光源可视化：PlaneBufferGeometry + Mesh **add 到光源**
- 正背面 = 两个 geometry 两套材质嵌套

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来使用一下平面光光源，也就是说把的点换成了一个平面了？ 那下面分析，这个平面光光源这个构造函数怎么来用？ 那还是一样，首先通过构造函数来构造出这样的一个光源？ 那直接把它 copy 过来了，然后一个来看一下，先来看一下它的构造函数里面所传的一些参数。
那第一个参数都是一样的，都是一个颜色？ 灯光的一个颜色。 第二个参数是强度，然后第三个参数、第四个参数，它是一个平面？ 平面光光源，所以它应该是有一个平面的？
那么一个平面的话，就需要知道平面的宽度和高度？ 所以，它后面最后两个参数，一个是宽度，一个是高度，可以吧？ 那把它 copy 过来。 把，现在拿到的这个代码，是上堂课的代码？
就是这个第。 就是这个点光源的这个代码，可以吧？ 那现在只需要把光源的部分啊改成一个点光源，好吧？ 把它注释一下，把这些点光源都注释一下，然后，注释这个也注释，然后把的这个平面光光源拿过来，可以吧？
## 然后看一下，第一个参数是这个光的一个颜色？
那就用白色吧，可以吧？ 光就用白色了。
## 然后环境光让它先注取消掉，可以吧？
先不让环境光作用上，然后第二个参数是强度？ 强度直接设为一吧，代表的是一直都是很强的一个光。
## 然后再接下来是这个平面光的一个宽度和高度？
那宽度先是二十，可以吧？ 高度也是二十。
## 然后再接下来要设置平面光的一个位置？
平面光的一个位置，那就来设置一下吧。 的这个球体它的一个半径是十？ 十，那我这块设置应该是十加？ 你要设置五的话，看不到，因为它跑到的这个球体里面了？
所以，这里面应该设一个大于十的一个数，那我设成二十，可以吧？ 二十零零，可以吧？
## 然后所观察的点的一个位置应该是在这个零零的这个位置，可以吧？
也就是灯光要照射的一个方向，灯光照射的方向在零的一个位置，然后把这个光源添加到的这个场景当中去。 那把之前的这个灯光都注释掉，现在来看一下，现在的一个效果，这个是当前的吗？ 对，是，刷新一下。 看到现在左侧是不是出现了一点这个颜色？
你可以看到一些物体？ 那让这个位置，随着的这个动画啊进行一个移动，可以吧？ 我让的这个灯光，这个叫什么了？ Right，我直接把这个 copy 过来，copy 过来。
那我是不是就需要把这个平面光光源给它保存到外部？ 搞保存到全局，one 一个它等于一个那。 OK吧，然后现在来看一下它的一个效果。 你会发现它会转着，它一直在转圈儿？
但是看不到？ 为什么看不到？ 在修改这个平平面光光源的一个位置的时候，它的朝向我是不是还没有设置？ 它的朝向我没有设置。
在每次修改位置的时候，也是需要修改这个朝向的，可以吧？ 你也需要修改一下它的朝向，Look at一下零。
## 然后这回下面分析，刷新，你会发现它会有一定的变化？
你仔细看，仔细看。 为什么让仔细看？ 因为设置的距离有点远了，有点远了。 你可以看一下，我设置的距离近一点，我给它设置成十，可以吧？
## 然后这个乘的，乘的这块是不是乘以五十了？
我让它乘以二十吧，都是二十，可以吧？ 刚才那也是二十，你要十的话贴上了？ 贴球上了。 来二十，可以吧？
## 然后刷新一下，你可以看到这回是不是可以看到了？
它是一个平面的一个效果。
## 然后接下来希望把这个平面也给它绘制出来，怎么办？
## 接下来是不是应该绘制呃平面光光源的这个位置？
那我就希望有一个平面矩形平面？ 那首先需要创建一个矩形平面。 那下面分析创建矩形平面怎么来创建？ ，来找一个，在Geometry里面有一个Plan Geometry。
啊, plan geometry，可以用这个 plan buffer geometry 。 来用 plan buffer geometry，然后来创建一个平面的光源，光源 create plan geometry, G E O M E TR Y, TR Y？
## 然后里面传一个宽度和高度，就是这个它的一个宽高，可以吧？
## 然后看一下这个怎么来用？
这个是不是直接传递就可以？ 那就直接来拿过来。
## 然后把这个呃第一个参数什么？
看一下第一个参数，第一个参数x呃x x轴宽度，第二个值是高度？
## 然后第三个值？
第三个值好像是平面分段数？ 那分段数就不写了，可以吗？ 看一下不写的话它可不可以？ 可选？
那不写了，先不写。
## 然后嗯后面的参数都不写了，就写这两个，可以吧？
## 然后接下来创建一个呃材质？
把这个 copy 过来，把这都 copy 过来，然后最后把的这个 plan 返回出去？ 先不给它添加到的场景当中，长添加场景，添加到场景当中，在这里添加，可以吧？ 那是不是接下来需要添加到这个这个平面光光源的位置上？ 那上一堂课是不是教一种方式，只需要通过这个平面光光源，这个 Rect Light 点 I 的一个方式。
把的几何体添加到光源的这一部分？ 那就可以先创建一个 plane，plane 等于 create plane geometry，然后里面传一个宽度和高度，传个二十吧，二十，可以吧？
## 然后把它 plane，把它添加到的这个平面光光源的位置上去，plane？
那现在来看一下出没出来？ 刷新，是不是出来了？ 出来了。 但是这个光源，我希望是白色的？
白色的。 那给它改个颜色。 这个颜色我是不是没有改？ 这块颜色，颜色来改成井号啊零x啊零x八零八零。
看一下这是什么颜色？ 刷新，这是背面的一个颜色？ 那我希望正面是不是和背面不一样？ 我希望的是什么样子？
给观察一下，我最后要做出来的一个效果是这样的。 你看，背面和正面是不一样的，那怎么办？ ，我是不是就需要创建两个 geometry？ 给背面添加一个颜色就可以了。
那我就可以，在这里添加一个 geometry，添加一个 plan 这个这样的一个平面？
## 然后这个平面里面，我给它先不给它添添加，先不给它添加这个
颜色可以吧？
## 然后这个所看到的呢是这个背面的 black，这个 back？
back side， back side。
## 然后在这里创建这样的一个 plan ，创建一个这样的页面
## 然后接下来是不是要创建一个背背面的啊一个材质？
背面材质和正面材质是不一样的，所以就需要再创建一个材质，这个材质应该是背面的一个材质，它应该是暗一点的一个颜色？ Mesh, mesh. Okay.然后里面传 color值，把 color值传进去，可以吧？ 这是背面的颜色。
## 然后再接下来就要把这个呃，来，要接下来要构建出这样的一个呃网格结构，叫 plane, p l a n e.嗯, back, back,可以吧？
## 然后你有一个 three. 点 mesh, mesh geometry，然后 material back，可以吧？
## 然后最后把这个背面的啊这个平面添加到的平面当中去啊
怎么添加？ 直接它点 add 就可以了。 它是它的一部分，可以吧？
## 然后这回下面分析，这回来看一下是不是就变成这样了？
这回可以？ 看到了吧？ 现在是不是就出现这样的一个效果了？
## 然后接下来就把这个宽高，给它传进去？
这个宽高我没有给它传过去，高度。 OK，刷新一下，这是不是可以了？
## 然后我这个宽高有点小是吗？
你可以给它改变一下，你可以给它改一下。 我这个宽高传的是二十，二十。 那这样吧，这样我给它传个。 传个一百，或者传个一百看一下，一百看一下，刷新一下。
发现它宽度和是不是都一直都是一样的？ 为什么都是这样的？ 为什么都一直都是一样的？ 打印一下这个宽高，看一下，我这是不是写的有问题？
这应该是逗号，写的有问题。 刷新一下，这回是不是可以了？
## 然后把还是把它改成二十，二十，刷新一下
这个是不是可以？ OK吧？ 现在我是不是就实现了这种平面啊平面光光源的一个效果？ 平面光光源的一个效果。
OK，那以上呢就是平面光光源的啊啊使用方式，自己回去自己玩一玩，可以吧？ 自己玩一玩也比较简单本堂。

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

⬅️ 上一篇：[4-threejs光源之点光源](7-4-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E7%82%B9%E5%85%89%E6%BA%90.md) ｜ 下一篇：[6-threejs光源之聚光灯](7-6-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E8%81%9A%E5%85%89%E7%81%AF.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
