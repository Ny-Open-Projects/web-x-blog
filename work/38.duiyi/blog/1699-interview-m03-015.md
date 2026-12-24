---
disableNunjucks: true
title: "JavaScript 严格模式：开启方式与八大语法差异"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# JavaScript 严格模式：开启方式与八大语法差异

> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 26 分钟

面试官问「use strict 是什么意思，开启和不开启有什么区别」时，只答出「更严格」很难拿到分。这篇按定义、目的、开启方式和八组可对照的差异顺序展开，每组都配普通模式与严格模式的运行结果，最后给出可以直接背的三层答题模板。

## 你将学到

- 严格模式在 ECMAScript 里的定位与它要替代的松散写法
- 设立严格模式的四个目的，以及面试时怎么组织语言
- 脚本级、函数级、IIFE 三种开启方式与它们各自的适用场景
- 未声明变量、delete、重复形参、重复属性、八进制五组语法差异
- this 绑定、eval 作用域、保留字三组运行行为差异
- 为什么同一段代码在两种模式下可能得到不同结果
- 严格模式在 ES6 模块和 class 中的默认开启规则

## 一、严格模式是什么

严格模式是 ES5 新增的一种执行模式。它的定义原文意思是采用具有限制性的 JavaScript 变体，让代码隐式脱离「马虎模式、稀松模式、懒散模式」。不开严格模式时，JavaScript 就运行在这种松散状态里，平时也把它叫做普通模式或者非严格模式。

为什么会有这个历史包袱？JavaScript 诞生时主要用来在页面上做小效果，写法不严谨也能跑，比如不给变量声明就直接赋值、函数形参重名、用数字开头的零表示八进制。后来前端工程越来越复杂，代码量从几十行涨到几万行，这些随意写法带来的隐蔽 bug 开始集中爆发，所以 ES5 推出了严格模式，用一层显式的语言级约束把容易出问题的写法拦在解析或运行阶段。

严格模式的浏览器支持范围是 IE10 及以上，其他主流浏览器都支持。这个时间点很重要，因为它决定了后面要讲的开启方式为什么设计成字符串字面量。

## 二、设立严格模式的四个目的

这一条是面试答题的第二个层次，记住四句短话就够：

1. **消除语法不合理、不严谨之处**，减少怪异行为。比如未声明变量直接赋值会悄悄挂到全局，重复形参让后面的参数覆盖前面的，这些在严格模式里都被禁止。
2. **消除代码运行的不安全之处**。比如普通函数调用时 this 默认指向全局对象，稍不注意就把全局变量改坏，严格模式把它改成 undefined。
3. **提高编译器效率，增加运行速度**。规则收紧之后，引擎不用再为各种模糊写法做兼容处理，优化路径更明确。
4. **为未来新版本铺路**。很多新语法先在严格模式里试点，保留字提前占用就是为了防止未来的关键字被开发者拿去当变量名。

把这四点串成一句话：严格模式体现了 JavaScript 朝更合理、更安全、更严谨方向发展的选择。答题时先说这四个目的，再展开具体区别，结构就完整了。

## 三、开启方式一：脚本级 use strict

开启严格模式的关键字就是字符串 `"use strict"`。写在脚本文件第一行，整个脚本都会以严格模式运行：

```js
"use strict";

function calcTotal(price, count) {
  var total = price * count;
  return total;
}

console.log(calcTotal(12, 3));
```

这段代码放在普通模式下也能跑，放在严格模式下同样正常。关键在于第一行必须是这条指令，前面不能有别的语句，注释可以存在，但任何可执行代码都不行。

为什么设计成字符串而不是新的关键字？因为老浏览器不认识严格模式，遇到 `"use strict"` 只会把它当成一个没有作用的字符串表达式，忽略后继续执行后面的代码，页面不会报错。如果设计成新关键字，老浏览器会直接解析失败。这种写法在语言演进里叫向前兼容的语法指令。

