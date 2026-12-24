---
disableNunjucks: true
title: "包装类型详解：临时包装对象、属性失效与原型扩展"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 包装类型详解：临时包装对象、属性失效与原型扩展

> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 38 分钟

「你是否了解 JavaScript 中的包装类型」是一道很直接的面试题，但它背后牵着好几个常见现象：字符串明明是基本类型，为什么能调用 charAt；给数字挂一个属性，为什么读出来是 undefined；为什么把方法挂到 Number.prototype 上就能用了。

这篇从三个包装类讲起，把「自动创建包装对象、调用方法、销毁对象」这三步走一遍，再用它解释属性失效和原型扩展。走完之后，你会知道包装对象不是一个需要硬背的名词，而是引擎在你需要对象能力时临时搭起的一座桥。

## 你将学到

- String、Number、Boolean 三个包装类，以及 new 出来的包装对象
- 为什么基本类型也能调用方法和访问属性
- 自动包装的三个步骤，以及 valueOf 的取值过程
- 数字字面量为什么要写两个点，或者加括号
- 给基本类型挂属性为什么读不出来
- new 出来的包装对象为什么可以挂属性
- 挂到 prototype 上为什么就能生效，以及这样做的风险

## 一、这道题到底在问什么

面试官问包装类型，通常是想确认三件事：你能不能说清基本类型和引用类型的分界，你能不能解释「基本类型调方法」这个反直觉现象，你知不知道临时对象用完即毁。

```text
第一层：知道有 String / Number / Boolean 三个包装类
第二层：知道基本类型用属性和方法时会自动包装
第三层：能解释挂属性无效、挂原型有效的原因
```

只回答「基本类型能调方法是因为包装了一下」太笼统。面试官会继续追问：包装出来的对象去哪了，为什么挂不上属性。这篇的目标就是让你把这两层追问也答上来。

## 二、基本类型与引用类型的分界

按 ES 标准，基本类型有六种：undefined、null、boolean、number、string、symbol。引用类型只有 object，数组、日期、正则都是 object 的具体形式，typeof 检查它们都返回 object。

```text
基本类型：undefined null boolean number string symbol
引用类型：object，以及 array / date / 正则等具体形式
```

两者最大的区别是：对象是属性的集合，可以有自己的属性和方法；基本类型是一个最小的值，本身没有属性集合。

undefined 和 null 确实什么都访问不了，读它们的属性会直接抛错：

```js
function readUndefinedProperty() {
  const missingValue = undefined;
  return missingValue.someMethod;
}

readUndefinedProperty();
```

这句会抛 TypeError，提示 cannot read property of undefined。这也是日常开发里最常见的报错之一。

但 boolean、number、string 不一样，它们有对应的包装对象类。

## 三、三个包装类

ES 提供了三个特殊的引用类型，也叫基本包装类型：Boolean、Number、String。它们是构造函数，可以 new 出对应类型的对象。

```js
function createBoxedValues() {
  const boxedString = new String("hello");
  const boxedNumber = new Number(2);
  const boxedBoolean = new Boolean(false);
  return {
    stringType: typeof boxedString,
    numberType: typeof boxedNumber,
    booleanType: typeof boxedBoolean,
    fixedValue: boxedNumber.toFixed(2)
  };
}

console.log(createBoxedValues());
```

三者的 typeof 都是 object，因为它们确实是对象。fixedValue 是字符串 "2.00"，因为 boxedNumber 是对象，当然能调用对象上的方法。

普通写法和包装写法形成对照：

```text
const str = "hello"           基本类型，栈里存值
const str2 = new String("hello")  引用类型，栈里存地址，堆里是对象

const num = 1                 基本类型
const num2 = new Number(1)    引用类型
```

日常开发几乎不会主动 new 包装对象，因为那会让比较和类型判断变得麻烦。但知道这条路存在，是理解后面自动包装的前提。

## 四、基本类型也能调方法

真正让人意外的是，普通基本类型也能调用方法、访问属性。

```js
function callMethodsOnPrimitives() {
  const text = "hello";
  const numberValue = 1;
  return {
    firstChar: text.charAt(0),
    textLength: text.length,
    fixed: (numberValue).toFixed(2)
  };
}

console.log(callMethodsOnPrimitives());
```

text 是基本类型字符串，却能调 charAt、能读 length。numberValue 是基本类型数字，却能调 toFixed。

