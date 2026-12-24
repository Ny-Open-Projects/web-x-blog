# webgl之片元着色器绘图流程
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 8 分钟 ｜ **篇目**：1439 / 2037

**导语**：WebGL 核心概念——**片元着色器的绘图流程**：图形装配 → 光栅化 → 逐像素着色 → 颜色缓冲区。讲纹理前必须吃透这条流水线。

## 本篇路线

- 从颜色到纹理
- 成像四步流程
- varying 与内插槽
- 颜色缓冲区
- 术语与延伸

## 正文

### 一、从颜色到纹理

之前给图形上的都是颜色（顶点各带颜色）；纹理 = **把颜色换成一张图片贴到图形上**。理解纹理前先搞清片元着色器的成像流程。

### 二、成像四步

1. **顶点着色器**：逐顶点处理坐标（每顶点一个点）；
2. **几何图形装配**：把顶点按绘制方式连接成图形（drawArrays 传 TRIANGLES 就装配成三角形，传三角形扇就按扇装配）；
3. **光栅化**：页面不能识别「图形」——把装配好的图形**转化成像素点**（只取出需要填充的像素，**不含颜色**）；
4. **执行片元着色器**：对每个像素执行颜色赋值语句 `gl_FragColor = v_color`——**逐像素逐一赋色**。

### 三、varying 与内插槽

颜色怎么来的？顶点着色器里每个顶点都有一份 color——通过 **varying v_color** 传入**内插槽**：

- 内插槽空间取决于图形光栅化后的**像素数量**（用多少像素就有多少份）；
- 装配 + 光栅化完成后，片元着色器**直接从内插槽取色**，不再回顶点着色器要数据。

### 四、颜色缓冲区

赋值完成后**不是直接渲染**——所有像素的颜色值先存入**颜色缓冲区**，再由缓冲区渲染到浏览器。

### 五、延伸

流程图（顶点着色器 → 装配 → 光栅化 → 片元着色器 → 缓冲区）回去自己看一遍。下一课：纹理坐标——图片上那么多像素点，怎么取色。

## 本篇要点

