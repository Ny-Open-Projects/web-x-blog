# 5-webgl之复合变换（二）
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 15 分钟 ｜ **篇目**：1447 / 2037

**导语**：WebGL 复合变换（二）——**把矩阵乘法搬到 JS 里做**：模型矩阵 uniform 传入、转置性质 ABᵀ=BᵀAᵀ 决定乘积顺序、自封装 matrix 对象。

## 本篇路线

- 思路：JS 端算模型矩阵
- 转置性质与乘积顺序
- 封装 translate/rotateZ/multiply
- 索引公式与验证
- 现成函数库

## 正文

### 一、思路：JS 端算模型矩阵

上节课在**顶点着色器里**连乘各变换矩阵；本课改在 **JS 里先乘好**，只传一个结果——**模型矩阵（ModelMatrix）**：

```glsl
uniform mat4 u_ModelMatrix;   // 模型矩阵：所有模型变换的乘积
gl_Position = u_ModelMatrix * a_Position;
```

### 二、转置性质与乘积顺序

**传给 uniform 的矩阵必须是转置**（WebGL 按列主序），到着色器里再转回来。于是：

- 想要的效果：**先平移再旋转** = R·T（着色器里写乘 T·R？注意矩阵左乘右乘的顺序语义）；
- JS 里要传的是 (R·T)ᵀ，而**转置性质 (AB)ᵀ = Bᵀ·Aᵀ** → JS 里实际写 `translateMatrixᵀ × rotateMatrixᵀ`——**乘积顺序与顶点着色器里的写法正好颠倒**。

这是本课最难懂的一点：传的是转置，JS 端按"正确语义顺序"写，转置性质自动帮你翻转。

### 三、封装 translate/rotateZ/multiply

自建 matrix 工具对象（各矩阵直接以**转置形态**返回）：

```javascript
const matrix = {
  translate(tx, ty, tz) { /* 返回平移矩阵（转置版） */ },
  rotateZ(angle)        { /* 返回绕Z轴旋转矩阵（转置版） */ },
  multiply(a, b) { /* 4×4 矩阵乘法，返回新数组 */ },
};
const modelMatrix = matrix.multiply(
  matrix.translate(tx, ty, tz),
  matrix.rotateZ(angle)
);
gl.uniformMatrix4fv(u_ModelMatrixLocation, false, modelMatrix);
```

multiply 的索引公式：**a[i][j] = a[i*4+0]*b[0*4+j] + a[i*4+1]*b[1*4+j] + a[i*4+2]*b[2*4+j] + a[i*4+3]*b[3*4+j]**（A 的行乘 B 的列，16 项逐个算——行号/列号换算 `i*4+j`）。

### 四、验证

先平移后旋转 vs 调换乘积顺序（先旋转后平移）——**位置明显不同**（先旋转再横向平移 vs 在原位旋转后再移），复合变换语义正确。swap 顺序实验直观感受矩阵乘法不可交换。

### 五、现成函数库

实际开发**不需要自己封装**——网上现成库兼容性更好。作者推荐一个 gl-matrix 类函数库：源码里搜 multiply，实现逻辑相同只是用**循环遍历**完成——有兴趣自己研究循环版写法。后面做立方体时会直接用它。

## 本篇要点

