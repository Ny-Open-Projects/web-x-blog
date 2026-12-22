---
disableNunjucks: true
title: "JavaScript 数据类型转换详解：Number、String、Boolean 与隐式转换"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# JavaScript 数据类型转换详解：Number、String、Boolean 与隐式转换
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 43 分钟

面试题「JS 中如何进行数据类型转换」看似基础，答起来却很容易漏掉对象转换那两步顺序。这篇先把动态类型和两大类转换分开，再逐个拆 Number、String、Boolean 的规则，最后用几道经典表达式演示隐式转换怎么一步步推出来。读完你能自己解释 `"5" * []` 为什么是 0，也能说清 `Number` 和 `parseInt` 到底差在哪。

## 你将学到

- 说出动态类型语言与数据类型转换的关系，并把转换分成显式和隐式两大类
- 记住 Number 转换原始类型的七种结果，尤其是空字符串、null 和 undefined
- 讲清 Number 与 parseInt 在「部分可转」时的差异，并避开源码注释里的错误示例
- 推演对象转数字的三步链：valueOf、toString、报错
- 说明 String 转换对象的顺序为什么和 Number 相反
- 用五个假值判断 Boolean 结果，包括空数组和空对象为什么为真
- 按统一套路推导隐式转换表达式，包括数组参与乘法和一元运算符

## 一、动态类型和两类转换

JS 是动态类型语言，变量本身没有类型限制。可以先赋一个数字，再改成字符串，运行时完全合法。类型只属于值，不属于变量，这一点是理解转换的前提。

```js
function showDynamicTyping() {
  var value = 1;
  console.log(typeof value);
  value = "abc";
  console.log(typeof value);
}

showDynamicTyping();
```

不同类型的值相遇时，引擎会按规则转换。`"4" - "3"` 得到数字 1，`typeof` 结果是 `number`，因为减号要求两边都是数字，字符串被转成了数字。转换按触发方式分成两类：开发人员主动调用的是强制转换，也叫显式转换；引擎在运算中自动完成的是自动转换，也叫隐式转换。

```text
显式转换：Number(x) / String(x) / Boolean(x)
隐式转换：if (x) / "a" + x / x * y / +x / == 比较
```

最重要的是这句话：隐式转换内部调用的仍然是这三个函数。所以先把显式规则吃透，隐式部分只是多了「什么时候调哪个函数」的判断。这也是面试题的标准答法，先分两大类，再讲三个函数，最后补对象的顺序差异。

## 二、Number 转换原始类型的对照表

`Number()` 可以把任意类型的值转成数字。值本身就是数字时原样返回，其余原始类型按下表走。

```text
数字 123          → 123
true / false      → 1 / 0
数字字符串 "123"  → 123
"123abc"          → NaN
"12?"             → NaN
空字符串 ""       → 0
null              → 0
undefined         → NaN
```

这里有两个高频考点。第一，`Number` 非常严格，字符串里只要混进一个非数字字符，结果就是 NaN，哪怕前面已经是一串合法数字。第二，`null` 转数字是 0，`undefined` 转数字却是 NaN。后者有历史原因：最早只有 null 表示「没有」，后来设计者认为「定义了变量却没赋值」不该和 null 混为一谈，才补出了 undefined，两者从此分道扬镳。

```js
function showPrimitiveNumberRules() {
  console.log(Number("123"));
  console.log(Number("123abc"));
  console.log(Number(""));
  console.log(Number(null));
  console.log(Number(undefined));
}

showPrimitiveNumberRules();
```

还有一处容易忽略的细节：字符串前后的空白字符会被自动过滤，包括水平制表符、垂直制表符、回车和换行。所以 `Number("  \t 12 \n ")` 得到 12，不会因为前后有空白就变成 NaN。这个行为在 `parseInt` 里同样存在。

## 三、Number 和 parseInt 的严格程度不同

`parseInt` 的策略是「开头能转多少就转多少」。`parseInt("123abc")` 得到 123，因为它从左边开始读，读到字母就停下；`Number("123abc")` 直接给 NaN。反过来，如果字符串一开头就不是数字，比如 `"abc123"`，两个函数都返回 NaN。