- 流水线：**顶点着色器 → 图形装配 → 光栅化 → 片元着色器 → 颜色缓冲区**
- 装配方式由 drawArrays 的绘制类型决定
- 光栅化只取**像素**不含颜色；着色在片元着色器逐像素进行
- varying 颜色存**内插槽**，容量=像素数
- 最终经**颜色缓冲区**渲染上屏

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来学习一下 Web GL 当中的纹理。 那什么是纹理？ 其实纹理，就相当于一个人的皮肤一样，就是给一个物体加上一层皮肤，能理解吧？ 那在之前在绘制图形的时候，是不是用的一些，我用的基本上都是这个颜色？
直接复制的颜色，可以看一下上一堂课的一个代码，上一堂课这个是一个矩形那个代码？ 可以。 简单的看一下上一堂课这个曲线代码，那我附上的是不是就是这个颜色？ 这个颜色是动态的放进去的？
动态的放进去的，每一个顶点的颜色都是不一样的。 在啊设置顶点信息的时候，把颜色也给它拿过来了？ OK，那主要就是来了解一下如何把的颜色换成一张图片，也就是用一张图片啊贴在这个图形身上，可以吧？ 那这是主要的一个内容。
那在真正的去讲这个纹理之前，先来了解一下片元着色器的一个成像的一个流程一个过程，可以吧？ 那片元着色器它到底是怎么执行的？ 它会分成几步。 它首先在顶点着色器当中拿到了一个顶点的一个坐标？
那顶点坐标，会把这个坐标都给它画出来？ 每一个顶。 顶点坐标，然后啊每一个顶点坐标画出来之后，它是一个点？ 一个坐标是一个点？
## 然后它会通过图形装配，把的坐标点，把顶点连接起来，它会按照嗯绘制的一个图形进行一个连接
那这里面它画的是一个三角形，那就是它在这个照 array 这里面传的应该是一个三角形 triangle，能理解吧？ 所以它才会出现这样的一个图形。 那如果你要是传递其他的，像这个叫哦穿钩扇？ 上一堂课用的是这个，这个叫什么三角形扇？
是三角形扇吧？ ，那就可以，那在这里绘制的时候，在图形装配的过程当中，它就会以这种三角形扇的一个形式，进行一个装配转化，可以吧？ 装配转化。
## 然后转化成这样的一个图形之后，页面上，页面上是不能识别图形的，但是它可以去找到每一个像素点？
## 然后，再通过，把这样的一个图形装配之后的一个图形，通过光深化，转化到像素点身上
也就是说，每一个，在这个图形，这个图形。 刚才通过这个图形装配之后得到的这个图形，它放在页面上的话，它应该放置的这个像素在哪儿？ 能理解吧？ 它的像素，它里面都包含了哪些像素点？
把这些像素点给你画上。 那这是通过光栅化之后得到的一个样式，能理解吧？ 那光栅化得到完这样的一个填充好的这样的一个图形之后，才真才会去。 ，真正的去执行片元着着色器里面的颜色复制的代码，可以吧？
那在这个光山化的过程当中，光山化这里面并没有进行这个颜色填充。 那这个颜色，每一个像素，只是把这个像素点给它取出来了？ 这些像素点，也就是说，这要绘制这样的一个图形，要用到这些像素点。 可以吧？
要渲染这些像素点，然后这些像素点怎么去渲染这个颜色？ 是根据片源着色器当中的这个颜色赋值语句来进行赋值颜色的，可以吧？ 那之前，在做这个这个矩形的时候，这里面赋值的，这里面赋值是不是每一个顶点的颜色都是不一样的？ 那每一个顶点颜色都不一样，它会怎么来赋？
它也是一样的，它会先通过这个。 ，先通过图形装配和光栅化的一个过程，把的这个图形转化成转化成的像素点，需要填充的一些像素点。
## 然后通过执行这样的一个语句，复制语句，看这里是不是有个呃复制语句？
颜色的一个复制语句，它通过拿到这个复制语句。 通过这个复制语句进行填充的颜色，然后这个复制语句它就会再往上去找？ 它就会再往上去找，就是当它执行到这个语句的时候，这个 v color 应该是已经存在这个着色器当中了？ 应该是已经存在着色器当中了。
## 然后在执行最后一句给它着色的时候，就直接给它拿过来就可以了，可以吧直接给它拿过来啊
那再。 深入的再去了解一下，这个图形装配和光山画的一个过程。 其实这张图就是我就是我刚才所说的这个流程，就是我刚才所说的一个流程。 只不过他把这个顶点着色器看啊顶点着色器和这个图形顶点着色器这一部分都给它拿出来画了？
那这个图回去自己看一下，可以吧？ 这个图回去看一下。
## 然后嗯
在执行完这个片元着色器里面的，赋值代码之后，赋值代码之后，并不是说直接把这个图形就渲染到页面上去了，而是说它通过这些赋值之后，它会把的颜色值每一个像素点的颜颜色值，它会存储到的颜色缓冲区当中去，可以吧？ 它会存储到的颜色缓冲区当中去，然后。 ，通过的颜色缓冲区再去渲染到的浏览器上去，是这样的一个过程，可以吧？ OK，那这就是这个片源着色器当中在绘制一个图形的时候它的一个过程，可以吧？
它的一个过程，那这个过程是需要了解的，好吧？ 是需要了解的。 OK，然后还需要了解的就是这个关键词不能说关键词，一个术语就是这个。 几何图形装配，几何图形装配这个术语，那这个术语其实就是把这些传进到顶点着色器当中的那些顶点，进行一个图形装配，形成一个图形，可以吧？
是这样的一个过程，就管它叫图形装配的一个过程。 OK吧？ 那这就是这个片元着色器。 以上就是片元着色器这一部分。
## 然后最后我再来说一下这个呃
颜色赋值的这个问题，刚才也看到，这里颜色赋值的时候，赋的这个值是从顶点着色器里面拿过来的一个数据？ 拿过来的一个数据。 那这个数据它是怎么过来的？ 它是怎么传过来的？
它是在顶点着色器当中，每次绘制是不是都是一个顶点？ 绘制一个顶点，一个顶点，然后每一个顶点它是不是都有一个 color 值？ 这个 color 值，它会把这个 color。 值，看它会把的 color 值顶点着色器当中的这个全局的 color 值去传递到光栅化当中去。
也就是说，当图形装配的时候，把这个顶点都连上了？ 但是，在图形装配之前，在图形装配之前，是不是应该是把每一个顶点的一些信息都已经赋值了？ 也就是在顶点着色器里面，做的就是把每一个顶点的。 位置还有顶点的颜色，都已经传入到这个缓冲区对象里去了？
## 然后缓冲区对象里面，在顶点着色器里面，就有两个变量，来接收这两个值，一个是位置，还有一个是颜色？
## 然后在这个颜色的过程中，在复制颜色的过程中，它会直接把颜色去放到的光栅化的内插槽当中去
这个内插槽它可能有很多个，很多，能理解吗？ 什么叫很多？ 就是。 这个内插槽可能有它的空间会有很多，因为这个它的空间会取决于你绘制出来的，绘制出来的这个图形所占的这个光栅化之后的这个像素点，能理解吧？
看这个像素，你用了多少个像素，它这里面就可能有多少个。
## 然后，它会啊把你每一次就是呃每一次在绘制一个顶点的时候，不都有一个颜色？
它都会给你放到这个内插槽里面去，可以吧？ 都会放在这里。
## 然后在你 所有的顶点都已经绘制，都已经拿过来之后，它是不是就通过图形装配来进行装配这样的一个图形？
## 然后通过图形装配，装配完图形之后，它会再去把这个图形转化成这个呃光山后的这样的一个呃像素的一个呃像素的一个形式？
那再去拿到这个像素，当。 当转化成这种像素的一个形式之后，拿到这个像素的一个形式的这样的一个图形，然后和内插槽里面所有的颜色啊一起，再去执行下面的一个代码，可以吧？ 一起再去执行下面的代码，就是片源着色器当中的啊这个赋值的一个操作，赋值的一个要操作。 那在这个赋值的时候，它就直接去内插槽当中去取这个，去取的。
颜色值了，可以吧？ 它会去在这个内插槽当中去取的颜色值，它就不用再去让的这个啊顶点着色器里面去拿了，可以吧？ 那这是这个，然后最后，最后赋完值之后，再把这个啊赋值之后，把这个图形放在这个颜色缓冲区当中去了，可以吧？
## 然后每一个像素，它是把每个像素都拿出来都复制一遍，就这个颜色都会拿进来复制一遍，可以吧？
那这是这个片源着色器。 它在渲染这个图形的一个过程，可以吧？ 那好，现在知道这个颜色它是怎么渲染的了？ 那接下来就来讲一下，纹理坐标。
那纹理的话，是不是也就是说把的颜色转化成一个图片了？ 那图片上，图片上是不是又有很多个像素点？ 那就可以去取它每一个像素点的一个颜色了吧？ 那这个纹理究竟怎么来？
怎么来使用？ 如何它是如何去取这个颜色的？ ，下一堂课再来来说，好吧？ 那休息一下。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-webgl-master/frontend-webgl-master/lesson3-纹理/lesson3-纹理/lesson1.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>绘制点</title>
</head>

