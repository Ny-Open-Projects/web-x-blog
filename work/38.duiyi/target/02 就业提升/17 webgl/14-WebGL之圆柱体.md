# WebGL之圆柱体
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 26 分钟 ｜ **篇目**：1430 / 2037

**导语**：WebGL 圆柱体/圆台/圆锥——**先修上节课球体旋转过快的 bug（每次在上次基础上 deg++ 越转越快，匀速就传固定值）**。核心：**createCone 把柱体拆成三角形——水平分层求 y 和半径（相似三角形）、每圈求 x/z（cos/sin）、索引连三角形（每圈多点一个闭合）+ 上下底用半径为 0 的圆补**。

## 本篇路线

- **修 bug：球体旋转过快**——**setRotate 每次在上一次基础上增加（deg++）→ 第一次 1°、第二次 2°、越来越快**；**匀速：每次页面渲染传固定 deg（一度）**
- **createCone(topRadius, bottomRadius, height, horizontalCount, verticalCount)**——**圆柱/圆台/圆锥同一类：上底面+下底面+高度，分割成三角形绘制**；返回 **positions（位置+随机颜色）和 indices**
- **第一层循环（水平分割）**：
  - **每个横截面 y 相同**（平行 x 轴）；**圆心在柱体正中心（距上下底各 1/2 高）**
  - **y = height/2 - i / horizontalCount * height**——**第 i 条等分线：上半减 i/n 份（向下是 y 负半轴所以下面为负）**
  - **radius = topRadius + (bottomRadius - topRadius) * i / horizontalCount**——**相似三角形对应边成比例（初中数学）**
- **第二层循环（每个圆上的点）**：**j <= verticalCount——多加一个点闭合！**（分 8 份要 9 个点，否则画最后一个三角形要判断重置）**angle = Math.PI * 2 / verticalCount**：
  - **x = radius * Math.cos(j * angle)；z = radius * Math.sin(j * angle)**（俯视图 x/z 轴）
  - **positions.push(x, y, z) + color 随机 push**
- **索引**：**i < horizontalCount、j < verticalCount 两层循环**——**四个点：v0 = i*(verticalCount+1)+j、v1 同行 j+1、v2/v3 = (i+1) 行**（**展开成表格找第 i 行第 j 列——每行数是 verticalCount+1**）；**indices.push 六个（两个三角形逆时针）：v0 v1 v2、v2 v3 v0**
- **坑一：报数据少了（索引比点多）**——**水平循环也要 <=（把下底画出来）**
- **坑二：没有上下两个底**——侧面连上了、上下底没画；**解决：上下各多绘制一个半径为 0 的圆（所有点都在圆心）**——**i=-1 时 radius=0、y=height/2；i=horizontalCount+1 时 y=-height/2**；**索引循环 horizontalCount+2**
- **圆柱 = topRadius === bottomRadius；圆锥 = topRadius 为 0；height 调大更好看**
- **本质：把立体拆成基础图元（三角形）**——**点坐标靠高中数学空间能力；自己拿硬纸壳做模型摆一摆就理解了**；球体/圆柱/圆锥/立方体基础图形全部完成

## 正文

### 一、修 bug：旋转过快

上节课球体转得越来越快——**因为 setRotate 每次在上一次的基础上增加（deg++）**：第一次转 1°、第二次转 2°、第三次 3°……**每次角度越来越大当然越来越快**。**想要匀速：每次页面渲染传固定值（一度）就行。**

### 二、createCone：参数与分层

**圆柱、圆台、圆锥是同一类**——共同点：**上底面 + 下底面 + 高度**，绘制时**分割成很多三角形**。**主要就是算点**。

```js
function createCone(topRadius, bottomRadius, height,
                    horizontalCount, verticalCount) {
  const positions = [], indices = [], colors = []
  // 第一层：水平分割（每条横截面）
  for (let i = 0; i <= horizontalCount; i++) { ... }
}
```

**第一层循环求两个值**：

- **y 坐标**：**圆心在正中心、距上下底面各 1/2 高**——映射到平面是等腰梯形，**y = height/2 - (i / horizontalCount) * height**（**第 i 条等分线在上半减 i/n 份；向下是 y 负半轴，所以下面算出来是负**）
- **半径**：**radius = topRadius + (bottomRadius - topRadius) * i / horizontalCount**——**相似三角形对应边成比例**：第 i 条线的直角边比整个大直角边 = i/n，**x = i * (br - tr) / n**

