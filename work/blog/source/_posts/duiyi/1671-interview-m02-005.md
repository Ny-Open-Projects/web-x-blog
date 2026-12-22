---
disableNunjucks: true
title: "CSS 定位全解：五种 position 与绝对定位参考点"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS 定位全解：五种 position 与绝对定位参考点
> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 22 分钟

定位是 CSS 面试的又一座大山，常见问题包括 position 有哪些值、各自怎么用、相对定位与绝对定位与固定定位有什么区别。真正拉开差距的是参考点：绝对定位在没有定位祖先时到底相对谁，bottom 为什么和 top 表现不一样，页面滚动后又该怎么算。这篇先把定位与布局的概念分开，再逐个拆解 static、relative、absolute、fixed、sticky 五种方案，重点讲透参考点规则和子绝父相。

## 你将学到

- 定位与布局的本质区别，以及五种 position 取值的定位方案
- 相对定位的偏移方向、不脱标与子绝父相两大作用
- 绝对定位脱标后 display 块级化与宽度收缩的表现
- 绝对定位的参考点规则：定位祖先的 padding box 与初始包含块
- bottom 参考首屏高度的经典校招题推导过程
- 固定定位 fixed 与粘性定位 sticky 的适用场景与生效条件
- 面试题答题模板、五种方案对比表与常见坑

## 一、定位与布局的区别

学定位之前先把两个概念分开：布局是布局，定位是定位。

布局针对整个页面，解决的是页面宏观结构问题：页面要两栏还是三栏，侧边栏固定在左还是右，内容区占多大比例，栅格怎么划分。布局的属性有浮动、弹性盒、网格、表格布局这些。

定位针对某一个元素，解决的是单个元素放在页面哪个位置的问题：弹窗要盖在屏幕正中间，返回顶部按钮要固定在右下角，角标要贴在头像右上角，下拉菜单要挂在导航项下面。定位的属性是 `position` 加上 `top`、`right`、`bottom`、`left` 四个偏移属性。

