# WebGL之点的绘制
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 58 分钟 ｜ **篇目**：1432 / 2037


# WebGL 就业课（3）：WebGL 之点的绘制

WebGL 能绘制的基本图元只有三种：**点、线段、三角形**。本篇从点开始，并把 WebGL 绘图的完整流程走一遍。

## 一、绘图四步总流程

1. 获取 WebGL 绘图上下文（依赖 canvas 元素）：`canvas.getContext("webgl")`——注意传 "webgl" 不是 "2d"；**必须判断兼容性**（IE8 以前不支持），为 null 时提示"浏览器不支持 WebGL"；
2. 初始化着色器（声明 → 创建 → 编译 → 链接成程序）；
3. 传数据；
4. 绘制。

## 二、着色器语言 GLSL（写在 script 标签里）

着色器用 **GLSL** 编写，作用在 GPU 上。写在 `<script type="notjs">` 标签里（type 只要不是 JS 就不会被当 JS 解析），用 innerText 拿到字符串。**着色器分两种**：

- **顶点着色器（vertex）**：存储/处理顶点信息；
- **片元着色器（fragment）**：填充颜色。

### 变量声明（三部分）

`存储限定符 + 数据类型 + 变量名`。

**存储限定符四种**：

| 限定符 | 含义 |
| --- | --- |
| attribute | 与**单个顶点**相关的变量 |
| uniform | **全局变量**，与所有顶点相关 |
| texture（sampler） | 纹理变量（给物体贴"皮肤"，纹理篇细讲） |
| varying | **可变变量**——在顶点着色器与片元着色器之间传递 |

**数据类型**：矢量（vec2/3/4 浮点、ivec2/3/4 整型、bvec2/3/4 布尔）与矩阵（mat2/mat3/mat4，可理解为二维数组，用于旋转平移等复杂计算）。

### 内置变量

- **顶点着色器**：`gl_Position`（顶点位置，vec4，**必须赋值**否则画不出来）；`gl_PointSize`（点的尺寸，float，非必须，默认 1.0）；
- **片元着色器**：`gl_FragColor`（颜色，vec4 = RGBA）。

```glsl
// vertex
void main() {
  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);   // vec4 是强制类型转换
  gl_PointSize = 10.0;
}
// fragment
precision mediump float;                     // ⚠️ 片元着色器必须声明浮点默认精度（高/中/低）
void main() {
  gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);  // 黑色
}
```

**着色器行为**：两个着色器加入 WebGL 系统 → 识别代码、找内置变量 → 顶点着色器**逐顶点**执行（给 gl_Position/gl_PointSize 赋值）→ 结果传给片元着色器 → 片元赋颜色 → 写入**颜色缓冲区** → 渲染到浏览器。

## 三、创建并链接着色器（封装成函数）

```js
function createShader(gl, type, source) {          // type: gl.VERTEX_SHADER / gl.FRAGMENT_SHADER
  const shader = gl.createShader(type);            // 1. 创建着色器
  gl.shaderSource(shader, source);                 // 2. 添加源代码（字符串）
  gl.compileShader(shader);                        // 3. 编译
  const success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);   // 4. 检查编译状态
  if (success) return shader;
  console.log(gl.getShaderInfoLog(shader));
}
```

```js
function createProgram(gl, vertexShader, fragmentShader) {
  const program = gl.createProgram();              // 1. 创建空的程序
  gl.attachShader(program, vertexShader);          // 2. 绑定两个着色器（写两遍）
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);                         // 3. 链接两段程序
  const success = gl.getProgramParameter(program, gl.LINK_STATUS);
  if (success) return program;                     // ⚠️ 别忘了返回 program！
  console.log(gl.getProgramInfoLog(program));
}

const program = createProgram(gl, vertexShader, fragmentShader);
gl.useProgram(program);                            // 使用程序，后续绘制都基于它
```

（踩坑记录：COMPILE_STATUS 拼成 complete 导致着色器没生成、attachShader 报错；useProgram 拼错；program 忘记返回。）

## 四、绘制一个点

```js
gl.clearColor(0, 0, 1, 1);                        // 设置清空画布的填充颜色（RGBA 0~1）
gl.clear(gl.COLOR_BUFFER_BIT);                    // 清空颜色缓冲区（清屏）
gl.drawArrays(gl.POINTS, 0, 1);                   // mode（POINTS 点）、从第几个顶点开始、用多少个顶点
```

**WebGL 坐标系统**：中心 (0,0)，x 右 -1~1、y 上 -1~1（与 canvas 左上角原点不同——canvas 相当于坐标轴平移 + 单位长度变为画布尺寸）。gl_Position 的 4 个分量会**前三个除以第四个**（齐次坐标）——所以 (0, 1) 会显示在正中上方。

## 五、动态画点（鼠标点击哪里画哪里）

canvas 坐标 → WebGL 坐标的转换（在着色器里算，靠比例）：

```glsl
attribute vec2 a_position;
uniform vec2 u_screenSize;                        // canvas 宽高（谁都能用 → uniform）
void main() {
  float x = a_position.x * 2.0 / u_screenSize.x - 1.0;    // x' = 2x/width - 1
  float y = 1.0 - a_position.y * 2.0 / u_screenSize.y;    // y' = 1 - 2y/height（y 轴方向相反）
  gl_Position = vec4(x, y, 0.0, 1.0);
  gl_PointSize = 10.0;
}
```

GLSL 是**强类型语言**——数字必须写成浮点（1.0 而不是 1），运算两边类型必须一致。JS 侧：

```js
canvas.addEventListener("click", (e) => {
  const x = e.offsetX, y = e.offsetY;
  const aPosition = gl.getAttribLocation(program, "a_position");   // attribute 用 getAttribLocation
  const uScreenSize = gl.getUniformLocation(program, "u_screenSize");   // uniform 用 getUniformLocation
  gl.vertexAttrib2f(aPosition, x, y);              // attribute 赋值：2f = 两个分量浮点（数字=分量数，f=float，i=int）
  gl.uniform2f(uScreenSize, canvas.width, canvas.height);
  points.push([x, y]);                             // 保存所有点
  gl.clear(gl.COLOR_BUFFER_BIT);
  for (let i = 0; i < points.length; i++) {
    gl.vertexAttrib2f(aPosition, points[i][0], points[i][1]);
    gl.drawArrays(gl.POINTS, 0, 1);
  }
});
```

## 六、每个点不同颜色（varying 传递）

- 顶点着色器：`attribute vec4 a_color; varying vec4 v_color;` → `v_color = a_color;`（attribute 每个点不同，通过 varying 传给片元）；
- 片元着色器：`varying vec4 v_color;` → `gl_FragColor = v_color;`；
- JS：getAttribLocation 拿 a_color 位置，`gl.vertexAttrib4f(aColor, r, g, b, a)`；随机色函数返回 [r, g, b, a]（RGBA 都是 0~1 之间；alpha 取 0.5~1：`0.5 + Math.random() * 0.5`）；每项 { position: [x, y], color: [r,g,b,a] } 存入数组循环绘制。

