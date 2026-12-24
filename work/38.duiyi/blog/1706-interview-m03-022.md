---
disableNunjucks: true
title: "DOM 尺寸与位置：client、offset、scroll 与事件坐标"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# DOM 尺寸与位置：client、offset、scroll 与事件坐标

> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 26 分钟

DOM 尺寸和位置相关的属性又多又像，clientWidth 和 offsetWidth 差在哪、clientTop 为什么不是距离、scrollHeight 为什么赋值无效、event 对象上四组坐标各自相对谁，这些问题面试官一问一个准。本篇按「只读五组、可读写两组、event 四组坐标」三层分组，用一个具体的测试盒子把每个数字算出来，再逐项对比参考系，帮你把这堆 API 变成几条能复述的规律。

## 你将学到

- 一个可复现的测试盒子如何设置边框、内边距、外边距与定位
- 只读五组属性每一组到底量的是哪一段尺寸
- `clientWidth` 与 `offsetWidth` 为什么差出两倍 border
- `clientTop` 名字叫 top 却读的是边框厚度
- `offsetParent`、`offsetLeft`、`offsetTop` 的参考对象与计算方式
- `scrollWidth/Height` 与 `scrollTop/Left` 的只读、可读写边界
- 回到顶部为什么只能设 `scrollTop = 0`，设 `scrollHeight` 为什么没用
- `event` 对象 client、screen、offset、page 四类坐标的参考点差异

## 一、先搭一个可复现的测试盒子

尺寸和位置这类属性，光背定义很容易混。最好的办法是先准备一个尺寸已知的盒子，把值一个个打印出来对照。测试盒子需要固定几张牌：宽高、边框、内边距、外边距，再加一个绝对定位的子元素用来测 offsetParent。

```css
body {
  margin: 0;
  padding: 20px;
}

#container {
  width: 200px;
  height: 200px;
  border: 5px solid #333;
  padding: 10px;
  margin: 20px;
  box-sizing: content-box;
  position: relative;
}

#item {
  width: 100px;
  height: 100px;
  background: #1677ff;
  position: absolute;
  left: 100px;
  top: 100px;
}
```

```html
<div id="container">
  <div id="item"></div>
</div>
```

先把盒子的尺寸拆开。`box-sizing: content-box` 表示 CSS 里写的 `width: 200px` 只约束内容区宽度，内边距和边框往外加。于是这个盒子的各层尺寸从里到外是：

```text
内容区 content：200 × 200
内边距 padding：上下左右各 10
边框 border：上下左右各 5
外边距 margin：上下左右各 20
```

最终视觉上占据的空间宽度是 200 加左右 padding 20 加左右 border 10 等于 230，外边距 20 不算在盒子自身尺寸里，它只是把盒子推离其他元素。记住这张分层图，后面的 220、230、5 就都有来源，不用死背。

接下来把 CSS 和 HTML 放进页面，在脚本里依次读取五组只读属性，再对照输出理解每一组包住了哪几层。

## 二、clientWidth 与 clientHeight：内容加内边距

第一组是 `clientWidth` 和 `clientHeight`。它们量的是**元素内部的可视区域**，从内边距的外沿算到另一侧内边距的外沿，也就是 content 加 padding，不包含 border，也不包含 margin。

```js
const container = document.getElementById("container");

console.log(container.clientWidth);
console.log(container.clientHeight);
```

按测试盒的尺寸计算：content 宽 200，左右 padding 各 10，得到 `200 + 10 + 10 = 220`。高度同理也是 220。所以输出是 220 和 220。

| 属性 | 包含层 | 计算公式 | 测试值 |
|---|---|---|---|
| `clientWidth` | content + padding | 200 + 2 × 10 | 220 |
| `clientHeight` | content + padding | 200 + 2 × 10 | 220 |

有几个边界需要知道。第一，`clientWidth` 不包含滚动条宽度。如果元素设置了 overflow 滚动且出现了经典非覆盖式滚动条，浏览器会把内容区再减去滚动条占用的宽度，`clientWidth` 会变小。第二，它不包含 border，所以边框再粗也不影响 client 系。第三，它不包含 margin，margin 始终在所有尺寸属性的统计之外。第四，元素的 padding 和 border 是按左右、上下分别算的，因为页面默认是水平书写模式，如果写作模式改变，left/right 对应的是 inline 方向，量取方式依然是取 padding 盒的宽高。