这两套体系经常配合使用。一个页面先用 flex 或 grid 搭好整体框架，再用绝对定位把装饰性的角标、悬浮的弹窗定位到指定位置。如果把两者混为一谈，就会问出「用定位怎么做三栏布局」这种别扭的问题，答起来也别扭。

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

    .page {
      display: grid;
      grid-template-columns: 200px 1fr;
      min-height: 100vh;
    }

    .sidebar {
      background: #1e293b;
      color: #ffffff;
      padding: 16px;
    }

    .content {
      position: relative;
      padding: 24px;
      background: #f8fafc;
    }

    .badge {
      position: absolute;
      top: 12px;
      right: 12px;
      padding: 4px 10px;
      border-radius: 999px;
      background: #ef4444;
      color: #ffffff;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="page">
    <aside class="sidebar">侧边栏布局</aside>
    <main class="content">
      内容区布局
      <span class="badge">NEW</span>
    </main>
  </div>
</body>
</html>
```

页面的两栏结构由 grid 负责，这是布局；内容区右上角的红色角标由 `position: absolute` 加 `top`、`right` 负责，这是定位。两者各司其职，互不代替。

## 二、静态定位 static

`position: static` 是所有元素的默认值，也就是标准流定位。它遵循正常的文档流规则：块级元素独占一行，行内元素共享一行，元素位置由它在 HTML 中的顺序和盒模型尺寸决定。

静态定位有两个关键特点：元素按标准流排列，并且 `top`、`right`、`bottom`、`left` 以及 `z-index` 对静态定位元素无效。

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

    .block {
      width: 100px;
      height: 100px;
      background: #ef4444;
      position: static;
      top: 100px;
      left: 100px;
    }

    .inline {
      display: inline;
      padding: 4px 8px;
      background: #bfdbfe;
    }
  </style>
</head>
<body>
  <div class="block">块级 div</div>
  <span class="inline">行内 span 一</span>
  <span class="inline">行内 span 二</span>
</body>
</html>
```

虽然 `.block` 写了 `top: 100px; left: 100px`，但它依然是静态定位，这两个声明完全不会生效，红色方块仍然从页面左上角正常排布。两个 `span` 共享一行紧挨着排列，也不能通过 width 和 height 改变尺寸。这就是标准流的样子。

静态定位看起来平淡，但它是理解相对定位和绝对定位的基准。后面的偏移方向、参考点计算，都建立在「元素原本在标准流里的位置」这个概念上。

## 三、相对定位 relative 的偏移规则

`position: relative` 相对元素自己在标准流中的位置进行偏移，并且不脱离标准流。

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

    .box {
      width: 100px;
      height: 100px;
      border: 1px solid #334155;
      line-height: 100px;
      text-align: center;
      background: #f1f5f9;
    }

    .two {
      position: relative;
      top: 50px;
      left: 50px;
      background: #fca5a5;
    }
  </style>
</head>
<body>
  <div class="box one">one</div>
  <div class="box two">two</div>
  <div class="box three">three</div>
</body>
</html>
```

页面里三个 100px 盒子纵向排列。给第二个盒子设置 `position: relative; top: 50px; left: 50px;` 之后，刷新可以看到：

- 第二个盒子向右移动了 50px，向下移动了 50px；
- 第一个盒子位置不变；
- 第三个盒子仍然留在原来第二个盒子下方的位置，没有跟着往上补位。

第三点说明相对定位不脱离标准流。第二个盒子在标准流里的原始位置仍然占着 100px 高度，所以第三个盒子的纵坐标还是 200px。如果第二个盒子下移 50px，它下半部分会和第三个盒子重叠。

为什么 `left: 50px` 反而向右移？这是初学者最容易犯迷糊的地方。可以把 `left` 理解为「元素必须偏移到原位置左边 50px 的位置」，也就是它自己在原位置的基础上往左留出 50px 的距离，实际视觉效果就是盒子向右移动了 50px。同理 `top: 50px` 表示元素上边缘距离原位置的上边往下 50px，视觉上向下移动。记忆口诀是：设置的 left/top 是往哪个方向推开原位置，盒子就反方向移动。

```css
.move-right {
  position: relative;
  left: 30px;  /* 视觉向右 */
  top: 20px;   /* 视觉向下 */
}

.move-left {
  position: relative;
  right: 30px; /* 视觉向左 */
  bottom: 20px; /* 视觉向上 */
}
```

同时设置 `left` 和 `right` 时，在从左到右书写的文档里 `left` 生效，`right` 被忽略；同时设置 `top` 和 `bottom` 时 `top` 生效。百分比偏移值相对包含块的宽度或高度计算。相对定位元素偏移后仍然参与兄弟元素布局，这一点和绝对定位完全不同。

## 四、相对定位的两个作用

相对定位的日常用途可以归为两类。

第一类是微调元素位置。比如按钮图标和文字基线差了两个像素，下拉面板需要稍微往右挪一点，表单提示需要往下移 4px，这些场景用 `position: relative; top: 2px` 动一下，不需要改动父容器布局，也不会影响兄弟元素的位置。

```css
.icon-text {
  position: relative;
  top: 1px;
}

.tooltip-offset {
  position: relative;
  left: 8px;
}
```

第二类是给绝对定位提供参考点，也就是常说的子绝父相。父元素设置 `position: relative`，它不脱离标准流，页面结构不受影响，同时成为后代绝对定位元素的包含块。子元素设置 `position: absolute` 后就可以相对父元素定位到任意角落。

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

    .card {
      position: relative;
      width: 260px;
      height: 140px;
      padding: 16px;
      border-radius: 12px;
      background: #e0f2fe;
    }

    .card__title {
      font-size: 16px;
      font-weight: bold;
      color: #0f172a;
    }

    .card__corner {
      position: absolute;
      top: 0;
      right: 0;
      padding: 4px 10px;
      border-radius: 0 12px 0 12px;
      background: #0ea5e9;
      color: #ffffff;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="card__title">卡片标题</div>
    <div class="card__corner">角标</div>
  </div>
</body>
</html>
```

`.card` 设了 `position: relative` 但不设置任何偏移值，它照常待在标准流里；`.card__corner` 设绝对定位后，`top: 0; right: 0` 就贴合到 `.card` 的右上角。如果 `.card` 不设 relative，角标会跑到页面右上角去。这就是为什么「子绝父相」几乎是定位布局的默认套路。

相对定位还有两个隐含作用：当给相对定位元素设置非 auto 的 `z-index` 时，它会创建层叠上下文；绝对定位元素也会以它作为参考点。这些在后面的层叠章节里还会遇到。

## 五、绝对定位 absolute 的脱标与块级化

`position: absolute` 是面试重点，它的核心行为是让元素脱离文档流，并相对离它最近的定位祖先进行偏移。

先用简化版代码观察脱标效果：三个盒子同样是 100px 宽高，第二个从 relative 改为 absolute，并去掉偏移值。此时第二个盒子会脱离标准流，第三个盒子立刻上移补位。

```css
.box {
  width: 100px;
  height: 100px;
  border: 1px solid #334155;
  line-height: 100px;
  text-align: center;
  background: #f1f5f9;
}

.two-absolute {
  position: absolute;
  top: 120px;
  left: 20px;
  background: #fca5a5;
}
```

上移效果就像水流中的木桩被拔走，后面的水自然冲过来。绝对定位元素不仅不占标准流位置，它的高度也不参与父元素高度计算，所以父元素同样会高度塌陷，需要清浮动或给父元素定高、形成 BFC 来包含它。

绝对定位还会让元素的 `display` 计算值块级化。行内元素加上绝对定位后，即使没有写 `display: block`，也能设置宽高和上下内边距。

```html
<span class="inline-absolute">行内元素绝对定位</span>
```

```css
.inline-absolute {
  position: absolute;
  top: 40px;
  left: 40px;
  width: 160px;
  height: 80px;
  background: #34d399;
}
```

原本 `span` 是行内元素，宽高声明无效；设置绝对定位后宽高立即生效，说明它的展示类型已经变成块级盒子。浏览器这么做的逻辑是：绝对定位元素要独立占据一块区域并参与定位计算，行内模型无法满足，所以强制块级化。

绝对定位元素没有设置宽度时，宽度规则也从「撑满父容器」变成「收缩适应」。如果同时设置了 `left` 和 `right`，元素宽度由这两个偏移值共同决定；只设 `left` 不设宽度时，宽度收缩到内容宽度。这和相对定位保留原布局宽度完全不同。

```css
.abs-stretch {
  position: absolute;
  left: 20px;
  right: 20px;
  top: 10px;
  height: 60px;
  background: #a78bfa;
}
```

这段样式让元素在包含块内左右各留 20px，宽度自动拉伸到剩余空间。弹窗遮罩、全宽提示条常用这种写法。

## 六、绝对定位的参考点规则

绝对定位的偏移值取决于它的包含块。规则是：绝对定位元素相对离它最近的、定位了的祖先元素的内边距盒（padding box）进行偏移；如果找不到任何定位祖先，就相对初始包含块定位。

先看没有定位祖先的情况：

```css
.absolute-no-ancestor {
  position: absolute;
  left: 100px;
  top: 50px;
  width: 80px;
  height: 80px;
  background: #f97316;
}
```

页面上只有一个绝对定位元素，它没有任何祖先设置 `position: relative`、`absolute`、`fixed` 或 `sticky`。此时它的包含块是初始包含块，尺寸等于视口大小，原点位于页面文档的左上角，所以 `left: 100px; top: 50px` 把它的左上角放在距离页面左边 100px、顶部 50px 的位置。

这里有两个容易混淆的表述。第一个是「相对页面左上角还是浏览器窗口左上角」。初始包含块的原点位于文档左上角，页面没有滚动时它和视口左上角重合；一旦页面向下滚动，绝对定位元素会跟着文档一起滚走，它相对页面文档的坐标不变，相对当前视口的名次变了。所以只能说它的包含块以文档原点为起点，不能用「固定在浏览器窗口左上角」来理解，那是 fixed 的行为。

第二个是使用 `bottom` 偏移时的特殊表现。当绝对定位没有定位祖先，且用 `bottom` 描述位置时，参照的是初始包含块的下沿，也就是首屏高度对应的位置，而不是整张长页面的最底部。这就是经典校招题的考点，下一节详细算一遍。

当存在定位祖先时，参考点变为该祖先 padding box 的左上角。padding box 位于 border 之内、content 之外，所以子元素 `top: 0; left: 0` 会贴在 border 内边缘，而不是覆盖父元素边框，也不会被父元素的 padding 推入内容区。

```css
.parent-box {
  position: relative;
  width: 300px;
  height: 200px;
  padding: 20px;
  border: 10px solid #334155;
  background: #e2e8f0;
}

.child-box {
  position: absolute;
  top: 0;
  left: 0;
  width: 60px;
  height: 60px;
  background: #ef4444;
}
```

运行后，红色小方块贴在父容器 border 内侧的左上角，不会压在深色边框上，也不会从 20px 内边距之后开始。如果写成 `top: 50%; left: 50%`，百分比参照的也是 padding box 的宽高，而不是 content box。这是绝对定位百分比居中与 padding、border 叠加时经常算错的地方。

## 七、bottom 与首屏参考的校招真题

来看一道经典题：浏览器窗口高度 600px，页面总高度远大于窗口且已经向下滚动 200px。页面中有一个 DIV，宽高都是 100px，样式为 `position: absolute; left: 200px; bottom: 200px;`。请在图中画出盒子位置并标出必要尺寸。

要解这道题，必须把坐标拆成两层：文档坐标与视口坐标。

第一步确定包含块。这个 DIV 没有定位祖先，包含块是初始包含块。初始包含块的原点在文档左上角，尺寸等于视口尺寸，所以高度是 600px，也就是说初始包含块的下沿在文档纵坐标 y 等于 600px 处。

第二步用 `bottom: 200px` 计算盒子的文档坐标。`bottom` 表示盒子下边缘距离包含块下沿 200px，所以盒子下边缘在 y = 600 - 200 = 400px，盒子高 100px，上边缘在 y = 400 - 100 = 300px。`left: 200px` 表示盒子左边缘距离包含块左沿 200px，横坐标为 200px。

第三步把文档坐标换算成滚动 200px 后的视口坐标。页面滚动 200px 后，文档纵坐标 y 对应的视口纵坐标是 y - 200。所以盒子在视口里出现在顶部往下 300 - 200 = 100px，底部在 400 - 200 = 200px 处。如果画在一张标有当前视口的图上，盒子左上角位于视口左边缘 200px、上边缘 100px 的位置。

常见错误有三种。第一种把 `bottom: 200px` 理解成距离页面底部 200px，如果页面总高 5000px，盒子会被算到 4800px 附近，完全错误，因为包含块默认是初始包含块而不是整个文档高度。第二种把它当成相对当前视口下沿定位，忽略页面已经滚动了 200px，这会得到不同的结果。第三种把它和 fixed 混为一谈，以为滚动时盒子不动，实际上绝对定位元素跟着文档滚动，它的文档纵坐标固定是 300px，滚动越往后它在视口里越靠上。

```css
.quiz-box {
  position: absolute;
  left: 200px;
  bottom: 200px;
  width: 100px;
  height: 100px;
  background: #ef4444;
}
```

可以在本地用这段代码验证。给 `body` 设置 `height: 5000px`，页面滚动 200px 后打开控制台读取 `.quiz-box.getBoundingClientRect().top`，会看到大约是 100px，与上面的推导一致。注意浏览器视口高度若与本机不同，要先设置固定高度的视口再验证。

如果给这个 DIV 外面再包一个 `position: relative` 的容器，它的包含块就变成那个容器，`bottom: 200px` 参照容器下沿，前面的首屏计算立刻失效。这再次说明参考点完全由最近的定位祖先把持。

## 八、最近定位祖先与层层嵌套案例

包含块取「离自己最近的、定位了的祖先元素」。注意两个限定词：必须是祖先元素，不一定是直接父元素；必须是定位了的，普通 `position: static` 祖先不参与。

看三层嵌套结构：外层 `.one` 宽高 200px，中间 `.two` 宽高 100px，内层 `.three` 宽高 50px，三者都设置绝对定位，各自偏移都设为 `top: 0; left: 0`。

```html
<div class="one">
  <div class="two">
    <div class="three"></div>
  </div>
</div>
```

```css
.one,
.two,
.three {
  position: absolute;
  top: 0;
  left: 0;
}

.one {
  width: 200px;
  height: 200px;
  background: #bfdbfe;
}

.two {
  width: 100px;
  height: 100px;
  background: #fca5a5;
}

.three {
  width: 50px;
  height: 50px;
  background: #86efac;
}
```

结果层级非常分明：`.three` 的参考点是 `.two`，因为它向上找定位祖先，第一个遇到的就是 `.two`，而不是最外层的 `.one`。`.two` 的参考点是 `.one`。三个盒子各自贴在自己的参考点左上角。

现在把 `.two` 的定位去掉，改用 margin 把它偏移 30px：

```css
.two {
  width: 100px;
  height: 100px;
  margin: 30px 0 0 30px;
  background: #fca5a5;
}
```

再次查看，`.three` 的参考点变成了 `.one`。原因很直接：`.two` 现在没有定位，不具备成为包含块的资格，`.three` 继续往上找，下一个定位祖先是 `.one`。这就是「你没定位，就不配当参考点」。

还有一种比定位更隐蔽的包含块创建方式：祖先元素设置 `transform`、`perspective`、`filter`、`contain: layout` 或 `will-change` 相关属性时，也会为后代绝对定位和固定定位元素创建包含块，即使祖先 `position: static`。实际项目里常见场景是父容器用了 `transform: translateY(...)` 做动效，结果里面的 `position: fixed` 弹窗不再相对视口固定，而是相对这个父容器定位。遇到这种问题，要么把弹窗挂到 body 下，要么检查祖先链上有没有 transform。

```css
.transformed-parent {
  transform: translateY(0);
  /* 该元素会成为后代 fixed 元素的包含块 */
}
```

## 九、子绝父相与 padding、border 细节

子绝父相是定位最常见的组合：父元素 `position: relative`，子元素 `position: absolute`。父元素相对定位后不脱标，仍然占据原来的布局位置，页面结构不受影响；子元素相对父元素的 padding box 定位，可以方便地贴到父元素的四个角、居中对齐或铺满父容器。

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

    .card {
      position: relative;
      width: 320px;
      height: 180px;
      padding: 24px;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      background: #ffffff;
    }

    .card__cover {
      width: 100%;
      height: 64px;
      border-radius: 8px;
      background: #dbeafe;
    }

    .card__badge {
      position: absolute;
      top: 12px;
      right: 12px;
      padding: 2px 8px;
      border-radius: 4px;
      background: #ef4444;
      color: #ffffff;
      font-size: 12px;
    }

    .card__mask {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 12px;
      background: rgb(15 23 42 / 45%);
      color: #ffffff;
      opacity: 0;
      transition: opacity 0.2s ease;
    }

    .card:hover .card__mask {
      opacity: 1;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="card__cover"></div>
    <span class="card__badge">热卖</span>
    <div class="card__mask">查看详情</div>
  </div>
</body>
</html>
```

这张卡片里有两个绝对定位子元素。`.card__badge` 用 `top: 12px; right: 12px` 贴在右上角；`.card__mask` 用 `inset: 0` 铺满父容器的 padding box，因为父容器 padding 是 24px，inset 0 覆盖的是包含 padding 的区域，所以遮罩能完整覆盖卡片内容区与内边距，但不会盖住 1px 边框。如果你希望遮罩连边框也盖住，可以让遮罩相对更外层的容器定位，或者把边框改成 `box-shadow` 实现。

子绝父相的另一个细节是绝对定位子元素默认会叠在父元素内容上方。父元素内部的文字、普通块级子元素会被绝对定位子元素覆盖，除非它们也参与定位并设置了更高的 `z-index`。做角标时通常希望角标盖在图片上，这正是想要的效果。

```css
.label {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  left: 12px;
  padding: 2px 8px;
  background: #0ea5e9;
  color: #ffffff;
  border-radius: 4px;
}
```

这段样式让标签在父容器里垂直居中并靠左 12px，是子绝父相的又一典型用法。注意 `top: 50%` 参照父容器 padding box 高度，再配合 `translateY(-50%)` 回拉自身一半高度。

## 十、固定定位 fixed

`position: fixed` 可以看作一种特殊的绝对定位。它同样脱离标准流，同样会块级化、宽度收缩，特殊之处在于它的包含块通常是视口，元素位置相对于浏览器窗口固定，页面怎么滚动盒子都停在视口同一位置。

典型应用是固定在页面两侧的广告、右下角的返回顶部按钮、顶部固定导航栏、底部固定操作栏。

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
      height: 5000px;
      background: linear-gradient(#f8fafc, #cbd5e1);
    }

    .to-top {
      position: fixed;
      right: 32px;
      bottom: 32px;
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: #2563eb;
      color: #ffffff;
      line-height: 48px;
      text-align: center;
      box-shadow: 0 8px 20px rgb(37 99 235 / 35%);
    }

    .side-ad {
      position: fixed;
      left: 24px;
      top: 50%;
      transform: translateY(-50%);
      width: 120px;
      height: 240px;
      border-radius: 8px;
      background: #f59e0b;
    }
  </style>
</head>
<body>
  <div class="side-ad">侧边广告</div>
  <div class="to-top">顶部</div>
</body>
</html>
```

`body` 高度设为 5000px 让页面可以滚动，两个 fixed 元素无论怎么滚都停留在视口对应位置。返回顶部按钮用 `right: 32px; bottom: 32px` 钉在右下角；侧边广告用 `left: 24px; top: 50%` 加 transform 垂直居中。

使用 fixed 有两个容易踩的坑。

第一，祖先元素有 `transform`、`perspective`、`filter`、`backdrop-filter`、`contain: paint` 等属性时，fixed 元素的包含块会变成这个祖先，导致它不再相对视口固定，而是相对祖先滚动。这是很多轮播图组件、动画容器里弹窗定位错乱的原因。

第二，fixed 元素脱离文档流，会覆盖在普通内容上方。顶部固定导航栏需要给下方内容预留 `padding-top` 或 `margin-top`，否则首屏内容会被导航栏盖住。底部固定操作栏同理，要给页面底部留出安全距离。

```css
.fixed-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 56px;
  background: #0f172a;
  color: #ffffff;
  z-index: 10;
}

.page-content {
  padding-top: 56px;
}
```

当页面需要多个 fixed 层叠加时，别忘了设置 `z-index` 明确层级，导航栏、遮罩、弹窗、轻提示的层级顺序一般按从低到高递增。

## 十一、粘性定位 sticky 的生效条件

`position: sticky` 是 CSS 3 新增的定位方式，常说成粘性定位或磁性定位。它结合了相对定位与固定定位的特点：在滚动到阈值之前，元素表现得像普通相对定位元素跟着文档流走；当元素滚动到设定的阈值位置时，它会像固定定位一样吸附住；继续滚动超出父容器范围后，它会被父容器边界带走。

sticky 的兼容性可以通过 Can I Use 网站查询，现代浏览器基本已经支持，Safari 较老版本需要加 `-webkit-sticky` 前缀，实际项目用 autoprefixer 处理即可。

让 sticky 正常生效需要满足几个条件：

1. 必须设置至少一个非 auto 的阈值属性，也就是 `top`、`right`、`bottom`、`left` 中至少一个，最常用的是 `top: 0` 或 `top: 20px`。没有阈值时元素无法知道在什么位置吸附，表现和普通相对定位一样。
2. 元素的父容器高度必须大于元素自身高度，要有足够的可滚动空间。如果父容器高度和 sticky 元素一样高，元素根本滚不出参考区，就看不到吸附效果。
3. 滚动必须发生在祖先滚动容器里，通常是页面视口或某个 `overflow: auto` 的容器。如果祖先元素设置了 `overflow: hidden` 且祖先本身不滚动，sticky 元素会被限制在这个祖先内，无法相对页面视口吸附。因此常见错误是整个页面主体包了一层 `overflow-x: hidden`，导致 sticky 失效。
4. sticky 元素的定位范围被父容器约束，它不会脱离父容器跑出去。当父容器底部滚过 sticky 元素时，sticky 元素会跟着父容器一起被推走。

另外在 flex 布局里，如果 sticky 元素作为 flex 子项被 `align-items: stretch` 拉成和父容器等高，它也没有可吸附的移动空间，可以给这个子项设置 `align-self: flex-start` 让它只占自身高度。

```css
.sticky-block {
  position: sticky;
  top: 0;
  z-index: 5;
}
```

## 十二、sticky 吸顶导航实现

最常见的 sticky 用例是长页面吸顶导航。页面滚动时导航条跟随滚动到接近视口顶部，到达阈值后固定吸住，下面内容继续滚过导航下方。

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
      height: 3000px;
      background: #f8fafc;
      font-family: sans-serif;
    }

    .hero {
      height: 240px;
      background: #1e3a8a;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
    }

    .section {
      max-width: 800px;
      margin: 0 auto;
      padding: 24px;
    }

    .tabs {
      position: sticky;
      top: 20px;
      display: flex;
      gap: 12px;
      padding: 12px 16px;
      margin-bottom: 24px;
      border-radius: 10px;
      background: #ffffff;
      box-shadow: 0 6px 18px rgb(15 23 42 / 12%);
    }

    .tabs button {
      padding: 6px 14px;
      border: 0;
      border-radius: 6px;
      background: #e2e8f0;
      cursor: pointer;
    }

    .article {
      padding: 20px;
      border-radius: 10px;
      background: #ffffff;
      line-height: 1.9;
      color: #334155;
    }

    .article p {
      margin-bottom: 16px;
    }
  </style>
</head>
<body>
  <div class="hero">页面顶部区域</div>
  <div class="section">
    <div class="tabs">
      <button type="button">概览</button>
      <button type="button">目录</button>
      <button type="button">评论</button>
    </div>
    <div class="article">
      <p>正文第一段，页面滚动时观察上方导航栏在接近顶部 20px 处吸附住。</p>
      <p>正文第二段，继续滚动，导航条保持固定，内容从导航下方滚过。</p>
      <p>正文第三段，导航条的吸附范围被它的父容器 section 约束。</p>
      <p>正文第四段，当父容器底部快滚出视口时，导航条会被父容器带着一起离开。</p>
      <p>正文第五段，用来把页面撑高，方便观察吸顶效果。</p>
      <p>正文第六段，实际项目里通常把 tabs 多复制几段或者加上更多内容。</p>
      <p>正文第七段，sticky 的 top 20px 表示元素上边缘距离视口顶部 20px 时吸附。</p>
      <p>正文第八段，滚动回顶部时导航条恢复原来的位置，一切复原。</p>
    </div>
  </div>
</body>
</html>
```

这个例子里 `.tabs` 位于 `.section` 内部，设置了 `position: sticky; top: 20px;`。页面刚打开时导航条在 hero 区域下方正常排布；向下滚动到导航条顶部距离视口顶部 20px 时，它开始吸住不动，滚动条继续往下，正文从它下方滚过；当 `.section` 的底部接近视口，`.tabs` 会被 `.section` 的下边界推走，跟随页面离开。

如果去掉 `top: 20px` 阈值，`.tabs` 不会吸顶，只会随页面正常滚走。如果把页面某个祖先加上 `overflow: hidden`，`.tabs` 也吸不住，因为它的滚动上下文被限制在那个离屏的祖先里。验证时可以在开发者工具里依次注释声明，直接观察效果变化。

sticky 除了吸顶导航，还常用于吸底操作栏、侧边目录跟随、表头吸顶、聊天输入框固定在底部等场景。使用时把握一个原则：sticky 元素被它的父容器约束，父容器有多高，它能在里面滑动的范围就有多大，不要指望它脱离父容器永远钉在屏幕上。

## 十三、五种定位方案对比

把五种定位方案放在一张表里，用位置参考、是否脱标、使用场景三个维度对比。

| 定位方案 | 是否脱离标准流 | 偏移参考点 | 常见用途 |
| --- | --- | --- | --- |
| `static` | 否 | 无，偏移属性无效 | 默认标准流排版 |
| `relative` | 否 | 元素自身原来的位置 | 微调元素、给绝对定位当参考 |
| `absolute` | 是 | 最近定位祖先的 padding box，无则初始包含块 | 角标、遮罩、弹层、精确放置 |
| `fixed` | 是 | 视口，特殊情况为 transform 祖先 | 固定导航、悬浮按钮、侧边广告 |
| `sticky` | 否（滚动中呈现吸附） | 滚动容器与阈值 | 吸顶导航、吸底操作栏、表头固定 |

再补充几个横向维度的区别。

在偏移属性上，static 的 top、right、bottom、left 全部无效；relative 的偏移是在原位置基础上移动且不改变兄弟元素位置；absolute 和 fixed 的偏移直接决定元素相对于包含块的位置；sticky 的偏移属性充当吸附阈值。

在宽度行为上，relative 保持原有宽度规则（块级占满、行内不可设宽）；absolute 与 fixed 会块级化并收缩适应，可以用左右同时设置来拉伸宽度；sticky 保持原来的块级或行内块行为。

在随页面滚动方面，static 和 relative 正常随文档滚动；absolute 也随文档滚动，只是它的初始位置相对文档原点确定；fixed 相对视口不动；sticky 在阈值前随文档、到达阈值后吸附、超过父容器后跟随父容器离开。

在层叠级别方面，relative、absolute、fixed、sticky 都是定位元素，`z-index` 对它们生效；static 元素设置 `z-index` 不生效，除非它是 flex 或 grid 的子项。

## 十四、层叠顺序与 z-index

定位元素经常需要处理遮挡关系，`z-index` 就是控制层叠顺序的属性。

基本规则是：`z-index` 只对定位元素生效，也就是 `position` 不为 `static` 的元素，以及 flex、grid 容器的直接子项。给普通静态定位元素写 `z-index: 999` 没有任何效果。

第二个规则是 `z-index` 只在同一个层叠上下文里比较。根元素会创建根层叠上下文，除此之外，设置 `position` 为非 static 且 `z-index` 不为 auto 的元素会创建新的层叠上下文；`opacity` 小于 1、`transform` 不为 none、`filter`、`will-change` 等属性也会创建层叠上下文。子元素即使设置了很大的 `z-index`，也无法越过父级层叠上下文里排在它上面的元素。

```css
.header {
  position: relative;
  z-index: 20;
}

.dropdown {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 10;
}

.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
}
```

这套层级关系是页面浮层的常规编号方式：普通内容默认层级，下拉菜单高于导航，固定导航高于普通内容，遮罩高于导航，弹窗高于遮罩，轻提示再高于弹窗。给每一层定好档位，避免大家随手写 999、9999。

```css
.float-card {
  position: absolute;
  z-index: -1;
}
```

负的 `z-index` 会让定位元素排到普通内容后面。如果它的父元素没有创建层叠上下文，它甚至可能排到父元素背景后面导致不可见。使用负值时一定要确认父级是否形成了层叠上下文，否则容易写出「弹层突然消失」的诡异 bug。

## 十五、面试题解析与答题模板

第一道题：请介绍 position 属性。答题时先说作用：position 用于控制元素在页面中的定位方式，配合 top、right、bottom、left 偏移属性决定元素位置。然后列出五种取值：static 静态定位、relative 相对定位、absolute 绝对定位、fixed 固定定位、sticky 粘性定位。最后点明它属于定位体系，和负责页面整体框架的布局体系（浮动、flex、grid）不是一回事。

第二道题：position 有哪些值，各自用法是什么。按五种方案逐个说要点即可：static 是默认标准流，偏移属性不生效；relative 相对自身原位置偏移且不脱标，主要用于微调和子绝父相；absolute 脱离标准流，相对最近定位祖先的 padding box 定位，没有定位祖先时相对初始包含块，会块级化并收缩宽度；fixed 是特殊绝对定位，相对视口固定，页面滚动时位置不变；sticky 是 CSS3 新增，滚动到设定的阈值时吸附，必须在 top、right、bottom、left 中设置阈值，且父元素要有足够滚动空间。

第三道题：相对定位、绝对定位、固定定位有什么区别。可以从四个维度回答：第一是脱标，relative 不脱标，absolute 和 fixed 脱标；第二是参考点，relative 相对自身原位置，absolute 相对最近定位祖先的 padding box 或初始包含块，fixed 相对视口；第三是滚动表现，relative 和 absolute 随页面滚动，fixed 固定在视口不动；第四是用途，relative 用于微调与提供参考点，absolute 用于层内精确定位，fixed 用于悬浮于视口的元素。最后补一句 sticky 介于相对与固定之间，按阈值吸附，体现知识完整度。

第四道题：绝对定位的参考点是什么。先给主线：找离自己最近的定位祖先，以它的 padding box 为参考；找不到就以初始包含块为参考。再补两个加分细节：第一，初始包含块尺寸等于视口大小且原点在文档左上角，用 bottom 时参照的是初始包含块下沿，不是整个文档底部；第二，祖先有 transform 等属性时即使没有 position 也会创建包含块。能主动说出这两点，答案会明显高一个档次。

## 常见坑

- 把定位和布局混为一谈，认为定位是用来搭页面整体框架的属性。
- 给 `position: relative` 元素写 `left: 50px`，以为会往左移，实际视觉是往右移。
- 以为相对定位偏移后原位置不占空间，忘了它仍然保留标准流占位。
- 给绝对定位元素设置 `width: 100%` 却没设置左右偏移或父级宽度，忽略绝对定位的百分比宽度参照包含块而不是父元素内容区。
- 认为绝对定位始终相对浏览器窗口，页面滚动后仍把它当成视口定位来算。
- 把绝对定位的 `bottom` 理解成相对整张页面底部，而不是初始包含块或定位祖先的下沿。
- 子元素绝对定位但父元素忘了加 `position: relative`，结果子元素跑到页面左上角或视口角落。
- 父元素有 padding 时以为绝对定位子元素 `top: 0; left: 0` 会落在内容区起点，实际落在 padding box 起点。
- 祖先元素使用了 `transform` 做动画，里面的 `fixed` 元素突然不再固定于视口。
- sticky 忘了写 top、bottom、left、right 中的阈值，元素完全不吸附。
- 祖先容器设置了 `overflow: hidden` 或高度不够，导致 sticky 吸顶失效。
- 给 `position: static` 的普通元素设置 `z-index: 999`，没有任何效果。
- 在 flex 布局中给 sticky 子项保持默认 `align-items: stretch`，子项被拉满父高度没有滑动空间，吸附不生效。

## 面试官会问什么

**问：position 属性有哪些取值？**

答：五种：static（静态定位，默认标准流）、relative（相对定位，相对自身原位置偏移且不脱标）、absolute（绝对定位，脱离标准流，相对最近定位祖先定位）、fixed（固定定位，相对视口固定不随滚动变化）、sticky（粘性定位，CSS3 新增，滚动到阈值位置时吸附）。

**问：相对定位和绝对定位有什么区别？**

答：相对定位不脱离标准流，偏移是相对自身原位置，偏移后原位置仍然占位，设置 left 视觉上向右、top 视觉上向下，常用来微调元素或给绝对定位做参考；绝对定位脱离标准流，不占原位置空间，相对最近定位祖先的 padding box 定位，无定位祖先时相对初始包含块，元素会块级化并能设置宽高，后续元素会补位。

**问：绝对定位和固定定位有什么区别？**

答：两者都脱离标准流，区别在包含块与滚动表现。绝对定位的包含块是最近定位祖先，没有则初始包含块，它随文档滚动，文档坐标固定但视口位置会变；固定定位的包含块通常是视口，滚动页面时位置不变。要注意祖先元素有 transform、filter 等属性时，固定定位的包含块也会变成该祖先，出现不固定的现象。

**问：绝对定位的参考点规则是什么？没有定位祖先时相对谁？**

答：先向上查找最近的已定位祖先元素，以它的 padding box 左上角为参考点，百分比偏移也相对 padding box 尺寸。如果找不到任何定位祖先，就相对初始包含块定位，初始包含块的原点在页面文档左上角，尺寸等于视口大小。所以没有定位祖先时用 top 和 left 是以文档原点起算，用 bottom 参照的是首屏高度对应的下沿，而不是页面最底部。

**问：页面滚动 200px 后，绝对定位 bottom: 200px 的盒子怎么算位置？**

答：假设视口高 600px、盒子高 100px、无定位祖先。初始包含块原点在文档顶部、高 600px，bottom: 200px 让盒子下边缘落在文档 y 等于 400px 处，上边缘在 y 等于 300px 处。页面滚动 200px 后，盒子随文档滚动，在视口中的上边缘位置是 300 - 200 = 100px。绝对不能按整页底部算，也不能按滚动后的当前视口底部算。

**问：sticky 粘性定位的生效条件是什么？**

答：`position: sticky` 必须配合 top、right、bottom、left 中至少一个非 auto 的阈值；父元素高度必须大于 sticky 元素高度，才有滑动吸附空间；滚动需要发生在祖先滚动容器里，祖先如果设置了 overflow hidden 且自身不滚动会限制 sticky 吸附；sticky 元素的活动范围受父容器约束。常见失效原因就是没写阈值、父元素高度不够、祖先 overflow hidden 或 flex 子项被 stretch 拉满。

## 总结

定位这条线抓住三块就能融会贯通。第一块是五种方案的定位：static 标准流、relative 相对自身原位置且不脱标、absolute 脱标相对最近定位祖先、fixed 相对视口固定、sticky 到达阈值吸附。第二块是参考点：绝对定位找最近的定位祖先，取 padding box；没有就以初始包含块为参考，原点在文档左上角、高度为首屏高度，这也是 bottom 校招题的解题关键；祖先的 transform 等属性也会创建包含块。第三块是子绝父相与层叠：父相不脱标提供参考，子绝精确摆放；z-index 只对定位元素和弹性网格子项生效，比较范围看层叠上下文。

面试时按五值、三区别、参考点、sticky 条件的顺序准备，再牢记 padding box 与首屏参考两个易错点，定位类问题基本不会再丢分。

---

⬅️ 上一篇：[浮动](/2026/12/05/duiyi/1670-interview-m02-004/) ｜ 下一篇：[BFC](/2026/12/05/duiyi/1672-interview-m02-006/) ➡️ ｜ 返回模块 ｜ 所属合集
