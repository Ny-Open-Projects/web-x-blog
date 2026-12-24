# 4-threejs之材质基类（二）
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 10 分钟 ｜ **篇目**：1458 / 2037

**导语**：材质基类属性下半场——**map 纹理、depthTest 深度测试、opacity+transparent、dithering、visible**。

## 本篇路线

- map 纹理与 Live Server
- colorWrite 与颜色叠加
- depthTest 深度测试
- opacity 与 transparent
- dithering 与 visible

## 正文

### 一、map 纹理

```javascript
const texture = new THREE.TextureLoader().load("./texture/1.jpg");
const material = new THREE.MeshBasicMaterial({ map: texture });
```

**必须经 HTTP 服务器打开**（VS Code 的 **Live Server** 插件右键 Open with Live Server）——file:// 直接报安全策略错误：否则任何网页都能操作你本地文件。

### 二、colorWrite 与颜色叠加

- **colorWrite: false** = 不渲染颜色（color 和 map 都无意义了）；
- 同时设 color + map：**材质颜色与纹理颜色叠加**（绿色 × 贴图 = 绿色贴图）。

### 三、depthTest 深度测试

两面投影到二维重合时，**谁在上谁在下**——深度测试决定：**深度深的隐藏、浅的展示**（z=50 的三角形往页面外凸出所以在前）。

**depthTest: false** = 不检测 → **谁后渲染谁覆盖**（按绘制顺序压盖）。

### 四、opacity 与 transparent

```javascript
opacity: Math.random() * 5 + 5) / 10,   // 0.5~1
transparent: true,                       // 必须配合！
```

**opacity 必须搭配 transparent: true** 才生效。

### 五、dithering 与 visible

- **dithering: true**：颜色应用**抖动**消除条状外观——图形更圆润（默认 false）；
- **visible: false**：物体**不可见**——不是变黑也不是变白，换白色背景也看不见 = **透明的**。

polygonOffset（多边形偏移）用得少，用到再讲；fog 学雾时再说。

## 本篇要点

- 纹理：**TextureLoader().load + map**；**必须 Live Server**（file:// 安全策略）
- colorWrite:false 连 map 一起失效；color 与纹理**叠加**
- **depthTest**：深度判定前后；false = 后渲染者覆盖
- **opacity 必须 transparent:true**；dithering 消条带
- visible:false = 透明不可见

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

