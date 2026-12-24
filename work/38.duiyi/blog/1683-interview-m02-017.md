---
disableNunjucks: true
title: "堆叠上下文：层叠等级、层叠顺序与六类实战示例"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "02 CSS"]
---

# 堆叠上下文：层叠等级、层叠顺序与六类实战示例

> **合集**：笔面试专题 ｜ **模块**：02 CSS ｜ **阅读**：约 24 分钟

「简述什么是层叠上下文、层叠等级、层叠顺序」是一道区分度很高的 CSS 题：背得出定义的人多，能在嵌套结构里判断谁盖住谁的人少。很多人写 `z-index: 9999` 却发现元素还是被压在下面，根子就出在层叠上下文和比较规则没搞懂。这篇把三维概念、三种创建方式、七层层叠顺序、三条比较规则和六个实战示例串起来，最后给一份可以直接说出口的答题口径。

## 你将学到

- 层叠上下文的三维模型：x、y、z 三轴，z 轴指向观察者。
- 创建层叠上下文的三种方式：根元素、定位加 z-index、CSS3 新属性。
- 层叠等级与层叠顺序的区别：一个是概念等级，一个是具体的七层图。
- 七层层叠顺序从底到顶：背景边框、负 z-index、块盒、浮动盒、行内盒、z-index 0 或 auto、正 z-index。
- 比较规则：同一上下文内按顺序与 z-index；跨上下文往上找父级；完全相同则后来居上。
- 六个典型示例：99 被 1 盖住、relative 不加 z-index、z-index: 0 的差别、负值反转、父子嵌套综合、flex 影响。
- 面试答题口径与常见的判断误区。

## 一、三维视角：层叠上下文到底是什么

平时我们看到的是一个平面的 HTML 文档：元素在页面上从左到右横着排（x 轴），从上到下竖着排（y 轴）。但实际上元素活在三个维度里，第三个维度是 z 轴，方向从屏幕内指向屏幕外的观察者，也就是朝着你的脸。

当两个元素在平面上重叠时，谁盖住谁就看它们在 z 轴上谁更靠近观察者。层叠上下文就是 HTML 里的这样一个三维概念：一个元素如果拥有层叠上下文，它在 z 轴上就高人一等，离观察者更近，相对其他元素更容易盖在别人上面。通俗地说，层叠上下文是一个「层级归属标记」，有它的元素和没有它的元素，在 z 轴的排序里有完全不同的参与方式。

要强调的是，z 轴不是靠随便写 z-index 数值大就能比较的。一个元素能不能用 z-index 大幅度往前挤，取决于它是不是处在层叠上下文里、以及它处在哪一层。理解这一点需要先知道两件事：怎么创建层叠上下文，以及层叠顺序那张图长什么样。

## 二、创建层叠上下文的三种方式

源码把创建层叠上下文的方式归成三类，记住这三类就能覆盖绝大多数场景。

第一类，根元素 html 天生就是层叠上下文，也叫根层叠上下文。页面什么都不设置的时候，整棵文档树只有这一个层叠上下文，所有元素都在它里面，按正常规则来排序。

第二类，普通元素同时满足 `position` 非 static 且设置了 `z-index`（并且值不为 auto）。注意这里有两个条件必须同时成立：光有定位没有 z-index 不行，光有 z-index 没有定位也不行（除了后面会讲到的 flex 和 grid 子项）。典型写法是：

```css
.box {
  position: relative;
  z-index: 1;
}
```

第三类，CSS3 新增属性带来的一批创建条件，源码里明确点名了 transform、filter、opacity 小于 1、mix-blend-mode 非 normal，此外还有 flex 和 grid 子项设置 z-index 等：

```css
.layer-transform {
  transform: translateZ(0);
}

.layer-opacity {
  opacity: 0.99;
}

.layer-filter {
  filter: blur(0);
}

.layer-blend {
  mix-blend-mode: multiply;
}
```

这些新属性本身看上去和层级无关，但它们都会让元素创建层叠上下文。这一点非常重要，因为初学者经常只记「定位加 z-index」，结果遇到 flex 布局或者带 transform 的容器就判断失误。后面例六会专门讲这种情况。