### 三、每个圆上的点与索引

**第二层循环 j <= verticalCount**——**注意是 <=：分成 8 份要 9 个点**（首尾闭合，否则画最后一个三角形要判断重置）。**angle = Math.PI * 2 / verticalCount（相邻两条线的夹角）**：

```js
const angle = Math.PI * 2 / verticalCount
for (let j = 0; j <= verticalCount; j++) {
  const x = radius * Math.cos(j * angle)   // 俯视图：水平是 x
  const z = radius * Math.sin(j * angle)   // 竖直是 z
  positions.push(x, y, z)
  colors.push(...随机色)
}
```

**索引**：两层循环（**i < horizontalCount、j < verticalCount**）——**把环面展开成表格找「第 i 行第 j 列」的点**（**每行有 verticalCount+1 个点**）：

```js
const v0 = i * (verticalCount + 1) + j
const v1 = i * (verticalCount + 1) + j + 1
const v2 = (i + 1) * (verticalCount + 1) + j + 1
const v3 = (i + 1) * (verticalCount + 1) + j
indices.push(v0, v1, v2, v2, v3, v0)   // 逆时针两个三角形
```

**return { positions, indices }**——创建：**createCone(0.2, 0.5, 0.5, 10, 10)**。

### 四、两个坑

- **坑一：报「数据量少了」（索引比点多）**——**水平循环写成了 < ，改成 <=：把下底那一条也画出来**（水平分 3 份是 0、1、2、3 四条线）
- **坑二：没有上下两个底**——侧面连上了，上下底面没画。**不可能往里铺实**——**取巧：上下各多绘制一个半径为 0 的圆（这个面上所有点都重合在圆心）**：

```js
if (i === -1) { radius = 0; y = height / 2 }                    // 上底圆心
else if (i === horizontalCount + 1) { radius = 0; y = -height / 2 }  // 下底圆心
```

**多出前后两个面，一一相连就出形状了；索引循环也要 +2（horizontalCount+2）**——**圆柱出来了**。

### 五、圆柱、圆锥与收尾

- **圆柱**：**让上底面和下底面宽度相等（topRadius === bottomRadius）**；**height 调成 1 更好看**
- **圆锥**：**上底面半径为 0**
- **本质总结**：**把立体拆分成基础图元（三角形，两个三角形拼四边形）——点坐标计算有点绕但就是高中数学空间能力**；**自己拿硬纸壳做个模型摆一摆，每个点坐标怎么求的就理解了**。**球体、圆柱体、圆锥体、立方体都出来了——WebGL 基础立体图形绘制完成**。

## 本篇要点

