---
disableNunjucks: true
title: "CSS3 遮罩：mask 属性族、渐变遮罩与倒影实战"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS3 遮罩：mask 属性族、渐变遮罩与倒影实战

> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 24 分钟

页面里想给图片做渐隐、做异形裁切、做倒影，很多人第一反应是加一层渐变背景或者切两张图。CSS 遮罩提供了一条更直接的路：用一张图的透明度或者一段渐变当蒙版，决定底层内容哪里显示、哪里隐藏。本文从 mask 的历史讲起，把整组属性对照 background 串一遍，最后落到旋转木马里常见的 box-reflect 倒影实现。

## 你将学到

- CSS mask 的来历、现状以及为什么现在写它仍要带 `-webkit-` 前缀。
- 遮罩的核心规则：遮罩图透明处不显示底层内容，非透明处才显示。
- 用 `linear-gradient` 当遮罩做线性渐隐，以及颜色和位置各自的作用。
- `mask-repeat`、`mask-position`、`mask-size` 与 background 同名属性的对应关系。
- `mask-origin` 与 `mask-clip` 的区别：一个是定位参考点，一个是裁剪边界。
- `mask-mode`、`mask-type`、`mask-composite` 分别解决什么问题，以及它们的支持度。
- `-webkit-box-reflect` 三个值的含义，以及第三个值为什么必须是遮罩。

## 一、从 Photoshop 蒙版到 CSS mask

遮罩的英文是 mask，翻成中文就是蒙版。这个能力在 CSS 里出现得很早，最早可以追溯到 2009 年的 Safari 浏览器。那一年也是弹性盒子 Flexbox 被提出的年份，两者算是同一时期的技术。不过当时它只是实验性属性，而市面上占主流的浏览器是 IE，IE 并不支持这个属性，所以那些年它基本没有实际用武之地。

现在的情况完全不同了。微软早已停止 IE 的迭代，Windows 自带的浏览器换成了 Edge；加上 Firefox 和 Chrome，主流浏览器都已经支持遮罩。只是在实际书写时，很多场景下仍然需要加上 `-webkit-` 前缀，尤其是后面会聊到的倒影属性，基本上只能靠这个前缀形式工作。学它的时机可以说刚刚好：写一些特殊视觉效果时会很方便，而且它的属性设计几乎照搬 background，学过背景的人上手成本很低。

从概念上讲，遮罩和 Photoshop 里的蒙版完全是一回事。学过设计的人都有这个直觉：蒙版上白色或者不透明的区域露出下面的图层，黑色或者透明的区域盖住下面的图层。CSS3 这一代把很多原本只在图像软件里存在的能力搬进了浏览器，蒙版是其中一个，滤镜 filter 也是同一批。理解了这层对应关系，后面所有属性都只是给这张蒙版图安排尺寸、位置和裁剪方式而已。

## 二、最小示例：用透明 PNG 当遮罩

先准备两张图片。一张是内容图，比如一张普通的 JPG 照片；另一张是遮罩图，要求是背景透明的 PNG。这里的关键就在「背景透明」四个字上，如果拿一张白底的 JPG 当遮罩，它没有透明通道，效果会和预期完全不同。

HTML 结构很简单，只需要一个容器 div，把内容图设成它的背景，再给这个容器加上遮罩：

```css
.mask-box {
  width: 600px;
  height: 300px;
  margin: 50px auto;
  background: url('./zelda.jpg') no-repeat center / cover;
  -webkit-mask-image: url('./mask.png');
  mask-image: url('./mask.png');
}
```

遮罩生效的规则只有一句话：遮罩图透明的地方不显示底层图片，遮罩图有内容的地方显示底层图片。你可以把遮罩图想象成一张挖了洞的纸板，盖在照片上，洞口露出照片，实心部分挡住照片。PNG 里每个像素都有 alpha 通道，alpha 为 0 的像素就是洞口。

这套写法对应到 Photoshop 就是图层蒙版，对应到 CSS 就是 `mask-image`。把这个规则记牢，后面渐变做遮罩、SVG 做遮罩，全都是在这条规则上换素材而已。

## 三、渐变也能当遮罩：线性渐隐

