---
disableNunjucks: true
title: "CSS3 媒体查询：媒体类型、四种引入方式与响应式区间写法"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS3 媒体查询：媒体类型、四种引入方式与响应式区间写法

> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 18 分钟

同一个页面要在电脑、平板、手机上同时好看，只写一套固定宽度显然做不到。媒体查询就是浏览器提供的「先问终端长什么样，再决定用哪套样式」的机制：它把「终端判断」和「CSS 规则」结合在一起，让样式表能按屏幕类型和尺寸自动切换。这篇从媒体类型、四种引入写法、语法公式一直讲到区间判断和图片画廊 Demo，把面试里最常问的「小于多少像素写在哪」一次讲透。

## 你将学到

- 媒体查询解决的真正问题：多终端下写多套样式，并按条件切换。
- 媒体类型的取值与常用项：all、screen、print，以及 CSS3 扩充的类型。
- 引入媒体查询的四种方式：link 的 media 属性、style 的 media 属性、@import、@media 块。
- @media 的语法公式：媒体类型加 media feature，以及多个特性用 and 连接。
- max-width 与 min-width 的精确语义：一个是小于等于，一个是大于等于。
- 区间写法：同时写 min-width 和 max-width 时边界值怎么取。
- 真题套路：320px 到 640px 之间让 div 宽度变成 30% 的完整答案。

## 一、媒体查询是什么：先查询终端，再套用样式

媒体查询的英文是 Media Query，拆开看就是「媒体」加「查询」。媒体指的是用户用来浏览页面的终端设备，查询指的是在样式生效之前先判断当前终端符不符合某个条件。

为什么要多这一步？因为今天的浏览终端实在太多了：台式机、笔记本、平板、手机、电视，还有各种尺寸的折叠屏。它们的屏幕宽度从三百多像素到三千多像素都有，同一套写死宽度的样式不可能在所有屏幕上都不出问题。比如给三张卡片写死 `width: 300px`，在电脑上正好排一排，在 375px 宽的手机上就会横向滚动，图片被挤到屏幕外面去。

换一种思路就很自然：既然一套样式不够用，那就为不同终端各写一套样式。剩下的问题只有两个。第一个问题是「怎么判断当前是哪种终端」，第二个问题是「判断完之后怎么让对应那套样式生效」。媒体查询把这两个问题一次解决，写法的基本形态就是在样式规则外面套一层条件：

```css
/* 默认样式：所有终端都会先用这一套 */
.gallery-item {
  width: 100%;
}

/* 带条件的样式：只有条件成立的终端才应用这一套 */
@media screen and (min-width: 600px) and (max-width: 1000px) {
  .gallery-item {
    width: 50%;
  }
}

@media screen and (min-width: 1000px) {
  .gallery-item {
    width: 33.33%;
  }
}
```

上面这段代码可以这样读：窄屏手机走默认的 `width: 100%`，每行一张图；600px 到 1000px 的平板走第二个媒体查询，每行两张图；大于 1000px 的桌面走第三个，每行三张图。三条规则互不干扰，全靠条件里写的宽度范围来分流。

要注意一个顺序问题。默认样式在最后两个条件都不成立时才会是最终结果，而带条件的规则只有在条件成立时才参与样式计算。如果多个媒体查询同时命中，比如一个写 `min-width: 600px`、另一个写 `min-width: 900px`，那么后写的规则会在层叠里覆盖先写的规则。这一点和普通 CSS 的覆盖规则完全一致，媒体查询本身并不改变层叠的计算方式。

## 二、媒体类型：all、screen 与 print

媒体查询的第一部分叫媒体类型，用来说明「这条样式是给哪一类设备准备的」。CSS2.1 时代就已经有了媒体类型的雏形，常用值只有几个：

| 媒体类型 | 含义 | 使用频率 |
|---|---|---|
| all | 所有媒体设备，默认值 | 最高 |
| screen | 电脑屏幕、手机、平板等有屏设备 | 最高 |
| print | 打印机、打印预览 | 中 |
| braille | 盲文点字触觉设备 | 极少 |
| projection | 投影设备 | 极少 |
| speech | 语音合成器、屏幕阅读器 | 极少 |
| tv | 电视类设备 | 极少 |

