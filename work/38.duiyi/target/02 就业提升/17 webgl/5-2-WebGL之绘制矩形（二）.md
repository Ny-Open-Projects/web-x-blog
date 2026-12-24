# 2-WebGL之绘制矩形（二）
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 6 分钟 ｜ **篇目**：1436 / 2037

**导语**：上一节用两个独立三角形画矩形，本节补两种更优雅的方式——**三角形带（TRIANGLE_STRIP）**与**三角形扇（TRIANGLE_FAN）**，并复盘两类典型报错：API 名拼错、绘制类型写错。

## 本篇路线

- 三角形带：STRIP 复用公共边
- 三角形扇：FAN 由一点放射
- drawArrays 无索引绘制
- 两个踩坑实录

## 正文

### 一、三角形带（TRIANGLE_STRIP）

按顶点 0、1、2、3 绘制时，三角形带会产生一条**重复边**（第一、二个三角形共享一条边）。只需按**逆时针**顺序给出 4 个顶点，WebGL 自动滑窗组三角形：

```javascript
gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
// 组合方式：(0,1,2) → (1,2,3) 滑动复用边
```

### 二、三角形扇（TRIANGLE_FAN）

三角形扇由**一点出发**：第一个顶点作为扇心，与其余顶点两两相连成三角形。画矩形需要 6 个点——4 个角点 + **扇心（中心点）** + **回到起点的闭合点**：

```javascript
// 扇心 + 四角 + 回到起点闭合
gl.drawArrays(gl.TRIANGLE_FAN, 0, 6);
```

用 `drawArrays`（而非索引绘制的 drawElements）——因为没有重复顶点，用不到索引。

### 三、踩坑一：API 拼写

`drawArrays` 拼错时浏览器直接报 **xx is not a function**——WebGL API 名严格区分大小写拼写，报错第一反应应检查拼写。

### 四、踩坑二：绘制类型写错

顶点数量、坐标都对，画面却只出了局部三角形——检查 drawArrays 的**第一个参数**：`TRIANGLES` 与 `TRIANGLE_FAN` 写混是最常见的坑，类型决定顶点的组装规则。

## 本篇要点