遮罩图的来源不限于图片文件，任何能生成图像的函数都可以，最常用的就是渐变。先复习一下熟悉的线性渐变：

```css
.gradient-demo {
  width: 600px;
  height: 300px;
  background: linear-gradient(transparent 10%, blue);
}
```

这段样式单独看，是一个从上往下渐变的色块：顶部 10% 的位置是完全透明的，往下逐渐过渡到蓝色，到最底下完全变成蓝色。

现在把同一段渐变从 `background` 搬到 `mask-image` 上，同时保留底层的照片：

```css
.photo-fade {
  width: 600px;
  height: 300px;
  background: url('./zelda.jpg') no-repeat center / cover;
  -webkit-mask-image: linear-gradient(transparent 10%, blue);
  mask-image: linear-gradient(transparent 10%, blue);
}
```

按遮罩规则推演一遍：顶部越靠近透明，底层照片越不显示；越往下遮罩越不透明，照片显示得越完整。最终看到的就是一张从上到下由淡到实的图片，也就是常见的线性渐隐。

这里有两个容易误解的点。第一，渐变的颜色无关紧要。写蓝色、写红色、写黑色，只要它是完全不透明的色标，遮罩效果一模一样，因为遮罩只关心透明度。第二，渐变的位置很关键。把 `10%` 改成 `50%`，透明区域就占到一半，图片上半部分完全不显示，只有下半部分开始渐显。想要控制从哪个高度开始出现，调的就是这个位置参数。

## 四、mask-repeat 与 mask-position：平铺和摆放

理解了 `mask-image`，后面的属性可以整体对照 `background` 来记。第一个是 `mask-repeat`，控制遮罩图小于容器时是否重复。默认值是 `repeat`，也就是在 x 和 y 两个方向平铺。如果遮罩图只有一小块，默认情况下它会铺满整个容器，这与 background 的默认行为一致。

想要只出现一块遮罩，把它关掉：

```css
.mask-box {
  -webkit-mask-image: url('./mask.png');
  -webkit-mask-repeat: no-repeat;
  mask-image: url('./mask.png');
  mask-repeat: no-repeat;
}
```

它同样支持 `repeat-x` 和 `repeat-y`，含义和 `background-repeat` 完全一致：只在一个轴上重复。调成 no-repeat 之后，容器上没被遮罩图覆盖的区域就相当于 alpha 为 0 的遮罩，底层照片在那里不显示。

接下来是 `mask-position`，设置遮罩图在容器里的位置。设成 `center` 时，遮罩图跑到容器中间，容器的尺寸并没有变小，只是遮罩图搬了位置，四周空白区域对应的底层内容全部被遮住：

```css
.mask-box {
  -webkit-mask-image: url('./mask.png');
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-image: url('./mask.png');
  mask-repeat: no-repeat;
  mask-position: center;
}
```

用 background 的语感来记就够了：background-position 怎么摆背景图，mask-position 就怎么摆遮罩图。

## 五、mask-size：cover 与 contain

`mask-size` 与 `background-size` 一一对应，最常用的两个关键字是 `cover` 和 `contain`。

`contain` 的规则是等比缩放，直到遮罩图能完整放进容器，宽和高都完全适应，此时遮罩图是完整显示的，容器可能有留白。`cover` 的规则是等比缩放，直到遮罩图完全覆盖整个容器，此时容器没有留白，但遮罩图超出容器的部分会被裁掉。

```css
.mask-cover {
  -webkit-mask-image: url('./mask.png');
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: center;
  -webkit-mask-size: cover;
  mask-image: url('./mask.png');
  mask-repeat: no-repeat;
  mask-position: center;
  mask-size: cover;
}

.mask-contain {
  -webkit-mask-image: url('./mask.png');
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: center;
  -webkit-mask-size: contain;
  mask-image: url('./mask.png');
  mask-repeat: no-repeat;
  mask-position: center;
  mask-size: contain;
}
```

把浏览器效果对照一遍就明白了：用 contain 时遮罩图被放大到刚好撑满容器，边缘可能没盖住；用 cover 时遮罩图放大到完全盖住容器，四个方向都被铺满。和背景图那两个经典值的取舍逻辑一模一样。

