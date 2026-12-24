---
disableNunjucks: true
title: "值与引用详解：基本类型、堆栈存储与四大区别"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 值与引用详解：基本类型、堆栈存储与四大区别

> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 42 分钟

「JavaScript 的基本类型有哪些，基本类型和引用类型有什么区别」是笔面试里的常客。看似基础，实际能一层层追问下去：为什么 typeof null 是 object，null 和 undefined 到底谁先出现，为什么给字符串挂属性不报错却读不出来。

这篇从两大分类讲起，把栈和堆的存储模型摆清楚，再逐条拆开访问方式、比较方式、动态属性、变量赋值这四个核心区别。最后给你一套能直接照着说的答题模板。

## 你将学到

- 六种基本类型与唯一的引用类型 object
- 为什么基本类型叫简单值，引用类型为什么存在堆里
- 栈区先进后出的含义，以及函数调用时的入栈出栈
- typeof null 返回 object 的底层原因，以及这个 bug 为什么不修
- null 与 undefined 的出现顺序、转换结果和典型使用场景
- 基本类型与引用类型在四个维度上的具体差异
- 包装对象如何解释「字符串挂属性不报错但读不出来」

## 一、面试为什么爱考这道题

这道题的value不在于让你背几个类型名，而在于它同时考察三件事：你知不知道 JavaScript 的类型分类，你理不理解内存里大致发生了什么，你能不能解释日常代码里那些看起来奇怪的现象。

```text
第一层：背出类型名
第二层：说清存储位置和赋值行为
第三层：用这些知识解释 typeof null、包装对象、数组比较等追问
```

很多人卡在第二层。他们知道「基本类型存栈，引用类型存堆」，但说不清栈里到底存了什么，也不知道为什么引用类型赋值之后两边会互相影响。这一层补上，后面的现象就都能解释了。

## 二、两大类：六种基本类型与 object

JavaScript 的数据类型分成两大类。

第一类是基本类型，也叫简单值或原始值，一共六种：

```text
string      字符串
number      数字
boolean     布尔值
undefined   未定义
null        空
symbol      ES6 新增，符号
```

第二类是引用类型，只有一种：object。数组是 object，函数是 object，日期是 object，正则也是 object。用 typeof 检查数组，得到的同样是 object：

```js
function checkTypes() {
  return {
    stringType: typeof "hello",
    numberType: typeof 10,
    booleanType: typeof true,
    undefinedType: typeof undefined,
    nullType: typeof null,
    symbolType: typeof Symbol("id"),
    arrayType: typeof [1, 2, 3],
    objectType: typeof { name: "student" }
  };
}

console.log(checkTypes());
```

返回值里 nullType 是 object，arrayType 也是 object。前者是历史遗留问题，后面单独讲；后者是正常结果，因为数组本来就是对象的一种。

## 三、为什么基本类型叫简单值

基本类型之所以叫简单值，是因为它们不可再拆分，是语言里最小的数据单位。

```text
数字 10           拆不动了
布尔值 true       拆不动了
字符串 "hello"    作为基本值时就是一个整体
null              就是一个值
undefined         就是一个值
```

反过来看对象。一个学生对象可以由姓名、年龄、分数组成，而这些字段本身又是字符串和数字；字段里还能再塞一个对象，形成嵌套。

```js
function createStudent() {
  return {
    name: "张三",
    age: 18,
    score: 100,
    detail: {
      className: "一班"
    }
  };
}
```

这个对象可以不断往下拆，每个叶子节点都是基本类型。所以对象叫复杂值，也叫引用值。它的大小在声明时是未知的，因为你可以随时往里加字段。

## 四、栈区与堆区：地址和真身

内存可以粗略分成栈区和堆区。基本类型直接存在栈区，引用类型的真身存在堆区，栈区只存一个指向堆区的位置，也就是地址。

```text
栈区                          堆区
---------------------         ---------------------
name: "张三"                  0x1001: { name, age }
age: 18                       0x1002: [1, 2, 3]
obj: 0x1001        -------->
arr: 0x1002        -------->
```

栈区的特点是先进后出，像只有一个开口的乒乓球盒。最先放进去的球最后才能拿出来，最后放进去的球最先拿。

基本类型的值直接放在栈里，读取时按值访问。引用类型在栈里只占一小格，里面放的是地址；真正的数据在堆里，读取时要先拿到地址，再顺着地址去堆里找。