- 矩形三种画法：两个独立 TRIANGLES / TRIANGLE_STRIP（4 点滑窗）/ TRIANGLE_FAN（6 点放射）
- STRIP 特征：相邻三角形**共享重复边**，逆时针给出即可
- FAN 特征：**第一个顶点是扇心**，需手动闭合（回到起点）
- 无重复顶点时用 drawArrays，不需要索引
- 两大报错排查位：API 拼写 / 绘制类型参数

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本小姐是对上一小姐的一个补充。 上一小姐是不是在绘制矩形的时候用了一个三角形？ 那其实还可以用这个三角形带或者三角形扇来实现这样的一个矩形。 那它们究竟怎么来实现？
再来看一下之前的那个三角形带的这个PPT，你可以看一下，对于顶点是一二三四五六的这样的一个顶啊这样的一个。 ，顶点来说，你要是通过三角形带的话，它可能会绘制成这样的一个效果，看到了吗？ 它是这样，会有一个重复的边，发现了吧？ 会有重复边，所以，只需要按照逆时针的顺序把这个重复边，给它写出来，是不是就可以了？
要绘绘制三角形的话，只需要v一、v二、v三、v四，把这四个值，拿过来，是不是就可以了？ 那就来试一下，来用一下。 那绘制两个三角形是不是就可以？ 那这两个三角形，每个三角形是不是跟这个顺序看一下？
这个顺序，这是零一，我这应该是零一二三，我是这样的这样的一个顺序，零一二三。 那这样的话，绘制的话，应该是按照逆时针的一个顺序？ 零一三？ 零零一二，零一二三，零一三是不是可以？
你也可以这样的，是不是也可以？ 零一二。 或零一二，然后这样，再来二，逆时针二一三？ 那刚才这个哦顺序是不是也可以？
零一二三零也是可以的。 你可以看一下，我给它改成啊三角形带叫这个strip？ strip穿穿过trip，你看它也是可以绘制出来的？
## 然后这个三角形扇也是一样的，三角形扇也是一样的
你可以看一下三角形扇是不是由一点出发？ 那如果由一点出发的话，是不是可以？ ，由一点出发，可以绘制几个三角形？ 可以这样，再来，我可以把这个矩形，把这个矩形再画一道？
再画一道，然后拉个颜色，可以吧？
## 然后这块可以隐藏出一个点，可以吧？
隐，隐式的出来一个点。 那这样的话，只需要，把这几个点拿过来，是不是就可以了？ 这个零一二三这块就叫四吧，可以吧？ 这块叫四。
那由一点出发，可以这个四在最开始？
## 然后零一二三为边儿？
那所有的哦点与这一点一相连，是不是就出来了？ 那。 就可以来实现一下，我就可以直接写这个点就可以了？ 直接写点就可以了。
那这样是几个点？ 一共是五个点？ 那这块儿，就可以再给它用这个draw锐的一种方式？ 因为现在用不到索引值了吧？
没有重复的点？ draw锐d r a w a r y s draw锐s点儿，传t r e。 N GL ES triangles，然后零，一共几个点？ 五个点？
## 然后再往上，来画一下啊
这五个点，把这个，我看一下，这里，这里改一下。 现在这是四个点？ 那应该是从第一个点出发？ 那第一个点可以看一下，在这儿？
那这个点的坐标是多少？ 可以算一下，这是五十，这是五十，一百五？ 中间这应该是一百。 那再写在最上面一百，一百，逗号，然后再接着一百。
## 然后下面分析，这是一百高，这是五十一百，那这应该是哦七十五？
七十五，可以吧？
## 然后颜色你可以自己设，零一零，可以吧？
随便设一个颜色，不使。 刷新一下，你发现不好使？ ，他告诉我，erase is not a function。 我是不是拼错了？
a r r a y，a r r a y s？ a y s，刷新。 ，这回你发现就是一个三角形？ 那要绘制的是一个什么？
是一个，是一个矩形？ 那矩形再来看，它应该有多少个点？ 它应该有多少个点？ 一，零一二三？
## 然后最后再转一圈，这边是不是也需要填充？
那最后到这个零？ 那所以，这块还需要再写一个点，这点有点少了。 这一点应该是零号那个点，是这个点？ 在这儿给它拿过来，然后这里是不是就是六个点了？
这回来看一下，刷新，你发现是这样的。
## 然后这样为什么？
可以再来捋一下，看一下。 我的一个位置，我可以把这个八分上面这块，注释掉，以防它对的一个影响？ OK，为什么现在是这样？ ，发现，看一下，我这是五十，五十在哪儿？
来看一下，五十这一点？
## 然后再拿过来五十一百这一点？
然后哦一百五一百这一点没问题。
## 然后一百五五十这一点没问题，是不是又多了一个？
我这块是什么？ 一百五五十，我看，好像哪里多了？ 重来！ 这是零七十五在这个位置？
## 然后五十这个位置，五十一百这个位置，一百五一百这个位置？
## 然后一百五十这个位置，然后再最后回到这个位置？
那要。 做的这个三角形带，再回过头来看一下这个三角形，三角形扇，三角形扇它是怎么来做的？ 它应该是第一个顶点？ 第一个顶点，你第二顶点连，然后每第一个顶点与所有的顶点都相连？
除了第一个顶点之外的点，那现在写的这是几个？ 现在写的应该是四个？ 那这写四个感觉没有什么问题？ 但是它现在绘制的，现在先绘制三个点，可以吧？
先绘制三个点，看一下这三个点它画成什么样子。 刷新，它是这一部分？
## 然后再画三个点，再画，再画，这是呃，这是三个点？
再加第一个，再加上一个，然后这是四。 看它画哪儿？ ，刷新，好像这个没有绘制？ 下面分析这个为什么没有绘制？
再重新的捋一下。 在这里，到哪儿了？ ，这里，五十一百五十一百这儿？
## 然后这面我绘完了，这面这个三角形我绘制完了
## 然后一百五一百五一百是这个？
那是不是也需要跟它相连？ 按这样一相连，它怎么没有绘制出来？ 可以看一下。 刷新，好像没有绘制出来？
为什么这个没有绘制出来？ 看一下，我这块顶点是不是写四个？ 这个顶点应该是几个？ 这个顶点应该是六个？
这来写个六，看一下。 这回，刷新，好像报错了？ 他说这个不够？ 因为这两个没有加上。
再来刷新，写六个好像也有点问题？ 一二三四，这应该是五个吧？ 五个点点还是六个点点？ 观察一下，一、二、三、四、五、六，六个没问题。
来，看一下到底哪里出？ 我这是不是绘制的是三角形？ 看到了吗？ 我这绘制的三角形，要用的是三角形扇？
那应该是范。 这回来看一下，刷新，这是不是出来了？ 刚才是把这个哦三角形改错了，这类型写错了。 那我是不是就又出现了一种，可以用这个三角形扇来实现这个矩形的一种方式？
一定要了解一下！ 那好，这就是对上一堂课的一个补充。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-webgl-master/frontend-webgl-master/prev/lesson3/triangle-color.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        #oCanvas {
            border: 1px solid #000;
        }
    
    </style>
