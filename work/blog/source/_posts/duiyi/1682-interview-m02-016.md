---
disableNunjucks: true
title: "CSS 渲染性能优化：选择器、书写规范与重排控制"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS 渲染性能优化：选择器、书写规范与重排控制

> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 20 分钟

「如何优化 CSS 渲染性能」是一道看起来散、答起来碎的题：选择器怎么选、属性怎么缩写、@import 为什么少用、什么算重排，每个点单独拿出来都不难，难的是讲成一条完整的逻辑线。这篇先建立「功能写完不等于收工」的意识，再把源码里那八条零散的优化点归到选择器、书写、加载、渲染四个层面，每条配可对比的代码，最后给一个能直接背的答题模板。

## 你将学到

- 为什么要做 CSS 性能优化：加载耗时与用户流失的对应关系。
- 四条选择器优化规则：ID 优先、避免深嵌套、慎用属性选择器、前缀与标准写法顺序。
- 书写层面的优化：缩写属性、避免 filter 与 expression、选择器合并、精灵图。
- 能用 CSS 就不用 JS 的思路，以及 CSSLint 在协作与性能上的双重价值。
- @import 为什么会阻断并行下载，为什么推荐使用 link 标签。
- 重排与重绘的区别，以及用 transform 替代 margin 的做法。
- 继承属性不重复声明与文件压缩，面试答题模板怎么组织。

## 一、优化的意义：功能做完不等于收工

很多同学做项目的心态是「功能跑通就行」，样式能显示、按钮能点、页面不报错就交差了。但真实项目里，性能直接决定用户留不留得住。谷歌和亚马逊都做过关于加载时间与用户体验关系的研究，结论大致可以整理成一张表：

| 加载时间 | 用户体验 |
|---|---|
| 0.1 到 1 秒 | 非常好，操作丝滑 |
| 1 到 5 秒 | 还能等，但已经开始分心 |
| 5 到 8 秒 | 开始流失，用户会尝试刷新或离开 |
| 8 到 10 秒 | 大概率直接走人，甚至不再回来 |

这张表的含义非常直接：页面每慢一秒，用户就少一批。在移动网络场景下，这个规律会更明显，因为带宽和延迟都比桌面端差。所以优化不是「有空再说」的附加项，而是一开始写代码时就应该带着的意识：能写得更快，就别写慢。

面试里可以先把这个意识点出来，再进入具体的技术条目。先讲为什么，再讲怎么做，比一上来就报菜名更有条理。

## 二、先把渲染链路想清楚：CSS 性能从哪来

要理解后面那些优化点为什么成立，得先知道浏览器拿到 CSS 之后都做了什么。简化后的链路大致是三步：

第一步，解析 HTML 生成 DOM 树，解析 CSS 生成 CSSOM 树。CSS 是阻塞渲染的资源，浏览器必须等 CSSOM 构建完才能进入下一步，所以 CSS 文件的大小和数量会直接影响首次渲染时间。

第二步，DOM 树和 CSSOM 树合并成渲染树，然后计算每个元素的位置和大小，这一步叫布局，也叫重排。

第三步，把渲染树上的节点绘制出来，这一步叫绘制，也叫重绘。

再往后，如果某个属性的变化只影响视觉效果、不影响布局，只需重绘；如果会改变元素的几何信息，就得重新布局、重新排版整棵渲染树的相关部分，代价大得多。选择器的匹配效率也主要作用于第二步：浏览器要给 DOM 树上的每个元素找到匹配的 CSS 规则，选择器越复杂，匹配的开销越大。

理解这条链路之后，后面每一个优化点都可以归位：选择器和书写规范对应「减少匹配与计算开销」，@import 和文件体积对应「缩短拿到 CSSOM 的时间」，transform 替代 margin 对应「避免触发重排」。

## 三、选择器优化第一条：ID 选择器最高效

四条选择器优化规则里，第一条是最突出的：ID 选择器是最高效的。

原因在于 ID 在页面上是唯一的，浏览器可以把它映射到一个唯一的标识上，匹配时基本是直达目标，不需要遍历整棵 DOM 树去找。相比之下，类选择器、标签选择器都要经过更广泛的匹配过程。所以理论上，能把选择器收敛到 ID 的场合，匹配成本是最低的。

