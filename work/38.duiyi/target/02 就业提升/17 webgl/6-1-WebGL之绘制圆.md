# 1-WebGL之绘制圆
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 11 分钟 ｜ **篇目**：1437 / 2037

**导语**：WebGL 绘制圆——没有圆图元，用**三角形扇切蛋糕**：n 个扇形逼近圆形，坐标全靠三角函数。

## 本篇路线

- 三种图元回顾
- 切蛋糕思路
- circlePoints 函数设计
- 顶点坐标计算
- TRIANGLE_FAN 绘制

## 正文

### 一、切蛋糕思路

WebGL 图元只有**点、线、三角形**。圆 = 从圆心切 n 刀分成 n 个扇形（= n 个三角形，如切 3 刀得 8 个三角形）。

### 二、为何选三角形扇

三角形扇的天然结构 = **所有顶点都与第一个顶点相连**——圆的所有顶点恰好都与圆心相连。**圆心作第一个顶点，圆周点依次排列**，完美契合。

### 三、函数设计

```javascript
function circlePoints(x, y, radius, n) {
  // 圆心坐标 + 半径 + 分成多少个扇形（n）
  const points = [x, y];                      // 圆心第一个
  const angle = Math.PI * 2 / n;              // 每个扇形的圆心角
  for (let i = 0; i <= n; i++) {              // 注意 <=，闭合回起点
    const a = angle * i;                      // 第 i 个顶点与 x 正半轴的夹角
    points.push(
      x + radius * Math.cos(a),               // x = 圆心x + r·cosθ
      y + radius * Math.sin(a)                // y = 圆心y + r·sinθ
    );
  }
  return points;
}
```

### 四、要点

- 每个顶点与 x 正半轴的夹角 = **扇形角 × i**；
- 顶点坐标 = **圆心 + r·cosθ / r·sinθ**（圆心不在原点就加上圆心坐标）；
- 循环到 **i <= n**：最后一个点回到起点，扇形闭合。

### 五、绘制

```javascript
gl.drawArrays(gl.TRIANGLE_FAN, 0, n + 2);   // 圆心 + n+1 个圆周点
```

n 越大越接近圆——**扇形数是精度的旋钮**。

## 本篇要点

