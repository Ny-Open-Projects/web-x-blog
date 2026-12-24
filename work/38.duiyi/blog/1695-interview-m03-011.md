---
disableNunjucks: true
title: "DOM 事件传播机制：捕获、冒泡与事件委托"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# DOM 事件传播机制：捕获、冒泡与事件委托

> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 19 分钟

事件委托几乎是前端面试的必问题，但很多人只能背出「利用冒泡」，再往下问冒泡和捕获的顺序、为什么捕获阶段不触发事件、addEventListener 第三个参数是什么，就答不上来了。本篇从浏览器发展史讲起，把冒泡流、捕获流、DOM 三阶段、addEventListener 的绑定方式一路讲到事件委托的两大优点，并给出可以直接在控制台复现的验证代码。读完你对事件流的理解会从记忆变成可推导。

## 你将学到

- 事件为什么会出现在浏览器端，以及事件流问题的由来
- IE 冒泡流与网景捕获流的传播方向差异
- DOM 标准三阶段的划分，以及捕获阶段不触发事件的含义
- addEventListener 第三个参数与事件阶段监听点的关系
- event.target 与 event.currentTarget 的区别
- 事件委托的实现方式、两大优点与不冒泡的例外
- 阻止传播、阻止默认行为、移除监听的正确写法

## 一、事件从哪里来：一段浏览器简史

事件并不是一开始就存在于网页里的。它最早出现在 IE3 和网景 2 时代，出现的动机非常朴素：**分担服务器端的运算负担**。

在那个拨号上网的年代，几乎所有交互与计算都放在服务器上完成。用户在页面上的每一次操作，都要把表单提交回服务器，服务器算完再把整页 HTML 发回来。这种模式效率极低，网络往返一次就要等好几秒。JavaScript 语言的加入让简单交互和计算可以在客户端完成，页面上的点击、输入、滚动这些动作需要有个统一的形式被程序感知，事件这个机制就随之出现了。

事件出现之后，浏览器厂商遇到一个非常有趣的问题：**页面上的哪一部分「拥有」某个事件？**

想象一个同心圆靶子，你点中了圆心，外圈的圆环算不算被点中了？再想象墙上挂了一幅画，你点中了画里的人，画框算不算被点到？墙算不算被点到？这个物理直觉问题在两家浏览器厂商那里得出了一致的观点：都算，外圈和墙都被点到了。但是他们的具体实现方向恰好相反，于是就有了两套事件流模型。

## 二、IE 的冒泡流：从最具体到最不具体

IE 采用的事件传播模型叫冒泡流。它的方向是从最具体的元素开始，逐层向上传播到最不具体的节点。代码里写出来就是这样一个顺序：

```text
div -> body -> html -> document -> window
```

点击页面里的一个 div 时，事件先在 div 上触发，然后传到父元素 body，再传到 html，再传到 document。现代浏览器在早期标准之外还补充了 window 一层，所以完整的冒泡链路会一直走到 window 对象。

这种设计非常符合直觉：你点了最里面的东西，外面包着它的容器也顺带「被点到了」。生活里也常见类似的连锁反应，所以冒泡流一推出就被广泛接受，也直接成为了后来事件委托的基础。

## 三、网景的捕获流：方向调转过来

网景采用的是相反的模型，叫捕获流。它的传播方向是从最不具体的节点开始，一层层向下找到最具体的元素。

```text
window -> document -> html -> body -> div
```

同样是点击 div，在捕获模型下，事件先经过 window，再到 document、html、body，最后才落到 div 上。两家的观点一致，实现方向却完全相反，这就是早期前端开发者最头疼的兼容问题来源。

如果现在要让页面上的元素都以冒泡方式响应点击，用默认绑定即可。如果想让某个监听在捕获阶段就跑，就要依赖下面要讲的添加监听方式。

## 四、一个能在控制台复现的验证实验

理论说再多不如亲手看一次触发顺序。准备一段最简的 HTML 结构，依次给 div、body、html、document、window 绑定点击监听，每个监听里只打印自己的名字。

```html
<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>事件流实验</title>
    <style>
      div {
        width: 200px;
        height: 200px;
        background: #4a90d9;
      }
    </style>
  </head>
  <body>
    <div id="box"></div>
    <script>
      var targets = [document.querySelector("#box"), document.body, document.documentElement, document, window];
      var names = ["div", "body", "html", "document", "window"];

      targets.forEach(function (el, index) {
        el.addEventListener("click", function () {
          console.log(names[index]);
        });
      });
    </script>
  </body>
</html>
```