```js
function compareNumberAndParseInt() {
  console.log(Number("123abc"));
  console.log(parseInt("123abc", 10));
  console.log(parseInt("abc123", 10));
  console.log(Number(null));
  console.log(parseInt(null, 10));
  console.log(Number(undefined));
  console.log(parseInt(undefined, 10));
}

compareNumberAndParseInt();
```

`null` 和 `undefined` 又出现一组差异：`Number(null)` 是 0，`parseInt(null, 10)` 却是 NaN。原因是 `parseInt` 会把参数先转成字符串，`null` 变成 `"null"`，开头不是数字，于是立刻停住返回 NaN。`parseInt` 的第二个参数是进制，平时写上 10 可以避免旧环境把前导零当成八进制。

配套源码里有过一条注释把 `parseInt("123xiejie")` 写成 NaN，这是错的。按上面的规则，它读到 123 遇到字母停下，结果就是 123。面试时如果把这条错误结论背上去，反而会暴露自己没真正理解差值在哪。这里按规范写法纠正，源码注释只当参考。

```text
Number：整体必须是一个合法数字字面量，沾一点非数字就 NaN
parseInt：从开头尽量读，读到不能读的位置停下，一位都没读到才 NaN
```

一句话记忆：`Number` 是严格验收，`parseInt` 是能收多少收多少。

## 四、对象转数字走三步链

参数是对象时，`Number()` 不直接看值，而是走一条固定链。第一步调用对象自身的 `valueOf()`，如果拿到的是原始类型值，就对这个值再用一次 `Number`，结束。如果 `valueOf()` 返回的还是对象，进入第二步，调用 `toString()`；拿到原始类型值就转数字，结束。第二步仍然是对象，第三步直接抛 TypeError，意思是不可能转成简单数据类型。

```text
valueOf()  → 原始值 → Number(原始值) → 结束
          → 对象   → toString() → 原始值 → Number(原始值) → 结束
                              → 对象   → TypeError
```

`valueOf` 和 `toString` 挂在 `Object.prototype` 上，任何对象都能调到，也都可以自己覆盖。先看默认对象的转换过程。

```js
function tracePlainObjectToNumber() {
  const plain = { name: "张三" };
  console.log(plain.valueOf());
  console.log(plain.toString());
  console.log(Number(plain));
}

tracePlainObjectToNumber();
```

这段运行后得到 NaN。原因是 `valueOf()` 返回对象本身，不是原始值；`toString()` 返回 `"[object Object]"`，这个字符串里有方括号和空格，不是合法数字，所以最终是 NaN。手写时如果把括号写成 `Number(plain))` 这种多余右括号，会在语法分析阶段直接报错，一行都不会执行，所以反例只能放在纯文本里说明，不要塞进可解析代码块。

```js
function tracePlainObjectToNumberFixed() {
  const plain = { name: "张三" };
  console.log(plain.valueOf());
  console.log(plain.toString());
  console.log(Number(plain));
}

tracePlainObjectToNumberFixed();
```

故意写错的代码只放在这一段做对照说明，实际项目里当然要写正确版本。面试手写时尤其注意括号，语法错误比逻辑错误更容易让人失分。

## 五、数组转数字，逗号决定成败

数组也是对象，所以走同一条链。`[1, 2, 3]` 的 `valueOf()` 返回数组自己，不是原始值；`toString()` 返回 `"1,2,3"`，里面有逗号，`Number` 一看不是合法数字，结果是 NaN。单元素数组 `[5]` 的 `toString()` 得到 `"5"`，没有逗号，于是转成数字 5。空数组 `[]` 的 `toString()` 得到空字符串，而空字符串转数字是 0。

```js
function showArrayToNumber() {
  console.log([1, 2, 3].valueOf());
  console.log([1, 2, 3].toString());
  console.log(Number([1, 2, 3]));
  console.log([5].toString());
  console.log(Number([5]));
  console.log([].toString());
  console.log(Number([]));
}

showArrayToNumber();
```

这条规则解释了后面所有隐式转换里的数组行为。只要记住「数组先变字符串，逗号会让数字转换失败」，乘法表达式里的数组就不再是玄学。

## 六、自定义 valueOf 与 toString 改变结果

两个方法都能自己定义，于是可以用它们控制转换结果。下面这个对象同时定义了两个方法，`valueOf` 返回 2，`toString` 返回 5。`Number` 先调 `valueOf`，拿到 2 就结束，根本不会再调 `toString`，所以结果是 2。

