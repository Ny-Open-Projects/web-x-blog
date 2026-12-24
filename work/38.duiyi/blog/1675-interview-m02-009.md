---
disableNunjucks: true
title: "@import 指令与 link 的区别：CSS 引入方式的四个考点"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# @import 指令与 link 的区别：CSS 引入方式的四个考点

> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 16 分钟

CSS 引入方式是前端面试的常客，题目通常有两种问法：CSS 引入样式有哪些方式，以及 link 和 @import 有什么区别。这篇先讲清 @import 的两种写法与媒体查询用法，再从四个维度对比 link 与 @import，最后落到性能优化上的结论：能不用 @import 就不用，统一用 link。

## 你将学到

- CSS 引入样式的三种位置：外部样式表、内部 style 标签、行内 style 属性。
- @import 的两种书写位置：style 标签内部与 CSS 文件内部。
- @import 如何配合媒体查询实现按条件加载。
- 区别一：link 是 HTML 标签，@import 是 CSS 提供的指令。
- 区别二：link 可与页面并行发现加载，@import 需要等引用它的 CSS 下载解析后才被发现。
- 区别三：浏览器兼容性差异，@import 属于 CSS 2.1 引入的机制。
- 区别四：JavaScript 能否动态操作，换肤场景为什么只能用 link。
- 性能优化视角下避免 @import 的三条理由，以及面试标准作答。

## 一、CSS 引入样式的几种方式：外部、内部、行内

在讲 @import 之前，先把 CSS 引入样式的整体地图铺开。常见教材会把引入方式分成外联、内联和嵌入，不同资料叫法略有差异，容易混淆，这里按样式写在哪里来区分。

第一种是外部样式表，样式写在独立的 .css 文件里，再通过 HTML 的 link 标签或者 CSS 的 @import 指令引入到页面中。这是项目开发里最常用的方式，样式可以复用、缓存，也方便多人维护。

第二种是内部样式表，样式直接写在 HTML 文件的 style 标签中，作用范围是当前整个 HTML 文档。常见于单文件页面或者首屏关键样式的内联优化。

第三种是行内样式，样式直接写在 HTML 元素的 style 属性里，只作用于当前元素。日常开发不推荐大量使用，因为不利于复用和维护，但在动态计算样式或者邮件模板等场景下仍然会见到。

下面这段 HTML 把三种方式放在一起对比：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>三种引入方式对比</title>
  <link rel="stylesheet" href="base.css">
  <style>
    .inner-box {
      color: blue;
    }
  </style>
</head>
<body>
  <div class="inner-box">内部样式表生效</div>
  <div style="color: green">行内样式生效</div>
</body>
</html>
```

这里的 base.css 通过 link 标签引入，属于外部样式表；style 标签中的 .inner-box 属于内部样式表；div 上的 style 属性属于行内样式。面试题问「CSS 引入方式有哪些」，答出这三类并各举一个例子，就已经完整覆盖了基础范围。而 link 与 @import 的区别，正是外部样式表内部两条不同路径之间的比较。

需要提示一点：有些资料把 style 标签叫内联样式，把 link 叫外联样式，也有资料把 style 属性叫内联样式、style 标签叫嵌入样式或内部样式。听到不同叫法时不要被绕晕，抓住本质：写在独立 CSS 文件里、写在 HTML 的 style 标签里、写在元素 style 属性里，这三种位置才是分类依据。

## 二、@import 的两种书写位置

@import 是 CSS 提供的引入外部样式的指令，它可以出现在两个位置。

第一种位置是在 HTML 的 style 标签内部。以前 style 标签里可能直接写样式，如果想把一部分样式抽到外部文件，可以用 @import 引入。例如：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>style 标签内使用 @import</title>
  <style>
    @import url("./index.css");

    .title {
      color: #168bf5;
      font-size: 20px;
    }
  </style>
</head>
<body>
  <h1 class="title">在 style 标签中引入外部样式</h1>
</body>
</html>
```