CSS3 又扩充了一批类型，比如 handheld（手持设备）、tty（电传打字机）、embossed（盲文打印机），但真正在业务代码里会写的，基本只有 screen 和 print。screen 用得最多，因为绝大部分页面是给屏幕设备看的；print 用在打印样式上，比如把导航栏、悬浮按钮、广告位在打印时隐藏掉，把黑色背景换成白色：

```css
/* 浏览器里正常显示 */
.aside-ad {
  display: block;
}

/* 只有在打印预览或打印时生效 */
@media print {
  .aside-ad {
    display: none;
  }

  body {
    background: #ffffff;
    color: #000000;
  }
}
```

这里省略了媒体类型只写了 `@media print`，它等价于「媒体类型是 print 时生效」。如果只关心屏幕设备、不需要限定类型，常规写法就是 `@media screen and (...)`，screen 也可以省略不写，浏览器会默认按 all 处理。

面试里问「媒体类型有哪些」，答出 all、screen、print 三个常用值，再补一句「CSS3 扩充了盲文、投影、语音合成器、电视等类型，但日常开发主要用 screen 和 print」就够了，不需要把整张表背下来。

## 三、四种引入方式：link、style、@import 与 @media 块

媒体查询可以写在 CSS 里，也可以写在 HTML 里，一共有四种引入方式，面试常考它们之间的区别。

第一种是给 `<link>` 标签加 media 属性。这是 HTML 里最原始的写法：

```html
<link rel="stylesheet" href="base.css" media="screen and (min-width: 1000px)">
<link rel="stylesheet" href="tablet.css" media="screen and (min-width: 600px) and (max-width: 1000px)">
<link rel="stylesheet" href="mobile.css" media="screen and (max-width: 600px)">
```

它的含义是：这份样式表只在 media 属性描述的条件成立时才参与页面渲染。这种写法的优点是结构清晰，不同终端对应独立的 CSS 文件，按需加载；缺点也很明显，文件一多，请求数就上去了，而且如果条件写错，很容易排查半天。

第二种是给 `<style>` 标签加 media 属性。用法和 link 完全一样，只不过样式直接写在 HTML 文档里：

```html
<html>
<head>
  <meta charset="utf-8">
  <title>media 属性写法</title>
  <style media="screen and (max-width: 600px)">
    .banner {
      height: 120px;
      font-size: 14px;
    }
  </style>
</head>
<body>
  <div class="banner">移动端横幅</div>
</body>
</html>
```

这种写法现在很少见，因为给 style 标签加 media 和直接在样式内部写 @media 效果相同，后者更便于维护。

第三种是在 CSS 文件顶部用 `@import` 引入另一份样式表，并在后面带上媒体查询条件：

```css
@import url("tablet.css") screen and (min-width: 600px) and (max-width: 1000px);
@import url("desktop.css") screen and (min-width: 1000px);
```

这是 CSS2.1 时代就有的写法，媒体查询被扩展到了 @import 上。但实际项目中不推荐使用，原因有两个：其一，浏览器解析到 @import 时才知道还要再下载一份 CSS，这个下载是被串行化的，会拖慢首屏渲染；其二，性能优化规范普遍要求避免使用 @import。所以它只需要「了解，知道有这种写法」即可，面试时提一句「@import 配合媒体查询可以实现按条件加载样式表，但会影响并行下载，通常不推荐」是个不错的加分点。

第四种是 `@media` 块，也就是在 CSS 文件里直接写条件样式块，这是 CSS3 新增的语法，也是现在最主流、最推荐的写法：

```css
/* 默认给手机写样式 */
.container {
  width: 100%;
  padding: 10px;
  box-sizing: border-box;
}

/* 平板 */
@media screen and (min-width: 600px) {
  .container {
    width: 90%;
    margin: 0 auto;
    padding: 16px;
  }
}

/* 桌面 */
@media screen and (min-width: 1000px) {
  .container {
    width: 960px;
    margin: 0 auto;
    padding: 20px 0;
  }
}
```