接着来讲这个材质的其他的属性。 刚才讲到了这个 clip？ 裁剪，已经讲完了。
## 接下来，然后下面分析这个 color right color right，代表的是渲染材质的一个颜色啊
可以这样，我材质是可以给它添加一些纹理的。 那我现在先加一个纹理，可以吧？ ，在哪个基础上？ 先再新建一个页面吧， lesson 六杠。
二点 html，然后新建一个这样的一个矩形，可以吧？ 把第一堂课的代码拿拿过来，Ctrl V一下，可以吧？ 第一堂课代码，然后把这个材质啊材质里面写一个写一个纹理，然后纹理的话纹理的啊添加纹理的这个属性呢啊是在材质后面加上在材质里面加上一个属性叫 map 这个属性，就是要添加一个。 一个图片，一个纹理，然后这个纹理也需要先，需要通过 loader 先加载这样的一个纹理图片，加载纹理图片怎么来加载？
是通过 three 点 j， three 点 js 里面的一个 trailer 啊 trailer，可以看一下，贴这呢 texture 啊 texture loader，看一下啊 texture loader 哪去了？ 这里 texture loader 来创建这样的一个纹理。
## 然后通过 load 方法可以加载每哪个纹理图片，哪个纹理图片可以吧？
把它写在这儿。
## 然后把图片拿过来，图片在这个当前目录下面有一个图片叫 texture 下面，然后把这个图片拿过来，重命名 copy 一下，把它拿过来可以吧？
## 然后把这个纹理图片就可以加载过来了
## 然后现在来看一下它的一个样式，右键打开，打开之后你发现没有任何的一个效果，然后
看一下，它又报错了，可以看一下。 控制台里面是应该有一个错误的，这个错误是说，这个没有找到这个源，这是为什么？ 这是因为拿啊加载纹理图片的时候是需要通过你的这个，通过你的服务器下面去请求这样的一个地址的，请求这样的一个图片的。 如果，如果你要是在文文件系统里面去取图片是不可以的，不可以的。
为什么不可以？ 这还是浏览器的一个安全策略的一个问题，安全策略。 那可以试想一下，如果可以去操作这个文件系统了，那百度，可以进入到百度的页面。 那是不是这个百度的这个网页，或者任何的一个网页，它都可以对当前你这台电脑里面的文件做任何的处理了？
我可以修改你的文件的系统里面的其他的文件？ 那这样的话很不安全，所以，所以这里面啊有一个浏览器安全的一个问题。 那如果想要去加载这个纹理图片怎么办？ 就需要在 这个 server 下面打开？
服服务下面打开，那怎么打开？ 在 VS Code 的里面，它有一个这个有一个插件叫这个 Live Server 这个插件，可以去下一下。 下完了之后，右键它就有一个 Open with Live Server，你就点一下，它就可以给你打开了，可以看到吧？
## 然后这回你看到的物体是不是就有这样的一个纹理了？
## 然后可以看一下我的纹理是什么样子的，是这样的一个颜色？
但是看到的是这样的一个绿的，这是为什么？ 这是因为，这里面。 是不是写了一个 color？ 看的纹，我这个材质里面是不是写了 color？
## 然后这个 color 的颜色是绿色？
那它就会把这个颜色，材质的颜色和的纹理的一个颜色，纹理图片的一个颜色进行一个叠加，可以吧？ 叠加显示出相应的一个颜色，这是这样的一个情况。 那如果你不想用这个纹理的颜色，不想用这个纹理的颜色怎么办？ ，不是不想用这个材质的颜色，不是纹理的颜色，不想用材质的颜色，就可以给它加上这个 color。
Right. We give it a color right.来个 force.下面分析，是不是就可以了？ 刷新，报错了是吗？ 看一下，是不是报错了？ 没报错。
刚错点 log，好像没有报错，是不是？ 下面分析，这怎么回事？ 它顶上写渲染材质的颜色，是否渲染材质的颜色？
## 然后嗯，如果为 force 的话，代表的是不渲染？
不渲染，那这个 map ，这个。 ，这个材质不，这个纹理，这个纹理它也属于材质的一个一部分。 纹理取的是纹理的每个像素的一个颜色值，可以吧？
## 然后与上面这个颜色进行结合
那我这块设置了一个 false，代表是不让它用？ 不让它用这个材质的一个颜色。 那这两个设置就没有任何的意义了？ ，这是这个。
那就可以不用去设置它，不用设置它，然后它俩都可以用？
## 然后再接着往下，还有个这个深度函数，深度函数还有深度测试
那深度测试其实就是为了使如果要是两个面啊两个面如果他们他们的这个样式，这映射到二维平面内的话，映射到二维平面内的话，两个面映射到二维平面内，那它可能是重合的一个关系？ 那谁在上谁在下？ 谁在上谁在下？ 它会根据这个深度测试进行一个。
检测，深度深的它会啊隐藏，深度深的会隐藏，然后深度浅的它会展示，可以吧？ 那如果加上这个，如果把它设置成 false，代表是不让它进行这样的一个深度检测的话，就是谁在后面，谁在后面，谁先渲染，谁谁渲染，谁在后面啊会覆盖前面的，就是后面后面写的这个样式会覆盖前面的这个图片啊图图像啊不是图片。 那这怎么测试一下？ 可以看一下这个，刚之前是不是有一个？
看一下，这个可以看一下这个，这个默认它是不是就是在前面会覆盖后面的？ 可以看，如果看一下的深度，我给它加上深度，现在是没有深度的？ 我给它加一个深度，例如我给第一个，我给第一个三角形，就是这个蓝色的三角形，加个深度。 刷新，看不到了？
右键审查一下，看没报错。 看一下为什么没审看不到了？ 刷新，来个五十吧，五十，可能深度太高了。 这回是不是可以了？
## 然后这回你发现深度高的，深度大的，在前面？
我这是五十是往出来了？ 那往就是往页面外面来了？ 往页面外面来了，它就会在这儿。 那如果给它加上，给它的一个材质。
加上这个，给它材质加上刚才的 deeps，control v 一下 deeps test 来个 force，代表是不进行深度检测的话。 看一下是不是就是谁后绘制的，它会覆盖在上面，看到吗？ 它会覆盖在上面，谁后绘制的，它会覆盖在上面。 那这就是深度检测的一个功能，就是说它会根据你的深度啊进行给你展示，进行啊给。
给页面渲染，OK吧？ 那这就是深度渲染，深度渲染。 如果你要给它置为false的话，代表是它没有深度，都没有深度。 那都没有深度的话，就是谁后渲染的？
谁在上面，可以吧？ OK，再接着往下，再接着往下就是fog，fog是否受雾影响？ ，这个，默认为true。 这个学到雾的时候，再来说吧，可以吧？
## 然后再往下，再往下就没有什么多说的了，没有什么多说的了
还有。 这个 opacity 我刚才也说了？ 它可以添加透明度的？ 那还是把之前这个球体给它加一个透明度吧。
每一个球体都给它加个透明度，可以吧？ opacity c i t y。 ，我让它的透明度 random ，乘以一个，乘以一个五，加上这零到五之间的数？ 零到五之间的数，然后再这样吧，零到五之间，我想让它是。
五到十之间数乘以五加五，可以吧？ 五到十之间，然后再除以一个，除以一个十，除以一个十，五到十之间除以十，零点五到一之间吧？ 零点五到一之间，然后要设置它的话，你必须要配合着 transparent 一起使用。 transparent 你要给它设置为 true，代表是可以使用透明度。
这回来看一下，不是这个，这个吧？ ，不是这个。 来看一下哪个？ 这个吗？
这个吧？ ，这回是不是还可以？ 有一点点透明，有一点点透明的颜色，可以吧？ ，样子还是这个样式，还是这个颜色，还是没有那么好看？
自己回去试一下，自己回去设设置一下，可以吧？ 再设置一个亮度，其实就好了。 OK，那这是这个这一部分？
## 然后还有这个多边形偏移，多边形偏移是否使用多边形偏移，这到底啥意思？
这个用到的时候再说吧，可以吧？ 这个偏移一般现在用的不是很多，现在用的不是很多。 用到的时候再过来说，可以吧？ 再接着往下，好像没有特别多用到的了。
再就是 side side 用的比较多，然后还有这个，这个怎么读的？ dashing 是这么读的吗？
## 然后给它设置一下，看一下它有什么作用？
给它设置成 true，它默认是啥值？ 默认是 false？ ，然后如果给它设置成 true 的话，代表的是颜色应用抖动。 以消除条状的一个外观？
看一下它有什么啊效果？ 刷新一下，感觉好像差异不大？ 但是其实它更圆圆润了，它更圆润了，它没有那种条形的框框了，它没有条形的那种框框了。 你可以自己去设一下，看一下。
## 然后还有什么值？
好像没有其他的。 还有 word word 和这个 visible visible，代表是否可见？ 是否可见就是如果你想看到这个物体的话，就可以给它设成处。 它默认其实就处，就是能看到这个物体。
那如果要给它设置成 false 的话，代表是看不到这个物体的。 你可以设置一下，你可以看一下。 给它设置一个 visible，在 B LE be false。 来看一下，是，不是这样。
刷新，看没了吧？ 是不是你看不到了？ 看不到了。 那看一下，它看不到，这是还是它看不到？
是它的颜色变为黑色了，还是变为白色了，还是变为透明色了？ 可以看一下。 我把这个背景的颜色给它制成。 白色，你再看一下，clear set clear color c o l o r 零零x f f f f f 都？
f？ 这个刷新一下，你看，你发现白色你也看不到？ 也就是说它变成透明的颜色了，透明的颜色了，就是你根本就看不到了，可以吧？ 那这是这个属性，在后面没有什么了。
## 然后，鸡肋里面的，这个
material基类里面的属性我已经过完了一遍？
## 然后自己回去试一试，用一用，可以吧？
## 然后下一堂课来讲一下，其他的这些材质常用的这些材质，可以吧？
OK，那本堂课就先。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson7-3.html`**

```markup