这个模型解释了后面几乎所有差异：赋值时复制的是栈里的那一格，而引用类型栈里那一格只有地址，所以复制过去的是地址，两个变量就指向同一份堆数据。

## 五、函数调用与栈的入栈出栈

栈的先进后出不是抽象概念，函数调用就是活例子。假设 a 函数里调用 b，b 里调用 c：

```js
function callA() {
  return callB();
}

function callB() {
  return callC();
}

function callC() {
  return "done";
}

console.log(callA());
```

执行过程是这样的：

```text
1. 全局上下文入栈
2. 调用 a，a 的执行上下文入栈
3. a 里调用 b，b 的执行上下文入栈
4. b 里调用 c，c 的执行上下文入栈
5. c 执行完，c 出栈，回到 b
6. b 执行完，b 出栈，回到 a
7. a 执行完，a 出栈，回到全局
```

最后进去的 c 最先出来，最先进去的全局上下文最后才结束。这和乒乓球盒完全一致。

每个执行上下文里都有自己这一层声明的变量，基本值就存在对应的栈帧里。函数结束后栈帧弹出，里面那些基本值随之失效。这也解释了为什么函数内部的局部变量在外面访问不到。

## 六、typeof null 的历史 bug 与二进制考古

typeof null 返回 object，这是 JavaScript 第一版就有的 bug，而且永远不会修。

```js
function checkNull() {
  return typeof null;
}

console.log(checkNull());
```

结果是 object。原因要回到语言底层的类型标记。所有的数据在内存里最终都是二进制，早期引擎判断一个对象是否为对象时，看的是前三位是否为 0。前三位为 0，就认为是对象类型。

null 表示空，它的二进制表示是全零。全零意味着前三位也是零，于是被判定成了 object。

```text
普通对象引用       前三位 000  ->  判定为 object
null              全 0，前三位 000  ->  也判定为 object
```

为什么不修？因为修了会破坏现存的所有代码。语言发布之后，无数库和业务代码都在用 typeof 做判断，其中一部分依赖了这个错误行为。修正一个底层判断，等于让这些代码在同一天集体改变行为，代价无法接受。

所以这个 bug 被保留下来，成为 JavaScript 里最著名的考古现场之一。答题时说清「前三位为 0 判对象，null 全零」就能拿到这一问的分数。

## 七、null 与 undefined 的诞生顺序

先有 null，后有 undefined。

1995 年语言诞生时，参照 Java 只设置了一个表示「无」的值，就是 null。后来设计者觉得这样还不够，于是补造了 undefined。原因有两条：

```text
原因一：null 被当成对象，但「无」最好不要是对象
原因二：null 会自动转成 0，早期没有错误处理机制时，这种转换很容易掩盖错误
```

第二条尤其关键。假设某个变量本该是数字，结果取到了 null，参与运算时变成 0，程序继续跑下去却算错了结果，开发者很难发现。undefined 转成数字是 NaN，更容易暴露问题。

undefined 是为了填补 null 留下的坑而出现的。两者并存至今，语义各不相同。

## 八、null 的用法：转 0、函数参数与原型链终点

null 转成数字得到 0，这在面试里经常被问到。

```js
function convertNull() {
  return {
    asNumber: Number(null),
    asString: String(null),
    asBoolean: Boolean(null)
  };
}

console.log(convertNull());
```

结果分别是 0、字符串 "null"、false。记住转数值是 0 就够了。

null 的典型用途有两个。第一，作为函数参数，表示这个参数不是对象，或者明确传一个空值进去。第二，作为原型链的终点。

```text
普通对象 -> 原型对象 -> Object.prototype -> null
```

原型链一路往上找，最终会到 null。这不是「没找到」的偶然结果，而是语言设计时刻意设置的终点。所以判断一个原型链是否走到头，就是看它是不是 null。

null 表达的是「压根没有这个东西」，是有意设置的空。

## 九、undefined 的用法：转 NaN 与四种常见场景

undefined 转成数字得到 NaN，表示一个非数字。

```js
function convertUndefined() {
  return {
    asNumber: Number(undefined),
    asBoolean: Boolean(undefined),
    isNaNResult: Number.isNaN(Number(undefined))
  };
}
```

undefined 的常见出现场景有四种：