```css
/* 写法一：标签名加 ID */
p#intro {
  color: #333333;
}

/* 写法二：直接用 ID */
#intro {
  color: #333333;
}

/* 写法三：标签名加类名 */
p.intro {
  color: #333333;
}

/* 写法四：单独的类名 */
.intro {
  color: #333333;
}
```

从性能角度，写法二比写法一快。因为 `p#intro` 会让浏览器先找出所有的 p 元素，再筛选其中 id 为 intro 的那个，等于做了两次查找；而 `#intro` 一步定位。同理，`p.intro` 比 `.intro` 多做了一次标签筛选。所以给选择器加限定词不是更精确，而是更慢。

这里要补充一个现代浏览器的背景：现在的浏览器引擎对选择器匹配做了大量优化，而且大部分选择器的匹配耗时都在微秒级，实际项目里一般感受不到差别。但面试的标准答案仍然按上面这套口述，它考察的是你知不知道「限定条件越多，匹配步骤越多」这个原理。工程实践里也不用为了性能把类名改成 ID，那样会破坏样式复用，通常只建议「不要给 ID 或类选择器乱加多余的前缀限定」。

## 四、选择器优化第二条：避免深层嵌套

第二个规则是避免过深的嵌套选择器。典型反例是 `div div div p` 这种写法，浏览器匹配时要一层一层往上找祖先元素，层级越深，查找成本越高，而且一旦中间的 DOM 结构微调，选择器就失效了。

```css
/* 不推荐：四层嵌套 */
.page .container .content .article .title {
  font-size: 20px;
  color: #222222;
}

/* 推荐：单类名扁平写法 */
.article-title {
  font-size: 20px;
  color: #222222;
}
```

为什么浏览器要从右往左匹配选择器？因为最右边那一段通常能最快筛掉不匹配的元素。比如 `.page .container .title` 在匹配某个 `.title` 元素时，先看自己身上有没有 title 类，有的话再往父级找 container、再找 page。嵌套越深，每个候选元素要向上追溯的层级越多。当这种深层选择器在样式表里写了很多条，浏览器每次遇到一个元素都要为每条可能的规则重复判断，累加起来就是开销。

另外，深层嵌套还会带来维护成本：`.page .container .content .article .title` 的权重远高于单个 `.article-title`，想覆盖它得写更长的选择器，最后样式表越来越难改。现在主流的做法是扁平化命名，比如 BEM 风格：`.article__title`、`.article__body`、`.article__meta`，一个类名说清楚归属，权重统一，性能上也更省。

```css
/* BEM 扁平命名示例 */
.card {
  border: 1px solid #e4e7ed;
  border-radius: 4px;
}

.card__title {
  font-size: 16px;
  font-weight: bold;
}

.card__body {
  font-size: 14px;
  color: #606266;
}

.card__footer {
  text-align: right;
}
```

需要提醒的是，**不是所有嵌套都要展开**。使用后代选择器来限定作用范围是合理场景，比如第三方组件里的 `.my-widget .btn`，真正要避免的是五层六层这种没有必要的长链条。面试时答「不要写太深的嵌套，能用单个类名解决就不用后代选择器」即可。

## 五、选择器优化第三条：慎用属性选择器

第三条规则是尽量不用属性选择器，因为属性选择器的匹配速度很慢。属性选择器指的是用方括号按属性或属性值查找的写法：

```css
/* 属性选择器：需要在大量元素上逐个检查属性 */
input[type="text"] {
  border: 1px solid #cccccc;
}

[id="submit-btn"] {
  background: #409eff;
}

/* 更快的等价写法 */
.text-input {
  border: 1px solid #cccccc;
}

#submit-btn {
  background: #409eff;
}
```

为什么属性选择器慢？浏览器为了匹配 `[type="text"]`，需要遍历页面上所有元素，读取它们的 type 属性再比较字符串。如果页面有几千个节点，每个属性选择器都要过一遍，而且可能还有通配符形式的 `[class^="icon-"]`，需要做前缀判断，字符串匹配本身也比就直接检查类名哈希要重。而类名和 ID 在浏览器内部有专门的索引结构，查起来快得多。