打开控制台点击蓝色方块，输出依次是 div、body、html、document、window。这就是冒泡顺序，从最具体的元素逐层向外。

现在把 addEventListener 的第三个参数传成 true，也就是以捕获方式绑定，再刷新页面点一次。

```js
// 把上面的绑定改成捕获方式
var labels = ["div", "body", "html", "document", "window"];
var nodes = [document.querySelector("#box"), document.body, document.documentElement, document, window];

nodes.forEach(function (el, i) {
  el.addEventListener("click", function () {
    console.log("捕获:", labels[i]);
  }, true);
});
```

输出顺序完全倒过来，变成 window、document、html、body、div。两个实验对照着看，冒泡和捕获的传播方向就彻底记住了。

## 五、DOM 标准的三阶段划分

两家厂商的模型冲突总不能一直拖着。DOM 标准最终给出的答案是：捕获和冒泡全都要。于是整个事件传播被划分成三个阶段。

```text
捕获阶段：document -> html -> body -> div   （不触发事件）
处于目标阶段：div 上事件发生并处理，这一阶段被算作冒泡阶段的一部分
冒泡阶段：div -> body -> html -> document   （事件在这里逐层触发）
```

这句话里最关键的一句是：**整个捕获阶段不触发事件**。也就是说，事件虽然要经过 document、html、body 这一串节点，但在捕获阶段不会在这些节点上执行监听函数。只有到了目标元素，事件才算真正发生。

第二阶段的名字叫处于目标阶段，目标元素上的处理逻辑，标准把它算作冒泡阶段的一部分。这个细节解释了为什么事件不会在目标元素上「触发两次」。很多人误以为目标元素既属于捕获又属于冒泡，会执行两遍，实际上标准明确规定只算一次。

## 六、为什么会有这个设计

从工程角度看，这个三阶段设计解决了一个现实问题：捕获阶段提供了「先于目标阶段观察事件」的能力，冒泡阶段提供了「事件发生后向上传播」的能力。两者分工明确，各有用处。

捕获阶段适合做全局拦截类的逻辑。比如在根节点上以捕获方式监听某个事件，可以在它到达具体业务组件之前做一些记录、埋点或者拦截判断。因为捕获阶段从外向内走，外层节点天然比内层节点更早获得机会。

冒泡阶段适合做委托。事件从目标元素向上传播，外层容器可以统一处理内部众多子元素的交互，这就是后面事件委托的原理。理解了捕获与冒泡的时序差异，这两个场景就自然分开了。

## 七、addEventListener 的第三个参数

在标准落实之后，给元素添加事件监听的标准写法就是 addEventListener。它的第三个参数决定这个监听在哪个阶段被调用。

```js
var button = document.querySelector("#btn");

function handleClick(event) {
  console.log("点击了:", event.type);
}

button.addEventListener("click", handleClick, true);
button.addEventListener("dblclick", handleClick, false);
```

参数的含义如下：

- 第三个参数传 `true`，表示在捕获阶段监听。
- 第三个参数传 `false`，或者省略不写，表示在冒泡阶段监听。
- 这是现代浏览器里干预事件流时机的唯一入口，早期 IE 的 attachEvent 只有冒泡一种方式，所以用不到这个参数。

默认值 false 意味着绝大多数监听都发生在冒泡阶段。这也是为什么平时很少感受到捕获阶段的存在，除非你主动传了 true。

## 八、第三个参数也可以是选项对象

浏览器标准后续对第三个参数做了扩展，除了布尔值，还可以传一个选项对象，把监听的行为配置得更细。

```js
var panel = document.querySelector("#panel");

panel.addEventListener("click", function () {
  console.log("只触发一次");
}, {
  capture: true,
  once: true,
  passive: false,
});
```

- **capture**：等价于第三个参数传布尔值，指定监听阶段。
- **once**：监听执行一次后自动移除，做只触发一次的引导操作时很方便。
- **passive**：声明监听函数不会调用 preventDefault，有助于浏览器优化滚动性能，处理触摸与滚动事件时常用。

如果只关心捕获与冒泡的区分，传布尔值就够了。选项对象是同一套机制上的扩展，面试里被问到可以补充说明，体现对标准的熟悉程度。

## 九、onclick 与 addEventListener 的差别

