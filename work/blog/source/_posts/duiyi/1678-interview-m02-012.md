---
disableNunjucks: true
title: "CSS 过渡与动画：八个属性、关键帧与三类事件"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS 过渡与动画：八个属性、关键帧与三类事件

> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 22 分钟

「CSS3 中 transition 和 animation 分别有哪些属性」「CSS 动画是如何实现的」，这两道题经常连着出现在一面二面里。很多人能说出 transition 有四个属性、animation 多了四个，却说不出为什么 display 不能过渡、delay 为负数会发生什么、animation 和 transition 的事件到底差在哪。这篇按属性逐个拆解，每个属性配一段可以直接在浏览器里跑起来的代码，最后给出一份能直接用来答题的口径。

## 你将学到

- transition 的作用与四个子属性：property、duration、timing-function、delay。
- transition-property 的取值：none、all、指定属性名，以及多属性用逗号分隔的写法。
- timing-function 的五种关键字曲线与贝塞尔曲线的对应关系。
- delay 为负数时的真实含义：从总时长的某个中间时刻开始演示。
- 为什么只有存在中间值的属性才能过渡，display 与 opacity 的对比。
- animation 的两步实现：@keyframes 声明关键帧，animation 属性使用动画。
- animation 的八个属性与三个事件：start、iteration、end，以及 transitionend 的对比。

## 一、transition 是什么：让状态变化变平滑

先看一个不加过渡的例子。一个红色方块悬停时高度从 150px 变成 500px：

```css
.box {
  width: 150px;
  height: 150px;
  background: #e74c3c;
}

.box:hover {
  height: 500px;
}
```

鼠标移上去的瞬间，高度「啪」一下从 150px 跳到 500px，中间没有任何过程。如果希望高度在一秒内一点一点长上去，需要给元素加 transition：

```css
.box {
  width: 150px;
  height: 150px;
  background: #e74c3c;
  transition: all 1s;
}

.box:hover {
  height: 500px;
}
```

现在鼠标悬停时，方块用 1 秒的时间平滑长到 500px，移开时又平滑缩回去。官方文档里用过一个很形象的比喻：transition 就像涂在面包上的黄油，滑顺、渐进，和瞬间切换的「硬切」形成对比。

transition 本身是一个复合属性，它把四个子属性写在一行里简写。`transition: all 1s` 等价于 `transition-property: all; transition-duration: 1s; transition-timing-function: ease; transition-delay: 0s;`。复合写法里出现几个值，就按顺序对应前几个子属性，没写的取默认值。理解这一点，后面的属性顺序就不容易记混。

transition 的触发条件也很重要：它需要属性的值发生变化才会启动。常见变化来源有 hover、focus、类名切换、JS 修改 style，甚至媒体查询命中导致样式变化也可以。如果元素从头到尾都是同一个高度，transition 写得再花哨也不会有任何动画。

## 二、transition 的四个子属性

把复合属性拆开，四个子属性各自的职责如下：

```css
.box {
  transition-property: all;
  transition-duration: 1s;
  transition-timing-function: ease;
  transition-delay: 0s;
}
```

一个个来看。

**transition-property** 决定对哪些属性应用过渡。取值可以是 `none`（不应用任何过渡）、`all`（对所有可过渡属性应用过渡）、或者具体属性名（比如 height、opacity、background-color）。默认值是 all。

**transition-duration** 决定过渡持续多久。单位是秒 s 或毫秒 ms，默认值是 0s，也就是不产生过渡、瞬间变化。当 duration 为 0 时，写其他三个属性也没有可见效果。

**transition-timing-function** 决定过渡过程的速度曲线。默认值是 ease。常用的取值有 linear、ease、ease-in、ease-out、ease-in-out，也可以用 cubic-bezier 函数自定义，甚至用 steps 做逐帧的阶跃过渡。

**transition-delay** 决定过渡开始前等待多久。默认值是 0s，可以写正值延迟开始，也可以写负值，负值比较特殊，第七节单独讲。

四个属性的书写顺序在复合写法里是固定的：property 在前，duration 紧跟，第三位是 timing-function，第四位是 delay。如果只写一个时间值，比如 `transition: height 1s`，那这个时间值会被识别为 duration，delay 保持默认的 0s。要同时写时长和延迟，两个时间值里第一个是 duration，第二个是 delay：

