---
disableNunjucks: true
title: "CSS 浮动全解：三大特性与清除浮动的六种方法"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS 浮动全解：三大特性与清除浮动的六种方法
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 22 分钟

浮动是 CSS 面试里出现率最高的知识点之一，「清除浮动的方法有哪些」几乎年年被问，还会配一道选择题。很多人能背出 clear、overflow hidden，却说不清浮动最初为什么出现、三大特性到底是什么，也不知道这些清除方式为什么一层层演进。这篇从浮动的出身讲到三大特性，再沿着加高、clear、隔墙、内墙、BFC、伪元素的演进线把清除浮动讲透，最后落到现代布局里的取舍。

## 你将学到

- 浮动最早的用途是文字环绕，以及它后来如何被挪作布局
- 浮动的三大特性：脱离标准流、互相贴靠、宽度收缩
- 父元素高度塌陷与导航栏贴靠这两类副作用是怎么产生的
- 清除浮动的六种方法及其原理与局限
- clear 属性、overflow hidden 形成 BFC、伪元素清除法的细节
- 浮动两列与三列布局的写法与坑
- 现代布局中浮动的现状、替代方案与面试答题模板

## 一、浮动最初的出现背景：文字环绕

浮动并不是为页面布局发明的，它最早的用途是做文字环绕效果，类似 Word 里的图文混排，或者报纸版面上文字绕着图片排列。

在 CSS 还没被提出之前，人们根本想不到网页会发展成复杂的应用界面。当时想解决的问题很简单：放一张图片，再放一段文字，让文字像报纸一样自动绕开图片。默认情况下，图片和段落各自排布，段落作为块级元素会独占一行，文字只能出现在图片下方，绕不过去。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <style>
    * {
      margin: 0;
      padding: 0;
    }

    .container {
      width: 480px;
      border: 2px solid #334155;
      padding: 12px;
      font-size: 14px;
      line-height: 1.8;
    }

    .container img {
      width: 160px;
      height: 120px;
      background: #93c5fd;
    }
  </style>
</head>
<body>
  <div class="container">
    <img src="pic.jpg" alt="示意图">
    <p>
      这是环绕图片的正文内容。默认情况下段落是块级元素，会独占一行，文字从图片下方开始排列。只要给图片设置 float 属性，文字就会贴着图片的另一侧排布，形成报纸版式的文字环绕效果，这正是浮动最早的设计目的。
    </p>
  </div>
</body>
</html>
```

此时图片和段落按正常文档流排布，段落从图片下方开始。给图片加上 `float: left`：

```css
.container img {
  float: left;
  width: 160px;
  height: 120px;
  margin-right: 12px;
  margin-bottom: 8px;
  background: #93c5fd;
}
```

刷新页面，文字立刻跑到图片右侧，排满一行后在图片下方继续排布。如果在 `.container` 上再清除浮动或者让它形成 BFC，容器的高度也会正确包住浮动的图片。

这个演示说明两件事：第一，浮动元素会影响后续行盒的排版，行盒会缩短给浮动让出位置；第二，浮动的本职工作是控制文字与图片的相对排布，而不是搭建页面结构。后来网页越来越复杂，浮动才被开发者借用为布局工具。

## 二、浮动被拿来布局的历史原因

为什么过去几十年里大家都用浮动做两列、三列布局？原因不是浮动适合布局，而是那个年代没有更好的选择。

在 CSS 2.1 及更早的规范里，根本没有真正的布局属性。HTML 元素要么是块级元素独占一行，要么是行内元素无法设置宽高，想在一行里并排放两个可设置宽高的盒子，用标准流做不到。用表格布局虽然可以，但会带来语义混乱和结构臃肿。开发者发现给两个盒子分别设置 `float: left` 与 `float: right`，它们就能并排显示，再加上百分比宽度，就能拼出两列、三列甚至多栏页面。

直到 CSS 3 推出弹性盒布局 `flex` 和网格布局 `grid`，CSS 才第一次拥有了真正面向二维布局的能力。在这个意义上，用浮动布局是「没有工具时的将就」，它把原本做文字环绕的属性拿来承担页面结构，必然会带来一堆副作用和补丁。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      width: 90%;
      max-width: 960px;
      margin: 0 auto;
    }

    .col {
      padding: 16px;
      background: #dbeafe;
    }

    .col--left {
      float: left;
      width: 48%;
    }

    .col--right {
      float: right;
      width: 48%;
      background: #bbf7d0;
    }
  </style>
</head>
<body>
  <div class="col col--left">
    <h2>左栏</h2>
    <p>左栏内容，使用左浮动和百分比宽度。</p>
  </div>
  <div class="col col--right">
    <h2>右栏</h2>
    <p>右栏内容，使用右浮动和百分比宽度。</p>
  </div>
</body>
</html>
```

