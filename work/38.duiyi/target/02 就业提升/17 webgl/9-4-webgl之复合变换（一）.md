# 4-webgl之复合变换（一）
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 9 分钟 ｜ **篇目**：1446 / 2037

**导语**：WebGL 复合变换——**先平移再旋转**（左乘次序）+ 动态旋转验证旋转中心；再叠加缩放，引出**模型矩阵**概念。

## 本篇路线

- 复合次序：先平移后旋转
- 着色器实现
- 动态旋转找中心
- 叠加缩放
- 模型矩阵预告

## 正文

### 一、次序与左乘

先平移得到平移后坐标，再以**平移后的图形**为基准旋转。矩阵是**左乘**体系——所以旋转矩阵要**放在平移矩阵前面**：

```glsl
mat4 transform = u_rotateMatrix * u_translateMatrix;   // 左乘：先平移
gl_Position = transform * a_position;
```

### 二、着色器实现

顶点着色器里两个 uniform（平移矩阵 + 旋转矩阵），JS 端各自传值：平移 (-0.5, -0.5)、旋转 45°。

### 三、动态旋转找中心

为看清绕哪转，加 rotate 函数 + setInterval 让角度递增：图形**绕坐标轴原点（z 轴）旋转**——度数归零回到初始位置可验证：旋转中心就是 **WebGL 坐标系原点**。

### 四、叠加缩放

再加缩放矩阵（sx=sy=0.5，对角线取值）——次序自定（先缩放→再平移→再旋转），依次**左乘**排在前即可。setInterval 未计时间会转太快，注意节奏。

### 五、模型矩阵预告

多次变换都在着色器里算太重——利用**矩阵乘法结合律**：

$$R \times T \times S = M_{模型}$$

三个矩阵**先乘成一个模型矩阵**，着色器只需 `u_modelMatrix * a_position` 一次乘法。也可完全在 JS 里把顶点算好直接赋值——着色器更轻。

## 本篇要点