```css
/* duration 是 2s，delay 是 0.5s */
.box {
  transition: opacity 2s 0.5s;
}
```

很多人被复合写法里两个时间值的顺序坑过。记住「先时长、后延迟」就不会错。

## 三、transition-property：property 的取值与精确控制

默认的 all 很方便，但有时候会造成意外的过渡效果。看一个对照实验：

```css
.box {
  width: 100px;
  height: 100px;
  background: #3498db;
  transition: height 1s;
}

.box:hover {
  height: 300px;
  background: #e67e22;
}
```

这个例子里 hover 时同时改了高度和背景色，但 transition 只写了 height。实际效果是：高度用 1 秒平滑过渡，背景色瞬间变成橙色。把 transition 改成 `all 1s`，背景色也会跟着在 1 秒内渐变。

如果想要两个属性各自有独立的速度和时长，可以让 property 用逗号分隔列出多个属性，每个属性分别配自己的时间：

```css
.box {
  transition: height 1s linear, background-color 2s ease-in, opacity 0.5s;
}
```

这段代码的意思是：高度变化用 1 秒匀速，背景色用 2 秒缓入，透明度用 0.5 秒默认缓动。这种写法在 hover 状态同时改变多个属性、又希望它们错开节奏时特别有用。注意如果后面某个属性没写时间值，那它对应的 duration 是 0，过渡不会发生。

property 写 `none` 可以清掉所有过渡，一般用于媒体查询或者减少动画偏好的场景：

```css
@media (prefers-reduced-motion: reduce) {
  * {
    transition-property: none !important;
    animation: none !important;
  }
}
```

这段媒体查询的意思是：当用户在操作系统里设置了「减少动态效果」时，关掉所有过渡和动画。这是一个无障碍实践，面试里提到会是个细腻的加分项。

## 四、transition-timing-function：五种曲线与贝塞尔曲线

timing-function 控制的是过渡过程中的进度变化节奏，也就是「时间到一半时，属性值变了多少」。CSS 预设了五种关键字取值，它们的视觉效果各不相同：

| 取值 | 速度变化 | 别名与用途 |
|---|---|---|
| linear | 速度始终不变，匀速 | 匀速运动、进度条 |
| ease | 慢起步，中间变快，结尾放慢 | 默认值，通用 |
| ease-in | 从慢到快，加速结束 | 进场、淡入 |
| ease-out | 从快到慢，减速结束 | 退场、淡出 |
| ease-in-out | 慢开始，中间加速，慢结束 | 往返运动、循环动画 |

这五个关键字其实都是 cubic-bezier 的简写。ease 对应 `cubic-bezier(0.25, 0.1, 0.25, 1)`，linear 对应 `cubic-bezier(0, 0, 1, 1)`，ease-in 对应 `cubic-bezier(0.42, 0, 1, 1)`，ease-out 对应 `cubic-bezier(0, 0, 0.58, 1)`，ease-in-out 对应 `cubic-bezier(0.42, 0, 0.58, 1)`。理解贝塞尔曲线之后，就可以自己调出回弹、过冲之类的效果：

```css
.card {
  transition: transform 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55);
}

.card:hover {
  transform: scale(1.1);
}
```

上面这条曲线里第二个参数是负数，会让进度先冲过头一点再弹回来，产生「弹一下」的效果。cubic-bezier 的四个参数分别对应曲线起点和终点的两对控制点坐标，x 坐标必须落在 0 到 1 之间，y 坐标可以超出这个范围，这就是回弹效果的来源。

还有一个取值是 `steps(n, jump-start | jump-end | jump-none | jump-both)`，它把过渡切成 n 个离散阶段，不做连续插值。这种阶跃曲线最典型的用途是做逐帧动画，比如把一张雪碧图切成十几帧依次显示：

```css
.sprite {
  width: 100px;
  height: 100px;
  background-image: url("frames.png");
  background-position: 0 0;
  transition: background-position 1s steps(10, jump-end);
}

.box:hover .sprite {
  background-position: -1000px 0;
}
```

