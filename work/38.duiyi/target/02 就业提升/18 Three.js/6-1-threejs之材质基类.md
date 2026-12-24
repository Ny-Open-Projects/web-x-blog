# 1-threejs之材质基类
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 24 分钟 ｜ **篇目**：1455 / 2037

**导语**：Three.js 材质（Material）基类全览。先建立直觉：**材质决定了物体对光的反射程度**——玻璃杯照手电有刺眼亮点、陶瓷杯柔和；瓷砖有倒影、地板有反光无倒影、地毯无高光。然后过一遍 Material 基类的属性与方法——**所有具体材质（MeshBasicMaterial 等）都是基类加修饰词，掌握基类就都会用**。重点记忆：**opacity 必须 transparent: true 才生效、blending 必须 CustomBlending 自定义混合才生效**。

## 本篇路线

- **什么是材质**：盖房子的水泥/木头/砖头/黄土；杯子可以是陶瓷/玻璃/塑料——**每个可见物体都有自己的材质**
- **材质影响光的反射**：瓷砖地面有茶几倒影、木地板有灯光亮斑但无倒影、地毯连高光都没有——**展示样式差异全来自反射程度**
- **类结构**：所有材质接口大同小异，公共属性方法封装在 **Material 基类**，具体材质 = Material + 修饰词
- **优化类属性**：**alphaTest 透明度测试**（不透明度低于阈值不渲染，默认 0；与深度测试同为渲染优化）、depthTest/depthFunc 深度测试
- **混合类**：blendSrc 混合原因子 / blendDst 目标因子 / blendSrcAlpha、blendDstAlpha（A 通道）/ blendEquation 混合方程（Add 加、还有减/反减/取大取小）；**公式：原颜色×原因子 + 目标颜色×目标因子**；**blending 必须设为 CustomBlending 上面才生效**
- **裁剪类**：clipIntersection（置 true 才允许裁剪）、clippingPlanes（裁剪面数组，沿面切）、clipShadows（阴影是否跟着切，默认 false）
- **其他重点**：colorWrite、defines（注入 shader，不会着色器别碰）、flatShading、fog、lights、needsUpdate、**opacity（0~1，配 transparent: true）**、polygonOffset 三件套、precision（highp/mediump/lowp）、premultipliedAlpha（预乘/左乘）、dithering（抖动消条带）、shadowSide/side、vertexColors、visible、userData
- **方法**：clone 克隆 / copy 复制 / dispose 销毁 / onBeforeCompile（编译着色器前触发）/ setValues

## 正文

### 一、材质的直觉

盖房子用混凝土、木头、砖头或黄土——这些就是材质。Three.js 里绘制立体物体同样需要：**不同材质对外观光的反射程度不同**。手电照玻璃杯有一个很亮的点晃眼，照粗糙的陶瓷杯就很柔和。三张地面图对比：**瓷砖**上有茶几倒影；**木地板**没有倒影，但灯光照射处有亮斑；**地毯**上没有任何高光——垂直往下看就是地毯本身的样子。材质决定了光的反射程度，所以展示样式不同（灯光后面再讲）。

### 二、类结构

文档里材质接口一大堆，**大同小异**：公共的属性和方法封装在基类 **Material** 里；其他材质都是在 Material 前面加了修饰单词——**把基类整明白，其他材质就都会用了**。

### 三、渲染优化属性

- **alphaTest 透明度测试**：检查每个像素的透明度，**低于该值（默认 0）就不渲染**——完全透明的像素没必要画。和**深度测试**一样都是渲染优化（不启用也能出效果）。深度相关：**depthFunc 深度函数、depthTest 深度测试（默认 true）**——立方体前面盖住后面，背面看不见就不用渲染，靠深度判断
- **colorWrite**：是否渲染材质颜色（默认 true；材质默认色是白色，设了 color 才渲染 color）
- **flatShading**：平面着色——渲染平面图形时用，不用在意深度
- **dithering**：对颜色应用抖动、消除条带外观——优化视觉的粗糙条纹感

### 四、混合（Blend）

两个半透明图形重叠时，重叠部分的颜色需要**混合**。公式（加和方式）：

**最终颜色 = 原颜色 × 原因子 + 目标颜色 × 目标因子**

- 原颜色=前面图形的颜色，目标颜色=后面图形的颜色；两个**因子是常量（四维向量），代表 RGBA 各自占的比例**
- 属性：**blendSrc**（混合原因子）、**blendDst**（混合目标因子——取值与原因子基本一样，有一个值只能作原因子）、**blendSrcAlpha / blendDstAlpha**（three.js 里颜色是 RGB 三个值，**A 透明度分量靠这两个设**）、**blendEquation**（混合方程：AddEquation 加法，还有减法、反减、取大取小）
- **blending**：使用何种混合方式——**必须设为 CustomBlending，上面那些自定义属性才生效**，否则设了也白设

### 五、裁剪与其他

