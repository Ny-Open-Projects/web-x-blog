---
disableNunjucks: true
title: "JavaScript 函数柯里化：参数复用、通用封装与累加面试题"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# JavaScript 函数柯里化：参数复用、通用封装与累加面试题

> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 26 分钟

柯里化是面试里既问概念又让手写代码的常客，很多人背下一句「把多参数函数变成单参数函数」就上场，结果被追问应用场景或者 `add(1)(2)(3)` 的实现思路时卡住。本篇从函数式编程的基本视角讲清楚柯里化的定义与闭包原理，用两个真实场景说明它的价值，带你逐行写一个通用 curry 封装，再拆解参数个数不固定的累加面试题和 `fn.length`、`toString` 背后的语言机制。

## 你将学到

- 命令式与声明式编程的区别，以及柯里化在函数式编程里的位置
- 柯里化的准确表述和闭包在其中的作用
- 两个落地场景：固定参数复用正则校验、提前确认跨浏览器事件绑定
- 通用 curry 函数的完整实现与逐行拆解
- `fn.length` 在默认参数、剩余参数下的真实表现
- 参数个数不固定的累加函数怎么写，`toString` 与 `valueOf` 何时触发
- 面试现场手写的节奏安排与常见追问的回答方式

## 一、从声明式编程说起：柯里化到底是什么

讨论柯里化之前，先把它放回编程范式的大图里。写代码大体有两类思路：

**命令式编程**关心每一步怎么做。比如要从成绩数组里筛出及格分数，你会先声明一个空数组，再用循环挨个判断，满足条件就 push 进去：

```js
const scores = [62, 85, 90, 58];
const passed = [];
for (let i = 0; i < scores.length; i++) {
  if (scores[i] >= 60) {
    passed.push(scores[i]);
  }
}
console.log(passed);
```

**声明式编程**只关心要什么结果，不关心中间怎么实现。HTML 和 CSS 是很典型的声明式语言：写 `color: red` 只说文字要红色，浏览器怎么解析、重绘不归你管。同样的筛选用数组的链式方法写：

```js
const scores = [62, 85, 90, 58];
const passed = scores.filter((score) => score >= 60);
console.log(passed);
```

函数式编程就属于声明式阵营，它把函数当作主要抽象单位，强调无副作用、数据不可变和函数组合。函数式编程整体入门门槛偏高，会涉及一些数学概念，但柯里化是其中比较友好、也比较常用的一个知识点，前端面试考察它，基本只要求你理解定义、能写实现、说得出用途。

## 二、定义拆解：多参函数变单参函数

柯里化的标准表述是这样一句话：

**把接收多个参数的函数，变换成接收单一参数的函数，并且返回一个接收余下参数、返回结果的新函数。**

这个名字来自逻辑学家 Haskell Curry，所以柯里化也叫咖喱化、卡瑞化，音译怎么叫都不影响含义。定义读起来有点绕，拆成三段：

1. 原函数接收多个参数，比如 `add(x, y)`。
2. 改造后每次只能传一个参数，调用 `add(1)` 不直接返回结果，而是返回一个新函数。
3. 这个新函数继续接收剩下的参数，直到参数齐了才返回最终结果。

为什么这样拆有意义？因为它把「一次给齐所有参数」的大调用拆成了「一步步收集参数」的小调用。每一步收集到的参数都被后面的函数记住了，这个记住的能力就是闭包。

## 三、最小示例：add(1)(2) 与闭包

先看原函数和柯里化后的对照：

```js
function addRaw(x, y) {
  return x + y;
}

function addCurried(x) {
  return function (y) {
    return x + y;
  };
}

console.log(addRaw(1, 2));
console.log(addCurried(1)(2));
```

`addCurried(1)` 执行时，外层函数把 `x` 设为 1，返回里面的匿名函数；接下来 `(2)` 是在调用这个返回出来的函数，它的参数 `y` 是 2，执行 `return x + y` 时用到外层作用域里的 x。虽然外层 `addCurried` 早就执行完了，但内层函数之所以还能拿到 x，是因为外层函数的活动对象仍然保留，这就是闭包。

可以用箭头函数写得更短：

```js
const addArrow = (x) => (y) => x + y;

console.log(addArrow(1)(2));
console.log(addArrow(10)(20));
```