这段代码在放一个间距之前，两栏会分别贴到左右两侧，中间留出 4% 的空白。过去网页底部没有内容时，父容器高度会变成 0，因为两个子元素都浮动了。这也是后面要讲清除浮动的根源。

三列布局同理：三个宽度 30% 的盒子，前两个左浮动，最后一个右浮动，中间的间隙靠百分比分配。注意这里写了 `box-sizing: border-box`，否则 padding 会把宽度撑大，导致第二列换行。

## 三、浮动的三大特性总览

浮动会给元素带来三个核心特性，理解了这三个特性，清除浮动和浮动的各种怪异表现都能推出来。

第一个特性是脱离标准流。浮动元素不再占据它在标准流中的位置，后面的普通块级元素会往上顶，仿佛原位置空出了一块。

第二个特性是互相贴靠。多个浮动元素会尽可能排在同一行，一个挨着一个贴过去；只有剩余宽度不够时，后面的浮动元素才会换行；换行之后如果依然不够，它会尽量贴在前一个浮动元素下方，空间还不够就会被遮挡。

第三个特性是宽度收缩。块级元素默认宽度占满父容器，而浮动之后如果不显式设置宽度，它的宽度会收缩为内容的宽度，也可以说按「收缩适应」规则计算。设了宽度就按设定的宽度来。

这三条特性各自对应一组现象，下面分别用可运行示例验证。

## 四、特性一：脱离标准流

先准备两个有背景色的盒子，正常情况下它们都是块级元素，上下排列，各自独占一行。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <style>
    * {
      margin: 0;
      padding: 0;
    }

    .one {
      width: 80px;
      height: 80px;
      background: #ef4444;
      color: #ffffff;
    }

    .two {
      width: 150px;
      height: 150px;
      background: #3b82f6;
      color: #ffffff;
    }
  </style>
</head>
<body>
  <div class="one">one</div>
  <div class="two">two</div>
</body>
</html>
```

正常显示时红色盒子在上，蓝色盒子在下。现在只给红色盒子加 `float: left`：

```css
.one {
  float: left;
  width: 80px;
  height: 80px;
  background: #ef4444;
}
```

刷新后蓝色盒子立刻往上移动，占据原本红色盒子所在的纵向位置，红色盒子浮在它的左上角旁边。这就是脱离标准流的表现：红色盒子不再占据标准流中的位置，后面的普通块级元素会补位。

要注意的是，蓝色盒子往上移动并不代表它盖住了红色盒子。浮动元素仍然绘制在页面里，普通块级盒子的背景和边框可能延伸到浮动元素下方，但它的行盒会缩短给浮动让出空间，文字内容不会和浮动元素重叠。这也是浮动与绝对定位的重要区别：绝对定位完全脱离文档流并且可以覆盖其他内容，浮动虽然脱标，但仍然会影响后续内容的排版。

这也解释了为什么给浮动元素设置 `margin: 0 auto` 无法实现水平居中。浮动元素已经脱离标准流，`auto` 外边距的计算方式改变了，通常解析为 0。想让浮动元素居中，得靠父元素宽度、精确计算左右 margin 或者干脆用 flex。

```css
.float-center-fail {
  float: left;
  width: 200px;
  margin: 0 auto; /* 对浮动元素不起作用 */
}
```

## 五、特性二：浮动元素互相贴靠

浮动元素之间会尽可能贴在一起。继续使用上一节的代码，给蓝色盒子也加上 `float: left`：

```css
.two {
  float: left;
  width: 150px;
  height: 150px;
  background: #3b82f6;
}
```

刷新后两个盒子并排显示，红色在左，蓝色紧贴着红色右侧。如果蓝色盒子宽度很大，导致一行放不下：

```css
.two {
  float: left;
  width: 1000px;
  height: 150px;
  background: #3b82f6;
}
```

蓝色盒子会自动换到下一行，从左侧开始排布。如果父容器宽度连蓝色盒子都放不下，它换行之后仍然会尽量往左排，不会被强制居中。若再加上第三个浮动元素，浏览器按文档顺序依次摆放，当前行剩余空间不够就换行，全部放完还放不下就继续向下找空间，实在找不到就并排挤在一起互相遮挡。

浮动元素的贴靠规则有几个推论。浮动元素不会像弹性盒那样自动分配间距，要留空就得自己写 margin。浮动元素对 LTR 文本方向默认从左往右贴，给元素加 `margin-right` 可以把后面的浮动推远。行内元素、块级元素混排时，浮动元素会优先贴在行盒的起始侧。

```css
.float-list {
  overflow: hidden;
  list-style: none;
}

