# Buttons库
> **合集**：UI 框架与组件库 ｜ **模块**：15 Bootstrap ｜ **阅读**：约 40 分钟 ｜ **篇目**：273 / 2037


# Bootstrap 扩展库（二十九）：Buttons 库

第三方库 **Buttons**（官网地址见资料）：专门对**按钮**做 UI 扩展。Bootstrap 自带的按钮样式不多（8 个颜色），设计师设计的漂亮按钮它满足不了——Buttons 补上了：颜色、大小、形状、特效都丰富得多。页面只要用按钮都可以上这个库。

## 引入

官网点 Download 打开的是 CSS 文件，右键另存为（存到 css 文件夹），`<link>` 引入 buttons.css——里面全是预定义类（border、border-radius、background、渐变等）。后面下拉菜单交互还需要它的 **js**（官网没有下载入口，从网站源码里拿，文件用到 jQuery，所以要一起引入 jQuery 和 buttons.js）。

## 形状（6 种）

基础类是 **button**（注意不是 Bootstrap 的 btn！），必加。后缀风格与 Bootstrap 一致（基础类-修饰）：

| class | 形状 |
| --- | --- |
| （默认） | 直角矩形（点击有摁下的立体感、字色变淡） |
| button-rounded | 长形圆角 |
| button-pill | 胶囊 |
| button-square | 方形（正方形） |
| button-box | 方形圆角（圆角度数比 rounded 大，更圆滑） |
| button-circle | 圆形 |

## 尺寸与颜色

尺寸 5 种（不算默认 6 种）：**button-tiny**（微小）、**button-small**（小）、（不写 = 正常）、**button-large**（大）、**button-jumbo**（特大）、**button-giant**（巨大）。颜色：**button-primary**（蓝）、**button-action**（绿）、**button-highlight**（橘黄）、**button-caution**（红）、**button-royal**（深蓝/藏蓝）+ 默认灰。注意和 Bootstrap 的对应关系不同（红色不是 danger，是 caution）。

## 边框与 3D

- **button-border**：边框按钮（透明底 + 边框），可配颜色类和形状类（circle、box 都行）；
- **button-3d**：3D 按钮——多出一层"阴影"，点击时位置下移、阴影变小，有真实的摁下动画（button 基础类默认带 transition）；
- **button-raised**：凸起样式——传统立体按钮，点击时颜色变暗 + 四周加阴影（外亮内暗形成凹进去的视觉，美术里的光影知识）；
- **button-longshadow + 颜色类**：文字长阴影（光从左上照，影子拖向右下）。**默认颜色时不生效**（要跟颜色类）；方向只有左/右有效，**上/下没有**——别人没有的 class 不要自己瞎创造。实现原理：**text-shadow 一像素一像素叠加**（x 轴 4px、y 轴 5px 递增……叠到 85px），想要多长写多少层。**多阴影叠加影响性能**，不建议常用；
- **button-glow**：光晕效果——**呼吸灯**（一圈光一呼一吸，小米音箱那种），颜色对比越大越明显。

## 下拉菜单按钮

结构模仿 Bootstrap 的下拉/折叠面板，两部分（按钮 + 弹出内容）需要一个父级：

```html
<div class="button-dropdown" data-buttons="dropdown">
  <button class="button button-rounded button-royal button-giant">城市</button>
  <ul class="button-dropdown">
    <li class="button-dropdown-divider"><a href="#">广州</a></li>  <!-- divider 是分隔线 -->
    <li><a href="#">北京</a></li>
    <li><a href="#">上海</a></li>
  </ul>
</div>
```

- 父级固定 class **button-dropdown** + 属性 **data-buttons="dropdown"**（注意它的 data-* 值是 dropdown，不是 Bootstrap 的 toggle）；
- 交互需要 buttons.js（依赖 jQuery）；a 的 href 给正确值即可跳转。

## 按钮组

父级 **button-group** 把多个 button 包起来——拼在一起就是个**导航**的样子：

- 组里可以**再嵌下拉菜单**（按钮样式改成统一的、别带圆角）；
- 组合形状：组整体加 button-pill 变**胶囊组**（连接处是直角，只有左右两端有圆角）；button-raised 变**凸起（传统）按钮组**。

## 其他

- **堆叠按钮（通栏）**：`<a class="button button-block">`——块级、左右通栏，**移动端常见**（屏幕小，通栏按钮并不显大）；配 button-large、button-rounded、各颜色类五颜六色排一列；
- **环绕效果**：外层 **span.button-wrap** 包住按钮，形成外圈光环（圆/胶囊都行）。圆变形（上窄下宽）是因为 button 四周 margin 不一致——加 m-2 均衡后就是正圆；
- **表单按钮**：input[type=submit] 也能挂这些 class（value 写文字）；button 标签 type 可省；**a 标签同样可以**；
- **禁用**：input/button 用 **disabled 属性**；a 标签没有该属性，用 **class disabled** 实现；
- **文字样式**：button-uppercase（全大写）、button-lowercase（全小写）、button-capitalize（首字母大写）、**button-small-caps**（转大写但字号变小）。

漂亮按钮很多，按需求自选。至此 Buttons 库全部内容讲完。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