初学者经常混用 onclick 属性和 addEventListener，两者在重复绑定上的表现完全不同。

```js
var box = document.querySelector("#box");

function first() {
  console.log("第一次绑定");
}

function second() {
  console.log("第二次绑定");
}

box.onclick = first;
box.onclick = second;
```

这段代码点击后只会打印第二次绑定。因为 onclick 是一个属性，后赋值会把前一个覆盖掉，一个元素同一个事件类型只能通过这种方式挂一个处理函数。

```js
var box2 = document.querySelector("#box");

function logA() {
  console.log("监听 A");
}

function logB() {
  console.log("监听 B");
}

box2.addEventListener("click", logA);
box2.addEventListener("click", logB);
```

而 addEventListener 支持叠加多个监听，按注册顺序依次执行。同一个函数重复注册同一个事件、同样的阶段，标准规定只保留一次。需要移除时也必须用同一个函数引用，这一点后面还会讲。

## 十、target 与 currentTarget 的区别

在事件委托里，最容易搞混的两个属性是 event.target 和 event.currentTarget。源码里的委托正是靠前者判断真实点击位置的。

```js
document.querySelector("#list").addEventListener("click", function (event) {
  console.log("target:", event.target.tagName);
  console.log("currentTarget:", event.currentTarget.tagName);
});
```

假设页面结构是一个 ul，里面放着若干 li，点击某个 li 时：

- **event.target**：实际被点击的那个元素，在这个例子里是 li。
- **event.currentTarget**：当前正在执行监听函数的元素，也就是绑定监听的那个 ul。

两者在冒泡过程中会短暂相等（事件到达目标元素时），随后事件继续向外传播，currentTarget 会变成沿途经过的祖先节点，而 target 始终是最初的那个元素。事件委托的判断依据正是 target，因为只有它才代表用户真正点到了谁。

## 十一、事件对象的其他关键属性

除了 target 与 currentTarget，事件对象上还有几个和传播相关的属性值得记住。

```js
document.body.addEventListener("click", function (event) {
  console.log(event.type);
  console.log(event.eventPhase);
  console.log(event.bubbles);
  console.log(event.cancelable);
});
```

- **type**：事件类型字符串，比如 click、mousedown、keydown。
- **eventPhase**：当前所处阶段，1 是捕获阶段，2 是处于目标阶段，3 是冒泡阶段。
- **bubbles**：这个事件是否会冒泡，click 是 true，focus 是 false。
- **cancelable**：这个事件的默认行为是否可以被取消。

eventPhase 在前面的实验代码里可以直接打印验证，点一下方块看看不同节点的打印值，会发现外层节点是 1 或 3，目标元素是 2。

## 十二、阻止传播与阻止默认行为

事件在传播过程中可以被拦截，但拦截的是两件不同的事，新手常把两者搞混。

```js
// 阻止事件继续传播，外层监听收不到
document.querySelector("#inner").addEventListener("click", function (event) {
  event.stopPropagation();
  console.log("内层处理完毕，不再向外冒泡");
});
```

```js
// 阻止浏览器对该事件的默认行为，比如链接跳转、表单提交
document.querySelector("#link").addEventListener("click", function (event) {
  event.preventDefault();
  console.log("链接不会跳转");
});
```

两者的区别一句话说明：stopPropagation 管的是事件传播，preventDefault 管的是默认行为。stopPropagation 之后外层节点上的监听函数不会再执行；preventDefault 之后事件照样传播，外层监听照样能收到，只是浏览器不执行它原本要做的事。

还有一个更彻底的 stopImmediatePropagation，它不仅阻止事件继续传播，还会阻止同一个元素上后续注册的其它监听执行。

```js
var btn = document.querySelector("#btn");

btn.addEventListener("click", function (event) {
  event.stopImmediatePropagation();
  console.log("第一个监听执行");
});

btn.addEventListener("click", function () {
  console.log("同元素的第二个监听不会执行");
});
```

在事件委托的实现里，一般不要随意调用 stopPropagation，否则外层容器的委托监听会失效。需要阻止某个子元素的默认行为时，用 preventDefault 更安全。

## 十三、事件委托：从十个 li 的点击需求说起

理解了冒泡，事件委托就是它的直接应用。先看需求：页面上有一个 ul，里面有十个 li，点击每个 li 都要输出 Hello World。

最直接的做法是拿到所有 li，循环逐个绑定。