.float-list li {
  float: left;
  width: 100px;
  height: 40px;
  margin-right: 8px;
  line-height: 40px;
  text-align: center;
  background: #e0e7ff;
}
```

这段样式做出横向排列的标签栏。注意父元素 `.float-list` 如果不清浮动，高度会塌陷为 0；如果被外面容器挤压到宽度不足，标签就会换行，而且因为浮动贴靠特性，换行后的排列可能和预期不同，尤其当每个 li 高度不一致时会出现卡位现象。

## 六、特性三：宽度收缩

块级元素默认宽度撑满父容器，行内元素不能设置宽高，给元素设置浮动之后，它会变成块级盒子并且宽度可以收缩为内容宽度。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <style>
    * {
      margin: 0;
      padding: 0;
    }

    .stage {
      width: 500px;
      background: #f1f5f9;
      padding: 12px;
    }

    .block {
      background: #fca5a5;
      padding: 8px;
    }

    .floated {
      float: left;
      background: #86efac;
      padding: 8px;
    }

    .floated-fixed {
      float: left;
      width: 220px;
      background: #93c5fd;
      padding: 8px;
    }
  </style>
</head>
<body>
  <div class="stage">
    <p class="block">这是普通块级段落，默认宽度占满父容器。</p>
  </div>
  <div class="stage">
    <p class="floated">这是浮动段落，宽度收缩到内容宽度。</p>
  </div>
  <div class="stage">
    <p class="floated-fixed">这是浮动且设置宽度的段落，宽度保持 220px。</p>
  </div>
</body>
</html>
```

第一块灰色区域里的普通段落占满整行；第二块里的浮动段落只占文字那么宽，背景色收成一条；第三块里的浮动段落设置了固定宽度，背景色就是 220px 宽。

收缩适应规则在布局计算里还受父容器宽度限制：如果内容宽度超过可用空间，元素宽度最多到可用宽度，文字在内部换行。浮动元素的宽度不会超过包含块的内容区宽度，这也是为什么宽度设为百分比时百分比相对父容器内容宽度计算。

这个特性还带来一个副作用：浮动元素的 `display` 计算值会被块级化。行内元素 `span` 一旦浮动，就能像块级元素一样设置宽高和上下内边距、外边距。

```css
span.floated {
  float: left;
  width: 120px;
  height: 40px;
  padding: 10px;
  background: #fde68a;
}
```

原本行内 `span` 设置宽高无效，浮动后宽高生效，这也是判断浮动元素生成块级盒子的一个方法。

## 七、浮动的副作用与清除浮动的含义

理解了三大特性，清除浮动的意义就明确了：清除浮动不是把 `float` 属性删掉，而是清除浮动给后续布局带来的副作用。

最常见的副作用有两个。第一个是父元素高度塌陷。父元素没有设置高度，本来靠子元素的内容撑开高度；子元素一浮动就脱离标准流，不再贡献高度，父元素高度塌陷为零，后面的兄弟元素迎头顶上来。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <style>
    * {
      margin: 0;
      padding: 0;
    }

    .parent {
      background: #bbf7d0;
    }

    .child {
      float: left;
      width: 100px;
      height: 100px;
      background: #16a34a;
    }

    .sibling {
      height: 60px;
      background: #fde68a;
    }
  </style>
</head>
<body>
  <div class="parent">
    <div class="child">浮动子元素</div>
  </div>
  <div class="sibling">后面的兄弟元素</div>