四种方式对比下来：link 的 media 属性适合大站点按端拆文件，style 的 media 属性和 @import 基本退出主流，@media 块最灵活、便于和基础样式写在一起。面试答题时把四种方式都点出来，再说明 @media 块最常用、@import 不推荐即可。

## 四、语法公式：@media 媒体类型 and (媒体特性)

把 @media 块拆开看，它的语法公式是：

```text
@media 媒体类型 and (媒体特性) { 样式规则 }
```

具体到写法上有几个细节必须弄清楚。

第一，媒体类型写在最前面，可以是 screen、print，也可以省略。省略时等价于 all，也就是不限设备类型。

第二，媒体特性必须放在圆括号里。括号里是一个键值对，键是特性名，比如 width、height、orientation、resolution，值是阈值，比如 600px。初学者最常见的低级错误是漏掉括号，写成 `@media screen and max-width: 600px`，这样浏览器直接不认整块规则。

第三，媒体类型和媒体特性之间用 and 连接。and 在这里是逻辑与，表示两个条件必须同时成立。不能写成逗号，也不能省略。如果只想起作用在某个媒体类型上，比如只在屏幕上生效，那就是 `@media screen and (max-width: 600px)`。

第四，多个媒体特性之间也用 and 连接，每个特性各自带一对括号。比如同时限制最小宽度和最大宽度：

```css
@media screen and (min-width: 480px) and (max-width: 900px) {
  .card {
    width: 45%;
  }
}
```

第五，值必须带单位。`min-width: 480` 是无效的，必须写 `min-width: 480px`。只有 0 可以省略单位。

如果想把公式记牢，可以对照一个具体例子来背：

```css
@media screen and (max-width: 600px) {
  body {
    font-size: 14px;
  }
}
```

翻译成中文就是：当前是屏幕设备（screen），并且（and）视口宽度小于等于 600 像素（max-width: 600px）时，body 的字号取 14px。读得懂这句话，就写得出这句公式。

## 五、媒体特性：max-width 与 min-width 的精确语义

媒体特性是媒体查询里真正决定「什么时候生效」的部分。面试里考得最狠的就是 max-width 和 min-width 的方向，很多人会记反。

先给结论：

- `max-width: 480px` 表示视口宽度小于等于 480px 时才生效。
- `min-width: 480px` 表示视口宽度大于等于 480px 时才生效。

为什么容易记反？因为 max 听起来像「最大限制」，很多人会理解成「小于 480px 时限制一下」，但把小于等于和小于搞混。正确的记法是：max-width 是给宽度设一个上限，宽度只能在这个上限以下；min-width 是给宽度设一个下限，宽度必须在这个下限以上。两种情况都包含边界值。

写几个例子验证：

```css
/* 窗口宽度 <= 600px 时，导航变成竖排 */
@media screen and (max-width: 600px) {
  .nav {
    flex-direction: column;
  }
}

/* 窗口宽度 >= 1000px 时，侧边栏显示出来 */
@media screen and (min-width: 1000px) {
  .sidebar {
    display: block;
  }
}

/* 600px < 宽度 < 1000px 区间，用两条媒体查询也能表达 */
@media screen and (max-width: 999.98px) and (min-width: 600.01px) {
  .sidebar {
    display: none;
  }
}
```

第三个例子只是演示思路，实际项目里更常见的写法是配合默认值：先给默认样式，再用 `min-width` 一步步往上加。这样写结构清晰，不会出现区间边界取整带来的缝隙。

除了 width，媒体特性里还有这些日常会遇到的：

| 特性 | 含义 | 示例 |
|---|---|---|
| width / height | 视口宽度与高度 | (width: 375px) |
| max-width / min-width | 视口最大、最小宽度 | (min-width: 768px) |
| device-width | 设备屏幕物理宽度的 CSS 像素值 | (device-width: 375px) |
| device-height | 设备屏幕物理高度 | (device-height: 667px) |
| orientation | 视口是横屏还是竖屏 | (orientation: landscape) |
| resolution | 设备像素比 | (min-resolution: 2dppx) |