箭头函数连写降低了运算符冲突，`(x) => (y) => x + y` 读作「给 x 返回一个接收 y 的函数」。不过它没有自己的 `arguments` 和 `this`，后面写通用封装和累加函数时，如果要处理任意个数参数或者要保留调用者上下文，还是得用 `function`。

所以理解柯里化的第一道门槛不是语法，而是闭包：**内层函数引用外层函数的变量，外层执行结束后变量依然随闭包存在。**

## 四、应用一：固定参数做正则校验

很多人学完定义会问，把一次调用拆成两次，除了看起来高级，到底解决什么问题？最有实际价值的是**固定参数复用**。

设想一个校验函数 `check(reg, str)`，接收正则和待校验字符串，返回是否匹配。调用方的场景是同一个正则反复校验很多字符串：

```js
function checkRaw(reg, str) {
  return reg.test(str);
}

console.log(checkRaw(/abc/, "abcdef"));
console.log(checkRaw(/abc/, "xyzabc"));
console.log(checkRaw(/abc/, "hello"));
```

每次都要把 `/abc/` 再传一遍。参数少还能忍，如果函数有五个参数，前三个固定、只有后两个变化，每次都写一长串参数既重复又容易抄错。柯里化之后：

```js
function check(reg) {
  return function (str) {
    return reg.test(str);
  };
}

const checkABC = check(/abc/);

console.log(checkABC("abcdef"));
console.log(checkABC("xyzabc"));
console.log(checkABC("hello"));
```

`check(/abc/)` 把正则固定下来，得到一个只关心待校验字符串的新函数 `checkABC`。之后页面里任何需要校验 abc 的地方都直接复用 `checkABC`，调用时只传变化的部分。如果业务要改规则，重新 `check(/abd/)` 得到另一个函数，不用回头翻所有调用点。

这类函数在真实项目里很好用。比如输入框校验、请求参数拦截、后端返回字段的格式检查，都可以把规则部分预先固定，产出一个语义明确的校验器。甚至可以把公式封装成工厂：

```js
function multiplier(factor) {
  return function (value) {
    return value * factor;
  };
}

const double = multiplier(2);
const triple = multiplier(3);

console.log(double(5));
console.log(triple(5));
```

这里有一个使用注意点：如果正则带了 `g` 标志，`test` 方法会读写正则对象的 `lastIndex`，同一个正则连续校验多个字符串时结果会交替真假。例如：

```js
const globalReg = /abc/g;
console.log(globalReg.test("abc"));
console.log(globalReg.test("abc"));
```

两行分别输出 true 和 false，因为第一次匹配后 lastIndex 前进到了 3，第二次从位置 3 开始找不到。需要复用的校验正则尽量不加 g 标志，或者每次把 `lastIndex` 归零，不然封装好的柯里化校验器会变成随机结果。

## 五、应用二：提前确认，跨浏览器事件绑定

柯里化的第二个用途叫**提前确认**：把环境判断提前做一次，运行期直接复用判断结果。

最经典的例子是跨浏览器事件绑定。标准浏览器支持 `addEventListener`，老版本 IE 只有 `attachEvent`。不柯里化的写法是每次绑事件都判断一遍：

```js
function bindClassic(element, event, handler) {
  if (document.addEventListener) {
    element.addEventListener(event, handler, false);
  } else {
    element.attachEvent(`on${event}`, handler);
  }
}
```

判断条件针对的是运行浏览器，整个页面生命周期里结果不会变，可每次调用都重复检查。改成提前确认：

```js
const on = (function () {
  if (document.addEventListener) {
    return function (element, event, handler) {
      element.addEventListener(event, handler, false);
    };
  }

  return function (element, event, handler) {
    element.attachEvent(`on${event}`, handler);
  };
})();

const button = document.getElementById("submit");
on(button, "click", () => {
  console.log("clicked");
});
```

这里的顺序值得仔细看。`on` 被赋值为一个立即执行函数表达式（IIFE）的返回值。脚本加载时，立即执行函数跑一次，检查 `document.addEventListener` 是否存在，直接把对应的实现函数返回出来。之后所有调用 `on(...)` 的地方拿到的就是确定的那个函数，不用再判断。

