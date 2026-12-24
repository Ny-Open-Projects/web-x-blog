# 1-webgl之数学向量
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 11 分钟 ｜ **篇目**：1441 / 2037

**导语**：WebGL 数学插播——**向量**：为后续旋转/平移/缩放铺路。重点吃透点乘的两个公式。

## 本篇路线

- 向量与标量
- 加减法与坐标运算
- 模与标量乘除
- 点乘：坐标式与模长式
- 几何意义：投影与夹角

## 正文

### 一、向量与标量

- **向量（矢量）= 有大小有方向的量**（记作 OA 加箭头）——生活中的速度（正负即方向）、加速度；
- **标量 = 无方向的量**（身高、体重、常数）。

### 二、加减法

- **加法**：和向量 = 第一向量起点指向第二向量终点（A→B→C）；不相连则**平移后用平行四边形法则或三角形法则**（首尾相接）；
- **减法**：两终点对齐，差向量 = **被减向量起点指向减向量起点**；
- **坐标运算**：对应分量加减——(x0±x1, y0±y1)。

### 三、模与标量乘除

- **模（大小）= 坐标平方和开根号**；
- 向量 **可**与标量乘除（每分量 ×÷ 系数）；**不能与标量加减**！

### 四、点乘（本课核心）

$$a \cdot b = x_0x_1 + y_0y_1 = |a|\,|b|\cos\theta$$

- 结果是一个**长度（标量）**，不是向量；
- **|a||b|cosθ** 的几何拆解：b·cosθ = b 在 a 方向上的分量 → 乘 |a| = **b 在 a 上的投影长度**。

### 五、几何意义

1. **投影**：b 在 a 上的投影长度；
2. **求夹角**：两公式相等 → 解出 **cosθ = a·b / (|a||b|)**——夹角可算（后续图形运算直接用）。

## 本篇要点