所以对应的优化建议是：能用类名或 ID 表达的，就不要用属性选择器。`input[type="text"]` 换成 `.text-input`，`[id="submit-btn"]` 直接换成 `#submit-btn`，效果相同性能更好。有些场景确实只能用属性选择器，比如不知道具体属性值、需要匹配前缀或者存在性判断，这种情况下保留即可，只是不要把它当主要手段大量使用。

## 六、选择器优化第四条：前缀在前，标准写法在后

第四条是一个容易忽略但确实存在的规则：浏览器前缀的样式要写在前面，标准属性要写在后面。

```css
.card {
  -webkit-border-radius: 4px;
  border-radius: 4px;
}
```

这样写的逻辑是渐进增强和层叠覆盖：老版本浏览器可能不认标准的 `border-radius`，但认得带 -webkit- 前缀的版本，就会用第一行；新版本浏览器两行都认，第二行的标准写法覆盖前面的前缀写法，最终以标准为准。如果反过来把前缀写在后面，新浏览器里前缀可能被解析成厂商私有属性，出现意料之外的行为，维护时也很难判断最终生效的是哪一行。

```css
/* 错误顺序：标准写法在前，前缀在后 */
.card {
  border-radius: 4px;
  -webkit-border-radius: 4px;
}
```

这个点经常和「CSS 兼容性」的题目一起考。答题时说清楚「前缀写法放前面、标准写法放后面，保证标准写法最终生效，同时向下兼容旧浏览器」就够了。再补一句「现在的项目里这种前缀一般交给构建工具自动补全」，会显得对工程实际有了解。

```css
/* 现代项目里通常由 PostCSS 插件自动生成 */
.card {
  border-radius: 4px;
  user-select: none;
  display: flex;
}

/* 构建后可能得到包含前缀的产物 */
.card {
  -webkit-border-radius: 4px;
  border-radius: 4px;
  -webkit-user-select: none;
  -moz-user-select: none;
  user-select: none;
  display: -webkit-box;
  display: flex;
}
```

## 七、书写层面的优化：缩写、合并、降级与精灵图

选择器之外，属性书写方式本身也影响渲染。源码里给了好几条，归到一起看更容易记。

第一条，值能缩写就缩写，属性能合并就合并：

```css
/* 不推荐：逐个属性写 */
.box {
  margin-top: 10px;
  margin-right: 20px;
  margin-bottom: 10px;
  margin-left: 20px;
  padding-top: 5px;
  padding-right: 15px;
  padding-bottom: 5px;
  padding-left: 15px;
}

/* 推荐：简写与合并 */
.box {
  margin: 10px 20px;
  padding: 5px 15px;
}
```

复合属性不仅让文件更短、传输更快，解析时也减少声明数量。同类还可以用 `background` 一次写完颜色、图片、位置，用 `font` 一次写完字号、行高、字体族，用 `border` 一次写完宽度、线型、颜色。不过要注意简写会把没写的子属性重置为默认值，写的时候得确认没有误伤，比如只写 `background: #fff` 会把之前设置的背景图清掉。

第二条，避免使用会拖慢渲染的属性。源码里点名了两个：filter 和 expression 表达式。filter 会对元素应用模糊、阴影、色彩矩阵等滤镜，计算开销大，如果配合动画或者大面积区域使用，帧率容易掉；expression 是 IE 时代在 CSS 里写 JS 表达式的写法，会让样式计算反复执行脚本，现在早已被废弃，遇到旧代码里出现应该删掉。

```css
/* 慎用：大面积高强度 filter */
.hero {
  filter: blur(12px) drop-shadow(0 8px 16px rgba(0, 0, 0, 0.4));
}

/* 替代方案：静态阴影用 box-shadow，图片模糊直接导出模糊图 */
.hero-cover {
  box-shadow: 0 8px 16px rgba(0, 0, 0, 0.4);
}
```

第三条，选择器能合并就合并。多个选择器共用同一套声明时，写成一个列表，减少规则条数：

