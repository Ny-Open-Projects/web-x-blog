---
disableNunjucks: true
title: "CSS3 变形：六个变换属性、2D 与 3D 函数及矩阵原理"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# CSS3 变形：六个变换属性、2D 与 3D 函数及矩阵原理

> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 26 分钟

「CSS3 中新增的变形如何使用」是一道覆盖面很广的题，答得浅只能说出 translate、scale、rotate 三个函数名，答得深要把六个变换属性、2D 五类函数、矩阵的原理以及 3D 的透视关系都讲明白。这篇按照「概念、属性、2D、矩阵、3D、面试口径」的顺序展开，每一类变形都配可以直接运行的效果代码，最后给出一个能直接背的答题模板。

## 你将学到

- 变形是什么，W3C 在什么时候把它写进规范，它替代了哪些旧方案。
- 六个变换属性：transform、transform-origin、transform-style、perspective、perspective-origin、backface-visibility。
- 每个属性设在父元素还是子元素上，以及典型取值和视觉效果。
- 2D 变形的五类函数：translate、scale、rotate、skew、matrix。
- matrix 六参数与 3×3 矩阵的对应关系，四种基础变形如何用矩阵表达。
- 3D 变形的四类函数：translate3d、rotateX/Y/Z、scale3d、matrix3d。
- 为什么 3D 变形前必须给父元素设置 perspective，以及面试答题模板。

## 一、什么是变形：从静态页面到 2D 与 3D 变换

CSS 2.1 时代的页面基本是静态的，想让元素动起来、翻转起来，只能靠切图、Flash 或者 JavaScript 手动改坐标和尺寸。到了 2012 年 9 月，W3C 发布了变形工作草案，把 CSS 从平面推到了三维：允许用 CSS 直接把元素做 2D 或 3D 的变换。

这里说的变形，英文是 transform，它是一系列效果的集合。规范里内置了几种效果，包括平移、旋转、缩放、倾斜，每一种效果对应一个变形函数，也就是 transform function。开发者不需要自己实现函数，直接在 transform 属性里调用现成的函数即可，比如 `transform: scale(1.5)` 就是把元素放大到 1.5 倍。

为什么这件事重要？因为它是纯 CSS 实现的，不依赖 Flash、不依赖图片，也不用 JS 一帧一帧算坐标。开发效率提高了，页面执行效率也提高了，因为这类变换通常由浏览器的合成层完成，比修改 left/top 触发重排要轻得多。这也是面试里问「CSS3 变形有什么意义」时可以答的两点：纯 CSS 实现、性能更好。

需要先建立的心智模型是：变形作用在元素的整个盒子上，元素内部的文字、图片、背景、边框会一起被变换。它不是只移动背景，也不是只改某个边，而是像把整张图片拿起来平移、旋转、缩放、倾斜之后再贴回页面。

## 二、六个变换属性总览

面试真题问「CSS3 变形相关属性有哪些」，答出下面六个就完整了：

| 属性 | 作用对象 | 关键取值 | 一句话说明 |
|---|---|---|---|
| transform | 元素自身 | 各种变形函数 | 指定要施加的变形效果 |
| transform-origin | 元素自身 | left/top/right/bottom/center、百分比、长度 | 设置变形的原点（中心点） |
| transform-style | 父元素 | flat、preserve-3d | 子元素在平面呈现还是 3D 空间呈现 |
| perspective | 父元素 | 长度值、none | 设置透视距离（景深） |
| perspective-origin | 父元素 | 关键字、百分比、长度 | 设置观察视点的位置 |
| backface-visibility | 子元素 | visible、hidden | 元素转到背面时是否可见 |

这六个属性里，transform 和 transform-origin 作用在变形元素自己身上；transform-style、perspective、perspective-origin 要写在父元素上，控制的是子元素如何在 3D 空间中呈现；backface-visibility 写在子元素上，决定它翻到背面后还要不要显示。这个「设在谁身上」的区分是考点，面试时容易说混。

下面逐个属性展开。

## 三、transform 与 transform-origin：原点决定一切

transform 子属性本身就是变形的入口，它的值是一到多个变形函数，多个函数之间用空格分隔，从左到右依次作用。比如同时位移和旋转：

