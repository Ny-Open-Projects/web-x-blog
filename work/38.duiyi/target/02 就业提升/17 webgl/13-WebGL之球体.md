# WebGL之球体
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 28 分钟 ｜ **篇目**：1429 / 2037

**导语**：WebGL 绘制球体——**球面 = 许多四边形 = 两个三角形**（篮球表面的类比）。核心是**立体几何推顶点坐标**：纬度圆定 y、经度定 x/z；再推**索引值**。三个坑：**闭合要 <=、索引越界、面数太少有棱角**。

## 本篇路线

- **建模思路**：①球心放原点 ②**球半径 squareRadius 已知** ③**竖直方向把 180° 分成 circleCount 份**（每份 angle = 180°/circleCount）——切出一串"纬度圆" ④**每条纬度圆再水平分成 triangleCount 份**（每份 triangleAngle = 360°/triangleCount）——经度线
- **坐标计算**：
  - **第 i 条纬度圆的 y = squareRadius × cos(angle × i)**
  - **第 i 条纬度圆的半径 r = squareRadius × sin(angle × i)**
  - **圆上第 j 个点：x = r × cos(triangleAngle × j)，z = r × sin(triangleAngle × j)**（y 已定）
- **createSphere(squareRadius, circleCount, triangleCount)**：外层 for 遍历纬度圆（算 y 和 r），内层 for 遍历三角形（算 x/z），`positions.push(x, y, z)` + **随机颜色（Math.random）**
- **索引值**：**第 i 行第 j 个点 = i × triangleCount + j**；下一行 = **(i+1) × triangleCount + j**；右侧相邻 = **+1**；四点定 v0~v3，**两个三角形：零一二 + 二三零（v0,v1,v2, v2,v3,v0）push 进索引数组**
- **调用**：`createSphere(0.5, 4, 8)` → `square.positions` / `square.index` / 绘制数量 `square.index.length`
- **坑①：索引越界（index out of range）**——画圆时循环用 `<`（最后一个点没连上），**球要闭合 → 两个纬度循环都改成 `<=`**（多画一个点）
- **坑②：还缺一块**——count 表示三角形数量，每个圆多画了一个点，**内层 j 循环也要 `<=`**（把起点再画一遍首尾才能相连）
- **坑③：有棱角不像球**——**面数写多**：triangleCount 8 → 10 → 20 越来越圆润；**两个三角形构成一个四边形面**
- 旋转：沿 y 轴转（rotation.y += 0.01；速度异常先不管，效果确实能转）
- 立体几何听不懂多听几遍，**在纸上画图找关系**

## 正文

### 一、顶点坐标：先纬度后经度

**竖直方向**（180° 分 circleCount 份）：

```
angle = PI / circleCount
y(i)  = squareRadius × cos(angle × i)      // 第 i 条纬度圆的高度
r(i)  = squareRadius × sin(angle × i)      // 第 i 条纬度圆的半径
```

**水平方向**（每条纬度圆分 triangleCount 份）：

```
triangleAngle = PI × 2 / triangleCount
x(i, j) = r(i) × cos(triangleAngle × j)
z(i, j) = r(i) × sin(triangleAngle × j)
```

### 二、代码与索引

```js
function createSphere(squareRadius, circleCount, triangleCount) {
  const positions = [], colors = [], indices = [];
  const angle = Math.PI / circleCount;                 // 纬度角
  const tAngle = Math.PI * 2 / triangleCount;          // 经度角

  for (let i = 0; i <= circleCount; i++) {             // ← <= 才能闭合！
    const y = squareRadius * Math.cos(angle * i);
    const r = squareRadius * Math.sin(angle * i);
    for (let j = 0; j <= triangleCount; j++) {         // ← 这里也要 <=
      const x = r * Math.cos(tAngle * j);
      const z = r * Math.sin(tAngle * j);
      positions.push(x, y, z);
      colors.push(Math.random(), Math.random(), Math.random());
    }
  }
  for (let i = 0; i < circleCount; i++) {
    for (let j = 0; j < triangleCount; j++) {
      const v0 = i * triangleCount + j;                // 当前行当前点
      const v1 = (i + 1) * triangleCount + j;          // 下一行当前点
      const v2 = (i + 1) * triangleCount + j + 1;      // 下一行右邻
      const v3 = i * triangleCount + j + 1;            // 当前行右邻
      indices.push(v0, v1, v2, v2, v3, v0);            // 两个三角形
    }
  }
  return { positions, colors, indices };
}
```

