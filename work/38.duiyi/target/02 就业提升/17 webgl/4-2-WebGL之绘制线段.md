# 2-WebGL之绘制线段
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 2 分钟 ｜ **篇目**：1434 / 2037

**导语**：WebGL 基础图形的最后一块——**绘制线段**。三种模式一字之差：`LINES`（独立线段）、`LINE_STRIP`（连续折线）、`LINE_LOOP`（首尾闭合回路），切换只需要改一个绘制类型常量。

## 本篇路线

- 三种线段模式总览
- 代码改动点：只换 gl.LINES / LINE_STRIP / LINE_LOOP
- 三种效果对比

## 正文

### 一、三种模式总览

| 模式 | 效果 |
|---|---|
| `gl.LINES` | 每 **2 个顶点**一条独立线段，互不相连 |
| `gl.LINE_STRIP` | 顶点**依次相连**成连续折线（不闭合） |
| `gl.LINE_LOOP` | 在 LINE_STRIP 基础上**首尾再连一条**，形成闭合回路 |

### 二、代码改动点

沿用上一课的绘制代码，**唯一改动是 drawArrays 的第一个参数**：

```javascript
gl.drawArrays(gl.LINES, 0, n);        // 独立线段（两两一组）
gl.drawArrays(gl.LINE_STRIP, 0, n);   // 连续折线
gl.drawArrays(gl.LINE_LOOP, 0, n);    // 闭合回路
```

顶点数据、着色器完全不变——这正是 WebGL"同一份顶点数据、多种图元模式"设计的好处。

### 三、效果对比

- LINES：`n` 个顶点画出 `n/2` 条互不相连的线段；
- LINE_STRIP：`n` 个顶点画出 `n-1` 段连线，笔不离纸；
- LINE_LOOP：`n-1` 段之外，最后一个顶点再连回第一个——图形自动闭合。

## 本篇要点