steps 让背景位移按 10 个离散位置跳变，看起来就像精灵图的每一帧依次播放。这也是「CSS3 动画能做类似 Flash 动画」的一个具体体现。

## 五、transition-delay 为负数时的含义

delay 为正值时很好理解：等一会儿再开始。写成负数时，很多人会以为是「提前开始」或者「无效」，其实它的含义是：从整个过渡时间线的中间某个位置开始。

比如总时长 5 秒，delay 写 -2 秒，等价于把时间轴整体往前挪 2 秒，过渡直接从原本第 2 秒后的状态开始演示，观众看到的是后 3 秒的过程：

```css
.box {
  width: 100px;
  height: 100px;
  background: #9b59b6;
  transition: width 5s linear -2s;
}

.box:hover {
  width: 600px;
}
```

鼠标悬停时，宽度不会从 100px 开始慢慢变，而是从大约 300px 左右的位置开始往后过渡，因为相当于跳过前 2 秒。实际效果是「反应更快，但动画变短了」。

这个特性有两个实用场景。第一个是让多个元素的过渡错开入场顺序：给不同的 delay 负值，它们会在同一时刻开始但处于不同的进度阶段。第二个是让循环过渡在页面加载时就处于连续状态，不会出现第一轮空等。比如一组一直缓慢飘动的背景粒子，每个粒子设 `transition: transform 4s ease-in-out -2s infinite`，加载瞬间它们就已经分布在不同相位上，不会整齐划一地一起动。

面试里问到 delay 能不能为负，答「可以，负值表示过渡直接从总时长的某个中间时刻开始，相当于跳过前面的部分」，再补一句使用场景就够了。

## 六、只有存在中间值的属性才能过渡

这是 transition 里最核心的一条原理，也是面试官最爱追问的细节：transition 只对「有中间值」的属性生效。

什么叫中间值？在起始值和目标值之间，能不能算出一些合理的过渡值。举例来说：

- height 从 150px 变到 500px，中间可以取值 151、152、300 等等，有无数个中间值，可以过渡。
- 颜色从红色变到蓝色，RGB 三个通道各自有 0 到 255 的数值，可以逐个插值，能过渡。
- opacity 从 0 变到 1，小数有 0.1、0.5、0.99，中间值丰富，能过渡。
- transform 的位移、缩放、旋转角度都是数值，能过渡。
- display 从 none 变到 block，只有「没有」和「有」两种状态，没有中间数值，不能过渡。

```css
/* 不会生效：display 没有中间值 */
.panel {
  display: none;
  transition: display 1s;
}

.container:hover .panel {
  display: block;
}

/* 会生效：opacity 有丰富的中间值 */
.panel-fade {
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.5s, visibility 0.5s;
}

.container:hover .panel-fade {
  opacity: 1;
  visibility: visible;
}
```

第一个例子里 hover 时面板会瞬间出现，因为 display 不可插值。第二个例子想把「慢慢显示/隐藏」做出来，用的就是 opacity。visibility 虽然也是离散的，但它有一个特性可以在过渡里使用：它会按过渡的中点切换，所以配合 opacity 同时过渡，隐藏的延迟和淡出的时间能对上。

这就是为什么实际项目里写弹窗、下拉菜单的淡入淡出，常见结构都是「visibility 或 pointer-events 控制可交互性，opacity 控制视觉过渡」。如果想淡出结束后再彻底移除元素，就要用 JS 监听过渡结束事件，在 transitionend 里再去设置 display: none。这个衔接点也是面试里能展开讲的细节。

## 七、多属性过渡与 hover 里的 transition 放在哪

多属性过渡除了在 transition 里用逗号列出，还可以统一用 `all` 简化。比如同时过渡高度、背景色、透明度：

```css
.box {
  width: 100px;
  height: 100px;
  background: #3498db;
  opacity: 0.8;
  transition: all 0.6s ease-out;
}
```

只要注意 all 会把所有可过渡的属性都带上，边际成本是可能出现过度的滑稽效果（比如你只想动高度，结果边框阴影也一起缓动）。需要精确控制时就用逗号写法。

接下来是一个极易踩的坑：transition 写在元素上，和写在 :hover 里，效果不一样。