第二种位置是在 CSS 文件内部。比如一个 a.css 文件里，第一行用 @import 引入另一个 b.css，后面继续写自己的样式：

```css
@import url("./reset.css");

.page {
  margin: 0 auto;
  max-width: 960px;
  padding: 24px;
}

.title {
  color: #168bf5;
}
```

注意 url 后面可以带引号，也可以不带引号，写成 @import url(./reset.css); 同样合法；甚至可以直接写字符串形式 @import "./reset.css";。推荐统一用 url() 加引号的写法，含义清晰。

这里有一个非常关键的语法约束：在 CSS 文件中，@import 规则必须出现在所有普通样式规则之前，除了 @charset 和 @layer 这类特殊规则之外。如果把 @import 写在某条样式规则后面，浏览器会直接忽略这条 @import，不加载它引用的文件。这是实际开发中常见的坑，下面这段就是错误写法：

```css
/* 错误示例：@import 写在普通规则之后，会被浏览器忽略 */
.title {
  color: #168bf5;
}

@import url("./theme.css");
```

正确的做法是把 @import 提到文件最顶部：

```css
/* 正确示例：@import 位于文件开头 */
@import url("./theme.css");

.title {
  color: #168bf5;
}
```

如果把 @import 写在 HTML 的 style 标签内部，同样应该放在 style 标签的开头、其他规则之前。记住「@import 必须打头」这一条，可以避免大部分写了引入却不生效的问题。

## 三、@import 支持媒体查询：按条件加载样式

@import 不只是能引入样式文件，它还可以在引入语句后面附加媒体查询条件，只有当页面满足这个条件时，浏览器才会应用引用的样式文件。这是 link 之外的另一种按条件加载手段。

来看两个常见例子：

```css
/* 只在打印页面时应用 print.css */
@import url("./print.css") print;

/* 屏幕宽度不超过 768px 时应用 mob.css */
@import url("./mob.css") screen and (max-width: 768px);
```

第一个例子引入了 print.css，条件是 print，表示只有打印机输出或者打印预览时应用这份样式。第二个例子引入了 mob.css，条件是 screen and (max-width: 768px)，表示屏幕显示且最大宽度不超过 768 像素时应用这份样式，也就是常见的移动端小屏条件。

在 style 标签里也可以这样写：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>@import 配合媒体查询</title>
  <style>
    @import url("./base.css") screen;
    @import url("./print.css") print;
    @import url("./mobile.css") screen and (max-width: 768px);

    .wrapper {
      width: 100%;
    }
  </style>
</head>
<body>
  <div class="wrapper">不同设备条件加载不同样式文件</div>
</body>
</html>
```

link 标签同样支持媒体查询，写成 link rel="stylesheet" href="mobile.css" media="screen and (max-width: 768px)"。所以媒体查询能力本身并不是 link 独有的优势，只能算 @import 的一个可用功能。但在性能层面，两者媒体查询条件的处理方式还有差异：link 的媒体查询更容易被浏览器提前识别并进行下载优先级调度，而 @import 的媒体条件同样要等引用它的样式表被解析时才被发现。

在实际项目里，移动端适配如果使用媒体查询，通常会在主样式文件内用 @media 块区分不同断点，这样只产生一次浏览器请求，但样式文件体积可能更大；如果拆成多个条件文件，无论用 link 还是 @import，都要权衡请求数和加载时机。现代前端还会借助打包工具按路由拆分样式，但原理仍是按条件引入。

## 四、区别一：link 是 HTML 标签，@import 是 CSS 提供的指令

从本质上看，link 和 @import 最大的差别在于它们所属的体系不同。

link 是一个 HTML 标签，写在 HTML 文档的 head 里，用 rel="stylesheet" 说明它引入的是样式表。它是 DOM 树里的一个真实节点，浏览器在解析 HTML 时就会遇到它，知道这里有一个外部样式资源需要加载。

@import 则是 CSS 提供的一种指令，它出现在样式表或 style 标签内部，属于 CSS 语法层面。它不是一个 HTML 标签，也不会在 DOM 树里生成对应的元素节点。

这个本质差异可以推出后面几点的不同：因为 link 是标签，所以浏览器在解析 HTML 时就能发现它；因为 link 是 DOM 节点，所以 JavaScript 可以获取它并修改属性；因为 @import 是 CSS 指令，所以浏览器必须先拿到包含这条指令的 CSS 文本并解析，才能知道还有一个资源要下载。

用一段代码对比两种写法：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>link 与 @import 写法对照</title>
  <link rel="stylesheet" href="./main.css">
  <style>
    @import url("./theme.css");
  </style>
</head>
<body>
  <p>link 引入 main.css，style 内的 @import 引入 theme.css</p>
</body>
</html>
```