`clientWidth` 最常见的用途就是判断元素可视区域宽度，比如拖拽分组布局、计算弹窗内容宽度、判断是否出现横向溢出等。它读出来的是 CSS 像素数值，不是带 px 的字符串，可以放心参与算术运算。

## 三、offsetWidth 与 offsetHeight：在 client 基础上加边框

第二组是 `offsetWidth` 和 `offsetHeight`。它们量的是元素的**边框盒尺寸**，也就是 content 加 padding 再加 border。

```js
console.log(container.offsetWidth);
console.log(container.offsetHeight);
```

在测试盒里，content 200 加左右 padding 20，再加左右 border 5 乘 2 等于 230。高度同样是 `200 + 20 + 10 = 230`。输出 230 和 230。

两个属性放在一起看最清楚：

```js
console.log(container.clientWidth, container.offsetWidth);
console.log(container.clientHeight, container.offsetHeight);
```

第一行输出 `220 230`，差值 10 正好是左右两条边框各 5。第二行同样输出 `220 230`。所以有一个很好用的关系：**在不考虑滚动条占位、边框四边均匀的情况下，offsetWidth 等于 clientWidth 加左右边框宽度。** 如果左右边框厚度不同，差值就是 `border-left-width + border-right-width`。

注意 `offsetWidth/Height` 仍然不包含 margin。很多人做元素居中或者拖拽时想用 offsetWidth 当元素占用的全部空间，结果忘了外面的 margin，对齐总会差一点，这时应该把 margin 单独拿出来，或者改用 getBoundingClientRect 来算视觉外框。

另外 offsetWidth 和 clientWidth 读出来的都是浏览器取整后的数值，不是带单位的字符串，可以直接和其他数字相减比较。

## 四、clientTop 与 clientLeft：读的是边框厚度

第三组只有两个属性：`clientTop` 和 `clientLeft`。名字里带 top 和 left，很容易让人以为它们是元素距离页面左边或顶部的偏移量，但完全不是。它们读的是**元素上边框和左边框的厚度**。

```js
console.log(container.clientTop);
console.log(container.clientLeft);
```

测试盒四边都是 5 像素实线边框，所以两个都输出 5。如果只设置了上边框 5 像素、左边框 2 像素，那么 `clientTop` 就是 5，`clientLeft` 就是 2。如果边框为 0，两个属性都返回 0。

为什么边框厚度会起名叫 clientTop？因为 client 系描述的是内边距盒子，内边距盒子的上边缘相对于元素边框盒的上边缘，隔开的正好是上边框的厚度，左边同理。浏览器相当于把边框盒和内边距盒这两个盒子左上角的差值暴露了出来。

这个属性最常见的坑是把它当成定位距离用。如果你要取元素距离父级顶部的位置，用的是 `offsetTop` 或 `offsetParent` 配合计算，不是 `clientTop`。在真实项目里排查位置偏差时，看到 clientTop 输出 5 就要意识到这是边框，不是你期望的 20、30 之类的偏移。

顺带记一句，right、bottom 方向没有对应的 clientRight、clientBottom，因为内边距盒子只在上边和左边跟边框盒错开一个边框厚度，右边和底边的关系可以由总尺寸推算。

## 五、offsetParent：最近的定位祖先

第四组是 `offsetParent` 以及配套的 `offsetLeft`、`offsetTop`。先看 `offsetParent`，它返回的是**离当前元素最近、且已经定位了的祖先元素**。

所谓定位了，指祖先元素的 `position` 不是 `static`，常见的有 `relative`、`absolute`、`fixed`、`sticky`。默认情况下每个元素的 position 都是 static，不会成为 offsetParent。

测试盒里 `#container` 设置了 `position: relative`，`#item` 是它的子元素，所以 `item.offsetParent` 就是 container：

```js
const item = document.getElementById("item");

console.log(item.offsetParent.id);
```

输出 `container`。如果 container 没有写 position relative，那么 item 会继续往上找，找不到定位祖先时 offsetParent 通常是 body（严格来说 html/body 及浏览器差异有细节，但在常规页面里可以认为落到 body）。如果往上某一层设置了 position absolute，那么离它最近的那一个定位祖先成为 offsetParent，不会继续找到更外层。

还有两个特殊情况需要知道。第一，元素的祖先里有 display: none 时，元素没有渲染，offsetParent 返回 null。第二，position: fixed 的元素通常没有相对某个祖先定位，它的 offsetParent 也返回 null，位置描述基于视口。面试里问到 offsetParent 返回 null 的情况，答这三点基本完整。