</body>
</html>
```

刷新后你会发现绿色的 `.parent` 看不到高度，黄色的 `.sibling` 直接贴在页面顶部，像是把浮动子元素压住了一样。实际上 `.parent` 高度为 0，`.child` 浮在它外面，`.sibling` 紧接着 `.parent` 排布。

第二个副作用是后续内容贴靠错位。页面里有两行导航栏，分别是两个 `ul`，每个 `li` 都设置了 `float: left`。第一个 `ul` 的导航项浮起来之后，第二个 `ul` 里的导航项由于也具有浮动特性，会一路贴到第一行导航项后面，结果本该换行的两行导航排成了一行。

```html
<ul class="nav">
  <li>导航一</li>
  <li>导航二</li>
  <li>导航三</li>
</ul>
<ul class="nav">
  <li>导航四</li>
  <li>导航五</li>
  <li>导航六</li>
</ul>
```

```css
.nav {
  list-style: none;
  margin: 0;
  padding: 0;
}

.nav li {
  float: left;
  width: 100px;
  height: 40px;
  margin-right: 8px;
  line-height: 40px;
  text-align: center;
  background: #e2e8f0;
}
```

第二组列表不会另起一行，它的项会贴到第一组后面，直到装不下才换行。要让两行各归各位，就要给第二组或者其父级清除浮动。下面开始讲清除浮动的六种方式，沿一条演进线逐个展开。

## 八、清除方式一：给父元素设置高度

最直接的办法是给父元素设置一个明确的高度：

```css
.parent {
  height: 120px;
  background: #bbf7d0;
}
```

给 `.parent` 设置高度之后，它的盒子有了明确高度，后面的兄弟元素按它的高度往下排，看起来浮动被关在父级里了。

这种方式的核心要点是：父元素高度必须大于浮动子元素的高度，有高度的盒子才能关住浮动。如果子元素高 100px，父元素只设 50px，子元素下半部分会溢出父元素范围，仍然会溢出到后续内容上，看起来像是没关住。

```css
.parent-too-short {
  height: 50px; /* 子元素高 100px，关不住 */
  background: #bbf7d0;
}
```

加高法的缺陷也很明显：实际开发里通常不会给父元素定死高度。页面内容往往需要自适应，信息流、评论列表、卡片区都靠内容把父元素撑开，一旦写死高度，内容变多就会溢出，内容变少又会留下大片空白。所以它只适合高度本来确定的小区域，比如固定尺寸的按钮组、工具栏。

## 九、清除方式二：clear 属性

`clear` 是专门用来清除浮动的 CSS 属性，它控制元素哪一侧不允许存在浮动元素。常见取值：

- `clear: left`：左侧不允许有浮动元素；
- `clear: right`：右侧不允许有浮动元素；
- `clear: both`：左右两侧都不允许有浮动元素；
- `clear: none`：默认值，不清除。

应用到导航示例，给第二个 `ul` 加 `clear: both`：

```css
.nav:nth-of-type(2) {
  clear: both;
}
```

第二个 `ul` 的顶部会被推到第一组浮动元素的下方，两行导航恢复正常。这样写不需要额外 HTML 结构，看起来比加高法优雅。

关于 `margin` 失效的说法需要做一个准确校准。早期课程里常提到 clear 会导致 margin 失效，比如给第二个 `ul` 设置 `clear: both; margin-top: 100px;` 后，发现上边距没了。这个现象在当年的 IE6、IE7 里确实存在，属于旧浏览器对 clear 与 margin 组合的怪异处理。在标准模式的现代浏览器里，清除元素的 `margin-top` 通常是生效的，但有一种常见情况会让人误以为失效：第二个 `ul` 与父容器或前一个兄弟元素之间发生外边距折叠，`margin-top` 被折叠掉了，而不是被 clear 吃掉了。

```css
.nav-two {
  clear: both;
  margin-top: 100px; /* 现代浏览器通常有效，注意外边距折叠 */
}
```

要验证是不是外边距折叠，可以给父容器加 `padding-top: 1px` 或 `border-top: 1px solid transparent`，或者给父容器形成 BFC；如果 margin 立刻生效，说明问题出在折叠而不是 clear。

`clear` 的属性值方向含义要和浮动方向对应。如果前面的元素是左浮动，给后续元素 `clear: left` 就能避开它；右浮动对应 `clear: right`；不确定方向或者左右都有浮动，就用 `clear: both`。注意 clear 只对块级元素有效，行内元素设置 clear 不会有布局效果。

## 十、清除方式三：隔墙法

隔墙法的名字很形象：既然后续元素贴到浮动元素后面去了，那就在两个浮动区域之间插入一堵墙，把它挡住。墙就是一个空的 `div`，给这个空元素设置 `clear: both`。

```html
<ul class="nav">
  <li>导航一</li>
  <li>导航二</li>
  <li>导航三</li>
