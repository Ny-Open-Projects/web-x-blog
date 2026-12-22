---
disableNunjucks: true
title: "JavaScript 变量声明详解：var、let、const 与暂时性死区"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# JavaScript 变量声明详解：var、let、const 与暂时性死区

> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 48 分钟

「说说 var、let、const 的区别」是前端面试里最常听说的一道题，但真正答到位的人并不多。多数人能背出「let 有块级作用域、const 不能改」这两句，一被追问变量提升到底提升了什么、为什么 `console.log(j); let j = 10;` 报的不是 `is not defined`，就开始含糊。

这篇把三个关键字放回它们诞生的历史里讲：先看作用域，再逐条拆 var 的六个特点，然后看 let 如何用四条规则纠正旧问题，最后看 const 在 let 之上多出来的两个约束。读完你会有一套可以照着说的答题顺序，也能解释每一种报错背后的真实原因。

## 你将学到

- ES5 的全局作用域、函数作用域与 ES6 新增的块级作用域分别是什么
- var 的六个特点，以及变量提升到底提升的是声明还是赋值
- 为什么全局 var 会成为 window 的属性，而 let 和 const 不会
- let 的四条规则，以及「不允许重复声明」的具体边界
- 暂时性死区的准确定义，以及 `let j; console.log(j)` 为什么不报错
- const 与 let 的两个差异，以及常量对象为什么还能改属性
- 一道可以直接背的答题模板，覆盖面试官常见的追问方向

## 一、为什么 JavaScript 里会有三种声明方式

先回答一个看起来多余的问题：既然 var 能用，为什么还要加 let 和 const？

这是历史原因。JavaScript 早期只有 var 一种声明方式，使用过程中暴露出一些设计上的问题，比如没有块级作用域、变量提升容易误用、全局声明会污染 window 对象、同一作用域可以重复声明。ES6 引入了 let 和 const，目的就是在不破坏老代码的前提下，提供更安全、更接近其他主流语言的声明方式。

所以三者的关系不是三选一，而是「老方案 + 两个改良方案」：

```text
var    早期唯一选择，规则宽松，遗留问题多
let    ES6 新增，补上块级作用域、死区、禁止重复声明
const  ES6 新增，在 let 的基础上要求初始化且不允许重新赋值
```

面试时能把这层历史背景带一句，比直接背差异清单更像真的理解过。

还有一层背景值得补上：新关键字并没有废除 var。今天的老项目里依然有大量 var，标准库和一些旧依赖也还在用它，所以必须保持向后兼容。ES6 的选择是「加新的，不改旧的」，让新代码可以用更严格的规则，老代码继续按原来的方式跑。这也是为什么同一份脚本里三种声明可以并存，而且各自遵守自己的规则。

理解了这个设计取向，就能回答一个常见的追问：为什么不直接把 var 的行为改掉？答案是改了会破坏海量存量代码，代价远大于收益。语言演进里这种「修不了旧账，就加新选项」的思路非常常见。

## 二、作用域是理解差异的前提

在讲三个关键字之前，必须先把作用域说清楚。否则「let 有块级作用域」这句话只是一句空话。

ES5 中有两种主要作用域：

1. **全局作用域**：在脚本最外层声明的变量，整段脚本都能访问。
2. **函数作用域**：在函数内部声明的变量，只有这个函数内部能访问，函数执行结束后这些变量随之销毁。

此外还存在 eval 作用域，但日常开发很少直接用，面试里也不作为重点。

ES6 新增了第三种：

3. **块级作用域**：由一对大括号包起来的区域就是块级作用域，if、for、while 的大括号都会形成块。

注意「大括号」不等于「块级作用域」，关键看用的是什么声明关键字。同样一对大括号，里面用 var 声明的变量在块外依然能访问，用 let 声明的变量在块外就访问不到。