**记不住方法没关系——记住流程（获取上下文 → 初始化着色器 → 传数据 → 绘制）**，方法用到时查文档即可。本篇完。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课开始，就说，就来说一下 WebGL 如何绘制图形的。 那我上一堂课也说了，说 WebGL 它能绘制的基本图形、基本的图元只有三种？ 一种是点，第二种是线段，第三种是三角形。 那先从最简单的一个图形来开始说，就是的点。
那在 WebGL 里面绘制图形的时候，要有这么几步。 那首先要获取到这个 WebGL 绘图上下文。 那 WebGL 它是 H5 出来的？ 那这个绘图上下文就需要依靠 Canvas 元素，能理解吧？
因为这个 WebGL 它也是用于绘图的，所以，它是需要依依赖于 Canvas。 元素的那，在学 covers 的时候，它是不是有一个上下文对象？ 那时候是怎么获取的上下文对象？ 是不是通过获取到 covers 元素之后，然后，去获获取 covers 身上的，去运用 covers 身上的一个 get context 方法来获取上下文对象？
那 Web J L 也是一样的。 那边说边来写，可以吧？ 现在边说边来写。 把的代码打开，里面什么都没有。
来，先生成一个 HTML 结构，来写个标题吧，把这块绘制点 OK，然后来 covers？ 它要依附于 covers 的话，就需要写一个 covers，然后给它。 它加一个宽度和高度？ canvas画布的一个大小？
定义一下。
## 接下来，是不是要给这个canvas加个id，以便于去获取它，用以便于用js去获取它？
都知道，canvas画布，canvas绘图的话，一般是通过js代码进行一个绘制的？ 所以都需要在这儿来，外部gl也是一样的首先获取到 covers 这个元素，document 点 get element by id，OK 吧？ 获取完元素之后，获取上下文对象。 那这个上下文对象就是在 covers 身上有一个 get context 方法。
那在啊 covers 的时候说绘绘图对象，用到的是二 D？ 这里传的是一个二 D，那在 Web GL 里面，传递的就是 Web GL 了，不是二 D 了。 OK，那还有一点是这个，Web GL，它是H五里面新增的，所以，有一些浏览器它是不兼容的，像IE八之前都是不兼容的。 所以在用Web GL的时候，你必须要做一个判断，你要做一个判断？
判断一下这浏览器到底有没有。 如果有的话，它会返回给你一个对象啊； 如果没有的话，它它就是一个None。 它就是一个闹值，能理解吧？ 那这块儿就可以判断一下，判断它是不是存存在的。
如果不存在，我让它弹出一个弹框，告诉你，浏览器浏览器不支持 WebGL，给吧？ OK，然后接下来接着往下来。 现在这个，获取 WebGL 绘图上下文已经写完了？
## 接下来来初始化着色器
那下一步初始化着色器是什么意思？ 上一堂课也讲过着色器，什么着色器？ 就是用GLSL来实现的一个着色的代码？ ，它是作用在这个GPU上的？
是通过GPU进行一个计算的。 那这个着色器在啊前端页面里面如何来？ 使用？ 如何来声明？
在写着色器语言的时候有两种方式，一种是可以用字符串的形式写在 JS 代码里，就是这个 JavaScript 代码里面，就是像这样，我再写一个字符串，然后字符串里面就可以来写的这个着色器代码了。 带着色器程序了，可以吧？ 那还有一种比较方便的一种方式，怎么来写？ 可以写在 script 标签里面。
但是写在 script 标签里面的话，它会以直接这样来写的话，它会以 Java Script 的代码进行一个解析执行？ 但是的着色器语言与 Java Script 语言是有区别的。 它们的区别是什么样子？ 一会儿看到这个着色器语言，就知道了。
那不想让它以 Java JavaScript的语言，进行一个解析的话，怎么办？ 只需要在 script 身上加一个 type 值，这个 type 值，它只要不是 JavaScript 的，其他的值都可以，可以吧？ 例如此处个 Not JS，代表的是，它不是一个 JS 的代码，可以吧？
## 然后，的着色器，还分成两种着色器
现在说这个初始化着色器，接着往下来看。 着色器还分成两种着色器，一种叫顶点着色器，还有一种叫片元着色器。 那顶点着色器它做的事儿就是，来存储一些顶点信息的，来绘制一些顶点信息的。 那片元着色器它是进行填充颜色的，能理解吧？
填充样式，填充颜色的。 这是这两种着色器，然后看一下，简单看一下它俩的一个代码是什么样子的，在着色器语言里面。 ，它的，它里面也是有声明的。 那这个声明的一种方式，看一下上面这一部分，它的声明方式是通过三个关键词。
第一个是这个，两个关键词后面一个变量名称。 第一个关键词是代表什么意思？ 它代表的是存储运算符，也就是这个attribute这块儿有，在这里啊声明啊变量的一个声明，它分成这三部分。
## 第一部分是存储限定符，那这个存储限定符保存的是什么？
就是说，我的这个变量。 ，我对变量的一个描述，我认为这个变量应该是什么类型的一个变量？ 它并不是说数据类型，而是这个变量的类型，可以吧？ 就是我存储这个变量这个位置，它应该是什么变量？
它是一个与顶点相关的变量，还是还是一个可变变量，还是一个全局变量？ ，都是通过这个存储限定符来限定的。
## 然后第二个值呢是这个
数据类型了，能理解吧？ 第二个值就是这个变量的一个类型，变量的一个数据类型了。 那，变量数据类型有几种？ 一会儿再来说，可以吧？
第三个才是变量名称。 那这是在 J L S L 中，声明变量的方法。
## 然后再先来看一下存储限定符，它分为哪些种？
存储限定符，有这么四种。 第一种是 attribute，就是刚才看到例子里面的一个。 它代表的是，这个变量与顶点相关，能理解吧？ 这个数据是与顶点相关的。
## 然后 uniform 这个变量，它代表的是什么？
它代表的是一个全局变量，它是与所有的顶点都相关。 上面这个 attribute 只是自己与自只是自己啊相关，每一个顶点啊与每一个顶点相关的，并不是说所有顶点都相关，而是说。 单独的一个顶点，那这个 uniform 它声明的一个变量，它是啊与所有的顶点都相关的，就相当于一个全局变量了，可以吧？
## 然后 texture 它这个变量声明的是一个纹理坐标，纹理变量
这个纹理代表什么意思？ 其实就相当于给一个物体，给一个物体或者给一个人物添加皮肤的一个一个作用，能理解吧？ 它就相当于一个皮肤。 就是相当于一个皮肤，那这个皮肤拿过来的应该是一个一这个皮肤的一个数据，这里面是一个数据。
## 然后具体啊它到底怎么来用，后面还有一堂课啊在讲纹理的时候会来说，可以吧？
## 然后第四个变量是 varying，代表的是可变变量
这个可变变量有什么用？ ，它是在的顶点着色器和着色和片元着色器之间。 可以进行一个传递的一个变量，可以吧？ 这是 varying 变量，代表是可变变量。
也就是说，我在顶点着色器面里面，如果把这个变啊把这个变量进行一个变化的话，在片元着色器里面你是可以接收到这个变化的，可以吧？ 那这是这四种哦存储限定符。 再来看一下啊变量的类型，变量类型有这么两大类，一类是矢量，一类是矩阵。 一类是矢量，一类是矩阵。
那矢量，矢量不用多说？ 它就是一个有方向的，一个坐标？ 有方向的一个坐标，由圆心指向这一点坐标？ 那这个点坐标，可以分成这么多种，是二维的、三维的还是四维的？
可以吧？ 是，然后，通过这么多种，就二维、三维、四维来。 分成这个数据类型，有这么几种，一种是啊啊一类，这是一类，一类是这个由二三四个浮点数组成的这个矢量。 这个矢量其实你就可以理解为它就是一个坐标，它就是一个坐标。
那这个二三四位浮点型就是相当于这个坐标的每一位，每一位它都是一个浮点数，可以吧？ 每一位都是一个浮点数。
## 然后再接着下面这个 i v e c 二 i v e c 三 i v e c 四，它代表是二三四个整型元素，由二三四个整型元素组成的一个矢量，就相当于它的坐标里面是二三四位的，分别都是二三四位的啊
它们每一个都是一个类型，并不是组成组合的，它们每一个是一个类型的。
## 然后它存储的上面这个存储是浮点型，下面这个存储的是整型的
## 然后 b v e c 二 b v e c 三 b v e c 四，它是存储的是二三四个布尔啊布尔值的元素的矢量，可以吧？
就是布尔类型的了。
## 然后再接着矩阵，第二个类别矩阵
那这个矩阵用来做什么？ 矩阵一般是用来做一些复杂的矩计算的。 像如果我想让一个元素进行一个旋转、平移这样的一个操作，或者是。 我要改变我的视角的一个旋转，再改变我这个，再改变我的这个图形的一个旋转。
那这样的话，计算起来会比较繁琐？ 那一般这种繁琐的计算，会通过矩阵来使用，可以吧？ ，一般会通过矩阵。
## 然后矩阵的类型有这么多种，有 MA T 二、 MA T 三、 MA T 四，分别代表的是二乘二的矩阵、三乘三的矩阵、四乘四的矩阵，可以吧？
那二乘二、三乘三、四乘四都代表什么意思？ 其实你就可以给它理解为一个二维数组，可以吧？ 二维数组。
## 然后再接着往下，这就是这些嗯数据变量，数据类型变量的一个类型啊
那好，现在先来初始化一下这个着色器，可以吧？ 因为现在接下来要写初始化着色器。 那初始化着色器。
## 首先，首先需要的是声明一个变量？
有会问，我声明这变量有什么用？ ，在写一个点的时候，在写一个点的时候，如果你确定只写一个点了，那完完全全不需要再去声明了。 那怎么来写？ 先写一个确定的一个点。
那我这里给它起个i d，因为着色器啊分成两种着色器？ 一个是片源，一个是顶点，那它俩必须是。 分开的，它俩不能是在一起的。 那这个顶点着色器，我给它起名叫 vertex，可以吧？
## 然后里面我就直接来个 void man
我这为什么要写 void man ？ 在 GL S A，除了这个 JS 啊 L S，是 GL S A 是这么读的吧？ 我看看， GLSL？ GLSL 这个着色器语言之外。
除了 JS M 语言，除了 JS 的语言之外，几乎所有的，几乎所有的语言里面，在写，在写代码的时候，你它都需要一个主函数，它最后执行的是一个主函数，可以吧？ 并且它的主函数几乎都是需要有一个返回类型的，它的返回类型在哪儿写？ 是在主函数的前边，是前边来写一下这个函数的一个返回类型。 可以吧？
OK，然后如果你要是没有任何的返回值的话，可以给它写一个void，代表是空类型的，可以吧？ 就是没有返回值的类型，OK吧？
## 然后接下来，怎么来写这个顶点着色器？
顶点着色器里面是要哦赋顶点坐标的？ ，因为这个顶点着色器里面啊就是用来存储顶点信息的，但是存储顶点信息最主要的就是的顶点坐标。 可以吧？ 在 Web GL 里面在绘图的时候，分成这两个着色器，就一个着色器控制顶点，一个着色器控制颜色？
是这样的。 所以这个顶点着色器它主要就是来控制顶点的。 那控制顶点什么？ 最主要的就是 GL Position，也就是 GL Position 这个变量。
下面分析这里，这里，顶点着色器里面有几个内置变量？ 这几个内置变量呢是我不需要声明就可以用的。 ，可以看一下它都有哪些？ 就两个？
顶点着色器里面就两个，一个是 gl position，还有一个是 gl point size。 ，gl position 代表的是顶点位置。 可以看一下这个变量的一个类型，它是 vec4 的，代表四位浮点型组成的一个矢量？ ，然后第二个是 float，浮点型的，它代表的是这个 gl point size？
它代表是点的尺寸。
## 然后它注意一点，看一下，注意，GL position是这个变量必须要被赋值的
如果你不赋值，你这个图是画不出来的，可以吧？
## 然后 GL point size ，并不是必须的
为什么 GL point size 它不是必须？ GL point size 它是表示一个点的坐标？ 它是表表示的一个点的坐标。 那我如果绘制的是一个图形的话，那我点的，这个 g l point size 它表示的是这样点的尺寸。
看着点的尺寸说点坐标了，这嘴都瓢了。 ，这个 g l point size 它是点的尺寸。 那我如果绘制一个图形的时候，我的点的尺寸我是不需要知道？ 我只需要绘的制的是我这个图形？
是这样的。
## 然后，如果你要是不会是这个呃，GL，不赋值GL point size的话，它默认的这个值是一点零，可以吧？
一点零。
## 然后我再来说一下这个GL pos，再来说一下嗯，这个GL position，GL position它是顶点的一个位置？
那就需要给它赋值顶点的一个坐标？ 那这块写一下，是GL杠position p o s i t t i o n v e c。 四，它是 VEC 四类型的，所以必须要给它包裹一层啊。 这个是 VEC 四这个函数代表的是强制类型转换的，把里面的一个坐标转换成这个类型，可以吧？
那就在零的这一点绘制，可以吧？ 零，这块零看能不能绘制出来？
## 然后再来一个 GL 杠，point，因为现在要绘制点？
point size，设置一个 point size 十点零。 OK吧，然后顶点着色器是不是就写完了？ 那写完了之后，再来写一个片元着色器。 片元着色器也是一样的，也是一样的。
这块就是来个 fragment，fragment，然后里面，片元着色器里面它也有需要你去赋值的那个值变量，就是这个 gl frag color。 那 gl frag color 它也是，片元着色器里面的内置变量。
## 然后它的类型是 vec 四的四位浮点型的
那这四位浮点型分别代表什么？ 它其实就相当于代表它的一个 RGBA 值，可以吧？ 颜色的 RGBA 值。 那先赋值一个，看一下，这块都可以删掉。
## 然后来个 gl 杠 frag color
L二等于A E C四，零一，可以吧？ 代表是黑色？ OK吧？
## 然后现在这个呃着色器是不是已经啊已经初始化完成了？
已经初始化完成了。 那初始化完成之后，它应该没有任何的作用，因为现在是啊它们都是分开的？ 啊着色器都是分开的，并没有给它连在一起。
## 然后接下来再来了解一下，下一步应该做什么了？
下一步，下一步应该开始。 来，再来看这里，下一步开始设置的点的坐标了？ ，看一下设置点坐标，没到这儿呢，还没有到这儿。 现在只是初始化完做着色器了？
那接下来初始化着色器还没有完成。 现在只是把着色器语言写完了？ 。 把着色器语言写完了，再往下来内置片元。
## 然后可以先了解一下，先了解一下着色器的一个行为，着色器行为是什么样子？
在写完顶点着色器还有片元着色器之后，需要把他们都加入到的Web GL系统当中去，看到了吧？ ，加入到系Web GL系统当中去之后，在Web GL这个系统里面去识别这样的一个代码，识别完了之后它。 它才会去找找到一些关键的啊内置变量？ ，找到内置的变量就是像这个 gl point size、gl position？
## 然后在顶点着色器里面，会逐顶点的进行一个操作啊
通过在 JS 里面，设置这个图形，设置图形的一个坐标？
## 然后传入到的顶点着色器当中
顶点着色器拿到这些信息数据之后？ 它会进行一个赋值？ 像这个 gl point size、gl position 都会进行赋值。 赋值完了之后，把最终的一个结果，就是 gl position 还有 gl point size，再传入到哦这个片元着色器当中去。
## 然后传入到片元着色器当中去之后，片元着色器他们没有用到？
## 然后片元着色器里面，开始复制颜色
看到了吗？ 复制颜色，然后，最终显示在这个颜色缓冲区当中去。 现在复制完了之后，它并不是直接渲染到屏幕上，而是把的这个 color 放到了颜色缓冲区当中，可以吧？
## 然后最终，把颜色缓冲区当中的一个样式渲染到的哦浏览器上，这是的这个啊着色器的一个行为啊
## 然后再接下来再来，还还没说完这个着色器？
说着色器在初始化的时候还有一部分没有讲。 现在只是把着色器语言这一部分，已经初始化完了？
## 接下来来使呃初始化一下这个着色器，也就是需要创建一个着色器，通过 JS 来创建啊
现在的这一部分，看写的这个着色器语言，它其实只是一个字符串，并没有太大的一个意思。 浏览器是不能直接识别，说你这个就是一个着色器语言的，可以吧？ 他认为的这个啊语言就是一个 JS 的一个字符串，可以吧？ 那好，接下来来创建一个着色器 function create 啊 shader，那创建。
着色器，是不是需要创建两种着色器？ 一种是顶点着色器，一种是片元着色器？ 那就需要，都给它提出来来写，可以吧？ 来封装一个公共的一个函数，因为它们的一个过程都是一样的。
这是创建着色器，然后创建着色器，发现是由两种着色器，一种顶点着色器，一种是片元着色器？ 那第一个就是让它传一个 type，可以吧？
## 然后第二个值？
第二个值，每一个着色器，每一个着色器它的一个里面的资源数据源是不一样？ 就是里面的代码都是不一样的？ 所以需要把这里面代码都需要传进去？ 所以再来一个 source，可以吧？
再来一个 source。 ，这是这两种着色器。 那这里是不是就可以开始创建的着色器了？ 那这样为了，为了使这个函数与 ，与外面的代码它是相互独立的，它是独立的。
那怎么办？ 可以把 GL 也传进来，把 GL 也传进来。 那先来再来看一下创建着色器需要用到的一些 Web GL 里面的方法。
## 首先，第一个方法是 create shader，它的代表的是创建着色器？
那着色器它有一些类型，着色器类型它是固定的，一个是 vertex shader，代表是顶点着色器。 还有一个是 fragment shader，代表是片元着色器。 那就可以先创建一个？ 那希望的是把这个类型传进来的？
因为就有两个着色器。 ，我要给它单独提出一个公用的一个函数的话，就需要给它提出来？ 那我这块儿来创建一个 shader，等于 GL 点，GL 点什么？ 它的一个 type 值？
create shader ，GL 点 create shader。 Create create shader,然后里面传的应该是 type,？ 那现在创建完这个着色器了？
## 接下来应该往里添加资源了？
就是添加的这个着色器的一个代码了？ 那怎么添加？ 还是通过一个方法叫 shader source 这个方法。 那这个 shader source 这个方法需要传递两个参数，第一个参数是 shader，就是这个着色器，可以吧？
第一个参数就是这个 shader 着色器，第二个参数呢是的数据源，也就是这个着色器的一个语言，它是一个字符串，这是一个字符串。 OK，那接下来来调用一下 GL 点，这叫什么 shader source？ HD RS O U RC E shader source，然后第一个参数传递的应该是这个 shader？ 第二个参数传递的是 source。
这个 source 是一会儿传过来的。 OK，现在是不是已经啊向这个着色器里面添加资源了？ 那添加完资源之后，添加进去的是一个字符串？ 那想要啊把它啊以这个哦着色器语言进行一个识别的话，就需要先编译这个哦着色器，可以吧？
编译里面的代码。 那这里就需要下一个方法叫 compile shader。 可以吧？ GL dot compile shader. 那调用一下，然后它里面传递的是，compile怎么拼了？
PPI LE。 ，我把这 copy 过来吧，可以吧？ Compile shader里面传的就是一个shader，我要编译的一个，这个我要编译的一个着色器？ 那这是第三步，第三步。
## 然后我编译成功的话，我编译成功的话，我让它，我让直接让它返回这个shader？
我直接让它返回这个shader。 那我如何知道我是不是编译成功的一个状态？ 过一个方法进行一个判断。 那这个方法叫什么？
叫这个gl点get，get shader，get shader，get shader。 Shader program param param p a r a m e t e r parameter.然后这个里面需要传递的有两个值，第一个值是shader，是这个这个着色器。
## 然后第二个值呢啊叫完成时的一个状态，叫gl点complete c o m p l e t complete status s t a t u s，可以吧？
那它会返回一个值，它会返回一个值，它是返回的是一个布尔值，可以接收一下这个布尔值，可以接收一下这个布尔值，OK吧？
## 然后可以判断一下这个布尔值，如果它要是true的话，我让它直接返回这个shader？
那如果是false？ ？ 如果要是 force，如果要是 force 的话，就接着往下来写？ 直接让它打印一下，错误的一个信息，可以吧？
打印错误信息，那错误信息也是需要通过一个方法获取来的，叫 get shader info info，哦 log 打印它的一个日志啊 shader，可以吧？ 那这样，的这个创建着色器函数。 就写完了。 那，着色器创建完成之后，来调用一下？
来，那要调用的时候，是必须要把这个 source 获取来？ 就是这两个着着色器语言获取来。 那么， word一个 fragment， word一个 word text str 等于 document 点 get element by d，然后把这个 vertex 传进去，然后 word一个 fragment。 str 等于 document 点 get element by id，然后把这个 fragment 也放进去。
那这样获取来的是不是都是一个 DOM 元素？ 那我想获取的是里面的这个文本？ 那就可以通过在点儿接着往后来，点儿 inner text 来获取，可以吧？ 点儿。
Inner text可以获取来，好吧？ 可以先打印一下，看能拿没拿过来？ Word text v e t x t t r, okay. Fragment str,下面分析先。 来，这里获取到了？
已经获取到了，这两个。 Okay. 那获取到了之后，再接着往下？ ，现在两个着色器，它俩已经哦生成了？ 并且，它俩好像现在是相互独立的？
相互独立的吧？ 我还没有生成这个着色器？ 没有调用那函数。 来一个 vertex shader，vertex shader 调用一下 create shader 这个方法，gl 传进去。
第二个 type 值 type 值是不是刚才看到了那个都有哪些？ 这呢 vertex shader？ 大写的全都是，第二 v e r t e x 杠 h h d r，然后第三个参数是这个啊 t e x s t r 的一个字符串？
## 然后再接着，我一个 fragment fragment shader create shader 创建一个 g l 传进去， g l 传进去，然后 g l 点
fragment？ fragment杠shader，逗号，然后第三个参数fragment s t r，可以吧？ 那现在这两个手机器创建完了吧？ 可以？
创建完了，创建完成之后，接下来，接下来要让它俩有一个联系了。 如何让它俩有联系？ 就需要创建一个程序了。 那你写吧。
需要创建一个程序，将这两个着色器连接起来。
## 然后创建程序，也给它单独封装吧，可以吧？
因为程序可能一个页面上有很多的程序？ 都是可能的。 那就先给它创建一下 program，里面传一个 gl，然后第二个是两个 shader？ 传递两个shader，一个vertex shader，还有一个是fragment shader，可以吧？
## 然后创建程序的话，也是通过第一个方法叫create program创建程序，那它会创建一个空的程序啊
来，先写一下or一个program，gl点create program，可以吧？
## 然后创建完这个空的程序之后，需要把这两个shader都绑定进去啊
如何绑定？ 就是这个attach shader。 Attach shader绑定这个着色器程序。 那，这个attach shader里面会传入两个参数，第一个是program，代表的是这个程序； 第二个是shader，代表的是你这个着色器。
与它与要连接到程序里面的这个着色器，那是不是两个着色器？ 两个着色器你要写两遍。 gl点attach shader？
## 然后第一个program
第二个 vertex shader，然后再加上 gl点 attach shader program 等号，然后 fragment shader，可以吧？ 那我现在已经把它俩连接完了之后，连接完了之后，现在已经都绑定在一个着一个。 程序里面了？ 一个程序里面了，那它俩还是相互独立的。
虽然你已经绑定到一个程序里了，但是它俩还是相互独立的。 那想让它俩有个连接怎么办？ 就需要调用下一个方法，叫 link program，叫 link program。 那这里面传入的 program 就可以了，它就会把你这两段程序拼接，可以吧？
两段程序拼接，好，连接了，这就是。 两段程序的连接。 那现在到现在为止，这个初始化工作才完成。 来调用一下这个 program，先创建一个程序，可以吧？
我一个 program，把的着色器啊创建出，把我的着色器都放在的程序里面去，可以吧？ 等号 vertex shader，fragment shader，OK 吧？ 那创建完程序了，接下来啊要。 使用它，还需要调用一下 use 这个方法。
use program，然后把 program 传进去，可以吧？ 使用一下这个程序，也就是说，下面接下来绘制的时候都是使用的是这个程序，可以吧？ 那接下来就开始来绘制了？ 现在初初始化工作已经都做完了，那前面这一部分是所有在画图的时候都需要做的一个工作。
可以吧？ 就是初始化。 有会说了：“，初始化这么麻烦？ 那为什么还要使它？
它能做很强大的一个功能？ ，你现在觉得有点麻烦，但是你写习惯了之后，你就会觉得，它并不是很麻烦，它的逻辑啊很清晰的？ 一啊一环套着一环的？ 是不是特别像一个这个生产线的一个然后流水线？
我这一部分。 ” 我每一部分都是用上一部分的一个结果？
## 然后生成的结果再给下一阶段来去执行？
是这样的。 那现在已经创建完这个程序了，接下来来绘制图形了？ 那绘制图形的时候，就需要传递一些数据。 那传递数据应该往哪里传？
就需要往的这个存储的一个位置上传？ 那现在，现在可以看到，不需要获取任何的位置，因为这个里头已经写死了？ 已经。 写写死了！
我应该，这个位置在哪儿？ 大小多少？ 我是不是都写死了？
## 接下来，接下来开始绘制了
那直接来绘制嘛？ 那绘制的时候，可以先做一个一这个画布的一个初始化，就是可以先清空一下画布。 清空画布，只需要通过 clear color 就可以了。 那 clear color 其实它字面上意思是清空颜色？
## 然后填充的一个颜色啊
清空画布，填充的一个颜色。 那可以用这个黑色先给，不用黑色吧，我用一个蓝色可以吗？ 红绿蓝蓝色来填充这个颜色，可以吧？ ，然后再接下来，你要清空一下这个颜色的缓冲区，颜色缓冲区。
那好，怎么来清空颜色缓冲区？ 通过 clear 这个方法，这个方法里面我只需要传递一个。 ，固定的一个词就行了，叫这个，GL 点 color bit COL OR color 杠 buffer bit，它就是清空的颜色缓冲区，可以吧？ ，说白了就是清空画布。
## 然后再接下来就要绘制点了？
如何绘制点？ 只需要通过调用 GL 身上的 draw 这个方法，就可 draw re 这个方法，arrows 这个方法，就可以来绘制了。 那绘制点，可以看一下这个方法它有哪些。 ，参数再往下，再往下，在这儿？
这个 draw race 它有三个参数。 ，这个方法是做什么？ 它是执行顶点着色器，它是让你执行顶点着色器进行一个绘制的。
## 然后它会呃，这个按照 mode 函数 mode 参数指定的方式绘制图形
那这个 mode 方式，就是要绘制的一些基本的图元，就是前文所说的基本图元图形。 那是不是分成三种？ 一种点线，还有这个三角形？ 那可以看一下它可以接收的一些值，它可以接收这么多值。
看 gl 点 points，gl 点 points points 代表是点。 可以试一下。 g l 点 p o i n t s 它是一个点，然后，第二个参数先来看一下第二个参数。 第二参数代表是从，指定从哪个点开始绘制？
那啊不需要再指定了吧？ 因为这已经写了？ 你可以指定第零个？ 从零号点开始绘制，然后第二个？
## 然后第三个
参数？ 第三个参数是绘制这个图形你要用多少个顶点？ 现在是不是只只需要用到一个？ 现在绘制点？
只需要传一个就可以了。 现在来看一下的这个啊页面出没出来？ ，好像报错了？ 它报了一个 attach shader，需要传递两个参数？
看一下，我 attach shader 我是不是传少了？ 看下个 attach shader 它需要传递什么？ 这里，第一个是 program，第二个 shader？
## 然后这里，touch shader，传递两个没有问题？
但是它好像，我这块是传递两个，但是它啊说报错了？ 那这个错是怎么回事？ 来再来看一下上面，上面它说，上面是不是报报了两个警告？ 也就是说这两个警告里面，这两个警告出现问题了？
是这两个警告影响的下面这个的，因为这两个警告它使这个 shader 没有正常的。 获取到可以吧？ 它没有正常的获取到，所以，这个 shader 它并没有正常的生成，所以这里传的到了这个 attach shader 这里传入的，它就不是一个有值的了，它就是一个空的了，可以吧？ 所以，看一下的 shader 里面，shader 里面它报的是什么错误？
它说这个 parameter parameter 非法的名称是不是？ 我是不是写错了？ 看一下，com。 Complete，这个 shader meter. SHA D ER.，SHA D ER. A parameter, 应该没有什么问题？
## 然后里面，里面这个不是 complete ，这是 compile, compile, COM P IL E. 注意这是这个，P IL E. 再来看一下
刷新，这个是不是可以了？
## 然后他说 use program，我这拼错了，p r o use p r o g r a m，哎，p r o g r a m，这回来看一下刷新，是不是可以了？
## 然后他又报了一个错，说，error erase，shader programs in use，说没有 shader 程序是不是被用了？
看一下为什么没有 shader 程序？ 因为这个 program 我没有返回？ 最终应该返回这个 program ，没有用到程序？
## 然后这回，好像没有画出来？
看一下这里，我是不是 program 有问题？ 打印一下 p r p r g r a m。 下面分析，我刷新，它返回给我了？ 它有这个 program。
下面分析，这里。 应该没有问题。 ，那我这块也做一个判断吧，因为 program 它这块也有可以判断你这个到底有没有正常的返回。 这里给它来一个，也来一个这个 program，可以吧？
## 然后这个 p r o g r a m，然后这里变成了 get program 啊 p r o g r a m
可以吧？
## 然后再来看，然后这里就变了，这里面不是 compile 了，因为这块要的是编译的一个啊状态？
编译完成的一个成功的一个状态，它叫 compile status。
## 然后这里，要的应该是链接完成的一个状态，就叫 link ，link status
OK 吧？
## 然后把这块删一删，然后这块打印的是 get program info p r o g r a m info log
这回来看一下，刷新，没有问题，是不是？ 好像的这个位置有点问题？ ，位置为什么有问题？ 你看这，我穿一个一，你看一下，它出来了？
能看到吗？ ，为我说一下，这为什么会这样？ 这块是不是四个分量？ 四个分量，它会，它会怎么做？
它拿到这个分量之后，它还会做一个处理，就是每一个值，前三个值，都会把除以一个最后一个值，那让他们的每一项，让他们的每一项，这四个分量都在负一到一之间。 那这就是根据啊的这个Web GL的一个坐标系统了，它来定的。 那先来了解一下，这个Web GL它的一个坐标系统。 看到我设置的是零一？
那这个零一，你发现在中间？ 也就是说，这个Web GL坐标系统，啊来看一下Web GL坐标系统，它与真正页面上的一个坐标系统它是不一样的，与的Canvas的坐标系统也是不一样的。 那它的坐标系统就是，中间是为零零点。
## 然后两边一这边左边是负一点，右边是一点，上面是负上面是一点，下面是负一点，是这样的，可以吧？
那是这样的。 那可以把它理解为一个右手坐标系？ 右手的一个坐标系。 那这是这个WebGL的坐标系统，然后可以看一下这个Canvas和WebGL的一个坐标系统，它俩的一个关系。
你看Canvas的坐标系统是不是从左上角这点为零零？ 那WebGRL是中间这一点，也就让它平移了？ 把坐标轴平移了，并且单位长度变了？ 正常Canvas的这个坐标系，它的单位长度就是一个像素？
一个像素。 那这个，WebGRL的坐标长，这个单位长度呢是根据你的Canvas的一个大小来定的？ 因为它的最最左边是负一，最右边是一，它的区间就是负一到一之间的，它会把你的这个Canvas画布它的一个。 宽度，至为负一到一之间，可以吧？
至为负一到一之间。
## 然后这就是，这就是这个Web GL的一个坐标系统
那后面我还是会再啊再来说的，因为在Web GL里面，在Web GL里面，它的坐标系统是一个很重要的一个点，必须要理解它的一个坐标系统，才能啊很好的去理解绘图的一些啊位置的一些信息。 可以吧？ 那好，那这个点是不是已经实现了？ 点已经实现了。
那接下来来实现一个就是点鼠标点击的一个点，可以吧？ 鼠标点击的一个点。 现在只画了一个点？
## 接下来绘制一个动态的一个呃呃点，就是我希望的是我鼠标点击哪儿，它就给我画在那儿，可以吧？
那这样的点怎么办？ 我是不是这个位置就需要传递了？ 位置就需要传递了。 那传递的话，传递的话是不是就传递一个坐标？
传递的是一个坐标。 那，最常用的这个坐标是不是就是鼠标点击的某一个位置？ 那点击这个坐标最常见的是相对于我 covers 画布的？ 那这样的话，点击的一般都是 covers 啊画布的这个 covers 的坐标系统？
那就需要做一个转换，也就是说，如果要是传过来的是一个 covers 画布的一个坐标，例如我这块来一个变量，就是我。 要传进来的一个坐标，可以吧？ 为 e c 二，代表是代表是，我这是两二维的，可以吧？ 二维的，来个 a 栈 position，可以吧？
那我怎么进行一个转换？ ，我就需要，在这里我再声明一个变量，我再声明一个变量为 e c 二。 ，或者是float都可以。 来个position，我要怎么转化？
可以看一下，看一下这个图。 ，我画一个图，我在这里。 他们进行一个如何的转化？ 来，画个图。
OK吧，然后画个矩形，大概是这样的？ 把这个颜色换个颜色，换成黑色，让它浮，置于顶层，可以吧？ 它也置于顶层，置于顶层。 OK吧，那这是这个WebGL的一个坐标系统？
## 然后正常坐标，获能获取来的一个坐标，是不是相对于最左上角这个点的这块？
这个蓝色区域，它是这个画布的一个区域，可以吧？ 写的有点那啥。 OK，然后来写一下这个位置，应该是这个零？ 这是Canvas画布的零，这个Canvas Canvas。
canvas画布的零，canvas画布的零零点？ 这是这里，然后这里？ 这里？ 这里是不是就是canvas画布的这个n v s canvas画布的宽度width，还有零这一点？
但是这一点，这一点在这个哦Web GL里面，这一点坐标是多少？ 这一点坐标是不是应该是一一？ 这是Web GL坐标系统，它的坐标是一逗号一？ 那也就是说我要转化了？
如何进行一个转换？ 看，我这个随便一点，我现在就要随便一点，换个颜色，这就是我那点。 这就是我这一点，可以吧？ 这一点坐标，获取来的是 covers 哦 covers 的这个坐标，那这个坐标应该是这个 x y？
逗号 y，就管它叫 x y，可以吧？ 那这个 x y 也就是这个长度和上面这部分长度？ 来写一下，是这一部分长度是 x。
## 然后再来这一部分是 y？
这一部分 x，这一部分 y，换个颜色吧。 这个颜色是不是都重了？ 黄色可以吗？ 扎眼一点。
OK，这个也这个区间是 x，这个区间是 y？ 那想，相对于这个坐标系的话，WebGL 坐标系的话，它的坐标是怎么算？ 我是不是就可以通过比例进行一个计算？ 它的x轴，它的比例是不变的？
那也就是说，我这一部分比上我整个的这一部分，它的比例是固定的？ 也就是我的x这一部分应该是我的这个x比上我的y子？ 我这块来写一下，x比上y子，它应该等于，等于什么？ 是不是也是等于这一部分是一？
外部GL里面这是一加上，我这一部分x撇？ 括号一加上x撇？ 一加上x撇比上谁？ ，是不是比上二？
因为这一部分是负一，这到这儿是负一，这是一，那是不是就是二？ 那它俩是相等的吧？ 那再导一下子，你这块儿再导一下x撇应该等于什么？ x撇是不是就等于？
二倍的x二乘以x除以y子？
## 然后再减去一个一？
是这样的吧？ 这是，这是最终算出来的这个，计算完的这个作这个点？ 那y？ 相对y，y是不是也一样的？
y是y比上，这个高度？ y比上高度等于什么？ 是不是等于，我的这个y撇，y撇是不是这一部分？ 这一部分，也就是一减去y撇？
一减去y撇？
## 然后再比上啥，一减y撇，再比上二？
所以这样一来，y撇一计算，它应该等于什么？ y撇是不是应该等于a？ 再来看一下，y撇等于。 ，二y二乘以一个y比上一个height？
## 然后被一减？
一减去它？ 可以吗？ ，到这儿为止都能理解？ 那是撇。
现在这个x y是不是都已经做计算出来了？ 那只需要把这写一下就可以了。 那发现它俩是有一定的相有，有点相反的？ 它俩是互为相反数的。
你看这个。 ，一个是一减，一个是减一？ ，这块儿有不明白吗？ 为什么这块是啊一减吗？
一减是什么？ 这一部分是一？ 一减去这一部分y？ ，我要计算是这一部分y。
OK，那接着往下来，那我这块就应该分开来写了，因为两个都不一样。 来，float x等于什么？ 是不是应该等于a杠position的x？ 它的x可以这样来写，可以吧？
它的x乘以二除以y子？ 乘以二，乘以二除以一个y子，除以一个y子。 那这个宽度是不是也需要给它传过去？ 这个宽度也需要传。
那传进去，来，传进去。 那这样的话，这个宽度是不是谁都能用？ 谁都能用，谁都能用的话，直接来个uniform，uniform。 来一个 vec 二，这个 screen screen size 可以吧？
screen size， OK，然后比上这个 screen size 的 x 可以吧？ 它的 x 其实就是的 y 值。
## 然后最后再减去一个一点零？
我这为什么减一点零？ 因为这是浮点型，所以你这块。 所以你这块必须要用一个浮点数，因为在这个 J L S L 它是一个强类型语言，它是一种强强类型语言，所以它的一个类型必须是一一对应的，可以吧？ 它的类型必须一一对应的。
再接着 float y 等于什么？ a 杠 position ，应该是一点零减了？ 减去 a 杠 position，点儿。 a杠position点y，点y乘一个二除以一个screen size点y？
是不是就这样？
## 然后这块加这啊不需要加括号？
你这块可以给它加上，也可以不给它加，都一样，因为它的运算顺序优先级是乘除先，然后加减？ 后加减先乘除。
## 然后在这里传递的时候，是不是就需要把这些？
三个值都传，这两个值都传进去？
## 然后第三个值你可以自己传啊
## 然后最后一个值传个一，可以吧？
## 然后接下来就要传递这两个坐标了？
这两个坐标我刚才说怎么传？ 我是不是说，我点击某个位置，然后让它进行一个传递？ 那点击某个位置的话，我就需要给这个 canvas 身上添加一个点击事件？ 来个方格神吧，and event，来给 all canvas 身上。
点二 almost done,可以吧？
## 然后获取到这一点坐标，or一个x等于什么一点 offset x？
or一个y等于一点 offset y？ 可以吧？
## 然后接下来是不是就应该传递这个值？
传递这个值，如何传递？ 再来看，好，接下来要传递了。 传递的话，就需要。 要给它传递到这个存储位置上去？
这个GL，这个A杠position这个存储位置上去，那就需要先获取一下这个position的位置，可以吧？ 或一个A杠position，如何获取这个呃position的一个位置？ 通过GL身上的方法来获取，是GL身上的get attribute location。 为什么这块是attribute的？
就是因为哦获取的这个数据。 它的一个存储类型，它是这个 attribute，所以这块写的是 get attribute。 那这个下面是 uniform 的，就需要写的是 get uniform location 了。 所以这是有区别的，要注意一下。
点儿点 get attribute r a t t t r i b，然后注意这个 attribute 它没有后面的 u t u t e ，它只是直接到 b，然后后面来个 location。
## 然后这个方啊这个方法里面需要你传递两个参数，第一个参数呢就是呃这个程序
program这个程序，第二个参数是你要获取到的这个程序里面的一个变量，可以吧？ ，那来program，这是也叫program？
## 然后第二个是要获取到的这个变量，变量名我是不是就想获取这个a杠position？
直接拿过来，可以吧？
## 然后下面那个uniform也需要传？
所以这个uniform也给它拿过来，uniform这个呃screen size，screen size，这样第二get uniform。 uniform location？ 来个 program，逗号，这个 screen size？ screen size，OK吧？
## 然后接下来就要来传递了，怎么来传递？
这是不是说完了？
## 然后再来怎么来传递？
像 attribute 复制的话，attribute 变量复制的话，需要通过这个方法叫 gl 点 vertex attribute 三 f。 这个三 f ，你可以改成什么二 f 。 二f，或者四f代表什么意思？ 代表是由几个分量组成的？
也就是说，这个数据是由几个分量组成的？ 它是由x y z组成的，还是由x y组成的，还是由x y z w组成的？ 它是有几个分量，可以吧？
## 然后可以看一下，这块儿有这个webgl里面它的一个命名规范啊
它命名规范它是前边这个gl点vertex attribute。 它到这儿是基础的函数名，然后这个三代表是一个参数的一个数，这个f代表是参数的这个类型，可以吧？ ，f代表是浮点型，然后i代表是整型，能理解吧？ 那这是这两个，然后就可以往里传参了？
可以往里传参了，接着来传一下吧。 通过调用这个方法，这个方法叫什么了？ vertex attribute三f？ 来，在这里。
g l 点 or text or text attribute a a t t r i b 哦三 f？ 那这个你可以传，这个第一个参数，这个方法第一个参数再来看一下，第一个参数是你这个 location，你要传到的一个位置，就是刚才获取来的那个位置？ a gun position 那个位置，然后后面的是你赋的一个值，比如我这块 leg。 A gun position,然后赋的值应该是x逗号y逗号，然后，来个零吧，可以吧？
零点零。
## 然后再接下来，现在已经赋完值了？
还有一个还有一个值没赋值？ 还有这个 screen size 也没有赋值。 那这个它是 uniform 的？ uniform 的话有专门 uniform 的一个。
变变量赋值，就直接用 uniform 4f 或者 3f 都可以，可以吧？ 那这块儿来写一下，我写个 2f ？ 看一下会不会报错？ gl 点 uniform 2f，然后里面传 screen size 也是一样的，跟刚才那 attributes 两个值，第一个应该两个都是五百吧？
那我直接传 covers 点 covers 宽度，covers 高度，可以吧？ 怎么又出广告了？ c n v s covers的宽度和covers的高度，可以吧？ 那我现在赋完值了？
赋完值了，接下来？ 再往下啊看，并不是说赋完值之后就可以用了。 看一下，赋完值之后到底能不能绘制？ 来，直接拿过来绘制一下。
把这个 JavaScript 拿过来放在这儿？ 来，看一下，我刷新，报错了？ 他说 Uniform ，我这块儿是不是写错了？ U N I FORM 哪里的 Uniform 写错了？
着色器里面的 Uniform 写错了， U N I FORM，刷新， U N I ， U N I FORM。 刷新，这回呢又错了！ 它又告诉我这个乘啊乘减，它说我这个里面数据类型不对，我哪里？ 我这块乘的数据类型不对，看到了吗？
因为我这块是一个浮点型，所以这里面所有的都应该是一个浮点型。 这块都是浮点型。 这回，再来看一下刷新，是不是可以？ 但是好像不好使。
这回来看一下，我是不是没有执行这个函数？ 没有执行半径。 event, 我执行一下板子event，然后我在这里打印一下我的x y坐标，可以吧？
## 然后下面分析，刷新，点击，又报错了，三f is not a function，attribute，我看一下，我是不是函数名写错了？
vertex attribute, v e r t e x，t e x又写错了，名字写错了。 刷新，点击，没问题？ 但是你发现我这个color是不是变了？ ，这是因为我没有清空我的这个颜色，颜色缓冲区，可以吧？
我每次点的时候，它是不是都到一个位置上去？ 看到了吧？ 那现在是不是就实现了一个动态的去添加一个顶点的一个坐标的一个问题？ 那如果想要把所有的顶点都留下，怎么办？
我是不是就可以把顶点的坐标保存到一个数组里面去？ 我可以在前面 or 一个 points？ 等一个数组，然后我在这儿的时候。 ，这里我这个 points 点 push 可以吧？
我 push 一个 x 的号 x 的号 y 可以吧？ 我把 x y 都 push 进去，然后接下来，我在这块儿绘制的时候，我只需要啊这个循环调用什么就好了？ 循环调用就好了。 来，for 循环一下。
for or 一个 i 等于一个零，i 小于 i 小于一个 point p o i n t s points less i 加加，可以吧？
## 然后这里再接着往下啊
再接着往下，我是不是就应该调用一下这个方法？ 调用一下这个方法，然后里面传的应该是 points 点 x，points 的第 i 项点 x？
## 然后 points 的第 i 项点 y？
## 然后这块你可以传第三个参数，如果你嫌麻烦的话，你可以不用传，你这块直接写个二 f 就可以了，可以吧？
## 然后绘制
绘制也放在这儿，可以吧？
## 然后现在来看一下，我刷新，点击点击，是不是又出来了？
这是我循环绘制的，可以吧？
## 然后我如果现在想要改变我这个颜色，每个顶点的颜色怎么办？
也就是说，的颜色也需要传进去？ 那就需要把这里面的颜色再重新的去啊声明一个变量？ 那这个变量叫什么？ ，这个变量。
Color,？ 这个color每一个都不一样。 那应该声声明什么类型的一个变量？ 这个color需要传过来？
那color，颜色是不是也属于每个顶点的一个特点？ 那每个顶点特点，就需要也需要传递到这个顶点着色器里面去，可以吧？ 所有的数据都是需要经过顶点着色器的，能理解吧？ 那在这里如果要想再来一个变量的话，就需要用varings varing这个变啊这个声明方式就是。
可变变量，来个 vec 四等于一个 a 杠 color，f 杠 color 吧，或者 v 杠 color 可以吧？
## 然后这里面就可以传递这个 v 杠 color，可以吧？
每一个颜色都不一样。
## 然后这个 v 杠 color 是不是需要在顶点着色器里面也声明一下？
因为它是需要通过顶点着色器里面传过来的。 vec 四，然后 color，然后这个啊 color 怎么来？ 传，怎么来让复制？ 这个 color 不能直接复制，这个 color 只能再通过另一个变量来进行一个复制。
那另一个变量就是顶点的一个信息了。 那每一个顶点它是不一样的，就需要再定义一个 attribute 哦 v e c 四 a 杠 color。
## 然后在这里，在顶点着色器里面对其对这个 v 杠 color 进行一个复制，复制 a 杠 color，可以吧？
## 然后只需要传递这个 a 杠 color 就可以了，好吗？
## 然后在哪里传递？
那我这样呗，每每次点击的时候，我让这个 color 我也入了一个 color，然后这个 color 等于什么？ ， color 是三四位的？ 四位的 RGBA 。 那四位的每一位我都让它这个叫什么？
随机产生可以吧？ 每一位都随机产生。
## 然后注意，在这里用到的这个 RGBA 值，这个颜色值，它都是从零到一之间的，可以吧？
都是从零到一之间的。 math点 random，它就不是从零到二十五了，它是零到一之间的，所以直接全都是 math点 random，可以吧？ OK吧？ 这是这样的一个值。
我得需要拼接？ 它是一个字符串。
## 然后再来加上
逗号，或者这块可以这样？ 我这块不用写这么多。 这个 color 我也可以不用声明，我直接把这个 raster render 直接传，是不是就可以？ 如何传？
我直接把这个 color 传进去吧。 ， color 是一个坐标。 来， color。 每一个它都不一样？
它都是由四位组成的。 那四位，我给它这样再来一个函数，就来让它随机产生我这个 random ，随 random color 可以吧？ 随机产生我的 color 值的。 or 一个 r 值等于 random 等于 math 点 random r e n d o m。
or 一个 b r g math 点 random。 我一个a值，RGB，b值，math点render，然后a值我就让它，在零点五到一之间，可以吧？ math零点五，零点五到一之间的话，我应该怎么来做？ 零到一之间出，零到一之间。
那就是零点五加上 minus 点 random 乘以一个零点五？ 主要是加上，没问题？
## 然后最后 return 一个，括号，括号加上
r加上逗号，加上g加上逗号，加上b，加上b，加上逗号，逗号再加上一个a，再加上一个括回？
## 然后这块产随机产生，把这个color拿过来
可以吧？
## 然后这 push 进去的时候也有个 color 值，可以吧？
## 然后这里在赋值的时候，是不是也需要给这个 color 赋值？
那需要获取到 color 的一个存储位置。 我一个 a-杠 color，杠 color 等于 gl 点 get attribute location program 然后 a-杠 color，可以吧？
## 然后要往这个 color 里面也传 gl 点 vertex attribute
这应该是几？ Attribute，这是四位浮点型，是不是？ ，那这样吧，它既然这是要传递每个哦分量的一个坐标？ 那我这块传四位，那我这块就不需要拼接了？
这块我就直接给它返回r逗号g逗号b逗号a，是不是就可以了？ 都返回回去就可以了。 那我这里面传的，就是。 a杠color，逗号，points的第i项，它的r，第i项color的i值？
## 然后这里也可以怎么做？
也可以把这个color，给这个color啊传递一个数组？ 把这个color用一个数组的形式，然后直接放进去都可以。 那先这样来写，可以吧？ r值。
points, the I项. Color. 我这样写是不是每次都需要调用一下它？ 那我给它拿出这声明可以吧？ 我一个 color 等于 v item color 吧，等于它，可以吧？
## 然后直接 item color 加它，item color. 点r点r g？
item color点a b，item color点a，可以吧？ ，现在是不是就也就写完了？ 现在来看一下，刷新。 ，我报错了，very我写错了，verying verying少一个i，这块儿也是少一个y。
Y，刷新。 ，报错了，float四十九，float这里，这里我是不是又写错了？ 哪里是float浮点型的？ 我再来看一下，float有空格，我是没有引号吗？
都有，这里是不是没有什么问题？ 这是怎么回事？ 他说这个精度的一个问题，他说没有默认的一个精度，看到了吗？ 对于浮点型的一个数据，那这样给它加一个精度呗？
在这个片源着色器里面，因为片源着色器里面是没有精度的，所以就需要给它加一个默认的一个精度。 默认精度前面这块有，你可以看一下，默认精度它有这么几种，精度的限定字有这么几种：高精度、中精度、低精度。 ，然后简单了解一下就可以了。 高精度它是顶点着色器里面最低的一个精度，中精度是介于高精度和低精度之间，它是片元着色器最低的一个精度，然后低精度它是低于中精度的，表示可以啊啊可以表示所有颜色。
那就给它设置一个？ 怎么来设置？ 怎么来设置默认的一个精度？ 只需要用关键字叫 precision p precision p r e c i s i o n。
Precision, okay? Right. Then we add an accuracy value. Then we add a default one, medium accuracy, okay? I let it use medium accuracy. Medium, how do you spell it? Let me see. Here, right?
Medium. Medium. Medium. Medium. Then float, set a float decimal type, right? Let's look at this. Refresh. Is it okay? It's wrong again. Random. R E AD O M. 拼错了？ 哪里拼这儿？
R E AD，R E A N，R E A ND O M，对吗？ 刷新这回，这回是不一样了？
## 然后你看这个背景颜色，如果你想要这个背景颜色的话，只需要把这个呃初始化这一部分放到的点击事件里面去
看一下，这回应该它只能点击一个点吧？ 看一下，也是可以的？ 点击很多个点，毕竟这是循环。 去，去绘制的？
这样的话，是不是就可以了？ 看到了吗？ 可以吧？ 点击哪儿就出来，这块没有问题吧？
那好，这堂课主要就是来啊实实现一下绘制点，对吗？ 绘制顶点，绘制每个点，并且还教了如何动态的去添加点？ 那我不知道掌握的怎么样？ ，在上完本堂课之后。
希望可以自己回去，捋一下这个流程，可以吗？ 捋一下这个流程。 那可能很多都说，这个这个绘制的这些方法我记不住怎么办？ ，你只需要把这个流程记住就行了。
## 然后这些方法，到时候就是你用到的时候再去查它就可以了，可以吧？
那好，本堂课就到这儿，那下一堂课再见，拜拜。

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