```css
/* 写法一：transition 写在元素上 */
.box-a {
  width: 100px;
  height: 100px;
  background: #2ecc71;
  transition: height 1s;
}

.box-a:hover {
  height: 400px;
}

/* 写法二：transition 写在 :hover 里 */
.box-b {
  width: 100px;
  height: 100px;
  background: #2ecc71;
}

.box-b:hover {
  height: 400px;
  transition: height 1s;
}
```

写法一里，transition 属于元素的基础样式，无论进入还是离开 hover 状态，它都生效：移入时用 1 秒长高，移出时用 1 秒缩回。写法二里，transition 只写在 :hover 规则中，所以只有进入 hover 时才获得过渡，移出时 :hover 规则不再命中，transition 消失，高度会瞬间弹回 100px。

由此可以设计出「进去慢、回来快」或者「进去快、回来慢」的效果，做法是在两个状态里分别写不同的时长：

```css
.drawer {
  transform: translateX(100%);
  transition: transform 1s ease-out;
}

.drawer:hover {
  transform: translateX(0);
  transition: transform 0.2s ease-in;
}
```

悬停时 0.2 秒快速滑入，移开时 1 秒慢慢滑出。两个状态各有自己的 transition 规则，谁命中谁生效。一般项目里推荐把 transition 写在基础元素上，行为最符合直觉；只有刻意要做「往返不对称」时才把 transition 放进 :hover。

## 八、transitionend：过渡结束时才触发的事件

transition 配合 JS 能做的事情不多，但一个事件就够用了：transitionend。它在过渡结束后触发，元素上通过 addEventListener 监听即可：

```js
const box = document.querySelector('.box');

box.addEventListener('transitionend', (event) => {
  console.log('过渡结束的属性：', event.propertyName);
  console.log('过渡总耗时：', event.elapsedTime);
});
```

这个事件最典型的用途是「等过渡做完再执行下一步」。比如折叠面板展开需要做高度过渡，过渡结束后才允许里面的内容响应点击；或者弹窗淡出过渡结束后，再去修改 display 把元素彻底隐藏：

```js
const dialog = document.querySelector('.dialog');
const closeBtn = document.querySelector('.close');

closeBtn.addEventListener('click', () => {
  dialog.classList.add('is-leaving');
});

dialog.addEventListener('transitionend', (event) => {
  if (event.propertyName === 'opacity') {
    dialog.style.display = 'none';
  }
});
```

这里判断 propertyName 的原因很实际：如果元素同时过渡了 opacity 和 transform，transitionend 会触发两次，每个属性各一次。如果不做判断，隐藏逻辑会在第一个属性结束时提前执行，视觉上动画就被打断了。这个细节在写组件库或者做弹窗动效时几乎必踩。

transitionend 还有一个行为要注意：如果过渡属性没有真正发生变化（比如目标值和当前值一样），事件不会触发；如果过渡被中途取消（比如 hover 中途移出，属性开始往反方向过渡），会触发一次 transitioncancel（现代浏览器支持）。把事件兼容性记个大概，面试时能提到 propertyName 和多次触发就很好。

## 九、animation 两步走：@keyframes 声明与 animation 使用

animation 是 CSS3 新增的动画模块，它能做出比 transition 更复杂的持续动画，官方文档的说法是类似 Flash 动画的效果。面试题「CSS 动画是如何实现的」，标准答案就是两步：

第一步，用 `@keyframes` 声明动画的名字和关键帧；第二步，用 `animation` 属性把动画应用到元素上，指定名字和时长。

先看最简版本：

```css
.dot {
  position: absolute;
  width: 50px;
  height: 50px;
  border-radius: 50%;
  background: #e74c3c;
  animation: move 2s;
}

@keyframes move {
  0% {
    left: 0;
  }
  100% {
    left: 400px;
  }
}
```

这两步做出来的效果是：红点在 2 秒内从左侧移动到 400px 处，默认速度曲线是 ease，所以是慢起步、中段加快、结尾放慢地移过去。注意 keyframes 的百分比表示整个动画时长的位置，0% 是起点，100% 是终点，中间可以任意加关键帧。

和 transition 的核心区别在于：transition 需要有一个状态变化（hover、类名改变）来触发，而且只管两个状态之间的过程；animation 不依赖触发条件，页面加载后就可以自己播放，而且可以定义任意多个关键帧，还能循环播放、设定播放方向、暂停和恢复。