可以顺手记一个判断顺序：拿到一个元素要判断它有没有层叠上下文，先看它是不是 html；再看它有没有定位并且 z-index 不是 auto；最后看它有没有 transform、opacity、filter 等新属性，或者它是不是 flex 子项且 z-index 不为 auto。三条走一遍就有答案。

## 三、层叠等级与层叠顺序：两个容易混的概念

面试题里同时问了层叠等级和层叠顺序，这两个词听起来很像，含义却不同。

**层叠等级**，英文 stacking level，是一个偏概念的说法：在同一个层叠上下文中，等级越大，元素越靠前，在 z 轴上离观察者越近。它表达的是「谁在谁前面」的相对关系。

**层叠顺序**，英文 stacking order，是具体规则，是真正决定等级高低的那张顺序表。CSS 2.1 规范里给出了一个从下到上的排列，源码里的图可以转成下面这张表：

| 从低到高（从下往上） | 层的内容 | 说明 |
|---|---|---|
| 第 1 层 | 层叠上下文的背景与边框 | 根元素或创建者的背景边框 |
| 第 2 层 | z-index 为负的元素 | 数值越小越靠下 |
| 第 3 层 | 普通流中非行内的块级子孙 | 普通块盒，比如 div |
| 第 4 层 | 非定位的浮动元素 | float: left 或 right 的盒子 |
| 第 5 层 | 普通流中的行内子孙 | 行内盒，比如文字、span |
| 第 6 层 | z-index 为 auto 的定位元素或 z-index: 0 | 定位且没设 z-index |
| 第 7 层 | z-index 为正的定位元素 | 数值越大越靠上 |

关键理解就一句话：**不是 z-index 设多大都行**。如果元素处在「块盒」这一层，就算把 z-index 设成 999999，也越不过上面的浮动盒和行内盒那一层，因为层与层之间有先后顺序，只有处在同一层时才比较 z-index 数值。反过来，一个元素的 z-index 是负值，那它永远排在根或父级层叠上下文的背景之上、块盒之下，不可能靠修改别的属性让它跑到块盒之上，除非改变它的父上下文。

把这七层背下来的口诀是「背景边框在底，负值其次，块盒之后浮动，浮动之后行内，行内之后零，最后一层正数」。真正做题时对照表格一层一层对号入座即可，不必硬背。

## 四、比较规则：谁盖住谁的三条判断法

知道了顺序表，还要知道拿谁跟谁比。源码给出了三条比较规则，可以当成做题的唯一依据。

**规则一：两个元素在同一个层叠上下文中。** 直接按层叠顺序图比较，看它们各自落在哪一层；如果落在同一层，再比较 z-index 数值的大小；如果 z-index 也相同，看后来居上。

**规则二：两个元素不在同一个层叠上下文中。** 比较它们各自所处的层叠上下文的等级，而不是比较两个元素自己的层叠等级。源码里给了一个比喻：省级领导的小保姆都比县级领导的秘书等级高，因为比的是领导，不是秘书。放到 DOM 里，就是往上找各自最近的产生层叠上下文的祖先，比这两个祖先谁更靠前。

**规则三：等级、顺序都相同。** 这时由 DOM 顺序决定，HTML 里靠后的那个元素盖住靠前的那个，也就是「后来居上」。

三条规则的顺序不能乱：先看是不是同一个上下文，跨上下文先去比父级上下文；同上下文再看层和数值；全都分不出时才用 DOM 顺序。很多看起来奇怪的层级现象，用规则二一解释就能明白。

## 五、最快理解：两个 div 重叠的默认情况

先用一个最小例子建立直觉。两个同样大小的 div，第二个设置 `margin-top: -100px` 向上移动，和第一个重叠。两个元素都处在根层叠上下文中，都是普通块级元素，按规则一比较：它们都在第 3 层块盒这一层，z-index 都是 auto 没法比数值，于是规则三生效，DOM 里靠后的 two 盖住了 one。

```css
.one {
  width: 200px;
  height: 200px;
  background: #3498db;
}

.two {
  width: 200px;
  height: 200px;
  margin-top: -100px;
  background: #e74c3c;
}
```