## 六、offsetLeft 与 offsetTop：到定位祖先的距离

知道了 offsetParent，`offsetLeft` 和 `offsetTop` 的意义就清楚了：**元素左边框到 offsetParent 左内边距边缘的距离，以及上边框到 offsetParent 上内边距边缘的距离。**

```js
console.log(item.offsetLeft);
console.log(item.offsetTop);
```

测试盒里 item 设置了 `position: absolute; left: 100px; top: 100px;`，它相对 container 的 padding box 定位。container 本身有 5 像素边框，位于 padding 外侧，绝对定位的参考基点从 padding 边缘开始算起，所以 item 的左边框到 container 内边距左边缘的距离正好是 100，上边也是 100。

| 属性 | 相对于谁 | 测试值 |
|---|---|---|
| `item.offsetParent` | 最近定位祖先 | container |
| `item.offsetLeft` | offsetParent 的左内边距边缘 | 100 |
| `item.offsetTop` | offsetParent 的上内边距边缘 | 100 |

这里有两个容易混的点。第一，如果 container 的边框宽 5 像素，item 左边到 container 外边沿的距离是 100 加 5 等于 105，但 `offsetLeft` 读到的仍然是 100，因为它的量取起点是 padding 盒而不是边框外沿。第二，margin 无论是在 element 自身还是在 offsetParent 上，都不会被算进 offsetLeft/offsetTop，它影响的是布局位置，而 offsetLeft 是布局完成后的相对距离。

面试里常见的问法是「怎么获取元素相对页面的位置」。只靠 offsetLeft、offsetTop 取到的是相对 offsetParent 的，要一路累加各级 offsetParent 的 offsetLeft/offsetTop，直到 body 或者没有 offsetParent 为止。如果只是判断元素在哪个定位容器里，直接用 offsetLeft 配 offsetParent 就够了。

## 七、scrollWidth 与 scrollHeight：内容的实际宽高

第五组是 `scrollWidth` 和 `scrollHeight`，量的是元素**内部内容的实际宽高**，包含因溢出而不可见的部分，包含 padding，但不包含 border 和滚动条。

什么时候它和 client 系相等？内容没有超出时，`scrollWidth` 和 `scrollHeight` 就等于 `clientWidth` 和 `clientHeight`。测试盒刚加载时内容只有那个绝对定位的 item，没有把容器撑大，所以读出来也是 220：

```js
console.log(container.scrollWidth, container.scrollHeight);
```

为了让内容溢出，往容器里追加一个高挑的填充元素，然后开启滚动：

```js
const filler = document.createElement("div");
filler.className = "filler";
container.appendChild(filler);
container.style.overflow = "auto";

console.log(container.scrollWidth, container.scrollHeight);
console.log(container.clientHeight);
```

```css
.filler {
  width: 200px;
  height: 726px;
  background: #f0f5ff;
}
```

填充元素高 726，加上容器上下 padding 各 10，内容总高是 `726 + 10 + 10 = 746`。宽度方向填充块宽度 200 恰好等于内容区宽度，没有横向溢出，所以 `scrollWidth` 还是 220，`scrollHeight` 变成 746。`clientHeight` 不随内容变多而变化，仍然是 220。

| 状态 | clientHeight | scrollHeight | 说明 |
|---|---|---|---|
| 无填充块 | 220 | 220 | 内容未溢出，scroll 等于 client |
| 有 726px 填充块 | 220 | 746 | 内容溢出，scrollHeight 量全部内容 |

这个对比解释了一句话：**scrollHeight 是内容的账本，clientHeight 是窗口的账本。** 内容再多，窗口高度不变；内容不够，两个账本相等。

scrollWidth 也是同样的道理，如果里面放一个宽度 600 的不换行文本或者 600 宽的块，scrollWidth 会变成 600 加左右 padding，而 clientWidth 保持 220。做横向滚动条、轮播判断或者检测文本是否溢出时，比较 `scrollWidth` 和 `clientWidth` 就是标准做法。例如判断横向是否溢出可以写 `container.scrollWidth > container.clientWidth`。

## 八、只读五组总结：按测量范围对照

到这里只读五组全部读完了，用一张表统一看它们的测量范围和测试值：