</ul>
<div class="clearfix"></div>
<ul class="nav">
  <li>导航四</li>
  <li>导航五</li>
  <li>导航六</li>
</ul>
```

```css
.clearfix {
  clear: both;
  height: 0;
  overflow: hidden;
}
```

空 div 本身没有内容，设置 `clear: both` 后它会被推到所有浮动元素下方，占位高度为 0，第二个导航列表就跟在它后面另起一行。相比直接给第二个 `ul` 写 clear，隔墙法的优势是墙只负责清浮动，不干扰业务元素的样式，后续给第二个 `ul` 加 `margin-top` 也通常正常生效。

隔墙法的问题在 HTML 层面：为了排版凭空插一个没有任何语义的空 div，既污染结构，也不利于组件封装。如果页面里有很多这样的块，DOM 里会散布一堆 `clearfix` 空节点，维护起来很难看。于是就有了内墙法和伪元素方案。

## 十一、清除方式四：内墙法

内墙法与隔墙法的区别是墙的位置：隔墙法把墙修在两个浮动区域之间，内墙法把墙修到浮动元素所在容器的内部末尾。

```html
<div class="nav-wrap">
  <ul class="nav">
    <li>导航一</li>
    <li>导航二</li>
    <li>导航三</li>
  </ul>
  <div class="clearfix"></div>
</div>
```

```css
.nav-wrap {
  background: #f8fafc;
}

.nav-wrap .clearfix {
  clear: both;
  height: 0;
  overflow: hidden;
}
```

把墙放在 `.nav-wrap` 内部后，墙会被推到这个容器内所有浮动元素的下方，成为容器里的正常流内容。因为墙是正常流里的块级元素，它会撑起容器的高度，于是父容器高度塌陷的问题也顺带解决了，绿色背景能够重新包住浮动子元素。

内墙法同时解决了两件事：清除浮动副作用，以及恢复父容器高度。但它和隔墙法一样，依然要往 HTML 里插入无意义的空节点。如果容器里本来就有其他正常流内容，也可以给最后一个正常流元素加 `clear: both`，省掉空 div，不过这种写法依赖内容结构，组件复用时容易失效。

## 十二、清除方式五：overflow hidden 与 BFC

`overflow` 本来是处理内容溢出显示方式的属性，当内容超出容器尺寸时，可以设置 `hidden` 裁剪、`auto` 或 `scroll` 出现滚动条。把它应用到父元素上，会额外触发一个影响页面布局的重要机制：让父元素形成 BFC。

BFC 全称 Block Formatting Context，块级格式化上下文，可以理解为一块独立的渲染区域。它有三个常用效果：内部的浮动元素会参与高度计算，从而让父容器包住浮动；内部元素与外部元素的 margin 不会互相折叠；BFC 元素不会与外部浮动元素重叠。

```css
.nav-wrap {
  overflow: hidden;
  background: #f8fafc;
}
```

给父容器设置 `overflow: hidden` 后，它成为 BFC，内部的浮动子元素被包含进来，父容器高度自动恢复；同时第二个导航列表作为外部元素不会贴到第一组浮动后面，因为它遇到的是已经包住浮动的容器。

```css
.clearfix-overflow {
  overflow: hidden;
}
```

这种写法的优点是纯 CSS，不需要改动 HTML，也不依赖伪元素。缺点是 `overflow: hidden` 有裁剪副作用：如果容器内部有下拉菜单、提示气泡、阴影超出边界，或者内容故意溢出显示，都会被裁掉。想把裁剪风险降到最低，可以用 `overflow: auto`，但可能出现滚动条；如果只想形成 BFC 且不想要裁剪和滚动条，现代 CSS 提供了专门属性 `display: flow-root`。

```css
.nav-wrap {
  display: flow-root;
}
```

`flow-root` 专门用来建立新的 BFC，不会像 `overflow: hidden` 那样裁剪内容，也不会出现滚动条，是现在清除浮动副作用最干净的父级方案。它的兼容性覆盖现代浏览器，老项目维护时遇到 `overflow: hidden` 清除浮动要能理解它的原因，新项目可以直接用 `flow-root` 或 flex。

```css
.bfc-demo {
  display: flow-root;
  border: 1px solid #cbd5e1;
  padding: 12px;
}