现在给 one 加上 `position: relative; z-index: 1`，情况立刻改变：one 产生了自己的层叠上下文，它的 z-index 是 1，two 是普通块盒没有定位，两者在同一个根层叠上下文中比较时，one 处在第 7 层（正 z-index），two 在第 3 层（块盒），所以 one 盖住了 two，蓝色跑到了红色上面。

这个例子演示了两件事：默认情况下不写定位时就是「后来居上」；给前面的元素加定位和 z-index 能把它抬到后面元素之上。后面的六个实例都是这个逻辑的变体。

## 六、实例一：为什么 z-index 99 被 z-index 1 盖住

这是最能体现「跨上下文比父级」的例子。两个父级 one 和 two，分别设置 relative 和 z-index，各自成为层叠上下文，各自内部放一个子元素 child：

```css
.one {
  position: relative;
  z-index: 1;
  width: 200px;
  height: 200px;
  margin-top: -100px;
  background: #3498db;
}

.two {
  position: relative;
  z-index: 2;
  width: 200px;
  height: 200px;
  margin-top: -100px;
  background: #e74c3c;
}

.child-one {
  position: relative;
  z-index: 99;
  width: 100px;
  height: 100px;
  background: #2ecc71;
}

.child-two {
  position: relative;
  z-index: 1;
  width: 100px;
  height: 100px;
  background: #f1c40f;
}
```

只看数字会很困惑：child-one 的 z-index 是 99，child-two 是 1，结果黄色盖住了绿色。原因在于两个子元素分别处在 one 和 two 这两个不同的层叠上下文里。按规则二，不能拿 99 和 1 比，要往上找各自所处的层叠上下文：child-one 往上找找到 one，child-two 往上找找到 two。one 的 z-index 是 1，two 的 z-index 是 2，two 的上下文排在更前，所以 two 里的所有内容，包括 child-two，都整体盖在 one 里的所有内容之上。这就是源码里说的「重复现象」，比的是领导而不是秘书。

面试时把这个例子讲出来，就已经证明真正理解了规则二。判断口诀是：遇到 z-index 特别大却被小的盖住，先往上找它的父级上下文，再比父级的 z-index。

## 七、实例二与实例三：relative 不加 z-index 的差别

实例二：box1 和 box2 都只设 `position: relative`，没有设置 z-index（也就是 z-index 为 auto）。按创建条件，定位加 z-index 不为 auto 才产生层叠上下文，只定位不写 z-index 不产生层叠上下文。所以两个 box 都还在根层叠上下文里，分别放一个 child1 和 child2，两个子元素也都在根上下文里，直接按规则一比 z-index 数值。

```css
.box1 {
  position: relative;
  width: 200px;
  height: 200px;
  background: #3498db;
}

.box2 {
  position: relative;
  width: 200px;
  height: 200px;
  margin-top: -100px;
  background: #e74c3c;
}

.child1 {
  position: relative;
  z-index: 10;
  width: 100px;
  height: 100px;
  background: #2ecc71;
}

.child2 {
  position: relative;
  z-index: 5;
  width: 100px;
  height: 100px;
  background: #f1c40f;
}
```

这里 child1 的 z-index 10 大于 child2 的 5，所以 child1 在 child2 上面，两者都在根上下文里直接比较，不涉及父级。

实例三：给 box1 和 box2 都加上 `z-index: 0`。此时两个 box 各自成为层叠上下文，两个子元素落在不同的上下文里，不能直接比较了。按规则二，往上找各自所属的上下文，box1 和 box2 的 z-index 都是 0，等级相同；接着按规则三，DOM 中靠后的 box2 在上面，因此 box2 的 child2 盖住 box1 的 child1，哪怕 child1 的 z-index 是 10。

```css
.box1 {
  position: relative;
  z-index: 0;
  width: 200px;
  height: 200px;
  background: #3498db;
}

.box2 {
  position: relative;
  z-index: 0;
  width: 200px;
  height: 200px;
  margin-top: -100px;
  background: #e74c3c;
}
```