| 组别 | 属性 | 量的是什么 | 测试值 |
|---|---|---|---|
| 一 | `clientWidth/clientHeight` | content + padding | 220 |
| 二 | `offsetWidth/offsetHeight` | content + padding + border | 230 |
| 三 | `clientTop/clientLeft` | 上边框、左边框的厚度 | 5 |
| 四 | `offsetParent` | 最近的定位祖先元素 | container |
| 四 | `offsetLeft/offsetTop` | 到 offsetParent 左上内边距边缘的距离 | 100 |
| 五 | `scrollWidth/scrollHeight` | 内容实际宽高，溢出时包含不可见部分 | 220（未溢出）/ 746（溢出） |

记忆时按范围从内到外用一句话串起来：client 量到边框内侧，offset 量到边框外侧，clientTop/Left 是被跨过去的那道边框，offsetParent 与 offsetLeft/Top 描述元素相对定位祖先的位置，scroll 系则看内容有没有撑满可视区。

一个共同点是这五组全部都是**只读属性**。试图给它们赋值不会有任何视觉效果，有的会静默失败，在严格模式下某些属性会直接抛错。它们只在浏览器完成布局后由引擎计算出来，前端只能读不能写。

## 九、可读写第一组：scrollTop 与 scrollLeft

只读五组说完，接着是两组可读写属性。第一组是 `scrollTop` 和 `scrollLeft`，表示**元素内部内容被卷起的高度和宽度**，也就是已经滚出可视区、藏在上面或左边的那部分距离。

给容器加上滚动事件，滚动时打印当前值：

```js
container.addEventListener("scroll", () => {
  console.log(container.scrollTop, container.scrollLeft);
});
```

没有滚动时 `scrollTop` 是 0。往下滚动，数值从 0 开始递增；滚到底时达到最大值。最大值等于内容总高减去可视区高度：`scrollHeight - clientHeight = 746 - 220 = 526`。所以底部时 scrollTop 就是 526，再继续滚也不会超过它。往回滚，数值逐步减小，回到顶部又变成 0。如果设置了 `container.scrollTop = 100`，页面会直接滚到距离顶部 100 的位置，这个属性既读得出也写得进。

`scrollLeft` 是同理的横向版本，只有存在横向溢出时才有非零值。

不要把它和前面的 scrollHeight 搞混：scrollHeight 是内容总共多高，只读；scrollTop 是当前卷起来多少，可读写。两者一个是总量，一个是位置。

## 十、回到顶部：为什么设 scrollHeight 无效

课堂上讲过一个真实的弯路。做「回到顶部」按钮时，很自然地想，既然 scrollHeight 是内容高度，那把 `scrollHeight = 0` 设一下不就把内容高度归零了吗？于是写下类似 `container.scrollHeight = 0` 的代码，结果页面纹丝不动，调了半天看不出问题出在哪。

原因很直接：**scrollHeight 是只读属性，没有 setter。** 浏览器计算它，不接受外部赋值，在非严格模式下赋值会被静默忽略，在严格模式下给只读访问器赋值可能抛出 TypeError。所以不管你写 0 还是别的值都不会有效果。

正确的回到顶部只有一行，设置可以把内容卷起来的位置：

```js
container.scrollTop = 0;
```

配合按钮的写法：

```js
document.getElementById("backTop").addEventListener("click", () => {
  container.scrollTop = 0;
});
```

滚动位置变成 0，内容自然滚回顶部。想加平滑动画可以用 `scrollTo` 方法传行为参数：

```js
container.scrollTo({
  top: 0,
  behavior: "smooth",
});
```

这个例子就是本篇强调「先分清只读和可读写」的原因。面试官问「回到顶部怎么实现」，标准回答是操作滚动容器的 scrollTop 或者调用 scrollTo，如果你答 set scrollHeight 为 0 就会被当场指出错误。排查类似问题时也先问一句：这个属性是只看结果的，还是能控制行为的。

## 十一、可读写第二组：dom.style 的行内样式

第二组可读写不是单个浏览器尺寸属性，而是元素上的 `style` 对象。通过 `dom.style.xxx` 可以读取和修改**写在行内 style 属性上的样式**。

```html
<div id="sizeBox" style="width: 400px; height: 100px; background: #eee;">
  行内样式盒子
</div>
```

```js
const box = document.getElementById("sizeBox");

console.log(box.style.width);
box.style.width = "300px";
console.log(box.style.width);
console.log(box.style.height);
```

输出依次是 `400px`、`300px`、`100px`。注意读出来的是带单位的字符串，不是数字，如果要做计算需要先 `parseFloat` 或者用其他方式获取布局尺寸。设置时也必须带单位，写 `box.style.width = 300` 是无效的，不会报错但样式不会更新，因为对于长度属性只有 0 可以省略单位，300 没有单位浏览器无法解析。