```css
.fan {
  width: 120px;
  height: 120px;
  background: #e67e22;
  transform: translateX(120px) rotate(45deg);
}
```

这里先平移 120px 再旋转 45 度，和反过来写的结果不一样，因为变换是矩阵相乘，顺序不可交换。这一点在讲到矩阵时会更清楚。

transform-origin 设置变形的原点，默认值是元素的中心，也就是 `50% 50%`。它可以写关键字（left、top、right、bottom、center）、百分比或者具体长度，还能带第三个值表示 z 轴上的位置。

原点的改变对旋转和缩放特别明显。默认绕中心旋转，改成左上角之后就是绕左上角转：

```css
/* 默认绕中心转 */
.rotate-center {
  width: 120px;
  height: 120px;
  background: #3498db;
  transition: transform 0.5s;
}

.rotate-center:hover {
  transform: rotate(45deg);
}

/* 绕左上角转 */
.rotate-corner {
  width: 120px;
  height: 120px;
  background: #9b59b6;
  transform-origin: left top;
  transition: transform 0.5s;
}

.rotate-corner:hover {
  transform: rotate(45deg);
}
```

两个方块 hover 后都转 45 度，但第一个原地打转，第二个整个方块像被钉在左上角一样甩出去。同理，`transform-origin: right bottom` 就是绕右下角转，`center bottom` 绕底边中点转。很多折叠面板展开的动画看起来不自然，就是因为忘了把原点设在边上，比如想从左边展开应该写 `transform-origin: left center; transform: scaleX(0)` 到 `scaleX(1)`。

缩放和旋转都受原点影响，倾斜同样如此。位移呢？位移的原点不影响它，因为平移对整个元素是等价的，每个点都移动同样的距离。记住「原点是旋转和缩放的中心，位移对它不敏感」就够了。

## 四、transform-style：让子元素留在 3D 空间

transform-style 要设在**父元素**上，控制的是父元素的子元素要不要在 3D 空间里呈现。它有两个取值：

- `flat`：默认值。子元素被压平，在 2D 平面里呈现。
- `preserve-3d`：子元素在 3D 空间里呈现，保留各自的 z 轴位置。

最直观的例子是立方体。立方体的六个面分别是六个 div，每个面通过 rotateX/rotateY/translateZ 摆到各自的位置。如果父容器是默认的 flat，六个面会被压回同一个平面，看起来就像六张纸叠在一起，完全没有立体感；换成 preserve-3d 之后，六个面各在自己的 z 轴上，才能真正组成一个盒子。

```css
.cube-wrap {
  width: 200px;
  height: 200px;
  perspective: 800px;
}

.cube {
  position: relative;
  width: 200px;
  height: 200px;
  transform-style: preserve-3d;
  transform: rotateX(-20deg) rotateY(30deg);
  transition: transform 1s;
}

.cube:hover {
  transform: rotateX(-20deg) rotateY(210deg);
}

.cube-face {
  position: absolute;
  top: 0;
  left: 0;
  width: 200px;
  height: 200px;
  border: 1px solid #333333;
  opacity: 0.85;
}

.face-front {
  background: #e74c3c;
  transform: translateZ(100px);
}

.face-back {
  background: #3498db;
  transform: rotateY(180deg) translateZ(100px);
}

.face-left {
  background: #2ecc71;
  transform: rotateY(-90deg) translateZ(100px);
}

.face-right {
  background: #f1c40f;
  transform: rotateY(90deg) translateZ(100px);
}

.face-top {
  background: #9b59b6;
  transform: rotateX(90deg) translateZ(100px);
}

.face-bottom {
  background: #1abc9c;
  transform: rotateX(-90deg) translateZ(100px);
}
```

上面这段里 `.cube` 同时设置了 `transform-style: preserve-3d` 和一组 rotate。如果注释掉 preserve-3d，六个面会瞬间塌成平面：虽然每个面的 transform 还在，但浏览器不再保留它们的 3D 位置，看到的只是一堆重叠的矩形。这就是面试里「preserve-3d 有什么用」的标准例子。

注意 transform-style 还有一个常见的连带坑：给 `.cube` 设置 overflow: hidden 或者 opacity 小于 1，会让 preserve-3d 失效，子元素重新被压平。这是规范里的扁平化规则，做 3D 效果时要避开这些属性。