```css
/* 合并前 */
h1 { margin: 0; color: #222222; }
h2 { margin: 0; color: #222222; }
h3 { margin: 0; color: #222222; }

/* 合并后 */
h1,
h2,
h3 {
  margin: 0;
  color: #222222;
}
```

第四条，背景图优化，典型手段是精灵图（CSS Sprite）。把页面上多个小图标拼成一张大图，用 `background-position` 控制显示哪一块，这样多个图标只需要一次 HTTP 请求，而不是每个图标各请求一次。现在有了字体图标和 SVG 之后精灵图用得少了，但在老项目和图标资源较多的场景里依然有效。

```css
.icon {
  display: inline-block;
  width: 24px;
  height: 24px;
  background-image: url("sprite.png");
  background-repeat: no-repeat;
}

.icon-home {
  background-position: 0 0;
}

.icon-user {
  background-position: -24px 0;
}

.icon-cart {
  background-position: -48px 0;
}
```

第五条，能用 CSS 实现的就不动用 JS。圆角、渐变、阴影、三角箭头、过渡动画、悬浮效果，这些 CSS 都能胜任，如果改用 JS 监听事件再加样式，不仅多了一层脚本开销，还容易引入事件绑定和重排的问题。源码里给的理由很直接：CSS 能做的效果，交给渲染引擎做更高效。

```html
<!-- 用 CSS 画小三角，而不是切图或用 JS 插入 -->
<style>
  .tooltip {
    position: relative;
    padding: 8px 12px;
    background: #303133;
    color: #ffffff;
    border-radius: 4px;
  }

  .tooltip::after {
    content: "";
    position: absolute;
    left: 16px;
    bottom: -6px;
    width: 0;
    height: 0;
    border-left: 6px solid transparent;
    border-right: 6px solid transparent;
    border-top: 6px solid #303133;
  }
</style>
<div class="tooltip">纯 CSS 画出的气泡提示</div>
```

## 八、CSSLint 与规范：协作和性能双赢

CSSLint 是一套 CSS 代码检查工具，它内置了一批规则，用来发现写得不好或者有性能隐患的代码。源码里点了三条典型规则，也点出了一个容易忽略的观点：遵守 lint 规则有两方面价值，一是团队协作时风格统一，二是这些规则本身就有性能意义。

```css
/* CSSLint 常见检查项示例 */

/* 1. 禁止使用 @import */
/* 报错：Don't use @import */

/* 2. 尽量使用属性简写 */
.test {
  margin-top: 10px;
  margin-bottom: 10px;
}

/* 3. 0 值不带单位 */
.box {
  margin: 0;
  padding: 0;
}
```

为什么要用 lint 工具？第一，团队里每个人写 CSS 的习惯不一样，有人喜欢把颜色写成大写，有人喜欢到处加 `!important`，没有规则约束时代码风格会越来越乱，review 时争论的都是琐碎问题。第二，很多 lint 规则直接对应性能或正确性问题，比如禁止 @import 是在避免串行下载，强制属性简写是在减少文件体积和解析成本，`0` 不带单位是在避免无效声明。第三，规则可以放进构建流程里自动化执行，人不需要记住每一条，工具帮你把关。

面试时如果被问「CSSLint 有什么用」，按「协作统一风格加规避性能隐患」两点答，再举出禁止 @import、属性简写、零值不带单位这几个具体规则就很好。

## 九、@import 为什么影响并行下载

源码里把「不用 @import 引入 CSS」单独列成一条，理由是它影响并行下载。这一点值得展开讲讲。

当 HTML 里用多个 link 标签引入样式表时，浏览器解析到每个 link 就可以同时发起下载请求，几份 CSS 并行下载，总体耗时接近最慢的那一份：

```html
<!-- 并行下载：两个请求同时发出 -->
<link rel="stylesheet" href="reset.css">
<link rel="stylesheet" href="app.css">
```

而用 @import 时情况变成串行。浏览器先下载包含 @import 的那份 CSS，解析到这行才知道还有下一份要下，再去发起第二个请求；如果那个文件里还有 @import，就继续串行排队：

```css
/* app.css */
@import url("reset.css");
@import url("components.css");

/* 接下来才是正文样式 */
body {
  margin: 0;
  font-family: "Microsoft YaHei", sans-serif;
}
```