## 四、开启方式二：函数级与 IIFE 变通

严格模式也可以只对单个函数生效，把指令写在函数体第一行：

```js
function strictRunner() {
  "use strict";
  var localValue = 10;
  return localValue;
}

function looseRunner() {
  looseValue = 20;
  return looseValue;
}

console.log(strictRunner());
console.log(looseRunner());
```

`strictRunner` 内部是严格模式，`looseRunner` 内部仍是普通模式。两条指令互不影响，这允许老项目逐步迁移，新写的函数先加严格检查，旧函数暂时保持原样。

脚本级写法有一个实际麻烦：它不利于多个文件合并。如果两个脚本各自在顶部写了 `"use strict"`，直接拼接到一个文件里，第一条指令在第一行生效，后面的文件内容也会进入严格模式；反过来如果合并工具把某段代码提到前面，指令不再位于第一行，整份文件的严格模式就失效了，而且不会有任何报错提示。

变通做法是把整个文件内容包进立即执行函数：

```js
(function () {
  "use strict";
  var scopedHelper = 1;
  console.log(scopedHelper);
})();
```

这样无论合并顺序如何，指令都稳定位于这个函数体第一行，只作用于函数内部，多个文件合并也不会互相干扰。所以工程里通常推荐这种写法，或者干脆使用 ES6 模块，模块代码默认就是严格模式，不需要手动声明。

## 五、区别一：未声明变量不能直接使用

普通模式下给未声明的变量赋值，会自动创建一个全局变量：

```js
function looseAssign() {
  looseGlobal = 10;
  console.log(looseGlobal);
}

looseAssign();
console.log(looseGlobal);
```

这段代码在普通模式里能正常输出 10，变量 `looseGlobal` 被挂到了全局对象上。问题在于它没有任何声明痕迹，读代码的人不知道变量从哪来，维护时极易覆盖别人的全局变量。

同样的代码进入严格模式会直接抛错：

```text
"use strict";
a = 10;
// ReferenceError: a is not defined
```

这个错误发生在运行时，说明引擎已经不再为隐式全局变量兜底。必须显式写 `var`、`let` 或 `const` 声明。这是面试里被问得最多的一条，也是最直观体现「严格」二字的一条。工程实践里建议随时开启严格模式，因为拼写错误导致的隐式全局变量往往在几天后才发现，调试成本很高。

## 六、区别二：delete 从静默失败变成显式报错

普通模式下删除变量或者删除不可删除的属性，操作会失败，但失败得完全静默：

```js
var looseCount = 10;
var looseUser = { name: "张三" };

console.log(delete looseCount);
console.log(delete looseUser.name);
console.log(looseUser.name);
```

第一行对变量使用 delete 返回 false，浏览器控制台或非严格脚本里不会中断执行；第二行删除对象自身属性属于合法操作，属性真的会被删掉，输出 undefined。真正危险的是删除不可删除的属性，例如 `Object.prototype` 上的内置属性，它同样静默失败，返回值 false，程序继续跑，隐藏的问题就被吞掉了。

严格模式下这两类写法会直接给出结果：

```text
"use strict";
var strictCount = 10;
delete strictCount;
// SyntaxError: Delete of an unqualified identifier in strict mode.

"use strict";
delete Object.prototype;
// TypeError: Cannot delete property 'prototype' of function Object() { [native code] }
```

一条是在解析阶段就被拦下的语法错误，另一条是运行阶段抛出类型错误。注意这里要区分两种报错时机：删除变量本身语法非法，解析就失败；删除不可删除的属性语法合法，运行时才发现属性不可配置。普通模式把后者变成静默返回 false，严格模式把它暴露出来，正好对应前面说的消除怪异行为和减少调试难度。

## 七、区别三与区别四：重复形参和重复属性

第三组差异是函数形参重名。普通模式下：

```text
function test(a, a) {
  return a;
}
// 普通模式不报错，返回第二个参数
```