```js
function showCustomValueOf() {
  const customA = {
    valueOf() { return 2; },
    toString() { return 5; }
  };
  console.log(Number(customA));
}

showCustomValueOf();
```

如果把 `valueOf` 去掉，只留 `toString`，第一步 `valueOf` 拿到的是对象本身，进入第二步，`toString` 返回数字 5，这是原始值，于是 `Number(5)` 得到 5。

```js
function showCustomToString() {
  const customB = {
    toString() { return 5; }
  };
  console.log(customB.valueOf());
  console.log(customB.toString());
  console.log(Number(customB));
}

showCustomToString();
```

两个方法都返回对象时会走到第三步报错。这在面试里常作为追问：为什么不是返回 NaN？因为规则第四步不存在，引擎已经没有办法拿到原始值，只能抛错。

```js
function showFailingConversion() {
  const broken = {
    valueOf() { return {}; },
    toString() { return {}; }
  };
  try {
    Number(broken);
  } catch (err) {
    console.log(err.name);
  }
}

showFailingConversion();
```

## 七、String 转换的顺序和 Number 相反

原始值转字符串没什么玄机：数字变成对应的数字字符串，布尔值变成 `"true"` 或 `"false"`，`undefined` 变成 `"undefined"`，`null` 变成 `"null"`。对象稍微复杂一点，规则和 Number 基本相同，但调用顺序反过来了：先调 `toString()`，拿到原始值就结束；仍是对象再调 `valueOf()`；还是对象就报错。

```text
toString() → 原始值 → String(原始值) → 结束
          → 对象   → valueOf() → 原始值 → String(原始值) → 结束
                             → 对象   → TypeError
```

顺序相反带来的结果很好验证。普通对象 `{ a: 1 }` 的 `toString()` 返回 `"[object Object]"`，第一步就拿到字符串，`String()` 直接结束，不会再去调 `valueOf()`。数组 `[1, 2]` 的 `toString()` 返回 `"1,2"`，同理。

```js
function showObjectToString() {
  const plain = { a: 1 };
  console.log(plain.toString());
  console.log(plain.valueOf());
  console.log(String(plain));
  console.log(String([1, 2]));
}

showObjectToString();
```

覆盖 `toString` 就能改变结果。下面这个对象返回一句自定义文本，`String` 会直接采用它；再定义一个返回对象的 `toString` 并让 `valueOf` 也返回对象，就会走到报错分支。

```js
function showCustomStringConversion() {
  const custom = {
    a: 1,
    toString() { return "this is a test"; }
  };
  console.log(String(custom));
}

showCustomStringConversion();
```

```js
function showBrokenStringConversion() {
  const broken = {
    toString() { return {}; },
    valueOf() { return {}; }
  };
  try {
    String(broken);
  } catch (err) {
    console.log(err.name);
  }
}

showBrokenStringConversion();
```

面试追问时把两条链并排写出来，差异一目了然：Number 先 `valueOf` 后 `toString`，String 先 `toString` 后 `valueOf`。这两句是整道题的核心得分点。

## 八、Boolean 只有五个假值

布尔转换最简单，不需要分原始值和对象。只有五个值转成 `false`：`undefined`、`null`、`0`、`NaN`、空字符串。其余全部转成 `true`，包括空对象 `{}` 和空数组 `[]`。

```js
function showFalsyValues() {
  console.log(Boolean(undefined));
  console.log(Boolean(null));
  console.log(Boolean(0));
  console.log(Boolean(NaN));
  console.log(Boolean(""));
  console.log(Boolean(" "));
  console.log(Boolean({}));
  console.log(Boolean([]));
}

showFalsyValues();
```

注意空字符串包含几种写法，单引号、双引号、反引号里什么都不放，结果都是空字符串，都会转成 false。而只含一个空格的字符串不是空字符串，结果是 true。

`NaN` 本身虽然名字里有「非数字」，它的类型仍然是 `number`。这一点在判断时很有用：`typeof NaN` 返回 `"number"`，但 `Boolean(NaN)` 是 false。面试里把类型判断和真假判断混为一谈是常见失分点。

```text
假值：undefined、null、0、NaN、空字符串
其余一切，包括空对象和空数组，都是真值
```