- 圆 = **三角形扇切蛋糕**（圆心作第一个顶点）
- 圆心角 = **2π/n**；顶点角 = **2π/n × i**
- 坐标 = **圆心 + r·cosθ、圆心 + r·sinθ**
- 循环 **i <= n 闭合**；绘制 n+2 个顶点
- n 是圆滑度的旋钮

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好，本堂课，来实现一个圆形。 那在实现圆形之前，再回过头来说一下上一堂课讲的这个矩形？ 那上一堂课在讲矩形的时候，用了三种方式？ 一个是用三角形绘制，还有一个是用三角形扇绘制，还有一个是用三角形带绘制？
那三角形扇和三角形带，它们都有各自的一个特点。 那三角形带的一个特点就是每两个相邻的啊顶点之间都会有一个相联系的？ 它都会连接的。
## 然后，除了相连的，相连的三个点？
是每相连的三个点，它都会相连的，它都会给你连接在一起的。 那三角形扇？ 三角形扇是每相邻的两个点之间会给你联系在一起？
## 然后都会与第一个顶点进行一个相连啊
那拿过来，今天要绘制的这个图形就是圆形。 那圆形应该怎么来绘制？ 都知道，WebGL中它有三种图元？ 一个是点、线、三角形？
那。 想要绘制一个圆形，可以通过什么方式来绘制？ ，是不是可以通过三角形来绘制？ 那可能有说，我无数个点组合在一起，是不是也是一个圆？
没问题，它也是一个圆，也是可以的，可以吧？ 它也是可以的。 那你必须要给它密密麻麻的给它写出来吧？ 是不是要有很多的点？
那这样的点会很多，你就需要需要去计算很多的点了。 那，如果要计算三角形？ 三角形是不是会比？ ，会比你用点来绘制，它的一个顶点会数量会少一点？
那好，接着往下来。 那如果用三角形的话，怎么来绘制这个圆？ 那是不是可以把这个圆儿进行一个拆分？ 例如我从上面切一刀？
就像切蛋糕一样，此处切一刀，我可以先切一刀？
## 然后再切一刀
这是第一刀，然后再切一刀，就多切几刀？ 来？
## 然后再切一刀，只不过就把这个蛋糕切成很多份儿？
来，换个颜色，OK吧？
## 然后再来一刀，差不多了，每一个点都已经用到了，那就这些吧，就先切这三刀，可以吧？
那这三刀它分成了多少个三角形？ 可以通过多少个三角形来绘制这样的一个图形？ 是不是可以通过一二三四五六七八八个三角形？ 那这是八个三角形，可以来绘制这样的一个哦圆儿。
那如何绘制？ 现在已经有了这个圆心的坐标？ 那圆儿的半径，你应该也知道吧？ 因为绘制圆儿的时候，你最主要的两个东西，一个是圆心坐标，还有一个是半径？
那这样的话，这样一来，是不是就可以计算圆儿身上的每一个顶点的坐标了？ 那就可以来绘制这个三角形了。 那，用哪种方式绘制这个三角形更好？ 可以看到，在三角形扇中，它是不是所有的顶点都与啊一个点进行一个相连？
那这个圆儿是不是也是一样的？ 是不是所有的这个三角形的一个顶点都与这个圆心进行一个相连？ 那是不是就可以？ 以圆心为第一个顶点，然后以其他的以圆儿上的所有三角形的顶点为接下来依次的一些顶点？
## 然后用三角形扇来实现这个圆儿，可以这样吧？
那来实现一下。 那这样，那首先现在这个数据是不是需要动态的去传？ 动态的创建？ 那就来个函数来创建一个这个圆儿。
的一个顶点坐标，顶点数据 function 来个 circle c i r c i r c r e circle points 可以吧？ p u i n t s。
## 然后这个圆的，生成这个圆的一些数据的话，需要知道什么？
是不是首先需要知道圆的一个圆心的位置？ 还有这个圆的一个半径？ r a d i u s？ 那除了这个之外？
还需要知道什么？ 还需要知道的是。 这个圆被拆分成多少个三角形？ 那多少个扇形？
多少扇形就是多少三角形？ 要绘制多少个三角形？ 那这是多少个是n？ 那就可以自己动态的去传递。
## 然后接下接着，是不是就需要先创建一个最终要返回的一个呃顶点的一个数组？
points等于一个空数组，可以吧？
## 然后其次接下来是不是就要循环去呃？
找这每一个点的一个坐标了？ 每个点的坐标。 那循环是不是根据这个扇形进行一个循环？ 来，那循环n， or一个i等于零，i小于一个n，i加加，可以吧？
## 然后接下来要做什么了？
现在小小于n是不是代表每一个扇形？ 每一个扇形，从零，这个是零，一、二、三、四、五、六、七？ 这些扇形。 OK，然后接下来是不是要来绘来写每一个每个扇形的一个坐标点了？
每个扇形的坐标点，那看一下第一个扇形的坐标点，第一个扇形的坐标点这个点啊怎么来计算？ ，每一个扇形的坐坐标点如何计算？ 是不是都是通过这一点向的x轴进行做一个垂线？ 做一个垂线，然后哦只需要计算这个长度，还有这一段长度是不是就可以了？
那这段长度怎么算？ 是不是知道第一个扇形的话，它这块肯定有一个夹角？ 这个角度是不是应该是平分的？ 那来先把这个角度保存一下，or一个 angle，angle angle 可以吧？
它等于什么？ 是不是 math 点 pi 就是二派除以？ 乘以二，然后再除以一个 n？ 代表的是我每一个扇形它的一个角度值？
每一个扇形角度值。 那我如果想要计算点的话，它是不是都与这个正半轴？ 的一个夹角？ 我都需要计算一个与正半轴的一个夹角，然后通过它的一个三角函数来计算这个每个点的一个坐标？
那好，那我这块儿是不是每一个点？ 它每一个点的一个夹角都是不一样的。 这个点的一个夹角是不是就是这是一个盘这是一个角度？ 那这个点，它是没有？
那这就是一个这个扇形的角度。 那这个点，两个扇形角度？ 那是不是它就是根据这个？ 扇形的这一点的，怎么说？
就是第几个扇形来确决定了？ 这是第零零号、一号？ 这是第零号、第一号、第二号，是这样的吧？ 那是不是就可以，在这个角度前面再乘一个i？
因为的i是从零开始的？ 那也就是说，这个角度代表的是这个扇形身上，就是这个顶点，看顶点的这个位置，这个角度，顶点所在的这个角度，就是这个顶点、这个顶点、这个顶点？ 那这个顶点是零，这个顶点是。 一个一一倍的是这个角度？
## 然后这个顶点二倍的这个角度？
这个顶点三倍的这个角度？ 那这就是这个每个顶点所在的这个角度啊弧度，这是一个弧度可以吧？
## 然后接下来是不是要算它的一个三角函数值？
为什么要算它三它的三角函数值？ 是不是就是要计算这个长度和这个长度？ 也就是每一个点的它的一个x和y的一个坐标？ 那它的y的坐标就是这块？
那如果我这个圆心不在x轴上，再往上一点？ 我是不是就需要再加上我这个位置的一个长度？ 所以，这里啊，来写一下这个 points x，它等于什么？ 是不是等于 math 点 pi？
不应该 math 点 pi 了啊，math 点 a m a m a t h math 点，它的一个x值是不是应该是这个圆心的x坐标加上？ 这一部分的长度？ 这一部分长度怎么求？ 是不是应该由的半径乘以这个角的cos值？
应该是由半径乘以这个角的cos值，cos（括号angle），然后用半径乘？ radius乘以它，看见吧？
## 然后它是不是最后还要加上一个x？
这个x代表圆心坐标？
## 然后y，也是一样的吧？
radius乘以一个minus点sin了吧？ 这回是angle。 angle？
## 然后再加上一个y，没问题吧？
OK吧？
## 然后最后是不是需要把这个点push到的这个顶点的这个呃呃数组里面去？
顶点的数组里面去。 那它push一下。
## 然后把point x传进去，point y传进去
那除了这个之外，是不是还有颜色值？ 因为上面这块有有颜色，所以这块需要写个颜色值。 那这个颜色每两个点一个颜色，可以吧？ 那这样，我这样 or 一个，我判断一下，可以吧？
判断一下，我在上面还是先声明一个 color 吧，color 等于一个 none，最开始是一个 none，可以吧？
## 然后这里，我让它，如果我这个 i 对二取余，那我这个为什么写对二取？
那这样吧，直接就写这个 color 是不是可以？ 每一个我不需要对二取余，我这块刚才写错了。 这块不不这么写，不写这个哈了。 我这块直接来个，master random，让它随机产生我这个颜色值，可以吧？
master random，也就是说每一个哦每一个三角形的它的一个颜色都是不一样的。 dom可以吧？ 那在这个push这些顶点之前，是不是还需要push的是这个圆心点的一个位置？ 圆心点的一个坐标？
那也给它push进去。 第二，那都给它。 来一个颜色吧，一逗号零逗号零，可以吧？ 那现在是不是这个顶点坐标已经写完了？
## 最后把这个顶点 return 回去，然后在这里接收一下？
我一个，position p u s i t i n data 等于一个 circle points，然后里面传递一些参数？ ，圆心坐标来个在一百的位置吧，然后半径？ 五十可以吧？
## 然后分成多少份儿？
分成刚才是八份儿？ 那我就写分成八份儿，可以吧？
## 然后这里传的是不是应该就是这个数据 point position data？
## 然后下面这块，传的一共绘制多少？
一共用到多少个顶点？ 我是不是就应该根据我这个八，一共绘制多少个顶点？ 我这是八个，那这八个的话，是不是代表是外边的这些点？ 那中间还有一个是不是九个？
那这回来看一下，现在刷新一下，看一下好不好使，可以吧？ 呦，看它已经画出来了？ 但你发现是缺了一块吧？ 为什么缺了一块？
我这是一二三四五六七？ 这是七个，那为什么是七个？ ，下面分析这里，这里的角度，的角度这块是不是从零开始的？ 那可以看到我这个点，确实是八个。
你看一二三四五六七八，八个顶点？ 那想要再回再回去怎么办？ 回到最，回到这个位置。 它的这个零在这儿，一在这儿，它是这样来算的，看到了吗？
零一二三四五六七？ 这是第七个顶点。 但是我是索引是零一二三四五六七？ 那它最后我是不是希望让这个七和这个零再接着连？
那这是不是又出现一个三角形了？ 还需要再画一个吧？ 那再画一个，这个角度它就是一个二派了，这是二派了。 那所以，这块儿应该写个小于等于，可以吧？
只要写个小于等于就好了。 那这样的话，绘制的点是不是又多了一个？ 就是十个了吧？ 这回来看一下，我刷新，发现它是不是已经合闭闭合了？
可以吗？ 它现在是不是已经闭合了？ OK，然后现在看到它是一个多边形？ 那希望要的是不是一个圆形？
那如何形成一个圆形？ 是不是只需要让这个三角形这个底边变小就可以了？ 那也就是说，三角形它的一个角度哦减小，是不是也好了？ 顶角减小就好了？
那我这块儿。 就给它多分一些，是不是就可以了？ 来个五十个，五十个的话，我这块应该是五十二个？ 因为它除了这个，圆心之外，你还需要再加上一个，把它们闭合的？
转一圈闭合回来的那个点。 刷新，你发现这回它是不是一个圆了？ 这回就变成一个圆了！ 这里面颜色是因为我给它动态传进去的？
所以你看到的这个颜色都是变化的。 OK吧？ 那这就是一个圆儿。 那好，休息一下，然后再来讲下一个，图形就是这个圆环，可以吧？
可以先思考一下这个圆环，好嘞。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-webgl-master/frontend-webgl-master/prev/3d/cuon-matrix.js`**（共 251 行，截取前 250 行）

```javascript
// cuon-matrix.js (c) 2012 kanda and matsuda
/** 
 * This is a class treating 4x4 matrix.
 * This class contains the function that is equivalent to OpenGL matrix stack.
 * The matrix after conversion is calculated by multiplying a conversion matrix from the right.
 * The matrix is replaced by the calculated result.
 */