## 六、mask-origin：遮罩图的定位参考点

`mask-origin` 决定遮罩图相对于容器的哪个盒子来定位。它有 `border-box`、`padding-box`、`content-box` 三个值，默认值是 `border-box`。

为了看清差别，可以给容器加上一圈很宽的边框，比如 100px：

```css
.mask-origin-box {
  width: 600px;
  height: 300px;
  border: 100px solid #333;
  background: url('./zelda.jpg') no-repeat center / cover;
  -webkit-mask-image: url('./mask.png');
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: center;
  -webkit-mask-origin: content-box;
  mask-image: url('./mask.png');
  mask-repeat: no-repeat;
  mask-position: center;
  mask-origin: content-box;
}
```

默认用 `border-box` 时，遮罩图的定位参考点是边框的左上角，遮罩图从整个边框区域的最外侧开始摆放。改成 `content-box` 后，参考点变成内容区的左上角，遮罩图整体向内缩进，位置明显改变。改成 `padding-box` 则以内边距区域为参考点。

注意这里说的是定位参考点，它只影响遮罩图从哪里起算，并不负责把溢出的部分剪掉。真正负责裁剪的是下一个属性，这两个概念经常被混在一起。

## 七、mask-clip：遮罩被裁到哪个盒子里

`mask-clip` 同样接受 `border-box`、`padding-box`、`content-box` 三个值，默认值也是 `border-box`。它和 `mask-origin` 的区别可以这样记：`origin` 管起点，`clip` 管边界。

```css
.mask-clip-box {
  width: 600px;
  height: 300px;
  border: 100px solid #333;
  background: url('./zelda.jpg') no-repeat center / cover;
  -webkit-mask-image: url('./mask.png');
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: center;
  -webkit-mask-origin: border-box;
  -webkit-mask-clip: content-box;
  mask-image: url('./mask.png');
  mask-repeat: no-repeat;
  mask-position: center;
  mask-origin: border-box;
  mask-clip: content-box;
}
```

`mask-origin` 保持默认的 border-box，遮罩图仍然以边框左上角为参考点摆放。把 `mask-clip` 设成 `content-box` 之后，裁剪边界收缩到内容区，框外那一圈边框区域里的遮罩被直接裁掉，对应的底层内容不再显示。

把两者放在一起对比：`origin` 改的是遮罩图相对于谁定位，图可以整体挪动；`clip` 改的是遮罩只在哪个范围内生效，范围之外一律按透明处理。写 CSS 时如果发现遮罩图位置对但边缘没有被切掉，检查的就应该是 `clip` 而不是 `origin`。

## 八、mask-mode 与 mask-type：透明度还是亮度

前面所有示例用的都是带 alpha 通道的 PNG 或者渐变，遮罩依据的是每个像素的透明度。现实中经常遇到另一种素材：网上搜到的遮罩图是白底黑图案的 JPG，根本没有透明通道。这时就需要按亮度来决定遮罩效果。

`mask-mode` 就是负责这件事的属性，可取的值有 `mask-source`、`alpha`、`luminance`。默认值是 `mask-source`，表示根据遮罩资源的类型自动选择合适的模式，图片资源一般按 alpha 处理。显式写 `alpha` 表示始终按透明度处理；写 `luminance` 表示按亮度处理，越亮的地方越显示，越暗的地方越隐藏。

```css
.mask-luminance {
  width: 600px;
  height: 300px;
  background: url('./zelda.jpg') no-repeat center / cover;
  -webkit-mask-image: url('./mask-white.jpg');
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-image: url('./mask-white.jpg');
  mask-repeat: no-repeat;
  mask-position: center;
  mask-mode: luminance;
}
```

这个属性的浏览器支持一直不好。录制课程时，Chrome 完全不认它，Firefox 早期能出效果，后来升级浏览器版本之后演示也失效了。所以对待它的态度应该是了解有这么个值、知道它解决白底遮罩素材的问题就够，真在项目里用需要先确认目标浏览器的实际表现。

`mask-type` 和 `mask-mode` 很像，也是设置遮罩模式，区别在于它只能作用于 SVG 元素。它本质上是从 SVG 自身的属性演变过来的，适用范围窄，公开资料也很少，同样属于了解级别。