- **clipIntersection**：是否允许裁剪平面行为，想裁剪必须置 true；**clippingPlanes**：数组，放所有用于切割的面（像切西瓜沿面切）；**clipShadows**：阴影是否跟着被切（默认 false）
- **defines**：注入 shader 的自定义对象——想重定义片元/顶点着色器才用；**不会着色器代码不建议碰**
- **fog**：是否受雾影响——雾是场景环境，可模拟「雾天看远物看不清」
- **lights**：材质是否受光照影响（默认即受，不用管）
- **needsUpdate**：重新渲染时材质是否需重新编译；**实例化新材质时自动为 true**
- **opacity 透明度（0~1）**：**必须搭配 transparent: true 才生效**——高频坑
- **polygonOffset 系列**：多边形偏移（需 polygonOffset: true + 偏移系数 + 偏移单位）
- **precision**：着色器精度 highp/mediump/lowp——顶点着色器默认高精度，**片元着色器没有默认值要自己设**
- **premultipliedAlpha**：是否预乘透明度——预乘即左乘，把透明度叠在之前的颜色上
- **shadowSide** 投影面（三个值）、**side** 渲染哪一面（上节课用过）、**vertexColors** 顶点着色（每顶点有颜色时用）
- **visible**：材质是否可见（默认 true——物体没材质还叫物体吗）；**type** 类型（不用自己设）；**userData** 存数据，一般用不到

### 六、方法

**clone**（克隆一份材质）、**copy**（复制）、**dispose**（销毁）、**onBeforeCompile**（编译着色器程序之前触发的函数）、**setValues**（设置参数）——用得不多，了解即可。

## 本篇要点