继续学习第三方的库。 那本篇，要学习的一个库叫什么？ 叫 Buttons，这个呢是它的一个网址。 这个网址记住了然后这个 Buttons ，要解释一下。
这个库，到底有啥作用？ 它到底是干嘛？ 其实，从这个名字上是不是就能够知道 Button Button Button 是不是就是按钮？ 所以说，这个库，它是专门对于按钮呢进行的一些 UI 的设置。
那都知道，就是在 Bootstrap 当中，这个 buttons 其实它已经帮去预定义了一些 class 的一些类，是不是？ 对于 buttons 呢样式进行一些修改，但是呢那个类呢其实并不多，总共呢无非也就是八个，它的颜色呢其实也是比较单调的，比较单调的。 ，而的网站当中，有的设计师呢是对于这个按钮呢设计的是非常的漂亮的。 这个时候呢 Bootstrap 呢它其实已经满足不了的需求了，那。
刚刚好，这个 buttons ，它其实就是对于 Bootstrap 当中的这个 button 样式进行了一个扩展，它有去定义了很多一些漂亮的一些样式。 那来看，来这儿看，你看这些按钮，是不是要比的 Bootstrap 当中的那些按钮要好看的多？ 而且，这个不光颜色变了，是不是大小，还有它的一个样式也都变化了。 这个就是由 buttons 这个库来完成的，完成的。
那本篇，就来讲一下这个 buttons 这个库，好不好？ 以后，但凡你的页面当中呢需要用到这个按钮，那你都可以去使用这个库了。 那使用这个库的第一步，就是需要去下载，在这儿呢有一个按钮，当你去点击的时候，它会给你去，其实它打开了一个什么？ CSS，在这儿，咱可以右击，另存为，就直接把这个文件呢给它存下来了，它就是样式。
就是预定义了很多的一些类，跟的 Bootstrap 当中呢是一模一样的，所以，这个地方呢很简单，直直接把它保存，保存完了之后，来回到这个页，回到代码当中，那在这儿，我已经把它下载了，放在了这个 CSS 的这个文件夹当中，在这儿看到吗然后第一步是干？ 是不是要把它引入进来？ 来，在这儿，通过一个 Link 这个标签，找到 CSS 下边的这个 Buttons 这个 C。 css一定要把它引入进来，所有的样式呢都在这个文件当中呢去定义。
你可以去看一下，你看这里头定义的是不是都是？ 你看 border border border 这个 bor呃 border radius ，然后呢这个还有它的一个 background 呀啊 color of site 啊等等乱七八糟。 你看其实也都是很简单的一些东西，只不过就是人家花时间了，花时间了，然后有一些渐变，看到了吧 有兴趣的，你到时候自己去翻翻这个文件，看看里头写的都有哪些东西啊那这是第一步，引入进来了。 引入进来之后，那接下来就要去使用它了。
怎么去使用？ 来，在这儿直接上代码，div 点 container，跟之前都是一样的。
## 然后来上一个行，让它离上边有一个间距
## 然后，再来上一个例，来上一个例我接下来，就来花时间挨个的把这里头的东西呢跟去讲一遍啊
那首先，先来说一下这个形状，先说一下这个形状。 那这个 buttons ，它给又定义了很多的一些形状。 你像像这种方形的、圆形的这个，在之前这个 bootstrap 当中呢是不具备的，在这儿，人家是帮已经定义了。 那怎么去使用的？
来，很简单，直接来上一个 button，它呢身上有一个默认的，或者说有一个基础的一个 class 叫什么？ 就叫 ba button。 Bootstrap 当中的那个基础的 class 是不是叫 btn ？ 那在这儿，人家是叫一个 button ，叫一个 button 来打开页面。
先来看一下，其实现在呢已经出来了，看到没有？ 出来了！ 我选中它，给上一个文字吧，咱给上一个默认形状。 给完，先来看一下，来我选中它，选中它，看，是不是 button 点点什么？
点一个 button。 那这个 button 这个 class ，你看到没有？ 是不是？ 它是在哪里？
在 buttons 点 css 当中一百行。 你看这里头，定义了一些很多的一些样式这些样式，就不说了，那也没有必要去讲它。 行，知道了，这是一个最基础的这么一个 class 就够了，够了。 行，那继续往下，这个呢是什么？
这是一个默认的形状。 我在这儿标一下吧，形状，这是一个默认的形状。
## 然后，再来 button
## 然后再点，这是一个基础的，一定要给
在之前学这个组件的时候，是不是说过每一个组件呢都会有一个自己基础的这么一个，或者说它的一个这个格式化的这么一个class，都需要去给上的啊button，然后再来继续。 它给提供了，如果说不包括这个默认的话，它其实是提供了五种形状。 那第一个形状呢是这样的button，你看它其实它这种写的这种格式呢是跟Bootstrap。 也是一模一样的，前面呢还是基础的 class 作为一个前缀，后面呢跟横杠，是不是？
## 然后，第一个呢就是一个长形的圆角，r u n d e d rounded 这个东西呢叫长形，长形圆角，长形圆角
OK，打开页面来刷新看一下。 看一下，在这儿，貌似看不出他们的一个区别，是不是？ 那注意看，你看我点击的时候，注意看上面的这条线。
## 然后在这儿我点击，很明显吧？
是不是？ 它就是一个圆角，它呢是一个什么？ 它是一个直角。 你看这些默认的一些样式，你看当去点击的时候，是不是有一个感觉是摁下去的一个立体的这么一个状态？
以及我的字体的颜色是不是也变了，变淡了吧？ 这个呢都是人家默认给定义好的，直接去使用就行了。 这是一个长形的圆角，然后呢再来。 ，再来上一个胶囊。
胶囊其实见过，胶囊的一个形状，在 Bootstrap 当中，其实是有胶囊的这个形状的。 你看这个，就是一个胶囊的形状，它其实它的后缀的这个 class ，跟原来也是一样的啊这是胶囊形状。 ，然后再来，就是一个方形，方形。 那其实这个方形，是指的是什么？
指的是。 正方形，这个形字儿一直打不出来。 方形，方形它所对应的是一个 square。 给完刷新，看到吧？
是不是就是一个方形？ 方形好，继续再来，还有方形，还有圆形，是不是圆形先不着急，还有另外一个东西，叫什么？ 叫圆角，圆角好像上面是不是就有一个圆角？ 这个地方的圆角，跟它也是不一样的。
这个圆角是什么？ 上面的叫长形圆角。 这个呢叫什么？ 方形圆角，方形圆角，看一下它的效果，刷新一下，是不是一个正方形？
## 然后，把四圈的圆，四圈的角给它变成了一个圆角，而且，这个圆角它的一个度数肯定要比这个圆角的度数要大，看到吧？
你看这个肯定圆滑一点，这是圆角，圆角完之后，再来上一个圆形，圆形，圆形对应的是 circle。 这个删掉，删掉，在这儿，刷新一下，原型是不是就出来了？ 好嘞，这个呢就是 buttons 给所定义的五种，不包括默认的话，就是一个五种的一个形状，包括默认的话就是六种形状，六种形状。 行，形状呢这一块，就说到这儿，然后呢继续往下，再来说一下这个尺寸以及这个颜色。
那这个尺寸跟颜色，它倒是定义的挺多的。 你看到没有？ 你看一二三四五五种，是不是？
## 然后，不算的默认的，算默认就是一个六种，人家也是一个灰色，你看到吗？
## 然后，形状是不是它的一个大小？
你看是不一样？ 六种颜色，六种形状大小，挨个儿来演示一下。 来，在这儿来上一个 div div，肉来上一行，然后以及再让它离上边有一个间距 mt 杠五啊往里头进 go，然后呢就是一个 button，它有一个默认的 class，就是一个 button 了啊 button。
## 然后就写的跟人家是一模一样的，就来上一个 go，行不行那首先先来上一个什么？
微小尺寸，微小尺寸。 那这个微小尺寸，它有一个什么？ 有一个自己所对应的一个 class，这样我先把那个什么给它写下来，用五个形状，button rounded。 一二三四五，然后这是胶囊，这是方形，这是圆角，这是圆形，圆形？
还缺了一个默认的，缺了一个默认的，默认的就是正方形，啥也没有。 先来看一下，在这儿来刷新，好，上边跟上边呢是不是一样的，一样的？
## 然后接下来，这个地方，要的是什么？
微小尺寸。 微小尺寸，然后以及这个颜色，是一个默认颜色，默认颜色，好吧？ 它默认颜色，其实就是一个什么？ 灰色，灰色啊！
那这个微小尺寸它所对应的一个 class 叫什么？ 叫 button，这样，button 杠什么？ 杠 tiny，好，这个呢就是微小尺寸所对应的一个 class。 给完之后，我刷新。
很明显，是不是？ 你看它们是不是就变小了？ 变小了啊这个呢是微小尺寸，然后呢继续往下再来，再来，然后呢就是一个小尺寸了，小尺寸。
## 然后这个小尺寸，在这儿，咱给它换一个，换一个什么？
换一个颜色，换成什么颜色？ 换成这个蓝色背景，蓝色背景啊那这个小尺寸它所对应的一个 class 是什么？ 是这个的。 这儿的值换成一个 small，给完之后，来刷新一下。
这儿 mt五去掉，不要。 来刷新，你看这个尺寸是不是很明显要比它要大了吧？ 要大了，大了之后，接着呢就是这个颜色，颜色我要改一下。 那这个颜色，来 button 杠什么？
蓝色的背景呢是这个 primary。 其实这 class ，在的 Bootstrap 当中，它是有定义的，它是有定义的，知道吧蓝色，就是一个蓝色。 ，点错了，这是一个蓝色。 行，蓝色过了，这是小尺寸，一个呢是 small，另外一个呢是这个 prim prim primary 啊小尺寸，来继续往下吧。
再往下，在这儿呢要给上一个什么？ 正常尺寸啦。 正常尺寸，正常尺寸，这个尺寸呢不改，但是颜色我要换一下。 这个颜色呢换成一个绿色，绿色就行了。
那正常尺寸的话，那这块儿的一个 small 是不是就应该删掉它？ 来看一下，这个呢就是一个正常的尺寸。
## 然后正常的尺寸，这个颜色要换成绿色
绿色的话是 action，看走。 当然这个呢也严格意义上来讲应该是什么绿？ 是不是啊这个颜色咱这块呢就不懂了。 ，所以说呢就统一的就是一个绿色就行了啊绿色。
正常的尺寸，正常的尺寸，你不需要去给任何尺寸相关的 class，尺寸相关的 class然后正常尺寸有了之后，接下来是不是就是开始往大的变了？ 那就变成一个大尺寸，大尺寸，大尺寸的话，我把它的颜色变成一个黄色，黄色。 那这个大大尺寸的话，需要去来上一个 button， button 杠什么？ 杠杠这个 large。
其实这个值是不是也见过？ 也见过吧，在 Bootstrap 当中呢就有你看是不是尺寸变大了？ 变大，然后，这个颜色这个 action 就要变了，变成什么？ 变成黄色，黄色是这个 highlight给完刷新，好，它其实是一个橘黄色，好，橘黄色。
行，这个不重要，这是大尺寸。 颜色的背景呢是一个橘黄色，highlight大尺寸呢对应的是这个。
## 然后呢再来往下，那关于这个大尺寸，它其实帮定义了总共有三个，还有一个什么？
还有一个特大尺寸，特大尺寸。 那这个特大尺寸，也是这个class的名字不一样，这个名字呢叫什么？ 叫这个JJ U MB OJ U MB O。 给完来刷新。
你看是不是很明显就比上边要大了吧？
## 然后这个颜色，给它换成一个红色，红色背景
红色，其实在 Bootstrap 当中，是不是就是一个 danger ？ 但是，在这个地方，它就不是一个 danger 了，它是什么？ 它是这个 caution。 来，给完刷新，变成红色了吧？
这是特大尺寸，对应的一个 class 呢是这个，然后，红色对应的 class 呢是这个。 剩这个，是指的是它的一个形状，这是特大尺寸。 那接下来，还有什么？ 还有巨大尺寸。
你看看，巨大，巨大尺寸，巨大尺寸？ ，这个颜色呢是一个什么？ 是一个深蓝色，深蓝色。 那这个巨大，巨大，应该是变成一个什么？
变成一个 G I A NT 好。 这个呢就是一个巨大，来刷新，好大了，大了之后颜色应该变成什么？ 变成 royal 这个，来刷新，这是这个蓝其实应该是有一个专业的名词儿，好像是叫什么？ 藏蓝吧，好像是这个蓝色。
搞设计的应该你都知道。 我在这儿呢就不再班门弄斧了。 行，那这个呢就是关于 buttons 它里头所定义的尺寸以及。 这个背景的颜色，背景的颜色，好吧，那继续往下看了，继续往下看。
那看一下人家的网站。 那上面演示的就是这一坨这一坨东西。
## 然后接下来，说一下这个边框，边框，边框按钮
那这个边框，其实有的时候按钮是不是也是需要去有的？ ，在 Bootstrap 当中，是不是定义了一个什么？ Outline ，那个东西呢就是一个边框的按钮。 ，肉来上一行。
列这一块儿，我就需要让它离上边有间距了啊然后往里头进。 Button，默认的，还是给上一个Go，给上一个Go。
## 然后先来看一下，先来看一下它的样子啊
刷新一下，这个呢就是一个默认的一个样子，默认的一个样子。
## 然后往里头去添添什么？
## 首先，我让它先变成一个圆吧，circle变成一个圆
## 然后再来，就是让它变得大一点
变得大一点，来看一下，刷新变得大一点，C I RC LE，来刷新，西变成圆了。 让然后，它变了大一点了，大一点之后，我要让它有上一个边框，那就是一个 button border，来给刷新，你看它是不是就变成了一个边框了？
## 然后这个颜色，你可以去改一下，比如说改成这个颜色，来刷新走，你看
边框是不是就是这个颜色？ 就是这个颜色啊这个呢就是关于它的一个边框。
## 然后，再来，比如说，我换成一个别的类型，box，box呢是一个来圆圆角的这种正方形的一个圆角，是不是方形圆角？
你看也是OK的，也是OK的。
## 然后再来，行了吧？
这个就这个就够了。 行，那就它了，就不再来了。 边框，记住，边框呢其实就是一个button杠border。 非常的简单，然后往下，往下有好玩的，好玩的是什么？
这个三D的按钮，三D的这个按钮，三D按钮，好，三D按钮，div点肉，mt杠五列，往里头进列来，三D的按钮，button还是一样的。
## 首先，我先把这个go
总共有一二三四五，好，总共有六个？ 六个之后，在这儿button杠杠什么？ 得挨个来写。 我先随便打。
## 第一个 · 就是一个哎
本身要复制，算了，敲一遍吧，敲一遍吧 round it，然后pill square box circle。 来，总共这是六个类型，六个类型，六个类型。 行，六个类型出来了之后，在它的身上去实现一个三D的这么一个按钮。
那这个三D的这个按钮，它有一个class叫什么？ 叫这个 button杠杠什么？ 杠三D杠三D。 你给完之后，下面分析，刷新一下，它其实是不是多出来了一个，貌似是一个阴影的一个东西？
你看上去是不是有立体的感觉了？ 而且，你看你点击的时候，你有没有发现它其实是有一个动画的一个效果？ 其实，这个 button ，它默认就会带了一个什么？ 带了一个 transition，带了一个 transition 。
这个 button button，你看看在它的身上，是不是有 transition ？ 看到吗？ transition ，这是人家默认的，默认的。 你看，其实在这儿，咱在这儿还没有，没有那没有就算了。
那从这儿是不是就能够看出来，当你去点击的时候，其实这个东西，感觉是摁下去了，它其实就是一个位置的一个移动，往下移动了，然后以及那个阴影，是不是就变小了？ 这样看上去是不是就？ 就是一个很逼真的这么一个摁下去的一个效果，好，就是这个。 ，然后再来就是它身上的这个颜色，也可以给它改一下，改一下。
怎么去改？ 比如说我从这儿开始吧，button，然后杠杠什么？ ，杠这个，杠这个。 它呢其实是一个蓝色，是不是？
这个东西呢是一个长形的这么一个圆角的一个蓝，然后这个呢是绿色。
## 然后这个，这个呢是黄色长方形呢是一个黄色，呃再来，这个呢是红色，再来，这是不是最后呢那个深蓝色？
我刷新一下，变了吧？ 变了！ 他们都能够，非常简单的就应用到这个按钮身上了。 所以说，你看这个按钮看起来是不是就漂亮多了？
漂亮多了！ 这个呢就是一个三D的按钮，三D的按钮。 ，然后继续往下，它还有别的样式。
## 接下来呢要说的是一个什么？
凸起样式的按钮，凸起样式。 那凸起样式呢就是这个样子，看到吗？ 就是像一个真正的这么一个按钮了。 一般情况下，在最早的时候，对于按钮的概念是不是就是这个样子，长得是不是就是这个德性啊这个呢就叫什么凸起样式的按钮？
来，一样的肉。 mt杠五扣，but but，这样吧，我复制一下吧，咱不浪费时间了，复制一下。 ，错了，复制一下啊然后在这儿，这个凸起样式的按钮，它其实就是也是一个class，跟这个三D是一样的，咱把它改了就行了。 改成什么？
改成这个，s。 DD 好，改成这个，给完之后，立立马就能够有效果了。 来刷新一下，你看到没有？ 是不是效果就出来了？
## 然后，当我去点击的时候，它其实也是有一个什么，就是感觉点下去、点进去的这么一个效果
其实就是说把颜色变暗了，变暗了，然后呢四周又加了一个阴影，你就看上去，因为你看，看见一个东西凹进去，它其实就是说光从外边照，那里边是不是就是比较暗？ 颜色。 外边的颜色比较亮，里头的颜色比较暗，这样画就形成了一个什么的凹进去的一个效果了？ 这个，其实是什么美术当中的一些知识点啊就不扯了，继续往下吧，继续往下，继续往下，再来，就是一个长阴影了。
长阴影的这个东西，其实在他这他并没有做出来这个效果，没有做出来没有关系。 我在这儿去写出来这个效果就行了。 那我就不不再去写了，直接复制了长阴影。 那长阴影这个到底是咋回事？
它其实指的是文本，知道吧？ 指的是文本，给文本呢来了一个阴影，来了一个阴影。 不过，这个东西，默认情况下它是不生效的，它是不生效的。 下面分析，就是它也是一个class，把这个class呢改一下就行了，改成什么？
改成这个button- long shadow，l o n g long shadow，然后？ 这个阴影，它是有颜色的。 后边跟的就是这个阴影，它的一个颜色。 来刷新一下，看看你看到没有？
现在，这个文本你看它身上是不是就会有这么一个尾巴似的？ 感觉有有一盏灯，或者说太阳光是从左上角的那个左上角照的下来，对着它照下来了。 所以说，它的影子是不是就拉的非常的长，往右下角跑去了？ 你看这个默认的，它是不是没有效果？
好吧，你想用的话就避免使用默认的。
## 然后这个颜色不是这个颜色，这个方向呢也是可以去修改的
我往左边走，来刷新，你看往左边走了。
## 然后可能会有会天真的认为，那我要让它往上走，有没有刷新一下没有
那要是往下呢来再来刷新一下，它是没有的。 所以在这儿，一定要记住，不要自己给人家去创造 class，人有的话就有，没有的话你不能给人瞎写。 ，那让它往右，往右吧。 一般情况下都是在右边。
拖了一个长长的尾巴，这个呢就是一个长阴影。 那这个长阴影知道怎么做出来了吗？ 这个东西怎么做出来？ 它其实，来看，就是用 box shadow 不断的去叠加，不断的去叠加。
你看到没有？ 不，这是文本，就是一个 text shadow，不是 box shadow 。 看，不断的去叠加，就是你看它，它是一像素一像素在这走，是不是？ x 轴，你看每一次，你看在这儿，是不是？
x 轴是四像素，y 轴是五像素，不是四像素。
## 然后接下来，就是五像素，五像素，也就是挪了一像素，这样一个
叠在一起，你想要多长，你写多少个就行了。 它其实是走了八十五个像素，八十五个像素，八十五个像素。 其实很简单这些东西。 但是，这个东西，其实在我不知道有没有有没有就是听过。
其实这个关于这个阴影这个东西，它叠加多了对性能是有一些影响的。 所以说，还不是特别建议去使用这种多阴影，多阴影。 行，那为了实现某一个效。 效果也豁出去了，行吧，长阴影，长阴影。
## 然后，继续往下看，它下边是什么？
是一个光晕的这么一个效果。 这个效果，挺好看的，就是那个呼吸灯，呼吸灯，知道吗？ ，一呼一吸，一呼一吸，很多的一些那个硬件设备当中，你像小米的那个什么，音箱？ 音箱上头都会带那个呼吸灯，很多的。
以后注意一下就知道了。 那这个呼吸灯，其实就是一个什么，光晕的这么一个效果。
## 然后这个光晕的效果，也是一样的，在这儿，只需要去修改一个 class 就行了
改完，下面分析，来刷新，走着。 你看，默认的是不是？ 它比较明显，因为它的颜色跟自己的颜色这个对对比，反差比较大，你看上去是非常的明显的。 其实其他的也都有。
来，你注意看这个Go最后的一个，来，你看它的一周，你看有没有，是不是也在发光？ 这个就叫什么？ 就叫呼吸灯，呼吸灯的一个效果，就跟人在睡觉的时候，一呼一吸，一呼一吸是很明显的这个呢就是发光啊光晕效果。 那继续往下吧，继续往下再来，继续往下呢就是一个带下拉菜单的这个按钮了。
那这个功能，在它这儿是没有实现的，没有实现的，也没有关系，我把它实现了就行了。 来下拉菜单的按钮，下拉菜单。 那这个下拉菜单这一块，如何去实现的？ 如何去实现？
它有点像什么？ 像的那个。 原来在讲那个 Bootstrap 当中的那个组件的时候，是不是说过有一个折叠面板？ 折叠面板，它其实跟那个非常的像，而且，它其实写的时候，也是模仿人家 Bootstrap 的那种结构去写的。
来，怎么写？ div 点 row，上边给上一个 mt 杠五往里头进，就是一个列了一个扣啊然后，再来就是它需要有一个父级去包裹住它，因为下拉菜单，你看它是不是由两个部分组成？
## 第一个 · 就是
点击的按钮，第二个要弹出的内容，这两个东西，你需要去有一个父级，这个父级，它身上有一个固定的 class 叫 button-杠 drop-down， drop-down，似曾相识吧？ 在讲下拉菜单、折叠面板的时候，是不是也是用的 drop-down？ drop-down ？
## 然后，不要忘了它的身上还有一个 data-杠，那这个 data-杠，跟 Bootstrap 当中的 data-杠是不一样的，那个 data-杠是不是 tag？
那它的并不是。 Buttons,然后它的值是什么？ Drop down, drop down.好，写到这儿，然后是不是就会有疑问？ 那你的这个data杠的这个东西？
它肯定是需要跟JS进行一个交互。 那你的JS？ 你的JS？ ，所以说不要忘了。
JS，在这儿我已经下载了，已经下载了。 它的这个文档，其实说实话写的真是太太low了。 它就是。 完全这些里头所有的一些 class 怎么去用，都是我在这试出来了。
它并没有一个文档，它仅仅是给了一些效果，给了一些效果。 那么好，然后，这个 js ，在这儿，你是没有地方去下载的，没有地方下载的，怎么办？ 我是通过它的网网站查看它的一个源码，把它拿下来了，拿下来放在了这个 js 当中，就是一个 buttons 点 js。 那这个 js ，可以把它引入进来，引入进来，关掉它。
放到哪里？ 放到这儿，我先放，就是 JS 下边的 button buttons buttons 点 JS，对，就是这个啊那为什么要放到这个地方？ 是因为这个文件当中，这个文件当中，你可以去看一下，就是它的里头呢会去用到了什么？ 用到了的这个到了符。
那这个到了符，其实是啥？ 是不是区块链当中的一些东西啊jQuery 当中的一些东西，它这个文件里头的代码也不多，你仔细去看一下，也是能够看得懂的，也是能够看得懂的啊我把它关掉，关掉。
## 然后，那既然你需要去用到这个 jQuery 的话，那你看是不是先要引入这个 jQuery ？
所以，我放到这里的原因就是因为它需要去用到这个 jQuery 啊，详细的内容你自己去看，自己去看。 那在这儿，给完这个 JS 文件之后，你看它就能够有交互了。 有了交互之后，接着往里边去进，往里边去进。
## 首先是不是就是一个 button ？
button，这个 button ，改一下它的样子， button rounded，变成一个长形的圆角，然后以及 button 给上一个颜色，这个颜色呢是深蓝色，深蓝色。 以及，我要让它变得大一点。 button杠变成一个巨大的一个按钮，g i a n t好，g i a n t好，变成一个巨大的按钮。 那这个按钮，显示的内容呢是城市两个字儿。
给完在这个地方来看刷新，是不是特别大的这么一个按钮？ 城市就有了。 那这个下拉菜单怎么出来了？ 点击就能出来了。
但是现在，下拉菜单的内容呢要放在一个ul这个标签身上，它身上也会有一个固定的class叫什么？ 叫 Button down, drop, D R O P, drop down. 然后再来 down list, 放在这个里头！ 一定要记住，这是它的一个固定的 class。 往里头是不是就是 LI 这个标签？
A 标签？ A 标签？ 放内容：北京，一二三，上海，广州，广州啊那这个广州？ 还可以给它来上一个 class。
就是给谁它的一个父级来上这么一个 class 叫 button，然后 t t o n 杠杠什么？ drop down 再杠杠什么？ 杠 d i v i d e r给完那这个呢到底啥意思？ 其实，这个呢就是那条分隔线。
在讲那个下拉列表的时候，是不是有讲过呀它呢是不是也是有一个 d i v i d e r？ 这个东西，来刷新一下，看看。 当我去点击，看到没有？ 现在，是不是就出来了？
在广东的广州的上面，是不是有一条线？ 这条线，就是由谁来决定？ 就是由这个 class 决定的。 那你看，当我去点击的时候，是不是就有了？
那这个地方，你看可以选的，可以选的。 你想让它跳转的话，你在这儿，给上 a 标签的 href 里头给上正确的值，它就能够跳转了。 这个就是带下拉菜单的这个按钮。 你看到这个结构，是不是跟的折叠面板的那个结构呢差不多？
很类似，很类似啊下拉菜单这块，就过了，继续往下吧，继续往下。
## 然后接下来咱要说的是什么？
是这个按钮组，按钮组，按钮组。 一听这个词儿，就是模仿人家 Bootstrap。 Bootstrap 当中，是不是有这个列表组？ 你看，就是一个组，表单组这些东西呢都是一样的。
那这个按钮组，来看一下都有哪些东西。 div 点肉，它呢是可以把这个按钮，放在一起。 其实把按钮拼在了一起，其实就是什么？ 就是一个导航了。
跟导航的样子长得是不是都一样？ 所以，这个按钮组看上去其实就是一个导航。 div 点肉，肉有了。 让上边有个距离。
div 点扣，扣。
## 然后，这个按钮组它需要有一个负极，是不是？
组吗？ 就需要有一个父级把它们全部包起来，叫什么？ 叫 button 杠 group，就是一个，这是按钮，这是组的意思，群组的意思，按钮组这是一个固定的。 来，咱放上几个 button，这个里头，写一个什么？
写一个首页，咱写上一个简单的导航。 关于这个呢是联系，联系给它的身上去添加一些 class。 ，添什么class？ 添上一样的，添上一个颜色就够了。
button，杠，这个好，给完，在这儿刷新，来刷新，看到吗？ 这个东西，是不是就出来了？ 稍等一下，我给这个body啊样式，给body身上添加一个padding bottom，这是一千px，刷新上来。 那看是不是这个？
就是一个什么？ 按钮组。 那它长得像不像导航？ 就是一个就是一个导航，就是一个导航？
这是第一个按钮组。
## 然后，在这个按钮组当中，还是可以继续添加一个什么？
添加刚才所写的这个下拉菜单，这个东西呢也是可以填进去的。 怎么填？ 就直接在这个后边去写就行了。 看一下，刷新。
当然，这个按钮的样式需要去改一下，它不能是一个带圆角的了，要保持一致。 这个颜色要变成跟人家也一样的，你也不要那么大了，正常。 刷新，尝试点击，出来了吧？ 出来了吧可以。
这是在的按钮组当中，咱去添加了一个下拉的菜单。
## 然后这个按钮组，咱还可以再去变一下其他的样子，变换一下
变换一下这个 MP 杠五去掉，去掉，然后这个下拉菜单我也删掉它。 删掉之后，就是，我的按钮是不是它可以有很多个形状？ 那这些形状，也是能够组合在一起的。 组合在一起，其实跟 Bootstrap 当中呢也是一样的。
还记不记得之前讲的那些组？ 比如说的列表组放在一起的话，那它是不是说你要是圆角的话，那中间人家并不是一个圆角，连接处是不是就是一个直角？ 而 这个按钮，也具备这个特征。 那比方说，现在让它变了，button杠什么？
pill，这个是不是就变成胶囊了？ 变成胶囊了。 变完之后，刷新，你看到吗？ 中间有任何的圆角吗？
没有吧？ 把这个颜色也改一下，改成这个颜色。 走，刷新，绿色的，它们之间是不是很和谐？ 放在一起，只有左边跟右边才有这个圆角。
这个是胶囊式的按钮组，然后还有另外一种形式，就是凸起样式的那个按钮组，也就是比较传统的那种。 比较传统的那种，是把这儿变一下，这个这个，这个这样吧，我把它删换了，把它换换成什么？ 换成这个 R AI SE D。 这个是比较传统的，然后这个颜色，我需要去换一下，换成这个，再来刷新一下，刷新一下。
这个颜色跟上面的颜色是不是一样了？ 一样了，一样了。 再换成，一下又想不起来了，然后找一个，找一个这个吧。 刷新走，变成这种黄色的这种形状了。
那你看，这个呢是不是就是之前所经常能够见到的这种比较传统的这种？ 它其实就是一个凸起来的这么一个这么一个颜色不这个形状，这是凸起样式的这个按钮组那关于这个按钮组，就说到这儿三个，到时候自己去选择。 继续往下看，再来是什么？ 是这个堆叠的按钮，堆叠的按钮。
堆叠的按钮，其实也就是一个通栏级别的这种按钮。 像这种按钮，在移动端当中呢是经常会使用的。 ，可能在的这个PC上，你说从左到右来上一个这么大一长条，看上去是不是非常的丑，很难看？ 但是，在移动端当中，在手机当中你去浏览网站的时候，它是经常会出现这种样式的，因为在移动设备当中，屏幕毕竟非常之小，把按钮给它。
左右通栏，它看上去也不大，你知道吧那这个 buttons ，也提供了这个堆叠的这种通栏的按钮。 来看一下，row m t 杠五。 ，这个地方我换一种形式，一直都在用这个什么？ button 这个标签，现在我使用 a 标签可以吗？
也是 OK 的，也是 OK 的啊a 标签，然后，它里头呢是 go go，再来就是 class。 Button, one, two, three, four, five. Good enough, enough. Look, refresh. A tag. Ah, now I want to make it a column. What to do? Just a class button bar. What? Block. Make it a block-level element. Come on, see if it changes. Uh, now they're too close. I make it mt bar one. Come on, the distance is not pulled apart. Then I make it bigger. Button杠 large，好走变大了，变大了，变大了。
这个呢就是一个通栏的这么一个按钮了，通栏的一个按钮。
## 然后如果说我想再让它变成圆角，button杠 rounded，好改完来走着，有细微的变化，不仔细看的话看不出来
你到时候自己去看。
## 然后再来就是把它们的颜色改一下吧，我就挨个来改吧
button杠这个颜色，再这个颜色，再来这个颜色，再来这个颜色，这个颜色，改完刷新，五颜六色，看上去。 非常的漂亮，这个呢就是通蓝的这种堆叠的按钮，堆叠的按钮继续往下说，继续往下，就是这个额外的一个环绕的效果，额外的一个环绕的效果，这个东西呢就是它其实也是更像什么？ 更像传统的那种按钮了，传统那种按钮。 来写一下吧，DIV，它用的不是特别的多，感觉，DIV 点肉 MT 杠五，DIV 点。
Cool.好，来，首先，它需要有一个负极，这个 span，它身上有一 class 叫什么？ 叫 button wrap，因为额外的一个环绕效果，你其实就是说这个圆，是不是很容易就能够实现？
## 然后就是最外边的这一圈儿，那这一圈，咱是通过这个 class 来实现的，这是人家帮预定义好的
再往里头进，就是一个 button button。 那这个 button ，比如说给上一个 button。 杠什么？ circle，你要把它变成一个圆，要不然的话你看不出来效果。
刷新，有没有？ 有了。 但是貌似这个东西，有一些好像不对，是不是？ 是上面窄一些，下边高一点，好像有点变形了。
这是什么原因？ 这是由于现在这个 button ，它里头的这个间距，现在不一样，也就是上下左右四个间距呢是不同的。 把它变成相同就 OK 了。 怎么变？
给这个button，给上来上一个m杠二，m杠二，来再来看刷新，这个时候你看是不是就圆了？ 四周的这个margin值一样的话，那它们的间距都是一模一样的，它就是一个圆了啊这个就是一个什么？ 就是一个什么？ 这个额外的环绕效果的这种圆。
那再来上一个吧，再来上一个，然后这个颜色你是可以去修改的，比如说在里头这个。 实心的那个圆是不是？ 我把它变成这个蓝色，再来看刷新出来了吧？ 出来！
这个呢是不是要比那个好看？ 你是可以去点击的，点击，然后再来，还有就是，还可以把它变成其他的一个形状，并不一定说就是只能是圆，还可以把它变成胶囊式，胶囊式。 来刷新，是不是就变成一个胶囊式了？ ，再来一个，再来一个那个灰色，跟它对称。
刷新，看到了吧你看这是一个实心的一个圆，然后呢后边跟的是什么？ 跟的是这个胶囊式的，胶囊式的这个呢是关于额外的一个环绕的效果。
## 然后呢继续往下看，再继续呢就是表单的这种按钮了，表单形式的这种按钮
那表单形式的这种按钮其实也没什么可说的。 ，就打不出来了，死也打不出来了。 MT 杠五 DIV 点，co 好，那这个表单的这个按钮，是可以通过这个 input 去实现它的 input ，给上一个比如说 submit submit 提交的这个按钮，然后再来就直接给它身上去添加 class 就行了，就是那些 class，比如说变成一个 pill，然后再来颜色。 还有，不要忘了，就是它有一个 value，这个 value ， go。
那你在这儿，走。 这个就是 input 类型的这种 button。
## 然后，跟它说，跟它所对应的不就是一直在使用的这个 button 吗？
button 这个 button ，你可以给 type，也可以不给 type。 不给的话，它默认就是一个什么？ 就是一个，关掉它有了。 行，来瞅一眼。
刷新，你看这儿，给上这个内容，它没有歪了。 Go，刷新。 有文字，它们就能够垂直居中对齐了； 没有文字的话，它们是没有办法对齐的啊这个呢是一个是 input，然后另外一个呢就是一个 button，就是一个 button 。 ，好，那其实还有另外一个东西是什么？
是 a 标签。 A标签也是可以的，class button-杠 p u l a这里头给上一个 go，看一下，刷新？ 也是OK的，也是OK的。
## 然后另外就是说这些东西，它们也是可以被禁止的
的按钮在Bootstrap当中，是不是有说过按钮呢是可以有一个禁止使用的这么一个状态？ 那这种状态，就是对于这个 input ，以及这个 button ，它身上是一条属性来决定它的，叫什么？ 叫 disabled，是不是这个东西？ 给两个都加上，加上再来看，刷新一下，你看它现在，是不是就是一个什么？
被禁用的这么一个状态？ 那这个 a 标签，要注意，它也是有这个禁用的一个状态，只不过，它是通过什么？ 通过 class 来实现的。 刷新一下，你看是不是一样的因为这个 a 标签身上，它没有这个属性。
它只能通过 class 去实现的。 其实，在 Bootstrap 当中，有说过，这个特征这个呢就是关于这个表单的按钮，表单的按钮继续，然后到最后了就是文字的样式，各种文字的样式，文字的样式。 那文字的样式，来写一下，它总共就是定义了有三种吧，三种 row。 往里头进就是一个扣了扣啊扣，然后它总共啊总共有四种文字的这个样式。
来，这个文字的样式，就通过一个 a 标签去实现它。 class class 呢 button button 。 那第一个第一个我先给个颜色 button 杠这个，然后第一个呢是什么？ 就是把文字变成一个大写，变成一个大写。
其实这些东西，在 CSS 当中，是不是有？ 讲过，Bootstrap当中呢也有预定义的一些class。 在讲那个文本内容的时候呢有说过，但是，在这个buttons当中，人家更直接也定义了。 定义咱就说一下，那变成一个大写就是一个button杠杠什么的upper case，upper case。
OK，现在，我在这个a标签当中呢放上一顿小写，给完之后，在这儿呢注意看，刷新一下。 你看这个，是不是它自动帮转成了一个大写了？ 转成一个大写了，这是转大写，然后那对应的是不是就转小写了？ 转小写是 lowercase lowercase，这儿改成大写，刷新变成小写了，很简单吧？
## 然后再来就是首字符首字母
大写首字母大写的话，这是 CA P IT A LI Z E，好像是这个。 来看一下，目前这个 C ，它并不是一个大写，它是一个小写。 那最终效果刷新，它是不是就变成了一个大写了？ ，转大写，然后再来最后一个，最后一个，也是用来转什么的？
转大写的。 我在这标一下吧。 转大写，因为它的文档当中呢确实没有写。 转小写，首字母转大写，然后咱这个是啥？
就是转大写，但字号会变小，字号会变小，它的值是它的值是。 杠 small，然后再杠 caps，是这个。
## 然后在这儿，small caps
现在呢都是一个小写。 那来注意看，刷新一下它是不是就变成一个大写了？ 都变成大写了。 但是这个字儿，你跟它去对比，眼睛是不是很能够直观的就能够看出来区别？
它肯定要大，它肯定要小。 这个就是最后一个转大写，然后但是字号。 会变小，好吧？ 那学到这儿，就算是把 buttons 当中的所有的内容跟讲完了。
这里头你看有一些特别漂亮的一些按钮，是不是？ 当你去用的时候，根据你的需求自行的去选择。 那的本篇就说到这里。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-bootstrap-master/frontend-bootstrap-master/29-Buttons库/css/buttons.css`**（共 251 行，截取前 250 行）

```css
/*! @license
*
* Buttons
* Copyright 2012-2014 Alex Wolfe and Rob Levin
*
* Licensed under the Apache License, Version 2.0 (the "License");
* you may not use this file except in compliance with the License.
* You may obtain a copy of the License at
*
*        http://www.apache.org/licenses/LICENSE-2.0
*
* Unless required by applicable law or agreed to in writing, software
* distributed under the License is distributed on an "AS IS" BASIS,
* WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
* See the License for the specific language governing permissions and
* limitations under the License.
*/
/*
* Compass (optional)
*
* We recommend the use of autoprefixer instead of Compass
* when using buttons. However, buttons does support Compass.
* simply change $ubtn-use-compass to true and uncomment the
* @import 'compass' code below to use Compass.
*/
/*
* Required Files
*
* These files include the variables and options
* and base css styles that are required to generate buttons.
*/
/*
* $ubtn prefix (reserved)
*
* This prefix stands for Unicorn Button - ubtn
* We provide a prefix to the Sass Variables to
* prevent namespace collisions that could occur if
* you import buttons as part of your Sass build process.
* We kindly ask you not to use the prefix $ubtn in your project
* in order to avoid possilbe name conflicts. Thanks!
*/
/*
* Button Namespace (ex .button or .btn)
*
*/
/*
* Button Defaults
*
* Some default settings that are used throughout the button library.
* Changes to these settings will be picked up by all of the other modules.
* The colors used here are the default colors for the base button (gray).
* The font size and height are used to set the base size for the buttons.
* The size values will be used to calculate the larger and smaller button sizes.
*/
/*
* Button Colors
*
* $ubtn-colors is used to generate the different button colors.
* Edit or add colors to the list below and recompile.
* Each block contains the (name, background, color)
* The class is generated using the name: (ex .button-primary)
*/
/*
* Button Shapes
*
* $ubtn-shapes is used to generate the different button shapes.
* Edit or add shapes to the list below and recompile.
* Each block contains the (name, border-radius).
* The class is generated using the name: (ex .button-square).
*/
/*
* Button Sizes
*
* $ubtn-sizes is used to generate the different button sizes.
* Edit or add colors to the list below and recompile.
* Each block contains the (name, size multiplier).
* The class is generated using the name: (ex .button-giant).
*/
/*
* Color Mixin
*
* Iterates through the list of colors and creates
*
*/
/*
* No Animation
*
* Sets animation property to none
*/
/*
* Clearfix
*
* Clears floats inside the container
*/
/*
* Base Button Style
*
* The default values for the .button class
*/
.button {
  color: #666;
  background-color: #EEE;
  border-color: #EEE;
  font-weight: 300;
  font-size: 16px;
  font-family: "Helvetica Neue Light", "Helvetica Neue", Helvetica, Arial, "Lucida Grande", sans-serif;
  text-decoration: none;
  text-align: center;
  line-height: 40px;
  height: 40px;
  padding: 0 40px;
  margin: 0;
  display: inline-block;
  appearance: none;
  cursor: pointer;
  border: none;
  -webkit-box-sizing: border-box;
     -moz-box-sizing: border-box;
          box-sizing: border-box;
  -webkit-transition-property: all;
          transition-property: all;
  -webkit-transition-duration: .3s;
          transition-duration: .3s;
  /*
  * Disabled State
  *
  * The disabled state uses the class .disabled, is-disabled,
  * and the form attribute disabled="disabled".
  * The use of !important is only added because this is a state
  * that must be applied to all buttons when in a disabled state.
  */ }
  .button:visited {
    color: #666; }
  .button:hover, .button:focus {
    background-color: #f6f6f6;
    text-decoration: none;
    outline: none; }
  .button:active, .button.active, .button.is-active {
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.3);
    text-decoration: none;
    background-color: #eeeeee;
    border-color: #cfcfcf;
    color: #d4d4d4;
    -webkit-transition-duration: 0s;
            transition-duration: 0s;
    -webkit-box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.2);
            box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.2); }
  .button.disabled, .button.is-disabled, .button:disabled {
    top: 0 !important;
    background: #EEE !important;
    border: 1px solid #DDD !important;
    text-shadow: 0 1px 1px white !important;
    color: #CCC !important;
    cursor: default !important;
    appearance: none !important;
    -webkit-box-shadow: none !important;
            box-shadow: none !important;
    opacity: .8 !important; }