其中 orientation 取值是 portrait（竖屏）和 landscape（横屏），判断依据是 height 与 width 的大小关系，而不是设备本身能不能旋转；resolution 用的是 dppx、dpi 等单位，用来区分普通屏和高清屏。完整的特性列表可以查 MDN 的媒体查询文档，面试不需要背全，记住 width 系列就够应付绝大多数题。

## 六、区间写法：什么时候用 and 连两条特性

面试真题里最常见的场景是「某个宽度区间内改样式」，这需要同时给出下界和上界。答案是把 min-width 和 max-width 用 and 连起来：

```css
@media screen and (min-width: 320px) and (max-width: 640px) {
  .box {
    width: 30%;
  }
}
```

这两条特性是各自独立判断的：min-width 管下界，max-width 管上界，中间用 and 串起来，语义就是「视口宽度大于等于 320px 并且小于等于 640px」。

这里有两个边界需要面试时主动说清楚：

其一，min-width 和 max-width 都是闭区间，等于边界值时条件也成立。所以 320px 和 640px 都会被这条查询命中。

其二，如果同时存在相邻的两个媒体查询，边界值会出现重叠。比如：

```css
@media screen and (max-width: 640px) {
  .box { width: 30%; }
}

@media screen and (min-width: 640px) {
  .box { width: 50%; }
}
```

当视口正好是 640px 时，两条规则同时命中，后写的 `width: 50%` 胜出。如果希望区间严格不重叠，就要把其中一边写成 `641px` 或者用小数 `640.01px`。工程里更推荐前一小节说的单向上限写法，比如移动优先用 `min-width: 640px` 覆盖，桌面优先用 `max-width: 639px` 覆盖，从根源上避开重叠。

## 七、真题解答：320px 到 640px 之间 div 宽度 30%

把上面的语法拼起来，这道题的完整答案是：

```css
@media screen and (min-width: 320px) and (max-width: 640px) {
  div {
    width: 30%;
  }
}
```

答题步骤可以拆成四步讲：第一步确认媒体类型是 screen；第二步写宽度下界 `min-width: 320px`；第三步写宽度上界 `max-width: 640px`；第四步在括号里写要生效的规则 `div { width: 30%; }`。四步对应四个要素，面试官问「为什么这么写」，逐条解释即可。

把这段 CSS 嵌进一个能直接打开的页面看看实际效果：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>320 到 640 区间宽度变 30%</title>
  <style>
    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      padding: 20px;
      font-family: "Microsoft YaHei", sans-serif;
    }

    .demo {
      margin-bottom: 16px;
    }

    .target {
      height: 60px;
      background: #409eff;
      color: #ffffff;
      line-height: 60px;
      text-align: center;
    }

    .tip {
      color: #606266;
      font-size: 14px;
    }

    @media screen and (min-width: 320px) and (max-width: 640px) {
      .target {
        width: 30%;
      }
    }
  </style>
</head>
<body>
  <div class="demo">
    <div class="target">蓝色盒子</div>
  </div>
  <p class="tip">拖动浏览器窗口，宽度在 320px 到 640px 之间时，蓝色盒子宽度变成 30%。</p>
</body>
</html>
```

这段页面可以直接放到浏览器里打开，然后用开发者工具的设备模拟模式切换宽度验证。窗口宽度 500px 时蓝色盒子只有父容器的三成宽；拉到 700px 时媒体查询失效，盒子恢复默认的整行宽度；缩到 300px 时同样失效，因为低于了下界 320px。

这个验证动作本身就是排错方法：怀疑媒体查询没生效时，先把条件改成两个极端值，看看到底是条件写错还是样式被覆盖。

## 八、完整 Demo：图片画廊的三档响应式

实战里媒体查询最典型的应用是响应式图片画廊。需求是这样的：三张图排一行，在宽屏桌面上每张占容器宽度的 33.33%，一排显示三张；在平板宽度下每张占 50%，一排两张；在手机宽度下每张占 100%，一排一张。

先写 HTML 结构：

```html
<div class="gallery">
  <div class="gallery-item">
    <img src="photo-1.jpg" alt="风景一">
  </div>
  <div class="gallery-item">
    <img src="photo-2.jpg" alt="风景二">
  </div>
  <div class="gallery-item">
    <img src="photo-3.jpg" alt="风景三">
  </div>
