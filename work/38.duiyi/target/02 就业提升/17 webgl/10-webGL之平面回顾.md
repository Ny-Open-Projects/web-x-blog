# webGL之平面回顾
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 26 分钟 ｜ **篇目**：1426 / 2037

**导语**：WebGL 平面篇总复习——GLSL（存储限定符/数据类型/精度/内置变量）、三大坐标系、API 清单（着色器→程序→数据→绘制→纹理）。记忆锚点：**attribute 顶点属性、uniform 全局、varying 顶点↔片元共用**；**vec4 第四位是齐次坐标（各项除以最后一位）**；**drawArrays 与 drawElements 参数顺序不同**。

## 本篇路线

- **GLSL 存储限定符**：**attribute**（顶点属性）/ **uniform**（全局变量，所有顶点共用）/ **varying**（可变变量——**顶点着色器与片元着色器之间的数据交互/共用变量**）
- **数据类型**：vec2 / vec3 / vec4（分量为 2/3/4 的浮点矢量）；**vec4 第四位 = 齐次坐标**——片元处理时**各项除以最后一位**（(2,3,4,2)→(1,1.5,2,1)），目的：转进 WebGL 的 **-1~1** 范围
- **precision 精度**：片元着色器浮点无默认精度 → **precision 关键字声明**：**highp 高 / mediump 中 / lowp 低**
- **内置变量**：顶点着色器 **gl_Position**（vec4 顶点坐标，**必须赋值**）+ **gl_PointSize**（点大小 float，可不赋默认 1）；片元着色器 **gl_FragColor**（片元颜色，**必须赋值**）
- **三大坐标系**：
  - **WebGL**：原点中心、x 右正 y 上正、范围 **-1~1**；**z 轴垂直页面向里**
  - **canvas**：原点左上角、x 右正 **y 下正**、范围 0~宽/0~高；**z 轴垂直页面向上**
  - **纹理**：原点**图片左下角**、x 右正 y 上正、**宽高均为 1**；无 z 轴
  - 设备坐标：页面左上角 (0,0)
- **API 清单**：
  - **着色器**：createShader(type)——**gl.VERTEX_SHADER / gl.FRAGMENT_SHADER**；shaderSource(shader, source) 加数据源；compileShader 编译；getShaderParameter 查编译状态（true/false）；getShaderInfoLog 错误日志
  - **程序**：createProgram → **attachShader(program, shader)（两个都要添加）→ linkProgram（让两个着色器建立联系）→ useProgram**；getProgramParameter 查状态
  - **数据**：getAttribLocation / getUniformLocation 取存储位置；**缓冲区五步**：①createBuffer ②bindBuffer ③bufferData ④**vertexAttribPointer（location、size 分量数、type、normalize 归一化、stride 分量字节数、offset 偏移）** ⑤enableVertexAttribArray 启用；uniform 赋值 **uniform4f(location, x,y,z,w)**、矩阵 **uniformMatrix4fv(location, false, matrix)**
  - **绘制（参数别混！）**：**gl.drawArrays(图元, first 从哪个顶点开始, count 画多少个顶点)** vs **gl.drawElements(图元, count 画多少个, type 索引值类型, offset 从哪开始)**
  - **图元**：gl.POINTS / gl.LINES（线段）/ gl.LINE_STRIP（折线）/ gl.LINE_LOOP（闭合线段）/ gl.TRIANGLES / gl.TRIANGLE_FAN / gl.TRIANGLE_STRIP
  - **纹理**：createTexture 创建 → 加载图片 → **激活纹理单元 → 转换坐标系 → bindTexture 绑定 → 设置纹理参数（最好全写上，少一个可能出问题）→ texImage2D 传图片数据给 GPU → uniform1i(location, 纹理单元索引)**
- **三维比二维多的**：**模型变换（旋转/平移/视口调整都是矩阵乘坐标）** + **视角问题（正交投影 vs 透视投影，下堂课专门讲）**
- 记不住没关系，回去看；下堂课 WebGL 三维绘图

## 正文

### 一、GLSL 着色器语言回顾

**存储限定符（修饰符）三种**：

- **attribute**：与顶点相关的属性——每个顶点各自的信息
- **uniform**：**全局变量**——所有顶点都用同一个
- **varying**：**可变变量**——**顶点着色器与片元着色器之间的数据交互**：顶点着色器里修改它，片元着色器里能用到（两着色器共用的变量）

**数据类型**：vec2（两个分量）/ vec3（三个）/ vec4（四个）浮点矢量。**vec4 的第四位是齐次坐标**：例如 (2,3,4,2)，片元处理时**每一项都除以最后一位**，把最后一位化成 1——变成 (1, 1.5, 2, 1)，坐标取前三项。目的：**把坐标转化到 WebGL 的 -1~1 范围内**（前面几位一般不会比最后一位大，(1,2,2) 除以 2 → (0.5,1,1)）。

**precision**：片元着色器里浮点数**没有默认精度**——要用 precision 关键字声明：**highp（高）/ mediump（中）/ lowp（低）**。

**内置变量**：

- 顶点着色器：**gl_Position**（vec4 顶点坐标，**必须赋值**，不赋没位置）；**gl_PointSize**（点大小，float，**可以不赋值，默认 1**）
- 片元着色器：**gl_FragColor**（片元颜色，**必须赋值**，不赋没颜色）

### 二、三大坐标系

| 坐标系 | 原点 | x 轴 | y 轴 | 范围 | z 轴 |
| --- | --- | --- | --- | --- | --- |
| WebGL | **中心** | 右正 | **上正** | **-1 ~ 1** | **垂直页面向里** |
| canvas | **左上角** | 右正 | **下正** | 0~宽 / 0~高 | 垂直页面向上 |
| 纹理 | **图片左下角** | 右正 | 上正 | **宽高均为 1** | 无 |

设备坐标就是页面左上角 (0,0) 起算。坐标转换：canvas 坐标**通过数学变换在顶点着色器里计算**成 WebGL 坐标——忘了就回去看第二、三堂课。

### 三、API 清单

**着色器四步**：