**索引规律**：相邻两行的点相差"一行点数"（triangleCount）——第 i 行第 j 点 = i×triangleCount+j；四点两三角（零一二 / 二三零）拼一个四边形面。

### 三、三个坑与收尾

1. **索引越界**：画圆用 `<` 最后一点没连；**球必须闭合 → 两个生成坐标的循环都用 `<=`**
2. **还缺一块**：内层 j 也 `<=`（起点重复一次首尾相连）
3. **棱角感**：**triangleCount 加大**（8→20），球越来越圆润

```js
const square = createSphere(0.5, 4, 20);
// 顶点数据 square.positions / 颜色 square.colors / 绘制数量 square.index.length
// 旋转：rotation.y += 0.01 沿 y 轴转
```

**本质回顾**：球 = 纬度圆 × 经度三角形的立体几何，**画不出来就在纸上画图找关系**。

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来实现一下球体。 那球体它也是一个立方体？ 那也是由很多个面构成的。 最开始在绘制圆的时候，是不是有很多个三三角形来构成的？
那球，球体，球体它是有很多，它也是由很多个三角形来构成的。 那这个三角形，它是怎么组合而成？ 可以看一下这个图，看一下这个图，这是一个球。 能看出来吧？
它是一个球体。 那这个球体，可以看一下。 试想一下，你可以看这块很多个面？ 我这个图，如果你看不懂的话，我不知道有没有玩过篮球？
你看那个篮球身上，它篮球身上是不是就有，分成很多个这种，像像这个方块一样的一个图形，可以看到吧？ 只不过它是一个鼓起来的？ ，只不过它是一个鼓起来的。 那我。
就可以把一个球，是不是分成这样的很多个面？ 由一个的四方形，它这是一个四面形？ 四四个边的四边形啊组成的。 那就可以有很多个这样的一个四边形组成这个球体。
那每一个四边形，在WebGL里面，又可以通过三角形来实现？ 那这样的话，就需要知道一些顶点的一个坐标？ 就四边形的每一个点的一个坐标？
## 然后通过点的坐标来绘制这样的一个四边形，然后通过很多个四边形组合在一起，它成为一个球体？
那再来看一下，那这些点怎么来计算？ 那这样，把球心放在这个外部GL的零那一点，可以吧？ 就是这个坐标轴的与圆心的中心的那一点，可以吧？ ，叫原点？
原点的那一点。 那再接着看，球肯定要有一个半径？ 那这个半径，可以看一下球上的每一点到这个球心的距离是不是就是一个半径？ ，我这块儿给它画反了，这块儿，这么抻出来吧，这么抻出来。
那也就是说，这条红线，看这条红色的线，还有这条红色的线，红色的虚线，是不是都是半径？ 那这块儿写一下，这应该是球的半径。 去。 球的半径，给它起名叫 square s q u 啊 r e，可以吧？
s square radius r a d i u s，可以吧？ 那就给它起名叫这个，这是球的半径。 那球的半径是已知的？
## 然后这个角度，看每一个球分成多少个，分成多少个这种面，是不是也应该是自己来设定的？
那分成这个多少个面，是怎么来？ 设定的，你是不是首先要设置一个水平的，就是这个竖直方向，竖直方向你要分成多少块儿？ 也就是这个线，这个绿色的，这个橘黄色的，还有这个绿色的，那这个是一共有多少？ 多少条？
也就是说，把这个球分割成了多少个这种圆形？ 分割成多少个圆形？ 那这个分割成多少个圆形？ 它怎么来确定？
是不是就可以通过这个角度进？ 一个确定，可以看一个球的话，我要分成这么多个啊条与条形的话，看，分出这么多个圆形，竖直方向，分出这么多个圆形，也就是把这一个一百八十度角吧？ 竖直这个方向是不是一百八十度角？ 那也就是把这个一百八十度角分成多少份儿？
一二三四四份儿？ ，那这个分成的一个四份儿，这也是来确定的，也是自己去设置的，可以吧？ 那这个角度就可以确定好？ 那这个角度已确定好了。
分割出来的每一个的，每一个圆儿，每一个圆儿身上的这些点，是不是就可以算出来了？ 怎么来算？ 通过这个角度，把这个角度设置成阿尔法，可以吧？ 这个角度拿出来，把它画一个曲线，来，旋转一下这个角度。
这个角度它是一个阿尔法角，可以吧？ 给它叫嗯A这个角度，可以吧？ 叫角A角角A，可以吧？ 那这个角A应该是怎么求的？
是不是应该用一百八十度除以四来算出来的？ OK，那这是的这个角A。 那现在知道半径了，知道这个角A了，那我上面这个圆，看这个绿色这个圆。 ，上面这个绿色这个圆儿，它的半径是不是就可以求？
这个球心点，与啊这个，也就是这个绿色这个圆儿，它俩的圆心相连的话，它是垂直于这个面的？ 就是这个圆，这个球心，球的中心，到这个点，这个点也就是这个绿色圆的一个圆心，它俩相连的这条线是垂直于这个面的？ 那这就是九十度。 那这样的话，是不是出来？
一个直角三角形，直角三角形的话，知道了一个斜边，还知道一个角度，是不是就可以知道所有的边？ 那也就是说，这个边它的一个长度是什么？ 是不是也就是这个球，这个绿色圆，绿色圆里面所有的点的一个y值？ 所有的点的一个y值，我把这个外部这样儿的一个坐标系也画出来，可以吧？
换个颜色，换个紫色吧，紫色。
## 然后用个虚线吧，可以吧？
用个粗一点的虚线，好吧？
## 然后再来一个，这是y轴？
也是改一下虚线，可以吧？ 改一下颜色，紫色。 这是y轴，然后它的z轴，是不是指向里面的？ 指向里面的，来画一下。
就是这样的虚线A，然后颜色也改一下吧。 OK吧？ 这也就是Z轴，这是X轴。 我把这个角A拿到上面去，把这角A往上移？
这可以看出来吧？ 那每一个轴都写一下，这是X轴。 这是x，这是y，这是z？ 这是z，可以吧？
那这样的话，是不是这个球里面，这个绿色的圆儿，看绿色的圆儿，所有的y值是不是都在这儿？ 都在这儿。 那这个y值是多少？ 是不是也可以通过三角函数来算出来？
也就是这个绿色的这个绿色形状的，这个圆儿，把这个。 牵一根线出来，给它换个颜色，换成绿色，代表是这个绿色这个圆身上的，所有的y值，所有点的所所有点的y值，喂，y值为多少？ 是不是由r这个球体的半径去乘以这个角的一个cos值？ 喂，square q。
u r e radius乘以 cosine 括号 a？ a a cos cosine a？ 这是这个绿色圆所有的这个 y 值？ 那它的 x 值是不是每一个点都是不一样的？
那 x 值怎么求？ 也就是把这个球体的上面这个圆单独拎出来了？ 那再画一个。 圆儿，在新建一个幻灯片，我画一个圆儿，这就好说了？
它就是一个圆儿，然后给它轮廓用绿色，填充无填充，可以吧？ 它就是这样的一个圆儿。
## 然后把那个圆心画出来，圆心就在这儿呗
这个圆心就是上面这个点，是这个点，看到了吗？
## 然后是不是呃还需要知道什么？
是不是还需要知道竖着这个线它的一个位置？ 每一个竖的线，给它的一个位置。 那这个竖的线是不是也就是把这一个圆儿平分成多少份儿了？ 那就这是不是就相当于最开始的时候，绘制圆儿的那个状态了？
把这个圆儿分成多少份儿？ 那也就是这样。 我给它连起来，把它连起来，把圆上每一点都连起来，这就是给它分成多少个三角形？ 可以吧？
那这个图是我俯视下来的，是我俯视下来的。 那哪个是x轴？ 是不是就横着是x轴？ 上往上去是y轴？
是z轴？ 就是这个轴，再画一个轴，这个轴是x轴，然后换个颜色，这就是紫色吧？
## 然后虚线
再来一个轴，给 z 轴？ 虚线，然后颜色，OK，这是 z 轴？ 这是 z 轴，z 轴，这是 x 轴，可以吧？ 那这个分成多少份儿也是来确定的？
也就是说，都需要知道什么？ 这个要绘制一个球的话，手 首先需要知道这个球体的一个半径，还需要知道我横向的，我要给它分成多少份儿？ 就是把这个y，就是y轴分成多少份儿，每一份儿这个，每一份儿，把y轴分成多少份儿之后，每一份儿身上的所有的y的坐标都是一样的？ y值都是一样的。
## 然后，再把，所有的这个被分出来的这个圆儿，就是这个圆儿，所有被分出来这个圆儿，它的啊
x和z值，我再接着分？ 再接着分，这样的话，我一分是不是的它的x和z值就可以知道了？ 我这么一分，看这块我分成多少份儿？ 这是八份儿？
这我又没我又把这个圆分成了八份儿。 那八份儿之后，这个每个角是不是都可以知道是三百六十度除以这个八？ 三百六十度除以八，然后你就可以知道每一个角度了。 那每一个角度，我知道这个角度了，我是不是就可以计算？
我这个x轴的。 值和 z 轴的值了？ 这个半径是不是可以通过这里来进行一个计算？ 这里这个半径应该怎么求？
那在这里再接着写，这个半径为，在球这里面半径为半径为什么？ 是不是由我这个半径，由我球体的半径，球体的半径乘以什么？ 你看这个角的，这个角对边是它？ 那也就是这个啊半径乘以这个角的一个。
散值是不是就是它？ 乘一个三，括号a是不是就可以了？ 这是这个半径？ 那每一个圆的一个半径我已经知道了，这个圆的半径我知道了，我给它拿过来写出来，整出去，然后再来写一下，这就是圆的半径，这个圆半径我把这copy过来，可以吧？
## 然后这是圆的半径，圆的半径你知道了，这个角度你也知道了，可能是一个贝塔？
再给它写一个吧，再来一个贝塔 b，然后这个角度我也知道，这个角度可以吧？
## 然后再接着，要计算 g 值的话，我是不是就可以算出来了？
再算 g 值。 是不是就是每一个点向下做垂线，向x轴做垂线？ 只需要通过这个r乘以一个sin和cosine这个角度，是不是就可以了？ 那这个每一个点的坐标是不是就可以算出来？
每一个点都可以算出来吗？ 那这样的话，每一个点的坐标是什么？ 来写一下，把这个写用虚线表示出来。 ，OK，然后这一点坐标是什么？
是不是也就是？ 我再写一下，这个点的坐标就是square。 SQ U R E square radius就是这个半径。 我那我就给它再起一个名吧，叫小r，可以吧？
小r等于它。
## 然后那我这里它的一个坐标，x轴是不是就是r乘以一个呃cosine这个b？
cosine b，这是x轴？
## 然后y？
y是不是就是刚才的那个y？ 在这里计算出来的这个y。
## 然后z？
z是不是就是它乘以这个r乘以一个三。 sin b？ 那这样一来，是不是每一点坐标都可以求出来了？ 那你在上面这一点？
上面这一点刚好求了吧？ 那也是一样的，r乘以cos b，cos b为零啊，这个cos b这是九十度？ cos b的话，它就是零，那也就是它的x轴是零，y，y是刚才这样算出来的？
## 然后z，z轴啊是sin b，sin b是呃sin九十度一？
那这块是不是就是一？ 是这样算出来的，能理解吧？ 那这样来写一下吧，来实现一下，可以吧？ 那来封装一个函数。
现在拿到的这个代码是上一堂课讲的立方体，就是正方体的一个代码啊。 上一堂课讲完正方体，是不是也可以做矩长方体？ 那把这个这里顶点这里删一删，然后动态去传进去，可以吧？ 那我。
写一个函数，已经让它生成这样的一个球体，可以吧？ function来个呃create square q u r e，可以吧？ 那都需要知道什么？ 需要知道这个球体的一个半径？
square的radius，还需要知道什么？ 是不是还需要知道这个每一这个横向分多少个面儿？ 横向分多少个面儿，也就把的这个y轴分了多少个。 那这样的呗，叫什么？
叫，circle count，可以吧？ C R E circle count CO U NT，可以吧？ 就是圆儿有几个？ 也是圆儿的数量。
## 然后再来一个，是竖着的？
竖着的这个就是弧度的？ 那也就是把这个圆儿分成多少个多少个三角形？ 那 triangle，可以吧？ TR AI，triangle怎么拼？
TR AI N。 G R E,? Triangle count,可以吧？ 那接下来，是不是就应该遍历了？
拿到这个每一个点？ 需要从头开始遍历，先遍历谁？ 先遍历这个一共有多少个圆儿？ 这样的一个圆儿，这样的一个圆儿一共有多少个？
遍历一下，for一个，or一个，i等于零，i小于circle, C I RC LE, circle count,可以吧？ i加加，然后再接下来，现在这个已经知道有多少个圆了？ 那在划分完这个圆之后，是不是要计算的是这个y轴呃y的一个坐标？ 这个当前这个圆身上所有点的一个y的坐标，还有这个半径的一个坐标？
半径的一个长度，半径的一个长度。 那就在这里握一个声明，一个白y等于什么？ y是不是应该等于把。 刚才写的这个拿过来？
应该是 square s q u a r e radius 乘以什么 cosine 那个角度？ 那 cosine 这个角度，这个角度应该怎么求？ cos 这个角度我是不是也得也需要计算一下？ 那角度在上面计算了，were一个 angle。
那这样的话就是每两个线之间的一个角度？ 这个角度怎么算？ 是不是应该用 circle count？ ，应该用谁？
用 math 点 pi 吧，是一百八十度除以这个。 一共分成了多少个？ 一共分成多少个？ ，多少块儿？
多少个角度？ 那这样知道你分成多少个角度的话，你是不是就知道分出了多少个这个小圆形？ 这个圆形？ 那OK，现在知道多少个角度了？
多少个角度它能分成多少个小圆形？ 多少个圆形？
## 然后，每一个圆形怎么来算这个？
这个点的一个y值？ 这个点的一个y值，是不是就需要乘以这个sin这个角度？ 那当前上面这个点，上面这个圆，它的角度是这儿。 那这个圆？
看这个橘黄色的这个圆，它的角度，是不是又加上这个位置了？ 那它俩的角度是不是一样的？ 因为它们平分的？ 平分的，所以这些角度，看一、二、一、二、三、四，这四个角度都是一样的。
那这个角，这个条线，这条线，就是这个橘黄色这条线，它身上的一个y值，是不是应该乘以这个角的一个cos，一个。 cos值？ 他说，sin值吧？ 它的一个这是计算半径，那就应该是cos值。
我要计算的是一个y值？ 那就是cos值，那这个角度的一个cos值，那这个角度怎么求？ 是不是应该是当前是第几个角乘以这个角度？ 那在这里cos，那这应该是math点cos？
然后应该是angle乘以的第i个啊角？ O。 Okay,那现在是不是已经把这个呃y轴已经算出来了？ 那半径？
这个圆的一个半径是不是也得需要算一下？ 这个圆的一个半径是不是应该用square radius它去乘以刚才这个角度一个sin值？ 这应该是一个sin值。 OK吧？
那现在也知道哦半径了，接下来是不是应该平分这个圆了？ 是这里这个圆啊！ 现在已经把这个圆拿出来了，也需要计算每个圆这个圆身上的每个。 点，被分割后的这个每个点的一个坐标？
那再接着，是不是应该把这个角度也算出来？ 这个角度怎么求？ 是不是应该是二派除以这个，分成多少份儿？ 那这里再握一个上面这是 angle？
那我这个角度再改一下吧，这个叫 circle angle，可以吧？ 把这都改一下。
## 然后再叫一个，它还是 triangle angle， TR AI
angle？ angle等于math点pi乘以一个二，然后再除以一个，这个哦三角形的一个数量？ 平分成多少个三角形，可以吧？ 那现在知道它了，接下来是不是应该遍历这个三角形？
来，for循环一下，or一个阶等于零，阶小于triangle，triangle count就是三角形那个数量，阶加加？ or or 写错了，OK，然后现在便利完了之后，接下来是不是计算它的一个x坐标和一个z z的坐标？ y轴已经啊确定了，y的值已经确定了，接下来就是x和z的坐标了。 那x坐标怎么来求？
x坐标是不是应该是它的一个半径？ 那是不是还需要计算？ 这个半径我已经算出来了？ 这个是半径，这块 radius 对半径。
半径已经算出来了，接下来是不是就应该乘以这个b就行了？ cosine b 。
## 然后就开始计算一下呗
在这里，我一个 x x 等于什么？ x 等于应该是 r 乘以 cos b？ 这个 r 是不是就是这个 radius？ r a d i u s 乘以一个 cos b，math 点 cos？
那这个 b 应该是哪儿？ 是不是应该是这个角度去乘以啊这个阶的一个数？ 看这里是不是代表是第几个这个点，这个点代表第零了点？ ，这个点代表第一个点？
是这样来计算的。 那来写一下，这块也就是这个，triangle，它乘以一个接？ 这个角度，然后它的一个g值也是一样的？ radius乘以个minus点sin，这回是sin了？
点sin。 triangle乘一个阶，没问题吧？ 那现在知道x y，这块儿是不是也知道y了？ x y z是不是就可以往的这个最后的啊这个位置的数组里面去传？
去啊去传了？ 往这个位置的这个数组里面啊传递，放在这个啊位置的这个数组里面，positions点儿push x y z？ 那再传一个啊颜色吧，因为下面这块是不是用到了颜色？ 看这里！
我这里用到了一个颜色，那就直接再传一个颜色吧。 这个颜色随便传一个，我让它自己去，就是随机的产生这个颜色，可以吧？ 随机的去产生这个颜色，math点random，可以吧？ r e n d o m。
那我现在这个点每一个点，一共有多少个点？ 是不是也就写完了？ 这个点的坐标我写完了吧？
## 接下来应该写什么了？
## 接下来是不是应该来写这个索引值了？
点我已经写完了，每一个数据我已经写完了。
## 接下来绘制的时候，这边是不是用索引值了？
那就需要把索引值也需要保存一下？ 那再握一个 index i n d i c e s，可以吧？ d i o k 吧，这是最后要存储这个点的索引值。 的一个数座，那存储点索引值，再来看一下这个图。
那这个索引值怎么来定？ 第一，看，拿到这个圆的时候，它的一个索引值，这应该是零一二三四五六是这样来算的？ 就是第一个圆它身上的每一个相邻的点，管它叫零一二三四五六？ 是这样的。
那第二个圆身上，是不是以此类推？ 如果上面这个圆分成了六个的话。 ，分成六个点的话，分别是零一二三四五，然后下面这一点开始是六七八九十？ 是这样的吧？
那这样一来，这两个点之间相差的是不是就是这个当前的一个行数？ 就是啊这一行加一？
## 然后再去乘以啊这一个圆儿身上一共有多少个嗯一共有多少个点？
那我写一下，可能我这么说你，你转不过来，你也可以自己画一画，可以吧？ 现接下来要干什么？
## 接下来要做的是，要把这个点，好，先看一个四边形，这个点，这个点，这个点，这个点，把它全都拿出来，然后进行一个绘制这样的一个图形，四边形的一个图形，可以吧？
那这个点，假设这个点为零，这个点的话，这个点是不是就是一？ 那下面这个点。 那是不是应该是？ 这个当前这一个这一行，当前这一行乘啊加一的那一行，是不是就这一行？
这个圆儿身上的，然后，与它相对应的那个点？ 那来写一下，这么说可能不是很清楚？ 那再遍历一下这个圆儿可以吧？ 遍历第几个圆儿？
i等于零，i小于circle count，i加加。 可以吧？
## 然后再接着遍历的是，or一个阶等于零，阶小于 triangle count，阶加加，可以吧？
那接下来接下来是不是应该开始啊去找这个点了？ 这个点，那逆时针的话，这个点这个点这个点这个点是这样的？
## 然后先是画三角形，这应该是画三角形吧？
那这个随影值是不是应该它？ 它，然后它？ 那都给它定位吧。 这个v零、v一、v二，直接来写一下。
握一个v零，它等于什么？ 是不是等于当前第一个圆的第一个点？ 就是上面这个圆的第一个点，这个圆第一个点，也就相当于这个圆的这个点，可以吧？ 或者这个点，你自己来定哪个点都可以。
例如这个点，这个圆这个点，那是不是就是握一个i乘以一个，这个circle。 Count,？ Circle count.那这个circle count代表什么意思？ 代表的是这个，看一下，我circle count代表的是这个一共有多少个角度？
乘错了吧？ 不是circle count？ 因为是应该是这个三角形的一个数，这玩意儿应该是triangle count？ triangle count，然后再加接？
这代表什么意思？ 这是第i行？ 第i行。 好像就第挨个圆儿，然后第接个三角形？
看这儿，这是第挨行，这个绿的可能是第挨行。 那第接个三角形在哪儿？ 是不是这儿？ 第接个点，我不能说三角形，第接个点？
第接个点，这个点，这个点，可以吧？ 那现在是不是第一个点就出来了？
## 然后第二个点？
v一v一，那第二个点是不是应该和这个第一个点差一行？ 第一个点差一行，那第二个点是不是应该是括号 i 加一这一行的，然后再去乘以这个 triangle count，再加一个阶？ 差了一行。 那然后第三，第三个点呢 v 二，第三个点再来看，第三个点在这儿？
第三个点和第二个点是不是差了一个一列？ 一列就是这个阶？ 就是这个，每多少个第几个三角形？ 就是这里啊，给把它copy一下，Ctrl C一下，放在这儿，然后再加一？
## 然后第四个点，第四个点是不是和第一个点差了一个一？
把它copy过来，它加上一个一，可以吧？ 那最后要把这个索引值push到这个哦索引的一个数组里面去？ 那怎么来push？ 按顺序？
点push，啊push，那应该push像三角形一样push？ 那这样的话，这是。 零，这是一，这是二，这是三？ 那push的话，应该零一二，然后二三一？
零一二二三一，v零，v一，v二，v二，v三，v零？ v二，v三，v零。 这样的话，索引是不是也就push完了？
## 然后最后，是不是就要把这个索引还有这个坐标返回回去？
你看一个position。 还有一个 index，可以吧？
## 然后在绘制的时候，只需要调用一下这个函数是就可以了
来，or 一个，square q u r e 等于，调用这个函数传进去。 这个半径希望多少？ 零点五吧，半径是零点五。
## 然后 circle ？
circle count 这个一共分成多少个圆？ 这块分成多少个？ 一二三四四个？ 那就给它分成四个，可以吧？
## 然后穿够？
穿够就是三角形，三角形给它分成几个？ 每一个面儿我给它分成几个？ 这个你可以自己随便设？ 那例如我给每个面儿给它分成八个，可以吧？
## 然后这里传的坐标是不是应该是 square s q u r e s q u r e square 点儿啊 positions，然后下面这个索引？
square 点。 index，可以吧？
## 然后下面这个，多少绘制多少个点，我是不是应该拿到这个 index 这个点？
那这应该是 square 点 index 点 length？ 这回来看一下，会不会有问题？ 甩来，现在没有绘制出来？ 看一下，多半就是出问题了。
下面分析什么问题？ 它告诉我这个索引的范围有点多？ 超出了这个限制。 那这是什么意思？
代表的是这里要绘制的这个点，不够了。 你这个数量不够了。 那这为什么不够？ 再回过头来看一下，之前在绘制圆儿的时候，绘制圆儿的时候，最后一个圆儿，看，如果最后一个圆儿不去绘制的话，我这块是不是写的是小于？
看这里，在这 square 里面，我这是不是小于？ 也就代表的是它，如果我要这块传的是八，它代表的是从零开始取到七？ 那就是零、一、二、三。 四五六七，那是不是这块儿？
它有一块儿它没有连上？ 有一块儿没有连上。 但是绘制这个绘制这个图形的时候，这个球的时候，是不是也需要把最后的一部分也给它连上？ 那也就是说，把这个锁印，这里这个锁印，它合上的时候，我并没有，就是最后转完一圈之后，这个球转完一圈之后，我并没有给它合上去，但是。
我这个索引，却给它添加上了，能理解吗？ 也就是说，这个索引里面，确实有这块儿把它合上去的，但是这个坐标里面呢就没有。 那怎么办？ ，一种方式，可以在坐标里面给它加上？
加上的话，就直接给它小于等于就可以了。 这块儿我写个小于等于，然后看一下，现在刷新，还是这样？ 那在这块儿也一个小于等于，上面这个三，这个圆也是一样的，圆也是一样的。 刷新，这回看一下。
它是不是出来了？
## 然后你发现，你看，再刷新一下，还有什么问题？
你看这块有一块它没有绘绘制上？ 它有一块没有绘制上，它现在旋转的有点快。 看为什么没有绘制上？ 在写索引的时候，这边是不是 count 这个 count 代表什么意思？
代表我那个三角形的一个数量？ 那这块啊多绘制了一个点？ 每一个圆，每一个三角形，是不是每一个这个圆，我都绘绘制了一个，都多绘制了这么一个点？ 那我这里是不是也需要给它加回去？
那我这里也需要给它加上，这块也需要加上。 ，也就是每个圆儿，刚才说了，刚才这个八个的话，这个八个点，那这一共有几个点？ 一二三四五六七八，八个点到这儿？ 那它俩是不会连上在一起的。
你如果想连上，你就必须得给它画全了，把这个点。 点再给它重新复一遍，可以吧？ 这个点再给它重新复一遍，那这样的话它俩才能连起来，可以吧？ 那这回来看一下，刷新一下这，这回我还出现问题了。
我保存了吗？ OK，我这个点还没有画？ ，点少又少一个。 OK，这回来看一下，刷新，这是不是出来了？
## 然后这转的有点快，我让它转慢一点啊
我看一下我这个 rotate 这个函数，让它转慢一点。 这个我让它加零点零一，可以吧？
## 然后刷新，还是这么快？
能保存了吗？ 保存了吧？ 还是很快？ 这样看一下，我这个角度，这样我给它取一个余，我给它取一个余数，可以吧？
减等于D G加零点零一，然后给它再取一。 一个鱼，除对四曲鱼吧，看一下，刷新一下，还是很快。 我让它先停下来，可以吧？ 我先让它停下来，不让它转了，让观察到它是一个圆儿，看到了吗？
你这么看，感觉它是有棱角的？ 那怎么样能让它成为一个圆润的一个球？ ，就可以把这个啊三角形写多一点，是不是就多了就可以了？ 这个面写多一点就好了。
## 然后找一下这个面，我
写在哪儿了？ 面写在下面？ 给它写多一点，写个十，你看一下，写个十。 刷新，它是不是变球了？
能看出来吧？ 这样它是不是就出现这个球了？
## 然后，你要再写，给它写大一点，给它写成二十的话，发现刷新，它是不是更加圆润了？
这个颜色也比较，这个颜色也还行，有点辣眼睛。 不过可以。 理解出来？ 你看这球身上，它是不是有很多个三角形？
它每一个面都是由三角形构成的。
## 然后两个三角形构成了一个小的一个面？
一个四面体的一个面。 那这样的话，它就出现这样的一个球体。
## 然后我让它转起来吧，让它沿着y轴转起来，可以吧？
沿着y轴转起来。
## 然后这个角度，这个角度我就给它加零点零一，每次都给它加零点零一，看一下啊
刷新。 ，它没转，没让它动。 这回，又这么快，在零点零零一刷新没有用。 这样，打印一下，我去打印一下我这个D G在这里面旋转的时候，打印一下这个角度。
你发现这个角度确实一直都是在这个地方，都是在零阳的位置。 为什么它转这么快？ 可能是这个函数有点问题。 那我。
先不管它，可以吧？ 先不管它，但是发现它确实可以？ ，它确实可以。 那这就是这个球体，球体它的一个绘制方式。
那希望，这个球体，在计算这个点的时候，可能用到了一些立体几何上的啊一些方法。 那希望自己去啊研究，可以吧？ 那可能这个计算这个点的时候，还有这个每个索引点的索引的时候，可能有一点难度。 那，如果你第一遍听不懂的话，不要紧，你再多听几遍。
可以吧？ 自己画一画。 你在纸上画完了这个图形之后，你就可以啊很清晰的去找到这个关系了，可以吧？ 那本堂课主要就是来绘制这个球体。
那这个球体也绘制完了？ 那这个旋转这一块儿，之后进阶课里面再去细说它，好吧？ 那本堂课就先到这儿，下。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

⬅️ 上一篇：[webGL之立方体](12-webGL%E4%B9%8B%E7%AB%8B%E6%96%B9%E4%BD%93.md) ｜ 下一篇：[WebGL之圆柱体](14-WebGL%E4%B9%8B%E5%9C%86%E6%9F%B1%E4%BD%93.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