对象参与布尔判断时根本不走 `valueOf` 或 `toString`，不会因为对象是空的就变成 false。这是很多人凭直觉答错的地方，记牢「对象恒为真」就够。

## 九、自动转布尔：条件位置与双感叹号

引擎在预期布尔值的位置会自动调用 `Boolean()`。最典型的就是 `if` 的条件部分：写 `if ("hello")` 时，引擎内部等价于 `if (Boolean("hello"))`，结果是 true。空字符串在同样的位置就是 false。

```js
function showImplicitBoolean() {
  if ("hello") {
    console.log("进入分支");
  }
  if ("") {
    console.log("这行不会执行");
  }
}

showImplicitBoolean();
```

快速把一个值转成布尔值的写法是两个感叹号。一个感叹号做逻辑取反，取反的同时会把操作数转成布尔值；两个感叹号再取反一次，就得到原值对应的布尔结果。

```js
function showDoubleBang() {
  console.log(!"abc");
  console.log(!!"abc");
  console.log(!!undefined);
  console.log(!![]);
}

showDoubleBang();
```

双感叹号在业务代码里很常见，比如把接口的可选字段转成明确的布尔开关 `const visible = !!resp.show`。它和 `Boolean(resp.show)` 完全等价，只是更短。理解它的关键仍然是那五个假值，不要把它当成某种独立语法。

## 十、自动转字符串：加号有时是拼接

做加法时，只要有一边是字符串，加号就变成字符串拼接，另一边会被自动调用 `String()` 转成字符串。这一句解释了很多诡异结果。

```js
function showImplicitString() {
  console.log("5" + 1);
  console.log("5" + true);
  console.log("5" + undefined);
  console.log("5" + null);
  console.log("5" + []);
  console.log("5" + [1, 2]);
}

showImplicitString();
```

最经典的是 `"5" + {}`。左边是字符串，右边是对象，于是对对象调用 `String()`。对象转字符串先调 `toString()`，普通对象得到 `"[object Object]"`，最后两个字符串拼在一起，结果是 `"5[object Object]"`。

```js
function showObjectConcat() {
  const result = "5" + {};
  console.log(result);
}

showObjectConcat();
```

业务里的坑往往长这样：从表单拿到的年龄是字符串 `"10"`，直接写 `age + 20` 得到 `"1020"` 而不是 30。界面上多出一个拼接结果，排查时要先看两边操作数的类型，再看运算符到底是加法还是拼接。用 `Number(age) + 20` 或者一元加号先转一次，问题就解决了。

```js
function showFormValueTrap() {
  const ageFromForm = "10";
  console.log(ageFromForm + 20);
  console.log(Number(ageFromForm) + 20);
  console.log(+ageFromForm + 20);
}

showFormValueTrap();
```

还要注意加号的结合方向是从左到右。`1 + 2 + "3"` 先算数字加法得到 3，再拼字符串得到 `"33"`；`"1" + 2 + 3` 第一步就拼成 `"12"`，再加 3 得到 `"123"`。这个差异常出现在面试题的第一问。

## 十一、自动转数值：乘号下的三种数组

减、乘、除运算要求两边都是数字，引擎会自动调用 `Number()`。左边是字符串 `"5"` 时先转成数字 5，右边的数组按对象那条三步链处理。三种数组给出三种完全不同的结果。

```js
function showArrayMultiplication() {
  console.log("5" * []);
  console.log("5" * [2]);
  console.log("5" * [1, 2]);
}

showArrayMultiplication();
```

第一种，`[]` 的 `valueOf()` 还是数组，不是原始值；`toString()` 得到空字符串；`Number("")` 是 0；5 乘 0 得 0。

第二种，`[2]` 的 `valueOf()` 还是数组；`toString()` 得到 `"2"`；`Number("2")` 是 2；5 乘 2 得 10。

第三种，`[1, 2]` 的 `toString()` 得到 `"1,2"`，逗号让它不是合法数字；`Number("1,2")` 是 NaN；任何数乘 NaN 还是 NaN。

```text
"5" * []     → [] 变 "" → 0    → 5 × 0   = 0
"5" * [2]    → [2] 变 "2" → 2  → 5 × 2   = 10
"5" * [1,2]  → [1,2] 变 "1,2" → NaN → NaN
```