一个元素可以同时挂多个动画，用逗号分隔：

```css
.hero {
  animation: float 3s ease-in-out infinite, glow 1.5s linear infinite alternate;
}
```

这样漂浮和发光两个动画就能同时作用于同一个元素，各自按自己的关键帧和时长运行。

## 十、@keyframes 的关键帧写法

关键帧规则的结构是：`@keyframes 名字 { 百分比 { 属性: 值; } ... }`。名字由自己定义，后面 animation 引用的就是这个名字。百分比的写法有几种形式：

- `from` 等价于 0%，`to` 等价于 100%；
- 关键帧可以只写几个节点，比如 0%、25%、40%、65%、100%，没写的中间帧浏览器自动插值；
- 同一个百分比可以写多个选择器，比如 `0%, 100% { ... }`，表示两个时刻共用一份声明。

看一个走方形路径的完整例子：

```css
.runner {
  position: absolute;
  width: 80px;
  height: 80px;
  background: #2ecc71;
  animation: square-path 4s infinite;
}

@keyframes square-path {
  0% {
    left: 0;
    top: 0;
  }
  25% {
    left: 300px;
    top: 0;
  }
  50% {
    left: 300px;
    top: 300px;
  }
  75% {
    left: 0;
    top: 300px;
  }
  100% {
    left: 0;
    top: 0;
  }
}
```

这五个关键帧让方块沿着正方形跑一圈，每个拐角都是一个关键帧，段与段之间浏览器自动做线性或缓动插值。这里有个小细节：`0%` 和 `100%` 的坐标一样，所以循环播放时首尾能无缝衔接，不会突然跳一下。如果省略 100%，元素回到起点时会瞬间跳走。

关键帧里能不能只写部分属性？可以。没写的属性会沿用元素基础样式，不会在动画期间被重置。比如只写 opacity 的关键帧，元素的位置、颜色等其他属性保持原样。另外 keyframes 里的属性值必须是可插值的类型，这也是动画能不能生效的硬条件，原理和 transition 的中间值原则完全一样。

关于命名，keyframes 的名字规则和 CSS 标识符类似，不能以数字开头，不能包含空格。用连字符或者驼峰都可以，但不要和 CSS 关键字重名，比如一个动画叫 none 或者 inherit 会引起解析歧义。

## 十一、animation 的八个属性

animation 同样是复合属性。它包含 transition 的四个「同款」子属性，再额外加四个，一共八个：

1. **animation-name**：动画名称，对应 @keyframes 的名字。默认 none。
2. **animation-duration**：动画一轮的时长。默认 0s。
3. **animation-timing-function**：每一帧之间的速度曲线。默认 ease。
4. **animation-delay**：播放前的延迟。默认 0s，同样支持负值。
5. **animation-iteration-count**：播放次数。默认 1，可以写具体数字，也可以写 infinite 表示无限循环。
6. **animation-direction**：播放方向。默认 normal。
7. **animation-fill-mode**：动画开始前和结束后如何应用样式。默认 none。
8. **animation-play-state**：播放状态。默认 running，可取值 paused。

把八个属性全部写全大概是这个样子：

```css
.loader {
  width: 40px;
  height: 40px;
  background: #3498db;
  animation-name: spin;
  animation-duration: 1.2s;
  animation-timing-function: linear;
  animation-delay: 0.2s;
  animation-iteration-count: infinite;
  animation-direction: alternate;
  animation-fill-mode: forwards;
  animation-play-state: running;
}

@keyframes spin {
  0% {
    transform: rotate(0deg) scale(1);
  }
  100% {
    transform: rotate(360deg) scale(1.5);
  }
}
```

前四个属性与 transition 同名同义，理解过 transition 的读者可以快速迁移。下面把新增的四个属性逐个讲清楚。

**animation-iteration-count** 控制循环次数。写 3 就是播放 3 轮后停止，写 infinite 就永远播下去。0.5 这种小数也是合法的，表示只播放半轮，用作一次性的过渡型动画很自然。

**animation-direction** 控制每一轮播放的方向，取值有四个：