两个形参都叫 a，语法上合法，调用时第二个覆盖第一个，读代码的人很容易误以为能同时拿到两个值。严格模式下解析器直接报 `SyntaxError: Duplicate parameter name not allowed in this context`。

第四组是对象字面量属性名重复：

```text
"use strict";
var obj = { name: "张三", name: "李四" };
// 严格模式下按旧标准会被视为语法错误
```

这里需要特别说明一个版本差异。早期 ES5 严格模式认为对象重复属性是语法错误，但 MDN 明确标注这个问题在 ES6 已经不复存在，现代 JavaScript 引擎在严格模式下也允许对象属性重名，后面的值覆盖前面的值。面试如果被追问，可以回答「历史上严格模式禁止，ES6 之后已放开」，这样比死背旧结论更准确。

虽然现代引擎不再报错，工程上仍然应该避免重复属性名，因为对象字面量重复键通常意味着复制粘贴后忘了改字段，代码扫描工具也会把它标为问题。

## 八、区别五：八进制字面量必须换写法

早期写法用前导零表示八进制：

```text
var legacyOctal = 010;
// 普通模式解析为八进制的 8
```

普通模式下 `010` 等于十进制的 8，这种写法在严格模式里直接报语法错误 `Octal literals are not allowed in strict mode`。

需要表达八进制时有标准写法，使用 `0o` 或 `0O` 前缀：

```js
"use strict";

var modernOctal = 0o10;
var hexLiteral = 0x10;
var binaryLiteral = 0b10;

console.log(modernOctal);
console.log(hexLiteral);
console.log(binaryLiteral);
```

三个输出分别是 8、16、2。`0o` 清晰标明这是八进制，`0x` 标明十六进制，`0b` 标明二进制，不会再和十进制数字混淆。这道题在面试中常作为「严格模式限制了什么」的补充例子，记住前导零被禁、新写法以 0o 开头即可。

## 九、区别六：普通调用时 this 变成 undefined

这一条对运行结果影响最大。普通模式下直接调用一个普通函数，函数体里的 this 指向全局对象，浏览器环境是 window，Node 环境是 global：

```js
function looseThis() {
  console.log(this);
}

looseThis();
```

严格模式下同样的调用，this 是 undefined：

```js
"use strict";

function strictThis() {
  console.log(this);
}

strictThis();
```

为什么这个差异重要？假设有人写了一个构造函数，忘记用 new 调用：

```js
function loosePerson(name) {
  this.name = name;
}

loosePerson("张三");
console.log(looseWindowFlag);
```

普通模式下 this 指向 window，`this.name = name` 会把 name 写到全局对象上，污染全局环境，还不报错。严格模式下 this 是 undefined，访问 `this.name` 立刻抛出 TypeError，错误当场暴露。

要注意区分调用方式：严格模式只改变普通函数直接调用的 this 默认值，通过对象方法调用、new 调用、call/apply/bind 显式绑定、箭头函数的词法 this，规则各有不同，不能一概说成严格模式里 this 都是 undefined。面试答题时最好加一句限定条件，显示理解准确。

## 十、区别七：eval 拥有独立作用域

普通模式下 eval 里声明的变量会泄漏到外层：

```js
var outerLoose = 2;
eval("var x = 5");
console.log(x);
console.log(outerLoose);
```

这段代码在普通模式下两个输出都是 5：eval 里的 `var x = 5` 被当作在当前位置声明了变量，如果 eval 在全局作用域执行，x 就进入全局；如果在外层函数里执行，就进入那个函数的作用域。结果是 eval 相当于一段被拼接进来的代码，内部变量和外部变量互相影响。

严格模式下 eval 自己形成一个作用域：

```js
"use strict";

var outerStrict = 2;
eval("var x = 5");
console.log(typeof x);
console.log(outerStrict);
```

输出是 `undefined` 和 2。eval 内部声明的 x 只存在于 eval 执行期间的独立作用域里，外界读不到，外层变量也不会被影响。这就是为什么常说严格模式让 eval 更安全：它不再能悄悄修改外层变量。