```js
gl.createShader(type)        // type: gl.VERTEX_SHADER / gl.FRAGMENT_SHADER
gl.shaderSource(shader, src) // 给着色器添加数据源（写的着色器代码）
gl.compileShader(shader)     // 把字符串编译成着色器语言
gl.getShaderParameter(shader, gl.COMPILE_STATUS)  // 编译状态 true/false
gl.getShaderInfoLog(shader)  // 失败时的错误日志
```

**程序四步**：createProgram 创建着色器程序 → **attachShader(program, shader)**（**两个着色器都要添加**）→ **linkProgram**（添加进去的两个着色器原本没关系，link 才建立联系）→ useProgram 使用；getProgramParameter 查程序状态。

**传递数据**：先 **getAttribLocation(program, name)** / getUniformLocation 拿存储位置。**缓冲区五步**：①**createBuffer** 创建缓冲区对象 ②**bindBuffer** 绑定 ③**bufferData** 绑定数据 ④**vertexAttribPointer(location, size, type, normalized, stride, offset)**——为变量添加数据：location、**size 分量个数、type 类型、normalized 是否归一化、stride 每个顶点分量的字节数、offset 偏移量** ⑤**enableVertexAttribArray(location)** 启用。**uniform** 赋值：**uniform4f(location, x, y, z, w)**（四位分量）；矩阵：**uniformMatrix4fv(location, false, matrix)**（第二参数固定 false，第三参数是矩阵）。

**绘制**——**两个方法参数顺序不同，千万别混**：

- **gl.drawArrays(图元, first, count)**：first=**从哪个顶点开始**、count=**一共画多少个顶点**
- **gl.drawElements(图元, count, type, offset)**：count=画多少个、**type=索引值的类型**、offset=从哪开始

**图元**：gl.POINTS（点）、gl.LINES（线段）、gl.LINE_STRIP（折线）、gl.LINE_LOOP（闭合线段）、gl.TRIANGLES、gl.TRIANGLE_FAN、gl.TRIANGLE_STRIP。

**纹理流程**：createTexture 创建纹理对象 → 加载图片 → **激活纹理单元 → 转换坐标系 → bindTexture 绑定纹理对象 → 设置纹理参数**（**最好全都写上**，少写一个可能出问题）→ **texImage2D 把图片数据传给 GPU** → **uniform1i(location, 纹理单元索引)** 传递纹理数据。

### 四、三维的增量与收尾

以上是二维平面篇的全部。**三维（立方体）比二维多的**：**模型变换**——旋转、平移、调整视口，**全部通过矩阵乘法计算**（不懂矩阵不要紧，记住「**变换 = 把对应矩阵乘以坐标**」）；外加**视角问题**——正交投影还是透视投影，下一堂课专门讲。记不住没关系，多写多用，忘了回来翻这个总结。

## 本篇要点