- `normal`：每一轮都从 0% 播到 100%。
- `reverse`：每一轮都从 100% 倒着播到 0%。
- `alternate`：第一轮从 0% 到 100%，第二轮从 100% 回到 0%，第三轮又从 0% 到 100%，奇偶交替。也就是常说的「一去一回」。
- `alternate-reverse`：与 alternate 相反，第一轮倒着播。

有一个极容易答错的点：direction 无论正向还是反向，每播放一轮都算一次 iteration。所以 `animation-iteration-count: 4` 配合 `alternate`，实际是两去两回共四轮，而不是两轮往返。面试时如果被问「alternate 下播放次数怎么算」，就把这一点说清楚。

**animation-fill-mode** 控制动画开始之前和结束之后，元素的样式要不要保留关键帧的声明。默认值 none 意味着动画结束后元素立刻回到自己原本的样式；`forwards` 表示结束后保持 100% 那一帧的样式；`backwards` 表示在 delay 期间就应用 0% 那一帧的样式；`both` 则是 forwards 与 backwards 的结合。实际开发里 forwards 用得最多，比如入场动画结束后元素停在最终位置，而不是闪回去。

**animation-play-state** 是唯一一个常用 JS 来控制的属性。写 `running` 是播放，写 `paused` 是暂停，暂停后动画停在当前进度，改成 running 会从当前位置继续，而不是从头再来：

```js
const box = document.querySelector('.box');
const pauseBtn = document.querySelector('.pause-btn');

pauseBtn.addEventListener('click', () => {
  const current = box.style.animationPlayState;
  box.style.animationPlayState = current === 'paused' ? 'running' : 'paused';
});
```

这段代码做的是一个暂停/继续开关。注意 animation-play-state 读出来可能是空字符串（因为内联样式没设置过），所以用三元判断时要把空字符串也当成 running 处理，或者先初始化为 running。这个细节在写播放控制条时经常遇到。

## 十二、animation 的三个事件

transition 只有一个 transitionend，而 animation 有三个事件，分别对应动画生命周期的三个节点：

```js
const box = document.querySelector('.box');

box.addEventListener('animationstart', () => {
  console.log('动画开始');
});

box.addEventListener('animationiteration', (event) => {
  console.log('完成一轮，当前是第几轮：', event.elapsedTime);
});

box.addEventListener('animationend', () => {
  console.log('动画全部结束');
});
```

三个事件的分工：

- **animationstart**：动画开始时触发。如果设置了 delay，会在 delay 结束、真正开始播放时触发。
- **animationiteration**：每次重复播放开始时触发，也就是每一轮结束、下一轮开始时触发。无限循环的动画会不断触发这个事件。
- **animationend**：整个动画正常播完时触发。无限循环的动画永远不会触发它。

用一张表把过渡和动画的事件对比清楚：

| 对比项 | transition | animation |
|---|---|---|
| 触发条件 | 属性值发生变化 | 页面加载或 animation 生效 |
| 关键帧 | 只有起止两个状态 | @keyframes 任意多个关键帧 |
| 循环 | 不支持 | iteration-count 支持循环 |
| 方向 | 只按变化方向 | direction 控制四种方向 |
| 事件 | transitionend 一个 | animationstart / animationiteration / animationend 三个 |

如果一个元素同时挂了多个 animation，这三个事件同样会各触发多次，每次的 event.animationName 能区分是哪个动画。写逻辑时要像处理 transitionend 的 propertyName 一样做判断。

另外还有一个 animationcancel 事件，在动画被取消（比如移除类名、修改 duration）时触发，属于较新的事件，了解即可。

## 十三、完整 Demo：可以暂停的加载动画