</div>
```

再用媒体查询控制宽度：

```css
.gallery {
  width: 100%;
  margin: 0 auto;
  overflow: hidden;
}

.gallery-item {
  float: left;
  width: 100%;
  padding: 8px;
  box-sizing: border-box;
}

.gallery-item img {
  display: block;
  width: 100%;
  height: auto;
}

/* 600px 到 1000px 区间：每行两张 */
@media screen and (min-width: 600px) and (max-width: 1000px) {
  .gallery-item {
    width: 50%;
  }
}

/* 大于 1000px：每行三张 */
@media screen and (min-width: 1000px) {
  .gallery-item {
    width: 33.33%;
  }
}
```

解释一下为什么默认样式写在 `.gallery-item` 本身上，而不是写进一个 `max-width: 599px` 的媒体查询里。这正是移动优先的思路：默认样式给最小屏幕，宽度 100%，然后随着宽度增加用 `min-width` 逐级覆盖成 50% 和 33.33%。这样做的好处是，不需要为「手机」单独写一个媒体查询，减少了重复条件，也避免了区间边界的重叠。

如果反过来按桌面优先写，会是另一套形态：默认宽度写 33.33%，然后平板用 `max-width: 1000px` 改成 50%，手机用 `max-width: 600px` 改成 100%。两种写法效果相同，区别在于后写规则的覆盖顺序和移动设备的下载量。项目里选定一种口径保持全站一致就好。

三档断点的数值不是天上掉下来的，而是根据内容来定的：这张卡片一排摆三张会不会太挤、文字会不会折行。常见断点参考值有 320px、480px、600px、768px、1000px、1200px，它们只是参考，不是标准。面试时如果被问「断点怎么定」，回答「根据布局内容决定，常用 600px、768px、1000px 等档位，并用移动优先的 min-width 覆盖」是合适的。

## 九、device-width 与 width：设备宽度不等于视口宽度

媒体特性里还有一组 `device-width` 和 `device-height`，它们描述的是设备屏幕本身的物理尺寸，单位是 CSS 像素，和视口宽度的区别在于是否受缩放、浏览器窗口大小影响。

简单说，`width` 指的是当前视口（也就是页面可视区域）的宽度，拖动浏览器窗口它会跟着变；`device-width` 指的是设备屏幕的分辨率宽度，跟窗口怎么拖没关系（在移动端它等于屏幕宽除以设备像素比）。桌面浏览器上 device-width 等于整个屏幕的宽度，而不是窗口宽度。

```css
/* 视口宽度小于等于 480px，窗口拖窄也会触发 */
@media screen and (max-width: 480px) {
  .menu {
    display: none;
  }
}

/* 设备宽度小于等于 480px，只看设备本身的屏幕尺寸 */
@media screen and (max-device-width: 480px) {
  .menu {
    display: none;
  }
}
```

在移动端开发里，如果页面没有写 viewport meta，浏览器会按 980px 的虚拟视口渲染页面，这时 `width` 是 980px 而 `device-width` 才是手机真实的屏幕宽度，两个特性会给出不同结果。加了 `<meta name="viewport" content="width=device-width, initial-scale=1">` 之后，视口宽度等于设备宽度，两者才基本一致。

现在业界基本不再用 device-width 做响应式断点，因为它不跟着窗口变化，对可缩放窗口的桌面浏览器没有意义。面试问到就答「device-width 是设备屏幕宽度，width 是当前视口宽度，响应式布局统一用 width 系列」。

## 十、not 关键字与省略媒体类型时的默认值

媒体查询除了 and 之外还支持 not，用来对整条查询取反：

```css
/* 除打印之外的所有媒体：页面背景保持深色 */
@media not print {
  body {
    background: #1e1e1e;
  }
}