- **模型矩阵**：所有模型变换的乘积，JS 端算好传 uniform
- **传 uniform 必须转置**；(AB)ᵀ=BᵀAᵀ → **JS 乘积顺序与语义顺序一致、与着色器书写相反**
- 自封装三件套：**translate / rotateZ / multiply（i*4+j 索引公式）**
- 矩阵乘法**不可交换**——顺序换结果变
- 实战用现成库（gl-matrix），循环版 multiply 值得读

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课用第二种方式来实现这种复合的矩阵，复合的矩阵。 那怎么把复合的变换？ 那怎么来实现这种复合的变换？ ，上一堂课使用了这种用顶点着色器，在顶点着色器当中进行一个计算？
## 然后我上一堂课说，可以把前面这种变化，变换除了这个顶点之外，前面这些变换统把它们的乘积得出来的这个矩阵又称为模型
矩阵？ 成为一个模型矩阵，那就可以，在JS里面去实现这一部分的一个计算，可以吧？ 那怎么来实现？ 把这一块儿就直接传递一个值就可以了。
Matrix带叫的这个模型矩阵？ 叫Module吧，Module Module Matrix可以吧？
## 然后我在上面啊声明一下，UniformT四它
可以吧？
## 然后再接着，我把这些没有用的东西都删一删，上面这都删一删，这块儿OK吧？
这是模型矩阵，写点注释。 模型矩阵用于模型变化。 用模型变换，变换。 OK，然后再，也就是说把要需要把这个模型变换的一个乘积拿到JS这里来做了？
也就是说需要把这些啊矩阵拿到JS里面来乘了。 那可以思考一下，那传的时候是不是还是需要通过这种方式这个方法？ 那传的话是不是要传的是一个转置？ 是这个矩阵的一个转置。
那需要传过去的。 我在这里写点注释，需要传过去的，需要传递到，顶点着色器中的矩阵应该是，这个矩阵？ 需要传过去的矩阵应该是这样的一个矩阵。 那可以改一下，rotate matrix？
rotate matrix乘以一个这个。 ，叫 skip ，这个 translate 吧， R A T E，这是先旋转再平移？ 不是先平移再旋转，先平移再旋转， AM A TR I X，先，这是先平移再旋转？ 需要传过去的是这样的一个矩阵？
那在这里传的是不是应该是这样的矩阵的一个转置？ 这样的矩阵的一个转置，那这里传过来的，在这儿，这块传需要传的应该是它的一个转置？ 那它的转置等于什么？ 可以看一下，这个的转置，它的转置等于什么？
这是不是又运用到了这个转置啊数这个矩阵转置的一个性质了？ 回过头来看一下矩阵转置有什么性质。 来，回过头来看一下，图形变换？ 之前是不是有个矩阵这堂课？
这堂课我是不是讲了矩阵的转置？ 矩阵转置是不是有个特点是A乘B的转置等于B的转置乘以A的转置？ 那就可以把它是不是就可以改了？ 改成什么了？
是不是改成translate的matrix它的一个转置去乘以我的rotate matrix的转置？ 是不是恰好这个方向？ 恰好这个乘积的顺序就反过来了吧？ 所以，要传的是不是就是这样的一个形式？
那这样的形式，是不是就可以来写一下？ 来写一下。 那，这样吧，来一个海，来一个对象，或一个，mat，叫这个，matrix，叫什么？ 叫matrix吧，就叫matrix，可以吧？
我就让它有个对象，这个对象里头就有各种的一个矩阵，有各种样式的一个矩阵。 矩阵的一些变化，像这个旋转的话，像有一个 translate 啊平移的一个方法，平移的一个方法。 这个平移的方法，可以构造出一个平移矩阵，可以吧？ 那平移的话，需要知道是 tx 斗号 ty tz？
tz。 那这个平移矩阵是不是这样的？ 得到的这个是一个。 最终要乘的是不是它？
它这个是一个转置？ 矩阵的转置，那直接把它拿过来，是不是就可以了？
## 最后返回的是不是这样的一个格式就行了？
return一个它是不是就可以了？
## 然后，如果你要是平移的话，直接调用这个方法是不是可以？
## 然后再接着，再接下来rotate
rotate rotate旋转也是一样的，可以吧？ 那我这是沿着z轴旋转？ 沿着z轴旋转，这rotate z吧。
## 然后这里面应该有个旋转的一个角度？
那旋转角度，然后我把旋转的这块也给它拿过来，是不是也是一样的？ 把它copy过来，只不过返回的话，这块不应该是赋值了，应该是返回了？ 这块是return，没问题吧？ 把这个一，OK，可以吧？
这是。 这个旋转？
## 然后此处一个乘积，那我这块是不是要计算一个乘积？
那我再来一个方法用来用于乘积 multiply like function。 那它里面是不是应该传两个值，两个矩阵？ 那我就来一个第一个吧，a 斜杠 b 可以吧？ a b。
那接下来是不是就开始来写这个矩阵的每一项之积了？ 这个矩阵的之积了。 那矩阵之积的话怎么来算？ ，我之前是不是教算过？
也是在矩阵这一堂课来教的。 你可以把它PPT打开，你可以看一下它是怎么计算的矩阵的一个乘法，矩阵乘法在这儿？ 就是它的每它的左侧矩阵的行每一行去乘以右侧矩阵的每列？ 那要把这每行每列都拿出来？
那我都握一个，握一个A的A零零，它等于A的第零号元素，A的第零号元素。 a a的第哪个元素？ 可以过来回过头来看。 这个a b是不是应该是两个数组？
两个数组，你可以看一下这样的一个格式。 拿过来的是a b，它是两个数组。
## 然后这两个数组怎么拿到这个想样的一个位置？
那是不是应该去乘以这个矩阵的一个行数？ 当前，这个怎么来算？ ，搞来怎么来算？ 这个点这一点就是。
a零零a零零等于什么？ a的第零零号元素是不是这个？ 这个怎么来算？ 是不是应该是用嗯a的就是这个a数组的第哪个元素？
是不是用它的每一行的一个数，每一行这个行是三个？ 去乘以当前这行的一个索引值？ 当前行索引值，那如果是零的话就乘以零？
## 然后再加上哎当前这个列数？
那这个是零？ 那我就加零，是不是可以？ 那也就是它。 乘以这个，这是第 i 行第 j 列？
第 i 行第 j 列的话，就可以这样来算，这么来算。 那如果 a 一零？ 一零的话，这个是 a 一零的话，是不是就等于 a 的，第三乘以一加上，三乘以一加零？ 那这是不是就是三？
这是三。 那你可以看零一二三，是不是就是它？ 就拿过来了。 那这个也是一样的，这也是一样的。
拿过来是不是应该是这个是零乘以一个四？ 这是四乘四的一个矩阵？ 加上一个零，加上一个零，然后 or 一个 a 啊零一，它应该等于 a 的零乘以一个四，加上一个一？ 那我这块就 copy 一下，然后这块可以完完全全可以写成这种循环的一个格式，都可以。
## 然后这是零一零二零三，然后这是一零？
一一。 零一零二，零二这是二零三？ 一零这是一一，然后再copy一下，一二一三这应该是乘的是二加三，没问题吧？
## 然后就把它copy一下，一共是十六个值？
这是几个了？ 三四一十二个？ 四四一十六个，OK。
## 然后第二行？
这是零一二一一三，然后二零二一二三？ 三零三一三二三三，没问题吧？ OK，然后对应着就给它改一下就可以了。 二三？
OK吧？ 那B是不是也是一样的？ 我把它copy一下，B也是一样的。 两个矩阵，我就都给它列出来，三到三三？
这就是b，都改成b？ 看有没有问题？ 帮我盯着点儿，OK，然后把这块儿也改成b。 都改成 B 。
OK，这有点，这有点慢。 OK，然后最后返回的 return。 一个数组，数组的第一项，第一项里面的值，我是不是应该计算了？ 应该是什么？
应该是a的行数？ a的行，a的零一乘以b的零零？ ，a的零零开始？ a的零零开始，a的零零乘以b的零零加上a的零零，加上a的零零一？
第一行第一列，然后乘以一个b的。 第第二行第一列不，第二行第一列？ 第二行第一列，再加上是不是它的行a的行乘以b的列？ a的零二乘以b的二零，加上a的零三乘以b的三零？
你可以看一下，来。 回过头来看一下，在这里写一下就知道了。 如果是四乘四的话，看，在这里四乘四，A零，这样吧，我还是写一下吧，要不然怕记不住？ 这是来，A零零，A零一，A零二，A零三。
那这块儿我可能会写的有点慢，可以快进，可以快进两两分钟。 a零a一二？ a一一，这是a一零a一a a一二a一三a二零a二二a二一a二二a二三a三零a三一a三二。 a三三，ok，a完了，b是不是也一样的？
给它把这个缩小一点，在这里注意一下，可以吧？ 这是b，不能全选，真烦！ OK，那我是不是就是a的行数乘以b的列数？ a的行，a零零乘以b零零，a零一乘以b一零，a零二乘以b二零，a零三乘以b三零？
## 然后第二行，第一行第二列是a零零乘以a零一？
那这还是一样的。 第一行乘以第二列，那我就把这个每一列？ 把每一列改一下子，这是。 把这个列号改一下？
B的列号改一下。 这是一二一三一？ ，第二列，OK，第三列也是一样的。 我直接就copy了，然后直接就改了。
这是第二列，第三列。 二三，不要改错！ 这块儿，可以吧？ 那我这是第一行，是不是就完事儿了？
这是得到的最终数组的第一行。
## 然后第二行，第二行，第二行是不是就把上面这个行数改一下？
这个行是不是第一行？ 这都是改一下，a零的，把行数都改一下。 第二行，你发现这个它们都是有规律的？ 都是一个套路。
## 然后再接着，分开，这是第一行、第二行、第三行？
第三行改成二零。 a二一，二一，二一，二一，a二二，a二三，ok，然后第四行三零。 三三，OK吧？ 那我这是不是成绩已经写完了？
写完了之后，接下来就用一下？
## 接下来用一下，那就先生成一个这样的一个呃矩阵？
这样的一个这个 translate 矩阵。 那可以这样，最终要传过去的是不是要传的一个是一个 matrix？ matrix 我需要给它拿过来，module matrix，把这个当前这个变量存储的位置。 我给它拿过来。
War一个 matrix. Dot uniform. Ah, get uniform. My location program. 把它拿过来，可以吧？ OK。
## 然后接下来就需要传递这些值了啊
来调用一下吧。 ，此处 war一个 matrix. 这是 rotate. R O T A T E. Rotate matrix. TR. i x它等于什么？ 等于matrix里面点儿rotate r o t t z，然后旋转把这d g传过去，可以吧？ 或一个translate matrix，它等于matrix点儿translate，把这个t x t x逗号t y，逗号t z传进去，可以吧？
## 然后我让它先平移再旋转
那先平移再旋转的话，我是不是就需要让它俩进行一个？ 乘积？ 它俩进行乘积，谁在前？ 是不是应该 translate matrix 在前？
那是不是就可以调用 or 一个 matrix 等于啊 matrix 点，这不能 or matrix ，是这个最终的一个哈 result r e s u l t m a t r i x 等于 matrix 点啊 multiply，然后把这两个值传进去？ 把这两个值传进去。 control C 一下， control C 一下， control V 一下。 可以吧？
## 然后得出来的这个值，再给它传到的顶点着色器当中去？
应该是把这个 result matrix 传进去，然后这里面传的传过去的值应该是 model matrix？ 这个哦变这个存储位置？
## 然后看一下，是不是这块我看一下，有变量吗？
我把这个删一删，这块不需要用了。 OK，现在来看一下一不一样？ 刷新一下。 呦，报错了，报了个什么错？
他说，可能是最后得到的一个结果不对？ 乘积的这一块，可以打印一下。 ，我把这块先删一删，这里啊这块调用了一个rotate？ 不让他调用rotate了，直接调用一个照。
看，我把这块都去掉，因为现在这块没有用了？ 直接让它绘制一下。 那后面会执行吧，在这里。 OK，看一下好不好使？
刷新一下，是不是也可以？ 也可以。 你可以看到现在是平移，旋转了吗？ 没旋转？
来旋转四十五度。 再来看一下，刷新，是不是可以？ 也是一样的吧？ 也是先平移再旋转的吧？
你可以看一下，我把它俩位置改一下。 它如果先旋转再平移，它会怎么样？ 先旋转再平移。 刷新一下，发现是不是位置不一样了？
如果先旋转的话，是不是要在指定的一个位置进行一个旋转，然后再进行一个平移？ 沿着x轴进行移，它旋转完了之后横向平移？ 可以吗？ 那这个就是这个，这个就是这个复合变化的一种方式，就是自己在这个呃g s代码里面进行一个封装？
封装这样的一个变换。 那正正常来说，在开发的时候，这些啊这些方法。 你都不需要自己去封装，因为网上有很多这种现成的，人家已经封装好的哦方法，人家封装的那些方法兼容性更强一点，所以直接去拿别人的这个代码就可以了。 那如果你感兴趣的话，你可以自己去封装这样的一个工具库，然后供自己去使用？
那后面，等再学这个立体、立体、立方体。 的图形的时候，在做立方体变换的时候，立方体这个旋转、运动的时候，会用到一个函数库，一个函数库。 这个函数库，其实就存储着这些变换的一些方法。 那这个函数库我会在这个代码里面发过去，是这个，这个叫哟哟，这怎么读？
这是我在网上找到的一个函数库，它写的还也挺好的，封装的挺不错的。 你可以看看它的源码。 其实它的源码，你看一下它的这个乘积的这部分，可以找一下，搜索一下multiply。 其实它的乘积跟写的是一样的，是一样的。
哪去了？ ，下面分析，我看一下，没看到这个方法。 ，在这儿是这个吗？ 不是这个。
multiply，好像，这儿，contact，它的方法和它是一样的。 你可以看一下，它其实就是这么做的，只不过它用了一个循环遍历的一方式来实现的，看到了吧？ 它用了循环进行做的。 那其实也是可以用这种循环的，你看它循环的怎么循环，自己回去研究一下，可以吧？
自己回去研究一下。 那好，那本堂课主要就是来用这个 JS 来用 JS 来实现这种复合变换，这种模型。 ，模型矩阵，不知道现在是否理解了？ 可能这个这一部分比较难理解的就是这里为什么把它俩，它俩的顺序，它俩的顺序为什么和这个顶点着色器里面的顺序是不一样的？
就是因为在传递这个数据的时候，你传过去的这个值，这个值应该是一个矩阵的一个转置，那你传。 在这里的这个值是矩阵转置，它到顶点着色器的时候，它还会再给你转置回去的，能理解吧？ 所以，在顶点着色器里面，正常传的是不是应该是这种形式？ 这种形式，但是我这块要传过去的，就需要是它的一个转置了，可以吧？
它的一个转置，那它的转置怎么来传？ 就需要它的转置，它的转置，就需要通过这个转矩阵的转置的一个性质？ ，矩阵转置性质是什么性质？ 是a乘b的转置，它要等于b的转置乘以a的转置，那就可以给它。
颠倒过来来传了来写了？ ，也就是说在 JS 文件在 JS 里面去乘的时候，就按照正确的一个顺序，就是先谁再谁？ 你要是先平移，就把平移矩阵放前面啊； 再这个旋转矩阵，那我就把旋转矩阵放后面。 那注意，他们传的这个值，这个矩阵都是矩阵的一个转置，看到了吗？
都是矩阵的转置。 那这了解一下，好吧？ 那，不知道有没有听懂？ 如果没有懂的话，可以课下私聊问我哪里不懂，好吧？
那这堂课就先到这儿。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

⬅️ 上一篇：[4-webgl之复合变换（一）](9-4-webgl%E4%B9%8B%E5%A4%8D%E5%90%88%E5%8F%98%E6%8D%A2%EF%BC%88%E4%B8%80%EF%BC%89.md) ｜ 下一篇：[threejs简介](../18%20Three.js/1-threejs%E7%AE%80%E4%BB%8B.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