**`frontend-webgl-master/frontend-webgl-master/lesson2-绘制图形/lesson1-绘制点.html`**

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
        void main () {
            float x = a_position.x * 2.0 / screenSize.x  - 1.0;
            float y = 1.0 - (a_position.y * 2.0 / screenSize.y);
            gl_Position = vec4(x, y, 0, 1);
            gl_PointSize = 10.0;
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
        var screenSize = gl.getUniformLocation(program, 'screenSize');
        var a_color = gl.getAttribLocation(program, "a_color");
        gl.uniform2f(screenSize, oCanvas.width, oCanvas.height);
        function bindEvent() {
            var points = [];
            oCanvas.onmousedown = function (e) {
                gl.clearColor(0, 0, 1, 1);
                gl.clear(gl.COLOR_BUFFER_BIT);
                var x = e.offsetX;
                var y = e.offsetY;
                var color = randomColor();
                // console.log(x, y)
                points.push({
                    x,
                    y,
                    color,
                });
                for (var i = 0; i < points.length; i++) {
                    var item_color = points[i].color;
                    gl.vertexAttrib2f(a_position, points[i].x, points[i].y);
                    gl.vertexAttrib4f(a_color, item_color.r, item_color.g, item_color.b, item_color.a);
                    gl.drawArrays(gl.POINTS, 0, 1);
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

⬅️ 上一篇：[WebGL初识](2-WebGL%E5%88%9D%E8%AF%86.md) ｜ 下一篇：[1-WebGL之绘制三角形](4-1-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E4%B8%89%E8%A7%92%E5%BD%A2.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
