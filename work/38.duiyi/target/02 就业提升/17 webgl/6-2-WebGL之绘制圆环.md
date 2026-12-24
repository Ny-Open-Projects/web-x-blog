# 2-WebGL之绘制圆环
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 15 分钟 ｜ **篇目**：1438 / 2037

**导语**：WebGL 图形——**圆环**：内外圆顶点**间隔存储** + **索引绘制**（drawElements）；进阶用 TRIANGLE_STRIP 三角形带。

## 本篇路线

- 圆环拆解：梯形→两三角形
- 间隔存储的妙处
- 坐标与随机颜色生成
- 索引规律与收尾缝合
- TRIANGLE_STRIP 进阶

## 正文

### 一、圆环拆解：梯形→两三角形

圆环 = 大圆套小圆——由许多**梯形**组成，梯形不是基础图元 → **每个梯形拆成两个三角形**。存所有顶点 + 用**索引**描述三角形（复用上节的索引缓冲区方案，避免重复顶点）。

### 二、间隔存储的妙处

generateRingPoints(x, y, outerRadius, innerRadius, n) 返回 **positions + indices**。顶点顺序：**小圆点、大圆点间隔着存**（inner1, outer1, inner2, outer2…）——这样索引直接相邻：**[0,1,2] [2,1,3]** 描述第一个梯形的两个三角形，不用额外计算间隙。

### 三、坐标与随机颜色生成

每对点的坐标：**角度 angle = 2π/n**（同心圆共用），

```javascript
innerX = x + innerRadius * Math.cos(angle);
innerY = y + innerRadius * Math.sin(angle);
outerX = x + outerRadius * Math.cos(angle);
outerY = y + outerRadius * Math.sin(angle);
```

每轮 push 两个顶点（各带 xyz+rgb）——**颜色每轮随机**（Math.random 生成 r/g/b），让每个梯形颜色不同。

### 四、索引规律与收尾缝合

第 i 个梯形的索引：**v0 = i*2**，则 [v0, v0+1, v0+2] 和 [v0+2, v0+1, v0+3]。

**收尾缝合**：最后一对点要**连回首对**——i === n-1 时 **v2 = 0、v3 = 1**，圆环闭合成环。

使用：positions 进 ARRAY_BUFFER、indices 进 **ELEMENT_ARRAY_BUFFER**（Uint16Array），**drawElements(TRIANGLES, indices.length, UNSIGNED_SHORT, 0)**——顶点数由 indexData.length 决定。

### 五、TRIANGLE_STRIP 进阶

另一种画法：**三角形带（TRIANGLE_STRIP）**——相邻点自动相连成三角形，**顶点按顺序排（v0,v1,v2,v3…）直接绘制**，索引更省。两种都能画出圆环，strip 更简洁。

## 本篇要点

- 圆环 = **n 个梯形 × 2 三角形**，用**索引绘制**省内存
- **内外圆顶点间隔存储** → 索引 [v0,v0+1,v0+2] / [v0+2,v0+1,v0+3]
- 坐标 = **圆心 + 半径 × cos/sin(2π/n·i)**
- **首尾缝合**：最后一梯形 v2=0、v3=1
- 进阶：**TRIANGLE_STRIP 顺序点连线带**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