```text
一、变量声明了但没有赋值
二、调用函数时应该有参数却没传
三、对象上不存在的属性
四、函数没有写 return
```

这四种情况的共同点是：东西存在，或者位置存在，只是没有值。null 表示「没有这个东西」，undefined 表示「有这个东西，但没值」。这个语义差别是面试里最想听的一句话。

## 十、区别一：访问方式，按值与按地址

基本类型按值访问。赋值时复制的是值本身，两个变量从此各有一份，互不影响。

```js
function copyPrimitive() {
  const firstText = "hello";
  let secondText = firstText;
  secondText = "world";
  return { firstText, secondText };
}

console.log(copyPrimitive());
```

firstText 还是 hello，secondText 变成 world。改第二个变量不会动到第一个，因为它们各自存了一份完整的值。

引用类型赋值时复制的是地址。两个变量指向同一份堆数据，改其中一个，另一个跟着变。

```js
function copyReference() {
  const firstStudent = { name: "张三" };
  const secondStudent = firstStudent;
  secondStudent.name = "李四";
  return firstStudent.name;
}

console.log(copyReference());
```

返回的是「李四」。secondStudent 改的是地址指向的那份对象，而 firstStudent 指向的是同一个对象，所以它看到的名字也变了。

这是「按值访问」和「按引用访问」的核心分界。注意一个细节：引用类型的赋值动作本身仍然是按值复制，只不过复制的那个值是地址。理解这句话，很多表述上的纠结就消失了。

## 十一、区别二：比较方式，比值与比地址

基本类型比较的是值，两个 10 相等。

```js
function comparePrimitives() {
  return { numberEqual: 10 === 10, textEqual: "a" === "a" };
}

console.log(comparePrimitives());
```

引用类型比较的是地址。内容再像，只要是两个独立创建的对象，地址就不同，严格相等比较返回 false。

```js
function compareReferences() {
  const leftArray = [1, 2, 3];
  const rightArray = [1, 2, 3];
  return {
    equalArrays: leftArray === rightArray,
    sameObject: leftArray === leftArray
  };
}

console.log(compareReferences());
```

equalArrays 是 false，sameObject 是 true。两个数组内容一模一样，但各自在堆里占了一块空间，地址不同，所以不相等。

这个结论在实践里很常见。用严格相等判断两个对象是否「内容一样」一定会失败。想比较内容，要么逐字段比较，要么用专门的深比较工具。

反例是把数组直接当值比较：

```text
if (currentList === defaultList) { ... }
```

这样的判断只有在两者指向同一个对象时才成立，内容相同不算。正例是写个函数逐项比，或者比较能唯一标识内容的字段。

## 十二、区别三：动态属性与包装对象

引用类型可以自由添加、修改、删除属性。

```js
function addDynamicProperty() {
  const student = {};
  student.name = "张三";
  student.age = 18;
  delete student.age;
  return student;
}

console.log(addDynamicProperty());
```

基本类型不可以。给字符串挂属性不会报错，但读出来是 undefined。

```js
function addPropertyToString() {
  const text = "hello";
  text.name = "张三";
  return text.name;
}

console.log(addPropertyToString());
```

结果是 undefined。非严格模式下这一句静默失败，严格模式下会抛 TypeError。

为什么静默失败？因为读取基本类型的方法或属性时，引擎会临时创建一个包装对象。给 text.name 赋值时，属性挂在这个临时包装对象上，语句结束后包装对象就被丢掉了。下一次读 text.name，又创建一个新的包装对象，上面并没有 name，所以得到 undefined。

```text
text.name = "张三"
  -> 临时 new String("hello")
  -> 属性挂在临时对象上
  -> 临时对象丢弃

读取 text.name
  -> 又创建一个新的临时对象
  -> 没有 name 属性
  -> undefined
```

这也解释了为什么字符串能调用 length 和 slice：调用方法时同样会临时包装，方法执行完包装对象就消失。字符串本身始终是不可变的。

## 十三、区别四：变量赋值的本质

第四条区别和第一条看起来重复，但角度不同。第一条讲的是访问方式，第四条讲的是赋值时栈里那一格到底复制了什么。

```text
基本类型赋值：复制值
  let a = 10; let b = a;
  栈里 a 和 b 各存一份 10

引用类型赋值：复制地址
  const o1 = {}; const o2 = o1;
  栈里 o1 和 o2 各存一份同一个地址
  堆里只有一份对象
```