实例二和实例三之间只差了一行 `z-index: 0`，结果完全反过来。这个对比非常值得记住：relative 加不加 z-index 决定的是「要不要另立山头」，一旦另立山头，内部的 z-index 再大也只能在这个山头内部排序。

## 八、实例四：z-index 为负的元素什么时候在最底下

实例四演示负 z-index 的行为。一个普通块元素 box 包着一张图片 img，img 设置 `position: relative; z-index: -1`。img 往上找，最近的层叠上下文是根层叠上下文，于是两个元素都在根上下文中比较：box 是普通块盒，处在第 3 层；img 是负 z-index，处在第 2 层，位于块盒之下。结果是 box 盖住了图片，图片看起来被蓝色方块压在下面。

```css
.box {
  width: 200px;
  height: 200px;
  background: #3498db;
}

.box img {
  position: relative;
  z-index: -1;
  width: 100px;
  height: 100px;
}
```

接下来做反转：给 box 也加上定位和一个很大的 z-index，比如 `position: relative; z-index: 10`。这时 box 自己成了层叠上下文，img 往上找时，找到的最近层叠上下文变成了 box。注意规则二，img 和 box 的关系不再是两个元素在根上下文里比较，而是 img 属于 box 这个上下文内部。img 位于 box 的背景之上还是之下？box 的背景和边框永远在它自己上下文的最底层，也就是第 1 层，img 即使是负 z-index 也处在第 2 层，还是排在背景之上，所以图片反而显示出来了，盖在了蓝色的背景上。至于 box 和外部其他元素怎么比，比的是 box 自己的 z-index 10。

```css
.box {
  position: relative;
  z-index: 10;
  width: 200px;
  height: 200px;
  background: #3498db;
}
```

这个例子最反直觉的地方是：z-index 为负的元素并不是永远在父元素下面，它只在「它的最近层叠上下文不是父元素」时才能跑到父元素下面；一旦父元素自己成为层叠上下文，父元素的背景始终是所有子孙的底。

## 九、实例五：多层嵌套的综合判断

把前面几个规则合在一起。parent 设 `position: relative; z-index: 1`，是一个层叠上下文；它里面有两个子元素 child1 和 child2，child1 的 z-index 比较大，child2 的 z-index 是 -1，child2 里还有两个子元素 child2-1（z-index: 9）和 child2-2。

判断谁盖住谁分三步。第一步，child1 和 child2 都在 parent 这个层叠上下文里比较：child1 是正 z-index，在上；child2 是负 z-index，在下；所以 child1 盖住 child2 以及 child2 里面的所有内容。第二步，child2 里面的 child2-1 和 child2-2 相比，它们都在 child2 的上下文里？这里要注意：child2 自己虽然 z-index 是负的，但它设了定位和 z-index，所以它也是层叠上下文。但这不影响 child2-1 和 child2-2 的互相比较，它们两个一个 z-index 9、一个没设，按规则 child2-2 是普通块盒在第 3 层，child2-1 在第 7 层，child2-1 盖住 child2-2。第三步，child2 的 z-index 是负的会不会导致它的子元素整个跑到 parent 的背景下？不会，因为 parent 的背景在上文已经说过，永远在 parent 上下文的最底层，child2 即使 z-index 为负，也是排在 parent 的背景之上、其他块盒之下的层级，child2 的子元素跟着 child2 整体排在那一层。child1 打开后仍然在最顶层，因为它在 parent 里是正 z-index 那一层。

```css
.parent {
  position: relative;
  z-index: 1;
  width: 240px;
  height: 240px;
  background: #ecf0f1;
}

.child1 {
  position: relative;
  z-index: 2;
  width: 120px;
  height: 120px;
  background: #3498db;
}

.child2 {
  position: relative;
  z-index: -1;
  width: 160px;
  height: 160px;
  margin-top: -60px;
  background: #e74c3c;
}

.child2-1 {
  position: relative;
  z-index: 9;
  width: 80px;
  height: 80px;
  background: #2ecc71;
}

.child2-2 {
  width: 80px;
  height: 80px;
  background: #f1c40f;
}
```