在开发者工具的 Elements 面板里，只能看到 link 标签这个节点，看不到 @import 单独的节点。如果打开浏览器的网络面板，倒是可以看到 theme.css 的请求记录，但它是由样式解析触发的，不是由 HTML 节点触发的。

面试答这一点时可以简洁地说：link 属于 HTML 标签，@import 是 CSS 提供的方式。不过如果能顺手补一句「因为一个是 DOM 节点，一个是 CSS 指令，所以后续加载发现时机和 JS 可操作性不同」，会让回答显得更有因果逻辑。

## 五、区别二：并行下载与串行发现

第二个区别体现在加载时机上，也是性能优化里最看重的一点。

先看 link 的情况。浏览器在解析 HTML 时读到 link 标签，就会很快发现目标样式文件，并且往往能在解析其他内容的同时开始下载，多个 link 标签可以并行下载。现代浏览器还有预加载扫描器，会在主解析器工作之前快速扫描 HTML，提前发现 link 等外部资源并发起请求，让样式和脚本的加载尽量并行化。

再看 @import 的情况。假设在 a.css 里写了 @import url("./b.css")，浏览器需要先下载 a.css，下载完成并开始解析 a.css 时，才在样式文本中看到这条 @import 指令，这时才知道还有 b.css 需要加载，接着才去发起 b.css 的请求。这样就形成了串行依赖：b.css 的发现被推迟到 a.css 下载并解析之后。

可以把过程想成一个链条：HTML 解析，发现 a.css，下载并解析 a.css，发现其中引用了 b.css，再下载并解析 b.css，如果 b.css 里还有 @import c.css，就继续往后串。链条越长，样式完全就绪的时间越晚，首屏渲染被阻塞的时间也可能越长。

用两个文件结构来直观对比。第一种做法是在 HTML 中并行引入：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>link 并行引入多个样式表</title>
  <link rel="stylesheet" href="./base.css">
  <link rel="stylesheet" href="./layout.css">
  <link rel="stylesheet" href="./theme.css">
</head>
<body>
  <p>三个 link 标签可以同时被发现并请求</p>
</body>
</html>
```

第二种做法是只引入一个入口文件，由入口文件用 @import 串起其余样式：

```css
@import url("./base.css");
@import url("./layout.css");
@import url("./theme.css");