```text
{
  var blockVar = 1;
  let blockLet = 2;
}
console.log(blockVar);  // 1，var 没有块级作用域
console.log(blockLet);  // ReferenceError，let 被限制在块内
```

上面这段故意放在 text 围栏里，因为最后一行会直接抛错，不是能顺利跑完的示例。把它拆成两个函数分别跑，就能看清区别。

```js
function readVarInBlock() {
  {
    var blockVar = 1;
  }
  return blockVar;
}

function readLetInBlock() {
  {
    let blockLet = 2;
  }
  return blockLet;
}
```

readVarInBlock 返回 1，readLetInBlock 在 return 那一行抛 ReferenceError。两个函数里的大括号完全一样，差别只来自声明关键字。

## 三、var 的第一个特点：没有块级作用域

var 声明的变量不认大括号，只认全局和函数这两层。这是它最常被吐槽的一点，也是后续所有问题的源头。

看一段反例。下面代码里变量写在大括号内，但函数末尾照样能读到它：

```js
function collectVarFromBlock() {
  {
    var countFromVar = 10;
  }
  return countFromVar;
}

console.log(collectVarFromBlock());
```

输出 10。因为 var 声明被归到函数作用域，块的大括号对它没有约束力。

换成 let，同样的结构就变成正例，变量被严格限制在大括号里：

```js
function collectLetFromBlock() {
  {
    let countFromLet = 10;
  }
  return countFromLet;
}

collectLetFromBlock();
```

这次函数执行到 return 时抛 ReferenceError，提示 countFromLet is not defined。

这个差异在条件分支和循环里尤其明显。用 var 声明的循环变量，在循环结束后依然留在函数作用域里；用 let 声明的循环变量，每一轮迭代都有自己的那份绑定。

## 四、var 的第二个特点：全局作用域与函数作用域

var 认的两层作用域，具体表现是这样的：在函数内部访问一个变量时，先在这个函数里找；找不到就顺着作用域链往外找，直到全局作用域；全局也没有，才报 not defined。

```js
var outerScore = 10;

function readScore() {
  var innerScore = 20;
  return { fromOuter: outerScore, fromInner: innerScore };
}

console.log(readScore());
```

返回对象里 fromOuter 是 10，fromInner 是 20。innerScore 是函数自己的变量，outerScore 是从外层沿作用域链找到的。

反过来看函数外部能不能访问函数内部的变量：

```js
function createLocalScore() {
  var localScore = 20;
  return localScore;
}

createLocalScore();
console.log(localScore);
```

最后一行报 localScore is not defined。函数执行完毕后，它内部声明的变量随之销毁，外部拿不到。这正是函数作用域的含义。

理解这两点是理解变量提升的前提，因为提升只会发生在「当前作用域」内，不会跨作用域乱跑。

## 五、var 的第三个特点：不初始化就得到 undefined

var 声明之后如果没赋值，变量的值不是 null，也不是报错，而是 undefined。

```js
function readUninitializedVar() {
  var pendingName;
  return pendingName;
}

console.log(readUninitializedVar());
```

输出 undefined。这一点在 let 上也一样，`let pendingName;` 之后再读，得到的同样是 undefined。真正必须初始化的是 const，这一点后面会单独讲。

面试里有人把 undefined 和「未定义」混为一谈，这里要分清楚：变量已经声明了，只是没有值，这叫 undefined；变量压根没声明，读取时抛 ReferenceError，那才是「未定义」。

## 六、var 的第四个特点：变量提升提升的是声明

这是 var 六个特点里最容易答错的一个。很多人说「var 会把变量提升到最上面」，但没说清楚提升的到底是声明还是赋值。

先看现象：

```js
function readBeforeDeclare() {
  console.log(scoreBeforeDeclare);
  var scoreBeforeDeclare = 10;
  return scoreBeforeDeclare;
}

console.log(readBeforeDeclare());
```

输出先是一个 undefined，然后是 10。为什么第一次打印没报错？因为 var 把声明部分提到了当前作用域的顶部，赋值部分留在原地。