实际开发中不推荐使用 eval，性能和安全风险都高。这里掌握差异的目的主要是面试和读懂老代码。

## 十一、区别八：保留字不能作为标识符

为了给未来版本铺路，严格模式新增了一批保留字，例如 implements、interface、let、package、private、protected、public、static、yield。普通模式下可以把它们当普通变量名：

```js
var public = "hello";
console.log(public);
```

这段在普通模式里可以运行，在严格模式下会直接报语法错误。同样的，`var private = 1`、`var static = 2` 在严格模式里都不能用。现代浏览器中 `let` 和 `yield` 已经是真正的关键字或者上下文关键字，本身就有特殊含义，不要再把它们当变量名。

这一条的现实意义是：代码里用保留字做变量名，在浏览器升级、启用严格模式或者迁入模块化工程时会突然报错，排查起来还不知道是哪次改动引入的。统一避开保留字，能减少升级成本。

## 十二、八组差异速览表

把前面的区别压缩成一张表，复习时看这一张就够：

| 序号 | 场景 | 普通模式 | 严格模式 |
|---|---|---|---|
| 1 | 未声明变量直接赋值 | 隐式创建全局变量 | 抛出 ReferenceError |
| 2 | delete 变量或不可删属性 | 静默失败，返回 false | 语法错误或类型错误 |
| 3 | 函数重复形参名 | 允许，后者覆盖前者 | 语法错误 |
| 4 | 对象重复属性名 | 允许，后者覆盖前者 | 旧标准报错，ES6 已放开 |
| 5 | 前导零八进制 | 解析为八进制数 | 语法错误，改用 0o |
| 6 | 普通调用函数内 this | 全局对象 | undefined |
| 7 | eval 内声明变量 | 影响外层作用域 | eval 自成作用域 |
| 8 | 保留字作变量名 | 允许 | 语法错误 |

记忆时可以分成两组：第 1 到第 5 条是语法与解析层面的约束，运行之前或者编译阶段就被拦住；第 6 到第 8 条更多涉及运行语义和未来兼容。面试时能按这八条随口说出四到五条，再补上 this 和 eval 的具体例子，就足够让人信服。

## 十三、面试答题模板：三层结构

被问到 use strict 时，建议按下面的三层结构回答：

第一层，**是什么**：严格模式是 ES5 新增的一种限制性 JavaScript 变体，代码在更严谨的规则下执行，不使用它时就是普通模式。

第二层，**为什么**：设立目的有四点，消除语法不合理之处、消除运行不安全之处、提高编译器效率、为未来新版本铺路。

第三层，**具体区别**：举出几个能说出结果的例子，比如未声明变量会报错、delete 从静默失败变报错、重复形参报错、this 从全局对象变成 undefined、eval 自成作用域、保留字禁用、八进制要用 0o。能说清楚两三个例子的运行结果，比堆名词更有效。

还可以补一句：严格模式不是让语言多出功能，而是减少歧义写法，所以同一段代码在两种模式下可能产生不同结果，这一点在阅读老代码或者排查线上问题时很关键。

## 十四、容易踩的边界与常见误解

第一，`"use strict"` 必须放在脚本或函数体的最前面。如果它前面有任何可执行语句，它会退化成普通字符串，严格模式不会生效。下面这种写法是无效的：

```text
console.log("before");
"use strict";
leaked = 1;
```

第二，严格模式指令作用范围是它所在的脚本或函数，不会自动穿透到被调用的函数。普通函数内部写的函数体如果没有自己的声明，是否严格取决于它被定义的位置是否处于严格代码中，这一点在阅读拼接后的老代码时要留意。

第三，ES6 之后有两个默认开启严格模式的场景。一是 ES6 模块，模块代码顶层就是严格模式；二是 class 内部，类声明和类表达式的主体都运行在严格模式中，包括构造函数、方法、getter、setter。所以现代 React 或者 Vue 项目里写 class 组件时，即使没有写 `"use strict"`，内部也受严格模式约束。