.entry {
  color: #168bf5;
}
```

第二段代码对应的 HTML 只需要一个 link 引入 entry.css。虽然看起来 HTML 更简洁，但浏览器要等 entry.css 下载解析结束后，才能依次发现并请求 base.css、layout.css、theme.css。用 @import 引入多个文件时，还可能因为浏览器对 @import 的并发请求处理策略不同，导致下载顺序不如 link 稳定，甚至打乱页面所需的样式加载顺序。

还有一些老浏览器和特定版本在 @import 场景下对资源下载顺序处理不够理想，IE 中曾出现过 @import 引发资源文件下载顺序被打乱、并行下载受到影响的问题。这也是为什么性能规范里普遍推荐用 link 而不是 @import 组织外部样式。

## 六、区别三：浏览器兼容性差异

第三个区别是兼容性。link 是 HTML 的基础能力，几乎所有浏览器从很早就支持，兼容性最好。

@import 是 CSS 2.1 引入的机制，只有支持该机制的浏览器才能识别。老版本浏览器，比如低于 IE5 的环境无法识别 @import 指令，会被直接忽略，引用的样式文件因此不会加载。虽然今天的主流浏览器都支持 @import，但对比而言 link 的历史兼容性更好、支持面更稳。

课堂上强调的是这个差异作为知识点需要了解。实际项目如果目标用户包含大量旧设备或者老旧内嵌浏览器，使用 link 的风险更低。就算只考虑现代浏览器，@import 也已经不是必要选择，link 在能力、性能和兼容性上都不落下风。

还可以补充一句：@import 属于 CSS 语法，如果把它写在 HTML 的 style 标签外或者写在不支持的环境里，解析行为可能不一致；而 link 作为标准 HTML 标签，只要写了正确的 rel 和 href，各浏览器表现一致。

兼容性这一点在面试中不需要展开成浏览器版本年表，答出「link 兼容性更好，几乎所有浏览器都支持；@import 是 CSS 2.1 引入的，老浏览器可能不支持，需要 IE5 及以上才识别」即可。

## 七、区别四：JavaScript 能否动态操作

第四个区别和动态切换样式有关。link 是 DOM 中的 HTML 标签，JavaScript 可以通过 DOM API 获取它、修改它的 href、禁用或者启用它，因此可以实现动态换肤、按需加载主题等需求。

看一个换肤的简单示例：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>通过 link 动态切换主题</title>
  <link id="theme-link" rel="stylesheet" href="./theme-light.css">
</head>
<body>
  <button id="switch-btn">切换到深色主题</button>
  <p>点击按钮切换样式表</p>
</body>
</html>
```

配合脚本可以把 id 为 theme-link 的 link 元素的 href 改为 theme-dark.css，页面样式立即切换到深色主题。很多皮肤切换网站，比如早期 QQ 空间换肤，本质上就是准备多套 CSS 文件，通过操作 link 标签的 href 切换样式表。这种操作的前提是目标元素是一个可被 DOM 选中的标签，而 link 满足这个条件。

@import 就做不到这一点。@import 不是 HTML 标签，页面上没有对应的 DOM 节点，JavaScript 无法通过 getElementById 或者 querySelector 找到它并修改它的地址。你当然可以通过脚本动态创建一个 style 标签并往里面写入 @import 文本，或者用 CSSOM 接口插入规则，但那已经是在创建新的样式节点，不是去操作原有的 @import 声明，维护起来也不直观。对于换肤、主题切换这类需求，标准做法就是操作 link。

因此面试回答四点区别时，第四点可以表述为：link 是标签，支持 JavaScript 操作 DOM 修改它的 href 等属性，可以实现动态换肤；@import 不是标签，JavaScript 无法直接操作它，动态切换样式只能用 link。

## 八、性能优化视角：为什么建议统一用 link

把上面的区别综合起来，结论就非常清晰：从性能优化和工程维护的角度，应尽量避免使用 @import，统一改用 link 标签引入外部样式。

理由可以归纳为三条。

第一条，@import 会导致串行发现和加载。引用它的 CSS 必须先下载并解析完成，浏览器才知道还有另一个 CSS 需要加载，这会延长关键样式资源就绪的时间，拖慢首次渲染。link 在 HTML 中更早被发现，能与其他资源并行下载，速度更快。

第二条，多个 @import 容易导致下载顺序紊乱。当 a.css 中通过 @import 引入多个样式文件，或者形成多层嵌套引入时，资源发现顺序依赖外层 CSS 的解析进度，在部分浏览器中还会打乱并行下载调度，影响样式按预期顺序生效。link 在 HTML 中的先后顺序明确，浏览器调度也更可控。

第三条，兼容性与可操作性都偏向 link。link 兼容性更好，还能被 JavaScript 动态操作；@import 是 CSS 2.1 引入的机制，老浏览器支持不佳，又不能通过 DOM 直接操作，除了语法上看起来简洁一些，几乎没有实际优势。