</head>
<body>
    <canvas id="oCanvas" width="500" height="400"></canvas>
    <script type="notjs" id="vertex">
         /*
          顶点着色器 
         */
        attribute vec4 a_position;
        attribute vec4 a_color;
        varying vec4 v_Color;
        void main() {
            gl_Position = a_position;
            v_Color = a_color;
        }
    </script>
    <script type="notjs" id="fragment">
        /*
            片元着色器 ： 绘制颜色或者纹理的 —— 水彩的作用
        */
        precision mediump float;
        varying vec4 v_Color;

        void main() {
            gl_FragColor = v_Color;
        }

    </script>
    <script>
        var canvas = document.getElementById('oCanvas');
        var gl = canvas.getContext('webgl');
        if (!gl) {
            console.log('浏览器不兼容webgl');
        }

        var vertex = document.getElementById('vertex').innerText;
        var fragment = document.getElementById('fragment').innerText;

        // 顶点着色器 gl.VERTEX_SHADER   片元着色器 gl.FRAGMENT_SHADER;
        function createShader(gl, type, source) {
            var shader = gl.createShader(type);
            //  添加数据源
            gl.shaderSource(shader, source); 
            gl.compileShader(shader);

            var success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
            if (success) {
                return shader;
            }
            console.log(gl.getShaderInfoLog(shader));
        }

        var vertexShader = createShader(gl, gl.VERTEX_SHADER, vertex);
        var fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragment);

        function createProgram(gl, vertexShader, fragmentShader) {
            var program = gl.createProgram();
            gl.attachShader(program, vertexShader);
            gl.attachShader(program, fragmentShader);
            gl.linkProgram(program);
            var success = gl.getProgramParameter(program, gl.LINK_STATUS);
            if (success) {
                return program;
            }
            console.log(gl.getProgramInfoLog(program));
        }
        var program = createProgram(gl, vertexShader, fragmentShader);
        gl.useProgram(program);

        // gl.clearColor(0, 0, 0, 0.5);
        gl.clear(gl.COLOR_BUFFER_BIT);
        // 获取a_position 存储位置
        var a_position = gl.getAttribLocation(program, 'a_position');

        var a_color = gl.getAttribLocation(program, 'a_color');
        var positionBuffer = gl.createBuffer();
        var deg = 0.0;
       
       rotate();
       function rotate() {
           deg += 1;
           var deg1 = deg * Math.PI / 180.0;
           draw(deg1);
        //    requestAnimationFrame(rotate);
       }
       function draw (deg) {

        var positionArray = new Float32Array([
           0, 0.5, 1.0, 0, 0,
           -0.5, -0.5, 0, 1.0, 0,
           0.5, -0.5,  0, 0, 1.0
        ]);
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        // gl.uniform4f(u_transform, 0.0, 0.0, 0.0, 1.0);
        // console.log( positionArray.BYTES_PER_ELEMENT);
        var Fsize = positionArray.BYTES_PER_ELEMENT;
        console.log(Fsize)
        gl.bufferData(gl.ARRAY_BUFFER, positionArray, gl.STATIC_DRAW);
        // size: 分量  （即起作用的量）  stride：每个点所有数据量 包含分量信息和额外点的信息
        // 如果缓冲区中只存在一种数据  如顶点坐标  stride 默认值为 0  即无意义  默认就是每位字节长度 * 点的分量数 
        // offset 分量从第几个开始计算 
        gl.vertexAttribPointer(a_position, 2, gl.FLOAT, false, Fsize * 5, 0);
        gl.enableVertexAttribArray(a_position);
        gl.vertexAttribPointer(a_color, 3, gl.FLOAT, false, Fsize * 5, Fsize * 2);
        gl.enableVertexAttribArray(a_color);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
       }

    </script>