第四，严格模式不会阻止你把赋值写成错误逻辑，它只是让一部分错误更早暴露。比如把 `==` 写成 `===` 带来的行为差异、异步回调顺序这类问题，和严格模式无关，不要把所有怪异行为都归到严格模式头上。

第五，有些差异在不同宿主环境里表现不同。比如 Node 的模块封装会给每个文件套一层函数，脚本级第一行的 `"use strict"` 在 CommonJS 文件里仍然生效，但通过 eval 拼接的代码要单独测试。验证方法很简单，把代码分别放进带指令和不带指令的两个脚本，在浏览器控制台或 Node 里各跑一遍，对比输出和报错即可。

## 十五、查资料与自测方式

系统学习严格模式，推荐两条资料线：MDN 的严格模式词条列出了完整差异清单和浏览器兼容表；阮一峰早期写过一篇 JavaScript 严格模式详解，例子多，适合对照阅读。遇到不确定的条目时，优先看 MDN，因为标准更新会及时反映在文档里。

自己做实验时注意环境差异。浏览器控制台里的单行代码默认是普通模式，要测试严格模式需要把整段代码包在函数里，并把指令写在函数体第一行。Node 里直接运行一个 `.js` 文件不受模块严格模式影响，除非使用 `.mjs` 或者 `"type": "module"` 的 package 配置。

可以把本篇的八个例子做成一个小测试脚本，分别在普通模式和严格模式下跑一遍，记录哪些是解析阶段报错、哪些是运行阶段报错。这个动作做完之后，这道面试题就不需要死记硬背了，因为你亲眼见过每条差异的表现。

## 十六、运行期差异的对照实验

前面把八组差异拆开讲了一遍，其中未声明变量、this 指向、eval 作用域这三组可以用一段脚本直接观察结果，不需要关注语法解析阶段的报错。下面把普通模式版本单独跑一次：

```js
function runLooseDemo() {
  implicitGlobal = 10;
  console.log("隐式全局变量:", implicitGlobal);

  function looseThis() {
    return this;
  }
  console.log("普通调用 this 是否全局对象:", looseThis() === globalThis);

  var outer = 2;
  eval("var innerX = 5");
  console.log("eval 内变量泄漏到外层:", typeof innerX, innerX, outer);
}

runLooseDemo();
```

在 Node 里运行，预期输出是隐式全局变量 10，this 判断为 true，eval 内变量泄漏到外层输出 number 5 2。接着把同样逻辑改写成严格模式版本，注意每个函数体内都需要自己的指令，因为严格模式不会自动向下传递到独立定义的函数：

```js
function runStrictDemo() {
  "use strict";

  try {
    implicitGlobalStrict = 10;
  } catch (err) {
    console.log("隐式全局变量报错:", err.name);
  }

  function strictThis() {
    return this;
  }
  console.log("普通调用 this 的值:", strictThis());

  var outer = 2;
  eval("var innerX = 5");
  console.log("eval 内变量是否泄漏:", typeof innerX, outer);
}

runStrictDemo();
```

严格模式版本里，隐式赋值会被 try catch 捕获到 ReferenceError，普通调用的 this 输出 undefined，eval 内部声明的 innerX 在外层读不到，typeof 返回字符串 undefined，外层 outer 仍然是 2。把两段输出并排对比，就是严格模式改变运行行为最直观的证据。

如果你想验证 delete、重复形参、八进制、保留字这几组，它们大多在解析阶段就被拦下，不适合塞进同一个可运行脚本，可以像前面那样分别写成独立小文件，在浏览器控制台或者 Node 里单独执行，看控制台报出的错误类型和提示信息。注意区分 SyntaxError 与 TypeError，前者在解析时就失败，后者要等代码真正运行到那一行才抛出。