/**
 * Constructor of Matrix4
 * If opt_src is specified, new matrix is initialized by opt_src.
 * Otherwise, new matrix is initialized by identity matrix.
 * @param opt_src source matrix(option)
 */
var Matrix4 = function(opt_src) {
  var i, s, d;
  if (opt_src && typeof opt_src === 'object' && opt_src.hasOwnProperty('elements')) {
    s = opt_src.elements;
    d = new Float32Array(16);
    for (i = 0; i < 16; ++i) {
      d[i] = s[i];
    }
    this.elements = d;
  } else {
    this.elements = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  }
};

/**
 * Set the identity matrix.
 * @return this
 */
Matrix4.prototype.setIdentity = function() {
  var e = this.elements;
  e[0] = 1;   e[4] = 0;   e[8]  = 0;   e[12] = 0;
  e[1] = 0;   e[5] = 1;   e[9]  = 0;   e[13] = 0;
  e[2] = 0;   e[6] = 0;   e[10] = 1;   e[14] = 0;
  e[3] = 0;   e[7] = 0;   e[11] = 0;   e[15] = 1;
  return this;
};

/**
 * Copy matrix.
 * @param src source matrix
 * @return this
 */
Matrix4.prototype.set = function(src) {
  var i, s, d;

  s = src.elements;
  d = this.elements;

  if (s === d) {
    return;
  }
    
  for (i = 0; i < 16; ++i) {
    d[i] = s[i];
  }

  return this;
};

