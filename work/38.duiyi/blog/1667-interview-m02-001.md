---
disableNunjucks: true
title: "CSS 长度单位全解：px、em、rem 与视口单位"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS 长度单位全解：px、em、rem 与视口单位
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 18 分钟

面试真题「px 和 em 有什么区别」看起来简单，真正答全的人却不多：既要说出绝对单位与相对单位的分类，又要讲清 px 在不同设备上的相对性，还要把 em、rem、vw、vh 的参照物一个个对齐。这篇以这道真题为线索，把 CSS 长度单位从分类、计算规则到移动端适配一次讲透，每个结论都配可运行的例子。

## 你将学到

- CSS 长度单位的两大分类，以及绝对单位和相对单位的本质区别
- px 为什么属于绝对单位却又带有相对性，DPR 与 CSS 像素的关系
- vw、vh、vmin、vmax 的计算方式，以及 100vw 引发横向滚动条的坑
- em 的真实参照物：font-size 参照父元素，其他属性参照元素自身字体大小
- rem 的参照物与移动端等比缩放方案
- 百分比、ch、ex、lh 等相对单位的适用场景
- 面试答题模板与常见追问的完整口径

## 一、绝对长度单位与相对长度单位

CSS 里的长度单位按是否依赖参照物分为两大类。

绝对长度单位对应现实世界里的固定长度，一厘米走到哪里都是一厘米，不随屏幕、窗口或字体变化。CSS 中常见的绝对单位有 `cm`（厘米）、`mm`（毫米）、`in`（英寸）、`px`（像素）、`pt`（磅）、`pc`（派卡）。它们之间的换算关系是固定的：`1in = 2.54cm = 96px = 72pt = 6pc`。日常页面里除了 `px`，其余几个基本只在打印样式或设计稿标注里出现，比如打印场景会用 `pt` 标注字号。

相对长度单位必须先有参照物，再按倍数或比例计算。参照物可能是父元素或自身的字体大小、行高，也可能是视口宽度或包含块宽度。常见的相对单位包括 `em`、`rem`、`vw`、`vh`、`vmin`、`vmax`、`ch`、`ex`、`%` 等。

两者最关键的差别在响应式场景里。绝对单位的盒子尺寸写死，屏幕变大时它显得小，屏幕变小时它显得大；相对单位因为有参照物，窗口、字体或设备宽度一变，尺寸就会跟着缩放，天然适合自适应布局。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>绝对单位与相对单位</title>
  <style>
    .fixed {
      width: 5cm;
      height: 120px;
      margin-bottom: 12px;
      background: #d9534f;
    }
    .fluid {
      width: 50vw;
      height: 30vh;
      background: #5bc0de;
    }
  </style>
</head>
<body>
  <div class="fixed">绝对单位盒子</div>
  <div class="fluid">相对单位盒子</div>
</body>
</html>
```

拖动浏览器窗口的大小时，上面的红色盒子宽高始终不变，下面的蓝色盒子会跟着窗口一起缩放。你也可以把 `5cm` 改成 `5px`，两者在浏览器里都会按绝对长度处理，只是 `cm` 会因为物理换算出现小数像素。

面试时回答单位分类，建议先给结论再补例子：CSS 长度单位分为绝对长度单位和相对长度单位，绝对单位有 cm、mm、in、px、pt、pc，相对单位有 em、rem、vw、vh、百分比等；相对单位依赖参照物，更适合响应式布局。

## 二、px 的绝对性与相对性

`px` 属于绝对长度单位，因为它在 CSS 的计算体系里是一个固定换算的基准：`1px = 1/96in`，不与字体、父元素或视口挂钩。

但它又带有一层相对性。CSS 像素并不是物理屏幕上的一个物理像素，而是一个与设备像素比挂钩的逻辑单位。在设备像素比为 1 的普通显示器上，1 个 CSS 像素对应 1 个物理像素；在设备像素比为 2 的手机或高清屏上，1 个 CSS 像素对应 2 × 2 个物理像素；在设备像素比为 3 的屏幕上则对应 3 × 3 个物理像素。设备的像素密度越高，同一个 CSS 像素的物理尺寸就越小；像素密度越低，同一个 CSS 像素的物理尺寸就越大。

所以精确的说法是：`px` 是一个绝对长度单位，但相对于不同设备的屏幕分辨率而言又带有一定的相对性，不同设备上每个 CSS 像素对应的物理长度可能不同。

面试里如果只答「px 是绝对单位」，会显得只背了分类；补上「它相对屏幕分辨率而言有相对性，不同设备的物理像素大小不同，浏览器通过设备像素比把 CSS 像素映射到物理像素」，答案就完整了。还可以顺带提一句浏览器缩放：用户把页面缩放到 125% 时，1 个 CSS 像素实际占用的物理像素也会跟着变化，但页面布局仍然按 CSS 像素计算。

```js
// 在浏览器控制台查看当前设备的像素比
console.log(window.devicePixelRatio);