这个示例的考点是「整体性」：一个层叠上下文里的所有子孙打包成一个整体参与它所在层级的排序，内部再怎么比较，也越不出这个整体的层级。只要记住这一句，再复杂的嵌套都能拆成「先比外层上下文，再看内部」两步。

## 十、实例六：CSS3 属性与 flex 带来的规则变化

实例六演示新属性对层叠上下文的影响。外层 parent 只设了 z-index 但没有定位，所以它只是一个普通元素而不是层叠上下文；child 设置 `position: relative; z-index: -1`。child 往上找层叠上下文找到根，于是 child 是负 z-index 第 2 层，parent 是普通块盒第 3 层，parent 盖住 child，child 看不见。

```css
.parent {
  width: 240px;
  height: 240px;
  background: #3498db;
}

.child {
  position: relative;
  z-index: -1;
  width: 120px;
  height: 120px;
  background: #2ecc71;
}
```

接着给最外层容器设置 `display: flex`。此时规则发生变化：父元素是 flex 容器，子元素如果 z-index 不为 auto，即使没有定位，该子元素也会成为层叠上下文（这是 CSS Flexible Box Layout 规范规定的，比 CSS 2.1 时代更宽的条件）。child 因为有 z-index: -1，成了层叠上下文，child 往上找时找到的是 parent 吗？不完全对，这里发生两件事：第一，child 自己成了层叠上下文，它内部的元素归属它管理；第二，parent 因为 flex 子项的关系，它的层级参与方式改变。按源码的说法，child 往上找找到 parent，parent 从普通元素变成层叠上下文（处在背景层），child 反而盖住了 parent。实际判断时抓住核心：flex 子项 + z-index 不为 auto = 创建层叠上下文，这会改变 child 和 parent 的背景边框层的相对关系。

```css
.outer {
  display: flex;
  width: 240px;
  height: 240px;
  background: #ecf0f1;
}

.parent {
  width: 240px;
  height: 240px;
  background: #3498db;
}

.child {
  position: relative;
  z-index: -1;
  width: 120px;
  height: 120px;
  background: #2ecc71;
}
```

同样的现象在 CSS3 的 transform 非 none、filter 非 none、opacity 非 1、mix-blend-mode 非 normal 的属性上也会出现：任何让元素创建层叠上下文的属性，都会重新划分「谁是父级、谁在内部」的关系。面试时能说出「给容器加 transform 或者 opacity 会导致层叠行为变化，出现 z-index 失效」的排查线索，会显得很老练。实际项目里遇到「加了动画之后层级突然不对」，第一反应就该是检查动画有没有引入 transform 或 opacity，把容器变成了新的层叠上下文。

## 十一、把六个示例放到一个可运行页面里

下面这个页面把前三个实例放在一起对比，打开之后可以直接看到三种写法的覆盖结果，改一改注释里的属性就能复现后面的实例。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>堆叠上下文示例</title>
  <style>
    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      padding: 20px;
      font-family: "Microsoft YaHei", sans-serif;
      background: #ffffff;
    }

    .section {
      margin-bottom: 30px;
    }

    .section h3 {
      margin: 0 0 8px 0;
      font-size: 14px;
      color: #606266;
    }

    .stage {
      position: relative;
      width: 260px;
      height: 220px;
    }

    /* 示例一：99 被 1 盖住 */
    .one {
      position: relative;
      z-index: 1;
      width: 160px;
      height: 160px;
      background: #3498db;
      color: #ffffff;
      padding: 8px;
    }

    .two {
      position: relative;
      z-index: 2;
      width: 160px;
      height: 160px;
      margin-top: -100px;
      margin-left: 60px;
      background: #e74c3c;
      color: #ffffff;
      padding: 8px;
    }

    .child-one {
      position: relative;
      z-index: 99;
      width: 80px;
      height: 80px;
      margin-top: 40px;
      background: #2ecc71;
    }

    .child-two {
      position: relative;
      z-index: 1;
      width: 80px;
      height: 80px;
      margin-top: 40px;
      background: #f1c40f;
    }

    /* 示例二：两个 relative 都不设 z-index */
    .flat-one {
      position: relative;
      width: 160px;
      height: 160px;
      background: #3498db;
    }

    .flat-two {
      position: relative;
      width: 160px;
      height: 160px;
      margin-top: -100px;
      margin-left: 60px;
      background: #e74c3c;
    }

    .flat-child-1 {
      position: relative;
      z-index: 10;
      width: 80px;
      height: 80px;
      margin-top: 40px;
      background: #2ecc71;
    }

    .flat-child-2 {
      position: relative;
      z-index: 5;
      width: 80px;
      height: 80px;
      margin-top: 40px;
      background: #f1c40f;
    }
  </style>