等价写法如下，放在 text 围栏里便于逐行对照：

```text
原始代码：
  console.log(scoreBeforeDeclare);
  var scoreBeforeDeclare = 10;

等价代码：
  var scoreBeforeDeclare;
  console.log(scoreBeforeDeclare);
  scoreBeforeDeclare = 10;
```

注意「当前作用域」这个限定。如果 var 写在函数里，声明就提到函数顶部，不会提到全局；如果写在全局，声明就提到脚本顶部。

```js
var scopeOfHoist = "global";

function checkHoistScope() {
  console.log(scopeInsideFunction);
  var scopeInsideFunction = "local";
  return scopeOfHoist;
}

checkHoistScope();
```

函数里打印 scopeInsideFunction 得到 undefined，而 return 的 scopeOfHoist 是 global。两个变量各归各的作用域，不会互相覆盖。

一句话总结：提升的是声明，赋值不动。这句话在答题时一定要说出来。

## 七、var 的第五个特点：全局声明挂到 window

在浏览器环境里，全局作用域用 var 声明的变量会成为 window 对象的一个属性。

```js
var windowBoundName = "var value";
let windowUnboundName = "let value";

function readWindowProperties() {
  return {
    fromVar: window.windowBoundName,
    fromLet: window.windowUnboundName
  };
}

console.log(readWindowProperties());
```

fromVar 是字符串，fromLet 是 undefined。访问 window 上不存在的属性不会报错，只会返回 undefined，这一点正好帮我们看清两种声明的区别。

let 和 const 在全局声明的变量也存在于全局词法环境中，但不会挂到 window 上。这也是为什么老代码里常见的 `window.someVar` 写法，在改用 let 之后会突然失效。

这条特点在实践中还有一个副作用：如果第三方脚本也声明了同名的全局变量，双方会互相覆盖。这就是为什么现代工程更推荐用模块，而不是往全局丢变量。

## 八、var 的第六个特点：允许重复声明

同一个作用域里，var 可以声明多次同名变量，后面的写法会覆盖前面的值，不会报错。

```js
function repeatVarDeclaration() {
  var repeatedName = "first";
  var repeatedName = "second";
  return repeatedName;
}

console.log(repeatVarDeclaration());
```

输出 second。过程相当于「先声明一次，然后两次赋值」，因为声明会被提升并合并，最终只保留一个变量。

let 就不行，下面这段直接放在 text 围栏里，因为它会在解析阶段报错：

```text
let repeatedName = "first";
let repeatedName = "second";
// SyntaxError: Identifier 'repeatedName' has already been declared
```

不只两个 let 之间不允许重复，let 和 var 同名也不允许，var 和 let 同名同样不允许：

```text
var mixedName = 1;
let mixedName = 2;   // SyntaxError

let otherName = 1;
var otherName = 2;   // SyntaxError
```

规则可以记成：只要新声明用的是 let 或 const，同一作用域里就不能再有任何同名的声明。两个 var 是唯一的例外。

## 九、let 的第一个特点：有块级作用域

let 补上的第一块拼图就是块级作用域。前面第二节已经看过变量在大括号外访问不到的现象，这里把它放进真实场景。

```js
function countWithBlockScope() {
  let totalInBlock = 0;
  if (true) {
    let totalInBlock = 100;
    totalInBlock += 1;
  }
  return totalInBlock;
}

console.log(countWithBlockScope());
```

if 块里的 totalInBlock 和块外的 totalInBlock 是两个不同的变量，因为各自处在不同的作用域。函数返回的是块外的 0，块内的 101 在块结束时就不可访问了。

换成 var 会怎样？下面这个反例里，if 块里的赋值会直接改掉外层的变量：

```js
function countWithoutBlockScope() {
  var totalInBlock = 0;
  if (true) {
    var totalInBlock = 100;
    totalInBlock += 1;
  }
  return totalInBlock;
}

console.log(countWithoutBlockScope());
```