/* 屏幕且宽度不小于 600px 时取消某个样式 */
@media not screen and (max-width: 600px) {
  .mobile-only {
    display: none;
  }
}
```

这里要特别注意 not 的作用范围。`not` 只能出现在媒体查询的最前面，而且它取反的是整个查询，不是紧跟着的某个特性。`@media not screen and (max-width: 600px)` 的意思是「不满足『screen 且宽度小于等于 600px』」，而不是「不是 screen 并且宽度小于等于 600px」。如果要表达后者的意思，就得拆成两条或者用其他组合。

还有一个容易忽略的默认值：省略媒体类型时，浏览器按 all 处理。

```css
/* 这三条写法等价，都作用于所有媒体类型 */
@media (max-width: 600px) { .a { color: red; } }
@media all and (max-width: 600px) { .a { color: red; } }
@media screen and (max-width: 600px) { .a { color: red; } }

/* 但这条只作用于打印设备 */
@media print { .a { color: #000; } }
```

第三行和第一行在绝大多数场景下等价，因为页面通常只在屏幕上看；严格来说 print 媒体类型下 `screen and (...)` 不成立，而 `(max-width: 600px)` 成立。所以写「只在屏幕上生效」的条件时带上 screen，写「所有设备都按宽度适配」时可以省略。

## 十一、把媒体查询和视口 meta 配合起来

移动端做响应式，光有媒体查询不够，页面头部还得有 viewport meta：

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0">
```

这行 meta 做了一件事：告诉移动浏览器「布局视口的宽度等于设备宽度，初始缩放为 1」。不加这行时，手机会按 980px 左右的宽度来排版页面，媒体查询里的 `max-width: 600px` 永远不会成立，页面看起来就像桌面站点缩小的样子。

加上之后，375px 宽的手机上视口宽度就是 375px，媒体查询才能按照真实设备宽度工作。三个参数的意思分别是：

- `width=device-width`：布局视口宽度取设备宽度。
- `initial-scale=1.0`：页面初始缩放比例为 1。
- `maximum-scale` 与 `user-scalable`：控制用户能否缩放，无障碍规范通常不建议禁用缩放。

完整的移动优先页面骨架可以写成这样：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>移动优先页面骨架</title>
  <style>
    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      font-size: 14px;
    }

    .header {
      height: 48px;
      background: #222222;
      color: #ffffff;
      line-height: 48px;
      padding: 0 12px;
    }

    .main {
      padding: 12px;
    }

    .card {
      width: 100%;
      margin-bottom: 12px;
      padding: 12px;
      background: #f5f7fa;
      border-radius: 4px;
    }

    @media screen and (min-width: 600px) {
      .main {
        padding: 20px;
      }

      .card {
        width: 50%;
        display: inline-block;
        vertical-align: top;
      }
    }

    @media screen and (min-width: 1000px) {
      body {
        font-size: 16px;
      }

      .main {
        width: 960px;
        margin: 0 auto;
      }

      .card {
        width: 33.33%;
      }
    }
  </style>
</head>
<body>
  <div class="header">站点标题</div>
  <div class="main">
    <div class="card">卡片一</div>
    <div class="card">卡片二</div>
    <div class="card">卡片三</div>
  </div>
</body>
</html>
```

这套骨架把前面讲的所有点都串起来了：默认样式面向小屏，两档 `min-width` 依次放大布局，媒体查询块都带语言标注，边界值是一个点而不是区间。面试里能写出这样一份结构完整的例子，比背定义有说服力得多。

## 十二、用 JavaScript 读取媒体查询命中结果

媒体查询虽然是 CSS 语法，但 JS 里也有一套对应的 API，调试时非常好用。`window.matchMedia()` 接收一条媒体查询字符串，返回一个 MediaQueryList 对象，它的 `matches` 属性表示当前是否命中：

```js
const query = window.matchMedia('(max-width: 640px)');

console.log(query.matches);

query.addEventListener('change', (event) => {
  console.log('媒体查询命中状态变化：', event.matches);
});
```

这段脚本会打印当前视口是否小于等于 640px，并在窗口跨过 640px 边界时触发一次回调。前面 `@media` 里写的条件，去掉 `@media` 和花括号，原样放进 matchMedia 的字符串参数里即可。

用它来做一件事：验证自己写的媒体查询条件是不是写反了。把 `max-width` 改成 `min-width` 分别打印，看看哪个方向符合预期，比在 CSS 里反复改样式快得多。另一个用途是配合 JS 做条件逻辑，比如宽度小于 640px 时不初始化某个图表插件：

```js
const isNarrow = window.matchMedia('(max-width: 640px)').matches;

if (isNarrow) {
  console.log('窄屏模式，不渲染复杂图表');
} else {
  console.log('宽屏模式，初始化图表');
}
```

注意这只是读取同一套条件的命中结果，不改变 CSS 层叠，真正控制样式还是靠 CSS 本身。

## 十三、媒体查询的三个变体：横竖屏、高清屏与打印

除了按宽度切换布局，媒体查询还能根据屏幕方向、像素密度和输出设备做判断，这三种条件在实际项目里出现得不少。

先看横竖屏。orientation 特性的取值只有两个：portrait 表示竖屏（高度大于宽度），landscape 表示横屏（宽度大于高度）。它判断的是视口的长宽关系，不是手机有没有旋转：

```css
/* 竖屏手机：导航放底部，内容上下排列 */
@media screen and (orientation: portrait) {
  .layout {
    display: block;
  }

  .nav {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    height: 48px;
  }
}

/* 横屏：导航放左侧，内容左右排列 */
@media screen and (orientation: landscape) {
  .layout {
    display: flex;
  }

  .nav {
    width: 160px;
  }
}
```

第二类是高分辨率屏幕适配，也就是常说的 Retina 屏。用 `min-resolution` 配合 dppx 单位或者 `-webkit-min-device-pixel-ratio` 可以判断设备像素比，常用于给二倍屏换二倍图：

```css
.hero {
  background-image: url("hero.png");
  background-size: cover;
}

@media screen and (min-resolution: 2dppx),
       screen and (-webkit-min-device-pixel-ratio: 2) {
  .hero {
    background-image: url("hero@2x.png");
  }
}
```

这里媒体查询之间用的是逗号，逗号表示逻辑或，只要其中一个条件成立整块就生效，和 and 的逻辑与正好相反。这也是媒体查询语法里一个常被忽略的细节：多个查询用逗号分隔表示任意命中，单个查询内部用 and 表示同时满足。

第三类是打印样式，前面第二节简单提过，这里把常用做法集中写出来：

```css
@media print {
  /* 隐藏交互元素 */
  .nav,
  .footer,
  .back-to-top,
  .aside-ad {
    display: none;
  }

  /* 去掉阴影和圆角，省墨 */
  .card {
    box-shadow: none;
    border-radius: 0;
    border: 1px solid #999999;
  }

  /* 每页分页处断开 */
  h2,
  h3 {
    page-break-after: avoid;
  }

  a::after {
    content: " (" attr(href) ")";
    font-size: 12px;
    color: #666666;
  }
}
```

打印样式里 `a::after` 把链接地址跟在文字后面的写法很实用，纸张上点不了链接，读者只能看到文字本身，把 href 打印出来才算完整信息。

把三个变体合起来看，媒体查询的条件不只是宽度，它是一套完整的终端描述语言：类型（screen、print）、尺寸（width、height）、方向（orientation）、清晰度（resolution）、色彩偏好（prefers-color-scheme）。面试问到「除了宽度还能按什么判断」，能举出横竖屏和高清屏两个例子就很充分了。

最后补一个媒体查询的书写顺序习惯。把条件从窄到宽排列，基础样式写在最前面，后面每一档只写 `min-width`，可以让读代码的人顺着文件从上往下就看清布局是怎么逐级展开的。反过来把大屏条件写前面、再逐个用 `max-width` 收窄，改动时容易漏掉中间某一档，尤其当项目里有多个样式文件时，覆盖关系会变得难以追踪。定好顺序之后，新增加的断点只需要追加在文件末尾，不需要回头调整前面的条件。

## 常见坑

- 把 max-width 和 min-width 方向记反。`max-width: 600px` 是小于等于 600px 生效，`min-width: 600px` 是大于等于 600px 生效。
- 媒体特性忘了写圆括号。写成 `@media screen and max-width: 600px` 整块不生效。
- 数值忘了带单位。`min-width: 480` 是无效声明，必须写 `480px`。
- 相邻两个区间都把边界值包含进去，导致 600px 时两条规则同时命中，后面的覆盖前面的。
- 移动端页面没写 viewport meta，导致媒体查询里的宽度条件按 980px 布局视口计算，窄屏规则怎么都不触发。
- 用 device-width 写响应式断点，窗口缩放时条件不变化，桌面端完全失效。
- 在 `@import` 里塞媒体查询并当成常规做法，影响并行下载，拖慢首屏。
- 以为 `not` 只否定紧邻的那个特性，实际否定的是整条媒体查询。
- 媒体查询当然也要遵守层叠顺序：条件成立不代表优先级高，后写的同权重规则照样覆盖前面的。

## 面试官会问什么

**问：媒体查询是什么，为什么会出现？**

答：媒体查询用来先判断用户使用的浏览终端，再决定应用哪套样式。因为终端类型和屏幕尺寸差异太大，一套固定样式没法在所有设备上正常显示，所以需要先查询终端条件，再让对应样式生效。它把媒体类型和媒体特性作为条件写进 CSS，实现多套样式按条件切换。

**问：媒体查询有哪几种引入方式？**

答：四种。第一，link 标签的 media 属性；第二，style 标签的 media 属性；第三，CSS 里用 `@import url(...) screen and (...)` 带条件引入；第四，CSS3 新增的 `@media` 块，也是最常用的方式。@import 因为影响并行下载不推荐使用。

**问：@media 的语法是什么，媒体类型有哪些？**

答：语法公式是 `@media 媒体类型 and (媒体特性) { 样式 }`。媒体类型常用的有 all、screen、print，CSS3 还扩充了盲文、投影、语音合成器、tv 等类型，日常开发主要用 screen 和 print。省略媒体类型时默认按 all 处理。

**问：max-width 和 min-width 分别表示什么，哪个包含等于？**

答：max-width 表示视口宽度小于等于该值时生效，min-width 表示视口宽度大于等于该值时生效，两者都是闭区间，都包含边界值。写区间时用 `and (min-width: 320px) and (max-width: 640px)` 组合。

**问：写一个在 320px 到 640px 之间让 div 宽度为 30% 的媒体查询。**

答：

```css
@media screen and (min-width: 320px) and (max-width: 640px) {
  div {
    width: 30%;
  }
}
```

条件部分是两个闭区间特性用 and 连接，媒体类型 screen 写在最前面。

**问：页面要做移动端响应式，除了媒体查询还需要注意什么？**

答：需要加上 `<meta name="viewport" content="width=device-width, initial-scale=1.0">`，否则移动浏览器会按约 980px 的布局视口渲染，宽度类媒体查询的条件不会按真实屏幕宽度成立。另外推荐用移动优先的 `min-width` 写法，避免区间重叠。

## 总结

媒体查询的本质是给样式加一层终端条件，公式只有一条：`@media 媒体类型 and (媒体特性) { 样式 }`。媒体类型记住 all、screen、print；引入方式有四类，link 的 media 属性、style 的 media 属性、@import 带条件、以及最常用的 @media 块。媒体特性里最容易考的是 max-width 和 min-width 的闭区间方向，两段连起来就能表达宽度区间，真题答案就是 screen 加 min-width 320px 加 max-width 640px 加 `div { width: 30%; }`。

真正要形成手感，把图片画廊 Demo 和移动优先骨架自己敲一遍，再把窗口从 1200px 拖到 320px，盯着样式切换的断点看几遍。看到蓝色盒子在 640px 和 320px 准时切换宽度，这一题就不会再丢分了。

---

⬅️ 上一篇：[CSS3的calc函数](/2026/12/05/duiyi/1676-interview-m02-010/) ｜ 下一篇：[过渡和动画事件](/2026/12/05/duiyi/1678-interview-m02-012/) ➡️ ｜ 返回模块 ｜ 所属合集
