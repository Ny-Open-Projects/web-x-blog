# 2-threejs光源之平行光
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 8 分钟 ｜ **篇目**：1461 / 2037

**导语**：Three.js 光源第二课——**平行光 DirectionalLight**。先补镜面高光概念，再讲方向设置的一个大坑：**赋值不生效，要用 set 方法**。

## 本篇路线

- 镜面高光是什么
- 平行光的定义
- DirectionalLight 两参数
- 方向设置：set 才生效
- 光线叠加

## 正文

### 一、镜面高光

光源照射物体 → **镜面反射**进入人眼 → 物体上**最亮的那个点**就是高光（镜子反射图里那个亮斑）。它是「点」不是光。上一课的哑光材质**没有镜面高光**——每个位置光亮程度一样。

### 二、平行光

很多条**平行的光线**；**可以有方向**（不一定有）。环境光其实也是平行光的一种——光线平行但没有方向。

### 三、构造

```javascript
const dirLight = new THREE.DirectionalLight(0xffffff, 1);  // 颜色 + 强度
scene.add(dirLight);
```

默认方向**从上到下**——只有上半部分被照亮。

### 四、方向设置（大坑）

```javascript
dirLight.position = new THREE.Vector3(0, 0, 1);  // ❌ 赋值不生效！
dirLight.position.set(0, 0, 1);                  // ✅ set 方法才生效
```

打印确认：赋值后 position 仍是 (0,1,0)——设置失败；`position.set(x, y, z)` 修改分量成功。各方向示例：正面 (0,0,1)、右侧 (1,0,0)、左侧 (-1,0,0)、背面 -z、上方 (0,1,0)。

### 五、光线叠加

**所有光线都可叠加**：方向光白 + 环境光蓝 → 叠加色；方向光换红 → 正面红蓝叠加。现实中物体就是各种光线叠加后的效果。

## 本篇要点