输出 101。两段代码长得几乎一样，结果完全不同。这就是块级作用域的实际价值：让临时变量真正临时，不会意外污染外层。

## 十、let 的第二个特点：所谓的不提升与暂时性死区

「let 不存在变量提升」是最常见的口语说法，但严格讲并不准确。准确的说法是：let 声明的变量在词法环境实例化时就被创建，但在声明语句执行之前不允许访问。

看这个例子：

```js
function readLetBeforeDeclare() {
  console.log(scoreBeforeLet);
  let scoreBeforeLet = 10;
}

readLetBeforeDeclare();
```

控制台报的不是 scoreBeforeLet is not defined，而是 ReferenceError: Cannot access 'scoreBeforeLet' before initialization。错误文案透露了关键信息：变量不是不存在，而是还没初始化，不能被访问。

这段从声明之前到声明语句执行完毕之间的区域，就叫**暂时性死区**（Temporal Dead Zone，简称 TDZ）。在死区内读取或写入变量，都会抛 ReferenceError。

```js
function writeInDeadZone() {
  scoreInDeadZone = 20;
  let scoreInDeadZone = 10;
  return scoreInDeadZone;
}

writeInDeadZone();
```

第一行是赋值，照样抛 ReferenceError。死区不只管读，也管写。

有一个细节特别容易被讲错，必须记牢：死区结束于「声明语句执行」，而不是「赋值语句执行」。看下面这个正例：

```js
function readLetWithoutInit() {
  let scoreWithoutInit;
  console.log(scoreWithoutInit);
  scoreWithoutInit = 30;
  return scoreWithoutInit;
}

console.log(readLetWithoutInit());
```

先打印 undefined，再返回 30，全程不报错。因为 `let scoreWithoutInit;` 这一句已经执行，死区已经结束，只是此时变量的值刚好是 undefined。

关于 let 的底层实现，有一种流行说法是「let 是 var 的语法糖，只是强行规定声明前不许用」。这个说法便于入门理解，但从规范角度看并不准确：let 和 const 走的是词法环境的声明记录，和 var 的变量记录是两套机制。答题时说「let 声明的变量会被提前创建但处于不可访问状态」更准确。

## 十一、let 的第三个特点：不允许重复声明

let 的第三条规则是同一作用域内不允许重复声明。前面第八节已经看过语法错误的样子，这里补上跨作用域的边界。

```js
function nestedLetNames() {
  let sharedName = "outer";
  if (true) {
    let sharedName = "inner";
    console.log(sharedName);
  }
  return sharedName;
}

console.log(nestedLetNames());
```

if 块内外各有一个 sharedName，这是合法的，因为它们不在同一个作用域。函数返回 outer，块内打印 inner。

反例则是同一对大括号里出现两次：

```text
function badLetNames() {
  let sharedName = "outer";
  let sharedName = "inner";   // SyntaxError
}
```

注意这是解析阶段就报错，不是运行到第二行才报错。所以哪怕重复声明的代码永远不执行，整个脚本也不会启动。这也是 let 比 var 更安全的原因之一：很多低级错误被提前拦住了。

## 十二、const 与 let 的两个差异

const 的绝大多数行为和 let 一样：块级作用域、声明前不可访问、暂时性死区、不允许重复声明。它只在两个地方不同。

**第一，const 声明时必须立即初始化。**

```text
const missingValue;
// SyntaxError: Missing initializer in const declaration
```

不给初始值直接语法报错。这是 const 和 let 最直观的区别，let 允许先声明后赋值，const 不允许。

正确的写法是声明的同时给值：

```js
function readConstValue() {
  const constantName = "fixed";
  return constantName;
}

console.log(readConstValue());
```

**第二，const 声明的是常量，不能重新赋值。**

```text
const lockedValue = 10;
lockedValue = 20;
// TypeError: Assignment to constant variable
```

