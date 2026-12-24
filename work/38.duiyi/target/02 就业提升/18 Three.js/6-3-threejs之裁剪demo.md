# 3-threejs之裁剪demo
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 10 分钟 ｜ **篇目**：1457 / 2037

**导语**：裁剪 demo 进阶——**Group 组管理 + requestAnimationFrame 动画 + 相机绕行让裁剪跟着动**。附圆周轨迹坐标公式。

## 本篇路线

- Group 组：一次渲染全部
- 组旋转与动画循环
- 裁剪平面不动的困惑
- 移动相机 = 视角旋转
- 圆周轨迹公式

## 正文

### 一、Group 组

场景里有 15 个几何体，逐个 rotation 太麻烦——**全部放进一个组**：

```javascript
const group = new THREE.Group();
group.add(ball1); group.add(ball2); // ...
scene.add(group);                   // 整组入场景，一次渲染
```

组 = 给几何体套一个**盒子**，整体搬运、整体操作。

### 二、组旋转与动画循环

```javascript
function animate() {
  group.rotation.y += 0.01;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);   // 循环调用！
}
animate();
```

**requestAnimationFrame**：跟着**页面渲染刷新频率**走（约 **16.66ms 一次 ≈ 60fps**）——不循环调用只执行一次。

### 三、困惑：裁剪平面不动

组转起来了，但**被裁掉的部分始终不变**——因为裁剪平面没动。

### 四、移动相机 = 视角旋转

让**裁剪平面跟着物体动**的思路：动的是相机——**相机绕物体做圆周运动**，看起来就是物体在转、裁剪面在跟。

### 五、圆周轨迹公式

俯视图：相机在半径 200 的圆上绕原点转，角度 deg 递增：

```javascript
camera.position.set(
  200 * Math.cos(deg * Math.PI / 180),   // x = r·cosθ（角度必须转弧度！）
  0,                                      // y
  200 * Math.sin(deg * Math.PI / 180)    // z = r·sinθ
);
camera.lookAt(0, 0, 0);                   // 始终朝向原点
```

相机跑进球里 → 调距离；**朝向必须 lookAt(0,0,0)**——刷新后裁剪随视角流转，效果达成。

## 本篇要点