```js
var list = document.querySelector("#list");
var items = list.getElementsByTagName("li");

for (var i = 0; i < items.length; i++) {
  items[i].onclick = function () {
    console.log("Hello World");
  };
}
```

这段代码能跑，但有两个明显问题。第一，绑定了十次。如果列表有一百项，就要绑一百次；事件绑定本身有开销，理论上如果绑了几百个元素就会影响开销，页面上的事件越多，效率越低。这是第一个缺点，绑定次数随元素数量线性增长。

第二，如果后面通过代码动态新增了一个 li，这个新 li 上没有任何监听，点了不会有反应。这是第二个缺点，新增元素需要重新走一遍绑定逻辑，稍不注意就漏掉了。

## 十四、事件委托的写法

换一个思路：把监听绑在父元素 ul 上。点击 li 时事件会冒泡到 ul，在 ul 的处理函数里判断实际点击的是不是 li。

```js
var delegateList = document.querySelector("#list");

delegateList.onclick = function (event) {
  if (event.target.tagName === "LI") {
    console.log("Hello World");
  }
};
```

这里就用到了上一节的 event.target。不管用户点到的是哪一个 li，事件都会冒泡到 ul，被 ul 上的这一个函数接住，然后通过 event.target.tagName 判断来源。如果点到了 ul 的空白区域，target 是 UL 本身，条件不成立就不会执行输出，正好过滤掉了误触。

更通用的写法是配合 closest，把「查找最近的匹配祖先」交给浏览器处理：

```js
var menu = document.querySelector("#menu");

menu.addEventListener("click", function (event) {
  var item = event.target.closest("li");
  if (!item) {
    return;
  }
  console.log("点击的菜单项:", item.dataset.id);
});
```

closest 会从当前元素开始向上查找，返回匹配选择器的最近祖先，找不到就返回 null。这比手工判断 tagName 更灵活，嵌套结构里的子元素点击也能正确归属到对应的 li。

## 十五、事件委托的两个优点

把上面的两种写法对比一下，事件委托的优点就非常清晰了。

**优点一：只绑一次，事件少效率高。** 无论列表有十项还是一百项，ul 上只有一个点击监听。绑定的次数从 O(n) 降到 O(1)，页面上的事件总数减少了，自然更高效。

**优点二：后新增的 li 也有事件。** 监听绑在 ul 上，后来插入的新 li 点击时同样会冒泡到 ul，被同一个处理函数接住，不需要重新绑定。

```js
// 新增的 li 无需任何额外绑定，点击同样被委托监听接管
var newItem = document.createElement("li");
newItem.textContent = "新增项";
newItem.dataset.id = "100";
document.querySelector("#menu").appendChild(newItem);
```

这两点也是面试答题的标准结构：事件委托（也叫事件代理）利用事件冒泡，把子元素的事件交给父元素统一处理；一是减少绑定次数提升性能，二是动态新增的子元素自动获得交互能力。

## 十六、事件委托的边界：哪些事件不冒泡

事件委托并不是万能的。它成立的前提是事件会冒泡，而有些事件天生不冒泡，或者表现不一样。

```js
// focus 不冒泡，直接委托到父元素收不到
var input = document.querySelector("#name");
input.addEventListener("focus", function () {
  console.log("输入框获得焦点");
});
```

常见的边界情况包括：

- **focus 与 blur**：不冒泡。需要委托时改用会冒泡的 focusin 与 focusout。
- **mouseenter 与 mouseleave**：不冒泡。需要委托时改用 mouseover 与 mouseout，再配合判断来源。
- **scroll 事件**：元素滚动不冒泡，不过文档级别的滚动会涉及捕获阶段，需要单独处理。
- **图片的 load 与 error**：监听必须直接绑在目标元素上或者借助捕获阶段的选项。

另外，委托也会把判断成本转嫁给运行时。如果容器内子元素结构复杂、点击频率极高，每次都要走一遍判断逻辑。选择委托还是直接绑定，要看页面结构与交互频率，不要为了追求写法统一而滥用。

## 十七、移除监听与内存管理

讲到监听就绕不开移除。addEventListener 注册的监听，想移除时要用同一个函数引用、同样的配置。

```js
function onWindowResize() {
  console.log("窗口尺寸变化");
}

window.addEventListener("resize", onWindowResize);
```

```js
// 之后在组件销毁或页面离开时移除
window.removeEventListener("resize", onWindowResize);
```