注意报错类型是 TypeError，不是 SyntaxError。语法没问题，运行时才被拦下来。

const 的这两个约束其实是一体两面：既然不允许重新赋值，就必须在声明时把值定下来，否则会得到一个永远不能再赋值的 undefined，没有任何意义。

## 十三、const 改不了的是绑定，不是对象内容

「const 声明的是常量，值不可变」这句话容易被误解成「对象内容也不能改」。准确说法是：const 固定的是变量与值之间的绑定关系，不能让这个变量指向另一个值；但如果值本身是对象，对象内部的属性依然可以修改。

```js
function updateConstObject() {
  const studentRecord = { name: "first", age: 18 };
  studentRecord.name = "second";
  studentRecord.age = 20;
  return studentRecord;
}

console.log(updateConstObject());
```

这个函数完全正常，返回的对象里 name 和 age 都已经更新。因为改变的是对象属性，不是 studentRecord 这个绑定。

下面这个才会报错：

```text
const studentRecord = { name: "first" };
studentRecord = { name: "second" };
// TypeError: Assignment to constant variable
```

给 const 变量重新指向一个新对象，就是重新赋值，必然报错。

数组同理。`const scoreList = [];` 之后 `scoreList.push(1)` 是合法的，`scoreList = [1]` 是违法的。面试里能区分「改绑定」和「改内容」，通常会被认为是真正用过 const 的信号。

如果确实需要对象内容也不可变，那是另一个话题，要用到 Object.freeze 一类手段，和 const 本身的规则不是一回事。

## 十四、循环里的 var 与 let

把三个关键字的规则合起来看，循环是最典型的练习场。面试里常给出一段 setTimeout 加循环变量的代码，问输出是什么。

先看 var 版本：

```js
function scheduleWithVar() {
  var tasks = [];
  for (var index = 0; index < 3; index++) {
    tasks.push(function printIndex() {
      return index;
    });
  }
  return tasks.map(function callTask(task) {
    return task();
  });
}

console.log(scheduleWithVar());
```

输出是三个 3。var 没有块级作用域，三轮循环里的函数引用的是同一个 index；循环结束后 index 变成 3，三个函数再去读，拿到的就都是 3。

换成 let：

```js
function scheduleWithLet() {
  var tasks = [];
  for (let index = 0; index < 3; index++) {
    tasks.push(function printIndex() {
      return index;
    });
  }
  return tasks.map(function callTask(task) {
    return task();
  });
}

console.log(scheduleWithLet());
```

输出变成 0、1、2。let 让每一轮迭代都有自己的 index 绑定，函数闭包记住的是各自那一轮的值。

这里没有引入任何新 API，只是前面讲的块级作用域在循环场景下的自然结果。能把这道题和「let 有块级作用域」联系起来，说明知识是成体系的，而不是零散背诵。

## 十五、直接可用的答题模板

面试时不需要把上面所有内容都倒出来。按下面的顺序说，既完整又有层次，通常一分钟左右。

```text
第一步，先讲历史：早期只有 var，ES6 为解决 var 的遗留问题新增 let 和 const。

第二步，讲作用域铺垫：ES5 有全局和函数作用域，ES6 新增块级作用域，
块级作用域就是一对大括号包起来的区域。

第三步，讲 var 六点：没有块级作用域；有全局和函数作用域；
不初始化得到 undefined；存在变量提升，提升的是声明，赋值不动；
全局 var 会挂到 window；同一作用域允许重复声明。

第四步，讲 let 四点：有块级作用域；声明前不可访问；
存在暂时性死区；不允许重复声明，包括和 var 同名也不行。

第五步，重点解释死区：console.log(j); let j = 10;
报的是 Cannot access before initialization，
因为变量已经创建但还没完成初始化，这段区域叫暂时性死区。

第六步，讲 const 两点：必须立即初始化；不能重新赋值。
再补一句，const 固定的是绑定，对象内容仍然可以修改。
```