反过来看 undefined，同样的写法会直接抛错。这说明不是「所有基本类型都能调方法」，而是 string、number、boolean 这三个有包装类兜底。

```text
有包装类：string  -> String
          number  -> Number
          boolean -> Boolean
没有包装类：undefined、null、symbol
```

## 五、数字字面量的两个点

数字调用方法时有个著名的语法坑。

```js
function showNumberDotIssue() {
  return {
    withParentheses: (1).toFixed(2),
    withDoubleDot: 1..toFixed(2)
  };
}

console.log(showNumberDotIssue());
```

两种写法都能得到 "1.00"。为什么不能写 `1.toFixed(2)`？因为解析器会把紧跟在数字后面的第一个点当成小数点，读到 `1.` 之后不知道后面该怎么解析，于是报语法错误。

```text
1.toFixed(2)     解析失败，第一个点被当成小数点
1..toFixed(2)    第一个点是小数点，第二个点是方法调用
(1).toFixed(2)   括号明确边界，只有一个点，推荐
```

推荐括号写法，意图最清楚。双点写法虽然能跑，但第一次看到的人通常会愣一下。

字符串没有这个问题，因为字符串用引号包着，点不会被当成小数点：

```js
function readStringLength() {
  const greeting = "hello";
  return greeting.length;
}
```

## 六、自动包装的三个步骤

当引擎看到 `text.charAt(0)` 时，背后发生了三件事。

```text
第一步：自动创建 String 实例
  相当于 new String("hello")，得到一个临时包装对象

第二步：在临时对象上调用 charAt(0)，拿到结果

第三步：销毁这个临时包装对象
```

代码化的等价描述如下：

```js
function simulateAutoBoxing(rawText) {
  const temporaryObject = new String(rawText);
  const methodResult = temporaryObject.charAt(0);
  return methodResult;
}

console.log(simulateAutoBoxing("hello"));
```

simulateAutoBoxing 里的 temporaryObject 模拟的就是引擎临时创建的对象。函数返回后它会被回收，和引擎的行为一致。

整个过程对开发者不可见。你看到的是「基本类型调方法」，实际发生的是「临时对象调方法」。

```text
你写的代码：           "hello".charAt(0)
引擎理解成：           new String("hello").charAt(0)
调用结束后：           临时对象被丢弃
```

## 七、读取属性时的 valueOf

自动包装不只发生在调方法时，读取值的时候也会发生。引擎内部会通过 valueOf 拿到原始值。

```js
function demonstrateValueOf() {
  const boxedText = new String("hello");
  return {
    rawViaValueOf: boxedText.valueOf(),
    typeofRaw: typeof boxedText.valueOf(),
    typeofBoxed: typeof boxedText
  };
}

console.log(demonstrateValueOf());
```

valueOf 返回字符串 "hello"，typeof 是 string；而 boxedText 本身 typeof 是 object。

当代码需要把包装对象当成基本值用时，比如参与运算或者比较，引擎会隐式调用 valueOf。这也是为什么 new Number(1) 和 1 在某些场景下看起来能互换，但严格相等比较仍然是 false。

```js
function compareBoxedAndRaw() {
  const boxedOne = new Number(1);
  return {
    looseEqual: boxedOne == 1,
    strictEqual: boxedOne === 1
  };
}

console.log(compareBoxedAndRaw());
```

宽松相等会把对象转成基本值再比较，结果是 true；严格相等要求类型也一致，结果是 false。这个对照很适合拿来说明「包装对象和基本值不是一回事」。

## 八、给基本类型挂属性为什么无效

看这段经典代码：

```js
function attachPropertyToPrimitive() {
  const numberValue = 1;
  numberValue.test = "hello";
  return numberValue.test;
}

console.log(attachPropertyToPrimitive());
```

结果是 undefined，而且非严格模式下不报错。原因就在自动包装的三步里。

```text
numberValue.test = "hello"
  -> 临时创建 new Number(1)
  -> 属性 test 挂在这个临时对象上
  -> 语句结束，临时对象被销毁

读取 numberValue.test
  -> 又临时创建一个新的 Number 对象
  -> 新对象上没有 test
  -> undefined
```

两次访问创建的是两个不同的临时对象。第一次挂上去的属性随第一个对象一起消失，第二次的对象当然看不到。

```text
反例：
  给基本类型挂属性，期待下次读出来

正例：
  挂到构造函数的 prototype 上，让每个临时对象沿原型链都能看到
```