把每一步的中间值打印出来，推导过程就能自己验证。

```js
function traceArrayConversionSteps() {
  console.log([].valueOf());
  console.log(JSON.stringify([].toString()));
  console.log(Number([].toString()));
  console.log([1, 2].valueOf());
  console.log([1, 2].toString());
  console.log(Number([1, 2].toString()));
}

traceArrayConversionSteps();
```

这里用 `JSON.stringify` 包住空字符串，是为了让控制台里能看见一对引号，否则空行看不出到底打印了什么。工具用得巧，推导就变得可验证。

## 十二、一元运算符与拼接的分界

加号和减号放在操作数前面，且前面没有其他内容时，是一元运算符，会把操作数转成数值。`+"2"` 得到 2，`+false` 得到 0，`-false` 得到 0（转数字再取负，0 的相反数还是 0），`+{}` 得到 NaN。

```js
function showUnaryOperators() {
  console.log(+"2");
  console.log(-"2");
  console.log(+false);
  console.log(-false);
  console.log(+[]);
  console.log(+{});
}

showUnaryOperators();
```

同一串字符前面有没有别的东西，结果天差地别。`+"2"` 是一元加号，结果数字 2；`1 + "2"` 是二元加法，结果字符串 `"12"`。判断规则很简单：看运算符左边还有没有操作数，没有就是一元，有就是二元。

```text
+"2"     → 一元加号 → Number("2") → 2
1 + "2"  → 二元加法 → 有字符串 → 拼接 → "12"
+"abc"   → 一元加号 → Number("abc") → NaN
1 + "abc"→ 二元加法 → 拼接 → "1abc"
```

配套源码最后一行写的是 `console.log(+'abc')`，结果就是 NaN。把它和前面的拼接例子放在一起看，一元与二元的界线会非常清楚。

一元运算符放在自增自减场景里还有前后之分。运算符在变量前，先自增再参与运算；在变量后，先参与运算再自增。这和类型转换无关，但常和转换题混在同一张卷子里，复习时别搞混。

```js
function showIncrementOrder() {
  let count = 1;
  const first = ++count;
  const second = count++;
  console.log(first, second, count);
}

showIncrementOrder();
```

## 十三、相等比较里的转换与经典题

比较运算符也会触发转换。减乘除和大小比较遇到非数字值，先转成数字再比；两边都是字符串时，改成按字符编码逐位比较。`5 > "3"` 是 true，因为 `"3"` 转成 3；`"a" > "A"` 也是 true，因为小写字母的编码比大写字母大。

```js
function showComparisonRules() {
  console.log(5 > "3");
  console.log(5 > true);
  console.log(5 > []);
  console.log("a" > "A");
  console.log("cat" > "cata");
}

showComparisonRules();
```

`NaN` 是个例外。它参与任何比较都得到 false，参与任何算术都得到 NaN，连自己都不等于自己。`NaN === NaN` 是 false，判断一个值是不是 NaN 要用 `Number.isNaN`。

```js
function showNaNBehavior() {
  console.log(5 > NaN);
  console.log(5 < NaN);
  console.log(5 + NaN);
  console.log(NaN === NaN);
  console.log(Number.isNaN(NaN));
}

showNaNBehavior();
```

严格相等 `===` 不做转换，类型不同直接 false。宽松相等 `==` 会尝试转换：一边是数字、另一边是字符串时，字符串转数字；一边是对象、另一边是原始值时，对象按前面那条链转成原始值再比。

经典题 `a == 1 && a == 2 && a == 3` 正是利用对象转原始值会调用 `toString` 这一点。让每次调用返回递增的数字，三次比较就都能成立。

```js
function showLooseEqualityTrick() {
  const tricky = {
    index: 1,
    toString() {
      return this.index++;
    }
  };
  console.log(tricky == 1 && tricky == 2 && tricky == 3);
}

showLooseEqualityTrick();
```

这里对象没有定义 `valueOf` 的覆盖版本，默认的 `valueOf` 返回对象自己，不是原始值，于是继续调 `toString`。每次调用返回当前计数再自增，三次比较分别拿到 1、2、3。数值 1、2、3 是数字，返回的也是数字，宽松相等直接成立。