这就是提前确认的精髓：**判断只做一次，选择分支的过程发生在初始化阶段，业务调用阶段只走直线。** 它和柯里化有共同思想，都是把「一部分已知信息」预先固化，返回一个更专用的函数。区别是这里固化的不是参数，而是环境分支。真实项目里做能力检测、polyfill 选择、按主题选择渲染函数，都是同一套思路。

虽然 `attachEvent` 在现代项目基本见不到了，但 IE 时代这套兼容写法非常普遍，面试里也常拿它考闭包和立即执行函数，理解它的执行顺序比记住代码本身更有用。

## 六、通用 curry 封装：逐行拆解

每次手写 `(x) => (y) => x + y` 不现实，我们需要一个工具函数：给任意函数包一层，变成可以分次传参的柯里化函数。期望的用法是：

- `curry(fn, 1)(2)(3)(4)`，一次传一个。
- `curry(fn, 1, 2)(3, 4)`，一次传好几个。
- `curry(fn)(1, 2, 3, 4)`，先包一层再传。
- 参数凑够原函数的形参数量才执行，没凑够就继续返回函数。

先看课堂版本的实现：

```js
function curry() {
  const fn = Array.prototype.shift.call(arguments);
  const args = Array.prototype.slice.call(arguments);

  function _curry() {
    args.push(...arguments);

    if (args.length === fn.length) {
      return fn.apply(null, args);
    }

    return _curry;
  }

  return _curry;
}
```

逐行看它在干什么。

第一行 `Array.prototype.shift.call(arguments)` 借用了数组的 `shift` 方法，把 `arguments` 的第一个元素取出来并删掉，得到要柯里化的原函数 `fn`。之所以要 `.call(arguments)`，是因为 `arguments` 是类数组对象，没有继承数组原型上的方法，不能直接 `arguments.shift()`。

第二行 `Array.prototype.slice.call(arguments)` 把剩下的实参复制成真正的数组 `args`。构造函数第一个人参已经被移走了，这里拿到的是调用者预先传入的初始参数，比如 `curry(fn, 1)` 里的 `[1]`。

`_curry` 是真正返回给用户的函数。每次被调用时，`args.push(...arguments)` 把本次的参数全部追加进去；然后判断 `args.length === fn.length`。`fn.length` 是一个函数的形参个数，比如 `function sum4(a, b, c, d)` 的 length 是 4。当收集到的参数数量刚好等于 4，说明齐了，用 `fn.apply(null, args)` 把参数展开执行，返回结果；数量不够就返回 `_curry` 自己，等用户继续传。

`return _curry` 这行如果漏了，第一次传参得到的就是 undefined，再在后面加括号调用直接报错。这是练手时最高频的笔误。

## 七、curry 的多种调用姿势与测试

用一个四数相加的函数验证各种姿势：

```js
function sum4(a, b, c, d) {
  return a + b + c + d;
}

const curriedSum = curry(sum4);

console.log(curriedSum(1)(2)(3)(4));
console.log(curriedSum(1, 2)(3, 4));
console.log(curriedSum(1)(2, 3)(4));
console.log(curriedSum(1, 2, 3, 4));
```

四种写法全部输出 10。原因在于 `_curry` 每次把新参数 push 进同一个 `args` 数组，不管一次传几个，累计够四个就执行。

不过课堂版本有两个边界问题，面试官如果深挖就会碰到。

第一个是**多传参数时永远不执行**。判断用了严格等于 `=== fn.length`，假设调用 `curriedSum(1, 2, 3, 4, 5)`，`args.length` 变成 5，既不等于 4 也不小于 4，于是返回 `_curry` 永远等下去。改成 `>= fn.length` 就能在执行时把多余参数也传给原函数，至于是忽略还是报错由原函数决定。

第二个是**共享同一个 args 数组导致分支互相污染**。看这段：

```js
const base = curry(sum4)(1);
const branchA = base(2);
const branchB = base(3);

console.log(branchA(4, 5));
console.log(branchB(4, 5));
```

按照直觉，branchA 应该是 1+2+4+5，branchB 应该是 1+3+4+5。但课堂版本里两次调用 `base` 都往同一个 `args` push，第一次变成 `[1, 2]`，第二次变成 `[1, 2, 3]`，两个分支都指向同一个数组。继续传参时互相影响，结果和预期对不上。