/**
 * Multiply the matrix from the right.
 * @param other The multiply matrix
 * @return this
 */
Matrix4.prototype.concat = function(other) {
  var i, e, a, b, ai0, ai1, ai2, ai3;
  
  // Calculate e = a * b
  e = this.elements;
  a = this.elements;
  b = other.elements;
  
  // If e equals b, copy b to temporary matrix.
  if (e === b) {
    b = new Float32Array(16);
    for (i = 0; i < 16; ++i) {
      b[i] = e[i];
    }
  }
  
  for (i = 0; i < 4; i++) {
    ai0=a[i];  ai1=a[i+4];  ai2=a[i+8];  ai3=a[i+12];
    e[i]    = ai0 * b[0]  + ai1 * b[1]  + ai2 * b[2]  + ai3 * b[3];
    e[i+4]  = ai0 * b[4]  + ai1 * b[5]  + ai2 * b[6]  + ai3 * b[7];
    e[i+8]  = ai0 * b[8]  + ai1 * b[9]  + ai2 * b[10] + ai3 * b[11];
    e[i+12] = ai0 * b[12] + ai1 * b[13] + ai2 * b[14] + ai3 * b[15];
  }
  
  return this;
};
Matrix4.prototype.multiply = Matrix4.prototype.concat;

/**
 * Multiply the three-dimensional vector.
 * @param pos  The multiply vector
 * @return The result of multiplication(Float32Array)
 */