.bfc-demo .floated {
  float: left;
  width: 120px;
  height: 80px;
  background: #fca5a5;
}
```

## 十三、清除方式六：伪元素清除法

伪元素清除法是当前最主流、也最常被要求的写法。核心思想还是修墙，但不再往 HTML 里插空节点，而是给父元素添加一个 `::after` 伪元素作为尾元素，相当于在父元素内容末尾无形地修了一堵墙。

```css
.clearfix::after {
  content: "";
  display: block;
  clear: both;
}
```

配合使用：

```html
<div class="nav-wrap clearfix">
  <ul class="nav">
    <li>导航一</li>
    <li>导航二</li>
    <li>导航三</li>
  </ul>
</div>
```

`.clearfix::after` 生成的伪元素是 `.nav-wrap` 的最后一个子元素，它显示为块级盒子并设置了 `clear: both`，于是被推到所有浮动子元素下方，既阻止了外部元素贴靠，又撑开了父元素高度。HTML 结构完全不用多写一个 div，只需要给需要清浮动的父容器加一个类名。

工程里更完整的 clearfix 写法还会处理 IE6、IE7 的兼容：

```css
.clearfix::after {
  content: "";
  display: block;
  clear: both;
  height: 0;
  visibility: hidden;
}

.clearfix {
  zoom: 1;
}
```

`height: 0; visibility: hidden` 确保伪元素自身不占任何高度也不显示，只承担清除作用；`zoom: 1` 是旧版 IE 触发 hasLayout 的 hack，现代项目可以删掉。更现代的写法使用 `display: table` 代替 `display: block`，可以避免一些浏览器下的 margin 折叠问题：

```css
.clearfix::after {
  content: "";
  display: table;
  clear: both;
}
```

这里补充一点：clearfix 是加在**父容器**上的，不是加在浮动元素自身上。伪元素挂在父容器末尾才能把浮动包在父容器内部；如果把 clear 伪元素写在浮动元素自己身上，它随浮动元素一起脱离标准流，起不到撑开父容器的作用。

## 十四、两列与三列浮动布局演示

把浮动的贴靠、宽度收缩与清除方式结合起来，看一个完整的三列布局。三列各占 30%，前两列左浮动，第三列右浮动，中间靠剩余百分比自然形成间隔，最后用 clearfix 恢复父容器高度。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    .layout {
      width: 90%;
      max-width: 960px;
      margin: 0 auto;
      background: #f1f5f9;
    }

    .layout::after {
      content: "";
      display: table;
      clear: both;
    }

    .col {
      width: 30%;
      padding: 16px;
      background: #dbeafe;
      color: #1e3a8a;
    }

    .col--1 {
      float: left;
    }

    .col--2 {
      float: left;
      background: #bfdbfe;
    }

    .col--3 {
      float: right;
      background: #93c5fd;
    }

    .footer {
      height: 48px;
      margin-top: 16px;
      background: #334155;
      color: #ffffff;
      line-height: 48px;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="layout">
    <div class="col col--1">第一列</div>
    <div class="col col--2">第二列</div>
    <div class="col col--3">第三列</div>
  </div>
  <div class="footer">底部区域</div>
</body>
</html>
```

三列总宽 90%，剩余 10% 分成两段间隙，视觉上均匀分布在三列之间。`.layout::after` 把父容器高度撑开，后方的 `.footer` 正常排在下面，不会被浮动列盖住。如果把 `::after` 规则删掉，`.layout` 高度会变成 0，`.footer` 会往上移动到列的下方甚至被列遮挡，这就是清除浮动在真实页面里的作用。

两列布局的写法更简单，左右两栏各 48%，一左一右浮动，中间自然留 4% 空隙。要固定中间间距，可以用 `calc` 计算宽度，这也是浮动时代常见的写法：

```css
.col--left {
  float: left;
  width: calc(50% - 10px);
}

.col--right {
  float: right;
  width: calc(50% - 10px);
}
```

## 十五、现代替代方案与浮动现状

把清除浮动的六种方案排成一条时间线：加高法是原始思路，有高度的盒子才能关住浮动；clear 属性是专门属性，解决了方向问题，但有历史兼容问题；隔墙法和内墙法是在两者基础上的结构补丁；`overflow: hidden` 借 BFC 之力实现纯 CSS 清除，却带来裁剪副作用；伪元素清除法用 `::after` 配合 clear 成为多年来最流行的方案；`display: flow-root` 则是现代 CSS 给出的无副作用 BFC 方案。