函数传参也遵循同样的规则。把基本类型传进函数，函数里改参数不影响外部；把对象传进函数，函数里改对象属性，外部能看到变化。

```js
function changePrimitive(value) {
  value = 100;
  return value;
}

function changeObjectProperty(target) {
  target.name = "changed";
  return target;
}

function demonstrateArgumentPassing() {
  const numberValue = 10;
  const student = { name: "original" };
  changePrimitive(numberValue);
  changeObjectProperty(student);
  return { numberValue, studentName: student.name };
}

console.log(demonstrateArgumentPassing());
```

numberValue 还是 10，student.name 变成 changed。参数传进去时复制的是栈里那一格，对象那一格是地址，所以函数拿到地址后能改到同一份堆数据。

注意一种常见误解：说「对象是引用传递」并不准确。准确说法是「按值传递，值是引用」。这个说法在面试里说出来很加分。

## 十四、常见变形题演练

把规则套到几道常见题上，检查一下是不是真懂了。

第一题，数组 push：

```js
function arrayPushCase() {
  const original = [1, 2];
  const alias = original;
  alias.push(3);
  return original;
}

console.log(arrayPushCase());
```

返回 [1, 2, 3]。alias 和 original 指向同一个数组，push 改的是那一份数组。

第二题，重新赋值不等于修改对象：

```js
function reassignCase() {
  const original = { name: "张三" };
  let alias = original;
  alias = { name: "李四" };
  return original.name;
}

console.log(reassignCase());
```

返回「张三」。alias = 新对象只是把 alias 栈里的地址换掉了，original 的地址没变，堆里原来的对象也没变。

第三题，函数返回对象：

```js
function returnObjectCase() {
  const created = { count: 0 };
  return created;
}

function useReturnedObject() {
  const received = returnObjectCase();
  received.count += 1;
  return received.count;
}

console.log(useReturnedObject());
```

返回 1。created 在函数结束后栈帧弹出，但它指向的堆对象还活着，因为 received 拿着同一个地址。

## 十五、答题模板与追问应对

面试时按下面的顺序回答，结构清晰又不容易漏点。

```text
第一步，先分类：
  基本类型六种，string、number、boolean、undefined、null、symbol；
  引用类型只有 object，数组 typeof 也是 object。

第二步，讲存储：
  基本类型存栈区，值直接放在栈里；
  引用类型存堆区，栈里只存一个指向堆的地址。

第三步，讲四个区别：
  访问方式：基本类型按值访问，引用类型按地址访问；
  比较方式：基本类型比值，引用类型比地址；
  动态属性：引用类型可以添加删除属性，基本类型不可以；
  变量赋值：基本类型复制值，引用类型复制地址。

第四步，准备追问：
  typeof null 是 object 的历史 bug；
  null 与 undefined 的区别；
  字符串挂属性为什么读不出来。
```

四步说完大约一分钟，既覆盖了考点，又留出了追问空间。切忌只背一句「一个存栈一个存堆」就停住，那样会被认为理解不深。

## 十六、从引用模型理解浅拷贝与深拷贝

引用类型赋值的本质是复制地址，这直接引出了深浅拷贝的问题。直接赋值不叫拷贝，它只是让两个变量指向同一份数据。

```js
function directAssignCase() {
  const source = { info: { score: 100 } };
  const copied = source;
  copied.info.score = 200;
  return source.info.score;
}

console.log(directAssignCase());
```

返回 200，因为 copied 和 source 指向同一个对象。想让两份数据互不干扰，就要在堆里再造一份。浅拷贝只复制第一层，嵌套的引用仍然共享。

```js
function shallowCopyCase() {
  const source = { name: "张三", info: { score: 100 } };
  const copied = Object.assign({}, source);
  copied.name = "李四";
  copied.info.score = 200;
  return { sourceName: source.name, sourceScore: source.info.score };
}

console.log(shallowCopyCase());
```

source.name 还是「张三」，因为第一层是基本类型，复制的是值；source.info.score 变成 200，因为 info 是对象，浅拷贝复制的是它的地址。

深拷贝要递归复制每一层，直到遇到基本类型为止。课程配套资料里给过一个原生实现，核心思路是判断类型后分别处理数组和普通对象：