Matrix4.prototype.multiplyVector3 = function(pos) {
  var e = this.elements;
  var p = pos.elements;
  var v = new Vector3();
  var result = v.elements;

  result[0] = p[0] * e[0] + p[1] * e[4] + p[2] * e[ 8] + e[11];
  result[1] = p[0] * e[1] + p[1] * e[5] + p[2] * e[ 9] + e[12];
  result[2] = p[0] * e[2] + p[1] * e[6] + p[2] * e[10] + e[13];

  return v;
};

/**
 * Multiply the four-dimensional vector.
 * @param pos  The multiply vector
 * @return The result of multiplication(Float32Array)
 */
Matrix4.prototype.multiplyVector4 = function(pos) {
  var e = this.elements;
  var p = pos.elements;
  var v = new Vector4();
  var result = v.elements;

  result[0] = p[0] * e[0] + p[1] * e[4] + p[2] * e[ 8] + p[3] * e[12];
  result[1] = p[0] * e[1] + p[1] * e[5] + p[2] * e[ 9] + p[3] * e[13];
  result[2] = p[0] * e[2] + p[1] * e[6] + p[2] * e[10] + p[3] * e[14];
  result[3] = p[0] * e[3] + p[1] * e[7] + p[2] * e[11] + p[3] * e[15];

  return v;
};

/**
 * Transpose the matrix.
 * @return this
 */
Matrix4.prototype.transpose = function() {
  var e, t;

  e = this.elements;

  t = e[ 1];  e[ 1] = e[ 4];  e[ 4] = t;
  t = e[ 2];  e[ 2] = e[ 8];  e[ 8] = t;
  t = e[ 3];  e[ 3] = e[12];  e[12] = t;
  t = e[ 6];  e[ 6] = e[ 9];  e[ 9] = t;
  t = e[ 7];  e[ 7] = e[13];  e[13] = t;
  t = e[11];  e[11] = e[14];  e[14] = t;

  return this;
};

/**
 * Calculate the inverse matrix of specified matrix, and set to this.
 * @param other The source matrix
 * @return this
 */