更稳妥的实现是每次分叉都基于旧参数复制一份新数组，而不是在共享数组上原地 push：

```js
function currySafe(fn) {
  const initArgs = Array.prototype.slice.call(arguments, 1);

  function _curry(prevArgs) {
    return function (...nextArgs) {
      const args = prevArgs.concat(nextArgs);

      if (args.length >= fn.length) {
        return fn.apply(this, args);
      }

      return _curry(args);
    };
  }

  return _curry(initArgs);
}
```

这个版本用 `concat` 生成新数组，天然避免分支间共享状态；用 `>=` 处理多传参数；在内层普通函数里用 `this`，最终调用时通过 `apply(this, args)` 保留调用方的上下文，而不是固定传 null。入口不再借用 arguments，而是直接声明 `fn` 加剩余参数提取，可读性也更好。面试里能先写出课堂版、再主动指出这两个边界并给出改进，是明显的加分项。

## 八、fn.length 的边界：默认参数与剩余参数

通用 curry 依赖 `fn.length` 判断参数是否收集够，可函数形参个数的读取规则和直觉并不完全一致。看四组对照：

```js
function noDefault(a, b) {
  return a + b;
}

function withDefault(a, b = 1, c) {
  return a + b + c;
}

function withRest(a, ...rest) {
  return rest.length;
}

function withDestruct({ a, b }) {
  return a + b;
}

console.log(noDefault.length);
console.log(withDefault.length);
console.log(withRest.length);
console.log(withDestruct.length);
```

输出依次是 2、1、1、1。为什么：

- `noDefault` 两个普通形参，length 为 2。
- `withDefault` 在第二个参数就出现默认值，`length` 只统计默认参数之前的形参，遇到第一个带默认值的参数就停止计数，所以是 1，不是 3。
- `withRest` 的剩余参数不参与计数，只算前面的 a，所以是 1。
- `withDestruct` 的解构参数整体算一个形参，所以是 1。

这给通用 curry 带来几个限制。给 `withDefault` 做柯里化时，curry 以为只收到一个参数就够了，实际上 b 和 c 还没传就被执行，默认值被触发。给 `withRest` 做柯里化时，length 是 1，没法靠 length 判断什么时候参数收完。给解构参数做柯里化时，你必须在一次调用里把整个对象传进去，没法把对象拆成多次传。

结论是：**通用 curry 只适合形参固定、没有默认值和剩余参数的普通函数。** 如果函数需要默认值，要么把默认值放到柯里化外层处理，要么手写专用版本，靠业务规则决定什么时候真正执行。

## 九、经典面试题：参数个数不固定的累加

面试里第二道高频题是：实现一个 add 函数，满足下面的调用方式。

```js
console.log(add(1)(2)(3));
console.log(add(1)(2, 3)(4)(5));
```

题目和普通 curry 的最大区别是**参数个数不固定**。`add(1)(2)(3)` 传了三个，`add(1)(2, 3)(4)(5)` 一共传了五个，函数都要求能累加出结果，并且随时可以停下来取值。既然个数不定，就不能靠 `fn.length` 判断何时执行，得换一种信号告诉函数「我不想再传了，把结果给我」。

这个信号来自 `toString` 被调用。思路是：每次调用都把参数收集起来，同时总是返回同一个函数继续等待；当这个函数需要转成字符串时，就触发它身上重写的 `toString`，在 `toString` 里把收集到的数字求和返回。

```js
function add() {
  const args = Array.prototype.slice.call(arguments);

  function _adder() {
    args.push(...arguments);
    return _adder;
  }

  _adder.toString = function () {
    return args.reduce((total, current) => total + current, 0);
  };

  return _adder;
}

console.log(add(1)(2)(3).toString());
console.log(`${add(1)(2, 3)(4)(5)}`);
console.log("" + add(10)(20)(30));
```

结果是 6、15、60。逐段拆解：

`args` 保存全部累计参数，初始拷贝调用 `add` 时传入的参数。`_adder` 每次被调用就 push 新参数并返回自己，所以可以无限链式调用，中间也能像 `(2, 3)` 这样一次传多个。