链路变成「下载 app.css，解析，发现 @import，下载 reset.css，解析，发现 @import，下载 components.css，解析，终于开始渲染」，每一步都要等上一步完成。哪怕每个文件只有几 KB，多个网络往返叠加起来也会明显拖慢首次渲染，在弱网环境下尤其明显。

```html
<!-- 等价但更快的写法：改用 HTML 的 link 标签 -->
<link rel="stylesheet" href="reset.css">
<link rel="stylesheet" href="components.css">
<link rel="stylesheet" href="app.css">
```

对应的优化建议是：用 link 替代 @import，把样式合并成更少的文件，在构建阶段做打包合并，线上只留一两个大的 CSS 文件。顺带一提，页面导语里如果引入 CSS 用的是 `@import url(...)` 这种写法，也应该改成 link。

## 十、重排与重绘：为什么推荐 transform 代替 margin

CSS 渲染性能里最常被问的一对概念是重排与重绘。

重排，也叫回流，英文 reflow，指的是元素的几何属性发生变化，浏览器需要重新计算元素的尺寸和位置，重新排版。触发重排的属性包括 width、height、margin、padding、border、display、position、font-size、line-height 等等。一旦发生重排，受影响区域内的所有元素位置都可能要重新计算，甚至牵连整棵渲染树。

重绘，英文 repaint，指的是元素的外观变化但不影响布局，比如 color、background-color、outline、visibility。重绘比重排轻，因为不需要重新算位置和大小。

源码里给了一个非常具体的建议：避免过分重排，能用 transform 替代 margin 的地方就替代。典型场景是鼠标悬停时卡片上浮或者按钮位移，很多人会写过这样的代码：

```css
/* 不推荐：hover 改 margin 触发重排 */
.card {
  margin-top: 0;
  transition: margin-top 0.3s ease;
}

.card:hover {
  margin-top: -8px;
}
```

这段代码的问题是 margin 属于布局属性，过渡过程中每一帧 margin 都在变，浏览器每一帧都要重新计算元素位置，触发重排。如果页面上同时有几十张卡片在做这个动画，掉帧会很明显。

换成 transform 之后：

```css
/* 推荐：hover 改 transform，只触发合成，不重排 */
.card {
  transform: translateY(0);
  transition: transform 0.3s ease;
}

.card:hover {
  transform: translateY(-8px);
}
```

transform 只影响元素的视觉呈现，不改变它在文档流中的占位，浏览器通常可以把它交给合成线程处理，只需要做图层位移和合成，不需要重新计算布局。视觉上和改 margin 几乎一样，性能开销却相差一个量级。

同理，元素间距的动画也可以这样处理：

```css
/* 不推荐 */
.item + .item {
  margin-left: 12px;
}

.list-expanded .item {
  margin-left: 24px;
  transition: margin-left 0.3s;
}

/* 推荐 */
.item + .item {
  margin-left: 12px;
}

.list-expanded .item {
  transform: translateX(12px);
  transition: transform 0.3s;
}
```

需要说清楚的是，transform 不改变布局占位，所以它只适合做「视觉上挪一下」的效果；如果确实需要改变元素占位、让后面的元素跟着移动，那只能改 margin 或 width，这时重排是不可避免的。区分「视觉位移」和「布局位移」，按需选择，才是正确的口径。

另外，opacity 的变化同样只触发重绘或合成，不会触发重排，所以淡入淡出动画用 opacity 比用 visibility 更平滑。如果一个元素的动画同时涉及位置、大小和透明度，优先选 transform 加 opacity 的组合，这是做交互动效的通用建议。

## 十一、依赖继承，少写重复声明

CSS 属性分可继承和不可继承两类。字体族 font-family、字号 font-size、颜色 color、行高 line-height、文字对齐 text-align 这些文字类属性默认会从父元素继承到子元素。利用继承可以省掉大量重复声明。

