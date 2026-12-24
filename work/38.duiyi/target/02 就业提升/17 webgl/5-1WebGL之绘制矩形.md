# 1WebGL之绘制矩形
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 12 分钟 ｜ **篇目**：1435 / 2037

**导语**：WebGL 绘制矩形——**两三角形拼矩形** + 顶点逆时针规定 + **索引缓冲区 drawElements** 消除重复顶点。

## 本篇路线

- 矩形 = 两个三角形
- 顶点顺序规定
- drawArrays 的重复顶点问题
- 索引缓冲区 + drawElements
- 四顶点四色渐变

## 正文

### 一、矩形 = 两个三角形

矩形不是基础图元——**对角线切一刀变两个三角形**。两个三角形 = **六个顶点**。沿用上节课代码，删掉点大小 pointSize 相关内容，把绘制封装成 draw 函数。

### 二、顶点顺序规定（重要）

> WebGL 规定：**正面按逆时针顺序写顶点，背面按顺时针**。

现在就养成**逆时针**习惯——后面学立体图形时若开启**背面剔除**，顺时针写的面不会被绘制，顺序错了图形直接消失。

### 三、drawArrays 的重复顶点问题

手画矩形只需 **4 个顶点**，但 drawArrays 要传 6 个——对角线上的两个点**重复存储**进缓冲区。一个页面很多矩形时，重复点太多造成**性能问题**。

### 四、索引缓冲区 + drawElements

还记得两种缓冲区吗？**ARRAY_BUFFER** 存顶点数据、**ELEMENT_ARRAY_BUFFER** 存**顶点索引**。优化：只存 4 个顶点，再给每个点编号 0/1/2/3，用索引描述三角形：

```javascript
// 顶点只存 4 个：v0,v1,v2,v3
const indexBuffer = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,
  new Uint16Array([0,1,2,  2,3,0]),      // 两个三角形的索引
  gl.STATIC_DRAW);

gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
//              图元类型    绘制顶点数  索引类型        偏移
```

- 第 2 参数仍是 **6**——索引虽只有 4 个点，实际绘制的顶点数还是 6；
- 第 3 参数索引类型：**UNSIGNED_BYTE**（8 位）/ **UNSIGNED_SHORT**（16 位），编号从 0 递增用 16 位足够；
- **索引不需要分配着色器变量**（不用 getVariableLocation / enableVertexAttribArray）。

`drawElements` 与 `drawArrays` 的区别：后者直接跑顶点着色器，前者**先按索引取点再跑**。

### 五、四顶点四色渐变

给 4 个顶点分别红/绿/蓝/黄：每顶点 5 个数据（2 坐标 + 3 颜色），a_color 的 stride 变为 `5*4`、偏移 `4*2`，重新 enableVertexAttribArray 挂上着色器变量——刷新可见颜色渐变（颜色原理讲到纹理坐标时细说）。

## 本篇要点

- 矩形 = **两个三角形 6 顶点**；**正面逆时针**（背面顺时针，配合剔除）
- drawArrays 存重复点 → **索引缓冲区优化**
- **drawElements(mode, count, type, offset)**：count 仍是 6、type 用 UNSIGNED_SHORT
- **索引无需分配着色器变量**
- stride/offset 按顶点布局重算，可实现顶点色渐变

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