## 五、perspective 与 perspective-origin：创造景深

perspective 设在**父元素**上，意思是设置透视距离，也可以理解成「观察者的眼睛到 z=0 这个平面的距离」。它的一个关键规则是：不设置 perspective 时，z 轴上所有点都被平铺到同一个平面上，没有景深，也就没有立体感。

做一个实验：一个方块绕 Y 轴旋转，不加 perspective 时看起来只是宽度在变窄，像一个矩形在被压扁；加上 perspective 之后，离观察者近的一侧变大，远的一侧变小，立刻有了立体旋转的感觉。

```css
.scene {
  width: 300px;
  height: 220px;
  perspective: 600px;
}

.card {
  width: 160px;
  height: 160px;
  margin: 30px auto;
  background: #409eff;
  transition: transform 0.8s;
}

.scene:hover .card {
  transform: rotateY(55deg);
}
```

perspective 的取值大小直接决定透视强弱。值越小，透视点离得越近，透视效果越夸张，方块像离脸只有几厘米；值越大，透视点越远，变形越平缓，接近正交投影。课堂里的经验值是 100px 太近、立体感过强且变形严重，1000px 又太远、几乎看不出立体效果，500px 左右比较适中。实际项目里可以按元素尺寸来选，一般取元素宽度的 3 到 5 倍。

另外要区分两个写法：`perspective` 作为属性写在父元素上，作用于所有子元素；也可以用 `transform: perspective(600px) rotateY(45deg)` 把透视函数写在元素自身的 transform 里。后者只影响自身，适合单个元素的立体效果；多个子元素需要共享同一个视点时，用父元素上的 perspective 属性更统一。

perspective-origin 设置的是观察视点的位置，默认在容器中心，也就是 `50% 50%`。改成 left、right、top、bottom 就换了一个观察角度：

```css
.scene-top {
  perspective: 600px;
  perspective-origin: center top;
}

.scene-left {
  perspective: 600px;
  perspective-origin: left center;
}
```

`perspective-origin: center top` 表示从上方往下看，视觉上元素的顶面更明显；`left center` 是从左侧看过去，元素的左侧面更突出。它改变的不是元素的形状，而是观察的角度，类似摄影机位置的变化。

## 六、backface-visibility：翻到背面还看不看得到

backface-visibility 写在**子元素**上，控制元素绕轴旋转超过 90 度转到背面时是否还显示。取值为 visible（默认，背面可见）或者 hidden（背面不可见）。

最典型的应用是翻转卡片：正面和背面两张卡片叠在一起，背面预先 `transform: rotateY(180deg)` 翻过去，正面默认朝前。鼠标悬停时整个容器 rotateY(180deg)，正面的背面朝向观察者，设置 `backface-visibility: hidden` 后正面消失，背面的正面转过来呈现，形成翻转效果。

```css
.flip-wrap {
  width: 200px;
  height: 280px;
  perspective: 1000px;
}

.flip-card {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 0.8s;
}

.flip-wrap:hover .flip-card {
  transform: rotateY(180deg);
}

.flip-front,
.flip-back {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  backface-visibility: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 20px;
}

.flip-front {
  background: #3498db;
}

.flip-back {
  background: #e74c3c;
  transform: rotateY(180deg);
}
```

如果忘了写 backface-visibility: hidden，翻转过程中会看到背面的镜像文字透出来，两个面互相穿插，效果很怪。这个属性一般是配着 3D 场景用的，单独使用的情况很少。面试问到「翻转卡片怎么做」，答案就是 preserve-3d、backface-visibility: hidden、背面预设 rotateY(180deg)、hover 时容器 rotateY(180deg) 四件套。

## 七、2D 变形：平移、缩放、旋转、倾斜

2D 变形是最常用的一组，包含四个基础函数和一个矩阵函数。

**平移 translate**：`translate(x, y)`、`translateX(x)`、`translateY(y)`，让元素沿 x 轴和 y 轴移动。单位可以是像素，也可以是百分比，百分比相对的是元素自身的宽高。注意平移是「视觉上的位移」，不影响文档流中其他元素的位置，元素原来的坑还在那里。

```css
.card {
  transform: translate(20px, 10px);
}

.card-x {
  transform: translateX(50%);
}
```