`_adder.toString = function () { ... }` 给返回的函数挂上一个自定义 `toString`，里面用 `reduce` 求和。这个 `toString` 不是普通函数调用，而是 JS 在对象被要求转成字符串时自动查找并执行的。赋值语句不会改变 `_adder` 本身的行为，但它覆盖了从 `Function.prototype` 继承来的默认 `toString`。

需要取值的时机由调用方决定。用显式 `.toString()`、模板字符串或者字符串拼接，都会触发自定义 `toString`，拿到求和结果。中间想继续加就一直加括号，非常灵活。

## 十、toString 的真实触发时机，纠正一个常见说法

很多资料写「`console.log(add(1)(2)(3))` 会隐式调用 toString，直接打印出 6」。这句话需要纠正，不同环境下结果并不一样。把上面的 add 直接打印看看：

```js
function buildAdder() {
  const args = Array.prototype.slice.call(arguments);

  function _adder() {
    args.push(...arguments);
    return _adder;
  }

  _adder.toString = function () {
    return args.reduce((total, current) => total + current, 0);
  };

  return _adder;
}

console.log(buildAdder(1)(2)(3));
console.log(buildAdder(1)(2)(3).toString());
console.log(String(buildAdder(1)(2)(3)));
```

在 Node.js 里，第一行输出的是函数对象的信息，例如 `[Function: _adder] { toString: [Function (anonymous)] }`，不是 6；第二行输出 6；第三行输出 `"6"`。浏览器控制台的 `console.log` 同样会展示函数本身，各浏览器展示格式不同，但都不会为了打印去调用你自定义的 `toString`。

原因在于控制台打印函数时走的是对象检查逻辑，它关心的是函数名、属性和源码结构，不需要把这个对象转成字符串。真正触发 `toString` 的是**把对象放进需要字符串的语境**：

- 显式调用 `add(1)(2)(3).toString()`。
- 模板字符串，例如 `` `${add(1)(2)(3)}` ``。
- 字符串拼接，例如 `"结果：" + add(1)(2)(3)` 或 `"" + add(1)(2)(3)`。
- 浏览器里的 `alert(add(1)(2)(3))`，因为弹窗只能显示字符串。
- `String(add(1)(2)(3))`，显式转字符串。

这些场景背后的机制是 ToPrimitive 抽象操作：对象需要转原始值时，如果上下文期望字符串，优先调用 `toString()`，拿到原始值后再转成字符串。所以面试时如果面试官在控制台里直接打印函数没看到数字，别以为代码写错了；而如果面试官要求「打印就能直接看到和」，你可以明确说明需要用字符串拼接或显式调用 `toString`，这反而体现你理解机制。

另外一个小规范：`toString` 按约定应该返回字符串。上面的实现返回的是数字，JS 内部会再把它转回字符串，所以结果正常，但严格来说写法不够标准。可以把返回值改成 `String(求和结果)`，语义更清晰，也不依赖隐式转换。

## 十一、valueOf 与数值上下文的配合

除了字符串场景，还可以让累加函数在数学运算里直接参与计算。对象参与数字运算时，ToPrimitive 的默认 hint 会优先调用 `valueOf()`，如果 `valueOf` 返回的是对象才继续调用 `toString`。所以给函数挂一个自定义 `valueOf`，就能支持加法运算：

```js
function sum() {
  const args = Array.prototype.slice.call(arguments);

  function _sum() {
    args.push(...arguments);
    return _sum;
  }

  _sum.valueOf = function () {
    return args.reduce((total, current) => total + current, 0);
  };

  _sum.toString = function () {
    return String(args.reduce((total, current) => total + current, 0));
  };

  return _sum;
}

console.log(sum(1)(2)(3) + 4);
console.log(`${sum(1)(2)(3)}`);
console.log(sum(1)(2, 3)(4, 5));
```

第一行 `sum(1)(2)(3) + 4` 的左边是函数对象，加号需要原始值，于是调用自定义 `valueOf` 得到 6，再加 4，结果 10。第二行模板字符串走 `toString`，得到 `"6"`。第三行 `_sum` 被当做函数直接打印，还是显示函数对象本身。

把 `valueOf` 和 `toString` 都挂上，等于同时支持数值语境和字符串语境。这也解释了为什么有的库会给自定义对象同时定义两个方法，而不是只写一个 `toString`。

## 十二、累加函数的分支与扩展