<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>半球光</title>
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
            renderer.setClearColor(0xffffff);
            document.body.appendChild(renderer.domElement);
            sphere = createSphereGeometry(10);
            scene.add(sphere);
            // var light = new THREE.AmbientLight( 0x0000ff, 1 ); // soft white light
            // console.log(light.isLight)
            // scene.add( light );
            // var directionalLight = new THREE.DirectionalLight( 0xff0000, 0.5 );
            // scene.add( directionalLight );
            // directionalLight.position.set(0, 0, 1);
            // console.log(directionalLight);
            var light = new THREE.HemisphereLight( 0xff0000, 0x00ff00, 1 );
            light.position.set(-1, 0, 0);
            scene.add( light );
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
                var material = new THREE.MeshLambertMaterial({
                    color: new THREE.Color().setHSL(Math.random(), 0.5, 0.5),
                    // clipIntersection: true,
                    // clippingPlanes : clipPlane,
                    side: THREE.DoubleSide,
                    // opacity: Math.random(),
                    // transparent: true,
                });
                // 将几何体和材质结合生成网格结构
                var sphere = new THREE.Mesh(sphereGeometry, material);
                // 将网格结构放置于场景中
                group.add(sphere);
            }
            return group;
        }
        
        // var sphereGeometry = new THREE.SphereBufferGeometry(10, 30, 30);
        
        // 动画效果
        function animate() {
            requestAnimationFrame(animate)
            // camera.position.z = camera.position.z % 100 + 50;
            // camera.position.x = camera.position.x % 
            camera.rotation.y += 0.1;
            // sphere.rotation.z += 0.1;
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

⬅️ 上一篇：[3-threejs之裁剪demo](6-3-threejs%E4%B9%8B%E8%A3%81%E5%89%AAdemo.md) ｜ 下一篇：[5-threejs之材质](6-5-threejs%E4%B9%8B%E6%9D%90%E8%B4%A8.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