今天这堂课主要来绘制一下矩形。 ，之前是不是把基础的图形都已经画完了？ 基础图元啊都已经画完了。 那要想实现一个矩形的话，矩形不属于一个基础图元？
那想要实现一个矩形，应该来怎么来做？ ，都知道一个矩形，它肯定是它可以，一个矩形它可以是由两个三角形组成？ 我可以中间再切一刀。 是不是就变成了两个三角形？
来切一刀，变成两个三角形？ ，换个颜色。 OK，那这样的话，是不是就可以绘制两个三角形来组成这样的一个矩形？ 那绘制两个三角形需要多少个顶点？
是不是就需要六个顶点？ 一个三角形是三个顶点，那两个三角形就是六个顶点？ 那来实现一下。 先拿到上一堂课的代码。
来进行一个改变，可以吧？ 那上一堂课代码把这个 point size 不需要了，就不要了，可以吧？ 因为现在要绘制的是一个图形，不需要点了，然后不需要点的大小了，所以把这个 point size 都删掉。 point size 在这里也给它删掉，然后这里也删掉。
OK，然后接下来来绘制这个三角形。
## 然后绘制一个矩形的话，我直接让它绘制矩形，我不不让它点击了，可以吧？
不需要点击，把这直接 copy 过来。 转x吧，直接剪切过来，把这块删掉，然后放在这儿，或者直接来个function，function来个draw绘制，可以吧？
## 然后把代码都放进去
OK，然后接下来是不是应该改变这个数据？ 我的数据需要传过来，那我传过来的话，是不是需要传递这个六个？ 顶点？ 六个顶点有两每两个每两个啊每个三角形它有三个顶点？
那每个三角形的三个顶点我都需要传。
## 然后注意一点，我传递这个三角形数据每个顶点数据的这个顺序，需需要注意一下这个顺序呢
如果你要是写正面的话，写正面的话，是按照一个逆时针顺序的。 那这是Web GL里面的一个规。 规规定，就是一个默认的。 就如果你要写正面的话，它默认你是写正面，用逆时针的一个顺序来写每个顶点。
那如果写背面的话，它是一个顺时针的一个顺时针的一个顺序，来写顶点。 那这个背面什么时候用？ 是不是就是在的学，在做立体的图形的时候会用到？ ，所以，这个顺序的问题一定要注意啊！
为什么要一定要注意？ 等后面学到立体的时候，立体图形的时候。 ，如果你要是剔除了啊背景，剔除了背面的话，你剔除背面的话，那背面它就不会绘制了。 那你按顺时针的一个顺序的话，它的背面就不会进进行一个绘制了，可以吧？
所以，所以，从现在开始就养成这个习惯，就是在写每个顶点的时候，用一个逆时针的一个顺序，可以吧？ 那设置一下吧，设这个矩形的一个宽为一百，高为五十，可以吧？
## 然后
这一部分这个顶点我从五十开始，可以吧？ 那这个顶点是五十的话，这是的这个caros坐标，我用五十，然后那这个顶点应该是多少？ 是不是就应该是一百五十？
## 然后再接着下面这个顶点？
下面这顶点应该是一百五十，一百？ 一百五十一百。
## 然后再接着这个顶点，应该是五十逗号一百？
五十逗号一百，有问题吗？ 那我这样的话，我就可以来写这个啊坐标了？ 那逆时针，从左左上角开始，逆时针的话是不是应该是这样的？ 这样的一个顺序。
那来写一下，五十开始，然后下面的是五十。 一百？
## 然后右边的右边的这个应该是一百五一百？
一百五十逗号一百，然后再下一个三角形，这一个三角形已经完事儿了？ 下一个三角形从一百五十开始吧，到一百五十一百，逆时针逆时针啊一百五一百？ 一百五五十，然后五十？
## 然后
绘制的时候，这块长的应该是二？ 或者是你传个零都可以。 那现在来看一下样式。 刷新，报错了，班内万的，在下面这块。
来，这改一下，改成照 D R A W？ 绘制，刷新。 point，point，我是不是哪里用到了？ 这里用到了？
那现在绘制需要六个顶点，直接传了，刷新，这是不是出来了？ 矩形已经画出来了？ 那这样。 ，可以看到，现在这个矩形，用了六个顶点？
那真实的在自己在页，在你手手画的啊手画的一个矩形的时候，是不是只需要四个顶点就可以了？ 你可以发现这个六个顶点，有顶点与顶点之间有重复的一个顶点？ 那这样的话，是不是要把这六个顶点都存储到的这个缓冲啊这个？ ，缓冲区对象当中去了？
那这样的话，它会占用的一个内存？ 这个缓冲区的一个内存。 那，那如果一个页面有很多这样的哦这样的矩形的话，很多这样的矩形的话，那是不是就重复的点太多了？ 那会造成一个性能上的一个问题。
那Web GL它是否可以进行一个优化？ 对这个图形当然是可以的。 还记得在绘制，在缓冲区，在学习缓冲区数据的时候，它有两个缓冲区吗？ 一个是这个，一个是Array Buffer Array Buffer？
还有一个是Array Element Buffer，还记得吗？ 可以回去看一下，在这儿缓冲区对象。 在这儿？ 一个 elemental rebuffer？
那我刚才我之前啊说的是这个 elemental rebuffer，它存储的是顶点的一个索引的一个数据？ 那这面是一个顶点的顶点的所有的一个数据？ 顶点的数据，这是索引的数据？ 那是不是就可以把每一个顶点的索引保留一下，然后通过索引进行一个绘制点？
那这样的话，是不是就可以更加简化简更加简化的这个缓冲区了？ 绘制一个矩形的时候，就可以，以优化这个缓冲区存储的一个数据了？ 就不需要把重复的一个点都进都存进去了？ 那怎么来做？
下面分析怎么来做？ 只需要。 把点的坐标，把四个点，现在是只需要四个点？ 把四个点坐标传进去就行了。
那四个点的坐标是不是就这么四个？ 看，上面这四个？ 上面四个，也就是这里的，看一下，我刚才那个图，这儿这四个点？ 我只需要把这四个点绘制出，放进去就行了。
## 然后再给他们每一个点对应起一个索引值，是不是可以？
## 然后这个点我给它起个v一
叫一一号，可以吧？ 它是一号，然后再接着这是二号，或者是这是零号吧？ 这是零号，然后这是二号，这是一号，这是一号，可以吧？
## 然后这啊二号这个，二号这个，然后这是三号，这是三号，可以吧？
零一二三这个编号，那啊这个编号是不是就需要存储到这个？ 索引的缓冲区当中去？ 那是这个。 那好，接下来，然后在绘制的时候，就不需要用到这个 draw rays 了，因为 draw rays 它是直接从你这个缓冲区里面去拿的。
那希望的是从这个索引的缓冲区里面去拿？ ，并不是数据的缓冲区，是索引数据的一个缓冲区，索引的缓冲区。 那索引的缓冲区的话，就需要换一个方法了。 这个方法是什么？
是这个 draw elements。 那照 elements 和这个照 erase 是一样的，只不过一个是，一个是执行顶点着色器，直接去执行顶点着色器的； 另一个，这个呢是根据的索引值，然后拿到这个点，然后再去执行的这个顶点着色器里面的代码，可以吧？ 那再接着来使把这个先把这个换一下，可以吧？ 叫照 elements？
照 elements。 Elements.然后它里面要传四个值，第一个值是类型，就是要绘制的图元的一个类型。 这个类型我就不多说了，跟这个 JavaScript 是一样的。 那要绘制的是一个三角形？
那传 triangles 没有问题。
## 然后第二个参数代表的是，指定绘指定绘制的一个顶点，顶点数啊
这个顶点数，这块儿要绘制几个顶点？ 是不是应该是顶点？ 因为还是要画三个，画啊这个两个三角形？ 虽然用到的这个顶点是索引的索引值？
每个顶点的索引值，但是最后绘制的还是六个顶点，所以这里还是需要传一个六。
## 然后再接着，第三个参数什么？
是一个类型，是你这个索引的一个类型。 能能理解吗？ 就是索引数据的一个类型。 索引数据它是什么类型的？
那这个比较常用的就这么两种，一个是 unsigned byte，代表的是无符号八位整型数，然后还有一个 unsigned short，代代表是无符号十六位无符号短整型十六位的，它是十六位的短整型。 那这里就可以直接用这个，随便用一个就可以，可以吧？ 只要符合你这个，这。 只要符合你这个索引的一个数据就可以了。
那索引数据是不是零一二三四五就这样从零往上累加？ 那这用短整型的就够用了，十六位的。 那用这个十六位的吧。 OK，然后第四个值是，指定索引数组中开始位置的一个啊开始绘制的位置，这个就跟这个 JavaScript 的这个啊 first 是一样的，是从哪个点开始绘制，可以吧？
那这块来个偏移量 offset 为零，可以吧？ 不让它偏移。 那再接下来就来绘制这个点了？ 那点的话，需还需要存储的是这个，还需要存储的是这个索引的一个坐标？
那先在上面播一个啊索引的一个数据，我要存储索引的数据？ 那我这样，我再创建一个 buffer？ 因为索引它也是在一个 buffer 里面的 index。 buffer，一个缓冲区数据？
所以，缓冲区数据 create buffer，OK，然后绑定一下这个 buffer，bind buffer，GL 点 element 哈 element e l e m e n t element 杠 array 杠 buffer，可以吧？ 第二个参数，是所以呢这个缓冲区？ 是新创建的。 索引缓冲区，然后接下来给索引缓冲区绑定数据。
点点，bind，啊，buffer data？ buffer data，然后传递gl点，element array buffer，那是十十六位的一个十六位的整形？ 整形数，那这里用一个十六位整形数。 ，有个 unit 十六 ray，看吧。
## 然后啊写一个数据，一会儿再来写
## 然后把最后一个值先写上，最后一个值 g l 点 statics ，照？
s t a t i c 杠 d r a w，然后数据，这个顶点坐标来写一下。 顶点坐标，第一个三角形顶点坐标我都有什么？ 第一个三角形坐顶点坐标看一下。 这里第一个三角形点坐标零一二？
第一个三角形零一二，零逗号一逗号二，可以吧？
## 然后第二个三角形？
第二个三角形二三零？ 二逗号三逗号零，可以吧？
## 然后再接着往下，再接着往下
现在已经绑定完这个数据了？ 绑定完数据之后，再接着看一下这里，它有没有哦完成，可以吧？ 这个索引是不需要分配？ 你可以了解一下。
你看，这个索引，的索引数据是不需要分配的，不需要分配变量的。 刷新一下，你看它也可以给你绘绘制出来？ 它也是可以绘制出来的。 那这样你可能看不出来？
那这样我把这个颜色给它加上，可以吧？ 每一个顶点颜色我给它加一下。 第一个顶点颜色红色、蓝色、红绿色，红色绿色。
## 然后，红色、红绿蓝，可以吧？
四个顶点，每个顶点颜色都不一样。 一一零，每个顶点颜色都不一样。
## 然后可以看一下它的一个颜色变化
## 然后在这里是不是要分配一下颜色？
把这个颜色，上面这个颜色注释掉，重新分配。 那我这里应该乘的是五了？ 因为每一个每一个顶点的数据一共有五个，然后这块是 a 减 color， a 减 color，然后这块应该是三个？ 三个分量。
## 然后这块偏移量应该是四乘二，然后再启用一下这个 color？
与的这个着顶点着色器里面的变量哦连上，可以吧？ 现在来看一下，刷新，你发现它是有变化的吧？ 红、绿、蓝。 黄？
看到了吧？ 那这就是这个一个矩形，这就是一个矩形。 矩形使用这种方式的一个矩形是不是比较简单一点？ 比较简单一点啊下面这个函数没有用了，就可以删掉了。
## 然后我现在是不是也说了一下这个颜色渐变的一个问题？
看到了吗？ 可以看到这个颜色渐变。
## 然后颜色的问题，啊等讲到纹理
的时候再来细说，可以吧？ 讲到纹理坐标的时候再来细说。 那，本堂课主要就是来实现了一个矩形。 本堂课就是主要实现了一些个矩形。
那我不知道啊有没有掌握？ 那还是那句话，需要自己回去再去啊自己去敲一遍，熟悉一遍，好吧？ 那本堂课就先到这，下堂课再见，拜。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-webgl-master/frontend-webgl-master/lesson5-立方体/lesson4-绘制立方体/立方体.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>绘制立方体</title>
</head>

