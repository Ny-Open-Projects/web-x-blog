# 3-webgl之图像缩放
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 4 分钟 ｜ **篇目**：1445 / 2037

**导语**：WebGL 变换第三式——**缩放**：每个坐标乘以对应轴的缩放比。矩阵形态是与平移不同——**纯对角矩阵**，无需第四列的位移分量。

## 本篇路线

- 缩放的数学形式：坐标 × 缩放比
- 对角矩阵的构造
- 从旋转版改造：只换矩阵与变量名
- uniform 传递

## 正文

### 一、数学形式

```text
x' = x × sx
y' = y × sy
z' = z × sz
```

x/y/z 各乘以自己的缩放比例——写成矩阵恰是一个**对角矩阵**（非对角线全 0）。

### 二、缩放矩阵

```glsl
// 顶点着色器中的缩放矩阵（沿各轴缩放比 sx/sy/sz）
uniform mat4 scaleMatrix;
gl_Position = scaleMatrix * vec4(aPosition, 1.0);
```

### 三、从旋转版改造

工程上直接复制旋转的例程改造，三处变化：

1. 文件名与标题改为"缩放"；
2. 删除旋转特有的无用代码；
3. 矩阵变量换成 `scaleMatrix`（填入对角缩放值），uniform 传递的也换成它。

改造后其余管线（缓冲区、着色器编译、绘制调用）完全不变——**WebGL 变换家族的代码结构是同一套**，变的只是矩阵内容。

## 本篇要点

- 缩放 = 对角矩阵 × 坐标，非对角全零
- 与平移（含位移分量）、旋转（三角函数填充）并列三大变换
- 复用旋转例程改三处：名称、矩阵内容、uniform 名
- 组合多个变换时按矩阵乘法顺序串联（后续篇）

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

接着来讲一下这个缩放。 缩放其实跟前面两个变化是一样的。 那缩放的话，就是把它的 x 轴、 y 轴、 z 轴进行一个按照一个缩放比进行一个缩放了？ 那它就是每一个坐标，去乘以一个相应的一个缩放比，是不是就可以了？
那这样的话，是不是就可以得出的每一个坐标点，最后变换之后的坐标点，它可以等于这个缩放的一个系数去乘以它。 的一个坐标？ x轴、y轴、z轴，然后缩放的一个比例，沿x轴缩放比例、y轴缩放比例、z轴缩放比例？ 那这样的话，也可以把它放在的矩阵当中？
那这样一映射之后，它的矩阵其实是这样子的，可以看到了吧？ 它是一个对角线一个矩阵，对角矩阵？ 那就可以进行一个传递这样的一个数据了？ 能传递这样的一个数据，那可以看一下来。
接着来写，这个是旋转？ 把在这写一下，把这旋转，然后再把这个旋转copy一个文件，改成control c control v一下，把它改成缩放，可以吧？ 缩放，然后把它打开一下，然后把没有用的代码就可以删一删？ 没有用的代码上面这个没有用？
OK。 这块儿，没有用，删掉，这都没有用了。 ，然后我把这个，把下面这个改成缩放的 scale matrix matrix，可以吧？
## 然后下面乘的是不是就是 scale matrix 了？
把上面这都可以删掉了，没有用了，可以吧？ 这是一个缩放的，缩放，写点注释，引号。 缩放，OK吧？
## 然后再接下来是不是就传递缩放的这个矩阵了？
那缩放矩阵刚才也看到了，需要啊每一个行每一个分量的一个缩放比？ 那x轴缩放一，那是不是代表不缩放？ y轴缩放零点五。 可以吧？
y轴缩放零点五，就相当于y缩小一半儿。 z轴，z轴不缩放，因为z轴你看不到。 那我就让x轴缩放，不是缩放比为一点五，一点五的话是不是扩大，扩大零点五倍？ 可以改试一下。
## 然后再把这个啊变量拿过来，应该是scale，把它俩是不是都没有了？
它俩没有，我就可以那个删掉了。
## 然后这块改成scale
Matrix skill matrix.然后这里面把这个也可以删掉了。
## 然后GL点uniform matrix TRX四FV？
四FV。
## 然后第一个是要存储的一个位置，第二个值force？
FA LI C。 第三个值，第三个值是这个啊一个数据了？ Float re行列这个。 类型化数组也是一样的，需要把它把这个矩阵进行一个行列变化？
按列主序的，那就一列往里传，也就是 s x 零？ 先是 s x s x 断号零，然后再接着呢零 y 零零？ 零 断号 s y 断号 断号 零零？
## 然后再接着啊零零 s z？
零零。 ，s z 号零，我怎么把这个键盘都给敲下来了？ 这按键都下来了！
## 然后最后一个是不是零一？
那也是一样，零一。
## 然后是不是就发现现在这个矩阵，看传入的这个数据，是不是和这个数据，和原来的这个矩阵是一样的？
那这也是对角矩阵。 管这种只对只有对角线上面有。 数的，这种矩阵，其他除了对角线之外的元素，它为零的这样的一个矩阵称为对角矩阵。 那对角矩阵它的一个这个，那转置对角矩阵的转置就等于它自己本身，可以吧？
那这是它的一个性质，这是它的一个性质。 那可以看一下它现在是否缩放了？ 刷新一下，啊不是这个，打开错了，重来，重新打开一下。 ，它是不是就变变化一样变形状了？
x轴是不是扩大了一半儿？ 扩大了一半儿，然后y轴，是不是缩小了一半儿？ ，这就是这个缩放，缩放是不是也比较简单？ 只要你把这个旋转弄明白了，缩放，还有这个缩放矩阵呐，像还有平移矩阵呐，是不是就更简单了？
所以，前面这个矩阵这块儿必须要弄明白，会经常用到这个矩阵的。 可以吧？ 那可能，有又会说了，如果我想先先缩放，然后再旋转，怎么办？ 我想让它有个复合的一个运算，怎么办？
就需要接着往下来了，接着往下来，往下来。 那既然又要讲一个新的东西了，就是这个平先平移再旋转，或者是其他的一些复合运算了，那再来一堂课来讲，可以吧？ 那。 本堂课就把这个缩放啊说完。
那现在是不是已经说完了？ 那这堂课就先到这儿，好吧？ 那下一堂课来说这个复合变换。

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