**缩放 scale**：`scale(x, y)`、`scaleX(sx)`、`scaleY(sy)`，按倍数缩放。只写一个参数时两轴用同一个倍数。1 表示不变，大于 1 放大，小于 1 缩小，负值会得到镜像。缩放同样不影响布局，只是视觉尺寸变化。

```css
.zoom {
  transform: scale(1.5);
}

.zoom-x {
  transform: scaleX(0.6);
}
```

**旋转 rotate**：`rotate(角度)`，正值顺时针，负值逆时针。角度单位可以是度 deg，也可以是圈 turn，比如 `rotate(0.5turn)` 等于 `rotate(180deg)`。

```css
.turn {
  transform: rotate(-30deg);
}
```

**倾斜 skew**：`skew(x, y)`、`skewX(ax)`、`skewY(ay)`。倾斜在视觉上像把一摞书推歪：skewX 是沿水平方向的错切，元素的上沿或下沿相对水平移动，像书架上一排书齐齐向右倒；skewY 则是沿垂直方向倾斜。角度同样是度数。

```css
.slant {
  transform: skewX(-12deg);
}

.slant-y {
  transform: skewY(8deg);
}
```

多个函数可以串联，用空格分开，按书写顺序依次作用于元素。注意顺序会影响结果：`translate(100px) rotate(45deg)` 是先右移再绕新位置的中心转，`rotate(45deg) translate(100px)` 是先转再沿旋转后的坐标轴右移，轨迹是斜的。

## 八、matrix 矩阵：所有 2D 变形的底层

前面所有 2D 变形函数，浏览器内部都会转换成矩阵运算来执行。`matrix(a, b, c, d, e, f)` 就是把这个底层矩阵直接暴露出来，六个参数对应一个 3×3 矩阵的前两列和第三列的前两个位置：

```text
| a  c  e |     | x |         x' = a * x + c * y + e
| b  d  f |  *  | y |   ==>   y' = b * x + d * y + f
| 0  0  1 |     | 1 |
```

这里的 x、y 是元素上每个像素点的原始坐标，矩阵乘法算出变换后的新坐标 x'、y'。所以变形的本质就是：对元素里的每一个像素点套用同一个坐标变换公式，算出新的位置。页面上的矩形被变换之后仍然是矩形（或平行四边形），因为所有点遵循同一条线性规则。

四种基础变形对应 matrix 的参数如下：

- **位移** `translate(tx, ty)` 等价于 `matrix(1, 0, 0, 1, tx, ty)`，只有 e、f 两个参数承载偏移量，a 和 d 都是 1 表示不缩放不旋转。
- **缩放** `scale(sx, sy)` 等价于 `matrix(sx, 0, 0, sy, 0, 0)`，a 是 x 方向倍数，d 是 y 方向倍数。
- **旋转** `rotate(θ)` 等价于 `matrix(cosθ, sinθ, -sinθ, cosθ, 0, 0)`，需要提前算好 cos 和 sin 的数值，手写很麻烦，所以实际都直接用 rotate 函数。
- **倾斜** `skew(ax, ay)` 等价于 `matrix(1, tan(ay), tan(ax), 1, 0, 0)`，b 位置放 y 方向倾斜角的正切，c 位置放 x 方向倾斜角的正切。

矩阵真正的价值在于它能做到变形函数做不到的效果，比如镜像翻转。水平镜像就是让 x 坐标取反、y 不变，对应 `matrix(-1, 0, 0, 1, 0, 0)`；垂直镜像让 y 取反，对应 `matrix(1, 0, 0, -1, 0, 0)`；两个都取反就是中心对称，相当于旋转 180 度。水平镜像加上倒立、旋转 90 度再加镜像这些组合，也都能用一个矩阵参数表达出来。

```css
.mirror-x {
  transform: matrix(-1, 0, 0, 1, 0, 0);
}

.mirror-y {
  transform: matrix(1, 0, 0, -1, 0, 0);
}

.mirror-xy {
  transform: matrix(-1, 0, 0, -1, 0, 0);
}
```

矩阵还能一次性完成多个变换，比如平移加缩放加旋转，对应的 6 个参数可以通过矩阵乘法合并出来，减少浏览器多次运算的开销。不过日常开发中直接用多个函数串联就够了，可读性更好。面试时答到「matrix 是底层，所有 2D 变换都能转换成它；它能实现镜像这类函数没有的效果」这个深度就算到位了。