```css
/* 不推荐：每个元素重复写字体和颜色 */
.card-title {
  font-family: "Microsoft YaHei", sans-serif;
  font-size: 16px;
  color: #333333;
}

.card-body {
  font-family: "Microsoft YaHei", sans-serif;
  font-size: 14px;
  color: #333333;
}

/* 推荐：在父级声明一次，子元素只写差异 */
.card {
  font-family: "Microsoft YaHei", sans-serif;
  color: #333333;
}

.card-title {
  font-size: 16px;
}

.card-body {
  font-size: 14px;
}
```

好处有两个。一来文件更短，同样的字体族少写了很多遍。二来后期要换字体或者改主题色时，只需要改父级一处，子元素自动跟着变，维护成本低得多。需要提醒的是继承也有代价：如果子元素不需要继承某个属性，覆盖它会带来额外的权重和声明，所以通用的继承属性放在合适的容器上即可，不要无脑扔到根元素导致所有元素都要覆盖。

## 十二、文件体积与加载：压缩、合并与加载方式

除了选择器和书写，CSS 文件怎么传给浏览器同样影响渲染性能。

第一，压缩。去掉注释、空白、换行，缩短颜色值和类名，能把 CSS 体积减少三四成。生产环境用压缩工具处理，开发环境保留可读版本：

```text
/* 压缩前：可读但体积大 */
.header {
  background-color: #ffffff;
  padding-top: 12px;
  padding-bottom: 12px;
}

/* 压缩后：体积更小 */
.header{background-color:#fff;padding:12px 0}
```

第二，合并。减少请求数是经典优化手段，把多个 CSS 文件在构建阶段合并成一个，配合 CDN 分发，减少 DNS 查询和连接建立的开销。不过合并也要把握度，全部合成一个大文件会让首屏不需要的样式也被下载，现代构建工具一般按路由或页面拆包，首屏关键样式内联、其余异步加载。

第三，放在 head 里并尽量早。CSS 是渲染阻塞资源，放在 head 里能让浏览器尽早发现并下载，避免页面先闪一下无样式内容再突然变化。这也是为什么推荐用 link 而不是把样式塞在 body 底部或者用 JS 动态插入。

第四，开启 Gzip 或者 Brotli 压缩传输，配合 HTTP 缓存和文件指纹，让静态样式只在首次访问时下载，后续直接命中缓存。

```html
<!-- 一个结构比较规范的样式加载方式 -->
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>样式加载示例</title>
  <!-- 关键样式直接内联，首屏立即可用 -->
  <style>
    body {
      margin: 0;
      font-family: "Microsoft YaHei", sans-serif;
    }

    .above-fold {
      min-height: 100vh;
      background: #f5f7fa;
    }
  </style>
  <!-- 其余样式用 link 并行加载 -->
  <link rel="stylesheet" href="components.css">
  <link rel="stylesheet" href="app.css">
</head>
<body>
  <div class="above-fold">首屏内容</div>
</body>
</html>
```

这几个手段和前面的选择器优化并不冲突：体积是传输层面的消耗，选择器和重排是执行层面的消耗，面试时分开讲清楚层次，回答会显得有结构。

## 十三、完整对照：优化前后的样式文件

把前面讲到的点落到一个具体文件上，看看改造前后的差别。

优化前的写法：

```css
@import url("reset.css");

div div div p {
  margin-top: 0px;
  margin-right: 0px;
  margin-bottom: 0px;
  margin-left: 0px;
  padding-top: 0px;
  padding-bottom: 0px;
  color: #333333;
}

input[type="text"] {
  border-top-width: 1px;
  border-right-width: 1px;
  border-bottom-width: 1px;
  border-left-width: 1px;
  border-style: solid;
  border-color: #cccccc;
}

#submit-btn {
  background-color: #409eff;
  filter: blur(0px);
}

.list-item:hover {
  margin-top: -4px;
  transition: margin-top 0.3s;
}

.title {
  font-family: "Microsoft YaHei", sans-serif;
  color: #222222;
}

.desc {
  font-family: "Microsoft YaHei", sans-serif;
  color: #222222;
}
```

优化后的写法：