- 复合变换 = 多矩阵**左乘**叠加（后做的放前面）
- 先平移后旋转：`rotate * translate` 次序
- 旋转中心 = **坐标原点（z 轴）**
- 结合律：多个变换矩阵先乘成**模型矩阵**
- 也可在 JS 端预算顶点，着色器减负

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来了解一下这个复合运算。 那复合运算，来以一个为例，就是以这个先平移再旋转为例，可以吧？ 那如果先平移再旋转的话，是不是先进行一次平移？ 那先进行平移，我是不是就需要用到我这个平移矩阵去乘以的每一个每一个顶点的一个顶点坐标？
那这样的话，是不是通过先平移完了之后得到的啊平移完了之后的那个。 ，坐标，拿过来，然后再去乘以它的一个旋转的一个旋转矩阵？ 那应该怎么乘？ 是不是首先，然后这块有？
这块有这个文字，我就直接在这里写了。 先平移？ 先平移。 那平移之后，它会得到一个坐标点？
你就可以看一下这个图。 这个图可能这个点，这里面的点是我输入的这些点。 那我希望让它平移。 先平移，然后再旋转。
那可能先往右平移一部分？ 平移一部分，再往再旋转。 那旋转的话，是不是以这个基以以后面平移之后的这个顶点为基准，然后进行一个旋转的？ 所以，在平移的时候，要先进行平移？
那得到平移后的一个坐标？ 得到平移后的坐标。 坐标，那这个怎么得到？ 是不是就可以通过矩阵乘积？
通过矩阵的乘积，就可以计算出来？
## 然后最后，先平移，平移完了之后，是不是得到这个坐标？
## 然后再通过这个坐标，把这个坐标？
把这个坐标啊进行一个旋转？ 把这个图形啊得到的这个图形，平移后的图形进行一个旋转，那是不是就是以它为基础了？ 那以它为基础的话，之后它是在下面这个在旋转。 那旋转的话，是不是就需要用啊旋转矩阵去乘以这个平移后的一个坐标？
平移后的坐标。 那是不是就有想法了？ 怎么来写？ 是不是就可以在这个顶点着色器里面来实现？
可以来一个先平移，先。 先平移？ 这是先平移。 那来个 translate， r a t e， translate。
这样吧，我把这个代码还是保存一下，然后再再开一个，再复制一份儿，把这个旋转这个复制一份儿，可以吧？
## 然后改一下名，改成这个复合
OK，然后把它打开，就改这个代码，这里面代码。 ，这里面是不是应该有这个旋？ ，这里有平移？ 这有平移，然后把旋转也有？
这也有旋转。 那怎么办？ 我是不是先旋，先平移再旋转？ ，上面这块没有用的删掉！
先平移，写点注释，先先平移再旋转，那就先需要得到平移后的。 平移后的坐标点，坐标平移后的坐标，那得到平移后坐标是不是就是这个？ translate乘以a点，乘以呃position？ 乘以这个每个点的一个坐标？
## 然后再旋转？
## 接下来再旋转，那旋转的话，在这里旋转
那在这里旋转的话，是不是就需要把旋转的矩阵放在前面？ 左乘？ 你可以看到这里面计算的都是左乘的一个方式？ 所以，这里需要左乘这个旋转的一个矩阵？
那就把旋转矩阵放在前面？ 这样是不是就可以？
## 然后现在来看一下，我这里面有没有船？
这里面有船？ 平移，平移有船，旋转也有船，然后平移我是往左。 往左平移零点五？ 往下平移负零点五，然后旋转四十五度。
那这个旋转中心在哪儿？ ，可以看一下，再回过头来看一下这个旋转中心。 旋转中心它是按照零零点的，能理解吧？ 按照零零点。
看一下最后它的一个结果，是不是想的那种结果？ ，不是这个吧？ 来，重新打开一下。 ，你发现它是不是旋转了？
平移的话，它正常平移到一个位置。 先，先把这个旋转删掉。 你可以看到它的一个平移的一个位置。 平移的一个位置，刷新一下，平移是不是到这儿？
平移到这儿，然后旋转，它绕着哪儿旋转？ 可以看一下它绕着哪儿旋转？ 它最后刷新一下，发现它上去了？ 上去了，它为什么上去了？
它是不是绕着哪个轴旋转？ 可以看一下，回过头来再想一下，如果旋转的话，正常之前旋转的时候是按照哪个点进行旋转的？ 回过头来再看一下旋转这一部分。 在这儿，旋转每个点都绕着这个点，这个原点进行一个旋转？
中心点进行旋转，那它的旋转啊就是绕着这个中心点的，可以吧？ ，就是绕着这个中心点，然后，可以这样，我可以动态的去改变这个角度，然后让它去让观察一下它的旋转到底是怎么旋转的，可以吧？ 那动态改变的话，就需要把这个绘制，绘制的时候就需要动态的去传？ 那这样来个 rotate，来个 function，来个函数 rotate，可以吧？
## 然后里面传这个值
这里面传的是什么？ 我把这个cos beta这些全都拿过来。 我把这个d j放在这儿了，放在这儿，然后这里放在这儿，可以吧？
## 然后可以看一下，每次都执行一下这个rotate，然后我在这里面绘制一下，你可以看一下，把这个
OK，然后现在来先来看一下，刷新一下，没有任何的东西？ 先让它执行一下 rotate，R O T T E，执行 rotate，刷新，它已经旋转了？
## 然后，我再我看一下，我再执行一下 rotate ，好不好使？
不好使？ 因为这角度一直都是这个度数？
## 接下来要改变它的度数，我把这个 deg 加加
你可以看一下，然后每隔一段时间去执行它，可以吧？ set into i n t e r v a r function rotate。 OK，刷新一下，你看它绕着哪儿了吗？ 它绕着这个点？
那这个点是哪儿？ 可以看一下，这个点在哪儿？ 我先不让它旋转了。 我不让它旋转了，刷新一下，然后回到最初的这个点，不让它旋转的时候，那我就把这个度数改成零，可以吧？
改成零是不是它就没有旋转？ 那这个点是不是就这个点？ 这就是这 covers 的一个中心点。 你可以看一下，它是绕着 covers 的中心点进行一个旋转的，可以吧？
就是这个坐标轴的一个原点，坐标轴的一个中心点，能理解了吧？ 那也就是说，它的一个旋转，它的旋转是绕着啊坐标轴的一个圆心这个点，也就是 z 轴，绕着 z 轴进行旋转的？ 因为这块写的也是绕着 z 轴旋转的？ ，那这是啊旋转，这是先平移再旋转？
那如果再想加一个缩放？ 再想加个缩放？ 那加缩放也是不是还可以再接着往上加？ 你想旋转完了之后再缩放，还是先先平移再缩放？
这是不是取决于你？ 那可以这样。 来一个 MA T 四，再给它来个，这个缩放的一个矩阵。 缩放矩阵，那我就先让它缩放，然后再平移，然后再这个，然后再旋转，可以吧？
那就把它放在后面，是不是就可以了？ OK吧？ OK。
## 然后把这个缩放的也给它拿过来，把这儿，缩放的这儿没有是吗？
那这样吧，把它复制一下。 ，放到这儿，然后一会儿再，我把这个缩放的这个存储位置也给它拿过来，缩放的存储位置a杠a，我看一下，sc scale matrix？ OK，然后这块儿scale matrix，然后里面传的是不是应该是都是对角线上的值？ 零一，然后这块儿应该是sx sx sy sz？
## 然后声明一下，sx等于一，或者是零点五，零点五缩放吧，可以吧？
## 然后sy sy等于零点五，都让它缩放
sz等于一，sz等于一，可以吧？ 这回来看一下，刷新一下，它是不是缩放了？ 缩小了吧？
## 然后你可以让它进行一个旋转？
让它进行旋转。 刷新一下，是不是就绕着走了？ 绕着谁？ 还是中心点？
中心点，还是绕着中心点走的。 ，还挺好看，挺好看，有点快。 我没写时间，我没写时间。 这回是不是就慢一点了？
这个，这个就是这个复合这个。 变换复合变换，那复合变换，刚刚讲的这些方式是不是都是在着色器里面操作？ 着色器里面去改我的这个顶点的一个大小？ 顶点的一个位置，顶点一个位置，顶点坐标去修改它。
那其实，在做复合，在做复合的这种变换的时候，或者是单个变换的时候，一般来说还可以有一种方式，就是可以在的JS代码里面去实现。 ，把的顶点先计算出来，然后直接给它赋值就可以了。 那这样的话，会使的这个顶点着色器里面的这个计算更加简便简单一点，可以吧？ ，更加简单一点。
那它是怎么样的？ 可以这样，也可以把中间这一部分，在WebGL当中，把前面这些变换的这一部分，统组合这些一部分。 它不是可以有一个这个结合律？ 在这个矩阵运算里面，矩阵乘积里面是不是有个结合律？
那结合的话，它们仨是不是可以乘在一起？ 先乘完了之后，再去乘的这个每个点每个点的一个具体的坐标？ 那管这一部分的一个乘积叫做模型矩阵，能理解吧？ 把这一部分叫做一个模型矩阵。
那这个模型矩阵，也就现也就是确定这个矩阵的一个样式的？ 之前也说了，模型它是的矩阵的一个样式？ 所以，这个矩模型矩阵，可以确定这个矩阵的一个样式，它的一个位置？
## 然后，通过乘以这个顶点的一个位置，就可以计算出呃最终要计算的那个呃最最终要显示在页面上的那个顶点的一个位置了
可以吧？ ，这块可能会有一点乱，这块可能有点乱，但是不要紧，不要紧，去理解一下，可以吧？ 理解一下。 那好，那先这堂课就先说到这儿。
下一堂课，去来讲一下如何在 JS 里面去实现这样的一个选这样的一个模模型变换，能理解吧？ 模型变换。 那我所谓的模型变换就是前面这一部分？ 乘积。
那好，那本。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-webgl-master/frontend-webgl-master/level-1/lesson2/complex.html`**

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
        uniform mat4 u_matrix;
        uniform mat4 u_canvas;
        void main() {
            gl_Position =  u_canvas * u_matrix *  a_position;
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
        var u_matrix = gl.getUniformLocation(program, 'u_matrix');
        var u_canvas = gl.getUniformLocation(program, 'u_canvas');
        var rotateDeg = 0;

        var matrixChange = {
            position: function (width, height) {
                return [
                    2 / width, 0, 0, 0,
                    0, -2 / height, 0, 0,
                    0, 0, 1, 0,
                    -1, 1, 0, 1,
                ]
            },
            translate: function (tx, ty, tz) {
                return [1, 0, 0, 0,
                    0, 1, 0, 0,
                    0, 0, 1, 0,
                    tx, ty, tz, 1];
            },
            rotate: function (rotateDeg) {
                var sinb = Math.sin(rotateDeg * Math.PI / 180).toFixed(2);
                var cosb = Math.cos(rotateDeg * Math.PI / 180).toFixed(2);
                return [
                    cosb, sinb, 0, 0,
                    -sinb, cosb, 0, 0,
                    0, 0, 1, 0,
                    0, 0, 0, 1
                ];
            },
            scale: function (Sx, Sy, Sz) {
                return [
                    Sx, 0, 0, 0,
                    0, Sy, 0, 0,
                    0, 0, Sz, 0,
                    0, 0, 0, 1
                ]
            },



            matrixMultiply: function (a, b) {
                var a00 = a[0 * 4 + 0];
                var a01 = a[0 * 4 + 1];
                var a02 = a[0 * 4 + 2];
                var a03 = a[0 * 4 + 3];
                var a10 = a[1 * 4 + 0];
                var a11 = a[1 * 4 + 1];
                var a12 = a[1 * 4 + 2];
                var a13 = a[1 * 4 + 3];
                var a20 = a[2 * 4 + 0];
                var a21 = a[2 * 4 + 1];
                var a22 = a[2 * 4 + 2];
                var a23 = a[2 * 4 + 3];
                var a30 = a[3 * 4 + 0];
                var a31 = a[3 * 4 + 1];
                var a32 = a[3 * 4 + 2];
                var a33 = a[3 * 4 + 3];
                var b00 = b[0 * 4 + 0];
                var b01 = b[0 * 4 + 1];
                var b02 = b[0 * 4 + 2];
                var b03 = b[0 * 4 + 3];
                var b10 = b[1 * 4 + 0];
                var b11 = b[1 * 4 + 1];
                var b12 = b[1 * 4 + 2];
                var b13 = b[1 * 4 + 3];
                var b20 = b[2 * 4 + 0];
                var b21 = b[2 * 4 + 1];
                var b22 = b[2 * 4 + 2];
                var b23 = b[2 * 4 + 3];
                var b30 = b[3 * 4 + 0];
                var b31 = b[3 * 4 + 1];
                var b32 = b[3 * 4 + 2];
                var b33 = b[3 * 4 + 3];
                return [
                    a00 * b00 + a01 * b10 + a02 * b21 + a03 * b30,
                    a00 * b01 + a01 * b11 + a02 * b21 + a03 * b31,
                    a00 * b02 + a01 * b12 + a02 * b22 + a03 * b32,
                    a00 * b03 + a01 * b13 + a02 * b23 + a03 * b33,

                    a10 * b00 + a11 * b10 + a12 * b21 + a13 * b30,
                    a10 * b01 + a11 * b11 + a12 * b21 + a13 * b31,
                    a10 * b02 + a11 * b12 + a12 * b22 + a13 * b32,
                    a10 * b03 + a11 * b13 + a12 * b23 + a13 * b33,

                    a20 * b00 + a21 * b10 + a22 * b21 + a23 * b30,
                    a20 * b01 + a21 * b11 + a22 * b21 + a23 * b31,
                    a20 * b02 + a21 * b12 + a22 * b22 + a23 * b32,
                    a20 * b03 + a21 * b13 + a22 * b23 + a23 * b33,
                    
                    a30 * b00 + a31 * b10 + a32 * b21 + a33 * b30,
                    a30 * b01 + a31 * b11 + a32 * b21 + a33 * b31,
                    a30 * b02 + a31 * b12 + a32 * b22 + a33 * b32,
                    a30 * b03 + a31 * b13 + a32 * b23 + a33 * b33
                ];

            }
        }
        
        var deg = 0;
        function rotate() {
            deg += 1;
            draw(deg);
            requestAnimationFrame(rotate)
        }
        draw(deg);
        function draw(deg) {
            var Tx = 100.0, Ty = 0, Tz = 0;
            var Sx = 1, Sy = 0.5, Sz = 0;
            var rotateMatrix = matrixChange.rotate(deg);
            var translateMatrix = matrixChange.translate(Tx, Ty, Tz);
            var scaleMatrix = matrixChange.scale(Sx, Sy, Sz);
            var matrix = matrixChange.matrixMultiply(rotateMatrix, translateMatrix);
            matrix = matrixChange.matrixMultiply(scaleMatrix, matrix)
            gl.uniformMatrix4fv(u_canvas, false, new Float32Array(matrixChange.position(canvas.width, canvas.height)));
            gl.uniformMatrix4fv(u_matrix, false, new Float32Array(matrix));
            var positionBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
                50.0, 50.0, 0.0,
                100, 100, 0.0,
                50.0, 100, 0.0,
                50.0, 50.0, 0.0,
                100, 50.0, 0.0,
                100, 100, 0.0,
            ]), gl.STATIC_DRAW);

            gl.vertexAttribPointer(a_position, 3, gl.FLOAT, true, 0, 0);
            gl.enableVertexAttribArray(a_position);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
        }


    </script>
</body>

</html>
```