但更根本的变化在于布局本身。今天已经不需要再用浮动做页面布局了。弹性盒 `flex` 一行代码就能实现水平居中、垂直居中、等分列宽、自动换行；网格 `grid` 能直接定义两维栅格、行列间距、区域命名。想用浮动拼一个三列等高布局，要处理高度对齐、清除浮动、边距叠加一堆麻烦，换成 flex 只需要 `display: flex; gap: 20px;`。

```css
.modern-layout {
  display: flex;
  gap: 24px;
  max-width: 960px;
  margin: 0 auto;
}

.modern-layout .col {
  flex: 1;
  padding: 16px;
  background: #dbeafe;
}
```

浮动如今真正的用武之地只剩下文字环绕。比如文章正文里插入一张配图，讲图片浮动在左侧让文字环绕，或者用 `shape-outside` 让文字沿着圆形头像排布。

```css
.article {
  width: 600px;
  line-height: 1.8;
}

.article .avatar {
  float: left;
  width: 96px;
  height: 96px;
  margin: 4px 16px 8px 0;
  border-radius: 50%;
  shape-outside: circle(50%);
}
```

当然，维护十年以上的老项目里仍然会见到大量浮动布局与 clearfix。除非项目要兼容 IE6、IE7，否则新项目不需要再用浮动搭布局；但阅读老代码、回答面试题、修复样式 bug 时，这套知识仍然是必备的基本功。

## 十六、面试真题与选择题解析

第一类真题是「清除浮动的方法有哪些」。按演进顺序回答最显底气：一是给父元素加高，核心是有高度的盒子才能关住浮动，要求高度大于浮动子元素；二是给后续元素设置 `clear: both`，clear 是专门清浮动的属性，记得提到外边距折叠可能造成 margin 失效的假象；三是隔墙法，在两个浮动块之间插一个空的 `clear: both` 的 div；四是内墙法，把清除元素放进浮动容器末尾，同时能恢复父高度；五是给父元素设置 `overflow: hidden` 或 `auto`，让它形成 BFC 自动包住浮动；六是伪元素清除法，给父元素加 `::after`，设置 `content: ""; display: block; clear: both;`，这是目前最主流的写法。最后可以补一句现代方案 `display: flow-root` 与 flex、grid 布局。

第二类是选择题。题目通常问「以下哪些能清除浮动」或「以下不能清除浮动的是」，选项一般包含四类：空 div 设置 `clear: both`、`clear` 属性、`overflow: hidden`、`hover` 伪类选择器。解析思路是：空 div 加 clear both 属于隔墙法，能清除；`clear` 属性本来就是清除浮动的专用属性，能清除；`overflow: hidden` 让父元素形成 BFC，能包住浮动；`hover` 是鼠标悬停伪类，与清除浮动没有任何关系，不能清除。所以选「能清除」时选前三项，问「不能清除」时选 hover。

如果面试官追问「伪元素清除法和隔墙法是什么关系」，可以答：本质相同，都是在浮动元素后面放一个清除元素，区别是隔墙法需要真实 DOM 节点，伪元素清除法用父元素的 `::after` 生成，不增加 HTML 结构，所以成为主流。再追问「为什么 overflow hidden 能清除浮动」，答：它让父元素创建 BFC，BFC 在计算高度时会包含内部浮动元素，同时独立渲染区域不受外部浮动影响。

## 常见坑

- 把浮动当成布局属性来讲，忽略了它最初用于文字环绕的设计目的。
- 认为浮动脱离标准流就等于从渲染树消失，其实浮动元素依然参与渲染，只是不占标准流位置。
- 给浮动元素设置 `margin: 0 auto` 想让它水平居中，浮动元素的 auto 外边距不会平分剩余空间。
- 父元素设了高度但小于浮动子元素高度，仍然关不住浮动。
- 清除浮动只写 clear 却忘了它要加在后续元素或父元素伪元素上，加在浮动元素自身上起不到作用。
- 以为 clear 必然导致 margin 失效，现代浏览器里更常见的原因是外边距折叠。
- 空 div 隔墙法把清除元素插入两个浮动块之间却忘了 `clear: both`。
- 给父元素 `overflow: hidden` 清浮动后，把下拉菜单、超出边界的提示气泡一起裁掉了。
- 伪元素 clearfix 写在浮动元素自身上而不是父容器上，父元素高度依旧塌陷。
- 把浮动元素宽度设为 30% 却给每一列加 padding 却没写 `box-sizing: border-box`，三列总宽超出 100% 导致最后一列换行。
- 浮动元素高度不一致时期望像 flex 一样自动等高，浮动并不会自动撑齐同排元素高度。
- 在 float 上写 `float: center`，浮动只有 left、right、none 以及逻辑方向值，没有 center。