还有两点边界。第一，`box.style.width` 只反映内联样式，也就是 HTML `style` 属性或者 JS 直接赋给 style 的属性值。如果宽度是写在外部 CSS 样式表里的，`el.style.width` 读到的是空字符串，哪怕页面里盒子确实有宽度。要读最终计算生效的样式得用 `window.getComputedStyle(box).width`。第二，通过 style 设置的样式优先级是行内优先级，高于普通选择器，改完立刻影响布局，之后再用 offsetWidth、clientWidth 就能读到更新后的尺寸。

所以可读写两组可以类比理解：scrollTop 改的是滚动位置，dom.style 改的是行内样式，它们都直接影响浏览器布局或滚动状态，而只读的属性只能反映状态。

## 十二、event 对象四组坐标总览

元素位置说完了，再看鼠标事件对象上的坐标。事件触发时浏览器自动把 event 传给回调，这个对象上有多组坐标属性，非常容易问混。一共四组，每组的区别只有一个：**参考原点不一样。**

| 坐标组 | 参考原点 | 是否受页面滚动影响 |
|---|---|---|
| `clientX/clientY` | 浏览器可视区左上角 | 滚动后同一内容点坐标变化 |
| `screenX/screenY` | 电脑屏幕左上角 | 不随页面滚动变化，随窗口位置变化 |
| `offsetX/offsetY` | 事件源元素的左上内边距边 | 相对元素自身 |
| `pageX/pageY` | 整个文档页面左上角 | 含卷起距离，滚动后数值更大 |

先用一段监听代码把四组同时印出来：

```js
document.addEventListener("click", (event) => {
  console.log("client", event.clientX, event.clientY);
  console.log("screen", event.screenX, event.screenY);
  console.log("offset", event.offsetX, event.offsetY);
  console.log("page", event.pageX, event.pageY);
});
```

在页面任意位置点一下，会看到四行数值。接下来逐个拆开参考点。

## 十三、clientX 与 clientY：相对浏览器可视区

`clientX` 和 `clientY` 是相对浏览器**可视区域左上角**的坐标。可视区就是你现在能看到网页的那块窗口区域，不包括浏览器地址栏、工具栏，也不是整个屏幕。

想象在页面左上角放一个坐标原点，水平向右是 x 轴，垂直向下是 y 轴。鼠标点到哪里，`clientX` 就是鼠标到可视区左边界的距离，`clientY` 是到可视区上边界的距离。

```js
document.addEventListener("mousemove", (event) => {
  console.log(event.clientX, event.clientY);
});
```

页面滚动后，同样一段内容在屏幕上的位置变了，鼠标指向同一段文字时读到的 clientY 也跟着变，因为它只关心此刻鼠标在可视区里的位置。所以 `clientX/clientY` 是点击反馈、悬浮提示定位中最常用的坐标组，尤其是需要把元素固定在视口时。

## 十四、screenX 与 screenY：相对电脑屏幕

`screenX` 和 `screenY` 是相对**整个电脑屏幕左上角**的坐标。和 client 系的区别在把浏览器窗口挪动一下就会非常明显。

把浏览器窗口往右拖 100 像素，再点页面里同一个位置：可视区相对于页面的位置没变，`clientX` 读到的还是原来的值；但鼠标相对于屏幕的位置往右挪了，`screenX` 会变大。同样，把窗口往下拖，`screenY` 变大，`clientY` 不变。

**同一个点，client 只算到浏览器可视区边缘的距离，screen 要一路算到屏幕边缘。**

```js
document.addEventListener("click", (event) => {
  console.log("视口内:", event.clientX, event.clientY);
  console.log("屏幕内:", event.screenX, event.screenY);
});
```

多显示器环境下，screen 坐标还可能因为屏幕排列出现负数或超过单个屏幕宽度的值，实际业务里用它做跨窗口、弹窗定位或者多屏拖拽时要注意这一点。一般页面交互优先用 client 系。

## 十五、offsetX 与 offsetY：相对事件源元素

`offsetX` 和 `offsetY` 是相对**事件源元素自身左上角内边距边缘**的坐标。事件源元素就是触发事件的那个元素，也就是 `event.target`。

如果给一个没有边框的 100×100 蓝色方块绑点击事件，点它的左上角，`offsetX` 和 `offsetY` 都接近 0；点中心就是 50 和 50；点右下角接近 100。

