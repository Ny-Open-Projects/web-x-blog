# 2-webgl之图像旋转
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 30 分钟 ｜ **篇目**：1444 / 2037


平移用向量的加法就能实现（每个点变化量相同）；旋转不同——每个分量的变化遵循三角函数公式，这正好引出矩阵。本篇：绕 z 轴旋转的公式推导、着色器实现，以及矩阵写法。

## 三角函数前置

和差公式必须记住：

```
sin(a + b) = sin a · cos b + cos a · sin b
cos(a + b) = cos a · cos b − sin a · sin b
```

记忆口诀：sin 加和符号不变；cos 加和符号相反。推导过程有兴趣自己回去导。

## 绕 z 轴旋转的推导

点 P 绕 z 轴旋转 β 角后得到新点 (x', y', z')。z 轴是旋转轴，所以 **z' = z**。对 x' 做垂线推导：

```
x' = r · cos(α + β) = r · cosα · cosβ − r · sinα · sinβ
```

其中 r·cosα 就是原 x（邻边），r·sinα 就是原 y，代入得：

```
x' = x·cosβ − y·sinβ
y' = x·sinβ + y·cosβ
z' = z
```

## 着色器实现（分开传值）

把平移代码复制一份改名为旋转，顶点着色器声明两个 uniform 变量（u_ 前缀表示顶点着色器变量）：

```glsl
uniform float u_cosB;
uniform float u_sinB;
void main() {
  gl_Position.x = a_Position.x * u_cosB - a_Position.y * u_sinB;
  gl_Position.y = a_Position.x * u_sinB + a_Position.y * u_cosB;
  gl_Position.z = a_Position.z;
  gl_Position.w = 1.0;
}
```

**两个坑都在这里踩过**：

- **四个分量必须全写**。漏了第四个分量，gl_Position 被当成了矢量而不是点，画面出不来
- 第四分量写 **1.0 不能写 1**——报错"不能从常量整型转化成浮点型"，着色器是强类型

JS 侧按角度算值并传递：

```js
const deg = 30
const cosB = Math.cos(Math.PI / 180 * deg)
const sinB = Math.sin(Math.PI / 180 * deg)
const uCosB = gl.getUniformLocation(program, 'u_cosB')
const uSinB = gl.getUniformLocation(program, 'u_sinB')
gl.uniform1f(uCosB, cosB)
gl.uniform1f(uSinB, sinB)
```

注意 Math.cos 收的是**弧度**：角度 × π ÷ 180。deg 传 45 就能看到竖过来的效果。

## 矩阵写法

旋转的公式对每个点都适用，这种"每个分量按固定公式组合"的变换正适合用矩阵表达。3×3 矩阵乘 3 行 1 列的列向量，乘积每行是加和形式，与公式一一对应：

```
| cosβ  −sinβ  0 |     | x |
| sinβ   cosβ  0 |  ×  | y |
|  0      0    1 |     | z |
```

中间这个矩阵就叫**变换矩阵**（这里即旋转矩阵）。着色器写法：

```glsl
uniform mat3 u_RotateMatrix;
void main() {
  gl_Position = vec4(u_RotateMatrix * a_Position, 1.0);
}
```

- 声明用 mat3（3×3）/mat4（4×4）；每个顶点都共用这份矩阵，所以用 uniform
- JS 传递用 gl.uniformMatrix3fv(存储位置, false, 数组)

**重点：矩阵按列主序存储**。JS 里没有矩阵，用 Float32Array 传，元素顺序是竖着一列一列排的——等价于你书写的矩阵的**转置**。第一列存 cosβ、sinβ、0，第二列存 −sinβ、cosβ、0，第三列存 0、0、1。

**维度匹配的坑**：a_Position 若是 vec4（四分量），与 mat3 相乘违反"左矩阵列数 = 右矩阵行数"。两种解法：

1. **a_Position 改三分量**，输出时强制转换补齐第四分量：`gl_Position = vec4(u_RotateMatrix * a_Position, 1.0)`——补 1 表示"点"，补 0 就成了矢量（有大小有方向），没法绘制
2. **全部升到四维**：a_Position 保持 vec4，矩阵改 mat4，多出的一圈补 0、最后一格是 1（相当于补一圈），传递改 uniformMatrix4fv，省掉强制转换

## 平移也能用矩阵

用同样的方法可以推出平移矩阵（4×4）：

```
| 1 0 0 tx |
| 0 1 0 ty |
| 0 0 1 tz |
| 0 0 0  1 |
```

（按列主序存进 Float32Array：1,0,0,0, 0,1,0,0, 0,0,1,0, tx,ty,tz,1。）设 tx=0.5、ty=−0.5、tz=0，图形就跑到了右下方。至此平移、旋转都有了矩阵实现。

绕 x 轴、y 轴旋转只是 cos/sin 的位置不同，自己回去推。另外会发现大量重复代码（初始化、着色器创建等）——都该封装成工具库。下一堂课：伸缩变换。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

接着来讲一下旋转。 那旋转也是一样的。 刚才平移的话，是不是通过这种向量可以进行一个平移？ 向量的一个加法可以实现这种平移。
那这个旋转可以再来看一下。 那旋转的话，是不是也是一样的？ 每一个顶点进行一个旋转？ 每一个顶点都会进行相应的一个变化。
那顶点变化的话，旋转可以看一下这个。
## 然后这里有几个三角函数，这个三角函数必须要记住
可以吧？ 这个是必须要记住的！ 必须要记住的。 这应该是在初中高中的时候学的吧？
医生，数学就让你背？ ，你什么cos cos？ ，我记得高中的时候，告诉怎么背这个cos和sin的和？ ，sin就是死口死死口口so，然后这个cos就是口口so so的，然后就记住了？
## 然后再记住一点就是这个sin加和的话，它的符号不变； cos加和的话，它的符号相反
就这样，可以吧？ 那好，这就是三角函数。 这三角函数我就提一下，可以吧？ 回去自己记一下，那它到底是怎么导的？
你要有兴趣的话，你可以自己回去导一下，好吧？ OK，然后再过来，再回过头来来说这个旋转。 那旋转的话，是不是也是每一个顶点的旋转？ 那每一个顶点怎么旋转？
它是不是应该有个旋转的一个角度？ 它应该有个旋转的角度。 那如果是绕着z轴旋转的话。 就看一下这个图？
看一下这个图，这个图是不是就是沿着啊这个P点，沿着Z轴进行一个旋转？ 旋转之后，它出现了这个X撇、Y撇、Z撇？ 那这个X撇、Y撇、Z撇怎么来算？ ，怎么来算？
可以来计算一下？ 来，推导一下，可以发现这个XYZ，你可以推导出什么关系？ XYZ这个顶点应该是自己设置的？
## 然后，下面分析，这个
也就是接下来要计算的是x撇、y撇、z撇？ 那x撇等于什么？ 可以做一下垂线？ 从这个位置往下做垂线，往下做垂线。
那这样的话，我这个x撇、x撇是不是也就这一段长度？ 这一段长度，那这段长度是不是应该等于的这个半径？ 这个点到原点的一个距离，那是不是可以管它叫半径？ 是这个r，可以吧？
那它是不是就等于这个r乘以cosine的阿尔法加贝塔这个角？ 可以写一下，的x撇，x撇应该等于，r乘以一个cos阿尔法加贝塔。 我直接写a b了，阿尔法加贝塔，可以吧？ 那y撇？
对应的吧，y撇它等于什么？ y撇是不是等于r乘以一个sin阿尔法加贝塔？ 那再接着，通过三角函数推导，你看，cos 阿尔法加贝塔它又等于什么？ 是不是就等于 cos 阿尔法乘以 cos 贝塔减去 sin 阿尔法乘以 sin 贝塔？
可以来写一下。 ，那，这个 x y 我写完了，但是 z 是不是还没有写？ 那 z 撇和 z 有什么关系？ z 撇是不是就等于 z ？
因为它是绕着 z 轴旋转。 那绕着 z 轴的话，z 轴是不是应该不变？ OK，然后再接着往下推，就是 x' 它又等于什么？ x撇，发现这个，cos cos 阿尔法加贝塔，它要等于cos 阿尔法乘以cos 贝塔加上cos 阿尔法乘以一个sin 贝塔？
那可以再写在这儿，cos 阿尔法乘以一个cos 贝塔，减去，减去一个sin 阿尔法乘以一个sin 贝塔？ 我把这个图先往这面移一移，完了把这个拿过来。 让都能看到，好吧？ OK，那这是这个x撇？
## 然后再接着往下，再接着导x撇又等于什么？
是不是可以展开r乘以一个cos r乘以cos阿尔法乘以一个cos贝塔？ 减去一个r乘以一个sin阿尔法乘以一个sin贝塔？
## 然后可以看一下，阿尔法乘以，不，这个r乘以cos
阿尔法，r乘以cos阿尔法是什么？ r乘以cos阿尔法是不是就是？ 再再做一个垂线，在这里是不是就是这个P点的一个横坐标？ r r看，这个半径r乘以一个阿尔法就是这个a？
乘以这个a，然后乘以这个角a的cos值，cos值是不是它比上邻边比上斜边？ 邻边比上斜边是不是最后求完了之后是不是就是邻边？ 邻边是不是就是x值？ 那这是不是也就等于 x 乘以一个 cos cos 贝塔？
## 然后再减去那 r 乘以 sin 阿尔法？
sin 阿尔法 sin 阿尔法是不是这个角这个角的一个对边比邻边？ 那它一乘完是不是 r 约没了，就剩一个这个对边了，这个 y？ 那这个是不是也就变成 y 乘以一个 sin 贝塔？ 那同理，y撇是不是也是一样的？
y撇你也可以给它扩展。 你扩展完了之后，它就是这个值，就是x乘以sin贝塔加上y乘以cos贝塔。 你也可以给它这么来扩，把这个sin a加b改成sin a乘以cos b加上cos a乘以sin b，可以吧？ 那改完了之后，是不是就是这样了？
它乘以一个sin a乘以一个cos b，加上一个r乘以一个。 cosine a cosine a乘以一个sin b？
## 然后你看，sin a又等于什么？
sin阿尔法？ 这个阿尔法，sin a又等于是不是这个y？ ，是这个y吧？ 那这是不是就等于y乘以一个cosine贝塔？
## 然后加上一个二乘以cosine阿尔法？
二乘以cosine a？ 那个就是嗯x，x乘以一个sin贝，对？ 那这样的话，是不是这个y撇和y就有一个关系了？ 这个关系就与旋转的一个角度有关？
那最后它应该是这样的一个公式？ 把这个放在一边儿，放在一边儿，可以吧？ 或者放在上面，我给它，我先给它选中吧，给它放在一个元素身上，这样的话它有个背景颜色。 OK，把这个字。
字体改一下，大小也改一下，可以吧？ 这个颜色是不是有点扎眼？ 白色，这个可是不是看更舒服一点？ OK吧？
现在可以了吧？ OK，那这就是这个旋转。 那旋转的话，我是不是就需要传递这个sin和cos，sin阿尔法和cos贝塔？ 那这怎么来传？
怎么来传？ 现在刚才这个代码是刚才啊实现这个平移的一个代码？ 那我把这个代码先保存一下，先保存一下，文件打开，我把它修改个名，改成平移，OK吧？
## 然后把这个关上，然后我再copy一个，改成旋转，这样都把这个代码都保存下来，然后知道
每一个代码都应该怎么来写？ 回去看代码的时候就啊比较清晰了？
## 接下来是不是就应该来传递这个啊cosine贝塔和sin贝塔了？
cosine贝塔还有sin贝塔，只需要把这两个值传进去，是不是就可以了？
## 然后这两个值是不是就需要给它哎来一个呃变量接收一下？
来一个变量接收一下。 那这里面我之前是translate？ 那这块就应该有两个变量需要接收。 那这两个变量，一种方式你可以给它啊传到这一个变量里面？
一种方式，你可以把这两个值传到一个变量里面，作为一个向量、一个矢量值来传递？ 那还有一种方式是什么样子？ 你可以分开来写？
那这样，先用分开的，然后再合上，可以吧？ 先用分开的。 OK，把这个先保留，然后来一个 uniform 啊 float cosine。 cos，cos贝塔，还有一个sin贝塔。
OK，然后这个每一个值怎么来？ 每一个值是不是又不一样了？ 每一个值x值y值是不是都不一样？ 那就需要给它分开来写，就是这个gl点x点x它等于什么？
它等于我把这个公式拿过来？ x cos贝塔乘以减去y sin贝塔？ x乘以x。 点x乘以cos贝塔，减去一个哦y乘以一个sin贝塔？
是这样的吧？ 我可以再回头来看啊？ OK，那这是x值？ 还有y？
gl杠position点y也是一样的？ 它点儿看。 x sin beta y cos sin beta ，x 乘以一个 sin beta 加上 a 杠 position 点 y 乘以一个 cos sin beta？ 没有问题。
## 然后 z 相等？
点 z 等于 a 杠 position 点 a 杠 position p o s i t i o n 点 z，可以吧？
## 然后接下来哎也是要传递了？
要传递。 ，那传递这个cos贝塔和sin贝塔的话，我是不是应该知道一个旋转角度？ 那我这样，我先把这两个值拿过来，可以吧？ 先把这两个存储位置拿过来，cos贝塔等于这l点get uniform location program，然后来个cos贝塔，还有个sin贝塔，一样的，一样的sin。
sin可以吧？
## 然后接下来要传递这两个值，这两个值是不是根据角度来的？
根据角度来的，那来一下，来窝一个，旋转角度deg，我先让它旋转三十度，可以吧？ 三十度，那三十度的话，这块传的是不是应该是一个cos值？ 那cos值是不是应该啊去计算一下？ 那cos三十度怎么来计算？
是不是应该我？ 我在这儿握一个三，cos b吧，握一个这个，在上面这块儿给它加个东加个标志吧，叫u杠，可以吧？ 代表是这个，顶着色器当中的一个变量，可以吧？
## 然后再来一个cos b，cos b的是不是应该调用这个啊math身上的cos这个方法？
那cos这个方法里面要传的是一个弧度制的一个角度，并不是真正的这个。 度数的这种角这种角度，而是一个弧度制。 那怎么写这个弧度制？ ，我的一个派点派，它是不是一百八十度？
那我就让它乘除一个一百八，然后再乘一个三十倍？ 三十乘一个它，乘一个它，是不是就可以了？
## 然后这是不是就可以把cos算出来了？
sin也是一样的，sin也是一样的，只不过把这个cos改成sin了。 这要改成 sin，可以吧？
## 然后这回把它俩传过去，是不是就可以了？
怎么来传，也是一样的吧？ g l 点 uniform e i e f？ e f，然后 cos beta，u 杠 cos beta ，u 杠 cos beta，应该传的是 cos beta，cos b ，g l 点 uniform e f，u 杠三 b，三 b。 OK，现在来看一下它是否旋转了？
我刷新，没有找到这个文件。 我再重新打开一下，可能报错了是吗？ 没有报错哈？ 为什么没有显示出来？
可以看一下，这样，先把这两个值，先把这两个值先注释一下，可以吧？ ，或者是先把上面吧，这样我把上面这块。 上面这里，看一下，a x y z？ 这个顶点，可能是顶点传递的原因。
顶点传递的，这个数传递的少了是不是？ ，这块儿给它传递三个值，看一下。 我把这个z轴都给它加上，都代表零，都用零。 可以吧？
## 然后这块儿给它加上三位的六六三
OK，现在来看一下，刷新一下，好像还是没有出现？ 看一下到底是怎么回事？ ，调试一下。 打一下这里，打印一下这个cos cos b，还有这个sin b，看它有没有值？
好吧？ 刷新，它是有值的？ 发现它是有值的，然后在这里，看，在这里，直接给它赋值，这个直接赋值数据，看好格式，可以吧？ g l 杠 position 等于 a 杠 position。
posi position, OK. 现在来看一下刷新，它是有的？ 那也就是这块复制这块有出现问题了。 那到底出现什么问题了？ 再来再回头来看一下。
cos b sin b，这感觉没有什么问题。 OK，有一个有好像有一点点问题？ 什么问题？ 这分量是不是写了三个？
但是我这个 GL position 它是四个分量。 那我第四个分量是不是没有写？ 那我把第四个分量写上？ 看一下，我把第四个分量写上，打好包式。
第四个分量我就直接让它等于一，可以吧？ 下面分析，报了个错。 我 attachment，看一下，第二个参数，这里哈，他说这是 a z，不能够从这个 cost int 转化成，不能够从常量的。 这个整形去转化成浮点型，那也就是我这个负负值负的，我这负值是不是负成那个整形了？
刚才那这块应该是一个浮点型。 这回来看一下，是不是可以了？ 那刚才那个原因是不是就是因为没有写第四个分量？ 第四个分量它没有？
它认为是一个矢量了，它并不是一个点了？ 所以，这块儿，如果你要分开写的话，这四个分量你必须全都写出来，好吧？ 如果你分开写，必须写出来。 那发现它是不是现在就是旋转了三十度？
是旋转三十度还是四十五度？ 我刚才写的，我看一下。 刚才写的三十度，你可以看一下，我再给它旋转四十五度，旋转四十五度，它是不是就竖过来了？ ，我保存了吗？
保存了。 ，这是四十五，D G直接传D G是不是就可以？ OK，旋转四十五，刷新，是不是就竖过了？ 可以吧？
这就是旋转，旋转。
## 然后这是不是我分开来写的？
那可能有会问了，那这个。 合起来写怎么来写？ ，合起来写怎么来写？ 合起来写，就用到下一个知识点了，就是需要用到矩阵了。
上一堂课是不是之前在讲这个数学的一些概念的时候，是不是讲了向量还有矩阵？ 那上一堂课在写啊平移的，在讲平移的时候用到了向量。 那这一堂课，这一堂课在讲矩阵，在讲旋转的时候需要用到矩阵了。 那怎么来学？
怎么用这个矩阵？ 旋转的话，是不是也就相当于每一个点每一个点啊进行不同的一个变化？ 每个点它进行的角度就是每个点的每个分量它的一个变化是不一样的。 那像这个平移的话，每一个点它的一个变化是不是都是相同的变？
变化是相同的吧？ 就可以用加减就可以来了？ 向量的一个加减就可以了。 但是到了这个旋转这里，旋转这里，发现这个x y它是不是都不一样？
它。 它是有一定的公式了？ 那这个公式怎么来写？ 就可以用到矩阵了。
矩阵怎么来添加？ ，就可以看一下，再来看一下矩阵变换，它是怎么变换的？ 刚才可以看到这个得出来的这个公式是不是这样的？ 可以拿过来，把这个公式拿过来啊，我这有，我这有我就不用了。
这里这个是刚才旋转的一个公式？ 那矩阵怎么把它映射到矩阵身上？ 可以看到它是一个三个变量？ 三个变量吧，最后得出来的应该是三个变量，然后得出来应该是一个向量，是x y z这种向量？
那就可以给它写成这种三行一列的一个矩阵，三行一列的一矩阵。 那啊也就把的这个坐标啊坐标点都放在左侧了，看到吗？ 坐标点都放在左侧了。 那右侧？
右侧它会根据啊右侧会根据你这里面的一个参数，像我这个要把x y z拿出来，对不？ 因为x y z是设置的这个顶点的一个坐标？ 那怎么映射中间这一部分？ 就是乘积出来的？
你就可以计算了？ 因为矩阵乘积它最后出现的是不是就是这种加和的一种形式？ ，像这个三行一列的话，乘积是不是就是每一行去乘以这一列，每一行去乘以这一列？
## 然后得到相应的一个行数，相应的一个相相应的一个行列数，然后相列行列相相应的一个位置上的一个元素？
那可以看一下，这个矩阵这种形式的一个矩阵，就是三这个三行三列乘以一个一行，不是三行一列的这样的一个矩阵，它最后的形式是不是就跟刚才推导出来的旋转之后的这个每个顶点的一个坐标，它是能对应上的？ 看到了吗？ 那你可以看一下，这个矩阵相乘的一个结果，就是它是x撇等于a x加b y加c z？
## 然后这个y撇等于d x加
加 e y 加 f z，然后这个 z' 等于 g x 加 h y 加 i z？ 那可以与它一一对应？ 那 x y z 是不是都有？ 都有，那就是可以对应上。
对应上之后，你就可以发现这个 a 等于什么？ 这个 a 看第一行，第一行 a 的话是不是就等于这个 cos 贝塔？ 那 b ，是不是等于负的 sin 贝塔？ 负的 sin 贝塔，然后 d ，d 是不是等于 sin 贝塔？
## 然后 y ，不是 e ， e 啊
e是不是等于cos三贝塔？ 那是不是就给它填充进来了？
## 然后你可以看z，z最后它是不是等于z？
那是不是就也就相当于这个gh都是零？ gh都是零，那上面这个是不是都没有z？ 那这个cf是不是都是零？ 看到了吧？
那这就是这个矩阵。 那就可以把最终你得到的这样的一个矩阵，中间这个矩阵，对应上的这个矩阵，管它叫做一个变换矩阵，可以吧？ 也可以管它叫一个旋转矩阵，因为它是由。 图形旋转而来的，可以吧？
那这个就是一个旋转矩阵。 那是不是就可以通过传递这样的一个矩阵的一个形式，然后通过矩阵的一个乘积计算这个每个顶点应该所在的一个位置？ 每个顶点旋转之后所在的一个位置。
## 然后，这个矩阵怎么来写？
怎么来写？ 矩阵声明一个矩阵的方式啊，也就相当于把中间的这个值。 ，刚才这是这个，把这个值，我把这个先注释掉，可以吧？ ，把这个先注释掉。
## 然后接下来声明一个矩阵，写点注释吧
声明用矩阵的方式，声明声明那个旋转矩阵。 旋转矩阵怎么来声明？ 还是一样的，因为这个旋转矩阵是每一个顶点它都会啊执行啊都会执行这个矩阵的一个乘积，然后这个矩阵它是共用的？ 每个顶点都需要用的，所以用这个 uniform 这个变量。
## 然后矩阵的话，通过这个 mat 啊 mat 代表是一个矩阵，然后你后面加上四代表是四乘四的矩阵，三代表三乘三的矩阵
那就看一下这个需要几乘几的？ 那这是不是需要三乘三的？ 那就可以声明一个 mat 三。 可以吧？
## 然后接下来来个矩阵，matrix，可以吧？
或者这块儿我叫呃rotate，rotate，rotate matrix，代表是旋阵矩阵。 那怎么去计算？ 如何计算？ 只需要啊把这些都注释一下，这块儿直接这样注释吧，多行注释，可以吧？
OK，只需要在这里给这个gl- position赋值就可以了，它等于什么？ ，等于的a杠position，等于这个啊rotated，R O T A T T A T rotated matrix，rotated matrix乘以我这个a点儿a的position，a杠position代表的是用这个矩阵，用的这个矩阵去乘以这个向量，的这个，这个点，这个点，这个点它是不是就可以修改成这个这种。 ，矩阵的一个形式？ 它会给你转化成这种矩阵的形式，所以可以这样来写？
所以这样来写，那可以接下来就需要传递这个矩阵了？ 那传矩阵怎么进行传递这个矩阵？ 可以看一下这个代码，传递矩阵的话，需要也是，需要传的话也，先是看的这个存储运算符？ 存储运算符是 uniform 的还是 attribute 的？
那这是 uniform 的，直接用 uniform 来传。
## 然后是还是一样的，首先需要获取到这个变量？
获取到这个存储位置！ 获取到它的一个存储位置，在这里来写了，where一个，gl点儿get uniform location program 等号 control v一下，可以吧？ 我把上面这都可以删掉了，就没有用了。
## 然后 translate 这也不用了，这全都删了
## 然后这块儿也都删了吧？
这个不能删，这个不能删，一会儿还得写这个矩阵？
## 然后这块儿可以删了，这里可以删了
OK，然后传递的话，只需要，传递的话只需要通过GL点uniform，uniform，然后matrix，MA TR I X，你可以看一下，再接着，四FV，如果是四乘四的，就是四FV； 如果是三乘三的，就是三FV，可以吧？ 三FV。 OK，然后它的一个参数，可以看一下这儿。 ，这是四乘四的矩阵分配？
## 然后可以看这个四乘四的，其实三乘三的都是一样的，都是一样的
第一个参数是存储位置，第二个参数是这个必须，他说这个WebGL当中指必须指定为false，这个是这个直接就给它设置为false就可以了。 它是否转换？ 是否转换？ 这个到底转换成什么意思？
一会儿啊后面啊等用用的时候再来说，可以吧？ 那这个，再其次就是这个array，这个array代表什么意思？ 代表的是。 ，你要传递的这个数据，这个数据就是这个矩阵里面所有的元素值，就是这里看一下，代码这里看这里就是中间的这一部分，这个矩阵的里面的元素，每一个元素都是什么值？
需要给它传过去。 那这个传过去，在呃JS里面，我之前也说了，JS里面是没有矩阵的？ 那就需要通过数组的一个形式进行传递，数组的形式，然后它。 这里面说，这个矩阵要按列主序存储在其中，这什么意思？
就是这个矩阵吧，要存的话，不能按照这个顺序进行往里存，我不能把这数组直接写成，我不能把这数组直接写成这个cos贝塔三负的sin贝塔cos贝塔，逗号负的sin贝塔，逗号零，逗号sin贝塔，不可以这样写，这是按行主序的，可以吧？ 那它所谓的按列主序是什么意思？ 它是说要存的话，要竖着来存。 第一个存存的是cos贝塔，第二个要存的是sin贝塔，就是竖着。
第三个存零，这四个存的负的sin贝塔。 第五个存的是cos贝塔，第六个存的零零一，这还有个零？ 零，可以吧？ 那这样的话，你可以看一下，我这么换一下行，你就会发现要传的是不是就是这个转置？
是原来的这个数组的一个转置？ 能看出来吧？ ，这就是这个参数。 那可以传递一下？
传递一下，第一个应该是传递要传进去的一个值？ 那传进去的一个存储位置是 rotated matrix，第二个是 first，先给它传上。 第三个值是这个按列主序的，这个类型化数组。
## 然后类型化数组的话，这个数组是自己写的？
那你要给它转换成类型化数组的话，需要调用一些方法。 需要调用什么方法？ ，之前好像也调用过？ 就是这个 new float 三十二锐，看到了吗？
new float 三十二锐，可以调用一下 new float 三十二锐。 OK，然后里面啊就可以来写这个数据了。 这个数据刚才看是什么？ ，刚才写的，把这个拿过来，把这个拿过来，复制一下，放在这里，放在这里就可以了。
OK吧？ 放在这里就可以了。
## 然后现在来看一下好不好使？
它是否跟我刚才那个效果是一样的？ 刷新一下，报了个错，报错了。 ，成？ 他说我这个符号的问题？
这块为什么有错？ 回过头来再回过头来说一下，这个a杠match a杠position它是四。 ，这个是四个分量的一个数据？ 四个分量数据。
那这个 rotation matrix ？ 我这块写声明是四乘三的？ 那也就相当于，如果我要把这个 position 转化成一个矩阵的话，它是不是应该是四行一列的？ 四行一列的 x y z w？
那我这个呢是三行三列的吧？ 那它俩能相乘吗？ 我之前是不是也说，如果要是两个矩阵相乘的话，它的一个前提条件是左边矩阵的一个列数，左边矩阵列数一定要是右边矩阵右右边矩阵的一个行数。 左边矩阵的列数，矩阵的列数要是右边矩阵的行数，你才可以右边矩阵，右边矩阵的行数你才可以进行乘积运算，才可以相乘？
那现在是不相等了？ 一个是三，一个是四？ ，一个是三，一个是四吧，相乘。 OK，那现在不等了怎么办？
就需要给它统一？ 那一种方式，把它换成三位的？ 把它换成三位的。 这回下面分析，刷新一下，又报了一个错。
A三，他说的是什么？ 是不能够？ 还是说精度的一个问题？ 回过头来再看一下啊，精度哪里的问题？
这块儿给它改成VEC四的一个形式。 ，我现在这是三个的？ 刷新一下，还是不对。 构造函数，下面分析，这里面我给它传递一个补一个一补齐，看一下，是不是可以了？
刚才是怎么回事？ 我这块为什么给它加一个强制类型转换就可以了？ 这是因为之前是不是都说了这个gl position它是内置变量？ 这个内置变量它的一个类型是多少的？
是什么的？ 是四位，是。 有四个分量的？ 但是这块计算出来是三个分量吧？
所以，它不满足这个条件，那怎么办？ 想让它转化成满足的，怎么办？ 就要给它进行一个强制类型转换。 强制类型转换的话，就需要把这三个值拿过来，然后再给它补上一位？
补上一位是不是就是可以补个一？ 刷新一下，是不是就出来了？ 那你这块你不可以补零了，为什么不可以补零？ 可以补一下零，你可以看一下，补零的话你就看不到了，为什么看不到了？
你补零的话，它认为。 的是一个矢矢量了，他们认为的是一个矢量，并不是点了每一个点，它就不是一个点了，它就是一个矢量了。 那矢量的话有大小有方向？ 它就没办法绘制了，它没办法绘制了。
这回来看一下，是不是就可以了？ OK吧？ ，还是一样的？ 这是一样的。
那这就是这个，的旋转，旋转用这个矩阵的一个方式。 那刚才来改的是不是就是把这个坐标点，把。 坐标点改成这个三乘三的了？ 改成三维三个分量的了，不是三乘三，是三个分向分量的了。
## 然后把这个呃矩阵设置的是三乘三的矩阵？
那还有一种方式，就是这个点就给它设置四维四就是四个分量的，然后把这个矩阵呢也给它设成四乘四的。 那这样的话，就不需要给它强制类型转换了，直接给它乘进去了，因为它乘完它就是一个有四个分量的一个值？ 有四个分量的值。 那这样的话，传递。
的时候就需要啊进行处理了？ 传递的时候，传递的时候，这里啊就需要进行处理了。 怎么来处理？ 就要转换了。
可以看一下，要转换成四个的四个分量的话，最后一个分量是不是可以补全？ 可以给它用一补全？ ，这因为左侧它是最终旋转后的一个点？ 左左侧是旋转后的点，右侧也是一个右侧是设置的一个点？
那点的话，就需要给它补一个值，补一个值。 那可以给它补一？ 那补完这个一之后。 ，那中间这些值，是不是就是这个零都是零？
## 然后还有一列，应该中间是四乘四列的吧？
四四行四列的，那最后这是不是零一？ 就可以这样补，你可以这个补全，就可以这样来补，给它补一补一圈儿，就相当于补一圈儿？ 是这样的，这样就可以了，这样也是可以的。 这回来看一下，刷新。
报了个错，超出了这个大小是吗？ 我看一下，怎么就超出这个大小？ 是这个，这块儿写的是不是这个是三乘三的矩阵？ 这是有三个分量，但是这块里面写的是四个分量，所以这块你需要改成四。
这回下面分析是不是可以？ 一样的吧，没有问题吧？ 这就是旋转，旋转。
## 然后就可能就会发现了，我这块儿呃嗯可能会发现我这里有很多代码？
很多代码都是重复的。 我之前到目前为止，我有一部分代码我根本就没有改过。 第一堂课写完了之后，我就一直拿着这代码？ 那这些，就像中间这些，其实都有现成封装的，这些都可以封装进行封装。
封装完了之后，就拿作为一个工具库来用就可以了，可以吧？ 那其实现成都是有的。 而且这个旋转，现在是不是已经写完了这个沿着Z轴旋转？ 那如果沿着X轴旋转？
希望让它沿着X轴旋转怎么办？ ，也是一样的，只不过这个cosine它的一个位置就不同了，可以吧？ 位置不同了，那具体。 应该在哪个位置？
回去自己去倒一下，可以吧？ 自己回去倒一下。 这个不做研究，然后再回过头再来说一下，平移之前用的是向量？ 那其实平移也可以用矩阵，平移也可以用矩阵，也是根据刚才所说的这种方法，平移的这种，不能说平移，是旋转的。
刚才做旋转的这种方法，进行给它。 演算来找一下平移矩阵的一个大小，看到平移矩阵的一个样子。 那也是一样的，如果要是四乘四，如果你要是想用一个四乘四的一个平移矩阵的话，就需要这样来写？ 把它写成这种形式，然后这种形式之后，你给它变换之后，它就变成这样了？
a x x撇就是最后啊的一个点的一个位置，它等于。 a x 加 b y 加 c z 加 d？
## 然后 y p a 是这样，然后最后你可以看一下这个平移矩，平移的那个顶点的一个呃关系
之前在讲平移的时候，是不是也说了？ 就是每一个每一个分量，都需要加上一个偏移量？ 那这样一来，就可以得出这个中间这个矩阵的一个样式？ 中间这个矩阵你就可以知道是什么样子了。
那这样的话，就也可以把平移矩，也可以把平移用这种矩阵乘积的一个方式来实现。 可以吧？ ，也是可以的，也是可以的。 那这个，这个，那也来写一下吧，实现一下，可以吧？
那这块是旋转，这里是旋转。 那再来一个平移，平移。 我这有一个平移？ 那把这个变量改一下，mat四。
## 然后，那我把这个先注释一下，好吧？
先注释一下，然后copy一下。
## 接下来是一个平移？
这是一个旋转，旋转。 Okay,然后这是平移，平移应该用translate？
## 然后这里面要传的就是这个translate
## 然后刚才还把那个给删了，这又还得再写一遍呢
那就再来写一遍吧。 该填的form program，可以吧？
## 然后接下来就给它设置了呗
我也把这个copy一下。 只只不过把这个参数传的。 不一样了？
## 然后可以看一下这个平移矩阵，还是一样的啊
它传的还是这个按列主序，那传的还是一列的？ 一列的传，那这一零？ 这块应该是一零，然后第二列，零一零零？ 零一零零。
第三列，零零一零？ 零零一零，第四列 t x t y t z 一？ t x t y t z 一，可以把下面这都删一删。
## 然后 t x t y t z 我是不是也应该给它声明一下？
t x 等于零点五吧，向右平移零点五。 我一个 t y。 t y 等于负的零点五，向下，可以吧？
## 然后 t z 我一个 t z t t z 等于零
OK，现在来看一下，刷新，它是不是在这儿右下？ 跑这儿来了，没问题吧？ ，这就是平移矩阵？ 平移矩阵。
那好，那这堂课是不是主要就是讲了一个旋转？ 旋转用。 矩阵的一个啊方式来实现啊旋转，用矩阵的这种方式来实现，比较简单一点？ 比较简单一点。
那好，那先休息一下，下一堂课来讲一下这个伸缩变换，可以吧？ 伸缩变换。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

⬅️ 上一篇：[1-webgl之图像平移](9-1-webgl%E4%B9%8B%E5%9B%BE%E5%83%8F%E5%B9%B3%E7%A7%BB.md) ｜ 下一篇：[3-webgl之图像缩放](9-3-webgl%E4%B9%8B%E5%9B%BE%E5%83%8F%E7%BC%A9%E6%94%BE.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