严格模式下，给基本类型赋值属性会直接抛 TypeError，而不是静默失败。这一点和前面讲字符串挂属性时一致。

## 九、new 出来的包装对象可以挂属性

如果一开始就是 new 出来的对象，情况完全不同。

```js
function attachPropertyToBoxedObject() {
  const boxedNumber = new Number(1);
  boxedNumber.test = "hello";
  return {
    value: boxedNumber.test,
    raw: boxedNumber.valueOf()
  };
}

console.log(attachPropertyToBoxedObject());
```

test 可以正常读出来，因为 boxedNumber 是一个真实存在的对象，不会被自动销毁。属性挂在它自己身上，一直留着。

对比两种写法：

```text
const n = 1              基本类型，挂属性会被临时对象吞掉
const n = new Number(1)  引用类型，挂属性长期有效
```

这也是判断「包装对象是不是对象」的最直接实验。能挂住属性，说明它是真对象。

## 十、正解：挂到 prototype 上

想让所有基本类型的数字都能用一个自定义方法，正确做法是挂到 Number.prototype 上。

```js
function installNumberExtension() {
  Number.prototype.doubleValue = function () {
    return this.valueOf() * 2;
  };
}

function useNumberExtension() {
  installNumberExtension();
  const sampleNumber = 21;
  return sampleNumber.doubleValue();
}

console.log(useNumberExtension());
```

返回 42。执行过程是这样的：

```text
sampleNumber.doubleValue()
  -> 临时创建 new Number(21)
  -> 临时对象自身没有 doubleValue
  -> 沿原型链找到 Number.prototype.doubleValue
  -> 调用时 this 指向临时包装对象
  -> valueOf() 取出 21，乘 2 得到 42
  -> 临时对象销毁
```

方法能访问到，是因为原型链查找发生在临时对象上。每次调用都会生成新的临时对象，但它们共享同一个 Number.prototype。

```js
function installStringExtension() {
  String.prototype.firstChar = function () {
    return this.valueOf().charAt(0);
  };
}

function useStringExtension() {
  installStringExtension();
  return "hello".firstChar();
}

console.log(useStringExtension());
```

字符串同理，挂到 String.prototype 之后，所有字符串字面量都能调用。

## 十一、原型扩展的风险

能挂不代表该挂。给内置原型加方法在工程里有明确风险。

```text
风险一：命名冲突
  第三方库或后续标准可能也定义了同名方法，覆盖你的实现

风险二：遍历污染
  用 for...in 遍历对象时，原型上的可枚举属性会被遍历出来

风险三：团队协作
  别人看到 str.firstChar() 会以为这是标准 API，排查时找不到出处

风险四：兼容性
  老环境里某些内置原型不可扩展，或者直接报错
```

如果确实要扩展，至少要把属性定义成不可枚举：

```js
function installSafeStringExtension() {
  Object.defineProperty(String.prototype, "firstCharSafe", {
    value: function () {
      return this.valueOf().charAt(0);
    },
    enumerable: false,
    writable: true,
    configurable: true
  });
}
```

enumerable false 让 for...in 看不到它，减少遍历污染。但命名冲突问题依然存在，所以实际项目里更推荐写独立工具函数，而不是改内置原型。

```js
function getFirstChar(text) {
  return text.charAt(0);
}
```

这个函数没有副作用，谁都能看懂。面试答题时说清「可以挂原型，但工程里要谨慎」，比只说「挂原型就行」更成熟。

## 十二、undefined 和 null 为什么没有包装对象

undefined 和 null 没有对应的包装类，所以访问它们的属性会报错。

```text
new String("x")    可以
new Number(1)      可以
new Boolean(true)  可以
new undefined()    不存在
new null()         不存在
```

这不是遗漏，而是语义决定的。undefined 表示「有位置但没值」，null 表示「压根没有这个东西」，两者都不该被包装成一个对象。

symbol 也没有常规意义上的包装对象用法，面试里通常不作为重点。课程口径里的六种基本类型，需要重点讨论包装行为的只有 string、number、boolean 三个。

## 十三、和「值与引用」那道题的关系

包装类型是「值和引用」那道题的直接延伸。上一篇讲过，基本类型存栈，引用类型栈里存地址，堆里存对象。

```text
"hello"              栈里存值，没有属性集合
new String("hello")  栈里存地址，堆里有对象和属性集合
```