```js
const item = document.getElementById("item");

item.addEventListener("click", (event) => {
  console.log(event.offsetX, event.offsetY);
  console.log(event.target.id);
});
```

有一点很关键：如果事件绑在父元素上，用户点的是父元素里的子元素，事件冒泡到父元素时 `event.offsetX` 仍然是相对**真正的 target 子元素**计算的，不是相对绑定监听的那个父元素。与此同时 `event.currentTarget` 才是绑定监听的元素。所以做画板、拖拽手柄、自定义滚动条时，取相对于元素的位置要用 offsetX 或者用 clientX 减去元素左上角位置，不能把父元素坐标和 offsetX 混着用。

## 十六、pageX 与 pageY：相对整个文档页面

`pageX` 和 `pageY` 是相对**整个文档页面左上角**的坐标。页面没有滚动条时，文档顶部和可视区顶部重合，所以 `pageX` 就等于 `clientX`，`pageY` 就等于 `clientY`。

一旦页面往下滚动了，坐标就分家了。课程演示里让 body 撑到 5000px，页面往下滚动一段之后再点击，读到 `clientY` 是 4，`pageY` 却是 152。多出来的 148 就是页面被卷上去的高度，也就是说：

```text
无滚动时：pageY = clientY
有滚动时：pageY = clientY + 页面垂直滚动距离
```

垂直滚动距离可以通过 `window.scrollY` 获取，所以用现代 API 也能转换：

```js
document.addEventListener("click", (event) => {
  console.log(event.clientY, window.scrollY, event.pageY);
  console.log(event.pageY === event.clientY + window.scrollY);
});
```

这段可以验证 `pageY` 与 `clientY + scrollY` 的关系。微信小程序或者老浏览器如果 `event.pageY` 不可用，也常用 `clientY + scrollTop` 自己算，不过浏览器原生事件上 pageY 本身是可用的。

记四个参考点可以连成一句话：**client 看视口，screen 看屏幕，offset 看事件源，page 看整个页面。** 其中 page 比 client 多算了页面滚动的距离，offset 换了参考对象为事件源，screen 换到了操作系统屏幕。

## 十七、把实验拼成完整页面：数值验证表

把前面的 HTML、CSS 和脚本组合进一个页面，运行一遍就能把全部数值对出来。为了保持 clientWidth 不受滚动条影响，先不插入填充块，测完再插入。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>尺寸与位置实验</title>
  <style>
    body {
      margin: 0;
      padding: 20px;
      height: 3000px;
    }
    #container {
      width: 200px;
      height: 200px;
      border: 5px solid #333;
      padding: 10px;
      margin: 20px;
      box-sizing: content-box;
      position: relative;
      overflow: hidden;
    }
    #container.scrollable {
      overflow: auto;
    }
    #item {
      width: 100px;
      height: 100px;
      background: #1677ff;
      position: absolute;
      left: 100px;
      top: 100px;
    }
    .filler {
      width: 200px;
      height: 726px;
      background: #f0f5ff;
    }
    #backTop {
      position: fixed;
      right: 20px;
      bottom: 20px;
    }
  </style>
</head>
<body>
  <div id="container">
    <div id="item"></div>
  </div>
  <button id="backTop">回到顶部</button>
  <script>
    const container = document.getElementById("container");
    const item = document.getElementById("item");

    console.log("client", container.clientWidth, container.clientHeight);
    console.log("offset", container.offsetWidth, container.offsetHeight);
    console.log("clientTop/Left", container.clientTop, container.clientLeft);
    console.log("item offsetParent", item.offsetParent.id);
    console.log("item offsetLeft/Top", item.offsetLeft, item.offsetTop);

    const filler = document.createElement("div");
    filler.className = "filler";
    container.appendChild(filler);
    container.classList.add("scrollable");

    console.log("scroll size", container.scrollWidth, container.scrollHeight);
    console.log("max scrollTop", container.scrollHeight - container.clientHeight);

    container.scrollTop = 100;
    console.log("scrollTop after set", container.scrollTop);

    document.getElementById("backTop").addEventListener("click", () => {
      container.scrollTop = 0;
      console.log("scrollTop after back", container.scrollTop);
    });
  </script>