- 向量=大小+方向；标量=纯数值
- 加法（三角形/平行四边形法则）、减法（起点指向起点）
- **模 = 平方和开根号**；向量与标量只能乘除
- **点乘 = 分量乘积和 = |a||b|cosθ**（结果是长度）
- 几何意义：**投影 + 反推夹角**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课插播一个数学知识，就是在高中数学的时候学到的啊一些知识。 那第一个就是向量。 插播这个的一个原因，就是为了后面的课啊做一个铺垫，因为在后面在在绘制一些图形的时候，图形那些旋转、平移，或者是缩放，它都会用到一些。 数学相关的啊一些计算，所以，在这里先做一些铺垫，好吧？
那第一个知识点就是向量，就是向量。 那这个向量是什么？ ，很多是不是都知道，向量其实它就是一个有大小有方向的一个量？ 那也管它叫矢量。
什么叫有大小有方向？ 可以看一下这个图，右边的这个图，这个图它的横坐标是x轴，y轴。 那下面分析这条线。 这条线就OA这条线，它是不是有一个箭头？
这个箭头代表的是这个OA的一个方向。 那这个长度，OA这段距离是不是还有个长度？ 那这就是这个这个呃OA这条线段的一个长度。 那它既有长度又有方向，就管它叫做一个矢量，可以吧？
就管它叫做一个矢量，也可以给它也可以管它叫做一个向量？
## 然后怎么表示这样的一个向量？
就用通过这个 OA，看到了吗？ 直接写 OA，在上面画一个箭头就可以了。 由谁指向谁的这个方向在哪儿？ 能理解吧？
那是不是区别于之前所学的啊没有方向的这样的一个线段啊没有方向的这样的一个线段，又管它叫一个标量。 那没有线没有方向的一个线段怎么表示？ 是不是直接表示就是OA？ ，它就没有这个方向。
那这是这个向量的一个基本概念，基本概念比较简单？ 那这个向量它有什么用？ 这个向量有什么用？ ，可以想一下，日在日常生活当中，在描述一些速度的时候，是不是有的时候会描述正负？
你这个速度是正的还是负的？ 那这个正的负的，它代表的就是的速度的一个方向？ 你是前进还是后退？ 那这就是速度一个方向。
那速度的大小是不是还要确定？ 你速度大的话，你跑就快？ 你速度小的话，你跑就慢？ ，那这个，速度其实就在日常生活中的这个速度，其实就是一个向量值，它就是一个矢量，矢量值。
那除了向，除了速度之外，还有什么？ 在日常生活中比较常见到的这个向量，还有加速度，加速度。
## 然后呃，除了加速度，如果要是哎，加速度是不是也有正负？
那速度如果是水平向右的，速度如果是水平向右的，那的加速度是不是可能向水，可能向左，也可能向右？ 那如果速度向左的话，速度向左的话，它是不是就是一个减速运动？ 那加速度是向右的话，它是不是就是加速运动？ ，那这是日常生活中映射到的，映射上的那标量，就是没有方向的这样的一个量。
映射到生活当中，它就相当于，就，就有一些像身高、体重，这些都是没有啊没有方向的啊这些量，都管它叫标量，可以吧？ 那这是的啊矢量和啊矢量和标量，那。 再接着往下，就来说一下向量的一些运算法则了。 那向量也是有运算的，就像走一段路？
你可能从A地走到B地，然后再走到C地？ 那，如果你要是从A地走到B地走到C地的话，那要计算你一个总路程，不能说总路程，是你这个最短路径的话，就是两个地之间的一个最短的路路线的话，是不是两点之间线段最短？ 那我是不是就可以？ 直接指向过来？
那这也管这个直接指向过来，由起点第一个矢量的起点指向第二个矢量的终点，这个向量这条向量叫做和向量，叫做和向量。 ，这个也就是向量的一个加法。 那向量加法可以了解一下，就是从第一个向量的起点指向第二个向量的一个终点。 能理解吧？
这就是和向量。 那可能有会问了，那我如果这两个向量不在一起，没有连在一起？ 我如果这两个向量是这样排列的？ ，这个b向量在这儿，这个b向量在这儿怎么办？
这个b向量在这儿怎么办？ ，在计算它的和向量的时候，会把它的起始位置，把这两个的起始位置放在放在一个图形当中去。 这个图形是一个平行四边形。 ，会把的向量进行一个平移，可以吧？
你平移之后，你平移到这儿之后，再计算它的一个向量的和。 那还有一种方式，除了你给它啊平移过来这种方式之之外，还有一种方式什么？ 是可以用三角形法则。 什么是三角形法则？
其实就是构造出一个三角形，构造出一个三角形，然后让它的一个起始位置和终止位置，让它的起始位置和终止位置。 ，这儿，三角形法则。 你看，这块就是一个三角形？ ，如果不画最开始它的一个位置的话，它就是一个三角形。
那其实构造出来的就是这样的一个三角形，看到了吗？
## 然后把它的箭头给它都指向了啊
其实所谓的三角形法则和平行四边形法则，它俩要实现的一个作用是一样的，都是想去找它的和向量或者是差向量。 那和向量的话，就是它的起起始。 这个点，第一个向量的终止位置和第二个向量的起始位置重合，这样的话，就可以计算出它的一个和向量。 那它的一个和向量，然后差向量？
差向量是，就两个向量之差。 两个向量之差怎么来做？ ，在这个几何图形上，在几何图形上，会把这两个向量它的一个终点指向同一个位置，然后做差的话，就由第一个，就是减数，这是减数，这是被减数吧。 是由第一个就是这个a向量它的一个啊起始位置指向b向量的一个起始位置，可以吧？
指向b向量的一个起始位置。 那这条啊这条线它就是的差向量，这条线就是的差向量。 OK，然后，在顶点里面，这个向量的和差怎么来计算？ 只需要把对应的顶点。
进行相加和相减就可以了。 ，像这个，如果a向量它的坐标是x零y零，b向量坐标是x一y一，那它俩的和向量它的坐标就是x零加x一，y零加y一。 那如果减法也是一样的，减法的话就是x零减x一，y零减y一了，可以吧？ 那这就是的向量的一个加减法运算，加减法运算。
那再接着往下。 向量，刚才是不是说向量有大小有方向？ 那它大小怎么来算？ 它大小是这个向量的坐标，坐标开坐标的平方和开根号，坐标的平方和开根号，这是这个向量的一个大小，可以吧？
向量的大小，那管向量的大小又叫模向量，向量的模又叫向量的模，又叫向量的模，OK。
## 然后再接着，加减法已经说完了，接下来来聊一下这个乘除法
那乘除法向量它是可以与标量相除的、相乘除的。 那标量是什么？ 标量其实就是具体的一个常数？ 具体一个常数。
那如果向量与的一个标量进行一个相乘的话，像第一个第一条，如果一个向量a向量它去乘一个二啊一个常数，那它的每一项它的坐标里面的每一项都会去乘以这个。 二都会去乘以这个系数，可以吧？ 那除法也是一样的，每一项都会去除以这个系数，可以吧？
## 然后再呃，然后注意一点就是的向量它是不可以与标量进行相加减的，向量不能与标量进行相加减，但是它可以与标量相乘除，可以吧？
OK，然后再接下来就是向量的向量与向量的一个乘法。 那向量与向量的乘法它有两种，这块儿只讲了一种，是。 在这个，在后面课里面会用到的一种，在这里先先讲一下。 那这种是点乘，这种方式叫做点乘。
可以看到这个乘号中间是用点儿的形式？ 那这个点儿乘它代表的是什么意思？ ，这个点儿乘其实还是一样的，就是这两个向量的一个乘积。 那这两个向量的乘积，它的坐标的一个乘积，看到了吗？
它坐标会进行相乘的。 如果a向量乘以b向量的话，的a向量和b向量的x值相乘，然后再加上。 a向量乘以b向量y值相乘，那它所求出来的其实是一个长度，能理解吧？ 它求出来是一个长度，并不是一个向量了。
通过这个向量与向量的一个点乘，你可以算出的，计算出的是长度，是一个长度。
## 然后点乘它还有一个
公式，这个公式上面刚才说的这个公式是与点啊对应相关的？ 那下面还有公式是与每一个向量它的模相关的，也就是向量的长度相关的。 那它的这个乘积，这个点乘它是怎么出现的？ ，它的这个模，它的这个模，不能说它的模是这个点乘a点乘b，它的模等于，这块儿应该写它的模等于a的向量乘以b的向量乘以一个cos西塔。
那这个cosine代表什么意思？ 此处画一个图，还是画一个坐标轴先。 我先画一个坐标轴，然后画一个a向量，再画一个b向量，可以吧？ 先画一个a向量，然后再画一个b向量，比如b向量在这儿。
## 然后我现在想计算的是a向量乘以b点儿乘b向量，那它计算出的这个值是什么？
是a呃，是这个三角形，可以看一下，a向量。 的模 a 向量模，也就是这个长度？
## 然后乘以 b 向量的模，它的长度，然后 cos 西塔，这个西塔是什么？
这个西塔是这个对应的这个夹角，这个夹角就两个向量的一个夹角。 那可以把前后给它连上，然后以上面这一点向下做垂线，向下做垂线，然后我给它用虚线表示出来。 可以看一下它这个到底代表的几何意义是什么？ cos 西塔是什么？
b 乘以，看一下。 这个b向量乘以cos西塔，cos西塔是这个角的cos值？ cos值是它比它？ 那也就是它乘以它乘以cos西塔，也就等于这个条边？
那这条边再去乘以a a向量的模，是不是也就是说，这个向量的一部分？ 这个向量的一部分它的一个长度，就说明它要计算的是这个长度，可以理解吧？ 那它这这个啊具体。 代表的是什么？
它其实具体代表的是这个要计算的是b向量，这个b向量在a向量身上的一个投影，可以吧？ b向量在a向量身上的一个投影值，那这就是这个点乘的一个几何意义，一个几何意义。 那除了这个它的一个几何意义是这个b向量在a向量上的投影之外，这个投影的长度，投影的长度之外，它还有一个几何意义。 是什么？
它是希望通过这个点击可以计算出它们的一个夹角，可以吧？ 可以计算出两个向量的一个夹角。 可以进行一个导导一下公式，它俩是不是就相等？ 这两个公式是不是就相等？
相等之后，这cos值它是不是就出来了？
## 然后这个夹角就可以计算了啊
那也就是说，这种向量与向量的点乘，可以计算出两个向量之间的一个夹角度。 夹角的一个度数，OK吧？ 那这也就是这个向量点乘的一个向量点乘的一个几何意义啊啊一个几何意义。 第一个我还是写一下吧。
第一个，第一个，求b向量在a向量身上的向量。 身上的投影，第二个几何意义是求两个向量的夹角？ 夹角，OK吧？ 那这就是向量，这里面就是向量。
那这个向量一般会在哪里用？ 在后续在学光照的时候，可以用到了，因为在学光照的时候，要计算的是这个光照的一个。 照进来的一个位置？ 照进来的这个夹，照进来光照与物体的一个夹角？
你要看它到底是照在物体上了，还是照在的物体的背面了？ 照在物体背面的话，就不显示颜色； 照在身上的话，再显示相应的一个颜色，是强度是亮啊还是暗？ 那这个就是，就可以通过向量的一个点乘来计算了，可以吧？ OK，那这个，具体就到后面。
具体在后面学光照的时候，我再来说，可以吧？ 那这里需要知道这个向量的啊这些方这些运算方法运算方式，可以吧？ OK，那本堂课就先到这儿，下一堂课来讲一下矩阵。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-webgl-master/frontend-webgl-master/prev/lesson3/index.html`**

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
        // uniform vec4 u_transform;
        // uniform float cosB, sinB;

        // uniform mat4 matrix;
        attribute float a_pointsize;
        void main() {
            gl_Position = a_position;
            gl_PointSize = a_pointsize;
            // gl_Position = a_position + u_transform;
            // gl_Position.x = a_position.x + u_transform.x;
            // gl_Position.y = a_position.y + u_transform.y;
            // gl_Position.z = a_position.z + u_transform.z;
            // gl_Position.w = a_position.w;
           //  gl_Position.x = a_position.x * cosB - a_position.y * sinB;
            // gl_Position.y = a_position.x * sinB + a_position.y * cosB;
            // gl_Position.z = a_position.z;
            // gl_Position.w = a_position.w;
            // gl_Position = matrix * a_position;
        }
    </script>
    <script type="notjs" id="fragment">
        /*
            片元着色器 ： 绘制颜色或者纹理的 —— 水彩的作用
        */
        precision mediump float;
        // varyings vec4 f_color

        void main() {
            gl_FragColor = vec4(0, 0, 0, 1.0);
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
        // var cosB = gl.getUniformLocation(program, 'cosB');
        // var sinB = gl.getUniformLocation(program, 'sinB');
        // var u_transform = gl.getUniformLocation(program, 'u_transform');
        // var u_matrix = gl.getUniformLocation(program, 'matrix');
        var a_pointsize = gl.getAttribLocation(program, 'a_pointsize');
        var positionBuffer = gl.createBuffer();
        var pointSizeBuffer = gl.createBuffer();
        var deg = 0.0;
       
       rotate();
       function rotate() {
           deg += 1;
           var deg1 = deg * Math.PI / 180.0;
           draw(deg1);
        //    requestAnimationFrame(rotate);
       }
       function draw (deg) {
          
        //    旋转
        // var cosB = Math.cos(deg);
        // var sinB = Math.sin(deg);
        // gl.uniformMatrix4fv(u_matrix, false, new Float32Array([
        //     cosB, sinB, 0, 0, 
        //     -sinB, cosB, 0, 0,
        //     0, 0, 1, 0,
        //     0, 0, 0, 1,
        // ]))
        // 平移
        // var Tx = -0.5, Ty = 0.0, Tz = 0.0;
        // gl.uniformMatrix4fv(u_matrix, false, new Float32Array([
        //     1, 0, 0, 0, 
        //     0, 1, 0, 0,
        //     0, 0, 1, 0,
        //     Tx, Ty, Tz, 1,
        // ]))
        // 缩放
        // var Sx = 0.5, Sy = 1.5, Sz = 1.0;
        // gl.uniformMatrix4fv(u_matrix, false, new Float32Array([
        //     Sx, 0, 0, 0, 
        //     0, Sy, 0, 0,
        //     0, 0, Sz, 0,
        //     0, 0, 0, 1,
        // ]))
        // gl.uniform1f(cosB, Math.cos(deg));
        // gl.uniform1f(sinB, Math.sin(deg));
        // var size = new Float32Array([
        //     10.0, 20.0, 30.0
        // ]);
        var positionArray = new Float32Array([
            0.0, 0, 0, 10.0,
            0, 0.5, 0, 40.0,
            0, 0, 0.5, 30.0,
        ]);
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        // gl.uniform4f(u_transform, 0.0, 0.0, 0.0, 1.0);
        gl.bufferData(gl.ARRAY_BUFFER, positionArray, gl.STATIC_DRAW);
        // size: 分量  （即起作用的量）  stride：每个点所有数据量 包含分量信息和额外点的信息
        // 如果缓冲区中只存在一种数据  如顶点坐标  stride 默认值为 0  即无意义  默认就是每位字节长度 * 点的分量数 
        // offset 分量从第几个开始计算 
        gl.vertexAttribPointer(a_position, 2, gl.FLOAT, true, 4 * 4, 4 * 1);
        gl.enableVertexAttribArray(a_position);
        gl.vertexAttribPointer(a_pointsize, 1, gl.FLOAT, false, 4 * 4, 4 * 3);
        gl.enableVertexAttribArray(a_pointsize);
        gl.drawArrays(gl.POINTS, 0, 3);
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

⬅️ 上一篇：[webgl之纹理](7-webgl%E4%B9%8B%E7%BA%B9%E7%90%86.md) ｜ 下一篇：[2-webgl之数学矩阵](8-2-webgl%E4%B9%8B%E6%95%B0%E5%AD%A6%E7%9F%A9%E9%98%B5.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