**`frontend-webgl-master/frontend-webgl-master/lesson4-图形变换/课堂代码/复合-2.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>绘制矩形变换</title>
</head>

<body>
    <canvas width="500" height="500" id="oCanvas"></canvas>
    <script type="notjs" id="vertex">
        /* 
            在三维坐标系上  A (X, Y, Z)
            在齐次坐标系中我们会使用 (X, Y, Z, W) 来表示这个顶点  
                                   (X, Y, Z, 0) 来表示向量
        */
        attribute vec4 a_position;
        attribute vec4 a_color;
        // 模型矩阵   用于模型变换
        uniform mat4 moduleMatrix;
        varying vec4 v_color;
        void main () {
            // 先平移再选转  先需要得到平移后的坐标
            // 再旋转
            gl_Position = moduleMatrix * a_position;
            v_color = a_color;
        }
    </script>
    <script type="notjs" id="fragment">
        precision mediump float;
        varying vec4 v_color;
        void main () {
            gl_FragColor = v_color;
        }
    </script>
    <script>
        var oCanvas = document.getElementById('oCanvas');
        var gl = oCanvas.getContext('webgl');
        if (!gl) {
            alert('浏览器不支持webgl');
        }

        // var str = ""
        // 创建着色器函数
        function createShader(gl, type, source) {
            var shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            var success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
            if (success) {
                return shader;
            }
            console.log(gl.getShaderInfoLog(shader));
        }

        var vetexStr = document.getElementById('vertex').innerText;
        var fragmentStr = document.getElementById('fragment').innerText;
        var vertexShader = createShader(gl, gl.VERTEX_SHADER, vetexStr);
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
            console.log(gl.getProgramInfoLog(shader));
        }
        var program = createProgram(gl, vertexShader, fragmentShader);
        console.log(program);
        gl.useProgram(program);


        var a_position = gl.getAttribLocation(program, "a_position");
        var pointsize = gl.getAttribLocation(program, "pointsize");
        var screenSize = gl.getUniformLocation(program, 'screenSize');
        var a_color = gl.getAttribLocation(program, "a_color");

        var a_Translate = gl.getUniformLocation(program, 'a_Translate');
        var scaleMatrix = gl.getUniformLocation(program, 'scaleMatrix');
        var moduleMatrix = gl.getUniformLocation(program, 'moduleMatrix');
        var deg = 45;
      
        var Tx = 0.5;
        var Ty = -0.5;
        var Tz = 0;
        var Sx = 0.5,
            Sy = 0.5,
            Sz = 1;
            // 需要传递到顶点着色器中的矩阵应该是 (rotateMatrix * tranlateMatrix)` = translateMatrix` * rotateMatrix`;
        var matrix = {
            translate: function (Tx, Ty, Tz) {
                return [ 1, 0, 0, 0,
                    0, 1, 0, 0,
                    0, 0, 1, 0,
                    Tx, Ty, Tz, 1
                    ];
            },
            rotatez: function (deg) {
                var cosb = Math.cos(deg * Math.PI / 180);
                var sinb = Math.sin(deg * Math.PI / 180);
                return [
                    cosb, sinb, 0, 0,
                    -sinb, cosb, 0, 0,
                    0, 0,  1 , 0,
                    0, 0, 0, 1,
                ];
            },
            multiply: function (a, b) {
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
                ];
            }
        }
        var rotateMatrix = matrix.rotatez(deg);
        var tranlateMatrix = matrix.translate(Tx, Ty, Tz);
        var resultMatrix = matrix.multiply(rotateMatrix, tranlateMatrix);
        gl.uniformMatrix4fv(moduleMatrix, false, new Float32Array(resultMatrix))
        gl.uniform2f(screenSize, oCanvas.width, oCanvas.height);
        // gl.vertexAttrib4f(a_color, 1, 0, 0, 1);
        var positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        var indexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);

        // function rotate () {
        //     deg ++;
        //     var cosb = Math.cos(deg * Math.PI / 180);
        //     var sinb = Math.sin(deg * Math.PI / 180);
        //     gl.uniformMatrix4fv(rotateMatrix, false, new Float32Array([
        //         cosb, sinb, 0, 0,
        //         -sinb, cosb, 0, 0,
        //         0, 0,  1 , 0,
        //         0, 0, 0, 1,
        //     ]));
        //     draw();
        // }
       
        function draw() {
            // 绑定缓冲区数据  
            // 第一个参数绑定的缓冲区  
            //  第二个参数 传入的数据（要求时强类型语言需要你用类型化数组转换一下） 
            // 第三个参数是绘制的方式一般为gl.STATIC_DRAW 表示不会频繁改变缓冲区中的数据（webgl会根据这个参数做一些优化处理）
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
                0, 0, 0,0, 1, 0,
                -0.5, 0.5, 0, 1, 0, 0,
                0.5, 0.5, 0, 0, 1, 0,
                0.5, -0.5,0, 0, 0, 1,
                -0.5, -0.5, 0,1, 1, 0,
                -0.5, 0.5, 0,1, 0, 0,
            ]), gl.STATIC_DRAW);
            // gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([
            //     0, 1, 2,
            //     2, 3, 0,
            // ]), gl.STATIC_DRAW);
            // 为变量分配数据  
            // 第一个参数是为哪个变量分配数据
            // 第二个参数是这个变量拥有数据的分量个数
            // 第三个参数是数据类型
            // 第四个参数是 如果是非浮点型数据是否将数据进行归一化  如果设置为true 数值类型字节大小在-128到127之间的数（BYTE）回转传承-1.0 到1.0之间，数值类型字节大小在0 到255之间的数（UNSIGNED_BYTE）变为0.0 到1.0之间，SHORT也是转换到-1.0 - 1.0之间，如果该值为false  则按照用户输入的数据处理。
            // 第四个参数说白了就是只有在第三个参数除了为FLOAT之外的（即为UNSIGNED_BYTE, SHORT, UNSIGNED_SHORT, INT, UNSIGNED_INT）时实用  
            // 第五个参数为两个顶点之间的字节数，也就是每个顶点的字节数，如果设置为0 则代表两个顶点之间字节数为 顶点数据分量 * 每个元素的字节数
            // 第六个参数为当前变量数据是从每个顶点数据的哪一位开始取
            gl.vertexAttribPointer(a_position, 3, gl.FLOAT, false, 4 * 6, 0);
            gl.vertexAttribPointer(a_color, 3, gl.FLOAT, false, 4 * 6, 4 * 3);
            // 启用这个位置数据
            gl.enableVertexAttribArray(a_position);
            gl.enableVertexAttribArray(a_color);
            // 绘制三角形
            // gl.drawElements(gl.TRIANGLE_STRIP, 6, gl.UNSIGNED_SHORT, 0);
            gl.drawArrays(gl.TRIANGLE_FAN, 0, 6);
        }

        draw()
        // rotate();
        // setInterval(function () {
        //     rotate()
        // }, 30);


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

⬅️ 上一篇：[2-webgl之图像旋转](9-2-webgl%E4%B9%8B%E5%9B%BE%E5%83%8F%E6%97%8B%E8%BD%AC.md) ｜ 下一篇：[4-webgl之复合变换（一）](9-4-webgl%E4%B9%8B%E5%A4%8D%E5%90%88%E5%8F%98%E6%8D%A2%EF%BC%88%E4%B8%80%EF%BC%89.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