**`frontend-webgl-master/frontend-webgl-master/lesson4-图形变换/图形变换/complex.html`**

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
        uniform mat4 u_matrix;
        uniform mat4 u_canvas;
        void main() {
            gl_Position =  u_canvas * u_matrix *  a_position;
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
        var u_matrix = gl.getUniformLocation(program, 'u_matrix');
        var u_canvas = gl.getUniformLocation(program, 'u_canvas');
        var rotateDeg = 0;

        var matrixChange = {
            position: function (width, height) {
                return [
                    2 / width, 0, 0, 0,
                    0, -2 / height, 0, 0,
                    0, 0, 1, 0,
                    -1, 1, 0, 1,
                ]
            },
            translate: function (tx, ty, tz) {
                return [1, 0, 0, 0,
                    0, 1, 0, 0,
                    0, 0, 1, 0,
                    tx, ty, tz, 1];
            },
            rotate: function (rotateDeg) {
                var sinb = Math.sin(rotateDeg * Math.PI / 180).toFixed(2);
                var cosb = Math.cos(rotateDeg * Math.PI / 180).toFixed(2);
                return [
                    cosb, sinb, 0, 0,
                    -sinb, cosb, 0, 0,
                    0, 0, 1, 0,
                    0, 0, 0, 1
                ];
            },
            scale: function (Sx, Sy, Sz) {
                return [
                    Sx, 0, 0, 0,
                    0, Sy, 0, 0,
                    0, 0, Sz, 0,
                    0, 0, 0, 1
                ]
            },



            matrixMultiply: function (a, b) {
                var a00 = a[0 * 4 + 0];
                var a01 = a[0 * 4 + 1];
                var a02 = a[0 * 4 + 2];
                var a03 = a[0 * 4 + 3];
                var a10 = a[1 * 4 + 0];
                var a11 = a[1 * 4 + 1];
                var a12 = a[1 * 4 + 2];
                var a13 = a[1 * 4 + 3];
                var a20 = a[2 * 4 + 0];
                var a21 = a[2 * 4 + 1];
                var a22 = a[2 * 4 + 2];
                var a23 = a[2 * 4 + 3];
                var a30 = a[3 * 4 + 0];
                var a31 = a[3 * 4 + 1];
                var a32 = a[3 * 4 + 2];
                var a33 = a[3 * 4 + 3];
                var b00 = b[0 * 4 + 0];
                var b01 = b[0 * 4 + 1];
                var b02 = b[0 * 4 + 2];
                var b03 = b[0 * 4 + 3];
                var b10 = b[1 * 4 + 0];
                var b11 = b[1 * 4 + 1];
                var b12 = b[1 * 4 + 2];
                var b13 = b[1 * 4 + 3];
                var b20 = b[2 * 4 + 0];
                var b21 = b[2 * 4 + 1];
                var b22 = b[2 * 4 + 2];
                var b23 = b[2 * 4 + 3];
                var b30 = b[3 * 4 + 0];
                var b31 = b[3 * 4 + 1];
                var b32 = b[3 * 4 + 2];
                var b33 = b[3 * 4 + 3];
                return [
                    a00 * b00 + a01 * b10 + a02 * b21 + a03 * b30,
                    a00 * b01 + a01 * b11 + a02 * b21 + a03 * b31,
                    a00 * b02 + a01 * b12 + a02 * b22 + a03 * b32,
                    a00 * b03 + a01 * b13 + a02 * b23 + a03 * b33,

                    a10 * b00 + a11 * b10 + a12 * b21 + a13 * b30,
                    a10 * b01 + a11 * b11 + a12 * b21 + a13 * b31,
                    a10 * b02 + a11 * b12 + a12 * b22 + a13 * b32,
                    a10 * b03 + a11 * b13 + a12 * b23 + a13 * b33,

                    a20 * b00 + a21 * b10 + a22 * b21 + a23 * b30,
                    a20 * b01 + a21 * b11 + a22 * b21 + a23 * b31,
                    a20 * b02 + a21 * b12 + a22 * b22 + a23 * b32,
                    a20 * b03 + a21 * b13 + a22 * b23 + a23 * b33,
                    
                    a30 * b00 + a31 * b10 + a32 * b21 + a33 * b30,
                    a30 * b01 + a31 * b11 + a32 * b21 + a33 * b31,
                    a30 * b02 + a31 * b12 + a32 * b22 + a33 * b32,
                    a30 * b03 + a31 * b13 + a32 * b23 + a33 * b33
                ];

            }
        }
        
        var deg = 0;
        function rotate() {
            deg += 1;
            draw(deg);
            requestAnimationFrame(rotate)
        }
        draw(deg);
        function draw(deg) {
            var Tx = 100.0, Ty = 0, Tz = 0;
            var Sx = 1, Sy = 0.5, Sz = 0;
            var rotateMatrix = matrixChange.rotate(deg);
            var translateMatrix = matrixChange.translate(Tx, Ty, Tz);
            var scaleMatrix = matrixChange.scale(Sx, Sy, Sz);
            var matrix = matrixChange.matrixMultiply(rotateMatrix, translateMatrix);
            matrix = matrixChange.matrixMultiply(scaleMatrix, matrix)
            gl.uniformMatrix4fv(u_canvas, false, new Float32Array(matrixChange.position(canvas.width, canvas.height)));
            gl.uniformMatrix4fv(u_matrix, false, new Float32Array(matrix));
            var positionBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
                50.0, 50.0, 0.0,
                100, 100, 0.0,
                50.0, 100, 0.0,
                50.0, 50.0, 0.0,
                100, 50.0, 0.0,
                100, 100, 0.0,
            ]), gl.STATIC_DRAW);

            gl.vertexAttribPointer(a_position, 3, gl.FLOAT, true, 0, 0);
            gl.enableVertexAttribArray(a_position);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
        }


    </script>