```text
第一次 ==：valueOf 是对象 → toString 返回 1 → 1 == 1
第二次 ==：valueOf 是对象 → toString 返回 2 → 2 == 2
第三次 ==：valueOf 是对象 → toString 返回 3 → 3 == 3
```

顺便记住对象比较的另一条规则：两个对象用 `==` 或 `===` 比较时，比的是引用地址，不是内容。两个内容相同的空数组互相比较是 false，只有指向同一个数组时才是 true。

## 十四、按统一顺序推导任意表达式

转换题看着花样多，推导顺序却是固定的。拿到一个表达式，按下面四步走，基本不会乱。

第一步，看运算符。加号要先判断有没有字符串，有就走拼接；减乘除和一元运算符走数字；`if`、`&&`、`||`、`!` 走布尔；`==` 按宽松相等规则处理。

第二步，确定每边要转成什么类型。注意对象和原始值走不同的分支，对象要先经过 `valueOf` 或 `toString`。

第三步，写出中间值。别在脑子里跳步，把 `toString()` 的结果、`Number()` 的结果逐个写下来，尤其是空字符串和带逗号的字符串。

第四步，做最后的运算，检查是不是出现 NaN 或 TypeError。NaN 会传染，TypeError 说明两条转换链都拿不到原始值。

```js
function convertForAddition(left, right) {
  const leftIsString = typeof left === "string";
  const rightIsString = typeof right === "string";
  if (leftIsString || rightIsString) {
    return String(left) + String(right);
  }
  return Number(left) + Number(right);
}

function demoDerivation() {
  console.log(convertForAddition("5", []));
  console.log(convertForAddition(5, [2]));
  console.log(convertForAddition(5, [1, 2]));
}

demoDerivation();
```

这个小工具把「加法先看字符串」写成了可运行的判断。真实引擎的细节比它复杂，比如对象转字符串的顺序，但作为推导练习，它逼着你先把类型判断写出来，而不是凭感觉给答案。

```text
运算符 → 目标类型 → 对象转换顺序 → 中间值 → 最终运算
```

面试时在草稿纸上按这五项写，条理比直接报答案更加分。就算某一步记不清，也能把推导过程展示给面试官，方便对方定位你卡在哪儿。

## 十五、把整道题答完整的结构

回到面试题本身，标准答案可以分成三层。第一层先定性：JS 是动态类型语言，变量没有类型限制，不同类型运算时会发生转换；转换分强制转换和自动转换，后者内部也调用前者。

第二层讲三个函数。`Number` 把任意值转数字，原始值按表走，对象走 `valueOf` 到 `toString` 再到报错的三步；`String` 的规则类似但顺序相反，先 `toString` 再 `valueOf`；`Boolean` 只看五个假值，其余全为真。

第三层补隐式转换的场景和例子。`if` 条件里转布尔，字符串拼接转字符串，算术运算转数字，一元运算符强制转数字；再随手举一个数组参与乘法的例子，把 `[]` 到空字符串再到 0 的链条说出来，基本就满分了。

```text
一、动态类型 + 两大类
二、三个函数 + 对象转换顺序
三、隐式转换场景 + 一个完整推导例子
```

答这道题最忌讳只背结论不解释顺序。很多人能说出 `Number` 和 `String` 两句话，却被追问「对象先调哪个」就卡住。把两条链的顺序记牢，这道题的稳定性会高很多。

## 十六、短路运算也走布尔转换

逻辑与和逻辑或在做判断时，会先把左边操作数转成布尔值，但返回值并不是布尔，而是参与运算的原始操作数。这个细节常被忽略，也是默认值写法的根据。

```js
function showShortCircuit() {
  console.log(1 && 2 && 0 && 4 && 5);
  console.log(0 || "" || null || undefined || "fallback");
  console.log("abc" && "结果");
  console.log("" && "这行取不到");
}

showShortCircuit();
```

逻辑与从左到右找第一个假值，找到就返回它，后面的表达式不再执行；一路都是真值就返回最后一个。逻辑或反过来，找第一个真值就返回，全是假值就返回最后一个。因为短路，左边已经能决定结果时右边根本不会求值，这一点常用来保护可能抛错的代码。

```js
function readSafely(user) {
  const city = user && user.address && user.address.city;
  return city || "未知城市";
}

function demoSafeRead() {
  console.log(readSafely(null));
  console.log(readSafely({ address: { city: "北京" } }));
}

demoSafeRead();
```

