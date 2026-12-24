# 1-WebGL之绘制三角形
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 32 分钟 ｜ **篇目**：1433 / 2037


# WebGL 之绘制三角形

## 三种绘制模式

drawArrays 的第一个参数决定顶点如何组成三角形：

- **gl.TRIANGLES**（普通三角形）：每 3 个顶点组成一个三角形，**三角形数 = 顶点数 ÷ 3**；
- **gl.TRIANGLE_STRIP**（三角带）：滑窗式连接——123、234、345、456……顶点有重复，**三角形数 = 顶点数 − 2**；
- **gl.TRIANGLE_FAN**（三角扇）：第一个顶点与其余各点相连成扇形，**三角形数 = 顶点数 − 2**。

## 缓冲区对象

画一个点时顶点数据可以用 vertexAttrib3f 单个传；但三角形有多个顶点，不可能一个一个传。WebGL 提供**缓冲区对象**：把所有顶点数据一次性写入缓冲区，顶点着色器从缓冲区里取。它存在的意义：**一次性能向着色器传入多个顶点数据**。WebGL 内部有两个缓冲区：**ARRAY_BUFFER**（顶点数据）与 **ELEMENT_ARRAY_BUFFER**（顶点索引）。

完整流程五步：

```js
// 1. 创建缓冲区
const buffer = gl.createBuffer();
// 2. 绑定：把缓冲区连到 ARRAY_BUFFER（存的是顶点位置数据）
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
// 3. 写入数据：必须是类型化数组
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
  50, 50,
  50, 100,
  100, 100,
]), gl.STATIC_DRAW);
// 4. 分配给着色器变量
gl.vertexAttribPointer(a_Position, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(a_Position);
// 5. 绘制
gl.drawArrays(gl.TRIANGLES, 0, 3);
```

### 各 API 细节

**bufferData(target, data, usage)**：

- target 二选一：ARRAY_BUFFER 或 ELEMENT_ARRAY_BUFFER；
- **data 必须是类型化数组**——着色器语言是**强类型**的：声明 float 的变量必须赋浮点值，写 1 报错、写 1.0 才行；Float32Array 就是单精度 32 位浮点数组，**每个元素占 4 字节**（后面算字节数要用）；
- usage 三种：**STATIC_DRAW**（写一次、绘制多次，最常用）、STREAM_DRAW（写一次、不断绘制若干次）、DYNAMIC_DRAW。一般用 STATIC_DRAW——不希望 WebGL 频繁改动缓冲区数据。

这里直接传 **canvas 坐标**即可：顶点着色器里已经做了坐标转换。

**vertexAttribPointer(location, size, type, normalized, stride, offset)**：

| 参数 | 含义 |
| --- | --- |
| location | 着色器 attribute 变量的存储位置（getAttribLocation 拿到的） |
| size | 每个顶点的**分量数**（xy 两个 → 2） |
| type | 数据类型，gl.FLOAT |
| normalized | 是否归一化，**只对非浮点数据有效**（浮点型传 true/false 都无效），false 即用原始数据 |
| stride | **相邻两个顶点间的字节数**，0 等价于 4 × 分量数 |
| offset | 从缓冲区哪个字节开始取（当前只有一种数据，取 0） |

**enableVertexAttribArray(location)**：分配只是"连线"，还有个开关要打开，真正连通。

## 多属性：交错存储

绘制点时若想让**每个点大小不同**，点大小 gl_PointSize 也是顶点属性，可以混进同一个缓冲区——每个顶点 3 个数据：x、y、size：

```js
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
  50, 10, 10.0,
  50, 100, 20.0,
  100, 100, 30.0,
]), gl.STATIC_DRAW);

// 位置：从 0 号字节取 2 个分量
gl.vertexAttribPointer(a_Position, 2, gl.FLOAT, false, 4 * 3, 0);
// 点大小：跳过前 2 个数据，从 8 号字节取 1 个分量
gl.vertexAttribPointer(a_PointSize, 1, gl.FLOAT, false, 4 * 3, 4 * 2);
gl.enableVertexAttribArray(a_Position);
gl.enableVertexAttribArray(a_PointSize);
```

stride = 每元素 4 字节 × 每顶点 3 个数据 = 12；size 数据的 offset = 4 × 2 = 8。顶点着色器里声明 `attribute float a_PointSize; gl_PointSize = a_PointSize;`。

## 交互：点击三次画一个三角形

canvas 上绑点击事件，每次 push 坐标与 size；**points.length % 3 === 0 时才重绘**：

```js
canvas.addEventListener("click", e => {
  points.push(e.offsetX, e.offsetY, 10.0);
  if (points.length % 3 === 0) {
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, Math.floor(points.length / 3));
  }
});
```