这套模板的关键在于顺序。先铺垫作用域，再讲 var，再讲 let，最后讲 const，面试官追问哪一层都能接住。如果一上来就说「let 有块级作用域、const 不能改」，很容易被判定为背答案。

## 十六、把 var 的六特点放进一张对照表

前面分节讲过的内容，这里用一张表收拢。表格里的「验证方式」一列可以直接拿去在控制台里试，面试前过一遍比反复读文字有效。

```text
特点                    典型现象                          验证方式
没有块级作用域          块内 var 块外能读到               在 if 块里 var 一个变量，块外 console.log
有全局和函数作用域      函数外读不到函数内的 var          函数内 var 后，在函数外读取
不初始化得到 undefined  声明后不赋值，读出来是 undefined  只写 var a; 然后 console.log(a)
存在变量提升            声明前使用得到 undefined         先 console.log(a) 再 var a = 10
全局声明挂到 window     window.a 能取到值               全局 var a 后读 window.a
允许重复声明            后一个声明覆盖前一个             同一作用域写两次 var a
```

这张表里最值得多看一眼的是「变量提升」那一行。同样是「在声明前使用」，var 得到 undefined，let 得到 ReferenceError。面试官真正想听的往往就是这一句对比。

## 十七、重复声明的边界再确认

重复声明这条规则看起来简单，真遇到混用就容易含糊。下面把合法和非法的情况列成矩阵，读的时候只盯住一条：新声明的关键字是不是 let 或 const。

```text
已有声明      新声明      同一作用域是否合法
var           var         合法，后面的赋值覆盖前面的
var           let         不合法，SyntaxError
let           var         不合法，SyntaxError
let           let         不合法，SyntaxError
const         const       不合法，SyntaxError
const         let         不合法，SyntaxError
let           const       不合法，SyntaxError
```

跨作用域的情况全部合法，只要不在同一对大括号里。这也解释了为什么工程代码里经常出现同名的 index：它们分布在不同函数和不同块里，互不干扰。

下面这个反例会把整个脚本拦在解析阶段，哪怕重复声明的代码写在永远不执行的分支里也一样：

```text
function neverCalled() {
  var duplicateFromVar = 1;
  let duplicateFromVar = 2;
}

console.log("这句话永远不会输出");
```

引擎在解析阶段就发现同一作用域里的 var 与 let 同名，直接抛 SyntaxError，后面的输出语句根本没有执行机会。对比 var 两次声明的宽松程度，就能理解 ES6 为什么要收紧这条规则。

## 十八、全局污染为什么值得在意

全局 var 挂到 window 这件事，单看例子像个冷知识，放到多人协作的工程里就是实打实的隐患。假设页面里先后加载了两个脚本：

```html
<script src="legacy-widget.js"></script>
<script src="new-dashboard.js"></script>
```

如果 legacy-widget.js 在全局写了 `var currentUser = "legacy";`，而 new-dashboard.js 也写了 `var currentUser = "dashboard";`，两个脚本共享同一个 window 对象，后加载的会覆盖先加载的。更麻烦的是，覆盖发生的位置离使用位置可能很远，排查起来非常费劲。

改用 let 之后，变量只存在于全局词法环境，不会成为 window 的属性。两个脚本即使名字相同，只要各自包在函数或块里，就能各用各的。

```js
function loadLegacyWidget() {
  let isolatedName = "legacy";
  return isolatedName;
}

function loadNewDashboard() {
  let isolatedName = "dashboard";
  return isolatedName;
}

console.log(loadLegacyWidget(), loadNewDashboard());
```

两个 isolatedName 分属不同函数作用域，互不干扰。这也是为什么现代工程强调「少往全局放东西」，let 和 const 在语法层面就帮了一把。

## 十九、暂时性死区的三个触发场景

死区最常被演示的是「声明前读取」，但写入同样会触发，块内遮蔽还会制造看起来很反直觉的结果。三个场景放在一起看，规则就牢了。

