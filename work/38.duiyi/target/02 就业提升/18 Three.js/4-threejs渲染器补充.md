# threejs渲染器补充
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 2 分钟 ｜ **篇目**：1452 / 2037

**导语**：同一个 Three.js 场景，把画布宽高从 HTML 属性改成 CSS 样式，画面突然变模糊——这不是玄学，而是 **CSS 像素与物理像素（设备像素比）** 没有对齐。解法一行：`renderer.setSize()`。

## 本篇路线

- 现象：HTML 属性设尺寸清晰，CSS 设尺寸模糊
- 原因：CSS 像素 ≠ 物理像素，CSS 不改变画布分辨率
- 解法：renderer.setSize 动态设置
- 验证：devicePixelRatio 与渲染器的像素比

## 正文

### 一、现象复现

- 在 HTML 里直接写 `<canvas width="500" height="500">`：画面清晰；改成 1000px 也清晰；
- 换成在 `<style>` 里用 CSS 设置同样宽高：**图形变模糊**。

### 二、原因：CSS 像素与物理像素

`canvas` 的绘制分辨率由它的 `width/height` **属性**决定（绘图缓冲的实际大小）；CSS 样式只决定它**显示时占多大**。用 CSS 把画布"拉大"，缓冲分辨率没变，等于把一张小图硬拉伸——模糊由此而来。这就是 CSS 像素与物理像素之间的转换问题：直接写 CSS 宽高不会触发任何分辨率转换。

### 三、解法：setSize 动态设置

在 JS 中通过渲染器设置画布尺寸，让分辨率与显示尺寸同步：

```javascript
renderer.setSize(1000, 1000);   // 同时更新画布属性与缓冲分辨率
```

设置后画面恢复清晰。

### 四、验证像素比

渲染器上可以取到设备像素比（CSS 像素与物理像素之比），它与 `window.devicePixelRatio` 一致：

```javascript
console.log(window.devicePixelRatio);            // 本机为 1
console.log(renderer.getPixelRatio());           // 同样为 1
```

在高 DPI 屏（比 > 1）上这个差异会被放大，因此**永远用 `setSize`（并可配合 `setPixelRatio`）来管理画布尺寸**，而不是 CSS。

## 本篇要点

- canvas 属性决定绘制分辨率，CSS 只决定显示大小——用 CSS 拉伸必然模糊
- `renderer.setSize(w, h)` 是唯一正确做法
- `renderer.getPixelRatio()` 与 `window.devicePixelRatio` 印证 CSS 像素/物理像素之比
- 高 DPI 屏幕上务必同时处理像素比

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来了解一下 geometry，就是这个几何体的一个问题。 我上一堂课已经讲完了这个渲染器？ 渲染器过了一遍。 OK，那还是把拿上一堂课的代码，接着往下来看，可以吧？
下面分析上一堂课这代码的一个效果，是这样的。 上一堂课是不是直接把这个 canvas 写在了的 HTML 里面？
## 然后大小给它设置成了这个五百像素五百像素，对
那，给它放大吧，放大一点，看着是不是比较清晰？ 那可能有会发现，我这块如果要直接给它写成这个百分之百百分之百的话，或者是拿个一千像素吧，你看我给它写成一千像素，只成一千像素，刷新，这样没有什么任何的问题？ 但是，有可能会发现一个问题，什么问题？ 把这个不在行间里面去写这个宽高。
在的这个页面上，的 style 标签 style 标签里面来写这个样式，就是写的这个 CSS 样式。 可以会发现，这个样式是不一样了？ 有一点区别了。 什么区别？
是不是就是看到这个图形有点模糊了？ 那这是怎么回事？ 这就是它的一个分辨率的一个问题了，那就是分辨率的一个问题了。 那如果你想解决这样的一个问题怎么办？
就可以动态的自自，可以在。 这个JS里面动态的去设置这个画布的一个大小，可以吧？ 就通过这个 size size 这个方法啊来设置一下。 你看这样的话是不是就更加清晰了？
那这就是这个呃CSI像素和这个物理像素的一个一个这个转换的一个问题了。 因为如果你这样直接写这个宽高的话，它是不会给你进行啊任何的一个转换的，它的分辨率也不会进行转换的。 ，也可以，也可以在这里打印一下。 你可以看一下这个渲染器（Render），你可以看一下它的这个啊 Device。
可以看一下？ ，来看一下这个渲染器这部分。
## 然后它里面应该有一个属性吧？
就是上一堂课是不是学过一个属性？ ，是可以获取到这个比像素比的？ ，CSS像素和物理像素的一个比例。 可以找一下，在这儿？
可以调用一下这个方法？ 调用一下这个方法。 第二，第二，跟着V一下。 来获取一下，它的一个比例是多少？
刷新，这是一？
## 然后你可以看一下，我在这里面打印一下我这个比例，就是Window点Device VS E点S，也是一？
没有问题。 那你看，我如果这块不设置这个呃size的话，不设置size的话，再打印一下看一下，好像也是一样的？ 也是一样的，只不过里面的单位长度它有变化了，有一点区别了。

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

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson3.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>渲染器</title>
    <style>
        #oCanvas {
            /* margin: 0 auto; */
            /* width: 100%;
            height: 100%; */
            /* display: block; */
        }
    </style>