把前面讲的属性和事件合起来，写一个完整可运行的页面：一个方块沿斜线来回移动加缩放，带一个暂停按钮，鼠标悬停时颜色变化，并在页面底部显示当前动画事件日志。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>过渡与动画事件 Demo</title>
  <style>
    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      padding: 24px;
      font-family: "Microsoft YaHei", sans-serif;
      background: #f7f8fa;
    }

    .stage {
      position: relative;
      height: 240px;
      margin-bottom: 16px;
      background: #ffffff;
      border: 1px solid #e4e7ed;
    }

    .box {
      position: absolute;
      top: 40px;
      left: 40px;
      width: 80px;
      height: 80px;
      background: #409eff;
      animation: move-scale 3s ease-in-out infinite alternate;
    }

    .box:hover {
      background: #f56c6c;
      transition: background-color 0.8s ease;
    }

    @keyframes move-scale {
      0% {
        transform: translate(0, 0) scale(1);
      }
      50% {
        transform: translate(260px, 0) scale(1.4);
      }
      100% {
        transform: translate(260px, 100px) scale(1);
      }
    }

    .controls {
      margin-bottom: 12px;
    }

    .controls button {
      padding: 6px 14px;
      margin-right: 8px;
      cursor: pointer;
    }

    .log {
      height: 140px;
      overflow: auto;
      padding: 8px 12px;
      background: #1e1e1e;
      color: #9cdcfe;
      font-size: 12px;
      line-height: 1.8;
    }
  </style>
</head>
<body>
  <div class="stage">
    <div class="box"></div>
  </div>
  <div class="controls">
    <button class="pause-btn">暂停</button>
    <button class="reset-btn">重置播放状态</button>
  </div>
  <div class="log"></div>
  <script>
    const box = document.querySelector('.box');
    const pauseBtn = document.querySelector('.pause-btn');
    const resetBtn = document.querySelector('.reset-btn');
    const logBox = document.querySelector('.log');

    function log(message) {
      const line = document.createElement('div');
      line.textContent = message;
      logBox.appendChild(line);
      logBox.scrollTop = logBox.scrollHeight;
    }

    let paused = false;

    pauseBtn.addEventListener('click', () => {
      paused = !paused;
      box.style.animationPlayState = paused ? 'paused' : 'running';
      pauseBtn.textContent = paused ? '继续' : '暂停';
      log(paused ? '已暂停动画' : '继续播放动画');
    });

    resetBtn.addEventListener('click', () => {
      paused = false;
      pauseBtn.textContent = '暂停';
      box.style.animation = 'none';
      void box.offsetWidth;
      box.style.animation = '';
      box.style.animationPlayState = 'running';
      log('已重置动画');
    });

    box.addEventListener('animationstart', () => {
      log('animationstart：动画开始');
    });

    box.addEventListener('animationiteration', () => {
      log('animationiteration：完成一轮');
    });

    box.addEventListener('animationend', () => {
      log('animationend：动画结束');
    });

    box.addEventListener('transitionend', (event) => {
      log('transitionend：' + event.propertyName);
    });
  </script>