<body>
    <canvas width="500" height="500" id="oCanvas"></canvas>
    <script type="notjs" id="vertex">
        attribute vec2 a_position;
        attribute vec4 a_color;
        uniform vec2 screenSize;
        varying vec4 v_color;
        attribute float pointsize;
        void main () {
            float x = a_position.x * 2.0 / screenSize.x  - 1.0;
            float y = 1.0 - (a_position.y * 2.0 / screenSize.y);
            gl_Position = vec4(x, y, 0, 1);
            gl_PointSize = pointsize;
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
        gl.uniform2f(screenSize, oCanvas.width, oCanvas.height);
        // gl.vertexAttrib4f(a_color, 1, 0, 0, 1);
        var positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        function bindEvent() {
            var points = [];
            oCanvas.onmousedown = function (e) {
                gl.clearColor(0, 0, 0, 0);
                gl.clear(gl.COLOR_BUFFER_BIT);
                var x = e.offsetX;
                var y = e.offsetY;
                var color = randomColor();
                points.push(x,y,10.0, color[0], color[1], color[2], color[3]);
                if (points.length % 7 == 0) {
                    // 绑定缓冲区数据  
                    // 第一个参数绑定的缓冲区  
                    //  第二个参数 传入的数据（要求时强类型语言需要你用类型化数组转换一下） 
                    // 第三个参数是绘制的方式一般为gl.STATIC_DRAW 表示不会频繁改变缓冲区中的数据（webgl会根据这个参数做一些优化处理）
                    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
                    // 为变量分配数据  
                    // 第一个参数是为哪个变量分配数据
                    // 第二个参数是这个变量拥有数据的分量个数
                    // 第三个参数是数据类型
                    // 第四个参数是 如果是非浮点型数据是否将数据进行归一化  如果设置为true 数值类型字节大小在-128到127之间的数（BYTE）回转传承-1.0 到1.0之间，数值类型字节大小在0 到255之间的数（UNSIGNED_BYTE）变为0.0 到1.0之间，SHORT也是转换到-1.0 - 1.0之间，如果该值为false  则按照用户输入的数据处理。
                    // 第四个参数说白了就是只有在第三个参数除了为FLOAT之外的（即为UNSIGNED_BYTE, SHORT, UNSIGNED_SHORT, INT, UNSIGNED_INT）时实用  
                    // 第五个参数为两个顶点之间的字节数，也就是每个顶点的字节数，如果设置为0 则代表两个顶点之间字节数为 顶点数据分量 * 每个元素的字节数
                    // 第六个参数为当前变量数据是从每个顶点数据的哪一位开始取
                    gl.vertexAttribPointer(a_position, 2, gl.FLOAT, false, 4 * 7, 0);
                    gl.vertexAttribPointer(pointsize, 1, gl.FLOAT, false, 4 * 7, 4 * 2);
                    gl.vertexAttribPointer(a_color, 4, gl.FLOAT, false, 4 * 7, 4 * 3);
                    // 启用这个位置数据
                    gl.enableVertexAttribArray(a_position);
                    gl.enableVertexAttribArray(pointsize);
                    gl.enableVertexAttribArray(a_color);
                    // 绘制三角形
                    gl.drawArrays(gl.TRIANGLES, 0, points.length / 7);
                }
            }
        }
        
        function randomColor() {
            var r = Math.random();
            var g = Math.random();
            var b = Math.random();
            var a = 0.5 + Math.random() * 0.5;
            return [r, g, b, a];
        }

        bindEvent();


    </script>
</body>

</html>
```

**`frontend-webgl-master/frontend-webgl-master/lesson2-绘制图形/lesson5-绘制圆和圆环.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>绘制圆</title>
</head>

<body>
    <canvas width="500" height="500" id="oCanvas"></canvas>
    <script type="notjs" id="vertex">
        attribute vec2 a_position;
        attribute vec4 a_color;
        uniform vec2 screenSize;
        varying vec4 v_color;
        void main () {
            float x = a_position.x * 2.0 / screenSize.x  - 1.0;
            float y = 1.0 - (a_position.y * 2.0 / screenSize.y);
            gl_Position = vec4(x, y, 0, 1);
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
        gl.uniform2f(screenSize, oCanvas.width, oCanvas.height);
        // gl.vertexAttrib4f(a_color, 1, 0, 0, 1);
        var positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        var indexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        function draw() {
            var positionData = cirquePoints(100, 100, 100, 50, 50).positions;
            var indexData = cirquePoints(100, 100, 100, 50, 50).indices;
            // 绑定缓冲区数据  
            // 第一个参数绑定的缓冲区  
            //  第二个参数 传入的数据（要求时强类型语言需要你用类型化数组转换一下） 
            // 第三个参数是绘制的方式一般为gl.STATIC_DRAW 表示不会频繁改变缓冲区中的数据（webgl会根据这个参数做一些优化处理）
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positionData), gl.STATIC_DRAW);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indexData), gl.STATIC_DRAW);
            // 为变量分配数据  
            // 第一个参数是为哪个变量分配数据
            // 第二个参数是这个变量拥有数据的分量个数
            // 第三个参数是数据类型
            // 第四个参数是 如果是非浮点型数据是否将数据进行归一化  如果设置为true 数值类型字节大小在-128到127之间的数（BYTE）回转传承-1.0 到1.0之间，数值类型字节大小在0 到255之间的数（UNSIGNED_BYTE）变为0.0 到1.0之间，SHORT也是转换到-1.0 - 1.0之间，如果该值为false  则按照用户输入的数据处理。
            // 第四个参数说白了就是只有在第三个参数除了为FLOAT之外的（即为UNSIGNED_BYTE, SHORT, UNSIGNED_SHORT, INT, UNSIGNED_INT）时实用  
            // 第五个参数为两个顶点之间的字节数，也就是每个顶点的字节数，如果设置为0 则代表两个顶点之间字节数为 顶点数据分量 * 每个元素的字节数
            // 第六个参数为当前变量数据是从每个顶点数据的哪一位开始取
            gl.vertexAttribPointer(a_position, 2, gl.FLOAT, false, 4 * 5, 0);
            gl.vertexAttribPointer(a_color, 3, gl.FLOAT, false, 4 * 5, 4 * 2);
            // 启用这个位置数据
            gl.enableVertexAttribArray(a_position);
            gl.enableVertexAttribArray(a_color);
            // 绘制三角形
            gl.drawElements(gl.TRIANGLE_STRIP, indexData.length , gl.UNSIGNED_SHORT, 0);
            // gl.drawArrays(gl.TRIANGLE_FAN, 0, 52);
        }


        // function circlePoints(x, y, radius, n) {
        //     var points = [x, y, 1, 0, 0];
        //     for (var i = 0; i <= n; i ++) {
        //         var angle = i * Math.PI * 2 / n;
        //         pointx = radius * Math.cos(angle) + x;
        //         pointy = radius * Math.sin(angle) + y;
        //         points.push(pointx, pointy, Math.random(), Math.random(), Math.random());
        //     }

        //     return points;
        // }
        function cirquePoints(x, y, outerRadius, innerRadius, n) {
            var positions = [];
            var indices = [];
            var color = {
                r: 0,
                g: 0,
                b: 0,
            }
            for (var i = 0; i < n; i ++) {
                color = {
                    r: Math.random(),
                    g: Math.random(),
                    b: Math.random()
                };
                var angle = i * Math.PI * 2 / n;
                var innerX = x + innerRadius * Math.cos(angle);
                var innerY = y + innerRadius * Math.sin(angle);
                var outerX = x + outerRadius * Math.cos(angle);
                var outerY = y + outerRadius * Math.sin(angle);
                positions.push(innerX, innerY, color.r, color.g, color.b);
                positions.push(outerX, outerY, color.r, color.g, color.b);
            
                var v0 = i * 2;
                var v1 = v0 + 1;
                var v2 = v0 + 2;
                var v3 = v0 + 3;
                if (i == n - 1) {
                    v2 = 0;
                    v3 = 1;
                }
                indices.push(v0, v1, v2, v3);
            
            }

            return {
                positions,
                indices
            }


        }

        draw();


    </script>