两条规则要注意：匿名函数没法移除，因为拿不到之前那个引用；捕获方式注册的监听，移除时第三个参数也要传 true，否则匹配不到。在单页应用里，页面组件卸载时忘记移除挂在 window 或 document 上的监听，是常见的内存泄漏来源，反复进入页面会让监听越积越多。

如果只需要执行一次，直接在选项里写 `once: true` 更省事。一次性的引导提示、首屏滑动的过渡效果，都适合这样处理，不需要自己再手动移除。

## 十八、面试答题模板

把整篇内容压缩成一段可以在面试里直接作答的表述：

事件流描述的是事件在页面中传播的顺序，历史上 IE 提出冒泡流，从最具体元素逐层向上传播；网景提出捕获流，方向相反。DOM 标准把两者合并为三个阶段：捕获阶段从外到内经过各节点但不触发事件，处于目标阶段在目标元素上处理，冒泡阶段从目标元素逐层向上触发。用 addEventListener 绑定监听时，第三个参数传 true 表示在捕获阶段执行，默认 false 表示在冒泡阶段执行。事件委托利用冒泡，把子元素的监听统一绑在父元素上，通过 event.target 判断真实点击的元素，优点是只绑定一次减少事件数量、后新增的子元素自动具备事件响应。需要注意 focus、blur、mouseenter 这类事件不冒泡，不能直接委托。

## 十九、委托与直接绑定应该怎么选

事件委托有优势，但不是所有场景都该用它。选型的判断维度可以拆成三个：子元素数量、交互频率、元素是否动态生成。

直接绑定更适合这几种情况：一个按钮或少量控件，需要精确控制单个元素的行为；交互频率很高，每次点击都做委托判断反而多一层开销；子元素自己也会调用 stopPropagation，如果绑定在子元素上向外传播被截断，父元素的委托会收不到。后一点在接入第三方组件时尤其常见，第三方组件内部阻止了冒泡，你的委托逻辑就失效了。

委托更适合这几种情况：列表、表格、菜单这类子项多且结构一致的容器；子项会随着接口返回或分页操作动态增删；希望把同一类交互规则收敛到一处统一维护。

```js
// 直接用时间测量两种方式的注册成本，数据比感觉可靠
function bindDirect(list) {
  var items = list.querySelectorAll("li");
  console.time("逐个绑定");
  items.forEach(function (item) {
    item.addEventListener("click", function () {
      console.log(item.textContent);
    });
  });
  console.timeEnd("逐个绑定");
}
```

在真实项目里，绑定成本通常在几十个元素以内并不明显，真正拉开差距的是后续新增元素时的维护成本和事件总数。表格里每行一个操作按钮，如果逐行绑定，每次翻页都要重新绑一遍，还容易忘记在组件卸载时清理；用委托在表格容器上绑一次，翻页只需要更新数据，监听不用动。

判断标准可以记成一句话：**行为归容器管、元素多且会变，就用委托；行为归单个元素、需要精细控制，就直接绑定。**两者在同一个页面里混用也没有问题，不需要为了统一风格强行二选一。

## 二十、捕获阶段的实用场景

前面大篇幅在讲冒泡与委托，捕获阶段同样有它不可替代的位置。由于捕获从最外层开始向内传播，挂在 window 或 document 上的捕获监听，天然比页面内任何业务监听都先执行。

一个典型用途是全局点击埋点。页面上很多按钮可能有自己独立的点击逻辑，如果在每个按钮上单独埋点，改动分散且容易遗漏。在 window 上以捕获方式监听点击，统一读取元素上的标记属性即可。

```js
window.addEventListener("click", function (event) {
  var el = event.target;
  if (el && el.dataset && el.dataset.track) {
    console.log("埋点事件:", el.dataset.track);
  }
}, true);
```

```html
<button data-track="export-report">导出报表</button>
<button data-track="refresh-list">刷新列表</button>
```

这段代码的可靠性来自捕获阶段的时序。即使按钮内部的监听函数调用了 stopPropagation 阻止冒泡，全局捕获监听也已经先执行完了。停止传播只能影响之后的链路，已经执行过的监听不会被撤销。这一点经常被问到：为什么全局埋点用捕获而不是冒泡，答案就在这里。