## 九、mask-composite：多张遮罩如何合成

如果只写一张遮罩图，`mask-image` 只得到一个值。但它其实和 `background-image` 一样可以叠加多张，既然有多张遮罩，就需要规则决定它们怎么合成，这就是 `mask-composite`。

它提供四个值：`add` 表示多张遮罩累加，`subtract` 表示相减，`intersect` 表示取相交部分，`exclude` 表示排除重叠部分。语法上可以和 `mask-image` 的多层写法配合：

```css
.mask-composite-box {
  width: 600px;
  height: 300px;
  background: url('./zelda.jpg') no-repeat center / cover;
  -webkit-mask-image: url('./mask-a.png'), url('./mask-b.png');
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: center;
  -webkit-mask-composite: source-in;
  mask-image: url('./mask-a.png'), url('./mask-b.png');
  mask-repeat: no-repeat;
  mask-position: center;
  mask-composite: intersect;
}
```

实际项目里遮罩图通常只有一张，就像背景图也很少叠很多层一样，所以这个属性用得不多。要注意带 `-webkit-` 前缀的旧写法值名和标准写法不同，比如 `source-in` 对应标准里的 `intersect`，混用时以标准写法为准。真要使用，建议先在目标浏览器里实测一遍。

## 十、实战：box-reflect 倒影的第三个值

学完遮罩，最值得看的落地场景是倒影。很多 3D 旋转木马或者图片展示效果，图片下方都有一层由深到浅的倒影，它用的是 `-webkit-box-reflect`：

```css
.reflect-img {
  width: 600px;
  height: 300px;
  -webkit-box-reflect: below 15px linear-gradient(transparent 10%, blue);
}
```

这个属性接受三个值。第一个值是方向，可取 `above`、`below`、`left`、`right`，分别表示倒影放在上方、下方、左方、右方。第二个值是间距，表示倒影和原图之间的距离，上面例子里的 `15px` 就是这段空隙。

第三个值是遮罩，也是三者里最关键的一个。如果只写前两个值：

```css
.reflect-plain {
  width: 600px;
  height: 300px;
  -webkit-box-reflect: below 15px;
}
```

看到的效果是原图下面又贴了一张上下颠倒的图，两张图都实打实、边界清清楚楚，看上去只是复制了一份翻转图，根本不像倒影。原因在于倒影需要「离原图越远越淡」，而前两个值没有提供这个渐变。

第三个值正好就是遮罩。给它一段 `linear-gradient(transparent 10%, blue)`，倒影自身的透明度就会被这段渐变控制：靠近原图的一端更不透明、更清晰，越往下越透明、越淡出。最终呈现出来的才是有渐隐质感的倒影。

```css
.reflect-fade {
  width: 600px;
  height: 300px;
  -webkit-box-reflect: below 15px linear-gradient(transparent 10%, blue);
}
```

这里再次印证了遮罩的规则：渐变写成什么颜色都没关系，决定效果的是透明度的分布。如果不知道遮罩这个知识点，第三个值根本无从下手，这也是倒影案例想传达的核心。

需要提醒一点，`-webkit-box-reflect` 始终是一个带前缀的非标准属性，Firefox 和部分版本浏览器并不支持。做降级时可以把它当作锦上添花的效果，不支持的浏览器里图片本身正常显示即可，不影响功能。

## 十一、浏览器兼容与渐进增强写法

把兼容性单独整理一下。现在主流浏览器都已经支持标准的 mask 属性，但在实际项目里，为了覆盖仍在使用旧内核的浏览器，通常把 `-webkit-` 前缀和标准属性成对写出：

```css
.hero-banner {
  width: 100%;
  height: 420px;
  background: url('./banner.jpg') no-repeat center / cover;
  -webkit-mask-image: linear-gradient(to bottom, #000 60%, transparent);
  mask-image: linear-gradient(to bottom, #000 60%, transparent);
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-size: cover;
  mask-size: cover;
}
```