</head>
<body>
    <canvas id="oCanvas" height="500" width="500"></canvas>
    <span>skajdfasdf</span>
    <script src="./three.js"></script>
    <script>
         var oCanvas = document.getElementById('oCanvas')
        // 创建场景
        var scene = new THREE.Scene();
        // 创建相机   远景相机  和 正交相机
        var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 100, 1000);
        // var orgCamera = new THREE.OrthographicCamera(window.innerWidth / -2, window.innerWidth / 2, window.innerHeight / 2, window.innerHeight / -2, 100, 1000);
        // 渲染器 
        // 1. 放映的位置
        // 2. 分辨率
        // 3. 颜色通道
        // 4. 渲染的大小
        var renderer = new THREE.WebGLRenderer({
            canvas: oCanvas,
            antialias: true,
        });
        renderer.setPixelRatio(window.devicePixelRatio);
        console.log('===', renderer.compile(scene, camera), renderer.getPixelRatio())
        // renderer.setSize(window.innerWidth, window.innerHeight);
        // document.body.appendChild(renderer.domElement);
        // 创建几何体
        var geometry = new THREE.BoxGeometry( 100, 100, 100 );
        // 材质
        var material = new THREE.MeshBasicMaterial( {color: 0x0fff00} );
        var cube = new THREE.Mesh( geometry, material );
        scene.add(cube);
        camera.position.z = 950;
        camera.up.x = -1;
        camera.lookAt(0, 100, 0)
        console.log(camera)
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

**`frontend-threejs-master/frontend-threejs-master/lesson/lesson3.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>渲染器</title>
    <style>
        #oCanvas {
            /* margin: 0 auto; */
            /* width: 100%;
            height: 100%; */
            /* display: block; */
        }
    </style>
</head>
<body>
    <canvas id="oCanvas" height="500" width="500"></canvas>
    <span>skajdfasdf</span>
    <script src="./three.js"></script>
    <script>
         var oCanvas = document.getElementById('oCanvas')
        // 创建场景
        var scene = new THREE.Scene();
        // 创建相机   远景相机  和 正交相机
        var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 100, 1000);
        // var orgCamera = new THREE.OrthographicCamera(window.innerWidth / -2, window.innerWidth / 2, window.innerHeight / 2, window.innerHeight / -2, 100, 1000);
        // 渲染器 
        // 1. 放映的位置
        // 2. 分辨率
        // 3. 颜色通道
        // 4. 渲染的大小
        var renderer = new THREE.WebGLRenderer({
            canvas: oCanvas,
            antialias: true,
        });
        renderer.setPixelRatio(window.devicePixelRatio);
        console.log('===', renderer.compile(scene, camera), renderer.getPixelRatio())
        // renderer.setSize(window.innerWidth, window.innerHeight);
        // document.body.appendChild(renderer.domElement);
        // 创建几何体
        var geometry = new THREE.BoxGeometry( 100, 100, 100 );
        // 材质
        var material = new THREE.MeshBasicMaterial( {color: 0x0fff00} );
        var cube = new THREE.Mesh( geometry, material );
        scene.add(cube);
        camera.position.z = 950;
        camera.up.x = -1;
        camera.lookAt(0, 100, 0)
        console.log(camera)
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

⬅️ 上一篇：[threejs渲染器](4-threejs%E6%B8%B2%E6%9F%93%E5%99%A8.md) ｜ 下一篇：[1-three.js-几何体之Geometry](5-1-three.js-%E5%87%A0%E4%BD%95%E4%BD%93%E4%B9%8BGeometry.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