这里每个 `&&` 左边都被转成布尔来判断，但返回的是原始对象或字符串。对象恒为真，所以 `user` 存在时会继续往里读；`null` 是假值，直接短路返回 `null`，不会去访问 `address` 而抛错。最后的 `||` 把空结果换成默认文案。

短路和转换叠加时会有一个经典坑：用 `||` 给参数设默认值，0、空字符串和 false 都会被当成假值替换掉。如果 0 是合法值，就要改用只在 `undefined` 或 `null` 时代入的方式。

```js
function pageSizeWithOr(value) {
  return value || 10;
}

function pageSizeWithNullish(value) {
  return value == null ? 10 : value;
}

function compareDefaultStrategies() {
  console.log(pageSizeWithOr(0));
  console.log(pageSizeWithNullish(0));
  console.log(pageSizeWithNullish(undefined));
}

compareDefaultStrategies();
```

`pageSizeWithOr(0)` 得到 10，因为 0 是假值；换成显式的空值判断，0 就能保留下来。写分页、配置项和表单默认值时，这是很实际的一处差异。

## 十七、其他运算符里的转换清单

除了加减乘和比较，还有几种运算符也会触发转换，一并记住能少很多临时查资料的功夫。取余运算先转数字，`3 % 100` 得到 3，小数对大数取余直接得到小数；`1 % -2` 结果是 1，符号跟被除数走。

```js
function showRemainder() {
  console.log(3 % 100);
  console.log(1 % -2);
  console.log(5 % 2);
}

showRemainder();
```

指数运算 `2 ** 3` 等价于 `Math.pow(2, 3)`，两边都按数字处理。位运算会先把操作数转成 32 位整数，`~5`、`12 & 10`、`10 >> 3` 都属于这一类，转换细节比普通算术更底层，面试里通常只要求知道有这一步。

```js
function showNumericOperators() {
  console.log(2 ** 3);
  console.log(Math.pow(2, 3));
  console.log(~5);
  console.log(12 & 10);
  console.log(10 >> 3);
}

showNumericOperators();
```

字符串比较要单独记：两边都是字符串时不再转数字，而是从第一个字符开始比较编码值。`"a" > "A"` 为 true，因为小写 a 的编码大于大写 A；`"cat" > "cata"` 为 false，因为前三位相同后短的那位更小。中文字符同样按编码比较，别拿拼音顺序去猜。

对象在比较里也有边界。两个对象比较时比的是地址，不是内容；想比较内容得自己取出字段逐个比，或者先转成字符串再比，但后者要清楚转换规则，否则 `[1, 2] == "1,2"` 这种结果会让人意外。

```js
function showObjectComparison() {
  const left = [];
  const right = [];
  console.log(left === right);
  console.log(left == "");
  console.log(left.toString());
  console.log("1,2" == [1, 2]);
}

showObjectComparison();
```

`left === right` 是 false，因为两个空数组地址不同；`left == ""` 是 true，因为数组转字符串得到空字符串，再和空字符串比较。最后一条也是同理，`[1, 2]` 转成 `"1,2"` 后与字符串相等。这类结果看着反直觉，按转换链一步步写就不会错。

## 十八、把易错结果做成一张速查表

复习时与其反复看长篇规则，不如把最容易错的十几组结果集中起来，写成一个能运行的小清单。下面这张表覆盖数字转换、数组转换和隐式转换三条主线，每张表项都能用前面的步骤重新推出来。

```text
Number("")         = 0       Number("123abc")   = NaN
Number(null)       = 0       Number(undefined)  = NaN
parseInt("123abc") = 123     parseInt("abc123") = NaN
Number([1,2])      = NaN     Number([5])        = 5
String({})         = "[object Object]"
Boolean([])        = true    Boolean({})        = true
"5" + []           = "5"     "5" + {}           = "5[object Object]"
"5" * []           = 0       "5" * [2]          = 10
+"2"               = 2       1 + "2"            = "12"
```