</head>
<body>
  <div class="section">
    <h3>示例一：父级 z-index 1 与 2，子级 99 被 1 盖住</h3>
    <div class="stage">
      <div class="one">
        one
        <div class="child-one"></div>
      </div>
      <div class="two">
        two
        <div class="child-two"></div>
      </div>
    </div>
  </div>

  <div class="section">
    <h3>示例二：两个 relative 都不设 z-index，子级直接比 10 和 5</h3>
    <div class="stage">
      <div class="flat-one">
        <div class="flat-child-1"></div>
      </div>
      <div class="flat-two">
        <div class="flat-child-2"></div>
      </div>
    </div>
  </div>
</body>
</html>
```

第一个舞台里，one 和 two 的 z-index 分别是 1 和 2，two 的层级更高，所以 two 整体盖在 one 上，child-one 的 z-index 99 再大也翻不出去，被 child-two 的黄色压住。第二个舞台里两个父元素都没设 z-index，不产生层叠上下文，两个子元素同在根上下文，直接比 10 和 5，绿色盖过黄色。把第二个舞台里 `.flat-one` 和 `.flat-two` 各加上 `z-index: 0`，刷新页面就能看到结果反转，黄色跑到绿色上面，这就是实例三。

再试着把 `.one` 的 z-index 删掉，会发现 one 不再产生层叠上下文，child-one 和 two 在根上下文里直接比较，child-one 的 99 大于 two 的 2，绿色又跑到红色上面去了。动手改这几行属性，比看文字描述有感觉得多。

## 十二、面试答题口径

把全文压缩成一段可以直接背的话：

层叠上下文是 HTML 中的三维概念，元素存在于 x、y、z 三个维度，z 轴由屏幕内指向观察者。拥有层叠上下文的元素在 z 轴上离观察者更近，会在层叠显示上优先。创建层叠上下文有三种方式：根元素 html 天生是；定位为 absolute 或 relative 且 z-index 不为 auto 的元素；CSS3 的 transform、filter、opacity 小于 1、mix-blend-mode 非 normal 等属性，以及 flex 子项设置 z-index 的情况。

层叠等级是概念上同一层叠上下文中元素在 z 轴上的前后等级，等级越大越靠前；层叠顺序是具体规则，从下到上依次是：层叠上下文的背景和边框、负 z-index、块盒、浮动盒、行内盒、z-index 为 auto 或 0 的定位元素、正 z-index。同一层叠上下文里按这张顺序图比较，同一层再比 z-index 数值；不在同一个层叠上下文里，则比较它们各自所属的层叠上下文的等级，也就是往上找到各自的父级上下文再比；如果等级和顺序都相同，则按 DOM 顺序后来居上。

答完这一段，可以补一句「需要注意 z-index 再大也不能越过不同层，负 z-index 也不会跑到父元素的背景之下」，然后等面试官追问示例。

## 十三、z-index 不生效时的排查清单

理解了规则之后，回头看看项目里最常遇到的「z-index 不生效」问题，可以整理成一张排查清单。面试时如果被问到「z-index 设置无效怎么办」，按这张清单作答会很有条理。

**第一条：检查元素有没有形成定位。** 在 CSS 2.1 的规则里，z-index 只对定位元素生效，`position` 为 static 时写 z-index 等于没写。不过要注意 flex 和 grid 的子项例外，子项的 z-index 即使不定位也会生效并创建层叠上下文。

```css
/* 错误：z-index 对 static 元素无效 */
.box {
  z-index: 10;
}