## 十七、脚本合并时的三种组织方式

实际项目里多个脚本会被打包或者拼接，严格模式指令的放置位置直接决定它能不能生效。把三种组织方式放在一起对比：

```js
// 文件 a.js：脚本级指令
"use strict";
window.sharedA = 1;
```

```js
// 文件 b.js：没有指令
window.sharedB = 2;
```

如果打包器简单按顺序拼接，a.js 的指令位于整个合并文件第一行，那么 b.js 也会进入严格模式。这在有些场景下是好事，但也可能让 b.js 里原有的不严谨写法突然全部报错。反之如果 b.js 排在前面，a.js 的指令就落到文件中间，不再位于第一行，等于一条普通字符串表达式，a.js 和 b.js 都会以普通模式运行，严格检查静默失效。

比较稳妥的组织方式是每个文件都用自己的函数作用域包起来：

```js
(function () {
  "use strict";
  var moduleScopedValue = 1;
  console.log("第一个模块", moduleScopedValue);
})();

(function () {
  "use strict";
  var anotherScopedValue = 2;
  console.log("第二个模块", anotherScopedValue);
})();
```

两个 IIFE 各自拥有独立的严格模式指令，合并顺序怎么变都不影响，变量也不会泄漏到全局。代价是多一层函数调用，但现代打包工具本来就会把模块包进函数作用域，所以这个代价几乎可以忽略。

第三种方式是使用 ES6 模块。只要文件里有 import 或 export，它就自动以严格模式执行，不需要手写指令，也不用担心拼接问题。工程里如果已经全面模块化，严格模式基本是默认状态，真正需要手动处理的只是那些以普通 script 标签直接引入的老页面脚本。

## 十八、把严格模式迁移进已有项目的步骤

老项目直接全量开启严格模式，往往会一次性冒出大量报错，所以更现实的做法是分步推进：

第一步，先找出那些依赖隐式全局变量的代码。常见特征是函数里直接给一个没声明过的名字赋值，或者用 `delete` 删除变量。可以借助编辑器搜索，把这类写法补上显式声明，再逐步把状态从全局挪进闭包或者模块。

第二步，按文件为单位开启。给一个新的工具文件或者组件文件加上严格模式指令，跑完相关测试确认没有报错，再处理下一个。旧的大文件可以暂时不动，先用新文件验证流程。

第三步，处理构造函数。检查所有构造函数是否都通过 new 调用，或者在函数开头判断 this 类型做保护，避免把严格模式下 this 为 undefined 的错误带到线上。

第四步，替换所有前导零八进制和保留字变量名。这类问题属于硬性语法错误，开启严格模式后会在解析阶段直接暴露，改起来机械但必须彻底。

第五步，把 eval 从业务代码里彻底移除。严格模式已经限制了 eval 的作用域，但 eval 本身仍有性能和安全隐患，能用函数调用或者 JSON 解析替换的就替换。

每完成一步都跑一遍回归测试，确认页面行为没有被意外改变。这样迁移的风险可控，也不会因为一次性改动太大而回滚。

## 十九、面试前的一分钟自测

合上文章之前，可以用下面这三个问题自测是否真正掌握：

问题一，严格模式是什么，为什么老浏览器不会因为遇到 use strict 而崩溃？答案要点是 ES5 引入的限制性变体，指令写成字符串字面量，老浏览器当作普通字符串忽略。

问题二，普通模式和严格模式在函数 this 和 eval 上分别有什么不同？答案要点是普通调用 this 从全局对象变成 undefined，eval 从影响外层作用域变成自成作用域。如果能顺带说出这两条会造成什么样的代码结果，面试官一般会继续追问其他区别。

问题三，为什么严格模式禁用了重复形参、八进制和保留字？答案要点是减少歧义写法、提前暴露错误、为未来语法预留名字。注意重复属性名这一条要补一句 ES6 之后已经放开，避免用过时结论。