因此工程上的建议是：HTML 中统一用 link 标签引入外部样式表；如果需要拆分样式，用构建工具在打包阶段合并，而不是在运行时靠 @import 串链；如果确实需要按条件加载，可以用 link 的 media 属性或者构建工具拆包。只有在极少数特定场景下，比如纯 CSS 分发库需要让使用方只引入一个入口文件、由入口内部管理依赖时，才考虑 @import，并且要清楚它的加载代价。

可以把优化建议写成一段简洁的结论：能用 link 就不用 @import，因为 link 是 HTML 标签，并行加载、兼容性好、可被 JS 操作；@import 是 CSS 指令，串行加载、可能打乱下载顺序、老浏览器不支持、无法被 DOM 操作。

## 九、@import 使用时的语法约束与注意事项

虽然不建议在性能敏感的页面里使用 @import，但读懂别人的代码或者应对面试时，仍然需要知道它的语法约束和常见用法细节。

第一，位置约束。@import 必须写在样式表最前面，位于任何选择器规则之前，也位于大多数 @ 规则之前，@charset 除外，@layer 语句也可以出现在它前面。如果写在普通规则后面，浏览器会忽略它。很多新人把 @import 临时追加到 CSS 文件末尾，结果样式不生效，原因就在这里。

第二，url 写法。@import 支持 @import url("index.css");、@import url(index.css); 以及 @import "index.css"; 三种形式。推荐统一使用 url() 加引号，避免路径中包含空格或特殊字符时解析出错。

第三，媒体查询位置。媒体查询条件写在路径之后，例如 @import url("print.css") print;。如果还要指定媒体特性，可以写成 @import url("small.css") screen and (max-width: 600px);。媒体查询里的关键字和逻辑运算符与 link 的 media 属性写法一致。

第四，多个 @import 的顺序。如果 CSS 文件中连续写了多条 @import，它们按出现顺序加载，但加载完成时间不一定按顺序，后声明的样式也可能因为文件更小更早加载完而先被解析。对样式覆盖顺序敏感时，不要依赖 @import 的加载完成顺序，最好用 link 控制顺序或者用构建工具合并。

第五，嵌套 @import。a.css 引入 b.css，b.css 又引入 c.css，这种多层嵌套会让发现链路更长，性能更差，排查样式问题也更困难。项目代码评审时看到多层 @import 应当提出合并建议。

下面是一个语法正确的多条件 @import 示例：

```css
@charset "UTF-8";

@import url("./base.css");
@import url("./desktop.css") screen and (min-width: 1024px);
@import url("./tablet.css") screen and (min-width: 768px) and (max-width: 1023px);
@import url("./mobile.css") screen and (max-width: 767px);
@import url("./print.css") print;

.page {
  min-height: 100vh;
}
```

这段样式按设备宽度引入不同文件，语法上没有问题，但在性能上仍存在串行发现成本。如果项目需要按断点拆分样式，更推荐在 HTML 里用带 media 属性的 link 标签引入，或者在构建阶段把这些文件合并成一个样式表，减少运行时发现链路。

## 十、面试真题作答与追问

回到面试题，常见的两道题分别是「CSS 引入方式有哪些」和「link 与 @import 有什么区别」。

第一道题可以这样答：CSS 引入方式从书写位置分有三类：外部样式表，通过 link 标签或 @import 指令引入独立的 CSS 文件；内部样式表，写在 HTML 的 style 标签中；行内样式，写在元素的 style 属性里。其中外部样式表的两条路径就是 link 与 @import，二者有若干区别。

第二道题按四点区别作答：第一，link 是 HTML 标签，@import 是 CSS 提供的指令；第二，加载方式上，link 在解析 HTML 时就能被发现，可与页面并行下载，@import 需要等引用它的 CSS 下载并解析之后才知道要加载另一个文件，形成串行加载；第三，兼容性上，link 几乎所有浏览器都支持，@import 是 CSS 2.1 引入的，老浏览器不支持；第四，可操作性上，link 是 DOM 节点，JavaScript 可以动态修改它的 href 等方式实现换肤，@import 不是标签，JavaScript 无法直接操作。