<body>
    <canvas width="600" height="500" id="oCanvas"></canvas>
    <script src="./cuon-matrix.js"></script>
    <script type="notjs" id="vertex">
        attribute vec3 a_position;
        attribute vec4 a_color;
        varying vec4 v_color;
        uniform mat4 u_Matrix;
        void main () {
            gl_Position =  u_Matrix * vec4(a_position, 1);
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
        var a_color = gl.getAttribLocation(program, "a_color");
        var u_Matrix = gl.getUniformLocation(program, "u_Matrix");
        var positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        var indexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        function rotate(deg) {
            var matrix = new Matrix4();
            matrix = matrix.setRotate(deg, 1, 1, 0);
            var viewMatrix = new Matrix4();
            var aspect = oCanvas.width / oCanvas.height;
            viewMatrix.ortho(-3, 3, -3, 3, -100, 100);
            matrix = viewMatrix.multiply(matrix);
            gl.uniformMatrix4fv(u_Matrix, false, matrix.elements);
            draw();
        }
        var deg = 0;
        setInterval(function () {
            deg += 1;
            rotate(deg);
        }, 50);
        gl.enable(gl.CULL_FACE);
        function draw() {
            // 绑定缓冲区数据  
            // 第一个参数绑定的缓冲区  
            //  第二个参数 传入的数据（要求时强类型语言需要你用类型化数组转换一下） 
            // 第三个参数是绘制的方式一般为gl.STATIC_DRAW 表示不会频繁改变缓冲区中的数据（webgl会根据这个参数做一些优化处理）
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
                // 前面  红
                -0.5, -0.5, -0.5, 1, 0, 0,
                0.5, -0.5, -0.5, 1, 0, 0,
                0.5, 0.5, -0.5, 1, 0, 0,
                -0.5, 0.5, -0.5, 1, 0, 0,

                // 后面 绿色
                -0.5, -0.5, 0.5, 0, 1, 0,
                -0.5, 0.5, 0.5, 0, 1, 0,
                0.5, 0.5, 0.5, 0, 1, 0,
                0.5, -0.5, 0.5, 0, 1, 0,

                // 左边 蓝色
               
                -0.5, -0.5, 0.5, 0, 0, 1,
                -0.5, -0.5, -0.5, 0, 0, 1,
                -0.5, 0.5, -0.5, 0, 0, 1,
                -0.5, 0.5, 0.5, 0, 0, 1,

                // 右边 
                0.5, 0.5, -0.5, 0, 1, 1,
               0.5, -0.5, -0.5, 0, 1, 1,
                0.5, -0.5, 0.5, 0, 1, 1,
                
                0.5, 0.5, 0.5, 0, 1, 1,

                // 上面  
                -0.5, 0.5, -0.5, 1, 1, 0,
                0.5, 0.5, -0.5, 1, 1, 0,
                0.5, 0.5, 0.5, 1, 1, 0,
                -0.5, 0.5, 0.5, 1, 1, 0,

                // 下面
                -0.5, -0.5, -0.5, 0, 0, 0,
                 -0.5, -0.5, 0.5, 0, 0, 0,
                0.5, -0.5, 0.5, 0, 0, 0,
                0.5, -0.5, -0.5, 0, 0, 0,

            ]), gl.STATIC_DRAW);
            
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([
                // 前面
                0, 1, 2,
                2, 3, 0,
                // 后面
                4, 5, 6,
                6, 7, 4,
                // 左边
                8, 9, 10,
                10, 11, 8,
                // 右边
                12, 13, 14,
                14, 15, 12,
                // 上面
                16, 17, 18,
                18, 19, 16,
                // 下面
                20, 21, 22,
                22, 23, 20,
                
            ]), gl.STATIC_DRAW);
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
            gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
            // gl.drawArrays(gl.TRIANGLES, 0, 6);
        }


        


    </script>