- 基础图形收尾：点、三角形、线段三类图元
- 三种线段模式 = LINES / LINE_STRIP / LINE_LOOP
- 切换模式只改 drawArrays 的第一个参数
- LOOP = STRIP + 首尾闭合

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来绘制一下线段，就是基础图形中最后一部分。 那线段还分成几种？ 可以看一下，我这擦掉。 ，没有打开PPT吗？
来，看一下，在这里线段还分成这么三种。 第一种是这种，就是普通的一个直线段； 然后第二种是这种。 ，叫看一下这叫什么名？ 我忘了叫什么名了。
这个叫啊线条？ 线条，然后还有一个回路。 那线条就是这种的，连都连接在一起的。
## 然后回路的话，它会给你呃进行一个闭合，看到了吧？
那每一个都试一下。 其实说白了就是把这个啊绘制的地方改变成lines？ ，这就成了一个线了。 来现在来看一下绘制线会是什么样子的，点点两下，是不是出来了？
现在这个代码，是在上一堂课的代码的基础上，只改变了这个绘制的一个类型，看到了吧？ 它们每一个线段是不是都是啊独立的？ 都是独立的。 ，这是线段。
## 然后还有什么 line strip？
line strip 代表的是这个 line strip 代表的是这个绘线条？ 线条，来试一下 line strip s t r i p s t r i p？ 来，刷新一下，看一下，点点，它是不是就跟上了？ 就跟上了。
OK，好，然后再下面看一下这个，这个，这个回路？ 回路，来实现一下。 ，回路叫什么了？ 再来看，loop？
L O P，L O，L O P。 OK吧，这块来看一下，刷新，点点，是不是可以？ 那是不是可以这个回路是不是就可以绘制三角形了？ 不是，绘制，这个叫什么了？
五角星了？ 你可以绘制一个五角形？ 怎么来绘制五角形？ 来，从绘重新绘制一下。
看，点击它，点击这儿，再点击下面，然后再点击啊这个位置，然后再点击上面。 ，好像没有出来？ 我这个五角星怎么让我让我写成这样了？ ，再来，看一下，再来？
## 然后看一下还能往哪去？
这样这样这样，不行，我怎么？ 点一下它这儿，然后这儿，这儿，是不是出来了？ 对，五角星，OK吧？ 这就是一个五角星的一个样子。
OK，那这堂课，主要就是来讲一下这个三，这个线段。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-webgl-master/frontend-webgl-master/lesson-6平面回顾/index.html`**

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
    
    1. GLSL: 着色器语言
        变量声明： 
            存储变量类型 （修饰符）：
                                attribute (属性修饰符)
                                uniform(全局变量修饰符)
                                varying (可变变量修饰符)  ---》 顶点着色器与片元着色器共有的变量
            数据类型：
                vec2  --》 两个分量的浮点型数据
                vec3   --》 三个分量
                vec4  --》 四个分量  第四位代表其次坐标分量 (0.5, 1, 1, 1);
            precision
                highp: 高精准度
                midiump ： 中精准度
                lowp: 低精准度
        顶点着色器中的内置变量：
            gl_Position,
            gl_PointSize 
        片元着色器中的内置变量
            gl_fragColor片元颜色
    
        坐标转换：
            通过canvas的坐标计算webgl的坐标
        坐标轴：
            webgl坐标系   原点在canvas 的中心点  水平方向（从左到右 x轴） -1 -- 1  竖直方向（从下到上 Y轴） -1 -- 1  垂直于页面向里为z轴
            canvas坐标系  原点在canvas的左上角  水平向右为x正轴 竖直向下为y轴正轴 垂直页面向上为z轴
            纹理坐标系    原点在图片的左下角  水平向右为正轴 图片宽度为1   竖直向上为y轴 图片高度为1

        WebGL api
        着色器 shader：
            gl.createShader(type) 创建着色器对象  type为着色器类型  type: gl.VERTEX_SHADER, gl.FRAGMENT_SHADER
            gl.shaderSource(shader, source); 为着色器添加数据源  shader 着色器对象  source 数据源即我们写的着色器代码
            gl.compileShader(shader); 编译着色器  将字符串编辑成着色器语言
            gl.getShaderParameter(shader, gl.COMPILE_STATUS);  返回编译着色器的成功状态  返回值为true/ false
            gl.getShaderInfoLog(shader)  返回着色器代码的错误日志
        程序program:
            gl.createProgram();创建程序
            gl.attachShader(program, shader);  添加着色器  program：程序   shader要往程序里面添加的着色器对象
            gl.linkProgram(program); 链接着色器程序
            gl.useProgram(program);使用着色器
        attribute属性
            gl.getAttribLocation(program, "a_position");
        uniform属性
            gl.getUniformLocation(program, "a_position");
            gl.uniform4f(location, x,y,z,w);
            gl.uniformMatrix4fv(loaction, false, matrix);
        缓冲区数据
            gl.createBuffer(); 创建缓冲区
            gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer); 绑定缓冲区对象
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([]), gl.STATIC_DRAW);  绑定数据
            gl.vertexAttribPointer(location, size, type, normalize, stride, offset) ;为变量添加数据
            gl.enableVertexAttribArray(location);   

        绘制
            gl.drawArrays(gl.TRIANGLE_FAN, 0, 6)
            gl.drawElements(gl.TRIANGLES, cone.indices.length, gl.UNSIGNED_SHORT, 0);
        图元： 
            gl.POINTS
            gl.LINES    LINE_STRIP    LINE_LOOP
            gl.TRAINGLES   TRIANGLE_FAN  TRIANGLE_STRIP
        纹理：
            gl.createTexture()创建纹理对象
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1); 转换坐标系
            gl.activeTexture(gl.TEXTURE0);激活纹理单元
            gl.bindTexture(gl.TEXTURE_2D, texture); 绑定纹理对象
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);设置纹理参数
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE ,img); 将图片数据传递给GPU
            gl.uniform1i(location, 0);  传递纹理数据  传递纹理单元索引
        
        
</body>
</html>
```