</body>

</html>
```

**`frontend-webgl-master/frontend-webgl-master/level-1/lesson2/complex-lesson.html`**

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
        // uniform mat4 u_TranslateMetrix;
        // uniform mat4 u_rotateMetrix; 
        uniform mat4 u_matrix;
        void main() {
            //  rotateMatrix` * translateMatrix`  = (translateMatrix * rotateMatrix)`
            // u_rotateMetrix`  *    u_TranslateMetrix`   !=   u_TranslateMetrix * u_TranslateMetrix
            // u_matrix  = u_rotateMetrix * u_TranslateMetrix
            gl_Position = u_matrix * a_position;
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
        var u_TranslateMetrix = gl.getUniformLocation(program, "u_TranslateMetrix");
        var u_matrix = gl.getUniformLocation(program, "u_matrix");
        var Tx = 0.5, Ty = 0, Tz = 0;

        var  m3 = {
            translate: function (Tx, Ty, Tz) {
                return [
                    1.0, 0, 0, 0,
                    0, 1.0, 0, 0,
                    0, 0, 1.0, 0,
                    Tx, Ty, Tz, 1.0
                ];
            },
            rotatez: function (deg) {
                var sinb = Math.sin(deg * Math.PI / 180).toFixed(2);
                var cosb = Math.cos(deg * Math.PI / 180).toFixed(2);
                return [
                    cosb, sinb, 0, 0,
                    -sinb, cosb, 0, 0,
                    0, 0, 1, 0,
                    0, 0, 0, 1
                ];
            },
            scale: function (Sx, Sy, Sz) {
                return [
                    Sx, 0, 0, 0,
                    0, Sy, 0, 0,
                    0, 0, Sz, 0,
                    0, 0, 0, 1,
                ];
            },
            muliply: function (a, b) {
                var a00 = a[0 * 4 + 0];
                var a01 = a[0 * 4 + 1];
                var a02 = a[0 * 4 + 2];
                var a03 = a[0 * 4 + 3];
                var a10 = a[1 * 4 + 0];
                var a11 = a[1 * 4 + 1];
                var a12 = a[1 * 4 + 2];
                var a13 = a[1 * 4 + 3];
                var a20 = a[2 * 4 + 0];
                var a21 = a[2 * 4 + 1];
                var a22 = a[2 * 4 + 2];
                var a23 = a[2 * 4 + 3];
                var a30 = a[3 * 4 + 0];
                var a31 = a[3 * 4 + 1];
                var a32 = a[3 * 4 + 2];
                var a33 = a[3 * 4 + 3];
                var b00 = b[0 * 4 + 0];
                var b01 = b[0 * 4 + 1];
                var b02 = b[0 * 4 + 2];
                var b03 = b[0 * 4 + 3];
                var b10 = b[1 * 4 + 0];
                var b11 = b[1 * 4 + 1];
                var b12 = b[1 * 4 + 2];
                var b13 = b[1 * 4 + 3];
                var b20 = b[2 * 4 + 0];
                var b21 = b[2 * 4 + 1];
                var b22 = b[2 * 4 + 2];
                var b23 = b[2 * 4 + 3];
                var b30 = b[3 * 4 + 0];
                var b31 = b[3 * 4 + 1];
                var b32 = b[3 * 4 + 2];
                var b33 = b[3 * 4 + 3];



                return  [
                    a00 * b00 + a01 * b10 + a02 * b20 + a03 * b30,
                    a00 * b01 + a01 * b11 + a02 * b21 + a03 * b31,
                    a00 * b02 + a01 * b12 + a02 * b22 + a03 * b32,
                    a00 * b03 + a01 * b13 + a02 * b23 + a03 * b33,

                    a10 * b00 + a11 * b10 + a12 * b20 + a13 * b30,
                    a10 * b01 + a11 * b11 + a12 * b21 + a13 * b31,
                    a10 * b02 + a11 * b12 + a12 * b22 + a13 * b32,
                    a10 * b03 + a11 * b13 + a12 * b23 + a13 * b33,

                    a20 * b00 + a21 * b10 + a22 * b20 + a23 * b30,
                    a20 * b01 + a21 * b11 + a22 * b21 + a23 * b31,
                    a20 * b02 + a21 * b12 + a22 * b22 + a23 * b32,
                    a20 * b03 + a21 * b13 + a22 * b23 + a23 * b33,

                    a30 * b00 + a31 * b10 + a32 * b20 + a33 * b30,
                    a30 * b01 + a31 * b11 + a32 * b21 + a33 * b31,
                    a30 * b02 + a31 * b12 + a32 * b22 + a33 * b32,
                    a30 * b03 + a31 * b13 + a32 * b23 + a33 * b33,
                ]
            }
        }


        var translateMatrix = m3.translate(0.5, 0, 0);
        // gl.uniformMatrix4fv(u_TranslateMetrix, false, new Float32Array(m3.translate(0.5, 0, 0)));
        // 拿到顶点着色器中  矩阵转置变成  rotateMatrix` * translateMatrix`

        //  在js里面如果要实现 rotateMatrix` * translateMatrix` = （translateMatrix * rotateMartix）`
        var rotateDeg = 90;
        function rotate() {
            // rotateDeg += 1;
            draw(rotateDeg);
            requestAnimationFrame(rotate);
        }
        function draw (deg) {
            rotateDeg = deg ? deg : rotateDeg;
            var sinb = Math.sin(rotateDeg * Math.PI / 180).toFixed(2);
            var cosb = Math.cos(rotateDeg * Math.PI / 180).toFixed(2);
            var rotateMatrix = m3.rotatez(rotateDeg);
            var scaleMatrix = m3.scale(0.5, 1, 1);
            // translateMatrix * rotateMatrix
            // 在js里  先平移再旋转   谁先谁在前
            // 在顶点着色器里   县平移在旋转   谁先谁在后
            var matrix = m3.muliply(translateMatrix, rotateMatrix);
            matrix = m3.muliply(matrix, scaleMatrix)
            gl.uniformMatrix4fv(u_matrix, false, new Float32Array(matrix));
            var positionBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
                0.0, 0.0, 0.0,
                0.5, 0.5, 0.0,
                0.0, 0.5, 0.0,
                // 0.0, 0.0, 0.0,
                // 0.5, 0.0, 0.0,
                // 0.5, 0.5, 0.0,
            ]), gl.STATIC_DRAW);

            gl.vertexAttribPointer(a_position, 3, gl.FLOAT, true, 0, 0);
            gl.enableVertexAttribArray(a_position);
            gl.drawArrays(gl.TRIANGLES, 0, 3);

        }
       
 
    </script>