## 九、3D 变形：多出来的 z 轴

3D 变形和 2D 的关系是：在 x、y 两轴的基础上多一个 z 轴。z 轴正方向指向观察者，负方向远离观察者。3D 一共有四类函数：3D 位移、3D 旋转、3D 缩放、3D 矩阵。注意没有「3D 倾斜」，倾斜是 2D 变形，z 轴上不能倾斜，因为平面没有沿 z 方向的错切意义。

**3D 位移 translate3d(x, y, z)**：比 2D 多一个 z 参数。前面强调过，必须先在父元素上设置 perspective，否则 z 轴的位移根本看不到，元素只是被平铺在平面上的效果。z 为负值时元素远离观察者、看起来变小；z 为正值时靠近观察者、看起来变大。

```css
.scene {
  perspective: 600px;
}

.card-far {
  transform: translate3d(0, 0, -120px);
}

.card-near {
  transform: translate3d(0, 0, 120px);
}
```

**3D 旋转 rotateX、rotateY、rotateZ、rotate3d**：绕指定轴旋转。rotateX 绕 x 轴转，元素的上边往屏幕里外翻，像翻牌；rotateY 绕 y 轴转，元素的左边往里右边往外，就是透视实验里那个；rotateZ 绕 z 轴转，效果和 2D 的 rotate 完全一样。`rotate3d(x, y, z, 角度)` 则是同时指定一个空间向量作为旋转轴再给角度。

```css
.flip-x {
  transform: rotateX(60deg);
}

.flip-y {
  transform: rotateY(60deg);
}

.flip-z {
  transform: rotateZ(60deg);
}

.flip-axis {
  transform: rotate3d(1, 1, 0, 45deg);
}
```

**3D 缩放 scale3d(x, y, z)**：z 轴上的缩放体现为厚度变化。如果元素本身只是一张平面薄片，没有立体结构，缩 z 轴是看不出来的；只有像前面立方体那样有多个面构成真实体积时，scaleZ 才会看到厚度被压缩或拉伸。这一条是 3D 里最反直觉的地方，面试问到可以拿立方体举例说明。

```css
.cube {
  transform-style: preserve-3d;
  transform: scale3d(1, 1, 0.5);
}
```

**3D 矩阵 matrix3d()**：接收 16 个参数，对应 4×4 矩阵。它的参数是列主序排列的，位移分量 tx、ty、tz 放在第 13、14、15 个参数，也就是倒数第二、第三、第四个位置。16 个参数手写起来非常痛苦，算数学上也不直观，实际项目一般不用直接写 matrix3d，而是用现成的 3D 变形函数让浏览器自动生成矩阵。

```css
.model {
  transform: matrix3d(
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    40, 20, 30, 1
  );
}
```

上面这个 matrix3d 实际就是把元素沿 x 轴移 40px、y 轴移 20px、z 轴移 30px，后三个参数之外的四个 1 表示不缩放不旋转，最后一行的 1 表示齐次坐标保持不变。

## 十、实战：一个可以用鼠标转动的 3D 立方体