- **材质=物体对光的反射程度**：瓷砖有倒影/地板有亮斑/地毯全无
- **所有具体材质继承 Material 基类**，掌握基类通用属性方法即可
- **两种渲染优化**：alphaTest 透明度测试（低于阈值不画）+ depthTest 深度测试
- **混合公式**：原颜色×原因子 + 目标颜色×目标因子；**blending 必须设 CustomBlending**
- **opacity 必须配 transparent: true**；clipShadows 默认 false；片元着色器精度要自设
- **方法五件**：clone / copy / dispose / onBeforeCompile / setValues

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来学习一下 Three DGS 的材质问题，材质的这个类。 那，在说 Three DGS 材质之前，先来了解一下什么是材质。 其实可以想象一下，你家里盖房子，你家里盖房子可能会用水泥盖？ 房子可能会是水泥的那种房子，那是不是还有可能是木头房子？
## 然后还有可能是这个呃用砖头
盖的房子？ 那在老在老一点的房子，是不是还有这种用黄土用那种泥大泥巴啊盖制成的？ 那这些，就刚才所说的这个泥，还有黄土，或者是这个砖头，或者是这个木头，这些都管它叫材质？ 用这些东西来构建出这样的一个房子？
那在Swift JS里面。 在绘制一个立体图形的时候，绘制一个立体的物体的时候，就需要用到这种材质。 那也就是说，每一个物体，其实日常生活当中，每一个物体你能看到的物体，其实它都是有自己的一个材质的？ 像杯子，它可能是这个陶瓷的，也可能是玻璃的？
还有可能是塑料的，那这都是它的材质。 那在 Three 点 JS 里面就出现了这样的一个类，这样的一个类。 那可以想象一下。 这种不同的材质会影响什么？
在 Three 点 JS 里面，是不是最终是展示给的？ 展示在页面上，让视觉可以看到的这个物体？ 那不同的材质，在观察外观看它的时候，是不是给的一个啊感受程度是不一样的？ 例如你拿到一个玻璃杯，你拿到一个玻璃杯或者是一个陶瓷杯。
它俩的感给你的感觉肯定是不一样的？ 玻璃的话，它可能是反射成反射，光的一个强度会很亮？ ，什么叫反射光的强度？ 就是在就是你拿一个拿一个手电筒照在你的玻璃杯上，和拿一个手电筒照在你的这个陶瓷杯上，它给啊反射到的眼睛里面所看到的这样的一个形状样式，这样的一个样式？
这样的样式它是不一样的？ 像你要是拿一个玻璃的玻璃杯，然后用一个手电筒照在这个玻璃杯上，你会发现有一个很亮的一个点，晃着你？ 会把你的眼睛，你就会觉得你的眼睛，好像被晃瞎了一样？ 那如果你要是拿一个拿一个手电筒照在你家比较粗糙一点的那种陶瓷杯上呢，比较纯度高一点的那种陶陶瓷杯上，你会发现，它比较柔？
你看的就是正常的一个样式？ 那，这就是那个不同材质给表表给啊人类啊给的眼睛视觉效果带来的不同。 那，我这块有三张图，这三张图其实让观察的，其实是地面。 你可以看一下地面这三张图，它的地面材质也是不一样的？
你看第一张图，它材质一打眼就一看就知道，它是一个大理石，或者是，它是一个。 ，瓷砖？ 都管它叫瓷砖。
## 然后第二张图，是不是地板？
地板。
## 然后第三张图吗？
发现是一个地毯？ 那看，他们同时，同时这个屋子里面都有光？ 都有光照的一个效果。 但是发现这个光照出来的这样的给人视觉上展示出来的样式是不是不一样的？
你看第一张图看到的是不是？ 地板上，把这个应该叫瓷砖上哈，地上啊瓷砖上是不是有茶几的一个倒影？ 有茶几的一个倒影，而这个地板上，地板上没有？ 地板上没有，然后地毯上也没有。
但是你看，地板上我还是可以看到我灯光会反射出来的一部分的一个灯光？ ，你看灯光照射的地方，它会有点亮？ 那地毯上？ 地毯上你会发现，其实地毯上，你发现。
你并没有看到地毯上哪一部分是特别亮的？ 那有会说，里面那不是亮吗？ ，这个是拍摄出来的一个效果。 其实你在家里的时候，你就往地下看，你就往地下看，垂直于你往地下看，然后你会发现，地毯的话，看到的其实就是地毯本身的一个样子，它并没有光照，并没有就这个灯光照射下来，它会很亮的一个效果？
你可以自己去体会一下？ 那这就是不同材质给带来的视觉上的一个效果是不一样的。 那我刚才是不是也说这个材质？ 刚才说到了一个灯光的一个问题？
那，其实材质，材质影响了什么？ 以材质其实影响了光的一个反射程度，光的一个反射程度，所以才使看到的这个物体，看到的这个样式是不一样的，展示出来的样式才是不一样的。 那，灯光后面再讲，后面再讲，可以吧？ 本堂课就主要先来说一下这个材质，好吧？
材质。 那在Siri点JS里面，这个材质怎么来用？ 此处说一下这个材质怎么来用。 过来看一下这个材质的这个接口，看一下Siri点JS的一个文档，这样的一个文档。
## 然后发现这个材质的这个类里面，有很多的接口，发现了吧？
那其实这些接口，都大同小异的。 其实他们，这些接口，他们有很多公共的一些属性和方法。 那他们，他们，公共的这些属性方法，它被封装在了他们的基类里面。 这个基类是什么？
其实就是这个材质，这个 material。 发现是不是其他的材质？ 你看，其他材质都是在 material 前面，material 前面的前面加上了一些单词？ 一些修饰的一个单词。
其实也就是说，他们都是基于这一个类的，可以吧？ 只要你把这个类整明白了，那其他的，其他的材质，你就差不多都会都能够会用了，可以吧？ OK，那先来一个来看，这个材质，先来过一下它的文档，然后来使用一下它这里面的所有的属性，可以吧？ 那首先来看一下它的这个属性，material的这个属性，这个属性它里面第一个属性是 alpha test，这个 alpha test 代表的是这个。
，代表的是透明度测试，透明度测试。 那这个透明度测试有什么用？ 其实还是为了优化的渲染。 可以想象一下，那在，如果在的GPU里面，CPU呃GPU里面，GPU里面，每很多，GPU在绘制一个图形的时候，说GPU之前，先来说一下绘制图形。
在绘制一个立方体的时候，可以这样想：在绘制一个立方体的时候，立方体前后面它是这样的，它是会覆盖的？ 如果这个颜色没有透明度的话，它会覆盖？ 那可以想象一下，如果它要是没有这个透明度的话，我是不是就后背面啊背面的一个颜色，我是不是就可以不用渲染了？ 背面的这个那个面，我就可以不用去渲染了吧？
我现在展示在正面的时候，我背面是不是就不用渲染了？ 因为背面我根本也看不到？ 在啊前面，你在前面看的时候，背面应该是看不到的，所以不需要去绘制背面了。 那这个如何判断它是不是背面？
如何判断的是不是背面？ 是通过深度来判断的，可以吧？ 是通过深度来判断的。 那也就是通过深度测试。
在外部GL里面，我是不是提过深度测试的一个问题？ 那，除了深度测试，还有一个透明度测试。 这个透明度测试什么意思？ 它会看一下你的每一个像素。
它的一个透明度，它的透明度是多少？ 如果它的透明度为零的话，如果它的透明度为零的话，我就不会去渲染它了，因为它如果为零的话，它是不是就是完全透明的？ 完全透明的，我就不会用它了，能理解吧？ ，然后它就会给你，不去渲染这个元素了，不去渲染这个元素了。
那这就是这个透明度测试。 那其实透明度测试和深度测试其实都是。 优，都是优化你的这个程序的？ 都会是你优优化你的程序的。
你不用深度测试的话，你不用这个透明度测试，也是可以实现你想要的一个效果的？ ，那好，这就是这个透明度测试这块。
## 然后可以看一下它这里面说的这个描述，说设置这个 alpha test 这个属性的话，如果不透明度低于此值的话，不透明度，他说的这块是不透明度，低于此值的话，这个啊
这个材质就不会渲染，可以吧？ 这个材质就不会渲染。 OK，那再接着往下，这就是，就是如果你这个啊透明度透明度低于的这个测试的一个透明度，其实测试透明度默认就是零。 如果你低于它的话，就哦就不去渲染它了，可以吧？
这是我刚才所说的，如果你这透明度为零了，如果你透明度为零了，就不去渲染了，可以吧？ 再接着往下，还有个斑，blind。 dst哈 blend dst，然后它底下写混合目标。 此处说一下这个混合是什么怎么回事？
可以想象一下，在绘制两个图形，例如我现在想绘制一个这样的一个图形，可以吧？ ，这样的一个图形，然后我再绘制一个圆形，我再绘制一个圆形，可以吧？
## 然后可以想象这两个颜色可能是不一样的？
可能不一样的。 而且我这两个颜色可能会有一定的透明度，可以吧？ ，例如我前面这个颜色可能会有一些透明度。 那在它俩覆盖的时候，颜色是不是就需要有一个混合？
重合，你看这重合部分就需要把这个颜色进行一个重合？ 左侧啊这个圆儿，这个橘黄色的这个圆儿，它可能还有一定透明度。 那透明度的话，我就肯定会看到后面的一一部分的颜色？ 那。
这样的话，这一部分，重叠的这一部分颜色怎么展示？ 是不是应该是由这两个颜色进行一个叠加而显示的？ 叠加才显示出来这块的一个颜色的？ 那这个两个叠加，怎么来设置？
就可以通过设置这样的一个叠加方式，叠加方式是相加、相减还是怎么样？ 怎么样？ 你是显示出什么颜色的？ 就可以通过啊这个混合来做，可以吧？
这就是混合颜色，这就是混合。 那在 其实这个混合的这个概念在 Web GL 里面也有，只不过之前是没有说过？ 没有提到过。 那在这里来提一下，可以吧？
那现在知道什么是混合了？ 那混合怎么来混合的？ 下面分析一个公式。 我这块有一个混合的一种方式，这只是其中一种。
我这块只列举出了一个加和的一种方式。
## 然后这个加和看一下怎么来加？
我这里面有两个颜色，肯定会有两个颜色？ 是这个前面这个图形的一个颜色，还有后面图形的一个颜色？
## 然后，除了这两个颜色之外，我还需要什么？
还需要两个常量，一个是原因子，一个是目标因子。 那这两个因子分别代表什么？ 其实就是代表 RGBA 的一个占用的一个比例，可以吧？ 占用占有的一个比例，你可以这样理解，可以吧？
那来说一下他们加和怎么来加的。 例如，例如有两个颜色，刚才我还是这个吧，橘黄色和蓝色，可以吧？ 那这个是不是现在是把橘黄色的在上面？ 那也就是的原啊的原原颜色，你就可以认为是这个橘黄色，可以吧？
原颜色就是可以认为是橘黄色。
## 然后原因子，它是一个常量，它是一个常量
## 然后目标颜色和目标因子，目标颜色就是后面那个蓝色的，蓝色的
## 然后目标因子，也是一个常量啊
那它俩的之和怎么来算？ 就是两个颜色加和怎么来加？ 是通过原颜色去乘以原因子，原颜色去乘以原因子，加上目标颜色乘以目标因子，这样进行一个加和操作的，能理解吧？ 这样的话得到的最后的一个颜色才是这块重叠部分它展示出来的一个颜色，可以吧？
重合的一部分展示出来的颜色。 这就是混合，可以吧？ 那的混合其实就通过这几个属性来设置。 这几个属性可以看一下，这个混合不 blend d d s t 啊 blend d s t 它代表的是混合目标？
那也就是这个目标，目标。 那这个应该是混合目标的一个颜色吧？ 还是我看一下，这是目标还是这是颜色还是因子？ 点进去看一下吧，可以吧？
这里面写的是目标因子所有可能的取值？ 可以看一下目标因子在这里。 ，这里，目标因子和原因子取值是一样的，可以吧？ 它目标因子和原因子取值是一样的，只不过目标因子里面有一个是不好使的啊，有一个目有一个原因子在目标因子里面是不好使的，就是这个值这个值。
不能作为目标因子来使用，可以吧？
## 然后再有就是下面，还有这是一个呃目标因子，目标因子
## 然后下面这个还有一个，blind d s t alpha，这个目标因子可以看，目因呃因子里面，这个目标因子和原因子它其实都是呃都是矢量都是矢量的，都是一个向量
看到这块是四维的？ 四四维的一个向量。
## 然后分别改表示RGBA值，但是的颜色，正常是RGB值？
在这个three.js里面来设置颜色的时候是RGB三个值？ 那这个A值怎么来设置？ 就可以通过这个，通过这个，blendest的alpha，可以吧？
## 然后还有这个呃，blend equation equation，它代表的是这个混合的方程，混合时采用的一个方程
刚才这里面，举的是一个相加的加和的一个。 一个方法？ 加和的方法，然后它这里面加和的方式的话是这个 add equation 啊 equation，add equation 代表的是加加的一个这个混合方式。 那其实除了加之外，还有其他的，像这个减的，还有像反减的？
还有像取大取小的。 OK，那这就是这个，这就是的这个 band，dist，还有这些？
## 然后还有下面，下面还有这个呃
这个没有什么用，这个没有什么用。 再往下，blending blending代表的是这个采用何种混合方式？ ，可以看一下，这个他说这个使用此材质显示对象时要使用何种采混合的方式，然后必须将其值为设置为custom blending才能使使用刚才定义的这些？ 那也就是说这个值，这个值你要是想设置的话，必须设置它，能理解吧？
必须设置它，你要不设置它的话，其他你要设置其他的前面这几个属性。 还有后面这几个属性就不能用，就不能用，可以吧？ ，那这个其实也没有什么多说的，你只需要知道它这个必须要设置成这个值就可以了，可以吧？ 必须要设置成这个值。
OK，还有这个blend s r c代表的是混合的原原因子，混合的原因子，然后还有这个混合原因子的一个透明度？ ，透明度。 OK，再往下，这是混合的？
## 然后再往下就是裁剪，裁剪的
也就是说，如果要绘制一个球体，想绘制一个球体，然后这个球体，我希望啊只绘制三啊四分之三，有四分之一不让它绘制出来，就让它切开了，可以吧？ 就像一个大西瓜，我给它切成四半儿？ ，你给它不能切成四半儿，你切成两半儿吧，切成两半儿，就可以通过这种方式来切，就可以通过这种方式来切叫 clean clip in。 intersection？
clip intersection，那这个clip intersection代表的是是否是否允许这种裁剪平面的行为？ 就是如果您想要裁剪，必须要把它给置为处，如果不不需要的话，就给它置为false就可以了，可以吧？
## 然后裁剪的话，要裁剪一个呃立方体，一个三D的一个图形？
那这样的一个立方体，就需要面进行一个裁剪。 可以想象一下，你用刀切的话，刀是不是也有那个面的？ 也就是沿着一个面进行一个切割？ 那这个面应该在哪里传递？
是在这个 clipping planes 这个里面，可以吧？ clipping planes 这个里面，然后它这个属性它会接收一个数组，这个数组里面啊有你有所有的，你要用于切割的面，用于切割的面，可以吧？
## 然后一会儿来试一下，可以吧？
先把这些。 属性先说完，好，再接着就是 clip 啊 shadow clip shadow 代表的是你这个裁剪平面，就是是否根据这个材质上指定的裁剪平面剪切阴影。 也就是说，如果你这块有阴影的话，如果你这个平面存在阴影，或者是你这个图形身上有一定接收了一定的阴影的话，要切割这个图形？ 那这个阴影是否被切割？
是否被切割？ 它默认值是 false，就是不被切割。 那你如果你要想要切割的话，你就给它置为 true 就可以了？
## 然后再有就是呃 color write color write 代表的是呃是否渲染材质的颜色？
是否渲染材质的颜色？
## 然后这个了解一下就可以，可以吧？
就是默认是渲染材质的颜色的。 你看，如果要不给材质渲染颜色的话，不，填写颜色的话，它是不是默认是白色的？ 因为材质的默认的颜色就是白色。 那如果要给 材质添加 color 值的话，它就会渲染这个 color 值？
那如果你要不想要这个 color 值，就可以给它这个 color right 设置为 false？ 再接着 defense defense 代表什么意思？ 下面分析，defense 代表是注入 shader 的自定义对象。 那这个是这是干什么的？
这其实可能就是用来做这个，用来做这个颜色着色器，这是不是一个着色器？ 注入 shader 一个着色器。 就是说，如果你想要渲染，片元着色器，片元着色器有一些特殊的计算的话，例如你想要给它进行什么错位加和或者是怎么样？ 就是你要重新的定义这个片元或者顶点着色器的话，用这个def。
那一般，如果你要是不会这个片元着色器代码的话，建不建议你来使用这个东西，可以吧？ 不建议你来使用。 OK，再接着往下，还有个depth func。 Function,？
Depth function,它代表的是使用何种深度函数。 刚才我是不是说了？ 在测试的时候，就是在绘制一个图形的时候，哪一部分被绘制出来，哪一部分不渲染出来？ ，它是通过这个深度测试，还有一个透明度测试的？
那刚才说完透明度测试了，这就是深度测试。 深度测试就是如果启用深度测试的话，如果深度越深的，它可能就是渲染不出来？ ，那这就是深度测试。 那默认是处，默认处，然后再接着就是这个，depth right，就是否使用这个深度测试。
## 然后再接着往下，还有这是呃，flat shading，材质是否使用平面着色进行渲染？
这个就是，如果要是在二，要是想绘制一个二维平面内的一个图形的话，一个图形的话，可以用这个。 flat shading，flat shading代表的是只是渲染平面的一个图形，不渲染一个立体的。 那不渲染立体的话，你就可以不用去在意这个深度的一个问题了？
## 然后再接着往下，就是fog，fog代表是否受雾的影响
看到这个雾了？ 那这个雾，其实是的一个场景里面的一个环境。 环境问题，然后这个雾是可以模拟的，可以在页面里面模拟的。 那，这里就先来先简单的了解一下，你就先现在你只需要知道可以实现这个雾的一个效果就可以了，可以吧？
那可以想象一下，在日常生活当中，如果是一个雾天的话，你看远方的一个物体，你是不是看不清？ ，其实这就是雾给带来的一个效果。 那在的页面里面也是一样的，可以吧？ 也是一样的。
## 然后再有往下，ID 我就不多说了，Is a material 我也不多说了，就一个是呃唯一的编号，一个是它的一个它是否是这个类？
## 然后还有这个下面这个 lights，lights 代表的是材质是否受光照的一个影响啊
刚才是不是说不同的材质对于光照的一个反射程度是不一样的？ 在刚才讲材质的时候我说过这句话？ 那其实也就是说，如果啊如果 要加在一个场景里面去加入灯光的话，不同的材质给的感觉是不一样的，能理解吧？ 那这个是否可以接收到光，就需要通过这个属性来设置？
那它默认其实就为处，那就不用管它了？ 不用管它了。
## 然后再往下看一下，再往下还有什么 needs update？
这个是需要指定需要重新编编译的材质。 这个实例化新材质时，此属性自动设置为处。 ，这个说的是什么？ 就说的，如果你要是重新的渲染的话，或者是就是重新用你的渲染器去渲染页面的话，它的材质需不需要重新的编译？
需不需要重新编译？
## 然后它如果为处的话，就是重需要，可以吧？
需要。
## 然后再有这个 opacity，opacity 代表是透不透明度，它代表是透明度，零到一之间，它是它的值是零到一之间，这个比较熟悉？
## 然后注意，透明度什么时候起作用？
是它的材质身上还有个属性叫 transparent 的这个属性。 这个属性只有设置为 true 的时候，这个 opacity 才可以设置上。 一会儿会用的，一会儿会用的。 再接着往下，再接着往下来看一下这些属性啊！
我先过一遍这属属性，然后我再来用一下这些属性，可以吧？
## 然后再接着，就这几个，接下来这几个叫 plugin
plugin，开头的这几个参数，它都是设置这个多边形偏移的量，偏移的量什么意思？ 其实，一个材质，在绘制，在去怎么说？ ，就是如果在绘制一个多边形的一个立体立方体的时候，它是否会出现这样的一个偏移？ 这样的一个偏移，如果你想让它。
进行一部分的偏移的话，就可以设置这样的一个采，就设置这样的一个属性，可以吧？
## 然后你可以看一下，你可以看一下啊
如果想要设置多边形偏移的话，你就需要给它设置为处？ 设置为处。
## 然后，要给下面的这些值给设一下，就是设置多边形偏移的系数，还有偏移的单位啊
一会儿来设一下吧，可以吧？ 一会儿来设置一下。
## 然后 precision 啊 precision
其实它就是， WebGL 里面每一个着色器里面是不是都有个精度的问题？ 顶点着色器默认是高精度的，然后片元着色器它是没有默认的精度值的？ 那就需要自己去设置的？ 所以这就是这个然后精度的一个问题。
它有这么三个值，还 high ，medium？ 还有 low。
## 然后再有就是下面这个 primitive
plied，plied，什么 premultiplied alpha？ 代表是否预乘透明度。 这个是否预乘透明度啥意思？ 就是说，你在怎么说？
是否预乘透明度？ 这个预乘说的是左乘的一个意思，就是你在出现在有透明度的时候，在有透明度的时候，我是左乘还是右乘？ 那左乘的话，是得到的新的是在。 透明度的基础上是叠加在，怎么说？
是把透明度叠加在之前的颜色身上。 透明度叠加在之前的颜色身上，这就是左乘，可以吧？ 了解一下左乘，然后还有 des des，这怎么读？ ，我不读了，就是这个属性，这个属性是否对颜色应用抖动以消除条带的外观。
其实它就是用来啊优化的视觉效果的？ 如果要是绘制一个图形的话，它可能会带给的一个效果是。 比较，比较有那种条形的那种，里里拉拉的那种形状。 我说里里拉拉，可能有一些听不懂？
那可，怎么说？ 比较粗糙的一个样式吧，可能一会儿哦绘制出来看一下，有那种效果，就是能理解了，可以吧？
## 然后再接着就是这个 shadow side， shadow side 代表是这个投影面，投影面就是你希望哪个面，有这样的一个投影，可以吧？
可以投出投射出这样的一个投影。 ，然后它有这么三个值，其实就是这个投影的一个面？ 这样的一个面，然后再往下，再往下，就是，再往下看一下，再往下就是side side是你这你要渲染哪一面？ 哪一面你要渲染出来？
是上之前是不是用到过？ 上一堂课用到过，然后还有transparent的，不多说了，刚才也说了，这是设置透明度的？ 如果你想让它。 添加透明度的话，就需要把它置为 true。
## 然后还有这个 type type，这个 type 就是这个类型，这个类的一个类型
其实这个没有必要说，这个你也不用需要设置，这个不需要自己设置的。
## 然后还有往下往下，vertex colors vertex colors，代表的是这个是否使用顶点着色
如果每个顶点都有颜色的话，就需要用顶点着色？ 那，就需要设置这样的一个属性。 之前那堂课是不是也说过？ 也用过这个？
OK，然后还有这个visible，代表是这个材质是否可见？ 默认是可见的？ 默认是可见的。 为什么默认可见？
是不是就有点可笑了？ 如果它要是不可见的，你也看不到这个物体？ 一个物体没有材质的话，它还有这个物体吗？ 是不是你就感觉好像没有什么东西了？
## 然后再没有什么了嘛
User data 其实它就是存储一些数据的，这个也一般用不到。
## 然后看一下下面的方法，方法有个 clone，代表是克隆这个材质，克隆一份材质
## 然后 copy，代表的是啊把啊复制一个材质，复制一个材质
## 然后 dispose，代表是处理材质，就了解一下啊
这些一般都用的不是很多。
## 然后 on before compile ，代表的是在编译这个着色器
之前着色器程序之前，它触发的一个函数，然后还有 set values，代表的是设置这个参数，设置容器的一个参数，了解一下。 OK，那以上呢就是这个材质的一个属性和方法？ 过了一遍。 那先休息一会儿，然后下半堂课来使用一下，可以吧？
那本堂课先休息一下，喝口水。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson7-4-demo.html`**

```markup