// 假设设备像素比为 2，一个 100 x 100 的 CSS 盒子
// 实际占用 200 x 200 个物理像素
const cssWidth = 100;
const ratio = window.devicePixelRatio || 1;
const physicalWidth = cssWidth * ratio;
console.log(physicalWidth);
```

这段代码在浏览器控制台直接运行即可。`window.devicePixelRatio` 返回当前设备的像素比，在普通屏上通常是 1，在视网膜屏上常见 2 或 3。做 Canvas 绘图时就要用到这个值，把画布的实际像素尺寸按比例放大，再把绘图上下文缩放回 CSS 像素坐标，否则绘制的图形会发虚。

## 三、视口单位 vw、vh、vmin、vmax

视口单位以浏览器可视区域为参照物，使用起来非常直接：

- `1vw` 等于视口宽度的 1%；
- `1vh` 等于视口高度的 1%；
- `1vmin` 等于 `vw` 与 `vh` 中较小的那个；
- `1vmax` 等于 `vw` 与 `vh` 中较大的那个。

要让一个盒子占满整个屏幕，宽写 `100vw`、高写 `100vh` 就可以；只要上半屏，高度写 `50vh` 即可。

```css
.full-screen {
  width: 100vw;
  height: 100vh;
  background: #1f2937;
}

.half-screen {
  width: 100vw;
  height: 50vh;
  background: #2563eb;
}

.square-fit {
  width: 80vmin;
  height: 80vmin;
  background: #f59e0b;
}
```

视口单位有两个容易踩的坑。

第一个坑是 `100vw` 包含滚动条宽度。在传统的滚动条占空间的系统里，`100vw` 等于视口宽度，其中包含滚动条本身；而 `100%` 是相对包含块的内容宽度。页面内容高度一超出视口，纵向滚动条出现后，`100vw` 就会比实际可用宽度多出滚动条那十几个像素，横向滚动条随之出现。解决办法是用 `width: 100%` 代替，或者使用 `overflow-x: hidden`，更现代的做法是用 `dvw` 配合布局约束。

第二个坑来自移动端浏览器的动态工具栏。手机浏览器默认会把地址栏算进 `100vh` 的区域，于是 `100vh` 的首屏比实际可见高度更高，页面底部被工具栏盖住。CSS 已经提供了 `dvh`、`svh`、`lvh` 三组单位：`dvh` 跟随工具栏收缩动态变化，`svh` 取工具栏展开时的最小高度，`lvh` 取工具栏收起时的最大高度。做手机全屏页时，用 `100dvh` 再给 `100vh` 做兜底是比较稳的写法。

```css
.mobile-screen {
  height: 100vh;
  height: 100dvh;
  background: #0f172a;
}
```

第一行给不支持 `dvh` 的旧浏览器兜底，第二行在新浏览器中生效。这种「先写旧值再写新值」的覆盖写法，是渐进增强的常用手法。

## 四、em 的参照物与计算规则

`em` 是相对长度单位，它的参照物是字体大小。很多课程会概括成「em 相对于父元素的字体大小」，这句话在解释 `font-size` 时是对的，但在解释宽度、高度、间距时不够准确。更完整的规则是：

1. 当 `em` 用在 `font-size` 属性上时，参照父元素计算后的字体大小；
2. 当 `em` 用在 `width`、`height`、`padding`、`margin`、`line-height` 等其他属性上时，参照当前元素自身计算后的字体大小。

来看一个经典例子：

```css
.father {
  font-size: 40px;
}

.father .son {
  font-size: 0.5em;
  width: 10em;
  height: 10em;
  background: #38bdf8;
}