接接下来来实现一下这个圆环。 那圆环是不是就是大圆套小圆的一个样式？ 大圆套小圆。
## 然后，是不是只需要知道只需要绘制的是大圆和小圆的一个点的一个问题？
只需要知道它的一个点的问题。 那也就是说现在不需要绘制中间这个点了？ 中间这块都不需要填充样式了，也不需要填充颜色。 只需要把这个点给他们都先连连接起来，是不是就好了？
那可以看一下这个点如何绘制这个圆环？ 刚，刚才在做这个圆形的时候，是通过三角形扇来实现的？ 是由一个点出发，其他与其他的点进行一个相连来实现的。 那这个三角形扇，三角形扇发现现在没有一个点出发的？
它不是由一个点进行出发，每一个点，每一个点都与。 这一个点进行相连，而是，每一它是由很多的扇形组成？ 那这个扇形并不是整个的这样的一个圆的一部分？ 它是，它是这个圆环的一部分，看到了吗？
它类似于，如果你要把它的顶点相连接在一起的话，它类似于一个梯形？ 它类似于一个梯形。 那这样的话。 这个梯形，它又不是的一个基基础图形？
那不是基础图形的话，就要由基础的图元进行一个绘制？ 基础图元是什么？ 点、线、三角形？ 那还是一样的，这个四，也就是说这个梯形，需要用什么来实现？
是不是就可以用这个三角形来实现？ 那三角形的话，就可以把这一个梯形分成两个三角形来拼接？ 那这两个三角形怎么来拼接？ ，是不是就可以？
给这个啊每一个这个内圆的一个顶点，给它一个坐标？ 给它一个位置，它一个索引，它一个索引，然后这连接在一起？ 那啊可以是不是就可以用两种方式来绘制这个圆环？ 一种方式是直接写点的一个坐标？
那这样的话写点坐标，要写很多每个三角形啊每两个三角形之间它都有重复的点？ 那如果不不直接使用这个顶点坐标来渲染这个圆环的话，它会有很多重复的。 点？ 很多重复的点，那这样的话存储起来是不是就比较哦不好？
比较不好，因为它啊占用的内存比较大了？ 那怎么样能让它占用内存比较小的来绘制这样的一个图形？ ，是不是就可以用这个顶点用用每一个点的一个索引值来绘制？ 可以把所有的点都存在啊点的一个。
缓啊缓冲区当缓冲区当中去？ ，缓存当中去。
## 然后把所有呃所有的索引值，每个图形它用到哪些索引值，再给它传一下
## 然后通过这个索引值来绘制这个图形？
那这怎么来绘制？ 可以看一下，是不是就一种第一步需要存保存的是每个点的一个坐标？ 那点坐标。 第二步还要需要保存的是这个索引的一个坐标？
那这样，来再来一个函数。 把，不是这个，这个，把这个函数注释掉。
## 然后再来一个 function，来一个 circle？
代表的是这个圆环？ points。
## 然后圆环需要哪些信息？
需要用户传给哪些信息？ ，圆环是不是你要知道大圆半径、小圆半径，还有圆心点坐标？ ，共同的一个圆心点，那圆心点坐标 x, y，大圆半径、小圆半径？ 来一个 alter，代表大圆半径 alter。
, radius,可以吧？
## 然后再来个小圆半径, a d i u s,可以吧？
那除了这两个半径之外？ 还有一个是拆分成多少个扇形？ 拆分成多少个扇形，来个n，没问题吧？ 那接下来，应该有两个要有两个返回值？
一个是这个位置坐标的一个点的坐点的位置的一个数据？ Positions，还有一个什么？ 是不是还？ 还有个索引的一个索引，索引的一个数组？
数据 indices 它等于数组，可以吧？
## 然后就开始循环呗
那首先来存储一下这个 position ，就是这个每一个点的一个数据。 那每个点的数据怎么来算？ 之前圆是怎么算的？ 这个点就怎么算？
那从这个开始。 那怎么存储？ 是先存储小圆，再存储大圆的，还是它们间隔着来存储比较好？ ，两秒钟思考一下，是哪种方式比较好？
是不是这个间隔着存储比较好？ 为什么间隔着存储比较好？ 你看，一会儿在写索引的坐标的时候，在绘制的时候，用索引绘制的话，是不是要知道啊每个梯形它用到的这个索引的一个值？ 索引的值。
那也就是说，每次绘制这个梯形的时候，都是需要绘制两个三角形。 那这两个三角形的索引值，我必须要知道？ 那如果你这块儿要写的不是。 ，如果你这里啊写的不是相间的话，你这样的计算是不是就比较大了？
计算量比较大了，你还要你还要知道它俩之间的一个索引的间隙是多少？ 是几和几？ 那如果要是间隔着来存的话，也就是先存一个小圆，再存一个大圆，先存一个小圆，再再存一个大圆，这样的话它是相连的？ 那要写索引的话，是不是这个？
例如这块是零，那这就是一？ 那这就是二，那最后绘制出来的就是零一二是一个三角形？
## 然后二
一三是一个三角形？ 那所以，这里啊啊来给它间隔着啊进行存储，可以吧？ 来个循环，让循环遍历一下这个n？ 小于n，i加加。
那再接着往下，是不是就需要来找每一个点坐标了？ 那每个点坐标是不是都根据它们大圆半径、小圆半径来定的？ 那这个角度也是需要，也是需要来计算的。 这个角度怎么来算？
Where一个angle，那它这个角度和圆的一个角度是不是一样的？ 它们是一个同心圆吗？ 它们是一个同心圆？
## 然后这个角度都是一样的，所以这个角度只需要用整个的二派，然后再除以，啊一共切分成多少块儿，是不是就好了？
那我这里啊来写一下，直接把这copy过来，是不是就可以了？ C，Control C一下，Control V一下，可以吧？ 这是的角度。 那角度拿完了之后，接下来是不是应该算大圆和小圆的那个点那个坐标了？
我一个内圆的一个x值，可以吧？ 内圆的x值，也就是这里的x值？ 这个x值，那这个x值是多少？ 是不是就需要用这个圆心的一个坐标，圆心的一个x值加上这一段的距离？
从这儿下做一个垂线下来，来画一下。 从这儿做一个垂线下来，可以吧？ 把它用红色标记出来吧。
## 然后就是这段的一个距离？
就是这段的一个距离。
## 然后这段距离加上它的呃，加上它圆心的一个y值，这是一y值？
那x坐标呢是这一段？ 这一块对，然后再加上圆心的一个x。 那这块x加上，这应该是，这是内部这个。 是内圆的？
内圆的，然后再乘以一个 minus 点儿，这是 cosine？ cosine angle 没问题吧？
## 然后 work 一个 inner y，它是不是应该等于 y 加上 inner radius？
## 然后再乘以一个 minus 点儿，sin？
来个 angle，没问题吧？
## 然后外圆也是一样的？
outer OA。 outer,？ outer x等于x加上outer radius,？ 它乘以一个math点cosine angle这个角度？
## 然后or一个outer y，它是不是等于y加上outer radius乘以math点啊cos
这是扇，这是扇，a n g l e，没问题吧？
## 然后这是不是就需要把这两个点啊传进去？
传到这个 po position 里面去。
## 然后 position p o s i t i o n positions 点 push？
push 一个，先是内圆？ inner x，inner y，inner y。
## 然后把呃这个颜色也传进去，可以吧？
内圆的一个颜色。 那这个内圆颜色这样吧，我现在让它实现这样的一个效果，这样的效果发现，这每一个矩形、每一个梯形，它的一个颜色都是一样的？ 那我这块是不是就需要再来一个 or 一个 color，可以吧？ 它等于什么？
它应该等于一个哦对象，可以 RGB 值，可以吧？ R 值，R 值最开始给它一个零吧。 ，g也是零，b也是零，可以吧？
## 然后，然后在每一次什么时候来登修改这个 color ？
是不是？ 每四个点？ 每次循环的时候给它改一遍。 那我这样，每次循环的时候我 var 一个 r 值等于 random，或者这块直接来个 color 等于，color 等于啊对象，然后 r 为 math 点 random。
math.点a n d o n d o m？
## 然后g也是一样的
b也是一样的。 mass.点r a n d o m，可以吧？ 这块逗号。
## 然后这里传的是不是就是color的r值，color的
b之 color的 r g，这是b这是g r g b a？ Okay吧，这是内圆？ 外圆也是一样的。 Positions点push来个outer o u t e r x，上面inner x，不要写错了。
outer y？
## 然后color点r color点
点 g color 点 b？ OK 吧。 现在这个每个点的一个坐标是不是已经实现了？
## 然后接下来是不是还有这个索引的一个值？
索引的一个值，那索引值是不是从零开始零一二？ 二一三是这样的吧？ 那这样的话，那来写一下，第一个第一个提醒它是零一，二？
## 然后二一
三，这是由这两个三角形组成的？ 那第二个梯形？ 这是第一个梯形，来给它来个中括号括起来吧。 这是第一个梯形，第二梯形，是不是应该是二三，然后四？
## 然后，四三五？
是这样的吧？ 这是应该没有问题？ 那再接着，下一个，应该是四开头的吧？ 四。
五六？
## 然后是六五七，应该是这样的？
那这样的话，他们的索引是不是有一点？ 有这个有共同的一个共同点？ 什么是共同点？ ，什么是共同点？
他们的怎么来怎么来计算他们的一个顶点的一个位置？ ，可以看一下，遍历的时候，第一个三角形，这是第一个梯形？ 第一个梯形，那它的索引是零？ 那它这块，零。
与零加一、零加二相连？
## 然后这块呢是零加二、零加一、零加三？
那这是第一个？ ，这是第一个这个第一个梯形这个点？ ，这是第二个梯形了，这是第二个梯形，但是它的索引值呢是一？ 那一它的第一个值它就是二，那也就是说，你看，我第零第一个，也就是说索引值为零的。
这个梯形，所以数值为零的梯形，它的第一位是零？ 所以数值为一的梯形，它第一位是二；，所以数值为二的梯形，它第一位是四？ 那也就是说，每一个第一个是不是就是i乘以二？ 那这样的话，再来，来写？
在这里，直接在上面这个for循环里吧，同同时为都为一个？ 在这里for循环的里面。
## 然后，沃一个v零，v零等于什么？
是不是应该等于i乘以一个二？
## 然后v一，等于，也就是说这面这个点，第二个点？
看一下这个图，第二个点就这个点，这个点是不是应该是啊这个它加一？ 它加一就是v零加上一个一，然后沃一个v二，加二，v零加上一个二？
## 然后第三个点，再来接着第三个点这是零一二？
## 然后第三个点，第三个点也是二？
第三个点跟它一样的。 那这块就不直接拿这个点了，可以吧？ 直接拿这个点了。
## 然后这个，跟上面是一样的？
每一个它俩都是一样的，它俩是一样的。
## 然后最后一个不一样？
## 最后一个是加，这是v三，最后一个不一样的，给它来叫v三，可以吧？
第三个点，第三个点是v零加三？ 那最后这个。 这个索引里面要传的、要push进去的，是不是应该是？ 这个三，这两个三角形的一个索引值？
零一二，然后二一三？ 那这块传的应该是v零零一二？
## 然后再来v二v v一v三？
应该是这样的吧？ 可以自己来看一下，了解一下。 现在这个索引值是不是已经push进去了？
## 然后最后一个，你可以看一下最后一个
到这儿的时候，这是第几个？ 这是第，我这是八个题型？ 第八个，那它的对应值是七？ 那七的话，它的这个点应该在哪儿？
它应该是这样转的，这样转的。 这是零一二三四五六，然后第七个？ 第七个它是这个点，它是这个点。 那是不是这一块的话，最后这个点，是不是应该再回来？
那。 这里的时候，需要给它改一下？ 也就是最后一个点，最后两个点需要改一下？ 一个是零，一个是一？
那这个，到这儿的时候，到这儿的时候，也就是说这个零，这是零二四六八十十二，这是十四？ 这个十四的时候，十四，然后它逆时针来，逆时针十四零？ 这应该是这样的，这样的。 那这样给它写一下，判断一下，如果 i 等于 n 减一的时候，我让这个 v 二它应该等于什么？
v 二是不是应该等于零？
## 然后 v 一？
它应该， v 三， v 三它应该等于一， v 三等于一。 这回来看一下，这回，这回 return 一下？ 还没写完，现在把这两个值都返回回去，一个是 projections？ 还有一个是因，这个索引值。
可以吧？ 这两个都返回回去，然后在这里啊调用一下 C I RC Q UE Points？
## 然后这里传的首先是啊坐标？
顶点坐标、外圆、内圆？ 外圆半径来个一百像素，可以吧？ 内圆半径五十像素，然后拆分成五十块，可以吧？ 五十块，然后再往下，这里一共有多少个？
是不是就需要根据这个里面的值来进行一个判断了？
## 然后这 position data 是不是应该等于它点儿？
这个 positions？
## 然后握一个 in
test index data吧，n d d e x data，它应该等于 a，它，然后里面的这个 index，n d i c e s，没问题吧？
## 然后是不是也需要把这个索引值放到的索引的缓冲区里面去？
那这块就可以打开了。
## 然后这里面传的应该就是索引的这个呃数据，也是这个 index data？
OK吧，然后这里传完了之后，下面，下面是不是这块绘制的时候应该用这个索引来进行一个绘制？
## 然后这块是 triangles？
## 然后要绘制的多少个点，是不是通过这个 index data 来看？
index data 里面有多长，就绘制多少个点？ 这回来看一下，来刷新，不是这个，刷新一下，报了个错，下面分析啥错，mass 错了，一百一十三一百三十三行。 MA T H，然后不出意外的话，它还会有错？ 没有错。
现在是不是画画出来了？ ，已经出来了？ 那这是第一种方式，就是用的这个是用三角形绘制的？ 那我刚才说还可以用什么绘制？
是不是还可以用三角形带绘制？ 三角形带是什么样子的？ ，它是不是就是每两个相邻的点之间相连？ 那这样输入点的时候，只需要只需要按顺序进行一个输入，是不是就可以了？
那V零、V一、V二、V三、V四、V五？ 那这块就可以按照顺序进行一个输入了。 那这样v v零v一v二v三，然后，然后在上面可以用这个三角形大s t r i p来绘制s t r i p？ 这回来看一下，我刷新，是不是也可以？
也是可以的。 那这就是这个圆环。 那，希望回去自己也来实现一下，可以吧？ 那好，本堂课就先到这儿，下。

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

⬅️ 上一篇：[1-WebGL之绘制圆](6-1-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E5%9C%86.md) ｜ 下一篇：[webgl之片元着色器绘图流程](7-webgl%E4%B9%8B%E7%89%87%E5%85%83%E7%9D%80%E8%89%B2%E5%99%A8%E7%BB%98%E5%9B%BE%E6%B5%81%E7%A8%8B.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