回到前面的累加函数。它和通用 curry 一样，共享同一个 `args` 数组，所以链式调用顺着用没问题，想分叉就要小心：

```js
function makeAdder() {
  const args = Array.prototype.slice.call(arguments);

  function _adder() {
    args.push(...arguments);
    return _adder;
  }

  _adder.toString = function () {
    return String(args.reduce((total, current) => total + current, 0));
  };

  return _adder;
}

const base = makeAdder(1);
const branchA = base(2);
const branchB = base(3);

console.log(String(branchA));
console.log(String(branchB));
```

两次分支都往同一个 args 上 push，branchA 和 branchB 指向同一个 `_adder` 函数，读取时看到的都是同一份累计结果 `1 + 2 + 3 = 6`，并不是各自的 3 和 4。想支持分叉，就要像 currySafe 那样每次复制数组：

```js
function makeAdderSafe() {
  const initial = Array.prototype.slice.call(arguments);

  const build = (prevArgs) => {
    const args = prevArgs.slice();

    function _adder(...nextArgs) {
      return build(args.concat(nextArgs));
    }

    _adder.toString = function () {
      return String(args.reduce((total, current) => total + current, 0));
    };

    return _adder;
  };

  return build(initial);
}

const baseSafe = makeAdderSafe(1);
const safeA = baseSafe(2);
const safeB = baseSafe(3);

console.log(`${safeA}`);
console.log(`${safeB}`);
```

这时候 `safeA` 打印 3，`safeB` 打印 4，两条分支互不影响。不过这种复制数组的版本每次调用都会创建新的函数和数组，内存开销更大，功能上也要重新挂 `toString`。面试题一般只要求单链调用，先写简单版本，被追问分叉时再说明改进方式即可。

另一种常见变体是「参数可以一次传完，也可以分多次」的累加，比如既支持 `sum(1, 2, 3)` 又支持 `sum(1)(2)(3)`。用上面的模型天然就支持：`sum(1, 2, 3)` 返回 `_sum`，通过字符串隐式转换或者显式 `toString` 就能取值。

## 十三、柯里化、偏函数与 bind 的关系

面试里偶尔会把柯里化和偏函数（partial application）放在一起问，容易混淆。三者的区别可以从参数拆分方式理解。

**柯里化**严格把多参函数变换成一层层单参函数，`f(a, b, c)` 变成 `f(a)(b)(c)`。课堂里写的通用 curry 实际上更宽松，因为它允许 `curried(1, 2)(3)`，在广义上也被称为柯里化的实用实现。

**偏函数**只固定原函数的一部分参数，返回一个接收剩余参数的新函数，不要求每次只传一个。固定任意几个参数都可以，新函数的形参数量减少。

**bind** 是 JavaScript 内置的方法，除了能绑定 `this`，还可以顺带固定前置参数：

```js
function multiply(a, b) {
  return a * b;
}

const double = multiply.bind(null, 2);

console.log(double(5));
```

`multiply.bind(null, 2)` 把第一个参数固定为 2，返回的函数只等第二个参数。它和柯里化一样能预先填参数，但还多了绑定 `this` 的能力，返回的是一个新函数，后续可以继续用 bind 填参数。需要固定 `this` 的场景用 bind 更自然，需要把任意函数的参数逐个收集的场景用通用 curry 更方便。

三者都能实现参数预填，区别在于是否强制单参、是否处理 `this`、以及返回的函数如何继续接收参数。

## 十四、柯里化的代价与适用边界

知道怎么用之后，还要知道什么时候不该用。柯里化不是越多越好，它有明确的成本。

第一是内存与创建开销。每次调用都可能创建一个新闭包，保存一组参数数组和新函数对象。大量高频调用里，频繁建函数比一次传齐参数开销大。对于性能敏感的循环内部，不如一次性把参数传完。

第二是调试与阅读成本。层层嵌套的括号 `f(1)(2)(3)(4)` 初看不如 `f(1, 2, 3, 4)` 直观，调用栈里也常看到 `_curry`、匿名函数这类名字，定位报错会多绕一点。函数签名被包装后，编辑器的参数提示也可能变弱。所以公共工具层使用时要配好注释和类型声明。

第三是形参数量判断的局限。前面已经看到，带默认值、剩余参数、解构参数的函数不适合直接套通用 curry。