- **三种修饰符**：attribute 顶点 / uniform 全局 / **varying 顶点↔片元共用**
- **vec4 第四位=齐次坐标**（各项除以末位），转 -1~1；**precision highp/mediump/lowp**
- **gl_Position 必赋 / gl_PointSize 默认 1 / gl_FragColor 必赋**
- **坐标系**：WebGL 中心 -1~1（z 向里）；canvas 左上 y 向下；**纹理左下宽高 1 无 z**
- **API 链**：着色器（创建/源/编译/查状态/日志）→ 程序（attach→**link**→use）→ **缓冲区五步** → uniform4f / uniformMatrix4fv
- **drawArrays(图元, first, count) vs drawElements(图元, count, type, offset)**——参数顺序不同
- **纹理七步**到 uniform1i；**三维增量 = 模型变换矩阵 + 视角投影**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课做一个回顾，回顾一下之前讲的一些内容。 之前都学了哪些？
## 回顾一下
## 然后我现在新建一个 HTML 文件，然后总结一下，可以吧？
OK，然后开始的时候，第一堂课是不是只来了解了一下 WebGL？
## 然后呃这堂课回顾一下这个 WebGL 在绘制的过程当中，都用了哪些知识？
都用了哪些知识？ 都学到了哪些知识？
## 首先，第一个比较重要的是不是就是这个 GLSL GLSL？
一个着色器，这个着色器语言？ 着色器语言。 那着色器语言里面都学了哪些？
## 首先，着色器语言里面应该有这个声明变量？
变量声明，那变量声明的一些存储数据类型。 声明里面有个存储，变量类型？ 也就是也管它叫修饰符？ 也管它叫修饰符。
那这个存储变量类型都有哪些？ 最常用的是不是这个 attribute？ 代表的是 attribute，代表是与顶点相关的一些信息？ 属于自己的每一个顶点的啊一个属性？
属于顶点属性的一个修饰符。 那除了它之外还有什么？ 还有个 uniform 吧，f o r m，代表的是全局的？ 写上点儿，写上点儿注释，这是全局的。
全局变量，也就是说所有顶点都有都用到这个变量了？
## 然后 attribute 呢是属性修饰符？
属性修饰符， OK，好，全局变量修饰符。 那除了他们俩之外，是不是还有个 variance？ varying， v a r y i n g？ varying 代表的是可 变变量，可变变量修饰符？
## 然后可变变量它是用来做什么的？
是不是用来啊把这个顶点着色啊顶点啊顶点着色器和这个片源着色器之间的一个数据交互的？ 数据交流的，也就是说在顶点着色器里面去修改这一个变量，然后在片源着色器里面可以作用上？ 也就是顶点着色器，着色器与片元着与片元着色器共用的片元着色器共用的共用的变量？ 就是它俩共有的一个变量。
可以吧？ 那这是这三种着色，这三种修饰符？ 我换个行，要不然这看着有点太别扭了，可以吧？ 那这是变啊存储数据类型？
存储变量类型。 那除了它之外，是不是还有个数据类型？ 数据类型就是声明变量的每一个变量的一个类型了？ 变量类型它都有哪些？
啊最开始二维平面内的一个图形，用到的是vec。 第二？ 代表的是二位浮点型数据？ 就是两个分量的，两个分量的，两个分量的浮点型数据，可以吧？
VC还有VEC三是不是也用到了？ 还有VC四？ VC三与VC二是不是区别就是这个是三三个分量的？ 分量VC四四个分量。
四个分量。
## 然后此处说一下这四个分量啊
正常一个立体图形，用三个分量是不是就可以了？ 那它第四个分量是做什么？ 例如我有一个坐标是这个二三四二二三四二，那这个坐标代表什么意思？ 前面这个二三四代表的是这个x轴、y轴、z轴的一个坐标，然后最后一个它代表的是。
一个其次坐标，其次坐标，这个第四位，第四位，第四位代表其次坐标。 那这个其次坐标有什么用？ ，就是把的每一项，它会，在偏源着色器里面，它会把每一项都除以最后一项，把它转化成啊相应的一个坐标值，能理解吧？ 也就是相当于它把每一项都除以这个值，把最后一个位啊置为一。
能理解吧？ 把最后一位置为一，也就是它最后变成一，逗号一点五，逗号二，然后逗号一。 这样一来，它的坐标就是前面这个了，能理解吧？ 它的坐标就是前面这个了。
只不过，这个其次坐标有什么用？ 就是要把前边的这些量，转化成的一个呃Web GL里面的一个数。 那在Web GL里面的一个坐标轴，它是负一到一之间的？ 所以它就是想让它转。
换成这个小于一的一个数，小于一的一个数。 那一般前面这没有比后面最后一位大的，前面这几个数没有比最后一个位大的。 例如前面这是一啊二三，一二一一二二吧一二二，然后它会转换完了之后就是零点五一，那它的坐标就是零点五一一，能理解吧？ 这就是补位的一位。
## 其次坐标管第四位叫其次坐标
## 其次，坐标的分量，分量，OK吧？
这写写到上面吧，OK吧？ 这是数据类型。 那除了数据类型之外，是不是还用到了一个精度？ 你看在写这个片元片元着色器里面，在赋值这个颜色值的时候，是不是如果啊你要是想把这个颜色值动态的传进去，片元着色器里面这个颜色的一个浮点型，它并没有一个精确精准度？
并没有一个精准度。 那要想设置精准度的话，只需要通过这个 pers perspective？ per per per per 不是 perspective precision？ precision 啊 precision 这个属性，这个关键字来是来声明这个精确精准度。
## 然后精准度有三种类型，一个高精准度？
high 叫 high？ 就是高精准度，高精准度。
## 然后还有个中度精准度？
d u m p d i u m p吧，这是中度中精准度，然后还有个低精准度，是不是就是 loop， loop，低低精准度，可以吧？ 那这是这些，那除了这个这些之外，是不是还有就是边缘着色器里面的一些内置变量？ 边 边缘着色器，边缘着色器中的内置变量，还有顶点着色器里面内置变量？ 顶点着色器中的内置变量，顶点着色器里面内置变量有哪些？
只有两个吧？ 一个是，GL position？ POSITIN，还有一个是GL size，point size？ PO。
i n t ，z z e，一个代表的是顶点坐标，那它的类型是四位浮点型？ 这样的一个矢量，四位浮点型矢量，那这些它都是矢量？ OK，然后 g l position point size ，它代表的是它代表的是点的一个大小？ 它的一个单位是这个，它是一个浮点型数？
float 这个类型的。
## 然后再来说一下这个 g l position，在顶点着色器里面，g l position 是必须要去赋值的，必须要去赋值的
g l point size 是可以不赋值的，可以吧？ 它是可以不赋值的。 不赋值的话，它默认是一，它是有默认值的。 上面这是没有默认值的，可以吧？
## 然后片元着色器里面，它有一个内置变量叫 g l，flag，叫 flag color ，叫 flag flag color ，不是 flag flag color
代表的是这个颜色？ 片源的颜色，片源颜色是不是也是需要你去赋值的？ 也是需要你去赋值的！ 你不赋值，它也是没有颜色的，可以吧？
那这是这个内置变量。 除了内置变量之外，是不是还学了一些什么坐标的旋转？ 坐标系的一个旋转，坐标的一个旋转，坐标的一个旋转。 那坐标转换的话，是不是就需要通过这个？
covers的坐标进行一个模型转换？ 这个转换的话，是不是就是两个矩阵的一个乘积？ 坐标转换，转换，通过covers，通过covers的大小计算WebGL的坐标？ ，通过 Caros 的坐标计算 Web G R 的坐标，是不是就是最开始？
下面分析之前代码。 ，第二节？ 把第二节拿过来拖过来。 ，进来了。
## 然后可以看一下第第二堂课，在绘制点的时候，这块还没有？
下面分析，拿你讲的这儿。 看这里吧，只需要通过一些相啊一些数学上的一个变化？ 数学上的一个变换，然后来实现。
## 然后只需要通过呃在片元着色器的哦不是顶点着色器当中进行计算这个顶点坐标？
这样的话，传入的是一个canvas的坐标，是不是就可以了？
## 然后通过这个顶点着色器，来计算每一个点的一个坐标，它是通过数学一些计算，这是通过数学计算，然后
这是这个坐标轴转换，坐标轴转换。 ，如果不理解的话，可以回去看一下那堂课，可以吧？ 看一下第二堂课，第二堂课、第三堂课了，三角形第第三堂课了吧？ ，然后再接着往下，再接着往下就是坐标轴了？
坐标轴，坐标轴。 那坐标轴分为什么？ 坐标轴是不是分为WebGL的一个坐标系？ 坐标系。
还有 covers 坐标系，还有什么有坐标系？ 纹理坐标？ 纹理坐标系，纹理坐标系。
## 然后再还有什么？
没了吧？ 应该差不多这些？ 差不多这些。
## 然后 Web GL 里面的坐标系是什么？
水平向右？ ，圆心点，先先说原点，原点，原点。 点在 y-axis 的中心点？
## 然后水平方向，水平方向单，水平方方向单位长度是负一到一？
负一到一。 竖直方向？ 这是从左到右，这是从左到右。 竖直方向？
竖直方向。 竖直方向从上到下，从上，从下到上吧，从下到上，从下到上是负一到一？ 负一，负一到一，可以吧？ 那 curves 坐标？
它的圆心点，原点，原点不能说圆心点，原点在 curves 的左上角？ 左上角，然后水平向右为 x 正轴。 向右为 x 正轴，竖直向下，直向下为 y 轴正轴？ 那纹理坐标？
纹理坐标不一样了吧？ 纹理坐标是你这个纹理的一个大小？ 看这里，来找一下纹理坐标，把它也拖进来。 纹理坐标，看一下这个图。
纹理坐标是不是也就这个方向上的？ 看。 这个是零零点？ 右下这是左下角是这个零，然后这是一零，然后这是零一？
是这样的。 那来写一下纹理坐标，这儿呢。 纹理坐标原点在图片的左下角，左下角，水平向右为正轴。 图片宽度为一，可以吧？
## 然后垂直竖直吧，竖直向上为y轴
## 然后图片高度为一，可以吧？
## 然后这个WebGL里面的z轴在哪儿？
这个水平方向是x轴？ 从左到右，x轴。
## 然后竖直方向从下到上，y轴？
y轴。 那z轴？ ，外部G R的z轴是垂直于啊平面，垂直于页面，向里的，向里为z轴，可以吧？ 垂直于页，垂直于页面。
为 z 轴，那 covers 的 z 轴？ 是垂直于页面向上？ 垂直页面向上为 z 轴。 纹理坐标是没有 z 轴的？
那这些这是坐标系，这是坐标系。
## 然后坐标范围，我刚才这是不是也写了？
WebGL 是负一到一，covers 就是从它的零到它的一个宽度，零到它的一个高度？
## 然后还有什么坐标？
设备坐标就不用说了，设备坐标就是从的页面的左上角这一点？ 页面的左上角这是零零，然后向下向上，不是向左，不是向右，这是右，左右都分不清了，左右都分不清了那这是这个坐标轴？ 那坐标除了坐标轴之外，还学什么了？ 是不是WebGL的一些WebGL的API，一些API？
一些API，那都有哪些？
## 首先
随便拿一个，就拿圆柱体吧。 这个比较复杂了，这个比较复杂，所以用到的东西比较多。
## 首先是这个呃shader？
就是创建这个着色器？ 创建着色器，创建着色器里面有这个，create shader，还有shader shader source？ create shader代表的是创建这个着色器？ 我把这些都写出来，创建着色器的创，这是着色器，可以吧？
着色器shader。
## 然后它的一些方法，它的方法都有什么？
g l点，然后把它copy过来？ g l点，g l点，它create shader，然后create shader里面需要传递什么？ 过来再看一下，传递一个类型？ ，传递一个type，创建着色器，可以吧？
创建着色器，type为类型为着色器类型，那type的值有。 那些 type 取值，一个是 GL 点啊点 vertex T E X shader S 杠 SHA D ER SHA D ER？ 还有一个，片元着色器吧，GL 点，GL 点，GL 点。 frag fragment？
FR A G M EN T fragment. Shader,可以吧？ 那这两个着色器，这是这两个着色器，这两个类型。 那除了创建之外，再回过头来看一下还有什么？ 还有 shader source？
这个代表的是要把着色器和这个着色器代码进行一个连接？ ，添加这个，把它拿过来，直接把这个 copy 过来吧。 它copy过来，代表的是，添加位着色器位位着色器添加数据源，可以吧？ 位着色器添加数据源。
## 然后里面的shader代表的是着色器，着色器对象
这是创上面这个创建着色器对象，OK吧？
## 然后下面
source呢是数据源，数据源及写的着色器代码？ 还有什么？ 再来看，还有这个 compile shader， compile shader 代表的是要编译这个着色器？ 把这个字符串，这是编译着色器，将。
字符串将这块传递过来的数据源是一个字符串？ 将着色器，将字符串转换成着色器语言，将字符串编译成着色器语言，可以吧？
## 然后再接着还有什么？
还有调用这个方法？ 这个方法，判断的是这个编译的一个结果，看到了吗？ 编译的一个。 个状态，编译的一个状态。
来，它这是编译返回，这是返回编译着色器的状态。 这块是成功状态，这应该是成功状态。 如果它要是成功的话，成功编译了，就是说你着色器语言里面没有任何的问题的话，它会给你返回一个true。 返回值为 true，或者是 true ，true，或者是 false。
如果你正确的编译成功了，它也会给你返回一个 true； 如果错误了，它也会给你返回一个 false 。
## 然后这个 shader 我也不用写了，这个 shader 就是着色器的对象，着色器对象，可以吧？
## 然后再来看还有什么，还有这个方法？
打印的是如果它要是错了，它会打印一个 log，就是一个错误的一个信息。 ，这个返回。 错误信息着色器代码着色器代码的错误日志，可以吧？ OK吧？
那这是所有的着色器？ 创建着色器，然后接下来还有什么？ ，创建一个程序？ 创建完着色器之后，需要把这个着色器放到程序里面去执行？
那创建程序一个第一个是program？ 来，这是。 ，这是程序，程序 p r o g r a m，可以吧？ 这是着色器程程序，然后把这个程序拿过来，这是创建程序。
那这个程序它是着色器的一个程序，所以这块我就不多写了，这块知道它是一个着色器程序就可以了。 那创建着色器程序，需要把这个着色器两个着两个着色器代码是不是都给它添？ 添加到程序里面去？ 那添加程序的方法就是这个 attach shader 添加着色器，添加着色器。
## 然后第二个代表的是一个 shader ，第一个参数 program，这 p r o g r a m 代表的是嗯要添加的程序？
## 然后 shader 呢是要往 程序里面添加的着色器，可以吧？
着色器对象，它是一个着色器对象，可以吧？ 那还有什么？ 还有这个连接这个主着色器？ 那两个对象，两个着色器是不是没有关系？
我要把这个程序，你通过调用这个方法，可以添加着色器。 那两个着色器你都需要添加。 那这两个着色器添加进去之后，它俩是没有关系的。 需要给它建立联系？
那就可以通过这个 link program ，代表的是。 这个，连接链接着色器程序可以吧？
## 然后还需要用一下这个着色器？
那通过use来使用？ 用使用着色器，然后着色器里面是不是也有判断状态的？ 也有判断状态，就是这个方法，我不写了，自己写一下，可以吧？ OK，然后这个是程序这一部分，程序这一部分完事儿了之后，是不是就开始渲染了？
程序这一部分完了之后，就开始渲染了。 渲染的时，渲染之前是不是还需要往里传递一些数据？ 传递数据，那传递数据就首先需要获取到这个存储的一个位置，获取到存储位置，就需要调用这个i。 Get attribute location,或者 uniform location。
那这个是根据你这个存储的位置的一个样式啊属性来定义的？ 那接下来这个管它叫 attribute a t t attribute属性啊属性，可以吧？ ，这个属性怎么来获取？ 获取它的一个数据？
通过 get attribute location来获取，然后第一个参。 数是不是这个程序？ 你要获取哪个程序的这个变量，可以吧？ 哪个程序的变量不多写了，就写在这儿，可以吧？
## 然后除了这个之外还有什么？
还有这个，然后再过来看一下，还有什么 attribute 关于 attribute 的，关于 attribute 的，再往下来拉，这块儿感觉没有啥了？ ，这是。 还有这里？ 这个 vertex attribute pointer，它代表的是要为这个变量分配一个数据？
为变量分配数据，那都写在这儿吧。 ，没复制过来，Ctrl C一下，GL点，可以吧？ 这个是为着色器变量分配数据，我把这个都给它写过来吧。 都写进来，这是为着色器，为数据为数据添加变量，添加数啊不对，为变量添加数据，这怎么嘴还瓢？
变量添加数据，可以吧？
## 然后还有什么？
这个里这个是在哪儿用到的？ 是不是在这个缓啊叫叫什么了？ 我一下懵住了。 缓冲区？
缓冲区数据里面会用到的它。
## 然后那这个就写在缓冲区数据里面吧，在缓冲区数据里面用到的，这就是缓冲区数据
缓冲区数据添加缓冲区数据的话，是不是需要有五步？ 哪五步了？ 还记得吗？ 再过来看一下缓冲区数据那一堂课。
在看一下哪里来这儿？ 缓冲区数据，我是不是应该有个PPT？ 此处找个PPT。 ，在这里？
缓冲区数据在最后，在这里，分成了五步，来看一下。 第一步，创建缓冲区对象？ Create Fed，Buffer，把这都复制过来吧，这些全都复制过来，Create Buffer，Band Buffer？ 第一步，创建缓冲区。
第二步，绑定缓冲区对象？ 第三步，这是创建缓冲区，绑定缓冲区对象。
## 然后第三步是什么？
再回过头来看一下，第三步绑定数据？ Buffer data，绑定数据，copy过来。
## 然后这个数据，这数据就直接写的中括号了，自己回去写一下数据吧
这是绑定数据。 绑定完数据，需要哦为数据添加这个变量？ ，不是为变量添加数据！ 我怎么又说嘴瓢了？
为变量添加数据！ 那啊为变量添加完数据之后，是不是要启用？ 启用通过哪个？ 用它？
用它启用数据可以吧？ 这个都写的location，t i n l o c t i n可以吧？
## 然后这块是分量个数，这个叫 size，然后这里这个叫类型？
type，然后这个是 normalize 是否归一化？ 写一，然后下面这个呢偏移量吧，叫 stride？ 啊，最后一个是偏移量？ 这个叫分这个叫分量啊分量，每个顶点有多少个哦分量它的一个字节数？
分量的字节数那现在是不是就这五步？ 缓冲区创建缓冲区就五步。 俩二三写入缓冲区数据。 第四步将缓冲区数据赋赋给这个attribute变量。
第五步，第五步是启动？ attribute没了吧？ 那这是缓冲区attribute先写这一个可以吧？ 先写这一个，然后还有uniform？
uniform uniform变量uniform属性，与它对应的？ 我直接就写对应了，uniform。 只不过把这个 attribute 改成 uniform，可以吧？
## 然后 uniform 在赋值的时候，是不是还有一个 get ？
g l 点 uniform u n i f o r m uniform 四 f？ 代表的是四位浮点型或者几位的？ 几个分量，这是四 f，可以吧？ 我就写这些吧。
## 然后第一个是 location，它的一个位置？
给哪个变量？ 给哪个变量？ 赋值。
## 然后第二个？
第二开始是的分量。 数，四位的那就是 x y y z w 可以吧？ 四个分量。
## 然后是不是还有一个什么呃 g l 点 uniform u n i f o r m uniform matrix m a t r i x 四 f v，代表的是要传的是一个矩阵？
一个矩阵行列式。 一个矩阵，这个矩阵第一个参数是不是也是 location？ 你要传递哪个数据？ 第二个参数 force 固定死的。
## 然后第三个参数，第三个参数是什么？
是你的这个 matrix 一个矩阵？ MA TR I X，可以吧？ 那这些，然后再有什么？ ，缓冲区说完了？
还有啥？ 缓冲区说完了，再过回过头来再看一下还有什么没说？ ，还有绘制？ 再接下来是不是就绘制了？
绘制的话，有两种方式，一种是 re draw rays，还有一种是 draw elements？ draw rays 是通过顶点着色器里面的点进行一个绘制？ 这是绘制？
## 然后还有 gl 点 elements？
它那参数不要弄混，参数不要弄混，它俩的参数不一样。 第一个参数都是，图元。 你要用哪个椭圆进行一个绘制？
## 然后第二个参数 draw rays 的第二个参数代表的是，从哪一个顶点开始计算？
能理解吧？ 从哪个顶点开始绘制？ 这是然后最后一个是一共要绘制多少个顶点？ 绘制这个图形用到顶多少个顶点？
而这个 draw elements ，它的第二个参数是绘制多少个顶点？ 第三个参数，它是一个数据类型，能理解吧？ 这个顶点的一个数据类型，索引值的一个类型。
## 然后第四个参数它才是从哪个顶点开始来？
来绘制，可以吧？ 这是绘制。
## 然后图元，再说一下图元，图元，图元
那图元的话，是不是就有这么多种图元？ 再来回过头来看一下图元。 ，有点、线、三角形？ 线还分成什么线？
看，线这里，线是不是还分成这种线？ 线段，还有这个折线，还有这个闭合的一个线段？
## 然后三角形还分成这种这些三角形，这不多写了，可以吧？
来写上吧，GL点儿，point，points？
## 然后，就写这一个，然后GL点儿，GL点儿什么？
lengths？ R RN ES，然后GL点儿，triangles，TR，GL点儿，GL点儿，TR AI。 N GL E triangles,然后T A TR AI N GL E，杠fan？ 还有T TR I A N GL E杠strip，都不一样？
Line是不是也是一样的？ 线也是有的？ Strip loop, strip loop，来L LI N E杠STR IP？ l i n e杠，l o o p？
这些图源，然后再有纹理？ 纹理里面最后一个纹理，纹理，纹理，怎么写不出来了？ 纹理，纹理里面有什么？ 再回过头来看一下，纹理里面来纹理里面是不是有创建纹理？
把这个PPT再打开，纹理的。 PPT也打开纹理，是不是需要知道这个创建纹理？ 如何创建纹理？
## 然后来，首先，看，这里创建纹理，创建纹理对象Create Texture？
把这个copy过来。 创建纹理对象，创创建纹理对象？ 创建完纹理对象之后，还干啥了？ 来，接下来是不是就是，加载图形？
加载图片，加载完图片之后，激活纹理对象？
## 然后这里是不是有一个这个转换坐标系？
转换坐标系，通过这个方法，来写一下吧，把这块。 转换坐标系，写在这儿。 转换坐标系，可以吧？
## 然后再下面看还有啥？
转换完坐标系之后，激活纹理？ 绑定纹理，然后给纹理添加属性？ 纹理属性，设置纹理属性。 这是绑定纹理，绑定纹理对象是不是绑定到哪个纹理单元上去？
## 然后再设置纹理的参数，这个设置纹理参数是不是就是把这个纹理啊映射上就可以了？
绑定纹理参数，绑定纹理对象，这是哈写反了，这个是下面的，这是绑定纹理对象，然后上面是激活纹理，激活纹理单元，激活纹理单元。 ，可以吧？ OK，然后再接着这块是设置纹理参数？ 设置纹理参数，我之前说最好把它们全都写上，它们全都写上，并一定是没有问题的。
那你如果不写一个，它可能会出现问题？
## 然后再接下来是这个方法将图片数据传递给这个呃GPU？
通过这个方法把它copy过来，这个是将。 ，P图片传递图片数据，传递给GPU，可以吧？
## 然后最后一个，再来看一下还有啥？
## 最后一个，这块是不是就调用这个，传递这个纹理做纹理数据了？
传递纹理数据，传递纹理数据，是通过这个方法叫Uniform EI？ uniform ei，这是传递纹理数据。 那传递纹理数据的话，只需要第一个参数，它是一个 location？ 一个位置。
## 然后第二参数是纹理单元传递，传递纹理单元的一个数，传递纹理单元索引就行了
纹理。 文理单元索引，可以吧？ 还有什么吗？ 好像没有啥了吧？
应该就这些？ 学文理的时候就这些吧。 可以看一下，没有别的了。 ，以上是不是就是所有，在这个Web GL这里面学到的？
## 然后除了这些之外，在这个呃三D绘图的里面，是不是？
还学了一些矩阵变换？ 一些旋转，旋转什么的。 我说，在旋转或者平移，或者是你要调整视口，那这些它全部啊都是需要通过矩阵的乘法来算的？ 那只需要知道，如果你要是不懂这个矩阵的话，不要紧，你只需要知道，每一个在变换的时候，只需要把它的矩阵去乘以的坐标就行了，可以吧？
把之前那些矩阵去乘以的坐标就可以了。 你这样进行一个相乘就可以了，可以吧？ 那这以上就是这个在做这些是在二维平面内的一个学到的一些知识？ 那三维里面的在做立方体的时候，比这个二维多的是不是就是这个模型变换？
就是模型变换，还有一个视角的一个问题？ 还有一个视角问题。 那视角这个问题，有后面还会有一堂课专门去讲这个视觉。 能理解吧？
视角是你是正式投影还是这个透视投影？ 有一堂课专门去讲，可以吧？ 那以上就是对之前的课的一些总结，总整理总结，把所有用到的一些方法都总结到这一个题这一个文件里了。 那不知道记没记住？
我是记住了，讲了这么多遍之后，我是记住了。 不知道记不记住？ 可以自己多用就可以了。 如果你记不住，不要紧，回去看一下就可以了？
那好，本堂课就先到这儿。 下一堂课继续，这个 Web G R 三 D 绘图。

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