写法顺序上建议先写带前缀的旧属性，再写标准属性，让新浏览器用标准声明覆盖前面的前缀声明。这一组属性中，`mask-image`、`mask-repeat`、`mask-position`、`mask-size`、`mask-origin`、`mask-clip` 的稳定性最好，可以放心用于生产；`mask-mode`、`mask-type`、`mask-composite` 的支持度参差不齐，属于实验性能力，用之前要测。

还有一个简写属性 `mask`，它可以一次写完图片、重复、位置、尺寸等一系列值，语法结构和 background 简写非常相似。初学阶段建议先写全称，等属性关系理清楚之后再考虑简写，避免出现某个值被简写重置掉的情况。

## 十二、完整页面拆解

把前面的知识点组合成一个可以直接打开的页面。页面里放一个带背景图的主容器，一套用 PNG 遮罩展示异形边缘，一套用渐变遮罩做底部渐隐，再给一张图片加上倒影：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CSS3 遮罩示例</title>
  <style>
    body {
      margin: 0;
      padding: 40px 0;
      background: #f4f4f4;
    }

    .card {
      width: 600px;
      height: 300px;
      margin: 0 auto 60px;
      background: url('./zelda.jpg') no-repeat center / cover;
    }

    .card-png {
      -webkit-mask-image: url('./mask.png');
      mask-image: url('./mask.png');
      -webkit-mask-repeat: no-repeat;
      mask-repeat: no-repeat;
      -webkit-mask-position: center;
      mask-position: center;
      -webkit-mask-size: cover;
      mask-size: cover;
    }

    .card-fade {
      -webkit-mask-image: linear-gradient(transparent 10%, #000 90%);
      mask-image: linear-gradient(transparent 10%, #000 90%);
    }

    .reflect-wrap {
      width: 600px;
      margin: 150px auto 0;
      text-align: center;
    }

    .reflect-wrap img {
      width: 600px;
      height: 300px;
      object-fit: cover;
      -webkit-box-reflect: below 15px linear-gradient(transparent 10%, #000);
    }
  </style>
</head>
<body>
  <div class="card card-png"></div>
  <div class="card card-fade"></div>
  <div class="reflect-wrap">
    <img src="./zelda.jpg" alt="示例图片">
  </div>
</body>
</html>
```

页面里三个示例分别验证三件事：`card-png` 验证透明 PNG 的遮罩规则，`card-fade` 验证渐变遮罩的渐隐效果，`reflect-wrap` 里的图片验证倒影的第三个值。把 `mask-repeat`、`mask-position`、`mask-size` 的值来回改一改，观察遮罩图和容器尺寸的关系，比只看文字有效得多。

## 十三、mask 与 clip-path、opacity 的边界

初学者很容易把几个「让元素只显示一部分」的属性混在一起：`opacity` 调整体透明度，`clip-path` 按几何路径裁剪，`mask` 按图像的透明度通道决定显示。三者解决的问题不完全重叠，放在一起对比会清楚很多。

| 能力 | 作用方式 | 典型用途 | 能否做渐隐过渡 |
|---|---|---|---|
| `opacity` | 整个元素统一乘一个透明度 | 淡入淡出、禁用态 | 只能整体，不能局部 |
| `clip-path` | 按几何路径裁剪，边界内显示、边界外隐藏 | 圆形头像、多边形卡片、斜切横幅 | 边界固定，不能做柔和渐变 |
| `mask` | 按遮罩图或渐变的透明度逐像素决定显示 | 渐隐、异形镂空、不规则边缘 | 可以，渐变本身就是过渡 |

从上面的表可以看出，`opacity` 和 `clip-path` 都做不到「上面实、下面慢慢淡出」这种局部渐变，因为一个只有统一系数，一个只有硬边界。这正是遮罩的不可替代之处：遮罩的透明度在空间上可以连续变化。反过来说，如果需求只是整块淡出，用 `opacity` 更简单，还带过渡动画友好；如果需求是一个边缘清晰的圆形或斜切，用 `clip-path` 更轻量，不必准备遮罩图。

再补充一点，`mask` 影响的是元素绘制内容的可见性，元素本身在布局中占据的位置、尺寸和点击区域并不会因为遮罩而改变。给一个按钮加上渐隐遮罩，它的宽度依然占着原来的位置，只是视觉上被遮住了一部分。想调整布局尺寸，改的仍然是 `width`、`height` 或者变换属性。

## 十四、@supports 做特性检测与降级

遮罩虽然已经大面积可用，但在需要照顾老浏览器的项目里，可以用 `@supports` 写一份渐进增强的样式：支持遮罩时启用渐隐效果，不支持时退回普通图片，不留下一块空白。

```css
.banner {
  width: 100%;
  height: 320px;
  background: url('./banner.jpg') no-repeat center / cover;
}

@supports ((-webkit-mask-image: linear-gradient(#000, transparent)) or (mask-image: linear-gradient(#000, transparent))) {
  .banner {
    -webkit-mask-image: linear-gradient(to bottom, #000 60%, transparent);
    mask-image: linear-gradient(to bottom, #000 60%, transparent);
  }
}
```

这段写法的思路是：先写好不依赖遮罩的基础样式，让所有浏览器都能正常看到图片；再用 `@supports` 检测 `mask-image` 是否被支持，支持才追加渐隐。条件里同时写了带前缀和不带前缀两种形式，用 `or` 连接，只要任意一种被识别就进入分支。

需要注意，在较老的浏览器里，`@supports` 本身也属于较新的特性，不支持 `@supports` 的环境会直接跳过整个条件块，恰好落到基础样式上，所以这种写法是安全的。如果项目里已经引入现代化构建工具，也可以在构建层面做前缀补全，但运行时行为仍建议按这种先基础后增强的顺序设计。

## 十五、SVG 与 mask-type：从 SVG 蒙版到 CSS 遮罩

`mask-type` 只能作用于 SVG 元素，这句话背后是一段历史：CSS 的遮罩能力有一部分是从 SVG 的蒙版机制演化来的。在 SVG 里，蒙版需要两个部分配合：一个定义蒙版的元素，以及引用这个蒙版的图形元素。

```html
<svg width="600" height="300" viewBox="0 0 600 300">
  <defs>
    <linearGradient id="fadeGradient" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="1"></stop>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"></stop>
    </linearGradient>
    <mask id="fadeMask">
      <rect x="0" y="0" width="600" height="300" fill="url(#fadeGradient)"></rect>
    </mask>
  </defs>
  <image href="./zelda.jpg" x="0" y="0" width="600" height="300" mask="url(#fadeMask)"></image>
</svg>
```

这段 SVG 做的事情和 CSS 里的渐变遮罩一样：`defs` 里定义一个从上到下由不透明到透明的线性渐变，把它填进一块和画布一样大的矩形，作为 `mask` 的内容；最后一张图片通过 `mask="url(#fadeMask)"` 引用它。图片上部清晰、下部淡出。

`mask-type` 在 SVG 里用来指定蒙版按什么模式解释，可以写在蒙版元素上，值有 `luminance` 和 `alpha`。之所以 CSS 里也有同名属性，是因为规范把那套概念搬到了 CSS 侧，但只对 SVG 元素生效。日常写页面用 CSS 的 `mask-image` 更直接，SVG 蒙版更多出现在需要矢量图形精确控制的场景，或者需要兼容那些只认 SVG 蒙版的老环境。

## 十六、一个渐隐卡片组件的完整拆解

把遮罩放进一个常见的卡片列表里，看一下它在组件层面怎么用。需求是卡片顶部显示封面图，底部评论摘要延伸到图片上，越往下文字越清晰，封面图越往下越淡。实现方式是让封面图和文字叠在一起，给封面图加一个向下渐隐的遮罩：

```html
<article class="movie-card">
  <img class="movie-cover" src="./zelda.jpg" alt="封面">
  <div class="movie-info">
    <h3 class="movie-title">示例影片</h3>
    <p class="movie-desc">这是一段覆盖在封面渐隐区域上的简介文字。</p>
  </div>
</article>
```

```css
.movie-card {
  position: relative;
  width: 320px;
  height: 420px;
  overflow: hidden;
  border-radius: 12px;
  background: #1b1b1f;
}

.movie-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  -webkit-mask-image: linear-gradient(to bottom, #000 55%, transparent 95%);
  mask-image: linear-gradient(to bottom, #000 55%, transparent 95%);
}

.movie-info {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 16px;
  color: #fff;
}

.movie-title {
  margin: 0 0 8px;
  font-size: 18px;
}

.movie-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.75);
}
```

拆开看每一步。`.movie-card` 负责相对定位、固定尺寸和圆角裁切，保证里面的封面不会溢出圆角。`.movie-cover` 铺满卡片，用 `object-fit: cover` 保持比例，再挂上一条从上到下的线性渐变遮罩：从顶部到 55% 位置完全不透明，之后逐渐变透明，到 95% 处已经完全透明。于是封面图上部清晰，越往下越淡，最终融进卡片的深色背景。

`.movie-info` 绝对定位贴在卡片底部，文字本身不受遮罩影响，所以在封面淡出的区域里仍然清晰可读。这样就有了封面渐隐、文字浮在上面的层次感，不需要额外切图，也不需要给卡片叠一层半透明黑色渐变。

想微调效果只需要改两个色标的位置：把 `55%` 调大，清晰区域更长；把 `95%` 调小，淡出更早开始。给这张卡片加 `@supports` 包裹可以让不支持遮罩的环境保留完整封面图，文字依然可读，只是缺少渐隐层次。

## 十七、遮罩效果不生效时的排查顺序

写遮罩时最常见的现象是「代码抄对了但页面没变化」，按固定顺序排查效率最高。第一步看前缀：只写 `mask-image` 在某些内核里无效，先把 `-webkit-mask-image` 补上再刷新。第二步看资源路径：遮罩图的路径写错时浏览器不会报样式错误，只会静静地把遮罩当失败处理，效果就是整块消失或者完全不变，打开网络面板确认 PNG 有没有真正加载到。第三步看素材本身：拿一张白底 JPG 当遮罩却没有写 `mask-mode: luminance`，整张图按不透明处理，看起来就像没生效。第四步看属性是否被覆盖：简写 `mask` 会把没写的子属性重置成默认值，如果后面又单独写了 `mask-repeat`，确认声明顺序和层叠结果。第五步看容器尺寸：遮罩图比容器大很多或者小很多时，配合 `mask-size` 和 `mask-repeat` 的效果可能和预期完全不同，临时加一圈边框观察参考边界会更直观。按这五步走一遍，绝大部分遮罩问题都能定位到具体属性。

## 常见坑

- **把透明 PNG 换成白底 JPG**：JPG 没有 alpha 通道，整张图都被当作不透明处理，底层图片要么全显示要么全不显示，得不到异形遮罩效果。要么用真正带透明通道的 PNG，要么用 `mask-mode: luminance` 按亮度处理，并接受兼容性限制。
- **只写标准属性不写 `-webkit-` 前缀**：部分旧内核浏览器以及 `box-reflect` 这类属性必须靠前缀生效，成对书写最稳妥。
- **混淆 `mask-origin` 和 `mask-clip`**：`origin` 改的是遮罩图从哪里起算，`clip` 改的是遮罩在哪个范围里生效。位置不对找 origin，边缘没被切掉找 clip。
- **以为渐变颜色会影响遮罩**：决定遮罩的是透明度，渐变色写成蓝色红色都一样，真正起作用的是色标位置。
- **以为 `box-reflect` 只写方向和间距就行**：没有第三个遮罩值，倒影就是一张生硬的翻转图，没有渐隐质感。
- **把 `mask-type` 用在普通 HTML 元素上**：它只作用于 SVG 元素，写在 div 上不会生效。
- **简写 `mask` 时把不想改的属性也重置了**：先写全称确认每一属性的默认行为，再考虑简写。

## 面试官会问什么

**问：CSS mask 的遮罩规则是什么？**

答：遮罩图透明的部分不显示底层内容，遮罩图非透明的部分显示底层内容。可以理解为给底层内容盖了一张按透明度挖洞的纸板。渐变、PNG 图片、SVG 都可以作为遮罩源。

**问：为什么有了 background 还要单独记一套 mask 属性？**

答：mask 把遮罩当成一张图像来布局，所以它复用了 background 的属性体系，`mask-image`、`mask-repeat`、`mask-position`、`mask-size`、`mask-origin`、`mask-clip` 分别对应背景图的同类属性。差异在于 mask 提供的是透明度通道，参与合成的是显示与隐藏；background 提供的是颜色和图像，参与合成的是绘制内容。还要额外记住 `mask-mode` 决定按透明度还是亮度取遮罩，`mask-composite` 决定多张遮罩怎么合成。

**问：`mask-origin` 和 `mask-clip` 有什么区别？**

答：`mask-origin` 是定位参考点，决定遮罩图相对于 border-box、padding-box 还是 content-box 起算摆放；`mask-clip` 是裁剪边界，决定遮罩效果只在哪个盒子范围内生效，范围之外视为透明。一个管位置基准，一个管生效范围。

**问：怎么做出元素从上到下渐隐的效果？**

答：用 `mask-image` 配线性渐变，比如 `linear-gradient(to bottom, #000 50%, transparent)`，再用 `-webkit-` 前缀写一份。渐变色本身是什么不重要，重要的是哪里透明哪里不透明，调色标的位置就能控制渐隐从哪个高度开始。

**问：`-webkit-box-reflect` 的三个值分别是什么？第三个值为什么重要？**

答：第一个值是方向，`above`、`below`、`left`、`right`；第二个值是倒影与原图的间距；第三个值是遮罩，一般是线性渐变。没有第三个值，倒影只是原图翻转后的硬边副本，非常生硬；加上上透明下不透明的渐变遮罩之后，倒影才有由深到浅的自然渐隐。这个值本质上考的就是遮罩。

**问：mask 和 clip-path 有什么区别？如果只是想要一个圆形头像用哪个？**

答：clip-path 按几何路径裁剪，边界是硬的，边界内完整显示、边界外完全隐藏；mask 按图像的透明度逐像素决定显示，透明度可以在空间上连续变化，所以能做渐隐和柔和边缘。圆形头像这类边界清晰的裁剪用 `clip-path: circle(50%)` 或者 `border-radius: 50%` 更简单直接，mask 更适合需要渐变过渡或者不规则边缘的场景。

**问：mask 的属性都是标准属性吗？用的时候要注意什么？**

答：`mask-image`、`mask-repeat`、`mask-position`、`mask-size`、`mask-origin`、`mask-clip` 已经是稳定的标准属性，用的时候加一份 `-webkit-` 前缀兼容旧浏览器即可；`mask-mode`、`mask-type`、`mask-composite` 支持度较差，属于实验性能力，使用前要在目标浏览器上实测。`box-reflect` 始终是非标准的前缀属性，只适合作为增强效果。

## 总结

这篇的主线是「一张遮罩图加一套几何属性配一个合成规则」。核心规则只有一条：遮罩透明的地方不显示，不透明的显示。素材可以是带透明通道的 PNG，也可以是线性的渐变，甚至是 SVG 图形；只要控制好每个位置的透明度分布，就能控制底层内容的露出范围。

属性记忆方面，把 mask 属性族和 background 放在一起对照最省力：`mask-image` 对应图，`mask-repeat` 对应平铺，`mask-position` 对应位置，`mask-size` 对应缩放，`mask-origin` 管定位参考点，`mask-clip` 管裁剪范围。剩下的 `mask-mode`、`mask-type`、`mask-composite` 了解用途即可，真实项目里遇到兼容问题时以实测为准。

真正让它落地的是倒影这个例子：`-webkit-box-reflect` 的前两个值决定方向和距离，第三个值必须靠遮罩才能做出渐隐。回头再看旋转木马的倒影效果，原理就是这几行，知识点通了，效果也就写得出来。

实际使用时的优先级建议是：先用渐变做柔和的边缘过渡，这是遮罩最不容易出错的用法；需要异形轮廓再考虑带透明通道的 PNG，并显式写好 repeat、position、size 三个属性避免默认平铺带来意外；实验性属性只在确认目标环境支持后使用，并且始终保留一份不使用遮罩的降级样式。

---

⬅️ 上一篇：[堆叠上下文](/2026/12/05/duiyi/1683-interview-m02-017/) ｜ 下一篇：[let、var、const的区别](/2026/12/05/duiyi/1685-interview-m03-001/) ➡️ ｜ 返回模块 ｜ 所属合集
