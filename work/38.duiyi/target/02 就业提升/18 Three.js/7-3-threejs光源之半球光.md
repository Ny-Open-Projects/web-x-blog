# 3-threejs光源之半球光
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 4 分钟 ｜ **篇目**：1462 / 2037

**导语**：Three.js 光源家族新成员——**半球光（HemisphereLight）**：光照颜色从**天空色渐变到地面色**，参数是两个颜色 + 一个强度。

## 本篇路线

- 定义：天空色到地面色的渐变
- 构造参数与平行光/环境光的差异
- 多视角观察：上方红、下方绿
- 属性与位置调整

## 正文

### 一、定义与参数

半球光的颜色**不是单一色**，而是从天空光颜色**渐变**到地面光颜色：

```javascript
var light = new THREE.HemisphereLight(0xff0000, 0x00ff00, 1);
// 天空色（红）→ 地面色（绿），强度 1
```

与平行光、环境光的参数不同——前两个参数是**两个颜色**。

### 二、多视角观察渐变

- 正面看球体：上半部分偏红、中间是红绿渐变；
- 把相机 y 设为 -50 从**下方**看：底部以**绿色**成分为主；
- 正面（y=0）看：红绿混合的中间过渡色，并非纯黑。

渐变的本质：物体表面各点按"天空方向 vs 地面方向"的朝向比例混合两种光色。

### 三、属性清单

| 属性/参数 | 含义 |
|---|---|
| 构造参数 1 | 天空发出的光颜色 |
| 构造参数 2 | 地面发出的光颜色 |
| 构造参数 3 | 光的强度 |
| `color` | 构造时传入的天空色 |
| `groundColor` | 地面色 |
| `position` | 光源位置——可改变"天空/地面"的方向 |

### 四、位置调整演示

把 `light.position.set(-1, 0, 0)` 后，"天空"变到左侧、"地面"变到右侧——渐变方向随之横置。半球光适合模拟**户外环境反射**（天空光照亮顶部、地面反光点亮底部）。

## 本篇要点

- 半球光 = 天空色 → 地面色渐变的环境光
- 参数：(skyColor, groundColor, intensity)
- position 可旋转"天空/地面"的方位
- 换球体观察比方块更直观

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来了解一下半球光。 半球光它的定义是光照的颜色从天空，到这个地面，它的颜色是不一样的，它是有一个渐变的一个过程的，它的光照颜色是从天空光线的颜色啊渐变到地面光线的颜色。 那可以试一下，可以看一下它俩的一个区别？ 这个半球光和这个平行光的一个区别。
## 然后呃可以看到这个半球光它是有一个渐变色的？
那我就应该知道一个起始的一个颜色。 起始的一个光照颜色，还有一个终止的一个光照颜色？ 所以，它的传递的参数前两个参数应该是两个颜色。 它的参数是不是和刚才那平行光还有这个环境光不一样了？
那也是把它copy过来，把它复制过来，然后把的之前的这些光线都给它注释一下，注释一下，然后来，放进去。
## 然后现在来看一下它的一个效果，刷新
你会发现它是有一个渐变的一个颜色的，看到了吗？ ，这样看可能没有任何的一个体会？ 我把这个颜色换一换，我改成红色渐变到一个绿色，或者红色渐变到一个蓝色，可以吧？ ff零零啊零ff零零，红色渐变到一个绿色？
刷新一下，你会发现上面是红色的？
## 然后有会说，为什么下面它是一个橘黄色的一个感觉？
它不像一个红色？ ，它不是一个红色的，所有的红色系的一个颜色？ 那这是为什么？ 这就是因为球体，就是这个半球光，半球光它是有渐变的，它是通过红色渐变到绿色的。
那现在看到的这一部分，中间身体的这一部分，它是渐变过来的。 而下边，可以改变一下它的一个视角的一个位置，看一下下边，那就可以想象得到。 地下的这一面的话，它应该是绿色的？ 可以设置一下，我可以把这个，把的这个位置设置成，y轴设成负的五十，负五十是不是在下面了？
我的相机就在下面看它。 那这样的话，可以会发现在这里它是一个绿色的？
## 然后上面中间还是一个渐变的一个颜色？
那这样的话，你可以你会发现，我这么看的话，我在下面看的话，这个颜色是不一样的？ 颜色会有一点点区别的，中间它都是渐变的，只不过你在下面看的话。 它绿色的成分会比较多一点，绿色光的一个成分会多一点。
## 然后在上面看的话，红色光的一个成分会多一点，可以吧？
那如果我这块不设置？ 不设置是不是在零那个位置，就正面？ 正面。 但是你现在发现它也不是一个纯的一个黑色？
它应该是一个红色和绿色这个渐变的一个颜色，它并不是黑色，OK吧？ 你会发现？ OK，然后，可能这样的话效果不是很明显。 我给它换成球体，可以看一下。
我给它换成球体，把球体拿了出来，换成球体，刷新一下。 你看换成球体是不是看的比较清晰了？ 由红色渐变到绿色？ 红色渐变到绿色，这就是这个半球光。
半球光它是一个渐变的一个颜色，可以吧？
## 然后可以了解一下半球光它的一些属性还有方法
下面分析这个半球光，它这块参数我已经说完了？ 它这些参数分别代表的是这个。 天空的颜色？ 上面的颜色，然后下边的一个颜色？
这是天空中发出的光线，地面中发发出的光线，它的一个颜色。
## 然后第三个参数代表是一个光的一个强度，然后它还有很多属性，你可以看一下，看一下比较有意义的属性，有哪个有意义的属性？
一个是 color？ color 是。 ，在构造函数构造时传递的天空发出的一个颜色？ Color是天空的一个颜色，然后Ground Color代表是地面的一个颜色，然后还有它的一个位置？
Position可以看一下，这个位置能不能设置，可以吧？ 下面分析设置这个位置能不能设置。 我让这个天空和，我让这个光照的一个位置改成从左到右的，可以吧？ 那从左到右应该是。
负一零零？ 负一零零，看一下好不好使？ Light，Ctrl V一下，Light。 OK，刷新一下，刷新，是不是也是可以的？
可以把天空放在左边，把那个，把的地面放在右面？ 它是这样子，是可以设置这个位置的？ OK吧？ 那以上，就是的这个半球光，半球光也是比较简单的？
OK。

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