</body>

</html>
```

**`frontend-webgl-master/frontend-webgl-master/lesson2-绘制图形/lesson3-绘制线段.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>绘制点</title>
</head>

<body>
    <canvas width="500" height="500" id="oCanvas"></canvas>
    <script type="notjs" id="vertex">
        attribute vec2 a_position;
        attribute vec4 a_color;
        uniform vec2 screenSize;
        varying vec4 v_color;
        attribute float pointsize;
        void main () {
            float x = a_position.x * 2.0 / screenSize.x  - 1.0;
            float y = 1.0 - (a_position.y * 2.0 / screenSize.y);
            gl_Position = vec4(x, y, 0, 1);
            gl_PointSize = pointsize;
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
        gl.uniform2f(screenSize, oCanvas.width, oCanvas.height);
        gl.vertexAttrib4f(a_color, 1, 0, 0, 1);
        var positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        function bindEvent() {
            var points = [];
            oCanvas.onmousedown = function (e) {
                gl.clearColor(0, 0, 0, 0);
                gl.clear(gl.COLOR_BUFFER_BIT);
                var x = e.offsetX;
                var y = e.offsetY;
                var color = randomColor();
                points.push(x,y,10.0);
                if (points.length % 3 == 0) {
                    // 绑定缓冲区数据  
                    // 第一个参数绑定的缓冲区  
                    //  第二个参数 传入的数据（要求时强类型语言需要你用类型化数组转换一下） 
                    // 第三个参数是绘制的方式一般为gl.STATIC_DRAW 表示不会频繁改变缓冲区中的数据（webgl会根据这个参数做一些优化处理）
                    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
                    // 为变量分配数据  
                    // 第一个参数是为哪个变量分配数据
                    // 第二个参数是这个变量拥有数据的分量个数
                    // 第三个参数是数据类型
                    // 第四个参数是 如果是非浮点型数据是否将数据进行归一化  如果设置为true 数值类型字节大小在-128到127之间的数（BYTE）回转传承-1.0 到1.0之间，数值类型字节大小在0 到255之间的数（UNSIGNED_BYTE）变为0.0 到1.0之间，SHORT也是转换到-1.0 - 1.0之间，如果该值为false  则按照用户输入的数据处理。
                    // 第四个参数说白了就是只有在第三个参数除了为FLOAT之外的（即为UNSIGNED_BYTE, SHORT, UNSIGNED_SHORT, INT, UNSIGNED_INT）时实用  
                    // 第五个参数为两个顶点之间的字节数，也就是每个顶点的字节数，如果设置为0 则代表两个顶点之间字节数为 顶点数据分量 * 每个元素的字节数
                    // 第六个参数为当前变量数据是从每个顶点数据的哪一位开始取
                    gl.vertexAttribPointer(a_position, 2, gl.FLOAT, false, 4 * 3, 0);
                    gl.vertexAttribPointer(pointsize, 1, gl.FLOAT, false, 4 * 3, 4 * 2);
                    // 启用这个位置数据
                    gl.enableVertexAttribArray(a_position);
                    gl.enableVertexAttribArray(pointsize);
                    // 绘制三角形
                    gl.drawArrays(gl.LINE_LOOP, 0, points.length / 3);
                }
            }
        }
        
        function randomColor() {
            var r = Math.random();
            var g = Math.random();
            var b = Math.random();
            var a = 0.5 + Math.random() * 0.5;
            return {
                r,
                g,
                b,
                a
            }
        }

        bindEvent();


    </script>
</body>

</html>
```

**`frontend-webgl-master/frontend-webgl-master/lesson2-绘制图形/lesson2-绘制三角形.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>绘制点</title>
</head>

<body>
    <canvas width="500" height="500" id="oCanvas"></canvas>
    <script type="notjs" id="vertex">
        attribute vec2 a_position;
        attribute vec4 a_color;
        uniform vec2 screenSize;
        varying vec4 v_color;
        attribute float pointsize;
        void main () {
            float x = a_position.x * 2.0 / screenSize.x  - 1.0;
            float y = 1.0 - (a_position.y * 2.0 / screenSize.y);
            gl_Position = vec4(x, y, 0, 1);
            gl_PointSize = pointsize;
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
        gl.uniform2f(screenSize, oCanvas.width, oCanvas.height);
        gl.vertexAttrib4f(a_color, 1, 0, 0, 1);
        var positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        function bindEvent() {
            var points = [];
            oCanvas.onmousedown = function (e) {
                gl.clearColor(0, 0, 0, 0);
                gl.clear(gl.COLOR_BUFFER_BIT);
                var x = e.offsetX;
                var y = e.offsetY;
                var color = randomColor();
                points.push(x,y,10.0);
                if (points.length % 3 == 0) {
                    // 绑定缓冲区数据  
                    // 第一个参数绑定的缓冲区  
                    //  第二个参数 传入的数据（要求时强类型语言需要你用类型化数组转换一下） 
                    // 第三个参数是绘制的方式一般为gl.STATIC_DRAW 表示不会频繁改变缓冲区中的数据（webgl会根据这个参数做一些优化处理）
                    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
                    // 为变量分配数据  
                    // 第一个参数是为哪个变量分配数据
                    // 第二个参数是这个变量拥有数据的分量个数
                    // 第三个参数是数据类型
                    // 第四个参数是 如果是非浮点型数据是否将数据进行归一化  如果设置为true 数值类型字节大小在-128到127之间的数（BYTE）回转传承-1.0 到1.0之间，数值类型字节大小在0 到255之间的数（UNSIGNED_BYTE）变为0.0 到1.0之间，SHORT也是转换到-1.0 - 1.0之间，如果该值为false  则按照用户输入的数据处理。
                    // 第四个参数说白了就是只有在第三个参数除了为FLOAT之外的（即为UNSIGNED_BYTE, SHORT, UNSIGNED_SHORT, INT, UNSIGNED_INT）时实用  
                    // 第五个参数为两个顶点之间的字节数，也就是每个顶点的字节数，如果设置为0 则代表两个顶点之间字节数为 顶点数据分量 * 每个元素的字节数
                    // 第六个参数为当前变量数据是从每个顶点数据的哪一位开始取
                    gl.vertexAttribPointer(a_position, 2, gl.FLOAT, false, 4 * 3, 0);
                    gl.vertexAttribPointer(pointsize, 1, gl.FLOAT, false, 4 * 3, 4 * 2);
                    // 启用这个位置数据
                    gl.enableVertexAttribArray(a_position);
                    gl.enableVertexAttribArray(pointsize);
                    // 绘制三角形
                    gl.drawArrays(gl.TRIANGLES, 0, points.length / 3);
                }
            }
        }
        
        function randomColor() {
            var r = Math.random();
            var g = Math.random();
            var b = Math.random();
            var a = 0.5 + Math.random() * 0.5;
            return {
                r,
                g,
                b,
                a
            }
        }

        bindEvent();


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

⬅️ 上一篇：[2-WebGL之绘制圆环](6-2-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E5%9C%86%E7%8E%AF.md) ｜ 下一篇：[webgl之纹理](7-webgl%E4%B9%8B%E7%BA%B9%E7%90%86.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