<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>点光源</title>
</head>
<body>
    <script src="./three.js"></script>
    <script>
        var clipPlane = [
            // 延yoz平面切割
            new THREE.Plane(new THREE.Vector3(1, 0, 0), 0),
            new THREE.Plane(new THREE.Vector3(0, -1, 0), 0),
            new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
        ];
        var scene = null;
        var camera = null;
        var renderer = null;
        var sphere = null;
        var light = null;
        var lightSphere = null;
        // 初始化函数
        function init () {
            // 场景
            scene = new THREE.Scene();
            // 相机
            camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 10, 1000);
            camera.position.z = 100;

            camera.position.y = 50;
            // camera.position.y = -10;
            // 渲染器
            renderer = new THREE.WebGLRenderer();
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.localClippingEnabled = true;
            // renderer.setClearColor(0xffffff);
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            renderer.shadowMap.autoUpdate = true;
            renderer.shadowMap.needsUpdate = true;
            document.body.appendChild(renderer.domElement);
            var geometry = new THREE.BoxGeometry(30, 30, 30);
            var boxMaterial = new THREE.MeshLambertMaterial({color: 0xf0f0f0});
            var cube = new THREE.Mesh(geometry, boxMaterial);
            var lightGeometry = new THREE.SphereBufferGeometry(2, 40, 40);
            var lightMaterial = new THREE.MeshLambertMaterial({color: 0x00ffff});
            lightSphere = new THREE.Mesh(lightGeometry, lightMaterial);
            var deg = 0;
            // lightSphere.position.set(30 * Math.cos(deg * Math.PI / 180),  0 , 30 * Math.sin(deg * Math.PI / 180))
            // scene.add(lightSphere);
            cube.position.y = -30;
            geometry.receiveShadow = true;
            // scene.add(cube);
            sphere = createSphereGeometry(10);
            sphere.castShadow = true;
            scene.add(sphere);
            
            
            var amblight = new THREE.AmbientLight( 0xffffff, 1 ); // soft white light
            console.log(amblight.isLight)
            scene.add( amblight );
            // var directionalLight = new THREE.DirectionalLight( 0xff0000, 0.5 );
            // scene.add( directionalLight );
            // directionalLight.position.set(0, 0, 1);
            // console.log(directionalLight);
            // var light = new THREE.HemisphereLight( 0xff0000, 0x00ff00, 1 );
            // light.position.set(-1, 0, 0);
            // scene.add( light );
            light = new THREE.PointLight( 0x00ffffff, 1, 500 );
            light.position.set(30 * Math.cos(deg * Math.PI / 180),  0 , 30 * Math.sin(deg * Math.PI / 180) );
            light.castShadow = true;     
            light.shadow.mapSize.width = 512;  // default
            light.shadow.mapSize.height = 512; // default
            light.shadow.camera.near = 0.5;    // default
            light.shadow.camera.far = 500; 
            light.add(lightSphere);
            scene.add( light );
            console.log(light)
            animate();
        }
        //    创建球体
        function createSphereGeometry(len) {
            var group = new THREE.Group();
            // 添加几何体
            for (var i = 0; i < len; i ++) {
                // var sphereGeometry = new THREE.CylinderBufferGeometry( i / 2, i, 20, 32 );
                var sphereGeometry = new THREE.SphereBufferGeometry(i , 30, 30);
                // 添加材质
                var material = new THREE.MeshStandardMaterial({
                    color: new THREE.Color().setHSL(0.5, 0.5, 0.5),
                    // clipIntersection: true,
                    // clippingPlanes : clipPlane,
                    side: THREE.DoubleSide,
                    // opacity: Math.random(),
                    // transparent: true,
                });
                // 将几何体和材质结合生成网格结构
                var sphere = new THREE.Mesh(sphereGeometry, material);
                var planeMaterial = new THREE.ShadowMaterial();
                planeMaterial.opacity = 0.2;
                var plane = new THREE.Mesh( sphereGeometry, planeMaterial );
                plane.position.y = 50;
                plane.receiveShadow = true;
                group.add( plane );
                // 将网格结构放置于场景中
                group.add(sphere);
            }
            return group;
        }
        
        // var sphereGeometry = new THREE.SphereBufferGeometry(10, 30, 30);
        var deg = 0;
        // 动画效果
        function animate() {
            requestAnimationFrame(animate)
            // camera.position.z = camera.position.z % 100 + 50;
            // camera.position.x = camera.position.x % 
            // camera.rotation.y += 0.1;
            sphere.rotation.y += 0.1;
            // console.log(light)
            deg += 1;
            // lightSphere.position.set( 50 * Math.cos(deg * Math.PI / 180),  0 , 50 * Math.sin(deg * Math.PI / 180));
            light.position.set( 50 * Math.cos(deg * Math.PI / 180),  0 , 50 * Math.sin(deg * Math.PI / 180));
            light.castShadow = true;     
            light.shadow.mapSize.width = 512;  // default
            light.shadow.mapSize.height = 512; // default
            light.shadow.camera.near = 0.5;    // default
            light.shadow.camera.far = 500; 
            camera.lookAt(new THREE.Vector3(0, 0, 0));
            renderer.render(scene, camera);
        }
        
        init();
    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson6-clip.html`**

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
    <script src="./three.js"></script>
    <script>
        var scene = new THREE.Scene();
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.localClippingEnabled = true;
        document.body.appendChild(renderer.domElement);
        renderer.setClearColor(0xffffff);
        var camera = new THREE.OrthographicCamera(- window.innerWidth / 2, window.innerWidth / 2, window.innerHeight / 2, -window.innerHeight / 2, 10, 1000);
        camera.position.z = 500;
        var clipPlanes = [
            new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
            new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0),
            new THREE.Plane(new THREE.Vector3(0, -1, 0), 0),
        ];
        var group = new THREE.Group();

        function initGeometry() {
            for (var i = 0; i < 15; i++) {
                var geometry = new THREE.SphereBufferGeometry(i * 10, 32, 32);
                var material = new THREE.MeshBasicMaterial({
                    color: new THREE.Color(Math.random(), Math.random(), Math.random()),
                    clipIntersection: true,
                    clippingPlanes: clipPlanes,
                    side: THREE.DoubleSide,
                    opacity: ( Math.random() * 5 + 5 ) / 10,
                    transparent: true,
                    dithering: true,
                    visible: false,
                });
                var sphere = new THREE.Mesh(geometry, material);
                group.add(sphere);
            }
            scene.add(group);
        }
        initGeometry();
        var deg = 0;
        renderer.render(scene, camera);
        function animate() {
            requestAnimationFrame(animate);
            // group.rotation.y += 0.01;
            deg += 1;
            console.log(group.rotation);
            camera.lookAt(0, 0, 0);
            camera.position.set(200 * Math.cos(deg * Math.PI / 180), 0, 200 * Math.sin(deg * Math.PI / 180));
            renderer.render(scene, camera);   
        }

        animate();
    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson/lesson6-clip.html`**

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
    <script src="./three.js"></script>
    <script>
        var scene = new THREE.Scene();
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.localClippingEnabled = true;
        document.body.appendChild(renderer.domElement);
        renderer.setClearColor(0xffffff);
        var camera = new THREE.OrthographicCamera(- window.innerWidth / 2, window.innerWidth / 2, window.innerHeight / 2, -window.innerHeight / 2, 10, 1000);
        camera.position.z = 500;
        var clipPlanes = [
            new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
            new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0),
            new THREE.Plane(new THREE.Vector3(0, -1, 0), 0),
        ];
        var group = new THREE.Group();

        function initGeometry() {
            for (var i = 0; i < 15; i++) {
                var geometry = new THREE.SphereBufferGeometry(i * 10, 32, 32);
                var material = new THREE.MeshBasicMaterial({
                    color: new THREE.Color(Math.random(), Math.random(), Math.random()),
                    clipIntersection: true,
                    clippingPlanes: clipPlanes,
                    side: THREE.DoubleSide,
                    opacity: ( Math.random() * 5 + 5 ) / 10,
                    transparent: true,
                    dithering: true,
                    visible: false,
                });
                var sphere = new THREE.Mesh(geometry, material);
                group.add(sphere);
            }
            scene.add(group);
        }
        initGeometry();
        var deg = 0;
        renderer.render(scene, camera);
        function animate() {
            requestAnimationFrame(animate);
            // group.rotation.y += 0.01;
            deg += 1;
            console.log(group.rotation);
            camera.lookAt(0, 0, 0);
            camera.position.set(200 * Math.cos(deg * Math.PI / 180), 0, 200 * Math.sin(deg * Math.PI / 180));
            renderer.render(scene, camera);   
        }

        animate();
    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson7-3.html`**

```markup