基本类型调方法的瞬间，引擎临时在堆里造了一个对象，让它可以走对象那套查找流程；用完立刻销毁。所以包装对象是一座临时搭起来的桥，不是一个长期存在的身份。

```text
值和引用：解释「两份数据为什么互相影响」
包装类型：解释「没有对象能力的值为什么能调方法」
```

两道题的主线是同一条。把栈、堆、地址、原型链串起来看，很多零散现象就归位了。

## 十四、常见判断题演练

用几道题检验理解，都是面试里出现频率很高的形式。

第一题，判断结果：

```js
function judgeStringProperty() {
  const text = "hello";
  text.extra = "world";
  return text.extra;
}

console.log(judgeStringProperty());
```

结果是 undefined，因为属性挂在临时包装对象上，随对象一起被销毁。

第二题，判断 typeof：

```js
function judgeBoxedTypes() {
  return [
    typeof "hello",
    typeof new String("hello"),
    typeof 1,
    typeof new Number(1)
  ];
}

console.log(judgeBoxedTypes());
```

结果依次是 string、object、number、object。new 出来的都是对象。

第三题，判断严格相等：

```js
function judgeStrictEquality() {
  const rawString = "hello";
  const boxedString = new String("hello");
  return rawString === boxedString;
}

console.log(judgeStrictEquality());
```

结果是 false。类型不同，严格相等不成立。内容相同没有用。

## 十五、答题模板

面试时按下面的顺序说，结构完整而且能接住追问。

```text
第一步，先讲背景：
  JavaScript 的基本类型里，string、number、boolean 有对应的包装类
  String、Number、Boolean。

第二步，讲现象：
  基本类型本身没有属性和方法，但可以调用方法、访问属性。
  比如 "hello".charAt(0)、1..toFixed(2)。

第三步，讲机制：
  使用属性或方法时，引擎会自动创建对应的临时包装对象，
  在包装对象上完成调用，然后销毁它。

第四步，讲推论：
  给基本类型挂属性无效，因为属性挂在临时对象上，用完就被销毁；
  new 出来的包装对象是真对象，可以正常挂属性；
  想让所有基本值都能用某个方法，要挂到构造函数的 prototype 上。

第五步，补一句边界：
  undefined 和 null 没有包装对象，访问属性会报错；
  严格模式下给基本类型赋值属性会抛 TypeError。
```

五步说完大约一分钟。相比只背一句「会自动包装」，这套回答把机制和推论都交代了。

## 十六、严格模式下的行为差异

非严格模式下，给基本类型挂属性是静默失败；严格模式下会直接报错。

```js
function strictPrimitiveAssign() {
  "use strict";
  const numberValue = 1;
  numberValue.extra = "value";
  return numberValue.extra;
}

strictPrimitiveAssign();
```

执行到赋值那一行就抛 TypeError，后面的读取不会执行。原因不变，属性会挂在临时包装对象上；区别只在于语言是否愿意悄悄放过这个错误。

```text
非严格模式：赋值失败但不报错，之后读取得到 undefined
严格模式：赋值时直接抛 TypeError，错误更早暴露
```

严格模式还提供其他与包装相关的约束，比如不能给 undefined 赋值、不能删除不可配置属性。整体方向一致：让错误在开发阶段显形，而不是在生产环境里变成难以解释的 undefined。

面试里问「给字符串添加属性会不会报错」，完整回答是「看模式」。只说「不会报错」或者只说「会报错」都不够准确。

## 十七、三个包装类的内置方法

包装对象之所以有用，是因为原型上有一批内置方法。基本类型能调用这些方法，正是自动包装的意义所在。

```js
function useBuiltInMethods() {
  const sampleText = "  hello  ";
  const sampleNumber = 3.14159;
  const sampleBoolean = true;
  return {
    trimmed: sampleText.trim(),
    upper: sampleText.toUpperCase(),
    fixed: sampleNumber.toFixed(2),
    booleanText: sampleBoolean.toString()
  };
}

console.log(useBuiltInMethods());
```

trim、toUpperCase、toFixed、toString 都不是定义在基本值上的，而是定义在对应包装类的原型上。调用时临时对象沿原型链找到它们。

```text
"hello"        -> 临时 String 对象 -> String.prototype
3.14159        -> 临时 Number 对象 -> Number.prototype
true           -> 临时 Boolean 对象 -> Boolean.prototype
```

理解这条链，就知道为什么自定义方法要挂 prototype：临时对象每次都新建，只有原型上的东西才能被每次调用共享。