另一个用途是错误与异常的兜底监测。全局的监听挂在最外层并选择捕获，可以保证在业务代码有机会干扰之前捕获到原始事件，便于做统计与用户行为回放。使用捕获监听要克制，因为它对页面上所有同类交互都生效，判断条件不严谨会造成日志噪音，所以一般只在监控、埋点这类基础设施代码里使用。

## 二十一、把事件流放进一张时间线

把前面的所有结论合在一起，用一个完整的时序例子收束。页面结构是外层容器 container 包着内层按钮 btn，各绑定了捕获和冒泡监听。

```html
<div id="container">
  <button id="btn">点我</button>
</div>
```

```js
var container = document.querySelector("#container");
var btn = document.querySelector("#btn");

container.addEventListener("click", function (event) {
  console.log("container 捕获", event.eventPhase);
}, true);

btn.addEventListener("click", function (event) {
  console.log("btn 处于目标", event.eventPhase);
}, false);

btn.addEventListener("click", function (event) {
  console.log("btn 捕获阶段绑定也会在目标执行", event.eventPhase);
}, true);

container.addEventListener("click", function (event) {
  console.log("container 冒泡", event.eventPhase);
}, false);
```

点击按钮时，console 的输出顺序固定为：container 捕获、btn 处于目标、btn 处于目标、container 冒泡。其中 eventPhase 依次是 1、2、2、3。这个例子还能帮助理解一个细节：目标是按钮时，在按钮上以捕获方式注册的监听同样会执行，因为处于目标阶段时两种绑定都会被调用，只是阶段值统一为 2。

把这条时间线记住，面试时无论问捕获先还是冒泡先、目标元素执行几次、stopPropagation 能不能影响已执行的捕获监听，都可以从时间线上直接推导，不需要死记零散的结论。

## 二十二、委托在表格操作中的落地

中后台项目里最常见的一块委托场景就是表格行操作。每行都有编辑、删除、查看详情几个按钮，行数由接口决定，还会随着筛选和分页变化。

```html
<table id="user-table">
  <tbody>
    <tr>
      <td>张三</td>
      <td>
        <button data-action="edit" data-id="1">编辑</button>
        <button data-action="remove" data-id="1">删除</button>
      </td>
    </tr>
  </tbody>
</table>
```

```js
var table = document.querySelector("#user-table");

table.addEventListener("click", function (event) {
  var button = event.target.closest("button[data-action]");
  if (!button) {
    return;
  }
  var action = button.dataset.action;
  var id = button.dataset.id;
  if (action === "edit") {
    console.log("编辑用户", id);
  } else if (action === "remove") {
    console.log("删除用户", id);
  }
});
```

这段代码有几个值得注意的设计。boundary 用 closest 匹配 `button[data-action]`，点到按钮内部的图标或文字节点时能自动归到按钮上；没有匹配到就提前 return，点空白处不会误触发；行为与数据分离，按钮上只放 data-action 与 data-id，具体逻辑集中在容器里。表格重新渲染数据之后，监听依然有效，不需要在渲染完成后重新绑定。

如果列表里同时存在链接、输入框等可交互元素，委托函数要明确只处理按钮类节点，否则点击输入框也会进入分支。用 `closest("button[data-action]")` 这种带属性的选择器比单看标签名更稳妥，也避免了把普通 button 混进来。

## 二十三、被动监听与事件委托的配合

第三个参数扩展出的 passive 选项，解决的是另一个性能问题。浏览器在滚动、触摸这类高频事件里，原本需要等监听函数执行完才能判断有没有调用 preventDefault，这会阻塞滚动。声明 passive 之后，浏览器可以放心地直接滚动。

```js
document.addEventListener("touchstart", function (event) {
  console.log("触摸开始，不阻止默认行为");
}, { passive: true });
```

在委托场景里，如果容器上挂的是 touchstart、touchmove 这类滚动相关事件，同时监听里没有调用 preventDefault，加上 passive 是收益明确的做法。注意一旦声明了 passive，监听函数里再调用 preventDefault 不会生效，控制台还会给出警告。所以需要阻止默认滚动的逻辑就不该标 passive，这两件事在选择时是互斥的。

把这三个扩展选项记住：capture 决定阶段，once 决定次数，passive 决定能否阻止默认。它们和事件流的三个阶段、委托机制共同构成了现代 DOM 事件模型的完整地图。