<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>半球光</title>
</head>
<body>
    <script src="./three.js"></script>
    <script>
        var clipPlane = [
            // 延yoz平面切割
            new THREE.Plane(new THREE.Vector3(1, 0, 0), 0),
            new THREE.Plane(new THREE.Vector3(0, -1, 0), 0),
            new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
        ];
        var scene = null;
        var camera = null;
        var renderer = null;
        var sphere = null;
     
        // 初始化函数
        function init () {
            // 场景
            scene = new THREE.Scene();
            // 相机
            camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 10, 1000);
            camera.position.z = 100;
            // camera.position.y = -50;
            // camera.position.y = -10;
            // 渲染器
            renderer = new THREE.WebGLRenderer();
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.localClippingEnabled = true;
            renderer.setClearColor(0xffffff);
            document.body.appendChild(renderer.domElement);
            sphere = createSphereGeometry(10);
            scene.add(sphere);
            // var light = new THREE.AmbientLight( 0x0000ff, 1 ); // soft white light
            // console.log(light.isLight)
            // scene.add( light );
            // var directionalLight = new THREE.DirectionalLight( 0xff0000, 0.5 );
            // scene.add( directionalLight );
            // directionalLight.position.set(0, 0, 1);
            // console.log(directionalLight);
            var light = new THREE.HemisphereLight( 0xff0000, 0x00ff00, 1 );
            light.position.set(-1, 0, 0);
            scene.add( light );
            animate();
        }
        //    创建球体
        function createSphereGeometry(len) {
            var group = new THREE.Group();
            // 添加几何体
            for (var i = 0; i < len; i ++) {
                // var sphereGeometry = new THREE.CylinderBufferGeometry( i / 2, i, 20, 32 );
                var sphereGeometry = new THREE.SphereBufferGeometry(i , 30, 30);
                // 添加材质
                var material = new THREE.MeshLambertMaterial({
                    color: new THREE.Color().setHSL(Math.random(), 0.5, 0.5),
                    // clipIntersection: true,
                    // clippingPlanes : clipPlane,
                    side: THREE.DoubleSide,
                    // opacity: Math.random(),
                    // transparent: true,
                });
                // 将几何体和材质结合生成网格结构
                var sphere = new THREE.Mesh(sphereGeometry, material);
                // 将网格结构放置于场景中
                group.add(sphere);
            }
            return group;
        }
        
        // var sphereGeometry = new THREE.SphereBufferGeometry(10, 30, 30);
        
        // 动画效果
        function animate() {
            requestAnimationFrame(animate)
            // camera.position.z = camera.position.z % 100 + 50;
            // camera.position.x = camera.position.x % 
            camera.rotation.y += 0.1;
            // sphere.rotation.z += 0.1;
            camera.lookAt(new THREE.Vector3(0, 0, 0));
            renderer.render(scene, camera);
        }
        
        init();
    </script>
</body>
</html>
```

## 相关资料

- [three.s.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_three.s~4d4d3c62.pptx)
- [threejs-demo1.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-demo1~88378937.pptx)
- [threejs-geometry.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-geometry~4d0867ab.pptx)
- [threejs-light.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-light~1c34eaec.pptx)
- [threejs-metrial.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-metrial~148eb003.pptx)
- [threejs-texture.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-texture~c0370b25.pptx)

---

⬅️ 上一篇：[2-three.js-几何体（二）](5-2-three.js-%E5%87%A0%E4%BD%95%E4%BD%93%EF%BC%88%E4%BA%8C%EF%BC%89.md) ｜ 下一篇：[2-threejs之材质属性使用](6-2-threejs%E4%B9%8B%E6%9D%90%E8%B4%A8%E5%B1%9E%E6%80%A7%E4%BD%BF%E7%94%A8.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