## 十八、包装对象与类型转换的交叉

类型转换里有一套对象转基本值的规则，包装对象正好是这套规则的常见例子。

```js
function convertBoxedValues() {
  const boxedNumber = new Number(10);
  const boxedString = new String("20");
  return {
    addResult: boxedNumber + boxedString,
    numberResult: Number(boxedNumber),
    stringResult: String(boxedString)
  };
}

console.log(convertBoxedValues());
```

加法遇到对象时，会先尝试把对象转成基本值。包装对象的 valueOf 返回原始值，于是 10 和 "20" 相加变成字符串拼接 "1020"。

```text
Number(包装对象)  -> 调 valueOf 得到数字
String(包装对象)  -> 先 toString，得到字符串
布尔上下文        -> 对象一律为 true，包括 new Boolean(false)
```

最后一条特别容易踩坑。new Boolean(false) 是对象，在 if 判断里会被转成 true，而不是 false。

```js
function testBoxedBoolean() {
  const boxedFalse = new Boolean(false);
  if (boxedFalse) {
    return "truthy";
  }
  return "falsy";
}

console.log(testBoxedBoolean());
```

返回 truthy。这也是面试里爱问的判断题：为什么一个「false 的包装对象」在 if 里是真值。答案是对象转布尔一律为 true，包装对象也不例外。

## 十九、三个包装类的对照表

把三个包装类放在一起看，规律更清楚。

```text
基本类型   包装类      new 出来的 typeof   常用内置方法示例
string     String     object              charAt / slice / trim / length
number     Number     object              toFixed / toString / valueOf
boolean    Boolean    object              toString / valueOf
undefined  无         不适用               访问属性直接报错
null       无         不适用               访问属性直接报错
symbol     无常规用法  不适用               面试不作重点
```

注意 length 是属性不是方法，字符串通过临时包装对象读到它。toFixed 是方法，调用时会产生临时对象。

```js
function readPropertiesAndMethods() {
  const text = "hello";
  return {
    lengthValue: text.length,
    methodResult: text.slice(1, 3)
  };
}
```

两行代码在引擎层面都走了自动包装，只是读取属性和调用方法的结果形式不同。

## 二十、原型链查找路径推演

把自定义方法的查找路径摊开，就能明白为什么挂原型有效。

```text
编写代码：      (21).doubleValue()

引擎步骤：
1. 创建临时对象 new Number(21)
2. 在临时对象自身查找 doubleValue，没有
3. 沿 __proto__ 找到 Number.prototype
4. 在 Number.prototype 上找到 doubleValue，调用
5. 方法里 this 指向临时对象，valueOf() 得到 21
6. 返回 42
7. 临时对象销毁
```

每一步都对应前面讲过的机制。第 2 步解释了为什么直接挂属性无效：临时对象销毁后，下次是另一个新对象，自身依然没有那个属性。

第 3 步解释了为什么挂原型有效：所有 Number 临时对象共享同一个 Number.prototype。

```js
function tracePrototypeChain() {
  const sampleNumber = 21;
  const temporaryObject = new Number(sampleNumber);
  return {
    ownProperty: Object.prototype.hasOwnProperty.call(temporaryObject, "doubleValue"),
    onPrototype: "doubleValue" in Number.prototype
  };
}
```

ownProperty 是 false，onPrototype 是 true。属性不在实例自己身上，而在原型上，这正是原型链查找的典型结构。

## 二十一、工程里更稳妥的写法

虽然挂原型能实现效果，但独立工具函数通常更合适。

```js
function installStringUtils() {
  return {
    firstChar: function (text) {
      return text.charAt(0);
    },
    padBoth: function (text, width) {
      const spaces = " ".repeat(Math.max(width - text.length, 0) / 2);
      return spaces + text + spaces;
    }
  };
}

function useStringUtils() {
  const utils = installStringUtils();
  return {
    initial: utils.firstChar("hello"),
    padded: utils.padBoth("hi", 8)
  };
}
```

这样写没有全局副作用，也不会和标准 API 冲突。调用点稍微长一点，但可读性更好，排查时搜函数名就能找到定义。

什么时候挂原型才有价值？当你在做一个团队内部的基础库，明确希望所有字符串实例都能用某个能力，并且能保证命名不冲突时，可以考虑。普通业务代码不必冒这个险。

```text
独立函数：无副作用，易排查，推荐
原型扩展：调用简短，但污染全局，谨慎
```