```css
/* 1. 去掉 @import，改由 link 引入 reset.css */

/* 2. 深层后代选择器改扁平类名，去掉零值单位，合并属性 */
.article-body {
  margin: 0;
  padding: 0;
  color: #333333;
}

/* 3. 属性选择器改类名，边框简写 */
.text-input {
  border: 1px solid #cccccc;
}

/* 4. 去掉无意义的 filter: blur(0px) */
#submit-btn {
  background-color: #409eff;
}

/* 5. hover 位移改 transform，避免重排 */
.list-item {
  transform: translateY(0);
  transition: transform 0.3s;
}

.list-item:hover {
  transform: translateY(-4px);
}

/* 6. 公共字体族提到父级继承，合并共用声明 */
.article-body {
  font-family: "Microsoft YaHei", sans-serif;
}

.title,
.desc {
  color: #222222;
}
```

逐条对照：@import 删掉，改由 HTML link 并行引入；四层嵌套的 `div div div p` 改成 `.article-body`；零值去掉单位；六个边框属性合并成 `border`；属性选择器换成类名；无意义的 filter 删除；hover 改 margin 改成改 transform；重复的字体族提升到父级继承；两个选择器共用 color 合并成一条规则。改造之后的文件体积更小，选择器更浅，没有重排隐患，也更利于维护。

注意这里我把 `.article-body` 规则写了两段，实际项目当然要合并成一段，示例里分开是为了对应不同的优化点，方便对照着看。真正写的时候按一份完整的规则组织即可。

## 十四、答题模板：把八条串成一条线

面试官问「如何优化 CSS 渲染性能」，可以按下面的顺序组织回答，一层一层往下说：

第一层是意识与加载：先说明优化影响用户体验，加载时间越长流失越多；加载上要减少 CSS 文件体积、压缩合并、尽量不要用 @import 因为它会影响并行下载，改用 link 标签。

第二层是选择器：ID 选择器最高效；避免深层嵌套的后代选择器，推荐扁平类名；慎用属性选择器，访问属性比访问类名慢；浏览器前缀写在前面、标准写法写在后面。

第三层是书写：属性能缩写就缩写，选择器能合并就合并；避免 filter 这类高开销属性以及废弃的 expression；能用 CSS 实现的效果不要用 JS；遵守 CSSLint 规则，既统一团队风格也规避性能问题。

第四层是渲染：理解重排和重绘的区别，避免频繁重排；能用 transform 替代 margin 的位置变化就用 transform；利用属性继承减少重复声明；背景图标用精灵图减少请求。

最后一句话收口：这些优化点单看都很琐碎，但按「加载、选择器、书写、渲染」四层记，就成了一条完整的线索。面试时能把四层都说到，比只记住三五个零散知识点要稳得多。

如果面试官追问「这些优化怎么验证有没有效果」，可以回答用开发者工具来量：在 Network 面板看 CSS 文件的请求数量、体积和瀑布流，确认有没有串行下载和未压缩的大文件；在 Performance 面板录制一段交互动画，看主线程有没有频繁触发布局计算，火焰图里 Recalculate Style 和 Layout 的频率就是重排的证据；在 Rendering 面板打开 Paint flashing，能直观看到哪些区域在频繁重绘。先量再改，改完再量，这样汇报优化成果时才有数据支撑，而不是凭感觉说「应该快了不少」。

另外需要补充一句口径：前面这些优化点里，有一部分在现代浏览器上收益已经很小，比如选择器复杂度和文件里的零值单位，面试时作为知识点答出来即可，不必在项目里为此大改类名。真正能稳定拉开差距的是加载体积和渲染链路这两块：减少阻塞渲染的 CSS、避免 @import 串行下载、动画用 transform 和 opacity 而不是改 margin 和 left、避免频繁读取 offsetTop 这类会强制同步布局的属性。把「知识点完整」和「工程上抓大放小」都说清楚，答案才不会显得像是背题库。

## 常见坑