.father .son .grandson {
  font-size: 0.5em;
  width: 10em;
  height: 10em;
  background: #0ea5e9;
}
```

父元素设置了 `font-size: 40px`。子元素把字号设为 `0.5em`，因为这是 `font-size` 属性，参照父元素的 40px，计算出子元素字号为 20px。接着子元素的宽高设为 `10em`，这两个属性参照的是子元素自身计算后的字号 20px，所以宽高都是 200px。

孙子元素的 `font-size: 0.5em` 参照它父元素即子元素的 20px，算出 10px；宽高 `10em` 参照自身字号 10px，得到 100px。整个层级走下来：40px 到 20px 到 10px，宽高从 400 到 200 到 100。

```html
<div class="father">
  父元素文字 40px
  <div class="son">
    子元素文字 20px
    <div class="grandson">孙子元素文字 10px</div>
  </div>
</div>
```

如果把子元素的规则改成「父元素字体 40px，子元素字号不设置，宽度 10em」，那么子元素继承父元素的 40px 作为自身字号，宽高就按 40px 计算为 400px。这说明关键不在「父元素」三个字，而在「属性借鉴时参照的字号是谁」。记住 `font-size` 看父、其他看自身，就能避免大多数计算错误。

## 五、em 的逐级叠加与排查

`em` 最让人头疼的地方是嵌套缩放。每一层用 `em` 设置字号，都会在上一层基础上再乘一次系数，层级越深，字号衰减或膨胀得越快。

假设基础字号 16px，三层分别写 `0.875em`：

```css
html {
  font-size: 16px;
}

.level-1 {
  font-size: 0.875em; /* 14px */
}

.level-2 {
  font-size: 0.875em; /* 12.25px */
}

.level-3 {
  font-size: 0.875em; /* 10.72px */
}
```

三层算下来字号已经只有 10.72px，大小层级与设计师预期完全不同。如果改成 `rem`，三层都是 `0.875rem`，每层都以根元素 16px 为参照，结果都是 14px，可预测性高得多。

排查 em 问题时，可以抓住三个检查点。先看当前元素计算后的 `font-size` 是多少，打开开发者工具的 Computed 面板即可看到；再看想设置的尺寸属性是不是属于 `font-size` 以外的属性，如果是，就以这个计算字号为乘数算出结果；最后沿着嵌套链逐层相乘，看看哪一层把基数改掉了。

如果确实需要用 em 做组件内缩放，例如按钮的 padding、圆角、图标尺寸都跟着按钮字号走，那么把组件根节点的字号固定下来，内部统一用 em，外部通过修改根节点字号整体缩放。这种「组件级 em 缩放」是很实用的设计，因为组件内部的相对关系不依赖全局根字号。

另外，`line-height` 建议用无单位数字，例如 `line-height: 1.5`，它的含义是当前元素字号乘以 1.5，且子元素继承的是系数而不是算好的像素值。若写成 `line-height: 1.5em`，子元素会继承计算后的固定行高，字号变化时行高不会跟着变，容易出现行距异常。

## 六、rem 的参照物与根元素

`rem` 的全称是 root em，参照物固定为根元素 `html` 的字体大小，与当前元素自身或父元素的字号无关。

```css
html {
  font-size: 16px;
}

.title {
  font-size: 2rem; /* 32px */
}

.card {
  padding: 1rem;   /* 16px */
  border-radius: 0.5rem; /* 8px */
}

.card .desc {
  font-size: 0.875rem; /* 14px */
  margin-top: 0.5rem;  /* 8px */
}
```

不管 `.card` 嵌在多少层元素里，只要 `html` 字号是 16px，`.title` 永远是 32px，`.card` 的内边距永远是 16px。这种只看根元素的确定性，让 rem 成为全局尺寸体系的理想选择。

根字号可以写成百分比，常见写法是 `html { font-size: 62.5%; }`。浏览器默认字号通常是 16px，62.5% 就是 10px，之后 `1.6rem` 等于 16px、`2.4rem` 等于 24px，换算方便。不过要注意两点：第一，根字号被压到 10px 后，页面里所有继承字号的文字如果没有单独设置，会变得很小，必须给 `body` 显式设置字号；第二，部分浏览器或系统设置里有最小字号限制，可能把 10px 抬到 12px，导致整个 rem 体系被放大。更稳妥的做法是把根字号设为 100px，让 `0.16rem` 等于 16px，或者用 `clamp` 给根字号设上下限。

```css
html {
  font-size: 100px;
}