/*
* Base Button Tyography
*
*/
.button-uppercase {
  text-transform: uppercase; }

.button-lowercase {
  text-transform: lowercase; }

.button-capitalize {
  text-transform: capitalize; }

.button-small-caps {
  font-variant: small-caps; }

.button-icon-txt-large {
  font-size: 36px !important; }

/*
* Base padding
*
*/
.button-width-small {
  padding: 0 10px !important; }

/*
* Base Colors
*
* Create colors for buttons
* (.button-primary, .button-secondary, etc.)
*/
.button-primary,
.button-primary-flat {
  background-color: #1B9AF7;
  border-color: #1B9AF7;
  color: #FFF; }
  .button-primary:visited,
  .button-primary-flat:visited {
    color: #FFF; }
  .button-primary:hover, .button-primary:focus,
  .button-primary-flat:hover,
  .button-primary-flat:focus {
    background-color: #4cb0f9;
    border-color: #4cb0f9;
    color: #FFF; }
  .button-primary:active, .button-primary.active, .button-primary.is-active,
  .button-primary-flat:active,
  .button-primary-flat.active,
  .button-primary-flat.is-active {
    background-color: #2798eb;
    border-color: #2798eb;
    color: #0880d7; }

.button-plain,
.button-plain-flat {
  background-color: #FFF;
  border-color: #FFF;
  color: #1B9AF7; }
  .button-plain:visited,
  .button-plain-flat:visited {
    color: #1B9AF7; }
  .button-plain:hover, .button-plain:focus,
  .button-plain-flat:hover,
  .button-plain-flat:focus {
    background-color: white;
    border-color: white;
    color: #1B9AF7; }
  .button-plain:active, .button-plain.active, .button-plain.is-active,
  .button-plain-flat:active,
  .button-plain-flat.active,
  .button-plain-flat.is-active {
    background-color: white;
    border-color: white;
    color: #e6e6e6; }

.button-inverse,
.button-inverse-flat {
  background-color: #222;
  border-color: #222;
  color: #EEE; }
  .button-inverse:visited,
  .button-inverse-flat:visited {
    color: #EEE; }
  .button-inverse:hover, .button-inverse:focus,
  .button-inverse-flat:hover,
  .button-inverse-flat:focus {
    background-color: #3c3c3c;
    border-color: #3c3c3c;
    color: #EEE; }
  .button-inverse:active, .button-inverse.active, .button-inverse.is-active,
…（源文件过长，已截断展示）
```

**`frontend-bootstrap-master/frontend-bootstrap-master/29-Buttons库/Buttons库.html`**（共 251 行，截取前 250 行）

```markup
<!DOCTYPE html>
<html>

<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">
	<link rel="stylesheet" href="https://stackpath.bootstrapcdn.com/bootstrap/4.3.1/css/bootstrap.min.css"
		integrity="sha384-ggOyR0iXCbMQv3Xipma34MD+dH/1fQ784/j6cY/iJTQUOhcWr7x9JvoRxT2MZw1T" crossorigin="anonymous">
	<link rel="stylesheet" href="css/buttons.css">
	<title></title>
	<style>
		body {
			padding-bottom: 1000px;
		}
	</style>
</head>

<body>

	<div class="container">
		<!-- 形状 -->
		<div class="row mt-5">
			<div class="col">
				<button class="button">默认形状</button>
				<button class="button button-rounded">长形圆角</button>
				<button class="button button-pill">胶囊</button>
				<button class="button button-square">方形</button>
				<button class="button button-box">圆角</button> <!-- 方形圆角 -->
				<button class="button button-circle">圆形</button>
			</div>
		</div>

		<!-- 微小尺寸，默认颜色(灰色) -->
		<div class="row mt-5">
			<div class="col">
				<button class="button button-tiny">Go</button>
				<button class="button button-tiny button-rounded">Go</button>
				<button class="button button-tiny button-pill">Go</button>
				<button class="button button-tiny button-square">Go</button>
				<button class="button button-tiny button-box">Go</button>
				<button class="button button-tiny button-circle">Go</button>
			</div>
		</div>

		<!-- 小尺寸，蓝色背景 -->
		<div class="row">
			<div class="col">
				<button class="button button-small button-primary">Go</button>
				<button class="button button-small button-primary button-rounded">Go</button>
				<button class="button button-small button-primary button-pill">Go</button>
				<button class="button button-small button-primary button-square">Go</button>
				<button class="button button-small button-primary button-box">Go</button>
				<button class="button button-small button-primary button-circle">Go</button>
			</div>
		</div>

		<!-- 正常尺寸，绿色背景 -->
		<div class="row">
			<div class="col">
				<button class="button button-action">Go</button>
				<button class="button button-action button-rounded">Go</button>
				<button class="button button-action button-pill">Go</button>
				<button class="button button-action button-square">Go</button>
				<button class="button button-action button-box">Go</button>
				<button class="button button-action button-circle">Go</button>
			</div>
		</div>

		<!-- 大尺寸，黄色背景 -->
		<div class="row">
			<div class="col">
				<button class="button button-large button-highlight">Go</button>
				<button class="button button-large button-highlight button-rounded">Go</button>
				<button class="button button-large button-highlight button-pill">Go</button>
				<button class="button button-large button-highlight button-square">Go</button>
				<button class="button button-large button-highlight button-box">Go</button>
				<button class="button button-large button-highlight button-circle">Go</button>
			</div>
		</div>

		<!-- 特大尺寸，红色背景 -->
		<div class="row">
			<div class="col">
				<button class="button button-jumbo button-caution">Go</button>
				<button class="button button-jumbo button-caution button-rounded">Go</button>
				<button class="button button-jumbo button-caution button-pill">Go</button>
				<button class="button button-jumbo button-caution button-square">Go</button>
				<button class="button button-jumbo button-caution button-box">Go</button>
				<button class="button button-jumbo button-caution button-circle">Go</button>
			</div>
		</div>

		<!-- 巨大尺寸，深蓝色背景 -->
		<div class="row">
			<div class="col">
				<button class="button button-giant button-royal">Go</button>
				<button class="button button-giant button-royal button-rounded">Go</button>
				<button class="button button-giant button-royal button-pill">Go</button>
				<button class="button button-giant button-royal button-square">Go</button>
				<button class="button button-giant button-royal button-box">Go</button>
				<button class="button button-giant button-royal button-circle">Go</button>
			</div>
		</div>

		<!-- 边框按钮 -->
		<div class="row mt-5">
			<div class="col">
				<button class="button button-circle button-large button-border button-primary">Go</button>
				<button class="button button-box button-large button-border button-primary">Go</button>
			</div>
		</div>

		<!-- 3D 按钮 -->
		<div class="row mt-5">
			<div class="col">
				<button class="button button-3d">Go</button>
				<button class="button button-3d button-primary button-rounded">Go</button>
				<button class="button button-3d button-action button-pill">Go</button>
				<button class="button button-3d button-highlight button-square">Go</button>
				<button class="button button-3d button-caution button-box">Go</button>
				<button class="button button-3d button-royal button-circle">Go</button>
			</div>
		</div>

		<!-- 突起样式的按钮 -->
		<div class="row mt-5">
			<div class="col">
				<button class="button button-raised">Go</button>
				<button class="button button-raised button-primary button-rounded">Go</button>
				<button class="button button-raised button-action button-pill">Go</button>
				<button class="button button-raised button-highlight button-square">Go</button>
				<button class="button button-raised button-caution button-box">Go</button>
				<button class="button button-raised button-royal button-circle">Go</button>
			</div>
		</div>

		<!-- 长阴影 -->
		<div class="row mt-5">
			<div class="col">
				<button class="button button-longshadow-right">Go</button>
				<button class="button button-longshadow-right button-primary button-rounded">Go</button>
				<button class="button button-longshadow-right button-action button-pill">Go</button>
				<button class="button button-longshadow-right button-highlight button-square">Go</button>
				<button class="button button-longshadow-right button-caution button-box">Go</button>
				<button class="button button-longshadow-right button-royal button-circle">Go</button>
			</div>
		</div>

		<!-- 光晕效果 -->
		<div class="row mt-5">
			<div class="col">
				<button class="button button-glow">Go</button>
				<button class="button button-glow button-primary button-rounded">Go</button>
				<button class="button button-glow button-action button-pill">Go</button>
				<button class="button button-glow button-highlight button-square">Go</button>
				<button class="button button-glow button-caution button-box">Go</button>
				<button class="button button-glow button-royal button-circle">Go</button>
			</div>
		</div>

		<!-- 带下拉菜单的按钮 -->
		<div class="row mt-5">
			<div class="col">
				<div class="button-dropdown" data-buttons='dropdown'>
					<button class="button button-rounded button-royal button-giant">城市</button>
					<ul class="button-dropdown-list">
						<li><a href="#">北京</a></li>
						<li><a href="#">上海</a></li>
						<li class="button-dropdown-divider"><a href="#">广州</a></li>
					</ul>
				</div>
			</div>
		</div>

		<!-- 按钮组 -->
		<div class="row mt-5">
			<div class="col">
				<div class="button-group">
					<button class="button button-primary">首页</button>
					<button class="button button-primary">关于我们</button>
					<button class="button button-primary">联系我们</button>
					<div class="button-dropdown" data-buttons='dropdown'>
						<button class="button button-primary">城市</button>
						<ul class="button-dropdown-list">
							<li><a href="#">北京</a></li>
							<li><a href="#">上海</a></li>
							<li class="button-dropdown-divider"><a href="#">广州</a></li>
						</ul>
					</div>
				</div>
			</div>
		</div>
		<div class="row">
			<div class="col">
				<div class="button-group">
					<button class="button button-pill button-action">首页</button>
					<button class="button button-pill button-action">关于我们</button>
					<button class="button button-pill button-action">联系我们</button>
				</div>
			</div>
		</div>
		<div class="row">
			<div class="col">
				<div class="button-group">
					<button class="button button-raised button-highlight">首页</button>
					<button class="button button-raised button-highlight">关于我们</button>
					<button class="button button-raised button-highlight">联系我们</button>
				</div>
			</div>
		</div>

		<!-- 堆叠按钮 -->
		<div class="row mt-5">
			<div class="col">
				<a href="#" class="button button-block mt-1 button-large button-rounded">Go</a>
				<a href="#" class="button button-block mt-1 button-large button-rounded button-primary">Go</a>
				<a href="#" class="button button-block mt-1 button-large button-rounded button-action">Go</a>
				<a href="#" class="button button-block mt-1 button-large button-rounded button-highlight">Go</a>
				<a href="#" class="button button-block mt-1 button-large button-rounded button-caution">Go</a>
				<a href="#" class="button button-block mt-1 button-large button-rounded button-royal">Go</a>
			</div>
		</div>

		<!-- 额外的环绕效果 -->
		<div class="row mt-5">
			<div class="col">
				<span class="button-wrap">
					<button class="button button-circle m-2"></button>
				</span>
				<span class="button-wrap">
					<button class="button button-circle m-2 button-primary"></button>
				</span>
				<span class="button-wrap">
					<button class="button button-pill m-2"></button>
				</span>
				<span class="button-wrap">
					<button class="button button-pill m-2 button-primary"></button>
				</span>
			</div>
		</div>

		<!-- 表单按钮 -->
		<div class="row mt-5">
			<div class="col">
				<input type="submit" class="button button-pill button-primary" value="Go">
				<button type="submit" class="button button-pill button-primary">Go</button>
				<a href="#" class="button button-pill button-primary">Go</a>

				<input type="submit" disabled class="button button-pill button-primary" value="Go">
				<button type="submit" disabled class="button button-pill button-primary">Go</button>
…（源文件过长，已截断展示）
```

**`frontend-bootstrap-master/frontend-bootstrap-master/29-Buttons库/js/buttons.js`**

```javascript
/*! @license
*  Project: Buttons
*  Description: A highly customizable CSS button library built with Sass and Compass
*  Author: Alex Wolfe and Rob Levin
*  License: Apache License v2.0
*/


// the semi-colon before function invocation is a safety net against concatenated
// scripts and/or other plugins which may not be closed properly.
;(function ( $, window, document, undefined ) {
    'use strict';
  
    // undefined is used here as the undefined global variable in ECMAScript 3 is
    // mutable (ie. it can be changed by someone else). undefined isn't really being
    // passed in so we can ensure the value of it is truly undefined. In ES5, undefined
    // can no longer be modified.
  
    // window and document are passed through as local variable rather than global
    // as this (slightly) quickens the resolution process and can be more efficiently
    // minified (especially when both are regularly referenced in your plugin).
  
    // Create the defaults once
    var pluginName = "menuButton";
    var menuClass = ".button-dropdown";
    var defaults = {
      propertyName: "value"
    };
  
    // The actual plugin constructor
    function Plugin( element, options ) {
  
      //SET OPTIONS
      this.options = $.extend( {}, defaults, options );
      this._defaults = defaults;
      this._name = pluginName;
  
      //REGISTER ELEMENT
      this.$element = $(element);
  
      //INITIALIZE
      this.init();
    }
  
    Plugin.prototype = {
      constructor: Plugin,
  
      init: function() {
        // WE DON'T STOP PROPGATION SO CLICKS WILL AUTOMATICALLY
        // TOGGLE AND REMOVE THE DROPDOWN
        this.toggle();
      },
  
      toggle: function(el, options) {
        if(this.$element.data('dropdown') === 'show') {
          this.hideMenu();
        }
        else {
          this.showMenu();
        }
      },
  
      showMenu: function() {
        this.$element.data('dropdown', 'show');
        this.$element.find('ul').show();
        this.$element.find('.button:first').addClass('is-active');
      },
  
      hideMenu: function() {
        this.$element.data('dropdown', 'hide');
        this.$element.find('ul').hide();
        this.$element.find('.button:first').removeClass('is-active');
      }
    };
  
    // A really lightweight plugin wrapper around the constructor,
    // preventing against multiple instantiations
    $.fn[pluginName] = function ( options ) {
      return this.each(function () {
  
        // TOGGLE BUTTON IF IT EXISTS
        if ($.data(this, "plugin_" + pluginName)) {
          $.data(this, "plugin_" + pluginName).toggle();
        }
        // OTHERWISE CREATE A NEW INSTANCE
        else {
          $.data(this, "plugin_" + pluginName, new Plugin( this, options ));
        }
      });
    };
  
    //CLOSE OPEN DROPDOWN MENUS IF CLICKED SOMEWHERE ELSE
    $(document).on('click', function(e) {
      $.each($('[data-buttons=dropdown]'), function(i, value) {
        if ($(e.target.offsetParent)[0] != $(this)[0]) {
          if ($.data(this, "plugin_" + pluginName)) {
            $.data(this, "plugin_" + pluginName).hideMenu();
            $(this).find('ul').hide();
          }
        }
      });
    });
  
    //DELEGATE CLICK EVENT FOR DROPDOWN MENUS
    $(document).on('click', '[data-buttons=dropdown]', function(e) {
      var $dropdown = $(e.currentTarget);
      $dropdown.menuButton();
    });
  
    //IGNORE CLICK EVENTS FROM DISPLAY BUTTON IN DROPDOWN
    $(document).on('click', '[data-buttons=dropdown] > a', function(e) {
      e.preventDefault();
    });
  
  })( jQuery, window, document);
```

---

⬅️ 上一篇：[字体图标](28-%E5%AD%97%E4%BD%93%E5%9B%BE%E6%A0%87.md) ｜ 下一篇：[dateTimePicker](30-dateTimePicker.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/ui-frameworks.md)