- 以为选择器优化能带来天翻地覆的性能提升。现代浏览器已经做了大量优化，这些规则更多是规范和原理层面的考点，实际收益通常很小。
- 给 ID 或类选择器加多余前缀，比如 `p#intro`、`div.box`，既没必要又增加匹配步骤。
- 为了性能把类名统一换成 ID，破坏了样式复用和层叠设计，改了性能却毁了架构。
- 把所有样式都合并成一个超大的 CSS 文件，首屏加载不必要的内容，反而拖慢首次渲染。
- 用 @import 在 CSS 顶部层层引入，看起来模块清晰，其实把并行下载变成了串行下载。
- 随手写 filter: blur(0) 或者 expressions 这类无效高开销属性，以为没影响，实际会增加计算。
- 用 margin、height、left 做 hover 动画，帧率掉下来才想起重排这回事。
- 忽视 transform 不改变布局占位这一点，把本该影响布局的改动硬改成 translate，导致后续元素错位。
- 只关注 CSS，忘了 link 标签写在 head 里、开启压缩传输这些加载层面的优化。

## 面试官会问什么

**问：如何优化 CSS 渲染性能？**

答：可以分四层说。加载层面：压缩合并 CSS，开启传输压缩，避免使用 @import，因为它会阻塞并行下载，改用 link 标签引入。选择器层面：ID 选择器最高效，避免深层嵌套的后代选择器，慎用属性选择器，厂商前缀写在标准写法前面。书写层面：使用属性简写，合并选择器，避免 filter、expression 等高开销写法，能用 CSS 完成的不借助 JS，遵守 CSSLint 规范。渲染层面：理解重排与重绘，避免频繁重排，用 transform 替代 margin 做位移，利用继承减少重复声明，小图标用精灵图减少请求。

**问：为什么 ID 选择器最快？**

答：ID 在页面里是唯一的，浏览器可以直接定位到对应元素，不需要像其他选择器那样层层筛选。而且写 `#intro` 比 `p#intro` 快，因为后者要先找出所有 p 元素再按 ID 过滤一次，多了一步查找。

**问：为什么不推荐使用 @import？**

答：@import 会导致串行下载。浏览器要先下载并解析一份 CSS，发现里面的 @import 之后才知道还有下一份文件要下载，再发起请求，多个文件会一个接一个地加载，影响并行下载，拖慢页面渲染。改成 HTML 里的 link 标签引入，浏览器就能并行下载多个样式表。

**问：什么是重排和重绘，怎么减少重排？**

答：重排是元素的几何属性变化后浏览器重新计算位置和尺寸、重新布局的过程，比如改 width、height、margin、padding、font-size 会触发；重绘是只改外观不影响布局，比如改 color、background-color。减少重排的思路包括：用 transform 替代 margin 做位移，避免在动画里修改布局属性，用 opacity 代替 visibility 做淡入淡出，批量修改样式而不是逐条改，以及对固定尺寸的元素提前设置宽高。

**问：CSSLint 有什么用？**

答：CSSLint 是一套 CSS 代码检查工具，一方面帮助团队统一代码风格，减少无意义的风格争论；另一方面它内置的规则本身就有性能意义，比如禁止使用 @import、要求属性简写、要求零值不带单位等。把规则接入构建流程之后，规范和性能把关都能自动化完成。

**问：为什么能用 CSS 实现的效果不要用 JS？**

答：CSS 实现的效果由浏览器渲染引擎直接处理，不需要额外的脚本执行、事件监听和 DOM 操作，开销更小，也更容易跟随浏览器的优化；而 JS 操作样式往往会触发更多重排重绘，还会增加代码复杂度。像圆角、渐变、阴影、过渡动画、纯 CSS 图标，都建议直接用 CSS 写。

## 总结

CSS 渲染性能优化这条题，考点表面是八条零散的技巧，底层只有一条线：从「拿到 CSS」到「把像素画出来」的每一步都少做无用功。加载层面压缩体积、用 link 替代 @import 争取并行下载；选择器层面用 ID、扁平类名、避开属性选择器让匹配更快；书写层面缩写合并、远离高开销属性、遵守 CSSLint 让规则更精简；渲染层面理解重排重绘，用 transform 代替 margin，让属性继承减少重复。

复习时把第十三节的改造对照自己默写一遍，能不看原文说出每个改动的理由，这道题就从「知道一些点」变成「有体系」了。

---

⬅️ 上一篇：[渐进式渲染](/2026/12/05/duiyi/1681-interview-m02-015/) ｜ 下一篇：[堆叠上下文](/2026/12/05/duiyi/1683-interview-m02-017/) ➡️ ｜ 返回模块 ｜ 所属合集