第一个场景是声明前读取，前面已经看过：

```js
function readInsideDeadZone() {
  console.log(deadZoneName);
  let deadZoneName = "ready";
  return deadZoneName;
}

readInsideDeadZone();
```

第二个场景是声明前写入：

```js
function writeInsideDeadZone() {
  deadZoneName = "ready";
  let deadZoneName;
  return deadZoneName;
}

writeInsideDeadZone();
```

赋值操作同样抛 ReferenceError。死区不是「读不了」，而是这个绑定整体不可访问。

第三个场景最有意思：外层有同名变量，内层块的声明还没执行，此时读到的不是外层变量，而是直接抛错。

```js
function shadowInsideDeadZone() {
  let shadowName = "outer";
  if (true) {
    console.log(shadowName);
    let shadowName = "inner";
  }
  return shadowName;
}

shadowInsideDeadZone();
```

if 块里的 console.log 找不到「外层的 shadowName」，因为块内已经存在同名 let 声明，整个块从开头到声明语句之间都是这个新绑定的死区。外层的那个值被遮蔽了，但内层的又不能访问，于是直接抛错。

这个场景说明，死区的判断是看「当前块里有没有同名声明」，不是看「外层能不能找到变量」。理解这一点，遇到奇怪的 ReferenceError 就不会只剩猜了。

三个场景的共同点只有一句：声明语句执行之前，这个绑定不可访问。至于是读、是写，还是外层有同名变量，都不会改变结论。把这句话记住，死区相关的题就都能套上去。

## 二十、答题时最容易漏掉的三句话

把常见的回答和高质量的回答放在一起对比，差别往往就在下面三句。

```text
第一句：提升的是声明，赋值不动。
很多人只说「var 会提升」，补上这一句才算说准。

第二句：let 也不是完全没有创建，只是声明前不可访问。
这一句能解释清楚为什么报错文案是 cannot access before initialization。

第三句：const 固定的是绑定，不是对象内容。
这一句能挡住最常见的追问，也说明真的用过 const。
```

三句话都不长，但在面试官耳朵里的分量很重。它们分别对应变量提升、暂时性死区、常量语义三个核心考点。

如果时间只够准备一道题，建议把这三条措辞连同前面那套六步模板一起记下来。模板保证结构完整，三句话保证细节准确，两者搭配起来，回答既有条理又有精度，不容易在追问环节丢分。

## 常见坑

第一，把「let 不存在变量提升」说成「let 没有提升」。准确说法是变量在词法环境实例化时已经创建，但声明语句执行前不可访问，所以报的是 cannot access before initialization，不是 is not defined。

第二，把死区的结束点说成赋值语句。死区结束于声明语句执行，`let j;` 之后再读得到 undefined，这是合法的正例。

第三，说 const 的值完全不可变。const 固定的是绑定关系，对象属性照样能改。想让对象内容不可变需要另外的手段。

第四，忽略全局环境的差异。var 在浏览器全局声明会挂到 window，let 和 const 不会。在 Node.js 的模块环境里情况又有不同，答题时默认说浏览器环境即可，但要知道前提。

第五，把 SyntaxError 和 TypeError 混着说。重复声明 let、const 缺少初始化值是解析阶段的 SyntaxError；给 const 重新赋值是运行时的 TypeError。报错类型本身就是很好的区分线索。

第六，讲不清重复声明的边界。两个 var 同名合法，let 与 var 同名、let 与 let 同名、const 与任何同名都不合法，只要新声明是 let 或 const，同作用域就不允许重名。

第七，把循环里的 var 说成「每次循环创建新变量」。var 在所有轮次里共用一个绑定，循环结束后才得到最终值；let 才是每一轮迭代各自一份绑定。这是块级作用域的直接推论，不需要额外机制去解释。

第八，只背结论不做验证。这一篇里几乎每条规则都有对应的两行代码，面试前亲手在控制台跑一遍，报错文案记在脑子里，现场回答时会自然很多。