</body>
</html>
```

这个页面里值得注意的有几处。第一，box 用 `animation: move-scale 3s ease-in-out infinite alternate` 挂上动画，其中 alternate 让方块一去一回，infinite 让每一轮之后继续，所以 animationend 实际永远不会触发，只会反复收到 animationiteration。第二，box 的基础样式里没有写 transition，只在 :hover 里写了 `transition: background-color 0.8s ease`，所以悬停时变色有过渡，移出时是瞬间变回蓝色，这正好验证了上一节讲的位置差异。第三，重置按钮为了重新触发动画，先设 `animation: none`，然后读一次 `offsetWidth` 强制浏览器回流，再清空内联样式，这样动画会从头播放。这个「强制回流」技巧在需要重启 CSS 动画的场景里非常常用。

把这段页面拷到本地打开，悬停方块、点暂停、点重置，同时看底部日志，能直观感受到八个属性和三个事件的配合方式。面试时能描述出这几个交互点，基本就不会被问到卡壳。

## 常见坑

- 以为 transition 写在 :hover 里和写在元素上一样。写在 :hover 里只在悬停时生效，移出时过渡会消失。
- display 不能过渡。想要渐隐渐显要用 opacity 配合 visibility，或者用 JS 在过渡结束后再改 display。
- 复合写法里两个时间值的顺序是先 duration 后 delay，写反了就会得到完全不同的时序。
- timing-function 的 ease-in 与 ease-out 方向记反。ease-in 是慢进快出（加速结束），ease-out 是快进慢出（减速结束）。
- 负 delay 不是「提前开始无效」，而是从时间轴中间开始播放。
- iteration-count 为 infinity 时 animationend 永远不会触发，靠它做后续逻辑的代码永远不会执行。
- alternate 下每一轮都算一次 iteration，次数比想象中多一倍。
- 不写 fill-mode: forwards 时，动画播完元素会跳回初始样式，很多「最后位置不对」的问题都是这个原因。
- 动画结束后想用 JS 改样式，要注意 fill-mode 对计算样式的影响，用 animationend 里操作更稳妥。
- 忽略 prefers-reduced-motion，对晕动症用户不友好，大型项目应提供降级。

## 面试官会问什么

**问：CSS3 中 transition 有哪些属性，分别做什么？**

答：transition 是复合属性，包含四个子属性。transition-property 指定要过渡的属性，可取 none、all 或具体属性名；transition-duration 指定过渡时长，默认 0s；transition-timing-function 指定速度曲线，默认 ease，可用 linear、ease-in、ease-out、ease-in-out 或 cubic-bezier；transition-delay 指定延迟，默认 0s，可以为负值，表示从总时长的中间时刻开始。

**问：animation 有哪些属性，和 transition 的四个相比多了什么？**

答：animation 有八个属性。前四个与 transition 类似：animation-name、animation-duration、animation-timing-function、animation-delay。多出来的四个是 animation-iteration-count（播放次数，可为 infinite）、animation-direction（播放方向，normal、reverse、alternate、alternate-reverse）、animation-fill-mode（开始前和结束后是否保持关键帧样式，none、forwards、backwards、both）、animation-play-state（running 或 paused，可用 JS 控制）。

**问：CSS 动画是如何实现的？**

答：分两步。第一步用 @keyframes 声明动画名称和关键帧，用百分比或 from/to 描述各个时间点上的属性值；第二步在元素上用 animation 属性指定动画名称和时长等参数。浏览器会在关键帧之间自动插值。比如 `@keyframes move { 0% { left: 0 } 100% { left: 400px } }` 配合 `.box { animation: move 2s; }` 就能让元素移动起来。

**问：为什么给元素设置 transition 后有的属性能动有的不能？**

答：transition 只对存在中间值的属性有效。像 height、width、opacity、颜色、transform 这类有连续数值的属性可以插值过渡；像 display 从 none 到 block 这样离散的、没有中间状态的属性无法过渡。要实现显隐渐变动画，需要改用 opacity 这类可插值属性，再配合 visibility 或者用 transitionend 去做最后的 display 切换。

**问：transitionend 和 animation 的事件有什么区别？**

答：transition 只有一个 transitionend 事件，在过渡结束时触发；动画有三个事件，animationstart 在动画开始时触发，animationiteration 在每次循环新一轮开始时触发，animationend 在整个动画结束时触发。无限循环的动画不会触发 animationend。多个属性或有多个动画时，事件会各触发多次，可以通过 event.propertyName 或 event.animationName 区分。

**问：animation-delay 和 transition-delay 能不能为负数？是什么效果？**

答：都可以为负。负值表示不等待，而是直接从动画或过渡时间轴的中间某个位置开始播放。比如总时长 5s、delay 为 -2s，相当于跳过前 2 秒，直接从第 2 秒后的状态开始，实际只播放剩下 3 秒的过程。可以用来让多个动画错开相位。

## 总结

transition 管的是两个状态之间的平滑过渡，核心是四个属性：property、duration、timing-function、delay，以及「只有有中间值的属性才能过渡」这条底层原理。animation 管的是真正的关键帧动画，实现分两步：@keyframes 声明加 animation 使用；它在 transition 四件套的基础上多出 iteration-count、direction、fill-mode、play-state 四个属性，配三个事件 animationstart、animationiteration、animationend。

把记分重点压缩成一句话：transition 四属性加一个事件，animation 八属性加三个事件，外加一句「display 没有中间值不能过渡，用 opacity 替代」。再把第十三节的 Demo 自己敲一遍，改动一下 delay 的正负、alternate 的次数、play-state 的切换，这些知识点就从背诵变成手感了。

---

⬅️ 上一篇：[CSS3的媒介(media)查询](/2026/12/05/duiyi/1677-interview-m02-011/) ｜ 下一篇：[渐进增强和优雅降级](/2026/12/05/duiyi/1679-interview-m02-013/) ➡️ ｜ 返回模块 ｜ 所属合集