- 镜面高光 = **反射到人眼的最亮点**（哑光材质没有）
- 平行光 = 平行光线、可有方向；环境光是无方向的平行光
- **DirectionalLight(颜色, 强度)**；默认从上照下
- 方向必须 **position.set(x,y,z)**——直接赋值 Vector3 不生效
- 光线叠加：方向光 + 环境光共存

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课主要来讲一下平行光。 那在讲平行光之前，我再解释一下什么是镜面高光。 可能上一堂课在讲镜面高光的时候，有没有听明白？ ，就是说上一堂课用的这个材质，他说这个啊一种非光泽表面的材质没有镜面高光，这镜面高光指的是什么？
在美学里面，高光它指的是这个光源一条一个光源照射到物体之后。 反射到人眼睛的时候，物体上最亮的那个点，可以看一下这个图。 你看这张图片，是不是就是在我一个，在我一个光源照射的一个面镜子的时候，它反射出来的这样的一个这样的一个物体？ 它身上是有一个很亮的点的？
管这样的一个这样的一个点，叫做高光。 那所谓的镜面高光是光。 所谓的镜面高光，就是说，一般来说，这样的一个高光点是通过这种镜面反射啊出来的，镜面反射出来的，所以，一般管它叫镜面高光，可以吧？ 那，注意需要注意的就是，这个镜面高光它不是光，而是反射到人眼睛当中的那个最亮的那个点，物体身上最亮的那个点，可以吧？
OK，那这个材质，这种材质，他说没有镜面高光，是不是？ 也就是说，这个材这种材质，每一个位置的，每一个位置上的一个光亮程度，它应该是一样的？ 每一个位置的光亮程度是一样的，它没有特别亮的那个点，没有唯一的一个特别亮的那个点，可以吧？ OK，那接下来就进入到的平行光的一个学习。
那平行光是什么光？ 上一堂课是不是也说了？ 平行光就很多条平行线。 ，直射的这种光？
你可以看一下这张图，这张图也是在我网在网上啊找到的，在网上找找到的，就是光束，这个光束你可以发现每一条光束它都是平行的？ 相互互相之间是平行关系的，这样的光称之为平行光。 那注意，平行光它是可以有方向，它是有方向的。 平行光它是有方向，可以有方向的，它是可以有方向的，并不是说它是一定有方向的。
可以有方向的光，啊的平行的光线？ 可以有方向的平行的光线，可以称之为平行光。 那像上一堂课讲的环境光，其实也是平行光的一种，只不过环境光它是没有方向的？ 它是没有方向的，但是它的一个光线也是平行的，它的光线也是平行的。
那这块儿我是不是可以再再简化一下？ 平行光就是平行的光线？ 很多条平行的光线，平行的光线。 那下面分析吧，来设置一下这种平行的光线。
可以想象一下平行光，平行光要打在一个物体上的话，平行的打在一个物体，是不是只能看到一面？ 另一面它应该是一个黑色的？ 那可以看一下，找一下这个平行光它怎么来设置，还是在灯光这一部分，叫 direct。 dire呃directiondirectional light directional light，然后这个构造函数也是一样的，需要传递两个参数，那这两个参数跟跟跟上一堂课环境光的两个参数是一样的。
第一个参数代表这个光的一个颜色，光的一个颜色； 第二参数光的一个强度，可以吧？ 那来设置一下，把它靠复制一下，然后把上一堂课那个环境光啊注视一下，可以吧？ 注视一下，把它拿过来。 可以吧？
## 然后可以看一下，现在我这设置的是 FFF，是白色的？
那下面分析现在的一个光线。 刷新，你发现你刷新完了只能看到上半部分？ 下面都是黑色的，那这样可能观察不清，怎么办？ 我可以把这个切切割的这一部分给它补全，可以吧？
我不让它切割了，然后让观察的更加清晰一点，好吧？ 把这个删一删，OK。 现在来看一下刷新。 ，你发现你就能看到上半部分？
## 然后这块儿，身体的一部分可能会有一点点颜色，但是这个颜色并不是很亮？
看到的一个样式，看到的一个颜色变化的颜色，就是在上面的？ 也就是说平行光，平行光它默认的方向呢是从上到下的，从上照射下来的，可以吧？ 那这个方向，我刚才说这个平行光可以设置方向？ 那也可以更修改它的一个方向，例如我希望的是从前往。
往里看，也就是沿着Z轴，就是人人怎么看？ 人应该是正面看，可以吧？ 人正面看，那这是正面看怎么来设置？ 就可以通过调用一个方法。
再往下来看，有一个position？ 可以通过position这个属性来设置。 那来设置一下吧。 position来，来给这个环境，给这个方平行光设置一个方向，direction light，direction。
light dot position,？ 可以通过 dot position 等于一个 vector 三，可以吧？ 这里面传零零一零零一代表的是啊 z轴这边这个方向？ 刷新一下，看一下有没有？
报错了？ 说 vector is not defined three点儿？ 少写了 three点儿js？
## 然后现在发现好像没有任何的一个效果？
可以看一下，打印一下这个 light。 看一下它的一个，看看一下它的一个位置是不是设置的这个位置？ Direction light，OK，刷新一下，它打印了。
## 然后可以看一下 position，position 是零一零，还是 Y 轴？
那也就是说设置没有设置上。 那看这种方式复值的方式设置不上，那怎么办？ 可以用调用方法的一个形式 set，啊 set。 看一下，有没有这个 size 这个参数？
可以看一下这个 position。 点进去看一下这个 position 怎么来设置？ Vector 它是 Vector，然后里面应该有一个 set 方法，我记得。 找一下，怎么设置这个？
如何设置这个坐标？ 是 set 这个方法吧？ 这是 set x y。 z，搜一下，set。
有这个方法？ 设置这个向该向量的x y z分量？ 那就设置一下吧，set零零一，然后下面分析。 ，刷新一下，这是不是出来了？
## 然后发现是不是它就是从正面看到的了，这个样的一个颜色
## 然后可以
切换一下，切换成左边看可以吧？ 这右边看可以吧？ 人在右边看，那是不是应该看到右侧的一个样式？ 可以让灯光照射右侧。
那照射右侧的话，这块呃z轴应该是零？ ，然后x轴为一？ 刷新，在右侧？
## 然后再来，在左侧，负一？
左侧负一，那里面？ 你可以看到，这现在可以看到左侧，然后里面，里面呢就是从从z轴的负方向看，可以吧？ 就是里面从页面往外看？ 那就应该看到背面？
背面的话，现在渲染到页面上的是正面的一个样式？ 那这样的话，背面是不是在后面了？ 那是不是也看不到的？ 那看到的也是背面这一部分，应该是还是黑色的？
平行光线是在背面？
## 然后在上面的话就是零一零？
那如果这样来设置？ 也就是在 Y Z 轴的上半部分？ 这一部分来来照射？ 那这样的话，上半部分你也能看到？
一个颜色，然后再来 X 轴也来一点，刷新，这边部分也会有？ ，那这就是这个光这个平行光，平行光它是有很多束平行的光线啊组成的，照射在的物体，然后反射出相应的一个光。 ，相应的一个样式？ 一个颜色，一个颜色能跟上吧？
这就是这个平行光。
## 然后的平行光，的所有的光线，不能说平行光和环境光，的所有的光线都是可以叠加使用的
像现在是有这个方向光？ 那如果我还想加一个这个环境光，可不可以？ 也是可以的。 你可以看一下我的环境光，例如我现在给它放在一个蓝色的一个光线的环境下，然后。
我的方向光还有一个白色的光，然后可以看一下刷新，你会发现变成这样颜色了，看到了吗？ 可以吧？
## 然后你看，如果我这个呃方向光再换个颜色，换成红色的，方向光换成红色的，刷新一下，你会发现有一点点，有的地方会有红色的？
我把这个方向改成零零一零零一，可以吧？ 正面，就看正面，来。 你可以你会发现它会有这个蓝色和红色的进行一个叠加的一个效果，看到了吗？ ，这就是光线叠加，光线叠加。
那正常生活当中看到的一些物体，是不是都是因为各种各种光线进行一个叠加的，进行叠加之后的一个效果？ ，这就是这个光线，这是平行光。 OK，那现在是不是已经学也了解了一下平行光那平行光是不是和这个环境光长得很像？ 很像，只不过它可以设置方向？
OK，那以上呢就是平行光的一个内容。
## 然后下一堂课会来说一下，再往下看一下还有什么光？
下一堂课会来说一下这个半球光，半球光。 那半球光是什么意思？ 下一堂课再来说，好吧？ 本堂课就。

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

## 相关资料

- [three.s.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_three.s~4d4d3c62.pptx)
- [threejs-demo1.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-demo1~88378937.pptx)
- [threejs-geometry.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-geometry~4d0867ab.pptx)
- [threejs-light.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-light~1c34eaec.pptx)
- [threejs-metrial.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-metrial~148eb003.pptx)
- [threejs-texture.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-texture~c0370b25.pptx)

---

⬅️ 上一篇：[1threejs光源之环境光](7-1threejs%E5%85%89%E6%BA%90%E4%B9%8B%E7%8E%AF%E5%A2%83%E5%85%89.md) ｜ 下一篇：[3-threejs光源之半球光](7-3-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E5%8D%8A%E7%90%83%E5%85%89.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