- **旋转 bug**：**每次在上次基础上加角度越来越快——匀速传固定值**
- **createCone**：**水平分层求 y（height/2 - i/n*height）和半径（相似三角形 i/n 比例）；每圈 cos/sin 求 x/z**
- **j <= verticalCount 多加一个点闭合**；**索引按表格 v0~v3 六个值两个三角形**
- **两个坑**：**水平循环 <= 画下底；上下底用半径为 0 的圆（i=-1 / n+1）补**
- **圆柱=上下半径相等；圆锥=上半径 0；拆基础图元 + 硬纸壳模型理解坐标**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来实现一个圆柱体和圆台。
## 然后在实现圆柱体和圆台之前，来对上一堂课，做一个补充
上一堂课是不是实现了一个球体？ 但是上一堂课实现球体的时候，最后它是旋转特别快？
## 然后没有解决这个特别快的问题
## 然后上一堂课主要内容就是会球体，所以我没有细讲啊
那先来说一下它为什么这个。 之前，上一堂课我会啊显示的那么快，这是因为在写啊旋转的时候，看一下这里旋转的时候，是不是用到了这个 set rotated 这个方法？
## 然后当时是给这个 d g 逐渐的增加了？
每次都增加了，你发现了吗？ 那每次增加的话，它就都会很快，这是为什么？ 就是因为这个旋转，它每次的旋转是在上一次的点的基础上进行一个旋转的。 能理解吗？
也就是说，当我这一次旋转是在上一次旋转的一个基础上，那这一次旋转我可能是旋转一度？ 那下一次我要再给这个deg加加的话，就是下一次旋转两度吧。 那也就是第一次我旋转了一度，然后第二次我又开始旋转两度，第三次旋转三度，是不是每次角度越来越大，越来越大？ 你看上去的一个效果就越来越快，越来越快？
那所以，如果思考要一个匀速的话，只需要传递一个固定的值就可以了。 能理解吧？ 就是每每次页面渲染的时候，我让它旋转多少度？ 那这一块儿直接传入这个deg，就是一度就可以了，就相当于每次页面渲染的时候让它旋转一度。
这下面分析，它是不是就匀速的进行一个旋转了？ 可以吧？ 这就是上一堂课的一个问题。
## 然后好，这堂课就拿上一堂课这个代码接着往下来写，可以吧？
上一堂课是不是写完了球体？ 这一堂课来写一个柱体。 那首先 新创建一个函数，来创建一个写柱体的一个函数，叫CO N E吧。 那这个柱体或者台体、圆台、圆台、圆柱，还有这个圆锥，其实它们都是啊一样的，它们都是一类的，不能说一样的，它们是一类的。
那这一类怎么来绘制？ 可以把它们看一下，它们共共同的特点是什么样子的？ ，这一类是不是也就是相当于每一个图形身上，每个立方体身上，它都有一个上底面和下底面，还有一个高度？ 它是由这些组成的，然后。
在绘制的时候，还需要知道什么？ 是不是还需要把整个的这一个圆台，或者圆柱啊这种立方体，把它分割？ 分割成很多个四四面形？ 或者是三角形，分割成很多的三角形，绘制这个三角形就可以了？
那主要是不是就是这些点？ 主要计算这些点。 那先把初始化的一些工作先做好，然后要传递一些参数？ 就是每 每个图，每个立方体它的一个特点？
那首先是不是上底面和下底面？ Top radius，还有个 bottom，t t o m radius？
## 然后上底面、下底面还有高吧？
这个 bottom 小写，OK，还有个高？ 那除了高之外，之前在做球的球体的时候，是不是给它分割了？ 把的球体进行一个分割，然后来绘制这个每分割出来的这个点的一个。 位置信息？
一个颜色，位置信息？ 那也是一样，把这个圆台、圆柱也进行分割，那也是一样的，水平分成几部分，几段儿，然后竖直再分成几段儿。 那这样的话，它是不是就有交点？ 这些交点就是来绘制的一些点。
## 然后通过这些交点啊来绘制三角形？
绘制三角形，这样的话，每个面就可以绘制出来了？ 那接着往下来写吧。 那水平分割，接着来分割。 ，水平分割，给它叫 horizontal， h o r a。
i z a n？ z z e n吧？ ，z a n？ zento t i a l？
zento horizontal，然后 horizontal count吧，分割的一个数目，可以吧？ 分割成多多少段？
## 然后水呃，竖直方向的？
vertical，vertical v e r t i c l？ vertical count。 c o u问题，可以吧？
## 然后把最后要的东西都写出来
要的一些位置的一个数组，一个数据？ 还有一个索引的一个数据。 那除了这两个之外，还需要什么？ ，是不是还需要这个？
接下来，最后是不是就需要这两个数据？
## 接下来就要往这两个数据里面去push数据了吧？
添加一些数据。 那首先是不是应该循环了？ 循环得出什么？ 第一次分割？
第一次分割是水平分割。 那水平分割我分割成多少段？ 那水平分割的时候，需要知道什么？ 水平分割每一个横截面，对每一个横截面，它身上的这个这些点，每个横截面身上的所有的点，它的纵坐标就是y轴坐标，是不是都是一样的？
y轴坐标都是一样的？ 你看它的水，它是平行于的x轴，所以它的y轴是，y轴的坐标都是一样的，所以可以知道y轴坐标？ 而且每次分割完了之后，还要需要知道它的一个。 半径大小吧？
知道半径大小为了什么？ 是不是为了计算它身上每一个点的每个分割之后的那个点的一个 x 值和 z 值？ x 坐标和 z 坐标。 那这样的话，把它们一组合在一起，x y z 坐标是不是就出来了先来便利第一个，就是水平的，水平的分割，数目可以吧？
OK。
## 然后在这里，知道什么？
## 首先知道的是这个哦 y 坐标？
那这个坐标怎么来求？ 是不是要确定这个圆心点的一个位置？ 那默认，设置这个圆心点就在这个柱体的正中心，可以吧？ 正中心。
那中心点距离上下两个点底面的一个距离是多少？ 是不是两距离上下两个底面的距离是相等的？ 那也就把的高平分了？ 那高一平分，上下是不是各占二分之一？
各占二分之一，所以，这一个距离是二分之一，这个距离二分之一。 那就可以来画，来看一下，来绘制一下。 我把它映射到这个平面上去，可以吧？ 把一个柱体映射到平面上去，它就是一个平这个等腰梯形？
等腰梯形，然后上面这一部分，上面的一半是半径？ 是上底面的一个半径，下面的一半是下底面半径？ 那这一部分，这一部分是不是二分之一高？
## 然后这一部分也是二分之一高
那每一个面的y轴怎么来算？ 我是不是也就用这一个面，这个面所占的一个份数？ 可以看一下，我可以写一下，这个面所占的一个份数。 例如这是第n等分点？
那这是第n等分点，那可以这样。 ，在这里写一下。 那这一点，例如这是第一个第一条线？ n分之一那条线，那这上面这段距离是不是就是n分之一height一比上n height乘以一个height？
## 然后这一段长度是二分之一height，那最后这段距离我是不是就用二分之一的高度，就是二分之一一比二，二分之一的高度减去n分之一的高度？
那是不是可以给它括起来这样来算？ 是不是就可以这样来算？
## 然后这样的话，就可以算出它的一个这个它的一个纵坐标？
那下面这个行？ 下面这行是不是就n分之二？ 上到上面的距离是n分之二，然后再用二分之一去减去n分之二，它是不是就是负的？ 负的一个值？
因为向下它是y轴的负半轴？ 原点的下边方向它是啊y轴的负半轴，所以它是负的。 所以，这里是不是就可以用一个i，这是第i个？ 第i条线。
可以吧？ 第 i 条线比上一个 n，代表的是它是第几个等分点？ 第几个等分点？ 第几条等分线？
第几条等分线？
## 然后它是有有 n 等分的话，这块儿就除一个 n，能理解吧？
那最后它算出来的这个 y 值是不是就是它？ y 值也就是它？ 那来写一下，y 也就等于（括号二分之一）？ 一比二减去二分之一减去 i 比上一个 horizontal。
Count,？ 再乘以一个 height？ 这样写，我不知道能不能看懂？ 这样写，如果你看不懂的话，我可以换一种方式。
我还可以怎么来写？ 我可以这么来写，就是 height 比上二减去，这块儿我一个 y，y 等于，还是 height 比上二比减去 i 除以 horizontal count 乘以一个 height，这样写？ ，这样写是不是就比较清晰了？ 这样写的意思也就是这是二分之一h的？
这段距离二分之一h的，然后我减去这段距离？ 这段距离就是它是第几个等分点？ 能理解吧？ 这就是y坐标，y坐标我写完了，接下来应该写什么了？
半径？ 还可以知道半径，我一个radius，半径怎么来求？ 下面分析，来半径是不是也就是这段的一个距离？ 这段距离，这段距离怎么来求？
是不是可以用这段三角形里面的这个直角边再加上这个上。 底面的一个半径？ 那来写一下，也就是上底面半径 top radius，再加上啊我这个三角形的这一部分三角形的这个距离。 那三角形这个直角边的这个长度怎么来算？
这些点这些线是不是都是等分线？ 都是等分线，n等分线。 那这样的话，它的这个三角形和整个大三角形，它是不是就是相似的？ 它就是相似的，所以，就可以出现一个相似三角形？
相似三角形，一对相似三角形，这一对三相似三角形，它们的对应边是成比例的？ 这是在数学上，求证过的？ 这是在大在初中高中的数学就学过等啊相似三角形它的对应边成比例？ 那这样的话，这个x我是不是就可以通过x比上？
这个 bottom radius 就 br 吧，我就用 br 表示了，减去， top radius？ tr，可以吧？ 把它括上括号？ 哪块是 br 减去 tr？
是不是就下面这一段距离？ 这一部分，看这一半，是下半圆儿，下半圆的半径，上面这一块是上半圆半径。 那我一做垂线之后，它这块是不是就是等于上面的？ 这块是一个矩形。
上上下两个底是相等的，那这块就是 top radius 。 那这一部分是不是就是 bottom radius 减去 top radius？ 那它比它是不是也等于对应边成比例，就是这个条直角边比上整个大的直角边？ 那这是不一比上 n？
等于一比 n？ 一比 n，可以吧？ 一比 n。 那这样我一一计算，我这个 x 是不是就出来了？
## 然后下面这个点，下面这段距离？
是不是也是一样的？ 只不过它比它最后等于什么？ 是不是等于二比n？ 那也就是第i个，如果第i条线的话，它就是第i比n？
那这么一算，x等于什么？ x是不是就出来了？ x等于什么？ 交叉相乘，然后再除，是不是出来了？
也就是的i乘以括号b r b r减去一个t r？
## 然后再除以一个n？
是这样的吧？ 你看，它乘以它除以它？ 这个 x 就出来了吧？ 那 x 坐标是不是就可以知道了？
这个 n 对应这个代码里面是不是就是这个 horizontal count？ 它是第几，分成多少份儿？ 那好，那接着往下来写。 radius 加上，刚才我把这个 copy 过来，然后稍微做一下修改，是不是就出来了？
拿过来，然后这个 I 不用改？ BR 就 bottom, b o t t o m, bottom radius 减去 top radius？
## 然后除以一个这个 N 是什么？
Horizontal count？ OK，那现在这个第一层循环我已经写完了？ 第一层循环已经写完了，接下来是不是就应该写第二层循环了？ 就是每个圆身上的被分割成多少个点了？
来 for 循环一下， while 一个， while 一个， j 等于零， j 小于。 Vertical count接加加，然后看这块。 之前在做球体的时候，我是不是也说过，在你绘制圆的时候，绘制圆的时候也说过，你如果分成n等分点的话，或者是n分这块我写vertical count？ 我分成vertical count个点，那也就是这样。
例如八个点？ 例如八个点，那需要最后写出来几个点？ 八个点的话，你看这是零一二三四五六七。 这是七个点？
那最终，如果你要写八个，分成八份儿的话，一二三四五六七八，八份儿的话，你最后是不是应该多一个点？ 能理解这儿吗？ 现在这是分成几份儿？ 再来看一下，再重新说一下这块 vertical count 这些份儿？
那例如这个圆，这个圆分成几份儿？ 一二三，这是八份儿？ 那我这块也是八。 那再来，那第一圈儿。
第一圈来写这个点坐标，绘制这个圆的时候，是不是要绘制三角形？ 那第一个三角形是从它从这儿到这儿再到这儿？ 那这是这一个三角形，然后第二个三角形这样的，到最后一个三角形是不是到这儿了？ 到这儿是不是回来了？
我想让它回来的话，我这块不可能，这块儿，我是不是就需要再出来一个点来保存这个位置？ 那如果你要不出来这个点保存这个位置的时候，你必须要做判断？ 你要判断一下它是不是最后一个点，是不是这个n。 最倒数第二个点，如果是倒数第二个点的话，你这些都需要重置？
这个点你需要重置的。 所以为了不让它重置，如果你不想让它重置的话，就需要再给它多加一个点？ 那也就是一二三四五六七八九，就需要再整九个？ 保存九个点就可以。
OK，那这里，那我就给它写小于等于呗，以便一会儿在写这个索引值的时候，用索引值绘制三角形的时候。 好绘制可以吧？
## 然后再接下来，现在呃，现在循环这些点有什么用？
是不是接下来要计算每一个点的一个坐标？ 一个x值和一个z值，水平是x，数值是z？ 我这是一个俯视图，俯视图。 那好，来我握一个x，x应该等于什么？
x再来看一下，这个r是不是已经知道了？
## 然后哎，水平的是x坐标？
## 然后这个角度应该也可以算出来，这个角度怎么算？
是不是也就是用的这个二派除以这个分的份数？ 在下面前面写一个 angle angle 等于 pi minus 点 pi 乘以一个二比上一个，比上一个 vertical count？ 代表的是每一个角度？ 每两条相邻的线之间的一个角度。
那要绘制这个，要绘制每一个点坐标的时候，是不是要知道一个大的角度？ 从这个点开始，从这个点开始，这条线开始，距离水平的这条线就是x轴的正半轴的这个角度？ 所以，这块儿要计算角度的时候，需要给它写上这个呃i乘以？ 第几个？
max点这个应该是cos吧？ 应该用max点cos。 接乘以这个 a n g l e？
## 然后这块是不是需要用这个半径去乘一下子？
也就是这里，半径乘以这个角的cos值，就是它的一个x坐标这段长度。 那y值？ ，这个z值，不能说y值，因为这是俯视图，这是x轴，这是z轴？ 向上是z轴。
OK，那这块如果z轴的话，就是sin了？ radius乘以一个minus点三，前面写错了，t是minus点三。 括号接乘以 a n g l e？ 是这样的吧？
## 然后最后要push到这个positions里面？
把数据push进去，x的号，y的号，z。
## 然后不要忘了，这个里头是不是还用到了color？
把color也给它传进去。 那颜色我就让它自动生成吧，random，可以吧？ 行吧，那好，现在是不是把这个坐标已经传完了？
## 接下来，现在这个 position 已经有了位置顶点的一个位置信息，已经有了，还有颜色信息也已经有了
## 接下来是不是应该用的索引值？
保存的索引，还是一样的循环遍历，从第零个，从第零个圈开始？ 零刀开始 horizontal 水平方向上的 i 加加，然后。 再便利，皆等于零，竖直方向的？ 皆小于 vertical line， vertical count？
vertical v e r v e r count，皆加加。
## 然后接下来是不是来写这个每个点的一个，给每个点起一个名？
哪个索引起个零名？ 那第一个索引是不是就是零一？ 二三四就这样来顺序，按顺序来数？
## 最后一个应该是 vertical count？
这个值 vertical count 减一，这一行。 那下一行是不是就是 vertical count，然后开始，然后再接着往下来？ 那就是每一行开始数。 那第一行的话，第一行来数，也就从这儿开始。
第一行这就是，第 i 乘以 vertical count 这个元素，然后这面就是不是就加上一个接就可以了？ 这块是加接，这加接加一？ 也就相当于我把这个把这个图形给它展开展成一个表格的一个形式？ 第几行第几列？
现在需要找的是第几行第几列的那个点，能理解吧？ 那是第i行第j列的点，这是第i行第j加一列的点？ 那下一行？ 这是第i加一行第i呃第j加一个点？
这个就是第i加一行第j个点？ 那按逆时针的一个方向来画的话，就是这个这个？ 那来写一下 v0 v0，它应该等于什么？ 是不是第 i 行乘以一个 vertical 每一行的一个数？
这个 count 这个不要忘了加一，因为这块绘制的时候，看这块绘制的时候是不是多了一个？ 多了一个点，每个圆都多了一个点。 ，我这会儿写错位置了，多每个圆都多了一个点。
## 然后再加上一个阶？
或一个v一，它等于什么？ i乘以括号vertical count加上一个一，再加上阶加一？ 水平的。
## 然后下一个？
v二，它是不是应该是i加一行？ 第i加一行，往下找？ 第i加一行乘以一个vertical count加上一个一，再加上一个阶。 加一？
## 然后 or 一个 v 三，也是一样的吧？
v 三 i 加一行乘一， or 这 count 它？ OK 吧？ 这回是加阶？ 就是这块。
看这里，这是第 i 行的 i 加一行？
## 然后是第阶列的阶加一列
可以吧？ 那是不是就可以找到这四个点？ 这四个点就可以绘制这个图形了？ 绘制两个三角形。
逆时针绘制的话，这块儿是不是应该是哦 index indices 点 push 一下？ push 六个点？ 第一个 v 零，逆时针啊 v 一 v 二？
## 然后 v 二 v 三 v 零？
## 然后最后把这两个点这两个数据返回回去，return 一个 positions，好 index，可以吧？
## 然后先创建一个看一下呗
好不好使？ 你看现在是写完了，好不好用？ 会不会有问题？ 一般来说，我写第一遍它都是会有写只写一遍，你肯定会有一点问题，因为这个逻辑是自己现在啊在思想里是捋出来了？
但是真实的，再还需要再看一下。 Create con，往里传参，上底面来个零点二，可以吧？ 下底面零点五，高度零点五，可以吧？
## 然后它的一个
切成多少份儿？ 来个十份儿吧，都十份儿，可以吧？
## 然后这里传参的传的参数数据需要都改一下，COE可以吧？
## 然后现在来看一下，刷新，报了个错，他说超出了？
超出了，为什么超出了？ 那就是这个数据哪里写的有问题了？ 哪里少了？ 下面分析，哪里少了？
来，这块是小于等于？ 那上面这个呢上面这个没有小于等于？ 现在是这里，感觉好像自己感觉好像没有什么问题？ 但是他说我数据少了，数据少了，那也就是我看我下看一下我这个点，看一下我这个点，我最后一个点，看这儿，这块我是不是应该是找一下？
这个点的一个数据？ ，我在这里，这是我的，分成多少个平面？ 分成多少个平面？
## 然后这块儿是我希望让它每一个圆儿都给它，每个圆儿都给它合并上？
合并上，然后那个点。
## 然后他说我这个数据量少了？
数据量少了，可以再看一下，他是不是说的我数据量少了？ 他说我的数据量少了，说这个数据量。 我的索引值比的数据量多？ 那也就是我少数据了。
那我这块儿写个小于等于，你看一下，小于等于它会不会出来？ 刷新，小于等于它出来了？ 但是它有点问题，发现了吗？ 什么问题？
它没有上下两个底，看到了吧？ 为什么没有上下两个底？ 回过头来再看一下，我这是把这个圆柱分割成多少份儿？ 多少份儿？
水平分割成多少份儿？ 例如我这水平分割三份儿，它从零开始的话，这是零一二？ 那。 这是第三份儿？
这是第三个，那这也就是这块儿刚才为什么要加上这个小于等于？ 零一二三，这样的话它才能把下底也给它绘制出来？ 那这也就是刚才为什么报错，因为刚才绘制的时候，在写索引的时候，下底明明给它写了，但是在写点的时候，并没有写绘制这个下底的这个点？ 所以这里也需要给它写个小于等于。
## 然后再来说一下
它为什么没有两上下两个底？ 再来看，刚才绘制的是不是这个圆儿？
## 然后这个圆儿身上的点，这个圆儿身上的点，这个圆儿身上的点
那这样的话，这个圆儿身上的点与下面这个圆儿身上的点进行一个相连？ 那上面这个圆儿身上的点是不是没有连？ 也就是这个圆儿我并没有绘制？ 并没有画。
那接下来是不是就应该画我上面这个圆儿了？ 那怎么来画？ ，有可能会想到，会想到我就是上下两个圆儿没有画，就往里铺实？ 绘制两个圆儿？
怎么绘制圆儿？ 上一堂课是不是之前有一堂？ 绘制圆儿的那那堂课是不是也讲了怎么来绘制？ 你只需要把这些点与圆心点进行一个相连，是不是就行了？
绘制这个三角形就可以了？
## 然后你就会想，我怎么来绘制？
我就要把这个圆心点上下两个圆心点都要push到数据里面去，然后去取？ 那会很麻烦，会很麻烦。 那再告诉一种方式，什么方式？ 可以，可以上下两个底再给它多绘制一个圆儿，可以吧？
多会这一个面，这个面在哪儿？ 就是圆心这个点，可以吧？ 只不过这个面它的半径为零，所有的点，那也就是说这个面上所有的点它都在这个点上？ 都在这个点上。
那这个点坐标可以确定？ 这个点坐标可以确定，下面这个点坐标也可以确定？ 那这样的话是不是就可以了？ 那这样的话是不是又多了两个面？
多了两个面，就是不是这个面为第零个？ 第，最开始那个面，然后下面这个面，它俩两个面之间还会进行一个相连？ 那这样的话就可以了？ 那这样它俩一一相连，是不是就出现这种形状了？
这种形状。 那接下来来写一下，也就是上下两个面，我再给它多出来一个面，这个面只让它的半径为零，也就是一个点，好。 两个点，可以吧？ 多出两个点，只不过这两个点它的数据会存一个面上的一个数据，可以吧？
可能有点绕，但是，可以捋一下，可以吧？ OK，然后再怎么来写？ 是不是多出了两个平面？ 多出了两段儿，两个平面。
那这块儿就可以来个负一，然后在上下前后多加了一个面？ 就是前面加了一个面，后面加了一个面。 只不过如果前面这个i等于负一的时候。 就是上面这个面。
那这个面的时候，我让这个 radius 它等于零？ 那这个 y 值？ y 值是不是也是固定的？ 也就是这个 height 比上一个二？
在上底的上底面这个面这个面上的这个点就是圆心点，是不是就二分之一 height？ 下面就是负的二分之一 height ，能理解吧？ 那 else if 如果 i 等于 horizontal count 加一？ 是不是？
y 值相反，r 啊半径还是一样的？ 这样是不是就可以了？ OK，这回来看一下好不好使？ 刷新，你发现有一面？
上面已经有了，那下面？ 还是没有？ 为什么下面还没有？ 绘制的时候，是不是这块绘制的就是这个 horizontal 这么多？
这么多面？ 那我上上面这块是不是多加了两面？ 多加两面，我这块是不是也得多加两面？ 加二是不是就可以？
这回来刷新一下，看一下，它是不是就有了？ 出现了吗？ 是不是就实现了？
## 然后看一下怎么来实现这个圆柱？
我只需要让上底面和下底面它的一个宽度相等，是不是就可以了？ 这回下面分析，是不是出来了？
## 然后这个高度可能有点难看，这高度我给它变大一点，变成一，可以吧？
刷新一下，是不是也行？ 可以看出来吧？ 那圆锥体？ 圆锥体就是上底面为零，半径为零。
这回看一下，刷新，出现圆锥了吗？ 还挺好看？ 那这就是绘制这个圆锥、圆柱还有这个圆台。 我不知道啊有没有跟上，有没有理解？
其实这个点这一块可能会有一点绕。 那回去画一画图，想多想一想，其实就出来了。 其实说白了就是把这一个体，然后圆柱体、圆锥体，把它拆分成很多个四面形。 这样的话，四面形是不是我可以来绘制？
四边形我可以绘制，不是四面是四边形，我可以来绘制？ 四边形，我可以通过两个三角形进行绘制？ 所以，只要把它拆分成一一些基本的基础的图元，是不是就可以了？ 三角形是不是就是基础的图元？
## 然后，基础图元怎么来绘制？
是不是知道需要知道这个点的一个坐标？ 那这个点的坐标就需要去算。 那这个点坐标可能算起来比较麻烦，但是也不难，只只要你这个高中数学或者高中数学能过关。 ，要求你高中数学过关，你这个就完完全全能理解，可以吧？
就是一个空间能力，空间计算能力。 所以，这个空间计算能力，希望自己摆了玩一玩，可以吧？ 你可以自己做一个这样的一个立方体，拿纸啊或者是硬纸壳来实现一个？ 来绘制一个，其实然后摆了，其实就能理解，这每个点坐标到底是怎么求了，可以吧？
那好，本堂课主要就是来实现一个圆柱、圆台，还有这个圆锥体？ 都是圆柱体、圆锥体，还有圆台。 那到现在为止，是不是把这些略微复杂、略微复杂一点的图形，也用的基础图元绘制出来了？ 像这个球体，看一下球体，之前的球体，在这儿，球体？
## 然后圆柱体、圆锥体
我是不是已经都出来了？ 现在已经都写完了吧？ 还有立方体，可以看到吧？ 立方体是不是都不是很难？
那希望回去自己再去想一想，可以吧？ 那到目前为止，已经把这个立方体的一些基础的图形，基础的图形都已经讲完了。 那通过这些图形，希望可以，熟悉对这个Web GL来实现一个三D的一个效果图、立方体的一个图形，有一个了解，可以吧？
## 然后也知道它的一个绘制的一个哦流程啊流程
那好，本堂课就先到这儿，下一堂课再。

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

⬅️ 上一篇：[WebGL之球体](13-WebGL%E4%B9%8B%E7%90%83%E4%BD%93.md) ｜ 下一篇：[WebGL初识](2-WebGL%E5%88%9D%E8%AF%86.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