适合使用的场景比较集中：需要把配置固定下来反复使用的函数，比如校验器、格式化器、请求方法；按环境判断一次返回对应实现，比如兼容封装；函数式风格明显的工具库。业务页面逻辑里如果只是觉得柯里化显得高级，就强行拆成一层层括号，反而会增加团队理解成本。判断标准很简单：**有没有哪一部分参数是长期固定、复用率高的，如果有，柯里化就有价值。**

## 十五、面试现场手写节奏与答题模板

如果面试官要求手写柯里化，通常只有五分钟左右，建议按固定节奏走，边写边讲。

第一步，花二十秒说清定义：把接收多个参数的函数变成接收单一参数的函数，返回接收余下参数的新函数，底层依赖闭包保存已收集参数。

第二步，写出最简示例 `const add = (x) => (y) => x + y`，一句话说明 `add(1)` 返回内层函数，内层函数通过闭包拿到 x。

第三步，写通用 curry 课堂版：取首参为 fn，把剩余实参转数组，内部函数每次 push 新参数，用 `args.length === fn.length` 判断是否执行，执行用 `apply` 展开。写完主动补一句「这里如果多传参数应该用大于等于判断，分支调用最好复制数组避免共享」。

第四步，写累加函数。声明 args 收集参数，`_adder` 每次 push 并返回自身，在 `_adder.toString` 里用 reduce 求和。写到这里主动说明：`console.log` 直接打印函数不会触发这个 toString，触发的是字符串拼接、模板字符串或显式调用，避免和面试官的理解偏差。

第五步，如果时间充裕，补上 `fn.length` 的边界结论：默认参数和剩余参数会改变 length，所以通用 curry 不适合这类函数。

常见追问也可以提前准备。问「柯里化有什么用」，答参数复用和提前确认，各举一个例子。问「和 bind 有什么区别」，答 bind 可以绑定 this 并预填参数，柯里化关注把多参拆成逐个收集，通用 curry 也允许一次传多个。问「参数个数不固定怎么判断结束」，答借助 toString 被调用的时机输出结果，因为函数可无限返回自己，需要外部取值的信号。

## 十六、速查表

| 知识点 | 结论 | 示例 |
|---|---|---|
| 函数式编程 | 属于声明式范式 | 关注结果而非步骤 |
| 柯里化定义 | 多参函数变单参函数并返回新函数 | `(x) => (y) => x + y` |
| 依赖机制 | 闭包 | 内层函数持有外层变量 |
| 应用一 | 固定参数复用 | `check(/abc/)` 得到校验器 |
| 应用二 | 提前确认 | 跨浏览器事件绑定 IIFE 选择实现 |
| 通用 curry 关键 | `fn.length` 与参数累计 | `args.length >= fn.length` |
| `fn.length` 规则 | 遭遇默认参数即停止计数，剩余参数不计 | `(a, b = 1, c)` 长度为 1 |
| 累加面试题关键 | 无限返回自身加改写 toString | `_adder.toString = () => ...` |
| toString 触发场景 | 字符串上下文 | 模板字符串、拼接、显式调用 |
| valueOf 触发场景 | 数值上下文 | 加法、比较 |
| console.log 函数 | 不触发自定义 toString | 打印出函数对象信息 |
| 与 bind 区别 | bind 绑定 this 并预填参数 | `multiply.bind(null, 2)` |
| 代价 | 闭包开销与可读性成本 | 高频路径慎用 |

## 常见坑

- **忘记在 curry 里 return 内层函数**：第一次调用得到 undefined，继续加括号直接报错。
- **用箭头函数写累加函数还访问 `arguments`**：箭头函数没有自己的 arguments，会向外层找，顶层模块里直接报未定义。
- **用严格等于判断参数数量**：多传参数时 `args.length` 跳过 `fn.length`，函数永远不执行。
- **共享 args 数组做分支调用**：两个分支改同一个数组，结果互相污染。
- **以为 `fn.length` 等于写了几个形参**：出现默认值就停止计数，剩余参数不计入。
- **用 toString 但直接 console.log 函数**：打印出的是函数对象信息，不是求和结果，需要字符串上下文触发。
- **toString 返回数字不做字符串转换**：能运行但不符合约定，最好 `String(sum)`。
- **复用带 g 标志的正则做校验器**：lastIndex 累加导致连续调用结果交替变化。
- **把普通对象方法当柯里化**：偏函数固定一部分参数，不要求逐个传参，概念不同。