</body>
</html>
```

运行后控制台输出与预期对照：

| 输出行 | 预期值 | 依据 |
|---|---|---|
| `client` | `220 220` | 200 加左右或上下 padding 各 20 |
| `offset` | `230 230` | client 220 加左右或上下 border 各 10 |
| `clientTop/Left` | `5 5` | 上边框和左边框的厚度 |
| `item offsetParent` | `container` | 最近的定位祖先 |
| `item offsetLeft/Top` | `100 100` | 相对 container 内边距边缘 |
| `scroll size` | `220 746` | 内容高 726 加 padding 20 |
| `max scrollTop` | `526` | 746 减 220 |
| `scrollTop after set` | `100` | 设置后读取为设置值 |
| `scrollTop after back` | `0` | 回到顶部设置为 0 |

如果机器上使用非覆盖式滚动条，开启滚动后 `clientWidth` 可能因为滚动条占位变小约十几像素，但这发生在插入填充块之后，前面的测量已经在无滚动条状态完成，所以表格前五项依然准确。做真实拖拽、分割面板计算时遇到数值偏差，也要优先想到滚动条占位这个因素。

## 十八、只读与可读写分组记忆和速答顺序

把这堆知识压缩成三组，面试时按组展开会比想到哪说到哪清楚得多：

```text
第一组 只读五组尺寸位置
  1. clientWidth/Height：content + padding，不含 border
  2. offsetWidth/Height：client 再加 border
  3. clientTop/Left：上边框、左边框厚度，不是位置
  4. offsetParent / offsetLeft / offsetTop：相对最近定位祖先
  5. scrollWidth/Height：内容实际大小，未溢出等于 client

第二组 可读写两组
  1. scrollTop/Left：被卷起的距离，回到顶部设 scrollTop = 0
  2. dom.style.xxx：读写行内样式，值带单位，只反映行内不反映样式表

第三组 event 四组坐标
  clientX/Y 相对可视区
  screenX/Y 相对屏幕
  offsetX/Y 相对事件源元素
  pageX/Y 相对文档页面，无滚动时等于 client