</body>

</html>
```

**`frontend-webgl-master/frontend-webgl-master/lesson5-立方体/lesson4-绘制立方体/球体.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>绘制球体</title>
</head>

<body>
    <canvas width="500" height="500" id="oCanvas"></canvas>
    <script src="./cuon-matrix.js"></script>
    <script type="notjs" id="vertex">
        attribute vec3 a_position;
        attribute vec4 a_color;
        varying vec4 v_color;
        uniform mat4 u_Matrix;
        void main () {
            gl_Position = u_Matrix * vec4(a_position,  1);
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
        var a_color = gl.getAttribLocation(program, "a_color");
        var u_Matrix = gl.getUniformLocation(program, "u_Matrix");
        var positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        var indexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        gl.enable(gl.DEPTH_TEST);
        // 背面隐藏
        gl.enable(gl.CULL_FACE);
        // 设置旋转角度
        var deg = 1;
        // 创建视觉矩阵
        var viewMatrix = new Matrix4();
        viewMatrix.setOrtho(-1, 1, -1, 1, 100, -100);
        // 创建旋转矩阵
        var projectMatrix = new Matrix4();
        function rotate() {
            // deg ++;
            // 设置旋转矩阵
            projectMatrix.setRotate(deg, 0, 1, 0);
            // 将视图矩阵与旋转矩阵结合
            var matrix = viewMatrix.multiply(projectMatrix);
            // 传入顶点着色器中
            gl.uniformMatrix4fv(u_Matrix, false, matrix.elements);
            // 绘制
            draw();
            requestAnimationFrame(rotate);
        }
        // 创建球体  传入参数  球体半径   将y轴分割出多少个平行面 ， 每个面分割出多少个三角形
        function createSqure(squreRadius, circleCount, traingleCount) {
            var circleAngle = Math.PI / circleCount; 
            var traingleAngle = Math.PI * 2 / traingleCount;
            var positions = [];
            for (var i = 0; i <= circleCount; i++) {
                var y = squreRadius * Math.cos(circleAngle * i);
                var radius = squreRadius *  Math.sin(circleAngle * i);
                for (var j = 0; j <= traingleCount; j ++) {
                    var x = radius * Math.cos(traingleAngle * j);
                    var z = radius * Math.sin(traingleAngle * j);
                    positions.push(x, y, z, Math.random(), Math.random(), Math.random());
                }
            }
            var indices = [];
            for (var i = 0; i < circleCount; i++) {
                for (var j = 0; j < traingleCount; j ++) {
                    var v0 = i * (traingleCount + 1) + j;
                    var v1 = (i + 1) * (traingleCount + 1) + j;
                    var v2 = (i + 1) * (traingleCount + 1) + j + 1;
                    var v3 = i * (traingleCount + 1) + j + 1;
                    indices.push(v0, v1, v2, v2, v3, v0);
                }
            }
            return {
                positions,
                indices
            }
        }
        var squre = createSqure(0.5, 20, 20);
        function draw() {
            
            // 绑定缓冲区数据  
            // 第一个参数绑定的缓冲区  
            //  第二个参数 传入的数据（要求时强类型语言需要你用类型化数组转换一下） 
            // 第三个参数是绘制的方式一般为gl.STATIC_DRAW 表示不会频繁改变缓冲区中的数据（webgl会根据这个参数做一些优化处理）
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(squre.positions), gl.STATIC_DRAW);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(squre.indices), gl.STATIC_DRAW);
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
            gl.drawElements(gl.TRIANGLES, squre.indices.length, gl.UNSIGNED_SHORT, 0);
            // gl.drawArrays(gl.TRIANGLE_FAN, 0, 6);
        }


        // draw();
        rotate()

    </script>