</body>
</html>
```

**`frontend-webgl-master/frontend-webgl-master/prev/lesson2-transform.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        canvas {
            border: 1px solid #000;
        }
    </style>
</head>
<body>
    <!-- 创建canvas -->
    <canvas id="oCanvas" width="500" height="400" ></canvas>
    <!-- 顶点着色器 -->
    <script type="notjs" id="vertex">
        attribute vec4 a_position;
        uniform mat4 u_matrix;
        void main() {
            // gl_Position = a_position;
            gl_Position = u_matrix * a_position;
            // gl_PointSize = 10.0;
        }
    </script>
    <script type="notjs" id="fragment">
        precision mediump float;
        void main() {
            gl_FragColor = vec4(0, 0, 0, 1.0);
        }

    </script>
    <script>
        var oCanvas = document.getElementById('oCanvas');
        // 获取webgl上下文对象
        var gl = oCanvas.getContext('webgl');
        if (!gl) {
            console.log('浏览器不支持webgl');
        }

        function createShader (gl, type, source) {
            var shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            var success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
            if (success) {
                return shader;
            }

            console.log(gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
        }
        var vertexStr = document.getElementById('vertex').innerText;
        var fragmentStr = document.getElementById('fragment').innerText;

        var vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexStr);
        var fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentStr);
        function createProgram(gl, vertexShader, fragmentShader) {
            var program = gl.createProgram();
            gl.attachShader(program, vertexShader);
            gl.attachShader(program, fragmentShader);
            gl.linkProgram(program);
            var success = gl.getProgramParameter(program, gl.LINK_STATUS);
            if (success) {
                return program;
            }
            console.log(gl.getProgramInfoLog(program))
        }
        var program = createProgram(gl, vertexShader, fragmentShader);
        var a_position = gl.getAttribLocation(program, 'a_position');
        var u_matrix = gl.getUniformLocation(program, 'u_matrix');
        var angle = 0.0;
        gl.useProgram(program);
        draw(0.0 * Math.PI / 180.0)
        function draw (deg) {
            var cosB = parseFloat(Math.cos(deg));
            var sinB = parseFloat(Math.sin(deg));
            console.log(cosB, sinB)
            // 旋转
            // var matrix = new Float32Array([
            //     cosB, sinB, 0.0, 0.0,
            //     -sinB, cosB, 0.0, 0.0,
            //     0.0, 0.0, 1.0, 0.0,
            //     0.0, 0.0, 0.0, 1.0
            // ]);
            // 平移
            var Tx = -0.0, Tz = 0.0, Ty = 0.0;
            var matrix = new Float32Array([
                1.0, 0.0, 0.0, 0.0,
                0.0, 1.0, 0.0, 0.0,
                0.0, 0.0, 1.0, 0.0,
                Tx, Ty, Tz, 1.0
            ])
            // 缩放
            // var Sx = 1.0, Sy = 2.0, Sz = 1.0;
            // var matrix = new Float32Array([
            //     Sx, 0.0, 0.0, 0.0,
            //     0.0, Sy, 0.0, 0.0,
            //     0.0, 0.0, Sz, 0.0,
            //     0.0, 0.0, 0.0, 1.0
            // ]);
            console.log(matrix)
            gl.uniformMatrix4fv(u_matrix, false, matrix);
            var pointBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
            gl.enableVertexAttribArray(a_position);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
                0.0, 0.0,
                0.5, 0.0,
                0.0, 0.5
            ]), gl.STATIC_DRAW);
            
            gl.vertexAttribPointer(a_position, 2, gl.FLOAT, false, 0, 0);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
    
    </script>