**`frontend-webgl-master/frontend-webgl-master/level-1/3d/view-project11.html`**（共 251 行，截取前 250 行）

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
    <canvas id="oCanvas" width="500" height="400"></canvas>
    <script src="./cuon-matrix.js"></script>
    <script type="notjs" id="vertex">
        // 存储限定符    数据类型   变量名称
        attribute vec4 a_position;
        attribute vec4 a_color;
        uniform mat4 u_projectMatrix;
        uniform mat4 rotateMatrix;
        uniform mat4 u_viewMatrix;
        varying vec4 f_color;
        void main() {
            gl_Position = u_projectMatrix * u_viewMatrix  * a_position;
            f_color = a_color;
        }
    </script>
    <script type="notjs" id="fragment">
        precision mediump float;
        varying vec4 f_color;
        void main() {
            gl_FragColor = f_color;
        }
    </script>
    <script>
        var oCanvas = document.getElementById('oCanvas');
        var gl = oCanvas.getContext('webgl');

        if (!gl) {
            alert('浏览器不支持webgl');
        }

        function createShader(gl, type, source) {
            // 创建着色器
            var shader = gl.createShader(type);
            // 
            gl.shaderSource(shader, source);
            // 将着色器数据源转化成代码
            gl.compileShader(shader);

            // 判断着色器是否建立完成  
            var success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);

            if (success) {
                return shader;
            }
            console.log(gl.getShaderInfoLog(shader));
        }
        // gl.VERTEX_SHADER    gl.FRAGMENT_SHADER

        var vertexStr = document.getElementById('vertex').innerText;
        var fragmentStr = document.getElementById('fragment').innerText;

        // 创建着色器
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
            console.log(gl.getProgramInfoLog(program));
        }

        var program = createProgram(gl, vertexShader, fragmentShader);
        gl.useProgram(program);

        var a_position = gl.getAttribLocation(program, "a_position");
        var a_color = gl.getAttribLocation(program, "a_color");
        var u_projectMatrix = gl.getUniformLocation(program, "u_projectMatrix");
        var u_viewMatrix = gl.getUniformLocation(program, "u_viewMatrix")
        var u_rotateMatrix = gl.getUniformLocation(program, 'rotateMatrix');

       
        var vertexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
        var positionData = [
            // 左面   蓝色
            // 0, 0, 0, 0, 0, 1, 1,
            // 0, 1, 0, 0, 0, 1, 1,
            // 0, 1, 5.0, 0, 0, 1, 1,
            // 0, 1, 5.0, 0, 0, 1, 1,
            // 0, 0, 0, 0, 0, 1, 1,
            // 0, 0, 5.0,  0, 0, 1, 1,
            // v1
            0, 0.5, 0, 0, 1, 1,
            // v2
            0, 0.5, 1, 0, 1, 1, 
            // v3
            0, 0, 1, 0, 1, 1, 
            // v3
            0, 0, 1, 0, 1, 1, 
            // v0
            0, 0, 0, 0, 1, 1, 
            // v1
            0, 0.5, 0, 0, 1, 1,


            // 上面 天蓝
            // 0, 1, 0, 0, 1, 1, 1,
            // 0, 1, 5.0, 0, 1, 1, 1,
            // 1, 1, 0, 0, 1, 1, 1,
            // 1, 1, 0, 0, 1, 1, 1,
            // 1, 1, 5.0,  0, 1, 1, 1,
            // 0, 1, 5.0,  0, 1, 1, 1,

            // v1
            0, 0.5, 0, 1, 0, 1, 
            // v4
            0.5, 0.5, 0, 1, 0, 1,
            // v5
            0.5, 0.5, 1, 1, 0, 1,
            // v5 
            0.5, 0.5, 1, 1, 0, 1, 
            // v2
            0, 0.5, 1, 1, 0, 1, 
            // v1
            0, 0.5, 0, 1, 0, 1,

            // 后面 黑色 -

            // 0, 0, 0, 0, 0, 0, 1,
            // 1, 0, 0, 0, 0, 0, 1,
            // 1, 1, 0, 0, 0, 0, 1,
            // 1, 1, 0, 0, 0, 0, 1,
            // 0, 1, 0, 0, 0, 0, 1,
            // 0, 0, 0, 0, 0, 0, 1,
            // v1
            0, 0.5, 0, 0, 0, 1, 
            // v4
            0.5, 0.5, 0, 0, 0, 1,
            // v0
            0, 0, 0, 0, 0, 1, 
            // v0
            0, 0, 0, 0, 0, 1,
            // v6
            0.5, 0, 0, 0, 0, 1,
            // v4
            0.5, 0.5, 0, 0, 0, 1,





            // 右面  红色  -
            // 1, 0, 0, 1, 0, 0, 1,
            // 1, 1, 0, 1, 0, 0, 1,
            // 1, 0, 5.0, 1, 0, 0, 1,
            // 1, 0, 5.0, 1, 0, 0, 1,
            // 1, 1,5.0, 1, 0, 0, 1,
            // 1, 1, 0, 1, 0, 0, 1,
            // v4
            0.5, 0.5, 0,0, 0, 1, 
            // v5
            0.5, 0.5, 1,0, 0, 1, 
            // v6
            0.5, 0, 0,0, 0, 1,
            // v6
            0.5, 0, 0,0, 0, 1, 
            // v7
            0.5, 0, 1,0, 0, 1,
            // v5
            0.5, 0.5, 1,0, 0, 1,

            // 前面 玫粉色 -

            // 0, 0, 5.0, 1, 0, 1, 1,
            // 0, 1, 5.0, 1, 0, 1, 1,
            // 1, 0, 5.0, 1, 0, 1, 1,
            // 1, 0, 5.0, 1, 0, 1, 1,
            // 1, 1, 5.0, 1, 0, 1, 1,
            // 0, 1, 5.0, 1, 0, 1, 1,
            // v5
            0.5, 0.5, 1, 0, 0, 1, 
            // v2
            0, 0.5, 1, 0, 0, 1, 
            // v3
            0, 0, 1, 0, 0, 1,
            // v3
            0, 0, 1, 0, 0, 1, 
            // v5
            0.5, 0.5, 1, 0, 0, 1, 
            // v7
            0.5, 0, 1, 0, 0, 1,


            // 下面 黄色 -

            // 0, 0, 0,  1, 1, 0, 1,
            // 0, 0, 5.0, 1, 1, 0, 1,
            // 1, 0, 0, 1, 1, 0, 1,
            // 1, 0, 0, 1, 1, 0, 1,
            // 1, 0, 5.0, 1, 1, 0, 1,
            // 0, 0, 5.0, 1, 1, 0, 1,
            // v7
            0.5, 0, 1, 0, 0, 1 ,
            // v6
            0.5, 0, 0, 0, 0, 1,
            // v3
            0, 0, 1,0, 0, 1, 
            // v3
            0, 0, 1,0, 0, 1, 
            // v6
            0.5, 0, 0, 0, 0, 1,
            // v0
            0, 0, 0, 0, 0, 1, 
        ];
        // var positionData = [
            // 0.75, 1.0, -4.0, 0.4, 1.0, 0.4,
            // 0.24, -1.0, -4.0, 0.4, 1.0, 0.4,
            // 1.25, -1.0, -4.0, 1.0, 0.4, 0.4,

            // 0.75, 1.0, -2.0, 1.0, 1.0, 0.4,
            // 0.25, -1.0, -2.0, 1.0, 1.0, 0.4,
            // 1.25, -1.0, -2.0, 1.0, 0.4, 0.4,


            // 0.75, 1.0, 0.0, 0.4, 0.4, 1.0,
            // 0.25, -1.0, 0.0, 0.4, 0.4, 1.0,
            // 1.25, -1.0, 0.0, 1.0, 0.4, 0.4,

            // // 左侧的三个三角形
            // -0.75, 1.0, -4.0, 0.4, 1.0, 0.4,
            // -1.25, -1.0, -4.0, 0.4, 1.0, 0.4,
            // -0.25, -1.0, -4.0, 1.0, 0.4, 0.4,

            // -0.75, 1.0, -2.0, 1.0, 1.0, 0.4,
            // -1.25, -1.0, -2.0, 1.0, 1.0, 0.4,
            // -0.25, -1.0, -2.0, 1.0, 0.4, 0.4,


            // -0.75, 1.0, 0.0, 0.4, 0.4, 1.0,
            // -1.25, -1.0, 0.0, 0.4, 0.4, 1.0,
            // -0.25, -1.0, 0.0, 1.0, 0.4, 0.4,