</body>

</html>
```

**`frontend-webgl-master/frontend-webgl-master/lesson5-立方体/lesson4-绘制立方体/圆柱体.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>绘制圆柱体</title>
</head>

<body>
    <canvas width="500" height="500" id="oCanvas"></canvas>
    <script src="./cuon-matrix.js"></script>
    <script type="notjs" id="vertex">
        attribute vec3 a_position;
        attribute vec4 a_color;
        varying vec4 v_color;
        uniform mat4 u_Matrix;
        void main () {
            gl_Position = u_Matrix * vec4(a_position,  1);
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
        var a_color = gl.getAttribLocation(program, "a_color");
        var u_Matrix = gl.getUniformLocation(program, "u_Matrix");
        var positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        var indexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        gl.enable(gl.DEPTH_TEST);
        // 背面隐藏
        gl.enable(gl.CULL_FACE);
        // 设置旋转角度
        var deg = 1;
        // 创建视觉矩阵
        var viewMatrix = new Matrix4();
        viewMatrix.setOrtho(-1, 1, -1, 1, 100, -100);
        // 创建旋转矩阵
        var projectMatrix = new Matrix4();
        function rotate() {
            // 设置旋转矩阵
            projectMatrix.setRotate(deg, 1, 1, 0);
            // 将视图矩阵与旋转矩阵结合
            var matrix = viewMatrix.multiply(projectMatrix);
            // 传入顶点着色器中
            gl.uniformMatrix4fv(u_Matrix, false, matrix.elements);
            // 绘制
            draw();
            requestAnimationFrame(rotate);
        }
        // 创建球体  传入参数  球体半径   将y轴分割出多少个平行面 ， 每个面分割出多少个三角形
        function createSqure(squreRadius, circleCount, traingleCount) {
            var circleAngle = Math.PI / circleCount; 
            var traingleAngle = Math.PI * 2 / traingleCount;
            var positions = [];
            for (var i = 0; i <= circleCount; i++) {
                var y = squreRadius * Math.cos(circleAngle * i);
                var radius = squreRadius *  Math.sin(circleAngle * i);
                for (var j = 0; j <= traingleCount; j ++) {
                    var x = radius * Math.cos(traingleAngle * j);
                    var z = radius * Math.sin(traingleAngle * j);
                    positions.push(x, y, z, Math.random(), Math.random(), Math.random());
                }
            }
            var indices = [];
            for (var i = 0; i < circleCount; i++) {
                for (var j = 0; j < traingleCount; j ++) {
                    var v0 = i * (traingleCount + 1) + j;
                    var v1 = (i + 1) * (traingleCount + 1) + j;
                    var v2 = (i + 1) * (traingleCount + 1) + j + 1;
                    var v3 = i * (traingleCount + 1) + j + 1;
                    indices.push(v0, v1, v2, v2, v3, v0);
                }
            }
            return {
                positions,
                indices
            }
        }
        var squre = createSqure(0.5, 20, 20);
        // 创建柱体   传入参数
       
        function createCone(topRadius, bottomRadius, height, horizantialCount, verticalCount) {
            var positions = [];
            var indices = [];
            var angle = Math.PI * 2 / verticalCount;
            for (var i = -1; i <= horizantialCount + 1; i++) {
                // var y = (1 / 2 - i / horizantialCount) * height;
                var y = height / 2 - i / horizantialCount * height;
                var radius = topRadius + i * (bottomRadius - topRadius) / horizantialCount;
                if (i == -1) {
                    radius = 0;
                    y = height / 2;
                } else if (i == horizantialCount + 1) {
                    radius = 0;
                    y = - height / 2;
                }
                for (var j = 0; j <= verticalCount; j ++) {
                    var x = radius * Math.cos(j * angle);
                    var z = radius * Math.sin(j * angle);
                    positions.push(x, y, z, Math.random(), Math.random(), Math.random());
                }
            }
            for (var i = 0; i < horizantialCount + 2; i ++) {
                for (var j = 0; j < verticalCount; j++) {
                    var v0 = i * (verticalCount + 1) + j;
                    var v1 = i * (verticalCount + 1) + j + 1;
                    var v2 = (i + 1) * (verticalCount + 1) + j + 1;
                    var v3 = (i + 1) * (verticalCount + 1) + j;
                    indices.push(v0, v1, v2, v2, v3, v0);
                }
            }
            return {
                positions,
                indices
            }
        }
        
        
        var cone = createCone(0, 0.5, 1, 10, 10);
        function draw() {
            
            // 绑定缓冲区数据  
            // 第一个参数绑定的缓冲区  
            //  第二个参数 传入的数据（要求时强类型语言需要你用类型化数组转换一下） 
            // 第三个参数是绘制的方式一般为gl.STATIC_DRAW 表示不会频繁改变缓冲区中的数据（webgl会根据这个参数做一些优化处理）
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cone.positions), gl.STATIC_DRAW);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(cone.indices), gl.STATIC_DRAW);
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
            gl.drawElements(gl.TRIANGLES, cone.indices.length, gl.UNSIGNED_SHORT, 0);
            // gl.drawArrays(gl.TRIANGLE_FAN, 0, 6);
        }


        // draw();
        rotate()

    </script>