</body>
</html>
```

**`frontend-webgl-master/frontend-webgl-master/prev/lesson2-rotate.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        canvas {
            border: 1px solid #000;
        }
    </style>
</head>
<body>
    <!-- 创建canvas -->
    <canvas id="oCanvas" width="500" height="400" ></canvas>
    <!-- 顶点着色器 -->
    <script type="notjs" id="vertex">
        attribute vec4 a_position;
        uniform float u_CosB, u_SinB;
        void main() {
            // gl_Position = a_position;
            gl_Position.x = a_position.x * u_CosB - a_position.y * u_SinB;
            gl_Position.y = a_position.x * u_SinB + a_position.y * u_CosB;
            gl_Position.z = a_position.z;
            gl_Position.w = a_position.w;
            // gl_PointSize = 10.0;
        }
    </script>
    <script type="notjs" id="fragment">
        precision mediump float;
        void main() {
            gl_FragColor = vec4(0, 0, 0, 1.0);
        }

    </script>
    <script>
        var oCanvas = document.getElementById('oCanvas');
        // 获取webgl上下文对象
        var gl = oCanvas.getContext('webgl');
        if (!gl) {
            console.log('浏览器不支持webgl');
        }

        function createShader (gl, type, source) {
            var shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            var success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
            if (success) {
                return shader;
            }

            console.log(gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
        }
        var vertexStr = document.getElementById('vertex').innerText;
        var fragmentStr = document.getElementById('fragment').innerText;

        var vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexStr);
        var fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentStr);
        function createProgram(gl, vertexShader, fragmentShader) {
            var program = gl.createProgram();
            gl.attachShader(program, vertexShader);
            gl.attachShader(program, fragmentShader);
            gl.linkProgram(program);
            var success = gl.getProgramParameter(program, gl.LINK_STATUS);
            if (success) {
                return program;
            }
            console.log(gl.getProgramInfoLog(program))
        }
        var program = createProgram(gl, vertexShader, fragmentShader);
        var a_position = gl.getAttribLocation(program, 'a_position');
        var u_CosB = gl.getUniformLocation(program, 'u_CosB');
        var u_SinB = gl.getUniformLocation(program, 'u_SinB');
        var angle = 0.0;
        gl.useProgram(program);
        rotate()
        function rotate() {
            angle ++; 
            var deg = angle * ( Math.PI / 180.0 );
            draw(deg);
            console.log(deg)
            requestAnimationFrame(rotate);
        }
        function draw (deg) {
            var cosB = parseFloat(Math.cos(deg));
            var sinB = parseFloat(Math.sin(deg));
            console.log(cosB, sinB)
            gl.uniform1f(u_CosB, cosB);
            gl.uniform1f(u_SinB, sinB);
            var pointBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
            gl.enableVertexAttribArray(a_position);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
                0, 0,
                0.6, 0.5,
                0.4, 0.7,
            ]), gl.STATIC_DRAW);
            
            gl.vertexAttribPointer(a_position, 2, gl.FLOAT, false, 0, 0);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
    
    </script>
</body>
</html>
```

**`frontend-webgl-master/frontend-webgl-master/level-1/lesson2/rotate.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        #oCanvas {
            border: 1px solid #000;
        }
    
    </style>
</head>