body {
  font-size: 0.16rem; /* 16px */
}

h1 {
  font-size: 0.32rem; /* 32px */
}
```

把根字号设为 100px 后，设计稿上的像素值除以 100 就是 rem 值，换算时几乎不需要心算。页面最小字号限制影响的主要是 `html` 本身，100px 远高于任何最小字号阈值，因此不会触发钳制。

## 七、移动端 rem 适配方案

移动端 rem 适配的核心思想是：把根字号设为与屏幕宽度成比例的动态值，页面中所有尺寸都用 rem，当屏幕宽度变化时根字号变化，所有 rem 尺寸等比缩放。

假设设计稿宽度是 750px，约定在 750px 屏幕上 `1rem = 100px`。那么任意屏幕宽度 `clientWidth` 下，根字号应为 `clientWidth / 7.5`。在 375px 的屏幕上根字号是 50px，设计稿里 200px 的卡片写成 `2rem`，在 375px 屏幕上就是 100px，比例与设计稿一致。

```html
<script>
  function setRootFontSize() {
    var width = document.documentElement.clientWidth || window.innerWidth;
    var base = width / 7.5;
    document.documentElement.style.fontSize = base + 'px';
  }

  setRootFontSize();
  window.addEventListener('resize', setRootFontSize);
  window.addEventListener('pageshow', setRootFontSize);
</script>
```

也可以不用 JavaScript，直接用 CSS 的视口单位配合 `calc`：

```css
html {
  font-size: calc(100vw / 7.5);
}
```

这里的 `100vw` 对应 750px 设计稿，`/ 7.5` 得到每 1rem 等于设计稿的 100px。两种方式效果接近，CSS 写法更简单，JavaScript 写法可以额外处理旧浏览器、横竖屏切换与最大宽度限制。

实际项目里，如果页面同时要在 PC 上以固定宽度居中展示，可以给 rem 加一个上限：

```css
html {
  font-size: min(calc(100vw / 7.5), 100px);
}
```

当视口宽度超过 750px 时，根字号最多 100px，页面不再无限放大。也可以配合媒体查询，在宽屏下切回固定根字号。

```css
html {
  font-size: 16px;
}

@media screen and (max-width: 750px) {
  html {
    font-size: calc(100vw / 7.5);
  }
}
```

这套方案在各类 H5 页面里非常常见。理解它之后，再看各种 rem 适配库的文档，会发现无非是在做同一件事：设定根字号与设计稿的比例，把 px 转换成 rem，再处理屏幕宽度变化。

## 八、百分比单位的参照物

百分比是另一类高频相对单位，它的参照物按属性不同而变化，面试里容易设陷阱。

| 属性 | 参照物 |
| --- | --- |
| `width`、`margin-left`、`padding-left` | 包含块的宽度 |
| `height`、`margin-top`、`padding-top` | 包含块的高度，若高度为 auto 则百分比可能失效 |
| `font-size` | 父元素的字体大小 |
| `line-height` | 当前元素的字体大小 |
| `position: absolute` 的 top/left | 定位祖先的 padding box 高度或宽度 |
| `transform: translate` | 元素自身的宽高 |
| `border-radius` | 元素自身尺寸 |

最容易错的是 padding 和 margin 的百分比：四个方向的百分比全部都按包含块宽度计算，哪怕你写的是 `padding-top: 10%`。这样设计的初衷是保证一个盒子用相同百分比设置四边时，padding 区域仍然能保持比例。

```css
.wrap {
  width: 400px;
  height: 300px;
  background: #e2e8f0;
}