顶点数 = 长度 ÷ 3 取整。至此三角形绘制完成，课后把带注释的代码自己敲一遍。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课，来学习一下如何绘制三角形。 上一堂课学了绘制点？ 那这一堂课来绘制一下三角形。 那三角形还分成几种三角形？
第一种就是普通的三角形。 如果来传递六个顶点的话，六种六个顶点，那它绘制的普通三角形就是通过啊上一堂课学的这个 draw erase 这个方法，第一个参数它传的是一个图形？ 上一堂课传的是。 points？
## 然后这堂课来传递一下三角形的
那三角形它除了普通三角形之外，还有其他的，像这个三角形扇，像这个三角扇，三角带，三角扇、三角带，看到了吗？ 它们到底有什么区别？ 一个来说，可以吧？ 那第一个三角形就不用多说了，它根据你这个啊六，一共有六个顶点，每三个顶点是一个三角形？
那三角形的数量也等于顶点。 点数比上除以一个，除以一个三？ 三个点合成一个三角形？ 那除了这样的一个普通三角形之外，还可以实现一个三角带。
那它的三角带，只需要传递第一个参数，就是这个，GL点着RIS这个参数，传递这个，triangle strip就可以了，它就代表三角带。 那三角带它是绘制什么样的一个三角形？ ，可以看一下，呢有六个顶点？ 六个顶点，那它六个顶点会组合成这样的一个三角形。
那它是怎么组合？ 就是第一个顶点、第二个顶点、第三个顶点相连，然后再接着啊前三个先顶点相连，然后再二三四再相连，再三四五再相连，再四五六再相连，是这样的一个连接的方式，能理解吧？ 是这样连接的一个方式，也就是说它们的顶点是有重复的一个部分，看到了吧？ ，一二三，二三四，三四五，四五六？
它是这样形成一个三角形三角带的。 那这样的话，绘制出来的三角形有多少个？ 是不是应该是顶点数减去二个？ 这样是四个三角形？
那这个。 绘制的三角形的数量就是顶点数减二。 那除了三角带之外，它还有个三角扇。 那三角扇也是一样的，三角扇是由一个点出发，与其他的啊五个点进行一个相连，与其他的点进行相连，形成的一个三角形扇。
三角扇，我这边写错了，三角扇。 那这个三角扇它能绘制出的一个图形数量等于什么？ 它等于顶点数减二，等于顶点数减二。 那在绘制三角形的时候该如何绘制？
上一堂课是不是说，绘制点的时候只需要调用一下啊这个 draw race 这个方法？
## 然后把点坐标通过这个呃上面，通过上面的这个 attribute 啊啊 vertex attribute 三 f 这种方式进行一个传递？
那这是一个顶点？ 这是每次只传一个顶点，但是如果顶点多了，就像。 今天要做的这个三角形，那是不可能是一个顶点一个顶点传？ 不可能是一个顶点一个顶点传吧？
那应该怎么来传会更好一点？ ，这在Web J L里面就出现了一个东西叫缓冲区，就出现了缓冲区。 那，这个缓冲区是什么意思？ 它其实就是把所有的顶点都放在缓冲区里面，然后在顶点。
着色器里面去绘制顶点的时候，是从缓冲区里面去拿的。 那之前没有用到缓冲区的时候，它顶点是直接传到顶点着色器的，可以吧？ 那这样的话，缓冲区对象，缓冲区它是比较大的？ ，缓冲区是比较大的，所以就可以存储很多个顶点，能理解吧？
那好，再接着往下，再接着往下来，来了解一下缓冲区的一个作用。 其实对，读一下吧，就是对于一个图形来说，可能需要很多个顶点组成？ ，那这样的话就需要一个图形中所有的顶点的全部，所有的顶点全部都要传入到顶点着色器当中去，然后才能把图片，才能把图形画出来？ 那WebGL就提供了这样的一种哦机制，叫缓冲区对象。
那它就是可以一次性的去向着色器里面去添啊去。 ，传入多个顶点数据的，可以吧？ ，这是指，缓冲区就是这么一个东西。 它可以一次性的向着色器中传入多个顶点的数据，然后，缓冲区对象是WebGL系统中的一块区域。
那我刚才也说了？ 它是WebGL系统中的一个一部分？ 那可以一次性的向其添入，这都是废话了？ 刚才已经说过了，不多说了，可以吧？
OK，那如何使用这个缓冲区？ ，还是把上一堂课代码拿过来。 上一堂课代码在这儿？ ，上一堂课是传了几个点，然后让它绘制？
## 然后下面，下面部分应该在这儿，这是往里传入的点，颜色的一些信息？
那这个颜色，这个颜色，我就先让它传死了，可以吧？ 传一个颜色，或者这个颜色我就先不让它传，可以吧？ 我先不让它传这块儿。 ，或者是，传一下吧，在这里我传一下。
g l点，vertex attribute，r f来一个a杠color，我把这个颜色传进去。 这个color什么颜色？ ，来个三f，r g b a四个，四f来一个，二五五逗号，来个一逗号，一逗号。 零，逗号，一，可以吧？
OK吧？
## 然后，先这样，然后把color这块可以去掉了？
中间这块都可以删掉了。 这块儿把绑定实践这就不需要了。
## 然后最后要绘制的时候，把绘制的这个拿出来，可以吧？
或者是，这个先注释掉吧。
## 然后再来一个绘制三角形？
放个身，拿个罩。 可以吧？ 绘制这个三角形，那我绘制三角形，我是不是需要把顶点数据都传进去？
## 然后刚才说要传到哪儿？
是不是传到缓冲区当中去？ 那缓冲区怎么来哦创建？ 怎么来取？ ，怎么来存？
一一个来，一点一步来。 ，第一步首先需要创建缓冲区，创建缓冲区的话，只需要通过GL身上的一个方法叫create buffer这个方法，然后来创建一下吧。 在这里，在上面创建吧，因为缓冲区，它是一个区域。 那在上面创建一个，就一直在用就可以了。
叫 buffer 或者叫 position buffer，可以吧？ buffer 等于，GL 点 create buffer buffer，可以吧？ 创建这样的一个缓冲区。 那创建完缓冲区之后，可以看一下这个 Web GL 内部的一个变化，它就是在的 Web GL 系统里面去新。
增了一个缓冲区对象，看到了吧？ 那，WebGL里面它自己也有一些缓冲区，像这个 Array Buffer，代表的是这个顶点的一个数据的缓冲区。
## 然后上面这个呃 GL Element Array Buffer，代表是呃顶点的这个呃索引的一个缓冲区，能理解吧？
那这两个缓冲区是最终要用到的。 那现在创建完这个缓冲区怎么办？ 怎么用到这个 GL Array Buffer ？ 就需要与它俩，把现在创建这个缓冲区与的 array buffer 进行一个相连接。
你可以与这个 array buffer 连接，也可以与 element array buffer 连接。 那这样的话，就看你的数据到底是什么了，是顶点的这个索引值，还是顶点的一个位置，可以吧？ 那如果写，现在写就写一个顶点的位置，可以吧？ 那就与第一个缓冲区进行连接就行了。
那如何连接？ ？ 如 如何绑定？ ，就通过 GL 身上的啊一个方法叫 bind buffer 这个方法可以绑定这个缓冲区。
那 bind buffer 这个方法，它身上，它这个方法里面需要传递两个参数。 第一个参数叫 target，这个 target 就是刚才所说的这个缓冲区的一个一个类型，就是两个缓冲区。 刚才是不是说了两个缓冲区，一个是顶点啊数据的一个缓冲区，另一个是顶点索引值的缓冲区？ 那你就自己想绑哪个就绑哪个，你用哪个数据你就绑定哪哪个。
那现在要绑定的是 array buffer？ 因为是要传入的是点点数据。
## 然后第二个啊参数是你创建的，是你创建的这个啊待绑定的缓冲区的一个对象，就是你创建的一个缓冲区，能理解吧？
那来使一下，用一下 gl 点 bind buffer？
## 然后第一个应该是 gl 点 array buffer
B U FF ER，然后第二个 position 就刚才创建的这个 buffer，可以吧？ 那绑定完 buffer 之后还要做什么？ ，你可以看一下绑定完 buffer 之后的内部一个变化。 绑定完 buffer 之后，内部其实就是把这个 buffer 和缓冲区的一个和刚才创建的缓冲区对象，它俩进行一个相连。
那这样的话，在缓冲区对象里面进行一个操。 操作的话，也会改变内部的这个 buffer，能理解吧？ 内部的一个数据。
## 然后接下来就需要往的啊缓冲区里面去写数据了？
那如何写数据？ ，还是通过一个方法叫 buffer data 这个方法。 buffer data 这个方法，可以往缓冲区里面写入数据。 那 buffer data 这个方法，它有三个参数。
第一个参数叫 target ，这个 target 就是说要绑定到哪一个缓冲区上去？ 你是绑定到的这个顶点数据的那个缓冲区，还是绑定到顶点索引值的那个缓冲区当中去？ ，这是二选一的。 这个第一个参数是二选一的。
## 然后第二个参数是 data，代表的是要写入的一个数据
## 然后注意它的这个 data 必须要是类型化数组
什么是类型化数组？ 就是。 因为着色器里面，着色器语言里面，它是强类型数据？ 它是强类型数据。
强类型数据是什么？ ，就是我要是声明哪啊哪哪一种数据类型的话，我赋值的时候必须要赋值这种数据类型的数据。 就相当于我如果啊是，如果这个变量它是一个float浮点型的，你必须要赋值一个浮点型，即使啊你写的是一，如果你要是写的是一。 ，它就会给你报错的，因为一它是一个整型的。
那如果，你写一点零，它就没有问题，因为一点零它是啊它自己的。 刚才我说的，它是一个浮点型的？ ，它是一个浮点型的，那它就满足这个啊类型的一个条件，所以，它就不会报错。 所以，这个啊这个data必须要是类型化数组。
那类型化数组它会把你的数据转化成一个强类型的啊数据，能理解吧？ 把换转换成强类型的语言，强类型数据语言。 OK吧，然后再接下来，再接下来第三个参数，第三个参数它表示的是程序将如何使用存储在缓冲区对象中的数据。 那这个，这个一，它的值也是固定的，固定有三种。
第一种叫呃static照，代表的是只会向缓冲区对象中写入一次数据，但是需要多次绘制。 也就是说，如果要用然后static 照的话，这个数据写入它会只写入一次，但是会绘制多次，能理解吧？ 它会在渲染的页面的时候，它会多次的去啊啊多次的去绘制的。
## 然后第二个值是这个 stream 啊 stream draw 啊 draw 啊呃 stream draw？
stream draw，代表的是只会向缓冲区对象中写入一次，但是绘制若干次。 ，但是有就会反。 反，就会问了，说这个和这个有什么区别？ ，一个是，这个上面这个，只这个第二个，这是 stream draw，它只它是先写入，写入完了之后，去绘制，它会绘制若干次，它会不断的去绘制，能理解吧？
这个，stream draw 它是不断的去绘制，而上面这个，是根据你的啊你自己写的这个图形，它进行一个绘制，能理解吧？ 自己写的进行一个绘制。 那一一般用的就是第一个。 那为什么会一般用第一个？
就是，就是希望用户不会，希望的这个Web GL不会频繁的去改变的这个缓冲区的一个数据，可以吧？ 它不会频繁的去改变缓冲区的一个数据。 那这个也来写一下，可以吧？ 来，接下来gl点，buffer data？
buffer data里面传入三个参数，第一个参数缓冲区的一个位置，ori buffer？
## 然后第二个参数data，data它要是一个呃这个类型化数组，那这个类型化数组怎么来写？
类型化数组通过一个方法就可以了，通过这么几种方法，这么几种方法，我一般用到的是这个。 float 三十二位的，代表的是单精度三十二位浮点数。
## 然后它它这块还告诉你这每个元素所占的字节数，了解一下可以吧？
## 然后这个字节数有什么用？
一会儿再来说，好吧？ 一会儿再来说。
## 然后就先用一下它 float 三十二位
又一个，它是一个构造函数，float 三十二位。
## 然后里面传的是数组，那数组里面就是这个哦顶点的一些数据了？
那，我要给它写一些数据吧，来个五十像素，五十像素开始。 来吧，与我现在写的是这个canvas的坐标。 为什么我这块写canvas坐标？ 就是因为这个，这里是不是已经给它转换了？
这里已经给它转换了。 也就是说，只需要传递canvas的坐标就可以了，不需要再传递一个webgl的一个坐标了，可以吧？ 两个五十，然后啊是往。 五十，再往下，再往下，这样吧，五十一百可以吧？
五十一百，然后，再接着一百，可以吧？ 这是一个三角形？
## 然后现在已经传完了，然后第三个参数还有第三个参数是点儿draw race？
不对，static照吧，t a t i c static杠d r a w？ OK，那现在是不是已经把这个也写完了？
## 接下来还要做，还要啊
现在看一下这个内部的一个变化吧。 刚刚我是不是已经输入完数据了？
## 然后你可以看一下我缓冲区对象里面已经有数据了？
是变成这样了。 Web G R里面缓冲区对象，它里面是有数据的。
## 然后接下来是不是应该把这个缓冲区，缓冲区对象拿过来用了？
里面的数据拿过来用，怎么来用？ ，就需要，首先要需要把这个数据分配给谁？ 就是，在顶点着色器中，哪一个变量用这个数据，可以吧？ 哪一个变量用这个数据？
通过这个方法 vertex attribute ，这块没有 u ，注意，attribute pointer 这个方法，然后它。 它会传递这么几个参数，这参数比较多。
## 然后我给它放大一点，可能观察不清？
参数比较多。 第一个参数代表的是你要分配的一个存储位置，其实说白了就是你获取到之前获取到的这个顶点的一个位置？ 那个啊顶点位置的这个变量，获取到顶点位置这个变量。
## 然后第二个是 size，代表的是每一个顶点刚才写的这个数据它的一个分量数
能理解吧？ 每一个顶点它的一个分量数，那要写在这个坐标里面？ 就是位置这个里面，位置是不是这块有个 position？ 这个 position，来写一下，在这块直接写一下。
那我这个正函数就不需要了，在这儿都写了。 来，j l 点，j l 点 vertex vertex 叫 attribute？ 我看一下，vertex。 Attribute pointer, a t t r i b p o i n t e r,？
## 然后第一个参数，第一个参数是 location？
是它的一个存储位置，就是这个 a 杠 position， a 杠 position。
## 然后第二个参数是什么？
第二个参数是一个 size？ 是在这个缓冲区里面拿的，这个数据，就是作为这个缓冲区里面拿的数据的个数，就是每一个顶。 顶点，每一个顶点拿的数据的个数，并且这个顶点，这个数据还是描述这个顶点位置的？ 那这是不是就是两个？
俩，那这块写俩二。 再接着第三个参数，它是一个 type，这个 type 代表是这个你的数据类型，数据的一个类型。 那要的是不是一个浮点型的？ 要的是一个浮点型，那这块就可以传递一个浮点型的 float。
来，再接着往下。 ，再接着往下，第三，第四个参数代表的是否归一化？ 数据是否归一化？ 那这个数据是否归一化？
它的用处一般是在这个无符号整形里面。 那它这个是否归一化到底代表什么意思？ 它代表的就是，如如果的数据，如果的数据超过了，超过了超过了这个零到一之间，并且它还要是在这个哦数据类型之内。 能理解吗？
数据类型之内，它会把你这个数据转化成零到一之间，或者是负一到一之间的数。 那是零到一还是负一到一，就看你的类型了，是有符号有符号的还是无符号的，可以吧？ 那这是这个是否归一化？ ，我再多说一句，这个是否归一化，它是这个。
标适用于所有的这个非浮点数据的，非浮点型数据的。 也就是说，如果你要是写浮点型、浮点型的数据的话，它是不好使的，能理解吧？ 不管你是true还是false，它都不好使的。 那如果它要是一个非浮点型数据的话，你在传入false的时候，它会，它会以你自己写的那个坐标为基准，能理解吧？
那如果，你要是传入的是true，它会。 它会，把根据一个公式，因为不同的这个是不同的数据，不同的数据，它的一个公式是不一样的。 它但是它都会根据那个数数据进行，根据那个公式进行一个计算，能理解吧？ 那如果想要了解这个公式的话，可以去网上去找一下，好吧？
那这里就不让它归一化数据了，直接就写自己啊，直接用自己写的这个。 ，数据可以吧？ 用原始数据，OK。
## 然后这是这个归一化的问题啊
## 然后最后一呃，倒数第二个参数叫trade，它代表的是相邻两个顶点间的字节数啊
相邻两个顶点间的字节数，那可以看一下，现在这两个顶点之间，点两个顶点之间是不是没有中间没有任何的数据？ 也就是说，它们两个顶点之间的数据啊字节数就是为零了，可以吗？ 那一会儿再来说这个相邻两个顶点间的数据，自建数的一个问题，可以吧？ 那好，现在先先把它写成零，先把它写成零。
## 最后两个到底有什么用？
一会儿再来说。 ，我前头是不是还少一个？ 少一个是否归一化？ False，FA RS E，逗号，False？
## 然后再接着往下
我是类型写了，是否归一化写了？
## 然后这个呃两个顶点间的字节数，然后我这块默认为零，它代表什么意思？
其实我这块写零和写这个字节数每一位的每一个数据它的字节数乘以这个啊顶点啊当前它的顶点的分量数是一样的，就相当于它零和这个四乘以一个二它是一样的。 一会儿一会儿再来说它俩为什么是一样的，可以吧？ 我这块先写零，然后再接着最后一个。 它代表是两个顶点，从这个指定缓冲区对象中的偏移量？
它是两个顶点，两个顶点。 你要取数据的话，我要取到这个数据，那它的一个偏移量是哪儿？ ，是多少？ 是我是只取从，我是从这块开始取这两个数据，还是从后面这一位开始取两个数据？
那这个是不是应该是从零位？ 所以这块都全是零。
## 然后现在是不是已经呃已经呃给它分配完了？
已经分配完这个缓冲区了，缓冲区已经给它分配。 ，分配到那每一个变量身上了？ 已经分配到变量身上了。
## 接下来，接下来就要启用这个，启用这个缓冲呃，启用这个变量，能理解吧？
启用这个变量啊，也相当于启用缓冲区，可以吗？ 也相当于启用缓冲区。
## 然后再说启用缓冲区之前，下面分析刚才做做的事儿啊
刚才就是把这个数据绑定完了之后，然后，让这个缓冲区对象与的变量。 有一个连接？ 有个连接把它俩连上，但是它有个开关。 那这个开关需要给它闭上，它才能啊真正的进行一个连接？
真正的进行一个连接。 那这样闭上怎么办？ 还是通过一个方法叫 enable enable vortex array。 那这个前面还有一个，还有个值，就叫这个。
来，我写一下吧。 这块儿用的话，需要写上这个类型 gl 点 enable b a e n。 able l e,? Enable vertex e t e x,然后 attribute a t t r i b,因为这是 attribute一个，因为这是 attribute的类型的数据？
所以这块必须要加上 attribute。
## 然后 array r r e y a r r e y,可以吧？
## 然后把这个呃 location 传进去，就是这个杠 position,可以吧？
## 然后接下来绘制一下，就是通过 g l 点 draw erase D R A W draw erase，绘制
## 然后绘制的话，这里是不是就需要传递三角形了？
这都，就需要传三角形了。 三角形是不是就是这个 triangle triangles？ 应该是 GL 点 TR I A N GL ES。
## 然后第二个参数，是你这个
来，看一下，再回过头来看一下第二个参数。 从哪个顶点开始绘制？ 那从第零个顶点绘制？
## 然后最后一个绘制这个图形，需要用到的顶点数，那这是三个？
现在来看一下是不是不是绘制出来了？ 打开，是不是出来了？ 看到了吗？ 这块儿看到这里了吗？
可以看到吧？ ，看了是不是这个颜色有点不是很好看？ 这个颜色不是很啊那个。 很扎眼！
刷新用红色是不是会好一点？ 用红色好一点。 但报了个错，band event is not defined！ 我是不是把那个 band event？
，我是把 band event 给删掉了？ 注释掉了。
## 然后把这个也删掉吧，或者这块注释吧，这个注释吧，可以吧？
那现在是不是就实现了一个三角形？ 再刷新一下，它就没有了？ ，这回是不是就没有实现了这个三角形？ 那再。
再回过头来再说一下，再说一下这个最后两个参数，这两个参数的一个问题。 刚才说倒数第二个参数，倒数第二个参数是什么？ 倒数第二个参数再回过头来看一下，好，倒数第二个参数，他说的是这个相邻两个顶点间的字节数？ 那这个参数到底有什么问题？
那啊都知道，我在绘制一个点的时候，一个顶点的时候，那顶点的一些信息，那除了啊除。 除了的这个顶点坐标之外，就是它的位置坐标之外，是不是还可能有一个？ 如果你要是绘制点的话，它可能还有这个点的大小？ 例如我这块绘制一个点，我这块写的是 points p o i n t s points p o i n t s。
那这样的话，刷新一下，你看它现在是这么大？ 这么大为什么？ 就是因为的 point size 我是不是设成十了？ 这会儿我生成十了。
那我如果想设置啊多个，就是不同大小的这个点，那这个点的大小，我是不是就需要哦重新的去哦传进去？ 我这里就需要传进去了。 那上面就需要你声明一下float，来个float，float来一个，前面应该是attribute？ attribute，然后float size？
point size。 可以吧？
## 然后这块赋值就是 point size ？
## 然后需要传递这个大小？
那每一个点大小都不一样的话，我的点每一个啊每一个点它的一个大小是不是也是它自己顶点的一个性质？ 顶点的一个属性，那就可以把这个点也存在这个缓冲区当中去。 例如我例如第一个点是十点零，第二个点是二十点零。 第三个点是三十点零，可以吗？
我就希望的是第三个值它是这个顶点的一个顶点的一个大小。 那应该怎么来做？ ，我这个获取，再过来到这儿，这块是不是要啊往我的这个存储位置上去绑定我的缓冲区了？ 绑定我的缓冲区数据了，绑定我的数据了。
那这块绑定的是这个位置？ 位置需要的是几个分量？ 是不是前两个是代表位置？ 那这块传二？
并且每一个都应该是一个float浮点型的。
## 然后再接下来，第二、第三个参数是否归一化？
我不让它归一化，就false？ 那第个四个参数，第四个参数刚才看的是什么？ 再过来，第四个参数是两个顶点间的字节数？ 那可以看一下这两个顶点之间它的字节是多少？
字节数是什么样子的？ 画一个图，在这儿来新增一个。 来，然后再画一下，这样吧，我再重这么画，画几个方块可以吧？ 每个方块带一个每个点的一个，每个顶点的x y坐标。
我就把我所有的数据都摆在这儿，可以吧？ 我所有的数据，我一共几个？ 刚才是九个？ 二四六八还二四六八还差一个，九个？
## 然后第一个我输入的是什么？
五十十？ 这里面写一下五十，这字体写小一点，十四可以吧？ ，十四。 这样吧，我把再重整一下，再开稍微一下。
！ OK，OK，五十十？ 五十十点零，然后这是五十一百？ 一百，然后二十点零？
## 然后这是
一百三十点零？ 三十点零，OK，是这样的吧？ 那我的每一个，每一个顶点，每一个顶点它的大小是不是从这儿到这儿？ 看，第一个顶点是从这儿到这儿？
从这儿到这儿，这是第一个顶点的数据。 第二顶点数据是这样，到这儿。 第三个顶点数据到这儿？ 那每两个顶点数据之间，要传的这个值，这个值也就是每两个顶点数据之间的一个字字字节数。
那每一个现在画的这个，因为现在用的是这个new呃float三十二三十二的这个类型化数组？ 可以看一下这个float三十二的类型化数组，它的每个元素占几个字节？ 它是占四个字节的。 也就是说这个在这里，在这里。
往上画吧，每一个字，这块儿到这儿，这之间，这之间，它是哦四个字节，四字节。 可以吧？ 这是四字节。 OK，然后顶点是不是这一部分？
每每两个顶点之间，每两个顶点之间它的一个字节数怎么来算？ 是从顶点的起始的第一这个数据，也就是这个第一个顶点它的起始位置在这儿？ 这是零？
## 然后第二呃第二顶点在这儿？
这是一这是几？ 这是一共三个？ 三个数据就是三？ 这是三个数据，那啊它俩之间的一个字节数是多少？
就是三乘以一个四。 能理解吧？ 这就是三乘以四，就是它这块应该是四乘以一个三，或者三乘四都可以。 这个四是怎么来的？
四是每一个数据的字节数，每一个元素的一个字节数。 数据里面每一个元素的字节数。
## 然后，这个三是怎么来的？
是啊描述一个顶点，用到了多少个数据，包括它的一个顶点数据，还有其他的一个数据。 在这里是不是还有个啊顶啊这个顶点的大小的这个数据？ 这都算是一个顶点的一些数据，顶点所有的数据，那是不是这样的话就是四乘三？ 那这个参数是不是就知道了？
## 然后第第三个值，第三个值代表是偏移量
那它偏移量是什么意思？ 我通过它是不是可以知道？ 每一个顶点，每一个顶点它占的一个字节数？ 每一个顶点它占的一个字节数，所有的数据占字节数，然后每个数据都占四位？
那我这样每个顶点我就画出来了？ 每个顶点我通过刚才传入的这个。 ，参数我就可以把每一个顶点都画出来了。 ，我知道这一部分代表一个顶点，这一部分代表一个顶点，这一部分代表一个顶点。
那哪些数据每一个顶点哪些数据代表的是我的这个哪些数据代表的是我的顶点位置？ 哪些数据代表的是我这个顶点大小？ 我是不是就需要还需要再判断一下啊这个数据的一个偏移量？ 那现在这里要。
传的是这个顶点的位置？ 顶点的位置的话，是不是应该是从零开始？ 当前这个顶点是不是又拿出来了五十十？ 又拿出来这三个数据，然后从零号开始，我去拿数据，取几个？
取两个？ 因为这前面是两个分量？
## 然后这块就是零
那再接着传，传一个那个 position size，可以吧？ 这块儿这块儿应该传的什么了？ uniform 吧，i f o r m，然后这里传一个。 ，穿一个这个 position size？
那需要获取一下 position size 的这个哦位置，拿过来。 ，这应该是它，position size p o s i ，这个 point size ，point size 这块也是 point size i n t s i z e ，这是 attribute 类型吧？ 这 attribute 的类型，那下面也是 attribute 的，这写错了。 attribute 可以吧？
## 然后里面传的是 position size，可以吧？
这是 position size。
## 然后再接着，应该用几个分量？
## 然后 position size 有几个分量？
就是它的一个大小有几个分量？ 就一个吧？ 就一个三十、十、二十，这是不是都是这个？ 就是它的一个分量，这属于它的一个分量。
## 然后接下来，最后一个偏移量，中间这个是不是一样的？
每一个顶点它要用多少个数据？ 每多少个字节？ 那接下来，它的一个偏移量，它的偏移量，我拿到这个顶点之后，我是不是需要从一二二乘以四个字节开始取？ 开始取。
那这块就要传的是，四乘以个二，或者二乘四都可以。 我这写错的位置了。 这块传应该放在这儿，放在这儿，可以能理解吧？ 那这样就可以了。
## 然后最后还需要让它启用一下？
GL 点 enable 它来个 point size point i n p o i n point size OK 吧。
## 然后这回再来看一下它的一个顶点，我刷新，你发现是不一样了？
十二十三十。 那这就是缓冲区，绘制三角形，会绘制了？ 那再加一点难度，可以吧？ 我这块儿再改成 triangles，t r i a n g l e s，再加一点难度，我做一个，交交互性的一个三角形，就是我鼠标，鼠标点，我点三个点，它会给我形成一个三角形，这样的一个三角形，可以吧？
怎么来实现？
## 接下来是不是也需要一个绑定一个事件？
绑定一个点击事件。 那也把这个打开吧，把这个打开，然后把这个，把 event 打开。
## 接下来这里，要做什么？
是不是？ 要获取到每次点击的一个位置，然后保存下来？ 获取到每次点击的。 那这块有 push？
## 然后这个呃 size，你可以不用呃，可以给它写一个也都行啊
你要想写的话就可以写。 当然，现在绘制三角形，对于这个 size 就没有什么意义了。 那这个 size 我就放在这儿吧，可以吧？ size 。
随便写，就十十点零，可以吧？ ，这里，来个 point t 这 size 吧，就叫 size s s e 来个十点零，可以吧？
## 然后 x y 坐标我是不是可以拿到？
拿到，然后 push 进去。 那这回我是不是就需要判断一下 points 的一个长度？ 如果它要是是三的。 倍数的话？
它如果要是三的倍数的话，这个顶点它是三的倍数的话，我才能让它绘绘制三角形？ 那再接下来，绘制三角形，来个判断一下，f points 点 lines 取对三取余？ 对三取余等于零，它如果等于零的话。 进行一个绘制？
绘制的时候，需要把缓冲啊往缓冲区里面去添加数据？
## 然后这些就都需要拿过来了？
拿出来了，我看一下，这些 Control X 一下，都放在这里。 那绑定缓冲区的位置也应该往上放，往上放，OK 吧？
## 然后再接着往下
哪里需要变？ ，局，我这块 points 是不是应该往里放？ 这应该是 points，points 拿过来。
## 然后，points，points 它不是一个数组？
需要的是一个数组。 那我这块，这块就直接 push 这个 x y size 可以吧？ 这块直接 push 的是 x 等号 y 等号，可以这么传吧？ ，十点零，你可以。
看好不好使？ 在这里打印一下 points，正好 p u i n t s。 OK，然后再接着往下，好像这块乘的是不是就不是三了？ 不一定是三了？
这块是三，因为这边传的是三个数，那这是三，这是三，这是二，没问题？ 这应该都没有问题。
## 然后再往下，这块是一共多少个点绘制？
是不是就根据我的 points 来定？ points 对六取对。 是对这几取，看一下，三个，对三取余吧？ 对三取余，points点lines对三取余，不是对三取余就除以三取整？
除以三取整，这个，就放在这儿，是不是就可以了？ 因为这块都已经对三取余为零了，那它这块肯定是啊是一个整数。 这回来看一下，现在来看一下，刷新一呀一。 是不是可以？
刷新，一二三。 但是发现好像还有个 color，这是因为我这块有个 color ，这块看到了吗？ 我这里把这个颜色给去掉了。 那我这个颜色让它变成白色吧，变成零，可以吧？
零，刷新，这回是不是可以？ 是不是可以绘制很多个三角形？ 一二三，可以吗？ 那这是这个绘制三角形，鼠标啊点击绘制三角形。
那，到现在为止，三角形这一堂课啊就讲完了。 那，希望回去自己去实现一下，可以吧？ 那我把这些没有用的地方，都删一删。 OK吧？
## 然后我会课后把这个啊把这个代码写一点注释，便于去观看，可以吧那这堂课就先到这儿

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

⬅️ 上一篇：[WebGL之点的绘制](3-WebGL%E4%B9%8B%E7%82%B9%E7%9A%84%E7%BB%98%E5%88%B6.md) ｜ 下一篇：[2-WebGL之绘制线段](4-2-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E7%BA%BF%E6%AE%B5.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