- **Group**：组统一管理/渲染/旋转（盒子比喻）
- **requestAnimationFrame** 按渲染频率循环（约 16.66ms/60fps）
- 裁剪面不动 → **动相机**（绕物体圆周）等效于裁剪跟转
- 圆周坐标：**x = r·cosθ、z = r·sinθ**（deg × π/180 转弧度）
- **lookAt(0,0,0)** 锁定朝向

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课接着来讲，接着来讲。 先把上一堂课这个小 demo 啊小 demo 做一下优化，可以吧？ 那我让它动起来。 现在发现这写的这个现在还没有写这个那个动画？
我现在让它动起来，可以吧？ 让它进行一个旋转，会发现它有一点啊有点特殊。 什么特怎么特殊？ 下面分析。
我现在先让它旋转一下，然后我这块儿有个函数叫 animate，代表旋转一个函数。
## 然后下面分析，什么是怎么来旋转？
我应该让谁来旋转？ 之前只有一个几何体的时候，我是不是让的是当前这个几何体，调用它的一个 rotation，改变它的一个 rotation 就可以了？ 但是我现在里头有十五个这样的一个 gem tree？ 我场景里面有十五个 gem tree，那我怎么来移动？
我是不是没有办法一个的进行移动？ 我要一个的移动的话，我就需要把所有的几何体都保存一下，然后在这个 animate 里面。 一个进行操作？ 那很麻烦？
那告诉一种方式，我不知道还记不记着，在几何学几何体的时候，几上一堂上一堂课吧，在学几何体的时候，我提到过一个概念，就是把所有的几何体都放在一个组里面？ 把所有的几何体可以放在一个组里面，这样的话，是不是可以一次性渲染这一个组里面的所有的几何体？ 就不需要一个几何体一个几何体渲染了吧？ 不不需要把一不需要一个几何体一个几何体的放在我的场景当中去？
我只需要把整个组搬到我的场景当中去就可以了？ 那这个组是不是就相当于我给这些几何体外层加一个盒子？ 我把这个几何把所有的几何体先放在盒子里，然后整个盒子拿到场景当中去？ ，是比较方便的？
那就可以先定义一个几何体，先定义一个组？ 我一个 group，然后等于一个 new 一个 three 点 group，来，然后把所有的几何体都添加到组里面？
## 然后最后把整个组，把组添加到的场景当中去？
点 i 的 group？
## 然后最后去渲染这个场景就可以了？
## 然后它的样式应该跟之前的样式是一样的
## 然后这回我是不是就可以操作我的这个组了？
我让我的整个组进行旋转就可以了？ 那怎么让组旋转？ 我是不是只需要调用它身上的 rotation 这个方法？ rotation？
点儿啊 y 加等于零点零一，可以吧？
## 然后就哦再重新的渲染一下这个页面，是不是就可以了？
来重新渲染一下这个场景，不是页面，场景，可以吧？
## 然后调用一下这个 animate 这个方
方法，可以看一下，来看一下。 刷新，现在确实在渲染，确实它在旋转。 下面分析，它是不是旋转了？ 我这样，我在这里面打印一下，group，然后搜点log一下，g r o u p 点 rotation，可以吧？
## 然后你可以看一下它的一个值，group g r o u p o u p？
刷新，发现只调用了一次，是不是？ ，我现在是不是没有让它旋转？ 我怎么让它旋转？ 是不是每隔一段时间我让它进行触发一次这个函数？
那我是不是就可以用 animate request animate frame 这个方法？ 这个方法是不是在每一次啊页面重新刷新页面刷新的时候，页面刷新的时候不是手动去刷新，而是页面啊页面渲染它有一个刷新的一个频率？ 它的默认频率大概在十六点六六毫六六，十六点六六毫秒？ ，十六点六六毫秒啊左右刷新一次。
## 然后这回你看一下，这回它是不是刷新了？
那发现裁剪的这一部分是不是一直都在这儿？ 也就是说，不管怎么去旋转我的足，不管怎么去旋转的足，但我的裁剪平面它是不变的？ 因为我的裁剪平面我没有动它？ 所以它会不变。
那想要实现这样的一个可以，这个裁剪平面也跟随着的球体进行一个运动的一个效果，怎么来做？ ，如何来进行这样的一个运动效果？ 现在是不是动的是这个物体？ 物体动，可以看到它是一个运动的？
那如果想要这个裁剪平面也跟着物体动，怎么来做？ ，是不是就可以？ 是不是就可以去改变的？ 这个相机的一个位置？
相机一直现在是一直在这儿了？ 一直定在这个垂直于Z轴，不垂直于这是哪个轴？ Z轴的这一部分？ 在呃Z轴出来的？
这一块儿？ 那我如果让我的相机绕着这个物体进行一个运动，是不是就可以运动了？ 你看到的，你看到的是不是就是这个物体在运动？ 那接下来是不是就可以来通过改变相机的一个位置？
通过改变相机的位置。
## 然后去渲染这样的一个呃动画的一个效果？
那相机的位置，来改变一下相机的位置，position 点 set。 那可以思考一下相机的一个运动轨迹，来画个图，可以吧？ 来画个图，画图。 可以思考一下，现在我是俯视，我俯视我这个物体，俯视我这个物体，我这个球体，我俯视的这个球体是不是应该是这样的？
## 然后它裁剪的应该是这一部分？
我把这个控制一下，这应该是这个图形？ 它剪掉的应该是这样的？ 这是我俯视，俯视。 那再接着再接着，的相机应该在哪儿？
相机是不是俯视？ 应该是在这儿？ 在外面？ 我俯视这个场景，这个场景。
那相机在这儿，那我是不是只需要让相机绕着我这个球体进行一个运动就可以了？ 那也就是说，我相机的运动轨迹应该也是一个圆儿。 也是一个圆儿吧？ 来画一下，这可能是我相机的一个运动轨迹？
这是我相机的一个运动轨迹。 那我相机，我把这个相机拿着，在这儿可以吧？ 这个相机就绕着这个球，这个圆儿进行一个运动？ 那这样的话，可以看一下相机运动的一个轨迹是什么样子的。
我是不是就可以以它为圆心？ ，最开始它在这儿？ 那这个点可能是 z 轴，可以看一下这个点到这个中心的距离是多少。 刚才设置的是多少？
看一下，设置的是二百？ 那也就是说，这里，这里，这里是二百？ 也就是说，整个半径是二百？ 那我就让这个球体进行运动，不不是球体，是我这个相机进行运动？
这是相机，相机进行运动，那就以二百文半径，以二百文半径，以圆心，这个一这一点圆心。 ，为圆心，然后进行一个圆儿的一个轨迹运动？ 那这样的话，这身上这个圆儿身上的每一个点，是不是就是我这个相机的一个位置？ 圆儿身上的每一个点就是我相机的一个位置。
那我就只需要去看一下这个圆儿身上每一个点的坐标怎么来求就可以了？ 那可以知道旋转的一个角度吧？ 这个角度我可以知道？ 例如这个角度是阿尔法或者D G，此处握一个D G。
在上面，我一个 D G 最开始让它为零，可以吧？ ，最开始为零。 那这个轴，来啊画一下。 俯视的话，这个轴整个横向的这个轴应该是什么轴？
应该是 x 轴？ 那纵向的这个轴，应该是 z 轴？ 来，这个轴是 z 轴，这是 z 轴，这是 x 轴，可以吧？ 那我这一点，这一点怎么来求？
是不是用这个半径？ 开可以做垂线？ 往这儿做垂线，然后旋转角度，你可以认为这个角为阿尔法角，也可以认为这个角是阿尔法角，都可以。 那我如果这个角是阿尔法角？
这个角如果是阿尔法角，就是这个D E G的话，那我这一点坐标怎么来求？ 这一点坐标是不是应该用半径乘以cos阿尔法是的x值，半径乘以sin阿尔法是它的y值？ 那来写一下吧，来set括号。 ，半径二百？
二百乘以一个 math 点 math 点，乘以一个多少一？ 这个角度？ 乘以一个 math 点 cosine 这个角度 cosine 括号，这个角度 deg 乘以 math 点 pi？ 除以一个一百八，注意一定要转换成派进制，派进制的一个数。
## 然后 y 轴？
y 轴自己随便写吧，y 轴就设为零，可以吧？
## 然后z轴是不是应该是二百乘以一个sin math点sin值sin？
来个d g乘以一个math点pi pi除以一个一百八？
## 然后这样的话，这是的相机的一个位置？
## 然后现在来看一下，刷新，刷新，现在好像这呃相机的位置好像进去了？
它进到的这个球体里面去了，那怎么办？ 我让这相机再往外移一点。 移动到五百的一个位置看一下，或者是五百的一个位置看一下，可能的球体半径太大了，是不是？ ，还是不行，是不是？
五百也不行，看一下，五百，改成二百回去，改成二百，还是改成二百，刷新一下，感觉这个位置变化了？ 现在的这个位置，刷新。 好像的这个位置变了，但是它的一个样式没有变？ 再接着，就是，还有一个问题是什么问题？
就是这个相机它的一个朝向，它的朝向也给它设一下。 那朝向我默认让它设置，我默认让它朝向这个零零这一点，可以吧？ Look at 零，OK吧？ 现在刷新一下，是不是可以了？
一直朝向的是零，它是不是就出现这样的一个效果了？
## 然后再接着，现在它
这个相机确实在旋转？ ，现在相机好像没有动？ 因为它的这个 D G 我没有加？
## 接下来让这个 D G 加等于一，是不是就可以了？
每次让它进行一个旋转就可以了。 这回来看，是不是进行旋转了？ 这回可以了吧？ 没什么问题？
OK 吧？ ，是不是这回我这个裁剪平面就参照的这个物体转了？ 其实真正实现的是不是相机进行运动？ 但是的视角是不是一直都是在相机这个位置？
是跟着相机动的。 那看到的这个物体是不是就在动？ 其实就是相对运动的一个问题，谁是参考系的一个问题？ 谁是参照物的一个问题？
谁是参照物的一个问题？ 现在是不是实现了这样的一个效果？ 那好，那这就是这个球体这样的一个旋转？ OK，那，补充这堂课就先到这儿，歇一会儿，然后下一堂课接着来讲一下的这个球体，不，再讲，接着来讲一下的这个这个材质的其他的属性。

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

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson6-clip.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
</head>
<body>
    <script src="./three.js"></script>
    <script>
        var scene = new THREE.Scene();
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.localClippingEnabled = true;
        document.body.appendChild(renderer.domElement);
        renderer.setClearColor(0xffffff);
        var camera = new THREE.OrthographicCamera(- window.innerWidth / 2, window.innerWidth / 2, window.innerHeight / 2, -window.innerHeight / 2, 10, 1000);
        camera.position.z = 500;
        var clipPlanes = [
            new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
            new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0),
            new THREE.Plane(new THREE.Vector3(0, -1, 0), 0),
        ];
        var group = new THREE.Group();

        function initGeometry() {
            for (var i = 0; i < 15; i++) {
                var geometry = new THREE.SphereBufferGeometry(i * 10, 32, 32);
                var material = new THREE.MeshBasicMaterial({
                    color: new THREE.Color(Math.random(), Math.random(), Math.random()),
                    clipIntersection: true,
                    clippingPlanes: clipPlanes,
                    side: THREE.DoubleSide,
                    opacity: ( Math.random() * 5 + 5 ) / 10,
                    transparent: true,
                    dithering: true,
                    visible: false,
                });
                var sphere = new THREE.Mesh(geometry, material);
                group.add(sphere);
            }
            scene.add(group);
        }
        initGeometry();
        var deg = 0;
        renderer.render(scene, camera);
        function animate() {
            requestAnimationFrame(animate);
            // group.rotation.y += 0.01;
            deg += 1;
            console.log(group.rotation);
            camera.lookAt(0, 0, 0);
            camera.position.set(200 * Math.cos(deg * Math.PI / 180), 0, 200 * Math.sin(deg * Math.PI / 180));
            renderer.render(scene, camera);   
        }

        animate();
    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson/lesson6-clip.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