## 面试官会问什么

**问：用一句话解释柯里化，并说它依赖什么机制？**

答：把接收多个参数的函数变换成接收单一参数的函数，并返回接收余下参数并返回结果的新函数。它依赖闭包，每一层函数记住外层已经接收的参数，等参数收集齐再一次性执行原函数。广义的 curry 封装也允许一次传多个参数，只要凑够数量就执行。

**问：柯里化在实际开发里有什么用，举两个例子。**

答：一是固定参数复用，比如 `check(/abc/)` 返回一个只接收字符串的校验函数，之后每次调用不用重复传正则，其他五参数函数固定前三个参数同理。二是提前确认，比如跨浏览器事件绑定用立即执行函数在加载时判断一次 `addEventListener` 是否存在，直接返回对应实现，调用阶段不再重复判断。

**问：手写通用 curry，需要注意哪些边界？**

答：取第一个参数为原函数，剩余初始参数转真数组，内部函数每次收集参数并用 `fn.length` 判断是否够数，够了用 apply 执行，不够返回自身。需要注意三点：多传参数时判断用大于等于而不是严格等于；共享 args 数组会让分叉调用互相污染，应该用 concat 复制；fn.length 在默认值、剩余参数、解构参数下的表现和直觉不同，通用 curry 只适合普通固定形参函数。

**问：`add(1)(2)(3)` 为什么能返回 6，原理是什么？**

答：每次调用把参数 push 到闭包数组里并返回同一个函数，所以可以无限链式调用；通过重写返回函数的 `toString`，在函数被要求转成字符串时执行求和。注意 `console.log(add(1)(2)(3))` 在很多环境里直接打印函数对象，不会触发自定义 toString，需要用模板字符串、字符串拼接、显式 toString 或 alert 这类字符串上下文。

**问：柯里化和 bind、偏函数有什么区别？**

答：柯里化把多参函数拆成逐层单参调用，或者说逐步收集参数；偏函数是固定原函数一部分参数得到新函数，剩余参数可以一次传完；bind 除了能绑定 this，还能预填前置参数。三者都能实现参数预填，侧重点和 this 处理不同。

**问：柯里化有什么缺点，什么时候不该用？**

答：每次调用可能创建新闭包和参数数组，存在内存和创建开销；链式括号可读性和调试体验不如一次传齐；形参数量判断受默认值、剩余参数影响。高频性能敏感路径或者只是形式上想用，都不建议强行柯里化，应该在参数长期固定、复用明显的地方使用。

**问：这道累加题如果要求支持分叉调用怎么办？**

答：不能在共享数组上 push，要把每次参数收集改成复制旧数组再 concat 新参数，并重新创建返回的函数和绑定 toString。这样 `base(2)` 和 `base(3)` 各自持有一份独立参数，互不影响，代价是每次调用都新建函数对象，开销更高。

## 总结

柯里化属于函数式编程里的声明式思路，核心是把多参函数拆成逐层接收单参并依赖闭包保存已传参数。它的两个实用价值是固定参数复用和提前确认环境分支，前者把重复不变的参数预先固化，后者把运行环境判断提前到初始化阶段执行一次。

实现层面分三个台阶：最简版用闭包写 `(x) => (y) => x + y`；通用 curry 用 `fn.length` 判断参数是否收集齐，注意多传参数判断和数组共享两个边界；面试题 `add(1)(2)(3)` 用无限返回自身加自定义 `toString`，并记住 `console.log` 直接打印函数不触发它，真正触发的是字符串上下文。

把定义、两个应用、三段代码和 `toString`、`valueOf`、`fn.length` 这几个机制记牢，无论面试官从概念问起还是直接让你写代码，都能顺着同一套逻辑讲清楚。

⬅️ 上一篇：[深浅拷贝](/2026/12/05/duiyi/1702-interview-m03-018/) ｜ 下一篇：[Node的事件循环](/2026/12/05/duiyi/1704-interview-m03-020/) ➡️ ｜ 返回模块 ｜ 所属合集