```js
function deepClone(target) {
  if (typeof target !== "object" || target === null) {
    return target;
  }
  if (Array.isArray(target)) {
    return target.map(function (item) {
      return deepClone(item);
    });
  }
  const result = {};
  for (const key in target) {
    result[key] = deepClone(target[key]);
  }
  return result;
}
```

这个函数遇到基本类型直接返回，遇到数组返回新数组并递归元素，遇到普通对象返回新对象并递归属性。每一层引用都被重新创建，所以改副本不会影响原对象。

```js
function verifyDeepClone() {
  const source = { info: { score: 100 }, scores: [1, 2] };
  const copied = deepClone(source);
  copied.info.score = 200;
  copied.scores.push(3);
  return { sourceScore: source.info.score, sourceLength: source.scores.length };
}

console.log(verifyDeepClone());
```

返回 100 和 2，两份数据彻底分开。这个例子把值和引用的差异从「两个变量」推广到了「两棵树」，是面试里很自然的延伸。

## 十七、严格模式让静默失败变成报错

给基本类型挂属性在非严格模式下静默失败，在严格模式下会直接抛 TypeError。

```js
function strictAssignError() {
  "use strict";
  const text = "hello";
  text.extra = "value";
  return text.extra;
}

strictAssignError();
```

函数一执行就抛错。这个差异常被用来出判断题，问「给字符串添加属性会不会报错」，正确答案是「看模式」。

严格模式还带来其他与类型相关的变化：未声明的变量不能赋值，删除变量会报错，函数里同名形参不允许。这些都是为了让错误更早暴露，而不是让程序带着错误继续跑。

```text
非严格模式：能忍就忍，错误被掩盖
严格模式：直接抛错，错误在第一时间暴露
```

理解这一层，就能把「包装对象」和「错误处理方式」这两块知识串起来：前者解释属性为什么挂不上，后者解释为什么有时报错有时不报错。

## 十八、symbol 为什么算基本类型

symbol 是 ES6 新增的第六种基本类型，它通过 Symbol 函数创建，用来产生独一无二的值。

```js
function createSymbols() {
  const first = Symbol("id");
  const second = Symbol("id");
  return {
    equal: first === second,
    typeOf: typeof first
  };
}

console.log(createSymbols());
```

equal 是 false，即使描述相同，两个 symbol 也不相等。typeOf 是 symbol，说明它有自己的类型标签。

symbol 被归为基本类型，是因为它不可再拆分，也没有属性集合。虽然用 Symbol 创建出来的是一个值，但这个值是最小单位，不能像对象那样往里塞字段。

常见用途是作为对象属性的键，避免键名冲突：

```js
function useSymbolKey() {
  const hiddenKey = Symbol("hidden");
  const target = { [hiddenKey]: "secret", visible: "public" };
  return {
    viaSymbol: target[hiddenKey],
    symbolKeys: Object.getOwnPropertySymbols(target).length
  };
}
```

普通遍历键名时看不到 symbol 键，这也是它适合做内部标记的原因。面试里能提一句 symbol 的用途，比只背出名字更有说服力。

## 十九、typeof 家族对照与更可靠的判断

typeof 是最常用的类型判断工具，但它的结果并不总是符合直觉。

```text
typeof "hello"          string
typeof 10               number
typeof true             boolean
typeof undefined        undefined
typeof null             object     历史 bug
typeof Symbol("id")     symbol
typeof [1, 2]           object
typeof {}               object
typeof function () {}   function
```

判断数组要用 Array.isArray，判断 null 要和 null 直接比较，判断普通对象要排除 null 和数组。把这些判断写成一个函数，覆盖常见情况：

```js
function detectType(value) {
  if (value === null) {
    return "null";
  }
  if (Array.isArray(value)) {
    return "array";
  }
  if (typeof value === "function") {
    return "function";
  }
  return typeof value;
}
```

顺序很重要。null 必须先单独判断，否则 typeof 会返回 object；数组要在 typeof 之前判断，否则拿不到 array 这个结果。

```js
function checkDetectType() {
  return [
    detectType(null),
    detectType([1]),
    detectType(function () {}),
    detectType("text"),
    detectType({})
  ];
}
```

结果依次是 null、array、function、string、object。这套顺序在业务代码里可以直接用。

## 二十、一张清单判断赋值后的相互影响

遇到「改了 A，B 会不会变」这类问题，按下面的清单走一遍就行。