.box {
  width: 50%;        /* 200px */
  padding-top: 10%;  /* 40px，按宽度 400 计算 */
  margin-left: 5%;   /* 20px，按宽度 400 计算 */
  background: #818cf8;
}
```

同理，`height: 50%` 只有在父元素有确定高度时才生效。若父元素高度是 auto，由内容撑开，子元素高度百分比会被当作 auto，盒子塌成内容高度。这是百分比布局中另一个高频问题的根源。

## 九、ch、ex、lh 与其他相对单位

除了常用的 em 和 rem，CSS 还有几个围绕字体度量的相对单位。

`ch` 表示当前字体中字符 `0` 的宽度。用 `ch` 控制文本行宽很舒服，比如限制段落最多 60 到 75 个字符宽，避免长行阅读疲劳。字体变化时 `ch` 的宽度也会跟着变化。

`ex` 表示当前字体的小写字母 `x` 的高度，常用于基于基线的微调。

`lh` 表示当前元素的行高，`1lh` 等于计算后的 `line-height` 值。做多行文本的高亮背景、行装饰线时很方便。

`ic` 表示当前字体中全角字符「水」的宽度，适合中文排版场景的总宽度控制。

`cap` 表示大写字母的帽高，`rpx` 则是小程序环境里的自定义单位，不属于 CSS 标准。

```css
.article {
  max-width: 40em;
  width: 60ch;
  line-height: 1.8;
}

.article .highlight-line {
  background: #fef08a;
  height: 1lh;
}
```

在中文环境里 `ch` 的宽度基于数字 0，一行能放下的汉字数量会与 `ch` 值有出入，用它控制行宽时留出余量即可。

## 十、calc、min、max 与 clamp 混算

CSS 的数学函数让不同单位可以混合计算，进一步提升了响应式布局能力。

`calc()` 里可以混合多种单位，比如 `calc(100% - 20px)`、`calc(50vw + 1rem)`。使用时注意运算符两边必须有空格，`calc(100%-20px)` 会被当成语法错误处理，因为 `-20px` 被解析成了一个整体。

```css
.sidebar {
  width: calc(30% - 2rem);
}

.content {
  width: calc(100% - 240px);
}

.banner {
  padding: calc(1rem + 2vw) 1rem;
}
```

`min()` 取多个值中最小的一个，`max()` 取最大的一个，`clamp(min, val, max)` 等于 `max(min, min(val, max))`，即把值限制在上下限之间。

```css
.title {
  font-size: clamp(1.25rem, 4vw, 2.5rem);
}