<body>
    <canvas id="oCanvas" width="500" height="400"></canvas>
    <script type="notjs" id="vertex">
         /*
          顶点着色器 
         */
        attribute vec4 a_position;
        //uniform vec4 u_Translate;
       // uniform float Tx, Ty, Tz;
        // uniform float u_cosb,u_sinb;
        uniform mat4 u_rotateMetrix; 
        void main() {
            // [0, 0.5, 1, 0] 
            // gl_Position.x =  a_position.x * u_cosb - a_position.y * u_sinb;
            // gl_Position.y = a_position.x * u_sinb + a_position.y * u_cosb;
            // gl_Position.z = a_position.z;
            // gl_Position.w = a_position.w;
            gl_Position = u_rotateMetrix * a_position;
        }
    </script>
    <script type="notjs" id="fragment">
        /*
            片元着色器 ： 绘制颜色或者纹理的 —— 水彩的作用
        */
        precision mediump float;

        void main() {
            gl_FragColor = vec4(0, 0, 0, 1);
        }

    </script>
    <script>
        var canvas = document.getElementById('oCanvas');
        var gl = canvas.getContext('webgl');
        if (!gl) {
            console.log('浏览器不兼容webgl');
        }

        var vertex = document.getElementById('vertex').innerText;
        var fragment = document.getElementById('fragment').innerText;

        // 顶点着色器 gl.VERTEX_SHADER   片元着色器 gl.FRAGMENT_SHADER;
        function createShader(gl, type, source) {
            var shader = gl.createShader(type);
            //  添加数据源
            gl.shaderSource(shader, source);
            gl.compileShader(shader);

            var success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
            if (success) {
                return shader;
            }
            console.log(gl.getShaderInfoLog(shader));
        }

        var vertexShader = createShader(gl, gl.VERTEX_SHADER, vertex);
        var fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragment);

        function createProgram(gl, vertexShader, fragmentShader) {
            var program = gl.createProgram();
            gl.attachShader(program, vertexShader);
            gl.attachShader(program, fragmentShader);
            gl.linkProgram(program);
            var success = gl.getProgramParameter(program, gl.LINK_STATUS);
            if (success) {
                return program;
            }
            console.log(gl.getProgramInfoLog(program));
        }
        var program = createProgram(gl, vertexShader, fragmentShader);
        gl.useProgram(program);

        gl.clearColor(0, 0, 0, 0.5);
        gl.clear(gl.COLOR_BUFFER_BIT);
        // 获取a_position 存储位置
        var a_position = gl.getAttribLocation(program, 'a_position');
        var u_rotateMetrix = gl.getUniformLocation(program, 'u_rotateMetrix');
        var rotateDeg = 0;
      

        window.onkeydown = function(e) {
            switch(e.keyCode) {
                case 38:
                    rotateDeg += 1;
                    break;
                case 37:
                console.log('===37')
                break;
                case 39:
                console.log('===39')
                break; 
                case 40:
                    rotateDeg -= 1;
                break;
                default: 
                    break;
            }
            draw();
        }
        draw()
        // var u_cosb = gl.getUniformLocation(program, "u_cosb");
        // var u_sinb = gl.getUniformLocation(program, 'u_sinb');

        // console.log(sinb, cosb)
        // gl.uniform1f(u_cosb, cosb);
        // gl.uniform1f(u_sinb, sinb);
        // var u_Translate = gl.getUniformLocation(program, 'u_Translate');

        // gl.uniform4f(u_Translate, 0.5, -1.0, 1.0, 0);
       function draw() {
           console.log(rotateDeg)
        var sinb = Math.sin(rotateDeg * Math.PI / 180).toFixed(2);
        var cosb = Math.cos(rotateDeg * Math.PI / 180).toFixed(2);
        gl.uniformMatrix4fv(u_rotateMetrix, false, new Float32Array([
            cosb, sinb, 0, 0,
            -sinb, cosb, 0, 0,
            0, 0, 1, 0,
            0, 0, 0, 1
        ]));
        var positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
            0.0, 0.0, 0.0,
            0.5, 0.5, 0.0,
            0.0, 0.5, 0.0,
            0.0, 0.0, 0.0,
            0.5, 0.0, 0.0,
            0.5, 0.5, 0.0,
        ]), gl.STATIC_DRAW);

        gl.vertexAttribPointer(a_position, 3, gl.FLOAT, true, 0, 0);
        gl.enableVertexAttribArray(a_position);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
       }
 
    </script>