```text
第一步：看变量里存的是值还是地址
  基本类型 -> 值
  引用类型 -> 地址

第二步：看操作是改内容还是换地址
  改属性、push、改元素 -> 改的是堆里的内容
  重新赋值一个新对象 -> 换的是栈里的地址

第三步：看两个变量是否指向同一地址
  同一个地址 -> 改内容会互相影响
  不同地址 -> 改内容互不影响
  换地址只影响当前变量

第四步：看比较是比值还是比地址
  基本类型 -> 值相等就相等
  引用类型 -> 地址相等才相等
```

拿这道常见问题练手：

```js
function trickyCase() {
  const first = { list: [1, 2] };
  const second = first;
  second = { list: [1, 2] };
  second.list.push(3);
  return { firstLength: first.list.length, secondLength: second.list.length };
}

console.log(trickyCase());
```

second 一开始和 first 指向同一对象，但随后被重新赋值为一个新对象，两者分道扬镳。之后的 push 只影响 second，所以 first 长度是 2，second 长度是 3。

这类题目看着绕，只要按清单把「指向」和「操作类型」分开看，答案就稳定了。

## 二十一、三个容易混淆的判断现场

把前面那些规则放到具体场景里，再练三次，印象会深很多。

第一个现场是函数返回基本类型：

```js
function returnPrimitive() {
  const localValue = 42;
  return localValue;
}

function usePrimitiveResult() {
  const received = returnPrimitive();
  return received;
}

console.log(usePrimitiveResult());
```

localValue 所在的函数栈帧执行完就弹出，但返回值 42 被复制到了调用方的栈帧里，所以能正常拿到。栈帧销毁和值被复制是两件事，不要混为一谈。

第二个现场是函数返回对象：

```js
function returnReference() {
  const localObject = { value: 42 };
  return localObject;
}

function useReferenceResult() {
  const received = returnReference();
  received.value = 100;
  return received.value;
}

console.log(useReferenceResult());
```

函数栈帧弹出后，localObject 在栈里的那一格地址被复制给 received，堆里的对象还在，所以能继续用。这和第一个现场形成对照：一个复制的是值，一个复制的是地址，结果都有效，但机制不同。

第三个现场是数组元素修改：

```js
function modifyArrayElement() {
  const source = [{ name: "张三" }];
  const alias = source;
  alias[0].name = "李四";
  return source[0].name;
}

console.log(modifyArrayElement());
```

返回「李四」。source 和 alias 指向同一个数组，数组第 0 项又指向同一个对象，改对象的属性自然两边都看得到。这里有两层引用，任何一层共享都会导致结果互相影响。

把这三个现场画成图，栈、堆、地址、值之间的关系就非常直观了。面试时如果能让面试官听到你这样拆解问题，比只背结论更有说服力。

## 常见坑

第一，把引用类型说成有好几种。按课程口径，引用类型只有 object，数组、函数、日期都是 object 的具体形式。

第二，说「对象是引用传递」。准确说法是按值传递，传递的那个值是地址。这个措辞差别在面试里很显眼。

第三，以为 typeof null 是 object 是合理设计。它是不折不扣的历史 bug，说清前三位为 0 的判断规则和 null 全零就能答到位。

第四，把 null 和 undefined 的语义说反。null 表示压根没有这个东西，undefined 表示有这个东西但没值。

第五，用严格相等比较对象内容。两个内容相同的对象地址不同，比较结果一定是 false。

第六，以为给字符串挂属性会报错。非严格模式下静默失败，读出来是 undefined，原因是临时包装对象被丢弃。

第七，混淆「修改对象」和「重新赋值」。改属性影响所有指向同一地址的变量，重新赋值只改变当前变量栈里的地址。

第八，忽略 typeof 对数组的返回值。数组 typeof 是 object，想判断数组要用 Array.isArray。

第九，以为 symbol 是对象。symbol 是不可再分的值，属于基本类型，用 typeof 检查返回 symbol。

第十，判断类型时不考虑顺序。先判 null 再判数组，最后用 typeof，否则 typeof null 的 bug 会污染判断结果。

第十一，分不清「改内容」和「换地址」。改属性影响所有指向同一地址的变量，重新赋值只改当前变量的指向，这是绝大多数引用类题目的分水岭。

## 面试官会问什么