.container {
  width: min(1200px, 92vw);
  padding-inline: max(16px, 3vw);
}
```

`clamp` 做流体字号：手机上字号接近 1.25rem，大屏上最大不超过 2.5rem，中间随 4vw 平滑变化。这比传统的媒体查询断点过渡更自然，也是当前响应式排版的主流写法之一。

## 十一、单位选择的实践原则

把前面的规则落到工程里，可以总结成几条简单准则。

字号优先用 rem 或 clamp 配合 vw。用 rem 能让用户修改浏览器根字号时页面跟着变化，从无障碍角度看更友好。

`border` 用 px。1px 边框在高清屏上需要设备像素比配合，写成 rem 反而会随着根字号缩放出现粗细不一致的问题。

组件内部的间距、圆角可以用 em，让组件跟着自身字号缩放；全局间距、布局尺寸用 rem，保持与根字号一致。

全屏布局用 `100dvh` 动态视口单位，并保留 `100vh` 兜底。绝对定位居中、宽高动画尽量不要依赖视口单位，优先用 `inset: 0` 与弹性盒。

用户缩放是使用单位时要守护的底线。正文用 rem 或 px 都能响应浏览器缩放，真正让缩放失效的是视口单位用在正文上，因为 `vw` 不随用户调大默认字号变化。

还可以补一条团队协作层面的经验：设计稿通常以 px 标注，开发阶段如果决定全站 rem，最好在构建工具里配置自动转换，而不是手工逐个换算。以 750px 设计稿、根字号 100px 为例，插件配置的基准值写 100，CSS 里写 200px 会自动输出 2rem；第三方组件库的样式则要排除在转换之外，避免它依赖自身根字号时被二次换算。设计稿标注、开发写法、构建转换三者约定一致，单位体系才不会在多人协作里走样。

```css
.email-button {
  display: inline-block;
  padding: 0.75em 1.5em;
  font-size: 1rem;
  border: 1px solid #1d4ed8;
  border-radius: 0.25em;
  background: #2563eb;
  color: #ffffff;
}
```

这个按钮里，`padding` 与圆角用 em 跟着按钮字号缩放，`border` 用 px 保持稳定，`font-size` 用 rem 响应根字号。

## 十二、面试真题作答模板

回到开场的面试题，可以用三段式回答。

第一段给分类：CSS 长度单位分绝对单位和相对单位。绝对单位有 cm、mm、in、px、pt、pc，长度固定；相对单位有 em、rem、vw、vh、百分比等，需要参照物。

第二段答 px 的特性：px 是绝对单位，但相对屏幕分辨率而言有一定相对性，不同设备上每个 CSS 像素对应的物理长度会随着设备像素比变化。

第三段答 em 与 rem 的差别：em 的参照物是字体大小，用在 font-size 上参照父元素，用在宽高等其他属性上参照当前元素自身计算后的字号，因此嵌套时会逐级叠加；rem 始终参照根元素 html 的字体大小，不受父级影响，适合做全局尺寸和移动端适配。

如果面试官继续问 px、em、rem 三者的区别，就在第三段前面补一句总起：px 是固定的像素单位，em 与 rem 都是相对字体大小的单位，区别在于参照物是谁。这样回答既覆盖了分类，也覆盖了计算规则与使用场景。

## 十三、完整示例：一屏自适应卡片

把 rem 动态根字号、vw 布局、em 组件内缩放和 clamp 字体组合起来，写一个可以直接运行的自适应页面。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>自适应卡片</title>
  <style>
    html {
      font-size: 16px;
    }

    @media screen and (max-width: 750px) {
      html {
        font-size: calc(100vw / 7.5);
      }
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      min-height: 100vh;
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #f1f5f9;
      font-size: 0.16rem;
    }

    .card {
      width: min(92vw, 7.2rem);
      padding: 0.24rem;
      border-radius: 0.16rem;
      background: #ffffff;
      box-shadow: 0 0.08rem 0.24rem rgb(15 23 42 / 12%);
    }

    .card__title {
      font-size: clamp(1.25rem, 4vw, 2rem);
      line-height: 1.3;
      color: #0f172a;
    }

    .card__desc {
      margin-top: 0.5em;
      font-size: 0.88em;
      line-height: 1.7;
      color: #475569;
    }

    .card__btn {
      display: block;
      width: 100%;
      padding: 0.9em 1em;
      margin-top: 1.2em;
      border: 0;
      border-radius: 0.5em;
      background: #2563eb;
      color: #ffffff;
      font-size: 1rem;
    }
  </style>
</head>
<body>
  <div class="card">
    <h2 class="card__title">移动端单位演练</h2>
    <p class="card__desc">根字号随屏幕宽度变化，卡片内尺寸用 em 跟随字号，标题用 clamp 限制范围。</p>
    <button class="card__btn" type="button">立即体验</button>
  </div>
</body>
</html>
```

在 375px 宽的手机上，根字号是 50px，`.card` 的内边距是 12px，标题最小 1.25rem 即 62.5px，被 `clamp` 限制在合理范围；在桌面宽屏上，根字号回到 16px，卡片最大宽度 7.2rem 即 115.2px 中由 `min(92vw, 7.2rem)` 控制为 115.2px，整个比例依然协调。实际项目里可以直接把固定设计稿标注换算成 rem 数值。

## 十四、单位换算练习与速查

把常见单位放到具体场景里算一遍，比背定义更牢固。下面这道综合题覆盖了 em 的两种参照、rem 的根参照、vw 的视口参照和百分比的高度约束。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <style>
    html {
      font-size: 20px;
    }

    .panel {
      width: 50vw;
      padding: 2em 1em;
      font-size: 16px;
      background: #f8fafc;
    }

    .panel .item {
      width: 8em;
      height: 4em;
      font-size: 0.5em;
      background: #bae6fd;
    }

    .panel .item span {
      font-size: 2rem;
    }
  </style>
</head>
<body>
  <div class="panel">
    <div class="item">
      <span>文字</span>
    </div>
  </div>