</body>

</html>
```

**`frontend-webgl-master/frontend-webgl-master/level-1/3d/complex-lesson.html`**（共 251 行，截取前 250 行）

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
        // uniform mat4 u_TranslateMetrix;
        // uniform mat4 u_rotateMetrix; 
        uniform mat4 u_matrix;
        varying vec4 v_color;
        attribute vec4 a_color;
        void main() {
            //  rotateMatrix` * translateMatrix`  = (translateMatrix * rotateMatrix)`
            // u_rotateMetrix`  *    u_TranslateMetrix`   !=   u_TranslateMetrix * u_TranslateMetrix
            // u_matrix  = u_rotateMetrix * u_TranslateMetrix
            gl_Position = u_matrix * a_position;
            v_color = a_color;
        }
    </script>
    <script type="notjs" id="fragment">
        /*
            片元着色器 ： 绘制颜色或者纹理的 —— 水彩的作用
        */
        precision mediump float;
        varying vec4 v_color;
        void main() {
            gl_FragColor = v_color;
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
        var u_TranslateMetrix = gl.getUniformLocation(program, "u_TranslateMetrix");
        var u_matrix = gl.getUniformLocation(program, "u_matrix");
        var a_color = gl.getAttribLocation(program, 'a_color');
        var Tx = 0.5, Ty = 0, Tz = 0;

        var m3 = {
            translate: function (Tx, Ty, Tz) {
                return [
                    1.0, 0, 0, 0,
                    0, 1.0, 0, 0,
                    0, 0, 1.0, 0,
                    Tx, Ty, Tz, 1.0
                ];
            },
            rotatez: function (deg) {
                var sinb = Math.sin(deg * Math.PI / 180).toFixed(2);
                var cosb = Math.cos(deg * Math.PI / 180).toFixed(2);
                return [
                    cosb, sinb, 0, 0,
                    -sinb, cosb, 0, 0,
                    0, 0, 1, 0,
                    0, 0, 0, 1
                ];
            },
            rotatex: function (deg) {
                var sinb = Math.sin(deg * Math.PI / 180).toFixed(2);
                var cosb = Math.cos(deg * Math.PI / 180).toFixed(2);
                return [
                    1, 0, 0, 0,
                    0, cosb, sinb, 0,
                    0, -sinb, cosb, 0,
                    0, 0, 0, 1
                ];
            },
            rotatey: function (deg) {
                var sinb = Math.sin(deg * Math.PI / 180).toFixed(2);
                var cosb = Math.cos(deg * Math.PI / 180).toFixed(2);
                return [
                    cosb, 0, -sinb, 0,
                    0, 1, 0, 0,
                    sinb, 0, cosb, 0,
                    0, 0, 0, 1
                ];
            },
            scale: function (Sx, Sy, Sz) {
                return [
                    Sx, 0, 0, 0,
                    0, Sy, 0, 0,
                    0, 0, Sz, 0,
                    0, 0, 0, 1,
                ];
            },
            muliply: function (a, b) {
                var a00 = a[0 * 4 + 0];
                var a01 = a[0 * 4 + 1];
                var a02 = a[0 * 4 + 2];
                var a03 = a[0 * 4 + 3];
                var a10 = a[1 * 4 + 0];
                var a11 = a[1 * 4 + 1];
                var a12 = a[1 * 4 + 2];
                var a13 = a[1 * 4 + 3];
                var a20 = a[2 * 4 + 0];
                var a21 = a[2 * 4 + 1];
                var a22 = a[2 * 4 + 2];
                var a23 = a[2 * 4 + 3];
                var a30 = a[3 * 4 + 0];
                var a31 = a[3 * 4 + 1];
                var a32 = a[3 * 4 + 2];
                var a33 = a[3 * 4 + 3];
                var b00 = b[0 * 4 + 0];
                var b01 = b[0 * 4 + 1];
                var b02 = b[0 * 4 + 2];
                var b03 = b[0 * 4 + 3];
                var b10 = b[1 * 4 + 0];
                var b11 = b[1 * 4 + 1];
                var b12 = b[1 * 4 + 2];
                var b13 = b[1 * 4 + 3];
                var b20 = b[2 * 4 + 0];
                var b21 = b[2 * 4 + 1];
                var b22 = b[2 * 4 + 2];
                var b23 = b[2 * 4 + 3];
                var b30 = b[3 * 4 + 0];
                var b31 = b[3 * 4 + 1];
                var b32 = b[3 * 4 + 2];
                var b33 = b[3 * 4 + 3];



                return [
                    a00 * b00 + a01 * b10 + a02 * b20 + a03 * b30,
                    a00 * b01 + a01 * b11 + a02 * b21 + a03 * b31,
                    a00 * b02 + a01 * b12 + a02 * b22 + a03 * b32,
                    a00 * b03 + a01 * b13 + a02 * b23 + a03 * b33,

                    a10 * b00 + a11 * b10 + a12 * b20 + a13 * b30,
                    a10 * b01 + a11 * b11 + a12 * b21 + a13 * b31,
                    a10 * b02 + a11 * b12 + a12 * b22 + a13 * b32,
                    a10 * b03 + a11 * b13 + a12 * b23 + a13 * b33,

                    a20 * b00 + a21 * b10 + a22 * b20 + a23 * b30,
                    a20 * b01 + a21 * b11 + a22 * b21 + a23 * b31,
                    a20 * b02 + a21 * b12 + a22 * b22 + a23 * b32,
                    a20 * b03 + a21 * b13 + a22 * b23 + a23 * b33,

                    a30 * b00 + a31 * b10 + a32 * b20 + a33 * b30,
                    a30 * b01 + a31 * b11 + a32 * b21 + a33 * b31,
                    a30 * b02 + a31 * b12 + a32 * b22 + a33 * b32,
                    a30 * b03 + a31 * b13 + a32 * b23 + a33 * b33,
                ]
            }
        }


        var translateMatrix = m3.translate(0, 0, 0);
        // gl.uniformMatrix4fv(u_TranslateMetrix, false, new Float32Array(m3.translate(0.5, 0, 0)));
        // 拿到顶点着色器中  矩阵转置变成  rotateMatrix` * translateMatrix`

        //  在js里面如果要实现 rotateMatrix` * translateMatrix` = （translateMatrix * rotateMartix）`
        var rotateDeg = 0;
        function rotate() {
            rotateDeg += 1;
            draw(rotateDeg);
            requestAnimationFrame(rotate);
        }
        function draw(deg) {
            rotateDeg = deg ? deg : rotateDeg;
            var sinb = Math.sin(rotateDeg * Math.PI / 180).toFixed(2);
            var cosb = Math.cos(rotateDeg * Math.PI / 180).toFixed(2);
            var rotateMatrix = m3.rotatey(rotateDeg);
            var scaleMatrix = m3.scale(1, 1, 1);
            // translateMatrix * rotateMatrix
            // 在js里  先平移再旋转   谁先谁在前
            // 在顶点着色器里   县平移在旋转   谁先谁在后
            var matrix = m3.muliply(translateMatrix, rotateMatrix);
            matrix = m3.muliply(matrix, scaleMatrix)
            gl.uniformMatrix4fv(u_matrix, false, new Float32Array(matrix));
            var positionBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
                // 0.0, 0.0, 0.0,
                // 0.5, 0.5, 0.0,
                // 0.0, 0.5, 0.0,
                // 0.0, 0.0, 0.0,
                // 0.5, 0.0, 0.0,
                // 0.5, 0.5, 0.0,
                // left column
                // left column front
                0, 0, 0,
                0.15, 0, 0,
                0, 0.75, 0,
                0, 0.75, 0,
                0.15, 0, 0,
                0.15, 0.75, 0,

…（源文件过长，已截断展示）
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

⬅️ 上一篇：[3-webgl之图像缩放](9-3-webgl%E4%B9%8B%E5%9B%BE%E5%83%8F%E7%BC%A9%E6%94%BE.md) ｜ 下一篇：[5-webgl之复合变换（二）](9-5-webgl%E4%B9%8B%E5%A4%8D%E5%90%88%E5%8F%98%E6%8D%A2%EF%BC%88%E4%BA%8C%EF%BC%89.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