Matrix4.prototype.setInverseOf = function(other) {
  var i, s, d, inv, det;

  s = other.elements;
  d = this.elements;
  inv = new Float32Array(16);

  inv[0]  =   s[5]*s[10]*s[15] - s[5] *s[11]*s[14] - s[9] *s[6]*s[15]
            + s[9]*s[7] *s[14] + s[13]*s[6] *s[11] - s[13]*s[7]*s[10];
  inv[4]  = - s[4]*s[10]*s[15] + s[4] *s[11]*s[14] + s[8] *s[6]*s[15]
            - s[8]*s[7] *s[14] - s[12]*s[6] *s[11] + s[12]*s[7]*s[10];
  inv[8]  =   s[4]*s[9] *s[15] - s[4] *s[11]*s[13] - s[8] *s[5]*s[15]
            + s[8]*s[7] *s[13] + s[12]*s[5] *s[11] - s[12]*s[7]*s[9];
  inv[12] = - s[4]*s[9] *s[14] + s[4] *s[10]*s[13] + s[8] *s[5]*s[14]
            - s[8]*s[6] *s[13] - s[12]*s[5] *s[10] + s[12]*s[6]*s[9];

  inv[1]  = - s[1]*s[10]*s[15] + s[1] *s[11]*s[14] + s[9] *s[2]*s[15]
            - s[9]*s[3] *s[14] - s[13]*s[2] *s[11] + s[13]*s[3]*s[10];
  inv[5]  =   s[0]*s[10]*s[15] - s[0] *s[11]*s[14] - s[8] *s[2]*s[15]
            + s[8]*s[3] *s[14] + s[12]*s[2] *s[11] - s[12]*s[3]*s[10];
  inv[9]  = - s[0]*s[9] *s[15] + s[0] *s[11]*s[13] + s[8] *s[1]*s[15]
            - s[8]*s[3] *s[13] - s[12]*s[1] *s[11] + s[12]*s[3]*s[9];
  inv[13] =   s[0]*s[9] *s[14] - s[0] *s[10]*s[13] - s[8] *s[1]*s[14]
            + s[8]*s[2] *s[13] + s[12]*s[1] *s[10] - s[12]*s[2]*s[9];

  inv[2]  =   s[1]*s[6]*s[15] - s[1] *s[7]*s[14] - s[5] *s[2]*s[15]
            + s[5]*s[3]*s[14] + s[13]*s[2]*s[7]  - s[13]*s[3]*s[6];
  inv[6]  = - s[0]*s[6]*s[15] + s[0] *s[7]*s[14] + s[4] *s[2]*s[15]
            - s[4]*s[3]*s[14] - s[12]*s[2]*s[7]  + s[12]*s[3]*s[6];
  inv[10] =   s[0]*s[5]*s[15] - s[0] *s[7]*s[13] - s[4] *s[1]*s[15]
            + s[4]*s[3]*s[13] + s[12]*s[1]*s[7]  - s[12]*s[3]*s[5];
  inv[14] = - s[0]*s[5]*s[14] + s[0] *s[6]*s[13] + s[4] *s[1]*s[14]
            - s[4]*s[2]*s[13] - s[12]*s[1]*s[6]  + s[12]*s[2]*s[5];

  inv[3]  = - s[1]*s[6]*s[11] + s[1]*s[7]*s[10] + s[5]*s[2]*s[11]
            - s[5]*s[3]*s[10] - s[9]*s[2]*s[7]  + s[9]*s[3]*s[6];
  inv[7]  =   s[0]*s[6]*s[11] - s[0]*s[7]*s[10] - s[4]*s[2]*s[11]
            + s[4]*s[3]*s[10] + s[8]*s[2]*s[7]  - s[8]*s[3]*s[6];
  inv[11] = - s[0]*s[5]*s[11] + s[0]*s[7]*s[9]  + s[4]*s[1]*s[11]
            - s[4]*s[3]*s[9]  - s[8]*s[1]*s[7]  + s[8]*s[3]*s[5];
  inv[15] =   s[0]*s[5]*s[10] - s[0]*s[6]*s[9]  - s[4]*s[1]*s[10]
            + s[4]*s[2]*s[9]  + s[8]*s[1]*s[6]  - s[8]*s[2]*s[5];

  det = s[0]*inv[0] + s[1]*inv[4] + s[2]*inv[8] + s[3]*inv[12];
  if (det === 0) {
    return this;
  }

  det = 1 / det;
  for (i = 0; i < 16; i++) {
    d[i] = inv[i] * det;
  }

  return this;
};

/**
 * Calculate the inverse matrix of this, and set to this.
 * @return this
 */
Matrix4.prototype.invert = function() {
  return this.setInverseOf(this);
};

/**
 * Set the orthographic projection matrix.
 * @param left The coordinate of the left of clipping plane.
 * @param right The coordinate of the right of clipping plane.
 * @param bottom The coordinate of the bottom of clipping plane.
 * @param top The coordinate of the top top clipping plane.
 * @param near The distances to the nearer depth clipping plane. This value is minus if the plane is to be behind the viewer.
 * @param far The distances to the farther depth clipping plane. This value is minus if the plane is to be behind the viewer.
 * @return this
 */
Matrix4.prototype.setOrtho = function(left, right, bottom, top, near, far) {
  var e, rw, rh, rd;

  if (left === right || bottom === top || near === far) {
    throw 'null frustum';
  }

  rw = 1 / (right - left);
  rh = 1 / (top - bottom);
  rd = 1 / (far - near);

  e = this.elements;

  e[0]  = 2 * rw;
  e[1]  = 0;
  e[2]  = 0;
  e[3]  = 0;

  e[4]  = 0;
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

⬅️ 上一篇：[2-WebGL之绘制矩形（二）](5-2-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E7%9F%A9%E5%BD%A2%EF%BC%88%E4%BA%8C%EF%BC%89.md) ｜ 下一篇：[2-WebGL之绘制圆环](6-2-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E5%9C%86%E7%8E%AF.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