**`frontend-threejs-master/frontend-threejs-master/lesson1/demo/index.html`**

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
   <script src="../three.js"></script>
   <script>
       var scene = new THREE.Scene();
    //    var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 1000);
       var renderer = new THREE.WebGLRenderer();
       renderer.setSize(window.innerWidth, window.innerHeight)
       document.body.appendChild(renderer.domElement);
   //     var geometry = new THREE.BoxGeometry(1, 1, 1);
   //     var material = new THREE.MeshBasicMaterial({ color: 0x00ff00});
   //  //    var cube = new THREE.Mesh(geometry, material);
   //  //    scene.add(cube);
    
   //  //     camera.position.z = 10;
       
   //  //     function animate() {
   //  //         requestAnimationFrame(animate);
   //  //         cube.rotation.x += 0.01;
   //  //         cube.rotation.y += 0.01;
   //  //         //
   //  //         renderer.render(scene, camera);
   //  //     }
   //  //     animate();
   //  // Create cube camera
   //      var cubeCamera = new THREE.CubeCamera( 1, 100000, 128 );
   //      scene.add( cubeCamera );

   //      // Create car
   //      var chromeMaterial = new THREE.MeshLambertMaterial( { color: 0xffffff, envMap: cubeCamera.renderTarget } );
   //      var car = new THREE.Mesh( geometry, chromeMaterial );
   //      scene.add( car );

   //      // Update the render target cube
   //      car.setVisible( false );
   //      cubeCamera.position.copy( car.position );
   //      cubeCamera.update( renderer, scene );

        // Render the scene
      //   car.setVisible( true );
      //   renderer.render( scene, camera );
      var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 1000);
      var geometry = new THREE.Geometry();
      console.log(camera)
      camera.position.z = 100;
      geometry.vertices.push(
         new THREE.Vector3( -10,  10, 0 ),
         new THREE.Vector3( -10, -10, 0 ),
         new THREE.Vector3(  10, -10, 0 )
      );
      var face = new THREE.Face3( 0, 1, 2 );
      face.vertexColors = [new THREE.Color(0xf00000), new THREE.Color(0x0000ff), new THREE.Color(0x00ff00)];
      geometry.faces.push(  face );
      console.log(geometry);
      var material = new THREE.MeshBasicMaterial({vertexColors: THREE.VertexColors})
      var cube = new THREE.Mesh(geometry, material);
      scene.add(cube)
      renderer.render( scene, camera );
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

⬅️ 上一篇：[2-threejs光源之平行光](7-2-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E5%B9%B3%E8%A1%8C%E5%85%89.md) ｜ 下一篇：[4-threejs光源之点光源](7-4-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E7%82%B9%E5%85%89%E6%BA%90.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