```

回答顺序上建议先说「这些属性我习惯分成只读、可读写和事件坐标三类」，然后按上面的顺序每组各用一句话点出参考范围或者用途，再举个数值例子。比如被问到 clientWidth 和 offsetWidth 区别，就直接说差在 border：测试盒 content 200、padding 10、border 5，clientWidth 是 220，offsetWidth 是 230。有具体例子支撑，面试官能很快判断你是理解了范围而不是背了词条。

如果面试官继续追问应用，可以补充三个真实用途：拖拽或分割面板用 offsetWidth 和 clientWidth 算可用宽度；判断内容是否溢出用 scrollWidth 对比 clientWidth，scrollHeight 对比 clientHeight；弹窗跟随鼠标用 clientX/clientY 定位视口内元素，而整页悬浮层可能要考虑 pageX/pageY 和滚动量。把 API 和场景对应上，答案就完整了。

## 常见坑

- **把 clientTop 当元素距顶部的距离**：它读的是上边框厚度，距离要用 offsetTop。
- **用 offsetWidth 计算居中或拖拽时忘了 margin**：尺寸类属性都不包含外边距，需要单独算。
- **以为 scrollHeight 可以赋值来归零内容高度**：它是只读属性，赋值无效，回到顶部应该设 scrollTop = 0。
- **把 scrollTop 当只读属性不敢写**：它可读可写，改它就是改变滚动位置。
- **忽略滚动条占位对 clientWidth 的影响**：经典滚动条会占宽，跨系统结果可能差十几像素。
- **以为 style.width 能读到样式表里的宽度**：它只反映行内样式，最终计算值要 getComputedStyle。
- **给 style.width 赋数字不加单位**：`300` 无效，必须 `"300px"` 或 `"0"`。
- **offsetParent 为空时继续访问属性**：display none 或 fixed 元素可能返回 null。
- **把 scrollWidth 和 clientWidth 混着用**：一个看内容总量，一个看可视区域，判断溢出必须两者比较。
- **把 offsetX 当成相对监听元素**：它相对的是事件源 target，绑在父元素上点击子元素时坐标也按子元素算。
- **在页面滚动后把 pageY 和 clientY 当成一样**：pageY 包含滚动距离，滚动越多差距越大。
- **把 screenX 当成页面内位置**：screen 相对整块屏幕，拖动浏览器窗口数值会变。

## 面试官会问什么

**问：clientWidth 和 offsetWidth 的区别是什么？**

答：clientWidth 包含 content 和 padding，不包含 border、margin 和滚动条，描述的是内边距盒子的宽度；offsetWidth 在 clientWidth 的基础上再加上左右边框，描述的是边框盒宽度。比如 content 200、左右 padding 各 10、左右 border 各 5，clientWidth 是 220，offsetWidth 是 230。两者都不包含 margin。

**问：clientTop 和 clientLeft 是什么？为什么名字里有 top 和 left？**

答：它们读的是元素上边框和左边框的厚度，不是位置。因为内边距盒子相对于边框盒子在顶部和左侧错开的距离正好是边框厚度，所以用 clientTop/clientLeft 表示。要读元素相对定位祖先的位置得用 offsetTop/offsetLeft。

**问：offsetParent 是什么？哪些情况下是 null？**

答：offsetParent 是最近的已定位祖先元素，也就是 position 不是 static 的祖先。元素 display: none 没有布局时返回 null；position: fixed 的元素一般也不以某个祖先为偏移参考，offsetParent 通常为 null；此外走到最外层通常落到 body。offsetLeft/offsetTop 就是元素相对它的距离。

**问：scrollHeight 是内容实际高度，那回到顶部为什么不能设 scrollHeight 等于 0？**

答：因为 scrollHeight 是只读属性，浏览器根据布局计算，赋值不会生效，严格模式下还可能报错。回到顶部应该操作可读写的 scrollTop，设为 0 就把滚动位置移回顶部了。滚动到底部则设 scrollTop 为一个足够大的值或者 scrollHeight 减 clientHeight。

**问：scrollTop 的最大值是多少？怎么判断滚动到底了？**

答：最大值是 `scrollHeight - clientHeight`。滚动到底时 scrollTop 就等于这个差值，继续往下滚也停在这个值。判断滚动到底可以比较 `scrollTop + clientHeight >= scrollHeight`，判断是否回到顶部可以看 scrollTop 是否等于 0。

**问：事件对象上的 clientX、pageX、screenX、offsetX 有什么区别？**

答：四者的参考点不同。clientX/clientY 相对浏览器可视区左上角，适合视口内定位；screenX/screenY 相对电脑屏幕左上角，拖动浏览器窗口会变化；offsetX/offsetY 相对事件源元素的内边距边缘，在元素内做交互时方便；pageX/pageY 相对整个文档页面左上角，页面无滚动时与 client 系相等，滚动后要加上滚动的距离。

**问：怎么获取元素在页面里相对文档的位置？**

答：如果元素直接相对某个定位祖先，可以用 offsetLeft 加上每一级 offsetParent 的 offsetLeft 和它们各自的边框宽度一路累加到根。更稳妥简洁的办法是用 getBoundingClientRect 获取相对视口的矩形，再加上 window.scrollX 和 window.scrollY 换算成文档坐标，避免手动累加出错。

**问：怎么判断一个元素内容是否溢出？**

答：比较 scrollHeight 和 clientHeight 判断纵向是否溢出，比较 scrollWidth 和 clientWidth 判断横向是否溢出。scrollHeight 包含内容溢出隐藏在滚动区外的部分和 padding，clientHeight 只算可视区域高度。如果 scrollHeight 大于 clientHeight 就说明纵向有内容被藏起来了。

## 总结

本篇把 DOM 尺寸与位置属性分成了三类。只读五组里，client 系量 content 加 padding，offset 系在此基础上再加 border，clientTop/Left 是边框厚度而不是位置，offsetParent 是最近定位祖先，offsetLeft/Top 是到它的距离，scrollWidth/Height 是内容实际尺寸，未溢出时与 client 系相等。所有只读属性都只能由浏览器计算，不能通过赋值改变。

可读写两组里，scrollTop/scrollLeft 是内容卷起的距离，最大值等于 scrollHeight 减 clientHeight，回到顶部只能设 scrollTop 等于 0 而不能去改只读的 scrollHeight；dom.style 读写行内样式，值必须带单位，并且读不到样式表里的最终计算结果。

事件坐标四组按参考点区分：client 看浏览器可视区，screen 看电脑屏幕，offset 看事件源元素，page 看整个文档页面，无滚动时 page 等于 client，有滚动时 page 多算了一段卷起高度。把这四组参考点和只读、可读写的边界记住，遇到尺寸位置相关的面试题或实际的拖拽、滚动、溢出判断，都能快速定位到正确的属性和算式。

⬅️ 上一篇：[eval](/2026/12/05/duiyi/1705-interview-m03-021/) ｜ 下一篇：[更多知识](/2026/12/05/duiyi/1707-interview-m03-023/) ➡️ ｜ 返回模块 ｜ 所属合集