</head>
<body>
    <script src="./three.js"></script>
    <script>
        var scene = new THREE.Scene();
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.localClippingEnabled = true;
        document.body.appendChild(renderer.domElement);
        renderer.setClearColor(0xffffff);
        var camera = new THREE.OrthographicCamera(- window.innerWidth / 2, window.innerWidth / 2, window.innerHeight / 2, -window.innerHeight / 2, 10, 1000);
        camera.position.z = 500;
        var clipPlanes = [
            new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
            new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0),
            new THREE.Plane(new THREE.Vector3(0, -1, 0), 0),
        ];
        var group = new THREE.Group();

        function initGeometry() {
            for (var i = 0; i < 15; i++) {
                var geometry = new THREE.SphereBufferGeometry(i * 10, 32, 32);
                var material = new THREE.MeshBasicMaterial({
                    color: new THREE.Color(Math.random(), Math.random(), Math.random()),
                    clipIntersection: true,
                    clippingPlanes: clipPlanes,
                    side: THREE.DoubleSide,
                    opacity: ( Math.random() * 5 + 5 ) / 10,
                    transparent: true,
                    dithering: true,
                    visible: false,
                });
                var sphere = new THREE.Mesh(geometry, material);
                group.add(sphere);
            }
            scene.add(group);
        }
        initGeometry();
        var deg = 0;
        renderer.render(scene, camera);
        function animate() {
            requestAnimationFrame(animate);
            // group.rotation.y += 0.01;
            deg += 1;
            console.log(group.rotation);
            camera.lookAt(0, 0, 0);
            camera.position.set(200 * Math.cos(deg * Math.PI / 180), 0, 200 * Math.sin(deg * Math.PI / 180));
            renderer.render(scene, camera);   
        }

        animate();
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

## 相关资料

- [three.s.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_three.s~4d4d3c62.pptx)
- [threejs-demo1.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-demo1~88378937.pptx)
- [threejs-geometry.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-geometry~4d0867ab.pptx)
- [threejs-light.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-light~1c34eaec.pptx)
- [threejs-metrial.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-metrial~148eb003.pptx)
- [threejs-texture.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-texture~c0370b25.pptx)

---

⬅️ 上一篇：[2-threejs之材质属性使用](6-2-threejs%E4%B9%8B%E6%9D%90%E8%B4%A8%E5%B1%9E%E6%80%A7%E4%BD%BF%E7%94%A8.md) ｜ 下一篇：[4-threejs之材质基类（二）](6-4-threejs%E4%B9%8B%E6%9D%90%E8%B4%A8%E5%9F%BA%E7%B1%BB%EF%BC%88%E4%BA%8C%EF%BC%89.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