</body>

</html>
```

## 相关资料

- [WebGL编程指南.pdf](../../materials/frontend-webgl-master_frontend-webgl-master_WebGL%E7%BC%96%E7%A8%8B%E6%8C%87%E5%8D%97~80209e05.pdf)
- [webgl入门.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson1-%E6%A6%82%E5%BF%B5%E5%88%9D%E6%8E%A2_webgl%E5%85%A5%E9%97%A8~1c9f79e6.pptx)
- [webgl绘制2d图形.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson2-%E7%BB%98%E5%88%B6%E5%9B%BE%E5%BD%A2_webgl%E7%BB%98%E5%88%B62d%E5%9B%BE%E5%BD%A2~c88d8bce.pptx)
- [webgl-纹理.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson3-%E7%BA%B9%E7%90%86_lesson3-%E7%BA%B9%E7%90%86_webgl-%E7%BA%B9%E7%90%86~4261bbab.pptx)
- [webgl-纹理.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson3-%E7%BA%B9%E7%90%86_webgl-%E7%BA%B9%E7%90%86~1b79809b.pptx)
- [webgl-2d变换.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_webgl-2d%E5%8F%98%E6%8D%A2~6a99f530.pptx)
- [webgl-向量.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_webgl-%E5%90%91%E9%87%8F~bc244d69.pptx)
- [webgl-矩阵.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_webgl-%E7%9F%A9%E9%98%B5~87217e7c.pptx)
- [webgl-2d变换.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_webgl-2d%E5%8F%98%E6%8D%A2~899456f8.pptx)
- [webgl-2d变换.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_webgl-2d%E5%8F%98%E6%8D%A2~ac6d6d55.pptx)
- [webgl-向量.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_webgl-%E5%90%91%E9%87%8F~5146a3e5.pptx)
- [webgl-矩阵.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_webgl-%E7%9F%A9%E9%98%B5~24224796.pptx)
- [webgl-3d.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson5-%E7%AB%8B%E6%96%B9%E4%BD%93_lesson4-%E7%BB%98%E5%88%B6%E7%AB%8B%E6%96%B9%E4%BD%93_webgl-3d~5b713be2.pptx)
- [webgl-3d.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson5-%E7%AB%8B%E6%96%B9%E4%BD%93_webgl-3d~5cd0e966.pptx)
- [webgl-3d.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_3d_webgl-3d~9c4d105a.pptx)
- [webgl绘制2d图形.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_lesson1_webgl%E7%BB%98%E5%88%B62d%E5%9B%BE%E5%BD%A2~c2d966c5.pptx)
- [webgl-2d变换.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_lesson2_webgl-2d%E5%8F%98%E6%8D%A2~209c58c5.pptx)
- [webgl-矩阵.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_lesson2_webgl-%E7%9F%A9%E9%98%B5~30ba0b37.pptx)
- [webgl-纹理.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_lesson3_webgl-%E7%BA%B9%E7%90%86~6cd13c74.pptx)
- [webgl-纹理.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_prev_3d_webgl-%E7%BA%B9%E7%90%86~451dd7ed.pptx)
- [webgl-3d.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_prev_lesson3_webgl-3d~51b91a3f.pptx)
- [webgl-1.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_prev_webgl-1~0a272da5.pptx)
- [webgl-动画.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_webgl-%E5%8A%A8%E7%94%BB~0d32c16e.pptx)
- [webgl-坐标系统.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_webgl-%E5%9D%90%E6%A0%87%E7%B3%BB%E7%BB%9F~d0a1a528.pptx)

---

⬅️ 上一篇：[1WebGL之绘制矩形](5-1WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E7%9F%A9%E5%BD%A2.md) ｜ 下一篇：[1-WebGL之绘制圆](6-1-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E5%9C%86.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