最后补一个排查思路。页面上的点击不生效时，按顺序检查四件事：监听有没有绑到存在的元素上，绑定的元素和点击的元素是不是同一个，事件是否在中间被 stopPropagation 截断，以及是不是写成了不冒泡的事件类型导致委托失效。这四步覆盖了绝大多数事件相关的线上问题，比在代码里到处打日志快得多。

还有一个细节容易被忽略：同一个元素上绑定了多个同类型监听时，它们按注册顺序依次执行，eventPhase 在处于目标阶段时都是 2。如果其中一个监听调用了 stopImmediatePropagation，排在它后面的监听不会执行，而普通 stopPropagation 只阻止事件继续向外传播，不会影响同一元素上后续的监听。把这两个方法的差别记清楚，排查「某个监听莫名不生效」的问题会快很多。另外，监听函数里拿到的 event 对象在事件处理结束后会被浏览器回收，如果需要保留到异步回调里使用，要提前把需要的属性解构出来。

## 常见坑

- **以为捕获阶段会执行监听**：标准规定整个捕获阶段不触发事件，事件到目标元素才算发生，且目标阶段计入冒泡。
- **以为目标元素会触发两次**：目标元素上的处理只算一次，不属于捕获加冒泡各一次。
- **在委托里用 currentTarget 判断点击来源**：currentTarget 是绑定监听的父元素，应该用 event.target 判断真实点击元素。
- **对 focus、blur 做事件委托**：它们不冒泡，收不到，需要换用 focusin、focusout。
- **在子元素监听里调用 stopPropagation**：会截断冒泡链路，父元素上的委托监听失效，需要时改用 preventDefault。
- **removeEventListener 传了新的匿名函数**：引用不同无法移除，必须保存注册时的同一个函数。
- **移除时漏传 capture 参数**：用捕获注册的监听，移除时第三个参数同样要传 true。
- **用 onclick 绑定多个处理函数**：后面的赋值覆盖前面的，需要叠加用 addEventListener。

## 面试官会问什么

**问：事件流分为哪几个阶段？**

答：DOM 标准分为三个阶段，捕获阶段从 window 一路向内经过 document、html、body 到达目标，这个阶段不会触发事件；处于目标阶段在目标元素上处理，标准把它算作冒泡阶段的一部分；冒泡阶段从目标元素逐层向外传播，事件在这里依次触发。

**问：冒泡和捕获分别是谁提出的？方向如何？**

答：冒泡流由 IE 提出，从最具体的元素向上传播到最不具体的节点，现代浏览器里可一路冒泡到 window；捕获流由网景提出，方向相反，从最外层向内到最具体的元素。DOM 标准把两者融合进同一套事件流。

**问：addEventListener 的第三个参数有什么用？**

答：决定监听函数在哪个阶段执行。传 true 表示捕获阶段监听，传 false 或省略表示冒泡阶段监听。现代标准还支持传入选项对象，用 capture、once、passive 分别配置监听阶段、是否只执行一次、是否为被动监听。

**问：什么是事件委托，有什么好处？**

答：事件委托是把子元素的监听统一绑定到父元素上，利用事件冒泡，由父元素通过 event.target 判断实际触发源。好处有两个：一是无论子元素有多少个都只绑定一次，减少事件数量、提升效率；二是动态新增的子元素天然拥有事件处理，无需重新绑定。

**问：哪些事件不能做事件委托？**

答：不冒泡的事件不能直接委托，例如 focus、blur、mouseenter、mouseleave。替代方案是使用会冒泡的 focusin、focusout、mouseover、mouseout，或者把监听直接绑定到目标元素，必要时借助捕获阶段。

## 总结

事件流的知识可以用四句话收束。第一，冒泡由 IE 提出，从具体到不具体；捕获由网景提出，方向相反；DOM 标准三阶段融合两者。第二，捕获阶段不触发事件，目标阶段计入冒泡，事件不会重复触发。第三，addEventListener 第三个参数决定监听发生在捕获还是冒泡阶段，默认冒泡；事件对象里的 target 是最初触发的元素，currentTarget 是当前正在执行监听的元素。第四，事件委托把子元素监听上提到父元素，靠冒泡与 target 判断实现，换来只绑一次与新增元素自动生效两个好处，但遇到不冒泡的事件要换方案。

⬅️ 上一篇：[闭包（新）](/2026/12/05/duiyi/1694-interview-m03-010/) ｜ 下一篇：[阻止事件默认行为](/2026/12/05/duiyi/1696-interview-m03-012/) ➡️ ｜ 返回模块 ｜ 所属合集