/* 修正：加上定位 */
.box {
  position: relative;
  z-index: 10;
}
```

**第二条：检查父级是不是层叠上下文，且父级层级不够。** 这是最常见的原因。子元素 z-index 写得再大，如果父元素形成的层叠上下文层级比对手低，子元素整体都会被压住。修法有两种：把父元素的 z-index 调高，或者把子元素从父上下文里提出来（用 portal 挂到 body 上，或者把父上下文合并掉）。源码里实例一讲的就是这个现象。

**第三条：检查有没有新属性意外创建了层叠上下文。** 父元素上随手加的 `opacity: 0.9`、`transform: translateZ(0)`、`filter: blur(0)`、`will-change: transform`、`isolation: isolate` 都会创建新的层叠上下文。排查时在开发者工具里逐项取消勾选，找到是哪个属性改变了层级结构。

**第四条：检查元素是不是在层叠顺序的较低层。** 比如负 z-index 的元素天然排在块盒下面，块盒里的元素天然排在浮动元素下面，这个不是设立上下文的问题，而是元素本身处在较低层。修法是把定位和正 z-index 加上，或者改变它在 DOM 里的层级位置。

**第五条：检查父元素的 overflow 和裁剪。** 如果父元素设置了 `overflow: hidden`，子元素飞出去的 z-index 再高也只是被裁掉，看起来像层级不够。这类问题不是层叠规则能解决的，需要调整结构或者把浮层提到裁剪容器之外。

下面把常见的「修法」写成一段对照代码：

```css
/* 弹层被压在页面内容下面：排查父级层叠上下文 */
.page-section {
  position: relative;
  z-index: 1;
}

.tooltip {
  position: absolute;
  z-index: 100;
  /* 如果 .tooltip 在 .page-section 内部，它最多只能和 .page-section 的层级同进同退 */
}

/* 修法一：提高父级层级 */
.page-section {
  z-index: 10;
}

/* 修法二：把浮层挂到 body 下，脱离原来的父上下文 */
.modal-root {
  position: fixed;
  z-index: 1000;
}
```

这里再补一个细节：`position: fixed` 的元素本身就会创建层叠上下文，而且它的包含块视口有关，通常比普通定位元素更容易「跳出去」。做全屏弹层时把节点挂到 body 下并设置 fixed 加高 z-index，是最省心的做法。另外也可以用 `isolation: isolate` 显式地给某个容器划出一个独立的层叠上下文，比如给组件根元素设上，让组件内部的 z-index 升降不会影响到外部布局，这是组件化项目里隔离层级冲突的常用技巧。

```css
.widget {
  isolation: isolate;
}
```

还有一类常见场景是 hover 时弹出下拉菜单，结果菜单被相邻的卡片挡住。原因一般是卡片本身设了 position 和 z-index，而菜单在卡片的上下文里。修法是在 hover 时提高卡片自己的 z-index（保证它在兄弟卡片中排到最前），而不是只调菜单的 z-index。

```css
.card {
  position: relative;
  z-index: 1;
}

.card:hover {
  z-index: 10;
}