把这三个问题用口语自然地说一遍，能在一分钟内讲清楚，就算把严格模式这道高频题真正掌握了。

## 二十、常见报错原文速查

面试或者排查代码时，能认出报错原文对应哪条规则，定位会快很多。把常见的几条集中列出来：

```text
"use strict";
undeclaredValue = 1;
// ReferenceError: undeclaredValue is not defined
```

这条是运行期错误，说明引擎拒绝了隐式全局变量。如果报错名字你根本没在代码里声明过，先检查是不是漏写了 var 或 let。

```text
"use strict";
var count = 1;
delete count;
// SyntaxError: Delete of an unqualified identifier in strict mode.
```

这条是解析期错误，只要文件里出现就整份脚本无法执行，即使那一行永远走不到。

```text
"use strict";
delete Object.prototype;
// TypeError: Cannot delete property 'prototype' of function Object() { [native code] }
```

这条是运行期错误，属性存在但不可配置，严格模式下拒绝静默失败。

```text
"use strict";
function dup(a, a) {}
// SyntaxError: Duplicate parameter name not allowed in this context
```

形参重名在严格模式下直接是语法错误，解析阶段就会失败。

```text
"use strict";
var legacy = 010;
// SyntaxError: Octal literals are not allowed in strict mode.
```

前导零的八进制写法在严格模式下被禁用，改成 0o10 即可。

```text
"use strict";
var public = "x";
// SyntaxError: Unexpected strict mode reserved word
```

保留字不能作标识符，换一个语义清晰的名字。

整理这些报错原文的价值在于，看到报错时能立刻判断是解析阶段还是运行阶段，从而知道问题出在整份脚本还是某条执行路径。比如 SyntaxError 通常意味着代码压根没有开始执行，而 TypeError 和 ReferenceError 说明代码已经跑到对应位置才出错，这两类问题的排查方式完全不同。

## 二十一、this 的边界情况补充

前面说过严格模式改变了普通函数直接调用时的 this 默认值，这里再补充几种常见调用方式，避免面试时把结论说过头：

对象方法调用时，this 指向调用它的对象，这一点普通模式和严格模式一致：

```js
"use strict";

var user = {
  name: "李四",
  getName: function () {
    return this.name;
  },
};

console.log(user.getName());
```

无论是否严格，输出都是李四。因为 this 由调用表达式 `user.getName()` 决定，不是由函数是否严格决定。

构造函数调用时，严格模式能帮你发现忘记 new 的错误：

```js
"use strict";

function Person(name) {
  this.name = name;
}

try {
  Person("王五");
} catch (err) {
  console.log("忘记 new 时报错:", err.name);
}

var realPerson = new Person("王五");
console.log(realPerson.name);
```

直接调用 Person 时 this 是 undefined，给 this.name 赋值立刻抛 TypeError，被 try catch 捕获；用 new 调用时 this 是新创建的对象，正常得到王五。普通模式下直接调用不会报错，反而会把 name 写到全局对象上，这是严格模式带来的实际收益。

使用 call 或 apply 显式改变 this 时，如果传入 null 或 undefined，普通模式会把 this 替换成全局对象，严格模式则保留传入的原始值：

```js
"use strict";

function showThis() {
  return this;
}

console.log(showThis.call(null));
console.log(showThis.call(undefined));
```

严格模式下两次都输出 null 和 undefined，不会悄悄变成全局对象。这个差异在封装工具函数时很关键，很多库会用 call 传入明确上下文，依赖严格模式保证语义不被篡改。

箭头函数没有自己的 this，它捕获外层词法作用域的 this，因此不受严格模式这条规则影响。类的构造函数和方法内部默认严格，也不需要额外写指令。把这些边界和主规则分开记，回答时才不会出现似是而非的结论。

## 常见坑