</body>
</html>
```

逐项推演。根元素字号是 20px，所以 `span` 的 `2rem` 等于 40px。`.panel` 的 `padding: 2em 1em`，这里的 em 用在 padding 上，参照 `.panel` 自身的字号 16px，上下内边距 32px，左右内边距 16px。`.item` 的字号 `0.5em` 用在 `font-size` 上，参照父元素 `.panel` 的 16px，得到 8px；它的宽 `8em` 与高 `4em` 用在宽高上，参照自身字号 8px，得到宽 64px、高 32px。`width: 50vw` 在 1200px 宽的视口里是 600px。

在浏览器开发者工具的 Computed 面板里逐项核对：`.panel` 的实际宽度是 600px，`font-size` 是 16px，左右 padding 各 16px；`.item` 的 `font-size` 是 8px，宽度 64px；`span` 的字号是 40px。如果其中任何一项与手算不符，就沿着参照链回到上一层，看看是哪一层的字号被继承或覆盖了。

```text
换算速查
1in  = 2.54cm = 96px = 72pt = 6pc
1em  (font-size 属性) = 父元素计算字号
1em  (宽高间距属性)   = 当前元素计算字号
1rem = 根元素 html 计算字号
1vw  = 视口宽度 / 100
1vh  = 视口高度 / 100
1vmin = min(1vw, 1vh)
1vmax = max(1vw, 1vh)
1ch  = 当前字体中字符 0 的宽度
1lh  = 当前元素计算行高
```

## 十五、调试工具与排查清单

单位问题大多能在浏览器开发者工具里两分钟定位，关键是按正确顺序看数据。

第一步看 Computed 面板中的 `font-size`，确认当前元素最终计算出的字号是多少。em 的一切计算都基于这个值，不看它就无法判断是参照错了还是基数变了。

第二步把鼠标悬停在 Styles 面板里的 `font-size` 声明上，查看被划掉的继承值与最终生效值，确认是哪条规则覆盖了字号。常见情况是父级字号改变了，子级 em 跟着变化却没人注意到。

第三步切换设备模拟器，看控制台里的 `window.devicePixelRatio` 和实际视口宽度。移动端 rem 方案里根字号依赖 `clientWidth`，模拟器切换设备时应当看到根字号同步变化。

第四步验证滚动条影响。把内容撑高让纵向滚动条出现，观察 `100vw` 宽的元素是否超出可用宽度，控制台执行下面几行即可对比。

```js
const root = document.documentElement;
console.log('clientWidth', root.clientWidth);
console.log('innerWidth', window.innerWidth);
console.log('scrollWidth', root.scrollWidth);
```

如果 `scrollWidth` 大于 `clientWidth`，说明页面存在横向溢出。把 `100vw` 改成 `100%`，或者给祖先容器加上 `overflow-x: hidden`，再复测一次即可确认是不是 vw 导致的。

排查 rem 方案时还要确认根字号是否真的写到了 `html` 上。有人把字体大小写在 `body` 上，然后继续用 rem 写子元素尺寸，结果 rem 参照的根本不是 body 而是 html，所有数值都比预期小一截。打开 Elements 面板选中 `html` 节点看 Computed 值，就能立刻发现这个问题。

最后再补一条验收清单，改完单位方案后按住这几项过一遍：根字号在 320px、375px、750px、1440px 四个宽度下分别记录 Computed 值；抽查三个不同层级的元素，手算 em 结果并与 Computed 对照；把页面内容撑长观察是否出现横向滚动条；在浏览器设置里调大默认字号，确认正文会跟着变大；给移动端全屏区域切换横竖屏，确认底部按钮不被工具栏遮挡。五项都通过，单位体系才算真正落地。

## 常见坑

- 把 `em` 一律解释成参照父元素字体大小。只有当属性是 `font-size` 时参照父元素，宽高、内边距等属性参照当前元素自身计算后的字号。
- 在多层嵌套里连续用 `em` 设置字号，导致字号逐级衰减或膨胀，组件内部没有固定字号锚点。
- 给 `html` 设置 `font-size: 62.5%` 后忘记给 `body` 显式设置字号，继承链上的默认文字一起变成 10px。
- 根字号压到 10px 以下触发浏览器最小字号限制，让整个 rem 换算整体偏移。
- `100vw` 把滚动条宽度算进去，页面出现横向滚动条。
- 移动端用 `100vh` 做全屏，底部内容被浏览器地址栏遮住，应使用 `100dvh` 并保留 `100vh` 兜底。
- 子元素 `height: 50%` 写在高度为 auto 的父元素里，百分比失效，元素高度回退到内容高度。
- `padding-top: 10%` 想按高度计算，实际仍按父元素宽度计算。
- `calc(100%-20px)` 运算符两侧缺空格，整个声明失效。
- 把 `line-height` 写成带单位的 `1.5em`，子元素继承固定行高，字号变化时行距失真。
- 在正文上直接用 `vw` 设置字号，用户放大浏览器默认字号时文字不响应缩放。

## 面试官会问什么

**问：px 和 em 的区别是什么？**

答：px 属于绝对长度单位，数值固定，相对于屏幕分辨率有一层相对性，因为不同设备的设备像素比不同，一个 CSS 像素对应的物理长度会变化。em 属于相对长度单位，参照字体大小计算；用在 font-size 上时参照父元素字号，用在宽高、间距等其他属性上时参照当前元素自身计算后的字号，所以嵌套使用时逐级相乘，容易出现叠加问题。

**问：em 和 rem 有什么区别？**

答：两者都是相对字体大小的单位，差别在参照物。em 的参照物是当前元素的字体大小（font-size 属性参照父元素），父级字号一变或层级一深，计算结果就跟着变。rem 始终参照根元素 html 的字体大小，与父级无关，所以更适合做全局尺寸体系和移动端适配。

**问：px 是绝对单位，为什么说它有相对性？**

答：CSS 中的 px 不是物理屏幕像素，而是逻辑像素，浏览器通过设备像素比把它映射到物理像素。设备像素比为 2 时，1 个 CSS 像素占用 2 × 2 个物理像素；像素比越高，单个 CSS 像素的物理尺寸越小。因此同样写 100px，在不同设备上的物理大小不同，这就是它相对屏幕分辨率而言的相对性。

**问：移动端 rem 适配怎么做？**

答：以设计稿宽度为基准，把根字号设置为与视口宽度成正比的动态值，例如 750px 设计稿约定 1rem 等于 100px，则设置 html 的 font-size 为 `100vw / 7.5`，或者用 JavaScript 在窗口变化时设置 `clientWidth / 7.5` 像素。页面内所有尺寸按设计稿像素除以 100 换算成 rem，屏幕变化时根字号变化，所有元素等比缩放。还可以用 `min()` 或媒体查询给宽屏下的根字号设上限。

**问：vw 和百分比有什么区别？**

答：vw 始终以视口为参照，1vw 等于视口宽度的 1%，并且包含滚动条宽度；百分比以包含块为参照，宽度按包含块宽度、高度按包含块高度计算，且百分比高度需要祖先有确定高度。另外百分比会随嵌套层变化，vw 不会。

**问：视口单位在实际开发里有哪些坑？**

答：`100vw` 包含滚动条宽度，内容一超出视口高度就可能出现横向滚动条；移动端 `100vh` 包含浏览器地址栏区域，首屏容易被工具栏遮挡，需要改用 `dvh` 或 `svh`；`vw` 用在正文字号上不随用户修改默认字号缩放，影响无障碍体验。

**问：rem 适配与媒体查询适配该怎么选？**

答：媒体查询适合断点式布局变化，比如宽屏三栏、窄屏单栏，元素的相对比例仍然用常规单位控制；rem 动态根字号适合整页等比缩放，常见于移动端 H5 活动页和需要严格还原设计稿比例的页面。两者可以叠用：用媒体查询限制宽屏下的最大根字号，用 rem 保证中间区间的连续缩放，避免在某一个宽度突然跳变。

## 总结

CSS 长度单位的知识可以收成一条主线：先分绝对与相对，绝对单位里理解 px 的逻辑像素与设备像素比，相对单位里掌握各自的参照物。em 和 rem 的区别只在一句话：em 向内外看，font-size 看父、其他看自身，因此会叠加；rem 只看根元素，结果确定。vw、vh 与 vmin、vmax 以视口为参照，做全屏与流式布局很方便，但要注意滚动条和移动端动态工具栏。

工程实践里，字号与全局尺寸用 rem，组件内部相对尺寸用 em，边框用 px，全屏高度用 `100dvh`，流体字号用 `clamp`。能把这些规则和对应的参照物一起讲清楚，面试题就不再是背诵题，而是可以现场推导的计算题。

---

⬅️ 上一篇：[替换元素](/2026/12/05/duiyi/1666-interview-m01-007/) ｜ 下一篇：[居中方式总结](/2026/12/05/duiyi/1668-interview-m02-002/) ➡️ ｜ 返回模块 ｜ 所属合集