答完四点后补一句结论：从性能优化角度应避免使用 @import，统一用 link 引入样式，因为 @import 会造成串行加载、多个 @import 可能打乱下载顺序，在部分老浏览器中还会引发资源并行下载问题，而 link 并行加载、兼容性好、可被脚本操作。

如果面试官追问「@import 有什么优点吗」，可以答：它能让纯 CSS 文件自我组织依赖，使用方只需要引入一个入口文件，语法上也能配合媒体查询；但这点优雅相比加载性能的损失，在 Web 页面里通常不划算，所以主流建议仍是 link。如果追问「@import 能不能被 JS 动态插入」，可以答：不能直接操作已有的 @import 声明，因为它不是 DOM 节点；可以通过创建 style 标签写入 @import 文本或者用 CSSOM 插入规则，但不推荐用于换肤，换肤应切换 link 的 href。

如果追问「style 标签里写 @import 和 link 比哪个好」，答案同样是 link 更好，因为 link 是 HTML 标签能更早被发现并支持并行下载，也方便被 JavaScript 操作；style 标签里的 @import 同样要等该 style 内容被解析时才发起请求。

## 十一、link 标签的常见写法与工程实践

既然推荐统一使用 link，就需要把 link 的常见写法和工程实践一并梳理清楚，避免只记住结论却不会落地。

最基本的写法是在 head 中写 link rel="stylesheet" href="样式文件路径"。rel 属性说明这个链接资源与当前文档的关系，stylesheet 表示它是样式表；href 指向 CSS 文件地址。如果项目部署在子路径下，href 使用相对路径或者带公共路径前缀的绝对路径，要保证构建后路径正确。

需要按设备条件应用不同样式时，使用 media 属性。例如下面这个页面为主样式表加上打印样式表和移动端断点样式表：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>link 配合 media 属性</title>
  <link rel="stylesheet" href="./css/reset.css">
  <link rel="stylesheet" href="./css/main.css">
  <link rel="stylesheet" href="./css/print.css" media="print">
  <link rel="stylesheet" href="./css/mobile.css" media="screen and (max-width: 767px)">
</head>
<body>
  <main class="page">
    <h1>link 标签按条件引入样式</h1>
  </main>
</body>
</html>
```

reset.css 放在最前，用来重置默认样式；main.css 随后覆盖业务样式，源码顺序决定后面的规则可以在同等权重时覆盖前面的规则；print.css 只在打印时生效；mobile.css 只在屏幕宽度小于 768px 时生效。所有 link 都在 HTML 解析阶段被浏览器发现，可以尽早开始资源请求，这与用 @import 把条件样式藏在 CSS 文件里的做法相比更利于加载调度。

在真实工程里，推荐的样式组织方式有三条。第一条，入口 HTML 只通过 link 引入构建后的样式文件，开发阶段样式的拆分交给打包工具在构建时合并和压缩，由工具生成带内容哈希的文件名便于缓存控制。第二条，如果确实要拆出按条件加载的样式，比如打印样式、超大屏样式，优先用带 media 属性的 link 标签，让浏览器在 HTML 解析阶段就能识别。第三条，只有在编写纯 CSS 分发的库时，才考虑用 @import 组织内部模块，因为使用方可能只希望引入一个入口文件；即便这样，也要在文档里说明 @import 会串行加载，生产环境推荐使用方改为 link 或者构建工具合并。

另外要注意 link 的数量控制。虽然 link 可以并行加载，但每个外部样式文件都会产生一次网络请求和一轮解析，文件过多会增加连接开销和渲染计算。实际项目通常会在构建阶段把业务样式合并成一个或少数几个文件，再配合关键 CSS 内联来优化首屏。这与「避免 @import」并不矛盾：减少文件数量和避免串行发现是两件互相配合的事情。

## 十二、在开发者工具里观察两种加载差异

理论讲完，最好的验证方式是亲手打开浏览器开发者工具的 Network 面板观察加载瀑布图。准备两个页面，一个用 link 并行引入三个 CSS 文件，另一个只用一个 link 引入入口文件，入口文件里再通过 @import 串起另外两个文件。

第一个页面写成这样：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>link 并行版本</title>
  <link rel="stylesheet" href="./a.css">
  <link rel="stylesheet" href="./b.css">
  <link rel="stylesheet" href="./c.css">
</head>
<body>
  <p>三个 link 标签并行加载</p>
</body>
</html>
```