## 面试官会问什么

**问：var、let、const 的区别是什么？**

答：var 是 ES5 唯一的声明方式，有六个特点：没有块级作用域、有全局和函数作用域、不初始化得到 undefined、存在变量提升且提升的是声明、全局声明挂到 window、允许重复声明。let 是 ES6 新增的，正好补上四条：有块级作用域、声明前不可访问、有暂时性死区、不允许重复声明。const 和 let 基本一致，只多两点：必须立即初始化，以及不能重新赋值。

**问：什么是块级作用域？**

答：由一对大括号包起来的区域就是块级作用域，if、for 等语句的大括号都会形成块。它的效果是用 let 或 const 在块内声明的变量，块外访问不到；而 var 不认这种作用域，块内声明的变量块外依然可用。

**问：`console.log(j); let j = 10;` 为什么报的不是 j is not defined？**

答：因为 j 并不是不存在。let 声明的变量在词法环境实例化时已经被创建，只是从代码块开始到声明语句执行之前处于暂时性死区，不允许访问。所以报的是 ReferenceError: Cannot access 'j' before initialization。如果变量真没声明，才会报 is not defined。

**问：const 声明的对象为什么还能改属性？**

答：const 限制的是变量绑定，也就是不能让变量指向另一个值。对象本身是可变引用，改属性并没有改变绑定关系，所以合法。只有写 `studentRecord = otherObject` 这种重新赋值的操作才会抛 TypeError。

**问：变量提升到底提升了什么？**

答：提升的是声明，不是赋值。比如先打印 a 再写 `var a = 10;`，等价于先在作用域顶部写 `var a;`，然后打印得到 undefined，最后才执行 a = 10。let 和 const 也会让变量被提前创建，但声明语句执行前处于死区，不能访问。

**问：循环里用 var 声明的索引，为什么在定时器里读到的都是最终值？**

答：因为 var 没有块级作用域，所有轮次共用同一个索引绑定。循环结束后索引已经变成最终值，定时器回调执行时读到的就是这个最终值。换成 let，每一轮迭代都会有自己的索引绑定，回调记住的是各自那一轮的值，所以输出 0、1、2。

**问：const 声明的数组还能 push 元素吗？**

答：可以。push 修改的是数组对象本身的内容，没有改变变量指向，不违反 const 的规则。只有给这个变量重新赋值一个新数组才会抛 TypeError。这个例子很适合用来说明「const 固定的是绑定，不是内容」。

## 总结

三种声明方式的差异，本质上是一场持续多年的修补。var 规则宽松，带来了块级作用域缺失、变量提升误用、全局污染、重复声明等问题；ES6 用 let 补上块级作用域、死区和禁止重名，用 const 再加上必须初始化和禁止重新赋值。

回答这道题的稳妥顺序是：先讲作用域的历史演进，再逐条列 var 的六个特点，然后讲 let 的四条规则和暂时性死区的报错细节，最后讲 const 的两个差异，并补一句 const 固定的是绑定而不是对象内容。这个顺序从背景到细节层层递进，比孤立地背差异清单更能经得起追问。

真正需要记在脑子里的不是条目数量，而是每条规则背后的动机：为什么要块级作用域，为什么要禁止声明前访问，为什么要禁止重复声明。动机清楚了，条目自然不会背错。

最后再看一遍那句最容易答错的话。let 不是「没有提升」，而是「创建了但声明语句执行前不可访问」；const 不是「值完全不变」，而是「绑定不能换」。把这两处措辞修正过来，这道题基本就能拿到满分。

---

⬅️ 上一篇：[CSS3 遮罩](/2026/12/05/duiyi/1684-interview-m02-018/) ｜ 下一篇：[值和引用](/2026/12/05/duiyi/1686-interview-m03-002/) ➡️ ｜ 返回模块 ｜ 所属合集