**问：JavaScript 的基本类型有哪些？**

答：六种，string、number、boolean、undefined、null 和 ES6 新增的 symbol。引用类型只有 object，数组和函数都属于 object。

**问：基本类型和引用类型有什么区别？**

答：四个方面。访问方式上，基本类型按值访问，引用类型按地址访问；比较方式上，基本类型比值，引用类型比地址；动态属性上，引用类型可以添加删除属性，基本类型不可以；变量赋值上，基本类型复制值，引用类型复制地址。

**问：为什么 typeof null 是 object？**

答：这是第一版就有的历史 bug。底层判断对象看二进制前三位是否为 0，null 的二进制全是 0，前三位也是 0，于是被当成 object。因为修复会破坏现有代码，所以这个 bug 被保留下来。

**问：null 和 undefined 有什么区别？**

答：先有 null，后来才补造 undefined。null 转数字是 0，表示压根没有这个东西，常用于函数参数表示非对象，以及作为原型链的终点。undefined 转数字是 NaN，表示有这个东西但没值，出现在变量未赋值、该传的参数没传、对象没有的属性、函数没有返回值这四种场景。

**问：为什么给字符串挂属性不报错，但读出来是 undefined？**

答：因为读取基本类型属性时引擎会临时创建包装对象。赋值时属性挂在这个临时对象上，语句结束后对象被丢弃；下次读取又创建一个新的包装对象，上面没有那个属性，所以是 undefined。严格模式下赋值会直接报错。

**问：把对象传给函数，函数里改属性，外面会变吗？**

答：会。传参时复制的是栈里的地址，函数内外指向同一个堆对象，改属性就改到了同一份数据。但如果在函数里给参数重新赋值一个新对象，只改变函数内部那个变量指向，外面不受影响。

**问：两个内容相同的数组为什么用 === 比较是 false？**

答：因为引用类型比较的是地址。两个数组各自在堆里占了一块空间，内容相同但地址不同，严格相等返回 false。想比较内容要逐项比较，或者比较能代表内容的字段。

**问：symbol 算基本类型吗？有什么用？**

答：算，它是 ES6 新增的第六种基本类型，用 Symbol 创建，每个值都独一无二且不可再拆。常见用途是作为对象属性的键，避免键名冲突，这类键在普通遍历里看不到。

**问：浅拷贝和深拷贝的区别是什么？**

答：浅拷贝只复制第一层，嵌套的引用仍然指向同一份堆数据；深拷贝递归复制每一层，直到基本类型为止，两份数据完全独立。直接赋值连第一层都没复制，只是复制了地址。

## 总结

值和引用这道题的主线其实只有一条：栈里存的东西不一样。基本类型栈里存的是值本身，复制和比较都围绕这个值；引用类型栈里存的是地址，真身在堆里，复制和比较都围绕这个地址。

四个区别都是从这条主线推出来的。按值访问意味着赋值后互不影响，比值意味着内容相同就相等；按地址访问意味着赋值后共享同一份数据，比地址意味着内容相同也不相等。动态属性的差别来自复杂值可以不断拆分和扩展，而基本类型是不可再分的最小单位。

再带上两个经典追问：typeof null 是 object 属于历史 bug，原因在二进制前三位；null 与 undefined 的语义差别是「压根没有」和「有但没值」。把主线、四个区别、两个追问串起来，这道题就答完整了。

真正不要用死记硬背的方式学这道题。把栈和堆的模型画一遍，再亲手跑几段赋值和比较的代码，那些看似反直觉的结果会变得非常自然。

准备面试时建议把四种典型场景各写一遍：基本类型赋值、对象赋值、数组比较、字符串挂属性。这四段代码跑通之后，四大区别和三个追问就都能用自己的话讲出来，而不是依赖硬背下来的结论。

再往前走一步，深浅拷贝、函数传参、严格模式的静默失败，全都是这套模型的推论。面试追问之所以难，往往不是因为知识点多，而是因为回答的人没抓住主线。抓住「栈里存的是值还是地址」这一句，追问就变成了同一道题的换皮版本。

---

⬅️ 上一篇：[let、var、const的区别](/2026/12/05/duiyi/1685-interview-m03-001/) ｜ 下一篇：[包装类型](/2026/12/05/duiyi/1687-interview-m03-003/) ➡️ ｜ 返回模块 ｜ 所属合集