## 面试官会问什么

**问：浮动有哪些特性？**

答：三大特性。第一是脱离标准流，元素原来的位置不占空间，后面的普通块级元素会向上补位；第二是互相贴靠，多个浮动元素会在同一行依次贴靠，空间不够才换行，换行后仍尽量贴靠，完全放不下才会互相遮挡；第三是宽度收缩，块级元素浮动后如果没有设置宽度，会收缩为内容宽度，同时生成块级盒子，行内元素浮动后也能设置宽高。

**问：清除浮动的方法有哪些？**

答：六种常见方法。给父元素设置高度，高度要大于浮动子元素；给后续元素设置 `clear: both`；隔墙法，在两个浮动块之间插入空 div 并设置 clear both；内墙法，把清除元素放到浮动容器内部末尾，顺便撑开父高度；给父元素设置 `overflow: hidden` 或 `auto` 形成 BFC；给父元素添加 `::after` 伪元素设置 content 为空、display 为 block、clear 为 both，也就是目前最主流的伪元素清除法。现代还可以用 `display: flow-root` 形成 BFC，或用 flex、grid 直接替代浮动布局。

**问：为什么要清除浮动？**

答：浮动元素脱离标准流后，父元素的高度统计不到浮动子元素，会出现父容器高度塌陷，后续兄弟元素顶上来被浮动元素遮挡；另外浮动元素有贴靠性，后续浮动内容会粘到前面浮动内容后面，破坏预期的换行结构。清除浮动就是消除这些副作用，让父容器重新包住浮动子元素，让后续内容回到正确位置。

**问：overflow: hidden 为什么可以清除浮动？**

答：给父元素设置 `overflow: hidden` 会触发它生成 BFC，也就是块级格式化上下文。BFC 是一块独立的渲染区域，计算高度时会把内部的浮动子元素包含进去，所以父元素重新有了高度；同时这块区域不会受到外部浮动元素的影响，外部元素也不会贴进来。它的副作用是可能裁剪溢出内容，所以现代常用 `display: flow-root` 或伪元素方案。

**问：伪元素清除法怎么写，为什么它能生效？**

答：给父容器加类，写 `.clearfix::after { content: ""; display: block; clear: both; }`，旧项目可加 `height: 0; visibility: hidden; zoom: 1`。`::after` 会在父容器内部末尾生成一个块级伪元素，clear both 把它推到所有浮动子元素下方，它作为正常流内容撑开了父容器高度，同时隔开了外部内容。它比空 div 更干净，不改 HTML 结构。

**问：现在做页面布局还会用浮动吗？**

答：页面框架布局基本不用浮动了，改用 flex 和 grid。浮动当初并不负责布局，是当年缺乏布局属性时的权宜之计。现在浮动主要只剩文字环绕场景，比如文章配图、用 `shape-outside` 做图文混排。只有维护需要兼容 IE6、IE7 的老项目时，才会继续见到浮动布局和 clearfix。

## 总结

浮动这条线可以用一句话串起来：它原本为文字环绕而生，后来被借去搭布局，三大特性（脱标、贴靠、宽度收缩）既让它能拼出多列，也带来了父高塌陷与贴靠错位两类副作用。于是有了清除浮动的六种演进：加高法要求高度大于浮动元素、clear 属性专门清浮动但受外边距折叠与旧浏览器影响、隔墙法插空 div、内墙法把墙修进容器内部、`overflow: hidden` 借 BFC 之力、伪元素清除法用 `::after` 无形修墙，现代则是 `display: flow-root`。

面试时按「清除方法六种加现代方案」回答，再补上 BFC 原理与选择题里 hover 伪类无关的判断，这道高频题就答稳了。实际开发里除了文字环绕和老项目维护，布局优先选 flex 与 grid。

---

⬅️ 上一篇：[隐藏元素方式总结](/2026/12/05/duiyi/1669-interview-m02-003/) ｜ 下一篇：[定位总结](/2026/12/05/duiyi/1671-interview-m02-005/) ➡️ ｜ 返回模块 ｜ 所属合集