**`frontend-webgl-master/frontend-webgl-master/prev/index.html`**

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
    <canvas id="c" width="500" height="400"></canvas>
    <script type="notjs" id="vertex">
        // 一个属性值，将会从缓冲中获取数据
        attribute vec4 a_position;
        uniform vec2 u_resolution;
        // 所有着色器都有一个main方法
        void main() {
            vec2 clipSpace = a_position.xy / u_resolution * 2.0;
            // gl_Position 是一个顶点着色器主要设置的变量
            gl_Position = vec4(clipSpace, 0, 1.0);
        }
    </script>
    <script type="notjs" id="fragment">
        // 片断着色器没有默认精度，所以我们需要设置一个精度
        // mediump是一个不错的默认值，代表“medium precision”（中等精度）
        precision mediump float;
        uniform vec4 f_color;
        void main() {
        // gl_FragColor是一个片断着色器主要设置的变量
        // gl_FragColor = vec4(1, 0, 0.5, 1); // 返回“瑞迪施紫色”
            gl_FragColor = f_color;
        }
    </script>
    <script>
        var oCanvas = document.getElementById('c');
        var gl = oCanvas.getContext('webgl');
        if (!gl) {
            console.log('不支持webgl');
            // return false;
        }

        // 创建着色器方法，输入参数：渲染上下文，着色器类型，数据源
        function createShader(gl, type, source) {
            var shader = gl.createShader(type); // 创建着色器对象
            gl.shaderSource(shader, source); // 提供数据源
            gl.compileShader(shader); // 编译 -> 生成着色器
            var success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
            if (success) {
                return shader;
            }

            console.log(gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
        }

        var vertexShaderSource = document.getElementById("vertex").text;
        var fragmentShaderSource = document.getElementById("fragment").text;

        var vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
        var fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);
        // 创建程序
        function createProgram(gl, vertexShader, fragmentShader) {
            var program = gl.createProgram();
            gl.attachShader(program, vertexShader);
            gl.attachShader(program, fragmentShader);
            gl.linkProgram(program);
            var success = gl.getProgramParameter(program, gl.LINK_STATUS);
            if (success) {
                return program;
            }
            gl.deleteProgram(program);
        }
        var program = createProgram(gl, vertexShader, fragmentShader);

        var positionAttributeLocation = gl.getAttribLocation(program, "a_position");
        var colorUniformLocation = gl.getUniformLocation(program, "f_color");
        var canvasAttributeLocation = gl.getUniformLocation(program, "u_resolution");
        var positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        // var positions = [
        //     0, 0,
        //     0, 1,
        //     1, 0,
        //     -1, 0,
        //     -1, 1,
        //     0, 0,
        //     0,-0.5,
        //     -0.5, 0,
        // ];
        // gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);


        // 渲染
        gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
        // 清空画布
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        // 告诉它用我们之前写好的着色程序（一个着色器对）
        gl.useProgram(program);
        gl.enableVertexAttribArray(positionAttributeLocation);
        // 将绑定点绑定到缓冲数据（positionBuffer）
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);

        // 告诉属性怎么从positionBuffer中读取数据 (ARRAY_BUFFER)
        var size = 2;          // 每次迭代运行提取两个单位数据
        var type = gl.FLOAT;   // 每个单位的数据类型是32位浮点型
        var normalize = false; // 不需要归一化数据
        var stride = 0;        // 0 = 移动单位数量 * 每个单位占用内存（sizeof(type)）
        // 每次迭代运行运动多少内存到下一个数据开始点
        var offset = 0;        // 从缓冲起始位置开始读取
        gl.vertexAttribPointer(
            positionAttributeLocation, size, type, normalize, stride, offset);
        gl.uniform2f(canvasAttributeLocation, gl.canvas.width, gl.canvas.height);

        // 
        // var primitiveType = gl.LINES;
        // var offset = 0;
        // var count = 8;
        // 绘制 （绘制的图形， 缓冲起始位置（从哪个顶点开始绘制）, 绘制需要用到多少个点）
        // gl.drawArrays(primitiveType, offset, count);

        for (var i = 0; i < 50; i++) {
            var x = randomInt(300);
            var y = randomInt(300);
            renderRect(gl, x, y, randomInt(300), randomInt(300));
            gl.uniform4f(colorUniformLocation, Math.random(), Math.random(), Math.random(), 1);
            // 绘制矩形
            gl.drawArrays(gl.TRIANGLES, 0, 6);

        }
        // 返回 0 到 range 范围内的随机整数
        function randomInt(range) {
            return Math.random() < 0.5 ? Math.random() * range : -Math.random() * range;
        }
        function renderRect(gl, x, y, width, height) {
            var x1 = x;
            var x2 = x + width;
            var y1 = y;
            var y2 = y + height;

            // 注意: gl.bufferData(gl.ARRAY_BUFFER, ...) 将会影响到
            // 当前绑定点`ARRAY_BUFFER`的绑定缓冲
            // 目前我们只有一个缓冲，如果我们有多个缓冲
            // 我们需要先将所需缓冲绑定到`ARRAY_BUFFER`

            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
                x1, y1,
                x2, y1,
                x1, y2,
                x1, y2,
                x2, y1,
                x2, y2]), gl.STATIC_DRAW);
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

⬅️ 上一篇：[1-WebGL之绘制三角形](4-1-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E4%B8%89%E8%A7%92%E5%BD%A2.md) ｜ 下一篇：[1WebGL之绘制矩形](5-1WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E7%9F%A9%E5%BD%A2.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