.card-menu {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 999;
}
```

这段代码的解释是：菜单在卡片上下文内部，999 只能在卡片内部排序；卡片跟兄弟卡片比较时，hover 把卡片的 z-index 提高，整个卡片连同菜单一起浮到别的卡片之上。

最后补充一个容易混淆的区分：层叠上下文和 BFC 块级格式化上下文是两个不同层面的概念。BFC 管的是布局，规定内部块级盒子怎么排列以及如何隔离外边距；层叠上下文管的是绘制顺序，规定元素在 z 轴上谁先画谁后画。有些属性会同时创建两者，比如根元素、float、position 为 absolute 的定位元素；有些属性只创建其中一个，比如 overflow: hidden 创建 BFC 但不创建层叠上下文，transform 创建层叠上下文但不创建 BFC，opacity 小于 1 也是只创建层叠上下文。面试里如果两个概念一起被问，把这句话说出来，能避免被追问时混淆。

## 常见坑

- 以为 z-index 数值大就一定能盖住别人，忽略跨层叠上下文时要先比父级上下文。
- 记错创建条件，只设 position: relative 不写 z-index 并不会创建层叠上下文。
- 忽略 CSS3 属性和 flex 子项也会创建层叠上下文，加一个 opacity 或 transform 就把层级结构改了。
- 把 z-index 为负理解为「比父元素还靠下」，实际上它永远在父级上下文的背景之上。
- 混淆层叠等级和层叠顺序的含义，答题时说不清哪个是概念哪个是规则。
- 把层叠顺序中的浮动盒和行内盒位置记反。顺序是块盒、浮动盒、行内盒，行内内容盖在浮动之上。
- 用 DOM 顺序当第一比较依据，实际上它只是同层同数值时的兜底规则。
- 忘了层叠上下文具有整体性：内部所有子孙打包成整体参与外层比较。

## 面试官会问什么

**问：什么是层叠上下文、层叠等级和层叠顺序？**

答：层叠上下文是 HTML 的三维概念，元素在 x、y、z 三维空间中，z 轴指向观察者，拥有层叠上下文的元素在 z 轴上更靠近观察者。层叠等级是概念上同一层叠上下文内元素在 z 轴上的前后等级，等级越大越靠前。层叠顺序是具体的规则，从底到顶依次为：上下文背景边框、负 z-index、块盒、浮动盒、行内盒、z-index 为 auto 或 0、正 z-index。

**问：怎么创建一个层叠上下文？**

答：三种方式。第一根元素 html 天生是层叠上下文；第二元素 position 非 static 且 z-index 不为 auto；第三 CSS3 新属性，比如 transform 非 none、filter 非 none、opacity 小于 1、mix-blend-mode 非 normal，以及 flex 或 grid 的子项 z-index 不为 auto 等。

**问：两个不在同一个层叠上下文中的元素，怎么判断谁在上面？**

答：不能直接比较它们自己的 z-index，要往上找各自所属的层叠上下文，比较这两个上下文的等级。就像省级领导的小保姆比县级领导的秘书等级高，比的是领导不是秘书。父级上下文等级高的那一方，它内部的所有子孙都整体盖在另一方的子孙之上。

**问：为什么 z-index 设了很大还是被盖住？**

答：常见原因有两个。一是元素所在的是普通层叠上下文，被父级上下文整体压住了，父级的 z-index 比对方的父级低。二是元素没有形成定位或者 z-index 写在非定位元素上不生效。排查时网上找到它的最近层叠上下文祖先，比较祖先的等级，而不是盯住元素自己的数值。

**问：z-index 为负的元素一定在父元素下面吗？**

答：不一定。如果父元素自己创建了层叠上下文，那么父元素的背景和边框是这个上下文的最底层，负 z-index 元素仍然在父元素背景之上；只有当负 z-index 元素的最近层叠上下文不是父元素时，它才可能被父元素的普通块盒盖住，因为它处在块盒那一层的下面。

**问：加了动画或者 transform 之后层级变了，可能是什么原因？**

答：transform 非 none、opacity 小于 1、filter 非 none 等属性会让元素创建新的层叠上下文，改变了它和子孙的层级归属关系，原来基于根上下文比较的 z-index 现在变成了新的父上下文内部排序，自然会出现层级变化。排查时检查动画或过渡里有没有动这些属性。

## 总结

这道题的知识骨架是「一个概念、三种创建方式、七层层叠顺序、三条比较规则、六个示例」。层叠上下文负责划定范围，层叠顺序负责排出层次，比较规则负责在嵌套时找到正确的比较对象。最核心的一句是规则二：跨上下文时比的是父级上下文，元素自己的 z-index 只在同一个上下文内部才有效。把这句话写在草稿纸上，做题时先圈出每个元素的最近层叠上下文，再按层号和数值逐个比较，基本不会判断错。

复习时把第十一节的页面打开，把示例一的 z-index 来回改几次，再把示例二加上 `z-index: 0` 看反转，比背定义有效得多。面试能边画图边把示例一讲清楚，这道题就能拿满分。

---

⬅️ 上一篇：[CSS渲染性能优化](/2026/12/05/duiyi/1682-interview-m02-016/) ｜ 下一篇：[CSS3 遮罩](/2026/12/05/duiyi/1684-interview-m02-018/) ➡️ ｜ 返回模块 ｜ 所属合集