面试里说出这个取舍，说明你不只会背机制，还真的写过工程代码。

## 二十二、自动包装什么时候发生

不是任何操作都会触发自动包装。把触发条件列清楚，能避开很多误判。

```text
会触发：
  读取属性      text.length
  调用方法      text.charAt(0)
  访问原型方法  (1).toFixed(2)

不会触发：
  纯运算        1 + 2
  赋值          const text = "hello"
  类型判断      typeof text
  直接比较      text === otherText
```

为什么运算不触发？因为基本值参与运算时直接按值处理，不需要对象能力。为什么 typeof 不触发？因为它要报告的是值的类型，如果先包装就全变成 object 了。

```js
function checkNoAutoBoxing() {
  const text = "5";
  const numberValue = 5;
  return {
    addition: text - numberValue,
    typeResult: typeof text
  };
}
```

addition 是 0，字符串 "5" 参与减法时被转成数字；typeResult 仍是 string，因为 typeof 没触发包装。

## 二十三、包装对象与遍历

包装对象作为对象，也可以被遍历属性。

```js
function enumerateBoxedObject() {
  const boxedText = new String("hello");
  boxedText.extra = "value";
  const keys = [];
  for (const key in boxedText) {
    keys.push(key);
  }
  return { keys, extra: boxedText.extra };
}

console.log(enumerateBoxedObject());
```

for...in 会遍历出索引式的字符属性和 extra。这个行为说明包装对象确实是对象，有自己的属性集合。

基本类型没有「自己的属性集合」，所以不能这么遍历。想遍历字符串内容，要先转成数组或者按下标处理：

```js
function enumeratePrimitiveText() {
  const text = "hello";
  const characters = [];
  for (let index = 0; index < text.length; index++) {
    characters.push(text[index]);
  }
  return characters;
}

console.log(enumeratePrimitiveText());
```

text[index] 每一次读取都会触发自动包装，或者走引擎对字符串下标的优化。无论内部怎么实现，结果都是拿到对应位置的字符。

## 二十四、常见报错对照

包装类型相关的问题，报错文案往往能直接指向原因。

```text
cannot read property of undefined
  访问了 undefined 或 null 的属性，它们没有包装对象

xxx is not a function
  调用的不是一个函数，可能是把属性当方法写，或者值不是预期类型

assignment to constant variable
  给 const 声明的绑定重新赋值，和包装无关但常一起出现

静默得到 undefined
  给基本类型挂属性后读取，属性挂在临时对象上已被销毁
```

严格模式下最后一种会变成 TypeError。看报错时先看是「访问不到」还是「赋值失败」，前者指向 undefined/null，后者指向基本类型挂属性。

```js
function compareErrorCases() {
  const missingValue = undefined;
  const primitiveText = "hello";
  primitiveText.extra = "value";
  return {
    primitiveExtra: primitiveText.extra,
    missingProperty: missingValue.length
  };
}
```

这个函数会在读取 missingValue.length 时抛错，而前一句赋值在非严格模式下静默失败。把两句分开跑，才能分别看到两种现象。

## 二十五、三道题反推机制

面试前的自检方式：只看结果，反过来讲清过程。

第一题，typeof new String("x") 是什么？答案是 object，因为 new 出来的是对象。

第二题，"x" === new String("x") 是什么？答案是 false，类型不同。

第三题，给 "x" 挂属性再读是多少？答案是 undefined，临时对象销毁。

```js
function verifyThreeQuestions() {
  const boxedText = new String("x");
  const rawText = "x";
  rawText.extra = "value";
  return {
    firstAnswer: typeof boxedText,
    secondAnswer: rawText === boxedText,
    thirdAnswer: rawText.extra
  };
}
```

三个答案分别对应三个不同层面：类型判断看值本身，严格相等看类型和值，属性访问看临时对象生命周期。

```text
能答出结果       记住了结论
能解释为什么     理解了机制
能预测变体       真的掌握了
```

面试官追问题通常会换一个值或者换一种操作，只有机制理解了才接得住。

## 常见坑

第一，以为所有基本类型都能调方法。只有 string、number、boolean 有包装类，undefined 和 null 访问属性会直接报错。

第二，把包装对象和基本值当成一回事。typeof new String("x") 是 object，和 "x" 严格相等比较是 false。

第三，给基本类型挂属性后期待下次读到。属性挂在临时对象上，语句结束就随对象销毁，下次读取会生成全新对象。