把前面所有知识点合到一个页面里。一个 200px 的立方体，六个面颜色不同，父容器设置 perspective 和 perspective-origin，立方体自己设置 preserve-3d，再加一段 JS 监听鼠标移动，实时改变 cube 的 rotateX 和 rotateY。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>3D 立方体</title>
  <style>
    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #1e1e1e;
      overflow: hidden;
    }

    .scene {
      width: 300px;
      height: 300px;
      perspective: 800px;
      perspective-origin: 50% 50%;
    }

    .cube {
      position: relative;
      width: 200px;
      height: 200px;
      margin: 50px auto;
      transform-style: preserve-3d;
      transform: rotateX(-20deg) rotateY(30deg);
    }

    .face {
      position: absolute;
      width: 200px;
      height: 200px;
      border: 2px solid rgba(255, 255, 255, 0.7);
      opacity: 0.9;
      color: #ffffff;
      font-size: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .front {
      background: #e74c3c;
      transform: translateZ(100px);
    }

    .back {
      background: #3498db;
      transform: rotateY(180deg) translateZ(100px);
    }

    .left {
      background: #2ecc71;
      transform: rotateY(-90deg) translateZ(100px);
    }

    .right {
      background: #f1c40f;
      transform: rotateY(90deg) translateZ(100px);
    }

    .top {
      background: #9b59b6;
      transform: rotateX(90deg) translateZ(100px);
    }

    .bottom {
      background: #1abc9c;
      transform: rotateX(-90deg) translateZ(100px);
    }
  </style>
</head>
<body>
  <div class="scene">
    <div class="cube">
      <div class="face front">前</div>
      <div class="face back">后</div>
      <div class="face left">左</div>
      <div class="face right">右</div>
      <div class="face top">上</div>
      <div class="face bottom">下</div>
    </div>
  </div>
  <script>
    const cube = document.querySelector('.cube');
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let rotateX = -20;
    let rotateY = 30;

    function render() {
      cube.style.transform = 'rotateX(' + rotateX + 'deg) rotateY(' + rotateY + 'deg)';
    }

    cube.addEventListener('mousedown', (event) => {
      dragging = true;
      startX = event.clientX;
      startY = event.clientY;
    });

    document.addEventListener('mousemove', (event) => {
      if (!dragging) {
        return;
      }
      const deltaX = event.clientX - startX;
      const deltaY = event.clientY - startY;
      startX = event.clientX;
      startY = event.clientY;
      rotateY += deltaX * 0.5;
      rotateX -= deltaY * 0.5;
      render();
    });

    document.addEventListener('mouseup', () => {
      dragging = false;
    });
  </script>
</body>
</html>
```

拆开看这个页面的关键点。第一，`.scene` 上设置了 perspective 和 perspective-origin，给子元素统一提供透视；第二，`.cube` 上设置了 preserve-3d，保证六个面保留在 3D 空间里；第三，每个面的定位都是「先旋转到对应朝向，再沿 z 轴推出 100px」，100px 正好是边长的一半，六个面的中心就离立方体中心 100px，拼成闭合六面体；第四，JS 里只改 cube 的 transform 字符串，没有动任何布局属性，所以拖动很流畅。

可以自己做三个对照实验：删掉 perspective，看立方体退化成平面拼图；把 preserve-3d 改成 flat，看六个面撞在一起；把 perspective 从 800px 改成 150px，看透视变得非常夸张。三个实验分别对应三个属性，比读十遍定义记得牢。

## 十一、变形和其他属性的关系

变形不是孤立的，它和页面上的其他机制有几处交接。

第一是和过渡、动画的关系。变形是最适合用 transition 或 animation 做动画的属性之一，因为 transform 的值是数值函数，有中间值可以插值，而且浏览器通常能把它交给合成层处理。前面所有 hover 示例都配了 transition，效果才顺滑。

第二是变形的视觉效果不影响布局。无论元素被 translate 到多远、scale 得多大，它在文档流里占的位置还是原来的大小。所以要实现「隐藏但还占位」可以用 `transform: scale(0)` 加 `opacity: 0`；反过来，如果希望布局也一起变，就得改 width、height 或 margin，但那会触发重排，性能不如 transform。

第三是层叠上下文。和 opacity 小于 1 类似，transform 不为 none 的元素会创建新的包含块，也会影响 fixed 定位和绝对定位的参照。做 3D 弹层时要注意这一点，一些看起来层级乱的 bug 就来自这里。

第四是 GPU 加速。给元素加 translateZ(0) 或者 translate3d(0, 0, 0) 会提示浏览器创建合成层，减少重绘范围。这属于性能优化的范畴，和 CSS 渲染性能优化的知识点可以串起来看。

## 十二、面试答题模板

把上面所有内容压缩成一个可以直接背的答题口径：

CSS3 变形通过 transform 属性实现，分为 2D 和 3D 两类，本质是对元素每个像素点做坐标变换。2D 变形有位移 translate、缩放 scale、旋转 rotate（正值顺时针）、倾斜 skew 和矩阵 matrix，其中 matrix 是所有 2D 变形的底层，六个参数对应 3×3 矩阵，能实现变形函数没有的效果比如镜像翻转。3D 变形在 2D 基础上多出一个 z 轴，包含 translate3d、rotateX/rotateY/rotateZ/rotate3d、scale3d 和矩阵 matrix3d，没有 3D 倾斜。使用 3D 时必须给父元素设置 perspective，否则 z 轴方向上的所有点被平铺到同一平面、看不出立体效果；transform-style 设为 preserve-3d 才能让子元素留在 3D 空间。另外几个重要属性：transform-origin 设置变形原点，perspective-origin 设置观察视点，backface-visibility 控制元素转到背面后是否可见。

按这个口径答完，再补一句「所有变形函数都可以串联，顺序不同结果不同」，基本上就是满分了。

## 十三、把原点算进矩阵：为什么绕角旋转会飞出去

前面讲旋转矩阵时，公式默认原点是坐标系的 (0, 0)，也就是元素的左上角。但 CSS 里 transform-origin 的默认值是元素中心，这两者怎么统一？答案是浏览器在内部做了三次矩阵乘法：先把坐标平移到原点，做旋转，再平移回来。

用公式表达就是：M = T(origin) × R(θ) × T(-origin)。其中 T(origin) 是把原点平移到坐标系原点的位移矩阵，R(θ) 是旋转矩阵。翻译成坐标计算，元素上每个点先减去原点的坐标，绕 (0, 0) 旋转 θ 度，再加回原点坐标。

```text
绕点 (ox, oy) 旋转 θ：
x' = ox + (x - ox) * cosθ - (y - oy) * sinθ
y' = oy + (x - ox) * sinθ + (y - oy) * cosθ
```

这一条公式解释了为什么默认中心旋转看起来「原地打转」而绕左上角转看起来「甩出去」：旋转本身没有变，只是旋转时固定不动的那个点换了位置。中心旋转时，四个角到中心的距离相等，转完刚好待在原来的外接范围内；绕左上角旋转时，左上角不动，右下角被甩到半径等于对角线长度的位置，整个方块就转出了原来的区域。

同样的道理也适用于缩放。scale(0.5) 默认以中心为原点，元素从四周向中心缩；把 transform-origin 设成 left top，元素就保持左上角不动，向右下方缩成一半大小。做「从左往右展开」的菜单动画时，正确做法是 `transform-origin: left center; transform: scaleX(0)`，展开时动画改到 `scaleX(1)`，视觉上像是从左侧长出来；如果有人写 `scaleX(0.5)` 却发现两边一起缩、位置对不上，多半就是忘了改原点。

用矩阵来理解还有一个附带的好处：所有变形函数和 origin 都可以合成一个最终的 matrix。浏览器在计算样式时，会把这个最终的矩阵保存在 element 的 computed style 里，打开开发者工具的 Computed 面板就能看到 `matrix(a, b, c, d, e, f)` 或者 `matrix3d(...)`。调试复杂变形时直接读这个值，比逐个函数推导快得多，也能确认自己串联的顺序是不是预期的。

比如给一个 100px 的方块写 `transform-origin: left top; transform: rotate(90deg)`，理论上左上角不动，方块绕左上角顺时针转 90 度，原本在右侧的部分会转到下方。如果给元素同时再套一个 `translate(50px, 0)`，最终的矩阵就是 T(50, 0) 乘以绕原点的旋转矩阵，计算样式里的 e 参数会出现 50 这个数字，而旋转变换的 cosθ 与 sinθ 反映在 a、b、c、d 四个位置。通过观察这六个数字，可以把「函数串联」「原点平移」「矩阵合成」三件事一眼对上，比手算坐标靠谱得多。

## 常见坑

- 把 transform-style 或 perspective 设在变形元素自己身上。这两个属性要设在父元素上，设在子元素上对子元素自身的 3D 效果不起作用。
- 没设 perspective 就写 translateZ 或 rotateY，看不到立体效果，误以为函数写错了。
- preserve-3d 的父元素上顺手写了 overflow: hidden 或 opacity，导致子元素被强制扁平化，立体结构塌掉。
- 忘了 transform-origin 默认在中心。绕角旋转要从 left top、right bottom 这些值写起。
- 多个函数顺序写反，比如先旋转再平移和先平移再旋转，元素走的路径完全不同。
- 把 matrix 的倾斜参数记反。skew(ax, ay) 对应 matrix(1, tan(ay), tan(ax), 1, 0, 0)，c 位置才是 x 方向倾斜角的正切。
- 3D 里去找 skew3d。不存在 3D 倾斜，z 轴不能倾斜。
- 误以为 scaleZ 对任何元素都有效。z 轴缩放看的是厚度，平面元素看不出来。
- 翻转卡片忘了给背面预设 rotateY(180deg)，翻过来看到的是镜像内容。

## 面试官会问什么

**问：CSS3 中新增的变形怎么用？有哪些属性？**

答：变形通过 transform 属性施加变形函数，包括平移、旋转、缩放、倾斜、矩阵，分为 2D 和 3D 两类。六个相关属性：transform 指定变形函数；transform-origin 设置变形原点；transform-style 设置子元素是否在 3D 空间呈现，取值 flat 和 preserve-3d；perspective 设置透视距离，父元素上写；perspective-origin 设置观察视点位置；backface-visibility 设置元素背面是否可见。

**问：2D 变形有哪些函数，matrix 的作用是什么？**

答：2D 变形函数有 translate（位移，含 translateX、translateY）、scale（缩放，含 scaleX、scaleY）、rotate（旋转）、skew（倾斜，含 skewX、skewY）和 matrix。matrix 接收六个参数对应 3×3 矩阵，是所有 2D 变形的底层实现，浏览器会把各类变形函数都转换成矩阵运算。它还能实现函数没有的效果，例如用 matrix(-1, 0, 0, 1, 0, 0) 做水平镜像，用 matrix(1, 0, 0, -1, 0, 0) 做垂直镜像。

**问：为什么用 3D 变形一定要设置 perspective？**

答：perspective 定义了观察者到 z=0 平面的距离，也就是景深。不设置时 z 轴上所有点被平铺到同一个平面，没有近大远小的透视效果，translateZ、rotateY 这类 3D 操作看起来只是普通的平面变形，没有立体感。perspective 值越小透视越强烈，值越大越平缓。

**问：preserve-3d 和 backface-visibility 分别解决什么问题？**

答：preserve-3d 写在父元素上，让子元素保留自己的 3D 空间位置，而不是被压平到父元素的平面。立方体的六个面如果不设 preserve-3d 会塌成一张平面。backface-visibility: hidden 写在子元素上，元素旋转超过 90 度露出背面时不再显示，翻转卡片时正反面各设 hidden 才能保证同一时刻只看到一面。

**问：变换函数串联时顺序会影响结果吗？**

答：会。变换是矩阵相乘，矩阵乘法不满足交换律。比如先 translate 再 rotate 是平移之后绕新位置中心旋转，先 rotate 再 translate 是旋转后沿旋转过的坐标系平移，轨迹不同。写 transform 时多个函数用空格分隔，从左到右依次作用。

**问：3D 变形有哪些函数，有没有 3D 倾斜？**

答：3D 变形有 translate3d、rotateX/rotateY/rotateZ、rotate3d、scale3d 和 matrix3d。没有 3D 倾斜，skew 只有 2D 形式。matrix3d 接收 16 个参数，对应 4×4 矩阵，位移分量放在第 13、14、15 个参数位置，一般项目里不手写，而是用现成的 3D 函数。

## 总结

这篇内容的主体是六个属性加两套函数加一个矩阵。六个属性里，transform 和 transform-origin 管自己，perspective 这一族和 transform-style 管子元素在 3D 中的呈现，backface-visibility 管子元素翻到背面的显示；两套函数里 2D 五个、3D 四个，matrix 是底层，matrix3d 是 4×4 矩阵；还有一个贯穿全篇的原则是 3D 必须先有 perspective 才有景深。

面试前把第十节的立方体 Demo 自己敲一遍、拖一拖、改改三个参数，比背定义有效得多。变形这一块在面试里不会被追问到数学证明的程度，但「六个属性分别设在谁身上」「matrix 怎么实现镜像」「perspective 不设会怎样」这三个问题几乎必问，记住就算过关。

---

⬅️ 上一篇：[渐进增强和优雅降级](/2026/12/05/duiyi/1679-interview-m02-013/) ｜ 下一篇：[渐进式渲染](/2026/12/05/duiyi/1681-interview-m02-015/) ➡️ ｜ 返回模块 ｜ 所属合集