</body>

</html>
```

**`frontend-webgl-master/frontend-webgl-master/lesson5-立方体/lesson4-绘制立方体/prev.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>绘制球体</title>
</head>

<body>
    <canvas width="500" height="500" id="oCanvas"></canvas>
    <script src="./cuon-matrix.js"></script>
    <script type="notjs" id="vertex">
        attribute vec3 a_position;
        attribute vec4 a_color;
        varying vec4 v_color;
        uniform mat4 u_Matrix;
        void main () {
            gl_Position = u_Matrix * vec4(a_position,  1);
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
        var a_color = gl.getAttribLocation(program, "a_color");
        var u_Matrix = gl.getUniformLocation(program, "u_Matrix");
        var positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        var indexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        // 深度监测
        gl.enable(gl.DEPTH_TEST);
        // 背面隐藏
        gl.enable(gl.CULL_FACE);
        // 设置旋转角度
        var deg = 1;
        // 创建视觉矩阵
        var viewMatrix = new Matrix4();
        viewMatrix.setOrtho(-1, 1, -1, 1, 100, -100);
        // 创建旋转矩阵
        var projectMatrix = new Matrix4();
        function rotate() {
            // deg ++;
            // 设置旋转矩阵
            projectMatrix.setRotate(deg, 1, 1, 0);
            // 将视图矩阵与旋转矩阵结合
            var matrix = viewMatrix.multiply(projectMatrix);
            // 传入顶点着色器中
            gl.uniformMatrix4fv(u_Matrix, false, matrix.elements);
            // 绘制
            draw();
            requestAnimationFrame(rotate);
        }

        // 创建球体  传入参数  球体半径   将y轴分割出多少个平行面 ， 每个面分割出多少个三角形
        function createSqure(squreRadius, circleCount, traingleCount) {
            var circleAngle = Math.PI / circleCount;
            var traingleAngle = Math.PI * 2 / traingleCount;
            var positions = [];
            for (var i = 0; i <= circleCount; i++) {
                var y = squreRadius * Math.cos(circleAngle * i);
                var radius = squreRadius * Math.sin(circleAngle * i);
                for (var j = 0; j <= traingleCount; j++) {
                    var x = radius * Math.cos(traingleAngle * j);
                    var z = radius * Math.sin(traingleAngle * j);
                    positions.push(x, y, z, Math.random(), Math.random(), Math.random());
                }
            }
            var indices = [];
            for (var i = 0; i < circleCount; i++) {
                for (var j = 0; j < traingleCount; j++) {
                    var v0 = i * (traingleCount + 1) + j;
                    var v1 = (i + 1) * (traingleCount + 1) + j;
                    var v2 = (i + 1) * (traingleCount + 1) + j + 1;
                    var v3 = i * (traingleCount + 1) + j + 1;
                    indices.push(v0, v1, v2, v2, v3, v0);
                }
            }
            return {
                positions,
                indices
            }
        }
        // var squre = createSqure(0.5, 20, 20);　　
        var cone = createCone(0.2, 0.5, 1, 20, 20);
        function createCone(topRadius, bottomRadius, height, horizontalDivide, verticalDivide) {
            var positions = [];
            var indices = [];
            var data = [];
            var angle = Math.PI * 2 / verticalDivide;
            for (var i = -1; i <= horizontalDivide + 1 ; i++) {
                var radius = i * (bottomRadius - topRadius) / horizontalDivide + topRadius;　　　　
                var y = height / 2 - i * height  / horizontalDivide;
                if (i == -1 || i == horizontalDivide + 1) {
                    radius = 0;
                }　
                if (i < 0) {
                    y = height / 2;
                } else if (i > horizontalDivide) {
                    y = -height / 2;
                }
                for (var j = 0; j <= verticalDivide; j ++) {
                    var x = radius * Math.cos(j * angle);
                    var z = radius * Math.sin(j * angle);
                    // console.log(x, y, z);
                    data.push(x, y, z);
                    positions.push(x, y, z, Math.random(), Math.random(), Math.random());
                }
            }
            positions.push(0, height / 2, 0, Math.random(), Math.random(), Math.random());
            positions.push(0, -height / 2, 0, Math.random(), Math.random(), Math.random());
            for (var i = 0; i < horizontalDivide + 2 ; i++) {
                for (var j = 0; j < verticalDivide; j++) {
                    var v0 = i * (verticalDivide + 1) + j;
                    var v1 = i * (verticalDivide + 1) + j + 1; 
                    var v2 = (i + 1) * (verticalDivide + 1) + j + 1;
                    var v3 = (i + 1) * (verticalDivide + 1) + j;
                    indices.push(v0, v1, v2, v2, v3, v0);
                }
            }

            // for (var j = 0; j < verticalDivide; j ++) {
            //     var v0 =   j;
            //     var v1 =  j + 1; 
            //     var v2 = positions
            //     if (j == verticalDivide - 1) {
            //         v1 = 1;
            //         v2 = 2;
            //     }
            //     indices.push(v0, v2, v1);
            // }
            // for (var j = 0; j < verticalDivide; j ++) {
            //     var v0 = (horizontalDivide) * (verticalDivide + 1) + j;
            //     var v1 =  (horizontalDivide) * (verticalDivide + 1) + j + 1; 
            //     var v2 =  (horizontalDivide) * (verticalDivide + 1) + j + 2;
            //     if (j == verticalDivide - 1) {
            //         v1 = (horizontalDivide) * (verticalDivide + 1);
            //         v2 = (horizontalDivide) * (verticalDivide + 1) + 1;
            //     }
            //     indices.push(v0, v1, v2);
            // }
            
            return {
                positions,
                indices
            }


        }
        function draw() {
            // 绑定缓冲区数据  
            // 第一个参数绑定的缓冲区  
            //  第二个参数 传入的数据（要求时强类型语言需要你用类型化数组转换一下） 
            // 第三个参数是绘制的方式一般为gl.STATIC_DRAW 表示不会频繁改变缓冲区中的数据（webgl会根据这个参数做一些优化处理）
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cone.positions), gl.STATIC_DRAW);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(cone.indices), gl.STATIC_DRAW);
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
            gl.drawElements(gl.TRIANGLES, cone.indices.length, gl.UNSIGNED_SHORT, 0);
            // gl.drawArrays(gl.TRIANGLE_FAN, 0, 6);
        }


        // draw();
        rotate()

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

⬅️ 上一篇：[2-WebGL之绘制线段](4-2-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E7%BA%BF%E6%AE%B5.md) ｜ 下一篇：[2-WebGL之绘制矩形（二）](5-2-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E7%9F%A9%E5%BD%A2%EF%BC%88%E4%BA%8C%EF%BC%89.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