- **指令不在第一行**：前面只要有一句 `console.log` 或声明语句，`"use strict"` 就当普通字符串，整个文件退回普通模式。
- **把严格模式和普通模式的错误混在一起**：`delete 变量` 是解析阶段的 SyntaxError，删除不可删属性是运行期 TypeError，答题时区分清楚更专业。
- **还在背「重复属性一定报错」**：ES6 之后对象字面量重名属性在严格模式里也不报错了，别再拿旧结论答面试。
- **文件合并丢指令**：多个脚本直接拼接时，第一条 `"use strict"` 之后的代码全变严格，前面提取的代码又拿不到指令，用 IIFE 包裹最稳。
- **以为 class 或模块里还要手写指令**：class 主体和 ES6 模块默认严格，不用重复写。
- **把 this 差异说死**：严格模式只影响普通函数直接调用时的 this 默认值，对象方法调用和 new 调用行为另行判断。

## 面试官会问什么

**问：say something about use strict，它是什么意思？**

答：严格模式是 ES5 引入的一种限制性 JavaScript 变体，让代码脱离松散的普通模式，在解析和执行时接受更严格的检查。它不增加新功能，主要是限制危险写法、让错误更早暴露。

**问：启用严格模式有哪几种方式？**

答：三种。脚本文件第一行写 `"use strict"` 作用于整个脚本；函数体第一行写，只作用于该函数；为了避免多文件合并时指令位置失效，通常用立即执行函数包起来，把指令放在函数体第一行。另外 ES6 模块和 class 内部默认就是严格模式。

**问：严格模式和普通模式在 this 上有什么区别？**

答：普通函数直接调用时，普通模式的 this 指向全局对象，浏览器里是 window，Node 里是 global；严格模式下是 undefined。这样能避免忘记 new 时把属性误写到全局对象上。注意对象方法调用、new 调用和 call/apply 的 this 规则不变。

**问：严格模式下 eval 有什么变化？**

答：普通模式下 eval 里声明的变量会进入外层作用域，相当于把代码原地拼接；严格模式下 eval 自成作用域，内部声明的变量只在 eval 内有效，不会污染外层。

**问：为什么严格模式禁用八进制前导零和保留字？**

答：前导零写法容易和十进制混淆，所以要求改用 `0o` 前缀；保留字是为未来新版语法预留名字，避免开发者的变量名和以后新增的关键字冲突。两者都体现了严格模式更严谨、并为语言演进铺路的设计目标。

## 总结

严格模式是 ES5 加在 JavaScript 上的限制性执行模式，目的是消除不合理语法、消除不安全运行、提高编译效率、为新版本铺路。开启方式有脚本级、函数级和 IIFE 包裹三种，老浏览器会把指令当成普通字符串忽略，所以兼容性很好。

在工程实践里，可以先从新文件和新函数开始启用严格检查，把隐式全局变量、忘记 new 的构造函数、保留字变量名和 eval 逐类清理掉，再逐步推广到老代码。模块化项目和 class 内部默认就是严格模式，理解这些边界能帮助你在阅读现代框架源码时不产生疑惑。

八组差异可以按语法层和运行层分开记：未声明变量报错、delete 报错、重复形参报错、重复属性旧标准报错但 ES6 已放开、八进制改用 0o；普通调用 this 为 undefined、eval 自成作用域、保留字禁用。答题时按定义、目的、具体区别三层组织，再补上 this 与 eval 的运行结果，基本就能覆盖面试官的追问。把这条判断标准记牢，遇到严格模式的新增知识点时，也能自己判断它属于语法约束还是运行语义约束，面试时回答得会更有条理。

在真实项目里，严格模式带来的报错往往指向隐藏多年的写法问题，顺着报错把代码改成显式声明和明确调用方式，比单纯记住八条差异更有价值。

⬅️ 上一篇：[浮点数精度问题](/2026/12/05/duiyi/1698-interview-m03-014/) ｜ 下一篇：[垃圾回收与内存泄漏](/2026/12/05/duiyi/1700-interview-m03-016/) ➡️ ｜ 返回模块 ｜ 所属合集