```js
function verifyCheatSheet() {
  const checks = [
    Number("") === 0,
    Number(null) === 0,
    Number(undefined) !== Number(undefined),
    Number([1, 2]) !== Number([1, 2]),
    Number([5]) === 5,
    Boolean([]) === true,
    "5" * [] === 0,
    "5" * [2] === 10,
    +"2" === 2,
    1 + "2" === "12"
  ];
  console.log(checks.every(function allTrue(item) { return item; }));
}

verifyCheatSheet();
```

最后一行全部为 true 才算把这张表背准。注意里面用 `x !== x` 来判断 NaN，因为 NaN 不等于自己；项目里判断 NaN 还是要用 `Number.isNaN`，这里只是为了在速查函数里少写一个分支。

## 常见坑

第一，把 `Number("123abc")` 说成 123。这是 `parseInt` 的行为，`Number` 要求整体合法，多一个字母就是 NaN。

第二，把 `Number(null)` 和 `Number(undefined)` 记反。前者是 0，后者是 NaN，历史原因是 undefined 出现得更晚，设计上不与 null 混同。

第三，把空数组当成假值。`Boolean([])` 是 true，空对象也是 true。只有那五个明确列出的值才是 false。

第四，混淆对象转数字和转字符串的顺序。数字先 `valueOf`，字符串先 `toString`，这是整道题最容易丢分的地方。

第五，看到 `+` 就当成加法。只要有一边是字符串就是拼接，`"5" + {}` 得到 `"5[object Object]"`，因为对象先被 `String` 转成那个字符串。

第六，把 `+"2"` 和 `1 + "2"` 当成同一种。前者是一元运算得到数字 2，后者是拼接得到字符串 `"12"`。

第七，忘记 NaN 的类型。`typeof NaN` 是 `"number"`，`NaN === NaN` 却是 false，判断要用 `Number.isNaN`。

第八，照抄配套源码里 `parseInt("123xiejie")` 等于 NaN 的注释。正确结果是 123，注释写错了，面试时按规范答。

## 面试官会问什么

**问：JS 中的数据类型转换分哪几类？**
答：分强制转换和自动转换，也叫显式转换和隐式转换。前者是开发时主动调用 `Number`、`String`、`Boolean`；后者发生在运算或条件判断中，但内部调用的仍然是这三个函数。

**问：`Number` 处理对象时的步骤是什么？**
答：先调对象自身的 `valueOf()`，拿到原始值就用 `Number` 转并结束；拿到的还是对象就调 `toString()`，拿到原始值再转并结束；如果仍是对象，抛 TypeError。数组之所以经常得到 NaN，是因为 `toString` 结果里带逗号。

**问：`String()` 和 `Number()` 处理对象时有什么不同？**
答：顺序相反。`String()` 先调 `toString()`，再调 `valueOf()`；`Number()` 先调 `valueOf()`，再调 `toString()`。普通对象转字符串第一步就得到 `"[object Object]"`，而转数字要走到第二步。

**问：`"5" * []` 为什么等于 0？**
答：乘号要求两边都是数字，`"5"` 转成 5；空数组是对象，先 `valueOf` 仍是数组，再 `toString` 得到空字符串，`Number("")` 是 0，所以最后 5 乘 0 得 0。如果数组里有两个元素，`toString` 会得到带逗号的字符串，转数字就是 NaN。

**问：`a == 1 && a == 2 && a == 3` 怎么会成立？**
答：把 `a` 定义成一个对象，覆盖 `toString` 让它每次返回递增的数字。宽松相等时对象的 `valueOf` 返回对象自己，于是走 `toString`，三次比较分别拿到 1、2、3。严格相等不会做这些转换，换成 `===` 就不成立。

## 总结

这道题的答案可以压缩成三句话。转换分显式和隐式，隐式内部调的是显式那三个函数。Number 对对象先 `valueOf` 后 `toString`，String 相反，Boolean 只看五个假值。看到表达式先判运算符，再写中间值，最后算结果。

把 `null` 到 0、`undefined` 到 NaN、空数组到 0、多元素数组到 NaN 这几组结论串起来，配上两条对象转换链，面试里无论换成哪道变形题，都能按同一套步骤推出来。

---

⬅️ 上一篇：[包装类型](/2026/12/05/duiyi/1687-interview-m03-003/) ｜ 下一篇：[运算符](/2026/12/05/duiyi/1689-interview-m03-005/) ➡️ ｜ 返回模块 ｜ 所属合集