…（源文件过长，已截断展示）
```

**`frontend-webgl-master/frontend-webgl-master/level-1/3d/triangle-rotate.html`**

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
    <canvas id="oCanvas" width="500" height="400"></canvas>
    <script src="./cuon-matrix.js"></script>
    <script type="notjs" id="vertex">
        // 存储限定符    数据类型   变量名称
        attribute vec4 a_position;
        attribute vec4 a_color;
        varying vec4 f_color;
        uniform mat4 u_viewMatrix;
        void main() {
            gl_Position = u_viewMatrix * a_position;
            f_color = a_color;
        }
    </script>
    <script type="notjs" id="fragment">
        precision mediump float;
        varying vec4 f_color;
        void main() {
            gl_FragColor = f_color;
        }
    </script>
    <script>
        var oCanvas = document.getElementById('oCanvas');
        var gl = oCanvas.getContext('webgl');

        if (!gl) {
            alert('浏览器不支持webgl');
        }

        function  createShader(gl, type, source) {
            // 创建着色器
            var shader = gl.createShader(type);
            // 
            gl.shaderSource(shader, source);
            // 将着色器数据源转化成代码
            gl.compileShader(shader);

            // 判断着色器是否建立完成  
            var success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);

            if (success) {
                return shader;
            }
            console.log(gl.getShaderInfoLog(shader));
        }
        // gl.VERTEX_SHADER    gl.FRAGMENT_SHADER

        var vertexStr = document.getElementById('vertex').innerText;
        var fragmentStr = document.getElementById('fragment').innerText;

        // 创建着色器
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
            console.log(gl.getProgramInfoLog(program));
        }

        var program = createProgram(gl, vertexShader, fragmentShader);
        gl.useProgram(program);

        var a_position = gl.getAttribLocation(program, "a_position");
        var a_color = gl.getAttribLocation(program, "a_color");
        var u_viewMatrix = gl.getUniformLocation(program, "u_viewMatrix");
        console.log(a_position);
        // gl.vertexAttrib3f(a_position, 0, 0, 0);
        // var pointSizeBuffer = gl.createBuffer();
        // gl.bindBuffer(gl.ARRAY_BUFFER, pointSizeBuffer);
        // var sizeData = new Float32Array([
        //     10.0, 20.0, 30.0
        // ]);
        // gl.bufferData(gl.ARRAY_BUFFER, sizeData, gl.STATIC_DRAW);
        // gl.vertexAttribPointer(a_pointsize, 1, gl.FLOAT, false, 0, 0);
        // gl.enableVertexAttribArray(a_pointsize);

        var viewMatrix = new Matrix4();
     
        var vertexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
        var positionData = new Float32Array([
            0.5, 0.5, -0.4, 1, 0, 0,
            0.5, 0, -0.4, 1, 0, 0,
             0, 0.5, -0.4, 1, 0, 0,


             0, 0.5, -0.2, 0, 1, 0,
             0.5, 0, -0.2, 0, 1, 0,
            0, 0, -0.2, 0, 1, 0,

            0, 0.5, 0, 0, 0, 1,
            0.5, 0, 0, 0, 0, 1,
            0, 0, 0, 0, 0, 1,

            0, 0.5, -0.2, 0.5, 0.5, 0,
            0.5, 0, -0.2, 0.5, 0.5, 0,
            0.5, 0 , 0, 0.5, 0.5, 0,

            0.5, 0, 0, 0.5, 0.5, 0,
            0, 0.5, 0, 0.5, 0.5, 0,
            0,  0.5, -0.2, 0.5, 0.5, 0,

        ]);
        var x = 0;
        function draw (eyex, eyey, eyez, u_viewMatrix, viewMatrix) {
            x += 1;
            viewMatrix.setLookAt(eyex, eyey, eyez, 0, 0, 0 , 0, 1, 0 ).rotate(0, 0, 0);
            gl.uniformMatrix4fv(u_viewMatrix, false, viewMatrix.elements);
            gl.drawArrays(gl.TRIANGLES, 0, 15);
            // requestAnimationFrame(eyex, eyey, eyez);
        }
        gl.bufferData(gl.ARRAY_BUFFER, positionData, gl.STATIC_DRAW);
        // stride :  两个顶点间的字节数
        // offset: 数据的偏移量
        gl.vertexAttribPointer(a_position, 3, gl.FLOAT, false, 4 * 6, 0 * 4 );
        gl.vertexAttribPointer(a_color, 3, gl.FLOAT, false, 4 * 6, 4 * 3);
        gl.enableVertexAttribArray(a_position);
        gl.enableVertexAttribArray(a_color);
        var eyex = 0.5, eyey = 0.5, eyez = 0.5;
        document.onkeydown = function (e) {
            keyDown(e, gl, viewMatrix, u_viewMatrix);
        }

        draw(eyex, eyey, eyez, u_viewMatrix, viewMatrix)
        function keyDown(e, gl, viewMatrix, u_viewMatrix) {
            console.log(e.keyCode)
            switch(e.keyCode) {
                case 39:
                    eyex -= 0.1;
                    break;
                case 37:
                    eyex += 0.1;
                    break;
                case 40:
                    eyey -= 0.1;
                    break;
                case 38:
                    eyey += 0.1;
                    break;
                default: 
                    break;
            }
            draw(eyex, eyey, eyez, u_viewMatrix, viewMatrix);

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

⬅️ 上一篇：[WebGL之CPU与GPU](1-WebGL%E4%B9%8BCPU%E4%B8%8EGPU.md) ｜ 下一篇：[webgl坐标系统](11-webgl%E5%9D%90%E6%A0%87%E7%B3%BB%E7%BB%9F.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