第二个页面只引入入口文件：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>@import 串行版本</title>
  <link rel="stylesheet" href="./entry.css">
</head>
<body>
  <p>由 entry.css 通过 @import 引入其余文件</p>
</body>
</html>
```

其中 entry.css 的内容是：

```css
@import url("./a.css");
@import url("./b.css");
@import url("./c.css");

.entry {
  color: #333;
}
```

打开 Network 面板并勾选 Disable cache 禁用缓存，刷新第一个页面，可以看到 a.css、b.css、c.css 三个请求几乎同时发起，瀑布图中的请求条水平重叠，说明浏览器尽早发现了它们并并行下载。刷新第二个页面，会看到 entry.css 先发起请求，等它下载完成并进入解析阶段后，a.css、b.css、c.css 的请求才紧接着出现，形成明显的串行链条。

如果这时候网络较慢或者文件较大，串行链条的代价会被放大，样式就绪时间比并行版本更晚，首屏内容可能因为等待样式计算而延迟绘制。这个实验能让你在面试时用自己的话把原理讲出来，而不是只背一句「@import 是串行的」。

还需要理解一下为什么浏览器不能提前发现 @import。在解析 entry.css 之前，浏览器并不知道 entry.css 里面写了什么，自然不知道它还会引用其他样式文件。只有 HTML 中的 link 标签是直接写在标记里的，预加载扫描器才能提前看到。这也解释了为什么 CSS 中引用背景图片等资源同样要等 CSS 下载解析，而 HTML 中的 img 标签可以被更早发现，本质都是资源引用写在什么地方决定了发现时机。

## 常见坑

- 把 @import 写在 CSS 文件中间或者末尾，导致浏览器忽略该指令，引用的样式完全没有加载。规则是 @import 必须位于样式表顶部，只有 @charset 等少数规则可以在它之前。
- 把 @import 和 link 的加载顺序都理解成并行。link 在 HTML 中被发现得早，多个 link 可以并行下载；@import 必须等外层 CSS 下载解析后才被发现，天然多一层串行。
- 认为 @import 是 HTML 标签，或者能在 Elements 面板里看到对应节点。它是 CSS 指令，不是 DOM 元素，所以 JavaScript 不能像操作 link 那样操作它。
- 混淆 CSS 引入方式的叫法。外联、内联、嵌入这些术语在不同教材里含义不完全一致，答题时直接按外部 CSS 文件、style 标签、元素 style 属性三种位置描述最清楚。
- 认为 @import 的兼容性和 link 一样好。@import 是 CSS 2.1 引入的机制，老浏览器支持不如 link，而且它不能通过 DOM API 直接切换，换肤场景只能用 link。
- 把媒体查询能力当成 @import 的优势。link 也可以通过 media 属性指定媒体条件，@import 只是同样支持该语法，并不因此获得加载性能优势。
- 多层嵌套 @import，比如入口引 theme、theme 再引 base、base 再引 reset，导致发现链路越来越长，首屏样式加载变慢，排查也更困难。

## 面试官会问什么

**问：CSS 引入样式有哪些方式？**

答：从样式书写位置分三类：外部样式表，样式写在独立 CSS 文件中，通过 HTML 的 link 标签或 CSS 的 @import 指令引入；内部样式表，样式写在 HTML 的 style 标签内，作用于当前页面；行内样式，样式写在元素的 style 属性上，只作用于该元素。日常项目里推荐使用外部样式表加 link 的方式。

**问：link 和 @import 有什么区别？**

答：主要有四点。第一，link 是 HTML 标签，@import 是 CSS 提供的指令。第二，link 在解析 HTML 时就能被发现，可以与页面并行下载；@import 需要先下载并解析引用它的 CSS，才知道要加载目标文件，属于串行加载。第三，link 兼容性好，几乎所有浏览器都支持；@import 是 CSS 2.1 引入的，老浏览器兼容性较差。第四，link 是 DOM 节点，JavaScript 可以修改它的 href 实现动态换肤；@import 不是标签，无法被 JavaScript 直接操作。

**问：@import 怎么使用？支持媒体查询吗？**

答：@import 可以写在 style 标签内，也可以写在 CSS 文件内，写法是 @import url("./index.css");。它必须出现在样式表顶部、所有普通规则之前，否则会被忽略。它支持媒体查询，例如 @import url("./print.css") print; 只在打印时应用，@import url("./mob.css") screen and (max-width: 768px); 只在屏幕宽度不超过 768 像素时应用。

**问：为什么性能优化时建议避免 @import？**

答：因为 @import 的发现依赖引用它的 CSS 先下载并解析，形成串行加载，会推迟样式就绪时间；多个 @import 还可能导致下载顺序紊乱，在老版本浏览器里可能打乱资源并行下载；同时它兼容性和可操作性不如 link。相比之下 link 是 HTML 标签，能更早被发现并行下载，兼容性好，还能被 JavaScript 动态操作，所以应统一使用 link。

**问：如果要用 JavaScript 实现换肤，应该怎么写？**

答：用 link 标签引入主题样式，并给它一个 id 或 class 方便获取，然后通过 JavaScript 修改这个 link 元素的 href 属性指向另一套主题文件。因为 link 是 DOM 节点，浏览器会按新的 href 加载并应用样式；@import 不是标签，无法通过 DOM 直接修改，所以换肤必须依赖 link 或者动态创建 style 标签，推荐用 link。

**问：@import 有没有存在的意义？**

答：有。它可以让纯 CSS 文件自己组织依赖，比如一个样式库暴露一个入口文件，内部通过 @import 引入各模块，使用方只需引入一个文件；它也可以配合媒体查询。但它的加载链路是串行的，还会影响下载顺序，所以对首屏性能敏感的页面应当避免，改用构建工具合并或者用 link 直接引入。

## 总结

这篇的主线是 CSS 引入样式的三种位置与 link、@import 的四点区别。引入方式分为外部样式表、内部 style 标签、行内 style 属性；外部样式表有 link 和 @import 两条路。@import 的写法有两种位置：style 标签内和 CSS 文件内，必须放在样式表顶部，并且支持附加媒体查询条件。

四点区别分别是：link 是 HTML 标签，@import 是 CSS 指令；link 并行发现加载，@import 串行发现加载；link 兼容性更好，@import 是 CSS 2.1 引入的；link 是 DOM 节点可被 JavaScript 操作实现换肤，@import 不能被 DOM 直接操作。

性能结论只有一句：避免使用 @import，统一用 link。原因是 @import 串行加载会拖慢样式发现，多个 @import 可能打乱下载顺序，兼容性和可操作性也处于劣势。面试时把四点区别按标签属性、加载时机、兼容性、脚本操作顺序说出来，再补上性能结论和 @import 的媒体查询用法，就能答得完整且有条理。

---

⬅️ 上一篇：[CSS 层叠与继承：!important、权重记分法与继承关键字](/2026/12/05/duiyi/1674-interview-m02-008/) ｜ 下一篇：[CSS3 calc() 函数：混合单位运算与绝对定位居中](/2026/12/05/duiyi/1676-interview-m02-010/) ➡️ ｜ 返回模块 ｜ 所属合集