第四，忘记数字字面量的点号问题。写 1.toFixed(2) 会语法错误，要么写 1..toFixed(2)，要么写 (1).toFixed(2)。

第五，以为挂原型完全没有副作用。for...in 会遍历出可枚举的原型属性，还有命名冲突风险。工程里更推荐独立工具函数。

第六，把 valueOf 和严格相等混为一谈。宽松相等会用 valueOf 转换，严格相等不做转换，类型不同就是 false。

第七，在非严格模式下以为赋值失败会报错。实际上给基本类型挂属性是静默失败，只有严格模式才抛 TypeError。

第八，说 symbol 也有常用包装类。课程口径里需要重点讨论的只有 String、Number、Boolean 三个。

第九，以为自动包装在任何操作下都发生。它只在读取属性或调用方法时发生，typeof、赋值、运算都不触发。

第十，忽略 new Boolean(false) 在条件判断中为真值。对象转布尔一律为 true，包装对象不例外。

## 面试官会问什么

**问：什么是包装类型？**

答：string、number、boolean 这三个基本类型有对应的包装类 String、Number、Boolean。当基本类型以对象方式使用，比如调用方法或访问属性时，引擎会自动创建一个临时包装对象，调用结束后销毁。这个临时对象就叫包装对象。

**问：为什么字符串能调用 charAt？**

答：因为使用属性或方法时，引擎会自动 new 一个对应的包装对象。charAt 实际是在临时 String 对象上调用的，调用完成后临时对象被销毁。

**问：给数字挂属性为什么读不出来？**

答：赋值时引擎创建临时 Number 对象，属性挂在这个临时对象上；语句结束后对象销毁。下次读取又创建一个新的临时对象，上面没有那个属性，所以是 undefined。如果一开始就是 new Number(1)，它是真对象，挂属性就能读出来。

**问：怎么给基本类型添加方法？**

答：挂到对应构造函数的 prototype 上，比如 Number.prototype.doubleValue。访问时依然会生成临时包装对象，它会沿原型链找到这个方法。但工程里要谨慎，内置原型扩展有命名冲突和遍历污染风险，更推荐写独立工具函数。

**问：undefined 和 null 为什么不能调方法？**

答：它们没有对应的包装类，引擎不会为它们创建包装对象，所以访问属性会直接抛 TypeError。

**问：`1..toFixed(2)` 为什么要写两个点？**

答：因为第一个点会被解析成小数点，第二个点才是方法调用。更清楚的写法是给数字加括号，写成 (1).toFixed(2)。

**问：typeof new String("x") 是什么？和 "x" 严格相等吗？**

答：typeof 是 object，因为它是一个真实的对象；和 "x" 严格相等比较是 false，因为类型不同。宽松相等会把对象转成基本值再比，结果才可能是 true。

**问：自动包装什么时候发生？**

答：读取属性或调用方法时发生，比如 text.length、text.charAt(0)、(1).toFixed(2)。赋值、typeof、纯运算不会触发。

## 总结

包装类型的核心只有一句话：基本类型在需要对象能力时，会被临时包装成对象，用完即毁。

三个包装类 String、Number、Boolean 提供了一条 new 出真实对象的路，也解释了为什么普通字符串、数字、布尔值能调用方法。自动包装的三步分别是创建临时对象、在它上面调用、销毁它。所有推论都从这三步来：挂属性无效是因为对象被销毁了，挂原型有效是因为每个临时对象都能沿原型链找到它，undefined 和 null 报错是因为它们没有包装类。

回答这道题时，别只说「会自动包装」。把三步讲出来，再顺带说出属性失效、new 出来的对象、原型扩展这三个推论，面试官想听的层级就都覆盖到了。

最后补一句工程判断：知道机制不等于要在项目里大量扩展内置原型。理解它主要是为了读懂报错和写对面试题答案，日常封装还是工具函数更稳妥。

准备面试时可以把三种情况各写一遍：基本类型调内置方法、给基本类型挂属性、挂到 prototype 后调用。三段代码跑通，再能讲清临时对象的创建与销毁，这个考点就稳了。

---

⬅️ 上一篇：[值和引用](/2026/12/05/duiyi/1686-interview-m03-002/) ｜ 下一篇：[数据类型的转换_压缩](/2026/12/05/duiyi/1688-interview-m03-004/) ➡️ ｜ 返回模块 ｜ 所属合集
